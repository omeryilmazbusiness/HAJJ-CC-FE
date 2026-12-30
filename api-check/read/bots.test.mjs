/** Read, what keeps programs from sending through the page behind a QR sticker: a proof of work for each report, that people do not notice. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { stack } from '../given.mjs';
import { call } from '../people.mjs';
import { proof, solve } from '../proof.mjs';
import { loadReady } from '../ready.mjs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const { api, web, sql, other: { gpm } } = stack;
const ask = async (method, path, body) => { const r = await call(api, method, `/api/v1/${path}`, { token: gpm.token, tenant: gpm.tenant, body }); assert.ok(r.status < 300, `${path} ${JSON.stringify(r.body)}`); return r.body; };
const count = async (title) => Number(await sql(`SELECT count(*) FROM qms_issues WHERE place_code LIKE 'ARF-BOT-%' AND title = '${title}'`));
let browser, stickers;
before(async () => {
  const sector_id = (await ask('GET', 'sectors')).items.find((s) => s.code === 'ARF').id, season_id = (await ask('GET', 'seasons')).items[0].id;
  const region = await ask('POST', 'regions', { sector_id, code: 'BOT', name: 'Botswana', country_code: 'BW' }), camp = await ask('POST', 'camps', { region_id: region.id, season_id, number: 422, name: '4/22' });
  const tent = await ask('POST', 'tents', { camp_id: camp.id, number: 8, name: '008', audience: 'private', category: 'pilgrim_accommodation', service_class: 'standard', quality_grade: 'B', status: 'planned' });
  stickers = [];
  for (const n of ['01', '02', '03']) stickers.push((await ask('POST', `tents/${tent.id}/assets`, { kind: 'ac_unit', local_code: `AC-${n}`, name: 'Air conditioner' })).label.payload_url.split('/q/')[1]);
  await loadReady(api, gpm, true, ['ac_unit']);
  browser = await chromium.launch();
});
after(() => browser?.close());

/** The page on a phone. `ready(page)` runs before it opens. */
async function scan(sticker, ready = () => undefined) {
  const { defaultBrowserType: _, ...phone } = devices['Pixel 7'], page = await browser.newPage({ ...phone, reducedMotion: 'reduce' }), errors = [], asked = [];
  page.setDefaultTimeout(8000); page.on('pageerror', (e) => errors.push(String(e)));
  page.on('request', (r) => { const u = new URL(r.url()); if (!u.href.startsWith(web) && !u.href.startsWith(api) && u.protocol.startsWith('http')) asked.push(u.host); });
  await ready(page);
  await page.goto(`${web}/q/${sticker}`); await page.getByRole('button', { name: 'English', exact: true }).click();
  const tap = (name) => page.getByRole('button', { name, exact: true }).click(), title = (name) => page.getByRole('heading', { name, exact: true }).waitFor();
  return { page, tap, title, asked, done: async () => { assert.deepEqual(errors, []); await page.close(); } };
}

test('a person notices nothing, and each report has a proof of its own', async () => {
  const sent = [], { page, tap, title, asked, done } = await scan(stickers[0], (p) => p.on('request', (r) => { if (r.url().endsWith('/session')) sent.push(r.postDataJSON().proof); }));
  await tap('Not cooling'); await title('Sent'); await tap('New'); await tap('Loud noise'); await title('Sent');
  assert.deepEqual([await count('Not cooling'), await count('Loud noise')], [1, 1]);
  assert.equal(new Set(sent).size, 2); assert.ok(sent.every((x) => /^[\w-]{34}\.[\w-]{22}\.[0-9a-f]{64}$/.test(x)), String(sent));
  assert.deepEqual(asked.filter((h) => !/fonts\.(googleapis|gstatic)\.com$/.test(h)), [], 'no outside service');
  await done();
});

test('a proof that is no longer good is replaced, and without a connection nothing is lost', async () => {
  const late = await scan(stickers[0], (p) => p.route('**/session', (r) => r.continue({ postData: JSON.stringify({ proof: 'old' }) }), { times: 1 }));
  await late.tap('Dripping water'); await late.title('Sent'); assert.equal(await count('Dripping water'), 1); await late.done();
  const off = await scan(stickers[0], (p) => p.route('**/challenge', (r) => r.abort(), { times: 2 }));
  await off.tap('Bad smell'); await off.title('Not sent'); await off.page.getByText('No connection').waitFor(); assert.equal(await count('Bad smell'), 0);
  await off.tap('Try again'); await off.title('Sent'); assert.equal(await count('Bad smell'), 1); await off.done();
});

test('the backend refuses whoever has not done the work', async () => {
  const [, one, two] = stickers, session = (sticker, body) => call(api, 'POST', `/q/${sticker}/session`, { body });
  const { body: { challenge } } = await call(api, 'GET', `/q/${one}/challenge`), good = await proof(api, one);
  for (const [why, sticker, text, status] of [
    ['none', one, '', 400], ['made up', one, 'x.y.z', 400], ['the work not done', one, `${challenge}.${'0'.repeat(64)}`, 400], ['for another sticker', two, good, 400], ['good', one, good, 200], ['a second time', one, good, 400],
  ]) { const r = await session(sticker, { proof: text }); assert.deepEqual([r.status, r.body.code], [status, status === 400 ? 'qms_proof_failed' : undefined], why); }
  assert.equal((await call(api, 'GET', '/q/nobody-has-this-token-anywhere/challenge')).status, 404);
});

test('whoever asks for many gets harder ones, and the page still solves the hardest', async (t) => {
  const zeros = (c) => Buffer.from(c.split('.')[0], 'base64url').at(-1), all = [];
  for (let i = 0; i < 170; i++) all.push((await call(api, 'GET', `/q/${stickers[2]}/challenge`)).body.challenge);
  assert.deepEqual([zeros(all[0]), zeros(all[10]), zeros(all[20]), zeros(all.at(-1))], [13, 14, 15, 17]);
  assert.equal((await call(api, 'POST', `/q/${stickers[2]}/session`, { body: { proof: solve(all[20]) } })).status, 200);
  const { page, tap, title, done } = await scan(stickers[2]); page.setDefaultTimeout(60_000);
  const at = Date.now(); await tap('Smoke or sparks'); await title('Sent'); t.diagnostic(`sent after ${Date.now() - at} ms`);
  assert.equal(await count('Smoke or sparks'), 1); await done();
});
