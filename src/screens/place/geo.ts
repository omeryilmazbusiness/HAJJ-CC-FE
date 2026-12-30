/**
 * Where things stand on the ground. The maps count in metres east (x) and south (z) of a fixed point of each sector, with north
 * up; people and plans give latitude and longitude, or metres of the Saudi grid (KSA-GRF17, UTM zone 37N).
 */
export type Pt = [x: number, z: number];
/** [latitude, longitude] */
export type Geo = [number, number];
const RAD = Math.PI / 180;
/** Arafat, Mina: the fixed point, and the metres of one degree there. Found from the 88 surveyed parcels, to within 0.65 m. */
const FROM = [{ lat: 21.356, lng: 39.9845, n: 110734.65, e: 103655.69 }, { lat: 21.418, lng: 39.8915, n: 110748.2, e: 103630.28 }];
export const toGeo = (sector: number, [x, z]: Pt): Geo => { const f = FROM[sector]; return [f.lat - z / f.n, f.lng + x / f.e]; };
export const toLocal = (sector: number, [lat, lng]: Geo): Pt => { const f = FROM[sector]; return [(lng - f.lng) * f.e, (f.lat - lat) * f.n]; };
export const written = ([lat, lng]: Geo): [string, string] => [lat.toFixed(6), lng.toFixed(6)];

/** Metres of UTM zone 37N to degrees. */
function fromUtm(east: number, north: number): Geo {
  const a = 6378137, f = 1 / 298.257222101, k = .9996, e2 = f * (2 - f), ep = e2 / (1 - e2), e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const mu = north / k / (a * (1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256));
  const p = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + 151 * e1 ** 3 / 96 * Math.sin(6 * mu);
  const s = Math.sin(p), c = Math.cos(p), t = Math.tan(p) ** 2, g = ep * c * c, n = a / Math.sqrt(1 - e2 * s * s), r = a * (1 - e2) / (1 - e2 * s * s) ** 1.5, d = (east - 500000) / (n * k);
  const lat = p - n * Math.tan(p) / r * (d ** 2 / 2 - (5 + 3 * t + 10 * g - 4 * g * g - 9 * ep) * d ** 4 / 24 + (61 + 90 * t + 298 * g + 45 * t * t - 252 * ep - 3 * g * g) * d ** 6 / 720);
  const lng = (d - (1 + 2 * t + g) * d ** 3 / 6 + (5 - 2 * g + 28 * t - 3 * g * g + 8 * ep + 24 * t * t) * d ** 5 / 120) / c;
  return [lat / RAD, 39 + lng / RAD];
}

export interface Read { points: Geo[]; /** What was done to understand it. */ swapped: boolean; grid: boolean; /** Lines that hold no point. */ bad: number[] }
/** One point from one line, however it is written. */
function pointIn(line: string): { at: Geo; swapped?: boolean; grid?: boolean } | null {
  const dms = [...line.matchAll(/(\d{1,3})\s*°\s*(\d{1,2})\s*['′’]\s*(\d{1,2}(?:\.\d+)?)?\s*(?:["″”]|'')?\s*([NSEW])/gi)];
  if (dms.length === 2) {
    const v = dms.map((m) => ({ d: (+m[1] + +m[2] / 60 + +(m[3] ?? 0) / 3600) * (/[SW]/i.test(m[4]) ? -1 : 1), lat: /[NS]/i.test(m[4]) })), lat = v.find((q) => q.lat), lng = v.find((q) => !q.lat);
    return lat && lng ? { at: [lat.d, lng.d] } : null;
  }
  const n = (line.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  for (let i = 0; i + 1 < n.length; i++) {
    const [a, b] = [n[i], n[i + 1]];
    // Saudi Arabia lies between 16 and 33 degrees north and 34 and 56 degrees east, so the two cannot be mistaken.
    if (a >= 16 && a <= 33 && b >= 34 && b <= 56) return { at: [a, b] };
    if (b >= 16 && b <= 33 && a >= 34 && a <= 56) return { at: [b, a], swapped: true };
    if (a >= 1e5 && a < 1e6 && b >= 1.7e6 && b < 3.7e6) return { at: fromUtm(a, b), grid: true };
    if (b >= 1e5 && b < 1e6 && a >= 1.7e6 && a < 3.7e6) return { at: fromUtm(b, a), grid: true };
  }
  return null;
}
/** Points from pasted text or a CSV, KML or GeoJSON file. The first corner given again at the end is left out. */
export function readPoints(raw: string): Read {
  const text = raw.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/٫/g, '.').replace(/،/g, ',');
  const kml = /<coordinates>([\s\S]*?)<\/coordinates>/.exec(text), out: Read = { points: [], swapped: false, grid: false, bad: [] };
  let known: Geo[] | undefined;
  if (kml) known = kml[1].trim().split(/\s+/).map((q) => { const [x, y] = q.split(',').map(Number); return [y, x]; });
  else if (/^\s*[{[]/.test(text)) try {
    const ring = (o: any): any => (Array.isArray(o) ? (typeof o[0]?.[0] === 'number' ? o : o.map(ring).find(Boolean)) : o && typeof o === 'object' ? ring(o.coordinates ?? o.geometry ?? o.features ?? o.geometries ?? []) : undefined);
    known = (ring(JSON.parse(text)) as number[][] | undefined)?.map(([x, y]) => [y, x]);
  } catch { /* read as lines */ }
  if (known) out.points = known.filter((q) => q.every(Number.isFinite));
  else text.split('\n').forEach((row, i) => { const line = /[;\t]/.test(row) && !/\./.test(row) ? row.replace(/(\d),(\d)/g, '$1.$2') : row; if (!/\d/.test(line)) return; const p = pointIn(line); if (!p) { out.bad.push(i + 1); return; } out.points.push(p.at); out.swapped ||= !!p.swapped; out.grid ||= !!p.grid; });
  const l = out.points, a = l[0], b = l[l.length - 1];
  if (l.length > 3 && Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6) l.pop();
  return out;
}

/* ---------- shapes ---------- */
export const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const edges = (r: Pt[]): [Pt, Pt][] => r.map((p, i) => [p, r[(i + 1) % r.length]]);
export const area = (r: Pt[]) => Math.abs(edges(r).reduce((s, [a, b]) => s + a[0] * b[1] - b[0] * a[1], 0)) / 2;
export const around = (r: Pt[]) => edges(r).reduce((s, [a, b]) => s + dist(a, b), 0);
export const middle = (r: Pt[]): Pt => { let x = 0, z = 0, s = 0; edges(r).forEach(([a, b]) => { const c = a[0] * b[1] - b[0] * a[1]; s += c; x += (a[0] + b[0]) * c; z += (a[1] + b[1]) * c; }); return Math.abs(s) < 1 ? [r.reduce((v, p) => v + p[0], 0) / r.length, r.reduce((v, p) => v + p[1], 0) / r.length] : [x / 3 / s, z / 3 / s]; };
export const inside = ([x, z]: Pt, r: readonly (readonly [number, number])[]) => { let on = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [c, d] = r[j]; if ((b > z) !== (d > z) && x < (c - a) * (z - b) / (d - b) + a) on = !on; } return on; };
/** The nearest point on a line, and how far along it is. */
export const nearest = (p: Pt, a: Pt, b: Pt): { at: Pt; t: number; d: number } => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))), at: Pt = [a[0] + dx * t, a[1] + dz * t]; return { at, t, d: dist(p, at) }; };
export const toEdge = (p: Pt, r: Pt[]) => Math.min(...edges(r).map(([a, b]) => nearest(p, a, b).d));
/** The place on the boundary next to a point. */
export function onEdge(p: Pt, r: Pt[]): { at: Pt; rot: number } { let best = { at: r[0], d: Infinity, rot: 0 }; edges(r).forEach(([a, b]) => { const n = nearest(p, a, b); if (n.d < best.d) best = { at: n.at, d: n.d, rot: Math.atan2(b[1] - a[1], b[0] - a[0]) }; }); return best; }
