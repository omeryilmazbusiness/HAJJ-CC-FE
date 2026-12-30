/** The surveyed map with one camp that is being drawn on it: its corners, its gate and its tents can be moved. */
import { useEffect, useMemo, useRef, type PointerEvent as Press } from 'react';
import { layer } from '../../dashboard/CampMap';
import { CAMPS, COUNTRIES, KINDS, MARKS, countryOf, type Words } from '../site/data';
import { cornersOf, onEdge, type Bad, type Fault, type Spot } from './check';
import { dist, edges, inside, middle, nearest, toGeo, written, type Pt } from './geo';

export interface Drawing { parts: Pt[][]; part: number; gate: Pt | null; spots: Spot[] }
type Grab = { kind: 'corner' | 'tent'; i: number } | { kind: 'gate' | 'map'; i?: undefined };
export interface PlaceMapProps {
  sector: number; /** The camp itself, when it is on the maps already: index into CAMPS, or -1. */ own?: number; /** Changes when others have changed the maps. */ version?: number; w: Words; d: Drawing; step: number; label: string; faults: Fault[]; bad: Map<number, Bad>;
  /** A click sets a corner, the gate or a tent. */ tool: 'move' | 'corner' | 'gate' | 'tent'; picked: number; hover: number;
  onPick: (i: number) => void; onMove: (d: Drawing) => void; /** Before the first change of a drag, for undo. */ onStart: () => void; onClick: (p: Pt) => void; onSplit: (i: number, p: Pt) => void;
  /** Changes when the map has to show the whole camp again. */ frame: number; /** What to show, when nothing is drawn yet. */ home: { x: number; z: number; s: number };
}
const INK = '#7DD3FC', WARN = '#FBBF24';

export function PlaceMap(props: PlaceMapProps) {
  const L = useMemo(() => layer(props.sector), [props.sector, props.version]), box = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), where = useRef<HTMLSpanElement>(null), bar = useRef<HTMLElement>(null), barText = useRef<HTMLElement>(null);
  const cam = useRef({ ...props.home }), size = useRef({ w: 1920, h: 1024 }), now = useRef(props), grab = useRef<{ g: Grab; from: Pt; px: Pt; off: Pt; moved: boolean } | null>(null), mouse = useRef<Pt | null>(null);
  now.current = props;
  const px = ([x, z]: Pt): Pt => [(x - cam.current.x) * cam.current.s + size.current.w / 2, (z - cam.current.z) * cam.current.s + size.current.h / 2];
  const ground = (e: { clientX: number; clientY: number }): Pt => { const r = cv.current!.getBoundingClientRect(), { w, h } = size.current, c = cam.current; return [((e.clientX - r.left) / r.width * w - w / 2) / c.s + c.x, ((e.clientY - r.top) / r.height * h - h / 2) / c.s + c.z]; };

  const draw = () => {
    const el = cv.current; if (!el) return;
    const { d, step, faults, bad, w: W, picked, hover, tool, label, own: self = -1 } = now.current, { w, h } = size.current, c = cam.current, g = el.getContext('2d')!, k = el.width / w, face = W.ar ? "'IBM Plex Sans Arabic',sans-serif" : 'Inter,sans-serif';
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#080C14'; g.fillRect(0, 0, el.width, el.height);
    g.setTransform(k * c.s, 0, 0, k * c.s, k * (w / 2 - c.x * c.s), k * (h / 2 - c.z * c.s));
    g.imageSmoothingEnabled = true; g.drawImage(L.back, L.bx, L.bz, L.bw, L.bh);
    g.fillStyle = 'rgba(148,176,208,.12)'; g.fill(L.near); g.fillStyle = 'rgba(148,176,208,.2)'; g.fill(L.blocks);
    g.lineCap = g.lineJoin = 'round';
    for (const pass of [0, 1]) L.roads.forEach((r) => { if (r.cls === 4) return; g.strokeStyle = pass ? ['#3A4A62', '#303F56', '#253246', '#202C3E'][r.cls] : 'rgba(6,10,18,.55)'; g.lineWidth = Math.max(r.w, [2.2, 1.6, 1, .7][r.cls] / c.s) + (pass ? 0 : 1.6 / c.s); g.stroke(r.path); });
    const hit = new Set(faults.map((f) => f.camp).filter(Boolean));
    L.parcels.forEach((p) => { if (p.camp >= 0 && p.camp === self) return; const own = p.camp >= 0, col = own ? COUNTRIES[countryOf(p.camp)].color : '#8A94A3', on = own && hit.has(CAMPS[p.camp].code); g.fillStyle = col; g.globalAlpha = .13; g.fill(p.path, 'evenodd'); g.globalAlpha = on ? 1 : .6; g.strokeStyle = on ? WARN : col; g.lineWidth = (on ? 2.4 : 1.3) / c.s; g.stroke(p.path); });
    if (c.s > .3) CAMPS.forEach((_, i) => { if (i === self) return; g.globalAlpha = .4; g.fillStyle = COUNTRIES[countryOf(i)].color; g.fill(L.tents[i]); });
    g.globalAlpha = 1; g.setTransform(k, 0, 0, k, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = W.ar ? 'rtl' : 'ltr';
    const say = (t: string, x: number, y: number, ink: string, font: string) => { g.font = `${font} ${face}`; g.lineWidth = 4; g.strokeStyle = 'rgba(7,11,19,.86)'; g.strokeText(t, x, y); g.fillStyle = ink; g.fillText(t, x, y); };
    if (c.s > .5) L.names.forEach((n) => { const t = n.label[W.ar ? 1 : 0]; if (!t || n.cls > 2) return; const [x, y] = px(n.text as Pt); g.font = `500 12px ${face}`; if (g.measureText(t).width + 16 > n.len * c.s) return; g.save(); g.translate(x, y); g.rotate(n.a); say(t, 0, 0, '#93A5BD', '500 12px'); g.restore(); });
    if (c.s > .55) { const seen = new Set<string>(); L.parcels.forEach((p) => { if (p.camp < 0 || p.camp === self) return; const [x, y] = px(p.mid as Pt), t = W.N(CAMPS[p.camp].code), key = t + Math.round(x / 90); if (seen.has(key)) return; seen.add(key); say(t, x, y, '#DCE6F2', '600 14px'); }); }

    MARKS.forEach((m) => { if (m.sector !== now.current.sector) return; const [x, y] = px([m.x, m.z]); g.beginPath(); g.arc(x, y, 5, 0, 7); g.fillStyle = '#CBD5E1'; g.fill(); say(W.X(m.name), x, y - 18, '#CBD5E1', '600 14px'); });

    // The camp that is being drawn
    const path = (r: Pt[]) => { g.beginPath(); r.forEach((q, i) => { const [x, y] = px(q); g[i ? 'lineTo' : 'moveTo'](x, y); }); };
    const wrong = faults.some((f) => f.kind !== 'few');
    d.parts.forEach((r, n) => {
      if (!r.length) return;
      path(r); if (r.length > 2) { g.closePath(); g.fillStyle = 'rgba(56,189,248,.13)'; g.fill(); }
      const on = n === d.part; g.strokeStyle = 'rgba(56,189,248,.25)'; g.lineWidth = 9; g.stroke(); g.strokeStyle = wrong && on ? WARN : INK; g.lineWidth = 2.4; g.stroke();
      const m = mouse.current; if (on && tool === 'corner' && m && step === 1) { g.setLineDash([7, 6]); g.lineWidth = 1.6; g.strokeStyle = INK; g.beginPath(); g.moveTo(...px(r[r.length - 1])); g.lineTo(...px(m)); if (r.length > 1) g.lineTo(...px(r[0])); g.stroke(); g.setLineDash([]); }
    });
    if (step === 2) [...d.spots].sort((a, b) => +(a.id === picked) - +(b.id === picked)).forEach((s) => {
      const q = cornersOf(s), on = s.id === picked, no = bad.has(s.id); path(q); g.closePath(); g.fillStyle = no ? WARN : on ? '#38BDF8' : KINDS[s.use ?? 'pilgrim'].color; g.fill(); g.strokeStyle = on ? '#fff' : '#0B1322'; g.lineWidth = on ? 2.4 : 1.2; g.stroke();
      if (Math.min(s.w, s.l) * c.s > 24) { g.font = `600 ${Math.min(15, s.w * c.s * .36)}px ${face}`; g.fillStyle = '#0B1322'; g.fillText(W.N(s.id), ...px([s.x, s.z])); }
    });
    d.parts.forEach((r, n) => {
      if (n !== d.part || step !== 1) return;
      const used: Pt[] = [], away = (p: Pt) => used.every((u) => Math.hypot(u[0] - p[0], u[1] - p[1]) > 36);
      const bads = new Set(faults.flatMap((f) => f.at));
      const mid = middle(r);
      if (r.length > 1) edges(r).forEach(([a, b], i) => { if (r.length === 2 && i) return; const [x0, y0] = px(a), [x1, y1] = px(b), long = Math.hypot(x1 - x0, y1 - y0); if (long < 74) return; const x = (x0 + x1) / 2, y = (y0 + y1) / 2, [cx, cy] = px(mid); let nx = -(y1 - y0) / long, ny = (x1 - x0) / long; if ((cx - x) * nx + (cy - y) * ny > 0) { nx = -nx; ny = -ny; } const m = dist(a, b); say(W.T(`${m.toFixed(1)} m`, `${W.N(m.toFixed(1))} م`), x + nx * 40, y + ny * 20, '#CFE9F8', '500 14px'); g.beginPath(); g.arc(x, y, 5, 0, 7); g.fillStyle = '#0B1322'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke(); });
      r.forEach((q, i) => { const [x, y] = px(q), hot = i === hover; if (!hot && !away([x, y]) && !bads.has(i)) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fillStyle = INK; g.fill(); return; } used.push([x, y]); g.beginPath(); g.arc(x, y, hot ? 17 : 14, 0, 7); g.fillStyle = bads.has(i) ? WARN : hot ? '#fff' : '#38BDF8'; g.fill(); g.font = `700 13px ${face}`; g.fillStyle = '#04131F'; g.fillText(W.N(i + 1), x, y + .5); });
    });
    faults.forEach((f) => { if (!f.spot || step !== 1) return; const [x, y] = px(f.spot); g.beginPath(); g.arc(x, y, 11, 0, 7); g.strokeStyle = WARN; g.lineWidth = 2.5; g.stroke(); });
    if (d.gate && step) { const r = d.parts.find((q) => q.length > 2), at = d.gate, e = r && onEdge(at, d.parts.filter((q) => q.length > 2).sort((a, b) => dist(onEdge(at, a).at, at) - dist(onEdge(at, b).at, at))[0]), [x, y] = px(at), a = e?.rot ?? 0; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#34D399'; g.fillRect(-Math.max(9, 3 * c.s), -4, Math.max(18, 6 * c.s), 8); g.restore(); if (r) { const [cx, cy] = px(middle(r)), l = Math.hypot(x - cx, y - cy) || 1; say(W.T('Gate', 'البوابة'), x + (x - cx) / l * 34, y + (y - cy) / l * 24, '#6EE7B7', '600 14px'); } }
    if (step === 0 && d.gate) { const [x, y] = px(d.gate); g.strokeStyle = 'rgba(56,189,248,.35)'; g.lineWidth = 12; g.beginPath(); g.arc(x, y, 15, 0, 7); g.stroke(); g.fillStyle = '#38BDF8'; g.fill(); if (label) say(label, x, y - 42, '#fff', '700 19px'); }
    const first = d.parts.find((q) => q.length > 2); if (first && step === 1 && label) { const [x, y] = px(middle(first)); say(label, x, y, '#fff', '700 19px'); }
    const m = [5, 10, 20, 50, 100, 200, 500, 1000].find((v) => v * c.s > 60) ?? 1000; if (bar.current) bar.current.style.width = `${m * c.s}px`; if (barText.current) barText.current.textContent = W.T(`${m} m`, `${W.N(m)} م`);
  };
  const drawn = useRef(draw); drawn.current = draw;
  useEffect(() => { drawn.current(); });
  useEffect(() => {
    const el = box.current!, ro = new ResizeObserver(() => { const c = cv.current!, w = el.clientWidth, h = el.clientHeight; if (!w) return; const k = Math.min(3, el.getBoundingClientRect().width / w * devicePixelRatio); size.current = { w, h }; c.width = Math.round(w * k); c.height = Math.round(h * k); drawn.current(); });
    ro.observe(el); void document.fonts?.ready.then(() => drawn.current());
    const again = () => { ro.unobserve(el); ro.observe(el); }; window.addEventListener('resize', again);
    const wheel = (e: WheelEvent) => { e.preventDefault(); const p = ground(e), c = cam.current, s = Math.max(.12, Math.min(14, c.s * Math.exp(-e.deltaY * .0016))); cam.current = { s, x: p[0] - (p[0] - c.x) * c.s / s, z: p[1] - (p[1] - c.z) * c.s / s }; drawn.current(); };
    const c = cv.current!; c.addEventListener('wheel', wheel, { passive: false });
    return () => { ro.disconnect(); window.removeEventListener('resize', again); c.removeEventListener('wheel', wheel); };
  }, []);
  // Shows the whole camp beside the panel.
  useEffect(() => {
    const all = props.d.parts.flat(), { w, h } = size.current, side = 640;
    const shift = (s: number) => (props.w.ar ? 1 : -1) * side / 2 / s;
    if (all.length < 2) { cam.current = { ...props.home, x: props.home.x + shift(props.home.s) }; drawn.current(); return; }
    const x0 = Math.min(...all.map((q) => q[0])), x1 = Math.max(...all.map((q) => q[0])), z0 = Math.min(...all.map((q) => q[1])), z1 = Math.max(...all.map((q) => q[1])), s = Math.min((w - side - 260) / (x1 - x0 || 1), (h - 260) / (z1 - z0 || 1), 9);
    cam.current = { s, x: (x0 + x1) / 2 + shift(s), z: (z0 + z1) / 2 }; drawn.current();
  }, [props.frame, props.sector, props.w.ar]);

  const under = (e: Press): Grab => {
    const { d, step } = now.current, p = ground(e), q = px(p), near = (a: Pt, r: number) => Math.hypot(px(a)[0] - q[0], px(a)[1] - q[1]) < r;
    if (step && d.gate && near(d.gate, 16)) return { kind: 'gate' };
    if (step === 1) { const i = d.parts[d.part].findIndex((a) => near(a, 18)); if (i >= 0) return { kind: 'corner', i }; }
    if (step === 2) { const s = [...d.spots].reverse().find((t) => inside(p, cornersOf(t))); if (s) return { kind: 'tent', i: s.id }; }
    return { kind: 'map' };
  };
  const down = (e: Press<HTMLCanvasElement>) => {
    if (e.button) return; const g = under(e), p = ground(e), d = now.current.d; e.currentTarget.setPointerCapture(e.pointerId);
    const at: Pt = g.kind === 'corner' ? d.parts[d.part][g.i] : g.kind === 'gate' ? d.gate! : g.kind === 'tent' ? (() => { const s = d.spots.find((t) => t.id === g.i)!; return [s.x, s.z] as Pt; })() : p;
    grab.current = { g, from: p, px: [e.clientX, e.clientY], off: [at[0] - p[0], at[1] - p[1]], moved: false };
    if (g.kind === 'corner' || g.kind === 'tent') props.onPick(g.i);
  };
  const move = (e: Press<HTMLCanvasElement>) => {
    const p = ground(e), h = grab.current, d = now.current.d; mouse.current = p;
    if (where.current) where.current.textContent = written(toGeo(props.sector, p)).join(', ');
    if (!h) { const u = under(e); cv.current!.style.cursor = u.kind !== 'map' ? 'move' : now.current.tool === 'move' ? 'grab' : 'crosshair'; if (now.current.tool === 'corner') drawn.current(); return; }
    if (!h.moved && Math.hypot(e.clientX - h.px[0], e.clientY - h.px[1]) < 4) return;
    if (!h.moved) { h.moved = true; if (h.g.kind !== 'map') props.onStart(); }
    const to: Pt = [p[0] + h.off[0], p[1] + h.off[1]], g = h.g;
    if (g.kind === 'map') { cam.current.x += h.from[0] - p[0]; cam.current.z += h.from[1] - p[1]; drawn.current(); }
    else if (g.kind === 'corner') props.onMove({ ...d, parts: d.parts.map((r, n) => (n === d.part ? r.map((q, i) => (i === g.i ? to : q)) : r)) });
    else if (g.kind === 'gate') { const all = d.parts.filter((r) => r.length > 2).map((r) => onEdge(to, r).at).sort((a, b) => dist(a, to) - dist(b, to)); if (all[0]) props.onMove({ ...d, gate: all[0] }); }
    else props.onMove({ ...d, spots: d.spots.map((s) => (s.id === g.i ? { ...s, x: to[0], z: to[1], set: true } : s)) });
  };
  const up = (e: Press<HTMLCanvasElement>) => {
    const h = grab.current; grab.current = null; if (!h || h.moved || h.g.kind !== 'map') return;
    const { d, step, tool } = now.current, p = ground(e), r = d.parts[d.part];
    if (step === 1 && tool !== 'gate' && r.length > 2) { const i = edges(r).findIndex(([a, b]) => { const m: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; return dist(px(m), px(p)) < 12; }); if (i >= 0) { props.onSplit(i, nearest(p, r[i], r[(i + 1) % r.length]).at); return; } }
    if (tool === 'move') { if (step === 2) props.onPick(-1); return; }
    props.onClick(p);
  };
  const zoom = (f: number) => { const c = cam.current; const s = Math.max(.12, Math.min(14, c.s * f)), o = (props.w.ar ? 1 : -1) * 320; cam.current = { ...c, s, x: c.x - o / c.s + o / s }; drawn.current(); };

  return (
    <div className="pl-map" ref={box}>
      <canvas ref={cv} aria-label={props.w.T('Map', 'الخريطة')} role="img" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { grab.current = null; }} onPointerLeave={() => { mouse.current = null; if (where.current) where.current.textContent = ''; drawn.current(); }} />
      <div className="pl-read" dir="ltr"><span ref={where} /><i ref={bar} /><b ref={barText} /></div>
      <div className="pl-zoom"><button type="button" aria-label={props.w.T('Closer', 'تقريب')} onClick={() => zoom(1.5)}>+</button><button type="button" aria-label={props.w.T('Farther', 'إبعاد')} onClick={() => zoom(1 / 1.5)}>−</button></div>
      <small className="pl-src" dir="ltr">© OpenStreetMap · Overture · Heights: SRTM</small>
    </div>
  );
}
