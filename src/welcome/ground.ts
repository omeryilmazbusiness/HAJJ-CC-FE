/** The places of the backend for the quick start: what each sector holds, and where the map of the catalogue shows it. */
import { useEffect, useState } from 'react';
import { readAll } from '../api/client';
import { roleOf } from '../api/users';
import { readPlaces } from '../api/world';
import { CAMPS, CATALOGUE, COUNTRIES } from '../screens/site/data';
import type { Text } from './words';

export interface Camp { id: string; name: string; sector: number; region: string; /** Index in the catalogue, or -1. */ spot: number; tents: number; pilgrims: number }
export interface Region { id: string; name: Text; sector: number; /** Two letters. */ code: string; camps: Camp[] }
export interface Ground { state: 'loading' | 'ready' | 'failed'; /** Ids of Arafat and Mina, as far as they exist. */ sectors: (string | undefined)[]; regions: Region[]; camps: Camp[]; /** Ids of those who work in the camps and above them. */ people: string[] }

/** The countries of the catalogue, in its order. */
const LANDS = ['IQ', 'MY', 'SY', 'RU', 'EG', 'KG', 'KZ', 'XK'];
const SECTORS = ['ARF', 'MNA'];
const arabic = new Intl.DisplayNames('ar', { type: 'region', fallback: 'none' });
const nameOf = (r: { name: string; country_code: string }): Text => {
  const land = LANDS.indexOf(r.country_code), known = land < 0 ? undefined : COUNTRIES[land].name;
  if (known?.[0] === r.name) return known;
  try { return [r.name, arabic.of(r.country_code) ?? r.name]; } catch { return [r.name, r.name]; }
};
const inCatalogue = (name: string, sector: number) => { const i = CAMPS.findIndex((c) => c.code === name); return i >= 0 && CATALOGUE.some((t) => t.camp === i && t.sector === sector) ? i : -1; };

async function load(): Promise<Ground> {
  const [places, users] = await Promise.all([readPlaces(true), readAll('/api/v1/users')]);
  const sectors = SECTORS.map((code) => places.sectors.find((s) => s.code === code)?.id), sums = new Map<string, { tents: number; pilgrims: number }>();
  for (const t of places.tents) { const s = sums.get(t.camp_id) ?? { tents: 0, pilgrims: 0 }; s.tents++; if (t.category === 'pilgrim_accommodation') s.pilgrims += t.max_capacity; sums.set(t.camp_id, s); }
  const camps = places.camps.map((c): Camp => { const sector = sectors.indexOf(c.sector_id); return { id: c.id, name: c.name, sector, region: c.region_id, spot: inCatalogue(c.name, sector), ...(sums.get(c.id) ?? { tents: 0, pilgrims: 0 }) }; })
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
  const rank = (code: string) => { const i = LANDS.indexOf(code); return i < 0 ? LANDS.length : i; };
  const regions = places.regions.map((r): Region => ({ id: r.id, name: nameOf(r), sector: sectors.indexOf(r.sector_id), code: r.country_code, camps: camps.filter((c) => c.region === r.id) }))
    .sort((a, b) => a.sector - b.sector || rank(a.code) - rank(b.code) || a.name[0].localeCompare(b.name[0]));
  return { state: 'ready', sectors, regions, camps, people: users.filter((u) => u.status !== 'disabled' && u.assignments.some((a) => roleOf(a.role_name))).map((u) => u.id) };
}

const NOTHING: Ground = { state: 'loading', sectors: [], regions: [], camps: [], people: [] };
export function useGround(): Ground & { retry: () => void } {
  const [ground, setGround] = useState(NOTHING), [turn, setTurn] = useState(0);
  useEffect(() => {
    let on = true; setGround(NOTHING);
    load().then((g) => { if (on) setGround(g); }, () => { if (on) setGround({ ...NOTHING, state: 'failed' }); });
    return () => { on = false; };
  }, [turn]);
  return { ...ground, retry: () => setTurn((n) => n + 1) };
}
