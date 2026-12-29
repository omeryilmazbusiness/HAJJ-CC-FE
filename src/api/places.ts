/** Sectors, regions, camps and tents in the backend. */
import { create, read, remove, update } from './client';
import type { components } from './schema';
import { alpha3 } from './countries';
import { Refusal, unlessGone } from './problems';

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

/** Only the name: the country is part of the code on every printed sticker of the region. */
export async function renameRegion(r: { sector: string; country: string; was: string; name: string }) {
  const id = await regionId(r.sector, r.country, r.was), { code, country_code } = await read('/api/v1/regions/{id}', undefined, { id });
  return update('/api/v1/regions/{id}', { code, country_code, name: r.name }, { id });
}

const digits = (number: string) => Number(number.replace('/', ''));
/** A camp is known by a number such as 21/56. Its place code leaves the slash out, as on the stickers (C2156). */
export async function createCamp(c: { sector: string; region: { country: string; name: string }; number: string }) {
  const [region_id, season_id] = await Promise.all([regionId(c.sector, c.region.country, c.region.name), seasonId()]);
  return create('/api/v1/camps', { region_id, season_id, number: digits(c.number), name: c.number });
}

/** Only the way it is written, such as 2/156 for 21/56: the digits are on the stickers. */
export const renameCamp = async (c: Parameters<typeof campId>[0], name: string) => update('/api/v1/camps/{id}', { name }, { id: await campId(c) });

type Tent = components['schemas']['TentAttributes'];
export interface NewTent { number: number; name: string; use: 'pilgrim' | 'service' | 'kitchen' | 'dining' | 'wc'; places: number; status: Tent['status']; width: number; length: number }

export async function campId(c: { sector: string; region: { country: string; name: string }; number: string }): Promise<string> {
  const found = (await read('/api/v1/camps', { region_id: await regionId(c.sector, c.region.country, c.region.name), limit: 200 })).items.find((x) => x.number === digits(c.number));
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
/** What the form says of a tent. A pilgrim tent takes service class and grade from `like`; without it, it is standard with grade C. */
const fields = (x: NewTent, like?: { service_class?: string | null; quality_grade?: string | null }): Tent => ({
  number: x.number, name: x.name, status: x.status, dimensions: { width_m: x.width, length_m: x.length, area_sqm: x.width * x.length },
  ...(x.use === 'pilgrim'
    ? { audience: 'private', category: 'pilgrim_accommodation', service_class: (like?.service_class ?? 'standard') as Tent['service_class'], quality_grade: (like?.quality_grade ?? 'C') as Tent['quality_grade'], ...(x.places ? { max_capacity: x.places } : {}) }
    // The backend asks for a capacity: 1 stands for "not known". Shared tents are open day and night.
    : { audience: 'public', category: SHARED[x.use], public_kind: SHARED[x.use], max_capacity: x.places || 1, service_hours: { opens_at: '00:00', closes_at: '00:00' } }),
});
/** The form does not ask for service class and grade: a new pilgrim tent takes those of the pilgrim tents of its camp. */
const likeIn = async (camp_id: string) => (await tentsOf(camp_id)).find((x) => x.audience === 'private');

/** Adds tents to a camp, all or none, and returns their ids by number. */
export async function createTents(camp: Parameters<typeof campId>[0], tents: NewTent[]): Promise<Map<number, string>> {
  const camp_id = await campId(camp), like = tents.some((x) => x.use === 'pilgrim') ? await likeIn(camp_id) : undefined, rows = tents.map((x) => fields(x, like));
  if (rows.length === 1) return new Map([[rows[0].number, (await create('/api/v1/tents', { camp_id, ...rows[0] })).id]]);
  await create('/api/v1/camps/{id}/tents/import', { tents: rows }, { id: camp_id });
  // They are stored. When only this answer is lost, the person must not be told to try again.
  return new Map((await tentsOf(camp_id).catch(() => [])).map((x) => [x.number, x.id]));
}

/** Changes what the form holds. Everything else of the tent stays as it is, unless it belongs to the old use. */
export async function changeTent(camp: Parameters<typeof campId>[0], was: NewTent['use'], x: NewTent): Promise<void> {
  const id = await tentId(camp, x.number), now = await read('/api/v1/tents/{id}', undefined, { id }), same = was === x.use;
  const { id: _i, sector_id: _s, region_id: _r, camp_id, code: _c, in_scope: _o, created_at: _a, updated_at: _u, components: parts, service_class: _sc, quality_grade: _q, public_kind: _p, max_capacity: _m, service_hours, ...rest } = now;
  const next = fields(x, x.use !== 'pilgrim' ? undefined : now.audience === 'private' ? now : await likeIn(camp_id));
  await update('/api/v1/tents/{id}', {
    ...rest, ...next, ...(same && service_hours ? { service_hours } : {}),
    // The backend tells dining tents and kitchens apart no more than toilets from cabins: an unchanged use keeps its words.
    ...(same ? { category: now.category, ...(now.public_kind ? { public_kind: now.public_kind } : {}) } : {}),
    dimensions: { ...now.dimensions, ...next.dimensions },
    components: parts.map(({ component, contractor_id, handover_status }) => ({ component, contractor_id, handover_status })),
  } as Tent, { id });
}

/** Only an empty place can be removed. Its QR stickers stop working with it. A record made here is known by its id, so that a second try after a lost answer finds it removed; a sample is looked up. */
type Known = { id: string };
const known = async ({ id }: Known, look: () => Promise<string>) => ({ id: /^[\da-f]{8}-/.test(id) ? id : await look() });
export const removeRegion = async (r: Known & { sector: string; country: string; name: string }) => unlessGone(remove('/api/v1/regions/{id}', await known(r, () => regionId(r.sector, r.country, r.name))));
export const removeCamp = async (c: Known & Parameters<typeof campId>[0]) => unlessGone(remove('/api/v1/camps/{id}', await known(c, () => campId(c))));
export const removeTent = async (x: Known & { camp: Parameters<typeof campId>[0]; number: number }) => unlessGone(remove('/api/v1/tents/{id}', await known(x, () => tentId(x.camp, x.number))));
