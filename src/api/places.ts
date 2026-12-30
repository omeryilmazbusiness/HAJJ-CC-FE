/** Sectors, regions, camps and tents in the backend. */
import { create, read, readAll, remove, update } from './client';
import type { components } from './schema';
import { alpha3 } from './countries';
import { Refusal, unlessGone } from './problems';

/** Place codes of the two sectors, the first part of every QR code. */
export const SECTOR_CODE: Record<string, string> = { Arafat: 'ARF', Mina: 'MNA' };

export async function sectorId(name: string): Promise<string> {
  const found = (await read('/api/v1/sectors')).items.find((s) => s.code === SECTOR_CODE[name]);
  if (!found) throw new Refusal([`${name} is not set up in the system yet.`, `لم يتم إعداد قطاع ${name === 'Mina' ? 'منى' : 'عرفات'} في النظام بعد.`]);
  return found.id;
}

/** The season that is worked on: the active one, before that the first one planned. */
export async function seasonId(): Promise<string> {
  const all = (await read('/api/v1/seasons')).items, found = all.find((s) => s.status === 'active') ?? all.filter((s) => s.status === 'planned').sort((a, b) => a.year - b.year)[0];
  if (!found) throw new Refusal(['There is no open season in the system yet.', 'لا يوجد موسم مفتوح في النظام بعد.']);
  return found.id;
}

/** Degrees. */
export type GeoPoint = components['schemas']['GeoPoint'];
/** The boundary of a camp, its gate, and where both come from. */
export type CampPlace = components['schemas']['CampPlace'];
/** `country` is the two-letter code that the person types; the place code has three letters, as on the stickers (ARF-IRQ). */
export async function createRegion(r: { sector: string; name: string; country: string; center?: GeoPoint }) {
  const code = alpha3(r.country);
  if (!code) throw new Refusal([`There is no country with the code ${r.country}.`, `لا توجد دولة بالرمز ${r.country}.`]);
  return create('/api/v1/regions', { sector_id: await sectorId(r.sector), code, name: r.name, country_code: r.country, ...(r.center && { center: r.center }) });
}

/** Only the name: the country is part of the code on every printed sticker of the region. */
export async function renameRegion(id: string, name: string) {
  const { code, country_code } = await read('/api/v1/regions/{id}', undefined, { id });
  return update('/api/v1/regions/{id}', { code, country_code, name }, { id });
}

/** Where a region lies. Its extent follows from its camps. */
export const setCenter = (id: string, center: GeoPoint) => update('/api/v1/regions/{id}/center', center, { id });

const digits = (number: string) => Number(number.replace('/', ''));
/** What a camp is planned for in its sector: 0 and '' mean "not known". */
export type CampPlan = components['schemas']['CampPlan'];
/** A camp is known by a number such as 21/56. Its place code leaves the slash out, as on the stickers (C2156). */
export async function createCamp(region_id: string, number: string, plan: CampPlan, place?: CampPlace) {
  return create('/api/v1/camps', { region_id, season_id: await seasonId(), number: digits(number), name: number, plan, ...(place && { place }) });
}
export const setPlan = (id: string, plan: CampPlan) => update('/api/v1/camps/{id}/plan', plan, { id });

/** Only the way it is written, such as 2/156 for 21/56: the digits are on the stickers. */
export const renameCamp = (id: string, name: string) => update('/api/v1/camps/{id}', { name }, { id });

/** Where a tent stands: in degrees, and on the maps in metres with its turn. */
export interface Standing { lat: number; lng: number; x: number; z: number; deg: number }
/** Replaces the place of a camp and moves some of its tents, all or nothing. */
export const setPlace = (id: string, place: CampPlace, moved: (Standing & { id: string })[]) => update('/api/v1/camps/{id}/place', { ...place, tents: moved.map((t) => ({ id: t.id, coordinates: { lat: t.lat, lng: t.lng }, position: [t.x, 0, t.z], rotation_y_deg: t.deg })) }, { id });

type Tent = components['schemas']['TentAttributes'];
export interface NewTent { number: number; name: string; use: 'pilgrim' | 'service' | 'kitchen' | 'dining' | 'wc'; places: number; status: Tent['status']; width: number; length: number; at?: Standing }

const tentsOf = (camp_id: string) => readAll('/api/v1/tents', { camp_id });

/** The five uses of the screens, in the words of the backend. */
const SHARED = { kitchen: 'food', dining: 'food', wc: 'toilet', service: 'other' } as const;
/** The backend has one word for kitchens and dining tents, so what stands in them tells them apart. */
const SEATS = { dining: 'Dining tables', kitchen: 'None' } as const;
/** The other way round. The tents of the catalogue name their model, such as A-DIN20. */
export const useOf = (x: { category: string; model_ref: string; seating_or_sleeping_type: string }): NewTent['use'] => (
  x.category === 'pilgrim_accommodation' ? 'pilgrim' : x.category === 'toilet' ? 'wc' : x.category !== 'food' ? 'service'
    : x.seating_or_sleeping_type === SEATS.dining || (x.seating_or_sleeping_type !== SEATS.kitchen && x.model_ref.includes('-DIN')) ? 'dining' : 'kitchen');
/** What the form says of a tent. A pilgrim tent takes service class and grade from `like`; without it, it is standard with grade C. */
const fields = (x: NewTent, like?: { service_class?: string | null; quality_grade?: string | null }): Tent => ({
  number: x.number, name: x.name, status: x.status, ...(x.width > 0 && { dimensions: { width_m: x.width, length_m: x.length, area_sqm: x.width * x.length } }),
  ...(x.at && { coordinates: { lat: x.at.lat, lng: x.at.lng }, scene_3d: { position: [x.at.x, 0, x.at.z], rotation_y_deg: x.at.deg } }),
  ...((x.use === 'dining' || x.use === 'kitchen') && { structure: { seating_or_sleeping_type: SEATS[x.use] } }),
  ...(x.use === 'pilgrim'
    ? { audience: 'private', category: 'pilgrim_accommodation', service_class: (like?.service_class ?? 'standard') as Tent['service_class'], quality_grade: (like?.quality_grade ?? 'C') as Tent['quality_grade'], ...(x.places ? { max_capacity: x.places } : {}) }
    // The backend asks for a capacity: 1 stands for "not known". Shared tents are open day and night.
    : { audience: 'public', category: SHARED[x.use], public_kind: SHARED[x.use], max_capacity: x.places || 1, service_hours: { opens_at: '00:00', closes_at: '00:00' } }),
});
/** The form does not ask for service class and grade: a new pilgrim tent takes those of the pilgrim tents of its camp. */
const likeIn = async (camp_id: string) => (await tentsOf(camp_id)).find((x) => x.audience === 'private');

/** Adds tents to a camp, all or none, and returns their ids by number. */
export async function createTents(camp_id: string, tents: NewTent[]): Promise<Map<number, string>> {
  const like = tents.some((x) => x.use === 'pilgrim') ? await likeIn(camp_id) : undefined, rows = tents.map((x) => fields(x, like));
  if (rows.length === 1) return new Map([[rows[0].number, (await create('/api/v1/tents', { camp_id, ...rows[0] })).id]]);
  await create('/api/v1/camps/{id}/tents/import', { tents: rows }, { id: camp_id });
  // They are stored. When only this answer is lost, the person must not be told to try again.
  return new Map((await tentsOf(camp_id).catch(() => [])).map((x) => [x.number, x.id]));
}

/** The numbers that are taken in a camp: after an answer that got lost, they say what has arrived. */
export const numbersIn = async (camp_id: string) => new Set((await tentsOf(camp_id)).map((x) => x.number));

/** Changes what the form holds. Everything else of the tent stays as it is, unless it belongs to the old use. */
export async function changeTent(id: string, was: NewTent['use'], x: NewTent): Promise<void> {
  const now = await read('/api/v1/tents/{id}', undefined, { id }), same = was === x.use;
  const { id: _i, sector_id: _s, region_id: _r, camp_id, code: _c, in_scope: _o, created_at: _a, updated_at: _u, components: parts, service_class: _sc, quality_grade: _q, public_kind: _p, max_capacity: _m, service_hours, ...rest } = now;
  const next = fields(x, x.use !== 'pilgrim' ? undefined : now.audience === 'private' ? now : await likeIn(camp_id));
  await update('/api/v1/tents/{id}', {
    ...rest, ...next, ...(same && service_hours ? { service_hours } : {}),
    // The backend tells dining tents and kitchens apart no more than toilets from cabins: an unchanged use keeps its words.
    ...(same ? { category: now.category, ...(now.public_kind ? { public_kind: now.public_kind } : {}) } : {}),
    dimensions: { ...now.dimensions, ...next.dimensions },
    ...(now.structure || next.structure ? { structure: { ...now.structure, ...(same ? {} : { seating_or_sleeping_type: '', ...next.structure }) } } : {}),
    components: parts.map(({ component, contractor_id, handover_status }) => ({ component, contractor_id, handover_status })),
  } as Tent, { id });
}

/** Only an empty place can be removed. Its QR stickers stop working with it. */
export const removeRegion = (id: string) => unlessGone(remove('/api/v1/regions/{id}', { id }));
export const removeCamp = (id: string) => unlessGone(remove('/api/v1/camps/{id}', { id }));
export const removeTent = (id: string) => unlessGone(remove('/api/v1/tents/{id}', { id }));

/** Replaces the list of what stands in a tent. */
export const setItems = (id: string, items: Record<string, number>) => update('/api/v1/tents/{id}/items', { items }, { id });
/** Who holds which part of the tent, and how far the handover is. Everything else of the tent stays as it is. */
export type Parts = NonNullable<Tent['components']>;
export async function setParts(id: string, components: Parts): Promise<void> {
  const { id: _i, sector_id: _s, region_id: _r, camp_id: _p, code: _c, in_scope: _o, created_at: _a, updated_at: _u, components: _was, ...rest } = await read('/api/v1/tents/{id}', undefined, { id });
  // What the tent does not say comes back as null, and is left out of what is sent.
  await update('/api/v1/tents/{id}', { ...Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== null)), components } as Tent, { id });
}
