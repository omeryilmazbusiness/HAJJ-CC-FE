/** The drone of the automatic view: a loop of filmed flights over, into and around the camps. */
import { SECTOR_AT, campAt, tentAt } from '../../camp/camps';
import type { V3 } from '../gl';

export interface DroneView { eye: V3; look: V3; fov: number; roll: number }
export interface Shot { len: number; tent: number; /** The light wave runs over the camp. */ wave: boolean; /** High enough for names of places. */ wide: boolean; at: (k: number) => DroneView }

const ease = (k: number) => k * k * (3 - 2 * k);
const out = (k: number) => 1 - (1 - k) ** 3;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** A smooth path through points. */
const path = (p: V3[], k: number): V3 => {
  const n = p.length - 1, f = Math.min(.9999, Math.max(0, k)) * n, i = Math.floor(f), t = f - i;
  const q = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(n, i + 2)]];
  return [0, 1, 2].map((c) => { const [a, b, d, e] = q.map((x) => x[c]); return .5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); }) as V3;
};
const view = (eye: V3, look: V3, fov = .62, roll = 0): DroneView => ({ eye, look, fov, roll });

/** Seconds of the first flight; the light wave comes back each time the loop reaches it again. */
const WAVE = 11;
/** The shots of one loop. `round` counts the loops, so that each one visits other camps and tents. */
export function shots(sector: number, tents: readonly number[], round: number, region: number, land: (x: number, z: number) => number): Shot[] {
  const [sx, sz] = SECTOR_AT[sector];
  const tent = (i: number): Shot | null => {
    if (!tents.length) return null;
    const id = tents[(round * 2 + i) % tents.length], [x, z] = tentAt(id), s = (id + i) % 2 ? 1 : -1;
    return { len: 8, tent: id, wave: false, wide: false, at: (k) => {
      const q = out(Math.min(1, k * 1.25)), a = s * mix(1.9, .62, q) - s * k * .22, r = mix(58, 14.5, q);
      return view([x + Math.sin(a) * r, mix(34, 6.2, q), z + Math.cos(a) * r], [x, 1.7, z], .62, s * (1 - q) * -.12);
    } };
  };
  const reg = region >= 0 ? region : sector * 4 + (round * 3 + 3) % 4;
  const [cx, cz] = campAt(reg, (round + 1) % 3), v = cz < sz ? 1 : -1;
  const [dx, dz] = campAt(region >= 0 ? region : sector * 4 + (round + 1) % 4, 1), w = dz < sz ? 1 : -1;
  const side = round % 2 ? 1 : -1;
  const list: (Shot | null)[] = [
    // High over the camp, nearly straight down, while the light spreads; then the horizon comes up.
    { len: WAVE, tent: -1, wave: true, wide: true, at: (k) => {
      const e = ease(k), a = -.55 + k * .75, r = mix(205, 365, e);
      return view([sx + Math.sin(a) * r, mix(520, 225, e), sz + 6 + Math.cos(a) * r], [sx, 0, sz + mix(6, 14, e)], .62, mix(.1, 0, e));
    } },
    // A dive from the hills onto the main road, then low along the public tents.
    { len: 11, tent: -1, wave: false, wide: false, at: (k) => {
      const p: V3[] = [[-300, 150, 175], [-245, 84, 100], [-200, 30, 40], [-160, 10, 17.5], [-112, 6.4, 13.6], [-60, 5.6, 13], [-6, 6.4, 13.6], [48, 11, 15]];
      const e = path(p, mix(0, 1, k ** .9)), n = path(p, Math.min(1, k ** .9 + .16)), t = Math.min(1, Math.max(0, (k - .3) * 2.2));
      return view([sx + e[0], e[1], sz + e[2]], [sx + n[0] + 26, mix(0, 4, t), sz + mix(n[2], 7.5, t)], mix(.66, .9, t), -.16 * Math.sin(Math.PI * Math.min(1, k * 1.7)));
    } },
    tent(0),
    // From the road through the gate of a camp, past its shared tents and down the lane between the tents.
    { len: 13, tent: -1, wave: false, wide: false, at: (k) => {
      const g = -4.15 - v * .98;
      const p: V3[] = [[-40, 13, -96], [-19, 7.5, -89], [-5.6, 3.2, -81], [g, 2.5, -73], [-4, 2.4, -58], [-2.4, 2.3, -44], [0, 2.1, -31], [0, 2, -20], [0, 2.6, -11], [0, 7.5, -4], [0, 16, 2]];
      const t = mix(k, ease(k), .35), e = path(p, t), n = path(p, Math.min(1, t + .11)), end = ease(Math.min(1, Math.max(0, (k - .66) * 3.4)));
      return view([cx + e[0], e[1], cz + v * -e[2]], [cx + n[0], mix(n[1] * .94, 1, end), cz - v * mix(n[2] + 9, 21, end)], .95, side * .05 * Math.sin(k * 7));
    } },
    // Over the ridge of the hills: the crest passes below and the whole camp opens up.
    { len: 9, tent: -1, wave: false, wide: false, at: (k) => {
      const e = ease(k), x = -mix(535, 392, e), z = sz + (round % 2 ? -150 : 0) + mix(-28, 34, k);
      const look: V3 = [sx - mix(130, 30, e), 0, sz];
      // Just above the crest at first, and always clear of the hills between the drone and the camp.
      let y = land(x, z) + 6;
      for (let q = .06; q < .7; q += .04) y = Math.max(y, (land(mix(x, look[0], q), mix(z, look[2], q)) + mix(1.5, 12, e)) / (1 - q));
      return view([x, y + mix(0, 14, e), z], look, .6, .05 * (1 - e));
    } },
    tent(1),
    // Around the shared tents at the entrance of a camp.
    { len: 9, tent: -1, wave: false, wide: false, at: (k) => {
      const a = side * mix(-.9, .55, ease(k)), r = mix(74, 52, k), y = mix(30, 15, ease(k));
      return view([dx + 2 + Math.sin(a) * r, y, dz + w * (52 + Math.cos(a) * r)], [dx + 2, 3, dz + w * 55], .66, a * -.05);
    } },
  ];
  return list.filter((s): s is Shot => !!s);
}
