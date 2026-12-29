/** Create, task: the form "New task" of the control panel, with its place, its person and its time limit. */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { stack } from '../given.mjs';
import { call } from '../people.mjs';
import { newRecord, openAs } from '../screen.mjs';
import { verifyCreated } from '../verify.mjs';

const { api, web, sql, main, other } = stack, { gpm, junior, arafat } = main;
const post = (body, who = gpm) => call(api, 'POST', '/api/v1/tasks', { token: who.token, tenant: who.tenant, body });
const stored = async (title) => Number(await sql(`SELECT count(*) FROM tasks WHERE title = '${title}'`));
const id = (table, where) => sql(`SELECT id FROM ${table} WHERE ${where}`);
let ui, tent, person;
before(async () => { ui = await openAs(web, gpm); });
after(() => ui?.close());

const panel = () => ui.page.locator('.cp'), send = () => panel().locator('button[type=submit]').click();
const button = (name) => panel().getByRole('button', { name, exact: true });
const toast = (text) => ui.page.locator('.cp-toast', { hasText: text }).waitFor();
const alert = (text) => ui.page.getByRole('alert').filter({ hasText: text }).waitFor();
const fill = async (values) => { for (const [label, value] of Object.entries(values)) await panel().getByLabel(label, { exact: true }).fill(value); };
const among = (group, name) => panel().getByRole('group', { name: group }).getByRole('button', { name }).click();
const pick = async (label, value) => { const line = panel().locator('.cp-line').filter({ has: ui.page.locator('.cp-lb', { hasText: new RegExp(`^${label}$`) }) }); await line.locator('.cp-val').click(); await line.locator('li button').filter({ hasText: value }).click(); };
async function added(name) {
  const [answer] = await Promise.all([ui.page.waitForResponse((r) => r.url().endsWith('/api/v1/tasks') && r.request().method() === 'POST'), send()]);
  assert.equal(answer.status(), 201, await answer.text());
  await toast(`${name} added`);
  return answer.json();
}

test('a task for a whole sector, for nobody yet; its time limit is made with it', async () => {
  await newRecord(ui.page, 'New task');
  await fill({ Task: 'Check the gates' }); await among('Type', 'Imtithal'); await button('Arafat').click();
  const { id: made } = await added('Check the gates');
  const limit = JSON.parse(await sql(`SELECT row_to_json(p) FROM sla_profiles p WHERE name = '24 h' AND tenant_id = (SELECT tenant_id FROM tasks WHERE id = '${made}')`));
  assert.deepEqual([limit.warn_after_minutes, limit.breach_after_minutes], [1080, 1440]);
  const is = { title: 'Check the gates', description: '', program: 'imtithal', priority: 'normal', status: 'open', scope_kind: 'sector', sector_id: arafat, assignee_id: null, sla_profile_id: limit.id };
  const { scope_kind: _, ...row } = is;
  await verifyCreated({ api, sql }, { table: 'tasks', path: '/api/v1/tasks', id: made, by: gpm, other: other.gpm, action: 'task.created', row, seen: is });
});

test('a task for one tent and one person, with the same time limit used again', async () => {
  await button('Back').click();
  await button('New region').click(); await fill({ Name: 'Kenya', 'Country code': 'KE' }); await button('Mina').click(); await send(); await toast('Kenya added');
  await button('Camps').click(); await button('New camp').click(); await fill({ 'Camp number': '8/41' }); await send(); await toast('Camp 8/41 added');
  await button('Tents').click(); await button('New tent').click(); await send(); await toast('Tent 001 added');
  await button('Back').click();
  await button('New user').click(); await fill({ 'Full name': 'Grace Otieno', Phone: '+966 50 555 0141' }); await panel().getByRole('group', { name: 'Role' }).getByRole('button', { name: 'Camp Manager' }).click();
  await button('Mina').click(); await pick('Region', 'Kenya'); await pick('Camp', 'Camp 8/41'); await send(); await button('Done').click(); await button('Back').click();
  tent = await id('tents', `camp_id = (SELECT id FROM camps WHERE name = '8/41')`); person = await id('users', `full_name = 'Grace Otieno'`);

  await button('New task').click();
  await fill({ Task: 'Repair the cable', Details: 'At the entrance.' }); await among('Type', 'Cahiziye'); await button('Mina').click();
  await pick('Region', 'Kenya'); await pick('Camp', 'Camp 8/41'); await pick('Tent', 'Tent 001'); await pick('Assign to', 'Grace Otieno'); await pick('Priority', 'Critical');
  const t = await added('Repair the cable');
  assert.deepEqual([t.scope_kind, t.scope_id, t.assignee_id, t.priority, t.program, t.description], ['tent', tent, person, 'urgent', 'cahiziye', 'At the entrance.']);
  await button('New task').click();
  await fill({ Task: 'Count the beds' }); await among('Type', 'Quality'); await button('Mina').click(); await pick('Region', 'Kenya'); await pick('Camp', 'Camp 8/41'); await button('2 h').click();
  const c = await added('Count the beds');
  assert.deepEqual([c.scope_kind, c.program], ['camp', 'quality_quantity']);
  assert.equal(await sql(`SELECT string_agg(name, ',' ORDER BY breach_after_minutes) FROM sla_profiles WHERE tenant_id = (SELECT tenant_id FROM tasks WHERE id = '${c.id}')`), '2 h,24 h');
});

test('when only the answer is lost, sending again does not make the task twice', async () => {
  await button('New task').click(); await fill({ Task: 'Clear the exit' }); await among('Type', 'Imtithal'); await button('Arafat').click();
  await ui.page.route('**/api/v1/tasks', async (r) => { await r.fetch(); await r.abort(); }, { times: 1 });
  await send(); await alert('No connection');
  assert.equal(await stored('Clear the exit'), 1);
  await send(); await toast('Clear the exit added');
  assert.equal(await stored('Clear the exit'), 1);
});

test('a person of the samples without an account is refused with a reason', async () => {
  await button('New task').click(); await fill({ Task: 'For a sample' }); await among('Type', 'Imtithal'); await button('Arafat').click(); await pick('Assign to', 'Khalid Al-Mutairi'); await send();
  await alert('Khalid Al-Mutairi has no account');
  assert.equal(await stored('For a sample'), 0);
});

test('the backend itself refuses what is wrong or not allowed', async () => {
  const none = '00000000-0000-7000-8000-000000000000', good = { title: 'Never done', program: 'imtithal', scope_kind: 'sector', scope_id: arafat };
  for (const [why, body, who, status, code] of [
    ['no title', { ...good, title: ' ' }, gpm, 400, 'task_invalid'],
    ['no type', { ...good, program: undefined }, gpm, 400, 'task_invalid'],
    ['unknown tent', { ...good, scope_kind: 'tent', scope_id: none }, gpm, 404, 'tent_not_found'],
    ['unknown person', { ...good, assignee_id: none }, gpm, 404, 'assignee_not_found'],
    ['unknown time limit', { ...good, sla_profile_id: none }, gpm, 404, 'sla_profile_not_found'],
    ['another company', good, other.gpm, 404, 'sector_not_found'],
    ['a Sector GM', good, junior, 403, 'permission_denied'],
  ]) {
    const r = await post(body, who);
    assert.deepEqual([r.status, r.body.code], [status, code], why);
  }
  assert.equal(await stored('Never done'), 0);
});

test('the page had no errors', () => assert.deepEqual(ui.errors, []));
