/** What both vector scenes share: line and program helpers, matrices and the glow pass. */
export type V3 = [number, number, number];
export type Mat = Float32Array;

export const perspective = (fov: number, aspect: number, near: number, far: number): Mat => {
  const f = 1 / Math.tan(fov / 2);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
};
export const lookAt = (e: V3, t: V3, up: V3 = [0, 1, 0]): Mat => {
  const n = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const x = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const d = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const f = n([e[0] - t[0], e[1] - t[1], e[2] - t[2]]);
  const r = n(x(up, f));
  const u = x(f, r);
  return new Float32Array([r[0], u[0], f[0], 0, r[1], u[1], f[1], 0, r[2], u[2], f[2], 0, -d(r, e), -d(u, e), -d(f, e), 1]);
};
export const mul = (a: Mat, b: Mat): Mat => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};

const HEAD = '#version 300 es\nprecision highp float;\n';
export interface Prog { p: WebGLProgram; u: (name: string) => WebGLUniformLocation | null }
export function program(gl: WebGL2RenderingContext, vs: string, fs: string): Prog {
  const p = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, HEAD + src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
  const seen = new Map<string, WebGLUniformLocation | null>();
  return { p, u: (n) => { if (!seen.has(n)) seen.set(n, gl.getUniformLocation(p, n)); return seen.get(n)!; } };
}

/** One segment is an instance: a, b (metres) and four numbers `m` whose meaning belongs to the scene. */
export const LINE_IN = 'layout(location=0) in vec3 a;layout(location=1) in vec3 b;layout(location=2) in vec4 m;uniform mat4 VP;uniform vec2 px;out float vd;out float hw;\n';
/** Lays a segment out as a strip with soft edges, `w` pixels wide when the picture is 1024 high, and in proportion otherwise. */
export const LINE_FN = `
void line(vec3 p,vec3 q,float w){
  w*=clamp(px.y/512.,.6,2.4);
  vec4 A=VP*vec4(p,1.),B=VP*vec4(q,1.);float n=.25;
  if(A.w<n&&B.w<n){gl_Position=vec4(2.,2.,2.,1.);return;}
  if(A.w<n)A=mix(A,B,(n-A.w)/(B.w-A.w));if(B.w<n)B=mix(B,A,(n-B.w)/(A.w-B.w));
  vec2 s=A.xy/A.w*px,t=B.xy/B.w*px,d=t-s;float l=length(d);d=l>1e-4?d/l:vec2(1.,0.);
  float e=float(gl_VertexID&1),k=float(gl_VertexID>>1)*2.-1.;hw=w*.5;vd=k*(hw+1.);
  vec4 P=e<.5?A:B;vec2 o=vec2(-d.y,d.x)*vd+d*(e*2.-1.)*hw*.6;
  gl_Position=P+vec4(o/px*P.w,-.0004*P.w,0.);}
`;
export const LINE_FS = 'in float vd;in float hw;in vec4 vc;out vec4 o;void main(){float k=1.-smoothstep(hw-.5,hw+1.,abs(vd));o=vec4(vc.rgb*vc.a*k,1.);}';

export class Lines {
  private vao: WebGLVertexArrayObject;
  private buf: WebGLBuffer;
  count = 0;
  constructor(private gl: WebGL2RenderingContext) {
    this.vao = gl.createVertexArray()!;
    this.buf = gl.createBuffer()!;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    [3, 3, 4].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, i * 12); gl.vertexAttribDivisor(i, 1); });
    gl.bindVertexArray(null);
  }
  set(data: number[]) {
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    this.count = data.length / 10;
  }
  draw() {
    this.gl.bindVertexArray(this.vao);
    this.gl.drawArraysInstanced(this.gl.TRIANGLE_STRIP, 0, 4, this.count);
  }
}

/**
 * Reads a light picture. A graphics card can leave a pixel that is not a number; the glow would spread it into a
 * flashing black square, so such a pixel counts as dark.
 */
export const LIGHT = 'vec3 light(sampler2D s,vec2 u){vec3 c=texture(s,u).rgb;return min(mix(vec3(0.),c,greaterThanEqual(c,vec3(0.))),1e3);}\n';
const QUAD = 'out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}';
interface Target { f: WebGLFramebuffer; t: WebGLTexture; w: number; h: number }

/** Draws the scene off screen, spreads its light and puts the picture together like a projected display. */
export class Glow {
  private blur: Prog;
  private last: Prog;
  private none: WebGLVertexArrayObject;
  private scene?: Target;
  private depth: WebGLTexture | null = null;
  private shape?: Target;
  private flat: WebGLFramebuffer;
  private edge: Prog;
  private half: Target[] = [];
  private float: boolean;
  /** `outlines` also keeps the shape of solid models, so that edges() can draw their outlines. */
  constructor(private gl: WebGL2RenderingContext, private outlines = false) {
    this.float = !!gl.getExtension('EXT_color_buffer_float');
    this.outlines &&= this.float;
    this.none = gl.createVertexArray()!;
    this.flat = gl.createFramebuffer()!;
    // Reads the shape picture (normal x and z, strength) with the distances of the depth buffer and lights the outlines and creases of solid models. Below zero the strength means red.
    this.edge = program(gl, QUAD, `in vec2 uv;out vec4 o;uniform sampler2D s;uniform highp sampler2D z;uniform vec2 far;
void main(){ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(s,0)-1;vec4 c=texelFetch(s,p,0);bool on=c.a>0.;float y=on?mix(far.x,far.y,texelFetch(z,p,0).r):0.,k=on?(c.b-.5)*5.:0.,n=0.,l=0.,yy=y;
for(int i=0;i<4;i++){ivec2 d=clamp(p+(i==0?ivec2(1,0):i==1?ivec2(-1,0):i==2?ivec2(0,1):ivec2(0,-1)),ivec2(0),m);vec4 q=texelFetch(s,d,0);float r=0.;if(q.a>0.){r=mix(far.x,far.y,texelFetch(z,d,0).r);float K=(q.b-.5)*5.;if(abs(K)>abs(k))k=K;if(on)n=max(n,length(q.xy-c.xy)*2.);}l+=r-y;yy=max(yy,r);}
if(yy<=0.||abs(k)<.012)discard;float e=max(smoothstep(.22,.75,n)*.75,smoothstep(.012,.05,abs(l)/yy));o=vec4((k<0.?vec3(1.,.22,.28):vec3(.42,.86,1.))*e*abs(k),1.);}`);
    this.blur = program(gl, QUAD, 'in vec2 uv;out vec4 o;uniform sampler2D s;uniform vec2 d;' + LIGHT + 'void main(){vec3 c=light(s,uv)*.204;c+=(light(s,uv+d*1.4)+light(s,uv-d*1.4))*.305;c+=(light(s,uv+d*3.3)+light(s,uv-d*3.3))*.093;o=vec4(c,1.);}');
    this.last = program(gl, QUAD, `in vec2 uv;out vec4 o;uniform sampler2D s,b,g;uniform float t,lamp,rows,charge;uniform vec2 px;
${LIGHT}float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
// Softens the steps of thin bright lines, which would crawl while the camera moves.
vec3 calm(vec2 u,vec3 m){vec2 e=1./px;const vec3 W=vec3(.3,.59,.11);vec3 a=light(s,u+vec2(-e.x,-e.y)*.5),b=light(s,u+vec2(e.x,-e.y)*.5),c=light(s,u+vec2(-e.x,e.y)*.5),d=light(s,u+e*.5);
float A=min(dot(a,W),1.),B=min(dot(b,W),1.),C=min(dot(c,W),1.),D=min(dot(d,W),1.),M=min(dot(m,W),1.),lo=min(M,min(min(A,B),min(C,D))),hi=max(M,max(max(A,B),max(C,D)));if(hi-lo<max(.02,hi*.1))return m;
vec2 t=vec2(C+D-A-B,A+C-B-D);t=clamp(t/max(min(abs(t.x),abs(t.y)),.04),-4.,4.)*e;vec3 r=(light(s,u+t*.17)+light(s,u-t*.17))*.5,q=r*.5+(light(s,u+t*.5)+light(s,u-t*.5))*.25;float Q=min(dot(q,W),1.);return Q<lo||Q>hi?r:q;}
void main(){vec2 u=uv,c=uv-.5;float ab=dot(c,c)*(.0032+.006*charge);
vec3 m=light(s,u),k=calm(u,m);k.r+=light(s,u+c*ab).r-m.r;k.b+=light(s,u-c*ab).b-m.b;
k=max(k,0.);k+=light(b,u)*.62+light(g,u)*.85+(light(b,u)*vec3(.55,.75,1.5)+light(g,u)*vec3(.7,.6,1.6))*charge;
k=1.-exp(-k*1.25);
k*=.955+.045*sin(uv.y*rows*2.094);
k*=(1.-dot(c,c)*.75)*lamp;k+=(h(uv*px+fract(t))-.5)*.014;o=vec4(k,1.);}`);
  }
  private make(w: number, h: number, float = this.float): Target {
    const { gl } = this;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    lightTexture(gl, w, h, float);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const f = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { f, t, w, h };
  }
  begin(w: number, h: number, back: V3 = [.002, .004, .008]) {
    const { gl } = this;
    if (this.scene?.w !== w || this.scene.h !== h) {
      this.free();
      this.half = [4, 4, 12, 12].map((k) => this.make(Math.max(1, Math.round(w / k)), Math.max(1, Math.round(h / k))));
      this.scene = this.make(w, h);
      this.depth = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.depth);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.depth, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.flat);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.scene.t, 0);
      if (this.outlines) {
        this.shape = this.make(w, h, false);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene.f);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, this.shape.t, 0);
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene.f);
    gl.viewport(0, 0, w, h);
    this.solid(true);
    gl.depthMask(true);
    gl.clearBufferfv(gl.COLOR, 0, [...back, 1]);
    if (this.outlines) gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    this.solid(false);
  }
  /** Gives the memory of the pictures back until the next begin(). */
  free() { const { gl } = this; [this.scene, this.shape, ...this.half].forEach((x) => { if (x) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); } }); gl.deleteTexture(this.depth); this.scene = this.shape = undefined; this.half = []; this.depth = null; }
  /** Whether what is drawn next leaves its shape for the outlines. */
  solid(on: boolean) { const { gl } = this; if (this.outlines) gl.drawBuffers([gl.COLOR_ATTACHMENT0, on ? gl.COLOR_ATTACHMENT1 : gl.NONE]); }
  /** Adds the outlines of the solid models drawn so far, seen by a camera with this depth range. */
  edges(near: number, far: number) {
    const { gl } = this;
    if (!this.outlines) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.flat);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(this.edge.p); gl.uniform1i(this.edge.u('s'), 0); gl.uniform1i(this.edge.u('z'), 1); gl.uniform2f(this.edge.u('far'), 1 / near, 1 / far);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.depth);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shape!.t);
    gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLES, 0, 3);
    for (const k of [gl.TEXTURE1, gl.TEXTURE0]) { gl.activeTexture(k); gl.bindTexture(gl.TEXTURE_2D, null); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene!.f);
    gl.enable(gl.DEPTH_TEST);
  }
  /** Puts the picture on the canvas, at its full size. `charge` lets the lights flood it, 0 is the normal picture. */
  end(t: number, lamp = 1, charge = 0) {
    const { gl, blur, last } = this;
    const s = this.scene!;
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.none);
    gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(blur.p);
    gl.uniform1i(blur.u('s'), 0);
    const pass = (from: Target, to: Target, x: number, y: number) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.f);
      gl.viewport(0, 0, to.w, to.h);
      gl.bindTexture(gl.TEXTURE_2D, from.t);
      gl.uniform2f(blur.u('d'), x / to.w, y / to.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const [a, b, c, d] = this.half;
    pass(s, a, 1, 0); pass(a, b, 0, 1); pass(b, a, 1.6, 0); pass(a, b, 0, 1.6);
    pass(b, c, 1, 0); pass(c, d, 0, 1); pass(d, c, 2, 0); pass(c, d, 0, 2);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.useProgram(last.p);
    [s, b, d].forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x.t); });
    ['s', 'b', 'g'].forEach((n, i) => gl.uniform1i(last.u(n), i));
    gl.uniform1f(last.u('t'), t % 100);
    gl.uniform1f(last.u('lamp'), lamp); gl.uniform1f(last.u('charge'), charge);
    gl.uniform2f(last.u('px'), s.w, s.h); gl.uniform1f(last.u('rows'), gl.drawingBufferHeight);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

/** Numbers as strokes, in a box one wide and 1.7 high, written with the pen from the bottom left corner. */
const D: Record<string, number[][]> = {
  0: [[.2, 0, .8, 0, 1, .2, 1, 1.5, .8, 1.7, .2, 1.7, 0, 1.5, 0, .2, .2, 0]],
  1: [[.2, 1.4, .55, 1.7, .55, 0], [.2, 0, .9, 0]],
  2: [[0, 1.5, .2, 1.7, .8, 1.7, 1, 1.5, 1, 1.05, 0, .25, 0, 0, 1, 0]],
  3: [[0, 1.7, 1, 1.7, .5, 1, .8, 1, 1, .8, 1, .2, .8, 0, .2, 0, 0, .2]],
  4: [[.75, 0, .75, 1.7, 0, .5, 1, .5]],
  5: [[1, 1.7, .1, 1.7, 0, .95, .8, .95, 1, .75, 1, .2, .8, 0, 0, 0]],
  6: [[.85, 1.7, .4, 1.7, 0, 1.1, 0, .2, .2, 0, .8, 0, 1, .2, 1, .7, .8, .9, 0, .9]],
  7: [[0, 1.7, 1, 1.7, .4, 0]],
  8: [[.2, .9, 0, 1.1, 0, 1.5, .2, 1.7, .8, 1.7, 1, 1.5, 1, 1.1, .8, .9, .2, .9, 0, .7, 0, .2, .2, 0, .8, 0, 1, .2, 1, .7, .8, .9]],
  9: [[1, .85, .2, .85, 0, 1.05, 0, 1.5, .2, 1.7, .8, 1.7, 1, 1.5, 1, .6, .6, 0, .15, 0]],
  '٠': [[.5, .65, .7, .85, .5, 1.05, .3, .85, .5, .65]],
  '١': [[.35, 1.7, .55, 1.2, .55, 0]],
  '٢': [[.2, 1.7, .4, 1.1, .4, 0], [.33, 1.3, .6, 1.2, .9, 1.35, .95, 1.7]],
  '٣': [[.05, 1.7, .25, 1.1, .25, 0], [.18, 1.35, .4, 1.25, .55, 1.6, .7, 1.25, .95, 1.35, 1, 1.7]],
  '٤': [[.85, 1.7, .3, 1.35, .7, .95, .2, .5, .35, .1, .9, 0]],
  '٥': [[.5, 1.4, .95, .7, .8, .2, .5, .1, .2, .2, .05, .7, .5, 1.4]],
  '٦': [[.1, 1.55, .3, 1.4, .8, 1.5, .8, 0]],
  '٧': [[.05, 1.7, .5, 0, .95, 1.7]],
  '٨': [[.05, 0, .5, 1.7, .95, 0]],
  '٩': [[.8, 0, .75, 1.7, .4, 1.7, .2, 1.4, .3, 1.05, .76, 1.05]],
};
/** Calls `seg` for every stroke of a number, centred on 0 and `size` high. */
export function strokes(text: string, size: number, seg: (x0: number, y0: number, x1: number, y1: number) => void) {
  const k = size / 1.7;
  const step = 1.38;
  const w = text.length * step - (step - 1);
  [...text].forEach((ch, i) => (D[ch] ?? []).forEach((p) => {
    for (let j = 0; j + 3 < p.length; j += 2) seg((p[j] + i * step - w / 2) * k, (p[j + 1] - .85) * k, (p[j + 2] + i * step - w / 2) * k, (p[j + 3] - .85) * k);
  }));
}
export const arabic = (s: string | number) => String(s).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);

/** Pixels a picture may have at most: every pixel of a 2560 by 1560 window. With the smaller formats this takes no more memory than 3 million did. */
const MOST = 4e6;
/**
 * Keeps the motion smooth on any graphics card. The page always gets a picture as fine as the screen; when frames come
 * late, the scene behind it is drawn up to 30% coarser and sharpened again. Later the full size gets another try. Only
 * without a graphics card are frames left out, so that the page still answers.
 */
export class Pace {
  /** Share of the full size at which the scene is drawn. */
  scale = 1;
  private rest = 0;
  private last = 0;
  private drawn = 0;
  private sum = 0;
  private count = -20;
  private late = 0;
  private before = 0;
  private wait = 900;
  private good = 0;
  private beat = 1 / 60;
  /** Whether to leave this frame out. */
  skip(now: number) {
    const gap = now - this.last;
    this.last = now;
    // A long gap is a hidden tab, not a slow card.
    if (!this.rest && gap < 1500 && ++this.count > 0) this.sum += gap;
    if (this.count >= 40 || this.sum > 1200) this.judge(this.sum / this.count);
    if (now - this.drawn < this.rest) return true;
    this.drawn = now;
    return false;
  }
  private judge(ms: number) {
    const frames = this.count; this.sum = 0; this.count = 0;
    if (ms < 24) {
      this.late = 0; this.before = 0;
      // Smooth for a while: try one step finer, each time after a longer wait.
      if (this.scale < 1 && (this.good += frames) > this.wait) { this.good = 0; this.wait *= 3; this.scale = Math.min(1, this.scale / .88); }
      return;
    }
    this.good = 0;
    if (ms > 140) { this.rest = 160; return; }
    // One bad stretch can be anything else that the computer is doing.
    if (++this.late < 2) return;
    if (!this.before) this.before = ms;
    if (this.scale > .7) { this.late = 1; this.scale = Math.max(.7, this.scale * .88); return; }
    // Even the coarsest scene did not help: something else sets the pace, so it goes back to full size and stays there for long.
    if (ms > this.before * .95) { this.scale = 1; this.late = -600; this.before = 0; }
  }
  /** Seconds to move on in this frame: the running average, so that one late frame does not show as a jolt. */
  step(seconds: number) { return (this.beat += (Math.min(seconds, .16) - this.beat) * .1); }
  /** Pixels of the picture for each unit of the page. */
  sharpness(w: number, h: number, zoom: number) { return Math.min(2, window.devicePixelRatio * zoom, Math.sqrt(MOST / (w * h))); }
}
/** Colours with room above white in four bytes a pixel, half of what the usual format takes. */
export function lightTexture(gl: WebGL2RenderingContext, w: number, h: number, float: boolean) {
  if (float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R11F_G11F_B10F, w, h, 0, gl.RGB, gl.UNSIGNED_INT_10F_11F_11F_REV, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
}
/** Sharpens a picture without halos: no pixel leaves the range of its neighbours. `k` is the strength. Needs LIGHT. */
export const CRISP = `vec3 crisp(sampler2D s,vec2 u,vec2 e,float k){vec3 m=light(s,u),a=light(s,u+vec2(e.x,0.)),b=light(s,u-vec2(e.x,0.)),c=light(s,u+vec2(0.,e.y)),d=light(s,u-vec2(0.,e.y));return clamp(m+(m-(a+b+c+d)*.25)*k,min(m,min(min(a,b),min(c,d))),max(m,max(max(a,b),max(c,d))));}
`;
