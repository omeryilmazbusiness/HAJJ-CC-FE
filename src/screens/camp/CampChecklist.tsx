import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import './camp.css';
import { Stage } from '../../dc/Stage';
import type { ShellProps } from '../../dc/types';
import { GpmHeader } from '../../shell/GpmHeader';
import { useIssues } from '../qms/issues';
import { STATUS as ISSUE_STATUS } from '../qms/ui';
import {
  PARTS, REGIONS, SECTORS, SECTOR_NAMES, TENTS_PER_REGION, TENTS_PER_SECTOR,
  locate, meanReadiness, openIssues, regionAt, stateOf, tally, tentAt, tentDetail, type IssueMap, type Text,
} from './camps';
import { TentField, TentModel, type FieldScene, type MapMode, type Shot, type TentScene, type TentView } from './tentscape';

const SKY = '#38BDF8';
const OK = '#34D399';
const WARN = '#F59E0B';
const BAD = '#FB7185';
const SECTOR_COLORS = [SKY, WARN];
const STATE_COLORS = [OK, WARN, BAD];
const STATE_NAMES: Text[] = [['Ready', 'جاهزة'], ['At risk', 'معرّضة للخطر'], ['QMS issue', 'مشكلة جودة']];
const PART_COLORS = [OK, WARN, '#94A3B8', BAD];
const PART_STATES: Text[] = [['Completed', 'مكتمل'], ['In progress', 'قيد التنفيذ'], ['Not started', 'لم يبدأ'], ['Issue', 'مشكلة']];
const CAMERAS: { id: MapMode; name: Text; d: string }[] = [
  { id: 'drone', name: ['Auto', 'تلقائي'], d: 'M12 3a9 9 0 109 9M12 3l3 3M12 3l-3 3' },
  { id: 'overview', name: ['Overview', 'نظرة عامة'], d: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z' },
  { id: 'top', name: ['Top-down', 'علوي'], d: 'M3 3h18v18H3zM3 12h18M12 3v18' },
  { id: 'street', name: ['Street', 'الشارع'], d: 'M4 21L9 3M20 21L15 3M12 5v3M12 11v3M12 17v3' },
  { id: 'target', name: ['QMS issues', 'مشكلات الجودة'], d: 'M12 2v4M12 18v4M2 12h4M18 12h4M12 8a4 4 0 100 8 4 4 0 000-8z' },
  { id: 'mountain', name: ['Mountain', 'الجبل'], d: 'M3 20l6-11 4 6 3-4 5 9H3z' },
];
const VIEWS: { id: TentView; name: Text }[] = [
  { id: 'exterior', name: ['Exterior', 'من الخارج'] },
  { id: 'open', name: ['Open roof', 'سقف مفتوح'] },
  { id: 'interior', name: ['Interior', 'من الداخل'] },
];
const NEWS: { name: Text; color: string; items: [Text, Text][] }[] = [
  { name: ['Reminders', 'التذكيرات'], color: SKY, items: [
    [['Camp 2 checklist review', 'مراجعة قائمة فحص المخيم ٢'], ['14:00', '١٤:٠٠']],
    [['Contractor sign-off · Al Baddad', 'اعتماد المقاول · البداد'], ['16:30', '١٦:٣٠']],
    [['Water pressure re-test · Fonten', 'إعادة اختبار الضغط · فونتن'], ['Tomorrow 08:00', 'غدًا ٠٨:٠٠']],
    [['Fire exit audit · Nigeria', 'تدقيق مخارج الحريق · نيجيريا'], ['Tomorrow 10:30', 'غدًا ١٠:٣٠']],
  ] },
  { name: ['Announcements', 'الإعلانات'], color: WARN, items: [
    [['Arafat tent handover window opens', 'بدء نافذة تسليم خيام عرفات'], ['Day −3', 'اليوم −٣']],
    [['Mina checklist deadline moved up 12h', 'تقديم موعد قائمة منى ١٢ ساعة'], ['Notice', 'تنبيه']],
    [['New SLA policy for critical faults', 'سياسة مهلة جديدة للأعطال الحرجة'], ['Ops', 'العمليات']],
    [['Weather advisory · heat 41°C', 'تنبيه طقس · حرارة ٤١°'], ['Advisory', 'إرشاد']],
  ] },
];
/** Arrow keys to [right, forward]. */
const ARROWS: Record<string, readonly [number, number]> = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
/** How far the 3D subject moves aside for the list on the map and for the panel in the popup. */
const MAP_SHIFT = 0.15;
const TENT_SHIFT = 0.25;

const color = (c: string) => ({ '--c': c }) as CSSProperties;
const bar = (c: string, value: number) => ({ '--c': c, '--v': `${value}%` }) as CSSProperties;
const readinessColor = (p: number) => (p >= 80 ? OK : p >= 60 ? WARN : BAD);

const words = (lang: ShellProps['lang']) => {
  const ar = lang === 'ar';
  const T = (en: string, arabic: string) => (ar ? arabic : en);
  const N = (v: string | number) => (ar ? String(v).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]).replace(/%/g, '٪') : String(v));
  return {
    rtl: ar,
    T,
    N,
    X: (t: Text) => t[ar ? 1 : 0],
    pct: (v: number) => N(`${v}%`),
    tent: (tent: number) => `${T('Tent', 'خيمة')} ${N(locate(tent).number)}`,
    camp: (camp: number) => `${T('Camp', 'المخيم')} ${N(camp + 1)}`,
    span: (min: number) => N(`${Math.floor(min / 60)}${T('h', 'س')} ${String(min % 60).padStart(2, '0')}${T('m', 'د')}`),
  };
};
type Words = ReturnType<typeof words>;

/** Moves a label with the 3D scene, outside React: this runs on every frame. */
const put = (el: HTMLElement | null | undefined, at: readonly number[] | null, align: string) => {
  if (!el) return;
  el.style.visibility = at ? 'visible' : 'hidden';
  if (at) el.style.transform = `translate(${at[0].toFixed(1)}px,${at[1].toFixed(1)}px) translate(${align})`;
};

function Icon({ d, size = 18, width = 1.9 }: { d: string; size?: number; width?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}

/** Holding arrow keys moves a scene. The listener is on the window, so it works without clicking the scene first. */
function useArrows(scene: RefObject<{ steer(right: number, forward: number): void } | null>, on: boolean) {
  useEffect(() => {
    if (!on) return;
    const held = new Set<string>();
    const steer = () => {
      let right = 0;
      let forward = 0;
      held.forEach((k) => { right += ARROWS[k][0]; forward += ARROWS[k][1]; });
      scene.current?.steer(right, forward);
    };
    const down = (e: globalThis.KeyboardEvent) => {
      if (!ARROWS[e.key] || e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest?.('input,textarea,select,[role=menu]')) return;
      e.preventDefault();
      if (!held.has(e.key)) { held.add(e.key); steer(); }
    };
    const up = (e: globalThis.KeyboardEvent) => { if (held.delete(e.key)) steer(); };
    const drop = () => { if (held.size) { held.clear(); steer(); } };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', drop);
    return () => {
      drop();
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', drop);
    };
  }, [scene, on]);
}

/** A thin line at the edge of the map; dragging its thumb moves the map. The scene places the thumb through `thumb`. */
function PanLine({ upright, label, thumb, onMove }: { upright?: boolean; label: string; thumb: RefObject<HTMLDivElement | null>; onMove: (v: number) => void }) {
  const grip = useRef<number | null>(null);
  const at = (e: PointerEvent<HTMLDivElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    return upright ? 1 - ((e.clientY - b.top) / b.height) * 2 : ((e.clientX - b.left) / b.width) * 2 - 1;
  };
  const drop = () => { grip.current = null; };
  return (
    <div
      ref={thumb}
      className={`pan ${upright ? 'v' : 'h'}`}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation={upright ? 'vertical' : 'horizontal'}
      aria-valuemin={-100}
      aria-valuemax={100}
      aria-valuenow={0}
      onPointerDown={(e) => {
        const now = Number(e.currentTarget.dataset.at ?? 0);
        const v = at(e);
        e.currentTarget.setPointerCapture(e.pointerId);
        // Taking the thumb must not make it jump; a press elsewhere on the line brings it there.
        grip.current = Math.abs(v - now) < 0.12 ? now - v : 0;
        if (!grip.current) onMove(v);
      }}
      onPointerMove={(e) => { if (grip.current !== null) onMove(at(e) + grip.current); }}
      onPointerUp={drop}
      onPointerCancel={drop}
    ><i /></div>
  );
}
const setPan = (el: HTMLDivElement | null, v: number) => {
  if (!el) return;
  const at = Math.max(-1, Math.min(1, v)).toFixed(3);
  if (el.dataset.at === at) return;
  el.dataset.at = at;
  el.style.setProperty('--at', at);
  el.setAttribute('aria-valuenow', String(Math.round(Number(at) * 100)));
};

function NoScene({ w }: { w: Words }) {
  return <p className="nogl" role="status">{w.T('3D view is not available on this device', 'العرض ثلاثي الأبعاد غير متاح على هذا الجهاز')}</p>;
}

function TentPopup({ tent, issues, w, onClose }: { tent: number; issues: IssueMap; w: Words; onClose: () => void }) {
  const [view, setView] = useState<TentView>('open');
  const [part, setPart] = useState(-1);
  const [build, setBuild] = useState(0);
  const [failed, setFailed] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const marks = useRef<(HTMLButtonElement | null)[]>([]);
  const scene = useRef<TentScene | null>(null);
  const { T, X, pct } = w;
  const at = locate(tent);
  const d = tentDetail(tent, issues);
  const shift = w.rtl ? TENT_SHIFT : -TENT_SHIFT;

  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    box.current?.focus();
    return () => from?.focus?.();
  }, []);

  useEffect(() => {
    let s: TentScene;
    try {
      s = new TentModel(canvas.current!, {
        mode: view, num: at.number, shift, r: 25, comps: d.parts, items: [[0, 0, d.issue ? 2 : 0, (tent % 9) + 3]],
        onFrame: (t) => marks.current.forEach((el, i) => {
          // Not over the panel at the side.
          const p = t.anchor(i);
          put(el, p && (t.opt.shift < 0 ? p[0] < 1060 : p[0] > 520) ? p : null, '-6px,-50%');
        }),
        onRestore: () => setBuild((n) => n + 1),
      });
    } catch {
      setFailed(true);
      return;
    }
    scene.current = s;
    return () => { s.destroy(); scene.current = null; };
    // The view and the shift are passed on by the next effect, without a rebuild. A tent's issue does not change while it is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tent, build]);

  useEffect(() => {
    const s = scene.current;
    if (!s) return;
    s.opt.shift = shift;
    s.arabic(w.rtl);
    s.sel = part;
    if (s.mode !== view) s.set(view);
    s.kick();
  }, [view, part, shift, w.rtl, build]);

  useArrows(scene, view === 'interior');

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
    if (e.key !== 'Tab') return;
    const all = [...box.current!.querySelectorAll<HTMLElement>('button:not([tabindex="-1"])')];
    const i = all.indexOf(document.activeElement as HTMLElement);
    e.preventDefault();
    all[(i + (e.shiftKey ? (i < 0 ? 0 : -1) : 1) + all.length) % all.length].focus();
  };
  const pickPart = (i: number) => {
    setPart(part === i ? -1 : i);
    if (view === 'exterior') setView('open');
  };

  const tracks: [string, number, string][] = [
    [T('Cahiziye', 'الجاهزية'), d.cahiziye, SKY],
    [T('Q & Q', 'الجودة والكمية'), d.quality, OK],
    [T('Imtithal', 'الامتثال'), d.imtithal, WARN],
  ];
  return (
    <div className="pop" onKeyDown={onKey}>
      <div className="popbg" onClick={onClose} />
      <div className="popc" ref={box} role="dialog" aria-modal="true" aria-label={w.tent(tent)} tabIndex={-1}>
        {failed ? <NoScene w={w} /> : <canvas key={build} ref={canvas} role="img" aria-label={T('3D view of the tent. Drag to turn, scroll to zoom.', 'عرض ثلاثي الأبعاد للخيمة. اسحب للتدوير ومرّر للتكبير.')} />}
        <div className="popv" aria-hidden="true" />
        {!failed && (
          <div className="labs" dir="ltr">
            {PARTS.map((p, i) => {
              const on = view !== 'exterior' && (d.parts[i] > 0 || part === i);
              return (
                <button key={p.name[0]} type="button" className={`lab mark${on ? '' : ' off'}`} tabIndex={-1} aria-hidden="true" ref={(el) => { marks.current[i] = el; }} style={color(PART_COLORS[d.parts[i]])} onClick={() => pickPart(i)}>
                  <i /><span dir={w.rtl ? 'rtl' : 'ltr'}>{X(p.name)}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="poph">
          <span className="st" style={color(STATE_COLORS[d.state])}><i />{X(STATE_NAMES[d.state])}</span>
          <h2>{w.tent(tent)}</h2>
          <p>{X(REGIONS[at.region].name)} · {w.camp(at.camp)} · {X(SECTOR_NAMES[at.sector])}</p>
        </div>
        {!failed && (
          <div className="tabs views" role="group" aria-label={T('View', 'العرض')}>
            {VIEWS.map((v) => <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => { setView(v.id); setPart(-1); }}>{X(v.name)}</button>)}
            {view === 'interior' && <span className="hint">{T('Drag to look around, scroll to move closer, arrow keys to walk', 'اسحب للنظر حولك، ومرّر للاقتراب، واستخدم الأسهم للمشي')}</span>}
          </div>
        )}

        <div className="side">
          <span className="cap">{T('Overall', 'الإجمالي')}</span>
          <strong>{pct(d.overall)}</strong>
          <div className="trk">
            {tracks.map(([name, v, c]) => <div key={name}><span>{name}<b>{pct(v)}</b></span><i className="bar" style={bar(c, v)} /></div>)}
          </div>
          {d.issue && (
            <div className="flt">
              <b>{X(d.issue.title)}</b>
              <span><bdi>{d.issue.id}</bdi> · {X(ISSUE_STATUS[d.issue.status].t)}</span>
            </div>
          )}
          <h3>{T('Components', 'المكونات')}</h3>
          <div className="prt">
            {PARTS.map((p, i) => (
              <button key={p.name[0]} type="button" className="row" aria-pressed={part === i} onClick={() => pickPart(i)}>
                <span className="nm">{X(p.name)}{part === i && <small>{X(p.owner)}</small>}</span>
                <span className={`st${d.parts[i] ? '' : ' calm'}`} style={color(PART_COLORS[d.parts[i]])}><i />{X(PART_STATES[d.parts[i]])}</span>
              </button>
            ))}
          </div>
          <div className="act">
            <button type="button" className="lnk">{T('Export report', 'تصدير التقرير')}</button>
            <button type="button" className="go" onClick={onClose}>{T('Confirm review', 'تأكيد المراجعة')}</button>
          </div>
        </div>
        <button type="button" className="x" aria-label={T('Close', 'إغلاق')} onClick={onClose}><Icon d="M6 6l12 12M18 6L6 18" width={2} /></button>
      </div>
    </div>
  );
}

export function CampChecklist(shell: ShellProps) {
  const w = words(shell.lang);
  const { T, N, X, pct, rtl } = w;
  const sector = Math.max(0, SECTORS.indexOf(shell.sector));
  const [region, setRegion] = useState(-1);
  const [camera, setCamera] = useState<MapMode>('drone');
  const [shot, setShot] = useState<Shot>({ tent: -1, wide: true });
  const [target, setTarget] = useState(-1);
  /** Counts camera presses: pressing the camera in use brings a dragged view back. */
  const [presses, setPresses] = useState(0);
  const [hover, setHover] = useState(-1);
  const [open, setOpen] = useState(-1);
  const [build, setBuild] = useState(0);
  const [failed, setFailed] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<FieldScene | null>(null);
  const labels = useRef<(HTMLElement | null)[]>([]);
  const lock = useRef<HTMLButtonElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const across = useRef<HTMLDivElement>(null);
  const ahead = useRef<HTMLDivElement>(null);
  const all = useIssues();
  const issues = useMemo(() => openIssues(all), [all]);

  // The header can change the sector too: a region of the other sector is then no longer selected.
  const reg = region >= 0 && locate(region * TENTS_PER_REGION).sector === sector ? region : -1;
  if (reg !== region) setRegion(-1);

  // Auto is a drone flight, which reports the tent it is filming; "QMS issues" steps through the tents on each press.
  const tour = useMemo(() => [...issues.keys()].filter((t) => { const p = locate(t); return reg >= 0 ? p.region === reg : p.sector === sector; }), [issues, reg, sector]);
  const flying = camera === 'drone';
  const act = flying ? shot.tent : tour.includes(target) ? target : tour[0] ?? -1;
  const spot = (flying || camera === 'target') && act >= 0;
  const mode: MapMode = camera === 'target' && !spot ? 'overview' : camera;
  const aim = flying ? -1 : act;

  useEffect(() => {
    let s: FieldScene;
    try {
      s = new TentField(canvas.current!, {
        shift: MAP_SHIFT,
        onHover: setHover,
        onPick: setOpen,
        onShot: setShot,
        onRestore: () => setBuild((n) => n + 1),
        onFrame: (f) => {
          // Region names stay clear of the list, the title and the figures below.
          const inside = (p: readonly number[] | null) => {
            if (!p) return null;
            const x = f.opt.shift < 0 ? 1920 - p[0] : p[0];
            return x > 460 && x < 1880 && p[1] > 60 && p[1] < 900 ? p : null;
          };
          labels.current.forEach((el, i) => { const c = regionAt(i); put(el, inside(f.project(c[0], 0, c[1] - 27.5)), '-50%,-100%'); });
          const [right, forward] = f.panned();
          setPan(across.current, right);
          setPan(ahead.current, forward);
          const a = tentAt(f.act);
          put(lock.current, f.project(a[0] + 2, 3, a[1]), '0,-130%');
          const h = f.hov >= 0 ? tentAt(f.hov) : null;
          put(tip.current, h && f.project(h[0], 3.2, h[1]), '0,-120%');
        },
      });
    } catch {
      setFailed(true);
      return;
    }
    scene.current = s;
    return () => { s.destroy(); scene.current = null; };
  }, [build]);

  useEffect(() => {
    const s = scene.current;
    if (!s) return;
    s.mark([...issues.keys()]);
  }, [issues, build]);

  useEffect(() => {
    const s = scene.current;
    if (!s) return;
    if (aim >= 0) s.act = aim;
    s.tour = tour;
    s.go({ sec: sector, reg }, mode);
    setShot({ tent: -1, wide: true });
  }, [sector, reg, mode, aim, tour, presses, build]);

  useEffect(() => {
    const s = scene.current;
    if (!s) return;
    s.opt.shift = rtl ? -MAP_SHIFT : MAP_SHIFT;
    s.arabic(rtl);
    s.pause = open >= 0;
    s.kick();
  }, [rtl, open, build]);

  useArrows(scene, open < 0);

  const settle = () => { if (camera === 'drone' || camera === 'target') setCamera('overview'); };
  const pickSector = (s: number) => { shell.onSector(SECTORS[s]); setRegion(-1); settle(); };
  const pickRegion = (r: number) => { shell.onSector(SECTORS[r >> 2]); setRegion(reg === r ? -1 : r); settle(); };
  const pickCamera = (id: MapMode) => {
    if (id === 'target') setTarget(camera === 'target' ? tour[(tour.indexOf(act) + 1) % tour.length] ?? -1 : act);
    setCamera(id);
    setPresses((n) => n + 1);
  };

  const ready = SECTORS.map((_, s) => pct(Math.round((tally(s * TENTS_PER_SECTOR, (s + 1) * TENTS_PER_SECTOR, issues).ready / TENTS_PER_SECTOR) * 100)));
  const readyText = (s: number) => T(`${ready[s]} ready`, `${ready[s]} جاهزة`);
  const c = reg >= 0 ? tally(reg * TENTS_PER_REGION, (reg + 1) * TENTS_PER_REGION, issues) : tally(sector * TENTS_PER_SECTOR, (sector + 1) * TENTS_PER_SECTOR, issues);
  const stats: [string, number, string][] = [
    [T('Ready', 'جاهزة'), c.ready, OK],
    [T('At risk', 'معرّضة للخطر'), c.risk, WARN],
    [T('QMS issues', 'مشكلات الجودة'), c.issue, BAD],
    [T('Blocked', 'متعثرة'), c.blocked, '#FDA4AF'],
  ];
  const place = locate(Math.max(0, act));
  const head = spot
    ? { over: X(SECTOR_NAMES[sector]), name: `${X(REGIONS[place.region].name)}${T(', ', '، ')}${w.camp(place.camp)}`, c: SECTOR_COLORS[sector] }
    : reg >= 0
      ? { over: X(SECTOR_NAMES[sector]), name: X(REGIONS[reg].name), c: SECTOR_COLORS[sector] }
      : { over: readyText(sector), name: X(SECTOR_NAMES[sector]), c: OK };
  const labelOpacity = (r: number) => {
    if (spot || camera === 'street' || (flying && !shot.wide)) return 0;
    if (reg >= 0) return r === reg ? 1 : r >> 2 === sector ? 0.5 : 0;
    return r >> 2 === sector ? 1 : 0.82;
  };
  const inner = rtl ? 'rtl' : 'ltr';

  return (
    <Stage className="sc-camp" onNavigate={shell.onNavigate}>
      <div dir={inner} className={`scr ${inner}`}>
        <GpmHeader {...shell} active="camp" />
        <main>
          {failed ? <NoScene w={w} /> : (
            <canvas
              key={build}
              ref={canvas}
              role="img"
              aria-label={T('3D map of the Arafat and Mina tent camps. Drag to turn, scroll to zoom, click a tent to open it.', 'خريطة ثلاثية الأبعاد لمخيمات عرفات ومنى. اسحب للتدوير، ومرّر للتكبير، وانقر على خيمة لفتحها.')}
            />
          )}
          <div className="veil" aria-hidden="true" />

          {!failed && (
            <div className="labs" dir="ltr">
              {REGIONS.map((r, i) => {
                const o = labelOpacity(i);
                return (
                  <button key={r.name[0]} type="button" className={`lab reg${o ? '' : ' off'}`} tabIndex={-1} aria-hidden="true" ref={(el) => { labels.current[i] = el; }} style={{ opacity: o }} onClick={() => pickRegion(i)}>
                    <span dir={inner}>{X(r.name)} <small>{pct(meanReadiness(r))}</small></span><i />
                  </button>
                );
              })}
              <button type="button" className={`lab lock${spot ? '' : ' off'}`} tabIndex={spot ? 0 : -1} aria-hidden={!spot} ref={lock} onClick={() => setOpen(act)}>
                {spot && <span dir={inner}><b>{w.tent(act)}</b>{X(issues.get(act)!.title)}</span>}
              </button>
              <span className={`lab tip${hover < 0 || (spot && hover === act) ? ' off' : ''}`} ref={tip} aria-hidden="true">
                {hover >= 0 && <span dir={inner}>{w.tent(hover)} <em style={color(STATE_COLORS[stateOf(hover, issues)])}>{X(STATE_NAMES[stateOf(hover, issues)])}</em></span>}
              </span>
            </div>
          )}

          <nav className="tree" aria-label={T('Regions', 'المناطق')}>
            {SECTORS.map((s, si) => (
              <div key={s} className="grp">
                <button type="button" className="sec" style={color(SECTOR_COLORS[si])} onClick={() => pickSector(si)}>{X(SECTOR_NAMES[si])}<span>{readyText(si)}</span></button>
                {REGIONS.map((r, i) => {
                  if (i >> 2 !== si) return null;
                  const p = meanReadiness(r);
                  const count = [...issues.keys()].filter((t) => locate(t).region === i).length;
                  return (
                    <div key={r.name[0]}>
                      <button type="button" className="row" aria-pressed={reg === i} onClick={() => pickRegion(i)}>
                        <i className="dot" style={color(readinessColor(p))} />
                        <span className="nm">{X(r.name)}</span>
                        {count > 0 && <span className="crt" role="img" aria-label={T(`${count} QMS issues`, `${N(count)} مشكلات جودة`)}><Icon d="M3 20L12 4l9 16H3zM12 10v4M12 17v.2" size={13} width={2.2} />{N(count)}</span>}
                        <span className="pc">{pct(p)}</span>
                      </button>
                      {reg === i && (
                        <div className="cps">
                          {r.camps.map((v, ci) => <div key={ci}><span>{w.camp(ci)}</span><i className="bar" style={bar(readinessColor(v), v)} /><span className="pc">{pct(v)}</span></div>)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="head" style={color(head.c)}><p>{head.over}</p><h1>{head.name}</h1></div>

          <div className="foot">
            <dl>{stats.map(([name, v, col]) => <div key={name}><dt style={color(col)}><i className="dot" />{name}</dt><dd>{N(v)}</dd></div>)}</dl>
            {!failed && (
              <div className="tabs" role="group" aria-label={T('Camera', 'الكاميرا')}>
                {CAMERAS.map((m) => <button key={m.id} type="button" aria-pressed={camera === m.id} onClick={() => pickCamera(m.id)}><Icon d={m.d} />{X(m.name)}</button>)}
              </div>
            )}
          </div>

          {!failed && (
            <>
              <PanLine label={T('Move the map left and right', 'تحريك الخريطة يمينًا ويسارًا')} thumb={across} onMove={(v) => scene.current?.pan(v, null)} />
              <PanLine upright label={T('Move the map forward and back', 'تحريك الخريطة للأمام والخلف')} thumb={ahead} onMove={(v) => scene.current?.pan(null, v)} />
            </>
          )}

          <div className="news">
            {NEWS.map((n) => (
              <div key={n.name[0]}>
                <span className="st" style={color(n.color)}><i />{X(n.name)}</span>
                <div className="mq"><div>{[...n.items, ...n.items].map(([title, when], i) => <span key={i} aria-hidden={i >= n.items.length}><b>{X(title)}</b>{X(when)}</span>)}</div></div>
              </div>
            ))}
          </div>
        </main>
        {open >= 0 && <TentPopup tent={open} issues={issues} w={w} onClose={() => setOpen(-1)} />}
      </div>
    </Stage>
  );
}

export default CampChecklist;
