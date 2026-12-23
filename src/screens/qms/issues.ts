/**
 * QMS issues as the GPM sees them. All data in this module is MOCK data: decisions and their log live in memory for the
 * life of the page, so they survive switching screens but not a reload.
 */
import { useSyncExternalStore } from 'react';

/** English, Arabic */
export type Text = readonly [string, string];
export type Status = 'awaiting' | 'blocked' | 'approved' | 'returned';
export type Priority = 'critical' | 'high' | 'medium';
export type Zone = 'Arafat' | 'Mina';
export type Country = 'Turkey' | 'Egypt' | 'Iraq';
export type Action = 'reported' | 'submitted' | 'returned' | 'approved' | 'blocked';

export interface LogEntry {
  action: Action;
  at: number;
  by: Text;
  /** Number of the submission that this entry sends or decides on. */
  round?: number;
  note?: Text;
}

export interface Issue {
  id: string;
  title: Text;
  category: Text;
  priority: Priority;
  zone: Zone;
  country: Country;
  camp: number;
  tent: string;
  contractor: Text;
  /** What the field report says. */
  report: Text;
  before: string;
  /** Photo taken after the work. Missing while the work has not been done. */
  after?: string;
  video?: string;
  status: Status;
  /** Oldest first. Never edited, only appended to. */
  log: readonly LogEntry[];
}

const HOUR = 3600000;
const T0 = Date.now();
const ago = (hours: number) => T0 - hours * HOUR;

const FIELD: Text = ['Field team', 'الفريق الميداني'];
const GPM: Text = ['GPM', 'مدير المشروع العام'];
const HARAMAIN: Text = ['Haramain Electrical', 'الحرمين للكهرباء'];
const LUMEN: Text = ['Lumen Gulf Lighting', 'لومن الخليج للإضاءة'];
const RAWABI: Text = ['Rawabi Furnishing', 'الروابي للتأثيث'];
const MAWRID: Text = ['Al Mawrid Water', 'المورد للمياه'];
const SARHAD: Text = ['Abu Sarhad', 'أبو سرحد'];
const NAJM: Text = ['Najm Safety Systems', 'نجم لأنظمة السلامة'];
const BADDAD: Text = ['Al Baddad', 'البداد'];
const SEC: Text = ['Saudi Electricity Co.', 'الشركة السعودية للكهرباء'];

const ELECTRICAL: Text = ['Electrical', 'الكهرباء'];
const FIRE: Text = ['Fire safety', 'السلامة من الحريق'];
const PLUMBING: Text = ['Plumbing', 'السباكة'];
const BEDDING: Text = ['Bedding', 'الفرش'];

const reported = (hours: number): LogEntry => ({ action: 'reported', at: ago(hours), by: FIELD });
const submitted = (hours: number, by: Text, round: number, en: string, ar: string): LogEntry => ({ action: 'submitted', at: ago(hours), by, round, note: [en, ar] });
const returned = (hours: number, round: number, en: string, ar: string): LogEntry => ({ action: 'returned', at: ago(hours), by: GPM, round, note: [en, ar] });
const blocked = (hours: number, by: Text, en: string, ar: string): LogEntry => ({ action: 'blocked', at: ago(hours), by, note: [en, ar] });

const SAMPLE: readonly Issue[] = [
  {
    id: 'QMS-0379', title: ['Loose power socket cover', 'غطاء مقبس كهرباء غير مثبت'], category: ELECTRICAL, priority: 'critical',
    zone: 'Mina', country: 'Turkey', camp: 1, tent: '133', contractor: HARAMAIN, status: 'awaiting',
    report: ['Socket is loose and exposes the terminals when pressed.', 'المقبس غير مثبت ويكشف الأطراف الكهربائية عند الضغط عليه.'],
    before: '/qms/cc731d98.webp', after: '/qms/after-socket.webp', video: '/qms/video-socket.webm',
    log: [
      reported(31),
      submitted(20, HARAMAIN, 1, 'Cover tightened.', 'تم شد الغطاء.'),
      returned(17, 1, 'Cover still moves in the video. Replace the back box and test it under load.', 'ما زال الغطاء يتحرك في الفيديو. استبدلوا العلبة الخلفية واختبروها تحت الحمل.'),
      submitted(2, HARAMAIN, 2, 'Back box replaced, socket fixed flush to the wall and load tested.', 'تم استبدال العلبة الخلفية وتثبيت المقبس على الجدار واختباره تحت الحمل.'),
    ],
  },
  {
    id: 'QMS-0391', title: ['Water leak at Fonten joint', 'تسرب مياه عند وصلة فونتن'], category: PLUMBING, priority: 'high',
    zone: 'Arafat', country: 'Egypt', camp: 2, tent: '064', contractor: MAWRID, status: 'awaiting',
    report: ['Drip at the joint is wetting the floor near the sleeping area.', 'تنقيط عند الوصلة يبلل الأرضية قرب منطقة النوم.'],
    before: '/qms/abc4ad49.webp', after: '/qms/after-leak.webp', video: '/qms/video-leak.webm',
    log: [reported(27), submitted(5, MAWRID, 1, 'Joint sealed. No drip after a 2 hour pressure test.', 'تم إحكام الوصلة. لا تنقيط بعد اختبار ضغط لمدة ساعتين.')],
  },
  {
    id: 'QMS-0415', title: ['Backup generator offline', 'المولد الاحتياطي متوقف'], category: ['Power', 'الطاقة'], priority: 'high',
    zone: 'Arafat', country: 'Egypt', camp: 2, tent: '001', contractor: SEC, status: 'awaiting',
    report: ['Generator did not start during the load test.', 'لم يعمل المولد أثناء اختبار الحمل.'],
    before: '/qms/c0163a31.webp', after: '/qms/after-generator.webp', video: '/qms/video-generator.webm',
    log: [reported(12), submitted(1, SEC, 1, 'Starter battery replaced. Ran 40 minutes at full load.', 'تم استبدال بطارية التشغيل. عمل 40 دقيقة بالحمل الكامل.')],
  },
  {
    id: 'QMS-0386', title: ['Flickering lights in sleeping area', 'إضاءة متذبذبة في منطقة النوم'], category: ['Lighting', 'الإضاءة'], priority: 'medium',
    zone: 'Arafat', country: 'Turkey', camp: 1, tent: '112', contractor: LUMEN, status: 'awaiting',
    report: ['Overhead light dims and flickers every few seconds.', 'الإضاءة العلوية تخفت وتتذبذب كل بضع ثوانٍ.'],
    before: '/qms/before-light.webp', after: '/qms/c335194b.webp', video: '/qms/video-light.webm',
    log: [reported(44), submitted(9, LUMEN, 1, 'Loose connection repaired, all lamps steady.', 'تم إصلاح التوصيل المرتخي وجميع المصابيح مستقرة.')],
  },
  {
    id: 'QMS-0372', title: ['Torn tent flap', 'تمزق في قماش الخيمة'], category: ['Structure', 'الهياكل'], priority: 'medium',
    zone: 'Arafat', country: 'Iraq', camp: 6, tent: '190', contractor: SARHAD, status: 'awaiting',
    report: ['Flap is torn along the lower hem and no longer closes.', 'القماش ممزق عند الحافة السفلية ولم يعد يُغلق.'],
    before: '/qms/5cf03adc.webp', after: '/qms/after-tent.webp', video: '/qms/video-tent.webm',
    log: [
      reported(70),
      submitted(50, SARHAD, 1, 'Tear closed with repair tape.', 'أُغلق التمزق بشريط إصلاح.'),
      returned(47, 1, 'Tape will not hold in the wind. Replace the panel.', 'الشريط لن يصمد أمام الرياح. استبدلوا اللوح.'),
      submitted(28, SARHAD, 2, 'Panel replaced.', 'تم استبدال اللوح.'),
      returned(25, 2, 'The lower hem is not visible. Send a photo of the whole flap.', 'الحافة السفلية غير ظاهرة. أرسلوا صورة للقماش كاملًا.'),
      submitted(6, SARHAD, 3, 'New photo and video show the full flap down to the hem.', 'الصورة والفيديو الجديدان يظهران القماش كاملًا حتى الحافة.'),
    ],
  },
  {
    id: 'QMS-0404', title: ['Stained mattress', 'مرتبة متسخة'], category: BEDDING, priority: 'medium',
    zone: 'Mina', country: 'Turkey', camp: 2, tent: '145', contractor: RAWABI, status: 'awaiting',
    report: ['Mattress has liquid stains across the surface.', 'توجد بقع سوائل على سطح المرتبة.'],
    before: '/qms/02656b3e.webp', after: '/qms/after-mattress.webp', video: '/qms/video-mattress.webm',
    log: [reported(22), submitted(4, RAWABI, 1, 'Mattress cleaned and disinfected.', 'تم تنظيف المرتبة وتعقيمها.')],
  },
  {
    id: 'QMS-0398', title: ['Emergency exit blocked by crates', 'مخرج الطوارئ مسدود بالصناديق'], category: FIRE, priority: 'critical',
    zone: 'Mina', country: 'Iraq', camp: 5, tent: '118', contractor: NAJM, status: 'blocked',
    report: ['Supply crates are stacked across the rear emergency exit.', 'صناديق الإمداد مكدسة أمام مخرج الطوارئ الخلفي.'],
    before: '/qms/d1453084.webp', video: '/qms/video-exit.webm',
    log: [reported(29), blocked(8, NAJM, 'No storage area assigned for the crates.', 'لم تُخصص منطقة تخزين للصناديق.')],
  },
  {
    id: 'QMS-0412', title: ['Exposed wiring at tent entrance', 'أسلاك مكشوفة عند مدخل الخيمة'], category: ELECTRICAL, priority: 'critical',
    zone: 'Arafat', country: 'Iraq', camp: 7, tent: '212', contractor: HARAMAIN, status: 'blocked',
    report: ['Loose cables around the panel, within reach of pilgrims.', 'كابلات مرتخية حول اللوحة في متناول الحجاج.'],
    before: '/qms/7f326515.webp',
    log: [reported(14), blocked(3, HARAMAIN, 'Waiting for a power shutdown permit.', 'بانتظار تصريح فصل التيار.')],
  },
  {
    id: 'QMS-0407', title: ['Cooling unit smoking', 'دخان من وحدة التبريد'], category: ['HVAC', 'التكييف'], priority: 'high',
    zone: 'Arafat', country: 'Turkey', camp: 1, tent: '087', contractor: BADDAD, status: 'blocked',
    report: ['Outdoor unit gives off smoke and sparks. Power is off.', 'الوحدة الخارجية تصدر دخانًا وشررًا. التيار مفصول.'],
    before: '/qms/ccc0e6fa.webp', video: '/qms/video-ac.webm',
    log: [reported(25), blocked(19, BADDAD, 'Replacement compressor is not in stock.', 'الضاغط البديل غير متوفر في المخزون.')],
  },
  {
    id: 'QMS-0409', title: ['Fire extinguisher missing', 'طفاية حريق مفقودة'], category: FIRE, priority: 'high',
    zone: 'Mina', country: 'Egypt', camp: 3, tent: '031', contractor: NAJM, status: 'blocked',
    report: ['The mounting point by the entrance is empty.', 'موضع التثبيت عند المدخل فارغ.'],
    before: '/qms/720d940b.webp',
    log: [reported(38), blocked(26, NAJM, 'Certified units are held at customs.', 'الوحدات المعتمدة محتجزة في الجمارك.')],
  },
  {
    id: 'QMS-0344', title: ['Stained mattress', 'مرتبة متسخة'], category: BEDDING, priority: 'medium',
    zone: 'Mina', country: 'Iraq', camp: 4, tent: '152', contractor: RAWABI, status: 'approved',
    report: ['Mattress has liquid stains.', 'توجد بقع سوائل على المرتبة.'],
    before: '/qms/02656b3e.webp', after: '/qms/after-mattress.webp', video: '/qms/video-mattress.webm',
    log: [
      reported(110),
      submitted(96, RAWABI, 1, 'Mattress replaced from stock.', 'تم استبدال المرتبة من المخزون.'),
      { action: 'approved', at: ago(94), by: GPM, round: 1 },
    ],
  },
  {
    id: 'QMS-0368', title: ['Water leak above sleeping area', 'تسرب مياه فوق منطقة النوم'], category: PLUMBING, priority: 'high',
    zone: 'Arafat', country: 'Iraq', camp: 6, tent: '176', contractor: MAWRID, status: 'returned',
    report: ['Water drips from the ceiling joint.', 'المياه تتساقط من وصلة السقف.'],
    before: '/qms/abc4ad49.webp', after: '/qms/after-leak.webp', video: '/qms/video-leak.webm',
    log: [
      reported(60),
      submitted(30, MAWRID, 1, 'Joint sealed.', 'تم إحكام الوصلة.'),
      returned(23, 1, 'Concrete is still wet. Find the source and repeat the pressure test.', 'الخرسانة ما زالت رطبة. حددوا المصدر وأعيدوا اختبار الضغط.'),
    ],
  },
];

let issues: readonly Issue[] = SAMPLE;
const listeners = new Set<() => void>();

export function useIssues(): readonly Issue[] {
  return useSyncExternalStore(
    (onChange) => { listeners.add(onChange); return () => { listeners.delete(onChange); }; },
    () => issues,
  );
}

export const lastOf = (issue: Issue, action: Action) => issue.log.filter((e) => e.action === action).at(-1);
/** How many times the issue has been submitted for approval. */
export const roundOf = (issue: Issue) => lastOf(issue, 'submitted')?.round ?? 0;

/** Records the GPM's decision. Only an issue that awaits approval can be decided, and sending back needs an explanation. */
export function decide(id: string, action: 'approved' | 'returned', by: string, note: string): boolean {
  const issue = issues.find((x) => x.id === id);
  const text = note.trim();
  if (issue?.status !== 'awaiting' || (action === 'returned' && !text)) return false;
  const entry: LogEntry = { action, at: Date.now(), by: [by, by], round: roundOf(issue), note: text ? [text, text] : undefined };
  issues = issues.map((x) => (x.id === id ? { ...x, status: action, log: [...x.log, entry] } : x));
  listeners.forEach((notify) => notify());
  return true;
}
