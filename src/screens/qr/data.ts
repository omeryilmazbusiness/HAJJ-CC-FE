/**
 * Every QR code that the camps need: one for each sector, region, camp and tent, and one for each thing in a tent that can
 * break down. The places and the numbers are those of the Hajj 2027 catalogue, which knows no water dispensers: DISPENSERS
 * holds the assumed number. Which codes exist already is MOCK data.
 */
import type { IconName } from '../../shell/icons';
import { REGION_CODES, SECTOR_CODES, campCode } from '../../shell/settings/code';
import { CAMPS, COUNTRIES, KIND_ONE, SECTOR_NAMES, TENTS, rowsOf, type Kind as TentKind, type Text } from '../site/data';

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

/* All codes in one row, each place followed by what is in it: the things of a tent stand right behind the tent, and so on. */
const kinds: number[] = [], parents: number[] = [], refs: number[] = [], ends: number[] = [];
const add = (kind: number, parent: number, ref: number) => { kinds.push(kind); parents.push(parent); refs.push(ref); ends.push(0); return kinds.length - 1; };
const close = (i: number) => { ends[i] = kinds.length; };
const order = (a: number, b: number) => CAMPS[a].code.localeCompare(CAMPS[b].code, 'en', { numeric: true });
for (let s = 0; s < 2; s++) {
  const sector = add(0, -1, s);
  COUNTRIES.forEach((land, c) => {
    const camps = land.camps.filter((k) => TENTS.some((t) => t.sector === s && t.camp === k)).sort(order);
    if (!camps.length) return;
    const region = add(1, sector, c);
    for (const k of camps) {
      const camp = add(2, region, k);
      TENTS.map((t, i) => [t, i] as const).filter(([t]) => t.sector === s && t.camp === k).sort((a, b) => a[0].number - b[0].number).forEach(([t, i]) => {
        const tent = add(3, camp, i), count = new Map<number, number>();
        [...rowsOf(t).map((r) => [r.key, r.count] as const), ['water_dispenser', DISPENSERS[t.kind] ?? 0] as const].forEach(([key, n]) => { const x = BY_LINE.get(key); if (x !== undefined && n) count.set(x, (count.get(x) ?? 0) + n); });
        [...count].sort((a, b) => a[0] - b[0]).forEach(([x, n]) => { for (let u = 1; u <= n; u++) ends[add(x, tent, u)] = kinds.length; });
        close(tent);
      });
      close(camp);
    }
    close(region);
  });
  close(sector);
}
export const COUNT = kinds.length;
export const kindOf = Uint8Array.from(kinds), parentOf = Int32Array.from(parents), endOf = Int32Array.from(ends);
const refOf = Int32Array.from(refs);
export const ROOTS = [0, endOf[0]];
/** The next one beside it is where this one ends. */
export const childrenOf = (i: number) => { const out: number[] = []; for (let c = i + 1; c < endOf[i]; c = endOf[c]) out.push(c); return out; };
/** From the sector down to the code itself. */
export const pathOf = (i: number) => { const out: number[] = []; for (let x = i; x >= 0; x = parentOf[x]) out.unshift(x); return out; };

const two = (n: number) => String(n).padStart(2, '0');
export const codeOf = (i: number): string => {
  const p = parentOf[i], r = refOf[i];
  switch (kindOf[i]) {
    case 0: return SECTOR_CODES[r];
    case 1: return `${codeOf(p)}-${REGION_CODES[r]}`;
    case 2: return `${codeOf(p)}-${campCode(r)}`;
    case 3: return `${codeOf(p)}-T${String(TENTS[r].number).padStart(3, '0')}`;
    default: return `${codeOf(p)}/${KINDS[kindOf[i]].code}-${two(r)}`;
  }
};
export const nameOf = (i: number): Text => {
  const r = refOf[i];
  switch (kindOf[i]) {
    case 0: return SECTOR_NAMES[r];
    case 1: return COUNTRIES[r].name;
    case 2: return [`Camp ${CAMPS[r].code}`, `مخيم ${CAMPS[r].code}`];
    case 3: { const n = String(TENTS[r].number).padStart(3, '0'); return [`Tent ${n}`, `خيمة ${n}`]; }
    default: { const n = two(r); return [`${KINDS[kindOf[i]].name[0]} ${n}`, `${KINDS[kindOf[i]].name[1]} ${n}`]; }
  }
};
export const noteOf = (i: number): Text | undefined => (kindOf[i] === 3 ? KIND_ONE[TENTS[refOf[i]].kind] : undefined);
export const numberOf = (i: number) => two(refOf[i]);
export const lineOf = (i: number) => { const k = KINDS[kindOf[i]], t = TENTS[refOf[parentOf[i]]]; return k.keys.find((x) => t.eq[x]) ?? k.keys[k.keys.length - 1]; };

/* ---------- which codes exist ---------- */
const hash = (n: number) => { let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
/** 0: not created, 1: created, 2: created just now. MOCK: camps are at different points, and a camp is worked through tent by tent. */
export const made = new Uint8Array(COUNT);
{
  const SHARE = [1, 0.94, 0.86, 0.7, 0.52, 0.3, 0.12, 0], sampleCamp = find('ARF-IRQ-C2156');
  for (let i = 0; i < COUNT; i++) {
    const k = kindOf[i];
    if (k < 2) { made[i] = k === 0 || hash(i) < 0.8 ? 1 : 0; continue; }
    if (k !== 2) continue;
    const first = i === sampleCamp, share = first ? 0.66 : SHARE[Math.floor(hash(i) * SHARE.length)], tents = childrenOf(i), front = share * tents.length;
    made[i] = share > 0 ? 1 : 0;
    tents.forEach((t, n) => {
      made[t] = n < front + 3 && share > 0 ? 1 : 0;
      const sample = first && n === 11;
      for (let u = t + 1; u < endOf[t]; u++) made[u] = (n < front && !sample && hash(t) < 0.9) || ((sample || (n < front + 3 && share > 0) || n < front) && (sample && isCritical(kindOf[u]) ? kindOf[u] === 4 && refOf[u] <= 3 : hash(t * 31 + kindOf[u]) < (isCritical(kindOf[u]) ? 0.7 : 0.5))) ? 1 : 0;
    });
  }
}
export function find(code: string): number { for (let i = 0; i < COUNT; i = kindOf[i] === 3 && !code.startsWith(codeOf(i)) ? endOf[i] : i + 1) if (codeOf(i) === code) return i; return -1; }

/** The day a code was created. MOCK. */
export const madeOn = (i: number) => (made[i] === 2 ? new Date() : new Date(2026, 11, 8 + Math.floor(hash(parentOf[i] + 7) * 20)));
/** What the QR holds. Real tokens are random letters from the backend. */
export const linkOf = (code: string) => `https://hajj-cc-fe-production.up.railway.app/q/${({ 'ARF-IRQ-C2156-T012/AC-01': 'sample-air-conditioner', 'ARF-IRQ-C2156-T012': 'sample-tent-number-012' } as Record<string, string>)[code] ?? `sample-${code.toLowerCase().replace('/', '-')}`}`;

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
