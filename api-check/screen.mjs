/** The web app in a real browser, signed in as the GPM. */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

export async function openAs(web, who, lang = 'en', inside = true) {
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }), errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errors.push(String(e)));
  // The opening film is not what is checked here.
  await page.addInitScript(([id]) => localStorage.setItem(`hajj360_settings:${id}`, JSON.stringify({ film: false, motion: 'calm', screen: 'tasks' })), [who.id]);
  await page.goto(web);
  await page.fill('#identifier', who.email); await page.fill('#password', who.password);
  await page.click('button[type=submit]');
  if (!inside) return { page, errors, close: () => browser.close() };
  await page.locator('.gh-brand').waitFor();
  if ((await page.locator('header.gph').getAttribute('dir') === 'rtl') !== (lang === 'ar')) await page.click('.gh-lang');
  return { page, errors, close: () => browser.close() };
}
/** Opens the control panel at the form for a new record. */
export async function newRecord(page, button) {
  await page.click('.gh-brand');
  await page.locator('.cp').getByRole('button', { name: button, exact: true }).click();
}
