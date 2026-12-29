/** Create, ready issue: the form of the QMS board for a likely problem of a thing in a tent. */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { stack } from '../given.mjs';
import { call } from '../people.mjs';
import { openAs } from '../screen.mjs';
import { verifyCreated } from '../verify.mjs';

const { api, web, sql, main, other } = stack, { gpm, junior } = main, PATH = '/api/v1/qms/ready-issues';
const post = (body, who = gpm) => call(api, 'POST', PATH, { token: who.token, tenant: who.tenant, body });
const stored = async (name) => Number(await sql(`SELECT count(*) FROM qms_ready_issues WHERE name = '${name}'`));
let ui;
before(async () => {
  ui = await openAs(web, gpm);
  await ui.page.locator('.gh-nav').getByRole('link', { name: 'QMS' }).click();
  await ui.page.getByText('Ready issues', { exact: true }).click();
});
after(() => ui?.close());

const form = () => ui.page.locator('.qre'), save = () => form().getByRole('button', { name: 'Save' });
const kind = (name) => ui.page.locator('.qrk').getByRole('button', { name }).click();
const add = async (name, arabic = '') => { await ui.page.getByRole('button', { name: 'Add issue' }).click(); await form().getByLabel('Name', { exact: true }).fill(name); await form().getByLabel('Name in Arabic').fill(arabic); };
const shown = (name) => ui.page.locator('.qrg').getByRole('button', { name, exact: true }).waitFor();
const answer = () => ui.page.waitForResponse((r) => r.url().endsWith(PATH) && r.request().method() === 'POST');

test('a ready issue with everything filled in', async () => {
  await add('  Remote control lost ', 'جهاز التحكم مفقود');
  await form().getByRole('button', { name: 'Critical' }).click(); await form().getByRole('button', { name: 'missing' }).click();
  const [r] = await Promise.all([answer(), save().click()]);
  assert.equal(r.status(), 201, await r.text());
  await shown('Remote control lost');
  const is = { item: 'ac_unit', name: 'Remote control lost', name_ar: 'جهاز التحكم مفقود', icon: 'missing', severity: 'critical' };
  await verifyCreated({ api, sql }, { table: 'qms_ready_issues', path: PATH, listed: true, id: (await r.json()).id, by: gpm, other: other.gpm, action: 'qms_ready_issue.created', row: { ...is, created_by: gpm.id }, seen: is });
});

test('every thing in the list is known to the backend', async () => {
  const names = await ui.page.locator('.qrk b').allTextContents();
  for (const name of names) { await ui.page.locator('.qrk li', { has: ui.page.locator('b', { hasText: new RegExp(`^${name}$`) }) }).getByRole('button').click(); await add('Check me'); await save().click(); await shown('Check me'); }
  assert.deepEqual([names.length, Number(await sql(`SELECT count(DISTINCT item) FROM qms_ready_issues WHERE name = 'Check me' AND name_ar = 'Check me' AND severity = 'normal'`))], [names.length, names.length]);
});

test('a name that somebody else has just used is refused with a reason', async () => {
  assert.equal((await post({ item: 'fan', name: 'Blade bent', icon: 'broken', severity: 'high' })).status, 201);
  await kind('Fan'); await add('blade BENT'); await save().click();
  await form().getByRole('alert').filter({ hasText: 'already in the list' }).waitFor();
  assert.equal(await stored('blade BENT'), 0);
  await form().getByRole('button', { name: 'Cancel' }).click();
});

test('after a lost answer the second try keeps it once, also when pressed twice', async () => {
  await add('Falls over');
  // It arrives, but the answer does not come back.
  await ui.page.route(`**${PATH}`, async (r) => { await r.fetch(); await r.abort(); }, { times: 1 });
  await save().click(); await form().getByRole('alert').filter({ hasText: 'No connection' }).waitFor();
  await save().dblclick(); await shown('Falls over');
  assert.equal(await stored('Falls over'), 1);
});

test('the backend itself refuses what is wrong or not allowed', async () => {
  const good = { item: 'fan', name: 'Good', icon: 'broken', severity: 'high' };
  for (const [why, body, who, status, code] of [
    ['unknown thing', { ...good, item: 'pillow' }, gpm, 400, 'qms_ready_issue_invalid'],
    ['no name', { ...good, name: ' ' }, gpm, 400, 'qms_ready_issue_invalid'],
    ['a long name', { ...good, name: 'x'.repeat(41) }, gpm, 400, 'qms_ready_issue_invalid'],
    ['an icon with markup', { ...good, icon: '<b>' }, gpm, 400, 'qms_ready_issue_invalid'],
    ['a Sector GM', good, junior, 403, 'out_of_scope'],
    ['nobody', good, { tenant: 'emaar' }, 401, 'invalid_token'],
  ]) {
    const r = await post(body, who);
    assert.deepEqual([r.status, r.body.code], [status, code], why);
  }
  assert.equal(await stored('Good'), 0);
});

test('the page had no errors', () => assert.deepEqual(ui.errors, []));
