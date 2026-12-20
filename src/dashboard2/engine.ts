// @ts-nocheck
/* eslint-disable */
/**
 * Engine for Dashboard 2 (3D camp tents & contractor faults).
 * Ported 1:1 from design "09_Dashboard2_Tents_Contractors": the WebGL2 scene, shaders, camera presets,
 * auto-scan slideshow and the view-model all behave exactly like the approved design.
 * All data (REG / CO / SC below) is MOCK data in this one place; swap for API-backed values when endpoints exist.
 * Lifecycle: the engine owns one rAF loop, one 300 ms ticker and its listeners and releases every one of them
 * (plus the WebGL context) in componentWillUnmount, so mounting/unmounting the screen leaks nothing.
 */
export class DCLogic {
  props: any; state: any = {}; _l: (() => void) | null = null;
  constructor(props: any) { this.props = props; }
  start() {} stop() {}
  setState(p: any) { this.state = Object.assign({}, this.state, typeof p === 'function' ? p(this.state) : p); if (this._l) this._l(); }
}

export class Dashboard2Engine extends DCLogic {
constructor(props) {
super(props);
this.state = { lang: (props && props.lang) || 'en', fi: 0, regTick: 0, fTick: 0, mode: 'overview', paused: false, glFail: false, slTick: 0, selZone: -1, selCamp: -1, hSec: 0, secSel: [], cpage: 0, hReg: [], hDone: false, hCamp: [], modal: null, role: 'GPM', dsOpen: false };
this.next = Date.now() + 4600; this.slideNext = Date.now() + 8000; this.cNext = Date.now() + 6000; this.cPages = 1; this.hover = false; this.nFL = 9; this.userPaused = false; this.mode = 'overview'; this.E = null; this.sc = null;
this.rm = typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
this.setCanvas = (el) => {
if (!el) {
// Detached: stop the loop and listeners now; free the GL context on the next task unless the same canvas is re-attached (React StrictMode re-attaches refs).
const gl = this.E && this.E.gl; this.destroyGL(false); this.cv = null;
if (gl) { this._pendGl = gl; clearTimeout(this._pendTm); this._pendTm = setTimeout(() => { if (this._pendGl === gl && !this.cv) { try { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) {} } this._pendGl = null; }, 0); }
return;
}
if (this.cv === el && this.E) return;
this.destroyGL(); this.cv = el; clearTimeout(this._pendTm); this._pendGl = null;
try { this.initGL(el); } catch (err) { if (typeof console !== 'undefined') console.warn('[Dashboard2] WebGL init failed', err); this.destroyGL(); this.setState({ glFail: true }); }
};
this.slideToggle = () => {
if (this.userPaused) { this.userPaused = false; this.next = Date.now() + 1500; this.slideNext = Date.now() + 8000; if (this.mode === 'free') this.mode = 'overview'; this.setState({ paused: false, selCamp: -1, mode: this.mode, slTick: this.state.slTick + 1 }); }
else { this.userPaused = true; this.setState({ paused: true }); }
};
}
start() {
if (typeof window !== 'undefined') {
this.stop();
this._key = (e) => { if (e.key === 'Escape') { if (this.state.modal != null) this.closeModal(); else if (this.state.dsOpen) this.setState({ dsOpen: false }); } };
window.addEventListener('keydown', this._key);
if (!this.rm) this._tm = setInterval(() => {
if (typeof document !== 'undefined' && document.hidden) return;
const now = Date.now();
if (now >= this.cNext) { this.cNext = now + 6000; if ((this.cPages || 1) > 1 && this.state.modal == null) this.setState({ cpage: this.state.cpage + 1 }); }
if (this.userPaused || this.state.modal != null) { this.next = now + 2200; this.slideNext = now + 8000; return; }
if (now >= this.slideNext) { const M = ['overview', 'lock', 'street', 'top', 'mountain'], i = M.indexOf(this.mode); this.slideNext = now + 8000; this.mode = M[(i + 1) % M.length]; this.setState({ mode: this.mode, slTick: this.state.slTick + 1 }); }
if (this.hover) { this.next = now + 2200; return; }
if (now < this.next) return;
let nx = (this.state.fi + 1) % this.nFL; const zvv = this.zvis || [];
for (let k = 0; k < this.nFL && zvv[this.FLreg[nx]] === false; k++) nx = (nx + 1) % this.nFL;
this.go(nx, 4600);
}, 300);
}
}
componentWillUnmount() { this.stop(); this.destroyGL(); clearTimeout(this._pendTm); }
stop() { if (this._tm) { clearInterval(this._tm); this._tm = 0; } if (this._key && typeof window !== 'undefined') { window.removeEventListener('keydown', this._key); this._key = null; } }
go(fi, dwell) {
const s = this.state;
this.next = Date.now() + dwell;
this.setState({ fi: fi, selCamp: -1, fTick: s.fTick + 1, regTick: s.regTick + (this.regOf(fi) !== this.regOf(s.fi) ? 1 : 0) });
}
regOf(fi) { return (this.FLreg || [])[fi]; }
selectZone(ri, clear) {
const nz = (clear || this.state.selZone === ri) ? -1 : ri, p = { selZone: nz, selCamp: -1, hSec: 0, hReg: nz >= 0 ? [nz] : [], hDone: false, hCamp: [] };
if (nz >= 0 && (this.FLreg || [])[this.state.fi] !== nz) { const k = (this.FLreg || []).indexOf(nz); if (k >= 0) { this.next = Date.now() + 9000; p.fi = k; p.fTick = this.state.fTick + 1; p.regTick = this.state.regTick + 1; } }
this.setState(p);
}
focusCamp(ri, ci) {
const gi = ri * 3 + ci, s = this.state;
if (s.selCamp === gi) { this.setState({ selCamp: -1, hCamp: [] }); return; }
const FR = this.FLreg || [], FC = this.FLci || []; let k = -1;
for (let i = 0; i < FR.length; i++) if (FR[i] === ri && FC[i] === ci) { k = i; break; }
if (k < 0) k = FR[s.fi] === ri ? s.fi : FR.indexOf(ri);
this.userPaused = true; this.mode = 'overview'; this.next = Date.now() + 9000;
const p = { selCamp: gi, selZone: ri, mode: 'overview', paused: true, hSec: 0, hReg: [ri], hDone: true, hCamp: [ci] };
if (k >= 0 && k !== s.fi) { p.fi = k; p.fTick = s.fTick + 1; p.regTick = s.regTick + (FR[k] !== FR[s.fi] ? 1 : 0); }
this.setState(p);
}
hSync(h) {
const s = this.state, p = Object.assign({}, h), FR = this.FLreg || [], FC = this.FLci || [];
const R = p.hReg !== undefined ? p.hReg : s.hReg, C = p.hCamp !== undefined ? p.hCamp : s.hCamp, SS = p.secSel !== undefined ? p.secSel : s.secSel, dn = p.hDone !== undefined ? p.hDone : s.hDone;
const vis = (ri) => (SS.length === 0 || SS.indexOf(ri < 4 ? 0 : 1) >= 0) && (R.length === 0 || R.indexOf(ri) >= 0);
const nz = R.length === 1 ? R[0] : -1; p.selZone = nz; p.selCamp = -1;
let k = -1;
if (nz >= 0 && dn && C.length === 1) { for (let i = 0; i < FR.length; i++) if (FR[i] === nz && FC[i] === C[0]) { k = i; break; } p.selCamp = nz * 3 + C[0]; this.userPaused = true; this.mode = 'overview'; p.paused = true; p.mode = 'overview'; }
if (k < 0 && FR.length && !vis(FR[s.fi])) { for (let i = 0; i < FR.length; i++) if (vis(FR[i])) { k = i; break; } }
if (k < 0 && nz >= 0 && FR[s.fi] !== nz) k = FR.indexOf(nz);
if (k >= 0 && k !== s.fi) { this.next = Date.now() + 9000; p.fi = k; p.fTick = s.fTick + 1; p.regTick = s.regTick + (FR[k] !== FR[s.fi] ? 1 : 0); }
p.cpage = 0; this.cNext = Date.now() + 8000;
this.setState(p);
}
hSecToggle(i) { const s = this.state, n = s.secSel.indexOf(i) >= 0 ? s.secSel.filter((x) => x !== i) : s.secSel.concat([i]).sort(); const R = s.hReg.filter((ri) => n.indexOf(ri < 4 ? 0 : 1) >= 0); this.hSync({ secSel: n, hReg: R, hDone: false, hCamp: [] }); }
hAllReg(k) { const s = this.state, mine = [0, 1, 2, 3].map((x) => x + 4 * k), has = mine.every((r) => s.hReg.indexOf(r) >= 0); const R = has ? s.hReg.filter((r) => mine.indexOf(r) < 0) : s.hReg.filter((r) => mine.indexOf(r) < 0).concat(mine); this.hSync({ hReg: R.sort((a, b) => a - b), hDone: false, hCamp: [] }); }
cStep(d) { const n = this.cPages || 1; this.cNext = Date.now() + 10000; this.setState({ cpage: (((this.state.cpage + d) % n) + n) % n }); }
hResetSec() { this.hSync({ hReg: [], hDone: false, hCamp: [] }); }
hToggleReg(ri) { const s = this.state, R = s.hReg.indexOf(ri) >= 0 ? s.hReg.filter((r) => r !== ri) : s.hReg.concat([ri]); this.hSync({ hReg: R, hDone: false, hCamp: [] }); }
hNext() { const s = this.state; if (s.hReg.length) this.hSync({ hDone: true, hCamp: [] }); }
hResetReg() { this.hSync({ hDone: false, hCamp: [] }); }
hToggleCamp(ci) { const s = this.state, C = s.hCamp.indexOf(ci) >= 0 ? s.hCamp.filter((c) => c !== ci) : s.hCamp.concat([ci]); this.hSync({ hDone: true, hCamp: C }); }
openModal(fi) { this.setState({ modal: fi }); }
closeModal() { this.setState({ modal: null }); this.next = Date.now() + 3000; }
manualMode(m) { this.mode = m; this.userPaused = true; this.setState({ mode: m, paused: true }); }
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
HD + `in vec3 vN;in vec3 vL;in vec3 vW;in float vKind;in float vState;in float vAct;in float vIdx;uniform vec3 uCam;uniform float uT;uniform float uScan;uniform float uZs[8];uniform vec4 uAC;out vec4 o;
void main(){vec3 N=normalize(vN);vec3 V=normalize(uCam-vW);vec3 L=normalize(vec3(-.4,.8,.45));
float dif=max(dot(N,L),0.);float amb=.36+.2*N.y;
float s2=step(1.5,vState),s1=step(.5,vState)*(1.-s2);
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
float zw=uZs[int(floor(vIdx/144.))];if(zw<.03)discard;float lu=dot(c,vec3(.3,.59,.11));c=mix(vec3(lu)*.62,c,zw);
o=vec4(c,1.);}`, ['uVP', 'uCam', 'uT', 'uScan', 'uAnim', 'uActive', 'uZs', 'uAC']);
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
if (E.skey !== sc.lang) {
E.skey = sc.lang;
const d = new Float32Array(NT * 4);
for (let i = 0; i < NT; i++) { const p = E.tp(i); d[i * 4] = p[0]; d[i * 4 + 1] = p[1]; d[i * 4 + 2] = sc.states[i]; d[i * 4 + 3] = i; }
gl.bindBuffer(gl.ARRAY_BUFFER, instBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d);
E.buildAtlas(sc); E.akey = '';
const hx = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; E.cc = new Float32Array(72); sc.cl.forEach((z, i) => E.cc.set(hx(z.col), i * 3));
}
if (E.fdirty) { E.fdirty = false; E.buildAtlas(sc); E.akey = ''; }
const k2 = sc.lang + '|' + sc.active + '|' + sc.activeRi + '|' + sc.activeCi;
if (E.akey !== k2) {
E.akey = k2;
const f = [], push = (x, y, z, sx, sy, k, s) => { f.push(x, y, z, sx, sy, k, s); };
sc.reds.forEach((r) => { const p = E.tp(r), a = r === sc.active; push(p[0], 0.12, p[1], a ? 14 : 9, 0, 0, a ? 1 : 0.6); push(p[0], 3.2, p[1], 1.1, a ? 26 : 10, 1, a ? 1 : 0.5); push(p[0], 0.2, p[1], a ? 17 : 8, 0, 2, a ? 1 : 0.55); if (a) push(p[0], 0.24, p[1], 12, 0, 4, 1); });
ZC.forEach((z) => { [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => push(z[0] + sx * ZH[0], 0, z[1] + sz * ZH[1], 1.4, 10, 3, 1))); });
for (let ri = 0; ri < 8; ri++) for (let ci = 0; ci < 3; ci++) { const c = campC(ri, ci); [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => push(c[0] + sx * CH[0], 0, c[1] + sz * CH[1], 0.7, 4.5, 3, 0.7))); }
E.nfx = f.length / 7; gl.bindBuffer(gl.ARRAY_BUFFER, fxBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(f));
const b = []; ZC.forEach((z, i) => b.push(z[0], 15, z[1] - ZH[1] - 1, 78, i, 1)); 
for (let ri = 0; ri < 8; ri++) for (let ci = 0; ci < 3; ci++) { const c = campC(ri, ci); b.push(c[0], 6.5, c[1] - CH[1] - 1, 34, 8 + ri * 3 + ci, 0.9); }
b.push(-45, 40, -84, 100, 32, 1, 295, 40, -84, 100, 33, 1); bilData.set(b); gl.bindBuffer(gl.ARRAY_BUFFER, bilBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, bilData);
E.tagPos = E.tp(sc.active); E.buildTag(sc.tag); E.buildLabels(sc);
const ac = campC(sc.activeRi, sc.activeCi); E.AC = [ac[0], ac[1], CH[0], CH[1]]; E.AZ = [ZC[sc.activeRi][0], ZC[sc.activeRi][1], ZH[0], ZH[1]]; E.ac = ac; E.zc = ZC[sc.activeRi];
}
};
document.fonts && document.fonts.ready && document.fonts.ready.then(() => { E.fdirty = true; });
/* ---------- camera ---------- */
const C = (E.cam = { tx: 0, ty: 0, tz: 6, th: 0.0, ph: 0.8, r: 300, fov: 40 });
const G = (E.goal = { tx: 0, ty: 0, tz: 6, th: 0.0, ph: 0.8, r: 300, fov: 40 });
const mulM = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const presetGoal = (mode, t) => {
const auto = !self.userPaused && !self.rm, ap = E.tp(self.sc ? self.sc.active : 0), ac = E.ac || campC(0, 0), zc = E.zc || ZC[0];
switch (mode) {
case 'top': { const v = self.sc && self.sc.view ? self.sc.view : { cx: 0, cz: 0, hw: 162 }; return { tx: v.cx, ty: 0, tz: v.cz + 6, th: 0, ph: 0.02, r: Math.max(175, 1.98 * v.hw + 5) * 1.12, fov: 36 }; }
case 'street': return { tx: ac[0], ty: 1.6, tz: ac[1] + (auto ? Math.sin(t * 0.14) * 14 : 6), th: 0, ph: 1.5, r: 20, fov: 62 };
case 'lock': return { tx: ap[0], ty: 1.8, tz: ap[1], th: 0.6 + (auto ? t * 0.16 : 0), ph: 1.05, r: 20, fov: 46 };
case 'mountain': return { tx: zc[0], ty: 4, tz: zc[1] + 10, th: PI - 0.3 + (auto ? Math.sin(t * 0.07) * 0.4 : 0), ph: 1.05, r: 120, fov: 40 };
default: { if (self.sc && self.sc.selCamp >= 0) { const cc = campC(self.sc.activeRi, self.sc.activeCi); return { tx: cc[0], ty: 0, tz: cc[1] + 3, th: auto ? Math.sin(t * 0.07) * 0.2 : 0, ph: 0.95, r: 92, fov: 40 }; } const v = self.sc && self.sc.view ? self.sc.view : { cx: 0, cz: 0, hw: 162, n: 4 }; if (v.n === 1) return { tx: v.cx, ty: 0, tz: v.cz + 4, th: auto ? Math.sin(t * 0.07) * 0.2 : 0, ph: 0.9, r: Math.max(175, 1.98 * v.hw + 5), fov: 40 }; return { tx: v.cx, ty: 0, tz: v.cz + 6, th: auto ? Math.sin(t * 0.07) * 0.28 : 0, ph: 0.8, r: Math.max(175, 1.98 * v.hw + 5), fov: 40 }; }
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
const up = (e) => { const was = pts.has(e.pointerId); pts.delete(e.pointerId); cv.style.cursor = 'grab'; if (e.type === 'pointerup' && was && !dragged && pts.size === 0) { const z = E.pick(e.clientX, e.clientY); if (z >= 0) self.selectZone(z); } };
on(cv, 'pointerup', up); on(cv, 'pointercancel', up);
on(cv, 'wheel', (e) => { e.preventDefault(); E.grab(); const dl = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY; E.zoom(Math.pow(Math.pow(0.95, Math.abs(dl * 0.01)), dl < 0 ? 1 : -1)); }, { passive: false });
/* ---------- frame ---------- */
const uVP = new Float32Array(16);
E.frame = (now) => {
if (!E.alive) return;
E.raf = requestAnimationFrame(E.frame);
const dt = Math.min(0.05, Math.max(0.0001, (now - (E.last || now)) / 1000)); E.last = now;
if (!self.rm && !(typeof document !== 'undefined' && document.hidden)) E.t += dt;
const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.max(2, Math.round(cv.clientWidth * dpr)), Ht = Math.max(2, Math.round(cv.clientHeight * dpr));
if (cv.width !== W || cv.height !== Ht) { cv.width = W; cv.height = Ht; }
E.applyScene();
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
u = TENT.u; gl.useProgram(TENT.p); gl.uniformMatrix4fv(u.uVP, false, uVP); gl.uniform3f(u.uCam, ex, ey, ez); gl.uniform1f(u.uT, T); gl.uniform1f(u.uScan, scan); gl.uniform1f(u.uAnim, anim); gl.uniform1f(u.uActive, act); gl.uniform1fv(u.uZs, E.zs); gl.uniform4fv(u.uAC, new Float32Array(E.AC || [0, 0, 1, 1]));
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
destroyGL(release = true) {
const E = this.E; if (!E) return;
E.alive = false; cancelAnimationFrame(E.raf);
E.listeners.forEach((l) => l[0].removeEventListener(l[1], l[2], l[3]));
if (release) { try { const x = E.gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) {} }
this.E = null;
}
renderVals() {
const st = this.state, ar = st.lang === 'ar';
const T = (e, a) => (ar ? a : e);
const D = (s) => (ar ? String(s).replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[x]).replace(/%/g, '٪').replace(/\./g, '٫') : String(s));
const ff = ar ? "'Noto Sans Arabic','Inter','Segoe UI',Tahoma,system-ui,sans-serif" : "'Inter','SF Pro Text',system-ui,sans-serif";
const RS = '#E45A5F', AM = '#D9A441', SL = '#B9C5D6';
const pad = (n) => String(n).padStart(3, '0');
const tentName = (n) => T('Tent ', 'خيمة ') + D(pad(n));
const fmt = (m) => { const h = Math.floor(m / 60), mm = m % 60; return ar ? D(h) + ' س ' + D(String(mm).padStart(2, '0')) + ' د' : h + 'h ' + String(mm).padStart(2, '0') + 'm'; };

/* ---------- reference data ---------- */
const SC = {
el: { n: ['Electrical', 'الكهرباء'], d: 'M13 2L4 14h7l-1 8 9-12h-7l1-8z' },
hv: { n: ['HVAC / Compressor', 'التكييف / الضاغط'], d: 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 6l2.5-1.5M9.5 19.5L12 18l2.5 1.5' },
wt: { n: ['Water / Fonten', 'المياه / فونتن'], d: 'M12 3c3.5 4.5 6 7.5 6 11a6 6 0 11-12 0c0-3.5 2.5-6.5 6-11z' },
eg: { n: ['Egress / Safety', 'المخارج / السلامة'], d: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9' },
st: { n: ['Structural / Fit-out', 'الهيكل / التجهيز'], d: 'M3 20L12 4l9 16H3zM12 4v16' }
};
const CO = {
as: { n: ['Abu Sarhad', 'أبو سرحد'], i: ['AS', 'أس'], issues: 15, crit: 0 },
ab: { n: ['Al Baddad', 'البداد'], i: ['AB', 'بد'], issues: 9, crit: 0 },
mw: { n: ['Al Mawrid Water', 'المورد للمياه'], i: ['MW', 'مو'], issues: 6, crit: 0 },
ns: { n: ['Najm Safety Systems', 'نجم لأنظمة السلامة'], i: ['NS', 'نج'], issues: 4, crit: 0 }
};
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
REG.forEach((rg, ri) => { rg.sec = ri < 4 ? 0 : 1; rg.reds.forEach((q) => { CO[q.co].crit++; }); });
const FL = []; REG.forEach((r, ri) => r.reds.forEach((x, k) => FL.push({ ri: ri, k: k, x: x })));
this.nFL = FL.length; this.FLreg = FL.map((f) => f.ri); this.FLci = FL.map((f) => f.x.ci);
const fi = Math.min(st.fi, FL.length - 1), cf = FL[fi], reg0 = REG[cf.ri], x = cf.x, sc = SC[x.sc], co = CO[x.co];
const reg = { n: reg0.n, camp: [('Camp ' + (x.ci + 1)), 'المخيم ' + (x.ci + 1)] };
const fcs = st.selCamp >= 0 ? st.selCamp % 3 : x.ci;

/* ---------- selection → visible zones ---------- */
const ZCs = [[-85, -39.85], [85, -39.85], [-85, 39.85], [85, 39.85], [255, -39.85], [425, -39.85], [255, 39.85], [425, 39.85]];
const zv = REG.map((rg, ri) => (st.secSel.length === 0 || st.secSel.indexOf(rg.sec) >= 0) && (st.hReg.length === 0 || st.hReg.indexOf(ri) >= 0));
this.zvis = zv;
const vz = []; zv.forEach((v, i) => { if (v) vz.push(i); });
const vx0 = Math.min.apply(null, vz.map((i) => ZCs[i][0] - 77)), vx1 = Math.max.apply(null, vz.map((i) => ZCs[i][0] + 77)), vz0 = Math.min.apply(null, vz.map((i) => ZCs[i][1])), vz1 = Math.max.apply(null, vz.map((i) => ZCs[i][1]));
const view = { cx: (vx0 + vx1) / 2, cz: (vz0 + vz1) / 2, hw: (vx1 - vx0) / 2, n: vz.length };
/* ---------- 3D scene snapshot ---------- */
const NT = REG.length * 144, states = new Array(NT), reds = [];
REG.forEach((rg, ri) => { for (let ci = 0; ci < 3; ci++) for (let n = 0; n < 48; n++) { const idx = (ri * 3 + ci) * 48 + n, red = rg.reds.some((q) => q.ci === ci && q.id === 101 + n); const warn = !red && ((n * 37 + ci * 11 + ri * 7) % 100) < (100 - rg.pcts[ci]) * 0.45; states[idx] = red ? 2 : warn ? 1 : 0; if (red) reds.push(idx); } });
let nWarn = 0, nVis = 0, nRed = 0; states.forEach((s2, i2) => { if (zv[Math.floor(i2 / 144)]) { nVis++; if (s2 === 1) nWarn++; else if (s2 === 2) nRed++; } });
const campOf = (q) => cf.ri * 3 + q.ci;
const rp = (rg) => Math.round(rg.pcts.reduce((a, b) => a + b, 0) / 3);
this.sc = { zv: zv, view: view, sel: st.selZone, lang: st.lang, rtl: ar, states: states, reds: reds, active: (cf.ri * 3 + x.ci) * 48 + (x.id - 101), activeRi: cf.ri, activeCi: fcs, selCamp: st.selCamp, tag: tentName(x.id),
nums: Array.from({ length: 48 }, (_, n) => D(101 + n)),
zl: REG.map((rg) => ({ name: T(rg.n[0], rg.n[1]).toUpperCase(), tag: rg.sec === 0 ? T('ARAFAT SECTOR', 'قطاع عرفات') : T('MINA SECTOR', 'قطاع منى'), tagCol: rg.sec === 0 ? '#38BDF8' : '#F59E0B', pct: D(rp(rg) + '%'), col: rg.col })),
cl: REG.reduce((a, rg) => a.concat(rg.pcts.map((p, ci) => ({ name: T('C', 'م') + D(ci + 1), pct: D(p + '%'), p: p, col: (p >= 85 ? '#46B98D' : p >= 70 ? '#4AB5D4' : p >= 55 ? '#E7A126' : '#E45A5F') }))), []) };
const stats = D(nVis) + ' ' + T('tents', 'خيمة') + ' · ' + D(nRed) + ' ' + T('critical', 'حرجة') + ' · ' + D(nWarn) + ' ' + T('at risk', 'معرّضة للخطر');
const legend = [[T('Operational', 'تشغيلية'), SL, 'rgba(185,197,214,.25)'], [T('At risk', 'معرّضة للخطر'), AM, 'rgba(217,164,65,.25)'], [T('Critical', 'حرجة'), RS, 'rgba(228,90,95,.3)']].map((l) => ({ label: l[0], col: l[1], fill: l[2] }));

/* ---------- chips / pager ---------- */
const firstOf = (ri) => FL.findIndex((f) => f.ri === ri);
const chips = [{ label: T('All', 'الكل'), n: '', sel: st.selZone < 0 ? 'true' : 'false', on: () => this.selectZone(-1, true), sty: 'color:' + (st.selZone < 0 ? '#F8FAFC' : '#94A3B8') + ';background:' + (st.selZone < 0 ? 'rgba(74,181,212,.14)' : 'transparent'), nSty: 'display:none' }].concat(REG.map((r, ri) => { const sel = st.selZone === ri, on = ri === cf.ri; return { label: T(r.n[0], r.n[1]), n: D(r.reds.length), sel: sel ? 'true' : 'false', on: () => this.selectZone(ri), sty: 'color:' + (sel || on ? '#F8FAFC' : '#94A3B8') + ';background:' + (sel ? 'rgba(74,181,212,.2)' : on && st.selZone < 0 ? 'rgba(74,181,212,.1)' : 'transparent'), nSty: 'font-size:11px;font-weight:700;color:' + (on ? '#F08A8F' : '#64748B') }; }));
const pager = FL.map((f, i) => ({ label: tentName(f.x.id), cur: i === fi ? 'true' : 'false', on: (e) => { if (e && e.stopPropagation) e.stopPropagation(); this.go(i, 9000); }, sty: 'height:6px;width:' + (i === fi ? 22 : 6) + 'px;border-radius:99px;border:0;padding:0;cursor:pointer;transition:width .45s cubic-bezier(.22,1,.36,1),background-color .45s cubic-bezier(.22,1,.36,1);background:' + (i === fi ? RS : 'rgba(255,255,255,.24)') }));

/* ---------- current red tent ---------- */
const breach = x.el > x.sla, over = x.el - x.sla;
const cur = {
tent: tentName(x.id), fault: T(x.f[0], x.f[1]), scope: T(sc.n[0], sc.n[1]), scopeD: sc.d,
contractor: T(co.n[0], co.n[1]), cini: T(co.i[0], co.i[1]),
alert: breach ? T('SLA breached', 'تجاوز المهلة') : T('Alert', 'تنبيه'),
elapsed: fmt(x.el),
sla: breach ? T('SLA ', 'المهلة ') + fmt(x.sla) + ' · ' + T('over by ', 'تجاوز ') + fmt(over) : T('SLA ', 'المهلة ') + fmt(x.sla) + ' · ' + fmt(x.sla - x.el) + T(' left', ' متبقية'),
barSty: 'width:' + Math.min(100, Math.round(100 * x.el / x.sla)) + '%'
};

/* ---------- contractors ---------- */
const crit = {}; REG.forEach((r) => r.reds.forEach((q) => { (crit[q.co] = crit[q.co] || []).push(q); }));
const maxI = 12;
const cons = Object.keys(CO).sort((a, b) => CO[b].issues - CO[a].issues).map((k) => {
const c = CO[k], on = k === x.co, list = crit[k] || [], worst = list.slice().sort((p, q) => (q.el - q.sla) - (p.el - p.sla))[0], wi = FL.findIndex((f) => f.x === worst);
const scs = Array.from(new Set(list.map((q) => q.sc))).map((s) => T(SC[s].n[0], SC[s].n[1]));
return { on: () => this.openModal(wi), name: T(c.n[0], c.n[1]), ini: T(c.i[0], c.i[1]), issues: D(c.issues), crit: D(c.crit), cls: 'crow' + (on ? ' on' : ''), scopes: scs.join(' · '), tents: T('Tent ', 'خيمة ') + list.map((q) => D(pad(q.id))).join(ar ? '، ' : ', '), barSty: 'width:' + Math.round(100 * c.issues / maxI) + '%' };
});

/* ---------- camp progress ---------- */
const pcol = (p) => (p >= 85 ? '#46B98D' : p >= 70 ? '#4AB5D4' : p >= 55 ? '#E7A126' : '#E45A5F');
const plev = (p) => (p >= 85 ? T('Ready', 'جاهز') : p >= 70 ? T('On track', 'على المسار') : p >= 55 ? T('Watch', 'مراقبة') : T('Behind', 'متأخر'));
const campRows = reg0.pcts.map((p, ci) => {
const on = ci === x.ci, col = pcol(p), fill = Math.round(p / 10);
return { name: T('Camp ', 'المخيم ') + D(ci + 1), pct: D(p + '%'), cls: 'cprow' + (on ? ' on' : ''), pcol: 'color:' + (on ? '#F8FAFC' : '#D5DCE8'), levSty: 'color:' + col,
segs: Array.from({ length: 10 }, (_, i) => ({ sty: 'background:' + (i < fill ? col : 'rgba(255,255,255,.1)') + ';opacity:' + (i < fill ? (on ? 1 : .8) : 1) })) };
});
const kCirc = 169.6;
const camRegs = st.hReg.length ? st.hReg.slice().sort((a, b) => a - b) : [cf.ri];
const camList = []; camRegs.forEach((ri) => [0, 1, 2].forEach((ci) => camList.push({ ri: ri, ci: ci })));
const nPages = Math.max(1, Math.ceil(camList.length / 3)); this.cPages = nPages; const cpg = st.cpage % nPages;
const campCards = camList.map((o) => {
const rg = REG[o.ri], p = rg.pcts[o.ci], gi = o.ri * 3 + o.ci, on = o.ri === cf.ri && o.ci === fcs, col = pcol(p);
return { name: T('Camp ', 'المخيم ') + D(o.ci + 1), reg: T(rg.n[0], rg.n[1]), regSty: camRegs.length > 1 ? '' : 'display:none', cls: 'kc2' + (on ? ' on' : ''), press: st.selCamp === gi ? 'true' : 'false',
aria: T('Focus Camp ', 'التركيز على المخيم ') + D(o.ci + 1) + ' · ' + T(rg.n[0], rg.n[1]) + ' · ' + D(p + '%') + ' · ' + plev(p),
on: () => this.focusCamp(o.ri, o.ci), pct: D(p), pu: D('%'), lev: plev(p), levSty: 'color:' + col, levDot: 'background:' + col,
ringSty: 'stroke:' + col + ';stroke-dasharray:' + (p / 100 * kCirc).toFixed(1) + ' ' + kCirc, tentsTxt: D(48) + ' ' + T('Tents', 'خيمة') };
});
const campAvg = Math.round(camRegs.reduce((a, ri) => a + rp(REG[ri]), 0) / camRegs.length);
const campsHead = { title: T('Camp Readiness', 'جاهزية المخيمات'), region: camRegs.length > 2 ? D(camRegs.length) + ' ' + T('regions', 'مناطق') : camRegs.map((ri) => T(REG[ri].n[0], REG[ri].n[1])).join(' · '), avg: D(campAvg + '%'), avgSty: 'color:' + pcol(campAvg), showCar: nPages > 1,
trk: 'transform:translateX(calc(' + (ar ? '' : '-') + '100% * ' + cpg + ' ' + (ar ? '+' : '-') + ' ' + 10 * cpg + 'px))',
dots: Array.from({ length: nPages }, (_, k) => ({ cls: 'cdd' + (k === cpg ? ' on' : ''), on: () => { this.cNext = Date.now() + 10000; this.setState({ cpage: k }); } })),
prev: () => this.cStep(-1), next: () => this.cStep(1), step: D(cpg + 1) + ' / ' + D(nPages), lblPrev: T('Previous camps', 'المخيمات السابقة'), lblNext: T('Next camps', 'المخيمات التالية') };
const ZC2 = ['TR', 'IQ', 'EG', 'SEA', 'ID', 'PK', 'NG', 'MY'];
const SECN = [['Arafat', 'عرفات', 'A'], ['Mina', 'منى', 'M']];
const SECK = [{ k: 0, label: T('Arafat', 'عرفات'), code: ar ? 'ع' : 'A', sty: '--ac:#38BDF8;--acb:rgba(56,189,248,.14)' }, { k: 1, label: T('Mina', 'منى'), code: ar ? 'م' : 'M', sty: '--ac:#F59E0B;--acb:rgba(245,158,11,.14)' }];
const hItems = [{ cls: 'rgb rga' + (st.hReg.length === 0 ? ' on' : ''), sty: '--ac:#E2E8F0;--acb:rgba(226,232,240,.1)', label: T('All', 'الكل'), sub: D(8), pSty: '', title: T('Show all regions', 'عرض كل المناطق'), on: () => this.hSync({ hReg: [], hDone: false, hCamp: [] }) }];
SECK.forEach((n) => {
hItems.push({ cls: 'rg-sep', sty: '', label: '', sub: '', pSty: '', title: '', on: () => {} });
[0, 1, 2, 3].map((x) => x + 4 * n.k).forEach((ri) => { const on = st.hReg.indexOf(ri) >= 0, p = rp(REG[ri]); hItems.push({ cls: 'rgb rgr' + (on ? ' on' : ''), sty: n.sty, label: T(REG[ri].n[0], REG[ri].n[1]), sub: D(p + '%'), pSty: 'color:' + pcol(p), title: n.label + ' · ' + T(REG[ri].n[0], REG[ri].n[1]), on: () => this.hToggleReg(ri) }); });
});
const hb = { items: hItems, arafat: true, noArafat: false };
const regAvg = rp(reg0);
const zones = REG.map((rg, ri) => ({ rg: rg, ri: ri })).filter((o) => st.secSel.length === 0 || st.secSel.indexOf(o.rg.sec) >= 0).map((o) => { const rg = o.rg, ri = o.ri; const p = rp(rg), on = ri === cf.ri, col = pcol(p); return { name: T(rg.n[0], rg.n[1]), pct: D(p), cls: 'zgr' + (on ? ' on' : '') + (st.selZone === ri ? ' sel' : ''), col: col, dash: (p / 100 * 100.5).toFixed(1) + ' 100.5', tick: 'color:' + (on ? '#F8FAFC' : '#A3B1C6'), on: () => this.selectZone(ri) }; });
/* ---------- slideshow pill ---------- */
const SLM = ['overview', 'lock', 'street', 'top', 'mountain'];
const slIdx = Math.max(0, SLM.indexOf(st.mode)), playing = !st.paused;
const slide = { playing: playing, label: playing ? T('Auto-Scan', 'مسح تلقائي') : T('Resume Auto-Scan', 'استئناف المسح التلقائي'), count: D(String(slIdx + 1).padStart(2, '0')) + ' / ' + D('05'), icon: playing ? 'M8 5v14M16 5v14' : 'M7 4.5v15l12-7.5-12-7.5z', aria: playing ? T('Pause auto-scan', 'إيقاف المسح التلقائي') : T('Resume auto-scan', 'استئناف المسح التلقائي') };
const slideTicks = SLM.map((m, i) => ({ cls: 'stk' + (i < slIdx ? ' d' : '') + (i === slIdx && playing ? (st.slTick % 2 ? ' aA' : ' aB') : '') + (i === slIdx && !playing ? ' d' : '') }));
/* ---------- modal ---------- */
const TR = { as: ['Electrical & Structural', 'كهرباء وهيكل'], ab: ['HVAC / Cooling', 'تكييف وتبريد'], mw: ['Water systems', 'أنظمة المياه'], ns: ['Safety & Egress', 'السلامة والمخارج'] };
const ZCODE = ['TR', 'IQ', 'EG', 'SA', 'ID', 'PK', 'NG', 'MY'];
const E0 = '';
let md = { open: false, id: E0, title: E0, sev: E0, sevSty: E0, region: E0, camp: E0, tent: E0, scope: E0, scopeD: E0, elapsed: E0, sla: E0, slaSty: E0, barSty: E0, summary: E0, contractor: E0, cini: E0, trade: E0, faults: E0, crit: E0, camps: E0, esc: E0, escSty: E0, tents: E0, campList: E0, locate: () => {}, close: this.closeModal.bind(this), stop: (e) => { if (e && e.stopPropagation) e.stopPropagation(); }, l: {} };
if (st.modal != null) {
const mi = Math.min(st.modal, FL.length - 1), M = FL[mi], q = M.x, rg = REG[M.ri], s = SC[q.sc], c = CO[q.co], over = q.el - q.sla, breach = over > 0;
const cl = []; REG.forEach((r2, ri2) => r2.reds.forEach((q2) => { if (q2.co === q.co) cl.push(T(r2.n[0], r2.n[1]) + ' · ' + T('C', 'م') + D(q2.ci + 1)); }));
const esc = over > 240 ? [T('Level 3 · Executive escalation', 'المستوى ٣ · تصعيد تنفيذي'), RS] : breach ? [T('Level 2 · Operations lead', 'المستوى ٢ · قائد العمليات'), AM] : [T('Level 1 · Site supervisor', 'المستوى ١ · مشرف الموقع'), '#46B98D'];
const pct = Math.min(100, Math.round(100 * q.el / q.sla));
md = { open: true, id: 'HJ-' + ZCODE[M.ri] + '-C' + (q.ci + 1) + '-' + pad(q.id), title: T(q.f[0], q.f[1]), sev: breach ? T('Critical · SLA breached', 'حرجة · تجاوز المهلة') : T('Critical', 'حرجة'), sevSty: 'color:' + RS + ';background:rgba(228,90,95,.12)',
region: T(rg.n[0], rg.n[1]), camp: T('Camp ', 'المخيم ') + D(q.ci + 1), tent: tentName(q.id), scope: T(s.n[0], s.n[1]), scopeD: s.d,
elapsed: fmt(q.el), sla: fmt(q.sla), slaSty: 'color:' + (breach ? RS : '#46B98D'), barSty: 'width:' + pct + '%;background:' + (breach ? RS : AM),
summary: T(s.n[0] + ' fault at ' + tentName(q.id) + ' (' + rg.n[0] + ', Camp ' + (q.ci + 1) + '): ' + q.f[0].toLowerCase() + '. ' + (breach ? 'SLA exceeded by ' + fmt(over) + '.' : fmt(q.sla - q.el) + ' remaining within SLA.'),
 'عطل ' + s.n[1] + ' في ' + tentName(q.id) + ' (' + rg.n[1] + '، المخيم ' + D(q.ci + 1) + '): ' + q.f[1] + '. ' + (breach ? 'تجاوز المهلة بمقدار ' + fmt(over) + '.' : 'متبقٍ ' + fmt(q.sla - q.el) + ' ضمن المهلة.')),
contractor: T(c.n[0], c.n[1]), cini: T(c.i[0], c.i[1]), trade: T(TR[q.co][0], TR[q.co][1]), faults: D(c.issues), crit: D(c.crit), camps: D(cl.length), esc: esc[0], escSty: 'color:' + esc[1], tents: (crit[q.co] || []).map((r3) => D(pad(r3.id))).join(ar ? '، ' : ', '), campList: cl.join(ar ? '، ' : ' · '),
locate: () => { this.setState({ modal: null }); this.go(mi, 9000); }, close: this.closeModal.bind(this), stop: md.stop,
l: { issue: T('The Issue', 'المشكلة'), contr: T('Responsible Contractor', 'المقاول المسؤول'), id: T('Issue ID', 'رقم البلاغ'), sev: T('Severity', 'الخطورة'), region: T('Region', 'المنطقة'), camp: T('Camp', 'المخيم'), tent: T('Tent', 'الخيمة'), scope: T('Discipline', 'التخصص'), sla: T('Elapsed / SLA', 'المنقضي / المهلة'), sum: T('Summary', 'الملخص'), trade: T('Assigned scope', 'النطاق المسند'), faults: T('Active faults', 'الأعطال النشطة'), crit: T('Critical', 'الحرجة'), camps: T('Camps', 'المخيمات'), esc: T('Escalation', 'التصعيد'), open: T('Critical tents', 'الخيام الحرجة'), where: T('Affected', 'المواقع المتأثرة'), locate: T('Locate in 3D', 'عرض في 3D'), close: T('Close', 'إغلاق'), esck: 'Esc' } };
}
const accent = RS;
const t = {
dash2: T('Dashboard 2', 'لوحة ٢'), switcher: T('Switch dashboard', 'تبديل اللوحة'),
live: T('System live', 'النظام يعمل'), langLabel: T('Switch language to Arabic', 'التبديل إلى الإنجليزية'), profile: T('Profile', 'الملف الشخصي'), ini: T('GM', 'م ع'),
sceneTitle: T('Camp Tents', 'خيام المخيم'), regions: T('Regions', 'المناطق'),
critTitle: T('Critical tent detail', 'تفاصيل الخيمة الحرجة'), critical: T('Critical', 'حرجة'),
region: T('Region', 'المنطقة'), camp: T('Camp', 'المخيم'), tent: T('Tent', 'الخيمة'),
scope: T('Affected scope', 'نطاق العمل المتأثر'), contractor: T('Responsible contractor', 'المقاول المسؤول'), elapsed: T('Elapsed', 'المنقضي'),
hierLbl: T('Sector, region and camp filter', 'تصفية القطاع والمنطقة والمخيم'), hierReset: T('Back to this level', 'العودة إلى هذا المستوى'), hierNext: T('Show camps', 'عرض المخيمات'), noRegions: T('No regions in this scene', 'لا مناطق في هذا المشهد'), sbarLbl: T('Sector scope', 'نطاق القطاع'), allBelow: T('Select all below', 'تحديد كل ما دونه'), minaNone: T('Mina zones are not part of this scene yet', 'مناطق منى ليست ضمن هذا المشهد بعد'), minaHint: T('Select Arafat or All to view camps and tents', 'اختر عرفات أو الكل لعرض المخيمات والخيام'), consTitle: T('Contractor Faults', 'أعطال المقاولين'), glAria: T('Interactive 3D camp scene: drag to orbit, right-drag to pan, scroll to zoom', 'مشهد ثلاثي الأبعاد تفاعلي للمخيم: اسحب للدوران، اسحب بالزر الأيمن للتحريك، مرر للتكبير'), presets: T('Camera presets', 'زوايا الكاميرا'), progress: T('Camp Progress', 'تقدم المخيمات'), regionsLbl: T('Regions', 'المناطق'),  glFail: T('WebGL is not available in this browser', 'WebGL غير متاح في هذا المتصفح'), colIssues: T('Issues', 'المشكلات'), colCrit: T('Critical', 'حرجة')
};
const MODES = [['overview', T('Overview', 'نظرة عامة'), 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z'], ['top', T('Top-Down', 'منظر علوي'), 'M3 3h18v18H3zM3 12h18M12 3v18'], ['street', T('Street Level', 'مستوى الشارع'), 'M4 21L9 3M20 21L15 3M12 5v3M12 11v3M12 17v3'], ['lock', T('Target Lock', 'قفل الهدف'), 'M12 2v4M12 18v4M2 12h4M18 12h4M12 8a4 4 0 100 8 4 4 0 000-8z'], ['mountain', T('Mountain', 'زاوية الجبل'), 'M3 20l6-11 4 6 3-4 5 9H3z']];
const modeBtns = MODES.map((m) => { const on = st.mode === m[0]; return { label: m[1], d: m[2], cur: on ? 'true' : 'false', on: () => this.manualMode(m[0]), sty: 'color:' + (on ? '#F8FAFC' : '#A3B1C6') + ';background:' + (on ? 'rgba(74,181,212,.18)' : 'transparent') }; });
const DS = [['01', 'Executive Command Overview', 'نظرة القيادة التنفيذية', 'Sector KPIs · QMS · Tasks', 'مؤشرات القطاع · الجودة · المهام', 'Main.dc.html'], ['02', '3D Camp & Critical Fault Telemetry', 'القياس ثلاثي الأبعاد للمخيمات والأعطال الحرجة', '3D camps · Contractor faults', 'مخيمات ثلاثية الأبعاد · أعطال المقاولين', '09_Dashboard2_Tents_Contractors.dc.html'], ['03', 'Camp Checklist & Tent Grid', 'قائمة فحص المخيم وشبكة الخيام', 'Checklist · Tent matrix', 'القوائم · مصفوفة الخيام', '02_Camp_Checklist_and_Tent_Grid.dc.html'], ['04', 'QMS Kanban Issue Board', 'لوحة كانبان لمشكلات الجودة', 'Quality issues pipeline', 'مسار مشكلات الجودة', '04_QMS_Kanban_Issue_Board.dc.html'], ['05', 'Pilgrim Support Omnichannel', 'دعم الحجاج متعدد القنوات', 'Support channels', 'قنوات الدعم', '05_Pilgrim_Support_Omnichannel.dc.html'], ['06', 'Tasks Board', 'لوحة المهام', 'Assignments · Status', 'التكليفات · الحالة', '06_Tasks_Board.dc.html']];
const dashItems = DS.map((d) => ({ n: D(d[0]), label: T(d[1], d[2]), sub: T(d[3], d[4]), id: d[5], href: '#', cls: 'dsi' + (d[0] === '02' ? ' cur' : ''), cur: d[0] === '02' ? 'page' : 'false' }));
const navBase = 'display:flex;align-items:center;justify-content:center;width:48px;height:44px;border-radius:12px;text-decoration:none;color:#64748B;';
const NAVI = [['Sector Breakdown', 'تفصيل القطاعات', '02_Camp_Checklist_and_Tent_Grid.dc.html', 'M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5'], ['QMS Feed', 'مشكلات الجودة', '04_QMS_Kanban_Issue_Board.dc.html', 'M12 3l10 18H2L12 3zM12 10v5M12 18v.5'], ['Analytics', 'التحليلات', 'Main.dc.html', 'M4 20V10M10 20V4M16 20v-8M22 20H2'], ['Task Board', 'لوحة المهام', '06_Tasks_Board.dc.html', 'M9 4h6a1 1 0 011 1v1H8V5a1 1 0 011-1zM6 6h12a1 1 0 011 1v13H5V7a1 1 0 011-1zM9 13l2 2 4-4'], ['Personnel', 'الكوادر', '05_Pilgrim_Support_Omnichannel.dc.html', 'M16 19v-1.5a3.5 3.5 0 00-3.5-3.5h-5A3.5 3.5 0 004 17.5V19M10 11a3 3 0 100-6 3 3 0 000 6zM20 19v-1.5a3.5 3.5 0 00-2.5-3.3M15.5 5.2a3 3 0 010 5.6']];
const navRest = NAVI.map((n) => ({ label: T(n[0], n[1]), href: n[2], d: n[3], sty: navBase }));
const roleDefs = [['General Manager', 'المدير العام'], ['GPM', 'مدير المشروع العام'], ['Arafat PM', 'مدير مشروع عرفات'], ['Mina PM', 'مدير مشروع منى']];
const roleOpts = roleDefs.map((r) => ({ v: r[0], t: T(r[0], r[1]), sel: st.role === r[0] }));
const ROLEINI = { 'General Manager': ['GM', 'م ع'], 'GPM': ['GP', 'م م'], 'Arafat PM': ['AP', 'عر'], 'Mina PM': ['MP', 'من'] };
const opIni = T(ROLEINI[st.role][0], ROLEINI[st.role][1]), opLabel = t.profile + ' · ' + roleOpts.filter((r) => r.sel).map((r) => r.t).join('');
const dsT = { switcher: T('Dashboards', 'لوحات المعلومات'), title: T('DASHBOARDS', 'لوحات المعلومات') };
const lsty = (on) => 'transition:color .2s;color:' + (on ? '#F8FAFC' : '#64748B') + ';font-weight:' + (on ? 700 : 600);
return {
dir: ar ? 'rtl' : 'ltr', rootCls: ar ? 'rtl' : 'ltr',
rootSty: 'position:relative;width:1920px;height:1080px;background:#0B0F17;color:#E2E8F0;overflow:hidden;font-family:' + ff,
t: t, dashItems: dashItems, navRest: navRest, roleOpts: roleOpts, opIni: opIni, opLabel: opLabel, dsT: dsT, dsCls: 'dsw' + (st.dsOpen ? ' open' : ''), dsExp: st.dsOpen ? 'true' : 'false', dsToggle: () => this.setState({ dsOpen: !st.dsOpen }), dsLeave: () => { if (st.dsOpen) this.setState({ dsOpen: false }); }, onRole: (e) => { const v = e && e.target ? e.target.value : ''; if (v) this.setState({ role: v }); }, enSty: lsty(!ar), arSty: lsty(ar),
toggleLang: () => { if (this.props && this.props.onToggleLang) this.props.onToggleLang(); },
reg: { name: T(reg.n[0], reg.n[1]), camp: ar ? 'المخيم ' + D(x.ci + 1) : reg.camp[0], fcamp: ar ? 'المخيم ' + D(fcs + 1) : 'Camp ' + (fcs + 1), stats: stats }, campCards: campCards, hb: hb, campsHead: campsHead, campRows: campRows, regAvg: D(regAvg + '%'), regAvgSty: 'color:' + pcol(regAvg), zones: zones, slide: slide, slideTicks: slideTicks, slideToggle: this.slideToggle,
chips: chips, legend: legend, setCanvas: this.setCanvas, glFail: st.glFail, modeBtns: modeBtns,
cSty: 'background:linear-gradient(135deg,rgba(228,90,95,.15),rgba(18,24,35,.97) 58%),#121823',
fCls: st.fTick % 2 ? 'fA' : 'fB', pager: pager, pgCount: D(fi + 1) + ' / ' + D(FL.length),
cur: cur, cons: cons, md: md, openCur: () => this.openModal(fi), keyCur: (e) => { if (e && e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { if (e.preventDefault) e.preventDefault(); this.openModal(fi); } },
hEnter: () => { this.hover = true; }, hLeave: () => { this.hover = false; this.next = Date.now() + 2200; }
};
}
}
