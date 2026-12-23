// @ts-nocheck
/* The nine shared tents, in metres. Front (entrance) faces +z. Vertex: pos3 normal3 colour3 pattern layer.
   layers: 0 roof, 1 wall, 2 inside, 3 outside.  patterns: see FS_X in tentscape.ts */
import { SECTOR_AT } from './camps';
import { Mesh } from './mesh';
import { SIGNS } from './signs';
export interface SharedType {
  id: string;
  /** Width, length and heights in metres, and how the shell is built. */
  o: { W: number; L: number; eave: number; rise: number; [k: string]: unknown };
  /** What is inside: [id, place, place while the roof is open]. */
  parts: [string, number[], number[]?][];
}
const rgb = (h) => [16, 8, 0].map((s) => Math.pow(((h >> s) & 255) / 255, 2.2));
export const C = {
  cloth: rgb(0xd9d6ce),
  white: rgb(0xe6e7e8),
  steel: rgb(0xaeb4ba),
  dark: rgb(0x23282f),
  black: rgb(0x101318),
  wood: rgb(0x8d6848),
  oak: rgb(0xb48f63),
  cream: rgb(0xe8dcc4),
  green: rgb(0x1f5a45),
  teal: rgb(0x2b6a70),
  blue: rgb(0x2a5a8f),
  sky: rgb(0x8db4c9),
  red: rgb(0xb3262e),
  gold: rgb(0xb98d3e),
  orange: rgb(0xc7752b),
  navy: rgb(0x2c3a56),
  panel: rgb(0xc9d0d5),
  concrete: rgb(0x9a9a94),
  yellow: rgb(0xc9a227),
  tile: rgb(0xb9c8cc),
  sand: rgb(0xb3a289),
  grey: rgb(0x767d85),
  pale: rgb(0xb4b9bf),
  plum: rgb(0x6a4252),
  leaf: rgb(0x46603f),
  palm: rgb(0x33482c),
  moss: rgb(0x4d6163),
  card: rgb(0xa9825a),
  ice: rgb(0xd9ecf5),
};
export const LAMP = [2.6, 2.15, 1.5],
  COOL = [2.0, 2.25, 2.4];

class P extends Mesh {
  constructor() {
    super();
    this.c = C.white;
    this.p = 0;
    this.l = 2;
    this.m = [[0, 0, 0, 1]];
    this.uv = null;
  }
  mat(c, p = 0) {
    this.c = Array.isArray(c) ? c : C[c];
    this.p = p;
    return this;
  }
  lay(l) {
    this.l = l;
    return this;
  }
  at(x, z, deg, fn, y = 0) {
    const a = (deg * Math.PI) / 180;
    this.m.push([x, z, a, y]);
    fn(this);
    this.m.pop();
    return this;
  }
  xf(p, n) {
    let [x, y, z] = p;
    for (let i = this.m.length - 1; i >= 1; i--) {
      const [tx, tz, a, ty] = this.m[i],
        c = Math.cos(a),
        s = Math.sin(a),
        X = x * c + z * s,
        Z = -x * s + z * c;
      x = X + (n ? 0 : tx);
      z = Z + (n ? 0 : tz);
      y += n ? 0 : ty;
    }
    return [x, y, z];
  }
  tri(a, b, c, na, nb, nc) {
    [
      [a, na, 0],
      [b, nb, 1],
      [c, nc, 2],
    ].forEach(([p, n, i]) => {
      const q = this.xf(p),
        m = this.xf(n, 1),
        k = this.uv ? [this.uv[i][0], this.uv[i][1], 0] : this.c;
      this.v.push(q[0], q[1], q[2], m[0], m[1], m[2], k[0], k[1], k[2], this.p, this.l);
    });
  }
  b(x, y, z, w, h, d) {
    if (this.lod && Math.max(w, h, d) < 0.2) return this;
    this.box([x, y, z], [w, h, d]);
    return this;
  }
  grid(f, nu, nv, s) {
    const k = this.lod ? 0.6 : 1;
    super.grid(f, Math.max(4, Math.round(nu * k)), Math.max(3, Math.round(nv * k)), s);
  }
  t(a, b, r, n = 10) {
    if (this.lod && r < 0.016) return this;
    if (this.lod) n = Math.min(n, r > 0.3 ? 12 : 5);
    this.tube(a, b, r, n);
    return this;
  }
  cyl(x, y, z, r, h, n = 14) {
    if (this.lod) {
      if (r < 0.06 && h < 0.4) return this;
      n = r > 1 ? 20 : r > 0.25 ? 10 : 6;
    }
    this.tube([x, y, z], [x, y + h, z], r, n);
    this.disc(x, y + h, z, r, n);
    return this;
  }
  disc(x, y, z, r, n = 14) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832,
        b = ((i + 1) / n) * 6.2832;
      this.tri([x, y, z], [x + Math.cos(b) * r, y, z + Math.sin(b) * r], [x + Math.cos(a) * r, y, z + Math.sin(a) * r], [0, 1, 0], [0, 1, 0], [0, 1, 0]);
    }
    return this;
  }
  bl(x, y, z, w, h, d, pw) {
    const g = this.lod;
    if (Math.max(w, h, d) < 0.25) {
      if (g) return this;
      this.lod = 1;
    }
    this.blob([x, y, z], [w, h, d], 0, 0, pw);
    this.lod = g;
    return this;
  }
  /* a picture from the atlas, standing up and facing +z: r = [u0, v0, u1, v1] */
  pic(x, y, z, w, h, r, glow) {
    const q = this.p,
      a = [x - w / 2, y - h / 2, z],
      b = [x + w / 2, y - h / 2, z],
      c = [x + w / 2, y + h / 2, z],
      d = [x - w / 2, y + h / 2, z],
      n = [0, 0, 1],
      [u0, v0, u1, v1] = r;
    this.p = glow ? 9 : 8;
    this.uv = [
      [u0, v1],
      [u1, v1],
      [u1, v0],
    ];
    this.tri(a, b, c, n, n, n);
    this.uv = [
      [u0, v1],
      [u1, v0],
      [u0, v0],
    ];
    this.tri(a, c, d, n, n, n);
    this.uv = null;
    this.p = q;
    return this;
  }
}
/* atlas places */
export const sg = (n) => {
  const i = SIGNS.indexOf(n),
    u = i < 32 ? 0 : 0.5,
    row = u ? i - 16 : i;
  return [u, row / 32, u + 0.5, (row + 1) / 32];
};
export const IMG = { map: [0.5, 0, 1, 0.125], board: [0.5, 0.125, 1, 0.25], slide: [0.5, 0.25, 1, 0.375], chart: [0.5, 0.375, 1, 0.5] };

/* ---------- the shells ---------- */
function shell(M, o) {
  const { W, L, eave: E, rise: R, over: V = 0.5 } = o,
    X = W / 2 + V,
    Z = L / 2 + V,
    nx = o.nx || 1,
    nz = o.nz || 1;
  const y = (x, z) => {
    if (o.kind === 'vault') return E + R * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / X, 2.1)), 0.72);
    if (o.kind === 'gable') {
      const k = Math.abs(x) / X;
      return E + R * (1 - Math.pow(k, 1.12)) - 0.12 * Math.sin(Math.abs(z / Z) * Math.PI * o.bays) ** 2 * (1 - k) * 0.6;
    }
    if (o.kind === 'sail')
      return E + R * (0.5 + 0.5 * Math.cos((x / X) * 3.1416)) * (0.55 + 0.45 * Math.cos((z / Z) * 3.1416 * nz)) - 0.25 * Math.abs(x / X) ** 3;
    const bx = (X * 2) / nx,
      bz = (Z * 2) / nz,
      u = Math.abs((((x + X) / bx) % 1) - 0.5) * 2,
      v = Math.abs((((z + Z) / bz) % 1) - 0.5) * 2,
      q = (x + X) / bx,
      w = (z + Z) / bz;
    const du = q >= nx ? 1 : u,
      dv = w >= nz ? 1 : v,
      r = Math.min(1, Math.pow(Math.pow(du, 3.2) + Math.pow(dv, 3.2), 1 / 3.2));
    return E + R * (0.42 * (1 - r) + 0.58 * Math.pow(1 - r, 2.3));
  };
  o.y = o.kind === 'flat' ? () => E : o.kind === 'yard' ? () => 14 : y;
  if (o.kind === 'yard') {
    if (!(o.painted && M.lod)) M.lay(3).mat('concrete').b(0, -0.03, 0, W + 0.4, 0.2, L + 0.4);
    if (!(o.painted && M.lod)) M.lay(2).mat(o.floor[0], o.floor[1]).b(0, 0.075, 0, W, 0.03, L);
    if (o.sign) {
      const sw = o.signW || 3,
        [sx, sz] = o.signAt || [0, L / 2 - 0.1];
      M.lay(3).mat('grey', 7);
      [-1, 1].forEach((s) => M.t([sx + s * sw * 0.42, 0, sz - 0.06], [sx + s * sw * 0.42, o.signY + 0.3, sz - 0.06], 0.045, 8));
      M.mat('dark').b(sx, o.signY, sz - 0.02, sw + 0.1, sw / 8 + 0.1, 0.04);
      M.pic(sx, o.signY, sz + 0.01, sw, sw / 8, sg(o.sign), 1);
    }
    return;
  }
  M.lay(0);
  if (o.kind === 'flat') {
    M.mat('panel').b(0, E + 0.12, 0, X * 2, 0.24, Z * 2);
    M.mat('white');
    [-1, 1].forEach((s) => M.b(s * (X - 0.06), E + 0.34, 0, 0.12, 0.22, Z * 2).b(0, E + 0.34, s * (Z - 0.06), X * 2, 0.22, 0.12));
    /* ceiling with lamps */
    M.lay(2).mat('white', 6).b(0, E - 0.03, 0, W - 0.1, 0.03, L - 0.1).mat(COOL, 5);
    for (let i = 0; i < Math.round(W / 3); i++) M.b(-W / 2 + ((i + 0.5) * W) / Math.round(W / 3), E - 0.06, 0, 0.16, 0.03, L * 0.6);
    M.lay(0);
  } else M.mat('cloth', 2).grid(
    (u, v) => {
      const x = (u * 2 - 1) * X,
        z = (v * 2 - 1) * Z;
      return [x, y(x, z), z];
    },
    o.kind === 'peaks' ? 20 * nx : 28,
    o.kind === 'peaks' ? 20 * nz : 32,
    true,
  );
  /* gable ends */
  if (o.kind === 'vault' || o.kind === 'gable')
    [-1, 1].forEach((s) => {
      const N = 24;
      for (let i = 0; i < N; i++) {
        const a = ((i / N) * 2 - 1) * (X - V),
          b = (((i + 1) / N) * 2 - 1) * (X - V),
          z = s * (L / 2),
          n = [0, 0, s];
        M.quad([a, E - 0.05, z], [b, E - 0.05, z], [b, y(b, z) - 0.03, z], [a, y(a, z) - 0.03, z], n);
      }
    });
  /* coloured band and warm light line under the eaves */
  const F = o.fas || 0.34,
    open = o.kind === 'gable' || o.kind === 'vault' || o.kind === 'sail';
  if (o.kind !== 'sail') {
    [-1, 1].forEach((s) => {
      M.mat(o.band).b(s * X, E - F / 2 + 0.02, 0, 0.06, F, Z * 2);
      if (!open) M.b(0, E - F / 2 + 0.02, s * Z, X * 2, F, 0.06);
    });
    if (open) [-1, 1].forEach((s) => M.mat(o.band).b(0, E - F / 2 + 0.02, s * (L / 2 + 0.03), W, F, 0.08));
    M.mat(LAMP, 5);
    [-1, 1].forEach((s) => {
      M.b(s * X, E - F, 0, 0.05, 0.04, Z * 2);
      if (!open) M.b(0, E - F, s * Z, X * 2, 0.04, 0.05);
    });
  }
  if (o.kind === 'peaks')
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const x = -X + ((i + 0.5) * (X * 2)) / nx,
          z = -Z + ((j + 0.5) * (Z * 2)) / nz;
        M.mat('steel', 7).t([x, E + R - 0.3, z], [x, E + R + 0.5, z], 0.07);
        if (o.finial) {
          M.mat('gold', 7);
          for (let k = 0; k < 16; k++) {
            const a = -2.3 + (k / 16) * 4.6,
              b = -2.3 + ((k + 1) / 16) * 4.6;
            M.t([x + Math.sin(a) * 0.26, E + R + 0.82 - Math.cos(a) * 0.26, z], [x + Math.sin(b) * 0.26, E + R + 0.82 - Math.cos(b) * 0.26, z], 0.045, 6);
          }
        }
      }
  /* frame */
  M.lay(1).mat('white', 7);
  const step = o.step || 4,
    nzP = Math.round(L / step),
    nxP = Math.round(W / step);
  for (let j = 0; j <= nzP; j++) [-1, 1].forEach((s) => M.t([(s * W) / 2, 0, -L / 2 + (j * L) / nzP], [(s * W) / 2, E - 0.1, -L / 2 + (j * L) / nzP], 0.065));
  for (let i = 1; i < nxP; i++)
    [-1, 1].forEach((s) => {
      const x = -W / 2 + (i * W) / nxP;
      if (!(s > 0 && o.door && Math.abs(x) < o.door / 2)) M.t([x, 0, (s * L) / 2], [x, E, (s * L) / 2], 0.065);
    });
  [-1, 1].forEach((s) => {
    M.t([(s * W) / 2, E - 0.14, -L / 2], [(s * W) / 2, E - 0.14, L / 2], 0.06);
    M.t([-W / 2, E - 0.14, (s * L) / 2], [W / 2, E - 0.14, (s * L) / 2], 0.06);
  });
  if (o.kind !== 'sail') {
    M.lay(0).mat('steel', 7);
    for (let j = 1; j < nzP; j++) {
      const z = -L / 2 + (j * L) / nzP;
      if (o.kind === 'peaks' || o.kind === 'flat') M.t([-W / 2, E - 0.14, z], [W / 2, E - 0.14, z], 0.05);
      else
        for (let i = 0; i < 14; i++) {
          const a = (((i / 14) * 2 - 1) * W) / 2,
            b = ((((i + 1) / 14) * 2 - 1) * W) / 2;
          M.t([a, y(a, z) - 0.1, z], [b, y(b, z) - 0.1, z], 0.05, 6);
        }
    }
  }
  /* walls: solid | open | window (a clear strip) */
  const wall = (kind, len, put) => {
    if (kind === 'open') return;
    const seg = (a, b, y0, y1) => {
      M.lay(1).mat(o.skin || 'cloth', 1);
      put(a, b, y0, y1);
    };
    if (kind === 'solid') seg(0, len, 0, E);
    if (kind === 'window') {
      seg(0, len, 0, 1.0);
      seg(0, len, 2.2, E);
      const n = Math.round(len / 2);
      for (let i = 0; i <= n; i++) seg(Math.max(0, (i * len) / n - 0.18), Math.min(len, (i * len) / n + 0.18), 1.0, 2.2);
    }
    if (kind === 'low') seg(0, len, 0, 1.0);
  };
  const zq = (s) => (a, b, y0, y1) =>
    M.quad([(s * W) / 2, y0, -L / 2 + a], [(s * W) / 2, y0, -L / 2 + b], [(s * W) / 2, y1, -L / 2 + b], [(s * W) / 2, y1, -L / 2 + a], [s, 0, 0]);
  const w = o.walls;
  wall(w[0], L, zq(-1));
  wall(w[1], L, zq(1));
  wall(w[2], W, (a, b, y0, y1) => M.quad([-W / 2 + a, y0, -L / 2], [-W / 2 + b, y0, -L / 2], [-W / 2 + b, y1, -L / 2], [-W / 2 + a, y1, -L / 2], [0, 0, -1]));
  const D = o.door || 0,
    side = (W - D) / 2,
    fr = (o0) => (a, b, y0, y1) => M.quad([o0 + a, y0, L / 2], [o0 + b, y0, L / 2], [o0 + b, y1, L / 2], [o0 + a, y1, L / 2], [0, 0, 1]);
  if (w[3] !== 'open') {
    wall(w[3], side, fr(-W / 2));
    wall(w[3], side, fr(D / 2));
    M.lay(1).mat(o.skin || 'cloth', 1);
    if (D && E > 2.7) M.quad([-D / 2, 2.6, L / 2], [D / 2, 2.6, L / 2], [D / 2, E, L / 2], [-D / 2, E, L / 2], [0, 0, 1]);
    /* tied curtains */
    if (D && !o.skin)
      [-1, 1].forEach((s) => {
        M.lay(1).mat('cloth', 0);
        M.grid(
          (u, v) => {
            const h = Math.min(E, 2.6) * v,
              p = Math.abs(v - 0.42),
              q = 0.2 + 0.36 * Math.min(1, p * 2.1),
              a = u * 6.2832;
            return [
              s * (D / 2 - q * 0.2) + Math.cos(a) * q * 0.5 * (1 + 0.1 * Math.sin(a * 7)),
              h,
              L / 2 + 0.1 + Math.sin(a) * 0.1 * (1 + 0.2 * Math.sin(a * 7)),
            ];
          },
          36,
          12,
          true,
        );
      });
  }
  /* floor and plinth */
  M.lay(3)
    .mat('wood', 4)
    .b(0, -0.05, 0, W + 0.9, 0.22, L + 0.9);
  M.lay(2)
    .mat(o.floor[0], o.floor[1])
    .b(0, 0.075, 0, W - 0.1, 0.03, L - 0.1);
  /* name board over the entrance */
  if (o.sign) {
    const s = o.signY || (o.kind === 'peaks' || o.kind === 'sail' || o.kind === 'flat' ? E - 0.42 : E + 0.55),
      z = o.kind === 'peaks' || o.kind === 'sail' || o.kind === 'flat' ? Z + 0.14 : L / 2 + 0.16,
      sw = o.signW || 4.4;
    M.lay(o.kind === 'sail' ? 3 : 0)
      .mat('dark')
      .b(0, s, z - 0.03, sw + 0.12, sw / 8 + 0.12, 0.05);
    M.pic(0, s, z + 0.01, sw, sw / 8, sg(o.sign), 1);
  }
}
/* ---------- things ---------- */
const f = 0.09; /* floor height */
export const T = {
  chair:
    (c = 'navy') =>
    (M) => {
      M.mat(c).b(0, 0.45, 0, 0.46, 0.06, 0.46).b(0, 0.76, -0.21, 0.44, 0.44, 0.05);
      M.mat('steel', 7);
      [-1, 1].forEach((a) => [-1, 1].forEach((b) => M.t([a * 0.19, f, b * 0.19], [a * 0.19, 0.44, b * 0.19], 0.016, 6)));
    },
  arm:
    (c = 'sand') =>
    (M) => {
      M.mat(c).bl(0, 0.3, 0, 0.86, 0.36, 0.82, 0.3).bl(0, 0.62, -0.33, 0.86, 0.72, 0.24, 0.3);
      [-1, 1].forEach((s) => M.bl(s * 0.39, 0.42, 0, 0.17, 0.42, 0.8, 0.3));
    },
  sofa:
    (n, c = 'sand') =>
    (M) => {
      const w = n * 0.68;
      M.mat(c).bl(0, 0.24, 0, w + 0.2, 0.32, 0.86, 0.22);
      for (let i = 0; i < n; i++)
        M.bl((i - (n - 1) / 2) * 0.68, 0.46, 0.05, 0.67, 0.2, 0.7, 0.3).bl((i - (n - 1) / 2) * 0.68, 0.72, -0.3, 0.66, 0.5, 0.24, 0.3);
      [-1, 1].forEach((s) => M.bl(s * (w / 2 + 0.06), 0.4, 0, 0.18, 0.44, 0.86, 0.3));
    },
  cushion:
    (n, c = 'green') =>
    (M) => {
      for (let i = 0; i < n; i++)
        M.mat(c)
          .bl((i - (n - 1) / 2) * 0.82, 0.2, 0, 0.8, 0.22, 0.72, 0.3)
          .bl((i - (n - 1) / 2) * 0.82, 0.48, -0.32, 0.78, 0.42, 0.2, 0.35);
      M.mat('gold').b(0, 0.31, 0.02, n * 0.82, 0.012, 0.03);
    },
  table:
    (w, d, h = 0.74, c = 'oak') =>
    (M) => {
      M.mat(c, 4).b(0, h, 0, w, 0.045, d);
      M.mat('steel', 7);
      [-1, 1].forEach((a) => [-1, 1].forEach((b) => M.t([a * (w / 2 - 0.08), f, b * (d / 2 - 0.08)], [a * (w / 2 - 0.08), h, b * (d / 2 - 0.08)], 0.022, 6)));
    },
  desk:
    (w = 1.5, n = 1) =>
    (M) => {
      M.mat('oak', 4).b(0, 0.74, 0, w, 0.05, 0.7);
      M.mat('white').b(0, 0.42, 0.3, w - 0.06, 0.62, 0.04);
      [-1, 1].forEach((s) => M.b(s * (w / 2 - 0.03), 0.4, 0, 0.05, 0.66, 0.66));
      for (let i = 0; i < n; i++) M.at((i - (n - 1) / 2) * (w / n), 0, 0, T.laptop, 0.765);
    },
  laptop: (M) => {
    M.mat('dark').b(0, 0.012, 0, 0.36, 0.02, 0.25).b(0, 0.13, 0.14, 0.36, 0.23, 0.015);
    M.mat([0.35, 0.75, 1.1], 5).b(0, 0.13, 0.13, 0.33, 0.2, 0.004);
  },
  counter:
    (w, c = 'white', top = 'oak') =>
    (M) => {
      M.mat(c).b(0, 0.56, 0, w, 0.94, 0.55);
      M.mat(top, 4).b(0, 1.06, 0.03, w + 0.1, 0.06, 0.7);
      M.mat(LAMP, 5).b(0, 0.16, 0.285, w - 0.1, 0.03, 0.015);
    },
  bed: (M) => {
    M.mat('steel', 7);
    [-1, 1].forEach((a) => [-1, 1].forEach((b) => M.t([a * 0.34, f + 0.08, b * 0.85], [a * 0.34, 0.6, b * 0.85], 0.022, 6)));
    M.b(0, 0.6, 0, 0.82, 0.05, 2.0);
    [-1, 1].forEach((s) => {
      M.t([s * 0.44, 0.86, -0.6], [s * 0.44, 0.86, 0.45], 0.014, 6);
      for (let i = 0; i < 4; i++) M.t([s * 0.44, 0.62, -0.6 + i * 0.35], [s * 0.44, 0.86, -0.6 + i * 0.35], 0.01, 5);
    });
    M.mat('black');
    [-1, 1].forEach((a) => [-1, 1].forEach((b) => M.bl(a * 0.34, 0.14, b * 0.85, 0.06, 0.13, 0.13, 0.7)));
    M.mat('white').bl(0, 0.71, 0, 0.8, 0.2, 1.96, 0.25).bl(0, 0.84, -0.74, 0.58, 0.16, 0.38, 0.45);
    M.mat('sky').bl(0, 0.75, 0.35, 0.83, 0.18, 1.2, 0.2);
  },
  iv: (M) => {
    M.mat('steel', 7).t([0, f, 0], [0, 2.0, 0], 0.014, 6).t([-0.13, 1.98, 0], [0.13, 1.98, 0], 0.01, 6);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257;
      M.t([0, 0.16, 0], [Math.cos(a) * 0.27, 0.11, Math.sin(a) * 0.27], 0.013, 5);
    }
    M.mat('ice').bl(-0.12, 1.8, 0, 0.12, 0.26, 0.05, 0.4).bl(0.12, 1.83, 0, 0.1, 0.2, 0.05, 0.4);
  },
  vitals: (M) => {
    M.mat('pale').cyl(0, f, 0, 0.24, 0.05).t([0, 0.1, 0], [0, 1.12, 0], 0.024, 8);
    M.mat('white').b(0, 1.28, 0, 0.36, 0.3, 0.13).b(0, 0.85, 0, 0.32, 0.08, 0.26);
    M.mat('black').b(0, 1.29, 0.068, 0.31, 0.22, 0.004);
    [
      [0.35, 1.5, 0.6],
      [1.4, 1.1, 0.25],
      [0.3, 0.9, 1.6],
    ].forEach((c, i) => {
      M.mat(c, 5);
      for (let k = 0; k < 7; k++) M.b(-0.12 + k * 0.035, 1.35 - i * 0.065 + (k % 3 === 1 ? 0.018 : 0), 0.072, 0.034, 0.006, 0.003);
    });
  },
  cabinet:
    (w, h, c = 'white') =>
    (M) => {
      M.mat(c).b(0, h / 2 + f, 0, w, h, 0.42);
      const n = Math.round(w / 0.5);
      M.mat('grey');
      for (let i = 1; i < n; i++) M.b(-w / 2 + (i * w) / n, h / 2 + f, 0.212, 0.008, h - 0.06, 0.004);
      for (let i = 0; i < n; i++) M.mat('steel', 7).b(-w / 2 + ((i + 0.85) * w) / n, h / 2 + f, 0.225, 0.015, 0.16, 0.02);
    },
  shelf:
    (w, h, fill, c = 'oak') =>
    (M) => {
      M.mat(c, 4);
      [-1, 1].forEach((s) => M.b(s * (w / 2 - 0.02), h / 2 + f, 0, 0.04, h, 0.34));
      M.b(0, h / 2 + f, -0.16, w, h, 0.02);
      const n = Math.round(h / 0.4);
      for (let j = 0; j <= n; j++) M.mat(c, 4).b(0, f + 0.02 + (j * (h - 0.04)) / n, 0, w, 0.03, 0.34);
      for (let j = 0; j < n; j++) {
        const y = f + 0.035 + (j * (h - 0.04)) / n;
        let x = -w / 2 + 0.07,
          i = j * 7;
        while (x < w / 2 - 0.1) {
          const r = Math.abs(Math.sin(i * 12.99) * 43758.5) % 1,
            r2 = Math.abs(Math.sin(i * 78.2) * 43758.5) % 1;
          i++;
          if (fill === 'books') {
            const q = 0.035 + r * 0.03;
            M.mat([C.green, C.navy, C.plum, C.gold, C.dark, C.cream][Math.floor(r2 * 6)]).b(
              x + q / 2,
              y + 0.125 + r2 * 0.025,
              0.01,
              q - 0.004,
              0.24 + r2 * 0.05,
              0.2,
            );
            x += q;
          } else if (fill === 'shoes') {
            M.mat([C.dark, C.sand, C.wood, C.pale, C.navy][Math.floor(r2 * 5)])
              .bl(x + 0.05, y + 0.05, 0.02, 0.09, 0.08, 0.26, 0.6)
              .bl(x + 0.15, y + 0.05, 0.02, 0.09, 0.08, 0.26, 0.6);
            x += 0.27;
          } else {
            M.mat([C.white, C.sky, C.red, C.pale, C.leaf, C.orange][Math.floor(r2 * 6)]).b(x + 0.08, y + 0.08 + r * 0.05, 0, 0.14, 0.15 + r * 0.1, 0.2);
            x += 0.17;
          }
        }
      }
    },
  ac: (M) => {
    M.mat('white').bl(0, 0, 0, 1.24, 0.36, 0.3, 0.28);
    M.mat('black').b(0, -0.135, 0.13, 1.06, 0.035, 0.1);
    M.mat([0.3, 1.4, 0.8], 5).b(0.44, 0.04, 0.152, 0.1, 0.02, 0.01);
  },
  tower: (M) => {
    M.mat('white').b(0, 1.02, 0, 0.6, 1.86, 0.42);
    M.mat('dark');
    for (let i = 0; i < 6; i++) M.b(0, 1.62 + i * 0.045, 0.212, 0.48, 0.018, 0.01);
    M.mat('grey').b(0, 0.42, 0.212, 0.46, 0.5, 0.008);
    M.mat([0.3, 1.4, 0.8], 5).b(0, 1.45, 0.214, 0.14, 0.03, 0.01);
  },
  mist: (M) => {
    M.mat('white').cyl(0, 0, 0, 0.28, 0.08).t([0, 0, 0], [0, 1.9, 0], 0.04, 8);
    M.mat('dark');
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * 6.2832,
        b = ((i + 1) / 18) * 6.2832;
      [0.4, 0.27, 0.13].forEach((r) => M.t([Math.cos(a) * r, 2.1 + Math.sin(a) * r, 0.1], [Math.cos(b) * r, 2.1 + Math.sin(b) * r, 0.1], 0.012, 5));
    }
    for (let i = 0; i < 4; i++) {
      const a = i * 1.571 + 0.5;
      M.mat('sky').b(Math.cos(a) * 0.19, 2.1 + Math.sin(a) * 0.19, 0.05, 0.2 + 0.08 * Math.abs(Math.cos(a)), 0.2 + 0.08 * Math.abs(Math.sin(a)), 0.02);
    }
    M.mat('dark').bl(0, 2.1, 0.0, 0.2, 0.2, 0.3, 0.6);
    M.mat('sky').cyl(0.0, 0.08, 0, 0.2, 0.4);
  },
  ring: (r) => (M) => {
    M.mat(LAMP, 5);
    for (let k = 0; k < 36; k++) {
      const a = (k / 36) * 6.2832,
        b = ((k + 1) / 36) * 6.2832;
      M.t([Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(b) * r, 0, Math.sin(b) * r], 0.045, 6);
      if (r > 0.9) M.t([Math.cos(a) * r * 0.6, 0.25, Math.sin(a) * r * 0.6], [Math.cos(b) * r * 0.6, 0.25, Math.sin(b) * r * 0.6], 0.04, 6);
    }
    M.mat('steel', 7);
    for (let k = 0; k < 3; k++) M.t([Math.cos(k * 2.09) * r, 0, Math.sin(k * 2.09) * r], [0, 1.1, 0], 0.008, 4);
  },
  bar: (n) => (M) => {
    M.mat('white').b(0, 0.03, 0, n + 0.05, 0.05, 0.15);
    M.mat(COOL, 5).b(0, 0, 0, n, 0.02, 0.12);
    M.mat('steel', 7)
      .t([-n / 3, 0.05, 0], [-n / 3, 0.7, 0], 0.007, 4)
      .t([n / 3, 0.05, 0], [n / 3, 0.7, 0], 0.007, 4);
  },
  cooler: (M) => {
    M.mat('white').b(0, 0.6, 0, 0.36, 1.02, 0.36);
    M.mat('sky').cyl(0, 1.12, 0, 0.14, 0.34).t([0, 1.1, 0], [0, 1.12, 0], 0.1);
    M.mat('red').b(-0.07, 0.86, 0.19, 0.04, 0.05, 0.04);
    M.mat('blue').b(0.07, 0.86, 0.19, 0.04, 0.05, 0.04);
  },
  water: (nx, nz, ny) => (M) => {
    M.mat('card', 4).b(0, 0.13, 0, nx * 0.42 + 0.06, 0.12, nz * 0.3 + 0.06);
    for (let j = 0; j < ny; j++) M.mat('ice', 11).b(0, 0.31 + j * 0.24, 0, nx * 0.42 - (j % 2) * 0.02, 0.23, nz * 0.3 - (j % 2) * 0.02);
  },
  boxes:
    (nx, ny, c = 'card') =>
    (M) => {
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) {
          const o = (j % 2) * 0.03;
          M.mat(c).b((i - (nx - 1) / 2) * 0.46 + o, f + 0.16 + j * 0.31, 0, 0.44, 0.3, 0.36);
          M.mat('cream')
            .b((i - (nx - 1) / 2) * 0.46 + o, f + 0.16 + j * 0.31, 0.182, 0.18, 0.12, 0.004)
            .b((i - (nx - 1) / 2) * 0.46 + o, f + 0.312 + j * 0.31, 0, 0.07, 0.003, 0.36);
        }
    },
  chest: (M) => {
    M.mat('blue').b(0, 0.42, 0, 1.3, 0.62, 0.66);
    M.mat('white').b(0, 0.75, 0, 1.36, 0.05, 0.72);
    M.mat('ice');
    for (let i = 0; i < 26; i++) M.bl(-0.56 + ((i * 0.37) % 1.12), 0.79 + (i % 3) * 0.02, -0.24 + ((i * 0.23) % 0.5), 0.12, 0.09, 0.11, 0.3);
    for (let i = 0; i < 9; i++) {
      const x = -0.5 + (i % 5) * 0.25,
        z = -0.12 + Math.floor(i / 5) * 0.26;
      M.mat('sky').cyl(x, 0.78, z, 0.034, 0.17, 8);
      M.mat('blue').cyl(x, 0.95, z, 0.02, 0.03, 8);
    }
  },
  juice: (n) => (M) => {
    for (let i = 0; i < n * 3; i++)
      M.mat([C.orange, C.red, C.leaf][Math.floor(i / n)]).b(((i % n) - (n - 1) / 2) * 0.08, 0.075, (Math.floor(i / n) - 1) * 0.11, 0.055, 0.15, 0.05);
  },
  bin: (c) => (M) => {
    M.mat(c).cyl(0, f, 0, 0.2, 0.72);
    M.mat('black').cyl(0, f + 0.72, 0, 0.21, 0.05);
  },
  plant: (M) => {
    M.mat('pale').cyl(0, f, 0, 0.2, 0.42);
    M.mat('leaf');
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4,
        r = 0.14 + (i % 4) * 0.09,
        h = 0.85 + ((i * 7) % 5) * 0.13;
      M.bl(Math.cos(a) * r, h, Math.sin(a) * r, 0.13 + 0.16 * Math.abs(Math.cos(a)), 0.6, 0.13 + 0.16 * Math.abs(Math.sin(a)), 0.9);
    }
  },
  queue:
    (n, d = 1.4) =>
    (M) => {
      for (let i = 0; i < n; i++) {
        M.mat('steel', 7)
          .cyl(0, 0.03, i * d, 0.15, 0.03)
          .t([0, 0, i * d], [0, 0.98, i * d], 0.024, 8);
        if (i < n - 1) M.mat('blue').b(0, 0.9, (i + 0.5) * d, 0.008, 0.05, d);
      }
    },
  speaker: (M) => {
    M.mat('steel', 7).t([0, f, 0], [0, 1.6, 0], 0.02, 6);
    for (let i = 0; i < 3; i++) M.t([0, 0.55, 0], [Math.cos(i * 2.09) * 0.36, f, Math.sin(i * 2.09) * 0.36], 0.013, 5);
    M.mat('black').b(0, 1.88, 0, 0.34, 0.6, 0.3);
    M.mat('grey').b(0, 1.88, 0.152, 0.28, 0.52, 0.006);
  },
  mic: (M) => {
    M.mat('black')
      .cyl(0, f, 0, 0.14, 0.03)
      .t([0, 0.1, 0], [0, 1.35, 0], 0.011, 6)
      .t([0, 1.35, 0], [0, 1.5, 0.2], 0.01, 6)
      .bl(0, 1.52, 0.23, 0.06, 0.06, 0.1, 0.8);
  },
  wheelchair: (M) => {
    M.mat('navy').b(0, 0.52, 0, 0.44, 0.05, 0.42).b(0, 0.8, -0.21, 0.44, 0.5, 0.04);
    M.mat('black');
    [-1, 1].forEach((s) => {
      for (let k = 0; k < 20; k++) {
        const a = (k / 20) * 6.2832,
          b = ((k + 1) / 20) * 6.2832;
        M.t([s * 0.28, 0.4 + Math.sin(a) * 0.3, -0.08 + Math.cos(a) * 0.3], [s * 0.28, 0.4 + Math.sin(b) * 0.3, -0.08 + Math.cos(b) * 0.3], 0.018, 5);
      }
    });
    M.mat('steel', 7);
    [-1, 1].forEach((s) => {
      for (let k = 0; k < 6; k++) M.t([s * 0.28, 0.4, -0.08], [s * 0.28, 0.4 + Math.sin(k * 1.05) * 0.29, -0.08 + Math.cos(k * 1.05) * 0.29], 0.005, 4);
      M.t([s * 0.23, 0.72, -0.2], [s * 0.23, 0.72, 0.2], 0.014, 6)
        .t([s * 0.21, 0.5, 0.2], [s * 0.19, 0.16, 0.46], 0.013, 6)
        .t([s * 0.23, 1.05, -0.21], [s * 0.23, 1.02, -0.36], 0.014, 6);
      M.bl(s * 0.19, 0.16, 0.36, 0.04, 0.13, 0.13, 0.7).b(s * 0.12, 0.17, 0.5, 0.16, 0.015, 0.14);
    });
  },
  bag:
    (c, h = 0.66) =>
    (M) => {
      M.mat(c).bl(0, h / 2 + 0.14, 0, 0.44, h, 0.26, 0.18);
      M.mat('dark');
      [-1, 1].forEach((s) => M.t([s * 0.11, h + 0.12, -0.05], [s * 0.11, h + 0.36, -0.05], 0.009, 5));
      M.t([-0.11, h + 0.36, -0.05], [0.11, h + 0.36, -0.05], 0.012, 5);
      for (let i = 0; i < 4; i++) M.b(-0.15 + i * 0.1, h / 2 + 0.14, 0.131, 0.012, h - 0.12, 0.008);
    },
  tv: (w, r) => (M) => {
    M.mat('black').b(0, 0, 0, w + 0.06, w / 2 + 0.06, 0.05);
    M.pic(0, 0, 0.03, w, w / 2, r, 1);
  },
  stand:
    (w, r, y = 1.75) =>
    (M) => {
      M.mat('black')
        .t([0, f, -0.06], [0, y, -0.06], 0.035, 8)
        .b(0, f + 0.02, 0, w * 0.5, 0.03, 0.5);
      M.at(0, 0, 0, T.tv(w, r), y);
    },
  part:
    (w, h = 1.9, c = 'pale') =>
    (M) => {
      M.mat(c, 1).b(0, h / 2 + f + 0.1, 0, w, h - 0.1, 0.04);
      M.mat('steel', 7);
      [-1, 1].forEach((s) => M.t([(s * w) / 2, f, 0], [(s * w) / 2, h + f + 0.06, 0], 0.022, 6).b((s * w) / 2, f + 0.02, 0, 0.05, 0.03, 0.4));
      M.t([-w / 2, h + f + 0.05, 0], [w / 2, h + f + 0.05, 0], 0.018, 6);
    },
  oxygen: (M) => {
    [0, 0.24].forEach((x) => {
      M.mat('leaf').cyl(x, f, 0, 0.1, 1.1).bl(x, 1.2, 0, 0.2, 0.2, 0.2, 0.9);
      M.mat('steel', 7).cyl(x, 1.27, 0, 0.03, 0.12, 8);
    });
  },
  buffet: (n) => (M) => {
    const w = n * 0.72;
    M.mat('white').b(0, 0.46, 0, w, 0.74, 0.76);
    M.mat('oak', 4).b(0, 0.86, 0, w + 0.08, 0.05, 0.86);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.72;
      M.mat('steel', 7).b(x, 0.97, 0, 0.58, 0.16, 0.4);
      if (i % 3 === 1) M.mat([C.orange, C.leaf, C.cream, C.red][i % 4]).bl(x, 1.05, 0, 0.5, 0.1, 0.33, 0.35);
      else
        M.mat('steel', 7)
          .bl(x, 1.06, 0, 0.56, 0.3, 0.38, 0.4)
          .t([x - 0.06, 1.23, 0], [x + 0.06, 1.23, 0], 0.012, 6);
    }
    M.mat('steel', 7);
    [-1, 0, 1].forEach((s) => M.t([((s * w) / 2) * 0.97, 0.88, 0], [((s * w) / 2) * 0.97, 1.5, 0], 0.014, 6));
    M.mat('ice').b(0, 1.51, 0.08, w, 0.015, 0.44);
    M.mat(LAMP, 5).b(0, 1.49, 0, w - 0.1, 0.015, 0.05);
  },
  urns: (M) => {
    [-0.55, 0, 0.55].forEach((x, i) => {
      M.mat('steel', 7).cyl(x, 0.9, 0, 0.17, 0.44).bl(x, 1.35, 0, 0.32, 0.14, 0.32, 0.8);
      M.mat('black').b(x, 0.98, 0.19, 0.04, 0.05, 0.07);
    });
    M.mat('white');
    for (let i = 0; i < 16; i++) M.cyl(-0.9 - (i % 4) * 0.1, 0.9 + Math.floor(i / 8) * 0.1, -0.1 + (Math.floor(i / 4) % 2) * 0.12, 0.038, 0.09, 8);
  },
  plates: (M) => {
    M.mat('white');
    [0, 0.28].forEach((x) => {
      for (let i = 0; i < 9; i++) M.cyl(x, i * 0.018, 0, 0.12, 0.012, 14);
    });
  },
  fridge: (M) => {
    M.mat('white').b(0, 1.06, 0, 0.74, 1.94, 0.66);
    M.mat('ice').b(0, 1.14, 0.332, 0.62, 1.6, 0.006);
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 6; i++) M.mat([C.sky, C.orange, C.red, C.leaf][(i + j * 2) % 4]).cyl(-0.25 + i * 0.1, 0.42 + j * 0.31, 0.35, 0.035, 0.2, 7);
    M.mat(COOL, 5).b(0, 1.98, 0.335, 0.6, 0.05, 0.01);
  },
  mihrab: (M) => {
    M.mat('cream').b(0, 1.75, -0.12, 3.4, 3.4, 0.12);
    M.mat('green', 0);
    const N = 18;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * 3.1416,
        b = ((i + 1) / N) * 3.1416,
        q = (t) => [Math.cos(t) * 0.8, 1.9 + Math.sin(t) * 1.05, -0.05];
      M.tri([0, 1.9, -0.05], q(a), q(b), [0, 0, 1], [0, 0, 1], [0, 0, 1]);
      M.mat('gold', 7)
        .t([Math.cos(a) * 0.88, 1.9 + Math.sin(a) * 1.15, 0], [Math.cos(b) * 0.88, 1.9 + Math.sin(b) * 1.15, 0], 0.05, 6)
        .mat('green');
    }
    M.b(0, 1.0, -0.055, 1.6, 1.82, 0.012);
    M.mat('gold', 7);
    [-1, 1].forEach((s) => M.t([s * 0.88, f, 0], [s * 0.88, 1.9, 0], 0.05, 8).t([s * 1.62, f, -0.04], [s * 1.62, 3.4, -0.04], 0.03, 6));
    M.t([-1.62, 3.4, -0.04], [1.62, 3.4, -0.04], 0.03, 6);
    M.pic(0, 3.16, -0.05, 2.6, 0.325, sg('qibla'));
    M.mat(LAMP, 5).b(0, 3.46, 0.02, 3.2, 0.03, 0.05);
  },
  minbar: (M) => {
    for (let i = 0; i < 4; i++) M.mat('wood', 4).b(0, f + 0.13 * (i + 1), 0.9 - i * 0.32, 0.86, 0.26 * (i + 1), 0.32);
    M.b(0, 1.3, -0.3, 0.86, 0.06, 0.5).b(0, 1.75, -0.55, 0.86, 1.3, 0.05);
    [-1, 1].forEach((s) => {
      M.mat('wood', 4)
        .b(s * 0.44, 0.9, 0.3, 0.05, 1.0, 1.6)
        .b(s * 0.44, 1.75, -0.3, 0.05, 1.3, 0.5);
      M.mat('gold', 7).t([s * 0.44, 1.42, 1.1], [s * 0.44, 1.42, -0.5], 0.025, 6);
    });
    M.mat('green').bl(0, 1.38, -0.28, 0.76, 0.12, 0.42, 0.3);
  },
  lectern: (M) => {
    M.mat('wood', 4).b(0, 0.6, 0, 0.6, 1.02, 0.42).b(0, 1.14, 0.02, 0.7, 0.05, 0.52);
    M.mat('gold', 7).b(0, 0.7, 0.214, 0.4, 0.02, 0.006).b(0, 0.6, 0.214, 0.4, 0.02, 0.006);
    M.mat('black').t([0.1, 1.15, -0.05], [0.04, 1.45, -0.12], 0.008, 5).bl(0.04, 1.47, -0.13, 0.05, 0.05, 0.08, 0.8);
  },
  rahle: (M) => {
    M.mat('wood', 4).b(0, 0.25, 0, 0.44, 0.03, 0.3).b(-0.18, 0.16, 0, 0.03, 0.2, 0.28).b(0.18, 0.16, 0, 0.03, 0.2, 0.28);
    M.mat('green').b(0, 0.28, 0, 0.3, 0.035, 0.22);
  },
  truck: (M) => {
    M.mat('white').b(0, 1.75, -0.7, 2.2, 2.1, 4.4).b(0, 1.25, 2.3, 2.1, 1.5, 1.3).bl(0, 2.0, 2.15, 2.08, 0.7, 1.3, 0.25);
    M.mat('black').b(0, 1.72, 2.965, 1.8, 0.62, 0.02);
    [-1, 1].forEach((s) => {
      M.b(s * 1.06, 1.72, 2.35, 0.01, 0.5, 0.7);
      [2.2, -1.9].forEach((z) => {
        M.mat('black').t([s * 0.75, 0.46, z], [s * 1.12, 0.46, z], 0.46, 18);
        M.mat('steel', 7)
          .t([s * 1.1, 0.46, z], [s * 1.135, 0.46, z], 0.22, 12)
          .mat('black');
      });
    });
    M.mat([2, 1.9, 1.6], 5);
    [-1, 1].forEach((s) => M.b(s * 0.8, 0.95, 2.96, 0.26, 0.16, 0.02));
  },
  ambulance: (M) => {
    T.truck(M);
    M.mat('red');
    [-1, 1].forEach((s) => M.b(s * 1.106, 1.35, -0.7, 0.012, 0.28, 4.4));
    [-1, 1].forEach((s) => M.at(s * 1.112, -0.7, s * 90, (Q) => crescent(Q, 0, 2.15, 0, 0.42)));
    M.mat([2.2, 0.15, 0.15], 5).b(-0.45, 2.42, 2.2, 0.7, 0.14, 0.25);
    M.mat([0.2, 0.5, 2.4], 5).b(0.45, 2.42, 2.2, 0.7, 0.14, 0.25);
  },
};
export function crescent(M, x, y, z, r) {
  M.mat('red');
  const N = 26;
  for (let i = 0; i < N; i++) {
    const q = (t) => {
        const a = 0.75 + t * (6.2832 - 1.5);
        return [
          [x + Math.cos(a) * r, y + Math.sin(a) * r, z],
          [x + r * 0.26 + Math.cos(a) * r * 0.76, y + Math.sin(a) * r * 0.78, z],
        ];
      },
      a = q(i / N),
      b = q((i + 1) / N),
      n = [0, 0, 1];
    M.tri(a[0], b[0], b[1], n, n, n);
    M.tri(a[0], b[1], a[1], n, n, n);
  }
}
export const acs = (M, o, zs, y) => zs.forEach((z) => [-1, 1].forEach((s) => M.lay(1).at(s * (o.W / 2 - 0.2), z, -s * 90, T.ac, y || o.eave - 0.45)));
export const cond = (M, o, zs) =>
  zs.forEach((z) =>
    [-1, 1].forEach((s) =>
      M.lay(3).at(s * (o.W / 2 + 0.7), z, s * 90, (Q) => {
        Q.mat('pale').b(0, 0.5, 0, 1.0, 0.86, 0.44);
        Q.mat('dark').b(-0.12, 0.52, 0.224, 0.6, 0.62, 0.01);
        Q.mat('grey');
        for (let i = 0; i < 6; i++) Q.b(-0.12, 0.27 + i * 0.1, 0.232, 0.6, 0.02, 0.01);
      }),
    ),
  );

/* ---------- the nine tents ---------- */
export const TENTS: readonly SharedType[] = [
  {
    id: 'prayer',
    cut: 3.7,
    o: {
      W: 28,
      L: 20,
      nx: 3,
      nz: 2,
      kind: 'peaks',
      eave: 4.2,
      rise: 5,
      band: 'green',
      walls: ['open', 'open', 'solid', 'open'],
      floor: ['green', 3],
      sign: 'prayer',
      signW: 6.4,
      finial: 1,
      step: 5,
    },
    lights: [
      [-9.6, 4.6, -5],
      [0, 4.6, -5],
      [9.6, 4.6, -5],
      [-9.6, 4.6, 5],
      [0, 4.6, 5],
      [9.6, 4.6, 5],
    ],
    parts: [
      ['mihrab', [0, 2.2, -9.6]],
      ['minbar', [3.1, 1.7, -8.9]],
      ['saf', [-5, 0.15, -2]],
      ['sound', [-11.6, 2, -8.4]],
      ['cooling', [13.2, 1.4, -2]],
      ['quran', [-13.2, 1.2, 3]],
      ['women', [8.6, 1.6, 5]],
      ['shoes', [-7, 0.8, 9.4]],
    ],
    eye: { x: -1.5, y: 2.2, z: 9.2, a: -0.08, b: 0.06 },
    make(M) {
      M.lay(2);
      M.at(0, -9.75, 0, T.mihrab);
      M.at(3.1, -8.6, 0, T.minbar);
      M.at(-1.5, -8.9, 0, T.mic);
      [-1, 1].forEach((s) => {
        M.at(s * 11.6, -8.4, 0, T.speaker);
        M.at(s * 13.2, 1, -s * 90, T.speaker);
        [-5.6, -2].forEach((z) => M.at(s * 13.3, z, -s * 90, T.tower));
        M.at(s * 7.5, 9.4, 0, T.shelf(6, 0.85, 'shoes'));
      });
      [2.6, 4.4].forEach((z) => M.at(-13.4, z, 90, T.shelf(1.6, 1.6, 'books')));
      for (let i = 0; i < 6; i++) M.at(-10.6 + i * 1.1, -7.8, 0, T.rahle);
      for (let i = 0; i < 3; i++) M.at(5.5 + i * 2.8, 3.6, 0, T.part(2.7, 1.8, 'cream'));
      for (let i = 0; i < 2; i++) M.at(4.1, 5 + i * 2.6, 90, T.part(2.5, 1.8, 'cream'));
      [-9.6, 0, 9.6].forEach((x) => [-5, 5].forEach((z) => M.at(x, z, 0, T.ring(1.25), 4.4)));
      M.lay(3);
      [-1, 1].forEach((s) => {
        M.at(s * 15.6, 9.2, s * 30, T.mist);
        M.at(s * 15.2, 5, s * 90, T.cooler);
      });
    },
  },
  {
    id: 'medical',
    o: {
      W: 10,
      L: 16,
      kind: 'vault',
      eave: 2.7,
      rise: 2.1,
      band: 'red',
      walls: ['solid', 'solid', 'solid', 'solid'],
      door: 2.8,
      floor: ['pale', 6],
      sign: 'medical',
      signW: 3.6,
      signY: 3.3,
    },
    lights: [
      [0, 4, -6],
      [0, 4, -2],
      [0, 4, 2],
      [0, 4, 6],
    ],
    cool: 1,
    parts: [
      ['triage', [-2.6, 1.2, 5.2]],
      ['beds', [-3.4, 0.9, -1]],
      ['iv', [-4.4, 1.9, -1.9]],
      ['monitor', [4.3, 1.4, -1.7]],
      ['oxygen', [4.4, 1.2, -7.3]],
      ['medicine', [0, 1.6, -7.6]],
      ['cooling', [4.7, 2.3, 1], [5.8, 0.9, -3]],
      ['wheelchairs', [3.8, 0.8, 6.6]],
    ],
    eye: { x: 0.9, y: 1.95, z: 4.2, a: 0.22, b: -0.08 },
    make(M) {
      const o = this.o;
      M.lay(2);
      [-5.4, -2.6, 0.2, 3].forEach((z) =>
        [-1, 1].forEach((s) => {
          M.at(s * 3.75, z, -s * 90, T.bed);
          M.at(s * 4.5, z - 0.75, 0, T.iv);
          M.at(s * 4.45, z + 0.72, -s * 90, T.vitals);
          M.at(s * 3.6, z + 1.4, 0, T.part(2.4, 1.9, 'sky'));
        }),
      );
      M.at(-2.6, 5.4, 0, T.counter(2.6));
      M.at(-2.6, 4.75, 180, T.chair('teal'));
      M.at(-3.2, 5.45, 180, T.laptop, 1.09);
      M.pic(-2.6, 0.62, 5.69, 2.0, 0.25, sg('triage'));
      M.at(-0.9, -7.7, 0, T.cabinet(1.6, 2.0));
      M.at(0.9, -7.7, 0, T.shelf(1.6, 2.0, 'goods', 'white'));
      M.at(4.3, -7.4, 0, T.oxygen);
      M.at(-4.2, -7.5, 0, T.tower);
      [0, 0.95].forEach((x) => M.at(3 + x, 6.6, 200, T.wheelchair));
      [0, 0.6, 1.2].forEach((x) => M.at(1.9 + x, 4.9, 0, T.chair('teal')));
      M.at(4.6, 5.6, -90, T.stand(1.4, IMG.chart, 1.75));
      acs(M, o, [-4, 1, 5], 2.3);
      [-5.5, -1.5, 2.5, 6].forEach((z) => M.at(0, z, 90, T.bar(2.4), 4.0));
      M.lay(0).at(0, 8.09, 0, (Q) => crescent(Q, 0, 4.12, 0, 0.36));
      [-1, 1].forEach((s) => M.lay(1).at(s * 5.02, -5, s * 90, (Q) => crescent(Q, 0, 1.5, 0, 0.75)));
      cond(M, o, [-3, 4]);
      M.lay(3);
      [-1, 1].forEach((s) => {
        M.at(s * 3.3, 9.6, s * 12, T.mist);
      });
      M.at(8.2, 3.2, 8, T.ambulance);
    },
  },
  {
    id: 'lost',
    o: {
      W: 12,
      L: 9,
      nx: 2,
      nz: 1,
      kind: 'peaks',
      eave: 3,
      rise: 3,
      band: 'blue',
      walls: ['solid', 'solid', 'solid', 'open'],
      floor: ['pale', 6],
      sign: 'lost',
      signW: 5.6,
      step: 4,
    },
    lights: [
      [-3, 3.2, 0],
      [3, 3.2, 0],
      [0, 3, 3],
    ],
    cool: 1,
    parts: [
      ['desk', [-1.5, 1.3, 0.2]],
      ['scan', [0.7, 1.3, 0.35]],
      ['bigmap', [-2.6, 2.1, -4.3]],
      ['screen', [2.6, 2.2, -4.3]],
      ['waiting', [4.6, 0.8, 1.4]],
      ['wheelchairs', [-4.9, 0.8, 2.6]],
      ['cooling', [5.7, 2.5, -2], [6.8, 0.9, -2]],
      ['water', [5.4, 1.1, 3.6]],
    ],
    eye: { x: 1.9, y: 1.9, z: 4.1, a: 0.2, b: -0.05 },
    make(M) {
      const o = this.o;
      M.lay(2);
      M.at(-0.6, 0, 0, T.counter(6, 'blue'));
      M.pic(-0.6, 0.6, 0.29, 4.0, 0.5, sg('nusuk'));
      [-3, -1.4, 0.2, 1.8].forEach((x, i) => {
        M.at(x, -0.05, 180, T.laptop, 1.09);
        M.at(x, -0.85, 0, T.chair('navy'));
        if (i % 2)
          M.at(
            x + 0.55,
            0.12,
            0,
            (Q) => {
              Q.mat('dark').b(0, 0.05, 0, 0.16, 0.1, 0.22);
              Q.mat([0.3, 1.6, 0.8], 5).b(0, 0.102, 0, 0.12, 0.005, 0.16);
              Q.mat('white').b(0.24, 0.012, 0, 0.09, 0.008, 0.14);
            },
            1.09,
          );
      });
      M.mat('steel', 7).b(-2.7, 2.0, -4.4, 4.5, 2.35, 0.05);
      M.pic(-2.7, 2.0, -4.36, 4.4, 2.2, IMG.map, 0);
      M.at(2.6, -4.2, 0, T.stand(2.9, IMG.board, 2.05));
      for (let i = 0; i < 4; i++) {
        M.at(5.3, -0.2 + i * 0.62, -90, T.chair('teal'));
        M.at(4.2, -0.2 + i * 0.62, 90, T.chair('teal'));
      }
      [0, 0.95].forEach((x) => M.at(-5.3 + x, 2.7, 20, T.wheelchair));
      M.at(5.5, 3.7, -90, T.cooler);
      M.at(-5.4, -3.8, 45, T.plant);
      M.at(5.4, -3.9, -45, T.plant);
      acs(M, o, [-2.2], 2.5);
      [-3, 3].forEach((x) => M.at(x, 0, 0, T.ring(1), 3.2));
      cond(M, o, [-2]);
      M.lay(3);
      M.at(-2.3, 5.4, 0, T.queue(3));
      M.at(0.9, 5.4, 0, T.queue(3));
      M.at(7.6, 5.4, -20, T.mist);
      M.at(-7.6, 5.6, 25, (Q) => {
        Q.mat('steel', 7).t([0, 0, 0], [0, 4.6, 0], 0.06);
        Q.mat('blue').b(0, 4.3, 0, 1.3, 1.3, 0.12);
        Q.mat([2.2, 2.3, 2.4], 5).b(0, 4.12, 0.065, 0.17, 0.62, 0.02).bl(0, 4.66, 0.065, 0.2, 0.2, 0.05, 1);
      });
    },
  },
  {
    id: 'guidance',
    o: {
      W: 9,
      L: 11,
      nx: 1,
      nz: 1,
      kind: 'peaks',
      eave: 2.9,
      rise: 3.7,
      band: 'teal',
      walls: ['solid', 'solid', 'solid', 'solid'],
      door: 3,
      floor: ['moss', 10],
      sign: 'guidance',
      signW: 4.6,
      step: 3,
    },
    lights: [
      [0, 3.3, -2.5],
      [0, 3.3, 2.5],
      [-2.6, 2.8, 0],
      [2.6, 2.8, 0],
    ],
    parts: [
      ['scholar', [-2.6, 1.3, -3.6]],
      ['translator', [2.6, 1.2, -3.6]],
      ['books', [0, 1.6, -5.2]],
      ['headsets', [4.1, 1.3, 1.2]],
      ['leaflets', [-3.9, 1.2, 4.2]],
      ['seating', [-3.2, 0.5, 1]],
      ['screen', [0, 2.4, -5.2]],
      ['cooling', [4.2, 2.4, -1], [5.3, 0.9, -2]],
    ],
    eye: { x: 0, y: 1.75, z: 5, a: 0.03, b: -0.03 },
    make(M) {
      const o = this.o;
      M.lay(2);
      [-2.7, 0, 2.7].forEach((x) => {
        M.at(x, -3.4, 0, T.desk(1.7));
        M.at(x, -4.15, 0, T.arm('green'));
        [-0.42, 0.42].forEach((d) => M.at(x + d, -2.45, 180, T.chair('teal')));
        M.at(x + 0.55, -3.35, 0, (Q) => Q.mat('green').b(0, 0.03, 0, 0.2, 0.06, 0.28), 0.765);
      });
      [-1.35, 1.35].forEach((x) => M.at(x, -3.5, 90, T.part(1.9, 1.7, 'cream')));
      [-3.1, -1.05, 1.05, 3.1].forEach((x) => M.at(x, -5.25, 0, T.shelf(1.95, 1.7, 'books')));
      M.at(0, -5.4, 0, T.tv(1.9, IMG.slide), 2.4);
      [-1, 1].forEach((s) => M.at(s * 3.8, 1.0, -s * 90, T.cushion(4, 'teal')));
      [0.2, 1.8].forEach((z) => {
        M.at(-2.6, z, 0, T.rahle);
        M.at(2.6, z, 0, T.rahle);
      });
      M.at(-3.9, 4.4, 60, T.shelf(1.1, 1.5, 'goods', 'white'));
      M.at(3.9, 4.3, -60, (Q) => {
        T.counter(1.3, 'teal')(Q);
        for (let i = 0; i < 4; i++) {
          Q.mat('black');
          for (let k = 0; k < 10; k++) {
            const a = (k / 10) * 3.1416,
              b = ((k + 1) / 10) * 3.1416,
              x = -0.45 + i * 0.3;
            Q.t([x + Math.cos(a) * 0.09, 1.16 + Math.sin(a) * 0.1, 0], [x + Math.cos(b) * 0.09, 1.16 + Math.sin(b) * 0.1, 0], 0.012, 5);
          }
        }
      });
      acs(M, o, [-1.5, 3], 2.4);
      M.at(0, 0, 0, T.ring(1.4), 3.1);
      cond(M, o, [-2]);
      M.lay(3);
      M.at(-3, 6.8, 10, T.stand(1.5, IMG.slide, 1.5));
      M.at(3.2, 6.6, 0, T.plant);
    },
  },
  {
    id: 'water',
    o: {
      W: 9,
      L: 18,
      nz: 3,
      kind: 'sail',
      eave: 3.1,
      rise: 1.5,
      band: 'blue',
      over: 0.9,
      walls: ['open', 'open', 'open', 'open'],
      floor: ['sand', 6],
      step: 4.5,
    },
    lights: [
      [0, 3.3, -6],
      [0, 3.3, 0],
      [0, 3.3, 6],
    ],
    shade: 1,
    parts: [
      ['cold', [3.3, 1, 3]],
      ['ice', [3.3, 0.95, -0.4]],
      ['juice', [3.3, 1.2, 5.4]],
      ['parcels', [-1.4, 1.2, -5.8]],
      ['pallets', [-1.6, 1, 1]],
      ['mist', [4.6, 2.9, -4]],
      ['queue', [5.6, 0.9, 2]],
      ['truck', [-7.6, 2, -2]],
    ],
    eye: { x: 0.6, y: 1.95, z: 8.6, a: -0.14, b: -0.1 },
    make(M) {
      M.lay(3);
      M.mat('dark').b(4.95, 2.72, 0, 0.06, 0.74, 5.2);
      M.at(5.0, 0, 90, (Q) => Q.pic(0, 2.72, 0, 5.1, 0.64, sg('water'), 1));
      M.lay(2);
      [-6.6, -3.4, 0, 3.4, 6.6].forEach((z, i) => {
        if (i === 1 || i === 2) (M.at(3.3, z, 90, T.chest), M.at(3.3, z + 1.5, 90, T.chest));
        else {
          M.at(3.3, z, 90, T.counter(2.9, 'blue'));
          M.at(
            3.3,
            z - 0.6,
            90,
            i === 4
              ? T.juice(9)
              : (Q) => {
                  Q.mat('ice', 11).b(0, 0.12, 0, 0.84, 0.23, 0.34);
                },
            1.09,
          );
          M.at(
            3.3,
            z + 0.7,
            90,
            i === 0
              ? (Q) => {
                  for (let k = 0; k < 6; k++) Q.mat('cream').b(-0.4 + k * 0.17, 0.09, 0, 0.13, 0.18, 0.2);
                }
              : T.juice(8),
            1.09,
          );
        }
      });
      [
        [-1.2, 0.2],
        [-1.2, 2.2],
        [-2.9, 1.2],
        [-2.9, 3.2],
        [-1.2, 4.2],
      ].forEach(([x, z], i) => M.at(x, z, 0, T.water(3, 4, 3 + (i % 3))));
      [-7.6, -7.2 + 0.4, -6].forEach((z, i) => M.at(-1.5 + (i % 2) * 0.1, z + 0.4 * i, 0, T.boxes(4, 4 - i)));
      M.at(-3.2, -3.6, 90, T.fridge);
      M.at(-3.2, -2.7, 90, T.fridge);
      M.at(-3.2, 6.6, 0, T.boxes(3, 3));
      M.mat('steel', 7);
      [-1, 1].forEach((s) => {
        M.t([s * 4.5, 2.95, -9], [s * 4.5, 2.95, 9], 0.02, 6);
        for (let i = 0; i < 12; i++)
          M.mat('sky')
            .bl(s * 4.5, 2.9, -8.4 + i * 1.5, 0.06, 0.09, 0.06, 0.8)
            .mat('steel', 7);
      });
      M.lay(3);
      M.at(5.5, -5.5, 0, T.queue(5, 2.6));
      [-8, 0, 8].forEach((z) => {
        M.at(5.2, z + 0.9, 0, T.bin('leaf'));
        M.at(5.2, z + 0.4, 0, T.bin('grey'));
      });
      M.at(-7.6, -2, 0, T.truck);
      M.at(6, 9.4, 60, T.mist);
    },
  },
  {
    id: 'dining',
    cut: 3.1,
    o: {
      W: 14,
      L: 24,
      kind: 'gable',
      bays: 6,
      eave: 3.1,
      rise: 2.3,
      band: 'orange',
      walls: ['window', 'window', 'solid', 'solid'],
      door: 3.2,
      floor: ['sand', 6],
      sign: 'dining',
      signW: 4.8,
      signY: 3.75,
    },
    lights: [
      [-3, 4, -9],
      [3, 4, -9],
      [-3, 4, -3],
      [3, 4, -3],
      [-3, 4, 4],
      [3, 4, 4],
      [0, 4, 9],
    ],
    parts: [
      ['buffet', [0, 1.3, -8.2]],
      ['tea', [-5.6, 1.3, -9]],
      ['snacks', [5.9, 1.2, -9.5]],
      ['fridge', [6.4, 1.8, -7]],
      ['tables', [-3, 0.9, 1]],
      ['water', [6.4, 1.2, 8]],
      ['wash', [-6.2, 1.1, 9.6]],
      ['cooling', [6.8, 2.7, 0], [7.8, 0.9, 0]],
    ],
    eye: { x: 1.4, y: 2.2, z: 11.4, a: 0.08, b: -0.04 },
    make(M) {
      const o = this.o;
      M.lay(2);
      M.at(0, -8.2, 0, T.buffet(9));
      M.at(0, -10.8, 0, T.buffet(7));
      M.at(-3.9, -8.2, 0, T.plates, 0.9);
      M.at(-6.3, -9.2, 90, T.counter(4.2));
      M.at(-6.3, -8.6, 90, T.urns, 0.17);
      M.at(-6.3, -10.4, 90, T.urns, 0.17);
      M.lay(1).at(-6.88, -9.2, 90, (Q) => Q.pic(0, 2.2, 0, 2.6, 0.325, sg('tea'), 1));
      M.lay(2).at(6.6, -10.4, -90, T.shelf(2.2, 1.5, 'goods'));
      [-8.2, -7.3].forEach((z) => M.at(6.5, z, -90, T.fridge));
      for (let r = 0; r < 5; r++)
        [-3.4, 3.4].forEach((x) => {
          const z = -4.6 + r * 2.9;
          M.at(x, z, 0, T.table(4.8, 0.9, 0.75, 'oak'));
          for (let i = 0; i < 7; i++) {
            const q = x - 2.05 + i * 0.68;
            M.at(q, z + 0.68, 180, T.chair(r % 2 ? 'sand' : 'leaf'));
            M.at(q, z - 0.68, 0, T.chair(r % 2 ? 'sand' : 'leaf'));
            if (i % 2 === 0) {
              M.mat('white')
                .cyl(q, 0.775, z + 0.24, 0.11, 0.015, 12)
                .cyl(q, 0.775, z - 0.24, 0.11, 0.015, 12);
              M.mat('sky').cyl(q + 0.18, 0.775, z + 0.1, 0.03, 0.16, 8);
            }
          }
          M.mat('steel', 7).b(x, 0.82, z, 0.16, 0.1, 0.1);
          M.mat('leaf').bl(x + 0.9, 0.84, z, 0.16, 0.14, 0.16, 0.8);
        });
      [7.4, 8.1, 8.8].forEach((z) => M.at(6.6, z, -90, T.cooler));
      M.at(-6.5, 9.4, 90, (Q) => {
        T.counter(2.6, 'white')(Q);
        [-0.8, 0, 0.8].forEach((x) => {
          Q.mat('pale').bl(x, 1.1, 0.05, 0.46, 0.1, 0.36, 0.5);
          Q.mat('steel', 7).t([x, 1.08, -0.16], [x, 1.34, -0.16], 0.018, 6).t([x, 1.34, -0.16], [x, 1.32, 0.0], 0.015, 6);
        });
      });
      [
        [5.9, 10.9],
        [5.4, 10.9],
      ].forEach(([x, z], i) => M.at(x, z, 0, T.bin(i ? 'leaf' : 'grey')));
      acs(M, o, [-5, 0, 5], 2.72);
      [-9.5, -5.6, -1.8, 2, 5.8, 9.5].forEach((z) => [-3, 3].forEach((x) => M.at(x, z, 0, T.bar(2.6), 3.75)));
      cond(M, o, [-5, 0, 5]);
      M.lay(3);
      [-1, 1].forEach((s) => M.at(s * 2.6, 13, 0, T.plant));
    },
  },
  {
    id: 'majlis',
    cut: 3.9,
    o: {
      W: 18,
      L: 28,
      nx: 2,
      nz: 3,
      kind: 'peaks',
      eave: 3.8,
      rise: 4.6,
      band: 'gold',
      walls: ['solid', 'solid', 'solid', 'solid'],
      door: 4.4,
      floor: ['plum', 3],
      sign: 'majlis',
      signW: 6,
      step: 4.5,
    },
    lights: [
      [-4.5, 4.2, -9],
      [4.5, 4.2, -9],
      [-4.5, 4.2, 0],
      [4.5, 4.2, 0],
      [-4.5, 4.2, 9],
      [4.5, 4.2, 9],
    ],
    parts: [
      ['stage', [0, 0.9, -12.4]],
      ['lectern', [-2.4, 1.4, -11.8]],
      ['screens', [5.2, 2.5, -13.7]],
      ['cushions', [-8.3, 0.6, 0]],
      ['saf', [0, 0.15, -2]],
      ['sound', [-7.8, 2.2, -12.6]],
      ['cooling', [8.7, 3.2, 3], [9.8, 0.9, 0]],
      ['shoes', [5.6, 0.8, 13.2]],
    ],
    eye: { x: 1.6, y: 2.0, z: 12.6, a: 0.09, b: 0.05 },
    make(M) {
      const o = this.o;
      M.lay(2);
      M.mat('wood', 4).b(0, 0.27, -12.3, 8, 0.36, 2.8);
      M.mat('gold').b(0, 0.44, -10.9, 8, 0.03, 0.04);
      M.at(-2.4, -11.7, 0, T.lectern, 0.36);
      [-0.6, 0.7, 2].forEach((x) => M.at(x, -12.5, 0, T.arm('cream'), 0.36));
      M.at(0, -13.85, 0, (Q) => {
        Q.mat('cream').b(0, 1.9, 0, 6, 3.2, 0.06);
        Q.pic(0, 2.35, 0.05, 3.9, 1.95, IMG.slide, 1);
      });
      [-1, 1].forEach((s) => {
        M.at(s * 6, -13.7, 0, T.tv(3, IMG.slide), 2.5);
        M.at(s * 7.9, -12.6, 0, T.speaker);
        [-8.5, -4.2, 0.1, 4.4, 8.7].forEach((z) => M.at(s * 8.4, z, -s * 90, T.cushion(5, 'plum')));
        [-6.3, -2, 2.3, 6.6].forEach((z) =>
          M.at(s * 7.55, z, 0, (Q) => {
            Q.mat('wood', 4).b(0, 0.22, 0, 0.5, 0.05, 0.5).b(0, 0.15, 0, 0.36, 0.1, 0.36);
            Q.mat('gold', 7).cyl(0, 0.25, 0, 0.07, 0.2, 10);
            Q.mat('white').cyl(0.15, 0.25, 0.1, 0.03, 0.05, 8).cyl(-0.14, 0.25, 0.12, 0.03, 0.05, 8);
          }),
        );
      });
      for (let i = 0; i < 6; i++) M.at(-5 + i * 2, -9.3, 0, T.rahle);
      [-1, 1].forEach((s) => M.at(s * 5.5, 13.2, 180, T.shelf(5, 0.85, 'shoes')));
      acs(M, o, [-9, -3, 3, 9], 3.25);
      [-9.3, 0, 9.3].forEach((z) => [-4.5, 4.5].forEach((x) => M.at(x, z, 0, T.ring(1.35), 4.2)));
      cond(M, o, [-8, 0, 8]);
      M.lay(3);
      [-1, 1].forEach((s) => M.at(s * 3.3, 15.2, 0, T.plant));
    },
  },
  {
    id: 'lounge',
    o: {
      W: 14,
      L: 10,
      kind: 'vault',
      eave: 2.7,
      rise: 1.9,
      band: 'plum',
      walls: ['window', 'window', 'solid', 'window'],
      door: 5,
      floor: ['sand', 10],
      sign: 'lounge',
      signW: 4.4,
      signY: 3.25,
      step: 2.5,
    },
    lights: [
      [-3.6, 3.6, -2],
      [3.6, 3.6, -2],
      [-3.6, 3.6, 2.5],
      [3.6, 3.6, 2.5],
    ],
    parts: [
      ['men', [-3.4, 0.9, -1.4]],
      ['women', [3.4, 0.9, -1.4]],
      ['partition', [0, 1.6, -1]],
      ['departures', [-3.6, 2.2, -4.8]],
      ['bags', [-6.1, 0.8, 3]],
      ['charging', [1.1, 1, 3.6]],
      ['tea', [6.2, 1.2, -4]],
      ['cooling', [6.8, 2.4, 0], [7.8, 0.9, -3]],
    ],
    eye: { x: -0.7, y: 1.95, z: 4.6, a: 0.1, b: -0.08 },
    make(M) {
      const o = this.o;
      M.lay(2);
      [-3.2, -1.1, 1.0].forEach((z) => M.at(0, z, 90, T.part(2.05, 2.1, 'plum')));
      [-1, 1].forEach((s) => {
        const c = s < 0 ? 'navy' : 'plum';
        [-2.9, -0.5].forEach((z) => {
          M.at(s * 3.6, z, 0, T.sofa(4, c));
          M.at(s * 3.6, z + 0.98, 0, T.table(1.6, 0.5, 0.4));
        });
        M.at(s * 6.1, -1.6, -s * 90, T.sofa(4, c));
        M.at(s * 3.6, 2.2, 180, T.sofa(4, 'sand'));
        M.at(s * 3.6, -4.6, 0, T.stand(2.4, IMG.board, 1.9));
        M.at(s * 6.3, -4.4, 0, T.cooler);
        M.at(s * 5.6, -4.4, 0, T.counter(0.9));
        M.at(s * 5.6, -4.4, 0, (Q) => Q.mat('steel', 7).cyl(0, 1.09, 0, 0.15, 0.36), 0);
        [
          ['navy', 0.7],
          ['red', 0.58],
          ['dark', 0.72],
          ['teal', 0.6],
          ['sand', 0.66],
          ['plum', 0.56],
        ].forEach(([q, h], i) => M.at(s * (6.4 - (i % 3) * 0.52), 3.1 + Math.floor(i / 3) * 0.55, s * 8 * (i % 3), T.bag(q, h)));
        M.mat('steel', 7).b(s * 5.9, 0.1, 3.4, 1.9, 0.04, 1.3);
      });
      M.at(1.2, 3.9, 90, (Q) => {
        T.counter(1.5, 'white')(Q);
        for (let i = 0; i < 5; i++) {
          Q.mat('black').b(-0.56 + i * 0.28, 1.115, 0, 0.08, 0.015, 0.16);
          Q.mat([0.3, 1.2, 0.7], 5).b(-0.56 + i * 0.28, 1.124, 0, 0.065, 0.004, 0.14);
        }
      });
      M.lay(1).at(-3.6, 5.0, 0, (Q) => Q.pic(0, 2.45, 0.05, 2.0, 0.25, sg('men'), 1));
      M.at(3.6, 5.0, 0, (Q) => Q.pic(0, 2.45, 0.05, 2.0, 0.25, sg('women'), 1));
      acs(M, o, [-1.5, 2], 2.3);
      [-3.6, 3.6].forEach((x) => [-2.4, 2].forEach((z) => M.at(x, z, 0, T.bar(2.6), 3.4)));
      cond(M, o, [-3]);
      M.lay(3);
      [-1, 1].forEach((s) => M.at(s * 6.4, 6.2, 0, T.plant));
    },
  },
  {
    id: 'admin',
    o: {
      W: 11,
      L: 12,
      nx: 1,
      nz: 2,
      kind: 'peaks',
      eave: 2.9,
      rise: 2.9,
      band: 'navy',
      walls: ['window', 'window', 'solid', 'solid'],
      door: 2.8,
      floor: ['grey', 10],
      sign: 'admin',
      signW: 4.6,
      step: 3,
    },
    lights: [
      [-2.5, 3, -3],
      [2.5, 3, -3],
      [-2.5, 3, 3],
      [2.5, 3, 3],
    ],
    cool: 1,
    parts: [
      ['reception', [0, 1.3, 2.2]],
      ['leaders', [-3.6, 1.1, -3]],
      ['meeting', [3.3, 1, -3.2]],
      ['doctor', [-4.4, 1, 3.4]],
      ['planning', [3.2, 2.1, -5.8]],
      ['files', [-1, 1.5, -5.6]],
      ['waiting', [4.6, 0.7, 4]],
      ['cooling', [5.2, 2.4, 0], [6.3, 0.9, -3]],
    ],
    eye: { x: 1.2, y: 2.05, z: 5.4, a: 0.12, b: -0.08 },
    make(M) {
      const o = this.o;
      M.lay(2);
      M.at(0, 2.2, 0, T.counter(3.4, 'navy'));
      M.pic(0, 0.62, 2.49, 2.6, 0.325, sg('reception'));
      [-0.9, 0.9].forEach((x) => {
        M.at(x, 2.15, 180, T.laptop, 1.09);
        M.at(x, 1.35, 0, T.chair('navy'));
      });
      [-1.6, -4].forEach((z) => {
        M.at(-3.9, z, 90, T.desk(1.7));
        M.at(-4.75, z, 90, T.chair('dark'));
        M.at(-3.0, z, -90, T.chair('teal'));
      });
      M.at(3.2, -3.1, 0, T.table(2.8, 1.2));
      [-0.9, 0, 0.9].forEach((x) => {
        M.at(3.2 + x, -2.2, 180, T.chair('dark'));
        M.at(3.2 + x, -4.0, 0, T.chair('dark'));
        M.at(3.2 + x, -3.1 + 0.3, 0, (Q) => Q.mat('white').b(0, 0.005, 0, 0.21, 0.008, 0.3), 0.77);
      });
      M.at(3.2, -5.65, 0, T.stand(2.7, IMG.map, 1.85));
      M.at(-1.1, -5.7, 0, T.cabinet(2.0, 1.4, 'pale'));
      M.at(-3.9, -5.72, 0, T.shelf(1.9, 1.9, 'books'));
      M.at(-4.6, 3.9, 0, T.bed);
      M.at(-3.7, 2.6, 0, T.part(2.9, 1.9, 'sky'));
      M.at(-3.4, 4.2, 90, T.part(2.6, 1.9, 'sky'));
      M.at(-5.1, 5.3, 0, T.vitals);
      M.at(4.9, 4.2, -90, T.sofa(3, 'navy'));
      M.at(3.9, 4.2, 90, T.table(1.1, 0.5, 0.4));
      M.at(4.9, 1.9, 0, T.plant);
      acs(M, o, [-3, 1], 2.4);
      [-3, 3].forEach((z) => M.at(0, z, 0, T.ring(1.2), 3.1));
      cond(M, o, [-3]);
      M.lay(3);
      M.at(3, 6.9, -10, T.stand(1.4, IMG.board, 1.5));
    },
  },
];
/** Triangles of one shared tent. `only` picks triangles by layer; `lod` leaves out small things, for the map. */
export function build(t, only, lod) {
  const M = new P();
  M.lod = lod;
  const o = { ...t.o };
  shell(M, o);
  t.make(M);
  t.roofY = o.y;
  let v = M.v;
  if (lod) for (let i = 1; i < v.length; i += 11) v[i] += 0.13;
  if (only) {
    const r = [];
    for (let i = 0; i < v.length; i += 33) if (only(v[i + 10], v, i)) for (let k = 0; k < 33; k++) r.push(v[i + k]);
    v = r;
  }
  return new Float32Array(v);
}

/* street furniture: camp gates, lamps, buses, trees */
export function street() {
  const mesh = (fn) => {
    const M = new P();
    M.lay(3);
    fn(M);
    return new Float32Array(M.v);
  };
  const lamps = [],
    buses = [],
    trees = [];
  SECTOR_AT.forEach((s, i) => {
    for (let k = 0; k < 16; k++) {
      const x = -178 + k * 23.7;
      if (Math.abs(x) < 8) continue;
      [-1, 1].forEach((v) => lamps.push([s[0] + x, s[1] + v * 23.4, v > 0 ? 180 : 0]));
    }
    [
      [-140, 1],
      [-74, -1],
      [40, -1],
      [86, 1],
      [122, -1],
      [150, 1],
    ].forEach(([x, v]) => buses.push([s[0] + x, s[1] + v * (14.7 + (i ? 4.6 : 0)), v > 0 ? 90 : -90]));
    [-94, -71, -9.5, 8.5, 62, 118, 158, -166].forEach((x) => [-9.5, 9.5].forEach((z) => trees.push([s[0] + x, s[1] + z, x * 7])));
  });
  return [
    {
      at: lamps,
      mesh: mesh((M) => {
        M.mat('grey', 7).t([0, 0, 0], [0, 7.4, 0], 0.08, 8).t([0, 7.3, 0], [0, 7.7, 1.9], 0.05, 6);
        M.mat('dark').b(0, 7.72, 2.1, 0.26, 0.08, 0.8);
        M.mat([3.2, 2.7, 1.9], 5).b(0, 7.67, 2.1, 0.2, 0.03, 0.7);
      }),
    },
    {
      at: buses,
      mesh: mesh((M) => {
        M.mat('white').bl(0, 1.95, 0, 2.55, 3.0, 11.8, 0.12);
        M.mat('black').b(0, 2.35, 0, 2.58, 0.95, 10.4).b(0, 2.1, 5.86, 2.1, 1.5, 0.1);
        M.mat('green').b(0, 1.25, 0, 2.58, 0.16, 11.2);
        [-1, 1].forEach((s) => [3.7, -3.4].forEach((z) => M.mat('black').t([s * 0.9, 0.5, z], [s * 1.3, 0.5, z], 0.5, 16)));
        M.mat('white').b(0, 3.5, -1.5, 1.8, 0.28, 3);
        M.mat([2, 1.9, 1.6], 5);
        [-1, 1].forEach((s) => M.b(s * 0.9, 0.95, 5.92, 0.34, 0.18, 0.04));
      }),
    },
    {
      at: trees,
      mesh: mesh((M) => {
        M.mat('wood', 4).t([0, 0, 0], [0.1, 3.9, 0], 0.12, 8);
        M.mat('palm');
        for (let i = 0; i < 18; i++) {
          const a = i * 2.399,
            c = Math.cos(a),
            s = Math.sin(a);
          let q = [0.1, 3.9, 0];
          for (let k = 1; k < 6; k++) {
            const d = k * 0.38,
              y = 3.95 + 0.5 * Math.sin(k * 0.62) - k * k * 0.035 + (i % 3) * 0.22 - k * (i % 3 === 0 ? 0.1 : 0),
              n = [0.1 + c * d, y, s * d],
              w = 0.24 * (1 - k / 7),
              N = [0, 1, 0];
            M.quad(
              [q[0] - s * w, q[1], q[2] + c * w],
              [q[0] + s * w, q[1], q[2] - c * w],
              [n[0] + s * w, n[1], n[2] - c * w],
              [n[0] - s * w, n[1], n[2] + c * w],
              N,
            );
            q = n;
          }
        }
      }),
    },
  ];
}
