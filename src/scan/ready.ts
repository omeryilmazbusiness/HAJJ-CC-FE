/**
 * The ready issues: what can go wrong with each kind of thing in a tent. The GPM enters them on the QMS board, and the page
 * behind a QR sticker shows them as buttons.
 */
import type { IconName } from '../shell/icons';

/** English, Arabic */
export type Text = readonly [string, string];
/** The camp manager gets it with the report. */
export type Priority = 'critical' | 'high' | 'medium';
export interface ReadyIssue { id: string; name: Text; icon: IconName; priority: Priority }

/** The things in a tent by their name in the backend. `code`: the letters in the code of a thing that has its own sticker. */
export const KINDS: Record<string, { name: Text; icon: IconName; code?: string }> = {
  ac_unit: { name: ['Air conditioner', 'مكيف الهواء'], icon: 'aircon', code: 'AC' },
  water_point: { name: ['Water dispenser', 'برادة المياه'], icon: 'water', code: 'WP' },
  power_socket: { name: ['Power socket', 'مقبس كهرباء'], icon: 'socket', code: 'SK' },
  ceiling_light: { name: ['Ceiling light', 'إضاءة السقف'], icon: 'bulb', code: 'LED' },
  fire_extinguisher: { name: ['Fire extinguisher', 'طفاية حريق'], icon: 'extinguisher', code: 'FE' },
  smoke_detector: { name: ['Smoke detector', 'كاشف دخان'], icon: 'bell', code: 'SD' },
  bunk_bed: { name: ['Bunk bed', 'سرير بطابقين'], icon: 'bedding', code: 'BED' },
  sofa_bed: { name: ['Sofa bed', 'سرير أريكة'], icon: 'bedding' },
  bedding: { name: ['Pillow and blanket', 'وسادة وبطانية'], icon: 'bedding' },
  carpet: { name: ['Carpet', 'السجاد'], icon: 'copy' },
  shoe_shelf: { name: ['Shoe shelf', 'رف الأحذية'], icon: 'ladder' },
  fan: { name: ['Fan', 'مروحة'], icon: 'cooling', code: 'FAN' },
  screen: { name: ['Screen', 'شاشة'], icon: 'screen', code: 'SCR' },
  speaker: { name: ['Speaker', 'مكبر صوت'], icon: 'sound', code: 'SPK' },
  mosquito_trap: { name: ['Mosquito trap', 'مصيدة بعوض'], icon: 'open', code: 'MT' },
  small_bin: { name: ['Small bin', 'سلة صغيرة'], icon: 'bin' },
  large_bin: { name: ['Large bin', 'حاوية كبيرة'], icon: 'bin' },
  door: { name: ['Door', 'الباب'], icon: 'exit' },
  tent_cover: { name: ['Tent cover', 'غطاء الخيمة'], icon: 'camp' },
  cooker: { name: ['Cooker', 'موقد'], icon: 'fire', code: 'CK' },
  toilet: { name: ['Toilet cabin', 'مرحاض'], icon: 'toilet', code: 'WC' },
  shower: { name: ['Shower', 'دش'], icon: 'water', code: 'SHW' },
  basin: { name: ['Basin', 'مغسلة'], icon: 'tap', code: 'BS' },
  fridge: { name: ['Fridge', 'ثلاجة'], icon: 'company', code: 'FR' },
};
/** The drawings to choose from for a ready issue. */
export const ISSUE_ICONS: readonly IconName[] = ['power', 'broken', 'loose', 'missing', 'dirty', 'water', 'tap', 'blocked', 'warm', 'cooling', 'sound', 'smell', 'fire', 'cable', 'electric', 'flicker', 'bulb', 'usb', 'gauge', 'lock', 'ladder', 'calendar', 'bin', 'issue'];

const PRIORITY: Record<string, Priority> = { critical: 'critical', high: 'high' };
/** As the backend keeps it. A drawing or an urgency that the screens do not know becomes the plainest one. */
export const toReady = (x: { id: string; name: string; name_ar: string; icon: string; severity: string }): ReadyIssue => ({
  id: x.id, name: [x.name, x.name_ar], icon: (ISSUE_ICONS as readonly string[]).includes(x.icon) ? x.icon as IconName : 'issue', priority: PRIORITY[x.severity] ?? 'medium',
});
