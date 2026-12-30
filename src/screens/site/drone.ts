/**
 * The drone of the automatic view: a calm film in one loop. It opens on the whole map, then shows the camps from one side
 * after another, and ends by rising back to the picture it began with.
 *
 * Every shot is one single movement at an even speed, either along a straight line or round a point. Nothing in it follows
 * the bumps of the ground, leans or shakes.
 */
import { PARCELS, TENTS, areaWorld, blocksOf, campsIn, nearOf, onTents, shorts } from './data';
import type { V3 } from './gl';
import { gateOf, type Pose } from './field';
import { floorOf } from './land';
import { topOf } from './tents';

export interface DroneView { eye: V3; look: V3; fov: number; roll: number }
/** `wide` shots show the names of the camps. */
export interface Shot { name: string; len: number; tent: number; camp: number; wave: boolean; wide: boolean; at: (k: number) => DroneView }
type P2 = [number, number];
type Ground = (x: number, z: number) => number;
/** A camera that looks at a point from a distance. */
interface Seat { at: V3; d: number; yaw: number; pitch: number; fov?: number }

const mix = (a: number, b: number, k: number) => a + (b - a) * k, mix3 = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
/** Even speed, with a soft start and a soft end that never quite stand still. */
const RAMP = .24, area = (x: number) => x ** 3 - x ** 4 / 2;
const glide = (k: number) => mix(k, (k < RAMP ? RAMP * area(k / RAMP) : k > 1 - RAMP ? 1 - RAMP - RAMP * area((1 - k) / RAMP) : k - RAMP / 2) / (1 - RAMP), .7);

/** How far the drone turns round the whole map. */
export const TURNED = .3;
const memo = new Map<string, unknown>();
onTents(() => memo.clear());
/** Searches over the whole map are made once for each choice. */
const once = <T,>(key: string, make: () => T): T => { if (!memo.has(key)) memo.set(key, make()); return memo.get(key) as T; };

/** Middle of a camp in a sector: that of its tents, or of its ground while it has none. */
export const middle = (camp: number, sector: number): P2 => { let a = 0, x = 0, z = 0; TENTS.forEach((t) => { if (t.camp === camp && t.sector === sector && !t.loose) { a++; x += t.x; z += t.z; } }); if (!a) PARCELS.forEach((p) => { if (p.camp === camp && p.sector === sector) p.ring.forEach((q) => { a++; x += q[0]; z += q[1]; }); }); return [x / a, z / a]; };

/** Whether a shot stays clear of the ground and of every tent and building. */
function clear(sector: number, H: Ground, s: Shot): boolean {
  const eyes = Array.from({ length: 61 }, (_, i) => s.at(i / 60).eye), xs = eyes.map((e) => e[0]), zs = eyes.map((e) => e[2]), [x0, x1, z0, z1] = [Math.min(...xs) - 25, Math.max(...xs) + 25, Math.min(...zs) - 25, Math.max(...zs) + 25];
  if (eyes.some(([x, y, z]) => y < H(x, z) + 1.6)) return false;
  const inTent = TENTS.some((t, i) => {
    if (t.sector !== sector || t.loose || t.x < x0 || t.x > x1 || t.z < z0 || t.z > z1) return false;
    const c = Math.cos(t.rot), q = Math.sin(t.rot), y = floorOf(i) + (t.tpl ? topOf(t.tpl) : 4.5) + 1.5;
    return eyes.some(([x, h, z]) => h < y && Math.abs((x - t.x) * c + (z - t.z) * q) < t.w / 2 + .8 && Math.abs((z - t.z) * c - (x - t.x) * q) < t.l / 2 + .8);
  });
  if (inTent) return false;
  const near = once(`near${sector}`, () => nearOf(sector));
  for (let i = 0; i < near.length; i += 6) {
    const x = near[i] / 10, z = near[i + 1] / 10; if (x < x0 || x > x1 || z < z0 || z > z1) continue;
    const c = Math.cos(near[i + 4] / 1000), q = Math.sin(near[i + 4] / 1000), y = H(x, z) + near[i + 5] / 10 + 1.5;
    if (eyes.some((e) => e[1] < y && Math.abs((e[0] - x) * c + (e[2] - z) * q) < near[i + 2] / 20 + .8 && Math.abs((e[2] - z) * c - (e[0] - x) * q) < near[i + 3] / 20 + .8)) return false;
  }
  return !once(`blocks${sector}`, () => blocksOf(sector)).some((b) => {
    if (b.length < 7 || Math.abs(b[1] / 10 - (x0 + x1) / 2) > (x1 - x0) / 2 + 100 || Math.abs(b[2] / 10 - (z0 + z1) / 2) > (z1 - z0) / 2 + 100) return false;
    return eyes.some(([x, h, z]) => {
      if (h > H(x, z) + (b[0] / 10 || 3.2) + 1.5) return false;
      let within = false;
      for (let i = 1, j = b.length - 2; i < b.length; j = i, i += 2) { const [ax, az, bx, bz] = [b[i] / 10, b[i + 1] / 10, b[j] / 10, b[j + 1] / 10]; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) within = !within; }
      return within;
    });
  });
}
const apart = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The roads at ground level, with one point every 10 m. */
const roads = (sector: number) => once(`roads${sector}`, () => areaWorld(sector).roads.flatMap(([cls, , pts]) => {
  const q = shorts(pts);
  if (cls > 3 || q.some((v, i) => i % 3 === 2 && v)) return [];
  const even: P2[] = [[q[0] / 10, q[1] / 10]]; let need = 10;
  for (let i = 3; i < q.length; i += 3) { let a = q[i - 3] / 10, b = q[i - 2] / 10; const c = q[i] / 10, d = q[i + 1] / 10; for (let l = Math.hypot(c - a, d - b); l >= need; l = Math.hypot(c - a, d - b)) { a += (c - a) * need / l; b += (d - b) * need / l; even.push([a, b]); need = 10; } need -= Math.hypot(c - a, d - b); }
  return [even];
}));
const middleOf = ([a, b]: [P2, P2]): P2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
/** The best straight stretches of road between the tents of the camps, the best first. */
function streets(sector: number, camps: readonly number[], length: number): [P2, P2][] {
  const found: { score: number; line: [P2, P2] }[] = [], tents = TENTS.filter((t) => t.sector === sector && !t.loose && camps.includes(t.camp));
  const mids = camps.map((c) => middle(c, sector));
  for (const even of roads(sector)) {
    const n = Math.round(length / 10);
    for (let i = 0; i + n < even.length; i += 3) {
      const a = even[i], b = even[i + n], half: P2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (!mids.some((m) => apart(m, half) < 350)) continue;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]), f = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], side = (p: readonly number[]) => (p[0] - a[0]) * f[1] - (p[1] - a[1]) * f[0];
      if (l < length * .97 || even.slice(i, i + n).some((p) => Math.abs(side(p)) > 2.5)) continue;
      // Tents on both sides, close to the road and along all of it.
      const seen = [0, 0, 0, 0, 0, 0];
      for (const t of tents) { const u = (t.x - a[0]) * f[0] + (t.z - a[1]) * f[1], v = side([t.x, t.z]); if (u < 0 || u >= l + 50 || Math.abs(v) > 45) continue; seen[Math.floor(u / (l + 50) * 3) * 2 + (v > 0 ? 1 : 0)] += 1 - Math.abs(v) / 60; }
      const score = Math.min(...seen) * 6 + Math.min(seen[0] + seen[2] + seen[4], seen[1] + seen[3] + seen[5]) * 2 + seen.reduce((p, v) => p + v, 0) * .5;
      if (score > 3) found.push({ score, line: [a, b] }, { score: score * .98, line: [b, a] });
    }
  }
  return found.sort((a, b) => b.score - a.score).filter((f, i, all) => all.findIndex((g) => apart(middleOf(g.line), middleOf(f.line)) < 80) === i).slice(0, 10).map((f) => f.line);
}
/** Lanes inside the camps, with tents close on both sides: where they start and where they end. */
function lanes(sector: number, camps: readonly number[], length: number, fits: (line: [P2, P2]) => boolean): [P2, P2][] {
  const all = TENTS.filter((t) => t.sector === sector && !t.loose && camps.includes(t.camp)), every = Math.max(1, Math.round(all.length / 160)), found: { score: number; line: [P2, P2] }[] = [];
  for (let i = 0; i < all.length; i += every) for (const turn of [0, 1, 2, 3]) for (const gap of [2.8, 1.9]) {
    const t = all[i], a = t.rot + turn * Math.PI / 2, f = [Math.cos(a), Math.sin(a)], n = [-f[1], f[0]], [out, back] = turn % 2 ? [t.w / 2, t.l / 2] : [t.l / 2, t.w / 2], from: P2 = [t.x + n[0] * (out + gap) - f[0] * back, t.z + n[1] * (out + gap) - f[1] * back], line: [P2, P2] = [from, [from[0] + f[0] * length, from[1] + f[1] * length]];
    let left = 0, right = 0;
    for (const q of all) { const u = (q.x - from[0]) * f[0] + (q.z - from[1]) * f[1], v = (q.x - from[0]) * n[0] + (q.z - from[1]) * n[1]; if (u < 0 || u > length + 25 || Math.abs(v) > 16) continue; if (v > 0) left += q.l; else right += q.l; }
    const score = Math.min(left, right);
    if (score > length * .6 && (found.length < 8 || score > found[found.length - 1].score) && !found.some((g) => apart(middleOf(g.line), middleOf(line)) < 25 && g.score >= score) && fits(line)) { found.push({ score, line }); found.sort((x, y) => y.score - x.score); break; }
  }
  return found.slice(0, 8).map((x) => x.line);
}
/** High ground with a free view over the camps: where to stand, or null on a plain. */
function summit(target: P2, H: Ground): P2 | null {
  const base = H(...target); let best: P2 | null = null, top = .06;
  for (let r = 450; r <= 1700; r += 50) for (let i = 0; i < 48; i++) {
    const a = i * Math.PI / 24, x = target[0] + Math.sin(a) * r, z = target[1] + Math.cos(a) * r, y = H(x, z) + 16, rise = (y - base) / r;
    // Steep enough to look down, not so near the top of the list only because it is close.
    const score = Math.min(rise, .3) - r * .00006;
    if (score <= top) continue;
    let free = true;
    for (let k = .05; k < .95 && free; k += .05) free = mix(y, base + 4, k) > H(mix(x, target[0], k), mix(z, target[1], k)) + 3;
    if (free) { top = score; best = [x, z]; }
  }
  return best;
}

export function shots(sector: number, tents: readonly number[], round: number, country: number, camp: number, H: Ground, whole: Pose): Shot[] {
  const own = camp >= 0 ? [camp] : country >= 0 ? campsIn(sector, country) : null, key = [sector, country, camp].join();
  const on = (x: number, z: number, up: number): V3 => [x, H(x, z) + up, z];
  const pick = <T,>(list: readonly T[], i: number) => list[(round + i) % list.length];
  const free = (s: Shot) => clear(sector, H, s);

  /** Round a point, nearer or further on the way. */
  const orbit = (name: string, len: number, a: Seat, b: Seat, more: Partial<Shot> = {}): Shot => ({ name, len, tent: -1, camp: -1, wave: false, wide: false, ...more, at: (k) => {
    const p = glide(k), look = mix3(a.at, b.at, p), d = Math.exp(mix(Math.log(a.d), Math.log(b.d), p)), yaw = mix(a.yaw, b.yaw, p), pitch = mix(a.pitch, b.pitch, p);
    return { eye: [look[0] + Math.sin(yaw) * Math.cos(pitch) * d, look[1] + Math.sin(pitch) * d, look[2] + Math.cos(yaw) * Math.cos(pitch) * d], look, fov: mix(a.fov ?? .62, b.fov ?? .62, p), roll: 0 };
  } });
  /** Along a straight line. */
  const line = (name: string, len: number, eye: [V3, V3], look: [V3, V3], fov: number, more: Partial<Shot> = {}): Shot => ({ name, len, tent: -1, camp: -1, wave: false, wide: false, ...more, at: (k) => { const p = glide(k); return { eye: mix3(...eye, p), look: mix3(...look, p), fov, roll: 0 }; } });
  /** Lifts the whole line as far as the ground under it asks for, so that it stays straight. */
  const lifted = ([a, b]: [V3, V3], up: number): [V3, V3] => { let lift = 0; for (let i = 0; i <= 40; i++) { const e = mix3(a, b, i / 40); lift = Math.max(lift, H(e[0], e[2]) + up - e[1]); } return [[a[0], a[1] + lift, a[2]], [b[0], b[1] + lift, b[2]]]; };

  /* ---------- what to film ---------- */
  // Without a choice each loop turns to other camps: those of Iraq, of Malaysia, of Egypt, of Syria.
  const lands = [0, 1, 4, 2].map((c) => campsIn(sector, c)).filter((l) => l.length), group = own ?? (lands.length ? lands[round % lands.length] : campsIn(sector)), mids = new Map(group.map((c) => [c, middle(c, sector)]));
  /** The camp of the group with the most tents within 300 m, and the middle of those around it. */
  const core = once(`core${key}${group[0]}`, (): P2 => {
    const near = (c: number) => group.filter((q) => Math.hypot(mids.get(q)![0] - mids.get(c)![0], mids.get(q)![1] - mids.get(c)![1]) < 300), best = group.reduce((a, b) => (near(b).length > near(a).length ? b : a)), all = near(best).map((c) => mids.get(c)!);
    return [all.reduce((a, p) => a + p[0], 0) / all.length, all.reduce((a, p) => a + p[1], 0) / all.length];
  });
  const start: Seat = { at: on(whole.x, whole.z, 2), d: whole.d, yaw: whole.yaw, pitch: whole.pitch }, small = whole.d < 1100, heart = on(core[0], core[1], 2);
  /** The side with the highest hills behind the camps. */
  const back = once(`back${key}${group[0]}`, () => { const rise = (a: number) => Math.max(...[500, 700, 1000, 1400, 1900].map((d) => (H(core[0] - Math.sin(a) * d, core[1] - Math.cos(a) * d) - heart[1]) / d)); return Array.from({ length: 24 }, (_, i) => i * Math.PI / 12).reduce((p, q) => (rise(q) > rise(p) ? q : p)); });

  /* ---------- the shots ---------- */
  /** The whole map, turning slowly. */
  const all = orbit('whole map', 18, start, { ...start, yaw: start.yaw + TURNED }, { wave: true, wide: true });
  /** A slow approach to the camps with the hills behind them. */
  const approach = [0, .06, .12].map((more) => orbit('approach', 16, { at: heart, d: small ? 420 : 900, yaw: back - .3, pitch: .42 + more }, { at: heart, d: small ? 250 : 480, yaw: back + .12, pitch: .27 + more }, { wide: true })).find(free);
  /** From the top of a hill, over its ridge. */
  const mountain = () => {
    // Where no hill stands over these camps, the one over any other camp of the sector.
    const seen = once(`summit${key}${group[0]}`, (): [P2, P2] | null => { for (const to of [core, ...(own ? [] : campsIn(sector).map((c) => middle(c, sector)))]) { const from = summit(to, H); if (from) return [from, to]; } return null; }); if (!seen) return;
    const [top, to] = seen, l = apart(top, to), f = [(to[0] - top[0]) / l, (to[1] - top[1]) / l], at = (ahead: number, side: number, up: number) => on(top[0] + f[0] * ahead - f[1] * side, top[1] + f[1] * ahead + f[0] * side, up);
    const look: [V3, V3] = [on(to[0] + f[1] * 70, to[1] - f[0] * 70, 2), on(to[0] - f[1] * 40, to[1] + f[0] * 40, 2)];
    /** The ridge may stand in the foreground, but not in front of the camps. */
    const open = (s: Shot) => [0, .25, .5, .75, 1].every((k) => { const v = s.at(k); return Array.from({ length: 24 }, (_, i) => (i + .5) / 25).every((q) => { const p = mix3(v.eye, v.look, q); return p[1] > H(p[0], p[2]) + 2; }); });
    // Far hills are filmed through a longer lens.
    return [14, 20, 28, 40, 55, 75].map((up) => line('mountain', 18, lifted([at(-40, -45, up), at(10, 45, up)], 12), look, Math.min(.6, Math.max(.28, 480 / l)), { wide: true })).find((s) => free(s) && open(s));
  };
  const ahead = (name: string, len: number, [a, b]: [P2, P2], up: number, far: number, fov: number) => {
    const l = apart(a, b), f = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], eye = lifted([on(...a, up), on(...b, up)], up - .5), to = (e: V3): V3 => [e[0] + f[0] * far, e[1] - up * .45, e[2] + f[1] * far];
    return line(name, len, eye, [to(eye[0]), to(eye[1])], fov);
  };
  const longer = ([a, b]: [P2, P2], k: number): [P2, P2] => [a, [mix(a[0], b[0], k), mix(a[1], b[1], k)]], everyCamp = campsIn(sector);
  /** Down a road between the camps, at the height of a lamp post. */
  const street = () => {
    const good = once(`street${key}${group[0]}`, () => { for (const from of own ? [group] : [group, everyCamp]) for (const l of [100, 70]) { const fit = streets(sector, from, l).filter((q) => free(ahead('', 1, longer(q, 1.4), 4.4, 90, .8))); if (fit.length) return fit.slice(0, 4); } return []; });
    return good.length ? ahead('street', 15, pick(good, 0), 4.4, 90, .8) : undefined;
  };
  /** Through a lane between the tents, at the height of the eyes. */
  const lane = () => {
    const good = once(`lane${key}${group[0]}`, () => { for (const l of [56, 36]) { const fit = lanes(sector, group, l, (q) => free(ahead('', 1, q, 2.5, 40, .9))); if (fit.length) return fit; } return []; });
    return good.length ? ahead('lane', 14, pick(good, 0), 2.5, 40, .9) : undefined;
  };
  /** Straight ahead, low over the roofs. */
  const roofs = () => {
    const f = [-Math.sin(back + .5), -Math.cos(back + .5)], at = (t: number, up: number): V3 => [core[0] + f[0] * t, heart[1] + up, core[1] + f[1] * t], eye = lifted([at(-250, 44), at(-60, 36)], 26);
    return line('roofs', 16, eye, eye.map((e) => [e[0] + f[0] * 200, e[1] - 46, e[2] + f[1] * 200]) as [V3, V3], .72);
  };
  /** Up to the gate of a camp. */
  const gate = (i: number) => {
    const c = pick(group, i), g = gateOf(c, sector); if (!g) return;
    const n = [-Math.sin(g.rot), Math.cos(g.rot)], y = H(g.x, g.z), out = (d: number, up: number): V3 => [g.x + n[0] * d, y + up, g.z + n[1] * d];
    return [0, 3, 7, 12].map((up) => line('gate', 12, lifted([out(58, 8 + up), out(17, 4 + up * .5)], 2.6), [out(0, 4), out(0, 4)], .62, { camp: c })).find(free);
  };
  /** Slowly round a tent with an issue. */
  const tent = (i: number) => {
    if (!tents.length) return;
    const id = pick(tents, i), t = TENTS[id], at = on(t.x, t.z, 2.4), big = t.w > 10, a = back + (i % 2 ? .9 : -.5);
    return orbit('tent', 14, { at, d: big ? 84 : 62, yaw: a, pitch: .62 }, { at, d: big ? 50 : 36, yaw: a + .6, pitch: .46 }, { tent: id, camp: t.camp });
  };
  /** Straight down on the plan of a camp. */
  const above = (i: number) => {
    const c = pick(group, i), m = mids.get(c)!, at = on(m[0], m[1], 0);
    return orbit('plan', 14, { at, d: 300, yaw: .12, pitch: 1.54 }, { at, d: 215, yaw: -.12, pitch: 1.54 }, { camp: c });
  };
  /** Rises from the camps back to the whole map. */
  const rise = orbit('rise', 18, { at: heart, d: small ? 240 : 420, yaw: start.yaw - .3, pitch: .42 }, start, { wide: true });

  return [all, approach, mountain(), lane(), tent(0), roofs(), gate(0), above(1), street(), rise].filter((s): s is Shot => !!s);
}
