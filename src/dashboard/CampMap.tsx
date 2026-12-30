/**
 * Camp boundaries on the real map: the parcels, their tents, the roads and the neighbours at their surveyed place
 * (screens/site data). North is up. The view goes from one group of camps to the next and stops under the pointer.
 */
import { still as calmed } from '../shell/settings/store';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Sector } from '../dc/types';
import { useIssues } from '../screens/qms/issues';
import { CAMPS, COUNTRIES, MARKS, PARCELS, TENTS, areaOf, areaWorld, blocksOf, campsIn, countIssues, countryOf, nearOf, onTents, openIssues, planned, shorts, words } from '../screens/site/data';
import { land } from '../screens/site/land';
import { SiteWait } from '../screens/site/SiteWait';
import { useSite } from '../screens/site/live';
import './campMap.css';

type Pt = readonly [number, number];
interface Box { x0: number; z0: number; x1: number; z1: number }
interface Stop extends Box { /** -1 is the whole sector. */ country: number; camps: number[] }
interface Cam { x: number; z: number; s: number }
interface Road { cls: number; w: number; path: Path2D }
interface Name { text: Pt; label: readonly [string, string]; a: number; cls: number; len: number }
export interface Layer { sector: number; back: HTMLCanvasElement; bx: number; bz: number; bw: number; bh: number; roads: Road[]; near: Path2D; blocks: Path2D; names: Name[]; parcels: { camp: number; path: Path2D; mid: Pt; box: Box }[]; tents: Path2D[]; box: Box; stops: Stop[] }

const STAY = 6500, FLY = 1500, LINK = 420, RED = '#FB5C6C';
const boxOf = (p: readonly Pt[]): Box => ({ x0: Math.min(...p.map((q) => q[0])), x1: Math.max(...p.map((q) => q[0])), z0: Math.min(...p.map((q) => q[1])), z1: Math.max(...p.map((q) => q[1])) });
const join = (b: Box[]): Box => ({ x0: Math.min(...b.map((q) => q.x0)), x1: Math.max(...b.map((q) => q.x1)), z0: Math.min(...b.map((q) => q.z0)), z1: Math.max(...b.map((q) => q.z1)) });
const centre = (b: Box): Pt => [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2];
const rect = (p: Path2D, x: number, z: number, w: number, l: number, r: number) => {
  const c = Math.cos(r), s = Math.sin(r), q = (a: number, b: number): [number, number] => [x + a * w / 2 * c - b * l / 2 * s, z + a * w / 2 * s + b * l / 2 * c];
  p.moveTo(...q(-1, -1)); p.lineTo(...q(1, -1)); p.lineTo(...q(1, 1)); p.lineTo(...q(-1, 1)); p.closePath();
};

/** The ground as a shaded relief, light from the north-west. */
function relief(sector: number) {
  const { nx, nz, s, h } = land(sector).grid, cv = document.createElement('canvas');
  cv.width = nx; cv.height = nz;
  const g = cv.getContext('2d')!, im = g.createImageData(nx, nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const at = (a: number, b: number) => h[Math.max(0, Math.min(nz - 1, b)) * nx + Math.max(0, Math.min(nx - 1, a))];
    const dx = (at(i + 1, j) - at(i - 1, j)) / (2 * s), dz = (at(i, j + 1) - at(i, j - 1)) / (2 * s), lit = (dx * .62 + dz * .62 + .48) / Math.hypot(dx, dz, 1), steep = Math.min(1, Math.hypot(dx, dz) * 2.2);
    const v = Math.max(0, .5 + (lit - .48) * 1.5), k = (j * nx + i) * 4;
    im.data[k] = 13 + 44 * v * steep; im.data[k + 1] = 20 + 52 * v * steep; im.data[k + 2] = 34 + 64 * v * steep; 
    // The survey ends here; the relief runs out before it does.
    im.data[k + 3] = 255 * Math.min(1, Math.min(i, j, nx - 1 - i, nz - 1 - j) / 22);
  }
  g.putImageData(im, 0, 0);
  return cv;
}

/** Camps of one country that stand together make one stop. */
function stopsOf(parcels: Layer['parcels'], whole: Box): Stop[] {
  const out: Stop[] = [{ ...whole, country: -1, camps: [] }];
  COUNTRIES.forEach((c, country) => {
    let left = parcels.filter((p) => c.camps.includes(p.camp));
    while (left.length) {
      const group = [left[0]]; left = left.slice(1);
      for (let i = 0; i < group.length; i++) { const near = left.filter((p) => Math.hypot(p.mid[0] - group[i].mid[0], p.mid[1] - group[i].mid[1]) < LINK); group.push(...near); left = left.filter((p) => !near.includes(p)); }
      out.push({ ...join(group.map((p) => p.box)), country, camps: [...new Set(group.map((p) => p.camp))] });
    }
  });
  return out;
}

const made: (Layer | undefined)[] = [];
onTents(() => { made.length = 0; });
export function layer(sector: number): Layer {
  if (made[sector]) return made[sector]!;
  const w = areaWorld(sector), g = land(sector).grid, near = new Path2D(), blocks = new Path2D();
  const roads = [...w.roads].sort((a, b) => b[0] - a[0]).map(([cls, wd, b64]) => { const p = shorts(b64), path = new Path2D(); for (let i = 0; i < p.length; i += 3) path[i ? 'lineTo' : 'moveTo'](p[i] / 10, p[i + 1] / 10); return { cls, w: wd, path }; });
  const nb = nearOf(sector);
  for (let i = 0; i < nb.length; i += 6) rect(near, nb[i] / 10, nb[i + 1] / 10, nb[i + 2] / 10, nb[i + 3] / 10, nb[i + 4] / 1000);
  blocksOf(sector).forEach((b) => { for (let i = 1; i < b.length; i += 2) blocks[i > 1 ? 'lineTo' : 'moveTo'](b[i] / 10, b[i + 1] / 10); blocks.closePath(); });
  const parcels = PARCELS.filter((p) => p.sector === sector).map((p) => {
    const path = new Path2D(); [p.ring, ...p.holes].forEach((r) => { r.forEach((q, i) => path[i ? 'lineTo' : 'moveTo'](q[0], q[1])); path.closePath(); });
    const box = boxOf(p.ring); return { camp: p.camp, path, box, mid: centre(box) };
  });
  const tents = CAMPS.map(() => new Path2D()), box = join(parcels.map((p) => p.box));
  TENTS.forEach((t) => { if (t.sector === sector && t.camp >= 0 && !t.loose) rect(tents[t.camp], t.x, t.z, t.w - .7, t.l - .7, t.rot); });
  const names = w.names.map(([ar, en, x, z, a, cls, len]): Name => { let t = a; while (t > 90) t -= 180; while (t < -90) t += 180; return { text: [x, z], label: [en?.replace(/^Street ?- ?/, 'Street ') ?? (/[\u0600-\u06ff]/.test(ar) ? '' : ar), ar], a: t * Math.PI / 180, cls, len }; });
  return (made[sector] = { sector, back: relief(sector), bx: g.x, bz: g.z, bw: (g.nx - 1) * g.s, bh: (g.nz - 1) * g.s, roads, near, blocks, names, parcels, tents, box, stops: stopsOf(parcels, box) });
}

const ease = (t: number) => (t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
/** Fits the box into the part of the picture that the figures leave free. */
const fit = (b: Box, w: number, h: number, country: number, ar: boolean): Cam => {
  const [x, z] = centre(b), [near, far, t, m] = country < 0 ? [60, 200, 34, 44] : [130, 190, 40, 50], [l, r] = ar ? [far, near] : [near, far];
  const s = Math.min((w - l - r) / (b.x1 - b.x0), (h - t - m) / (b.z1 - b.z0), 1.5);
  return { x: x - (l - r) / 2 / s, z: z - (t - m) / 2 / s, s };
};
const ARROW = { prev: 'M14.5 6.5L9 12l5.5 5.5', next: 'M9.5 6.5L15 12l-5.5 5.5' };

export interface CampMapProps { sector: Sector; lang: 'en' | 'ar'; /** Country picked elsewhere on the screen; `n` changes with every pick. */ pick?: { country: number; n: number }; start?: number; still?: boolean }

/** The camps with the tents that the backend holds. */
export default function CampMap(props: CampMapProps) {
  const site = useSite();
  return site.state === 'ready' ? <Drawn key={site.version} {...props} /> : <SiteWait site={site} lang={props.lang} />;
}

function Drawn({ sector, lang, pick, start = 0, still }: CampMapProps) {
  const si = sector === 'Mina' ? 1 : 0, L = useMemo(() => layer(si), [si]), W = useMemo(() => words(lang), [lang]);
  const all = useIssues(), issues = useMemo(() => openIssues(all), [all]), hot = useMemo(() => [...issues.keys()].filter((i) => TENTS[i].sector === si && !TENTS[i].loose), [issues, si]);
  const box = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), pins = useRef<HTMLDivElement>(null), eye = useRef<SVGRectElement>(null);
  const cam = useRef<Cam | null>(null), size = useRef({ w: 0, h: 0 }), busy = useRef(false);
  const [step, setStep] = useState({ si, i: start }), [over, setOver] = useState(-1);
  const i = step.si === si ? step.i % L.stops.length : 0, stop = L.stops[i];
  const go = (n: number) => setStep({ si, i: (n + L.stops.length) % L.stops.length });
  const calm = useMemo(() => still || calmed(), [still]);

  const look = useRef({ L, W, stop, over, hot }); look.current = { L, W, stop, over, hot };
  const draw = useRef(() => {});
  draw.current = () => {
    const c = cam.current, el = cv.current, { w, h } = size.current; if (!c || !el || !w) return;
    const { L, W, stop, over, hot } = look.current, g = el.getContext('2d')!, k = el.width / w, whole = stop.country < 0;
    const set = () => g.setTransform(k * c.s, 0, 0, k * c.s, k * (w / 2 - c.x * c.s), k * (h / 2 - c.z * c.s));
    const at = (p: Pt): Pt => [(p[0] - c.x) * c.s + w / 2, (p[1] - c.z) * c.s + h / 2];
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, el.width, el.height);
    set(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(L.back, L.bx, L.bz, L.bw, L.bh);
    // Neighbours stay quiet; they only show where our camps are.
    g.fillStyle = 'rgba(148,176,208,.13)'; g.fill(L.near); g.fillStyle = 'rgba(148,176,208,.2)'; g.fill(L.blocks);
    g.lineCap = g.lineJoin = 'round';
    for (const pass of [0, 1]) L.roads.forEach((r) => {
      const thin = Math.max(r.w, [2.2, 1.6, 1, .7, .8][r.cls] / c.s);
      if (r.cls === 4) { if (!pass) return; g.setLineDash([9 / c.s, 5 / c.s]); g.strokeStyle = 'rgba(125,211,252,.42)'; g.lineWidth = 1.4 / c.s; g.stroke(r.path); g.setLineDash([]); return; }
      g.strokeStyle = pass ? ['#3A4A62', '#303F56', '#253246', '#202C3E'][r.cls] : 'rgba(6,10,18,.55)'; g.lineWidth = thin + (pass ? 0 : 1.6 / c.s); g.stroke(r.path);
    });
    L.parcels.forEach((p) => {
      const own = p.camp >= 0, on = own && (whole || stop.camps.includes(p.camp)), hit = own && p.camp === over, col = own ? COUNTRIES[countryOf(p.camp)].color : '#8A94A3';
      g.fillStyle = col; g.globalAlpha = hit ? .34 : on ? whole ? .5 : .15 : .1; g.fill(p.path, 'evenodd');
      if (on && !whole) { g.globalAlpha = .16; g.strokeStyle = col; g.lineWidth = 7 / c.s; g.stroke(p.path); }
      g.globalAlpha = on ? 1 : .45; g.strokeStyle = col; g.lineWidth = (hit ? 2.4 : on ? 1.6 : 1) / c.s; g.stroke(p.path);
    });
    if (c.s > .22) L.parcels.forEach((p, n) => { if (p.camp < 0 || L.parcels.findIndex((q) => q.camp === p.camp) !== n) return; g.globalAlpha = whole || stop.camps.includes(p.camp) ? .72 : .25; g.fillStyle = COUNTRIES[countryOf(p.camp)].color; g.fill(L.tents[p.camp]); });
    g.globalAlpha = 1; g.setTransform(k, 0, 0, k, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = W.ar ? 'rtl' : 'ltr';
    const face = W.ar ? "'Noto Sans Arabic',Inter,sans-serif" : 'Inter,sans-serif', used: Box[] = [];
    const free = (b: Box) => { if (used.some((u) => b.x0 < u.x1 && b.x1 > u.x0 && b.z0 < u.z1 && b.z1 > u.z0)) return false; used.push(b); return true; };
    const say = (t: string, x: number, y: number, ink: string) => { g.lineWidth = 3.5; g.strokeStyle = 'rgba(7,11,19,.82)'; g.strokeText(t, x, y); g.fillStyle = ink; g.fillText(t, x, y); };
    // The figures over the map keep their corners free of labels.
    used.push({ x0: 0, z0: 0, x1: W.ar ? 200 : 280, z1: W.ar ? 118 : 40 }, { x0: w - (W.ar ? 280 : 200), z0: 0, x1: w, z1: W.ar ? 40 : 118 }, W.ar ? { x0: w - 140, z0: h - 180, x1: w, z1: h } : { x0: 0, z0: h - 180, x1: 140, z1: h }, W.ar ? { x0: 0, z0: h - 44, x1: 190, z1: h } : { x0: w - 190, z0: h - 44, x1: w, z1: h }, { x0: w / 2 - 130, z0: h - 38, x1: w / 2 + 130, z1: h });
    hot.forEach((i) => { const [x, y] = at([TENTS[i].x, TENTS[i].z]); used.push({ x0: x - 5, z0: y - 5, x1: x + 5, z1: y + 5 }); });
    // Regions that wait for their first camp.
    if (whole) MARKS.forEach((m) => { if (m.sector !== look.current.L.sector) return; const [x, y] = at([m.x, m.z]), t = W.X(m.name); g.beginPath(); g.arc(x, y, 4, 0, 7); g.fillStyle = '#CBD5E1'; g.fill(); g.font = `600 13px ${face}`; const tw = g.measureText(t).width; if (free({ x0: x - tw / 2 - 3, x1: x + tw / 2 + 3, z0: y - 26, z1: y + 5 })) say(t, x, y - 16, '#CBD5E1'); });
    if (whole) COUNTRIES.forEach((q, n) => L.stops.forEach((s) => { if (s.country !== n) return; const [x, y] = at(centre(s)), r = (s.x1 - s.x0) / 2 * c.s + 8, t = W.X(q.name).split(/[,،]/)[0]; g.font = `600 13px ${face}`; const tw = g.measureText(t).width; const v = (s.z1 - s.z0) / 2 * c.s + 12; for (const [m, n] of [[x + r + tw / 2, y], [x - r - tw / 2, y], [x, y + v], [x, y - v], [x + r + tw / 2, y + v], [x - r - tw / 2, y + v]]) { if (m - tw / 2 < 34 || m + tw / 2 > w - 34 || !free({ x0: m - tw / 2 - 3, x1: m + tw / 2 + 3, z0: n - 9, z1: n + 9 })) continue; say(t, m, n, q.color); break; } }));
    else {
      const done = new Set<string>();
      L.parcels.forEach((p) => { if (!stop.camps.includes(p.camp)) return; const t = W.N(CAMPS[p.camp].code), [x, y] = at(p.mid), key = t + Math.round(x / 90) + Math.round(y / 60); if (done.has(key)) return; done.add(key); g.font = `700 ${p.camp === over ? 15 : 13}px ${face}`; const tw = g.measureText(t).width; for (const o of [0, -14, 14]) if (free({ x0: x - tw / 2 - 2, x1: x + tw / 2 + 2, z0: y + o - 8, z1: y + o + 8 })) { say(t, x, y + o, '#F8FAFC'); break; } });
    }
    g.font = `500 11px ${face}`;
    [...L.names].sort((a, b) => a.cls - b.cls || b.len - a.len).forEach((n) => {
      const t = n.label[W.ar ? 1 : 0]; if (!t || n.cls > (whole ? 0 : 2)) return;
      const [x, y] = at(n.text), tw = g.measureText(t).width; if (tw + 16 > n.len * c.s || x < 20 || y < 16 || x > w - 20 || y > h - 16) return;
      const bw = Math.abs(Math.cos(n.a)) * tw / 2 + 9, bh = Math.abs(Math.sin(n.a)) * tw / 2 + 9; if (!free({ x0: x - bw, x1: x + bw, z0: y - bh, z1: y + bh })) return;
      g.save(); g.translate(x, y); g.rotate(n.a); say(t, 0, 0, '#93A5BD'); g.restore();
    });
    [...(pins.current?.children ?? [])].forEach((e, n) => { const t = TENTS[hot[n]]; if (!t) return; const [x, y] = at([t.x, t.z]); (e as HTMLElement).style.transform = `translate(${x}px,${y}px)`; });
    const v = eye.current; if (v) { v.setAttribute('x', String(c.x - w / 2 / c.s)); v.setAttribute('y', String(c.z - h / 2 / c.s)); v.setAttribute('width', String(w / c.s)); v.setAttribute('height', String(h / c.s)); }
  };

  useEffect(() => {
    const el = box.current!, ro = new ResizeObserver(() => {
      // The stage is scaled as a whole: draw at the pixels that reach the screen.
      const c = cv.current, w = el.clientWidth, h = el.clientHeight; if (!c || !w || !h) return; // hidden while the screens change
      const k = Math.min(3, el.getBoundingClientRect().width / w * devicePixelRatio);
      size.current = { w, h }; c.width = Math.round(w * k); c.height = Math.round(h * k);
      const s = look.current.stop; cam.current = fit(s, w, h, s.country, look.current.W.ar); draw.current();
    });
    ro.observe(el);
    const onSize = () => { ro.unobserve(el); ro.observe(el); };
    window.addEventListener('resize', onSize); void document.fonts?.ready.then(() => draw.current());
    return () => { ro.disconnect(); window.removeEventListener('resize', onSize); };
  }, []);

  // Flies to the stop: up a little on the way, so that the distance can be read.
  const last = useRef(si);
  useEffect(() => {
    const { w, h } = size.current; if (!w || !cam.current) return;
    const to = fit(stop, w, h, stop.country, W.ar), from = cam.current, jump = calm || last.current !== si; last.current = si;
    if (jump) { cam.current = to; draw.current(); return; }
    const far = Math.hypot(to.x - from.x, to.z - from.z) * Math.min(from.s, to.s) / w, dip = Math.min(.55, far * .16), t0 = performance.now(); let raf = 0; busy.current = true;
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / FLY), e = ease(t), s = Math.exp(Math.log(from.s) + (Math.log(to.s) - Math.log(from.s)) * e) * (1 - dip * Math.sin(Math.PI * e));
      cam.current = { x: from.x + (to.x - from.x) * e, z: from.z + (to.z - from.z) * e, s }; draw.current();
      if (t < 1) raf = requestAnimationFrame(tick); else busy.current = false;
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); busy.current = false; };
  }, [stop, si, calm, W.ar]);
  useEffect(() => { if (!busy.current) draw.current(); }, [over, lang, hot]);

  const [held, hold] = useState(false);
  useEffect(() => {
    if (calm || held) return;
    const id = window.setInterval(() => { if (!document.hidden) go(i + 1); }, STAY);
    return () => window.clearInterval(id);
  });
  useEffect(() => { if (!pick) return; const n = L.stops.findIndex((s) => s.country === pick.country); if (n > 0) go(n); }, [pick]);

  const under = (e: React.MouseEvent) => {
    const c = cam.current!, r = cv.current!.getBoundingClientRect(), { w, h } = size.current, x = ((e.clientX - r.left) / r.width * w - w / 2) / c.s + c.x, z = ((e.clientY - r.top) / r.height * h - h / 2) / c.s + c.z, g = cv.current!.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    return L.parcels.find((p) => p.camp >= 0 && g.isPointInPath(p.path, x, z, 'evenodd'))?.camp ?? -1;
  };
  const camps = over >= 0 ? [over] : stop.country < 0 ? campsIn(si) : stop.camps, one = camps.length === 1, area = (n: number) => areaOf(n, si);
  const tents = camps.reduce((a, n) => a + area(n).tents_total, 0), people = camps.reduce((a, n) => a + planned(n, si).pilgrims, 0), open = countIssues(issues, hot.filter((t) => camps.includes(TENTS[t].camp)));
  const land_ = one ? countryOf(camps[0]) : stop.country, col = land_ < 0 ? '#38BDF8' : COUNTRIES[land_].color, name = land_ < 0 ? W.T(si ? 'Mina' : 'Arafat', si ? 'منى' : 'عرفات') : W.X(COUNTRIES[land_].name), n = camps.length;
  const count = one ? W.camp(camps[0]) : W.T(`${n} camps`, `${W.N(n)} ${n > 10 ? 'مخيمًا' : 'مخيمات'}`), b = L.box, pad = 160, side = si ? 160 : 700;

  return (
    <div className="cmap" ref={box} onMouseEnter={() => hold(true)} onMouseLeave={() => { hold(false); setOver(-1); }} style={{ '--c': col } as React.CSSProperties}>
      <canvas ref={cv} role="img" aria-label={`${name}, ${count}`} onMouseMove={(e) => { if (!busy.current) { const c = under(e); if (c !== over) setOver(c); } }} onClick={(e) => { const c = under(e); if (c >= 0) go(L.stops.findIndex((s) => s.camps.includes(c))); }} />
      <div className="cmap-pins" ref={pins} aria-hidden="true">{hot.map((t) => <i key={t} style={{ color: RED }} />)}</div>
      <p className="cmap-who"><i /><b>{name}</b><span>{count}</span></p>
      <dl className="cmap-num" role="status">
        <div><dt>{W.T('Tents', 'الخيام')}</dt><dd>{W.n(tents)}</dd></div>
        <div><dt>{W.T('Pilgrims', 'الحجاج')}</dt><dd>{W.n(people)}</dd></div>
        <div className={open ? 'hot' : ''}><dt>{W.T('Active issues', 'مشكلات نشطة')}</dt><dd>{W.n(open)}</dd></div>
      </dl>
      {stop.country >= 0 && (
        <svg className={`cmap-loc${si ? ' wide' : ''}`} viewBox={`${b.x0 - side} ${b.z0 - pad} ${b.x1 - b.x0 + 2 * side} ${b.z1 - b.z0 + 2 * pad}`} role="img" aria-label={W.T('Where this is in the sector', 'الموقع داخل القطاع')} onClick={() => go(0)}>
          {L.parcels.map((p, k) => { const r = PARCELS.filter((q) => q.sector === si)[k].ring; return <path key={k} d={`M${r.map((q) => q.join(' ')).join('L')}Z`} fill={p.camp < 0 ? '#8A94A3' : COUNTRIES[countryOf(p.camp)].color} opacity={stop.camps.includes(p.camp) ? 1 : .55} />; })}
          <rect ref={eye} fill="rgba(226,240,252,.07)" stroke="#E2F0FC" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
        </svg>
      )}
      <div className="cmap-ctl">
        <button type="button" aria-label={W.T('Previous camps', 'المخيمات السابقة')} onClick={() => go(i - 1)}><svg className="mir" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d={ARROW.prev} /></svg></button>
        <span>{L.stops.map((s, k) => <button key={k} type="button" aria-label={s.country < 0 ? W.T('Whole sector', 'القطاع كاملًا') : W.X(COUNTRIES[s.country].name)} aria-current={k === i} style={k === i ? { background: s.country < 0 ? '#38BDF8' : COUNTRIES[s.country].color } : undefined} onClick={() => go(k)} />)}</span>
        <button type="button" aria-label={W.T('Next camps', 'المخيمات التالية')} onClick={() => go(i + 1)}><svg className="mir" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d={ARROW.next} /></svg></button>
      </div>
      <Scale s={fit(stop, size.current.w || 830, size.current.h || 400, stop.country, W.ar).s} W={W} />
      <small className="cmap-src" dir="ltr">© OpenStreetMap · Overture</small>
    </div>
  );
}

/** North, and a length that can be read. */
function Scale({ s, W }: { s: number; W: ReturnType<typeof words> }) {
  const m = [50, 100, 200, 500, 1000].find((v) => v * s > 44) ?? 1000;
  return <span className="cmap-scale" dir="ltr"><svg width="14" height="18" viewBox="0 0 14 18" aria-hidden="true"><path d="M7 1l5 15-5-3.4L2 16z" /></svg><i style={{ width: m * s }} />{m < 1000 ? W.T(`${m} m`, `${W.N(m)} م`) : W.T('1 km', '١ كم')}</span>;
}
