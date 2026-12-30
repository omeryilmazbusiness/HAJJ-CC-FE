/** Signing in with the company account: the GPM connects the provider in the settings, then its people come in without a password. The provider is a stand-in (office.mjs). */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { stack } from './given.mjs';
import { CLIENT } from './office.mjs';
import { call } from './people.mjs';
import { openAs } from './screen.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const { api, web, desk, sql, main } = stack, email = 'visitor@emaar.example.com', as = { token: main.admin.token, tenant: 'emaar' };
const stored = (what) => sql(`SELECT ${what} FROM sso_settings WHERE tenant_id = (SELECT id FROM tenants WHERE slug = 'emaar')`);
const shot = async (p, name) => { if (process.env.SHOTS) { await p.waitForTimeout(600); await p.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); } };
let ui, page, browser, errors = [];
before(async () => {
  const role_id = (await call(api, 'GET', '/api/v1/roles', as)).body.items.find((r) => r.name === 'GPM').id;
  const made = await call(api, 'POST', '/api/v1/users', { ...as, body: { full_name: 'Company GPM', email, assignments: [{ role_id, scope_id: null }] } }); assert.equal(made.status, 201, JSON.stringify(made.body));
  browser = await chromium.launch(); ui = await openAs(web, main.gpm); page = ui.page;
});
after(() => Promise.all([ui?.close(), browser?.close()]));

const company = (p) => p.getByRole('button', { name: 'Continue with your company account' });
const outside = async () => { const c = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' }), p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', (e) => errors.push(String(e))); return p; };
/** Leaves for the provider and comes back as this person. */
const enter = async (p, who) => { await p.goto(web); await company(p).click(); await p.getByRole('heading', { name: 'Company accounts' }).waitFor(); if (who) { await p.getByLabel('Email').fill(who); await p.getByRole('button', { name: 'Continue', exact: true }).click(); } else await p.getByRole('button', { name: 'Cancel' }).click(); };

test('the sign-in page offers it only after the GPM has connected a provider that answers', async () => {
  const p = await outside(); await p.goto(web); await p.waitForLoadState('networkidle'); assert.equal(await p.locator('.sso-btn').count(), 0);
  await page.locator('header.gph').getByRole('button', { name: 'Settings', exact: true }).click(); await page.locator('.cp-set').getByRole('button', { name: /Company sign-in/ }).click();
  const go = page.getByRole('button', { name: 'Check and save' }), field = (n) => page.getByLabel(n, { exact: true });
  await go.waitFor(); await shot(page, 'sso-setup'); await go.click(); assert.equal(await page.locator('.cp-need').count(), 4);
  await page.getByRole('button', { name: 'Other', exact: true }).click(); assert.equal(await page.locator('.so-copy code').innerText(), `${web}/sso/callback`);
  await field('Issuer').fill(desk); await field('Client ID').fill(CLIENT.id); await field('Client secret').fill('wrong'); await field('Email domains').fill('Emaar.example.com'); await go.click();
  await page.getByText('The provider refused the client ID or the client secret').waitFor(); assert.equal(await stored('count(*)'), '0');
  await field('Client secret').fill(CLIENT.secret); await go.click(); await page.getByText('Connected. The sign-in page now offers it.').waitFor(); await shot(page, 'sso-connected');
  assert.equal(await field('Client secret').inputValue(), ''); assert.equal(await field('Email domains').inputValue(), 'emaar.example.com');
  assert.doesNotMatch(await stored('sso_settings::text'), new RegExp(CLIENT.secret)); assert.doesNotMatch(JSON.stringify((await call(api, 'GET', '/api/v1/company/sso', main.gpm)).body), new RegExp(CLIENT.secret));
  assert.equal((await call(api, 'GET', '/api/v1/company/sso', main.junior)).status, 403);
  await p.reload(); await company(p).waitFor(); await shot(p, 'login-sso'); await p.context().close();
});

test('somebody of the company comes in and stays in', async () => {
  const p = await outside(); await enter(p, email);
  await p.locator('.gh-brand, .qs, .wf, video, canvas').first().waitFor(); assert.equal(p.url(), `${web}/`);
  assert.equal(await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('hajj360_sso:')).length), 0);
  await p.reload(); await p.waitForLoadState('networkidle'); assert.equal(await p.locator('#identifier').count(), 0); await p.context().close(); assert.deepEqual(errors, []);
});

test('everybody else reads why not', async () => {
  for (const [who, says] of [[null, /cancelled/], ['stranger@emaar.example.com', /no access here/], ['somebody@elsewhere.example', /no access here|not completed/], [main.admin.email, /Administrators sign in with their password/], [main.junior.email, /Only the GPM/]]) {
    const p = await outside(); await enter(p, who); assert.match(await p.getByRole('alert').innerText(), says, String(who)); assert.equal(p.url(), `${web}/`); await p.reload(); await p.locator('#identifier').waitFor(); await p.context().close();
  }
  // A way back that this browser never asked for.
  const p = await outside(); await p.goto(`${web}/sso/callback?state=abc&code=def`); assert.match(await p.getByRole('alert').innerText(), /not completed/); await p.context().close();
});

test('switched off, it is gone from the sign-in page; the secret stays', async () => {
  await page.getByRole('switch', { name: /Offer it on the sign-in page/ }).click(); await page.getByRole('button', { name: 'Save', exact: true }).click(); await page.getByText('Company sign-in is switched off.').waitFor();
  assert.equal(await stored('enabled'), 'f'); const p = await outside(); await p.goto(web); await p.waitForLoadState('networkidle'); assert.equal(await p.locator('.sso-btn').count(), 0); await p.context().close();
  await page.locator('.gh-lang').click(); if (!(await page.locator('.cp-set').count())) await page.getByRole('button', { name: 'الإعدادات', exact: true }).click();
  await page.getByRole('button', { name: /الدخول بحساب الشركة/ }).first().click(); await page.getByText('أولًا: لدى المزوّد').waitFor(); await shot(page, 'sso-setup-ar'); assert.deepEqual(ui.errors, []);
});
