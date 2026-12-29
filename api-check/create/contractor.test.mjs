/** Create, contractor: the form "New contractor" of the control panel. Name and profile are stored together or not at all. */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { stack } from '../given.mjs';
import { call } from '../people.mjs';
import { newRecord, openAs } from '../screen.mjs';
import { verifyCreated } from '../verify.mjs';

const { api, web, sql, main, other } = stack, { gpm, junior } = main;
const post = (body, who = gpm) => call(api, 'POST', '/api/v1/contractors', { token: who.token, tenant: who.tenant, body });
const stored = async (name) => Number(await sql(`SELECT count(*) FROM contractors WHERE name = '${name}'`));
let ui;
before(async () => { ui = await openAs(web, gpm); });
after(() => ui?.close());

const panel = () => ui.page.locator('.cp'), send = () => panel().locator('button[type=submit]').click();
const toast = (text) => ui.page.locator('.cp-toast', { hasText: text }).waitFor();
const alert = (text) => ui.page.getByRole('alert').filter({ hasText: text }).waitFor();
const fill = async (values) => { for (const [label, value] of Object.entries(values)) await panel().getByLabel(label, { exact: true }).fill(value); };
const again = () => panel().getByRole('button', { name: 'New contractor', exact: true }).click();
const group = (name) => panel().getByRole('group', { name: 'Group' }).getByRole('button', { name }).click();

test('the screen stores the contractor with its profile', async () => {
  await newRecord(ui.page, 'New contractor');
  await fill({ Company: 'Zamzam Cooling', Work: 'Tent cooling', Licence: 'LIC-SA 77', Contact: 'Huda Salem', Phone: '+966 12 555 0177', Email: 'huda@zamzam.example' });
  await group('Structures');
  const [answer] = await Promise.all([ui.page.waitForResponse((r) => r.url().endsWith('/api/v1/contractors') && r.request().method() === 'POST'), send()]);
  assert.equal(answer.status(), 201);
  const { id } = await answer.json();
  await toast('Zamzam Cooling added');
  const is = { name: 'Zamzam Cooling', status: 'active' };
  await verifyCreated({ api, sql }, { table: 'contractors', path: '/api/v1/contractors', id, by: gpm, other: other.gpm, action: 'contractor.created', also: ['contractor_profile.updated'], row: is, seen: is });
  const { body } = await call(api, 'GET', `/api/v1/contractors/${id}/profile`, { token: gpm.token, tenant: gpm.tenant });
  const want = { trade_group: 'structures_hvac', work: 'Tent cooling', licence_no: 'LIC-SA 77', contact_name: 'Huda Salem', contact_phone: '+966 12 555 0177', contact_email: 'huda@zamzam.example' };
  for (const [k, v] of Object.entries(want)) assert.equal(body[k], v, k);
  await panel().locator('.cp-row').filter({ hasText: 'Zamzam Cooling' }).waitFor();
});

test('only what is asked for is needed, and every group fits', async () => {
  for (const [name, button, trade] of [['Two Threads', 'Textiles', 'textiles_interiors'], ['Three Meals', 'Catering', 'catering_disposables'], ['Four Guards', 'Safety', 'safety_hygiene']]) {
    await again(); await fill({ Company: name, Contact: 'Ali Omar', Phone: '0125550178' }); await group(button); await send(); await toast(`${name} added`);
    assert.equal(await sql(`SELECT p.trade_group FROM contractor_profiles p JOIN contractors c ON c.id = p.contractor_id WHERE c.name = '${name}'`), trade);
  }
});

test('a refusal and a lost connection are shown, and the form stays filled in', async () => {
  assert.equal((await post({ name: 'Taken Co', status: 'active' })).status, 201, 'the profile is optional');
  await again(); await fill({ Company: 'taken co', Contact: 'Ali Omar', Phone: '0125550179' }); await group('Safety'); await send();
  await alert('already a contractor with this name');
  assert.equal(await panel().getByLabel('Contact', { exact: true }).inputValue(), 'Ali Omar');
  await fill({ Company: 'Late Co' });
  await ui.page.route('**/api/v1/contractors', (r) => r.abort(), { times: 1 });
  await send(); await alert('No connection');
  assert.equal(await stored('Late Co'), 0);
  await panel().locator('button[type=submit]').dblclick(); await toast('Late Co added');
  assert.equal(await stored('Late Co'), 1);
});

test('a contractor is never stored without its profile, and the backend refuses what is wrong or not allowed', async () => {
  const good = { name: 'Never Co', status: 'active', profile: { trade_group: 'safety_hygiene' } };
  for (const [why, body, who, status, code] of [
    ['no name', { ...good, name: '' }, gpm, 400, 'contractor_invalid'],
    ['unknown group', { ...good, profile: { trade_group: 'tents' } }, gpm, 400, 'contractor_profile_invalid'],
    ['bad email', { ...good, profile: { contact_email: 'nobody' } }, gpm, 400, 'contractor_profile_invalid'],
    ['unknown field', { ...good, profile: { colour: 'red' } }, gpm, 400, 'contractor_profile_invalid'],
    ['same name', { ...good, name: 'ZAMZAM cooling' }, gpm, 409, 'contractor_name_taken'],
    ['a Sector GM', good, junior, 403, 'permission_denied'],
  ]) {
    const r = await post(body, who);
    assert.deepEqual([r.status, r.body.code], [status, code], why);
  }
  assert.equal(await stored('Never Co'), 0);
});

test('the page had no errors', () => assert.deepEqual(ui.errors, []));
