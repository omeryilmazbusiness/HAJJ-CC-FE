/** The radar map: Arafat and Mina as light on a dark display. Every tent is drawn with lines and answers to the sweep. */
import { SECTOR_AT, SHARED, TENT_COUNT, locate, tentAt } from '../camp/camps';
import { SHARED_TYPES } from '../camp/areas';
import { groupOf } from '../camp/sharedInfo';
import { LINE_FN, LINE_FS, LINE_IN, program, strokes, type Prog, type V3 } from './gl';
import { BOOT, N, RANGE, RadarMap, pen, type Buffer, type MapOptions } from './map';

const W = 2.1, L = 3.3, EAVE = 1.75, TOP = 3.35;

const SWEEP = `uniform vec2 C;uniform float S,boot,still;
float sweep(vec2 p){vec2 d=p-C;float t=mod(S-atan(d.x,-d.y),6.28318);return mix(exp(-t*1.25),.34,still)*(1.-smoothstep(262.,274.,length(d)));}
float wave(vec2 p){float r=length(p-C);return (1.-smoothstep(boot-16.,boot,r));}
float front(vec2 p){float r=length(p-C);return exp(-abs(r-boot)*.07)*step(boot,900.);}
`;

export class RadarField extends RadarMap {
  private line: Prog;
  private face: Prog;
  private earth: Prog;
  private faces: Buffer;

  constructor(cv: HTMLCanvasElement, opt: MapOptions) {
    super(cv, opt, SWEEP, false);
    const { gl } = this;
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
    this.faces = this.buffer([3, 2], 0);
    this.start();
  }

  protected build() {
    const { gl } = this;
    const out: number[] = [];
    const tri: number[] = [];
    const maker = pen(out, tri);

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
        strokes(this.number(number), 1.25, (x0, y0, x1, y1) => {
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

    this.plan(out);
    this.lines.set(out);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.faces.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(tri), gl.STATIC_DRAW);
    this.faces.n = tri.length / 5;
    this.spots();
  }

  /** Auto: the whole sector, then tent by tent through the open issues, with a flight along the main road in between. */
  protected film(dt: number) {
    if (this.boot <= .5) return;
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
    // Along the road the camera moves on.
    if (this.act < 0 && this.goal.d < 100) this.goal.x += dt * 22;
  }

  protected draw(_: V3, w: number, h: number) {
    const { gl } = this;
    const e = this.boot / BOOT, reach = this.boot >= BOOT ? 5000 : 8 + e * e * 640;
    const use = (p: Prog) => this.use(p, reach);
    this.glow.begin(w, h);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1);
    use(this.earth); gl.bindVertexArray(this.ground.vao); gl.drawArrays(gl.TRIANGLES, 0, this.ground.n);
    use(this.face); gl.bindVertexArray(this.faces.vao); gl.drawArrays(gl.TRIANGLES, 0, this.faces.n);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    this.overlay(use, this.line, w, h);
    this.glow.end(this.t, this.shake);
  }
}
