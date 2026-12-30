/** Every place in the backend: the two sectors of the screens with their regions, the camps of the open season and their tents. A sector that somebody else has set up has no place on the screens. */
import { read, readAll } from './client';
import { SECTOR_CODE, seasonId } from './places';
import { Refusal } from './problems';

/** Without a season there are no camps. `early` takes that as it is; otherwise it is an error that says so. */
export const readPlaces = (early = false) => placesWith(async () => (await read('/api/v1/tents/brief')).items, early);
/** The same, with where each tent stands on the map and what is in it. */
export const readSite = () => placesWith(async () => { const { sets, tents } = await read('/api/v1/tents/site'); return tents.map((t) => ({ ...t, items: sets[t.set] })); });
async function placesWith<T extends { camp_id: string }>(tenting: () => Promise<T[]>, early = false) {
  const camping = async () => readAll('/api/v1/camps', { season_id: await seasonId() });
  const [sectors, regions, camps, tents] = await Promise.all([
    readAll('/api/v1/sectors'), readAll('/api/v1/regions'), camping().catch((e: unknown) => { if (early && e instanceof Refusal) return []; throw e; }), tenting(),
  ]);
  const codes = Object.values(SECTOR_CODE), known = new Set(sectors.filter((s) => codes.includes(s.code)).map((s) => s.id));
  const inside = camps.filter((c) => known.has(c.sector_id)), ids = new Set(inside.map((c) => c.id));
  return { sectors: sectors.filter((s) => known.has(s.id)).sort((a, b) => a.code.localeCompare(b.code)), regions: regions.filter((r) => known.has(r.sector_id)), camps: inside, tents: tents.filter((t) => ids.has(t.camp_id)) };
}
export type Places = Awaited<ReturnType<typeof readPlaces>>;
export type Site = Awaited<ReturnType<typeof readSite>>;
