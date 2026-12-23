// @ts-nocheck
/** WebGL2 drawing for the Arafat / Mina tent map (TentField) and for one tent seen up close (TentModel). No library. */
import { ROWS, SHARED, REGIONS, REGION_DX, REGION_DZ, SECTOR_AT, TENT_COUNT, campAt, regionAt, tentAt } from './camps';
import { Mesh } from './mesh';
import { SHARED_TYPES } from './areas';
import { build, street } from './sharedTents';
import { signs } from './signs';

export type MapMode = 'overview' | 'top' | 'street' | 'target' | 'mountain' | 'drone' | 'shared';
/** What the drone is filming: one tent, one shared tent, or the camp from afar (wide) or from close by. */
export interface Shot {
  tent: number;
  /** Index into SHARED, or -1. */
  shared: number;
  wide: boolean;
}
export type TentView = 'exterior' | 'open' | 'interior';
/** Screen position in CSS pixels of the canvas, or null when the point is behind the camera. */
type Spot = readonly number[] | null;

interface Scene {
  /** Draw again; needed after changing a public field while the scene rests. */
  kick(): void;
  /** Prints the tent numbers in Arabic digits. */
  arabic(on: boolean): void;
  destroy(): void;
}
interface SceneOptions<S> {
  /** Moves the subject off centre, in half canvas widths; positive is to the right. */
  shift: number;
  onFrame(scene: S): void;
  /** The GPU context came back after a loss: build the scene again on a new canvas. */
  onRestore(): void;
}

export interface FieldScene extends Scene {
  opt: SceneOptions<FieldScene> & { onHover(tent: number): void; onPick(tent: number): void; onShot(shot: Shot): void; /** The layer of every kind of area and the colour of every layer. */ layers: readonly number[]; tints: readonly (readonly number[])[] };
  /** Tent the "target" camera looks at. */
  act: number;
  /** Shared tent the "shared" camera looks at: index into SHARED. */
  at: number;
  /** The layer shown on its own, 1 to 4 (see LAYERS in sharedInfo.ts), or 0. */
  layer: number;
  /** Tent under the pointer, or -1. A shared tent is -2 minus its index; see sharedOf. */
  hov: number;
  pause: boolean;
  /** Colours exactly these tents red; every other tent is white. */
  mark(tents: readonly number[]): void;
  /** Tents that the drone visits. */
  tour: readonly number[];
  /** How far the view has been moved, [right, forward], each from -1 to 1. */
  panned(): readonly [number, number];
  /** Moves the view there; null leaves that direction as it is. */
  pan(right: number | null, forward: number | null): void;
  /** Keeps moving the view while a key is held; 0, 0 stops. */
  steer(right: number, forward: number): void;
  /** `camp` narrows the overview to one camp of the region; -1 or none shows all three. */
  go(focus: { sec: number; reg: number; camp?: number }, mode: MapMode): void;
  project(x: number, y: number, z: number): Spot;
}

export interface TentScene extends Scene {
  opt: SceneOptions<TentScene> & { mode: TentView; r: number } & (
      { num: number; comps: readonly number[]; items: number[][] } | { /** Index into SHARED_TYPES. */ shared: number }
    );
  mode: TentView;
  /** Highlighted part, or -1. */
  sel: number;
  set(mode: TentView): void;
  /** Walks while a key is held (inside the tent only); 0, 0 stops. */
  steer(right: number, forward: number): void;
  anchor(part: number): Spot;
}

var BG = [0.0314, 0.0471, 0.0784];
/* ---------- maths ---------- */
var mul = function (a, b) {
  var o = new Float32Array(16);
  for (var c = 0; c < 4; c++)
    for (var r = 0; r < 4; r++) {
      var s = 0;
      for (var k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
  return o;
};
var persp = function (f, a, n, fa) {
  var t = 1 / Math.tan(f / 2),
    o = new Float32Array(16);
  o[0] = t / a;
  o[5] = t;
  o[10] = (fa + n) / (n - fa);
  o[11] = -1;
  o[14] = (2 * fa * n) / (n - fa);
  return o;
};
var ortho = function (w, h, n, f) {
  var o = new Float32Array(16);
  o[0] = 1 / w;
  o[5] = 1 / h;
  o[10] = -2 / (f - n);
  o[14] = -(f + n) / (f - n);
  o[15] = 1;
  return o;
};
var look = function (e, c) {
  var z = [e[0] - c[0], e[1] - c[1], e[2] - c[2]],
    l = Math.hypot(z[0], z[1], z[2]) || 1;
  z = [z[0] / l, z[1] / l, z[2] / l];
  var x = [z[2], 0, -z[0]];
  l = Math.hypot(x[0], x[2]) || 1;
  x = [x[0] / l, 0, x[2] / l];
  var y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]],
    o = new Float32Array(16);
  o[0] = x[0];
  o[1] = y[0];
  o[2] = z[0];
  o[4] = x[1];
  o[5] = y[1];
  o[6] = z[1];
  o[8] = x[2];
  o[9] = y[2];
  o[10] = z[2];
  o[12] = -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]);
  o[13] = -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]);
  o[14] = -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]);
  o[15] = 1;
  o.b = [x, y, z];
  return o;
};
var sm = function (a, b, x) {
  var t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
var hash = function (x, y) {
  var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
var vn = function (x, y) {
  var a = Math.floor(x),
    b = Math.floor(y),
    u = x - a,
    v = y - b;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  var p = hash(a, b),
    q = hash(a + 1, b),
    r = hash(a, b + 1),
    s = hash(a + 1, b + 1);
  return p + (q - p) * u + (r - p) * v + (p - q - r + s) * u * v;
};
var ridge = function (x, y) {
  var a = 0.55,
    r = 0;
  for (var i = 0; i < 5; i++) {
    var n = 1 - Math.abs(vn(x, y) * 2 - 1);
    r += a * n * n;
    x = x * 2.07 + 13;
    y = y * 2.07 + 7;
    a *= 0.48;
  }
  return r;
};
var H = function (x, z) {
  var d = 1e9;
  for (var i = 0; i < 2; i++) {
    var dx = Math.max(Math.abs(x - SECTOR_AT[i][0]) - 226, 0),
      dz = Math.max(Math.abs(z - SECTOR_AT[i][1]) - 182, 0);
    d = Math.min(d, Math.hypot(dx, dz));
  }
  var south = sm(160, 300, z),
    k = sm(2, 95, d) * (1 - south * 0.85);
  return k * (6 + 58 * ridge(x * 0.0095 + 4, z * 0.0095)) + sm(0, 12, d) * vn(x * 0.09, z * 0.09) * 0.9;
};
/* kinds: 0 wall 1 roof 2 doorway 3 metal 4 status light 5 dark fitting 6 bedding 7 lamp 10 carpet 11 frame 12 white fitting 13 exit sign 14 extinguisher 15 soft lining 16 timber */
/* white tensile roof: two swept peaks over a rectangular hall */
function roofY(o, x, z) {
  var hx = o.HW + o.OV,
    hz = (o.HL + o.OV) / 2,
    dx = Math.abs(x) / hx,
    dz = Math.abs(Math.abs(z) - hz) / hz,
    r = Math.min(1, Math.pow(Math.pow(dx, 3.2) + Math.pow(dz, 3.2), 1 / 3.2));
  return o.EY + (o.RH - o.EY) * (0.42 * (1 - r) + 0.58 * Math.pow(1 - r, 2.3));
}
function canvasShell(M, o) {
  var HW = o.HW,
    HL = o.HL,
    WH = o.WH,
    OV = o.OV,
    nu = o.nu,
    nv = o.nv;
  o.EY = WH + OV * 0.1;
  M.grid(
    function (u, v) {
      var x = (u * 2 - 1) * (HW + OV),
        z = (v * 2 - 1) * (HL + OV);
      return [x, roofY(o, x, z), z];
    },
    nu,
    nv,
    true,
    1,
    0,
  );
  var X = HW + OV,
    Z = HL + OV,
    f = o.fas,
    y1 = o.EY + 0.005,
    y0 = y1 - f,
    t = f * 0.34;
  [-1, 1].forEach(function (s) {
    M.quad([s * X, y0, -s * -Z], [s * X, y0, -s * Z], [s * X, y1, -s * Z], [s * X, y1, s * Z], [s, 0, 0], 1, 0);
    M.quad([-s * X, y0, s * Z], [s * X, y0, s * Z], [s * X, y1, s * Z], [-s * X, y1, s * Z], [0, 0, s], 1, 0);
    M.box([s * (X + t / 2), y0 - t / 2, 0], [t, t, Z * 2 + t * 2], 4, 0);
    M.box([0, y0 - t / 2, s * (Z + t / 2)], [X * 2, t, t], 4, 0);
    M.grid(
      function (u, v) {
        return [s * HW, u * WH, (v * 2 - 1) * HL];
      },
      1,
      o.nw,
      s < 0,
      0,
      0,
    );
    var z = s * HL,
      n = [0, 0, s],
      dw = HW * 0.32,
      dh = WH * 0.9;
    if (s > 0) {
      M.quad([-HW, 0, z], [-dw, 0, z], [-dw, WH, z], [-HW, WH, z], n, 0, 0);
      M.quad([dw, 0, z], [HW, 0, z], [HW, WH, z], [dw, WH, z], n, 0, 0);
      M.quad([-dw, dh, z], [dw, dh, z], [dw, WH, z], [-dw, WH, z], n, 0, 0);
      if (!o.hero) M.quad([-dw, 0, z - 0.06], [dw, 0, z - 0.06], [dw, dh, z - 0.06], [-dw, dh, z - 0.06], n, 2, 0);
    } else M.quad([HW, 0, z], [-HW, 0, z], [-HW, WH, z], [HW, WH, z], n, 0, 0);
    M.tube([0, o.RH - f * 0.6, (s * Z) / 2], [0, o.RH + f * 0.9, (s * Z) / 2], f * 0.24, o.hero ? 14 : 5, 3, 0);
  });
}
function fieldTent() {
  var M = new Mesh();
  canvasShell(M, { HW: 1.92, HL: 3.2, WH: 1.42, RH: 3.15, OV: 0.2, nu: 8, nv: 16, nw: 1, fas: 0.17 });
  M.box([2.2, 0.36, -1.5], [0.36, 0.6, 0.8], 3, 0);
  return new Float32Array(M.v);
}
function heroTent() {
  var M = new Mesh(),
    HW = 3.4,
    HL = 6,
    WH = 2.5,
    i,
    z,
    o = { HW: HW, HL: HL, WH: WH, RH: 5.3, OV: 0.36, nu: 36, nv: 64, nw: 30, fas: 0.26, hero: true };
  canvasShell(M, o);
  var S = function (f) {
    f(-1);
    f(1);
  };
  M.box([0, 0.03, 0], [HW * 2 + 0.7, 0.06, HL * 2 + 0.7], 16, -1);
  M.box([0, 0.07, 0], [HW * 2 - 0.08, 0.03, HL * 2 - 0.08], 10, 4);
  for (i = 0; i <= 4; i++) {
    z = -HL + 0.06 + (i * (2 * HL - 0.12)) / 4;
    S(function (s) {
      M.tube([s * (HW - 0.06), 0, z], [s * (HW - 0.06), WH, z], 0.045, 10, 11, 0);
    });
  }
  S(function (s) {
    M.tube([s * (HW - 0.06), WH - 0.02, -HL], [s * (HW - 0.06), WH - 0.02, HL], 0.045, 8, 11, 0);
  });
  [-HL + 0.06, 0, HL - 0.06].forEach(function (q) {
    M.tube([-HW, WH - 0.02, q], [HW, WH - 0.02, q], 0.045, 8, 11, 0);
  });
  /* tied-back entrance curtains */
  S(function (s) {
    M.grid(
      function (u, v) {
        var y = v * 2.24,
          p = Math.abs(v - 0.42),
          w = 0.16 + 0.34 * Math.min(1, p * 2.1),
          a = u * 6.2832;
        return [s * (1.12 - w * 0.25) + Math.cos(a) * w * 0.5 * (1 + 0.1 * Math.sin(a * 7)), y, HL + 0.1 + Math.sin(a) * 0.09 * (1 + 0.2 * Math.sin(a * 7))];
      },
      40,
      14,
      true,
      15,
      0,
    );
    M.box([s * 1.08, 0.94, HL + 0.1], [0.24, 0.05, 0.24], 16, 0);
  });
  /* headboard panels, bed bays, reading lamps */
  S(function (s) {
    M.box([s * 3.29, 0.62, -0.35], [0.05, 1.08, 11.1], 16, 5);
    M.box([s * 3.27, 1.18, -0.35], [0.09, 0.03, 11.1], 7, 3);
  });
  for (i = 0; i < 7; i++) {
    z = -5.25 + i * 1.6;
    S(function (s) {
      M.box([s * 2.24, 0.2, z], [1.98, 0.24, 0.92], 16, 5);
      M.blob([s * 2.24, 0.4, z], [2.0, 0.26, 0.94], 6, 5);
      M.blob([s * 1.78, 0.475, z], [1.02, 0.17, 0.98], 6.3, 5);
      M.blob([s * 2.92, 0.58, z], [0.42, 0.2, 0.66], 6.6, 5);
      if (i < 6) {
        M.box([s * 3.02, 0.3, z + 0.8], [0.42, 0.44, 0.4], 16, 5);
        M.tube([s * 3.05, 0.52, z + 0.8], [s * 3.05, 0.62, z + 0.8], 0.03, 8, 3, 3);
        M.tube([s * 3.05, 0.62, z + 0.8], [s * 3.05, 0.8, z + 0.8], 0.085, 14, 7, 3);
      }
    });
  }
  /* cooling: wall split units inside, a slim supply duct at each side, condensers outside */
  [-4.4, -1.5, 1.5, 4.3].forEach(function (q) {
    S(function (s) {
      M.blob([s * 3.2, 2.12, q], [0.3, 0.36, 1.24], 12, 1, 0.28);
      M.box([s * 3.05, 1.985, q], [0.1, 0.035, 1.06], 5, 1);
      M.box([s * 3.045, 2.16, q + 0.44], [0.012, 0.022, 0.1], 13, 1);
    });
  });
  [
    [-1, -3.6],
    [1, -3.2],
    [1, 2.4],
    [-1, 1.8],
  ].forEach(function (q) {
    var s = q[0];
    M.box([s * 4.12, 0.5, q[1]], [0.56, 0.9, 1.16], 12, 1);
    M.box([s * 4.41, 0.52, q[1]], [0.02, 0.7, 0.94], 5, 1);
    for (var k = 0; k < 6; k++) M.box([s * 4.425, 0.25 + k * 0.11, q[1]], [0.02, 0.025, 0.94], 12, 1);
  });
  /* lighting: a ring under each peak, linear cove light along the eaves, downlights on the cross beams */
  S(function (s) {
    var cz = s * 3.18;
    [
      [0.86, 3.05],
      [0.5, 3.3],
    ].forEach(function (q) {
      for (var k = 0; k < 40; k++) {
        var a = (k / 40) * 6.2832,
          b = ((k + 1) / 40) * 6.2832;
        M.tube([Math.cos(a) * q[0], q[1], cz + Math.sin(a) * q[0]], [Math.cos(b) * q[0], q[1], cz + Math.sin(b) * q[0]], 0.035, 6, 7, 3);
      }
    });
    for (var k = 0; k < 3; k++) {
      var a = (k / 3) * 6.2832 + 0.5;
      M.tube([Math.cos(a) * 0.86, 3.05, cz + Math.sin(a) * 0.86], [0, 4.35, cz], 0.008, 4, 3, 3);
    }
    M.box([s * 3.2, 2.4, 0], [0.05, 0.035, 11.7], 7, 3);
  });
  /* power, water, safety */
  M.box([3.3, 1.55, 5.45], [0.1, 0.7, 0.5], 12, 2);
  M.box([3.24, 1.62, 5.45], [0.02, 0.26, 0.3], 5, 2);
  M.box([0, 2.36, HL - 0.05], [0.7, 0.2, 0.05], 13, 6);
  M.tube([-3.15, 0.08, 5.65], [-3.15, 0.62, 5.65], 0.085, 12, 14, 6);
  M.box([-3.05, 0.6, 5.1], [0.42, 1.06, 0.42], 12, 7);
  M.tube([-3.05, 1.13, 5.1], [-3.05, 1.5, 5.1], 0.16, 18, 17, 7);
  return new Float32Array(M.v);
}
/* ---------- shaders ---------- */
var HD = '#version 300 es\nprecision highp float;precision highp sampler2DShadow;\n';
var LIB =
  'uniform vec3 uCam;uniform float uT;uniform mat4 uLP;uniform sampler2DShadow uSh;uniform vec3 uFog;\n' +
  'const vec3 L=vec3(-.700,.460,.546);\n' +
  'float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}\n' +
  'float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}\n' +
  'float shadow(vec3 w,vec3 n,float b){vec4 q=uLP*vec4(w+n*b,1.);vec3 p=q.xyz*.5+.5;if(any(lessThan(p,vec3(0.)))||any(greaterThan(p,vec3(1.))))return 1.;float s=0.,t=1./float(textureSize(uSh,0).x);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)s+=texture(uSh,vec3(p.xy+vec2(x,y)*t*1.1,p.z-.0006));return s/9.;}\n' +
  'vec3 light(vec3 a,vec3 N,float s,float ao){float d=max(dot(N,L),0.)*s;vec3 sky=mix(vec3(.050,.050,.056),vec3(.098,.142,.225),N.y*.5+.5);return a*(vec3(1.42,1.02,.68)*d+sky*ao*1.5+vec3(.12,.16,.22)*max(dot(N,normalize(vec3(.6,.3,.5))),0.));}\n' +
  'vec3 tone(vec3 c){c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(.4545));}\n' +
  'vec3 fogc(vec3 c,vec3 w){float d=length(w-uCam);return mix(c,uFog,clamp(1.-exp(-d*d*1.5e-6),0.,1.));}\n';
/* white membrane, shared by the field tents and the close-up */
var CLOTH =
  'vec3 cloth(vec3 p,vec3 N,float id,float roof){vec3 a=mix(vec3(.52,.505,.475),vec3(.60,.595,.58),roof);return a*(.965+.07*h2(vec2(id,3.7)));}\n' +
  /* welded seams that run from each peak down to the eaves */
  'float seams(vec3 p,vec2 half_,float w){vec2 q=vec2(p.x/half_.x,(abs(p.z)-half_.y*.5)/(half_.y*.5));float m=max(abs(q.x),abs(q.y));vec2 e=q/max(m,.001);float t=abs(e.x)>abs(e.y)?e.y:e.x;float g=abs(fract(t*2.+.5)-.5)*.5*max(m,.02)*half_.x;float hip=abs(abs(q.x)-abs(q.y))*half_.x*.7;return 1.-smoothstep(w*.4,w*1.4,min(g,hip));}\n';
/*
 * The tent number, printed on both roof ends, both long walls, beside the door and on the back wall. p is a point of the
 * field tent, N its normal. Returns how much paint there is; it fades out where a digit is only a few pixels wide.
 */
var NUMBER =
  'uniform sampler2D uDig;uniform float uRow;' +
  'float number(vec3 p,vec3 N,float roof,float n){vec2 q;float h;' +
  'if(roof>.5){h=1.05;q=vec2(p.x*sign(p.z),2.74-abs(p.z));}' +
  'else if(abs(N.x)>.5){h=.84;q=vec2(-p.z*sign(p.x),p.y-.74);}' +
  'else if(p.z>0.){h=.47;q=vec2(p.x-1.37,p.y-.9);}else{h=.84;q=vec2(-p.x,p.y-.74);}' +
  'vec2 t=vec2(q.x/(h*.6)+1.5,.5-q.y/h),dx=dFdx(t),dy=dFdy(t);float i=floor(t.x);' +
  'if(i<0.||i>2.||t.y<0.||t.y>1.)return 0.;' +
  'float d=mod(floor(n/(i<.5?100.:i<1.5?10.:1.)+.001),10.);vec2 k=vec2(.1,.5);' +
  'float m=textureGrad(uDig,(vec2(d,uRow)+vec2(t.x-i,t.y))*k,dx*k,dy*k).r;' +
  'return m*(1.-smoothstep(.22,.42,max(length(dx),length(dy))));}\n';
var INK = 'vec3 ink(float red){return red>.5?vec3(.95,.90,.88):vec3(.030,.042,.066);}\n';
var VS_T =
  HD +
  'layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aK;layout(location=3) in vec4 aI;uniform mat4 uVP;uniform float uAct;out vec3 vN,vL,vW;out float vK;flat out float vS,vI;void main(){float yaw=(fract(sin(aI.w*91.7)*437.5)-.5)*.05;float c=cos(yaw),s=sin(yaw);mat2 R=mat2(c,s,-s,c);vec3 p=aP;p.xz=R*p.xz;vN=aN;vN.xz=R*aN.xz;vL=aP;vW=p+vec3(aI.x,0.,aI.y);vK=aK.x;vS=aI.z;vI=aI.w;gl_Position=uVP*vec4(vW,1.);}';
var FS_T =
  HD +
  LIB +
  'uniform float uHov,uAct,uDim;' +
  CLOTH +
  NUMBER +
  INK +
  'in vec3 vN,vL,vW;in float vK;flat in float vS,vI;out vec4 o;void main(){vec3 N=normalize(vN),V=normalize(uCam-vW);if(dot(N,V)<0.)N=-N;float D=length(uCam-vW),near=1.-smoothstep(90.,260.,D);float s=shadow(vW,N,.10);' +
  'vec3 st=vS>1.5?vec3(1.,.30,.34):vec3(1.,.62,.16);float on=step(.5,vS);float br=vS>1.5?.72+.28*sin(uT*1.5+vI):1.;vec3 c,e=vec3(0.);' +
  'if(vK<1.5){vec3 a=cloth(vL,N,vI,vK);a=mix(a,vS>1.5?vec3(.62,.17,.17):vec3(.66,.44,.17),on*(vS>1.5?.86:.42)*step(.5,vK));if(vS>1.5)e+=vec3(.10,.012,.014)*br*step(.5,vK);float w=max(fwidth(vL.x)+fwidth(vL.z),.001);if(vK>.5)a*=1.-seams(vL,vec2(2.12,3.4),.025+w)*.20*near;a=mix(a,ink(step(1.5,vS)*step(.5,vK)),number(vL,N,vK,101.+mod(vI,48.))*.92);float ao=mix(.45,1.,smoothstep(0.,1.1,vL.y));c=light(a,N,s,ao);float f=pow(1.-abs(dot(N,V)),3.);c+=vec3(.10,.15,.22)*f*.6;}' +
  'else if(vK<2.5){float g=1.-smoothstep(.0,1.5,length(vec2(vL.x*1.5,vL.y-.35)));c=vec3(.02);e=(vS>1.5?vec3(.5,.06,.07):vS>.5?vec3(.55,.30,.09):vec3(1.7,.98,.40))*(.30+1.*g);}' +
  'else if(vK<3.5){c=light(vec3(.38,.39,.40),N,s,.9);}else{c=vec3(.05);e=vS>1.5?vec3(1.9,.14,.17)*br:on>.5?vec3(1.3,.55,.07):vec3(.75,.50,.26);}' +
  'float bd=exp(-pow((vW.x+vW.z*.35-mix(-330.,330.,fract(uT/16.)))*.045,2.));c+=c*bd*.55;float hv=1.-step(.5,abs(vI-uHov));c+=c*hv*.8+vec3(.01,.03,.045)*hv;c+=e;c*=uDim;o=vec4(tone(fogc(c*1.05,vW)),1.);}';
var VS_G =
  HD + 'layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;uniform mat4 uVP;out vec3 vN,vW;void main(){vN=aN;vW=aP;gl_Position=uVP*vec4(aP,1.);}';
var FS_G =
  HD +
  LIB +
  'in vec3 vN,vW;out vec4 o;uniform vec4 uBox;void main(){vec2 q=vW.xz;float D=length(uCam-vW);float k=1.-smoothstep(120.,520.,D);float n=ns(q*.35)*.5+ns(q*1.3)*.3*k+ns(q*5.)*.2*k;vec3 N=normalize(vN);float e=.35;vec2 g=vec2(ns(q*.8+vec2(e,0.))-ns(q*.8-vec2(e,0.)),ns(q*.8+vec2(0.,e))-ns(q*.8-vec2(0.,e)));float sl=1.-N.y;N=normalize(N-vec3(g.x,0.,g.y)*(.10+sl*1.4)*k);' +
  'vec3 a=mix(vec3(.060,.060,.062),vec3(.092,.087,.081),n);a=mix(a,vec3(.074,.076,.084)*(.75+.5*n),smoothstep(.06,.35,sl));float s=shadow(vW,vec3(0.,1.,0.),.12);vec3 c=light(a,N,s,1.);float r=length((q-uBox.xy)/uBox.zw);c=fogc(c*.72,vW);c=mix(c,uFog,smoothstep(.62,1.,r));float bd=exp(-pow((vW.x+vW.z*.35-mix(-330.,330.,fract(uT/16.)))*.045,2.));c+=c*bd*.35;o=vec4(tone(c),1.);}';
var VS_P =
  HD +
  'layout(location=0) in vec2 aC;layout(location=1) in vec4 aB;layout(location=2) in vec4 aM;uniform mat4 uVP;out vec3 vW;out vec2 vQ;flat out vec2 vH;flat out vec4 vM;void main(){vQ=aC*2.*(aB.zw+1.5);vH=aB.zw;vM=aM;vW=vec3(aB.x+vQ.x,aM.w,aB.y+vQ.y);gl_Position=uVP*vec4(vW,1.);}';
var FS_P =
  HD +
  LIB +
  'in vec3 vW;in vec2 vQ;flat in vec2 vH;flat in vec4 vM;uniform float uSel,uAny,uLay;out vec4 o;void main(){vec2 d=abs(vQ)-vH+1.6;float sd=length(max(d,0.))+min(max(d.x,d.y),0.)-1.6;float aw=max(fwidth(sd),.02);float in_=1.-smoothstep(-aw,aw,sd);float sel=1.-step(.5,abs(vM.x-uSel));float D=length(uCam-vW);' +
  'float n=ns(vW.xz*.7)*.5+ns(vW.xz*3.)*.5;vec3 a=mix(vec3(.110,.102,.088),vec3(.140,.126,.104),n);float lane=1.-smoothstep(.75,1.15,abs(vQ.x));a*=1.-.16*max(lane,1.-smoothstep(.8,1.2,abs(vQ.y)));float s=shadow(vW,vec3(0.,1.,0.),.10);vec3 c=light(a,vec3(0.,1.,0.),s,.95)*.80;if(vM.z>.5&&vM.z<1.5){vec3 r=vec3(.052,.054,.058)*(.85+.3*n);float z=abs(vQ.y),x=vW.x;float W=max(fwidth(vQ.y),.02);float edge=1.-smoothstep(.07,.10+W,min(abs(z-12.4),abs(z-21.6)));float dash=(1.-smoothstep(.07,.10+W,abs(z-17.)))*step(.5,fract(x/6.));float zeb=step(.5,fract(vQ.y/1.1))*step(abs(abs(vQ.x)-0.),0.)+step(.5,fract(vQ.y/1.2))*step(abs(abs(vQ.x)-8.5),1.8);r=mix(r,vec3(.42),clamp(edge*step(8.,abs(vQ.x))+dash*step(12.,abs(vQ.x))+zeb*step(12.,z),0.,1.)*.75);c=light(r,vec3(0.,1.,0.),s,.95)*.95;}else if(vM.z>5.5){vec3 r=vec3(.056,.058,.062)*(.85+.3*n);bool al=vH.x>vH.y;float t=al?vQ.y:vQ.x,l=al?vQ.x:vQ.y,W=max(fwidth(t),.02);float ds=(1.-smoothstep(.06,.09+W,abs(t)))*step(.5,fract(l/5.));r=mix(r,vec3(.40),ds*.6);c=light(r,vec3(0.,1.,0.),s,.95)*.95;}else if(vM.z>3.5&&vM.z<4.5){bool al=vH.x>vH.y;float t=al?vQ.y:vQ.x,l=al?vQ.x:vQ.y;float h=al?vH.y:vH.x,W=max(fwidth(t),.02);float hz=fract((l+t)/3.2),hw=fwidth((l+t)/3.2);float ht=(1.-smoothstep(.05,.05+hw*1.5,abs(hz-.5)))*(1.-smoothstep(.15,.5,hw))*step(abs(t),h-.55);float ed=1.-smoothstep(.10,.13+W,abs(abs(t)-h+.35));vec3 r=vec3(.060,.060,.062)*(.85+.3*n);float mk=uLay>3.5&&uLay<4.5?1.:0.;r=mix(r,vec3(.36,.24,.86),clamp(ht*.55+ed*.8,0.,1.)*mk);c=light(r,vec3(0.,1.,0.),s,.95)*.95;c+=mk*(vec3(.060,.040,.150)*(.6+.8*ht)+vec3(.20,.13,.48)*ed);}else if(vM.z>1.5){vec2 g=abs(fract(vW.xz/1.6)-.5)*1.6;float j=smoothstep(.76-aw,.785,max(g.x,g.y))*(1.-smoothstep(60.,200.,D));vec3 r=(vM.z>4.5?vec3(.128,.134,.140):vM.z>2.5?vec3(.165,.160,.152):vec3(.150,.140,.122))*(.88+.24*n)*(1.-.25*j);c=light(r,vec3(0.,1.,0.),s,.95)*.80;}float ln=1.-smoothstep(aw*.4,aw*1.5+.05,abs(sd+.25));vec2 cr=vH-abs(vQ);float co=step(max(cr.x,cr.y),6.);vec3 ac=vec3(.12,.50,.86);c+=ac*ln*(sel*(.10+.75*co));c+=c*sel*.25;c*=1.-uAny*(1.-sel)*.34;if(uLay>.5&&!(uLay>3.5&&uLay<4.5&&vM.z>3.5&&vM.z<4.5))c*=.55;o=vec4(tone(fogc(c,vW)),in_);}';
var VS_F =
  HD +
  'layout(location=0) in vec2 aC;layout(location=1) in vec4 aA;layout(location=2) in vec4 aB;uniform mat4 uVP;uniform vec3 uCam;out vec2 vU;flat out vec4 vB;void main(){vU=aC*2.;vB=aB;vec3 p=aA.xyz;if(aB.x<1.5||aB.x>2.5){p+=vec3(aC.x,0.,aC.y)*2.*aA.w;}else{vec2 d=normalize(uCam.xz-p.xz);p+=vec3(d.y,0.,-d.x)*aC.x*2.*aA.w+vec3(0.,(aC.y+.5)*aB.z,0.);}gl_Position=uVP*vec4(p,1.);}';
var FS_F =
  HD +
  'in vec2 vU;flat in vec4 vB;uniform float uT;out vec4 o;void main(){vec3 c=vB.w>.5?vec3(1.,.36,.40):vec3(.30,.74,1.);float a;float br=.70+.30*sin(uT*1.5+vB.y);if(vB.x<1.5){float r=length(vU);a=pow(max(1.-r,0.),2.2)*.62*br;}else if(vB.x<2.5){float h=vU.y*.5+.5;a=(exp(-vU.x*vU.x*60.)*.75+exp(-vU.x*vU.x*7.)*.16)*pow(1.-h,1.5)*smoothstep(0.,.04,h)*br;}else{vec2 q=abs(vU);float m=max(q.x*1.35,q.y),l=min(q.x*1.35,q.y);float w=fwidth(m)*1.2+.012;a=(1.-smoothstep(w*.5,w*1.5,abs(m-.9)))*step(.55,l)*.95*step(m,1.);}o=vec4(c*a,a);}';
var VS_D =
  HD +
  'layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aK;layout(location=3) in vec4 aI;uniform mat4 uVP;void main(){vec3 p=aP;gl_Position=uVP*vec4(p+vec3(aI.x,0.,aI.y),1.);}';
var VS_H =
  HD +
  'layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aK;uniform mat4 uVP;uniform vec4 uItem;out vec3 vN,vL,vW;out float vK;flat out int vC;void main(){vN=aN;vL=aP;vW=aP+vec3(uItem.x,0.,uItem.y);vK=aK.x;vC=int(aK.y+.5*sign(aK.y));gl_Position=uVP*vec4(vW,1.);}';
var FS_H =
  HD +
  LIB +
  CLOTH +
  NUMBER +
  INK +
  'uniform float uNum;uniform vec4 uItem;uniform float uOpen,uIns,uSelC;uniform float uC[8];in vec3 vN,vL,vW;in float vK;flat in int vC;out vec4 o;' +
  'void main(){bool shell=vC==0&&(vK<1.5||(vK>2.5&&vK<4.5)||vK>14.5);if(shell&&uOpen>0.&&vL.y>mix(6.2,.62,uOpen))discard;' +
  'vec3 N=normalize(vN),V=normalize(uCam-vW);bool back=dot(N,V)<0.;if(back)N=-N;float s=shadow(vW,N,.05);float S=uItem.z;float br=S>1.5?.72+.28*sin(uT*1.5):1.;vec3 c,e=vec3(0.),a=vec3(.2);float ao=1.;' +
  'bool ins=abs(vL.x)<3.38&&abs(vL.z)<5.98&&vK>1.5;float warm=S>1.5?.62:S>.5?.82:1.;' +
  'if(vK<1.5){a=cloth(vL,N,uItem.w,vK);float w=fwidth(vL.x)+fwidth(vL.z);if(vK>.5){if(vL.y>2.56)a*=1.-.17*seams(vL,vec2(3.76,6.36),.014+w);}else{float t=abs(N.x)>.5?vL.z:vL.x;if(back){float f=sin(t*30.);a=vec3(.60,.555,.49)*(.93+.07*f);N=normalize(N+(abs(N.x)>.5?vec3(0.,0.,1.):vec3(1.,0.,0.))*cos(t*30.)*.16);}else{float g=abs(fract(t/1.5+.5)-.5)*1.5;a*=1.-.16*(1.-smoothstep(.01,.02+w,g));}ao=mix(.6,1.,smoothstep(0.,1.3,vL.y))*mix(1.,.72,smoothstep(1.9,2.5,vL.y));}if(back)s=0.;if(vK>.5&&!back)a=mix(a,S>1.5?vec3(.62,.17,.17):vec3(.66,.44,.17),S>1.5?.55:S>.5?.18:0.);if(!back)a=mix(a,ink(step(1.5,S)*step(.5,vK)),number(vL/vec3(1.77,1.76,1.875),N,vK,uNum)*.92);}' +
  'else if(vK<3.5){a=vec3(.44,.45,.46);}else if(vK<4.5){a=vec3(.05);e=S>1.5?vec3(1.5,.10,.13)*br:S>.5?vec3(1.5,.46,.03):vec3(1.25,.86,.46);}else if(vK<5.5){a=vec3(.050,.054,.060);}else if(vK<6.2){a=vec3(.62,.61,.585);}else if(vK<6.5){a=vec3(.115,.165,.150)*(.94+.06*sin(vL.z*60.));}else if(vK<6.9){a=vec3(.70,.69,.67);}else if(vK<7.5){a=vec3(.3);e=vec3(2.5,1.95,1.25)*warm;}' +
  'else if(vK<10.5){vec2 q=abs(vL.xz);float n=ns(vL.xz*22.);float aisle=1.-step(1.12,q.x);a=mix(vec3(.235,.200,.160),vec3(.085,.130,.120),aisle);vec2 g=vec2(fract(vL.x*2.5+.5)-.5,fract(vL.z*2.5)-.5);float dm=abs(abs(g.x)+abs(g.y)-.33);a=mix(a,vec3(.36,.30,.20),(1.-smoothstep(.02,.05,dm))*aisle*.55);a=mix(a,vec3(.40,.32,.20),1.-smoothstep(.015,.03,abs(q.x-1.05)));a*=.9+.2*n;}' +
  'else if(vK<11.5){a=vec3(.50,.50,.49);}else if(vK<12.5){a=vec3(.64,.645,.65);}else if(vK<13.5){a=vec3(.1);e=vec3(.10,.95,.52);}else if(vK<14.5){a=vec3(.5,.06,.05);}else if(vK<15.5){a=vec3(.60,.56,.49);}else if(vK<16.5){a=vec3(.27,.205,.145)*(.88+.18*ns(vec2(vL.z*2.,vL.y*26.+vL.x*14.)));}else{a=vec3(.24,.40,.50);}' +
  'c=light(a,N,s*(ins&&uOpen<.5?.25:1.),ao);if(ins||(back&&vK<1.5)||(vK>14.5&&vK<15.5)){vec3 l=vec3(0.,3.,sign(vL.z)*3.18)-vL;float d=length(l);vec3 lc=vec3(1.36,1.08,.76)*warm*mix(1.,.55,uOpen);c+=a*lc*(.45+.55*max(dot(N,l/d),0.))/(1.+d*d*.11);float cove=exp(-pow((vL.y-2.42)*1.25,2.))*smoothstep(1.6,3.3,abs(vL.x));c+=a*lc*cove*.7;if(back)c+=a*lc*.22;}' +
  'if(vK<1.5&&!back&&uOpen<.5)c+=a*vec3(.55,.38,.20)*.16*warm*(vK>.5?1.:1.4);' +
  'if(vC>0&&vC<8){float q=uC[vC];float sel=1.-step(.5,abs(float(vC)-uSelC));if(q>2.5&&vK<7.)c=mix(c,c*vec3(1.3,.45,.45),.7)+vec3(1.,.12,.15)*(.02+.03*br);if(q>2.5&&vK>11.&&vK<13.)c=mix(c,c*vec3(1.25,.42,.42),.75)+vec3(1.,.12,.15)*(.02+.03*br);c+=vec3(.04,.12,.18)*sel;}' +
  'float f=pow(1.-abs(dot(N,V)),4.);c+=vec3(.08,.12,.17)*f*.5;c+=e;o=vec4(tone(c*.96),1.);}';
var FS_HG =
  HD +
  LIB +
  'in vec3 vN,vW;out vec4 o;uniform vec4 uItems[3];uniform vec4 uG;uniform int uN;uniform float uOpen;void main(){vec2 q=vW.xz;float n=ns(q*.6)*.5+ns(q*2.7)*.3+ns(q*11.)*.2;float e=.12;vec2 g=vec2(ns(q*2.7+vec2(e,0.))-ns(q*2.7-vec2(e,0.)),ns(q*2.7+vec2(0.,e))-ns(q*2.7-vec2(0.,e)));vec3 N=normalize(vec3(-g.x*.35,1.,-g.y*.35));vec3 a=mix(vec3(.080,.074,.066),vec3(.122,.110,.093),n);float s=shadow(vW,vec3(0.,1.,0.),.05);vec3 c=light(a,N,s,1.)*.82;float r=1e3;for(int i=0;i<uN;i++){vec2 p=q-uItems[i].xy;float S=uItems[i].z;r=min(r,length(p*vec2(1.,.82)));vec2 b=max(abs(p)-uG.xy,0.);float ao=exp(-dot(b,b)*1.2);c*=1.-.45*ao;vec2 dp=p-vec2(0.,uG.y-.05);float dg=exp(-dot(dp*vec2(.62,.34),dp*vec2(.62,.34)))*step(0.,dp.y+.4);c+=a*vec3(2.2,1.35,.62)*dg*(S>1.5?.12:S>.5?.5:1.);if(S>1.5)c+=vec3(1.,.22,.26)*.055*exp(-length(b)*.35)*(.72+.28*sin(uT*1.5));}float F=smoothstep(uG.z,uG.w,r);c=mix(c,uFog,F);o=vec4(tone(c),1.);}';

var VS_X =
  HD +
  'layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec3 aC;layout(location=3) in vec2 aK;layout(location=4) in vec4 aI;uniform mat4 uVP;out vec3 vN,vL,vW,vC;flat out ivec2 vK;void main(){vec2 r=aI.zw;vL=aP;vC=aC;vK=ivec2(aK+.5);vN=vec3(aN.x*r.x+aN.z*r.y,aN.y,-aN.x*r.y+aN.z*r.x);vW=vec3(aP.x*r.x+aP.z*r.y+aI.x,aP.y,-aP.x*r.y+aP.z*r.x+aI.y);gl_Position=uVP*vec4(vW,1.);}';
var FS_XD =
  HD +
  'uniform float uOpen,uCut;in vec3 vN,vL,vW,vC;flat in ivec2 vK;void main(){if(vK.y<2&&vL.y>mix(14.,.95,uOpen))discard;if(vK.y==2&&uOpen>.5&&vL.y>uCut)discard;}';
var FS_X =
  HD +
  LIB +
  'uniform sampler2D uAtl,uAo;uniform vec2 uSize;uniform float uOpen,uCut,uMap,uCool,uDim;uniform vec3 uTint;uniform vec4 uL[8];uniform int uLn;in vec3 vN,vL,vW,vC;flat in ivec2 vK;out vec4 o;' +
  'void main(){int p=vK.x,l=vK.y;if(l<2&&vL.y>mix(14.,.95,uOpen))discard;if(l==2&&uOpen>.5&&vL.y>uCut)discard;' +
  'vec3 N=normalize(vN),V=normalize(uCam-vW);bool back=dot(N,V)<0.;if(back)N=-N;bool sheet=p==1||p==2;bool ins=l==2||(sheet&&back);vec3 a=vC,e=vec3(0.);float ao=1.,gl=0.;float D=length(uCam-vW);float w=fwidth(vL.x)+fwidth(vL.z)+.001;float nr=1.-smoothstep(.05,.4,w);' +
  'if(p==1){float t=abs(vN.x)>.5&&uMap<.5?vL.z:vL.x+vL.z;if(back){float f=sin(t*26.);a*=.86+.08*f*nr;}else{float g=abs(fract(t/2.+.5)-.5)*2.;a*=1.-.14*(1.-smoothstep(.01,.03+w,g));}ao=mix(.62,1.,smoothstep(0.,1.4,vL.y));}' +
  'else if(p==2){vec2 g=abs(fract(vL.xz/vec2(2.5,2.5)+.5)-.5)*2.5;float sm=1.-smoothstep(.012,.03+w,min(g.x,g.y));a*=1.-.16*sm*nr;a*=.965+.05*ns(vL.xz*1.7);}' +
  'else if(p==3){vec2 q=vec2(vL.x/.62,vL.z/1.25);vec2 c=fract(q)-.5;float n=ns(vL.xz*24.);vec2 h=vec2(c.x*.62,c.y*1.25);float arch=max(abs(h.x)-.2,abs(h.y+.05)-.44);float tip=length(vec2(h.x,max(0.,-h.y-.22))*vec2(1.,.75))-.2;float d=h.y<-.22?tip:arch;float ln=1.-smoothstep(.008,.018+w,abs(d));float bar=1.-smoothstep(.02,.035+w,.625-abs(h.y));a=mix(a,vec3(.42,.33,.16),(ln*.75+bar*.9)*nr);a*=mix(1.,.72,step(d,0.)*nr);a*=.8+.4*n;}' +
  'else if(p==4){a*=.80+.26*ns(vec2(vL.x*2.+vL.z*17.,vL.y*13.+vL.z*2.))+.08*ns(vL.xz*40.);}' +
  'else if(p==5){e=a;a=vec3(.05);}' +
  'else if(p==6){vec2 g=abs(fract(vL.xz/.9)-.5)*.9;a*=.92+.1*ns(vL.xz*3.);a*=1.-.22*smoothstep(.43-w*.5,.445,max(g.x,g.y))*nr;gl=.25;}' +
  'else if(p==7){gl=.5;}' +
  'else if(p==8||p==9){vec3 x=pow(texture(uAtl,vC.xy).rgb,vec3(2.2));a=x*.8;if(p==9){e=x*1.05;a=x*.25;}}' +
  'else if(p==10){float n=ns(vL.xz*30.)*.6+ns(vL.xz*9.)*.4;vec2 g=abs(fract(vL.xz*.8)-.5);float d=abs(g.x+g.y-.34);a=a*(.72+.5*n);a=mix(a,a*1.8+.03,(1.-smoothstep(.01,.03+w,d))*.5*nr);}' +
  'else if(p==11){vec3 q=vL*vec3(14.,1.,14.);float f=.5+.5*cos(q.x*6.2832/1.)*cos(q.z*6.2832);a=mix(vec3(.30,.50,.62),vec3(.72,.82,.88),mix(.5,f,nr));float cap=step(.4,N.y);a=mix(a,mix(vec3(.55,.70,.78),vec3(.05,.22,.55),smoothstep(.62,.85,f)*nr),cap);gl=.35;}' +
  'if(uMap<.5&&l==2){vec2 q=texture(uAo,vL.xz/uSize+.5).rg;if(vL.y<.12&&N.y>.5)ao=(1.-.62*q.r)*(1.-.5*q.g);else{ao=mix(.62,1.,smoothstep(.05,1.,vL.y));if(vN.y<-.5)ao*=.45;}vec2 b=uSize*.5-1.-abs(vL.xz);ao*=.72+.28*smoothstep(0.,1.1,min(b.x,b.y));}else if(uMap<.5&&ins&&p==1)ao*=.80+.20*smoothstep(0.,1.6,vL.y);' +
  'float s=shadow(vW,N,.05);if(back&&sheet)s=0.;vec3 c=light(a,N,s*(ins&&uOpen<.5?.55:1.),ao);' +
  'if(sheet&&!back){float f=pow(1.-abs(dot(N,V)),3.);c+=vec3(.10,.15,.22)*f*.5;c+=a*vec3(.60,.42,.22)*(p==2?.13:.20)*(1.-uOpen);}' +
  'vec3 wc=mix(vec3(1.36,1.08,.76),vec3(1.12,1.10,1.04),uCool);if(ins){if(uMap>.5)c+=a*wc*.75;else{vec3 q=vec3(0.);for(int i=0;i<uLn;i++){vec3 d=uL[i].xyz-vL;float k=length(d);q+=wc*(.16+.84*max(dot(N,d/k),0.))/(1.+k*k*.085);}q=q/(1.+q*.35);c=c*mix(.55,1.,uOpen)+a*q*mix(.80,.55,uOpen)*ao;c+=a*wc*(.09+.05*N.y)*ao;if(sheet)c+=a*wc*.14;}}' +
  'if(gl>0.){vec3 h=normalize(V+vec3(-.3,.8,.35));c+=vec3(.9,.95,1.)*pow(max(dot(N,h),0.),46.)*gl*.5+a*pow(1.-abs(dot(N,V)),3.)*gl;}' +
  'c+=e*(uMap>.5?.8:1.);if(uMap>.5){c*=uDim;float tl=dot(uTint,vec3(1.));if(tl>0.)c=mix(c,uTint*(.03+1.5*dot(c,vec3(.3,.6,.1))),.72);c=fogc(c*1.05,vW);}o=vec4(tone(c*.97),1.);}';
/* ---------- gl helpers ---------- */
function ctx(cv) {
  var gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('webgl2');
  var sh = function (t, s) {
    var x = gl.createShader(t);
    gl.shaderSource(x, s);
    gl.compileShader(x);
    if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x));
    return x;
  };
  var G = { gl: gl };
  G.prog = function (v, f) {
    var p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, v));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    var u = {},
      n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) {
      var a = gl.getActiveUniform(p, i).name.replace('[0]', '');
      u[a] = gl.getUniformLocation(p, a);
    }
    return { p: p, u: u };
  };
  G.buf = function (d) {
    var b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    return b;
  };
  G.at = function (l, n, st, off, div) {
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, n, gl.FLOAT, false, st, off);
    if (div) gl.vertexAttribDivisor(l, 1);
  };
  G.vao = function (fn) {
    var v = gl.createVertexArray();
    gl.bindVertexArray(v);
    fn();
    gl.bindVertexArray(null);
    return v;
  };
  G.shadow = function (n) {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n);
    [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE],
      [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL],
    ].forEach(function (q) {
      gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]);
    });
    var f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { t: t, f: f, n: n };
  };
  return G;
}
var LD = [-0.7, 0.46, 0.546],
  FOG = BG.map(function (v) {
    return Math.pow(v, 2.2) * 0.9;
  });
/* tone() bends very dark values, so find the linear colour that comes back as the page ground */
(function () {
  var f = function (c) {
    return Math.pow(Math.max(0, (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14)), 0.4545);
  };
  FOG = BG.map(function (t) {
    var a = 0,
      b = 1;
    for (var i = 0; i < 40; i++) {
      var m = (a + b) / 2;
      if (f(m) < t) a = m;
      else b = m;
    }
    return a;
  });
})();
/* The digits 0-9 as a texture: Latin in the first row, Arabic in the second. */
function digits(G, again) {
  var gl = G.gl,
    W = 96,
    H = 160,
    c = document.createElement('canvas'),
    x = c.getContext('2d'),
    fonts = ['700 150px Inter, system-ui, sans-serif', "700 150px 'IBM Plex Sans Arabic', Inter, system-ui, sans-serif"];
  c.width = W * 10;
  c.height = H * 2;
  G.digits = gl.createTexture();
  G.row = 0;
  var draw = function () {
    if (gl.isContextLost()) return;
    x.fillStyle = '#000';
    x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#fff';
    x.textAlign = 'center';
    x.textBaseline = 'alphabetic';
    for (var r = 0; r < 2; r++) {
      x.font = fonts[r];
      for (var i = 0; i < 10; i++) x.fillText(String.fromCharCode((r ? 0x660 : 48) + i), W * (i + 0.5), H * (r + 0.84), W - 8);
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, G.digits);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 5);
    var e = gl.getExtension('EXT_texture_filter_anisotropic');
    if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl.activeTexture(gl.TEXTURE0);
  };
  draw();
  /* once more when the web fonts are in */
  Promise.all([document.fonts.load(fonts[0], '0'), document.fonts.load(fonts[1], '\u0660')]).then(
    function () {
      draw();
      again();
    },
    function () {},
  );
}
function common(G, P, S, LP, cam, t) {
  var gl = G.gl,
    u = P.u;
  gl.useProgram(P.p);
  if (u.uCam) gl.uniform3fv(u.uCam, cam);
  if (u.uT) gl.uniform1f(u.uT, t);
  if (u.uLP) gl.uniformMatrix4fv(u.uLP, false, LP);
  if (u.uFog) gl.uniform3fv(u.uFog, FOG);
  if (u.uSh) {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, S.t);
    gl.uniform1i(u.uSh, 0);
  }
  if (u.uDig) {
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, G.digits);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(u.uDig, 1);
    gl.uniform1f(u.uRow, G.row);
  }
  return u;
}
/* shared run loop: draws only while on screen, holds still under Reduce Motion */
function loop(self, cv, draw) {
  var mq = window.matchMedia('(prefers-reduced-motion: reduce)'),
    vis = true,
    io = null;
  self.rm = mq.matches;
  var ch = function () {
    self.rm = mq.matches;
    self.kick();
  };
  if (mq.addEventListener) mq.addEventListener('change', ch);
  self.t = 0;
  self.last = 0;
  self.alive = true;
  self.raf = 0;
  var fr = function (now) {
    self.raf = 0;
    if (!self.alive) return;
    var dt = Math.min(0.05, Math.max(0, (now - (self.last || now)) / 1000));
    self.last = now;
    if (!self.rm) self.t += dt;
    self.step(dt);
    draw();
    if (!self.pause && vis && (!self.rm || self.moving)) self.raf = requestAnimationFrame(fr);
  };
  self.kick = function () {
    if (!self.raf && self.alive) {
      self.last = 0;
      self.raf = requestAnimationFrame(fr);
    }
  };
  if (window.IntersectionObserver) {
    io = new IntersectionObserver(function (e) {
      vis = e[e.length - 1].isIntersecting;
      if (vis) self.kick();
    });
    io.observe(cv);
  }
  var ls = [];
  self.on = function (el, ev, fn, o) {
    el.addEventListener(ev, fn, o);
    ls.push([el, ev, fn, o]);
  };
  self.destroy = function () {
    self.alive = false;
    cancelAnimationFrame(self.raf);
    if (io) io.disconnect();
    if (mq.removeEventListener) mq.removeEventListener('change', ch);
    ls.forEach(function (l) {
      l[0].removeEventListener(l[1], l[2], l[3]);
    });
    setTimeout(function () {
      if (!cv.isConnected) {
        var x = self.gl.getExtension('WEBGL_lose_context');
        if (x) x.loseContext();
      }
    }, 0);
  };
  self.on(cv, 'webglcontextlost', function (e) {
    e.preventDefault();
  });
  self.on(cv, 'webglcontextrestored', function () {
    if (self.opt.onRestore) self.opt.onRestore();
  });
  self.kick();
}
function size(cv) {
  var d = Math.min(1.5, window.devicePixelRatio || 1),
    w = Math.max(2, Math.round(cv.clientWidth * d)),
    h = Math.max(2, Math.round(cv.clientHeight * d));
  if (cv.width !== w || cv.height !== h) {
    cv.width = w;
    cv.height = h;
  }
  return [w, h];
}

/* one buffer of a shared tent or a piece of street furniture, drawn at every place in `at` (x, z, cos, sin) */
function part(G, mesh, at) {
  var gl = G.gl;
  return {
    n: mesh.length / 11,
    m: at.length / 4,
    v: G.vao(function () {
      G.buf(mesh);
      G.at(0, 3, 44, 0);
      G.at(1, 3, 44, 12);
      G.at(2, 3, 44, 24);
      G.at(3, 2, 44, 36);
      G.buf(new Float32Array(at));
      G.at(4, 4, 16, 0, 1);
    }),
  };
}
/* where furniture stands: r right at the floor, g a wide soft shade, for contact shadows on the floor */
function shade(G, mesh, W, L) {
  var gl = G.gl,
    n = 512,
    mk = function () {
      var c = document.createElement('canvas');
      c.width = c.height = n;
      return c;
    };
  var soft = function (lo, hi, rad) {
    var a = mk(),
      x = a.getContext('2d'),
      b = mk(),
      y = b.getContext('2d'),
      i,
      k;
    x.fillStyle = x.strokeStyle = '#fff';
    x.lineWidth = 1.5;
    /* In small batches: one path with every triangle takes the browser many seconds to fill. */
    var some = 0;
    var flush = function () {
      x.fill();
      x.stroke();
      x.beginPath();
      some = 0;
    };
    x.beginPath();
    for (i = 0; i < mesh.length; i += 33) {
      if (mesh[i + 10] !== 2) continue;
      var h = Math.min(mesh[i + 1], mesh[i + 12], mesh[i + 23]);
      if (h < lo || h > hi) continue;
      for (k = 0; k < 3; k++) x[k ? 'lineTo' : 'moveTo']((mesh[i + k * 11] / W + 0.5) * n, (mesh[i + k * 11 + 2] / L + 0.5) * n);
      x.closePath();
      if (++some === 60) flush();
    }
    flush();
    y.fillStyle = '#000';
    y.fillRect(0, 0, n, n);
    var N = 40;
    for (i = 0; i < N; i++) {
      var q = Math.sqrt((i + 0.5) / N) * rad;
      y.globalAlpha = 1 / (i + 1);
      y.fillStyle = '#000';
      y.fillRect(0, 0, n, n);
      y.drawImage(a, ((Math.cos(i * 2.4) * q) / W) * n, ((Math.sin(i * 2.4) * q) / L) * n);
    }
    return y.getImageData(0, 0, n, n).data;
  };
  var p = soft(0.095, 0.4, 0.16),
    q = soft(0.35, 1.05, 0.55),
    d = new Uint8Array(n * n * 2),
    i;
  for (i = 0; i < n * n; i++) {
    d[i * 2] = p[i * 4];
    d[i * 2 + 1] = q[i * 4];
  }
  G.ao = gl.createTexture();
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_2D, G.ao);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, n, n, 0, gl.RG, gl.UNSIGNED_BYTE, d);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.activeTexture(gl.TEXTURE0);
}
function turned(x, z, deg) {
  var a = (deg * Math.PI) / 180;
  return [x, z, Math.cos(a), Math.sin(a)];
}
function sheet(G, u) {
  var gl = G.gl;
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D, G.atlas);
  gl.activeTexture(gl.TEXTURE0);
  gl.uniform1i(u.uAtl, 2);
}
/* ---------- the map ---------- */
function Field(cv, opt) {
  var self = this,
    G = ctx(cv),
    gl = G.gl;
  self.opt = opt;
  self.gl = gl;
  self.act = 0;
  self.tour = [];
  var pT = G.prog(VS_T, FS_T),
    pG = G.prog(VS_G, FS_G),
    pP = G.prog(VS_P, FS_P),
    pF = G.prog(VS_F, FS_F),
    pD = G.prog(VS_D, HD + 'void main(){}'),
    pDG = G.prog(VS_G, HD + 'in vec3 vN,vW;void main(){}');
  var pX = G.prog(VS_X, FS_X),
    pXD = G.prog(VS_X, FS_XD),
    pub = [];
  signs(G, function () {
    self.kick && self.kick();
  });
  SHARED_TYPES.forEach(function (ty, i) {
    var at = [];
    SHARED.forEach(function (p) {
      if (p.type === i) at = at.concat(turned(p.x, p.z, p.deg));
    });
    /* closed tents go without their furniture on the map; open tents and yards keep it */
    var open = ty.o.kind === 'yard' || ty.o.walls.every(function (w) {
      return w === 'open';
    }) || i === 0 || i === 2;
    pub.push(
      part(
        G,
        build(
          ty,
          open
            ? null
            : function (l, v, k) {
                return l !== 2 || (v[k + 4] > 0.9 && v[k + 1] < 0.25);
              },
          true,
        ),
        at,
      ),
    );
  });
  street().forEach(function (k) {
    pub.push(
      part(
        G,
        k.mesh,
        k.at.reduce(function (a, q) {
          return a.concat(turned(q[0], q[1], q[2]));
        }, []),
      ),
    );
  });
  self.pub = pub;
  var m = fieldTent(),
    nT = m.length / 8,
    inst = new Float32Array(TENT_COUNT * 4);
  for (var i = 0; i < TENT_COUNT; i++) {
    var p = tentAt(i);
    inst.set([p[0], p[1], 0, i], i * 4);
  }
  var bT = G.buf(m),
    bI = G.buf(inst),
    vT = G.vao(function () {
      gl.bindBuffer(gl.ARRAY_BUFFER, bT);
      G.at(0, 3, 32, 0);
      G.at(1, 3, 32, 12);
      G.at(2, 2, 32, 24);
      gl.bindBuffer(gl.ARRAY_BUFFER, bI);
      G.at(3, 4, 16, 0, 1);
    });
  var NX = 330,
    NZ = 340,
    X0 = -560,
    Z0 = -860,
    W = 1180,
    D = 1240,
    hs = new Float32Array((NX + 1) * (NZ + 1)),
    g = new Float32Array((NX + 1) * (NZ + 1) * 6),
    ix = new Uint32Array(NX * NZ * 6),
    k = 0,
    a,
    b;
  for (b = 0; b <= NZ; b++) for (a = 0; a <= NX; a++) hs[b * (NX + 1) + a] = H(X0 + (a * W) / NX, Z0 + (b * D) / NZ);
  for (b = 0; b <= NZ; b++)
    for (a = 0; a <= NX; a++) {
      var q = b * (NX + 1) + a,
        hx = (hs[b * (NX + 1) + Math.max(0, a - 1)] - hs[b * (NX + 1) + Math.min(NX, a + 1)]) / ((2 * W) / NX),
        hz = (hs[Math.max(0, b - 1) * (NX + 1) + a] - hs[Math.min(NZ, b + 1) * (NX + 1) + a]) / ((2 * D) / NZ),
        l = Math.hypot(hx, 1, hz);
      g.set([X0 + (a * W) / NX, hs[q], Z0 + (b * D) / NZ, hx / l, 1 / l, hz / l], q * 6);
      if (a < NX && b < NZ) {
        ix.set([q, q + NX + 1, q + 1, q + 1, q + NX + 1, q + NX + 2], k);
        k += 6;
      }
    }
  var vG = G.vao(function () {
    G.buf(g);
    G.at(0, 3, 24, 0);
    G.at(1, 3, 24, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
  });
  var quad = G.buf(new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5])),
    pads = [];
  /* a pad: centre, half size, region, camp, kind and height. Kinds: 0 camp, 1 main road, 2 court, 3 plaza, 4 fire lane,
     5 wet areas and yards, 6 service road and cross street */
  var pad = function (x, z, w, l, reg, kind, y) {
    pads.push(x, z, w, l, reg, 0, kind, y);
  };
  REGIONS.forEach(function (r, ri) {
    var v = ri % 4 > 1 ? -1 : 1,
      m = regionAt(ri);
    for (var c = 0; c < 3; c++) {
      var o = campAt(ri, c);
      pad(o[0], o[1], 25.6, 25.2, ri, 0, 0.06);
      pad(o[0], o[1] + v * 54.4, 25.8, 22.6, ri, 2, 0.06);
      pad(o[0], o[1] + v * ROWS.wet, 25.8, 5.4, ri, 5, 0.06);
      pad(o[0], o[1] + v * ROWS.yard, 25.8, 5.9, ri, 5, 0.06);
    }
    [ROWS.frontLane, ROWS.backLane].forEach(function (z) {
      pad(m[0], m[1] + v * z, 86, 2.9, -8, 4, 0.05);
    });
    [-29, 29].forEach(function (x) {
      pad(m[0] + x, m[1] + v * 13, 2.9, 64, -8, 4, 0.055);
    });
    pad(m[0], m[1] + v * ROWS.road, 88, 3.4, -9, 6, 0.04);
    pad(m[0] + 25, v * -27.4 + SECTOR_AT[ri >> 2][1], 14, 3, -9, 2, 0.05);
  });
  SECTOR_AT.forEach(function (s) {
    pad(s[0], s[1], 190, 24.5, -9, 1, 0.03);
    pad(s[0] - 88, s[1], 82, 11.4, -9, 3, 0.09);
    pad(s[0] + 88, s[1], 82, 11.4, -9, 3, 0.09);
    [-1, 1].forEach(function (v) {
      pad(s[0] - 2.6, s[1] + v * 97, 4.6, 72, -9, 6, 0.035);
      pad(s[0] + 5.6, s[1] + v * 101, 2.6, 58, -9, 3, 0.06);
      pad(s[0] + v * 202, s[1] + (v < 0 ? 0 : 14), 15, v < 0 ? 58 : 44, -9, 3, 0.05);
    });
  });
  var vP = G.vao(function () {
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    G.at(0, 2, 8, 0);
    G.buf(new Float32Array(pads));
    G.at(1, 4, 32, 0, 1);
    G.at(2, 4, 32, 16, 1);
  });
  var bF = G.buf(new Float32Array(8)),
    nF = 0;
  self.mark = function (tents) {
    var fx = [];
    for (var i = 0; i < TENT_COUNT; i++) inst[i * 4 + 2] = 0;
    tents.forEach(function (r) {
      var p = tentAt(r);
      inst[r * 4 + 2] = 2;
      fx.push(p[0], 0.14, p[1], 8.5, 1, r, 0, 1);
      fx.push(p[0], 3.2, p[1], 0.75, 2, r, 17, 1);
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, bI);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst);
    /* the last one is the frame around the tent in view */
    gl.bindBuffer(gl.ARRAY_BUFFER, bF);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(fx.concat([0, 1.1, 0, 5, 3, 0, 0, 1])), gl.DYNAMIC_DRAW);
    nF = tents.length * 2 + 1;
    self.kick();
  };
  var vF = G.vao(function () {
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    G.at(0, 2, 8, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, bF);
    G.at(1, 4, 32, 0, 1);
    G.at(2, 4, 32, 16, 1);
  });
  /* the sun does not move, so shadows are drawn once */
  var S = G.shadow(4096),
    ce = [15, 0, -202],
    LP = mul(ortho(400, 340, 10, 1300), look([ce[0] + LD[0] * 650, LD[1] * 650, ce[2] + LD[2] * 650], ce));
  gl.bindFramebuffer(gl.FRAMEBUFFER, S.f);
  gl.viewport(0, 0, S.n, S.n);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);
  gl.useProgram(pD.p);
  gl.uniformMatrix4fv(pD.u.uVP, false, LP);
  gl.bindVertexArray(vT);
  gl.drawArraysInstanced(gl.TRIANGLES, 0, nT, TENT_COUNT);
  gl.useProgram(pXD.p);
  gl.uniformMatrix4fv(pXD.u.uVP, false, LP);
  gl.uniform1f(pXD.u.uOpen, 0);
  gl.uniform1f(pXD.u.uCut, 99);
  pub.forEach(function (q) {
    gl.bindVertexArray(q.v);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, q.n, q.m);
  });
  gl.useProgram(pDG.p);
  gl.uniformMatrix4fv(pDG.u.uVP, false, LP);
  gl.bindVertexArray(vG);
  gl.drawElements(gl.TRIANGLES, ix.length, gl.UNSIGNED_INT, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  var C = null,
    goal = {},
    off = { th: 0, ph: 0, z: 1, x: 0, y: 0 };
  self.focus = { sec: 0, reg: -1 };
  self.mode = 'overview';
  self.at = 0;
  /* the layer shown on its own, 1 to 4, or 0 */
  self.layer = 0;
  self.hov = -1;
  /* ----- the drone: a loop of shots, each a path for the eye and for the point it looks at ----- */
  var BLEND = 8.5,
    shot = null,
    prev = null,
    next = 0,
    told = '',
    hold = null,
    touched = 0;
  var spline = function (P, k) {
    var n = P.length - 1,
      x = Math.max(0, Math.min(0.99999, k)) * n,
      i = Math.floor(x),
      u = x - i,
      at = function (j) {
        /* past the ends the path goes on straight */
        return j < 0
          ? P[0].map(function (v, q) {
              return 2 * v - P[1][q];
            })
          : j > n
            ? P[n].map(function (v, q) {
                return 2 * v - P[n - 1][q];
              })
            : P[j];
      },
      a = at(i - 1),
      b = at(i),
      c = at(i + 1),
      d = at(i + 2);
    return b.map(function (v, q) {
      return 0.5 * (2 * v + (c[q] - a[q]) * u + (2 * a[q] - 5 * v + 4 * c[q] - d[q]) * u * u + (3 * v - a[q] - 3 * c[q] + d[q]) * u * u * u);
    });
  };
  var orbit = function (at, r, ph, th) {
    return [at[0] + r * Math.sin(ph) * Math.sin(th), at[1] + r * Math.cos(ph), at[2] + r * Math.sin(ph) * Math.cos(th)];
  };
  /* points [x, height, z] around a centre, mirrored by sx and sz */
  var spread = function (P, x, z, sx, sz) {
    return P.map(function (q) {
      return [x + sx * q[0], q[1], z + sz * q[2]];
    });
  };
  var mix = function (a, b, k) {
    return a + (b - a) * k;
  };
  /* Low flights keep to the lanes and avenues and start and end above the roofs, so that no blend cuts through a tent. */
  var film = function (n) {
    var f = self.focus,
      s = SECTOR_AT[f.sec],
      lap = Math.floor(n / 7),
      reg = f.reg >= 0 ? f.reg : f.sec * 4 + (lap % 4),
      c = f.reg >= 0 ? regionAt(f.reg) : s,
      z = f.reg >= 0,
      flip = lap % 2 ? -1 : 1,
      along = function (dur, fov, eye, at) {
        return {
          tent: -1,
          wide: false,
          dur: dur,
          path: function (k) {
            return { e: spline(eye, k), a: spline(at, k), f: fov };
          },
        };
      },
      round = function (i, turn) {
        if (!self.tour.length) return null;
        var t = self.tour[i % self.tour.length],
          p = tentAt(t);
        return {
          tent: t,
          wide: false,
          dur: 21,
          path: function (k) {
            var a = [p[0], 1.5, p[1]],
              w = Math.cos(k * 6.2832) * 0.5 + 0.5;
            return { e: orbit(a, mix(21, 52, w * w), mix(1.2, 0.86, w), 0.5 + (k - 0.5) * turn), a: a, f: 0.56 };
          },
        };
      };
    var v, ahead;
    switch (n % 7) {
      case 0 /* wide arc over the whole sector */:
        return {
          tent: -1,
          wide: true,
          dur: 21,
          path: function (k) {
            var a = [c[0] + 2, 0, c[1] - (z ? -16 : 40)];
            return { e: orbit(a, z ? mix(390, 290, k) : mix(740, 540, k), mix(1.02, 0.92, k), 0.3 + flip * mix(-0.55, 0.65, k)), a: a, f: 0.52 };
          },
        };
      case 1 /* dive to the avenue and glide along a row of tents */:
        v = s[1];
        return along(
          27,
          0.78,
          spread(
            [
              [-160, 40, 30],
              [-115, 13, -6],
              [-75, 3.6, -16],
              [-27, 2.5, -16.5],
              [20, 2.5, -16.5],
              [67, 4, -16],
              [110, 22, -6],
              [130, 40, 10],
            ],
            c[0],
            v,
            flip,
            1,
          ),
          spread(
            [
              [-87, 0, -16.5],
              [-62, 2, -17],
              [-30, 2.6, -17.5],
              [17, 2.8, -18],
              [65, 3, -18],
              [112, 3, -20],
              [145, 2, -34],
              [150, 0, -60],
            ],
            c[0],
            v,
            flip,
            1,
          ),
        );
      case 2:
        return round(lap * 2, 4.4 * flip);
      case 3 /* down into one lane between two camps, and up with the next region ahead */:
        v = campAt(reg, flip > 0 ? 0 : 1);
        ahead = reg % 4 > 1 ? 1 : -1;
        return along(
          24,
          0.8,
          spread(
            [
              [0, 44, 92],
              [0, 18, 66],
              [0, 4, 44],
              [0, 2.5, 20],
              [0, 2.4, 4],
              [0, 2.6, -12],
              [0, 7, -26],
              [0, 20, -34],
              [0, 32, -38],
            ],
            v[0] + 29,
            v[1],
            1,
            ahead,
          ),
          spread(
            [
              [0, 2, 24],
              [0, 2, 18],
              [0, 2.2, 6],
              [0, 2.4, -8],
              [0, 2.6, -24],
              [0, 3, -42],
              [-4, 3, -60],
              [-10, 1, -76],
              [-14, 0, -84],
            ],
            v[0] + 29,
            v[1],
            1,
            ahead,
          ),
        );
      case 4 /* straight down, turning */:
        return {
          tent: -1,
          wide: true,
          dur: 18,
          path: function (k) {
            var a = [c[0], 0, c[1]];
            return { e: orbit(a, z ? mix(380, 250, k) : mix(680, 420, k), 0.1, flip * mix(-0.5, 0.7, k)), a: a, f: 0.52 };
          },
        };
      case 5:
        /* around one of the shared tents: a different one on every lap */
        v = SHARED.map(function (q, i) {
          return i;
        }).filter(function (i) {
          var q = SHARED[i];
          return f.reg >= 0 ? q.region === f.reg && q.camp === 1 : q.sector === f.sec && (q.region < 0 || q.camp === 1);
        });
        v = v[(lap * 5 + (f.reg >= 0 ? 0 : 5)) % v.length];
        ahead = Math.max(SHARED_TYPES[SHARED[v].type].o.W, SHARED_TYPES[SHARED[v].type].o.L);
        return {
          tent: -1,
          shared: v,
          wide: false,
          dur: 21,
          path: function (k) {
            var q = SHARED[v],
              a = [q.x, 2, q.z],
              w = Math.cos(k * 6.2832) * 0.5 + 0.5;
            return {
              e: orbit(a, mix(ahead * 1.25 + 14, ahead * 2.2 + 20, w * w), mix(1.14, 0.9, w), (q.deg * Math.PI) / 180 + 0.3 - (k - 0.5) * 3.4 * flip),
              a: a,
              f: 0.56,
            };
          },
        };
      case 6 /* low over the roofs, looking across them */:
        return along(
          20,
          0.66,
          spread(
            [
              [115, 32.0, 46],
              [77, 17.0, 34],
              [25, 13.5, 28],
              [-30, 13.5, 26],
              [-82, 17.0, 26],
              [-115, 32.0, 30],
            ],
            c[0],
            c[1],
            flip,
            1,
          ),
          spread(
            [
              [70, 0, -8],
              [37, 2, -14],
              [-10, 3, -20],
              [-62, 3, -22],
              [-105, 3, -20],
              [-125, 0, -14],
            ],
            c[0],
            c[1],
            flip,
            1,
          ),
        );
    }
  };
  var cut = function () {
    prev = shot;
    do shot = film(next++);
    while (!shot);
    shot.t = 0;
  };
  /* The view as it stands, as a shot to blend from. */
  var still = function () {
    var e = orbit([C.x, C.y, C.z], C.r, C.ph, C.th),
      p = { e: e, a: [C.x, C.y, C.z], f: C.f };
    return {
      tent: -1,
      wide: true,
      dur: 1,
      t: 0,
      path: function () {
        return p;
      },
    };
  };
  var fly = function (dt) {
    if (!shot) {
      if (C) shot = still();
      cut();
      if (!C) prev = null;
    }
    shot.t += dt;
    if (prev) prev.t += dt;
    var g = shot.path(shot.t / shot.dur),
      k = prev ? Math.min(1, shot.t / BLEND) : 1;
    if (k < 1) {
      var o = prev.path(prev.t / prev.dur),
        w = k * k * k * (k * (k * 6 - 15) + 10),
        lift = Math.pow(Math.max(0, Math.sin(w * Math.PI)), 0.55) * Math.min(20, Math.hypot(g.e[0] - o.e[0], g.e[2] - o.e[2]) * 0.15),
        m = function (v, q) {
          return mix(o.e[q], v, w);
        };
      g = {
        e: g.e.map(m),
        a: g.a.map(function (v, q) {
          return mix(o.a[q], v, w);
        }),
        f: mix(o.f, g.f, w),
      };
      g.e[1] += lift;
    }
    if (k > 0.45 && told !== next + '') {
      told = next + '';
      if (shot.tent >= 0) self.act = shot.tent;
      opt.onShot({ tent: shot.tent, wide: shot.wide, shared: shot.shared === undefined ? -1 : shot.shared });
    }
    if (shot.t > shot.dur - BLEND) cut();
    var d = [g.e[0] - g.a[0], g.e[1] - g.a[1], g.e[2] - g.a[2]],
      r = Math.hypot(d[0], d[1], d[2]),
      th = Math.atan2(d[0], d[2]);
    if (C) th += Math.round((C.th - th) / 6.28318531) * 6.28318531;
    return { x: g.a[0], y: g.a[1], z: g.a[2], th: th, ph: Math.acos(d[1] / r), r: r, f: g.f };
  };
  /* The user takes over: the drone hovers where it is, and flies on after a while. */
  var grab = function () {
    touched = performance.now();
    if (self.mode === 'drone' && !self.rm && !hold && C) {
      hold = Object.assign({}, C);
      off = { th: 0, ph: 0, z: 1, x: 0, y: 0 };
    }
  };
  var release = function () {
    hold = null;
    off = { th: 0, ph: 0, z: 1, x: 0, y: 0 };
    shot = still();
    cut();
  };
  /* ----- moving the view over the ground, along the directions of the screen ----- */
  var RANGE = [250, 480],
    way = [0, 0];
  self.panned = function () {
    var c = Math.cos(C ? C.th : 0),
      s = Math.sin(C ? C.th : 0);
    return [(off.x * c - off.y * s) / RANGE[0], (-off.x * s - off.y * c) / RANGE[1]];
  };
  var move = function (right, forward) {
    grab();
    var p = self.panned(),
      a = Math.max(-1, Math.min(1, right === null ? p[0] : right)) * RANGE[0],
      b = Math.max(-1, Math.min(1, forward === null ? p[1] : forward)) * RANGE[1],
      c = Math.cos(C.th),
      s = Math.sin(C.th);
    off.x = a * c - b * s;
    off.y = -a * s - b * c;
  };
  self.pan = function (right, forward) {
    move(right, forward);
    self.kick();
  };
  self.steer = function (right, forward) {
    way = [right, forward];
    if (right || forward) self.kick();
  };
  var target = function (dt) {
    if (self.mode === 'drone' && !self.rm && !hold) return Object.assign(fly(dt), { sx: opt.shift || 0 });
    var f = self.focus,
      c = f.reg >= 0 ? regionAt(f.reg) : SECTOR_AT[f.sec],
      s = SECTOR_AT[f.sec],
      t = self.t,
      g,
      z = f.reg >= 0;
    if (hold) g = Object.assign({}, hold);
    else if (self.mode === 'top') g = { x: c[0], y: 0, z: c[1] + 2, th: 0.0001, ph: 0.06, r: z ? 400 : 820, f: 0.5 };
    else if (self.mode === 'street')
      g = {
        x: c[0] + (z ? 0 : -REGION_DX),
        y: 3.6,
        z: c[1] + (z ? (f.reg % 4 > 1 ? -86 : 86) : 17),
        th: 1.565 + Math.sin(t * 0.05) * 0.02,
        ph: 1.52,
        r: 46,
        f: 0.8,
      };
    else if (self.mode === 'target') {
      var p = tentAt(self.act);
      g = { x: p[0], y: 1.5, z: p[1], th: 0.62 + Math.sin(t * 0.06) * 0.12, ph: 1.12, r: 46, f: 0.55 };
    } else if (self.mode === 'shared') {
      var q = SHARED[self.at],
        o = SHARED_TYPES[q.type].o,
        big = Math.max(o.W, o.L);
      g = { x: q.x, y: 2, z: q.z, th: (q.deg * Math.PI) / 180 + 0.55 + Math.sin(t * 0.06) * 0.12, ph: 1.12, r: big * 1.7 + 14, f: 0.55 };
    } else if (self.mode === 'mountain') g = { x: s[0] + 10, y: 0, z: s[1] - 18, th: -0.95 + Math.sin(t * 0.04) * 0.05, ph: 1.24, r: 460, f: 0.56 };
    else if (z && f.camp >= 0) {
      var h = campAt(f.reg, f.camp);
      g = { x: h[0], y: 0, z: h[1] - 2, th: 0.42 + Math.sin(t * 0.05) * 0.06, ph: 0.9, r: 175, f: 0.5 };
    } else
      g = z
        ? { x: c[0], y: 0, z: c[1] - 2, th: 0.42 + Math.sin(t * 0.05) * 0.06, ph: 0.94, r: 370, f: 0.5 }
        : { x: s[0] + 2, y: 0, z: s[1] - 40, th: 0.24 + Math.sin(t * 0.04) * 0.045, ph: 0.96, r: 790, f: 0.52 };
    g.sx = opt.shift || 0;
    g.th += off.th;
    g.ph = Math.max(0.05, Math.min(Math.max(1.42, g.ph), g.ph + off.ph));
    g.r *= off.z;
    g.x += off.x;
    g.z += off.y;
    return g;
  };
  self.step = function (dt, snap) {
    if (hold && !drag && !way[0] && !way[1] && performance.now() - touched > 7000) release();
    if (C && (way[0] || way[1])) {
      var p = self.panned(),
        v = Math.max(14, C.r * 0.22) * dt;
      move(p[0] + (way[0] * v) / RANGE[0], p[1] + (way[1] * v) / RANGE[1]);
    }
    goal = target(dt);
    var d = 0,
      flying = self.mode === 'drone' && !self.rm && !hold;
    if (!C || snap || flying) C = Object.assign({}, goal);
    else {
      var a = 1 - Math.exp(-dt * (performance.now() - touched < 600 ? 8 : 1.9));
      if (self.rm) a = 1;
      for (var q in goal) {
        C[q] += (goal[q] - C[q]) * a;
        d = Math.max(d, Math.abs(goal[q] - C[q]));
      }
    }
    self.moving = d > 0.01 || !!way[0] || !!way[1];
  };
  self.go = function (f, mode) {
    if (f) self.focus = f;
    if (mode) self.mode = mode;
    hold = null;
    shot = prev = null;
    next = 0;
    told = '';
    if (C) C.th -= Math.round(C.th / 6.28318531) * 6.28318531;
    off = { th: 0, ph: 0, z: 1, x: 0, y: 0 };
    self.kick();
  };
  var pk = null;
  var pick = function (e) {
    var r = cv.getBoundingClientRect();
    if (!pk || !r.width) return -1;
    var a = (((e.clientX - r.left) / r.width) * 2 - 1 - pk.sx) / pk.P[0],
      b = (1 - ((e.clientY - r.top) / r.height) * 2) / pk.P[5],
      B = pk.b,
      d = [0, 1, 2].map(function (i) {
        return B[0][i] * a + B[1][i] * b - B[2][i];
      });
    if (d[1] > -0.001) return -1;
    var t = (1.2 - pk.e[1]) / d[1],
      x = pk.e[0] + d[0] * t,
      z = pk.e[2] + d[2] * t;
    for (var i = 0; i < TENT_COUNT; i++) {
      var p = tentAt(i);
      if (Math.abs(x - p[0]) < 2.3 && Math.abs(z - p[1]) < 3.6) return i;
    }
    t = (3 - pk.e[1]) / d[1];
    x = pk.e[0] + d[0] * t;
    z = pk.e[2] + d[2] * t;
    for (i = 0; i < SHARED.length; i++) {
      var q = SHARED[i],
        o = SHARED_TYPES[q.type].o,
        w = q.deg % 180 ? [o.L, o.W] : [o.W, o.L];
      if (Math.abs(x - q.x) < w[0] / 2 && Math.abs(z - q.z) < w[1] / 2) return -2 - i;
    }
    return -1;
  };
  self.project = function (x, y, z) {
    if (!pk) return null;
    var V = pk.VP,
      w = V[3] * x + V[7] * y + V[11] * z + V[15];
    if (w < 1) return null;
    return [
      (((V[0] * x + V[4] * y + V[8] * z + V[12]) / w) * 0.5 + 0.5) * cv.clientWidth,
      (0.5 - ((V[1] * x + V[5] * y + V[9] * z + V[13]) / w) * 0.5) * cv.clientHeight,
      w,
    ];
  };
  var draw = function () {
    if (gl.isContextLost()) return;
    var s = size(cv),
      sp = Math.sin(C.ph),
      e = [C.x + C.r * sp * Math.sin(C.th), C.y + C.r * Math.cos(C.ph), C.z + C.r * sp * Math.cos(C.th)];
    e[1] = Math.max(e[1], H(e[0], e[2]) + 2.2);
    var P = persp(C.f, s[0] / s[1], 1.5, 2300),
      V = look(e, [C.x, C.y, C.z]);
    P[8] = -C.sx;
    var VP = mul(P, V);
    pk = { VP: VP, P: P, b: V.b, e: e, sx: C.sx };
    self.pk = pk;
    gl.viewport(0, 0, s[0], s[1]);
    gl.clearColor(BG[0], BG[1], BG[2], 1);
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    var t = self.t,
      u,
      r = self.focus.reg;
    u = common(G, pT, S, LP, e, t);
    gl.uniformMatrix4fv(u.uVP, false, VP);
    gl.uniform1f(u.uHov, self.hov);
    gl.uniform1f(u.uDim, self.layer ? 0.3 : 1);
    gl.bindVertexArray(vT);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, nT, TENT_COUNT);
    u = common(G, pX, S, LP, e, t);
    gl.uniformMatrix4fv(u.uVP, false, VP);
    gl.uniform1f(u.uMap, 1);
    gl.uniform1i(u.uAo, 3);
    gl.uniform1f(u.uOpen, 0);
    gl.uniform1f(u.uCut, 99);
    gl.uniform1f(u.uCool, 0.3);
    sheet(G, u);
    pub.forEach(function (q, i) {
      var on = i < SHARED_TYPES.length && self.layer > 0 && opt.layers[i] === self.layer,
        t = on ? opt.tints[self.layer - 1] : [0, 0, 0];
      gl.uniform3f(u.uTint, t[0], t[1], t[2]);
      gl.uniform1f(u.uDim, self.layer && !on ? 0.3 : 1);
      gl.bindVertexArray(q.v);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, q.n, q.m);
    });
    u = common(G, pG, S, LP, e, t);
    gl.uniformMatrix4fv(u.uVP, false, VP);
    gl.uniform4f(u.uBox, 15, -202, 560, 590);
    gl.bindVertexArray(vG);
    gl.drawElements(gl.TRIANGLES, ix.length, gl.UNSIGNED_INT, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    u = common(G, pP, S, LP, e, t);
    gl.uniformMatrix4fv(u.uVP, false, VP);
    gl.uniform1f(u.uSel, r);
    gl.uniform1f(u.uAny, r >= 0 ? 1 : 0);
    gl.uniform1f(u.uLay, self.layer);
    gl.bindVertexArray(vP);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, pads.length / 8);
    gl.blendFunc(gl.ONE, gl.ONE);
    var ap = tentAt(self.act),
      framed = nF > 0 && (self.mode === 'target' || (shot && shot.tent >= 0));
    gl.bindBuffer(gl.ARRAY_BUFFER, bF);
    if (framed) gl.bufferSubData(gl.ARRAY_BUFFER, (nF - 1) * 32, new Float32Array([ap[0], 0.2, ap[1], 5, 3, 0, 0, 1]));
    u = common(G, pF, S, LP, e, t);
    gl.uniformMatrix4fv(u.uVP, false, VP);
    gl.bindVertexArray(vF);
    if (nF) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, framed ? nF : nF - 1);
    gl.bindVertexArray(null);
    gl.depthMask(true);
    if (opt.onFrame) opt.onFrame(self);
  };
  var drag = null,
    moved = 0;
  loop(self, cv, draw);
  digits(G, self.kick);
  self.arabic = function (on) {
    G.row = on ? 1 : 0;
    self.kick();
  };
  self.on(cv, 'pointerdown', function (e) {
    drag = [e.clientX, e.clientY, e.shiftKey || e.button === 2];
    moved = 0;
    grab();
    try {
      cv.setPointerCapture(e.pointerId);
    } catch (x) {}
  });
  self.on(cv, 'pointermove', function (e) {
    if (!drag) {
      var h = pick(e);
      if (h !== self.hov) {
        self.hov = h;
        cv.style.cursor = h !== -1 ? 'pointer' : 'grab';
        if (opt.onHover) opt.onHover(h);
        self.kick();
      }
      return;
    }
    var dx = e.clientX - drag[0],
      dy = e.clientY - drag[1];
    drag[0] = e.clientX;
    drag[1] = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    grab();
    if (drag[2]) {
      var k = C.r * 0.0011,
        c = Math.cos(C.th),
        s = Math.sin(C.th);
      off.x -= (dx * c + dy * s) * k;
      off.y -= (dy * c - dx * s) * k;
    } else {
      off.th -= dx * 0.004;
      off.ph -= dy * 0.003;
    }
    self.kick();
  });
  self.on(cv, 'pointerup', function (e) {
    if (drag && moved < 5) {
      var h = pick(e);
      if (h !== -1 && opt.onPick) opt.onPick(h);
    }
    drag = null;
  });
  self.on(cv, 'pointercancel', function () {
    drag = null;
  });
  self.on(cv, 'pointerleave', function () {
    if (self.hov !== -1) {
      self.hov = -1;
      if (opt.onHover) opt.onHover(-1);
    }
  });
  self.on(cv, 'contextmenu', function (e) {
    e.preventDefault();
  });
  self.on(
    cv,
    'wheel',
    function (e) {
      e.preventDefault();
      grab();
      off.z = Math.max(0.12, Math.min(1.5, off.z * Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.0016)));
      self.kick();
    },
    { passive: false },
  );
}
/* ---------- the single tent ---------- */
var ANCH = [
  [-3.34, 2.5, 3],
  [-3.05, 2.12, -1.5],
  [3.25, 1.75, 5.45],
  [0.86, 3.05, -3.18],
  [0, 0.12, 1.2],
  [-2.24, 0.62, -0.45],
  [0, 2.4, 5.95],
  [-3.05, 1.4, 5.1],
];
function Tent(cv, opt) {
  var X = opt.shared >= 0 ? SHARED_TYPES[opt.shared] : null,
    o = X && X.o,
    self = this,
    G = ctx(cv),
    gl = G.gl;
  self.opt = opt;
  self.gl = gl;
  self.mode = opt.mode || 'exterior';
  self.comps = opt.comps || [0, 0, 0, 0, 0, 0, 0, 0];
  self.sel = -1;
  var items = opt.items || [[0, 0, 0, 3]];
  if (X)
    signs(G, function () {
      self.kick && self.kick();
    });
  var pH = X ? G.prog(VS_X, FS_X) : G.prog(VS_H, FS_H),
    pG = G.prog(VS_G, FS_HG),
    pD = G.prog(
      X ? VS_X : VS_H,
      X
        ? FS_XD
        : HD +
            'uniform float uOpen;in vec3 vN,vL,vW;in float vK;flat in int vC;void main(){bool sh=vC==0&&(vK<1.5||(vK>2.5&&vK<4.5)||vK>14.5);if(sh&&vL.y>mix(6.2,.62,uOpen))discard;}',
    );
  var m = X ? build(X) : heroTent(),
    xp = X && part(G, m, [0, 0, 1, 0]),
    big = X ? Math.max(o.W, o.L) : 0,
    n = X ? xp.n : m.length / 8,
    vH = X
      ? xp.v
      : G.vao(function () {
          G.buf(m);
          G.at(0, 3, 32, 0);
          G.at(1, 3, 32, 12);
          G.at(2, 2, 32, 24);
        }),
    R = X ? 90 : 60,
    dim = X ? [o.W + 2, o.L + 2] : null,
    vG = G.vao(function () {
      G.buf(new Float32Array([-R, 0, R, 0, 1, 0, R, 0, R, 0, 1, 0, -R, 0, -R, 0, 1, 0, R, 0, -R, 0, 1, 0]));
      G.at(0, 3, 24, 0);
      G.at(1, 3, 24, 12);
    });
  if (X) shade(G, m, dim[0], dim[1]);
  var S = G.shadow(X ? 4096 : 2048),
    w = opt.wide || 11,
    LP = X
      ? mul(ortho(big * 0.82 + 7, big * 0.7 + 6, 5, 160), look([LD[0] * 70, LD[1] * 70 + 1, LD[2] * 70], [0, 1, 0]))
      : mul(ortho(w, 9.5, 5, 80), look([LD[0] * 40, LD[1] * 40 + 1, LD[2] * 40], [0, 1, 0])),
    it = new Float32Array(12);
  items.forEach(function (q, i) {
    it.set(q, i * 4);
  });
  var reach = X ? big / 2 + 2 : 5;
  var C = null,
    open = self.mode === 'open' ? 1 : 0,
    HOME = { th: 0, ph: 0, z: 1, x: 0, y: 0, zz: 0 },
    off = Object.assign({}, HOME),
    /* where one stands inside, where one looks (yaw, pitch) and the lens */
    EYE = { x: 0, y: 1.8, z: 5.5, a: 0, b: 0.03, f: 1.12 },
    LIM = X ? { x: o.W / 2 - 0.4, z: o.L / 2 - 0.4 } : null,
    eye = Object.assign(EYE, X ? X.eye : null) && Object.assign({}, EYE),
    free = false,
    way = [0, 0],
    touched = 0,
    drag = null;
  var clamp = function (v, a, b) {
    return Math.max(a, Math.min(b, v));
  };
  /* Stay between the walls, above the beds and under the roof. */
  var inside = function () {
    if (X) {
      eye.x = clamp(eye.x, -LIM.x, LIM.x);
      eye.z = clamp(eye.z, -LIM.z, LIM.z);
      eye.y = clamp(eye.y, 0.5, Math.max(2.4, X.roofY(eye.x, eye.z) - 0.6));
      return;
    }
    eye.x = clamp(eye.x, -2.95, 2.95);
    eye.z = clamp(eye.z, -5.7, 5.6);
    eye.y = clamp(eye.y, 0.3 + 0.5 * Math.min(1, Math.max(0, Math.abs(eye.x) - 1)), 2.35 + 0.8 * (1 - Math.abs(eye.x) / 2.95));
  };
  var gaze = function () {
    var a = eye.a + (free ? 0 : Math.sin(self.t * 0.12) * 0.14);
    return [-Math.sin(a) * Math.cos(eye.b), Math.sin(eye.b), -Math.cos(a) * Math.cos(eye.b)];
  };
  var walk = function (v) {
    free = true;
    eye.x += v[0];
    eye.y += v[1];
    eye.z += v[2];
    inside();
  };
  self.steer = function (right, forward) {
    way = self.mode === 'interior' ? [right, forward] : [0, 0];
    self.kick();
  };
  self.step = function (dt, snap) {
    var t = self.t,
      g;
    if (self.mode === 'interior') {
      if (way[0] || way[1]) {
        var w = 2.2 * dt;
        walk([(way[0] * Math.cos(eye.a) - way[1] * Math.sin(eye.a)) * w, 0, (-way[0] * Math.sin(eye.a) - way[1] * Math.cos(eye.a)) * w]);
      }
      var l = gaze();
      g = { x: eye.x + l[0] * 4, y: eye.y + l[1] * 4, z: eye.z + l[2] * 4, ex: eye.x, ey: eye.y, ez: eye.z, f: eye.f };
    } else {
      var th = 0.72 + off.th + Math.sin(t * 0.1) * 0.1,
        ph = clamp((self.mode === 'open' ? 0.86 : 1.16) + off.ph, 0.04, 1.53),
        r = opt.r * off.z,
        y = (X ? Math.min(3, o.eave * 0.75) : 1.5) + off.y;
      g = {
        x: off.x,
        y: y,
        z: off.zz,
        ex: off.x + r * Math.sin(ph) * Math.sin(th),
        ey: Math.max(0.25, y + r * Math.cos(ph)),
        ez: off.zz + r * Math.sin(ph) * Math.cos(th),
        f: 0.58,
      };
    }
    var d = 0,
      a = self.rm ? 1 : 1 - Math.exp(-dt * (performance.now() - touched < 700 ? 10 : 2.6));
    if (!C || snap) {
      C = Object.assign({}, g);
      open = self.mode === 'open' ? 1 : 0;
    } else
      for (var q in g) {
        C[q] += (g[q] - C[q]) * a;
        d = Math.max(d, Math.abs(g[q] - C[q]));
      }
    var go = self.mode === 'open' ? 1 : 0;
    open += (go - open) * a;
    if (Math.abs(go - open) < 0.002) open = go;
    self.moving = d > 0.002 || open !== go || !!way[0] || !!way[1];
  };
  self.set = function (mode) {
    if (mode) {
      self.mode = mode;
      off = Object.assign({}, HOME);
      eye = Object.assign({}, EYE);
      free = false;
      way = [0, 0];
      touched = 0;
    }
    self.kick();
  };
  /* Zooming goes towards the pointer: dx and dy run from -1 to 1 across the canvas. */
  var zoom = function (k, dx, dy) {
    var h = Math.tan(C.f / 2),
      sx = (dx - (opt.shift || 0)) * h * (cv.clientWidth / cv.clientHeight),
      sy = dy * h,
      V = look([C.ex, C.ey, C.ez], [C.x, C.y, C.z]).b;
    if (self.mode === 'interior') {
      var n = Math.hypot(sx, sy, 1),
        v = [0, 1, 2].map(function (i) {
          return ((V[0][i] * sx + V[1][i] * sy - V[2][i]) / n) * k * 0.55;
        }),
        o = [eye.x, eye.y, eye.z];
      free = true;
      if (k < 0 && eye.f < EYE.f) eye.f = Math.min(EYE.f, eye.f * Math.exp(-k * 0.22));
      else {
        walk(v);
        /* up against a wall: zoom with the lens instead */
        if (k > 0 && Math.hypot(eye.x - o[0], eye.y - o[1], eye.z - o[2]) < k * 0.3) eye.f = Math.max(0.3, eye.f * Math.exp(-k * 0.22));
      }
    } else {
      var z = clamp(off.z * Math.exp(-k * 0.18), 0.09, 1.5),
        m = (off.z - z) * opt.r;
      off.z = z;
      off.x = clamp(off.x + (V[0][0] * sx + V[1][0] * sy) * m, -reach, reach);
      off.y = clamp(off.y + (V[0][1] * sx + V[1][1] * sy) * m, -1.3, 3.5);
      off.zz = clamp(off.zz + (V[0][2] * sx + V[1][2] * sy) * m, -reach - 3, reach + 3);
    }
    self.kick();
  };
  var draw = function () {
    if (gl.isContextLost()) return;
    var u,
      i,
      s = size(cv);
    gl.bindVertexArray(vH);
    gl.bindFramebuffer(gl.FRAMEBUFFER, S.f);
    gl.viewport(0, 0, S.n, S.n);
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(pD.p);
    gl.uniformMatrix4fv(pD.u.uVP, false, LP);
    gl.uniform1f(pD.u.uOpen, open);
    if (X) gl.uniform1f(pD.u.uCut, X.cut || 2.75);
    for (i = 0; i < items.length; i++) {
      if (!X) gl.uniform4fv(pD.u.uItem, items[i]);
      if (X) gl.drawArraysInstanced(gl.TRIANGLES, 0, n, 1);
      else gl.drawArrays(gl.TRIANGLES, 0, n);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    var e = [C.ex, C.ey, C.ez],
      P = persp(C.f, s[0] / s[1], 0.1, 260),
      V = look(e, [C.x, C.y, C.z]);
    P[8] = -(opt.shift || 0);
    var VP = mul(P, V);
    self.VP = VP;
    gl.viewport(0, 0, s[0], s[1]);
    gl.clearColor(BG[0], BG[1], BG[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    u = common(G, pH, S, LP, e, self.t);
    gl.uniformMatrix4fv(u.uVP, false, VP);
    gl.uniform1f(u.uOpen, open);
    if (X) {
      sheet(G, u);
      gl.uniform1f(u.uMap, 0);
      gl.uniform1i(u.uAo, 3);
      gl.uniform2fv(u.uSize, dim);
      gl.uniform1f(u.uCut, X.cut || 2.75);
      gl.uniform1f(u.uCool, X.cool || 0);
      gl.uniform1i(u.uLn, X.lights.length);
      gl.uniform4fv(
        u.uL,
        new Float32Array(
          X.lights.reduce(function (a, q) {
            return a.concat(q, 0);
          }, []),
        ),
      );
    } else {
      gl.uniform1f(u.uSelC, self.sel);
      gl.uniform1f(u.uNum, opt.num);
      gl.uniform1fv(u.uC, self.comps);
    }
    for (i = 0; i < items.length; i++) {
      if (!X) gl.uniform4fv(u.uItem, items[i]);
      if (X) gl.drawArraysInstanced(gl.TRIANGLES, 0, n, 1);
      else gl.drawArrays(gl.TRIANGLES, 0, n);
    }
    u = common(G, pG, S, LP, e, self.t);
    gl.uniformMatrix4fv(u.uVP, false, VP);
    gl.uniform4fv(u.uItems, it);
    gl.uniform1i(u.uN, items.length);
    gl.uniform4f(u.uG, X ? o.W / 2 + 0.5 : 3.75, X ? o.L / 2 + 0.5 : 6.35, X ? big * 0.75 + 5 : 6.5, X ? big * 1.5 + 14 : 17);
    gl.bindVertexArray(vG);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
    if (opt.onFrame) opt.onFrame(self);
  };
  self.anchor = function (i) {
    var a = X ? (self.mode !== 'interior' && X.parts[i][2]) || X.parts[i][1] : ANCH[i],
      V = self.VP,
      w = V[3] * a[0] + V[7] * a[1] + V[11] * a[2] + V[15];
    if (w < 0.2) return null;
    return [
      (((V[0] * a[0] + V[4] * a[1] + V[8] * a[2] + V[12]) / w) * 0.5 + 0.5) * cv.clientWidth,
      (0.5 - ((V[1] * a[0] + V[5] * a[1] + V[9] * a[2] + V[13]) / w) * 0.5) * cv.clientHeight,
    ];
  };
  loop(self, cv, draw);
  digits(G, self.kick);
  self.arabic = function (on) {
    G.row = on ? 1 : 0;
    self.kick();
  };
  self.on(cv, 'pointerdown', function (e) {
    drag = [e.clientX, e.clientY, e.shiftKey || e.button === 2];
    try {
      cv.setPointerCapture(e.pointerId);
    } catch (x) {}
  });
  self.on(cv, 'pointermove', function (e) {
    if (!drag) return;
    var dx = e.clientX - drag[0],
      dy = e.clientY - drag[1];
    drag[0] = e.clientX;
    drag[1] = e.clientY;
    touched = performance.now();
    if (drag[2]) {
      /* move the point in the middle instead of turning around it */
      var V = look([C.ex, C.ey, C.ez], [C.x, C.y, C.z]).b,
        m = self.mode === 'interior' ? 0.006 : opt.r * off.z * 0.0009,
        v = [0, 1, 2].map(function (i) {
          return (V[1][i] * dy - V[0][i] * dx) * m;
        });
      if (self.mode === 'interior') walk(v);
      else {
        off.x = clamp(off.x + v[0], -reach, reach);
        off.y = clamp(off.y + v[1], -1.3, 3.5);
        off.zz = clamp(off.zz + v[2], -reach - 3, reach + 3);
      }
    } else if (self.mode === 'interior') {
      if (!free) eye.a += Math.sin(self.t * 0.12) * 0.14;
      free = true;
      eye.a += dx * 0.0034 * (eye.f / EYE.f);
      eye.b = clamp(eye.b + dy * 0.003 * (eye.f / EYE.f), -1.45, 1.45);
    } else {
      off.th -= dx * 0.006;
      off.ph = clamp(off.ph - dy * 0.005, self.mode === 'open' ? -0.82 : -1.12, self.mode === 'open' ? 0.67 : 0.37);
    }
    self.kick();
  });
  self.on(cv, 'pointerup', function () {
    drag = null;
  });
  self.on(cv, 'pointercancel', function () {
    drag = null;
  });
  self.on(cv, 'contextmenu', function (e) {
    e.preventDefault();
  });
  self.on(
    cv,
    'wheel',
    function (e) {
      e.preventDefault();
      var b = cv.getBoundingClientRect();
      touched = performance.now();
      zoom(clamp(-e.deltaY, -60, 60) / 60, ((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
    },
    { passive: false },
  );
}

/** The index into SHARED that a hover or pick value stands for, or -1. */
export const sharedOf = (hit: number) => (hit < -1 ? -2 - hit : -1);

/* Both throw when WebGL2 is not available. */
export const TentField = Field as unknown as new (canvas: HTMLCanvasElement, opt: FieldScene['opt']) => FieldScene;
export const TentModel = Tent as unknown as new (canvas: HTMLCanvasElement, opt: TentScene['opt']) => TentScene;
