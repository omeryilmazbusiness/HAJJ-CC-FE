/** Arafat / Mina camp data for the tent map. All values are MOCK data; which tents have an issue comes from the QMS board. */
import type { Sector } from '../../dc/types';
import type { Issue } from '../qms/issues';

/** [English, Arabic] */
export type Text = readonly [string, string];
/** 0 ready, 1 at risk, 2 has an open QMS issue */
export type TentState = 0 | 1 | 2;
/** 0 completed, 1 in progress, 2 not started, 3 issue */
export type PartState = 0 | 1 | 2 | 3;

export interface Region {
  name: Text;
  /** Readiness per camp, in percent. */
  camps: readonly [number, number, number];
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

/** Regions 0-3 are in Arafat, 4-7 in Mina. */
export const REGIONS: readonly Region[] = [
  { name: ['Turkey', 'تركيا'], camps: [92, 81, 74] },
  { name: ['Iraq', 'العراق'], camps: [68, 41, 85] },
  { name: ['Egypt', 'مصر'], camps: [79, 63, 88] },
  { name: ['Southeast Asia', 'جنوب شرق آسيا'], camps: [52, 71, 66] },
  { name: ['Indonesia', 'إندونيسيا'], camps: [88, 76, 69] },
  { name: ['Pakistan', 'باكستان'], camps: [58, 81, 72] },
  { name: ['Nigeria', 'نيجيريا'], camps: [64, 90, 47] },
  { name: ['Malaysia', 'ماليزيا'], camps: [83, 67, 78] },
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

/**
 * Where the QMS issues stand on the map: [region, camp, tent number]. The two sets of sample data number camps and tents
 * differently, so this table joins them. With real data the issue would carry the tent itself.
 */
const ISSUE_AT: Record<string, readonly [region: number, camp: number, tent: number]> = {
  'QMS-0407': [0, 0, 104],
  'QMS-0386': [0, 0, 112],
  'QMS-0412': [1, 1, 126],
  'QMS-0368': [1, 2, 116],
  'QMS-0372': [1, 2, 140],
  'QMS-0415': [2, 1, 101],
  'QMS-0391': [2, 1, 142],
  'QMS-0379': [4, 0, 133],
  'QMS-0404': [5, 1, 145],
  'QMS-0398': [6, 0, 118],
  'QMS-0409': [7, 2, 131],
};
/** QMS category (in English) to the index of the part it concerns. */
const CATEGORY_PART: Record<string, number> = { Structure: 0, HVAC: 1, Electrical: 2, Power: 2, Lighting: 3, Bedding: 5, 'Fire safety': 6, Plumbing: 7 };

export type IssueMap = ReadonlyMap<number, Issue>;

/** Open QMS issues by tent, in tent order. An approved issue is closed, so its tent is left out. */
export const openIssues = (issues: readonly Issue[]): IssueMap => new Map(
  issues
    .filter((x) => x.status !== 'approved' && ISSUE_AT[x.id])
    .map((x) => { const [region, camp, tent] = ISSUE_AT[x.id]; return [region * TENTS_PER_REGION + camp * TENTS_PER_CAMP + tent - 101, x] as const; })
    .sort((a, b) => a[0] - b[0]),
);

const AT_RISK: readonly boolean[] = Array.from({ length: TENT_COUNT }, (_, tent) => {
  const { region, camp, number } = locate(tent);
  const roll = ((number - 101) * 37 + camp * 11 + region * 7) % 100;
  return roll < (100 - REGIONS[region].camps[camp]) * 0.45;
});

export const stateOf = (tent: number, issues: IssueMap): TentState => (issues.has(tent) ? 2 : AT_RISK[tent] ? 1 : 0);

export const meanReadiness = (region: Region) => Math.round(region.camps.reduce((a, b) => a + b, 0) / 3);

/** Tent counts for the half-open range [from, to). */
export function tally(from: number, to: number, issues: IssueMap) {
  const out = { ready: 0, risk: 0, issue: 0, blocked: 0 };
  for (let i = from; i < to; i++) {
    const state = stateOf(i, issues);
    if (state === 0) out.ready++;
    else if (state === 1) out.risk++;
    else {
      out.issue++;
      if (issues.get(i)!.status === 'blocked') out.blocked++;
    }
  }
  return out;
}

/** State of the eight parts and the three progress tracks of one tent. */
export function tentDetail(tent: number, issues: IssueMap) {
  const { region, camp, number } = locate(tent);
  const n = number - 101;
  const state = stateOf(tent, issues);
  const issue = issues.get(tent);
  const parts = new Array<PartState>(PARTS.length).fill(0);
  const first = (n * 7 + region) % 8;
  if (state >= 1) {
    parts[first] = 1;
    parts[(first + 4) % 8] = state === 1 ? 2 : 1;
  }
  if (issue) parts[CATEGORY_PART[issue.category[0]] ?? 0] = 3;

  const weight = [1, 0.6, 0, 0.25];
  const clamp = (v: number) => Math.max(0, Math.min(100, v));
  const done = Math.round((parts.reduce<number>((a, p) => a + weight[p], 0) / 8) * 100);
  const cahiziye = clamp(Math.round((done + REGIONS[region].camps[camp]) / 2));
  const quality = clamp(done - 4 + ((n * 5) % 11));
  const imtithal = clamp(done + 3 - ((n * 7) % 13));
  return { state, issue, parts, cahiziye, quality, imtithal, overall: Math.round((cahiziye + quality + imtithal) / 3) };
}

/* ---------- ground plan, in metres ---------- */
export type Point = readonly [x: number, z: number];
export const SECTOR_AT: readonly Point[] = [[0, 0], [30, -405]];
export const REGION_DX = 94;
export const REGION_DZ = 107;
const CAMP_DX = 58;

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
  return [c[0] + (x - 3.5) * 5.6 + (x > 3 ? 2.2 : -2.2), c[1] + (z - 2.5) * 8.1 + (z > 2 ? 1.2 : -1.2)];
};

/* ---------- tents that pilgrims share ---------- */
/** A shared tent on the map. Those on the main road belong to no camp: region and camp are -1. */
export interface SharedTent {
  /** Index into SHARED_TYPES (areas.ts). */
  type: number;
  x: number;
  z: number;
  /** Turn around the vertical axis in degrees, a multiple of 90; at 0 the entrance faces +z. */
  deg: number;
  sector: number;
  region: number;
  camp: number;
}
/** [type, metres from the junction] along the middle of the main road, the same in both sectors. */
const ON_ROAD: readonly (readonly [type: number, x: number])[] = [[4, -152], [2, -128], [1, -106], [3, -84], [4, -62], [0, -30], [1, 22], [2, 50], [3, 72], [0, 100], [4, 138]];
/** [type, x, z, deg] around the junction: the two ends of the main road and the shaded walk along the cross street. */
const OFF_ROAD: readonly (readonly [type: number, x: number, z: number, deg: number])[] = [
  [27, -205, 0, 90], [29, 203, 0, -90], [26, -198, -42, 90], [26, -198, 42, 90], [26, 198, 42, -90],
  ...[-141, -101, -61, 61, 101, 141].map((z) => [28, 5.6, z, 0] as const),
];
/** Metres from the middle of a camp towards the main road. */
export const ROWS = { frontLane: 28.5, service: 37.5, court: 58.2, gate: 75, backLane: -28.5, wet: -37.2, road: -46.5, yard: -56.5 };
export const SHARED: readonly SharedTent[] = SECTOR_AT.flatMap((s, sector) => [
  ...[...ON_ROAD.map(([type, x]) => [type, x, 0, 0]), ...OFF_ROAD].map(([type, x, z, deg]) => ({ type, x: s[0] + x, z: s[1] + z, deg, sector, region: -1, camp: -1 })),
  ...[0, 1, 2, 3].flatMap((k) => [0, 1, 2].flatMap((camp) => {
    const region = sector * 4 + k;
    const o = campAt(region, camp);
    // The court lies between the camp and the road, so it is on the other side for the southern regions.
    const v = k > 1 ? -1 : 1;
    const z = o[1] + v * ROWS.court;
    const deg = k > 1 ? 180 : 0;
    const at = { sector, region, camp };
    return [
      // The prayer hall always faces the qibla, which is towards -z on this map.
      { type: 6, x: o[0] - 15.8, z, deg: 0, ...at },
      { type: 8, x: o[0] + 4.2, z: z + v * 9, deg, ...at },
      { type: 7, x: o[0] + 18, z: z + v * 10, deg, ...at },
      { type: 5, x: o[0] + 12.8, z: z - v * 6.6, deg: -90, ...at },
      { type: 19, x: o[0] - 4.15, z: o[1] + v * ROWS.gate, deg, ...at },
      // Between the tents and the court, facing the tents.
      ...([[17, -18.4], [16, -7.4], [20, 8.2], [21, 16.7], [18, 23]] as const).map(([type, x]) => ({ type, x: o[0] + x, z: o[1] + v * ROWS.service, deg: 180 - deg, ...at })),
      // Behind the tents: wet areas against the service road, then the yards.
      ...([[9, -17], [10, -1.6], [11, 10.8], [12, 21.2]] as const).map(([type, x]) => ({ type, x: o[0] + x, z: o[1] + v * ROWS.wet, deg, ...at })),
      ...([[14, -18], [15, -3], [camp === 1 ? 22 : 23, 11.6], [13, 21.8]] as const).map(([type, x]) => ({ type, x: o[0] + x, z: o[1] + v * ROWS.yard, deg, ...at })),
      ...(camp < 2 ? [{ type: 24, x: o[0] + CAMP_DX / 2, z: o[1], deg, ...at }] : [{ type: 25, x: o[0] - 33, z: s[1] - v * 27.6, deg, ...at }]),
    ];
  })),
]);
