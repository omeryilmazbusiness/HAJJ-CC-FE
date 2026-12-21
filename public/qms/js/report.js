// HAJJ 360 · public problem report (scan → pick → capture → review → send)
import { icon, TINT, esc } from './icons.js';
// served under /qms on the shared Worker
const B = location.pathname.startsWith('/qms') ? '/qms' : '';

const STR = {
  en: { title: 'Report a problem', others: 'Others', othersTitle: 'Others', othersSub: 'Tell us what the problem is, then add a photo or a short video.', pname: 'Problem name', pnamePh: 'e.g. Broken tent zipper', quick: 'Quick suggestions', cont: 'Continue to camera',
    photo: 'Photo', video: 'Video 10s', center: 'Center the problem in the frame', looks: 'Looks good?', problem: 'Problem', note: 'Add a note (optional)', retake: 'Retake', send: 'Send report', sending: 'Sending…',
    thanks: 'Thank you', thanksSub: 'Your report is on its way. A manager will review it soon.', ref: 'Ref', received: 'Report received', check: 'Photo check', sent: 'Sent to the camp manager', another: 'Report another problem',
    camOff: 'Camera is off', camOffSub: 'Allow camera access in your browser, or use your phone camera.', tryAgain: 'Try again', choose: 'Choose photo or video', close: 'Close', flash: 'Flash', flip: 'Switch camera', gallery: 'Choose from gallery', back: 'Back', shutter: 'Take photo', record: 'Record video', stop: 'Stop',
    errNotFound: 'This QR code is not recognised.', errGone: 'This QR tag is no longer active. Please use another tag nearby or tell a staff member.', errRate: 'Too many reports from this device. Please wait a minute and try again.', errGeneric: 'Something went wrong. Please try again.',
    errBot: 'The security check did not pass. Please try again.', errMedia: 'This photo or video could not be used. Please take a new one.', errLong: 'Videos can be up to 10 seconds.', errBig: 'This file is too large.', loading: 'Loading…', checkFail: 'Photo check failed',
    staffAs: 'Staff report as', staffApp: 'Open staff app', viewOnly: 'View only: your role cannot create reports.', openHere: 'Open issues here', lang: 'Language' },
  ar: { title: 'الإبلاغ عن مشكلة', others: 'أخرى', othersTitle: 'أخرى', othersSub: 'اكتب ما هي المشكلة، ثم أضف صورة أو فيديو قصيرًا.', pname: 'اسم المشكلة', pnamePh: 'مثال: سحّاب الخيمة مكسور', quick: 'اقتراحات سريعة', cont: 'المتابعة إلى الكاميرا',
    photo: 'صورة', video: 'فيديو 10 ث', center: 'ضع المشكلة في وسط الإطار', looks: 'هل تبدو جيدة؟', problem: 'المشكلة', note: 'أضف ملاحظة (اختياري)', retake: 'إعادة', send: 'إرسال البلاغ', sending: 'جارٍ الإرسال…',
    thanks: 'شكرًا لك', thanksSub: 'بلاغك في الطريق. سيراجعه أحد المدراء قريبًا.', ref: 'المرجع', received: 'تم استلام البلاغ', check: 'فحص الصورة', sent: 'أُرسل إلى مدير المخيم', another: 'الإبلاغ عن مشكلة أخرى',
    camOff: 'الكاميرا مغلقة', camOffSub: 'اسمح بالوصول إلى الكاميرا في المتصفح، أو استخدم كاميرا هاتفك.', tryAgain: 'حاول مجددًا', choose: 'اختر صورة أو فيديو', close: 'إغلاق', flash: 'الفلاش', flip: 'تبديل الكاميرا', gallery: 'اختر من المعرض', back: 'رجوع', shutter: 'التقاط صورة', record: 'تسجيل فيديو', stop: 'إيقاف',
    errNotFound: 'رمز QR هذا غير معروف.', errGone: 'هذا الرمز لم يعد مفعّلًا. استخدم رمزًا آخر قريبًا أو أخبر أحد الموظفين.', errRate: 'بلاغات كثيرة من هذا الجهاز. انتظر دقيقة ثم حاول مجددًا.', errGeneric: 'حدث خطأ. حاول مجددًا.',
    errBot: 'لم يجتز فحص الأمان. حاول مجددًا.', errMedia: 'لا يمكن استخدام هذه الصورة أو الفيديو. التقط واحدة جديدة.', errLong: 'الفيديو حتى 10 ثوانٍ فقط.', errBig: 'الملف كبير جدًا.', loading: 'جارٍ التحميل…', checkFail: 'فشل فحص الصورة',
    staffAs: 'بلاغ موظف باسم', staffApp: 'فتح تطبيق الموظفين', viewOnly: 'عرض فقط: دورك لا يسمح بإنشاء بلاغات.', openHere: 'بلاغات مفتوحة هنا', lang: 'اللغة' },
  tr: { title: 'Sorun bildir', others: 'Diğer', othersTitle: 'Diğer', othersSub: 'Sorunun ne olduğunu yazın, ardından bir fotoğraf veya kısa video ekleyin.', pname: 'Sorunun adı', pnamePh: 'örn. Çadır fermuarı bozuk', quick: 'Hızlı öneriler', cont: 'Kameraya devam et',
    photo: 'Fotoğraf', video: 'Video 10 sn', center: 'Sorunu çerçevenin ortasına alın', looks: 'İyi görünüyor mu?', problem: 'Sorun', note: 'Not ekleyin (isteğe bağlı)', retake: 'Tekrar çek', send: 'Bildirimi gönder', sending: 'Gönderiliyor…',
    thanks: 'Teşekkürler', thanksSub: 'Bildiriminiz yolda. Bir yönetici kısa süre içinde inceleyecek.', ref: 'Ref', received: 'Bildirim alındı', check: 'Fotoğraf kontrolü', sent: 'Kamp yöneticisine gönderildi', another: 'Başka bir sorun bildir',
    camOff: 'Kamera kapalı', camOffSub: 'Tarayıcıda kamera erişimine izin verin veya telefon kameranızı kullanın.', tryAgain: 'Tekrar dene', choose: 'Fotoğraf veya video seç', close: 'Kapat', flash: 'Flaş', flip: 'Kamerayı çevir', gallery: 'Galeriden seç', back: 'Geri', shutter: 'Fotoğraf çek', record: 'Video kaydet', stop: 'Durdur',
    errNotFound: 'Bu QR kodu tanınmadı.', errGone: 'Bu QR etiketi artık aktif değil. Yakındaki başka bir etiketi kullanın veya bir görevliye söyleyin.', errRate: 'Bu cihazdan çok fazla bildirim. Bir dakika bekleyip tekrar deneyin.', errGeneric: 'Bir sorun oluştu. Tekrar deneyin.',
    errBot: 'Güvenlik kontrolü geçilemedi. Tekrar deneyin.', errMedia: 'Bu fotoğraf veya video kullanılamıyor. Yenisini çekin.', errLong: 'Videolar en fazla 10 saniye olabilir.', errBig: 'Dosya çok büyük.', loading: 'Yükleniyor…', checkFail: 'Fotoğraf kontrolü başarısız',
    staffAs: 'Personel bildirimi:', staffApp: 'Personel uygulamasını aç', viewOnly: 'Yalnızca görüntüleme: rolünüz bildirim oluşturamaz.', openHere: 'Buradaki açık sorunlar', lang: 'Dil' }
};
const LANG_NAME = { en: 'English', ar: 'العربية', tr: 'Türkçe' };
const token = location.pathname.split('/').filter(Boolean).pop() || '';
let lang = (() => { try { const s = localStorage.getItem('qms.lang'); if (STR[s]) return s; } catch (e) {} const n = (navigator.language || 'en').slice(0, 2); return STR[n] ? n : 'en'; })();
let L = STR[lang];
// ?public forces the pilgrim view even on a phone where staff are signed in
const staffTok = new URLSearchParams(location.search).has('public') ? '' : (() => { try { return localStorage.getItem('qms.staff') || ''; } catch (e) { return ''; } })();
const S = { view: 'loading', data: null, choice: null, name: '', note: '', mode: 'photo', media: null, err: '', menu: false, sending: false, ref: null, track: null, steps: null, staff: null, idem: null, session: null };
const app = document.getElementById('app');
let stream = null, facing = 'environment', recorder = null, recTimer = null, recStart = 0, torch = false;

function setLang(l) { lang = l; L = STR[l]; try { localStorage.setItem('qms.lang', l); } catch (e) {} document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr'; S.menu = false; render(); }
const nm = (o) => (o && (o[lang] || o.en)) || '';
const problemName = () => S.choice ? nm(S.choice.name) : (L.others + ' · ' + S.name);
const problemIcon = () => (S.choice ? S.choice.icon : 'dots');

/* ---------- load ---------- */
async function load() {
  document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  try {
    if (staffTok) {
      const r = await fetch(B + '/api/place/' + encodeURIComponent(token), { headers: { authorization: 'Bearer ' + staffTok } });
      if (r.ok) {
        const d = await r.json();
        const me = await (await fetch(B + '/api/me', { headers: { authorization: 'Bearer ' + staffTok } })).json();
        S.staff = { me: me.me, canReport: d.canReport, open: d.open };
        S.data = { place: d.place, choices: d.choices, others: d.others };
        S.view = 'home'; return render();
      }
    }
    const r = await fetch(B + '/api/q/' + encodeURIComponent(token));
    if (!r.ok) { S.view = 'fatal'; S.err = r.status === 410 ? L.errGone : r.status === 429 ? L.errRate : r.status === 404 ? L.errNotFound : L.errGeneric; return render(); }
    S.data = await r.json();
    S.view = 'home';
  } catch (e) { S.view = 'fatal'; S.err = L.errGeneric; }
  render();
}

/* ---------- views ---------- */
function langBtn() {
  const other = lang === 'ar' ? 'English' : 'عربي';
  return '<button class="lang" data-a="menu" aria-expanded="' + S.menu + '" aria-label="' + esc(L.lang) + '">' + icon('globe', 20) + esc(other) + '</button>' +
    (S.menu ? '<div class="langmenu" role="menu">' + Object.keys(STR).map((k) => '<button role="menuitemradio" data-a="lang" data-v="' + k + '" aria-pressed="' + (k === lang) + '">' + LANG_NAME[k] + '</button>').join('') + '</div>' : '');
}
function home() {
  const d = S.data;
  const staffBar = S.staff ? '<div class="staff">' + icon('shield', 16) + '<span>' + esc(L.staffAs + ' ' + S.staff.me.name) + '</span><a href="' + B + '/#issues">' + esc(L.staffApp) + '</a></div>' +
    (S.staff.canReport ? '' : '<div class="err">' + esc(L.viewOnly) + '</div>') +
    (S.staff.open && S.staff.open.length ? '<div class="openlist">' + esc(L.openHere) + ': ' + S.staff.open.map((i) => '<a style="color:var(--cyan2)" href="' + B + '/#issue/' + esc(i.id) + '">' + esc(i.ref + ' · ' + nm(i.title)) + '</a>').join(', ') + '</div>' : '') : '';
  return '<main class="scr"><div class="brand"><i></i>HAJJ 360</div><div class="top"><div><h1>' + esc(L.title) + '</h1><div class="place">' + icon('tent', 20) + '<span>' + esc(nm(d.place.label)) + '</span></div></div>' + langBtn() + '</div>' + staffBar +
    '<div class="grid">' + d.choices.map((c) => '<button class="choice" data-a="pick" data-v="' + esc(c.id) + '"' + (S.staff && !S.staff.canReport ? ' disabled' : '') + '><span class="ico" style="background:' + (TINT[c.icon] || '#cbd5e1') + '22;color:' + (TINT[c.icon] || '#cbd5e1') + '">' + icon(c.icon, 30) + '</span>' + esc(nm(c.name)) + '</button>').join('') + '</div>' +
    '<button class="others" data-a="others"' + (S.staff && !S.staff.canReport ? ' disabled' : '') + '><span class="ico">' + icon('dots', 26) + '</span><span class="grow">' + esc(L.others) + '</span><span class="flipx" style="display:flex">' + icon('chev', 24) + '</span></button></main>';
}
function othersView() {
  const sug = (S.data.others && (S.data.others[lang] || S.data.others.en)) || [];
  return '<main class="scr"><button class="backb" data-a="home" aria-label="' + esc(L.back) + '"><span class="flipx" style="display:flex">' + icon('back', 22) + '</span></button>' +
    '<div class="otile">' + icon('dots', 28) + '</div><h1 style="margin-top:22px">' + esc(L.othersTitle) + '</h1><p class="sub">' + esc(L.othersSub) + '</p>' +
    '<div class="lbl" style="margin-bottom:10px">' + esc(L.pname) + '</div><input type="text" id="pname" maxlength="80" placeholder="' + esc(L.pnamePh) + '" value="' + esc(S.name) + '" autocomplete="off">' +
    '<div class="lbl sec-l">' + esc(L.quick) + '</div><div class="chips">' + sug.map((x) => '<button data-a="sug" data-v="' + esc(x) + '" aria-pressed="' + (S.name === x) + '">' + esc(x) + '</button>').join('') + '</div>' +
    '<div class="foot"><button class="btn pri" data-a="toCam"' + (S.name.trim().length < 2 ? ' disabled' : '') + '>' + icon('camera', 22) + esc(L.cont) + '</button></div></main>';
}
function cameraView() {
  const recording = recorder && recorder.state === 'recording';
  const el = recording ? Math.min(10, (Date.now() - recStart) / 1000) : 0;
  return '<main class="cam"><video id="vf" playsinline muted autoplay></video><div class="shade"></div>' +
    '<div class="camtop"><button class="round" data-a="closeCam" aria-label="' + esc(L.close) + '">' + icon('x', 22) + '</button><span class="pill">' + icon('tent', 17) + '<span>' + esc(problemName()) + '</span></span>' +
    '<button class="round" data-a="torch" aria-pressed="' + torch + '" aria-label="' + esc(L.flash) + '">' + icon('flash', 20) + '</button></div>' +
    (recording ? '<div class="rec" id="rec"><i></i><span id="rect">0:0' + Math.floor(el) + ' / 0:10</span></div>' : '') +
    '<div class="frame"><span class="g"></span><b></b><b></b><b></b><b></b></div>' + (recording ? '' : '<div class="hint">' + esc(L.center) + '</div>') +
    '<div class="cambot">' + (recording ? '' : '<div class="modes"><button data-a="mode" data-v="photo" aria-pressed="' + (S.mode === 'photo') + '">' + esc(L.photo) + '</button><button data-a="mode" data-v="video" aria-pressed="' + (S.mode === 'video') + '">' + esc(L.video) + '</button></div>') +
    '<div class="shutrow"><button class="sq" data-a="gallery" aria-label="' + esc(L.gallery) + '">' + icon('image', 22) + '</button>' +
    '<button class="shutter' + (S.mode === 'video' ? ' vid' : '') + (recording ? ' recording' : '') + '" data-a="shoot" aria-label="' + esc(recording ? L.stop : S.mode === 'video' ? L.record : L.shutter) + '"><i></i>' +
    (recording ? '<svg class="ring" viewBox="0 0 88 88"><circle cx="44" cy="44" r="42" fill="none" stroke="#f2546b" stroke-width="4" stroke-linecap="round" id="ringc" stroke-dasharray="0 999"/></svg>' : '') + '</button>' +
    '<button class="sq" data-a="flip" aria-label="' + esc(L.flip) + '">' + icon('flip', 22) + '</button></div></div>' +
    '<input type="file" id="gal" accept="image/*,video/*" hidden></main>';
}
function reviewView() {
  const m = S.media;
  const isV = m.kind === 'video';
  return '<main class="scr"><button class="backb" data-a="retake" aria-label="' + esc(L.back) + '"><span class="flipx" style="display:flex">' + icon('back', 22) + '</span></button><h2>' + esc(L.looks) + '</h2>' +
    '<div class="preview">' + (isV ? '<video id="pv" src="' + m.url + '" playsinline preload="metadata"></video>' : '<img src="' + m.url + '" alt="">') +
    '<span class="okchip">' + icon('check', 16, 2.4) + esc(isV ? L.video.replace(/ ?10.*$/, '') : L.photo) + '</span>' +
    (isV ? '<span class="dur">0:' + String(Math.round(m.duration || 0)).padStart(2, '0') + '</span><button class="playb" data-a="play" aria-label="Play">' + icon('play', 30) + '</button><span class="vbar"><i id="vbar"></i></span>' : '') + '</div>' +
    '<div class="prob"><span class="ico">' + icon('tent', 22) + '</span><div><span class="lbl">' + esc(L.problem) + '</span><strong>' + esc(problemName()) + '</strong></div></div>' +
    '<textarea id="note" maxlength="500" placeholder="' + esc(L.note) + '">' + esc(S.note) + '</textarea>' + (S.err ? '<div class="err" role="alert">' + esc(S.err) + '</div>' : '') +
    '<div class="foot"><button class="btn sec" data-a="retake">' + icon('retake', 20) + esc(L.retake) + '</button><button class="btn pri" data-a="send"' + (S.sending ? ' disabled' : '') + '>' + icon('send', 21) + esc(S.sending ? L.sending : L.send) + '</button></div></main>';
}
function thanksView() {
  const st = S.steps || { received: true, check: 'pending', sent: false };
  const step = (cls, ic, txt) => '<div class="step ' + cls + '"><i>' + icon(ic, 17, 2.4) + '</i>' + esc(txt) + '</div>';
  const pl = S.data.place.label.en.split(' · ');
  return '<main class="scr thanks"><div class="bigok">' + icon('check', 64, 2.6) + '</div><h1>' + esc(L.thanks) + '</h1><p>' + esc(L.thanksSub) + '</p>' +
    '<span class="ref">' + icon('doc', 17) + esc(L.ref + ' ' + S.ref) + '</span>' +
    '<div class="card"><span class="lbl">' + esc(nm(S.data.place.label).split(' · ').slice(0, 2).join(' · ')) + '</span><strong>' + esc(problemName()) + '</strong></div>' +
    '<div class="steps">' + step('done', 'check', L.received) + step(st.check === 'done' ? 'done' : st.check === 'failed' ? 'fail' : '', st.check === 'failed' ? 'x' : st.check === 'done' ? 'check' : 'clock', st.check === 'failed' ? L.checkFail : L.check) +
    step(st.sent ? 'done' : '', st.sent ? 'check' : 'user', L.sent) + '</div>' +
    '<div class="foot"><button class="btn pri" data-a="again">' + icon('plus', 22) + esc(L.another) + '</button></div></main>' + (pl ? '' : '');
}
function offView() {
  return '<main class="scr off"><div style="align-self:flex-start"><button class="backb" data-a="closeCam" aria-label="' + esc(L.back) + '"><span class="flipx" style="display:flex">' + icon('back', 22) + '</span></button></div>' +
    '<div class="offtile">' + icon('camera', 48) + '</div><h1>' + esc(L.camOff) + '</h1><p class="sub">' + esc(L.camOffSub) + '</p>' +
    '<button class="btn pri" style="flex:none;width:100%;height:56px" data-a="tryCam">' + icon('refresh', 20) + esc(L.tryAgain) + '</button>' +
    '<button class="btn ghost" style="margin-top:10px" data-a="gallery">' + icon('image', 20) + esc(L.choose) + '</button>' + (S.err ? '<div class="err">' + esc(S.err) + '</div>' : '') +
    '<input type="file" id="gal" accept="image/*,video/*" hidden></main>';
}
function render() {
  let h;
  if (S.view === 'loading') h = '<main class="scr"><div class="center"><span class="spin"></span>' + esc(L.loading) + '</div></main>';
  else if (S.view === 'fatal') h = '<main class="scr"><div class="brand"><i></i>HAJJ 360</div><div class="center">' + icon('warn', 40) + '<p>' + esc(S.err) + '</p></div></main>';
  else if (S.view === 'home') h = home();
  else if (S.view === 'others') h = othersView();
  else if (S.view === 'camera') h = cameraView();
  else if (S.view === 'review') h = reviewView();
  else if (S.view === 'thanks') h = thanksView();
  else if (S.view === 'off') h = offView();
  app.innerHTML = h;
  if (S.view === 'camera') attachStream();
  const pn = document.getElementById('pname');
  if (pn) pn.oninput = () => { S.name = pn.value; const b = app.querySelector('[data-a=toCam]'); if (b) b.disabled = S.name.trim().length < 2; app.querySelectorAll('[data-a=sug]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.v === S.name)); };
  const nt = document.getElementById('note');
  if (nt) nt.oninput = () => { S.note = nt.value; };
  const g = document.getElementById('gal');
  if (g) g.onchange = () => { if (g.files[0]) fromFile(g.files[0]); };
  const pv = document.getElementById('pv');
  if (pv) { pv.ontimeupdate = () => { const b = document.getElementById('vbar'); if (b && pv.duration) b.style.width = (pv.currentTime / pv.duration * 100) + '%'; }; pv.onended = () => { const p = app.querySelector('.playb'); if (p) p.style.display = ''; }; }
}

/* ---------- camera ---------- */
async function openCamera() {
  S.err = '';
  stopStream();
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('no camera');
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
    S.view = 'camera';
  } catch (e) { S.view = 'off'; }
  render();
}
function attachStream() { const v = document.getElementById('vf'); if (v && stream) { v.srcObject = stream; v.play().catch(() => {}); } }
function stopStream() { if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; } torch = false; }
async function snap() {
  const v = document.getElementById('vf');
  if (!v || !v.videoWidth) return;
  const scale = Math.min(1, 1600 / Math.max(v.videoWidth, v.videoHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(v.videoWidth * scale); c.height = Math.round(v.videoHeight * scale);
  c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86));
  setMedia({ kind: 'photo', blob, type: 'image/jpeg' });
}
function pickMime() {
  const opts = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  for (const o of opts) if (window.MediaRecorder && MediaRecorder.isTypeSupported(o)) return o;
  return '';
}
function startRec() {
  const mime = pickMime();
  if (!window.MediaRecorder || !mime) { S.err = L.errMedia; return; }
  const chunks = [];
  recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_500_000 });
  recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
  recorder.onstop = () => {
    clearInterval(recTimer);
    const dur = Math.min(10, (Date.now() - recStart) / 1000);
    const type = mime.split(';')[0];
    setMedia({ kind: 'video', blob: new Blob(chunks, { type }), type, duration: dur });
  };
  recStart = Date.now();
  recorder.start(250);
  render();
  recTimer = setInterval(() => {
    const el = (Date.now() - recStart) / 1000;
    const t = document.getElementById('rect'); if (t) t.textContent = '0:' + String(Math.min(10, Math.floor(el))).padStart(2, '0') + ' / 0:10';
    const c = document.getElementById('ringc'); if (c) c.setAttribute('stroke-dasharray', (Math.min(1, el / 10) * 264).toFixed(1) + ' 999');
    if (el >= 10 && recorder && recorder.state === 'recording') recorder.stop();      // video stops by itself at 10 s
  }, 100);
}
function setMedia(m) {
  if (S.media && S.media.url) URL.revokeObjectURL(S.media.url);
  m.url = URL.createObjectURL(m.blob);
  S.media = m; S.err = '';
  recorder = null;
  stopStream();
  S.view = 'review';
  render();
}
async function fromFile(f) {
  S.err = '';
  if (f.type.startsWith('video/')) {
    if (f.size > 25 * 1048576) { S.err = L.errBig; return render(); }
    const url = URL.createObjectURL(f);
    const dur = await new Promise((res) => { const v = document.createElement('video'); v.preload = 'metadata'; v.onloadedmetadata = () => res(v.duration); v.onerror = () => res(NaN); v.src = url; });
    URL.revokeObjectURL(url);
    if (!(dur <= 10.5)) { S.err = isNaN(dur) ? L.errMedia : L.errLong; return render(); }
    const type = /quicktime/.test(f.type) ? 'video/quicktime' : /webm/.test(f.type) ? 'video/webm' : 'video/mp4';
    return setMedia({ kind: 'video', blob: f, type, duration: dur });
  }
  // photos are re-drawn to a fresh JPEG: drops location/camera data and converts HEIC
  try {
    const bmp = await createImageBitmap(f);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86));
    setMedia({ kind: 'photo', blob, type: 'image/jpeg' });
  } catch (e) { S.err = L.errMedia; render(); }
}

/* ---------- send ---------- */
function turnstileToken() {
  return new Promise((resolve, reject) => {
    const go = () => {
      if (!window.turnstile) return reject(new Error('bot'));
      const box = document.getElementById('ts');
      box.innerHTML = '';
      const id = window.turnstile.render(box, { sitekey: S.data.turnstile, appearance: 'interaction-only', callback: (t) => { resolve(t); setTimeout(() => { try { window.turnstile.remove(id); } catch (e) {} }, 0); }, 'error-callback': () => reject(new Error('bot')), 'expired-callback': () => reject(new Error('bot')) });
    };
    if (window.turnstile) go();
    else { let n = 0; const iv = setInterval(() => { if (window.turnstile) { clearInterval(iv); go(); } else if (++n > 50) { clearInterval(iv); reject(new Error('bot')); } }, 100); }
  });
}
async function call(path, opt) {
  for (let k = 0; k < 3; k++) {
    try {
      const r = await fetch(path, opt);
      if (r.status >= 500 && k < 2) { await new Promise((res) => setTimeout(res, 600 * (k + 1))); continue; }
      return r;
    } catch (e) { if (k === 2) throw e; await new Promise((res) => setTimeout(res, 600 * (k + 1))); }
  }
}
function errFor(status, code) {
  if (status === 429) return L.errRate;
  if (status === 410) return L.errGone;
  if (code === 'bot_check') return L.errBot;
  if (code === 'too_large') return L.errBig;
  if (code === 'too_long') return L.errLong;
  if (code === 'bad_type' || code === 'bad_media') return L.errMedia;
  return L.errGeneric;
}
async function send(auto) {
  if (S.sending) return;
  S.sending = true; S.err = ''; render();
  if (!auto) S.renewed = false;
  const m = S.media;
  const files = [{ type: m.type, size: m.blob.size, duration: m.duration || undefined }];
  try {
    if (!S.idem) S.idem = crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now();
    if (S.staff) {
      const H = { 'content-type': 'application/json', authorization: 'Bearer ' + staffTok };
      let r = await call(B + '/api/upload-intent', { method: 'POST', headers: H, body: JSON.stringify({ files }) });
      if (!r.ok) throw Object.assign(new Error('x'), { status: r.status, code: (await r.json().catch(() => ({}))).error });
      const up = (await r.json()).uploads[0];
      r = await call(B + up.url, { method: 'PUT', headers: up.headers, body: m.blob });
      if (!r.ok) throw Object.assign(new Error('x'), { status: r.status });
      r = await call(B + '/api/report', { method: 'POST', headers: H, body: JSON.stringify({ token, catalogId: S.choice ? S.choice.id : null, name: S.choice ? '' : S.name, note: S.note, keys: [up.key] }) });
      if (!r.ok) throw Object.assign(new Error('x'), { status: r.status, code: (await r.json().catch(() => ({}))).error });
      const d = await r.json();
      S.ref = d.ref; S.steps = { received: true, check: 'done', sent: true };
    } else {
      // one-tap bot check → 8-minute single-use session → signed upload → report
      if (!S.session || S.session.expires - Date.now() < 30e3) {
        const t = await turnstileToken();
        const r = await call(B + '/api/q/' + encodeURIComponent(token) + '/session', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ turnstile: t }) });
        if (!r.ok) throw Object.assign(new Error('x'), { status: r.status, code: (await r.json().catch(() => ({}))).error });
        S.session = await r.json();
      }
      const SH = { 'content-type': 'application/json', 'x-session': S.session.session };
      if (!S.upKey) {
        let r = await call(B + '/api/q/' + encodeURIComponent(token) + '/upload-intent', { method: 'POST', headers: SH, body: JSON.stringify({ files }) });
        if (!r.ok) throw Object.assign(new Error('x'), { status: r.status, code: (await r.json().catch(() => ({}))).error });
        const up = (await r.json()).uploads[0];
        let put = null;
        for (let k = 0; k < 10; k++) { try { put = await fetch(B + up.url, { method: 'PUT', headers: up.headers, body: m.blob }); if (put.ok) break; } catch (e) {} await new Promise((res) => setTimeout(res, 400 * (k + 1))); }
        if (!put || !put.ok) throw Object.assign(new Error('x'), { status: put ? put.status : 0 });
        S.upKey = up.key;
      }
      const r = await call(B + '/api/q/' + encodeURIComponent(token) + '/issues', { method: 'POST', headers: Object.assign({ 'idempotency-key': S.idem }, SH),
        body: JSON.stringify({ catalogId: S.choice ? S.choice.id : null, name: S.choice ? '' : S.name, note: S.note, keys: [S.upKey], lang }) });
      if (!r.ok) {
        const code = (await r.json().catch(() => ({}))).error;
        if (code === 'session') { S.session = null; S.upKey = null; }
        throw Object.assign(new Error('x'), { status: r.status, code });
      }
      const d = await r.json();
      S.session = null;                       // sessions are single use
      S.ref = d.ref; S.track = d.track; S.steps = { received: true, check: 'pending', sent: false };
      pollTrack();
    }
    S.sending = false; S.view = 'thanks'; render();
  } catch (e) {
    S.sending = false;
    // an expired or used session is renewed once, silently
    if (e.code === 'session' && !S.renewed) { S.renewed = true; S.session = null; S.upKey = null; return send(true); }
    S.err = e.message === 'bot' ? L.errBot : errFor(e.status, e.code);
    render();
  }
}
async function pollTrack() {
  for (let k = 0; k < 40 && S.track; k++) {
    await new Promise((res) => setTimeout(res, k < 5 ? 1200 : 3000));
    try {
      const r = await fetch(B + '/api/track/' + S.track);
      if (!r.ok) return;
      S.steps = await r.json();
      if (S.view === 'thanks') render();
      if (S.steps.check !== 'pending') return;
    } catch (e) { return; }
  }
}
function resetFlow() {
  if (S.media && S.media.url) URL.revokeObjectURL(S.media.url);
  Object.assign(S, { choice: null, name: '', note: '', media: null, err: '', ref: null, track: null, steps: null, idem: null, upKey: null, session: null, view: 'home', mode: 'photo' });
  render();
}

/* ---------- events ---------- */
app.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-a]');
  if (!b) { if (S.menu) { S.menu = false; render(); } return; }
  const a = b.dataset.a, v = b.dataset.v;
  if (a !== 'menu' && a !== 'lang' && S.menu) S.menu = false;
  switch (a) {
    case 'menu': S.menu = !S.menu; render(); break;
    case 'lang': setLang(v); break;
    case 'pick': S.choice = S.data.choices.find((c) => c.id === v); S.name = ''; S.idem = null; S.upKey = null; openCamera(); break;   // tapping a choice opens the camera right away
    case 'others': S.choice = null; S.view = 'others'; render(); break;
    case 'sug': S.name = v; render(); break;
    case 'toCam': if (S.name.trim().length >= 2) { S.idem = null; S.upKey = null; openCamera(); } break;
    case 'home': S.view = 'home'; render(); break;
    case 'closeCam': if (recorder && recorder.state === 'recording') { recorder.onstop = null; recorder.stop(); recorder = null; clearInterval(recTimer); } stopStream(); S.view = S.choice ? 'home' : 'others'; render(); break;
    case 'mode': S.mode = v; render(); break;
    case 'shoot':
      if (S.mode === 'photo') snap();
      else if (recorder && recorder.state === 'recording') recorder.stop();
      else startRec();
      break;
    case 'flip': facing = facing === 'environment' ? 'user' : 'environment'; openCamera(); break;
    case 'torch': {
      const tr = stream && stream.getVideoTracks()[0];
      const caps = tr && tr.getCapabilities ? tr.getCapabilities() : {};
      if (caps.torch) { torch = !torch; try { await tr.applyConstraints({ advanced: [{ torch }] }); } catch (err) { torch = false; } b.setAttribute('aria-pressed', torch); }
      break;
    }
    case 'gallery': { const g = document.getElementById('gal'); if (g) g.click(); break; }
    case 'tryCam': openCamera(); break;
    case 'retake': S.upKey = null; openCamera(); break;
    case 'play': { const pv = document.getElementById('pv'); if (pv) { pv.play(); b.style.display = 'none'; } break; }
    case 'send': send(); break;
    case 'again': resetFlow(); break;
  }
});
window.addEventListener('pagehide', stopStream);
load();
