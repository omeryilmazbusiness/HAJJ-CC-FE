/** Create and update, the company: the quick start and the settings fill in one record, with the season and the time limits, and people get real accounts. */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { stack } from '../given.mjs';
import { call, company } from '../people.mjs';
import { openAs } from '../screen.mjs';

const { api, web, sql } = stack;
const ask = async (who, method, path, body) => { const r = await call(api, method, `/api/v1/${path}`, { token: who.token, tenant: who.tenant, body }); assert.ok(r.status < 300, `${path} ${r.status} ${JSON.stringify(r.body)}`); return r.body; };
let c, gpm, ui, page, region;
before(async () => {
  c = await company(stack, 'start'); ({ gpm } = c); await sql(`DELETE FROM seasons WHERE tenant_id = (SELECT id FROM tenants WHERE slug = 'start')`);
  region = await ask(gpm, 'POST', 'regions', { sector_id: c.arafat, code: 'EGY', name: 'Egypt', country_code: 'EG' });
  await ask(gpm, 'POST', 'contractors', { name: 'Al Baddad', status: 'active', profile: { legal_name: 'Al Baddad', trade_group: 'structures_hvac', work: 'HVAC / Cooling' } });
  ui = await openAs(web, gpm); page = ui.page; await page.setViewportSize({ width: 1200, height: 750 });
  // Without a graphics card a picture of the scenes behind the questions takes long; a few of them are enough here.
  await page.evaluate(() => { window.requestAnimationFrame = (f) => window.setTimeout(() => f(performance.now()), 1500); window.cancelAnimationFrame = (t) => window.clearTimeout(t); });
  page.setDefaultTimeout(15_000); await settings(); await page.locator('.cp-set').getByRole('button', { name: /After sign-in/ }).click(); await button('Play the film and the quick start now').click(); await button('Set up your command center').click(); await heading('Is this your company?');
});
after(() => ui?.close());
const button = (name) => page.getByRole('button', { name, exact: true }), heading = (name) => page.getByRole('heading', { name }).waitFor();
const settings = async () => { await page.locator('header.gph').getByRole('button', { name: 'Settings', exact: true }).click(); await page.locator('.cp-set').waitFor(); };
const shot = async (name) => { if (process.env.SHOTS) { await page.waitForTimeout(1200); await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); } };
const on = async (title) => { await button('Continue').click(); await heading(title); };

test('the quick start begins with what the backend knows and nothing made up', async () => {
  assert.equal(await page.inputValue('#qs-en'), 'START'); for (const id of ['cr', 'vat', 'city', 'tel']) assert.equal(await page.inputValue(`#qs-${id}`), '');
  await page.fill('#qs-cr', '123'); await button('Continue').click(); await page.getByText('The registration number has 10 digits.').waitFor();
  await page.fill('#qs-en', 'Start Tents'); await page.fill('#qs-cr', '1010123456'); await page.fill('#qs-city', 'Makkah'); await page.fill('#qs-tel', '12 555 0100'); await shot('start-company');
});

test('somebody who is added gets an account with the first password', async () => {
  await on('Who works with you?'); await button('Supervisor').click(); await page.fill('#qs-name', 'Sara Hamdan'); await page.fill('#qs-mob', '05');
  await page.locator('.qs-acts').getByRole('button').click(); await page.getByText('The phone number is too short.').waitFor();
  await page.fill('#qs-mob', '055 555 0123'); await page.locator('.qs-acts').getByRole('button').click();
  const row = page.locator('.qs-crew li'); await row.waitFor(); assert.match(await row.textContent(), /Sara Hamdan.*Supervisor, Egypt, Arafat/); await shot('start-team');
  const password = await row.locator('code').textContent(), login = await call(api, 'POST', '/api/v1/auth/login', { tenant: 'start', body: { identifier: '+966555550123', password } }); assert.equal(login.status, 200, JSON.stringify(login.body));
  // The same number again is refused, and the reason is said.
  await page.fill('#qs-name', 'Sara Again'); await page.fill('#qs-mob', '555550123'); await page.locator('.qs-acts').getByRole('button').click(); await page.getByText('Somebody already has this phone number or email address.').waitFor(); await page.fill('#qs-name', '');
  await button('Remove Sara Hamdan').click(); await row.waitFor({ state: 'detached' }); assert.equal((await ask(gpm, 'GET', 'users?limit=100')).items.find((u) => u.full_name === 'Sara Hamdan').status, 'disabled');
});

test('places and contractors are the real ones', async () => {
  await on('Which season are you preparing?'); await page.getByRole('button', { name: /1448 AH, 2027/ }).waitFor(); await shot('start-season');
  await on('These are your camps'); assert.match(await page.locator('.qs-lands').textContent(), /^Egypt0 camps0$/); await button('Mina').click(); await page.getByText('No regions in this sector yet.').waitFor(); await shot('start-camps');
  await on('These are your contractors'); assert.deepEqual(await page.locator('.qs-firms li').allTextContents(), ['Al Baddad']); await shot('start-firms');
});

test('opening the command center saves company, season and time limits', async () => {
  await on('How fast must an issue be solved?'); await page.locator('.qs-line', { hasText: 'Critical' }).getByRole('button', { name: '6 h', exact: true }).click(); await shot('start-times');
  await on('Which AI powers your command center?'); await on('Everything is in place.'); assert.match(await page.locator('.qs-rows').textContent(), /Start Tents.*Critical in 6 h/); await shot('start-ready');
  await button('Open the command center').click(); await page.locator('.gh-brand').waitFor();
  const saved = await ask(gpm, 'GET', 'company'), [season] = (await ask(gpm, 'GET', 'seasons')).items;
  assert.deepEqual([saved.name, saved.registration_no, saved.city, saved.phone_country, saved.phone, saved.issue_hours, saved.warn_percent, saved.logo.slice(0, 18)], ['Start Tents', '1010123456', 'Makkah', 'SA', '12 555 0100', { critical: 6, high: 48, medium: 72, low: 72 }, 75, 'data:image/svg+xml']);
  assert.deepEqual([season.year, season.name, season.status], [2027, 'Hajj 2027', 'planned']);
});

test('the settings change the same record and wait for a complete value', async () => {
  await settings(); await page.locator('.cp-set').getByRole('button', { name: /Company and season/ }).click(); const vat = page.locator('.cp-set').getByLabel('VAT number');
  await page.locator('.cp-set').getByText('1448 AH').first().waitFor();
  await vat.fill('3001'); await page.locator('.cp-set').getByLabel('City').fill('Jeddah'); await page.waitForTimeout(1200); assert.equal((await ask(gpm, 'GET', 'company')).city, 'Makkah');
  await vat.fill('300123456789013'); await page.getByText('Saved for the whole company.').waitFor(); const now = await ask(gpm, 'GET', 'company'); assert.deepEqual([now.city, now.vat_no, now.registration_no], ['Jeddah', '300123456789013', '1010123456']); await shot('start-settings');
  await page.locator('.cp-set').getByLabel('First day').fill('2027-04-10'); await page.waitForFunction(() => document.querySelector('.cp-set .st-note.ok')); assert.equal((await ask(gpm, 'GET', 'seasons')).items[0].starts_on, '2027-04-10');
});

test('the season is started and closed for good, and the next one prepared', async () => {
  const set = page.locator('.cp-set'), all = async () => (await ask(gpm, 'GET', 'seasons')).items.sort((a, b) => a.year - b.year).map((s) => `${s.year} ${s.status}`);
  await button('Start the season').click(); await set.getByRole('alertdialog').getByText('Start the season 1448 AH now?').waitFor(); await button('Not now').click(); assert.deepEqual(await all(), ['2027 planned']);
  await button('Start the season').click(); await button('Start it').click(); await button('Close the season').waitFor(); assert.deepEqual(await all(), ['2027 active']); await set.getByText('Started', { exact: true }).waitFor();
  await button('Close the season').click(); assert.equal(await button('Close it').isDisabled(), true); await set.getByLabel('Type 1448 to confirm').fill('١٤٤٧'); assert.equal(await button('Close it').isDisabled(), true); await shot('start-close');
  await set.getByLabel('Type 1448 to confirm').fill('١٤٤٨'); await button('Close it').click(); await button('Prepare the season 1449 AH').waitFor(); assert.deepEqual(await all(), ['2027 closed']);
  // The form saves by itself, but a season is only prepared when somebody asks for it.
  await set.getByLabel('City').fill('Mina'); await page.waitForFunction(() => document.querySelector('.cp-set .st-note.ok')); assert.deepEqual([(await ask(gpm, 'GET', 'company')).city, await all()], ['Mina', ['2027 closed']]);
  // Meanwhile the maps say why they are empty.
  const maps = await openAs(web, gpm); await maps.page.locator('.gh-nav').getByRole('link', { name: 'Tents' }).click(); await maps.page.getByRole('alert').getByText('There is no open season').waitFor(); await maps.close();
  await button('Prepare the season 1449 AH').click(); await button('Prepare it').click(); await button('Start the season').waitFor(); assert.deepEqual(await all(), ['2027 closed', '2028 planned']); await set.getByText('1449 AH').first().waitFor();
  const refused = await call(api, 'POST', `/api/v1/seasons/${(await ask(gpm, 'GET', 'seasons')).items.find((s) => s.year === 2028).id}/activate`, { token: c.junior.token, tenant: 'start' }); assert.equal(refused.status, 403);
});

test('somebody who may not manage the company can read it but not change it', async () => {
  const body = await ask(c.junior, 'GET', 'company'); assert.equal(body.name, 'Start Tents'); const { updated_at: _, ...same } = body;
  assert.equal((await call(api, 'PUT', '/api/v1/company', { token: c.junior.token, tenant: 'start', body: same })).status, 403); assert.deepEqual(ui.errors, []);
});
