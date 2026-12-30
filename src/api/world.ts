/** Every place in the backend: the two sectors of the screens with their regions, the camps of the open season and their tents. A sector that somebody else has set up has no place on the screens. */
import { read, readAll } from './client';
import { SECTOR_CODE, seasonId } from './places';
import { Refusal } from './problems';

/** Without a season there are no camps. `early` takes that as it is; otherwise it is an error that says so. */
export async function readPlaces(early = false) {
  const camping = async () => readAll('/api/v1/camps', { season_id: await seasonId() });
  const [sectors, regions, camps, tents] = await Promise.all([
    readAll('/api/v1/sectors'), readAll('/api/v1/regions'), camping().catch((e: unknown) => { if (early && e instanceof Refusal) return []; throw e; }), read('/api/v1/tents/brief'),
  ]);
  const codes = Object.values(SECTOR_CODE), known = new Set(sectors.filter((s) => codes.includes(s.code)).map((s) => s.id));
  const inside = camps.filter((c) => known.has(c.sector_id)), ids = new Set(inside.map((c) => c.id));
  return { sectors: sectors.filter((s) => known.has(s.id)).sort((a, b) => a.code.localeCompare(b.code)), regions: regions.filter((r) => known.has(r.sector_id)), camps: inside, tents: tents.items.filter((t) => ids.has(t.camp_id)) };
}
export type Places = Awaited<ReturnType<typeof readPlaces>>;
