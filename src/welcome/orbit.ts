/** The space part of the welcome film: the emblem, the globe with the ways of the pilgrims, and solid letters of light. */
import { Glow, LINE_FN, LINE_FS, LINE_IN, Lines, Pace, lookAt, mul, perspective, program, type Mat, type Prog, type V3 } from '../screens/site/gl';
import DATA from './globe.json';

const RAD = Math.PI / 180;
export const onGlobe = (lon: number, lat: number, r = 1): V3 => [Math.cos(lat * RAD) * Math.sin(lon * RAD) * r, Math.sin(lat * RAD) * r, Math.cos(lat * RAD) * Math.cos(lon * RAD) * r];
export const MAKKAH = [39.826, 21.422] as const;
/** Where the pilgrims of the eight countries set off, in the order of COUNTRIES. */
export const FROM: readonly (readonly [number, number])[] = [[44.37, 33.31], [101.69, 3.14], [36.29, 33.51], [37.62, 55.75], [31.24, 30.04], [74.59, 42.87], [71.43, 51.17], [21.17, 42.66]];
const shorts = (b: string) => { const s = atob(b), n = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) n[i] = s.charCodeAt(i); return new Int16Array(n.buffer); };
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

/** The way of one country at `u` from 0 to 1: along the great circle, rising in the middle. */
export function way(i: number, u: number): V3 {
  const a = onGlobe(...FROM[i]), b = onGlobe(...MAKKAH), w = Math.acos(dot(a, b)), s = Math.sin(w), p = Math.sin((1 - u) * w) / s, q = Math.sin(u * w) / s, h = 1.004 + Math.sin(u * Math.PI) * (.05 + w * .2);
  return [(a[0] * p + b[0] * q) * h, (a[1] * p + b[1] * q) * h, (a[2] * p + b[2] * q) * h];
}

/** What the picture shows; everything is 0 when it is off. */
export interface Look3 { /** Stars, and how far they are drawn out by speed. */ dust: number; warp: number; globe: number; /** Angle from Makkah that the light has reached. */ scan: number; ways: number; locate: number; /** How far the emblem has grown, its brightness and turn. */ grow: number; mark: number; markYaw: number; markAt: V3; markSize: number; /** The letters. */ word: number; wordAt: V3; wordSize: number; wordYaw: number; /** Radar disc: how far it has opened, brightness, radius, tilt. */ disc: number; discLit: number; discAt: V3; discSize: number; discTilt: number; /** Radius of the wave that runs over the disc. */ shock: number; lamp: number }
export const NOTHING: Look3 = { dust: 0, warp: 0, globe: 0, scan: 4, ways: 0, locate: 0, grow: 1, mark: 0, markYaw: 0, markAt: [0, 0, 0], markSize: 1, word: 0, wordAt: [0, 0, 0], wordSize: 1, wordYaw: 0, disc: 0, discLit: 0, discAt: [0, 0, 0], discSize: 1, discTilt: 0, shock: 0, lamp: 1 };
export interface Cam { eye: V3; look: V3; fov: number; roll: number }

export class Orbit {
  look: Look3 = { ...NOTHING }; cam: Cam = { eye: [0, 0, 5], look: [0, 0, 0], fov: .7, roll: 0 }; t = 0; w = 1; h = 1; shift = 0;
  private gl: WebGL2RenderingContext; private glow: Glow; private line: Prog; private slab: Prog; private ball: Prog; private none: WebGLVertexArrayObject; private pace = new Pace();
  private dust: Lines; private land: Lines; private ways: Lines; private spot: Lines; private disc: Lines;
  private mark: WebGLTexture; private word: WebGLTexture; private wordKey = ''; private wordRatio = 4; private vp: Mat = new Float32Array(16);

  constructor(private cv: HTMLCanvasElement, emblem: HTMLImageElement) {
    const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    this.gl = gl; this.glow = new Glow(gl); this.none = gl.createVertexArray()!;
    this.line = program(gl, `${LINE_IN}uniform vec3 eye,fwd,at;uniform float kind,T,A,scan,warp,grow,tilt,size,shock,ways;out vec4 vc;${LINE_FN}
vec3 lay(vec3 p){float c=cos(tilt),s=sin(tilt);p*=size;return at+vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);}
void main(){vec3 p=a,q=b,col=vec3(.3,.78,1.);float al=1.,wd=1.4;
  if(kind<.5){ // stars, always around the eye
    float S=9.;p=eye+mod(a*S-eye,S)-S*.5;q=p-fwd*(.004+warp*(.5+m.y));float d=dot(p-eye,fwd);al=(.12+.5*m.x*m.x)*smoothstep(4.6,1.5,length(p-eye))*step(.05,d)*(1.+warp*1.6);col=mix(vec3(.35,.7,1.),vec3(1.),m.x);wd=1.+m.x*.9+warp*.6;}
  else if(kind<1.5){ // land, coast, net
    float w=1.-smoothstep(scan-.02,scan+.004,m.y),f=exp(-max(scan-m.y,0.)*14.)*step(m.y,scan);
    if(m.x<.5){al=(.30+.35*m.z)*w+f*1.3;wd=2.3;}else if(m.x<1.5){al=.62*w+f;wd=1.3;}else{al=.075*w+f*.18;wd=1.;}
    col=mix(vec3(.2,.66,.95),vec3(.8,.97,1.),f);}
  else if(kind<2.5){ // the ways to Makkah
    float h=clamp(ways*1.55-m.z*.55,0.,1.),u=m.y;float run=fract(T*.22+m.z*3.7),k=exp(-abs(u-run)*34.);
    al=step(u,h)*(.30+.25*u)+exp(-max(h-u,0.)*26.)*step(u,h)*1.6*step(h,.999)+k*step(u,h)*1.25;col=mix(vec3(1.,.66,.26),vec3(1.,.93,.74),clamp(k+u*.4,0.,1.));wd=1.7+k*1.4;}
  else if(kind<3.5){ // rings and a beam where the ways meet
    if(m.x<.5){float r=fract(T*.42+m.y);p*=1.+0.;p=at+a*r*size;q=at+b*r*size;al=(1.-r)*(1.-r)*1.2;}
    else{p=at*(1.+a.x);q=at*(1.+b.x);al=1.2*(1.-a.x/.34);wd=2.2;}
    col=vec3(1.,.8,.46);}
  else{ // radar disc
    float r=m.y,on=1.-smoothstep(grow-.05,grow,r),t=mod(T*.72-m.z,6.28318),g=exp(-t*1.3);p=lay(a);q=lay(b);
    float d=(r-shock);float f=d>0.?exp(-d*60.):exp(d*9.);f*=smoothstep(0.,.05,shock)*(1.-smoothstep(.9,1.7,shock));
    al=(m.x*(.30+.9*g))*on+f*.9;col=mix(vec3(.2,.7,1.),vec3(.75,.96,1.),clamp(g*.6+f,0.,1.));wd=1.2+f;}
  vc=vec4(col,al*A);line(p,q,wd);}`, LINE_FS);
    // A picture in many thin layers one behind the other reads as a solid thing made of light.
    this.slab = program(gl, `uniform mat4 VP;uniform vec3 at,box;uniform float yaw,N;out vec2 uv;out float d;void main(){int v=gl_VertexID%6;vec2 c=vec2(v==1||v==2||v==4?1.:0.,v==2||v==4||v==5?1.:0.);d=float(gl_VertexID/6)/(N-1.);vec3 p=vec3((c-.5)*box.xy,(d-.5)*box.z);uv=vec2(c.x,1.-c.y);gl_Position=VP*vec4(at+vec3(p.x*cos(yaw)+p.z*sin(yaw),p.y,p.z*cos(yaw)-p.x*sin(yaw)),1.);}`,
      `in vec2 uv;in float d;out vec4 o;uniform sampler2D s;uniform float A,T,grow,tree,N;void main(){float a=texture(s,uv).a;if(a<.01)discard;
  float r=tree>.5?length((uv-vec2(.5,.96))*vec2(1.25,1.))/1.02:uv.x,on=1.-smoothstep(grow*1.12-.10,grow*1.12-.02,r),f=exp(-abs(r-grow*1.12+.05)*30.)*step(grow,.995);
  float ed=a-min(min(texture(s,uv+vec2(.0035,0.)).a,texture(s,uv-vec2(.0035,0.)).a),min(texture(s,uv+vec2(0.,.006)).a,texture(s,uv-vec2(0.,.006)).a));
  float g=max(0.,1.-abs(fract(uv.x*.55-uv.y*.18-T*.16)-.5)*9.);g*=g;float front=smoothstep(1.-1.5/N,1.,d);
  vec3 c=mix(vec3(.02,.16,.30),vec3(.10,.55,.85),d*d)*(2.6/N)*(1.+3.*ed);c+=front*(vec3(.40,.74,.92)*(.55+.45*(1.-uv.y))+ed*vec3(.35,.6,.7)+g*vec3(.8,.95,1.));
  o=vec4(c*a*A*(on+f*1.6*(.3+front)),1.);}`);
    this.ball = program(gl, 'uniform vec3 fx,fy,fz;out vec3 r;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;r=fz+fx*p.x+fy*p.y;gl_Position=vec4(p,1.,1.);}', `in vec3 r;out vec4 o;uniform vec3 eye,home;uniform mat4 VP;uniform float A,scan,T;void main(){vec3 d=normalize(r);float b=dot(eye,d),c=dot(eye,eye)-1.,h=b*b-c;vec3 sun=normalize(vec3(.9,.45,-.1));
  if(h>0.&&b<0.){vec3 p=eye+d*(-b-sqrt(h));float rim=pow(1.-clamp(dot(p,-d),0.,1.),2.6),l=max(dot(p,sun),0.),a=acos(clamp(dot(p,home),-1.,1.)),f=exp(-max(scan-a,0.)*7.)*step(a,scan);
    vec3 k=vec3(.003,.009,.018)+vec3(.012,.06,.10)*l+vec3(.09,.42,.66)*rim*(.35+.9*l)+vec3(.05,.3,.45)*f*.8;k+=vec3(.9,.55,.2)*exp(-a*30.)*.5*step(.6,scan);
    o=vec4(k*A,1.);vec4 q=VP*vec4(p,1.);gl_FragDepth=q.z/q.w*.5+.5;}
  else{float m=sqrt(max(dot(eye,eye)-b*b,0.)),l=dot(normalize(eye-d*b),sun)*.5+.5;float k=b<0.?exp(-(m-1.)*15.):0.;o=vec4(vec3(.06,.36,.62)*k*(.18+.95*l*l)*A,1.);gl_FragDepth=1.;}}`);

    const L = () => new Lines(gl), D: number[] = [];
    this.dust = L(); for (let i = 0; i < 1500; i++) { const p = [rnd(i), rnd(i + .3), rnd(i + .6)]; D.push(...p, ...p, rnd(i + .9), rnd(i + .45), 0, 0); } this.dust.set(D);
    const G: number[] = [], home = onGlobe(...MAKKAH), away = (p: V3) => Math.acos(Math.max(-1, Math.min(1, dot(unit(p), home))));
    const dots = shorts(DATA.dots); for (let i = 0; i < dots.length; i += 2) { const p = onGlobe(dots[i] / 50, dots[i + 1] / 50, 1.0015), q = onGlobe(dots[i] / 50 + .12, dots[i + 1] / 50, 1.0015); G.push(...p, ...q, 0, away(p), rnd(i), 0); }
    DATA.lines.map(shorts).forEach((l) => { for (let i = 0; i + 3 < l.length; i += 2) { const p = onGlobe(l[i] / 50, l[i + 1] / 50, 1.002), q = onGlobe(l[i + 2] / 50, l[i + 3] / 50, 1.002); G.push(...p, ...q, 1, away(p), 0, 0); } });
    for (let a = -180; a < 180; a += 15) for (let b = -75; b < 75; b += 3) { const p = onGlobe(a, b, 1.001); G.push(...p, ...onGlobe(a, b + 3, 1.001), 2, away(p), 0, 0); }
    for (let b = -75; b <= 75; b += 15) for (let a = -180; a < 180; a += 3) { const p = onGlobe(a, b, 1.001); G.push(...p, ...onGlobe(a + 3, b, 1.001), 2, away(p), 0, 0); }
    this.land = L(); this.land.set(G);
    const W: number[] = []; FROM.forEach((_, i) => { for (let k = 0; k < 90; k++) W.push(...way(i, k / 90), ...way(i, (k + 1) / 90), 0, k / 90, i / 8, 0); }); this.ways = L(); this.ways.set(W);
    const S: number[] = [], e = unit(cross([0, 1, 0], home)), n = cross(home, e), ring = (a: number): V3 => [0, 1, 2].map((i) => e[i] * Math.cos(a) + n[i] * Math.sin(a)) as V3;
    for (let k = 0; k < 3; k++) for (let i = 0; i < 64; i++) S.push(...ring(i / 64 * 6.28319), ...ring((i + 1) / 64 * 6.28319), 0, k / 3, 0, 0);
    for (let i = 0; i < 10; i++) S.push(i * .034, 0, 0, (i + 1) * .034, 0, 0, 1, 0, 0, 0); this.spot = L(); this.spot.set(S);
    const R: number[] = [], at = (a: number, r: number): V3 => [Math.sin(a) * r, Math.cos(a) * r, 0];
    for (const [r, k] of [[.25, .32], [.5, .42], [.75, .42], [1, 1], [1.045, .4]] as const) for (let i = 0; i < 240; i++) { const a = i / 240 * 6.28319; R.push(...at(a, r), ...at((i + 1) / 240 * 6.28319, r), k, r, a, 0); }
    for (let i = 0; i < 360; i++) { const a = i * RAD, l = i % 10 ? i % 5 ? .012 : .022 : .036; R.push(...at(a, 1), ...at(a, 1 - l), i % 10 ? .5 : 1, 1, a, 0); }
    for (let i = 0; i < 12; i++) for (let k = 0; k < 14; k++) { const a = i * 30 * RAD; R.push(...at(a, .05 + k * .066), ...at(a, .05 + (k + 1) * .066), .2, .05 + k * .066, a, 0); }
    this.disc = L(); this.disc.set(R);

    const pic = document.createElement('canvas'); pic.width = pic.height = 1024; pic.getContext('2d')!.drawImage(emblem, 24, 24, 976, 976);
    this.mark = this.texture(pic); this.word = this.texture(pic);
  }
  private texture(c: HTMLCanvasElement) {
    const { gl } = this, t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return t;
  }
  /** Sets the letters: parts with their own weight, or a picture such as a company logo. */
  say(parts: readonly (readonly [text: string, weight: number])[], image?: CanvasImageSource & { width: number; height: number }) {
    const key = image ? `img${Math.random()}` : JSON.stringify(parts); if (key === this.wordKey) return; this.wordKey = key;
    const c = document.createElement('canvas'), g = c.getContext('2d')!;
    if (image) { const k = 640 / Math.max(image.width, image.height); c.width = Math.max(1, image.width * k + 60); c.height = Math.max(1, image.height * k + 60); g.drawImage(image, 30, 30, image.width * k, image.height * k); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
    else {
      const font = (n: number) => `${n} 300px Inter,"Noto Sans Arabic",system-ui,sans-serif`; let x = 60;
      const sizes = parts.map(([t, n]) => { g.font = font(n); return g.measureText(t).width; }); c.width = Math.max(8, Math.min(4000, sizes.reduce((a, b) => a + b, 120))); c.height = 480;
      g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.direction = 'ltr'; parts.forEach(([t, n], i) => { g.font = font(n); g.fillText(t, x, 250); x += sizes[i]; });
    }
    this.wordRatio = c.width / c.height; this.gl.deleteTexture(this.word); this.word = this.texture(c);
  }
  /** Width of the letters when they are one high. */
  get ratio() { return this.wordRatio; }
  project(p: V3): V3 | null { const m = this.vp, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; if (w < .01) return null; return [((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * .5 + .5) * this.w, (.5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * .5) * this.h, w]; }
  /** Whether a point on the globe faces the camera. */
  faces(p: V3) { const { eye } = this.cam; return dot(p, eye) > dot(p, p) * .98; }

  draw() {
    const { gl, cv, look: k, cam } = this, z = cv.getBoundingClientRect().width / (cv.clientWidth || 1) || 1; this.w = cv.clientWidth || 1; this.h = cv.clientHeight || 1;
    const sharp = this.pace.sharpness(this.w, this.h, z), W = Math.max(2, Math.round(this.w * sharp)), H = Math.max(2, Math.round(this.h * sharp)); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const { eye, fov } = cam, f = unit([cam.look[0] - eye[0], cam.look[1] - eye[1], cam.look[2] - eye[2]]), r0 = unit(cross(f, [0, 1, 0])), u0 = cross(r0, f), up = [0, 1, 2].map((i) => u0[i] * Math.cos(cam.roll) + r0[i] * Math.sin(cam.roll)) as V3;
    const V = lookAt(eye, cam.look, up), asp = this.w / this.h; this.vp = mul(perspective(fov, asp, .004, 60), V); if (this.shift) for (let i = 0; i < 16; i += 4) this.vp[i] += this.shift * this.vp[i + 3];
    this.glow.begin(W, H, [.0012, .0028, .006]);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    if (k.globe > 0) {
      const { u } = this.ball, t = Math.tan(fov / 2), a = t * asp; gl.useProgram(this.ball.p); gl.uniformMatrix4fv(u('VP'), false, this.vp); gl.uniform3fv(u('eye'), eye); gl.uniform3fv(u('home'), onGlobe(...MAKKAH)); gl.uniform1f(u('A'), k.globe); gl.uniform1f(u('scan'), k.scan); gl.uniform1f(u('T'), this.t);
      gl.uniform3f(u('fx'), V[0] * a, V[4] * a, V[8] * a); gl.uniform3f(u('fy'), V[1] * t, V[5] * t, V[9] * t); const s = this.shift * a; gl.uniform3f(u('fz'), -V[2] - V[0] * s, -V[6] - V[4] * s, -V[10] - V[8] * s); gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    const lines = (kind: number, l: Lines, A: number, at: V3 = [0, 0, 0], size = 1, tilt = 0) => {
      if (A <= .002) return; const { u } = this.line; gl.useProgram(this.line.p); gl.uniformMatrix4fv(u('VP'), false, this.vp); gl.uniform2f(u('px'), W / 2, H / 2); gl.uniform3fv(u('eye'), eye); gl.uniform3fv(u('fwd'), f); gl.uniform3fv(u('at'), at);
      for (const [n, v] of [['kind', kind], ['T', this.t], ['A', A], ['scan', k.scan], ['warp', k.warp], ['grow', k.disc * 1.12], ['tilt', tilt], ['size', size], ['shock', k.shock], ['ways', k.ways]] as const) gl.uniform1f(u(n), v); l.draw();
    };
    lines(0, this.dust, k.dust); lines(1, this.land, k.globe); lines(2, this.ways, k.ways > 0 ? k.globe : 0);
    lines(3, this.spot, k.locate * k.globe, onGlobe(...MAKKAH, 1.003), .11);
    gl.disable(gl.DEPTH_TEST); lines(4, this.disc, k.discLit, k.discAt, k.discSize, k.discTilt);
    const slab = (tex: WebGLTexture, A: number, at: V3, box: V3, yaw: number, grow: number, tree: number, N: number) => {
      if (A <= .002) return; const { u } = this.slab; gl.useProgram(this.slab.p); gl.uniformMatrix4fv(u('VP'), false, this.vp); gl.uniform3fv(u('at'), at); gl.uniform3fv(u('box'), box); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(u('s'), 0);
      for (const [n, v] of [['yaw', yaw], ['N', N], ['A', A], ['T', this.t], ['grow', grow], ['tree', tree]] as const) gl.uniform1f(u(n), v); gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLES, 0, N * 6);
    };
    slab(this.mark, k.mark, k.markAt, [2 * k.markSize, 2 * k.markSize, .22 * k.markSize], k.markYaw, k.grow, 1, 26);
    slab(this.word, k.word, k.wordAt, [this.wordRatio * k.wordSize, k.wordSize, .42 * k.wordSize], k.wordYaw, 1, 0, 30);
    gl.depthMask(true); gl.disable(gl.BLEND); this.glow.end(this.t, k.lamp);
  }
  destroy() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
