/** Read, Task Management: both boards show what the backend holds, the details tell how far each place is, and people and the rows of a file are really stored. The company is made here, so that nobody else puts tasks on the board. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, afterEach, before, test } from 'node:test';
import { crc32, deflateRawSync } from 'node:zlib';
import { stack } from '../given.mjs';
import { call, company } from '../people.mjs';
import { openAs } from '../screen.mjs';

const { api, web, sql, main } = stack;
const send = (who, method, path, body) => call(api, method, `/api/v1/${path}`, { token: who.token, tenant: who.tenant, body });
const ask = async (...args) => { const r = await send(...args); assert.ok(r.status < 300, `${args[2]} ${r.status} ${JSON.stringify(r.body)}`); return r.body; };
let gpm, manager, supervisor, amir, region, camp, tents, ui, page, wide, plain;
const add = (body) => ask(gpm, 'POST', 'tasks', { program: 'cahiziye', scope_kind: 'camp', scope_id: camp.id, ...body });
const units = async (t) => (await ask(gpm, 'GET', `tasks/${t.id}/units`)).items.sort((a, b) => tents.findIndex((x) => x.id === a.tent_id) - tents.findIndex((x) => x.id === b.tent_id));
/** A photo as evidence, put there directly: how pictures get in is checked elsewhere. */
const proven = (t, u) => sql(`INSERT INTO task_evidence (id, tenant_id, task_id, unit_id, kind, object_key, content_type, uploaded_by, created_at) SELECT gen_random_uuid(), tenant_id, task_id, id, 'photo', 'x', 'image/webp', '${manager.id}', now() FROM task_units WHERE id = '${u.id}' RETURNING id`);

before(async () => {
  const c = await company(stack, 'tasks'); ({ gpm } = c);
  region = await ask(gpm, 'POST', 'regions', { sector_id: c.arafat, code: 'EGY', name: 'Egypt', country_code: 'EG' }); const season_id = (await ask(gpm, 'GET', 'seasons')).items[0].id;
  camp = await ask(gpm, 'POST', 'camps', { region_id: region.id, season_id, number: 1162, name: '11/62' });
  tents = []; for (const number of [18, 19]) tents.push(await ask(gpm, 'POST', 'tents', { camp_id: camp.id, number, name: `0${number}`, audience: 'private', category: 'pilgrim_accommodation', service_class: 'standard', quality_grade: 'B', status: 'planned' }));
  [manager, supervisor, amir] = await Promise.all([
    c.person('Omar Saleh', 'omar@tasks.example.com', c.role('Camp Manager'), camp.id), c.person('Huda Nasser', 'huda@tasks.example.com', c.role('Region Supervisor'), region.id), c.person('Ali Hasan', 'ali@tasks.example.com', c.role('Amir'), tents[0].id),
  ]);
  const limit = await ask(gpm, 'POST', 'sla-profiles', { name: '24 h', warn_after_minutes: 1080, breach_after_minutes: 1440, escalation_ladder: [] });
  wide = await add({ title: 'Check the wiring', description: 'Every socket and cable.', priority: 'urgent', expand_units: 'tent', assignee_id: manager.id, sla_profile_id: limit.id });
  plain = await add({ title: 'Submit the checklist', program: 'imtithal' });
  ui = await openAs(web, gpm); page = ui.page;
  await page.locator('.gh-nav').getByRole('link', { name: 'Tasks' }).click(); await page.locator('.psr').first().waitFor();
});
after(() => ui?.close());
if (process.env.SHOTS) afterEach(async (t) => { await page.screenshot({ path: `${process.env.SHOTS}/task-${t.name.slice(0, 24).replaceAll(' ', '-')}.png` }); });
const look = () => page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
const column = (name) => page.getByRole('region', { name, exact: true }), button = (name) => page.getByRole('button', { name, exact: true }), popup = () => page.locator('.mbp'), closed = () => popup().waitFor({ state: 'detached' });
const tab = (name) => popup().getByRole('button', { name, exact: true }).click(), close = async () => { await button('Close').click(); await closed(); };
const shot = async (name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };

test('the numbers count within the company, and the board shows every task in its list', async () => {
  assert.deepEqual([wide.number, plain.number, wide.units_total, wide.units_blocked], [1, 2, 2, 0]);
  await page.getByRole('tab', { name: 'Main Board' }).click(); await column('Cahiziye').getByRole('button', { name: /Check the wiring/ }).waitFor();
  assert.match(await column('Cahiziye').getByRole('button', { name: /Check the wiring/ }).textContent(), /Opened.*Camp 11\/62.*(23h 5\d|1d)/); assert.match(await column('Imtithal').textContent(), /Submit the checklist/);
  await column('Quality & Quantity').getByText('No tasks to show').waitFor(); await shot('tasks-board');
});

test('the places of a task: blocked with the reason, sent in, checked', async () => {
  const [a, b] = await units(wide), at = (u, what) => `tasks/${wide.id}/units/${u.id}/${what}`;
  await ask(manager, 'POST', at(a, 'block'), { note: 'The tent is locked.' }); await ask(manager, 'POST', at(b, 'block'), { note: 'No cable in the store.' });
  await look(); await column('Cahiziye').getByRole('button', { name: /Check the wiring.*Blocked/ }).click();
  await popup().getByText('The tent is locked.').waitFor(); await popup().getByText('No cable in the store.').waitFor(); await shot('tasks-popup');
  await tab('Places'); await popup().getByRole('button', { name: 'Tent 018, Blocked' }).click(); await popup().locator('.mbwhy', { hasText: 'The tent is locked.' }).waitFor();
  await ask(manager, 'POST', at(b, 'start')); await proven(wide, b); await ask(manager, 'POST', at(b, 'submit-test')); await look(); await popup().getByRole('button', { name: 'Tent 019, To be checked' }).waitFor();
  await ask(gpm, 'POST', at(b, 'verify')); await look(); await popup().getByRole('button', { name: 'Tent 019, Done' }).waitFor(); await shot('tasks-places');
  await tab('Overview'); await popup().locator('.mbpg b', { hasText: '50' }).waitFor();
  await tab('Timeline'); const steps = await popup().locator('.mbtl li b').allTextContents();
  assert.deepEqual(steps.map((x) => x.replace(/(Check GPM|Omar Saleh)$/, '')), ['Task created', 'Assigned to Omar Saleh', 'Tent 018 blockedThe tent is locked. · ', 'Tent 019 blockedNo cable in the store. · ', 'Tent 019 started', 'Tent 019 sent in to be checked', 'Tent 019 checked and done']);
  await shot('tasks-timeline');
});

test('a comment is stored with its writer', async () => {
  await tab('Comments'); await popup().getByText('No comments yet').waitFor();
  await popup().getByLabel('Add a comment').fill('  Ask the store in Mina.  '); await button('Send comment').click(); await popup().locator('.mbcmts li', { hasText: 'Ask the store in Mina.' }).getByText('Check GPM').waitFor();
  await ask(manager, 'POST', `tasks/${wide.id}/comments`, { note: 'It comes tomorrow.' }); await close();
  await column('Cahiziye').getByRole('button', { name: /Check the wiring/ }).click(); await tab('Comments'); await popup().locator('.mbcmts li').nth(1).waitFor();
  assert.deepEqual(await popup().locator('.mbcmts p').allTextContents(), ['Ask the store in Mina.', 'It comes tomorrow.']); await close();
});

test('New Task opens the form, and the new task comes on the board', async () => {
  await button('New Task').click(); const panel = page.locator('.cp'); await panel.getByLabel('Task', { exact: true }).fill('Bring the fans');
  await panel.getByRole('group', { name: 'Type' }).getByRole('button', { name: 'Cahiziye' }).click(); await panel.getByRole('button', { name: 'Arafat', exact: true }).click(); await panel.locator('button[type=submit]').click();
  await page.locator('.cp-toast', { hasText: 'Bring the fans added' }).waitFor(); await page.click('.gh-brand'); await panel.waitFor({ state: 'detached' });
  await column('Cahiziye').getByRole('button', { name: /Bring the fans.*All of Arafat/ }).waitFor();
});

/** A workbook as Excel writes it: a packed zip with shared strings. */
function xlsx(rows) {
  const words = [...new Set(rows.flat())], X = '<?xml version="1.0"?>', M = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const files = {
    'xl/workbook.xml': `${X}<workbook ${M} xmlns:r="${R}"><sheets><sheet name="Q" sheetId="1" r:id="rId7"/></sheets></workbook>`, 'xl/_rels/workbook.xml.rels': `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId7" Target="worksheets/sheet2.xml"/></Relationships>`,
    'xl/sharedStrings.xml': `${X}<sst ${M}>${words.map((w) => `<si><t>${w.replace('&', '&amp;')}</t></si>`).join('')}</sst>`, 'xl/worksheets/sheet1.xml': `${X}<worksheet ${M}/>`,
    'xl/worksheets/sheet2.xml': `${X}<worksheet ${M}><sheetData>${rows.map((r, y) => `<row r="${y + 1}">${r.map((v, x) => (v === '' ? '' : /^\d+$/.test(v) ? `<c r="${'ABCDEFGH'[x]}${y + 1}"><v>${v}</v></c>` : `<c r="${'ABCDEFGH'[x]}${y + 1}" t="s"><v>${words.indexOf(v)}</v></c>`)).join('')}</row>`).join('')}</sheetData></worksheet>`,
  };
  const parts = [], heads = []; let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = Buffer.from(text), body = deflateRawSync(raw), n = Buffer.from(name), h = Buffer.alloc(30), c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(8, 8); h.writeUInt32LE(crc32(raw), 14); h.writeUInt32LE(body.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(crc32(raw), 16); c.writeUInt32LE(body.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42);
    parts.push(h, n, body); heads.push(c, n); at += 30 + n.length + body.length;
  }
  const dir = Buffer.concat(heads), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(heads.length / 2, 8); end.writeUInt16LE(heads.length / 2, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, dir, end]);
}
const give = (name, buffer) => popup().locator('input[type=file]').setInputFiles({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(buffer) });

test('the rows of a Q&Q file become tasks, after what is wrong was put right', async () => {
  await button('Import Q&Q').click();
  await give('old.xls', 'something else'); await popup().getByText(/could not be read/).waitFor(); await give('a.csv', 'Name;Place\nx;y'); await popup().getByText(/name the columns/).waitFor();
  await give('q.xlsx', xlsx([['Title', 'Description', 'Sector', 'Camp', 'Tent', 'Priority', 'Time limit', 'Manager'], ['Pillows & blankets', '60 are missing', 'Arafat', '11/62', '18', 'High', '6', ''], ['Exit signs', '', 'Arafat', 'Camp 11/62', '77', 'low', '', 'Huda Nasser'], ['Water tank', '', 'Mina', '9/99', '', '', '', '']]));
  const rows = popup().locator('.mbil .mbir'); await rows.nth(2).waitFor(); await shot('tasks-import');
  assert.deepEqual(await rows.nth(0).locator('select').evaluateAll((l) => l.map((x) => x.selectedOptions[0].textContent)), ['High', 'Arafat 11/62', '6h', 'Omar Saleh']); assert.equal(await button('Create 3 tasks').isDisabled(), true);
  await rows.nth(1).getByText('This camp has no tent with this number.').waitFor(); await rows.nth(1).getByLabel('Tent number').fill(''); await rows.nth(2).getByLabel('Remove Water tank').click();
  await button('Create 2 tasks').click(); await closed(); await page.getByText('2 tasks created').waitFor(); await column('Quality & Quantity').getByRole('button', { name: /Pillows & blankets.*Tent 018/ }).waitFor();
  const all = (await ask(gpm, 'GET', 'tasks?program=quality_quantity')).items, by = (t) => all.find((x) => x.title === t), a = by('Pillows & blankets'), b = by('Exit signs');
  assert.deepEqual([all.length, a.priority, a.scope_kind, a.tent_id, a.assignee_id, Date.parse(a.breach_at) - Date.parse(a.created_at), b.priority, b.scope_kind, b.assignee_id, b.breach_at], [2, 'high', 'tent', tents[0].id, manager.id, 6 * 3600_000, 'low', 'camp', supervisor.id, null]);
  await button('Import Q&Q').click(); await give('b.csv', '\uFEFFTitle;Camp;Description\r\n"Mats; 40";11/62;"Two\r\nlines"\r\n'); await rows.first().waitFor();
  assert.deepEqual([await rows.first().getByLabel('Task title').inputValue(), await rows.count()], ['Mats; 40', 1]); await close();
});

test('search and filters', async () => {
  await page.getByLabel('Search tasks').fill('huda'); await page.getByText('1 of 5').waitFor(); await column('Quality & Quantity').getByRole('button', { name: /Exit signs/ }).waitFor(); await page.getByLabel('Search tasks').fill('');
  await button('Filter').click(); const menu = page.getByRole('dialog', { name: 'Filter tasks' }); await menu.getByRole('group', { name: 'Assignee' }).getByRole('button', { name: 'Nobody yet' }).click(); await page.getByText('2 of 5').waitFor();
  await menu.getByRole('group', { name: 'Expected vs actual' }).getByRole('button', { name: 'All tasks' }).click(); await page.keyboard.press('Escape'); await button('Clear').click(); await page.getByText('of 5').waitFor({ state: 'detached' });
});

const person = (name) => page.locator('.psr', { hasText: name }).locator('.psb');
test('the people stand under whoever is responsible for their place', async () => {
  await page.getByRole('tab', { name: 'Personnel Spotlight' }).click(); await person('Check GPM').waitFor(); await page.getByRole('button', { name: 'Pause sequence' }).click();
  await page.getByRole('button', { name: 'Reports of Huda Nasser' }).click(); await page.getByRole('button', { name: 'Reports of Omar Saleh' }).click(); await person('Ali Hasan').waitFor();
  assert.deepEqual(await page.locator('.psr b').allTextContents(), ['Check GPM', 'Check Sector GM', 'Huda Nasser', 'Omar Saleh', 'Ali Hasan']);
  await person('Omar Saleh').click(); const one = page.getByRole('region', { name: 'Omar Saleh' }); await one.getByText('Arafat · Camp 11/62').waitFor(); await one.getByText('Reports to Huda Nasser').waitFor();
  assert.match(await one.locator('.psm').textContent(), /Completion25%/); await one.getByRole('button', { name: /Check the wiring/ }).waitFor(); await shot('tasks-person');
});

test('a profile: other data, another rank and back', async () => {
  await button('Profile details').click(); await tab('Edit'); await popup().getByLabel('Phone').fill('12345'); await button('Save changes').click(); await popup().getByRole('alert').getByText(/country code/).waitFor();
  await popup().getByLabel('Phone').fill('+966 50 111 2233'); await button('Save changes').click(); await popup().getByText('+966501112233').waitFor(); await shot('tasks-profile');
  assert.equal((await ask(gpm, 'GET', `users/${manager.id}`)).phone, '+966501112233');
  await tab('Rank'); await button('Promote').click(); await popup().locator('.psro', { hasText: 'Region Supervisor' }).waitFor();
  assert.deepEqual((await ask(gpm, 'GET', `users/${manager.id}`)).assignments.map((a) => [a.role_name, a.scope_id]), [['Region Supervisor', region.id]]);
  await tab('Rank'); await button('Demote').click(); await popup().getByRole('alert').getByText('Choose the camp.').waitFor(); await shot('tasks-rank'); await popup().getByLabel('Camp').selectOption(camp.id); await button('Demote').click(); await popup().locator('.psro', { hasText: 'Camp Manager' }).waitFor();
  assert.deepEqual((await ask(gpm, 'GET', `users/${manager.id}`)).assignments.map((a) => [a.role_name, a.scope_id]), [['Camp Manager', camp.id]]);
});

test('a new person, suspended and deleted', async () => {
  await tab('Manage'); await popup().getByLabel('Full name').fill('Sami Adel'); await popup().getByLabel('Phone').fill('+966501112244'); await popup().getByLabel('Tent').selectOption(tents[1].id); await shot('tasks-manage'); await button('Create profile').click();
  const password = await popup().locator('.pspw b').textContent(); assert.ok(password.length > 8); await button('Done').click(); await close();
  const made = (await ask(gpm, 'GET', 'users')).items.find((u) => u.full_name === 'Sami Adel'); assert.deepEqual(made.assignments.map((a) => [a.role_name, a.scope_id]), [['Amir', tents[1].id]]);
  assert.equal((await call(api, 'POST', '/api/v1/auth/login', { tenant: 'tasks', body: { identifier: '+966501112244', password } })).status, 200);
  await person('Sami Adel').click(); await button('Profile details').click(); await tab('Manage'); await button('Suspend').click(); await button('Reactivate').waitFor(); assert.equal((await ask(gpm, 'GET', `users/${made.id}`)).status, 'disabled');
  await button('Reactivate').click(); await button('Suspend').waitFor(); await button('Delete').click(); await button('Confirm delete').click(); await closed(); await person('Sami Adel').waitFor({ state: 'detached' });
  assert.deepEqual((await ask(gpm, 'GET', `users/${made.id}`)).assignments, []);
});

test('the backend itself refuses', async () => {
  const [a] = await units(wide), path = `tasks/${wide.id}`, code = async (...x) => { const r = await send(...x); return [r.status, r.body.code]; };
  assert.deepEqual(await code(gpm, 'POST', `${path}/comments`, { note: '   ' }), [400, 'task_note_invalid']); assert.deepEqual(await code(gpm, 'POST', `${path}/units/${a.id}/block`, { note: 'Again' }), [409, 'task_transition_invalid']);
  assert.equal((await send(amir, 'POST', `${path}/units/${a.id}/start`)).status, 403); assert.equal((await send(amir, 'POST', `${path}/comments`, { note: 'x' })).status, 404);
  assert.deepEqual(await code(main.gpm, 'GET', `${path}/log`), [404, 'task_not_found']); assert.deepEqual(await code(main.gpm, 'POST', `${path}/comments`, { note: 'x' }), [404, 'task_not_found']);
  const newest = (await ask(gpm, 'GET', path)).updated_at, since = (await ask(gpm, 'GET', `tasks?changed_since=${encodeURIComponent(newest)}`)).items; assert.ok(since.some((t) => t.id === wide.id) && since.length < 5);
});

test('the work that was sent in: seen, sent back with a word, and approved', async () => {
  const fans = await add({ title: 'Clean the fans', expand_units: 'tent', assignee_id: supervisor.id }), [a, b] = await units(fans), at = (u, what) => `tasks/${fans.id}/units/${u.id}/${what}`;
  const photo = async (u) => { const to = await ask(supervisor, 'POST', 'media/uploads', { purpose: 'work_evidence', task_id: fans.id, unit_id: u.id, content_type: 'image/webp' }); await fetch(to.upload_url, { method: 'PUT', headers: to.headers, body: readFileSync(new URL('../files/after.webp', import.meta.url)) }); return to.object_key; };
  const hand = async (u) => { await ask(supervisor, 'POST', at(u, 'evidence'), { kind: 'photo', object_key: await photo(u), content_type: 'image/webp' }); await ask(supervisor, 'POST', at(u, 'submit-test')); }, now = async () => (await units(fans)).map((u) => [u.status, u.return_note]);
  for (const u of [a, b]) { await ask(supervisor, 'POST', at(u, 'start')); await hand(u); }
  assert.equal((await ask(gpm, 'GET', `tasks/${fans.id}`)).units_ready, 2); await look();
  await page.getByRole('tab', { name: /^Approvals/ }).click(); await page.locator('.apr', { hasText: 'Clean the fans' }).getByText('2 of 2').waitFor(); await shot('tasks-approvals');
  await page.locator('.apr', { hasText: 'Clean the fans' }).click(); const review = (name) => popup().getByRole('region', { name: `Check ${name}` }); await review('Tent 018').locator('img').waitFor(); await shot('tasks-review');
  await button('Send back').click(); await review('Tent 018').getByText('Write what is missing to send it back').waitFor(); assert.equal((await now())[0][0], 'ready_to_test');
  await popup().getByLabel('What is missing?').fill('One fan is still dusty.'); await button('Send back').click(); await review('Tent 019').locator('img').waitFor();
  await button('Approve').click(); await popup().getByText('Everything is checked').waitFor(); assert.deepEqual(await now(), [['in_progress', 'One fan is still dusty.'], ['done', '']]);
  await tab('Timeline'); await popup().locator('.mbtl li', { hasText: 'Tent 018 sent back' }).getByText('One fan is still dusty.').waitFor(); await close(); await page.locator('.apr', { hasText: 'Clean the fans' }).waitFor({ state: 'detached' });
  // The same place comes again with new proof.
  await hand(a); await look(); await page.locator('.apr', { hasText: 'Clean the fans' }).getByText('1 of 2').waitFor(); await page.locator('.apr', { hasText: 'Clean the fans' }).click(); await review('Tent 018').locator('img').waitFor();
  await button('Approve').click(); await popup().getByText('Everything is checked').waitFor(); await close(); assert.equal((await ask(gpm, 'GET', `tasks/${fans.id}`)).status, 'done');
});

test('the page had no errors', () => { assert.deepEqual(ui.errors, []); });
