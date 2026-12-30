/** Read, the temperature in the header: that of the sector on the screen, and a dash when nobody knows it. */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { stack } from '../given.mjs';
import { call } from '../people.mjs';
import { openAs } from '../screen.mjs';

const { api, web, main } = stack, { gpm } = main;
let ui;
before(async () => { ui = await openAs(web, gpm); });
after(() => ui?.close());
const shown = (page) => page.locator('.gh-tel span').last();
const until = (page, text) => page.waitForFunction((t) => [...document.querySelectorAll('.gh-tel b')].at(-1)?.textContent === t, text);
const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };

test('the backend answers for both places, and only to people who have signed in', async () => {
  const r = await call(api, 'GET', '/api/v1/weather', { token: gpm.token, tenant: gpm.tenant });
  assert.deepEqual(r.body.items.map((x) => [x.place, x.temperature_c]), [['ARAFAT', 36.4], ['MINA', 33.7]]);
  assert.ok(Math.abs(Date.now() - Date.parse(r.body.items[0].at)) < 60_000);
  assert.equal((await call(api, 'GET', '/api/v1/weather', { tenant: gpm.tenant })).status, 401);
});

test('the header follows the sector and the language', async () => {
  const { page } = ui;
  await until(page, '36°C'); assert.match(await shown(page).getAttribute('title'), /^Arafat, \d\d:\d\d Makkah time\. Calculated by MET Norway/);
  await page.locator('.gh-nav button').first().click(); await page.getByRole('menuitem', { name: /Dashboard 1/ }).click();
  await page.getByRole('button', { name: 'Mina', exact: true }).click(); await until(page, '34°C'); await shot(page, 'weather-mina');
  await page.click('.gh-lang'); await until(page, '٣٤°C'); await shot(page, 'weather-ar'); await page.click('.gh-lang');
  await page.click('.gh-gear'); await page.getByRole('button', { name: /^About/ }).click(); await page.getByRole('link', { name: 'MET Norway' }).waitFor(); await shot(page, 'weather-about');
  assert.deepEqual(ui.errors, []);
});

test('a dash stands for a temperature that nobody knows', async () => {
  const { page, close } = await openAs(web, gpm, 'en', false);
  try {
    await page.route('**/api/v1/weather', (r) => r.fulfill({ status: 503, contentType: 'application/problem+json', body: '{"code":"weather_unavailable"}' }));
    await page.locator('.gh-brand').waitFor(); await page.reload(); await page.locator('.gh-brand').waitFor();
    await until(page, '–'); assert.match(await shown(page).getAttribute('title'), /not known/);
  } finally { await close(); }
});
