/** The detailed radar map: the same light and data on solid models, filmed by a drone. */
import { SHARED, TENT_COUNT, locate, tentAt } from '../../camp/camps';
import { SHARED_TYPES } from '../../camp/areas';
import { groupOf } from '../../camp/sharedInfo';
import { LINE_FN, LINE_FS, LINE_IN, program, strokes, type Prog, type V3 } from '../gl';
import { BOOT, N, RANGE, RadarMap, land, pen, type MapOptions, type Mode, type View } from '../map';
import { shots, type DroneView, type Shot } from './drone';
import { Models } from './models';
import { MAP } from './solid';

const { W, L, E: EAVE, H: TOP } = MAP;
/** Seconds between two light waves while the drone is not flying, and how long one runs. */
const EVERY = 45, RUN = 5;

const SWEEP = `uniform vec2 C;uniform float S,boot,still,rest,pulse;
float sweep(vec2 p){vec2 d=p-C;float t=mod(S-atan(d.x,-d.y),6.28318);return mix(exp(-t*1.25),.34,still)*(1.-smoothstep(262.,274.,length(d)));}
float wave(vec2 p){float r=length(p-C);return (1.-smoothstep(boot-16.,boot,r));}
float ridge(float r,float at){float d=r-at;return d>0.?exp(-d*.16):exp(d*.026)*.75+exp(d*.2)*.25;}
float front(vec2 p){float r=length(p-C);return ridge(r,boot)*(1.-smoothstep(340.,640.,boot))+.55*ridge(r,pulse)*(1.-smoothstep(300.,560.,pulse));}
`;

export class DetailedField extends RadarMap {
  private line: Prog;
  private wall: Prog;
  private earth: Prog;
  private models: Models;
  private none: WebGLVertexArrayObject;
  /** The drone's loop: how often it has run, its shots, and the view of this moment while it is flying. */
  private round = 0;
  private reel: Shot[] = [];
  private cam: DroneView | null = null;
  /** Light of the camp while a later wave has not reached it yet. */
  private rest = 0;
  /** Brightness of the whole picture, down for a moment between two shots. */
  private lamp = 1;
  /** Seconds since the drone last flew. */
  private calm = 0;

  constructor(cv: HTMLCanvasElement, opt: MapOptions) {
    super(cv, opt, SWEEP, true);
    const { gl } = this;
    this.line = program(gl, `${LINE_IN}${SWEEP}uniform float act,reg,grp,hov,T,sec;out vec4 vc;${LINE_FN}
void main(){vec3 p=a,q=b;vec2 c=(p.xz+q.xz)*.5;float k=m.x,id=m.y;float w=max(wave(c),rest*.55),g=sweep(c);
  if(k>1.5&&k<6.5){float up=max(smoothstep(0.,1.,(boot-length(c-C))/70.),rest);p.y*=up;q.y*=up;}
  float dist=(VP*vec4(c.x,1.5,c.y,1.)).w;float far=clamp(190./dist,.32,1.);
  vec3 ice=mix(vec3(.2,.72,1.),vec3(.5,.9,1.),smoothstep(420.,60.,dist)),blue=vec3(.12,.52,.86),red=vec3(1.,.13,.2),col=ice;float al=1.,wd=1.35;
  if(k<.5){col=blue;al=.34+.5*g;wd=1.1;}
  else if(k<1.5){col=blue;al=.42+.7*g;}
  else if(k<2.5){col=mix(blue,ice,.3);al=(.24+.7*g)*mix(far,1.,.35);if(grp>-.5){if(abs(m.w-grp)<.5){col=vec3(.55,1.,.93);al=1.1;wd=1.6;}else al*=.45;}}
  else if(k<3.5){al=(.30+1.1*g)*far*smoothstep(14.,70.,dist)*(m.w<-1.5?.5:1.);}
  else if(k<4.5){col=m.w<-2.5?vec3(1.,.72,.74):vec3(.82,.97,1.);al=(.85+.7*g)*(1.-smoothstep(90.,190.,dist));wd=1.6;}
  else if(k<5.5){col=red;al=.95+.8*g+.25*sin(T*4.);wd=1.7;}
  else if(k<6.5){col=red;float y=(gl_VertexID&1)==0?a.y:b.y;al=.95*(1.-y/34.);wd=1.5;}
  else if(k<7.5){col=vec3(.62,.5,1.);al=abs(m.w-grp)<.5?1.3:0.;}
  else {col=vec3(.3,.78,1.);al=abs(m.z-sec)<.5?.62+.6*g:0.;wd=1.3;}
  if(k>1.5&&k<4.5){if(reg>-.5&&abs(m.z-reg)>.5)al*=.32;if(k>2.5&&act>-.5&&abs(id-act)>.5)al*=.7;}
  if(k>2.5&&k<4.5&&abs(id-hov)<.5){col=vec3(.9,1.,1.);al=2.;wd=2.;}
  if(k<7.5&&length(c-C)>300.)al*=.42;
  al=al*w+front(c)*1.4*step(1.5,k)*w;vc=vec4(col,al);line(p,q,wd);}`, LINE_FS);
    // The wave seen as a standing curtain of light.
    this.wall = program(gl, `uniform mat4 VP;uniform float at,power;uniform vec2 C;out float h;out float a;void main(){float t=float(gl_VertexID>>1)/160.*6.28319;h=float(gl_VertexID&1);a=t;gl_Position=VP*vec4(C.x+sin(t)*at,h*(9.+power*17.),C.y+cos(t)*at,1.);}`,
      'in float h;in float a;out vec4 o;uniform float power;void main(){float k=pow(1.-h,2.4)*(.55+.45*step(.35,fract(a*57.29578)))+.7*exp(-h*22.);o=vec4(vec3(.22,.78,1.)*k*power*.55,1.);}');
    this.none = gl.createVertexArray()!;
    this.models = new Models(gl, SWEEP);
    this.earth = program(gl, 'layout(location=0) in vec3 p;layout(location=1) in vec3 n;uniform mat4 VP;out vec3 w,N0;void main(){w=p;N0=n;gl_Position=VP*vec4(p,1.);}', `in vec3 w,N0;out vec4 o;uniform vec3 eye;${SWEEP}
float ln(float v,float t){float f=fwidth(v);float d=abs(fract(v-.5)-.5);return (1.-smoothstep(0.,1.,d/max(f,1e-5)-t))*clamp(1.4-f*2.2,0.,1.);}
void main(){vec2 d=w.xz-C;float r=length(d),g=sweep(w.xz),on=max(wave(w.xz),rest*.5);
  vec3 c=vec3(.003,.0075,.014);float inr=1.-smoothstep(RANGE_,RANGE_+3.,r);
  float grid=max(ln(d.x/10.,.0),ln(d.y/10.,.0));c+=vec3(.03,.14,.2)*grid*(.09+.5*g)*inr;
  float hills=smoothstep(.3,3.,w.y);vec3 N=normalize(N0);
  float sun=max(dot(N,normalize(vec3(-.62,.5,.6))),0.),fog=exp(-max(length(w-eye)-260.,0.)*.0019);
  c+=vec3(.010,.052,.078)*(sun*sun*1.5+.1)*hills*max(on,rest*.4)*(.35+.65*fog);
  c+=vec3(.05,.42,.62)*ln(w.y/5.,.0)*hills*(.2+.3*exp(-abs(r-330.)*.006))*on;
  c+=vec3(.05,.42,.62)*(ln(w.y,.0)*.2+grid*.16)*hills*exp(-length(w-eye)*.005)*on;
  c+=vec3(.07,.6,.85)*ln(w.y/25.,.25)*hills*.36*on;
  c+=vec3(.03,.34,.5)*ln(r/50.,.1)*(.55+g)*inr*on;
  c+=vec3(.015,.115,.17)*g*inr*on;
  float t=mod(S-atan(d.x,-d.y),6.28318);c+=vec3(.25,.85,1.)*exp(-t*r*.45)*inr*on*(1.-still)*.7*smoothstep(3.,30.,r);
  c+=vec3(.16,.7,1.)*front(w.xz)*(.22+.6*grid+.5*hills*ln(w.y/5.,.0));
  o=vec4(c,1.);}`.replaceAll('RANGE_', `${RANGE}.`));
    this.start();
  }

  protected build() {
    const out: number[] = [];
    const maker = pen(out);

    for (let id = 0; id < TENT_COUNT; id++) {
      const [x, z] = tentAt(id);
      const hot = this.hot.has(id) ? 1 : 0;
      const { region, number } = locate(id);
      const { l } = maker(x, z, 0, [hot ? N.hot : N.tent, id, region, -1]);
      const rope = maker(x, z, 0, [hot ? N.hot : N.tent, id, region, -2]);
      const g = .08;
      // Only the lines that carry the shape; the surfaces are a solid model.
      l([-W, g, L], [-W, g, -L], [W, g, -L], [W, g, L]);
      for (const e of [L, -L]) l([-W, EAVE, e], [0, TOP, e], [W, EAVE, e]);
      l([-W, EAVE, L], [-W, EAVE, -L]); l([W, EAVE, L], [W, EAVE, -L]); l([0, TOP, L], [0, TOP, -L]);
      for (const a of [-1, 1]) for (const b of [-1, 1]) rope.l([a * W, EAVE, b * L], [a * (W + .62), g, b * (L + .3)]);
      const d = maker(x, z, 0, [N.digit, id, region, hot ? -3 : -1]);
      for (const a of [-1, 1]) {
        const k = (TOP - EAVE) / W;
        strokes(this.number(number), 1.25, (x0, y0, x1, y1) => {
          const p = (u: number, v: number) => { const X = a * W * .52 + u * .62; return [X, TOP - Math.abs(X) * k + .1, 1.4 - v * 1.35]; };
          d.l(p(x0, y0), p(x1, y1));
        });
      }
      if (hot) maker(x, z, 0, [N.beam, id, region, -1]).l([0, TOP, 0], [0, 12, 0], [0, 22, 0], [0, 34, 0]);
    }

    SHARED.forEach((t, i) => {
      const o = SHARED_TYPES[t.type].o as { W: number; L: number; eave: number; kind?: string; painted?: number };
      const w = o.W / 2, d = o.L / 2, e = o.eave + .13, g = .08;
      const { l } = maker(t.x, t.z, t.deg, [o.painted ? N.lane : N.area, 5000 + i, t.region, groupOf(t.type)]);
      const rect = (y: number) => l([-w, y, d], [-w, y, -d], [w, y, -d], [w, y, d], [-w, y, d]);
      rect(g);
      if (o.painted) { for (let z = -d; z < d; z += 4) l([-w, g, z], [w, g, z + 4]); return; }
      if (o.kind !== 'yard') rect(e);
    });

    this.plan(out);
    this.lines.set(out);
    this.models.hot(this.hot);
    this.spots();
  }

  power(sector: number) { super.power(sector); this.rest = 0; this.calm = 0; this.round = 0; this.reel = []; }
  go(mode: Mode, region: number, act: number) {
    super.go(mode, region, act);
    this.reel = [];
    if (mode !== 'auto') { this.cam = null; this.wide = mode !== 'street'; }
  }

  /** Auto: the drone flies its loop of shots; each loop begins with the light wave over the camp. */
  protected film(dt: number) {
    if (this.opt.still) { this.wide = true; return; }
    if (this.idle < 0) { this.cam = null; this.wide = this.pose.d > 150; return; }
    if (!this.cam && this.shot >= 0 && this.reel.length) this.shotAt = this.t - 1e3;
    if (this.shot < 0 || this.t - this.shotAt > this.reel[this.shot].len) {
      if (this.shot < 0 || this.shot + 1 >= this.reel.length) {
        if (this.shot >= 0) this.round++;
        this.shot = -1;
        this.reel = shots(this.sector, this.tour, this.round, this.region, land);
      }
      this.shot++;
      this.shotAt = this.t;
      const s = this.reel[this.shot];
      if (s.wave && this.boot >= BOOT) { this.boot = -1.1; this.rest = 1; }
      if (this.boot >= BOOT) this.shake = .35;
      this.act = s.tent;
      this.wide = s.wide;
      this.opt.onShot(this.act);
    }
    const s = this.reel[this.shot], at = this.t - this.shotAt;
    // The lights of the camp go down just before a new wave, and stay a little below it while it runs.
    if (this.boot < 0) this.rest = Math.max(.1, this.rest - dt * 1.1);
    this.lamp = (this.round || this.shot ? Math.min(1, .15 + at / .4) : 1) * Math.min(1, Math.max(0, (s.len - at) / .3));
    const v = s.at(Math.min(1, at / s.len));
    // The small movements of a hovering drone.
    const w = Math.hypot(v.eye[0] - v.look[0], v.eye[2] - v.look[2]) * .004;
    this.cam = { ...v, look: [v.look[0] + Math.sin(this.t * .9) * w, v.look[1] + Math.sin(this.t * 1.3 + 1) * w * .7, v.look[2] + Math.cos(this.t * .7) * w], roll: v.roll + Math.sin(this.t * .6) * .006 };
  }

  protected warm(dt: number) {
    // A later wave runs slower than the first one, because the whole camp is already there to be seen.
    this.boot = Math.min(BOOT, this.boot + dt * (this.rest > 0 && this.boot > 0 ? .62 : 1));
    if (this.boot >= BOOT) this.rest = 0;
    this.lamp = 1;
    if (this.mode === 'auto') this.calm = 0; else this.calm += dt;
  }
  protected view(): View {
    const { cam, pose } = this;
    if (!cam) return { ...super.view(), near: Math.max(.4, pose.d * .02) };
    // Hands the place of the drone over, for when someone takes the controls.
    const { eye, look } = cam, [ex, ey, ez] = [0, 1, 2].map((i) => eye[i] - look[i]), d = Math.hypot(ex, ey, ez);
    Object.assign(pose, { x: look[0], z: look[2], d, yaw: Math.atan2(ex, ez), pitch: Math.max(.07, Math.min(1.553, Math.asin(ey / d))) });
    Object.assign(this.goal, pose);
    return { ...cam, near: Math.max(.4, d * .02) };
  }

  protected draw(eye: V3, w: number, h: number) {
    const { gl } = this;
    const e = Math.max(0, this.boot) / BOOT, soft = this.calm % EVERY;
    const reach = this.boot >= BOOT ? 5000 : this.boot < 0 ? 0 : 8 + e * e * 640;
    const pulse = this.opt.still || soft > RUN || this.calm < EVERY ? 5000 : 8 + (soft / RUN) ** 1.6 * 600;
    const use = (p: Prog) => {
      this.use(p, reach);
      gl.uniform1f(p.u('rest'), this.rest); gl.uniform1f(p.u('pulse'), pulse); gl.uniform3fv(p.u('eye'), eye);
      return p;
    };
    this.glow.begin(w, h);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1);
    use(this.earth); gl.bindVertexArray(this.ground.vao); gl.drawArrays(gl.TRIANGLES, 0, this.ground.n);
    this.glow.solid(true);
    this.models.draw(use, this.vp, eye, { act: this.act, reg: this.region, grp: this.group, hov: this.hover, T: this.t });
    this.glow.solid(false);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    this.glow.edges();
    this.overlay(use, this.line, w, h);
    for (const [at, k] of [[reach, 1], [pulse, .55]]) if (at > 1 && at < 640) {
      const { u } = use(this.wall);
      gl.uniform1f(u('at'), at); gl.uniform1f(u('power'), k * (1 - at / 640));
      gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 322);
    }
    this.glow.end(this.t, this.shake, 1, this.lamp);
  }
}
