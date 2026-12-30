/** How satisfied the pilgrims are: from the tap on a face behind a QR sticker to the figure and the window on Dashboard 1. The company is made here, so that every figure is known. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { SCRIPT } from '../cloudflare.mjs';
import { stack } from '../given.mjs';
import { call, company } from '../people.mjs';
import { openAs } from '../screen.mjs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const { api, guarded, web, sql, other } = stack;
const send = (who, method, path, body) => call(api, method, `/api/v1/${path}`, { token: who.token, tenant: who.tenant, body });
const ask = async (...args) => { const r = await send(...args); assert.ok(r.status < 300, `${args[2]} ${JSON.stringify(r.body)}`); return r.body; };
const token = (label) => label.payload_url.split('/q/')[1], iso = (days) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
const { defaultBrowserType: _, ...phone } = devices['Pixel 7'];
let c, browser, page, errors = [], camps, tent, stickers, season;
/** A phone that has not rated yet. */
const newPhone = async () => { await page?.context().close(); page = await (await browser.newContext({ ...phone, reducedMotion: 'reduce' })).newPage(); page.setDefaultTimeout(6000); page.on('pageerror', (e) => errors.push(String(e))); };
const shot = async (name, p = page) => { if (process.env.SHOTS) { await p.waitForTimeout(700); await p.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); } };
const scan = async (sticker) => { await page.goto(`${web}/q/${sticker}`); await page.locator('.sq-tiles').waitFor(); }, face = (name) => page.getByRole('button', { name, exact: true }), title = (name) => page.getByRole('heading', { name, exact: true }).waitFor();
const kept = async () => JSON.parse(await sql(`SELECT coalesce(json_agg(json_build_array(score, reasons, tent_id) ORDER BY created_at), '[]') FROM satisfaction_ratings WHERE tenant_id = (SELECT id FROM tenants WHERE slug = 'rated')`));
const until = async (what, look) => { for (const end = Date.now() + 8000; Date.now() < end;) { if (JSON.stringify(await look()) === JSON.stringify(what)) return; await new Promise((r) => setTimeout(r, 150)); } assert.deepEqual(await look(), what); };
const season_ = (from, to) => ask(c.gpm, 'PUT', `seasons/${season.id}`, { name: season.name, phase: 'pre', starts_on: from, ends_on: to });
before(async () => {
  c = await company(stack, 'rated'); season = (await ask(c.gpm, 'GET', 'seasons')).items[0];
  const region = await ask(c.gpm, 'POST', 'regions', { sector_id: c.arafat, code: 'EGY', name: 'Egypt', country_code: 'EG' });
  camps = []; for (const [number, name] of [[1162, '11/62'], [962, '9/62']]) camps.push(await ask(c.gpm, 'POST', 'camps', { region_id: region.id, season_id: season.id, number, name }));
  tent = await ask(c.gpm, 'POST', 'tents', { camp_id: camps[0].id, number: 7, name: '007', audience: 'private', category: 'pilgrim_accommodation', service_class: 'standard', quality_grade: 'B', status: 'planned' });
  const things = []; for (const [kind, local_code, name] of [['ac_unit', 'AC-01', 'Air conditioner'], ['fan', 'FAN-01', 'Fan']]) things.push(token((await ask(c.gpm, 'POST', `tents/${tent.id}/assets`, { kind, local_code, name })).label));
  stickers = { ac: things[0], tent: token((await ask(c.gpm, 'POST', `tents/${tent.id}/qr/ensure`)).items.find((l) => l.purpose === 'tent_entry')), region: token(await ask(c.gpm, 'POST', 'qr/labels', { purpose: 'region_ops', subject_id: region.id })), camp: token(await ask(c.gpm, 'POST', 'qr/labels', { purpose: 'camp_ops', subject_id: camps[1].id })) };
  browser = await chromium.launch(); await newPhone();
});
after(() => browser?.close());

test('outside the season nobody is asked', async () => {
  await scan(stickers.tent); assert.equal(await page.locator('.sq-faces').count(), 0);
  const session = (await call(api, 'POST', `/q/${stickers.tent}/session`, { body: { turnstile_token: '' } })).body.session_token;
  const r = await fetch(`${api}/q/${stickers.tent}/rating`, { method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-QR-Session': session }, body: '{"score":5,"reasons":[]}' });
  assert.deepEqual([r.status, (await r.json()).code], [409, 'rating_closed']);
  await season_(iso(-3), iso(3));
});

test('a satisfied pilgrim needs one tap', async () => {
  await scan(stickers.tent); await title('كيف إقامتك؟'); await shot('rate-ask'); await face('ممتازة').click(); await title('شكرًا لك'); await shot('rate-good');
  assert.deepEqual(await kept(), [[5, [], tent.id]]); assert.equal(await page.locator('.sq-rate .sq-tiles').count(), 0);
  await face('تم').click(); await page.getByText('شكرًا على تقييمك').waitFor(); assert.equal(await page.locator('.sq-faces').count(), 0);
  // The problems are still there, and a thing asks nothing.
  assert.equal(await page.locator('.sq-tiles a').count(), 3); await scan(stickers.ac); assert.equal(await page.locator('.sq-ask, .sq-rated').count(), 0);
});

test('who is not satisfied can say why, and change the answer', async () => {
  await newPhone(); await scan(stickers.tent); await face('English').click();
  // The answer gets lost on the way: the second try does not count twice.
  await page.route('**/rating', async (r) => { if (r.request().method() !== 'PUT') return r.continue(); await r.fetch(); await r.abort(); }, { times: 1 });
  await face('Bad').click(); await title('Not sent'); await page.getByText('No connection').waitFor(); await face('Try again').click(); await title('Thank you');
  await face('Cooling').click(); await face('Water').click(); await until([[5, [], tent.id], [2, ['cooling', 'water'], tent.id]], kept); await shot('rate-bad');
  await face('Cooling').click(); await until([[5, [], tent.id], [2, ['water'], tent.id]], kept);
  await face('Good').click(); await until([[5, [], tent.id], [4, [], tent.id]], kept);
  await face('Bad').click(); await face('Water').click(); await until([[5, [], tent.id], [2, ['water'], tent.id]], kept);
  await page.goBack(); await page.getByText('Thank you for your rating').waitFor();
});

test('a camp can be rated, a region cannot', async () => {
  await newPhone(); await scan(stickers.camp); await face('English').click(); await shot('rate-camp'); await face('Very bad').click(); await title('Thank you'); await face('Food').click(); await until([1, ['food'], null], async () => (await kept())[2]);
  await scan(stickers.region); assert.equal(await page.locator('.sq-ask, .sq-rated').count(), 0);
});

test('the backend itself refuses what is wrong or not allowed', async () => {
  const session = async (sticker = stickers.tent) => (await call(api, 'POST', `/q/${sticker}/session`, { body: { turnstile_token: '' } })).body.session_token;
  const put = async (s, body, sticker = stickers.tent) => { const r = await fetch(`${api}/q/${sticker}/rating`, { method: 'PUT', headers: { 'Content-Type': 'application/json', ...(s && { 'X-QR-Session': s }) }, body: JSON.stringify(body) }); return [r.status, (await r.json()).code]; };
  const good = { score: 5, reasons: [] };
  assert.deepEqual(await put('', good), [401, 'qms_session_required']); assert.deepEqual(await put('made-up', good), [401, 'qms_session_invalid']);
  assert.deepEqual(await put(await session(stickers.ac), good), [401, 'qms_session_invalid'], 'with the session of another sticker');
  for (const body of [{ score: 6, reasons: [] }, { score: 1, reasons: ['price'] }, { score: 5, reasons: ['food'] }]) assert.deepEqual(await put(await session(), body), [400, 'rating_invalid']);
  assert.deepEqual(await put(await session(stickers.region), good, stickers.region), [400, 'rating_no_place']);
  assert.equal((await call(api, 'GET', '/api/v1/satisfaction', { tenant: 'rated' })).status, 401); assert.equal((await kept()).length, 3);
});

test('the figures follow the place of who asks', async () => {
  const all = await ask(c.gpm, 'GET', 'satisfaction');
  assert.deepEqual(all.camps.map((x) => [x.camp_id, x.scores, x.reasons]).sort(), [[camps[0].id, [0, 1, 0, 0, 1], { water: 1 }], [camps[1].id, [1, 0, 0, 0, 0], { food: 1 }]].sort());
  assert.deepEqual([all.season.open, all.season.year, all.days.map((d) => [d.sector_id, d.ratings, d.satisfied])], [true, 2027, [[c.arafat, 3, 1]]]);
  const manager = await c.person('Omar Saleh', 'omar@rated.example.com', c.role('Camp Manager'), camps[1].id);
  assert.deepEqual((await ask(manager, 'GET', 'satisfaction')).camps.map((x) => x.camp_id), [camps[1].id]);
  assert.deepEqual((await ask(other.gpm, 'GET', 'satisfaction')).camps, []);
});

test('Dashboard 1 shows it, with the camps that need help first', async () => {
  // Some more, over a few days.
  await sql(`INSERT INTO satisfaction_ratings (id, tenant_id, sector_id, region_id, camp_id, score, reasons, created_at, updated_at)
    SELECT gen_random_uuid(), c.tenant_id, c.sector_id, c.region_id, c.id, s, CASE WHEN s < 4 THEN ARRAY[(ARRAY['cooling', 'cooling', 'cooling', 'staff', 'space'])[1 + n % 5]] ELSE '{}' END, now() - (n % 4 + 1) * interval '1 day', now()
    FROM generate_series(1, 197) n, LATERAL (SELECT CASE WHEN n % 10 = 0 THEN 3 WHEN n % 23 = 0 THEN 1 WHEN n % 3 = 0 THEN 4 ELSE 5 END) x(s), camps c WHERE c.id = CASE WHEN n % 4 = 0 THEN '${camps[1].id}'::uuid ELSE '${camps[0].id}'::uuid END`);
  const all = await kept(), good = all.filter(([s]) => s > 3).length, share = Math.round(100 * good / all.length);
  const ui = await openAs(web, c.gpm), p = ui.page;
  try {
    await p.locator('.gh-nav button').first().click(); await p.getByRole('menuitem', { name: /Dashboard 1/ }).click();
    const tile = p.locator('.d1 .kpis section').nth(4); await p.waitForFunction((x) => document.querySelectorAll('.d1 .kpis section b')[4]?.textContent === x, `${share}%`); await shot('rate-dash', p);
    await tile.click(); const box = p.getByRole('dialog', { name: 'Pilgrim Satisfaction' }); await box.waitFor();
    const text = await box.textContent(); for (const x of ['Arafat', `${share}%`, '200 ratings', 'Open until', 'Cooling']) assert.ok(text.includes(x), `${x} in ${text}`);
    const rows = await box.locator('.cmp li').allTextContents(); assert.equal(rows.length, 2);
    const pct = rows.map((r) => +/(\d+)%$/.exec(r)[1]); assert.ok(pct[0] <= pct[1], rows.join()); assert.match(rows.join(), /Camp 11\/62Egypt · \d+ ratings/); await shot('rate-window', p);
    await p.keyboard.press('Escape'); await box.waitFor({ state: 'detached' });
    await p.getByRole('button', { name: /Arabic/ }).click(); await p.locator('.d1 .rtl').waitFor(); await tile.click(); await p.getByRole('dialog', { name: 'رضا الحجاج' }).waitFor(); await shot('rate-window-ar', p); await p.keyboard.press('Escape');
    await p.getByRole('button', { name: /English|الإنجليزية/ }).first().click(); await p.getByRole('button', { name: 'Mina', exact: true }).click(); await p.waitForFunction(() => document.querySelectorAll('.d1 .kpis section b')[4]?.textContent === '0%');
    await tile.click(); await p.getByText('No ratings yet').waitFor(); await shot('rate-window-empty', p); assert.deepEqual(ui.errors, []);
  } finally { await ui.close(); }
});

test('with the bot check on, a rating needs its token and the pilgrim notices nothing', async () => {
  const before = (await kept()).length; await newPhone();
  await page.addInitScript(() => { window.bots = {}; });
  await page.route(`${api}/q/**`, (r) => r.continue({ url: r.request().url().replace(api, guarded) })); await page.route('https://challenges.cloudflare.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: SCRIPT }));
  await scan(stickers.tent); await face('English').click(); await face('Bad').click(); await title('Thank you'); await face('Staff').click(); await until(['staff'], async () => (await kept()).at(-1)[1]);
  assert.equal((await kept()).length, before + 1); assert.equal(await page.evaluate(() => window.shown.length), 1);
  assert.equal((await call(guarded, 'POST', `/q/${stickers.tent}/session`, { body: { turnstile_token: '' } })).body.code, 'qms_turnstile_failed');
});

test('the page had no errors', () => assert.deepEqual(errors, []));
