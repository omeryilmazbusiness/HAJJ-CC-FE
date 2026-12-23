/** Arafat / Mina camp data for the tent map. All values are MOCK data. */
import type { Sector } from '../../dc/types';

/** [English, Arabic] */
export type Text = readonly [string, string];
/** 0 ready, 1 at risk, 2 critical */
export type TentState = 0 | 1 | 2;
/** 0 completed, 1 in progress, 2 not started, 3 issue */
export type PartState = 0 | 1 | 2 | 3;

export interface Fault {
  camp: number;
  tent: number;
  /** Index into PARTS. */
  part: number;
  text: Text;
  /** Minutes since the fault was opened, and the minutes the SLA allows. */
  elapsed: number;
  sla: number;
}

export interface Region {
  name: Text;
  /** Readiness per camp, in percent. */
  camps: readonly [number, number, number];
  faults: readonly Fault[];
}

export const SECTORS: readonly Sector[] = ['Arafat', 'Mina'];
export const SECTOR_NAMES: readonly Text[] = [['Arafat', 'عرفات'], ['Mina', 'منى']];

export const PARTS: readonly { name: Text; owner: Text }[] = [
  { name: ['Tent shell and ribs', 'الهيكل والأضلاع'], owner: ['Abu Sarhad', 'أبو سرحد'] },
  { name: ['HVAC and cooling', 'التكييف والتبريد'], owner: ['Al Baddad', 'البداد'] },
  { name: ['Electrical panel', 'اللوحة الكهربائية'], owner: ['Abu Sarhad', 'أبو سرحد'] },
  { name: ['Lighting', 'الإضاءة'], owner: ['Lumen Gulf Lighting', 'لومن الخليج للإضاءة'] },
  { name: ['Carpet and flooring', 'السجاد والأرضيات'], owner: ['Rawabi Furnishing', 'روابي للتجهيز'] },
  { name: ['Pilgrim beds', 'أسرّة الحجاج'], owner: ['Rawabi Furnishing', 'روابي للتجهيز'] },
  { name: ['Exits and signage', 'المخارج واللافتات'], owner: ['Najm Safety Systems', 'نجم لأنظمة السلامة'] },
  { name: ['Water point', 'نقطة المياه'], owner: ['Al Mawrid Water', 'المورد للمياه'] },
];

const fault = (camp: number, tent: number, part: number, en: string, ar: string, elapsed: number, sla: number): Fault => ({ camp, tent, part, text: [en, ar], elapsed, sla });

/** Regions 0-3 are in Arafat, 4-7 in Mina. */
export const REGIONS: readonly Region[] = [
  { name: ['Turkey', 'تركيا'], camps: [92, 81, 74], faults: [
    fault(0, 104, 1, 'Compressor tripped, no cooling', 'الضاغط متوقف، لا تبريد', 180, 360),
    fault(0, 109, 2, 'Short circuit at distribution board', 'ماس كهربائي في لوحة التوزيع', 60, 240),
    fault(2, 137, 0, 'Loose frame pole, fabric tension lost', 'عمود الهيكل مرتخٍ، فقد شد القماش', 420, 720)] },
  { name: ['Iraq', 'العراق'], camps: [68, 41, 85], faults: [
    fault(1, 118, 6, 'Emergency exit path blocked', 'مسار مخرج الطوارئ مسدود', 312, 240),
    fault(1, 126, 2, 'Exposed wiring at tent frame', 'أسلاك مكشوفة عند هيكل الخيمة', 120, 240)] },
  { name: ['Egypt', 'مصر'], camps: [79, 63, 88], faults: [
    fault(2, 112, 2, 'Overloaded socket strip, heat marks', 'مشترك كهربائي محمّل، آثار حرارة', 95, 180),
    fault(1, 142, 7, 'Fonten water joint leaking', 'تسرب عند وصلة مياه فونتن', 540, 480)] },
  { name: ['Southeast Asia', 'جنوب شرق آسيا'], camps: [52, 71, 66], faults: [
    fault(0, 134, 1, 'Cooling unit offline', 'وحدة التبريد متوقفة', 240, 360),
    fault(2, 117, 0, 'Roof seam torn at ridge', 'تمزق في درز السقف عند القمة', 300, 480)] },
  { name: ['Indonesia', 'إندونيسيا'], camps: [88, 76, 69], faults: [
    fault(0, 121, 7, 'Water pressure drop at fonten', 'انخفاض ضغط المياه عند الفونتن', 150, 480),
    fault(2, 130, 2, 'Tripped breaker in tent row', 'فصل القاطع الكهربائي في صف الخيام', 75, 240)] },
  { name: ['Pakistan', 'باكستان'], camps: [58, 81, 72], faults: [
    fault(1, 108, 1, 'Cooling fan failure', 'تعطل مروحة التبريد', 200, 360)] },
  { name: ['Nigeria', 'نيجيريا'], camps: [64, 90, 47], faults: [
    fault(0, 115, 6, 'Fire exit signage missing', 'لوحة مخرج الحريق مفقودة', 90, 240)] },
  { name: ['Malaysia', 'ماليزيا'], camps: [83, 67, 78], faults: [
    fault(2, 139, 0, 'Tent pole base cracked', 'تشقق قاعدة عمود الخيمة', 360, 480)] },
];

export const TENTS_PER_CAMP = 48;
export const TENTS_PER_REGION = TENTS_PER_CAMP * 3;
export const TENTS_PER_SECTOR = TENTS_PER_REGION * 4;
export const TENT_COUNT = TENTS_PER_SECTOR * 2;

/** Tents are numbered 0..1151: region, then camp, then position inside the camp. */
export const locate = (tent: number) => {
  const region = Math.floor(tent / TENTS_PER_REGION);
  return { region, sector: region >> 2, camp: Math.floor((tent % TENTS_PER_REGION) / TENTS_PER_CAMP), number: 101 + (tent % TENTS_PER_CAMP) };
};

export const faultOf = (tent: number): Fault | undefined => {
  const at = locate(tent);
  return REGIONS[at.region].faults.find((f) => f.camp === at.camp && f.tent === at.number);
};

export const STATES: readonly TentState[] = Array.from({ length: TENT_COUNT }, (_, tent) => {
  if (faultOf(tent)) return 2;
  const { region, camp, number } = locate(tent);
  const roll = ((number - 101) * 37 + camp * 11 + region * 7) % 100;
  return roll < (100 - REGIONS[region].camps[camp]) * 0.45 ? 1 : 0;
});

export const CRITICAL: readonly number[] = STATES.flatMap((s, tent) => (s === 2 ? [tent] : []));

export const meanReadiness = (region: Region) => Math.round(region.camps.reduce((a, b) => a + b, 0) / 3);

/** Tent counts for the half-open range [from, to). */
export function tally(from: number, to: number) {
  const out = { ready: 0, risk: 0, critical: 0, overdue: 0 };
  for (let i = from; i < to; i++) {
    if (STATES[i] === 0) out.ready++;
    else if (STATES[i] === 1) out.risk++;
    else {
      out.critical++;
      const f = faultOf(i)!;
      if (f.elapsed > f.sla) out.overdue++;
    }
  }
  return out;
}

/** State of the eight parts and the three progress tracks of one tent. */
export function tentDetail(tent: number) {
  const { region, camp, number } = locate(tent);
  const n = number - 101;
  const state = STATES[tent];
  const fault = faultOf(tent);
  const parts = new Array<PartState>(PARTS.length).fill(0);
  const first = (n * 7 + region) % 8;
  if (state >= 1) {
    parts[first] = 1;
    parts[(first + 4) % 8] = state === 1 ? 2 : 1;
  }
  if (fault) parts[fault.part] = 3;

  const weight = [1, 0.6, 0, 0.25];
  const clamp = (v: number) => Math.max(0, Math.min(100, v));
  const done = Math.round((parts.reduce<number>((a, p) => a + weight[p], 0) / 8) * 100);
  const cahiziye = clamp(Math.round((done + REGIONS[region].camps[camp]) / 2));
  const quality = clamp(done - 4 + ((n * 5) % 11));
  const imtithal = clamp(done + 3 - ((n * 7) % 13));
  return { state, fault, parts, cahiziye, quality, imtithal, overall: Math.round((cahiziye + quality + imtithal) / 3) };
}

/* ---------- ground plan, in metres ---------- */
export type Point = readonly [x: number, z: number];
export const SECTOR_AT: readonly Point[] = [[0, 0], [30, -238]];
export const REGION_DX = 74;
export const REGION_DZ = 38.5;
const CAMP_DX = 46;

export const regionAt = (region: number): Point => {
  const s = SECTOR_AT[region >> 2];
  const k = region % 4;
  return [s[0] + (k % 2 ? REGION_DX : -REGION_DX), s[1] + (k > 1 ? REGION_DZ : -REGION_DZ)];
};
export const campAt = (region: number, camp: number): Point => {
  const c = regionAt(region);
  return [c[0] + (camp - 1) * CAMP_DX, c[1]];
};
/** Eight tents by six rows, split into four blocks by a cross of lanes. */
export const tentAt = (tent: number): Point => {
  const { region, camp } = locate(tent);
  const c = campAt(region, camp);
  const n = tent % TENTS_PER_CAMP;
  const x = n % 8;
  const z = Math.floor(n / 8);
  return [c[0] + (x - 3.5) * 5.05 + (x > 3 ? 1.1 : -1.1), c[1] + (z - 2.5) * 8.1 + (z > 2 ? 1.2 : -1.2)];
};
