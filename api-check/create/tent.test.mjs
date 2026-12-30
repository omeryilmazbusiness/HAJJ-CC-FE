/** Create, tent: the form "New tent" of the control panel, for one tent and for several at once. */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { stack } from '../given.mjs';
import { call } from '../people.mjs';
import { addCamp, addRegion, corners, degrees, leaveEditor, newRecord, openAs, reopen } from '../screen.mjs';
import { verifyCreated } from '../verify.mjs';

const { api, web, sql, main, other } = stack, { gpm, junior } = main;
const post = (path, body, who = gpm) => call(api, 'POST', `/api/v1/${path}`, { token: who.token, tenant: who.tenant, body });
let ui, camp;
/** The tents of the camp of this file: number, then the asked columns. */
const stored = async (columns = 'name') => (await sql(`SELECT number, ${columns} FROM tents WHERE camp_id = '${camp}' ORDER BY number`)).split('\n').filter(Boolean);
before(async () => { ui = await openAs(web, gpm); });
after(() => ui?.close());

const panel = () => ui.page.locator('.cp'), send = () => panel().locator('button[type=submit]').click();
const button = (name) => panel().getByRole('button', { name, exact: true });
const toast = (text) => ui.page.locator('.cp-toast', { hasText: text }).waitFor();
const alert = (text) => ui.page.getByRole('alert').filter({ hasText: text }).waitFor();
/** Opens the choice after a label and takes one of its values. */
const pick = async (label, value) => { const line = panel().locator('.cp-line').filter({ has: ui.page.locator('.cp-lb', { hasText: new RegExp(`^${label}$`) }) }); await line.locator('.cp-val').click(); await line.locator('li button').filter({ hasText: value }).click(); };
const answerOf = (end) => ui.page.waitForResponse((r) => r.url().endsWith(end) && r.request().method() === 'POST');

test('a tent cannot be stored before its camp', async () => {
  // Another file may just be loading the real camps, so an empty system is made here.
  await ui.page.route('**/api/v1/regions?*', (r) => r.fulfill({ json: { items: [], next_cursor: null } }), { times: 1 });
  await newRecord(ui.page, 'New tent'); await send();
  await panel().locator('.cp-line.bad', { hasText: 'Camp' }).getByText('Fill this in').waitFor();
  await button('Back').click(); await reopen(ui.page);
});

test('region, camp and tent, one after the other on the screen', async () => {
  await button('New region').click();
  await addRegion(ui.page, { sector: 'Mina', name: 'Senegal', code: 'SN', at: degrees('Mina', -290, -90) }); await toast('Senegal added');
  await button('Camps').click(); await button('New camp').click();
  const [made] = await Promise.all([answerOf('/camps'), addCamp(ui.page, { region: 'Senegal', name: '5/21', ring: corners('Mina', -300, -100, -270, -70) })]);
  camp = (await made.json()).id;
  await toast('Camp 5/21 added');

  await button('Tents').click(); await button('New tent').click();
  await panel().getByLabel('Pilgrims').fill('40');
  const [answer] = await Promise.all([answerOf('/tents'), send()]);
  assert.equal(answer.status(), 201);
  const { id } = await answer.json();
  await leaveEditor(ui.page); await toast('Tent 001 added');
  const is = { code: 'MNA-SEN-C521-T001', number: 1, name: '001', camp_id: camp, audience: 'private', category: 'pilgrim_accommodation', service_class: 'standard', quality_grade: 'C', max_capacity: 40, status: 'planned' };
  await verifyCreated({ api, sql }, { table: 'tents', path: '/api/v1/tents', id, by: gpm, other: other.gpm, action: 'tent.created', row: is, seen: is });
  const { body } = await call(api, 'GET', `/api/v1/tents/${id}`, { token: gpm.token, tenant: gpm.tenant });
  assert.deepEqual([body.dimensions.width_m, body.dimensions.length_m, body.dimensions.area_sqm], [8, 8, 64]);
});

test('several at once, of a shared use', async () => {
  await button('New tent').click();
  await pick('Use', 'Kitchen'); await pick('Status', 'Ready'); await panel().getByLabel('Pilgrims').fill('');
  for (let i = 0; i < 2; i++) await button('More').click();
  await Promise.all([answerOf('/tents/import'), send()]);
  await leaveEditor(ui.page); await toast('3 tents added');
  assert.deepEqual(await stored('name, audience, category, public_kind, max_capacity, status'), ['1|001|private|pilgrim_accommodation||40|planned', ...[2, 3, 4].map((n) => `${n}|00${n}|public|food|food|1|ready`)]);
});

test('a pilgrim tent takes the class and the grade of its camp', async () => {
  await sql(`UPDATE tents SET service_class = 'vip', quality_grade = 'A' WHERE camp_id = '${camp}' AND number = 1`);
  await button('New tent').click(); await send(); await leaveEditor(ui.page); await toast('Tent 005 added');
  assert.equal((await stored('service_class, quality_grade'))[4], '5|vip|A');
});

test('when somebody else has taken a number, none of the tents is stored', async () => {
  const mine = { name: '007', number: 7, audience: 'public', category: 'toilet', public_kind: 'toilet', max_capacity: 4, status: 'planned', service_hours: { opens_at: '00:00', closes_at: '00:00' } };
  assert.equal((await post('tents', { camp_id: camp, ...mine })).status, 201);
  await button('New tent').click(); await button('More').click(); await send();
  await alert('None of these tents was added');
  assert.equal((await stored()).length, 6);
  await button('Fewer').click(); await panel().getByLabel('Number').fill('7'); await send();
  await alert('already has a tent with this number');
  await panel().getByLabel('Number').fill('6');
  await ui.page.route('**/api/v1/tents', (r) => r.abort(), { times: 1 });
  await send(); await alert('No connection');
  await panel().locator('button[type=submit]').dblclick(); await leaveEditor(ui.page); await toast('Tent 006 added');
  assert.equal((await stored()).length, 7);
});

test('the backend itself refuses what is wrong or not allowed', async () => {
  const good = { camp_id: camp, number: 50, name: '050', audience: 'private', category: 'pilgrim_accommodation', service_class: 'standard', quality_grade: 'B', status: 'planned' }, none = '00000000-0000-7000-8000-000000000000';
  for (const [why, body, who, status, code] of [
    ['no name', { ...good, name: '' }, gpm, 400, 'tent_invalid'],
    ['number 0', { ...good, number: 0 }, gpm, 400, 'tent_invalid'],
    ['no grade', { ...good, quality_grade: undefined }, gpm, 400, 'tent_invalid'],
    ['pilgrims in a kitchen', { ...good, category: 'food' }, gpm, 400, 'tent_invalid'],
    ['same number', { ...good, number: 1 }, gpm, 409, 'tent_code_taken'],
    ['same name', { ...good, name: '001' }, gpm, 409, 'tent_name_taken'],
    ['unknown camp', { ...good, camp_id: none }, gpm, 404, 'camp_not_found'],
    ['another company', good, other.gpm, 404, 'camp_not_found'],
    ['a Sector GM', good, junior, 403, 'permission_denied'],
  ]) {
    const r = await post('tents', body, who);
    assert.deepEqual([r.status, r.body.code], [status, code], why);
  }
  const { camp_id: _, ...row } = good;
  assert.equal((await post(`camps/${camp}/tents/import`, { tents: [row, { ...row, number: 51 }] })).status, 400, 'the same name twice');
  assert.equal((await stored()).length, 7);
});

test('the page had no errors', () => assert.deepEqual(ui.errors, []));
