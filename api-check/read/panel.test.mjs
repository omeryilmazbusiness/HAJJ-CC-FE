/** Read: the control panel shows what the backend has, also what somebody else has made or changed, and says so when it cannot be read. In the other company. */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { stack } from '../given.mjs';
import { call } from '../people.mjs';
import { openAs, reopen } from '../screen.mjs';

const { api, web, sql, other } = stack, { gpm } = other;
const ask = async (method, path, body) => { const r = await call(api, method, `/api/v1/${path}`, { token: gpm.token, tenant: gpm.tenant, body }); assert.ok(r.status < 300, `${path} ${JSON.stringify(r.body)}`); return r.body; };
const role = async (name) => (await ask('GET', 'roles')).items.find((r) => r.name === name).id;
let ui, sector, region, camp, tent, amir, task;
before(async () => {
  sector = (await ask('GET', 'sectors')).items.find((s) => s.code === 'MNA').id;
  region = await ask('POST', 'regions', { sector_id: sector, code: 'JOR', name: 'Jordan', country_code: 'JO' });
  const season_id = (await ask('GET', 'seasons')).items[0].id;
  camp = await ask('POST', 'camps', { region_id: region.id, season_id, number: 331, name: '33/1' });
  const shared = { audience: 'public', category: 'food', public_kind: 'food', status: 'ready', service_hours: { opens_at: '00:00', closes_at: '00:00' } };
  tent = await ask('POST', 'tents', { camp_id: camp.id, number: 1, name: '001', audience: 'private', category: 'pilgrim_accommodation', service_class: 'standard', quality_grade: 'B', status: 'operational', max_capacity: 44, dimensions: { width_m: 8, length_m: 8, area_sqm: 64 } });
  await ask('POST', 'tents', { camp_id: camp.id, number: 2, name: '002', ...shared, max_capacity: 90, scene_3d: { model_ref: 'M-DIN', node_id: '', rotation_y_deg: 0 } });
  await ask('POST', 'tents', { camp_id: camp.id, number: 3, name: '003', ...shared, max_capacity: 1 });
  amir = (await ask('POST', 'users', { full_name: 'Yusuf Haddad', phone: '+962790000111', assignments: [{ role_id: await role('Amir'), scope_id: tent.id }] })).user;
  const contractor = await ask('POST', 'contractors', { name: 'Petra Cooling', status: 'inactive', profile: { trade_group: 'safety_hygiene', work: 'Fire safety', licence_no: 'L-1', contact_name: 'Rana Aziz', contact_phone: '065550000', contact_email: '' } });
  assert.ok(contractor.id);
  const sla = await ask('POST', 'sla-profiles', { name: '6 h', warn_after_minutes: 270, breach_after_minutes: 360, escalation_ladder: [] });
  const work = { program: 'imtithal', priority: 'urgent', scope_kind: 'tent', scope_id: tent.id };
  task = await ask('POST', 'tasks', { ...work, title: 'Check the poles', description: 'All four', assignee_id: amir.id, sla_profile_id: sla.id });
  await ask('POST', 'tasks', { ...work, title: 'For the head office', assignee_id: gpm.id });
  await ask('POST', `tasks/${(await ask('POST', 'tasks', { ...work, title: 'Not any more' })).id}/cancel`);
  ui = await openAs(web, gpm);
});
after(() => ui?.close());

const panel = () => ui.page.locator('.cp'), button = (name) => panel().getByRole('button', { name, exact: true }), field = (name) => panel().getByLabel(name, { exact: true });
const row = (name) => panel().locator('.cp-list .cp-row', { hasText: name });
const list = async (name) => { while (!(await panel().locator('.cp-home').count())) await button('Back').click(); await panel().locator('.cp-home .cp-open', { hasText: name }).click(); };
const value = (label) => panel().locator('.cp-line').filter({ has: ui.page.locator('.cp-lb', { hasText: new RegExp(`^${label}$`) }) }).locator('.cp-val, .cp-fix, [aria-pressed=true]').textContent();

test('without an answer it says so, and tries again', async () => {
  await ui.page.route('**/api/v1/tents/brief', (r) => r.abort(), { times: 1 });
  await ui.page.click('.gh-brand');
  await ui.page.getByRole('alert').filter({ hasText: 'No connection' }).waitFor();
  await button('Try again').click(); await panel().locator('.cp-home').waitFor();
});

test('a tent and its place', async () => {
  await list('Tents'); await button('Mina').click();
  await panel().locator('.cp-list').waitFor();
  await list('Regions'); await button('Mina').click(); await row('Jordan').getByText('1 camps').waitFor(); await row('Jordan').click();
  await panel().locator('.cp-into').last().click(); await row('Camp 33/1').getByText('3 tents').click(); await panel().locator('.cp-into').last().click();
  assert.deepEqual(await panel().locator('.cp-list .cp-rx').allTextContents(), ['Tent 001Pilgrim tent · 8 × 8 m', 'Tent 002Dining hall', 'Tent 003Kitchen']);
  if (process.env.SHOT) await ui.page.screenshot({ path: process.env.SHOT });
  await row('Tent 001').click();
  assert.deepEqual([await value('Region'), await value('Camp'), await value('Size'), await field('Pilgrims').inputValue(), await value('Status')], ['Jordan', 'Camp 33/1', '8 × 8 m', '44', 'In use']);
});

test('a person, a contractor and the open tasks', async () => {
  await list('Users'); assert.equal(await row('Check GPM').count(), 0, 'the head office is not managed here');
  await row('Yusuf Haddad').click();
  assert.deepEqual([await field('Phone').inputValue(), await value('Tent'), await value('Access')], ['+962790000111', 'Tent 001', 'Allowed']);
  await list('Contractors'); await row('Petra Cooling').getByText('Inactive').waitFor(); await row('Petra Cooling').click();
  assert.deepEqual([await field('Work').inputValue(), await field('Contact').inputValue()], ['Fire safety', 'Rana Aziz']);
  await list('Tasks'); assert.equal(await row('Not any more').count(), 0);
  await row('Check the poles').click();
  assert.deepEqual([await panel().locator('textarea').inputValue(), await value('Assign to'), await value('Priority'), await value('Time limit'), await value('Tent')], ['All four', 'Yusuf Haddad', 'Critical', '6 h', 'Tent 001']);
});

test('a task of the head office keeps its person when it is changed', async () => {
  await list('Tasks'); await row('For the head office').getByText('Check GPM').waitFor(); await row('For the head office').click();
  await field('Task').fill('For the office'); await panel().locator('button[type=submit]').click(); await ui.page.locator('.cp-toast', { hasText: 'For the office saved' }).waitFor();
  assert.equal(await sql(`SELECT assignee_id || ' ' || coalesce(sla_profile_id::text, 'none') FROM tasks WHERE title = 'For the office'`), `${gpm.id} none`);
});

test('what somebody else changes is there when the panel opens again', async () => {
  await ask('PUT', `regions/${region.id}`, { code: 'JOR', country_code: 'JO', name: 'Jordan River' });
  await ask('POST', `users/${amir.id}/disable`); await ask('DELETE', `users/${amir.id}/assignments/${(await ask('GET', `users/${amir.id}`)).assignments[0].id}`);
  await list('Users'); await reopen(ui.page);
  await list('Users'); await row('Yusuf Haddad').waitFor({ state: 'detached' });
  await list('Regions'); await row('Jordan River').waitFor();
  await list('Tasks'); await row('Check the poles').getByText('Nobody yet').waitFor();
  assert.ok(task.id);
});

test('the page had no errors', () => assert.deepEqual(ui.errors, []));
