/** Read, the contractors: their screen, the tent, the camp and the QR code show who is really responsible, how far the handover is, and the contracts and papers. The company is made here, so that its contractors are the only ones. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, afterEach, before, test } from 'node:test';
import { stack } from '../given.mjs';
import { call, company } from '../people.mjs';
import { openAs } from '../screen.mjs';

const { api, web, sql, main } = stack, day = (n) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const send = (who, method, path, body) => call(api, method, `/api/v1/${path}`, { token: who.token, tenant: who.tenant, body });
const ask = async (...args) => { const r = await send(...args); assert.ok(r.status < 300, `${args[2]} ${r.status} ${JSON.stringify(r.body)}`); return r.body; };
let gpm, manager, camp, tents, cool, water, ui, page, issues;
const profile = (over) => ({ trade_group: 'structures_hvac', work: 'HVAC / Cooling', licence_no: 'LIC-1', contact_name: 'Tariq Mansoor', contact_phone: '+966 12 555 0142', contact_email: 'info@cool.example', ...over });

before(async () => {
  const c = await company(stack, 'firms'); ({ gpm } = c);
  const region = await ask(gpm, 'POST', 'regions', { sector_id: c.arafat, code: 'EGY', name: 'Egypt', country_code: 'EG' }), season_id = (await ask(gpm, 'GET', 'seasons')).items[0].id;
  camp = await ask(gpm, 'POST', 'camps', { region_id: region.id, season_id, number: 1162, name: '11/62' });
  manager = await c.person('Omar Saleh', 'omar@firms.example.com', c.role('Camp Manager'), camp.id);
  ui = await openAs(web, gpm); page = ui.page;
});
after(() => ui?.close());
if (process.env.SHOTS) afterEach(async (t) => { await page.screenshot({ path: `${process.env.SHOTS}/firm-end-${t.name.slice(0, 20).replaceAll(' ', '-')}.png` }); });
const shot = async (name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };
const go = (name) => page.locator('.gh-nav').getByRole('link', { name }).click();
const button = (name) => page.getByRole('button', { name, exact: true }), region = (name) => page.getByRole('region', { name, exact: true }), popup = () => page.locator('.sc-contractor .cpc');
const rows = (name) => region(name).locator('.cw').evaluateAll((l) => l.map((x) => [x.querySelector('b').textContent, x.querySelector('.cst').textContent, x.querySelector('.cwe').textContent]));
const metrics = () => page.locator('.cms > div').evaluateAll((l) => l.map((x) => [x.querySelector('.clb').textContent, x.querySelector('b').textContent]));

test('without contractors the screen offers to add the first one', async () => {
  await go('Contractors'); await page.getByRole('heading', { name: 'No contractors yet' }).waitFor(); await button('Add the first one').click(); await page.locator('.cp').getByLabel('Contractor name').or(page.locator('.cp input:visible').first()).first().waitFor(); await page.keyboard.press('Escape'); await page.click('.gh-brand');
});

test('the list, the numbers and the places of a contractor', async () => {
  cool = await ask(gpm, 'POST', 'contractors', { name: 'Al Baddad', status: 'active', profile: profile({ legal_name: 'Al Baddad HVAC & Systems', address: 'Makkah', registration_no: '4030041227', tax_id: '300004121700003', notes: 'Cools the camps.\nDay and night.' }) });
  water = await ask(gpm, 'POST', 'contractors', { name: 'Zamzam Water', status: 'active', profile: profile({ trade_group: 'safety_hygiene', work: 'Plumbing', contact_name: '', contact_phone: '', contact_email: '' }) });
  await ask(gpm, 'POST', 'contractors', { name: 'Old Firm', status: 'inactive' });
  tents = [];
  for (const number of [18, 19]) tents.push(await ask(gpm, 'POST', 'tents', { camp_id: camp.id, number, name: `0${number}`, audience: 'private', category: 'pilgrim_accommodation', service_class: 'standard', quality_grade: 'B', status: 'planned',
    components: [{ component: 'hvac', contractor_id: cool.id, contractor_name: 'x', handover_status: number === 18 ? 'approved' : 'pending' }, ...(number === 18 ? [{ component: 'water_and_sanitation', contractor_id: water.id, contractor_name: 'x', handover_status: 'in_progress' }] : [])] }));
  await ask(gpm, 'POST', `contractors/${cool.id}/contracts`, { contract_no: 'AGR-1', title: 'Season 2027 supply', status: 'active', starts_on: '2026-09-01', ends_on: '2027-08-31', value_amount: 1250000, currency: 'SAR', scope_summary: 'Supply and care.' });
  await ask(gpm, 'POST', `contractors/${cool.id}/contracts`, { contract_no: 'AGR-0', title: 'Season 2026 supply', status: 'expired', starts_on: '2025-09-01', ends_on: '2026-08-31', value_amount: 900000, currency: 'SAR' });
  const to = await ask(gpm, 'POST', 'media/uploads', { purpose: 'document', content_type: 'application/pdf' }); assert.equal((await fetch(to.upload_url, { method: 'PUT', headers: to.headers, body: Buffer.from('%PDF-1.4 test') })).status, 200);
  await ask(gpm, 'POST', `contractors/${cool.id}/documents`, { kind: 'insurance', title: 'Liability insurance', object_key: to.object_key, content_type: 'application/pdf', expires_on: day(-3) });
  await ask(gpm, 'POST', `contractors/${cool.id}/documents`, { kind: 'license', title: 'Contractor licence', object_key: to.object_key, content_type: 'application/pdf', expires_on: day(400) });
  // Two reports from the same tent: each belongs to whoever holds that part.
  const photo = async () => { const at = await ask(manager, 'POST', 'media/uploads', { purpose: 'photo', content_type: 'image/webp' }); await fetch(at.upload_url, { method: 'PUT', headers: at.headers, body: readFileSync(new URL('../files/before.webp', import.meta.url)) }); return { object_key: at.object_key, content_type: 'image/webp' }; };
  issues = [];
  for (const [title, severity, item] of [['Not cooling', 'critical', 'ac_unit'], ['Leaking tap', 'normal', 'basin'], ['Something else', 'normal', '']]) {
    const x = await ask(manager, 'POST', 'qms/issues', { title, severity, scope_kind: 'tent', scope_id: tents[0].id, photos: [await photo()] }); if (item) await sql(`UPDATE qms_issues SET item = '${item}' WHERE id = '${x.id}'`); issues.push(x.id);
  }
  assert.deepEqual((await Promise.all(issues.map((id) => ask(gpm, 'GET', `qms/issues/${id}`)))).map((x) => x.contractor), [{ id: cool.id, name: 'Al Baddad', phone: '+966 12 555 0142' }, { id: water.id, name: 'Zamzam Water', phone: '' }, null]);
  await page.reload(); await go('Contractors'); await page.getByRole('heading', { name: 'Al Baddad HVAC & Systems' }).waitFor(); await region('Work').locator('.cw').first().waitFor();
  assert.deepEqual(await page.locator('.crs .cgh').allTextContents(), ['Structures & HVAC1', 'Safety & Hygiene1', 'No group yet1']); assert.deepEqual(await page.locator('.cr').allTextContents(), ['Al BaddadHVAC / Cooling1', 'Zamzam WaterPlumbing1', 'Old Firm']);
  await region('Open issues').locator('.cw').first().waitFor();
  assert.deepEqual(await metrics(), [['Tents', '2'], ['Handed over', '50%'], ['Open issues', '1'], ['Average time to solve', '–']]);
  assert.deepEqual([await rows('Camps'), await rows('Work'), await rows('Open issues')], [[['Camp 11/62 · Egypt', 'Arafat', '2 tents']], [['Cooling', '1 of 2 handed over', '2 tents']], [['Not cooling', 'Open', 'Now']]]);
  assert.equal(await page.locator('.cqr').getAttribute('href'), 'tel:+966125550142'); await shot('firm');
  await region('Open issues').locator('.cw').click(); assert.match(await popup().textContent(), /Camp 11\/62 · Tent 018.*Critical/); await shot('firm-issue'); await page.keyboard.press('Escape'); await popup().waitFor({ state: 'detached' });
});

test('company, agreements and documents, with the file behind them', async () => {
  await button('Company').click(); const text = await page.locator('.cof').textContent(); for (const x of ['4030041227', '300004121700003', 'LIC-1', 'Makkah', 'Tariq Mansoor', 'info@cool.example', 'Day and night.']) assert.ok(text.includes(x), x); await shot('firm-company');
  await button('Agreements').click(); assert.deepEqual(await metrics(), [['Active agreements', '1'], ['Active value', '1,250,000SAR']]);
  assert.deepEqual([await rows('Active'), await rows('Previous'), await rows('Drafts')], [[['Season 2027 supply', 'Active · 31 Aug 2027', '1,250,000 SAR']], [['Season 2026 supply', 'Ended · 31 Aug 2026', '900,000 SAR']], []]);
  await region('Active').locator('.cw').click(); assert.match(await popup().textContent(), /AGR-1.*1 Sept? 2026.*Supply and care\./); await shot('firm-agreement'); await button('Close').click(); await popup().waitFor({ state: 'detached' });
  await page.locator('.ctb button', { hasText: 'Documents' }).click(); assert.deepEqual((await metrics()).map((m) => m[1]), ['2', '1']); assert.match((await rows('Company papers')).map((r) => r.join(' ')).join(), /^Liability insurance Expired .*Contractor licence Valid to /);
  await region('Company papers').locator('.cw').first().click(); const link = await popup().getByRole('link', { name: 'Open the document' }).getAttribute('href'); await shot('firm-paper');
  assert.equal(await (await fetch(link)).text(), '%PDF-1.4 test'); await page.keyboard.press('Escape'); await popup().waitFor({ state: 'detached' });
});

test('search, filter and the list as a file', async () => {
  await page.getByLabel('Search contractors').fill('plumb'); await page.waitForFunction(() => document.querySelectorAll('.cr').length === 1); await page.locator('.cr').click(); await page.getByRole('heading', { name: 'Zamzam Water' }).waitFor(); assert.equal(await page.locator('.cqr').count(), 0);
  await page.getByLabel('Search contractors').fill('nobody'); await page.getByText('No contractors match').waitFor(); await page.getByLabel('Search contractors').fill('');
  await button('Filter').click(); await button('Active only').click(); await page.waitForFunction(() => document.querySelectorAll('.cr').length === 2);
  const [file] = await Promise.all([page.waitForEvent('download'), button('Export the list').click()]), csv = readFileSync(await file.path(), 'utf8').split('\r\n');
  assert.equal(csv.length, 3); assert.match(csv[1], /^"Al Baddad";"Structures & HVAC";"HVAC \/ Cooling";"Critical issue";"Tariq Mansoor";"'\+966 12 555 0142"/); await button('All').click();
});

/** The logo of the first contractor is really drawn, the other one keeps its letters. */
const logos = async (list) => { await page.waitForFunction((q) => { const [a, b] = [...document.querySelectorAll(`${q} .clg`)]; return a?.naturalWidth > 0 && b?.tagName === 'svg'; }, list); };

test('a tent shows who holds its parts, and the handover as its state', async () => {
  const { id } = (await ask(gpm, 'GET', 'contractors')).items.find((c) => c.name === 'Al Baddad'), logo = readFileSync(new URL('../files/logo.png', import.meta.url));
  const sent = await fetch(`${api}/api/v1/contractors/${id}/logo`, { method: 'PUT', body: logo, headers: { 'X-Tenant': gpm.tenant, Authorization: `Bearer ${gpm.token}` } }); assert.equal(sent.status, 200); await page.reload(); await page.locator('.gh-nav').waitFor();
  await go('Tents'); const box = page.getByRole('dialog', { name: /Tent 18,/ });
  await page.locator('aside.right').getByRole('button', { name: /Not cooling/ }).click({ timeout: 20_000 }); await page.locator('aside.right .con[aria-pressed=true]').click({ timeout: 40_000 }); await box.waitFor({ timeout: 40_000 }); await box.getByRole('button', { name: /^Contractors/ }).click(); await box.locator('.firms section').first().waitFor();
  assert.deepEqual((await box.locator('.firms h4 > span').allTextContents()), ['Al BaddadHVAC / Cooling', 'Zamzam WaterPlumbing']);
  assert.match(await box.locator('.firms section').first().textContent(), /Not cooling/); await logos('.firms'); await shot('firm-tent'); await page.keyboard.press('Escape'); await box.waitFor({ state: 'detached' });
});

test('a camp on Dashboard 2 shows its contractors', async () => {
  await page.reload(); await page.locator('.gh-nav').waitFor();
  await page.locator('.gh-nav button').first().click(); await page.getByRole('menuitem', { name: /Dashboard 2/ }).click(); const list = page.locator('.cons'); await page.locator('button.cl').filter({ hasText: /^11\/62$/ }).first().dispatchEvent('click'); await list.locator('.crow').first().waitFor({ timeout: 20_000 });
  assert.deepEqual(await list.locator('.crow').evaluateAll((l) => l.map((x) => [...x.querySelectorAll('span')].map((y) => y.textContent))), [['Al BaddadHVAC / Cooling', '2', '1'], ['Zamzam WaterPlumbing', '1', '1']]); await logos('.cons'); assert.doesNotMatch(await page.locator('.one').first().textContent(), /[–—]/); await shot('firm-camp');
});

test('the backend itself refuses, and keeps companies apart', async () => {
  for (const path of ['contractors/overview', `camps/${camp.id}/contractors`]) { const r = await send(main.gpm, 'GET', path); assert.equal(r.status, 200); assert.ok(!JSON.stringify(r.body).includes(cool.id)); }
  assert.equal((await send(main.gpm, 'GET', `contractors/${cool.id}/scope`)).status, 404);
  const kpi = async (c) => { const k = await ask(gpm, 'GET', `contractors/${c.id}/kpi`); return [k.total_issues, k.critical_open_issues]; }; assert.deepEqual([await kpi(cool), await kpi(water)], [[1, 1], [1, 0]]);
});

test('the page had no errors', () => { assert.deepEqual(ui.errors, []); });
