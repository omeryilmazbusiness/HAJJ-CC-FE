/** What opens after a sign-in: the film, the quick start and then the dashboard, also when a new version was published while the page stood open. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { stack } from './given.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const { web, main } = stack, PART = /\/assets\/WelcomeScreen[^/]*\.js$/;
/** `published`: how many times the page opens before the files of its version are there again. */
async function visit(published, check) {
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 480, height: 270 }, reducedMotion: 'reduce' });
  // Without a graphics card the processor draws the three pictures of the film, and the page answers slowly: a small window, and time.
  page.setDefaultTimeout(60_000);
  try {
    let opened = 0; page.on('request', (r) => { if (r.isNavigationRequest()) opened++; });
    // As the server did: the page itself in the place of a missing file, and to be kept for a year.
    await page.route(PART, (r) => (opened <= published ? r.fulfill({ contentType: 'text/html', headers: { 'cache-control': 'public, max-age=31536000, immutable' }, body: '<!doctype html>' }) : r.continue()));
    const signIn = async () => { await page.fill('#identifier', main.gpm.email); await page.fill('#password', main.gpm.password); await page.click('button[type=submit]'); };
    await page.goto(web); await signIn();
    await check(page, signIn, () => opened);
  } finally { await browser.close(); }
}
/** A press without waiting for the pictures in between. */
const press = (button) => button.dispatchEvent('click');
const start = (page) => page.getByRole('button', { name: 'Set up your command center' });
const dashboard = (page) => page.locator('.gh-brand').waitFor();

test('the film and the quick start open after every sign-in, not after a reload', () => visit(0, async (page, signIn) => {
  await press(start(page)); await page.getByRole('button', { name: 'Next: dashboard' }).waitFor(); assert.equal(await start(page).count(), 0);
  await press(page.getByRole('button', { name: 'Next: dashboard' })); await dashboard(page);
  await page.reload(); await dashboard(page); assert.equal(await page.locator('.wc').count(), 0);
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await page.reload();
  await signIn(); await start(page).waitFor();
}));
test('a page older than the last publish opens anew and still shows the film', () => visit(1, async (page, _, opened) => {
  await start(page).waitFor(); assert.equal(opened(), 2);
  await press(page.getByRole('button', { name: 'Next: dashboard' })); await dashboard(page);
}));
test('a part that stays missing leaves a message, not a dark page', () => visit(99, async (page, _, opened) => {
  await page.getByRole('alert').getByRole('button', { name: 'Reload' }).waitFor(); assert.equal(opened(), 2);
}));
