/** Create, camp: the form "New camp" of the control panel, and the loading of the real camps. */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { stack } from '../given.mjs';
import { call } from '../people.mjs';
import { loadPlaces } from '../places.mjs';
import { newRecord, openAs, reopen } from '../screen.mjs';
import { verifyCreated } from '../verify.mjs';

const { api, web, sql, main, other } = stack, { gpm, junior, arafat } = main;
const post = (body, who = gpm) => call(api, 'POST', '/api/v1/camps', { token: who.token, tenant: who.tenant, body });
const stored = async (name) => Number(await sql(`SELECT count(*) FROM camps c JOIN tenants t ON t.id = c.tenant_id WHERE t.slug = 'emaar' AND c.name = '${name}'`));
let ui, region, season;
before(async () => { ui = await openAs(web, gpm); });
after(() => ui?.close());

const panel = () => ui.page.locator('.cp'), send = () => panel().locator('button[type=submit]').click();
const alert = (text) => ui.page.getByRole('alert').filter({ hasText: text }).waitFor();
const number = (x) => panel().getByLabel('Camp number').fill(x);
const pick = async (label, value) => { const line = panel().locator('.cp-line').filter({ has: ui.page.locator('.cp-lb', { hasText: new RegExp(`^${label}$`) }) }); await line.locator('.cp-val').click(); await line.locator('li button').filter({ hasText: value }).click(); };
/** The form starts in the region that was looked at last. */
const again = () => panel().getByRole('button', { name: 'New camp', exact: true }).click();

test('a camp cannot be stored before its region', async () => {
  await newRecord(ui.page, 'New camp');
  await number('9/99'); await send();
  await panel().locator('.cp-line.bad', { hasText: 'Region' }).getByText('Fill this in').waitFor();
  assert.equal(await stored('9/99'), 0);
});

test('the real regions and camps are loaded once, with the codes of the stickers', async () => {
  const dry = await loadPlaces(api, gpm, false);
  assert.deepEqual([dry.regions.length, dry.camps.length], [16, 76]);
  assert.equal(await stored('12/204'), 0, 'without --write nothing is stored');
  const first = await loadPlaces(api, gpm, true);
  assert.deepEqual([first.regions, first.camps], [dry.regions, dry.camps]);
  assert.ok(first.camps.includes('ARF-IRQ-C2156') && first.camps.includes('MNA-EGY-C12204'));
  const second = await loadPlaces(api, gpm, true);
  assert.deepEqual([second.regions.length, second.camps.length, second.plans.length, second.present], [0, 0, 0, 92]);
  // What a camp is planned for comes with it. Where it is missing it is added, and what somebody has said stays.
  const one = `WHERE sector_id = '${arafat}' AND number = 1356`, plan = () => sql(`SELECT concat_ws(' ', planned_pilgrims, official_places, package_class, ground_m2, square, transport, built_by, handover_paper) FROM camps ${one}`);
  assert.equal(await plan(), '3633 3721 3 10003 48 regular contractor t');
  await sql(`UPDATE camps SET planned_pilgrims = 0, official_places = 0, package_class = 0, ground_m2 = 0, square = '', transport = '', built_by = '', handover_paper = false ${one}`);
  await sql(`UPDATE camps SET planned_pilgrims = 5 WHERE number = 2156 AND sector_id = '${arafat}'`);
  assert.deepEqual((await loadPlaces(api, gpm, true)).plans, ['ARF-IRQ-C1356']); assert.equal(await plan(), '3633 3721 3 10003 48 regular contractor t');
  assert.equal(await sql(`SELECT planned_pilgrims FROM camps WHERE number = 2156 AND sector_id = '${arafat}'`), '5');
  region = await sql(`SELECT id FROM regions WHERE sector_id = '${arafat}' AND code = 'IRQ'`);
  season = await sql(`SELECT s.id FROM seasons s JOIN tenants t ON t.id = s.tenant_id WHERE t.slug = 'emaar'`);
});

test('the screen stores the camp in the right region and season', async () => {
  // The unfinished form is still there, and the regions have come meanwhile.
  await reopen(ui.page); assert.equal(await panel().getByLabel('Camp number').inputValue(), '9/99'); await panel().getByRole('button', { name: 'Arafat', exact: true }).click(); await pick('Region', 'Iraq');
  const [answer] = await Promise.all([ui.page.waitForResponse((r) => r.url().endsWith('/api/v1/camps') && r.request().method() === 'POST'), send()]);
  assert.equal(answer.status(), 201);
  const { id } = await answer.json();
  await ui.page.locator('.cp-toast', { hasText: 'Camp 9/99 added' }).waitFor();
  const is = { name: '9/99', number: 999, region_id: region, sector_id: arafat, season_id: season };
  await verifyCreated({ api, sql }, { table: 'camps', path: '/api/v1/camps', id, by: gpm, other: other.gpm, action: 'camp.created', row: is, seen: is });
});

test('five digits fit, and the same digits are refused with a reason', async () => {
  await again(); await number('88/301'); await send();
  await ui.page.locator('.cp-toast', { hasText: 'Camp 88/301 added' }).waitFor();
  assert.equal(await sql(`SELECT number FROM camps WHERE name = '88/301'`), '88301');
  await again(); await number('99/9'); await send();
  await alert('the same digits');
  await number('123/456'); await send();
  await alert('up to five digits');
  assert.equal(await stored('99/9') + await stored('123/456'), 0);
});

test('the backend itself refuses what is wrong or not allowed', async () => {
  const good = { region_id: region, season_id: season, number: 777, name: '7/77' }, none = '00000000-0000-7000-8000-000000000000';
  for (const [why, body, who, status, code] of [
    ['no name', { ...good, name: '' }, gpm, 400, 'camp_invalid'],
    ['number 0', { ...good, number: 0 }, gpm, 400, 'camp_invalid'],
    ['number too long', { ...good, number: 100000 }, gpm, 400, 'camp_invalid'],
    ['same name', { ...good, name: '9/99' }, gpm, 409, 'camp_name_taken'],
    ['unknown region', { ...good, region_id: none }, gpm, 404, 'region_not_found'],
    ['unknown season', { ...good, season_id: none }, gpm, 404, 'season_not_found'],
    ['another company', good, other.gpm, 404, 'region_not_found'],
    ['a Sector GM', good, junior, 403, 'permission_denied'],
  ]) {
    const r = await post(body, who);
    assert.deepEqual([r.status, r.body.code], [status, code], why);
  }
  assert.equal(await stored('7/77'), 0);
});

test('the page had no errors', () => assert.deepEqual(ui.errors, []));
