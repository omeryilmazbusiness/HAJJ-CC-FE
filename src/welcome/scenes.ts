/** The three pictures behind the welcome: space, the camp map and one tent. Only the one in view is drawn. */
import { VIEW, SiteMap, type Pose } from '../screens/site/field';
import { CAMPS, CATALOGUE, COUNTRIES, TENTS, type Tent } from '../screens/site/data';
import { TentScene } from '../screens/site/inside';
import { Orbit, NOTHING, onGlobe, type Cam, type Look3 } from './orbit';
import { STRIKE, END } from './core';
import type { V3 } from '../screens/site/gl';

export type Layer = 'orbit' | 'map' | 'tent';
/** What the quick start wants to see. */
export type View =
  | { at: 'company'; name: string; logo: HTMLImageElement | null }
  | { at: 'season'; days: string }
  | { at: 'map'; sector: number; chosen: ReadonlySet<number> | null; camp?: number; hot?: number; /** The map waits in the dark for the AI. */ ai?: boolean }
  | { at: 'tent'; tent: number; part: number; tint: readonly number[] };

export class Scenes {
  orbit: Orbit; map: SiteMap; tent: TentScene; layer: Layer = 'orbit'; onMap: (m: SiteMap) => void = () => {}; onOrbit: (o: Orbit) => void = () => {};
  private fade: Record<Layer, number> = { orbit: 1, map: 0, tent: 0 }; private view: View | null = null; private side = .6; private seen = ''; private tentIs = -1; private at = 0;
  /** Seconds since the AI was switched on; below zero it is off. */ since = -1; /** A beat after a change of the model. */ kick = 0; private from: Pose | null = null; private to: Pose | null = null;
  constructor(private cv: Record<Layer, HTMLCanvasElement>, emblem: HTMLImageElement, private still: boolean) {
    this.orbit = new Orbit(cv.orbit, emblem);
    this.map = new SiteMap(cv.map, { look: 'detailed', still, onFrame: (m) => this.onMap(m), onPick: () => {}, onHover: () => {}, onShot: () => {} });
    this.tent = new TentScene(cv.tent, { holo: true, still, onFrame: () => {}, onTurn: () => {} });
    this.map.hold(); this.tent.hold();
  }
  /** Builds both sectors and a tent ahead of the film, so that no cut has to wait. */
  load(step: number, hero: number) { if (step === 0) this.map.power(1); else if (step === 1) this.map.power(0); else if (step === 2) this.dress(hero); }
  private dress(i: number) { if (this.tentIs === i) return; this.tentIs = i; this.tent.setTent(i); }
  get shownTent(): Tent | null { return this.tentIs < 0 ? null : TENTS[this.tentIs]; }
  /** Brings one picture to the front; in the film at once, in the quick start softly. */
  show(l: Layer, dt: number, slow = false) {
    this.layer = l;
    for (const k of ['orbit', 'map', 'tent'] as const) { const to = k === l ? 1 : 0; this.fade[k] = slow ? Math.max(0, Math.min(1, this.fade[k] + Math.sign(to - this.fade[k]) * dt / .7)) : to; const st = this.cv[k].style, a = this.fade[k]; st.opacity = (a * a * (3 - 2 * a)).toFixed(3); st.visibility = a > 0 ? 'visible' : 'hidden'; }
  }
  set(v: View, rtl: boolean) {
    this.land(); const was = this.view; this.view = v; this.side = rtl ? -.6 : .6; const m = this.map;
    if (v.at === 'map') {
      const first = was?.at !== 'map'; if (m.sector !== v.sector || first) m.power(v.sector);
      m.shift = this.side; m.fly(null); m.chosen = v.chosen; m.ar = rtl;
      const hot = v.hot ?? -1, key = `${hot}`; if (key !== this.seen) { this.seen = key; m.setData(hot >= 0 ? [hot] : [], rtl); }
      if (hot >= 0) { m.tour = [hot]; m.go('target', -1, -1, hot); } else m.go('overview', -1, v.camp ?? -1, -1);
      // The map only has the free part of the screen.
      m.goal.d *= hot >= 0 ? 1.5 : 1.62;
    } else if (v.at === 'tent') { this.dress(v.tent); if (was?.at !== 'tent' || was.tent !== v.tent) { this.tent.setView('open', true); this.tent.back(1.5); } this.tent.part = v.part; this.tent.tint = v.tint; }
    else if (v.at === 'company') this.orbit.say([[v.name || 'HAJJ 360', 500]], v.logo ?? undefined);
    else this.orbit.say([[v.days, 300]]);
    if (was?.at !== v.at) this.at = 0;
  }
  /** The AI takes the map over: a dive, a strike, and the lights come up stronger than before. False switches it off. */
  power(on: boolean) {
    this.land(); if (!on) { this.since = -1; return; }
    if (this.still || this.view?.at !== 'map') { this.since = END; return; }
    this.since = 0; this.from = { ...this.map.pose }; this.to = { ...this.map.goal };
  }
  get flying() { return !!this.from; }
  /** Ends the flight where it was to end. */
  private land() { if (!this.from) return; const end = this.to!; this.from = this.to = null; this.since = END; this.map.fly(null); this.map.go('overview', -1, -1, -1); Object.assign(this.map.goal, end); }
  /** The film gets the map back as it knows it. */
  plain() { this.land(); this.map.lamp = 1; this.map.charge = 0; }
  private light(dt: number) {
    const m = this.map, t = this.since, ai = this.view?.at === 'map' && !!this.view.ai, soft = (x: number) => { const k = Math.max(0, Math.min(1, x)); return k * k * k * (k * (k * 6 - 15) + 10); };
    this.kick = Math.max(0, this.kick - dt * 1.4); if (t >= 0) this.since += dt;
    if (!this.from || !this.to) { const k = 1 - Math.exp(-dt * 3); m.lamp += ((t < 0 && ai ? .5 : 1) - m.lamp) * k; m.charge += ((t < 0 ? 0 : .34) + this.kick * .8 - m.charge) * k; return; }
    const u = this.since - STRIKE, a = this.from, b = this.to, R = VIEW[m.sector].r, low = { d: R * .95, pitch: .4, yaw: a.yaw - 1 };
    if (t < STRIKE && u >= 0) m.surge(.4); if (u >= 0) m.boot = Math.min(m.boot + dt * .7, 3.6);
    if (u < 0) { const k = this.since / STRIKE; m.lamp += (.24 - m.lamp) * Math.min(1, dt * 5); m.charge = k * k * .5; } else { m.lamp = 1 + .75 * Math.exp(-u * 2.6); m.charge = .34 + 1.5 * Math.exp(-u * 1.1); }
    const k = soft(u < 0 ? this.since / STRIKE : u / (END - STRIKE)), p = u < 0 ? a : low, q = u < 0 ? low : b, mix = (x: number, y: number) => x + (y - x) * k, yaw = u < 0 ? mix(a.yaw, low.yaw) : low.yaw + Math.atan2(Math.sin(b.yaw - low.yaw), Math.cos(b.yaw - low.yaw)) * k;
    const d = Math.exp(mix(Math.log(p.d), Math.log(q.d))), pitch = mix(p.pitch, q.pitch), all = u < 0 ? k : 1 - k, C = VIEW[m.sector], x = (u < 0 ? a.x : b.x) * (1 - all) + C.x * all, z = (u < 0 ? a.z : b.z) * (1 - all) + C.z * all, y = m.ground(x, z) + 2 + R * .17 * all, jolt = u >= 0 ? Math.exp(-u * 5) * d * .006 : 0;
    m.fly({ eye: [x + Math.sin(yaw) * Math.cos(pitch) * d + Math.sin(u * 47) * jolt, y + Math.sin(pitch) * d + Math.sin(u * 61) * jolt, z + Math.cos(yaw) * Math.cos(pitch) * d], look: [x, y, z], fov: .62, roll: 0 });
    if (this.since >= END) this.land();
  }
  /** One step of the picture behind the quick start. */
  step(dt: number) {
    const v = this.view; if (!v) return; this.at += dt; const layer: Layer = v.at === 'map' ? 'map' : v.at === 'tent' ? 'tent' : 'orbit'; this.show(layer, dt, true);
    this.light(dt); if (this.fade.map > 0) this.map.frame(dt);
    if (this.fade.tent > 0) { this.tent.aside = this.side; this.tent.frame(dt); }
    if (this.fade.orbit > 0 && layer === 'orbit') {
      const o = this.orbit, goal: Look3 = v.at === 'company'
        ? { ...NOTHING, dust: .7, word: 1, wordAt: [0, .12, 0], wordSize: Math.min(.8, 1.72 / o.ratio), wordYaw: Math.sin(o.t * .5) * .34, disc: 1, discLit: .8, discAt: [0, -.62, 0], discSize: .98, discTilt: -1.3 }
        : { ...NOTHING, dust: .8, globe: .6, scan: 4, ways: 1.02, locate: 1, word: 1, wordAt: onGlobe(52, 24, 1.75), wordSize: .56, wordYaw: 52 * Math.PI / 180 };
      const lon = 52 + Math.sin(o.t * .16) * 7, cam: Cam = v.at === 'company' ? { eye: [0, .42, 3.9], look: [0, -.12, 0], fov: .72, roll: 0 } : { eye: onGlobe(lon, 20, 4.3), look: [0, 0, 0], fov: .72, roll: 0 };
      const k = 1 - Math.exp(-dt * 3.4), a = o.look, near = (x: number, y: number) => x + (y - x) * k, near3 = (x: V3, y: V3) => x.map((q, i) => near(q, y[i])) as V3;
      const jump = (v.at === 'season') !== (a.globe > .3);
      o.t += dt; o.shift = near(o.shift, this.side);
      // Space and the pedestal are different places: go dark in between.
      if (jump) { o.look = { ...a, lamp: Math.max(0, a.lamp - dt / .28) }; if (o.look.lamp <= 0) { o.look = { ...goal, lamp: 0, word: 0 }; o.cam = cam; } }
      else { o.look = Object.fromEntries((Object.keys(goal) as (keyof Look3)[]).map((q) => [q, Array.isArray(goal[q]) ? near3(a[q] as V3, goal[q] as V3) : near(a[q] as number, goal[q] as number)])) as unknown as Look3; o.cam = { eye: near3(o.cam.eye, cam.eye), look: near3(o.cam.look, cam.look), fov: near(o.cam.fov, cam.fov), roll: near(o.cam.roll, 0) }; }
      o.draw(); this.onOrbit(o);
    } else if (this.fade.orbit > 0) { this.orbit.t += dt; this.orbit.draw(); }
  }
  destroy() { this.orbit.destroy(); this.map.destroy(); this.tent.destroy(); }
}
export const countriesIn = (sector: number) => COUNTRIES.map((c) => c.camps.filter((i) => CAMPS[i] && CATALOGUE.some((t) => t.camp === i && t.sector === sector)));
export { VIEW };
