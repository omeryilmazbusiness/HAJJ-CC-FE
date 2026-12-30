/** Read, the page behind a QR sticker while the bot check is on: people notice nothing, or tap once; programs are refused. Cloudflare itself is a stand-in (cloudflare.mjs). */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { SCRIPT } from '../cloudflare.mjs';
import { stack } from '../given.mjs';
import { call } from '../people.mjs';
import { loadReady } from '../ready.mjs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const { api, guarded, web, sql, other: { gpm } } = stack;
const ask = async (method, path, body) => { const r = await call(api, method, `/api/v1/${path}`, { token: gpm.token, tenant: gpm.tenant, body }); assert.ok(r.status < 300, `${path} ${JSON.stringify(r.body)}`); return r.body; };
const count = async (title) => Number(await sql(`SELECT count(*) FROM qms_issues WHERE place_code LIKE 'ARF-BOT-%' AND title = '${title}'`));
let browser, sticker;
before(async () => {
  const sector_id = (await ask('GET', 'sectors')).items.find((s) => s.code === 'ARF').id, season_id = (await ask('GET', 'seasons')).items[0].id;
  const region = await ask('POST', 'regions', { sector_id, code: 'BOT', name: 'Botswana', country_code: 'BW' }), camp = await ask('POST', 'camps', { region_id: region.id, season_id, number: 422, name: '4/22' });
  const tent = await ask('POST', 'tents', { camp_id: camp.id, number: 8, name: '008', audience: 'private', category: 'pilgrim_accommodation', service_class: 'standard', quality_grade: 'B', status: 'planned' });
  sticker = (await ask('POST', `tents/${tent.id}/assets`, { kind: 'ac_unit', local_code: 'AC-01', name: 'Air conditioner' })).label.payload_url.split('/q/')[1];
  await loadReady(api, gpm, true, ['ac_unit']);
  browser = await chromium.launch();
});
after(() => browser?.close());

/** The page on a phone, talking to the backend that checks. `bots` is what the stand-in does next. */
async function scan(bots, script = (r) => r.fulfill({ contentType: 'text/javascript', body: SCRIPT })) {
  const { defaultBrowserType: _, ...phone } = devices['Pixel 7'], page = await browser.newPage({ ...phone, reducedMotion: 'reduce' }), errors = [];
  page.setDefaultTimeout(6000); page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript((b) => { window.bots = b; }, bots);
  await page.route(`${api}/q/**`, (r) => r.continue({ url: r.request().url().replace(api, guarded) }));
  await page.route('https://challenges.cloudflare.com/**', script);
  await page.goto(`${web}/q/${sticker}`); await page.getByRole('button', { name: 'English', exact: true }).click();
  const tap = (name) => page.getByRole('button', { name, exact: true }).click(), title = (name) => page.getByRole('heading', { name, exact: true }).waitFor();
  return { page, tap, title, done: async () => { assert.deepEqual(errors, []); await page.close(); } };
}

test('a person notices nothing, and each report has a token of its own', async () => {
  const { page, tap, title, done } = await scan({});
  await tap('Not cooling'); await title('Sent'); await tap('New'); await tap('Loud noise'); await title('Sent');
  assert.deepEqual([await count('Not cooling'), await count('Loud noise')], [1, 1]);
  assert.equal(await page.locator('.sq-human[data-ask]').count(), 0);
  const [o, ...more] = await page.evaluate(() => window.shown.map(({ sitekey, appearance, language }) => ({ sitekey, appearance, language })));
  assert.deepEqual([o, more.length], [{ sitekey: 'check', appearance: 'interaction-only', language: 'ar' }, 0]);
  await done();
});

test('when in doubt it asks for one tap, only once something is sent', async () => {
  const { page, tap, title, done } = await scan({ tap: true }), box = page.locator('.sq-human[data-ask]');
  await page.locator('.sq-human button').waitFor({ state: 'attached' }); assert.equal(await box.count(), 0);
  await tap('Bad smell'); await box.waitFor();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/human.png` });
  assert.equal(await count('Bad smell'), 0);
  await tap('I am human'); await title('Sent'); assert.equal(await box.count(), 0); assert.equal(await count('Bad smell'), 1);
  await done();
});

test('a token that has run out is replaced, a bad one is refused', async () => {
  const late = await scan({ tokens: ['bad-1'] });
  await late.tap('Dripping water'); await late.title('Sent'); assert.equal(await count('Dripping water'), 1); await late.done();
  const bad = await scan({ tokens: ['bad-1', 'bad-2'] });
  await bad.tap('Smoke or sparks'); await bad.title('Not sent'); await bad.page.getByText('Not confirmed. Try again').waitFor();
  assert.equal(await count('Smoke or sparks'), 0);
  await bad.tap('Try again'); await bad.title('Sent'); await bad.done();
});

test('without the script of Cloudflare nothing is lost: the next try loads it', async () => {
  let there = false;
  const { page, tap, title, done } = await scan({}, (r) => (there ? r.fulfill({ contentType: 'text/javascript', body: SCRIPT }) : r.abort()));
  await tap('Does not turn on'); await title('Not sent'); await page.getByText('Not confirmed. Try again').waitFor();
  there = true; await tap('Try again'); await title('Sent'); assert.equal(await count('Does not turn on'), 1);
  await done();
});

test('the backend refuses programs, and lets people through while Cloudflare is out', async () => {
  const session = (turnstile_token) => call(guarded, 'POST', `/q/${sticker}/session`, { body: { turnstile_token } });
  for (const [token, status] of [['', 400], ['made-up', 400], ['good-1', 200], ['good-1', 400], ['outage-1', 200]]) {
    const r = await session(token); assert.deepEqual([r.status, r.body.code], [status, status === 400 ? 'qms_turnstile_failed' : undefined], token);
  }
  assert.equal((await call(guarded, 'POST', `/q/${sticker}/issues`, { body: { description: 'x' } })).body.code, 'qms_session_required');
  assert.equal((await call(guarded, 'GET', `/q/${sticker}`)).body.report.turnstile_site_key, 'check');
  assert.equal((await call(api, 'GET', `/q/${sticker}`)).body.report.turnstile_site_key, undefined);
});
