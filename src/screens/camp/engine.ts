// @ts-nocheck
/* eslint-disable */
/** CampChecklist engine — ported 1:1 from design artboard 02. All data in this module is MOCK data. */
import { DCLogic } from '../../dc/DCLogic';

const GAP = 15, SHOW = 10;
export class CampChecklistEngine extends DCLogic {
constructor(props) {
super(props);
this.state = { lang: (props && props.lang) || 'en', drawer: false, selK: Array.from({ length: 24 }, (_, i) => i), exp: [], tick: 0, glFail: false, mt: -1, mmode: 'cutaway', msel: -1, cam: 'auto', dsOpen: false, role: 'Arafat PM', spot: true, auto: false, cd: 14, ar: 0, ai: 0 };
this.mdata = { mode: 'cutaway', sel: -1, comps: [] };
this.tips = [];
this.rm = typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const mk = (side) => ({ side: side, E: null, cv: null, sc: null, rm: this.rm, userPaused: false, mode: 'overview', lastMode: 'overview', setState: () => {}, selectZone: () => {}, openTent: (i) => this.openTent(i), tipOf: (i) => this.tips[i], initGL: this.initGL, destroyGL: this.destroyGL });
this.P = [mk(0), mk(1)];
const mkSet = (i) => (el) => {
const p = this.P[i];
if (!el) { p.destroyGL(); p.cv = null; return; }
if (p.cv === el && p.E) return;
p.destroyGL(); p.cv = el;
try { p.initGL(el); } catch (err) { p.destroyGL(); this.setState({ glFail: true }); }
};
this.setCanvasL = mkSet(0); this.setCanvasR = mkSet(1);
this.setICanvas = (el) => {
if (!el) { this.destroyInt(); return; }
if (this.I && this.I.cv === el) return;
this.destroyInt();
try { this.initInt(el); } catch (err) { this.destroyInt(); }
};
this.sl = {};
const VMAX = 1100;
const mkSlider = (key, pi, vert) => (el) => {
const old = this.sl[key]; if (old && old.el === el) return; if (old) { old.off(); this.sl[key] = null; }
if (!el) return;
const th = el.querySelector(vert ? '.vth' : '.hth'); let id = null, start = 0, off = 0, target = 0, raf = 0, lt = 0;
const lim = () => Math.max(24, (vert ? el.clientHeight : el.clientWidth) / 2 - 8);
const put = () => { th.style[vert ? 'top' : 'left'] = 'calc(50% + ' + off + 'px - 3px)'; };
const tick = (now) => {
const dt = Math.min(0.05, Math.max(0.001, (now - (lt || now)) / 1000)); lt = now;
off += (target - off) * Math.min(1, dt * (id === null ? 9 : 22)); if (id === null && Math.abs(off) < 0.3) off = 0; put();
const x = Math.max(-1, Math.min(1, off / lim())), v = Math.sign(x) * Math.pow(Math.abs(x), 1.7) * VMAX * dt;
if (v) this.scrubP(pi, vert ? 0 : -v, vert ? -v : 0);
if (id !== null || off !== 0) raf = requestAnimationFrame(tick); else { raf = 0; lt = 0; }
};
const run = () => { if (!raf) { lt = 0; raf = requestAnimationFrame(tick); } };
const down = (e) => { id = e.pointerId; try { el.setPointerCapture(id); } catch (x) {} start = (vert ? e.clientY : e.clientX) - off; target = off; el.classList.add('on'); e.preventDefault(); run(); };
const move = (e) => { if (id !== e.pointerId) return; const L = lim(); target = Math.max(-L, Math.min(L, (vert ? e.clientY : e.clientX) - start)); };
const up = (e) => { if (id !== e.pointerId) return; id = null; target = 0; el.classList.remove('on'); run(); };
const key2 = (e) => { const k = { ArrowUp: vert ? [0, 1] : null, ArrowDown: vert ? [0, -1] : null, ArrowLeft: vert ? null : [1, 0], ArrowRight: vert ? null : [-1, 0] }[e.key]; if (k) { e.preventDefault(); this.scrubP(pi, k[0] * 60, k[1] * 60); } };
const wheel = (e) => { e.preventDefault(); this.scrubP(pi, vert ? 0 : -e.deltaY * 0.6, vert ? -e.deltaY * 0.6 : 0); };
el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('keydown', key2); el.addEventListener('wheel', wheel, { passive: false });
this.sl[key] = { el: el, off: () => { cancelAnimationFrame(raf); el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('keydown', key2); el.removeEventListener('wheel', wheel); } };
};
this.setVSL = mkSlider('vl', 0, true); this.setHSL = mkSlider('hl', 0, false); this.setVSR = mkSlider('vr', 1, true); this.setHSR = mkSlider('hr', 1, false);
}
start() {
if (typeof window !== 'undefined') {
this.stop();
this._ts = setInterval(() => { this.spotTick(); }, 1000);
this._key = (e) => { if (e.key === 'Escape') { if (this.state.mt >= 0) this.closeTent(); else if (this.state.drawer) this.setState({ drawer: false }); } };
window.addEventListener('keydown', this._key);
if (!this.rm) this._tm = setInterval(() => {
if (typeof document !== 'undefined' && document.hidden) return;
if (this.state.mt >= 0) return;
const M = ['overview', 'lock', 'street', 'top', 'mountain'];
this.P.forEach((p) => { if (!p.userPaused && p.mode !== 'free') { const i = M.indexOf(p.mode); p.mode = M[(i + 1) % M.length]; } });
this.setState({ tick: this.state.tick + 1 });
}, 8000);
}
}
componentWillUnmount() { this.stop(); this.P.forEach((p) => p.destroyGL()); this.destroyInt(); }
stop() { clearInterval(this._tm); clearInterval(this._ts); this._tm = this._ts = 0; if (this._key && typeof window !== 'undefined') { window.removeEventListener('keydown', this._key); this._key = null; } }
toggleLang() { if (this.props && this.props.onToggleLang) this.props.onToggleLang(); }
setK(ids, on) { const a = this.state.selK.filter((x) => ids.indexOf(x) < 0); this.setState({ selK: on ? a.concat(ids) : a }); }
setSel(ids) { this.setState({ selK: ids }); }
togExp(ri) { const a = this.state.exp.slice(), k = a.indexOf(ri); if (k >= 0) a.splice(k, 1); else a.push(ri); this.setState({ exp: a }); }
selAll() { this.setSel(Array.from({ length: 24 }, (_, i) => i)); }
clearAll() { this.setSel([]); }
scrubP(i, dx, dy) { const p = this.P[i]; if (p && p.E) { p.E.grab(); p.E.pan(dx, dy); } if (this.state.cam !== 'free') this.setState({ cam: 'free' }); }
setCam(m) { this.P.forEach((p) => { p.userPaused = m !== 'auto'; p.mode = m === 'auto' ? 'overview' : m; }); this.setState({ cam: m }); }
openTent(i, auto) { this.setState({ mt: i, mmode: 'cutaway', msel: -1, drawer: false, auto: !!auto, ar: auto ? SHOW : 0, cd: GAP }); }
closeTent() { this.setState({ mt: -1, msel: -1, auto: false, ar: 0, cd: GAP }); }
keepOpen() { this.setState({ auto: false }); }
spotToggle() { this.setState({ spot: !this.state.spot, cd: GAP }); }
spotTick() {
const st = this.state; if (!st.spot) return;
if (st.mt >= 0) { if (!st.auto) return; if (st.ar <= 1) { this.closeTent(); } else this.setState({ ar: st.ar - 1 }); return; }
if (st.drawer || (typeof document !== 'undefined' && (document.hidden || document.querySelector('.vs.on,.hs.on')))) return;
if (st.cd > 1) { this.setState({ cd: st.cd - 1 }); return; }
const r = this.reds || []; if (!r.length) { this.setState({ cd: GAP }); return; }
this.openTent(r[st.ai % r.length], true); this.setState({ ai: st.ai + 1 });
}
selComp(i) { this.setState({ msel: this.state.msel === i ? -1 : i, auto: false }); }
setMode(m) { this.setState({ mmode: m, auto: false }); }
mdZoom(d) { if (this.I) this.I.zoom(d); if (this.state.auto) this.setState({ auto: false }); }
mdReset() { if (this.I) this.I.reset(); this.setState({ msel: -1, mmode: 'cutaway' }); }
initGL(cv) {
const gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
if (!gl) throw new Error('webgl2');
const self = this, PI = Math.PI;
const E = (this.E = { zs: new Float32Array([1, 1, 1, 1, 1, 1, 1, 1]), gl: gl, cv: cv, raf: 0, alive: true, t: 0, last: 0, listeners: [], anim0: -1 });
/* ---------- layout constants ---------- */
const ZC = [[-85, -39.85], [85, -39.85], [-85, 39.85], [85, 39.85], [255, -39.85], [425, -39.85], [255, 39.85], [425, 39.85]], ZH = [76.95, 31.85], CP = 48.3, CH = [21.5, 24.6];
const ZCOL = [[0.22, 0.74, 0.97], [0.20, 0.83, 0.60], [0.22, 0.74, 0.97], [0.20, 0.83, 0.60], [0.96, 0.62, 0.04], [0.51, 0.55, 0.97], [0.96, 0.62, 0.04], [0.51, 0.55, 0.97]];
const NT = 1152;
const campC = (ri, ci) => [ZC[ri][0] + (ci - 1) * CP, ZC[ri][1]];
E.tp = (i) => { const ri = Math.floor(i / 144), ci = Math.floor((i % 144) / 48), n = i % 48, blk = Math.floor(n / 12), r = n % 12, bx = blk % 2, bz = Math.floor(blk / 2), tx = r % 4, tz = Math.floor(r / 4), c = campC(ri, ci); return [c[0] + (bx - 0.5) * 22.9 + (tx - 1.5) * 4.8, c[1] + (bz - 0.5) * 26.6 + (tz - 1) * 7.3]; };
/* ---------- helpers ---------- */
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (x, y, s) => { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); };
const vn = (x, y, s) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const fbm = (x, y, s) => { let a = 0.5, f = 1, r = 0; for (let i = 0; i < 4; i++) { r += a * vn(x * f, y * f, s + i); f *= 2.03; a *= 0.5; } return r; };
const ridged = (x, y, s) => { let a = 0.5, f = 1, r = 0; for (let i = 0; i < 4; i++) { const n = 1 - Math.abs(vn(x * f, y * f, s + i) * 2 - 1); r += a * n * n; f *= 2.1; a *= 0.5; } return r; };
const H = (x, z) => {
const xc = x - 170, d = Math.max(Math.abs(xc) / 348, Math.abs(z) / 88), flat = sm(1.0, 1.5, d);
if (flat <= 0) return 0;
const north = sm(-96, -170, z), side = sm(352, 420, Math.abs(xc)) * 0.6, south = sm(98, 140, z) * 0.3, mass = Math.max(north, side, south);
const lift = north * (34 + 22 * fbm(x * 0.012, z * 0.012, 3)) + side * (18 + 12 * fbm(x * 0.014, z * 0.014, 9)) + south * (8 + 5 * fbm(x * 0.02, z * 0.02, 11));
const rock = ridged(x * 0.03, z * 0.03, 5) * (8 + 22 * mass) * mass;
const roll = fbm(x * 0.02, z * 0.02, 7) * 1.6;
const e = 1 - sm(230, 300, Math.hypot(xc * 0.6, z + 60));
return (lift + rock + roll) * flat * e;
};
E.H = H;
const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
const prog = (vs, fs, names) => { const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; names.forEach((n) => { u[n] = gl.getUniformLocation(p, n); }); return { p: p, u: u }; };
const HD = '#version 300 es\nprecision highp float;\n';
const buf = (data, usage) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW); return b; };
const attr = (loc, size, stride, off, div) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, off); if (div) gl.vertexAttribDivisor(loc, div); };
/* ---------- shaders ---------- */
const TERR = prog(HD + 'layout(location=0) in vec3 aPos;layout(location=1) in vec3 aNor;uniform mat4 uVP;out vec3 vW;out vec3 vN;void main(){vW=aPos;vN=aNor;gl_Position=uVP*vec4(aPos,1.);}',
HD + `in vec3 vW;in vec3 vN;out vec4 o;
uniform vec3 uCam;uniform float uT;uniform float uScan;uniform float uMot;
uniform float uDiv;uniform vec4 uZ[8];uniform vec3 uZC[8];uniform vec4 uC[24];uniform vec4 uAC;uniform vec4 uAZ;uniform float uZs[8];uniform vec3 uCC[24];
float gridLine(vec2 p,float s,float w){vec2 q=p/s;vec2 g=abs(fract(q-.5)-.5)/max(fwidth(q),vec2(1e-4));return 1.-smoothstep(0.,w,min(g.x,g.y));}
float rectSd(vec2 p,vec4 r){vec2 d=abs(p-r.xy)-r.zw;return length(max(d,0.))+min(max(d.x,d.y),0.);}
void main(){
vec3 N=normalize(vN);float h=vW.y;vec3 L=normalize(vec3(-.4,.8,.45));
float dif=max(dot(N,L),0.);float amb=.34+.18*N.y;
vec2 q=vW.xz;
float n1=sin(vW.x*.21)*sin(vW.z*.17)*.5+.5;float n2=fract(sin(dot(floor(vW.xz*1.3),vec2(12.9898,78.233)))*43758.5453);
vec3 obs=vec3(.040,.050,.060),brz=vec3(.20,.19,.12);
vec3 flatC=mix(obs*1.7,brz*.46,n1*.45+n2*.10);
float slope=1.-N.y;
vec3 rock=mix(obs*1.4,brz*.8,clamp(smoothstep(0.,26.,h)*.8+.12*sin(h*3.)+slope*.5,0.,1.));
float rm=clamp(smoothstep(.12,.42,slope)+smoothstep(2.,10.,h)*.6,0.,1.);
vec3 col=mix(flatC,rock,rm);
vec3 zt=vec3(0.);float zf=0.;float dz=0.;vec3 ctint=vec3(0.);float bev=0.;vec3 lineC=vec3(0.);float campF=0.;float av=0.;float ac=0.;
for(int i=0;i<8;i++){vec4 z=uZ[i];float sd=rectSd(q,z);float aw=max(fwidth(sd),1e-3);
float ins=1.-smoothstep(-aw,aw,sd);float ln=1.-smoothstep(aw*.5,aw*1.5,abs(sd));
vec2 e=z.zw-abs(q-z.xy);float cor=step(e.x,12.)*step(e.y,12.);
float dash=step(.5,fract((q.x+q.y)/2.6));
float act=step(abs(uAZ.x-z.x)+abs(uAZ.y-z.y),.01);
float lv=ln*mix(.55,1.,cor)*(1.+act*1.1)*uZs[i];
zt+=uZC[i]*ins*(1.+act*.9)*uZs[i];zf+=ins*uZs[i];lineC+=uZC[i]*lv;}
for(int i=0;i<24;i++){vec4 c=uC[i];float zsi=uZs[i/3];float sd=rectSd(q,c);float aw=max(fwidth(sd),1e-3);
float ins=1.-smoothstep(-aw,aw,sd);float ln=1.-smoothstep(aw*.4,aw*1.2,abs(sd));
vec2 l=q-c.xy;float ave=max(step(abs(l.x),2.25),step(abs(l.y),2.75))*ins;
float act=step(abs(uAC.x-c.x)+abs(uAC.y-c.y),.01);
vec2 ce=c.zw-abs(q-c.xy);float ccor=step(ce.x,5.)*step(ce.y,5.);
ctint+=uCC[i]*ins*zsi;bev+=ins*zsi*exp(sd*.8);
campF+=ins*zsi;av+=ave*zsi;ac+=(ln*(mix(.36,1.,ccor)+act*(.6+.4*sin(uT*3.*uMot)))+ins*act*.06)*zsi;}
col=mix(col,vec3(.115,.125,.150),clamp(zf,0.,1.)*.7);
col*=1.+clamp(campF,0.,1.)*.22;col+=ctint*.055;
col=mix(col,vec3(.30,.235,.16),clamp(av,0.,1.)*.55);
col+=zt*.075;
vec3 c=col*(amb+dif*.95)*vec3(1.,.96,.90);
float dzc=clamp(dz,0.,1.);float lu0=dot(c,vec3(.3,.59,.11));c=mix(c,vec3(lu0*.85),dzc*.92);
vec3 cy=vec3(.024,.714,.831);vec3 gold=vec3(.80,.70,.38);
float g1=gridLine(q,10.,1.0),g2=gridLine(q,50.,1.4);
c+=cy*(g1*.07+g2*.26)*(1.-rm*.4)*(1.-dzc*.75);
vec2 gf=abs(fract(q/50.-.5)-.5)*50.;vec2 gw=fwidth(q);float arm=(1.-smoothstep(0.,gw.x*1.2+.05,gf.x))*step(gf.y,3.2)+(1.-smoothstep(0.,gw.y*1.2+.05,gf.y))*step(gf.x,3.2);c+=cy*clamp(arm,0.,1.)*.55*(1.-rm*.3)*(1.-dzc*.8);
float rr=length(q-vec2(170.,0.))/60.;float rg=1.-smoothstep(0.,1.2,abs(fract(rr-.5)-.5)/max(fwidth(rr),1e-4));
c+=cy*rg*.16;
vec2 qc=q-vec2(170.,0.);float ang=atan(qc.y,qc.x);float sw=pow(fract((ang-uT*.32*uMot)/6.2832),7.)*(1.-smoothstep(60.,420.,length(qc)))*uMot;
c+=cy*sw*.10;
float ch=h/2.5;float cl=abs(fract(ch-.5)-.5)/max(fwidth(ch),1e-4);
float cont=(1.-smoothstep(0.,1.2,cl))*smoothstep(1.2,4.,h);
float ch2=h/10.;float cl2=abs(fract(ch2-.5)-.5)/max(fwidth(ch2),1e-4);
float cont2=(1.-smoothstep(0.,1.6,cl2))*smoothstep(3.,10.,h);
float flow=.55+.45*sin(h*.45-uT*1.2*uMot+vW.x*.02);
c+=cy*cont*flow*(.42+.5*smoothstep(4.,40.,h));
c+=gold*cont2*.5;
c+=cy*pow(slope,2.2)*smoothstep(2.,18.,h)*.45;
float adx=abs(q.x-170.);float aw2=max(fwidth(q.x),1e-3);float zin=1.-smoothstep(78.,82.,abs(q.y));float dl=(1.-smoothstep(aw2*.7,aw2*2.,adx))*zin;float dg=exp(-adx*.28)*.22*zin;float dtk=(1.-smoothstep(aw2*.7,aw2*2.,abs(abs(q.y)-80.)))*(1.-smoothstep(9.,10.,adx));float dsc=.82+.18*sin(uT*2.2*uMot+q.y*.06);float sd0=q.x-170.;vec3 dcol=mix(vec3(.30,.85,1.),vec3(1.,.72,.20),smoothstep(-3.,3.,sd0));float dg2=exp(-adx*.16)*.10*zin;c+=dcol*(dl*dsc*1.15+dg+dg2+dtk*1.2)*uDiv;
vec3 secL=vec3(0.);for(int k=0;k<2;k++){vec2 cc=vec2(k==0?0.:340.,0.);float sv=k==0?max(max(uZs[0],uZs[1]),max(uZs[2],uZs[3])):max(max(uZs[4],uZs[5]),max(uZs[6],uZs[7]));vec4 R=vec4(cc,169.,80.);float sdr=rectSd(q,R);float awr=max(fwidth(sdr),1e-3);float lnr=1.-smoothstep(awr*.6,awr*1.8,abs(sdr));vec2 er=R.zw-abs(q-cc);float corr=step(er.x,18.)*step(er.y,18.);vec3 scl=k==0?vec3(.22,.78,.97):vec3(.98,.68,.12);secL+=scl*(lnr*mix(.38,1.,corr)+exp(-abs(sdr)*.5)*.06*step(sdr,0.))*sv;}c+=secL*.85;
c+=lineC*.62+ac*cy*.9+cy*clamp(bev,0.,1.)*.06;
float r=length(qc);float sd2=r-uScan;float scan=exp(-sd2*sd2*.04)*(1.-smoothstep(240.,300.,uScan))*uMot;
c+=cy*scan*.5;
float dist=length(vW-uCam);float fog=clamp(1.-exp(-dist*.0022),0.,1.);
float edge=smoothstep(230.,300.,length(vec2((vW.x-170.)*.6,vW.z+60.)));
float hz=exp(-max(h,0.)*.045);c=mix(c,vec3(.050,.068,.088),fog*.4*hz);c*=1.-.18*smoothstep(150.,300.,length(vec2((vW.x-170.)*.6,vW.z)));
c=mix(c,vec3(.039,.055,.082),clamp(fog*.65+edge,0.,1.));
o=vec4(c,1.);}`, ['uVP', 'uCam', 'uT', 'uScan', 'uMot', 'uZ', 'uZC', 'uC', 'uAC', 'uAZ', 'uZs', 'uCC', 'uDiv']);
const TENT = prog(HD + `layout(location=0) in vec3 aPos;layout(location=1) in vec3 aNor;layout(location=2) in float aKind;layout(location=3) in vec4 aI;
uniform mat4 uVP;uniform float uAnim;uniform float uActive;
out vec3 vN;out vec3 vL;out vec3 vW;out float vKind;out float vState;out float vAct;out float vIdx;
void main(){float g=clamp((uAnim-mod(aI.w,48.)*.012-floor(aI.w/48.)*.06)/.7,0.,1.);g=1.-pow(1.-g,3.);float act=abs(aI.w-uActive)<.5?1.:0.;
vec3 p=aPos;p.y*=g;p.y+=act*.3;vec3 w=vec3(aI.x,0.,aI.y)+p;
vN=aNor;vL=aPos;vW=w;vKind=aKind;vState=aI.z;vAct=act;vIdx=aI.w;gl_Position=uVP*vec4(w,1.);}`,
HD + `in vec3 vN;in vec3 vL;in vec3 vW;in float vKind;in float vState;in float vAct;in float vIdx;uniform vec3 uCam;uniform float uT;uniform float uScan;uniform float uZs[8];uniform vec4 uAC;uniform float uHov;out vec4 o;
void main(){vec3 N=normalize(vN);vec3 V=normalize(uCam-vW);vec3 L=normalize(vec3(-.4,.8,.45));
float dif=max(dot(N,L),0.);float amb=.36+.2*N.y;
float dm=step(9.5,vState);float vs=vState-10.*dm;float s2=step(1.5,vs),s1=step(.5,vs)*(1.-s2);
vec3 sc=s2>.5?vec3(.894,.353,.373):(s1>.5?vec3(.906,.631,.149):vec3(.16,.74,.88));
vec3 body=s2>.5?vec3(.150,.078,.088):(s1>.5?vec3(.150,.128,.090):vec3(.092,.112,.138));
float isWall=1.-step(.5,vKind);float isRoof=step(.5,vKind)*step(vKind,1.5);
vec3 base=mix(body,body*1.3+vec3(.012,.016,.022),isRoof);
if(vKind>2.5)base=vec3(.20,.23,.27);
if(vKind>1.5&&vKind<2.5)base=vec3(.01,.02,.03);
vec3 c=base*(amb*.95+dif*.8);
float fr=pow(1.-abs(dot(N,V)),2.6);
vec3 Hh=normalize(L+V);float spec=pow(max(dot(N,Hh),0.),48.)*(vKind>2.5?1.:isRoof*.7+.18);
c+=sc*fr*(.5+.3*isRoof)+vec3(.8,.9,1.)*spec*.32;
float kb=isWall+isRoof;
float sl=.5+.5*sin(vW.y*30.-uT*2.2+vIdx*.37);c+=sc*pow(sl,10.)*.11*kb;
float uu=(abs(N.x)>.5?vL.z:vL.x)*.77;float seam=smoothstep(.45,.5,abs(fract(uu)-.5));c+=sc*seam*.09*isWall;
float rib=smoothstep(.45,.5,abs(fract(vL.z*.62)-.5));c+=sc*rib*.12*isRoof;
float edz=abs(abs(vL.z)-3.25),edx=abs(abs(vL.x)-2.),edy=min(abs(vL.y),abs(vL.y-1.7));
float de=abs(N.x)>.5?min(edz,edy):min(edx,edy);
c+=mix(sc,vec3(.9,.97,1.),.45)*(1.-smoothstep(0.,.055,de))*isWall*.75;
float bt=step(.82,fract(vL.z*1.2))*(1.-smoothstep(0.,.22,vL.y))*isWall;c+=sc*bt*.55;
float rt=step(.88,fract(vL.z*1.6))*(1.-smoothstep(.3,.5,abs(vL.x)))*isRoof;c+=mix(sc,vec3(1.),.4)*rt*.5;
float rim=(1.-smoothstep(0.,.06,min(abs(abs(vL.x)-2.3),abs(abs(vL.z)-3.55))))*isRoof;
float ridge=(1.-smoothstep(0.,.07,abs(vL.x)))*isRoof;
c+=mix(sc,vec3(.9,.97,1.),.5)*(rim*.8+ridge*.7);
vec2 lc=vW.xz-uAC.xy;float inC=step(abs(lc.x),uAC.z)*step(abs(lc.y),uAC.w);
float sx=-uAC.z+fract(uT*.22)*uAC.z*2.;float band=exp(-pow((lc.x-sx)*.35,2.));
c+=vec3(.024,.714,.831)*band*inC*.55*(.4+.6*(isRoof+isWall*.5));
if(vState>1.5){float p=.5+.5*sin(uT*3.+vIdx);c+=vec3(.894,.2,.25)*(.12+.22*p+vAct*.55)*(.5+fr);}
float r=length(vW.xz);float sd=r-uScan;c+=vec3(.024,.714,.831)*exp(-sd*sd*.05)*.3;
float dist=length(vW-uCam);c=mix(c,vec3(.039,.055,.082),clamp(1.-exp(-dist*.0022),0.,1.)*.65);
float hv=step(abs(vIdx-uHov),.5);c+=mix(sc,vec3(1.),.55)*hv*(.3+.45*fr)+vec3(.5,.8,1.)*hv*.18;float zw=uZs[int(floor(vIdx/144.))];if(zw<.03)discard;float lu=dot(c,vec3(.3,.59,.11));c=mix(vec3(lu)*.62,c,zw);c=mix(c,vec3(lu*.55+.012,lu*.6+.016,lu*.7+.022),dm*.8);
o=vec4(c,1.);}`, ['uVP', 'uCam', 'uT', 'uScan', 'uAnim', 'uActive', 'uZs', 'uAC', 'uHov']);
const LAB = prog(HD + `layout(location=0) in vec2 aC;layout(location=3) in vec4 aI;uniform mat4 uVP;uniform vec3 uCam;uniform float uAnim;uniform float uActive;out vec2 vUv;out float vA;
void main(){float g=clamp((uAnim-mod(aI.w,48.)*.012-floor(aI.w/48.)*.06)/.7,0.,1.);g=1.-pow(1.-g,3.);float act=abs(aI.w-uActive)<.5?1.:0.;
float y=3.15*g+act*.3;vec3 p=vec3(aI.x+aC.x*3.7,y,aI.y-aC.y*1.85);
float cell=mod(aI.w,48.)+48.*aI.z;
vUv=vec2((mod(cell,12.)+aC.x+.5)/12.,(floor(cell/12.)+.5-aC.y)/12.);
float d=length(uCam-vec3(aI.x,2.5,aI.y));vA=g*(1.-smoothstep(70.,130.,d));gl_Position=uVP*vec4(p,1.);}`,
HD + 'in vec2 vUv;in float vA;uniform sampler2D uTex;out vec4 o;void main(){vec4 t=texture(uTex,vUv);o=vec4(t.rgb,t.a*vA);}', ['uVP', 'uCam', 'uAnim', 'uActive', 'uTex']);
const FX = prog(HD + `layout(location=0) in vec2 aC;layout(location=1) in vec3 aP;layout(location=2) in vec2 aS;layout(location=3) in float aK;layout(location=4) in float aSt;
uniform mat4 uVP;uniform vec3 uCam;uniform float uT;uniform float uZs[8];out vec2 vUv;out float vK;out float vSt;out float vPh;
void main(){vUv=aC*2.;vK=aK;float mx=aP.x>170.?340.:0.;int zi=(aP.x>170.?4:0)+((aP.x-mx)>0.?1:0)+(aP.z>0.?2:0);vSt=aSt*uZs[zi];vPh=aP.x*.37+aP.z*.21;vec3 p;
if(aK<.5){p=aP+vec3(aC.x*aS.x,0.,aC.y*aS.x);}
else if(aK<1.5||(aK>2.5&&aK<3.5)){vec2 d=normalize(uCam.xz-aP.xz+vec2(1e-4));vec3 r=vec3(d.y,0.,-d.x);p=aP+r*aC.x*aS.x+vec3(0.,(aC.y+.5)*aS.y,0.);}
else{float a=uT*(aK>3.5?-.9:.6);mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));vec2 q=R*aC;p=aP+vec3(q.x*aS.x,0.,q.y*aS.x);}
gl_Position=uVP*vec4(p,1.);}`,
HD + `in vec2 vUv;in float vK;in float vSt;in float vPh;uniform float uT;out vec4 o;
void main(){vec3 cr=vec3(.894,.353,.373);float a=0.;
if(vK<.5){float r=length(vUv);if(r>1.)discard;float rr=fract(uT*.45+vPh);float ring=exp(-pow((r-rr)*9.,2.))*(1.-rr);float ed=exp(-pow((r-.96)*30.,2.))*.5;float disc=(1.-r)*.22;a=(ring*.9+ed+disc)*vSt;}
else if(vK<1.5){float h=vUv.y*.5+.5;float core=exp(-pow(vUv.x*5.,2.));float soft=exp(-pow(vUv.x*1.8,2.))*.25;float pk=.65+.35*sin(h*30.-uT*5.+vPh);a=(core*pk+soft)*pow(1.-h,1.2)*vSt;}
else if(vK>3.5){float m=max(abs(vUv.x),abs(vUv.y));float sq=exp(-pow((m-.72)*34.,2.));float cn=step(.38,min(abs(vUv.x),abs(vUv.y)));a=(sq*cn*.95+exp(-pow((m-.5)*50.,2.))*.16)*vSt;}
else if(vK<2.5){float r=length(vUv);if(r>1.)discard;float ang=atan(vUv.y,vUv.x);float tick=step(.5,fract(ang*3.8197));float rA=exp(-pow((r-.9)*26.,2.))*(.35+.65*tick);float rB=exp(-pow((r-.62)*40.,2.))*.5;a=(rA+rB)*vSt;}
else{float h=vUv.y*.5+.5;a=exp(-pow(vUv.x*7.,2.))*pow(1.-h,.8)*.55*vSt;cr=vec3(.30,.78,.90);}
o=vec4(mix(cr,vec3(1.,.82,.82),clamp(a-.6,0.,1.)*(vK<2.5?1.:0.)),clamp(a,0.,1.));}`, ['uVP', 'uCam', 'uT', 'uZs']);
const BIL = prog(HD + `layout(location=0) in vec2 aC;layout(location=1) in vec3 aP;layout(location=2) in vec3 aD;
uniform mat4 uVP;uniform vec3 uCam;uniform vec3 uR;uniform vec3 uU;uniform float uDiv;uniform float uZs[8];out vec2 vUv;out float vA;
void main(){float dist=length(uCam-aP);float k=clamp(dist/260.,.25,1.8);float w=aD.x*k;float hgt=w*100./512.;
vec3 p=aP+uR*aC.x*w+uU*aC.y*hgt;float cell=aD.y;
vUv=vec2((mod(cell,2.)+aC.x+.5)/2.,(floor(cell/2.)+.5-aC.y)/17.);
vA=aD.z*smoothstep(aD.z>.95?30.:10.,aD.z>.95?80.:30.,dist);if(aD.y>31.5){vA*=aD.y<32.5?max(max(uZs[0],uZs[1]),max(uZs[2],uZs[3])):max(max(uZs[4],uZs[5]),max(uZs[6],uZs[7]));}else{float zi=aD.y<7.5?aD.y:floor((aD.y-8.)/3.);vA*=uZs[int(zi)];}gl_Position=uVP*vec4(p,1.);}`,
HD + 'in vec2 vUv;in float vA;uniform sampler2D uTex;out vec4 o;void main(){vec4 t=texture(uTex,vUv);o=vec4(t.rgb,t.a*vA);}', ['uVP', 'uCam', 'uR', 'uU', 'uTex', 'uZs', 'uDiv']);
const TAG = prog(HD + `layout(location=0) in vec2 aC;uniform mat4 uVP;uniform vec3 uPos;uniform vec3 uR;uniform vec3 uU;uniform float uW;out vec2 vUv;
void main(){vUv=vec2(aC.x+.5,.5-aC.y);vec3 p=uPos+uR*aC.x*uW+uU*aC.y*uW*.25;gl_Position=uVP*vec4(p,1.);}`,
HD + 'in vec2 vUv;uniform sampler2D uTex;uniform float uA;out vec4 o;void main(){vec4 t=texture(uTex,vUv);o=vec4(t.rgb,t.a*uA);}', ['uVP', 'uPos', 'uR', 'uU', 'uW', 'uTex', 'uA']);
/* ---------- geometry ---------- */
const quad = buf(new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]));
const tv = [];
const face = (pts, n, k) => { for (let i = 1; i < pts.length - 1; i++) [pts[0], pts[i], pts[i + 1]].forEach((p) => { tv.push(p[0], p[1], p[2], n[0], n[1], n[2], k); }); };
const HW = 2, HL = 3.25, WH = 1.7, RH = 2.7, OV = 0.3, EY = WH - 0.12, SL = Math.hypot(HW + OV, RH - EY), nx = (RH - EY) / SL, ny = (HW + OV) / SL;
face([[-HW, 0, -HL], [-HW, 0, HL], [-HW, WH, HL], [-HW, WH, -HL]], [-1, 0, 0], 0);
face([[HW, 0, -HL], [HW, 0, HL], [HW, WH, HL], [HW, WH, -HL]], [1, 0, 0], 0);
face([[-HW, 0, HL], [HW, 0, HL], [HW, WH, HL], [0, RH - 0.12, HL], [-HW, WH, HL]], [0, 0, 1], 0);
face([[-HW, 0, -HL], [HW, 0, -HL], [HW, WH, -HL], [0, RH - 0.12, -HL], [-HW, WH, -HL]], [0, 0, -1], 0);
face([[-HW - OV, EY, -HL - OV], [-HW - OV, EY, HL + OV], [0, RH, HL + OV], [0, RH, -HL - OV]], [-nx, ny, 0], 1);
face([[HW + OV, EY, -HL - OV], [HW + OV, EY, HL + OV], [0, RH, HL + OV], [0, RH, -HL - OV]], [nx, ny, 0], 1);
face([[-HW - OV, EY - 0.2, -HL - OV], [-HW - OV, EY - 0.2, HL + OV], [-HW - OV, EY, HL + OV], [-HW - OV, EY, -HL - OV]], [-1, 0, 0], 3);
face([[HW + OV, EY - 0.2, -HL - OV], [HW + OV, EY - 0.2, HL + OV], [HW + OV, EY, HL + OV], [HW + OV, EY, -HL - OV]], [1, 0, 0], 3);
face([[-0.16, RH, -HL - OV], [-0.16, RH, HL + OV], [-0.16, RH + 0.12, HL + OV], [-0.16, RH + 0.12, -HL - OV]], [-1, 0, 0], 3);
face([[0.16, RH, -HL - OV], [0.16, RH, HL + OV], [0.16, RH + 0.12, HL + OV], [0.16, RH + 0.12, -HL - OV]], [1, 0, 0], 3);
face([[-0.16, RH + 0.12, -HL - OV], [-0.16, RH + 0.12, HL + OV], [0.16, RH + 0.12, HL + OV], [0.16, RH + 0.12, -HL - OV]], [0, 1, 0], 3);
face([[-0.55, 0, HL + 0.02], [0.55, 0, HL + 0.02], [0.55, 1.35, HL + 0.02], [-0.55, 1.35, HL + 0.02]], [0, 0, 1], 2);
const nTV = tv.length / 7;
const tentVBO = buf(new Float32Array(tv));
const instBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, instBuf); gl.bufferData(gl.ARRAY_BUFFER, NT * 16, gl.DYNAMIC_DRAW);
const tentVAO = gl.createVertexArray(); gl.bindVertexArray(tentVAO);
gl.bindBuffer(gl.ARRAY_BUFFER, tentVBO); attr(0, 3, 28, 0); attr(1, 3, 28, 12); attr(2, 1, 28, 24);
gl.bindBuffer(gl.ARRAY_BUFFER, instBuf); attr(3, 4, 16, 0, 1);
const labVAO = gl.createVertexArray(); gl.bindVertexArray(labVAO);
gl.bindBuffer(gl.ARRAY_BUFFER, quad); attr(0, 2, 8, 0);
gl.bindBuffer(gl.ARRAY_BUFFER, instBuf); attr(3, 4, 16, 0, 1);
const fxBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, fxBuf); gl.bufferData(gl.ARRAY_BUFFER, 512 * 28, gl.DYNAMIC_DRAW);
const fxVAO = gl.createVertexArray(); gl.bindVertexArray(fxVAO);
gl.bindBuffer(gl.ARRAY_BUFFER, quad); attr(0, 2, 8, 0);
gl.bindBuffer(gl.ARRAY_BUFFER, fxBuf); attr(1, 3, 28, 0, 1); attr(2, 2, 28, 12, 1); attr(3, 1, 28, 20, 1); attr(4, 1, 28, 24, 1);
const bilBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bilBuf);
const bilData = new Float32Array(34 * 6);
const bilVAO = gl.createVertexArray(); gl.bindVertexArray(bilVAO);
gl.bindBuffer(gl.ARRAY_BUFFER, quad); attr(0, 2, 8, 0);
gl.bindBuffer(gl.ARRAY_BUFFER, bilBuf); gl.bufferData(gl.ARRAY_BUFFER, bilData, gl.DYNAMIC_DRAW); attr(1, 3, 24, 0, 1); attr(2, 3, 24, 12, 1);
const tagVAO = gl.createVertexArray(); gl.bindVertexArray(tagVAO);
gl.bindBuffer(gl.ARRAY_BUFFER, quad); attr(0, 2, 8, 0);
gl.bindVertexArray(null);
/* terrain (single, built once) */
const GX = 340, GZ = 177, X0 = -300, Z0 = -260, DX = 940 / (GX - 1), DZ = 390 / (GZ - 1);
const idx = new Uint16Array((GX - 1) * (GZ - 1) * 6); let ii = 0;
for (let j = 0; j < GZ - 1; j++) for (let i = 0; i < GX - 1; i++) { const a = j * GX + i, b = a + 1, c = a + GX, d = c + 1; idx[ii++] = a; idx[ii++] = c; idx[ii++] = b; idx[ii++] = b; idx[ii++] = c; idx[ii++] = d; }
const hs = new Float32Array(GX * GZ);
for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) hs[j * GX + i] = H(X0 + i * DX, Z0 + j * DZ);
const tvb = new Float32Array(GX * GZ * 6);
for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) {
const k = j * GX + i, hl = hs[j * GX + Math.max(0, i - 1)], hr = hs[j * GX + Math.min(GX - 1, i + 1)], hu = hs[Math.max(0, j - 1) * GX + i], hd = hs[Math.min(GZ - 1, j + 1) * GX + i];
const nx2 = (hl - hr) / (2 * DX), nz2 = (hu - hd) / (2 * DZ), l = Math.sqrt(nx2 * nx2 + 1 + nz2 * nz2);
tvb[k * 6] = X0 + i * DX; tvb[k * 6 + 1] = hs[k]; tvb[k * 6 + 2] = Z0 + j * DZ; tvb[k * 6 + 3] = nx2 / l; tvb[k * 6 + 4] = 1 / l; tvb[k * 6 + 5] = nz2 / l;
}
const terrVAO = gl.createVertexArray(); gl.bindVertexArray(terrVAO);
gl.bindBuffer(gl.ARRAY_BUFFER, buf(tvb)); attr(0, 3, 24, 0); attr(1, 3, 24, 12);
const ebo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
gl.bindVertexArray(null);
const zArr = new Float32Array(32), zcArr = new Float32Array(24), cArr = new Float32Array(96);
ZC.forEach((z, i) => { zArr.set([z[0], z[1], ZH[0], ZH[1]], i * 4); zcArr.set(ZCOL[i], i * 3); for (let ci = 0; ci < 3; ci++) { const c = campC(i, ci); cArr.set([c[0], c[1], CH[0], CH[1]], (i * 3 + ci) * 4); } });
/* textures */
const mkTex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
const atlasTex = mkTex(), tagTex = mkTex(), lblTex = mkTex();
const mkC = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const atlasC = mkC(1152, 576), tagC = mkC(512, 128), lblC = mkC(1024, 1700);
const upload = (tex, c) => { gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); };
const FONT = "'Inter','Noto Sans Arabic','Segoe UI',sans-serif";
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
E.buildAtlas = (sc) => {
const c = atlasC.getContext('2d'); c.clearRect(0, 0, 1152, 576); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
for (let st = 0; st < 3; st++) for (let n = 0; n < 48; n++) { const cell = st * 48 + n, x = (cell % 12) * 96 + 48, y = Math.floor(cell / 12) * 48 + 25; c.font = '700 33px ' + FONT; c.lineWidth = 8; c.strokeStyle = st === 2 ? 'rgba(110,22,30,.95)' : st === 1 ? 'rgba(90,56,6,.95)' : 'rgba(8,16,28,.95)'; c.strokeText(sc.nums[n], x, y); c.fillStyle = '#F8FAFC'; c.fillText(sc.nums[n], x, y); }
upload(atlasTex, atlasC);
};
E.buildLabels = (sc) => {
const c = lblC.getContext('2d'); c.clearRect(0, 0, 1024, 1700); c.textBaseline = 'middle';
const rtl = sc.rtl;
const draw = (cell, name, pct, col, big, act, p, tag, tagCol) => {
const x0 = (cell % 2) * 512, y0 = Math.floor(cell / 2) * 100, W = 512, Hh = 100;
c.save(); c.translate(x0, y0);
rr(c, 6, 10, W - 12, Hh - 20, 14); c.fillStyle = act ? 'rgba(40,12,16,.82)' : 'rgba(8,12,20,.74)'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = act ? 'rgba(240,138,143,.85)' : 'rgba(176,210,236,.28)'; c.stroke();
c.fillStyle = col; if (rtl) c.fillRect(W - 14, 22, 3, Hh - 44); else c.fillRect(11, 22, 3, Hh - 44);
if (tag) { c.font = '700 17px ' + FONT; try { c.letterSpacing = rtl ? '0px' : '3px'; } catch (e) {} c.fillStyle = tagCol; c.textAlign = rtl ? 'right' : 'left'; c.fillText(tag, rtl ? W - 32 : 32, 30); try { c.letterSpacing = '0px'; } catch (e) {} }
c.font = (big ? '700 ' + (tag ? '29' : '34') + 'px ' : '600 30px ') + FONT; c.fillStyle = '#F8FAFC'; c.textAlign = rtl ? 'right' : 'left'; c.fillText(name, rtl ? W - 32 : 32, tag ? 58 : (big ? 50 : 38));
c.font = '600 30px ' + FONT; c.fillStyle = col; c.textAlign = rtl ? 'left' : 'right'; c.fillText(pct, rtl ? 30 : W - 30, tag ? 58 : (big ? 50 : 38));
if (!big) { const BW = 392, fw = BW * p / 100; c.fillStyle = 'rgba(255,255,255,.13)'; c.fillRect(rtl ? W - 32 - BW : 32, 62, BW, 5); c.fillStyle = col; c.fillRect(rtl ? W - 32 - fw : 32, 62, fw, 5); }
c.restore();
};
sc.zl.forEach((z, i) => draw(i, z.name, z.pct, z.col, true, false, 0, z.tag, z.tagCol));
sc.cl.forEach((z, i) => draw(8 + i, z.name, z.pct, z.col, false, i === sc.activeRi * 3 + sc.activeCi, z.p));
draw(32, sc.rtl ? 'قطاع عرفات' : 'ARAFAT SECTOR', '', '#38BDF8', true, false, 0); draw(33, sc.rtl ? 'قطاع منى' : 'MINA SECTOR', '', '#F59E0B', true, false, 0);
upload(lblTex, lblC);
};
E.buildTag = (txt) => {
const c = tagC.getContext('2d'); c.clearRect(0, 0, 512, 128);
rr(c, 8, 8, 496, 112, 56); c.fillStyle = 'rgba(10,14,21,.92)'; c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(228,90,95,.9)'; c.stroke();
c.fillStyle = '#E45A5F'; c.beginPath(); c.arc(60, 64, 11, 0, 7); c.fill();
c.font = '600 52px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#FFFFFF'; c.fillText(txt, 280, 68);
upload(tagTex, tagC);
};
/* ---------- scene sync ---------- */
E.applyScene = () => {
const sc = self.sc; if (!sc) return;
if (E.anim0 < 0) E.anim0 = E.t;
if (E.skey !== sc.lang + '|' + sc.fkey) {
E.skey = sc.lang + '|' + sc.fkey;
const d = new Float32Array(NT * 4);
for (let i = 0; i < NT; i++) { const p = E.tp(i); d[i * 4] = p[0]; d[i * 4 + 1] = p[1]; d[i * 4 + 2] = sc.states[i]; d[i * 4 + 3] = i; }
gl.bindBuffer(gl.ARRAY_BUFFER, instBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d);
E.buildAtlas(sc); E.akey = '';
const hx = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; E.cc = new Float32Array(72); sc.cl.forEach((z, i) => E.cc.set(hx(z.col), i * 3));
}
if (E.fdirty) { E.fdirty = false; E.buildAtlas(sc); E.akey = ''; }
const k2 = sc.fkey + '|' + sc.lang + '|' + sc.active + '|' + sc.activeRi + '|' + sc.activeCi;
if (E.akey !== k2) {
E.akey = k2;
const f = [], push = (x, y, z, sx, sy, k, s) => { f.push(x, y, z, sx, sy, k, s); };
sc.reds.forEach((r) => { const p = E.tp(r), a = r === sc.active; push(p[0], 0.12, p[1], a ? 14 : 9, 0, 0, a ? 1 : 0.6); push(p[0], 3.2, p[1], 1.1, a ? 26 : 10, 1, a ? 1 : 0.5); push(p[0], 0.2, p[1], a ? 17 : 8, 0, 2, a ? 1 : 0.55); if (a) push(p[0], 0.24, p[1], 12, 0, 4, 1); });
ZC.forEach((z) => { [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => push(z[0] + sx * ZH[0], 0, z[1] + sz * ZH[1], 1.4, 10, 3, 1))); });
for (let ri = 0; ri < 8; ri++) for (let ci = 0; ci < 3; ci++) { const c = campC(ri, ci); [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => push(c[0] + sx * CH[0], 0, c[1] + sz * CH[1], 0.7, 4.5, 3, 0.7))); }
E.nfx = f.length / 7; gl.bindBuffer(gl.ARRAY_BUFFER, fxBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(f));
const b = []; ZC.forEach((z, i) => b.push(z[0], 15, z[1] - ZH[1] - 1, 78, i, 1)); 
for (let ri = 0; ri < 8; ri++) for (let ci = 0; ci < 3; ci++) { const c = campC(ri, ci); b.push(c[0], 6.5, c[1] - CH[1] - 1, 34, 8 + ri * 3 + ci, 0.9); }
b.push(-45, 40, -84, 0.001, 32, 1, 295, 40, -84, 0.001, 33, 1); bilData.set(b); gl.bindBuffer(gl.ARRAY_BUFFER, bilBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, bilData);
E.tagPos = E.tp(sc.active); E.buildTag(sc.tag); E.buildLabels(sc);
const ac = campC(sc.activeRi, sc.activeCi); E.AC = [ac[0], ac[1], CH[0], CH[1]]; E.AZ = [ZC[sc.activeRi][0], ZC[sc.activeRi][1], ZH[0], ZH[1]]; E.ac = ac; E.zc = ZC[sc.activeRi];
}
};
document.fonts && document.fonts.ready && document.fonts.ready.then(() => { E.fdirty = true; });
/* ---------- camera ---------- */
const C = (E.cam = { tx: 0, ty: 0, tz: 6, th: 0.0, ph: 0.8, r: 300, fov: 40 });
const G = (E.goal = { tx: 0, ty: 0, tz: 6, th: 0.0, ph: 0.8, r: 300, fov: 40 });
const mulM = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const AK = () => Math.max(1, 1.8 / ((E.pk && E.pk.asp) || 1.8));
const presetGoal = (mode, t) => {
const auto = !self.userPaused && !self.rm, ap = E.tp(self.sc ? self.sc.active : 0), ac = E.ac || campC(0, 0), zc = E.zc || ZC[0];
switch (mode) {
case 'top': { const v = self.sc && self.sc.view ? self.sc.view : { cx: 0, cz: 0, hw: 162 }; return { tx: v.cx, ty: 0, tz: v.cz + 6, th: 0, ph: 0.02, r: Math.max(175, 1.98 * v.hw + 5) * AK() * 1.12, fov: 36 }; }
case 'street': return { tx: ac[0], ty: 1.6, tz: ac[1] + (auto ? Math.sin(t * 0.14) * 14 : 6), th: 0, ph: 1.5, r: 20, fov: 62 };
case 'lock': return { tx: ap[0], ty: 1.8, tz: ap[1], th: 0.6 + (auto ? t * 0.16 : 0), ph: 1.05, r: 20, fov: 46 };
case 'mountain': return { tx: zc[0], ty: 4, tz: zc[1] + 10, th: PI - 0.3 + (auto ? Math.sin(t * 0.07) * 0.4 : 0), ph: 1.05, r: 120, fov: 40 };
default: { if (self.sc && self.sc.selCamp >= 0) { const cc = campC(self.sc.activeRi, self.sc.activeCi); return { tx: cc[0], ty: 0, tz: cc[1] + 3, th: auto ? Math.sin(t * 0.07) * 0.2 : 0, ph: 0.95, r: 92, fov: 40 }; } const v = self.sc && self.sc.view ? self.sc.view : { cx: 0, cz: 0, hw: 162, n: 4 }; if (v.n === 1) return { tx: v.cx, ty: 0, tz: v.cz + 4, th: auto ? Math.sin(t * 0.07) * 0.2 : 0, ph: 0.9, r: Math.max(175, 1.98 * v.hw + 5) * AK(), fov: 40 }; return { tx: v.cx, ty: 0, tz: v.cz + 6, th: auto ? Math.sin(t * 0.07) * 0.28 : 0, ph: 0.8, r: Math.max(175, 1.98 * v.hw + 5) * AK(), fov: 40 }; }
}
};
E.grab = () => { if (!self.userPaused) { self.userPaused = true; self.setState({ paused: true }); } if (self.mode !== 'free') { self.lastMode = self.mode; self.mode = 'free'; self.setState({ mode: 'free' }); Object.assign(G, E.lastGoal || G); } };
E.rot = (dx, dy) => { const h = cv.clientHeight || 1; G.th -= 2 * PI * dx / h; G.ph = Math.max(0.01, Math.min(PI / 2 - 0.03, G.ph - 2 * PI * dy / h)); };
E.pan = (dx, dy) => { const h = cv.clientHeight || 1, d = G.r * Math.tan(G.fov * PI / 360) * 2; const mx = dx * d / h, my = dy * d / h; const rx = Math.cos(G.th), rz = -Math.sin(G.th), ux = -Math.cos(G.ph) * Math.sin(G.th), uy = Math.sin(G.ph), uz = -Math.cos(G.ph) * Math.cos(G.th); G.tx -= rx * mx - ux * my; G.tz -= rz * mx - uz * my; G.ty = Math.max(0, Math.min(80, G.ty + uy * my)); };
E.zoom = (f) => { G.r = Math.max(0.5, Math.min(800, G.r * f)); };
const pts = new Map(); let pd = 0, panMode = false, dragged = false, dn = [0, 0];
const on = (el, ev, fn, o) => { el.addEventListener(ev, fn, o); E.listeners.push([el, ev, fn, o]); };
on(cv, 'contextmenu', (e) => e.preventDefault());
on(cv, 'pointerdown', (e) => { try { cv.setPointerCapture(e.pointerId); } catch (x) {} pts.set(e.pointerId, [e.clientX, e.clientY]); panMode = e.button === 2 || e.shiftKey || e.ctrlKey || e.metaKey; if (pts.size === 2) { const a = [...pts.values()]; pd = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); } dragged = pts.size === 2; if (dragged) E.grab(); dn = [e.clientX, e.clientY]; });
on(cv, 'pointermove', (e) => {
if (!pts.has(e.pointerId)) return; const p = pts.get(e.pointerId), dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
if (!dragged) { if (Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 5) return; dragged = true; E.grab(); cv.style.cursor = 'grabbing'; }
if (pts.size === 1) { if (panMode) E.pan(dx, dy); else E.rot(dx, dy); }
else if (pts.size === 2) { const a = [...pts.values()], nd = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (pd > 0 && nd > 0) E.zoom(pd / nd); pd = nd; E.pan(dx / 2, dy / 2); }
});
E.pick = (cx, cy) => { const r = cv.getBoundingClientRect(), k = E.pk; if (!k || !r.width) return -1; const a = (((cx - r.left) / r.width) * 2 - 1) * k.asp / k.f, b = (1 - ((cy - r.top) / r.height) * 2) / k.f; const dx = k.X[0] * a + k.Y[0] * b - k.Z[0], dy = k.X[1] * a + k.Y[1] * b - k.Z[1], dz = k.X[2] * a + k.Y[2] * b - k.Z[2]; if (dy >= -1e-4) return -1; const t = -k.ey / dy, px = k.ex + dx * t, pz = k.ez + dz * t; for (let i = 0; i < 4; i++) if (Math.abs(px - ZC[i][0]) <= ZH[0] + 3 && Math.abs(pz - ZC[i][1]) <= ZH[1] + 3) return i; return -1; };
E.pickTent = (cx, cy) => { const r = cv.getBoundingClientRect(), k = E.pk; if (!k || !r.width) return -1; const a = (((cx - r.left) / r.width) * 2 - 1) * k.asp / k.f, b = (1 - ((cy - r.top) / r.height) * 2) / k.f; const dx = k.X[0] * a + k.Y[0] * b - k.Z[0], dy = k.X[1] * a + k.Y[1] * b - k.Z[1], dz = k.X[2] * a + k.Y[2] * b - k.Z[2]; if (dy >= -1e-4) return -1; const t = -k.ey / dy, px = k.ex + dx * t, pz = k.ez + dz * t; const sc = self.sc; if (!sc) return -1; let best = -1, bd = 1e9; for (let i = 0; i < 1152; i++) { if (sc.states[i] >= 10 || !sc.zv[Math.floor(i / 144)]) continue; const q = E.tp(i), ax = Math.abs(px - q[0]), az = Math.abs(pz - q[1]); if (ax < 2.4 && az < 3.7) { const d = ax * ax + az * az; if (d < bd) { bd = d; best = i; } } } return best; };
const up = (e) => { const was = pts.has(e.pointerId); pts.delete(e.pointerId); cv.style.cursor = 'grab'; if (e.type === 'pointerup' && was && !dragged && pts.size === 0) { const z = E.pickTent(e.clientX, e.clientY); if (z >= 0) self.openTent(z); } };
const tip = document.createElement('div'); tip.className = 'tt'; cv.parentNode.appendChild(tip); E.tip = tip; E.hov = null;
on(cv, 'pointermove', (e) => { if (pts.size > 0) { E.hov = null; tip.style.display = 'none'; return; } const hi = E.pickTent(e.clientX, e.clientY); if (hi >= 0) { const r = cv.getBoundingClientRect(); E.hov = hi; tip.innerHTML = self.tipOf(hi) || ''; tip.style.display = 'block'; tip.style.transform = 'translate(' + (e.clientX - r.left + 16) + 'px,' + (e.clientY - r.top + 16) + 'px)'; cv.style.cursor = 'pointer'; } else { E.hov = null; tip.style.display = 'none'; cv.style.cursor = 'grab'; } });
on(cv, 'pointerleave', () => { E.hov = null; tip.style.display = 'none'; });
on(cv, 'pointerup', up); on(cv, 'pointercancel', up);
on(cv, 'wheel', (e) => { e.preventDefault(); E.grab(); const dl = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY; E.zoom(Math.pow(Math.pow(0.95, Math.abs(dl * 0.01)), dl < 0 ? 1 : -1)); }, { passive: false });
/* ---------- 2D safety layer: never an empty frame ---------- */
const fb = document.createElement('canvas'); fb.className = 'fb2'; cv.parentNode.insertBefore(fb, cv); E.fb = fb; E.frames = 0;
E.paintFb = () => {
const sc = self.sc; if (!sc) return; const w = fb.clientWidth || 800, h = fb.clientHeight || 600; if (fb.width !== w || fb.height !== h) { fb.width = w; fb.height = h; }
const c = fb.getContext('2d'); c.clearRect(0, 0, w, h);
const zs = []; for (let z = 0; z < 8; z++) if (sc.zv && sc.zv[z]) zs.push(z); if (!zs.length) return;
const side = self.side, cols = [[0.84, '#34D399'], [0.94, '#F59E0B'], [1.01, '#FB7185']];
const iso = (x, y, ox, oy, s) => [ox + (x - y) * s * 0.9, oy + (x + y) * s * 0.42];
const n = zs.length, cw = w / Math.min(2, n), rows = Math.ceil(n / 2), chh = (h * 0.8) / rows;
zs.forEach((z, k) => { const gx = k % 2, gy = Math.floor(k / 2), ox = gx * cw + cw / 2, oy = h * 0.14 + gy * chh + chh * 0.28, s = Math.min(cw, chh * 2.1) / 44;
c.strokeStyle = 'rgba(56,189,248,.55)'; c.lineWidth = 1.2; const q = [iso(-2, -2, ox, oy, s), iso(26, -2, ox, oy, s), iso(26, 26, ox, oy, s), iso(-2, 26, ox, oy, s)]; c.beginPath(); q.forEach((t, i) => (i ? c.lineTo(t[0], t[1]) : c.moveTo(t[0], t[1]))); c.closePath(); c.stroke();
for (let i = 0; i < 144; i++) { const st = sc.states[z * 144 + i]; if (st >= 10) continue; const cp = Math.floor(i / 48), j = i % 48, tx = (j % 8) * 3 + cp * 0 + 0.5, ty = Math.floor(j / 8) * 3 + cp * 4.2 + 0.5 - (cp ? 0 : 0); const px = iso(tx * 1.0 + 0, ty * 1.0 * 0.0 + ty * 0.55 + cp * 0, ox, oy, s);
const col = st === 2 ? '#FB7185' : st === 1 ? '#F59E0B' : '#34D399'; const x = px[0] - cp * s * 0.0, y = px[1]; c.fillStyle = col; c.globalAlpha = 0.82; c.beginPath(); c.moveTo(x, y - s * 1.1); c.lineTo(x + s * 1.1, y + s * 0.2); c.lineTo(x, y + s * 0.8); c.lineTo(x - s * 1.1, y + s * 0.2); c.closePath(); c.fill(); c.globalAlpha = 1; }
c.fillStyle = '#E2E8F0'; c.font = '600 13px Inter,sans-serif'; c.textAlign = 'center'; const lb = sc.zl && sc.zl[z] ? sc.zl[z].name : ''; c.fillText(lb, ox, oy - s * 2); });
};
E.paintFb();
const onLost = (e) => { e.preventDefault(); fb.style.display = 'block'; E.frames = 0; E.lost = true; }; const onRest = () => { if (!E.lost) return; E.lost = false; const el = cv; self.destroyGL(); setTimeout(() => { try { self.initGL(el); } catch (err) { /* keep 2D layer */ } }, 50); };
cv.addEventListener('webglcontextlost', onLost); cv.addEventListener('webglcontextrestored', onRest);
/* ---------- frame ---------- */
const uVP = new Float32Array(16);
E.frame = (now) => {
if (!E.alive) return;
E.raf = requestAnimationFrame(E.frame);
if (!E.lost && ++E.frames === 4) fb.style.display = 'none'; else if (E.frames < 4) E.paintFb();
const dt = Math.min(0.05, Math.max(0.0001, (now - (E.last || now)) / 1000)); E.last = now;
if (!self.rm && !(typeof document !== 'undefined' && document.hidden)) E.t += dt;
const dpr = Math.min(1.5, window.devicePixelRatio || 1), W = Math.max(2, Math.round(cv.clientWidth * dpr)), Ht = Math.max(2, Math.round(cv.clientHeight * dpr));
if (cv.width !== W || cv.height !== Ht) { cv.width = W; cv.height = Ht; }
E.applyScene();
if (!E.snap && self.sc) { E.snap = 1; if (!E.pk) E.pk = { asp: W / Ht }; const g0 = presetGoal(self.mode, E.t); Object.assign(C, g0); Object.assign(G, g0); for (let q = 0; q < 8; q++) E.zs[q] = self.sc.zv[q] ? 1 : 0; E.dv = 0; }
let alpha;
if (self.mode !== 'free') {
const g = presetGoal(self.mode, E.t); E.lastGoal = g;
g.th += 2 * PI * Math.round((C.th - g.th) / (2 * PI));
Object.assign(G, g);
alpha = self.rm ? 1 : 1 - Math.exp(-dt * 2.4);
} else alpha = self.rm ? 1 : 1 - Math.pow(1 - 0.05, dt * 60);
['tx', 'ty', 'tz', 'th', 'ph', 'r', 'fov'].forEach((k) => { C[k] += (G[k] - C[k]) * alpha; });
const sp = Math.sin(C.ph), cp = Math.cos(C.ph), st = Math.sin(C.th), ct = Math.cos(C.th);
let ex = C.tx + C.r * sp * st, ey = C.ty + C.r * cp, ez = C.tz + C.r * sp * ct;
const gh = E.H(ex, ez) + 0.7; if (ey < gh) ey = gh;
let zx = ex - C.tx, zy = ey - C.ty, zz = ez - C.tz; const zl = Math.hypot(zx, zy, zz) || 1; zx /= zl; zy /= zl; zz /= zl;
const ux0 = -cp * st, uy0 = sp, uz0 = -cp * ct;
let xx = uy0 * zz - uz0 * zy, xy = uz0 * zx - ux0 * zz, xz = ux0 * zy - uy0 * zx; const xl = Math.hypot(xx, xy, xz) || 1; xx /= xl; xy /= xl; xz /= xl;
const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
const V = new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * ex + xy * ey + xz * ez), -(yx * ex + yy * ey + yz * ez), -(zx * ex + zy * ey + zz * ez), 1]);
const f = 1 / Math.tan(C.fov * PI / 360), asp = W / Ht, n = 0.3, fa = 1200;
const P = new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0]);
uVP.set(mulM(P, V)); E.pk = { ex: ex, ey: ey, ez: ez, X: [xx, xy, xz], Y: [yx, yy, yz], Z: [zx, zy, zz], f: f, asp: asp };
const zv = self.sc ? self.sc.zv : null, za = self.rm ? 1 : 1 - Math.exp(-dt * 5); for (let i = 0; i < 8; i++) E.zs[i] += (((zv ? zv[i] : (i < 4)) ? 1 : 0) - E.zs[i]) * za; { const both = zv && zv.slice(0, 4).some(Boolean) && zv.slice(4).some(Boolean) ? 1 : 0; E.dv = (E.dv || 0) + (both - (E.dv || 0)) * za; }
gl.viewport(0, 0, W, Ht); gl.clearColor(0.039, 0.055, 0.082, 1); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
const mot = self.rm ? 0 : 1, T = E.t, scan = self.rm ? 400 : ((T * 0.07) % 1) * 300, anim = self.rm ? 9 : E.t - E.anim0, act = self.sc ? self.sc.active : -1;
let u = TERR.u; gl.useProgram(TERR.p); gl.uniformMatrix4fv(u.uVP, false, uVP); gl.uniform3f(u.uCam, ex, ey, ez); gl.uniform1f(u.uT, T); gl.uniform1f(u.uScan, scan); gl.uniform1f(u.uMot, mot); gl.uniform1fv(u.uZs, E.zs); gl.uniform1f(u.uDiv, E.dv || 0);
gl.uniform4fv(u.uZ, zArr); gl.uniform3fv(u.uZC, zcArr); gl.uniform4fv(u.uC, cArr); gl.uniform4fv(u.uAC, new Float32Array(E.AC || [0, 0, 1, 1])); gl.uniform4fv(u.uAZ, new Float32Array(E.AZ || [0, 0, 1, 1])); if (E.cc) gl.uniform3fv(u.uCC, E.cc);
gl.bindVertexArray(terrVAO); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
u = TENT.u; gl.useProgram(TENT.p); gl.uniformMatrix4fv(u.uVP, false, uVP); gl.uniform3f(u.uCam, ex, ey, ez); gl.uniform1f(u.uT, T); gl.uniform1f(u.uScan, scan); gl.uniform1f(u.uAnim, anim); gl.uniform1f(u.uActive, act); gl.uniform1fv(u.uZs, E.zs); gl.uniform4fv(u.uAC, new Float32Array(E.AC || [0, 0, 1, 1])); gl.uniform1f(u.uHov, E.hov == null ? -1 : E.hov); gl.uniform1f(u.uHov, E.hov == null ? -1 : E.hov);
gl.bindVertexArray(tentVAO); gl.drawArraysInstanced(gl.TRIANGLES, 0, nTV, NT);
gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
u = LAB.u; gl.useProgram(LAB.p); gl.uniformMatrix4fv(u.uVP, false, uVP); gl.uniform3f(u.uCam, ex, ey, ez); gl.uniform1f(u.uAnim, anim); gl.uniform1f(u.uActive, act); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atlasTex); gl.uniform1i(u.uTex, 0);
gl.bindVertexArray(labVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, NT);
gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
u = FX.u; gl.useProgram(FX.p); gl.uniformMatrix4fv(u.uVP, false, uVP); gl.uniform3f(u.uCam, ex, ey, ez); gl.uniform1f(u.uT, T); gl.uniform1fv(u.uZs, E.zs);
gl.bindVertexArray(fxVAO); if (E.nfx) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, E.nfx);
gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
u = BIL.u; gl.useProgram(BIL.p); gl.uniformMatrix4fv(u.uVP, false, uVP); gl.uniform3f(u.uCam, ex, ey, ez); gl.uniform3f(u.uR, xx, xy, xz); gl.uniform3f(u.uU, yx, yy, yz); gl.uniform1fv(u.uZs, E.zs); gl.uniform1f(u.uDiv, E.dv || 0);
gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, lblTex); gl.uniform1i(u.uTex, 0);
gl.bindVertexArray(bilVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 34);
if (E.tagPos && act >= 0) {
const tdx = E.tagPos[0] - ex, tdy = 6.5 - ey, tdz = E.tagPos[1] - ez, dist = Math.hypot(tdx, tdy, tdz), g = Math.max(0, Math.min(1, (anim - 0.3) / 0.5));
u = TAG.u; gl.useProgram(TAG.p); gl.uniformMatrix4fv(u.uVP, false, uVP); gl.uniform3f(u.uPos, E.tagPos[0], 6.5, E.tagPos[1]); gl.uniform3f(u.uR, xx, xy, xz); gl.uniform3f(u.uU, yx, yy, yz); gl.uniform1f(u.uW, Math.max(5, dist * 0.15)); gl.uniform1f(u.uA, g);
gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tagTex); gl.uniform1i(u.uTex, 0);
gl.bindVertexArray(tagVAO); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
gl.bindVertexArray(null); gl.depthMask(true);
};
E.raf = requestAnimationFrame(E.frame);
return true;
}
destroyGL() {
const E = this.E; if (!E) return;
E.alive = false; cancelAnimationFrame(E.raf); if (E.fb && E.fb.parentNode) E.fb.parentNode.removeChild(E.fb); if (E.tip && E.tip.parentNode) E.tip.parentNode.removeChild(E.tip);
E.listeners.forEach((l) => l[0].removeEventListener(l[1], l[2], l[3]));
{ const _g = E.gl, _c = E.cv; setTimeout(() => { if (!_c.isConnected) { try { const x = _g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) {} } }, 0); }
this.E = null;
}

initInt(cv) {
const gl = cv.getContext('webgl2', { antialias: true, alpha: true });
if (!gl) throw new Error('webgl2');
const self = this, PI = Math.PI;
const I = (this.I = { gl: gl, cv: cv, raf: 0, alive: true, t: 0, last: 0, listeners: [], mk: [], mode: null, sel: -2, th: 0.75, ph: 1.0, r: 19, yaw: PI, pit: -0.06, ez: 5.3, tg: [0, 1.4, 0], eye: [0, 8, 14], tgt: [0, 1.4, 0], drag: 0 });
const VS = '#version 300 es\nprecision highp float;layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;uniform mat4 uVP;uniform mat4 uM;uniform mat3 uR;out vec3 vN;out vec3 vW;out vec3 vL;out vec3 vLN;void main(){vec4 w=uM*vec4(aP,1.);vW=w.xyz;vN=uR*aN;vL=aP;vLN=aN;gl_Position=uVP*w;}';
const FS = '#version 300 es\nprecision highp float;in vec3 vN;in vec3 vW;in vec3 vL;in vec3 vLN;uniform vec3 uCol;uniform vec3 uEm;uniform vec3 uS;uniform vec3 uCam;uniform float uEmK;uniform float uAlpha;uniform float uT;uniform float uKind;uniform float uPulse;uniform float uSel;uniform float uInt;out vec4 o;\n' +
'void main(){vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 V=normalize(uCam-vW);vec3 L=normalize(vec3(-.35,.9,.4));\n' +
'if(uKind>.5&&uKind<1.5){float r=length(vW.xz);vec2 g=abs(fract(vW.xz/2.+.5)-.5)*2.;float ln=1.-smoothstep(0.,.03,min(g.x,g.y));float fd=1.-smoothstep(10.,34.,r);vec3 c=vec3(.031,.047,.075)+vec3(.02,.04,.06)*fd;c+=vec3(.22,.74,.97)*ln*.22*fd;float rg=exp(-pow((r-fract(uT*.08)*34.),2.)*.12);c+=vec3(.22,.74,.97)*rg*.2;o=vec4(c,1.);return;}\n' +
'float dif=max(dot(N,L),0.);float amb=.5+.2*N.y;vec3 c=uCol*(amb+dif*.6);\n' +
'float fr=pow(1.-abs(dot(N,V)),2.5);vec3 d=(vec3(.5)-abs(vL))*uS;float e=abs(vLN.x)>.5?min(d.y,d.z):(abs(vLN.y)>.5?min(d.x,d.z):min(d.x,d.y));float edge=1.-smoothstep(0.,.05,e);\n' +
'float pl=uPulse>.5?(.5+.5*sin(uT*4.2)):0.;float k=uEmK*(1.+uSel*1.2)*(1.+pl*.9);\n' +
'c+=uEm*(edge*k+fr*.22*uEmK+uSel*.18);\n' +
'float sl=exp(-pow((vW.y-fract(uT*.18)*4.4)*3.2,2.));c+=vec3(.22,.74,.97)*sl*(.05+edge*.35);\n' +
'if(uKind>1.5){c=uEm*(1.1+.25*sin(uT*2.+vW.x))+uCol*.2;}\n' +
'if(uPulse>.5){c+=vec3(.98,.44,.52)*pl*.18;}\n' +
'float a=max(uAlpha,edge*(uAlpha<.99?.9:1.));\n' +
'o=vec4(c,a);}';
const mkP = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
const pr = gl.createProgram(); gl.attachShader(pr, mkP(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, mkP(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
const U = {}; ['uVP', 'uM', 'uR', 'uCol', 'uEm', 'uS', 'uCam', 'uEmK', 'uAlpha', 'uT', 'uKind', 'uPulse', 'uSel', 'uInt'].forEach((n) => { U[n] = gl.getUniformLocation(pr, n); });
/* unit cube */
const F = [[[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]], [[0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]], [[1, 0, 0], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]]], [[-1, 0, 0], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]], [[0, 1, 0], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]], [[0, -1, 0], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]]];
const vb = [], ib = []; F.forEach((f, k) => { f[1].forEach((p) => vb.push(p[0] * 0.5, p[1] * 0.5, p[2] * 0.5, f[0][0], f[0][1], f[0][2])); ib.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3); });
const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
const b1 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b1); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vb), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
const b2 = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b2); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ib), gl.STATIC_DRAW);
/* scene */
const parts = [];
const P = (c, pos, size, col, o) => parts.push(Object.assign({ c: c, pos: pos, size: size, col: col, ang: 0, ax: 'z', kind: 0, shell: false }, o || {}));
const SH = [0.46, 0.5, 0.55], DK = [0.085, 0.105, 0.14], MD = [0.16, 0.19, 0.24], LT = [0.62, 0.66, 0.72];
const ANG = Math.atan2(1.4, 3.5);
P(-1, [0, -0.06, 0], [80, 0.1, 80], [0, 0, 0], { kind: 1 });
P(-1, [0, 0, 0], [7.2, 0.05, 12.2], DK);
P(4, [-2.4, 0.04, 0], [2.3, 0.04, 11.6], [0.1, 0.17, 0.24]); P(4, [0, 0.04, 0], [1.9, 0.04, 11.6], [0.07, 0.1, 0.15]); P(4, [2.4, 0.04, 0], [2.3, 0.04, 11.6], [0.1, 0.17, 0.24]);
P(0, [-3.5, 1.2, 0], [0.06, 2.4, 12], SH, { shell: true }); P(0, [3.5, 1.2, 0], [0.06, 2.4, 12], SH, { shell: true }); P(0, [0, 1.2, -6], [7, 2.4, 0.06], SH, { shell: true });
P(0, [-2.4, 1.2, 6], [2.2, 2.4, 0.06], SH, { shell: true }); P(0, [2.4, 1.2, 6], [2.2, 2.4, 0.06], SH, { shell: true }); P(0, [0, 2.25, 6], [2.6, 0.3, 0.06], SH, { shell: true });
[[2.6, 6.0], [3.0, 4.0], [3.4, 2.0], [3.7, 0.5]].forEach((g) => { P(0, [0, g[0], -6], [g[1], 0.4, 0.06], SH, { shell: true }); P(0, [0, g[0], 6], [g[1], 0.4, 0.06], SH, { shell: true }); });
P(0, [-1.75, 3.1, 0], [3.77, 0.06, 12], [0.56, 0.6, 0.64], { shell: true, ang: ANG }); P(0, [1.75, 3.1, 0], [3.77, 0.06, 12], [0.56, 0.6, 0.64], { shell: true, ang: -ANG });
[-5.2, -3.1, -1, 1.1, 3.2, 5.3].forEach((z) => { P(0, [-3.42, 1.2, z], [0.1, 2.4, 0.1], MD); P(0, [3.42, 1.2, z], [0.1, 2.4, 0.1], MD); P(0, [-1.75, 3.03, z], [3.77, 0.09, 0.12], MD, { ang: ANG }); P(0, [1.75, 3.03, z], [3.77, 0.09, 0.12], MD, { ang: -ANG }); P(0, [0, 3.3, z], [2.0, 0.06, 0.08], MD); });
P(0, [0, 3.76, 0], [0.14, 0.14, 12], MD);
P(1, [-3.2, 1.95, -3.6], [0.5, 0.55, 1.6], LT); for (let k = 0; k < 5; k++) P(1, [-2.93, 1.8 + k * 0.08, -3.6], [0.04, 0.03, 1.4], MD);
P(1, [3.2, 1.95, 2.9], [0.5, 0.55, 1.6], LT); P(1, [0, 3.5, -1], [0.42, 0.3, 8.4], [0.3, 0.34, 0.4]); [-4.4, -2.4, -0.4, 1.6, 3.4].forEach((z) => P(1, [0, 3.3, z], [0.6, 0.06, 0.6], MD));
P(2, [3.4, 1.4, 3.0], [0.14, 0.9, 0.6], LT); P(2, [3.43, 1.55, 3.0], [0.04, 0.3, 0.36], DK); [-4.2, -1.2, 1.4, 4.6].forEach((z) => P(2, [3.44, 0.5, z], [0.06, 0.14, 0.14], MD)); P(2, [3.43, 2.2, -0.5], [0.05, 0.05, 11], MD); P(2, [3.43, 1.9, 3.0], [0.05, 0.6, 0.05], MD);
[-4.5, -2.7, -0.9, 0.9, 2.7, 4.5].forEach((z) => { P(3, [0, 3.05, z], [0.9, 0.08, 0.3], [0.9, 0.95, 1], { kind: 2 }); P(3, [0, 3.4, z], [0.03, 0.7, 0.03], MD); });
for (let k = 0; k < 6; k++) { const z = -4.8 + 1.5 * k; P(5, [-2.3, 0.17, z], [1.0, 0.3, 1.9], MD, { ax: 'y' }); P(5, [-2.3, 0.34, z], [0.92, 0.1, 1.8], [0.24, 0.3, 0.38]); P(5, [-2.7, 0.42, z], [0.3, 0.08, 0.5], LT); P(5, [2.3, 0.17, z], [1.0, 0.3, 1.9], MD); P(5, [2.3, 0.34, z], [0.92, 0.1, 1.8], [0.24, 0.3, 0.38]); P(5, [2.7, 0.42, z], [0.3, 0.08, 0.5], LT); }
P(6, [0, 2.6, 5.92], [0.8, 0.24, 0.06], [0.2, 0.9, 0.55], { kind: 2 }); P(6, [-1.35, 1.05, 6], [0.1, 2.1, 0.1], MD); P(6, [1.35, 1.05, 6], [0.1, 2.1, 0.1], MD); P(6, [-3.3, 0.5, 4.6], [0.18, 0.5, 0.18], [0.9, 0.2, 0.2]); [4.6, 3.4, 2.2].forEach((z) => P(6, [0, 0.07, z], [0.3, 0.02, 0.5], [0.2, 0.9, 0.55], { kind: 2 }));
P(7, [3.0, 0.55, 5.0], [0.5, 1.1, 0.5], LT); P(7, [3.0, 1.2, 5.0], [0.3, 0.14, 0.3], MD); P(7, [3.2, 0.08, 4.0], [0.08, 0.08, 2.4], MD);
const ANCH = [[-3.4, 2.3, -2.2], [-3.2, 2.4, -3.6], [3.35, 1.9, 3.0], [0, 3.4, 0.9], [0, 0.35, -1.2], [-2.3, 0.7, -1.8], [0, 2.9, 5.9], [3.0, 1.4, 5.0]];
I.anch = ANCH;
const SC3 = [[0.204, 0.827, 0.6], [0.961, 0.62, 0.043], [0.45, 0.5, 0.58], [0.984, 0.443, 0.52]], SK = [0.8, 1.0, 0.3, 1.25];
/* math */
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const persp = (f, a, n, fa) => { const t = 1 / Math.tan(f / 2), o = new Float32Array(16); o[0] = t / a; o[5] = t; o[10] = (fa + n) / (n - fa); o[11] = -1; o[14] = 2 * fa * n / (n - fa); return o; };
const look = (e, c) => { let z = [e[0] - c[0], e[1] - c[1], e[2] - c[2]]; let l = Math.hypot(z[0], z[1], z[2]); z = z.map((v) => v / l); let x = [z[2], 0, -z[0]]; l = Math.hypot(x[0], x[1], x[2]) || 1; x = x.map((v) => v / l); const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]; const o = new Float32Array(16); o[0] = x[0]; o[1] = y[0]; o[2] = z[0]; o[4] = x[1]; o[5] = y[1]; o[6] = z[1]; o[8] = x[2]; o[9] = y[2]; o[10] = z[2]; o[12] = -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]); o[13] = -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]); o[14] = -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]); o[15] = 1; return o; };
const rotM = (ax, a) => { const c = Math.cos(a), s = Math.sin(a); return ax === 'z' ? [c, s, 0, -s, c, 0, 0, 0, 1] : ax === 'x' ? [1, 0, 0, 0, c, s, 0, -s, c] : [c, 0, -s, 0, 1, 0, s, 0, c]; };
const R9 = (R) => R;
const modelOf = (p) => { const R = rotM(p.ax, p.ang), s = p.size, o = new Float32Array(16); o[0] = R[0] * s[0]; o[1] = R[1] * s[0]; o[2] = R[2] * s[0]; o[4] = R[3] * s[1]; o[5] = R[4] * s[1]; o[6] = R[5] * s[1]; o[8] = R[6] * s[2]; o[9] = R[7] * s[2]; o[10] = R[8] * s[2]; o[12] = p.pos[0]; o[13] = p.pos[1]; o[14] = p.pos[2]; o[15] = 1; p.M = o; p.R = new Float32Array(R9(R)); };
parts.forEach(modelOf);
/* markers */
const host = cv.parentNode;
for (let i = 0; i < 8; i++) { const b = document.createElement('button'); b.type = 'button'; b.className = 'mk3'; b.setAttribute('aria-label', 'Component ' + (i + 1)); b.addEventListener('click', (e) => { e.stopPropagation(); self.selComp(i); }); host.appendChild(b); I.mk.push(b); }
const on = (el, ev, fn, o) => { el.addEventListener(ev, fn, o); I.listeners.push([el, ev, fn, o]); };
let lx = 0, ly = 0, down = false;
on(cv, 'pointerdown', (e) => { down = true; lx = e.clientX; ly = e.clientY; cv.setPointerCapture && cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; });
on(cv, 'pointermove', (e) => { if (!down) return; const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY; I.drag = 1; const md = self.mdata ? self.mdata.mode : 'cutaway'; if (md === 'interior') { I.yaw -= dx * 0.005; I.pit = Math.max(-0.7, Math.min(0.6, I.pit - dy * 0.004)); } else { I.th -= dx * 0.006; I.ph = Math.max(0.25, Math.min(1.5, I.ph - dy * 0.005)); } });
const up = () => { down = false; cv.style.cursor = 'grab'; };
on(cv, 'pointerup', up); on(cv, 'pointercancel', up);
on(cv, 'wheel', (e) => { e.preventDefault(); I.zoom(e.deltaY > 0 ? -1 : 1); }, { passive: false });
I.zoom = (d) => { const md = self.mdata ? self.mdata.mode : 'cutaway'; if (md === 'interior') I.ez = Math.max(-4, Math.min(5.4, I.ez - d * 1.4)); else I.r = Math.max(6, Math.min(34, I.r * (d > 0 ? 0.8 : 1.25))); };
I.reset = () => { I.th = 0.75; I.ph = md0() === 'orbit' ? 1.05 : 0.95; I.r = md0() === 'orbit' ? 23 : 19; I.yaw = PI; I.pit = -0.06; I.ez = 5.3; I.tg = [0, 1.4, 0]; };
const md0 = () => (self.mdata ? self.mdata.mode : 'cutaway');
let aMode = 1;
I.frame = (now) => {
if (!I.alive) return; I.raf = requestAnimationFrame(I.frame);
const dt = Math.min(0.05, Math.max(0.0001, (now - (I.last || now)) / 1000)); I.last = now; I.t += dt;
const md = self.mdata || { mode: 'cutaway', sel: -1, comps: [] };
const W = Math.max(2, Math.round(cv.clientWidth * Math.min(2, window.devicePixelRatio || 1))), H = Math.max(2, Math.round(cv.clientHeight * Math.min(2, window.devicePixelRatio || 1)));
if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
if (I.mode !== md.mode) { I.mode = md.mode; if (md.mode !== 'interior') { I.r = md.mode === 'orbit' ? 23 : 19; I.ph = md.mode === 'orbit' ? 1.05 : 0.95; I.tg = [0, 1.4, 0]; } }
if (I.sel !== md.sel) { I.sel = md.sel; if (md.sel >= 0) { const a = ANCH[md.sel]; if (md.mode === 'interior') { const dx = a[0], dz = a[2] - I.ez, dy = a[1] - 1.6; I.yaw = Math.atan2(dx, dz); I.pit = Math.max(-0.7, Math.min(0.6, Math.atan2(dy, Math.hypot(dx, dz)))); } else { I.tg = [a[0] * 0.6, a[1] * 0.7 + 0.5, a[2] * 0.6]; I.r = 11; } } else if (md.mode !== 'interior') { I.tg = [0, 1.4, 0]; I.r = md.mode === 'orbit' ? 23 : 19; } }
if (!down && md.mode !== 'interior' && !self.rm) I.th += dt * (md.mode === 'cutaway' ? 0.09 : 0.06);
if (!down && md.mode === 'interior' && !self.rm && md.sel < 0) I.yaw = PI + Math.sin(I.t * 0.22) * 0.5;
let de, dt2;
if (md.mode === 'interior') { de = [0, 1.6, I.ez]; dt2 = [de[0] + Math.sin(I.yaw) * Math.cos(I.pit), de[1] + Math.sin(I.pit), de[2] + Math.cos(I.yaw) * Math.cos(I.pit)]; }
else { const s = Math.sin(I.ph); dt2 = I.tg; de = [I.tg[0] + I.r * s * Math.sin(I.th), I.tg[1] + I.r * Math.cos(I.ph), I.tg[2] + I.r * s * Math.cos(I.th)]; }
const k = self.rm ? 1 : 1 - Math.exp(-dt * (md.mode === 'interior' || aMode !== (md.mode === 'interior' ? 1 : 0) ? 3.2 : 6)); aMode = md.mode === 'interior' ? 1 : 0;
const kk = I.snap ? k : 1; I.snap = 1;
for (let q = 0; q < 3; q++) { I.eye[q] += (de[q] - I.eye[q]) * kk; I.tgt[q] += (dt2[q] - I.tgt[q]) * kk; }
const VP = mul(persp(md.mode === 'interior' ? 1.25 : 0.72, W / H, 0.05, 200), look(I.eye, I.tgt));
gl.viewport(0, 0, W, H); gl.clearColor(0.031, 0.047, 0.078, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
gl.useProgram(pr); gl.bindVertexArray(vao); gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform3f(U.uCam, I.eye[0], I.eye[1], I.eye[2]); gl.uniform1f(U.uT, I.t); gl.uniform1f(U.uInt, md.mode === 'interior' ? 1 : 0);
const sa = md.mode === 'orbit' ? 0.97 : md.mode === 'interior' ? 1 : 0.1; I.sa = (I.sa == null ? sa : I.sa + (sa - I.sa) * (self.rm ? 1 : 1 - Math.exp(-dt * 4)));
const cs = md.comps || [];
const draw = (p) => {
let col = p.col, em = [0.22, 0.74, 0.97], ek = 0.12, pu = 0, sl = 0;
if (p.c >= 0 && cs[p.c]) { const st = cs[p.c].st; em = SC3[st]; ek = SK[st]; pu = st === 3 ? 1 : 0; sl = md.sel === p.c ? 1 : 0; }
if (p.kind === 2) { col = em; }
gl.uniformMatrix4fv(U.uM, false, p.M); gl.uniformMatrix3fv(U.uR, false, p.R); gl.uniform3f(U.uCol, col[0], col[1], col[2]); gl.uniform3f(U.uEm, em[0], em[1], em[2]); gl.uniform3f(U.uS, p.size[0], p.size[1], p.size[2]); gl.uniform1f(U.uEmK, ek); gl.uniform1f(U.uPulse, pu); gl.uniform1f(U.uSel, sl); gl.uniform1f(U.uKind, p.kind);
gl.uniform1f(U.uAlpha, p.shell ? I.sa : 1);
gl.drawElements(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0);
};
gl.depthMask(true); parts.forEach((p) => { if (!p.shell) draw(p); });
gl.depthMask(I.sa > 0.95); parts.forEach((p) => { if (p.shell) draw(p); }); gl.depthMask(true);
/* markers */
const rect = cv.getBoundingClientRect(), vis = md.mode !== 'orbit';
for (let i = 0; i < 8; i++) { const a = ANCH[i], x = VP[0] * a[0] + VP[4] * a[1] + VP[8] * a[2] + VP[12], y = VP[1] * a[0] + VP[5] * a[1] + VP[9] * a[2] + VP[13], w = VP[3] * a[0] + VP[7] * a[1] + VP[11] * a[2] + VP[15], b = I.mk[i]; if (w <= 0.1 || !vis || Math.abs(x / w) > 1.1 || Math.abs(y / w) > 1.1) { b.style.opacity = 0; b.style.pointerEvents = 'none'; continue; } b.style.opacity = 1; b.style.pointerEvents = 'auto'; b.style.transform = 'translate(' + ((x / w * 0.5 + 0.5) * rect.width) + 'px,' + ((1 - (y / w * 0.5 + 0.5)) * rect.height) + 'px) translate(-50%,-50%)'; const st = cs[i] ? cs[i].st : 2; b.dataset.st = st; b.dataset.sel = md.sel === i ? 1 : 0; if (b.textContent !== (cs[i] ? cs[i].num : String(i + 1))) b.textContent = cs[i] ? cs[i].num : String(i + 1); }
};
I.raf = requestAnimationFrame(I.frame);
}
destroyInt() {
const I = this.I; if (!I) return;
I.alive = false; cancelAnimationFrame(I.raf);
I.listeners.forEach((l) => l[0].removeEventListener(l[1], l[2], l[3]));
I.mk.forEach((b) => { if (b.parentNode) b.parentNode.removeChild(b); });
{ const _g = I.gl, _c = I.cv; setTimeout(() => { if (!_c.isConnected) { try { const x = _g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) {} } }, 0); }
this.I = null;
}

renderVals() {
const st = this.state, ar = st.lang === 'ar';
const T = (e, a) => (ar ? a : e);
const D = (s) => (ar ? String(s).replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[x]).replace(/%/g, '٪').replace(/\./g, '٫') : String(s));
const ff = ar ? "'Noto Sans Arabic','Inter','Segoe UI',Tahoma,system-ui,sans-serif" : "'Inter','SF Pro Text',system-ui,sans-serif";
const CY = '#38BDF8', AMB = '#F59E0B', RD = '#E45A5F', WR = '#E7A126', OK = '#29BDE0';
const pad = (n) => String(n).padStart(3, '0');
const tentName = (n) => T('Tent ', 'خيمة ') + D(pad(n));
const mkr = (ci, n, sc, co, f, el, sla) => ({ ci: ci, id: n, sc: sc, co: co, f: f, el: el, sla: sla });
const REG = [
{ n: ['Turkey', 'تركيا'], col: '#38BDF8', pcts: [92, 81, 74], reds: [
mkr(0, 104, 'hv', 'ab', ['Compressor tripped · no cooling', 'الضاغط متوقف · لا تبريد'], 180, 360),
mkr(0, 109, 'el', 'as', ['Short circuit at distribution board', 'ماس كهربائي في لوحة التوزيع'], 60, 240),
mkr(2, 137, 'st', 'as', ['Loose frame pole · fabric tension lost', 'عمود الهيكل مرتخٍ · فقد شد القماش'], 420, 720)] },
{ n: ['Iraq', 'العراق'], col: '#34D399', pcts: [68, 41, 85], reds: [
mkr(1, 118, 'eg', 'ns', ['Emergency exit path blocked', 'مسار مخرج الطوارئ مسدود'], 312, 240),
mkr(1, 126, 'el', 'as', ['Exposed wiring at tent frame', 'أسلاك مكشوفة عند هيكل الخيمة'], 120, 240)] },
{ n: ['Egypt', 'مصر'], col: '#38BDF8', pcts: [79, 63, 88], reds: [
mkr(2, 112, 'el', 'as', ['Overloaded socket strip · heat marks', 'مشترك كهربائي محمّل · آثار حرارة'], 95, 180),
mkr(1, 142, 'wt', 'mw', ['Fonten water joint leaking', 'تسرب عند وصلة مياه فونتن'], 540, 480)] },
{ n: ['Southeast Asia', 'جنوب شرق آسيا'], col: '#34D399', pcts: [52, 71, 66], reds: [
mkr(0, 134, 'hv', 'ab', ['Cooling unit offline', 'وحدة التبريد متوقفة'], 240, 360),
mkr(2, 117, 'st', 'as', ['Roof seam torn at ridge', 'تمزق في درز السقف عند القمة'], 300, 480)] },
{ n: ['Indonesia', 'إندونيسيا'], col: '#F59E0B', pcts: [88, 76, 69], reds: [
mkr(0, 121, 'wt', 'mw', ['Water pressure drop at fonten', 'انخفاض ضغط المياه عند الفونتن'], 150, 480),
mkr(2, 130, 'el', 'as', ['Tripped breaker in tent row', 'فصل القاطع الكهربائي في صف الخيام'], 75, 240)] },
{ n: ['Pakistan', 'باكستان'], col: '#818CF8', pcts: [58, 81, 72], reds: [
mkr(1, 108, 'hv', 'ab', ['Cooling fan failure', 'تعطل مروحة التبريد'], 200, 360)] },
{ n: ['Nigeria', 'نيجيريا'], col: '#F59E0B', pcts: [64, 90, 47], reds: [
mkr(0, 115, 'eg', 'ns', ['Fire exit signage missing', 'لوحة مخرج الحريق مفقودة'], 90, 240)] },
{ n: ['Malaysia', 'ماليزيا'], col: '#818CF8', pcts: [83, 67, 78], reds: [
mkr(2, 139, 'st', 'as', ['Tent pole base cracked', 'تشقق قاعدة عمود الخيمة'], 360, 480)] }
];

REG.forEach((rg, ri) => { rg.sec = ri < 4 ? 0 : 1; });
const rp = (rg) => Math.round(rg.pcts.reduce((a, b) => a + b, 0) / 3);
const NT = 1152, base = new Array(NT), redOf = {};
REG.forEach((rg, ri) => { for (let ci = 0; ci < 3; ci++) for (let n = 0; n < 48; n++) { const idx = (ri * 3 + ci) * 48 + n, red = rg.reds.find((q) => q.ci === ci && q.id === 101 + n); const warn = !red && ((n * 37 + ci * 11 + ri * 7) % 100) < (100 - rg.pcts[ci]) * 0.45; base[idx] = red ? 2 : warn ? 1 : 0; if (red) redOf[idx] = red; } });

const sel = {}; st.selK.forEach((k) => { sel[k] = 1; });
const okA = new Array(NT);
for (let i = 0; i < NT; i++) okA[i] = !!sel[Math.floor(i / 48)];
const states = base.map((s0, i) => (okA[i] ? s0 : s0 + 10));
const rm = REG.map(() => ({ n: 0, s: [0, 0, 0] }));
const redsAll = []; let overdue = 0;
for (let i = 0; i < NT; i++) if (okA[i]) { const ri = Math.floor(i / 144); rm[ri].n++; rm[ri].s[base[i]]++; if (base[i] === 2) { redsAll.push(i); if (redOf[i].el > redOf[i].sla) overdue++; } }
const fkey = JSON.stringify(st.selK);
const ZCs = [[-85, -39.85], [85, -39.85], [-85, 39.85], [85, 39.85], [255, -39.85], [425, -39.85], [255, 39.85], [425, 39.85]];
const zl = REG.map((rg) => ({ name: T(rg.n[0], rg.n[1]).toUpperCase(), tag: rg.sec === 0 ? T('ARAFAT SECTOR', 'قطاع عرفات') : T('MINA SECTOR', 'قطاع منى'), tagCol: rg.sec === 0 ? CY : AMB, pct: D(rp(rg) + '%'), col: rg.col }));
const cl = REG.reduce((a, rg) => a.concat(rg.pcts.map((p, ci) => ({ name: T('C', 'م') + D(ci + 1), pct: D(p + '%'), p: p, col: (p >= 85 ? '#46B98D' : p >= 70 ? '#4AB5D4' : p >= 55 ? '#E7A126' : '#E45A5F') }))), []);
const nums = Array.from({ length: 48 }, (_, n) => D(101 + n));
const SECN = [[T('ARAFAT', 'عرفات'), CY], [T('MINA', 'منى'), AMB]];
const STN = [[T('Ready', 'جاهزة'), OK], [T('At risk', 'معرّضة للخطر'), WR], [T('Critical', 'حرجة'), RD]];
this.tips = base.map((s0, i) => { const ri = Math.floor(i / 144), ci = Math.floor((i % 144) / 48); return '<b>' + tentName(101 + (i % 48)) + '</b><span><i style="background:' + STN[s0][1] + '"></i>' + STN[s0][0] + ' · ' + T(REG[ri].n[0], REG[ri].n[1]) + ' · ' + T('Camp ', 'المخيم ') + D(ci + 1) + '</span>'; });
const panes = [0, 1].map((s) => {
const ris = [0, 1, 2, 3].map((k) => s * 4 + k);
const zv = REG.map((rg, ri) => rg.sec === s && rm[ri].n > 0);
let vz = ris.filter((ri) => zv[ri]); const none = vz.length === 0; if (none) vz = ris;
const vx0 = Math.min.apply(null, vz.map((i) => ZCs[i][0] - 77)), vx1 = Math.max.apply(null, vz.map((i) => ZCs[i][0] + 77)), vz0 = Math.min.apply(null, vz.map((i) => ZCs[i][1])), vz1 = Math.max.apply(null, vz.map((i) => ZCs[i][1]));
const view = { cx: (vx0 + vx1) / 2, cz: (vz0 + vz1) / 2 - 8, hw: (vx1 - vx0) / 2 * 0.86, n: vz.length };
const reds = redsAll.filter((i) => Math.floor(i / 576) === s);
const active = reds.length ? reds[st.tick % reds.length] : (vz[0] * 144);
const sc = { zv: zv, view: view, sel: -1, lang: st.lang, rtl: ar, states: states, reds: reds, active: active, activeRi: Math.floor(active / 144), activeCi: Math.floor((active % 144) / 48), selCamp: -1, tag: tentName(101 + (active % 48)), nums: nums, zl: zl, cl: cl, fkey: fkey };
this.P[s].sc = sc;
let n = 0, r = 0; ris.forEach((ri) => { n += rm[ri].n; r += rm[ri].s[0]; });
return { ac: SECN[s][1], sector: SECN[s][0] + ' ' + T('SECTOR', 'قطاع'), aria: SECN[s][0], sub: D(4) + ' ' + T('regions', 'مناطق') + ' · ' + D(12) + ' ' + T('camps', 'مخيمات') + ' · ' + D(576) + ' ' + T('tents', 'خيمة'), ready: D(n ? Math.round(r / n * 100) + '%' : '—'), none: none, n: n };
});
const tc = [0, 0, 0]; rm.forEach((r) => r.s.forEach((v, k) => { tc[k] += v; }));
const totN = tc[0] + tc[1] + tc[2];
const reds = redsAll; this.reds = redsAll;
const kids = (ri) => [0, 1, 2].map((c) => ri * 3 + c);
const dTree = [];
[0, 1].forEach((s) => {
dTree.push({ cls: 'rw sh', sty: '--ac:' + SECN[s][1], name: SECN[s][0] + ' ' + T('SECTOR', 'قطاع'), n: '', pr: 'false', on: () => {}, chv: 'chv h', ex: 'false', tg: () => {} });
[0, 1, 2, 3].forEach((k) => { const ri = s * 4 + k, ks = kids(ri), c = ks.filter((x) => sel[x]).length, open = st.exp.indexOf(ri) >= 0;
dTree.push({ cls: 'rw' + (c === 3 ? ' on' : c > 0 ? ' pt' : ''), sty: '--ac:' + SECN[s][1], name: T(REG[ri].n[0], REG[ri].n[1]), n: D(c + '/3'), pr: c === 3 ? 'true' : c > 0 ? 'mixed' : 'false', on: () => this.setK(ks, c < 3), chv: 'chv' + (open ? ' o' : ''), ex: open ? 'true' : 'false', tg: () => this.togExp(ri) });
if (open) ks.forEach((kk, ci) => dTree.push({ cls: 'rw cp' + (sel[kk] ? ' on' : ''), sty: '--ac:' + SECN[s][1], name: T('Camp ', 'المخيم ') + D(ci + 1), n: D(REG[ri].pcts[ci] + '%'), pr: sel[kk] ? 'true' : 'false', on: () => this.setK([kk], !sel[kk]), chv: 'chv h', ex: 'false', tg: () => {} })); }); });
const allK = st.selK.length === 24, aOnly = st.selK.length === 12 && st.selK.every((k) => k < 12), mOnly = st.selK.length === 12 && st.selK.every((k) => k >= 12);
const sw = [[T('ARAFAT', 'عرفات'), aOnly, () => this.setSel(Array.from({ length: 12 }, (_, i) => i))], [T('MINA', 'منى'), mOnly, () => this.setSel(Array.from({ length: 12 }, (_, i) => 12 + i))], [T('BOTH', 'الاثنان'), allK, () => this.selAll()]].map((x) => ({ name: x[0], cls: x[1] ? 'on' : '', pr: x[1] ? 'true' : 'false', on: x[2] }));
const MN = { overview: T('OVERVIEW', 'نظرة عامة'), lock: T('TARGET LOCK', 'قفل الهدف'), street: T('STREET LEVEL', 'مستوى الشارع'), top: T('TOP-DOWN', 'منظر علوي'), mountain: T('MOUNTAIN', 'زاوية الجبل'), free: T('MANUAL', 'يدوي') };
const camBtns = [['auto', T('Auto', 'تلقائي'), 'M12 3a9 9 0 109 9M12 3l3 3M12 3l-3 3'], ['overview', T('Overview', 'نظرة عامة'), 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z'], ['top', T('Top-Down', 'علوي'), 'M3 3h18v18H3zM3 12h18M12 3v18'], ['street', T('Street', 'الشارع'), 'M4 21L9 3M20 21L15 3M12 5v3M12 11v3M12 17v3'], ['lock', T('Target Lock', 'قفل'), 'M12 2v4M12 18v4M2 12h4M18 12h4M12 8a4 4 0 100 8 4 4 0 000-8z'], ['mountain', T('Mountain', 'الجبل'), 'M3 20l6-11 4 6 3-4 5 9H3z']].map((m) => { const on = st.cam === m[0]; return { label: m[1], d: m[2], cls: on ? 'on' : '', pr: on ? 'true' : 'false', on: () => this.setCam(m[0]) }; });
const DS = [['01', 'Executive Command Overview', 'نظرة القيادة التنفيذية', 'Sector KPIs · QMS · Tasks', 'مؤشرات القطاع · الجودة · المهام', 'Main.dc.html'], ['02', '3D Camp & Critical Fault Telemetry', 'القياس ثلاثي الأبعاد للمخيمات والأعطال الحرجة', '3D camps · Contractor faults', 'مخيمات ثلاثية الأبعاد · أعطال المقاولين', '09_Dashboard2_Tents_Contractors.dc.html'], ['03', 'Camp Checklist & Tent Grid', 'قائمة فحص المخيم وشبكة الخيام', 'Checklist · Tent matrix', 'القوائم · مصفوفة الخيام', '02_Camp_Checklist_and_Tent_Grid.dc.html'], ['04', 'QMS Kanban Issue Board', 'لوحة كانبان لمشكلات الجودة', 'Quality issues pipeline', 'مسار مشكلات الجودة', '04_QMS_Kanban_Issue_Board.dc.html'], ['05', 'Pilgrim Support Omnichannel', 'دعم الحجاج متعدد القنوات', 'Support channels', 'قنوات الدعم', '05_Pilgrim_Support_Omnichannel.dc.html'], ['06', 'Tasks Board', 'لوحة المهام', 'Assignments · Status', 'التكليفات · الحالة', '06_Tasks_Board.dc.html'], ['07', 'Contractor & Field Command', 'قيادة المقاولين والميدان', 'Roster · Scope · Linked entities', 'القائمة · النطاق · الكيانات المرتبطة', '11_Contractor_Field_Command.dc.html']];
const dashItems = DS.map((d) => ({ n: D(d[0]), label: T(d[1], d[2]), sub: T(d[3], d[4]), href: d[0] === '03' ? '#' : d[5], cls: 'dsi' + (d[0] === '03' ? ' cur' : ''), cur: d[0] === '03' ? 'page' : 'false' }));
const navBase = 'display:flex;align-items:center;justify-content:center;width:48px;height:44px;border-radius:12px;text-decoration:none;color:#64748B;';
const NAVI = [['Sector Breakdown', 'تفصيل القطاعات', '02_Camp_Checklist_and_Tent_Grid.dc.html', 'M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5'], ['QMS Feed', 'مشكلات الجودة', '04_QMS_Kanban_Issue_Board.dc.html', 'M12 3l10 18H2L12 3zM12 10v5M12 18v.5'], ['Analytics', 'التحليلات', 'Main.dc.html', 'M4 20V10M10 20V4M16 20v-8M22 20H2'], ['Task Board', 'لوحة المهام', '06_Tasks_Board.dc.html', 'M9 4h6a1 1 0 011 1v1H8V5a1 1 0 011-1zM6 6h12a1 1 0 011 1v13H5V7a1 1 0 011-1zM9 13l2 2 4-4'], ['Personnel', 'الكوادر', '05_Pilgrim_Support_Omnichannel.dc.html', 'M16 19v-1.5a3.5 3.5 0 00-3.5-3.5h-5A3.5 3.5 0 004 17.5V19M10 11a3 3 0 100-6 3 3 0 000 6zM20 19v-1.5a3.5 3.5 0 00-2.5-3.3M15.5 5.2a3 3 0 010 5.6']];
const navRest = NAVI.map((n) => ({ label: T(n[0], n[1]), href: n[2] === '02_Camp_Checklist_and_Tent_Grid.dc.html' ? '#' : n[2], d: n[3], sty: navBase + (n[2] === '02_Camp_Checklist_and_Tent_Grid.dc.html' ? 'color:#38BDF8;background:rgba(56,189,248,.1);' : '') }));
const roleDefs = [['General Manager', 'المدير العام'], ['GPM', 'مدير المشروع العام'], ['Arafat PM', 'مدير مشروع عرفات'], ['Mina PM', 'مدير مشروع منى']];
const roleOpts = roleDefs.map((r) => ({ v: r[0], t: T(r[0], r[1]), sel: st.role === r[0] }));
const ROLEINI = { 'General Manager': ['GM', 'م ع'], 'GPM': ['GP', 'م م'], 'Arafat PM': ['AP', 'عر'], 'Mina PM': ['MP', 'من'] };
const opLabel = T('Profile', 'الملف') + ' · ' + T(st.role, (roleDefs.filter((r) => r[0] === st.role)[0] || roleDefs[2])[1]);
const dsT = { switcher: T('Dashboards', 'لوحات المعلومات'), title: T('DASHBOARDS', 'لوحات المعلومات') };

const lsty = (on) => 'transition:color .2s;color:' + (on ? '#F8FAFC' : '#64748B') + ';font-weight:' + (on ? 700 : 600);
const R0 = [[T('Camp 2 checklist review', 'مراجعة قائمة فحص المخيم ٢'), T('14:00', '١٤:٠٠')], [T('Contractor sign-off · Al Baddad', 'اعتماد المقاول · البداد'), T('16:30', '١٦:٣٠')], [T('Water pressure re-test · Fonten', 'إعادة اختبار الضغط · فونتن'), T('Tomorrow 08:00', 'غدًا ٠٨:٠٠')], [T('Fire exit audit · Nigeria', 'تدقيق مخارج الحريق · نيجيريا'), T('Tomorrow 10:30', 'غدًا ١٠:٣٠')]];
const A0 = [[T('Arafat tent handover window opens', 'بدء نافذة تسليم خيام عرفات'), T('Day −3', 'اليوم −٣')], [T('Mina checklist deadline moved up 12h', 'تقديم موعد قائمة منى ١٢ ساعة'), T('Notice', 'تنبيه')], [T('New SLA policy for critical faults', 'سياسة مهلة جديدة للأعطال الحرجة'), T('Ops', 'العمليات')], [T('Weather advisory · heat 41°C', 'تنبيه طقس · حرارة ٤١°'), T('Advisory', 'إرشاد')]];
const mkm = (a) => a.concat(a).map((x) => ({ b: x[0], t: x[1] })).map((x) => ({ b: x.b + ' ', t: x.t }));
const t = { panel: T('CONTROL PANEL', 'لوحة التحكم'), close: T('Close', 'إغلاق'), nav: T('Global quick navigation', 'التنقل السريع'), live: T('System live', 'النظام يعمل'), keep: T('KEEP OPEN', 'إبقاء مفتوحاً'), spotTip: T('Pause / resume auto spotlight on critical tents', 'إيقاف / استئناف التسليط على الخيام الحرجة'), fwd: T('Forward / backward', 'للأمام / للخلف'), fwdTop: T('FWD', 'أمام'), fwdBot: T('BACK', 'خلف'), pan: T('Pan left / right', 'تحريك يمين / يسار'), panL: T('LEFT', 'يسار'), panR: T('RIGHT', 'يمين'), langLabel: T('Switch language', 'تبديل اللغة'), profile: T('Profile', 'الملف الشخصي'), glAria: T('Interactive 3D camp map: drag to orbit, scroll to zoom', 'خريطة ثلاثية الأبعاد تفاعلية: اسحب للدوران ومرر للتكبير'),
title: T('Camp Checklist & Tent Grid', 'قائمة فحص المخيم وشبكة الخيام'), sub: T('Arafat + Mina · 8 regions · 24 camps · 1,152 tents', 'عرفات + منى · ٨ مناطق · ٢٤ مخيمًا · ١٬١٥٢ خيمة'), noSel: T('Nothing selected', 'لا يوجد تحديد'), noSelHint: T('Use Select All in the Control Panel to restore the map', 'استخدم تحديد الكل في لوحة التحكم لاستعادة الخريطة'), overdue: T('OVERDUE TASK', 'مهمة متأخرة'), resume: T('RESUME AUTO CAMERA', 'استئناف الكاميرا التلقائية'),
selAll: T('Select All', 'تحديد الكل'), clrAll: T('Clear All', 'مسح الكل'), gSec: T('SECTORS & REGIONS', 'القطاعات والمناطق'), gCamp: T('CAMPS', 'المخيمات'), gStatus: T('READINESS STATE', 'حالة الجاهزية'), matching: T('tents shown', 'خيمة ظاهرة'), mqLbl: T('Reminders and announcements', 'التذكيرات والإعلانات'), tCrit: T('TENTS NEEDING ATTENTION', 'خيام تحتاج انتباه'), tOvr: T('OVERDUE TASK', 'مهمة متأخرة'), tClose: T('Close', 'إغلاق'), tProg: T('PROGRESS', 'التقدم'), tOverall: T('OVERALL', 'الإجمالي'), tOwn: T('COMPONENT OWNERSHIP', 'ملكية المكوّنات'), tChk: T('COMPONENT CHECKLIST', 'قائمة المكوّنات'), tMgr: T('CAMP MANAGER', 'مدير المخيم'), tZin: T('Zoom in', 'تكبير'), tZout: T('Zoom out', 'تصغير'), tReset: T('Reset', 'إعادة'), tExport: T('Export Report', 'تصدير التقرير'), tConfirm: T('Confirm Review', 'تأكيد المراجعة'), tFault: T('ACTIVE FAULT', 'عطل نشط'), tHint: T('Drag to orbit · scroll to zoom', 'اسحب للدوران · مرر للتكبير'), tOk: T('Completed', 'مكتمل'), tWr: T('In Progress', 'قيد التنفيذ'), tBd: T('Issue', 'مشكلة'), rem: T('MY REMINDERS', 'تذكيراتي'), ann: T('ANNOUNCEMENTS', 'الإعلانات') };

/* ---------- tent detail modal ---------- */
const CN = { as: ['Abu Sarhad', 'أبو سرحد'], ab: ['Al Baddad', 'البداد'], mw: ['Al Mawrid Water', 'المورد للمياه'], ns: ['Najm Safety Systems', 'نجم لأنظمة السلامة'], lg: ['Lumen Gulf Lighting', 'لومن الخليج للإضاءة'], rf: ['Rawabi Furnishing', 'روابي للتجهيز'] };
const CMP = [[['Tent shell & ribs', 'الهيكل والأضلاع'], 'as', 'M3 20L12 4l9 16H3zM12 4v16'], [['HVAC / Cooling', 'التكييف / التبريد'], 'ab', 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9'], [['Electrical panel & sockets', 'اللوحة الكهربائية والمقابس'], 'as', 'M13 2L4 14h7l-1 8 9-12h-7l1-8z'], [['Lighting fixtures', 'وحدات الإضاءة'], 'lg', 'M9 18h6M10 21h4M12 3a6 6 0 00-4 10.5V16h8v-2.5A6 6 0 0012 3z'], [['Carpet & flooring', 'السجاد والأرضيات'], 'rf', 'M3 8h18v10H3zM3 13h18'], [['Pilgrim bays & bedding', 'أسرّة الحجاج والمفروشات'], 'rf', 'M3 18V8M3 14h18v4M21 14V11a3 3 0 00-3-3h-6v6'], [['Egress & safety signage', 'المخارج ولافتات السلامة'], 'ns', 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9'], [['Water point & plumbing', 'نقطة المياه والسباكة'], 'mw', 'M12 3c3.5 4.5 6 7.5 6 11a6 6 0 11-12 0c0-3.5 2.5-6.5 6-11z']];
const FT = { hv: 1, el: 2, eg: 6, wt: 7, st: 0 };
const STT = [T('Completed', 'مكتمل'), T('In Progress', 'قيد التنفيذ'), T('Not Started', 'لم يبدأ'), T('Issue', 'مشكلة')], STC = [OK === 0 ? '' : '#34D399', '#F59E0B', '#64748B', '#FB7185'];
const MGR = [['Yusuf Al-Harbi', 'يوسف الحربي'], ['Omar Bakr', 'عمر بكر'], ['Khalid Mansour', 'خالد منصور'], ['Tariq Nasser', 'طارق ناصر'], ['Faisal Zahrani', 'فيصل الزهراني'], ['Ibrahim Yilmaz', 'إبراهيم يلماز'], ['Majed Otaibi', 'ماجد العتيبي'], ['Adel Rahman', 'عادل رحمن'], ['Bilal Ahmad', 'بلال أحمد'], ['Zaid Hakim', 'زيد حكيم'], ['Rafi Santoso', 'رافي سانتوسو'], ['Chidi Okafor', 'شيدي أوكافور'], ['Amina Bello', 'أمينة بيلو'], ['Hafiz Rahim', 'حافظ رحيم']];
let md = { open: false };
const mt = st.mt;
if (mt >= 0) {
const ri = Math.floor(mt / 144), ci = Math.floor((mt % 144) / 48), n = mt % 48, rg = REG[ri], s0 = base[mt], red = redOf[mt], sec = rg.sec, id = 101 + n, cg = ri * 3 + ci;
const stt = new Array(8).fill(0), note = new Array(8).fill('');
const NOTE = [T('Canvas, ribs and anchors verified', 'تم التحقق من القماش والأضلاع'), T('Compressor and ducting operational', 'الضاغط والمجاري تعمل'), T('Panel energised · sockets tested', 'اللوحة تعمل · المقابس مفحوصة'), T('All fixtures lit · lux within range', 'كل الوحدات مضاءة · الإضاءة ضمن المدى'), T('Carpet zones laid and bonded', 'تم تركيب السجاد وتثبيته'), T('Bays and bedding counted', 'تم عدّ الأسرّة والمفروشات'), T('Exit sign lit · path clear', 'لافتة المخرج مضاءة · المسار مفتوح'), T('Water point pressure normal', 'ضغط نقطة المياه طبيعي')];
for (let k = 0; k < 8; k++) note[k] = NOTE[k];
const h = (n * 7 + ri) % 8;
if (s0 >= 1) { stt[h] = 1; note[h] = T('Final fit-out pending sign-off', 'التجهيز النهائي بانتظار الاعتماد'); stt[(h + 4) % 8] = s0 === 1 ? 2 : 1; note[(h + 4) % 8] = s0 === 1 ? T('Scheduled for next shift', 'مجدول للوردية القادمة') : T('Installation in progress', 'التركيب قيد التنفيذ'); }
if (s0 === 2 && red) { const fi = FT[red.sc]; stt[fi] = 3; note[fi] = T(red.f[0], red.f[1]); }
const W = [1, 0.6, 0, 0.25], cp = Math.round(stt.reduce((a, v) => a + W[v], 0) / 8 * 100);
const cl2 = (v) => Math.max(0, Math.min(100, v)), pc = rg.pcts[ci];
const cah = cl2(Math.round((cp + pc) / 2)), qq = cl2(cp - 4 + ((n * 5) % 11)), imt = cl2(cp + 3 - ((n * 7) % 13)), ov = Math.round((cah + qq + imt) / 3);
const plan = (ov >= 85 && s0 < 2) ? [T('On plan', 'ضمن الخطة'), '#34D399'] : ov >= 60 ? [T('Behind plan', 'متأخر عن الخطة'), '#F59E0B'] : [T('Off plan', 'خارج الخطة'), '#FB7185'];
const sp = [[T('Operational', 'تشغيلية'), '#34D399'], [T('At Risk', 'معرّضة للخطر'), '#F59E0B'], [T('Critical', 'حرجة'), '#FB7185']][s0];
const tr = [[T('Cahiziye', 'الجاهزية'), T('الجاهزية', 'Cahiziye'), cah, '#38BDF8'], [T('Quality & Quantity', 'الجودة والكمية'), '', qq, '#34D399'], [T('Imtithal', 'الامتثال'), '', imt, '#F59E0B']].map((x) => ({ name: x[0], v: D(x[2] + '%'), sty: 'width:' + x[2] + '%;background:' + x[3] + ';box-shadow:0 0 10px ' + x[3] }));
const camReds = rg.reds.filter((q) => q.ci === ci).length, mi = MGR[cg % MGR.length], mgrN = T(mi[0], mi[1]);
const ovd = red && red.el > red.sla;
const hh = (m) => Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');
md = { open: true, auto: !!st.auto, autoLbl: T('AUTO SPOTLIGHT · CLOSES IN ', 'تسليط تلقائي · يُغلق خلال ') + D(st.ar) + T('s', 'ث'), autoPct: Math.round(Math.max(0, st.ar - 1) / 10 * 100), photo: '/dc-assets/82a583310f.jpg', id: tentName(id), sub: T('Tent Detail', 'تفاصيل الخيمة') + ' · ' + T('Camp ', 'المخيم ') + D(ci + 1) + ' · ' + SECN[sec][0] + ' · ' + T('Package ', 'الحزمة ') + 'ABCDEFGH'[ri] + ' · ' + D(1447), pill: sp[0], pillSty: 'color:' + sp[1] + ';box-shadow:inset 0 0 0 1px ' + sp[1] + '66;background:' + sp[1] + '14', pdot: 'background:' + sp[1],
ov: D(ov + '%'), plan: plan[0], planSty: 'color:' + plan[1], tracks: tr, fault: !!red, faultTxt: red ? T(red.f[0], red.f[1]) : '', ovd: ovd, ovdTxt: red ? T('SLA ', 'المهلة ') + D(hh(red.sla)) + ' · ' + T('elapsed ', 'المنقضي ') + D(hh(red.el)) : '',
map: CMP.map((c, k) => ({ name: T(c[0][0], c[0][1]), who: T(CN[c[1]][0], CN[c[1]][1]), d: c[2], col: STC[stt[k]], st: STT[stt[k]], sel: st.msel === k ? ' sel' : '', on: () => this.selComp(k) })),
list: CMP.map((c, k) => ({ num: D(k + 1), name: T(c[0][0], c[0][1]), note: note[k], st: STT[stt[k]], col: STC[stt[k]], cls: 'ci' + (st.msel === k ? ' sel' : '') + (stt[k] === 3 ? ' bad' : ''), on: () => this.selComp(k) })),
mgrName: mgrN, mgrRole: T('Camp Manager', 'مدير المخيم'), mgrCamp: T('Camp ', 'المخيم ') + D(ci + 1) + ' · ' + SECN[sec][0], mgrNote: camReds ? D(camReds) + ' ' + T('open faults escalated · on site', 'أعطال مفتوحة مصعّدة · في الموقع') : T('All checklists verified · on site', 'كل القوائم متحقق منها · في الموقع'), mgrExt: T('Ext. ', 'داخلي ') + D(2400 + cg), mgrIni: mgrN.split(' ').map((w) => w[0]).slice(0, 2).join(''), mgrBg: 'background:linear-gradient(160deg,hsl(' + (190 + (cg * 37) % 120) + ',48%,34%),hsl(' + (218 + (cg * 37) % 120) + ',44%,14%))',
last: T('Last field update · ', 'آخر تحديث ميداني · ') + D(12 + (n % 40)) + ' ' + T('min ago', 'دقيقة') + ' · ' + mgrN,
comps: stt.map((v) => ({ st: v })) };
this.mdata = { mode: st.mmode, sel: st.msel, comps: stt.map((v, k) => ({ st: v, num: D(k + 1) })) };
}

return {
dir: ar ? 'rtl' : 'ltr', rootCls: ar ? 'rtl' : 'ltr',
rootSty: 'position:relative;width:1920px;height:1080px;background:#080C14;color:#E2E8F0;overflow:hidden;display:flex;flex-direction:column;font-family:' + ff,
t: t, stop: (e) => { if (e && e.stopPropagation) e.stopPropagation(); }, md: md, setICanvas: this.setICanvas, setCanvasL: this.setCanvasL, setCanvasR: this.setCanvasR, mdClose: () => this.closeTent(), mdMode: [['interior', T('Enter Interior', 'دخول الداخل'), 'M4 20V9l8-5 8 5v11M10 20v-6h4v6'], ['cutaway', T('Cutaway', 'مقطع'), 'M3 12s4-7 9-7 9 7 9 7-4 7-9 7-9-7-9-7zM12 9a3 3 0 100 6 3 3 0 000-6z'], ['orbit', T('Orbit', 'مدار'), 'M12 3a9 9 0 109 9M12 3l3 3M12 3l-3 3']].map((x) => ({ label: x[1], d: x[2], cls: 'cb' + (st.mmode === x[0] ? ' on' : ''), on: () => this.setMode(x[0]) })), mdReset: () => this.mdReset(), zIn: () => this.mdZoom(1), zOut: () => this.mdZoom(-1),
fbCls: 'fbtn' + (st.drawer ? ' on' : ''), drExp: st.drawer ? 'true' : 'false', drToggle: () => this.setState({ drawer: !st.drawer }), drClose: () => this.setState({ drawer: false }), drCls: 'dr' + (st.drawer ? ' open' : ''),
stats: [{ v: D(tc[0]), l: T('READY', 'جاهزة'), col: OK }, { v: D(tc[1]), l: T('AT RISK', 'معرّضة للخطر'), col: WR }, { v: D(tc[2]), l: T('CRITICAL', 'حرجة'), col: RD }], overdueN: D(overdue),
showTxt: T('Showing ', 'يعرض ') + D(totN) + ' ' + T('of', 'من') + ' ' + D(NT) + ' ' + T('tents', 'خيمة'), camTxt: T('CAMERA · ', 'الكاميرا · ') + (MN[this.P[0].mode] || MN.overview),
dTree: dTree, sw: sw, pl: panes[0], pr: panes[1], camBtns: camBtns, fCount: st.selK.length < 24, matchN: D(totN),
selAll: () => this.selAll(), clearAll: () => this.clearAll(), resume: () => this.resume(), rem: mkm(R0), ann: mkm(A0),
toggleLang: () => this.toggleLang(), enSty: lsty(!ar), arSty: lsty(ar), ini: T(ROLEINI[st.role][0], ROLEINI[st.role][1]), opLabel: opLabel, roleOpts: roleOpts, dashItems: dashItems, navRest: navRest, dsT: dsT, dsCls: 'dsw' + (st.dsOpen ? ' open' : ''), dsExp: st.dsOpen ? 'true' : 'false', dsToggle: () => this.setState({ dsOpen: !st.dsOpen }), dsLeave: () => { if (st.dsOpen) this.setState({ dsOpen: false }); }, onRole: (e) => { const v = e && e.target ? e.target.value : ''; if (v) this.setState({ role: v }); }, keepOpen: () => this.keepOpen(), spotOn: st.spot ? 'true' : 'false', spotToggle: () => this.spotToggle(), spotPct: st.mt >= 0 ? 100 : Math.round((15 - st.cd) / 15 * 100), spotLbl: !st.spot ? T('AUTO SPOTLIGHT · OFF', 'التسليط التلقائي · متوقف') : st.mt >= 0 ? T('AUTO SPOTLIGHT · LIVE', 'التسليط التلقائي · مباشر') : T('AUTO SPOTLIGHT · NEXT ', 'التسليط التلقائي · التالي ') + D(st.cd) + T('s', 'ث'), setVSL: this.setVSL, setHSL: this.setHSL, setVSR: this.setVSR, setHSR: this.setHSR, glFail: st.glFail };
}
}
