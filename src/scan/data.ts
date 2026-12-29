/**
 * What a scanned QR sticker stands for and what can be reported about it. All data in this module is MOCK data, and
 * reports live in memory for the life of the page. With the real API only `itemOf`, `sendReport` and `withdrawReport` change.
 */
import type { IconName } from '../shell/icons';

/** English, Arabic */
export type Text = readonly [string, string];
/** Set by the GPM together with the issue; the camp manager gets it with the report. */
export type Priority = 'critical' | 'high' | 'medium';
export interface LikelyIssue { id: string; name: Text; icon: IconName; priority: Priority }
export interface Item { /** Line of the equipment list (THINGS); it also decides the contractor. */ kind: string; code: string; sector: Text; region: Text; camp: string; tent: string }
export interface Media { id: number; kind: 'photo' | 'video'; blob: Blob; url: string }
export interface Report { token: string; /** One of the ready issues; missing when the issue is a different one. */ issue?: string; media: readonly Media[]; note: string }

/** Limits of one report. */
export const MAX_PHOTOS = 3, VIDEO_SECONDS = 10, MAX_NOTE = 500;

export const KINDS: Record<string, { name: Text; icon: IconName }> = {
  ac_package_60000btu: { name: ['Air conditioner', 'مكيف الهواء'], icon: 'aircon' },
  sockets_220v_usb: { name: ['Power socket', 'مقبس كهرباء'], icon: 'socket' },
  led_panels_600: { name: ['Ceiling light', 'إضاءة السقف'], icon: 'bulb' },
  fire_extinguishers: { name: ['Fire extinguisher', 'طفاية حريق'], icon: 'extinguisher' },
  bunk_beds: { name: ['Bunk bed', 'سرير بطابقين'], icon: 'bedding' },
  wc_cabins: { name: ['Toilet cabin', 'مرحاض'], icon: 'toilet' },
};

/** The likely issues that the GPM has entered for each kind of thing. */
const LIKELY: Record<string, readonly LikelyIssue[]> = {
  ac_package_60000btu: [
    { id: 'not-cooling', name: ['Not cooling', 'لا يبرد'], icon: 'warm', priority: 'high' },
    { id: 'no-power', name: ['Does not turn on', 'لا يعمل'], icon: 'power', priority: 'high' },
    { id: 'dripping', name: ['Dripping water', 'تسرب ماء'], icon: 'water', priority: 'medium' },
    { id: 'noise', name: ['Loud noise', 'صوت مرتفع'], icon: 'sound', priority: 'medium' },
    { id: 'smell', name: ['Bad smell', 'رائحة كريهة'], icon: 'smell', priority: 'medium' },
    { id: 'smoke', name: ['Smoke or sparks', 'دخان أو شرر'], icon: 'fire', priority: 'critical' },
  ],
  sockets_220v_usb: [
    { id: 'no-power', name: ['No power', 'لا توجد كهرباء'], icon: 'power', priority: 'medium' },
    { id: 'usb', name: ['USB not charging', 'منفذ USB لا يشحن'], icon: 'usb', priority: 'medium' },
    { id: 'loose', name: ['Loose cover', 'غطاء غير مثبت'], icon: 'loose', priority: 'high' },
    { id: 'broken', name: ['Broken', 'مكسور'], icon: 'broken', priority: 'high' },
    { id: 'wires', name: ['Exposed wires', 'أسلاك مكشوفة'], icon: 'cable', priority: 'critical' },
    { id: 'burnt', name: ['Burnt or sparking', 'احتراق أو شرر'], icon: 'fire', priority: 'critical' },
  ],
  led_panels_600: [
    { id: 'off', name: ['Not working', 'لا تعمل'], icon: 'power', priority: 'medium' },
    { id: 'flicker', name: ['Flickering', 'تومض'], icon: 'flicker', priority: 'medium' },
    { id: 'noise', name: ['Buzzing', 'صوت طنين'], icon: 'sound', priority: 'medium' },
    { id: 'broken', name: ['Broken cover', 'غطاء مكسور'], icon: 'broken', priority: 'medium' },
    { id: 'loose', name: ['About to fall', 'على وشك السقوط'], icon: 'loose', priority: 'critical' },
    { id: 'wires', name: ['Exposed wires', 'أسلاك مكشوفة'], icon: 'cable', priority: 'critical' },
  ],
  fire_extinguishers: [
    { id: 'missing', name: ['Missing', 'مفقودة'], icon: 'missing', priority: 'critical' },
    { id: 'pressure', name: ['Low pressure', 'ضغط منخفض'], icon: 'gauge', priority: 'high' },
    { id: 'seal', name: ['Broken seal', 'ختم مكسور'], icon: 'lock', priority: 'high' },
    { id: 'blocked', name: ['Access blocked', 'الوصول مسدود'], icon: 'blocked', priority: 'high' },
    { id: 'expired', name: ['Out of date', 'منتهية الصلاحية'], icon: 'calendar', priority: 'high' },
  ],
  bunk_beds: [
    { id: 'frame', name: ['Broken frame', 'هيكل مكسور'], icon: 'broken', priority: 'high' },
    { id: 'ladder', name: ['Loose ladder', 'سلم غير ثابت'], icon: 'ladder', priority: 'high' },
    { id: 'shaky', name: ['Bed is shaky', 'السرير يهتز'], icon: 'loose', priority: 'high' },
    { id: 'dirty', name: ['Dirty mattress', 'مرتبة متسخة'], icon: 'dirty', priority: 'medium' },
    { id: 'missing', name: ['Missing bedding', 'فرش ناقص'], icon: 'missing', priority: 'medium' },
    { id: 'wet', name: ['Wet mattress', 'مرتبة مبللة'], icon: 'water', priority: 'medium' },
  ],
  wc_cabins: [
    { id: 'clogged', name: ['Clogged', 'مسدود'], icon: 'blocked', priority: 'high' },
    { id: 'leak', name: ['Water leak', 'تسرب مياه'], icon: 'water', priority: 'high' },
    { id: 'no-water', name: ['No water', 'لا توجد مياه'], icon: 'tap', priority: 'high' },
    { id: 'dirty', name: ['Needs cleaning', 'يحتاج إلى تنظيف'], icon: 'dirty', priority: 'medium' },
    { id: 'lock', name: ['Door does not lock', 'الباب لا يُقفل'], icon: 'lock', priority: 'medium' },
    { id: 'light', name: ['No light', 'لا توجد إضاءة'], icon: 'bulb', priority: 'medium' },
  ],
};
export const likelyIssues = (item: Item): readonly LikelyIssue[] => LIKELY[item.kind] ?? [];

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
/** The thing that carries this sticker, or nothing when the token is unknown. */
export const itemOf = (token: string): Item | undefined => (Object.hasOwn(ITEMS, token) ? ITEMS[token] : undefined);

const reports = new Map<string, Report>();
let last = 430;
/** Sends the report to the manager of the camp in which the thing stands. Returns the number of the issue. */
export function sendReport(report: Report): string {
  const id = `QMS-0${++last}`;
  reports.set(id, report);
  return id;
}
export const withdrawReport = (id: string) => { reports.delete(id); };
