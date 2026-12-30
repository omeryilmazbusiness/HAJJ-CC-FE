/** The profile photo: one's own in the settings, that of others in the control panel, and what the backend makes of a picture. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { stack } from '../given.mjs';
import { call, company } from '../people.mjs';
import { openAs } from '../screen.mjs';

const { api, web, sql } = stack, path = (name) => fileURLToPath(new URL(`../files/${name}`, import.meta.url));
const get = async (who, what) => (await call(api, 'GET', `/api/v1/${what}`, { token: who.token, tenant: who.tenant })).body;
const put = async (who, what, body) => { const r = await fetch(`${api}/api/v1/${what}`, { method: 'PUT', body, headers: { 'X-Tenant': who.tenant, Authorization: `Bearer ${who.token}`, 'Content-Type': 'image/jpeg' } }); return { status: r.status, body: await r.json() }; };
const keyOf = (id) => sql(`SELECT photo_key FROM users WHERE id = '${id}'`), logged = (id) => sql(`SELECT string_agg(action, ' ' ORDER BY occurred_at) FROM audit_log WHERE entity_id = '${id}' AND action LIKE 'user.photo%'`);
let c, gpm, ui, page, face;
before(async () => { c = await company(stack, 'photos'); ({ gpm } = c); face = await readFile(path('face.jpg')); ui = await openAs(web, gpm); page = ui.page; });
after(() => ui?.close());
const header = () => page.locator('header.gph'), settings = () => header().getByRole('button', { name: 'Settings', exact: true }).click(), button = (name) => page.locator('.cp').getByRole('button', { name, exact: true });
const shown = (where) => page.waitForFunction((s) => { const i = document.querySelector(s); return i?.complete && i.naturalWidth === 512 && i.naturalHeight === 512; }, `${where} img`);
const shot = async (name) => { if (process.env.SHOTS) { await page.waitForTimeout(500); await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); } };

test('the own photo is kept in the account and seen in the header', async () => {
  await page.locator('.gh-av', { hasText: 'GP' }).waitFor(); await settings(); await page.locator('.cp-set .st-row.me').click();
  await page.locator('.cp-set input[type=file]').setInputFiles({ name: 'notes.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('no picture') });
  await page.getByRole('alert').filter({ hasText: 'cannot be opened' }).waitFor(); assert.equal(await keyOf(gpm.id), '');
  await page.locator('.cp-set input[type=file]').setInputFiles(path('face.jpg')); await shown('.st-who'); await shown('.gh-av'); await shot('photo-settings');
  assert.match(await keyOf(gpm.id), new RegExp(`/users/${gpm.id}/photo/`)); assert.equal(await page.getByRole('alert').count(), 0);
  assert.ok(!JSON.stringify(await page.evaluate(() => ({ ...localStorage }))).includes('data:image'), 'the browser keeps no copy');
  await page.reload(); await shown('.gh-av');
});

test('an address that no longer works is asked for anew', async () => {
  const good = (await get(gpm, 'me')).photo_url; let asked = 0;
  await page.route('**/api/v1/me', async (r) => {
    const response = await r.fetch({ headers: { ...r.request().headers(), 'x-tenant': gpm.tenant } }), body = await response.json();
    await r.fulfill({ response, json: { ...body, tenant: { ...body.tenant, slug: 'emaar' }, photo_url: asked++ ? good : good.replace('.jpg', '-old.jpg') } });
  });
  await page.reload(); await shown('.gh-av'); assert.ok(asked >= 2);
});

test('a photo can be changed and removed', async () => {
  const old = await keyOf(gpm.id), link = (await get(gpm, 'me')).photo_url; assert.equal((await fetch(link)).status, 200);
  await settings(); await page.locator('.cp-set .st-row.me').click();
  await page.locator('.cp-set input[type=file]').setInputFiles(path('before.webp')); await page.waitForFunction((was) => document.querySelector('.st-who img')?.src.split('?')[0] !== was, link.split('?')[0]);
  assert.notEqual(await keyOf(gpm.id), old); assert.equal((await fetch(link)).status, 404, 'the photo before it is deleted');
  await button('Remove photo').click(); await button('Add photo').waitFor(); await page.locator('.gh-av', { hasText: 'GP' }).waitFor();
  assert.equal(await keyOf(gpm.id), ''); assert.equal(await logged(gpm.id), 'user.photo_changed user.photo_changed user.photo_removed');
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
});

test('the GPM gives somebody a photo, and it is there wherever people are listed', async () => {
  const { id } = c.junior; await page.click('.gh-brand'); await page.locator('.cp .cp-open', { hasText: 'Users' }).click(); await page.locator('.cp-row', { hasText: 'Check Sector GM' }).click();
  await page.locator('.cp-photo input[type=file]').setInputFiles(path('face.jpg')); await shown('.cp-photo'); await shot('photo-form');
  await button('Back').click(); await shown('.cp-list .cp-ini'); await shot('photo-list'); await page.click('.gh-brand');
  await page.locator('.psb', { hasText: 'Check Sector GM' }).click(); await shown('.psa .psf'); await shot('photo-tasks');
  assert.equal(await logged(id), 'user.photo_changed'); assert.ok((await get(c.junior, 'me')).photo_url);
});

test('the backend makes its own picture of what is sent', async () => {
  const sent = await put(c.junior, 'me/photo', face); assert.equal(sent.status, 200); assert.ok(face.includes('SECRET PLACE'));
  const photo = Buffer.from(await (await fetch(sent.body.photo_url)).arrayBuffer()); assert.ok(!photo.includes('SECRET') && !photo.includes('Exif'));
  // Turned upright, the white head cloth is above the dark coat.
  const [top, bottom, size] = await page.evaluate(async (b64) => {
    const img = new Image(); img.src = `data:image/jpeg;base64,${b64}`; await img.decode(); const cv = document.createElement('canvas'), cx = cv.getContext('2d'); cv.width = cv.height = 512; cx.drawImage(img, 0, 0);
    return [[...cx.getImageData(256, 95, 1, 1).data], [...cx.getImageData(5, 480, 1, 1).data], img.naturalWidth];
  }, photo.toString('base64'));
  assert.equal(size, 512); assert.ok(top[0] > 220, `top ${top}`); assert.ok(bottom[0] < 80, `bottom ${bottom}`);
  for (const [body, status, code] of [[Buffer.from('<svg/>'), 400, 'photo_invalid'], [Buffer.alloc(0), 400, 'photo_invalid'], [Buffer.alloc(8 * 1024 * 1024 + 1), 413, 'body_too_large']]) { const r = await put(gpm, 'me/photo', body); assert.deepEqual([r.status, r.body.code], [status, code]); }
  // Somebody below may not touch the photo of somebody above.
  const no = await put(c.junior, `users/${gpm.id}/photo`, face); assert.deepEqual([no.status, no.body.code], [404, 'user_not_found']);
  assert.deepEqual(ui.errors, []);
});
