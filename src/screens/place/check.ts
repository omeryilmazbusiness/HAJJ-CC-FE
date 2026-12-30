/** What is wrong with a place before it is stored. The backend applies the same rules. */
import { PARCELS, areaWorld, CAMPS, type Kind } from '../site/data';
import { area, edges, inside, onEdge, toEdge, dist, type Pt } from './geo';

export interface Spot { /** Number of the tent. */ id: number; /** Its id in the backend, once it is stored. */ key?: string; /** It keeps its place when rows are laid. */ set?: boolean; /** Pilgrims. */ cap?: number; use?: Kind; x: number; z: number; w: number; l: number; /** Radians. */ rot: number }
/** Neighbours in the surveyed files already differ by this much. In metres. */
const CLOSE = .2, OVER = 1;
export interface Fault { kind: 'few' | 'crossed' | 'far' | 'camp' | 'small' | 'many' | 'part'; /** Corners that it is about. */ at: number[]; /** The camp in the way, and the place where it is. */ camp?: string; spot?: Pt }

const crossing = (a: Pt, b: Pt, c: Pt, d: Pt) => { const o = (p: Pt, q: Pt, r: Pt) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
/** Points along an outline, close enough to find every overlap that matters. */
const along = (r: Pt[]) => edges(r).flatMap(([a, b]) => { const n = Math.max(1, Math.ceil(dist(a, b) / 2)); return Array.from({ length: n }, (_, i): Pt => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); });

const deep = (q: Pt, r: Pt[]) => inside(q, r) && toEdge(q, r) > OVER;
/** The ground just inside of an outline: it tells where two outlines run on the same line, as with a parcel that is entered twice. */
const within = (r: Pt[]) => edges(r).flatMap(([a, b]) => { const l = dist(a, b), u = (b[0] - a[0]) / l * 1.05 * OVER, v = (b[1] - a[1]) / l * 1.05 * OVER; return along([a, b]).flatMap(([x, z]): Pt[] => [[x - v, z + u], [x + v, z - u]]); });

/** Whether one outline reaches further into another than the files themselves do, and where. */
const overlap = (own: Pt[], ring: Pt[], other: Pt[]) => own.find((q) => deep(q, other)) ?? along(other).find((q) => deep(q, ring)) ?? within(ring).find((q) => deep(q, ring) && deep(q, other));
/** `camp` is the camp that is being drawn, when it is on the maps already; `parts` are its other parcels. */
export function faultsOf(sector: number, ring: Pt[], camp = -1, parts: Pt[][] = []): Fault[] {
  const d = areaWorld(sector).dem, out: Fault[] = [], x1 = d.x + d.s * (d.nx - 1), z1 = d.z + d.s * (d.nz - 1);
  const far = ring.flatMap(([x, z], i) => (x < d.x || z < d.z || x > x1 || z > z1 ? [i] : [])); if (far.length) out.push({ kind: 'far', at: far });
  if (ring.length < 3) return [...out, { kind: 'few', at: [] }];
  if (ring.length > 500) return [...out, { kind: 'many', at: [] }];
  const e = edges(ring), n = e.length;
  const crossed = new Set<number>(); for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) if ((j + 1) % n !== i && crossing(...e[i], ...e[j])) { crossed.add((i + 1) % n); crossed.add(j); }
  if (crossed.size) return [...out, { kind: 'crossed', at: [...crossed] }];
  if (area(ring) < 100) out.push({ kind: 'small', at: [] });
  const own = along(ring);
  for (const p of PARCELS) {
    if (p.sector !== sector || p.camp < 0 || p.camp === camp || out.some((f) => f.camp === CAMPS[p.camp].code)) continue;
    const hit = overlap(own, ring, p.ring);
    if (hit) out.push({ kind: 'camp', at: [], camp: CAMPS[p.camp].code, spot: hit });
  }
  for (const r of parts) { const hit = r.length > 2 && overlap(own, ring, r); if (hit) { out.push({ kind: 'part', at: [], spot: hit }); break; } }
  return out;
}

export const cornersOf = (s: Spot): Pt[] => { const c = Math.cos(s.rot), n = Math.sin(s.rot); return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => [s.x + a * s.w / 2 * c - b * s.l / 2 * n, s.z + a * s.w / 2 * n + b * s.l / 2 * c]); };
/** How far a tent sticks out of the ground of its camp. */
export function sticks(s: Spot, parts: Pt[][]): number {
  const own = cornersOf(s);
  return Math.min(...parts.map((r) => {
    let most = 0; own.forEach((q) => { if (!inside(q, r)) most = Math.max(most, toEdge(q, r)); });
    // A corner of the boundary may reach into the tent between its own corners.
    r.forEach((q) => { if (inside(q, own)) most = Math.max(most, toEdge(q, own)); });
    return most;
  }));
}
/** How deep two tents stand in one another, along the direction in which it is least. */
export function clash(a: Spot, b: Spot): number {
  if (Math.hypot(a.x - b.x, a.z - b.z) > (Math.hypot(a.w, a.l) + Math.hypot(b.w, b.l)) / 2) return 0;
  const p = cornersOf(a), q = cornersOf(b); let least = Infinity;
  for (const r of [a.rot, b.rot]) for (const v of [r, r + Math.PI / 2]) { const c = Math.cos(v), s = Math.sin(v), span = (l: Pt[]) => { const m = l.map(([x, z]) => x * c + z * s); return [Math.min(...m), Math.max(...m)]; }, [a0, a1] = span(p), [b0, b1] = span(q); least = Math.min(least, Math.min(a1, b1) - Math.max(a0, b0)); }
  return Math.max(0, least);
}
export interface Bad { /** Metres outside of the boundary. */ out?: number; /** Tents that it stands on. */ on: number[]; /** It closes the way in. */ gate?: boolean }
/** The ground behind the gate that stays free: 4 m wide and 4 m deep. */
export function wayIn(gate: Pt, parts: Pt[][]): Spot { const all = parts.map((r) => onEdge(gate, r)).sort((a, b) => dist(a.at, gate) - dist(b.at, gate)), { at, rot } = all[0], mid = (k: number): Pt => [at[0] - Math.sin(rot) * k, at[1] + Math.cos(rot) * k], [x, z] = parts.some((r) => inside(mid(2), r)) ? mid(2) : mid(-2); return { id: 0, x, z, w: 4, l: 4, rot }; }
/** `rest` are the tents that stand where they always stood: what the files say of them is not judged again. `moved`: the gate is not where it was. */
export function badSpots(spots: Spot[], parts: Pt[][], gate: Pt | null, rest: ReadonlySet<number> = new Set(), moved = true): Map<number, Bad> {
  const bad = new Map<number, Bad>();
  if (!parts.length) return bad;
  const free = gate && wayIn(gate, parts), get = (id: number) => bad.get(id) ?? bad.set(id, { on: [] }).get(id)!;
  spots.forEach((s, i) => { const o = sticks(s, parts); if (o > OVER) get(s.id).out = o; if (free && (moved || !rest.has(s.id)) && clash(s, free) > CLOSE) get(s.id).gate = true; for (let j = 0; j < i; j++) if (!(rest.has(s.id) && rest.has(spots[j].id)) && clash(s, spots[j]) > CLOSE) { get(s.id).on.push(spots[j].id); get(spots[j].id).on.push(s.id); } });
  return bad;
}

export interface Pattern { w: number; l: number; /** Degrees. */ turn: number; /** Tents back to back between two lanes. */ deep: number; lane: number; /** Room between two tents of a row. */ gap: number }
/** Sets tents in rows inside the boundary, in the position where most of them fit. */
export function fill(parts: Pt[][], p: Pattern, most: number, gate: Pt | null = null, taken: Spot[] = []): Spot[] {
  const rot = p.turn * Math.PI / 180, c = Math.cos(rot), s = Math.sin(rot), out: Omit<Spot, 'id'>[] = [];
  for (const r of parts) {
    const uv = r.map(([x, z]): Pt => [x * c + z * s, -x * s + z * c]), us = uv.map((q) => q[0]), vs = uv.map((q) => q[1]), [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)], block = p.deep * p.l + p.lane, step = p.w + p.gap;
    const fits = (u: number, v: number) => { for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1], [.5, 0], [.5, 1], [0, .5], [1, .5]]) if (!inside([u + .1 + a * (p.w - .2), v + .1 + b * (p.l - .2)], uv)) return false; return !uv.some(([a, b]) => a > u + .1 && a < u + p.w - .1 && b > v + .1 && b < v + p.l - .1); };
    let best: Pt[] = [];
    for (let dv = 0; dv < block; dv += 1) { const all: Pt[] = []; for (let v = v0 - block + dv; v < v1; v += block) for (let k = 0; k < p.deep; k++) { let row: Pt[] = []; for (let du = 0; du < step; du += 1) { const one: Pt[] = []; for (let u = u0 + du; u < u1; u += step) if (fits(u, v + k * p.l)) one.push([u, v + k * p.l]); if (one.length > row.length) row = one; } all.push(...row); } if (all.length > best.length) best = all; }
    out.push(...best.map(([u, v]) => { const a = u + p.w / 2, b = v + p.l / 2; return { x: a * c - b * s, z: a * s + b * c, w: p.w, l: p.l, rot }; }));
  }
  // Numbered row by row from the north-west, and never in front of the gate.
  const flat = Math.abs(c) >= Math.abs(s), su = (flat ? c : s) > 0 ? 1 : -1, sv = (flat ? c : -s) > 0 ? 1 : -1, row = (q: { x: number; z: number }) => Math.round(sv * (q.z * c - q.x * s)), home = (q: { x: number; z: number }) => parts.findIndex((r) => inside([q.x, q.z], r));
  out.sort((a, b) => home(a) - home(b) || row(a) - row(b) || su * ((a.x - b.x) * c + (a.z - b.z) * s));
  const free = gate && wayIn(gate, parts);
  return out.filter((q) => (!free || clash({ ...q, id: 0 }, free) <= CLOSE) && !taken.some((s) => clash({ ...q, id: 0 }, s) > CLOSE)).slice(0, most).map((q, i) => ({ ...q, id: i + 1 }));
}
/** Gives tents a place in rows between those that stand already. Whatever does not fit is left out. */
export function settle(parts: Pt[][], p: Pattern, need: Omit<Spot, 'x' | 'z' | 'rot'>[], stand: Spot[], gate: Pt | null): Spot[] {
  const out: Spot[] = [], sizes = [...new Set(need.map((t) => `${t.w}|${t.l}`))];
  for (const size of sizes) { const own = need.filter((t) => `${t.w}|${t.l}` === size), { w, l } = own[0]; fill(parts, { ...p, w, l }, own.length, gate, [...stand, ...out]).forEach((s, i) => out.push({ ...own[i], x: s.x, z: s.z, rot: s.rot })); }
  return out;
}
/** The direction of the longest side. */
export function facing(r: Pt[]): number { let best = 0, deg = 0; edges(r).forEach(([a, b]) => { const d = dist(a, b); if (d > best) { best = d; deg = Math.atan2(b[1] - a[1], b[0] - a[0]) / Math.PI * 180; } }); return Math.round((deg + 360) % 180); }
export { onEdge };
