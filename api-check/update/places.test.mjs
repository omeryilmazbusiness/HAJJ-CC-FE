/** Update, places: the forms of a region, a camp and a tent in the control panel, for records that the screen has made and for those it knows as samples. */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { stack } from '../given.mjs';
import { call } from '../people.mjs';
import { addCamp, addRegion, corners, degrees, leaveEditor, newRecord, openAs } from '../screen.mjs';

const { api, web, sql, more, other } = stack, { gpm, junior, arafat } = more;
const as = (who) => ({ token: who.token, tenant: who.tenant }), make = async (path, body) => { const r = await call(api, 'POST', `/api/v1/${path}`, { ...as(gpm), body }); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body; };
const row = async (table, id) => JSON.parse(await sql(`SELECT row_to_json(t) FROM ${table} t WHERE id = '${id}'`));
const log = (id) => sql(`SELECT string_agg(action || ' ' || actor_id, ', ' ORDER BY action) FROM audit_log WHERE entity_id = '${id}'`);
let ui, region;
before(async () => { ui = await openAs(web, gpm); region = await make('regions', { sector_id: arafat, code: 'SDN', name: 'Sudan', country_code: 'SD' }); });
after(() => ui?.close());

const panel = () => ui.page.locator('.cp'), button = (name) => panel().getByRole('button', { name, exact: true }), field = (name) => panel().getByLabel(name, { exact: true });
const send = () => panel().locator('button[type=submit]').click(), toast = (text) => ui.page.locator('.cp-toast', { hasText: text }).waitFor();
const alert = (text) => ui.page.getByRole('alert').filter({ hasText: text }).waitFor();
const open = (name) => panel().locator('.cp-list .cp-row', { hasText: name }).first().click();
const fixed = async () => (await panel().locator('.cp-fix').allTextContents()).join(' | ');
const pick = async (label, value) => { const line = panel().locator('.cp-line').filter({ has: ui.page.locator('.cp-lb', { hasText: new RegExp(`^${label}$`) }) }); await line.locator('.cp-val').click(); await line.locator('li button').filter({ hasText: value }).click(); };
let camp, tent;

test('a region gets another name; its country stays', async () => {
  await newRecord(ui.page, 'New region');
  await addRegion(ui.page, { sector: 'Arafat', name: 'Uganda', code: 'UG', at: degrees('Arafat', 210, -590) }); await toast('Uganda added');
  const { id } = JSON.parse(await sql(`SELECT row_to_json(r) FROM regions r WHERE name = 'Uganda'`));
  await open('Uganda');
  assert.equal(await fixed(), 'UG | Arafat');
  await field('Name').fill('Uganda and Rwanda'); await send(); await toast('Uganda and Rwanda saved');
  assert.equal(await panel().locator('.cp-toast button').count(), 0, 'no Undo for what the backend keeps');
  const r = await row('regions', id);
  assert.deepEqual([r.name, r.code, r.country_code], ['Uganda and Rwanda', 'UGA', 'UG']);
  assert.equal(await log(id), `region.created ${gpm.id}, region.updated ${gpm.id}`);
});

test('saving without a change asks nothing of the backend', async () => {
  let asked = 0; const count = (r) => { if (r.method() === 'PUT') asked++; };
  ui.page.on('request', count);
  await open('Uganda and Rwanda'); await send(); await toast('Uganda and Rwanda saved');
  ui.page.off('request', count);
  assert.equal(asked, 0);
});

test('a camp is written in another way, but keeps its digits', async () => {
  await button('Camps').click(); await button('New camp').click(); await addCamp(ui.page, { sector: 'Arafat', region: 'Uganda and Rwanda', name: '9/41', ring: corners('Arafat', 200, -600, 230, -570) }); await toast('Camp 9/41 added');
  camp = JSON.parse(await sql(`SELECT row_to_json(c) FROM camps c WHERE name = '9/41'`)).id;
  await open('Camp 9/41');
  assert.equal(await fixed(), 'Arafat | Uganda and Rwanda');
  await field('Camp number').fill('9/42'); await send(); await panel().getByText('The digits are on the printed QR codes').waitFor();
  await field('Camp number').fill('94/1'); await send(); await toast('Camp 94/1 saved');
  const c = await row('camps', camp);
  assert.deepEqual([c.name, c.number], ['94/1', 941]);
});

test('what a camp is planned for is said, changed and taken back', async () => {
  const plan = async () => { const c = await row('camps', camp); return [c.planned_pilgrims, c.official_places, c.package_class, c.ground_m2, c.square, c.transport, c.built_by, c.handover_paper]; };
  await open('Camp 94/1'); assert.equal(await field('Pilgrims').inputValue(), '');
  await field('Pilgrims').fill('٢٠٠٠ حاج'); await field('Official places').fill('2,100'); await button('3').click(); await field('Ground, m²').fill('4968'); await field('Square').fill('117C');
  await button('Kidana').click(); await button('Shuttle buses').click(); await button('Found').click(); await send(); await toast('Camp 94/1 saved');
  assert.deepEqual(await plan(), [2000, 2100, 3, 4968, '117C', 'shuttle', 'kidana', true]);
  // A second press takes a choice back, and an empty number is "not known".
  await open('Camp 94/1'); assert.equal(await field('Official places').inputValue(), '2100'); await button('Shuttle buses').click(); await field('Pilgrims').fill(''); await send(); await toast('Camp 94/1 saved');
  assert.deepEqual(await plan(), [0, 2100, 3, 4968, '117C', '', 'kidana', true]);
  assert.equal(await sql(`SELECT count(*) FROM audit_log WHERE entity_id = '${camp}' AND action = 'camp.updated'`), '3');
});

test('a tent changes, and what the form does not show stays', async () => {
  tent = (await make('tents', { camp_id: camp, number: 1, name: '001', audience: 'private', category: 'pilgrim_accommodation', service_class: 'vip', quality_grade: 'A', status: 'planned', max_capacity: 50 })).id;
  await button('Tents').click(); await button('New tent').click(); await field('Number').fill('2'); await field('Pilgrims').fill('40'); await send(); await leaveEditor(ui.page); await toast('Tent 002 added');
  const made = JSON.parse(await sql(`SELECT row_to_json(t) FROM tents t WHERE camp_id = '${camp}' AND number = 2`)).id;
  // Known to the backend only.
  await sql(`UPDATE tents SET accessible_slots = 2, peak_height_m = 4, fabric_spec = 'PVC' WHERE id = '${made}'`);
  await open('Tent 002');
  assert.equal(await fixed(), 'Arafat | Uganda and Rwanda | Camp 94/1 | 002');
  await button('10 × 10 m').click(); await field('Pilgrims').fill('45'); await pick('Status', 'Ready'); await send(); await toast('Tent 002 saved');
  let t = await row('tents', made);
  assert.deepEqual([t.max_capacity, t.status, t.service_class, t.quality_grade, t.width_m, t.area_sqm, t.number, t.accessible_slots, t.peak_height_m, t.fabric_spec], [45, 'ready', 'vip', 'A', 10, 100, 2, 2, 4, 'PVC']);
  // From a pilgrim tent to a kitchen and back.
  await open('Tent 002'); await pick('Use', 'Kitchen'); await send(); await toast('Tent 002 saved');
  t = await row('tents', made);
  assert.deepEqual([t.audience, t.category, t.public_kind, t.service_class], ['public', 'food', 'food', null]);
  await open('Tent 002'); await pick('Use', 'Pilgrim'); await send(); await toast('Tent 002 saved');
  t = await row('tents', made);
  assert.deepEqual([t.audience, t.service_class, t.public_kind, t.opens_minute], ['private', 'vip', null, null]);
});

test('a refusal and a lost connection are shown, and the form stays filled in', async () => {
  await make('regions', { sector_id: arafat, code: 'RWA', name: 'Rwanda', country_code: 'RW' });
  await button('Regions').click(); await open('Uganda and Rwanda'); await field('Name').fill('Rwanda'); await send();
  await alert('already has a region with this name');
  await field('Name').fill('Uganda');
  await ui.page.route(`**/api/v1/regions/*`, (r) => (r.request().method() === 'PUT' ? r.abort() : r.fallback()));
  await send(); await alert('No connection'); await ui.page.unroute(`**/api/v1/regions/*`);
  assert.equal(await field('Name').inputValue(), 'Uganda');
  await panel().locator('button[type=submit]').dblclick(); await toast('Uganda saved');
  assert.equal(await sql(`SELECT count(*) FROM regions WHERE name = 'Uganda'`), '1');
});

test('the backend itself refuses what is wrong or not allowed', async () => {
  const good = { code: 'SDN', name: 'Sudan 2', country_code: 'SD' }, put = (path, body, who) => call(api, 'PUT', `/api/v1/${path}`, { ...as(who), body });
  for (const [why, path, body, who, status, code] of [
    ['no name', `regions/${region.id}`, { ...good, name: ' ' }, gpm, 400, 'region_invalid'],
    ['another company', `regions/${region.id}`, good, other.gpm, 404, 'region_not_found'],
    ['a Sector GM', `regions/${region.id}`, good, junior, 403, 'permission_denied'],
    ['no camp number', `camps/${camp}`, { name: '' }, gpm, 400, 'camp_invalid'],
    ['a camp of another company', `camps/${camp}`, { name: '1/1' }, other.gpm, 404, 'camp_not_found'],
    ['a tent of another company', `tents/${tent}`, { number: 1, name: '001', audience: 'public', category: 'other', public_kind: 'other', max_capacity: 1, status: 'ready' }, other.gpm, 404, 'tent_not_found'],
  ]) {
    const r = await put(path, body, who);
    assert.deepEqual([r.status, r.body.code], [status, code], why);
  }
  assert.equal((await row('regions', region.id)).name, 'Sudan');
});

test('the page had no errors', () => assert.deepEqual(ui.errors, []));
