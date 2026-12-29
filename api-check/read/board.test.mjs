/** Read, the QMS board: an issue goes from the camp to the GPM and back, with its pictures and its log, and is on the maps meanwhile. The company is made here, so that nobody else puts issues on the board. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, afterEach, before, test } from 'node:test';
import { stack } from '../given.mjs';
import { call, company } from '../people.mjs';
import { openAs } from '../screen.mjs';

const { api, web, sql, main } = stack, file = (name) => readFileSync(join(import.meta.dirname, '../files', name));
const send = (who, method, path, body) => call(api, method, `/api/v1/${path}`, { token: who.token, tenant: who.tenant, body });
const ask = async (...args) => { const r = await send(...args); assert.ok(r.status < 300, `${args[2]} ${r.status} ${JSON.stringify(r.body)}`); return r.body; };
const upload = async (who, purpose, name, content_type) => {
  const to = await ask(who, 'POST', 'media/uploads', { purpose, content_type });
  assert.equal((await fetch(to.upload_url, { method: 'PUT', headers: to.headers, body: file(name) })).status, 200);
  return { object_key: to.object_key, content_type };
};
let gpm, gm, manager, supervisor, tent, ui;
const report = async (title, severity, description = '') => ask(manager, 'POST', 'qms/issues', { title, severity, description, scope_kind: 'tent', scope_id: tent.id, photos: [await upload(manager, 'photo', 'before.webp', 'image/webp')] });
const issue = (id) => ask(gpm, 'GET', `qms/issues/${id}`);
before(async () => {
  const c = await company(stack, 'board'); ({ gpm, junior: gm } = c);
  const region = await ask(gpm, 'POST', 'regions', { sector_id: c.arafat, code: 'EGY', name: 'Egypt', country_code: 'EG' }), season_id = (await ask(gpm, 'GET', 'seasons')).items[0].id;
  const camp = await ask(gpm, 'POST', 'camps', { region_id: region.id, season_id, number: 1162, name: '11/62' });
  tent = await ask(gpm, 'POST', 'tents', { camp_id: camp.id, number: 18, name: '018', audience: 'private', category: 'pilgrim_accommodation', service_class: 'standard', quality_grade: 'B', status: 'planned' });
  [manager, supervisor] = await Promise.all([c.person('Omar Saleh', 'omar@board.example.com', c.role('Camp Manager'), camp.id), c.person('Huda Nasser', 'huda@board.example.com', c.role('Region Supervisor'), region.id)]);
  ui = await openAs(web, gpm);
  await ui.page.locator('.gh-nav').getByRole('link', { name: 'QMS' }).click();
});
after(() => ui?.close());
if (process.env.SHOTS) afterEach(async (t) => { await ui.page.screenshot({ path: `${process.env.SHOTS}/end-${t.name.slice(0, 20).replaceAll(' ', '-')}.png` }); });
/** The board asks again when the page comes back to the front. */
const look = () => ui.page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
const section = (name) => ui.page.getByRole('region', { name, exact: true }), button = (name) => ui.page.getByRole('button', { name, exact: true });
const shot = async (name) => { if (process.env.SHOTS) await ui.page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };
let smoke;

test('nothing is there until somebody sends work in', async () => {
  smoke = await report('Cooling unit smoking', 'critical', 'Smoke and sparks. The power is off.');
  assert.deepEqual([smoke.number, smoke.camp_name, smoke.tent_number, smoke.country_code, smoke.log], [1, '11/62', 18, 'EG', []]);
  await section('In review').getByText('Nothing is waiting for your review').waitFor(); await section('Blocked').getByText('No blocked issues').waitFor();
  const proof = [await upload(manager, 'photo', 'after.webp', 'image/webp'), await upload(manager, 'video', 'work.webm', 'video/webm')];
  for (const [photos, code] of [[[], 'qms_issue_photo_required'], [[proof[1]], 'qms_issue_photo_required'], [[{ object_key: `${proof[0].object_key}x`, content_type: 'image/webp' }], 'media_object_missing']]) {
    const r = await send(manager, 'POST', `qms/issues/${smoke.id}/submit`, { note: 'Done', photos }); assert.deepEqual([r.status >= 400, r.body.code], [true, code]);
  }
  await ask(manager, 'POST', `qms/issues/${smoke.id}/submit`, { note: 'Compressor replaced.', photos: proof });
  await look(); await section('In review').getByRole('button', { name: /Cooling unit smoking/ }).waitFor();
  assert.match(await section('In review').getByRole('button').textContent(), /Camp 11\/62 · Tent 018/); await shot('board');
});

test('the GPM sees the pictures and sends it back, with an explanation only', async () => {
  const { page } = ui;
  await section('In review').getByRole('button').click(); await page.getByRole('heading', { name: 'Cooling unit smoking' }).waitFor();
  assert.deepEqual(await page.locator('.qpp figcaption').allTextContents(), ['BeforeSmoke and sparks. The power is off.', 'AfterCompressor replaced.']);
  await page.waitForFunction(() => [...document.querySelectorAll('.qpp img')].every((x) => x.naturalWidth > 0)); await shot('detail');
  await button('Video').click(); await page.waitForFunction(() => document.querySelector('.qvd video')?.readyState > 0);
  await button('Send back').click(); await page.getByText('Write an explanation to send this back').waitFor();
  await page.locator('#qms-note').fill('The smoke mark is still there.');
  await page.route('**/return', (r) => r.abort(), { times: 1 });
  await button('Send back').click(); await page.getByText('No connection to the server').waitFor();
  await button('Send back').click(); await page.getByText('QMS-0001 sent back').waitFor();
  assert.equal(await section('In review').getByRole('button').count(), 0);
  const now = await issue(smoke.id);
  assert.deepEqual([now.status, now.log.map((e) => [e.action, e.by_name, e.by_role, e.round, e.note])], ['in_progress', [['submitted', 'Omar Saleh', 'manager', 1, 'Compressor replaced.'], ['returned', 'Check GPM', 'gpm', 1, 'The smoke mark is still there.']]]);
  assert.equal(await sql(`SELECT string_agg(action, ' ' ORDER BY occurred_at) FROM audit_log WHERE entity_id = '${smoke.id}'`), 'qms_issue.created qms_issue.submitted qms_issue.returned');
});

test('the second submission is completed, and the log tells the whole way', async () => {
  const { page } = ui;
  await ask(manager, 'POST', `qms/issues/${smoke.id}/submit`, { note: 'Cleaned.', photos: [await upload(manager, 'photo', 'after.webp', 'image/webp')] });
  await look(); const card = section('In review').getByRole('button', { name: /Cooling unit smoking/ }); await card.waitFor(); assert.match(await card.textContent(), /Submission #2/);
  await card.click(); await button('Completed').click(); await page.getByText('QMS-0001 completed').waitFor();
  assert.equal((await issue(smoke.id)).status, 'closed');
  await button('Log').click();
  assert.deepEqual((await page.locator('.qlg li').evaluateAll((all) => all.map((x) => x.querySelector('.qst').textContent + x.querySelector('.qlb').textContent))).reverse(),
    ['ReportedField team', 'Sent for reviewOmar Saleh', 'Sent backCheck GPM', 'Sent for reviewOmar Saleh', 'CompletedCheck GPM']);
  await shot('log'); await button('Board').click();
});

test('what cannot be solved goes up level by level and comes back with a solution', async () => {
  const { page } = ui, x = await report('Emergency exit blocked', 'high'), at = `qms/issues/${x.id}`, block = async (who, note) => (await ask(who, 'POST', `${at}/block`, { note })).held_by;
  assert.equal((await send(gm, 'POST', `${at}/block`, { note: '' })).body.code, 'qms_review_invalid');
  assert.equal(await block(manager, 'No storage area for the crates.'), 'region_supervisor');
  assert.equal((await send(manager, 'POST', `${at}/block`, { note: 'Again' })).body.code, 'qms_step_not_allowed');
  assert.equal(await block(supervisor, 'None in the region.'), 'sector_gm');
  await look(); await page.waitForTimeout(300); assert.equal(await section('Blocked').getByRole('button').count(), 0, 'it is not with the GPM yet');
  assert.equal(await block(gm, 'None in the sector.'), 'gpm');
  assert.equal(await sql(`SELECT string_agg(kind, ' ' ORDER BY kind) FROM qms_issue_recipients WHERE issue_id = '${x.id}'`), 'gpm manager region_supervisor sector_gm');
  await look(); await section('Blocked').getByRole('button', { name: /None in the sector/ }).click();
  await page.locator('.qpt .on').waitFor(); assert.deepEqual(await page.locator('.qpt b').allTextContents(), ['Camp Manager', 'Supervisor', 'General Manager', 'GPM']); await shot('blocked');
  await page.getByLabel('Solution').fill('Use the storage of camp 12/88.'); await button('Send to the camp manager').click(); await page.getByText('QMS-0002 sent back').waitFor();
  const now = await issue(x.id); assert.deepEqual([now.status, now.held_by, now.log.length], ['in_progress', '', 4]);
});

test('somebody else was faster', async () => {
  const { page } = ui, x = await report('Torn tent flap', 'normal');
  await ask(manager, 'POST', `qms/issues/${x.id}/submit`, { photos: [await upload(manager, 'photo', 'after.webp', 'image/webp')] });
  await look(); await section('In review').getByRole('button', { name: /Torn tent flap/ }).click();
  await ask(gpm, 'POST', `qms/issues/${x.id}/approve`, {});
  await button('Completed').click(); await page.getByText('Somebody else was faster').or(page.locator('.qtg').getByText('Completed')).first().waitFor();
  await page.locator('.qtg').getByText('Completed').waitFor(); assert.equal(await page.locator('.qdc').count(), 0);
  await button('QMS Issue Board').click();
});

test('the maps show the open ones on their tent', async () => {
  const { page } = ui; await report('No water', 'critical');
  await page.locator('.gh-nav').getByRole('link', { name: 'Tents' }).click();
  await page.locator('aside.right').getByRole('button', { name: /No water/ }).waitFor({ timeout: 20_000 });
  assert.equal(await page.locator('aside.right .con').count(), 1);
  await page.locator('.ctry').getByLabel('2 QMS issues').waitFor(); await shot('tents');
});

test('the backend itself refuses, and lists everything page by page', async () => {
  const x = await report('Flickering light', 'normal'), at = `qms/issues/${x.id}`;
  await ask(manager, 'POST', `${at}/submit`, { photos: [await upload(manager, 'photo', 'after.webp', 'image/webp')] });
  for (const [who, step, body, status, code] of [
    [manager, 'approve', {}, 403, 'qms_step_not_allowed'], [supervisor, 'return', { note: 'No' }, 403, 'qms_step_not_allowed'], [gpm, 'return', { note: ' ' }, 400, 'qms_review_invalid'],
    [gpm, 'block', { note: 'No' }, 409, 'qms_issue_transition_invalid'], [main.gpm, 'approve', {}, 404, 'qms_issue_not_found'], [{ tenant: 'board' }, 'approve', {}, 401, 'invalid_token'],
  ]) { const r = await send(who, 'POST', `${at}/${step}`, body); assert.deepEqual([r.status, r.body.code], [status, code], step); }
  const all = []; let after = '';
  do { const page = await ask(gpm, 'GET', `qms/issues?limit=2${after && `&after=${after}`}`); all.push(...page.items.map((i) => i.number)); after = page.next_cursor; } while (after);
  assert.deepEqual(all, [5, 4, 3, 2, 1]);
  const changed = await ask(gpm, 'GET', `qms/issues?changed_since=${encodeURIComponent((await issue(x.id)).updated_at)}`); assert.deepEqual(changed.items.map((i) => i.number), [5]);
  assert.equal((await send(gpm, 'GET', 'qms/issues?changed_since=today')).status, 400);
});

test('the page had no errors', () => assert.deepEqual(ui.errors, []));
