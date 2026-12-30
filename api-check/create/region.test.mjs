/** Create, region: "New region" of the control panel, with its centre. */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call } from '../people.mjs';
import { degrees, editor, newRecord, openAs } from '../screen.mjs';
import { verifyCreated } from '../verify.mjs';
import { stack } from '../given.mjs';

const { api, web, sql, main, other } = stack, { gpm, junior, arafat } = main;
const post = (body, who = gpm) => call(api, 'POST', '/api/v1/regions', { token: who.token, tenant: who.tenant, body });
// By name: the other files work in the same company at the same time.
const stored = async (...names) => Number(await sql(`SELECT count(*) FROM regions WHERE name IN (${names.map((n) => `'${n}'`).join()})`));
let ui;
before(async () => { ui = await openAs(web, gpm); });
after(() => ui?.close());

const form = () => editor(ui.page), fill = async (name, code) => { const p = form(); await p.getByRole('button', { name: 'Arafat', exact: true }).click(); await p.getByLabel('Name', { exact: true }).fill(name); await p.getByLabel('Country code').fill(code); await p.getByLabel('Centre').fill(degrees('Arafat', 200, -600)); };
const send = () => form().getByRole('button', { name: 'Add region' }).click();

test('the screen stores a region, and it is really there', async () => {
  await newRecord(ui.page, 'New region');
  await fill('Türkiye', 'tr');
  const [answer] = await Promise.all([ui.page.waitForResponse((r) => r.url().endsWith('/api/v1/regions') && r.request().method() === 'POST'), send()]);
  assert.equal(answer.status(), 201);
  const { id } = await answer.json();
  await ui.page.locator('.cp-toast', { hasText: 'Türkiye added' }).waitFor();
  assert.equal(await ui.page.locator('.cp-toast button').count(), 0, 'no Undo for what the backend keeps');
  await verifyCreated({ api, sql }, {
    table: 'regions', path: '/api/v1/regions', id, by: gpm, other: other.gpm, action: 'region.created',
    row: { name: 'Türkiye', code: 'TUR', country_code: 'TR', sector_id: arafat }, seen: { name: 'Türkiye', code: 'TUR', country_code: 'TR', sector_id: arafat },
  });
});

test('a refusal is shown, the form stays filled in and nothing is stored', async () => {
  // Somebody else has added it meanwhile, so the screen cannot know.
  assert.equal((await post({ sector_id: arafat, code: 'IDN', name: 'Indonesia', country_code: 'ID' })).status, 201);
  await ui.page.locator('.cp').getByRole('button', { name: 'New region', exact: true }).click();
  await fill('Java', 'ID'); await send();
  await ui.page.getByRole('alert').filter({ hasText: 'already has this country' }).waitFor();
  assert.equal(await form().getByLabel('Name', { exact: true }).inputValue(), 'Java');
  await fill('Nowhere', 'QQ'); await send();
  await ui.page.getByRole('alert').filter({ hasText: 'no country with the code QQ' }).waitFor();
  assert.equal(await stored('Java', 'Nowhere'), 0);
});

test('a lost connection is shown, and the second try stores it once', async () => {
  await fill('Pakistan', 'PK');
  await ui.page.route('**/api/v1/regions', (r) => r.abort(), { times: 1 });
  await send();
  await ui.page.getByRole('alert').filter({ hasText: 'No connection' }).waitFor();
  assert.equal(await stored('Pakistan'), 0);
  await form().getByRole('button', { name: 'Add region' }).dblclick();
  await ui.page.locator('.cp-toast', { hasText: 'Pakistan added' }).waitFor();
  assert.equal(await stored('Pakistan'), 1);
});

test('the backend itself refuses what is wrong or not allowed', async () => {
  const good = { sector_id: arafat, code: 'NGA', name: 'Nigeria', country_code: 'NG' };
  for (const [why, body, who, status, code] of [
    ['no name', { ...good, name: ' ' }, gpm, 400, 'region_invalid'],
    ['country code', { ...good, country_code: 'NGA' }, gpm, 400, 'region_invalid'],
    ['same name, other case', { ...good, name: 'INDONESIA' }, gpm, 409, 'region_name_taken'],
    ['unknown sector', { ...good, sector_id: '00000000-0000-7000-8000-000000000000' }, gpm, 404, 'sector_not_found'],
    ['a centre that is no place', { ...good, center: { lat: 121, lng: 39 } }, gpm, 400, 'region_invalid'],
    ['sector of another company', { ...good, sector_id: other.arafat }, gpm, 404, 'sector_not_found'],
    ['a Sector GM', good, junior, 403, 'permission_denied'],
  ]) {
    const r = await post(body, who);
    assert.deepEqual([r.status, r.body.code], [status, code], why);
  }
  assert.equal((await call(api, 'POST', '/api/v1/regions', { tenant: gpm.tenant, body: good })).status, 401, 'not signed in');
  assert.equal(await stored('Nigeria', 'INDONESIA'), 0);
});

test('the page had no errors', () => assert.deepEqual(ui.errors, []));
