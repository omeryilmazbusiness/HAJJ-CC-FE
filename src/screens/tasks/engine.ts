// @ts-nocheck
/* eslint-disable */
/** TasksBoard engine — ported 1:1 from design artboard 06. All data in this module is MOCK data. */
import { DCLogic } from '../../dc/DCLogic';

export class TasksBoardEngine extends DCLogic {
constructor(props) {
super(props);
this.spTm = 0;
this.setSp = (el) => { if (el) { this.spStart(); } else { this.spStop(); } };
this.kan = null; this._kraf = 0; this._hov = false; this._ke = 0;
this.setKan = (el) => { this.kan = el || null; if (this._kraf) { cancelAnimationFrame(this._kraf); this._kraf = 0; } if (!el) return; el.onmouseenter = () => { this._hov = true; }; el.onmouseleave = () => { this._hov = false; }; el.addEventListener('wheel', (ev) => { const v = ev.target && ev.target.closest ? ev.target.closest('.spkview') : null; if (!v) return; const s = v.firstElementChild; if (!s) return; const max = Math.max(0, s.scrollHeight - v.clientHeight); if (max <= 0) return; ev.preventDefault(); const pp = Math.max(0, Math.min(1, (this._ke - 3000) / 17000)); const au = max * pp; const dy = ev.deltaMode === 1 ? ev.deltaY * 32 : ev.deltaY; v._mo = Math.max(-au, Math.min(max - au, (v._mo || 0) + dy)); }, { passive: false }); let last = 0; const tick = (ts) => { if (!this.kan) { this._kraf = 0; return; } const dt = last ? Math.min(64, ts - last) : 0; last = ts; try { this.spKanTick(dt); } catch (e) {} this._kraf = requestAnimationFrame(tick); }; this._kraf = requestAnimationFrame(tick); };
this.state = {
view: 'spot', pf: false, spIss: '', pfTab: 'ov', pfDraft: null, pfNew: { name: '', phone: '' }, pfDel: false, pfErr: '', pfNote: '', pfToast: '', spTf: 'all', spPop: '', spI: 0, spPlay: true, spPar: 0, spOpen: { 'Abdulaziz Al-Rashidi': true, 'Khalid Al-Mutairi': true }, spQ: '', spFo: false, spFs: 'all', spFr: 'all', spFt: 'all', spFi: 'all', menu: false, cmp: 'none', fPlan: { 'Ahead': 0, 'On track': 0, 'Slightly behind': 0, 'Behind': 0, 'Not started': 0, 'Completed': 0 }, tMenu: false, tF: { late: 0, prog: 0, done: 0, blk: 0, pend: 0 }, q: '', exp: {}, det: '', sec: 'overview', tentPop: '', imp: '', fileName: '', rows: [], flash: 0,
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
spRaw() {
const T = (id, title, status, sla, left, pct, issue, ovd) => ({ id, title, status, sla, left, pct, issue: issue || '', ovd: !!ovd });
const I = (id, tag) => ({ id, tag });
return [
{ g: 'gm', name: 'Khalid Al-Mutairi', role: 'GM', roleFull: 'Sector General Manager', sector: 'Arafat', region: 'All regions', scope: 'Camps 1–7 · 212 tents', reports: 'GPM', id: 'EMP-1001', tag: 'Arafat', issues: [I('QMS-2047', 'Compressor noise above limit')], tasks: [T('T-2038', 'Clear emergency exit path', 'Blocked', '6h', 'Overdue 3h', 100, 'QMS-2047', 1), T('T-2041', 'Replace HVAC compressor', 'In Progress', '4h', '1h 45m left', 56), T('T-2044', 'Replace exposed wiring', 'Opened', '2h', '18m left', 12)] },
{ g: 'gm', name: 'Saeed Al-Harbi', role: 'GM', roleFull: 'Sector General Manager', sector: 'Mina', region: 'All regions', scope: 'Camps 1–6 · 198 tents', reports: 'GPM', id: 'EMP-1002', tag: 'Mina', issues: [], tasks: [T('T-2037', 'Install emergency lighting', 'In Progress', '24h', '19h left', 62), T('T-2035', 'Restock hygiene kits', 'In Progress', '48h', '41h left', 35)] },
{ g: 'sup', name: 'Ibrahim Farouk', role: 'Supervisor', roleFull: 'Country / Region Supervisor', sector: 'Arafat', region: 'Egypt', scope: 'Camps 1–2 · 64 tents', reports: 'Khalid Al-Mutairi', id: 'EMP-2011', tag: 'Arafat · Egypt', issues: [I('QMS-2051', 'Socket cover missing')], tasks: [T('T-2032', 'Replace AC unit', 'Blocked', '24h', 'Overdue 1d', 100, 'QMS-2051', 1), T('T-2036', 'Submit Nusuk checklist', 'In Progress', '24h', '22h left', 40)] },
{ g: 'sup', name: 'Hussein Al-Obaidi', role: 'Supervisor', roleFull: 'Country / Region Supervisor', sector: 'Arafat', region: 'Iraq', scope: 'Camps 3–4 · 58 tents', reports: 'Khalid Al-Mutairi', id: 'EMP-2012', tag: 'Arafat · Iraq', issues: [], tasks: [T('T-2040', 'Re-inspect fire extinguishers', 'In Progress', '8h', '5h left', 74), T('T-2034', 'Anchor check, sector 3', 'Opened', '48h', '45h left', 8)] },
{ g: 'sup', name: 'Imran Qureshi', role: 'Supervisor', roleFull: 'Country / Region Supervisor', sector: 'Mina', region: 'Pakistan', scope: 'Camps 1–3 · 71 tents', reports: 'Saeed Al-Harbi', id: 'EMP-2013', tag: 'Mina · Pakistan', issues: [I('QMS-2060', 'Water pressure below spec'), I('QMS-2062', 'Exit sign unlit')], tasks: [T('T-2039', 'Fix Fonten water joint', 'Blocked', '12h', 'Overdue 2h', 100, 'QMS-2060', 1), T('T-2043', 'Replace exit signage', 'In Progress', '12h', '6h left', 48, 'QMS-2062')] },
{ g: 'sup', name: 'Chinedu Okafor', role: 'Supervisor', roleFull: 'Country / Region Supervisor', sector: 'Mina', region: 'Nigeria', scope: 'Camps 4–6 · 66 tents', reports: 'Saeed Al-Harbi', id: 'EMP-2014', tag: 'Mina · Nigeria', issues: [], tasks: [T('T-2045', 'Fire exit audit', 'In Progress', '10h', '4h left', 80), T('T-2046', 'Water tank inspection', 'Opened', '24h', '23h left', 5)] },
{ g: 'cm', name: 'Majed Al-Harbi', role: 'Camp Manager', roleFull: 'Camp Manager', sector: 'Arafat', region: 'Egypt', scope: 'Camp 1 · Tents 087–112', reports: 'Ibrahim Farouk', id: 'EMP-3021', tag: 'Arafat · Camp 1', issues: [I('QMS-2047', 'Compressor noise above limit')], tasks: [T('T-2041', 'Replace HVAC compressor', 'In Progress', '4h', '1h 45m left', 56, 'QMS-2047'), T('T-2032', 'Replace AC unit', 'Blocked', '24h', 'Overdue 1d', 100, 'QMS-2051', 1)] },
{ g: 'cm', name: 'Tariq Al-Ansari', role: 'Camp Manager', roleFull: 'Camp Manager', sector: 'Arafat', region: 'Egypt', scope: 'Camp 2 · Tents 060–086', reports: 'Ibrahim Farouk', id: 'EMP-3022', tag: 'Arafat · Camp 2', issues: [], tasks: [T('T-2039', 'Fix Fonten water joint', 'In Progress', '12h', '9h left', 25), T('T-2047', 'Cooling re-test', 'In Progress', '8h', '3h left', 66)] },
{ g: 'cm', name: 'Nawaf Al-Qahtani', role: 'Camp Manager', roleFull: 'Camp Manager', sector: 'Arafat', region: 'Iraq', scope: 'Camp 3 · Tents 001–031', reports: 'Hussein Al-Obaidi', id: 'EMP-3023', tag: 'Arafat · Camp 3', issues: [], tasks: [T('T-2040', 'Re-inspect fire extinguishers', 'In Progress', '8h', '5h left', 74)] },
{ g: 'cm', name: 'Rashid Al-Zahrani', role: 'Camp Manager', roleFull: 'Camp Manager', sector: 'Mina', region: 'Pakistan', scope: 'Camp 2 · Tents 130–158', reports: 'Imran Qureshi', id: 'EMP-3024', tag: 'Mina · Camp 2', issues: [I('QMS-2060', 'Water pressure below spec')], tasks: [T('T-2035', 'Restock hygiene kits', 'In Progress', '48h', '41h left', 35), T('T-2039', 'Fix Fonten water joint', 'Blocked', '12h', 'Overdue 2h', 100, 'QMS-2060', 1)] },
{ g: 'cm', name: 'Waleed Al-Shehri', role: 'Camp Manager', roleFull: 'Camp Manager', sector: 'Mina', region: 'Nigeria', scope: 'Camp 5 · Tents 180–214', reports: 'Chinedu Okafor', id: 'EMP-3025', tag: 'Mina · Camp 5', issues: [], tasks: [T('T-2037', 'Install emergency lighting', 'In Progress', '24h', '19h left', 62)] },
{ g: 'am', name: 'Ahmet K.', role: 'Amir', roleFull: 'Field Amir', sector: 'Arafat', region: 'Egypt', scope: 'Camp 1 · Tents 087–100', reports: 'Majed Al-Harbi', id: 'EMP-4031', tag: 'Arafat · Camp 1', issues: [I('QMS-2051', 'Socket cover missing')], tasks: [T('T-2032', 'Replace AC unit', 'Blocked', '24h', 'Overdue 1d', 100, 'QMS-2051', 1), T('T-2034', 'Anchor check, sector 3', 'In Progress', '48h', '45h left', 22)] },
{ g: 'am', name: 'Mahmoud S.', role: 'Amir', roleFull: 'Field Amir', sector: 'Arafat', region: 'Iraq', scope: 'Camp 3 · Tents 001–031', reports: 'Nawaf Al-Qahtani', id: 'EMP-4032', tag: 'Arafat · Camp 3', issues: [], tasks: [T('T-2040', 'Re-inspect fire extinguishers', 'In Progress', '8h', '5h left', 74), T('T-2039', 'Fix Fonten water joint', 'In Progress', '12h', '9h left', 25)] },
{ g: 'am', name: 'Omar F.', role: 'Amir', roleFull: 'Field Amir', sector: 'Mina', region: 'Pakistan', scope: 'Camp 2 · Tents 130–145', reports: 'Rashid Al-Zahrani', id: 'EMP-4033', tag: 'Mina · Camp 2', issues: [], tasks: [T('T-2035', 'Restock hygiene kits', 'In Progress', '48h', '41h left', 35)] },
{ g: 'am', name: 'Ali H.', role: 'Amir', roleFull: 'Field Amir', sector: 'Arafat', region: 'Iraq', scope: 'Camp 5 · Tents 118–140', reports: 'Nawaf Al-Qahtani', id: 'EMP-4034', tag: 'Arafat · Camp 5', issues: [I('QMS-2063', 'Exit path obstructed')], tasks: [T('T-2038', 'Clear emergency exit path', 'Blocked', '6h', 'Overdue 3h', 100, 'QMS-2063', 1), T('T-2037', 'Install emergency lighting', 'In Progress', '24h', '19h left', 20)] }
];
}
spAs() { if (!this._sa) this._sa = {"p": ["/dc-assets/bd53e40d36.jpg", "/dc-assets/89da22b287.jpg", "/dc-assets/72e04822a6.jpg", "/dc-assets/820da9c9aa.jpg"], "gpm": "/dc-assets/a86160e6a3.png", "qr": {"+966501234001": ["111111100101001111111", "100000101100101000001", "101110100100101011101", "101110101010101011101", "101110100101001011101", "100000101000101000001", "111111101010101111111", "000000000100100000000", "111110111101110101010", "101111011101010011101", "011011110000101101110", "001100001111000111100", "000011111100111000010", "000000001101010011011", "111111101000110100110", "100000100100000000110", "101110101100111111000", "101110101111000010010", "101110101010100100000", "100000101101100010100", "111111101010111110010"], "+966501234002": ["111111100101001111111", "100000101100101000001", "101110100100101011101", "101110101010101011101", "101110100101001011101", "100000101110101000001", "111111101010101111111", "000000000100100000000", "111110111101110101010", "101100000011010011101", "010111111110101101110", "100111000101000111100", "101001110100111000010", "000000001101010011011", "111111101000110100110", "100000100110000000110", "101110101100111111000", "101110101001000010010", "101110101100100100000", "100000101011100010100", "111111101100111110010"], "+966502345011": ["111111100101001111111", "100000101000101000001", "101110100100101011101", "101110101010101011101", "101110100101001011101", "100000101000101000001", "111111101010101111111", "000000000101100000000", "111110111101110101010", "111011000001010011101", "100001110000101101110", "101110001000100111100", "100111101001111000010", "000000001011010011011", "111111101010110100110", "100000100111000000110", "101110101100111111000", "101110101101000010010", "101110101110100100000", "100000101100000010100", "111111101110111110010"], "+966502345012": ["111111100110001111111", "100000100100101000001", "101110100100101011101", "101110101100101011101", "101110101101001011101", "100000100010101000001", "111111101010101111111", "000000000001100000000", "110001110101100011000", "110110010001011101100", "101101111110101101110", "000001000110100011100", "010110111010100011001", "000000001111010111011", "111111101010110100110", "100000101011001110111", "101110100100111111000", "101110100111000110010", "101110100011111111011", "100000101110000110100", "111111101000111110010"], "+966503456013": ["111111100101001111111", "100000101000101000001", "101110100100101011101", "101110101010101011101", "101110100101001011101", "100000101010101000001", "111111101010101111111", "000000000100000000000", "111110111101110101010", "100000001001010011101", "100101111010101101110", "000110011111100111100", "001101111111111000010", "000000001101010011011", "111111101110110100110", "100000100110100000110", "101110101011111111000", "101110101011000010010", "101110101010100100000", "100000101111000010100", "111111101000111110010"], "+966503456014": ["111111100101001111111", "100000101000101000001", "101110100100101011101", "101110101010101011101", "101110100001001011101", "100000101100101000001", "111111101010101111111", "000000000100000000000", "111110111101110101010", "100000011101010011101", "101010110010101101110", "010100001001100111100", "101010100101111000010", "000000001011010011011", "111111101100110100110", "100000100110100000110", "101110101101111111000", "101110101001000010010", "101110101100100100000", "100000101011000010100", "111111101010111110010"], "+966504567021": ["111111100101001111111", "100000101110101000001", "101110100100101011101", "101110101010101011101", "101110100101001011101", "100000101000101000001", "111111101010101111111", "000000000101000000000", "111110111101110101010", "000011011111010011101", "101000100100101101110", "110010000100000111100", "000101101011111000010", "000000001101010011011", "111111101110110100110", "100000100111100000110", "101110101101111111000", "101110101011000010010", "101110101110100100000", "100000101010100010100", "111111101111111110010"], "+966504567022": ["111111100101001111111", "100000101110101000001", "101110100100101011101", "101110101010101011101", "101110100101001011101", "100000101110101000001", "111111101010101111111", "000000000101000000000", "111110111101110101010", "000000000001010011101", "100100101010101101110", "011001001110000111100", "101111100011111000010", "000000001101010011011", "111111101110110100110", "100000100101100000110", "101110101101111111000", "101110101101000010010", "101110101000100100000", "100000101100100010100", "111111101001111110010"], "+966505678023": ["111111100011001111111", "100000101101001000001", "101110101011101011101", "101110100011001011101", "101110101001001011101", "100000101010001000001", "111111101010101111111", "000000001111000000000", "110100110011001110110", "101111000100100010011", "001011111100110001101", "111100001101111111011", "001001110011110110011", "000000001000110000111", "111111101101110011110", "100000100001110001000", "101110100011100011011", "101110101101111010101", "101110100100101010001", "100000101010000001000", "111111101100111001010"], "+966505678024": ["111111100011001111111", "100000101101001000001", "101110101011101011101", "101110100011001011101", "101110101101001011101", "100000101100001000001", "111111101010101111111", "000000001111000000000", "110100110011001110110", "101111010000100010011", "000100110100110001101", "101110011011111111011", "101110101001110110011", "000000001110110000111", "111111101111110011110", "100000100001110001000", "101110100101100011011", "101110101111111010101", "101110100010101010001", "100000101110000001000", "111111101110111001010"], "+966506789025": ["111111101101001111111", "100000100011001000001", "101110101010001011101", "101110101010101011101", "101110101100101011101", "100000100110001000001", "111111101010101111111", "000000000000000000000", "111100101010110011101", "000101011101010011101", "110111110001000000011", "011000001100010001010", "101110101000011000010", "000000001110111110110", "111111100100000010000", "100000100011000000110", "101110100100010010101", "101110101101110100100", "101110101000100100000", "100000101001101111001", "111111101111001000100"], "+966507890031": ["111111100101001111111", "100000101010101000001", "101110100100101011101", "101110101010101011101", "101110100101001011101", "100000101000101000001", "111111101010101111111", "000000000100100000000", "111110111100110101010", "110100000011010011101", "101000100110101101110", "111110011111100111100", "000100101110011000010", "000000001101010011011", "111111101000110100110", "100000100110100000110", "101110101110011111000", "101110101011000010010", "101110101100100100000", "100000101001000010100", "111111101111111110010"], "+966507890032": ["111111100101001111111", "100000101010101000001", "101110100100101011101", "101110101010101011101", "101110100101001011101", "100000101110101000001", "111111101010101111111", "000000000100100000000", "111110111100110101010", "110111011101010011101", "100100101000101101110", "010101010101100111100", "101110100110011000010", "000000001101010011011", "111111101000110100110", "100000100100100000110", "101110101110011111000", "101110101101000010010", "101110101010100100000", "100000101111000010100", "111111101001111110010"], "+966508901033": ["111111100101001111111", "100000101010101000001", "101110100100101011101", "101110101010101011101", "101110100101001011101", "100000101010101000001", "111111101010101111111", "000000000101100000000", "111110111100110101010", "000011000101010011101", "111100100010101101110", "101011000110100111100", "001110101010111000010", "000000001111010011011", "111111101000110100110", "100000100001100000110", "101110101100011111000", "101110101111000010010", "101110101110100100000", "100000101100100010100", "111111101110011110010"], "+966508901034": ["111111100011001111111", "100000101001001000001", "101110101011101011101", "101110100011001011101", "101110101101001011101", "100000101100001000001", "111111101010101111111", "000000001110000000000", "110100110011101110110", "110010000000100010011", "101111110110110001101", "000001001000011111011", "100111111110110110011", "000000001010110000111", "111111101101110011110", "100000100000010001000", "101110100110000011011", "101110101101111010101", "101110100110101010001", "100000101011000001000", "111111101011011001010"], "+966509012035": ["111111100011001111111", "100000101001001000001", "101110101011101011101", "101110100011001011101", "101110101101001011101", "100000101000001000001", "111111101010101111111", "000000001111100000000", "110100110011101110110", "001110011100100010011", "001110101110110001101", "111100010011011111011", "101011101110110110011", "000000001000110000111", "111111101001110011110", "100000100001010001000", "101110100010100011011", "101110101101111010101", "101110100010101010001", "100000101010000001000", "111111101111011001010"]}}; return this._sa; }

spData() {
if (this._sd) return this._sd;
const T = (id, title, status, sla, left, pct, issue, ovd) => ({ id, title, status, sla, left, pct, issue: issue || '', ovd: !!ovd });
const gpm = { g: 'gpm', name: 'Abdulaziz Al-Rashidi', role: 'GPM', roleFull: 'General Project Manager', sector: 'Arafat & Mina', region: 'All regions', scope: 'All camps · 410 tents', reports: 'Hajj Operations Board', id: 'EMP-0001', tag: 'Arafat · Mina', issues: [], tasks: [T('T-2050', 'Approve Mina contingency plan', 'In Progress', '24h', '15h left', 70), T('T-2051', 'Sector readiness review', 'Opened', '72h', '65h left', 10)] };
const raw = [gpm].concat(this.spRaw());
raw.forEach((p) => { if (p.reports === 'GPM') p.reports = gpm.name; });
const kids = {}; raw.forEach((p) => { (kids[p.reports] = kids[p.reports] || []).push(p); });
const out = [];
const walk = (p, d, par) => { p.depth = d; p.par = par; p.ix = out.length; const k = kids[p.name] || []; p.nk = k.length; out.push(p); k.forEach((c) => walk(c, d + 1, p.ix)); };
walk(gpm, 0, -1);
const PH = [1, 0, 3, 2, 0, 1, 3, 0, 2, 1, 0, 3, 1, 2, 0, 3];
const NUM = ['+966501234001', '+966501234002', '+966502345011', '+966502345012', '+966503456013', '+966503456014', '+966504567021', '+966504567022', '+966505678023', '+966505678024', '+966506789025', '+966507890031', '+966507890032', '+966508901033', '+966508901034', '+966509012035'];
out.forEach((p, i) => { p.ph = PH[i % 16]; p.flip = Math.floor(i / 4) % 2 === 1; p.num = NUM[i % 16]; });

const POOL = { c: [['Tent floor levelling check', 'Verify tent floors are level and clear before arrival.', 'med'], ['Mattress and bedding set-up', 'Place and count mattresses and bedding per tent.', 'med'], ['Cooling unit commissioning', 'Commission cooling units and log supply temperature.', 'high'], ['Electrical panel inspection', 'Inspect panels, breakers and earthing in the block.', 'crit'], ['Pathway lighting test', 'Test pathway and emergency lighting along the camp row.', 'high'], ['Carpet and prayer-mat layout', 'Lay carpets and prayer mats and photo-log each tent.', 'med'], ['Water point readiness', 'Check taps, pressure and hoses at every water point.', 'high'], ['Tent signage installation', 'Install tent numbers and direction signs at the entrance.', 'med']],
 i: [['Nusuk tent assignment upload', 'Upload tent assignments to the Nusuk portal.', 'high'], ['Kidamah licence verification', 'Verify Kidamah licences against the contractor register.', 'high'], ['Civil defence certificate renewal', 'Renew and display civil defence certificates.', 'crit'], ['Ministry inspection pack', 'Prepare the document pack for the ministry inspector.', 'high'], ['Capacity plate verification', 'Verify tent capacity plates match the approved plan.', 'med'], ['Fire safety plan sign-off', 'Collect signatures on the camp fire safety plan.', 'high'], ['Contractor permit audit', 'Audit permits for every contractor on site.', 'med'], ['Hygiene permit renewal', 'Renew hygiene permits for kitchens and wash blocks.', 'med']],
 q: [['Tent count reconciliation', 'Reconcile delivered against contracted tent counts.', 'high'], ['Mattress quantity audit', 'Count mattresses per block and flag shortfalls.', 'med'], ['Meal quantity and temperature check', 'Check meal portions and serving temperature.', 'high'], ['Cleaning standard spot-check', 'Spot-check wash blocks against the cleaning standard.', 'med'], ['Water quality sampling', 'Sample tank water and log chlorine levels.', 'crit'], ['AC unit quality inspection', 'Inspect AC units against the contracted specification.', 'high'], ['Furniture condition survey', 'Survey furniture condition and log replacements.', 'med'], ['Waste collection volume check', 'Check waste volumes collected against schedule.', 'med']] };
const TRKm = { 'T-2032': 'c', 'T-2038': 'c', 'T-2039': 'c', 'T-2044': 'c', 'T-2036': 'i', 'T-2037': 'i', 'T-2040': 'i', 'T-2045': 'i', 'T-2050': 'i', 'T-2051': 'i', 'T-2041': 'q', 'T-2043': 'q', 'T-2046': 'q', 'T-2034': 'q', 'T-2035': 'q', 'T-2047': 'q' };
out.forEach((p, i) => { const ex = p.tasks.map((t) => Object.assign(t, { trk: TRKm[t.id] || 'c' })); const add = []; ['c', 'i', 'q'].forEach((k, ki) => { let n = ex.filter((t) => t.trk === k).length; const target = 3 + ((i + ki) % 2); let s = 0; while (n < target) { const pe = POOL[k][(i * 3 + ki * 5 + s) % 8]; const h = i * 17 + ki * 31 + s * 13; const sti = (i + ki + s) % 4; const stt = ['In Progress', 'Opened', 'In Progress', 'Blocked'][sti]; const ovd = stt === 'Blocked'; const pct = stt === 'Opened' ? 3 + h % 12 : (stt === 'Blocked' ? 30 + h % 40 : 25 + h % 60); const camp = (p.scope.match(/Camps? (\d)/) || [0, 1 + h % 7])[1]; add.push({ id: 'T-' + (3000 + i * 20 + ki * 6 + s), title: pe[0], status: stt, sla: ['4h', '8h', '12h', '24h', '48h'][h % 5], left: ovd ? 'Overdue ' + (1 + h % 5) + 'h' : (1 + h % 9) + 'h left', pct: pct, issue: '', ovd: ovd, trk: k, desc: pe[1], pri: pe[2], loc: 'Camp ' + camp + (h % 4 === 0 ? ' · All tents' : ' · Tent ' + String(100 + (h * 3) % 180)) }); s++; n++; } }); p.tasks = ex.concat(add); });
this._sd = out; return out;
}
spMatch(p) {
const st = this.state; const q = (st.spQ || '').trim().toLowerCase();
if (q && (p.name + ' ' + p.role + ' ' + p.roleFull + ' ' + p.tag + ' ' + p.id + ' ' + p.region + ' ' + p.scope).toLowerCase().indexOf(q) < 0) return false;
if (st.spFs !== 'all' && p.sector.indexOf(st.spFs) < 0) return false;
if (st.spFr !== 'all' && p.g !== st.spFr) return false;
if (st.spFt === 'prog' && !p.tasks.some((t) => t.status === 'In Progress')) return false;
if (st.spFt === 'blk' && !p.tasks.some((t) => t.status === 'Blocked')) return false;
if (st.spFt === 'ovd' && !p.tasks.some((t) => t.ovd)) return false;
if (st.spFi === 'with' && p.issues.length === 0) return false;
if (st.spFi === 'clean' && p.issues.length > 0) return false;
return true;
}
spActive() { const s = this.state; return !!((s.spQ || '').trim() || s.spFs !== 'all' || s.spFr !== 'all' || s.spFt !== 'all' || s.spFi !== 'all'); }
spOrder() { const P = this.spData(); const o = P.filter((p) => p.g !== 'am' && (!this.spActive() || this.spMatch(p))).map((p) => p.ix); return o; }
spStart() { this.spStop(); this.spTm = setInterval(() => { if (this.state.view === 'spot' && this.state.spPlay && !this.state.spPop && !this.state.spIss && !this.state.pf) this.spStep(1, true); }, 25000); }
spStop() { if (this.spTm) { clearInterval(this.spTm); this.spTm = 0; } }
spStep(d, auto) { const o = this.spOrder(); if (!o.length) return; const pos = o.indexOf(this.state.spI); let np; if (pos >= 0) np = (pos + d + o.length) % o.length; else { const cur = this.state.spI; const nx = o.findIndex((x) => x > cur); np = d > 0 ? (nx < 0 ? 0 : nx) : (nx < 0 ? o.length - 1 : (nx - 1 + o.length) % o.length); } this.spGo(o[np], auto); }
spGo(i, auto) { const P = this.spData(); const open = Object.assign({}, this.state.spOpen); let a = P[i].par; while (a >= 0) { open[P[a].name] = true; a = P[a].par; } this.setState({ spI: i, spPar: 1 - this.state.spPar, spOpen: open }); if (!auto) this.spStart(); try { setTimeout(() => { const el = document.querySelector('.sprow.on'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 60); } catch (e) {} }
spSetF(k, v) { const n = Object.assign({}, this.state, {}); const upd = { [k]: v }; this.setState(upd); setTimeout(() => this.spFix(), 0); }
spFix() { const o = this.spOrder(); const P = this.spData(); const c = P[this.state.spI]; if (o.length && o.indexOf(this.state.spI) < 0 && !(c && c.g === 'am' && this.spMatch(c))) this.setState({ spI: o[0], spPar: 1 - this.state.spPar }); }
spRank(k) {
const C = { gm: '#F59E0B', sup: '#A5B4FC', cm: '#38BDF8', am: '#34D399' };
if (k === 'gpm') return this.spAs().gpm;
const c = C[k];
const star = (cx, cy, R) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? R * 0.42 : R; d += (i ? 'L' : 'M') + (cx + r * Math.cos(a)).toFixed(1) + ' ' + (cy + r * Math.sin(a)).toFixed(1); } return '<path d="' + d + 'Z" fill="' + c + '"/>'; };
let o = '';
if (k === 'gm') o = star(10, 13, 7) + star(22, 13, 7) + star(34, 13, 7);
else if (k === 'sup') o = star(15, 13, 8) + star(29, 13, 8);
else if (k === 'cm') o = star(22, 13, 9.5);
else o = '<path d="M8 6L22 13L36 6M8 14L22 21L36 14" fill="none" stroke="' + c + '" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>';
return 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 26">' + o + '</svg>');
}
spKanTick(dt) {
const st = this.state; const key = st.spI + ':' + st.spPar; if (this._ki !== key) { this._ki = key; this._ke = 0; if (this.kan) this.kan.querySelectorAll('.spkview').forEach((v) => { v._mo = 0; }); }
let red = false; try { red = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {} if (red || !this.kan) return;
if (st.spPlay && !this._hov) this._ke += dt;
const p = Math.max(0, Math.min(1, (this._ke - 3000) / 17000));
this.kan.querySelectorAll('.spkview').forEach((v) => { const s = v.firstElementChild; if (!s) return; const max = Math.max(0, s.scrollHeight - v.clientHeight); const au = max * p; const mo = Math.max(-au, Math.min(max - au, v._mo || 0)); v._mo = mo; s.style.transform = 'translateY(' + (-(au + mo)).toFixed(1) + 'px)'; });
}
spVals() {
const st = this.state, P = this.spData(), A = this.spAs();
const RC = { gpm: '#BAD9E8', gm: '#F59E0B', sup: '#A5B4FC', cm: '#38BDF8', am: '#34D399' };
const RTT = { gpm: 'General Project Manager', gm: '3-star', sup: '2-star', cm: '1-star', am: '2-chevron' };
const cur0 = P[Math.min(st.spI, P.length - 1)];
const act = this.spActive(); const ord = this.spOrder();
const shown = act ? P.filter((p) => this.spMatch(p)) : P.filter((p) => { let a = p.par; while (a >= 0) { if (!st.spOpen[P[a].name]) return false; a = P[a].par; } return true; });
const rows = shown.map((p) => { const exp = !!st.spOpen[p.name]; const kd = !act && p.nk > 0; return { cls: 'sprow g-' + p.g + (p.ix === st.spI ? ' on' : '') + (p.susp ? ' susp' : ''), pl: act ? 4 : 4 + p.depth * 12, kids: kd, nokids: !kd, exp: exp ? 'true' : 'false', rot: exp ? 90 : 0, tog: () => this.setState({ spOpen: Object.assign({}, this.state.spOpen, { [p.name]: !this.state.spOpen[p.name] }) }), sel: p.ix === st.spI ? 'true' : 'false', photo: A.p[p.ph], flip: p.flip ? 'transform:scaleX(-1)' : '', rank: this.spRank(p.g), name: p.name, role: p.role, rc: RC[p.g], tag: p.tag, iss: String(p.issues.length), ic: p.issues.length ? '#FB7185' : '#34D399', act: String(p.tasks.length), on: () => this.spGo(p.ix, false) }; });
const SB = { 'In Progress': 'cy', Blocked: 'red', Opened: 'gry', Done: 'grn' };
const TD = { 'T-2032': ['Install the spare AC unit once it arrives from the supplier.', 'Camp 1 · Tent 087', 'high'], 'T-2034': ['Verify anchor points and guy-line tension across the sector.', 'Camp 3 · All tents', 'med'], 'T-2035': ['Restock hygiene kits and log quantities per tent block.', 'Camp 2 · All tents', 'med'], 'T-2036': ['Complete and submit the Ministry Nusuk readiness checklist.', 'Camp 1 · All tents', 'med'], 'T-2037': ['Mount and test battery lighting along the main aisle.', 'Camp 5 · All tents', 'high'], 'T-2038': ['Move the stacked supply crates away from the rear fire exit.', 'Camp 5 · Tent 118', 'crit'], 'T-2039': ['Reseal the leaking joint and dry the floor near the sleeping area.', 'Camp 2 · Tent 064', 'high'], 'T-2040': ['Check pressure and tags on every extinguisher in the camp row.', 'Camp 3 · Tent 031', 'high'], 'T-2041': ['Swap the failed compressor and confirm cooling holds at 24 °C.', 'Camp 1 · Tent 104', 'crit'], 'T-2043': ['Replace unlit exit signs and test the battery backup.', 'Camp 4 · Tent 140', 'high'], 'T-2044': ['Isolate the circuit, then replace the damaged cable run at the tent entrance.', 'Camp 7 · Tent 212', 'crit'], 'T-2045': ['Audit fire exits and signage across the camp.', 'Camp 4 · All tents', 'high'], 'T-2046': ['Inspect water tank levels, seals and chlorination logs.', 'Camp 5 · Tent 190', 'med'], 'T-2047': ['Re-test cooling output after the compressor replacement.', 'Camp 2 · Tent 064', 'med'], 'T-2050': ['Review and sign off the Mina contingency and evacuation plan.', 'Mina · All camps', 'high'], 'T-2051': ['Walk through readiness status for every sector lead.', 'Arafat · All camps', 'med'] };
const PRI = { crit: ['M12 4l9 16H3zM12 10v4M12 17h.01', '#FB7185'], high: ['M6 12l6-6 6 6M6 19l6-6 6 6', '#F59E0B'], med: ['M6 9h12M6 15h12', '#94A3B8'] };
const tasks0 = cur0.tasks.map((t, ti) => { const blk = !!t.issue; const pc = t.ovd ? '#FB7185' : (t.pct >= 70 ? '#34D399' : (t.pct >= 35 ? '#38BDF8' : '#F59E0B')); const iss = cur0.issues.find((x) => x.id === t.issue); const td = TD[t.id] || (t.desc ? [t.desc, t.loc, t.pri] : ['Assigned field task.', cur0.scope, 'med']); const pr = PRI[td[2]]; return { priL: ({ crit: 'Critical', high: 'High', med: 'Medium' })[td[2]] || 'Medium', k0: t.trk, cls: 'spt' + (blk ? ' blk' : ''), dly: (ti * 1.3).toFixed(1), desc: td[0], loc: td[1], pd: pr[0], pcl: pr[1], id: t.id, title: t.title, status: t.status, sb: SB[t.status] || 'gry', ovd: t.ovd, sla: t.sla, left: t.left, slaCol: t.ovd ? '#FB7185' : (/m left/.test(t.left) ? '#F59E0B' : '#94A3B8'), pct: t.pct, pcol: pc, flag: blk, flagTxt: blk ? 'Tied to unresolved issue ' + t.issue + (iss ? ' · ' + iss.tag : '') : '' }; });
const TRK = { 'T-2032': 'c', 'T-2038': 'c', 'T-2039': 'c', 'T-2044': 'c', 'T-2036': 'i', 'T-2037': 'i', 'T-2040': 'i', 'T-2045': 'i', 'T-2050': 'i', 'T-2051': 'i', 'T-2041': 'q', 'T-2043': 'q', 'T-2046': 'q', 'T-2034': 'q', 'T-2035': 'q', 'T-2047': 'q' };
const GT = { c: ['Cahiziye', 'الجاهزية', 'Site / tent readiness', '#38BDF8'], i: ['Imtithal', 'الامتثال', 'Ministry · Nusuk & Kidamah compliance', '#F59E0B'], q: ['Q&Q', 'الجودة والكمية', 'Quality & Quantity standards', '#34D399'] };
const tasks = tasks0; const KC = {}; ['c', 'i', 'q'].forEach((k) => { const g = tasks0.filter((t) => (t.k0 || TRK[t.id] || 'c') === k).filter((t) => st.spTf === 'all' || (st.spTf === 'prog' ? t.status === 'In Progress' : t.status === 'Blocked')).map((t) => Object.assign(t, { open: () => this.setState({ spPop: t.id }), cls: 'spkc' + (t.flag ? ' blk' : ''), trk: GT[k][0], trc: GT[k][3] })); KC[k] = { label: GT[k][0], ar: GT[k][1], sub: GT[k][2], col: GT[k][3], n: String(g.length), none: g.length === 0, tasks: g }; });
const n = cur0.issues.length;
const rep = P.find((x) => x.name === cur0.reports);
const qm = A.qr[cur0.num] || []; const qrD = qm.map((r, y) => r.split('').map((v, x) => v === '1' ? 'M' + x + ' ' + y + 'h1v1h-1z' : '').join('')).join('');
const ph = cur0.num.replace(/^\+966(\d{2})(\d{3})(\d{4})$/, '+966 $1 $2 $3');
const cur = { photo: A.p[cur0.ph], flipT: cur0.flip ? 'translate(240 0) scale(-1 1)' : '', rank: this.spRank(cur0.g), rkSty: cur0.g === 'gpm' ? 'width:64px;height:64px' : '', rc: RC[cur0.g], rankTitle: cur0.role + ' · ' + RTT[cur0.g], repRank: this.spRank(rep ? rep.g : 'gpm'), name: cur0.name, role: cur0.role, roleFull: cur0.roleFull, reports: cur0.reports, id: cur0.id, sector: cur0.sector, region: cur0.region, scope: cur0.scope, tel: 'tel:' + cur0.num, sms: 'sms:' + cur0.num, phone: ph, qrD: qrD,
nIss: String(n), col: n === 0 ? '#34D399' : (n > 1 ? '#FB7185' : '#F59E0B'), ibd: n === 0 ? 'rgba(52,211,153,.35)' : (n > 1 ? 'rgba(251,113,133,.4)' : 'rgba(245,158,11,.4)'), ibg: n === 0 ? 'rgba(52,211,153,.06)' : (n > 1 ? 'rgba(251,113,133,.07)' : 'rgba(245,158,11,.07)'), icon: n === 0 ? 'M5 12l5 5L20 7' : 'M12 4l9 16H3zM12 10v4M12 17h.01',
issTitle: n === 0 ? 'No unresolved issues' : (n === 1 ? 'Unresolved assigned issue' : 'Unresolved assigned issues'), issSub: n === 0 ? 'Everything assigned to ' + cur0.name.split(' ')[0] + ' is clear' : 'Assigned to ' + cur0.name.split(' ')[0],
issues: cur0.issues.map((i) => ({ id: i.id, tag: i.tag, col: n > 1 ? '#FB7185' : '#F59E0B', open: () => this.setState({ spIss: i.id }) })), colC: KC.c, colI: KC.i, colQ: KC.q, tasks: tasks, nTasks: String(tasks0.length), avg: String(Math.round(tasks0.reduce((a, t) => a + t.pct, 0) / Math.max(1, tasks0.length))) };
const ovdL = tasks0.filter((t) => t.ovd); cur.ovdMode = n === 0 && ovdL.length > 0;
if (cur.ovdMode) Object.assign(cur, { nIss: String(ovdL.length), col: '#FB7185', icon: 'M12 8v4l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z', issTitle: ovdL.length === 1 ? 'Overdue task' : 'Overdue tasks', issSub: 'Past SLA · ' + cur0.name.split(' ')[0], issues: ovdL.map((t) => ({ id: t.id, tag: t.title, col: '#FB7185', open: () => this.setState({ spPop: t.id }) })) });
const play = st.spPlay;
const pos = Math.max(0, ord.indexOf(st.spI));
const FO = [['Sector', 'spFs', [['all', 'All'], ['Arafat', 'Arafat'], ['Mina', 'Mina']]], ['Role / Rank', 'spFr', [['all', 'All'], ['gpm', 'GPM'], ['gm', 'GM'], ['sup', 'Supervisor'], ['cm', 'Camp Manager'], ['am', 'Amir']]], ['Status', 'spFt', [['all', 'Any'], ['prog', 'In progress'], ['blk', 'Blocked'], ['ovd', 'Overdue']]], ['Unresolved issues', 'spFi', [['all', 'Any'], ['with', 'With issues'], ['clean', 'Clean']]]];
const fopts = []; FO.forEach((g) => { fopts.push({ isG: true, isO: false, label: g[0] }); g[2].forEach((o) => { const on = st[g[1]] === o[0]; fopts.push({ isG: false, isO: true, text: o[1], sel: on ? 'true' : 'false', cls: 'spdo' + (on ? ' on' : ''), on: () => this.spSetF(g[1], o[0]) }); }); });
return {
pfv: this.pfVals(P), pfToast: st.pfToast, pfOpen: () => this.pfOpen(),
spTfs: [{ key: 'prog', label: 'In Progress', n: tasks0.filter((t) => t.status === 'In Progress').length, on: st.spTf === 'prog', d: 'M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z', col: '#38BDF8', tg: () => this.setState({ spTf: st.spTf === 'prog' ? 'all' : 'prog' }) }, { key: 'blk', label: 'Blocked', n: tasks0.filter((t) => t.status === 'Blocked').length, on: st.spTf === 'blk', d: 'M12 21a9 9 0 100-18 9 9 0 000 18zM5.6 5.6l12.8 12.8', col: '#FB7185', tg: () => this.setState({ spTf: st.spTf === 'blk' ? 'all' : 'blk' }) }],
isp: (() => { const iid = st.spIss; const is = iid && cur0.issues.find((x) => x.id === iid); if (!is) return null; const linked = cur0.tasks.filter((t) => t.issue === iid).map((t) => tasks0.find((x) => x.id === t.id)).filter(Boolean); const avg = linked.length ? Math.round(linked.reduce((a, t) => a + t.pct, 0) / linked.length) : 0; return { id: is.id, title: is.tag, who: cur0.name, role: cur0.roleFull, scope: cur0.scope, sector: cur0.sector, nL: linked.length, avg: avg, linked: linked.map((t) => ({ id: t.id, title: t.title, status: t.status, pct: t.pct, col: t.status === 'Blocked' ? '#FB7185' : (t.status === 'In Progress' ? '#38BDF8' : '#94A3B8'), open: () => this.setState({ spIss: '', spPop: t.id }) })), close: () => this.setState({ spIss: '' }), onKey: (ev) => { if (ev && ev.key === 'Escape') this.setState({ spIss: '' }); } }; })(),
tkp: (() => { const t = st.spPop && tasks0.find((x) => x.id === st.spPop); if (!t) return null; return Object.assign({}, t, { who: cur0.name, whoRole: cur0.role, trackLabel: t.trk || GT[(t.k0 || TRK[t.id] || 'c')][0], trackCol: t.trc || GT[(t.k0 || TRK[t.id] || 'c')][3], close: () => this.setState({ spPop: '' }), onKey: (ev) => { if (ev && ev.key === 'Escape') this.setState({ spPop: '' }); }, stCol: t.status === 'Blocked' ? '#FB7185' : (t.status === 'In Progress' ? '#38BDF8' : (t.status === 'Done' ? '#34D399' : '#94A3B8')) }); })(),
isMain: st.view === 'main', isSpot: st.view === 'spot', tabMainSel: st.view === 'main' ? 'true' : 'false', tabSpotSel: st.view === 'spot' ? 'true' : 'false',
goMain: () => this.setState({ view: 'main' }), goSpot: () => { this.setState({ view: 'spot', det: '' }); this.spStart(); },
spLegend: [['gpm', 'GPM'], ['gm', 'GM'], ['sup', 'Supervisor'], ['cm', 'Camp Mgr'], ['am', 'Amir']].map((x) => ({ icon: this.spRank(x[0]), label: x[1] })), spRows: rows, spNone: rows.length === 0, spTotal: act ? shown.length + ' of ' + P.length : String(P.length), spIssTotal: String(P.reduce((a, p) => a + p.issues.length, 0)), cur: cur,
spQin: (e) => { const v = (e && e.target && e.target.value) || ''; this.spSetF('spQ', v); },
spFo: !!st.spFo, spFoA: st.spFo ? 'true' : 'false', spFtog: () => this.setState({ spFo: !this.state.spFo }), spFon: act && (st.spFs !== 'all' || st.spFr !== 'all' || st.spFt !== 'all' || st.spFi !== 'all'), spFcol: st.spFo ? '#38BDF8' : '#94A3B8', spFopts: fopts, spFreset: () => { this.setState({ spFs: 'all', spFr: 'all', spFt: 'all', spFi: 'all', spFo: false }); setTimeout(() => this.spFix(), 0); },
spCount: ord.indexOf(st.spI) < 0 ? 'Manual' : String(pos + 1).padStart(2, '0') + ' / ' + String(Math.max(ord.length, 1)).padStart(2, '0'),
progCls: 'spprog ' + (st.spPar ? 'spp-b' : 'spp-a') + (play ? '' : ' spp-pause'), fadeCls: st.spPar ? 'spf-b' : 'spf-a',
playLabel: play ? 'Auto sequence · GM · Supervisor · Camp Manager' : 'Paused', playCol: play ? '#34D399' : '#F59E0B', playGlow: play ? 'rgba(52,211,153,.25)' : 'rgba(245,158,11,.25)', playAria: play ? 'Pause sequence' : 'Resume sequence', playD: play ? 'M8 5v14M16 5v14' : 'M7 4l13 8-13 8V4z',
spPrev: () => this.spStep(-1, false), spNext: () => this.spStep(1, false), spToggle: () => { const p = !this.state.spPlay; this.setState({ spPlay: p, spPar: p ? 1 - this.state.spPar : this.state.spPar }); if (p) this.spStart(); },
setSp: this.setSp, setKan: this.setKan
};
}

stop() { clearTimeout(this._tt); }
pfR() { return { gpm: ['GPM', 'General Project Manager'], gm: ['GM', 'Sector General Manager'], sup: ['Supervisor', 'Country / Region Supervisor'], cm: ['Camp Manager', 'Camp Manager'], am: ['Amir', 'Group Amir'] }; }
pfLadder() { return ['gpm', 'gm', 'sup', 'cm', 'am']; }
pfToast(m) { clearTimeout(this._tt); this.setState({ pfToast: m }); this._tt = setTimeout(() => this.setState({ pfToast: '' }), 2600); }
pfStamp() { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
pfLog(p, x) { p.log = [{ t: this.pfStamp(), x: x }].concat(p.log || []).slice(0, 8); }
pfRebuild() { const list = this._sd.slice(); const kids = {}; list.forEach((p) => { (kids[p.reports] = kids[p.reports] || []).push(p); }); const root = list.find((p) => p.g === 'gpm'); const out = []; const walk = (p, d, par) => { p.depth = d; p.par = par; p.ix = out.length; const k = kids[p.name] || []; p.nk = k.length; out.push(p); k.forEach((c) => walk(c, d + 1, p.ix)); }; walk(root, 0, -1); this._sd = out; return out; }
pfDesc(p) { const P = this.spData(); const s = {}; const go = (n) => { P.filter((x) => x.reports === n).forEach((c) => { s[c.name] = 1; go(c.name); }); }; go(p.name); return s; }
pfSelect(p) { const P = this.pfRebuild(); const q = P.find((x) => x === p); const open = Object.assign({}, this.state.spOpen); let a = q ? q.par : -1; while (a >= 0) { open[P[a].name] = true; a = P[a].par; } return { spI: q ? q.ix : 0, spOpen: open, spPar: 1 - this.state.spPar }; }
pfCur() { const P = this.spData(); return P[Math.min(this.state.spI, P.length - 1)]; }
pfDraftOf(p) { return { name: p.name, phone: p.num, sector: p.sector, region: p.region, scope: p.scope, tag: p.tag, reports: p.g === 'gpm' ? p.reports : p.reports }; }
pfOpen() { const p = this.pfCur(); this.setState({ pf: true, pfTab: 'ov', pfDraft: this.pfDraftOf(p), pfNew: { name: '', phone: '' }, pfDel: false, pfErr: '', pfNote: '' }); }
pfSave() {
const st = this.state, p = this.pfCur(), d = Object.assign({}, st.pfDraft); const P = this.spData();
const name = (d.name || '').trim().replace(/\s+/g, ' '); const phone = (d.phone || '').replace(/[\s-]/g, '');
if (name.length < 3) return this.setState({ pfErr: 'Full name must be at least 3 characters.' });
if (P.some((x) => x !== p && x.name.toLowerCase() === name.toLowerCase())) return this.setState({ pfErr: 'Another profile already uses this name.' });
if (!/^\+?\d{9,15}$/.test(phone)) return this.setState({ pfErr: 'Enter a valid phone number, e.g. +966501234567.' });
if (!(d.sector || '').trim() || !(d.region || '').trim() || !(d.scope || '').trim()) return this.setState({ pfErr: 'Sector, region and scope are required.' });
if (p.g !== 'gpm' && (this.pfDesc(p)[d.reports] || d.reports === name || !P.some((x) => x.name === d.reports))) return this.setState({ pfErr: 'Choose a valid manager to report to.' });
const old = p.name; const ch = []; if (old !== name) ch.push('name'); if (p.num !== phone) ch.push('phone'); if (p.sector !== d.sector || p.region !== d.region || p.scope !== d.scope || p.tag !== d.tag) ch.push('assignment'); if (p.g !== 'gpm' && p.reports !== d.reports) ch.push('reporting line');
if (!ch.length) return this.setState({ pfErr: 'No changes to save.' });
if (old !== name) { P.forEach((x) => { if (x.reports === old) x.reports = name; }); }
p.name = name; p.num = phone; p.sector = d.sector.trim(); p.region = d.region.trim(); p.scope = d.scope.trim(); p.tag = (d.tag || '').trim() || p.sector; if (p.g !== 'gpm') p.reports = d.reports;
const open = Object.assign({}, st.spOpen); if (old !== name && old in open) { open[name] = open[old]; delete open[old]; }
this.pfLog(p, 'Updated ' + ch.join(', '));
this.setState(Object.assign({ spOpen: open, pfErr: '', pfDraft: this.pfDraftOf(p) }, this.pfSelect(p))); this.pfToast('Profile updated');
}
pfMove(dir) {
const p = this.pfCur(), L = this.pfLadder(), i = L.indexOf(p.g), ni = i + dir; const P = this.spData();
if (p.g === 'gpm' || ni < 1 || ni > 4) return;
const R = this.pfR(); const g = L[ni]; const boss = P.find((x) => x.name === p.reports);
const old = R[p.g][0]; p.g = g; p.role = R[g][0]; p.roleFull = R[g][1];
if (dir < 0 && boss && boss.g !== 'gpm' && L.indexOf(boss.g) >= ni) { const up = P.find((x) => x.name === boss.reports); if (up) p.reports = up.name; }
const note = (this.state.pfNote || '').trim(); this.pfLog(p, (dir < 0 ? 'Promoted ' : 'Demoted ') + old + ' → ' + R[g][0] + (note ? ' · ' + note : ''));
this.setState(Object.assign({ pfNote: '', pfDraft: this.pfDraftOf(p) }, this.pfSelect(p))); this.pfToast(dir < 0 ? 'Promoted to ' + R[g][0] : 'Moved to ' + R[g][0]);
}
pfSusp() { const p = this.pfCur(); if (p.g === 'gpm') return; p.susp = !p.susp; this.pfLog(p, p.susp ? 'Suspended' : 'Reactivated'); this.setState({ pfDraft: this.state.pfDraft }); this.pfToast(p.susp ? 'Profile suspended' : 'Profile reactivated'); }
pfCreate() {
const st = this.state, p = this.pfCur(), P = this.spData(), L = this.pfLadder(), R = this.pfR(); const n = st.pfNew || {}; const name = (n.name || '').trim().replace(/\s+/g, ' '); const phone = (n.phone || '').replace(/[\s-]/g, '');
const gi = L.indexOf(p.g); if (gi >= 4) return this.setState({ pfErr: 'This rank cannot have direct reports.' });
if (name.length < 3) return this.setState({ pfErr: 'Full name must be at least 3 characters.' });
if (P.some((x) => x.name.toLowerCase() === name.toLowerCase())) return this.setState({ pfErr: 'Another profile already uses this name.' });
if (!/^\+?\d{9,15}$/.test(phone)) return this.setState({ pfErr: 'Enter a valid phone number, e.g. +966501234567.' });
const g = L[gi + 1]; const nid = 'EMP-' + (9000 + P.length + 1); const q = { g: g, name: name, role: R[g][0], roleFull: R[g][1], sector: p.sector, region: p.region, scope: p.scope, reports: p.name, id: nid, tag: p.tag, issues: [], tasks: [], ph: (P.length * 3 + 1) % 4, flip: false, num: phone, log: [] };
this.pfLog(q, 'Profile created under ' + p.name); this.pfLog(p, 'Added direct report ' + name);
this._sd.push(q); const open = Object.assign({}, st.spOpen, { [p.name]: true });
this.setState(Object.assign({ pfNew: { name: '', phone: '' }, pfErr: '', pfTab: 'ov', spOpen: open }, this.pfSelect(q))); this.pfToast('Profile created · ' + R[g][0]);
}
pfDelete() {
const p = this.pfCur(), P = this.spData(); if (p.g === 'gpm') return; const boss = P.find((x) => x.name === p.reports) || P[0]; const kids = P.filter((x) => x.reports === p.name);
kids.forEach((k) => { k.reports = boss.name; this.pfLog(k, 'Now reports to ' + boss.name); });
this._sd = P.filter((x) => x !== p); const sel = this.pfSelect(boss);
this.setState(Object.assign({ pf: false, pfDel: false, pfErr: '', pfDraft: null }, sel)); this.pfToast('Profile deleted');
}
pfVals(P) {
const st = this.state; if (!st.pf) return null; const p = this.pfCur(), A = this.spAs(), R = this.pfR(), L = this.pfLadder(); const d = st.pfDraft || this.pfDraftOf(p);
const kids = P.filter((x) => x.reports === p.name); const gi = L.indexOf(p.g); const desc = this.pfDesc(p);
const avg = p.tasks.length ? Math.round(p.tasks.reduce((a, t) => a + t.pct, 0) / p.tasks.length) : 0; const boss = P.find((x) => x.name === p.reports);
const upG = (gi >= 2) ? L[gi - 1] : null; const dnG = (gi >= 1 && gi < 4) ? L[gi + 1] : null;
const nxt = L[gi + 1]; const fi = (k) => (ev) => { const v = ev && ev.target ? ev.target.value : ''; this.setState({ pfDraft: Object.assign({}, this.state.pfDraft || this.pfDraftOf(p), { [k]: v }), pfErr: '' }); };
const tabs = [['ov', 'Overview'], ['ed', 'Edit'], ['rk', 'Rank'], ['mg', 'Manage']].map((t) => ({ key: t[0], label: t[1], on: st.pfTab === t[0], go: () => this.setState({ pfTab: t[0], pfErr: '', pfDel: false }) }));
const ph = (p.num || '').replace(/^\+966(\d{2})(\d{3})(\d{4})$/, '+966 $1 $2 $3');
return { tab: st.pfTab, tabs: tabs, err: st.pfErr, close: () => this.setState({ pf: false, pfDel: false, pfErr: '' }), onKey: (ev) => { if (ev && ev.key === 'Escape') this.setState({ pf: false, pfDel: false, pfErr: '' }); },
g: p.g, clr: ({ gpm: 'Clearance level 5 · Supreme command', gm: 'Clearance level 4 · Sector command', sup: 'Clearance level 3 · Regional command', cm: 'Clearance level 2 · Camp command', am: 'Clearance level 1 · Field group' })[p.g], photo: A.p[p.ph], flip: p.flip ? 'transform:scaleX(-1)' : '', name: p.name, role: p.role, roleFull: p.roleFull, id: p.id, rank: this.spRank(p.g), rc: ({ gpm: '#BAD9E8', gm: '#F59E0B', sup: '#A5B4FC', cm: '#38BDF8', am: '#34D399' })[p.g], susp: !!p.susp, status: p.susp ? 'Suspended' : 'Active', isRoot: p.g === 'gpm',
info: [['Employee ID', p.id], ['Title', p.roleFull], ['Reports to', boss ? boss.name : p.reports], ['Sector', p.sector], ['Region / country', p.region], ['Camp / tent scope', p.scope], ['Phone', ph], ['Location tag', p.tag]].map((r) => ({ k: r[0], v: r[1] })),
stats: [['Direct reports', String(kids.length)], ['Open tasks', String(p.tasks.length)], ['Open issues', String(p.issues.length)], ['Completion', avg + '%']].map((r) => ({ k: r[0], v: r[1] })),
kids: kids.map((k) => k.name), log: (p.log || []).map((l) => ({ t: l.t, x: l.x })), noLog: !(p.log && p.log.length),
d: d, fn: fi('name'), fp: fi('phone'), fs: fi('sector'), fr: fi('region'), fc: fi('scope'), ft: fi('tag'), fb: fi('reports'), mgrs: P.filter((x) => x !== p && !desc[x.name] && x.g !== 'am').map((x) => x.name), save: () => this.pfSave(), reset: () => this.setState({ pfDraft: this.pfDraftOf(p), pfErr: '' }),
ladder: L.map((g) => ({ label: R[g][0], on: g === p.g, past: L.indexOf(g) < gi })),
canUp: !!upG, upLabel: upG ? R[upG][0] : '', upRep: upG && boss && L.indexOf(boss.g) >= gi - 1 ? '' : '', canDown: !!dnG, dnLabel: dnG ? R[dnG][0] : '', up: () => this.pfMove(-1), down: () => this.pfMove(1), note: st.pfNote, onNote: (ev) => this.setState({ pfNote: ev.target.value }),
canAdd: gi < 4, addRank: nxt ? R[nxt][0] : '', nn: st.pfNew.name, np: st.pfNew.phone, onNn: (ev) => this.setState({ pfNew: Object.assign({}, this.state.pfNew, { name: ev.target.value }), pfErr: '' }), onNp: (ev) => this.setState({ pfNew: Object.assign({}, this.state.pfNew, { phone: ev.target.value }), pfErr: '' }), add: () => this.pfCreate(),
susTxt: p.susp ? 'Reactivate profile' : 'Suspend profile', susSub: p.susp ? 'Restore access and task assignment.' : 'Temporarily pause access. Tasks stay assigned.', sus: () => this.pfSusp(),
del: st.pfDel, delAsk: () => this.setState({ pfDel: true }), delNo: () => this.setState({ pfDel: false }), delGo: () => this.pfDelete(), delInfo: kids.length ? kids.length + ' direct report' + (kids.length > 1 ? 's' : '') + ' will move to ' + (boss ? boss.name : 'the manager') + '. ' : 'No direct reports are affected. ', delTasks: p.tasks.length + ' task' + (p.tasks.length === 1 ? '' : 's') + ' will be unassigned.' };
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
...this.spVals(),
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
