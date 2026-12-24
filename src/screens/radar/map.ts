/** What both radar pictures share: the ground plan, the camera, the pointer and the clock. A picture adds its own surfaces and light. */
import { REGION_DX, REGION_DZ, SECTOR_AT, TENT_COUNT, TENTS_PER_REGION, campAt, regionAt, tentAt } from '../camp/camps';
import { Glow, Lines, Pace, arabic, lookAt, mul, perspective, program, strokes, type Mat, type Prog, type V3 } from './gl';

export type Mode = 'auto' | 'overview' | 'radar' | 'street' | 'target';
/** Reach of the radar in metres, and the compass bearing of the top of the map: the qibla, worked out from the coordinates of both places. */
export const RANGE = 270;
export const QIBLA = [295, 278] as const;
/** Seconds for one turn of the sweep. */
const TURN = 7;
/** Seconds the radar takes to light up. */
export const BOOT = 3.4;

/** Kinds of line, as the line programs know them. */
export const N = { grid: 0, road: 1, area: 2, tent: 3, digit: 4, hot: 5, beam: 6, lane: 7, scale: 8 };

export interface Pose { x: number; z: number; d: number; yaw: number; pitch: number }
export interface MapOptions { onFrame: (f: RadarMap) => void; onPick: (tent: number) => void; onHover: (tent: number) => void; onShot: (tent: number) => void; still: boolean }

export interface Buffer { vao: WebGLVertexArrayObject; buf: WebGLBuffer; n: number }
export interface View { eye: V3; look: V3; fov: number; roll: number; near: number }
type Meta = readonly [number, number, number, number];

const hash = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x: number, z: number) => {
  const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
};
/** Height of the land: level under the camps, hills around them. Sample terrain, not a survey. */
export const land = (x: number, z: number) => {
  const away = Math.min(...SECTOR_AT.map(([cx, cz]) => Math.hypot(Math.max(0, Math.abs(x - cx) - 232), Math.max(0, Math.abs(z - cz) - 182))));
  const k = Math.min(1, away / 210);
  const n = noise(x / 150 + 7, z / 150) * .6 + noise(x / 62, z / 62 + 3) * .28 + noise(x / 26, z / 26) * .12;
  return k * k * (3 - 2 * k) * (22 + n * n * 215) - .12;
};

/** Draws lines, and surfaces where there is a list for them, in the frame of something that stands at a place and is turned. */
export const pen = (out: number[], tri: number[] = []) => (x: number, z: number, deg: number, m: Meta) => {
  const c = Math.round(Math.cos((deg * Math.PI) / 180)), s = Math.round(Math.sin((deg * Math.PI) / 180));
  const at = (p: readonly number[]): V3 => [x + p[0] * c + p[2] * s, p[1], z - p[0] * s + p[2] * c];
  return {
    l: (...p: number[][]) => { for (let i = 0; i + 1 < p.length; i++) out.push(...at(p[i]), ...at(p[i + 1]), ...m); },
    f: (hot: number, ...p: number[][]) => { for (let i = 1; i + 1 < p.length; i++) for (const q of [p[0], p[i], p[i + 1]]) tri.push(...at(q), hot, 0); },
  };
};

export abstract class RadarMap {
  t = 0;
  mode: Mode = 'overview';
  sector = 0;
  region = -1;
  group = -1;
  /** Tent in the sights, or -1. */
  act = -1;
  hover = -1;
  tour: readonly number[] = [];
  paused = false;
  /** Whether the camera is far enough for the names of places. */
  wide = true;
  /** Seconds since the radar was switched on, up to BOOT. */
  boot = 0;
  protected gl: WebGL2RenderingContext;
  protected glow: Glow;
  protected ping: Prog;
  protected lines: Lines;
  protected ground: Buffer;
  protected pings: Buffer;
  protected pose: Pose = { x: 0, z: 0, d: 900, yaw: -.6, pitch: 1.1 };
  protected goal: Pose = { x: 0, z: 0, d: 560, yaw: -.35, pitch: .74 };
  protected shake = 0;
  protected hot = new Set<number>();
  protected ar = false;
  protected shot = -1;
  protected shotAt = 0;
  protected idle = 0;
  protected vp: Mat = new Float32Array(16);
  private steerBy: [number, number] = [0, 0];
  private raf = 0;
  private pace = new Pace();
  private last = 0;
  private off: (() => void)[] = [];
  private seen = true;

  /** `sweep` is the light of the picture: functions sweep, wave and front, and the uniforms they need. */
  constructor(protected cv: HTMLCanvasElement, protected opt: MapOptions, sweep: string, outlines: boolean) {
    const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    this.gl = gl;
    this.glow = new Glow(gl, outlines);
    this.ping = program(gl, `layout(location=0) in vec3 p;uniform mat4 VP;uniform float size;${sweep}out vec2 q;out float age;void main(){vec2 k=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;q=k;vec2 d=p.xz-C;age=mod(S-atan(d.x,-d.y),6.28318)/6.28318*step(length(d),boot);if(still>.5)age=.12;gl_Position=VP*vec4(p.x+k.x*size,.15,p.z+k.y*size,1.);}`,
      'in vec2 q;in float age;out vec4 o;void main(){float r=length(q),a=0.;for(int i=0;i<2;i++){float t=age*2.6-float(i)*.28;if(t>0.&&t<1.)a+=(1.-smoothstep(.0,.03,abs(r-t)))*(1.-t);}a+=exp(-r*7.)*.3;o=vec4(vec3(1.,.13,.2)*a*.9,1.);}');
    this.lines = new Lines(gl);
    this.pings = this.buffer([3], 1);
    this.ground = this.terrain(this.buffer([3, 3], 0));
  }
  /** Called by a picture once its programs are ready. */
  protected start() {
    this.build();
    this.listen();
    if (this.opt.still) { this.boot = BOOT; this.t = 1; }
    this.raf = requestAnimationFrame(this.tick);
  }
  /** Puts tents, shared areas and lines into the buffers, for the open issues and the language in use. */
  protected abstract build(): void;
  /** Chooses what the automatic view shows. */
  protected abstract film(dt: number): void;
  /** Draws one picture; the camera is ready in `vp`. */
  protected abstract draw(eye: V3, w: number, h: number): void;

  protected buffer(sizes: number[], each: number): Buffer {
    const { gl } = this;
    const vao = gl.createVertexArray()!;
    const buf = gl.createBuffer()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    let at = 0;
    const stride = sizes.reduce((a, b) => a + b, 0) * 4;
    sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, at); gl.vertexAttribDivisor(i, each); at += n * 4; });
    gl.bindVertexArray(null);
    return { vao, buf, n: 0 };
  }

  /** The land as triangles: position and normal. */
  protected terrain(b: Buffer) {
    const { gl } = this;
    const S = 9, X0 = -720, Z0 = -980, NX = 165, NZ = 180;
    const v: number[] = [];
    const h: number[][] = [];
    for (let j = 0; j <= NZ; j++) { h.push([]); for (let i = 0; i <= NX; i++) h[j].push(land(X0 + i * S, Z0 + j * S)); }
    const at = (i: number, j: number) => {
      const a = h[j][Math.max(0, i - 1)] - h[j][Math.min(NX, i + 1)], b2 = h[Math.max(0, j - 1)][i] - h[Math.min(NZ, j + 1)][i], l = Math.hypot(a, 2 * S, b2);
      return [X0 + i * S, h[j][i], Z0 + j * S, a / l, (2 * S) / l, b2 / l];
    };
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) v.push(...at(i, j), ...at(i, j + 1), ...at(i + 1, j), ...at(i + 1, j), ...at(i, j + 1), ...at(i + 1, j + 1));
    gl.bindBuffer(gl.ARRAY_BUFFER, b.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    b.n = v.length / 6;
    return b;
  }

  protected number(v: number) { return this.ar ? arabic(v) : String(v); }
  /** Roads, camp corners and the compass. */
  protected plan(out: number[]) {
    const maker = pen(out);
    SECTOR_AT.forEach(([sx, sz], s) => {
      const r = maker(sx, sz, 0, [N.road, -1, -1, -1]);
      for (const a of [-1, 1]) {
        for (const w of [11, 22]) { r.l([-215, .1, a * w], [-11, .1, a * w]); r.l([11, .1, a * w], [215, .1, a * w]); }
        r.l([a * 11, .1, -172], [a * 11, .1, -22]); r.l([a * 11, .1, 22], [a * 11, .1, 172]);
      }
      for (let x = -210; x < 210; x += 9) if (Math.abs(x + 2) > 14) for (const a of [-1, 1]) r.l([x, .1, a * 16.5], [x + 4, .1, a * 16.5]);
      // Corner brackets around every camp.
      const c = maker(0, 0, 0, [N.grid, -1, -1, -1]);
      for (let k = 0; k < 12; k++) {
        const [cx, cz] = campAt(s * 4 + Math.floor(k / 3), k % 3);
        for (const a of [-1, 1]) for (const b of [-1, 1]) c.l([cx + a * 26.4, .1, cz + b * 21], [cx + a * 26.4, .1, cz + b * 26.6], [cx + a * 21, .1, cz + b * 26.6]);
      }
      // Compass: a mark every degree, a number every 30.
      const m = maker(sx, sz, 0, [N.scale, -1, s, -1]);
      const at = (deg: number, rr: number): V3 => { const a = ((deg - QIBLA[s]) * Math.PI) / 180; return [Math.sin(a) * rr, .2, -Math.cos(a) * rr]; };
      for (let k = 0; k < 360; k++) {
        m.l(at(k, RANGE + (k % 10 ? k % 5 ? 3.5 : 5 : 7)), at(k, RANGE + 1));
        if (k % 3 === 0) m.l(at(k, RANGE), at(k + 3, RANGE));
        if (k % 90 < 38) m.l(at(k, RANGE + 24), at(k + 1, RANGE + 24));
        if (k % 30 === 0) {
          const a = ((k - QIBLA[s]) * Math.PI) / 180, co = Math.cos(a), si = Math.sin(a), [ox, , oz] = at(k, RANGE + 14);
          strokes(this.number(k), 7, (x0, y0, x1, y1) => { const p = (u: number, v: number): V3 => [ox + u * co + v * si, .2, oz + u * si - v * co]; m.l(p(x0, y0), p(x1, y1)); });
        }
      }
    });
  }
  /** The marks on the ground around the tents with an issue. */
  protected spots() {
    const { gl } = this;
    const spots = [...this.hot].flatMap((id) => { const [x, z] = tentAt(id); return [x, 0, z]; });
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pings.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(spots), gl.STATIC_DRAW);
    this.pings.n = spots.length / 3;
  }

  setData(hot: readonly number[], ar: boolean) {
    if (ar === this.ar && hot.length === this.hot.size && hot.every((h) => this.hot.has(h))) return;
    this.hot = new Set(hot);
    this.ar = ar;
    this.build();
  }
  /** Starts the radar again on a sector. */
  power(sector: number) { this.sector = sector; this.boot = this.opt.still ? BOOT : 0; this.shake = this.opt.still ? 0 : 1; this.shot = -1; }
  go(mode: Mode, region: number, act: number) {
    if (mode !== this.mode || act !== this.act) this.shake = Math.max(this.shake, this.opt.still ? 0 : .35);
    this.mode = mode;
    this.region = region;
    if (mode !== 'auto') this.act = mode === 'target' ? act : -1;
    this.shot = -1;
    this.idle = 0;
    this.aim();
  }
  steer(x: number, z: number) { this.steerBy = [x, z]; }

  protected aim() {
    const [sx, sz] = SECTOR_AT[this.sector];
    const g = this.goal;
    if (this.mode === 'target' && this.act >= 0) { const [x, z] = tentAt(this.act); Object.assign(g, { x, z, d: 44, pitch: .5, yaw: -.55 }); return; }
    if (this.mode === 'radar') { const c = this.region >= 0 ? regionAt(this.region) : [sx, sz]; Object.assign(g, { x: c[0], z: c[1], d: this.region >= 0 ? 380 : 985, pitch: 1.553, yaw: 0 }); return; }
    if (this.mode === 'street') { const c = this.region >= 0 ? regionAt(this.region) : [sx, sz]; Object.assign(g, { x: c[0], z: sz + (this.region >= 0 ? Math.sign(c[1] - sz) : 1) * 16.5, d: 120, pitch: .085, yaw: -1.55 }); return; }
    const c = this.region >= 0 ? regionAt(this.region) : [sx, sz + 18];
    Object.assign(g, { x: c[0], z: c[1], d: this.region >= 0 ? 235 : 735, pitch: this.region >= 0 ? .7 : .8, yaw: -.32 });
  }
  private listen() {
    const { cv } = this;
    const on = <K extends keyof HTMLElementEventMap>(k: K, f: (e: HTMLElementEventMap[K]) => void) => { cv.addEventListener(k, f, { passive: false }); this.off.push(() => cv.removeEventListener(k, f)); };
    let from: [number, number] | null = null;
    let moved = 0;
    on('pointerdown', (e) => { from = [e.clientX, e.clientY]; moved = 0; cv.setPointerCapture(e.pointerId); });
    on('pointermove', (e) => {
      if (!from) { const h = this.pick(e); if (h !== this.hover) { this.hover = h; cv.style.cursor = h >= 0 ? 'pointer' : 'grab'; this.opt.onHover(h); } return; }
      const dx = e.clientX - from[0], dy = e.clientY - from[1];
      moved += Math.abs(dx) + Math.abs(dy);
      from = [e.clientX, e.clientY];
      if (moved < 5) return;
      this.idle = -4;
      if (e.shiftKey || e.buttons === 2 || this.mode === 'radar') this.move(-dx * this.pose.d * .0011, dy * this.pose.d * .0011);
      else { this.goal.yaw -= dx * .0042; this.goal.pitch = Math.max(.07, Math.min(1.553, this.goal.pitch + dy * .0036)); }
    });
    on('pointerup', (e) => { if (from && moved < 5) { const h = this.pick(e); if (h >= 0) this.opt.onPick(h); } from = null; });
    on('pointercancel', () => { from = null; });
    on('pointerleave', () => { if (!from && this.hover >= 0) { this.hover = -1; this.opt.onHover(-1); } });
    on('contextmenu', (e) => e.preventDefault());
    on('wheel', (e) => { e.preventDefault(); this.goal.d = Math.max(16, Math.min(1100, this.goal.d * Math.exp(e.deltaY * .001))); this.idle = -4; });
    const io = new IntersectionObserver((x) => { this.seen = x[x.length - 1].isIntersecting; });
    io.observe(cv);
    this.off.push(() => io.disconnect());
  }
  private move(right: number, fwd: number) {
    const s = Math.sin(this.goal.yaw), c = Math.cos(this.goal.yaw), [sx, sz] = SECTOR_AT[this.sector];
    this.goal.x = Math.max(sx - 240, Math.min(sx + 240, this.goal.x + right * c - fwd * s));
    this.goal.z = Math.max(sz - 220, Math.min(sz + 220, this.goal.z - right * s - fwd * c));
  }
  private pick(e: MouseEvent) {
    const b = this.cv.getBoundingClientRect();
    const mx = ((e.clientX - b.left) / b.width) * this.w, my = ((e.clientY - b.top) / b.height) * this.h;
    let best = -1, near = 1e9;
    const s = SECTOR_AT[this.sector];
    const reach = Math.max(9, 3000 / this.pose.d);
    for (let i = 0; i < TENT_COUNT; i++) {
      const [x, z] = tentAt(i);
      if (Math.abs(z - s[1]) > REGION_DZ * 2 || Math.abs(x - s[0]) > REGION_DX * 3) continue;
      const p = this.project(x, 1.6, z);
      if (!p) continue;
      const d = Math.hypot(p[0] - mx, p[1] - my);
      if (d < reach && d < near) { near = d; best = i; }
    }
    return best;
  }
  /** Size of the map in layout pixels. */
  get w() { return this.cv.clientWidth || 1; }
  get h() { return this.cv.clientHeight || 1; }
  project(x: number, y: number, z: number): V3 | null {
    const m = this.vp;
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (w < .3) return null;
    return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5) * this.w, (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5) * this.h, w];
  }
  /** Compass bearing of the sweep. */
  get bearing() { return (((this.t / TURN) * 360) % 360 + QIBLA[this.sector]) % 360; }

  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick);
    if (this.pace.skip(now)) return;
    const dt = Math.min(this.pace.scale < 1 ? .15 : .05, (now - (this.last || now)) / 1000);
    this.last = now;
    if (this.seen && !this.paused && !document.hidden) this.frame(dt);
  };
  /** Lets the light of the start run on. */
  protected warm(dt: number) { this.boot = Math.min(BOOT, this.boot + dt); }
  /** Where the camera is: turning around the point it looks at. */
  protected view(): View {
    const { pose } = this, cp = Math.cos(pose.pitch), y = pose.d < 90 ? 2 : 0;
    const eye: V3 = [pose.x + Math.sin(pose.yaw) * cp * pose.d, y + Math.sin(pose.pitch) * pose.d, pose.z + Math.cos(pose.yaw) * cp * pose.d];
    return { eye, look: [pose.x, y, pose.z], fov: .62, roll: 0, near: Math.max(1, pose.d * .02) };
  }
  /** Angle of the sweep. */
  protected get turn() { return ((this.t / TURN) * Math.PI * 2) % (Math.PI * 2); }
  frame(dt: number) {
    const { pose, goal, opt } = this;
    if (!opt.still) this.t += dt;
    this.warm(dt);
    this.shake = Math.max(0, this.shake - dt * 1.9);
    this.idle += dt;
    if (this.mode === 'auto') this.film(dt);
    if (this.idle > 0 && !opt.still && this.mode !== 'radar') goal.yaw += dt * (this.act >= 0 ? .11 : this.mode === 'street' ? 0 : .022);
    if (this.steerBy[0] || this.steerBy[1]) this.move(this.steerBy[0] * pose.d * .55 * dt, this.steerBy[1] * pose.d * .55 * dt);
    const k = opt.still ? 1 : 1 - Math.exp(-dt * (this.boot < BOOT ? 1.5 : 2.1));
    const turn = Math.atan2(Math.sin(goal.yaw - pose.yaw), Math.cos(goal.yaw - pose.yaw));
    pose.yaw += turn * k;
    pose.x += (goal.x - pose.x) * k; pose.z += (goal.z - pose.z) * k; pose.pitch += (goal.pitch - pose.pitch) * k;
    pose.d *= (goal.d / pose.d) ** (k * .9);
    const { eye, look, fov, roll, near } = this.view();

    const b = this.cv.getBoundingClientRect();
    const r = Math.min(window.devicePixelRatio || 1, 2400 / Math.max(1, b.width)) * this.pace.scale;
    const w = Math.max(2, Math.round(b.width * r)), h = Math.max(2, Math.round(b.height * r));
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    const fx = look[0] - eye[0], fz = look[2] - eye[2], fl = Math.hypot(fx, fz) || 1;
    this.vp = mul(perspective(fov, w / h, near, 3200), lookAt(eye, look, [(-fz / fl) * Math.sin(roll), Math.cos(roll), (fx / fl) * Math.sin(roll)]));
    this.draw(eye, w, h);
    opt.onFrame(this);
  }
  /** Selects a program and gives it what every program of the map needs. `reach` is how far the light of the start has come. */
  protected use(p: Prog, reach: number) {
    const { gl } = this, [cx, cz] = SECTOR_AT[this.sector];
    gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('VP'), false, this.vp);
    gl.uniform2f(p.u('C'), cx, cz); gl.uniform1f(p.u('S'), this.turn); gl.uniform1f(p.u('boot'), reach); gl.uniform1f(p.u('still'), this.opt.still ? 1 : 0);
    return p;
  }
  /** Adds the light that lies over the surfaces: the marks of the issues, then all lines. */
  protected overlay(use: (p: Prog) => Prog, line: Prog, w: number, h: number) {
    const { gl } = this;
    gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform1f(use(this.ping).u('size'), Math.max(9, Math.min(20, this.pose.d * .035))); gl.bindVertexArray(this.pings.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.pings.n);
    const p = use(line);
    gl.uniform2f(p.u('px'), w / 2, h / 2);
    gl.uniform1f(p.u('act'), this.act); gl.uniform1f(p.u('reg'), this.region); gl.uniform1f(p.u('grp'), this.group); gl.uniform1f(p.u('hov'), this.hover); gl.uniform1f(p.u('T'), this.t); gl.uniform1f(p.u('sec'), this.sector);
    this.lines.draw();
  }
  destroy() { cancelAnimationFrame(this.raf); this.off.forEach((f) => f()); this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
export const regionOf = (tent: number) => Math.floor(tent / TENTS_PER_REGION);
