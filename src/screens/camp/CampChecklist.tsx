import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from 'react';
import './camp.css';
import { Stage } from '../../dc/Stage';
import type { ShellProps } from '../../dc/types';
import { GpmHeader } from '../../shell/GpmHeader';
import { useIssues } from '../qms/issues';
import { STATUS as ISSUE_STATUS } from '../qms/ui';
import {
  PARTS, REGIONS, SECTORS, SECTOR_NAMES, SHARED, TENTS_PER_REGION, TENTS_PER_SECTOR,
  locate, meanReadiness, openIssues, regionAt, stateOf, tally, tentAt, tentDetail, type IssueMap, type SharedTent, type Text,
} from './camps';
import { SHARED_TYPES } from './areas';
import { GROUPS, LAYERS, SHARED_INFO, SHARED_PARTS, colorOf, groupOf } from './sharedInfo';
import { TentField, TentModel, sharedOf, type FieldScene, type MapMode, type Shot, type TentScene, type TentView } from './tentscape';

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
    place: (t: SharedTent) => (t.region < 0
      ? `${SECTOR_NAMES[t.sector][ar ? 1 : 0]}${T(', main road', '، الطريق الرئيسي')}`
      : `${REGIONS[t.region].name[ar ? 1 : 0]}${T(', ', '، ')}${T('Camp', 'المخيم')} ${N(t.camp + 1)}`),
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

/** Index of the public group, whose areas belong to no camp, and of the fire lanes. */
const PUBLIC = GROUPS.length - 1;
const FIRE_LANE = 24;
/** For the scene: the layer of every kind, and the colour of every layer as light. */
const KIND_LAYERS = SHARED_INFO.map((k) => k.layer);
const LAYER_TINTS = LAYERS.map((l) => [1, 3, 5].map((i) => (parseInt(l.color.slice(i, i + 2), 16) / 255) ** 2.2));

/** The window over the map: takes the focus, keeps Tab inside, closes on Escape and gives the focus back. */
function Popup({ label, w, onClose, children }: { label: string; w: Words; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    box.current?.focus();
    return () => from?.focus?.();
  }, []);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
    if (e.key !== 'Tab') return;
    const all = [...box.current!.querySelectorAll<HTMLElement>('button:not([tabindex="-1"])')];
    const i = all.indexOf(document.activeElement as HTMLElement);
    e.preventDefault();
    all[(i + (e.shiftKey ? (i < 0 ? 0 : -1) : 1) + all.length) % all.length].focus();
  };
  return (
    <div className="pop" onKeyDown={onKey}>
      <div className="popbg" onClick={onClose} />
      <div className="popc" ref={box} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
        {children}
        <button type="button" className="x" aria-label={w.T('Close', 'إغلاق')} onClick={onClose}><Icon d="M6 6l12 12M18 6L6 18" width={2} /></button>
      </div>
    </div>
  );
}

function ViewTabs({ view, yard, w, onView }: { view: TentView; /** An area without a roof. */ yard?: boolean; w: Words; onView: (v: TentView) => void }) {
  return (
    <div className="tabs views" role="group" aria-label={w.T('View', 'العرض')}>
      {VIEWS.filter((v) => !yard || v.id !== 'exterior').map((v) => <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => onView(v.id)}>{!yard ? w.X(v.name) : v.id === 'open' ? w.T('Overview', 'نظرة عامة') : w.T('Walk through', 'تجوّل')}</button>)}
      {view === 'interior' && <span className="hint">{w.T('Drag to look around, scroll to move closer, arrow keys to walk', 'اسحب للنظر حولك، ومرّر للاقتراب، واستخدم الأسهم للمشي')}</span>}
    </div>
  );
}

/** Puts the names of the parts at their places in the tent, but not over the panel at the side. */
const putMarks = (scene: TentScene, marks: (HTMLElement | null)[]) => marks.forEach((el, i) => {
  if (!el) return;
  const p = scene.anchor(i);
  put(el, p && (scene.opt.shift < 0 ? p[0] < 1060 : p[0] > 520) ? p : null, '-6px,-50%');
});

function SharedPopup({ type, w, onType, onClose }: { type: number; w: Words; onType: (type: number) => void; onClose: () => void }) {
  const [view, setView] = useState<TentView>('open');
  const [part, setPart] = useState(-1);
  const [build, setBuild] = useState(0);
  const [failed, setFailed] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const marks = useRef<(HTMLButtonElement | null)[]>([]);
  const scene = useRef<TentScene | null>(null);
  const { T, N, X } = w;
  const info = SHARED_INFO[type];
  const layer = LAYERS[info.layer - 1];
  const group = groupOf(type);
  const order = GROUPS.flatMap((g) => g.kinds);
  const { o, parts } = SHARED_TYPES[type];
  const shift = w.rtl ? TENT_SHIFT : -TENT_SHIFT;

  useEffect(() => {
    let s: TentScene;
    try {
      s = new TentModel(canvas.current!, {
        shared: type, mode: view, shift, r: Math.max(o.W, o.L) * 1.75 + 8,
        onFrame: (t) => putMarks(t, marks.current),
        onRestore: () => setBuild((n) => n + 1),
      });
    } catch {
      setFailed(true);
      return;
    }
    scene.current = s;
    return () => { s.destroy(); scene.current = null; };
    // The view and the shift are passed on by the next effect, without a rebuild.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, build]);

  useEffect(() => {
    const s = scene.current;
    if (!s) return;
    s.opt.shift = shift;
    if (s.mode !== view) s.set(view);
    s.kick();
  }, [view, shift, type, build]);

  useArrows(scene, view === 'interior');

  const show = (t: number) => { setPart(-1); if (view === 'exterior') setView('open'); onType(t); };
  const turn = (by: number) => show(order[(order.indexOf(type) + by + order.length) % order.length]);
  const pickPart = (i: number) => {
    setPart(part === i ? -1 : i);
    if (view === 'exterior') setView('open');
  };
  const count = (sector: number) => SHARED.filter((t) => t.type === type && t.sector === sector).length;
  const facts: [string, string][] = [
    [T('Size', 'المساحة'), T(`${o.W} × ${o.L} m`, `${N(o.W)} × ${N(o.L)} م`)],
    ...SECTOR_NAMES.map((name, i): [string, string] => [X(name), N(count(i))]),
  ];
  return (
    <Popup label={X(info.name)} w={w} onClose={onClose}>
      {failed ? <NoScene w={w} /> : <canvas key={`${type}-${build}`} ref={canvas} role="img" aria-label={T('3D view of the tent. Drag to turn, scroll to zoom.', 'عرض ثلاثي الأبعاد للخيمة. اسحب للتدوير ومرّر للتكبير.')} />}
      <div className="popv" aria-hidden="true" />
      {!failed && (
        <div className="labs" dir="ltr">
          {parts.map(([id], i) => {
            const on = view !== 'exterior' && (part < 0 || part === i);
            return (
              <button key={`${type}-${id}`} type="button" className={`lab mark${on ? '' : ' off'}`} tabIndex={-1} aria-hidden="true" ref={(el) => { marks.current[i] = el; }} style={color(layer.color)} onClick={() => pickPart(i)}>
                <i /><span dir={w.rtl ? 'rtl' : 'ltr'}>{X(SHARED_PARTS[id])}</span>
              </button>
            );
          })}
        </div>
      )}
      <div className="poph">
        <span className="st" style={color(layer.color)}><i />{X(GROUPS[group].name)}</span>
        <h2>{X(info.name)}</h2>
      </div>
      {!failed && <ViewTabs view={view} yard={o.kind === 'yard'} w={w} onView={(v) => { setView(v); setPart(-1); }} />}
      <div className="side" style={color(layer.color)}>
        <p className="about">{X(info.about)}</p>
        <dl className="facts">{facts.map(([name, v]) => <div key={name}><dt>{name}</dt><dd>{v}</dd></div>)}</dl>
        <dl className="spec">
          {([[T('Layer', 'الطبقة'), X(layer.name), layer.color], [T('Structure', 'الإنشاء'), X(info.structure)], [T('Systems', 'الأنظمة'), X(info.systems)], [T('Overflow risk', 'خطر التجاوز'), X(info.risk)]] as [string, string, string?][]).map(([name, v, tint]) => (
            <div key={name}><dt>{name}</dt><dd style={tint ? color(tint) : undefined}>{tint && <i className="dot" />}{v}</dd></div>
          ))}
        </dl>
        <h3>{T('What is inside', 'المحتويات')}</h3>
        <div className="prt">
          {parts.map(([id], i) => (
            <button key={id} type="button" className="row" aria-pressed={part === i} onClick={() => pickPart(i)}><i className="dot" /><span className="nm">{X(SHARED_PARTS[id])}</span></button>
          ))}
        </div>
        <div className="kinds" role="group" aria-label={X(GROUPS[group].name)}>
          <button type="button" className="turn" aria-label={T('Previous area', 'المنطقة السابقة')} onClick={() => turn(-1)}><Icon d="M15 5l-7 7 7 7" size={20} width={2} /></button>
          {GROUPS[group].kinds.map((i) => <button key={i} type="button" aria-pressed={i === type} aria-label={X(SHARED_INFO[i].name)} title={X(SHARED_INFO[i].name)} style={color(colorOf(i))} onClick={() => show(i)}><Icon d={SHARED_INFO[i].icon} size={19} /></button>)}
          <button type="button" className="turn" aria-label={T('Next area', 'المنطقة التالية')} onClick={() => turn(1)}><Icon d="M9 5l7 7-7 7" size={20} width={2} /></button>
        </div>
      </div>
    </Popup>
  );
}

function TentPopup({ tent, issues, w, onClose }: { tent: number; issues: IssueMap; w: Words; onClose: () => void }) {
  const [view, setView] = useState<TentView>('open');
  const [part, setPart] = useState(-1);
  const [build, setBuild] = useState(0);
  const [failed, setFailed] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const marks = useRef<(HTMLButtonElement | null)[]>([]);
  const scene = useRef<TentScene | null>(null);
  const { T, X, pct } = w;
  const at = locate(tent);
  const d = tentDetail(tent, issues);
  const shift = w.rtl ? TENT_SHIFT : -TENT_SHIFT;

  useEffect(() => {
    let s: TentScene;
    try {
      s = new TentModel(canvas.current!, {
        mode: view, num: at.number, shift, r: 25, comps: d.parts, items: [[0, 0, d.issue ? 2 : 0, (tent % 9) + 3]],
        onFrame: (t) => putMarks(t, marks.current),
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
    <Popup label={w.tent(tent)} w={w} onClose={onClose}>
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
      {!failed && <ViewTabs view={view} w={w} onView={(v) => { setView(v); setPart(-1); }} />}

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
    </Popup>
  );
}

export function CampChecklist(shell: ShellProps) {
  const w = words(shell.lang);
  const { T, N, X, pct, rtl } = w;
  const sector = Math.max(0, SECTORS.indexOf(shell.sector));
  const [region, setRegion] = useState(-1);
  const [camera, setCamera] = useState<MapMode>('drone');
  const [shot, setShot] = useState<Shot>({ tent: -1, shared: -1, wide: true });
  const [target, setTarget] = useState(-1);
  /** Counts camera presses: pressing the camera in use brings a dragged view back. */
  const [presses, setPresses] = useState(0);
  const [hover, setHover] = useState(-1);
  const [open, setOpen] = useState(-1);
  /** Shared tent in view (index into SHARED) and the kind picked in the list. */
  const [focus, setFocus] = useState(-1);
  const [kind, setKind] = useState(-1);
  /** Kind of shared tent whose window is open. */
  const [openKind, setOpenKind] = useState(-1);
  /** Heading of the area list that is open. */
  const [group, setGroup] = useState(PUBLIC);
  const [picked, setPicked] = useState(0);
  const [build, setBuild] = useState(0);
  const [failed, setFailed] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<FieldScene | null>(null);
  const labels = useRef<(HTMLElement | null)[]>([]);
  const pins = useRef(new Map<number, HTMLElement>());
  const lock = useRef<HTMLButtonElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const across = useRef<HTMLDivElement>(null);
  const ahead = useRef<HTMLDivElement>(null);
  const all = useIssues();
  const issues = useMemo(() => openIssues(all), [all]);

  // The header can change the sector too: a region of the other sector is then no longer selected.
  const reg = region >= 0 && locate(region * TENTS_PER_REGION).sector === sector ? region : -1;
  if (reg !== region) setRegion(-1);
  const near = focus >= 0 && SHARED[focus].sector === sector ? focus : -1;
  if (near !== focus) { setFocus(-1); setKind(-1); }

  // Auto is a drone flight, which reports the tent it is filming; "QMS issues" steps through the tents on each press.
  const tour = useMemo(() => [...issues.keys()].filter((t) => { const p = locate(t); return reg >= 0 ? p.region === reg : p.sector === sector; }), [issues, reg, sector]);
  /** The layer shown on its own; picking the fire lanes shows theirs. Nothing on the ground is coloured until then. */
  const layer = picked || (kind === FIRE_LANE ? LAYERS.length : 0);
  const flying = camera === 'drone' && near < 0;
  const act = flying ? shot.tent : tour.includes(target) ? target : tour[0] ?? -1;
  const spot = near < 0 && (flying || camera === 'target') && act >= 0;
  /** The shared tent that the camera shows, picked or filmed. */
  const shown = near >= 0 ? near : flying ? shot.shared : -1;
  const mode: MapMode = near >= 0 ? 'shared' : camera === 'target' && !spot ? 'overview' : camera;
  const aim = flying ? -1 : act;

  useEffect(() => {
    let s: FieldScene;
    try {
      s = new TentField(canvas.current!, {
        layers: KIND_LAYERS, tints: LAYER_TINTS,
        shift: MAP_SHIFT,
        onHover: setHover,
        onPick: (hit) => { if (sharedOf(hit) >= 0) setOpenKind(SHARED[sharedOf(hit)].type); else setOpen(hit); },
        onShot: setShot,
        onRestore: () => setBuild((n) => n + 1),
        onFrame: (f) => {
          // Region names stay clear of the list, the title and the figures below.
          const inside = (p: readonly number[] | null) => {
            if (!p) return null;
            const x = f.opt.shift < 0 ? 1920 - p[0] : p[0];
            return x > 460 && x < 1880 && p[1] > (x > 1360 ? 130 : 60) && p[1] < 900 ? p : null;
          };
          labels.current.forEach((el, i) => { const c = regionAt(i); put(el, inside(f.project(c[0], 0, c[1] + (i % 4 > 1 ? 33 : -30))), '-50%,-100%'); });
          const top = (t: SharedTent) => { const { eave, rise } = SHARED_TYPES[t.type].o; return f.project(t.x, eave + rise + 0.9, t.z); };
          pins.current.forEach((el, i) => put(el, inside(top(SHARED[i])), '-50%,-100%'));
          const [right, forward] = f.panned();
          setPan(across.current, right);
          setPan(ahead.current, forward);
          const a = tentAt(f.act);
          const s = Number(lock.current?.dataset.shared ?? -1);
          put(lock.current, s >= 0 ? top(SHARED[s]) : f.project(a[0] + 2, 3, a[1]), s >= 0 ? '0,-90%' : '0,-130%');
          const h = f.hov >= 0 ? tentAt(f.hov) : null;
          const hs = sharedOf(f.hov);
          put(tip.current, h ? f.project(h[0], 3.2, h[1]) : hs >= 0 ? top(SHARED[hs]) : null, '0,-120%');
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
    if (near >= 0) s.at = near;
    s.go({ sec: sector, reg }, mode);
    setShot({ tent: -1, shared: -1, wide: true });
  }, [sector, reg, mode, aim, near, tour, presses, build]);

  useEffect(() => {
    const s = scene.current;
    if (!s) return;
    s.opt.shift = rtl ? -MAP_SHIFT : MAP_SHIFT;
    s.arabic(rtl);
    s.layer = layer;
    s.pause = open >= 0 || openKind >= 0;
    s.kick();
  }, [rtl, open, openKind, layer, build]);

  useArrows(scene, open < 0 && openKind < 0);

  const settle = () => { if (camera === 'drone' || camera === 'target') setCamera('overview'); };
  const leave = () => { setFocus(-1); setKind(-1); };
  const pickSector = (s: number) => { leave(); shell.onSector(SECTORS[s]); setRegion(-1); settle(); };
  // With a shared tent in view, the region in use brings its own view back first.
  const pickRegion = (r: number) => { leave(); shell.onSector(SECTORS[r >> 2]); setRegion(reg === r && near < 0 ? -1 : r); settle(); };
  const pickCamera = (id: MapMode) => {
    leave();
    if (id === 'target') setTarget(camera === 'target' && near < 0 ? tour[(tour.indexOf(act) + 1) % tour.length] ?? -1 : act);
    setCamera(id);
    setPresses((n) => n + 1);
  };

  /** The shared tents of one kind in the sector, or in the region when one is selected. */
  const ofKind = (k: number) => SHARED.flatMap((t, i) => (t.type === k && t.sector === sector && (reg < 0 || t.region < 0 || t.region === reg) ? [i] : []));
  // Pressing a kind again goes on to its next tent.
  const pickKind = (k: number) => { const list = ofKind(k); setKind(k); setFocus(list[(list.indexOf(near) + 1) % list.length]); };

  const ready = SECTORS.map((_, s) => pct(Math.round((tally(s * TENTS_PER_SECTOR, (s + 1) * TENTS_PER_SECTOR, issues).ready / TENTS_PER_SECTOR) * 100)));
  const readyText = (s: number) => T(`${ready[s]} ready`, `${ready[s]} جاهزة`);
  const c = reg >= 0 ? tally(reg * TENTS_PER_REGION, (reg + 1) * TENTS_PER_REGION, issues) : tally(sector * TENTS_PER_SECTOR, (sector + 1) * TENTS_PER_SECTOR, issues);
  const stats: [string, number, string][] = [
    [T('Ready', 'جاهزة'), c.ready, OK],
    [T('At risk', 'معرّضة للخطر'), c.risk, WARN],
    [T('QMS issues', 'مشكلات الجودة'), c.issue, BAD],
    [T('Blocked', 'متعثرة'), c.blocked, '#FDA4AF'],
    [T('Shared areas', 'مناطق مشتركة'), SHARED.filter((t) => (reg >= 0 ? t.region === reg : t.sector === sector)).length, '#7DD3FC'],
  ];
  const place = locate(Math.max(0, act));
  const head = near >= 0
    ? { over: w.place(SHARED[near]), name: X(SHARED_INFO[SHARED[near].type].name), c: colorOf(SHARED[near].type) }
    : spot
    ? { over: X(SECTOR_NAMES[sector]), name: `${X(REGIONS[place.region].name)}${T(', ', '، ')}${w.camp(place.camp)}`, c: SECTOR_COLORS[sector] }
    : reg >= 0
      ? { over: X(SECTOR_NAMES[sector]), name: X(REGIONS[reg].name), c: SECTOR_COLORS[sector] }
      : { over: readyText(sector), name: X(SECTOR_NAMES[sector]), c: OK };
  const labelOpacity = (r: number) => {
    if (near >= 0 || spot || camera === 'street' || (flying && !shot.wide)) return 0;
    if (reg >= 0) return r === reg ? 1 : r >> 2 === sector ? 0.5 : 0;
    return r >> 2 === sector ? 1 : 0.82;
  };
  // Pins: the public areas by default, those under the open heading once a region is selected, one kind once it is picked.
  const calm = near >= 0 || !(spot || camera === 'street' || camera === 'target' || (flying && !shot.wide));
  const wanted = (t: SharedTent) => {
    if (kind >= 0) return t.type === kind && (reg < 0 || t.region < 0 || t.region === reg);
    if (layer) return false;
    return reg >= 0 ? t.region === reg && (group === PUBLIC || GROUPS[group]?.kinds.includes(t.type)) && (group !== PUBLIC || SHARED_INFO[t.type].layer === 1) : t.region < 0;
  };
  const pinned = SHARED.flatMap((t, i) => (t.sector === sector && i !== shown && wanted(t) ? [i] : []));
  const hovered = sharedOf(hover);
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
              {pinned.map((i) => {
                const { name, icon } = SHARED_INFO[SHARED[i].type];
                return (
                  <button key={`pin-${i}`} type="button" className={`lab pin${calm ? '' : ' off'}`} tabIndex={-1} aria-hidden="true" ref={(el) => { if (el) pins.current.set(i, el); else pins.current.delete(i); }} style={color(colorOf(SHARED[i].type))} onClick={() => { setKind(SHARED[i].type); setFocus(i); }}>
                    <b dir={inner}>{X(name)}</b><span><Icon d={icon} size={18} width={2} /></span><i />
                  </button>
                );
              })}
              <button type="button" className={`lab lock${spot || shown >= 0 ? '' : ' off'}`} tabIndex={spot || shown >= 0 ? 0 : -1} aria-hidden={!spot && shown < 0} data-shared={shown} ref={lock} onClick={() => (shown >= 0 ? setOpenKind(SHARED[shown].type) : setOpen(act))}>
                {shown >= 0
                  ? <span dir={inner} style={color(colorOf(SHARED[shown].type))}><b>{X(SHARED_INFO[SHARED[shown].type].name)}</b>{w.place(SHARED[shown])}</span>
                  : spot && <span dir={inner}><b>{w.tent(act)}</b>{X(issues.get(act)!.title)}</span>}
              </button>
              <span className={`lab tip${hover === -1 || (spot && hover === act) || (shown >= 0 && hovered === shown) ? ' off' : ''}`} ref={tip} aria-hidden="true">
                {hover >= 0 && <span dir={inner}>{w.tent(hover)} <em style={color(STATE_COLORS[stateOf(hover, issues)])}>{X(STATE_NAMES[stateOf(hover, issues)])}</em></span>}
                {hovered >= 0 && <span dir={inner}>{X(SHARED_INFO[SHARED[hovered].type].name)}</span>}
              </span>
            </div>
          )}

          <nav className="tree" aria-label={T('Regions and shared areas', 'المناطق والمرافق المشتركة')}>
            {SECTORS.map((s, si) => (
              <div key={s} className="grp">
                <button type="button" className="sec" style={color(SECTOR_COLORS[si])} onClick={() => pickSector(si)}>{X(SECTOR_NAMES[si])}<span>{readyText(si)}</span></button>
                {REGIONS.map((r, i) => {
                  if (i >> 2 !== si || si !== sector) return null;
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
            <div className="grp sh">
              {GROUPS.map((g, gi) => (
                <div key={g.name[0]}>
                  <button type="button" className="gr" aria-expanded={group === gi} onClick={() => setGroup(group === gi ? -1 : gi)}>
                    <span className="nm">{X(g.name)}</span><span className="pc">{N(g.kinds.length)}</span><Icon d="M6 9l6 6 6-6" size={16} width={2} />
                  </button>
                  {group === gi && g.kinds.map((k) => (
                    <button key={k} type="button" className="row" aria-pressed={kind === k} style={color(colorOf(k))} onClick={() => pickKind(k)}>
                      <Icon d={SHARED_INFO[k].icon} size={19} /><span className="nm">{X(SHARED_INFO[k].name)}</span><span className="pc">{N(ofKind(k).length)}</span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </nav>

          {!failed && (
            <div className="lays" role="group" aria-label={T('Layers', 'الطبقات')}>
              <div>
                {LAYERS.map((l, i) => <button key={l.code} type="button" aria-pressed={layer === i + 1} style={color(l.color)} onClick={() => setPicked(layer === i + 1 ? 0 : i + 1)}><i className="dot" />{X(l.name)}</button>)}
              </div>
              {layer > 0 && <p key={layer}><b dir="ltr">{LAYERS[layer - 1].code}</b>{X(LAYERS[layer - 1].rule)}</p>}
            </div>
          )}

          <div className="head" style={color(head.c)}><p>{head.over}</p><h1>{head.name}</h1></div>

          <div className="foot">
            <dl>{stats.map(([name, v, col]) => <div key={name}><dt style={color(col)}><i className="dot" />{name}</dt><dd>{N(v)}</dd></div>)}</dl>
            {!failed && (
              <div className="tabs" role="group" aria-label={T('Camera', 'الكاميرا')}>
                {CAMERAS.map((m) => <button key={m.id} type="button" aria-pressed={camera === m.id && near < 0} onClick={() => pickCamera(m.id)}><Icon d={m.d} />{X(m.name)}</button>)}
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
        {openKind >= 0 && <SharedPopup type={openKind} w={w} onType={setOpenKind} onClose={() => setOpenKind(-1)} />}
      </div>
    </Stage>
  );
}

export default CampChecklist;
