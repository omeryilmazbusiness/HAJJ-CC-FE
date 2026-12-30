/** The web app in a real browser, signed in as the GPM. */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

/** Without a graphics card the processor draws the maps, and would do nothing else: a few pictures a second leave it free for the checks. */
export const fewPictures = (page) => page.addInitScript(() => { window.requestAnimationFrame = (f) => window.setTimeout(() => f(performance.now()), 250); window.cancelAnimationFrame = (id) => window.clearTimeout(id); });

export async function openAs(web, who, lang = 'en', inside = true) {
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }), errors = [];
  page.setDefaultTimeout(8000);
  await fewPictures(page);
  page.on('pageerror', (e) => errors.push(String(e)));
  // The web app is built for one company. For somebody of another one the calls go there, and the answers bear the name it expects.
  if (who.tenant !== 'emaar') {
    const sent = (r) => ({ ...r.request().headers(), 'x-tenant': who.tenant });
    await page.route('**/api/v1/**', (r) => r.continue({ headers: sent(r) }));
    await page.route('**/api/v1/me', async (r) => { const response = await r.fetch({ headers: sent(r) }); await r.fulfill({ response, body: (await response.text()).replace(`"slug":"${who.tenant}"`, '"slug":"emaar"') }); });
  }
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
/** Closes and opens the control panel, which then reads everything again. */
export async function reopen(page) {
  await page.click('.gh-brand'); await page.locator('.cp').waitFor({ state: 'detached' });
  await Promise.all([page.waitForResponse((r) => r.url().endsWith('/api/v1/tents/brief')), page.click('.gh-brand')]);
  await page.waitForLoadState('networkidle');
}
/** Opens the control panel at the form for a new record. */
export async function newRecord(page, button) {
  await page.click('.gh-brand');
  await page.locator('.cp').getByRole('button', { name: button, exact: true }).click();
}
/** Metres east and south of the fixed point of a sector in degrees, as in src/screens/place/geo.ts. */
export const degrees = (sector, x, z) => { const f = sector === 'Arafat' ? [21.356, 39.9845, 110734.65, 103655.69] : [21.418, 39.8915, 110748.2, 103630.28]; return [f[0] - z / f[2], f[1] + x / f[3]].map((v) => v.toFixed(7)).join(', '); };
/** Four corners of a rectangle, one on each line. */
export const corners = (sector, x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => degrees(sector, x, z)).join('\n');
export const editor = (page) => page.locator('.pl-window .pl');
/** The place on the screen of a point of the map: what the pointer reads there is compared, and corrected twice. */
export async function clickMap(page, sector, x, z) {
  const want = degrees(sector, x, z).split(', ').map(Number), box = await page.locator('.pl-map canvas').boundingBox(), at = async (p) => { await page.mouse.move(...p); return (await page.locator('.pl-read span').textContent()).split(', ').map(Number); };
  let p = [box.x + box.width * .7, box.y + box.height * .5]; const a = await at(p), b = await at([p[0] + 100, p[1] + 100]), k = [100 / (b[1] - a[1]), 100 / (b[0] - a[0])];
  p = [p[0] + (want[1] - a[1]) * k[0], p[1] + (want[0] - a[0]) * k[1]]; await page.mouse.move(...p); await page.mouse.click(...p);
}
/** Fills in the editor for a new region, which has to be open, and stores it. */
export async function addRegion(page, { sector, name, code, at }) {
  const e = editor(page); await e.getByRole('button', { name: sector, exact: true }).click(); await e.getByLabel('Name', { exact: true }).fill(name); await e.getByLabel('Country code').fill(code); await e.getByLabel('Centre').fill(at);
  await e.getByRole('button', { name: 'Add region' }).click();
}
/** The same for a new camp: its boundary, and the gate on the first side. */
export async function addCamp(page, { sector, region, name, ring, tents = 0 }) {
  const e = editor(page); if (sector) await e.getByRole('button', { name: sector, exact: true }).click(); if (region) await e.getByLabel('Region', { exact: true }).selectOption({ label: region }); await e.getByLabel('Camp number').fill(name); await e.getByRole('button', { name: 'Next: boundary' }).click();
  await e.getByLabel('Coordinates, one corner').fill(ring); await e.getByRole('button', { name: 'Add these corners' }).click(); await e.getByRole('button', { name: 'Set on the map' }).click();
  const c = await e.locator('.pl-map canvas').boundingBox(); await page.mouse.click(c.x + c.width * .66, c.y + 40);
  await e.getByRole('button', { name: 'Next: tents' }).click(); if (!tents) { while (await e.locator('.pl-big b').textContent() !== '0') await e.getByRole('button', { name: 'Less' }).first().click(); await e.getByRole('button', { name: 'Save camp without tents' }).click(); } else await e.getByRole('button', { name: /^Save camp and/ }).click();
}
/** After new tents the editor opens, so that they get their place. This leaves it. */
export async function leaveEditor(page) {
  const e = editor(page), leave = e.getByRole('button', { name: 'Leave', exact: true }); await e.getByRole('button', { name: 'Tents', exact: true }).waitFor(); await e.getByRole('button', { name: 'Close', exact: true }).click();
  await page.waitForTimeout(100); if (await leave.count()) await leave.click(); await e.waitFor({ state: 'detached' });
}
