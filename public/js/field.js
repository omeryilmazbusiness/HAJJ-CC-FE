// HAJJ 360 QMS — mobile field app. Same storage as the command center.
//   QMS inspector: scan/enter tent → photo → AI classification → dispatch to the camp manager
//   Camp staff (manager/supervisor): alerts with SLA countdown → in progress / done / blocked → supervisor
import { store } from './store.js';
import { STR } from './i18n.js';
import * as M from './model.js';
import { taskFromIssue, taskIdFor, syncTaskOfIssue, ensureIssueTasks } from './sync.js';

const LANG = document.documentElement.lang === 'ar' ? 'ar' : 'en';
const L = STR[LANG];
const T = {
  en: {
    app: 'HAJJ 360 QMS', fieldInsp: 'Field inspection', alertsSub: 'Alerts',
    scanTitle: 'Scan Tent QR Code', scanSub: 'Align the code inside the frame. Camp and tent lock automatically.',
    startCam: 'Start camera', stopCam: 'Stop camera', noScanner: 'This browser can’t scan QR codes here. Scan the tent code with your phone camera app, or enter the tent below.',
    camErr: 'Camera not available: ', detected: (c, t) => 'Camp ' + c + ' - Tent #' + t + ' detected', badQr: 'That code is not a HAJJ 360 tent code.',
    manual: 'Or enter Tent ID manually', locked: (c, t) => 'Camp ' + c + ' - Tent #' + t, change: 'Change',
    zone: 'Zone', sector: 'Country sector', camp: 'Camp', tent: 'Tent number', confirmTent: 'Use this tent', tentErr: 'Enter a tent number (1–999).',
    takePhoto: 'Take photo', retake: 'Retake', fromGallery: 'Choose from gallery', photoHint: 'Tap to photograph the defect',
    aiTitle: 'AI CLASSIFICATION', aiBusy: 'Analyzing the photo…', aiFail: 'AI couldn’t classify this photo. Choose the category and urgency.', aiNone: 'Take a photo to classify the defect, or choose manually.',
    aiConf: (p) => p + '% confidence', category: 'Category', severity: 'Severity',
    note: 'Note (optional)', notePh: 'Add a quick note…', dispatch: 'Instant Dispatch to Camp Manager', dispatching: 'Dispatching…',
    needSome: 'Add a photo or a note before dispatching.',
    sent: 'Dispatched', sentTo: (p) => 'Sent to ' + p, sentSla: (h) => 'Response SLA ' + h + 'h', another: 'Report another issue in this tent', newTent: 'Scan another tent',
    mine: 'My reports', report: 'Report', profile: 'Profile', alerts: 'Alerts', dash: 'Dashboard', tents: 'Tents',
    noMine: 'No field reports yet.', noAlerts: 'No open alerts. Nice work.',
    all: 'All', tentWord: 'TENT', remaining: 'remaining', overdue: 'overdue', sla: 'SLA',
    fieldNotes: 'QMS FIELD NOTES', readOnly: (b) => 'Read-only · from ' + b, notesOneWay: 'Notes are one-way. Updates go through status changes only.', noNotes: 'No notes.',
    setProgress: 'Set In Progress', markDone: 'Mark Done / Resolved', markBlocked: 'Mark Blocked',
    blockTitle: 'Specify Blocked Reason', blockSub: 'Describe what is blocking this task. The task will be transferred to the Supervisor once confirmed.',
    blockLabel: 'Blocked reason (required)', blockPh: 'e.g. Replacement compressor not in stock, supplier ETA tomorrow.', blockReq: 'A reason is required before saving',
    confirmEsc: 'Confirm & Escalate to Supervisor', cancel: 'Cancel',
    blockedTo: (p) => 'Blocked · escalated to ' + p, closedL: 'Resolved', inProg: 'In progress', assigned: 'Assigned',
    roleL: 'I am using this app as', roleInsp: 'QMS inspector', roleStaff: 'Camp staff', personL: 'Name',
    campsOf: (n) => n + ' camp(s) assigned', noCamps: 'No camps assigned to this person.', openIssues: (n) => n + ' open',
    statOpen: 'Open alerts', statCrit: 'Critical', statLate: 'Overdue', statDone: 'Resolved today',
    cmdCenter: 'Open command center', saved: 'Saved', saveErr: 'Could not save: ', loading: 'Loading…', loadErr: 'Could not load data: ',
    storage: 'Storage', defect: 'Defect', back: 'Back',
    reqs: 'Pilgrim requests', reqFrom: (id) => 'Pilgrim ' + id, resolve: 'Mark Resolved', resolveNote: 'Resolution note (optional)', escTo: (t) => 'Block & Escalate to ' + t,
    escTitle: 'Block & escalate', escSub: (t) => 'Explain why this can’t be solved at your level. The request moves to the ' + t + '.', escConfirm: (t) => 'Confirm & Escalate to ' + t,
    prevBlocks: 'Earlier block reasons', statReqs: 'Pilgrim requests', translated: 'AI translation',
    aiL: 'AI photo classification', aiCheck: 'Activate / test AI', aiChecking: 'Checking…', aiReady: 'Ready', aiOff: 'Not available', aiLocal: 'Needs the Cloudflare server', by: (m) => 'by ' + m
  },
  ar: {
    app: 'HAJJ 360 QMS', fieldInsp: 'الفحص الميداني', alertsSub: 'التنبيهات',
    scanTitle: 'امسح رمز QR للخيمة', scanSub: 'ضع الرمز داخل الإطار. يُحدَّد المخيم والخيمة تلقائيًا.',
    startCam: 'تشغيل الكاميرا', stopCam: 'إيقاف الكاميرا', noScanner: 'لا يدعم هذا المتصفح مسح رموز QR هنا. امسح رمز الخيمة بتطبيق الكاميرا في هاتفك، أو أدخل الخيمة أدناه.',
    camErr: 'الكاميرا غير متاحة: ', detected: (c, t) => 'تم التعرف على المخيم ' + c + ' - الخيمة #' + t, badQr: 'هذا الرمز ليس رمز خيمة في HAJJ 360.',
    manual: 'أو أدخل رقم الخيمة يدويًا', locked: (c, t) => 'المخيم ' + c + ' - الخيمة #' + t, change: 'تغيير',
    zone: 'المنطقة', sector: 'قطاع الدولة', camp: 'المخيم', tent: 'رقم الخيمة', confirmTent: 'استخدام هذه الخيمة', tentErr: 'أدخل رقم الخيمة (1–999).',
    takePhoto: 'التقاط صورة', retake: 'إعادة الالتقاط', fromGallery: 'اختيار من المعرض', photoHint: 'اضغط لتصوير العيب',
    aiTitle: 'تصنيف الذكاء الاصطناعي', aiBusy: 'جارٍ تحليل الصورة…', aiFail: 'تعذّر على الذكاء الاصطناعي تصنيف الصورة. اختر الفئة ودرجة الإلحاح.', aiNone: 'التقط صورة لتصنيف العيب، أو اختر يدويًا.',
    aiConf: (p) => 'ثقة ' + p + '%', category: 'الفئة', severity: 'الخطورة',
    note: 'ملاحظة (اختياري)', notePh: 'أضف ملاحظة سريعة…', dispatch: 'إرسال فوري إلى مدير المخيم', dispatching: 'جارٍ الإرسال…',
    needSome: 'أضف صورة أو ملاحظة قبل الإرسال.',
    sent: 'تم الإرسال', sentTo: (p) => 'أُرسل إلى ' + p, sentSla: (h) => 'مهلة الاستجابة ' + h + ' س', another: 'الإبلاغ عن عيب آخر في هذه الخيمة', newTent: 'مسح خيمة أخرى',
    mine: 'بلاغاتي', report: 'إبلاغ', profile: 'الملف', alerts: 'التنبيهات', dash: 'الرئيسية', tents: 'الخيام',
    noMine: 'لا توجد بلاغات ميدانية بعد.', noAlerts: 'لا توجد تنبيهات مفتوحة. عمل رائع.',
    all: 'الكل', tentWord: 'الخيمة', remaining: 'متبقٍ', overdue: 'متأخر', sla: 'المهلة',
    fieldNotes: 'ملاحظات الفحص الميداني', readOnly: (b) => 'للقراءة فقط · من ' + b, notesOneWay: 'الملاحظات باتجاه واحد. تتم التحديثات عبر تغيير الحالة فقط.', noNotes: 'لا توجد ملاحظات.',
    setProgress: 'بدء التنفيذ', markDone: 'تم الإنجاز / الحل', markBlocked: 'تعليم كمتوقف',
    blockTitle: 'حدّد سبب التوقف', blockSub: 'صف ما يعيق هذه المهمة. ستُحال المهمة إلى المشرف بعد التأكيد.',
    blockLabel: 'سبب التوقف (مطلوب)', blockPh: 'مثال: الضاغط البديل غير متوفر، ويصل من المورّد غدًا.', blockReq: 'السبب مطلوب قبل الحفظ',
    confirmEsc: 'تأكيد والتصعيد إلى المشرف', cancel: 'إلغاء',
    blockedTo: (p) => 'متوقف · صُعِّد إلى ' + p, closedL: 'محلول', inProg: 'قيد التنفيذ', assigned: 'مُسند',
    roleL: 'أستخدم التطبيق بصفة', roleInsp: 'مفتش الجودة', roleStaff: 'فريق المخيم', personL: 'الاسم',
    campsOf: (n) => 'المخيمات المسندة: ' + n, noCamps: 'لا توجد مخيمات مسندة لهذا الشخص.', openIssues: (n) => n + ' مفتوحة',
    statOpen: 'تنبيهات مفتوحة', statCrit: 'حرجة', statLate: 'متأخرة', statDone: 'حُلّت اليوم',
    cmdCenter: 'فتح مركز القيادة', saved: 'تم الحفظ', saveErr: 'تعذّر الحفظ: ', loading: 'جارٍ التحميل…', loadErr: 'تعذّر تحميل البيانات: ',
    storage: 'التخزين', defect: 'عيب', back: 'رجوع',
    reqs: 'طلبات الحجاج', reqFrom: (id) => 'الحاج ' + id, resolve: 'تم الحل', resolveNote: 'ملاحظة الحل (اختياري)', escTo: (t) => 'إيقاف وتصعيد إلى ' + t,
    escTitle: 'إيقاف وتصعيد', escSub: (t) => 'اشرح لماذا لا يمكن حل الطلب في مستواك. سينتقل الطلب إلى ' + t + '.', escConfirm: (t) => 'تأكيد والتصعيد إلى ' + t,
    prevBlocks: 'أسباب التوقف السابقة', statReqs: 'طلبات الحجاج', translated: 'ترجمة الذكاء الاصطناعي',
    aiL: 'تصنيف الصور بالذكاء الاصطناعي', aiCheck: 'تفعيل / اختبار الذكاء الاصطناعي', aiChecking: 'جارٍ الفحص…', aiReady: 'جاهز', aiOff: 'غير متاح', aiLocal: 'يحتاج إلى خادم Cloudflare', by: (m) => 'بواسطة ' + m
  }
}[LANG];
const D = () => store.data;
const H = 3600e3;
const now = () => Date.now();
const esc = (v) => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const tx = (v) => (v && typeof v === 'object' ? (v[LANG] || v.en || v.ar || '') : (v || ''));
const pn = (p) => L.people[p] || L.roleShort[p] || p || '';
const t3 = (n) => (n == null || n === '' ? '' : M.pad3(n));
const ls = { get: (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } } };

/* ---------------- icons ---------------- */
const sv = (p, s, w) => '<svg aria-hidden="true" width="' + (s || 18) + '" height="' + (s || 18) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 2) + '" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
const IC = {
  qr: sv('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>', 22),
  kbd: sv('<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>'),
  back: '<span class="flip" style="display:inline-flex">' + sv('<path d="m15 18-6-6 6-6"/>', 22) + '</span>',
  pin: sv('<path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>', 16),
  cam: sv('<path d="M3 8h4l2-3h6l2 3h4v12H3z"/><circle cx="12" cy="13" r="4"/>', 22),
  img: sv('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>', 20),
  spark: sv('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>', 15),
  send: '<span class="flip" style="display:inline-flex">' + sv('<path d="M21 3 10 14"/><path d="M21 3 14 21l-4-7-7-4 18-7z"/>') + '</span>',
  shield: sv('<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3z"/><path d="M12 8v5"/><path d="M12 16h.01"/>'),
  tri: sv('<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4"/><path d="M12 17h.01"/>'),
  minus: sv('<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>'),
  clock: sv('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  check: sv('<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'),
  ban: sv('<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>'),
  target: sv('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/>'),
  user: sv('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  home: sv('<path d="M3 11 12 4l9 7v9H3z"/><path d="M9 20v-6h6v6"/>', 22),
  tents: sv('<path d="M12 3 2 20h20L12 3z"/><path d="M12 3v17"/>', 22),
  bell: sv('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21h4"/>', 22),
  list: sv('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>', 22),
  flash: sv('<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>', 20),
  lock: sv('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', 14),
  tag: sv('<path d="M3 12V3h9l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/>', 15)
};
const sevIcon = (s) => '<span class="sevi ' + s + '" title="' + esc(L.sev[s]) + '">' + (s === 'critical' ? IC.shield : s === 'high' ? IC.tri : IC.minus) + '</span>';
const CAT_ICON = { hvac: '✳', electrical: '⚡', power: '⚡', fire: '🧯', plumbing: '💧', lighting: '💡', egress: '🚪', bedding: '🛏', structure: '⛺', service: '•' };

/* ---------------- state ---------------- */
const S = {
  role: ls.get('hajj360-field-role', 'inspector'), me: ls.get('hajj360-field-person', 'ahmet'),
  tab: null, loc: null, manual: false, mf: null, photo: null, ai: { state: 'idle' }, cat: '', sev: '', note: '',
  busy: false, err: '', sent: null, alertF: 'all', issue: null, block: null, scan: { on: false, msg: '' },
  ready: false, loadErr: '', toast: null, aiChk: null, req: null, esc: null, rnote: ''
};
S.tab = S.role === 'inspector' ? 'report' : 'alerts';

/* ---------------- QR scanning ---------------- */
let video = null, stream = null, scanTimer = null, detector = null;
const canScan = () => 'BarcodeDetector' in window && navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
// Tent codes: a link to this page ending in #t=<zone>-<sector>-<camp>-<tent>, or that value on its own.
function parseTentCode(raw) {
  const m = String(raw || '').match(/(arafat|mina)-(TR|EG|IQ)-(\d{1,2})-(\d{1,3})/i);
  if (!m) return null;
  return { zone: m[1].toLowerCase(), sector: m[2].toUpperCase(), camp: +m[3], tent: +m[4] };
}
async function startScan() {
  S.scan = { on: true, msg: '' };
  try {
    detector = detector || new window.BarcodeDetector({ formats: ['qr_code'] });
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    video = document.createElement('video');
    video.setAttribute('playsinline', ''); video.muted = true; video.srcObject = stream;
    await video.play();
    render();
    scanTimer = setInterval(async () => {
      try {
        const codes = await detector.detect(video);
        if (!codes.length) return;
        const loc = parseTentCode(codes[0].rawValue);
        if (loc) { stopScan(); lockTent(loc); } else { S.scan.msg = T.badQr; render(); }
      } catch (e) { /* frame not ready */ }
    }, 350);
  } catch (e) { stopScan(); S.scan.msg = T.camErr + (e.message || e.name || e); render(); }
}
function stopScan() {
  clearInterval(scanTimer); scanTimer = null;
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null; video = null; S.scan.on = false;
}

/* ---------------- photo handling ---------------- */
function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => reject(new Error('unreadable image'));
    img.src = url;
  });
}
function resize(img, max, q) {
  const r = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * r); c.height = Math.round(img.naturalHeight * r);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise((resolve) => c.toBlob((b) => resolve({ blob: b, dataUrl: c.toDataURL('image/jpeg', q) }), 'image/jpeg', q));
}
async function onPhoto(file) {
  if (!file) return;
  try {
    const { img, url } = await loadImage(file);
    const big = await resize(img, 1024, 0.72);
    const small = await resize(img, 640, 0.7);
    URL.revokeObjectURL(url);
    if (S.photo && S.photo.preview) URL.revokeObjectURL(S.photo.preview);
    S.photo = { blob: big.blob, dataUrl: big.dataUrl, aiUrl: small.dataUrl, preview: URL.createObjectURL(big.blob) };
    S.err = '';
    runAI();
  } catch (e) { toast(T.saveErr + e.message, true); }
}
async function runAI() {
  if (!S.photo) return;
  const ticket = {};
  S.ai = { state: 'busy', ticket };
  render();
  try {
    const r = await store.classify(S.photo.aiUrl, S.note);
    if (S.ai.ticket !== ticket) return;   // a newer photo replaced this one
    S.ai = { state: 'ok', ...r };
    S.cat = r.category; S.sev = r.severity;
  } catch (e) {
    if (S.ai.ticket !== ticket) return;
    console.warn('AI classification unavailable:', e.message);
    S.ai = { state: 'fail' };
  }
  render();
}

/* ---------------- toast ---------------- */
let toastTimer;
function toast(msg, bad) {
  S.toast = { msg, bad }; clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { S.toast = null; render(); }, bad ? 5000 : 2200);
  render();
}
async function write(fn, ok) {
  try { await fn(); if (ok) toast(ok); return true; } catch (e) { console.error(e); toast(T.saveErr + (e.message || e), true); return false; }
}

/* ---------------- shared bits ---------------- */
function header(title, sub, right) {
  return '<header class="fh"><div class="grow"><div class="ft">' + title + '</div>' + (sub ? '<div class="fs">' + esc(sub) + '</div>' : '') + '</div>' + langBtn() + (right || '') + '</header>';
}
// switch language, keeping the current screen (tent link etc.)
function langBtn() {
  return '<a class="flang" href="' + (LANG === 'ar' ? 'field-en' : 'field') + location.hash + '" lang="' + (LANG === 'ar' ? 'en' : 'ar') + '">' + (LANG === 'ar' ? 'EN' : 'ع') + '</a>';
}
function avatarBtn() {
  const init = S.role === 'inspector' ? 'RA' : (M.PEOPLE[S.me] || {}).init || '?';
  return '<button type="button" class="fav" data-act="tab" data-id="profile" aria-label="' + esc(T.profile) + '">' + init + '</button>';
}
function nav() {
  const items = S.role === 'inspector'
    ? [['report', IC.qr, T.report], ['mine', IC.list, T.mine], ['profile', IC.user, T.profile]]
    : [['dash', IC.home, T.dash], ['tents', IC.tents, T.tents], ['alerts', IC.bell, T.alerts], ['profile', IC.user, T.profile]];
  return '<nav class="fnav">' + items.map((n) => '<button type="button" data-act="tab" data-id="' + n[0] + '"' + (S.tab === n[0] && !S.issue && !S.req ? ' aria-current="page"' : '') + '>' + n[1] + '<span>' + esc(n[2]) + '</span></button>').join('') + '</nav>';
}
function slaLeft(i) { return M.issueDue(i) - now(); }
function clock(ms) {
  const neg = ms < 0, s = Math.floor(Math.abs(ms) / 1000);
  const p = (n) => String(n).padStart(2, '0');
  return (neg ? '−' : '') + p(Math.floor(s / 3600)) + ':' + p(Math.floor(s / 60) % 60) + ':' + p(s % 60);
}
const clockSpan = (i, cls) => '<span class="clk' + (cls ? ' ' + cls : '') + (slaLeft(i) < 0 ? ' late' : '') + '" data-due="' + M.issueDue(i) + '" dir="ltr">' + clock(slaLeft(i)) + '</span>';

/* ================= INSPECTOR ================= */
function campsFor(zone, sector) { return M.sectorCamps(D(), zone, sector); }
function manualSheet() {
  const f = S.mf;
  const opt = (v, l, cur) => '<option value="' + v + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + esc(l) + '</option>';
  return '<div class="sheet-bg" data-act="closeSheet"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="mt"><h2 id="mt">' + esc(T.manual) + '</h2>' +
    '<label class="f">' + esc(T.zone) + '<select data-change="mfZone">' + M.ZONES.map((z) => opt(z, L.zones[z], f.zone)).join('') + '</select></label>' +
    '<label class="f">' + esc(T.sector) + '<select data-change="mfSector">' + M.SECTOR_ORDER.map((s) => opt(s, L.sectors[s], f.sector)).join('') + '</select></label>' +
    '<label class="f">' + esc(T.camp) + '<select data-change="mfCamp">' + campsFor(f.zone, f.sector).map((c) => opt(c.no, L.camp(c.no), f.camp)).join('') + '</select></label>' +
    '<label class="f">' + esc(T.tent) + '<input type="number" inputmode="numeric" id="mf-tent" min="1" max="999" data-mf="tent" value="' + esc(f.tent) + '" placeholder="104"></label>' +
    (f.err ? '<span class="err">' + esc(f.err) + '</span>' : '') +
    '<button type="button" class="fbtn solid" data-act="mfOk">' + esc(T.confirmTent) + '</button><button type="button" class="fbtn ghost" data-act="closeSheet">' + esc(T.cancel) + '</button></div>';
}
function scanScreen() {
  const body = '<section class="scan"><h1>' + IC.qr + esc(T.scanTitle) + '</h1><p>' + esc(T.scanSub) + '</p>' +
    '<div class="viewfinder"><span class="c tl"></span><span class="c tr"></span><span class="c bl"></span><span class="c br"></span>' +
    (S.scan.on ? '<div id="qr-slot" class="qrslot"></div><span class="laser"></span>' : '<div class="qrph">' + sv('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>', 120, 1.2) + '</div>') + '</div>' +
    (canScan() ? '<button type="button" class="fbtn solid" data-act="' + (S.scan.on ? 'stopScan' : 'startScan') + '">' + IC.cam + esc(S.scan.on ? T.stopCam : T.startCam) + '</button>' : '<p class="hint">' + esc(T.noScanner) + '</p>') +
    (S.scan.msg ? '<p class="err">' + esc(S.scan.msg) + '</p>' : '') + '</section>' +
    '<button type="button" class="fbtn ghost" data-act="openManual">' + IC.kbd + esc(T.manual) + '</button>';
  return header(esc(T.app).replace('QMS', '<span class="acc">QMS</span>'), T.fieldInsp, avatarBtn()) + '<main class="fm">' + body + '</main>' + (S.manual ? manualSheet() : '');
}
function captureScreen() {
  const l = S.loc;
  const aiBox = () => {
    const sel = (key, list, labels, cur) => '<select data-change="' + key + '" aria-label="' + esc(key === 'cat' ? T.category : T.severity) + '"><option value="">—</option>' + list.map((v) => '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + esc(labels[v]) + '</option>').join('') + '</select>';
    let head = '';
    if (S.ai.state === 'busy') head = '<span class="spin" aria-hidden="true"></span>' + esc(T.aiBusy);
    else if (S.ai.state === 'ok') head = esc(T.aiConf(Math.round((S.ai.confidence || 0) * 100)) + ' · ' + T.by(/llava/i.test(S.ai.model || '') ? 'LLaVA' : 'Llama 3.2 Vision'));
    else if (S.ai.state === 'fail') head = esc(T.aiFail);
    else head = esc(T.aiNone);
    return '<section class="aicard" aria-live="polite"><div class="ait">' + IC.spark + esc(T.aiTitle) + '</div><div class="ais' + (S.ai.state === 'fail' ? ' warn' : '') + '">' + head + '</div>' +
      (S.ai.state === 'ok' && tx(S.ai.title) ? '<div class="aitl">' + esc(tx(S.ai.title)) + '</div>' : '') +
      '<div class="aig"><label class="f">' + esc(T.category) + '<span class="aiv">' + (S.cat ? '<span class="cicon">' + (CAT_ICON[S.cat] || '') + '</span>' : '') + sel('cat', M.CATS, L.cat, S.cat) + '</span></label>' +
      '<label class="f">' + esc(T.severity) + '<span class="aiv">' + (S.sev ? sevIcon(S.sev) : '') + sel('sev', ['critical', 'high', 'medium'], L.sev, S.sev) + '</span></label></div></section>';
  };
  const ph = S.photo
    ? '<div class="shot"><img src="' + esc(S.photo.preview) + '" alt=""><label class="shut small" aria-label="' + esc(T.retake) + '">' + IC.cam + '<input type="file" accept="image/*" capture="environment" class="sr" data-photo="1"></label></div>'
    : '<div class="shot empty"><label class="gal" aria-label="' + esc(T.fromGallery) + '">' + IC.img + '<input type="file" accept="image/*" class="sr" data-photo="1"></label>' +
      '<label class="shut" aria-label="' + esc(T.takePhoto) + '"><span></span><input type="file" accept="image/*" capture="environment" class="sr" data-photo="1"></label><span class="flash">' + IC.flash + '</span><span class="phint">' + esc(T.photoHint) + '</span></div>';
  return '<header class="fh"><button type="button" class="ib" data-act="unlock" aria-label="' + esc(T.back) + '">' + IC.back + '</button><div class="grow ft row1">' + '<span class="acc">' + IC.pin + '</span>' + esc(T.locked(l.camp, t3(l.tent))) + '</div>' + langBtn() + avatarBtn() + '</header>' +
    '<main class="fm withcta"><div class="loc">' + esc(L.zones[l.zone] + ' › ' + L.sectors[l.sector] + ' › ' + L.camp(l.camp) + ' › ' + L.tentL(t3(l.tent))) + '</div>' + ph + aiBox() +
    '<label class="f">' + esc(T.note) + '<textarea id="note" data-model="note" rows="2" placeholder="' + esc(T.notePh) + '">' + esc(S.note) + '</textarea></label>' +
    (S.err ? '<p class="err" role="alert">' + esc(S.err) + '</p>' : '') + '</main>' +
    '<div class="fcta"><button type="button" class="fbtn solid big" data-act="dispatch"' + (S.busy || S.ai.state === 'busy' ? ' disabled' : '') + '>' + IC.send + esc(S.busy ? T.dispatching : T.dispatch) + '</button></div>';
}
function sentScreen() {
  const i = D().issues[S.sent];
  if (!i) return captureScreen();
  return header(esc(T.app), T.fieldInsp, avatarBtn()) + '<main class="fm center"><div class="okring">' + sv('<path d="m5 12 5 5 9-10"/>', 42, 3) + '</div><h1>' + esc(T.sent) + '</h1>' +
    '<div class="card stack"><div class="row between"><strong><bdi dir="ltr">#' + i.id + '</bdi></strong>' + sevIcon(i.sev) + '</div><div class="ttl">' + esc(tx(i.title)) + '</div><div class="muted">' + esc(L.loc(L.zones[i.zone], L.sectors[i.sector], i.camp, t3(i.tent))) + '</div>' +
    '<div class="row"><span class="av">' + esc(M.PEOPLE[i.owner].init) + '</span>' + esc(T.sentTo(pn(i.owner) + ' · ' + L.proles[M.PEOPLE[i.owner].role])) + '</div><div class="muted">' + esc(T.sentSla(i.slaH)) + '</div></div>' +
    '<button type="button" class="fbtn solid" data-act="again">' + esc(T.another) + '</button><button type="button" class="fbtn ghost" data-act="unlock">' + IC.qr + esc(T.newTent) + '</button></main>';
}
function statusPill(i) {
  if (i.status === 'closed') return '<span class="pill ok">' + esc(T.closedL) + '</span>';
  if (i.blocked) return '<span class="pill bad">' + esc(L.tst.blocked) + '</span>';
  return '<span class="pill">' + esc(L.istatus[i.status]) + '</span>';
}
function mineScreen() {
  const list = Object.values(D().issues).filter((i) => i.source === 'field').sort((a, b) => b.createdAt - a.createdAt);
  return header(esc(T.mine), T.fieldInsp, avatarBtn()) + '<main class="fm">' + (list.length ? list.map((i) => '<button type="button" class="alert" data-act="openIssue" data-id="' + i.id + '"><span class="tno ' + i.sev + '"><small>' + esc(T.tentWord) + '</small>' + t3(i.tent) + '</span><span class="grow stack0"><strong>' + esc(tx(i.title)) + '</strong><span class="muted small">' + esc(L.camp(i.camp) + ' · ' + L.sectors[i.sector] + ' · ' + pn(i.owner)) + '</span></span>' + statusPill(i) + '</button>').join('') : '<p class="muted center">' + esc(T.noMine) + '</p>') + '</main>';
}

/* ================= CAMP STAFF ================= */
function myAlerts() {
  return Object.values(D().issues).filter((i) => i.owner === S.me && i.status !== 'closed').sort((a, b) => slaLeft(a) - slaLeft(b));
}
function alertsScreen() {
  const all = myAlerts();
  const list = all.filter((i) => S.alertF === 'all' || i.sev === S.alertF);
  const tabs = [['all', T.all], ['critical', L.sev.critical], ['high', L.sev.high], ['medium', L.sev.medium]];
  const per = M.PEOPLE[S.me] || {};
  const first = list[0];
  const statusIc = (i) => (i.status === 'progress' ? '<span class="sti prog" title="' + esc(T.inProg) + '">' + IC.clock + '</span>' : i.owner ? '<span class="sti" title="' + esc(T.assigned) + '">' + IC.target + '</span>' : '<span class="sti" title="' + esc(L.unassigned) + '">' + IC.user + '</span>');
  return '<header class="fh"><span class="fav big">' + esc(per.init || '?') + '</span><div class="grow"><div class="ft">' + esc(pn(S.me) + ' · ' + L.proles[per.role]) + '</div><div class="fs">' + esc(T.alertsSub) + '</div></div>' + langBtn() + '<span class="bellw">' + IC.bell + (all.length || M.ticketsFor(D(), S.me).length ? '<i></i>' : '') + '</span></header>' +
    '<div class="ftabs" role="tablist">' + tabs.map((t) => '<button type="button" role="tab" aria-selected="' + (S.alertF === t[0]) + '" data-act="alertF" data-id="' + t[0] + '">' + esc(t[1]) + '</button>').join('') + '</div>' +
    '<main class="fm">' + (list.length ? '' : '<p class="muted center">' + esc(T.noAlerts) + '</p>') +
    (first ? '<button type="button" class="hero ' + first.sev + '" data-act="openIssue" data-id="' + first.id + '">' + (first.photo ? '<img src="' + esc(first.photo) + '" alt="">' : '') +
      '<span class="grow stack0"><small>' + esc(T.tentWord) + '</small><span class="hno">' + t3(first.tent) + '</span><span class="row1"><span class="cicon">' + (CAT_ICON[first.cat] || '') + '</span>' + esc(tx(first.title)) + '</span></span>' + sevIcon(first.sev) +
      '<span class="herosla">' + IC.clock + esc(T.sla) + ': ' + clockSpan(first, 'xl') + '<em>' + esc(slaLeft(first) < 0 ? T.overdue : T.remaining) + '</em></span></button>' : '') +
    list.slice(1).map((i) => '<button type="button" class="alert" data-act="openIssue" data-id="' + i.id + '"><span class="tno ' + i.sev + '"><small>' + esc(T.tentWord) + '</small>' + t3(i.tent) + '</span>' +
      '<span class="grow stack0"><span class="row1">' + sevIcon(i.sev) + '<strong>' + esc(tx(i.title)) + '</strong></span><span class="muted small row1">' + IC.pin + esc(L.camp(i.camp)) + '</span></span>' +
      '<span class="stack0 end">' + statusIc(i) + clockSpan(i) + '</span></button>').join('') + reqList() + '</main>';
}
function reqList() {
  const reqs = M.ticketsFor(D(), S.me).sort((a, b) => a.createdAt - b.createdAt);
  if (!reqs.length) return '';
  return '<h2 class="sect">' + esc(T.reqs) + ' <span class="pill">' + reqs.length + '</span></h2>' + reqs.map((t) => {
    const txt = t.lang !== LANG && t.msgs[0].tr && t.msgs[0].tr[LANG] ? t.msgs[0].tr[LANG] : t.msgs[0].text;
    return '<button type="button" class="alert" data-act="openReq" data-id="' + t.id + '"><span class="tno ' + (t.prio === 'high' ? 'critical' : t.prio === 'medium' ? 'high' : 'medium') + '"><small>' + esc(T.tentWord) + '</small>' + t3(t.tent) + '</span>' +
      '<span class="grow stack0"><strong dir="auto">' + esc(txt) + '</strong><span class="muted small">' + esc(t.id + ' · ' + L.camp(t.camp) + ' · ' + L.tcat[t.cat]) + '</span></span><span class="small muted">' + esc(L.dur(M.durParts(now() - t.createdAt))) + '</span></button>';
  }).join('');
}
function reqScreen() {
  const t = D().tickets[S.req];
  if (!t) { S.req = null; return screen(); }
  const mine = t.status !== 'resolved' && M.tierOwner(t, t.tier || 'manager') === S.me;
  const m = t.msgs[0];
  const trTxt = t.lang !== LANG && m.tr && m.tr[LANG] ? m.tr[LANG] : '';
  const nxt = L.tierName[M.nextTier(t.tier || 'manager')];
  return '<header class="fh"><button type="button" class="ib" data-act="closeReq" aria-label="' + esc(T.back) + '">' + IC.back + '</button><div class="grow ft"><bdi dir="ltr">' + esc(t.id) + '</bdi></div><span class="pill">' + esc(L.tcat[t.cat]) + '</span></header>' +
    '<main class="fm' + (mine ? ' withcta' : '') + '"><div class="muted small">' + esc(L.camp(t.camp) + ' › ' + L.tentL('#' + t3(t.tent)) + ' · ' + L.langs[t.lang]) + ' · <span dir="ltr">' + esc(t.phone) + '</span></div>' +
    '<section class="notes"><p dir="auto" style="font-size:18px">' + esc(m.text) + '</p>' + (trTxt ? '<div class="muted small row1">' + IC.spark + esc(T.translated) + '</div><p dir="auto">' + esc(trTxt) + '</p>' : '') + '</section>' +
    ((t.chain || []).length ? '<h2 class="sect">' + esc(T.prevBlocks) + '</h2>' + t.chain.map((c) => '<div class="blk">' + IC.ban + '<span><strong>' + esc(L.tierName[c.tier] + ' · ' + pn(c.by)) + '</strong><br>' + esc(tx(c.reason)) + '</span></div>').join('') : '') +
    (t.status === 'resolved' ? '<div class="card">' + esc(L.tstat.resolved) + '</div>' : '') +
    (mine ? '<label class="f">' + esc(T.resolveNote) + '<textarea id="rnote" rows="2" data-rnote="1">' + esc(S.rnote) + '</textarea></label>' : '') + '</main>' +
    (mine ? '<div class="fcta stack"><button type="button" class="fbtn green" data-act="reqResolve">' + IC.check + esc(T.resolve) + '</button><button type="button" class="fbtn danger" data-act="reqEsc">' + IC.ban + esc(T.escTo(nxt)) + '</button></div>' : '') +
    (S.esc ? escSheet(nxt) : '');
}
function escSheet(nxt) {
  return '<div class="sheet-bg" data-act="closeEsc"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="et"><h2 id="et" class="row1">' + IC.ban + esc(T.escTitle) + '</h2><p class="muted">' + esc(T.escSub(nxt)) + '</p>' +
    '<label class="f">' + esc(T.blockLabel) + '<textarea id="esc-reason" rows="4" data-esc="1" placeholder="' + esc(T.blockPh) + '">' + esc(S.esc.reason) + '</textarea></label>' +
    (S.esc.err ? '<span class="err row1">' + IC.tri + esc(T.blockReq) + '</span>' : '') +
    '<button type="button" class="fbtn dangerSolid" data-act="confirmEsc">' + IC.shield + esc(T.escConfirm(nxt)) + '</button><button type="button" class="fbtn ghost" data-act="closeEsc">' + esc(T.cancel) + '</button></div>';
}
async function reqDecide(kind) {
  const t = D().tickets[S.req];
  if (!t) return;
  const tier = t.tier || 'manager', at = now(), by = S.me;
  if (kind === 'block') {
    const reason = S.esc.reason.trim();
    if (!reason) { S.esc.err = true; return render(); }
    const nxt = M.nextTier(tier);
    S.esc = null;
    await write(async () => {
      await store.push('tickets', t.id, 'chain', { tier, by, reason, at });
      await store.push('tickets', t.id, 'msgs', { from: 'system', text: { en: STR.en.sys.esc(STR.en.tierName[nxt]), ar: STR.ar.sys.esc(STR.ar.tierName[nxt]) }, at, by });
      await store.update('tickets', t.id, { tier: nxt, updatedAt: at });
    }, T.saved);
  } else {
    const note = S.rnote.trim();
    await write(async () => {
      await store.push('tickets', t.id, 'msgs', { from: 'system', text: { en: STR.en.sys.status(STR.en.tstat.resolved), ar: STR.ar.sys.status(STR.ar.tstat.resolved) }, at, by });
      await store.update('tickets', t.id, { status: 'resolved', resolved: { tier, by, at, note }, updatedAt: at });
    }, T.saved);
  }
  S.req = null; S.rnote = ''; render();
}
function issueScreen() {
  const i = D().issues[S.issue];
  if (!i) { S.issue = null; return screen(); }
  const isMine = S.role === 'staff' && i.owner === S.me && i.status !== 'closed';
  const reporter = i.source === 'field' ? 'QMS' : (i.log && i.log[0] && i.log[0].by) || 'AI';
  let actions = '';
  if (isMine) {
    actions = '<div class="fcta stack"><div class="row2">' +
      (i.status !== 'progress' ? '<button type="button" class="fbtn solid" data-act="setProgress">' + IC.clock + esc(T.setProgress) + '</button>' : '') +
      '<button type="button" class="fbtn green" data-act="markDone">' + IC.check + esc(T.markDone) + '</button></div>' +
      '<button type="button" class="fbtn danger" data-act="openBlock">' + IC.ban + esc(T.markBlocked) + '</button></div>';
  }
  const body = '<header class="fh"><button type="button" class="ib" data-act="closeIssue" aria-label="' + esc(T.back) + '">' + IC.back + '</button><div class="grow ft">#' + esc(i.id) + '</div>' +
    (i.status !== 'closed' ? '<span class="hsla' + (slaLeft(i) < 0 ? ' late' : '') + '">' + IC.clock + esc(T.sla) + ' ' + clockSpan(i) + '</span>' : statusPill(i)) + '</header>' +
    '<main class="fm' + (isMine ? ' withcta' : '') + '">' + (i.photo ? '<div class="dphoto"><img src="' + esc(i.photo) + '" alt="' + esc(tx(i.title)) + '"></div>' : '') +
    '<div class="row between top"><h1 class="dt"><span class="cicon">' + (CAT_ICON[i.cat] || '') + '</span>' + esc(tx(i.title)) + '</h1><span class="row1 sevt ' + i.sev + '">' + sevIcon(i.sev) + esc(L.sev[i.sev]) + '</span></div>' +
    '<div class="meta row"><span class="row1">' + IC.pin + esc(L.camp(i.camp) + ' › ' + L.tentL('#' + t3(i.tent))) + '</span><span class="row1">' + IC.tag + esc(L.cat[i.cat]) + '</span>' + (i.ai ? '<span class="row1 acc">' + IC.spark + Math.round(i.ai * 100) + '%</span>' : '') + '</div>' +
    '<div class="muted small">' + esc(L.zones[i.zone] + ' › ' + L.sectors[i.sector]) + ' · ' + statusPill(i) + (i.owner ? ' · ' + esc(pn(i.owner)) : '') + '</div>' +
    (i.blocked ? '<div class="blk">' + IC.ban + '<span><strong>' + esc(T.blockedTo(pn(i.owner))) + '</strong><br>' + esc(i.blocked.reason) + '</span></div>' : '') +
    '<section class="notes"><div class="row between"><span class="nt">' + IC.lock + esc(T.fieldNotes) + '</span><span class="muted xs">' + esc(T.readOnly(pn(reporter))) + '</span></div><p dir="auto">' + esc(tx(i.desc) || T.noNotes) + '</p><span class="muted xs">' + esc(T.notesOneWay) + '</span></section>' +
    '</main>' + actions;
  return body + (S.block ? blockSheet() : '');
}
function blockSheet() {
  const b = S.block;
  return '<div class="sheet-bg" data-act="closeBlock"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="bt"><h2 id="bt" class="row1">' + IC.ban + esc(T.blockTitle) + '</h2><p class="muted">' + esc(T.blockSub) + '</p>' +
    '<label class="f">' + esc(T.blockLabel) + '<textarea id="block-reason" rows="4" data-block="1" placeholder="' + esc(T.blockPh) + '">' + esc(b.reason) + '</textarea></label>' +
    (b.err ? '<span class="err row1">' + IC.tri + esc(T.blockReq) + '</span>' : '') +
    '<button type="button" class="fbtn dangerSolid" data-act="confirmBlock">' + IC.shield + esc(T.confirmEsc) + '</button><button type="button" class="fbtn ghost" data-act="closeBlock">' + esc(T.cancel) + '</button></div>';
}
function dashScreen() {
  const mine = myAlerts();
  const today = M.dayKey(now());
  const done = Object.values(D().issues).filter((i) => i.status === 'closed' && (i.log || []).some((e) => e.by === S.me && e.ev === 'status:closed' && M.dayKey(e.at) === today)).length;
  const per = M.PEOPLE[S.me] || {};
  const stat = (n, l, c) => '<div class="stat ' + (c || '') + '"><b>' + n + '</b><span>' + esc(l) + '</span></div>';
  return '<header class="fh"><span class="fav big">' + esc(per.init || '?') + '</span><div class="grow"><div class="ft">' + esc(pn(S.me)) + '</div><div class="fs">' + esc(L.proles[per.role] || '') + '</div></div>' + langBtn() + '</header><main class="fm">' +
    '<div class="stats">' + stat(mine.length, T.statOpen) + stat(mine.filter((i) => i.sev === 'critical').length, T.statCrit, 'r') + stat(mine.filter((i) => slaLeft(i) < 0).length, T.statLate, 'a') + stat(done, T.statDone, 'g') + stat(M.ticketsFor(D(), S.me).length, T.statReqs) + '</div>' +
    mine.slice(0, 3).map((i) => '<button type="button" class="alert" data-act="openIssue" data-id="' + i.id + '"><span class="tno ' + i.sev + '"><small>' + esc(T.tentWord) + '</small>' + t3(i.tent) + '</span><span class="grow stack0"><strong>' + esc(tx(i.title)) + '</strong><span class="muted small">' + esc(L.camp(i.camp)) + '</span></span>' + clockSpan(i) + '</button>').join('') +
    '<a class="fbtn ghost" href="' + (LANG === 'ar' ? './' : 'en') + '">' + esc(T.cmdCenter) + '</a></main>';
}
function tentsScreen() {
  const camps = Object.values(D().camps).filter((c) => M.campManager(c.no) === S.me).sort((a, b) => a.zone.localeCompare(b.zone) || M.SECTOR_ORDER.indexOf(a.sector) - M.SECTOR_ORDER.indexOf(b.sector) || a.no - b.no);
  const open = Object.values(D().issues).filter((i) => i.status !== 'closed');
  return header(esc(T.tents), camps.length ? T.campsOf(camps.length) : '', avatarBtn()) + '<main class="fm">' +
    (camps.length ? camps.map((c) => {
      const st = M.campStats(c), n = open.filter((i) => i.zone === c.zone && i.sector === c.sector && i.camp === c.no).length;
      return '<div class="card row between"><span class="stack0"><strong>' + esc(L.camp(c.no)) + '</strong><span class="muted small">' + esc(L.zones[c.zone] + ' › ' + L.sectors[c.sector] + ' · ' + L.tentsN(c.tentCount)) + '</span></span><span class="stack0 end"><b class="pct">' + Math.round(st.pct) + '%</b>' + (n ? '<span class="pill bad">' + esc(T.openIssues(n)) + '</span>' : '') + '</span></div>';
    }).join('') : '<p class="muted center">' + esc(T.noCamps) + '</p>') + '</main>';
}
function profileScreen() {
  const st = store.mode === 'local' ? 'local' : store.status;
  return header(esc(T.profile), '', '') + '<main class="fm"><div class="card stack">' +
    '<label class="f">' + esc(T.roleL) + '<select data-change="role"><option value="inspector"' + (S.role === 'inspector' ? ' selected' : '') + '>' + esc(T.roleInsp) + '</option><option value="staff"' + (S.role === 'staff' ? ' selected' : '') + '>' + esc(T.roleStaff) + '</option></select></label>' +
    (S.role === 'staff' ? '<label class="f">' + esc(T.personL) + '<select data-change="person">' + Object.keys(M.PEOPLE).map((p) => '<option value="' + p + '"' + (S.me === p ? ' selected' : '') + '>' + esc(pn(p) + ' · ' + L.proles[M.PEOPLE[p].role]) + '</option>').join('') + '</select></label>' : '') +
    '</div><div class="card stack small"><div class="row between"><span class="muted">' + esc(L.lang) + '</span><a href="' + (LANG === 'ar' ? 'field-en' : 'field') + location.hash + '">' + esc(L.otherLang) + '</a></div>' +
    '<div class="row between"><span class="muted">' + esc(T.storage) + '</span><span>' + esc(L.conn[st] || st) + '</span></div>' +
    '<div class="row between"><span class="muted">' + esc(T.aiL) + '</span><span' + (S.aiChk && S.aiChk.ready === false ? ' class="err"' : S.aiChk && S.aiChk.ready ? ' style="color:var(--green-t)"' : '') + '>' +
      esc(!S.aiChk ? '—' : S.aiChk.busy ? T.aiChecking : S.aiChk.ready ? T.aiReady : (store.mode !== 'cloudflare' ? T.aiLocal : T.aiOff)) + '</span></div>' +
    (S.aiChk && S.aiChk.detail ? '<div class="muted xs" dir="ltr" style="word-break:break-word">' + esc(S.aiChk.detail) + '</div>' : '') +
    '<button type="button" class="fbtn ghost" data-act="aiCheck"' + (S.aiChk && S.aiChk.busy ? ' disabled' : '') + '>' + IC.spark + esc(T.aiCheck) + '</button></div>' +
    '<a class="fbtn ghost" href="' + (LANG === 'ar' ? './' : 'en') + '">' + esc(T.cmdCenter) + '</a></main>';
}

/* ---------------- render ---------------- */
function screen() {
  if (S.req) return reqScreen();
  if (S.issue) return issueScreen();
  if (S.role === 'inspector') {
    if (S.tab === 'report') return S.sent ? sentScreen() : S.loc ? captureScreen() : scanScreen();
    if (S.tab === 'mine') return mineScreen();
    return profileScreen();
  }
  if (S.tab === 'dash') return dashScreen();
  if (S.tab === 'tents') return tentsScreen();
  if (S.tab === 'profile') return profileScreen();
  return alertsScreen();
}
function render() {
  const app = document.getElementById('app');
  const a = document.activeElement, fid = a && a.id, sel = a && typeof a.selectionStart === 'number' ? [a.selectionStart, a.selectionEnd] : null;
  let html;
  if (S.loadErr) html = '<main class="fm center"><p class="err">' + esc(T.loadErr + S.loadErr) + '</p></main>';
  else if (!S.ready) html = '<main class="fm center"><span class="spin big" aria-hidden="true"></span><p class="muted">' + esc(T.loading) + '</p></main>';
  else html = screen() + nav();
  app.innerHTML = html + (S.toast ? '<div class="ftoast' + (S.toast.bad ? ' bad' : '') + '" role="status">' + esc(S.toast.msg) + '</div>' : '');
  // Bind the photo inputs directly: if a background refresh replaces the page while the camera
  // is open, the old input still delivers the photo.
  app.querySelectorAll('input[type=file][data-photo]').forEach((el) => { el.onchange = () => onPhoto(el.files && el.files[0]); });
  const slot = document.getElementById('qr-slot');
  if (slot && video) { slot.appendChild(video); video.play().catch(() => {}); }
  if (fid) { const el = document.getElementById(fid); if (el) { el.focus({ preventScroll: true }); if (sel && el.setSelectionRange) try { el.setSelectionRange(sel[0], sel[1]); } catch (e) { /* not text */ } } }
}
// SLA clocks tick every second without re-rendering the page
setInterval(() => {
  document.querySelectorAll('[data-due]').forEach((el) => {
    const left = +el.dataset.due - now();
    el.textContent = clock(left);
    el.classList.toggle('late', left < 0);
  });
}, 1000);

/* ---------------- actions ---------------- */
function lockTent(loc) {
  S.loc = loc; S.manual = false; S.sent = null; S.photo = null; S.ai = { state: 'idle' }; S.cat = ''; S.sev = ''; S.note = ''; S.err = '';
  history.replaceState(null, '', '#t=' + loc.zone + '-' + loc.sector + '-' + String(loc.camp).padStart(2, '0') + '-' + loc.tent);
  render();
}
function issueLog(ev) { return { at: now(), by: S.role === 'inspector' ? 'QMS' : S.me, ev }; }
async function dispatch() {
  if (!S.photo && !S.note.trim()) { S.err = T.needSome; return render(); }
  if (!S.cat || !S.sev) { S.err = T.aiFail; return render(); }
  S.busy = true; S.err = ''; render();
  const l = S.loc;
  let photo = '';
  try { if (S.photo) photo = await store.uploadPhoto(S.photo.blob, S.photo.dataUrl); }
  catch (e) { S.busy = false; toast(T.saveErr + e.message, true); return; }
  const id = M.nextId(D().issues, 'QMS-', 4), t0 = now(), owner = M.campManager(l.camp);
  const note = S.note.trim();
  const aiTitle = S.ai.state === 'ok' && S.ai.title && (S.ai.title.en || S.ai.title.ar) && S.cat === S.ai.category ? S.ai.title : null;
  const doc = {
    id, title: aiTitle ? { en: aiTitle.en || STR.en.cat[S.cat], ar: aiTitle.ar || STR.ar.cat[S.cat] } : { en: STR.en.cat[S.cat], ar: STR.ar.cat[S.cat] },
    desc: note ? { en: note, ar: note } : (S.ai.notes ? { en: S.ai.notes, ar: S.ai.notes } : ''),
    cat: S.cat, sev: S.sev, status: 'assigned', zone: l.zone, sector: l.sector, camp: l.camp, tent: l.tent, owner, photo,
    ai: S.ai.state === 'ok' ? Math.round(S.ai.confidence * 100) / 100 : 0, source: 'field', slaH: M.ISSUE_SLA_H[S.sev], blocked: null,
    createdAt: t0, updatedAt: t0, log: [issueLog('created'), { at: t0, by: 'AI', ev: 'owner:' + owner }]
  };
  // the report also becomes a task on Task Management, assigned to the same manager
  const ok = await write(() => store.setMany([{ col: 'issues', id, doc }, { col: 'tasks', id: taskIdFor(id), doc: taskFromIssue(doc) }]));
  S.busy = false;
  if (ok) { S.sent = id; if (S.photo) URL.revokeObjectURL(S.photo.preview); S.photo = null; }
  render();
}
async function checkAI() {
  if (store.mode !== 'cloudflare') { S.aiChk = { ready: false }; return render(); }
  S.aiChk = { busy: true }; render();
  try {
    const j = await (await fetch('/api/ai', { cache: 'no-store' })).json();
    S.aiChk = { ready: !!j.ready, detail: j.ready ? (j.model || '') : [j.main, j.workersAi, j.error].filter(Boolean).join(' · ') };
  } catch (e) { S.aiChk = { ready: false, detail: e.message }; }
  render();
}
async function setStatus(status) {
  const i = D().issues[S.issue];
  if (!i) return;
  const patch = { status, updatedAt: now(), log: (i.log || []).concat([issueLog('status:' + status)]) };
  if (status === 'closed') patch.blocked = null;
  await write(async () => { await store.update('issues', i.id, patch); await syncTaskOfIssue(store, i.id, S.me); }, T.saved);
}
async function confirmBlock() {
  const i = D().issues[S.issue], b = S.block;
  if (!b.reason.trim()) { b.err = true; return render(); }
  const sup = M.supervisorFor(i.camp);
  S.block = null;
  await write(() => store.update('issues', i.id, {
    status: 'progress', owner: sup, blocked: { reason: b.reason.trim(), at: now(), by: S.me, from: i.owner }, updatedAt: now(),
    log: (i.log || []).concat([issueLog('blocked'), issueLog('owner:' + sup)])
  }).then(() => syncTaskOfIssue(store, i.id, S.me)), T.saved);
  S.issue = null; render();
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const a = el.dataset.act, id = el.dataset.id;
  switch (a) {
    case 'tab': stopScan(); S.tab = id; S.issue = null; S.req = null; break;
    case 'startScan': startScan(); return;
    case 'stopScan': stopScan(); break;
    case 'openManual': { stopScan(); const c = (S.loc || { zone: 'arafat', sector: 'TR', camp: 1, tent: '' }); S.mf = { zone: c.zone, sector: c.sector, camp: c.camp, tent: c.tent, err: '' }; S.manual = true; break; }
    case 'closeSheet': S.manual = false; break;
    case 'mfOk': {
      const t = parseInt(S.mf.tent, 10);
      if (!(t >= 1 && t <= 999)) { S.mf.err = T.tentErr; break; }
      lockTent({ zone: S.mf.zone, sector: S.mf.sector, camp: +S.mf.camp, tent: t }); return;
    }
    case 'unlock': S.loc = null; S.sent = null; history.replaceState(null, '', location.pathname); break;
    case 'again': lockTent(S.loc); return;
    case 'dispatch': dispatch(); return;
    case 'aiCheck': checkAI(); return;
    case 'openReq': S.req = id; S.esc = null; S.rnote = ''; window.scrollTo(0, 0); break;
    case 'closeReq': S.req = null; S.esc = null; break;
    case 'reqResolve': reqDecide('resolve'); return;
    case 'reqEsc': S.esc = { reason: '', err: false }; break;
    case 'closeEsc': S.esc = null; break;
    case 'confirmEsc': reqDecide('block'); return;
    case 'alertF': S.alertF = id; break;
    case 'openIssue': S.issue = id; S.block = null; window.scrollTo(0, 0); break;
    case 'closeIssue': S.issue = null; S.block = null; break;
    case 'setProgress': setStatus('progress'); return;
    case 'markDone': setStatus('closed').then(() => { S.issue = null; render(); }); return;
    case 'openBlock': S.block = { reason: '', err: false }; break;
    case 'closeBlock': S.block = null; break;
    case 'confirmBlock': confirmBlock(); return;
    default: return;
  }
  render();
});
document.addEventListener('change', (e) => {
  const el = e.target, k = el.dataset && el.dataset.change;
  if (!k) return;
  if (k === 'cat') S.cat = el.value;
  else if (k === 'sev') S.sev = el.value;
  else if (k === 'mfZone') { S.mf.zone = el.value; S.mf.camp = (campsFor(S.mf.zone, S.mf.sector)[0] || {}).no || 1; }
  else if (k === 'mfSector') { S.mf.sector = el.value; S.mf.camp = (campsFor(S.mf.zone, S.mf.sector)[0] || {}).no || 1; }
  else if (k === 'mfCamp') S.mf.camp = +el.value;
  else if (k === 'role') { S.role = el.value; ls.set('hajj360-field-role', S.role); S.tab = 'profile'; S.issue = null; stopScan(); }
  else if (k === 'person') { S.me = el.value; ls.set('hajj360-field-person', S.me); }
  render();
});
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.model === 'note') S.note = el.value;
  else if (el.dataset.mf) S.mf[el.dataset.mf] = el.value;
  else if (el.dataset.rnote) S.rnote = el.value;
  else if (el.dataset.esc && S.esc) { S.esc.reason = el.value; if (S.esc.err && el.value.trim()) { S.esc.err = false; render(); } }
  else if (el.dataset.block && S.block) { S.block.reason = el.value; if (S.block.err && el.value.trim()) { S.block.err = false; render(); } }
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (S.esc) S.esc = null; else if (S.req) S.req = null; else if (S.block) S.block = null; else if (S.manual) S.manual = false; else if (S.issue) S.issue = null; else return;
  render();
});
function fromHash() {
  const h = decodeURIComponent(location.hash || '');
  const loc = parseTentCode(h);
  const iss = h.match(/issue=(QMS-\d+)/);
  if (iss) { S.issue = iss[1]; return; }
  if (loc) { S.role = 'inspector'; S.tab = 'report'; S.loc = loc; S.sent = null; }
}
window.addEventListener('hashchange', () => { fromHash(); render(); });
window.addEventListener('pagehide', stopScan);

let raf = 0;
(async function boot() {
  fromHash();
  render();
  try { await store.init(() => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(); }); }); S.ready = true; ensureIssueTasks(store).catch(() => {}); }
  catch (e) { console.error(e); S.loadErr = (e && (e.code || e.message)) || String(e); }
  render();
})();
