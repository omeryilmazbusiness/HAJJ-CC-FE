// HAJJ 360 · QMS staff app
import { icon, TINT, esc } from './icons.js';
import { STR } from './i18n.js';
import { qrSvg } from './vendor/qrcode.js';
// served under /qms on the shared Worker
const B = location.pathname.startsWith('/qms') ? '/qms' : '';

let LANG = (() => { try { return localStorage.getItem('qms.slang') || 'ar'; } catch (e) { return 'ar'; } })();
let L = STR[LANG];
const S = { route: 'dashboard', arg: '', me: null, rules: null, unread: 0, dash: null, list: null, scope: 'all', status: '', q: '', detail: null, sheet: null, toast: '', alerts: null,
  catalog: null, catType: 'tent', others: null, qrCamp: 'arafat-IQ-1', qr: null, audit: null, people: null, busy: false };
const app = document.getElementById('app');
const tok = () => { try { return localStorage.getItem('qms.staff') || ''; } catch (e) { return ''; } };
const blobs = new Map();

/* ---------- api ---------- */
async function api(path, opt = {}) {
  const h = Object.assign({ authorization: 'Bearer ' + tok() }, opt.body ? { 'content-type': 'application/json' } : {});
  const r = await fetch(path, { method: opt.method || (opt.body ? 'POST' : 'GET'), headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined });
  if (r.status === 401 && path !== B + '/api/staff/login') { signOut(true); throw new Error('auth'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || 'error'), { code: d.error, status: r.status });
  return d;
}
async function mediaUrl(key) {
  if (blobs.has(key)) return blobs.get(key);
  const r = await fetch(B + '/api/media/' + encodeURIComponent(key), { headers: { authorization: 'Bearer ' + tok() } });
  if (!r.ok) return '';
  const u = URL.createObjectURL(await r.blob());
  blobs.set(key, u);
  return u;
}
async function hydrateMedia() {
  for (const el of app.querySelectorAll('[data-media]')) {
    const u = await mediaUrl(el.dataset.media);
    if (u && el.isConnected) { if (el.tagName === 'VIDEO' || el.tagName === 'IMG') el.src = u; else el.style.backgroundImage = 'url("' + u + '")'; }
  }
}

/* ---------- formatting ---------- */
const nm = (o) => (o && (o[LANG] || o.en)) || '';
function span(ms) {
  const a = Math.abs(ms), m = Math.round(a / 60000);
  if (m < 60) return m + ' ' + L.m;
  const h = Math.floor(m / 60), r = m % 60;
  if (h < 48) return h + ' ' + L.h + (r && h < 10 ? ' ' + r + ' ' + L.m : '');
  return Math.round(h / 24) + ' ' + L.d;
}
const ago = (t) => (Date.now() - t < 60e3 ? L.now : L.ago(span(Date.now() - t)));
const when = (t) => new Date(t).toLocaleString(LANG === 'ar' ? 'ar-SA-u-nu-latn' : 'en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
function slaChip(i) {
  if (i.status === 'closed') return '<span class="sla ok">' + icon('check', 13, 2.4) + esc(L.status.closed) + '</span>';
  const left = i.sla.due - Date.now();
  return '<span class="sla ' + (left < 0 ? 'late' : left < 3600e3 ? 'soon' : '') + '" data-due="' + i.sla.due + '">' + icon('clock', 13, 2.2) + '<b>' + esc(left < 0 ? L.overdueBy(span(left)) : L.left(span(left))) + '</b></span>';
}
const sevChip = (i) => i.severity ? '<span class="sev ' + i.severity + '">' + esc(L.sev[i.severity]) + '</span>' : '<span class="sev unc">' + esc(L.unclassified) + '</span>';
const statusChip = (s) => '<span class="st ' + s + '">' + esc(L.status[s] || s) + '</span>';
const ico = (name, size) => '<span class="cico" style="color:' + (TINT[name] || '#cbd5e1') + ';background:' + (TINT[name] || '#cbd5e1') + '1f">' + icon(name, size || 18) + '</span>';
const personName = (p, id) => (p && p.name) || (id === 'public' ? L.public : id === 'system' ? L.system : id || '—');
const placeTxt = (p) => nm(p.label);

/* ---------- shell ---------- */
function navItems() {
  const r = S.me.role;
  const items = [['dashboard', 'grid'], ['issues', 'list'], ['alerts', 'bell'], ['scan', 'scan']];
  if (r === 'gpm') items.push(['catalog', 'book'], ['qr', 'qr'], ['audit', 'hist']);
  return items;
}
function shell(body) {
  const nav = navItems().map((n) => '<a href="#' + n[0] + '" class="nv' + (S.route === n[0] || (n[0] === 'issues' && S.route === 'issue') ? ' on' : '') + '" aria-label="' + esc(L.nav[n[0]]) + '">' + icon(n[1], 20) + '<span>' + esc(L.nav[n[0]]) + '</span>' + (n[0] === 'alerts' && S.unread ? '<i class="badge">' + S.unread + '</i>' : '') + '</a>').join('');
  return '<div class="shell"><aside class="side"><div class="brand"><i></i>HAJJ 360 <b>' + esc(L.appName) + '</b></div><nav class="nav">' + nav + '</nav>' +
    '<div class="who"><span class="av">' + icon(S.me.role === 'gpm' ? 'shield' : 'user', 16) + '</span><div><strong>' + esc(S.me.name) + '</strong><span>' + esc(L.roles[S.me.role] + scopeTxt(S.me)) + '</span></div></div>' +
    '<div class="row gap8"><button class="lnk" data-a="lang">' + icon('globe', 15) + esc(L.other) + '</button><button class="lnk" data-a="signout">' + icon('out', 15) + esc(L.signOut) + '</button></div><span class="mock">' + esc(L.mock) + '</span></aside>' +
    '<main class="main">' + body + '</main><nav class="tabbar">' + nav + '</nav></div>' + sheet() + (S.toast ? '<div class="toast" role="status">' + esc(S.toast) + '</div>' : '');
}
const scopeTxt = (p) => p.role === 'gpm' ? '' : ' · ' + [p.sector && L.sector[p.sector], p.region && L.region[p.region], p.camp && L.camp(p.camp)].filter(Boolean).join(' › ');

/* ---------- views ---------- */
function signInView() {
  const ppl = S.people || [];
  const group = (role) => ppl.filter((p) => p.role === role);
  const card = (p) => '<button class="pcard" data-a="login" data-v="' + esc(p.id) + '"><span class="av">' + icon(p.role === 'gpm' ? 'shield' : 'user', 16) + '</span><span><strong>' + esc(p.name) + '</strong><small>' + esc(L.roles[p.role] + scopeTxt(p)) + '</small></span></button>';
  return '<main class="signin"><div class="brand big"><i></i>HAJJ 360 <b>' + esc(L.appName) + '</b></div><h1>' + esc(L.signIn) + '</h1><p class="muted">' + esc(L.signInSub) + '</p>' +
    '<button class="lnk" data-a="lang">' + icon('globe', 15) + esc(L.other) + '</button>' +
    ['gpm', 'gm', 'supervisor', 'manager'].map((r) => '<h3>' + esc(L.roles[r]) + '</h3><div class="pgrid">' + group(r).map(card).join('') + '</div>').join('') + '</main>';
}
function counters() {
  const c = S.dash.counts;
  const k = [['open', 'dots', '#38bdf8'], ['in_progress', 'clock', '#fbbf24'], ['blocked', 'ban', '#f87171'], ['pending_approval', 'check', '#a78bfa'], ['overdue', 'warn', '#fb7185']];
  return '<div class="counters">' + k.map((x) => '<button class="ctr' + (S.status === x[0] ? ' on' : '') + '" data-a="filter" data-v="' + x[0] + '"><span class="ci" style="color:' + x[2] + '">' + icon(x[1], 18) + '</span><span class="cl">' + esc(L.counters[x[0]]) + '</span><b style="color:' + x[2] + '">' + (c[x[0]] || 0) + '</b></button>').join('') + '</div>';
}
function issueRow(i) {
  return '<a class="irow' + (i.sla.overdue && i.status !== 'closed' ? ' late' : '') + '" href="#issue/' + esc(i.id) + '"><span class="thumb"' + (i.thumb ? ' data-media="' + esc(i.thumb) + '"' : '') + '>' + (i.thumb ? '' : icon(i.icon, 22)) + '</span>' +
    '<span class="ib"><span class="r1"><span class="ref">' + esc(i.ref) + '</span>' + sevChip(i) + statusChip(i.status) + (i.reports > 1 ? '<span class="tag">' + esc(L.reports(i.reports)) + '</span>' : '') + '</span>' +
    '<strong>' + esc(nm(i.title)) + '</strong><span class="pl">' + esc(placeTxt(i.place)) + '</span>' +
    '<span class="r3"><span class="own">' + icon(i.status === 'blocked' ? 'ban' : 'user', 13) + esc((i.status === 'blocked' ? L.heldBy + ' ' : '') + (i.owner.name || '—') + ' · ' + (L.roleShort[i.owner.role] || '')) + '</span>' + slaChip(i) + '</span></span></a>';
}
function filtered() {
  let list = S.list || [];
  if (S.status === 'open') list = list.filter((i) => i.status === 'open' || i.status === 'acknowledged');
  else if (S.status === 'overdue') list = list.filter((i) => i.sla.overdue && i.status !== 'closed');
  else if (S.status) list = list.filter((i) => i.status === S.status);
  if (S.q) { const q = S.q.toLowerCase(); list = list.filter((i) => (i.ref + ' ' + nm(i.title) + ' ' + nm(i.place.label)).toLowerCase().includes(q)); }
  const rank = { blocked: 0, open: 1, acknowledged: 2, in_progress: 3, pending_approval: 4, closed: 9 };
  return list.slice().sort((a, b) => (a.status === 'closed') - (b.status === 'closed') || (b.sla.overdue - a.sla.overdue) || (a.sla.due - b.sla.due) || rank[a.status] - rank[b.status]);
}
function dashboardView() {
  if (!S.dash) return '<div class="center"><span class="spin"></span></div>';
  const bl = S.dash.blocked;
  return '<header class="ph"><div><h1>' + esc(L.nav.dashboard) + '</h1><p class="muted">' + esc(L.roles[S.me.role] + scopeTxt(S.me)) + '</p></div>' +
    (S.me.role === 'gpm' ? '<button class="btn ghost sm" data-a="reset">' + icon('refresh', 15) + esc(L.reset) + '</button>' : '') + '</header>' + counters() +
    (S.dash.pendingVerification ? '<p class="muted small">' + esc(L.pendingVer(S.dash.pendingVerification)) + '</p>' : '') +
    (bl.length ? '<section class="panel"><h2>' + icon('ban', 18) + esc(L.blockedTitle) + ' <span class="n">' + bl.length + '</span></h2>' + bl.map((b) => '<a class="brow" href="#issue/' + esc(b.id) + '"><span class="ref">' + esc(b.ref) + '</span><strong>' + esc(nm(b.title)) + '</strong><span class="muted">' + esc(nm(b.place)) + '</span><span class="hold">' + icon('hand', 14) + esc(L.heldBy + ' ' + b.holder.name + ' · ' + L.roleShort[b.holder.role]) + '</span><span class="muted small">' + esc(L.blockReason[b.reason] || '') + '</span></a>').join('') + '</section>' : '') +
    listBlock();
}
function listBlock() {
  const list = filtered();
  return '<section class="panel"><div class="lhead"><div class="seg">' + [['all', L.scopeAll], ['mine', L.scopeMine]].map((x) => '<button data-a="scope" data-v="' + x[0] + '" aria-pressed="' + (S.scope === x[0]) + '">' + esc(x[1]) + (x[0] === 'mine' && S.dash ? ' <b>' + S.dash.counts.mine + '</b>' : '') + '</button>').join('') + '</div>' +
    '<input type="search" id="q" placeholder="' + esc(L.search) + '" value="' + esc(S.q) + '">' + (S.status ? '<button class="chipx" data-a="filter" data-v="">' + esc(L.counters[S.status] || L.status[S.status]) + icon('x', 13) + '</button>' : '') + '</div>' +
    (S.list ? (list.length ? '<div class="ilist">' + list.map(issueRow).join('') + '</div>' : '<p class="muted pad">' + esc(L.noIssues) + '</p>') : '<div class="center"><span class="spin"></span></div>') + '</section>';
}
function issuesView() { return '<header class="ph"><h1>' + esc(L.nav.issues) + '</h1></header>' + (S.dash ? counters() : '') + listBlock(); }

function issueView() {
  const d = S.detail;
  if (!d) return '<div class="center"><span class="spin"></span></div>';
  const i = d.issue, P = d.people;
  const before = d.media.filter((m) => m.kind === 'before'), after = d.media.filter((m) => m.kind === 'after');
  const med = (m) => m.mime.startsWith('video/') ? '<video controls playsinline preload="metadata" data-media="' + esc(m.key) + '"></video>' : '<img alt="" data-media="' + esc(m.key) + '">';
  const gallery = (arr, label) => arr.length ? '<div class="gal"><span class="lbl">' + esc(label) + '</span><div class="gwrap">' + arr.map((m) => '<figure>' + med(m) + '<figcaption>' + esc(when(m.created) + (m.lat ? ' · ' + L.locTagged : '')) + '</figcaption></figure>').join('') + '</div></div>' : '';
  const k = d.contractor;
  const digits = k ? k.phone.replace(/[^\d+]/g, '') : '';
  const contractor = '<section class="card"><h3>' + icon('wrench', 16) + esc(L.contractor) + '</h3>' + (k ? '<div class="kc"><strong>' + esc(k.company) + '</strong><span class="muted">' + esc((i.category ? L.trade[i.category] : '') + ' · ' + k.contact) + '</span><span class="ph-n" dir="ltr">' + esc(k.phone) + '</span></div>' +
    (d.actions.includes('call') ? '<div class="row gap8"><a class="btn pri" href="tel:' + esc(digits) + '" data-a="dial">' + icon('phone', 17) + esc(L.call) + '</a><a class="btn ghost" target="_blank" rel="noopener" href="https://wa.me/' + esc(digits.replace('+', '')) + '">' + icon('wa', 17) + esc(L.whatsapp) + '</a><button class="btn ghost" data-a="sheet" data-v="call">' + icon('list', 16) + esc(L.logCall) + '</button></div>' : '') : '<p class="muted small">' + esc(L.noContractor) + '</p>') +
    (d.calls.length ? '<div class="calls"><span class="lbl">' + esc(L.callLog) + '</span>' + d.calls.slice().reverse().map((c) => '<div class="call ' + c.outcome + '"><b>' + esc(L.outcome[c.outcome]) + '</b><span class="muted">' + esc(personName(P[c.by], c.by) + ' · ' + when(c.at)) + '</span>' + (c.note ? '<span>' + esc(c.note) + '</span>' : '') + '</div>').join('') + '</div>' : '') + '</section>';
  const lastBlock = d.handovers.length ? d.handovers[d.handovers.length - 1] : null;
  const owner = '<section class="card"><h3>' + icon('user', 16) + esc(L.owner) + '</h3>' +
    (i.status === 'blocked' ? '<div class="blk">' + icon('ban', 16) + '<div><strong>' + esc(L.blockedWaiting(i.owner.name + ' · ' + L.roleShort[i.owner.role])) + '</strong>' + (lastBlock ? '<span>' + esc((L.blockReason[lastBlock.reason] || '') + ' — ' + lastBlock.explanation) + '</span><small>' + esc(personName(P[lastBlock.from_id], lastBlock.from_id) + ' · ' + when(lastBlock.at)) + '</small>' : '') + '</div></div>'
      : '<div class="kc"><strong>' + esc(i.owner.name) + '</strong><span class="muted">' + esc(L.roles[i.owner.role] || '') + '</span></div>') +
    (d.next && i.status !== 'closed' ? '<p class="muted small">' + esc(L.nextUp + ': ' + d.next.name + ' · ' + L.roleShort[d.next.role]) + '</p>' : '') +
    (d.watchers.length ? '<p class="muted small">' + esc(L.watchers + ': ' + d.watchers.map((w) => w.name + ' (' + L.roleShort[w.role] + ')').join(', ')) + '</p>' : '') + '</section>';
  const acts = d.actions.filter((a) => a !== 'call');
  const actBtn = (a) => {
    const cls = a === 'approve' ? 'pri' : a === 'block' || a === 'reject' ? 'danger' : a === 'ack' || a === 'start' || a === 'submit' ? 'pri' : 'ghost';
    const ic = { ack: 'check', start: 'wrench', classify: 'filter', submit: 'camera', block: 'ban', reassign: 'up', approve: 'check', reject: 'back' }[a];
    return '<button class="btn ' + cls + '" data-a="' + (a === 'ack' || a === 'start' ? 'do' : 'sheet') + '" data-v="' + a + '">' + icon(ic, 16) + esc(L.act[a]) + '</button>';
  };
  const tl = d.events.map((e) => {
    const who = personName(P[e.by], e.by);
    let extra = '';
    if (e.type === 'routed' || e.type === 'blocked' || e.type === 'reassigned' || e.type === 'escalated') extra = personName(P[e.data.to], e.data.to);
    if (e.type === 'call') extra = L.outcome[e.data.outcome] + (e.data.note ? ' — ' + e.data.note : '');
    if (e.type === 'classified') extra = L.trade[e.data.category] + ' · ' + L.sev[e.data.severity];
    const sub = e.type === 'blocked' ? (L.blockReason[e.data.reason] + ' — ' + e.data.explanation) : e.type === 'reassigned' ? e.data.explanation : e.type === 'rejected' || e.type === 'submitted' ? (e.data.note || '') : e.type === 'verification_failed' ? e.data.why : '';
    return '<li class="ev ' + e.type + '"><i></i><div><b>' + esc(L.ev[e.type] || e.type) + (extra ? ' ' + esc(extra) : '') + '</b>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + '<small>' + esc(who + ' · ' + when(e.at)) + '</small></div></li>';
  }).join('');
  const compare = i.status === 'pending_approval' && before.length && after.length ? '<section class="card"><h3>' + icon('eye', 16) + esc(L.compare) + '</h3><div class="cmp"><div><span class="lbl">' + esc(L.before) + '</span>' + med(before[0]) + '</div><div><span class="lbl">' + esc(L.after) + '</span>' + med(after[after.length - 1]) + '</div></div></section>' : '';
  return '<header class="ph"><a class="backb" href="#' + (S.prev || 'dashboard') + '" aria-label="' + esc(L.back) + '"><span class="flipx">' + icon('back', 20) + '</span></a><div class="grow"><div class="r1"><span class="ref big">' + esc(i.ref) + '</span>' + sevChip(i) + statusChip(i.status) + slaChip(i) + '</div>' +
    '<h1>' + ico(i.icon, 20) + esc(nm(i.title)) + '</h1><p class="muted">' + icon('pin', 14) + esc(placeTxt(i.place)) + ' · ' + esc(i.source === 'public' ? L.fromPublic : L.fromStaff(personName(P[d.issue.reporter], ''))) + (i.reports > 1 ? ' · ' + esc(L.reports(i.reports)) : '') + '</p></div></header>' +
    (acts.length ? '<div class="actions">' + acts.map(actBtn).join('') + '</div>' : '') +
    '<div class="dgrid"><div class="col">' + compare + '<section class="card">' + gallery(before, L.before) + gallery(after, L.after) + (i.note ? '<p class="note"><span class="lbl">' + esc(L.note) + '</span>' + esc(i.note) + '</p>' : '') + '</section>' +
    '<section class="card"><h3>' + icon('hist', 16) + esc(L.timeline) + '</h3><ol class="tl">' + tl + '</ol></section></div><div class="col">' + owner + contractor + '</div></div>';
}
function alertsView() {
  const items = S.alerts || [];
  return '<header class="ph"><h1>' + esc(L.alerts) + '</h1>' + (items.some((x) => !x.seen) ? '<button class="btn ghost sm" data-a="seen">' + esc(L.markSeen) + '</button>' : '') + '</header>' +
    '<section class="panel">' + (items.length ? items.map((n) => '<a class="arow' + (n.seen ? '' : ' unread') + '" href="#issue/' + esc(n.issue_id) + '"><span class="dot"></span><strong>' + esc(L.kind[n.kind] || n.kind) + '</strong><span class="ref">' + esc(n.ref || '') + '</span><span class="muted small">' + esc(ago(n.at)) + '</span></a>').join('') : '<p class="muted pad">' + esc(L.noAlerts) + '</p>') + '</section>';
}
function scanView() {
  return '<header class="ph"><div><h1>' + esc(L.scanTitle) + '</h1><p class="muted">' + esc(L.scanSub) + '</p>' + (S.me.role === 'gm' ? '<p class="warnline">' + esc(L.gmNoCreate) + '</p>' : '') + '</div></header>' +
    '<section class="panel"><div class="scanbox"><video id="scanv" playsinline muted></video><div class="sframe"></div></div><p class="muted small" id="scanmsg"></p>' +
    '<label class="f">' + esc(L.scanPaste) + '<div class="row gap8"><input type="url" id="paste" placeholder="https://…/q/…" dir="ltr"><button class="btn pri" data-a="openPaste">' + esc(L.open) + '</button></div></label></section>';
}
function catalogView() {
  const c = S.catalog;
  if (!c) return '<div class="center"><span class="spin"></span></div>';
  const rows = c.entries.filter((e) => e.place_type === S.catType);
  const others = (S.others || []).filter((o) => o.type === S.catType);
  return '<header class="ph"><div><h1>' + esc(L.catTitle) + '</h1><p class="muted">' + esc(L.catSub) + '</p></div><button class="btn pri" data-a="editCat" data-v="">' + icon('plus', 16) + esc(L.addEntry) + '</button></header>' +
    '<div class="seg wide">' + c.types.map((t) => '<button data-a="catType" data-v="' + t + '" aria-pressed="' + (S.catType === t) + '">' + esc(L.types[t]) + ' <b>' + c.entries.filter((e) => e.place_type === t && e.active).length + '</b></button>').join('') + '</div>' +
    '<section class="panel"><table class="tbl"><thead><tr><th></th><th>' + esc(L.nameEn) + '</th><th>' + esc(L.nameAr) + '</th><th>' + esc(L.nameTr) + '</th><th>' + esc(L.tradeL) + '</th><th>' + esc(L.sevL) + '</th><th>' + esc(L.slaL) + '</th><th>' + esc(L.contractorL) + '</th><th></th></tr></thead><tbody>' +
    rows.map((e) => '<tr class="' + (e.active ? '' : 'off') + '"><td>' + ico(e.icon) + '</td><td><strong>' + esc(e.name_en) + '</strong>' + (e.active ? '' : ' <span class="tag">' + esc(L.hidden) + '</span>') + '</td><td dir="rtl">' + esc(e.name_ar) + '</td><td>' + esc(e.name_tr) + '</td><td>' + esc(L.trade[e.category] || e.category) + '</td><td>' + sevChip({ severity: e.severity }) + '</td><td>' + e.sla_h + '</td><td class="muted">' + esc(e.contractor_name || L.autoContractor) + '</td>' +
      '<td class="nowrap"><button class="lnk" data-a="editCat" data-v="' + esc(e.id) + '">' + esc(L.edit) + '</button><button class="lnk" data-a="toggleCat" data-v="' + esc(e.id) + '">' + esc(e.active ? L.hide : L.show) + '</button></td></tr>').join('') + '</tbody></table></section>' +
    '<section class="panel"><h2>' + icon('dots', 18) + esc(L.frequentOthers) + '</h2><p class="muted small">' + esc(L.frequentSub) + '</p>' +
    (others.length ? others.map((o) => '<div class="orow"><strong>' + esc(o.title) + '</strong><span class="tag">' + esc(L.times(o.n)) + '</span><span class="muted small">' + esc(ago(o.last)) + '</span><button class="btn ghost sm" data-a="promote" data-v="' + esc(o.title) + '">' + icon('plus', 14) + esc(L.addAsChoice) + '</button></div>').join('') : '<p class="muted small">—</p>') + '</section>';
}
function qrView() {
  const camps = [];
  ['arafat', 'mina'].forEach((s) => ['IQ', 'EG', 'TR'].forEach((r) => { for (let c = 1; c <= 4; c++) camps.push(s + '-' + r + '-' + c); }));
  const list = S.qr || [];
  return '<header class="ph noprint"><div><h1>' + esc(L.qrTitle) + '</h1><p class="muted">' + esc(L.qrSub) + '</p></div><div class="row gap8"><select id="qrcamp">' + camps.map((c) => { const [s, r, n] = c.split('-'); return '<option value="' + c + '"' + (c === S.qrCamp ? ' selected' : '') + '>' + esc(L.sector[s] + ' › ' + L.region[r] + ' › ' + L.camp(n)) + '</option>'; }).join('') + '</select><button class="btn ghost" data-a="print">' + icon('print', 16) + esc(L.print) + '</button></div></header>' +
    '<div class="qrgrid">' + list.map((p) => '<div class="qrc ' + p.state + '"><div class="qimg">' + (p.link ? qrSvg(location.origin + B + p.link, 132) : icon('ban', 40)) + '</div><strong>' + esc(nm(p.label).split(' · ')[0]) + '</strong><span class="muted small">' + esc(nm(p.label).split(' · ').slice(1).join(' · ')) + '</span>' +
      '<span class="row gap6"><span class="st ' + (p.state === 'active' ? 'closed' : 'blocked') + '">' + esc(p.state === 'active' ? L.active : L.revoked) + ' · v' + p.version + '</span>' + (p.throttled ? '<span class="st blocked">' + esc(L.throttled) + '</span>' : '') + '</span>' +
      '<span class="row gap6 noprint">' + (p.link ? '<a class="lnk" href="' + esc(B + p.link) + '" target="_blank" rel="noopener">' + esc(L.open) + '</a><button class="lnk" data-a="copy" data-v="' + esc(location.origin + B + p.link) + '">' + esc(L.copy) + '</button><button class="lnk danger" data-a="qrAct" data-v="revoke" data-id="' + esc(p.id) + '">' + esc(L.revoke) + '</button>' : '') +
      '<button class="lnk" data-a="qrAct" data-v="reissue" data-id="' + esc(p.id) + '">' + esc(L.reissue) + '</button>' + (p.throttled ? '<button class="lnk" data-a="qrAct" data-v="unthrottle" data-id="' + esc(p.id) + '">' + esc(L.unthrottle) + '</button>' : '') + '</span></div>').join('') + '</div>';
}
function auditView() {
  return '<header class="ph"><h1>' + esc(L.auditTitle) + '</h1></header><section class="panel"><table class="tbl"><tbody>' + (S.audit || []).map((a) => '<tr><td class="muted nowrap">' + esc(when(a.at)) + '</td><td>' + esc(a.actor) + '</td><td><strong>' + esc(a.action) + '</strong></td><td class="muted mono">' + esc(a.detail) + '</td></tr>').join('') + '</tbody></table></section>';
}

/* ---------- sheets (dialogs) ---------- */
function sheet() {
  const sh = S.sheet;
  if (!sh) return '';
  const d = S.detail;
  let title = '', body = '', ok = L.confirm, okCls = 'pri';
  if (sh.kind === 'call') {
    title = L.logCall;
    body = '<div class="opts">' + S.rules.outcomes.map((o) => '<label class="opt"><input type="radio" name="oc" value="' + o + '"' + (sh.outcome === o ? ' checked' : '') + '><span>' + esc(L.outcome[o]) + '</span></label>').join('') + '</div><label class="f">' + esc(L.noteL) + '<input type="text" id="sh-note" maxlength="300" value="' + esc(sh.note || '') + '"></label>';
  } else if (sh.kind === 'classify') {
    title = L.classifyTitle;
    body = '<label class="f">' + esc(L.tradeL) + '<select id="sh-cat">' + S.rules.trades.map((t) => '<option value="' + t + '"' + (sh.category === t ? ' selected' : '') + '>' + esc(L.trade[t]) + '</option>').join('') + '</select></label>' +
      '<div class="f">' + esc(L.sevL) + '<div class="seg">' + ['critical', 'major', 'minor'].map((s) => '<button data-a="shSev" data-v="' + s + '" aria-pressed="' + (sh.severity === s) + '">' + esc(L.sev[s]) + ' · ' + esc(L.slaHours(S.rules.sla[s])) + '</button>').join('') + '</div></div>';
  } else if (sh.kind === 'block') {
    title = L.act.block; okCls = 'danger';
    body = '<p class="muted">' + esc(L.blockSub) + '</p><label class="f">' + esc(L.reasonL) + ' *<select id="sh-reason"><option value="">—</option>' + S.rules.blockReasons.map((r) => '<option value="' + r + '"' + (sh.reason === r ? ' selected' : '') + '>' + esc(L.blockReason[r]) + '</option>').join('') + '</select></label>' +
      '<label class="f">' + esc(L.explanationL) + ' *<textarea id="sh-expl" maxlength="500" placeholder="' + esc(L.explanationPh) + '">' + esc(sh.explanation || '') + '</textarea></label>' +
      (d && d.next ? '<p class="goes">' + icon('up', 15) + esc(L.goesTo(d.next.name + ' · ' + L.roles[d.next.role])) + '</p>' : '');
  } else if (sh.kind === 'reassign') {
    title = L.reassignTitle;
    body = '<label class="f">' + esc(L.reassignTo) + '<select id="sh-to">' + (d.reassignTo || []).map((p) => '<option value="' + p.id + '">' + esc(p.name + ' · ' + L.roleShort[p.role] + (p.camp ? ' · ' + L.camp(p.camp) : '') + ' · ' + L.region[p.region]) + '</option>').join('') + '</select></label>' +
      '<label class="f">' + esc(L.explanationL) + ' *<textarea id="sh-expl" maxlength="500" placeholder="' + esc(L.explanationPh) + '">' + esc(sh.explanation || '') + '</textarea></label>';
  } else if (sh.kind === 'submit') {
    title = L.submitTitle; ok = L.sendApproval;
    body = '<p class="muted">' + esc(L.submitSub) + '</p><div class="capbox">' + (sh.url ? '<img src="' + sh.url + '" alt="">' : '<video id="capv" playsinline muted autoplay></video>') + '</div>' +
      '<div class="row gap8">' + (sh.url ? '<button class="btn ghost" data-a="capRetake">' + icon('retake', 16) + esc(L.retake) + '</button>' : '<button class="btn pri" data-a="capShoot">' + icon('camera', 16) + esc(L.takePhoto) + '</button><label class="btn ghost">' + icon('image', 16) + '<input type="file" id="capfile" accept="image/*" capture="environment" hidden>' + esc(L.takePhoto) + ' (OS)</label>') + '</div>' +
      '<p class="muted small">' + icon('pin', 13) + esc(sh.geo ? L.locTagged : L.locOff) + '</p><label class="f">' + esc(L.noteL) + '<textarea id="sh-note" maxlength="500" placeholder="' + esc(L.notePh) + '">' + esc(sh.note || '') + '</textarea></label>';
  } else if (sh.kind === 'approve') {
    title = L.act.approve; body = '<p>' + esc(L.approveSure) + '</p>';
  } else if (sh.kind === 'reject') {
    title = L.rejectTitle; okCls = 'danger';
    body = '<label class="f">' + esc(L.rejectNote) + ' *<textarea id="sh-note" maxlength="500">' + esc(sh.note || '') + '</textarea></label>';
  } else if (sh.kind === 'cat') {
    const e = sh.e;
    title = e.id ? L.edit : L.addEntry; ok = L.save;
    const icons = Object.keys(TINT);
    body = '<div class="g2"><label class="f">' + esc(L.placeType) + '<select id="c-type">' + S.catalog.types.map((t) => '<option value="' + t + '"' + (e.place_type === t ? ' selected' : '') + '>' + esc(L.types[t]) + '</option>').join('') + '</select></label>' +
      '<label class="f">' + esc(L.iconL) + '<select id="c-icon">' + icons.map((x) => '<option' + (e.icon === x ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></label></div>' +
      '<label class="f">' + esc(L.nameEn) + ' *<input type="text" id="c-en" maxlength="60" value="' + esc(e.name_en || '') + '"></label><label class="f">' + esc(L.nameAr) + '<input type="text" id="c-ar" dir="rtl" maxlength="60" value="' + esc(e.name_ar || '') + '"></label><label class="f">' + esc(L.nameTr) + '<input type="text" id="c-tr" maxlength="60" value="' + esc(e.name_tr || '') + '"></label>' +
      '<div class="g2"><label class="f">' + esc(L.tradeL) + '<select id="c-cat">' + S.catalog.trades.map((t) => '<option value="' + t + '"' + (e.category === t ? ' selected' : '') + '>' + esc(L.trade[t]) + '</option>').join('') + '</select></label>' +
      '<label class="f">' + esc(L.sevL) + '<select id="c-sev">' + ['critical', 'major', 'minor'].map((s) => '<option value="' + s + '"' + (e.severity === s ? ' selected' : '') + '>' + esc(L.sev[s]) + '</option>').join('') + '</select></label></div>' +
      '<div class="g2"><label class="f">' + esc(L.slaL) + '<input type="number" id="c-sla" min="0.5" max="240" step="0.5" value="' + esc(e.sla_h || '') + '"></label>' +
      '<label class="f">' + esc(L.contractorL) + '<select id="c-con"><option value="">' + esc(L.autoContractor) + '</option>' + S.catalog.contractors.map((k) => '<option value="' + k.id + '"' + (e.contractor_id === k.id ? ' selected' : '') + '>' + esc(k.company) + '</option>').join('') + '</select></label></div>';
  } else if (sh.kind === 'confirmReset') { title = L.reset; body = '<p>' + esc(L.resetSure) + '</p>'; okCls = 'danger'; }
  return '<div class="scrim"><div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="shh"><h2>' + esc(title) + '</h2><button class="x" data-a="closeSheet" aria-label="' + esc(L.close) + '">' + icon('x', 18) + '</button></div>' +
    '<div class="shb">' + body + (sh.err ? '<p class="err">' + esc(sh.err) + '</p>' : '') + '</div><div class="shf"><button class="btn ghost" data-a="closeSheet">' + esc(L.cancel) + '</button><button class="btn ' + okCls + '" data-a="sheetOk"' + (S.busy ? ' disabled' : '') + '>' + esc(ok) + '</button></div></div></div>';
}

/* ---------- render + routing ---------- */
let capStream = null;
function render() {
  document.documentElement.lang = LANG; document.documentElement.dir = L.dir;
  if (!S.me) { app.innerHTML = signInView(); return; }
  const v = { dashboard: dashboardView, issues: issuesView, issue: issueView, alerts: alertsView, scan: scanView, catalog: catalogView, qr: qrView, audit: auditView }[S.route] || dashboardView;
  const y = window.scrollY;
  app.innerHTML = shell(v());
  window.scrollTo(0, y);
  const q = document.getElementById('q');
  if (q) q.oninput = () => { S.q = q.value; const pos = q.selectionStart; render(); const n = document.getElementById('q'); n.focus(); n.setSelectionRange(pos, pos); };
  const qc = document.getElementById('qrcamp');
  if (qc) qc.onchange = () => { S.qrCamp = qc.value; loadQr(); };
  const cf = document.getElementById('capfile');
  if (cf) cf.onchange = () => { if (cf.files[0]) capFromFile(cf.files[0]); };
  if (S.sheet && S.sheet.kind === 'submit' && !S.sheet.url) startCap();
  if (S.route === 'scan') startScan();
  hydrateMedia();
}
function fromHash() {
  const h = (location.hash || '#dashboard').slice(1).split('/');
  if (S.route !== 'issue' && h[0] === 'issue') S.prev = S.route;
  S.route = h[0] || 'dashboard'; S.arg = h[1] || '';
  S.sheet = null; stopCap(); stopScan();
  if (S.route === 'issues' && h[1]) { S.status = h[1]; }
  load();
}
async function load() {
  if (!S.me) return render();
  render();
  try {
    const me = await api(B + '/api/me'); S.me = me.me; S.unread = me.unread; S.rules = me.rules;
    if (S.route === 'dashboard' || S.route === 'issues') { const [d, l] = await Promise.all([api(B + '/api/dashboard'), api(B + '/api/issues?scope=' + S.scope)]); S.dash = d; S.list = l.issues; }
    else if (S.route === 'issue') { S.detail = null; render(); S.detail = await api(B + '/api/issues/' + encodeURIComponent(S.arg)); }
    else if (S.route === 'alerts') S.alerts = (await api(B + '/api/notifications')).items;
    else if (S.route === 'catalog') { const [c, o] = await Promise.all([api(B + '/api/catalog'), api(B + '/api/catalog/others')]); S.catalog = c; S.others = o.others; }
    else if (S.route === 'qr') return loadQr();
    else if (S.route === 'audit') S.audit = (await api(B + '/api/audit')).items;
  } catch (e) { if (e.message !== 'auth') toast(L.failed); }
  render();
}
async function loadQr() { try { S.qr = (await api(B + '/api/qr?camp=' + S.qrCamp)).places; } catch (e) {} render(); }
function toast(t) { S.toast = t; render(); clearTimeout(toast.t); toast.t = setTimeout(() => { S.toast = ''; render(); }, 2600); }
function signOut(silent) {
  if (!silent) api(B + '/api/staff/logout', { body: {} }).catch(() => {});
  try { localStorage.removeItem('qms.staff'); } catch (e) {}
  S.me = null; loadPeople();
}
async function loadPeople() { try { S.people = (await (await fetch(B + '/api/staff/people')).json()).people; } catch (e) {} render(); }

/* ---------- after-photo capture (camera on site) ---------- */
async function startCap() {
  if (capStream) { const v = document.getElementById('capv'); if (v) { v.srcObject = capStream; v.play().catch(() => {}); } return; }
  try { capStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); const v = document.getElementById('capv'); if (v) { v.srcObject = capStream; v.play().catch(() => {}); } } catch (e) { capStream = null; }
  if (navigator.geolocation && !S.sheet.geoAsked) { S.sheet.geoAsked = true; navigator.geolocation.getCurrentPosition((p) => { if (S.sheet) { S.sheet.geo = { lat: p.coords.latitude, lng: p.coords.longitude }; render(); } }, () => {}, { timeout: 8000, maximumAge: 60000 }); }
}
function stopCap() { if (capStream) { capStream.getTracks().forEach((t) => t.stop()); capStream = null; } }
async function capShoot() {
  const v = document.getElementById('capv');
  if (!v || !v.videoWidth) return;
  const sc = Math.min(1, 1600 / Math.max(v.videoWidth, v.videoHeight));
  const c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * sc); c.height = Math.round(v.videoHeight * sc);
  c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
  S.sheet.blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86));
  S.sheet.url = URL.createObjectURL(S.sheet.blob);
  stopCap(); render();
}
async function capFromFile(f) {
  try {
    const bmp = await createImageBitmap(f);
    const sc = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    S.sheet.blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86));
    S.sheet.url = URL.createObjectURL(S.sheet.blob); stopCap(); render();
  } catch (e) { S.sheet.err = L.err.bad_media; render(); }
}

/* ---------- staff scan ---------- */
let scanStream = null, scanLoop = 0;
async function startScan() {
  if (scanStream) return;
  const msg = document.getElementById('scanmsg');
  if (!('BarcodeDetector' in window)) { if (msg) msg.textContent = L.noScanner; return; }
  try {
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    const v = document.getElementById('scanv'); v.srcObject = scanStream; await v.play();
    const det = new window.BarcodeDetector({ formats: ['qr_code'] });
    const step = async () => {
      if (!scanStream) return;
      try { const r = await det.detect(v); const hit = r.find((x) => /\/q\/[A-Za-z0-9_-]{16,}/.test(x.rawValue)); if (hit) { const m = hit.rawValue.match(/\/q\/([A-Za-z0-9_-]{16,64})/); stopScan(); location.href = B + '/q/' + m[1]; return; } } catch (e) {}
      scanLoop = setTimeout(step, 300);
    };
    step();
  } catch (e) { if (msg) msg.textContent = L.noScanner; }
}
function stopScan() { clearTimeout(scanLoop); if (scanStream) { scanStream.getTracks().forEach((t) => t.stop()); scanStream = null; } }

/* ---------- actions ---------- */
async function doAction(type, body) {
  S.busy = true; render();
  try { S.detail = await api(B + '/api/issues/' + encodeURIComponent(S.arg) + '/action', { body: Object.assign({ type }, body || {}) }); S.sheet = null; toast(L.saved); api(B + '/api/dashboard').then((d) => { S.dash = d; }).catch(() => {}); }
  catch (e) { if (S.sheet) S.sheet.err = L.err[e.code] || L.failed; else toast(L.err[e.code] || L.failed); }
  S.busy = false; render();
}
async function sheetOk() {
  const sh = S.sheet, val = (id) => { const el = document.getElementById(id); return el ? el.value : ''; };
  if (sh.kind === 'call') { const o = (document.querySelector('input[name=oc]:checked') || {}).value; if (!o) { sh.err = L.err.reason_required; return render(); } return doAction('call', { outcome: o, note: val('sh-note') }); }
  if (sh.kind === 'classify') return doAction('classify', { category: val('sh-cat'), severity: sh.severity });
  if (sh.kind === 'block') return doAction('block', { reason: val('sh-reason'), explanation: val('sh-expl') });
  if (sh.kind === 'reassign') return doAction('reassign', { to: val('sh-to'), explanation: val('sh-expl') });
  if (sh.kind === 'approve') return doAction('approve');
  if (sh.kind === 'reject') return doAction('reject', { note: val('sh-note') });
  if (sh.kind === 'submit') {
    if (!sh.blob) { sh.err = L.err.media_required; return render(); }
    sh.note = val('sh-note');
    S.busy = true; render();
    try {
      const up = (await api(B + '/api/upload-intent', { body: { files: [{ type: 'image/jpeg', size: sh.blob.size }] } })).uploads[0];
      const r = await fetch(B + up.url, { method: 'PUT', headers: up.headers, body: sh.blob });
      if (!r.ok) throw new Error('upload');
      S.busy = false;
      return doAction('submit', { keys: [up.key], note: sh.note, lat: sh.geo && sh.geo.lat, lng: sh.geo && sh.geo.lng });
    } catch (e) { S.busy = false; sh.err = L.err[e.code] || L.failed; return render(); }
  }
  if (sh.kind === 'cat') {
    const b = { id: sh.e.id || null, place_type: val('c-type'), icon: val('c-icon'), name_en: val('c-en'), name_ar: val('c-ar'), name_tr: val('c-tr'), category: val('c-cat'), severity: val('c-sev'), sla_h: +val('c-sla') || null, contractor_id: val('c-con') || null, active: sh.e.active === 0 ? 0 : 1 };
    S.busy = true; render();
    try { await api(B + '/api/catalog', { body: b }); S.sheet = null; S.catType = b.place_type; await load(); toast(L.saved); } catch (e) { sh.err = L.failed; }
    S.busy = false; return render();
  }
  if (sh.kind === 'confirmReset') { S.busy = true; render(); try { await api(B + '/api/reset', { body: {} }); blobs.clear(); S.sheet = null; await load(); toast(L.saved); } catch (e) { sh.err = L.failed; } S.busy = false; return render(); }
}
app.addEventListener('click', async (e) => {
  if (e.target.classList && e.target.classList.contains('scrim')) { S.sheet = null; stopCap(); return render(); }   // backdrop
  const b = e.target.closest('[data-a]');
  if (!b) return;
  const a = b.dataset.a, v = b.dataset.v;
  if (a === 'closeSheet') { S.sheet = null; stopCap(); return render(); }
  switch (a) {
    case 'lang': LANG = STR[L.otherCode] ? L.otherCode : 'en'; L = STR[LANG]; try { localStorage.setItem('qms.slang', LANG); } catch (er) {} render(); break;
    case 'login': {
      const r = await fetch(B + '/api/staff/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ person: v }) });
      if (!r.ok) return toast(L.failed);
      const d = await r.json(); try { localStorage.setItem('qms.staff', d.token); } catch (er) {}
      S.me = d.me; S.dash = null; S.list = null; location.hash = '#dashboard'; load(); break;
    }
    case 'signout': signOut(); break;
    case 'filter': S.status = S.status === v ? '' : v; if (S.route !== 'dashboard' && S.route !== 'issues') location.hash = '#issues'; render(); break;
    case 'scope': S.scope = v; S.list = null; render(); try { S.list = (await api(B + '/api/issues?scope=' + v)).issues; } catch (er) {} render(); break;
    case 'do': doAction(v); break;
    case 'dial': setTimeout(() => { S.sheet = { kind: 'call' }; render(); }, 400); break;      // after dialling, log the outcome
    case 'sheet': {
      const sh = { kind: v };
      if (v === 'classify') { sh.category = S.detail.issue.category || 'cleaning'; sh.severity = 'major'; }
      S.sheet = sh; render(); break;
    }
    case 'shSev': S.sheet.severity = v; S.sheet.category = (document.getElementById('sh-cat') || {}).value || S.sheet.category; render(); break;
    case 'sheetOk': sheetOk(); break;
    case 'capShoot': capShoot(); break;
    case 'capRetake': S.sheet.url = null; S.sheet.blob = null; render(); break;
    case 'seen': await api(B + '/api/notifications', { body: {} }); S.unread = 0; S.alerts = S.alerts.map((x) => Object.assign(x, { seen: 1 })); render(); break;
    case 'catType': S.catType = v; render(); break;
    case 'editCat': { const e2 = v ? S.catalog.entries.find((x) => x.id === v) : { place_type: S.catType, icon: 'dots', severity: 'minor', category: 'cleaning', active: 1 }; S.sheet = { kind: 'cat', e: Object.assign({}, e2) }; render(); break; }
    case 'toggleCat': { const e2 = S.catalog.entries.find((x) => x.id === v); try { await api(B + '/api/catalog', { body: Object.assign({}, e2, { active: e2.active ? 0 : 1 }) }); await load(); toast(L.saved); } catch (er) { toast(L.failed); } break; }
    case 'promote': S.sheet = { kind: 'cat', e: { place_type: S.catType, name_en: v, name_ar: v, name_tr: v, icon: 'dots', severity: 'minor', category: 'cleaning', active: 1 } }; render(); break;
    case 'qrAct': try { await api(B + '/api/qr/' + encodeURIComponent(b.dataset.id) + '/' + v, { body: {} }); toast(L.saved); loadQr(); } catch (er) { toast(L.failed); } break;
    case 'copy': try { await navigator.clipboard.writeText(v); toast(L.copied); } catch (er) {} break;
    case 'print': window.print(); break;
    case 'openPaste': { const m = String((document.getElementById('paste') || {}).value || '').match(/\/q\/([A-Za-z0-9_-]{16,64})/); if (m) location.href = B + '/q/' + m[1]; break; }
    case 'reset': S.sheet = { kind: 'confirmReset' }; render(); break;
  }
});
window.addEventListener('hashchange', fromHash);
// live SLA countdowns
setInterval(() => {
  document.querySelectorAll('.sla[data-due]').forEach((el) => {
    const left = +el.dataset.due - Date.now();
    el.classList.toggle('late', left < 0); el.classList.toggle('soon', left >= 0 && left < 3600e3);
    const b2 = el.querySelector('b'); if (b2) b2.textContent = left < 0 ? L.overdueBy(span(left)) : L.left(span(left));
  });
}, 20000);
// light polling so new reports and hand-overs appear
setInterval(async () => {
  if (!S.me || document.hidden || S.sheet) return;
  try {
    const me = await api(B + '/api/me'); const changed = me.unread !== S.unread; S.unread = me.unread;
    if (S.route === 'dashboard' || S.route === 'issues') { const [d, l] = await Promise.all([api(B + '/api/dashboard'), api(B + '/api/issues?scope=' + S.scope)]); S.dash = d; S.list = l.issues; render(); }
    else if (changed) render();
  } catch (e) {}
}, 15000);

(async function boot() {
  if (tok()) { try { const me = await api(B + '/api/me'); S.me = me.me; S.rules = me.rules; S.unread = me.unread; } catch (e) { S.me = null; } }
  if (!S.me) return loadPeople();
  fromHash();
})();
