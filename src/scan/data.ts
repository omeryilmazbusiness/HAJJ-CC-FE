/**
 * What a scanned QR sticker stands for and what can be reported about it. All data in this module is MOCK data, and
 * reports live in memory for the life of the page. With the real API only `itemOf`, `sendReport` and `withdrawReport` change.
 */
import type { Text } from './ready';

export interface Item { /** Line of the equipment list (THINGS); it also decides the contractor. */ kind: string; code: string; sector: Text; region: Text; camp: string; tent: string }
export interface Media { id: number; kind: 'photo' | 'video'; blob: Blob; url: string }
export interface Report { item: Item; /** One of the ready issues; missing when the issue is a different one. */ issue?: string; media: readonly Media[]; note: string }

/** Limits of one report. */
export const MAX_PHOTOS = 3, VIDEO_SECONDS = 10, MAX_NOTE = 500;

const ARAFAT: Text = ['Arafat', 'عرفات'], MINA: Text = ['Mina', 'منى'];
const IRAQ: Text = ['Iraq', 'العراق'], RUSSIA: Text = ['Russia', 'روسيا'], EGYPT: Text = ['Egypt', 'مصر'];
/** Sample stickers on things that stand in these tents according to the Hajj 2027 catalogue. Real tokens are random. */
const ITEMS: Record<string, Item> = {
  'sample-air-conditioner': { kind: 'ac_package_60000btu', code: 'ARF-IRQ-C2156-T012/AC-01', sector: ARAFAT, region: IRAQ, camp: '21/56', tent: '012' },
  'sample-power-socket-07': { kind: 'sockets_220v_usb', code: 'MNA-IRQ-C1062-T023/SK-07', sector: MINA, region: IRAQ, camp: '10/62', tent: '023' },
  'sample-ceiling-light-04': { kind: 'led_panels_600', code: 'ARF-RUS-C3643-T021/LED-04', sector: ARAFAT, region: RUSSIA, camp: '3/643', tent: '021' },
  'sample-extinguisher-02': { kind: 'fire_extinguishers', code: 'MNA-EGY-C962-T011/FE-02', sector: MINA, region: EGYPT, camp: '9/62', tent: '011' },
  'sample-bunk-bed-number-12': { kind: 'bunk_beds', code: 'MNA-RUS-C4641-T016/BED-12', sector: MINA, region: RUSSIA, camp: '4/641', tent: '016' },
  'sample-toilet-cabin-03': { kind: 'wc_cabins', code: 'ARF-IRQ-C2156-T009/WC-03', sector: ARAFAT, region: IRAQ, camp: '21/56', tent: '009' },
};
/** A sticker at the entrance of a tent shows what stands in the tent; there the person picks what has the problem. */
export interface Tent extends Omit<Item, 'kind'> { /** Kinds of things and how many of each. */ things: readonly (readonly [kind: string, count: number])[] }
const TENTS: Record<string, Tent> = {
  'sample-tent-number-012': {
    code: 'ARF-IRQ-C2156-T012', sector: ARAFAT, region: IRAQ, camp: '21/56', tent: '012',
    things: [['ac_package_60000btu', 5], ['sofa_beds', 105], ['sockets_220v_usb', 14], ['led_panels_600', 20], ['fire_extinguishers', 2], ['smoke_detectors', 4], ['carpet_m2', 1], ['bins_10l', 13], ['speakers', 2], ['screen_65in', 1], ['electric_fans', 1], ['door', 1]],
  },
};
export const tentOf = (token: string): Tent | undefined => (Object.hasOwn(TENTS, token) ? TENTS[token] : undefined);

/** The thing that carries this sticker, or nothing when the token is unknown. */
export function itemOf(token: string, /** Picked in a tent. */ kind?: string): Item | undefined {
  const tent = kind && tentOf(token);
  if (tent) return tent.things.some(([k]) => k === kind) ? { ...tent, kind } : undefined;
  return Object.hasOwn(ITEMS, token) ? ITEMS[token] : undefined;
}

const reports = new Map<string, Report>();
let last = 430;
/** Sends the report to the manager of the camp in which the thing stands. Returns the number of the issue. */
export function sendReport(report: Report): string {
  const id = `QMS-0${++last}`;
  reports.set(id, report);
  return id;
}
export const withdrawReport = (id: string) => { reports.delete(id); };
