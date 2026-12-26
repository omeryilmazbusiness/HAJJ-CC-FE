/** Start and end of the season, chosen in one calendar that also shows the Hijri month and the Day of Arafat. */
import { useRef, useState, type KeyboardEvent } from 'react';
import { GpmIcon } from '../shell/icons';
import type { Words } from '../screens/site/data';
import { useAway } from './away';
import { iso } from './words';

type End = 'from' | 'to';
const DAY = 864e5, at = (s: string) => new Date(`${s}T00:00:00Z`);

export function Dates({ w, from, to, arafat, onChange }: { w: Words; from: string; to: string; arafat: Date; onChange: (d: { from: string; to: string }) => void }) {
  const { T, n, ar } = w, [open, setOpen] = useState<End | null>(null), [month, setMonth] = useState(from.slice(0, 7)), box = useAway(!!open, () => setOpen(null)), grid = useRef<HTMLDivElement>(null);
  const lang = ar ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', say = (d: Date, o: Intl.DateTimeFormatOptions, l = lang) => d.toLocaleDateString(l, { ...o, timeZone: 'UTC' });
  const first = at(`${month}-01`), start = new Date(first.getTime() - first.getUTCDay() * DAY), days = Array.from({ length: 42 }, (_, i) => new Date(start.getTime() + i * DAY));
  const hijri = (d: Date) => say(d, { month: 'long', year: 'numeric' }, ar ? 'ar-SA-u-ca-islamic-umalqura-nu-arab' : 'en-GB-u-ca-islamic-umalqura').replace(/\s*(AH|هـ)$/, ''), lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0));
  const turn = (by: number) => setMonth(iso(new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + by, 1))).slice(0, 7));
  const show = (e: End) => { if (open === e) return setOpen(null); setOpen(e); setMonth((e === 'from' ? from : to).slice(0, 7)); };
  // The start leads on to the end; the end closes the calendar.
  const pick = (d: string) => { if (open === 'from') { onChange({ from: d, to: d < to ? to : iso(new Date(at(d).getTime() + DAY)) }); setOpen('to'); } else { onChange({ from, to: d }); setOpen(null); } };
  const keys = (e: KeyboardEvent) => {
    const by = ({ ArrowLeft: ar ? 1 : -1, ArrowRight: ar ? -1 : 1, ArrowUp: -7, ArrowDown: 7 } as Record<string, number>)[e.key], day = (e.target as HTMLElement).dataset.d; if (!by || !day) return;
    e.preventDefault(); const go = iso(new Date(at(day).getTime() + by * DAY)); setMonth(go.slice(0, 7)); requestAnimationFrame(() => grid.current?.querySelector<HTMLElement>(`[data-d="${go}"]`)?.focus());
  };
  const rows: [End, string, string][] = [['from', T('Work starts', 'بداية العمل'), from], ['to', T('Work ends', 'نهاية العمل'), to]], sun = iso(arafat), length = Math.round((at(to).getTime() - at(from).getTime()) / DAY) + 1;
  return (
    <div className="qs-has" ref={box}>
      {rows.map(([k, l, v]) => <div className={`qs-line${open === k ? ' on' : ''}`} key={k}><span className="lb">{l}</span><button type="button" id={`qs-${k}`} className="qs-pick" aria-expanded={open === k} aria-label={`${l}: ${say(at(v), { dateStyle: 'full' })}`} onClick={() => show(k)}><span>{say(at(v), { day: 'numeric', month: 'long', year: 'numeric' })}</span><small>{say(at(v), { weekday: 'long' })}</small><GpmIcon name="calendar" size={24} /></button></div>)}
      {open && <div className="qs-cal" role="dialog" aria-label={open === 'from' ? rows[0][1] : rows[1][1]}>
        <header><button type="button" className="turn" aria-label={T('Previous month', 'الشهر السابق')} onClick={() => turn(-1)}><GpmIcon name="back" size={22} /></button><div aria-live="polite"><b>{say(first, { month: 'long', year: 'numeric' })}</b><small>{hijri(first)}{hijri(first) !== hijri(lastDay) && ` – ${hijri(lastDay)}`}</small></div><button type="button" className="turn" aria-label={T('Next month', 'الشهر التالي')} onClick={() => turn(1)}><GpmIcon name="chevron" size={22} /></button></header>
        <div className="week" aria-hidden="true">{days.slice(0, 7).map((d) => <span key={d.getTime()}>{say(d, { weekday: ar ? 'narrow' : 'short' })}</span>)}</div>
        <div className="days" ref={grid} onKeyDown={keys}>{days.map((d) => {
          const k = iso(d), c = [k.slice(0, 7) !== month && 'out', k > from && k < to && 'in', k === from && 'a', k === to && 'b', k === sun && 'sun', k === (open === 'from' ? from : to) && 'on'].filter(Boolean).join(' ');
          return <button type="button" key={k} data-d={k} className={c} disabled={open === 'to' && k <= from} aria-pressed={k === from || k === to} aria-label={say(d, { dateStyle: 'full' }) + (k === sun ? `${T(', ', '، ')}${T('Day of Arafat', 'يوم عرفة')}` : '')} onClick={() => pick(k)}><i>{n(d.getUTCDate())}</i></button>;
        })}</div>
        <footer><span className="sun">{T('Day of Arafat', 'يوم عرفة')}{T(': ', ': ')}{say(arafat, { day: 'numeric', month: 'long' })}</span><b>{n(length)} {T('days', 'يومًا')}</b></footer>
      </div>}
    </div>
  );
}
