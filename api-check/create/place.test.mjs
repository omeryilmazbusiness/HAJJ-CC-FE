/** Create, places: a region, a camp and tents get their real place in the editors, and the maps show them there. The company is made here and has the real camps around. */
import assert from 'node:assert/strict';
import { after, afterEach, before, test } from 'node:test';
import { stack } from '../given.mjs';
import { call, company } from '../people.mjs';
import { loadPlaces } from '../places.mjs';
import { corners, degrees, editor, newRecord, openAs, reopen } from '../screen.mjs';

const { api, web, sql } = stack;
let c, gpm, ui, page, camp;
const send = (method, path, body) => call(api, method, `/api/v1/${path}`, { token: gpm.token, tenant: gpm.tenant, body });
const shot = async (name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };
const e = () => editor(page), press = (name) => e().getByRole('button', { name, exact: typeof name === 'string' }).click(), warn = (text) => e().locator('.pl-warn', { hasText: text }).waitFor();
const toast = (text) => page.locator('.cp-toast', { hasText: text }).waitFor();
/** x and z in metres of every tent of the camp, worked out from its degrees, beside what the maps use. */
const mine = `tenant_id = (SELECT id FROM tenants WHERE slug = '${process.env.RUN ? `place${process.env.RUN}` : 'place'}')`;
const tents = async () => (await sql(`SELECT number, lat, lng, scene_position[1], scene_position[3] FROM tents WHERE camp_id = '${camp}' ORDER BY number`)).split('\n').filter(Boolean).map((l) => l.split('|').map(Number));
before(async () => {
  c = await company(stack, `place${process.env.RUN ?? ''}`); ({ gpm } = c); await loadPlaces(api, gpm, true);
  ui = await openAs(web, gpm); page = ui.page; page.setDefaultTimeout(process.env.RUN ? 9000 : 20_000);
});
after(() => ui?.close());
afterEach(async (t) => { if (process.env.RUN && !t.passed) await shot(`fail-${t.name.slice(0, 12).replace(/\W/g, '-')}`).catch(() => {}); });

test('the surveyed ground of all camps is in the backend', async () => {
  const camps = []; for (let after = ''; ;) { const { body } = await send('GET', `camps?limit=200${after && `&after=${after}`}`); camps.push(...body.items); if (!body.next_cursor) break; after = body.next_cursor; }
  assert.equal(camps.length, 76); assert.ok(camps.every((x) => x.place)); assert.equal(camps.reduce((a, x) => a + x.place.parcels.length, 0), 87);
  const again = await loadPlaces(api, gpm, true); assert.deepEqual([again.grounds.length, again.camps.length], [0, 0]);
});

test('a region is stored with its centre', async () => {
  await newRecord(page, 'New region'); await e().waitFor(); await shot('place-region'); await press('Mina');
  await e().getByLabel('Name', { exact: true }).fill('Senegal'); await e().getByLabel('Country code').fill('sn');
  assert.equal(await e().getByRole('button', { name: 'Add region' }).isDisabled(), true, 'not without a place');
  await e().getByLabel('Centre').fill('24.7, 46.7'); await warn('outside Mina');
  // The other way round, as people often write it.
  await e().getByLabel('Centre').fill(degrees('Mina', -250, -70).split(', ').reverse().join(' ')); await e().getByText('are corrected').waitFor(); await shot('place-region-full');
  await press('Add region'); await toast('Senegal added');
  assert.equal(await sql(`SELECT round(center_lat::numeric, 5) || ' ' || round(center_lng::numeric, 5) FROM regions WHERE name = 'Senegal' AND ${mine}`), degrees('Mina', -250, -70).split(', ').map((v) => Number(v).toFixed(5)).join(' '));
});

test('a camp over another one, a crossed boundary and a taken number are refused at once', async () => {
  await page.locator('.cp').getByRole('button', { name: 'Camps', exact: true }).click(); await page.locator('.cp').getByRole('button', { name: 'New camp', exact: true }).click();
  assert.equal(await e().getByLabel('Region', { exact: true }).evaluate((s) => s.selectedOptions[0].textContent), 'Senegal');
  await e().getByLabel('Camp number').fill('11/62'); await warn('already taken'); await e().getByLabel('Camp number').fill('٥/٢١'); await e().getByLabel('Pilgrims').fill('300');
  await press('Next: boundary');
  const text = e().getByLabel('Coordinates, one corner');
  const [there] = (await sql(`SELECT place FROM camps WHERE name = '11/62' AND number = 1162 AND ${mine} AND sector_id <> '${c.arafat}'`)).split('\n').map((x) => JSON.parse(x));
  const l = corners('Mina', -300, -100, -200, -40).split('\n');
  await text.fill([l[0], l[2], l[1], l[3]].join('\n')); await press('Add these corners'); await warn('crosses itself'); await shot('place-crossed');
  await press('Undo');
  await text.fill(there.parcels[0].map((q) => `${q.lat} ${q.lng}`).join('\n')); await press('Add these corners'); await warn('It lies over camp 11/62'); await shot('place-over');
  await press('Undo');
});

test('the camp and its tents are stored together, each tent at its real place', async () => {
  await e().getByLabel('Coordinates, one corner').fill(corners('Mina', -300, -100, -200, -40)); await press('Add these corners'); await e().getByText(/(5,999|6,00[01]) m², 320 m around/).waitFor();
  await warn('Set the gate'); await press('Set on the map'); const map = await e().locator('.pl-map canvas').boundingBox(); await page.mouse.click(map.x + map.width * .66, map.y + 60);
  await shot('place-boundary'); await press('Next: tents'); await shot('place-tents');
  const n = Number(await e().locator('.pl-big b').textContent()); assert.ok(n > 40, `${n} tents`);
  await press(`Save camp and ${n} tents`); await toast(`Camp 5/21 added with ${n} tents`); await shot('place-saved');
  camp = await sql(`SELECT id FROM camps WHERE name = '5/21' AND place IS NOT NULL AND ${mine}`);
  const all = await tents(); assert.equal(all.length, n);
  for (const [k, lat, lng, x, z] of all) {
    const [a, b] = degrees('Mina', x, z).split(', ').map(Number); assert.ok(Math.abs(a - lat) < 2e-7 && Math.abs(b - lng) < 2e-7, `tent ${k}`);
    assert.ok(x > -296.1 && x < -203.9 && z > -96.1 && z < -43.9, `tent ${k} is inside`);
  }
});

test('the maps show the new country, the camp and its tents there', async () => {
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.locator('.cp').waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Mina', exact: true }).first().click().catch(() => undefined);
  await page.locator('.gh-nav').getByRole('link', { name: 'Tents' }).click(); await page.locator('nav.left').getByRole('button', { name: 'Mina', exact: true }).click();
  await page.locator('nav.left').getByRole('button', { name: /^Senegal/ }).click(); await page.locator('nav.left .chips').getByRole('button', { name: '5/21' }).click();
  const card = page.locator('aside.right .card'); await card.getByText(`${(await tents()).length} tents`).waitFor(); assert.equal(await page.getByRole('heading', { name: /not on the map/ }).count(), 0);
  const ground = await card.locator('.fx > div', { hasText: 'Ground' }).first().textContent(); assert.match(ground, /5,999 m²|6,00[01] m²/); await page.waitForTimeout(1500); await shot('place-3d');
  await page.locator('nav.left').getByRole('button', { name: 'Arafat', exact: true }).click(); await page.locator('nav.left').getByRole('button', { name: /^Iraq/ }).waitFor(); assert.equal(await page.locator('nav.left').getByRole('button', { name: /^Senegal/ }).count(), 0);
});

test('tents that are added later get a place between the others', async () => {
  const before = await tents();
  await page.click('.gh-brand'); const cp = page.locator('.cp'); await cp.getByRole('button', { name: /^\d.*Tents$/ }).or(cp.locator('.cp-pl .cp-open', { hasText: 'Tents' })).first().click();
  const pick = async (label, value) => { const line = cp.locator('.cp-line').filter({ has: page.locator('.cp-lb', { hasText: new RegExp(`^${label}$`) }) }); await line.locator('.cp-val').click(); await line.locator('li button').filter({ hasText: value }).click(); };
  await cp.getByRole('button', { name: 'Mina', exact: true }).click(); await pick('Region', 'Senegal'); await cp.getByRole('button', { name: 'New tent', exact: true }).click();
  await cp.getByRole('button', { name: 'More' }).click(); await cp.locator('button[type=submit]').click();
  await e().waitFor(); await e().locator('.pl-big b').waitFor(); await shot('place-added');
  // The camp is full: they stay off the map until there is room, and nobody is told otherwise.
  await warn('2 tents do not fit'); await press('Boundary');
  await e().locator('.pl-corner').nth(2).locator('input').nth(1).fill(degrees('Mina', -190, -100).split(', ')[1]); await e().locator('.pl-corner').nth(3).locator('input').nth(1).fill(degrees('Mina', -190, -40).split(', ')[1]); await page.keyboard.press('Enter');
  await e().locator('.pl-good').getByText(/(6,599|6,60[01]) m²/).waitFor(); await press('Next: tents'); await shot('place-wider'); await press('Save'); await toast('Camp 5/21 saved');
  const now = await tents(); assert.equal(now.length, before.length + 2); assert.deepEqual(now.slice(0, before.length), before, 'the others stay');
  assert.ok(now.slice(-2).every(([, lat]) => lat > 21));
});

test('the place of a tent and a boundary that would leave tents outside', async () => {
  await page.locator('.cp .cp-row').first().click(); await page.locator('.cp').getByRole('button', { name: /Place on the map/ }).click(); await e().getByRole('heading', { name: 'Tent 1' }).waitFor(); await shot('place-one');
  await press('Boundary'); await e().getByRole('button', { name: 'Remove corner 1' }).click(); await press('Next: tents'); await warn('need another place'); await shot('place-outside');
  await press('Close'); await warn('Leave without saving?'); await press('Leave'); await e().waitFor({ state: 'detached' });
});

test('the page had no errors', () => assert.deepEqual(ui.errors, []));
