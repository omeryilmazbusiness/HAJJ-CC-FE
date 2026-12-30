/** A forgotten password: from the sign-in page over the mail to a new password. Google's mail service is a stand-in (office.mjs). */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { stack } from './given.mjs';
import { call } from './people.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const { api, web, desk, sql, main } = stack, email = 'forgetful@emaar.example.com', password = 'Sand dunes 2027 east!';
const as = { token: main.admin.token, tenant: 'emaar' };
const letters = async (to) => (await fetch(`${desk}/letters?to=${to}`)).json();
const letter = async (n) => { for (let i = 0; i < 60; i++) { const l = await letters(email); if (l.length >= n) return l[n - 1].text; await new Promise((r) => setTimeout(r, 100)); } throw new Error('no mail'); };
const shot = async (name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };
let browser, page, errors = [], first;
before(async () => {
  const role_id = (await call(api, 'GET', '/api/v1/roles', as)).body.items.find((r) => r.name === 'GPM').id;
  const made = await call(api, 'POST', '/api/v1/users', { ...as, body: { full_name: 'Forgetful GPM', email, assignments: [{ role_id, scope_id: null }] } });
  assert.equal(made.status, 201, JSON.stringify(made.body)); first = made.body.temporary_password;
  browser = await chromium.launch(); page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: process.env.SHOTS ? 2 : 1, reducedMotion: 'reduce' }); page.setDefaultTimeout(8000); page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript((id) => location.protocol === 'about:' || localStorage.setItem(`hajj360_settings:${id}`, JSON.stringify({ film: false, motion: 'calm', screen: 'tasks' })), made.body.id ?? made.body.user.id);
});
after(() => browser?.close());
const button = (name) => page.getByRole('button', { name, exact: true });
const askFor = async (who) => { await page.fill('#forgot-identifier', who); await button('Send the link').click(); };

test('the answer is the same whether the account exists or not', async () => {
  await page.goto(web); await page.fill('#identifier', email); await button('Forgot password?').click();
  assert.equal(await page.inputValue('#forgot-identifier'), email); await shot('forgot');
  await askFor('nobody'); await page.getByText('Write your email address, or your phone number').waitFor();
  await askFor('nobody@emaar.example.com'); const said = page.locator('.auth-say').first(); await said.waitFor(); const text = await said.innerText();
  await button('Use another address').click(); await askFor(email); await said.waitFor(); assert.equal(await said.innerText(), text); await shot('forgot-sent');
  await letter(1); assert.equal((await letters('nobody@emaar.example.com')).length, 0);
});

test('the link opens a page for a new password and leaves nothing in the address', async () => {
  const link = /https?:\/\/\S+\/reset-password#token=[\w-]+/.exec(await letter(1))[0]; assert.ok(link.startsWith(web));
  await page.goto('about:blank'); await page.goto(link); await page.fill('#reset-next', 'short'); assert.equal(page.url(), `${web}/`); await shot('reset');
  const save = async (a, b = a) => { await page.fill('#reset-next', a); await page.fill('#reset-again', b); await button('Save the new password').click(); };
  await save('short'); await page.getByRole('alert').waitFor();
  await save(password, `${password}x`); await page.getByRole('alert').waitFor();
  await save('Forgetful@emaar 1'); await page.getByText('without your email address').waitFor();
  await save(password); await page.getByText('Your password is changed').waitFor(); await shot('reset-done');
  assert.match(await letter(2), /password/i);
  await button('Go to sign-in').click(); await page.fill('#identifier', email); await page.fill('#password', password); await page.click('button[type=submit]'); await page.locator('.gh-brand').waitFor();
  assert.equal((await call(api, 'POST', '/api/v1/auth/login', { tenant: 'emaar', body: { identifier: email, password: first } })).status, 401);
  assert.equal(await sql(`SELECT count(*) FROM users WHERE email = '${email}' AND password_hash LIKE '%${password}%'`), '0');
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto('about:blank'); await page.goto(link); await page.fill('#reset-next', `${password} b`); await page.fill('#reset-again', `${password} b`); await button('Save the new password').click();
  await page.getByText('This link no longer works').waitFor(); await button('Send me a new link').click(); await page.locator('#forgot-identifier').waitFor();
  assert.deepEqual(errors, []);
});

test('in Arabic, on a phone', async () => {
  await page.setViewportSize({ width: 390, height: 800 }); await page.goto(`${web}/reset-password#token=x`); await button('عربي').click(); await page.getByText('اختر كلمة مرور جديدة').waitFor(); await shot('reset-ar');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
  await page.goto(`${web}/forgot-password`); await page.getByText('نسيت كلمة المرور').first().waitFor(); await shot('forgot-ar');
});
