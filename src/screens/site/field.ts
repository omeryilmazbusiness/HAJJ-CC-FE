/** The camps at their real place and size: terrain, roads, neighbours and every tent, in three looks. */
import { CAMPS, COUNTRIES, KIND_ORDER, PARCELS, TENTS, areaOf, areaWorld, blocksOf, campsIn, countryOf, kitOf, nearOf, shorts, type Parcel, type Template } from './data';
import { Glow, LINE_FN, LINE_FS, LINE_IN, Lines, Pace, lookAt, mul, perspective, program, strokes, type Mat, type Prog, type V3 } from './gl';
import { Dissolve, Film, Shadow, glyphStrip, noise, ortho, painted } from './film';
import { floorOf, land } from './land';
import { MAT, Mesh, STRIDE } from './mesh';
import { INST, LIT, NUMBER, PAINT, SHADE } from './shaders';
import { farTent, mapTent, topOf } from './tents';
import { TURNED, shots, type DroneView, type Shot } from './drone';

export type Look = 'radar' | 'detailed' | 'real';
export type Mode = 'auto' | 'overview' | 'top' | 'street' | 'target' | 'hill';
export interface Pose { x: number; z: number; d: number; yaw: number; pitch: number }
export interface MapOptions { look: Look; still: boolean; onFrame: (f: SiteMap) => void; onPick: (tent: number) => void; onHover: (tent: number) => void; onShot: (tent: number, camp: number) => void }

/** Middle and reach of each sector in metres, and the bearing of the Kaaba worked out from the coordinates. */
export const VIEW = [{ x: -110, z: -90, r: 2550 }, { x: -60, z: -40, r: 1450 }] as const;
export const QIBLA = [294, 274] as const;
export const BOOT = 3.6;
const TURN = 9, RUN = 5, EVERY = 45, MELT = 1.6;
const SUN: V3 = [-.62, .56, .42];
const hex = (c: string) => [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2);
const KIND_REAL = ['#E9E6DF', '#2F7FC4', '#8A5A35', '#E0912F', '#4FA3A5', '#8A94A3'].flatMap(hex);
const KIND_HOLO = ['#7FE3FF', '#6FA8FF', '#FFC27A', '#FFD66B', '#6FF2D8', '#6C8496'].flatMap(hex);

const FAR = 14000;
/** Camps that the shaders can light one by one; the first place is for ground without a camp. */
const MOST = 160;
const tintsOf = () => { const l = CAMPS.slice(0, MOST - 1).flatMap((_, i) => hex(COUNTRIES[countryOf(i)].color)); return [...l, ...Array<number>((MOST - 1) * 3 - l.length).fill(.5)]; };

interface Batch { vao: WebGLVertexArrayObject; n: number; count: number; inst?: WebGLBuffer; data?: Float32Array; kind: 'near' | 'far' | 'rest' | 'kit' | 'neighbour'; /** For the lanes: the camp they belong to. */ camp?: number }
interface Scene { batches: Batch[]; earth: { vao: WebGLVertexArrayObject; n: number }; flat: { vao: WebGLVertexArrayObject; n: number }; lines: Lines; tents: number[] }

// `close` is 1 near the ground: there the beam comes up slowly and faint, for its sharp edge would flash over the whole picture.
const SWEEP = `uniform vec2 C;uniform float S,boot,rest,pulse,still,R,close;
float sweep(vec2 p){vec2 d=p-C;float t=mod(S-atan(d.x,-d.y),6.28318);return mix(exp(-t*1.25)*mix(1.,smoothstep(0.,1.3,t)*.8,close),.34,still)*(1.-smoothstep(R,R*1.05,length(d)));}
float wave(vec2 p){return 1.-smoothstep(boot-R*.06,boot,length(p-C));}
float ridge(float r,float at){float d=(r-at)*270./R;return d>0.?exp(-d*.16):exp(d*.026)*.75+exp(d*.2)*.25;}
float front(vec2 p){float r=length(p-C);return ridge(r,boot)*(1.-smoothstep(R*1.2,R*2.3,boot))+.55*ridge(r,pulse)*(1.-smoothstep(R*1.1,R*2.,pulse));}
`;
const AIR = `uniform vec3 eye;uniform float haze;
vec3 air(vec3 c,vec3 w){float d=length(w-eye);float f=1.-exp(-pow(max(d-haze*.7,0.)/(haze*4.2),1.15));float up=clamp((w.y-eye.y)/max(d,1.)+.35,0.,1.);return mix(c,mix(vec3(.21,.17,.145),vec3(.10,.125,.17),up),f*.96);}
`;

/** Splits triangles until no edge is longer than `max`, the same way on both sides of an edge. */
function split(t: number[], max: number): number[] {
  let list = t;
  for (;;) {
    const out: number[] = []; let more = false;
    for (let i = 0; i < list.length; i += 6) {
      const p = [[list[i], list[i + 1]], [list[i + 2], list[i + 3]], [list[i + 4], list[i + 5]]], long = [0, 1, 2].map((k) => Math.hypot(p[k][0] - p[(k + 1) % 3][0], p[k][1] - p[(k + 1) % 3][1]) > max), n = long.filter(Boolean).length;
      if (!n) { out.push(...p.flat()); continue; }
      more = true;
      const mid = (k: number) => [(p[k][0] + p[(k + 1) % 3][0]) / 2, (p[k][1] + p[(k + 1) % 3][1]) / 2];
      if (n === 3) { const [a, b, c] = [mid(0), mid(1), mid(2)]; out.push(...p[0], ...a, ...c, ...a, ...p[1], ...b, ...c, ...b, ...p[2], ...a, ...b, ...c); }
      else { const k = n === 1 ? long.indexOf(true) : (long.indexOf(false) + 1) % 3, A = p[k], B = p[(k + 1) % 3], Q = p[(k + 2) % 3], m = mid(k); if (n === 1) out.push(...A, ...m, ...Q, ...m, ...B, ...Q); else { const q = mid((k + 1) % 3); out.push(...m, ...B, ...q, ...A, ...m, ...q, ...A, ...q, ...Q); } }
    }
    list = out;
    if (!more) return list;
  }
}
/** Ear clipping for the outlines of buildings. */
function ears(p: [number, number][]): number[] {
  const area = p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0), v = area > 0 ? p.slice() : p.slice().reverse(), out: number[] = [];
  const cr = (a: number[], b: number[], c: number[]) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let guard = 2000;
  while (v.length > 2 && guard--) { let cut = false; for (let i = 0; i < v.length; i++) { const a = v[(i + v.length - 1) % v.length], b = v[i], c = v[(i + 1) % v.length]; if (cr(a, b, c) <= 0 || v.some((q) => q !== a && q !== b && q !== c && cr(a, b, q) >= 0 && cr(b, c, q) >= 0 && cr(c, a, q) >= 0)) continue; out.push(...a, ...b, ...c); v.splice(i, 1); cut = true; break; } if (!cut) v.splice(0, 1); }
  return out;
}

export class SiteMap {
  t = 0; look: Look; mode: Mode = 'overview'; sector = 0; country = -1; camp = -1; act = -1; hover = -1; tour: readonly number[] = []; kit = false; paused = false; /** Moves the picture sideways, as a share of half the width. */ shift = 0; /** Brightness, and how far the lights flood the picture; not for daylight. */ lamp = 1; charge = 0; ar = false; boot = 0; wide = true; idle = 0;
  /** Distance of the camera from what it looks at. */
  get far() { return this.pose.d; }
  pose: Pose = { x: 0, z: 0, d: 5200, yaw: -.5, pitch: 1.1 };
  goal: Pose = { x: 0, z: 0, d: 3000, yaw: -.3, pitch: .8 };
  private gl: WebGL2RenderingContext; private film: Film; private glow: Glow; private shadow: Shadow;
  private solid: Record<'real' | 'holo', Prog>; private cast: Prog; private earth: Record<'real' | 'holo', Prog>; private flat: Record<'real' | 'holo', Prog>; private line: Prog; private sky: Prog; private wall: Prog; private none: WebGLVertexArrayObject;
  private glyphs: WebGLTexture; private signs: WebGLTexture; private tints = tintsOf(); private specks: WebGLTexture;
  private scenes: (Scene | undefined)[] = [];
  private hot = new Set<number>();
  private vp: Mat = new Float32Array(16); private raf = 0; private last = 0; private pace = new Pace(); private off: (() => void)[] = []; private seen = true; private steerBy = [0, 0];
  private reel: Shot[] = []; private shot = -1; private shotAt = 0; private round = 0; private cam: DroneView | null = null; private rest = 0; private mix: Dissolve; /** Seconds since the last cut. */ private cut = 9; private calm = 0; /** What the shadows on the card were drawn for. */ private cast_ = '';
 

  constructor(private cv: HTMLCanvasElement, private opt: MapOptions) {
    const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    this.gl = gl; this.look = opt.look;
    this.film = new Film(gl); this.glow = new Glow(gl, true); this.shadow = new Shadow(gl, 2048); this.mix = new Dissolve(gl); this.none = gl.createVertexArray()!;
    this.glyphs = glyphStrip(gl); this.specks = noise(gl);
    const rows = Math.max(8, Math.ceil(CAMPS.length / 5));
    this.signs = painted(gl, 2048, rows * 80, (c) => CAMPS.forEach((k, i) => { const x = (i % 5) * 409.6 + 204.8, y = Math.floor(i / 5) * 80 + 41; c.font = '600 46px Inter,system-ui,sans-serif'; c.fillText(`${k.code}  ${COUNTRIES[countryOf(i)].name[0].split(',')[0]}`, x, y, 390); }));
    const vs = `${INST}uniform mat4 VP;uniform float on[${MOST}],grow;GROW out vec3 vN,vL,vW,vM;flat out vec4 vI;flat out vec3 vK;
void main(){vec3 q=p;q.y*=UP;vW=stand(q);vN=turn(n);vL=p;vM=n;vI=id;vK=vec3(k.x,on[int(sc.w+1.5)],sc.w);gl_Position=VP*vec4(vW,1.);}`;
    const DIG = `float label(){int m=int(vK.x+.5);if(vI.x<.5||m!=1)return 0.;float s=sign(vL.z);vec2 q;
  // The number stands on the two slopes over the long sides.
  bool mina=peak>.5;float a=mina?2.35:2.7,h=mina?1.7:3.;q=vec2(vL.x*s,(a-abs(vL.z))/h*1.05);q.x/=h;if(mina&&abs(vL.x)>abs(vL.z))return 0.;return number(vI.x,q);}`;
    this.solid = {
      real: program(gl, vs.replace('GROW', '').replace('UP', '1.'), `in vec3 vN,vL,vW,vM;flat in vec4 vI;flat in vec3 vK;out vec4 o;uniform vec3 kinds[6],SUN;uniform float act,hov,T,peak;uniform sampler2D signs;${PAINT}${SHADE}${NUMBER}${AIR}${DIG}
void main(){int m=int(vK.x+.5);vec3 N=normalize(vN),V=normalize(eye-vW);if(dot(N,V)<0.)N=-N;vec4 p=paint(m,vL,N);vec3 c=p.rgb;float e=p.w;int kd=int(vI.y+.5);
  if(m==2){c=vI.y<.5?vec3(.62,.6,.55):kinds[kd];}
  if(vI.y>4.5&&vI.y<5.5&&(m<3))c=mix(c,vec3(.33,.36,.4),.75);
  if(vI.w>.5&&(m==0||m==1||m==2)){c=mix(c,vec3(.60,.012,.022),.93);e+=.08+.05*sin(T*3.);}
  if(m==25){vec2 u=vec2((vL.x*sign(vM.z)+3.)/6.,(5.15-vL.y)/.9);float i=vI.x-1.;vec2 t=(vec2(mod(i,5.),floor(i/5.))+clamp(u,.01,.99))/vec2(5.,${rows}.);c=mix(vec3(.01,.03,.06),vec3(.75,.93,1.),texture(signs,t).r);e=1.1;}
  float d=label();vec3 ink=vI.y<.5?vec3(.05,.07,.1):kinds[kd]*.35;if(vI.w>.5)ink=vec3(1.);c=mix(c,ink,d*.95);if(m==1&&peak<.5&&vI.y<5.5&&vI.z>=0.){float sx=abs(fract(vL.x/5.+.5)-.5)*5.,pw=fwidth(vL.x);c*=1.-.22*smoothstep(.06+pw,.02,sx)*clamp(.12/pw,0.,1.);}if(m==0&&vI.z>=0.)c*=.9+.1*smoothstep(0.,.5,vL.y);
  float s=dot(N,SUN),lit=max(s,0.)*shade(vW,N);
  // Cloth lets part of the light through.
  float thin=(m==0||m==1||m==24)?.16*max(-s,0.)+.05:0.;
  vec3 k=c*(vec3(1.30,1.10,.86)*(lit*(vI.z>=0.?.98:1.2)+thin)+mix(vec3(.20,.17,.14),vec3(.27,.34,.45),N.y*.5+.5)*(.62+.38*smoothstep(-.2,2.2,vL.y)))+c*e;
  if(m==0&&vI.z>=0.)k+=vec3(1.,.62,.28)*.035*smoothstep(3.,.4,vL.y);
  if(vI.z>=0.&&abs(vI.z-hov)<.5)k=k*1.12+vec3(.03,.12,.17);
  if(vK.y<.5)k=mix(vec3(dot(k,vec3(.3,.5,.2)))*vec3(.8,.9,1.05),k,.5)*.62;
  if(vI.z<-1.5)k*=.62;
  o=vec4(air(k,vW),1.);}`),
      holo: program(gl, vs.replace('GROW', SWEEP).replace('UP', 'max(smoothstep(0.,1.,(boot-length(at.xz-C))/(R*.12)),rest)'), `in vec3 vN,vL,vW,vM;flat in vec4 vI;flat in vec3 vK;layout(location=0) out vec4 o;layout(location=1) out vec4 s;uniform vec3 kinds[6];uniform float act,hov,T,peak,plain,haze;uniform vec3 eye;uniform sampler2D signs;${SWEEP}${LIT}${NUMBER}${DIG}
void main(){int m=int(vK.x+.5);vec3 N=normalize(vN),d=eye-vW,V=normalize(d);float D=length(d);if(dot(N,V)<0.)N=-N;int kd=int(vI.y+.5);bool own=vI.z>=0.,hot=vI.w>.5;
  float lightOn=max(wave(vW.xz),rest*.55),g=sweep(vW.xz),f=front(vW.xz),near=smoothstep(260.,20.,D),on=vK.y>.5?1.:own?.4:.6;
  vec3 t=hot?vec3(1.,.16,.22):own?kinds[kd]:vec3(.16,.42,.58);
  float tone=own?(vI.y<.5?1.:1.25):.8;if(m==4||m==5)tone*=.35;if(m==2)tone*=vI.y<.5?1.2:2.2;if(m==21)tone*=.4;
  vec3 c=lit(t,N,V,tone,vW.y,near)*(plain>.5?.32:1.55)*(own?1.35:1.);
  if(own)c+=t*(plain>.5?.012:.035)*(1.+3.*g);
  if(!own&&vI.z<-1.5)c*=.55;
  if(m==25){vec2 u=vec2((vL.x*sign(vM.z)+3.)/6.,(5.15-vL.y)/.9);float i=vI.x-1.;vec2 q=(vec2(mod(i,5.),floor(i/5.))+clamp(u,.01,.99))/vec2(5.,${rows}.);c=vec3(.55,.93,1.)*texture(signs,q).r*1.3+vec3(.01,.04,.06);}
  if(m==13)c+=vec3(1.,.8,.5)*.8;
  float n=label();c+=(hot?vec3(1.,.8,.82):vec3(.8,.97,1.))*n*(.75+.6*g)*smoothstep(480.,150.,D);
  if(own&&abs(vI.z-hov)<.5)c+=vec3(.12,.34,.4);
  c*=on;c=(c+t*g*.05*(own?1.:.25))*lightOn+vec3(.16,.7,1.)*f*(own?.35:.08)*lightOn;c*=exp(-max(D-haze,0.)/(haze*2.2));
  float ed=(own?.85:.3)*on*lightOn*(1.+.8*g)*smoothstep(haze*1.25,haze*.2,D);if(plain>.5)ed*=1.35;
  o=vec4(c,1.);s=vec4(N.x*.5+.5,N.z*.5+.5,(hot?-.2:.2)*ed+.5,1.);}`),
    };
    this.cast = program(gl, `${INST}uniform mat4 VP;void main(){gl_Position=VP*vec4(stand(p),1.);}`, 'out vec4 o;void main(){o=vec4(1.);}');
    const ev = 'layout(location=0) in vec3 p;layout(location=1) in vec3 n;uniform mat4 VP;out vec3 w,N0;void main(){w=p;N0=n;gl_Position=VP*vec4(p,1.);}';
    this.earth = {
      real: program(gl, ev, `in vec3 w,N0;out vec4 o;uniform vec3 SUN;uniform vec4 land;${PAINT}${SHADE}${AIR}
void main(){vec3 N=normalize(N0);float sl=1.-N.y,px=length(fwidth(w.xz)),g1=grain(w.xz*.013),g2=mix(grain(w.xz*.11),.5,smoothstep(2.,6.,px)),g3=mix(grain(w.xz*1.3),.5,smoothstep(.2,.7,px));
  float rock=smoothstep(.018,.085,sl+(g1-.5)*.03);
  // Finer relief than the survey grid has, on the rock only.
  vec2 e=vec2(2.5,0.);float b=grain(w.xz*.05)*9.;vec3 M=normalize(N+rock*vec3(b-grain((w.xz+e.xy)*.05)*9.,0.,b-grain((w.xz+e.yx)*.05)*9.)*.42*(1.-.75*smoothstep(2.,8.,px)));
  vec3 dust=mix(vec3(.235,.205,.17),vec3(.31,.275,.23),g1)*(.86+.2*g2+.1*g3),stone=mix(vec3(.135,.108,.088),vec3(.255,.205,.165),g2*.7+g1*.4)*(.8+.35*g3);
  vec3 c=mix(dust,stone,rock);float s=max(dot(M,SUN),0.)*shade(w,N);
  // The survey ends in haze, not in an edge.
  vec2 rim=min(w.xz-land.xy,land.zw-w.xz);o=vec4(mix(vec3(.21,.17,.145),air(c*(vec3(1.34,1.10,.80)*s*1.25+vec3(.22,.27,.36)*(.55+.3*N.y)),w),smoothstep(0.,650.,min(rim.x,rim.y))),1.);}`),
      holo: program(gl, ev, `in vec3 w,N0;out vec4 o;uniform vec3 eye;uniform float haze;${SWEEP}
float ln(float v,float t){float f=fwidth(v);float d=abs(fract(v-.5)-.5);return (1.-smoothstep(0.,1.,d/max(f,1e-5)-t))*clamp(1.4-f*2.2,0.,1.);}
void main(){vec2 d=w.xz-C;float r=length(d),g=sweep(w.xz),on=max(wave(w.xz),rest*.5),D=length(w-eye),fog=exp(-max(D-haze*.5,0.)/(haze*1.5));vec3 N=normalize(N0),c=vec3(.003,.0075,.014);
  float inr=1.-smoothstep(R,R*1.01,r),hills=smoothstep(.02,.12,1.-N.y);
  float grid=max(ln(d.x/100.,0.),ln(d.y/100.,0.)),fine=max(ln(d.x/10.,0.),ln(d.y/10.,0.))*exp(-D*.004);c+=vec3(.03,.14,.2)*(grid*.35+fine*.12)*(.35+.6*g)*inr*fog;
  float sun=max(dot(N,normalize(vec3(-.62,.5,.6))),0.);
  c+=vec3(.010,.052,.078)*(sun*sun*1.6+.1)*hills*on*fog;
  c+=vec3(.05,.42,.62)*ln(w.y/10.,0.)*(.05+.95*hills)*(.16+.35*g)*on*fog;
  c+=vec3(.05,.42,.62)*ln(w.y/2.,0.)*hills*.16*on*exp(-D*.0016);
  c+=vec3(.07,.6,.85)*ln(w.y/50.,.25)*hills*.34*on*fog;
  c+=vec3(.03,.34,.5)*ln(r/500.,.1)*(.6+g)*inr*on;
  c+=vec3(.012,.09,.135)*g*inr*on;
  float t=mod(S-atan(d.x,-d.y),6.28318);c+=vec3(.25,.85,1.)*exp(-t*r*.09)*inr*on*(1.-still)*(1.-close)*.55*smoothstep(10.,120.,r);
  c+=vec3(.16,.7,1.)*front(w.xz)*(.14+.5*grid+.6*hills*ln(w.y/10.,0.));
  o=vec4(c,1.);}`),
    };
    const fv = 'layout(location=0) in vec3 p;layout(location=1) in vec4 q;uniform mat4 VP;out vec3 w;out vec2 u;flat out vec2 k;void main(){w=p;u=q.xy;k=q.zw;gl_Position=VP*vec4(p,1.);}';
    this.flat = {
      real: program(gl, fv, `in vec3 w;in vec2 u;flat in vec2 k;out vec4 o;uniform vec3 SUN;uniform float on[${MOST}];${PAINT}${SHADE}${AIR}
void main(){vec3 c;float g=grain(w.xz*.9),f=1.;
  if(k.x>9.5){ // Ground of a camp: turf in the lanes.
    c=mix(vec3(.075,.135,.06),vec3(.115,.185,.08),grain(w.xz*2.4))*(.85+.3*grain(w.xz*.12));if(on[min(int(k.y+1.5),${MOST - 1})]<.5)f=.5;}
  else if(k.x<2.5){c=mix(vec3(.082,.084,.09),vec3(.115,.115,.118),g);float a=abs(u.x)*k.y*.5,edge=k.y*.5-a,px=fwidth(u.x*k.y*.5);
    float mark=0.;if(k.x<1.5){mark=smoothstep(.12+px,.10,abs(edge-.45));float l=abs(mod(a+1.75,3.5)-1.75);mark=max(mark,smoothstep(.09+px,.07,l)*step(a,k.y*.5-1.2)*step(.5,fract(u.y/9.)));}
    c=mix(c,vec3(.62,.62,.6),mark*.75*clamp(.35/px,0.,1.));}
  else if(k.x<3.5)c=mix(vec3(.235,.225,.21),vec3(.29,.28,.26),g)*(1.-.12*step(.47,abs(fract(u.y/2.4)-.5)));
  else{c=vec3(.3,.31,.33);float a=abs(u.x)*k.y*.5;c=mix(c,vec3(.5),smoothstep(.2,.1,abs(abs(a-2.2)-.75)));}
  vec3 N=vec3(0,1,0);float s=max(SUN.y,0.)*shade(w,N);o=vec4(air(c*(vec3(1.34,1.10,.80)*s*1.3+vec3(.24,.30,.40)*.85)*f,w),1.);}`),
      holo: program(gl, fv, `in vec3 w;in vec2 u;flat in vec2 k;out vec4 o;uniform vec3 eye;uniform float haze,on[${MOST}],plain;${SWEEP}
void main(){float D=length(w-eye),v=max(wave(w.xz),rest*.5),g=sweep(w.xz),fog=exp(-max(D-haze*.6,0.)/(haze*1.6));vec3 c=vec3(0.);
  if(k.x>9.5){float s=on[min(int(k.y+1.5),${MOST - 1})]>.5?1.:.3;c=vec3(.012,.075,.105)*(1.1+2.2*g)*s*(plain>.5?.8:1.3);}
  else{float x=abs(u.x),px=fwidth(u.x),e=smoothstep(1.-px*2.6,1.-px*1.2,x)*clamp(.22/px,.12,1.);float hot=k.x<.5?1.:k.x<1.5?.75:k.x<2.5?.42:k.x<3.5?.3:.9;
    c=vec3(.009,.042,.062)*(1.+g)+vec3(.12,.52,.82)*e*(.5+.8*g)*hot;if(k.x>3.5)c+=vec3(.35,.8,1.)*smoothstep(.1,0.,abs(x-.35))*.25;
    if(k.x<1.5)c+=vec3(.1,.4,.6)*smoothstep(px*1.5,0.,x)*step(.5,fract(u.y/16.))*.5*clamp(.1/px,0.,1.);}
  o=vec4((c*v+vec3(.16,.7,1.)*front(w.xz)*.12)*fog,1.);}`),
    };
    this.line = program(gl, `${LINE_IN}${SWEEP}uniform float on[${MOST}],real,T,haze,arabic;uniform vec3 eye,tints[${MOST - 1}];out vec4 vc;${LINE_FN}
void main(){vec3 p=a,q=b;vec2 c=(p.xz+q.xz)*.5;float w=mix(max(wave(c),rest*.55),1.,real),g=real>.5?0.:sweep(c),al=1.,wd=1.5,D=length(vec3(c.x,p.y,c.y)-eye);vec3 col=vec3(.3,.78,1.);
  if(m.x<.5){int i=int(m.y+.5);bool s=on[min(int(m.y+1.5),${MOST - 1})]>.5;vec3 t=m.y<0.?vec3(.5):tints[min(i,${MOST - 2})];col=real>.5?t:mix(vec3(.3,.82,1.),vec3(.7,.97,1.),.3);al=(s?1.:.28)*(real>.5?.62:.85+.6*g);wd=s?2.1:1.2;}
  else if(m.x<1.5){col=vec3(.26,.72,.95);al=real>.5?0.:.55+.6*g;wd=1.2;}
  else {col=vec3(1.,.13,.2);float y=(gl_VertexID&1)==0?a.y-m.z:b.y-m.z;al=1.05*(1.-y/m.w);wd=2.2;}
  al=al*w+front(c)*(1.-real)*w;vc=vec4(col,al);line(p,q,wd);}`, LINE_FS);
    this.wall = program(gl, `uniform mat4 VP;uniform float at,power,R,y0;uniform vec2 C;out float h,a;void main(){float t=float(gl_VertexID>>1)/160.*6.28319;h=float(gl_VertexID&1);a=t;gl_Position=VP*vec4(C.x+sin(t)*at,y0-20.+h*R*(.06+power*.07),C.y+cos(t)*at,1.);}`, 'in float h,a;out vec4 o;uniform float power;void main(){float k=pow(1.-h,2.4)*(.55+.45*step(.35,fract(a*57.29578)))+.7*exp(-h*22.);o=vec4(vec3(.22,.78,1.)*k*power*.5,1.);}');
    this.sky = program(gl, 'uniform vec3 fx,fy,fz;out vec3 r;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;r=fz+fx*p.x+fy*p.y;gl_Position=vec4(p,1.,1.);}', `in vec3 r;out vec4 o;uniform vec3 SUN;void main(){vec3 d=normalize(r);float y=d.y;vec3 c=mix(vec3(.21,.17,.145),vec3(.10,.125,.17),smoothstep(-.02,.16,y));c=mix(c,vec3(.03,.045,.08),smoothstep(.1,.6,y));float s=max(dot(d,SUN),0.);c+=vec3(1.,.55,.25)*(pow(s,8.)*.10+pow(s,60.)*.2);o=vec4(c,1.);}`);
    this.listen();
    if (opt.still) { this.boot = BOOT; this.t = 1; }
    this.raf = requestAnimationFrame(this.tick);
  }

  /* ---------- buffers ---------- */
  private vao(data: Float32Array, sizes: number[]) {
    const { gl } = this, vao = gl.createVertexArray()!; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const st = sizes.reduce((a, b) => a + b, 0) * 4; let at = 0; sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, st, at); at += n * 4; });
    return vao;
  }
  private batch(mesh: Float32Array, inst: number[], kind: Batch['kind']): Batch {
    const { gl } = this, vao = this.vao(mesh, [3, 3, 2]), data = new Float32Array(inst), buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(3 + i); gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(3 + i, 1); }
    gl.bindVertexArray(null);
    return { vao, n: mesh.length / STRIDE, count: data.length / 12, inst: buf, data, kind };
  }
  private scene(s: number): Scene {
    if (this.scenes[s]) return this.scenes[s]!;
    const { gl } = this, w = areaWorld(s), L = land(s), H = L.at, batches: Batch[] = [];
    // Tents: one batch for each type, near and far.
    const byType = new Map<string, number[]>(), tents: number[] = [];
    TENTS.forEach((t, i) => { if (t.sector !== s || t.loose) return; tents.push(i); const k = t.tpl?.id ?? `x${t.w}x${t.l}`; (byType.get(k) ?? byType.set(k, []).get(k)!).push(i); });
    byType.forEach((ids) => {
      const t0 = TENTS[ids[0]], t = t0.tpl ?? ({ id: 'A', kind: 'unassigned', w: t0.w, l: t0.l, wall_h: 3, ridge_h: 4.5, capacity: 0, items: [] } as Template);
      const inst = () => ids.flatMap((i) => { const q = TENTS[i]; return [q.x, floorOf(i), q.z, q.rot, q.number, KIND_ORDER.indexOf(q.kind), i, 0, 1, 1, 1, q.camp]; });
      batches.push(this.batch(mapTent(t), inst(), 'near'), this.batch(farTent(t.w, t.l, t.wall_h, topOf(t), !t.ridge_h), inst(), 'far'));
    });
    // Neighbours, as plain volumes: not part of the project.
    const nb = nearOf(s), other: number[] = [], tall: number[] = [];
    for (let i = 0; i < nb.length; i += 6) { const [x, z, a, b, r, h] = [nb[i] / 10, nb[i + 1] / 10, nb[i + 2] / 10, nb[i + 3] / 10, nb[i + 4] / 1000, nb[i + 5] / 10]; (h > 5 ? tall : other).push(x, H(x, z) + .1, z, r, 0, 9, -2, 0, a, h > 5 ? h / 3 : 1, b, -1); }
    batches.push(this.batch(farTent(1, 1, 3, 3.7, true, { wall: MAT.neighbour, roof: MAT.neighbour }), other, 'neighbour'));
    if (tall.length) batches.push(this.batch(farTent(1, 1, 3, 3.02, true, { wall: MAT.building, roof: MAT.building }), tall, 'neighbour'));
    const m = new Mesh(MAT.building);
    blocksOf(s).forEach((b) => { const p: [number, number][] = []; for (let i = 1; i < b.length; i += 2) p.push([b[i] / 10, b[i + 1] / 10]); if (p.length < 3) return; const cx = p.reduce((a, q) => a + q[0], 0) / p.length, cz = p.reduce((a, q) => a + q[1], 0) / p.length, y = H(cx, cz), h = y + (b[0] / 10 || 3.2); const e = ears(p); for (let i = 0; i < e.length; i += 6) m.tri([e[i], h, e[i + 1]], [e[i + 4], h, e[i + 5]], [e[i + 2], h, e[i + 3]], [0, 1, 0]); p.forEach((q, i) => { const r = p[(i + 1) % p.length], l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1; m.quad([q[0], y - 2, q[1]], [r[0], y - 2, r[1]], [r[0], h, r[1]], [q[0], h, q[1]], [(r[1] - q[1]) / l, 0, (q[0] - r[0]) / l]); }); });
    const one = [0, 0, 0, 0, 0, 9, -2, 0, 1, 1, 1, -1];
    batches.push(this.batch(m.array, one, 'neighbour'));
    // Gates: one for each camp, on its first parcel.
    const g = new Mesh(MAT.gate);
    for (const a of [-3.25, 2.75]) { g.box(a, 0, -.3, .5, 5.3, .6); g.use(MAT.metal).box(a - .05, 0, -.35, .6, .35, .7); g.use(MAT.gate); }
    g.box(-3.25, 5.2, -.35, 6.5, .22, .7, true); const plain = g.array; g.use(MAT.dark).box(-2.75, 4.2, -.2, 5.5, 1, .4, true); g.use(MAT.sign); g.quad([-2.75, 4.22, .21], [2.75, 4.22, .21], [2.75, 5.18, .21], [-2.75, 5.18, .21], [0, 0, 1]); g.quad([2.75, 4.22, -.21], [-2.75, 4.22, -.21], [-2.75, 5.18, -.21], [2.75, 5.18, -.21], [0, 0, -1]);
    for (const a of [-1, 1]) { g.use(MAT.metal).tube([a * 2.75, 3, 0], [a * 2.35, 3, .2], .04); g.use(MAT.dark); for (const z of [.14, .32]) for (let q = 0; q < 14; q++) { const f = (n: number): [number, number, number] => [a * 2.3 + Math.cos(n * .4488) * .34, 3 + Math.sin(n * .4488) * .34, z]; g.tube(f(q), f(q + 1), .018, 4); if (q % 2) g.tube(f(q), [a * 2.3, 3, z + .02], .008, 3); } g.tube([a * 2.3, 3, .1], [a * 2.3, 3, .3], .07, 8); g.use(MAT.steel); for (let q = 0; q < 3; q++) { const w = q * 2.094, c = Math.cos(w), s = Math.sin(w), e = Math.cos(w + .75), h = Math.sin(w + .75); g.tri([a * 2.3, 3, .22], [a * 2.3 + c * .3, 3 + s * .3, .2], [a * 2.3 + e * .3, 3 + h * .3, .26], [0, 0, 1]); } }
    const scr = new Mesh(MAT.metal); scr.tube([-4.5, 0, 0], [-4.5, 1.4, 0], .05); scr.use(MAT.dark).box(-5.25, 1.35, -.04, 1.5, .88, .08, true); scr.use(MAT.screen).quad([-5.22, 1.38, .045], [-3.78, 1.38, .045], [-3.78, 2.2, .045], [-5.22, 2.2, .045], [0, 0, 1]);
    const gates: number[] = [], more: number[] = [], screens: number[] = [];
    CAMPS.forEach((_, i) => { const r = gateOf(i, s); if (!r) return; const row = [r.x, H(r.x, r.z), r.z, r.rot, i + 1, 9, -1, 0, 1, 1, 1, i]; gates.push(...row); if (areaOf(i, s).camp_level.entrance_screen_65in) screens.push(...row); });
    CAMPS.forEach((_, i) => PARCELS.filter((q) => q.camp === i && q.sector === s).slice(1, areaOf(i, s).camp_level.gates).forEach((q) => { const r = gateAt(q); more.push(r.x, H(r.x, r.z), r.z, r.rot, i + 1, 9, -1, 0, 1, 1, 1, i); }));
    batches.push(this.batch(g.array, gates, 'rest')); if (more.length) batches.push(this.batch(plain, more, 'rest')); if (screens.length) batches.push(this.batch(scr.array, screens, 'rest'));
    // Shade, mist fans and lights in the lanes, laid out by the rules of the catalogue.
    const post = new Mesh(MAT.metal); post.tube([0, 0, 0], [0, 2.75, 0], .045, 7); post.tube([0, 2.55, 0], [.3, 2.55, 0], .03, 6); post.use(MAT.dark).tube([.3, 2.55, 0], [.44, 2.55, 0], .27, 12); post.use(MAT.white).box(-.07, .9, -.07, .14, .2, .14);
    const lamp = new Mesh(MAT.lamp); lamp.box(-.13, 2.86, -.13, .26, .05, .26, true);
    CAMPS.forEach((_, i) => {
      const k = kitOf(i, s), sh = new Mesh(MAT.shade), mist: number[] = [], led: number[] = []; if (!k) return;
      for (let j = 0; j < k.shade.length; j += 6) { const q = [0, 2, 4].map((o) => { const x = k.shade[j + o] / 10, z = k.shade[j + o + 1] / 10; return [x, H(x, z) + 2.95, z] as [number, number, number]; }); sh.tri(q[0], q[1], q[2], [0, 1, 0]); }
      for (let j = 0; j < k.mist.length; j += 2) { const x = k.mist[j] / 10, z = k.mist[j + 1] / 10; mist.push(x, H(x, z), z, x, 0, 9, -1, 0, 1, 1, 1, i); }
      for (let j = 0; j < k.led.length; j += 2) { const x = k.led[j] / 10, z = k.led[j + 1] / 10; led.push(x, H(x, z), z, 0, 0, 9, -1, 0, 1, 1, 1, i); }
      for (const b of [this.batch(sh.array, [...one.slice(0, 6), -1, 0, 1, 1, 1, i], 'kit'), this.batch(post.array, mist, 'kit'), this.batch(lamp.array, led, 'kit')]) batches.push({ ...b, camp: i });
    });

    // Terrain.
    const { x: X0, z: Z0, s: S, nx, nz, h } = L.grid, v = new Float32Array(nx * nz * 6), ix = new Uint32Array((nx - 1) * (nz - 1) * 6); let o = 0;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = h[j * nx + Math.max(0, i - 1)] - h[j * nx + Math.min(nx - 1, i + 1)], b = h[Math.max(0, j - 1) * nx + i] - h[Math.min(nz - 1, j + 1) * nx + i], l = Math.hypot(a, 2 * S, b); v.set([X0 + i * S, h[j * nx + i], Z0 + j * S, a / l, 2 * S / l, b / l], (j * nx + i) * 6); }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; ix.set([a, a + nx, a + 1, a + 1, a + nx, a + nx + 1], o); o += 6; }
    const ev = this.vao(v, [3, 3]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); gl.bindVertexArray(null);
    // Roads as ribbons, and the ground of the camps.
    const f: number[] = [];
    [...w.roads].sort((a, b) => b[0] - a[0]).forEach(([cls, wd, pts]) => {
      const p = shorts(pts), n = p.length / 3, at: number[][] = []; let run = 0;
      for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = p[b * 3] - p[a * 3], dz = p[b * 3 + 1] - p[a * 3 + 1], l = Math.hypot(dx, dz) || 1, x = p[i * 3] / 10, z = p[i * 3 + 1] / 10, u = p[i * 3 + 2] / 10; if (i) run += Math.hypot(x - p[i * 3 - 3] / 10, z - p[i * 3 - 2] / 10); const ox = -dz / l * wd / 2, oz = dx / l * wd / 2, lift = .5 - cls * .07 + u; at.push([x + ox, Math.max(H(x + ox, z + oz), H(x, z) - .4) + lift, z + oz, x - ox, Math.max(H(x - ox, z - oz), H(x, z) - .4) + lift, z - oz, run]); }
      for (let i = 0; i + 1 < n; i++) { const a = at[i], b = at[i + 1], A = [a[0], a[1], a[2], 1, a[6], cls, wd], B = [a[3], a[4], a[5], -1, a[6], cls, wd], C = [b[0], b[1], b[2], 1, b[6], cls, wd], D = [b[3], b[4], b[5], -1, b[6], cls, wd]; f.push(...A, ...C, ...B, ...B, ...C, ...D); }
    });
    PARCELS.forEach((p) => { if (p.sector !== s) return; const t = split(p.entered ? ears(p.ring.filter((b, i, r) => { const a = r[(i + r.length - 1) % r.length], c = r[(i + 1) % r.length]; return Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) > .02 * Math.hypot(c[0] - a[0], c[1] - a[1]); })) : w.ground[p.id].map((q) => q / 10), 12); for (let i = 0; i < t.length; i += 2) f.push(t[i], H(t[i], t[i + 1]) + .55, t[i + 1], 0, 0, 10, p.camp); });
    const flat = { vao: this.vao(new Float32Array(f), [3, 4]), n: f.length / 7 }; gl.bindVertexArray(null);
    return (this.scenes[s] = { batches, earth: { vao: ev, n: ix.length }, flat, lines: new Lines(gl), tents });
  }
  /** Outlines of the camps, the scale of the radar, and a beam over every tent with an issue. */
  private marks(s: number) {
    const sc = this.scene(s), H = land(s).at, out: number[] = [], V = VIEW[s];
    const seg = (a: V3, b: V3, ...m: number[]) => { out.push(...a, ...b, ...m); };
    PARCELS.forEach((p) => { if (p.sector !== s) return; [p.ring, ...p.holes].forEach((r) => r.forEach((a, i) => { const b = r[(i + 1) % r.length], n = Math.max(1, Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) / 12)); for (let k = 0; k < n; k++) { const q = (t: number): V3 => { const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; return [x, H(x, z) + .9, z]; }; seg(q(k / n), q((k + 1) / n), 0, p.camp, 0, 0); } })); });
    const at = (deg: number, r: number): V3 => { const a = deg * Math.PI / 180, x = V.x + Math.sin(a) * r, z = V.z - Math.cos(a) * r; return [x, Math.min(H(x, z), 60) + 4, z]; }, R = V.r, u = R / 100;
    for (let k = 0; k < 360; k++) {
      seg(at(k, R + (k % 10 ? k % 5 ? 1.3 : 1.9 : 2.7) * u), at(k, R + .4 * u), 1, 0, 0, 0); seg(at(k, R), at(k + 1, R), 1, 0, 0, 0);
      if (k % 30 === 0) { const a = k * Math.PI / 180, co = Math.cos(a), si = Math.sin(a), [ox, oy, oz] = at(k, R + 5.4 * u); strokes(this.ar ? String(k).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]) : String(k), 2.9 * u, (x0, y0, x1, y1) => { const p = (a1: number, b1: number): V3 => [ox + a1 * co + b1 * si, oy, oz + a1 * si - b1 * co]; seg(p(x0, y0), p(x1, y1), 1, 0, 0, 0); }); }
    }
    this.hot.forEach((i) => { const t = TENTS[i]; if (t.sector !== s || t.loose) return; const y = floorOf(i) + 4.6; const h = 70; for (let k = 0; k < 6; k++) seg([t.x, y + k * h / 6, t.z], [t.x, y + (k + 1) * h / 6, t.z], 2, 0, y, h); });
    sc.lines.set(out);
  }

  setData(hot: readonly number[], ar: boolean) {
    this.hot = new Set(hot); this.ar = ar;
    this.scenes.forEach((s, i) => { if (s) this.dress(i); });
  }
  private dress(s: number) {
    const { gl } = this;
    this.scene(s).batches.forEach((b) => { if (b.kind !== 'near' && b.kind !== 'far') return; for (let i = 0; i < b.count; i++) b.data![i * 12 + 7] = this.hot.has(b.data![i * 12 + 6]) ? 1 : 0; gl.bindBuffer(gl.ARRAY_BUFFER, b.inst!); gl.bufferData(gl.ARRAY_BUFFER, b.data!, gl.DYNAMIC_DRAW); });
    this.marks(s);
  }

  /* ---------- camera ---------- */
  power(sector: number) { const first = !this.scenes[sector]; this.sector = sector; this.scene(sector); if (first) this.dress(sector); this.boot = this.opt.still ? BOOT : 0; this.rest = 0; this.reel = []; this.shot = -1; this.round = 0; this.drawn = null; const V = VIEW[sector]; Object.assign(this.pose, { x: V.x, z: V.z, d: V.r * 2.6, yaw: -.5, pitch: 1.2 }); }
  setLook(l: Look) {
    if (l === this.look) return;
    // The old look melts into the new one.
    if (this.drawn && !this.opt.still) { this.paint(); this.mix.keep(this.cv.width, this.cv.height); this.kept = false; this.cut = 0; }
    this.look = l; if (l !== 'real' && !this.opt.still) { this.boot = 0; this.rest = .35; }
  }
  go(mode: Mode, country: number, camp: number, act: number) {
    Object.assign(this, { mode, country, camp }); if (mode !== 'auto') { this.act = mode === 'target' ? act : -1; this.cam = null; }
    this.reel = []; this.shot = -1; this.idle = 0; this.kept = false; this.aim();
  }
  /** Hands the camera to a film; null gives it back. */
  fly(v: DroneView | null) { this.cam = v; }
  /** Builds the lights up again from the middle; the rest stays visible as far as `rest` says. */
  surge(rest: number) { if (!this.opt.still) { this.boot = 0; this.rest = rest; } }
  /** Camps that are lit while the user chooses them; null follows the country and camp in view. */
  chosen: ReadonlySet<number> | null = null;
  /** Turns the camera to a tent. */
  private aim() {
    const g = this.goal, s = this.sector;
    if (this.mode === 'target' && this.act >= 0) { const t = TENTS[this.act]; Object.assign(g, { x: t.x, z: t.z, d: t.w > 10 ? 88 : 60, pitch: .62, yaw: -.55 }); return; }
    if (this.mode === 'street') { const c = this.camp >= 0 ? this.camp : (this.country >= 0 ? campsIn(s, this.country)[0] : campsIn(s).includes([17, 10][s]) ? [17, 10][s] : campsIn(s)[0]), q = gateOf(c, s) ?? { ...VIEW[s], rot: 0 }; const n = [-Math.sin(q.rot), Math.cos(q.rot)]; Object.assign(g, { x: q.x - n[0] * 4, z: q.z - n[1] * 4, d: 25, pitch: .1, yaw: Math.atan2(n[0], n[1]) + .32 }); return; }
    if (this.mode === 'hill') { const { from: [x, up, z], to: [tx, tz] } = HILL[s], H = land(s).at, e = H(x, z) + up, ty = H(tx, tz) + 2, dx = x - tx, dy = e - ty, dz = z - tz, d = Math.hypot(dx, dy, dz); Object.assign(g, { x: tx, z: tz, d, pitch: Math.asin(dy / d), yaw: Math.atan2(dx, dz) }); return; }
    Object.assign(g, this.frameAll(this.mode === 'top'));
  }
  /** The camera that shows everything selected: the sector, the camps of a country, or one camp. */
  private frameAll(top: boolean): Pose {
    const s = this.sector, V = VIEW[s], H = land(s).at, camps = this.camp >= 0 ? [this.camp] : this.country >= 0 ? campsIn(s, this.country) : null, fov = Math.tan(.31), wide = fov * this.w / this.h;
    if (top && !camps) return { x: V.x, z: V.z, d: V.r * 3.9, pitch: 1.553, yaw: 0 };
    const spots = PARCELS.filter((p) => p.sector === s && (!camps || camps.includes(p.camp))).flatMap((p) => p.ring.filter((_, i) => i % 3 === 0).map(([x, z]): V3 => [x, H(x, z), z]));
    const pose: Pose = { x: V.x, z: V.z, d: V.r * 2, pitch: top ? 1.553 : camps ? .74 : .92, yaw: top ? 0 : s ? -.2 : -.35 }, sp = Math.sin(pose.pitch), cp = Math.cos(pose.pitch);
    // Every camp stays between the lists, the title and the figures, all the while the drone turns round the map.
    for (let i = 0; i < 24; i++) {
      let [l, r, b, t] = [1e9, -1e9, 1e9, -1e9]; const y0 = H(pose.x, pose.z) + 2;
      for (const yaw of top ? [0] : [pose.yaw, pose.yaw + TURNED / 2, pose.yaw + TURNED]) { const si = Math.sin(yaw), co = Math.cos(yaw); for (const [x, y, z] of spots) { const dx = x - pose.x, dz = z - pose.z, dy = y - y0, side = dx * co - dz * si, on = dx * si + dz * co, far = Math.max(1, pose.d - on * cp - dy * sp), u = side / far / wide, v = (dy * cp - on * sp) / far / fov; l = Math.min(l, u); r = Math.max(r, u); b = Math.min(b, v); t = Math.max(t, v); } }
      const yaw = pose.yaw + (top ? 0 : TURNED / 2), move = ((l + r) / 2 - .01) * pose.d * wide, up = ((b + t) / 2 - .1) * pose.d * fov / sp;
      pose.x += move * Math.cos(yaw) - up * Math.sin(yaw); pose.z += -move * Math.sin(yaw) - up * Math.cos(yaw);
      pose.d = Math.max(150, pose.d * (.3 + .7 * Math.max((r - l) / 1.06, (t - b) / 1.36)));
    }
    return pose;
  }
  /** Place on the map, from -1 to 1 in each direction, and a way to set it. */
  panned(): [number, number] { const V = VIEW[this.sector]; return [(this.pose.x - V.x) / V.r, (V.z - this.pose.z) / V.r]; }
  pan(x: number | null, y: number | null) { const V = VIEW[this.sector]; this.idle = -6; if (x !== null) this.goal.x = V.x + x * V.r; if (y !== null) this.goal.z = V.z - y * V.r; }
  steer(x: number, z: number) { this.steerBy = [x, z]; }
  private listen() {
    const { cv } = this, on = <K extends keyof HTMLElementEventMap>(k: K, f: (e: HTMLElementEventMap[K]) => void) => { cv.addEventListener(k, f, { passive: false }); this.off.push(() => cv.removeEventListener(k, f)); };
    let from: [number, number] | null = null, moved = 0;
    on('pointerdown', (e) => { from = [e.clientX, e.clientY]; moved = 0; cv.setPointerCapture(e.pointerId); });
    on('pointermove', (e) => {
      if (!from) { const h = this.pick(e); if (h !== this.hover) { this.hover = h; cv.style.cursor = h >= 0 ? 'pointer' : 'grab'; this.opt.onHover(h); } return; }
      const dx = e.clientX - from[0], dy = e.clientY - from[1]; moved += Math.abs(dx) + Math.abs(dy); from = [e.clientX, e.clientY]; if (moved < 5) return; this.idle = -6;
      if (e.shiftKey || e.buttons === 2 || this.mode === 'top') this.move(-dx * this.pose.d * .0011, dy * this.pose.d * .0011); else { this.goal.yaw -= dx * .0042; this.goal.pitch = Math.max(.06, Math.min(1.553, this.goal.pitch + dy * .0036)); }
    });
    on('pointerup', (e) => { if (from && moved < 5) { const h = this.pick(e); if (h >= 0) this.opt.onPick(h); } from = null; });
    on('pointercancel', () => { from = null; }); on('pointerleave', () => { if (!from && this.hover >= 0) { this.hover = -1; this.opt.onHover(-1); } }); on('contextmenu', (e) => e.preventDefault());
    on('wheel', (e) => { e.preventDefault(); this.goal.d = Math.max(14, Math.min(VIEW[this.sector].r * 4.2, this.goal.d * Math.exp(e.deltaY * .0012))); this.idle = -6; });
    const io = new IntersectionObserver((x) => { this.seen = x[x.length - 1].isIntersecting; }); io.observe(cv); this.off.push(() => io.disconnect());
  }
  private move(right: number, fwd: number) { const s = Math.sin(this.goal.yaw), c = Math.cos(this.goal.yaw), V = VIEW[this.sector]; this.goal.x = Math.max(V.x - V.r, Math.min(V.x + V.r, this.goal.x + right * c - fwd * s)); this.goal.z = Math.max(V.z - V.r, Math.min(V.z + V.r, this.goal.z - right * s - fwd * c)); }
  private pick(e: MouseEvent) {
    if (this.pose.d > 1500) return -1;
    const b = this.cv.getBoundingClientRect(), mx = (e.clientX - b.left) / b.width * this.w, my = (e.clientY - b.top) / b.height * this.h; let best = -1, near = 1;
    for (const i of this.scene(this.sector).tents) { const t = TENTS[i], y = floorOf(i), p = this.project(t.x, y + 2.4, t.z); if (!p) continue; const q = Math.max(5, Math.min(t.w, t.l) * .62 * this.h / (2 * Math.tan(.31) * p[2])), k = Math.hypot(p[0] - mx, p[1] - my) / q; if (k < near) { near = k; best = i; } }
    return best;
  }
  /** Size of the picture on the page, read once a frame: every other read would make the browser lay the page out again. */
  w = 1; h = 1; private sharp = 1;
  private measure() { const { cv } = this; this.w = cv.clientWidth || 1; this.h = cv.clientHeight || 1; this.sharp = this.pace.sharpness(this.w, this.h, cv.getBoundingClientRect().width / this.w || 1); }
  project(x: number, y: number, z: number): V3 | null { const m = this.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (w < .3) return null; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5) * this.w, (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5) * this.h, w]; }
  ground(x: number, z: number) { return land(this.sector).at(x, z); }
  get bearing() { return ((this.t / TURN) * 360) % 360; }
  /** The wave of light runs over the camps. */
  get lighting() { return this.look !== 'real' && this.boot < BOOT * .6; }

  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick);
    if (this.pace.skip(now)) return;
    const dt = this.pace.step((now - (this.last || now)) / 1000); this.last = now;
    // The place editor covers the whole screen.
    if (this.seen && !this.paused && !document.hidden && !document.querySelector('.pl-window')) this.frame(dt);
  };
  /** Stops the clock; frames are then drawn by calling frame(). */
  hold() { cancelAnimationFrame(this.raf); }
  frame(dt: number) {
    this.measure(); this.t += dt; this.idle += dt; this.cut += dt;
    this.boot = Math.min(BOOT, this.boot + dt * (this.rest > 0 && this.boot > 0 ? .62 : 1)); if (this.boot >= BOOT) this.rest = 0;
    this.calm = this.mode === 'auto' ? 0 : this.calm + dt;
    if (this.steerBy[0] || this.steerBy[1]) { this.idle = -6; this.move(this.steerBy[0] * this.pose.d * dt * .7, this.steerBy[1] * this.pose.d * dt * .7); }
    if (this.mode === 'auto') this.film_(dt);
    const p = this.pose, g = this.goal, H = land(this.sector).at;
    let eye: V3, look: V3, fov = .62, roll = 0;
    if (this.cam) { eye = [...this.cam.eye]; look = this.cam.look; fov = this.cam.fov; roll = this.cam.roll; const d = [0, 1, 2].map((i) => eye[i] - look[i]), l = Math.hypot(...d); Object.assign(p, { x: look[0], z: look[2], d: l, yaw: Math.atan2(d[0], d[2]), pitch: Math.max(.06, Math.min(1.553, Math.asin(d[1] / l))) }); Object.assign(g, p); }
    else {
      const k = this.opt.still ? 1 : 1 - Math.exp(-dt * 2.6);
      p.d = Math.exp(Math.log(p.d) + (Math.log(g.d) - Math.log(p.d)) * k); p.x += (g.x - p.x) * k; p.z += (g.z - p.z) * k; p.pitch += (g.pitch - p.pitch) * k; p.yaw += Math.atan2(Math.sin(g.yaw - p.yaw), Math.cos(g.yaw - p.yaw)) * k;
      const a = p.yaw + (this.opt.still || this.mode === 'top' ? 0 : Math.sin(this.t * .11) * .07), y = H(p.x, p.z) + (this.mode === 'street' ? 1.6 : 2);
      look = [p.x, y, p.z]; eye = [p.x + Math.sin(a) * Math.cos(p.pitch) * p.d, y + Math.sin(p.pitch) * p.d, p.z + Math.cos(a) * Math.cos(p.pitch) * p.d]; if (this.mode === 'street') fov = .85;
    }
    eye[1] = Math.max(eye[1], H(eye[0], eye[2]) + 1.7);
    const span = Math.hypot(eye[0] - look[0], eye[1] - look[1], eye[2] - look[2]), near = Math.max(.35, Math.min(40, span * .02)), up: V3 = p.pitch > 1.5 && !this.cam ? [-Math.sin(p.yaw), 0, -Math.cos(p.yaw)] : roll ? [Math.cos(p.yaw) * Math.sin(roll), Math.cos(roll), -Math.sin(p.yaw) * Math.sin(roll)] : [0, 1, 0];
    const V = lookAt(eye, look, up); this.vp = mul(perspective(fov, this.w / this.h, near, FAR), V);
    if (this.shift) for (let i = 0; i < 16; i += 4) this.vp[i] += this.shift * this.vp[i + 3];
    this.near = near; this.drawn = [eye, look, span, fov, V]; this.paint(); if (this.cut < MELT) this.mix.draw(1 - this.cut / MELT);
    // The last picture of a shot is kept while it is still on the canvas; drawing it again would cost a frame.
    else if (this.cam && this.shot >= 0 && !this.kept && this.t + dt * 1.5 > this.shotAt + this.reel[this.shot].len) { this.mix.keep(this.cv.width, this.cv.height); this.kept = true; }
    this.opt.onFrame(this);
  }
  private drawn: [V3, V3, number, number, Mat] | null = null; private kept = false; private near = 1;
  private paint() { this.draw(...this.drawn!); }
  /** The automatic view: a drone flies its loop of shots. */
  private film_(dt: number) {
    if (this.opt.still) return;
    if (this.idle < 0) { this.cam = null; return; }
    // Every cut melts into the next shot, also when the drone takes over again from the viewer.
    if (this.drawn && (!this.cam || this.shot < 0 || this.t - this.shotAt > this.reel[this.shot].len)) { if (!this.kept) { this.paint(); this.mix.keep(this.cv.width, this.cv.height); } this.kept = false; this.cut = 0; }
    if (this.shot < 0 || this.t - this.shotAt > this.reel[this.shot].len) {
      if (this.shot < 0 || this.shot + 1 >= this.reel.length) { if (this.shot >= 0) this.round++; this.shot = -1; const plan = (round: number) => shots(this.sector, this.tour, round, this.country, this.camp, land(this.sector).at, this.frameAll(false)); this.reel = plan(this.round);
        // The searches for the next loops are made now, while the picture is still coming up, and not in the middle of the film.
        if (!this.round) for (let i = 1; i < 4; i++) plan(i); }
      this.shot++; this.shotAt = this.t; const s = this.reel[this.shot];
      if (s.wave && this.boot >= BOOT && this.look !== 'real') { this.boot = -1.1; this.rest = 1; } 
      this.act = s.tent; this.wide = s.wide; this.opt.onShot(s.tent, s.camp);
    }
    const s = this.reel[this.shot], at = this.t - this.shotAt; if (this.boot < 0) this.rest = Math.max(.1, this.rest - dt * 1.1);
    this.cam = s.at(Math.min(1, at / s.len));
  }

  private draw(eye: V3, look: V3, span: number, fov: number, V: Mat) {
    const { gl, cv } = this, W = Math.max(2, Math.round(this.w * this.sharp)), H = Math.max(2, Math.round(this.h * this.sharp)), w = Math.round(W * this.pace.scale), h = Math.round(H * this.pace.scale);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const real = this.look === 'real', key = real ? 'real' : 'holo', sc = this.scene(this.sector), C = VIEW[this.sector], haze = Math.max(700, Math.min(5200, span * 1.15)), nearOn = span < 1100;
    const on = new Float32Array(MOST); on[0] = this.camp < 0 && this.country < 0 ? 1 : 0; CAMPS.slice(0, MOST - 1).forEach((_, i) => { on[i + 1] = this.chosen ? +this.chosen.has(i) : this.camp >= 0 ? +(i === this.camp) : this.country >= 0 ? +COUNTRIES[this.country].camps.includes(i) : 1; });
    const e = Math.max(0, this.boot) / BOOT, reach = this.boot >= BOOT ? 9e4 : this.boot < 0 ? 0 : C.r * (.03 + e * e * 2.4), soft = this.calm % EVERY, pulse = this.opt.still || soft > RUN || this.calm < EVERY ? 9e4 : C.r * (.03 + (soft / RUN) ** 1.6 * 2.2);
    let SM: Mat = this.shadow.vp; const sun = (() => { const l = Math.hypot(...SUN); return SUN.map((v) => v / l) as V3; })();
    const show = (b: Batch) => b.count > 0 && (b.kind === 'near' ? nearOn : b.kind === 'far' ? !nearOn : b.kind === 'kit' ? this.kit && b.camp === this.camp && span < 900 : true);
    const paintAll = () => sc.batches.forEach((b) => { if (!show(b)) return; gl.bindVertexArray(b.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, b.n, b.count); });
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    let softness = 0;
    if (real) {
      // The light covers a square in steps of size and place, so that the edges of the shadows stand still while the camera moves, and most frames can keep the shadows of the last.
      const half = 90 * 1.3 ** Math.max(0, Math.ceil(Math.log(Math.min(1900, span * 1.05) / 90) / Math.log(1.3))), axes = lookAt(sun, [0, 0, 0]), c = [0, 1, 2].map((i) => look[i] + (look[i] - eye[i]) * .12), step = half / 8, at = [0, 1, 2].map((i) => Math.round((axes[i] * c[0] + axes[i + 4] * c[1] + axes[i + 8] * c[2]) / step) * step);
      const mid = [0, 1, 2].map((i) => axes[i * 4] * at[0] + axes[i * 4 + 1] * at[1] + axes[i * 4 + 2] * at[2]) as V3, key = [this.sector, half, ...at, nearOn, this.kit, this.camp].join(); softness = half * 2 / this.shadow.size;
      if (key !== this.cast_) {
        this.cast_ = key; SM = mul(ortho(half, half, 1, half * 4 + 1600), lookAt([mid[0] + sun[0] * (half * 2 + 800), mid[1] + sun[1] * (half * 2 + 800), mid[2] + sun[2] * (half * 2 + 800)], mid));
        this.shadow.begin(SM); gl.useProgram(this.cast.p); gl.uniformMatrix4fv(this.cast.u('VP'), false, SM); paintAll(); this.shadow.end();
      }
      this.glow.free(); this.film.begin(w, h, [.1, .12, .17]);
    } else { this.film.free(); this.glow.begin(w, h); }
    const use = (p: Prog) => {
      const { u } = p; gl.useProgram(p.p); gl.uniformMatrix4fv(u('VP'), false, this.vp); gl.uniform3fv(u('eye'), eye); gl.uniform1f(u('haze'), haze); gl.uniform1fv(u('on'), on); gl.uniform1f(u('T'), this.t);
      if (real) { gl.uniform3fv(u('SUN'), sun); gl.uniformMatrix4fv(u('SM'), false, SM); gl.uniform1f(u('soft'), softness); gl.uniform1i(u('sun'), 2); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.shadow.tex); gl.uniform1i(u('noise'), 3); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.specks); }
      else { gl.uniform2f(u('C'), C.x, C.z); gl.uniform1f(u('R'), C.r); gl.uniform1f(u('close'), Math.min(1, Math.max(0, (2200 - span) / 1200))); gl.uniform1f(u('S'), this.t / TURN * 6.28318); gl.uniform1f(u('boot'), reach); gl.uniform1f(u('rest'), this.rest); gl.uniform1f(u('pulse'), pulse); gl.uniform1f(u('still'), this.opt.still ? 1 : 0); gl.uniform1f(u('plain'), this.look === 'radar' ? 1 : 0); }
      return u;
    };
    const ground = () => {
      const flush = Math.max(1, span * .004);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(.6, 1); use(this.flat[key]); gl.bindVertexArray(sc.flat.vao); gl.drawArrays(gl.TRIANGLES, 0, sc.flat.n);
      gl.polygonOffset(1.5 + Math.min(3, flush), 4 + flush * 8);
      const u = use(this.earth[key]), { grid } = land(this.sector); gl.uniform4f(u('land'), grid.x, grid.z, grid.x + grid.s * (grid.nx - 1), grid.z + grid.s * (grid.nz - 1)); gl.bindVertexArray(sc.earth.vao); gl.drawElements(gl.TRIANGLES, sc.earth.n, gl.UNSIGNED_INT, 0); gl.disable(gl.POLYGON_OFFSET_FILL);
    };
    // Daylight is painted from the front to the back, so that nothing is worked out that the tents cover: tents, roads, ground, sky.
    if (!real) ground();
    if (!real) this.glow.solid(true);
    const u = use(this.solid[key]); gl.uniform3fv(u('kinds'), real ? KIND_REAL : KIND_HOLO); gl.uniform1f(u('hov'), this.hover); gl.uniform1f(u('act'), this.act); gl.uniform1f(u('peak'), this.sector ? 1 : 0); gl.uniform1f(u('arab'), this.ar ? 1 : 0);
    gl.uniform1i(u('glyphs'), 0); gl.uniform1i(u('signs'), 1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.glyphs); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.signs); gl.activeTexture(gl.TEXTURE0);
    paintAll();
    if (!real) this.glow.solid(false);
    if (real) { ground(); const t = Math.tan(fov / 2), a = this.w / this.h, u = use(this.sky); gl.uniform3f(u('fx'), V[0] * t * a, V[4] * t * a, V[8] * t * a); gl.uniform3f(u('fy'), V[1] * t, V[5] * t, V[9] * t); const s = this.shift * t * a; gl.uniform3f(u('fz'), -V[2] - V[0] * s, -V[6] - V[4] * s, -V[10] - V[8] * s); gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    if (!real) this.glow.edges(this.near, FAR);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    const l = use(this.line); gl.uniform1f(l('real'), real ? 1 : 0); gl.uniform2f(l('px'), w / 2, h / 2); gl.uniform3fv(l('tints'), this.tints); sc.lines.draw();
    if (!real) for (const [at, q] of [[reach, 1], [pulse, .55]]) if (at > 1 && at < C.r * 2.4) { const o = use(this.wall); gl.uniform1f(o('at'), at); gl.uniform1f(o('power'), q * (1 - at / (C.r * 2.4))); gl.uniform1f(o('y0'), this.sector ? 30 : 18); gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 322); }
    gl.depthMask(true); gl.disable(gl.BLEND);
    if (real) this.film.end(this.t); else this.glow.end(this.t, this.lamp, this.charge);
  }
  destroy() { cancelAnimationFrame(this.raf); this.off.forEach((f) => f()); this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

/** A gate, turned so that its front looks out of the parcel. */
const gateAt = (p: Parcel) => { const cx = p.ring.reduce((a, q) => a + q[0], 0) / p.ring.length, cz = p.ring.reduce((a, q) => a + q[1], 0) / p.ring.length, { x, y: z, angle } = p.gate, out = -Math.sin(angle) * (x - cx) + Math.cos(angle) * (z - cz) > 0; return { x, z, rot: out ? angle : angle + Math.PI }; };
/** The main gate of a camp: the one of its first parcel. */
export const gateOf = (camp: number, sector: number) => { const p = PARCELS.find((q) => q.camp === camp && q.sector === sector); return p ? gateAt(p) : null; };
/** From the high ground beside the camps: where the viewer stands and what they look at. */
export const HILL: readonly { from: readonly [number, number, number]; to: readonly [number, number] }[] = [{ from: [60, 46, 90], to: [-820, 250] }, { from: [-330, 95, -430], to: [-250, 380] }];
