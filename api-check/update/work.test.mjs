/** Update, tasks and ready issues: the task form of the control panel and the form on the QMS board. */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { stack } from '../given.mjs';
import { call } from '../people.mjs';
import { newRecord, openAs } from '../screen.mjs';

const { api, web, sql, more, other } = stack, { gpm, junior, arafat } = more;
const row = async (table, where) => JSON.parse(await sql(`SELECT row_to_json(t) FROM ${table} t WHERE ${where}`));
const put = (path, body, who = gpm) => call(api, 'PUT', `/api/v1/${path}`, { token: who.token, tenant: who.tenant, body });
let ui, task, ready;
before(async () => { ui = await openAs(web, gpm); });
after(() => ui?.close());

const panel = () => ui.page.locator('.cp'), button = (name) => panel().getByRole('button', { name, exact: true }), field = (name) => panel().getByLabel(name, { exact: true });
const send = () => panel().locator('button[type=submit]').click(), toast = (text) => ui.page.locator('.cp-toast', { hasText: text }).waitFor();
const alert = (text) => ui.page.getByRole('alert').filter({ hasText: text }).waitFor();
const among = (group, name) => panel().getByRole('group', { name: group }).getByRole('button', { name }).click();
const pick = async (label, value) => { const line = panel().locator('.cp-line').filter({ has: ui.page.locator('.cp-lb', { hasText: new RegExp(`^${label}$`) }) }); await line.locator('.cp-val').click(); await line.locator('li button').filter({ hasText: value }).click(); };
const open = (name) => panel().locator('.cp-list .cp-row', { hasText: name }).first().click();

test('a task changes in everything but its place', async () => {
  await newRecord(ui.page, 'New task');
  await field('Task').fill('Paint the gate'); await among('Type', 'Imtithal'); await button('Arafat').click(); await send(); await toast('Paint the gate added');
  task = await row('tasks', `title = 'Paint the gate'`);
  await open('Paint the gate');
  assert.equal(await panel().locator('.cp-fix').first().textContent(), 'Arafat');
  await field('Task').fill('Paint both gates'); await field('Details').fill('White, two coats'); await among('Type', 'Quality'); await pick('Priority', 'Critical'); await button('48 h').click();
  await send(); await toast('Paint both gates saved');
  const t = await row('tasks', `id = '${task.id}'`);
  assert.deepEqual([t.title, t.description, t.program, t.priority, t.sector_id, t.status], ['Paint both gates', 'White, two coats', 'quality_quantity', 'urgent', arafat, 'open']);
  assert.equal(new Date(t.due_at) - new Date(t.created_at), 48 * 36e5, 'the limit runs from the creation');
  assert.equal(await sql(`SELECT string_agg(action, ', ' ORDER BY action) FROM audit_log WHERE entity_id = '${task.id}'`), 'task.created, task.updated');
  assert.equal(await sql(`SELECT count(*) FROM outbox_events WHERE event_type = 'task.assigned' AND payload::text LIKE '%${task.id}%'`), '0', 'nobody is told, since nobody got it');
});

test('a cancelled task cannot be changed', async () => {
  await call(api, 'POST', `/api/v1/tasks/${task.id}/cancel`, { token: gpm.token, tenant: gpm.tenant });
  await open('Paint both gates'); await field('Task').fill('Too late'); await send(); await alert('already finished or cancelled');
  await button('Back').click();
  await ui.page.locator('.gh-brand').click();
});

test('a ready issue changes, also for whoever opens the list again', async () => {
  const form = () => ui.page.locator('.qre'), save = () => form().getByRole('button', { name: 'Save' }).click(), tile = (name) => ui.page.locator('.qrg').getByRole('button', { name, exact: true });
  await ui.page.locator('.gh-nav').getByRole('link', { name: 'QMS' }).click(); await ui.page.getByText('Ready issues', { exact: true }).click();
  await ui.page.getByRole('button', { name: 'Add issue' }).click(); await form().getByLabel('Name', { exact: true }).fill('Remote lost'); await save(); await tile('Remote lost').waitFor();
  ready = await row('qms_ready_issues', `name = 'Remote lost'`);
  await tile('Remote lost').click(); await form().getByLabel('Name', { exact: true }).fill('Remote is gone'); await form().getByLabel('Name in Arabic').fill('مفقود'); await form().getByRole('button', { name: 'High' }).click();
  await ui.page.route('**/ready-issues/*', (r) => r.abort(), { times: 1 });
  await save(); await form().getByRole('alert').filter({ hasText: 'No connection' }).waitFor();
  await save(); await tile('Remote is gone').waitFor();
  const r = await row('qms_ready_issues', `id = '${ready.id}'`);
  assert.deepEqual([r.name, r.name_ar, r.severity, r.item], ['Remote is gone', 'مفقود', 'high', 'ac_unit']);
  await ui.page.reload(); await ui.page.locator('.gh-nav').getByRole('link', { name: 'QMS' }).click(); await ui.page.getByText('Ready issues', { exact: true }).click(); await tile('Remote is gone').click();
  assert.deepEqual([await form().getByLabel('Name in Arabic').inputValue(), await form().getByRole('button', { name: 'High' }).getAttribute('aria-pressed')], ['مفقود', 'true']);
});

test('the backend itself refuses what is wrong or not allowed', async () => {
  const live = (await call(api, 'POST', '/api/v1/tasks', { token: gpm.token, tenant: gpm.tenant, body: { title: 'Alive', program: 'cahiziye', scope_kind: 'sector', scope_id: arafat } })).body, good = { title: 'New', priority: 'low', program: 'cahiziye' }, issue = { name: 'New', icon: 'power', severity: 'low' }, none = '00000000-0000-7000-8000-000000000000';
  for (const [why, path, body, who, status, code] of [
    ['no title', `tasks/${live.id}`, { ...good, title: '' }, gpm, 400, 'task_invalid'],
    ['field work into an announcement', `tasks/${live.id}`, { ...good, program: 'announcement' }, gpm, 400, 'task_invalid'],
    ['an unknown person', `tasks/${live.id}`, { ...good, assignee_id: none }, gpm, 404, 'assignee_not_found'],
    ['an unknown limit', `tasks/${live.id}`, { ...good, sla_profile_id: none }, gpm, 404, 'sla_profile_not_found'],
    ['a task of another company', `tasks/${live.id}`, good, other.gpm, 404, 'task_not_found'],
    ['a task by a Sector GM', `tasks/${live.id}`, good, junior, 403, 'permission_denied'],
    ['an issue without a name', `qms/ready-issues/${ready.id}`, { ...issue, name: ' ' }, gpm, 400, 'qms_ready_issue_invalid'],
    ['an issue of another company', `qms/ready-issues/${ready.id}`, issue, other.gpm, 404, 'qms_ready_issue_not_found'],
    ['an issue by a Sector GM', `qms/ready-issues/${ready.id}`, issue, junior, 403, 'out_of_scope'],
  ]) {
    const r = await put(path, body, who);
    assert.deepEqual([r.status, r.body.code], [status, code], why);
  }
  assert.equal((await row('tasks', `id = '${live.id}'`)).title, 'Alive');
});

test('the page had no errors', () => assert.deepEqual(ui.errors, []));
