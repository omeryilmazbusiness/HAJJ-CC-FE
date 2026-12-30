/** How tasks and people look on both boards: colours, time, progress and the lists by type. */
import { Photo } from '../../components/Photo';
import type { Program } from '../../api/tasks';
import type { Rank, Status, Task } from './data';

export const TYPE: Record<Program, readonly [string, string]> = { c: ['Cahiziye', '#38BDF8'], i: ['Imtithal', '#F59E0B'], q: ['Quality & Quantity', '#34D399'] };
export const PRIO = { Critical: '#FB7185', High: '#F59E0B', Medium: '#94A3B8', Low: '#64748B' } as const;
/** Most urgent first. */
export const STATUS: Record<Status, string> = { Blocked: '#FB7185', 'In Progress': '#38BDF8', Opened: '#94A3B8', Done: '#34D399' };
export const PLANS = ['Ahead', 'On track', 'Slightly behind', 'Behind', 'Not started', 'Completed'] as const;
export const RANK: Record<Rank, { short: string; full: string; col: string }> = {
  gpm: { short: 'GPM', full: 'General Project Manager', col: '#BAD9E8' }, gm: { short: 'GM', full: 'Sector General Manager', col: '#F59E0B' }, sup: { short: 'Supervisor', full: 'Region Supervisor', col: '#A5B4FC' },
  cm: { short: 'Camp Manager', full: 'Camp Manager', col: '#38BDF8' }, am: { short: 'Amir', full: 'Amir', col: '#34D399' },
};

export function span(ms: number) {
  const m = Math.max(1, Math.round(ms / 60_000)), h = Math.floor(m / 60), d = Math.floor(h / 24);
  return d ? `${d}d${h % 24 ? ` ${h % 24}h` : ''}` : h ? `${h}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m}m`;
}
export function when(at: number) {
  const d = new Date(at), today = new Date(), days = Math.round((new Date(today).setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86_400_000);
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return days === 0 ? `Today ${time}` : days === 1 ? `Yesterday ${time}` : `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} ${time}`;
}
export const isLate = (t: Task) => t.due > 0 && (t.finished || Date.now()) > t.due;
/** How long there is left, or how it ended. Empty without a time limit. */
export const timeOf = (t: Task) => (!t.due ? '' : t.finished ? (isLate(t) ? `Late by ${span(t.finished - t.due)}` : 'In time') : isLate(t) ? `Overdue ${span(Date.now() - t.due)}` : span(t.due - Date.now()));

/** Percent of the time that is over; undefined without a time limit. */
export const spent = (t: Task) => (!t.due ? undefined : t.st === 'Done' ? 100 : Math.min(100, Math.max(0, Math.round(((Date.now() - t.made) / (t.due - t.made)) * 100))));
/** Progress against the time that is over. */
export function planOf(t: Task): { name: (typeof PLANS)[number] | ''; col: string } {
  const el = spent(t);
  if (t.st === 'Done') return { name: 'Completed', col: '#34D399' };
  if (t.st === 'Opened' && (el ?? 0) < 20) return { name: 'Not started', col: '#94A3B8' };
  if (el === undefined) return { name: '', col: '#38BDF8' };
  const d = t.pr - el;
  return d >= 5 ? { name: 'Ahead', col: '#34D399' } : d >= -5 ? { name: 'On track', col: '#34D399' } : d > -20 ? { name: 'Slightly behind', col: '#F59E0B' } : { name: 'Behind', col: '#FB7185' };
}

export const rowOf = (t: Task, open: () => void) => ({ id: t.id, title: t.title, st: t.st, col: STATUS[t.st], loc: t.place, crit: t.prio === 'Critical' && t.st !== 'Done', pr: t.pr, left: t.st === 'Done' ? '' : timeOf(t), ovd: isLate(t), open });

/** The three lists by type. Open work by priority and finished work last, or one group for each status. */
export function columns(tasks: readonly Task[], sorted: Record<string, boolean>, toggle: (k: Program) => void, open: (id: string) => void) {
  const prio = Object.keys(PRIO);
  return (Object.keys(TYPE) as Program[]).map((k) => {
    const list = tasks.filter((t) => t.trk === k).sort((a, b) => Number(a.st === 'Done') - Number(b.st === 'Done') || prio.indexOf(a.prio) - prio.indexOf(b.prio) || a.made - b.made), rows = (l: Task[]) => l.map((t) => rowOf(t, () => open(t.id)));
    return {
      key: k, label: TYPE[k][0], col: TYPE[k][1], n: list.length, byStatus: !!sorted[k], toggle: () => toggle(k),
      groups: sorted[k] ? (Object.keys(STATUS) as Status[]).map((st) => ({ st: st as string, col: STATUS[st], rows: rows(list.filter((t) => t.st === st)) })).filter((g) => g.rows.length) : [{ st: '', col: '', rows: rows(list) }],
    };
  });
}

/** Two letters of a name: nobody's picture is in the system. */
export const Face = ({ name, col, photo }: { name: string; col: string; photo?: string }) => {
  const w = name.replace(/\bAl-/g, '').split(' ').filter(Boolean);
  return <span className="psf" aria-hidden="true" style={{ color: col }}><Photo src={photo}>{((w[0]?.[0] ?? '') + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase()}</Photo></span>;
};
/** The insignia of a rank. */
export function Badge({ g }: { g: Rank }) {
  const star = (cx: number, cy: number, R: number) => `M${Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? R * 0.42 : R; return `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`; }).join('L')}z`;
  if (g === 'gpm') return <img src="/dc-assets/a86160e6a3.png" alt="" />;
  return <svg viewBox="0 0 44 26" height="22" aria-hidden="true">{g === 'am' ? <path d="M8 6L22 13L36 6M8 14L22 21L36 14" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /> : <path fill="currentColor" d={g === 'gm' ? star(10, 13, 7) + star(22, 13, 7) + star(34, 13, 7) : g === 'sup' ? star(15, 13, 8) + star(29, 13, 8) : star(22, 13, 9.5)} />}</svg>;
}
