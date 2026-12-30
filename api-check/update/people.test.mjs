/** Update, contractors and people: their forms in the control panel. */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { stack } from '../given.mjs';
import { call, signIn } from '../people.mjs';
import { newRecord, openAs, reopen } from '../screen.mjs';

const { api, web, sql, more, other } = stack, { gpm, junior, arafat } = more;
const as = (who) => ({ token: who.token, tenant: who.tenant }), get = async (path, who = gpm) => (await call(api, 'GET', `/api/v1/${path}`, as(who))).body;
const make = async (path, body) => { const r = await call(api, 'POST', `/api/v1/${path}`, { ...as(gpm), body }); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body; };
let ui;
before(async () => { ui = await openAs(web, gpm); });
after(() => ui?.close());

const panel = () => ui.page.locator('.cp'), button = (name) => panel().getByRole('button', { name, exact: true }), field = (name) => panel().getByLabel(name, { exact: true });
const send = () => panel().locator('button[type=submit]').click(), toast = (text) => ui.page.locator('.cp-toast', { hasText: text }).waitFor();
const alert = (text) => ui.page.getByRole('alert').filter({ hasText: text }).waitFor();
const fill = async (values) => { for (const [label, value] of Object.entries(values)) await field(label).fill(value); };
const among = (group, name) => panel().getByRole('group', { name: group }).getByRole('button', { name }).click();
const open = (name) => panel().locator('.cp-list .cp-row', { hasText: name }).first().click();
const pick = async (label, value) => { const line = panel().locator('.cp-line').filter({ has: ui.page.locator('.cp-lb', { hasText: new RegExp(`^${label}$`) }) }); await line.locator('.cp-val').click(); await line.locator('li button').filter({ hasText: value }).click(); };
let firm, person;

test('a contractor changes, and what the form does not show stays', async () => {
  await newRecord(ui.page, 'New contractor');
  await fill({ Company: 'Safa Cooling', Contact: 'Huda Salem', Phone: '0125550177' }); await among('Group', 'Structures'); await send(); await toast('Safa Cooling added');
  firm = await sql(`SELECT id FROM contractors WHERE name = 'Safa Cooling'`);
  await sql(`UPDATE contractor_profiles SET tax_id = 'TAX 9', notes = 'Old partner' WHERE contractor_id = '${firm}'`);
  await open('Safa Cooling'); await fill({ Company: 'Safa Air', Work: 'Cooling and heating', Email: 'info@safa.example' }); await among('Group', 'Safety'); await button('Inactive').click(); await send(); await toast('Safa Air saved');
  const c = await get(`contractors/${firm}`), p = await get(`contractors/${firm}/profile`);
  assert.deepEqual([c.name, c.status, p.work, p.trade_group, p.contact_name, p.contact_email, p.tax_id, p.notes], ['Safa Air', 'inactive', 'Cooling and heating', 'safety_hygiene', 'Huda Salem', 'info@safa.example', 'TAX 9', 'Old partner']);
});

test('a contractor that has only a name gets a profile; a taken name is refused', async () => {
  const { id } = await make('contractors', { name: 'Marwa Air', status: 'active' });
  await button('Back').click(); await reopen(ui.page); await panel().locator('.cp-open', { hasText: 'Contractors' }).click();
  await open('Marwa Air'); await among('Group', 'Textiles'); await fill({ Contact: 'New Person', Phone: '0125550179' }); await send(); await toast('Marwa Air saved');
  assert.equal((await get(`contractors/${id}/profile`)).contact_name, 'New Person');
  await open('Safa Air'); await fill({ Company: 'Marwa Air' }); await send(); await alert('already a contractor with this name');
  await button('Back').click(); await button('Back').click();
});

test('a person gets another name and phone number, and keeps the password and the work', async () => {
  await button('New user').click(); await fill({ 'Full name': 'Sara Amin', Phone: '+966 50 555 0901', Email: 'sara@more.example.com' }); await among('Role', 'Sector GM'); await button('Arafat').click(); await send();
  const password = await panel().locator('.cp-pass b').textContent(); await button('Done').click();
  person = { id: await sql(`SELECT id FROM users WHERE full_name = 'Sara Amin'`), password };
  await open('Sara Amin'); await fill({ 'Full name': 'Sara Amin Saleh', Phone: '+966 50 555 0902' }); await send(); await toast('Sara Amin Saleh saved');
  const u = await get(`users/${person.id}`);
  assert.deepEqual([u.full_name, u.phone, u.email, u.assignments.map((a) => a.scope_id).join()], ['Sara Amin Saleh', '+966505550902', 'sara@more.example.com', arafat]);
  await signIn(api, 'more', '+966505550902', password);
});

test('a person gets another role at another place, and only that one', async () => {
  const region = await make('regions', { sector_id: arafat, code: 'IRQ', name: 'Iraq', country_code: 'IQ' });
  await button('Back').click(); await reopen(ui.page); await panel().locator('.cp-open', { hasText: 'Users' }).click();
  await open('Sara Amin Saleh'); await among('Role', 'Supervisor'); await pick('Region', 'Iraq');
  // The old place cannot be taken away: the new one is there already, and saving again completes it.
  await ui.page.route('**/assignments/*', (r) => r.abort(), { times: 1 });
  await send(); await alert('No connection'); await send(); await toast('Sara Amin Saleh saved');
  assert.deepEqual((await get(`users/${person.id}`)).assignments.map((a) => [a.role_name, a.scope_id]), [['Region Supervisor', region.id]]);
  assert.equal(await sql(`SELECT string_agg(action, ', ' ORDER BY action) FROM audit_log WHERE entity_id = '${person.id}'`), 'role.assigned, role.assigned, role.unassigned, user.created, user.updated');
});

test('access is switched off and on again', async () => {
  const active = async () => (await call(api, 'POST', '/api/v1/auth/login', { tenant: 'more', body: { identifier: 'sara@more.example.com', password: person.password } })).status;
  await open('Sara Amin Saleh'); await button('Off').click(); await send(); await toast('Sara Amin Saleh saved');
  assert.deepEqual([(await get(`users/${person.id}`)).status, await active() === 200], ['disabled', false]);
  await open('Sara Amin Saleh'); await button('Allowed').click(); await send(); await toast('Sara Amin Saleh saved');
  assert.equal(await active(), 200);
});

test('somebody who forgot the password gets a new one, shown once', async () => {
  const before = await signIn(api, 'more', 'sara@more.example.com', person.password);
  await open('Sara Amin Saleh'); await field('Full name').fill('Sara A. Saleh');
  await button('New password').click(); await panel().getByRole('alertdialog').getByText('A new password for Sara Amin Saleh?').waitFor(); await button('Not now').click(); assert.equal(await sql(`SELECT count(*) FROM audit_log WHERE entity_id = '${person.id}' AND action LIKE '%password%'`), '0');
  await ui.page.route('**/password-reset', (r) => r.abort(), { times: 1 }); await button('New password').click(); await button('Make it').click(); await alert('No connection'); await button('Make it').click();
  const next = await panel().locator('.cp-pass b').textContent(); assert.ok(next.length > 9 && next !== person.password);
  // The old password and the sessions made with it are gone; the new one has to be changed first.
  const login = async (password) => call(api, 'POST', '/api/v1/auth/login', { tenant: 'more', body: { identifier: 'sara@more.example.com', password } });
  assert.equal((await login(person.password)).status, 401); assert.equal((await call(api, 'GET', '/api/v1/me', { token: before, tenant: 'more' })).status, 401);
  assert.equal((await login(next)).body.password_change_required, true); person.password = next;
  // The form is as it was left.
  await button('Done').click(); assert.equal(await field('Full name').inputValue(), 'Sara A. Saleh'); assert.equal(await panel().getByText(next).count(), 0); await button('Back').click();
});

test('somebody with several places is left alone', async () => {
  const mina = await sql(`SELECT s.id FROM sectors s JOIN tenants t ON t.id = s.tenant_id WHERE t.slug = 'more' AND s.code = 'MNA'`), roles = (await get('roles')).items;
  await call(api, 'POST', `/api/v1/users/${person.id}/assignments`, { ...as(gpm), body: { role_id: roles.find((r) => r.name === 'Sector GM').id, scope_id: mina } });
  await open('Sara Amin Saleh'); await among('Role', 'Sector GM'); await send(); await alert('works in several places');
  assert.equal((await get(`users/${person.id}`)).assignments.length, 2);
});

test('the backend itself refuses what is wrong or not allowed', async () => {
  for (const [why, path, body, who, status, code] of [
    ['no company name', `contractors/${firm}`, { name: '', status: 'active' }, gpm, 400, 'contractor_invalid'],
    ['a contractor of another company', `contractors/${firm}`, { name: 'X Co', status: 'active' }, other.gpm, 404, 'contractor_not_found'],
    ['a wrong email address', `users/${person.id}`, { full_name: 'Some Body', email: 'nope' }, gpm, 400, 'user_invalid'],
    ['a person of another company', `users/${person.id}`, { full_name: 'Some Body', phone: '+966505550999' }, other.gpm, 404, 'user_not_found'],
    ['oneself', `users/${gpm.id}`, { full_name: 'Some Body', email: 'gpm@more.example.com' }, gpm, 403, 'cannot_manage_self'],
    ['the phone number of somebody else', `users/${junior.id}`, { full_name: 'Some Body', phone: '+966505550902' }, gpm, 409, 'user_identifier_taken'],
  ]) {
    const r = await call(api, 'PUT', `/api/v1/${path}`, { ...as(who), body });
    assert.deepEqual([r.status, r.body.code], [status, code], why);
  }
});

test('the page had no errors', () => assert.deepEqual(ui.errors, []));
