/** The ground of the camps as the backend has it: the surveyed one of the catalogue, and what people have entered by hand. */
import type { components } from '../../api/schema';
import { SECTOR_CODE } from '../../api/places';
import type { Site } from '../../api/world';
import { area, dist, edges, inside, middle, onEdge, toLocal, type Pt } from '../place/geo';
import { NO_AREA, SECTORS, SURVEY, type Camp, type Country, type Ground, type Mark, type Parcel } from './data';

type Place = components['schemas']['CampPlace'];
/** Two boundaries are the same when no corner differs by more than this, in metres. */
const SAME = .05;
/** Countries that the catalogue does not have, one after the other. Red stays for the issues. */
const COLORS = ['#7C9CFF', '#5ED6A0', '#E8B04B', '#C3A6FF', '#6FD3E3', '#D6A184', '#A9C46C', '#E59AC2', '#8FB8C9', '#C9BE7A'];
const arabic = new Intl.DisplayNames('ar', { type: 'region', fallback: 'none' });
export const nameOf = (r: { name: string; country_code: string }): readonly [string, string] => { try { return [r.name, arabic.of(r.country_code) ?? r.name]; } catch { return [r.name, r.name]; } };
const digits = (s: string) => Number(s.replace(/\D/g, ''));
const near = (a: Pt, b: Pt) => dist(a, b) <= SAME;

/** Length and width along the longest side. */
function sides(ring: Pt[]): [number, number] {
  const [a, b] = edges(ring).reduce((p, q) => (dist(...q) > dist(...p) ? q : p)), t = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(t), s = Math.sin(t);
  const span = (l: number[]) => Math.max(...l) - Math.min(...l), u = span(ring.map(([x, z]) => x * c + z * s)), v = span(ring.map(([x, z]) => z * c - x * s));
  return [Math.max(u, v), Math.min(u, v)];
}
/** The parcels of a stored place. While they are still those of the catalogue, the same objects come back, so that nothing on the maps moves. */
export function parcelsOf(place: Place, sector: number, camp: number, name: string, old: readonly Parcel[]): Parcel[] {
  const at = (p: { lat: number; lng: number }): Pt => toLocal(sector, [p.lat, p.lng]), rings = place.parcels.map((r) => r.map(at)), gate = at(place.gate);
  const twin = (ring: Pt[]) => old.find((p) => p.ring.length === ring.length && p.ring.every((q, i) => near(q, ring[i]))), twins = rings.map(twin);
  if (old.length === rings.length && twins.every(Boolean) && near([old[0].gate.x, old[0].gate.y], gate)) return [...old];
  const own = rings.map((r) => dist(onEdge(gate, r).at, gate)), first = own.indexOf(Math.min(...own));
  return rings.map((ring, i): Parcel => {
    const [L, S] = sides(ring), { at: [x, y], rot } = onEdge(gate, ring);
    return { id: `${sector}:${name}:${i}`, camp, sector, area: area(ring), L, S, ring, holes: [], gate: (i !== first && twins[i]?.gate) || { x, y, angle: rot }, name, entered: true };
  }).sort((a, b) => +(b.id === `${sector}:${name}:${first}`) - +(a.id === `${sector}:${name}:${first}`));
}
const over = (a: Parcel, b: Parcel) => inside(middle(a.ring), b.ring) || inside(middle(b.ring), a.ring) || a.ring.some((q) => inside(q, b.ring)) || b.ring.some((q) => inside(q, a.ring));

/** The ground, and the index on the maps of every camp of the backend that has some. */
export function groundOf({ sectors, regions, camps }: Pick<Site, 'sectors' | 'regions' | 'camps'>): { ground: Ground; index: Map<string, number> } {
  const list: Camp[] = [...SURVEY.camps], lands: Country[] = SURVEY.countries.map((c) => ({ ...c, camps: [...c.camps] })), index = new Map<string, number>(), parcels: Parcel[] = [];
  const codes = SECTORS.map((s) => SECTOR_CODE[s]), sectorAt = new Map(sectors.map((s) => [s.id, codes.indexOf(s.code)])), home = new Map(regions.map((r) => [r.id, r]));
  const surveyedIn = (sector: number, camp: number) => SURVEY.parcels.filter((p) => p.sector === sector && p.camp === camp);
  for (const c of camps) {
    const sector = sectorAt.get(c.sector_id)!, region = home.get(c.region_id); if (!region) continue;
    let land = lands.findIndex((k) => k.code === region.country_code), camp = land < 0 ? -1 : lands[land].camps.find((i) => digits(list[i].code) === c.number) ?? -1;
    const old = camp < 0 || camp >= SURVEY.camps.length ? [] : surveyedIn(sector, camp);
    if (!c.place) { if (old.length) { index.set(c.id, camp); parcels.push(...old); } continue; }
    if (land < 0) { land = lands.length; lands.push({ key: region.country_code, code: region.country_code, name: nameOf(region), color: COLORS[(land - SURVEY.countries.length) % COLORS.length], camps: [], pilgrims: 0 }); }
    if (camp < 0) { camp = list.length; lands[land].camps.push(camp); list.push({ camp_no: c.number, code: c.name, country: lands[land].key, nationalities: [], pilgrims: 0, official_capacity: 0, class: 0, square: '', transport: '', developer: '', handover_doc_found: { mina: false, arafat: false }, mina: NO_AREA, arafat: NO_AREA }); }
    index.set(c.id, camp); parcels.push(...parcelsOf(c.place, sector, camp, c.name, old));
  }
  // The rest of the surveyed ground belongs to nobody, unless a camp that was entered by hand lies on it. A sector without any camp shows the survey.
  const rest = SURVEY.parcels.flatMap((p) => {
    if (parcels.includes(p)) return [];
    const here = parcels.filter((q) => q.sector === p.sector);
    if (!here.length) return [p];
    return here.some((q) => q.entered && over(p, q)) ? [] : [p.camp < 0 ? p : { ...p, camp: -1 }];
  });
  // In the order of the catalogue, then the new ones.
  const rank = new Map(SURVEY.parcels.map((p, i) => [p.id, i])), all = [...parcels, ...rest].sort((a, b) => (rank.get(a.id) ?? 1e6) - (rank.get(b.id) ?? 1e6));
  const filled = new Set(camps.flatMap((c) => (index.has(c.id) ? [c.region_id] : [])));
  const marks = regions.flatMap((r): Mark[] => { const sector = sectorAt.get(r.sector_id); if (!r.center || sector === undefined || filled.has(r.id)) return []; const [x, z] = toLocal(sector, [r.center.lat, r.center.lng]); return [{ sector, x, z, name: nameOf(r) }]; });
  return { ground: { camps: list, parcels: all, countries: lands, marks }, index };
}
