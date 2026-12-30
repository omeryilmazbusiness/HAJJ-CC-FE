/** One tent, true to its plan: from outside, with the roof off, from inside, and as a measured plan. */
import { KIND_ORDER, TENTS, type Item, type Tent } from './data';
import { Glow, LINE_FN, LINE_FS, LINE_IN, Lines, Pace, lookAt, mul, perspective, program, type Mat, type Prog, type V3 } from './gl';
import { Film, Shadow, glyphStrip, noise, ortho } from './film';
import { floorOf } from './land';
import { STRIDE } from './mesh';
import { INST, LIT, NUMBER, PAINT, SHADE } from './shaders';
import { PART, doorsOf, fullTent, mapTent, topOf, type Model } from './tents';

interface Pose { x: number; y: number; z: number; d: number; yaw: number; pitch: number }
export type TentViewName = 'exterior' | 'open' | 'interior' | 'plan';
const VIEWS: TentViewName[] = ['exterior', 'open', 'interior', 'plan'];
export interface Dim { key: 'width' | 'length' | 'wall' | 'top' | 'bedW' | 'bedL' | 'aisle' | 'corridor' | 'door'; a: V3; b: V3; m: number }
export interface TentOptions { holo: boolean; still: boolean; onFrame: (v: TentScene) => void; /** The tour went on to this view by itself. */ onTurn: (v: TentViewName) => void }
/** What the tour shows in turn, and for how many seconds. */
const TOUR: { view: TentViewName; len: number }[] = [{ view: 'exterior', len: 9 }, { view: 'interior', len: 11 }, { view: 'plan', len: 8 }];
const mix = (a: number, b: number, k: number) => a + (b - a) * k, ease = (k: number) => k * k * (3 - 2 * k);

/** The measures of a tent, taken from its plan. */
export function dimsOf(tent: Tent): Dim[] {
  const t = tent.tpl!, W = t.w / 2, L = t.l / 2, y = .04, o = .7, out: Dim[] = [], near = (a: number, b: number) => Math.abs(a - b) < .012;
  out.push({ key: 'width', a: [-W, y, L + o], b: [W, y, L + o], m: t.w }, { key: 'length', a: [W + o, y, L], b: [W + o, y, -L], m: t.l });
  out.push({ key: 'wall', a: [-W - .5, 0, L + .3], b: [-W - .5, t.wall_h, L + .3], m: t.wall_h }, { key: 'top', a: [-W - 1.3, 0, L + .3], b: [-W - 1.3, topOf(t), L + .3], m: topOf(t) });
  const beds = t.items.filter((i) => i[0] === 'sofa' || i[0] === 'bunk'), top = beds[0]?.[0] === 'bunk' ? 1.42 : .3;
  if (beds.length) {
    const front = beds.reduce((a, b) => (b[2] + b[4] > a[2] + a[4] + .01 || (near(b[2] + b[4], a[2] + a[4]) && b[1] > a[1]) ? b : a)), [, x, yy, w, l] = front;
    out.push({ key: 'bedW', a: [x - W, top, yy + l - L], b: [x + w - W, top, yy + l - L], m: w }, { key: 'bedL', a: [x + w - W, top, yy - L], b: [x + w - W, top, yy + l - L], m: l });
    // Gaps between beds, along and across: the first that has the width of the aisle, and of the corridor.
    const gaps: { a: V3; b: V3; m: number }[] = [];
    for (const i of beds) {
      const cx = i[1] + i[3] / 2, cy = i[2] + i[4] / 2, block = t.items.filter((q) => q !== i && !['prayer_rows', 'ramp', 'door'].includes(q[0]));
      const right = Math.min(t.w, ...block.filter((q) => q[1] >= i[1] + i[3] - .01 && q[2] < cy && q[2] + q[4] > cy).map((q) => q[1])), down = Math.min(t.l, ...block.filter((q) => q[2] >= i[2] + i[4] - .01 && q[1] < cx && q[1] + q[3] > cx).map((q) => q[2]));
      gaps.push({ a: [i[1] + i[3] - W, top, cy - L], b: [right - W, top, cy - L], m: right - i[1] - i[3] }, { a: [cx - W, top, i[2] + i[4] - L], b: [cx - W, top, down - L], m: down - i[2] - i[4] });
    }
    for (const [key, v] of [['aisle', t.aisle], ['corridor', t.corridor]] as const) { const g = gaps.filter((q) => v && near(q.m, v)).sort((p, q) => q.a[2] + q.a[0] * .2 - p.a[2] - p.a[0] * .2)[0]; if (g) out.push({ key, ...g, m: v! }); }
  } else { const d = doorsOf(t)[0]; if (d) { const flat = d.side === 'n' || d.side === 's', s = d.side === 's' || d.side === 'e' ? 1 : -1; out.push({ key: 'door', a: flat ? [d.from - W, y, s * (L + .25)] : [s * (W + .25), y, d.from - L], b: flat ? [d.to - W, y, s * (L + .25)] : [s * (W + .25), y, d.to - L], m: d.to - d.from }); } }
  return out;
}

/** Things too small to find in the whole tent without help. */
const SMALL = new Set(['sockets_220v_usb', 'smoke_detectors', 'fire_extinguishers', 'bins_50l', 'bins_10l', 'mosquito_traps', 'speakers', 'electric_fans'].map((k) => PART[k]));
/** Things that can stand behind a partition wall: they show through it, without growing. */
const BEHIND = new Set(['desks', 'chair', 'cabinet', 'shelf', 'med_beds', 'stretchers', 'wheelchairs', 'fridge_first_aid', 'mihrab', 'shoe_shelf_pairs', 'screen_65in', 'sink', 'showers', 'basins', 'urinals_if_male_block'].map((k) => PART[k]));

interface Near { vao: WebGLVertexArrayObject; n: number; count: number }

export class TentScene {
  t = 0; view: TentViewName = 'exterior'; dims = false; part = -1; bad = -1; /** Colour of the picked thing, in linear light. */ tint: readonly number[] = [1, 1, 1]; private focus = 0; private lit = -1; private hue: readonly number[] = [1, 1, 1]; paused = false; ar = false;
  tent!: Tent; model!: Model; dimList: Dim[] = [];
  yaw = .6; pitch = .5; d = 20; private goal = { yaw: .6, pitch: .5, d: 20, x: 0, y: 1.2, z: 0 }; private at: V3 = [0, 1.2, 0]; private fov = .6;
  private open = 0; private show = 0;
  /** The tour: whether it runs, the seconds spent in this view, and the light, which dips where it cuts to the next view. */
  private touring = false; private leg = 0; lamp = 1; private base: Pose = { x: 0, y: 0, z: 0, d: 0, yaw: 0, pitch: 0 }; private stroll: [number, number] = [0, 0];
  private gl: WebGL2RenderingContext; private film?: Film; private glow?: Glow; private shadow?: Shadow; private body: Prog; private cast: Prog; private line: Prog; private floor: Prog;
  private vao: WebGLVertexArrayObject | null = null; private bufs: WebGLBuffer[] = []; private n = 0; private near: Near[] = []; private marks: Lines; private none: WebGLVertexArrayObject; private glyphs: WebGLTexture; private lamps = new Float32Array(96); private lampN = 0;
  private vp: Mat = new Float32Array(16); private raf = 0; private last = 0; private pace = new Pace(); private off: (() => void)[] = []; private walk = [0, 0]; private solid: Item[] = [];

  constructor(private cv: HTMLCanvasElement, readonly opt: TentOptions) {
    const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('webgl2');
    this.gl = gl; const holo = opt.holo; this.none = gl.createVertexArray()!; this.marks = new Lines(gl); this.glyphs = glyphStrip(gl); if (!holo) { gl.activeTexture(gl.TEXTURE3); noise(gl); gl.activeTexture(gl.TEXTURE0); }
    if (holo) this.glow = new Glow(gl, true); else { this.film = new Film(gl); this.shadow = new Shadow(gl, 2048); }
    const CUT = `uniform int view;uniform vec4 size,grid;uniform float open;uniform vec3 eye;
// What stands in the way when the roof is off: roof, near walls and what hangs on them.
bool cut(int m,int part,vec3 l,vec3 n){if(view!=1&&view!=3)return false;bool shellv=part==0;
  if(part==LED){vec2 q=vec2((fract((l.x+size.x*.5)/size.x*grid.x)-.5)*size.x/grid.x,abs(l.z)-size.y*.25);return m!=13||max(abs(q.x),abs(q.y))<.255;}
  if(part==SMOKE||m==14&&part==DOOR&&view==3)return true;
  if(!shellv&&part!=DOOR)return false;
  if(m==1||m==2)return true;if(m==3&&shellv)return true;if(m==26&&(l.y>size.z-.25||view==3&&l.y>.12))return true;
  if(m==26||m==0||m==23||m==3||m==22||m==5||m==14){vec3 o=vec3(abs(l.x)>size.x*.5-.07&&abs(l.z)<size.y*.5-.02?sign(l.x):0.,0.,abs(l.z)>size.y*.5-.07?sign(l.z):0.);if(part==DOOR)o=vec3(abs(l.x)>size.x*.5-.25?sign(l.x):0.,0.,abs(l.z)>size.y*.5-.25?sign(l.z):0.);if(length(o)<.5)return false;vec3 v=eye-vec3(l.x,1.,l.z);if(l.y>size.z)return true;return dot(o,v)>0.&&l.y>.14||view==3&&l.y>.14;}
  return false;}
`.replace(/LED/g, String(PART.led_panels_600)).replace(/SMOKE/g, String(PART.smoke_detectors)).replace(/DOOR/g, String(PART.door));
    // With pull the picked thing is drawn over what stands in front of it, and grows a little, so that it can be found.
    const vs = `${INST}uniform mat4 VP;uniform float pick,pull;out vec3 vN,vL,vW,vM;flat out vec4 vI;flat out vec2 vK;flat out vec2 vA;void main(){vA=at.xz;bool up=pull>0.&&id.z>=0.&&abs(k.y-pick)<.5;vW=stand(up?p+n*.016*pull:p);vN=turn(n);vL=p;vM=n;vI=id;vK=k;gl_Position=VP*vec4(vW,1.);if(up)gl_Position.z=gl_Position.z*.1-gl_Position.w*.9;}`;
    const DIG = `uniform float peak;float label(int m){if(vI.x<.5||m!=1)return 0.;float s=sign(vL.z);float a=peak>.5?2.35:2.7,h=peak>.5?1.7:3.;vec2 q=vec2(vL.x*s,(a-abs(vL.z))/h*1.05);q.x/=h;if(peak>.5&&abs(vL.x)>abs(vL.z))return 0.;return number(vI.x,q);}`;
    this.body = holo
      ? program(gl, vs, `in vec3 vN,vL,vW,vM;flat in vec4 vI;flat in vec2 vK;layout(location=0) out vec4 o;layout(location=1) out vec4 s;uniform float T,show,part,bad,focus;uniform vec3 tint;${CUT}${LIT}${NUMBER}${DIG}
void main(){int m=int(vK.x+.5),pt=int(vK.y+.5);vec3 N=normalize(vN),d=eye-vW,V=normalize(d);if(dot(N,V)<0.)N=-N;bool own=vI.z>=0.;
  bool sel=own&&abs(vK.y-part)<.5;bool gone=own&&!(sel&&pt==${PART.smoke_detectors})&&cut(m,pt,vL,vM);
  float top=show*(size.w+1.2);if(vW.y>top&&own)discard;
  if(gone)discard;
  vec3 t=vec3(.33,.80,1.);float tone=.95;
  if(m==6||m==27||m==21){tone=.16;}else if(m==7||m==10||m==28)tone=.7;else if(m==8)tone=1.7;else if(m==9||m==16){t=vec3(.36,.62,1.);tone=1.3;}else if(m==4||m==5)tone=.3;else if(m==3||m==26||m==17)tone=.8;else if(m==0||m==23)tone=.42;else if(m==1)tone=.62;
  vec3 c=lit(t,N,V,tone,vW.y,1.)*1.9;if(m==13)c+=vec3(1.,.82,.55)*.9;if(m==12||m==32)c+=vec3(.2,.7,1.)*.5;if(m==14)c+=vec3(.1,.8,.4)*.7;if(m==18)c+=vec3(1.,.6,.2)*.3;
  if(m==6){vec2 q=abs(fract(vL.xz)-.5),w=fwidth(vL.xz);c+=vec3(.05,.25,.36)*max(smoothstep(w.x*1.5,0.,.5-q.x),smoothstep(w.y*1.5,0.,.5-q.y))*.4;}
  bool red=own&&!sel&&abs(vK.y-bad)<.5&&bad>-.5;
  if(red)c=vec3(dot(c,vec3(.5)))*vec3(1.,.13,.18)*1.4+vec3(.4,.02,.04)*(.7+.3*sin(T*3.))*(pt==0?.35:1.);
  // The picked thing takes the colour of its state, and everything else steps back.
  if(sel)c=mix(c,tint*(.35+dot(c,vec3(.5)))*(tint.r<.09?3.:1.15)+tint*.1*sin(T*2.4),focus);else c*=1.-.62*focus;
  c+=vec3(.75,.96,1.)*label(m)*.55*(own&&view==0?1.:0.);
  c+=vec3(.3,.9,1.)*smoothstep(.35,0.,top-vW.y)*step(show,.995);
  if(!own)c*=.3;float ed=own?(m==6||m==27?.1:.62):.2;if(red)ed=-1.;
  o=vec4(c,1.);s=vec4(N.x*.5+.5,N.z*.5+.5,ed*.2+.5,1.);}`)
      : program(gl, vs, `in vec3 vN,vL,vW,vM;flat in vec4 vI;flat in vec2 vK,vA;out vec4 o;uniform float T,part,bad,focus,pull;uniform vec3 tint;uniform vec3 SUN,kinds[6],lamps[32];uniform int lampN;${CUT}${PAINT}${SHADE}${NUMBER}${DIG}
void main(){int m=int(vK.x+.5),pt=int(vK.y+.5);vec3 N=normalize(vN),V=normalize(eye-vW);bool back=dot(N,V)<0.;if(back)N=-N;bool own=vI.z>=0.;bool sel=own&&abs(vK.y-part)<.5;if(own&&!(sel&&pt==${PART.smoke_detectors})&&cut(m,pt,vL,vM))discard;
  // Neighbours between the viewer and the tent are taken down to their floor.
  if(!own&&vW.y>.02){if(dot(vA,normalize(eye.xz))>2.)discard;}
  vec4 p=paint(m,vL,N);vec3 c=p.rgb;float e=p.w;int kd=int(vI.y+.5);if(m==2)c=vI.y<.5?vec3(.62,.6,.55):kinds[kd];
  if(m==1&&peak<.5){float sx=abs(fract(vL.x/5.+.5)-.5)*5.;c*=1.-.22*smoothstep(.06,.02,sx);}
  if(view!=2)c=mix(c,vec3(.05,.07,.1),label(m)*.95);
  bool red=own&&!sel&&abs(vK.y-bad)<.5&&bad>-.5;
  if(red){c=mix(c,vec3(.86,.05,.07),.7);e+=.12+.06*sin(T*3.);}
  // The picked thing takes the colour of its state.
  if(sel){c=mix(c,tint*(.7+.3*dot(p.rgb,vec3(.33))),.92*focus);e=mix(e,.2+.3*pull+.05*sin(T*2.4),focus);}
  vec3 k;
  if(view==0){float s=dot(N,SUN),lit=max(s,0.)*shade(vW,N),thin=(m==0||m==1)?.16*max(-s,0.)+.05:0.;k=c*(vec3(1.30,1.10,.86)*(lit*1.02+thin)+mix(vec3(.20,.17,.14),vec3(.27,.34,.45),N.y*.5+.5)*(.62+.38*smoothstep(-.2,2.2,vL.y)))+c*e;if(!own)k=mix(vec3(dot(k,vec3(.33))),k,.6)*.55;}
  else{ // Light of the panels, warm, with one soft shadow from above.
    float sh=mix(1.,shade(vW,N),.62),in_=view==2?1.:.88;vec3 L=vec3(0.);float spec=0.;
    for(int i=0;i<lampN;i++){vec3 d=lamps[i]-vW;float q=dot(d,d);d/=sqrt(q);float a=max(d.y,0.)*max(dot(N,d)*.8+.2,0.)/(q*.55+1.4);L+=a;vec3 h=normalize(d+V);spec+=a*pow(max(dot(N,h),0.),48.);}
    float cor=1.;if(own){vec2 g=vec2(size.x*.5-abs(vL.x),size.y*.5-abs(vL.z));cor=.72+.28*smoothstep(0.,.9,min(g.x,g.y));cor*=.8+.2*smoothstep(0.,.5,vL.y+(m==6?.3:0.));}
    k=c*(vec3(1.,.90,.76)*L*(view==2?.62:.55)*sh+mix(vec3(.17,.145,.125),vec3(.25,.24,.235),N.y*.5+.5)*(view==2?1.5:1.35)*cor)*in_+c*e;
    if(m==17||m==19||m==3||m==11||m==26||m==20)k+=spec*vec3(1.,.92,.8)*.28;
    if((m==0||m==1)&&view==2)k+=c*vec3(.10,.085,.065);}
  // Everything else steps back while a thing is picked.
  if(!sel)k=mix(k,vec3(dot(k,vec3(.3,.5,.2)))*.42,.85*focus);
  o=vec4(k,1.);}`);
    this.cast = program(gl, `${INST}uniform mat4 VP;out float keep;flat out vec2 vK;void main(){vK=k;keep=p.y;gl_Position=VP*vec4(stand(p),1.);}`, `flat in vec2 vK;in float keep;uniform int view;uniform float wall;out vec4 o;void main(){int m=int(vK.x+.5);if(view!=0&&(m==0||m==1||m==2||m==26||m==13||m==22||m==5||int(vK.y+.5)==${PART.led_panels_600}||keep>wall-.02))discard;o=vec4(1.);}`);
    this.floor = program(gl, 'uniform mat4 VP;uniform float R,y0;out vec3 w;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;w=vec3(p.x*R,y0,p.y*R);gl_Position=VP*vec4(w,1.);}', holo
      ? 'in vec3 w;layout(location=0) out vec4 o;layout(location=1) out vec4 s;uniform float T;uniform vec4 size;float ln(float v){float f=fwidth(v);return 1.-smoothstep(0.,f*1.3,abs(fract(v-.5)-.5));}void main(){float r=length(w.xz),k=exp(-r*.075);vec3 c=vec3(.004,.011,.02);c+=vec3(.04,.2,.3)*max(ln(w.x),ln(w.z))*.22*k;c+=vec3(.05,.34,.5)*max(ln(w.x/5.),ln(w.z/5.))*.4*k;float R=length(size.xy)*.5+2.6;c+=vec3(.1,.55,.8)*smoothstep(.05,.0,abs(r-R))*.6;c+=vec3(.1,.6,.9)*smoothstep(.09,0.,abs(r-R-.35))*step(.5,fract(atan(w.z,w.x)*11.459+T*.12))*.5;o=vec4(c,1.);s=vec4(0.);}'
      : `in vec3 w;out vec4 o;uniform int view;uniform vec3 SUN,eye;uniform vec4 size;${PAINT}${SHADE}void main(){vec3 N=vec3(0,1,0);if(view==0){vec3 c=mix(vec3(.075,.135,.06),vec3(.115,.185,.08),grain(w.xz*2.4))*(.8+.35*grain(w.xz*.35))*(.86+.28*vn(w.xz*24.));c=mix(c,vec3(.27,.235,.195)*(.85+.25*grain(w.xz*.6)),smoothstep(20.,30.,length(w.xz)-length(size.xy)*.5));float s=SUN.y*shade(w,N);vec3 k=c*(vec3(1.34,1.10,.80)*s*1.3+vec3(.24,.30,.40)*.85);o=vec4(mix(k,vec3(.21,.17,.145),smoothstep(30.,110.,length(w-eye))),1.);}else{float r=length(w.xz/(size.xy*.5+4.));o=vec4(mix(vec3(.030,.036,.046),vec3(.008,.010,.014),smoothstep(.4,1.9,r))*mix(.55,1.,shade(w,N)),1.);}}`);
    this.line = program(gl, `${LINE_IN}uniform vec3 tint;out vec4 vc;${LINE_FN}void main(){vc=vec4(m.x>.5?vec3(1.,.13,.2):tint,m.y);line(a,b,m.z);}`, LINE_FS);
    this.listen(); this.raf = requestAnimationFrame(this.tick);
  }

  private make(data: Float32Array, inst: number[]): Near {
    const { gl } = this, vao = gl.createVertexArray()!, a = gl.createBuffer()!, b = gl.createBuffer()!; this.bufs.push(a, b); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, a); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); [3, 3, 2].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, [0, 12, 24][i]); });
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(inst), gl.STATIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(3 + i); gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(3 + i, 1); }
    gl.bindVertexArray(null); return { vao, n: data.length / STRIDE, count: inst.length / 12 };
  }
  setTent(index: number) {
    const { gl } = this, t = TENTS[index], tpl = t.tpl!; this.tent = t; this.model = fullTent(t); this.bufs.forEach((b) => gl.deleteBuffer(b)); this.bufs = [];
    const me = this.make(this.model.mesh, [0, 0, 0, 0, t.number, KIND_ORDER.indexOf(t.kind), index, 0, 1, 1, 1, 0]); this.vao = me.vao; this.n = me.n;
    this.solid = tpl.items.filter((i) => !['door', 'prayer_rows', 'ramp'].includes(i[0]) && !(t.sector === 1 && i[0] === 'ac'));
    this.lampN = Math.min(32, this.model.panels.length); this.lamps.fill(0); this.model.panels.slice(0, 32).forEach((p, i) => this.lamps.set(p, i * 3));
    if (!this.lampN) { this.lampN = 1; this.lamps.set([0, tpl.wall_h - .1, 0]); }
    // The tents around it, where they really stand.
    const c = Math.cos(t.rot), s = Math.sin(t.rot), y0 = floorOf(index), by = new Map<string, number[]>();
    TENTS.forEach((q, i) => { if (i === index || q.sector !== t.sector || !q.tpl || q.loose || t.loose) return; const dx = q.x - t.x, dz = q.z - t.z; if (dx * dx + dz * dz > 75 * 75) return; (by.get(q.tpl.id) ?? by.set(q.tpl.id, []).get(q.tpl.id)!).push(dx * c + dz * s, Math.max(-.6, Math.min(.6, floorOf(i) - y0)), -dx * s + dz * c, q.rot - t.rot, q.number, KIND_ORDER.indexOf(q.kind), -1, 0, 1, 1, 1, 0); });
    this.near = [...by].map(([id, inst]) => this.make(mapTent(TENTS.find((q) => q.tpl?.id === id)!.tpl!), inst));
    this.dimList = dimsOf(t); this.kept = ''; this.setView(this.view, true);
  }
  setView(v: TentViewName, now = false) {
    const same = v === this.view && !now; this.view = v; const t = this.tent?.tpl; if (!t || same) return; const g = this.goal, R = Math.hypot(t.w, t.l), mina = t.w < 9; this.leg = 0;
    if (v === 'exterior') Object.assign(g, { x: 0, y: 1.4, z: 0, d: R * 1.45 + (mina ? 4 : 2), yaw: .62, pitch: .34 }); else if (v === 'open') Object.assign(g, { x: 0, y: -.2, z: 0, d: R * 1.5 + 4.2, yaw: .5, pitch: .92 }); else if (v === 'plan') Object.assign(g, { x: .2, y: 0, z: .2, d: Math.max(t.l + 3.4, (t.w + 4.4) / (this.w / this.h)) / (2 * Math.tan(.14)), yaw: 0, pitch: 1.5707 });
    else { const [x, z, yaw] = this.start(); Object.assign(g, { x, y: 1.62, z, d: 0, yaw, pitch: -.13 }); this.stroll = this.ahead(x, z, yaw); }
    this.base = { ...g }; if (this.touring) this.direct();
    if (now || this.touring || this.opt.still || v === 'interior') this.jump();
    if (now) this.show = this.opt.still ? 1 : 0;
  }
  private jump() { const g = this.goal; Object.assign(this, { yaw: g.yaw, pitch: g.pitch, d: g.d }); this.at = [g.x, g.y, g.z]; this.fov = this.view === 'interior' ? 1.12 : this.view === 'plan' ? .28 : .6; this.open = this.view === 'exterior' ? 0 : 1; }
  /** Starts the tour, or goes on with it from the view on the screen; false leaves the picture as it stands. */
  tour(on: boolean) {
    if (on === this.touring) return; this.touring = on; const g = this.goal;
    if (!on) { Object.assign(g, { x: this.at[0], y: this.at[1], z: this.at[2], d: this.d, yaw: this.yaw, pitch: this.pitch }); return; }
    if (!this.stop) { this.next(0); return; }
    if (!this.leg) { this.direct(); this.jump(); return; }
    // The short way round, however often the tent was turned by hand.
    this.yaw = this.base.yaw + Math.atan2(Math.sin(this.yaw - this.base.yaw), Math.cos(this.yaw - this.base.yaw));
  }
  private get stop() { return TOUR.find((s) => s.view === this.view); }
  /** How much of the time of this view has passed, from 0 to 1. */
  get passed() { return this.stop ? Math.min(1, this.leg / this.stop.len) : 0; }
  private next(i: number) { const v = TOUR[i % TOUR.length].view; this.setView(v); this.opt.onTurn(v); }
  /** The camera of the tour: round the outside, a walk through the room, then slowly down on the plan. */
  private direct() {
    const g = this.goal, b = this.base, k = this.passed, e = ease(k);
    if (this.view === 'exterior') Object.assign(g, b, { yaw: mix(b.yaw - .75, b.yaw + .5, k), pitch: mix(.52, .2, e), d: b.d * mix(1.3, .84, e) });
    else if (this.view === 'interior') Object.assign(g, b, { x: b.x + this.stroll[0] * e, z: b.z + this.stroll[1] * e, yaw: b.yaw + .5 * Math.sin(k * Math.PI * 1.5), pitch: mix(-.2, -.06, e) });
    else if (this.view === 'plan') Object.assign(g, b, { d: b.d * mix(1.12, 1, ease(Math.min(1, k * 2))) });
  }
  /** The longest free walk from here that keeps the room in view. */
  private ahead(x: number, z: number, yaw: number): [number, number] {
    let best: [number, number] = [0, 0], top = 0;
    for (let i = -9; i <= 9; i++) { const a = yaw + i * .17, dx = -Math.sin(a), dz = -Math.cos(a); let l = 0; while (l < 3.2 && this.free(x + dx * (l + .2), z + dz * (l + .2))) l += .1; const s = l * (.45 + Math.cos(i * .17)); if (s > top) { top = s; best = [dx * l, dz * l]; } }
    return best;
  }
  /** Where a visitor stands first: on free floor, with the longest view over the room. */
  private start(): [number, number, number] {
    const t = this.tent.tpl!; let best: [number, number, number] = [0, 0, 0], far = -1;
    for (let x = .6; x < t.w - .5; x += .3) for (let y = .6; y < t.l - .5; y += .3) { if (!this.free(x - t.w / 2, y - t.l / 2)) continue; const room = Math.min(...this.solid.map((i) => Math.hypot(Math.max(0, i[1] - x, x - i[1] - i[3]), Math.max(0, i[2] - y, y - i[2] - i[4]))), x, y, t.w - x, t.l - y); const dx = t.w / 2 - x, dy = t.l / 2 - y, s = Math.hypot(dx, dy) + (Math.abs(dx) > 1 && Math.abs(dy) > .8 ? 1.4 : 0) + Math.min(.6, room) * 7; if (s > far) { far = s; best = [x - t.w / 2, y - t.l / 2, Math.atan2(-dx, -dy)]; } }
    return best;
  }
  private free(x: number, z: number) { const t = this.tent.tpl!, m = .22, X = x + t.w / 2, Y = z + t.l / 2; return X > .35 && Y > .35 && X < t.w - .35 && Y < t.l - .35 && !this.solid.some((i) => X > i[1] - m && X < i[1] + i[3] + m && Y > i[2] - m && Y < i[2] + i[4] + m); }
  steer(right: number, fwd: number) { this.walk = [right, fwd]; }
  zoom(k: number) { if (this.view === 'interior') this.fov = Math.max(.35, Math.min(1.3, this.fov * k)); else this.goal.d = Math.max(3, Math.min(this.view === 'plan' ? 140 : 70, this.goal.d * k)); }
  private listen() {
    const { cv } = this, on = <K extends keyof HTMLElementEventMap>(k: K, f: (e: HTMLElementEventMap[K]) => void) => { cv.addEventListener(k, f, { passive: false }); this.off.push(() => cv.removeEventListener(k, f)); }; let from: [number, number] | null = null;
    on('pointerdown', (e) => { from = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); }); on('pointerup', () => { from = null; }); on('pointercancel', () => { from = null; }); on('contextmenu', (e) => e.preventDefault());
    on('pointermove', (e) => { if (!from) return; const dx = e.clientX - from[0], dy = e.clientY - from[1], g = this.goal; from = [e.clientX, e.clientY]; if (this.view === 'plan') { const k = this.d * .00028; g.x -= dx * k; g.z -= dy * k; } else if (this.view === 'interior') { g.yaw += dx * .0034 * this.fov; g.pitch = Math.max(-1.3, Math.min(1.3, g.pitch + dy * .0034 * this.fov)); } else { g.yaw -= dx * .006; g.pitch = Math.max(.04, Math.min(1.5, g.pitch + dy * .005)); } });
    on('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(e.deltaY * .001)); });
  }
  /** Size of the picture on the page, read once a frame. */
  w = 1; h = 1; private sharp = 1;
  private measure() { const { cv } = this; this.w = cv.clientWidth || 1; this.h = cv.clientHeight || 1; this.sharp = this.pace.sharpness(this.w, this.h, cv.getBoundingClientRect().width / this.w || 1); }
  project(p: readonly number[]): V3 | null { const m = this.vp, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; if (w < .2) return null; return [((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * .5 + .5) * this.w, (.5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * .5) * this.h, w]; }
  /** Whether a measure is worth showing from here. */
  shows(d: Dim) { return this.dims && this.view !== 'interior' ? this.view === 'exterior' ? ['width', 'length', 'wall', 'top'].includes(d.key) : this.view === 'plan' ? !['wall', 'top'].includes(d.key) : d.key !== 'top' : false; }
  hold() { cancelAnimationFrame(this.raf); }
  private tick = (now: number) => { this.raf = requestAnimationFrame(this.tick); if (this.pace.skip(now)) return; const dt = this.pace.step((now - (this.last || now)) / 1000); this.last = now; if (!this.paused && !document.hidden) this.frame(dt); };
  frame(dt: number) {
    if (!this.vao) return; this.measure(); const g = this.goal, k = this.opt.still ? 1 : 1 - Math.exp(-dt * 3.2), inn = this.view === 'interior'; this.t += dt; this.show = Math.min(1, this.show + dt / 1.5);
    // A new pick fades in from nothing; without one the last pick fades out.
    if (this.part !== this.lit && this.part >= 0) { this.lit = this.part; this.hue = this.tint; this.focus = 0; } this.focus += ((this.part >= 0 ? 1 : 0) - this.focus) * (this.opt.still ? 1 : 1 - Math.exp(-dt * 6)); if (this.part < 0 && this.focus < .01) this.lit = -1;
    if (inn && (this.walk[0] || this.walk[1])) { const s = Math.sin(g.yaw), c = Math.cos(g.yaw), v = 1.7 * dt, x = g.x + (this.walk[0] * c - this.walk[1] * s) * v, z = g.z + (-this.walk[0] * s - this.walk[1] * c) * v; if (this.free(x, g.z)) g.x = x; if (this.free(g.x, z)) g.z = z; }
    else if (this.view === 'plan' && (this.walk[0] || this.walk[1])) { g.x += this.walk[0] * dt * 5; g.z -= this.walk[1] * dt * 5; }
    if (this.touring && this.stop) { this.leg += dt; if (this.leg >= this.stop.len) this.next(TOUR.indexOf(this.stop) + 1); else this.direct(); }
    const left = this.touring && this.stop ? Math.min(1, .06 + this.leg / .6, Math.max(0, (this.stop.len - this.leg) / .4)) : 1; this.lamp = this.touring ? left : Math.min(1, this.lamp + dt * 3);
    this.yaw += (g.yaw - this.yaw) * (inn ? Math.min(1, k * 2.4) : k); this.pitch += (g.pitch - this.pitch) * (inn ? Math.min(1, k * 2.4) : k); this.d += (g.d - this.d) * k; this.at = [this.at[0] + (g.x - this.at[0]) * k, this.at[1] + (g.y - this.at[1]) * k, this.at[2] + (g.z - this.at[2]) * k];
    if (!inn) this.fov += ((this.view === 'plan' ? .28 : .6) - this.fov) * k; this.open += ((this.view === 'exterior' ? 0 : 1) - this.open) * k;
    if (this.lift >= 0) { this.open = this.lift; this.show = 1; this.lift = -1; } this.draw(); this.opt.onFrame(this);
  }
  /** Stands further off, where the tent only has a part of the picture. */
  back(k: number) { this.goal.d *= k; this.d = this.goal.d; }
  /** How far the roof is lifted, for films. */
  opened(k: number) { this.lift = k; }
  private lift = -1;
  /** Moves the picture sideways, as a share of half the width. */
  aside = 0;
  /** Sets the camera directly, for films. */
  pose(at: V3, yaw: number, pitch: number, d: number, fov?: number) { Object.assign(this.goal, { x: at[0], y: at[1], z: at[2], yaw, pitch, d }); this.jump(); if (fov) this.fov = fov; }
  private draw() {
    const { gl, cv } = this, W = Math.max(2, Math.round(this.w * this.sharp)), H = Math.max(2, Math.round(this.h * this.sharp)), w = Math.round(W * this.pace.scale), h = Math.round(H * this.pace.scale); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const t = this.tent.tpl!, holo = this.opt.holo, view = VIEWS.indexOf(this.view), s = Math.sin(this.yaw), c = Math.cos(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    let eye: V3, look: V3; if (view === 2) { eye = [this.at[0], this.at[1], this.at[2]]; look = [eye[0] - s * cp, eye[1] + sp, eye[2] - c * cp]; } else { look = this.at; eye = [look[0] + s * cp * this.d, Math.max(.4, look[1] + sp * this.d), look[2] + c * cp * this.d]; }
    const near = view === 2 ? .06 : Math.max(.3, this.d * .05), far = view === 2 ? 60 : this.d + 160;
    this.vp = mul(perspective(this.fov, this.w / this.h, near, far), lookAt(eye, look, this.pitch > 1.5 ? [-s, 0, -c] : [0, 1, 0])); if (this.aside) for (let i = 0; i < 16; i += 4) this.vp[i] += this.aside * this.vp[i + 3];
    const dir: V3 = view === 0 ? [-.62, .56, .42] : [-.24, 1, .2], l = Math.hypot(...dir), sun = dir.map((v) => v / l) as V3; let SM: Mat = this.vp, soft = 0; const half = view === 0 ? Math.max(26, Math.hypot(t.w, t.l) * 1.5) : Math.hypot(t.w, t.l) * .6 + .6;
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    const inst = () => { gl.bindVertexArray(this.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.n, 1); }, others = () => { if (view === 0) this.near.forEach((b) => { gl.bindVertexArray(b.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, b.n, b.count); }); };
    if (!holo) { SM = mul(ortho(half, half, 1, 120), lookAt([sun[0] * 60, sun[1] * 60, sun[2] * 60], [0, 0, 0])); soft = half * 2 / 2048; this.shadow!.begin(SM); gl.useProgram(this.cast.p); gl.uniformMatrix4fv(this.cast.u('VP'), false, SM); gl.uniform1i(this.cast.u('view'), view); gl.uniform1f(this.cast.u('wall'), t.wall_h); inst(); others(); this.shadow!.end(); this.film!.begin(w, h, view === 0 ? [.17, .17, .18] : [.008, .010, .014]); } else this.glow!.begin(w, h);
    const grid = [Math.max(1, this.model.panels.length / 2), 2];
    const use = (p: Prog) => { const { u } = p; gl.useProgram(p.p); gl.uniformMatrix4fv(u('VP'), false, this.vp); gl.uniform3fv(u('eye'), eye); gl.uniform1f(u('T'), this.t); gl.uniform1i(u('view'), view); gl.uniform4f(u('size'), t.w, t.l, t.wall_h, topOf(t)); gl.uniform4f(u('grid'), grid[0], grid[1], 0, 0); gl.uniform1f(u('open'), this.open); if (!holo) { gl.uniform3fv(u('SUN'), sun); gl.uniformMatrix4fv(u('SM'), false, SM); gl.uniform1f(u('soft'), soft * (view === 0 ? 1 : 2.2)); gl.uniform1i(u('sun'), 2); gl.uniform1i(u('noise'), 3); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.shadow!.tex); gl.activeTexture(gl.TEXTURE0); } return u; };
    if (view !== 2) { const u = use(this.floor); gl.uniform1f(u('R'), 160); gl.uniform1f(u('y0'), view === 0 && !holo ? -.12 : -.31); gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    if (holo) this.glow!.solid(true);
    const u = use(this.body); gl.uniform1f(u('part'), this.lit); gl.uniform1f(u('pick'), this.lit); gl.uniform1f(u('pull'), view === 1 || view === 3 ? (SMALL.has(this.lit) ? this.focus : BEHIND.has(this.lit) ? .01 : 0) : 0); gl.uniform1f(u('focus'), this.focus); gl.uniform3fv(u('tint'), this.hue as number[]); gl.uniform1f(u('bad'), this.bad); gl.uniform1f(u('peak'), t.ridge_h ? 0 : 1); gl.uniform1f(u('arab'), this.ar ? 1 : 0); gl.uniform1f(u('show'), 1 - (1 - this.show) ** 2); gl.uniform1i(u('glyphs'), 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.glyphs);
    if (!holo) { gl.uniform3fv(u('lamps'), this.lamps); gl.uniform1i(u('lampN'), this.lampN); gl.uniform3fv(u('kinds'), KIND_TINT); }
    inst(); if (!holo) others(); if (holo) { this.glow!.solid(false); this.glow!.edges(near, far); }
    if (this.dims && view !== 2) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.disable(gl.DEPTH_TEST); const q = use(this.line); gl.uniform2f(q('px'), w / 2, h / 2); gl.uniform3fv(q('tint'), holo ? [1, .74, .3] : [1.1, .72, .2]); const keep = this.dimList.map((d) => this.shows(d)); gl.bindVertexArray(null); this.drawDims(keep); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); }
    if (holo) this.glow!.end(this.t, this.lamp); else this.film!.end(this.t, this.lamp);
  }
  private kept = '';
  private drawDims(keep: boolean[]) {
    const key = this.tent.id + keep.join();
    if (key !== this.kept) { this.kept = key; const L: number[] = []; this.dimList.forEach(({ a, b }, i) => { if (!keep[i]) return; const seg = (p: V3, q: V3, w: number) => L.push(...p, ...q, 0, .95, w, 0); seg(a, b, 1.7); const v = b[1] - a[1] > .1, x = Math.abs(b[0] - a[0]) > .01, k = Math.min(.18, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * .3), o: V3 = v || !x ? [k, 0, 0] : [0, 0, k]; [a, b].forEach((p) => seg([p[0] - o[0], p[1], p[2] - o[2]], [p[0] + o[0], p[1], p[2] + o[2]], 2)); }); this.marks.set(L); }
    this.marks.draw();
  }
  destroy() { cancelAnimationFrame(this.raf); this.off.forEach((f) => f()); this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
const KIND_TINT = ['#E9E6DF', '#2F7FC4', '#8A5A35', '#E0912F', '#4FA3A5', '#8A94A3'].flatMap((c) => [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2));
