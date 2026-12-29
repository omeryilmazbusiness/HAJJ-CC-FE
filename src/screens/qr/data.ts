/**
 * Every QR code that the camps need: one for each sector, region, camp and tent, and one for each thing in a tent that can
 * break down. The places and the codes that exist come from the backend; how many things a tent needs comes from the Hajj 2027
 * catalogue, which knows no water dispensers: DISPENSERS holds the assumed number.
 */
import type { IconName } from '../../shell/icons';
import { useOf } from '../../api/places';
import type { Places } from '../../api/world';
import { REGION_CODES, SECTOR_CODES } from '../../shell/settings/code';
import { CAMPS, COUNTRIES, KIND_ONE, SECTOR_NAMES, TENTS, rowsOf, type Kind as TentKind, type Tent, type Text } from '../site/data';

export interface Kind { code: string; name: Text; many: Text; icon: IconName; /** Lines of the equipment list. */ keys: readonly string[] }
const K = (code: string, en: string, ar: string, icon: IconName, keys: string, enMany = `${en}s`, arMany = ar): Kind => ({ code, name: [en, ar], many: [enMany, arMany], icon, keys: keys.split(' ').filter(Boolean) });
/** The first four are the places. The letters are explained in the code guide (ITEM_CODES). */
export const KINDS: readonly Kind[] = [
  K('', 'Sector', 'قطاع', 'arafat', '', 'Sectors', 'القطاعات'), K('', 'Region', 'منطقة', 'region', '', 'Regions', 'المناطق'), K('', 'Camp', 'مخيم', 'camp', '', 'Camps', 'المخيمات'), K('', 'Tent', 'خيمة', 'mina', '', 'Tents', 'الخيام'),
  K('AC', 'Air conditioner', 'مكيف هواء', 'aircon', 'ac_split_24000btu ac_package_60000btu ac hvac', undefined, 'المكيفات'),
  K('WP', 'Water dispenser', 'برادة مياه', 'water', 'water_dispenser', undefined, 'برادات المياه'),
  K('SK', 'Power socket', 'مقبس كهرباء', 'socket', 'sockets_220v_usb', undefined, 'مقابس الكهرباء'),
  K('LED', 'Ceiling light', 'إضاءة السقف', 'bulb', 'led_panels_600', undefined, 'إضاءة السقف'),
  K('SD', 'Smoke detector', 'كاشف دخان', 'bell', 'smoke_detectors', undefined, 'كواشف الدخان'),
  K('FE', 'Fire extinguisher', 'طفاية حريق', 'extinguisher', 'fire_extinguishers', undefined, 'طفايات الحريق'),
  K('SCR', 'Screen', 'شاشة', 'screen', 'screen_65in', undefined, 'الشاشات'),
  K('SPK', 'Speaker', 'مكبر صوت', 'sound', 'speakers', undefined, 'مكبرات الصوت'),
  K('FAN', 'Fan', 'مروحة', 'cooling', 'electric_fans', undefined, 'المراوح'),
  K('MT', 'Mosquito trap', 'مصيدة بعوض', 'open', 'mosquito_traps', undefined, 'مصائد البعوض'),
  K('FR', 'Fridge', 'ثلاجة', 'company', 'fridge fridge_first_aid', undefined, 'الثلاجات'),
  K('CK', 'Cooker', 'موقد', 'fire', 'cook', undefined, 'المواقد'),
  K('WC', 'Toilet cabin', 'مرحاض', 'toilet', 'wc_cabins wc_accessible', undefined, 'المراحيض'),
  K('SHW', 'Shower', 'دش', 'water', 'showers', undefined, 'الأدشاش'),
  K('BS', 'Basin', 'مغسلة', 'tap', 'basins sink', undefined, 'المغاسل'),
];
export const PLACES = 4;
/** What the pilgrims cannot do without in the heat: cooling and drinking water. It comes first everywhere. */
export const CRITICAL: readonly number[] = [4, 5];
export const isCritical = (kind: number) => kind === 4 || kind === 5;
/** Water dispensers in one tent of each kind. ASSUMED until the real numbers are known; everything else follows from here. */
const DISPENSERS: Partial<Record<TentKind, number>> = { pilgrim: 1, dining: 1, service: 1 };
const BY_LINE = new Map(KINDS.flatMap((k, i) => k.keys.map((x) => [x, i] as const)));

const BY_CODE = new Map(KINDS.map((k, i) => [k.code, i]));

const two = (n: number) => String(n).padStart(2, '0'), three = (n: number) => String(n).padStart(3, '0');
const digits = (camp: number) => Number(CAMPS[camp].code.replace('/', ''));
const CATALOGUE = new Map(TENTS.filter((t) => t.camp >= 0).map((t) => [`${t.sector} ${digits(t.camp)} ${t.number}`, t]));
/** What stands in a tent: the catalogue says it, and for a tent that is not in there, one of the same use and, if there is one, the same size. */
function contents(sector: number, camp: number, x: Places['tents'][number], use: TentKind): Tent | undefined {
  const own = CATALOGUE.get(`${sector} ${camp} ${x.number}`);
  if (own?.kind === use) return own;
  const alike = TENTS.filter((t) => t.sector === sector && t.kind === use && t.tpl);
  return alike.find((t) => t.w === x.width_m && t.l === x.length_m) ?? alike[0];
}

/* All codes in one row, each place followed by what is in it: the things of a tent stand right behind the tent, and so on. */
interface Place { code: string; /** Of a camp, in the backend. */ id?: string; name: Text; use?: TentKind; like?: Tent }
let places: Place[] = [], refOf = new Int32Array(0);
export let COUNT = 0, kindOf = new Uint8Array(0), parentOf = new Int32Array(0), endOf = new Int32Array(0);
export let ROOTS: number[] = [];
/** 0: not created, 1: created, 2: created just now. */
export let made = new Uint8Array(0);
let days = new Map<string, string>();

/** `codes`: those that exist, with the day they were created. */
export function build(world: Places, codes: Map<string, string>) {
  const kinds: number[] = [], parents: number[] = [], refs: number[] = [], ends: number[] = [], roots: number[] = [];
  places = []; days = codes;
  const add = (kind: number, parent: number, ref: number) => { kinds.push(kind); parents.push(parent); refs.push(ref); ends.push(0); return kinds.length - 1; };
  const put = (kind: number, parent: number, p: Place) => { places.push(p); return add(kind, parent, places.length - 1); };
  const close = (i: number) => { ends[i] = kinds.length; };
  /** A thing that has a code beyond the number that the catalogue knows, such as a second fan, is there too. */
  const extra = new Map<string, Map<number, number>>();
  for (const code of codes.keys()) {
    const [tent, thing] = code.split('/'), [, letters, n] = /^([A-Z]+)-(\d+)$/.exec(thing ?? '') ?? [], kind = letters ? BY_CODE.get(letters) : undefined;
    if (kind === undefined) continue;
    const most = extra.get(tent) ?? new Map<number, number>(); most.set(kind, Math.max(most.get(kind) ?? 0, Number(n))); extra.set(tent, most);
  }
  const group = <T,>(l: readonly T[], k: (x: T) => string) => { const out = new Map<string, T[]>(); for (const x of l) { const at = out.get(k(x)); if (at) at.push(x); else out.set(k(x), [x]); } return out; };
  const regions = group(world.regions, (r) => r.sector_id), camps = group(world.camps, (c) => c.region_id), tents = group(world.tents, (t) => t.camp_id);
  for (const s of world.sectors) {
    const at = SECTOR_CODES.indexOf(s.code), sector = put(0, -1, { code: s.code, name: SECTOR_NAMES[at] });
    roots.push(sector);
    for (const r of (regions.get(s.id) ?? []).sort((a, b) => a.name.localeCompare(b.name))) {
      const land = COUNTRIES[REGION_CODES.indexOf(r.code)]?.name, regionCode = `${s.code}-${r.code}`;
      const region = put(1, sector, { code: regionCode, name: [r.name, land?.[0] === r.name ? land[1] : r.name] });
      for (const c of (camps.get(r.id) ?? []).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }))) {
        const campCode = `${regionCode}-C${two(c.number)}`, camp = put(2, region, { code: campCode, id: c.id, name: [`Camp ${c.name}`, `مخيم ${c.name}`] });
        for (const x of (tents.get(c.id) ?? []).sort((a, b) => a.number - b.number)) {
          const code = `${campCode}-T${three(x.number)}`, use = useOf(x), like = contents(at, c.number, x, use), tent = put(3, camp, { code, name: [`Tent ${three(x.number)}`, `خيمة ${three(x.number)}`], use, like }), count = new Map<number, number>();
          [...(like ? rowsOf(like) : []).map((l) => [l.key, l.count] as const), ['water_dispenser', DISPENSERS[use] ?? 0] as const].forEach(([key, n]) => { const k = BY_LINE.get(key); if (k !== undefined && n) count.set(k, (count.get(k) ?? 0) + n); });
          extra.get(code)?.forEach((n, k) => count.set(k, Math.max(count.get(k) ?? 0, n)));
          [...count].sort((a, b) => a[0] - b[0]).forEach(([k, n]) => { for (let u = 1; u <= n; u++) ends[add(k, tent, u)] = kinds.length; });
          close(tent);
        }
        close(camp);
      }
      close(region);
    }
    close(sector);
  }
  COUNT = kinds.length; ROOTS = roots;
  kindOf = Uint8Array.from(kinds); parentOf = Int32Array.from(parents); endOf = Int32Array.from(ends); refOf = Int32Array.from(refs);
  made = new Uint8Array(COUNT);
  for (let i = 0; i < COUNT; i++) if (codes.has(codeOf(i))) made[i] = 1;
}
/** The next one beside it is where this one ends. */
export const childrenOf = (i: number) => { const out: number[] = []; for (let c = i + 1; c < endOf[i]; c = endOf[c]) out.push(c); return out; };
/** From the sector down to the code itself. */
export const pathOf = (i: number) => { const out: number[] = []; for (let x = i; x >= 0; x = parentOf[x]) out.unshift(x); return out; };

/** The camp and the number of the tent that a thing or a tent is in. */
export function tentAt(i: number): { camp: string; number: number } | undefined {
  let at = i;
  while (kindOf[at] > 3) at = parentOf[at];
  return kindOf[at] === 3 ? { camp: places[refOf[parentOf[at]]].id!, number: Number(places[refOf[at]].code.split('-T')[1]) } : undefined;
}
export const codeOf = (i: number): string => (kindOf[i] < PLACES ? places[refOf[i]].code : `${codeOf(parentOf[i])}/${KINDS[kindOf[i]].code}-${two(refOf[i])}`);
export const nameOf = (i: number): Text => {
  if (kindOf[i] < PLACES) return places[refOf[i]].name;
  const n = two(refOf[i]), [en, ar] = KINDS[kindOf[i]].name;
  return [`${en} ${n}`, `${ar} ${n}`];
};
export const noteOf = (i: number): Text | undefined => { const use = kindOf[i] === 3 && places[refOf[i]].use; return use ? KIND_ONE[use] : undefined; };
export const numberOf = (i: number) => two(refOf[i]);
export const lineOf = (i: number) => { const k = KINDS[kindOf[i]], t = places[refOf[parentOf[i]]].like; return k.keys.find((x) => t?.eq[x]) ?? k.keys[k.keys.length - 1]; };


/** The day a code was created. */
export const madeOn = (i: number) => (made[i] === 2 ? new Date() : new Date(`${days.get(codeOf(i))}T12:00`));

/* ---------- filter ---------- */
/** Running totals over all codes that fit the kind and the words: `all` of them, and those that exist. Any place is one subtraction. */
export interface Totals { fits: Uint8Array; all: Int32Array; made: Int32Array }
export type Only = 'all' | 'made' | 'missing';
/** -1: every kind, -2: every thing in a tent that is not critical, otherwise the index in KINDS. */
export function totals(kind: number, typed: string): Totals {
  const fits = new Uint8Array(COUNT).fill(1), all = new Int32Array(COUNT + 1), done = new Int32Array(COUNT + 1);
  const words = typed.replace(/[٠-٩]/g, (x) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(x))).trim().toLowerCase().split(/\s+/).filter(Boolean);
  for (const word of words) {
    const hit = new Uint8Array(COUNT), slash = /^\d+\/\d+$/.test(word) ? -1 : word.indexOf('/'), left = slash < 0 ? word : word.slice(0, slash), right = slash < 0 ? word : word.slice(slash + 1);
    const names = KINDS.map((k, i) => i >= PLACES && [...k.name, ...k.many].some((n) => n.toLowerCase().includes(word)));
    for (let i = 0; i < COUNT; i++) {
      const k = kindOf[i];
      if (k < PLACES) {
        const n = nameOf(i), camp = k === 2 && n[0].endsWith(` ${word}`);
        if (slash < 0 && (camp || codeOf(i).toLowerCase().includes(word) || (k < 2 && n.some((x) => x.toLowerCase().includes(word))))) { hit.fill(1, i, endOf[i]); i = k === 3 ? endOf[i] - 1 : i; continue; }
        if (slash >= 0 && k === 3 && !codeOf(i).toLowerCase().endsWith(left)) { i = endOf[i] - 1; continue; }
      } else if (hit[i] || (slash < 0 && names[k]) || (right && `${KINDS[k].code}-${two(refOf[i])}`.toLowerCase().startsWith(right))) hit[i] = 1;
    }
    for (let i = 0; i < COUNT; i++) fits[i] &= hit[i];
  }
  for (let i = 0; i < COUNT; i++) {
    const k = kindOf[i];
    if (kind === -2 ? k < PLACES || isCritical(k) : kind >= 0 && k !== kind) fits[i] = 0;
    all[i + 1] = all[i] + fits[i];
    done[i + 1] = done[i] + (fits[i] && made[i] ? 1 : 0);
  }
  return { fits, all, made: done };
}
export const within = (t: Totals, i: number, end = endOf[i]) => { const all = t.all[end] - t.all[i], done = t.made[end] - t.made[i]; return { all, made: done, missing: all - done }; };
/** Running totals of the critical things without a code, one row for each kind of CRITICAL. */
export const criticalMissing = () => CRITICAL.map((kind) => { const out = new Int32Array(COUNT + 1); for (let i = 0; i < COUNT; i++) out[i + 1] = out[i] + (kindOf[i] === kind && !made[i] ? 1 : 0); return out; });
