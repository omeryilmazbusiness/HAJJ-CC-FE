/** Read, the tents: the maps, the tent, Dashboard 1 and 2 show the tents that the backend holds and what stands in them, and the GPM changes both. The company is made here, so that its three tents are the only ones. */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { stack } from '../given.mjs';
import { call, company } from '../people.mjs';
import { openAs } from '../screen.mjs';

const { api, web, sql, main } = stack, none = '00000000-0000-7000-8000-000000000000';
const send = (who, method, path, body) => call(api, method, `/api/v1/${path}`, { token: who.token, tenant: who.tenant, body });
const ask = async (...args) => { const r = await send(...args); assert.ok(r.status < 300, `${args[2]} ${r.status} ${JSON.stringify(r.body)}`); return r.body; };
let c, gpm, camp, ui, page, ids, cool, old;
const row = (number, more = {}) => ({ number, name: String(number).padStart(3, '0'), audience: 'private', category: 'pilgrim_accommodation', service_class: 'standard', quality_grade: 'B', status: 'planned', max_capacity: 60, dimensions: { width_m: 20, length_m: 10 }, ...more });
const items = { sofa_beds: 60, ac_package_60000btu: 3, water_dispenser: 1, prayer_mats: 7 };
before(async () => {
  c = await company(stack, 'site'); ({ gpm } = c);
  const region = await ask(gpm, 'POST', 'regions', { sector_id: c.arafat, code: 'EGY', name: 'Egypt', country_code: 'EG' }), season_id = (await ask(gpm, 'GET', 'seasons')).items[0].id;
  camp = await ask(gpm, 'POST', 'camps', { region_id: region.id, season_id, number: 1162, name: '11/62', plan: { pilgrims: 200, official_places: 210, package_class: 2, ground_m2: 1000, square: '41', transport: 'shuttle', built_by: '', handover_paper: false } });
  // One where it was surveyed, one moved in the backend, and one that nobody has surveyed.
  await ask(gpm, 'POST', `camps/${camp.id}/tents/import`, { tents: [row(18), row(19, { max_capacity: 80, scene_3d: { model_ref: 'A-P20-4R50', position: [120, 0, -40], rotation_y_deg: 90 } }), row(950, { max_capacity: 10 })] });
  await ask(gpm, 'PUT', `camps/${camp.id}/tents/items`, { tents: [{ number: 18, items }, { number: 950, items: { door: 1 } }] });
  ids = new Map((await ask(gpm, 'GET', `tents?camp_id=${camp.id}`)).items.map((t) => [t.number, t.id]));
  cool = await ask(gpm, 'POST', 'contractors', { name: 'Al Baddad', status: 'active' }); old = await ask(gpm, 'POST', 'contractors', { name: 'Old Firm', status: 'inactive' });
  await ask(gpm, 'POST', `tents/${ids.get(18)}/assets/import`, { assets: ['AC-01', 'AC-02', 'AC-03', 'WP-01'].map((local_code) => ({ kind: local_code.startsWith('AC') ? 'ac_unit' : 'water_point', local_code, name: local_code })) });
  // Without a graphics card, as on GitHub, one picture of the map can hold up the page for longer than the usual 8 seconds.
  ui = await openAs(web, gpm); page = ui.page; page.setDefaultTimeout(40_000);
});
after(() => ui?.close());
const shot = async (name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };
const go = (name) => page.locator('.gh-nav').getByRole('link', { name }).click(), box = () => page.getByRole('dialog', { name: /Tent \d+,/ });
const foot = () => page.locator('.sc-site .foot dl > div').evaluateAll((l) => Object.fromEntries(l.map((x) => [x.querySelector('dt').textContent, x.querySelector('dd').textContent])));
const lines = async () => Object.fromEntries((await box().locator('.rw').evaluateAll((l) => l.map((x) => [x.querySelector('span').firstChild.textContent, x.querySelector('b').textContent]))));
const held = async (n) => JSON.parse(await sql(`SELECT coalesce(json_object_agg(item, quantity ORDER BY item), '{}') FROM tent_items WHERE tent_id = '${ids.get(n)}'`));
const save = () => box().getByRole('button', { name: /^Save/ }).click();

test('the maps show the tents of the backend and no others', async () => {
  await go('Tents'); await page.locator('.sc-site .foot dl').waitFor({ timeout: 40_000 });
  const f = await foot(); assert.deepEqual([f.Tents, f.Pilgrims, f['Without a place']], ['3', '200', '50']);
  await page.getByRole('heading', { name: '1 not on the map' }).waitFor(); await shot('site');
  await page.locator('nav.left').getByRole('button', { name: /^Egypt/ }).click(); await page.locator('nav.left .chips').getByRole('button', { name: '11/62' }).click();
  const card = page.locator('aside.right .card'); await card.getByText('3 tents').waitFor(); await shot('site-camp');
  // 60, 80 and 10 of the 200 pilgrims have a place, and everything else is what the backend says of the camp.
  assert.match(await card.locator('.warn').textContent(), /^50 pilgrims/); const facts = await card.locator('.fx > div').evaluateAll((l) => Object.fromEntries(l.map((x) => [x.querySelector('dt').textContent, x.querySelector('dd').textContent])));
  assert.deepEqual([facts.Pilgrims, facts['Official places'], facts.Ground, facts['Ground per pilgrim'], facts.Class, facts.Square, facts['Built by'], facts.Transport, facts['Handover paper']], ['200', '210', '1,000 m²', '5 m²', '2', '41', 'Not stated', 'Shuttle buses', 'Not found']);
});

test('a tent shows what the backend says stands in it', async () => {
  await page.locator('aside.right .con', { hasText: 'Egypt, camp 11/62' }).click(); await box().waitFor();
  assert.deepEqual(await lines(), { 'Tent shell': '1', Doors: '1' }); await box().getByText('10pilgrims').or(box().locator('.big')).first().waitFor(); await shot('site-tent');
});

test('the GPM adds, changes and removes things', async () => {
  await box().getByRole('button', { name: 'Edit', exact: true }).click(); const form = box().getByRole('form', { name: 'What is in this tent' });
  assert.equal(await form.getByRole('button', { name: 'Save', exact: true }).isDisabled(), true);
  await form.getByLabel('Add a thing').selectOption('bins_10l'); await form.getByLabel('Bin, 10 L', { exact: true }).fill('0'); await save(); await form.getByRole('alert').getByText('Every number must be').waitFor();
  await form.getByLabel('Bin, 10 L', { exact: true }).fill('٤'); await form.getByRole('button', { name: 'Remove Doors' }).click(); await shot('site-edit'); await save(); await form.waitFor({ state: 'detached' });
  assert.deepEqual(await held(950), { bins_10l: 4 }); assert.deepEqual(await lines(), { 'Tent shell': '1', 'Bin, 10 L': '4' });
  assert.equal(await sql(`SELECT count(*) FROM audit_log WHERE action = 'tent.items_updated' AND entity_id = '${ids.get(950)}'`), '1');
  // Escape leaves the form, not the tent.
  await box().getByRole('button', { name: 'Edit', exact: true }).click(); await form.waitFor(); await page.keyboard.press('Escape'); await form.waitFor({ state: 'detached' }); assert.equal(await box().count(), 1);
  await page.keyboard.press('Escape'); await box().waitFor({ state: 'detached' });
});

test('a tent on the map: fewer things take their QR codes with them, after a warning', async () => {
  const x = await ask(gpm, 'POST', 'media/uploads', { purpose: 'photo', content_type: 'image/webp' }); await fetch(x.upload_url, { method: 'PUT', headers: x.headers, body: 'x' });
  await ask(gpm, 'POST', 'qms/issues', { title: 'Not cooling', severity: 'critical', scope_kind: 'tent', scope_id: ids.get(18), photos: [{ object_key: x.object_key, content_type: 'image/webp' }] }).catch(() => undefined);
  await page.reload(); await go('Tents'); await page.locator('aside.right').getByRole('button', { name: /Not cooling/ }).click({ timeout: 40_000 }); await page.locator('aside.right .con[aria-pressed=true]').click(); await box().waitFor();
  assert.deepEqual(await lines(), { 'Tent shell': '1', 'Sofa beds': '60', 'Package AC, 60,000 BTU': '3', 'prayer mats': '7', 'Water dispensers': '1' });
  await box().getByRole('button', { name: 'Edit', exact: true }).click(); await box().getByLabel('Package AC, 60,000 BTU', { exact: true }).fill('1'); await save();
  await box().getByText('2 QR codes stop working: AC-02, AC-03').waitFor(); assert.equal((await held(18)).ac_package_60000btu, 3); await shot('site-codes');
  await box().getByRole('button', { name: 'Save and delete the codes' }).click(); await box().getByRole('form').waitFor({ state: 'detached' });
  assert.equal((await held(18)).ac_package_60000btu, 1);
  assert.equal(await sql(`SELECT string_agg(a.local_code, ',' ORDER BY a.local_code) FROM site_assets a JOIN qr_labels l ON l.asset_id = a.id WHERE a.tent_id = '${ids.get(18)}'`), 'AC-01,WP-01');
});

test('the GPM gives a part of the tent to a contractor and says how far the handover is', async () => {
  await box().getByRole('button', { name: /^Contractors/ }).click(); await box().getByRole('button', { name: 'Edit', exact: true }).click(); const form = box().getByRole('form', { name: 'Contractors of this tent' });
  const who = form.getByLabel('Cooling, contractor'); await who.locator('option', { hasText: 'Al Baddad' }).waitFor({ state: 'attached' }); assert.ok(!(await who.locator('option').allTextContents()).includes('Old Firm'));
  await who.selectOption({ label: 'Al Baddad' }); await form.getByLabel('Cooling, handover').selectOption('approved'); await shot('site-parts'); await save(); await form.waitFor({ state: 'detached' });
  await box().locator('.firms section h4', { hasText: 'Al Baddad' }).waitFor(); await box().locator('.firms .rw.done', { hasText: 'Package AC' }).or(box().locator('.firms .rw', { hasText: 'Package AC' })).first().waitFor();
  assert.equal(await sql(`SELECT string_agg(component || ' ' || contractor_name || ' ' || handover_status, ',') FROM tent_components WHERE tent_id = '${ids.get(18)}'`), 'hvac Al Baddad approved');
  // Everything else of the tent is as it was.
  const t = await ask(gpm, 'GET', `tents/${ids.get(18)}`); assert.deepEqual([t.max_capacity, t.dimensions.width_m, t.service_class, t.quality_grade], [60, 20, 'standard', 'B']);
  await box().getByRole('button', { name: 'Edit', exact: true }).click(); await form.getByLabel('Cooling, contractor').selectOption(''); await save(); await form.waitFor({ state: 'detached' });
  assert.equal(await sql(`SELECT count(*) FROM tent_components WHERE tent_id = '${ids.get(18)}'`), '0'); await page.keyboard.press('Escape'); await box().waitFor({ state: 'detached' });
});

test('a tent added in the control panel appears without leaving the screen', async () => {
  await ask(gpm, 'POST', 'tents', { camp_id: camp.id, ...row(20) }); await page.evaluate(() => window.dispatchEvent(new Event('hajj:records')));
  await page.waitForFunction(() => document.querySelector('.sc-site .foot dd')?.textContent === '4', null, { timeout: 40_000 });
});

test('Dashboard 1 and 2 count the same tents, and the QR screen the same things', async () => {
  await go('QR codes'); await page.locator('.ydt').waitFor(); await page.getByRole('button', { name: 'List', exact: true }).click();
  await page.getByLabel('Search QR codes').fill('ARF-EGY-C1162-T950'); await page.waitForFunction(() => document.querySelectorAll('.yli').length === 1); await page.getByLabel('Search QR codes').fill('ARF-EGY-C1162-T018/AC'); await page.waitForFunction(() => document.querySelectorAll('.yli').length === 1);
  const menu = async (name) => { await page.locator('.gh-nav button').first().click(); await page.getByRole('menuitem', { name }).click(); };
  await menu(/Dashboard 1/); await page.locator('.cmap-num').waitFor({ timeout: 40_000 }); assert.match(await page.locator('.cmap-num').textContent(), /^Tents4/);
  await menu(/Dashboard 2/); await page.locator('.sc-dash2 .foot dl').waitFor({ timeout: 40_000 }); assert.equal((await foot()).Tents, '4'); await shot('site-dash2');
});

test('the backend itself refuses, and keeps companies apart', async () => {
  const one = `tents/${ids.get(19)}/items`, all = `camps/${camp.id}/tents/items`;
  for (const [why, who, path, body, status, code] of [
    ['nothing sent', gpm, one, {}, 400, 'tent_items_invalid'], ['a number of 0', gpm, one, { items: { door: 0 } }, 400, 'tent_items_invalid'], ['a wrong word', gpm, one, { items: { 'Door!': 1 } }, 400, 'tent_items_invalid'],
    ['an unknown tent', gpm, `tents/${none}/items`, { items: {} }, 404, 'tent_not_found'], ['another company', main.gpm, one, { items: {} }, 404, 'tent_not_found'], ['a Sector GM', c.junior, one, { items: {} }, 403, 'permission_denied'],
    ['a number that the camp does not have', gpm, all, { tents: [{ number: 19, items: { door: 1 } }, { number: 7, items: {} }] }, 400, 'tent_items_invalid'], ['a number twice', gpm, all, { tents: [{ number: 19, items: {} }, { number: 19, items: {} }] }, 400, 'tent_items_invalid'],
  ]) { const r = await send(who, 'PUT', path, body); assert.deepEqual([r.status, r.body.code], [status, code], why); }
  assert.deepEqual(await held(19), {});
  const theirs = await ask(main.gpm, 'GET', 'tents/site'); assert.ok(!theirs.tents.some((t) => t.camp_id === camp.id));
  assert.equal((await send(main.gpm, 'POST', `tents/${ids.get(18)}/assets/remove`, { local_codes: ['AC-01'] })).status, 404);
  assert.equal((await send(gpm, 'PUT', `tents/${ids.get(18)}`, { ...row(18), components: [{ component: 'hvac', contractor_id: old.id, contractor_name: '', handover_status: 'pending' }] })).body.code, 'contractor_inactive');
});

test('the page had no errors', () => assert.deepEqual(ui.errors, []));
