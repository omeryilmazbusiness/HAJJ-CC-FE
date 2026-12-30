/**
 * The tent types of the catalogue as solid models, in metres. Plan positions and sizes come from the catalogue; heights of
 * furniture, and the places of things the catalogue only counts (lights, sockets, bins, safety), are design choices.
 */
import { THINGS, lineOf, type Item, type Tent, type Template } from './data';
import { MAT, Mesh, type P3 } from './mesh';

export const PART = Object.fromEntries(Object.keys(THINGS).map((k, i) => [k, i])) as Record<string, number>;
/** Height of the ridge or peak. For Arafat it is in the catalogue; its drawings show the Mina roof 1.6 m above the wall. */
export const topOf = (t: Pick<Template, 'ridge_h' | 'wall_h'>) => t.ridge_h ?? t.wall_h + 1.6;
const DOOR_H = 2.1;
export interface Door { side: 'n' | 's' | 'w' | 'e'; from: number; to: number }

/** Doors of a plan: which wall they are in, and from where to where along it. */
export const doorsOf = (t: Template): Door[] => t.items.filter((i) => i[0] === 'door').map(([, x, y, w, l]) => (w > l
  ? { side: y < t.l / 2 ? 'n' : 's', from: x, to: x + w } : { side: x < t.w / 2 ? 'w' : 'e', from: y, to: y + l }) as Door);

/** Height of the roof at a place of the plan, measured from the middle. */
export const roofAt = (w: number, l: number, wall: number, top: number, peak: boolean) => (x: number, z: number) => {
  if (!peak) return top - (top - wall) * Math.abs(z) / (l / 2);
  const a = Math.abs(x) / (w / 2), b = Math.abs(z) / (l / 2), r = Math.min(1, (a ** 6 + b ** 6) ** (1 / 6));
  return wall + (top - wall) * (.62 * (1 - r) + .38 * (1 - r) ** 2.4);
};

function shell(m: Mesh, t: Template, fine: boolean) {
  const W = t.w / 2, L = t.l / 2, H = t.wall_h, top = topOf(t), peak = !t.ridge_h, roof = roofAt(t.w, t.l, H, top, peak), part = PART.shell, doors = doorsOf(t);
  // Walls with their door openings.
  m.use(t.kind === 'wc' ? MAT.panel : MAT.wall, part);
  const sides = { s: { n: t.w, p: (u: number, y: number): P3 => [u - W, y, L] }, n: { n: t.w, p: (u: number, y: number): P3 => [u - W, y, -L] }, w: { n: t.l, p: (u: number, y: number): P3 => [-W, y, u - L] }, e: { n: t.l, p: (u: number, y: number): P3 => [W, y, u - L] } };
  const normal: Record<string, P3> = { s: [0, 0, 1], n: [0, 0, -1], w: [-1, 0, 0], e: [1, 0, 0] };
  for (const k of ['s', 'n', 'w', 'e'] as const) {
    const { n, p } = sides[k], N = normal[k];
    const q = (a: number, b: number, y0: number, y1: number) => { if (b - a > .01) (k === 's' || k === 'w' ? m.quad(p(a, y0), p(b, y0), p(b, y1), p(a, y1), N) : m.quad(p(b, y0), p(a, y0), p(a, y1), p(b, y1), N)); };
    let at = 0;
    for (const d of doors.filter((x) => x.side === k).sort((a, b) => a.from - b.from)) {
      q(at, d.from, 0, H); q(d.from, d.to, DOOR_H, H); at = d.to;
      if (!fine) { m.use(MAT.opening); q(d.from, d.to, 0, DOOR_H); m.use(t.kind === 'wc' ? MAT.panel : MAT.wall); }
    }
    q(at, n, 0, H);
    if (!peak && (k === 'w' || k === 'e')) { const x = k === 'w' ? -W : W; const a: P3 = [x, H, -L], b: P3 = [x, H, L], c: P3 = [x, top, 0]; k === 'e' ? m.tri(b, a, c, N) : m.tri(a, b, c, N); }
  }
  m.use(MAT.roof);
  const f = (u: number, v: number): P3 => { const x = (u - .5) * t.w, z = (.5 - v) * t.l; return [x, roof(x, z), z]; };
  if (peak) m.grid(f, fine ? 28 : 8, fine ? 28 : 8);
  else { m.quad([-W, H, L], [W, H, L], [W, top, 0], [-W, top, 0]); m.quad([W, H, -L], [-W, H, -L], [-W, top, 0], [W, top, 0]); }
  // The band under the eaves carries the colour of the kind.
  m.use(MAT.trim);
  const b = .22, o = .03;
  m.quad([-W - o, H - b, L + o], [W + o, H - b, L + o], [W + o, H, L + o], [-W - o, H, L + o], [0, 0, 1]); m.quad([W + o, H - b, -L - o], [-W - o, H - b, -L - o], [-W - o, H, -L - o], [W + o, H, -L - o], [0, 0, -1]);
  m.quad([W + o, H - b, L + o], [W + o, H - b, -L - o], [W + o, H, -L - o], [W + o, H, L + o], [1, 0, 0]); m.quad([-W - o, H - b, -L - o], [-W - o, H - b, L + o], [-W - o, H, L + o], [-W - o, H, -L - o], [-1, 0, 0]);
  if (peak) { m.use(MAT.metal); m.tube([0, top - .12, 0], [0, top + .28, 0], .14, 8); m.disc([0, top + .28, 0], .22, 8); }
}

/** The tent as it stands on the map: its outside only. */
export function mapTent(t: Template): Float32Array {
  const m = new Mesh();
  m.use(MAT.concrete).box(-t.w / 2, -1.6, -t.l / 2, t.w, 1.6, t.l);
  shell(m, t, false);
  const top = topOf(t), H = t.wall_h, peak = !t.ridge_h;
  if (!peak) { m.use(MAT.metal); m.tube([-t.w / 2, top + .02, 0], [t.w / 2, top + .02, 0], .07, 5); for (let x = -t.w / 2; x <= t.w / 2; x += 5) for (const s of [-1, 1]) m.tube([x, H + .03, s * t.l / 2], [x, top + .03, 0], .045, 4); }
  if (t.kind === 'kitchen') { m.use(MAT.steel); for (const x of [-t.w * .3, 0, t.w * .3]) { m.tube([x, H + .4, -t.l * .36], [x, H + 1.9, -t.l * .36], .16, 8); m.disc([x, H + 2, -t.l * .36], .3, 8); } }
  if (t.kind === 'wc') { m.use(MAT.dark); for (const s of [-1, 1]) for (let x = -t.w / 2 + .6; x < t.w / 2 - 1; x += 1.6) m.box(x, H - .75, s > 0 ? t.l / 2 : -t.l / 2 - .03, 1.1, .4, .03); m.use(MAT.steel); for (const x of [-t.w * .28, t.w * .28]) m.tube([x, H + .5, 0], [x, top + .5, 0], .2, 8); }
  return m.array;
}
/** The tent seen from far away. */
export function farTent(w: number, l: number, wall: number, top: number, peak: boolean, mats: { wall: number; roof: number } = { wall: MAT.wall, roof: MAT.roof }): Float32Array {
  const m = new Mesh(mats.wall, PART.shell), W = w / 2, L = l / 2;
  m.box(-W, -1.6 / wall * wall, -L, w, wall + 1.6, l);
  m.use(mats.roof);
  if (peak) { const c: P3 = [0, top, 0], q: P3[] = [[-W, wall, L], [W, wall, L], [W, wall, -L], [-W, wall, -L]]; q.forEach((a, i) => { const b = q[(i + 1) % 4], d = top - wall, k = Math.hypot(d, W), n: P3 = i === 0 ? [0, W / k, d / k] : i === 1 ? [d / k, W / k, 0] : i === 2 ? [0, W / k, -d / k] : [-d / k, W / k, 0]; m.tri(a, b, c, n); }); }
  else { m.quad([-W, wall, L], [W, wall, L], [W, top, 0], [-W, top, 0]); m.quad([W, wall, -L], [-W, wall, -L], [-W, top, 0], [W, top, 0]); m.use(mats.wall); m.tri([W, wall, L], [W, wall, -L], [W, top, 0], [1, 0, 0]); m.tri([-W, wall, -L], [-W, wall, L], [-W, top, 0], [-1, 0, 0]); }
  return m.array;
}

/** Something that carries its name in the detail view: where the label points. */
export interface Model { mesh: Float32Array; anchors: Map<string, P3>; /** How many of each were built. */ built: Map<string, number>; panels: P3[] }

const MOST: Record<string, number> = { sockets_220v_usb: 200, led_panels_600: 60, smoke_detectors: 24, fire_extinguishers: 12, bins_50l: 12, bins_10l: 40, screen_65in: 4 };
/** One tent with everything in it. */
export function fullTent(tent: Tent): Model {
  // A person can enter any number; the model draws as many as fit.
  const eq: Record<string, number> = Object.fromEntries(Object.entries(tent.eq).map(([k, v]) => [k, Math.min(v, MOST[k] ?? v)]));
  const t = tent.tpl!, m = new Mesh(), W = t.w / 2, L = t.l / 2, H = t.wall_h, top = topOf(t), peak = !t.ridge_h, roof = roofAt(t.w, t.l, H, top, peak), mina = t.id[0] === 'M';
  const anchors = new Map<string, P3>(), built = new Map<string, number>();
  const count = (key: string, n: number, at: P3) => { built.set(key, (built.get(key) ?? 0) + n); if (!anchors.has(key)) anchors.set(key, at); };
  // Plan position to model position.
  const X = (x: number) => x - W, Z = (y: number) => y - L;
  const items = t.items, solid = items.filter((i) => !['prayer_rows', 'ramp', 'door'].includes(i[0]));
  const busy = (x: number, y: number, self?: Item) => x < .02 || y < .02 || x > t.w - .02 || y > t.l - .02 || solid.some((i) => i !== self && x > i[1] && x < i[1] + i[3] && y > i[2] && y < i[2] + i[4]);
  /** Whether the free side of an item is towards larger y (1) or smaller y (-1). */
  const face = (i: Item) => { const x = i[1] + i[3] / 2; return busy(x, i[2] + i[4] + .3, i) && !busy(x, i[2] - .3, i) ? -1 : 1; };

  shell(m, t, true);
  anchors.set('shell', [W * .55, roof(W * .55, L * .55), L * .55]); built.set('shell', 1);
  m.use(MAT.concrete, PART.shell).box(-W - .15, -.3, -L - .15, t.w + .3, .295, t.l + .3);
  // Frame: posts along the walls, eave beams and rafters.
  m.use(MAT.frame);
  const bay = mina ? 4 : 5;
  for (const s of [-1, 1]) {
    for (let x = -W; x <= W + .01; x += bay) { const px = Math.max(-W + .06, Math.min(W - .06, x)); if (!doorsOf(t).some((d) => (d.side === (s > 0 ? 's' : 'n')) && x + W > d.from + .05 && x + W < d.to - .05)) m.tube([px, 0, s * (L - .06)], [px, H, s * (L - .06)], .05, 8); if (!peak) m.tube([px, H - .02, s * (L - .06)], [px, top - .1, 0], .045, 7); }
    m.tube([-W, H - .04, s * (L - .06)], [W, H - .04, s * (L - .06)], .045, 7); m.tube([s * (W - .06), H - .04, -L], [s * (W - .06), H - .04, L], .045, 7);
    if (peak) { m.tube([s * (W - .06), 0, 0], [s * (W - .06), H, 0], .045, 7); for (const q of [-1, 1]) m.tube([s * (W - .1), H - .04, q * (L - .1)], [0, top - .25, 0], .04, 6); }
  }
  if (!peak) { m.tube([-W, top - .1, 0], [W, top - .1, 0], .05, 7); for (const s of [-1, 1]) m.tube([-W, (H + top) / 2 - .06, s * L / 2], [W, (H + top) / 2 - .06, s * L / 2], .03, 6); }

  // Floor.
  const carpet = !!eq.carpet_m2;
  if (carpet) { m.use(MAT.carpet, PART.carpet_m2); const h = (eq.carpet_mm ?? 6) / 1000; m.box(-W + .02, 0, -L + .02, t.w - .04, h, t.l - .04); count('carpet_m2', t.w * t.l, [0, .02, 0]); anchors.set('carpet_mm', [.8, .02, .4]); }
  else { m.use(MAT.tile, PART.shell); m.quad([-W, 0, L], [W, 0, L], [W, 0, -L], [-W, 0, -L], [0, 1, 0]); }

  doorsOf(t).forEach((d) => {
    const mid = (d.from + d.to) / 2, w = d.to - d.from, flat = d.side === 'n' || d.side === 's', s = d.side === 's' || d.side === 'e' ? 1 : -1;
    // A frame around the opening, an open leaf, and the exit sign above it.
    const p = (u: number, y: number, o: number): P3 => (flat ? [X(mid + u), y, s * (L + o)] : [s * (W + o), y, Z(mid + u)]);
    m.use(MAT.metal, PART.door); m.tube(p(-w / 2, 0, 0), p(-w / 2, DOOR_H, 0), .035); m.tube(p(w / 2, 0, 0), p(w / 2, DOOR_H, 0), .035); m.tube(p(-w / 2, DOOR_H, 0), p(w / 2, DOOR_H, 0), .035);
    const hinge = p(-w / 2, 0, .02), tip = p(-w / 2 + .12, 0, w * .94), th = .02;
    m.use(MAT.glass); for (const k of [-th, th]) m.quad([hinge[0], .04, hinge[2]], [tip[0], .04, tip[2]], [tip[0], DOOR_H - .04, tip[2]], [hinge[0], DOOR_H - .04, hinge[2]], flat ? [k > 0 ? 1 : -1, 0, 0] : [0, 0, k > 0 ? 1 : -1]);
    m.use(MAT.metal); m.tube([hinge[0], DOOR_H - .04, hinge[2]], [tip[0], DOOR_H - .04, tip[2]], .02); m.tube([tip[0], .04, tip[2]], [tip[0], DOOR_H - .04, tip[2]], .02); m.tube([hinge[0], .08, hinge[2]], [tip[0], .08, tip[2]], .02);
    const e = p(0, 2.3, -.1); m.use(MAT.exit); flat ? m.box(e[0] - .24, 2.24, e[2] - .02, .48, .17, .04, true) : m.box(e[0] - .02, 2.24, e[2] - .24, .04, .17, .48, true);
    count('door', 1, p(0, 1.5, 0));
  });

  // What stands on the plan.
  const beds = items.filter((i) => i[0] === 'sofa' || i[0] === 'bunk');
  const people = t.kind === 'pilgrim' ? Math.ceil(tent.pilgrims / (t.levels ?? 1)) : beds.length;
  const heads: P3[] = [];
  beds.forEach((i, n) => {
    const [type, x, y, w, l] = i, f = face(i), x0 = X(x), z0 = Z(y), key = type === 'sofa' ? 'sofa_beds' : 'bunk_beds', c = PART[key], head = f > 0 ? z0 : z0 + l;
    if (n >= people) { m.use(MAT.white, PART[key]); const h = .014, e = .03; m.box(x0 + .03, h, z0 + .03, w - .06, .004, e); m.box(x0 + .03, h, z0 + l - .06, w - .06, .004, e); m.box(x0 + .03, h, z0 + .03, e, .004, l - .06); m.box(x0 + w - .06, h, z0 + .03, e, .004, l - .06); return; }
    const linen = (y0: number) => {
      if ((built.get('pillow_blanket_sets') ?? 0) >= tent.pilgrims) return;
      const pw = Math.min(.5, w - .06);
      m.use(MAT.pillow, PART.pillow_blanket_sets).soft(x0 + (w - pw) / 2, y0, f > 0 ? z0 + .05 : z0 + l - .45, pw, .12, .4, 12, 5);
      m.use(MAT.blanket).soft(x0 + .05, y0, f > 0 ? z0 + l - .5 : z0 + .08, w - .1, .1, .42, 10, 4);
      count('pillow_blanket_sets', 1, [x0 + w / 2, y0 + .1, f > 0 ? z0 + .25 : z0 + l - .25]);
    };
    if (type === 'sofa') { m.use(MAT.mattress, c).box(x0 + .012, .02, z0 + .01, w - .024, .2, l - .02); m.use(MAT.wood).box(x0 + .02, 0, z0 + .02, w - .04, .03, l - .04); linen(.22); }
    else {
      m.use(MAT.metal, c);
      for (const a of [x0 + .025, x0 + w - .025]) for (const b of [z0 + .025, z0 + l - .025]) m.tube([a, 0, b], [a, 1.72, b], .02, 5);
      for (const h of [.36, 1.22]) {
        m.use(MAT.wood, c).box(x0 + .02, h - .06, z0 + .02, w - .04, .06, l - .04, true); m.use(MAT.mattress).box(x0 + .03, h, z0 + .03, w - .06, .13, l - .06); linen(h + .13);
        m.use(MAT.metal, c); for (const a of [x0 + .025, x0 + w - .025]) if (h > 1) m.tube([a, 1.52, z0 + .025], [a, 1.52, z0 + l - .025], .014, 5);
      }
      const front = f > 0 ? z0 + l : z0; m.use(MAT.wood).box(x0 + .05, .05, f > 0 ? front - .06 : front + .02, w - .1, .2, .04); m.use(MAT.metal).box(x0 + w / 2 - .08, .15, f > 0 ? front - .02 : front, .16, .02, .02);
      for (const a of [x0 + w - .3, x0 + w - .06]) m.tube([a, .3, front], [a, 1.5, front], .013, 5); for (const h of [.55, .8, 1.05]) m.tube([x0 + w - .3, h, front], [x0 + w - .06, h, front], .013, 5);
    }
    count(key, 1, [x0 + w / 2, type === 'sofa' ? .3 : 1.4, z0 + l / 2]);
    heads.push([x0 + w / 2, 0, head + f * .03]);
  });

  const leg = (x0: number, z0: number, w: number, l: number, h: number) => { for (const a of [x0 + .04, x0 + w - .04]) for (const b of [z0 + .04, z0 + l - .04]) m.tube([a, 0, b], [a, h, b], .02, 5); };
  const cooling = (key: string, x0: number, z0: number, w: number, l: number) => {
    const long = l >= w, mid: P3 = [x0 + w / 2, 2.3, z0 + l / 2], side = long ? (mid[0] > 0 ? -1 : 1) : mid[2] > 0 ? -1 : 1;
    if (mina) { // A split unit high on the wall.
      const y = 2.36; m.use(MAT.white, PART[key]).box(x0, y, z0, w, .31, l, true); m.use(MAT.dark); long ? m.box(side < 0 ? x0 - .004 : x0 + w - .01, y + .02, z0 + .06, .014, .05, l - .12) : m.box(x0 + .06, y + .02, side < 0 ? z0 - .004 : z0 + l - .01, w - .12, .05, .014);
      m.use(MAT.exit); long ? m.box(side < 0 ? x0 - .006 : x0 + w - .004, y + .2, z0 + l - .16, .01, .015, .07) : m.box(x0 + w - .16, y + .2, side < 0 ? z0 - .006 : z0 + l - .004, .07, .015, .01);
    } else { // A package unit standing on the floor.
      const h = 1.85; m.use(MAT.white, PART[key]).box(x0, .03, z0, w, h, l); m.use(MAT.dark);
      for (let k = 0; k < 7; k++) long ? m.box(side < 0 ? x0 - .008 : x0 + w - .004, 1.3 + k * .07, z0 + .08, .012, .035, l - .16) : m.box(x0 + .08, 1.3 + k * .07, side < 0 ? z0 - .008 : z0 + l - .004, w - .16, .035, .012);
      for (let k = 0; k < 4; k++) long ? m.box(side < 0 ? x0 - .008 : x0 + w - .004, .2 + k * .09, z0 + .12, .012, .03, l - .24) : m.box(x0 + .12, .2 + k * .09, side < 0 ? z0 - .008 : z0 + l - .004, w - .24, .03, .012);
      m.use(MAT.screen); long ? m.box(side < 0 ? x0 - .01 : x0 + w - .002, 1.12, z0 + l / 2 - .09, .012, .07, .18) : m.box(x0 + w / 2 - .09, 1.12, side < 0 ? z0 - .01 : z0 + l - .002, .18, .07, .012);
    }
    count(key, 1, [mid[0], mina ? 2.5 : 1.6, mid[2]]);
  };
  const chair = (x0: number, z0: number, w: number, l: number, back: number) => { m.use(MAT.plastic).box(x0 + .03, .42, z0 + .03, w - .06, .05, l - .06, true); m.box(x0 + .03, .47, back > 0 ? z0 + l - .07 : z0 + .03, w - .06, .42, .04); m.use(MAT.metal); leg(x0 + .02, z0 + .02, w - .04, l - .04, .42); };
  const rack = (x0: number, z0: number, w: number, l: number) => {
    const h = 1.6; m.use(MAT.wood, PART.shoe_shelf_pairs); m.box(x0, 0, z0, w, h, .02); m.box(x0, 0, z0 + l - .02, w, h, .02); m.box(x0, 0, z0 + l / 2 - .01, w, h, .02);
    for (let k = 0; k <= 8; k++) m.box(x0, k * .197, z0, w, .018, l, true);
    for (let k = 0; k < 8; k++) for (let j = 0; j < 5; j++) if ((k * 5 + j * 3) % 7) { m.use((k + j) % 3 ? MAT.dark : MAT.wood).box(x0 + .01, k * .197 + .02, z0 + .06 + j * .225, w - .02, .07, .15); }
  };
  items.forEach((i) => {
    const [type, x, y, w, l] = i, x0 = X(x), z0 = Z(y), cx = x0 + w / 2, cz = z0 + l / 2, key = lineOf(type, tent), part = PART[key] ?? 0;
    m.use(MAT.white, part);
    switch (type) {
      case 'ac': cooling(key, x0, z0, w, l); break;
      case 'shoes': rack(x0, z0, w, l); count(key, eq.shoe_shelf_pairs ? 0 : 1, [cx, 1.3, cz]); break;
      case 'screen': m.use(MAT.dark).box(x0, 1.3, z0, .06, .84, l, true); m.use(MAT.screenBig).quad([x0 + .064, 1.33, z0 + l - .03], [x0 + .064, 1.33, z0 + .03], [x0 + .064, 2.11, z0 + .03], [x0 + .064, 2.11, z0 + l - .03], [1, 0, 0]); count(key, 1, [x0 + .1, 1.75, cz]); break;
      case 'speaker': m.use(MAT.metal).tube([cx, 0, cz], [cx, 2, cz], .02); m.use(MAT.dark).box(x0, 1.95, z0, w, .55, l, true); count(key, 1, [cx, 2.2, cz]); break;
      case 'wall': m.use(MAT.panel).box(x0, 0, z0, w, H - .35, l); count(key, 1, [cx, 1.9, cz]); break;
      case 'desk': m.use(MAT.wood).box(x0, .71, z0, w, .04, l, true); m.box(x0 + .04, .1, z0 + .04, .04, .61, l - .08); m.box(x0 + w - .08, .1, z0 + .04, .04, .61, l - .08); m.use(MAT.dark).box(cx - .22, .85, cz - .02, .44, .27, .03, true); m.box(cx - .02, .75, cz, .04, .1, .02); m.use(MAT.screen).quad([cx + .2, .87, cz - .024], [cx - .2, .87, cz - .024], [cx - .2, 1.1, cz - .024], [cx + .2, 1.1, cz - .024], [0, 0, -1]); count(key, 1, [cx, .9, cz]); break;
      case 'chair': { const d = items.filter((q) => q[0] === 'desk').sort((a, b) => Math.hypot(a[1] + a[3] / 2 - x, a[2] - y) - Math.hypot(b[1] + b[3] / 2 - x, b[2] - y))[0]; chair(x0, z0, w, l, d && d[2] > y ? -1 : 1); count(key, 1, [cx, .8, cz]); break; }
      case 'cabinet': m.use(MAT.wood).box(x0, 0, z0, w, 1.8, l); m.use(MAT.metal).box(cx - .06, .8, z0 + l, .02, .24, .02); m.box(cx + .04, .8, z0 + l, .02, .24, .02); m.use(MAT.dark).box(cx - .004, .05, z0 + l, .008, 1.7, .004); count(key, 1, [cx, 1.6, cz]); break;
      case 'med_bed': m.use(MAT.metal); leg(x0, z0, w, l, .5); m.use(MAT.steel).box(x0, .48, z0, w, .06, l, true); m.use(MAT.medical).soft(x0 + .02, .53, z0 + .02, w - .04, .16, l - .04, 14, 5); m.use(MAT.pillow).soft(x0 + .13, .66, z0 + l - .46, w - .26, .1, .34, 10, 4); m.use(MAT.steel); for (const a of [x0, x0 + w]) { m.tube([a, .86, z0 + .5], [a, .86, z0 + l - .6], .014, 5); m.tube([a, .5, z0 + .5], [a, .86, z0 + .5], .014, 5); m.tube([a, .5, z0 + l - .6], [a, .86, z0 + l - .6], .014, 5); } count(key, 1, [cx, .8, cz]); break;
      case 'stretcher': m.use(MAT.metal); leg(x0, z0 + .2, w, l - .4, .62); m.use(MAT.blanket).box(x0 + .03, .62, z0 + .14, w - .06, .06, l - .28, true); m.use(MAT.steel); for (const a of [x0 + .03, x0 + w - .03]) m.tube([a, .67, z0], [a, .67, z0 + l], .018, 6); count(key, 1, [cx, .75, cz]); break;
      case 'wheelchair': m.use(MAT.blanket).box(x0 + .1, .46, z0 + .2, w - .2, .05, .45, true); m.box(x0 + .1, .5, z0 + .62, w - .2, .45, .05); m.use(MAT.dark); for (const a of [x0 + .04, x0 + w - .04]) { for (let k = 0; k < 14; k++) { const p = (n: number): P3 => [a, .3 + Math.sin(n * .4488) * .3, z0 + .55 + Math.cos(n * .4488) * .3]; m.tube(p(k), p(k + 1), .02, 5); } m.tube([a, .5, z0 + .2], [a, .1, z0 + .08], .015, 5); m.tube([a, .72, z0 + .2], [a, .72, z0 + .62], .016, 5); } count(key, 1, [cx, .8, cz]); break;
      case 'fridge': { const h = t.kind === 'service' ? 1.35 : 1.95; m.use(MAT.steel).box(x0, .03, z0, w, h, l); m.use(MAT.dark); if (x > t.w / 2) { m.box(x0 - .008, .1, z0 + .02, .01, h - .15, .01); m.box(x0 - .03, h * .45, z0 + l - .1, .03, h * .3, .025); } else m.box(x0 + .05, h * .5, z0 + l, .025, h * .3, .03); count(key, 1, [cx, h * .85, cz]); break; }
      case 'shelf': m.use(MAT.metal); leg(x0, z0, w, l, 1.8); for (let k = 0; k < 4; k++) { m.use(MAT.steel).box(x0, .3 + k * .48, z0, w, .025, l, true); const long = Math.max(w, l), n = Math.floor(long / .3); for (let j = 0; j < n; j++) { m.use((j + k) % 3 ? MAT.white : MAT.wood); const a = (j + .12) * (long / n); w > l ? m.box(x0 + a, .325 + k * .48, z0 + .06, .22, .22, l - .12) : m.box(x0 + .05, .325 + k * .48, z0 + a, w - .1, .22, .2); } } count(key, 1, [cx, 1.7, cz]); break;
      case 'prayer_rows': m.use(MAT.prayer, part).box(x0, .008, z0, w, .014, l); count(key, 1, [cx, .1, cz]); break;
      case 'mihrab': { const a = x0 + w * .5; m.use(MAT.wood).box(a - .05, 0, z0, .1, 2.2, l, true); m.use(MAT.prayer).grid((u, v) => { const q = (u - .5) * (l - .2), h = 1.35 + Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)) * .55; return [a - .056, .12 + v * h, cz + q]; }, 16, 1); count(key, 1, [a - .1, 1.7, cz]); break; }
      case 'cook': m.use(MAT.steel).box(x0 + .01, .04, z0, w - .02, .84, l); m.use(MAT.dark).box(x0 + .08, .28, z0 + l, w - .16, .4, .012); m.use(MAT.metal).tube([x0 + .15, .74, z0 + l + .03], [x0 + w - .15, .74, z0 + l + .03], .014); for (const a of [.28, .72]) for (const b of [.28, .7]) { m.use(MAT.dark).tube([x0 + w * a, .88, z0 + l * b], [x0 + w * a, .915, z0 + l * b], .13, 12); m.use(MAT.burner).disc([x0 + w * a, .918, z0 + l * b], .1, 12); } count(key, 1, [cx, 1, cz]); break;
      case 'prep': m.use(MAT.steel); leg(x0, z0, w, l, .86); m.box(x0, .86, z0, w, .04, l, true); m.box(x0 + .05, .3, z0 + .05, w - .1, .03, l - .1, true); for (let k = 0; k * 1.1 + .5 < w; k++) { m.use(k % 2 ? MAT.wood : MAT.steel); k % 2 ? m.box(x0 + .2 + k * 1.1, .9, cz - .16, .48, .03, .32) : m.tube([x0 + .45 + k * 1.1, .9, cz], [x0 + .45 + k * 1.1, 1.1, cz], .17, 14); } count(key, 1, [cx, 1, cz]); break;
      case 'sink': m.use(MAT.steel).box(x0, .1, z0, w, .74, l); m.box(x0, .84, z0, w, .06, .1); m.box(x0, .84, z0 + l - .1, w, .06, .1); m.box(x0, .84, z0, .1, .06, l); m.box(x0 + w - .08, .84, z0, .08, .06, l); m.box(x0, .84, cz - .05, w, .06, .1); for (const b of [.27, .73]) { m.tube([x0 + .06, .9, z0 + l * b], [x0 + .06, 1.18, z0 + l * b], .016); m.tube([x0 + .06, 1.18, z0 + l * b], [x0 + .27, 1.14, z0 + l * b], .014); } count(key, 1, [cx, 1.1, cz]); break;
      case 'table': m.use(MAT.wood).box(x0, .71, z0, w, .04, l, true); m.use(MAT.metal); leg(x0 + .08, z0 + .06, w - .16, l - .12, .71); m.use(MAT.white); for (const a of [.17, .5, .83]) for (const b of [.24, .76]) m.tube([x0 + w * a, .75, z0 + l * b], [x0 + w * a, .765, z0 + l * b], .11, 10).disc([x0 + w * a, .766, z0 + l * b], .11, 10); built.set('table', (built.get('table') ?? 0) + 1); anchors.set('table', [cx, .8, cz]); break;
      case 'bench': m.use(MAT.plastic).box(x0, .41, z0, w, .045, l, true); m.use(MAT.metal); leg(x0 + .1, z0 + .02, w - .2, l - .04, .41); count(key, 3, [cx, .5, cz]); break;
      case 'wc': case 'shower': case 'wc_access': {
        const f = type === 'wc_access' ? 1 : face(i), front = f > 0 ? z0 + l : z0, h = 2.1, back = f > 0 ? z0 : z0 + l;
        m.use(MAT.panel); m.box(x0, .1, z0, .03, h, l); m.box(x0 + w - .03, .1, z0, .03, h, l); m.box(x0, .1, back - (f > 0 ? 0 : .03), w, h, .03);
        m.use(type === 'shower' ? MAT.glass : MAT.wood); const dw = type === 'wc_access' ? .95 : w - .22; m.box(cx - dw / 2, .14, front - (f > 0 ? .03 : 0), dw, h - .15, .03);
        m.use(MAT.metal).box(cx + dw / 2 - .12, 1.02, front + (f > 0 ? 0 : -.03), .08, .025, .03);
        if (type === 'shower') { m.use(MAT.steel).tube([cx, 1.2, back + f * .06], [cx, 2.0, back + f * .06], .012); m.tube([cx, 2, back + f * .06], [cx, 1.96, back + f * .26], .012); m.disc([cx, 1.95, back + f * .28], .09, 10, -1); m.use(MAT.tile).box(x0 + .05, .01, z0 + .05, w - .1, .03, l - .1); }
        else { m.use(MAT.ceramic).soft(cx - .19, .02, back + f * .5 - .28, .38, .4, .56, 12, 5); m.box(cx - .2, .38, back + f * .13 - .08, .4, .38, .16); if (type === 'wc_access') { m.use(MAT.steel); for (const a of [-.34, .34]) { m.tube([cx + a, .75, back + f * .06], [cx + a, .75, back + f * .8], .017); m.tube([cx + a, .75, back + f * .8], [cx + a, .1, back + f * .8], .012); } } }
        count(key, 1, [cx, 1.9, cz]); break;
      }
      case 'basin': { const wall = cz > 0 ? 1 : -1; m.use(MAT.steel); leg(x0, z0, w, l, .8); m.use(MAT.ceramic).box(x0, .8, z0, w, .06, l, true); for (let k = 0; k < 4; k++) { const a = x0 + w * (k + .5) / 4; m.use(MAT.ceramic).tube([a, .86, cz], [a, .92, cz], .17, 14); m.use(MAT.dark).disc([a, .9, cz], .15, 14); m.use(MAT.steel).tube([a, .86, cz + wall * .16], [a, 1.08, cz + wall * .16], .013); m.tube([a, 1.08, cz + wall * .16], [a, 1.05, cz], .012); } m.use(MAT.glass).box(x0, 1.2, wall > 0 ? z0 + l + .1 : z0 - .12, w, .75, .02); count(key, 4, [cx, 1.05, cz]); break; }
      case 'ramp': m.use(MAT.concrete, part).tri([x0, .005, z0 + l], [x0 + w, .005, z0 + l], [x0 + w, .12, z0], [0, 1, .07]); m.tri([x0, .005, z0 + l], [x0 + w, .12, z0], [x0, .12, z0], [0, 1, .07]); m.use(MAT.exit); for (let k = 0; k < 4; k++) m.box(x0 + .1, .02 + (3 - k) * .028, z0 + .2 + k * .36, w - .2, .006, .05); count(key, 1, [cx, .2, cz]); break;
      case 'hvac': m.use(MAT.steel).box(x0, .1, z0, w, 1.5, l); m.use(MAT.dark); for (let k = 0; k < 8; k++) m.box(x0 + .1, .35 + k * .13, z0 + l, w - .2, .06, .012); m.use(MAT.steel).tube([cx, 1.6, cz], [cx, H - .1, cz], .2, 12); m.tube([cx, H - .3, cz], [-W + .6, H - .3, cz], .16, 10); count(key, 1, [cx, 1.4, cz]); break;
      default:
    }
  });
  if (t.kind === 'kitchen') { const c = items.filter((i) => i[0] === 'cook'), a = X(c[0][1]) - .1, b = X(c[c.length - 1][1] + 1) + .1; m.use(MAT.steel, PART.cook); m.box(a, 2.05, Z(.1), b - a, .4, 1.15, true); m.tube([(a + b) / 2, 2.45, Z(.6)], [(a + b) / 2, H + .2, Z(.6)], .2, 10); }

  /* ----- what the list counts but the plan does not place ----- */
  const need = (key: string) => (eq[key] ?? 0) - (built.get(key) ?? 0);
  const ds = doorsOf(t);
  /** A place next to a door, inside, `off` metres past its edge. */
  const by = (d: Door, off: number, deep: number): P3 => {
    const n = d.side === 'n' || d.side === 's' ? t.w : t.l, u = d.to + off < n - .15 ? d.to + off : d.from - off;
    return d.side === 'n' ? [X(u), 0, -L + deep] : d.side === 's' ? [X(u), 0, L - deep] : d.side === 'w' ? [-W + deep, 0, Z(u)] : [W - deep, 0, Z(u)];
  };
  for (let k = 0, n = need('screen_65in'); k < n; k++) { const l = 1.44; m.use(MAT.dark, PART.screen_65in).box(-W + .02, 1.45, -l / 2, .06, .84, l, true); m.use(MAT.screenBig).quad([-W + .085, 1.48, l / 2 - .03], [-W + .085, 1.48, -l / 2 + .03], [-W + .085, 2.26, -l / 2 + .03], [-W + .085, 2.26, l / 2 - .03], [1, 0, 0]); count('screen_65in', 1, [-W + .1, 1.9, 0]); }
  const acKey = lineOf('ac', tent), free: [number, number, number, number][] = mina
    ? [[t.w - .2, 3.5, .2, 1], [t.w - .2, .1, .2, 1], [t.w - .2, 6.85, .2, 1], [t.w - .2, 4.6, .2, 1], [0, .1, .2, 1], [0, 6.9, .2, 1]]
    : [[t.w - .45, t.l / 2 - .45, .4, .9], [t.w - .45, 3, .4, .9], [t.w - .45, 6.1, .4, .9], [.05, 3, .4, .9], [.05, 6.1, .4, .9], [t.w - .45, .1, .4, .9], [.05, .1, .4, .9]];
  // Without a plan position a unit goes to the first place along the walls that is free.
  for (const [x, y, w, l] of free) { if (need(acKey) <= 0) break; if (!items.some((i) => i[0] !== 'prayer_rows' && !(mina && !['ac', 'fridge', 'shelf', 'mihrab'].includes(i[0])) && x < i[1] + i[3] - .07 && x + w > i[1] + .07 && y < i[2] + i[4] - .07 && y + l > i[2] + .07)) cooling(acKey, X(x), Z(y), w, l); }
  if (eq.shoe_shelf_pairs) { if (!items.some((i) => i[0] === 'shoes')) ds.forEach((d) => { const s = d.side === 's' ? -1 : 1, x = X(d.from) - .16, z = s > 0 ? -L + .12 : L - 1.32; rack(x, z, .13, 1.2); rack(X(d.to) + .03, z, .13, 1.2); anchors.set('shoe_shelf_pairs', [x, 1.4, z + .6]); }); built.set('shoe_shelf_pairs', eq.shoe_shelf_pairs); }
  if (eq.sockets_220v_usb && heads.length) { const n = eq.sockets_220v_usb; for (let k = 0; k < n; k++) { const h = heads[k % heads.length], up = k >= heads.length, y = t.sleeping === 'bunk' ? (up ? 1.62 : .72) : .3 + (up ? .12 : 0); const j = n < heads.length ? heads[Math.floor((k * heads.length) / n)] : h; m.use(MAT.white, PART.sockets_220v_usb).box(j[0] - .06 + (up && t.sleeping !== 'bunk' ? .1 : 0), y, j[2] - .012, .12, .08, .024, true); m.use(MAT.dark).box(j[0] - .03, y + .025, j[2] - .016, .06, .03, .032); count('sockets_220v_usb', 1, [j[0], y, j[2]]); } }
  const led = eq.led_panels_600 ?? 0, rows = 2, cols = Math.ceil(led / rows), panels: P3[] = [];
  for (let a = 0; a < cols; a++) for (let b = 0; b < rows; b++) {
    const x = -W + (a + .5) * t.w / cols, z = (b ? 1 : -1) * L / 2, y = H - .12, r = roof(x, z);
    m.use(MAT.white, PART.led_panels_600).box(x - .31, y + .01, z - .31, .62, .04, .62); m.use(MAT.lamp).quad([x - .29, y, z - .29], [x + .29, y, z - .29], [x + .29, y, z + .29], [x - .29, y, z + .29], [0, -1, 0]);
    m.use(MAT.metal); for (const s of [-.22, .22]) m.tube([x + s, y + .05, z], [x + s, r - .03, z], .006, 4);
    panels.push([x, y, z]); count('led_panels_600', 1, [x, y, z]);
  }
  for (let k = 0; k < (eq.smoke_detectors ?? 0); k++) { const x = -W + (k + .5) * t.w / eq.smoke_detectors, y = peak ? roof(x, 0) - .06 : top - .2; m.use(MAT.white, PART.smoke_detectors).tube([x, y, 0], [x, y - .07, 0], .08, 12); m.disc([x, y - .07, 0], .08, 12, -1); m.use(MAT.exit).box(x + .03, y - .078, -.008, .016, .01, .016, true); count('smoke_detectors', 1, [x, y - .05, 0]); }
  for (let k = 0; k < (eq.fire_extinguishers ?? 0); k++) { const p = by(ds[k % ds.length], .3 + (k >= ds.length ? .3 : 0), .12); m.use(MAT.extinguisher, PART.fire_extinguishers).tube([p[0], .55, p[2]], [p[0], 1.05, p[2]], .075, 12); m.disc([p[0], 1.05, p[2]], .075, 12); m.use(MAT.dark).tube([p[0], 1.05, p[2]], [p[0], 1.16, p[2]], .025); m.box(p[0] - .02, 1.13, p[2] - .06, .04, .03, .14); count('fire_extinguishers', 1, [p[0], .95, p[2]]); }
  for (let k = 0; k < (eq.bins_50l ?? 0); k++) { const d = ds[k % ds.length], p = by(d, .28, -.35); m.use(MAT.steel, PART.bins_50l).tube([p[0], 0, p[2]], [p[0], .66, p[2]], .19, 16); m.use(MAT.dark).disc([p[0], .67, p[2]], .195, 16); m.box(p[0] - .05, .02, p[2] + .17, .1, .02, .1); count('bins_50l', 1, [p[0], .7, p[2]]); }
  const bins = eq.bins_10l ?? 0, put: P3[] = [];
  // Small bins go to free floor, spread as evenly as the plan allows.
  if (bins) {
    const c: [number, number][] = [];
    for (let x = .25; x < t.w - .2; x += .25) for (let y = .25; y < t.l - .2; y += .25) if (![[-.16, 0], [.16, 0], [0, -.16], [0, .16]].some(([a, b]) => busy(x + a, y + b)) && !ds.some((d) => (d.side === 'n' ? y < 1 : d.side === 's' ? y > t.l - 1 : false) && x > d.from - .1 && x < d.to + .1)) c.push([x, y]);
    let cur = c[0];
    for (let k = 0; k < bins && cur; k++) { put.push([X(cur[0]), 0, Z(cur[1])]); let best = -1; c.forEach((q) => { const e = Math.min(...put.map((p) => Math.hypot(p[0] - X(q[0]), p[2] - Z(q[1])))); if (e > best) { best = e; cur = q; } }); }
    put.forEach((p) => { m.use(MAT.plastic, PART.bins_10l).tube([p[0], 0, p[2]], [p[0], .3, p[2]], .115, 12); m.use(MAT.dark).disc([p[0], .29, p[2]], .11, 12); count('bins_10l', 1, [p[0], .35, p[2]]); });
  }
  if (eq.mosquito_traps) { const x = W - .12, z = L - .4; m.use(MAT.dark, PART.mosquito_traps).box(x - .1, 2, z - .22, .16, .3, .44, true); m.use(MAT.screen).box(x - .115, 2.05, z - .17, .02, .2, .34); count('mosquito_traps', 1, [x, 2.15, z]); }
  if (eq.electric_fans) { const x = -W + .35, z = L - .4; m.use(MAT.metal, PART.electric_fans).tube([x, 0, z], [x, 1.5, z], .02); m.disc([x, .03, z], .2, 14); m.use(MAT.dark); for (const r of [.12, .2, .27]) for (let k = 0; k < 16; k++) { const p = (n: number): P3 => [x + .08 + Math.sin(n * .3927) * r * .4, 1.6 + Math.cos(n * .3927) * r, z - Math.sin(n * .3927) * r * .9]; m.tube(p(k), p(k + 1), .007, 4); } count('electric_fans', 1, [x, 1.75, z]); }
  if (eq.urinals_if_male_block) built.set('urinals_if_male_block', 0);
  if (eq.cooling_btu) { built.set('cooling_btu', eq.cooling_btu); const a = anchors.get(acKey); if (a) anchors.set('cooling_btu', a); }
  if (eq.carpet_mm) built.set('carpet_mm', eq.carpet_mm);
  return { mesh: m.array, anchors, built, panels };
}
