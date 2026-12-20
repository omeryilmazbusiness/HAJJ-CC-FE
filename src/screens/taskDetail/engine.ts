// @ts-nocheck
/* eslint-disable */
/** TaskDetail engine — ported 1:1 from design artboard 07. All data in this module is MOCK data. */
import { DCLogic } from '../../dc/DCLogic';

export class TaskDetailEngine extends DCLogic {
constructor(props) {
super(props);
this.state = {
menu: false, cmp: 'none', fPlan: { 'Ahead': 0, 'On track': 0, 'Slightly behind': 0, 'Behind': 0, 'Not started': 0, 'Completed': 0 }, tMenu: false, tF: { late: 0, prog: 0, done: 0, blk: 0, pend: 0 }, q: '', exp: {}, det: '', sec: 'overview', tentPop: '', imp: '', fileName: '', rows: [], flash: 0,
fSector: 'All',
fStatus: { 'Opened': 0, 'In Progress': 0, 'Blocked': 0, 'Done': 0 },
fRole: { Supervisor: 0, Manager: 0 },
fPrio: { Critical: 0, High: 0, Medium: 0, Low: 0 },
fWho: { 'Ahmet K.': 0, 'Mahmoud S.': 0, 'Omar F.': 0, 'Ali H.': 0, 'Sara M.': 0 },
tasks: [
{ id: 'T-2044', title: 'Replace exposed wiring', desc: 'Isolate the circuit, then replace the damaged cable run at the tent entrance.', sector: 'Arafat', camp: 'Camp 7', tent: '212', prio: 'Critical', who: '', spec: 'NNNNNNNNNNNN', sla: '2h', el: 85, left: '18m left' },
{ id: 'T-2040', title: 'Re-inspect fire extinguishers', desc: 'Check pressure and tags on every extinguisher in the camp row.', sector: 'Arafat', camp: 'Camp 3', tent: '031', prio: 'High', who: 'Mahmoud S.', spec: 'NNNNNNNNNNNN', sla: '8h', el: 38, left: '5h left' },
{ id: 'T-2036', title: 'Submit Nusuk checklist', desc: 'Complete and submit the Ministry Nusuk readiness checklist.', sector: 'Arafat', camp: 'Camp 1', tent: '', prio: 'Medium', who: 'Sara M.', spec: 'NNNNNNNNNNNN', sla: '24h', el: 10, left: '22h left' },
{ id: 'T-2035', title: 'Restock hygiene kits', desc: 'Deliver 40 hygiene kits to the camp storeroom.', sector: 'Mina', camp: 'Camp 2', tent: '', prio: 'Medium', who: 'Omar F.', spec: 'NNNNNNNNNNNN', sla: '48h', el: 15, left: '41h left' },
{ id: 'T-2041', title: 'Replace HVAC compressor', desc: 'Swap the failed compressor and confirm cooling holds at 24 °C.', sector: 'Arafat', camp: 'Camp 1', tent: '104', prio: 'Critical', who: 'Ahmet K.', spec: 'DDDDDLPPNNNN', sla: '4h', el: 56, left: '1h 45m left' },
{ id: 'T-2039', title: 'Fix Fonten water joint', desc: 'Reseal the leaking joint and dry the floor near the sleeping area.', sector: 'Arafat', camp: 'Camp 2', tent: '064', prio: 'High', who: 'Mahmoud S.', spec: 'DDDPNNNNNNNN', sla: '12h', el: 25, left: '9h left' },
{ id: 'T-2037', title: 'Install emergency lighting', desc: 'Mount and test battery lighting along the main aisle.', sector: 'Mina', camp: 'Camp 5', tent: '', prio: 'High', who: 'Ali H.', spec: 'DPNNNNNNNNNN', sla: '24h', el: 20, left: '19h left' },
{ id: 'T-2034', title: 'Anchor check, sector 3', desc: 'Inspect guy ropes and ground anchors on all tents in the row.', sector: 'Arafat', camp: 'Camp 3', tent: '', prio: 'Medium', who: 'Ahmet K.', spec: 'DNNNNNNNNNNN', sla: '48h', el: 5, left: '45h left' },
{ id: 'T-2038', title: 'Clear emergency exit path', desc: 'Move the stacked supply crates away from the rear fire exit.', sector: 'Arafat', camp: 'Camp 5', tent: '118', prio: 'Critical', who: 'Ali H.', spec: 'BBBBBBBBBBBB', sla: '6h', el: 100, left: 'Overdue 3h', reason: 'Supply crates need the structural team. Escalated to Supervisor.' },
{ id: 'T-2032', title: 'Replace AC unit', desc: 'Install the spare AC unit once it arrives from the supplier.', sector: 'Arafat', camp: 'Camp 1', tent: '087', prio: 'High', who: 'Ahmet K.', spec: 'BBBBBBBBBBBB', sla: '24h', el: 100, left: 'Overdue 1d', reason: 'Spare unit not in stock. Supplier ETA tomorrow.' },
{ id: 'T-2033', title: 'Repair Fonten water joint', desc: 'Joint replaced and pressure-tested with no leaks.', sector: 'Arafat', camp: 'Camp 2', tent: '', prio: 'High', who: 'Mahmoud S.', spec: 'DDDDDDDDDDDD', sla: '12h', el: 100, left: 'Met SLA' },
{ id: 'T-2030', title: 'Fire safety walkthrough', desc: 'Walkthrough completed and findings logged in QMS.', sector: 'Arafat', camp: 'Camp 1', tent: '', prio: 'Medium', who: 'Sara M.', spec: 'DDDDDDDDDDDD', sla: '24h', el: 100, left: 'Met SLA' },
{ id: 'T-2029', title: 'Mattress delivery check', desc: 'All delivered mattresses counted and matched to the order.', sector: 'Mina', camp: 'Camp 7', tent: '', prio: 'Medium', who: 'Ali H.', spec: 'DDDDDDDDDDDD', sla: '24h', el: 100, left: 'Met SLA' },
{ id: 'T-2027', title: 'Signage replacement', desc: 'Worn exit and extinguisher signs replaced.', sector: 'Arafat', camp: 'Camp 4', tent: '', prio: 'Medium', who: 'Ahmet K.', spec: 'DDDDDDDDDDDD', sla: '48h', el: 100, left: 'Met SLA' }
]
};
this.state.det = 'T-2041'; this.state.sec = 'tents'; this.state.tentPop = '103';
}
tentsOf(t) {
const camp = parseInt(String(t.camp).replace(/\D/g, ''), 10) || 1;
const start = t.tent ? Math.max(1, parseInt(t.tent, 10) - 6) : 100 + camp * 20;
const PP = ['Work finished, waiting for QMS to verify the photo.', 'Technician is on site and finishing today.', 'Photo evidence is pending upload from the field inspector.'];
const NN = ['Not started: scheduled after the previous tent is finished.', 'Waiting for materials to be delivered to the camp store.'];
const LL = ['Tent was locked and the occupants were away at prayer. Access is possible after 14:00.', 'Technician was reassigned to an urgent fire-safety job.'];
const K = { D: 'done', P: 'prog', L: 'late', B: 'blk', N: 'pend' };
return t.spec.split('').map((c, i) => {
const k = K[c];
const n = ('000' + (start + i)).slice(-3);
let pct = 0, timer = 'Not started', reason = '';
if (k === 'done') { pct = 100; timer = 'Done ' + (1 + (i % 5)) + 'h ago'; }
if (k === 'prog') { pct = 45 + ((i * 17) % 35); timer = (1 + (i % 3)) + 'h ' + ((i * 10) % 60) + 'm left'; reason = PP[i % PP.length]; }
if (k === 'late') { pct = 20 + ((i * 13) % 20); timer = 'Overdue ' + (10 + ((i * 7) % 50)) + 'm'; reason = LL[i % LL.length]; }
if (k === 'blk') { pct = (i * 7) % 25; timer = 'Blocked'; reason = t.reason || 'Blocked by an external dependency.'; }
if (k === 'pend') { reason = NN[i % NN.length]; }
return { n: n, k: k, pct: pct, timer: timer, reason: reason };
});
}
statusOf(t) {
const ks = this.tentsOf(t).map((x) => x.k);
if (ks.every((k) => k === 'done')) return 'Done';
if (ks.every((k) => k === 'blk')) return 'Blocked';
if (ks.some((k) => k === 'prog' || k === 'done' || k === 'late')) return 'In Progress';
return 'Opened';
}
progOf(t, st) {
const tn = this.tentsOf(t);
const pg = Math.round(tn.reduce((a, x) => a + x.pct, 0) / tn.length);
const dl = pg - t.el;
let state, sc;
if (st === 'Done') { state = 'Completed'; sc = '#34D399'; }
else if (st === 'Opened' && t.el < 20) { state = 'Not started'; sc = '#94A3B8'; }
else if (dl >= 5) { state = 'Ahead'; sc = '#34D399'; }
else if (dl >= -5) { state = 'On track'; sc = '#34D399'; }
else if (dl > -20) { state = 'Slightly behind'; sc = '#F59E0B'; }
else { state = 'Behind'; sc = '#FB7185'; }
return {
pg: pg, state: state, sc: sc,
elSty: 'height:4px;border-radius:2px;background:#818CF8;width:' + t.el + '%',
prSty: 'height:4px;border-radius:2px;background:' + sc + ';width:' + pg + '%',
tickSty: 'position:absolute;top:-3px;width:2px;height:10px;border-radius:1px;background:#E2E8F0;left:' + Math.min(t.el, 99) + '%'
};
}
genRows() {
const src = [
['Deliver extra blankets', 'Qty 60 blankets requested by tent leaders.', 'Mina', 'Camp 2', '145', 'Medium'],
['Gas smell near kitchen tent', 'Strong gas smell reported. Check the line and shut off the supply.', 'Mina', 'Camp 4', '081', 'Critical'],
['Update signage count', 'Qty 12 exit signs missing in the row.', 'Arafat', 'Camp 5', '020', 'Low'],
['Replace broken AC fan', 'Outdoor unit fan blade is broken and noisy.', 'Arafat', 'Camp 3', '054', 'High'],
['Blocked fire exit at supply tent', 'Crates stacked against the exit door. Clear and re-check width.', 'Arafat', 'Camp 6', '190', 'Critical'],
['Replace flickering light', 'Sleeping area light flickers every few seconds.', 'Mina', 'Camp 5', '133', 'Medium'],
['Loose tent anchor ropes', 'Qty 8 anchors need re-tensioning before the wind picks up.', 'Arafat', 'Camp 1', '112', 'High'],
['Water shortage in washing area', 'No water since morning. Check the pump and tank level.', 'Mina', 'Camp 2', '', 'High']
];
const ord = { Critical: 0, High: 1, Medium: 2, Low: 3 };
const sla = { Critical: '2h', High: '6h', Medium: '24h', Low: '48h' };
return src.slice().sort((a, b) => ord[a[5]] - ord[b[5]]).map((x) => ({ title: x[0], desc: x[1], sector: x[2], camp: x[3], tent: x[4], prio: x[5], sla: sla[x[5]], who: this.mgr(x[3]) }));
}
mgr(camp) {
const m = { 'Camp 1': 'Ahmet K.', 'Camp 7': 'Ahmet K.', 'Camp 2': 'Mahmoud S.', 'Camp 3': 'Mahmoud S.', 'Camp 4': 'Omar F.', 'Camp 5': 'Omar F.', 'Camp 6': 'Omar F.' };
return m[camp] || 'Ahmet K.';
}
renderVals() {
const s = this.state;
const PEOPLE = { 'Ahmet K.': 'Manager', 'Mahmoud S.': 'Manager', 'Omar F.': 'Manager', 'Ali H.': 'Supervisor', 'Sara M.': 'Supervisor' };
const circ = 'M3 12a9 9 0 1018 0 9 9 0 10-18 0z';
const PR = {
Critical: { c: '#FB7185', d: 'M12 3l10 18H2L12 3zM12 10v5M12 18v.5' },
High: { c: '#F59E0B', d: 'M7 11l5-5 5 5M7 18l5-5 5 5' },
Medium: { c: '#94A3B8', d: 'M5 9h14M5 15h14' },
Low: { c: '#64748B', d: circ + 'M8 12h8' }
};
const RK = { Manager: { c: '#38BDF8', d: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z' }, Supervisor: { c: '#F59E0B', d: 'M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5L3 8z' } };
const anyOf = (o) => Object.keys(o).some((k) => o[k]);
const q = (s.q || '').toLowerCase();
const vis = (t) => {
if (s.fSector !== 'All' && t.sector !== s.fSector) return false;
if (anyOf(s.fStatus) && !s.fStatus[this.statusOf(t)]) return false;
if (anyOf(s.fPrio) && !s.fPrio[t.prio]) return false;
if (anyOf(s.fPlan) && !s.fPlan[this.progOf(t, this.statusOf(t)).state]) return false;
if (anyOf(s.fWho) && !s.fWho[t.who]) return false;
if (anyOf(s.fRole) && !(t.who && s.fRole[PEOPLE[t.who]])) return false;
if (q && (t.title + ' ' + t.id + ' ' + t.desc).toLowerCase().indexOf(q) < 0) return false;
return true;
};
const mk = (t) => {
const pr = PR[t.prio];
const role = PEOPLE[t.who] || '';
const rk = RK[role] || RK.Manager;
const st = this.statusOf(t);
const pg = this.progOf(t, st);
const state = pg.state, sc = pg.sc;
const expd = !!s.exp[t.id];
const crit = t.prio === 'Critical';
return {
id: t.id, title: t.title, desc: t.desc, sector: t.sector, loc: t.camp + (t.tent ? ' · Tent ' + t.tent : ' · All tents'),
pc: pr.c, pd: pr.d, pl: t.prio + ' priority',
has: !!t.who, none: !t.who, who: t.who, role: role, rc: rk.c, rd: rk.d,
reason: !!t.reason, reasonTxt: t.reason || '',
sla: t.sla, left: t.left, state: state, stc: sc, pcol: sc, el: t.el, pr: pg.pg, elSty: pg.elSty, prSty: pg.prSty, tickSty: pg.tickSty,
open: () => this.setState({ det: t.id, sec: 'overview', tentPop: '', tMenu: false, tF: { late: 0, prog: 0, done: 0, blk: 0, pend: 0 } }),
toggle: () => { const e = Object.assign({}, this.state.exp); e[t.id] = e[t.id] ? 0 : 1; this.setState({ exp: e }); },
expStr: expd ? 'true' : 'false',
chevSty: 'transition:transform .2s ease;transform:rotate(' + (expd ? '180' : '0') + 'deg)',
barsSty: 'overflow:hidden;transition:max-height .25s ease,opacity .2s ease;max-height:' + (expd ? '100px' : '0') + ';opacity:' + (expd ? '1' : '0'),
cardSty: 'display:block;text-decoration:none;color:inherit;padding:16px;border-radius:14px;margin-bottom:12px;background:rgba(255,255,255,0.04);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);box-shadow:' + (crit ? '0 0 0 1px rgba(251,113,133,0.2),0 0 22px rgba(251,113,133,0.2)' : '0 8px 24px rgba(0,0,0,0.35)') + ';border:1px solid ' + (crit ? 'rgba(251,113,133,0.7)' : 'rgba(255,255,255,0.08)'),
aria: t.id + ', ' + t.title + ', ' + t.camp + (t.tent ? ', Tent ' + t.tent : '') + ', ' + t.prio + ' priority'
};
};
const CHK = circ + 'M8 12.5l2.7 2.7L16 9.5';
const CLK = circ + 'M12 7v5l3 2';
const ALR = 'M12 3l10 18H2L12 3zM12 10v5M12 18v.5';
const HRG = 'M6 3h12M6 21h12M7 3v3.5c0 2 2 3.2 5 5.5-3 2.3-5 3.5-5 5.5V21M17 3v3.5c0 2-2 3.2-5 5.5 3 2.3 5 3.5 5 5.5V21';
const BLK = circ + 'M5.6 5.6l12.8 12.8';
const TS = {
done: { d: CHK, c: '#34D399', l: 'Done', bg: 'rgba(52,211,153,0.07)', bd: 'rgba(52,211,153,0.35)' },
prog: { d: CLK, c: '#F59E0B', l: 'In progress', bg: 'rgba(245,158,11,0.08)', bd: 'rgba(245,158,11,0.4)' },
late: { d: ALR, c: '#FB923C', l: 'Delayed', bg: 'rgba(251,146,60,0.08)', bd: 'rgba(251,146,60,0.55)' },
blk: { d: BLK, c: '#FB7185', l: 'Blocked', bg: 'rgba(251,113,133,0.08)', bd: 'rgba(251,113,133,0.55)' },
pend: { d: HRG, c: '#94A3B8', l: 'Pending', bg: 'rgba(255,255,255,0.03)', bd: 'rgba(255,255,255,0.1)' }
};
const SD = { 'Opened': { c: '#38BDF8', d: circ + 'M9.5 12a2.5 2.5 0 105 0 2.5 2.5 0 10-5 0z' }, 'In Progress': { c: '#F59E0B', d: CLK }, 'Blocked': { c: '#FB7185', d: BLK }, 'Done': { c: '#34D399', d: CHK } };
const dt = s.det ? s.tasks.filter((x) => x.id === s.det)[0] : null;
const dtn = dt ? this.tentsOf(dt) : [];
const stNow = dt ? this.statusOf(dt) : 'Opened';
const pgNow = dt ? this.progOf(dt, stNow) : { pg: 0, state: '', sc: '#94A3B8', elSty: '', prSty: '', tickSty: '' };
const cc = (k) => dtn.filter((x) => x.k === k).length;
const started = dtn.filter((x) => x.k === 'prog' || x.k === 'done' || x.k === 'late').length;
const dRole = dt ? (PEOPLE[dt.who] || '') : '';
const dRk = RK[dRole] || RK.Manager;
const dPr = dt ? PR[dt.prio] : PR.Medium;
const m = dt ? {
id: dt.id, title: dt.title, desc: dt.desc, loc: dt.camp + (dt.tent ? ' · Tent ' + dt.tent : ' · All tents'), sector: dt.sector, camp: dt.camp, nTents: dtn.length, sla: dt.sla, left: dt.left,
prio: dt.prio + ' priority', pc: dPr.c, pd: dPr.d, state: stNow, stc: SD[stNow].c, std: SD[stNow].d,
has: !!dt.who, none: !dt.who, who: dt.who, role: dRole, rc: dRk.c, rd: dRk.d,
el: dt.el, pr: pgNow.pg, elSty: pgNow.elSty, prSty: pgNow.prSty, tickSty: pgNow.tickSty, pcol: pgNow.sc, prState: pgNow.state,
ruleTxt: 'In Progress as soon as one tent has started. Done only when all ' + dtn.length + ' tents are done. Blocked only when all ' + dtn.length + ' tents are blocked. Right now ' + started + ' of ' + dtn.length + ' tents have started, so the task is ' + stNow + '.',
qms: 'QMS-0' + (parseInt(dt.id.slice(2), 10) - 1646) + ' · ' + dt.title
} : { id: '', title: '', desc: '', loc: '', sector: '', camp: '', nTents: 0, sla: '', left: '', prio: '', pc: '#94A3B8', pd: '', state: '', stc: '#94A3B8', std: '', has: false, none: true, who: '', role: '', rc: '#38BDF8', rd: '', el: 0, pr: 0, elSty: '', prSty: '', tickSty: '', pcol: '#94A3B8', prState: '', ruleTxt: '', qms: '' };
const tFcnt = (k) => dtn.filter((x) => x.k === k).length;
const tAny = Object.keys(s.tF).some((k) => s.tF[k]);
const dTents = dtn.filter((x) => !tAny || s.tF[x.k]).map((x) => {
const z = TS[x.k];
const open = x.k !== 'done';
const on = s.tentPop === x.n;
return {
n: x.n, sla: dt.sla, timer: x.timer, col: z.c, d: z.d, stLabel: z.l,
aria: 'Tent ' + x.n + ', ' + z.l + ', ' + x.pct + '% complete' + (open ? ', show reason' : ''),
pressed: on ? 'true' : 'false',
sty: 'position:relative;height:104px;border-radius:12px;padding:0;text-align:left;font-family:inherit;color:inherit;background:' + z.bg + ';border:1px solid ' + z.bd + ';cursor:' + (open ? 'pointer' : 'default') + ';box-shadow:' + (on ? '0 0 0 2px #38BDF8' : '0 1px 2px rgba(0,0,0,0.4)'),
barSty: 'display:block;height:100%;border-radius:2px;width:' + x.pct + '%;background:' + z.c,
pick: () => { if (open) this.setState({ tentPop: x.n }); }
};
});
const pt = dtn.filter((x) => x.n === s.tentPop && x.k !== 'done')[0];
const pz = pt ? TS[pt.k] : TS.pend;
const RAIL = [['Overview', circ + 'M12 11v5M12 8v.5', 'overview'], ['Tents', 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z', 'tents'], ['Timeline', CLK, 'tl'], ['Activity', 'M4 5h16v11H9l-5 4V5z', 'act'], ['QMS ticket', 'M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1', 'qms']];
const rail = RAIL.map((r) => ({ label: r[0], d: r[1], pressed: s.sec === r[2] ? 'true' : 'false', on: () => this.setState({ sec: r[2], tentPop: '' }), sty: 'width:48px;height:48px;border-radius:12px;border:0;cursor:pointer;display:flex;align-items:center;justify-content:center;' + (s.sec === r[2] ? 'color:#38BDF8;background:rgba(56,189,248,0.14)' : 'color:#64748B;background:transparent') }));
const tline = dt ? [
{ d: 'M12 5v14M5 12h14', col: '#38BDF8', t: 'Task created by General Manager', m: 'Today 07:12' },
{ d: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.6-6 8-6s8 2 8 6', col: '#38BDF8', t: dt.who ? 'Assigned to ' + dt.who : 'Waiting for assignment', m: 'Today 07:14' },
{ d: CLK, col: '#F59E0B', t: started + ' of ' + dtn.length + ' tents started', m: 'Updated from tent states' },
{ d: SD[stNow].d, col: SD[stNow].c, t: 'Task status derived: ' + stNow, m: 'Automatic' }
] : [];
const acts = dt ? [
{ ini: dt.who ? dt.who.split(' ').map((w) => w[0]).join('') : '?', who: dt.who || 'Unassigned', time: '10:05', txt: 'Started with the first tents. I will update the tent states as each one is verified.' },
{ ini: 'GM', who: 'General Manager', time: '10:20', txt: 'Please keep the delayed tents flagged with a clear reason.' }
] : [];
const L = { 'Opened': [], 'In Progress': [], 'Blocked': [], 'Done': [] };
let shown = 0;
s.tasks.forEach((t) => { if (vis(t)) { shown++; L[this.statusOf(t)].push(mk(t)); } });
const cmpList = [];
if (s.cmp !== 'none') {
const vt = s.tasks.filter((t) => vis(t));
const sum = (arr, label) => { if (!arr.length) return; const ex = Math.round(arr.reduce((a, t) => a + t.el, 0) / arr.length); const ac = Math.round(arr.reduce((a, t) => a + this.progOf(t, this.statusOf(t)).pg, 0) / arr.length); const d = ac - ex; cmpList.push({ label: label, n: arr.length + (arr.length === 1 ? ' task' : ' tasks'), ex: ex, ac: ac, dTxt: (d >= 0 ? '+' : '') + d + '%', dc: d >= -5 ? '#34D399' : d > -20 ? '#F59E0B' : '#FB7185' }); };
if (s.cmp === 'tasks') sum(vt, 'All tasks');
else ['Ahmet K.', 'Mahmoud S.', 'Omar F.', 'Ali H.', 'Sara M.'].forEach((n) => sum(vt.filter((t) => t.who === n), n));
}
const mkOpt = (grp, key, label, type) => ({
id: 'g-' + grp + '-' + key.replace(/[^A-Za-z]/g, '_'), name: 'g-' + grp, type: type, label: label,
checked: type === 'radio' ? s.fSector === key : !!s[grp][key],
toggle: () => {
if (type === 'radio') { this.setState({ fSector: key }); return; }
const g = Object.assign({}, this.state[grp]); g[key] = g[key] ? 0 : 1; const o = {}; o[grp] = g; this.setState(o);
}
});
const mkAll = (grp, label) => ({ id: 'g-' + grp + '-all', name: 'g-' + grp + '-all', type: 'checkbox', label: label, checked: !anyOf(s[grp]), toggle: () => { const g = {}; Object.keys(this.state[grp]).forEach((k) => { g[k] = 0; }); const o = {}; o[grp] = g; this.setState(o); } });
const cnt = (o) => Object.keys(o).filter((k) => o[k]).length;
const fCount = (s.fSector !== 'All' ? 1 : 0) + cnt(s.fStatus) + cnt(s.fRole) + cnt(s.fPrio) + cnt(s.fWho) + cnt(s.fPlan) + (s.cmp !== 'none' ? 1 : 0);
const setRow = (i, f) => (e) => { const r = this.state.rows.slice(); const n = Object.assign({}, r[i]); n[f] = e && e.target ? e.target.value : ''; if (f === 'camp') n.who = this.mgr(n.camp); r[i] = n; this.setState({ rows: r }); };
const optsOf = (vals, cur) => vals.map((v) => ({ v: v, sel: v === cur }));
const rows = s.rows.map((r, i) => ({
n: i + 1, title: r.title, desc: r.desc, tent: r.tent,
prioOpts: optsOf(['Critical', 'High', 'Medium', 'Low'], r.prio),
campOpts: optsOf(['Camp 1', 'Camp 2', 'Camp 3', 'Camp 4', 'Camp 5', 'Camp 6', 'Camp 7'], r.camp),
slaOpts: optsOf(['2h', '4h', '6h', '12h', '24h', '48h'], r.sla),
whoOpts: optsOf(['Ahmet K.', 'Mahmoud S.', 'Omar F.'], r.who),
onTitle: setRow(i, 'title'), onDesc: setRow(i, 'desc'), onTent: setRow(i, 'tent'), onPrio: setRow(i, 'prio'), onCamp: setRow(i, 'camp'), onSla: setRow(i, 'sla'), onWho: setRow(i, 'who'),
remove: () => { const r2 = this.state.rows.slice(); r2.splice(i, 1); this.setState({ rows: r2 }); }
}));
return {
detOpen: !!dt, m: m, tents: dTents, rail: rail, tline: tline, acts: acts,
c: { done: cc('done'), prog: cc('prog'), late: cc('late'), blk: cc('blk'), pend: cc('pend') },
secOv: s.sec === 'overview', secTents: s.sec === 'tents', secTl: s.sec === 'tl', secAct: s.sec === 'act', secQms: s.sec === 'qms',
hasPop: !!pt, pop: pt ? { n: pt.n, stLabel: pz.l, col: pz.c, d: pz.d, border: pz.bd, reason: pt.reason, sla: dt.sla, timer: pt.timer, pct: pt.pct } : { n: '', stLabel: '', col: '#94A3B8', d: '', border: 'rgba(255,255,255,0.1)', reason: '', sla: '', timer: '', pct: 0 },
closePop: () => this.setState({ tentPop: '' }), closeDet: () => this.setState({ det: '', tentPop: '' }),
onDetKey: (e) => { if (e && e.key === 'Escape') { if (this.state.tMenu) this.setState({ tMenu: false }); else if (this.state.tentPop) this.setState({ tentPop: '' }); else this.setState({ det: '' }); } },
tMenu: s.tMenu, tMenuStr: s.tMenu ? 'true' : 'false', tHas: tAny, tCount: Object.keys(s.tF).filter((k) => s.tF[k]).length, tShown: dTents.length,
toggleTMenu: () => this.setState({ tMenu: !this.state.tMenu }), closeTMenu: () => this.setState({ tMenu: false }),
tClear: () => this.setState({ tF: { late: 0, prog: 0, done: 0, blk: 0, pend: 0 } }),
tOpts: [{ id: 'tf-all', label: 'All Tents', n: dtn.length, d: circ, col: '#38BDF8', checked: !tAny, toggle: () => this.setState({ tF: { late: 0, prog: 0, done: 0, blk: 0, pend: 0 } }) }].concat([['late', 'Delayed / Late', '#FB923C', ALR], ['prog', 'In Progress', '#F59E0B', CLK], ['done', 'Done', '#34D399', CHK], ['blk', 'Blocked', '#FB7185', BLK], ['pend', 'Pending', '#94A3B8', HRG]].map((k) => ({ id: 'tf-' + k[0], label: k[1], n: tFcnt(k[0]), d: k[3], col: k[2], checked: !!s.tF[k[0]], toggle: () => { const g = Object.assign({}, this.state.tF); g[k[0]] = g[k[0]] ? 0 : 1; this.setState({ tF: g }); } }))),
lOpen: L['Opened'], lProg: L['In Progress'], lBlk: L['Blocked'], lDone: L['Done'],
nOpen: L['Opened'].length, nProg: L['In Progress'].length, nBlk: L['Blocked'].length, nDone: L['Done'].length,
total: s.tasks.length, shown: shown, hasFilter: fCount > 0, fCount: fCount,
menuOpen: s.menu, menuStr: s.menu ? 'true' : 'false',
toggleMenu: () => this.setState({ menu: !this.state.menu }), closeMenu: () => this.setState({ menu: false }),
clearAll: () => this.setState({ cmp: 'none', fPlan: { 'Ahead': 0, 'On track': 0, 'Slightly behind': 0, 'Behind': 0, 'Not started': 0, 'Completed': 0 }, fSector: 'All', fStatus: { 'Opened': 0, 'In Progress': 0, 'Blocked': 0, 'Done': 0 }, fRole: { Supervisor: 0, Manager: 0 }, fPrio: { Critical: 0, High: 0, Medium: 0, Low: 0 }, fWho: { 'Ahmet K.': 0, 'Mahmoud S.': 0, 'Omar F.': 0, 'Ali H.': 0, 'Sara M.': 0 } }),
statusOpts: [mkAll('fStatus', 'All Statuses')].concat(['Opened', 'In Progress', 'Blocked', 'Done'].map((k) => mkOpt('fStatus', k, k, 'checkbox'))),
prioOpts: [mkAll('fPrio', 'All Priorities')].concat(['Critical', 'High', 'Medium', 'Low'].map((k) => mkOpt('fPrio', k, k, 'checkbox'))),
roleOpts: [mkAll('fRole', 'All Roles')].concat(['Supervisor', 'Manager'].map((k) => mkOpt('fRole', k, k, 'checkbox'))),
sectorOpts: ['All', 'Arafat', 'Mina'].map((k) => mkOpt('fSector', k, k === 'All' ? 'All Sectors' : k, 'radio')),
whoOpts: [mkAll('fWho', 'All Assignees')].concat(['Ahmet K.', 'Mahmoud S.', 'Omar F.', 'Ali H.', 'Sara M.'].map((k) => mkOpt('fWho', k, k + ' · ' + PEOPLE[k], 'checkbox'))),
planOpts: [mkAll('fPlan', 'All Schedule States')].concat([['Ahead', 'Ahead of plan'], ['On track', 'On track'], ['Slightly behind', 'Slightly behind'], ['Behind', 'Behind plan'], ['Not started', 'Not started'], ['Completed', 'Completed']].map((k) => mkOpt('fPlan', k[0], k[1], 'checkbox'))),
cmpOpts: [['none', 'No comparison'], ['tasks', 'All tasks'], ['managers', 'All managers']].map((k) => ({ id: 'g-cmp-' + k[0], name: 'g-cmp', type: 'radio', label: k[1], checked: s.cmp === k[0], toggle: () => this.setState({ cmp: k[0] }) })),
hasCmp: s.cmp !== 'none' && cmpList.length > 0, cmpList: cmpList,
onQ: (e) => this.setState({ q: e && e.target ? e.target.value : '' }),
flash: s.flash > 0, flashTxt: s.flash + ' tasks created and assigned to managers', dismissFlash: () => this.setState({ flash: 0 }),
impOpen: !!s.imp, isUpload: s.imp === 'upload', isReview: s.imp === 'review',
openImport: () => this.setState({ imp: 'upload' }), closeImport: () => this.setState({ imp: '' }), backUpload: () => this.setState({ imp: 'upload' }),
onKey: (e) => { if (e && e.key === 'Escape') this.setState({ imp: '' }); },
onFile: (e) => { const f = e && e.target && e.target.files && e.target.files[0]; this.setState({ imp: 'review', rows: this.genRows(), fileName: f ? f.name : 'Q&Q_Hajj_Requests.xlsx' }); },
useSample: () => this.setState({ imp: 'review', rows: this.genRows(), fileName: 'Q&Q_Hajj_Requests.xlsx' }),
rows: rows, rowCount: s.rows.length, noRows: s.rows.length === 0 ? 'true' : 'false', fileName: s.fileName,
approve: () => {
const cur = this.state;
if (!cur.rows.length) return;
const base = 2045 + (cur.tasks.length - 14);
const add = cur.rows.map((r, i) => ({ id: 'T-' + (base + i), title: r.title, desc: r.desc, sector: r.sector, camp: r.camp, tent: r.tent, prio: r.prio, spec: 'NNNNNNNNNNNN', who: r.who, sla: r.sla, el: 0, left: r.sla + ' left' }));
this.setState({ tasks: add.concat(cur.tasks), imp: '', rows: [], flash: add.length });
}
};
}
}
