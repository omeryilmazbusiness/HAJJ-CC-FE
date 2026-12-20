// @ts-nocheck
/* eslint-disable */
/** QmsKanban engine — ported 1:1 from design artboard 04. All data in this module is MOCK data. */
import { DCLogic } from '../../dc/DCLogic';

export class QmsKanbanEngine extends DCLogic {
constructor(props) {
super(props);
this.state = {
sel: -1,
status: {},
menu: false,
ai: 1,
fZone: 'All',
fSector: { Turkey: 0, Egypt: 0, Iraq: 0 },
fStatus: { 'Open': 0, 'Assigned': 0, 'In Progress': 0, 'Closed': 0 },
fPrio: { Critical: 0, High: 0, Medium: 0 }
};
}
renderVals() {
const circ = 'M3 12a9 9 0 1018 0 9 9 0 10-18 0z';
const ST = {
'Open': { c: '#F59E0B', d: circ + 'M9.5 12a2.5 2.5 0 105 0 2.5 2.5 0 10-5 0z' },
'Assigned': { c: '#818CF8', d: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.6-6 8-6s8 2 8 6' },
'In Progress': { c: '#38BDF8', d: circ + 'M12 7v5l3 2' },
'Closed': { c: '#34D399', d: circ + 'M8 12.5l2.7 2.7L16 9.5' }
};
const PR = {
'Critical': { c: '#FB7185', d: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zM12 8v5M12 16v.5' },
'High': { c: '#F59E0B', d: 'M12 3l10 18H2L12 3zM12 10v5M12 18v.5' },
'Medium': { c: '#94A3B8', d: circ + 'M8 12h8' }
};
const W = { AH: 'Ali H.', MS: 'Mahmoud S.', AK: 'Ahmet K.' };
const I = [
['QMS-0412', 'Exposed wiring at tent entrance', 'Electrical Hazard', 'Critical', 'wire', 'Arafat', 'Iraq', 'Camp 7', '212', 'Open', '', '2h', 'Today 08:12', 'Bare conductors visible at the outlet panel next to the tent entrance. Insulation is torn and pilgrims pass within arm reach.', '96%'],
['QMS-0415', 'Backup generator offline', 'Power Generation', 'High', 'gen', 'Arafat', 'Egypt', 'Camp 2', '001', 'Open', '', '1h', 'Today 09:05', 'Outdoor backup generator for the camp did not start during the load test and shows a fault state.', '92%'],
['QMS-0409', 'Fire extinguisher missing', 'Fire Safety', 'Critical', 'ext', 'Mina', 'Egypt', 'Camp 3', '031', 'Open', '', '3h', 'Today 07:30', 'The wall bracket by the entrance is empty. No extinguisher was found within the required 15 m of this tent.', '94%'],
['QMS-0407', 'Cooling unit not working', 'HVAC Failure', 'High', 'ac', 'Arafat', 'Turkey', 'Camp 1', '087', 'Open', '', '5h', 'Today 05:40', 'Indoor unit runs but blows warm air. Frost is visible on the coil.', '91%'],
['QMS-0404', 'Damaged mattress cover', 'Bedding Quality', 'Medium', 'bed', 'Mina', 'Turkey', 'Camp 2', '145', 'Open', '', '7h', 'Today 03:55', 'Cover is split along one seam and the foam is exposed.', '88%'],
['QMS-0398', 'Emergency exit blocked by crates', 'Egress Blockage', 'Critical', 'exit', 'Mina', 'Iraq', 'Camp 5', '118', 'Assigned', 'AH', '5h', 'Today 05:10', 'Supply crates are stacked across the rear emergency exit, narrowing the path below the Ministry minimum width.', '97%'],
['QMS-0391', 'Water leak at Fonten joint', 'Plumbing Leak', 'High', 'leak', 'Arafat', 'Egypt', 'Camp 2', '064', 'Assigned', 'MS', '9h', 'Yesterday 21:05', 'Slow drip at the Fonten pipe joint is wetting the floor near the sleeping area.', '93%'],
['QMS-0386', 'Flickering lights in sleeping area', 'Lighting Fault', 'Medium', 'light', 'Arafat', 'Turkey', 'Camp 1', '112', 'Assigned', 'AK', '1d', 'Yesterday 16:20', 'Overhead light flickers every few seconds, likely a loose connection.', '86%'],
['QMS-0379', 'Loose power socket cover', 'Electrical Hazard', 'High', 'socket', 'Mina', 'Turkey', 'Camp 1', '133', 'In Progress', 'AK', '1d', 'Yesterday 14:45', 'Socket cover is loose and exposes the terminals when pressed.', '92%'],
['QMS-0372', 'Torn tent flap', 'Structure Damage', 'Medium', 'tent', 'Arafat', 'Iraq', 'Camp 6', '190', 'In Progress', 'AH', '2d', '2 days ago 11:30', 'Entrance flap is torn along the lower hem and no longer closes.', '84%'],
['QMS-0368', 'Exposed wiring in sleeping area', 'Electrical Hazard', 'Critical', 'wire', 'Arafat', 'Iraq', 'Camp 6', '176', 'In Progress', 'AH', '2d', '2 days ago 09:10', 'Loose cable with damaged insulation runs along the sleeping area wall.', '95%'],
['QMS-0355', 'Expired fire extinguisher replaced', 'Fire Safety', 'Critical', 'extold', 'Mina', 'Egypt', 'Camp 3', '027', 'Closed', 'MS', '3d', '3 days ago 15:00', 'Expired unit was swapped for a certified extinguisher and the tag was updated.', '94%'],
['QMS-0349', 'AC condensate dripping', 'HVAC Failure', 'High', 'ac', 'Arafat', 'Turkey', 'Camp 1', '095', 'Closed', 'AK', '4d', '4 days ago 10:25', 'Condensate line was blocked. Cleared and re-sloped, no more dripping.', '90%'],
['QMS-0344', 'Stained mattress swapped', 'Bedding Quality', 'Medium', 'bed', 'Mina', 'Iraq', 'Camp 4', '152', 'Closed', 'AH', '4d', '4 days ago 08:40', 'Stained mattress replaced with a clean one from stock.', '87%']
];
const s = this.state;
const stOf = (i) => s.status[i] || I[i][9];
const anyS = Object.keys(s.fSector).some((k) => s.fSector[k]);
const anyT = Object.keys(s.fStatus).some((k) => s.fStatus[k]);
const anyP = Object.keys(s.fPrio).some((k) => s.fPrio[k]);
const vis = (i) => {
const x = I[i];
if (s.fZone !== 'All' && x[5] !== s.fZone) return false;
if (anyS && !s.fSector[x[6]]) return false;
if (anyT && !s.fStatus[stOf(i)]) return false;
if (anyP && !s.fPrio[x[3]]) return false;
return true;
};
const kf = (kind) => ({ kWire: kind === 'wire', kExt: kind === 'ext', kAc: kind === 'ac', kExit: kind === 'exit', kLeak: kind === 'leak', kLight: kind === 'light', kSocket: kind === 'socket', kBed: kind === 'bed', kTent: kind === 'tent', kGen: kind === 'gen', kExtOld: kind === 'extold' });
const mkCard = (i) => {
const x = I[i];
return Object.assign({
id: x[0], title: x[1], cat: x[2], tent: x[8], path: x[5] + ' › ' + x[6] + ' › ' + x[7], age: x[11],
ini: x[10], who: W[x[10]] || '', hasOwner: !!x[10], noOwner: !x[10],
pc: PR[x[3]].c, pd: PR[x[3]].d, pl: x[3] + ' priority',
aria: 'Open issue ' + x[0] + ', ' + x[1] + ', Tent ' + x[8],
open: () => this.setState({ sel: i })
}, kf(x[4]));
};
let shown = 0;
const lists = { 'Open': [], 'Assigned': [], 'In Progress': [], 'Closed': [] };
I.forEach((x, i) => { if (vis(i)) { shown++; lists[stOf(i)].push(mkCard(i)); } });
const sel = s.sel;
const hasSel = sel >= 0;
const j = hasSel ? sel : 0;
const x = I[j];
const cur = stOf(j);
const m = Object.assign({
id: x[0], title: x[1], cat: x[2], zone: x[5], sector: x[6], camp: x[7], tent: x[8], desc: x[13], conf: x[14], ini: x[10] || '–', who: W[x[10]] || 'Unassigned', rep: x[12], age: x[11],
st: cur, stc: ST[cur].c, std: ST[cur].d, pc: PR[x[3]].c, pd: PR[x[3]].d, pl: x[3]
}, kf(x[4]));
const segs = ['Open', 'Assigned', 'In Progress', 'Closed'].map((n) => ({
label: n, d: ST[n].d, col: ST[n].c, sel: cur === n ? 'true' : 'false',
sty: 'width:52px;height:48px;border-radius:14px;border:0;cursor:pointer;display:flex;align-items:center;justify-content:center;' + (cur === n ? 'opacity:1;background:rgba(255,255,255,0.1);box-shadow:0 6px 18px rgba(0,0,0,0.4)' : 'opacity:0.45;background:transparent'),
on: () => { const n2 = Object.assign({}, this.state.status); n2[j] = n; this.setState({ status: n2 }); }
}));
const mk = (grp, key, label, type) => ({
id: 'f-' + grp + '-' + key.replace(/ /g, '_'), name: 'g-' + grp, type: type, label: label,
checked: type === 'radio' ? s.fZone === key : !!s[grp][key],
toggle: () => {
if (type === 'radio') { this.setState({ fZone: key }); return; }
const g = Object.assign({}, this.state[grp]); g[key] = g[key] ? 0 : 1; const o = {}; o[grp] = g; this.setState(o);
}
});
const mkAll = (grp, label) => ({ id: 'f-' + grp + '-all', name: 'g-' + grp + '-all', type: 'checkbox', label: label, checked: !Object.keys(this.state[grp]).some((k) => this.state[grp][k]), toggle: () => { const g = {}; Object.keys(this.state[grp]).forEach((k) => { g[k] = 0; }); const o = {}; o[grp] = g; this.setState(o); } });
const zoneOpts = ['All', 'Arafat', 'Mina'].map((k) => mk('fZone', k, k === 'All' ? 'All Zones' : k, 'radio'));
const sectorOpts = [mkAll('fSector', 'All Sectors')].concat(['Turkey', 'Egypt', 'Iraq'].map((k) => mk('fSector', k, k, 'checkbox')));
const statusOpts = [mkAll('fStatus', 'All Statuses')].concat(['Open', 'Assigned', 'In Progress', 'Closed'].map((k) => mk('fStatus', k, k, 'checkbox')));
const prioOpts = [mkAll('fPrio', 'All Priorities')].concat(['Critical', 'High', 'Medium'].map((k) => mk('fPrio', k, k, 'checkbox')));
const aiOpts = [{ id: 'f-ai', name: 'g-ai', type: 'checkbox', label: 'Show AI category', checked: !!s.ai, toggle: () => this.setState({ ai: this.state.ai ? 0 : 1 }) }];
const cnt = (o) => Object.keys(o).filter((k) => o[k]).length;
const fCount = (s.fZone !== 'All' ? 1 : 0) + cnt(s.fSector) + cnt(s.fStatus) + cnt(s.fPrio);
return {
lOpen: lists['Open'], lAssigned: lists['Assigned'], lProg: lists['In Progress'], lClosed: lists['Closed'],
nOpen: lists['Open'].length, nAssigned: lists['Assigned'].length, nProg: lists['In Progress'].length, nClosed: lists['Closed'].length,
showAi: !!s.ai, shown: shown, hasFilter: fCount > 0, fCount: fCount,
menuOpen: s.menu, menuStr: s.menu ? 'true' : 'false',
toggleMenu: () => this.setState({ menu: !this.state.menu }),
closeMenu: () => this.setState({ menu: false }),
clearAll: () => this.setState({ fZone: 'All', fSector: { Turkey: 0, Egypt: 0, Iraq: 0 }, fStatus: { 'Open': 0, 'Assigned': 0, 'In Progress': 0, 'Closed': 0 }, fPrio: { Critical: 0, High: 0, Medium: 0 } }),
zoneOpts: zoneOpts, sectorOpts: sectorOpts, statusOpts: statusOpts, prioOpts: prioOpts, aiOpts: aiOpts,
modalOpen: hasSel, m: m, segs: segs,
closeModal: () => this.setState({ sel: -1 }),
onKey: (e) => { if (e && e.key === 'Escape') this.setState({ sel: -1 }); }
};
}
}
