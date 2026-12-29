/**
 * The ready issues: what can go wrong with each kind of thing in a tent. The GPM enters them on the QMS board, and the page
 * behind a QR sticker shows them as buttons. The backend keeps the new ones. MOCK: the lists on the screens are those of this
 * browser until reading, changing and removing are connected too.
 */
import { useSyncExternalStore } from 'react';
import type { IconName } from '../shell/icons';

/** English, Arabic */
export type Text = readonly [string, string];
/** The camp manager gets it with the report. */
export type Priority = 'critical' | 'high' | 'medium';
export interface ReadyIssue { id: string; name: Text; icon: IconName; priority: Priority }

/** The things that carry a sticker, by their line in the equipment list. */
export const KINDS: Record<string, { name: Text; icon: IconName }> = {
  ac_package_60000btu: { name: ['Air conditioner', 'مكيف الهواء'], icon: 'aircon' },
  water_dispenser: { name: ['Water dispenser', 'برادة المياه'], icon: 'water' },
  sockets_220v_usb: { name: ['Power socket', 'مقبس كهرباء'], icon: 'socket' },
  led_panels_600: { name: ['Ceiling light', 'إضاءة السقف'], icon: 'bulb' },
  fire_extinguishers: { name: ['Fire extinguisher', 'طفاية حريق'], icon: 'extinguisher' },
  smoke_detectors: { name: ['Smoke detector', 'كاشف دخان'], icon: 'bell' },
  bunk_beds: { name: ['Bunk bed', 'سرير بطابقين'], icon: 'bedding' },
  sofa_beds: { name: ['Sofa bed', 'سرير أريكة'], icon: 'bedding' },
  pillow_blanket_sets: { name: ['Pillow and blanket', 'وسادة وبطانية'], icon: 'bedding' },
  carpet_m2: { name: ['Carpet', 'السجاد'], icon: 'copy' },
  shoe_shelf_pairs: { name: ['Shoe shelf', 'رف الأحذية'], icon: 'ladder' },
  electric_fans: { name: ['Fan', 'مروحة'], icon: 'cooling' },
  screen_65in: { name: ['Screen', 'شاشة'], icon: 'screen' },
  speakers: { name: ['Speaker', 'مكبر صوت'], icon: 'sound' },
  mosquito_traps: { name: ['Mosquito trap', 'مصيدة بعوض'], icon: 'open' },
  bins_10l: { name: ['Small bin', 'سلة صغيرة'], icon: 'bin' },
  bins_50l: { name: ['Large bin', 'حاوية كبيرة'], icon: 'bin' },
  door: { name: ['Door', 'الباب'], icon: 'exit' },
  shell: { name: ['Tent cover', 'غطاء الخيمة'], icon: 'camp' },
  wc_cabins: { name: ['Toilet cabin', 'مرحاض'], icon: 'toilet' },
  showers: { name: ['Shower', 'دش'], icon: 'water' },
  basins: { name: ['Basin', 'مغسلة'], icon: 'tap' },
  fridge: { name: ['Fridge', 'ثلاجة'], icon: 'company' },
};
/** The drawings to choose from for a ready issue. */
export const ISSUE_ICONS: readonly IconName[] = ['power', 'broken', 'loose', 'missing', 'dirty', 'water', 'tap', 'blocked', 'warm', 'cooling', 'sound', 'smell', 'fire', 'cable', 'electric', 'flicker', 'bulb', 'usb', 'gauge', 'lock', 'ladder', 'calendar', 'bin', 'issue'];

const OFF: ReadyIssue = { id: 'off', name: ['Not working', 'لا يعمل'], icon: 'power', priority: 'medium' };
const BROKEN: ReadyIssue = { id: 'broken', name: ['Broken', 'مكسور'], icon: 'broken', priority: 'medium' };
const LOOSE: ReadyIssue = { id: 'loose', name: ['Loose', 'غير مثبت'], icon: 'loose', priority: 'high' };
const NOT_THERE: ReadyIssue = { id: 'missing', name: ['Missing', 'مفقود'], icon: 'missing', priority: 'medium' };
const DIRTY: ReadyIssue = { id: 'dirty', name: ['Dirty', 'متسخ'], icon: 'dirty', priority: 'medium' };
const WET: ReadyIssue = { id: 'wet', name: ['Wet', 'مبلل'], icon: 'water', priority: 'medium' };
const TORN: ReadyIssue = { id: 'torn', name: ['Torn', 'ممزق'], icon: 'broken', priority: 'medium' };
const NOISE: ReadyIssue = { id: 'noise', name: ['Loud noise', 'صوت مرتفع'], icon: 'sound', priority: 'medium' };
const SMELL: ReadyIssue = { id: 'smell', name: ['Bad smell', 'رائحة كريهة'], icon: 'smell', priority: 'medium' };
const LEAK: ReadyIssue = { id: 'leak', name: ['Water leak', 'تسرب مياه'], icon: 'water', priority: 'high' };
const NO_WATER: ReadyIssue = { id: 'no-water', name: ['No water', 'لا توجد مياه'], icon: 'tap', priority: 'high' };
const CLOGGED: ReadyIssue = { id: 'clogged', name: ['Clogged', 'مسدود'], icon: 'blocked', priority: 'high' };
/** What the lists hold before the GPM changes them: sample entries. */
const FIRST: Record<string, readonly ReadyIssue[]> = {
  ac_package_60000btu: [
    { id: 'not-cooling', name: ['Not cooling', 'لا يبرد'], icon: 'warm', priority: 'high' },
    { id: 'no-power', name: ['Does not turn on', 'لا يعمل'], icon: 'power', priority: 'high' },
    { id: 'dripping', name: ['Dripping water', 'تسرب ماء'], icon: 'water', priority: 'medium' },
    { id: 'noise', name: ['Loud noise', 'صوت مرتفع'], icon: 'sound', priority: 'medium' },
    { id: 'smell', name: ['Bad smell', 'رائحة كريهة'], icon: 'smell', priority: 'medium' },
    { id: 'smoke', name: ['Smoke or sparks', 'دخان أو شرر'], icon: 'fire', priority: 'critical' },
  ],
  water_dispenser: [
    { id: 'no-water', name: ['No water', 'لا توجد مياه'], icon: 'tap', priority: 'critical' },
    { id: 'warm', name: ['Water is warm', 'الماء دافئ'], icon: 'warm', priority: 'high' },
    { id: 'no-power', name: ['Does not turn on', 'لا تعمل'], icon: 'power', priority: 'high' },
    { id: 'leak', name: ['Water leak', 'تسرب مياه'], icon: 'water', priority: 'high' },
    { id: 'smell', name: ['Bad smell or taste', 'رائحة أو طعم كريه'], icon: 'smell', priority: 'high' },
    { id: 'dirty', name: ['Dirty', 'متسخة'], icon: 'dirty', priority: 'medium' },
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
  sofa_beds: [BROKEN, WET, DIRTY, NOT_THERE], pillow_blanket_sets: [NOT_THERE, DIRTY, WET, TORN], carpet_m2: [DIRTY, WET, TORN, LOOSE], shoe_shelf_pairs: [BROKEN, LOOSE, NOT_THERE],
  smoke_detectors: [{ id: 'beeping', name: ['Beeping', 'يصدر صفيرًا'], icon: 'sound', priority: 'high' }, { ...OFF, priority: 'critical' }, { ...NOT_THERE, priority: 'critical' }, LOOSE],
  electric_fans: [OFF, NOISE, BROKEN, DIRTY], screen_65in: [OFF, BROKEN, NOISE, LOOSE], speakers: [OFF, NOISE, LOOSE], mosquito_traps: [OFF, DIRTY, NOT_THERE],
  bins_10l: [{ id: 'full', name: ['Full', 'ممتلئة'], icon: 'gauge', priority: 'medium' }, SMELL, BROKEN, NOT_THERE], bins_50l: [{ id: 'full', name: ['Full', 'ممتلئة'], icon: 'gauge', priority: 'medium' }, SMELL, BROKEN, NOT_THERE],
  door: [{ id: 'lock', name: ['Does not close', 'لا يُغلق'], icon: 'lock', priority: 'high' }, { id: 'blocked', name: ['Exit blocked', 'المخرج مسدود'], icon: 'blocked', priority: 'critical' }, BROKEN, LOOSE],
  shell: [TORN, { id: 'leak', name: ['Water comes in', 'يتسرب الماء'], icon: 'water', priority: 'high' }, { ...LOOSE, priority: 'critical' }, DIRTY],
  showers: [LEAK, NO_WATER, CLOGGED, DIRTY], basins: [LEAK, NO_WATER, CLOGGED, DIRTY], fridge: [OFF, NOISE, LEAK, DIRTY],
};

const KEY = 'hajj360_ready_issues';
type Lists = Record<string, readonly ReadyIssue[]>;
/** Only the lists that the GPM has changed. */
function read(): Lists {
  try {
    const all: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? '{}');
    return all && typeof all === 'object' ? Object.fromEntries(Object.entries(all).filter(([k, l]) => KINDS[k] && Array.isArray(l))) : {};
  } catch { return {}; }
}
let own = read();
const NONE: readonly ReadyIssue[] = [], listeners = new Set<() => void>(), tell = () => listeners.forEach((l) => l());
// Another tab of this browser may have changed them.
window.addEventListener('storage', (e) => { if (e.key === KEY) { own = read(); tell(); } });

export const readyIssues = (kind: string): readonly ReadyIssue[] => own[kind] ?? FIRST[kind] ?? NONE;
export const useReadyIssues = (kind: string) => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => readyIssues(kind));
export function saveReadyIssues(kind: string, list: readonly ReadyIssue[]) {
  own = { ...own, [kind]: list };
  try { window.localStorage.setItem(KEY, JSON.stringify(own)); } catch { /* Without storage they last as long as the page. */ }
  tell();
}
