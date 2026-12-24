/** Triangles for the scenes. A vertex is position, normal, material and part. */
export type P3 = readonly [number, number, number];
export const STRIDE = 8;

/** Materials, as the shaders know them. */
export const MAT = { wall: 0, roof: 1, trim: 2, metal: 3, dark: 4, opening: 5, carpet: 6, mattress: 7, pillow: 8, blanket: 9, wood: 10, white: 11, screen: 12, lamp: 13, exit: 14, extinguisher: 15, prayer: 16, steel: 17, burner: 18, ceramic: 19, medical: 20, concrete: 21, glass: 22, panel: 23, shade: 24, sign: 25, frame: 26, tile: 27, plastic: 28, neighbour: 29, building: 30, gate: 31, screenBig: 32 } as const;

export class Mesh {
  v: number[] = [];
  constructor(public mat: number = 0, public part = 0) {}
  use(mat: number, part = this.part) { this.mat = mat; this.part = part; return this; }
  tri(a: P3, b: P3, c: P3, na: P3, nb: P3 = na, nc: P3 = na) {
    const { v, mat, part } = this;
    v.push(...a, ...na, mat, part, ...b, ...nb, mat, part, ...c, ...nc, mat, part);
  }
  /** Four corners, counter-clockwise when seen from the side the normal points to. */
  quad(a: P3, b: P3, c: P3, d: P3, n?: P3) {
    if (!n) {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], q = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(q[0], q[1], q[2]) || 1;
      n = [q[0] / l, q[1] / l, q[2] / l];
    }
    this.tri(a, b, c, n); this.tri(a, c, d, n);
  }
  /** A box by its lower corner and size. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, bottom = false) {
    const X = x + w, Y = y + h, Z = z + d;
    this.quad([x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z], [0, 0, 1]); this.quad([X, y, z], [x, y, z], [x, Y, z], [X, Y, z], [0, 0, -1]);
    this.quad([X, y, Z], [X, y, z], [X, Y, z], [X, Y, Z], [1, 0, 0]); this.quad([x, y, z], [x, y, Z], [x, Y, Z], [x, Y, z], [-1, 0, 0]);
    this.quad([x, Y, Z], [X, Y, Z], [X, Y, z], [x, Y, z], [0, 1, 0]);
    if (bottom) this.quad([x, y, z], [X, y, z], [X, y, Z], [x, y, Z], [0, -1, 0]);
    return this;
  }
  /** A surface over the unit square; its normals follow the surface. */
  grid(f: (u: number, v: number) => P3, nu: number, nv: number) {
    const e = .002, p: P3[] = [], n: P3[] = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, a = f(Math.min(1, u + e), v), b = f(Math.max(0, u - e), v), c = f(u, Math.min(1, v + e)), d = f(u, Math.max(0, v - e));
      const s = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], t = [c[0] - d[0], c[1] - d[1], c[2] - d[2]], q = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]], l = Math.hypot(q[0], q[1], q[2]) || 1;
      p.push(f(u, v)); n.push([q[0] / l, q[1] / l, q[2] / l]);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; this.tri(p[a], p[b], p[d], n[a], n[b], n[d]); this.tri(p[a], p[d], p[c], n[a], n[d], n[c]); }
    return this;
  }
  tube(a: P3, b: P3, r: number, n = 6) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]) || 1, k = [d[0] / l, d[1] / l, d[2] / l], h = Math.abs(k[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
    let x = [k[1] * h[2] - k[2] * h[1], k[2] * h[0] - k[0] * h[2], k[0] * h[1] - k[1] * h[0]]; const q = Math.hypot(x[0], x[1], x[2]); x = x.map((t) => t / q);
    const y = [k[1] * x[2] - k[2] * x[1], k[2] * x[0] - k[0] * x[2], k[0] * x[1] - k[1] * x[0]];
    const at = (i: number): P3 => { const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); return [x[0] * c + y[0] * s, x[1] * c + y[1] * s, x[2] * c + y[2] * s]; };
    const o = (p: P3, w: P3): P3 => [p[0] + w[0] * r, p[1] + w[1] * r, p[2] + w[2] * r];
    for (let i = 0; i < n; i++) { const A = at(i), B = at(i + 1); this.tri(o(a, A), o(a, B), o(b, B), A, B, B); this.tri(o(a, A), o(b, B), o(b, A), A, B, A); }
    return this;
  }
  disc(c: P3, r: number, n = 14, up = 1) { for (let i = 0; i < n; i++) { const t = (k: number): P3 => [c[0] + Math.cos((k / n) * 6.28319) * r, c[1], c[2] - Math.sin((k / n) * 6.28319) * r]; this.tri(c, t(i), t(i + 1), [0, up, 0]); } return this; }
  /** A soft cushion that fills a box given by its lower corner and size. */
  soft(x: number, y: number, z: number, w: number, h: number, d: number, nu = 12, nv = 6) {
    const s = (v: number, p: number) => Math.sign(v) * Math.abs(v) ** p;
    return this.grid((u, v) => { const a = -u * 6.28319, b = (v - .5) * 3.14159, c = Math.max(0, Math.cos(b)) ** .45; return [x + w / 2 + (w / 2) * c * s(Math.cos(a), .45), y + h / 2 + (h / 2) * s(Math.sin(b), .8), z + d / 2 + (d / 2) * c * s(Math.sin(a), .45)]; }, nu, nv);
  }
  get array() { return new Float32Array(this.v); }
}
