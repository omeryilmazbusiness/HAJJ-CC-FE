/** The drone of the automatic view: a loop of flights over the real camps. */
import { CAMPS, COUNTRIES, TENTS, countryOf } from './data';
import type { V3 } from './gl';
import { VIEW, gateOf } from './field';

export interface DroneView { eye: V3; look: V3; fov: number; roll: number }
export interface Shot { len: number; tent: number; camp: number; wave: boolean; wide: boolean; at: (k: number) => DroneView }
const ease = (k: number) => k * k * (3 - 2 * k), out = (k: number) => 1 - (1 - k) ** 3, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const path = (p: V3[], k: number): V3 => { const n = p.length - 1, f = Math.min(.9999, Math.max(0, k)) * n, i = Math.floor(f), t = f - i, q = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(n, i + 2)]]; return [0, 1, 2].map((c) => { const [a, b, d, e] = q.map((x) => x[c]); return .5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); }) as V3; };
const v = (eye: V3, look: V3, fov = .62, roll = 0): DroneView => ({ eye, look, fov, roll });
/** Middle of a camp in a sector. */
export const middle = (camp: number, sector: number): [number, number] => { let a = 0, x = 0, z = 0; TENTS.forEach((t) => { if (t.camp === camp && t.sector === sector) { a++; x += t.x; z += t.z; } }); return [x / a, z / a]; };

export function shots(sector: number, tents: readonly number[], round: number, country: number, camp: number, H: (x: number, z: number) => number): Shot[] {
  const V = VIEW[sector], own = camp >= 0 ? [camp] : country >= 0 ? COUNTRIES[country].camps : null;
  const pickCamp = (i: number) => (own ? own[(round + i) % own.length] : (sector ? [17, 31, 24, 10, 9, 20] : [35, 28, 24, 17, 33, 0])[(round * 2 + i) % 6]);
  /** Never lower than `up` over the ground. */
  const safe = (e: V3, up: number): V3 => [e[0], Math.max(e[1], H(e[0], e[2]) + up), e[2]];
  const round_ = (c: number, len: number, r0: number, r1: number, h0: number, h1: number, a0: number, a1: number): Shot => { const [x, z] = middle(c, sector), y = H(x, z); return { len, tent: -1, camp: c, wave: false, wide: r1 > 260, at: (k) => { const e = ease(k), a = mix(a0, a1, k), r = mix(r0, r1, e); return v(safe([x + Math.sin(a) * r, y + mix(h0, h1, e), z + Math.cos(a) * r], 8), [x, y + 2, z], .62, (a1 > a0 ? -1 : 1) * .03); } }; };
  const tent = (i: number): Shot | null => { if (!tents.length) return null; const id = tents[(round * 2 + i) % tents.length], t = TENTS[id], y = H(t.x, t.z), s = i % 2 ? 1 : -1; return { len: 8, tent: id, camp: t.camp, wave: false, wide: false, at: (k) => { const q = out(Math.min(1, k * 1.2)), a = s * mix(1.9, .6, q) - s * k * .25, r = mix(170, t.w > 10 ? 40 : 27, q); return v(safe([t.x + Math.sin(a) * r, y + mix(90, t.w > 10 ? 19 : 14, q), t.z + Math.cos(a) * r], 5), [t.x, y + 2, t.z], .62, s * (1 - q) * -.12); } }; };
  /** Down the road to the gate, through it, and up over the tents. */
  const enter = (c: number): Shot => {
    const g = gateOf(c, sector)!, n = [-Math.sin(g.rot), Math.cos(g.rot)], [mx, mz] = middle(c, sector), y = H(g.x, g.z), L = Math.hypot(mx - g.x, mz - g.z);
    const p: V3[] = [[g.x + n[0] * 90 + n[1] * 50, y + 34, g.z + n[1] * 90 - n[0] * 50], [g.x + n[0] * 46 + n[1] * 16, y + 13, g.z + n[1] * 46 - n[0] * 16], [g.x + n[0] * 20 + n[1] * 3, y + 4.6, g.z + n[1] * 20 - n[0] * 3], [g.x + n[0] * 9, y + 3.4, g.z + n[1] * 9], [g.x + n[0] * 3, y + 6.8, g.z + n[1] * 3], [mix(g.x, mx, .3), y + 13, mix(g.z, mz, .3)], [mix(g.x, mx, 1), y + 17, mix(g.z, mz, 1)], [mix(g.x, mx, 1.3), y + 30, mix(g.z, mz, 1.3)]];
    return { len: 12, tent: -1, camp: c, wave: false, wide: false, at: (k) => { const t = mix(k, ease(k), .3), e = path(p, t), a = Math.min(1, Math.max(0, (k - .42) * 2.4)), far: V3 = [mix(g.x, mx, 2.1 + 40 / L), y + 1, mix(g.z, mz, 2.1 + 40 / L)]; return v(safe(e, 2.6), [mix(g.x - n[0] * 3, far[0], ease(a)), mix(y + 4.2, far[1], a), mix(g.z - n[1] * 3, far[2], ease(a))], mix(.7, .8, a), .04 * Math.sin(k * 6)); } };
  };
  /** Along the camps of a country, low over the roofs. */
  const along = (cs: number[], len: number): Shot => { const m = cs.map((c) => middle(c, sector)), a = m.reduce((p, q) => (p[0] + p[1] < q[0] + q[1] ? p : q)), b = m.reduce((p, q) => (p[0] + p[1] > q[0] + q[1] ? p : q)), d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(d[0], d[1]) || 1, f = [d[0] / l, d[1] / l], at = (t: number, up: number): V3 => { const x = a[0] + f[0] * t, z = a[1] + f[1] * t; return [x, H(x, z) + up, z]; }; return { len, tent: -1, camp: -1, wave: false, wide: false, at: (k) => { const t = mix(-150, l - 40, ease(k)), e = at(t, mix(80, 42, Math.sin(Math.PI * k))); const s = mix(70, -30, k); e[0] += -f[1] * s; e[2] += f[0] * s; return v(safe(e, 25), at(t + 190, 0), .72, mix(-.07, .06, ease(k))); } }; };
  const iraq = COUNTRIES[0].camps.filter((c) => sector ? CAMPS[c].code.match(/\/(56|62)$/) : true), group = own ?? (round % 2 ? COUNTRIES[1].camps.filter((c) => CAMPS[c].code !== '19/68') : iraq);
  /** From the hills: real high ground beside the camps. */
  const hill: Shot = (() => { const e0: V3 = sector ? [-330, 0, -430] : [-30, 0, 150], e1: V3 = sector ? [-190, 0, -300] : [-62, 0, 118], l0: V3 = sector ? [-280, 0, 420] : [-620, 0, 40], l1: V3 = sector ? [-120, 0, 380] : [-860, 0, 330]; const g = (p: V3, up: number): V3 => [p[0], H(p[0], p[2]) + up, p[2]]; const A = g(e0, sector ? 95 : 34), B = g(e1, sector ? 85 : 62), P = g(l0, 0), Q = g(l1, 0); return { len: 9, tent: -1, camp: -1, wave: false, wide: true, at: (k) => { const e = ease(k), m = (a: V3, b: V3): V3 => [0, 1, 2].map((i) => mix(a[i], b[i], e)) as V3; return v(safe(m(A, B), 14), m(P, Q), .7); } }; })();
  const list: (Shot | null)[] = [
    { len: 11, tent: -1, camp: -1, wave: true, wide: true, at: (k) => { const e = ease(k), a = -.5 + k * .55, r = mix(.55, 1.55, e) * V.r; return v([V.x + Math.sin(a) * r, V.r * mix(2.7, 1.25, e), V.z + Math.cos(a) * r], [V.x, 0, V.z + V.r * .05], .62, mix(.08, 0, e)); } },
    along(group.length > 1 ? group : COUNTRIES[countryOf(group[0])].camps, 11), tent(0), enter(pickCamp(0)), own ? null : hill, tent(1), round_(pickCamp(1), 9, 330, 170, 230, 90, -.9, .5),
  ];
  return list.filter((s): s is Shot => !!s);
}
