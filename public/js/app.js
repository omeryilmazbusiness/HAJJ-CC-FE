// HAJJ 360 — Command Center demo. Every screen reads from `store.data` and every action writes
// through `store` (Firestore when configured, browser storage otherwise).
import { store } from './store.js';
import { STR, TEMPLATES } from './i18n.js';
import * as M from './model.js';
import { readSheet } from './xlsx.js';
import { drawMap } from './map.js';
import { syncTaskOfIssue, syncIssueOfTask, ensureIssueTasks } from './sync.js';

const LANG = document.documentElement.lang === 'ar' ? 'ar' : 'en';
const L = STR[LANG];
const D = () => store.data;
const H = 3600e3;

/* ---------------- view state (not stored) ---------------- */
function savedRole() { try { return localStorage.getItem('hajj360-role') || 'GPM'; } catch (e) { return 'GPM'; } }
const S = {
  route: 'dashboard', role: savedRole(), tab: 'arafat', sector: { arafat: 'TR', mina: 'TR' }, issueZone: '',
  campId: 'arafat-TR-01', tent: 104, view: 'persp', wire: false, part: 0,
  tentF: { status: [], rate: [] }, qmsF: { zone: 'all', sev: 'all' }, taskF: { zone: 'all', prio: 'all', who: 'all' },
  ticket: '', ticketF: 'mine', pop: null, menu: false, resetArm: false, modal: null, drafts: {}, toast: null, ready: false, loadErr: ''
};

/* ---------------- helpers ---------------- */
const esc = (v) => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const tx = (v) => (v && typeof v === 'object' ? (v[LANG] || v.en || v.ar || '') : (v || ''));
const zn = (z) => L.zones[z] || z;
const sn = (s) => L.sectors[s] || s;
const pn = (p) => L.people[p] || L.roleShort[p] || p || '';
const t3 = (n) => (n == null || n === '' ? '' : M.pad3(n));
const scope = () => M.scopeZones(S.role);
const inScope = (z) => scope().indexOf(z) >= 0;
const isGM = () => S.role === 'GPM';
const now = () => Date.now();
const hhmm = (t) => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
function fmtWhen(t) {
  if (!t) return '—';
  const days = Math.round((new Date(M.dayKey(now())) - new Date(M.dayKey(t))) / 864e5);
  return (days === 0 ? L.dayToday : days === 1 ? L.dayYesterday : L.daysAgo(days)) + ' ' + hhmm(t);
}
function fmtAge(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  return m < 60 ? L.ageM(m) : m < 1440 ? L.ageH(Math.floor(m / 60)) : L.ageD(Math.floor(m / 1440));
}
const dur = (ms) => L.dur(M.durParts(ms));
function dueText(due) { const left = due - now(); return left >= 0 ? L.left(dur(left)) : L.overdue(dur(left)); }
const round = (v) => Math.round(v);
const cls = (c) => (c ? ' ' + c : '');

/* ---------------- icons ---------------- */
const sv = (p, s, w) => '<svg aria-hidden="true" width="' + (s || 16) + '" height="' + (s || 16) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 2) + '" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
const IC = {
  grid: sv('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>', 18),
  layers: sv('<path d="M12 3 2 8l10 5 10-5-10-5z"/><path d="m2 16 10 5 10-5"/><path d="m2 12 10 5 10-5"/>', 18),
  alert: sv('<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4"/><path d="M12 17h.01"/>', 18),
  clip: sv('<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4h6v3H9z"/><path d="m9 13 2 2 4-4"/>', 18),
  users: sv('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7"/><path d="M18 14a6 6 0 0 1 3.5 6"/>', 18),
  user: sv('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', 14),
  target: sv('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/>', 15),
  chev: sv('<path d="m6 9 6 6 6-6"/>', 14),
  right: '<span class="flip" style="display:inline-flex">' + sv('<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>', 14) + '</span>',
  left: '<span class="flip" style="display:inline-flex">' + sv('<path d="M19 12H5"/><path d="m11 6-6 6 6 6"/>', 14) + '</span>',
  filter: sv('<path d="M3 5h18l-7 8v6l-4-2v-4L3 5z"/>', 14),
  plus: sv('<path d="M12 5v14M5 12h14"/>', 14),
  upload: sv('<path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 20h16"/>', 14),
  download: sv('<path d="M12 4v12"/><path d="m7 11 5 5 5-5"/><path d="M4 20h16"/>', 14),
  search: sv('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', 14),
  x: sv('<path d="M6 6l12 12M18 6 6 18"/>', 18),
  shield: sv('<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3z"/><path d="M12 8v5"/><path d="M12 16h.01"/>', 15),
  tri: sv('<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4"/><path d="M12 17h.01"/>', 15),
  minus: sv('<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>', 15),
  chevUp: sv('<path d="m6 12 6-6 6 6"/><path d="m6 18 6-6 6 6"/>', 15, 2.4),
  eq: sv('<path d="M5 9h14M5 15h14"/>', 15, 2.4),
  down: sv('<path d="m6 9 6 6 6-6"/>', 15, 2.4),
  check: sv('<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>', 15),
  clock: sv('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', 15),
  glass: sv('<path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/>', 15),
  ban: sv('<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>', 15),
  pin: sv('<path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>', 14),
  spark: sv('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>', 13),
  msg: sv('<path d="M4 20l1.5-4A8 8 0 1 1 9 19.5L4 20z"/>', 16),
  send: sv('<path d="M21 3 10 14"/><path d="M21 3 14 21l-4-7-7-4 18-7z"/>', 14),
  info: sv('<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><path d="M12 7.5h.01"/>', 18),
  hist: sv('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>', 18),
  tick: sv('<path d="m5 12 5 5 9-10"/>', 12, 3.2),
  lock: sv('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', 13),
  globe: sv('<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18"/>', 15),
  cube: sv('<path d="M12 2 3 7v10l9 5 9-5V7l-9-5z"/><path d="m3 7 9 5 9-5"/><path d="M12 12v10"/>', 16),
  okShield: sv('<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3z"/><path d="m9 12 2 2 4-4"/>', 16)
};
const sevIcon = (s) => '<span title="' + esc(L.sev[s]) + '" style="display:inline-flex;color:' + (s === 'critical' ? 'var(--red)' : s === 'high' ? 'var(--amber)' : 'var(--muted)') + '">' + (s === 'critical' ? IC.shield : s === 'high' ? IC.tri : IC.minus) + '</span>';
const prioIcon = (p) => '<span title="' + esc(L.prioP(L.prio[p])) + '" style="display:inline-flex;color:' + (p === 'critical' ? 'var(--red)' : p === 'high' ? 'var(--amber)' : 'var(--muted)') + '">' + (p === 'critical' ? IC.tri : p === 'high' ? IC.chevUp : p === 'medium' ? IC.eq : IC.down) + '</span>';
const sevPill = (s) => '<span class="pill ' + (s === 'critical' ? 'p-red' : s === 'high' ? 'p-amber' : 'p-grey') + '">' + esc(L.sev[s]) + '</span>';
const avatar = (p) => p ? '<span class="avatar sm" title="' + esc(pn(p)) + '">' + esc((M.PEOPLE[p] && M.PEOPLE[p].init) || '?') + '</span>' : '<span class="muted" style="display:inline-flex">' + IC.user + '</span>';
const roleInit = { GPM: 'GM', 'Arafat PM': 'AP', 'Mina PM': 'MP' };

/* ---------------- writes ---------------- */
let toastTimer;
function toast(msg, bad) {
  S.toast = { msg, bad: !!bad };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { S.toast = null; render(); }, bad ? 6000 : 2600);
  render();
}
async function write(fn, okMsg) {
  try { await fn(); if (okMsg) toast(okMsg); }
  catch (e) { console.error(e); toast(L.saveErr + (e && (e.code || e.message) || e), true); }
}
const logEv = (ev) => ({ at: now(), by: S.role, ev });

/* ---------------- shell ---------------- */
function topbar() {
  const navs = [['dashboard', IC.grid], ['camps', IC.layers], ['qms', IC.alert], ['tasks', IC.clip], ['support', IC.users]];
  const st = store.mode === 'local' ? 'local' : store.status;
  const dotCls = st === 'live' ? '' : st === 'local' || st === 'connecting' ? ' local' : ' off';
  return '<header class="topbar"><span class="brand" dir="ltr">' + esc(L.brand) + '</span>' +
    '<nav class="nav" aria-label="HAJJ 360">' + navs.map((n) => {
      const cur = S.route === n[0] || (n[0] === 'camps' && S.route === 'inspector');
      return '<a href="#' + n[0] + '" title="' + esc(L.nav[n[0]]) + '" aria-label="' + esc(L.nav[n[0]]) + '"' + (cur ? ' aria-current="page"' : '') + '>' + n[1] + '</a>';
    }).join('') + '</nav>' +
    '<div class="who"><a class="langbtn" href="' + L.otherHref + location.hash + '" lang="' + (LANG === 'ar' ? 'en' : 'ar') + '" title="' + esc(L.lang) + '">' + IC.globe + L.otherLang + '</a><span class="status-dot' + dotCls + '" role="img" aria-label="' + esc(L.conn[st]) + '" title="' + esc(L.conn[st]) + '"></span>' +
    '<button type="button" class="avatar-btn" data-act="menu" aria-expanded="' + S.menu + '" aria-label="' + esc(L.menu) + '"><span class="avatar">' + roleInit[S.role] + '</span>' + IC.chev + '</button>' +
    (S.menu ? menu() : '') + '</div></header>';
}
function menu() {
  return '<div class="menu" role="dialog" aria-label="' + esc(L.menu) + '">' +
    '<label class="f">' + esc(L.roleL) + '<select id="role" data-change="role">' + ['GPM', 'Arafat PM', 'Mina PM'].map((r) => '<option value="' + r + '"' + (S.role === r ? ' selected' : '') + '>' + esc(L.roles[r]) + '</option>').join('') + '</select></label>' +
    '<div class="row between small"><span class="muted">' + esc(L.lang) + '</span><a href="' + L.otherHref + location.hash + '" lang="' + (LANG === 'ar' ? 'en' : 'ar') + '">' + L.otherLang + '</a></div>' +
    '<a class="btn btn-sm" href="' + L.fieldHref + '">' + IC.clip + esc(L.fieldApp) + '</a>' +
    '<div class="stack small"><span class="muted">' + esc(L.storage) + '</span><span>' + esc(store.mode === 'firestore' ? L.modeFs(store.project) : store.mode === 'cloudflare' ? L.modeCf : L.modeLocal) + '</span><span class="muted">' + esc(L.conn[store.mode === 'local' ? 'local' : store.status]) + '</span></div>' +
    '<button type="button" class="btn btn-danger btn-sm" data-act="reset">' + esc(S.resetArm ? L.resetSure : L.reset) + '</button></div>';
}

function render() {
  const app = document.getElementById('app');
  const a = document.activeElement;
  const fid = a && a.id, sel = a && typeof a.selectionStart === 'number' ? [a.selectionStart, a.selectionEnd] : null;
  const scrollers = {};
  app.querySelectorAll('[data-keep-scroll]').forEach((el) => { scrollers[el.dataset.keepScroll] = el.scrollTop; });
  let body;
  if (S.loadErr) body = '<div class="loading">' + esc(L.loadErr + S.loadErr) + '</div>';
  else if (!S.ready) body = '<div class="loading">' + esc(L.loading) + '</div>';
  else body = SCREENS[S.route]();
  app.innerHTML = topbar() + (store.mode === 'local' ? '<div class="note">' + esc(L.note.local) + '</div>' : '') + body +
    (S.ready && S.modal ? modal() : '') +
    (S.toast ? '<div class="toast' + (S.toast.bad ? ' bad' : '') + '" role="status">' + esc(S.toast.msg) + '</div>' : '');
  app.querySelectorAll('[data-keep-scroll]').forEach((el) => {
    const k = el.dataset.keepScroll;
    if (scrollers[k] !== undefined) el.scrollTop = scrollers[k];
    else if (el.dataset.scrollEnd) el.scrollTop = el.scrollHeight;
  });
  placeMap();
  if (fid) {
    const el = document.getElementById(fid);
    if (el) { el.focus({ preventScroll: true }); if (sel && el.setSelectionRange) try { el.setSelectionRange(sel[0], sel[1]); } catch (e) { /* not a text field */ } }
  }
}
const draft = (id, fallback) => (S.drafts[id] !== undefined ? S.drafts[id] : (fallback || ''));

/* ================= DASHBOARD ================= */
function kpis(z) {
  const zs = M.zoneStats(D(), z), zd = D().zones[z] || {};
  const y = M.yesterdayValue(zd, now());
  const delta = y === null ? 0 : zs.nusuk - y;
  const sd = (zd.satisfaction || 0) - (zd.satisfactionPrev || 0);
  const sign = (v) => (v >= 0 ? '+' : '') + v.toFixed(1);
  const card = (title, badge, big, unit, color, sub, bar, border) => '<div class="panel kpi"' + (border ? ' style="border-color:' + border + '"' : '') + '><div class="row between"><span style="font-size:13px;font-weight:600;color:var(--soft)">' + title + '</span>' + badge + '</div>' +
    '<div><span class="big" style="color:' + color + '">' + big + '</span> <span class="unit">' + unit + '</span></div>' + (bar !== null ? '<span class="bar"><span style="width:' + bar + '%;background:' + color + '"></span></span>' : '') + '<span class="small muted">' + sub + '</span></div>';
  return '<section class="kpis" aria-label="KPIs">' +
    card(esc(L.kpi.nusuk), '<span class="pill p-blue"><span dir="ltr">' + sign(delta) + '</span> ' + esc(L.kpi.pts) + '</span>', round(zs.nusuk), '%', 'var(--blue)', esc(L.kpi.nusukSub), round(zs.nusuk)) +
    card(esc(L.kpi.comp), '<span class="pill p-grey">' + esc(L.kpi.target(zd.complianceTarget || 90)) + '</span>', round(zs.compliance), '%', 'var(--green)', esc(L.kpi.compSub), round(zs.compliance)) +
    card(esc(L.kpi.issues), '<span class="pill p-red">' + IC.shield + zs.critical + '</span>', zs.open, esc(L.kpi.open), 'var(--amber)', esc(L.kpi.issuesSub(zs.critical)), null, '#4a1d26') +
    card(esc(L.kpi.sat), '<span class="pill p-violet"><span dir="ltr">' + sign(sd) + '</span></span>', (zd.satisfaction || 0).toFixed(1), esc(L.kpi.of10), 'var(--violet)', esc(L.kpi.satSub), null) +
    '</section>';
}
function regional(z) {
  const zs = M.zoneStats(D(), z);
  if (!zs.sectors.length) return '';
  const ranked = zs.sectors.slice().sort((a, b) => b.pct - a.pct);
  const pair = ranked.length > 1 ? [ranked[0], ranked[ranked.length - 1]] : ranked;
  const sel = pair.find((s) => s.code === S.sector[z]) || pair[0];
  const bandColor = { ok: 'var(--green)', risk: 'var(--blue)', crit: 'var(--red)' };
  const bandIcon = { ok: IC.check, risk: IC.clock, crit: IC.shield };
  return '<section class="panel" style="flex:4 1 380px" aria-label="' + esc(L.regional(zn(z))) + '"><div class="row between"><h2>' + esc(L.regional(zn(z))) + '</h2><span class="small muted">' + esc(L.hiLo(zs.sectors.length)) + '</span></div>' +
    '<div class="cards">' + pair.map((s, k) => {
      const on = s.code === sel.code;
      return '<button type="button" class="sector" data-act="sector" data-id="' + s.code + '" aria-pressed="' + on + '"><span class="row between" style="width:100%"><span class="row" style="gap:8px"><span style="font-size:16px;font-weight:600">' + esc(sn(s.code)) + '</span><span class="pill ' + (k === 0 ? 'p-green' : 'p-red') + '">' + esc(k === 0 ? L.highest : L.lowest) + '</span></span><span style="font-size:20px;font-weight:700;color:' + (on ? 'var(--blue)' : 'var(--text)') + '">' + round(s.pct) + '%</span></span>' +
        '<span class="bar"><span style="width:' + round(s.pct) + '%;background:' + (on ? 'var(--blue)' : '#64748b') + '"></span></span><span class="small muted">' + esc(L.campsN(s.camps.length)) + '</span>' +
        '<span class="row small" style="gap:4px 12px;font-weight:600"><span style="color:var(--green-t)" title="' + esc(L.bands.ok) + '">' + IC.check + ' ' + s.ok + '</span><span style="color:var(--amber-t)" title="' + esc(L.bands.risk) + '">' + IC.glass + ' ' + s.risk + '</span><span style="color:var(--red-t)" title="' + esc(L.bands.crit) + '">' + IC.shield + ' ' + s.crit + '</span></span></button>';
    }).join('') + '</div>' +
    '<div><div class="row between" style="padding-bottom:6px"><span class="xs muted" style="font-weight:600;letter-spacing:.1em;text-transform:uppercase">' + esc(L.sectorCamps(sn(sel.code))) + '</span></div><div class="camplist" data-keep-scroll="camps-' + z + sel.code + '">' +
    sel.camps.map((c) => {
      const p = round(c.stats.pct);
      return '<button type="button" class="camp" data-act="openCamp" data-id="' + c.camp.id + '" aria-label="' + esc(L.openCamp(L.camp(c.camp.no)) + ', ' + p + '%, ' + L.bands[c.band]) + '"><span style="flex:0 0 74px;font-weight:600">' + esc(L.camp(c.camp.no)) + '</span>' +
        '<span class="bar grow" style="height:4px"><span style="width:' + p + '%;background:' + bandColor[c.band] + '"></span></span><span style="flex:0 0 40px;text-align:end;font-weight:600">' + p + '%</span><span class="small muted" style="flex:0 0 64px">' + esc(L.tentsN(c.camp.tentCount)) + '</span>' +
        '<span style="display:flex;color:' + bandColor[c.band] + '" title="' + esc(L.bands[c.band]) + '">' + bandIcon[c.band] + '</span></button>';
    }).join('') + '</div></div></section>';
}
// Camp Boundaries: camp polygons (stored per camp) over aerial or street tiles.
function mapPanel(z) {
  const zd = D().zones[z] || {};
  const mv = mapView(z);
  const c = (zd.map && zd.map.center) || [21.355, 39.984];
  const my = (zd.map && zd.map.myMapsUrl) || ('https://www.google.com/maps/@' + c[0] + ',' + c[1] + ',' + (mv.zoom - 1) + 'z/data=!3m1!1e3');
  return '<section class="panel" style="flex:4 1 380px;gap:10px" aria-label="' + esc(L.boundaries) + '"><div class="row between"><h2>' + esc(L.boundaries) + '</h2>' +
    '<div class="seg sm">' + [['aerial', L.aerial], ['map', L.liveMap]].map((m) => '<button type="button" data-act="mapMode" data-id="' + m[0] + '" aria-pressed="' + (mv.mode === m[0]) + '">' + esc(m[1]) + '</button>').join('') + '</div></div>' +
    '<div class="mapwrap"><div id="map-slot" class="map"></div><a class="map-link" href="' + esc(my) + '" target="_blank" rel="noopener">' + esc(L.openMyMaps) + ' ↗</a>' +
    '<div class="map-ctl"><button type="button" data-act="mapZoom" data-id="1" aria-label="' + esc(L.zoomIn) + '">+</button><button type="button" data-act="mapZoom" data-id="-1" aria-label="' + esc(L.zoomOut) + '">−</button><button type="button" data-act="mapReset" aria-label="' + esc(L.recenter) + '">⟲</button></div>' +
    '<div class="map-legend"><span><i class="lg green"></i>' + esc(L.bands.ok) + '</span><span><i class="lg blue"></i>' + esc(L.bands.risk) + '</span><span><i class="lg red"></i>' + esc(L.bands.crit) + '</span></div></div></section>';
}
const MAPV = {};
// centre of all camp boundaries in a zone (falls back to the zone's stored centre)
function homeCenter(z) {
  const pts = [];
  M.zoneCamps(D(), z).forEach((c) => (c.boundary || []).forEach((q) => pts.push(q)));
  if (!pts.length) return (((D().zones[z] || {}).map || {}).center || [21.355, 39.984]).slice();
  const la = pts.map((q) => q[0]), ln = pts.map((q) => q[1]);
  return [(Math.min(...la) + Math.max(...la)) / 2, (Math.min(...ln) + Math.max(...ln)) / 2];
}
function mapView(z) {
  if (!MAPV[z]) { MAPV[z] = { center: homeCenter(z), zoom: ((D().zones[z] || {}).map || {}).zoom || 16, mode: 'aerial' }; }
  return MAPV[z];
}
let mapEl = null, mapSig = '';
function placeMap() {
  const slot = document.getElementById('map-slot');
  if (!slot) return;
  const z = S.tab;
  const tone = { ok: 'green', risk: 'blue', crit: 'red' };
  const polys = M.zoneCamps(D(), z).filter((c) => c.boundary).map((c) => {
    const st = M.campStats(c), band = M.campBand(st.pct);
    return { id: c.id, pts: c.boundary, tone: tone[band], on: c.sector === S.sector[z], short: String(c.no), label: sn(c.sector) + ' · ' + L.camp(c.no) + ' · ' + round(st.pct) + '%' };
  });
  const mv = mapView(z);
  const sig = z + mv.mode + JSON.stringify(polys.map((p) => p.tone + p.on));
  if (!mapEl) { mapEl = document.createElement('div'); mapEl.className = 'map-inner'; }
  slot.appendChild(mapEl);
  if (sig !== mapSig || mapEl.dataset.w !== String(slot.clientWidth)) {
    mapSig = sig; mapEl.dataset.w = String(slot.clientWidth);
    drawMap(mapEl, mv, polys, (id) => { S.campId = id; S.tent = M.tentIds(D().camps[id])[0]; location.hash = '#camps'; });
  }
}
function trendPanel(z) {
  const zs = M.zoneStats(D(), z);
  const pts = M.trendSeries(D().zones[z], zs.nusuk, now());
  const line = 'M' + pts.map((v, n) => (Math.round(n * 3000 / 29) / 10) + ',' + (Math.round((100 - v) * 10) / 10)).join(' L');
  const pace = (pts[29] - pts[22]) / 7;
  const eta = pace > 0.05 ? Math.ceil((100 - pts[29]) / pace) : null;
  return '<section class="panel" style="flex:3 1 300px" aria-label="' + esc(L.trend) + '"><div><h2>' + esc(L.trend) + '</h2><span class="small muted">' + esc(L.trendSub(zn(z))) + '</span></div>' +
    '<div dir="ltr" style="display:flex;gap:8px"><div aria-hidden="true" class="muted xs" style="display:flex;flex-direction:column;justify-content:space-between;height:200px;text-align:right"><span>100</span><span>75</span><span>50</span><span>25</span><span>0</span></div>' +
    '<div style="flex:1;min-width:0"><svg role="img" aria-label="' + esc(L.trendAria(round(zs.nusuk))) + '" viewBox="0 0 300 100" preserveAspectRatio="none" style="display:block;width:100%;height:200px;overflow:visible">' +
    '<path d="M0,0 H300 M0,25 H300 M0,50 H300 M0,75 H300 M0,100 H300" fill="none" stroke="#1c2740" vector-effect="non-scaling-stroke"/>' +
    '<path d="' + line + ' L300,100 L0,100 Z" fill="#38bdf8" fill-opacity=".14"/><path d="' + line + '" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>' +
    '<div aria-hidden="true" class="muted xs" style="display:flex;justify-content:space-between;padding-top:6px"><span>' + L.d30 + '</span><span>' + L.d20 + '</span><span>' + L.d10 + '</span><span>' + L.today + '</span></div></div></div>' +
    '<div class="row" style="margin-top:auto;gap:10px;align-items:stretch"><div class="sub" style="flex:1 1 110px"><div class="muted xs">' + esc(L.pace7) + '</div><div style="font-size:17px;font-weight:700;color:var(--blue-t)"><span dir="ltr">' + (pace >= 0 ? '+' : '') + pace.toFixed(1) + '</span> ' + esc(L.perDay) + '</div></div>' +
    '<div class="sub" style="flex:1 1 110px"><div class="muted xs">' + esc(L.eta) + '</div><div style="font-size:17px;font-weight:700">' + esc(eta ? L.etaN(eta) : L.etaNone) + '</div></div></div></section>';
}
function issuesWidget(defZone) {
  const zones = scope();
  const z = zones.indexOf(S.issueZone) >= 0 ? S.issueZone : (zones.indexOf(defZone) >= 0 ? defZone : zones[0]);
  const list = Object.values(D().issues).filter((i) => i.zone === z && i.status !== 'closed').sort(M.sortBySevThenNew).slice(0, 4);
  const tasks = Object.values(D().tasks).filter((t) => t.zone === z);
  const counts = { opened: 0, progress: 0, blocked: 0, done: 0 };
  tasks.forEach((t) => { counts[t.status]++; });
  const colIcon = { opened: [IC.minus, 'var(--blue)'], progress: [IC.clock, 'var(--amber)'], blocked: [IC.ban, 'var(--red)'], done: [IC.check, 'var(--green)'] };
  return '<div style="flex:1 1 520px;min-width:0;display:flex;flex-direction:column;gap:14px"><section class="panel" style="gap:8px"><div class="row between"><div class="row"><h2>' + esc(L.issuesW) + '</h2>' +
    '<div class="seg sm">' + zones.map((k) => '<button type="button" data-act="issueZone" data-id="' + k + '" aria-pressed="' + (k === z) + '">' + esc(zn(k)) + '</button>').join('') + '</div></div><a class="link" href="#qms">' + esc(L.viewBoard) + IC.right + '</a></div>' +
    (list.length ? '<div class="tscroll"><table><tbody>' + list.map((i) => '<tr class="click" data-act="openIssue" data-id="' + i.id + '"><td class="muted" style="white-space:nowrap">' + i.id + '</td><td><strong>' + esc(tx(i.title)) + '</strong></td><td class="soft small">' + esc(sn(i.sector) + ' › ' + L.camp(i.camp) + ' › ' + L.tentL(t3(i.tent))) + '</td><td>' + sevIcon(i.sev) + '</td><td>' + issueStatusIcon(i) + '</td><td>' + (i.owner ? esc(pn(i.owner)) : '<span style="color:var(--amber-t)">' + esc(L.unassigned) + '</span>') + '</td><td class="muted">' + fmtAge(now() - i.createdAt) + '</td></tr>').join('') + '</tbody></table></div>' : '<span class="small muted">' + esc(L.noIssues) + '</span>') +
    '</section><div class="row" style="gap:12px;align-items:stretch">' + M.TASK_FLOW.map((k) => '<a class="counter" href="#tasks" style="color:var(--text)"><span class="row small" style="gap:8px;font-weight:600;color:var(--soft)"><span style="display:flex;color:' + colIcon[k][1] + '">' + colIcon[k][0] + '</span>' + esc(L.taskCols[k]) + '</span><span class="big" style="color:' + colIcon[k][1] + '">' + counts[k] + '</span></a>').join('') + '</div></div>';
}
function issueStatusIcon(i) {
  const m = { open: [IC.target, 'var(--red-t)'], assigned: [IC.user, 'var(--blue-t)'], progress: [IC.clock, 'var(--blue-t)'], closed: [IC.check, 'var(--green)'] }[i.status];
  return '<span style="display:inline-flex;color:' + (i.blocked ? 'var(--red)' : m[1]) + '" title="' + esc(i.blocked ? L.tst.blocked : L.istatus[i.status]) + '">' + (i.blocked ? IC.ban : m[0]) + '</span>';
}
function taskDueCell(t) {
  if (t.status === 'done') return '<span style="color:var(--green-t)">' + esc(L.doneAgo(dur(now() - (t.doneAt || now())))) + '</span>';
  const due = M.taskDue(t), late = due < now();
  return '<span style="color:' + (late ? 'var(--red-t)' : 'var(--soft)') + '">' + esc(dueText(due)) + '</span>';
}
function tasksWidget(z) {
  const list = Object.values(D().tasks).filter((t) => t.zone === z).sort((a, b) => (a.status === 'done') - (b.status === 'done') || M.taskDue(a) - M.taskDue(b)).slice(0, 5);
  const stIcon = { opened: [IC.minus, 'var(--blue)'], progress: [IC.clock, 'var(--amber)'], blocked: [IC.ban, 'var(--red)'], done: [IC.check, 'var(--green)'] };
  return '<section class="panel" style="flex:1 1 520px;gap:8px"><div class="row between"><h2 class="row" style="gap:8px"><span style="display:flex;color:var(--blue-t)">' + IC.clip + '</span>' + esc(L.tasksW) + '</h2><div class="row"><a class="link" href="#tasks">' + esc(L.openBoard) + IC.right + '</a>' +
    '<button type="button" class="btn btn-sm" data-act="newTask"' + (isGM() ? '' : ' disabled title="' + esc(L.gmOnlyShort) + '"') + '>' + IC.plus + esc(L.newTask) + '</button></div></div>' +
    '<div class="tscroll"><table><thead><tr>' + L.thTasks.slice(0, 3).map((h, i) => '<th' + (i === 1 ? ' style="width:45%"' : '') + '>' + esc(h) + '</th>').join('') + '<th></th><th></th><th>' + esc(L.thTasks[3]) + '</th></tr></thead><tbody>' +
    list.map((t) => '<tr class="click" data-act="openTask" data-id="' + t.id + '"><td class="muted">' + t.id + '</td><td><strong>' + esc(tx(t.title)) + '</strong> <span class="muted small">· ' + esc(t.tent ? L.tentL(t3(t.tent)) : L.camp(t.camp)) + '</span></td><td><span class="row" style="gap:8px">' + avatar(t.assignee) + esc(t.assignee ? pn(t.assignee) : L.unassigned) + '</span></td><td><span style="display:inline-flex;color:' + stIcon[t.status][1] + '" title="' + esc(L.tstatus[t.status]) + '">' + stIcon[t.status][0] + '</span></td><td>' + prioIcon(t.prio) + '</td><td>' + taskDueCell(t) + '</td></tr>').join('') +
    '</tbody></table></div></section>';
}
function feedbackPanel() {
  const list = Object.values(D().tickets).filter((t) => inScope(t.zone) && t.status !== 'resolved').sort((a, b) => b.createdAt - a.createdAt);
  return '<section class="panel"><div class="row between"><div><h2>' + esc(L.feedbackTitle) + '</h2><span class="small muted">' + esc(L.feedbackSub) + '</span></div><a class="btn" href="#support">' + esc(L.openSupport) + IC.right + '</a></div><div class="cards">' +
    list.map((t) => '<button type="button" class="qitem" style="flex:1 1 280px" data-act="openTicket" data-id="' + t.id + '"><span class="row between"><strong>' + t.id + '</strong><span class="row" style="gap:8px"><span class="pill ' + (t.prio === 'high' ? 'p-red' : t.prio === 'medium' ? 'p-amber' : 'p-grey') + '">' + esc(L.tprio[t.prio]) + '</span><span class="small muted">' + fmtAge(now() - t.createdAt) + '</span></span></span><span class="soft" style="font-size:13px" dir="auto">' + esc(t.msgs[0].text) + '</span><span class="row" style="gap:6px"><span class="pill p-grey tag">' + esc(L.tcat[t.cat]) + '</span><span class="small muted">' + esc(zn(t.zone) + ' · ' + L.camp(t.camp)) + '</span></span></button>').join('') + '</div></section>';
}
function dashboard() {
  const zones = scope();
  if (S.tab !== 'feedback' && zones.indexOf(S.tab) < 0) S.tab = zones[0];
  const openTickets = Object.values(D().tickets).filter((t) => inScope(t.zone) && t.status !== 'resolved').length;
  const tab = (id, icon, badge) => {
    const locked = id !== 'feedback' && !inScope(id);
    return '<button type="button" data-act="tab" data-id="' + id + '" aria-pressed="' + (S.tab === id) + '"' + (locked ? ' disabled title="' + esc(L.noAccess) + '"' : '') + '>' + icon + esc(L.tabs[id]) + (badge ? '<span class="pill p-red">' + badge + '</span>' : '') + (locked ? IC.lock : '') + '</button>';
  };
  const z = S.tab === 'feedback' ? zones[0] : S.tab;
  let html = '<main class="page"><nav class="seg" aria-label="Zones" style="align-self:flex-start">' + tab('arafat', IC.layers) + tab('mina', IC.tri) + tab('feedback', IC.msg, openTickets) + '</nav>';
  if (S.tab === 'feedback') html += feedbackPanel();
  else html += kpis(z) + '<div class="split">' + regional(z) + mapPanel(z) + trendPanel(z) + '</div>';
  html += '<div class="split">' + issuesWidget(z) + tasksWidget(z) + '</div></main>';
  return html;
}

/* ================= CAMPS ================= */
function currentCamp() {
  let c = D().camps[S.campId];
  if (!c || !inScope(c.zone)) {
    c = M.zoneCamps(D(), scope()[0])[0];
    if (c) S.campId = c.id;
  }
  return c;
}
const rateBand = (p) => (p === 100 ? 'r100' : p >= 50 ? 'r50' : p >= 1 ? 'r1' : 'r0');
function tentPasses(camp, n) {
  const p = M.tentPct(camp, n);
  return (!S.tentF.status.length || S.tentF.status.indexOf(M.tentBand(p)) >= 0) && (!S.tentF.rate.length || S.tentF.rate.indexOf(rateBand(p)) >= 0);
}
function openIssuesAt(camp, n) {
  return Object.values(D().issues).filter((i) => i.status !== 'closed' && i.zone === camp.zone && i.sector === camp.sector && i.camp === camp.no && i.tent === n);
}
function tentFilterPop(camp, ids) {
  const cnt = (fn) => ids.filter(fn).length;
  const pct = (n) => M.tentPct(camp, n);
  const opt = (group, key, label, n, icon) => '<label class="optrow"><input type="checkbox" data-change="tentF" data-group="' + group + '" value="' + key + '"' + (S.tentF[group].indexOf(key) >= 0 ? ' checked' : '') + '>' + (icon || '') + '<span>' + esc(label) + '</span><span class="n">' + n + '</span></label>';
  const shown = ids.filter((n) => tentPasses(camp, n)).length;
  return '<div class="popover" style="top:44px;inset-inline-start:0" role="dialog" aria-label="' + esc(L.filter) + '">' +
    '<span class="xs muted" style="font-weight:700;letter-spacing:.08em">' + esc(L.statusH) + '</span>' +
    '<label class="optrow"><input type="checkbox" data-change="tentFAll" data-group="status"' + (!S.tentF.status.length ? ' checked' : '') + '><span>' + esc(L.allStatuses) + '</span><span class="n">' + ids.length + '</span></label>' +
    opt('status', 'v', L.verified, cnt((n) => pct(n) === 100)) + opt('status', 'p', L.inProgress, cnt((n) => pct(n) > 0 && pct(n) < 100)) + opt('status', 'n', L.pendingL, cnt((n) => pct(n) === 0)) +
    '<span class="xs muted" style="font-weight:700;letter-spacing:.08em;margin-top:6px">' + esc(L.rateH) + '</span>' +
    '<label class="optrow"><input type="checkbox" data-change="tentFAll" data-group="rate"' + (!S.tentF.rate.length ? ' checked' : '') + '><span>' + esc(L.allRates) + '</span><span class="n">' + ids.length + '</span></label>' +
    ['r100', 'r50', 'r1', 'r0'].map((k) => opt('rate', k, L.rates[k], cnt((n) => rateBand(pct(n)) === k))).join('') +
    '<div class="row between" style="margin-top:6px"><button type="button" class="link" data-act="tentFReset">' + esc(L.resetAll) + '</button><button type="button" class="btn btn-solid btn-sm" data-act="pop" data-id="">' + esc(L.showN(shown)) + '</button></div></div>';
}
function camps() {
  const camp = currentCamp();
  if (!camp) return '<main class="page"></main>';
  const st = M.campStats(camp);
  const zoneSel = '<select id="pick-zone" data-change="pickZone" aria-label="' + esc(L.zoneL) + '">' + scope().map((z) => '<option value="' + z + '"' + (z === camp.zone ? ' selected' : '') + '>' + esc(zn(z)) + '</option>').join('') + '</select>';
  const secs = M.SECTOR_ORDER.filter((s) => M.sectorCamps(D(), camp.zone, s).length);
  const secSel = '<select id="pick-sector" data-change="pickSector" aria-label="' + esc(L.sectorL) + '">' + secs.map((s) => '<option value="' + s + '"' + (s === camp.sector ? ' selected' : '') + '>' + esc(sn(s)) + '</option>').join('') + '</select>';
  const campSel = '<select id="pick-camp" data-change="pickCamp" aria-label="' + esc(L.campL) + '">' + M.sectorCamps(D(), camp.zone, camp.sector).map((c) => '<option value="' + c.id + '"' + (c.id === camp.id ? ' selected' : '') + '>' + esc(L.camp(c.no)) + '</option>').join('') + '</select>';
  const chk = [];
  for (let i = 0; i < 10; i++) chk.push(Object.assign({ i }, (camp.checklist && camp.checklist[M.ckKey(i)]) || { s: 'pending' }));
  const ids = M.tentIds(camp);
  if (ids.indexOf(S.tent) < 0) S.tent = ids[0];
  const sel = S.tent, selPct = M.tentPct(camp, sel), selParts = M.partsDone(M.tentParts(camp, sel)), selIssues = openIssuesAt(camp, sel);
  return '<main class="page"><div class="row between"><div class="row picker" style="gap:8px"><span style="display:flex;color:var(--blue-t)">' + IC.layers + '</span>' + zoneSel + '<span class="muted">›</span>' + secSel + '<span class="muted">›</span>' + campSel + '</div>' +
    '<div class="row"><a class="btn btn-plain" href="qr?camp=' + camp.id + '" target="_blank" rel="noopener">' + IC.grid + esc(L.printQr) + '</a><button type="button" class="btn btn-plain" data-act="exportChecklist">' + IC.download + esc(L.exportChecklist) + '</button></div></div>' +
    '<div class="split" style="align-items:flex-start">' +
    // checklist
    '<section class="panel" style="flex:4 1 420px;gap:10px" aria-label="' + esc(L.checklistTitle) + '"><div class="row between"><div><h2>' + esc(L.checklistTitle) + '</h2><div style="font-size:20px;font-weight:700;margin-top:4px">' + esc(L.completedOf(st.approved)) + ' <span class="small muted" style="font-weight:500">' + esc(L.completed) + '</span></div></div><span style="font-size:18px;font-weight:700;color:var(--green-t)">' + st.checkPct + '%</span></div>' +
    '<span class="bar"><span style="width:' + st.checkPct + '%;background:var(--green)"></span></span><div>' +
    chk.map((x) => {
      const on = x.s === 'approved', ret = x.s === 'returned';
      const right = on ? '<span class="small muted">' + esc(fmtWhen(x.at)) + '</span>' : ret ? '<span class="small" style="color:var(--red-t)">' + esc(L.returnedAt(fmtWhen(x.at).toLowerCase())) + '</span>' : '<span class="small muted">—</span>';
      return '<div class="check"><span class="box' + (on ? ' on' : ret ? ' ret' : '') + '" aria-hidden="true">' + (on ? '<span style="color:#052e22;display:flex">' + IC.tick + '</span>' : '') + '</span>' +
        '<span class="grow" style="flex:1 1 170px"><strong style="display:block;font-size:13px">' + esc(L.crit[x.i]) + '</strong><span class="xs muted">' + esc(L.criterion(String(x.i + 1).padStart(2, '0'))) + (x.by ? ' · ' + esc(pn(x.by)) : '') + '</span></span>' +
        '<span style="display:flex;color:' + (on ? 'var(--green)' : ret ? 'var(--red)' : 'var(--muted)') + '" title="' + esc(L.chk[x.s]) + '">' + (on ? IC.check : ret ? IC.ban : IC.glass) + '</span><span style="flex:0 0 150px;text-align:end">' + right + '</span>' +
        '<span class="row" style="gap:6px;flex:0 0 auto">' + (x.s === 'pending' ? '<button type="button" class="btn btn-sm" data-act="chk" data-id="' + x.i + '" data-v="approved">' + esc(L.approve) + '</button><button type="button" class="btn btn-sm btn-danger" data-act="chk" data-id="' + x.i + '" data-v="returned">' + esc(L.ret) + '</button>' : '<button type="button" class="btn btn-sm btn-plain" data-act="chk" data-id="' + x.i + '" data-v="pending">' + esc(L.undo) + '</button>') + '</span></div>';
    }).join('') + '</div><div class="row small muted" style="gap:14px;padding-top:6px"><span class="row" style="gap:4px;color:var(--green-t)">' + IC.check + esc(L.chk.approved) + '</span><span class="row" style="gap:4px">' + IC.glass + esc(L.chk.pending) + '</span><span class="row" style="gap:4px;color:var(--red-t)">' + IC.ban + esc(L.chk.returned) + '</span></div></section>' +
    // matrix
    '<section class="panel" style="flex:7 1 560px" aria-label="' + esc(L.matrix(L.camp(camp.no))) + '"><div class="row between" style="align-items:flex-start"><div class="stack"><div class="row" style="position:relative"><h2>' + esc(L.matrix(L.camp(camp.no))) + '</h2>' +
    '<button type="button" class="btn btn-sm" data-act="pop" data-id="tentF" aria-expanded="' + (S.pop === 'tentF') + '">' + IC.filter + esc(L.filter) + ((S.tentF.status.length + S.tentF.rate.length) ? ' <span class="count">' + (S.tentF.status.length + S.tentF.rate.length) + '</span>' : '') + '</button>' + (S.pop === 'tentF' ? tentFilterPop(camp, ids) : '') + '</div>' +
    '<div class="row small" style="gap:14px;font-weight:600"><span style="color:var(--green-t)">' + st.bands.v + ' ' + esc(L.verified) + '</span><span style="color:var(--amber-t)">' + st.bands.p + ' ' + esc(L.inProgress) + '</span><span class="soft">' + st.bands.n + ' ' + esc(L.pendingL) + '</span></div></div>' +
    '<div style="text-align:end"><div class="xs muted" style="font-weight:700;letter-spacing:.08em">' + esc(L.campReadiness) + '</div><div style="font-size:34px;font-weight:700;color:var(--blue)">' + round(st.pct) + '%</div><div class="xs muted">' + esc(L.readinessSub(st.checkPct, round(st.tentsPct))) + '</div></div></div>' +
    '<div class="row between" style="padding:12px 16px;border:1px solid var(--blue-line);border-radius:12px;background:#0a1c2e"><div><div style="font-size:16px;font-weight:600">' + esc(L.tentL('#' + sel)) + '</div><div class="small soft">' + esc(L.tentCardLine(selPct, selParts)) + (selIssues.length ? ' · <span style="color:var(--red-t)">' + esc(L.tentIssues(selIssues.length)) + '</span>' : '') + '</div></div>' +
    '<a class="btn btn-solid" href="#inspector">' + IC.cube + esc(L.openInspector) + '</a></div>' +
    '<div class="matrix">' + ids.filter((n) => tentPasses(camp, n)).map((n) => {
      const p = M.tentPct(camp, n), b = M.tentBand(p), flag = openIssuesAt(camp, n).length;
      return '<button type="button" class="tent ' + b + '" data-act="tent" data-id="' + n + '" aria-pressed="' + (n === sel) + '" aria-label="' + esc(L.tentAria(n, p)) + '"><span class="tn">' + n + '</span><span class="tp">' + p + '%</span>' +
        '<span class="bar" style="width:100%;height:3px"><span style="width:' + p + '%;background:' + (b === 'v' ? 'var(--green)' : b === 'p' ? 'var(--amber)' : 'var(--line2)') + '"></span></span>' + (flag ? '<span class="flag" title="' + esc(L.tentIssues(flag)) + '"></span>' : '') + '</button>';
    }).join('') + '</div></section></div></main>';
}

/* ================= INSPECTOR ================= */
// Isometric tent model (SVG). Points are in tent space: x along the length (0–10), y across (0–4), z up.
function iso(x, y, z) { return [136 + (x - y) * 26, 118 + (x + y) * 12 - z * 28]; }
const ptsStr = (list) => list.map((q) => iso(q[0], q[1], q[2]).map((v) => v.toFixed(1)).join(',')).join(' ');
// Marker anchors for components 1–9 (shell, lighting, carpet, sockets, AC, sleeping, luggage, fire safety, mosquito)
const ANCHORS = [[0, 4, 2.6], [7, 2, 3.4], [4.5, 2.6, 0.2], [6.5, 4, 0.7], [5, 2, 3.6], [3, 1.6, 0.4], [6.2, 1.4, 0.4], [10, 1.2, 1.1], [1.3, 2, 3.1]];
function tentModel(states, cut, zoom) {
  const L = 10, W = 4, h = 2, r = 3.4;
  const face = (list, cls) => '<polygon class="tm ' + cls + '" points="' + ptsStr(list) + '"/>';
  let g = '';
  // floor + carpet grid
  g += face([[0, 0, 0], [L, 0, 0], [L, W, 0], [0, W, 0]], 'floor');
  for (let x = 1; x < L; x++) g += '<polyline class="tm grid" points="' + ptsStr([[x, 0, 0], [x, W, 0]]) + '"/>';
  // back walls and roof (always), interior when cut away
  g += face([[0, 0, 0], [L, 0, 0], [L, 0, h], [0, 0, h]], 'wall');
  g += face([[0, 0, 0], [0, W, 0], [0, W, h], [0, W / 2, r], [0, 0, h]], 'wall');
  g += face([[0, 0, h], [L, 0, h], [L, W / 2, r], [0, W / 2, r]], 'roof');
  if (cut) {
    for (let x = 0.6; x < L - 0.4; x += 0.9) for (const y of [0.5, 3.0]) {
      g += face([[x, y, 0.35], [x + 0.6, y, 0.35], [x + 0.6, y + 0.5, 0.35], [x, y + 0.5, 0.35]], 'bed');
    }
    [[1.2, 0.05], [5, 0.05], [8.6, 0.05]].forEach(([x, y]) => { g += face([[x, y, 1.1], [x + 1.4, y, 1.1], [x + 1.4, y, 1.7], [x, y, 1.7]], 'ac' + (states[4].state === 'issue' ? ' bad' : '')); });
    g += '<polyline class="tm lamp" points="' + ptsStr([[0.5, W / 2, r - 0.15], [L - 0.5, W / 2, r - 0.15]]) + '"/>';
  } else {
    g += face([[0, W, 0], [L, W, 0], [L, W, h], [0, W, h]], 'wall front');
    g += face([[0, W, h], [L, W, h], [L, W / 2, r], [0, W / 2, r]], 'roof front');
  }
  g += face([[L, 0, 0], [L, W, 0], [L, W, h], [L, W / 2, r], [L, 0, h]], 'wall end');
  for (let x = 0; x <= L; x += 2.5) g += '<polyline class="tm rib" points="' + ptsStr([[x, 0, h], [x, W / 2, r], [x, W, h]]) + '"/>';
  const vb = [0, 0, 420, 320].map((v, i) => (i < 2 ? v + (i === 0 ? 210 : 160) * (1 - 1 / zoom) : v / zoom));
  return '<svg role="img" viewBox="' + vb.map((v) => v.toFixed(1)).join(' ') + '" class="tent3d">' + g + '</svg>';
}
const STATE_TONE = { done: 'g', progress: 'a', issue: 'r', pending: 'n' };
function inspector() {
  const camp = currentCamp();
  if (!camp) return '<main class="page"></main>';
  const n = M.tentIds(camp).indexOf(S.tent) >= 0 ? S.tent : M.tentIds(camp)[0];
  const info = M.tentInfo(camp, n);
  const st = M.componentStates(D(), camp, n);
  const pct = M.tentPct(camp, n);
  if (S.partFor !== camp.id + n) { S.partFor = camp.id + n; const iss = st.find((x) => x.state === 'issue'); S.part = iss ? iss.k : 0; S.cdraft = undefined; }
  const tz = S.tzoom || 1;
  const sel = st[S.part] || st[0];
  const anyIssue = st.find((x) => x.state === 'issue');
  const chip = anyIssue || sel;
  const status = pct >= 100 ? ['done', L.compSt.done, 'p-green'] : pct > 0 ? ['progress', L.compSt.progress, 'p-amber'] : ['pending', L.compSt.pending, 'p-grey'];
  const note = (k) => tx(info.notes[M.COMPONENTS[k]]) || L.running[k](st[k].pct);
  const running = st.filter((x) => x.state === 'progress' || x.state === 'issue');
  const stLabel = (x) => '<span class="cst ' + STATE_TONE[x.state] + '">' + ({ done: IC.check, progress: IC.clock, issue: IC.tri, pending: IC.glass })[x.state] + esc(L.compSt[x.state]) + '</span>';
  const vb = M.tentIds(camp);
  const ring = (v, r, color, w) => '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-dasharray="' + (v / 100 * 2 * Math.PI * r).toFixed(1) + ' 999"/>';
  const editor = '<div class="sub stack" style="gap:10px"><div class="row between"><strong>' + (sel.k + 1) + '. ' + esc(L.parts[sel.k]) + '</strong>' + stLabel(sel) + '</div>' +
    (sel.issue ? '<button type="button" class="link" data-act="openIssue" data-id="' + sel.issue.id + '">' + IC.tri + esc(sel.issue.id + ' · ' + tx(sel.issue.title)) + '</button>' : '') +
    '<div class="row" style="gap:10px"><input type="range" min="0" max="100" step="5" id="comp-pct" data-cpct="1" value="' + (S.cdraft !== undefined ? S.cdraft : sel.pct) + '" style="flex:1" aria-label="' + esc(L.progressPct) + '"><strong id="comp-pct-v" style="width:44px;text-align:end">' + (S.cdraft !== undefined ? S.cdraft : sel.pct) + '%</strong></div>' +
    '<div class="row" style="gap:6px"><button type="button" class="btn btn-sm btn-plain" data-act="compSet" data-id="0">' + esc(L.compSt.pending) + '</button><button type="button" class="btn btn-sm btn-plain" data-act="compSet" data-id="50">50%</button><button type="button" class="btn btn-sm btn-plain" data-act="compSet" data-id="100">' + esc(L.compSt.done) + '</button>' +
    '<button type="button" class="btn btn-sm btn-solid" data-act="compSave" style="margin-inline-start:auto">' + esc(L.saveComp) + '</button></div></div>';
  return '<main class="page" style="max-width:1500px"><div class="row between"><div class="row" style="gap:12px"><span class="ticon">' + IC.cube + '</span><div><h1>' + esc(L.tentL(t3(n))) + '</h1><span class="small muted">' + esc(L.tentSub(camp.no, zn(camp.zone), info.pkg, 1447)) + '</span></div></div>' +
    '<div class="row"><span class="pill ' + status[2] + '">' + IC.clock + esc(status[1] + ' · ' + pct + '%') + '</span><a class="x" href="#camps" aria-label="' + esc(L.close) + '">' + IC.x + '</a></div></div>' +
    '<div class="split"><section class="panel stage3d" style="flex:6 1 520px" aria-label="3D">' +
    '<div class="pilg">' + IC.users + '<strong>' + info.pilgrims + '</strong><span class="small muted">' + esc(L.pilgrims) + '</span></div>' +
    '<div class="stage" dir="ltr">' + tentModel(st, !!S.cut, tz) +
    st.map((x) => { const q = iso.apply(null, ANCHORS[x.k]); const zx = 210 + (q[0] - 210) * tz, zy = 160 + (q[1] - 160) * tz; return '<button type="button" class="mk ' + STATE_TONE[x.state] + (S.part === x.k ? ' on' : '') + '" data-act="part" data-id="' + x.k + '" style="left:' + (zx / 4.2).toFixed(1) + '%;top:' + (zy / 3.2).toFixed(1) + '%" aria-label="' + esc(L.compAria(x.k + 1, L.parts[x.k], L.compSt[x.state])) + '">' + (x.k + 1) + '</button>'; }).join('') + '</div>' +
    '<div class="row between"><button type="button" class="chipline' + (chip.state === 'issue' ? ' bad' : '') + '" data-act="' + (chip.issue ? 'openIssue' : 'part') + '" data-id="' + (chip.issue ? chip.issue.id : chip.k) + '">' + (chip.state === 'issue' ? IC.tri : '') + esc(L.parts[chip.k]) + IC.right + '</button>' +
    '<div class="row" style="gap:6px"><button type="button" class="btn btn-sm btn-plain" data-act="tzoom" data-id="-1" aria-label="' + esc(L.zoomOut) + '">−</button><button type="button" class="btn btn-sm btn-plain" data-act="tzoom" data-id="1" aria-label="' + esc(L.zoomIn) + '">+</button><button type="button" class="chipbtn" data-act="cut" aria-pressed="' + !!S.cut + '">' + esc(L.cutaway) + '</button></div></div></section>' +
    '<div style="flex:4 1 380px;min-width:0;display:flex;flex-direction:column;gap:14px">' +
    '<section class="panel facts"><div><span class="xs muted">' + esc(L.contractor) + '</span><strong>' + esc(info.contractor) + '</strong></div><div><span class="xs muted">' + esc(L.tentType) + '</span><strong>' + esc(L.ttypes[info.type] || info.type) + '</strong></div><div><span class="xs muted">' + esc(L.packageL) + '</span><strong>' + esc(L.pkgName(info.pkg)) + '</strong></div></section>' +
    '<section class="panel" style="gap:12px"><div class="row" style="gap:20px;align-items:center"><svg viewBox="0 0 120 120" width="120" height="120" style="transform:rotate(-90deg)" aria-hidden="true"><circle cx="60" cy="60" r="50" fill="none" stroke="#1c2740" stroke-width="10"/>' + ring(pct, 50, '#38bdf8', 10) + '<circle cx="60" cy="60" r="38" fill="none" stroke="#1c2740" stroke-width="4"/>' + ring(info.plan, 38, '#818cf8', 4) + '</svg>' +
    '<div class="stack" style="gap:6px"><strong style="font-size:30px;line-height:1">' + pct + '%</strong><span style="font-weight:600">' + esc(L.compPlan) + '</span><div class="row" style="gap:18px"><div class="stack" style="gap:0"><span class="xs muted">' + esc(L.planL) + '</span><strong style="font-size:20px;color:#a5b4fc">' + info.plan + '%</strong></div><div class="stack" style="gap:0"><span class="xs muted">' + esc(L.pilgrims) + '</span><strong style="font-size:20px">' + info.pilgrims + '</strong></div></div>' +
    (pct < info.plan ? '<span class="small" style="color:var(--amber-t)">' + esc(L.behindPlan(info.plan - pct)) + '</span>' : '') + '</div></div>' +
    '<span class="xs muted" style="font-weight:700;letter-spacing:.08em">' + esc(L.runningNow) + '</span>' +
    (running.length ? running.map((x) => '<button type="button" class="runrow' + (x.state === 'issue' ? ' bad' : '') + '" data-act="part" data-id="' + x.k + '"><span class="dotc ' + STATE_TONE[x.state] + '"></span><span class="grow">' + esc(note(x.k)) + '</span><strong>' + x.pct + '%</strong></button>').join('') : '<span class="small muted">' + esc(L.nothingRunning) + '</span>') + '</section>' +
    '<section class="panel" style="gap:6px"><div class="row between"><h2>' + esc(L.compTitle) + '</h2><span class="xs muted">' + esc(L.compHint) + '</span></div>' +
    st.map((x) => '<button type="button" class="comprow' + (S.part === x.k ? ' on' : '') + (x.state === 'issue' ? ' bad' : '') + '" data-act="part" data-id="' + x.k + '"><span class="muted" style="width:18px">' + (x.k + 1) + '</span><span class="grow">' + esc(L.parts[x.k]) + '</span>' + stLabel(x) + '</button>' + (S.part === x.k ? editor : '')).join('') + '</section></div></div>' +
    '<footer class="panel" style="flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:space-between;padding:14px 20px"><span class="muted small">' + esc(info.at ? L.lastUpdate(fmtWhen(info.at), pn(info.by)) : L.noUpdate) + '</span><div class="row" style="gap:10px"><button type="button" class="btn btn-plain" data-act="exportTent">' + IC.download + esc(L.exportReport) + '</button>' +
    '<a class="btn btn-solid" href="#camps">' + IC.tick + esc(L.okay) + '</a></div></footer></main>';
}

/* ================= QMS BOARD ================= */
function qms() {
  const zones = scope();
  const list = Object.values(D().issues).filter((i) => inScope(i.zone) && (S.qmsF.zone === 'all' || i.zone === S.qmsF.zone) && (S.qmsF.sev === 'all' || i.sev === S.qmsF.sev));
  const colColor = { open: 'var(--amber)', assigned: 'var(--blue-t)', progress: 'var(--blue-t)', closed: 'var(--green-t)' };
  const chips = (key, opts) => '<div class="row" style="gap:6px">' + opts.map((o) => '<button type="button" class="chipbtn" data-act="qmsF" data-k="' + key + '" data-id="' + o[0] + '" aria-pressed="' + (S.qmsF[key] === o[0]) + '">' + esc(o[1]) + '</button>').join('') + '</div>';
  const nf = (S.qmsF.zone !== 'all') + (S.qmsF.sev !== 'all');
  return '<main class="page"><div class="row between"><div class="row" style="align-items:baseline"><h1>' + esc(L.qmsTitle) + '</h1><span class="small muted">' + esc(L.qmsSub) + '</span></div>' +
    '<div style="position:relative"><button type="button" class="btn btn-plain" data-act="pop" data-id="qmsF" aria-expanded="' + (S.pop === 'qmsF') + '">' + IC.filter + esc(L.filter) + (nf ? ' <span class="count">' + nf + '</span>' : '') + '</button>' +
    (S.pop === 'qmsF' ? '<div class="popover" style="top:46px;inset-inline-end:0" role="dialog" aria-label="' + esc(L.filter) + '"><span class="xs muted" style="font-weight:700">' + esc(L.zoneL) + '</span>' + chips('zone', [['all', L.all]].concat(zones.map((z) => [z, zn(z)]))) +
      '<span class="xs muted" style="font-weight:700;margin-top:6px">' + esc(L.sev.critical + ' / ' + L.sev.high + ' / ' + L.sev.medium) + '</span>' + chips('sev', [['all', L.all], ['critical', L.sev.critical], ['high', L.sev.high], ['medium', L.sev.medium]]) +
      '<div class="row between" style="margin-top:6px"><button type="button" class="link" data-act="qmsFReset">' + esc(L.resetAll) + '</button></div></div>' : '') + '</div></div>' +
    '<div class="board">' + M.ISSUE_FLOW.map((st) => {
      const cards = list.filter((i) => i.status === st).sort(M.sortBySevThenNew);
      return '<section class="col" aria-label="' + esc(L.istatus[st]) + '"><div class="colhead"><h2 style="color:' + colColor[st] + '">' + esc(L.istatus[st]) + '</h2><span class="count">' + cards.length + '</span></div>' +
        (cards.length ? cards.map(issueCard).join('') : '<span class="small muted" style="padding:4px">' + esc(L.emptyCol) + '</span>') + '</section>';
    }).join('') + '</div></main>';
}
function issueCard(i) {
  return '<button type="button" class="issue" data-act="openIssue" data-id="' + i.id + '"><span class="photo' + (i.photo ? ' has' : '') + '">' + (i.photo ? '<img src="' + esc(i.photo) + '" alt="" loading="lazy">' : esc(L.fieldPhoto)) + '</span>' +
    '<span class="grow stack" style="gap:6px;min-width:0"><span class="ihead"><span class="xs muted">' + i.id + ' · <span style="color:var(--blue-t)">' + IC.spark + '</span> ' + esc(L.cat[i.cat]) + '</span>' + sevIcon(i.sev) + '</span>' +
    '<strong style="font-size:13px">' + esc(tx(i.title)) + '</strong><span class="loc"><span style="color:var(--blue-t);display:flex">' + IC.pin + '</span><span class="stack" style="gap:0"><strong>' + esc(L.tentL(t3(i.tent))) + '</strong><span class="xs muted">' + esc(L.locZSC(zn(i.zone), sn(i.sector), i.camp)) + '</span></span></span>' +
    (i.blocked ? '<span class="reason"><span style="display:flex">' + IC.ban + '</span><span>' + esc(i.blocked.reason) + '</span></span>' : '') +
    '<span class="row between small muted">' + avatar(i.owner) + '<span class="row" style="gap:4px">' + IC.clock + fmtAge(now() - i.createdAt) + '</span></span></span></button>';
}
function issueModal(m) {
  const i = D().issues[m.id];
  if (!i) return '';
  const f = m.form;
  const tasks = Object.values(D().tasks).filter((t) => t.issue === i.id);
  const stIcons = { open: IC.minus, assigned: IC.user, progress: IC.clock, closed: IC.check };
  return '<div class="modal mid" role="dialog" aria-modal="true" aria-labelledby="mh"><div class="mhead"><div class="row small"><span class="muted">' + i.id + '</span><span class="row" style="gap:4px;color:var(--blue-t)">' + stIcons[i.status] + esc(L.istatus[i.status]) + '</span><span class="row" style="gap:4px">' + sevIcon(i.sev) + esc(L.sev[i.sev]) + '</span></div><button type="button" class="x" data-act="closeModal" aria-label="' + esc(L.close) + '">' + IC.x + '</button></div>' +
    '<div class="mbody"><div class="row" style="align-items:flex-start;gap:20px"><div class="stack" style="flex:0 1 220px"><div class="photo' + (i.photo ? ' has' : '') + '" style="width:220px;height:200px;flex:none">' + (i.photo ? '<img src="' + esc(i.photo) + '" alt="' + esc(tx(i.title)) + '">' : esc(L.fieldPhoto)) + '</div><span class="xs muted row" style="gap:4px"><span style="color:var(--blue-t)">' + IC.spark + '</span>' + esc(i.source === 'support' ? L.fromTicket(i.ticket) : i.ai ? L.aiConf(round(i.ai * 100)) : L.fromField) + '</span></div>' +
    '<div class="grow stack" style="flex:1 1 320px;gap:12px"><div><h2 id="mh" style="font-size:20px">' + esc(tx(i.title)) + '</h2><span class="small muted">' + esc(L.cat[i.cat]) + '</span></div>' +
    '<div class="sub" style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;background:var(--sel)"><div class="stack" style="gap:2px"><span class="xs muted">' + esc(L.zoneL) + '</span><strong>' + esc(zn(i.zone)) + '</strong></div><div class="stack" style="gap:2px"><span class="xs muted">' + esc(L.sectorL) + '</span><strong>' + esc(sn(i.sector)) + '</strong></div>' +
    '<div class="stack" style="gap:2px"><span class="xs muted">' + esc(L.campL) + '</span><button type="button" class="link" data-act="gotoCamp" data-id="' + M.campId(i.zone, i.sector, i.camp) + '" data-tent="' + i.tent + '">' + esc(L.camp(i.camp)) + '</button></div><div class="stack" style="gap:2px"><span class="xs muted">' + esc(L.tentLL) + '</span><strong style="font-size:18px">' + t3(i.tent) + '</strong></div></div>' +
    '<div class="stack" style="gap:4px"><span class="xs muted">' + esc(L.descL) + '</span><span dir="auto">' + esc(tx(i.desc)) + '</span></div>' +
    (i.blocked ? '<div class="banner warn" style="border-color:var(--red-line);background:var(--red-bg);color:var(--red-t)"><span style="display:flex">' + IC.ban + '</span><span><strong>' + esc(L.tst.blocked + ' · ' + pn(i.blocked.by)) + '</strong> — ' + esc(i.blocked.reason) + '</span></div>' : '') +
    '<div class="grid2" style="grid-template-columns:repeat(3,1fr)"><label class="f">' + esc(L.ownerL) + '<select id="iss-owner" data-change="issueOwner"><option value="">' + esc(L.unassigned) + '</option>' + Object.keys(M.PEOPLE).map((p) => '<option value="' + p + '"' + (f.owner === p ? ' selected' : '') + '>' + esc(pn(p) + ' · ' + L.proles[M.PEOPLE[p].role]) + '</option>').join('') + '</select></label>' +
    '<div class="stack" style="gap:6px"><span class="xs muted">' + esc(L.reportedL) + '</span><strong>' + esc(fmtWhen(i.createdAt)) + '</strong></div><div class="stack" style="gap:6px"><span class="xs muted">' + esc(L.ageL) + '</span><strong>' + fmtAge(now() - i.createdAt) + '</strong></div></div>' +
    '<div class="stack"><span class="xs muted">' + esc(L.updateStatus) + '</span><div class="steps">' + M.ISSUE_FLOW.map((s) => '<button type="button" data-act="issueStatus" data-id="' + s + '" aria-pressed="' + (f.status === s) + '">' + stIcons[s] + esc(L.istatus[s]) + '</button>').join('') + '</div>' + (m.err ? '<span class="err">' + esc(m.err) + '</span>' : '') + '</div>' +
    (tasks.length ? '<div class="stack"><span class="xs muted">' + esc(L.linkedTask) + '</span>' + tasks.map((t) => '<button type="button" class="link" data-act="openTask" data-id="' + t.id + '">' + t.id + ' · ' + esc(tx(t.title)) + ' · ' + esc(L.tstatus[t.status]) + '</button>').join('') + '</div>' : '') +
    historyList(i.log) + '</div></div></div>' +
    '<div class="mfoot"><span></span><div class="row"><button type="button" class="btn btn-plain" data-act="closeModal">' + esc(L.close) + '</button><button type="button" class="btn btn-solid" data-act="saveIssue">' + esc(L.save) + '</button></div></div></div>';
}
function evText(ev) {
  const [k, v] = String(ev).split(':');
  if (k === 'status') return L.ev.status(L.istatus[v] || L.tstatus[v] || v);
  if (k === 'owner') return L.ev.owner(pn(v));
  if (k === 'assignee') return L.ev.assignee(v ? pn(v) : L.unassigned);
  if (k === 'tent') { const [n, s] = v.split('='); return L.ev.tent(n, L.tst[s] || s); }
  return L.ev[k] || ev;
}
function historyList(log) {
  if (!log || !log.length) return '';
  return '<details><summary class="small muted" style="cursor:pointer">' + esc(L.history) + ' (' + log.length + ')</summary><div class="stack" style="margin-top:8px">' +
    log.slice().reverse().map((e) => '<div class="row small" style="gap:10px"><span class="muted" style="flex:0 0 130px">' + esc(fmtWhen(e.at)) + '</span><span>' + esc(evText(e.ev)) + '</span><span class="muted">· ' + esc(pn(e.by)) + '</span></div>').join('') + '</div></details>';
}

/* ================= TASKS ================= */
function taskVisible(t) {
  if (!inScope(t.zone)) return false;
  if (S.taskF.zone !== 'all' && t.zone !== S.taskF.zone) return false;
  if (S.taskF.prio !== 'all' && t.prio !== S.taskF.prio) return false;
  if (S.taskF.who !== 'all' && t.assignee !== S.taskF.who) return false;
  const q = (S.drafts['task-search'] || '').trim().toLowerCase();
  if (!q) return true;
  return [t.id, t.title.en, t.title.ar, typeof t.title === 'string' ? t.title : '', L.camp(t.camp), String(t.tent || ''), pn(t.assignee)].join(' ').toLowerCase().indexOf(q) >= 0;
}
function slaText(t) {
  if (t.status === 'done') return L.slaLine(t.slaH, (t.doneAt || 0) <= M.taskDue(t) ? L.metSla : L.missedSla);
  return L.slaLine(t.slaH, dueText(M.taskDue(t)));
}
function taskCard(t) {
  const pace = M.taskPace(t, now()), tone = M.paceTone(pace);
  const hot = t.prio === 'critical' && t.status !== 'done';
  return '<button type="button" class="task' + (hot ? ' hot' : '') + '" data-act="openTask" data-id="' + t.id + '"><span class="row between"><span class="xs muted">' + t.id + (t.issue ? ' · <span style="color:var(--blue-t)">' + t.issue + '</span>' : '') + '</span>' + prioIcon(t.prio) + '</span>' +
    '<strong style="font-size:14px">' + esc(tx(t.title)) + '</strong><span class="desc">' + esc(tx(t.desc)) + '</span>' +
    '<span class="loc"><span style="color:var(--blue-t);display:flex">' + IC.pin + '</span><strong class="grow">' + esc(L.campTent(t.camp, t3(t.tent))) + '</strong><span class="xs muted">' + esc(zn(t.zone)) + '</span></span>' +
    (t.status === 'blocked' && t.reason ? '<span class="reason"><span style="display:flex">' + IC.ban + '</span><span>' + esc(tx(t.reason)) + '</span></span>' : '') +
    '<span class="row small" style="gap:8px">' + avatar(t.assignee) + (t.assignee ? '<strong>' + esc(pn(t.assignee)) + '</strong><span class="muted">' + esc(L.proles[M.PEOPLE[t.assignee].role]) + '</span>' : '<span class="muted">' + esc(L.unassigned) + '</span>') + '</span>' +
    '<span class="row between xs" style="border-top:1px solid var(--row);padding-top:8px"><span class="row muted" style="gap:4px">' + IC.clock + esc(slaText(t)) + '</span><span style="font-weight:700;color:var(--' + tone + (tone === 'grey' ? ')' : '-t)') + '">' + esc(L.pace[pace]) + '</span></span></button>';
}
function tasks() {
  const list = Object.values(D().tasks).filter(taskVisible);
  const total = Object.values(D().tasks).filter((t) => inScope(t.zone)).length;
  const col = { opened: [IC.minus, 'var(--blue-t)'], progress: [IC.clock, 'var(--amber)'], blocked: [IC.ban, 'var(--red)'], done: [IC.check, 'var(--green)'] };
  const sel = (key, opts) => '<label class="f">' + opts.label + '<select data-change="taskF" data-k="' + key + '">' + opts.items.map((o) => '<option value="' + o[0] + '"' + (S.taskF[key] === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select></label>';
  const nf = ['zone', 'prio', 'who'].filter((k) => S.taskF[k] !== 'all').length;
  return '<main class="page"><div class="row between"><div class="row" style="align-items:baseline"><h1>' + esc(L.tmTitle) + '</h1><span class="small muted">' + esc(L.tmSub(total)) + '</span></div><div class="row">' +
    '<button type="button" class="btn btn-plain" data-act="import"' + (isGM() ? '' : ' disabled title="' + esc(L.gmOnlyShort) + '"') + '>' + IC.upload + esc(L.importQQ) + '</button>' +
    '<button type="button" class="btn btn-solid" data-act="newTask"' + (isGM() ? '' : ' disabled title="' + esc(L.gmOnlyShort) + '"') + '>' + IC.plus + esc(L.newTask) + '</button></div></div>' +
    '<div class="row"><div style="position:relative;flex:0 1 320px"><span class="muted" style="position:absolute;top:12px;inset-inline-start:12px;display:flex">' + IC.search + '</span><input type="search" id="task-search" data-draft="1" data-rerender="1" placeholder="' + esc(L.search) + '" aria-label="' + esc(L.search) + '" value="' + esc(draft('task-search')) + '" style="padding-inline-start:34px"></div>' +
    '<div style="position:relative"><button type="button" class="btn btn-plain" data-act="pop" data-id="taskF" aria-expanded="' + (S.pop === 'taskF') + '">' + IC.filter + esc(L.filter) + (nf ? ' <span class="count">' + nf + '</span>' : '') + '</button>' +
    (S.pop === 'taskF' ? '<div class="popover" style="top:46px;inset-inline-start:0;width:280px" role="dialog" aria-label="' + esc(L.filter) + '">' +
      sel('zone', { label: L.zoneL, items: [['all', L.all]].concat(scope().map((z) => [z, zn(z)])) }) +
      sel('prio', { label: L.prioL, items: [['all', L.all]].concat(['critical', 'high', 'medium', 'low'].map((p) => [p, L.prio[p]])) }) +
      sel('who', { label: L.assigneeL, items: [['all', L.all]].concat(Object.keys(M.PEOPLE).map((p) => [p, pn(p)])) }) +
      '<button type="button" class="link" data-act="taskFReset">' + esc(L.resetAll) + '</button></div>' : '') + '</div></div>' +
    '<div class="board">' + M.TASK_FLOW.map((st) => {
      const cards = list.filter((t) => t.status === st).sort((a, b) => (st === 'done' ? (b.doneAt || 0) - (a.doneAt || 0) : (M.SEV_ORDER[a.prio] - M.SEV_ORDER[b.prio]) || M.taskDue(a) - M.taskDue(b)));
      return '<section class="col" aria-label="' + esc(L.tstatus[st]) + '"><div class="colhead"><h2 style="color:' + col[st][1] + '"><span style="display:flex">' + col[st][0] + '</span>' + esc(L.tstatus[st]) + '</h2><span class="count">' + cards.length + '</span></div>' +
        (cards.length ? cards.map(taskCard).join('') : '<span class="small muted" style="padding:4px">' + esc(L.emptyCol) + '</span>') + '</section>';
    }).join('') + '</div></main>';
}
function tentLine(t, x) {
  if (x.s === 'done') return '<span style="color:var(--green-t)">' + esc(L.doneAgo(dur(now() - (x.at || now())))) + '</span>';
  if (x.s === 'pending') return '<span class="muted">' + esc(L.notStarted) + '</span>';
  if (x.s === 'blocked') return '<span style="color:var(--red-t)">' + esc(L.tst.blocked) + '</span>';
  const due = x.due || M.taskDue(t);
  return '<span style="color:' + (due < now() ? 'var(--amber-t)' : 'var(--soft)') + '">' + esc(dueText(due)) + '</span>';
}
function taskModal(m) {
  const t = D().tasks[m.id];
  if (!t) return '';
  const tents = M.taskTents(t), c = M.tentCounts(t);
  const stCol = { opened: 'var(--blue-t)', progress: 'var(--amber-t)', blocked: 'var(--red-t)', done: 'var(--green-t)' };
  const icon = { done: [IC.check, 'var(--green)'], progress: [IC.clock, 'var(--blue-t)'], delayed: [IC.tri, 'var(--amber)'], blocked: [IC.ban, 'var(--red)'], pending: [IC.glass, 'var(--muted)'] };
  const rail = [['tents', IC.grid, L.tentsTab], ['details', IC.info, L.detailsTab], ['history', IC.hist, L.historyTab]];
  let body = '';
  if (m.view === 'tents') {
    const sel = tents.find((x) => x.n === m.tent);
    body = '<div class="row between"><div><h2 style="font-size:20px">' + esc(L.tentResp) + '</h2><span class="small muted">' + esc(L.tentRespSub(t.assignee ? pn(t.assignee) + ' · ' + L.proles[M.PEOPLE[t.assignee].role] : L.unassigned, t.camp, tents.length)) + '</span></div>' +
      '<div class="row small" style="gap:12px">' + M.TENT_STATES.map((s) => '<span class="row" style="gap:4px"><span style="display:flex;color:' + icon[s][1] + '">' + icon[s][0] + '</span>' + (c[s] || 0) + ' ' + esc(L.tst[s]) + '</span>').join('') + '</div></div>' +
      '<span class="small muted">' + esc(L.tentsHint) + '</span><div class="tiles">' + tents.map((x) => '<button type="button" class="ttile ' + x.s + '" data-act="taskTent" data-id="' + x.n + '" aria-pressed="' + (m.tent === x.n) + '"><span class="row between"><strong style="font-size:15px">' + esc(L.tentL(t3(x.n))) + '</strong><span style="display:flex;color:' + icon[x.s][1] + '" title="' + esc(L.tst[x.s]) + '">' + icon[x.s][0] + '</span></span>' +
        '<span class="xs muted">' + esc(L.slaL + ' ' + L.ageH(t.slaH)) + '</span><span class="xs">' + tentLine(t, x) + '</span><span class="bar" style="height:3px"><span style="width:' + (x.s === 'done' ? 100 : x.pct || 0) + '%;background:' + icon[x.s][1] + '"></span></span></button>').join('') + '</div>' +
      (sel ? tentEditor(t, sel, m) : '');
  } else if (m.view === 'details') {
    const f = m.form;
    body = '<div class="stack" style="gap:4px"><h2 style="font-size:20px">' + esc(tx(t.title)) + '</h2><span dir="auto" class="soft">' + esc(tx(t.desc)) + '</span></div>' +
      '<div class="sub" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px"><div class="stack" style="gap:2px"><span class="xs muted">' + esc(L.zoneL + ' / ' + L.sectorL) + '</span><strong>' + esc(zn(t.zone) + ' › ' + sn(t.sector)) + '</strong></div><div class="stack" style="gap:2px"><span class="xs muted">' + esc(L.campL) + '</span><button type="button" class="link" data-act="gotoCamp" data-id="' + M.campId(t.zone, t.sector, t.camp) + '" data-tent="' + (t.tent || '') + '">' + esc(L.campTent(t.camp, t3(t.tent))) + '</button></div>' +
      '<div class="stack" style="gap:2px"><span class="xs muted">' + esc(L.slaL) + '</span><strong>' + esc(slaText(t)) + '</strong></div><div class="stack" style="gap:2px"><span class="xs muted">' + esc(L.createdL) + '</span><strong>' + esc(fmtWhen(t.createdAt)) + '</strong></div><div class="stack" style="gap:2px"><span class="xs muted">' + esc(L.dueAt) + '</span><strong>' + esc(fmtWhen(M.taskDue(t))) + '</strong></div>' +
      (t.issue ? '<div class="stack" style="gap:2px"><span class="xs muted">QMS</span><button type="button" class="link" data-act="openIssue" data-id="' + t.issue + '">' + esc(t.issue) + '</button></div>' : '') + '</div>' +
      '<div class="grid2"><label class="f">' + esc(L.assigneeL) + '<select data-change="taskAssignee"><option value="">' + esc(L.unassigned) + '</option>' + Object.keys(M.PEOPLE).map((p) => '<option value="' + p + '"' + (t.assignee === p ? ' selected' : '') + '>' + esc(pn(p) + ' · ' + L.proles[M.PEOPLE[p].role]) + '</option>').join('') + '</select></label>' +
      '<div class="stack" style="gap:6px"><span class="xs muted">' + esc(L.prioL) + '</span><span class="row" style="gap:6px">' + prioIcon(t.prio) + esc(L.prio[t.prio]) + '</span></div></div>' +
      '<div class="stack"><span class="xs muted">' + esc(L.changeStatus) + '</span><div class="steps">' + M.TASK_FLOW.map((s) => '<button type="button" data-act="taskStatusPick" data-id="' + s + '" aria-pressed="' + (f.status === s) + '">' + esc(L.tstatus[s]) + '</button>').join('') + '</div>' +
      (f.status === 'blocked' ? '<label class="f" style="margin-top:6px">' + esc(L.blockedReasonL) + '<textarea id="task-reason" data-mf="reason" placeholder="' + esc(L.blockedPh) + '">' + esc(f.reason) + '</textarea></label>' : '') +
      (m.err ? '<span class="err">' + esc(m.err) + '</span>' : '') + '<div><button type="button" class="btn btn-solid btn-sm" data-act="taskStatusApply"' + (f.status === t.status && f.status !== 'blocked' ? ' disabled' : '') + '>' + esc(L.applyStatus) + '</button></div></div>';
  } else {
    body = '<h2>' + esc(L.history) + '</h2><div class="stack">' + (t.log || []).slice().reverse().map((e) => '<div class="row small" style="gap:10px;border-top:1px solid var(--row);padding-top:6px"><span class="muted" style="flex:0 0 140px">' + esc(fmtWhen(e.at)) + '</span><span class="grow">' + esc(evText(e.ev)) + '</span><span class="muted">' + esc(pn(e.by)) + '</span></div>').join('') + '</div>';
  }
  return '<div class="modal wide" role="dialog" aria-modal="true" aria-label="' + esc(t.id + ' ' + tx(t.title)) + '"><div class="mhead"><div class="row small"><span class="muted">' + t.id + '</span><span style="font-weight:600;color:' + stCol[t.status] + '">' + esc(L.tstatus[t.status]) + '</span><span class="row" style="gap:4px">' + prioIcon(t.prio) + esc(L.prioP(L.prio[t.prio])) + '</span><strong>' + esc(tx(t.title)) + '</strong></div><button type="button" class="x" data-act="closeModal" aria-label="' + esc(L.close) + '">' + IC.x + '</button></div>' +
    '<div style="display:flex;min-height:420px"><nav class="rail" aria-label="' + esc(t.id) + '">' + rail.map((r) => '<button type="button" data-act="taskView" data-id="' + r[0] + '" aria-pressed="' + (m.view === r[0]) + '" title="' + esc(r[2]) + '" aria-label="' + esc(r[2]) + '">' + r[1] + '</button>').join('') + '</nav><div class="mbody grow">' + body + '</div></div></div>';
}
function tentEditor(t, x, m) {
  const f = m.tf;
  return '<div class="sub stack" style="gap:10px;border-color:' + (x.s === 'delayed' ? 'var(--amber-line)' : x.s === 'blocked' ? 'var(--red-line)' : 'var(--line2)') + '"><div class="row between"><strong style="font-size:15px">' + esc(L.tentL(t3(x.n))) + '</strong><span class="small">' + esc(L.tst[x.s]) + ' · ' + esc(L.slaL + ' ' + L.ageH(t.slaH)) + ' · ' + tentLine(t, x) + '</span></div>' +
    (x.reason ? '<div class="stack" style="gap:2px"><span class="xs muted">' + esc(L.reasonL) + '</span><span>' + esc(tx(x.reason)) + '</span><span class="xs muted">' + esc(L.pctDone(x.pct || 0)) + '</span></div>' : '') +
    '<span class="xs muted">' + esc(L.setTent) + '</span><div class="steps" style="flex-wrap:wrap">' + M.TENT_STATES.map((s) => '<button type="button" data-act="tentState" data-id="' + s + '" aria-pressed="' + (f.s === s) + '">' + esc(L.tst[s]) + '</button>').join('') + '</div>' +
    ((f.s === 'progress' || f.s === 'delayed') ? '<label class="f" style="max-width:160px">' + esc(L.progressPct) + '<input type="number" min="0" max="99" id="tent-pct" data-tf="pct" value="' + esc(f.pct) + '"></label>' : '') +
    ((f.s === 'delayed' || f.s === 'blocked') ? '<label class="f">' + esc(L.reasonL) + '<input type="text" id="tent-reason" data-tf="reason" placeholder="' + esc(L.reasonPh) + '" value="' + esc(f.reason) + '"></label>' : '') +
    (m.err ? '<span class="err">' + esc(m.err) + '</span>' : '') + '<div><button type="button" class="btn btn-solid btn-sm" data-act="tentApply">' + esc(L.applyStatus) + '</button></div></div>';
}
function campOptions(zone, sector, selNo) {
  return M.sectorCamps(D(), zone, sector).map((c) => '<option value="' + c.no + '"' + (String(c.no) === String(selNo) ? ' selected' : '') + '>' + esc(L.camp(c.no)) + '</option>').join('');
}
const SLA_OPTS = [2, 4, 6, 8, 12, 24, 48, 72];
function newTaskModal(m) {
  const f = m.form, gm = isGM(), dis = gm ? '' : ' disabled';
  const opt = (v, label, cur) => '<option value="' + v + '"' + (String(cur) === String(v) ? ' selected' : '') + '>' + esc(label) + '</option>';
  const camp = D().camps[M.campId(f.zone, f.sector, +f.camp)];
  const ids = camp ? M.tentIds(camp) : [];
  let tentsBox;
  if (!f.assignee) tentsBox = '<div class="sub small muted">' + esc(L.pickMgrHint) + '</div>';
  else tentsBox = '<div class="sub stack" style="gap:10px"><label class="optrow" style="color:var(--text);font-weight:600"><input type="checkbox" data-change="ntAll"' + (f.allTents ? ' checked' : '') + dis + '>' + esc(L.allTentsOf(pn(f.assignee), camp ? camp.no : f.camp, ids.length)) + '</label>' +
    (f.allTents ? '' : '<div class="tchips">' + ids.map((n) => '<button type="button" class="tchip" data-act="ntTent" data-id="' + n + '" aria-pressed="' + (f.tents.indexOf(n) >= 0) + '"' + dis + '>' + n + '</button>').join('') + '</div><span class="xs muted">' + esc(L.nSelected(f.tents.length)) + '</span>') + '</div>';
  return '<div class="modal mid" role="dialog" aria-modal="true" aria-labelledby="nt"><div class="mhead"><div class="row" style="gap:12px"><span class="ticon">' + IC.plus + '</span><div><h2 id="nt" style="font-size:20px">' + esc(L.createNew) + '</h2><span class="small muted">' + esc(L.createSub) + '</span></div></div><button type="button" class="x" data-act="closeModal" aria-label="' + esc(L.close) + '">' + IC.x + '</button></div>' +
    '<div class="mbody">' + (gm ? '' : '<div class="banner warn"><span style="display:flex">' + IC.okShield + '</span>' + esc(L.gmOnly) + '</div>') +
    '<label class="f"><span>' + esc(L.titleL) + ' <span class="req">•</span></span><input type="text" id="nt-title" data-mf="title" placeholder="' + esc(L.titlePh) + '" value="' + esc(f.title) + '"' + dis + '></label>' +
    '<label class="f"><span>' + esc(L.descL) + ' <span class="req">•</span></span><textarea id="nt-desc" data-mf="desc" placeholder="' + esc(L.descPh) + '"' + dis + '>' + esc(f.desc) + '</textarea></label>' +
    '<div class="grid3"><label class="f"><span>' + esc(L.sectorL) + ' <span class="req">•</span></span><select data-change="ntZs"' + dis + '>' + scope().map((z) => M.SECTOR_ORDER.map((sc) => opt(z + '|' + sc, (scope().length > 1 ? zn(z) + ' · ' : '') + sn(sc), f.zone + '|' + f.sector)).join('')).join('') + '</select></label>' +
    '<label class="f"><span>' + esc(L.campL) + ' <span class="req">•</span></span><select data-change="ntCamp"' + dis + '>' + campOptions(f.zone, f.sector, f.camp) + '</select></label>' +
    '<label class="f"><span>' + esc(L.managerL) + ' <span class="req">•</span></span><select data-change="ntAssignee"' + dis + '><option value="">' + esc(L.selectMgr) + '</option>' + Object.keys(M.PEOPLE).map((p) => opt(p, pn(p) + ' · ' + L.proles[M.PEOPLE[p].role] + (p === M.campManager(+f.camp) ? ' (' + L.campMgr(f.camp) + ')' : ''), f.assignee)).join('') + '</select></label></div>' +
    tentsBox +
    '<div class="grid3"><label class="f"><span>' + esc(L.prioL) + ' <span class="req">•</span></span><select data-change="ntPrio"' + dis + '>' + ['critical', 'high', 'medium', 'low'].map((p) => opt(p, L.prio[p], f.prio)).join('') + '</select></label>' +
    '<label class="f"><span>' + esc(L.dueL) + ' <span class="req">•</span></span><input type="datetime-local" id="nt-due" data-mf="due" value="' + esc(f.due) + '"' + dis + '></label>' +
    '<label class="f"><span>' + esc(L.slaDur) + ' <span class="req">•</span></span><select data-change="ntSla"' + dis + '>' + SLA_OPTS.map((h) => opt(h, L.hoursN(h), f.sla)).join('') + '</select></label></div>' +
    (m.err ? '<span class="err" role="alert">' + esc(m.err) + '</span>' : '') + '</div>' +
    '<div class="mfoot"><span class="xs row" style="gap:6px;color:var(--green-t)">' + IC.okShield + esc(L.createdAs) + '</span><div class="row"><button type="button" class="btn btn-plain" data-act="closeModal">' + esc(L.cancel) + '</button><button type="button" class="btn btn-solid" data-act="createTask"' + dis + '>' + IC.plus + esc(L.createTask) + '</button></div></div></div>';
}
function importModal(m) {
  const gm = isGM();
  let body;
  if (!m.rows) {
    body = '<div class="drop"><span style="color:var(--blue-t);display:flex">' + IC.upload + '</span><span>' + esc(L.impDrop) + '</span><span class="small muted">' + esc(L.impCols) + '</span>' +
      '<div class="row" style="justify-content:center"><label class="btn btn-solid" style="cursor:pointer">' + esc(L.chooseFile) + '<input type="file" id="imp-file" accept=".xlsx,.csv" class="sr" data-change="impFile"' + (gm ? '' : ' disabled') + '></label><a class="btn" href="samples/QQ_Hajj_Requests.xlsx" download>' + IC.download + esc(L.useSample) + '</a></div></div>';
  } else {
    const opt = (v, label, cur) => '<option value="' + v + '"' + (String(cur) === String(v) ? ' selected' : '') + '>' + esc(label) + '</option>';
    body = '<div class="banner info"><span style="display:flex">' + IC.spark + '</span><span class="grow">' + esc(L.parsed(m.file, m.rows.length)) + '</span><label class="link" style="cursor:pointer">' + esc(L.replaceFile) + '<input type="file" id="imp-file2" accept=".xlsx,.csv" class="sr" data-change="impFile"></label></div>' +
      '<div class="tscroll"><table class="imp" style="min-width:1180px"><thead><tr>' + L.impTh.map((h) => '<th>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' +
      m.rows.map((r, n) => '<tr' + (r.bad ? ' style="outline:1px solid var(--red-line)"' : '') + '><td class="muted">' + (n + 1) + '</td>' +
        '<td style="width:110px"><select data-change="impCell" data-row="' + n + '" data-k="prio">' + ['critical', 'high', 'medium', 'low'].map((p) => opt(p, L.prio[p], r.prio)).join('') + '</select></td>' +
        '<td style="width:190px"><input type="text" id="imp-' + n + '-title" data-imp="' + n + '" data-k="title" value="' + esc(r.title) + '"></td>' +
        '<td><input type="text" id="imp-' + n + '-desc" data-imp="' + n + '" data-k="desc" value="' + esc(r.desc) + '"></td>' +
        '<td style="width:100px"><select data-change="impCell" data-row="' + n + '" data-k="zone">' + scope().map((z) => opt(z, zn(z), r.zone)).join('') + '</select></td>' +
        '<td style="width:100px"><select data-change="impCell" data-row="' + n + '" data-k="sector">' + M.SECTOR_ORDER.map((s) => opt(s, sn(s), r.sector)).join('') + '</select></td>' +
        '<td style="width:110px"><select data-change="impCell" data-row="' + n + '" data-k="camp"><option value="">—</option>' + campOptions(r.zone, r.sector, r.camp) + '</select></td>' +
        '<td style="width:74px"><input type="text" id="imp-' + n + '-tent" data-imp="' + n + '" data-k="tent" value="' + esc(r.tent) + '"></td>' +
        '<td style="width:78px"><select data-change="impCell" data-row="' + n + '" data-k="sla">' + [2, 4, 6, 8, 12, 24, 48, 72].map((h) => opt(h, L.ageH(h), r.sla)).join('') + '</select></td>' +
        '<td style="width:130px"><select data-change="impCell" data-row="' + n + '" data-k="mgr">' + Object.keys(M.PEOPLE).map((p) => opt(p, pn(p), r.mgr)).join('') + '</select></td>' +
        '<td><button type="button" class="x" style="width:32px;height:32px" data-act="impRemove" data-id="' + n + '" aria-label="' + esc(L.removeRow + ' ' + (n + 1)) + '">' + IC.x + '</button></td></tr>').join('') + '</tbody></table></div>';
  }
  return '<div class="modal wide" role="dialog" aria-modal="true" aria-labelledby="iq"><div class="mhead"><h2 id="iq" class="row" style="gap:8px;font-size:18px"><span style="color:var(--blue-t);display:flex">' + IC.upload + '</span>' + esc(L.impTitle) + '</h2><button type="button" class="x" data-act="closeModal" aria-label="' + esc(L.close) + '">' + IC.x + '</button></div>' +
    '<div class="mbody">' + (gm ? '' : '<div class="banner warn">' + esc(L.gmOnly) + '</div>') + body + (m.err ? '<span class="err" role="alert">' + esc(m.err) + '</span>' : '') + '</div>' +
    '<div class="mfoot"><span class="xs muted row" style="gap:6px">' + IC.lock + esc(L.reviewedAs) + '</span><div class="row"><button type="button" class="btn btn-plain" data-act="closeModal">' + esc(L.cancel) + '</button>' +
    (m.rows ? '<button type="button" class="btn btn-solid" data-act="impApprove"' + (gm && m.rows.length ? '' : ' disabled') + '>' + IC.check + esc(L.approveN(m.rows.length)) + '</button>' : '') + '</div></div></div>';
}

/* ================= SUPPORT ================= */
// Who may act on a request at its current tier from this desk: the tier's own desk role, or the GPM.
function canAct(t) {
  if (t.status === 'resolved') return false;
  const owner = M.tierOwner(t, t.tier || 'manager');
  return S.role === 'GPM' || owner === S.role;
}
function tierWho(t, tier) {
  const o = M.tierOwner(t, tier);
  if (tier === 'manager') return L.campMgr(t.camp) + ' · ' + pn(o);
  if (tier === 'supervisor') return L.sectorSup + ' · ' + pn(o);
  if (tier === 'gm') return L.tierName.gm + ' · ' + zn(t.zone);
  return L.gpmDesk;
}
function support() {
  const myTier = S.role === 'GPM' ? 'gpm' : 'gm';
  const all = Object.values(D().tickets).filter((t) => inScope(t.zone));
  const mine = all.filter((t) => t.status !== 'resolved' && (t.tier || 'manager') === myTier && (myTier === 'gpm' || M.tierOwner(t, 'gm') === S.role));
  const want = D().tickets[S.ticket];
  if (S.ticketJump && want && inScope(want.zone)) {   // opened from elsewhere: show the list that contains it
    S.ticketJump = false;
    const inView = S.ticketF === 'resolved' ? want.status === 'resolved' : S.ticketF === 'all' ? want.status !== 'resolved' : mine.indexOf(want) >= 0;
    if (!inView) S.ticketF = want.status === 'resolved' ? 'resolved' : 'all';
  }
  const view = S.ticketF === 'all' ? all.filter((t) => t.status !== 'resolved') : S.ticketF === 'resolved' ? all.filter((t) => t.status === 'resolved') : mine;
  const list = view.slice().sort((a, b) => a.createdAt - b.createdAt);
  let t = D().tickets[S.ticket];
  if (!t || !inScope(t.zone) || list.indexOf(t) < 0) { t = list[0] || t; S.ticket = t ? t.id : ''; }
  const prioIc = (p) => '<span style="display:flex;color:' + (p === 'high' ? 'var(--red)' : p === 'medium' ? 'var(--amber)' : 'var(--muted)') + '">' + (p === 'high' ? IC.shield : p === 'medium' ? IC.tri : IC.minus) + '</span>';
  const qTitle = S.ticketF === 'all' ? L.allOpen : S.ticketF === 'resolved' ? L.resolvedL : L.escalatedTo(L.tierName[myTier]);
  const queue = '<section class="panel" style="flex:3 1 300px;gap:10px" aria-label="' + esc(qTitle) + '"><div class="row between"><h2>' + esc(qTitle) + '</h2><span class="pill p-blue" style="border:1px solid var(--blue-line)">' + esc(L.nMessages(list.length)) + '</span></div>' +
    '<div class="row" style="gap:6px">' + [['mine', L.toMe(mine.length)], ['all', L.allOpen], ['resolved', L.resolvedL]].map((f) => '<button type="button" class="chipbtn" data-act="ticketF" data-id="' + f[0] + '" aria-pressed="' + (S.ticketF === f[0] || (f[0] === 'mine' && ['all', 'resolved'].indexOf(S.ticketF) < 0)) + '">' + esc(f[1]) + '</button>').join('') + '</div>' +
    '<div class="stack" style="max-height:70vh;overflow-y:auto" data-keep-scroll="queue">' + (list.length ? list.map((x) => '<button type="button" class="qitem" data-act="ticket" data-id="' + x.id + '" aria-pressed="' + (t && x.id === t.id) + '"><span class="row between"><span class="row" style="gap:8px"><strong>' + x.id + '</strong><span class="small muted">' + esc(L.camp(x.camp) + ' · ' + L.tentL(t3(x.tent))) + '</span></span><span class="row xs muted" style="gap:4px">' + prioIc(x.prio) + esc(dur(now() - x.createdAt)) + '</span></span>' +
      '<span dir="auto" style="font-size:14px">' + esc(x.msgs[0].text) + '</span><span class="row" style="gap:6px"><span class="pill p-grey tag">' + esc(L.tcat[x.cat]) + '</span>' + (S.ticketF === 'all' ? '<span class="pill p-blue tag">' + esc(L.tierName[x.tier || 'manager']) + '</span>' : '') + '</span></button>').join('') : '<span class="small muted">' + esc(L.noRequests) + '</span>') + '</div></section>';
  if (!t) return '<main class="page">' + supHead() + '<div class="split">' + queue + '</div></main>';
  const langName = L.langs[t.lang];
  const bubble = (msg) => {
    if (msg.from === 'system') return '<div class="bub sys">' + esc(tx(msg.text)) + ' · ' + hhmm(msg.at) + '</div>';
    const trText = msg.tr && msg.tr[LANG] && t.lang !== LANG ? msg.tr[LANG] : (msg.from === 'pilgrim' && t.lang === LANG ? msg.text : '');
    const inb = msg.from === 'pilgrim';
    return '<div class="bub ' + (inb ? 'in big' : 'out') + '"><span dir="auto">' + esc(msg.text) + '</span>' +
      '<span class="meta">' + (inb ? t.id : (msg.auto ? L.autoReply : pn(msg.by))) + ' · ' + hhmm(msg.at) + ' · ' + (inb ? L.received : L.delivered) + '</span>' +
      (inb && trText ? '<span class="tr"><span class="xs row" style="gap:4px;color:var(--blue-t)">' + IC.spark + esc(L.aiTr(t.lang, LANG, L.langs[t.lang], L.langs[LANG])) + '</span><span dir="auto">' + esc(trText) + (/[.!?؟]$/.test(trText) ? '' : '.') + '</span><span class="row" style="gap:6px"><span class="pill p-grey tag">' + esc(L.tcat[t.cat]) + '</span><span class="pill p-blue tag">' + esc(L.camp(t.camp) + ' · ' + L.tentL(t3(t.tent))) + '</span></span></span>' : '') + '</div>';
  };
  const conv = '<section class="panel" style="flex:5 1 440px;gap:10px" aria-label="' + esc(L.pilgrimId(t.id)) + '"><div class="row between"><div class="row" style="gap:10px"><span style="display:flex;color:var(--green)">' + IC.msg + '</span><div><h2>' + esc(L.pilgrimLbl(t.id)) + '</h2><span class="small muted">' + esc(L.camp(t.camp) + ' · ' + L.tentL(t3(t.tent)) + ' · ' + langName) + ' · <span dir="ltr">' + esc(t.phone) + '</span></span></div></div>' +
    '<span class="row" style="gap:6px">' + prioIc(t.prio) + '<span class="pill p-grey tag">' + esc(L.tcat[t.cat]) + '</span></span></div>' +
    '<div class="thread" data-keep-scroll="thread-' + t.id + '-' + t.msgs.length + '" data-scroll-end="1"><span class="daychip">' + esc(L.dayToday) + '</span>' + t.msgs.map(bubble).join('') + '</div>' +
    '<div class="row" style="gap:8px">' + (t.issue ? '<button type="button" class="link" data-act="openIssue" data-id="' + t.issue + '">' + esc(L.linked(t.issue)) + '</button>' : '<button type="button" class="btn btn-sm" data-act="ticketIssue">' + IC.plus + esc(L.createIssue) + '</button>') + '</div>' +
    '<div class="row" style="gap:8px;flex-wrap:nowrap"><input type="text" id="reply-' + t.id + '" data-draft="1" placeholder="' + esc(L.replyPh(langName)) + '" value="' + esc(draft('reply-' + t.id)) + '" aria-label="' + esc(L.replyPh(langName)) + '" dir="auto" data-enter="send">' +
    '<button type="button" class="btn btn-solid" data-act="send">' + IC.send + esc(L.send) + '</button></div></section>';
  // escalation ladder
  const cur = M.TIERS.indexOf(t.tier || 'manager');
  const ladder = M.TIERS.map((tier, k) => {
    const step = (t.chain || []).find((c) => c.tier === tier);
    const isCur = k === cur && t.status !== 'resolved';
    const resolvedHere = t.status === 'resolved' && t.resolved && t.resolved.tier === tier;
    let state = step ? 'blocked' : isCur ? 'current' : resolvedHere ? 'resolved' : 'pending';
    const head = '<div class="tierhead"><span class="tmark ' + state + '">' + (state === 'blocked' ? IC.x : state === 'resolved' ? IC.check : state === 'current' ? '●' : '') + '</span><div class="grow"><strong>' + esc(L.tierName[tier]) + '</strong><div class="small muted">' + esc(tierWho(t, tier)) + '</div></div>' +
      '<span class="pill ' + ({ blocked: 'p-red', current: 'p-amber', resolved: 'p-green', pending: 'p-grey' })[state] + '">' + esc(L.tierSt[state]) + '</span></div>';
    let body = '';
    if (step) body = '<div class="blockbox"><span class="xs" style="font-weight:700;letter-spacing:.08em;color:var(--red-t)">' + esc(L.blockReason) + '</span><span>' + esc(tx(step.reason)) + '</span><span class="xs muted">' + esc(tierWho(t, tier).split(' · ')[0] + ' · ' + fmtWhen(step.at)) + '</span></div>';
    if (resolvedHere) body = '<div class="blockbox ok"><span>' + esc(tx(t.resolved.note) || L.resolvedL) + '</span><span class="xs muted">' + esc(pn(t.resolved.by) + ' · ' + fmtWhen(t.resolved.at)) + '</span></div>';
    if (isCur && canAct(t)) {
      body = '<div class="stack" style="gap:8px"><textarea id="esc-' + t.id + '" data-draft="1" rows="3" placeholder="' + esc(tier === 'gpm' ? L.resolvePh : L.escPh) + '">' + esc(draft('esc-' + t.id)) + '</textarea>' + (S.escErr ? '<span class="err">' + esc(S.escErr) + '</span>' : '') +
        '<div class="row" style="gap:8px"><button type="button" class="btn btn-sm" style="color:var(--green-t);border-color:var(--green-line)" data-act="tResolve">' + IC.check + esc(L.resolveBtn) + '</button>' +
        (tier !== 'gpm' ? '<button type="button" class="btn btn-sm btn-danger" data-act="tBlock">' + IC.ban + esc(L.blockEsc(L.tierName[M.nextTier(tier)])) + '</button>' : '') + '</div></div>';
    } else if (isCur) body = '<span class="small muted">' + esc(L.awaiting(tierWho(t, tier))) + '</span>';
    return '<div class="tier' + (k < M.TIERS.length - 1 ? ' line' : '') + '">' + head + body + '</div>';
  }).join('');
  const side = '<section class="panel" style="flex:3 1 320px;gap:14px"><div class="row between"><h2>' + esc(L.escalation) + '</h2><span class="small muted">' + esc(L.perTier) + '</span></div>' + ladder + '</section>';
  return '<main class="page">' + supHead() + '<div class="split" style="align-items:stretch">' + queue + conv + side + '</div></main>';
}
function supHead() {
  return '<div class="row between"><div class="row" style="gap:10px"><span style="display:flex;color:var(--blue-t)">' + IC.layers + '</span><div><h1>' + esc(L.supTitle) + '</h1><span class="small muted">' + esc(L.supSub) + '</span></div></div><span class="pill p-green" style="border:1px solid var(--green-line)"><span style="width:7px;height:7px;border-radius:50%;background:currentColor;display:inline-block"></span>' + esc(L.waConnected) + '</span></div>';
}
async function ticketDecide(kind) {
  const t = D().tickets[S.ticket];
  if (!t || !canAct(t)) return;
  const note = String(S.drafts['esc-' + t.id] || '').trim();
  if (kind === 'block' && !note) { S.escErr = L.blockReq; return render(); }
  S.escErr = ''; S.drafts['esc-' + t.id] = '';
  const tier = t.tier || 'manager', by = S.role, at = now();
  if (kind === 'block') {
    const nxt = M.nextTier(tier);
    await write(async () => {
      await store.push('tickets', t.id, 'chain', { tier, by, reason: note, at });
      await store.push('tickets', t.id, 'msgs', { from: 'system', text: { en: STR.en.sys.esc(STR.en.tierName[nxt]), ar: STR.ar.sys.esc(STR.ar.tierName[nxt]) }, at, by });
      await store.update('tickets', t.id, { tier: nxt, updatedAt: at });
    }, L.saved);
  } else {
    await write(async () => {
      await store.push('tickets', t.id, 'msgs', { from: 'system', text: { en: STR.en.sys.status(STR.en.tstat.resolved), ar: STR.ar.sys.status(STR.ar.tstat.resolved) }, at, by });
      await store.update('tickets', t.id, { status: 'resolved', resolved: { tier, by, at, note }, updatedAt: at });
    }, L.saved);
  }
}

/* ================= modals ================= */
function modal() {
  const m = S.modal;
  const inner = m.type === 'issue' ? issueModal(m) : m.type === 'task' ? taskModal(m) : m.type === 'newTask' ? newTaskModal(m) : m.type === 'import' ? importModal(m) : '';
  return inner ? '<div class="scrim" data-scrim="1">' + inner + '</div>' : '';
}
function openIssue(id) {
  const i = D().issues[id];
  if (!i) return;
  S.modal = { type: 'issue', id, form: { status: i.status, owner: i.owner || '' } };
}
function openTask(id) {
  const t = D().tasks[id];
  if (!t) return;
  const first = M.taskTents(t).find((x) => x.s !== 'done') || M.taskTents(t)[0];
  S.modal = { type: 'task', id, view: M.taskTents(t).length > 1 ? 'tents' : 'details', tent: first ? first.n : null, form: { status: t.status, reason: tx(t.reason) }, tf: tentForm(first) };
}
function tentForm(x) { return x ? { s: x.s, pct: x.pct || (x.s === 'progress' ? 50 : 0), reason: tx(x.reason) } : { s: 'pending', pct: 0, reason: '' }; }
function localInput(t) {
  const d = new Date(t), p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
}
function newTaskForm() {
  const z = S.tab !== 'feedback' && inScope(S.tab) ? S.tab : scope()[0];
  const sector = 'TR', c = M.sectorCamps(D(), z, sector)[0];
  return { title: '', desc: '', zone: z, sector, camp: c ? c.no : 1, assignee: '', allTents: true, tents: [], prio: 'critical', sla: 2, due: localInput(now() + 2 * H), dueTouched: false };
}
async function doCreateTask() {
  const m = S.modal, f = m.form;
  if (!isGM()) return;
  if (!f.title.trim() || !f.desc.trim() || !f.camp || !f.assignee || !f.prio || !f.due || !f.sla) { m.err = L.req; return render(); }
  const due = new Date(f.due).getTime();
  if (!(due > now())) { m.err = L.dueFuture; return render(); }
  const camp = D().camps[M.campId(f.zone, f.sector, parseInt(f.camp, 10))];
  if (!camp) { m.err = L.req; return render(); }
  const pick = f.allTents ? M.tentIds(camp) : f.tents.slice().sort((a, b) => a - b);
  if (!pick.length) { m.err = L.pickTents; return render(); }
  const tents = {};
  pick.forEach((n) => { tents[M.tKey(n)] = { s: 'pending' }; });
  const id = M.nextId(D().tasks, 'T-', 4), t0 = now();
  const doc = { id, title: f.title.trim(), desc: f.desc.trim(), zone: f.zone, sector: f.sector, camp: camp.no, tent: pick.length === 1 ? pick[0] : null, assignee: f.assignee, prio: f.prio,
    slaH: +f.sla, dueAt: due, createdAt: t0, updatedAt: t0, status: 'opened', source: 'manual', issue: '', reason: '', doneAt: null, tents, log: [logEv('created')] };
  S.modal = null;
  await write(() => store.set('tasks', id, doc), id + ' · ' + L.saved);
}
function normPrio(v) {
  const s = String(v || '').trim().toLowerCase();
  if (/crit|حرج/.test(s)) return 'critical';
  if (/high|عال/.test(s)) return 'high';
  if (/low|منخفض/.test(s)) return 'low';
  return 'medium';
}
function matchPerson(v, camp) {
  const s = String(v || '').trim().toLowerCase();
  if (s) for (const p of Object.keys(M.PEOPLE)) {
    const en = STR.en.people[p].toLowerCase(), ar = STR.ar.people[p];
    if (s === p || s === en || s.startsWith(en.split(' ')[0]) || s === ar || s.startsWith(ar.split(' ')[0])) return p;
  }
  return M.campManager(camp || 1);
}
function matchZone(v) { const s = String(v || '').toLowerCase(); return /mina|منى/.test(s) ? 'mina' : /arafat|عرفات/.test(s) ? 'arafat' : ''; }
function matchSector(v) { const s = String(v || '').toLowerCase(); return /eg|مصر/.test(s) ? 'EG' : /iq|irak|العراق/.test(s) ? 'IQ' : /tr|turk|تركيا/.test(s) ? 'TR' : ''; }
async function doImportFile(file) {
  const m = S.modal;
  m.err = '';
  try {
    const rows = await readSheet(file);
    if (rows.length < 2) { m.err = L.impEmpty; return render(); }
    const head = rows[0].map((h) => String(h).toLowerCase().replace(/[^a-z؀-ۿ]/g, ''));
    const find = (...keys) => head.findIndex((h) => keys.some((k) => h === k || h.startsWith(k)));
    const col = { prio: find('priority', 'prio', 'الأولوية'), title: find('title', 'task', 'العنوان'), desc: find('description', 'desc', 'details', 'الوصف'),
      zone: find('zone', 'المنطقة'), sector: find('sector', 'country', 'القطاع'), camp: find('camp', 'المخيم'), tent: find('tent', 'الخيمة'), sla: find('sla', 'المهلة'), mgr: find('manager', 'assignee', 'owner', 'المدير') };
    const get = (r, k) => (col[k] >= 0 ? String(r[col[k]] == null ? '' : r[col[k]]).trim() : '');
    const def = scope()[0];
    const out = rows.slice(1).map((r) => {
      let zone = matchZone(get(r, 'zone')) || def;
      if (!inScope(zone)) zone = def;
      const sector = matchSector(get(r, 'sector')) || 'TR';
      const camp = parseInt(get(r, 'camp').replace(/\D/g, ''), 10) || '';
      const slaN = parseInt(get(r, 'sla').replace(/\D/g, ''), 10) || 24;
      return { prio: normPrio(get(r, 'prio')), title: get(r, 'title'), desc: get(r, 'desc'), zone, sector, camp, tent: get(r, 'tent').replace(/\D/g, ''),
        sla: [2, 4, 6, 8, 12, 24, 48, 72].reduce((a, b) => (Math.abs(b - slaN) < Math.abs(a - slaN) ? b : a)), mgr: matchPerson(get(r, 'mgr'), camp) };
    }).filter((r) => r.title || r.desc);
    if (!out.length) { m.err = L.impEmpty; return render(); }
    out.sort((a, b) => M.SEV_ORDER[a.prio] - M.SEV_ORDER[b.prio]);
    m.rows = out; m.file = file.name;
  } catch (e) { m.err = L.impErr + (e.message || e); }
  render();
}
async function doImportApprove() {
  const m = S.modal;
  if (!isGM() || !m.rows) return;
  let bad = -1;
  m.rows.forEach((r, n) => { r.bad = !r.title.trim() || !r.camp || !D().camps[M.campId(r.zone, r.sector, parseInt(r.camp, 10))]; if (r.bad && bad < 0) bad = n; });
  if (bad >= 0) { m.err = L.impRowErr(bad + 1); return render(); }
  let next = parseInt(M.nextId(D().tasks, 'T-', 4).slice(2), 10);
  const t0 = now();
  const list = m.rows.map((r) => {
    const id = 'T-' + String(next++).padStart(4, '0');
    const camp = D().camps[M.campId(r.zone, r.sector, parseInt(r.camp, 10))];
    const tent = r.tent ? parseInt(r.tent, 10) : null;
    const tents = {};
    if (tent) tents[M.tKey(tent)] = { s: 'pending' }; else M.tentIds(camp).forEach((n) => { tents[M.tKey(n)] = { s: 'pending' }; });
    return { col: 'tasks', id, doc: { id, title: r.title.trim(), desc: r.desc.trim(), zone: r.zone, sector: r.sector, camp: camp.no, tent, assignee: r.mgr, prio: r.prio, slaH: r.sla,
      createdAt: t0, updatedAt: t0, status: 'opened', source: 'qq', issue: '', reason: '', doneAt: null, tents, log: [logEv('imported')] } };
  });
  S.modal = null;
  await write(() => store.setMany(list), L.impDone(list.length));
}
async function doSaveIssue() {
  const m = S.modal, i = D().issues[m.id], f = m.form;
  if (!i) return;
  const ev = [];
  if ((f.owner || '') !== (i.owner || '')) ev.push(logEv('owner:' + (f.owner || '')));
  if (f.status !== i.status) ev.push(logEv('status:' + f.status));
  if (!ev.length) { S.modal = null; return render(); }
  S.modal = null;
  await write(async () => {
    await store.update('issues', i.id, { status: f.status, owner: f.owner || '', updatedAt: now(), log: (i.log || []).concat(ev) });
    await syncTaskOfIssue(store, i.id, S.role);
  }, i.id + ' · ' + L.saved);
}
async function doTaskStatus() {
  const m = S.modal, t = D().tasks[m.id], f = m.form;
  if (!t) return;
  if (f.status === 'blocked' && !f.reason.trim()) { m.err = L.needReason; return render(); }
  const patch = { status: f.status, updatedAt: now(), log: (t.log || []).concat([logEv('status:' + f.status)]) };
  patch.reason = f.status === 'blocked' ? f.reason.trim() : '';
  if (f.status === 'done') {
    patch.doneAt = now();
    M.taskTents(t).forEach((x) => { if (x.s !== 'done') patch['tents.' + x.key] = { s: 'done', at: now() }; });
  } else patch.doneAt = null;
  m.err = '';
  await write(async () => { await store.update('tasks', t.id, patch); await syncIssueOfTask(store, t.id, S.role); }, t.id + ' · ' + L.saved);
}
async function doTentApply() {
  const m = S.modal, t = D().tasks[m.id], f = m.tf;
  if (!t) return;
  const x = M.taskTents(t).find((y) => y.n === m.tent);
  if (!x) return;
  if ((f.s === 'delayed' || f.s === 'blocked') && !String(f.reason).trim()) { m.err = L.needReason; return render(); }
  const val = { s: f.s };
  if (f.s === 'done') val.at = now();
  if (f.s === 'progress' || f.s === 'delayed') { val.pct = Math.max(0, Math.min(99, parseInt(f.pct, 10) || 0)); val.due = x.due || M.taskDue(t); }
  if (f.s === 'delayed' || f.s === 'blocked') val.reason = String(f.reason).trim();
  const patch = { ['tents.' + x.key]: val, updatedAt: now() };
  const log = (t.log || []).concat([logEv('tent:' + t3(x.n) + '=' + f.s)]);
  // keep the task status in step with its tents
  const after = M.taskTents(t).map((y) => (y.n === x.n ? val : y));
  if (after.every((y) => y.s === 'done') && t.status !== 'done') { patch.status = 'done'; patch.doneAt = now(); log.push(logEv('status:done')); }
  else if (t.status === 'opened' && f.s !== 'pending') { patch.status = 'progress'; log.push(logEv('status:progress')); }
  else if (t.status === 'done' && f.s !== 'done') { patch.status = 'progress'; patch.doneAt = null; log.push(logEv('status:progress')); }
  patch.log = log;
  m.err = '';
  await write(async () => { await store.update('tasks', t.id, patch); await syncIssueOfTask(store, t.id, S.role); }, L.tentL(t3(x.n)) + ' · ' + L.saved);
}
async function doSend(text) {
  const t = D().tickets[S.ticket];
  const body = String(text || '').trim();
  if (!t || !body) return;
  S.drafts['reply-' + t.id] = '';
  await write(async () => {
    await store.push('tickets', t.id, 'msgs', { from: 'staff', by: S.role, text: body, at: now() });
    await store.update('tickets', t.id, { updatedAt: now() });
  });
}
async function sysMsg(t, text, patch) {
  await write(async () => {
    await store.push('tickets', t.id, 'msgs', { from: 'system', text, at: now(), by: S.role });
    await store.update('tickets', t.id, Object.assign({ updatedAt: now() }, patch || {}));
  });
}
const bi = (fn, ...a) => ({ en: STR.en.sys[fn](...a.map((x) => (typeof x === 'object' ? x.en : x))), ar: STR.ar.sys[fn](...a.map((x) => (typeof x === 'object' ? x.ar : x))) });
async function doTicketIssue() {
  const t = D().tickets[S.ticket];
  if (!t || t.issue) return;
  const id = M.nextId(D().issues, 'QMS-', 4), p = t.msgs[0];
  const en = t.lang === 'en' ? p.text : (p.tr && p.tr.en) || p.text;
  const ar = t.lang === 'ar' ? p.text : (p.tr && p.tr.ar) || en;
  const doc = { id, title: { en, ar }, desc: { en: p.text, ar: p.text }, cat: M.TICKET_TO_ISSUE_CAT[t.cat] || 'service', sev: t.prio === 'high' ? 'critical' : t.prio === 'medium' ? 'high' : 'medium',
    status: 'open', zone: t.zone, sector: t.sector, camp: t.camp, tent: t.tent, owner: '', photo: '', ai: 0.9, source: 'support', ticket: t.id, createdAt: now(), updatedAt: now(), log: [logEv('created')] };
  await write(async () => {
    await store.set('issues', id, doc);
    await store.push('tickets', t.id, 'msgs', { from: 'system', text: bi('issue', id), at: now(), by: S.role });
    await store.update('tickets', t.id, { issue: id, updatedAt: now() });
  }, id + ' · ' + L.saved);
}
function csv(name, rows) {
  const body = '﻿' + rows.map((r) => r.map((c) => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([body], { type: 'text/csv;charset=utf-8' }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

async function act(a, el) {
  const id = el.getAttribute('data-id');
  const m = S.modal;
  switch (a) {
    case 'menu': S.menu = !S.menu; S.resetArm = false; break;
    case 'reset':
      if (!S.resetArm) { S.resetArm = true; break; }
      S.resetArm = false; S.menu = false; S.modal = null; render();
      await write(() => store.reset(), L.resetDone); return;
    case 'pop': S.pop = id && S.pop !== id ? id : null; break;
    case 'tab': S.tab = id; break;
    case 'sector': S.sector[S.tab] = id; break;
    case 'issueZone': S.issueZone = id; break;
    case 'mapMode': mapView(S.tab).mode = id; mapSig = ''; break;
    case 'mapZoom': if (mapEl && mapEl.zoomBy) mapEl.zoomBy(+id); return;
    case 'mapReset': { const m = (D().zones[S.tab] && D().zones[S.tab].map) || {}; const v = mapView(S.tab); v.center = homeCenter(S.tab); v.zoom = m.zoom || 16; mapSig = ''; break; }
    case 'openCamp': S.campId = id; S.tent = M.tentIds(D().camps[id])[0]; location.hash = '#camps'; return;
    case 'gotoCamp': S.campId = id; if (el.dataset.tent && D().camps[id] && M.tentIds(D().camps[id]).indexOf(+el.dataset.tent) >= 0) S.tent = +el.dataset.tent; S.modal = null; location.hash = '#camps'; render(); return;
    case 'tent': S.tent = +id; break;
    case 'tentFReset': S.tentF = { status: [], rate: [] }; break;
    case 'chk': {
      const c = currentCamp(), v = el.dataset.v;
      const val = v === 'pending' ? { s: 'pending' } : { s: v, at: now(), by: S.role };
      await write(() => store.update('camps', c.id, { ['checklist.' + M.ckKey(+id)]: val }), L.saved); return;
    }
    case 'exportChecklist': {
      const c = currentCamp();
      const rows = [L.csvChecklist];
      for (let i = 0; i < 10; i++) { const x = c.checklist[M.ckKey(i)] || { s: 'pending' }; rows.push([i + 1, L.crit[i], L.chk[x.s], pn(x.by), x.at ? fmtWhen(x.at) : '']); }
      csv(c.id + '-checklist.csv', rows); return;
    }
    case 'part': S.part = +id; S.cdraft = undefined; break;
    case 'cut': S.cut = !S.cut; break;
    case 'tzoom': S.tzoom = Math.max(0.8, Math.min(1.8, (S.tzoom || 1) + (+id) * 0.2)); break;
    case 'compSet': S.cdraft = +id; break;
    case 'compSave': {
      const c = currentCamp(), parts = M.tentParts(c, S.tent).slice();
      const v = S.cdraft !== undefined ? S.cdraft : parts[S.part];
      parts[S.part] = v; S.cdraft = undefined;
      await write(() => store.update('camps', c.id, { ['tents.' + M.tKey(S.tent)]: parts, ['tmeta.' + M.tKey(S.tent) + '.at']: now(), ['tmeta.' + M.tKey(S.tent) + '.by']: S.role }), L.saved); return;
    }
    case 'exportTent': {
      const c = currentCamp(), st = M.componentStates(D(), c, S.tent), info = M.tentInfo(c, S.tent);
      csv(c.id + '-tent-' + S.tent + '.csv', [L.csvTent].concat(st.map((x) => [x.k + 1 + '. ' + L.parts[x.k], L.compSt[x.state], x.pct + '%', x.issue ? x.issue.id : '']))
        .concat([[L.overall, '', M.tentPct(c, S.tent) + '%', ''], [L.planL, '', info.plan + '%', ''], [L.contractor, info.contractor, '', ''], [L.packageL, L.pkgName(info.pkg), '', ''], [L.pilgrims, info.pilgrims, '', '']])); return;
    }
    case 'qmsF': S.qmsF[el.dataset.k] = id; break;
    case 'qmsFReset': S.qmsF = { zone: 'all', sev: 'all' }; break;
    case 'openIssue': openIssue(id); break;
    case 'issueStatus': m.form.status = id; m.err = ''; break;
    case 'saveIssue': await doSaveIssue(); return;
    case 'closeModal': S.modal = null; break;
    case 'taskFReset': S.taskF = { zone: 'all', prio: 'all', who: 'all' }; break;
    case 'openTask': openTask(id); break;
    case 'taskView': m.view = id; m.err = ''; break;
    case 'taskTent': { m.tent = +id; const x = M.taskTents(D().tasks[m.id]).find((y) => y.n === +id); m.tf = tentForm(x); m.err = ''; break; }
    case 'tentState': m.tf.s = id; if (id === 'progress' && !m.tf.pct) m.tf.pct = 50; m.err = ''; break;
    case 'tentApply': await doTentApply(); return;
    case 'taskStatusPick': m.form.status = id; m.err = ''; break;
    case 'taskStatusApply': await doTaskStatus(); return;
    case 'newTask': if (!isGM()) return; S.pop = null; S.modal = { type: 'newTask', form: newTaskForm() }; break;
    case 'createTask': await doCreateTask(); return;
    case 'ntTent': { const f = m.form, n = +id, i = f.tents.indexOf(n); if (i >= 0) f.tents.splice(i, 1); else f.tents.push(n); m.err = ''; break; }
    case 'import': if (!isGM()) return; S.pop = null; S.modal = { type: 'import' }; break;
    case 'impRemove': m.rows.splice(+id, 1); break;
    case 'impApprove': await doImportApprove(); return;
    case 'ticketF': S.ticketF = id; break;
    case 'ticket': S.ticket = id; S.escErr = ''; break;
    case 'openTicket': S.ticket = id; S.ticketJump = true; location.hash = '#support'; return;
    case 'send': await doSend(draft('reply-' + S.ticket)); return;
    case 'tResolve': await ticketDecide('resolve'); return;
    case 'tBlock': await ticketDecide('block'); return;
    case 'ticketIssue': await doTicketIssue(); return;
    default: return;
  }
  render();
}

async function change(el) {
  const k = el.getAttribute('data-change'), v = el.value, m = S.modal;
  switch (k) {
    case 'role': {
      S.role = v; try { localStorage.setItem('hajj360-role', v); } catch (e) { /* ignore */ }
      if (S.tab !== 'feedback' && !inScope(S.tab)) S.tab = scope()[0];
      S.qmsF.zone = 'all'; S.taskF.zone = 'all';
      if (m && (m.type === 'newTask' || m.type === 'import')) S.modal = null;
      break;
    }
    case 'pickZone': { const c = M.zoneCamps(D(), v)[0]; if (c) { S.campId = c.id; S.tent = M.tentIds(c)[0]; } break; }
    case 'pickSector': { const cur = currentCamp(); const c = M.sectorCamps(D(), cur.zone, v)[0]; if (c) { S.campId = c.id; S.tent = M.tentIds(c)[0]; } break; }
    case 'pickCamp': S.campId = v; S.tent = M.tentIds(D().camps[v])[0]; break;
    case 'tentF': {
      const g = el.dataset.group, arr = S.tentF[g], i = arr.indexOf(v);
      if (el.checked && i < 0) arr.push(v); else if (!el.checked && i >= 0) arr.splice(i, 1);
      break;
    }
    case 'tentFAll': S.tentF[el.dataset.group] = []; break;
    case 'issueOwner': m.form.owner = v; if (v && m.form.status === 'open') m.form.status = 'assigned'; break;
    case 'taskF': S.taskF[el.dataset.k] = v; break;
    case 'taskAssignee': {
      const t = D().tasks[m.id];
      await write(async () => { await store.update('tasks', t.id, { assignee: v, updatedAt: now(), log: (t.log || []).concat([logEv('assignee:' + v)]) }); await syncIssueOfTask(store, t.id, S.role); }, L.saved); return;
    }
    case 'ntZs': { const [z, sc] = v.split('|'); m.form.zone = z; m.form.sector = sc; m.form.camp = (M.sectorCamps(D(), z, sc)[0] || {}).no || ''; m.form.tents = []; break; }
    case 'ntCamp': m.form.camp = v; m.form.tents = []; break;
    case 'ntAssignee': m.form.assignee = v; break;
    case 'ntAll': m.form.allTents = el.checked; break;
    case 'ntSla': m.form.sla = +v; if (!m.form.dueTouched) m.form.due = localInput(now() + (+v) * H); break;
    case 'ntPrio': m.form.prio = v; break;
    case 'impFile': if (el.files && el.files[0]) await doImportFile(el.files[0]); return;
    case 'impCell': {
      const r = m.rows[+el.dataset.row];
      r[el.dataset.k] = el.dataset.k === 'sla' ? +v : v;
      if (el.dataset.k === 'zone' || el.dataset.k === 'sector') { const c = M.sectorCamps(D(), r.zone, r.sector).find((x) => String(x.no) === String(r.camp)); if (!c) r.camp = ''; }
      if (el.dataset.k === 'camp') r.mgr = M.campManager(+v || 1);
      r.bad = false;
      break;
    }
    default: return;
  }
  render();
}

/* ---------------- events ---------------- */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  const inPop = e.target.closest('.popover');
  if (S.pop && !inPop && !(el && el.getAttribute('data-act') === 'pop')) { S.pop = null; if (!el) render(); }
  if (S.menu && !e.target.closest('.menu') && !(el && el.getAttribute('data-act') === 'menu')) { S.menu = false; S.resetArm = false; if (!el) render(); }
  if (e.target.matches && e.target.matches('[data-scrim]')) { S.modal = null; render(); return; }
  if (el && !el.disabled) { e.preventDefault(); act(el.getAttribute('data-act'), el); }
});
document.addEventListener('change', (e) => { if (e.target.getAttribute && e.target.getAttribute('data-change')) change(e.target); });
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.cpct) { S.cdraft = +el.value; const lab = document.getElementById('comp-pct-v'); if (lab) lab.textContent = el.value + '%'; return; }
  if (el.dataset.draft) { S.drafts[el.id] = el.value; if (el.dataset.rerender) render(); return; }
  if (S.modal && el.dataset.mf) { S.modal.form[el.dataset.mf] = el.value; if (el.dataset.mf === 'due') S.modal.form.dueTouched = true; return; }
  if (S.modal && el.dataset.tf) { S.modal.tf[el.dataset.tf] = el.value; return; }
  if (S.modal && el.dataset.imp !== undefined) { S.modal.rows[+el.dataset.imp][el.dataset.k] = el.value; }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (S.pop) S.pop = null; else if (S.menu) S.menu = false; else if (S.modal) S.modal = null; else return;
    render(); return;
  }
  if (e.key === 'Enter' && e.target.dataset && e.target.dataset.enter === 'send' && !e.isComposing) { e.preventDefault(); doSend(e.target.value); }
});
const SCREENS = { dashboard, camps, inspector, qms, tasks, support };
function fromHash() {
  const r = (location.hash || '').replace('#', '');
  S.route = SCREENS[r] ? r : 'dashboard';
  S.pop = null; S.menu = false; S.modal = null;
  render();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', fromHash);

/* ---------------- daily trend snapshots ---------------- */
// Today's Nusuk % per zone is written into zones/{id}.history so the 30-day chart builds up
// from real stored values (one entry per day, updated as the day's value moves).
let snapTimer;
function scheduleSnapshot() {
  clearTimeout(snapTimer);
  snapTimer = setTimeout(async () => {
    if (store.status === 'error' || store.status === 'connecting') return;
    ensureIssueTasks(store).catch((e) => console.warn('task sync', e));
    const k = M.dayKey(now());
    for (const z of M.ZONES) {
      const zd = D().zones[z];
      if (!zd || !Object.keys(D().camps).length) continue;
      const v = Math.round(M.zoneStats(D(), z).nusuk * 10) / 10;
      const hist = (zd.history || []).filter((h) => h.d !== k);
      const cur = (zd.history || []).find((h) => h.d === k);
      if (cur && Math.abs(cur.v - v) < 0.05) continue;
      hist.push({ d: k, v });
      hist.sort((a, b) => (a.d < b.d ? -1 : 1));
      try { await store.update('zones', z, { history: hist.slice(-60) }); } catch (e) { console.warn('snapshot', e); }
    }
  }, 3000);
}

/* ---------------- boot ---------------- */
let raf = 0;
function onData() {
  if (raf) return;
  raf = requestAnimationFrame(() => { raf = 0; render(); scheduleSnapshot(); });
}
setInterval(() => { if (S.ready && !S.modal && !document.activeElement.matches('input,textarea,select')) render(); }, 60000);   // keep ages and SLA timers fresh
(async function boot() {
  fromHash();
  try {
    await store.init(onData);
    S.ready = true;
  } catch (e) {
    console.error(e);
    S.loadErr = (e && (e.code || e.message)) || String(e);
  }
  render();
  scheduleSnapshot();
})();
