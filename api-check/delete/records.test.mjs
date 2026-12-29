/** Delete: every kind of record of the control panel, and the ready issues of the QMS board. */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { stack } from '../given.mjs';
import { call } from '../people.mjs';
import { newRecord, openAs } from '../screen.mjs';

const { api, web, sql, more, other } = stack, { gpm, junior, arafat } = more;
const as = (who) => ({ token: who.token, tenant: who.tenant }), ask = (method, path, body, who = gpm) => call(api, method, `/api/v1/${path}`, { ...as(who), body });
const make = async (path, body) => { const r = await ask('POST', path, body); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body; };
const count = async (table, where) => Number(await sql(`SELECT count(*) FROM ${table} WHERE ${where}`)), idOf = (table, name, column = 'name') => sql(`SELECT id FROM ${table} WHERE ${column} = '${name}'`);
const log = (id) => sql(`SELECT string_agg(action, ', ' ORDER BY action) FROM audit_log WHERE entity_id = '${id}'`);
let ui, region, camp, tent, person;
before(async () => { ui = await openAs(web, gpm); });
after(() => ui?.close());

const panel = () => ui.page.locator('.cp'), button = (name) => panel().getByRole('button', { name, exact: true }), field = (name) => panel().getByLabel(name, { exact: true });
const send = () => panel().locator('button[type=submit]').click(), toast = (text) => ui.page.locator('.cp-toast', { hasText: text }).waitFor();
const alert = (text) => ui.page.getByRole('alert').filter({ hasText: text }).waitFor();
const among = (group, name) => panel().getByRole('group', { name: group }).getByRole('button', { name }).click();
const pick = async (label, value) => { const line = panel().locator('.cp-line').filter({ has: ui.page.locator('.cp-lb', { hasText: new RegExp(`^${label}$`) }) }); await line.locator('.cp-val').click(); await line.locator('li button').filter({ hasText: value }).click(); };
const row = (name) => panel().locator('.cp-list .cp-row', { hasText: name }), open = (name) => row(name).first().click();
/** Home of the panel, then the list of one kind. */
const home = async () => { while (!(await panel().locator('.cp-home').count())) await button('Back').click(); };
const list = async (name) => { await home(); await panel().locator('.cp-home .cp-open', { hasText: name }).click(); };
const confirm = (name = 'Delete') => panel().getByRole('alertdialog').getByRole('button', { name, exact: true }).click();
const gone = async (name, toastText = `${name} deleted`) => { await toast(toastText); assert.equal(await panel().locator('.cp-toast button').count(), 0, 'no Undo'); assert.equal(await row(name).count(), 0); };

test('a region, a camp and a tent are there, with people, things and codes', async () => {
  await newRecord(ui.page, 'New region');
  await field('Name').fill('Chad'); await field('Country code').fill('TD'); await button('Arafat').click(); await send(); await toast('Chad added');
  await button('Camps').click(); await button('New camp').click(); await field('Camp number').fill('8/77'); await send(); await toast('Camp 8/77 added');
  await button('Tents').click(); await button('New tent').click(); await field('Number').fill('1'); await field('Pilgrims').fill('40'); await send(); await toast('Tent 001 added');
  await home();
  await button('New user').click(); await field('Full name').fill('Amina Idriss'); await field('Phone').fill('+966 50 555 0941'); await field('Email').fill('amina@more.example.com');
  await among('Role', 'Amir'); await button('Arafat').click(); await pick('Region', 'Chad'); await pick('Camp', 'Camp 8/77'); await pick('Tent', '001'); await send(); await panel().locator('.cp-pass b').waitFor();
  person = { id: await idOf('users', 'Amina Idriss', 'full_name'), password: await panel().locator('.cp-pass b').textContent() }; await button('Done').click();
  region = await idOf('regions', 'Chad'); camp = await idOf('camps', '8/77'); tent = await sql(`SELECT id FROM tents WHERE camp_id = '${camp}'`);
  await make(`tents/${tent}/assets`, { kind: 'fan', local_code: 'FAN-01', name: 'Fan 01' });
  assert.ok((await ask('POST', `tents/${tent}/qr/ensure`)).status < 300);
  assert.ok(await count('qr_labels', `tent_id = '${tent}' AND revoked_at IS NULL`) > 1);
});

test('what still holds something is refused, in the panel and by the backend', async () => {
  await list('Tents'); await open('Tent 001'); await button('Delete').click();
  await panel().getByText('all its QR codes go with it').waitFor();
  await confirm(); await alert('still has people, tasks or issues');
  if (process.env.SHOT) await ui.page.screenshot({ path: process.env.SHOT });
  await button('Keep').click(); await button('Back').click(); await row('Tent 001').waitFor();
  assert.deepEqual([(await ask('DELETE', `camps/${camp}`)).body.code, (await ask('DELETE', `regions/${region}`)).body.code], ['camp_in_use', 'region_in_use']);
  await list('Camps'); await open('Camp 8/77'); await button('Delete').click(); await panel().getByText('still has 1 tents').waitFor();
  await button('Keep').click();
});

test('a person can no longer sign in and works nowhere, but the name stays', async () => {
  await list('Users'); await open('Amina Idriss'); await button('Delete').click();
  // Disabled already, but the place could not be taken away: a second try completes it.
  await ui.page.route('**/assignments/*', (r) => r.abort(), { times: 1 });
  await confirm(); await alert('No connection'); await confirm(); await gone('Amina Idriss');
  const u = (await ask('GET', `users/${person.id}`)).body;
  assert.deepEqual([u.full_name, u.status, u.assignments.length], ['Amina Idriss', 'disabled', 0]);
  assert.notEqual((await call(api, 'POST', '/api/v1/auth/login', { tenant: 'more', body: { identifier: 'amina@more.example.com', password: person.password } })).status, 200);
  await open('Ahmet K.'); await button('Delete').click(); await confirm(); await alert('Ahmet K. has no account'); await button('Keep').click();
});

test('the tent goes with its things, then the camp, then the region; their codes stop working', async () => {
  const link = await sql(`SELECT payload_url FROM qr_labels WHERE subject_kind = 'tent' AND subject_id = '${tent}' LIMIT 1`), scan = async () => (await call(api, 'GET', new URL(link).pathname, { tenant: 'more' }));
  assert.equal((await scan()).body.revoked, false);
  await make('qr/labels', { purpose: 'camp_ops', subject_id: camp });
  await list('Tents'); await open('Tent 001'); await button('Delete').click(); await confirm(); await gone('Tent 001');
  assert.deepEqual([await count('tents', `id = '${tent}'`), await count('site_assets', `tent_id = '${tent}'`), await count('qr_labels', `tent_id = '${tent}' AND revoked_at IS NULL`)], [0, 0, 0]);
  assert.ok(await count('qr_labels', `subject_id = '${tent}' AND revoked_at IS NOT NULL`) > 0);
  const now = await scan();
  assert.deepEqual([now.status, now.body.revoked, now.body.report.available], [200, true, false]);
  await list('Camps'); await open('Camp 8/77'); await button('Delete').click();
  // The first answer gets lost after the camp is gone.
  await ui.page.route('**/api/v1/camps/*', async (r) => { if (r.request().method() !== 'DELETE') return r.fallback(); await ask('DELETE', `camps/${camp}`); await r.abort(); }, { times: 1 });
  await confirm(); await alert('No connection'); await ui.page.unroute('**/api/v1/camps/*');
  assert.equal(await count('qr_labels', `subject_id = '${camp}' AND revoked_at IS NULL`), 0);
  await confirm(); await gone('Camp 8/77');
  await list('Regions'); await open('Chad'); await button('Delete').click(); await confirm(); await gone('Chad');
  assert.equal(await count('regions', `id = '${region}'`), 0);
  assert.equal(await log(region), 'region.created, region.deleted');
});

test('a contractor goes with its profile, unless it works in a tent', async () => {
  await list('Contractors'); await button('New contractor').click();
  await field('Company').fill('Naqa Pumps'); await field('Contact').fill('Omar Ali'); await field('Phone').fill('0125550178'); await among('Group', 'Safety'); await send(); await toast('Naqa Pumps added');
  const id = await idOf('contractors', 'Naqa Pumps');
  await open('Naqa Pumps'); await button('Delete').click(); await panel().getByRole('alertdialog').getByRole('button', { name: 'Delete' }).dblclick(); await gone('Naqa Pumps');
  assert.deepEqual([await count('contractors', `id = '${id}'`), await count('contractor_profiles', `contractor_id = '${id}'`)], [0, 0]);
});

test('a task is cancelled, also when somebody else was faster', async () => {
  for (const [name, before] of [['Sweep the road'], ['Clean the yard', true]]) {
    await home(); await button('New task').click(); await field('Task').fill(name); await among('Type', 'Imtithal'); await button('Arafat').click(); await send(); await toast(`${name} added`);
    const id = await idOf('tasks', name, 'title');
    if (before) assert.equal((await ask('POST', `tasks/${id}/cancel`)).status, 200);
    await open(name); await button('Cancel task').click(); await confirm('Cancel task'); await gone(name, `${name} cancelled`);
    assert.equal(await sql(`SELECT status FROM tasks WHERE id = '${id}'`), 'cancelled');
  }
  await list('Tasks'); await open('Anchor check'); await button('Cancel task').click(); await confirm('Cancel task'); await alert('This is a sample task');
  await ui.page.locator('.gh-brand').click();
});

test('a ready issue is removed for good; a sample can be brought back', async () => {
  const form = () => ui.page.locator('.qre'), off = () => form().getByRole('button', { name: 'Remove' }).click(), tile = (name) => ui.page.locator('.qrg').getByRole('button', { name, exact: true }), undo = ui.page.locator('.qrt button');
  await ui.page.locator('.gh-nav').getByRole('link', { name: 'QMS' }).click(); await ui.page.getByText('Ready issues', { exact: true }).click();
  await ui.page.getByRole('button', { name: 'Add issue' }).click(); await form().getByLabel('Name', { exact: true }).fill('Drips on beds'); await form().getByRole('button', { name: 'Save' }).click();
  await tile('Drips on beds').click();
  await ui.page.route('**/ready-issues/*', (r) => r.abort(), { times: 1 });
  await off(); await form().getByRole('alert').filter({ hasText: 'No connection' }).waitFor();
  await off(); await ui.page.getByText('Drips on beds removed').waitFor();
  assert.deepEqual([await count('qms_ready_issues', `name = 'Drips on beds'`), await undo.count(), await tile('Drips on beds').count()], [0, 0, 0]);
  await tile('Loud noise').click(); await off(); await undo.click(); await tile('Loud noise').waitFor();
});

test('the backend itself refuses what is not allowed', async () => {
  const [r, c] = [await make('regions', { sector_id: arafat, code: 'MAR', name: 'Morocco', country_code: 'MA' }), await make('contractors', { name: 'Kept Co', status: 'active' })];
  for (const [why, method, path, who, status, code] of [
    ['a region of another company', 'DELETE', `regions/${r.id}`, other.gpm, 404, 'region_not_found'],
    ['a region by a Sector GM', 'DELETE', `regions/${r.id}`, junior, 403, 'permission_denied'],
    ['a contractor of another company', 'DELETE', `contractors/${c.id}`, other.gpm, 404, 'contractor_not_found'],
    ['a contractor by a Sector GM', 'DELETE', `contractors/${c.id}`, junior, 403, 'permission_denied'],
    ['oneself', 'POST', `users/${gpm.id}/disable`, gpm, 403, 'cannot_manage_self'],
    ['a person of another company', 'POST', `users/${junior.id}/disable`, other.gpm, 404, 'user_not_found'],
  ]) {
    const a = await ask(method, path, undefined, who);
    assert.deepEqual([a.status, a.body.code], [status, code], why);
  }
  assert.equal(await count('regions', `id = '${r.id}'`), 1);
});

test('the page had no errors', () => assert.deepEqual(ui.errors, []));
