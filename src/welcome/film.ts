/** The welcome film: 35 seconds, worked out from the clock alone, so that every moment can be drawn again. */
import { CAMPS, CATALOGUE, COUNTRIES } from '../screens/site/data';
import { shots, type DroneView, type Shot } from '../screens/site/drone';
import { BOOT, VIEW, type Pose } from '../screens/site/field';
import type { V3 } from '../screens/site/gl';
import { land } from '../screens/site/land';
import type { Scenes } from './scenes';
import { NOTHING, onGlobe, MAKKAH } from './orbit';

/** Where each scene starts, in seconds. */
export const CUT = { globe: 4.2, arafat: 12.2, mina: 17.8, roofs: 20.7, gate: 23.3, lane: 25.13, tent: 26.96, title: 28.8, end: 35 } as const;
export const FACTS = { pilgrims: COUNTRIES.reduce((a, c) => a + c.pilgrims, 0), camps: CAMPS.length, arafat: CATALOGUE.filter((t) => t.sector === 0 && t.camp >= 0).length, mina: CATALOGUE.filter((t) => t.sector === 1 && t.camp >= 0).length };

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const smooth = (k: number) => k * k * (3 - 2 * k);
const soft = (t: number, a: number, b: number) => smooth(span(t, a, b));
const out = (k: number) => 1 - (1 - k) ** 4;
/** Up and away again: 0, then 1, then 0. */
export const within = (t: number, a: number, b: number, rise = .5, fall = .4) => smooth(span(t, a, a + rise)) * (1 - smooth(span(t, b - fall, b)));
const mix3 = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

const reels: Record<number, Record<string, Shot>> = {};
/** The drone shots of a sector, which stay clear of the ground and of every tent. */
export function reel(sector: number): Record<string, Shot> {
  const V = VIEW[sector], whole: Pose = { x: V.x, z: V.z, d: V.r * 2.4, yaw: -.35, pitch: .9 };
  return (reels[sector] ??= Object.fromEntries(shots(sector, [], 0, -1, -1, land(sector).at, whole).map((s) => [s.name, s])));
}
/** The tent of the film: a full pilgrim tent in Mina. */
export const HERO = CATALOGUE.findIndex((t) => t.sector === 1 && t.kind === 'pilgrim' && !!t.tpl && t.pilgrims > 0);

export interface Hud { /** Heading in degrees and height in metres, while a drone is flying. */ yaw: number; alt: number; on: number }
const hud = (v: DroneView, sector: number, on: number): Hud => ({ yaw: ((Math.atan2(v.look[0] - v.eye[0], -(v.look[2] - v.eye[2])) * 180) / Math.PI + 360) % 360, alt: v.eye[1] - land(sector).at(v.eye[0], v.eye[2]), on });

/** Draws the moment `t` of the film and says how bright the flash is. */
export function play(s: Scenes, t: number, dt: number): { flash: number; hud: Hud | null } {
  const { orbit: o } = s;
  // Every cut is a short burst of light.
  const flash = Math.max(...[CUT.globe, CUT.arafat].map((c) => Math.exp(-Math.abs(t - c) * (t < c ? 9 : 5)) * .9), ...[CUT.mina, CUT.gate, CUT.lane, CUT.tent].map((c) => (t < c ? 0 : Math.exp(-(t - c) * 9) * .34)));
  if (t < CUT.globe) {
    // One point of light, a wave, and the emblem grows like a tree.
    const go = span(t, 3.35, CUT.globe) ** 3, turn = mix(-.85, .1, smooth(span(t, .4, 3.6)));
    o.t = t; o.shift = 0;
    o.look = { ...NOTHING, dust: .25 + .75 * soft(t, .2, 2) + go, warp: go * 1.5, mark: soft(t, .7, 1.4) * (1 + go), grow: out(span(t, .75, 3)) , markYaw: 0, disc: soft(t, .15, 2.2) * 1.05, discLit: soft(t, .1, .6) * (1 - soft(t, 3.3, 3.9)) * .8, discSize: 1.55, discAt: [0, 0, -.45], shock: span(t, .35, 2.3) * 1.75, lamp: smooth(span(t, 0, .8)) };
    const d = mix(5.2, 4.25, smooth(span(t, 0, 3.5))) - go * 5.6; o.cam = { eye: [Math.sin(turn) * Math.max(d, 0) * (1 - go), .22 * (1 - go), Math.cos(turn) * d], look: [0, .02, d < .6 ? -6 : 0], fov: .72 + go * .5, roll: (1 - smooth(span(t, 0, 3))) * .12 };
    s.show('orbit', dt); o.draw(); return { flash, hud: null };
  }
  if (t < CUT.arafat) {
    // The globe wakes up from Makkah outwards, the ways of the pilgrims light up, then the fall towards them.
    const u = t - CUT.globe, come = out(span(u, 0, 2.6)), fall = span(u, 5.7, 8) ** 2.6, lon = mix(-34, MAKKAH[0] + 6, smooth(span(u, 0, 5.4))) - 6 * smooth(span(u, 5, 7)), lat = mix(6, 27, smooth(span(u, 0, 5))) - (27 - MAKKAH[1]) * smooth(span(u, 5, 7));
    const d = mix(mix(9, 2.95, come) - .22 * smooth(span(u, 2, 6)), 1.012, fall), eye = onGlobe(lon, lat, d), aim = smooth(span(u, 5, 7)), home = onGlobe(...MAKKAH);
    o.t = t; o.shift = .30 * (1 - smooth(span(u, 4.9, 6.6)));
    o.look = { ...NOTHING, dust: 1, warp: Math.exp(-u * 2.4) * 1.2 + fall * .25, globe: soft(u, 0, .5), scan: .02 + 3.2 * span(u, .5, 4.4) ** 1.5, ways: smooth(span(u, 2, 5.2)) * 1.02, locate: soft(u, 3.4, 4.6), lamp: 1 };
    o.cam = { eye, look: mix3([0, 0, 0], home, aim * .98), fov: mix(.78, .62, come) + fall * .25, roll: mix(-.34, 0, smooth(span(u, 0, 4))) + fall * .5 };
    s.show('orbit', dt); o.draw(); return { flash, hud: null };
  }
  if (t < CUT.title) {
    const sector = t < CUT.mina ? 0 : 1, r = reel(sector), at = (name: string, k: number): DroneView => (r[name] ?? r.approach).at(k);
    if (t >= CUT.tent) {
      const u = (t - CUT.tent) / (CUT.title - CUT.tent), tent = s.tent; if (tent.view !== 'open') tent.setView('open', true);
      tent.opened(smooth(span(u, .06, .62))); tent.pose([0, .2, 0], mix(-.35, .75, u), mix(.42, .98, smooth(span(u, .1, .85))), mix(17, 13.5, u)); tent.t = t; s.show('tent', dt); tent.frame(1e-4);
      return { flash, hud: null };
    }
    let v: DroneView, boot = BOOT;
    if (t < CUT.mina) {
      // Down out of space on to the plain; the wave of light puts up the tents.
      const u = t - CUT.arafat, k = 1 - (1 - span(u, 0, 5.4)) ** 2.4, V = VIEW[0], end = at('approach', .12 + .1 * span(u, 3, 5.6)), e: V3 = [end.eye[0] - end.look[0], end.eye[1] - end.look[1], end.eye[2] - end.look[2]], d1 = Math.hypot(...e), y1 = Math.atan2(e[0], e[2]), p1 = Math.asin(e[1] / d1);
      const d = Math.exp(mix(Math.log(9800), Math.log(d1), k)), yaw = mix(y1 - 1.5, y1, k), pitch = mix(1.42, p1, smooth(k)), look = mix3([V.x, 20, V.z], end.look, smooth(span(k, 0, .9)));
      v = { eye: [look[0] + Math.sin(yaw) * Math.cos(pitch) * d, look[1] + Math.sin(pitch) * d, look[2] + Math.cos(yaw) * Math.cos(pitch) * d], look, fov: .7, roll: mix(.3, 0, k) }; boot = BOOT * span(u, .1, 3.9);
    } else if (t < CUT.roofs) { const u = span(t, CUT.mina, CUT.roofs); const m = at('mountain', .15 + .62 * u); v = { ...m, fov: m.fov * mix(.86, .62, smooth(u)) }; boot = BOOT * span(t, CUT.mina - .9, CUT.mina + 1.9); }
    else if (t < CUT.gate) v = at('roofs', .1 + .7 * span(t, CUT.roofs, CUT.gate));
    else if (t < CUT.lane) v = at('gate', .1 + .75 * out(span(t, CUT.gate, CUT.lane)) );
    else { const u = span(t, CUT.lane, CUT.tent), p = at('plan', .1 + .8 * u), w = 1.1 - u * .5; v = { ...p, eye: [p.look[0] + Math.sin(w) * 60, p.eye[1] * mix(1.05, .72, u), p.look[2] + Math.cos(w) * 60], roll: 0 }; }
    const m = s.map; if (m.sector !== sector) { m.power(sector); } m.setLook('detailed'); m.shift = 0; m.mode = 'overview'; m.fly(v); m.t = t * 1.6; m.boot = Math.max(0, boot - 1e-4); m.chosen = null;
    s.show('map', dt); m.frame(1e-4);
    return { flash, hud: hud(v, sector, within(t, CUT.arafat + .3, CUT.tent, .6, .15)) };
  }
  // Silence, then the name.
  const u = t - CUT.title, hit = .55, k = out(span(u, hit, hit + 1.7)), drift = span(u, hit, 6.2);
  o.t = t; o.shift = 0; o.say([['HAJJ ', 600], ['360', 200]]);
  o.look = { ...NOTHING, dust: soft(u, .2, .8), warp: Math.exp(-Math.max(0, u - hit) * 3.4) * 1.4 * span(u, .15, hit), word: u < hit ? 0 : 1, wordSize: .74, wordYaw: mix(-.42, .07, out(span(u, hit, hit + 3))) , disc: out(span(u, hit, hit + 1.5)), discLit: u < hit ? 0 : .85, discSize: 1.7, discAt: [0, 0, -.7], discTilt: mix(-.9, -.22, k), shock: u < hit ? 0 : span(u, hit, hit + 1.7) * 1.75, lamp: 1 };
  const z = mix(.5, 3.65, k) - drift * .22; o.cam = { eye: [mix(-.5, 0, k), mix(.1, .16, k), z], look: [0, -.04, -.2], fov: .72, roll: mix(.22, 0, k) };
  s.show('orbit', dt); o.draw(); return { flash: Math.max(flash, u < hit ? 0 : Math.exp(-(u - hit) * 3.6) * .75), hud: null };
}
