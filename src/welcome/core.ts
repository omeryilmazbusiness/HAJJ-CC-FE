/** The light of the AI over the camp map: a core that gathers power, strikes and then stays linked to every camp. */
import { middle } from '../screens/site/drone';
import { CAMPS, CATALOGUE } from '../screens/site/data';
import { VIEW, type SiteMap } from '../screens/site/field';

/** Seconds from the key to the strike, and to the end of the flight. */
export const STRIKE = 1.25, END = 6.4;
const clamp = (x: number) => Math.max(0, Math.min(1, x)), ease = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k); };
let known: [number, number][][] | undefined;
/** The middles of the camps. Asked for while the welcome is open, when the maps show the catalogue. */
const ends = () => (known ??= VIEW.map((_, s) => CAMPS.map((_, i) => i).filter((c) => CATALOGUE.some((t) => t.camp === c && t.sector === s)).map((c) => middle(c, s))));

export class Core {
  private g: CanvasRenderingContext2D;
  constructor(private cv: HTMLCanvasElement) { this.g = cv.getContext('2d')!; }
  /** `t` seconds since the key came in; `kick` is a beat after a change of the model, 1 fading to 0. */
  draw(m: SiteMap, t: number, kick: number, still: boolean) {
    const { cv, g } = this, scale = Math.min(2, cv.getBoundingClientRect().width / 1920 * devicePixelRatio) || 1, W = Math.round(1920 * scale), H = Math.round(1080 * scale);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); if (t < 0) return; g.setTransform(scale, 0, 0, scale, 0, 0); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    const C = VIEW[m.sector], R = C.r, floor = m.ground(C.x, C.z), high = floor + R * .2, c = m.project(C.x, high, C.z), foot = m.project(C.x, floor, C.z), side = m.project(C.x, high + R * .1, C.z); if (!c || !foot || !side) return;
    const u = t - STRIKE, size = Math.max(26, Math.min(150, Math.hypot(side[0] - c[0], side[1] - c[1]))), before = clamp(t / STRIKE), after = clamp(u / .35), beat = still ? 0 : Math.exp(-((t % 2.4) * 2.2)) * .25, hot = u < 0 ? before * before * .8 : .62 + 1.5 * Math.exp(-u * 2.1) + beat + kick;
    const glow = (x: number, y: number, r: number, a: number, rgb: string) => { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, `rgba(${rgb},${Math.min(1, a)})`); f.addColorStop(.35, `rgba(${rgb},${Math.min(1, a) * .28})`); f.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); };
    // The links: light runs in from the camps before the strike and out to them afterwards.
    ends()[m.sector].forEach(([x, z], i) => {
      const far = Math.hypot(x - C.x, z - C.z) / R, grown = u < 0 ? 0 : ease((u - far * .9) / .8), y1 = m.ground(x, z) + 4, spot = (k: number) => m.project(C.x + (x - C.x) * k, high + (y1 - high) * k + Math.sin(k * Math.PI) * R * (.05 + far * .1), C.z + (z - C.z) * k), wide = still ? 0 : .55 + .45 * Math.sin(t * 1.7 + i * 2.4);
      if (u < 0) { for (let q = 0; q < 3; q++) { const k = 1 - ease(before * 1.5 - q * .17 - (i % 5) * .05), p = spot(k); if (p && k > 0 && k < 1) glow(p[0], p[1], 14, .9, '150,220,255'); } return; }
      if (grown <= 0) return; g.beginPath(); let on = false; for (let j = 0; j <= 14; j++) { const p = spot(j / 14 * grown); if (!p) { on = false; continue; } if (on) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); on = true; }
      const fresh = Math.exp(-Math.max(0, u - far * .9) * .9);
      g.strokeStyle = `rgba(96,140,255,${.1 + .22 * fresh})`; g.lineWidth = 6; g.stroke(); g.strokeStyle = `rgba(150,225,255,${.26 + .16 * wide + .5 * fresh + kick * .4})`; g.lineWidth = 1.5; g.stroke();
      const end = grown >= 1 && spot(1); if (end) glow(end[0], end[1], 20 + 40 * fresh, .5 + .5 * fresh, '127,227,255');
      if (!still && grown >= 1) { const p = spot((t * .42 + i * .37) % 1); if (p) glow(p[0], p[1], 11, 1, '214,246,255'); }
    });
    // A pillar of light joins the core to the ground and to the sky at the strike.
    const sky = Math.exp(-Math.max(0, u) * 1.1) * after, beam = (x0: number, y0: number, x1: number, y1: number, wide: number, a: number) => { const f = g.createLinearGradient(x0 - wide, 0, x0 + wide, 0); f.addColorStop(0, 'rgba(90,150,255,0)'); f.addColorStop(.5, `rgba(205,242,255,${a})`); f.addColorStop(1, 'rgba(90,150,255,0)'); g.fillStyle = f; g.fillRect(Math.min(x0, x1) - wide, Math.min(y0, y1), wide * 2, Math.abs(y1 - y0)); };
    if (sky > .01) beam(c[0], -20, c[0], c[1], 14 + 46 * sky, sky * .9);
    beam(c[0], c[1], foot[0], foot[1], 9 + 16 * sky, .35 * clamp(hot)); glow(foot[0], foot[1], size * 1.1, .3 * clamp(hot), '90,170,255');
    glow(c[0], c[1], size * (1.1 + hot), .55 * hot, '92,132,255'); glow(c[0], c[1], size * (.5 + .3 * hot), .9 * hot, '150,226,255'); glow(c[0], c[1], size * .26, hot * 1.3, '255,255,255');
    // Rings turn around the core.
    const shown = u < 0 ? before * .5 : 1; [[1, .30, .9], [1.32, .42, -.6], [1.7, .24, .38]].forEach(([r, flat, turn], i) => { const a = still ? i : t * turn + i; g.beginPath(); g.ellipse(c[0], c[1], size * .62 * r, size * .62 * r * flat, .24 * (i - 1), a, a + 4.1); g.strokeStyle = `rgba(160,228,255,${(.62 - i * .14) * shown})`; g.lineWidth = 1.6; g.stroke(); });
    // The strike itself: a flash, a long flare as in a film lens, and a ring that runs out.
    if (u >= 0 && u < 1.6) {
      const f = (1 - u / 1.6) ** 2; glow(c[0], c[1], 260 + 1100 * ease(u / .5), .95 * f, '196,232,255');
      g.save(); g.translate(c[0], c[1]); g.scale(1, .014); glow(0, 0, 1500, 1.1 * f, '170,220,255'); g.restore();
      g.beginPath(); g.ellipse(foot[0], foot[1], 1200 * u, 430 * u, 0, 0, 7); g.strokeStyle = `rgba(200,240,255,${.55 * f})`; g.lineWidth = 3 + 10 * f; g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
  }
}
