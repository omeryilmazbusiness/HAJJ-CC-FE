/** npm run places:load: the regions and camps of the Hajj 2027 catalogue, added to a backend where they are missing, and what each camp is planned for and where it lies, where nobody has said it yet. Nothing else is changed or removed. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { call, signIn } from './people.mjs';

/** Country in the catalogue, name of the region, ISO codes. */
const LANDS = [['Irak', 'Iraq', 'IQ', 'IRQ'], ['Malezya', 'Malaysia, Brunei', 'MY', 'MYS'], ['Suriye', 'Syria', 'SY', 'SYR'], ['Rusya', 'Russia', 'RU', 'RUS'], ['Mısır', 'Egypt', 'EG', 'EGY'], ['Kırgızistan', 'Kyrgyzstan', 'KG', 'KGZ'], ['Kazakistan', 'Kazakhstan', 'KZ', 'KAZ'], ['Kosova', 'Kosovo, Montenegro', 'XK', 'XKX']];

/** What the catalogue says about a camp in one sector, in the words of the backend. */
const planOf = (c, key) => ({
  pilgrims: c.pilgrims, official_places: c.official_capacity, package_class: c.class, ground_m2: Math.round(c[key].area_m2), square: c.square,
  transport: { Klasik: 'regular', Mekik: 'shuttle' }[c.transport] ?? '', built_by: { Kidana: 'kidana', 'Yüklenici': 'contractor' }[c.developer] ?? '', handover_paper: c.handover_doc_found[key],
});
/** The fixed point of each sector and the metres of one degree there, as in src/screens/place/geo.ts. */
const FROM = { a: { lat: 21.356, lng: 39.9845, n: 110734.65, e: 103655.69 }, m: { lat: 21.418, lng: 39.8915, n: 110748.2, e: 103630.28 } };
/** The surveyed ground of a camp, in degrees. A camp with several parcels has the gate of the first one. */
function placeOf(P, c, key) {
  const own = P.filter((p) => p.k === c.code && p.r === (key === 'a' ? 'arafat' : 'mina')), f = FROM[key], geo = (x, z) => ({ lat: f.lat - z / f.n, lng: f.lng + x / f.e });
  return own.length ? { parcels: own.map((p) => p.p.map(([x, z]) => geo(x, z))), gate: geo(own[0].g.x, own[0].g.y), source: 'plan' } : undefined;
}
const said = (plan) => Object.values(plan).some(Boolean);

export async function loadPlaces(api, who, write) {
  const { C, T, P } = JSON.parse(readFileSync(join(import.meta.dirname, '../src/screens/site/catalogue.json'), 'utf8'));
  const ask = async (method, path, body) => {
    const r = await call(api, method, path, { token: who.token, tenant: who.tenant, body });
    if (r.status >= 300) throw new Error(`${method} ${path} ${JSON.stringify(body ?? '')}: ${r.status} ${JSON.stringify(r.body)}`);
    return r.body;
  };
  const all = async (path) => { const out = []; for (let after = ''; ;) { const p = await ask('GET', `/api/v1/${path}${path.includes('?') ? '&' : '?'}limit=200${after && `&after=${after}`}`); out.push(...p.items); if (!p.next_cursor) return out; after = p.next_cursor; } };
  const seasons = await all('seasons'), season = seasons.find((s) => s.status === 'active') ?? seasons.filter((s) => s.status === 'planned').sort((a, b) => a.year - b.year)[0];
  const sectors = await all('sectors'), regions = await all('regions');
  if (!season) throw new Error('There is no open season.');
  const camps = await all(`camps?season_id=${season.id}`), done = { season: season.name, regions: [], camps: [], plans: [], grounds: [], tents: 0, present: 0 };
  /** Every tent keeps its place on the maps and gets the same place in degrees. */
  let standing;
  const ground = async (camp, place, key) => {
    standing ??= (await ask('GET', '/api/v1/tents/site')).tents.filter((t) => t.position);
    const f = FROM[key], tents = standing.filter((t) => t.camp_id === camp.id).map((t) => ({ id: t.id, coordinates: { lat: f.lat - t.position[2] / f.n, lng: f.lng + t.position[0] / f.e }, position: t.position, rotation_y_deg: t.rotation_y_deg }));
    done.tents += tents.length;
    if (write) await ask('PUT', `/api/v1/camps/${camp.id}/place`, { ...place, tents });
  };
  for (const [code, key] of [['ARF', 'a'], ['MNA', 'm']]) {
    const sector = sectors.find((s) => s.code === code);
    if (!sector) throw new Error(`The sector ${code} is missing.`);
    const here = new Set(T.filter((t) => t[1] === key).map((t) => t[2]));
    for (const [land, name, country_code, place] of LANDS) {
      const own = C.filter((c) => c.country === land && here.has(c.code));
      if (!own.length) continue;
      let region = regions.find((r) => r.sector_id === sector.id && r.code === place);
      if (region) done.present++; else { done.regions.push(`${code}-${place}`); if (write) region = await ask('POST', '/api/v1/regions', { sector_id: sector.id, code: place, name, country_code }); }
      for (const c of own) {
        const number = Number(c.code.replace('/', '')), plan = planOf(c, key === 'a' ? 'arafat' : 'mina'), at = placeOf(P, c, key), old = region && camps.find((x) => x.region_id === region.id && x.number === number);
        if (old) {
          done.present++;
          if (!said(old.plan)) { done.plans.push(`${code}-${place}-C${number}`); if (write) await ask('PUT', `/api/v1/camps/${old.id}/plan`, plan); }
          if (!old.place && at) { done.grounds.push(`${code}-${place}-C${number}`); await ground(old, at, key); }
          continue;
        }
        done.camps.push(`${code}-${place}-C${number}`);
        if (write) await ask('POST', '/api/v1/camps', { region_id: region.id, season_id: season.id, number, name: c.code, plan, place: at });
      }
    }
  }
  return done;
}

if (process.argv[1] === import.meta.filename) {
  const { HAJJ_API: api, HAJJ_USER: user, HAJJ_PASSWORD: password, HAJJ_TENANT: tenant = 'emaar' } = process.env, write = process.argv.includes('--write');
  if (!api || !user || !password) { console.error('Set HAJJ_API, HAJJ_USER and HAJJ_PASSWORD.'); process.exit(1); }
  const d = await loadPlaces(api, { tenant, token: await signIn(api, tenant, user, password) }, write);
  console.log(`${d.season}: ${d.present} already there, ${d.regions.length} regions, ${d.camps.length} camps, the plans of ${d.plans.length} camps and the ground of ${d.grounds.length} camps with ${d.tents} tents ${write ? 'added' : 'missing. Nothing was written; add -- --write'}.`);
  if (!write) console.log([...d.regions, ...d.camps, ...d.plans.map((x) => `${x}:plan`), ...d.grounds.map((x) => `${x}:ground`)].join(' '));
}
