/** The last forms of the GPM: agreements and papers of a contractor, announcements, and cancelling one QR code. The company is made here, so that its records are the only ones. */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { stack } from '../given.mjs';
import { call, company } from '../people.mjs';
import { openAs } from '../screen.mjs';

const { api, web, sql, main } = stack, none = '00000000-0000-7000-8000-000000000000';
const send = (who, method, path, body) => call(api, method, `/api/v1/${path}`, { token: who.token, tenant: who.tenant, body });
const ask = async (...args) => { const r = await send(...args); assert.ok(r.status < 300, `${args[2]} ${r.status} ${JSON.stringify(r.body)}`); return r.body; };
const ours = `tenant_id = (SELECT id FROM tenants WHERE slug = 'papers')`;
const one = async (q) => JSON.parse(await sql(`SELECT row_to_json(t) FROM (${q}) t`) || 'null');
const logged = async (id) => (await sql(`SELECT string_agg(action, ' ' ORDER BY occurred_at) FROM audit_log WHERE entity_id = '${id}'`));
let c, gpm, firm, tent, manager, ui, page;
before(async () => {
  c = await company(stack, 'papers'); ({ gpm } = c);
  const region = await ask(gpm, 'POST', 'regions', { sector_id: c.arafat, code: 'EGY', name: 'Egypt', country_code: 'EG' }), season_id = (await ask(gpm, 'GET', 'seasons')).items[0].id;
  const camp = await ask(gpm, 'POST', 'camps', { region_id: region.id, season_id, number: 1162, name: '11/62' });
  [{ id: tent }] = (await ask(gpm, 'POST', `camps/${camp.id}/tents/import`, { tents: [{ number: 1, name: '001', audience: 'private', category: 'pilgrim_accommodation', service_class: 'standard', quality_grade: 'B', status: 'planned', max_capacity: 10, dimensions: { width_m: 20, length_m: 10 } }] })).tents ?? (await ask(gpm, 'GET', 'tents')).items;
  await ask(gpm, 'PUT', `tents/${tent}/items`, { items: { ac_package_60000btu: 2 } });
  manager = await c.person('Omar Saleh', 'omar@papers.example.com', c.role('Camp Manager'), camp.id);
  firm = await ask(gpm, 'POST', 'contractors', { name: 'Al Baddad', status: 'active' });
  ui = await openAs(web, gpm); page = ui.page;
});
after(() => ui?.close());
const go = (name) => page.locator('.gh-nav').getByRole('link', { name }).click(), tab = (name) => page.getByRole('group', { name: 'Contractor sections' }).getByRole('button', { name });
const dialog = () => page.locator('.cpc'), press = (name) => dialog().getByRole('button', { name, exact: true }).click(), field = (name) => dialog().getByLabel(name, { exact: true });
const choice = (name) => dialog().getByRole('combobox', { name });
const gone = () => dialog().waitFor({ state: 'detached' }), alert = (text) => page.getByRole('alert').filter({ hasText: text }).waitFor();
const line = (name) => page.locator('.cw', { hasText: name });
const contracts = `SELECT id, contract_no, title, status, starts_on::text, ends_on::text, value_amount::int, currency, scope_summary FROM contractor_contracts WHERE ${ours}`;

test('an agreement is added, changed and deleted', async () => {
  await go('Contractors'); await tab('Agreements').click(); await page.getByRole('button', { name: '+ New agreement' }).click();
  await press('Save'); await alert('Fill in the title');
  await field('Title').fill(' Cooling '); await field('Number').fill('AGR-7'); await field('Start').fill('2027-06-01'); await field('End').fill('2027-05-01'); await field('Value (SAR)').fill('١٬٢٥٠٬٠٠٠');
  await press('Save'); await alert('The end is before the start'); await field('End').fill('2027-06-30'); await field('What it covers').fill('All tents'); await press('Save'); await gone();
  const { id, ...row } = await one(contracts); assert.deepEqual(row, { contract_no: 'AGR-7', title: 'Cooling', status: 'draft', starts_on: '2027-06-01', ends_on: '2027-06-30', value_amount: 1250000, currency: 'SAR', scope_summary: 'All tents' });

  // The number is taken once, whoever types it.
  await page.getByRole('button', { name: '+ New agreement' }).click(); await field('Title').fill('Twice'); await field('Number').fill('AGR-7'); await field('Start').fill('2027-06-01'); await field('End').fill('2027-06-01'); await press('Save');
  await alert('There is already an agreement with this number'); await press('Cancel'); await gone();

  await line('Cooling').click(); await press('Edit'); assert.equal(await field('Value (SAR)').inputValue(), '1250000');
  await choice('Status').selectOption('active'); await field('Title').fill('Cooling and air'); await press('Save'); await gone(); await line('Cooling and air').waitFor();
  assert.deepEqual(await one(`${contracts} AND id = '${id}'`), { id, ...row, title: 'Cooling and air', status: 'active' });

  await line('Cooling and air').click(); await press('Delete'); await press('Keep'); assert.ok(await one(contracts)); await press('Delete'); await press('Delete'); await gone(); await line('Cooling and air').waitFor({ state: 'detached' });
  assert.equal(await one(contracts), null); assert.equal(await logged(id), 'contractor_contract.created contractor_contract.updated contractor_contract.deleted');
});

test('a paper is uploaded, opened and deleted', async () => {
  const pdf = Buffer.from('%PDF-1.4\n% a licence\n');
  await tab('Documents').click(); await page.getByRole('button', { name: '+ New document' }).click(); await press('Upload'); await alert('Choose the file first');
  await dialog().locator('input[type=file]').setInputFiles({ name: 'licence.docx', mimeType: 'application/msword', buffer: pdf }); await alert('Choose a PDF, JPG or PNG file');
  await dialog().locator('input[type=file]').setInputFiles({ name: 'licence.pdf', mimeType: 'application/pdf', buffer: pdf }); await choice('Kind').selectOption('license'); await field('Valid until').fill('2027-12-31'); await press('Upload'); await gone();
  const { id, object_key, ...row } = await one(`SELECT id, object_key, kind, title, content_type, expires_on::text FROM contractor_documents WHERE ${ours}`); assert.deepEqual(row, { kind: 'license', title: 'Licence', content_type: 'application/pdf', expires_on: '2027-12-31' });
  await line('Licence').click(); const file = await fetch(await dialog().getByRole('link', { name: 'Open the document' }).getAttribute('href')); assert.deepEqual(Buffer.from(await file.arrayBuffer()), pdf); assert.match(object_key, /\/media\/documents\//);
  await press('Delete'); await press('Delete'); await gone(); await line('Licence').waitFor({ state: 'detached' });
  assert.equal(await sql(`SELECT count(*) FROM contractor_documents WHERE ${ours}`), '0'); assert.equal(await logged(id), 'contractor_document.added contractor_document.deleted');
});

const panel = () => page.locator('.cp'), foot = (name) => panel().locator('.cp-foot').getByRole('button', { name, exact: true }).click(), notice = `SELECT id, title, body, priority, status, scope_kind, sector_id IS NOT NULL AS placed, expires_at FROM announcements WHERE ${ours}`;
const toast = (text) => page.locator('.cp-toast', { hasText: text }).waitFor();
test('an announcement is a draft first, then published for one place, then deleted', async () => {
  await page.click('.gh-brand'); await panel().getByRole('button', { name: 'New announcement', exact: true }).click(); await foot('Publish'); await panel().getByText('Fill this in').first().waitFor();
  await panel().getByLabel('Title', { exact: true }).fill('Water points moved'); await panel().getByLabel('Text', { exact: true }).fill('They stand beside gate 4.\nTell your groups.');
  await panel().getByRole('button', { name: 'One place' }).click(); await panel().getByRole('button', { name: 'Arafat', exact: true }).click();
  await panel().getByLabel('Last day', { exact: true }).fill('2020-01-01'); await foot('Save as draft'); await panel().getByText('This day is over').waitFor(); await panel().getByLabel('Last day', { exact: true }).fill('2099-05-20');
  await foot('Save as draft'); await toast('The draft is saved');
  const { id, ...row } = await one(notice); assert.deepEqual({ ...row, expires_at: new Date(row.expires_at).toISOString() }, { title: 'Water points moved', body: 'They stand beside gate 4.\nTell your groups.', priority: 'normal', status: 'draft', scope_kind: 'sector', placed: true, expires_at: '2099-05-20T20:59:59.000Z' });
  assert.equal(await sql(`SELECT count(*) FROM announcement_recipients WHERE ${ours}`), '0');

  await panel().locator('.cp-row', { hasText: 'Water points moved' }).click(); await panel().getByRole('button', { name: 'Urgent', exact: true }).click(); await foot('Publish'); await panel().getByText('Publish for Arafat?').waitFor(); await foot('Not yet');
  assert.equal((await one(notice)).status, 'draft'); await foot('Publish'); await foot('Publish'); await toast('The announcement is published');
  assert.deepEqual([(await one(notice)).status, (await one(notice)).priority], ['published', 'urgent']);
  // The Sector GM of Arafat and the manager of a camp there, but not the GPM, who works for all sectors.
  const feed = async (who) => (await ask(who, 'GET', 'announcements/feed')).items.map((x) => x.announcement.title); assert.deepEqual([await feed(c.junior), await feed(manager), await feed(gpm)], [['Water points moved'], ['Water points moved'], []]);

  await ask(manager, 'POST', `announcements/${id}/acknowledge`);
  await panel().locator('.cp-row', { hasText: 'Water points moved' }).click(); await panel().getByText('Read by 1 of 2').waitFor(); await panel().getByText('Not yet: Check Sector GM').waitFor(); assert.equal(await panel().locator('form input, form textarea').count(), 0);
  await panel().getByRole('button', { name: 'Delete', exact: true }).click(); await foot('Delete'); await toast('The announcement is deleted');
  assert.equal((await one(notice)).status, 'archived'); assert.deepEqual(await feed(manager), []); assert.equal(await logged(id), 'announcement.created announcement.updated announcement.published announcement.acknowledged announcement.archived');
  await page.click('.gh-brand'); await panel().waitFor({ state: 'detached' });
});

test('one QR code is cancelled, and the thing gets a new one', async () => {
  await ask(gpm, 'POST', `tents/${tent}/assets/import`, { assets: ['AC-01', 'AC-02'].map((local_code) => ({ kind: 'ac_unit', local_code, name: local_code })) });
  const code = `${(await ask(gpm, 'GET', `tents/${tent}`)).code}/AC-01`, labels = () => sql(`SELECT string_agg(token || ' ' || (revoked_at IS NULL), ',' ORDER BY created_at) FROM qr_labels WHERE place_code = '${code}'`), [token] = (await labels()).split(' ');
  const works = async (t) => { const r = await call(api, 'GET', `/q/${t}`); return r.status === 200 && !r.body.revoked; }; assert.equal(await works(token), true);
  await go('QR codes'); await page.getByRole('button', { name: 'List', exact: true }).click(); await page.getByLabel('Search QR codes').fill(code); await page.locator('.yli', { hasText: code }).click();
  const box = page.locator('.ydt'); await box.getByRole('button', { name: 'Cancel this code' }).click(); await box.getByRole('button', { name: 'Keep' }).click(); assert.equal(await works(token), true);
  await box.getByRole('button', { name: 'Cancel this code' }).click(); await box.getByRole('button', { name: 'Yes, cancel it' }).click(); await box.getByText('Not created').waitFor(); assert.equal(await works(token), false);
  await box.getByRole('button', { name: 'Create QR' }).click(); await box.getByRole('button', { name: 'Print label' }).waitFor();
  const [was, now] = (await labels()).split(','); assert.equal(was, `${token} false`); assert.match(now, / true$/); assert.equal(await works(now.split(' ')[0]), true); assert.equal(await works(token), false);
  assert.equal(await sql(`SELECT count(*) FROM site_assets WHERE tent_id = '${tent}'`), '2');
});

test('the backend itself refuses, and keeps companies apart', async () => {
  const contract = { contract_no: 'X', title: 'X', starts_on: '2027-01-01', ends_on: '2027-01-02' }, note = { title: 'X', body: 'X', scope_kind: 'company' };
  const label = (await ask(gpm, 'GET', `qr/labels?code=${encodeURIComponent((await ask(gpm, 'GET', 'qr/codes')).items[0].code)}`)).items[0].id;
  const said = async (...a) => { const r = await send(...a); return [r.status, r.body?.code]; };
  assert.deepEqual(await said(main.gpm, 'POST', `contractors/${firm.id}/contracts`, contract), [404, 'contractor_not_found']);
  assert.deepEqual(await said(main.gpm, 'POST', `qr/labels/${label}/revoke`), [404, 'qr_label_not_found']);
  assert.deepEqual(await said(gpm, 'POST', 'qr/labels', { purpose: 'asset', subject_id: none }), [404, 'site_asset_not_found']);
  assert.deepEqual((await said(manager, 'POST', `contractors/${firm.id}/contracts`, contract))[0], 403);
  assert.deepEqual((await said(manager, 'POST', 'announcements', note))[0], 403);
  assert.equal(await sql(`SELECT count(*) FROM contractor_contracts WHERE ${ours}`), '0');
});
test('the page had no errors', () => assert.deepEqual(ui.errors, []));
