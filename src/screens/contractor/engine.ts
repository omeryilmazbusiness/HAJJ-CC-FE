// @ts-nocheck
/* eslint-disable */
/** ContractorCommand engine — based on design artboard 11; details open in popups. All data in this module is MOCK data. */
import { DCLogic } from '../../dc/DCLogic';
import { buildCompany } from './company';
import { CMPN, CTR, GROUPS } from './roster';

const BUST = '/dc-assets/af71f3ed2e.webp';
const REGS = [[['Turkey', 'تركيا'], ['Iraq', 'العراق'], ['Egypt', 'مصر'], ['Southeast Asia', 'جنوب شرق آسيا']], [['Indonesia', 'إندونيسيا'], ['Pakistan', 'باكستان'], ['Nigeria', 'نيجيريا'], ['Malaysia', 'ماليزيا']]];
const MGRN = [['Khalid Mansour', 'خالد منصور'], ['Saad Al-Qahtani', 'سعد القحطاني'], ['Majed Al-Harbi', 'ماجد الحربي'], ['Ziyad Hamdan', 'زياد حمدان'], ['Adel Fakhri', 'عادل فخري']];
const SUPN = [['Rami Idris', 'رامي إدريس'], ['Bilal Yaseen', 'بلال ياسين'], ['Waleed Sabri', 'وليد صبري']];
const QRM = ["1111111011011011101111111", "1000001001011110101000001", "1011101010001011001011101", "1011101000110010101011101", "1011101001010110101011101", "1000001011100000001000001", "1111111010101010101111111", "0000000001001011000000000", "1010001100101111000100101", "1101100001000111011001101", "1011101100011001101111101", "1100110100101101110100010", "0010101111011101011000001", "0100110100001001011000101", "1100011100001111010011001", "0001100010111011000100000", "1100101100100111111111001", "0000000011100111100010111", "1111111010010000101010001", "1000001000100100100010010", "1011101000111101111110011", "1011101000001000000110110", "1011101011101110100110111", "1000001000111011110000000", "1111111011000111101110001"];
const GPMN = ['Faisal Al-Otaibi', 'فيصل العتيبي'], PMN = [['Hamad Al-Dosari', 'حمد الدوسري'], ['Yasser Al-Ghamdi', 'ياسر الغامدي']];
export class ContractorCommandEngine extends DCLogic {
constructor(props) {
super(props);
this.state = { lang: (props && props.lang) || 'en', q: '', fSec: 0, closed: {}, sel: 1, menu: false, toast: '', pop: null, tab: 'overview' };
this.toastTm = 0;
}
componentWillUnmount() { clearTimeout(this.toastTm); }
pick(i) { this.setState({ sel: i, pop: null }); }
open(k, i) { this.setState({ pop: { k: k, i: i || 0 } }); }
openDoc(id) { this.setState({ pop: { k: 'doc', id: id, from: this.state.pop } }); }
renderVals() {
const st = this.state, ar = st.lang === 'ar';
const T = (e, a) => (ar ? a : e);
const D = (s) => (ar ? String(s).replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[x]).replace(/%/g, '٪').replace(/\./g, '٫') : String(s));
const ff = ar ? "'Noto Sans Arabic','Inter','Segoe UI',Tahoma,system-ui,sans-serif" : "'Inter','SF Pro Text',system-ui,sans-serif";
const N = (a) => (ar ? a[1] : a[0]);
const STT = [[T('Active', 'نشط'), '#34D399'], [T('At risk', 'معرّض للخطر'), '#F59E0B'], [T('Critical', 'حرج'), '#FB7185']];
const q = st.q.trim().toLowerCase();
const match = (c) => { if (st.fSec === 1 && c.sec.indexOf(0) < 0) return false; if (st.fSec === 2 && c.sec.indexOf(1) < 0) return false; if (q) { const hay = (GROUPS[c.g].slice(0, 2).join(' ') + ' ' + c.n[0] + c.n[1] + c.co[0] + c.spec[0] + c.spec[1] + c.code + c.lead[0] + ' tent camp ' + c.comps.map((i) => CMPN[i][0]).join(' ')).toLowerCase(); if (hay.indexOf(q) < 0) return false; } return true; };
const list = CTR.map((c, i) => i).filter((i) => match(CTR[i]));
const sel = CTR[st.sel] ? st.sel : 1, c = CTR[sel];
const rows = list.map((i) => { const x = CTR[i]; return { g: x.g, cls: i === sel ? 'cr on' : 'cr', pr: i === sel ? 'true' : 'false', on: () => this.pick(i), col: STT[x.st][1], stT: STT[x.st][0], name: N(x.n), spec: N(x.spec), ovd: x.ovd > 0, ovn: D(x.ovd) }; });
const mkF = (arr, cur, set) => arr.map((t, i) => ({ t: t, cls: i === cur ? 'on' : '', pr: i === cur ? 'true' : 'false', on: () => set(i) }));
const fSecs = mkF([T('All', 'الكل'), T('Arafat', 'عرفات'), T('Mina', 'منى')], st.fSec, (i) => this.setState({ fSec: i }));
const groups = GROUPS.map((g) => ({ t: N(g), col: g[2] }));
// Groups start open. A search opens them all, so a match is never hidden in a closed group.
const roster = groups.map((g, i) => ({ ...g, open: !!q || !st.closed[i], on: () => this.setState({ closed: { ...st.closed, [i]: !st.closed[i] } }), rows: rows.filter((r) => r.g === i) })).filter((g) => g.rows.length).map((g) => ({ ...g, n: D(g.rows.length) }));
const onExport = () => { this.setState({ toast: T('Roster export queued · sample data', 'تم تجهيز تصدير القائمة · بيانات تجريبية') }); clearTimeout(this.toastTm); this.toastTm = setTimeout(() => this.setState({ toast: '' }), 2600); };
// selected contractor: the lists stay short, everything else lives in the popups
const RED = '#FB7185', CY = '#38BDF8', AMB = '#F59E0B', GRY = '#94A3B8';
const mgr = (k) => N(MGRN[(k + sel * 2) % MGRN.length]), sup = (k) => N(SUPN[(k + sel) % SUPN.length]);
const days = (n) => D(n) + T('d', ' ي'), late = (n) => T(days(n) + ' late', 'متأخر ' + days(n));
const tent = (n) => T('Tent ', 'خيمة ') + D(n), camp = (n) => T('Camp ', 'المخيم ') + D(n), secN = (s) => (s === 0 ? T('Arafat', 'عرفات') : T('Mina', 'منى'));
const TK = [T('Inspect', 'فحص'), T('Re-test', 'إعادة اختبار'), T('Sign-off', 'اعتماد'), T('Rectify', 'تصحيح'), T('Handover check', 'فحص التسليم')];
const tasks = []; for (let i = 0; i < Math.min(5, c.comps.length * 2 + 1); i++) { const k = i % c.comps.length, ov = i < c.ovd, now = i === c.ovd; const stT = ov ? T('Overdue', 'متأخرة') : now ? T('In Progress', 'قيد التنفيذ') : T('Scheduled', 'مجدولة'); tasks.push({ t: TK[(i + sel) % TK.length] + ' · ' + N(CMPN[c.comps[k]]), st: stT, col: ov ? RED : now ? CY : GRY, end: ov ? late(i + 1) : days(i + 1), ov: ov, on: () => this.open('task', i),
id: 'TSK-' + D(310 + sel * 11 + i), dl: [[T('Due', 'الاستحقاق'), ov ? T(days(i + 1) + ' ago', 'منذ ' + days(i + 1)) : T('In ' + days(i + 1), 'خلال ' + days(i + 1))], [T('Location', 'الموقع'), camp(1 + (i % 3)) + ' · ' + tent(100 + ((sel * 37 + i * 29) % 190))], ov ? [T('SLA', 'المهلة'), '−' + D((i + 1) * 6) + T('h', ' س')] : null, [T('Camp Manager', 'مدير المخيم'), mgr(k)], [T('Supervisor', 'المشرف'), sup(k)]] }); }
const TTY = [T('Hajj Tent · Standard', 'خيمة حجاج · قياسي'), T('Hajj Tent · VIP', 'خيمة حجاج · كبار الشخصيات'), T('Public Tent · Food', 'خيمة عامة · طعام'), T('Public Tent · Prayer', 'خيمة عامة · صلاة'), T('Public Tent · Toilet', 'خيمة عامة · دورات مياه'), T('Public Tent · Clinic', 'خيمة عامة · عيادة')];
const camps = []; c.sec.forEach((s, si) => { for (let k = 0; k < 2; k++) { const b = 100 + ((sel * 37 + si * 61 + k * 29) % 180), ix = camps.length; camps.push({ t: camp(k + 1 + (sel % 2)) + ' · ' + N(REGS[s][(sel + k) % 4]), st: secN(s), col: s === 0 ? CY : AMB, end: '', on: () => this.open('camp', ix),
id: '', dl: [[T('Sector', 'القطاع'), secN(s)], [T('Region', 'المنطقة'), N(REGS[s][(sel + k) % 4])], [T('Tent type', 'نوع الخيمة'), TTY[(sel + si * 2 + k) % TTY.length]], [T('Tents', 'الخيام'), 'T-' + D(b) + ' · T-' + D(b + 13) + ' +' + D(6 + k * 4)]] }); } });
const qT = [[T('Loose frame pole · fabric tension', 'عمود إطار مرتخٍ · شد القماش'), 137], [T('Compressor noise above limit', 'ضجيج الضاغط فوق الحد'), 118], [T('Socket cover missing', 'غطاء مقبس مفقود'), 205], [T('Lux below target in bay row', 'الإضاءة أقل من المستهدف'), 92], [T('Carpet seam lifting', 'رفع في وصلة السجاد'), 171], [T('Pressure drop at water point', 'انخفاض الضغط عند نقطة المياه'), 44]];
const qF = [[T('Meal delivery past schedule', 'تأخر تسليم الوجبات عن الموعد'), 126], [T('Damaged packaging in batch', 'تلف في عبوات الدفعة'), 154], [T('Low stock at service point', 'انخفاض المخزون عند نقطة الخدمة'), 188]];
const qms = []; for (let i = 0; i < c.qms; i++) { const it = c.qi ? qF[c.qi[i]] : qT[(sel + i) % qT.length], ov = i < c.ovd; qms.push({ t: it[0], st: ov ? T('Overdue', 'متأخرة') : T('Open', 'مفتوحة'), col: ov ? RED : AMB, end: days(1 + i * 2), ov: ov, on: () => this.open('qms', i),
id: 'QMS-' + D(2040 + sel * 7 + i), dl: [[T('Location', 'الموقع'), tent(it[1])], [T('Open for', 'مفتوحة منذ'), days(1 + i * 2)], [T('Supervisor', 'المشرف'), sup(i)]] }); }
const slaCol = c.sla >= 90 ? '#34D399' : c.sla >= 82 ? AMB : RED;
const rsp = 11 + ((100 - c.sla) * 0.9 | 0) + sel % 3, cmpl = Math.min(99, c.sla - 3 + (sel % 4));
const mets = [{ l: T('SLA', 'المهلة'), v: D(c.sla), u: D('%'), w: c.sla, col: slaCol }, { l: T('Completion', 'الإنجاز'), v: D(cmpl), u: D('%'), w: cmpl, col: CY }, { l: T('Response', 'الاستجابة'), v: D(rsp), u: T('min', 'د'), w: Math.max(8, 100 - rsp * 2), col: CY }, { l: T('SLA remaining', 'المهلة المتبقية'), v: c.ovd ? '−' + D(c.ovd * 6) : D(18 + (sel % 5) * 6), u: T('h', 'س'), w: c.ovd ? 100 : c.sla, col: c.ovd ? RED : '#34D399' }];
const lists = [{ t: T('Tasks', 'المهام'), col: CY, rows: tasks }, { t: T('Camps', 'المخيمات'), col: AMB, rows: camps }, { t: T('QMS', 'الجودة'), col: '#34D399', rows: qms }].map((l) => ({ ...l, n: D(l.rows.length) }));
const chain = [[T('GPM', 'المدير العام'), N(GPMN)], [T('Sector PM', 'مدير القطاع'), N(PMN[sel % 2])], [T('Camp Manager', 'مدير المخيم'), mgr(0)], [T('Supervisor', 'المشرف'), sup(0)], [T('Contractor Lead', 'قائد المقاول'), N(c.lead)]];
const firm = buildCompany(c, sel, { grp: groups[c.g].t, ar: ar, T: T, N: N, D: D, open: (tab, col, i) => this.setState({ pop: { k: 'row', tab: tab, col: col, i: i } }), openDoc: (id) => this.openDoc(id) });
const TABS = [['overview', T('Overview', 'نظرة عامة')], ['company', T('Company', 'الشركة')], ['agreements', T('Agreements', 'الاتفاقيات')], ['supplies', T('Supplies', 'التوريدات')], ['documents', T('Documents', 'المستندات')]].map((x) => ({ k: x[0], t: x[1], on: () => this.setState({ tab: x[0] }), sel: st.tab === x[0], warn: x[0] === 'documents' && firm.warn > 0 }));
const view = st.tab === 'overview' ? { mets: mets, lists: lists } : { mets: [], ...firm.tabs[st.tab] };
if (view.lists) view.lists = view.lists.map((l) => ({ ...l, n: D(l.rows.length) }));
const cObj = { key: c.k, grp: groups[c.g], name: N(c.n), lead: N(c.lead), title: N(c.title), co: N(c.co), stT: STT[c.st][0], stCol: STT[c.st][1], tabs: TABS, tab: st.tab, view: view, company: st.tab === 'company' ? firm.company : null };
const P = st.pop; let pop = null;
if (P && P.k === 'profile') pop = { kind: T('Representative', 'ممثل الشركة'), col: STT[c.st][1], id: c.code, t: N(c.lead), dl: [[T('Position', 'المنصب'), N(c.title)], [T('Company', 'الشركة'), N(c.co)], [T('Contract', 'العقد'), c.code.replace('CTR', 'HJ')], [T('SLA rating', 'تصنيف المهلة'), c.sla >= 90 ? 'A' : c.sla >= 82 ? 'B' : 'C'], [T('Tent scope', 'نطاق الخيام'), D(c.tents)], [T('Active sites', 'المواقع النشطة'), D(c.sec.length * 2 + (c.tents > 200 ? 2 : 1))], [T('Open tasks', 'المهام المفتوحة'), D(c.comps.length * 6 + 4 + sel)], [T('Specialties', 'التخصصات'), c.comps.map((ix) => N(CMPN[ix])).join(' · '), true]], chain: chain };
else if (P && P.k === 'doc') { const d = firm.docs[P.id]; if (d) pop = { kind: T('Document', 'مستند'), col: CY, id: d.id, t: N(d.name), doc: d.model }; }
else if (P && P.k === 'row') { const l = firm.tabs[P.tab].lists[P.col].rows[P.i]; pop = { kind: l.kind, col: l.col, id: l.id, t: l.t, st: l.st, dl: l.dl, docs: l.docs }; }
else if (P) { const l = { task: tasks, camp: camps, qms: qms }[P.k][P.i]; if (l) pop = { kind: { task: T('Task', 'مهمة'), camp: T('Camp', 'مخيم'), qms: T('QMS item', 'بند جودة') }[P.k], col: l.col, id: l.id, t: l.t, st: P.k === 'camp' ? '' : l.st, dl: l.dl.filter(Boolean) }; }
const qrD = QRM.map((r, y) => r.split('').map((v, x) => v === '1' ? 'M' + x + ' ' + y + 'h1v1h-1z' : '').join('')).join('');
const R0 = [[T('Contractor sign-off · Al Baddad', 'اعتماد المقاول · البداد'), T('16:30', '١٦:٣٠')], [T('Water pressure re-test · Fonten', 'إعادة اختبار الضغط · فونتن'), T('Tomorrow 08:00', 'غدًا ٠٨:٠٠')], [T('Fire exit audit · Nigeria', 'تدقيق مخارج الحريق · نيجيريا'), T('Tomorrow 10:30', 'غدًا ١٠:٣٠')], [T('Roster review · Rawabi', 'مراجعة الكوادر · الروابي'), T('Day +2', 'اليوم +٢')]];
const A0 = [[T('New SLA policy for critical faults', 'سياسة مهلة جديدة للأعطال الحرجة'), T('Ops', 'العمليات')], [T('Contractor badge renewal week', 'أسبوع تجديد شارات المقاولين'), T('Notice', 'تنبيه')], [T('Weather advisory · heat 41°C', 'تنبيه طقس · حرارة ٤١°'), T('Advisory', 'إرشاد')], [T('Mina checklist deadline moved up 12h', 'تقديم موعد قائمة منى ١٢ ساعة'), T('Notice', 'تنبيه')]];
const mkm = (a) => a.concat(a).map((x) => ({ b: x[0] + ' ', t: x[1] }));
const t = { rail: T('Contractor search and roster', 'بحث وقائمة المقاولين'), search: T('Search contractors', 'ابحث عن مقاول'), fSec: T('Sector', 'القطاع'), exportT: T('Export roster', 'تصدير القائمة'), overdue: T('overdue tasks', 'مهام متأخرة'), none: T('No contractors match', 'لا يوجد مقاولون مطابقون'), empty: T('Nothing open', 'لا يوجد بنود مفتوحة'), close: T('Close', 'إغلاق'), sections: T('Contractor sections', 'أقسام المقاول'), warnT: T('Needs renewal', 'يحتاج إلى تجديد'), about: T('About', 'نبذة'), repT: T('Representative', 'ممثل الشركة'), factsT: T('Company details', 'بيانات الشركة'), contactT: T('Contact', 'التواصل'), docsT: T('Documents', 'المستندات'), openPdf: T('Open PDF', 'فتح PDF'), download: T('Download', 'تنزيل'), chainT: T('Reporting chain', 'سلسلة التقارير'), qrScan: T('Scan to Call', 'امسح للاتصال'), filterT: T('Filter', 'تصفية'), mqLbl: T('Reminders and announcements', 'التذكيرات والإعلانات'), rem: T('Reminders', 'تذكيراتي'), ann: T('Announcements', 'الإعلانات') };
return { dir: ar ? 'rtl' : 'ltr', rootSty: 'position:relative;width:1920px;height:1080px;overflow:hidden;display:flex;flex-direction:column;font-family:' + ff, t: t, c: cObj, bust: BUST, roster: roster, noRows: rows.length === 0, q: st.q, onQ: (e) => this.setState({ q: e && e.target ? e.target.value : '' }), fSecs: fSecs, onExport: onExport, toast: st.toast, qrD: qrD, menuOpen: st.menu, toggleMenu: () => this.setState({ menu: !st.menu }), secOn: st.fSec > 0, openProfile: () => this.open('profile'), pop: pop, closePop: () => this.setState({ pop: (st.pop && st.pop.from) || null }), openCompany: () => this.setState({ tab: 'company' }), rem: mkm(R0), ann: mkm(A0) };
}
}
