// @ts-nocheck
/* The areas that are not plain tents: wet areas, supply, access, utilities, fire lanes and public services, in metres.
   Front faces +z. `kind: 'flat'` is a prefabricated block, `kind: 'yard'` an open area without a roof. */
import { C, IMG, LAMP, T, TENTS, acs, cond, crescent, sg } from './sharedTents';
import type { SharedType } from './sharedTents';

const f = 0.09;
const COOL = [2.0, 2.25, 2.4];
const ring = (M, x, y, z, r, w = 0.02, n = 18) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832,
      b = ((i + 1) / n) * 6.2832;
    M.t([x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z], w, 5);
  }
};
const A = {
  /* one cubicle, open to +z, with its door ajar */
  stall:
    (w, d, shower) =>
    (M) => {
      M.mat('panel');
      [-1, 1].forEach((s) => M.b((s * w) / 2, 1.16, 0, 0.05, 1.96, d));
      M.b(0, 1.16, -d / 2, w, 1.96, 0.05);
      M.at(-w / 2 + 0.06, d / 2, shower ? -58 : -24, (Q) => {
        Q.mat(shower ? 'teal' : 'blue').b(w * 0.4, 1.12, 0, w * 0.8, 1.8, 0.04);
        Q.mat('steel', 7).b(w * 0.72, 1.12, 0.04, 0.03, 0.16, 0.04);
      });
      if (shower) {
        M.mat('tile', 6).b(0, 0.11, 0, w - 0.08, 0.03, d - 0.08);
        M.mat('steel', 7).t([0, 1, -d / 2 + 0.07], [0, 2.2, -d / 2 + 0.07], 0.014, 6).t([0, 2.2, -d / 2 + 0.07], [0, 2.22, -d / 2 + 0.36], 0.012, 6).cyl(0, 2.16, -d / 2 + 0.38, 0.1, 0.03);
        M.b(0, 1.05, -d / 2 + 0.09, 0.2, 0.06, 0.06);
        M.mat('white').b(w / 2 - 0.16, 0.5, -d / 2 + 0.2, 0.26, 0.04, 0.3);
      } else {
        M.mat('white').bl(0, 0.17, -0.12, 0.44, 0.14, 0.62, 0.45);
        M.mat('dark').bl(0, 0.235, -0.1, 0.18, 0.03, 0.36, 0.7);
        M.mat('white').b(0, 0.85, -d / 2 + 0.12, 0.4, 0.34, 0.16);
        M.mat('steel', 7).t([w / 2 - 0.1, 0.4, -0.3], [w / 2 - 0.1, 0.8, -0.3], 0.014, 5);
      }
    },
  /* basins under a mirror, facing +z */
  basins: (n) => (M) => {
    const w = n * 0.72;
    M.mat('pale').b(0, 0.84, 0, w, 0.08, 0.5);
    M.mat('white').b(0, 0.45, -0.2, w, 0.72, 0.08);
    M.mat('ice').b(0, 1.62, -0.235, w - 0.1, 0.8, 0.02);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.72;
      M.mat('white').bl(x, 0.87, 0.02, 0.46, 0.1, 0.36, 0.5);
      M.mat('steel', 7).t([x, 0.88, -0.17], [x, 1.08, -0.17], 0.014, 6).t([x, 1.08, -0.17], [x, 1.05, -0.02], 0.012, 6);
    }
  },
  /* a seat, a tap and the drain in front: one place of a wudu line */
  wudu: (n) => (M) => {
    const w = n * 0.78;
    M.mat('tile', 6).b(0, 0.62, -0.42, w, 1.08, 0.2).b(0, 0.2, 0.02, w, 0.04, 0.6);
    M.mat('steel', 7).t([-w / 2, 1.0, -0.29], [w / 2, 1.0, -0.29], 0.022, 6);
    M.mat('dark').b(0, 0.225, 0.02, w - 0.1, 0.012, 0.16);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.78;
      M.mat('steel', 7).t([x, 1.0, -0.28], [x, 0.92, -0.14], 0.016, 6).b(x, 1.04, -0.27, 0.09, 0.02, 0.03);
      M.mat('oak', 4).cyl(x, 0.44, 0.62, 0.17, 0.05);
      M.mat('pale').cyl(x, f, 0.62, 0.09, 0.36, 10);
    }
  },
  fan: (M) => {
    M.mat('pale').cyl(0, 0, 0, 0.3, 0.34).mat('dark').cyl(0, 0.34, 0, 0.24, 0.05);
    M.mat('pale').cyl(0, 0.44, 0, 0.36, 0.06);
  },
  /* steps with a ramp beside them, running down towards +z */
  steps: (w) => (M) => {
    M.mat('concrete').b(0, 0.05, 0.3, w, 0.16, 0.6).b(0, 0, 0.75, w, 0.1, 0.5);
    M.mat('yellow').b(0, 0.132, 0.58, w, 0.006, 0.06);
  },
  grate: (w) => (M) => {
    M.mat('steel', 7).b(0, 0.08, 0, w, 0.03, 0.34);
    M.mat('black');
    for (let i = 0; i < w / 0.24; i++) M.b(-w / 2 + 0.12 + i * 0.24, 0.097, 0, 0.09, 0.006, 0.26);
  },
  washer: (M) => {
    M.mat('white').b(0, 0.55, 0, 0.66, 0.9, 0.62);
    M.mat('dark').b(0, 0.92, 0.312, 0.56, 0.1, 0.01).t([0, 0.55, 0.31], [0, 0.55, 0.335], 0.2, 16);
    M.mat('steel', 7);
    ring(M, 0, 0.55, 0.33, 0.22);
  },
  /* a shipping container, length along x */
  box20:
    (c = 'white', reefer) =>
    (M) => {
      M.mat(c).b(0, 1.42, 0, 6, 2.5, 2.4);
      M.mat('pale');
      for (let i = 0; i < 19; i++) [-1, 1].forEach((s) => M.b(-2.8 + i * 0.31, 1.42, s * 1.215, 0.1, 2.2, 0.04));
      M.mat('grey');
      [-1, 1].forEach((s) => [-1, 1].forEach((t) => M.b(s * 2.95, 1.42, t * 1.17, 0.14, 2.56, 0.14)));
      M.b(0, 0.13, 0, 6, 0.14, 2.3);
      if (reefer) {
        M.mat('grey').b(-3.06, 1.6, 0, 0.14, 1.8, 2.0);
        M.at(-3.14, 0, -90, (Q) => {
          Q.mat('dark').t([-0.45, 1.9, 0], [-0.45, 1.9, 0.03], 0.36, 16).t([0.45, 1.9, 0], [0.45, 1.9, 0.03], 0.36, 16);
          Q.mat([0.3, 1.4, 0.8], 5).b(0, 1.2, 0.03, 0.2, 0.05, 0.01);
        });
      }
    },
  pallet: (c, h) => (M) => {
    M.mat('wood', 4).b(0, 0.15, 0, 1.2, 0.14, 1);
    for (let j = 0; j < h; j++) M.mat(c).b((j % 2) * 0.02, 0.4 + j * 0.36, 0, 1.12, 0.34, 0.94);
    M.mat('cream').b(0, 0.4 + (h - 1) * 0.36, 0.474, 0.4, 0.14, 0.004);
  },
  skip: (c) => (M) => {
    M.mat(c).b(0, 0.72, 0, 1.36, 0.9, 1.05);
    M.at(0, 0, 0, (Q) => Q.mat('dark').b(0, 1.22, -0.05, 1.42, 0.09, 1.12));
    M.mat('white').b(0, 0.78, 0.53, 0.42, 0.42, 0.01);
    M.mat('black');
    [-1, 1].forEach((a) => [-1, 1].forEach((b) => M.t([a * 0.56, 0.17, b * 0.4], [a * 0.64, 0.17, b * 0.4], 0.12, 10)));
  },
  fence: (w, h = 2, c = 'grey') => (M) => {
    const n = Math.max(1, Math.round(w / 2.4));
    M.mat(c, 7);
    for (let i = 0; i <= n; i++) M.t([-w / 2 + (i * w) / n, 0, 0], [-w / 2 + (i * w) / n, h + 0.08, 0], 0.04, 6);
    [0.2, h].forEach((y) => M.t([-w / 2, y, 0], [w / 2, y, 0], 0.022, 5));
    if (M.lod) return;
    for (let i = 0; i < w / 0.16; i++) M.t([-w / 2 + i * 0.16, 0.2, 0], [-w / 2 + i * 0.16, h, 0], 0.008, 4);
  },
  warn: (M) => {
    M.mat('yellow').b(0, 0, 0, 0.6, 0.6, 0.02);
    M.mat('black');
    const q = [[0.06, 0.24], [-0.1, -0.02], [0.02, -0.02], [-0.05, -0.24], [0.12, 0.05], [0, 0.05]];
    for (let i = 1; i < 5; i++) M.tri([...q[0], 0.013], [...q[i], 0.013], [...q[i + 1], 0.013], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
  },
  generator: (M) => {
    M.mat('yellow').b(0, 1.35, 0, 4.6, 2.1, 1.7);
    M.mat('dark').b(0, 0.2, 0, 4.8, 0.24, 1.8);
    for (let i = 0; i < 9; i++) M.b(-1.9 + (i % 9) * 0.17, 1.45, 0.857, 0.1, 1.3, 0.02).b(1.0 + (i % 5) * 0.17, 1.45, 0.857, 0.1, 1.3, 0.02);
    M.mat('steel', 7).t([1.6, 2.4, -0.3], [1.6, 3.1, -0.3], 0.1, 10).b(-0.2, 1.6, 0.86, 0.7, 0.9, 0.03);
    M.mat([0.3, 1.6, 0.6], 5).b(-0.2, 1.85, 0.88, 0.4, 0.2, 0.01);
    M.at(0.45, 0.87, 0, A.warn, 1.9);
  },
  transformer: (M) => {
    M.mat('leaf').b(0, 1.15, 0, 2.0, 1.9, 1.5);
    M.mat('grey');
    for (let i = 0; i < 9; i++) M.b(-0.8 + i * 0.2, 1.05, -0.95, 0.05, 1.4, 0.42).b(1.2, 1.05, -0.56 + i * 0.14, 0.36, 1.4, 0.04);
    [-0.5, 0, 0.5].forEach((x) => {
      M.mat('wood').cyl(x, 2.1, 0, 0.09, 0.4, 10).cyl(x, 2.2, 0, 0.14, 0.05, 10).cyl(x, 2.35, 0, 0.14, 0.05, 10);
    });
    M.at(0, 0.76, 0, A.warn, 1.4);
  },
  panelbox: (M) => {
    M.mat('pale').b(0, 1.1, 0, 0.9, 1.8, 0.5);
    M.mat('grey').b(0, 1.1, 0.252, 0.012, 1.7, 0.01);
    [-0.25, 0.25].forEach((x, i) => M.mat([[0.3, 1.5, 0.6], [1.6, 1.0, 0.2]][i], 5).cyl(x, 1.72, 0.25, 0.03, 0.03, 8));
    M.at(0, 0.26, 0, A.warn, 1.2);
  },
  tank: (r, h) => (M) => {
    M.mat('concrete').cyl(0, 0, 0, r + 0.25, 0.3, 28);
    M.mat('white').cyl(0, 0.3, 0, r, h, 32);
    M.mat('pale');
    for (let k = 1; k < 5; k++) M.cyl(0, 0.3 + (h * k) / 5, 0, r + 0.03, 0.06, 32);
    M.mat('blue').cyl(0, h * 0.62, 0, r + 0.02, 0.34, 32);
    M.mat('white').cyl(0, h + 0.3, 0, r * 0.35, 0.16, 16);
    M.mat('steel', 7);
    [-0.2, 0.2].forEach((x) => M.t([x, 0.2, r + 0.14], [x, h + 0.9, r + 0.14], 0.022, 5));
    for (let i = 0; i < h * 3; i++) M.t([-0.2, 0.5 + i * 0.33, r + 0.14], [0.2, 0.5 + i * 0.33, r + 0.14], 0.014, 5);
  },
  pump: (M) => {
    M.mat('concrete').b(0, 0.15, 0, 1.3, 0.2, 0.6);
    M.mat('blue').t([-0.45, 0.55, 0], [0.2, 0.55, 0], 0.2, 14).bl(0.36, 0.55, 0, 0.4, 0.5, 0.42, 0.6);
    M.mat('steel', 7).t([0.36, 0.7, 0], [0.36, 1.5, 0], 0.07, 10);
  },
  turnstile: (M) => {
    M.mat('steel', 7).b(0, 0.58, 0, 0.26, 0.98, 1.2);
    M.mat('dark').b(0, 1.09, 0, 0.28, 0.04, 1.22);
    M.mat([0.3, 1.6, 0.7], 5).b(0, 1.115, 0.4, 0.14, 0.01, 0.2);
    M.mat('steel', 7);
    [0, 2.09, 4.19].forEach((a) => M.t([0.14, 0.9, 0], [0.62, 0.9 + Math.sin(a) * 0.16 - 0.08, Math.cos(a) * 0.22], 0.02, 6));
  },
  booth: (c = 'white') => (M) => {
    M.mat(c).b(0, 0.6, 0, 1.8, 1.05, 1.8).b(0, 2.5, 0, 2.1, 0.16, 2.1);
    [-1, 1].forEach((a) => [-1, 1].forEach((b) => M.b(a * 0.85, 1.75, b * 0.85, 0.1, 1.4, 0.1)));
    M.mat('ice').b(0, 1.75, 0.88, 1.6, 1.2, 0.02).b(0.88, 1.75, 0, 0.02, 1.2, 1.6).b(-0.88, 1.75, 0, 0.02, 1.2, 1.6);
    M.mat(COOL, 5).b(0, 2.4, 0, 1.2, 0.02, 0.1);
  },
  firecab: (M) => {
    M.mat('red').b(0, 0.95, 0, 0.9, 1.3, 0.36);
    M.mat('ice').b(0, 1.05, 0.185, 0.66, 0.86, 0.01);
    M.mat('cream');
    ring(M, 0, 1.05, 0.2, 0.24, 0.05);
    M.mat('steel', 7).t([-0.35, 0, 0], [-0.35, 0.3, 0], 0.03, 6).t([0.35, 0, 0], [0.35, 0.3, 0], 0.03, 6);
    [0.72, 0.98].forEach((x) => M.mat('red').cyl(x, 0.08, 0, 0.09, 0.52, 10).mat('black').cyl(x, 0.6, 0, 0.04, 0.12, 8));
  },
  hydrant: (M) => {
    M.mat('red').cyl(0, 0, 0, 0.16, 0.7, 12).bl(0, 0.76, 0, 0.36, 0.24, 0.36, 0.8).t([-0.28, 0.5, 0], [0.28, 0.5, 0], 0.075, 10);
    M.mat('steel', 7).t([0, 0.5, 0.1], [0, 0.5, 0.26], 0.08, 10);
  },
  firetruck: (M) => {
    M.mat('red').b(0, 1.55, -1, 2.4, 2.2, 5.2).b(0, 1.5, 2.7, 2.4, 2.1, 1.9);
    M.mat('white').b(0, 1.1, -1, 2.43, 0.22, 5.2).b(0, 0.95, 2.7, 2.43, 0.2, 1.9);
    M.mat('black').b(0, 1.95, 3.66, 2.1, 0.8, 0.02);
    [-1, 1].forEach((s) => {
      M.mat('black').b(s * 1.205, 1.95, 2.75, 0.02, 0.7, 1.4);
      M.mat('pale').b(s * 1.21, 1.75, -0.6, 0.02, 1.1, 1.5).b(s * 1.21, 1.75, -2.3, 0.02, 1.1, 1.5);
      [2.6, -1.4, -2.7].forEach((z) => {
        M.mat('black').t([s * 0.85, 0.5, z], [s * 1.24, 0.5, z], 0.5, 18);
        M.mat('steel', 7).t([s * 1.22, 0.5, z], [s * 1.26, 0.5, z], 0.24, 12);
      });
      M.mat([2, 1.9, 1.6], 5).b(s * 0.85, 0.95, 3.66, 0.3, 0.18, 0.03);
      M.mat([0.2, 0.5, 2.4], 5).b(s * 0.6, 2.66, 2.6, 0.7, 0.16, 0.3);
      M.mat('steel', 7).t([s * 0.35, 2.85, -3.4], [s * 0.35, 2.95, 2], 0.045, 6);
    });
    for (let i = 0; i < 12; i++) M.t([-0.35, 2.86 + i * 0.008, -3.2 + i * 0.45], [0.35, 2.86 + i * 0.008, -3.2 + i * 0.45], 0.025, 5);
  },
  police: (M) => {
    M.mat('white').bl(0, 0.78, 0, 1.86, 0.72, 4.6, 0.25);
    M.mat('black').bl(0, 1.28, -0.25, 1.6, 0.72, 2.5, 0.3);
    M.mat('navy').b(0, 0.78, 0, 1.88, 0.16, 3.4);
    [-1, 1].forEach((s) => {
      [1.4, -1.4].forEach((z) => M.mat('black').t([s * 0.65, 0.36, z], [s * 0.95, 0.36, z], 0.36, 16).mat('steel', 7).t([s * 0.94, 0.36, z], [s * 0.965, 0.36, z], 0.18, 10));
      M.mat(s > 0 ? [2.2, 0.15, 0.15] : [0.2, 0.5, 2.4], 5).b(s * 0.34, 1.7, -0.2, 0.6, 0.12, 0.2);
    });
  },
  stove: (M) => {
    M.mat('steel', 7).b(0, 0.5, 0, 1.2, 0.82, 0.8);
    M.mat('black').b(0, 0.92, 0, 1.12, 0.03, 0.72);
    [-0.3, 0.3].forEach((x) => M.mat('steel', 7).cyl(x, 0.95, 0, 0.24, 0.32, 18).mat('dark').cyl(x, 1.27, 0, 0.25, 0.03, 18));
    M.mat([1.6, 0.6, 0.12], 5).b(0, 0.72, 0.405, 0.9, 0.02, 0.01);
  },
  hood: (w) => (M) => {
    M.mat('steel', 7).b(0, 0.12, 0, w, 0.24, 1).b(0, 0.4, -0.2, w * 0.6, 0.36, 0.5);
    M.mat(COOL, 5).b(0, -0.005, 0, w - 0.3, 0.01, 0.12);
  },
  rack: (w) => (M) => {
    M.mat('steel', 7);
    [-1, 1].forEach((a) => [-1, 1].forEach((b) => M.t([(a * w) / 2, f, b * 0.28], [(a * w) / 2, 2, b * 0.28], 0.02, 5)));
    [0.4, 1.0, 1.6].forEach((y, j) => {
      M.mat('steel', 7).b(0, y, 0, w, 0.03, 0.6);
      for (let i = 0; i < w / 0.34 - 1; i++) M.mat(['pale', 'white', 'steel', 'orange'][(i + j) % 4]).b(-w / 2 + 0.26 + i * 0.34, y + 0.14, 0, 0.28, 0.24, 0.42);
    });
  },
};
const canopy = (M, w, d, y, x = 0, z = 0) => {
  M.mat('steel', 7);
  [-1, 1].forEach((s) => M.t([x + s * (w / 2 - 0.15), 0, z + d / 2 - 0.15], [x + s * (w / 2 - 0.15), y, z + d / 2 - 0.15], 0.055, 8));
  M.mat('white').b(x, y, z, w, 0.07, d);
  M.mat('pale');
  for (let i = 0; i < d / 0.4; i++) M.b(x, y + 0.08, z - d / 2 + 0.2 + i * 0.4, w, 0.1, 0.05);
  M.mat(LAMP, 5).b(x, y - 0.045, z, w - 0.6, 0.02, 0.06);
};
const flatRoof = (M, o, xs) => {
  M.lay(0);
  xs.forEach((x) => M.at(x, -o.L * 0.22, 0, A.fan, o.eave + 0.24));
};
/* toilets for men and women under one roof, back to back with the service shaft */
const toilets = (half, n) =>
  function (M) {
    const o = this.o,
      w = half / n;
    M.lay(2);
    [-1, 1].forEach((s) => {
      for (let i = 0; i < n; i++) M.at(s * (0.35 + (i + 0.5) * w), -o.L / 2 + 1.15, 0, A.stall(w, 1.5));
      M.at(s * (half * 0.42 + 0.3), o.L / 2 - 0.45, 180, A.basins(Math.floor(n * 0.62)));
      M.at(s * (0.35 + half - 0.35), o.L / 2 - 1.6, -s * 90, (Q) => Q.mat('grey').b(0, 1.1, 0, 0.3, 0.36, 0.2).b(0.5, 0.45, 0, 0.36, 0.7, 0.3));
    });
    M.mat('panel').b(0, 1.36, 0, 0.12, 2.6, o.L - 0.3);
    M.lay(1);
    /* front wall with one entrance at each end, behind a privacy screen */
    M.mat(o.skin, 1).b(0, o.eave / 2, o.L / 2, o.W - 5, o.eave, 0.1);
    [-1, 1].forEach((s) => {
      const x = s * (o.W / 2 - 1.55);
      M.mat(o.skin, 1).b(s * (o.W / 2 - 0.3), o.eave / 2, o.L / 2, 0.6, o.eave, 0.1);
      M.lay(3).mat(s < 0 ? 'navy' : 'plum').b(x - s * 0.2, 1.15, o.L / 2 + 1.6, 2.3, 2.1, 0.08);
      M.pic(x - s * 0.2, 1.75, o.L / 2 + 1.65, 2.1, 0.262, sg(s < 0 ? 'men' : 'women'), 1);
      M.at(x, o.L / 2 + 0.4, 0, A.steps(2.4));
      M.lay(1);
    });
    M.lay(3);
    canopy(M, o.W + 0.6, 2.2, o.eave - 0.35, 0, o.L / 2 + 1.1);
    M.at(0, o.L / 2 + 0.75, 0, A.grate(o.W - 6));
    M.at(o.W / 2 + 0.3, -1.5, 90, (Q) => Q.mat('grey').t([0, 0, 0], [0, 2.4, 0], 0.09, 8).t([0.4, 0, 0], [0.4, 2.4, 0], 0.06, 8));
    flatRoof(M, o, [-half * 0.75, -half * 0.3, half * 0.3, half * 0.75]);
    M.lay(0).mat('white').b(half * 0.52, o.eave + 0.6, 1.2, 1.3, 0.7, 1).b(-half * 0.52, o.eave + 0.6, 1.2, 1.3, 0.7, 1);
  };

const AREAS = [
  {
    id: 'wc',
    o: { W: 17, L: 7, kind: 'flat', skin: 'panel', eave: 3, rise: 0.4, over: 0.15, band: 'blue', walls: ['solid', 'solid', 'solid', 'open'], floor: ['tile', 6], sign: 'wc', signW: 4.2, signY: 3.42, step: 4 },
    lights: [[-6, 2.7, 0], [-2.5, 2.7, 0], [2.5, 2.7, 0], [6, 2.7, 0]],
    cool: 1,
    parts: [['mens', [-7.2, 1.8, 5]], ['womens', [7.2, 1.8, 5]], ['cubicles', [-4, 1.6, -1.6]], ['basins', [3.7, 1.1, 2.8]], ['shaft', [8.7, 1.8, -1.4]], ['exhaust', [-2.4, 3.3, -1.6], [-2.4, 1.5, -2.6]], ['drain', [0, 0.2, 4.2]], ['ramp', [-6.9, 0.3, 4.4]]],
    eye: { x: -7.2, y: 1.75, z: 1.2, a: -1.05, b: -0.08 },
    make: toilets(8, 8),
  },
  {
    id: 'shower',
    o: { W: 12, L: 7, kind: 'flat', skin: 'panel', eave: 3, rise: 0.4, over: 0.15, band: 'teal', walls: ['solid', 'solid', 'solid', 'open'], floor: ['tile', 6], sign: 'shower', signW: 3.6, signY: 3.4, step: 4 },
    lights: [[-3, 2.7, -1], [3, 2.7, -1], [-3, 2.7, 2], [3, 2.7, 2]],
    cool: 1,
    parts: [['mens', [-4.7, 1.8, 5]], ['womens', [4.7, 1.8, 5]], ['showers', [-2.8, 2, -1.6]], ['changing', [2.6, 0.7, 1.6]], ['heater', [6.6, 1.4, -1.2]], ['exhaust', [1.7, 3.3, -1.6], [1.7, 1.5, -2.6]], ['drain', [0, 0.2, 4.2]], ['ramp', [-4.4, 0.3, 4.4]]],
    eye: { x: -4.8, y: 1.75, z: 1.8, a: -0.75, b: -0.08 },
    make(M) {
      const o = this.o;
      M.lay(2);
      [-1, 1].forEach((s) => {
        for (let i = 0; i < 5; i++) M.at(s * (0.6 + i * 1.1 + 0.4), -2.3, 0, A.stall(1.1, 1.7, 1));
        M.at(s * 2.4, 1.5, 0, (Q) => Q.mat('oak', 4).b(0, 0.5, 0, 3, 0.06, 0.4).mat('steel', 7).b(-1.3, 0.3, 0, 0.05, 0.4, 0.34).b(1.3, 0.3, 0, 0.05, 0.4, 0.34));
        M.at(s * 2.2, 3.1, 180, A.basins(4));
      });
      M.mat('panel').b(0, 1.36, 0, 0.12, 2.6, 6.7);
      M.lay(1).mat(o.skin, 1).b(0, 1.5, 3.5, 7, 3, 0.1);
      [-1, 1].forEach((s) => {
        M.lay(1).mat(o.skin, 1).b(s * 5.7, 1.5, 3.5, 0.6, 3, 0.1);
        M.lay(3).mat(s < 0 ? 'navy' : 'plum').b(s * 4.3, 1.15, 5.1, 2.1, 2.1, 0.08);
        M.pic(s * 4.3, 1.75, 5.15, 1.95, 0.244, sg(s < 0 ? 'men' : 'women'), 1);
        M.at(s * 4.45, 3.9, 0, A.steps(2.2));
      });
      M.lay(3);
      canopy(M, 12.6, 2.2, 2.65, 0, 4.6);
      M.at(0, 4.25, 0, A.grate(6));
      M.at(6.5, -1.2, 0, (Q) => Q.mat('white').cyl(0, 0.1, 0, 0.36, 1.8, 18).cyl(0, 0.1, 0.9, 0.36, 1.8, 18).mat('steel', 7).t([0, 1.9, 0], [0, 2.3, 0], 0.04, 6).t([0, 2.3, 0], [-0.4, 2.3, 0], 0.04, 6));
      flatRoof(M, o, [-4, -1.4, 1.4, 4]);
    },
  },
  {
    id: 'wudu',
    o: { W: 11, L: 7, nz: 1, kind: 'sail', eave: 2.9, rise: 1, over: 0.6, band: 'teal', walls: ['open', 'open', 'open', 'open'], floor: ['tile', 6], sign: 'wudu', signW: 3.2, signY: 2.6, step: 3.5 },
    lights: [[-3, 2.8, 0], [3, 2.8, 0]],
    cool: 1,
    parts: [['taps', [-2.4, 1.05, -2.3]], ['seats', [2.4, 0.5, -0.9]], ['channel', [-2.4, 0.25, 1.5]], ['divider', [0, 1.5, 0]], ['shoes', [4.6, 0.8, 3]], ['manifold', [5.6, 1.2, -2.6]], ['mist', [-5.3, 2.6, 2]], ['drain', [0, 0.2, 3.7]]],
    eye: { x: -5, y: 1.75, z: -0.1, a: -1.2, b: -0.2 },
    make(M) {
      M.lay(2);
      [-1, 1].forEach((s) => {
        M.at(s * 2.8, -2.4, 0, A.wudu(6));
        M.at(s * 2.8, 1.7, 180, A.wudu(6));
        M.at(s * 4.3, 3.1, 0, T.shelf(1.7, 0.85, 'shoes'));
      });
      M.at(0, 0, 90, T.part(6, 2, 'sky'));
      M.lay(3);
      M.mat('steel', 7).t([5.6, 0, -2.8], [5.6, 1.5, -2.8], 0.07, 8).t([5.6, 0, -2.4], [5.6, 1.5, -2.4], 0.05, 8).b(5.6, 1.1, -2.6, 0.2, 0.3, 0.7);
      M.at(0, 3.75, 0, A.grate(9));
      M.mat('steel', 7).t([-5.5, 2.7, -3.4], [-5.5, 2.7, 3.4], 0.02, 5).t([5.5, 2.7, -3.4], [5.5, 2.7, 3.4], 0.02, 5);
    },
  },
  {
    id: 'laundry',
    o: { W: 7, L: 6, kind: 'flat', skin: 'panel', eave: 2.7, rise: 0.4, over: 0.15, band: 'teal', walls: ['solid', 'solid', 'solid', 'open'], floor: ['tile', 6], sign: 'laundry', signW: 3, step: 3.5 },
    lights: [[-1.8, 2.5, -1], [1.8, 2.5, -1]],
    cool: 1,
    parts: [['washers', [-1.8, 1, -2.5]], ['sinks', [2, 1.1, -2.5]], ['lines', [1.7, 1.9, 0.6]], ['folding', [-2.6, 1, 1]], ['drain', [0, 0.2, 3.4]]],
    eye: { x: -0.9, y: 1.75, z: 2.6, a: -0.12, b: -0.12 },
    make(M) {
      M.lay(2);
      for (let i = 0; i < 4; i++) M.at(-2.9 + i * 0.75, -2.6, 0, A.washer);
      M.at(1.9, -2.5, 0, A.basins(3));
      M.at(-2.8, 1, 90, T.table(2.4, 0.8));
      M.mat('steel', 7);
      [0.2, 1].forEach((z, k) => {
        M.mat('steel', 7).t([0.2, 2.0, z], [3.3, 2.0, z], 0.01, 4);
        for (let i = 0; i < 5; i++) M.mat(['white', 'cream', 'sky', 'pale'][(i + k) % 4]).b(0.5 + i * 0.62, 1.62 - (i % 3) * 0.06, z, 0.5, 0.74 + (i % 3) * 0.12, 0.02);
      });
      M.lay(3).at(0, 3.45, 0, A.grate(5));
      flatRoof(M, this.o, [-2, 2]);
    },
  },
  {
    id: 'waste',
    o: { W: 7, L: 6, kind: 'yard', eave: 2.4, rise: 1, floor: ['concrete', 6], sign: 'waste', signW: 2.6, signY: 2.35, signAt: [-2, 3] },
    lights: [[0, 3, 0]],
    parts: [['compactor', [1.7, 1.8, -1.2]], ['bins', [-2, 1.1, -1.8]], ['recycling', [-2.4, 0.9, 1.4]], ['wash', [3.2, 0.8, 1.8]], ['screenfence', [0, 1.9, -3]]],
    eye: { x: 0, y: 1.8, z: 3.6, a: 0.05, b: -0.1 },
    make(M) {
      M.lay(2);
      [-2.8, -1.3].forEach((x) => [-2.1, -0.8].forEach((z, i) => M.at(x, z, 0, A.skip(i ? 'leaf' : 'green'))));
      M.at(1.7, -1.2, 0, (Q) => {
        Q.mat('leaf').b(0, 1.0, 0, 2.3, 1.7, 2.9).mat('dark').b(0, 1.95, -0.7, 2.1, 0.2, 1.3).b(0, 1.2, 1.46, 1.6, 0.9, 0.02);
        Q.mat('yellow').b(0, 0.3, 1.47, 2.3, 0.14, 0.02).mat('steel', 7).b(1.3, 1.2, 0.6, 0.3, 1.2, 0.6);
      });
      ['blue', 'yellow', 'orange'].forEach((c, i) => M.at(-3 + i * 0.6, 1.6, 0, T.bin(c)));
      M.at(3.1, 1.9, 0, (Q) => Q.mat('steel', 7).t([0, 0, 0], [0, 1, 0], 0.03, 6).mat('green').cyl(0, 0.6, 0.08, 0.16, 0.08));
      M.lay(3);
      M.at(0, -3.1, 0, A.fence(7.2, 2, 'leaf'));
      [-1, 1].forEach((s) => M.at(s * 3.6, 0, 90, A.fence(6, 2, 'leaf')));
    },
  },
  {
    id: 'kitchen',
    o: { W: 14, L: 9, kind: 'flat', skin: 'panel', eave: 3.2, rise: 0.4, over: 0.15, band: 'orange', walls: ['solid', 'window', 'solid', 'open'], floor: ['tile', 6], sign: 'kitchen', signW: 3.8, signY: 3.6, step: 3.5 },
    lights: [[-4.5, 2.9, -1], [0, 2.9, -1], [4.5, 2.9, -1], [0, 2.9, 3]],
    cool: 1,
    parts: [['cooking', [-3, 1.3, -3.7]], ['hood', [-3, 2.5, -3.7], [-1, 1.5, -3.7]], ['prep', [-1.5, 1, -0.8]], ['holding', [4.6, 1.4, -3.6]], ['handout', [0, 1.2, 3.6]], ['coldchain', [6.2, 1.5, 0.2]], ['grease', [7.7, 0.5, 2.4]], ['gas', [-7.7, 0.9, -3]]],
    eye: { x: 4.8, y: 1.8, z: 2.4, a: 0.72, b: -0.1 },
    make(M) {
      M.lay(2);
      for (let i = 0; i < 5; i++) M.at(-6 + i * 1.3, -3.9, 0, A.stove);
      M.at(-3.4, -3.9, 0, A.hood(6.8), 2.2);
      [-3.2, 0.2].forEach((x) => M.at(x, -0.9, 0, (Q) => {
        Q.mat('steel', 7).b(0, 0.86, 0, 3, 0.05, 0.9).b(0, 0.35, 0, 2.9, 0.03, 0.8);
        [-1, 1].forEach((a) => [-1, 1].forEach((b) => Q.t([a * 1.42, f, b * 0.4], [a * 1.42, 0.86, b * 0.4], 0.025, 5)));
        for (let i = 0; i < 5; i++) Q.mat(['leaf', 'orange', 'cream', 'red', 'pale'][i]).b(-1.1 + i * 0.52, 0.95, (i % 2) * 0.2 - 0.1, 0.36, 0.12, 0.3);
      }));
      [3.6, 4.9, 6.1].forEach((x) => M.at(x, -3.9, 0, A.rack(1.1)));
      [-1, 0].forEach((z) => M.at(6.4, z + 0.4, -90, T.fridge));
      M.at(0, 3.5, 0, T.counter(8, 'white', 'pale'));
      for (let i = 0; i < 9; i++) M.at(-3.4 + i * 0.85, 3.45, 0, (Q) => { for (let k = 0; k < 3; k++) Q.mat(k % 2 ? 'cream' : 'white').b(0, 0.06 + k * 0.11, 0, 0.42, 0.1, 0.34); }, 1.09);
      M.at(-6, 1.4, 90, A.basins(3));
      M.lay(3);
      canopy(M, 14.4, 2, 2.75, 0, 5.5);
      M.at(-7.7, -3, 90, (Q) => [-0.6, -0.2, 0.2, 0.6].forEach((x) => Q.mat('orange').cyl(x, 0, 0, 0.17, 1.2, 12).mat('steel', 7).cyl(x, 1.2, 0, 0.06, 0.14, 8)));
      M.mat('concrete').b(7.8, 0.15, 2.4, 1, 0.3, 1.6).mat('steel', 7).b(7.8, 0.32, 2.4, 0.7, 0.04, 1.2);
      M.lay(0);
      [-4.5, -2].forEach((x) => M.mat('steel', 7).b(x, 4.1, -3.2, 0.7, 1.4, 0.7).b(x, 4.9, -3.2, 0.95, 0.12, 0.95));
      M.mat('white').b(3.5, 3.85, -1, 2, 0.9, 1.3);
    },
  },
  {
    id: 'store',
    o: { W: 14, L: 9, kind: 'yard', eave: 3, rise: 1, floor: ['concrete', 6] },
    lights: [[-3, 3.4, 0], [3, 3.4, 0]],
    parts: [['reefer', [-3.6, 2.9, -2.8]], ['dry', [3.4, 2.9, -2.8]], ['stock', [-4.6, 1.6, 1.6]], ['disposables', [-0.4, 1.6, 1.6]], ['forklift', [3.6, 1.6, 1.6]], ['dock', [5.6, 0.5, 3.6]]],
    eye: { x: 3.4, y: 1.9, z: 4.3, a: 0.5, b: -0.1 },
    make(M) {
      M.lay(2);
      M.at(-3.5, -2.8, 0, A.box20('white', 1));
      M.at(3.4, -2.8, 0, A.box20('moss'));
      M.pic(-3.4, 2.1, -1.54, 3.2, 0.4, sg('coldstore'), 1).pic(3.4, 2.1, -1.54, 3.2, 0.4, sg('store'), 1);
      [-5.6, -4.1].forEach((x) => [0.9, 2.3].forEach((z, i) => M.at(x, z, 0, T.water(3, 3, 5 - i))));
      [-1.6, -0.2, 1.2].forEach((x, i) => [0.9, 2.3].forEach((z, k) => M.at(x, z, 0, A.pallet(i === 1 ? 'cream' : 'card', 3 + ((i + k) % 2)))));
      M.at(3.7, 1.6, -30, (Q) => {
        Q.mat('yellow').b(0, 0.7, -0.3, 1.1, 0.7, 1.5).b(0, 1.2, -0.85, 1.0, 0.4, 0.4).mat('dark').b(0, 1.12, -0.2, 0.5, 0.1, 0.5);
        [-1, 1].forEach((s) => {
          Q.mat('dark').t([s * 0.48, 1, -0.9], [s * 0.48, 2.1, -0.7], 0.03, 5).t([s * 0.48, 1, 0.3], [s * 0.48, 2.1, 0.1], 0.03, 5).t([s * 0.35, 0.2, 0.6], [s * 0.35, 2.3, 0.6], 0.05, 6);
          Q.mat('steel', 7).b(s * 0.28, 0.24, 1.15, 0.12, 0.05, 1.1);
          [0.35, -0.8].forEach((z) => Q.mat('black').t([s * 0.42, 0.28, z], [s * 0.62, 0.28, z], 0.28, 14));
        });
        Q.mat('dark').b(0, 2.12, -0.3, 1.1, 0.06, 1);
      });
      M.lay(3).mat('yellow').b(5.6, 0.08, 3.6, 2.4, 0.03, 0.12).b(5.6, 0.08, 1, 2.4, 0.03, 0.12);
    },
  },
  {
    id: 'station',
    o: { W: 6, L: 4, nz: 1, kind: 'sail', eave: 2.6, rise: 0.9, over: 0.4, band: 'blue', walls: ['open', 'open', 'open', 'open'], floor: ['sand', 6], sign: 'station', signW: 3, signY: 2.35, step: 3 },
    lights: [[0, 2.5, 0]],
    cool: 1,
    parts: [['dispensers', [-1.9, 1.3, -1.2]], ['icemaker', [1.9, 1.6, -1.2]], ['drinks', [0.3, 1.8, -1.3]], ['cups', [0, 1.2, 0.9]], ['drain', [0, 0.2, 2.2]]],
    eye: { x: 0, y: 1.7, z: 1.95, a: 0.02, b: -0.08 },
    make(M) {
      M.lay(2);
      [-2.6, -2, -1.4].forEach((x) => M.at(x, -1.5, 0, T.cooler));
      [-0.2, 0.62].forEach((x) => M.at(x, -1.5, 0, T.fridge));
      M.at(1.95, -1.4, 0, (Q) => {
        Q.mat('steel', 7).b(0, 1, 0, 1, 1.7, 0.7).mat('dark').b(0, 0.9, 0.355, 0.6, 0.5, 0.01).mat('ice').b(0, 1.5, 0.356, 0.8, 0.3, 0.01);
      });
      M.at(0, 1, 0, T.counter(3.4, 'blue'));
      M.at(0.6, 1, 0, T.juice(7), 1.09);
      M.at(-0.8, 1, 0, T.plates, 1.09);
      M.lay(3).at(0, 2.3, 0, A.grate(4)).at(2.8, 1.6, 0, T.bin('grey')).at(-2.8, 1.6, 0, T.bin('leaf'));
    },
  },
  {
    id: 'women',
    o: { W: 14, L: 10, nx: 2, nz: 1, kind: 'peaks', eave: 2.9, rise: 3, band: 'plum', walls: ['solid', 'solid', 'solid', 'solid'], door: 2.2, floor: ['plum', 3], sign: 'womenonly', signW: 4.4, step: 3.5 },
    lights: [[-3.5, 3.1, 0], [3.5, 3.1, 0]],
    parts: [['saf', [-3.4, 0.2, -1.6]], ['quran', [-6.4, 1.2, -1]], ['lounge', [4, 0.8, -3.4]], ['changing', [5.6, 1.6, 2.4]], ['screenentry', [0, 1.6, 3.4]], ['tea', [6.2, 1.2, -0.6]], ['cooling', [6.6, 2.4, -3], [7.8, 0.9, -3]], ['shoes', [-3, 0.7, 4.4]]],
    eye: { x: -0.6, y: 1.8, z: 2.2, a: -0.35, b: -0.08 },
    make(M) {
      const o = this.o;
      M.lay(2);
      M.at(0, 3.2, 0, T.part(3.2, 1.9, 'cream'));
      M.at(0.6, -2.6, 90, T.part(4.4, 1.5, 'cream'));
      M.at(-6.6, -1, 90, T.shelf(2, 1.6, 'books'));
      [2.6, 4.9].forEach((x) => M.at(x, -4.3, 0, T.sofa(3, 'plum')));
      M.at(1.5, -1.8, 90, T.sofa(3, 'cream'));
      M.at(4, -2.6, 0, T.table(1.6, 0.7, 0.42));
      M.at(6.4, -0.8, -90, T.counter(1.8, 'plum')).at(6.4, -0.8, -90, T.urns, 0.18);
      M.at(5.4, 1.4, 0, T.part(2.8, 1.9, 'sky')).at(4, 2.8, 90, T.part(2.6, 1.9, 'sky'));
      M.at(5.8, 4.4, 180, T.table(1.8, 0.7, 0.86, 'white'));
      M.at(-3.4, 4.5, 180, T.shelf(4, 0.85, 'shoes'));
      M.at(-6.4, 4.2, 0, T.plant).at(0, -4.5, 0, T.plant);
      [-3.5, 3.5].forEach((x) => M.at(x, 0, 0, T.ring(1), 3.1));
      acs(M, o, [-3, 1.5], 2.45);
      cond(M, o, [-3]);
    },
  },
  {
    id: 'luggage',
    o: { W: 5, L: 9, nz: 1, nx: 1, kind: 'gable', bays: 3, eave: 2.7, rise: 1.2, over: 0.3, band: 'grey', walls: ['solid', 'solid', 'solid', 'solid'], door: 2.6, floor: ['pale', 6], sign: 'luggage', signW: 2.8, signY: 3.1, step: 3 },
    lights: [[0, 2.9, -2.4], [0, 2.9, 1.6]],
    parts: [['racks', [-2, 1.6, -2]], ['bags', [1.8, 0.8, -2.6]], ['tags', [1.4, 1.2, 2.6]], ['trolley', [-1.4, 0.8, 3]], ['cctv', [2.3, 2.4, 4]]],
    eye: { x: 0.2, y: 1.7, z: 3.6, a: 0.03, b: -0.1 },
    make(M) {
      const o = this.o,
        cs = ['navy', 'red', 'teal', 'dark', 'plum', 'blue', 'sand', 'leaf'];
      M.lay(2);
      M.at(-1.95, -1.2, 90, (Q) => {
        [0.25, 1.05, 1.85].forEach((y) => Q.mat('steel', 7).b(0, y, 0, 6, 0.04, 0.7));
        for (let i = 0; i < 5; i++) [-1, 1].forEach((b) => Q.mat('steel', 7).t([-3 + i * 1.5, f, b * 0.33], [-3 + i * 1.5, 2.3, b * 0.33], 0.025, 5));
        for (let j = 0; j < 2; j++) for (let i = 0; i < 11; i++) Q.at(-2.7 + i * 0.54, 0, (i * 7) % 9 - 4, T.bag(cs[(i * 3 + j) % 8], 0.5), 0.2 + j * 0.8);
      });
      for (let i = 0; i < 12; i++) M.at(1.2 + (i % 2) * 0.62, -3.9 + Math.floor(i / 2) * 0.62, (i * 13) % 20 - 10, T.bag(cs[(i * 5) % 8], 0.54 + (i % 3) * 0.09));
      M.at(1.4, 2.6, 0, T.counter(1.7, 'grey')).at(1.2, 2.6, 180, T.laptop, 1.09).at(1.4, 1.8, 0, T.chair('navy'));
      M.at(-1.4, 3, 20, (Q) => {
        Q.mat('steel', 7).b(0, 0.24, 0, 0.7, 0.04, 1.1).t([-0.32, 0.24, -0.52], [-0.32, 1.05, -0.6], 0.02, 5).t([0.32, 0.24, -0.52], [0.32, 1.05, -0.6], 0.02, 5).t([-0.32, 1.05, -0.6], [0.32, 1.05, -0.6], 0.02, 5);
        Q.at(0, 0.1, 90, T.bag('red', 0.56), 0.16);
      });
      M.mat('white').b(2.2, 2.45, 4.1, 0.12, 0.12, 0.26);
      acs(M, o, [-1], 2.3);
    },
  },
  {
    id: 'gate',
    o: { W: 9, L: 4, kind: 'yard', eave: 4, rise: 1, floor: ['pale', 6] },
    lights: [[-1.5, 3.6, 0], [2.4, 3, 0]],
    parts: [['arch', [-1.2, 4.6, 0]], ['turnstiles', [-1.2, 1.2, 0]], ['nusuk', [-2.9, 1.5, 1.4]], ['booth', [3.2, 1.9, -0.2]], ['accessible', [1.2, 1.1, 0]], ['barriers', [-2.9, 0.9, 2.8]], ['cctv', [1.6, 3.5, 0.6]]],
    eye: { x: -0.9, y: 1.75, z: 3.4, a: -0.08, b: 0 },
    make(M) {
      M.lay(3);
      M.mat('white', 7);
      [-3.9, 1.95].forEach((x) => M.b(x, 2, 0, 0.36, 4, 0.5));
      M.mat('white').b(-0.98, 4.2, 0, 6.7, 0.9, 0.6);
      M.mat('green').b(-0.98, 4.72, 0, 6.8, 0.12, 0.7);
      M.pic(-0.98, 4.2, 0.31, 5.6, 0.7, sg('gate'), 1);
      M.at(-0.98, -0.31, 180, (Q) => Q.pic(0, 4.2, 0, 5.6, 0.7, sg('gate'), 1));
      M.mat(LAMP, 5).b(-0.98, 3.72, 0, 5.4, 0.04, 0.3);
      M.lay(2);
      [-3.3, -2.35, -1.4, -0.45].forEach((x) => M.at(x, 0, 0, A.turnstile));
      M.mat('ice').b(1.1, 0.75, 0, 1.1, 0.8, 0.03).mat('steel', 7).b(0.42, 0.58, 0, 0.18, 0.98, 1.2).b(1.7, 0.55, 0, 0.08, 1, 0.08);
      M.at(3.2, -0.2, 0, A.booth());
      M.at(3.2, -0.6, 0, T.chair('navy')).at(2.9, 0.25, 0, T.laptop, 1.13);
      M.at(-3.5, 1.5, 0, (Q) => Q.mat('dark').t([0, f, 0], [0, 1.3, 0], 0.03, 6).b(0, 1.4, 0, 0.3, 0.36, 0.06).mat([0.3, 1.5, 0.8], 5).b(0, 1.4, 0.035, 0.24, 0.26, 0.01));
      M.mat('white').b(1.95, 3.5, 0.45, 0.14, 0.14, 0.32);
      M.lay(3);
      [-3.3, -1.9, -0.5, 0.9].forEach((x) => M.at(x, 2.3, 0, T.queue(3)));
      [-1, 1].forEach((s) => M.at(s * 4.6, 0, 90, A.fence(3.6, 1.6)));
    },
  },
  {
    id: 'clinic',
    o: { W: 9, L: 9, kind: 'flat', skin: 'panel', eave: 3, rise: 0.4, over: 0.15, band: 'red', walls: ['window', 'solid', 'solid', 'solid'], door: 2.2, floor: ['pale', 6], sign: 'clinic', signW: 3.4, step: 3 },
    lights: [[-2.4, 2.7, -2], [2.4, 2.7, -2], [0, 2.7, 2.4]],
    cool: 1,
    parts: [['doctor', [-2.8, 1.2, -2.8]], ['beds', [3, 0.9, -2]], ['pressure', [1.4, 1.4, 2]], ['medicine', [0, 1.8, -4.1]], ['waiting', [-3.6, 0.8, 2.4]], ['oxygen', [4, 1.2, -4]], ['cooling', [4.3, 2.5, 1], [5.2, 0.9, 1]], ['ups', [4, 1.1, 3.6]]],
    eye: { x: -0.2, y: 1.8, z: 3.9, a: 0.06, b: -0.1 },
    make(M) {
      const o = this.o;
      M.lay(2);
      M.at(-2.7, -2.8, 0, T.desk(1.8)).at(-2.7, -3.6, 0, T.arm('teal'));
      [-3.1, -2.3].forEach((x) => M.at(x, -1.8, 180, T.chair('teal')));
      M.at(-0.7, -2.9, 90, T.part(2.8, 1.9, 'sky'));
      [-3, -0.6].forEach((z) => { M.at(3.2, z, -90, T.bed); M.at(4.2, z + 0.7, 0, T.iv); M.at(3, z + 1.2, 0, T.part(2.6, 1.9, 'sky')); });
      M.at(0.6, -4.1, 0, T.cabinet(1.5, 2)).at(4, -4.1, 0, T.oxygen);
      M.at(1.5, 2, 0, T.table(1.5, 0.7)).at(1.1, 2, 0, T.vitals).at(1.9, 2.8, 180, T.chair('navy'));
      M.at(1.8, 2, 0, (Q) => Q.mat('white').b(0, 0.08, 0, 0.26, 0.14, 0.2).mat('navy').t([-0.24, 0.05, 0.05], [-0.24, 0.05, 0.3], 0.06, 10), 0.77);
      for (let i = 0; i < 4; i++) M.at(-4, 0.8 + i * 0.62, 90, T.chair('teal'));
      M.at(4, 3.8, 180, (Q) => Q.mat('dark').b(0, 0.6, 0, 0.6, 1, 0.5).mat([0.3, 1.5, 0.6], 5).b(0, 0.9, 0.255, 0.2, 0.06, 0.01));
      M.at(0.7, 3.2, 0, T.wheelchair);
      acs(M, o, [1, -3], 2.55);
      cond(M, o, [1]);
      M.lay(1).at(-3.2, 4.52, 0, (Q) => crescent(Q, 0, 1.6, 0.05, 0.6));
      M.lay(0).mat('white').b(-2, 3.6, -2, 1.6, 0.7, 1.1);
      M.lay(3).at(0, 4.9, 0, A.steps(2.4));
    },
  },
  {
    id: 'help',
    o: { W: 6, L: 7, nx: 1, nz: 1, kind: 'peaks', eave: 2.8, rise: 2.4, band: 'blue', walls: ['solid', 'solid', 'solid', 'open'], floor: ['pale', 6], sign: 'help', signW: 4.4, step: 3 },
    lights: [[0, 3, -1], [0, 2.8, 2]],
    cool: 1,
    parts: [['desk', [0, 1.3, 1]], ['found', [-1.6, 1.4, -3.1]], ['bigmap', [1.5, 2, -3.3]], ['hotline', [1.4, 1.3, 1]], ['waiting', [2.4, 0.8, -0.8]], ['cooling', [2.8, 2.4, -1.6], [3.9, 0.9, -1]]],
    eye: { x: -0.6, y: 1.7, z: 3.3, a: -0.12, b: -0.05 },
    make(M) {
      const o = this.o;
      M.lay(2);
      M.at(0, 1, 0, T.counter(4.2, 'blue'));
      M.pic(0, 0.6, 1.29, 3.4, 0.425, sg('nusuk'));
      [-1.3, 0.3].forEach((x) => { M.at(x, 0.95, 180, T.laptop, 1.09); M.at(x, 0.2, 0, T.chair('navy')); });
      M.at(1.4, 1, 0, (Q) => Q.mat('red').b(0, 0.05, 0, 0.24, 0.09, 0.2).bl(0, 0.12, 0, 0.28, 0.07, 0.08, 0.5), 1.09);
      M.at(-1.6, -3.2, 0, T.shelf(2.4, 2, 'goods', 'white'));
      M.mat('steel', 7).b(1.5, 1.9, -3.4, 2.5, 1.35, 0.05);
      M.pic(1.5, 1.9, -3.36, 2.4, 1.2, IMG.map);
      for (let i = 0; i < 3; i++) M.at(2.6, -1.6 + i * 0.62, -90, T.chair('teal'));
      M.at(0, 0, 0, T.ring(0.85), 3);
      acs(M, o, [-1.6], 2.35);
      cond(M, o, [-1]);
      M.lay(3).at(-1, 4.4, 0, T.queue(2)).at(1, 4.4, 0, T.queue(2));
    },
  },
  {
    id: 'power',
    o: { W: 12, L: 9, kind: 'yard', eave: 3.2, rise: 1, floor: ['concrete', 6], sign: 'danger', signW: 3, signY: 2.45, signAt: [-3.6, 4.55] },
    lights: [[-3, 3.6, 0], [3, 3.6, 0]],
    parts: [['generators', [-2.6, 2.7, -2.4]], ['transformer', [3.8, 2.6, -2.2]], ['panels', [3.8, 2.2, 2]], ['fuel', [-4, 1.5, 2.4]], ['cables', [0.8, 0.4, 0.8]], ['fence', [0, 2.1, 4.5]], ['warning', [-3.6, 2.6, 4.6]], ['extinguisher', [1.6, 0.8, 3.8]]],
    eye: { x: 0.8, y: 1.8, z: 3.9, a: 0.35, b: -0.04 },
    make(M) {
      M.lay(2);
      M.at(-2.6, -2.7, 0, A.generator).at(-2.6, -0.1, 0, A.generator);
      M.at(3.8, -2.4, 0, A.transformer);
      [2.6, 3.6, 4.6].forEach((x) => M.at(x, 1.9, 0, A.panelbox));
      M.at(-4, 2.6, 0, (Q) => Q.mat('grey').b(0, 0.25, 0, 2.3, 0.4, 1.3).mat('white').t([-0.9, 0.9, 0], [0.9, 0.9, 0], 0.48, 20).mat('red').b(0, 1.42, 0, 0.3, 0.12, 0.3));
      M.mat('black').b(0.8, 0.13, 0.6, 4.6, 0.06, 0.4).b(0.4, 0.13, -1, 0.4, 0.06, 3).mat('yellow').b(0.8, 0.165, 0.6, 4.6, 0.01, 0.06);
      M.at(1.6, 3.8, 0, A.firecab);
      M.lay(3);
      M.at(0, -4.6, 0, A.fence(12.2, 2.2)).at(-1.6, 4.6, 0, A.fence(8.8, 2.2)).at(5.4, 4.6, 0, A.fence(1.4, 2.2));
      M.at(2.8, 5.4, 60, A.fence(1.9, 2.2));
      [-1, 1].forEach((s) => M.at(s * 6.1, 0, 90, A.fence(9.2, 2.2)));
      [0, 5.4].forEach((x) => M.at(x, 4.68, 0, A.warn, 1.4));
      [-1, 1].forEach((s) => M.at(s * 6.18, 0, s * 90, A.warn, 1.4));
    },
  },
  {
    id: 'tanks',
    o: { W: 12, L: 9, kind: 'yard', eave: 4.6, rise: 1, floor: ['concrete', 6], sign: 'tanks', signW: 3, signY: 2.5, signAt: [3.6, 4.4] },
    lights: [[-3, 4, 1], [3, 4, 1]],
    parts: [['tanks', [-3.6, 4.6, -1.4]], ['pumps', [-1.6, 1.2, 2.6]], ['booster', [3.9, 1.7, 2.2]], ['pipes', [0.4, 1, 1.4]], ['chlorine', [5, 1.2, 0]], ['level', [-1.7, 2.6, 0.7]], ['fill', [-5.4, 1, 3.4]]],
    eye: { x: 0.6, y: 1.8, z: 4.2, a: 0.1, b: 0.08 },
    make(M) {
      M.lay(2);
      M.at(-3.6, -1.5, 0, A.tank(2.1, 4)).at(1.4, -1.5, 0, A.tank(2.1, 4));
      [-2.4, -0.6].forEach((x) => M.at(x, 2.8, 0, A.pump));
      M.at(3.8, 2.2, 0, (Q) => { [-0.7, 0.1].forEach((x) => Q.mat('blue').cyl(x, 0.3, 0, 0.32, 1.3, 16).bl(x, 1.62, 0, 0.62, 0.3, 0.62, 0.8)); Q.at(1, 0, 0, A.panelbox); });
      M.mat('teal', 7).t([-3.6, 0.5, 0.7], [-3.6, 0.5, 1.8], 0.09, 10).t([1.4, 0.5, 0.7], [1.4, 0.5, 1.8], 0.09, 10).t([-5.4, 0.5, 1.8], [4.6, 0.5, 1.8], 0.1, 10).t([-2.04, 1.5, 2.8], [3.2, 1.5, 2.8], 0.07, 10).t([-5.4, 0.5, 1.8], [-5.4, 0.5, 3.6], 0.09, 10);
      M.mat('red');
      [-3.6, 1.4].forEach((x) => { M.t([x, 0.5, 1.3], [x, 0.85, 1.3], 0.02, 5); M.cyl(x, 0.85, 1.3, 0.14, 0.03, 12); });
      M.at(5, -0.2, 0, (Q) => Q.mat('blue').cyl(-0.3, f, 0, 0.26, 0.85, 14).cyl(0.35, f, 0, 0.26, 0.85, 14).mat('white').b(0, 1.35, -0.3, 0.7, 0.5, 0.2));
      M.mat('ice').b(-1.42, 2.2, -1.5, 0.05, 3.4, 0.08).b(3.58, 2.2, -1.5, 0.05, 3.4, 0.08);
      M.lay(3);
      M.at(0, -4.6, 0, A.fence(12.2, 1.8));
      [-1, 1].forEach((s) => M.at(s * 6.1, 0, 90, A.fence(9.2, 1.8)));
    },
  },
  {
    id: 'firelane',
    o: { W: 6, L: 24, kind: 'yard', painted: 1, eave: 3.6, rise: 1, floor: ['dark', 0], sign: 'fire', signW: 1.7, signY: 2.5, signAt: [-4, 11.8] },
    lights: [[0, 4, -7], [0, 4, 0], [0, 4, 7]],
    parts: [['clearwidth', [0, 0.3, 7]], ['engine', [0, 3.1, -4.6]], ['hosecab', [-3.4, 1.8, 3]], ['hydrant', [3.4, 1, 0.6]], ['exits', [3.5, 2.6, 6.4]], ['marking', [-2.4, 0.2, 9]]],
    eye: { x: 0.6, y: 1.8, z: 10.6, a: 0.03, b: -0.02 },
    make(M) {
      M.lay(2);
      /* painted edges and hatching; on the map the ground plan paints them */
      if (!M.lod) {
        M.mat('red');
        [-1, 1].forEach((s) => M.b(s * 2.85, 0.1, 0, 0.16, 0.02, 24));
        M.mat('yellow');
        for (let i = 0; i < 8; i++) M.at(0, -10.5 + i * 3, 32, (Q) => Q.b(0, 0.1, 0, 5.6, 0.016, 0.16));
        M.at(0, -4.6, 0, A.firetruck);
      }
      [3].forEach((z) => M.at(-3.4, z, 90, A.firecab));
      M.at(3.4, 0.6, 0, A.hydrant);
      [-6, 6.4].forEach((z) => M.at(3.5, z, -90, (Q) => {
        Q.mat('steel', 7).t([0, 0, 0], [0, 2.8, 0], 0.035, 6).mat('green').b(0, 2.6, 0, 0.9, 0.42, 0.05);
        Q.mat([0.4, 2.2, 1.1], 5).b(-0.1, 2.6, 0.03, 0.44, 0.08, 0.01).b(0.16, 2.6, 0.03, 0.08, 0.24, 0.01);
      }));
    },
  },
  {
    id: 'busbay',
    o: { W: 26, L: 5, kind: 'yard', eave: 3, rise: 1, floor: ['pale', 6], sign: 'bus', signW: 3, signY: 3.1, signAt: [-10.6, 2.2] },
    lights: [[-7, 2.8, -1], [0, 2.8, -1], [7, 2.8, -1]],
    cool: 1,
    parts: [['shelter', [0, 3, -1.2]], ['platform', [-8.6, 0.4, 1.6]], ['departures', [4.8, 2.2, -1.6]], ['ramp', [9, 0.4, 2]], ['queue', [-5.2, 1, 0.9]], ['bus', [6.5, 3.6, 4.6]], ['mist', [-6.8, 2.7, 0]]],
    eye: { x: -10.4, y: 1.8, z: 0.8, a: -1.42, b: -0.03 },
    make(M) {
      M.lay(2);
      M.mat('steel', 7);
      for (let i = 0; i < 6; i++) M.t([-8 + i * 3.2, f, -2.1], [-8 + i * 3.2, 2.7, -2.1], 0.06, 8).t([-8 + i * 3.2, 2.7, -2.1], [-8 + i * 3.2, 2.95, 0.5], 0.05, 6);
      M.mat('ice').b(0, 1.4, -2.15, 16.2, 1.9, 0.03);
      for (let i = 0; i < 4; i++) M.at(-6.4 + i * 3.2 + (i > 2 ? 1.2 : 0), -1.6, 0, (Q) => Q.mat('oak', 4).b(0, 0.5, 0, 2.4, 0.06, 0.45).mat('steel', 7).b(-0.9, 0.3, 0, 0.06, 0.4, 0.4).b(0.9, 0.3, 0, 0.06, 0.4, 0.4));
      M.lay(3).mat('white').b(0, 2.9, -0.8, 17, 0.09, 3).mat(LAMP, 5).b(0, 2.84, -0.8, 15, 0.02, 0.08);
      M.lay(2);
      M.at(4.8, -1.8, 0, T.tv(1.8, IMG.board), 2.1);
      M.mat('yellow').b(0, 0.1, 2.3, 25.6, 0.02, 0.2);
      [-7, -3].forEach((x) => M.at(x, 0.9, 90, T.queue(3)));
      M.lay(3).mat('concrete').b(9, 0.06, 2.9, 3, 0.1, 0.8);
      if (!M.lod)
        M.at(6.5, 4.6, 90, (Q) => {
          Q.mat('white').bl(0, 1.95, 0, 2.55, 3, 11.8, 0.12).mat('black').b(0, 2.35, 0, 2.58, 0.95, 10.4).b(0, 2.1, 5.86, 2.1, 1.5, 0.1).mat('green').b(0, 1.25, 0, 2.58, 0.16, 11.2);
          [-1, 1].forEach((s) => [3.7, -3.4].forEach((z) => Q.mat('black').t([s * 0.9, 0.5, z], [s * 1.3, 0.5, z], 0.5, 16)));
        });
    },
  },
  {
    id: 'pubwc',
    o: { W: 24, L: 8, kind: 'flat', skin: 'concrete', eave: 3.4, rise: 0.4, over: 0.2, band: 'blue', walls: ['solid', 'solid', 'solid', 'open'], floor: ['tile', 6], sign: 'pubwc', signW: 5.4, signY: 3.9, step: 4 },
    lights: [[-9, 3, 0], [-5, 3, 0], [-1.6, 3, 0], [1.6, 3, 0], [5, 3, 0], [9, 3, 0]],
    cool: 1,
    parts: [['mens', [-10.6, 1.8, 5.6]], ['womens', [10.6, 1.8, 5.6]], ['cubicles', [-6, 1.6, -2.1]], ['basins', [5.2, 1.1, 3.4]], ['wuduline', [0, 1.1, 5.8]], ['shaft', [12.4, 1.8, -1.4]], ['exhaust', [-3.4, 3.7, -1.8], [-3.4, 1.5, -3]], ['drain', [3.6, 0.2, 4.8]]],
    eye: { x: -10.8, y: 1.8, z: 1.6, a: -1.1, b: -0.08 },
    make(M) {
      toilets(11.5, 11).call(this, M);
      M.lay(3).at(0, 5.9, 0, A.wudu(9));
    },
  },
  {
    id: 'hospital',
    cut: 3,
    o: { W: 24, L: 14, nx: 2, nz: 1, kind: 'peaks', eave: 3.4, rise: 4.4, band: 'red', walls: ['window', 'window', 'solid', 'solid'], door: 4, floor: ['pale', 6], sign: 'hospital', signW: 6, step: 4 },
    lights: [[-8, 3.4, -3], [0, 3.4, -3], [8, 3.4, -3], [-8, 3.4, 4], [0, 3.4, 4], [8, 3.4, 4]],
    cool: 1,
    parts: [['reception', [0, 1.3, 4]], ['emergency', [-8, 1, -4]], ['icu', [8, 1.2, -4]], ['heatstroke', [8, 0.9, 2]], ['pharmacy', [0, 1.8, -6.4]], ['lab', [-9.6, 1.2, 4.6]], ['ambulance', [15, 2, 4]], ['ups', [-13.4, 1.5, -3]]],
    eye: { x: 0.4, y: 1.9, z: 6.2, a: 0.32, b: -0.08 },
    make(M) {
      const o = this.o;
      M.lay(2);
      M.at(0, 4, 0, T.counter(4, 'white')).at(-0.8, 4, 180, T.laptop, 1.09).at(0.8, 4, 180, T.laptop, 1.09).at(-0.8, 3.2, 0, T.chair('teal')).at(0.8, 3.2, 0, T.chair('teal'));
      M.pic(0, 0.62, 4.29, 3, 0.375, sg('reception'));
      for (let i = 0; i < 4; i++) [-1, 1].forEach((s) => {
        const x = s * (3.6 + i * 2.3);
        M.at(x, -5.2, 0, T.bed).at(x + 0.85, -6, 0, T.iv).at(x - 0.9, -6, 0, T.vitals).at(x + 1.15, -5.2, 90, T.part(2.8, 1.9, 'sky'));
      });
      for (let i = 0; i < 4; i++) M.at(3.8 + i * 2.2, 2, 0, T.bed).at(4.6 + i * 2.2, 1.1, 0, T.iv);
      [4.6, 8.6].forEach((x) => M.at(x, 0.2, 0, T.mist));
      M.at(0, -6.6, 0, T.cabinet(2.6, 2.2));
      M.at(-9.6, 4.8, 0, T.table(3, 0.9, 0.9, 'white')).at(-10.4, 4.8, 0, T.vitals).at(-8.8, 4.8, 180, T.laptop, 0.93);
      M.at(-6.4, 4.4, 90, T.part(3.4, 1.9, 'sky'));
      for (let i = 0; i < 5; i++) M.at(-5 + i * 0.62, 6.2, 180, T.chair('teal'));
      M.at(-5.6, 0.4, 20, T.wheelchair).at(-4.6, 0.4, 20, T.wheelchair);
      acs(M, o, [-4, 1], 2.8);
      [-6, 6].forEach((x) => M.at(x, 0, 0, T.ring(1.3), 3.7));
      M.lay(1).at(-6, 7.04, 0, (Q) => crescent(Q, 0, 1.8, 0, 0.8));
      cond(M, o, [-4, 0]);
      M.lay(3).at(15, 4, 8, T.ambulance).at(18.6, 4, 8, T.ambulance).at(-14, -3, 90, A.generator);
    },
  },
  {
    id: 'mistwalk',
    o: { W: 4.4, L: 30, nz: 6, kind: 'sail', eave: 3, rise: 0.9, over: 0.5, band: 'teal', walls: ['open', 'open', 'open', 'open'], floor: ['sand', 6], sign: 'mistwalk', signW: 2.8, signY: 2.7, step: 4.4 },
    lights: [[0, 3, -10], [0, 3, -3], [0, 3, 4], [0, 3, 11]],
    parts: [['membrane', [0, 3.7, -4], [0, 1, -4]], ['mist', [2.2, 2.6, 6]], ['benches', [-1.8, 0.6, 2]], ['water', [1.8, 1.2, 12]], ['exits', [1.9, 2.2, -8]], ['floorlight', [0, 0.2, 9]]],
    eye: { x: 0.3, y: 1.75, z: 14.4, a: 0.02, b: -0.02 },
    make(M) {
      M.lay(2);
      [-9, -2, 5].forEach((z) => M.at(-1.75, z, 90, (Q) => Q.mat('oak', 4).b(0, 0.46, 0, 2.2, 0.06, 0.42).mat('concrete').b(-0.8, 0.27, 0, 0.3, 0.34, 0.4).b(0.8, 0.27, 0, 0.3, 0.34, 0.4)));
      M.at(1.8, 12.4, -90, T.cooler).at(1.8, -12, -90, T.cooler);
      [-8, 7].forEach((z) => M.at(2.1, z, -90, (Q) => Q.mat('steel', 7).t([0, 0, 0], [0, 2.3, 0], 0.03, 6).mat('green').b(0, 2.2, 0, 0.8, 0.36, 0.04).mat([0.4, 2.2, 1.1], 5).b(0, 2.2, 0.025, 0.5, 0.07, 0.01)));
      M.mat([0.5, 0.9, 1.1], 5);
      for (let i = 0; i < 10; i++) [-1, 1].forEach((s) => M.b(s * 1.2, 0.1, -13.5 + i * 3, 0.1, 0.012, 0.5));
      M.lay(3);
      [-1, 1].forEach((s) => {
        M.mat('steel', 7).t([s * 2.2, 2.8, -15], [s * 2.2, 2.8, 15], 0.022, 5);
        for (let i = 0; i < 20; i++) M.mat('sky').bl(s * 2.2, 2.74, -14.4 + i * 1.5, 0.07, 0.1, 0.07, 0.8);
      });
    },
  },
  {
    id: 'civil',
    o: { W: 14, L: 9, kind: 'flat', skin: 'panel', eave: 3.2, rise: 0.4, over: 0.15, band: 'orange', walls: ['window', 'window', 'solid', 'solid'], door: 2.4, floor: ['pale', 6], sign: 'civil', signW: 4, step: 3.5 },
    lights: [[-4, 2.9, -1], [0, 2.9, 1], [4, 2.9, -1]],
    cool: 1,
    parts: [['control', [-3, 1.2, -2.4]], ['radio', [-5.8, 1.4, -3.6]], ['screens', [-3, 2.3, -4.3]], ['policedesk', [3.6, 1.2, -1]], ['gear', [6.2, 1.4, 2.6]], ['engine', [-11, 3, 1]], ['patrol', [10.6, 1.6, 1.4]], ['mast', [6.4, 5.5, -3.8], [7.7, 1.6, -3.8]]],
    eye: { x: 0.2, y: 1.8, z: 3.9, a: 0.35, b: -0.08 },
    make(M) {
      const o = this.o;
      M.lay(2);
      [-4.4, -2, 3.6].forEach((x, i) => { M.at(x, i === 2 ? -1.2 : -2.4, 180, T.desk(2, 2)); M.at(x, i === 2 ? -0.4 : -1.6, 180, T.chair('navy')); });
      M.at(-3, -4.35, 0, T.tv(2.4, IMG.map), 2.2).at(3.6, -4.35, 0, T.tv(2, IMG.board), 2.1);
      M.at(-6.3, -3.6, 90, T.cabinet(1.4, 1.5));
      M.at(0.6, -1.6, 90, T.part(5, 1.9, 'pale'));
      M.at(6.5, 2.6, -90, (Q) => { Q.mat('steel', 7).b(0, 1.8, 0, 2.6, 0.05, 0.3); for (let i = 0; i < 5; i++) Q.mat(i % 2 ? 'yellow' : 'dark').bl(-1 + i * 0.5, 1.25, 0.05, 0.42, 0.9, 0.26, 0.4).mat('red').bl(-1 + i * 0.5, 1.98, 0, 0.3, 0.22, 0.32, 0.7); });
      for (let i = 0; i < 4; i++) M.at(-6.2, 0.6 + i * 0.62, 90, T.chair('teal'));
      acs(M, o, [1.6], 2.7);
      M.lay(3);
      M.pic(4.6, 2.3, 4.58, 2.8, 0.35, sg('police'), 1);
      M.at(-11, 0.6, 0, A.firetruck).at(10.6, 1.4, 0, A.police).at(13.4, 1.4, 0, A.police);
      M.mat('steel', 7).t([7.6, 0, -3.8], [7.6, 9, -3.8], 0.07, 8).b(7.6, 8, -3.8, 0.9, 0.04, 0.04).b(7.6, 7.4, -3.8, 0.7, 0.04, 0.04);
      M.mat([2.4, 0.2, 0.2], 5).bl(7.6, 9.08, -3.8, 0.16, 0.16, 0.16, 1);
      M.at(0, 4.9, 0, A.steps(2.6));
    },
  },
];
/** Every kind of shared tent and area: the nine tents first, then the areas in the order of SHARED_INFO. */
export const SHARED_TYPES: readonly SharedType[] = [...TENTS, ...AREAS.map((t) => (t.o.kind === 'yard' ? { ...t, cut: 99 } : t.o.kind === 'flat' ? { ...t, cut: t.o.eave - 0.2 } : t))];
