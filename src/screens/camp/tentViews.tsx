/** What the tent map screens share: words, colours, and the windows that open over the map. */
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import './camp.css';
import type { ShellProps } from '../../dc/types';
import { STATUS as ISSUE_STATUS } from '../qms/ui';
import {
  PARTS, REGIONS, SECTOR_NAMES, SHARED,
  locate, tentDetail, type IssueMap, type SharedTent, type Text,
} from './camps';
import { SHARED_TYPES } from './areas';
import { GROUPS, LAYERS, SHARED_INFO, SHARED_PARTS, colorOf, groupOf } from './sharedInfo';
import { TentModel, type TentScene, type TentView } from './tentscape';

export const SKY = '#38BDF8';
export const OK = '#34D399';
export const WARN = '#F59E0B';
export const BAD = '#FB7185';
export const SECTOR_COLORS = [SKY, WARN];
export const STATE_COLORS = [OK, WARN, BAD];
export const STATE_NAMES: Text[] = [['Ready', 'جاهزة'], ['At risk', 'معرّضة للخطر'], ['QMS issue', 'مشكلة جودة']];
const PART_COLORS = [OK, WARN, '#94A3B8', BAD];
const PART_STATES: Text[] = [['Completed', 'مكتمل'], ['In progress', 'قيد التنفيذ'], ['Not started', 'لم يبدأ'], ['Issue', 'مشكلة']];
/** How far the tent moves aside for the panel in the popup. */
const TENT_SHIFT = 0.25;
const VIEWS: { id: TentView; name: Text }[] = [
  { id: 'exterior', name: ['Exterior', 'من الخارج'] },
  { id: 'open', name: ['Open roof', 'سقف مفتوح'] },
  { id: 'interior', name: ['Interior', 'من الداخل'] },
];
/** Arrow keys to [right, forward]. */
const ARROWS: Record<string, readonly [number, number]> = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
export const color = (c: string) => ({ '--c': c }) as CSSProperties;
export const bar = (c: string, value: number) => ({ '--c': c, '--v': `${value}%` }) as CSSProperties;
export const readinessColor = (p: number) => (p >= 80 ? OK : p >= 60 ? WARN : BAD);

export const words = (lang: ShellProps['lang']) => {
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
export type Words = ReturnType<typeof words>;

/** Moves a label with the 3D scene, outside React: this runs on every frame. */
export const put = (el: HTMLElement | null | undefined, at: readonly number[] | null, align: string) => {
  if (!el) return;
  el.style.visibility = at ? 'visible' : 'hidden';
  if (at) el.style.transform = `translate(${at[0].toFixed(1)}px,${at[1].toFixed(1)}px) translate(${align})`;
};

export function Icon({ d, size = 18, width = 1.9 }: { d: string; size?: number; width?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}

/** Holding arrow keys moves a scene. The listener is on the window, so it works without clicking the scene first. */
export function useArrows(scene: RefObject<{ steer(right: number, forward: number): void } | null>, on: boolean) {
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

export function NoScene({ w }: { w: Words }) {
  return <p className="nogl" role="status">{w.T('3D view is not available on this device', 'العرض ثلاثي الأبعاد غير متاح على هذا الجهاز')}</p>;
}

/** The window over the map: takes the focus, keeps Tab inside, closes on Escape and gives the focus back. */
export function Popup({ label, w, small, onClose, children }: { label: string; w: Words; /** A window of text only, as high as its content. */ small?: boolean; onClose: () => void; children: ReactNode }) {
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
      <div className={`popc${small ? ' small' : ''}`} ref={box} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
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

export function SharedPopup({ type, w, onType, onClose }: { type: number; w: Words; onType: (type: number) => void; onClose: () => void }) {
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

export function TentPopup({ tent, issues, w, onClose }: { tent: number; issues: IssueMap; w: Words; onClose: () => void }) {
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
