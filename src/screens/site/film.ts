/** The daylight picture: smooth edges, a soft bloom and film-like tones. Also makes shadow maps and text textures. */
import { CRISP, lightTexture, program, type Mat, type Prog } from './gl';

const QUAD = 'out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}';
interface Target { f: WebGLFramebuffer; t: WebGLTexture; w: number; h: number }

export class Film {
  private w = 0; private h = 0;
  private many: WebGLFramebuffer; private color: WebGLRenderbuffer; private depth: WebGLRenderbuffer;
  private flat?: Target; private low: Target[] = [];
  private blur: Prog; private last: Prog; private none: WebGLVertexArrayObject; private float: boolean;
  constructor(private gl: WebGL2RenderingContext) {
    this.float = !!gl.getExtension('EXT_color_buffer_float');
    this.many = gl.createFramebuffer()!; this.color = gl.createRenderbuffer()!; this.depth = gl.createRenderbuffer()!; this.none = gl.createVertexArray()!;
    this.blur = program(gl, QUAD, 'in vec2 uv;out vec4 o;uniform sampler2D s;uniform vec2 d;uniform float cut;void main(){vec3 c=texture(s,uv).rgb*.227;for(int i=1;i<4;i++){float w=i==1?.24:i==2?.11:.036;vec2 q=d*(float(i)*1.6-.2);c+=(texture(s,uv+q).rgb+texture(s,uv-q).rgb)*w;}o=vec4(cut>0.?max(c-cut,0.)*1.2:c,1.);}');
    this.last = program(gl, QUAD, `in vec2 uv;out vec4 o;uniform sampler2D s,b,g;uniform float t,lamp,k;uniform vec2 px;
${CRISP}float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec3 c=crisp(s,uv,1./px,k)+texture(b,uv).rgb*.35+texture(g,uv).rgb*.3;c*=1.05;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));vec2 q=uv-.5;c*=(1.-dot(q,q)*.45)*lamp;c+=(h(uv*px+fract(t))-.5)*.012;o=vec4(c,1.);}`);
  }
  private make(w: number, h: number): Target {
    const { gl } = this, t = gl.createTexture()!, f = gl.createFramebuffer()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    lightTexture(gl, w, h, this.float);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { f, t, w, h };
  }
  begin(w: number, h: number, sky: readonly number[]) {
    const { gl } = this;
    if (w !== this.w || h !== this.h) {
      this.free(); this.w = w; this.h = h;
      this.flat = this.make(w, h); this.low = [4, 4, 14, 14].map((k) => this.make(Math.ceil(w / k), Math.ceil(h / k)));
      // On a very fine screen two samples smooth the edges about as well as four.
      const n = Math.min(w * h > 3.1e6 ? 2 : 4, gl.getParameter(gl.MAX_SAMPLES) as number);
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.color); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, this.float ? gl.R11F_G11F_B10F : gl.RGBA8, w, h);
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.many);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.color); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.many); gl.viewport(0, 0, w, h); gl.depthMask(true); gl.clearColor(sky[0], sky[1], sky[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }
  /** Gives the memory of the pictures back until the next begin(). */
  free() {
    const { gl } = this; if (!this.w) return; this.w = this.h = 0;
    [this.flat, ...this.low].forEach((x) => { if (x) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); } }); this.flat = undefined; this.low = [];
    for (const b of [this.color, this.depth]) { gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorage(gl.RENDERBUFFER, b === this.color ? gl.RGBA8 : gl.DEPTH_COMPONENT24, 1, 1); }
  }
  /** Puts the picture on the canvas, at its full size. */
  end(t: number, lamp = 1) {
    const { gl, blur, last, w, h } = this, s = this.flat!;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.many); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, s.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.bindVertexArray(this.none); gl.activeTexture(gl.TEXTURE0); gl.useProgram(blur.p); gl.uniform1i(blur.u('s'), 0);
    const pass = (a: Target, b: Target, x: number, y: number, cut = 0) => { gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); gl.bindTexture(gl.TEXTURE_2D, a.t); gl.uniform2f(blur.u('d'), x / b.w, y / b.h); gl.uniform1f(blur.u('cut'), cut); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const [a, b, c, d] = this.low; pass(s, a, 1, 0, .85); pass(a, b, 0, 1); pass(b, c, 1, 0); pass(c, d, 0, 1); pass(d, c, 1.8, 0); pass(c, d, 0, 1.8);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); gl.useProgram(last.p); gl.uniform1f(last.u('k'), gl.drawingBufferWidth > w ? 1.1 : .45);
    [s, b, d].forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x.t); }); ['s', 'b', 'g'].forEach((n, i) => gl.uniform1i(last.u(n), i));
    gl.uniform1f(last.u('t'), t % 100); gl.uniform1f(last.u('lamp'), lamp); gl.uniform2f(last.u('px'), w, h); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
  }
}

/** Lays the last picture of one shot over the start of the next and lets it fade. */
export class Dissolve {
  private tex: WebGLTexture; private p: Prog; private none: WebGLVertexArrayObject;
  constructor(private gl: WebGL2RenderingContext) {
    this.tex = gl.createTexture()!; this.none = gl.createVertexArray()!; gl.bindTexture(gl.TEXTURE_2D, this.tex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.p = program(gl, QUAD, 'in vec2 uv;out vec4 o;uniform sampler2D s;uniform float a,z;void main(){o=vec4(texture(s,(uv-.5)*z+.5).rgb,a);}');
  }
  /** Keeps the picture just drawn on the canvas. */
  keep(w: number, h: number) { const { gl } = this; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGB, 0, 0, w, h, 0); }
  /** `left` runs from 1 down to 0. The old picture keeps moving in a little, so that it does not freeze. */
  draw(left: number) {
    const { gl, p } = this; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(p.p);
    gl.uniform1i(p.u('s'), 0); gl.uniform1f(p.u('a'), left * left * (3 - 2 * left)); gl.uniform1f(p.u('z'), .97 + .03 * left); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND);
  }
}

export class Shadow {
  readonly tex: WebGLTexture; private f: WebGLFramebuffer; vp: Mat = new Float32Array(16);
  constructor(private gl: WebGL2RenderingContext, readonly size = 2048) {
    this.tex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.f = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  }
  begin(vp: Mat) { const { gl } = this; this.vp = vp; gl.bindFramebuffer(gl.FRAMEBUFFER, this.f); gl.viewport(0, 0, this.size, this.size); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); }
  end() { this.gl.disable(this.gl.POLYGON_OFFSET_FILL); }
}
export const ortho = (w: number, h: number, near: number, far: number): Mat => new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (far - near), 0, 0, 0, -(far + near) / (far - near), 1]);

/** A texture painted with a 2D canvas. */
export function painted(gl: WebGL2RenderingContext, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d')!; c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; draw(c);
  const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
}
let speck: Uint8Array | null = null;
/** Cloudy noise that repeats every 64 units, ready made: one look at it replaces a hundred steps of arithmetic for every pixel. */
export function noise(gl: WebGL2RenderingContext) {
  const S = 512;
  if (!speck) {
    const sum = new Float32Array(S * S);
    for (const [n, k] of [[64, .5], [128, .3], [256, .2]]) {
      const at = Float32Array.from({ length: n * n }, (_, i) => { const v = Math.sin(((i % n) + n) * 12.9898 + Math.floor(i / n) * 78.233) * 43758.5453; return v - Math.floor(v); }), step = S / n;
      for (let y = 0; y < S; y++) { const v = Math.floor(y / step), g = y / step - v, gy = g * g * (3 - 2 * g), r0 = v * n, r1 = (v + 1) % n * n; for (let x = 0; x < S; x++) { const u = Math.floor(x / step), f = x / step - u, fx = f * f * (3 - 2 * f), u1 = (u + 1) % n, a = at[r0 + u] + (at[r0 + u1] - at[r0 + u]) * fx, b = at[r1 + u] + (at[r1 + u1] - at[r1 + u]) * fx; sum[y * S + x] += (a + (b - a) * gy) * k; } }
    }
    speck = Uint8Array.from(sum, (v) => v * 255);
  }
  const t = gl.createTexture()!, fine = gl.getExtension('EXT_texture_filter_anisotropic'); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, S, S, 0, gl.RED, gl.UNSIGNED_BYTE, speck); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (fine) gl.texParameteri(gl.TEXTURE_2D, fine.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  return t;
}
/** Digits 0 to 9, Latin above Arabic. */
export const glyphStrip = (gl: WebGL2RenderingContext) => painted(gl, 1280, 320, (c) => { for (let d = 0; d < 10; d++) { c.font = '700 150px Inter,system-ui,sans-serif'; c.fillText(String(d), d * 128 + 64, 84); c.font = "700 150px 'IBM Plex Sans Arabic',Inter,sans-serif"; c.fillText('٠١٢٣٤٥٦٧٨٩'[d], d * 128 + 64, 244); } });
