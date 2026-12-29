/**
 * npm run qr:load: the QR codes that the QR screen shows as created, made in a backend where they are missing: sectors,
 * regions, camps, tents and the things in a tent. The places have to be there first
 * (places:load, samples:load). Repeating it is safe: a code that exists stays as it is.
 *
 * Every code holds the web address of the backend's QR_PUBLIC_BASE_URL for good, so the load stops when that is not set.
 */
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'vite';
import { call, signIn } from './people.mjs';

/** Letters of the code to the kinds of the backend. */
const KIND = {
  AC: 'ac_unit', WP: 'water_point', FE: 'fire_extinguisher', WC: 'restroom_fixture', SHW: 'restroom_fixture', BS: 'restroom_fixture', SK: 'power_socket', LED: 'ceiling_light',
  SD: 'smoke_detector', SCR: 'screen', SPK: 'speaker', FAN: 'fan', MT: 'mosquito_trap', FR: 'fridge', CK: 'cooker',
};

/** Everything the screen shows as created, in the order of the places. */
export async function codes() {
  globalThis.window ??= { localStorage: { getItem: () => null, setItem: () => undefined }, addEventListener: () => undefined };
  const vite = await createServer({ root: join(import.meta.dirname, '..'), server: { middlewareMode: true, watch: null, ws: false }, logLevel: 'error', appType: 'custom' });
  try {
    const q = await vite.ssrLoadModule('/src/screens/qr/data.ts'), out = { places: [], things: [] };
    let tent = '';
    for (let i = 0; i < q.COUNT; i++) {
      const k = q.kindOf[i];
      if (k === 3) tent = q.codeOf(i);
      if (!q.made[i]) continue;
      if (k < q.PLACES) { out.places.push({ level: k, code: q.codeOf(i) }); continue; }
      out.things.push({ code: q.codeOf(i), tent, kind: KIND[q.KINDS[k].code], local: q.codeOf(i).split('/')[1], name: q.nameOf(i)[0] });
    }
    return out;
  } finally { await vite.close(); }
}

/** `done` holds the codes known to exist, `note` is told each new one. Stops by itself after `seconds`. */
export async function loadCodes(api, session, wanted, { done = new Set(), note = () => undefined, seconds = Infinity, perMinute = 1100, atOnce = 4 } = {}) {
  let who = await session(), renewing, next = 0;
  const gap = 60_000 / perMinute, end = Date.now() + seconds * 1000, tally = { made: 0, there: 0, left: 0 };
  const ask = async (method, path, body, fine = 0) => {
    for (let turn = 0; ; turn++) {
      const at = Math.max(Date.now(), next); next = at + gap;
      await new Promise((go) => setTimeout(go, at - Date.now()));
      const token = who.token, r = await call(api, method, `/api/v1/${path}`, { token, tenant: who.tenant, body }).catch((e) => ({ status: 0, body: String(e) }));
      if (r.status === 401 && turn < 4) { if (who.token === token) await (renewing ??= session().then((w) => { who = w; renewing = undefined; })); continue; }
      if ((r.status === 0 || r.status === 429 || r.status >= 500) && turn < 6) { await new Promise((go) => setTimeout(go, 2000 * (turn + 1))); continue; }
      if ((r.status < 200 || r.status >= 300) && r.status !== fine) throw new Error(`${method} ${path}: ${r.status} ${JSON.stringify(r.body)}`);
      return r;
    }
  };
  const all = async (path) => { const out = []; for (let after = ''; ;) { const { body: p } = await ask('GET', `${path}${path.includes('?') ? '&' : '?'}limit=200${after && `&after=${after}`}`); out.push(...p.items); if (!p.next_cursor) return out; after = p.next_cursor; } };
  const [sectors, regions, camps, tents] = await Promise.all(['sectors', 'regions', 'camps', 'tents'].map(all)), ids = new Map(), codeOf = new Map(sectors.map((s) => [s.id, s.code]));
  for (const s of sectors) ids.set(s.code, s.id);
  for (const r of regions) { const code = `${codeOf.get(r.sector_id)}-${r.code}`; codeOf.set(r.id, code); ids.set(code, r.id); }
  for (const c of camps) ids.set(`${codeOf.get(c.region_id)}-C${String(c.number).padStart(2, '0')}`, c.id);
  for (const t of tents) ids.set(t.code, t.id);
  const id = (code) => { const x = ids.get(code); if (!x) throw new Error(`${code} is not in the backend.`); return x; };

  let checked = false;
  const make = {
    place: async ({ level, code }) => {
      const r = level === 0 ? await ask('POST', 'qr/labels', { purpose: 'sector_ops', subject_id: id(code) }) : level === 1 ? await ask('POST', 'qr/labels', { purpose: 'region_ops', subject_id: id(code) }) : await ask('POST', `${level === 2 ? 'camps' : 'tents'}/${id(code)}/qr/ensure`);
      const label = r.body.items?.[0] ?? r.body.labels?.[0] ?? r.body;
      if (!checked && !/^https?:\/\//.test(label.payload_url)) throw new Error(`The codes would hold no address: ${label.payload_url}. Set QR_PUBLIC_BASE_URL in the backend first.`);
      checked = true;
      return true;
    },
  };
  /** All things of one tent in one call. When some of them exist, only the others are sent. */
  const tent = async (list) => {
    const path = `tents/${id(list[0].tent)}/assets`, send = (rows) => ask('POST', `${path}/import`, { assets: rows.map((x) => ({ kind: x.kind, local_code: x.local, name: x.name, notes: '' })) }, 409);
    let rows = list;
    if ((await send(rows)).status === 409) {
      const there = new Set((await ask('GET', path)).body.items.map((a) => a.local_code));
      rows = list.filter((x) => !there.has(x.local));
      if (rows.length && (await send(rows)).status === 409) throw new Error(`${list[0].tent} is being changed by someone else.`);
    }
    tally.made += rows.length; tally.there += list.length - rows.length;
    for (const x of list) { done.add(x.code); note(x.code); }
  };
  const run = async (list, how) => {
    const open = list.filter((x) => !done.has(x.code)); let at = 0;
    tally.there += list.length - open.length;
    const work = async () => { while (at < open.length && Date.now() < end) { const x = open[at++]; if (await how(x)) tally.made++; else tally.there++; done.add(x.code); note(x.code); } };
    // The first one alone: it shows whether the address is right.
    if (open.length && !checked && how === make.place) { const x = open[at++]; await how(x); tally.made++; done.add(x.code); note(x.code); }
    await Promise.all(Array.from({ length: atOnce }, work));
    tally.left += open.filter((x) => !done.has(x.code)).length;
  };
  await run(wanted.places, make.place);
  const open = wanted.things.filter((x) => !done.has(x.code)), byTent = [...Map.groupBy(open, (x) => x.tent).values()]; let at = 0;
  tally.there += wanted.things.length - open.length;
  await Promise.all(Array.from({ length: atOnce }, async () => { while (at < byTent.length && Date.now() < end) await tent(byTent[at++]); }));
  tally.left += byTent.slice(at).flat().length;
  return tally;
}

if (process.argv[1] === import.meta.filename) {
  const { HAJJ_API: api, HAJJ_USER: user, HAJJ_PASSWORD: password, HAJJ_TENANT: tenant = 'emaar', HAJJ_LIST: list = 'qr-made.txt', HAJJ_SECONDS: seconds } = process.env, wanted = await codes();
  console.log(`${wanted.places.length} places, ${wanted.things.length} things.`);
  if (process.argv.includes('--write')) {
    if (!api || !user || !password) { console.error('Set HAJJ_API, HAJJ_USER and HAJJ_PASSWORD.'); process.exit(1); }
    const done = new Set(existsSync(list) ? readFileSync(list, 'utf8').split('\n').filter(Boolean) : []);
    console.log(await loadCodes(api, async () => ({ tenant, token: await signIn(api, tenant, user, password) }), wanted, { done, note: (code) => appendFileSync(list, `${code}\n`), seconds: Number(seconds) || Infinity }));
  } else console.log('Nothing was written; add -- --write.');
}
