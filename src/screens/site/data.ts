/**
 * The real camps of Hajj 2027 for the tent map. The ground, the camps with their official figures and the plans of the tents come
 * from catalogue.json and world.json (terrain, roads and neighbours at the same coordinates). The tents themselves, what
 * stands in them and what a camp is planned for come from the backend (live.ts); the catalogue only holds the ones that the opening film shows.
 */
import type { components } from '../../api/schema';
import type { Sector } from '../../dc/types';
import { LINE, isOpen, type Issue } from '../qms/issues';
import CAT from './catalogue.json';
import WORLD from './world.json';

/** English, Arabic */
export type Text = readonly [string, string];
export type Kind = 'pilgrim' | 'service' | 'kitchen' | 'dining' | 'wc' | 'unassigned';
export type Item = [type: string, x: number, y: number, w: number, l: number];
export interface Template { id: string; kind: Kind; w: number; l: number; wall_h: number; ridge_h?: number; capacity: number; sleeping?: 'sofa' | 'bunk'; bed_w?: number; bed_l?: number; levels?: number; aisle?: number; corridor?: number; rooms?: { id: string; x: number; y: number; w: number; l: number }[]; items: Item[] }
export interface Area { tents_total: number; tents: Partial<Record<Kind, number>>; area_m2: number; tent_area_m2: number; open_area_m2: number; m2_per_pilgrim_tent: number; m2_per_pilgrim_parcel: number; capacity: number; placed: number; shortfall: number; equipment_totals: Record<string, number>; camp_level: Record<string, number>; corridor_rules: { shade_min_pct: number; mist_fan_max_spacing_m: number; ip55_outlet_max_spacing_m: number; led_max_spacing_m: number; grass_mm: number; wifi: boolean } }
export interface Camp { camp_no: number; code: string; country: string; nationalities: { country: string; pilgrims: number }[]; pilgrims: number; official_capacity: number; class: number; square: string; transport: string; developer: string; handover_doc_found: { mina: boolean; arafat: boolean }; mina: Area; arafat: Area }
export interface Parcel { id: string; camp: number; sector: number; area: number; L: number; S: number; ring: [number, number][]; holes: [number, number][][]; gate: { x: number; y: number; angle: number }; name: string }
export interface Tent { id: string; sector: number; /** Index into CAMPS, or -1 for the parcel without an owner. */ camp: number; x: number; z: number; w: number; l: number; rot: number; kind: Kind; tpl: Template | null; pilgrims: number; eq: Record<string, number>; number: number;
  /** Only for a tent of the backend. */ live?: { id: string; campId: string; /** As the camp is written there. */ camp: string; region: string; status: string };
  /** It has no place on the map: added by hand, so nobody has surveyed it. */ loose?: boolean }

export const SECTORS: readonly Sector[] = ['Arafat', 'Mina'];
export const SECTOR_NAMES: readonly Text[] = [['Arafat', 'عرفات'], ['Mina', 'منى']];
const KEYS = ['arafat', 'mina'] as const;

export const CAMPS = CAT.C as unknown as Camp[];
const campIndex = new Map(CAMPS.map((c, i) => [c.code, i]));
export const TEMPLATES = CAT.TPL as unknown as Record<string, Template>;
// The catalogue gives no roof for the Arafat toilet blocks; they get the ridge of the other Arafat tents.
Object.values(TEMPLATES).forEach((t) => { if (t.id[0] === 'A') t.ridge_h ??= 4.5; });
export const PARCELS: Parcel[] = (CAT.P as any[]).map((p) => ({ id: p.id, camp: campIndex.get(p.k) ?? -1, sector: p.r === 'mina' ? 1 : 0, area: p.a, L: p.L, S: p.S, ring: p.p, holes: p.h, gate: p.g, name: p.k }));
export const CATALOGUE: readonly Tent[] = (CAT.T as any[]).map(([id, r, k, x, z, w, l, rot, kind, tpl, n, e]) => ({ id, sector: r === 'm' ? 1 : 0, camp: campIndex.get(k) ?? -1, x, z, w, l, rot, kind, tpl: tpl ? TEMPLATES[tpl] : null, pilgrims: n, eq: (CAT.E as any[])[e], number: +id.slice(-3) }));
/** The tents that the maps show: those of the catalogue until live.ts has read the backend. Only live.ts changes it. */
export let TENTS: Tent[] = [...CATALOGUE];
const digitsOf = (code: string) => Number(code.replace(/\D/g, ''));
/** The camp of the catalogue by its number in the backend, where 21/56 is 2156; -1 when it is not in there. */
export const campBy = (number: number) => CAMPS.findIndex((c) => digitsOf(c.code) === number);
const spot = (sector: number, camp: number, number: number) => `${sector}|${camp}|${number}`;
const SURVEYED = new Map(CATALOGUE.map((t) => [spot(t.sector, t.camp, t.number), t]));
/** The same tent in the catalogue. */
export const surveyed = (sector: number, camp: number, number: number) => (camp < 0 ? undefined : SURVEYED.get(spot(sector, camp, number)));
const stale = new Set<() => void>();
/** Runs when the maps get other tents: for what was worked out from them. */
export const onTents = (f: () => void) => { stale.add(f); };
/** What a camp is planned for in one sector. 0 and '' mean that nobody has said it. */
export type Plan = components['schemas']['CampPlan'];
const BLANK: Plan = { pilgrims: 0, official_places: 0, package_class: 0, ground_m2: 0, square: '', transport: '', built_by: '', handover_paper: false };
let plans: Map<number, Plan>[] | undefined;
/** As the backend has it. The opening film shows the figures of the catalogue. */
export function planned(camp: number, sector: number): Plan {
  if (plans) return plans[sector].get(camp) ?? BLANK;
  const c = CAMPS[camp], key = KEYS[sector];
  return { pilgrims: c.pilgrims, official_places: c.official_capacity, package_class: c.class, ground_m2: c[key].area_m2, square: c.square, transport: c.transport === 'Mekik' ? 'shuttle' : 'regular', built_by: c.developer === 'Kidana' ? 'kidana' : c.developer === 'Yüklenici' ? 'contractor' : '', handover_paper: c.handover_doc_found[key] };
}
const per = (m2: number, people: number) => (people ? m2 / people : 0);
let areas: Area[][] | undefined;
/** The figures of a camp that follow from its tents; the rules for the whole camp stay those of the catalogue. */
function areaFrom(camp: number, sector: number, own: readonly Tent[]): Area {
  const base = CAMPS[camp][KEYS[sector]], tents: Area['tents'] = {}, m2 = (l: readonly Tent[]) => l.reduce((a, t) => a + t.w * t.l, 0), sleep = own.filter((t) => t.kind === 'pilgrim');
  own.forEach((t) => { tents[t.kind] = (tents[t.kind] ?? 0) + 1; });
  const placed = sleep.reduce((a, t) => a + t.pilgrims, 0), { pilgrims, ground_m2 } = planned(camp, sector);
  return { ...base, tents, tents_total: own.length, placed, shortfall: Math.max(0, pilgrims - placed), tent_area_m2: m2(own), area_m2: ground_m2, open_area_m2: Math.max(0, ground_m2 - m2(own)), m2_per_pilgrim_parcel: per(ground_m2, pilgrims), m2_per_pilgrim_tent: per(m2(sleep), pilgrims) };
}
/** Puts other tents on the maps, and the plans of their camps by sector; without a list, those of the catalogue. */
export function showTents(list?: Tent[], of?: Map<number, Plan>[]) {
  TENTS = list ?? [...CATALOGUE]; plans = list && of;
  areas = list && SECTORS.map((_, s) => { const own = new Map<number, Tent[]>(); list.forEach((t) => { if (t.sector === s) own.set(t.camp, [...own.get(t.camp) ?? [], t]); }); return CAMPS.map((_c, i) => areaFrom(i, s, own.get(i) ?? [])); });
  at = findable();
  stale.forEach((f) => f());
}
/** Other things stand in one tent. Nothing on the maps moves. */
export const refit = (i: number, eq: Record<string, number>) => { TENTS[i] = { ...TENTS[i], eq }; };
export const areaOf = (camp: number, sector: number) => areas?.[sector][camp] ?? CAMPS[camp][KEYS[sector]];
/** Whether a quantity is taken from a document (true) or assumed, and the clause it comes from. */
export const SOURCE = CAT.SRC as unknown as Record<string, [boolean, string]>;

export interface Country { key: string; name: Text; color: string; camps: number[]; pilgrims: number }
const NAMES: [string, string, string, string][] = [
  ['Irak', 'Iraq', 'العراق', '#8BC34A'],
  ['Malezya', 'Malaysia, Brunei', 'ماليزيا وبروناي', '#B8C4D0'],
  ['Suriye', 'Syria', 'سوريا', '#38A9F0'],
  ['Rusya', 'Russia', 'روسيا', '#B06BE0'],
  ['Mısır', 'Egypt', 'مصر', '#F0893A'],
  ['Kırgızistan', 'Kyrgyzstan', 'قيرغيزستان', '#F2DC3E'],
  ['Kazakistan', 'Kazakhstan', 'كازاخستان', '#2BB9C9'],
  ['Kosova', 'Kosovo, Montenegro', 'كوسوفو والجبل الأسود', '#D978B8'],
];
export const COUNTRIES: Country[] = NAMES.map(([key, en, ar, color]) => {
  const camps = CAMPS.flatMap((c, i) => (c.country === key ? [i] : []));
  return { key, name: [en, ar], color, camps, pilgrims: camps.reduce((a, i) => a + CAMPS[i].pilgrims, 0) };
});
export const countryOf = (camp: number) => COUNTRIES.findIndex((c) => c.camps.includes(camp));

export const KINDS: Record<Kind, { name: Text; color: string }> = {
  pilgrim: { name: ['Pilgrim tents', 'خيام الحجاج'], color: '#F4F1EA' },
  service: { name: ['Service: office, first aid, prayer', 'الخدمات: مكتب، إسعاف، مصلى'], color: '#4C9BE8' },
  kitchen: { name: ['Kitchens', 'المطابخ'], color: '#C08A58' },
  dining: { name: ['Dining halls', 'قاعات الطعام'], color: '#F0A63C' },
  wc: { name: ['Toilet blocks', 'دورات المياه'], color: '#5CC0BE' },
  unassigned: { name: ['Not assigned', 'غير مخصصة'], color: '#8A94A3' },
};
export const KIND_ORDER = Object.keys(KINDS) as Kind[];
export const KIND_ONE: Record<Kind, Text> = {
  pilgrim: ['Pilgrim tent', 'خيمة حجاج'], service: ['Service tent', 'خيمة خدمات'], kitchen: ['Kitchen', 'مطبخ'], dining: ['Dining hall', 'قاعة طعام'], wc: ['Toilet block', 'دورة مياه'], unassigned: ['Not assigned', 'غير مخصصة'],
};
/** What kind of tent it is, in one line. */
export const typeName = (t: Template): Text => {
  if (t.kind === 'pilgrim') {
    if (t.sleeping === 'bunk') return ['Bunk beds on two levels', 'أسرّة بطابقين'];
    const cm = Math.round((t.bed_w ?? 0) * 100), wide = (t.aisle ?? 0) > 1;
    return t.id[0] === 'M' ? [`Sofa beds ${cm} cm`, `أسرّة أريكة ${cm} سم`] : [`Sofa beds ${cm} cm, ${wide ? 'wide' : 'tight'} layout`, `أسرّة أريكة ${cm} سم، ترتيب ${wide ? 'واسع' : 'متقارب'}`];
  }
  if (t.kind === 'service') return ['Office, first aid, prayer room', 'مكتب، إسعاف، مصلى'];
  if (t.kind === 'kitchen') return [`Kitchen unit ${t.w * t.l} m²`, `وحدة مطبخ ${t.w * t.l} م²`];
  if (t.kind === 'dining') return [`${t.capacity} seats`, `${t.capacity} مقعدًا`];
  return ['Placeholder: existing blocks still to be counted', 'مؤقت: يلزم حصر الدورات القائمة'];
};
export const ROOMS: Record<string, Text> = { office: ['Customer office', 'مكتب خدمة العملاء'], first_aid: ['First aid', 'غرفة الإسعاف'], prayer: ['Prayer room', 'المصلى'] };

/** Everything that can stand in a tent: name, and the rule in the documents that gives the number. */
export const THINGS: Record<string, { name: Text; rule?: Text }> = {
  shell: { name: ['Tent shell', 'هيكل الخيمة'] },
  door: { name: ['Doors', 'الأبواب'] },
  sofa_beds: { name: ['Sofa beds', 'أسرّة أريكة'], rule: ['1 per pilgrim', '١ لكل حاج'] },
  bunk_beds: { name: ['Bunk beds, two levels', 'أسرّة بطابقين'], rule: ['at least 70 × 175 cm, with drawer', 'لا يقل عن ٧٠ × ١٧٥ سم مع درج'] },
  pillow_blanket_sets: { name: ['Pillow and blanket sets', 'أطقم وسائد وبطانيات'], rule: ['1 per pilgrim', '١ لكل حاج'] },
  shoe_shelf_pairs: { name: ['Shoe shelf, pairs', 'رف أحذية، أزواج'], rule: ['by the door, 1 pair per pilgrim', 'عند الباب، زوج لكل حاج'] },
  sockets_220v_usb: { name: ['220 V + USB sockets', 'مقابس ٢٢٠ فولت + USB'], rule: ['by class of the camp', 'حسب فئة المخيم'] },
  ac_split_24000btu: { name: ['Split AC, 24,000 BTU', 'مكيف سبليت ٢٤٬٠٠٠ وحدة'], rule: ['1 per 32, 24 or 16 m²', '١ لكل ٣٢ أو ٢٤ أو ١٦ م²'] },
  cooling_btu: { name: ['Cooling needed, BTU', 'التبريد المطلوب، وحدة'], rule: ['350, 450 or 550 BTU per m³', '٣٥٠ أو ٤٥٠ أو ٥٥٠ وحدة لكل م³'] },
  ac_package_60000btu: { name: ['Package AC, 60,000 BTU', 'مكيف مجمّع ٦٠٬٠٠٠ وحدة'], rule: ['cooling needed ÷ 60,000', 'التبريد المطلوب ÷ ٦٠٬٠٠٠'] },
  carpet_m2: { name: ['Carpet, m²', 'سجاد، م²'], rule: ['the whole floor', 'كامل الأرضية'] },
  carpet_mm: { name: ['Carpet thickness, mm', 'سماكة السجاد، مم'], rule: ['at least 6, 10 or 13', 'لا تقل عن ٦ أو ١٠ أو ١٣'] },
  bins_50l: { name: ['Pedal bin, 50 L', 'حاوية بدواسة ٥٠ لترًا'], rule: ['1 at each entrance', '١ عند كل مدخل'] },
  bins_10l: { name: ['Bin, 10 L', 'سلة ١٠ لترات'], rule: ['1 per 16 m²', '١ لكل ١٦ م²'] },
  mosquito_traps: { name: ['Mosquito trap', 'مصيدة بعوض'], rule: ['1 up to 200 m²', '١ حتى ٢٠٠ م²'] },
  screen_65in: { name: ['65 inch screen', 'شاشة ٦٥ بوصة'] },
  speakers: { name: ['Speakers', 'مكبرات صوت'], rule: ['at least 1 per 100 m²', '١ على الأقل لكل ١٠٠ م²'] },
  electric_fans: { name: ['Electric fan', 'مروحة كهربائية'], rule: ['1 per 200 pilgrims', '١ لكل ٢٠٠ حاج'] },
  led_panels_600: { name: ['LED panel 60 × 60, 3000K', 'لوح LED ٦٠ × ٦٠، ٣٠٠٠K'], rule: ['1 per 8 or 10 m²', '١ لكل ٨ أو ١٠ م²'] },
  fire_extinguishers: { name: ['Fire extinguishers', 'طفايات حريق'], rule: ['2 per tent', '٢ لكل خيمة'] },
  smoke_detectors: { name: ['Smoke detectors', 'كواشف دخان'], rule: ['1 per 50 m²', '١ لكل ٥٠ م²'] },
  desks: { name: ['Desks', 'مكاتب'] }, med_beds: { name: ['Medical beds', 'أسرّة طبية'], rule: ['2 per camp', '٢ لكل مخيم'] }, stretchers: { name: ['Stretchers', 'نقالات'], rule: ['2 per camp', '٢ لكل مخيم'] },
  wheelchairs: { name: ['Wheelchairs', 'كراسي متحركة'], rule: ['2 per camp', '٢ لكل مخيم'] }, fridge_first_aid: { name: ['First aid fridge', 'ثلاجة الإسعاف'], rule: ['1 per camp', '١ لكل مخيم'] },
  wc_cabins: { name: ['Toilet cabins', 'مراحيض'] }, wc_accessible: { name: ['Accessible cabin', 'مرحاض لذوي الإعاقة'] }, showers: { name: ['Showers', 'أدشاش'] }, basins: { name: ['Basins', 'مغاسل'], rule: ['4 on each 2.5 m counter', '٤ على كل منضدة ٢٫٥ م'] },
  urinals_if_male_block: { name: ['Urinals, in a men’s block', 'مباول في دورة الرجال'], rule: ['Egypt only: 4 per block', 'مصر فقط: ٤ لكل دورة'] }, seats: { name: ['Seats', 'مقاعد'] },
  wall: { name: ['Partition walls', 'جدران فاصلة'] }, chair: { name: ['Chairs', 'كراسي'] }, cabinet: { name: ['Cabinet', 'خزانة'] }, shelf: { name: ['Shelf', 'رف'] }, prayer_rows: { name: ['Prayer area', 'منطقة الصلاة'] }, mihrab: { name: ['Mihrab', 'محراب'] },
  cook: { name: ['Cookers', 'مواقد'] }, prep: { name: ['Preparation counters', 'مناضد تحضير'] }, sink: { name: ['Sink', 'حوض'] }, fridge: { name: ['Fridges', 'ثلاجات'] }, table: { name: ['Tables', 'طاولات'] }, bench: { name: ['Benches', 'مقاعد طويلة'] },
  ramp: { name: ['Ramp', 'منحدر'] }, hvac: { name: ['Air handling unit', 'وحدة معالجة الهواء'] }, ac: { name: ['Air conditioner', 'مكيف'] },
  gates: { name: ['Main gate', 'البوابة الرئيسية'] }, entrance_led_sign: { name: ['LED sign at the entrance', 'لوحة LED عند المدخل'] }, entrance_mist_fans: { name: ['Mist fans at the entrance', 'مراوح رذاذ عند المدخل'] }, entrance_screen_65in: { name: ['65 inch screen at the entrance', 'شاشة ٦٥ بوصة عند المدخل'] },
  glass_door_fridges_1400l: { name: ['Glass door fridges, 1,400 L', 'ثلاجات بباب زجاجي ١٬٤٠٠ لتر'] }, ice_cream_freezers_800l: { name: ['Ice cream freezers, 800 L', 'مجمدات مثلجات ٨٠٠ لتر'] }, water_heaters_50l: { name: ['Water heaters, 50 L', 'سخانات مياه ٥٠ لترًا'] },
  water_dispenser: { name: ['Water dispensers', 'برادات المياه'] },
  plumbers: { name: ['Plumber, 24 hours', 'سبّاك، ٢٤ ساعة'] }, ac_technicians: { name: ['AC technician, 24 hours', 'فني تكييف، ٢٤ ساعة'] }, electricians: { name: ['Electrician, 24 hours', 'كهربائي، ٢٤ ساعة'] },
};
/** The backend takes any word for a thing; one that is not known here is shown as it is. */
export const thing = (key: string): { name: Text; rule?: Text } => THINGS[key] ?? { name: [key.replaceAll('_', ' '), key.replaceAll('_', ' ')] };
/** Item on the plan to the line of the equipment list that counts it. */
export const lineOf = (type: string, t: Tent): string => {
  const map: Record<string, string> = { sofa: 'sofa_beds', bunk: 'bunk_beds', shoes: 'shoe_shelf_pairs', screen: 'screen_65in', speaker: 'speakers', desk: 'desks', med_bed: 'med_beds', stretcher: 'stretchers', wheelchair: 'wheelchairs', wc: 'wc_cabins', wc_access: 'wc_accessible', shower: 'showers', basin: 'basins', table: 'seats', bench: 'seats' };
  if (type === 'ac') return t.eq.ac_split_24000btu ? 'ac_split_24000btu' : t.eq.ac_package_60000btu ? 'ac_package_60000btu' : 'ac';
  if (type === 'fridge') return t.kind === 'service' ? 'fridge_first_aid' : 'fridge';
  return map[type] ?? type;
};
export interface Row { key: string; count: number; /** From a document, assumed, only drawn on the plan, or entered by a person. */ src: 'doc' | 'assumed' | 'plan' | 'own'; rule?: Text }
/** Everything in the tent, in the order of the catalogue, then what only the plan shows. */
export function rowsOf(t: Tent): Row[] {
  if (t.live) {
    // The backend holds the whole list. Where a number is still that of the catalogue, so is its source.
    const twin = surveyed(t.sector, t.camp, t.number), was = new Map(twin?.kind === t.kind ? rowsOf(twin).map((r) => [r.key, r]) : []), order = Object.keys(SOURCE), rank = (k: string) => { const i = order.indexOf(k); return i < 0 ? order.length : i; };
    return Object.entries(t.eq).sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b)).map(([key, count]) => { const old = was.get(key); return { key, count, src: old?.count === count ? old.src : 'own', rule: thing(key).rule }; });
  }
  if (!t.tpl) return [];
  const rows: Row[] = [];
  const drawn = new Map<string, number>();
  t.tpl.items.forEach((i) => drawn.set(i[0], (drawn.get(i[0]) ?? 0) + 1));
  const order = Object.keys(SOURCE).filter((k) => t.eq[k]);
  order.forEach((k) => rows.push({ key: k, count: t.eq[k], src: SOURCE[k][0] ? 'doc' : 'assumed', rule: THINGS[k].rule }));
  drawn.forEach((n, type) => { const k = lineOf(type, t); if (!t.eq[k] && !['screen'].includes(type)) rows.push({ key: k, count: n, src: 'plan' }); });
  return rows;
}

/* ---------- surroundings ---------- */
export interface Poi { kind: string; name: Text; x: number; z: number }
export interface Kit { shade: number[]; mist: number[]; led: number[]; open: number; share: number }
interface WorldArea { dem: { x: number; z: number; s: number; nx: number; nz: number; base: number; h: string }; ground: Record<string, number[]>; roads: [number, number, string][]; names: [string, string | null, number, number, number, number, number][]; near: string; blocks: number[][]; kit: Record<string, Kit>; poi: [string, string, string, number, number][] }
export const areaWorld = (sector: number) => (WORLD as unknown as Record<string, WorldArea>)[KEYS[sector]];
export const shorts = (b64: string) => { const s = atob(b64), n = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) n[i] = s.charCodeAt(i); return new Int16Array(n.buffer); };
export const POIS: Poi[][] = [0, 1].map((s) => areaWorld(s).poi.map(([kind, en, ar, x, z]) => ({ kind, name: [en, ar], x, z })));
export const PLACES: { id: string; kinds: string; name: Text; icon: string; color: string }[] = [
  { id: 'h', kinds: 'h', name: ['Hospitals and health centres', 'المستشفيات والمراكز الصحية'], icon: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z', color: '#5EEAD4' },
  { id: 'c', kinds: 'c', name: ['Civil defence and police', 'الدفاع المدني والشرطة'], icon: 'M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6z', color: '#93C5FD' },
  { id: 'i', kinds: 'i', name: ['Pilgrim guidance', 'إرشاد الحجاج'], icon: 'M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11zM12 8v.1M12 11v4', color: '#C4B5FD' },
  { id: 'w', kinds: 'w', name: ['Public toilets', 'دورات المياه العامة'], icon: 'M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z', color: '#7DD3FC' },
  { id: 'p', kinds: 'ptm', name: ['Mosques, station, landmarks', 'المساجد والمحطة والمعالم'], icon: 'M4 21V11a8 8 0 0116 0v10M9 21v-6a3 3 0 016 0v6M12 3V1', color: '#FCD34D' },
];

/* ---------- QMS issues ---------- */
const findable = () => new Map(TENTS.map((t, i) => [`${t.sector}|${t.live?.camp ?? CAMPS[t.camp]?.code}|${t.number}`, i]));
let at = findable();
/** The tent on the maps that the issue is in, or -1 when it is not there. */
export const tentOf = (x: Issue) => at.get(`${SECTORS.indexOf(x.zone as Sector)}|${x.camp}|${x.tent}`) ?? -1;
/** For each tent with open issues the most urgent one, which holds the rest in `others`. */
export type IssueMap = ReadonlyMap<number, Issue>;
const RANK = { critical: 0, high: 1, medium: 2 };
export function openIssues(issues: readonly Issue[]): IssueMap {
  const tents = new Map<number, Issue[]>();
  for (const x of issues) { const t = isOpen(x) ? tentOf(x) : -1; if (t >= 0) tents.set(t, [...tents.get(t) ?? [], x]); }
  return new Map([...tents].sort((a, b) => a[0] - b[0]).map(([t, own]) => { const [first, ...others] = own.sort((a, b) => RANK[a.priority] - RANK[b.priority] || a.reported - b.reported); return [t, { ...first, others }]; }));
}
/** The issue of a tent and the others with it. */
export const allOf = (issue?: Issue): readonly Issue[] => (issue ? [issue, ...issue.others ?? []] : []);
export const countIssues = (issues: IssueMap, tents: readonly number[]) => tents.reduce((n, t) => n + allOf(issues.get(t)).length, 0);
/** The line of the equipment list that the issue concerns. */
export const issueLine = (issue: Issue, t: Tent): string => (issue.item === 'ac_unit' ? lineOf('ac', t) : issue.item === 'fridge' ? lineOf('fridge', t) : LINE[issue.item] ?? 'shell');

export const digits = (s: string | number) => String(s).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);
export const words = (lang: 'en' | 'ar') => {
  const ar = lang === 'ar';
  const T = (en: string, a: string) => (ar ? a : en);
  const N = (v: string | number) => (ar ? digits(v).replace(/%/g, '٪').replace(/(?<=[٠-٩]),(?=[٠-٩])/g, '٬').replace(/(?<=[٠-٩])\.(?=[٠-٩])/g, '٫') : String(v));
  const X = (t: Text) => t[ar ? 1 : 0];
  const n = (v: number, d = 0) => N(v.toLocaleString('en-US', { maximumFractionDigits: d }));
  return {
    ar, T, N, X, n,
    camp: (c: number) => (c < 0 ? T('No camp name', 'بلا اسم مخيم') : `${T('Camp', 'مخيم')} ${N(CAMPS[c].code)}`),
    tent: (i: number) => `${T('Tent', 'خيمة')} ${N(TENTS[i].number)}`,
    place: (i: number) => { const { camp: c, live } = TENTS[i]; return c < 0 ? (live ? `${live.region}${T(', camp ', '، مخيم ')}${N(live.camp)}` : T('Parcel without a camp name', 'قطعة بلا اسم مخيم')) : `${X(COUNTRIES[countryOf(c)].name)}${T(', camp ', '، مخيم ')}${N(CAMPS[c].code)}`; },
  };
};
export type Words = ReturnType<typeof words>;
