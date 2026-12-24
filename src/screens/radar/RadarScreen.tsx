/** Tents screen as a radar display: the map as drawn light, the readiness dial, the target panel and the tent hologram. */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import './radar.css';
import { Stage } from '../../dc/Stage';
import type { ShellProps } from '../../dc/types';
import { GpmHeader } from '../../shell/GpmHeader';
import { useIssues, type Issue } from '../qms/issues';
import {
  PARTS, REGIONS, SECTORS, SECTOR_AT, SECTOR_NAMES, SHARED, TENTS_PER_REGION, TENTS_PER_SECTOR,
  locate, meanReadiness, openIssues, regionAt, stateOf, tally, tentAt, tentDetail, type IssueMap, type Text,
} from '../camp/camps';
import { GROUPS, SHARED_INFO } from '../camp/sharedInfo';
import { SHARED_TYPES } from '../camp/areas';
import { QIBLA, regionOf, type Mode, type RadarMap } from './map';
import type { HoloScene } from './holoScene';
import type { RadarKit } from './kit';
import { arabic } from './gl';
import { ViewSwitch, type TentsView } from '../tents/ViewSwitch';

const ICE = '#7FE3FF', AMBER = '#FFB547', RED = '#FF4D61', DIM = '#5E7C92';
const PART_TINTS = [ICE, AMBER, DIM, RED];
const PART_STATES: Text[] = [['Completed', 'مكتمل'], ['In progress', 'قيد التنفيذ'], ['Not started', 'لم يبدأ'], ['Issue', 'مشكلة']];
const STATES: Text[] = [['Ready', 'جاهزة'], ['At risk', 'معرّضة للخطر'], ['QMS issue', 'مشكلة جودة']];
const STATUS: Record<Issue['status'], Text> = { awaiting: ['Awaiting approval', 'بانتظار الاعتماد'], blocked: ['Blocked', 'متوقفة'], returned: ['Sent back', 'أُعيدت'], approved: ['Approved', 'معتمدة'] };
const MODES: { id: Mode; name: Text; d: string }[] = [
  { id: 'auto', name: ['Auto', 'تلقائي'], d: 'M12 3a9 9 0 109 9M12 3l3 3M12 3l-3 3' },
  { id: 'overview', name: ['Overview', 'نظرة عامة'], d: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z' },
  { id: 'radar', name: ['Top-down', 'علوي'], d: 'M12 21a9 9 0 110-18 9 9 0 010 18zM12 16a4 4 0 110-8 4 4 0 010 8zM12 12l6-6' },
  { id: 'street', name: ['Street', 'الشارع'], d: 'M4 21L9 3M20 21L15 3M12 5v3M12 11v3M12 17v3' },
  { id: 'target', name: ['QMS issues', 'مشكلات الجودة'], d: 'M12 2v4M12 18v4M2 12h4M18 12h4M12 8a4 4 0 100 8 4 4 0 000-8z' },
];
const NEWS: [Text, Text][] = [
  [['Camp 2 checklist review', 'مراجعة قائمة فحص المخيم ٢'], ['14:00', '١٤:٠٠']],
  [['Contractor sign-off, Al Baddad', 'اعتماد المقاول، البداد'], ['16:30', '١٦:٣٠']],
  [['Water pressure re-test, Fonten', 'إعادة اختبار الضغط، فونتن'], ['Tomorrow 08:00', 'غدًا ٠٨:٠٠']],
  [['Arafat tent handover window opens', 'بدء نافذة تسليم خيام عرفات'], ['Day −3', 'اليوم −٣']],
  [['Mina checklist deadline moved up 12h', 'تقديم موعد قائمة منى ١٢ ساعة'], ['Notice', 'تنبيه']],
  [['Weather advisory, heat 41°C', 'تنبيه طقس، حرارة ٤١°'], ['Advisory', 'إرشاد']],
];
const ARROWS: Record<string, [number, number]> = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const c = (v: string) => ({ '--c': v }) as CSSProperties;
const put = (el: HTMLElement | SVGElement | null, p: readonly number[] | null) => { if (!el) return; el.style.visibility = p ? 'visible' : 'hidden'; if (p) el.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`; };
/** Bearing and distance of a tent from the middle of its sector. */
const fix = (tent: number) => {
  const [x, z] = tentAt(tent), s = locate(tent).sector, [cx, cz] = SECTOR_AT[s];
  return { bearing: Math.round(((Math.atan2(x - cx, cz - z) * 180) / Math.PI + QIBLA[s] + 720) % 360), range: Math.round(Math.hypot(x - cx, z - cz)) };
};

function useWords(lang: ShellProps['lang']) {
  return useMemo(() => {
    const ar = lang === 'ar';
    const N = (v: string | number) => (ar ? arabic(v).replace(/%/g, '٪') : String(v));
    const T = (en: string, a: string) => (ar ? a : en);
    const X = (t: Text) => t[ar ? 1 : 0];
    return {
      ar, T, N, X,
      tent: (t: number) => `${T('Tent', 'خيمة')} ${N(locate(t).number)}`,
      place: (t: number) => { const p = locate(t); return `${X(REGIONS[p.region].name)}${T(', Camp ', '، المخيم ')}${N(p.camp + 1)}`; },
      fix: (t: number) => { const f = fix(t); return `${N(String(f.bearing).padStart(3, '0'))}°  ${N(f.range)} ${T('m', 'م')}`; },
    };
  }, [lang]);
}
type W = ReturnType<typeof useWords>;

const Icon = ({ d, size = 18 }: { d: string; size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;

/** The part of a circle between two shares of a turn, starting at the top. */
const arc = (r: number, from: number, to: number) => {
  const p = (t: number) => { const a = t * Math.PI * 2 - Math.PI / 2; return `${(130 + Math.cos(a) * r).toFixed(2)} ${(130 + Math.sin(a) * r).toFixed(2)}`; };
  return `M${p(from)}A${r} ${r} 0 ${to - from > .5 ? 1 : 0} 1 ${p(to)}`;
};
const TICKS = Array.from({ length: 72 }, (_, i) => { const a = (i * Math.PI) / 36, r = i % 6 ? 119 : 115; return `M${(130 + Math.cos(a) * r).toFixed(1)} ${(130 + Math.sin(a) * r).toFixed(1)}L${(130 + Math.cos(a) * 123).toFixed(1)} ${(130 + Math.sin(a) * 123).toFixed(1)}`; }).join('');

/** Readiness of the sector in the middle, one ring for each of its four regions around it. */
function Dial({ w, sector, value, region }: { w: W; sector: number; value: number; region: number }) {
  return (
    <div className="dial">
      <svg viewBox="0 0 260 260" aria-hidden="true">
        <g className="spin slow"><path d={TICKS} stroke="#2C7FA6" strokeWidth="1.2" /></g>
        <g className="spin back"><path d={`${arc(127, .02, .2)}${arc(127, .36, .46)}${arc(127, .6, .86)}`} stroke={ICE} strokeWidth="1.6" fill="none" /></g>
        {[0, 1, 2, 3].map((k) => {
          const i = sector * 4 + k, r = 106 - k * 9, on = region < 0 || region === i;
          return <g key={i} fill="none" strokeWidth="4.5" opacity={on ? 1 : .3}><circle cx="130" cy="130" r={r} stroke="#0F2C3E" /><path className="grow" pathLength="1" d={arc(r, 0, Math.min(.999, meanReadiness(REGIONS[i]) / 100))} stroke={['#BFF3FF', '#7FE3FF', '#3FBEEA', '#1E8FC2'][k]} /></g>;
        })}
        <g className="spin"><path d={`${arc(66, 0, .3)}${arc(66, .5, .8)}`} stroke="#2C7FA6" strokeWidth="1.2" fill="none" /></g>
      </svg>
      <p><b>{w.N(value)}<small>{w.N('%')}</small></b><span>{w.T('ready', 'جاهز')}</span></p>
    </div>
  );
}

function Mini({ draw, tints, clock }: { draw: RadarKit['mini']; tints: readonly string[]; clock: { draw: ((t: number) => void) | null } }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { clock.draw = (t) => { if (ref.current) draw(ref.current, t, tints); }; clock.draw(1); return () => { clock.draw = null; }; }, [clock, draw, tints]);
  return <canvas className="mini" ref={ref} width={680} height={340} aria-hidden="true" />;
}

/** Labels of the parts. The line drawing has four on each side, all joined to their part; the detailed tent has one list, joined only where it matters. */
const SIDES: readonly (readonly number[])[] = [[0, 2, 5, 4], [1, 3, 7, 6]];
const LIST: readonly (readonly number[])[] = [[0, 1, 2, 3, 4, 5, 6, 7]];
function Hologram({ kit, tent, issues, w, onClose }: { kit: RadarKit; tent: number; issues: IssueMap; w: W; onClose: () => void }) {
  const { T, N, X, ar } = w;
  const detailed = kit.id === 'detailed';
  const sides = detailed ? LIST : SIDES;
  const [apart, setApart] = useState(!detailed);
  const [pick, setPick] = useState(-1);
  const [failed, setFailed] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<HoloScene | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const tags = useRef<(HTMLElement | null)[]>([]);
  const wires = useRef<(SVGPathElement | null)[]>([]);
  const d = useMemo(() => tentDetail(tent, issues), [tent, issues]);
  const tints = useMemo(() => d.parts.map((p) => PART_TINTS[p]), [d]);
  useEffect(() => {
    let s: HoloScene;
    try {
      const shift = detailed ? .02 : .23;
      s = new kit.Holo(canvas.current!, {
        shift: ar ? -shift : shift, still: still(),
        onFrame: (h) => sides.forEach((side, k) => side.forEach((i) => {
          const el = tags.current[i], wire = wires.current[i], a = h.anchor(i);
          if (!el || !wire || !a) return;
          // The list stands at the start of the line, which is on the right in Arabic.
          const left = detailed ? ar : k > 0, gap = left ? -1 : 1;
          const x = left ? el.offsetLeft - 10 : el.offsetLeft + el.offsetWidth + 10, y = el.offsetTop + (detailed ? el.offsetHeight / 2 : 22);
          wire.setAttribute('d', `M${x} ${y}H${x + gap * 34}L${a[0].toFixed(1)} ${a[1].toFixed(1)}m-4 0a4 4 0 108 0 4 4 0 10-8 0`);
        })),
      });
    } catch { setFailed(true); return; }
    scene.current = s;
    return () => { s.destroy(); scene.current = null; };
  }, [ar, kit, detailed, sides]);
  useEffect(() => { scene.current?.setTints(tints); }, [tints, ar]);
  useEffect(() => { if (scene.current) { scene.current.apart = apart; scene.current.pick = pick; } }, [apart, pick, ar]);
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); from?.focus?.(); };
  }, [onClose]);
  /** On the detailed tent only the part in hand and the parts with an issue are joined to their label. */
  const wireLight = (i: number) => (detailed ? (pick === i || (pick < 0 && d.parts[i] === 3) ? .9 : 0) : pick < 0 || pick === i ? .8 : .2);
  const views: [string, boolean][] = detailed
    ? [[T('Whole tent', 'الخيمة كاملة'), false], [T('Roof lifted', 'رفع السقف'), true]]
    : [[T('Pulled apart', 'مفكّكة'), true], [T('Assembled', 'مجمّعة'), false]];
  const tracks: [string, number][] = [[T('Cahiziye', 'الجاهزية'), d.cahiziye], [T('Quality & quantity', 'الجودة والكمية'), d.quality], [T('Imtithal', 'الامتثال'), d.imtithal]];
  return (
    <div className="holo" ref={box} role="dialog" aria-modal="true" aria-label={w.tent(tent)} tabIndex={-1}>
      <canvas ref={canvas} role="img" aria-label={detailed ? T('3D model of the tent and its eight parts. Drag to turn, scroll to zoom.', 'نموذج ثلاثي الأبعاد للخيمة وأجزائها الثمانية. اسحب للتدوير ومرّر للتكبير.') : T('Line drawing of the tent and its eight parts. Drag to turn, scroll to zoom.', 'رسم خطي للخيمة وأجزائها الثمانية. اسحب للتدوير ومرّر للتكبير.')} />
      {failed && <p className="nogl">{T('3D view is not available on this device', 'العرض ثلاثي الأبعاد غير متاح على هذا الجهاز')}</p>}
      <svg className="wires" aria-hidden="true">{PARTS.map((_, i) => <path key={i} ref={(el) => { wires.current[i] = el; }} stroke={tints[i]} opacity={wireLight(i)} fill="none" strokeWidth="1.2" />)}</svg>
      <div className={detailed ? 'tags list' : 'tags'}>
        {sides.map((side, k) => side.map((i, row) => (
          <button key={i} type="button" dir={ar ? 'rtl' : 'ltr'} ref={(el) => { tags.current[i] = el; }} className={detailed ? (d.parts[i] ? '' : 'fine') : k ? 'r' : 'l'} style={{ ...c(tints[i]), top: detailed ? 176 + row * 62 : 210 + row * 168, opacity: detailed || pick < 0 || pick === i ? 1 : .4 }} onPointerEnter={() => setPick(i)} onPointerLeave={() => setPick(-1)} onFocus={() => setPick(i)} onBlur={() => setPick(-1)}>
            <b>{X(PARTS[i].name)}</b><span>{X(PART_STATES[d.parts[i]])}</span>
          </button>
        )))}
      </div>
      <div className="hh"><h2>{w.tent(tent)}</h2><p>{w.place(tent)}{T(', ', '، ')}{X(SECTOR_NAMES[locate(tent).sector])}</p></div>
      <div className="seg" role="group" aria-label={T('View', 'العرض')}>
        {views.map(([name, v]) => <button key={name} type="button" aria-pressed={apart === v} onClick={() => setApart(v)}>{name}</button>)}
      </div>
      <aside>
        <p className="big">{N(d.overall)}<small>{N('%')}</small><span>{T('overall', 'الإجمالي')}</span></p>
        {tracks.map(([n, v]) => <div className="tr" key={n}><span>{n}</span><b>{N(`${v}%`)}</b><i style={{ '--v': `${v}%` } as CSSProperties} /></div>)}
        {d.issue
          ? <div className="iss"><h3>{X(d.issue.title)}</h3><p>{X(d.issue.report)}</p><dl><dt>{T('Status', 'الحالة')}</dt><dd>{X(STATUS[d.issue.status])}</dd><dt>{T('Contractor', 'المقاول')}</dt><dd>{X(d.issue.contractor)}</dd><dt>{T('Issue', 'رقم المشكلة')}</dt><dd dir="ltr">{N(d.issue.id)}</dd></dl></div>
          : <div className="iss calm"><h3>{T('No QMS issue', 'لا توجد مشكلة جودة')}</h3><p>{X(STATES[d.state])}</p></div>}
        <button type="button" className="ok" onClick={onClose}>{T('Confirm review', 'تأكيد المراجعة')}</button>
      </aside>
      <button type="button" className="x" aria-label={T('Close', 'إغلاق')} onClick={onClose}><Icon d="M6 6l12 12M18 6L6 18" size={22} /></button>
    </div>
  );
}

export function RadarScreen({ kit, onView, ...shell }: ShellProps & { kit: RadarKit; onView: (view: TentsView) => void }) {
  const w = useWords(shell.lang);
  const { T, N, X, ar } = w;
  const sector = Math.max(0, SECTORS.indexOf(shell.sector));
  const all = useIssues();
  const issues = useMemo(() => openIssues(all), [all]);
  const [mode, setMode] = useState<Mode>(still() ? 'overview' : 'auto');
  const [picked, setPicked] = useState(-1);
  const [group, setGroup] = useState(-1);
  const [target, setTarget] = useState(-1);
  const [filmed, setFilmed] = useState(-1);
  const [hover, setHover] = useState(-1);
  const [open, setOpen] = useState(-1);
  const [failed, setFailed] = useState(false);
  const region = picked >> 2 === sector ? picked : -1;

  const contacts = useMemo(() => [...issues.keys()].filter((t) => locate(t).sector === sector), [issues, sector]);
  const tour = useMemo(() => contacts.filter((t) => region < 0 || regionOf(t) === region), [contacts, region]);
  /** Tent shown in the target panel; the sights are on it only while the camera is there. */
  const locked = mode === 'auto' ? filmed : mode === 'target' ? target : -1;
  const shown = [locked, target, filmed].find((t) => tour.includes(t)) ?? tour[0] ?? -1;
  const aim = mode === 'target' ? shown : -1;
  const spot = mode === 'target' ? shown : locked;

  const canvas = useRef<HTMLCanvasElement>(null);
  const field = useRef<RadarMap | null>(null);
  const names = useRef<(HTMLElement | null)[]>([]);
  const pins = useRef(new Map<number, HTMLElement>());
  const sight = useRef<HTMLButtonElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const qibla = useRef<HTMLSpanElement>(null);
  const bearing = useRef<HTMLElement>(null);
  const [clock] = useState<{ draw: ((t: number) => void) | null }>(() => ({ draw: null }));
  const live = useRef({ spot, sector, ar, mode });
  useEffect(() => { live.current = { spot, sector, ar, mode }; });

  useEffect(() => {
    let f: RadarMap;
    try {
      f = new kit.Map(canvas.current!, {
        still: still(), onPick: setOpen, onHover: setHover, onShot: setFilmed,
        onFrame: (s) => {
          const { spot: on, sector: sec, ar: a, mode: m } = live.current;
          const clear = (p: readonly number[] | null) => (p && p[0] > 400 && p[0] < 1520 && p[1] > 86 && p[1] < 860 ? p : null);
          names.current.forEach((el, i) => { const [x, z] = regionAt(i); put(el, i >> 2 === sec && s.act < 0 && s.boot > 2.2 && s.wide && m !== 'street' ? clear(s.project(x, 0, z + (i % 4 > 1 ? 34 : -34))) : null); });
          pins.current.forEach((el, i) => { const t = SHARED[i], o = SHARED_TYPES[t.type].o; put(el, clear(s.project(t.x, o.eave + o.rise + 2, t.z))); });
          const at = on >= 0 ? tentAt(on) : null;
          put(sight.current, at && clear(s.project(at[0], 1.8, at[1])));
          const h = s.hover >= 0 ? tentAt(s.hover) : null;
          put(tip.current, h && s.project(h[0], 4, h[1]));
          const [qx, qz] = SECTOR_AT[sec];
          put(qibla.current, s.wide ? clear(s.project(qx, 0, qz - 305)) : null);
          if (bearing.current) { const v = String(Math.floor(s.bearing)).padStart(3, '0'); bearing.current.textContent = a ? arabic(v) : v; }
          clock.draw?.(s.t);
        },
      });
    } catch { setFailed(true); return; }
    field.current = f;
    return () => { f.destroy(); field.current = null; };
  }, [clock, kit]);
  useEffect(() => { field.current?.setData([...issues.keys()], ar); }, [issues, ar, kit]);
  useEffect(() => { field.current?.power(sector); }, [sector, kit]);
  useEffect(() => { const f = field.current; if (f) { f.tour = tour; f.go(mode, region, aim); } }, [mode, region, aim, tour, sector, kit]);
  useEffect(() => { if (field.current) field.current.group = group; }, [group, kit]);
  useEffect(() => { if (field.current) field.current.paused = open >= 0; }, [open, kit]);
  useEffect(() => {
    if (open >= 0) return;
    const held = new Set<string>();
    const go = () => { let x = 0, z = 0; held.forEach((k) => { x += ARROWS[k][0]; z += ARROWS[k][1]; }); field.current?.steer(x, z); };
    const down = (e: KeyboardEvent) => { if (!ARROWS[e.key] || (e.target as HTMLElement).closest?.('[role=menu]')) return; e.preventDefault(); held.add(e.key); go(); };
    const up = (e: KeyboardEvent) => { if (held.delete(e.key)) go(); };
    const drop = () => { held.clear(); go(); };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', drop);
    return () => { drop(); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', drop); };
  }, [open]);

  const from = region >= 0 ? region * TENTS_PER_REGION : sector * TENTS_PER_SECTOR;
  const count = region >= 0 ? TENTS_PER_REGION : TENTS_PER_SECTOR;
  const n = tally(from, from + count, issues);
  const ready = Math.round((n.ready / count) * 100);
  const figures: [string, number, string][] = [[T('Ready', 'جاهزة'), n.ready, ICE], [T('At risk', 'معرّضة للخطر'), n.risk, AMBER], [T('QMS issues', 'مشكلات الجودة'), n.issue, RED], [T('Blocked', 'متوقفة'), n.blocked, RED]];
  const lock = (t: number) => { setTarget(t); setMode('target'); };
  const pickRegion = (r: number) => { setPicked(region === r ? -1 : r); if (mode !== 'radar') setMode('overview'); };
  const issue = shown >= 0 ? issues.get(shown) : undefined;
  const tints = useMemo(() => (shown >= 0 ? tentDetail(shown, issues).parts.map((p) => PART_TINTS[p]) : []), [shown, issues]);
  const [close] = useState(() => () => setOpen(-1));

  return (
    <Stage className="sc-radar" onNavigate={shell.onNavigate}>
      <div dir={ar ? 'rtl' : 'ltr'} className={`scr ${ar ? 'rtl' : ''}`}>
        <GpmHeader {...shell} active="camp" />
        <main>
          <canvas key={kit.id} ref={canvas} className="map" role="img" aria-label={T('Radar map of the tents. Drag to turn, scroll to zoom, arrow keys to move, click a tent to open it.', 'خريطة رادارية للخيام. اسحب للتدوير ومرّر للتكبير واستخدم الأسهم للتحريك واضغط على خيمة لفتحها.')} />
          <div className="veil" aria-hidden="true" />
          {failed && <p className="nogl">{T('3D view is not available on this device', 'العرض ثلاثي الأبعاد غير متاح على هذا الجهاز')}</p>}

          <div className="over" dir="ltr">
            {REGIONS.map((r, i) => <span key={i} className="reg" ref={(el) => { names.current[i] = el; }}><span dir={ar ? 'rtl' : 'ltr'} style={{ opacity: region < 0 || region === i ? 1 : .35 }}>{X(r.name)} <em>{N(`${meanReadiness(r)}%`)}</em></span></span>)}
            <span className="qib" ref={qibla}><span><Icon size={20} d="M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9M4 11.5l8 4 8-4" />{T('Qibla', 'القبلة')}</span></span>
            {group >= 0 && SHARED.map((t, i) => (t.sector === sector && (region < 0 || t.region < 0 || t.region === region) && GROUPS[group].kinds.includes(t.type)
              ? <span key={i} className="pin" ref={(el) => { if (el) pins.current.set(i, el); else pins.current.delete(i); }}><span title={X(SHARED_INFO[t.type].name)}><Icon size={15} d={SHARED_INFO[t.type].icon} /></span></span> : null))}
            <button type="button" className={`sight${spot >= 0 ? '' : ' off'}`} ref={sight} tabIndex={spot >= 0 ? 0 : -1} aria-label={spot >= 0 ? w.tent(spot) : ''} onClick={() => setOpen(spot)}>
              {spot >= 0 && (
                <span key={spot}>
                  <svg viewBox="-150 -150 300 300" aria-hidden="true">
                    <g className="spin"><circle r="118" pathLength="120" strokeDasharray="22 8 4 6" /></g>
                    <g className="spin back"><circle r="132" pathLength="120" strokeDasharray="1 3" opacity=".7" /></g>
                    <g className="snap"><path d="M-92 -62V-92H-62M62 -92H92V-62M92 62V92H62M-62 92H-92V62" strokeWidth="3" /><path d="M-146 0H-104M146 0H104M0 -146V-104M0 146V104" /></g>
                    <path className="lead" d="M94 -94L150 -150" />
                  </svg>
                  <span className="cap" dir={ar ? 'rtl' : 'ltr'}><b>{w.tent(spot)}</b><em>{X(issues.get(spot)!.title)}</em></span>
                </span>
              )}
            </button>
            <span className={`tip${hover >= 0 && hover !== spot ? '' : ' off'}`} ref={tip}>{hover >= 0 && <span dir={ar ? 'rtl' : 'ltr'}><b>{w.tent(hover)}</b> {X(STATES[stateOf(hover, issues)])}</span>}</span>
          </div>

          <ViewSwitch view={kit.id} lang={shell.lang} onView={onView} />
          <nav className="left" aria-label={T('Regions and shared areas', 'المناطق والمرافق المشتركة')}>
            <h1>{X(region >= 0 ? REGIONS[region].name : SECTOR_NAMES[sector])}</h1>
            <Dial key={sector} w={w} sector={sector} value={ready} region={region} />
            {[0, 1, 2, 3].map((k) => {
              const i = sector * 4 + k, bad = contacts.filter((t) => regionOf(t) === i).length;
              return (
                <button key={i} type="button" className="row" aria-pressed={region === i} onClick={() => pickRegion(i)}>
                  <i className="key" style={c(['#BFF3FF', '#7FE3FF', '#3FBEEA', '#1E8FC2'][k])} /><span>{X(REGIONS[i].name)}</span>
                  {bad > 0 && <em aria-label={T(`${bad} QMS issues`, `${N(bad)} مشكلات جودة`)}>{N(bad)}</em>}<b>{N(`${meanReadiness(REGIONS[i])}%`)}</b>
                </button>
              );
            })}
            <h2>{T('Shared areas', 'المرافق المشتركة')}</h2>
            {GROUPS.map((g, i) => <button key={i} type="button" className="row s" aria-pressed={group === i} onClick={() => setGroup(group === i ? -1 : i)}><span>{X(g.name)}</span><b>{N(SHARED.filter((t) => t.sector === sector && g.kinds.includes(t.type)).length)}</b></button>)}
          </nav>

          <aside className="right" aria-label={T('Target', 'الهدف')}>
            {issue && (
              <button type="button" className="tgt" onClick={() => setOpen(shown)} aria-label={T(`Open ${w.tent(shown)}`, `فتح ${w.tent(shown)}`)}>
                <span className="tl"><b>{w.tent(shown)}</b><span dir="ltr">{w.fix(shown)}</span></span>
                <span className="pl">{w.place(shown)}</span>
                <Mini draw={kit.mini} tints={tints} clock={clock} />
                <span key={shown} className="ti">{X(issue.title)}</span>
                <span className="st">{X(STATUS[issue.status])}{T(', ', '، ')}{X(issue.contractor)}</span>
              </button>
            )}
            <h2>{T('Contacts', 'الأهداف المرصودة')}</h2>
            {tour.map((t) => (
              <button key={t} type="button" className="con" aria-pressed={t === spot} onClick={() => lock(t)}>
                <b>{N(locate(t).number)}</b><span>{X(issues.get(t)!.title)}<small>{w.place(t)}</small></span><em dir="ltr">{N(String(fix(t).bearing).padStart(3, '0'))}°</em>
              </button>
            ))}
            {!tour.length && <p className="none">{T('No QMS issue in this region', 'لا توجد مشكلة جودة في هذه المنطقة')}</p>}
          </aside>

          <div className="foot">
            <dl>{figures.map(([name, v, col]) => <div key={name}><dt>{name}</dt><dd style={{ color: col }}>{N(v)}</dd></div>)}</dl>
            <div className="cams" role="group" aria-label={T('Camera', 'الكاميرا')}>
              {MODES.map((m) => <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => { if (m.id === 'target') lock(mode === 'target' ? tour[(tour.indexOf(shown) + 1) % tour.length] ?? -1 : shown); else setMode(m.id); }}><Icon d={m.d} />{X(m.name)}</button>)}
            </div>
            <p className="brg">{T('Sweep', 'المسح')}<span dir="ltr"><b ref={bearing}>000</b>°</span></p>
          </div>
          <div className="news"><div>{[...NEWS, ...NEWS].map(([t, when], i) => <span key={i} aria-hidden={i >= NEWS.length}><b>{X(t)}</b>{X(when)}</span>)}</div></div>
        </main>
        {open >= 0 && <Hologram key={open} kit={kit} tent={open} issues={issues} w={w} onClose={close} />}
      </div>
    </Stage>
  );
}
export default RadarScreen;
