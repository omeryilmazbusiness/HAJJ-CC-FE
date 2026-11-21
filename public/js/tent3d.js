// Interactive 3D tent (canvas, no library). Drag to rotate, wheel/± to zoom, double-click to reset.
// Glass shell with ribs, carpet floor, sleeping units, AC units, light bars, luggage racks,
// fire point and mosquito traps. Numbered markers 1–9 sit on the component they stand for and are
// clickable. Colours follow component state: done green, in progress amber, issue red, not started grey.
const TONE = { done: '#34d399', progress: '#fbbf24', issue: '#fb7185', pending: '#94a3b8' };
const L = 12, W = 5, H = 2.2, R = 3.5;          // tent length (x), width (z), wall and ridge height (y)
const C = [L / 2, 1.3, W / 2];                   // orbit centre
// marker anchors for components 1–9
const ANCHOR = [[0.15, 2.6, 0.2], [8.6, 3.05, 2.5], [4.3, 0.15, 2.6], [10.3, 0.7, 4.9], [6.3, 2.0, 0.08], [3.2, 0.55, 3.9], [7.6, 0.7, 4.4], [11.9, 1.0, 1.4], [2.4, 2.95, 2.5]];

function box(x0, y0, z0, x1, y1, z1, s) {
  const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  return [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [3, 2, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5]].map((f) => Object.assign({ pts: f.map((i) => v[i]) }, s));
}
function buildScene(st, cut) {
  const F = [];
  const glass = { fill: 'rgba(45,212,191,0.07)', stroke: 'rgba(94,234,212,0.85)', lw: 1.3 };
  const glassBack = { fill: 'rgba(45,212,191,0.10)', stroke: 'rgba(94,234,212,0.7)', lw: 1.1 };
  // floor (carpet tone follows the carpeting component)
  const carpet = st[2].state === 'pending' ? 'rgba(148,163,184,0.12)' : 'rgba(34,197,94,0.20)';
  F.push({ pts: [[0, 0, 0], [L, 0, 0], [L, 0, W], [0, 0, W]], fill: carpet, stroke: 'rgba(74,222,128,0.6)', lw: 1, floor: true });
  for (let x = 1; x < L; x++) F.push({ line: [[x, 0.01, 0], [x, 0.01, W]], stroke: 'rgba(74,222,128,0.18)', lw: 1, floor: true });
  // shell: back long wall, two gable ends, two roof planes, front long wall (removed in cutaway)
  F.push(Object.assign({ pts: [[0, 0, 0], [L, 0, 0], [L, H, 0], [0, H, 0]] }, glassBack));
  F.push(Object.assign({ pts: [[0, 0, 0], [0, 0, W], [0, H, W], [0, R, W / 2], [0, H, 0]] }, glassBack));
  F.push(Object.assign({ pts: [[L, 0, 0], [L, 0, W], [L, H, W], [L, R, W / 2], [L, H, 0]] }, glass));
  F.push(Object.assign({ pts: [[0, H, 0], [L, H, 0], [L, R, W / 2], [0, R, W / 2]] }, glassBack));
  if (!cut) {
    F.push(Object.assign({ pts: [[0, H, W], [L, H, W], [L, R, W / 2], [0, R, W / 2]] }, glass));
    F.push(Object.assign({ pts: [[0, 0, W], [L, 0, W], [L, H, W], [0, H, W]] }, glass));
  }
  // ribs (frame arches)
  for (let x = 0; x <= L + 0.01; x += L / 4) F.push({ line: [[x, 0, 0], [x, H, 0], [x, R, W / 2], [x, H, W], [x, 0, W]], stroke: 'rgba(94,234,212,0.9)', lw: 1.6 });
  F.push({ line: [[0, R, W / 2], [L, R, W / 2]], stroke: 'rgba(94,234,212,0.9)', lw: 1.6 });
  // door on the far end
  F.push({ line: [[L, 0, 1.9], [L, 1.7, 1.9], [L, 1.7, 3.1], [L, 0, 3.1]], stroke: 'rgba(94,234,212,0.9)', lw: 1.4 });
  // sleeping units: two rows of 13 (one per pilgrim)
  const bedOn = st[5].state === 'done' ? 1 : st[5].pct / 100;
  let k = 0;
  for (const z of [0.45, 3.75]) for (let i = 0; i < 13; i++) {
    const x = 0.5 + i * 0.85, on = (k++ / 26) < bedOn;
    box(x, 0, z, x + 0.62, 0.32, z + 0.8, { fill: on ? 'rgba(34,197,94,0.55)' : 'rgba(148,163,184,0.18)', stroke: on ? 'rgba(134,239,172,0.9)' : 'rgba(148,163,184,0.5)', lw: 0.8 }).forEach((f) => F.push(f));
  }
  // AC units on the back wall (and front wall when not cut away), striped
  const acCol = st[4].state === 'issue' ? ['rgba(251,113,133,0.75)', '#fda4af'] : st[4].state === 'done' ? ['rgba(244,114,182,0.45)', '#f9a8d4'] : ['rgba(244,114,182,0.3)', '#f9a8d4'];
  const acs = [[1.4, 0.06], [5.6, 0.06], [9.6, 0.06]];
  if (cut) acs.push([3.4, W - 0.36], [7.6, W - 0.36]);
  acs.forEach(([x, z], n) => {
    const bad = st[4].state === 'issue' && n === 1;   // AC unit 2
    box(x, 0.9, z, x + 1.5, 1.75, z + 0.3, { fill: bad ? 'rgba(244,63,94,0.85)' : acCol[0], stroke: bad ? '#fecdd3' : acCol[1], lw: 1, glow: bad }).forEach((f) => F.push(f));
    for (let y = 1.0; y < 1.72; y += 0.12) F.push({ line: [[x + 0.05, y, z + (z < 1 ? 0.31 : -0.01)], [x + 1.45, y, z + (z < 1 ? 0.31 : -0.01)]], stroke: bad ? '#fff1f2' : acCol[1], lw: 0.8 });
  });
  // light bars along the roof (lighting component)
  const lightCol = TONE[st[1].state] || TONE.pending;
  for (const z of [1.6, 3.4]) F.push({ line: [[0.6, 2.95, z], [L - 0.6, 2.95, z]], stroke: lightCol, lw: 4, glow: st[1].state !== 'pending' });
  // luggage racks, fire point, mosquito traps
  box(7.2, 0, 4.2, 8.4, 0.9, 4.85, { fill: st[6].state === 'pending' ? 'rgba(148,163,184,0.15)' : 'rgba(45,212,191,0.25)', stroke: 'rgba(94,234,212,0.8)', lw: 0.8 }).forEach((f) => F.push(f));
  box(11.6, 0, 1.2, 11.9, 0.7, 1.5, { fill: st[7].state === 'pending' ? 'rgba(148,163,184,0.3)' : 'rgba(239,68,68,0.8)', stroke: '#fecaca', lw: 0.8 }).forEach((f) => F.push(f));
  box(2.2, 2.5, 2.35, 2.6, 2.75, 2.65, { fill: 'rgba(251,191,36,0.6)', stroke: '#fde68a', lw: 0.8 }).forEach((f) => F.push(f));
  // power sockets strip on the front wall
  F.push({ line: [[2, 0.7, W - 0.02], [11, 0.7, W - 0.02]], stroke: TONE[st[3].state], lw: 2 });
  return F;
}

const EYE = 1.6;                                  // eye height when walking inside (m)
export function mountTent(canvas, opts) {
  const ctx = canvas.getContext('2d');
  const view = { yaw: -0.38, pitch: 0.36, dist: 21, zoom: 1 };
  const walk = { on: false, x: 0.9, z: W / 2, yaw: Math.PI / 2, pitch: 0.12 };   // inside: start at the door end, look down the aisle
  let st = opts.states, cut = !!opts.cut, sel = opts.selected, hits = [], raf = 0;
  // world point → camera space [x, y, depth]
  function toCam(p) {
    let x, y, z, yaw, pitch;
    if (walk.on) { x = p[0] - walk.x; y = p[1] - EYE; z = walk.z - p[2]; yaw = walk.yaw; pitch = walk.pitch; }
    else { x = p[0] - C[0]; y = p[1] - C[1]; z = C[2] - p[2]; yaw = view.yaw; pitch = view.pitch; }   // camera on the front (z = W) side
    const ca = Math.cos(yaw), sa = Math.sin(yaw), cb = Math.cos(pitch), sb = Math.sin(pitch);
    const x1 = x * ca - z * sa, z1 = x * sa + z * ca;
    const y2 = y * cb + z1 * sb, z2 = -y * sb + z1 * cb;   // camera above, looking down
    return [x1, y2, walk.on ? z2 : z2 + view.dist];
  }
  const NEAR = 0.12;
  // keep only the part of a polygon / polyline in front of the camera
  function clip(pts, closed) {
    const out = [];
    const n = pts.length, m = closed ? n : n - 1;
    if (!closed && n && pts[0][2] >= NEAR) out.push(pts[0]);
    for (let i = 0; i < m; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      const ain = a[2] >= NEAR, bin = b[2] >= NEAR;
      if (ain !== bin) { const t = (NEAR - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]); }
      if (bin) out.push(b);
    }
    return out;
  }
  function project(c, w, h) {
    const f = walk.on ? w * 0.62 : Math.min(w, h * 1.6) * 1.3 * view.zoom;
    return [w / 2 + f * c[0] / c[2], h * (walk.on ? 0.5 : 0.54) - f * c[1] / c[2], c[2]];
  }
  function proj(p, w, h) { return project(toCam(p), w, h); }
  function draw() {
    raf = 0;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const scene = [];
    buildScene(st, cut && !walk.on).forEach((f) => {
      const cam = clip((f.pts || f.line).map(toCam), !!f.pts);
      if (cam.length < 2) return;
      const sp = cam.map((c) => project(c, w, h));
      scene.push(Object.assign({}, f, { sp, depth: f.floor ? 1e9 : cam.reduce((s, q) => s + q[2], 0) / cam.length }));
    });
    scene.sort((a, b) => b.depth - a.depth);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    scene.forEach((f) => {
      ctx.beginPath();
      f.sp.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
      ctx.shadowBlur = f.glow ? 14 : 0; ctx.shadowColor = f.stroke;
      if (f.pts) { ctx.closePath(); ctx.fillStyle = f.fill; ctx.fill(); }
      ctx.strokeStyle = f.stroke; ctx.lineWidth = (f.lw || 1) * (walk.on ? 1.2 : 1); ctx.stroke();
    });
    ctx.shadowBlur = 0;
    // markers (skipped when behind the camera)
    hits = [];
    st.forEach((s, k) => {
      const c = toCam(ANCHOR[k]);
      if (c[2] < NEAR * 2) return;
      const q = project(c, w, h), r = walk.on ? Math.max(10, Math.min(18, 40 / c[2])) : 13;
      const col = TONE[s.state];
      ctx.beginPath(); ctx.arc(q[0], q[1], r + (s.state === 'issue' ? 6 : 3), 0, Math.PI * 2); ctx.fillStyle = col + (s.state === 'issue' ? '55' : '33'); ctx.fill();
      ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
      ctx.lineWidth = k === sel ? 3 : 2; ctx.strokeStyle = k === sel ? '#ffffff' : '#0a1120'; ctx.stroke();
      ctx.fillStyle = '#06202e'; ctx.font = '800 12px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(k + 1), q[0], q[1] + 0.5);
      hits.push([k, q[0], q[1], r + 4]);
    });
  }
  const redraw = () => { if (!raf) raf = requestAnimationFrame(draw); };
  // interaction
  let drag = null, moved = false;
  canvas.onpointerdown = (e) => { const v = walk.on ? walk : view; drag = { x: e.clientX, y: e.clientY, yaw: v.yaw, pitch: v.pitch }; moved = false; canvas.setPointerCapture(e.pointerId); canvas.focus({ preventScroll: true }); };
  canvas.onpointermove = (e) => {
    const r = canvas.getBoundingClientRect();
    const over = hits.some(([, x, y, rr]) => Math.hypot(e.clientX - r.left - x, e.clientY - r.top - y) <= rr);
    canvas.style.cursor = drag && moved ? 'grabbing' : over ? 'pointer' : 'grab';
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
    if (walk.on) { walk.yaw = drag.yaw + dx * 0.005; walk.pitch = Math.max(-0.7, Math.min(0.7, drag.pitch + dy * 0.004)); }
    else { view.yaw = drag.yaw + dx * 0.008; view.pitch = Math.max(0.05, Math.min(1.1, drag.pitch + dy * 0.006)); }
    redraw();
  };
  canvas.onpointerup = (e) => {
    if (drag && !moved && opts.onPick) {
      const r = canvas.getBoundingClientRect();
      const hit = hits.find(([, x, y, rr]) => Math.hypot(e.clientX - r.left - x, e.clientY - r.top - y) <= rr);
      if (hit) opts.onPick(hit[0]);
    }
    drag = null;
  };
  canvas.onwheel = (e) => { e.preventDefault(); if (walk.on) api.move(e.deltaY < 0 ? 0.5 : -0.5); else api.zoomBy(e.deltaY < 0 ? 1 : -1); };
  canvas.ondblclick = () => { if (walk.on) Object.assign(walk, { x: 0.9, z: W / 2, yaw: Math.PI / 2, pitch: 0.12 }); else Object.assign(view, { yaw: -0.38, pitch: 0.36, zoom: 1 }); redraw(); };
  canvas.tabIndex = 0;
  canvas.onkeydown = (e) => {
    if (!walk.on) return;
    const k = e.key.toLowerCase();
    if (k === 'arrowup' || k === 'w') api.move(0.4);
    else if (k === 'arrowdown' || k === 's') api.move(-0.4);
    else if (k === 'arrowleft' || k === 'a') api.turn(-0.12);
    else if (k === 'arrowright' || k === 'd') api.turn(0.12);
    else return;
    e.preventDefault();
  };
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(redraw) : null;
  if (ro) ro.observe(canvas);
  const api = {
    update(states, isCut, selected) { st = states; cut = !!isCut; sel = selected; redraw(); },
    zoomBy(d) { view.zoom = Math.max(0.6, Math.min(2.2, view.zoom * (d > 0 ? 1.15 : 1 / 1.15))); redraw(); },
    rotateBy(d) { if (walk.on) walk.yaw += d; else view.yaw += d; redraw(); },
    // walk inside the tent
    setWalk(on) { walk.on = !!on; if (on) Object.assign(walk, { x: 0.9, z: W / 2, yaw: Math.PI / 2, pitch: 0.12 }); redraw(); },
    move(step) {
      const sa = Math.sin(walk.yaw), ca = Math.cos(walk.yaw);
      walk.x = Math.max(0.35, Math.min(L - 0.35, walk.x + sa * step));
      walk.z = Math.max(0.35, Math.min(W - 0.35, walk.z - ca * step));
      redraw();
    },
    turn(d) { walk.yaw += d; redraw(); },
    get walking() { return walk.on; },
    view, redraw, screenOf: (k) => { const q = proj(ANCHOR[k], canvas.clientWidth, canvas.clientHeight); return [q[0], q[1]]; }, walkState: walk
  };
  canvas.__tent = api;
  draw();
  return api;
}
