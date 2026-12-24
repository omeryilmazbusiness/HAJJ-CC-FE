/** Everything that stands on the radar map as a solid model: the tents, the shared areas, buses, lamps and trees. */
import { SHARED, TENT_COUNT, locate, tentAt } from '../../camp/camps';
import { SHARED_TYPES } from '../../camp/areas';
import { build, street } from '../../camp/sharedTents';
import { groupOf } from '../../camp/sharedInfo';
import { program, type Mat, type Prog, type V3 } from '../gl';
import { LIT } from './lit';
import { STRIDE, mapTent } from './solid';

interface Mesh { vao: WebGLVertexArrayObject; n: number }
interface Kind { near: Mesh; far: Mesh | null; put: WebGLBuffer; at: Float32Array; count: number; reach: number; size: number; tent: number }
/** Numbers of one copy: x, z, cosine, sine, own number, region, group, issue. */
const EACH = 8;
const turned = (x: number, z: number, deg: number) => { const a = (deg * Math.PI) / 180; return [x, z, Math.cos(a), Math.sin(a)]; };

export class Models {
  private prog: Prog;
  private kinds: Kind[] = [];
  private scratch = new Float32Array(TENT_COUNT * EACH);
  constructor(private gl: WebGL2RenderingContext, sweep: string) {
    this.prog = program(gl, `layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec3 c;layout(location=3) in vec2 k;layout(location=4) in vec4 at;layout(location=5) in vec4 id;
uniform mat4 VP;uniform vec3 eye;uniform float tent,act,reg,grp,hov,T,size;${sweep}
out vec3 vN,vL,vW,vC;out float vA,vE;flat out vec2 vK;flat out vec4 vT;
void main(){float up=max(smoothstep(0.,1.,(boot-length(at.xy-C))/70.),rest);vec3 q=p;q.y*=up;
  vW=vec3(at.x+q.x*at.z+q.z*at.w,q.y,at.y-q.x*at.w+q.z*at.z);vN=vec3(n.x*at.z+n.z*at.w,n.y,-n.x*at.w+n.z*at.z);vL=p;vC=c;vK=k;
  float hot=id.w,D=length(eye-vec3(at.x,1.5,at.y)),a=1.;
  vec3 t=vec3(.30,.80,1.);
  if(grp>-.5)if(abs(id.z-grp)<.5){t=vec3(.40,1.,.86);a=1.5;}else a=.5;
  if(reg>-.5&&id.y>-.5&&abs(id.y-reg)>.5)a*=.42;
  if(act>-.5&&!(tent>.5&&abs(id.x-act)<.5))a*=.72;
  if(hot>.5){t=vec3(1.,.2,.25);a=max(a,1.)*(1.02+.14*sin(T*3.));}
  if(tent>.5&&abs(id.x-hov)<.5){t=vec3(.75,1.,1.);a=1.9;}
  if(length(at.xy-C)>300.)a*=.4;
  vT=vec4(t,hot);vA=a*max(wave(at.xy),rest*.6);vE=(1.-smoothstep(size*22.,size*62.,D))*(tent>.5?.62:.5);
  gl_Position=VP*vec4(vW,1.);}`, `in vec3 vN,vL,vW,vC;in float vA,vE;flat in vec2 vK;flat in vec4 vT;layout(location=0) out vec4 o;layout(location=1) out vec4 s;uniform vec3 eye;uniform float tent,T;${sweep}${LIT}
void main(){vec3 N=normalize(vN+vec3(0.,1e-5,0.)),d=eye-vW,V=normalize(d);float D=length(d),near=1.-smoothstep(30.,110.,D),g=sweep(vW.xz),f=front(vW.xz);if(dot(N,V)<0.)N=-N;
  vec3 c;float glow=0.,tone;
  if(tent>.5){tone=vC.x;glow=vC.y;if(vK.x>.5&&vK.x<1.5)tone*=1.-.3*ln1(vL.z/.9,.2);else if(vK.x>1.5)tone*=1.-.22*ln1((vL.x+vL.z)/.7,.2);}
  else{float l=dot(vC,vec3(.3,.59,.11));tone=clamp(pow(max(l,0.),.55)*.95,.12,1.);if(vK.y<.5){float w=1.-.32*max(ln1(vL.x/2.5,.2),ln1(vL.z/2.5,.2));tone*=w;}else if(vK.y<1.5)tone*=1.-.28*ln1((vL.x+vL.z)/2.,.2);if(abs(vK.x-5.)<.5)glow=min(l,1.6);else if(vK.y>1.5)tone*=.8;}
  c=lit(vT.rgb,N,V,tone,vW.y,near);
  if(vT.w>.5)c*=.72;c*=1.+1.5*g;c+=vT.rgb*glow*(.55+.25*sin(vL.y*30.)*near);
  c+=vT.rgb*(f*(.5+.9*max(N.y,0.))+f*pow(max(0.,1.-abs(dot(N,V))),2.));
  c*=vA*mix(1.,.55,smoothstep(300.,900.,D));o=vec4(c,1.);
  s=vec4(N.xz,D,(vT.w>.5?-1.:1.)*vE*min(vA,1.3)*(.7+.8*g+f));}`);
    const tents: number[] = [];
    for (let i = 0; i < TENT_COUNT; i++) tents.push(...tentAt(i), 1, 0, i, locate(i).region, -1, 0);
    this.add(mapTent(false), mapTent(true), tents, 130, 4, 1);
    SHARED_TYPES.forEach((ty, i) => {
      const at = SHARED.flatMap((t, j) => (t.type === i ? [...turned(t.x, t.z, t.deg), 5000 + j, t.region, groupOf(i), 0] : []));
      if (!at.length) return;
      const o = ty.o as { kind?: string; walls?: string[]; W: number; L: number };
      // A closed tent goes without its furniture; an open one or a yard keeps it while it is close.
      const open = o.kind === 'yard' || (o.walls ?? []).every((w) => w === 'open') || i === 0 || i === 2;
      const shell = build(ty, o.kind === 'yard' ? null : (l: number) => l < 2, true);
      this.add(build(ty, open ? null : (l: number, v: number[], k: number) => l !== 2 || (v[k + 4] > .9 && v[k + 1] < .25), true), shell, at, 170, Math.hypot(o.W, o.L) / 2, 0);
    });
    street().forEach((s, i) => this.add(s.mesh, null, s.at.flatMap((a) => [...turned(a[0], a[1], a[2]), -9, -1, -1, 0]), [230, 700, 260][i], [4, 8, 4][i], 0));
  }
  private add(near: Float32Array, far: Float32Array | null, at: number[], reach: number, size: number, tent: number) {
    const { gl } = this;
    const put = gl.createBuffer()!;
    const mesh = (v: Float32Array): Mesh => {
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
      let o = 0;
      [3, 3, 3, 2].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, o); o += n * 4; });
      gl.bindBuffer(gl.ARRAY_BUFFER, put);
      [4, 5].forEach((i, k) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, EACH * 4, k * 16); gl.vertexAttribDivisor(i, 1); });
      gl.bindVertexArray(null);
      return { vao, n: v.length / STRIDE };
    };
    this.kinds.push({ near: mesh(near), far: far && mesh(far), put, at: new Float32Array(at), count: at.length / EACH, reach, size, tent });
  }
  hot(on: Set<number>) { const { at } = this.kinds[0]; for (let i = 0; i < TENT_COUNT; i++) at[i * EACH + 7] = on.has(i) ? 1 : 0; }
  /** Draws what the camera sees: full models close by, plain ones further away. */
  draw(use: (p: Prog) => Prog, m: Mat, eye: V3, set: Record<string, number>) {
    const { gl, scratch } = this;
    const { u } = use(this.prog);
    gl.uniform3fv(u('eye'), eye);
    Object.entries(set).forEach(([k, v]) => gl.uniform1f(u(k), v));
    for (const k of this.kinds) {
      gl.uniform1f(u('tent'), k.tent); gl.uniform1f(u('size'), k.size);
      for (const [mesh, from, to] of [[k.near, 0, k.reach], [k.far, k.reach, 1e9]] as const) {
        if (!mesh) continue;
        let n = 0;
        for (let i = 0; i < k.count; i++) {
          const o = i * EACH, x = k.at[o], z = k.at[o + 1], d = Math.hypot(x - eye[0], eye[1], z - eye[2]);
          if (d < from || d >= to) continue;
          const w = m[3] * x + m[11] * z + m[15], r = k.size * 1.9 + 3;
          if (w < -r || Math.abs(m[0] * x + m[8] * z + m[12]) > w + r * 2.2 || Math.abs(m[1] * x + m[9] * z + m[13]) > w + r * 2.2 + 8) continue;
          scratch.set(k.at.subarray(o, o + EACH), n++ * EACH);
        }
        if (!n) continue;
        gl.bindBuffer(gl.ARRAY_BUFFER, k.put);
        gl.bufferData(gl.ARRAY_BUFFER, scratch.subarray(0, n * EACH), gl.STREAM_DRAW);
        gl.bindVertexArray(mesh.vao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, mesh.n, n);
      }
    }
  }
}
