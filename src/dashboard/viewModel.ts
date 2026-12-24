// @ts-nocheck
/* eslint-disable */
/**
 * View-model for the GPM Executive Command Center.
 *
 * Countries, camps, tents and pilgrims are the real ones of Hajj 2027 (screens/site), and the issues are the ones on the
 * QMS board, put on the same tents as on the maps. Everything else (percentages, trends, tasks) is MOCK data and
 * lives in this one module: swap the constants (MM, PA/PM, CPD, SPA/SPM, ISA/ISM, REM/ANN, ...)
 * for API-backed values when the endpoints exist. The component never reads data anywhere else.
 */
import { FLAG_URL } from './assets';

export interface DashState {
  lang: 'en' | 'ar';
  sector: 'Arafat' | 'Mina';
  rfocus: number; rhover: boolean; rhold: number; chartI: number;
  sp: number; spTick: number; isx: number; isTick: number; cpx: number; cpTick: number; rgx: number; rgTick: number;
}

export interface Ctl {
  rm: boolean; dc: Record<string, unknown>;
  nReg: number; nSp: number; nIs: number; nCp: number; nRg: number;
  cpHover: boolean; rgHover: boolean; isHover: boolean; spHover: boolean;
  state: () => DashState; patch: (p: Partial<DashState>) => void;
}

const FLU = FLAG_URL;

export function buildView(st: DashState, ctl: Ctl): any {
const ar = st.lang === 'ar';
const T = (e, a) => (ar ? a : e);
const D = (s) => (ar ? String(s).replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[x]).replace(/%/g, '٪').replace(/\./g, '٫') : String(s));
const N = (n) => { const s = String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); return ar ? D(s).replace(/,/g, '٬') : s; };
const p2 = (n) => String(n).padStart(2, '0');
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; };
const EM = '#34D399', CY = '#38BDF8', AM = '#F59E0B', RS = '#FB7185', IN = '#818CF8';
const ff = ar ? "'Noto Sans Arabic','Inter','Segoe UI',Tahoma,system-ui,sans-serif" : "'Inter','SF Pro Text',system-ui,sans-serif";
const tab = st.sector, mina = tab === 'Mina';
// Open, in progress, blocked, completed: the issues of the QMS board.
const cnt = mina ? [2, 0, 2, 12] : [4, 1, 2, 18];
const crit = mina ? 2 : 1;

/* ---------- copy ---------- */
const t = {
tabArafat: T('Arafat', 'عرفات'), tabMina: T('Mina', 'منى'), tabFeedback: T('Feedback', 'الملاحظات'), fbCount: D(12),
live: T('System live', 'النظام يعمل'), liveTxt: T('LIVE', 'مباشر'), langLabel: T('Switch language to Arabic', 'التبديل إلى الإنجليزية'), profile: T('Profile and role', 'الملف الشخصي والدور'),
kpiAria: T('Key performance indicators', 'مؤشرات الأداء الرئيسية'),
regTitle: mina ? T('Mina Sector', 'قطاع منى') : T('Arafat Sector', 'قطاع عرفات'),
phaseTitle: T('Lifecycle Phase & Tent Type Matrix', 'مصفوفة المراحل ونوع الخيام'), tentsTitle: T('Tent type readiness', 'جاهزية أنواع الخيام'),
mapTitle: T('Camp Boundaries', 'حدود المخيمات'), myMaps: T('Open in My Maps', 'افتح في خرائطي'), mapAlt: T('Aerial view of the camp boundaries', 'منظر جوي لحدود المخيمات'), prev: T('Previous camp', 'المخيم السابق'), next: T('Next camp', 'المخيم التالي'),
lgVer: T('Verified', 'متحقق'), lgProg: T('In progress', 'قيد التنفيذ'), lgCrit: T('Critical issue', 'مشكلة حرجة'),
cTents: T('Tents', 'الخيام'), cIssues: T('Active Issues', 'مشكلات نشطة'), cHvac: T('HVAC Load', 'حمل التكييف'),
chartTitle: T('Ministry Handover Readiness', 'جاهزية التسليم للوزارة'), hrReady: T('Ready', 'جاهز'), hrNear: T('Near Ready', 'قريب من الجاهزية'), hrRisk: T('At Risk', 'معرّض للخطر'), hrBott: T('Primary Bottleneck', 'العائق الرئيسي'), hrVel: T('24h Net Velocity', 'صافي الزخم خلال ٢٤ ساعة'), hrVer: T('Tents Verified Today', 'خيمة تم التحقق منها اليوم'), hrCrit: T('Critical Issues', 'مشكلات حرجة'),
chartCap: T('Completion and remaining gap to the 90% target', 'نسبة الإنجاز والفجوة المتبقية عن الهدف ٩٠٪'),
chartAria: T('Line chart of Imtithal and Cahiziye completion over 30 days against the 90 percent required target', 'مخطط خطي لإنجاز الامتثال والجاهزية خلال ٣٠ يومًا مقابل الهدف المطلوب ٩٠٪'),
overdueTask: T('Overdue', 'متأخرة'), gtCur: T('Current', 'الحالي'), gtGap: T('Gap', 'الفجوة'), gtReq: T('Req. / day', 'المطلوب / يوم'), gtVel: T('Now / day', 'الحالي / يوم'), gtProj: T('Hajj Day', 'يوم الحج'), cpUnf: T('Unfinished QMS issues', 'مشكلات الجودة غير المنجزة'),
myRem: T('My reminders', 'تذكيراتي'), announce: T('Announcements', 'الإعلانات'),
lgNusuk: T('Imtithal', 'الامتثال'), lgProj: T('Cahiziye', 'الجاهزية'), lgTarget: T('Required target', 'الهدف المطلوب'),
stToday: T('Today', 'اليوم'), stProj: T('AI projected · Hajj day', 'المتوقع · يوم الحج'), stGap: T('Gap to target', 'الفجوة عن الهدف'),
issues: T('Issues', 'المشكلات'), viewBoard: T('View board →', 'عرض اللوحة ←'), critical: T('Critical alerts', 'تنبيهات حرجة'), tilesAria: T('Issue status summary', 'ملخص حالات المشكلات'),
aiTitle: T('QMS AI Category', 'تصنيف الجودة بالذكاء'), aiCap: T('Auto-classified · active issues', 'تصنيف تلقائي · المشكلات النشطة'),
conTitle: T('Contractors', 'المقاولون'), cpSla: T('SLA', 'الاتفاقية'), cpCrew: T('Crew on site', 'الطاقم بالموقع'), cpTasks: T('Active tasks', 'المهام النشطة'), cpIssues: T('Open issues', 'المشكلات المفتوحة'), cpTasksH: T('Tasks', 'المهام'), cpQmsH: T('Unfinished QMS issues', 'مشكلات الجودة غير المنجزة'), viewAll: T('View all →', 'عرض الكل ←'), colSla: T('SLA', 'الاتفاقية'), colIssues: T('Issues', 'المشكلات'),
spTitle: T('Escalations', 'التصعيدات'), nextLbl: T('NEXT', 'التالي'), colRegion: T('Country', 'الدولة'), colCamp: T('Camp', 'المخيم'), colTent: T('Tent', 'الخيمة'), colScope: T('Affected scope', 'النطاق المتأثر'), colContractor: T('Responsible contractor', 'المقاول المسؤول'), elapsed: T('Elapsed', 'المنقضي'),
chainTitle: T('Live Escalation Chain & GPM Broadcast', 'سلسلة التصعيد والبث المباشر'), escalated: T('Escalated', 'مُصعَّدة'), bcLbl: T('Latest GPM Broadcast', 'آخر بث لمدير المشروع'), bcRead: T('Read', 'قراءة'),
feed: T('GPM BOARD', 'لوحة المدير'), tickAria: T('GPM reminders and announcements', 'تذكيرات وإعلانات مدير المشروع')
};
/* ---------- KPIs ---------- */
const spk = (vals) => { const w = 130, h = 40, mn0 = Math.min.apply(null, vals), mx0 = Math.max.apply(null, vals), span = Math.max(mx0 - mn0, mx0 * 0.03), mn = (mn0 + mx0) / 2 - span / 2; const xy = vals.map((v, k) => [k * w / (vals.length - 1), 4 + (1 - (v - mn) / span) * (h - 8)]); const line = xy.map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '); return { pts: line, area: 'M' + line.replace(/ /g, ' L') + ' L' + w + ',' + h + ' L0,' + h + ' Z', dot: 'inset-inline-end:-2px;top:' + (xy[xy.length - 1][1] / h * 100).toFixed(1) + '%' }; };
const sq = mina ? [52, 53, 55, 54, 57, 58, 60, 59, 62, 64, 65, 66, 67, 68] : [58, 60, 59, 62, 64, 63, 66, 68, 67, 70, 71, 72, 73, 74];
const si2 = mina ? [76, 77, 78, 78, 79, 80, 81, 81, 82, 83, 83, 84, 84, 84] : [82, 83, 83, 84, 85, 85, 86, 87, 86, 88, 88, 89, 89, 89];
const sqi = mina ? [9, 9, 8, 8, 7, 7, 6, 6, 5, 6, 5, 5, 4, 4] : [14, 13, 13, 12, 12, 11, 10, 10, 9, 9, 8, 8, 7, 7];
const sps = mina ? [7.8, 7.8, 7.9, 7.9, 8.0, 8.0, 8.0, 8.1, 8.1, 8.1, 8.2, 8.2, 8.2, 8.2] : [8.0, 8.1, 8.1, 8.2, 8.2, 8.3, 8.3, 8.3, 8.4, 8.4, 8.4, 8.5, 8.5, 8.5];
const kdef = [
[T('Quality & Quantity', 'الجودة والكمية'), 'quality', CY, D(mina ? '+1.4' : '+2.1') + ' ' + T('pts', 'نقطة'), EM, D(mina ? 68 : 74), D('%'), sq],
[T('Imtithal', 'امتثال'), 'imtithal', EM, T('Target ', 'الهدف ') + D('90%'), '#A3B1C6', D(mina ? 84 : 89), D('%'), si2],
[T('Active QMS Issues', 'مشكلات الجودة النشطة'), 'issue', RS, D(crit) + ' ' + T('critical', 'حرجة'), RS, D(cnt[0] + cnt[1] + cnt[2]), T('open', 'مفتوحة'), sqi],
[T('Pilgrim Satisfaction', 'رضا الحجاج'), 'satisfaction', IN, D(mina ? '+0.1' : '+0.2'), EM, D(mina ? '8.2' : '8.5'), ar ? '/ ١٠' : '/ 10', sps]
];
const kpis = kdef.map((k) => { const s = spk(k[7]); return { title: k[0], icon: k[1], col: k[2], iconSty: 'color:' + k[2], side: k[3], sideSty: 'color:' + k[4] + ';background:' + rgba(k[4] === '#A3B1C6' ? '#94A3B8' : k[4], 0.1), v: k[5], u: k[6], spts: s.pts, sarea: s.area, sdot: s.dot + ';background:' + k[2] }; });
const slaV = mina ? 92.6 : 94.2, slaC = 2 * Math.PI * 22;
const k5 = { title: T('SLA Compliance', 'الالتزام باتفاقية الخدمة'), side: T('<15m MTTA', '<١٥ د زمن الاستجابة'), v: D(slaV.toFixed(1)), u: D('%'), ring: (slaV / 100 * slaC).toFixed(1) + ' ' + slaC.toFixed(1) };
const tR = mina ? 1264 : 1840, tT = mina ? 1830 : 2150, tP = Math.round(tR / tT * 100);
const k6 = { title: T('Cahiziye', 'الجاهزية'), side: T('الجاهزية', 'Cahiziye'), v: D(tP), u: D('%'), w: (tR / tT * 100).toFixed(1) + '%' };
/* ---------- trajectory & gap to target ---------- */
// The chart always runs left to right: its Arabic labels carry their own direction.
const Z = (x) => (ar ? '\u2067' + x + '\u2069' : x);
const TJ = (() => {
const NPd = 15, Nn = 30, XA = 38, XB = 408, DXd = (XB - XA) / (Nn - 1), TG = 90;
const Yf = (v) => 8 + (100 - v) / 50 * 168, Xf = (i) => XA + i * DXd;
const wg = (i, s) => Math.sin(i * 1.7 + s) * 0.9 + Math.sin(i * 0.63 + s * 2) * 0.6;
const ser = (a, b, s, n) => { const o = []; for (let i = 0; i < n; i++) { const f = i / (n - 1), e = f * f * (3 - 2 * f) * 0.35 + f * 0.65; o.push(a + (b - a) * e + wg(i, s) * (1 - f) * 0.8); } o[n - 1] = b; return o; };
const SD = mina ? [[T('Cahiziye', 'الجاهزية'), CY, tP - 20, tP, tP + 4], [T('Q&Q', 'الجودة'), '#E2E8F0', 50, 68, 75], [T('Imtithal', 'امتثال'), EM, 66, 84, 87]] : [[T('Cahiziye', 'الجاهزية'), CY, tP - 22, tP, tP + 4], [T('Q&Q', 'الجودة'), '#E2E8F0', 52, 74, 82], [T('Imtithal', 'امتثال'), EM, 70, 89, 92]];
const sv = SD.map((s, k) => { const h = ser(s[2], s[3], k * 2 + 1, NPd), p = []; for (let j = 0; j <= NPd; j++) { const f = j / NPd; p.push(s[3] + (s[4] - s[3]) * (f * f * (3 - 2 * f))); } return h.concat(p.slice(1)); });
const pth = (arr, a, b) => { let d = ''; for (let i = a; i <= b; i++) d += (i === a ? 'M' : 'L') + Xf(i).toFixed(1) + ',' + Yf(arr[i]).toFixed(1); return d; };
const ey = SD.map((s, k) => ({ k: k, y: Yf(s[4]) })).sort((a, b) => a.y - b.y);
for (let i = 1; i < ey.length; i++) if (ey[i].y - ey[i - 1].y < 14) ey[i].y = ey[i - 1].y + 14;
const lb = {}; ey.forEach((e) => { lb[e.k] = e.y + 4; });
const lines = SD.map((s, k) => ({ hist: pth(sv[k], 0, NPd - 1), proj: pth(sv[k], NPd - 1, Nn - 1), col: s[1], ex: Xf(Nn - 1).toFixed(1), ey: Yf(s[4]).toFixed(1), ty: lb[k].toFixed(1), ty0: Yf(s[3]).toFixed(1), lab: Z(s[0] + ' ' + D(s[4] + '%')) }));
const grid = [50, 60, 70, 80, 90, 100].map((v) => ({ y: Yf(v).toFixed(1), ty: (Yf(v) + 3.5).toFixed(1), l: D(v + '%') }));
const xl = [[0, T('−14d', '−١٤ ي')], [7, T('−7d', '−٧ ي')], [14, T('Today', 'اليوم')], [21, T('+7d', '+٧ ي')], [29, T('Hajj day', 'يوم الحج')]].map((a) => ({ x: Xf(a[0]).toFixed(1), l: Z(a[1]) }));
const gst = SD.map((s, k) => { const gap = Math.max(0, TG - s[3]), req = gap / NPd, vel = (s[4] - s[3]) / NPd, ok = vel >= req - 0.001; return { name: s[0], col: s[1], cur: D(s[3] + '%'), gap: gap > 0 ? D(gap) + T(gap === 1 ? ' pt' : ' pts', ' نقطة') : '—', gapC: gap > 0 ? AM : EM, req: D(req.toFixed(1)), vel: D(vel.toFixed(1)), velC: ok ? EM : AM, proj: D(s[4] + '%'), projC: s[4] >= TG ? EM : CY }; });
let hv = null;
if (st.chartI >= 0) { const i = Math.min(Nn - 1, st.chartI), x = Xf(i), bx = x > 280 ? x - 130 : x + 10; hv = { x: 'translate(' + x.toFixed(1) + 'px,0)', bx: 'translate(' + bx.toFixed(1) + 'px,12px)', sub: i === 14 ? T('Today', 'اليوم') : i === 29 ? T('Hajj day', 'يوم الحج') : (i < 14 ? '−' + D(14 - i) + T('d', ' ي') : '+' + D(i - 14) + T('d', ' ي')), a: Z(SD[0][0] + ' ' + D(Math.round(sv[0][i]) + '%')), b: Z(SD[1][0] + ' ' + D(Math.round(sv[1][i]) + '%')), c: Z(SD[2][0] + ' ' + D(Math.round(sv[2][i]) + '%')) }; }
const move = (e) => { const r = e.currentTarget.getBoundingClientRect(); const vx = (e.clientX - r.left) * (495 / r.width); const i = Math.max(0, Math.min(Nn - 1, Math.round((vx - XA) / DXd))); if (i !== ctl.state().chartI) ctl.patch({ chartI: i }); };
return { title: T('Trajectory & gap to target', 'المسار والفجوة عن المستهدف'), lg: SD.map((s) => ({ name: s[0], col: s[1] })), grid: grid, todayX: Xf(14).toFixed(1), futW: (XB - Xf(14)).toFixed(1), projX: (Xf(14) + 8).toFixed(1), projL: T('Projection', 'التوقع'), tgtY: Yf(TG).toFixed(1), tgtTy: (Yf(TG) - 6).toFixed(1), tgtL: Z(T('Target ', 'المستهدف ') + D(TG + '%')), lines: lines, xl: xl, gst: gst, hv: hv, move: move, leave: () => ctl.patch({ chartI: -1 }), h: { now: T('Now', 'الآن'), gap: T('Gap', 'الفجوة'), req: T('Req./day', 'المطلوب/يوم'), vel: T('Now/day', 'الحالي/يوم'), hajj: T('Hajj day', 'يوم الحج') } };
})();
/* ---------- regions ---------- */
const C1 = 376.99, C2 = 2 * Math.PI * 48;
// In the order of COUNTRIES in screens/site/data.ts: name, flag, camps, tents in Arafat and in Mina.
const LANDS = [
[['Iraq', 'العراق'], 'iq', 12, 467, 607], [['Malaysia', 'ماليزيا'], 'my', 8, 407, 552], [['Syria', 'سوريا'], 'sy', 6, 207, 399], [['Russia', 'روسيا'], 'ru', 4, 155, 228],
[['Egypt', 'مصر'], 'eg', 4, 141, 201], [['Kyrgyzstan', 'قيرغيزستان'], 'kg', 2, 68, 100], [['Kazakhstan', 'كازاخستان'], 'kz', 1, 40, 70], [['Kosovo', 'كوسوفو'], 'xk', 1, 60, 68]
];
// Completion (%), camps that are ready, open critical issues.
const DONE = mina ? [[69, 7, 1], [77, 6, 1], [74, 4, 0], [86, 4, 0], [72, 2, 0], [81, 2, 0], [78, 1, 0], [66, 0, 0]] : [[69, 8, 0], [52, 3, 1], [78, 4, 0], [81, 3, 0], [83, 4, 0], [74, 1, 0], [88, 1, 0], [71, 1, 0]];
const rdefs = LANDS.map((l, k) => ({ n: l[0], flag: l[1], camps: l[2], tents: l[mina ? 4 : 3], pct: DONE[k][0], dist: [DONE[k][1], 0, DONE[k][2]], tag: null }));
const rgStep = st.rgx % 2, rgFocus = Math.floor(st.rgx / 2) % rdefs.length, rfEff = st.rhover ? st.rfocus : rgFocus;
// Red is kept for QMS issues.
const rcol = (p) => (p >= 80 ? EM : p >= 70 ? CY : AM);
const regions = rdefs.map((r, li) => {
const col = rcol(r.pct), tot = r.dist[0] + r.dist[1] + r.dist[2], isOn = li === rfEff; let cum = 0;
const dcols = [EM, AM, RS];
const segs = r.dist.map((n, i) => { const f = n / tot, len = Math.max(0, f * C2 - (n ? 4 : 0)); const o = { col: dcols[i], da: len.toFixed(2) + ' ' + C2.toFixed(2), off: (-cum * C2).toFixed(2) }; cum += f; return o; }).filter((s, i) => r.dist[i] > 0);
const tagCol = r.tag ? (r.tag[0] === 'Highest' ? EM : RS) : EM;
return { name: T(r.n[0], r.n[1]), pct: D(r.pct + '%'), col: col, off: (C1 * (1 - r.pct / 100)).toFixed(2), nodeSty: 'transform-origin:70px 70px;transform:rotate(' + (360 * r.pct / 100).toFixed(1) + 'deg);transition:transform .45s cubic-bezier(.16,1,.3,1)', segs: segs,
camps: ar ? D(r.camps) + ' ' + (r.camps > 10 ? 'مخيمًا' : 'مخيمات') : r.camps + ' camps', tag: r.tag ? T(r.tag[0], r.tag[1]) : '', tagSty: 'color:' + tagCol + ';font-weight:600', aria: T(r.n[0], r.n[1]) + ' ' + D(r.pct + '%'), cls: isOn ? 'rg on' : 'rg', fTR: !mina && li === 0, fIQ: !mina && li === 1, fEG: !mina && li === 2, fID: !mina && li === 3, fMN: mina,
enter: () => ctl.patch({ rfocus: li, rhover: true }), leave: () => ctl.patch({ rhover: false, rhold: Date.now() + 1800 }), tap: () => ctl.patch({ rfocus: li, rhold: Date.now() + 6000 }) };
});
const RT = rdefs.map((r) => [Math.min(98, r.pct + 11), r.pct - 2, Math.min(98, r.pct + 14)]);
const rgd = rdefs[rgFocus], rgt = RT[rgFocus];
const rgc = { flag: FLU[rgd.flag], tents: N(rgd.tents), tentsL: T('Tents', 'الخيام'), rdy: D(rgd.dist[0]) + ' / ' + D(rgd.camps), rdyL: T('Ready camps', 'مخيمات جاهزة'), crit: D(rgd.dist[2]), critL: T('Open critical', 'حرجة مفتوحة'), hot: rgd.dist[2] > 0, name: T(rgd.n[0], rgd.n[1]), pct: D(rgd.pct + '%'), col: rcol(rgd.pct), off: (C1 * (1 - rgd.pct / 100)).toFixed(2),
tracks: [[T('Cahiziye', 'الجاهزية'), rgt[0], '#38BDF8', 'rgba(56,189,248,.55)'], [T('Quality & Quantity', 'الجودة والكمية'), rgt[1], '#E2E8F0', 'rgba(226,232,240,.4)'], [T('Imtithal', 'امتثال'), rgt[2], '#34D399', 'rgba(52,211,153,.55)']].map((x) => ({ name: x[0], pct: D(x[1] + '%'), w: x[1], col: x[2] })) };
const rgPager = rdefs.map((r, k) => ({ label: T(r.n[0], r.n[1]), cur: k === rgFocus ? 'true' : 'false', on: (e) => { if (e && e.stopPropagation) e.stopPropagation(); ctl.nRg = Date.now() + 8000; ctl.patch({ rgx: 2 * k + 1, rgTick: ctl.state().rgTick + 1 }); } }));
/* ---------- issues ---------- */
const idef = [[T('Open', 'مفتوحة'), CY, 'open'], [T('In Progress', 'قيد التنفيذ'), AM, 'progress'], [T('Blocked', 'متعثرة'), RS, 'blocked'], [T('Completed', 'مكتملة'), EM, 'done']];
const tiles = idef.map((d, i) => ({ label: d[0], col: d[1], icon: d[2], n: D(cnt[i]) }));
/* ---------- issues and escalations: the open ones of the QMS board, on the tents where the maps show them ---------- */
const LV = { c: [RS, T('Critical', 'حرجة')], h: [AM, T('High', 'عالية')], m: [CY, T('Medium', 'متوسطة')] };
const ST = { a: T('Awaiting approval', 'بانتظار الاعتماد'), b: T('Blocked', 'متعثرة'), r: T('Sent back', 'مُعادة') };
const WHO = { he: T('Haramain Electrical', 'الحرمين للكهرباء'), ab: T('Al Baddad', 'البداد'), mw: T('Al Mawrid Water', 'المورد للمياه'), as: T('Abu Sarhad', 'أبو سرحد'), se: T('Saudi Electricity Co.', 'الشركة السعودية للكهرباء'), ns: T('Najm Safety Systems', 'نجم لأنظمة السلامة'), rf: T('Rawabi Furnishing', 'الروابي للتأثيث'), lg: T('Lumen Gulf Lighting', 'لومن الخليج للإضاءة') };
const SCOPE = { electric: T('Electrical', 'الكهرباء'), cooling: T('Cooling', 'التكييف'), water: T('Water', 'المياه'), exit: T('Safety and exits', 'السلامة والمخارج'), camp: T('Tent structure', 'هيكل الخيمة'), bedding: T('Bedding', 'الفرش') };
// Id, title, level, state, country (index into LANDS), camp, tent, scope, contractor, minutes since the report, minutes allowed.
const Q = {
'0412': [T('Exposed wiring at tent entrance', 'أسلاك مكشوفة عند مدخل الخيمة'), 'c', 'b', 1, '10/612', 7, 'electric', 'he', 840, 1440],
'0407': [T('Cooling unit smoking', 'دخان من وحدة التبريد'), 'h', 'b', 0, '21/56', 12, 'cooling', 'ab', 1500, 2880],
'0391': [T('Water leak at Fonten joint', 'تسرب مياه عند وصلة فونتن'), 'h', 'a', 5, '12/88', 9, 'water', 'mw', 1620, 2880],
'0368': [T('Water leak above sleeping area', 'تسرب مياه فوق منطقة النوم'), 'h', 'r', 4, '11/62', 18, 'water', 'mw', 3600, 2880],
'0372': [T('Torn tent flap', 'تمزق في قماش الخيمة'), 'm', 'a', 1, '19/68', 31, 'camp', 'as', 4200, 4320],
'0415': [T('Backup generator offline', 'المولد الاحتياطي متوقف'), 'h', 'a', 2, '2/631', 14, 'electric', 'se', 720, 2880],
'0398': [T('Emergency exit blocked by crates', 'مخرج الطوارئ مسدود بالصناديق'), 'c', 'b', 1, '8/612', 28, 'exit', 'ns', 1740, 1440],
'0379': [T('Loose power socket cover', 'غطاء مقبس كهرباء غير مثبت'), 'c', 'a', 0, '10/62', 23, 'electric', 'he', 1860, 1440],
'0409': [T('Fire extinguisher missing', 'طفاية حريق مفقودة'), 'h', 'b', 4, '9/62', 11, 'exit', 'ns', 2280, 2880],
'0404': [T('Stained mattress', 'مرتبة متسخة'), 'm', 'a', 3, '4/641', 16, 'bedding', 'rf', 1320, 4320]
};
const hm = (m) => { const h = Math.floor(m / 60), mm = String(m % 60).padStart(2, '0'); return ar ? D(h) + ' س ' + D(mm) + ' د' : h + 'h ' + mm + 'm'; };
const fault = (id) => { const q = Q[id], over = q[8] > q[9], lv = LV[q[1]]; return {
id: 'QMS-' + id, title: q[0], col: lv[0], sev: lv[1], status: ST[q[2]], rg: T(LANDS[q[3]][0][0], LANDS[q[3]][0][1]), camp: T('Camp ', 'مخيم ') + D(q[4]), tent: T('Tent ', 'خيمة ') + D(q[5]), icon: q[6], scope: SCOPE[q[6]], logo: q[7], contractor: WHO[q[7]],
over: over, elapsed: hm(q[8]), w: Math.min(100, Math.round(100 * q[8] / q[9])), sla: T('SLA ', 'المهلة ') + hm(q[9]) + T(' · ', '، ') + (over ? T('over by ', 'تجاوز ') + hm(q[8] - q[9]) : hm(q[9] - q[8]) + T(' left', ' متبقية')), age: ar ? D(Math.floor(q[8] / 60)) + ' س' : Math.floor(q[8] / 60) + 'h' }; };
const ISX = (mina ? ['0398', '0379', '0409'] : ['0412', '0407', '0391']).map(fault);
const issueItems = ISX.map((x) => ({ id: x.id, title: x.title, loc: x.rg + ' · ' + x.camp + ' · ' + x.tent, age: x.age, col: x.col, icon: x.icon }));
const isStep = st.isx % (ISX.length + 1), isi = Math.min(isStep, ISX.length - 1), isc = ISX[isi];
const isPager = ISX.map((x, k) => ({ label: x.id, cur: isStep < ISX.length && k === isi, on: () => { ctl.nIs = Date.now() + 9000; ctl.patch({ isx: k, isTick: ctl.state().isTick + 1 }); } }));
const isCount = D(isi + 1) + ' / ' + D(ISX.length);
const catDef = mina ? [[SCOPE.exit, 2], [SCOPE.electric, 1], [SCOPE.bedding, 1]] : [[T('Electrical and power', 'الكهرباء والطاقة'), 3], [SCOPE.water, 2], [SCOPE.cooling, 1], [SCOPE.camp, 1]];
const catMax = Math.max.apply(null, catDef.map((c) => c[1]));
const cats = catDef.map((c, i) => ({ name: c[0], n: D(c[1]), col: i === 0 ? AM : CY, w: Math.round(c[1] / catMax * 100) }));
/* ---------- contractors: full-card profile cycling ---------- */
const CPD = [
{ n: T('Abu Sarhad', 'أبو سرحد'), ini: T('AS', 'أس'), spec: T('Electrical · Structure', 'كهرباء · هياكل'), sum: T('Electrical distribution and tent structure works across the Iraq and Egypt camps.', 'أعمال التوزيع الكهربائي وهياكل الخيام في مخيمات العراق ومصر.'), sla: 91, crew: 42, tk: 12, iss: 5,
 tasks: [[T('Rewire distribution board', 'إعادة تمديد لوحة التوزيع'), 1, 109, 25], [T('Tent frame inspection', 'فحص هياكل الخيام'), 3, 121, 60], [T('Lighting circuit upgrade', 'ترقية دائرة الإنارة'), 8, 233, 45]] },
{ n: T('Al Baddad', 'البداد'), ini: T('AB', 'بد'), spec: T('HVAC · Cooling', 'تكييف · تبريد'), sum: T('Cooling plant, compressors and tent air-handling across all Arafat zones.', 'محطات التبريد والضواغط ومعالجة الهواء لخيام جميع مناطق عرفات.'), sla: 86, crew: 31, tk: 9, iss: 4,
 tasks: [[T('Replace compressor', 'استبدال الضاغط'), 1, 104, 62], [T('Cooling load rebalancing', 'إعادة توازن حمل التبريد'), 2, 71, 40], [T('Filter service round', 'جولة صيانة المرشحات'), 5, 160, 80]] },
{ n: T('Al Mawrid Water', 'المورد للمياه'), ini: T('MW', 'مو'), spec: T('Plumbing · Water', 'سباكة · مياه'), sum: T('Water supply, tanks and drainage including Fonten joints and wash points.', 'إمداد المياه والخزانات والصرف بما فيها وصلات فونتن ونقاط الغسيل.'), sla: 96, crew: 24, tk: 7, iss: 2,
 tasks: [[T('Supply joint repair', 'إصلاح وصلة الإمداد'), 2, 64, 70], [T('Tank level sensors', 'حساسات مستوى الخزانات'), 4, 87, 90], [T('Flush line check', 'فحص خط التنظيف'), 6, 190, 55]] },
{ n: T('Najm Safety Systems', 'نجم لأنظمة السلامة'), ini: T('NS', 'نج'), spec: T('Fire · Egress', 'حريق · مخارج'), sum: T('Fire detection, extinguishers and emergency egress for all camps.', 'كشف الحريق والطفايات ومخارج الطوارئ لجميع المخيمات.'), sla: 98, crew: 18, tk: 5, iss: 1,
 tasks: [[T('Clear emergency exit path', 'إخلاء مسار مخرج الطوارئ'), 5, 118, 85], [T('Extinguisher audit', 'تدقيق الطفايات'), 1, 60, 65], [T('Smoke detector test', 'اختبار كاشفات الدخان'), 3, 140, 90]] }
];
const cpi = ((st.cpx % CPD.length) + CPD.length) % CPD.length, cpd = CPD[cpi];
const cpCol = cpd.iss >= 5 ? RS : cpd.iss >= 3 ? AM : EM;
// The sample tasks stand on real camps: the number in the task picks the camp.
const CODES = ['21/56', '10/612', '1/631', '3/643', '11/62', '12/88', '9/56', '2/608'], loc = (c, n) => T('Camp ', 'مخيم ') + D(CODES[(c - 1) % 8]) + ' · ' + T('Tent ', 'خيمة ') + D(n % 30 + 1);
const cpc = {
logo: ['as', 'ab', 'mw', 'ns'][cpi], name: cpd.n, spec: cpd.spec, sum: cpd.sum, col: cpCol, unf: D(cpd.iss),
stats: [[t.cpSla, D(cpd.sla + '%')], [t.cpCrew, D(cpd.crew)], [t.cpTasks, D(cpd.tk)]].map((x) => ({ lab: x[0], v: x[1] })),
tasks: cpd.tasks.map((q) => ({ title: q[0], loc: loc(q[1], q[2]), pct: D(q[3] + '%'), w: q[3] }))
};
const cpPager = CPD.map((x, k) => ({ label: x.n, cur: k === cpi ? 'true' : 'false', on: (e) => { if (e && e.stopPropagation) e.stopPropagation(); ctl.nCp = Date.now() + 9000; ctl.patch({ cpx: k, cpTick: ctl.state().cpTick + 1 }); } }));
const cpCount = D(cpi + 1) + ' / ' + D(CPD.length);
/* ---------- escalations ---------- */
const TLx = (mina ? ['0379', '0404', '0398'] : ['0368', '0372', '0415']).map(fault);
const ti = st.sp % TLx.length, spc = TLx[ti];
const spPager = TLx.map((x, k) => ({ label: x.tent, cur: k === ti, on: () => { ctl.nSp = Date.now() + 9000; ctl.patch({ sp: k, spTick: ctl.state().spTick + 1 }); } }));
const spCount = D(ti + 1) + ' / ' + D(TLx.length);
/* ---------- ticker ---------- */
const REM = [
[T('Submit the weekly Nusuk compliance report · due 17:00', 'رفع تقرير نسك الأسبوعي · الموعد ١٧:٠٠')],
[T('Review the critical QMS issues before the 16:00 sync', 'مراجعة مشكلات الجودة الحرجة قبل اجتماع ١٦:٠٠')],
[T('Approve Al Baddad HVAC SLA extension request', 'اعتماد طلب تمديد اتفاقية الخدمة لشركة البداد للتكييف')],
[T('Confirm Arafat readiness walk-through · tomorrow 08:00', 'تأكيد جولة الجاهزية في عرفات · غدًا ٠٨:٠٠')]
];
const ANN = [
[T('GPM Broadcast · Hydration stations active in all Arafat camps', 'بث مدير المشروع · محطات الإرواء تعمل في جميع مخيمات عرفات')],
[T('Ministry inspection window opens in 48 h · finalize all checklists', 'تفتح نافذة تفتيش الوزارة بعد ٤٨ ساعة · أكملوا جميع القوائم')],
[T('Shift handover moved to 18:30 for the Iraq camps', 'تقديم تسليم الورديات إلى ١٨:٣٠ لمخيمات العراق')],
[T('Heat advisory · peak temperature expected 13:00–16:00', 'تنبيه حرارة · ذروة الحرارة المتوقعة ١٣:٠٠–١٦:٠٠')]
];
const remItems = REM.concat(REM).map((e) => ({ txt: e[0], col: CY, d: 'M6 9a6 6 0 1112 0c0 5 2 6 2 7H4c0-1 2-2 2-7zM10 19a2 2 0 004 0' }));
const annItems = ANN.concat(ANN).map((e) => ({ txt: e[0], col: EM, d: 'M3 11v3a1 1 0 001 1h2l7 4V6L6 10H4a1 1 0 00-1 1zM17 9a4 4 0 010 6' }));
return {
dir: ar ? 'rtl' : 'ltr', font: ff, t, tabCls: tab === 'Arafat' ? 'swapA' : 'swapB',
kpis, k5, k6, tj: TJ,
regions, rgc, rgPager, rgCount: D(rgFocus + 1) + ' / ' + D(rdefs.length), rgOne: rgStep === 1, rgFx: st.rgTick % 2 ? 'fA' : 'fB', rgEnter: () => { ctl.rgHover = true; }, rgLeave: () => { ctl.rgHover = false; ctl.nRg = Date.now() + 2500; },
tiles, issueItems, cats, critN: D(crit), isc, isOne: isStep < ISX.length, isPager, isCount, isFx: st.isTick % 2 ? 'fA' : 'fB', isEnter: () => { ctl.isHover = true; }, isLeave: () => { ctl.isHover = false; ctl.nIs = Date.now() + 2500; },
cpc, cpPager, cpCount, cpFx: st.cpTick % 2 ? 'fA' : 'fB', cpEnter: () => { ctl.cpHover = true; }, cpLeave: () => { ctl.cpHover = false; ctl.nCp = Date.now() + 2500; },
spc, spPager, spCount, spFx: st.spTick % 2 ? 'fA' : 'fB', spEnter: () => { ctl.spHover = true; }, spLeave: () => { ctl.spHover = false; ctl.nSp = Date.now() + 2500; },
remItems, annItems
};
}
