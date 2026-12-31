import { createContext, useContext, type CSSProperties } from 'react';
import { GpmIcon } from '../../shell/icons';
import type { Action, Issue, Priority, Role, Status, Text } from './issues';

export const ICON = {
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4',
  filter: 'M4 5h16l-6 7.5V19l-4-2v-4.5L4 5z',
  chevron: 'M9 6l6 6-6 6',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  phone: 'M21 16.500v3a1.500 1.500 0 01-1.700 1.500A17 17 0 013 4.700 1.500 1.500 0 014.500 3h3l1.700 4.500-2 1.500a13 13 0 006 6l1.500-2z',
  back: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3',
  alert: 'M12 4l9 16H3zM12 10v4M12 17h.01',
  play: 'M8 5.5v13l10.5-6.5z',
  pause: 'M8 5v14M16 5v14',
  expand: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
};

export const COLOR = { cyan: '#38BDF8', amber: '#F59E0B', rose: '#FB7185', green: '#34D399', gray: '#94A3B8' };
export const PRIORITY: Record<Priority, { t: Text; c: string }> = {
  critical: { t: ['Critical', 'حرجة'], c: COLOR.rose },
  high: { t: ['High', 'عالية'], c: COLOR.amber },
  medium: { t: ['Medium', 'متوسطة'], c: COLOR.gray },
};
export const STATUS: Record<Status, { t: Text; c: string }> = {
  open: { t: ['Open', 'مفتوحة'], c: COLOR.gray },
  awaiting: { t: ['In review', 'قيد المراجعة'], c: COLOR.cyan },
  blocked: { t: ['Blocked', 'متعثرة'], c: COLOR.rose },
  approved: { t: ['Completed', 'مكتملة'], c: COLOR.green },
  returned: { t: ['Sent back', 'أُعيدت'], c: COLOR.amber },
  rejected: { t: ['Rejected', 'مرفوضة'], c: COLOR.gray },
};
export const ACTION: Record<Action, { t: Text; c: string }> = {
  reported: { t: ['Reported', 'تم الإبلاغ'], c: COLOR.gray },
  acknowledged: { t: ['Seen', 'تم الاطلاع'], c: COLOR.gray },
  accepted: { t: ['Accepted', 'قُبلت'], c: COLOR.gray },
  started: { t: ['Work started', 'بدأ العمل'], c: COLOR.gray },
  submitted: { t: ['Sent for review', 'أُرسلت للمراجعة'], c: COLOR.cyan },
  returned: STATUS.returned,
  approved: STATUS.approved,
  blocked: STATUS.blocked,
  rejected: STATUS.rejected,
};
export const ZONE: Record<string, Text> = { Arafat: ['Arafat', 'عرفات'], Mina: ['Mina', 'منى'] };
export const ROLE: Record<Role, Text> = { manager: ['Camp Manager', 'مدير المخيم'], region_supervisor: ['Supervisor', 'المشرف'], sector_gm: ['General Manager', 'المدير العام'], gpm: ['GPM', 'مدير المشروع العام'] };

const arDigits = (s: string) => s.replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[Number(x)]);

export function makeLocale(ar: boolean) {
  const tag = ar ? 'ar-u-nu-arab-ca-gregory' : 'en-GB';
  const T = (text: Text) => text[ar ? 1 : 0];
  const N = (n: number | string) => (ar ? arDigits(String(n)) : String(n));
  const clock = new Intl.DateTimeFormat(tag, { hour: '2-digit', minute: '2-digit', hour12: false });
  const day = new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'short' });
  const dayStart = (ms: number) => new Date(ms).setHours(0, 0, 0, 0);
  return {
    ar, T, N,
    /** "Today 08:12", "Yesterday 21:05", "20 Dec 14:45" */
    when: (at: number) => {
      const days = Math.round((dayStart(Date.now()) - dayStart(at)) / 86400000);
      const d = days === 0 ? T(['Today', 'اليوم']) : days === 1 ? T(['Yesterday', 'أمس']) : day.format(at);
      return `${d} ${clock.format(at)}`;
    },
    /** Time passed since then: "2h", "1d" */
    since: (at: number) => {
      const h = Math.floor((Date.now() - at) / 3600000);
      if (h < 1) return T(['Now', 'الآن']);
      return h < 24 ? N(h) + T(['h', ' س']) : N(Math.floor(h / 24)) + T(['d', ' ي']);
    },
    place: (x: Pick<Issue, 'camp' | 'tent' | 'country'>) => [!x.camp && T(x.country), x.camp && `${T(['Camp', 'مخيم'])} ${N(x.camp)}`, x.tent > 0 && `${T(['Tent', 'خيمة'])} ${N(String(x.tent).padStart(3, '0'))}`].filter(Boolean).join(' · '),
  };
}

const Locale = createContext(makeLocale(false));
export const LocaleScope = Locale.Provider;
export const useL = () => useContext(Locale);

export const tint = (c: string) => ({ '--c': c }) as CSSProperties;

export function Icon({ d, size = 18, fill }: { d: string; size?: number; fill?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export function Dot({ of }: { of: { t: Text; c: string } }) {
  const { T } = useL();
  return <span className="qst" style={{ color: of.c }}><i />{T(of.t)}</span>;
}

/** The newest picture of the issue, or the drawing of the thing when it was reported with one tap. */
export function Cover({ issue, size }: { issue: Issue; size: number }) {
  const shot = [...issue.after, ...issue.before].find((x) => !x.video);
  return shot ? <img src={shot.url} alt="" loading="lazy" /> : <span className="qno"><GpmIcon name={issue.icon} size={size} /></span>;
}
