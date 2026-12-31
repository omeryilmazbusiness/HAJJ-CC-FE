/** Read, what a flood through the page behind a QR sticker does: many reports of one problem are one issue, too many of a camp wait apart until the GPM has decided, and nobody uploads more than a report can hold. */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { stack } from '../given.mjs';
import { call } from '../people.mjs';
import { solve } from '../proof.mjs';
import { loadReady } from '../ready.mjs';
import { openAs } from '../screen.mjs';
import { ALARMS, CAP } from '../stack.mjs';

const { api, web, sql, desk, flood: { gpm } } = stack;
const ask = async (method, path, body) => { const r = await call(api, method, `/api/v1/${path}`, { token: gpm.token, tenant: gpm.tenant, body }); assert.ok(r.status < 300, `${path} ${JSON.stringify(r.body)}`); return r.body; };
let last = 0;
/** Each phone has an address of its own, so that this flood does not slow down the other checks. */
const phone = () => `198.51.${100 + (last >> 8)}.${++last & 255}`;
async function send(from, method, path, body) {
  const r = await fetch(`${api}/q/${path}`, { method, headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': from }, body: body && JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) };
}
async function session(sticker, from = phone()) {
  const { challenge } = (await send(from, 'GET', `${sticker}/challenge`)).body;
  const r = await send(from, 'POST', `${sticker}/session`, { proof: solve(challenge) });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return { from, session_token: r.body.session_token };
}
const report = ({ from, session_token }, sticker, ready_issue_id) => send(from, 'POST', `${sticker}/issues`, { id: crypto.randomUUID(), session_token, ready_issue_id });
const kept = async (where) => JSON.parse(await sql(`SELECT coalesce(json_agg(q ORDER BY created_at), '[]') FROM qms_issues q WHERE place_code LIKE 'ARF-ATT-%' AND ${where}`));

let stickers, issues, critical, ui;
before(async () => {
  const sector_id = (await ask('GET', 'sectors')).items.find((s) => s.code === 'ARF').id, season_id = (await ask('GET', 'seasons')).items[0].id;
  const region = await ask('POST', 'regions', { sector_id, code: 'ATT', name: 'Attica', country_code: 'GR' }), camp = await ask('POST', 'camps', { region_id: region.id, season_id, number: 423, name: '4/23' });
  const tent = await ask('POST', 'tents', { camp_id: camp.id, number: 9, name: '009', audience: 'private', category: 'pilgrim_accommodation', service_class: 'standard', quality_grade: 'B', status: 'planned' });
  await loadReady(api, gpm, true, ['ac_unit']);
  const ready = (await ask('GET', 'qms/ready-issues?item=ac_unit')).items;
  issues = ready.filter((x) => x.severity !== 'critical'); critical = ready.find((x) => x.severity === 'critical');
  stickers = [];
  for (let n = 1; n <= Math.ceil((CAP + 4) / issues.length); n++) stickers.push((await ask('POST', `tents/${tent.id}/assets`, { kind: 'ac_unit', local_code: `AC-0${n}`, name: 'Air conditioner' })).label.payload_url.split('/q/')[1]);
  ui = await openAs(web, gpm);
});
after(() => ui?.close());

test('twenty people at the same moment are one issue that says twenty', async () => {
  const phones = [];
  for (let i = 0; i < 20; i++) phones.push(await session(stickers[0]));
  const answers = await Promise.all(phones.map((x) => report(x, stickers[0], issues[0].id)));
  assert.deepEqual([...new Set(answers.map((r) => `${r.status} ${r.body.status}`))], ['201 open']);
  const [x, ...rest] = await kept('true');
  assert.deepEqual([rest.length, x.report_count], [0, 20]);
  assert.equal((await ask('GET', `qms/issues/${x.id}`)).reports, 20);
  // Each of them can take back only the own report.
  assert.equal((await send(phones[3].from, 'DELETE', `${stickers[0]}/issues/${answers[3].body.id}`)).status, 204);
  assert.equal((await send(phones[3].from, 'DELETE', `${stickers[0]}/issues/${answers[3].body.id}`)).status, 404);
  assert.equal((await kept('true'))[0].report_count, 19);
});

test('above the cap of the camp reports wait apart, but smoke does not', async () => {
  const all = stickers.flatMap((s) => issues.map((x) => [s, x.id])).slice(1, CAP + 3);
  for (const [s, id] of all) assert.deepEqual((await report(await session(s), s, id)).body.status, 'open', 'the sender is told nothing');
  assert.deepEqual([(await kept(`status = 'open'`)).length, (await kept(`status = 'suspicious'`)).length], [CAP, 3]);
  await report(await session(stickers[1]), stickers[1], critical.id);
  assert.equal((await kept(`severity = 'critical'`))[0].status, 'open');
  const listed = async (q = '') => (await ask('GET', `qms/issues?limit=200${q}`)).items.filter((x) => x.place_code.startsWith('ARF-ATT-')).length;
  assert.deepEqual([await listed(), await listed('&status=suspicious')], [CAP + 1, 3]);
});

test('the operators get one mail about it', async () => {
  for (const end = Date.now() + 20_000; ;) {
    const mails = (await (await fetch(`${desk}/letters?to=${ALARMS}`)).json()).filter((m) => m.text.includes('Suspicious'));
    if (mails.length) { assert.equal(mails.length, 1); assert.match(mails[0].text, new RegExp(web)); return; }
    assert.ok(Date.now() < end, 'no mail'); await new Promise((r) => setTimeout(r, 300));
  }
});

test('the GPM lets one through and rejects the others', async () => {
  const { page, errors } = ui; page.setDefaultTimeout(8000);
  await page.locator('.gh-nav').getByRole('link', { name: 'QMS' }).click(); await page.getByRole('button', { name: 'Suspicious 3' }).click();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/suspicious.png` });
  await page.getByRole('button', { name: 'Accept', exact: true }).first().click(); await page.getByRole('button', { name: 'Suspicious 2' }).waitFor();
  await page.getByRole('button', { name: 'Reject all' }).click(); await page.getByRole('button', { name: 'Reject 2?' }).click(); await page.getByText('Nothing is waiting', { exact: true }).waitFor();
  assert.deepEqual([(await kept(`status = 'suspicious'`)).length, (await kept(`status = 'rejected'`)).length, (await kept(`status = 'open'`)).length], [0, 2, CAP + 2]);
  assert.deepEqual(errors, []);
});

test('a session holds the files of one report, each with its size', async () => {
  const { from, session_token } = await session(stickers[1]);
  const link = async (content_type, size) => {
    const r = await fetch(`${api}/q/${stickers[1]}/upload-intent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': from, 'X-QR-Session': session_token }, body: JSON.stringify({ content_type, size }) }), body = await r.json();
    return r.ok ? new URL(body.upload_url).searchParams.get('X-Amz-SignedHeaders') : body.code;
  };
  assert.deepEqual([await link('image/jpeg'), await link('video/mp4', 100 * 2 ** 20), await link('image/jpeg', 9 * 2 ** 20)], ['qms_issue_invalid', 'qms_photo_too_large', 'qms_photo_too_large']);
  for (let i = 0; i < 3; i++) assert.match(await link('image/jpeg', 1000), /content-length/);
  assert.deepEqual([await link('image/jpeg', 1000), await link('video/mp4', 1000) !== 'qms_too_many_uploads', await link('video/mp4', 1000)], ['qms_too_many_uploads', true, 'qms_too_many_uploads']);
});
