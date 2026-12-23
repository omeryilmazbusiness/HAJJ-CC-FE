/** The 3D map of the Arafat and Mina camps with everything that follows it: names, pins, the hover note and the pan lines. */
import { useEffect, useMemo, useRef, useState, type PointerEvent, type RefObject } from 'react';
import { REGIONS, SHARED, locate, meanReadiness, regionAt, stateOf, tentAt, type IssueMap, type SharedTent, type Text } from './camps';
import { SHARED_TYPES } from './areas';
import { LAYERS, SHARED_INFO, colorOf } from './sharedInfo';
import { TentField, sharedOf, type FieldScene, type MapMode, type Shot } from './tentscape';
import { Icon, NoScene, STATE_COLORS, STATE_NAMES, color, put, useArrows, type Words } from './tentViews';

export const CAMERAS: { id: MapMode; name: Text; d: string }[] = [
  { id: 'drone', name: ['Auto', 'تلقائي'], d: 'M12 3a9 9 0 109 9M12 3l3 3M12 3l-3 3' },
  { id: 'overview', name: ['Overview', 'نظرة عامة'], d: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z' },
  { id: 'top', name: ['Top-down', 'علوي'], d: 'M3 3h18v18H3zM3 12h18M12 3v18' },
  { id: 'street', name: ['Street', 'الشارع'], d: 'M4 21L9 3M20 21L15 3M12 5v3M12 11v3M12 17v3' },
  { id: 'target', name: ['QMS issues', 'مشكلات الجودة'], d: 'M12 2v4M12 18v4M2 12h4M18 12h4M12 8a4 4 0 100 8 4 4 0 000-8z' },
  { id: 'mountain', name: ['Mountain', 'الجبل'], d: 'M3 20l6-11 4 6 3-4 5 9H3z' },
];
/** For the scene: the layer of every kind, and the colour of every layer as light. */
const KIND_LAYERS = SHARED_INFO.map((k) => k.layer);
const LAYER_TINTS = LAYERS.map((l) => [1, 3, 5].map((i) => (parseInt(l.color.slice(i, i + 2), 16) / 255) ** 2.2));
const NO_SHOT: Shot = { tent: -1, shared: -1, wide: true };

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

/**
 * Where the map looks. `reg` is the region in view or -1 for the whole sector, `camp` one camp of it or -1, and `near`
 * an index into SHARED, or -1.
 */
export function useMapView({ issues, sector, reg, near, camp = -1 }: { issues: IssueMap; sector: number; reg: number; near: number; camp?: number }) {
  const [camera, setCamera] = useState<MapMode>('drone');
  const [shot, setShot] = useState<Shot>(NO_SHOT);
  const [target, setTarget] = useState(-1);
  /** Counts camera presses: pressing the camera in use brings a dragged view back. */
  const [presses, setPresses] = useState(0);
  /** The 3D view does not work on this device. */
  const [failed, setFailed] = useState(false);

  // Auto is a drone flight, which reports the tent it is filming; "QMS issues" steps through the tents on each press.
  const tour = useMemo(() => [...issues.keys()].filter((t) => { const p = locate(t); return reg >= 0 ? p.region === reg : p.sector === sector; }), [issues, reg, sector]);
  const flying = camera === 'drone' && near < 0;
  const act = flying ? shot.tent : tour.includes(target) ? target : tour[0] ?? -1;
  const spot = near < 0 && (flying || camera === 'target') && act >= 0;
  /** The shared tent that the camera shows, picked or filmed. */
  const shown = near >= 0 ? near : flying ? shot.shared : -1;
  const mode: MapMode = near >= 0 ? 'shared' : camera === 'target' && !spot ? 'overview' : camera;
  const low = camera === 'street' || (flying && !shot.wide);

  return {
    sector, reg, camp, near, camera, setShot, setTarget, tour, flying, act, spot, shown, mode, presses, failed, setFailed,
    aim: flying ? -1 : act,
    /** No close view: there is room for the pins. */
    calm: near >= 0 || !(spot || camera === 'target' || low),
    opacity: (r: number) => {
      if (near >= 0 || spot || low) return 0;
      if (reg >= 0) return r === reg ? 1 : r >> 2 === sector ? 0.5 : 0;
      return r >> 2 === sector ? 1 : 0.82;
    },
    pickCamera: (id: MapMode) => {
      if (id === 'target') setTarget(camera === 'target' && near < 0 ? tour[(tour.indexOf(act) + 1) % tour.length] ?? -1 : act);
      setCamera(id);
      setPresses((n) => n + 1);
    },
    /** Flies to a tent with an issue. */
    pickTent: (tent: number) => { setTarget(tent); setCamera('target'); setPresses((n) => n + 1); },
    /** Leaves the cameras that choose their own subject, after the user picked a place. */
    settle: () => { if (camera === 'drone' || camera === 'target') setCamera('overview'); },
  };
}
export type MapView = ReturnType<typeof useMapView>;

interface TentMapProps {
  w: Words;
  issues: IssueMap;
  view: MapView;
  /** How far the subject moves aside for the panel over the map, in reading direction: positive is towards the end of the line. */
  shift: number;
  /** The layer shown on its own, 1 to 4, or 0. */
  layer?: number;
  /** Shared tents that carry a pin: indexes into SHARED. */
  pinned: readonly number[];
  /** A window is open over the map. */
  paused: boolean;
  /** Whether a name has room at this place, measured from the start of the line and from the top. */
  room: (x: number, y: number) => boolean;
  onRegion: (region: number) => void;
  /** A pin was clicked: index into SHARED. */
  onArea: (index: number) => void;
  onTent: (tent: number) => void;
  onKind: (type: number) => void;
}

export function TentMap(props: TentMapProps) {
  const { w, issues, view, shift, layer = 0, pinned, paused, onRegion, onArea, onTent, onKind } = props;
  const { sector, reg, camp, near, tour, act, spot, shown, mode, aim, calm, opacity, presses, failed } = view;
  const { T, X, pct, rtl } = w;
  const inner = rtl ? 'rtl' : 'ltr';
  const [hover, setHover] = useState(-1);
  const [build, setBuild] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<FieldScene | null>(null);
  const labels = useRef<(HTMLElement | null)[]>([]);
  const pins = useRef(new Map<number, HTMLElement>());
  const lock = useRef<HTMLButtonElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const across = useRef<HTMLDivElement>(null);
  const ahead = useRef<HTMLDivElement>(null);
  /** For the callbacks of the scene, which outlive a render. */
  const latest = useRef(props);
  useEffect(() => { latest.current = props; });
  const hovered = sharedOf(hover);

  useEffect(() => {
    let s: FieldScene;
    try {
      s = new TentField(canvas.current!, {
        layers: KIND_LAYERS, tints: LAYER_TINTS,
        shift: rtl ? -shift : shift,
        onHover: setHover,
        onPick: (hit) => { if (sharedOf(hit) >= 0) latest.current.onKind(SHARED[sharedOf(hit)].type); else latest.current.onTent(hit); },
        onShot: (next) => latest.current.view.setShot(next),
        onRestore: () => setBuild((n) => n + 1),
        onFrame: (f) => {
          // Region names stay clear of what lies over the map.
          const inside = (p: readonly number[] | null) => {
            if (!p) return null;
            const x = latest.current.w.rtl ? 1920 - p[0] : p[0];
            return latest.current.room(x, p[1]) ? p : null;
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
      latest.current.view.setFailed(true);
      return;
    }
    scene.current = s;
    return () => { s.destroy(); scene.current = null; };
    // The shift is passed on by an effect below, without a rebuild.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [build]);

  useEffect(() => { scene.current?.mark([...issues.keys()]); }, [issues, build]);

  useEffect(() => {
    const s = scene.current;
    if (!s) return;
    if (aim >= 0) s.act = aim;
    s.tour = tour;
    if (near >= 0) s.at = near;
    s.go({ sec: sector, reg, camp }, mode);
    latest.current.view.setShot(NO_SHOT);
  }, [sector, reg, camp, mode, aim, near, tour, presses, build]);

  useEffect(() => {
    const s = scene.current;
    if (!s) return;
    s.opt.shift = rtl ? -shift : shift;
    s.arabic(rtl);
    s.layer = layer;
    s.pause = paused;
    s.kick();
  }, [rtl, shift, paused, layer, build]);

  useArrows(scene, !paused);

  if (failed) return <><NoScene w={w} /><div className="veil" aria-hidden="true" /></>;
  return (
    <>
      <canvas
        key={build}
        ref={canvas}
        role="img"
        aria-label={T('3D map of the Arafat and Mina tent camps. Drag to turn, scroll to zoom, click a tent to open it.', 'خريطة ثلاثية الأبعاد لمخيمات عرفات ومنى. اسحب للتدوير، ومرّر للتكبير، وانقر على خيمة لفتحها.')}
      />
      <div className="veil" aria-hidden="true" />

      <div className="labs" dir="ltr">
        {REGIONS.map((r, i) => {
          const o = opacity(i);
          return (
            <button key={r.name[0]} type="button" className={`lab reg${o ? '' : ' off'}`} tabIndex={-1} aria-hidden="true" ref={(el) => { labels.current[i] = el; }} style={{ opacity: o }} onClick={() => onRegion(i)}>
              <span dir={inner}>{X(r.name)} <small>{pct(meanReadiness(r))}</small></span><i />
            </button>
          );
        })}
        {pinned.map((i) => {
          const { name, icon } = SHARED_INFO[SHARED[i].type];
          return (
            <button key={`pin-${i}`} type="button" className={`lab pin${calm ? '' : ' off'}`} tabIndex={-1} aria-hidden="true" ref={(el) => { if (el) pins.current.set(i, el); else pins.current.delete(i); }} style={color(colorOf(SHARED[i].type))} onClick={() => onArea(i)}>
              <b dir={inner}>{X(name)}</b><span><Icon d={icon} size={18} width={2} /></span><i />
            </button>
          );
        })}
        <button type="button" className={`lab lock${spot || shown >= 0 ? '' : ' off'}`} tabIndex={spot || shown >= 0 ? 0 : -1} aria-hidden={!spot && shown < 0} data-shared={shown} ref={lock} onClick={() => (shown >= 0 ? onKind(SHARED[shown].type) : onTent(act))}>
          {shown >= 0
            ? <span dir={inner} style={color(colorOf(SHARED[shown].type))}><b>{X(SHARED_INFO[SHARED[shown].type].name)}</b>{w.place(SHARED[shown])}</span>
            : spot && <span dir={inner}><b>{w.tent(act)}</b>{X(issues.get(act)!.title)}</span>}
        </button>
        <span className={`lab tip${hover === -1 || (spot && hover === act) || (shown >= 0 && hovered === shown) ? ' off' : ''}`} ref={tip} aria-hidden="true">
          {hover >= 0 && <span dir={inner}>{w.tent(hover)} <em style={color(STATE_COLORS[stateOf(hover, issues)])}>{X(STATE_NAMES[stateOf(hover, issues)])}</em></span>}
          {hovered >= 0 && <span dir={inner}>{X(SHARED_INFO[SHARED[hovered].type].name)}</span>}
        </span>
      </div>

      <PanLine label={T('Move the map left and right', 'تحريك الخريطة يمينًا ويسارًا')} thumb={across} onMove={(v) => scene.current?.pan(v, null)} />
      <PanLine upright label={T('Move the map forward and back', 'تحريك الخريطة للأمام والخلف')} thumb={ahead} onMove={(v) => scene.current?.pan(null, v)} />
    </>
  );
}
