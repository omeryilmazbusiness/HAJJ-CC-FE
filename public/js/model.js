// Calculations shared by every screen. Every KPI, count and label is derived from the stored
// records here, so the screens always reflect what is in storage.

export const ZONES = ['arafat', 'mina'];
export const SECTOR_ORDER = ['TR', 'EG', 'IQ'];
export const SEV_ORDER = { critical: 0, high: 1, medium: 2, low: 3 };
export const ISSUE_FLOW = ['open', 'assigned', 'progress', 'closed'];
export const TASK_FLOW = ['opened', 'progress', 'blocked', 'done'];
export const TENT_STATES = ['done', 'progress', 'delayed', 'blocked', 'pending'];
export const CATS = ['electrical', 'power', 'fire', 'hvac', 'plumbing', 'lighting', 'egress', 'bedding', 'structure', 'service'];
export const TICKET_TO_ISSUE_CAT = { ac: 'hvac', safety: 'electrical', water: 'plumbing', sanitation: 'plumbing', bedding: 'bedding', food: 'service', medical: 'service', transport: 'service' };
export const TICKET_CATS = ['ac', 'safety', 'water', 'sanitation', 'medical', 'food', 'transport', 'bedding'];

/* ---------- pilgrim request escalation: Manager → Supervisor → General Manager → GPM ---------- */
export const TIERS = ['manager', 'supervisor', 'gm', 'gpm'];
// Who holds a request at each tier (a person code or a desk role).
export function tierOwner(t, tier) {
  if (tier === 'manager') return campManager(t.camp);
  if (tier === 'supervisor') return supervisorFor(t.camp);
  if (tier === 'gm') return t.zone === 'mina' ? 'Mina PM' : 'Arafat PM';
  return 'GPM';
}
export const nextTier = (tier) => TIERS[Math.min(TIERS.length - 1, TIERS.indexOf(tier) + 1)];
// Requests a person or desk role must act on now.
export function ticketsFor(data, who) {
  return Object.values(data.tickets).filter((t) => t.status !== 'resolved' && tierOwner(t, t.tier || 'manager') === who);
}

// Field staff. role: manager | supervisor
export const PEOPLE = {
  ahmet: { role: 'manager', init: 'AK' },
  mahmoud: { role: 'manager', init: 'MS' },
  omar: { role: 'manager', init: 'OF' },
  ali: { role: 'supervisor', init: 'AH' },
  sara: { role: 'supervisor', init: 'SM' }
};
export const MANAGERS = ['ahmet', 'mahmoud', 'omar'];
export const SUPERVISORS = ['ali', 'sara'];
// "each task is assigned to the Manager of its camp"
export function campManager(no) { return no === 1 ? 'ahmet' : no <= 3 ? 'mahmoud' : 'omar'; }

export const ckKey = (i) => 'c' + String(i + 1).padStart(2, '0');   // checklist item 0 -> "c01"
export const tKey = (n) => 't' + n;                                  // tent 104 -> "t104"
export const campId = (zone, sector, no) => zone + '-' + sector + '-' + String(no).padStart(2, '0');
export const pad3 = (n) => String(n).padStart(3, '0');

export function scopeZones(role) {
  return role === 'Arafat PM' ? ['arafat'] : role === 'Mina PM' ? ['mina'] : ZONES.slice();
}

/* ---------- camps & tents ---------- */
export function tentIds(camp) {
  const out = [];
  for (let i = 0; i < camp.tentCount; i++) out.push(camp.tentStart + i);
  return out;
}
// Nine tent components (progress 0–100 each). Order matches the 3D markers 1–9:
// shell & site prep, lighting, carpeting, power sockets, AC, sleeping units, luggage storage, fire safety, mosquito traps.
export const COMPONENTS = ['shell', 'lighting', 'carpet', 'sockets', 'hvac', 'sleeping', 'luggage', 'fire', 'mosquito'];
export const PART_W = [20, 10, 10, 9, 15, 15, 5, 11, 5];
// Which open QMS issue category flags which component as "Issue".
export const CAT_TO_COMPONENT = { structure: 0, egress: 0, lighting: 1, electrical: 3, power: 3, hvac: 4, bedding: 5, fire: 7, plumbing: 0 };
export function tentParts(camp, n) {
  const p = camp.tents && camp.tents[tKey(n)];
  return Array.isArray(p) && p.length === COMPONENTS.length ? p.map((v) => Math.max(0, Math.min(100, +v || 0))) : COMPONENTS.map(() => 0);
}
export function partsPct(parts) { return Math.round(parts.reduce((s, v, i) => s + v * PART_W[i], 0) / 100); }
export function tentPct(camp, n) { return partsPct(tentParts(camp, n)); }
export const partsDone = (parts) => parts.filter((v) => v >= 100).length;
// Per-component state for a tent: done | progress | pending | issue (an open QMS issue on that component)
export function componentStates(data, camp, n) {
  const parts = tentParts(camp, n);
  const flagged = {};
  Object.values(data.issues).forEach((i) => {
    if (i.status === 'closed' || i.zone !== camp.zone || i.sector !== camp.sector || i.camp !== camp.no || i.tent !== n) return;
    const c = CAT_TO_COMPONENT[i.cat];
    if (c !== undefined) flagged[c] = i;
  });
  return parts.map((v, k) => ({ k, pct: v, state: flagged[k] ? 'issue' : v >= 100 ? 'done' : v > 0 ? 'progress' : 'pending', issue: flagged[k] || null }));
}
// Tent facts: camp defaults, overridden per tent in tmeta.
export function tentInfo(camp, n) {
  const m = (camp.tmeta && camp.tmeta[tKey(n)]) || {};
  return { contractor: m.contractor || camp.contractor || '', type: m.type || camp.tentType || 'standard', pkg: m.pkg || camp.package || 'A',
    pilgrims: m.pilgrims || camp.pilgrimsPerTent || 0, plan: m.plan !== undefined ? m.plan : (camp.plan || 0), notes: m.notes || {}, at: m.at, by: m.by, auth: m.auth };
}
export function tentBand(pct) { return pct === 100 ? 'v' : pct === 0 ? 'n' : 'p'; }

export function campStats(camp) {
  // tentsPct = average tent readiness; checkPct = ministry checklist items approved
  let parts = 0;
  const ids = tentIds(camp);
  const bands = { v: 0, p: 0, n: 0 };
  ids.forEach((n) => { const k = tentPct(camp, n); parts += k; bands[tentBand(k)]++; });
  const tentsPct = ids.length ? parts / ids.length : 0;
  let approved = 0, returned = 0;
  for (let i = 0; i < 10; i++) {
    const c = camp.checklist && camp.checklist[ckKey(i)];
    if (c && c.s === 'approved') approved++;
    else if (c && c.s === 'returned') returned++;
  }
  const checkPct = approved * 10;
  return { tentsPct, checkPct, pct: (tentsPct + checkPct) / 2, approved, returned, bands, tents: ids.length };
}
export function campBand(pct) { pct = Math.round(pct); return pct >= 85 ? 'ok' : pct >= 60 ? 'risk' : 'crit'; }

export function zoneCamps(data, zone) {
  return Object.values(data.camps).filter((c) => c.zone === zone)
    .sort((a, b) => SECTOR_ORDER.indexOf(a.sector) - SECTOR_ORDER.indexOf(b.sector) || a.no - b.no);
}
export function sectorCamps(data, zone, sector) {
  return zoneCamps(data, zone).filter((c) => c.sector === sector);
}

export function zoneStats(data, zone) {
  const camps = zoneCamps(data, zone);
  let sum = 0, approved = 0, returned = 0;
  const sectors = {};
  camps.forEach((c) => {
    const s = campStats(c);
    sum += s.pct; approved += s.approved; returned += s.returned;
    const sec = sectors[c.sector] || (sectors[c.sector] = { code: c.sector, camps: [], sum: 0, ok: 0, risk: 0, crit: 0 });
    sec.camps.push({ camp: c, stats: s, band: campBand(s.pct) });
    sec.sum += s.pct;
    sec[campBand(s.pct)]++;
  });
  const sectorList = SECTOR_ORDER.filter((k) => sectors[k]).map((k) => Object.assign(sectors[k], { pct: sectors[k].sum / sectors[k].camps.length }));
  const issues = Object.values(data.issues).filter((i) => i.zone === zone && i.status !== 'closed');
  return {
    nusuk: camps.length ? sum / camps.length : 0,
    compliance: approved + returned ? (approved / (approved + returned)) * 100 : 0,
    open: issues.length,
    critical: issues.filter((i) => i.sev === 'critical').length,
    sectors: sectorList,
    campCount: camps.length
  };
}

export const dayKey = (t) => {
  const d = new Date(t);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};

// 30 daily points ending today, from the stored snapshots. A day with no snapshot repeats the
// previous value; today is always the live value.
export function trendSeries(zoneDoc, todayValue, now) {
  const hist = {};
  const sorted = ((zoneDoc && zoneDoc.history) || []).slice().sort((a, b) => (a.d < b.d ? -1 : 1));
  sorted.forEach((h) => { hist[h.d] = h.v; });
  const start = dayKey(now - 29 * 864e5);
  let last = null;
  sorted.forEach((h) => { if (h.d < start) last = h.v; });
  const pts = [];
  for (let i = 29; i >= 0; i--) {
    const k = dayKey(now - i * 864e5);
    if (i === 0) last = todayValue;
    else if (hist[k] !== undefined) last = hist[k];
    pts.push(last);
  }
  const first = pts.findIndex((v) => v !== null);
  for (let i = 0; i < first; i++) pts[i] = pts[first];
  return pts;
}
export function yesterdayValue(zoneDoc, now) {
  const k = dayKey(now - 864e5);
  let v = null;
  ((zoneDoc && zoneDoc.history) || []).forEach((h) => { if (h.d <= k && (v === null || h.d >= v.d)) v = h; });
  return v ? v.v : null;
}

/* ---------- issues ---------- */
// Response SLA for a QMS issue, by urgency (hours). Stored on new issues as slaH.
export const ISSUE_SLA_H = { critical: 4, high: 12, medium: 24, low: 48 };
export function issueDue(i) { return i.createdAt + (i.slaH || ISSUE_SLA_H[i.sev] || 24) * 3600e3; }
export function supervisorFor(camp) { return SUPERVISORS[camp % 2]; }
export function nextId(map, prefix, width) {
  let max = 0;
  Object.keys(map).forEach((id) => { const n = parseInt(id.replace(/\D/g, ''), 10); if (n > max) max = n; });
  return prefix + String(max + 1).padStart(width, '0');
}
export function sortBySevThenNew(a, b) {
  return (SEV_ORDER[a.sev] - SEV_ORDER[b.sev]) || (b.createdAt - a.createdAt);
}

/* ---------- tasks ---------- */
export function taskDue(t) { return t.dueAt || (t.createdAt + t.slaH * 3600e3); }
export function taskTents(t) {
  return Object.keys(t.tents || {}).map((k) => Object.assign({ n: parseInt(k.slice(1), 10), key: k }, t.tents[k]))
    .sort((a, b) => a.n - b.n);
}
export function taskProgress(t) {
  if (t.status === 'done') return 1;
  const tents = taskTents(t);
  if (!tents.length) return t.status === 'opened' ? 0 : 0.5;
  let s = 0;
  tents.forEach((x) => { s += x.s === 'done' ? 1 : (x.s === 'progress' || x.s === 'delayed') ? (x.pct || 50) / 100 : 0; });
  return s / tents.length;
}
export function tentCounts(t) {
  const c = { done: 0, progress: 0, delayed: 0, blocked: 0, pending: 0 };
  taskTents(t).forEach((x) => { c[x.s] = (c[x.s] || 0) + 1; });
  return c;
}
// Pace label compares the share of work done against the share of the SLA window used.
export function taskPace(t, now) {
  const due = taskDue(t);
  if (t.status === 'done') return (t.doneAt || now) <= due ? 'met' : 'missed';
  if (now > due) return 'behind';
  const used = (now - t.createdAt) / (t.slaH * 3600e3);
  const p = taskProgress(t);
  if (p === 0 && t.status === 'opened') return used <= 0.25 ? 'notStarted' : 'behind';
  const d = p - used;
  return d < -0.25 ? 'behind' : d < -0.05 ? 'slightly' : d > 0.15 ? 'ahead' : 'onTrack';
}
export function paceTone(p) {
  return { met: 'green', missed: 'red', behind: 'red', slightly: 'amber', notStarted: 'grey', onTrack: 'green', ahead: 'green' }[p];
}

/* ---------- formatting helpers (language-neutral) ---------- */
export function durParts(ms) {
  const m = Math.max(0, Math.round(Math.abs(ms) / 60000));
  if (m < 60) return { m };
  const h = Math.floor(m / 60), rm = m % 60;
  if (h < 24) return { h, m: rm };
  return { d: Math.floor(h / 24), h: h % 24 };
}
