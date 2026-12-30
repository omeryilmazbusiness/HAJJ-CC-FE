/** Height of the ground, from the survey grid of the sector. Metres above the lowest tent. */
import { TENTS, onTents, areaWorld, shorts } from './data';

export interface Land { base: number; at: (x: number, z: number) => number; grid: { x: number; z: number; s: number; nx: number; nz: number; h: Float32Array } }
const made: (Land | undefined)[] = [];
export function land(sector: number): Land {
  if (made[sector]) return made[sector]!;
  const d = areaWorld(sector).dem, raw = shorts(d.h), h = Float32Array.from(raw, (v) => v / 20);
  const at = (x: number, z: number) => {
    const u = Math.max(0, Math.min(d.nx - 1.001, (x - d.x) / d.s)), v = Math.max(0, Math.min(d.nz - 1.001, (z - d.z) / d.s)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, k = j * d.nx + i;
    // The same two triangles as the drawn surface, so that things stand exactly on it.
    const a = h[k], b = h[k + 1], c = h[k + d.nx], e = h[k + d.nx + 1];
    return f + g <= 1 ? a + (b - a) * f + (c - a) * g : e + (c - e) * (1 - f) + (b - e) * (1 - g);
  };
  return (made[sector] = { base: d.base, at, grid: { ...d, h } });
}
let floors: Float32Array | null = null;
onTents(() => { floors = null; });
/** Height of the floor of a tent: level, and clear of the ground at its highest corner. */
export function floorOf(i: number) {
  floors ??= Float32Array.from(TENTS, (t) => {
    const at = land(t.sector).at, c = Math.cos(t.rot), s = Math.sin(t.rot);
    let y = at(t.x, t.z);
    for (const a of [-.5, .5]) for (const b of [-.5, .5]) y = Math.max(y, at(t.x + a * t.w * c - b * t.l * s, t.z + a * t.w * s + b * t.l * c));
    return y + .08;
  });
  return floors[i];
}
