/** Read, the page behind a QR sticker: what was scanned, the ready issues of the GPM, and a report that reaches the camp manager, with one tap or with a photo and a video. On a phone, without a sign-in. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { stack } from '../given.mjs';
import { call } from '../people.mjs';
import { loadReady } from '../ready.mjs';
import { openAs } from '../screen.mjs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const { api, web, sql, more, other } = stack, { gpm } = more;
const send = (method, path, body, who = gpm) => call(api, method, `/api/v1/${path}`, { token: who.token, tenant: who.tenant, body });
const ask = async (...args) => { const r = await send(...args); assert.ok(r.status < 300, `${args[1]} ${JSON.stringify(r.body)}`); return r.body; };
const issues = async (where) => JSON.parse(await sql(`SELECT coalesce(json_agg(q ORDER BY created_at), '[]') FROM qms_issues q WHERE place_code LIKE 'ARF-JOR-%' AND ${where}`));
const audit = (id) => sql(`SELECT string_agg(action, ' ' ORDER BY occurred_at) FROM audit_log WHERE entity_id = '${id}'`);
const until = async (what, look) => { for (const end = Date.now() + 15_000; Date.now() < end;) { const x = await look(); if (x) return x; await new Promise((r) => setTimeout(r, 250)); } assert.fail(what); };
/** The last part of the link in the QR. */
const token = (label) => label.payload_url.split('/q/')[1];
let browser, page, errors, stickers, manager, tent;
before(async () => {
  const sector = (await ask('GET', 'sectors')).items.find((s) => s.code === 'ARF').id, season_id = (await ask('GET', 'seasons')).items[0].id;
  const region = await ask('POST', 'regions', { sector_id: sector, code: 'JOR', name: 'Jordan', country_code: 'JO' }), camp = await ask('POST', 'camps', { region_id: region.id, season_id, number: 421, name: '4/21' });
  tent = await ask('POST', 'tents', { camp_id: camp.id, number: 7, name: '007', audience: 'private', category: 'pilgrim_accommodation', service_class: 'standard', quality_grade: 'B', status: 'planned' });
  const role_id = (await ask('GET', 'roles')).items.find((r) => r.name === 'Camp Manager').id;
  manager = (await ask('POST', 'users', { full_name: 'Omar Saleh', phone: '+962790000222', assignments: [{ role_id, scope_id: camp.id }] })).user;
  const thing = async (kind, local_code, name) => (await ask('POST', `tents/${tent.id}/assets`, { kind, local_code, name })).label;
  stickers = {
    ac: token(await thing('ac_unit', 'AC-01', 'Air conditioner')), fan: token(await thing('fan', 'FAN-02', 'Fan')), shower: token(await thing('restroom_fixture', 'SHW-01', 'Shower')),
    tent: token((await ask('POST', `tents/${tent.id}/qr/ensure`)).items.find((l) => l.purpose === 'tent_entry')),
    ...Object.fromEntries(await Promise.all([['camp', camp.id], ['region', region.id], ['sector', sector]].map(async ([k, subject_id]) => [k, token(await ask('POST', 'qr/labels', { purpose: `${k}_ops`, subject_id }))]))),
  };
  const first = await loadReady(api, gpm, true, ['ac_unit', 'shower']), again = await loadReady(api, gpm, true, ['ac_unit', 'shower']);
  assert.deepEqual([first, again], [{ added: 10, kept: 0 }, { added: 0, kept: 2 }]);
  browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const { defaultBrowserType: _, ...phone } = devices['Pixel 7'];
  page = await browser.newPage({ ...phone, reducedMotion: 'reduce', permissions: ['camera'] }); errors = [];
  page.setDefaultTimeout(6000); page.on('pageerror', (e) => errors.push(String(e)));
});
after(() => browser?.close());

const shot = async (name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };
const scan = (sticker) => page.goto(`${web}/q/${sticker}`), tap = (name) => page.getByRole('button', { name, exact: true }).click(), title = (name) => page.getByRole('heading', { name, exact: true }).waitFor();

test('one tap tells the camp manager what is wrong with which thing', async () => {
  await scan(stickers.ac); await title('مكيف الهواء');
  assert.equal((await page.locator('.sq-item p').textContent()).replace(/\s+/g, ' ').trim(), 'مخيم ٤/٢١خيمة ٠٠٧');
  await tap('English'); await title('Air conditioner');
  assert.deepEqual(await page.locator('.sq-tiles b').allTextContents(), ['Not cooling', 'Does not turn on', 'Dripping water', 'Loud noise', 'Bad smell', 'Smoke or sparks', 'Something else']);
  await shot('thing'); await tap('Not cooling'); await title('Sent'); await shot('sent');
  const [x, ...rest] = await issues(`title = 'Not cooling'`);
  assert.deepEqual([x.title_ar, x.item, x.severity, x.status, x.source, x.place_code, x.tent_id, rest.length], ['لا يبرد', 'ac_unit', 'high', 'open', 'qr_public', 'ARF-JOR-C421-T007/AC-01', tent.id, 0]);
  assert.equal(await sql(`SELECT string_agg(user_id::text, ' ') FROM qms_issue_recipients WHERE issue_id = '${x.id}'`), manager.id);
  assert.equal(await audit(x.id), 'qms_issue.created');
  const seen = await ask('GET', `qms/issues/${x.id}`);
  assert.deepEqual([seen.title_ar, seen.item, seen.asset_id === x.asset_id, seen.attachments.length], ['لا يبرد', 'ac_unit', true, 0]);
  assert.equal((await send('GET', `qms/issues/${x.id}`, undefined, other.gpm)).status, 404);
  await tap('New'); assert.ok(await page.getByRole('button', { name: 'Sent', exact: true }).isDisabled());
});

test('a report by mistake is taken back', async () => {
  await scan(stickers.ac);
  await tap('Loud noise'); await title('Sent');
  const [{ id }] = await issues(`title = 'Loud noise'`);
  await tap('Undo'); await title('Air conditioner');
  assert.deepEqual([(await issues(`id = '${id}'`)).length, await audit(id)], [0, 'qms_issue.created qms_issue.withdrawn']);
  // Not when somebody has already started on it.
  await tap('Loud noise'); await title('Sent');
  const [next] = await issues(`title = 'Loud noise'`);
  await ask('POST', `qms/issues/${next.id}/acknowledge`);
  await tap('Undo'); await page.getByText('Work on it has started').waitFor();
  assert.equal((await issues(`id = '${next.id}'`)).length, 1);
});

test('after a lost answer the second try keeps it once', async () => {
  await scan(stickers.ac);
  await page.route('**/issues', async (r) => { await r.fetch(); await r.abort(); }, { times: 1 });
  await tap('Bad smell'); await title('Not sent'); await page.getByText('No connection').waitFor();
  await tap('Try again'); await title('Sent');
  assert.equal((await issues(`title = 'Bad smell'`)).length, 1);
});

test('another problem goes with a photo, a video and a few words', async () => {
  await scan(stickers.ac);
  await tap('Something else'); await tap('Take photo'); await page.locator('.sq-last img').waitFor();
  await tap('Video'); await tap('Record video'); await page.waitForTimeout(1200); await tap('Stop'); await page.locator('.sq-last video').waitFor(); await shot('camera');
  await page.getByRole('button', { name: 'Look over and describe' }).click(); await tap('Leaking'); await tap('Write'); await page.locator('textarea').fill('Under the left side');
  // What was taken stays until it has arrived.
  await page.route('**/upload-intent', (r) => r.abort(), { times: 1 });
  await tap('Send'); await title('Not sent'); await shot('failed'); await tap('Try again'); await title('Sent'); await page.getByText('It goes to the camp manager.').waitFor();
  const [x] = await issues(`description <> ''`);
  assert.deepEqual([x.title, x.description, x.item, x.severity], ['Report · ARF-JOR-C421-T007/AC-01', 'Leaking. Under the left side', 'ac_unit', 'normal']);
  await until('the photo and the video are checked', async () => (await issues(`id = '${x.id}' AND status = 'open'`)).length);
  const { attachments } = await ask('GET', `qms/issues/${x.id}`), kept = [];
  for (const a of attachments) { const r = await fetch((await ask('POST', 'media/downloads', { object_key: a.object_key })).url); kept.push([a.content_type.replace(/webm|mp4/, 'any'), a.object_key.split('/')[3], (await r.arrayBuffer()).byteLength > 1000]); }
  assert.deepEqual(kept.sort(), [['image/jpeg', 'photos', true], ['video/any', 'videos', true]]);
});

test('the sticker of a tent asks which thing it is', async () => {
  await scan(stickers.tent); await title('Tent 007'); await shot('tent');
  assert.deepEqual((await page.locator('.sq-tiles b').allTextContents()).sort(), ['Air conditioner', 'Fan', 'Shower', 'Something else']);
  await page.getByRole('link', { name: 'Shower' }).click(); await title('Shower'); await tap('Clogged'); await title('Sent');
  const [x] = await issues(`title = 'Clogged'`);
  assert.deepEqual([x.item, x.asset_id, x.place_code], ['shower', null, 'ARF-JOR-C421-T007']);
  // No ready issues yet: only the camera.
  await scan(`${stickers.tent}/fan`); await title('Fan'); await title('Show the problem'); assert.equal(await page.locator('.sq-tiles button').count(), 1);
});

test('a new ready issue of the GPM is there at the next scan', async () => {
  const ui = await openAs(web, gpm);
  try {
    await ui.page.locator('.gh-nav').getByRole('link', { name: 'QMS' }).click(); await ui.page.getByText('Ready issues', { exact: true }).click();
    await ui.page.locator('.qrk').getByRole('button', { name: 'Fan' }).click(); await ui.page.getByRole('button', { name: 'Add issue' }).click();
    await ui.page.locator('.qre').getByLabel('Name', { exact: true }).fill('Turns slowly'); await ui.page.locator('.qre').getByRole('button', { name: 'Save' }).click();
    await ui.page.locator('.qrg').getByRole('button', { name: 'Turns slowly' }).waitFor();
    assert.deepEqual(ui.errors, []);
  } finally { await ui.close(); }
  await scan(stickers.fan); await tap('Turns slowly'); await title('Sent');
});

test('the stickers of places, and those that are not in use', async () => {
  for (const [sticker, name] of [['camp', 'Camp 4/21'], ['region', 'ARF-JOR'], ['sector', 'This code is not in use']]) { await scan(stickers[sticker]); await title(name); await shot(sticker); }
  await scan('nobody-has-this-token-anywhere'); await title('This code is not in use');
  await scan(`${stickers.ac}/fan`); await title('This code is not in use');
  await page.route(`**/q/${stickers.fan}/ready-issues`, (r) => r.abort(), { times: 1 });
  await scan(stickers.fan); await title('No connection'); await tap('Try again'); await title('Fan');
  await sql(`UPDATE qr_labels SET revoked_at = now() WHERE token = '${stickers.shower}'`);
  await scan(stickers.shower); await title('This code is not in use');
});

test('the backend itself refuses what is wrong or not allowed', async () => {
  const at = (path, method = 'POST', body = {}, sticker = stickers.ac) => call(api, method, `/q/${sticker}/${path}`, { body }), session = async () => (await at('session', 'POST', { turnstile_token: '' })).body.session_token;
  const [ready] = (await ask('GET', 'qms/ready-issues?item=ac_unit')).items, foreign = '00000000-0000-7000-8000-000000000000', used = await session(), good = { ready_issue_id: ready.id };
  const made = await at('issues', 'POST', { session_token: used, ...good });
  assert.equal(made.status, 201);
  for (const [why, body, status, code] of [
    ['no session', good, 401, 'qms_session_required'], ['a used session', { ...good, session_token: used }, 401, 'qms_session_invalid'],
    ['no photo', { description: 'x', session_token: await session() }, 400, 'qms_issue_photo_required'], ['an unknown ready issue', { ready_issue_id: foreign, session_token: await session() }, 404, 'qms_ready_issue_not_found'],
    ['an unknown thing', { item: 'pillow', photos: [], session_token: await session() }, 400, 'qms_issue_invalid'], ['the same report again', { ...good, id: made.body.id, session_token: await session() }, 409, 'qms_issue_exists'],
  ]) { const r = await at('issues', 'POST', body); assert.deepEqual([r.status, r.body.code], [status, code], why); }
  assert.equal((await at(`issues/${made.body.id}`, 'DELETE', undefined, stickers.fan)).body.code, 'qms_issue_not_found', 'with another sticker');
  assert.equal((await at('upload-intent', 'POST', { content_type: 'application/zip' })).status, 401);
});

test('the page had no errors', () => assert.deepEqual(errors, []));
