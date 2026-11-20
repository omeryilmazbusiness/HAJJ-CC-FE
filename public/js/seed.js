// Starting data written to storage on first run and by "Reset demo data".
// Taken from the design PDFs; camps are generated with a fixed random seed so every reset is identical.
import { ckKey, tKey, campId, zoneStats, dayKey, PART_W, SUPERVISORS } from './model.js';

function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const H = 3600e3, M = 60e3;
const SECTOR_PLAN = {
  arafat: { TR: [14, 9, 4, 1], EG: [11, 6, 4, 1], IQ: [9, 4, 3, 2] },
  mina: { TR: [12, 7, 4, 1], EG: [10, 5, 3, 2], IQ: [8, 4, 3, 1] }
};
const INSPECTORS = { TR: ['R. Aksoy', 'B. Demir', 'M. Yilmaz'], EG: ['A. Fathy', 'S. Nabil'], IQ: ['K. Jabbar', 'Z. Hadi'] };
const TENT_COUNTS = [60, 58, 64, 60, 56, 62];
const ALL = [true, true, true, true, true];

function camp1Tents() {
  // Arafat › Turkey › Camp 1, as drawn in the design (tent 104 = 85%, 4 of 5 components)
  const t = {};
  for (let n = 101; n <= 160; n++) t[tKey(n)] = ALL.slice();
  const set = { 104: [1, 1, 1, 1, 0], 107: [1, 0, 1, 1, 0], 113: [0, 1, 1, 0, 0], 118: [1, 0, 1, 1, 1], 122: [1, 1, 0, 0, 0],
    129: [0, 0, 1, 0, 1], 137: [1, 1, 1, 0, 0], 142: [1, 1, 0, 1, 1], 146: [0, 0, 0, 1, 0], 157: [1, 0, 1, 0, 1],
    124: [0, 0, 0, 0, 0], 134: [0, 0, 0, 0, 0], 135: [0, 0, 0, 0, 0], 153: [0, 0, 0, 0, 0], 154: [0, 0, 0, 0, 0] };
  Object.keys(set).forEach((n) => { t[tKey(n)] = set[n].map(Boolean); });
  return t;
}
function camp1Checklist(now) {
  const ago = (h) => now - h * H;
  const a = (h, by) => ({ s: 'approved', at: ago(h), by });
  return {
    c01: a(0.6, 'R. Aksoy'), c02: a(2.1, 'R. Aksoy'), c03: a(17, 'B. Demir'), c04: a(19.5, 'R. Aksoy'),
    c05: a(20.3, 'B. Demir'), c06: a(22.9, 'R. Aksoy'), c07: a(40.5, 'B. Demir'),
    c08: { s: 'pending' }, c09: { s: 'returned', at: ago(0.2), by: 'R. Aksoy' }, c10: { s: 'pending' }
  };
}

function genCamp(r, now, zone, sector, no, target, tentCount) {
  let a = Math.max(1, Math.min(10, Math.round(target / 10 + (r() - 0.5) * 1.6)));
  let t = Math.max(0, Math.min(100, 2 * target - 10 * a));
  a = Math.max(0, Math.min(10, Math.round((2 * target - t) / 10)));
  // tents: start complete, then remove components until the target readiness is reached
  const tents = [];
  for (let i = 0; i < tentCount; i++) tents.push(ALL.slice());
  let points = 100 * tentCount;
  const goal = t * tentCount;
  let guard = 0;
  while (points - goal > 7 && guard++ < 5000) {
    const idx = Math.floor(tentCount * (1 - r() * r()));
    const p = tents[Math.min(idx, tentCount - 1)];
    const k = 1 + Math.floor(r() * 5);
    for (let j = 0; j < k && points - goal > 7; j++) {
      const on = p.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
      if (!on.length) break;
      const pick = on[Math.floor(r() * on.length)];
      p[pick] = false; points -= PART_W[pick];
    }
  }
  const tentMap = {};
  tents.forEach((p, i) => { tentMap[tKey(101 + i)] = p; });
  // checklist: a approved, ~1 returned, rest pending
  const order = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].sort(() => r() - 0.5);
  const returned = zone === 'arafat' ? 1 + (r() < 0.12 ? 1 : 0) : 1 + (r() < 0.45 ? 1 : 0);
  const insp = INSPECTORS[sector];
  const checklist = {};
  order.forEach((i, pos) => {
    const by = insp[Math.floor(r() * insp.length)];
    if (pos < a) checklist[ckKey(i)] = { s: 'approved', at: now - (2 + r() * 70) * H, by };
    else if (pos < a + returned) checklist[ckKey(i)] = { s: 'returned', at: now - (1 + r() * 20) * H, by };
    else checklist[ckKey(i)] = { s: 'pending' };
  });
  return { id: campId(zone, sector, no), zone, sector, no, tentStart: 101, tentCount, checklist, tents: tentMap, tmeta: {} };
}

function buildCamps(now) {
  const r = rng(1447);
  const camps = {};
  Object.keys(SECTOR_PLAN).forEach((zone) => {
    Object.keys(SECTOR_PLAN[zone]).forEach((sector) => {
      const [n, ok, risk] = SECTOR_PLAN[zone][sector];
      const bands = [];
      for (let i = 0; i < n; i++) bands.push(i < ok ? 'ok' : i < ok + risk ? 'risk' : 'crit');
      bands.sort(() => r() - 0.5);
      for (let no = 1; no <= n; no++) {
        if (zone === 'arafat' && sector === 'TR' && no === 1) {
          camps[campId(zone, sector, 1)] = { id: campId(zone, sector, 1), zone, sector, no: 1, tentStart: 101, tentCount: 60,
            checklist: camp1Checklist(now), tents: camp1Tents(), tmeta: { t104: { at: now - 3.4 * H, by: 'R. Aksoy' } } };
          continue;
        }
        let band = bands[no - 1];
        if (zone === 'arafat' && sector === 'TR' && band === 'ok' && no === 5) band = 'crit';
        const target = band === 'ok' ? 85 + r() * 6 : band === 'risk' ? 60 + r() * 15 : 36 + r() * 14;
        const tc = TENT_COUNTS[(no - 1 + sector.length) % TENT_COUNTS.length];
        camps[campId(zone, sector, no)] = genCamp(r, now, zone, sector, no, target, tc);
      }
    });
  });
  return camps;
}

const I = (id, en, ar, den, dar, cat, sev, status, zone, sector, camp, tent, owner, ageH, photo, ai) => ({
  id, title: { en, ar }, desc: { en: den, ar: dar }, cat, sev, status, zone, sector, camp, tent, owner,
  photo: photo ? 'img/issues/' + id + '.jpg' : '', ai, source: 'field', ageH
});
const ISSUES = [
  I('QMS-0412', 'Exposed wiring at tent entrance', 'أسلاك مكشوفة عند مدخل الخيمة', 'Cable insulation stripped where the power run enters the tent; live conductors exposed at hand height.', 'عزل الكابل مقشور عند دخول خط الكهرباء إلى الخيمة؛ موصلات حيّة مكشوفة على ارتفاع اليد.', 'electrical', 'critical', 'open', 'arafat', 'IQ', 7, 212, '', 2, 1, 0.94),
  I('QMS-0415', 'Backup generator offline', 'المولد الاحتياطي متوقف', 'Standby generator for the camp row shows a fault code and does not start on test.', 'المولد الاحتياطي لصف المخيمات يعرض رمز عطل ولا يعمل عند الاختبار.', 'power', 'high', 'open', 'arafat', 'EG', 2, 1, '', 1, 1, 0.89),
  I('QMS-0409', 'Fire extinguisher missing', 'طفاية حريق مفقودة', 'Wall bracket at the tent entrance is empty; extinguisher not found in the tent.', 'الحامل الجداري عند مدخل الخيمة فارغ؛ لم يُعثر على الطفاية داخل الخيمة.', 'fire', 'critical', 'open', 'mina', 'EG', 3, 31, '', 3, 1, 0.92),
  I('QMS-0407', 'Cooling unit not working', 'وحدة التبريد لا تعمل', 'Outdoor unit runs but no cold air reaches the vents; smoke seen near the casing.', 'الوحدة الخارجية تعمل لكن لا يصل هواء بارد إلى الفتحات؛ شوهد دخان قرب الغلاف.', 'hvac', 'high', 'open', 'arafat', 'TR', 1, 87, '', 5, 1, 0.91),
  I('QMS-0404', 'Damaged mattress cover', 'غطاء مرتبة تالف', 'Mattress cover torn along the seam; foam exposed.', 'غطاء المرتبة ممزق على طول الخياطة؛ الإسفنج ظاهر.', 'bedding', 'medium', 'open', 'mina', 'TR', 2, 145, '', 7, 1, 0.83),
  I('QMS-0398', 'Emergency exit blocked by crates', 'مخرج الطوارئ مسدود بالصناديق', 'Supply crates stacked against the rear fire exit; the door cannot open fully.', 'صناديق الإمدادات مكدسة أمام مخرج الحريق الخلفي ولا يمكن فتح الباب بالكامل.', 'egress', 'critical', 'assigned', 'mina', 'IQ', 5, 118, 'ali', 5, 1, 0.95),
  I('QMS-0391', 'Water leak at Fonten joint', 'تسرّب مياه عند وصلة Fonten', 'Joint above the sleeping area drips continuously; floor is wet.', 'الوصلة فوق منطقة النوم تقطر باستمرار؛ الأرضية مبللة.', 'plumbing', 'high', 'assigned', 'arafat', 'EG', 2, 64, 'mahmoud', 9, 1, 0.9),
  I('QMS-0386', 'Flickering lights in sleeping area', 'إضاءة متقطعة في منطقة النوم', 'Overhead light flickers every few seconds, likely a loose connection.', 'الإضاءة العلوية تومض كل بضع ثوانٍ، والأرجح أن هناك توصيلة مرتخية.', 'lighting', 'medium', 'assigned', 'arafat', 'TR', 1, 112, 'ahmet', 20, 1, 0.86),
  I('QMS-0379', 'Loose power socket cover', 'غطاء مقبس كهرباء مرتخٍ', 'Socket faceplate pulled away from the wall box.', 'لوحة المقبس منفصلة عن العلبة الجدارية.', 'electrical', 'high', 'progress', 'mina', 'TR', 1, 133, 'ahmet', 26, 1, 0.88),
  I('QMS-0372', 'Torn tent flap', 'ستارة خيمة ممزقة', 'Side flap torn near the lower edge; wind gets in at night.', 'الستارة الجانبية ممزقة قرب الحافة السفلية؛ يدخل الهواء ليلاً.', 'structure', 'medium', 'progress', 'arafat', 'IQ', 6, 190, 'ali', 50, 1, 0.87),
  I('QMS-0368', 'Exposed wiring in sleeping area', 'أسلاك مكشوفة في منطقة النوم', 'Junction box left open above the beds with loose conductors.', 'علبة التوصيل مفتوحة فوق الأسرّة وموصلات مرتخية.', 'electrical', 'critical', 'progress', 'arafat', 'IQ', 6, 176, 'ali', 52, 1, 0.93),
  I('QMS-0355', 'Expired fire extinguisher replaced', 'استبدال طفاية حريق منتهية الصلاحية', 'Extinguisher was past its service date; replaced and tagged.', 'كانت الطفاية قد تجاوزت تاريخ الصيانة؛ استُبدلت ووُسمت.', 'fire', 'critical', 'closed', 'mina', 'EG', 3, 27, 'mahmoud', 74, 0, 0.9),
  I('QMS-0349', 'AC condensate dripping', 'تقاطر مياه تكثيف المكيّف', 'Condensate line disconnected; water dripping onto the walkway.', 'خط التكثيف مفصول؛ المياه تتقاطر على الممر.', 'hvac', 'high', 'closed', 'arafat', 'TR', 1, 95, 'ahmet', 98, 1, 0.9),
  I('QMS-0344', 'Stained mattress swapped', 'استبدال مرتبة متّسخة', 'Stained mattress replaced from camp stock.', 'استُبدلت مرتبة متّسخة من مخزون المخيم.', 'bedding', 'medium', 'closed', 'mina', 'IQ', 4, 152, 'ali', 100, 1, 0.85)
];

const T = (id, en, ar, den, dar, zone, sector, camp, tent, assignee, prio, slaH, ageH, status, extra) => Object.assign({
  id, title: { en, ar }, desc: { en: den, ar: dar }, zone, sector, camp, tent, assignee, prio, slaH, ageH, status, source: 'manual'
}, extra || {});
const TASKS = [
  T('T-2044', 'Replace exposed wiring', 'استبدال الأسلاك المكشوفة', 'Isolate the circuit, then replace the damaged cable run at the tent entrance.', 'افصل الدائرة، ثم استبدل خط الكابل التالف عند مدخل الخيمة.', 'arafat', 'IQ', 7, 212, '', 'critical', 2, 1.7, 'opened', { issue: 'QMS-0412' }),
  T('T-2040', 'Re-inspect fire extinguishers', 'إعادة فحص طفايات الحريق', 'Check pressure and tags on every extinguisher in the camp row.', 'افحص الضغط والبطاقات لكل طفاية في صف المخيم.', 'arafat', 'TR', 3, 31, 'mahmoud', 'high', 8, 3, 'opened'),
  T('T-2036', 'Submit Nusuk checklist', 'تقديم قائمة تحقق نسك', 'Complete and submit the Ministry Nusuk readiness checklist.', 'أكمل قائمة تحقق جاهزية نسك الوزارية وقدّمها.', 'arafat', 'TR', 1, null, 'sara', 'medium', 24, 2, 'opened'),
  T('T-2034', 'Signage replacement', 'استبدال اللوحات الإرشادية', 'Replace missing and faded exit signs along the camp rows.', 'استبدل لوحات المخارج المفقودة والباهتة على طول صفوف المخيم.', 'mina', 'TR', 5, null, 'omar', 'medium', 48, 8, 'opened'),
  T('T-2041', 'Replace HVAC compressor', 'استبدال ضاغط التكييف', 'Swap the failed compressor and confirm cooling holds at 24 °C.', 'استبدل الضاغط المعطّل وتأكد من ثبات التبريد عند 24 درجة مئوية.', 'arafat', 'TR', 1, 104, 'ahmet', 'critical', 4, 2.25, 'progress', { tentSet: 'camp1' }),
  T('T-2039', 'Fix Fonten water joint', 'إصلاح وصلة مياه Fonten', 'Reseal the leaking joint and dry the floor near the sleeping area.', 'أعد إحكام الوصلة المسرّبة وجفّف الأرضية قرب منطقة النوم.', 'arafat', 'EG', 2, 64, 'mahmoud', 'high', 12, 3, 'progress', { issue: 'QMS-0391', single: { s: 'progress', pct: 50 } }),
  T('T-2037', 'Install emergency lighting', 'تركيب إضاءة الطوارئ', 'Mount and test battery lighting along the main aisle.', 'ركّب إضاءة البطاريات على طول الممر الرئيسي واختبرها.', 'mina', 'IQ', 5, null, 'ali', 'high', 24, 5, 'progress', { doneFirst: 1 }),
  T('T-2035', 'Re-tension tent anchor ropes', 'إعادة شدّ حبال تثبيت الخيام', 'Tighten anchor ropes before the evening wind picks up.', 'شدّ حبال التثبيت قبل اشتداد رياح المساء.', 'mina', 'TR', 2, null, 'mahmoud', 'medium', 12, 6, 'progress', { doneFirst: 6 }),
  T('T-2038', 'Clear emergency exit path', 'إخلاء مسار مخرج الطوارئ', 'Move the stacked supply crates away from the rear fire exit.', 'انقل صناديق الإمدادات المكدسة بعيدًا عن مخرج الحريق الخلفي.', 'arafat', 'IQ', 5, 118, 'ali', 'critical', 6, 9, 'blocked',
    { reason: { en: 'Supply crates need the structural team. Escalated to Supervisor.', ar: 'تحتاج صناديق الإمدادات إلى الفريق الإنشائي. صُعِّد إلى المشرف.' }, single: { s: 'blocked' } }),
  T('T-2032', 'Replace AC unit', 'استبدال وحدة التكييف', 'Install the spare AC unit once it arrives from the supplier.', 'ركّب وحدة التكييف الاحتياطية فور وصولها من المورّد.', 'arafat', 'TR', 1, 87, 'ahmet', 'high', 24, 48, 'blocked',
    { issue: 'QMS-0407', reason: { en: 'Spare unit not in stock. Supplier ETA tomorrow.', ar: 'الوحدة الاحتياطية غير متوفرة في المخزون. موعد وصولها من المورّد غدًا.' }, single: { s: 'blocked' } }),
  T('T-2033', 'Repair Fonten water joint', 'إصلاح وصلة مياه Fonten', 'Joint replaced and pressure-tested with no leaks.', 'استُبدلت الوصلة واختُبرت بالضغط دون تسرّب.', 'arafat', 'EG', 2, null, 'mahmoud', 'high', 12, 14, 'done', { doneAgoH: 2 }),
  T('T-2030', 'Fire safety walkthrough', 'جولة السلامة من الحريق', 'Walkthrough completed and findings logged in QMS.', 'اكتملت الجولة وسُجّلت النتائج في نظام الجودة.', 'arafat', 'TR', 1, null, 'sara', 'medium', 24, 30, 'done', { doneAgoH: 10 }),
  T('T-2029', 'Mattress delivery check', 'فحص توريد المراتب', 'All delivered mattresses counted and matched to the order.', 'عُدّت جميع المراتب المورّدة وطوبقت مع الطلب.', 'mina', 'EG', 7, null, 'ali', 'medium', 24, 40, 'done', { doneAgoH: 20 }),
  T('T-2027', 'Waste collection route check', 'فحص مسار جمع النفايات', 'Collection points confirmed for every camp row.', 'تأكّدت نقاط الجمع لكل صف في المخيم.', 'mina', 'EG', 3, null, 'mahmoud', 'low', 12, 50, 'done', { doneAgoH: 40 })
];

function buildTask(raw, now) {
  const createdAt = now - raw.ageH * H;
  const t = { id: raw.id, title: raw.title, desc: raw.desc, zone: raw.zone, sector: raw.sector, camp: raw.camp, tent: raw.tent,
    assignee: raw.assignee, prio: raw.prio, slaH: raw.slaH, createdAt, updatedAt: createdAt, status: raw.status, source: 'manual',
    issue: raw.issue || '', reason: raw.reason || '', doneAt: raw.doneAgoH ? now - raw.doneAgoH * H : null, tents: {},
    log: [{ at: createdAt, by: 'GPM', ev: 'created' }] };
  if (raw.tentSet === 'camp1') {
    // Tent responsibility for T-2041, as in the design: 5 done, 2 in progress, 1 delayed, 4 pending
    for (let i = 0; i < 5; i++) t.tents[tKey(101 + i)] = { s: 'done', at: now - (i + 1) * H };
    t.tents[tKey(106)] = { s: 'delayed', pct: 25, due: now - 45 * M, reason: { en: 'Technician was reassigned to an urgent fire-safety job.', ar: 'أُعيد تكليف الفني بمهمة عاجلة تخص السلامة من الحريق.' } };
    t.tents[tKey(107)] = { s: 'progress', pct: 70, due: now + 60 * M };
    t.tents[tKey(108)] = { s: 'progress', pct: 65, due: now + 130 * M };
    for (let n = 109; n <= 112; n++) t.tents[tKey(n)] = { s: 'pending' };
  } else if (raw.tent) {
    t.tents[tKey(raw.tent)] = Object.assign({ s: raw.status === 'done' ? 'done' : 'pending' }, raw.single || {});
    if (t.tents[tKey(raw.tent)].s === 'done') t.tents[tKey(raw.tent)].at = t.doneAt;
  } else {
    for (let i = 0; i < 12; i++) {
      const done = raw.status === 'done' || i < (raw.doneFirst || 0);
      t.tents[tKey(101 + i)] = done ? { s: 'done', at: raw.status === 'done' ? t.doneAt : now - (i + 1) * 40 * M } : { s: 'pending' };
    }
  }
  if (raw.status !== 'opened') t.log.push({ at: createdAt + 20 * M, by: raw.assignee || 'GPM', ev: 'status:progress' });
  if (raw.status === 'blocked') t.log.push({ at: createdAt + raw.slaH * 0.6 * H, by: raw.assignee, ev: 'status:blocked' });
  if (raw.status === 'done') t.log.push({ at: t.doneAt, by: raw.assignee, ev: 'status:done' });
  return t;
}

const TICKETS = [
  { id: 'P1452', phone: '+966 50 XXXXXX', lang: 'tr', prio: 'high', cat: 'ac', zone: 'arafat', sector: 'TR', camp: 1, tent: 104, ageM: 2,
    text: 'Klimalar çalışmıyor, çadır çok sıcak', tr: { en: 'The air conditioners are not working, the tent is very hot.', ar: 'المكيفات لا تعمل، والخيمة حارة جدًا.' },
    auto: { text: 'Mesajınız alındı. Destek ekibimiz konuyu ilgili sorumluya yönlendiriyor.', tr: { en: 'Your message has been received. Our support team is forwarding it to the person in charge.', ar: 'تم استلام رسالتكم. يقوم فريق الدعم بتحويلها إلى المسؤول المختص.' } } },
  { id: 'P0871', phone: '+966 55 XXXXXX', lang: 'en', prio: 'high', cat: 'safety', zone: 'arafat', sector: 'IQ', camp: 7, tent: 212, ageM: 6,
    text: 'There is a loose wire near the entrance of our tent', tr: { ar: 'يوجد سلك مرتخٍ قرب مدخل خيمتنا' } },
  { id: 'P2210', phone: '+966 54 XXXXXX', lang: 'tr', prio: 'medium', cat: 'food', zone: 'mina', sector: 'TR', camp: 2, tent: 120, ageM: 14,
    text: 'Yemek dağıtımı bugün gecikti, saat kaçta gelecek?', tr: { en: 'Food distribution was late today, what time will it come?', ar: 'تأخر توزيع الطعام اليوم، متى سيصل؟' } },
  { id: 'P1903', phone: '+966 50 XXXXXX', lang: 'en', prio: 'medium', cat: 'water', zone: 'mina', sector: 'EG', camp: 3, tent: 110, ageM: 21,
    text: 'No water in the washing area since morning', tr: { ar: 'لا توجد مياه في منطقة الغسيل منذ الصباح' } },
  { id: 'P0356', phone: '+966 56 XXXXXX', lang: 'en', prio: 'low', cat: 'bedding', zone: 'arafat', sector: 'EG', camp: 2, tent: 130, ageM: 34,
    text: 'Need one extra blanket for my father', tr: { ar: 'أحتاج بطانية إضافية لوالدي' } },
  { id: 'P1127', phone: '+966 55 XXXXXX', lang: 'ar', prio: 'medium', cat: 'ac', zone: 'mina', sector: 'TR', camp: 1, tent: 133, ageM: 41,
    text: 'المكيّف يصدر صوتًا عاليًا ولا يبرّد', tr: { en: 'The AC makes a loud noise and does not cool.' } },
  { id: 'P0644', phone: '+966 54 XXXXXX', lang: 'en', prio: 'low', cat: 'safety', zone: 'arafat', sector: 'IQ', camp: 5, tent: 118, ageM: 58, status: 'resolved',
    text: 'The corridor light near our tent is working again, thank you', tr: { ar: 'عادت إضاءة الممر قرب خيمتنا للعمل، شكرًا' } }
];
function buildTicket(raw, now) {
  const at = now - raw.ageM * M;
  const msgs = [{ from: 'pilgrim', text: raw.text, tr: raw.tr, at }];
  if (raw.auto) msgs.push({ from: 'staff', auto: true, text: raw.auto.text, tr: raw.auto.tr, at: at + 30e3 });
  return { id: raw.id, phone: raw.phone, lang: raw.lang, prio: raw.prio, cat: raw.cat, zone: raw.zone, sector: raw.sector,
    camp: raw.camp, tent: raw.tent, status: raw.status || 'open', level: 'camp', sup: SUPERVISORS[raw.camp % 2],
    createdAt: at, updatedAt: at, issue: '', msgs };
}

export const SEED_VERSION = 2;

export function buildSeed(now) {
  const camps = buildCamps(now);
  const issues = {};
  ISSUES.forEach((x) => {
    const createdAt = now - x.ageH * H;
    const o = Object.assign({}, x, { createdAt, updatedAt: createdAt, log: [{ at: createdAt, by: 'AI', ev: 'created' }] });
    delete o.ageH;
    if (o.owner) o.log.push({ at: createdAt + 25 * M, by: 'GPM', ev: 'owner:' + o.owner });
    issues[o.id] = o;
  });
  const tasks = {};
  TASKS.forEach((raw) => { tasks[raw.id] = buildTask(raw, now); });
  const tickets = {};
  TICKETS.forEach((raw) => { tickets[raw.id] = buildTicket(raw, now); });

  const data = { camps, issues, tasks, tickets, zones: {} };
  const zoneMeta = { arafat: { sat: 8.5, satPrev: 8.3, start: 36 }, mina: { sat: 8.2, satPrev: 8.1, start: 31 } };
  Object.keys(zoneMeta).forEach((z) => {
    const v = zoneStats(data, z).nusuk;
    const m = zoneMeta[z];
    const history = [];
    for (let i = 29; i >= 1; i--) {
      const k = 29 - i;   // 0..28
      let val = m.start + ((v - 2.1) - m.start) * k / 28 + Math.sin(k * 1.7) * 0.8;
      if (i === 1) val = v - (z === 'arafat' ? 2.1 : 1.6);
      history.push({ d: dayKey(now - i * 864e5), v: Math.round(val * 10) / 10 });
    }
    data.zones[z] = { id: z, satisfaction: m.sat, satisfactionPrev: m.satPrev, complianceTarget: 90, history };
  });
  data.meta = { seed: { version: SEED_VERSION, at: now } };
  return data;
}
