/** One tent as a hologram: a single glassy model with its eight parts inside. The roof lifts off to show them. */
import { LINE_FN, LINE_FS, LINE_IN, program, type Mat, type Prog, type V3 } from '../gl';
import { HoloScene, projector, type HoloOptions } from '../holoScene';
import { LIT } from './lit';
import { HOLO, STRIDE, holoCloth, holoInside } from './solid';

const { W, L, E, H } = HOLO;
/** How far each part moves when the tent is opened; the roof goes up, the rest stays in its place. */
const LIFT = [0, .55, 0, .25, 0, 0, 0, 0, 0] as const;
const ROOF = 2.3;
/** The point of each part that its label points at. */
const ANCHORS: V3[] = [[W * .5, (E + H) / 2, 1.6], [0, 3.3, 2.2], [-2.7, 1.5, 2.75], [0, 2.5, -1.1], [.4, .05, 4.1], [1.85, .4, -2.1], [0, 2.55, 4.7], [2.55, 1.3, 3.55]];

/** The few lines that carry the shape of the cloth, as [from, to, on the roof]. */
const FRAME = (() => {
  const out: [V3, V3, number][] = [];
  const l = (roof: number, ...p: V3[]) => { for (let i = 0; i + 1 < p.length; i++) out.push([p[i], p[i + 1], roof]); };
  const over = W * 1.1, low = H - (H - E) * 1.1;
  l(1, [0, H, -L - .2], [0, H, L + .2]);
  for (const z of [-L - .2, L + .2]) l(1, [-over, low, z], [0, H, z], [over, low, z]);
  for (const a of [-1, 1]) { l(1, [a * over, low, -L - .2], [a * over, low, L + .2]); l(0, [a * W, 0, -L], [a * W, 0, L]); for (const z of [-L, L]) { l(0, [a * W, 0, z], [a * W, E, z]); l(0, [a * W, E, z], [a * (W + 1.2), -.05, z * 1.06]); } }
  l(0, [-W, 0, -L], [W, 0, -L]);
  return out;
})();

interface Mesh { vao: WebGLVertexArrayObject; n: number }

export class DetailedHolo extends HoloScene {
  protected base = '#3FA9D6';
  protected pitch = .4;
  protected dist = 21;
  private prog: Prog;
  private body: Prog;
  private inside: Mesh;
  private cloth: Mesh;

  constructor(cv: HTMLCanvasElement, opt: HoloOptions) {
    super(cv, opt, true);
    const { gl } = this;
    this.prog = program(gl, `${LINE_IN}uniform vec3 tint;uniform float lift,pick,T,draw,still;out vec4 vc;${LINE_FN}
void main(){vec3 p=a,q=b;float al,wd=1.4;vec3 col=vec3(.16,.62,.85);
  if(m.x>.5){float s=m.z*T*(1.-still);mat2 r=mat2(cos(s),-sin(s),sin(s),cos(s));p.xz=r*p.xz;q.xz=r*q.xz;al=m.w*.8*min(1.,draw);wd=1.2;}
  else{p.y+=lift*m.y;q.y+=lift*m.y;col=tint;al=(.62+(abs(pick)<.5?.8:0.))*smoothstep(0.,.25,draw*5.-max(a.y,b.y));}
  vc=vec4(col,al);line(p,q,wd);}`, LINE_FS);
    this.body = program(gl, `layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec3 c;layout(location=3) in vec2 k;uniform mat4 VP;uniform float open,lifts[9];out vec3 vN,vP,vK,vL;flat out float vI,vS;
void main(){vN=n;vK=c;vL=p;vS=k.x;vI=k.y;vP=p;vP.y+=open*(lifts[int(k.y+.5)]+c.z*${ROOF.toFixed(2)});gl_Position=VP*vec4(vP,1.);}`, `in vec3 vN,vP,vK,vL;flat in float vI,vS;layout(location=0) out vec4 o;layout(location=1) out vec4 s;uniform vec3 eye,tints[9];uniform float pick,T,draw,glass,still;${LIT}
void main(){vec3 N=normalize(vN+vec3(0.,1e-5,0.)),d=eye-vP,V=normalize(d);if(dot(N,V)<0.)N=-N;int i=int(vI+.5);
  // The tent is built up from the ground by a bright scan.
  float cut=draw*5.-vP.y-.2;if(cut<0.)discard;float seam=exp(-cut*7.)*(1.-smoothstep(1.,1.25,draw));
  vec3 t=tints[i];float on=1.;if(pick>-.5&&i<8)on=abs(vI-pick)<.5?1.75:.5;
  float tone=vK.x,scan=exp(-abs(vP.y-(mod(T*1.1,9.)-1.5))*6.)*(1.-still);
  if(vS>.5&&vS<1.5)tone*=1.-.3*ln1(vL.z/1.15,.2);
  if(vS>2.5){float x=abs(vL.x);float z=fract(vL.z)-.5;float g=max(step(abs(x-.62),.02),step(abs(abs(z)+x*.9-.36),.022)*step(x,.5));tone*=(x<.6?.75:1.)+g*1.1;}
  if(glass<.5){vec3 c=lit(t,N,V,tone,vP.y,.7)*1.25+t*vK.y*.7;
    // Light of the four rings falls on the floor and the beds.
    c+=vec3(.16,.42,.5)*tone*max(N.y,0.)*exp(-abs(vL.x)*.5)*.16*step(vL.y,1.);
    o=vec4((c+t*scan*.22)*on+vec3(.5,.95,1.)*seam,1.);s=vec4(N.xz,length(d),(i==8?.35:.55)*on*(t.r>t.b*1.6&&t.g<.35?-1.:1.));return;}
  float f=pow(max(0.,1.-abs(dot(N,V))),2.2),l=max(dot(N,normalize(vec3(-.55,.62,.56))),0.);
  float a=(vK.z>.5?.07:.05)+.42*f+.05*l*l;vec3 c=t*tone*(.022+.15*l*l+.62*f)+t*scan*.3+t*vK.y*.14;
  c*=on;a=min(a*mix(1.,on,.6),.8);o=vec4(c+vec3(.5,.95,1.)*seam,a);s=vec4(0.);}`);
    this.inside = this.mesh(holoInside());
    this.cloth = this.mesh(holoCloth());
    const out: number[] = [];
    FRAME.forEach(([a, b, roof]) => out.push(...a, ...b, 0, roof, 0, 0));
    projector(out, -.6, (spin, al) => [1, 0, spin, al]);
    this.lines.set(out);
    this.start();
  }
  private mesh(v: Float32Array): Mesh {
    const { gl } = this;
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    let at = 0;
    [3, 3, 3, 2].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, at); at += n * 4; });
    gl.bindVertexArray(null);
    return { vao, n: v.length / STRIDE };
  }
  protected at(i: number): V3 { const [x, y, z] = ANCHORS[i]; return [x, y + (i ? LIFT[i] : ROOF) * this.open, z]; }
  protected middle() { return 1.5 + this.open * .95; }
  protected draw(vp: Mat, eye: V3, w: number, h: number) {
    const { gl, opt } = this;
    this.glow.begin(w, h);
    const draw = opt.still ? 2 : Math.min(2, this.t / 1.5);
    const use = (p: Prog) => {
      gl.useProgram(p.p);
      gl.uniformMatrix4fv(p.u('VP'), false, vp);
      gl.uniform1f(p.u('pick'), this.pick); gl.uniform1f(p.u('T'), this.t); gl.uniform1f(p.u('draw'), draw); gl.uniform1f(p.u('still'), opt.still ? 1 : 0);
      return p.u;
    };
    const u = use(this.body);
    gl.uniform3fv(u('eye'), eye); gl.uniform3fv(u('tints'), this.tints); gl.uniform1fv(u('lifts'), LIFT); gl.uniform1f(u('open'), this.open);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
    this.glow.solid(true);
    gl.uniform1f(u('glass'), 0); gl.bindVertexArray(this.inside.vao); gl.drawArrays(gl.TRIANGLES, 0, this.inside.n);
    this.glow.solid(false);
    this.glow.edges();
    use(this.body);
    // The cloth is seen through: its far side first, then the near one.
    gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1f(u('glass'), 1); gl.bindVertexArray(this.cloth.vao); gl.enable(gl.CULL_FACE);
    for (const side of [gl.FRONT, gl.BACK]) { gl.cullFace(side); gl.drawArrays(gl.TRIANGLES, 0, this.cloth.n); }
    gl.disable(gl.CULL_FACE);
    gl.blendFunc(gl.ONE, gl.ONE);
    const v = use(this.prog);
    gl.uniform2f(v('px'), w / 2, h / 2);
    gl.uniform3fv(v('tint'), this.tints.subarray(0, 3)); gl.uniform1f(v('lift'), this.open * ROOF);
    this.lines.draw();
    this.glow.end(this.t, Math.max(0, .8 - this.t * 1.6), .85);
  }
}
