/** Create, user: the form "New user" of the control panel, for each of the four roles, and the first password. */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { stack } from '../given.mjs';
import { call, signIn } from '../people.mjs';
import { addCamp, addRegion, corners, degrees, leaveEditor, newRecord, openAs } from '../screen.mjs';
import { verifyCreated } from '../verify.mjs';

const { api, web, sql, main, other } = stack, { gpm, junior, admin, arafat } = main;
const as = (who) => ({ token: who.token, tenant: who.tenant });
const post = (body, who = gpm) => call(api, 'POST', '/api/v1/users', { ...as(who), body });
const stored = async (name) => Number(await sql(`SELECT count(*) FROM users WHERE full_name = '${name}'`));
let ui, places;
before(async () => { ui = await openAs(web, gpm); });
after(() => ui?.close());

const panel = () => ui.page.locator('.cp'), send = () => panel().locator('button[type=submit]').click();
const button = (name) => panel().getByRole('button', { name, exact: true });
const toast = (text) => ui.page.locator('.cp-toast', { hasText: text }).waitFor();
const alert = (text) => ui.page.getByRole('alert').filter({ hasText: text }).waitFor();
const fill = async (values) => { for (const [label, value] of Object.entries(values)) await panel().getByLabel(label, { exact: true }).fill(value); };
const role = (name) => panel().getByRole('group', { name: 'Role' }).getByRole('button', { name }).click();
const pick = async (label, value) => { const line = panel().locator('.cp-line').filter({ has: ui.page.locator('.cp-lb', { hasText: new RegExp(`^${label}$`) }) }); await line.locator('.cp-val').click(); await line.locator('li button').filter({ hasText: value }).click(); };
/** Sends the form and returns the answer of the backend and the password on the screen. */
async function added(name) {
  const [answer] = await Promise.all([ui.page.waitForResponse((r) => r.url().endsWith('/api/v1/users') && r.request().method() === 'POST'), send()]);
  assert.equal(answer.status(), 201, await answer.text());
  await panel().locator('.cp-added h3', { hasText: name }).waitFor();
  const shown = await panel().locator('.cp-pass b').textContent(), body = await answer.json();
  assert.equal(shown, body.temporary_password);
  return { user: body.user, password: shown };
}

test('a Sector GM: stored, shown once, and able to sign in with the first password', async () => {
  await newRecord(ui.page, 'New user');
  await fill({ 'Full name': 'Layla Hamdan', Phone: '050 555 0101', Email: 'Layla@Check.example.com' });
  await role('Sector GM'); await button('Arafat').click(); await send();
  await panel().getByText('Start with the country code').waitFor();
  assert.equal(await stored('Layla Hamdan'), 0);
  await fill({ Phone: '+966 50 555 0101' });
  const { user, password } = await added('Layla Hamdan');
  const is = { full_name: 'Layla Hamdan', email: 'layla@check.example.com', phone: '+966505550101' };
  await verifyCreated({ api, sql }, { table: 'users', path: '/api/v1/users', id: user.id, by: gpm, other: other.admin, action: 'user.created', also: ['role.assigned'], row: is, seen: is });
  assert.deepEqual(user.assignments.map((a) => [a.role_name, a.scope_id]), [['Sector GM', arafat]]);
  await signIn(api, 'emaar', is.email, password);
  await signIn(api, 'emaar', is.phone, password);
  await button('Done').click();
  assert.equal(await ui.page.getByText(password).count(), 0, 'the password is gone from the screen');
});

test('a Supervisor, a Camp Manager and an Amir, each on the right place', async () => {
  // Places that no other file makes, added on the screen so that the form can offer them.
  await button('Back').click();
  await button('New region').click(); await addRegion(ui.page, { sector: 'Mina', name: 'Ghana', code: 'GH', at: degrees('Mina', -220, -90) }); await toast('Ghana added');
  await button('Camps').click(); await button('New camp').click(); await addCamp(ui.page, { region: 'Ghana', name: '6/31', ring: corners('Mina', -230, -100, -200, -70) }); await toast('Camp 6/31 added');
  await button('Tents').click(); await button('New tent').click(); await send(); await leaveEditor(ui.page); await toast('Tent 001 added');
  const id = async (table, where) => sql(`SELECT id FROM ${table} WHERE ${where}`);
  places = { region: await id('regions', `name = 'Ghana'`), camp: await id('camps', `name = '6/31'`) }; places.tent = await id('tents', `camp_id = '${places.camp}'`);
  await button('Back').click();
  for (const [name, title, label, n, place] of [['Musa Bello', 'Region Supervisor', 'Supervisor', 2, places.region], ['Aisha Noor', 'Camp Manager', 'Camp Manager', 3, places.camp], ['Omar Said', 'Amir', 'Amir', 4, places.tent]]) {
    await button('New user').click(); await fill({ 'Full name': name, Phone: `+966 50 555 010${n}` }); await role(label); await button('Mina').click(); await pick('Region', 'Ghana');
    if (n > 2) await pick('Camp', 'Camp 6/31');
    if (n > 3) { await send(); await panel().getByText('Fill this in').waitFor(); await pick('Tent', 'Tent 001'); }
    const { user } = await added(name);
    assert.deepEqual(user.assignments.map((a) => [a.role_name, a.scope_id]), [[title, place]], name);
    await button('Done').click(); await button('Back').click();
  }
});

test('a refusal and a lost connection are shown, and the form stays filled in', async () => {
  await button('New user').click(); await fill({ 'Full name': 'Second Layla', Phone: '00966 50 555 0101' }); await role('Sector GM'); await button('Mina').click(); await send();
  await alert('already has this phone number');
  assert.equal(await stored('Second Layla'), 0);
  await fill({ Phone: '+966505550109' });
  await ui.page.route('**/api/v1/users', (r) => r.abort(), { times: 1 });
  await send(); await alert('No connection');
  await panel().locator('button[type=submit]').dblclick(); await panel().locator('.cp-added h3', { hasText: 'Second Layla' }).waitFor();
  assert.equal(await stored('Second Layla'), 1);
});

test('the first password survives closing the panel, until Done', async () => {
  const shown = panel().locator('.cp-pass b'), password = await shown.textContent();
  await ui.page.locator('.gh-brand').click({ force: true }); await shown.waitFor({ state: 'hidden' });
  await ui.page.click('.gh-brand'); await shown.waitFor();
  assert.equal(await shown.textContent(), password);
});

test('the backend itself refuses what is wrong or not allowed', async () => {
  const roles = (await call(api, 'GET', '/api/v1/roles', as(admin))).body.items, id = (name) => roles.find((r) => r.name === name).id;
  const good = { full_name: 'Never Ever', phone: '+966505550199', assignments: [{ role_id: id('Sector GM'), scope_id: arafat }] };
  for (const [why, body, who, status, code] of [
    ['no name', { ...good, full_name: '' }, gpm, 400, 'user_invalid'],
    ['no phone and no email', { ...good, phone: undefined }, gpm, 400, 'user_invalid'],
    ['a local number', { ...good, phone: '0505550199' }, gpm, 400, 'user_invalid'],
    ['no role', { ...good, assignments: [] }, gpm, 400, 'user_invalid'],
    ['an Amir on a camp', { ...good, assignments: [{ role_id: id('Amir'), scope_id: places.camp }] }, gpm, 400, 'assignment_invalid'],
    ['another GPM', { ...good, assignments: [{ role_id: id('GPM'), scope_id: null }] }, gpm, 403, 'role_not_junior'],
    ['a Sector GM making a Sector GM', good, junior, 403, 'role_not_junior'],
  ]) {
    const r = await post(body, who);
    assert.deepEqual([r.status, r.body.code], [status, code], why);
  }
  assert.equal(await stored('Never Ever'), 0);
});

test('the page had no errors', () => assert.deepEqual(ui.errors, []));
