/** What both tent holograms share: the camera, the pointer, the clock and the projector under the tent. */
import { Glow, Lines, Pace, lookAt, mul, perspective, type Mat, type V3 } from './gl';

export interface HoloOptions { /** How far the picture is moved aside, for the panel. */ shift: number; still: boolean; onFrame: (h: HoloScene) => void }
/** The stand under the tent, in metres: where it is, and how the lines of a scene mark it. */
type Mark = (spin: number, light: number) => readonly [number, number, number, number];
export const projector = (out: number[], y: number, mark: Mark) => {
  const circle = (r: number, n: number, spin: number, al: number, on: (i: number) => boolean) => { for (let i = 0; i < n; i++) if (on(i)) { const a = (i / n) * 6.28319, c = ((i + 1) / n) * 6.28319; out.push(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(c) * r, y, Math.sin(c) * r, ...mark(spin, al)); } };
  circle(7.2, 120, .05, .55, () => true);
  circle(7.7, 120, -.09, .9, (i) => i % 40 < 22);
  circle(6.3, 90, .14, .4, (i) => i % 9 < 5);
  circle(4.4, 72, -.2, .3, (i) => i % 24 < 18);
  for (let i = 0; i < 180; i++) { const a = (i / 180) * 6.28319, r = i % 15 ? 7.02 : 6.75; out.push(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a) * 7.2, y, Math.sin(a) * 7.2, ...mark(.05, .5)); }
};

export abstract class HoloScene {
  t = 0;
  /** Whether the tent is opened: pulled apart, or its roof lifted. */
  apart = false;
  /** Part under the pointer, or -1. */
  pick = -1;
  protected gl: WebGL2RenderingContext;
  protected glow: Glow;
  protected lines: Lines;
  /** Colours of the eight parts, then of the stand. */
  protected tints = new Float32Array(27);
  protected open = 0;
  protected pitch = .36;
  protected dist = 23.5;
  protected abstract base: string;
  private yaw = -.62;
  private hold = 0;
  private vp: Mat = new Float32Array(16);
  private raf = 0;
  private pace = new Pace();
  private last = 0;
  private off: (() => void)[] = [];

  constructor(private cv: HTMLCanvasElement, protected opt: HoloOptions, outlines: boolean) {
    const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    this.gl = gl;
    this.glow = new Glow(gl, outlines);
    this.lines = new Lines(gl);
  }
  /** Called by a scene once its programs are ready. */
  protected start() {
    this.listen();
    if (this.opt.still) this.t = 4;
    this.raf = requestAnimationFrame(this.tick);
  }
  /** Where the label of a part points, in metres. */
  protected abstract at(part: number): V3;
  /** Height the camera looks at. */
  protected abstract middle(): number;
  protected abstract draw(vp: Mat, eye: V3, w: number, h: number): void;

  setTints(c: readonly string[]) { [...c, this.base].forEach((x, i) => [1, 3, 5].forEach((k, j) => { this.tints[i * 3 + j] = (parseInt(x.slice(k, k + 2), 16) / 255) ** 1.7; })); }
  private listen() {
    let from: [number, number] | null = null;
    const on = <K extends keyof HTMLElementEventMap>(k: K, f: (e: HTMLElementEventMap[K]) => void) => { this.cv.addEventListener(k, f, { passive: false }); this.off.push(() => this.cv.removeEventListener(k, f)); };
    on('pointerdown', (e) => { from = [e.clientX, e.clientY]; this.cv.setPointerCapture(e.pointerId); });
    on('pointermove', (e) => { if (!from) return; this.yaw -= (e.clientX - from[0]) * .006; this.pitch = Math.max(-.05, Math.min(1.5, this.pitch + (e.clientY - from[1]) * .005)); from = [e.clientX, e.clientY]; this.hold = 1; });
    on('pointerup', () => { from = null; });
    on('pointercancel', () => { from = null; });
    on('wheel', (e) => { e.preventDefault(); this.dist = Math.max(5, Math.min(36, this.dist * Math.exp(e.deltaY * .001))); });
  }
  anchor(i: number): V3 | null {
    const m = this.vp, [x, y, z] = this.at(i);
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (w < .3) return null;
    return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5) * this.cv.clientWidth, (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5) * this.cv.clientHeight, w];
  }
  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick);
    if (this.pace.skip(now)) return;
    const dt = Math.min(this.pace.scale < 1 ? .15 : .05, (now - (this.last || now)) / 1000);
    this.last = now;
    if (!document.hidden) this.frame(dt);
  };
  frame(dt: number) {
    const { opt } = this;
    if (!opt.still) this.t += dt;
    const goal = this.apart && this.t > 1.5 ? 1 : 0;
    this.open += (goal - this.open) * (opt.still ? 1 : 1 - Math.exp(-dt * 2.6));
    const b = this.cv.getBoundingClientRect();
    const r = Math.min(window.devicePixelRatio || 1, 2400 / Math.max(1, b.width)) * this.pace.scale;
    const w = Math.max(2, Math.round(b.width * r)), h = Math.max(2, Math.round(b.height * r));
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    const yaw = this.yaw + (this.hold || opt.still ? 0 : Math.sin(this.t * .23) * .2);
    const cy = this.middle(), cp = Math.cos(this.pitch);
    const eye: V3 = [Math.sin(yaw) * cp * this.dist, cy + Math.sin(this.pitch) * this.dist, Math.cos(yaw) * cp * this.dist];
    const P = perspective(.62, w / h, .3, 200);
    // Moves the picture aside for the panel, without turning it.
    P[8] = opt.shift;
    this.vp = mul(P, lookAt(eye, [0, cy, 0]));
    this.draw(this.vp, eye, w, h);
    opt.onFrame(this);
  }
  destroy() { cancelAnimationFrame(this.raf); this.off.forEach((f) => f()); this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
