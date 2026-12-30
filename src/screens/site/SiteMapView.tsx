/** The 3D map of the real camps with everything that follows it: names, the sight on a tent, the hover note and the pan lines. */
import { useEffect, useMemo, useRef, useState, type PointerEvent, type RefObject } from 'react';
import './site.css';
import { useLeaving } from '../../shell/Soft';
import type { TentsView } from '../tents/ViewSwitch';
import { CAMPS, COUNTRIES, KIND_ONE, MARKS, PLACES, POIS, TENTS, areaWorld, campsIn, countryOf, planned, type IssueMap, type Text, type Words } from './data';
import { middle } from './drone';
import { QIBLA, SiteMap, VIEW, type Mode } from './field';
import { Icon, put, still, tint, useKeys } from './ui';

export const MODES: { id: Mode; name: Text; d: string }[] = [
  { id: 'auto', name: ['Auto', 'تلقائي'], d: 'M12 3a9 9 0 109 9M12 3l3 3M12 3l-3 3' },
  { id: 'overview', name: ['Overview', 'نظرة عامة'], d: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z' },
  { id: 'top', name: ['Top-down', 'علوي'], d: 'M3 3h18v18H3zM3 12h18M12 3v18' },
  { id: 'street', name: ['Street', 'الشارع'], d: 'M4 21L9 3M20 21L15 3M12 5v3M12 11v3M12 17v3' },
  { id: 'target', name: ['QMS issues', 'مشكلات الجودة'], d: 'M12 2v4M12 18v4M2 12h4M18 12h4M12 8a4 4 0 100 8 4 4 0 000-8z' },
  { id: 'hill', name: ['Hill', 'الجبل'], d: 'M3 20l6-11 4 6 3-4 5 9H3z' },
];

function PanLine({ upright, label, thumb, onMove }: { upright?: boolean; label: string; thumb: RefObject<HTMLDivElement | null>; onMove: (v: number) => void }) {
  const grip = useRef<number | null>(null), at = (e: PointerEvent<HTMLDivElement>) => { const b = e.currentTarget.getBoundingClientRect(); return upright ? 1 - ((e.clientY - b.top) / b.height) * 2 : ((e.clientX - b.left) / b.width) * 2 - 1; }, drop = () => { grip.current = null; };
  return <div ref={thumb} className={`pan ${upright ? 'v' : 'h'}`} role="slider" tabIndex={0} aria-label={label} aria-orientation={upright ? 'vertical' : 'horizontal'} aria-valuemin={-100} aria-valuemax={100} aria-valuenow={0} onPointerDown={(e) => { const now = Number(e.currentTarget.dataset.at ?? 0), v = at(e); e.currentTarget.setPointerCapture(e.pointerId); grip.current = Math.abs(v - now) < .12 ? now - v : 0; if (!grip.current) onMove(v); }} onPointerMove={(e) => { if (grip.current !== null) onMove(at(e) + grip.current); }} onPointerUp={drop} onPointerCancel={drop}><i /></div>;
}
const setPan = (el: HTMLDivElement | null, v: number) => { if (!el) return; const at = Math.max(-1, Math.min(1, v)).toFixed(3); if (el.dataset.at === at) return; el.dataset.at = at; el.style.setProperty('--at', at); el.setAttribute('aria-valuenow', String(Math.round(+at * 100))); };

/** Where the map looks: a sector, a country of it or one camp, and the camera. Countries and camps are indexes, or -1 for all. */
export function useSiteView(issues: IssueMap, sector: number, start: { country?: number; camp?: number; mode?: Mode; target?: number } = {}) {
  const [mode, setMode] = useState<Mode>(start.mode ?? (still() ? 'overview' : 'auto'));
  const [land, setCountry] = useState(start.country ?? (start.camp !== undefined ? countryOf(start.camp) : -1));
  const [one, setCamp] = useState(start.camp ?? -1);
  // A camp or country may have ground in one of the two sectors only.
  const camp = one >= 0 && campsIn(sector).includes(one) ? one : -1, country = land >= 0 && campsIn(sector, land).length ? land : -1;
  const [target, setTarget] = useState(start.target ?? -1);
  /** The tent that the drone is filming, or -1. */
  const [filmed, setFilmed] = useState(-1);
  /** Tents with an open issue in the sector, and those in the country or camp in view. */
  const contacts = useMemo(() => [...issues.keys()].filter((t) => TENTS[t].sector === sector && !TENTS[t].loose), [issues, sector]);
  const tour = useMemo(() => contacts.filter((t) => (camp >= 0 ? TENTS[t].camp === camp : country < 0 || countryOf(TENTS[t].camp) === country)), [contacts, camp, country]);
  const spot = mode === 'auto' ? filmed : mode === 'target' ? (tour.includes(target) ? target : tour[0] ?? -1) : -1;
  return {
    sector, mode, country, camp, contacts, tour, spot, setFilmed,
    pickMode: (id: Mode) => {
      if (id === 'target') {
        if (!tour.length) return;
        setTarget(mode === 'target' ? tour[(tour.indexOf(spot) + 1) % tour.length] : tour.includes(target) ? target : tour[0]);
      }
      setMode(id);
    },
    pickCountry: (i: number) => { setCamp(-1); setCountry(country === i ? -1 : i); if (mode === 'target' || mode === 'hill') setMode('overview'); },
    pickCamp: (i: number) => { const on = camp !== i; setCamp(on ? i : -1); if (on) setCountry(countryOf(i)); setMode('overview'); },
    /** Back to the whole sector. */
    showAll: () => { setCountry(-1); setCamp(-1); if (mode === 'target' || mode === 'hill') setMode('overview'); },
    /** Flies to a tent with an issue. */
    pickTent: (t: number) => { if (!tour.includes(t)) { setCountry(-1); setCamp(-1); } setTarget(t); setMode('target'); },
  };
}
export type SiteView = ReturnType<typeof useSiteView>;

/** Clear of the lists on both sides, the title and the figures of the Tents screen. */
const ROOM = (x: number, y: number) => x > 430 && x < 1530 && y > 90 && y < 870;

interface SiteMapViewProps {
  w: Words;
  view: SiteView;
  issues: IssueMap;
  look: TentsView;
  /** Kind of public place that carries pins: index into PLACES, or -1. */
  place?: number;
  /** Shade, mist fans and lights in the lanes of the selected camp. */
  kit?: boolean;
  /** How far the subject moves aside for a panel, as a share of half the width; positive is towards the end of the line. */
  shift?: number;
  /** Camp whose name is marked, because the page tells about it: index into CAMPS, or -1. */
  marked?: number;
  /** A window is open over the map. */
  paused: boolean;
  /** Whether a name has room at this place, measured from the start of the line and from the top. */
  room?: (x: number, y: number) => boolean;
  onOpen: (tent: number) => void;
  onMap?: (m: SiteMap) => void;
}

export function SiteMapView({ w, view, issues, look, place = -1, kit = false, shift = 0, marked = -1, paused, room = ROOM, onOpen, onMap }: SiteMapViewProps) {
  const { T, X, n, N, ar } = w, { sector, mode, country, camp, tour, spot, setFilmed, pickCamp } = view, aim = mode === 'target' ? spot : -1, holo = look !== 'real', dir = ar ? 'rtl' : 'ltr';
  const leaving = useLeaving(), [hover, setHover] = useState(-1), [failed, setFailed] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null), map = useRef<SiteMap | null>(null), names = useRef<(HTMLElement | null)[]>([]), pins = useRef(new Map<number, HTMLElement>()), roads = useRef<(HTMLElement | null)[]>([]), marks = useRef<(HTMLElement | null)[]>([]), sight = useRef<HTMLButtonElement>(null), tip = useRef<HTMLSpanElement>(null), qib = useRef<HTMLSpanElement>(null), across = useRef<HTMLDivElement>(null), ahead = useRef<HTMLDivElement>(null);
  const mids = useMemo(() => CAMPS.map((_, i) => middle(i, sector)), [sector]), order = useMemo(() => [...campsIn(sector)].sort((a, b) => planned(b, sector).pilgrims - planned(a, sector).pilgrims), [sector]), streets = useMemo(() => areaWorld(sector).names.filter((r) => (/[^\d]/.test(r[0]) || r[5] < 2) && (ar || !!r[1] || !/[\u0600-\u06ff]/.test(r[0]))).sort((a, b) => b[6] - a[6]).slice(0, 26), [sector, ar]);
  const live = useRef({ order, spot, mode, camp, country, mids, streets, sector, ar, room, onOpen }); useEffect(() => { live.current = { order, spot, mode, camp, country, mids, streets, sector, ar, room, onOpen }; });

  useEffect(() => {
    let f: SiteMap, known: unknown = null;
    const widths = new Map<HTMLElement, number>();
    try {
      f = new SiteMap(canvas.current!, { look, still: still(), onPick: (t) => { if (TENTS[t].tpl) live.current.onOpen(t); }, onHover: setHover, onShot: setFilmed, onFrame: (s) => {
        if (known !== live.current.streets) { known = live.current.streets; widths.clear(); }
        const L = live.current, inside = (p: readonly number[] | null) => { if (!p) return null; const x = L.ar ? 1920 - p[0] : p[0]; return L.room(x, p[1]) ? p : null; }, taken: number[][] = [];
        // A name that is on the screen keeps its place; a new one needs a little more room, so that names do not flicker.
        const free = (p: readonly number[] | null, wd: number, el: HTMLElement) => { if (!p) return null; const m = el.style.visibility === 'visible' ? 0 : 9, b = [p[0] - wd / 2 - m, p[1] - 13 - m, p[0] + wd / 2 + m, p[1] + 13 + m]; if (taken.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) return null; taken.push(b); return p; };
        const calm = s.act < 0 && !s.lighting && L.mode !== 'street';
        const V = VIEW[L.sector], q = QIBLA[L.sector] * Math.PI / 180, qx = V.x + Math.sin(q) * V.r * 1.12, qz = V.z - Math.cos(q) * V.r * 1.12, sign = s.look !== 'real' && s.far > V.r ? inside(s.project(qx, 20, qz)) : null; put(qib.current, sign); if (sign) taken.push([sign[0] - 60, sign[1] - 15, sign[0] + 60, sign[1] + 15]);
        names.current.forEach((el, i) => { if (el && !L.order.includes(i)) put(el, null); }); L.order.forEach((i) => { const el = names.current[i]; if (!el) return; const of = L.camp >= 0 ? i === L.camp : L.country < 0 || countryOf(i) === L.country, [x, z] = L.mids[i], ok = calm && (of || s.far < 900) && !(L.mode === 'auto' && !s.wide); put(el, ok ? free(inside(s.project(x, s.ground(x, z) + (s.far > 900 ? 6 : 12), z)), i === L.camp ? 120 : 74, el) : null); });
        roads.current.forEach((el, i) => { const r = L.streets[i]; if (!el || !r) return put(el, null); put(el, calm && s.far > 300 && !(L.mode === 'auto' && !s.wide) ? free(inside(s.project(r[2], s.ground(r[2], r[3]) + 1, r[3])), (widths.get(el) ?? widths.set(el, (el.firstElementChild as HTMLElement).offsetWidth).get(el)!) + 14, el) : null); });
        MARKS.forEach((m, i) => { const el = marks.current[i]; if (el) put(el, calm && m.sector === L.sector && L.camp < 0 && L.country < 0 ? free(inside(s.project(m.x, s.ground(m.x, m.z) + 6, m.z)), 110, el) : null); });
        pins.current.forEach((el, i) => { const p = POIS[L.sector][i]; put(el, p ? inside(s.project(p.x, s.ground(p.x, p.z) + 6, p.z)) : null); });
        const at = L.spot >= 0 ? TENTS[L.spot] : null; put(sight.current, at ? inside(s.project(at.x, s.ground(at.x, at.z) + 2, at.z)) : null);
        const h = s.hover >= 0 ? TENTS[s.hover] : null; put(tip.current, h ? s.project(h.x, s.ground(h.x, h.z) + 4.6, h.z) : null);
        const [px, pz] = s.panned(); setPan(across.current, px); setPan(ahead.current, pz);
      } });
    } catch { setFailed(true); return; }
    map.current = f; onMap?.(f);
    return () => { f.destroy(); map.current = null; };
    // One scene serves the three looks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { map.current?.setLook(look === 'real' ? 'real' : look); }, [look]);
  useEffect(() => { map.current?.setData([...issues.keys()], ar); }, [issues, ar]);
  useEffect(() => { map.current?.power(sector); }, [sector]);
  useEffect(() => { const f = map.current; if (f) { f.tour = tour; f.go(mode, country, camp, aim); } }, [mode, country, camp, aim, tour, sector]);
  useEffect(() => { if (map.current) map.current.kit = kit; }, [kit]);
  useEffect(() => { if (map.current) map.current.shift = ar ? -shift : shift; }, [shift, ar]);
  // While the screen makes room for another one, the map stands still and leaves the graphics card to the change.
  useEffect(() => { if (map.current) map.current.paused = paused || leaving; }, [paused, leaving]);
  useKeys(map, !paused);

  return (
    <>
      <canvas ref={canvas} className="map" role="img" aria-label={T('3D map of the camps. Drag to turn, scroll to zoom, arrow keys to move, click a tent to open it.', 'خريطة ثلاثية الأبعاد للمخيمات. اسحب للتدوير ومرّر للتكبير واستخدم الأسهم للتحريك واضغط على خيمة لفتحها.')} />
      <div className="veil" aria-hidden="true" />
      {failed && <p className="nogl">{T('3D view is not available on this device', 'العرض ثلاثي الأبعاد غير متاح على هذا الجهاز')}</p>}
      <div className="labs" dir="ltr">
        {streets.map((r, i) => <span key={`${sector}-${i}`} className="st" ref={(el) => { roads.current[i] = el; }}><span>{ar ? r[0] : r[1] ?? r[0]}</span></span>)}
        {MARKS.map((m, i) => <span key={`m${i}`} className="st" ref={(el) => { marks.current[i] = el; }}><span>{X(m.name)}</span></span>)}
        {CAMPS.map((k, i) => <button key={i} type="button" tabIndex={-1} aria-hidden="true" className={`cl${camp === i ? ' on' : marked === i ? ' mk' : ''}`} style={tint(COUNTRIES[countryOf(i)].color)} ref={(el) => { names.current[i] = el; }} onClick={() => pickCamp(i)}><span>{N(k.code)}</span></button>)}
        {place >= 0 && POIS[sector].map((p, i) => (PLACES[place].kinds.includes(p.kind) ? <span key={`${sector}-${i}`} className="pin" style={tint(PLACES[place].color)} ref={(el) => { if (el) pins.current.set(i, el); else pins.current.delete(i); }}><span title={X(p.name)}><Icon size={15} d={PLACES[place].icon} /></span></span> : null))}
        <span className="qib" ref={qib}><span dir={dir}><Icon size={20} d="M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9M4 11.5l8 4 8-4" />{T('Qibla', 'القبلة')}</span></span>
        <button type="button" className={`sight${spot >= 0 ? '' : ' off'}`} ref={sight} tabIndex={spot >= 0 ? 0 : -1} aria-label={spot >= 0 ? w.tent(spot) : ''} onClick={() => onOpen(spot)}>
          {spot >= 0 && <span key={spot}><svg viewBox="-150 -150 300 300" aria-hidden="true"><g className="spin"><circle r="118" pathLength="120" strokeDasharray="22 8 4 6" /></g><g className="snap"><path d="M-92 -62V-92H-62M62 -92H92V-62M92 62V92H62M-62 92H-92V62" strokeWidth="3" /></g><path d="M94 -94L150 -150" /></svg><span className="cap" dir={dir}><b>{w.tent(spot)}</b><em>{X(issues.get(spot)?.title ?? ['', ''])}</em><small>{w.place(spot)}</small></span></span>}
        </button>
        <span className={`tip${hover >= 0 && hover !== spot ? '' : ' off'}`} ref={tip}>{hover >= 0 && <span dir={dir}><b>{w.tent(hover)}</b>{X(KIND_ONE[TENTS[hover].kind])}{TENTS[hover].pilgrims > 0 && `${T(', ', '، ')}${n(TENTS[hover].pilgrims)} ${T('pilgrims', 'حاجًا')}`}</span>}</span>
      </div>
      {!holo && <><PanLine label={T('Move the map left and right', 'تحريك الخريطة يمينًا ويسارًا')} thumb={across} onMove={(v) => map.current?.pan(v, null)} /><PanLine upright label={T('Move the map forward and back', 'تحريك الخريطة للأمام والخلف')} thumb={ahead} onMove={(v) => map.current?.pan(null, v)} /></>}
    </>
  );
}
