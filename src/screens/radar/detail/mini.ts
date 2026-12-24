/** The small tent of the target panel in the detailed view: the same tent as in the hologram, as plain surfaces. */
import type { V3 } from '../gl';
import { HOLO } from './solid';

const { W, L, E, H } = HOLO;
/** Surfaces of the small tent: part, then the corners. */
const FACES = (() => {
  const out: [number, V3[]][] = [];
  const box = (p: number, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const a = w / 2, c = d / 2, q = (i: number, j: number, k: number): V3 => [x + i * a, y + j * h, z + k * c];
    for (const s of [-1, 1]) { out.push([p, [q(s, 0, -1), q(s, 0, 1), q(s, 1, 1), q(s, 1, -1)]], [p, [q(-1, 0, s), q(1, 0, s), q(1, 1, s), q(-1, 1, s)]]); }
    out.push([p, [q(-1, 1, -1), q(1, 1, -1), q(1, 1, 1), q(-1, 1, 1)]]);
  };
  out.push([4, [[-W, 0, -L], [W, 0, -L], [W, 0, L], [-W, 0, L]]]);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) box(5, s * 1.85, .05, -3.75 + i * 1.62, 1.95, .4, .9);
    box(1, s * 1.25, 0, -5.75, 1.3, 1.2, .72);
    out.push([0, [[s * W, 0, -L], [s * W, 0, L], [s * W, E, L], [s * W, E, -L]]], [0, [[s * W * 1.1, E - .18, -L - .2], [s * W * 1.1, E - .18, L + .2], [0, H, L + .2], [0, H, -L - .2]]]);
  }
  box(1, 0, 2.95, 0, .4, .35, 8.2); box(2, -2.8, .85, 2.75, .25, 1.15, .95); box(3, 0, 2.35, 0, .9, .1, 7.4); box(6, 0, 2.25, L + .05, 1.1, .34, .08); box(7, 2.55, 0, 3.55, .52, 1.5, .52);
  out.push([0, [[-W, 0, -L], [W, 0, -L], [W, E, -L], [0, H, -L], [-W, E, -L]]], [0, [[-W, 0, L], [-1.1, 0, L], [-.8, E, L], [.8, E, L], [1.1, 0, L], [W, 0, L], [W, E, L], [0, H, L], [-W, E, L]]]);
  return out;
})();
/** The small turning tent of the target panel, on a plain 2D canvas. */
export function drawMini(cv: HTMLCanvasElement, t: number, tints: readonly string[]) {
  const c = cv.getContext('2d');
  if (!c) return;
  const w = cv.width, h = cv.height, a = t * .45, s = Math.sin(a), k = Math.cos(a);
  const at = ([x, y, z]: V3): V3 => { const X = x * k + z * s, Z = -x * s + z * k, d = 26 / (26 - Z * .92); return [w / 2 + X * d * h * .098, h * .74 - (y - Z * .34) * d * h * .098, Z * .92 + y * .34]; };
  c.clearRect(0, 0, w, h);
  c.lineWidth = w / 340;
  c.lineJoin = 'round';
  const seen = FACES.map(([part, f]) => { const q = f.map(at); return { part, q, z: q.reduce((v, p) => v + p[2], 0) / q.length }; });
  // The floor first, then what stands in the tent, then the cloth over it.
  const order = (f: { part: number; z: number }) => (f.part === 4 ? -99 : f.part === 0 && f.z > 0 ? 50 + f.z : f.z);
  seen.sort((x, y) => order(x) - order(y));
  for (const { part, q } of seen) {
    c.beginPath();
    q.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    c.closePath();
    let area = 0;
    q.forEach((p, i) => { const n = q[(i + 1) % q.length]; area += p[0] * n[1] - n[0] * p[1]; });
    c.fillStyle = c.strokeStyle = tints[part];
    c.globalAlpha = part === 0 ? .07 + .07 * (area > 0 ? 1 : .3) : part === 4 ? .16 : .34;
    c.fill();
    c.globalAlpha = part === 0 ? .8 : .45;
    c.stroke();
  }
  c.globalAlpha = 1;
}
