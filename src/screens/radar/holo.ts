/** One tent as a hologram: its eight parts drawn with lines, together or pulled apart. */
import { Glow, Pace, LINE_FN, LINE_FS, LINE_IN, Lines, lookAt, mul, perspective, program, type Mat, type Prog, type V3 } from './gl';

export type Seg = readonly [number, number, number, number, number, number, number];
const W = 3, L = 4.6, E = 2.15, H = 3.95;
/** Where each part goes when the tent is pulled apart. */
const APART: V3[] = [[0, 2.9, 0], [0, 1.55, 0], [-2.5, .1, .4], [0, .75, 0], [0, -.75, 0], [0, 0, 0], [0, .1, 2.6], [1.9, 0, .2]];
/** The point of each part that its label points at. */
export const ANCHORS: V3[] = [[0, H, -1.6], [0, 3.05, 2.2], [-2.85, 1.5, 2.9], [0, 2.55, -2.2], [1.2, .02, 4.1], [1.85, .6, -2.6], [.95, 2.2, 4.62], [2.5, 1.15, 3.5]];

/** Every line of the tent, as [part, from, to], in the order in which they are drawn at the start. */
export const TENT: readonly Seg[] = (() => {
  const out: Seg[] = [];
  let part = 0;
  const l = (...p: V3[]) => { for (let i = 0; i + 1 < p.length; i++) out.push([part, ...p[i], ...p[i + 1]]); };
  const box = (x: number, y: number, z: number, w: number, h: number, d: number) => {
    const a = w / 2, c = d / 2;
    for (const k of [y, y + h]) l([x - a, k, z - c], [x + a, k, z - c], [x + a, k, z + c], [x - a, k, z + c], [x - a, k, z - c]);
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) l([x + i * a, y, z + j * c], [x + i * a, y + h, z + j * c]);
  };
  const ring = (c: V3, r: number, n: number, plane: 'xz' | 'xy' | 'zy') => l(...Array.from({ length: n + 1 }, (_, i): V3 => {
    const a = (i / n) * Math.PI * 2, u = Math.cos(a) * r, v = Math.sin(a) * r;
    return plane === 'xz' ? [c[0] + u, c[1], c[2] + v] : plane === 'xy' ? [c[0] + u, c[1] + v, c[2]] : [c[0], c[1] + v, c[2] + u];
  }));
  const tube = (x: number, y: number, z: number, h: number, r: number) => { ring([x, y, z], r, 12, 'xz'); ring([x, y + h, z], r, 12, 'xz'); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; l([x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r]); } };

  part = 0;
  const bays = [-L, -L / 2, 0, L / 2, L];
  l([-W, 0, L], [-W, 0, -L], [W, 0, -L], [W, 0, L]);
  bays.forEach((z) => { l([-W, 0, z], [-W, E, z], [0, H, z], [W, E, z], [W, 0, z]); l([-W * .45, E + (H - E) * .55, z], [W * .45, E + (H - E) * .55, z]); });
  l([0, H, -L], [0, H, L]);
  for (const s of [-1, 1]) {
    for (const k of [0, .33, .66]) l([s * W * (1 - k), E + (H - E) * k, -L], [s * W * (1 - k), E + (H - E) * k, L]);
    l([s * W, 0, L], [s * W, E, L / 2]); l([s * W, 0, -L], [s * W, E, -L / 2]);
    l([s * W, E, L], [0, H, L / 2]); l([s * W, E, -L], [0, H, -L / 2]);
    // The hem of the roof, and a rolled up window in every bay.
    for (let i = 0; i < 24; i++) { const z = -L + (i * L) / 12; l([s * (W + .04), E, z], [s * (W + .07), E - .22, z + L / 24], [s * (W + .04), E, z + L / 12]); }
    for (let i = 0; i < 4; i++) { const z = -L + L / 4 + (i * L) / 2; l([s * W, .95, z - .6], [s * W, 1.6, z - .6], [s * W, 1.6, z + .6], [s * W, .95, z + .6], [s * W, .95, z - .6]); l([s * W, 1.68, z - .6], [s * W, 1.68, z + .6]); }
    bays.forEach((z) => { const x = s * (W + 1.5); l([s * W, E, z], [x, 0, z]); l([x - .1, 0, z - .1], [x + .1, 0, z + .1]); l([x - .1, 0, z + .1], [x + .1, 0, z - .1]); l([x, 0, z], [x + s * .06, -.2, z]); });
  }
  l([0, H, L], [0, H + .7, L]); l([0, H + .7, L], [.6, H + .55, L], [0, H + .4, L]);

  part = 1;
  for (let i = 0; i <= 10; i++) ring([0, 3.05, -4 + i * .8], .24, 12, 'xy');
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; l([Math.cos(a) * .24, 3.05 + Math.sin(a) * .24, -4], [Math.cos(a) * .24, 3.05 + Math.sin(a) * .24, 4]); }
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const z = -3.2 + i * 1.6; l([s * .2, 2.9, z - .2], [s * .5, 2.55, z - .28], [s * .5, 2.55, z + .28], [s * .2, 2.9, z + .2]); }
  box(-1.25, 0, -5.9, 1.3, 1.25, .75); box(1.25, 0, -5.9, 1.3, 1.25, .75);
  for (const s of [-1, 1]) { ring([s * 1.25, .62, -5.52], .45, 18, 'xy'); ring([s * 1.25, .62, -5.52], .12, 8, 'xy'); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; l([s * 1.25 + Math.cos(a) * .12, .62 + Math.sin(a) * .12, -5.52], [s * 1.25 + Math.cos(a + .4) * .45, .62 + Math.sin(a + .4) * .45, -5.52]); } l([s * 1.25, 1.25, -5.8], [s * 1.25, 2, -5.6], [s * .2, 3.05, -4.4], [s * .1, 3.05, -4]); }

  part = 2;
  box(-2.85, .95, 2.9, .24, 1.1, .8);
  l([-2.72, 1.85, 2.95], [-2.72, 1.5, 3.08], [-2.72, 1.52, 2.88], [-2.72, 1.15, 2.98]);
  for (let i = 0; i < 4; i++) l([-2.72, 1.12 + i * .2, 2.6], [-2.72, 1.12 + i * .2, 2.75]);
  l([-2.85, 2.05, 2.9], [-2.75, 2.25, 2.9], [-.3, 3.6, 2.9], [-.3, 3.6, -3.6]); l([-2.85, .95, 2.9], [-2.85, 0, 2.9], [-2.85, 0, -4.2]);

  part = 3;
  l([.3, 3.6, -3.9], [.3, 3.6, 3.9]);
  for (let i = 0; i < 4; i++) { const z = -3.3 + i * 2.2; l([.3, 3.6, z], [0, 2.6, z]); ring([0, 2.55, z], .52, 24, 'xz'); ring([0, 2.55, z], .38, 20, 'xz'); ring([0, 2.47, z], .52, 24, 'xz'); }

  part = 4;
  for (const k of [0, .16, .24]) l([-W + k, .01, -L + k], [W - k, .01, -L + k], [W - k, .01, L - k], [-W + k, .01, L - k], [-W + k, .01, -L + k]);
  for (const x of [-.55, .55]) l([x, .01, -L + .24], [x, .01, L - .24]);
  for (let i = 0; i < 9; i++) { const z = -4 + i; l([0, .01, z - .42], [.36, .01, z], [0, .01, z + .42], [-.36, .01, z], [0, .01, z - .42]); l([0, .01, z - .18], [.15, .01, z], [0, .01, z + .18], [-.15, .01, z], [0, .01, z - .18]); }

  part = 5;
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const z = -3.75 + i * 1.62, x = s * 1.85;
    box(x, .06, z, 1.95, .3, .86); box(x + s * .72, .36, z, .36, .13, .62);
    l([x + s * .3, .37, z - .43], [x + s * .3, .37, z + .43]); l([x - s * .97, .37, z - .2], [x + s * .3, .37, z - .2]);
    box(x + s * .72, .06, z + .72, .38, .42, .3);
  }

  part = 6;
  l([-.85, 0, L + .02], [-.85, 2.05, L + .02], [.85, 2.05, L + .02], [.85, 0, L + .02]);
  l([-.85, 2.05, L + .02], [-1.35, 1.1, L + .3], [-1.3, 0, L + .35]); l([.85, 2.05, L + .02], [1.35, 1.1, L + .3], [1.3, 0, L + .35]);
  box(.55, 2.2, L + .06, 1.05, .34, .08); l([.2, 2.37, L + .12], [.85, 2.37, L + .12]); l([.68, 2.46, L + .12], [.85, 2.37, L + .12], [.68, 2.28, L + .12]);
  tube(1.9, .35, L - .25, .55, .11); l([1.9, .9, L - .25], [1.9, 1.02, L - .25], [2.08, .98, L - .25]);
  l([-.8, 0, -L - .02], [-.8, 2, -L - .02], [.8, 2, -L - .02], [.8, 0, -L - .02]);

  part = 7;
  box(2.5, 0, 3.5, .5, 1, .5); tube(2.5, 1.02, 3.5, .5, .2); ring([2.5, 1.27, 3.5], .2, 12, 'xz');
  l([2.25, .72, 3.38], [2.12, .72, 3.38], [2.12, .64, 3.38]); l([2.25, .72, 3.62], [2.12, .72, 3.62], [2.12, .64, 3.62]); l([2.5, 0, 3.25], [2.5, 0, -4.3]);
  return out;
})();

export class HoloTent {
  t = 0;
  apart = true;
  /** Part under the pointer, or -1. */
  pick = -1;
  private gl: WebGL2RenderingContext;
  private glow: Glow;
  private prog: Prog;
  private lines: Lines;
  private tints = new Float32Array(27);
  private open = 0;
  private yaw = -.62;
  private pitch = .36;
  private dist = 23.5;
  private hold = 0;
  private vp: Mat = new Float32Array(16);
  private raf = 0;
  private pace = new Pace();
  private last = 0;
  private off: (() => void)[] = [];

  constructor(private cv: HTMLCanvasElement, private opt: { shift: number; still: boolean; onFrame: (h: HoloTent) => void }) {
    const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    this.gl = gl;
    this.glow = new Glow(gl);
    this.prog = program(gl, `${LINE_IN}uniform vec3 off[9],tint[9];uniform float open,pick,T,draw,still;out vec4 vc;${LINE_FN}
void main(){int k=int(m.x);vec3 p=a,q=b;float al=.8,wd=1.5;
  if(k==8){float s=m.z*T*(1.-still);mat2 r=mat2(cos(s),-sin(s),sin(s),cos(s));p.xz=r*p.xz;q.xz=r*q.xz;al=m.w;wd=1.2;}
  else{p+=off[k]*open;q+=off[k]*open;if(k==0){al=.62;wd=1.35;}if(k==4)al=.5;
    float y=mix(p.y,q.y,.5),s=mod(T*1.5,11.)-1.5;al+=exp(-abs(y-s)*5.)*1.2*(1.-still);
    if(pick>-.5){if(abs(m.x-pick)<.5){al+=.7;wd=2.1;}else al*=.35;}
    float e=clamp((draw-m.y)*14.,0.,1.);q=mix(p,q,e);al*=step(.001,e);al+=(1.-smoothstep(0.,.09,draw-m.y))*2.*step(m.y,draw);}
  vc=vec4(tint[k],al);line(p,q,wd);}`, LINE_FS);
    this.lines = new Lines(gl);
    const out: number[] = [];
    TENT.forEach((s, i) => out.push(...s.slice(1), s[0], i / TENT.length, 0, 0));
    // The projector under the tent: turning rings, marks and rays of light.
    const circle = (r: number, n: number, spin: number, al: number, on: (i: number) => boolean) => { for (let i = 0; i < n; i++) if (on(i)) { const a = (i / n) * 6.28319, c = ((i + 1) / n) * 6.28319; out.push(Math.cos(a) * r, -1.5, Math.sin(a) * r, Math.cos(c) * r, -1.5, Math.sin(c) * r, 8, 0, spin, al); } };
    circle(7.2, 120, .05, .55, () => true);
    circle(7.7, 120, -.09, .9, (i) => i % 40 < 22);
    circle(6.3, 90, .14, .4, (i) => i % 9 < 5);
    circle(4.4, 72, -.2, .3, (i) => i % 24 < 18);
    for (let i = 0; i < 180; i++) { const a = (i / 180) * 6.28319, r = i % 15 ? 7.02 : 6.75; out.push(Math.cos(a) * r, -1.5, Math.sin(a) * r, Math.cos(a) * 7.2, -1.5, Math.sin(a) * 7.2, 8, 0, .05, .5); }
    for (const [x, z] of [[-W, L], [W, L], [W, -L], [-W, -L]]) out.push(x * .2, -1.5, z * .2, x, -.75, z, 8, 0, 0, .25);
    this.lines.set(out);
    this.listen();
    if (opt.still) { this.open = 1; this.t = 4; }
    this.raf = requestAnimationFrame(this.tick);
  }
  setTints(c: readonly string[]) { [...c, '#1B9FD8'].forEach((x, i) => [1, 3, 5].forEach((k, j) => { this.tints[i * 3 + j] = (parseInt(x.slice(k, k + 2), 16) / 255) ** 1.7; })); }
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
    const a = ANCHORS[i], o = APART[i], m = this.vp, [x, y, z] = [0, 1, 2].map((k) => a[k] + o[k] * this.open);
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
    const { gl, opt } = this;
    if (!opt.still) this.t += dt;
    const goal = this.apart && this.t > 1.5 ? 1 : 0;
    this.open += (goal - this.open) * (opt.still ? 1 : 1 - Math.exp(-dt * 2.6));
    const b = this.cv.getBoundingClientRect();
    const r = Math.min(window.devicePixelRatio || 1, 2400 / Math.max(1, b.width)) * this.pace.scale;
    const w = Math.max(2, Math.round(b.width * r)), h = Math.max(2, Math.round(b.height * r));
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    const yaw = this.yaw + (this.hold || opt.still ? 0 : Math.sin(this.t * .23) * .2);
    const cy = 1.35 + this.open * .55, cp = Math.cos(this.pitch);
    const eye: V3 = [Math.sin(yaw) * cp * this.dist, cy + Math.sin(this.pitch) * this.dist, Math.cos(yaw) * cp * this.dist];
    const P = perspective(.62, w / h, .3, 200);
    // Moves the picture aside for the panel, without turning it.
    P[8] = opt.shift;
    this.vp = mul(P, lookAt(eye, [0, cy, 0]));
    this.glow.begin(w, h);
    gl.clearColor(.0025, .0065, .012, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    const { p, u } = this.prog;
    gl.useProgram(p);
    gl.uniformMatrix4fv(u('VP'), false, this.vp);
    gl.uniform2f(u('px'), w / 2, h / 2);
    gl.uniform3fv(u('off'), new Float32Array([...APART.flat(), 0, 0, 0]));
    gl.uniform3fv(u('tint'), this.tints);
    gl.uniform1f(u('open'), this.open); gl.uniform1f(u('pick'), this.pick); gl.uniform1f(u('T'), this.t); gl.uniform1f(u('still'), opt.still ? 1 : 0);
    gl.uniform1f(u('draw'), Math.min(1.2, this.t / 1.5));
    this.lines.draw();
    this.glow.end(this.t, Math.max(0, .8 - this.t * 1.6), .85);
    opt.onFrame(this);
  }
  destroy() { cancelAnimationFrame(this.raf); this.off.forEach((f) => f()); this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

/** The small turning tent of the target panel, on a plain 2D canvas. */
export function drawMini(cv: HTMLCanvasElement, t: number, tints: readonly string[]) {
  const c = cv.getContext('2d');
  if (!c) return;
  const w = cv.width, h = cv.height, a = t * .45, s = Math.sin(a), k = Math.cos(a);
  const at = (x: number, y: number, z: number) => { const X = x * k + z * s, Z = -x * s + z * k, d = 26 / (26 - Z * .92); return [w / 2 + X * d * h * .098, h * .74 - (y - Z * .34) * d * h * .098]; };
  c.clearRect(0, 0, w, h);
  c.lineWidth = w / 400;
  tints.forEach((col, part) => {
    c.beginPath();
    for (const q of TENT) if (q[0] === part) { const p = at(q[1], q[2], q[3]), r = at(q[4], q[5], q[6]); c.moveTo(p[0], p[1]); c.lineTo(r[0], r[1]); }
    c.globalAlpha = part === 0 ? .75 : .5;
    c.strokeStyle = col;
    c.stroke();
  });
  c.globalAlpha = 1;
}
