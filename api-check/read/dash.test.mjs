/** Read, Dashboard 1: the figures of a sector come from its tasks, issues and contractors, and what nobody has measured is a dash. The company is made here, so that every figure is known. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { stack } from '../given.mjs';
import { call, company } from '../people.mjs';
import { openAs } from '../screen.mjs';

const { api, web, sql } = stack;
const ask = async (who, method, path, body) => { const r = await call(api, method, `/api/v1/${path}`, { token: who.token, tenant: who.tenant, body }); assert.ok(r.status < 300, `${path} ${r.status} ${JSON.stringify(r.body)}`); return r.body; };
let gpm, manager, ui, page, camps, firm;
before(async () => {
  const c = await company(stack, 'dash'); ({ gpm } = c);
  const season_id = (await ask(gpm, 'GET', 'seasons')).items[0].id, region = await ask(gpm, 'POST', 'regions', { sector_id: c.arafat, code: 'EGY', name: 'Egypt', country_code: 'EG' });
  await ask(gpm, 'POST', 'regions', { sector_id: c.arafat, code: 'IRQ', name: 'Iraq', country_code: 'IQ' });
  camps = []; for (const [number, name] of [[1162, '11/62'], [962, '9/62']]) camps.push(await ask(gpm, 'POST', 'camps', { region_id: region.id, season_id, number, name }));
  manager = await c.person('Omar Saleh', 'omar@dash.example.com', c.role('Camp Manager'), camps[0].id);
  ui = await openAs(web, gpm); page = ui.page; await open();
});
after(() => ui?.close());
const shot = async (name) => { if (process.env.SHOTS) { await page.waitForTimeout(900); await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); } };
const card = (name) => page.getByRole('region', { name, exact: true }), kpis = () => page.locator('.d1 .kpis section').evaluateAll((l) => l.map((x) => x.querySelector('b').textContent));
const open = async () => { await page.locator('.gh-nav button').first().click(); await page.getByRole('menuitem', { name: /Dashboard 1/ }).click(); await page.locator('.d1 .kpis').waitFor(); };
const until = (f, arg) => page.waitForFunction(f, arg, { timeout: 8000 });

test('without work, issues and contractors every figure is 0', async () => {
  await card('Arafat Sector').getByRole('button', { name: 'Egypt 0%' }).waitFor(); await card('Contractors').getByText('No contractor works in this sector yet.').waitFor();
  assert.deepEqual(await kpis(), ['0%', '0%', '0%', '0', '0%', '0%']);
  await card('Issues').getByText('No active issues.').waitFor(); await card('Escalations').getByText('Nothing is blocked or overdue.').waitFor(); await page.getByText('No tasks yet').waitFor();
  assert.deepEqual(await page.locator('.d1 .tk p').allTextContents(), ['Nothing waits for your decision.', 'No announcements.']); await shot('dash-empty');
  await page.getByRole('button', { name: 'Mina', exact: true }).click(); await card('Mina Sector').getByText('No regions in this sector yet.').waitFor(); await page.getByRole('button', { name: 'Arafat', exact: true }).click();
});

test('the figures follow the tasks, issues and contractors', async () => {
  firm = await ask(gpm, 'POST', 'contractors', { name: 'Al Baddad', status: 'active', profile: { legal_name: 'Al Baddad', trade_group: 'structures_hvac', work: 'HVAC / Cooling' } });
  const tents = []; for (const number of [18, 19]) tents.push(await ask(gpm, 'POST', 'tents', { camp_id: camps[0].id, number, name: `0${number}`, audience: 'private', category: 'pilgrim_accommodation', service_class: 'standard', quality_grade: 'B', status: 'planned', components: [{ component: 'hvac', contractor_id: firm.id, contractor_name: 'x', handover_status: number === 18 ? 'approved' : 'pending' }] }));
  // Two weeks ago none of 4 places was done, now 3 are: a camp that is ready, and one with work left.
  const made = []; for (const [scope_kind, scope_id, program] of [['tent', tents[0].id, 'cahiziye'], ['tent', tents[1].id, 'cahiziye'], ['camp', camps[0].id, 'cahiziye'], ['camp', camps[1].id, 'cahiziye'], ['camp', camps[1].id, 'imtithal']]) made.push(await ask(gpm, 'POST', 'tasks', { title: 'Check', program, priority: 'normal', scope_kind, scope_id }));
  const back = async (id, from, done, limit) => { await sql(`UPDATE tasks SET created_at = now() - interval '${from} days', breach_at = now() - interval '${from - limit} days' ${done === null ? '' : `, status = 'done', completed_at = now() - interval '${done} days'`} WHERE id = '${id}'`); await sql(`UPDATE task_units SET created_at = now() - interval '${from} days' WHERE task_id = '${id}'`); };
  await back(made[0].id, 20, 12, 10); await back(made[1].id, 20, 4, 10); await back(made[2].id, 20, null, 60); await back(made[3].id, 20, 1, 60); await back(made[4].id, 20, 2, 60);
  const photo = async () => { const at = await ask(manager, 'POST', 'media/uploads', { purpose: 'photo', content_type: 'image/webp' }); await fetch(at.upload_url, { method: 'PUT', headers: at.headers, body: readFileSync(new URL('../files/before.webp', import.meta.url)) }); return { object_key: at.object_key, content_type: 'image/webp' }; };
  const issue = async (title, severity, hours) => { const x = await ask(manager, 'POST', 'qms/issues', { title, severity, scope_kind: 'tent', scope_id: tents[0].id, photos: [await photo()] }); await sql(`UPDATE qms_issues SET item = 'ac_unit', created_at = now() - interval '${hours} hours' WHERE id = '${x.id}'`); return x.id; };
  await issue('Not cooling', 'critical', 30); const work = await issue('Smells', 'normal', 5);
  await ask(manager, 'POST', `qms/issues/${work}/acknowledge`); await ask(manager, 'POST', `qms/issues/${work}/start`); await ask(manager, 'POST', `qms/issues/${work}/submit`, { note: '', photos: [await photo()] });
  await ask(gpm, 'POST', 'announcements', { title: 'Bring water', body: 'To every camp.', priority: 'normal', scope_kind: 'company', publish: true });
  await page.reload(); await open(); await card('Arafat Sector').getByRole('button', { name: 'Egypt 80%' }).waitFor(); await until(() => document.querySelectorAll('.d1 .kpis section b')[3].textContent.startsWith('2'));
  // In time: 3 of 4 tasks that are finished, and none of the one late issue.
  assert.deepEqual(await kpis(), ['75%', '0%', '100%', '21 critical', '0%', '60%']);
  const rows = await page.locator('.d1 table tbody tr').evaluateAll((l) => l.map((x) => [...x.querySelectorAll('td')].map((y) => y.textContent)));
  assert.deepEqual(rows[0].slice(0, 2), ['75%', '15 pts']); assert.equal(rows[0][3], '5.4'); assert.equal(rows[0][4], '100%'); assert.deepEqual(rows[1], ['0%', '0', '0', '0', '0%']);
});

test('the cards say which one: region, issue, contractor, escalation', async () => {
  await card('Issues').getByText('QMS-0001').waitFor(); const text = await card('Issues').textContent(); for (const x of ['Critical', 'Overdue', 'Not cooling', 'Egypt', 'Camp 11/62', 'Tent 18', 'HVAC', 'Al Baddad', 'over by 6h']) assert.ok(text.includes(x), `${x} in ${text}`);
  assert.match(await card('Escalations').textContent(), /Tent 18Not cooling/); const crew = await card('Contractors').textContent(); assert.match(crew, /Al BaddadHVAC \/ CoolingTents2Handed over50%Solved issues0/); assert.match(crew, /Not cooling.*Smells.*2Unfinished/);
  assert.match(await page.locator('.d1 .tk').first().textContent(), /In review · QMS-0002 Smells · Egypt · Camp 11\/62 · Tent 18/); assert.match(await page.locator('.d1 .tk').nth(1).textContent(), /Bring water/); await shot('dash');
  await card('Arafat Sector').getByRole('button', { name: 'Egypt 80%' }).click(); const one = card('Arafat Sector').locator('.one'); await one.waitFor(); assert.match(await one.textContent(), /Tents2Ready camps1 \/ 2Open critical1Cahiziye75%Quality & Quantity0%Imtithal100%/); await shot('dash-region');
  await page.locator('.d1 .tj').hover(); await page.getByRole('button', { name: /Arabic/ }).click(); await page.locator('.d1 .rtl').waitFor(); await shot('dash-ar'); await page.getByRole('button', { name: /English|الإنجليزية/ }).first().click();
});

test('the countdown runs to the day at Arafat', async () => {
  const days = await page.locator('.gh-tel b').first().textContent(), at = new Date(Date.now() + parseInt(days) * 86_400_000), p = Object.fromEntries(new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', timeZone: 'UTC' }).formatToParts(at).map((x) => [x.type, x.value]));
  assert.ok(p.month === '12' && Math.abs(p.day - 9) <= 1, JSON.stringify(p));
});

test('the page had no errors', () => assert.deepEqual(ui.errors ?? [], []));
