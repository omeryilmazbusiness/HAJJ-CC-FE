/** Create, QR codes: the buttons of the QR screen, for a place, for one thing and for everything that is missing in a tent. In the other company, so that its places are nobody else's. */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { stack } from '../given.mjs';
import { call } from '../people.mjs';
import { loadPlaces } from '../places.mjs';
import { openAs } from '../screen.mjs';

const { api, web, sql, main, other } = stack, { gpm } = other;
const as = (who) => ({ token: who.token, tenant: who.tenant }), post = (path, body, who = gpm) => call(api, 'POST', `/api/v1/${path}`, { ...as(who), body });
const T12 = 'ARF-IRQ-C2156-T012', none = '00000000-0000-7000-8000-000000000000';
/** Things of a tent by kind, each with a code of its own. */
const things = async (tent) => sql(`SELECT string_agg(kind || ' ' || n, ', ' ORDER BY kind) FROM (SELECT a.kind, count(l.id) n FROM site_assets a JOIN qr_labels l ON l.asset_id = a.id WHERE a.tent_id = '${tent}' GROUP BY 1) x`);
const labels = async (purpose) => Number(await sql(`SELECT count(*) FROM qr_labels l JOIN tenants t ON t.id = l.tenant_id WHERE t.slug = 'other' AND l.purpose = '${purpose}'`));
let ui, tent;
before(async () => {
  await loadPlaces(api, gpm, true);
  const camp = (await call(api, 'GET', '/api/v1/camps?limit=200', as(gpm))).body.items.find((c) => c.number === 2156 && c.name === '21/56');
  const row = (number) => ({ number, name: `0${number}`, audience: 'private', category: 'pilgrim_accommodation', service_class: 'standard', quality_grade: 'B', status: 'planned' });
  assert.equal((await post(`camps/${camp.id}/tents/import`, { tents: [row(12), row(34), row(35), { ...row(900), name: '900' }] })).status, 201);
  // What stands in them, as in the catalogue.
  const items = { ac_package_60000btu: 5, sockets_220v_usb: 14, led_panels_600: 20, smoke_detectors: 4, fire_extinguishers: 2, mosquito_traps: 1, screen_65in: 1, speakers: 2, water_dispenser: 1, electric_fans: 1, sofa_beds: 72 };
  assert.equal((await call(api, 'PUT', `/api/v1/camps/${camp.id}/tents/items`, { ...as(gpm), body: { tents: [12, 34, 35, 900].map((number) => ({ number, items })) } })).status, 200);
  tent = (await call(api, 'GET', `/api/v1/tents?camp_id=${camp.id}`, as(gpm))).body.items.find((t) => t.number === 12).id;
  ui = await openAs(web, gpm);
  await ui.page.locator('.gh-nav').getByRole('link', { name: 'QR codes' }).click();
  await ui.page.locator('.ydt').waitFor();
  await ui.page.getByRole('button', { name: 'List', exact: true }).click();
});
after(() => ui?.close());

const detail = () => ui.page.locator('.ydt'), told = (text) => ui.page.locator('.yts', { hasText: new RegExp(`^${text}`) }).waitFor();
/** Looks for a code in the list and selects it. */
const look = async (code) => {
  const { page } = ui, search = page.getByLabel('Search QR codes'), exact = new RegExp(`^${code}$`);
  await search.fill(code); await page.locator('.yli').filter({ has: page.locator('bdi', { hasText: exact }) }).click();
  await detail().locator('.ycd', { hasText: exact }).waitFor(); await search.fill('');
};

test('one thing in a tent', async () => {
  await look(`${T12}/AC-04`);
  await detail().getByRole('button', { name: 'Create QR' }).click();
  await told(`${T12}/AC-04 created`);
  assert.equal(await things(tent), 'ac_unit 1');
  const [code, link, by] = (await sql(`SELECT a.place_code, l.payload_url, l.created_by FROM site_assets a JOIN qr_labels l ON l.asset_id = a.id WHERE a.tent_id = '${tent}'`)).split('|');
  assert.deepEqual([code, by], [`${T12}/AC-04`, gpm.id]);
  assert.match(link, /^http.+\/q\/[\w-]{40,}$/);
  const scan = await call(api, 'GET', new URL(link).pathname, { tenant: 'other' });
  assert.equal(scan.status, 200);
  assert.ok(JSON.stringify(scan.body).includes(code), 'a scan finds the thing');
  await detail().getByText('Created', { exact: false }).first().waitFor();
});

test('everything that is missing in a tent, also when somebody else has made some of it', async () => {
  assert.equal((await post(`tents/${tent}/assets`, { kind: 'fan', local_code: 'FAN-01', name: 'Fan 01' })).status, 201);
  await look(T12);
  await detail().getByRole('button', { name: /^Create all 50 missing/ }).click();
  await told('50 QR codes created');
  assert.equal(await things(tent), 'ac_unit 5, ceiling_light 20, fan 1, fire_extinguisher 2, mosquito_trap 1, power_socket 14, screen 1, smoke_detector 4, speaker 2, water_point 1');
});

test('a region and a camp', async () => {
  // In the list the things without a code come first, so these are picked among the places.
  const view = (name) => ui.page.getByRole('button', { name, exact: true }).click(), column = (n) => ui.page.locator('.ycl').nth(n).locator('.yrw');
  await view('By place'); await column(1).filter({ hasText: 'Russia' }).click();
  await detail().getByRole('button', { name: 'Create QR' }).click(); await told('ARF-RUS created');
  await column(2).filter({ hasText: '3/643' }).click(); await detail().locator('.ycd', { hasText: 'ARF-RUS-C3643' }).waitFor();
  await detail().getByRole('button', { name: 'Create QR' }).click(); await told('ARF-RUS-C3643 created');
  await view('List');
  assert.deepEqual([await labels('region_ops'), await labels('camp_ops')], [1, 1]);
});

test('it stops where somebody else has removed the place, and says why', async () => {
  await look('ARF-IRQ-C2156-T035');
  const gone = (await call(api, 'GET', '/api/v1/tents/brief', as(gpm))).body.items.find((t) => t.number === 35);
  assert.equal((await call(api, 'DELETE', `/api/v1/tents/${gone.id}`, as(gpm))).status, 204);
  await detail().getByRole('button', { name: /^Create .*missing/ }).click();
  await ui.page.locator('.yts.no', { hasText: 'is not set up in the system yet' }).waitFor();
  assert.equal(await labels('tent_entry'), 0);
});

test('a lost connection is shown, and the second try makes the codes once', async () => {
  // The other tent that is in the backend has no code itself either.
  await look('ARF-IRQ-C2156-T034'); await detail().getByRole('button', { name: 'Create QR' }).click(); await told('ARF-IRQ-C2156-T034 created');
  assert.equal(await labels('tent_entry'), 1);
  const button = detail().getByRole('button', { name: /^Create .*missing/ }), before = await sql('SELECT count(*) FROM site_assets');
  await ui.page.route('**/assets/import', (r) => r.abort(), { times: 1 });
  await button.click(); await told('No connection');
  assert.equal(await sql('SELECT count(*) FROM site_assets'), before);
  const n = Number(/\d+/.exec(await button.textContent())[0]);
  await button.dblclick(); await told(`${n} QR codes created`);
  assert.equal(Number(await sql('SELECT count(*) FROM site_assets')) - Number(before), n);
});

test('everything is read again: what exists, since when, and the real link; also of a tent that is in no catalogue', async () => {
  await ui.page.getByRole('link', { name: 'Tasks' }).first().click();
  const asked = ui.page.waitForResponse((r) => r.url().includes('/qr/labels?code='));
  await ui.page.locator('.gh-nav').getByRole('link', { name: 'QR codes' }).click(); await ui.page.locator('.ydt').waitFor();
  await ui.page.getByRole('button', { name: 'List', exact: true }).click();
  const shown = Number((await ui.page.locator('.ybg .made b').textContent()).replace(/\D/g, ''));
  assert.equal(shown, Number(await sql(`SELECT count(*) FROM qr_labels l JOIN tenants t ON t.id = l.tenant_id WHERE t.slug = 'other' AND l.revoked_at IS NULL AND l.purpose <> 'tent_sofa'`)));
  await look(`${T12}/AC-04`); await detail().getByText(/^Created \d+ \w+/).waitFor();
  const { items } = await (await asked).json(), link = await sql(`SELECT payload_url FROM qr_labels WHERE place_code = '${T12}/AC-04'`);
  assert.deepEqual(items.map((l) => [l.place_code, l.payload_url]), [[`${T12}/AC-04`, link]]);
  await detail().locator('.yqr path').first().waitFor();
  if (process.env.SHOT) { await ui.page.locator('.yqr').screenshot({ path: process.env.SHOT }); console.log('LINK', link); }
  await look('ARF-IRQ-C2156-T900'); await detail().getByRole('button', { name: /^Create \d+ critical/ }).waitFor();
  await ui.page.getByLabel('Search QR codes').fill('T035'); await ui.page.getByText('No codes match').first().waitFor();
});

test('the labels go to the printer with the real links, and not when they cannot be read', async () => {
  const { page } = ui;
  await page.evaluate(() => { window.print = () => { window.printed = document.querySelectorAll('.qr-paper section').length; }; });
  await page.getByLabel('Search QR codes').fill(''); await look(T12);
  const button = detail().getByRole('button', { name: /^Print \d+ labels/ }), n = Number(/\d+/.exec(await button.textContent())[0]);
  await button.click();
  await page.locator('.yqp .ylb path').first().waitFor();
  await page.route('**/qr/labels?*', (r) => r.abort(), { times: 1 });
  const print = page.locator('.yqp').getByRole('button', { name: 'Print', exact: true });
  await print.click(); await page.locator('.yqp').getByRole('alert').filter({ hasText: 'No connection' }).waitFor();
  assert.equal(await page.locator('.qr-paper').count(), 0);
  await print.click(); await page.waitForFunction(() => window.printed);
  assert.ok(n > 24, `${n} labels`);
  assert.deepEqual([await page.evaluate(() => window.printed), await page.locator('.qr-paper .ylb svg[role=img]').count()], [Math.ceil(n / 24), n]);
  if (process.env.SHOT) await page.pdf({ path: `${process.env.SHOT}.pdf`, preferCSSPageSize: true, printBackground: true });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint'))); await page.locator('.yqp').waitFor({ state: 'detached' });
});

test('the backend itself refuses what is wrong or not allowed', async () => {
  const good = { kind: 'fan', local_code: 'FAN-09', name: 'Fan 09' };
  for (const [why, id, assets, who, status, code] of [
    ['nothing', tent, [], gpm, 400, 'site_asset_invalid'],
    ['unknown kind', tent, [good, { ...good, local_code: 'X-01', kind: 'pillow' }], gpm, 400, 'site_asset_invalid'],
    ['the same twice', tent, [good, good], gpm, 400, 'site_asset_invalid'],
    ['one that exists', tent, [good, { ...good, local_code: 'FAN-01' }], gpm, 409, 'site_asset_exists'],
    ['unknown tent', none, [good], gpm, 404, 'tent_not_found'],
    ['another company', tent, [good], main.gpm, 404, 'tent_not_found'],
    ['nobody', tent, [good], { tenant: 'other' }, 401, 'invalid_token'],
  ]) {
    const r = await post(`tents/${id}/assets/import`, { assets }, who);
    assert.deepEqual([r.status, r.body.code], [status, code], why);
  }
  assert.equal(await sql(`SELECT count(*) FROM site_assets WHERE local_code = 'FAN-09'`), '0');
  const get = async (path, who) => { const r = await call(api, 'GET', `/api/v1/${path}`, as(who)); return [r.status, r.body.items?.length ?? r.body.code]; };
  assert.deepEqual(await get(`qr/labels?code=${T12}/AC-04&code=${T12}/AC-99`, gpm), [200, 1]);
  assert.deepEqual(await get(`qr/labels?code=${T12}/AC-04`, main.gpm), [200, 0], 'not of another company');
  assert.deepEqual(await get('qr/labels', gpm), [400, 'qr_label_invalid']);
  assert.equal((await get('qr/codes', { tenant: 'other' }))[0], 401);
});

test('the page had no errors', () => assert.deepEqual(ui.errors, []));
