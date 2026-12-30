/** All QR codes of the camps by place, down to each thing in a tent: which exist, which do not, and where to create them. */
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import './qr.css';
import { Stage } from '../../dc/Stage';
import type { ShellProps } from '../../dc/types';
import { GpmHeader } from '../../shell/GpmHeader';
import { Soft } from '../../shell/Soft';
import { BrandMark, GpmIcon, type IconName } from '../../shell/icons';
import { partFor, useCampParts } from '../site/contractors';
import { words, type Text, type Words } from '../site/data';
import { explain } from '../../api/problems';
import { cancelCode, createCodes, linksOf, readCodes } from '../../api/qr';
import { readSite } from '../../api/world';
import { RadarLoader } from '../../components/RadarLoader';
import { COUNT, build, CRITICAL, KINDS, PLACES, ROOTS, childrenOf, codeOf, criticalMissing, endOf, isCritical, kindOf, lineOf, made, madeOn, nameOf, noteOf, numberOf, parentOf, pathOf, tentAt, totals, within, type Only, type Totals } from './data';
import { SIZE, qrPath } from './encode';

type View = 'places' | 'list';
interface Filter { only: Only; /** As in totals(). */ kind: number; q: string }
const PAGE = 100, SHEET = 24;

const matches = (t: Totals, only: Only, i: number, end?: number) => { const n = within(t, i, end); return only === 'all' ? n.all : n[only]; };
const shows = (t: Totals, only: Only, i: number) => !!t.fits[i] && (only === 'all' || !!made[i] === (only === 'made'));

/** The links inside the QRs come from the backend, a sheet of codes at a time. What was asked once is known until the screen is opened again: a place that was removed and added again has another link. */
const links = new Map<string, string>();
function useLinks(codes: readonly string[]) {
  const [, setN] = useState(0), all = codes.join(' ');
  useEffect(() => {
    let on = true;
    const ask = all.split(' ').filter((c) => c && !links.has(c));
    if (ask.length) void linksOf(ask).then((l) => { l.forEach((link, c) => links.set(c, link)); if (on) setN((n) => n + 1); }).catch(() => undefined);
    return () => { on = false; };
  }, [all]);
}
function Qr({ code, className }: { code: string; className?: string }) {
  const link = links.get(code), d = useMemo(() => (link ? qrPath(link) : ''), [link]);
  // Until the link is there the place stays empty: a wrong QR is worse than none.
  if (!link) return <svg className={className} viewBox={`-3 -3 ${SIZE + 6} ${SIZE + 6}`} aria-hidden="true" />;
  return <svg className={className} viewBox={`-3 -3 ${SIZE + 6} ${SIZE + 6}`} shapeRendering="crispEdges" role="img" aria-label={`QR ${code}`}><path d={d} fill="currentColor" /></svg>;
}
/** Whether the place or thing itself has a code. */
const Mark = ({ on, w }: { on: boolean; w: Words }) => {
  const label = on ? w.T('QR created', 'رمز QR موجود') : w.T('QR not created', 'رمز QR غير موجود');
  return <span className={`ymk${on ? ' on' : ''}`} role="img" aria-label={label} title={label}><GpmIcon name={on ? 'code' : 'missing'} size={20} /></span>;
};
const Bar = ({ part, all }: { part: number; all: number }) => <i className="ybr"><i style={{ width: `${all ? (part / all) * 100 : 0}%` }} /></i>;

type Urgent = readonly Int32Array[];
const urgentIn = (u: Urgent, i: number) => u.map((x) => x[endOf[i]] - x[i]);
const Critical = ({ w }: { w: Words }) => <em className="ycx">{w.T('Critical', 'حرج')}</em>;

/** Matte menu under a button. */
function Menu({ label, value, icon, on, wide, children }: { label: string; value: string; icon?: IconName; on: boolean; wide?: boolean; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', down);
    return () => document.removeEventListener('pointerdown', down);
  }, [open]);
  return (
    <div className="ymw" ref={box} onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}>
      <button type="button" className={`ymb${on ? ' on' : ''}`} aria-haspopup="true" aria-expanded={open} aria-label={`${label}: ${value}`} onClick={() => setOpen(!open)}>{icon && <GpmIcon name={icon} size={20} />}<span>{value}</span><GpmIcon name="down" size={14} /></button>
      <Soft>{open && <div className={`ymn${wide ? ' wide' : ''}`} role="group" aria-label={label}>{children(() => setOpen(false))}</div>}</Soft>
    </div>
  );
}

function Row({ i, on, inside, t, u, only, w, onPick }: { u: Urgent; i: number; on: boolean; inside: boolean; t: Totals; only: Only; w: Words; onPick: (i: number) => void }) {
  const n = within(t, i), note = noteOf(i), box = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (on || inside) box.current?.scrollIntoView({ block: 'nearest' }); }, [on, inside]);
  return (
    <li><button ref={box} type="button" className={`yrw${on ? ' on' : inside ? ' in' : ''}`} aria-pressed={on} onClick={() => onPick(i)}>
      <Mark on={!!made[i]} w={w} />
      <span className="yrx"><b>{w.N(w.X(nameOf(i)))}</b>{note && <small>{w.X(note)}</small>}<Bar part={n.made} all={n.all} /></span>
      <span className={`yrn ${only === 'missing' ? 'no' : ''}`}>{w.n(only === 'all' ? n.all : n[only])}<span>{urgentIn(u, i).map((c, k) => { if (!c) return null; const label = w.T(`${w.n(c)} ${KINDS[CRITICAL[k]].many[0].toLowerCase()} without a QR`, `${KINDS[CRITICAL[k]].many[1]} بلا رمز: ${w.n(c)}`); return <i key={k} role="img" aria-label={label} title={label}><GpmIcon name={KINDS[CRITICAL[k]].icon} size={16} /></i>; })}</span></span>
    </button></li>
  );
}

/** The things of one tent: a row for each kind, opened into its single codes. */
function Things({ tent, pick, t, filter, w, onPick, onCreate }: { tent: number; pick: number; t: Totals; filter: Filter; w: Words; onPick: (i: number) => void; onCreate: (from: number, end: number) => void }) {
  const groups = useMemo(() => {
    const out: { kind: number; from: number; end: number }[] = [];
    for (let i = tent + 1; i < endOf[tent]; i++) { const g = out[out.length - 1]; if (g?.kind === kindOf[i]) g.end = i + 1; else out.push({ kind: kindOf[i], from: i, end: i + 1 }); }
    return out;
  }, [tent]);
  const [open, setOpen] = useState(-1);
  const at = pick >= 0 && kindOf[pick] >= PLACES ? kindOf[pick] : filter.kind >= PLACES ? filter.kind : -1;
  const [of, setOf] = useState(tent);
  // Choosing the tent itself leaves open what was open; another tent starts closed.
  useEffect(() => { if (at >= 0 || tent !== of) setOpen(at); setOf(tent); }, [at, tent, of]);
  return (
    <ul className="yth">
      {groups.map(({ kind, from, end }) => {
        const n = within(t, from, end), k = KINDS[kind], here = open === kind;
        if (!matches(t, filter.only, from, end)) return null;
        return (
          <li key={kind} className={`${here ? 'open' : ''}${isCritical(kind) ? ' top' : ''}`}>
            <button type="button" className="ykd" aria-expanded={here} onClick={() => setOpen(here ? -1 : kind)}>
              <GpmIcon name={k.icon} size={22} /><b>{w.X(end - from > 1 ? k.many : k.name)}{isCritical(kind) && <Critical w={w} />}</b>
              <span className="ykn"><b className={n.missing ? '' : 'all'}>{w.n(n.made)}</b> / {w.n(n.all)}</span>
              <Bar part={n.made} all={n.all} /><GpmIcon name="down" size={16} />
            </button>
            {here && <div className="yun">
              {Array.from({ length: end - from }, (_, u) => from + u).filter((i) => shows(t, filter.only, i)).map((i) => (
                <button key={i} type="button" className={made[i] ? 'on' : ''} aria-pressed={i === pick} aria-label={`${w.N(w.X(nameOf(i)))}, ${made[i] ? w.T('created', 'موجود') : w.T('not created', 'غير موجود')}`} onClick={() => onPick(i)}><GpmIcon name={made[i] ? 'code' : 'missing'} size={22} />{w.N(numberOf(i))}</button>
              ))}
              {n.missing > 1 && <button type="button" className="yad" onClick={() => onCreate(from, end)}><GpmIcon name="plus" size={18} />{w.T(`Create ${w.n(n.missing)} missing`, `إنشاء ${w.n(n.missing)} ناقصة`)}</button>}
            </div>}
          </li>
        );
      })}
    </ul>
  );
}

function Column({ title, count, children, empty }: { title: string; count?: string; children: ReactNode; empty?: string }) {
  return <section className="ycl" aria-label={title}><h2>{title}{count && <span>{count}</span>}</h2>{empty ? <p className="yem">{empty}</p> : children}</section>;
}

function Places({ pick, t, u, filter, w, onPick, onCreate }: { u: Urgent; pick: number; t: Totals; filter: Filter; w: Words; onPick: (i: number) => void; onCreate: (from: number, end: number) => void }) {
  const path = pathOf(pick), titles = [w.T('Sector', 'القطاع'), w.T('Region', 'المنطقة'), w.T('Camp', 'المخيم'), w.T('Tent', 'الخيمة')];
  const pickFirst = [w.T('Choose a sector', 'اختر قطاعًا'), w.T('Choose a region', 'اختر منطقة'), w.T('Choose a camp', 'اختر مخيمًا'), w.T('Choose a tent', 'اختر خيمة')];
  return (
    <div className="ycs">
      {titles.map((title, level) => {
        const from = level ? path[level - 1] : -1, rows = (level ? (from === undefined ? [] : childrenOf(from)) : ROOTS).filter((i) => matches(t, filter.only, i) > 0);
        return (
          <Column key={level} title={title} count={rows.length ? w.n(rows.length) : undefined} empty={level && from === undefined ? pickFirst[level - 1] : undefined}>
            <ul key={from}>{rows.map((i) => <Row key={i} i={i} on={i === pick} inside={path[level] === i && i !== pick} t={t} u={u} only={filter.only} w={w} onPick={onPick} />)}</ul>
          </Column>
        );
      })}
      <Column title={w.T('Inside the tent', 'داخل الخيمة')} empty={path[3] === undefined ? pickFirst[3] : undefined}>
        {path[3] !== undefined && <Things tent={path[3]} pick={pick} t={t} filter={filter} w={w} onPick={onPick} onCreate={onCreate} />}
      </Column>
    </div>
  );
}

/** One line for each code, wherever it is. */
function List({ scope, pick, t, filter, w, onScope, onPick, onCreate }: { scope: number; pick: number; t: Totals; filter: Filter; w: Words; onScope: (i: number) => void; onPick: (i: number) => void; onCreate: (from: number, end: number) => void }) {
  const [page, setPage] = useState(0), box = useRef<HTMLUListElement>(null);
  const start = scope < 0 ? 0 : scope, end = scope < 0 ? COUNT : endOf[scope], n = matches(t, filter.only, start, end), last = Math.max(0, Math.ceil(n / PAGE) - 1), at = Math.min(page, last);
  useEffect(() => { setPage(0); }, [scope, filter]);
  useEffect(() => { box.current?.scrollTo(0, 0); }, [at, scope, filter]);
  const rows: number[] = [];
  // Critical things without a code come first, then what else has none, then the codes that exist.
  let skip = at * PAGE;
  for (const has of [0, 1]) for (const top of [true, false]) for (let i = start; i < end && rows.length < PAGE; i++) if ((made[i] ? 1 : 0) === has && isCritical(kindOf[i]) === top && shows(t, filter.only, i) && skip-- <= 0) rows.push(i);
  const path = scope < 0 ? [] : pathOf(scope), any = [w.T('All sectors', 'كل القطاعات'), w.T('All regions', 'كل المناطق'), w.T('All camps', 'كل المخيمات'), w.T('All tents', 'كل الخيام')];
  return (
    <div className="yls">
      <div className="ysc">
        {any.slice(0, path.length + 1).map((label, level) => {
          const above = level ? path[level - 1] : -1, options = level ? childrenOf(above) : ROOTS, value = path[level];
          return (
            <Menu key={level} label={w.X(KINDS[level].name)} value={value === undefined ? label : w.N(w.X(nameOf(value)))} on={value !== undefined}>
              {(close) => <><button type="button" aria-pressed={value === undefined} onClick={() => { onScope(above); close(); }}>{label}</button>{options.map((i) => <button key={i} type="button" aria-pressed={value === i} onClick={() => { onScope(i); close(); }}>{w.N(w.X(nameOf(i)))}<span>{w.n(matches(t, filter.only, i))}</span></button>)}</>}
            </Menu>
          );
        })}
        <span className="ypg">
          <span>{n ? w.T(`${w.n(at * PAGE + 1)} to ${w.n(Math.min(n, (at + 1) * PAGE))} of ${w.n(n)}`, `${w.n(at * PAGE + 1)} إلى ${w.n(Math.min(n, (at + 1) * PAGE))} من ${w.n(n)}`) : ''}</span>
          <button type="button" disabled={!at} aria-label={w.T('Previous page', 'الصفحة السابقة')} onClick={() => setPage(at - 1)}><GpmIcon name="back" size={20} /></button>
          <button type="button" className="nx" disabled={at >= last} aria-label={w.T('Next page', 'الصفحة التالية')} onClick={() => setPage(at + 1)}><GpmIcon name="back" size={20} /></button>
        </span>
      </div>
      <div className="yhd" aria-hidden="true"><span>{w.T('Code', 'الرمز')}</span><span>{w.T('For', 'المعدة أو المكان')}</span><span>{w.T('Sector', 'القطاع')}</span><span>{w.T('Region', 'المنطقة')}</span><span>{w.T('Camp', 'المخيم')}</span><span>{w.T('Tent', 'الخيمة')}</span><span>{w.T('Status', 'الحالة')}</span></div>
      <ul ref={box}>
        {rows.map((i) => {
          const p = pathOf(i), cell = (l: number) => <span>{p[l] === undefined ? '' : w.N(w.X(nameOf(p[l])).replace(/^(Camp|Tent|مخيم|خيمة) /, ''))}</span>;
          return (
            <li key={i} className={i === pick ? 'on' : ''}>
              <button type="button" className="yli" aria-pressed={i === pick} onClick={() => onPick(i)}>
                <span className="yco"><Mark on={!!made[i]} w={w} /><bdi dir="ltr">{codeOf(i)}</bdi></span>
                <b><GpmIcon name={KINDS[kindOf[i]].icon} size={20} />{w.N(w.X(kindOf[i] < PLACES ? KINDS[kindOf[i]].name : nameOf(i)))}{isCritical(kindOf[i]) && <Critical w={w} />}</b>{cell(0)}{cell(1)}{cell(2)}{cell(3)}
                {made[i] ? <span className="yok">{w.T('Created', 'موجود')}</span> : <span />}
              </button>
              {!made[i] && <button type="button" className="ycr" onClick={() => onCreate(i, i + 1)}><GpmIcon name="plus" size={18} />{w.T('Create', 'إنشاء')}</button>}
            </li>
          );
        })}
      </ul>
      {!n && <p className="yem">{w.T('No codes match this filter.', 'لا توجد رموز مطابقة.')}</p>}
    </div>
  );
}

function Detail({ i, t, u, filter, w, onCreate, onPrint, onCancel }: { u: Urgent; i: number; t: Totals; filter: Filter; w: Words; onCancel: (i: number) => Promise<Text | undefined>; onCreate: (from: number, end: number, own?: boolean, critical?: boolean) => void; onPrint: (from: number, end: number, own?: boolean) => void }) {
  const code = codeOf(i), on = !!made[i], path = pathOf(i), k = KINDS[kindOf[i]], place = kindOf[i] < PLACES, inside = within(t, i + 1, endOf[i]), tent = place ? undefined : tentAt(i);
  const { parts } = useCampParts(tent && { id: tent.camp }), firm = tent && partFor(lineOf(i), tent, parts)?.contractor;
  useLinks(on ? [code] : []);
  const [copied, setCopied] = useState(false), [sure, setSure] = useState(false), [ending, setEnding] = useState(false), [fault, setFault] = useState<Text>();
  const end = async () => { setEnding(true); setFault(undefined); const no = await onCancel(i); setEnding(false); setFault(no); if (!no) setSure(false); };
  useEffect(() => { if (!copied) return; const id = window.setTimeout(() => setCopied(false), 1600); return () => window.clearTimeout(id); }, [copied]);
  const kind = filter.kind >= PLACES ? w.X(KINDS[filter.kind].many) : '', urgent = place ? urgentIn(u, i) : [], first = urgent.reduce((a, b) => a + b, 0);
  return (
    <aside className="ydt" key={i} aria-label={w.T('Selected code', 'الرمز المحدد')}>
      <div className={`yqr${on ? '' : ' no'}`}>{on ? <Qr code={code} /> : <GpmIcon name="code" size={76} />}<i /><i /><i /><i /></div>
      <span className={`yst${on ? ' on' : ''}`}><i />{on ? w.T(`Created ${madeOn(i).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`, `أُنشئ في ${madeOn(i).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' })}`) : w.T('Not created', 'غير موجود')}{isCritical(kindOf[i]) && <Critical w={w} />}</span>
      <h2>{w.N(w.X(nameOf(i)))}</h2>
      <button type="button" className="ycd" title={w.T('Copy code', 'نسخ الرمز')} onClick={() => { void navigator.clipboard?.writeText(code).catch(() => undefined); setCopied(true); }}><bdi dir="ltr">{code}</bdi><GpmIcon name={copied ? 'check' : 'copy'} size={18} /></button>
      <div className="yac">
        {on ? <button type="button" className="ybt" onClick={() => onPrint(i, i + 1, true)}>{w.T('Print label', 'طباعة الملصق')}</button> : <button type="button" className="ybt" onClick={() => onCreate(i, i + 1, true)}><GpmIcon name="plus" size={20} />{w.T('Create QR', 'إنشاء رمز QR')}</button>}
        {on && !sure && <button type="button" className="yln no" onClick={() => setSure(true)}>{w.T('Cancel this code', 'إلغاء هذا الرمز')}</button>}
        {on && sure && <div className="yso" role="group" aria-label={w.T('Confirm', 'تأكيد')}>
          <p role={fault ? 'alert' : undefined}>{fault ? w.X(fault) : w.T('The printed sticker stops working. This cannot be undone, but you can create a new code afterwards.', 'سيتوقف الملصق المطبوع عن العمل. لا يمكن التراجع عن ذلك، ولكن يمكنك إنشاء رمز جديد بعدها.')}</p>
          <button type="button" className="yln" disabled={ending} onClick={() => { setSure(false); setFault(undefined); }}>{w.T('Keep', 'إبقاء')}</button><button type="button" className="yln no" disabled={ending} onClick={() => void end()}>{ending ? w.T('One moment…', 'لحظة…') : w.T('Yes, cancel it', 'نعم، إلغاء')}</button>
        </div>}
      </div>
      {path.length > 1 && <dl>
        {path.slice(0, -1).map((p, level) => <div key={p}><dt>{w.X(KINDS[level].name)}</dt><dd>{w.N(w.X(nameOf(p)).replace(/^(Camp|Tent|مخيم|خيمة) /, ''))}</dd></div>)}
        {firm && <div className="wide"><dt>{w.T('Contractor', 'المقاول')}</dt><dd>{firm.name}</dd></div>}
      </dl>}
      {place && inside.all > 0 && <section>
        <h3>{kind || w.T(`Inside this ${k.name[0].toLowerCase()}`, `داخل ${kindOf[i] === 0 ? 'القطاع' : kindOf[i] === 1 ? 'المنطقة' : kindOf[i] === 2 ? 'المخيم' : 'الخيمة'}`)}</h3>
        <p><b>{w.n(inside.made)}</b> / {w.n(inside.all)}<span>{w.T('created', 'موجود')}</span></p>
        <Bar part={inside.made} all={inside.all} />
        {first > 0 && filter.kind === -1 && !filter.q && <div className="yur"><span>{w.T('Critical first', 'الحرج أولاً')}</span>{urgent.map((c, k) => c > 0 && <p key={k}><GpmIcon name={KINDS[CRITICAL[k]].icon} size={20} />{w.X(KINDS[CRITICAL[k]].many)}<b>{w.n(c)}</b></p>)}<button type="button" className="ybt" onClick={() => onCreate(i + 1, endOf[i], false, true)}><GpmIcon name="plus" size={20} />{w.T(`Create ${w.n(first)} critical`, `إنشاء ${w.n(first)} حرجة`)}</button></div>}
        {inside.missing > 0 && <button type="button" className="yln no" onClick={() => onCreate(i + 1, endOf[i])}><GpmIcon name="plus" size={20} />{w.T(`Create ${first > 0 && filter.kind === -1 ? 'all ' : ''}${w.n(inside.missing)} missing`, `إنشاء ${w.n(inside.missing)} ناقصة`)}</button>}
        {inside.made > 0 && <button type="button" className="yln" onClick={() => onPrint(i + 1, endOf[i])}><GpmIcon name="tasks" size={20} />{w.T(`Print ${w.n(inside.made)} labels`, `طباعة ${w.n(inside.made)} ملصقًا`)}</button>}
      </section>}
    </aside>
  );
}

/** The sticker itself: the QR, what it stands for and its code. */
const Label = ({ i }: { i: number }) => { const n = nameOf(i); return (
  <div className="ylb"><Qr code={codeOf(i)} /><div><span className="ylg"><BrandMark size={16} />HAJJ 360</span><b>{n[0]}</b><b dir="rtl">{n[1]}</b><code>{codeOf(i).replace('/', '\u200b/')}</code></div></div>
); };
/** More sheets than this would keep the browser busy for too long; the rest follows in the next part. */
const MOST = 50 * SHEET;

/** The labels to be printed: the first sheet of each part is shown, and the printer gets all of them. */
function PrintSheet({ codes, w, onClose }: { codes: readonly number[]; w: Words; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null), pages = Math.ceil(codes.length / SHEET), parts = Math.ceil(codes.length / MOST);
  const [part, setPart] = useState(0), [step, setStep] = useState<'ready' | 'loading' | 'printing'>('ready'), [error, setError] = useState('');
  const now = codes.slice(part * MOST, (part + 1) * MOST), first = part * (MOST / SHEET);
  useLinks(now.slice(0, SHEET).map(codeOf));
  const print = async () => {
    setStep('loading'); setError('');
    try {
      const ask = now.map(codeOf).filter((c) => !links.has(c));
      if (ask.length) (await linksOf(ask)).forEach((link, c) => links.set(c, link));
      // A sticker without its QR must not reach the printer.
      const without = ask.filter((c) => !links.has(c)).length;
      if (without) { setError(w.T(`${w.n(without)} of these codes are no longer in use. Open the screen again.`, `${w.n(without)} من هذه الرموز لم تعد مستخدمة. افتح الشاشة مرة أخرى.`)); setStep('ready'); return; }
      setStep('printing');
    } catch (e) { setError(w.X(explain(e, ['The labels did not load. Try again.', 'لم يتم تحميل الملصقات. حاول مرة أخرى.']) as Text)); setStep('ready'); }
  };
  useEffect(() => {
    if (step !== 'printing') return;
    const done = () => { if (part + 1 < parts) { setPart(part + 1); setStep('ready'); } else onClose(); };
    window.addEventListener('afterprint', done, { once: true });
    // The sheets are on the page now; the fonts have to be there too.
    void document.fonts.ready.then(() => window.print());
    return () => window.removeEventListener('afterprint', done);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);
  useEffect(() => { const from = document.activeElement as HTMLElement | null; box.current?.focus(); return () => from?.focus?.(); }, []);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
    if (e.key !== 'Tab') return;
    const f = [...box.current!.querySelectorAll('button')], i = f.indexOf(document.activeElement as HTMLButtonElement);
    e.preventDefault();
    f[(i + (e.shiftKey ? (i < 0 ? 0 : -1) : 1) + f.length) % f.length].focus();
  };
  return (
    <div className="yqw" onKeyDown={onKey}>
      <div className="yqb" onClick={onClose} />
      <div className="yqp" ref={box} role="dialog" aria-modal="true" aria-label={w.T('Print labels', 'طباعة الملصقات')} tabIndex={-1}>
        <div className="yph"><h2>{w.T('Print labels', 'طباعة الملصقات')}</h2><span>{codes.length === 1 ? w.T('1 label', 'ملصق واحد') : w.T(`${w.n(codes.length)} labels on ${w.n(pages)} A4 ${pages === 1 ? 'sheet' : 'sheets'}`, `${w.n(codes.length)} ملصقًا، ${w.n(pages)} ورقة A4`)}</span><button type="button" aria-label={w.T('Close', 'إغلاق')} onClick={onClose}><GpmIcon name="close" size={22} /></button></div>
        <div className={`ysh${codes.length === 1 ? ' one' : ''}`} dir="ltr">
          {now.slice(0, SHEET).map((i) => <Label key={i} i={i} />)}
        </div>
        <div className="ypf">
          {error ? <p role="alert">{error}</p> : parts > 1 && <p>{w.T(`Part ${w.n(part + 1)} of ${w.n(parts)}: sheets ${w.n(first + 1)} to ${w.n(first + Math.ceil(now.length / SHEET))}`, `الجزء ${w.n(part + 1)} من ${w.n(parts)}: الأوراق ${w.n(first + 1)} إلى ${w.n(first + Math.ceil(now.length / SHEET))}`)}</p>}
          <button type="button" onClick={onClose}>{w.T('Cancel', 'إلغاء')}</button><button type="button" className="ybt" disabled={step !== 'ready'} onClick={() => void print()}>{step === 'loading' ? w.T('Preparing', 'جارٍ التحضير') : w.T('Print', 'طباعة')}</button>
        </div>
      </div>
      {step === 'printing' && createPortal(
        <div className="qr-paper" dir="ltr">{Array.from({ length: Math.ceil(now.length / SHEET) }, (_, p) => <section key={p}>{now.slice(p * SHEET, (p + 1) * SHEET).map((i) => <Label key={i} i={i} />)}</section>)}</div>, document.body)}
    </div>
  );
}

/** Reads the places and the codes each time the screen is opened. */
export function QrScreen(shell: ShellProps) {
  const w = useMemo(() => words(shell.lang), [shell.lang]), { T } = w;
  const [state, setState] = useState<'loading' | 'ready' | Text>('loading'), [turn, setTurn] = useState(0);
  useEffect(() => {
    let on = true;
    setState('loading');
    Promise.all([readSite(), readCodes()]).then(([places, codes]) => { if (on) { links.clear(); build(places, codes); setState(COUNT ? 'ready' : ['There are no places yet. Add a region, a camp and a tent in the control panel first.', 'لا توجد أماكن بعد. أضف منطقة ومخيمًا وخيمة في لوحة التحكم أولًا.']); } })
      .catch((e) => { if (on) setState(explain(e, ['The data did not load. Try again.', 'لم يتم تحميل البيانات. حاول مرة أخرى.']) as Text); });
    return () => { on = false; };
  }, [turn]);
  if (state === 'ready') return <Codes {...shell} />;
  return (
    <Stage className="sc-qr" onNavigate={shell.onNavigate}>
      <div dir={w.ar ? 'rtl' : 'ltr'} className={w.ar ? 'yr rtl' : 'yr'}>
        <GpmHeader {...shell} active="qr" />
        <main className="ym"><div className="ywt">{state === 'loading' ? <RadarLoader /> : <><p role="alert">{w.X(state)}</p><button type="button" className="ybt" onClick={() => setTurn(turn + 1)}>{T('Try again', 'حاول مرة أخرى')}</button></>}</div></main>
      </div>
    </Stage>
  );
}

function Codes(shell: ShellProps) {
  const w = useMemo(() => words(shell.lang), [shell.lang]), { T } = w;
  const [view, setView] = useState<View>('places');
  const [filter, setFilter] = useState<Filter>({ only: 'all', kind: -1, q: '' });
  const [pick, setPick] = useState(0);
  const [scope, setScope] = useState(-1);
  const [version, setVersion] = useState(0);
  const [print, setPrint] = useState<readonly number[] | null>(null);
  const [toast, setToast] = useState<{ text: string; /** It stays until the next one. */ stay?: boolean; bad?: boolean } | null>(null);
  const q = useDeferredValue(filter.q);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const t = useMemo(() => totals(filter.kind, q), [filter.kind, q, version]);
  // The figures of the places above count every kind.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const every = useMemo(() => totals(-1, q), [q, version]);
  const each = useMemo(() => { const out = KINDS.map(() => ({ all: 0, missing: 0 })); for (let i = 0; i < COUNT; i++) if (every.fits[i]) { out[kindOf[i]].all++; if (!made[i]) out[kindOf[i]].missing++; } return out; }, [every]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const u = useMemo(criticalMissing, [version]);
  const figure = (kind: number) => { let all = 0, missing = 0; each.forEach((e, k) => { if (kind === -2 ? k >= PLACES && !isCritical(k) : k === kind) { all += e.all; missing += e.missing; } }); return { all, made: all - missing }; };

  // What no longer fits the filter closes: go up to the nearest place that still holds something, then down to the first match.
  const last = useRef(t.fits), lastOnly = useRef(filter.only);
  useEffect(() => {
    if (last.current === t.fits && lastOnly.current === filter.only) return;
    const changed = lastOnly.current !== filter.only || filter.q || filter.kind !== -1;
    last.current = t.fits; lastOnly.current = filter.only;
    if (!changed || !matches(t, filter.only, 0, COUNT)) return;
    setPick((p) => {
      if (matches(t, filter.only, p)) return p;
      let x = p;
      while (x >= 0 && !matches(t, filter.only, x)) x = parentOf[x];
      if (x < 0) x = ROOTS.find((r) => matches(t, filter.only, r))!;
      while (kindOf[x] < 3 && !shows(t, filter.only, x)) { const next = childrenOf(x).find((c) => matches(t, filter.only, c)); if (next === undefined) break; x = next; }
      return x;
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter.only, filter.kind, q]);

  useEffect(() => { if (!toast || toast.stay) return; const id = window.setTimeout(() => setToast(null), 7000); return () => window.clearTimeout(id); }, [toast]);
  const listed = (from: number, end: number, has: boolean, own = false) => { const out: number[] = []; for (let i = from; i < end; i++) if (!!made[i] === has && (own || t.fits[i])) out.push(i); return out; };
  const busy = useRef(false);
  /** The backend keeps the codes. Many of them take a while: they appear as they are made. */
  const create = async (from: number, end: number, own?: boolean, critical?: boolean) => {
    if (busy.current) return;
    const add = listed(from, end, false, own).filter((i) => !critical || isCritical(kindOf[i])); let n = 0, drawn = 0;
    if (!add.length) return;
    const tell = (bad?: Text) => {
      const part = T(`${w.n(n)} of ${w.n(add.length)} QR codes created`, `أُنشئ ${w.n(n)} من ${w.n(add.length)} رمزًا`), all = add.length === 1 ? T(`${codeOf(add[0])} created`, `أُنشئ الرمز ${codeOf(add[0])}`) : T(`${w.n(n)} QR codes created`, `أُنشئ ${w.n(n)} رمزًا`);
      setToast({ text: bad ? `${n ? `${part}. ` : ''}${w.X(bad)}` : n === add.length ? all : part, stay: !!bad || n < add.length, bad: !!bad });
    };
    busy.current = true; tell();
    try {
      await createCodes(add.map((i) => ({ i, level: Math.min(kindOf[i], PLACES), code: codeOf(i), name: nameOf(i)[0] })), (step) => {
        step.forEach(({ i }) => { made[i] = 2; }); n += step.length;
        // Counting everything again takes a moment, so not after every tent.
        if (Date.now() - drawn > 1000) { drawn = Date.now(); setVersion((v) => v + 1); tell(); }
      });
      tell();
    } catch (e) { tell(explain(e) as Text); } finally { busy.current = false; setVersion((v) => v + 1); }
  };
  const cancel = async (i: number): Promise<Text | undefined> => {
    const code = codeOf(i);
    try { await cancelCode(code); } catch (e) { return explain(e, ['It did not work. Try again.', 'لم تنجح العملية. حاول مرة أخرى.']) as Text; }
    made[i] = 0; links.delete(code); setVersion((v) => v + 1);
    setToast({ text: T(`${code} cancelled`, `أُلغي الرمز ${code}`) });
  };
  const sum = within(t, 0, COUNT);
  const set = (f: Partial<Filter>) => setFilter({ ...filter, ...f });
  const big: [Only, string, number][] = [['all', T('QR codes needed', 'الرموز المطلوبة'), sum.all], ['made', T('Created', 'الموجودة'), sum.made], ['missing', T('Not created', 'غير الموجودة'), sum.missing]];
  const small: [number, string][] = [...CRITICAL.map((k): [number, string] => [k, w.X(KINDS[k].many)]), [0, T('Sectors', 'القطاعات')], [1, T('Regions', 'المناطق')], [2, T('Camps', 'المخيمات')], [3, T('Tents', 'الخيام')], [-2, T('Other things', 'معدات أخرى')]];
  const kindName = filter.kind === -1 ? T('All types', 'كل الأنواع') : filter.kind === -2 ? T('Other things', 'معدات أخرى') : w.X(KINDS[filter.kind].many);
  const none = !matches(t, filter.only, 0, COUNT);

  return (
    <Stage className="sc-qr" onNavigate={shell.onNavigate}>
      <div dir={w.ar ? 'rtl' : 'ltr'} className={w.ar ? 'yr rtl' : 'yr'}>
        <GpmHeader {...shell} active="qr" />
        <main className="ym">
          <div className="ytl">
            <h1>{T('QR codes', 'رموز QR')}</h1>
            <div className="ytb" role="group" aria-label={T('View', 'العرض')}>{([['places', T('By place', 'حسب المكان')], ['list', T('List', 'القائمة')]] as [View, string][]).map(([k, label]) => <button key={k} type="button" aria-pressed={view === k} onClick={() => { if (k === 'list' && view !== 'list') setScope(-1); setView(k); }}>{label}</button>)}</div>
            <div className={`yts${toast?.bad ? ' no' : ''}`} role="status">{toast && <><i /><bdi>{toast.text}</bdi></>}</div>
            <label className="yse"><GpmIcon name="search" size={20} /><input type="search" value={filter.q} placeholder={T('Code, camp, tent or thing', 'رمز أو مخيم أو خيمة أو معدة')} aria-label={T('Search QR codes', 'البحث في رموز QR')} onChange={(e) => set({ q: e.target.value })} /></label>
            <Menu label={T('Type', 'النوع')} value={kindName} icon={filter.kind >= 0 ? KINDS[filter.kind].icon : 'code'} on={filter.kind !== -1} wide>
              {(close) => <>
                <button type="button" aria-pressed={filter.kind === -1} onClick={() => { set({ kind: -1 }); close(); }}><GpmIcon name="code" size={20} />{T('All types', 'كل الأنواع')}</button>
                {[...CRITICAL, ...KINDS.keys()].filter((i, at) => at < CRITICAL.length || !isCritical(i)).map((i) => [KINDS[i], i] as const).map(([k, i]) => each[i].all > 0 && <button key={i} type="button" aria-pressed={filter.kind === i} onClick={() => { set({ kind: i }); close(); }}><GpmIcon name={k.icon} size={20} />{w.X(k.many)}<span className={filter.only === 'missing' ? 'no' : ''}>{w.n(filter.only === 'all' ? each[i].all : filter.only === 'missing' ? each[i].missing : each[i].all - each[i].missing)}</span></button>)}
              </>}
            </Menu>
          </div>

          <div className="yfg">
            <div className="ybg" role="group" aria-label={T('Status', 'الحالة')}>{big.map(([k, label, n]) => <button key={k} type="button" className={k} aria-pressed={filter.only === k} onClick={() => set({ only: k })}><span>{label}</span><b>{w.n(n)}</b></button>)}</div>
            <div className="ysm" role="group" aria-label={T('Type', 'النوع')}>{small.map(([k, label]) => { const f = figure(k), top = isCritical(k); return <button key={k} type="button" className={top ? 'top' : ''} aria-pressed={filter.kind === k} onClick={() => set({ kind: filter.kind === k ? -1 : k })}><span>{top && <GpmIcon name={KINDS[k].icon} size={20} />}{label}{top && <Critical w={w} />}</span><b>{w.n(f.made)}<small> / {w.n(f.all)}</small></b><Bar part={f.made} all={f.all} /></button>; })}</div>
          </div>

          <div className="ybd">
            {none ? <p className="yem">{T('No codes match this filter.', 'لا توجد رموز مطابقة.')} <button type="button" onClick={() => setFilter({ only: 'all', kind: -1, q: '' })}>{T('Clear the filter', 'مسح التصفية')}</button></p>
              : view === 'places' ? <Places pick={pick} t={t} u={u} filter={filter} w={w} onPick={setPick} onCreate={create} />
                : <List scope={scope} pick={pick} t={t} filter={filter} w={w} onScope={setScope} onPick={setPick} onCreate={create} />}
            <Detail key={pick} i={pick} t={t} u={u} filter={filter} w={w} onCreate={create} onCancel={cancel} onPrint={(from, end, own) => setPrint(listed(from, end, true, own))} />
          </div>
        </main>
        <Soft>{print && <PrintSheet codes={print} w={w} onClose={() => setPrint(null)} />}</Soft>
      </div>
    </Stage>
  );
}

export default QrScreen;
