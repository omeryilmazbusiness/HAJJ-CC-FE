/** What the control panel creates, changes and removes: the kinds of records and their choices. load.ts reads the records from the backend. */
import type { IconName } from '../icons';
import { CTR, GROUPS } from '../../screens/contractor/roster';
import { CAMPS, CATALOGUE, COUNTRIES, KIND_ONE, KINDS, countryOf, type Kind as TentKind } from '../../screens/site/data';

/** English, Arabic */
export type Text = readonly [string, string];
export type Sector = 'Arafat' | 'Mina';
export type Kind = 'user' | 'task' | 'region' | 'camp' | 'tent' | 'contractor' | 'notice';
export type Rec = { id: string } & Record<string, string>;
export type Store = Record<Kind, Rec[]>;
export interface Option { k: string; n: Text; c?: string; icon?: IconName; flag?: string; rank?: string; sub?: Text }

export const SECTORS: Option[] = [{ k: 'Arafat', n: ['Arafat', 'عرفات'] }, { k: 'Mina', n: ['Mina', 'منى'] }];
export const ROLES: Option[] = [
  { k: 'gm', n: ['Sector GM', 'مدير القطاع'], c: '#F59E0B', rank: 'gm', sub: ['One sector', 'قطاع واحد'] },
  { k: 'sup', n: ['Supervisor', 'مشرف المنطقة'], c: '#A5B4FC', rank: 'sup', sub: ['One region', 'منطقة واحدة'] },
  { k: 'cm', n: ['Camp Manager', 'مدير المخيم'], c: '#38BDF8', rank: 'cm', sub: ['One camp', 'مخيم واحد'] },
  { k: 'am', n: ['Amir', 'أمير'], c: '#34D399', rank: 'am', sub: ['One camp', 'مخيم واحد'] },
];
export const TYPES: Option[] = [
  { k: 'c', n: ['Cahiziye', 'الجاهزية'], c: '#38BDF8', icon: 'camp' },
  { k: 'i', n: ['Imtithal', 'الامتثال'], c: '#F59E0B', icon: 'imtithal' },
  { k: 'q', n: ['Quality & Quantity', 'الجودة والكمية'], c: '#34D399', icon: 'quality' },
];
export const PRIOS: Option[] = [
  { k: 'Critical', n: ['Critical', 'حرجة'], c: '#FB7185' }, { k: 'High', n: ['High', 'عالية'], c: '#F59E0B' },
  { k: 'Medium', n: ['Medium', 'متوسطة'], c: '#CBD5E1' }, { k: 'Low', n: ['Low', 'منخفضة'], c: '#94A3B8' },
];
export const LIMITS: Option[] = [{ k: '2', n: ['2 h', '٢ س'] }, { k: '6', n: ['6 h', '٦ س'] }, { k: '24', n: ['24 h', '٢٤ س'] }, { k: '48', n: ['48 h', '٤٨ س'] }];
export const TENT_KINDS: Option[] = (['pilgrim', 'service', 'kitchen', 'dining', 'wc'] as TentKind[]).map((k) => ({ k, n: KIND_ONE[k], c: KINDS[k].color }));
export const STATES: Option[] = [
  { k: 'planned', n: ['Planned', 'مخططة'], c: '#94A3B8' }, { k: 'ready', n: ['Ready', 'جاهزة'], c: '#38BDF8' }, { k: 'operational', n: ['In use', 'قيد التشغيل'], c: '#34D399' },
  { k: 'maintenance', n: ['Maintenance', 'صيانة'], c: '#F59E0B' }, { k: 'closed', n: ['Closed', 'مغلقة'], c: '#FB7185' },
];
const GI: IconName[] = ['cooling', 'bedding', 'meal', 'imtithal'];
export const GROUP_OPTS: Option[] = GROUPS.map(([en, ar, c], i) => ({ k: String(i), n: [en, ar], c, icon: GI[i] }));
export const SIZES: Record<Sector, Option[]> = { Arafat: ['20 × 10 m', '10 × 10 m'].map((k) => ({ k, n: [k, k] })), Mina: [{ k: '8 × 8 m', n: ['8 × 8 m', '8 × 8 m'] }] };

/** What a camp is planned for, as its form holds it: every field is text, and an empty one is "not known". */
export const PLAN = ['pilgrims', 'official_places', 'package_class', 'ground_m2', 'square', 'transport', 'built_by', 'handover_paper'] as const;
export const PLAN_NUMBERS: readonly string[] = PLAN.slice(0, 4);
export const planFields = (p: Record<typeof PLAN[number], string | number | boolean>): Record<string, string> => Object.fromEntries(PLAN.map((k) => [k, p[k] === true ? '1' : p[k] ? String(p[k]) : '']));
export const CLASSES: Option[] = [{ k: '1', n: ['1', '١'] }, { k: '2', n: ['2', '٢'] }, { k: '3', n: ['3', '٣'] }];
export const BUSES: Option[] = [{ k: 'regular', n: ['Regular buses', 'حافلات عادية'] }, { k: 'shuttle', n: ['Shuttle buses', 'حافلات ترددية'] }];
export const BUILDERS: Option[] = [{ k: 'kidana', n: ['Kidana', 'كدانة'] }, { k: 'contractor', n: ['Contractor', 'مقاول'] }];

/** An announcement: a draft is only seen here, a published one by everybody it is for. */
export const NOTICES: Option[] = [{ k: 'published', n: ['Published', 'منشورة'], c: '#34D399' }, { k: 'draft', n: ['Drafts', 'مسودات'], c: '#94A3B8' }, { k: 'over', n: ['Ended', 'منتهية'], c: '#64748B' }];

const S: Sector[] = ['Arafat', 'Mina'];
/** Country codes for the flags, in the order of COUNTRIES. */
const CODES = ['iq', 'my', 'sy', 'ru', 'eg', 'kg', 'kz', 'xk'];
export const pad = (n: number | string) => String(n).padStart(3, '0');

const region: Rec[] = S.flatMap((sector) => COUNTRIES.map((c, i) => ({ id: `${sector}:${CODES[i]}`, sector, code: CODES[i].toUpperCase(), name: c.name[0], ar: c.name[1] })));
const camp: Rec[] = S.flatMap((sector) => CAMPS.map((c, i) => ({ id: `${sector}:${c.code}`, sector, region: `${sector}:${CODES[countryOf(i)]}`, name: c.code })));
/** Tents are numbered inside their camp, in the order of the catalogue; those in the parcel without an owner belong to no camp. */
const tent: Rec[] = S.flatMap((sector, si) => {
  const last: number[] = [];
  return CATALOGUE.filter((x) => x.sector === si && x.camp >= 0).map((x) => {
    const n = (last[x.camp] = (last[x.camp] ?? 0) + 1), { code } = CAMPS[x.camp];
    return { id: `${sector}:${code}:${n}`, sector, camp: `${sector}:${code}`, name: pad(n), kind: x.kind, size: `${x.w} × ${x.l} m`, cap: String(x.pilgrims), state: 'planned' };
  });
});

const U = (id: number, name: string, ar: string, role: string, sector: Sector, land: string, code: string, on = '1'): Rec => ({
  id: `EMP-${id}`, name, ar, role, sector, region: land && `${sector}:${land}`, camp: code && `${sector}:${code}`, on,
  phone: `+966 50 555 0${pad(id % 1000)}`, email: `${name.toLowerCase().replace(/[^a-z ]/g, '').split(' ').join('.')}@example.com`,
});
const user: Rec[] = [
  U(1001, 'Khalid Al-Mutairi', 'خالد المطيري', 'gm', 'Arafat', '', ''), U(1002, 'Saeed Al-Harbi', 'سعيد الحربي', 'gm', 'Mina', '', ''),
  U(2011, 'Ibrahim Farouk', 'إبراهيم فاروق', 'sup', 'Arafat', 'eg', ''), U(2012, 'Hussein Al-Obaidi', 'حسين العبيدي', 'sup', 'Arafat', 'iq', ''),
  U(2013, 'Imran Qureshi', 'عمران قريشي', 'sup', 'Mina', 'my', ''), U(2014, 'Chinedu Okafor', 'تشينيدو أوكافور', 'sup', 'Mina', 'ru', ''),
  U(3021, 'Majed Al-Harbi', 'ماجد الحربي', 'cm', 'Arafat', 'eg', '11/62'), U(3022, 'Tariq Al-Ansari', 'طارق الأنصاري', 'cm', 'Arafat', 'eg', '12/204'), U(3023, 'Nawaf Al-Qahtani', 'نواف القحطاني', 'cm', 'Arafat', 'iq', '21/56'),
  U(3024, 'Rashid Al-Zahrani', 'راشد الزهراني', 'cm', 'Mina', 'my', '19/68', '0'), U(3025, 'Waleed Al-Shehri', 'وليد الشهري', 'cm', 'Mina', 'ru', '1/643'),
  U(4031, 'Ahmet K.', 'أحمد ك.', 'am', 'Arafat', 'eg', '11/62'), U(4032, 'Mahmoud S.', 'محمود س.', 'am', 'Arafat', 'iq', '21/56'), U(4033, 'Omar F.', 'عمر ف.', 'am', 'Mina', 'my', '19/68'), U(4034, 'Ali H.', 'علي ح.', 'am', 'Arafat', 'iq', '7/56'),
];
const J = (id: number, name: string, ar: string, type: string, prio: string, limit: string, sector: Sector, land: string, code: string, tentNo: number, who: string, desc = ''): Rec => ({
  id: `T-${id}`, name, ar, desc, type, prio, limit, sector, region: `${sector}:${land}`, camp: `${sector}:${code}`, tent: tentNo ? `${sector}:${code}:${tentNo}` : '', who,
});
const task: Rec[] = [
  J(2044, 'Replace exposed wiring', 'استبدال الأسلاك المكشوفة', 'c', 'Critical', '2', 'Arafat', 'iq', '21/56', 12, 'EMP-4032', 'Isolate the circuit, then replace the damaged cable run at the tent entrance.'),
  J(2041, 'Replace HVAC compressor', 'استبدال ضاغط التكييف', 'q', 'Critical', '6', 'Arafat', 'eg', '11/62', 4, 'EMP-4031'),
  J(2038, 'Clear emergency exit path', 'إخلاء مسار مخرج الطوارئ', 'c', 'Critical', '6', 'Arafat', 'iq', '7/56', 18, 'EMP-4034'),
  J(2039, 'Fix water joint', 'إصلاح وصلة المياه', 'c', 'High', '24', 'Arafat', 'eg', '12/204', 6, 'EMP-3022'),
  J(2040, 'Re-inspect fire extinguishers', 'إعادة فحص طفايات الحريق', 'i', 'High', '24', 'Arafat', 'iq', '21/56', 0, 'EMP-3023'),
  J(2037, 'Install emergency lighting', 'تركيب إضاءة الطوارئ', 'i', 'High', '24', 'Mina', 'ru', '1/643', 0, 'EMP-3025'),
  J(2036, 'Submit Nusuk checklist', 'تقديم قائمة نسك', 'i', 'Medium', '24', 'Arafat', 'eg', '11/62', 0, 'EMP-3021'),
  J(2035, 'Restock hygiene kits', 'إعادة تزويد أطقم النظافة', 'q', 'Medium', '48', 'Mina', 'my', '19/68', 0, 'EMP-4033'),
  J(2034, 'Anchor check', 'فحص المراسي', 'q', 'Medium', '48', 'Arafat', 'iq', '7/56', 0, 'EMP-4034'),
];
const contractor: Rec[] = CTR.map((c) => ({ id: c.k, name: c.n[0], ar: c.n[1], group: String(c.g), work: c.spec[0], workAr: c.spec[1], contact: c.lead[0], phone: c.ph, email: '', lic: c.lic, on: '1' }));

/** What the screens showed before there was a backend: `npm run samples:load` stores it, and it knows the Arabic names. */
export const SAMPLES: Store = { user, task, region, camp, tent, contractor, notice: [] };
export const byId = (l: Rec[], id: string) => l.find((r) => r.id === id);
/** How many records hang on this one; it can only be removed when there are none. */
export const inside = (s: Store, kind: Kind, id: string) => (kind === 'region' ? s.camp.filter((c) => c.region === id).length : kind === 'camp' ? s.tent.filter((t) => t.camp === id).length : 0);
/** After a change: whatever stands in a camp or region follows it, and links to removed records are dropped. */
export function settle(s: Store): Store {
  const at = (l: Rec[]) => new Map(l.map((r) => [r.id, r]));
  const regions = at(s.region);
  const camps = s.camp.map((c) => ({ ...c, sector: regions.get(c.region)?.sector ?? c.sector })), campAt = at(camps);
  const tents = s.tent.map((x) => { const c = campAt.get(x.camp); return c && (c.sector !== x.sector || (x.region && c.region !== x.region)) ? { ...x, sector: c.sector, region: c.region } : x; }), tentAt = at(tents);
  const people = at(s.user);
  const place = (r: Rec): Rec => {
    const tent = tentAt.get(r.tent), camp = campAt.get(tent?.camp ?? r.camp), region = regions.get(camp?.region ?? r.region);
    return { ...r, sector: region?.sector ?? r.sector, region: region?.id ?? '', camp: camp?.id ?? '', ...(r.tent ? { tent: tent?.id ?? '' } : {}) };
  };
  return { ...s, notice: s.notice.map(place), camp: camps, tent: tents, user: s.user.map(place), task: s.task.map((r) => ({ ...place(r), who: people.has(r.who) ? r.who : '' })) };
}
