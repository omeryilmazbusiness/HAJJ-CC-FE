/** The shapes of the radar: the tent as a solid model, for the map and for the hologram. */
import type { V3 } from '../gl';

/** Position, normal, then lightness, light of its own, and whether it lifts with the roof, then pattern and part. */
export const STRIDE = 11;
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export class Solid {
  v: number[] = [];
  part = 0;
  pattern = 0;
  tone = .6;
  lit = 0;
  roof = 0;
  set(tone: number, lit = 0, pattern = 0) { this.tone = tone; this.lit = lit; this.pattern = pattern; return this; }
  private at(p: V3, n: V3) { this.v.push(...p, ...n, this.tone, this.lit, this.roof, this.pattern, this.part); }
  tri(a: V3, b: V3, c: V3, n: V3 = unit(cross(sub(b, a), sub(c, a)))) { this.at(a, n); this.at(b, n); this.at(c, n); return this; }
  quad(a: V3, b: V3, c: V3, d: V3) { const n = unit(cross(sub(b, a), sub(c, a))); this.tri(a, b, c, n); this.tri(a, c, d, n); return this; }
  /** Box standing on y. */
  box(x: number, y: number, z: number, w: number, h: number, d: number) {
    const a = w / 2, c = d / 2, p = (i: number, j: number, k: number): V3 => [x + i * a, y + j * h, z + k * c];
    this.quad(p(-1, 0, 1), p(1, 0, 1), p(1, 1, 1), p(-1, 1, 1)); this.quad(p(1, 0, -1), p(-1, 0, -1), p(-1, 1, -1), p(1, 1, -1));
    this.quad(p(1, 0, 1), p(1, 0, -1), p(1, 1, -1), p(1, 1, 1)); this.quad(p(-1, 0, -1), p(-1, 0, 1), p(-1, 1, 1), p(-1, 1, -1));
    this.quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1));
    return this;
  }
  /** Smooth sheet over two parameters from 0 to 1. */
  sheet(f: (u: number, v: number) => V3, nu: number, nv: number) {
    const e = 1e-3, up = (v: number) => Math.min(1, v + e), dn = (v: number) => Math.max(0, v - e);
    const p = (i: number, j: number): [V3, V3] => { const u = i / nu, v = j / nv; return [f(u, v), unit(cross(sub(f(up(u), v), f(dn(u), v)), sub(f(u, up(v)), f(u, dn(v)))))]; };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const q = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)];
      for (const k of [0, 1, 2, 0, 2, 3]) this.at(...q[k]);
    }
    return this;
  }
  tube(a: V3, b: V3, r: number, n = 8, caps = false) {
    const d = unit(sub(b, a)), s = unit(cross(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), t = cross(d, s);
    const at = (u: number, end: V3): V3 => { const c = Math.cos(u * 6.28319) * r, k = Math.sin(u * 6.28319) * r; return [end[0] + s[0] * c + t[0] * k, end[1] + s[1] * c + t[1] * k, end[2] + s[2] * c + t[2] * k]; };
    this.sheet((u, v) => at(u, [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v, a[2] + (b[2] - a[2]) * v]), n, 1);
    if (caps) for (let i = 0; i < n; i++) { this.tri(b, at(i / n, b), at((i + 1) / n, b)); this.tri(a, at((i + 1) / n, a), at(i / n, a)); }
    return this;
  }
  ring(c: V3, r: number, w: number, n = 28, upright = false) {
    return this.sheet((u, v) => { const a = u * 6.28319, b = v * 6.28319, k = r + Math.cos(b) * w, y = Math.sin(b) * w; return upright ? [c[0] + Math.cos(a) * k, c[1] + Math.sin(a) * k, c[2] + y] : [c[0] + Math.cos(a) * k, c[1] + y, c[2] + Math.sin(a) * k]; }, n, 6);
  }
  /** Soft box: a cushion, a mattress, a tank. */
  soft(x: number, y: number, z: number, w: number, h: number, d: number, k = .32) {
    const p = (v: number) => Math.sign(v) * Math.abs(v) ** k;
    return this.sheet((u, v) => { const a = u * 6.28319, b = (v - .5) * 3.14159 * .999, c = Math.cos(b) ** k; return [x + p(Math.cos(a)) * c * w / 2, y + h / 2 + p(Math.sin(b)) * h / 2, z + p(Math.sin(a)) * c * d / 2]; }, 24, 8);
  }
  data() { return new Float32Array(this.v); }
}

export interface Size { W: number; L: number; E: number; H: number }
export const MAP: Size = { W: 2.1, L: 3.3, E: 1.75, H: 3.35 };
export const HOLO: Size = { W: 3, L: 4.6, E: 2.15, H: 3.95 };

/** Cloth of the ridge tent: roof with a hem, gables, walls with windows and the open front. `fine` is for the close view. */
export function cloth(M: Solid, { W, L, E, H }: Size, fine: number) {
  const k = (H - E) / W, over = W * .1, bays = 4, s = W / 2.1;
  M.roof = 1;
  M.set(.78, 0, 1);
  for (const a of [-1, 1]) {
    const f = (u: number, v: number): V3 => {
      const x = (W + over) * u, z = (L + .16 * s) * (v * 2 - 1) * -a;
      // The cloth hangs a little between two frames.
      return [a * x, H - k * x - .075 * s * Math.sin(Math.PI * u) * Math.abs(Math.sin(Math.PI * v * bays)), z];
    };
    M.sheet(f, fine > 1 ? 10 : 2, fine > 1 ? 32 : fine ? 8 : 1);
    if (fine) {
      M.set(.5, 0, 0);
      const n = fine > 1 ? 32 : 8;
      for (let i = 0; i < n; i++) { const p = f(1, i / n), q = f(1, (i + 1) / n), m = f(1, (i + .5) / n), d = .2 * s; M.quad(p, [p[0], p[1] - d * .6, p[2]], [q[0], q[1] - d * .6, q[2]], q); M.tri([p[0], p[1] - d * .6, p[2]], [m[0], m[1] - d, m[2]], [q[0], q[1] - d * .6, q[2]]); }
      M.set(.78, 0, 1);
    }
  }
  if (fine) { M.set(.9); for (const z of [-L * .5, L * .5]) { M.box(0, H - .1 * s, z, .5 * s, .26 * s, .62 * s); } M.tube([0, H + .03, -L - .16 * s], [0, H + .03, L + .16 * s], .045 * s, 6); }
  M.set(.62, 0, 2);
  const door = W * .36, top = E * 1.02;
  M.quad([W, E, -L], [-W, E, -L], [-W * .001, H, -L], [W * .001, H, -L]);
  M.quad([-W, E, L], [W, E, L], [W * .001, H, L], [-W * .001, H, L]);
  M.roof = 0;
  M.quad([W, 0, -L], [-W, 0, -L], [-W, E, -L], [W, E, -L]);
  if (!fine) { M.quad([-W, 0, L], [W, 0, L], [W, E, L], [-W, E, L]); M.set(.2, .55); M.quad([-door, 0, L + .02], [door, 0, L + .02], [door * .7, top * .86, L + .02], [-door * .7, top * .86, L + .02]); M.set(.62, 0, 2); }
  else {
    for (const a of [-1, 1]) {
      M.quad(a < 0 ? [-W, 0, L] : [door, 0, L], a < 0 ? [-door, 0, L] : [W, 0, L], a < 0 ? [-door, E, L] : [W, E, L], a < 0 ? [-W, E, L] : [door, E, L]);
      // The two flaps of the front, tied back.
      M.set(.86, 0, 2);
      const g = (u: number, v: number): V3 => [a * door * (1 - (1 - u) * (1 - .78 * Math.min(1, v * 1.7) ** .7 + .12 * v)), top * (1 - v), L + (.05 + .34 * u * Math.sin(Math.PI * Math.min(1, v * .8 + .1)) + .03 * Math.sin(u * 16)) * s];
      M.sheet(g, fine > 1 ? 14 : 3, fine > 1 ? 12 : 4);
      M.set(.62, 0, 2);
    }
    if (fine < 2) { M.set(.2, .5); M.quad([-door, 0, L - .05], [door, 0, L - .05], [door, top, L - .05], [-door, top, L - .05]); }
  }
  M.set(.62, 0, 2);
  for (const a of [-1, 1]) {
    M.quad([a * W, 0, a * L], [a * W, 0, -a * L], [a * W, E, -a * L], [a * W, E, a * L]);
    if (!fine) continue;
    for (let i = 0; i < 3; i++) {
      const z = (i - 1) * L * .62, w = L * .36;
      M.set(.3, .5).box(a * (W + .012), E * .46, z, .03, E * .32, w);
      M.set(.9).box(a * (W + .04 * s), E * .8, z, .1 * s, .09 * s, w * 1.1);
    }
  }
}

/** The tent on the map. `far` leaves only its outline. */
export function mapTent(far: boolean) {
  const M = new Solid(), { W, L, E } = MAP;
  cloth(M, MAP, far ? 0 : 1);
  if (far) return M.data();
  M.set(.95);
  for (const a of [-1, 1]) for (const z of [-L, L]) M.tube([a * W, 0, z], [a * W, E, z], .06, 5);
  M.set(.55).box(0, 0, L + .55, 1.7, .05, .9);
  M.set(1, 1.5).box(0, E + .3, L + .06, .5, .13, .08);
  // Cooling unit behind the tent, with its duct.
  M.set(.7).box(-.9, .1, -L - .62, 1.05, .85, .6);
  M.set(.3).tube([-.9, .52, -L - .93], [-.9, .52, -L - .95], .32, 12, true);
  M.set(.8).tube([-.9, .95, -L - .6], [-.55, E + .35, -L + .02], .12, 6);
  return M.data();
}

/** Everything inside the tent and around it, as one solid model in eight parts; the cloth comes separately, because it is seen through. */
export function holoInside() {
  const M = new Solid(), { W, L } = HOLO;
  M.part = 8;
  M.set(.3).box(0, -.16, 0, W * 2 + .5, .14, L * 2 + .5);
  M.part = 1;
  M.set(.75).tube([0, 3.12, -4.1], [0, 3.12, 4.1], .23, 20, true);
  M.set(.95); for (let i = 0; i < 9; i++) M.ring([0, 3.12, -4 + i], .235, .025, 20, true);
  M.set(.5); for (let i = 0; i < 5; i++) for (const a of [-1, 1]) { const z = -3.2 + i * 1.6; M.quad([a * .16, 2.96, z - .16], [a * .16, 2.96, z + .16], [a * .42, 2.68, z + .24], [a * .42, 2.68, z - .24]); }
  for (const a of [-1, 1]) {
    M.set(.7).box(a * 1.25, 0, -5.75, 1.3, 1.2, .72);
    M.set(.9).ring([a * 1.25, .6, -5.38], .45, .035, 28, true);
    M.set(.18).tube([a * 1.25, .6, -5.4], [a * 1.25, .6, -5.38], .44, 24, true);
    M.set(.8); for (let i = 0; i < 5; i++) { const b = i * 1.2566; M.quad([a * 1.25, .6, -5.35], [a * 1.25 + Math.cos(b) * .4, .6 + Math.sin(b) * .4, -5.36], [a * 1.25 + Math.cos(b + .55) * .4, .6 + Math.sin(b + .55) * .4, -5.33], [a * 1.25, .6, -5.35]); }
    M.set(.7).tube([a * 1.25, 1.2, -5.75], [a * 1.0, 1.95, -5.4], .12, 10).tube([a * 1.0, 1.95, -5.4], [a * .16, 3.08, -4.1], .12, 10);
  }
  M.part = 2;
  M.set(.75).box(-2.86, .85, 2.75, .2, 1.15, .95);
  M.set(.35).box(-2.75, .95, 2.75, .04, .95, .75);
  M.set(1, 1.1); for (let i = 0; i < 4; i++) M.box(-2.72, 1.05 + i * .2, 2.6, .03, .1, .3);
  M.set(1, 1.6).box(-2.72, 1.72, 2.98, .03, .08, .08);
  M.set(.7).tube([-2.86, .85, 2.75], [-2.86, .05, 2.75], .04, 6).tube([-2.86, 2, 2.75], [-2.86, 2.12, 2.75], .04, 6);
  M.part = 3;
  for (let i = 0; i < 4; i++) { const z = -3.3 + i * 2.2; M.set(.8).tube([0, 2.9, z], [0, 2.52, z], .02, 5); M.set(.7).ring([0, 2.5, z], .5, .05, 32); M.set(1, 2.2).ring([0, 2.45, z], .5, .035, 32); }
  M.part = 4;
  M.set(.42, 0, 3).box(0, -.02, 0, W * 2 - .1, .05, L * 2 - .1);
  M.part = 5;
  for (const a of [-1, 1]) for (let i = 0; i < 5; i++) {
    const z = -3.75 + i * 1.62, x = a * 1.85;
    M.set(.4).box(x, .03, z, 1.98, .14, .92);
    M.set(.78).soft(x, .15, z, 1.95, .24, .88, .22);
    M.set(1).soft(x + a * .7, .34, z, .42, .17, .64, .5);
    M.set(.55).soft(x - a * .45, .33, z, .92, .1, .9, .22);
    if (i < 4) { M.set(.62).box(a * 2.62, .03, z + .81, .42, .42, .42); M.set(1, 1.3).box(a * 2.62, .45, z + .81, .1, .14, .1); }
  }
  M.part = 6;
  M.set(.95); for (const a of [-1, 1]) M.box(a * 1.1, 0, L + .02, .1, 2.2, .12);
  M.box(0, 2.2, L + .02, 2.3, .1, .12);
  M.set(1, 1.9).box(0, 2.38, L + .06, 1, .32, .07);
  M.set(.85).tube([2, .1, L - .3], [2, .66, L - .3], .12, 14, true).tube([2, .66, L - .3], [2, .8, L - .3], .05, 8, true);
  M.part = 7;
  M.set(.7).box(2.55, 0, 3.55, .52, 1.02, .52);
  M.set(.95, .5).tube([2.55, 1.04, 3.55], [2.55, 1.55, 3.55], .2, 18, true);
  M.set(.3).box(2.28, .55, 3.55, .03, .3, .36);
  M.set(1, .9); for (const z of [3.46, 3.64]) M.box(2.24, .72, z, .08, .05, .05);
  return M.data();
}
export function holoCloth() { const M = new Solid(); cloth(M, HOLO, 2); return M.data(); }
