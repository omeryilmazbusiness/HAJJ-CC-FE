/** The drone of the automatic view: a film in one loop over the real camps, from the whole sector down to a lane and a tent. */
import { CAMPS, COUNTRIES, TENTS, areaWorld, countryOf, shorts } from './data';
import type { V3 } from './gl';
import { VIEW, gateOf } from './field';
import { floorOf } from './land';
import { topOf } from './tents';

export interface DroneView { eye: V3; look: V3; fov: number; roll: number }
export interface Shot { name: string; len: number; tent: number; camp: number; wave: boolean; wide: boolean; at: (k: number) => DroneView }
type P2 = [number, number];
type Ground = (x: number, z: number) => number;

const ease = (k: number) => k * k * (3 - 2 * k), mix = (a: number, b: number, k: number) => a + (b - a) * k, clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** A smooth curve through the points. */
const curve = (p: V3[], k: number): V3 => { const n = p.length - 1, f = Math.min(.9999, Math.max(0, k)) * n, i = Math.floor(f), t = f - i, q = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(n, i + 2)]]; return [0, 1, 2].map((c) => { const [a, b, d, e] = q.map((x) => x[c]); return .5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); }) as V3; };
/** The same curve flown at one speed, whatever the gaps between the points. */
const flight = (p: V3[]) => {
  const N = 120, run = [0]; let last = curve(p, 0);
  for (let i = 1; i <= N; i++) { const q = curve(p, i / N); run.push(run[i - 1] + Math.hypot(q[0] - last[0], q[1] - last[1], q[2] - last[2])); last = q; }
  return (k: number): V3 => { const s = clamp(k, 0, 1) * run[N]; let i = 1; while (i < N && run[i] < s) i++; return curve(p, (i - 1 + (s - run[i - 1]) / (run[i] - run[i - 1] || 1)) / N); };
};
/** Middle of a camp in a sector. */
export const middle = (camp: number, sector: number): P2 => { let a = 0, x = 0, z = 0; TENTS.forEach((t) => { if (t.camp === camp && t.sector === sector) { a++; x += t.x; z += t.z; } }); return [x / a, z / a]; };

/** Whether a shot stays clear of every tent and building. */
function clear(sector: number, H: Ground, s: Shot): boolean {
  const eyes = Array.from({ length: 61 }, (_, i) => s.at(i / 60).eye), xs = eyes.map((e) => e[0]), zs = eyes.map((e) => e[2]), [x0, x1, z0, z1] = [Math.min(...xs) - 25, Math.max(...xs) + 25, Math.min(...zs) - 25, Math.max(...zs) + 25];
  const inTent = TENTS.some((t, i) => {
    if (t.sector !== sector || t.x < x0 || t.x > x1 || t.z < z0 || t.z > z1) return false;
    const c = Math.cos(t.rot), q = Math.sin(t.rot), y = floorOf(i) + (t.tpl ? topOf(t.tpl) : 4.5) + 1.5;
    return eyes.some(([x, h, z]) => h < y && Math.abs((x - t.x) * c + (z - t.z) * q) < t.w / 2 + .8 && Math.abs((z - t.z) * c - (x - t.x) * q) < t.l / 2 + .8);
  });
  return !inTent && !areaWorld(sector).blocks.some((b) => {
    if (b.length < 7 || Math.abs(b[1] / 10 - (x0 + x1) / 2) > (x1 - x0) / 2 + 100 || Math.abs(b[2] / 10 - (z0 + z1) / 2) > (z1 - z0) / 2 + 100) return false;
    return eyes.some(([x, h, z]) => {
      if (h > H(x, z) + (b[0] / 10 || 3.2) + 1.5) return false;
      let within = false;
      for (let i = 1, j = b.length - 2; i < b.length; j = i, i += 2) { const [ax, az, bx, bz] = [b[i] / 10, b[i + 1] / 10, b[j] / 10, b[j + 1] / 10]; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) within = !within; }
      return within;
    });
  });
}
/** Stretches of road at ground level near a place, the best first: long, close by and without bridges. */
function roadsNear(sector: number, [x, z]: P2): P2[][] {
  const found: { score: number; part: P2[] }[] = [];
  for (const [cls, , pts] of areaWorld(sector).roads) {
    if (cls > 2) continue;
    const q = shorts(pts), at: P2[] = [];
    let raised = false;
    for (let i = 0; i < q.length; i += 3) { if (q[i + 2]) raised = true; at.push([q[i] / 10, q[i + 1] / 10]); }
    if (raised) continue;
    // One point every 45 m, and of those the nine nearest to the place.
    const even: P2[] = [at[0]]; let need = 45;
    for (let i = 1; i < at.length; i++) { let [a, b] = at[i - 1]; const [c, d] = at[i]; for (let l = Math.hypot(c - a, d - b); l >= need; l = Math.hypot(c - a, d - b)) { a += (c - a) * need / l; b += (d - b) * need / l; even.push([a, b]); need = 45; } need -= Math.hypot(c - a, d - b); }
    if (even.length < 6) continue;
    const near = even.reduce((m, p, i) => (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(even[m][0] - x, even[m][1] - z) ? i : m), 0), from = clamp(near - 4, 0, Math.max(0, even.length - 9)), part = even.slice(from, from + 9);
    const score = part.length * 45 - Math.hypot(even[near][0] - x, even[near][1] - z) * 1.6 + (2 - cls) * 30;
    if (score > 0) found.push({ score, part });
  }
  return found.sort((a, b) => b.score - a.score).slice(0, 8).map((f) => f.part);
}

interface Plan { len: number; fov?: number | [number, number]; /** Lowest height over the ground. */ up?: number; wide?: boolean; wave?: boolean; tent?: number; camp?: number; /** How much of the speed is lost at both ends, from 0 to 1. */ soft?: number; /** How strongly the drone leans into its turns. */ bank?: number; /** Each stretch between two points takes the same time, so that the drone speeds up as they lie further apart. */ paced?: boolean }

export function shots(sector: number, tents: readonly number[], round: number, country: number, camp: number, H: Ground): Shot[] {
  const V = VIEW[sector], own = camp >= 0 ? [camp] : country >= 0 ? COUNTRIES[country].camps : null;
  const pickCamp = (i: number) => (own ? own[(round + i) % own.length] : (sector ? [17, 31, 24, 10, 9, 20] : [35, 28, 24, 17, 33, 0])[(round * 2 + i) % 6]);
  const on = (x: number, z: number, up: number): V3 => [x, H(x, z) + up, z];

  /** Rises gently over high ground instead of cutting it; `soft` is how early, in metres. */
  const keepUp = (e: V3, up: number, soft: number) => { const floor = H(e[0], e[2]) + up, d = e[1] - floor; e[1] = floor + (d + Math.sqrt(d * d + soft * soft)) / 2; };
  /** A shot along a path of the drone and a path of what it looks at. The lean comes from the turn itself, as in a real flight. */
  const film = (name: string, eyes: V3[], looks: V3[], { len, fov = .62, up = 8, wide = false, wave = false, tent = -1, camp: of = -1, soft = .55, bank = .5, paced = false }: Plan): Shot => {
    const fly = (p: V3[]) => (paced ? (k: number) => curve(p, k) : flight(p)), eye = fly(eyes), look = fly(looks), [f0, f1] = Array.isArray(fov) ? fov : [fov, fov], go = (k: number) => mix(k, ease(k), soft);
    const heading = (k: number) => { const a = eye(go(clamp(k - .03, 0, 1))), b = eye(go(clamp(k + .03, 0, 1))); return [b[0] - a[0], b[2] - a[2]]; };
    const lean = (k: number) => { const [ax, az] = heading(k - .05), [bx, bz] = heading(k + .05), l = Math.hypot(ax, az) * Math.hypot(bx, bz); return l < .5 ? 0 : clamp(Math.asin(clamp((ax * bz - az * bx) / l, -1, 1)) / (.1 * len) * bank, -.13, .13); };
    return { name, len, tent, camp: of, wave, wide, at: (k) => {
      const e = eye(go(k)), l = look(go(k)), s = k * len, far = Math.hypot(e[0] - l[0], e[1] - l[1], e[2] - l[2]) * .0016;
      keepUp(e, up, 3);
      // Breathes a little, as if held by a pilot.
      l[0] += Math.sin(s * .9) * far; l[1] += Math.sin(s * 1.27 + 1) * far;
      return { eye: e, look: l, fov: mix(f0, f1, ease(k)), roll: lean(k) + Math.sin(s * .7) * .003 };
    } };
  };
  const free = (s: Shot) => clear(sector, H, s);
  /** Points on a spiral round a place. */
  const spiral = ([x, z]: P2, r: P2, h: P2, a: P2, bend = 1): V3[] => Array.from({ length: 9 }, (_, i) => { const k = i / 8, q = k ** bend, R = mix(r[0], r[1], q), A = mix(a[0], a[1], k); return [x + Math.sin(A) * R, H(x, z) + mix(h[0], h[1], q), z + Math.cos(A) * R]; });

  /* ---------- the shots ---------- */
  const group = own ?? (round % 2 ? COUNTRIES[1].camps.filter((c) => CAMPS[c].code !== '19/68') : COUNTRIES[0].camps.filter((c) => !sector || /\/(56|62)$/.test(CAMPS[c].code)));
  const mids = group.map((c) => middle(c, sector)), core: P2 = [mids.reduce((a, p) => a + p[0], 0) / mids.length, mids.reduce((a, p) => a + p[1], 0) / mids.length], heart: P2 = own ? core : [V.x, V.z];
  const reach = own ? Math.max(260, ...mids.map((p) => Math.hypot(p[0] - heart[0], p[1] - heart[1]) + 170)) : V.r;

  /** Straight down from the sky, then levelling out until the hills stand on the horizon. */
  const descent = () => film('descent', spiral(heart, [reach * .16, reach * 1.32], [Math.max(reach * 2.7, V.r), reach * .5], [-1, .45], 1.25), [on(heart[0], heart[1], 0), on(mix(heart[0], core[0], .35), mix(heart[1], core[1], .35), 0), on(mix(heart[0], core[0], .85), mix(heart[1], core[1], .85), reach * .02)], { len: 12, fov: [.7, .56], up: 60, wide: true, wave: true, bank: .25 });
  /** Low over the roofs from one camp of a country to the next. */
  const along = (cs: number[]) => {
    const m = cs.map((c) => middle(c, sector)), a = m.reduce((p, q) => (p[0] + p[1] < q[0] + q[1] ? p : q)), b = m.reduce((p, q) => (p[0] + p[1] > q[0] + q[1] ? p : q)), l = Math.hypot(b[0] - a[0], b[1] - a[1]), f = l > 1 ? [(b[0] - a[0]) / l, (b[1] - a[1]) / l] : [.8, .6];
    // The way swings from side to side, so that the picture opens on both.
    const at = (t: number, side: number, up: number) => on(a[0] + f[0] * t - f[1] * side, a[1] + f[1] * t + f[0] * side, up), L = Math.max(l, 220);
    return film('along', [at(-230, 120, 120), at(-80, 60, 46), at(L * .3, -45, 30), at(L * .65, 40, 32), at(L * .95, -20, 58)], [at(-30, 0, 2), at(L * .35, 10, 2), at(L * .7, 0, 2), at(L + 90, 10, 2), at(L + 260, 0, 6)], { len: clamp(L / 60, 10, 14), fov: [.66, .8], up: 22, wide: L > 700, bank: .8 });
  };
  /** Down in a spiral to a tent, or in low over the roofs and round it. */
  const tent = (i: number): Shot | null => {
    if (!tents.length) return null;
    const id = tents[(round * 2 + i) % tents.length], t = TENTS[id], big = t.w > 10, s = i % 2 ? 1 : -1, near = big ? 38 : 26, to = [on(t.x, t.z, 6), on(t.x, t.z, 2.2)];
    const eyes = i % 2 ? spiral([t.x, t.z], [230, near], [26, big ? 15 : 12], [s * .5, s * 2.1], .6) : spiral([t.x, t.z], [120, near], [190, big ? 17 : 13], [s * 2.4, s * .4], .62);
    return film(i % 2 ? 'low pass' : 'dive', eyes, to, { len: 9, fov: [.74, .56], up: big ? 9 : 8, tent: id, camp: t.camp, soft: .35, bank: .4 });
  };
  /** Down the road to the gate, through it, and up over the tents. */
  const enter = (c: number): Shot | undefined => [0, 3, 6].flatMap((lift) => [gate(c, 1, lift), gate(c, -1, lift)]).find(free);
  const gate = (c: number, side: number, lift: number): Shot => {
    const g = gateOf(c, sector)!, n = [-Math.sin(g.rot), Math.cos(g.rot)], [mx, mz] = middle(c, sector), y = H(g.x, g.z), L = Math.hypot(mx - g.x, mz - g.z);
    const out = (d: number, s: number, up: number): V3 => [g.x + n[0] * d + n[1] * s * side, y + up, g.z + n[1] * d - n[0] * s * side];
    const p: V3[] = [out(90, 50, 34 + lift), out(46, 16, 13 + lift * 1.6), out(20, 3, lift ? 8 + lift : 4.6), out(9, 0, lift ? 7 + lift * .6 : 3.4), out(3, 0, 6.8 + lift * .5), [mix(g.x, mx, .3), y + 13, mix(g.z, mz, .3)], [mix(g.x, mx, 1), y + 17, mix(g.z, mz, 1)], [mix(g.x, mx, 1.3), y + 30, mix(g.z, mz, 1.3)]];
    return { name: 'gate', len: 12, tent: -1, camp: c, wave: false, wide: false, at: (k) => { const e = curve(p, mix(k, ease(k), .3)), a = clamp((k - .42) * 2.4, 0, 1), far: V3 = [mix(g.x, mx, 2.1 + 40 / L), y + 1, mix(g.z, mz, 2.1 + 40 / L)]; keepUp(e, 2.6, 1); return { eye: e, look: [mix(g.x - n[0] * 3, far[0], ease(a)), mix(y + 4.2, far[1], ease(a)), mix(g.z - n[1] * 3, far[2], ease(a))], fov: mix(.7, .8, ease(a)), roll: .03 * Math.sin(k * 6) }; } };
  };
  /** Straight down on the plan of a camp, turning slowly while it sinks. */
  const above = (c: number): Shot => {
    const [x, z] = middle(c, sector), y = H(x, z), a0 = round % 2 ? .5 : -.6;
    return { name: 'above', len: 9, tent: -1, camp: c, wave: false, wide: false, at: (k) => { const e = mix(k, ease(k), .5), a = a0 + e * .75, h = mix(300, 105, e), s = mix(-46, 40, e); return { eye: [x + s + Math.sin(a) * h * .035, y + h, z + s * .4 + Math.cos(a) * h * .035], look: [x + s, y, z + s * .4], fov: .62, roll: 0 }; } };
  };
  /** Along a real road between the camps at the height of a bus, then up on the crane. */
  const road = (c: number): Shot | undefined => { for (const r of roadsNear(sector, middle(c, sector))) { const s = drive(c, r); if (free(s)) return s; } };
  const drive = (c: number, r: P2[]): Shot => {
    const way = round % 2 ? r : r.slice().reverse(), n = way.length - 1, e = way.slice(0, n - 1).map(([x, z], i) => on(x, z, i < n - 3 ? 5.2 + i * .5 : i < n - 2 ? 14 : 34)), l = way.slice(1).map(([x, z], i) => on(x, z, i < n - 2 ? 4 : 2));
    return film('road', e, l, { len: 11, fov: [.86, .7], up: 3.5, camp: c, soft: .4, bank: .7 });
  };
  /** From far away through a long lens: the roofs stand close behind each other and slide past. */
  const lens = (c: number): Shot | undefined => {
    const [x, z] = middle(c, sector), sees = (a: number) => [.2, .4, .6, .8, 1].every((k) => H(x + Math.sin(a) * 620 * k, z + Math.cos(a) * 620 * k) < H(x, z) + 2 + 50 * k);
    const a = [2.3, -2.2, .7, -.7, 1.5, 3.1, -1.5, 0].map((_, i, all) => all[(i + round + c) % 8]).find(sees); if (a === undefined) return;
    const s = [Math.cos(a), -Math.sin(a)], f = [Math.sin(a), Math.cos(a)], R = 620, y = H(x, z);
    const at = (t: number, h: number): V3 => [x + f[0] * R + s[0] * t, y + h, z + f[1] * R + s[1] * t];
    return film('long lens', [at(-170, 58), at(0, 64), at(170, 82)], [on(x - s[0] * 62, z - s[1] * 62, 2), on(x + s[0] * 62, z + s[1] * 62, 3)], { len: 9, fov: [.17, .21], up: 16, camp: c, bank: 0 });
  };
  /** From the hill above Mina, with the ridge passing in front. */
  const hill = () => film('hill', [on(-430, -500, 60), on(-330, -430, 95), on(-170, -290, 80)], [on(-60, 360, 0), on(-380, 440, 0)], { len: 10, fov: [.78, .6], up: 16, wide: true, bank: .3 });
  /** Arafat is a plain: a wide sweep over its largest camps, with the highest hill standing behind them. */
  const backdrop = () => {
    const [x, z] = core, rise = (a: number) => Math.max(...[700, 1000, 1400, 1900, 2400].map((d) => (H(x - Math.sin(a) * d, z - Math.cos(a) * d) - H(x, z)) / d)), a = Array.from({ length: 24 }, (_, i) => i * Math.PI / 12).reduce((p, q) => (rise(q) > rise(p) ? q : p));
    return film('hill', spiral(core, [640, 430], [150, 62], [a - .38, a + .3]), [on(x, z, 6), on(x, z, 24)], { len: 11, fov: [.62, .52], up: 30, wide: true, bank: .4 });
  };
  /** Starts at the tents, pulls back and rises until the whole place lies below. */
  const reveal = (c: number): Shot => {
    const [x, z] = middle(c, sector), a = Math.atan2(x - heart[0], z - heart[1]) + (own ? .6 : 0), D = reach * .95, at = (r: number, h: number, t: number): V3 => [x + Math.sin(a + t) * r, H(x, z) + h, z + Math.cos(a + t) * r];
    return film('reveal', [at(38, 13, -.5), at(75, 24, -.42), at(D * .16 + 80, D * .09 + 40, -.28), at(D * .5, D * .27 + 40, -.1), at(D, D * .52, .1)], [on(x, z, 2), on(mix(x, heart[0], .12), mix(z, heart[1], .12), 2), on(mix(x, heart[0], .5), mix(z, heart[1], .5), 0)], { len: 12, fov: [.72, .62], up: 9, wide: true, camp: c, bank: .2, paced: true });
  };
  /** Half round a camp, sinking towards it. */
  const orbit = (c: number) => { const m = middle(c, sector); return film('orbit', spiral(m, [330, 150], [210, 58], [-1.2, .9]), [on(m[0], m[1], 2), on(m[0], m[1], 2)], { len: 10, fov: [.6, .7], up: 20, camp: c, bank: .35 }); };

  const list = [descent(), along(group.length > 1 ? group : COUNTRIES[countryOf(group[0])].camps), tent(0), above(pickCamp(1)), enter(pickCamp(0)), own ? orbit(pickCamp(2)) : sector ? hill() : backdrop(), road(pickCamp(3)), tent(1), lens(pickCamp(1)), reveal(pickCamp(4))];
  return list.filter((s): s is Shot => !!s);
}
