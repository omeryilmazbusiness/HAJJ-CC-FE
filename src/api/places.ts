/** Sectors, regions, camps and tents in the backend. */
import { create, read } from './client';
import type { components } from './schema';
import { alpha3 } from './countries';
import { Refusal } from './problems';

/** Place codes of the two sectors, the first part of every QR code. */
const SECTOR_CODE: Record<string, string> = { Arafat: 'ARF', Mina: 'MNA' };

export async function sectorId(name: string): Promise<string> {
  const found = (await read('/api/v1/sectors')).items.find((s) => s.code === SECTOR_CODE[name]);
  if (!found) throw new Refusal([`${name} is not set up in the system yet.`, `لم يتم إعداد قطاع ${name === 'Mina' ? 'منى' : 'عرفات'} في النظام بعد.`]);
  return found.id;
}

/** A sector has far fewer regions than one page holds. */
export async function regionId(sector: string, country: string, name: string): Promise<string> {
  const found = (await read('/api/v1/regions', { sector_id: await sectorId(sector), limit: 200 })).items.find((r) => r.country_code === country);
  if (!found) throw new Refusal([`The region ${name} is not set up in the system yet.`, `لم يتم إعداد هذه المنطقة في النظام بعد: ${name}.`]);
  return found.id;
}

/** The season that is worked on: the active one, before that the first one planned. */
async function seasonId(): Promise<string> {
  const all = (await read('/api/v1/seasons')).items, found = all.find((s) => s.status === 'active') ?? all.filter((s) => s.status === 'planned').sort((a, b) => a.year - b.year)[0];
  if (!found) throw new Refusal(['There is no open season in the system yet.', 'لا يوجد موسم مفتوح في النظام بعد.']);
  return found.id;
}

/** `country` is the two-letter code that the person types; the place code has three letters, as on the stickers (ARF-IRQ). */
export async function createRegion(r: { sector: string; name: string; country: string }) {
  const code = alpha3(r.country);
  if (!code) throw new Refusal([`There is no country with the code ${r.country}.`, `لا توجد دولة بالرمز ${r.country}.`]);
  return create('/api/v1/regions', { sector_id: await sectorId(r.sector), code, name: r.name, country_code: r.country });
}

/** A camp is known by a number such as 21/56. Its place code leaves the slash out, as on the stickers (C2156). */
export async function createCamp(c: { sector: string; region: { country: string; name: string }; number: string }) {
  const [region_id, season_id] = await Promise.all([regionId(c.sector, c.region.country, c.region.name), seasonId()]);
  return create('/api/v1/camps', { region_id, season_id, number: Number(c.number.replace('/', '')), name: c.number });
}

type Tent = components['schemas']['TentAttributes'];
export interface NewTent { number: number; name: string; use: 'pilgrim' | 'service' | 'kitchen' | 'dining' | 'wc'; places: number; status: Tent['status']; width: number; length: number }

export async function campId(c: { sector: string; region: { country: string; name: string }; number: string }): Promise<string> {
  const found = (await read('/api/v1/camps', { region_id: await regionId(c.sector, c.region.country, c.region.name), limit: 200 })).items.find((x) => x.name === c.number);
  if (!found) throw new Refusal([`Camp ${c.number} is not set up in the system yet.`, `لم يتم إعداد المخيم ${c.number} في النظام بعد.`]);
  return found.id;
}
export async function tentId(camp: Parameters<typeof campId>[0], number: number): Promise<string> {
  const found = (await tentsOf(await campId(camp))).find((x) => x.number === number);
  if (!found) throw new Refusal([`Tent ${number} of camp ${camp.number} is not set up in the system yet.`, `لم يتم إعداد الخيمة ${number} في المخيم ${camp.number} في النظام بعد.`]);
  return found.id;
}
async function tentsOf(camp_id: string) {
  const out: components['schemas']['Tent'][] = [];
  for (let after: string | undefined; ;) {
    const page = await read('/api/v1/tents', { camp_id, limit: 200, ...(after ? { after } : {}) });
    out.push(...page.items);
    if (!page.next_cursor) return out;
    after = page.next_cursor;
  }
}

/** The five uses of the screens, in the words of the backend. */
const SHARED = { kitchen: 'food', dining: 'food', wc: 'toilet', service: 'other' } as const;
/**
 * Adds tents to a camp, all or none, and returns their ids by number. The form does not ask for service class and grade: a
 * pilgrim tent takes those of the pilgrim tents of its camp, and is standard with grade C when it is the first.
 */
export async function createTents(camp: Parameters<typeof campId>[0], tents: NewTent[]): Promise<Map<number, string>> {
  const camp_id = await campId(camp), like = tents.some((x) => x.use === 'pilgrim') ? (await tentsOf(camp_id)).find((x) => x.audience === 'private') : undefined;
  const rows = tents.map((x): Tent => ({
    number: x.number, name: x.name, status: x.status, dimensions: { width_m: x.width, length_m: x.length, area_sqm: x.width * x.length },
    ...(x.use === 'pilgrim'
      ? { audience: 'private', category: 'pilgrim_accommodation', service_class: (like?.service_class ?? 'standard') as Tent['service_class'], quality_grade: (like?.quality_grade ?? 'C') as Tent['quality_grade'], ...(x.places ? { max_capacity: x.places } : {}) }
      // The backend asks for a capacity: 1 stands for "not known". Shared tents are open day and night.
      : { audience: 'public', category: SHARED[x.use], public_kind: SHARED[x.use], max_capacity: x.places || 1, service_hours: { opens_at: '00:00', closes_at: '00:00' } }),
  }));
  if (rows.length === 1) return new Map([[rows[0].number, (await create('/api/v1/tents', { camp_id, ...rows[0] })).id]]);
  await create('/api/v1/camps/{id}/tents/import', { tents: rows }, { id: camp_id });
  // They are stored. When only this answer is lost, the person must not be told to try again.
  return new Map((await tentsOf(camp_id).catch(() => [])).map((x) => [x.number, x.id]));
}
