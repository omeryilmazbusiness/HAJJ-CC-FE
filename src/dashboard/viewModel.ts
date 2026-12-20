// @ts-nocheck
/* eslint-disable */
/**
 * View-model for the GPM Executive Command Center.
 *
 * Ported 1:1 from the approved design ("01_Executive_Command_Center_Tabbed") so that every
 * number, colour, label and animation hook matches it exactly. All data below is MOCK data and
 * lives in this one module: swap the constants (MM, PA/PM, CPD, SPA/SPM, ISA/ISM, REM/ANN, ...)
 * for API-backed values when the endpoints exist. The component never reads data anywhere else.
 */
import { FLAG_URL, MAP_URL } from './assets';

export interface DashState {
  lang: 'en' | 'ar';
  sector: 'Arafat' | 'Mina';
  slide: number; paused: boolean; rfocus: number; rhover: boolean; rhold: number; chartI: number;
  sp: number; spTick: number; isx: number; isTick: number; cpx: number; cpTick: number; rgx: number; rgTick: number;
  clk: number; dsOpen: boolean; opOpen: boolean;
}

export interface Ctl {
  t0: number; rm: boolean; dc: Record<string, unknown>;
  nCar: number; nReg: number; nSp: number; nIs: number; nCp: number; nRg: number; nClk: number;
  cpHover: boolean; rgHover: boolean; isHover: boolean; spHover: boolean;
  state: () => DashState; patch: (p: Partial<DashState>) => void; setSector: (n: 'Arafat' | 'Mina') => void;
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
const gm = st.role === 'General Manager';
const tab = st.sector, mina = tab === 'Mina';
const cnt = mina ? [4, 3, 2, 12] : [7, 5, 2, 18];
const crit = mina ? 2 : 5;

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
overdueTask: T('OVERDUE TASK', 'مهمة متأخرة'), gtCur: T('Current', 'الحالي'), gtGap: T('Gap', 'الفجوة'), gtReq: T('Req. / day', 'المطلوب / يوم'), gtVel: T('Now / day', 'الحالي / يوم'), gtProj: T('Hajj Day', 'يوم الحج'), cpUnf: T('Unfinished QMS Issues', 'مشكلات الجودة غير المنجزة'),
myRem: T('MY REMINDERS', 'تذكيراتي'), announce: T('ANNOUNCEMENTS', 'الإعلانات'),
lgNusuk: T('Imtithal', 'الامتثال'), lgProj: T('Cahiziye', 'الجاهزية'), lgTarget: T('Required target', 'الهدف المطلوب'),
stToday: T('Today', 'اليوم'), stProj: T('AI projected · Hajj day', 'المتوقع · يوم الحج'), stGap: T('Gap to target', 'الفجوة عن الهدف'),
issues: T('Issues', 'المشكلات'), viewBoard: T('View board →', 'عرض اللوحة ←'), critical: T('Critical alerts', 'تنبيهات حرجة'), tilesAria: T('Issue status summary', 'ملخص حالات المشكلات'),
aiTitle: T('QMS AI Category', 'تصنيف الجودة بالذكاء'), aiCap: T('Auto-classified · active issues', 'تصنيف تلقائي · المشكلات النشطة'),
conTitle: T('Contractors', 'المقاولون'), cpSla: T('SLA', 'الاتفاقية'), cpCrew: T('Crew on site', 'الطاقم بالموقع'), cpTasks: T('Active tasks', 'المهام النشطة'), cpIssues: T('Open issues', 'المشكلات المفتوحة'), cpTasksH: T('Tasks', 'المهام'), cpQmsH: T('Unfinished QMS issues', 'مشكلات الجودة غير المنجزة'), viewAll: T('View all →', 'عرض الكل ←'), colSla: T('SLA', 'الاتفاقية'), colIssues: T('Issues', 'المشكلات'),
spTitle: T('Escalation Spotlight', 'تركيز التصعيد'), nextLbl: T('NEXT', 'التالي'), colRegion: T('REGION', 'المنطقة'), colCamp: T('CAMP', 'المخيم'), colTent: T('TENT', 'الخيمة'), colScope: T('AFFECTED SCOPE', 'النطاق المتأثر'), colContractor: T('RESPONSIBLE CONTRACTOR', 'المقاول المسؤول'), elapsed: T('ELAPSED', 'المنقضي'),
chainTitle: T('Live Escalation Chain & GPM Broadcast', 'سلسلة التصعيد والبث المباشر'), escalated: T('Escalated', 'مُصعَّدة'), bcLbl: T('Latest GPM Broadcast', 'آخر بث لمدير المشروع'), bcRead: T('Read', 'قراءة'),
feed: T('GPM BOARD', 'لوحة المدير'), tickAria: T('GPM reminders and announcements', 'تذكيرات وإعلانات مدير المشروع')
};
/* ---------- header telemetry ---------- */
const rem = Math.max(0, ctl.t0 - Date.now()), dd = Math.floor(rem / 86400000), hh = Math.floor((rem % 86400000) / 3600000), mm = Math.floor((rem % 3600000) / 60000);
const tel = [
{ lab: T('Hajj countdown', 'العد التنازلي للحج'), val: T(dd + 'd', D(dd) + ' ي'), d: 'M7 3v3M17 3v3M5 5h14a1 1 0 011 1v13a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1zM4 9.5h16M8 14h3', col: CY, sep: 'display:none' },
{ lab: mina ? T('Mina temperature', 'حرارة منى') : T('Arafat temperature', 'حرارة عرفات'), val: D(mina ? '41°C' : '43°C'), d: 'M14 14.8V5a2 2 0 10-4 0v9.8a4 4 0 104 0z', col: AM, sep: '' }
].map((x) => ({ lab: x.lab, val: x.val, d: x.d, col: x.col, sep: x.sep }));
/* ---------- KPIs ---------- */
const spk = (vals) => { const w = 130, h = 40, mn0 = Math.min.apply(null, vals), mx0 = Math.max.apply(null, vals), span = Math.max(mx0 - mn0, mx0 * 0.03), mn = (mn0 + mx0) / 2 - span / 2; const xy = vals.map((v, k) => [k * w / (vals.length - 1), 4 + (1 - (v - mn) / span) * (h - 8)]); const line = xy.map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '); return { pts: line, area: 'M' + line.replace(/ /g, ' L') + ' L' + w + ',' + h + ' L0,' + h + ' Z', dot: 'inset-inline-end:-2px;top:' + (xy[xy.length - 1][1] / h * 100).toFixed(1) + '%' }; };
const sq = mina ? [52, 53, 55, 54, 57, 58, 60, 59, 62, 64, 65, 66, 67, 68] : [58, 60, 59, 62, 64, 63, 66, 68, 67, 70, 71, 72, 73, 74];
const si2 = mina ? [76, 77, 78, 78, 79, 80, 81, 81, 82, 83, 83, 84, 84, 84] : [82, 83, 83, 84, 85, 85, 86, 87, 86, 88, 88, 89, 89, 89];
const sqi = mina ? [11, 10, 10, 9, 9, 8, 8, 8, 7, 8, 7, 7, 7, 7] : [18, 17, 16, 17, 15, 15, 14, 14, 13, 13, 12, 13, 12, 12];
const sps = mina ? [7.8, 7.8, 7.9, 7.9, 8.0, 8.0, 8.0, 8.1, 8.1, 8.1, 8.2, 8.2, 8.2, 8.2] : [8.0, 8.1, 8.1, 8.2, 8.2, 8.3, 8.3, 8.3, 8.4, 8.4, 8.4, 8.5, 8.5, 8.5];
const kdef = [
[T('Quality & Quantity', 'الجودة والكمية'), 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7.5a4.5 4.5 0 100 9 4.5 4.5 0 000-9zM12 11a1 1 0 100 2 1 1 0 000-2z', CY, D(mina ? '+1.4' : '+2.1') + ' ' + T('pts', 'نقطة'), EM, D(mina ? 68 : 74), D('%'), sq],
[T('Imtithal', 'امتثال'), 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zM8.5 12l2.5 2.5L16 9.5', EM, T('Target ', 'الهدف ') + D('90%'), '#A3B1C6', D(mina ? 84 : 89), D('%'), si2],
[T('Active QMS Issues', 'مشكلات الجودة النشطة'), 'M12 3l10 18H2L12 3zM12 10v5M12 18v.5', RS, D(crit) + ' ' + T('critical', 'حرجة'), RS, D(cnt[0] + cnt[1]), T('open', 'مفتوحة'), sqi],
[T('Pilgrim Satisfaction', 'رضا الحجاج'), 'M12 3a9 9 0 100 18 9 9 0 000-18zM8 14s1.5 2.5 4 2.5S16 14 16 14M9 9.5v.5M15 9.5v.5', IN, D(mina ? '+0.1' : '+0.2'), EM, D(mina ? '8.2' : '8.5'), ar ? '/ ١٠' : '/ 10', sps]
];
const kpis = kdef.map((k) => { const s = spk(k[7]); return { title: k[0], d: k[1], col: k[2], iconSty: 'color:' + k[2], side: k[3], sideSty: 'color:' + k[4] + ';background:' + rgba(k[4] === '#A3B1C6' ? '#94A3B8' : k[4], 0.1), v: k[5], u: k[6], spts: s.pts, sarea: s.area, sdot: s.dot + ';background:' + k[2] }; });
const slaV = mina ? 92.6 : 94.2, slaC = 2 * Math.PI * 22;
const k5 = { title: T('SLA Compliance', 'الالتزام باتفاقية الخدمة'), side: T('<15m MTTA', '<١٥ د زمن الاستجابة'), v: D(slaV.toFixed(1)), u: D('%'), ring: 'stroke-dasharray:' + (slaV / 100 * slaC).toFixed(1) + ' ' + slaC.toFixed(1) };
const tR = mina ? 1264 : 1840, tT = mina ? 1830 : 2150, tP = Math.round(tR / tT * 100);
const k6 = { title: T('Cahiziye', 'الجاهزية'), side: T('الجاهزية', 'Cahiziye'), v: D(tP), u: D('%'), bar: 'width:' + (tR / tT * 100).toFixed(1) + '%' };
const base = 'display:flex;align-items:center;justify-content:center;width:48px;height:44px;border-radius:12px;text-decoration:none;';
const items = [
[T('Overview', 'نظرة عامة'), 'Main.dc.html', 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
[T('Sector Breakdown', 'تفصيل القطاعات'), '02_Camp_Checklist_and_Tent_Grid.dc.html', 'M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5'],
[T('QMS Feed', 'مشكلات الجودة'), '04_QMS_Kanban_Issue_Board.dc.html', 'M12 3l10 18H2L12 3zM12 10v5M12 18v.5'],
[T('Analytics', 'التحليلات'), 'Main.dc.html', 'M4 20V10M10 20V4M16 20v-8M22 20H2'],
[T('Task Board', 'لوحة المهام'), '06_Tasks_Board.dc.html', 'M9 4h6a1 1 0 011 1v1H8V5a1 1 0 011-1zM6 6h12a1 1 0 011 1v13H5V7a1 1 0 011-1zM9 13l2 2 4-4'],
[T('Personnel', 'الكوادر'), '05_Pilgrim_Support_Omnichannel.dc.html', 'M16 19v-1.5a3.5 3.5 0 00-3.5-3.5h-5A3.5 3.5 0 004 17.5V19M10 11a3 3 0 100-6 3 3 0 000 6zM20 19v-1.5a3.5 3.5 0 00-2.5-3.3M15.5 5.2a3 3 0 010 5.6']
];
const nav = items.map((n, i) => ({ label: n[0], href: n[1], d: n[2], sty: base + (i === 0 ? 'color:#38BDF8' : 'color:#64748B') }));
const DS = [['01', 'Executive Command Overview', 'نظرة القيادة التنفيذية', 'Sector KPIs · QMS · Tasks', 'مؤشرات القطاع · الجودة · المهام', 'Main.dc.html'], ['02', '3D Camp & Critical Fault Telemetry', 'القياس ثلاثي الأبعاد للمخيمات والأعطال الحرجة', '3D camps · Contractor faults', 'مخيمات ثلاثية الأبعاد · أعطال المقاولين', '09_Dashboard2_Tents_Contractors.dc.html'], ['03', 'Camp Checklist & Tent Grid', 'قائمة فحص المخيم وشبكة الخيام', 'Checklist · Tent matrix', 'القوائم · مصفوفة الخيام', '02_Camp_Checklist_and_Tent_Grid.dc.html'], ['04', 'QMS Kanban Issue Board', 'لوحة كانبان لمشكلات الجودة', 'Quality issues pipeline', 'مسار مشكلات الجودة', '04_QMS_Kanban_Issue_Board.dc.html'], ['05', 'Pilgrim Support Omnichannel', 'دعم الحجاج متعدد القنوات', 'Support channels', 'قنوات الدعم', '05_Pilgrim_Support_Omnichannel.dc.html'], ['06', 'Tasks Board', 'لوحة المهام', 'Assignments · Status', 'التكليفات · الحالة', '06_Tasks_Board.dc.html']];
const dashItems = DS.map((d) => ({ id: d[5], n: D(d[0]), label: T(d[1], d[2]), sub: T(d[3], d[4]), href: d[0] === '01' ? '#' : d[5], cls: 'dsi' + (d[0] === '01' ? ' cur' : ''), cur: d[0] === '01' ? 'page' : 'false' }));
const navRest = nav.slice(1);
const dsT = { switcher: T('Dashboards', 'لوحات المعلومات'), title: T('DASHBOARDS', 'لوحات المعلومات') };
const lsty = (on) => 'transition:color .2s;color:' + (on ? '#F8FAFC' : '#64748B') + ';font-weight:' + (on ? 700 : 600);
const ctabSty = (on) => 'min-height:36px;min-width:36px;padding:0 ' + (on ? 12 : 8) + 'px;border-radius:999px;border:0;font-family:inherit;font-weight:600;font-size:14px;line-height:18px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;background:transparent;transition:color .35s cubic-bezier(.22,1,.36,1);color:' + (on ? '#38BDF8' : '#7C8BA1');
const ctxTabs = [
{ label: t.tabArafat, d: 'M3 20l6.5-11 4 6.5 2.5-3.5L21 20H3z', sel: !mina, on: () => ctl.setSector('Arafat') },
{ label: t.tabMina, d: 'M3 20L12 4l9 16H3zM12 4v16M9 20l3-6 3 6', sel: mina, on: () => ctl.setSector('Mina') }
].map((c) => ({ label: c.label, d: c.d, sty: ctabSty(c.sel), sel: c.sel ? 'true' : 'false', showLbl: c.sel, on: c.on, icoSty: 'flex:none;transition:filter .35s cubic-bezier(.22,1,.36,1)' + (c.sel ? ';filter:drop-shadow(0 0 6px rgba(56,189,248,.75))' : ''), lblSty: c.sel ? 'text-shadow:0 0 14px rgba(56,189,248,.55)' : '' }));
/* ---------- trajectory & gap to target ---------- */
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
const lines = SD.map((s, k) => ({ hist: pth(sv[k], 0, NPd - 1), proj: pth(sv[k], NPd - 1, Nn - 1), col: s[1], ex: Xf(Nn - 1).toFixed(1), ey: Yf(s[4]).toFixed(1), ty: lb[k].toFixed(1), ty0: Yf(s[3]).toFixed(1), lab: s[0] + ' ' + D(s[4] + '%') }));
const grid = [50, 60, 70, 80, 90, 100].map((v) => ({ y: Yf(v).toFixed(1), ty: (Yf(v) + 3.5).toFixed(1), l: D(v + '%') }));
const xl = [[0, T('−14d', '−١٤ ي')], [7, T('−7d', '−٧ ي')], [14, T('Today', 'اليوم')], [21, T('+7d', '+٧ ي')], [29, T('Hajj day', 'يوم الحج')]].map((a) => ({ x: Xf(a[0]).toFixed(1), l: a[1] }));
const gst = SD.map((s, k) => { const gap = Math.max(0, TG - s[3]), req = gap / NPd, vel = (s[4] - s[3]) / NPd, ok = vel >= req - 0.001, dl = (k * 0.7).toFixed(1) + 's'; return { name: s[0], col: s[1], cur: D(s[3] + '%'), curSty: 'color:#F8FAFC;font-weight:500;animation-delay:' + dl, gap: gap > 0 ? D(gap) + T(gap === 1 ? ' pt' : ' pts', ' نقطة') : '—', gapSty: 'font-weight:500;animation-delay:' + (k * 0.7 + 0.2).toFixed(1) + 's;color:' + (gap > 0 ? AM : EM), req: D(req.toFixed(1)), vel: D(vel.toFixed(1)), velSty: 'color:' + (ok ? EM : AM), proj: D(s[4] + '%'), projSty: 'font-weight:500;animation-delay:' + (k * 0.7 + 0.4).toFixed(1) + 's;color:' + (s[4] >= TG ? EM : CY) }; });
let hv = null;
if (st.chartI >= 0) { const i = Math.min(Nn - 1, st.chartI), x = Xf(i), bx = x > 280 ? x - 130 : x + 10; hv = { lsty: 'transform:translate(' + x.toFixed(1) + 'px,0)', bsty: 'transform:translate(' + bx.toFixed(1) + 'px,12px)', sub: i === 14 ? T('Today', 'اليوم') : i === 29 ? T('Hajj day', 'يوم الحج') : (i < 14 ? '−' + D(14 - i) + T('d', ' ي') : '+' + D(i - 14) + T('d', ' ي')), a: SD[0][0] + ' ' + D(Math.round(sv[0][i]) + '%'), b: SD[1][0] + ' ' + D(Math.round(sv[1][i]) + '%'), c: SD[2][0] + ' ' + D(Math.round(sv[2][i]) + '%') }; }
const move = (e) => { const r = e.currentTarget.getBoundingClientRect(); const vx = (e.clientX - r.left) * (495 / r.width); const i = Math.max(0, Math.min(Nn - 1, Math.round((vx - XA) / DXd))); if (i !== ctl.state().chartI) ctl.patch({ chartI: i }); };
return { title: T('Trajectory & gap to target', 'المسار والفجوة عن المستهدف'), lg: SD.map((s) => ({ name: s[0], col: s[1] })), grid: grid, todayX: Xf(14).toFixed(1), futW: (XB - Xf(14)).toFixed(1), projX: (Xf(14) + 8).toFixed(1), projL: T('Projection', 'التوقع'), tgtY: Yf(TG).toFixed(1), tgtTy: (Yf(TG) - 6).toFixed(1), tgtL: T('Target ', 'المستهدف ') + D(TG + '%'), lines: lines, xl: xl, gst: gst, hv: hv, move: move, leave: () => ctl.patch({ chartI: -1 }), h: { now: T('Now', 'الآن'), gap: T('Gap', 'الفجوة'), req: T('Req./day', 'المطلوب/يوم'), vel: T('Now/day', 'الحالي/يوم'), hajj: T('Hajj day', 'يوم الحج') } };
})();
/* ---------- regions ---------- */
const C1 = 376.99, C2 = 2 * Math.PI * 48;
const rgStep = st.rgx % 8, rgFocus = Math.floor(st.rgx / 2) % 4, rfEff = st.rhover ? st.rfocus : rgFocus;
const rdefs = mina ? [
{ n: ['Mina North', 'منى الشمالية'], pct: 77, camps: 13, dist: [8, 4, 1], tag: null },
{ n: ['Mina South', 'منى الجنوبية'], pct: 69, camps: 12, dist: [6, 4, 2], tag: ['Lowest', 'الأدنى'] },
{ n: ['Al-Khaif', 'الخيف'], pct: 86, camps: 7, dist: [6, 1, 0], tag: ['Highest', 'الأعلى'] },
{ n: ['Jamarat Corridor', 'ممر الجمرات'], pct: 74, camps: 11, dist: [7, 3, 1], tag: null }
] : [
{ n: ['Turkey', 'تركيا'], pct: 78, camps: 14, dist: [9, 4, 1], tag: null },
{ n: ['Iraq', 'العراق'], pct: 69, camps: 9, dist: [4, 3, 2], tag: null },
{ n: ['Egypt', 'مصر'], pct: 83, camps: 11, dist: [6, 2, 0], tag: null },
{ n: ['Southeast Asia', 'جنوب شرق آسيا'], pct: 52, camps: 6, dist: [2, 2, 2], tag: ['Lowest', 'الأدنى'] }
];
const rcol = (p) => (p >= 80 ? EM : p >= 70 ? CY : p >= 60 ? AM : RS);
const regions = rdefs.map((r, li) => {
const col = rcol(r.pct), tot = r.dist[0] + r.dist[1] + r.dist[2], isOn = li === rfEff; let cum = 0;
const dcols = [EM, AM, RS];
const segs = r.dist.map((n, i) => { const f = n / tot, len = Math.max(0, f * C2 - (n ? 4 : 0)); const o = { col: dcols[i], da: len.toFixed(2) + ' ' + C2.toFixed(2), off: (-cum * C2).toFixed(2) }; cum += f; return o; }).filter((s, i) => r.dist[i] > 0);
const tagCol = r.tag ? (r.tag[0] === 'Highest' ? EM : RS) : EM;
return { name: T(r.n[0], r.n[1]), pct: D(r.pct + '%'), col: col, off: (C1 * (1 - r.pct / 100)).toFixed(2), nodeSty: 'transform-origin:70px 70px;transform:rotate(' + (360 * r.pct / 100).toFixed(1) + 'deg);transition:transform .45s cubic-bezier(.16,1,.3,1)', segs: segs,
camps: ar ? D(r.camps) + ' ' + (r.camps > 10 ? 'مخيمًا' : 'مخيمات') : r.camps + ' camps', tag: r.tag ? T(r.tag[0], r.tag[1]) : '', tagSty: 'color:' + tagCol + ';font-weight:600', aria: T(r.n[0], r.n[1]) + ' ' + D(r.pct + '%'), cls: isOn ? 'rg on' : 'rg', fTR: !mina && li === 0, fIQ: !mina && li === 1, fEG: !mina && li === 2, fID: !mina && li === 3, fMN: mina,
enter: () => ctl.patch({ rfocus: li, rhover: true }), leave: () => ctl.patch({ rhover: false, rhold: Date.now() + 1800 }), tap: () => ctl.patch({ rfocus: li, rhold: Date.now() + 6000 }) };
});
const RT = mina ? [[86, 78, 88], [72, 60, 70], [92, 85, 94], [80, 72, 82]] : [[88, 76, 91], [80, 70, 84], [90, 81, 93], [66, 52, 58]];
const accOf = (p) => (p >= 80 ? ['#34D399', '#6EE7B7', 'rgba(52,211,153,', 'rgba(110,231,183,.5)'] : p >= 70 ? ['#38BDF8', '#7DD3FC', 'rgba(56,189,248,', 'rgba(125,211,252,.5)'] : p >= 60 ? ['#F59E0B', '#F5B857', 'rgba(245,158,11,', 'rgba(245,184,87,.5)'] : ['#E45A5F', '#F08A8F', 'rgba(251,113,133,', 'rgba(240,138,143,.5)']);
const TENTS = mina ? [390, 350, 260, 340] : [420, 310, 380, 205];
const FLC = mina ? ['sa', 'sa', 'sa', 'sa'] : ['tr', 'iq', 'eg', 'id'];
const rgd = rdefs[rgFocus], rga = accOf(rgd.pct), rgt = RT[rgFocus];
const rgc = { flagSty: mina ? 'background-image:url(' + FLU.sa + ')' : 'background-image:url(' + FLU[FLC[rgFocus]] + ')', tents: D(TENTS[rgFocus]), tentsL: T('Tents', 'الخيام'), rdy: D(rgd.dist[0]) + ' / ' + D(rgd.camps), rdyL: T('Ready camps', 'مخيمات جاهزة'), crit: D(rgd.dist[2]), critL: T('Open critical', 'حرجة مفتوحة'), critSty: 'color:' + (rgd.dist[2] ? RS : EM), fTR: !mina && rgFocus === 0, fIQ: !mina && rgFocus === 1, fEG: !mina && rgFocus === 2, fID: !mina && rgFocus === 3, fMN: mina, name: T(rgd.n[0], rgd.n[1]), pct: D(rgd.pct + '%'), col: rga[0], off: (C1 * (1 - rgd.pct / 100)).toFixed(2), accSty: 'color:' + rga[1], bkSty: '--bk:' + rga[3], nodeSty: 'transform-origin:70px 70px;transform:rotate(' + (360 * rgd.pct / 100).toFixed(1) + 'deg)',
tracks: [[T('Cahiziye', 'الجاهزية'), rgt[0], '#38BDF8', 'rgba(56,189,248,.55)'], [T('Quality & Quantity', 'الجودة والكمية'), rgt[1], '#E2E8F0', 'rgba(226,232,240,.4)'], [T('Imtithal', 'امتثال'), rgt[2], '#34D399', 'rgba(52,211,153,.55)']].map((x) => ({ name: x[0], pct: D(x[1] + '%'), vSty: 'color:' + x[2], bar: 'width:' + x[1] + '%;--c:' + x[2] + ';--cg:' + x[3] })) };
const rgSty = 'background:linear-gradient(135deg,' + rga[2] + '.15),rgba(13,19,34,.97) 58%),#0D1322';
const rgPager = rdefs.map((r, k) => ({ label: T(r.n[0], r.n[1]), cur: k === rgFocus ? 'true' : 'false', on: (e) => { if (e && e.stopPropagation) e.stopPropagation(); ctl.nRg = Date.now() + 8000; ctl.patch({ rgx: 2 * k + 1, rgTick: ctl.state().rgTick + 1 }); }, sty: 'height:6px;width:' + (k === rgFocus ? 22 : 6) + 'px;border-radius:99px;border:0;padding:0;cursor:pointer;transition:width .45s cubic-bezier(.22,1,.36,1),background-color .45s cubic-bezier(.22,1,.36,1);background:' + (k === rgFocus ? rga[0] : 'rgba(255,255,255,.24)') }));
/* ---------- camp map ---------- */
const PA = [
{ camp: ['Camp 1', 'المخيم ١'], sector: ['Turkey', 'تركيا'], pct: 92, col: CY, pts: '96,972 82,992 81,1010 85,1014 89,1042 97,1049 95,1058 105,1108 107,1143 119,1158 134,1160 198,1153 207,1146 222,1123 224,1128 219,1133 219,1149 261,1146 263,1107 241,1104 236,1099 271,1044 270,1033 215,1040 182,1039 236,1030 235,1013 226,986 219,984 195,962 184,970 156,952 152,953 130,987 102,971' },
{ camp: ['Camp 3', 'المخيم ٣'], sector: ['Turkey', 'تركيا'], pct: 78, col: CY, pts: '467,1132 444,1130 422,1136 381,1136 356,1142 358,1167 326,1168 320,1172 323,1208 302,1213 303,1249 273,1282 273,1286 348,1350 357,1349 369,1332 399,1322 399,1271 462,1221 469,1143' },
{ camp: ['Camp 7', 'المخيم ٧'], sector: ['Iraq', 'العراق'], pct: 85, col: EM, pts: '920,940 908,949 907,954 952,1069 956,1119 949,1182 936,1214 920,1222 912,1331 918,1331 982,1263 984,1268 917,1341 916,1351 933,1365 949,1357 1051,1346 1052,1338 1063,1331 1063,1323 1021,1238 1015,1234 1007,1241 1005,1239 1015,1229 1015,1219 1001,1182 971,1006 950,968 927,941' },
{ camp: ['Camp 2', 'المخيم ٢'], sector: ['Egypt', 'مصر'], pct: 64, col: AM, pts: '994,1450 959,1453 935,1450 926,1456 904,1457 896,1494 880,1531 872,1566 848,1592 840,1617 865,1620 873,1615 887,1615 893,1618 897,1602 915,1599 920,1606 928,1607 934,1596 947,1599 952,1610 983,1606 988,1602 986,1578 963,1576 959,1572 959,1560 1003,1545' },
{ camp: ['Camp 5', 'المخيم ٥'], sector: ['Iraq', 'العراق'], pct: 41, col: RS, pts: '984,1035 984,1053 1008,1179 1031,1239 1096,1369 1104,1373 1126,1364 1133,1372 1142,1373 1162,1367 1160,1310 1164,1306 1184,1326 1195,1327 1212,1307 1231,1306 1261,1278 1263,1270 1151,1169 1137,1160 1129,1160 1000,1033' }
];
const PM = [
{ camp: ['Camp 4', 'المخيم ٤'], sector: ['Mina North', 'منى الشمالية'], pct: 87, col: EM, pts: '165,192 178,150 190,112 232,98 276,108 306,124 312,152 286,186 250,216 214,236 176,206' },
{ camp: ['Camp 12', 'المخيم ١٢'], sector: ['Mina South', 'منى الجنوبية'], pct: 58, col: AM, pts: '1068,302 1086,262 1096,244 1142,238 1196,262 1238,292 1266,336 1258,382 1196,388 1148,364 1104,338' },
{ camp: ['Camp 9', 'المخيم ٩'], sector: ['Al-Khaif', 'الخيف'], pct: 73, col: CY, pts: '482,612 512,582 540,558 596,568 636,624 672,676 722,722 728,752 690,802 648,846 598,818 556,758 520,690' },
{ camp: ['Camp 15', 'المخيم ١٥'], sector: ['Wadi Muhassir', 'وادي محسر'], pct: 46, col: RS, pts: '56,1486 112,1432 168,1408 214,1416 266,1470 304,1524 268,1590 208,1642 140,1618 84,1556' },
{ camp: ['Camp 21', 'المخيم ٢١'], sector: ['Jamarat Corridor', 'ممر الجمرات'], pct: 82, col: EM, pts: '560,148 590,122 640,112 672,134 668,210 648,262 612,238 580,204' }
];
const P = mina ? PM : PA;
P.forEach((p) => { const nums = p.pts.split(' ').map((s) => s.split(',').map(Number)); const xs = nums.map((n) => n[0]), ys = nums.map((n) => n[1]); p.x0 = Math.min.apply(null, xs); p.x1 = Math.max.apply(null, xs); p.y0 = Math.min.apply(null, ys); p.y1 = Math.max.apply(null, ys); });
const si = st.slide % P.length, cp = P[si];
const cx = (cp.x0 + cp.x1) / 2, cy = (cp.y0 + cp.y1) / 2;
const sc = Math.max(0.7, Math.min(1.9, 235 / (cp.y1 - cp.y0), 400 / (cp.x1 - cp.x0)));
const RW = Math.round(Math.max(130, Math.min(480, (cp.x1 - cp.x0) * sc + 30))), RH = Math.round(Math.max(130, Math.min(270, (cp.y1 - cp.y0) * sc + 30)));
const bgSty = 'position:absolute;left:0;top:0;width:1290px;height:1902px;transform-origin:0 0;transform:translate(' + (-cx * sc).toFixed(1) + 'px,' + (-cy * sc + 8).toFixed(1) + 'px) scale(' + sc.toFixed(3) + ')';
const polys = P.map((p, i) => {
const on = i === si;
return { pts: p.pts, sty: 'fill:' + p.col + ';fill-opacity:' + (on ? 0.2 : 0.04) + ';stroke:' + p.col + ';stroke-opacity:' + (on ? 1 : 0.35) + ';stroke-width:' + (on ? 2 : 1.2) + 'px;vector-effect:non-scaling-stroke;stroke-linejoin:round;transition:fill-opacity .8s,stroke-opacity .8s,stroke-width .8s;' + (on ? 'filter:drop-shadow(0 0 3px ' + rgba(p.col, 0.6) + ');' : '') };
});
const dots = P.map((p, i) => ({ label: T(p.camp[0], p.camp[1]) + ' · ' + T(p.sector[0], p.sector[1]), cur: i === si ? 'true' : 'false', on: () => ctl.patch({ slide: i }), sty: 'height:8px;width:' + (i === si ? 24 : 8) + 'px;border-radius:99px;border:0;padding:0;cursor:pointer;transition:width .4s,background .4s;background:' + (i === si ? cp.col : 'rgba(255,255,255,.28)') }));
const cur = { camp: T(cp.camp[0], cp.camp[1]), sector: T(cp.sector[0], cp.sector[1]), pct: D(cp.pct + '%') };
const pillSty = 'position:absolute;top:14px;inset-inline-start:14px;z-index:5;display:flex;align-items:center;gap:10px;padding:8px 16px;border-radius:999px;background:rgba(2,6,23,.35);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);box-shadow:0 0 0 1px rgba(255,255,255,.08)';
const MM = mina ? [[108, 1, 64], [120, 4, 87], [96, 2, 70], [90, 6, 92], [102, 1, 61]] : [[124, 2, 78], [98, 1, 66], [106, 1, 72], [112, 3, 91], [84, 6, 88]];
const hsh = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const inPoly = (x, y, q) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { if (((q[i][1] > y) !== (q[j][1] > y)) && (x < (q[j][0] - q[i][0]) * (y - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0])) c = !c; } return c; };
ctl.dc = ctl.dc || {};
const tentsOf = (pi) => {
const key = tab + pi; if (ctl.dc[key]) return ctl.dc[key];
const p = P[pi], q = p.pts.split(' ').map((s) => s.split(',').map(Number)), n0 = MM[pi][0], ni = MM[pi][1];
const area = Math.abs(q.reduce((a, r, i, arr) => { const s = arr[(i + 1) % arr.length]; return a + r[0] * s[1] - s[0] * r[1]; }, 0)) / 2;
let s = Math.sqrt(area / n0), inside = [];
for (let it = 0; it < 40; it++) { inside = []; for (let y = p.y0 + s / 2; y < p.y1; y += s) for (let x = p.x0 + s / 2; x < p.x1; x += s) { const jx = x + (hsh(x, y) - 0.5) * s * 0.45, jy = y + (hsh(y, x) - 0.5) * s * 0.45; if (inPoly(jx, jy, q)) inside.push([jx, jy]); } if (inside.length >= n0) break; s *= 0.97; }
const pick = [], stp = Math.max(1, inside.length / n0); for (let k = 0; k < n0 && Math.floor(k * stp) < inside.length; k++) pick.push(inside[Math.floor(k * stp)]);
const order = pick.map((_, i) => [hsh(i * 3.1, pi * 7.7 + (mina ? 3 : 0)), i]).sort((a, b) => a[0] - b[0]);
const nAmb = Math.round(pick.length * (100 - p.pct) / 100 * 0.55), stt = new Array(pick.length).fill(0);
order.forEach((o, r) => { stt[o[1]] = r < ni ? 2 : r < ni + nAmb ? 1 : 0; });
return (ctl.dc[key] = { pts: pick, st: stt });
};
const SCOL = [EM, AM, RS];
const mc = MM[si], tCur = tentsOf(si);
const callout = [{ lab: t.cTents, v: D(tCur.pts.length), col: '#F1F5F9', dot: 'background:' + EM }, { lab: t.cIssues, v: D(mc[1]), col: RS, dot: 'background:' + RS }, { lab: t.cHvac, v: D(mc[2] + '%'), col: mc[2] >= 90 ? AM : '#F1F5F9', dot: 'background:' + (mc[2] >= 90 ? AM : CY) }].map((c) => ({ lab: c.lab, v: c.v, sty: 'color:' + c.col, dot: c.dot }));
const geo = mina ? { lat: (21.4133 + (700 - cy) * 0.00005).toFixed(4) + '° N', lon: (39.8900 + (cx - 600) * 0.00006).toFixed(4) + '° E' } : { lat: (21.3500 + (1000 - cy) * 0.00005).toFixed(4) + '° N', lon: (39.9700 + (cx - 600) * 0.00006).toFixed(4) + '° E' };
const geoLat = D(geo.lat), geoLon = D(geo.lon);
/* ---------- issues ---------- */
const tsty = (on) => 'min-height:32px;padding:0 14px;border-radius:999px;border:0;font-weight:600;font-size:13px;line-height:16px;font-family:inherit;cursor:pointer;transition:background .2s;' + (on ? 'color:#F8FAFC;background:rgba(6,182,212,0.14)' : 'color:#94A3B8;background:transparent');
const issueTabs = [['Arafat', 'عرفات'], ['Mina', 'منى']].map((n) => ({ label: T(n[0], n[1]), sel: tab === n[0] ? 'true' : 'false', sty: tsty(tab === n[0]), on: () => ctl.setSector(n[0]) }));
const circ = 'M3 12a9 9 0 1018 0 9 9 0 10-18 0z';
const idef = [
[T('Open', 'مفتوحة'), CY, circ + 'M10 12a2 2 0 104 0 2 2 0 10-4 0z'],
[T('In Progress', 'قيد التنفيذ'), AM, circ + 'M12 7v5l3 2'],
[T('Blocked', 'متعثرة'), RS, circ + 'M5.6 5.6l12.8 12.8'],
[T('Completed', 'مكتملة'), EM, circ + 'M8 12.5l2.7 2.7L16 9.5']
];
const tiles = idef.map((d, i) => ({ label: d[0], col: d[1], d: d[2], n: D(cnt[i]), sty: 'display:flex;flex-direction:column;gap:2px;padding:6px 0;cursor:pointer' }));
const SEV = {}; SEV[RS] = ['M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zM12 8v5M12 16v.5', 'Critical', 'حرجة']; SEV[AM] = ['M12 3l10 18H2L12 3zM12 10v5M12 18v.5', 'High', 'عالية']; SEV[CY] = [circ + 'M8 12h8', 'Medium', 'متوسطة'];
const IT = tab === 'Arafat'
? [['QMS-0412', ['Exposed electrical wiring', 'أسلاك كهربائية مكشوفة'], ['Iraq › Camp 7 › Tent 212', 'العراق ‹ المخيم ٧ ‹ Tent 212'], '2h', RS], ['QMS-0398', ['Blocked emergency exit path', 'مسار مخرج الطوارئ مسدود'], ['Iraq › Camp 5 › Tent 118', 'العراق ‹ المخيم ٥ ‹ Tent 118'], '5h', RS], ['QMS-0391', ['Water leakage at Fonten joint', 'تسرب مياه عند الوصلة'], ['Egypt › Camp 2 › Tent 064', 'مصر ‹ المخيم ٢ ‹ Tent 064'], '9h', AM]]
: [['QMS-0420', ['Gas smell near kitchen', 'رائحة غاز قرب المطبخ'], ['Mina › Camp 12 › Tent 340', 'منى ‹ المخيم ١٢ ‹ Tent 340'], '1h', RS], ['QMS-0417', ['Overflowing waste point', 'نقطة نفايات ممتلئة'], ['Mina › Camp 9 › Tent 221', 'منى ‹ المخيم ٩ ‹ Tent 221'], '4h', AM], ['QMS-0409', ['Broken walkway lighting', 'إنارة ممر معطلة'], ['Mina › Camp 4 › Tent 076', 'منى ‹ المخيم ٤ ‹ Tent 076'], '1d', CY]];
const issueItems = IT.map((x) => ({ id: x[0], title: T(x[1][0], x[1][1]), loc: T(x[2][0], x[2][1]), age: ar ? D(x[3]).replace('h', ' س').replace('d', ' ي') : x[3], col: x[4], d: SEV[x[4]][0], sl: T(SEV[x[4]][1], SEV[x[4]][2]) }));
const totalIssues = cnt.reduce((a, b) => a + b, 0);
/* ---------- issues: one-by-one HUD card (same system as Escalation Spotlight) ---------- */
const LV = { c: ['#E45A5F', '#F08A8F', 'rgba(251,113,133,', 'rgba(240,138,143,.5)', T('CRITICAL', 'حرج')], h: ['#F59E0B', '#F5B857', 'rgba(245,158,11,', 'rgba(245,184,87,.5)', T('HIGH', 'عالية')], m: ['#38BDF8', '#7DD3FC', 'rgba(56,189,248,', 'rgba(125,211,252,.5)', T('MEDIUM', 'متوسطة')] };
const ISA = [
{ lv: 'c', st: T('Open', 'مفتوحة'), rg: T('Iraq', 'العراق'), camp: 7, tent: '212', el: 120, tot: 240, sc: [T('Electrical', 'الكهرباء'), 'M13 2L4 14h7l-1 8 9-12h-7l1-8z'], ct: [T('Abu Sarhad', 'أبو سرحد'), T('AS', 'أس')] },
{ lv: 'c', st: T('Blocked', 'متعثرة'), rg: T('Iraq', 'العراق'), camp: 5, tent: '118', el: 300, tot: 360, sc: [T('Egress / Safety', 'المخارج / السلامة'), 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9'], ct: [T('Najm Safety Systems', 'نجم لأنظمة السلامة'), T('NS', 'نج')] },
{ lv: 'h', st: T('In Progress', 'قيد التنفيذ'), rg: T('Egypt', 'مصر'), camp: 2, tent: '064', el: 540, tot: 720, sc: [T('Water / Fonten', 'المياه / فونتن'), 'M12 3c3.5 4.5 6 7.5 6 11a6 6 0 11-12 0c0-3.5 2.5-6.5 6-11z'], ct: [T('Al Mawrid Water', 'المورد للمياه'), T('MW', 'مو')] }
];
const ISM = [
{ lv: 'c', st: T('Open', 'مفتوحة'), rg: T('Mina', 'منى'), camp: 12, tent: '340', el: 60, tot: 240, sc: [T('Egress / Safety', 'المخارج / السلامة'), 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9'], ct: [T('Najm Safety Systems', 'نجم لأنظمة السلامة'), T('NS', 'نج')] },
{ lv: 'h', st: T('In Progress', 'قيد التنفيذ'), rg: T('Mina', 'منى'), camp: 9, tent: '221', el: 240, tot: 480, sc: [T('Water / Fonten', 'المياه / فونتن'), 'M12 3c3.5 4.5 6 7.5 6 11a6 6 0 11-12 0c0-3.5 2.5-6.5 6-11z'], ct: [T('Al Mawrid Water', 'المورد للمياه'), T('MW', 'مو')] },
{ lv: 'm', st: T('Open', 'مفتوحة'), rg: T('Mina', 'منى'), camp: 4, tent: '076', el: 1440, tot: 2880, sc: [T('Electrical', 'الكهرباء'), 'M13 2L4 14h7l-1 8 9-12h-7l1-8z'], ct: [T('Abu Sarhad', 'أبو سرحد'), T('AS', 'أس')] }
];
const ISX = tab === 'Arafat' ? ISA : ISM;
const isStep = ((st.isx % (ISX.length + 1)) + (ISX.length + 1)) % (ISX.length + 1), isi = Math.min(isStep, ISX.length - 1), isr = ISX[isi], isd = issueItems[isi], isl = LV[isr.lv];
const fmI = (m) => { const h = Math.floor(m / 60), mm = m % 60; return ar ? D(h) + ' س ' + D(String(mm).padStart(2, '0')) + ' د' : h + 'h ' + String(mm).padStart(2, '0') + 'm'; };
const isc = {
sev: isl[4], sevD: isr.lv === 'c' ? 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zM12 8v5M12 16v.5' : isr.lv === 'h' ? 'M12 3l10 18H2L12 3zM12 10v5M12 18v.5' : 'M12 3a9 9 0 100 18 9 9 0 000-18zM8 12h8',
scope: isr.sc[0], scopeD: isr.sc[1], contractor: isr.ct[0], cini: isr.ct[1], scopeBg: 'background:' + isl[2] + '.1);box-shadow:inset 0 0 0 1px ' + isl[2] + '.35)', id: isd.id, title: isd.title, status: isr.st, rg: isr.rg, camp: T('Camp ', 'مخيم ') + D(isr.camp), tent: T('Tent ', 'خيمة ') + D(isr.tent),
elapsed: fmI(isr.el), sla: T('SLA ', 'المهلة ') + fmI(isr.tot) + ' · ' + fmI(isr.tot - isr.el) + T(' left', ' متبقية'),
barSty: 'width:' + Math.round(100 * isr.el / isr.tot) + '%;background:' + isl[2] + '.8)',
accSty: 'color:' + isl[1], slaSty: 'font-size:13px;font-weight:500;color:' + isl[1], tentSty: 'font-size:14px;font-weight:500;color:' + isl[1],
pillSty: 'background:' + isl[2] + '.12);box-shadow:inset 0 0 0 1px ' + isl[2] + '.32);color:' + isl[1], dotSty: 'width:6px;height:6px;background:' + isl[0] + ';animation:flp 2.2s ease-in-out infinite',
bkSty: '--bk:' + isl[3]
};
const isSty = 'background:linear-gradient(135deg,' + isl[2] + '.15),rgba(13,19,34,.97) 58%),#0D1322;flex:1;min-height:0';
const isPager = ISX.map((x, k) => ({ label: issueItems[k].id, cur: k === isi ? 'true' : 'false', on: (e) => { if (e && e.stopPropagation) e.stopPropagation(); ctl.nIs = Date.now() + 9000; ctl.patch({ isx: k, isTick: ctl.state().isTick + 1 }); }, sty: 'height:6px;width:' + (k === isi ? 22 : 6) + 'px;border-radius:99px;border:0;padding:0;cursor:pointer;transition:width .45s cubic-bezier(.22,1,.36,1),background-color .45s cubic-bezier(.22,1,.36,1);background:' + (k === isi ? isl[0] : 'rgba(255,255,255,.24)') }));
const isCount = D(isi + 1) + ' / ' + D(ISX.length);

const catDef = mina ? [[T('HVAC', 'التكييف'), 2], [T('Electrical', 'الكهرباء'), 2], [T('Safety / Egress', 'السلامة / المخارج'), 2], [T('Plumbing', 'السباكة'), 1]] : [[T('HVAC', 'التكييف'), 5], [T('Electrical', 'الكهرباء'), 4], [T('Safety / Egress', 'السلامة / المخارج'), 2], [T('Plumbing', 'السباكة'), 1]];
const catMax = Math.max.apply(null, catDef.map((c) => c[1]));
const cats = catDef.map((c, i) => { const col = i === 0 ? AM : CY; return { name: c[0], n: D(c[1]), nSty: 'color:' + col, bar: 'width:' + (c[1] / catMax * 100).toFixed(0) + '%;background:' + col + ';opacity:' + (i === 0 ? 1 : 0.8 - i * 0.1) }; });
/* ---------- contractors: full-card profile cycling ---------- */
const CPD = [
{ n: T('Abu Sarhad', 'أبو سرحد'), ini: T('AS', 'أس'), spec: T('Electrical · Structure', 'كهرباء · هياكل'), sum: T('Electrical distribution and tent structure works across Turkey and Egypt camps.', 'أعمال التوزيع الكهربائي وهياكل الخيام في مخيمات تركيا ومصر.'), sla: 91, crew: 42, tk: 12, iss: 5,
 tasks: [[T('Rewire distribution board', 'إعادة تمديد لوحة التوزيع'), 1, 109, 25], [T('Tent frame inspection', 'فحص هياكل الخيام'), 3, 121, 60], [T('Lighting circuit upgrade', 'ترقية دائرة الإنارة'), 8, 233, 45]],
 qs: [['QMS-0412', T('Exposed electrical wiring', 'أسلاك كهربائية مكشوفة'), 7, 212, 'c', 2], ['QMS-0388', T('Loose structural anchor', 'مرساة هيكلية مرتخية'), 3, 121, 'h', 6], ['QMS-0402', T('Overloaded circuit', 'دائرة محمّلة زائدًا'), 1, 104, 'h', 9]] },
{ n: T('Al Baddad', 'البداد'), ini: T('AB', 'بد'), spec: T('HVAC · Cooling', 'تكييف · تبريد'), sum: T('Cooling plant, compressors and tent air-handling across all Arafat zones.', 'محطات التبريد والضواغط ومعالجة الهواء لخيام جميع مناطق عرفات.'), sla: 86, crew: 31, tk: 9, iss: 4,
 tasks: [[T('Replace compressor', 'استبدال الضاغط'), 1, 104, 62], [T('Cooling load rebalancing', 'إعادة توازن حمل التبريد'), 2, 71, 40], [T('Filter service round', 'جولة صيانة المرشحات'), 5, 160, 80]],
 qs: [['QMS-0377', T('Compressor failure', 'عطل الضاغط'), 1, 104, 'h', 4], ['QMS-0393', T('Low airflow in Zone B', 'ضعف تدفق الهواء في المنطقة ب'), 2, 71, 'm', 12], ['QMS-0399', T('Thermostat offline', 'منظم الحرارة متوقف'), 4, 88, 'm', 20]] },
{ n: T('Al Mawrid Water', 'المورد للمياه'), ini: T('MW', 'مو'), spec: T('Plumbing · Water', 'سباكة · مياه'), sum: T('Water supply, tanks and drainage including Fonten joints and wash points.', 'إمداد المياه والخزانات والصرف بما فيها وصلات فونتن ونقاط الغسيل.'), sla: 96, crew: 24, tk: 7, iss: 2,
 tasks: [[T('Supply joint repair', 'إصلاح وصلة الإمداد'), 2, 64, 70], [T('Tank level sensors', 'حساسات مستوى الخزانات'), 4, 87, 90], [T('Flush line check', 'فحص خط التنظيف'), 6, 190, 55]],
 qs: [['QMS-0391', T('Water leakage at Fonten joint', 'تسرب مياه عند الوصلة'), 2, 64, 'h', 9], ['QMS-0405', T('Slow drain at wash point', 'بطء الصرف عند نقطة الغسيل'), 4, 87, 'm', 18]] },
{ n: T('Najm Safety Systems', 'نجم لأنظمة السلامة'), ini: T('NS', 'نج'), spec: T('Fire · Egress', 'حريق · مخارج'), sum: T('Fire detection, extinguishers and emergency egress for all camps.', 'كشف الحريق والطفايات ومخارج الطوارئ لجميع المخيمات.'), sla: 98, crew: 18, tk: 5, iss: 1,
 tasks: [[T('Clear emergency exit path', 'إخلاء مسار مخرج الطوارئ'), 5, 118, 85], [T('Extinguisher audit', 'تدقيق الطفايات'), 1, 60, 65], [T('Smoke detector test', 'اختبار كاشفات الدخان'), 3, 140, 90]],
 qs: [['QMS-0398', T('Blocked emergency exit path', 'مسار مخرج الطوارئ مسدود'), 5, 118, 'c', 5]] }
];
const cpi = ((st.cpx % CPD.length) + CPD.length) % CPD.length, cpd = CPD[cpi];
const cpAcc = cpd.iss >= 5 ? ['#E45A5F', '#F08A8F', 'rgba(251,113,133,', 'rgba(240,138,143,.5)'] : cpd.iss >= 3 ? ['#F59E0B', '#F5B857', 'rgba(245,158,11,', 'rgba(245,184,87,.5)'] : ['#34D399', '#6EE7B7', 'rgba(52,211,153,', 'rgba(110,231,183,.5)'];
const SVD = { c: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zM12 8v5M12 16v.5', h: 'M12 3l10 18H2L12 3zM12 10v5M12 18v.5', m: 'M12 3a9 9 0 100 18 9 9 0 000-18zM8 12h8' };
const SVC = { c: ['#F08A8F'], h: ['#F5B857'], m: ['#7DD3FC'] };
const cpc = {
ini: cpd.ini, name: cpd.n, spec: cpd.spec, sum: cpd.sum,
avSty: 'width:48px;height:48px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:700;color:' + cpAcc[1] + ';background:' + cpAcc[2] + '.12);box-shadow:inset 0 0 0 1px ' + cpAcc[2] + '.4),0 0 20px ' + cpAcc[2] + '.28)',
accSty: 'color:' + cpAcc[1], bkSty: '--bk:' + cpAcc[3],
unf: D(cpd.iss), unfSty: 'color:' + cpAcc[1] + ';text-shadow:0 0 26px ' + cpAcc[2] + '.45)', odSty: 'background:' + cpAcc[2] + '.12);box-shadow:inset 0 0 0 1px ' + cpAcc[2] + '.32);color:' + cpAcc[1],
stats: [[t.cpSla, D(cpd.sla + '%'), 'color:' + cpAcc[1]], [t.cpCrew, D(cpd.crew), ''], [t.cpTasks, D(cpd.tk), '']].map((s) => ({ lab: s[0], v: s[1], sty: s[2] })),
tasks: cpd.tasks.map((q) => ({ title: q[0], loc: T('Camp ', 'مخيم ') + D(q[1]) + ' · ' + T('Tent ', 'خيمة ') + D(String(q[2]).padStart(3, '0')), pct: D(q[3] + '%'), bar: 'width:' + q[3] + '%;background:' + cpAcc[2] + '.85)' })),
issues: cpd.qs.map((q) => ({ id: q[0], title: q[1], loc: T('Camp ', 'مخيم ') + D(q[2]) + ' · ' + T('Tent ', 'خيمة ') + D(String(q[3]).padStart(3, '0')), d: SVD[q[4]], col: SVC[q[4]][0], age: ar ? D(q[5]) + ' س' : q[5] + 'h' }))
};
const cpSty = 'background:linear-gradient(135deg,' + cpAcc[2] + '.15),rgba(13,19,34,.97) 58%),#0D1322;flex:1;min-height:0';
const cpPager = CPD.map((x, k) => ({ label: x.n, cur: k === cpi ? 'true' : 'false', on: (e) => { if (e && e.stopPropagation) e.stopPropagation(); ctl.nCp = Date.now() + 9000; ctl.patch({ cpx: k, cpTick: ctl.state().cpTick + 1 }); }, sty: 'height:6px;width:' + (k === cpi ? 22 : 6) + 'px;border-radius:99px;border:0;padding:0;cursor:pointer;transition:width .45s cubic-bezier(.22,1,.36,1),background-color .45s cubic-bezier(.22,1,.36,1);background:' + (k === cpi ? cpAcc[0] : 'rgba(255,255,255,.24)') }));
const cpCount = D(cpi + 1) + ' / ' + D(CPD.length);
const ICO = { el: 'M13 2L4 14h7l-1 8 9-12h-7l1-8z', hv: 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 6l2.5-1.5M9.5 19.5L12 18l2.5 1.5', pl: 'M12 3c3.5 4.5 6 7.5 6 11a6 6 0 11-12 0c0-3.5 2.5-6.5 6-11z', sf: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9' };
const RG = { tr: T('Turkey', 'تركيا'), iq: T('Iraq', 'العراق'), eg: T('Egypt', 'مصر'), sa: T('Southeast Asia', 'جنوب شرق آسيا') };
const SC = { el: T('Electrical', 'الكهرباء'), hv: T('HVAC / Compressor', 'التكييف / الضاغط'), pl: T('Water / Plumbing', 'المياه / السباكة'), sf: T('Egress / Safety', 'المخارج / السلامة') };
const SPA = [
{ lvl: 'c', tent: 109, camp: 1, rg: 'tr', desc: T('Short circuit at distribution board', 'ماس كهربائي في لوحة التوزيع'), sc: 'el', ct: [T('Abu Sarhad', 'أبو سرحد'), T('AS', 'أس')], el: 60, tot: 240 },
{ lvl: 'c', tent: 118, camp: 2, rg: 'eg', desc: T('Blocked emergency exit path', 'مسار مخرج الطوارئ مسدود'), sc: 'sf', ct: [T('Najm Safety Systems', 'نجم لأنظمة السلامة'), T('NS', 'نج')], el: 190, tot: 240 },
{ lvl: 'a', tent: 104, camp: 1, rg: 'tr', desc: T('Compressor failure · cooling offline', 'عطل الضاغط · التبريد متوقف'), sc: 'hv', ct: [T('Al Baddad', 'البداد'), T('AB', 'بد')], el: 444, tot: 720, pill: 'e' },
{ lvl: 'a', tent: 87, camp: 4, rg: 'iq', desc: T('Water leakage at supply joint', 'تسرب مياه عند وصلة الإمداد'), sc: 'pl', ct: [T('Al Mawrid Water', 'المورد للمياه'), T('MW', 'مو')], el: 340, tot: 480 },
{ lvl: 'c', tent: 131, camp: 3, rg: 'eg', desc: T('Exposed electrical wiring', 'أسلاك كهربائية مكشوفة'), sc: 'el', ct: [T('Abu Sarhad', 'أبو سرحد'), T('AS', 'أس')], el: 365, tot: 360 }
];
const SPM = [
{ lvl: 'c', tent: 212, camp: 7, rg: 'sa', desc: T('Cooling unit offline', 'وحدة التبريد متوقفة'), sc: 'hv', ct: [T('Al Baddad', 'البداد'), T('AB', 'بد')], el: 150, tot: 240 },
{ lvl: 'a', tent: 245, camp: 9, rg: 'iq', desc: T('Fire extinguisher missing', 'طفاية الحريق مفقودة'), sc: 'sf', ct: [T('Najm Safety Systems', 'نجم لأنظمة السلامة'), T('NS', 'نج')], el: 315, tot: 480, pill: 'e' },
{ lvl: 'a', tent: 233, camp: 8, rg: 'eg', desc: T('Lighting circuit fault', 'عطل في دائرة الإنارة'), sc: 'el', ct: [T('Abu Sarhad', 'أبو سرحد'), T('AS', 'أس')], el: 230, tot: 360 }
];
const TLx = mina ? SPM : SPA;
const ti = ((st.sp % TLx.length) + TLx.length) % TLx.length;
const fmtT = (m) => { const h = Math.floor(m / 60), mm = m % 60; return ar ? D(h) + ' س ' + D(String(mm).padStart(2, '0')) + ' د' : h + 'h ' + String(mm).padStart(2, '0') + 'm'; };
const spx = TLx[ti], spCrit = spx.lvl === 'c';
const SPR = '#E45A5F', SPL = '#F08A8F', SPAM = '#F59E0B', SPAL = '#F5B857';
const spAcc = spCrit ? SPR : SPAM, spLt = spCrit ? SPL : SPAL, spRg = spCrit ? 'rgba(251,113,133,' : 'rgba(245,158,11,';
const spBreach = spx.el > spx.tot;
const spc = {
sev: spCrit ? T('CRITICAL', 'حرج') : T('MAJOR · AT RISK', 'رئيسي · معرّض للخطر'),
tent: T('Tent ', 'خيمة ') + D(String(spx.tent).padStart(3, '0')), fault: spx.desc,
alert: spCrit ? (spBreach ? T('SLA breached', 'تجاوز المهلة') : T('Alert', 'تنبيه')) : (spx.pill === 'e' ? T('Escalated', 'مُصعَّد') : T('At risk', 'معرّض للخطر')),
rg: RG[spx.rg], camp: T('Camp ', 'مخيم ') + D(spx.camp), scope: SC[spx.sc], scopeD: ICO[spx.sc], contractor: spx.ct[0], cini: spx.ct[1],
elapsed: fmtT(spx.el),
sla: spBreach ? T('SLA ', 'المهلة ') + fmtT(spx.tot) + ' · ' + T('over by ', 'تجاوز ') + fmtT(spx.el - spx.tot) : T('SLA ', 'المهلة ') + fmtT(spx.tot) + ' · ' + fmtT(spx.tot - spx.el) + T(' left', ' متبقية'),
barSty: 'width:' + Math.min(100, Math.round(100 * spx.el / spx.tot)) + '%;background:' + spRg + '.8)',
slaSty: 'font-size:13px;font-weight:500;color:' + spLt, tentSty: 'font-size:15px;font-weight:500;color:' + spLt,
accSty: 'color:' + spLt, scopeBg: 'background:' + spRg + '.1);box-shadow:inset 0 0 0 1px ' + spRg + '.35)', scopeStroke: spLt,
pillSty: 'background:' + spRg + '.12);box-shadow:inset 0 0 0 1px ' + spRg + '.32);color:' + spLt, dotSty: 'width:6px;height:6px;background:' + spAcc + ';animation:flp 2.2s ease-in-out infinite',
bkSty: '--bk:' + (spCrit ? 'rgba(240,138,143,.5)' : 'rgba(245,184,87,.5)')
};
const spSty = 'background:linear-gradient(135deg,' + spRg + '.15),rgba(13,19,34,.97) 58%),#0D1322;height:100%;flex:1;min-height:0';
const spPager = TLx.map((x, k) => ({ label: T('Tent ', 'خيمة ') + D(x.tent), cur: k === ti ? 'true' : 'false', on: (e) => { if (e && e.stopPropagation) e.stopPropagation(); ctl.nSp = Date.now() + 9000; ctl.patch({ sp: k, spTick: ctl.state().spTick + 1 }); }, sty: 'height:6px;width:' + (k === ti ? 22 : 6) + 'px;border-radius:99px;border:0;padding:0;cursor:pointer;transition:width .45s cubic-bezier(.22,1,.36,1),background-color .45s cubic-bezier(.22,1,.36,1);background:' + (k === ti ? spAcc : 'rgba(255,255,255,.24)') }));
const spCount = D(ti + 1) + ' / ' + D(TLx.length);
/* ---------- ticker ---------- */
const REM = [
[T('Submit the weekly Nusuk compliance report · due 17:00', 'رفع تقرير نسك الأسبوعي · الموعد ١٧:٠٠')],
[T('Review the 5 critical QMS issues before the 16:00 sync', 'مراجعة ٥ مشكلات جودة حرجة قبل اجتماع ١٦:٠٠')],
[T('Approve Al Baddad HVAC SLA extension request', 'اعتماد طلب تمديد اتفاقية الخدمة لشركة البداد للتكييف')],
[T('Confirm Arafat readiness walk-through · tomorrow 08:00', 'تأكيد جولة الجاهزية في عرفات · غدًا ٠٨:٠٠')]
];
const ANN = [
[T('GPM Broadcast · Hydration stations active in all Arafat camps', 'بث مدير المشروع · محطات الإرواء تعمل في جميع مخيمات عرفات')],
[T('Ministry inspection window opens in 48 h · finalize all checklists', 'تفتح نافذة تفتيش الوزارة بعد ٤٨ ساعة · أكملوا جميع القوائم')],
[T('Shift handover moved to 18:30 for Camps 1–6', 'تقديم تسليم الورديات إلى ١٨:٣٠ للمخيمات ١–٦')],
[T('Heat advisory · peak temperature expected 13:00–16:00', 'تنبيه حرارة · ذروة الحرارة المتوقعة ١٣:٠٠–١٦:٠٠')]
];
const remItems = REM.concat(REM).map((e) => ({ txt: e[0], col: CY, d: 'M6 9a6 6 0 1112 0c0 5 2 6 2 7H4c0-1 2-2 2-7zM10 19a2 2 0 004 0' }));
const annItems = ANN.concat(ANN).map((e) => ({ txt: e[0], col: EM, d: 'M3 11v3a1 1 0 001 1h2l7 4V6L6 10H4a1 1 0 00-1 1zM17 9a4 4 0 010 6' }));
return {
dir: ar ? 'rtl' : 'ltr', rootCls: ar ? 'rtl' : 'ltr',
rootSty: 'width:1920px;height:1080px;background:#080C14;color:#E2E8F0;overflow:hidden;font-family:' + ff,
t, dashItems, navRest, dsT, dsCls: 'dsw' + (st.dsOpen ? ' open' : ''), dsExp: st.dsOpen ? 'true' : 'false',
dsToggle: () => ctl.patch({ dsOpen: !st.dsOpen }), dsLeave: () => { if (st.dsOpen) ctl.patch({ dsOpen: false }); },
opIni: T('GP', 'م م'), ctxTabs, tel, enSty: lsty(!ar), arSty: lsty(ar),
kpis, k5, k6, tabCls: tab === 'Arafat' ? 'swapA' : 'swapB',
regions, polys, bgSty, dots, cur, pillSty, pillDot: 'background:' + cp.col + ';width:7px;height:7px', pillPct: 'color:' + cp.col, pillCls: si % 2 ? 'pillA' : 'pillB', retCls: si % 2 ? 'retA' : 'retB',
retSty: 'position:absolute;z-index:3;pointer-events:none;left:50%;top:calc(50% + 8px);width:' + RW + 'px;height:' + RH + 'px;margin:-' + (RH / 2) + 'px 0 0 -' + (RW / 2) + 'px;--rc:' + cp.col,
callout, geoLat, geoLon,
pause: () => ctl.patch({ paused: true }), resume: () => ctl.patch({ paused: false }),
prev: () => ctl.patch({ slide: (si + P.length - 1) % P.length }), next: () => ctl.patch({ slide: (si + 1) % P.length }),
tj: TJ, rgc, rgSty, rgPager, rgCount: D(rgFocus + 1) + ' / ' + D(4), rgCls: rgStep % 2 === 1 ? 'card crim rgo on' : 'card crim rgo', rgFx: st.rgTick % 2 ? 'fA' : 'fB',
rgEnter: () => { ctl.rgHover = true; }, rgLeave: () => { ctl.rgHover = false; ctl.nRg = Date.now() + 2500; },
issueTabs, tiles, issueItems, isc, isOn: isStep < ISX.length ? 'card crim iso on' : 'card crim iso', isSty, isPager, isCount, isCls: st.isTick % 2 ? 'fA' : 'fB',
isEnter: () => { ctl.isHover = true; }, isLeave: () => { ctl.isHover = false; ctl.nIs = Date.now() + 2500; }, critN: D(crit), cats,
cpc, cpSty, cpPager, cpCount, cpCls: st.cpTick % 2 ? 'fA' : 'fB', cpEnter: () => { ctl.cpHover = true; }, cpLeave: () => { ctl.cpHover = false; ctl.nCp = Date.now() + 2500; },
spc, spSty, spPager, spCount, spCls: st.spTick % 2 ? 'fA' : 'fB', spEnter: () => { ctl.spHover = true; }, spLeave: () => { ctl.spHover = false; ctl.nSp = Date.now() + 2500; },
remItems, annItems
};
}
