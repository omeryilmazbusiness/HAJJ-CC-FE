/** The radar map: Arafat and Mina as light on a dark display. Every tent is drawn with lines and answers to the sweep. */
import { REGION_DX, REGION_DZ, SECTOR_AT, SHARED, TENT_COUNT, TENTS_PER_REGION, campAt, locate, regionAt, tentAt } from '../camp/camps';
import { SHARED_TYPES } from '../camp/areas';
import { groupOf } from '../camp/sharedInfo';
import { Glow, Pace, LINE_FN, LINE_FS, LINE_IN, Lines, arabic, lookAt, mul, perspective, program, strokes, type Mat, type Prog, type V3 } from './gl';

export type Mode = 'auto' | 'overview' | 'radar' | 'street' | 'target';
/** Reach of the radar in metres, and the compass bearing of the top of the map: the qibla, worked out from the coordinates of both places. */
export const RANGE = 270;
export const QIBLA = [295, 278] as const;
/** Seconds for one turn of the sweep. */
const TURN = 7;
const BOOT = 3.4;

const N = { grid: 0, road: 1, area: 2, tent: 3, digit: 4, hot: 5, beam: 6, lane: 7, scale: 8 };
const W = 2.1, L = 3.3, EAVE = 1.75, TOP = 3.35;

const SWEEP = `uniform vec2 C;uniform float S,boot,still;
float sweep(vec2 p){vec2 d=p-C;float t=mod(S-atan(d.x,-d.y),6.28318);return mix(exp(-t*1.25),.34,still)*(1.-smoothstep(262.,274.,length(d)));}
float wave(vec2 p){float r=length(p-C);return (1.-smoothstep(boot-16.,boot,r));}
float front(vec2 p){float r=length(p-C);return exp(-abs(r-boot)*.07)*step(boot,900.);}
`;

export interface Pose { x: number; z: number; d: number; yaw: number; pitch: number }
interface Options { onFrame: (f: RadarField) => void; onPick: (tent: number) => void; onHover: (tent: number) => void; onShot: (tent: number) => void; still: boolean }

const hash = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x: number, z: number) => {
  const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
};
/** Height of the land: level under the camps, hills around them. Sample terrain, not a survey. */
const land = (x: number, z: number) => {
  const away = Math.min(...SECTOR_AT.map(([cx, cz]) => Math.hypot(Math.max(0, Math.abs(x - cx) - 232), Math.max(0, Math.abs(z - cz) - 182))));
  const k = Math.min(1, away / 210);
  const n = noise(x / 150 + 7, z / 150) * .6 + noise(x / 62, z / 62 + 3) * .28 + noise(x / 26, z / 26) * .12;
  return k * k * (3 - 2 * k) * (22 + n * n * 215) - .12;
};

export class RadarField {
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
  private gl: WebGL2RenderingContext;
  private glow: Glow;
  private line: Prog;
  private face: Prog;
  private earth: Prog;
  private ping: Prog;
  private lines: Lines;
  private faces: { vao: WebGLVertexArrayObject; buf: WebGLBuffer; n: number };
  private ground: { vao: WebGLVertexArrayObject; n: number };
  private pings: { vao: WebGLVertexArrayObject; buf: WebGLBuffer; n: number };
  private pose: Pose = { x: 0, z: 0, d: 900, yaw: -.6, pitch: 1.1 };
  private goal: Pose = { x: 0, z: 0, d: 560, yaw: -.35, pitch: .74 };
  /** Seconds since the radar was switched on, up to BOOT. */
  boot = 0;
  private shake = 0;
  private hot = new Set<number>();
  private ar = false;
  private shot = -1;
  private shotAt = 0;
  private idle = 0;
  private steerBy: [number, number] = [0, 0];
  private vp: Mat = new Float32Array(16);
  private raf = 0;
  private pace = new Pace();
  private last = 0;
  private off: (() => void)[] = [];
  private seen = true;

  constructor(private cv: HTMLCanvasElement, private opt: Options) {
    const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    this.gl = gl;
    this.glow = new Glow(gl);
    this.line = program(gl, `${LINE_IN}${SWEEP}uniform float act,reg,grp,hov,T,sec;out vec4 vc;${LINE_FN}
void main(){vec3 p=a,q=b;vec2 c=(p.xz+q.xz)*.5;float k=m.x,id=m.y;float w=wave(c),g=sweep(c);
  if(k>1.5&&k<6.5){float up=smoothstep(0.,1.,(boot-length(c-C))/70.);p.y*=up;q.y*=up;}
  float dist=(VP*vec4(c.x,1.5,c.y,1.)).w;float far=clamp(190./dist,.32,1.);
  vec3 ice=mix(vec3(.2,.72,1.),vec3(.5,.9,1.),smoothstep(420.,60.,dist)),blue=vec3(.12,.52,.86),red=vec3(1.,.13,.2),col=ice;float al=1.,wd=1.35;
  if(k<.5){col=blue;al=.34+.5*g;wd=1.1;}
  else if(k<1.5){col=blue;al=.42+.7*g;}
  else if(k<2.5){col=mix(blue,ice,.3);al=(.36+.95*g)*mix(far,1.,.35);if(grp>-.5){if(abs(m.w-grp)<.5){col=vec3(.55,1.,.93);al=1.5;wd=1.8;}else al*=.45;}}
  else if(k<3.5){al=(.34+.22*smoothstep(140.,50.,dist)+1.45*g)*far;}
  else if(k<4.5){col=vec3(.82,.97,1.);al=(1.05+.9*g)*(1.-smoothstep(90.,190.,dist));wd=1.7;}
  else if(k<5.5){col=red;al=1.15+.9*g+.25*sin(T*4.);wd=1.9;}
  else if(k<6.5){col=red;float y=(gl_VertexID&1)==0?a.y:b.y;al=.95*(1.-y/34.);wd=1.5;}
  else if(k<7.5){col=vec3(.62,.5,1.);al=abs(m.w-grp)<.5?1.3:0.;}
  else {col=vec3(.3,.78,1.);al=abs(m.z-sec)<.5?.62+.6*g:0.;wd=1.3;}
  if(k>1.5&&k<4.5){if(reg>-.5&&abs(m.z-reg)>.5)al*=.32;if(k>2.5&&act>-.5&&abs(id-act)>.5)al*=.7;}
  if(k>2.5&&k<4.5&&abs(id-hov)<.5){col=vec3(.9,1.,1.);al=2.;wd=2.;}
  if(k<7.5&&length(c-C)>300.)al*=.42;
  al=al*w+front(c)*1.4*step(1.5,k)*w;vc=vec4(col,al);line(p,q,wd);}`, LINE_FS);
    this.face = program(gl, `layout(location=0) in vec3 p;layout(location=1) in vec2 m;uniform mat4 VP;${SWEEP}out vec3 c;void main(){vec3 q=p;float r=length(p.xz-C);q.y*=smoothstep(0.,1.,(boot-r)/70.);
  float g=sweep(p.xz)*wave(p.xz);c=vec3(.006,.017,.03)+vec3(.012,.06,.095)*g*(.4+p.y*.3);if(m.x>.5)c=vec3(.15,.009,.018)+vec3(.12,.0,.012)*g;gl_Position=VP*vec4(q,1.);}`, 'in vec3 c;out vec4 o;void main(){o=vec4(c,1.);}');
    this.earth = program(gl, 'layout(location=0) in vec3 p;uniform mat4 VP;out vec3 w;void main(){w=p;gl_Position=VP*vec4(p,1.);}', `in vec3 w;out vec4 o;${SWEEP}
float ln(float v,float t){float f=fwidth(v);float d=abs(fract(v-.5)-.5);return (1.-smoothstep(0.,1.,d/max(f,1e-5)-t))*clamp(1.4-f*2.2,0.,1.);}
void main(){vec2 d=w.xz-C;float r=length(d),g=sweep(w.xz),on=wave(w.xz);
  vec3 c=vec3(.003,.0075,.014);float inr=1.-smoothstep(RANGE_,RANGE_+3.,r);
  float grid=max(ln(d.x/10.,.0),ln(d.y/10.,.0));c+=vec3(.03,.14,.2)*grid*(.09+.5*g)*inr;
  float hills=smoothstep(.3,3.,w.y);
  c+=vec3(.05,.42,.62)*ln(w.y/5.,.0)*hills*(.2+.3*exp(-abs(r-330.)*.006))*on;
  c+=vec3(.07,.6,.85)*ln(w.y/25.,.25)*hills*.36*on;
  c+=vec3(.03,.34,.5)*ln(r/50.,.1)*(.55+g)*inr*on;
  c+=vec3(.015,.115,.17)*g*inr*on;
  float t=mod(S-atan(d.x,-d.y),6.28318);c+=vec3(.25,.85,1.)*exp(-t*r*.45)*inr*on*(1.-still)*.7*smoothstep(3.,30.,r);
  c+=vec3(.2,.8,1.)*front(w.xz)*.35;
  o=vec4(c,1.);}`.replaceAll('RANGE_', `${RANGE}.`));
    this.ping = program(gl, `layout(location=0) in vec3 p;uniform mat4 VP;uniform float size;${SWEEP}out vec2 q;out float age;void main(){vec2 k=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;q=k;vec2 d=p.xz-C;age=mod(S-atan(d.x,-d.y),6.28318)/6.28318*step(length(d),boot);if(still>.5)age=.12;gl_Position=VP*vec4(p.x+k.x*size,.15,p.z+k.y*size,1.);}`,
      'in vec2 q;in float age;out vec4 o;void main(){float r=length(q),a=0.;for(int i=0;i<2;i++){float t=age*2.6-float(i)*.28;if(t>0.&&t<1.)a+=(1.-smoothstep(.0,.03,abs(r-t)))*(1.-t);}a+=exp(-r*7.)*.3;o=vec4(vec3(1.,.13,.2)*a*.9,1.);}');
    this.lines = new Lines(gl);
    const buffer = (sizes: number[], each: number) => {
      const vao = gl.createVertexArray()!;
      const buf = gl.createBuffer()!;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      let at = 0;
      const stride = sizes.reduce((a, b) => a + b, 0) * 4;
      sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, at); gl.vertexAttribDivisor(i, each); at += n * 4; });
      gl.bindVertexArray(null);
      return { vao, buf, n: 0 };
    };
    this.faces = buffer([3, 2], 0);
    this.pings = buffer([3], 1);
    this.ground = this.terrain(buffer([3], 0));
    this.build();
    this.listen();
    if (opt.still) { this.boot = BOOT; this.t = 1; }
    this.raf = requestAnimationFrame(this.tick);
  }

  private terrain(b: { vao: WebGLVertexArrayObject; buf: WebGLBuffer; n: number }) {
    const { gl } = this;
    const S = 9, X0 = -720, Z0 = -980, NX = 165, NZ = 180;
    const v: number[] = [];
    const h: number[][] = [];
    for (let j = 0; j <= NZ; j++) { h.push([]); for (let i = 0; i <= NX; i++) h[j].push(land(X0 + i * S, Z0 + j * S)); }
    const at = (i: number, j: number) => [X0 + i * S, h[j][i], Z0 + j * S];
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) v.push(...at(i, j), ...at(i, j + 1), ...at(i + 1, j), ...at(i + 1, j), ...at(i, j + 1), ...at(i + 1, j + 1));
    gl.bindBuffer(gl.ARRAY_BUFFER, b.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    return { vao: b.vao, n: v.length / 3 };
  }

  private build() {
    const { gl } = this;
    const out: number[] = [];
    const tri: number[] = [];
    const num = (v: number) => (this.ar ? arabic(v) : String(v));
    const maker = (x: number, z: number, deg: number, m: readonly [number, number, number, number]) => {
      const c = Math.round(Math.cos((deg * Math.PI) / 180)), s = Math.round(Math.sin((deg * Math.PI) / 180));
      const at = (p: readonly number[]): V3 => [x + p[0] * c + p[2] * s, p[1], z - p[0] * s + p[2] * c];
      return {
        l: (...p: number[][]) => { for (let i = 0; i + 1 < p.length; i++) out.push(...at(p[i]), ...at(p[i + 1]), ...m); },
        f: (hot: number, ...p: number[][]) => { for (let i = 1; i + 1 < p.length; i++) for (const q of [p[0], p[i], p[i + 1]]) tri.push(...at(q), hot, 0); },
      };
    };

    for (let id = 0; id < TENT_COUNT; id++) {
      const [x, z] = tentAt(id);
      const hot = this.hot.has(id) ? 1 : 0;
      const { region, number } = locate(id);
      const { l, f } = maker(x, z, 0, [hot ? N.hot : N.tent, id, region, -1]);
      const g = .08;
      l([-W, g, L], [-W, g, -L], [W, g, -L], [W, g, L], [-W, g, L]);
      for (const e of [L, 0, -L]) l([-W, g, e], [-W, EAVE, e], [0, TOP, e], [W, EAVE, e], [W, g, e]);
      l([-W, EAVE, L], [-W, EAVE, -L]); l([W, EAVE, L], [W, EAVE, -L]); l([0, TOP, L], [0, TOP, -L]);
      // The flap at the front hangs open like a field tent, and ropes hold the four corners.
      l([-.7, g, L], [0, 2.3, L], [.7, g, L]);
      for (const a of [-1, 1]) for (const b of [-1, 1]) l([a * W, EAVE, b * L], [a * (W + .62), g, b * (L + .3)]);
      for (const e of [L, -L]) f(hot, [-W, 0, e], [-W, EAVE, e], [0, TOP, e], [W, EAVE, e], [W, 0, e]);
      for (const a of [-1, 1]) { f(hot, [a * W, 0, L], [a * W, EAVE, L], [a * W, EAVE, -L], [a * W, 0, -L]); f(hot, [a * W, EAVE, L], [0, TOP, L], [0, TOP, -L], [a * W, EAVE, -L]); }
      const d = maker(x, z, 0, [hot ? N.hot : N.digit, id, region, -1]);
      for (const a of [-1, 1]) {
        const k = (TOP - EAVE) / W;
        strokes(num(number), 1.25, (x0, y0, x1, y1) => {
          const p = (u: number, v: number) => { const X = a * W * .52 + u * .62; return [X, TOP - Math.abs(X) * k + .06, 1.4 - v * 1.35]; };
          d.l(p(x0, y0), p(x1, y1));
        });
      }
      if (hot) maker(x, z, 0, [N.beam, id, region, -1]).l([0, TOP, 0], [0, 12, 0], [0, 22, 0], [0, 34, 0]);
    }

    SHARED.forEach((t, i) => {
      const o = SHARED_TYPES[t.type].o as { W: number; L: number; eave: number; rise: number; kind?: string; painted?: number; nx?: number; nz?: number };
      const w = o.W / 2, d = o.L / 2, e = o.eave, h = e + o.rise, g = .08;
      const { l, f } = maker(t.x, t.z, t.deg, [o.painted ? N.lane : N.area, 5000 + i, t.region, groupOf(t.type)]);
      const rect = (y: number) => l([-w, y, d], [-w, y, -d], [w, y, -d], [w, y, d], [-w, y, d]);
      rect(g);
      if (o.painted) { for (let z = -d; z < d; z += 4) l([-w, g, z], [w, g, z + 4]); return; }
      if (o.kind === 'yard') { l([-w, g, -d], [w, g, d]); l([-w, g, d], [w, g, -d]); return; }
      rect(e);
      for (const a of [-1, 1]) for (const b of [-1, 1]) l([a * w, g, b * d], [a * w, e, b * d]);
      const walls = () => { for (const a of [-1, 1]) { f(0, [a * w, 0, d], [a * w, e, d], [a * w, e, -d], [a * w, 0, -d]); f(0, [-w, 0, a * d], [-w, e, a * d], [w, e, a * d], [w, 0, a * d]); } };
      walls();
      if (o.kind === 'peaks') {
        const nx = o.nx ?? 2, nz = o.nz ?? 2, a = w / nx, b = d / nz;
        for (let i2 = 0; i2 < nx; i2++) for (let j = 0; j < nz; j++) {
          const cx = -w + a * (2 * i2 + 1), cz = -d + b * (2 * j + 1);
          const q = [[cx - a, e, cz - b], [cx + a, e, cz - b], [cx + a, e, cz + b], [cx - a, e, cz + b]];
          const tip = [cx, h, cz];
          // Tensioned cloth sags between the mast and the edge.
          q.forEach((c, k) => { const mid = [(c[0] * .5 + cx * .5), e + (h - e) * .3, (c[2] * .5 + cz * .5)]; l(c, mid, tip); f(0, c, q[(k + 1) % 4], mid); f(0, mid, q[(k + 1) % 4], tip); });
          l(q[0], q[1], q[2], q[3], q[0]);
        }
      } else if (o.kind === 'flat') f(0, [-w, e, d], [-w, e, -d], [w, e, -d], [w, e, d]);
      else {
        const arc = o.kind === 'gable' ? [[-w, e], [0, h], [w, e]] : [0, 1, 2, 3, 4, 5, 6].map((k) => [-w * Math.cos((k * Math.PI) / 6), e + (h - e) * Math.sin((k * Math.PI) / 6)]);
        for (const z of [-d, -d / 3, d / 3, d]) l(...arc.map(([x, y]) => [x, y, z]));
        l([0, h, -d], [0, h, d]);
        arc.slice(1).forEach(([x, y], k) => f(0, [arc[k][0], arc[k][1], d], [x, y, d], [x, y, -d], [arc[k][0], arc[k][1], -d]));
      }
    });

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
          strokes(num(k), 7, (x0, y0, x1, y1) => { const p = (u: number, v: number): V3 => [ox + u * co + v * si, .2, oz + u * si - v * co]; m.l(p(x0, y0), p(x1, y1)); });
        }
      }
    });

    this.lines.set(out);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.faces.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(tri), gl.STATIC_DRAW);
    this.faces.n = tri.length / 5;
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

  private aim() {
    const [sx, sz] = SECTOR_AT[this.sector];
    const g = this.goal;
    if (this.mode === 'target' && this.act >= 0) { const [x, z] = tentAt(this.act); Object.assign(g, { x, z, d: 44, pitch: .5, yaw: -.55 }); return; }
    if (this.mode === 'radar') { const c = this.region >= 0 ? regionAt(this.region) : [sx, sz]; Object.assign(g, { x: c[0], z: c[1], d: this.region >= 0 ? 380 : 985, pitch: 1.553, yaw: 0 }); return; }
    if (this.mode === 'street') { const c = this.region >= 0 ? regionAt(this.region) : [sx, sz]; Object.assign(g, { x: c[0], z: sz + (this.region >= 0 ? Math.sign(c[1] - sz) : 1) * 16.5, d: 120, pitch: .085, yaw: -1.55 }); return; }
    const c = this.region >= 0 ? regionAt(this.region) : [sx, sz + 18];
    Object.assign(g, { x: c[0], z: c[1], d: this.region >= 0 ? 235 : 735, pitch: this.region >= 0 ? .7 : .8, yaw: -.32 });
  }
  /** Auto: the whole sector, then tent by tent through the open issues, with a flight along the main road in between. */
  private film() {
    const [sx, sz] = SECTOR_AT[this.sector];
    const n = Math.max(1, this.tour.length);
    const cycle = 2 + Math.floor(n * 1.5);
    const len = [9, 7][this.shot % cycle === 0 ? 0 : 1];
    if (this.shot < 0 || this.t - this.shotAt > len) {
      this.shot = (this.shot + 1) % (cycle * 100);
      this.shotAt = this.t;
      const k = this.shot % cycle;
      const g = this.goal;
      this.act = -1;
      if (k === 0 || !this.tour.length) { this.aim(); g.yaw = -.5; }
      else if (k % 3 === 0) Object.assign(g, { x: sx - 90, z: sz + 16.5, d: 92, pitch: .13, yaw: -1.5 });
      else {
        const i = k - 1 - Math.floor(k / 3);
        this.act = this.tour[i % n];
        const [x, z] = tentAt(this.act);
        Object.assign(g, { x, z, d: 42, pitch: .44, yaw: i % 2 ? .7 : -.75 });
        this.shake = .3;
      }
      this.opt.onShot(this.act);
    }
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
  frame(dt: number) {
    const { gl, pose, goal, opt } = this;
    if (!opt.still) this.t += dt;
    this.boot = Math.min(BOOT, this.boot + dt);
    this.shake = Math.max(0, this.shake - dt * 1.9);
    this.idle += dt;
    if (this.mode === 'auto' && this.boot > .5) this.film();
    if (this.idle > 0 && !opt.still && this.mode !== 'radar') goal.yaw += dt * (this.act >= 0 ? .11 : this.mode === 'street' ? 0 : .022);
    if (this.mode === 'auto' && this.act < 0 && goal.d < 100) goal.x += dt * 22;
    if (this.steerBy[0] || this.steerBy[1]) this.move(this.steerBy[0] * pose.d * .55 * dt, this.steerBy[1] * pose.d * .55 * dt);
    const k = opt.still ? 1 : 1 - Math.exp(-dt * (this.boot < BOOT ? 1.5 : 2.1));
    const turn = Math.atan2(Math.sin(goal.yaw - pose.yaw), Math.cos(goal.yaw - pose.yaw));
    pose.yaw += turn * k;
    pose.x += (goal.x - pose.x) * k; pose.z += (goal.z - pose.z) * k; pose.pitch += (goal.pitch - pose.pitch) * k;
    pose.d *= (goal.d / pose.d) ** (k * .9);

    const b = this.cv.getBoundingClientRect();
    const r = Math.min(window.devicePixelRatio || 1, 2400 / Math.max(1, b.width)) * this.pace.scale;
    const w = Math.max(2, Math.round(b.width * r)), h = Math.max(2, Math.round(b.height * r));
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    const cp = Math.cos(pose.pitch), y = pose.d < 90 ? 2 : 0;
    const eye: V3 = [pose.x + Math.sin(pose.yaw) * cp * pose.d, y + Math.sin(pose.pitch) * pose.d, pose.z + Math.cos(pose.yaw) * cp * pose.d];
    this.vp = mul(perspective(.62, w / h, Math.max(1, pose.d * .02), 3200), lookAt(eye, [pose.x, y, pose.z]));

    const S = ((this.t / TURN) * Math.PI * 2) % (Math.PI * 2);
    const [cx, cz] = SECTOR_AT[this.sector];
    const e = this.boot / BOOT;
    const reach = this.boot >= BOOT ? 5000 : 8 + e * e * 640;
    const use = (p: Prog) => {
      gl.useProgram(p.p);
      gl.uniformMatrix4fv(p.u('VP'), false, this.vp);
      gl.uniform2f(p.u('C'), cx, cz); gl.uniform1f(p.u('S'), S); gl.uniform1f(p.u('boot'), reach); gl.uniform1f(p.u('still'), opt.still ? 1 : 0);
      return p;
    };
    this.glow.begin(w, h);
    gl.clearColor(.002, .004, .008, 1);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1);
    use(this.earth); gl.bindVertexArray(this.ground.vao); gl.drawArrays(gl.TRIANGLES, 0, this.ground.n);
    use(this.face); gl.bindVertexArray(this.faces.vao); gl.drawArrays(gl.TRIANGLES, 0, this.faces.n);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform1f(use(this.ping).u('size'), Math.max(9, Math.min(20, pose.d * .035))); gl.bindVertexArray(this.pings.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.pings.n);
    const p = use(this.line);
    gl.uniform2f(p.u('px'), w / 2, h / 2);
    gl.uniform1f(p.u('act'), this.act); gl.uniform1f(p.u('reg'), this.region); gl.uniform1f(p.u('grp'), this.group); gl.uniform1f(p.u('hov'), this.hover); gl.uniform1f(p.u('T'), this.t); gl.uniform1f(p.u('sec'), this.sector);
    this.lines.draw();
    this.glow.end(this.t, this.shake);
    opt.onFrame(this);
  }
  destroy() { cancelAnimationFrame(this.raf); this.off.forEach((f) => f()); this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
export const regionOf = (tent: number) => Math.floor(tent / TENTS_PER_REGION);
