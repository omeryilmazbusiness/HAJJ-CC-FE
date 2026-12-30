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

test('the GPM may do so for every role', async () => {
  const at = { ...gpm }, region = (await call(api, 'POST', '/api/v1/regions', { token: at.token, tenant: at.tenant, body: { sector_id: c.arafat, code: 'EGY', name: 'Egypt', country_code: 'EG' } })).body, season_id = (await get(gpm, 'seasons')).items[0].id;
  const camp = (await call(api, 'POST', '/api/v1/camps', { token: at.token, tenant: at.tenant, body: { region_id: region.id, season_id, number: 1, name: 'One' } })).body;
  const tent = (await call(api, 'POST', '/api/v1/tents', { token: at.token, tenant: at.tenant, body: { camp_id: camp.id, number: 1, name: '001', audience: 'private', category: 'pilgrim_accommodation', service_class: 'standard', quality_grade: 'B', status: 'planned', max_capacity: 10, dimensions: { width_m: 20, length_m: 10 } } })).body;
  for (const [role, place] of [['Sector GM', c.arafat], ['Region Supervisor', region.id], ['Camp Manager', camp.id], ['Amir', tent.id]]) {
    const who = await c.person(`Photo ${role}`, `${role.replace(' ', '.').toLowerCase()}@photos.example.com`, c.role(role), place), sent = await put(gpm, `users/${who.id}/photo`, face);
    assert.equal(sent.status, 200, `${role} ${JSON.stringify(sent.body)}`); assert.ok((await get(who, 'me')).photo_url, role);
  }
});

test('a new person and a new contractor get their picture right away', async () => {
  const panel = page.locator('.cp'), fill = async (o) => { for (const [k, v] of Object.entries(o)) await panel.getByLabel(k, { exact: true }).fill(v); };
  await page.click('.gh-brand'); await button('New user').click(); await fill({ 'Full name': 'Salem Haddad', Phone: '+966 50 555 0711' }); await panel.getByRole('button', { name: 'Sector GM' }).click(); await button('Mina').click();
  await panel.locator('.cp-photo input[type=file]').setInputFiles(path('face.jpg')); await page.waitForFunction(() => document.querySelector('.cp-photo img')?.src.startsWith('blob:'));
  await panel.locator('button[type=submit]').click(); await panel.locator('.cp-pass').waitFor(); assert.match(await sql(`SELECT photo_key FROM users WHERE full_name = 'Salem Haddad'`), /photo/); assert.equal(await page.getByRole('alert').count(), 0);
  await button('Done').click(); await shown('.cp-row .cp-ini'); await button('Back').click();

  // The storage fails once: the contractor is there all the same, and the panel says what is missing.
  await button('New contractor').click(); await fill({ Company: 'Green Peak', Contact: 'Huda Salem', Phone: '0125550177' }); await panel.getByRole('group', { name: 'Group' }).getByRole('button', { name: 'Structures' }).click();
  await panel.locator('.cp-photo input[type=file]').setInputFiles(path('logo.png')); await page.waitForFunction(() => document.querySelector('.cp-photo img')?.src.startsWith('blob:')); await shot('logo-new');
  await page.route('**/logo', (r) => r.abort(), { times: 1 }); await panel.locator('button[type=submit]').click(); await page.locator('.cp-toast', { hasText: 'the logo is not saved' }).waitFor();
  const { id } = JSON.parse(await sql(`SELECT row_to_json(x) FROM (SELECT id, logo_key FROM contractors WHERE name = 'Green Peak') x`));
  await panel.locator('.cp-row', { hasText: 'Green Peak' }).click(); await panel.locator('.cp-photo input[type=file]').setInputFiles(path('logo.png')); await shown('.cp-photo'); await shot('logo-form');
  assert.match(await sql(`SELECT logo_key FROM contractors WHERE id = '${id}'`), new RegExp(`/contractors/${id}/logo/`));
  // Saving the form afterwards leaves the logo as it is.
  await fill({ Work: 'Cooling' }); await panel.locator('button[type=submit]').click(); await page.locator('.cp-toast', { hasText: 'Green Peak saved' }).waitFor(); await shown('.cp-row .cp-logo'); await page.click('.gh-brand'); await panel.waitFor({ state: 'detached' });

  await page.locator('.gh-nav').getByRole('link', { name: 'Contractors' }).click(); await shown('.cav'); await shot('logo-contractor');
  assert.equal(await sql(`SELECT string_agg(action, ' ' ORDER BY occurred_at) FROM audit_log WHERE entity_id = '${id}' AND action LIKE '%logo%'`), 'contractor.logo_changed');
});

test('a logo of any kind is taken, and removed again', async () => {
  const panel = page.locator('.cp'), input = panel.locator('.cp-photo input[type=file]'), key = () => sql(`SELECT logo_key FROM contractors WHERE name = 'Green Peak'`); await page.click('.gh-brand'); await panel.locator('.cp-open', { hasText: 'Contractors' }).click(); await panel.locator('.cp-row', { hasText: 'Green Peak' }).click();
  const before = await key(); await input.setInputFiles({ name: 'mark.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><path fill="#fff" d="M12 2 22 22H2z"/></svg>') });
  await page.waitForFunction((was) => { const s = document.querySelector('.cp-photo img')?.src; return s && !s.includes(was); }, before.split('/').at(-1)); await shown('.cp-photo'); await shot('logo-svg');
  await input.setInputFiles({ name: 'empty.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"/>') }); await page.getByRole('alert').filter({ hasText: 'cannot be used' }).waitFor();
  const link = (await get(gpm, 'contractors')).items[0].logo_url; await button('Remove logo').click(); await button('Add logo').waitFor(); assert.equal(await key(), ''); assert.equal((await fetch(link)).status, 404); await page.click('.gh-brand');
  const no = await fetch(`${api}/api/v1/contractors/${(await get(gpm, 'contractors')).items[0].id}/logo`, { method: 'PUT', body: face, headers: { 'X-Tenant': c.junior.tenant, Authorization: `Bearer ${c.junior.token}` } }); assert.equal(no.status, 403);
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
