// @ts-nocheck
/** Collects triangles for WebGL. Each vertex is position, normal, material and part. */
/* ---------- mesh builder: pos3 normal3 kind comp ---------- */
export function Mesh() {
  this.v = [];
}
Mesh.prototype.tri = function (a, b, c, na, nb, nc, k, m) {
  var v = this.v;
  [
    [a, na],
    [b, nb],
    [c, nc],
  ].forEach(function (q) {
    v.push(q[0][0], q[0][1], q[0][2], q[1][0], q[1][1], q[1][2], k, m);
  });
};
Mesh.prototype.quad = function (a, b, c, d, n, k, m) {
  this.tri(a, b, c, n, n, n, k, m);
  this.tri(a, c, d, n, n, n, k, m);
};
Mesh.prototype.box = function (c, s, k, m) {
  var x0 = c[0] - s[0] / 2,
    x1 = c[0] + s[0] / 2,
    y0 = c[1] - s[1] / 2,
    y1 = c[1] + s[1] / 2,
    z0 = c[2] - s[2] / 2,
    z1 = c[2] + s[2] / 2;
  this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], k, m);
  this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], k, m);
  this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], k, m);
  this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], k, m);
  this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], k, m);
};
Mesh.prototype.grid = function (f, nu, nv, flip, k, m) {
  var self = this,
    e = 0.004,
    P = [],
    N = [];
  for (var j = 0; j <= nv; j++)
    for (var i = 0; i <= nu; i++) {
      var u = i / nu,
        w = j / nv,
        p = f(u, w),
        a = f(Math.min(1, u + e), w),
        a0 = f(Math.max(0, u - e), w),
        b = f(u, Math.min(1, w + e)),
        b0 = f(u, Math.max(0, w - e));
      var t = [a[0] - a0[0], a[1] - a0[1], a[2] - a0[2]],
        s = [b[0] - b0[0], b[1] - b0[1], b[2] - b0[2]],
        n = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]],
        l = (Math.hypot(n[0], n[1], n[2]) || 1) * (flip ? -1 : 1);
      P.push(p);
      N.push([n[0] / l, n[1] / l, n[2] / l]);
    }
  for (j = 0; j < nv; j++)
    for (i = 0; i < nu; i++) {
      var q = j * (nu + 1) + i,
        r = q + 1,
        y = q + nu + 1,
        z = y + 1;
      self.tri(P[q], P[r], P[z], N[q], N[r], N[z], k, m);
      self.tri(P[q], P[z], P[y], N[q], N[z], N[y], k, m);
    }
};
Mesh.prototype.tube = function (a, b, r, n, k, m) {
  var d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    l = Math.hypot(d[0], d[1], d[2]);
  d = d.map(function (x) {
    return x / l;
  });
  var h = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0],
    x = [d[1] * h[2] - d[2] * h[1], d[2] * h[0] - d[0] * h[2], d[0] * h[1] - d[1] * h[0]],
    q = Math.hypot(x[0], x[1], x[2]);
  x = x.map(function (t) {
    return t / q;
  });
  var y = [d[1] * x[2] - d[2] * x[1], d[2] * x[0] - d[0] * x[2], d[0] * x[1] - d[1] * x[0]];
  for (var i = 0; i < n; i++) {
    var g = function (t) {
        var c = Math.cos(t),
          s = Math.sin(t);
        return [x[0] * c + y[0] * s, x[1] * c + y[1] * s, x[2] * c + y[2] * s];
      },
      A = g((i / n) * 6.2832),
      B = g(((i + 1) / n) * 6.2832),
      o = function (p, w) {
        return [p[0] + w[0] * r, p[1] + w[1] * r, p[2] + w[2] * r];
      };
    this.tri(o(a, A), o(a, B), o(b, B), A, B, B, k, m);
    this.tri(o(a, A), o(b, B), o(b, A), A, B, A, k, m);
  }
};
Mesh.prototype.blob = function (c, s, k, m, pw) {
  pw = pw || 0.6;
  this.grid(
    function (u, v) {
      var a = u * 6.2832,
        b = (v - 0.5) * 3.1416,
        cb = Math.pow(Math.cos(b) + 1e-5, pw),
        ca = Math.cos(a),
        sa = Math.sin(a);
      return [
        c[0] + (s[0] / 2) * cb * Math.sign(ca) * Math.pow(Math.abs(ca), pw),
        c[1] + (s[1] / 2) * Math.sign(b) * Math.pow(Math.abs(Math.sin(b)), pw < 0.5 ? pw : 1),
        c[2] + (s[2] / 2) * cb * Math.sign(sa) * Math.pow(Math.abs(sa), pw),
      ];
    },
    pw < 0.5 ? 32 : 16,
    pw < 0.5 ? 16 : 8,
    true,
    k,
    m,
  );
};
