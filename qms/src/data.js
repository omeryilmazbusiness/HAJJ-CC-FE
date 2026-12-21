// HAJJ 360 · QMS — schema, rules and Phase 1 mock data.
// Phase 2 replaces the mock rows (places, people, contractors) with real records; screens and rules stay.

export const SEED_VERSION = 1;

export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)`,
  // where: sector (Arafat/Mina) › region (country) › camp › place. type decides the quick choices.
  `CREATE TABLE IF NOT EXISTS places (id TEXT PRIMARY KEY, type TEXT NOT NULL, sector TEXT NOT NULL, region TEXT NOT NULL, camp INTEGER NOT NULL, code TEXT NOT NULL, ord INTEGER)`,
  // only the SHA-256 of a QR token is stored
  `CREATE TABLE IF NOT EXISTS qr (hash TEXT PRIMARY KEY, place_id TEXT NOT NULL, version INTEGER NOT NULL, state TEXT NOT NULL, created INTEGER, revoked INTEGER, throttled_until INTEGER DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS qr_place ON qr(place_id)`,
  `CREATE TABLE IF NOT EXISTS people (id TEXT PRIMARY KEY, name TEXT, role TEXT, sector TEXT, region TEXT, camp INTEGER, phone TEXT)`,
  `CREATE TABLE IF NOT EXISTS contractors (id TEXT PRIMARY KEY, company TEXT, contact TEXT, phone TEXT, whatsapp TEXT)`,
  // owner of a trade for a camp (scope = camp id) or a single place (scope = place id)
  `CREATE TABLE IF NOT EXISTS trade_owner (scope TEXT, trade TEXT, contractor_id TEXT, PRIMARY KEY (scope, trade))`,
  `CREATE TABLE IF NOT EXISTS catalog (id TEXT PRIMARY KEY, place_type TEXT, name_en TEXT, name_ar TEXT, name_tr TEXT, category TEXT, severity TEXT, sla_h REAL, contractor_id TEXT, icon TEXT, ord INTEGER, active INTEGER DEFAULT 1, updated INTEGER, by TEXT)`,
  `CREATE TABLE IF NOT EXISTS issues (id TEXT PRIMARY KEY, ref TEXT UNIQUE, place_id TEXT, catalog_id TEXT, title TEXT, category TEXT, severity TEXT, status TEXT, owner_id TEXT, contractor_id TEXT,
     source TEXT, reporter_id TEXT, note TEXT, qr_hash TEXT, created INTEGER, opened INTEGER, ack_due INTEGER, due INTEGER, updated INTEGER, reports INTEGER DEFAULT 1, block_reason TEXT, track TEXT, track_exp INTEGER)`,
  `CREATE INDEX IF NOT EXISTS issues_status ON issues(status)`,
  `CREATE INDEX IF NOT EXISTS issues_place ON issues(place_id, catalog_id, created)`,
  `CREATE TABLE IF NOT EXISTS media (key TEXT PRIMARY KEY, issue_id TEXT, kind TEXT, mime TEXT, size INTEGER, sha256 TEXT, duration REAL, by TEXT, created INTEGER, state TEXT, lat REAL, lng REAL)`,
  `CREATE INDEX IF NOT EXISTS media_issue ON media(issue_id)`,
  // append-only history: rows are never updated or deleted
  `CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, issue_id TEXT, at INTEGER, by TEXT, type TEXT, data TEXT)`,
  `CREATE INDEX IF NOT EXISTS events_issue ON events(issue_id)`,
  `CREATE TABLE IF NOT EXISTS handovers (id INTEGER PRIMARY KEY AUTOINCREMENT, issue_id TEXT, at INTEGER, from_id TEXT, to_id TEXT, reason TEXT, explanation TEXT)`,
  `CREATE TABLE IF NOT EXISTS calls (id INTEGER PRIMARY KEY AUTOINCREMENT, issue_id TEXT, at INTEGER, by TEXT, contractor_id TEXT, outcome TEXT, note TEXT)`,
  `CREATE TABLE IF NOT EXISTS notifications (id INTEGER PRIMARY KEY AUTOINCREMENT, person_id TEXT, issue_id TEXT, at INTEGER, kind TEXT, data TEXT, seen INTEGER DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS notif_person ON notifications(person_id, at)`,
  // public sessions: opaque id (hash stored), bound to QR, IP prefix and user agent, single use, 8 minutes
  `CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, qr_hash TEXT, ip TEXT, ua TEXT, exp INTEGER, used INTEGER DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS intents (key TEXT PRIMARY KEY, session TEXT, mime TEXT, max INTEGER, exp INTEGER, uploaded INTEGER DEFAULT 0, size INTEGER)`,
  `CREATE TABLE IF NOT EXISTS staff_sessions (id TEXT PRIMARY KEY, person_id TEXT, exp INTEGER)`,
  `CREATE TABLE IF NOT EXISTS rl (k TEXT PRIMARY KEY, n INTEGER, reset INTEGER)`,
  `CREATE TABLE IF NOT EXISTS blocks (k TEXT PRIMARY KEY, until INTEGER, strikes INTEGER)`,
  `CREATE TABLE IF NOT EXISTS idem (k TEXT PRIMARY KEY, ref TEXT, track TEXT, created INTEGER)`,
  `CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, actor TEXT, action TEXT, detail TEXT)`
];

/* ---------- rules (Final business flow defaults) ---------- */
export const SLA_H = { critical: 2, major: 8, minor: 48 };          // time to resolve
export const ACK_M = { critical: 30, major: 120, minor: 480 };      // time to acknowledge before it moves up
export const PENDING_MAX_MS = 30 * 60e3;                            // max time in Pending verification
export const SESSION_MS = 8 * 60e3;
export const LIMITS = { perDeviceQr: 10, perQr: 60, global: 600 };  // per minute
export const UPLOAD = { maxFiles: 3, photo: 8 * 1048576, video: 25 * 1048576, videoSec: 10.5,
  types: ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'video/mp4', 'video/webm', 'video/quicktime'] };
export const MERGE_MS = 30 * 60e3;                                  // same QR + same problem inside 30 min is merged
export const SPIKE = { windowMs: 10 * 60e3, count: 6, throttleMs: 15 * 60e3 };
export const STATUSES = ['pending_verification', 'open', 'acknowledged', 'in_progress', 'blocked', 'pending_approval', 'closed'];
export const BLOCK_REASONS = ['contractor_no_answer', 'needs_budget', 'wrong_trade', 'other_department', 'parts_unavailable', 'access_denied', 'other'];
export const CALL_OUTCOMES = ['coming', 'no_answer', 'refused', 'wrong_trade', 'fixed_by_phone'];
export const TRADES = ['hvac', 'electrical', 'plumbing', 'lighting', 'fabric', 'furniture', 'cleaning', 'carpentry', 'gas', 'refrigeration', 'pest', 'generator', 'water', 'kitchen'];

export const SECTORS = { arafat: { en: 'Arafat', ar: 'عرفات', tr: 'Arafat' }, mina: { en: 'Mina', ar: 'منى', tr: 'Mina' } };
export const REGIONS = { IQ: { en: 'Iraq', ar: 'العراق', tr: 'Irak' }, EG: { en: 'Egypt', ar: 'مصر', tr: 'Mısır' }, TR: { en: 'Türkiye', ar: 'تركيا', tr: 'Türkiye' } };
export const TYPES = {
  tent: { en: 'Tent', ar: 'خيمة', tr: 'Çadır' },
  toilet: { en: 'Toilets', ar: 'دورات مياه', tr: 'Tuvaletler' },
  kitchen: { en: 'Kitchen', ar: 'المطبخ', tr: 'Mutfak' },
  generator: { en: 'Generator', ar: 'مولّد', tr: 'Jeneratör' },
  tank: { en: 'Tank', ar: 'خزان', tr: 'Tank' }
};

/* ---------- catalog: quick choices per place type ---------- */
// [id, type, en, ar, tr, category, severity, icon]
const CAT = [
  ['T01', 'tent', 'AC not working', 'المكيّف لا يعمل', 'Klima çalışmıyor', 'hvac', 'major', 'snow'],
  ['T02', 'tent', 'Power outlet burning', 'مقبس كهرباء يحترق', 'Priz yanıyor', 'electrical', 'critical', 'bolt'],
  ['T03', 'tent', 'Water leaking', 'تسرّب مياه', 'Su sızıntısı', 'plumbing', 'major', 'drop'],
  ['T04', 'tent', 'Light not working', 'الإضاءة لا تعمل', 'Işık yanmıyor', 'lighting', 'minor', 'bulb'],
  ['T05', 'tent', 'Tent fabric torn', 'قماش الخيمة ممزّق', 'Çadır kumaşı yırtık', 'fabric', 'minor', 'tent'],
  ['T06', 'tent', 'Bed or mattress broken', 'سرير أو مرتبة مكسورة', 'Yatak veya şilte bozuk', 'furniture', 'minor', 'bed'],
  ['T07', 'tent', 'Dirty or toilet issue', 'اتساخ أو مشكلة دورة مياه', 'Kirli veya tuvalet sorunu', 'cleaning', 'minor', 'broom'],
  ['T08', 'tent', 'Door or lock broken', 'باب أو قفل مكسور', 'Kapı veya kilit bozuk', 'carpentry', 'minor', 'wrench'],
  ['W01', 'toilet', 'Blocked drain', 'تصريف مسدود', 'Tıkalı gider', 'plumbing', 'major', 'drop'],
  ['W02', 'toilet', 'No water', 'لا توجد مياه', 'Su yok', 'water', 'critical', 'tap'],
  ['W03', 'toilet', 'Broken tap', 'صنبور مكسور', 'Bozuk musluk', 'plumbing', 'minor', 'wrench'],
  ['W04', 'toilet', 'Broken door', 'باب مكسور', 'Bozuk kapı', 'carpentry', 'minor', 'door'],
  ['W05', 'toilet', 'Dirty', 'غير نظيف', 'Kirli', 'cleaning', 'major', 'broom'],
  ['W06', 'toilet', 'No light', 'لا توجد إضاءة', 'Işık yok', 'lighting', 'minor', 'bulb'],
  ['W07', 'toilet', 'Bad smell', 'رائحة كريهة', 'Kötü koku', 'cleaning', 'minor', 'wind'],
  ['K01', 'kitchen', 'Gas smell', 'رائحة غاز', 'Gaz kokusu', 'gas', 'critical', 'flame'],
  ['K02', 'kitchen', 'Fridge not cooling', 'الثلاجة لا تبرّد', 'Buzdolabı soğutmuyor', 'refrigeration', 'major', 'snow'],
  ['K03', 'kitchen', 'No water', 'لا توجد مياه', 'Su yok', 'water', 'major', 'tap'],
  ['K04', 'kitchen', 'Dirty area', 'منطقة غير نظيفة', 'Kirli alan', 'cleaning', 'minor', 'broom'],
  ['K05', 'kitchen', 'Broken equipment', 'معدّات معطّلة', 'Bozuk ekipman', 'kitchen', 'major', 'wrench'],
  ['K06', 'kitchen', 'Pests', 'حشرات أو قوارض', 'Haşere', 'pest', 'major', 'bug'],
  ['G01', 'generator', 'No power', 'لا توجد كهرباء', 'Elektrik yok', 'generator', 'critical', 'bolt'],
  ['G02', 'generator', 'Sparks', 'شرر', 'Kıvılcım', 'electrical', 'critical', 'spark'],
  ['G03', 'generator', 'Noise', 'ضجيج', 'Gürültü', 'generator', 'minor', 'sound'],
  ['G04', 'generator', 'Fuel low', 'الوقود منخفض', 'Yakıt az', 'generator', 'major', 'fuel'],
  ['G05', 'generator', 'Cable damaged', 'كابل تالف', 'Kablo hasarlı', 'electrical', 'critical', 'cable'],
  ['A01', 'tank', 'Leak', 'تسرّب', 'Sızıntı', 'plumbing', 'major', 'drop'],
  ['A02', 'tank', 'Empty', 'فارغ', 'Boş', 'water', 'critical', 'tap'],
  ['A03', 'tank', 'Dirty water', 'مياه ملوّثة', 'Kirli su', 'water', 'critical', 'drop'],
  ['A04', 'tank', 'Pump not working', 'المضخة لا تعمل', 'Pompa çalışmıyor', 'plumbing', 'major', 'wrench']
];

export const OTHERS_SUGGEST = {
  en: ['Zipper broken', 'Bad smell', 'Insects', 'No water', 'Noise', 'Safety risk'],
  ar: ['سحّاب مكسور', 'رائحة كريهة', 'حشرات', 'لا توجد مياه', 'ضجيج', 'خطر على السلامة'],
  tr: ['Fermuar bozuk', 'Kötü koku', 'Böcek', 'Su yok', 'Gürültü', 'Güvenlik riski']
};

/* ---------- mock places, people, contractors ---------- */
const FIRST = ['Ahmet K.', 'Mahmoud S.', 'Omar F.', 'Yusuf A.', 'Khalid R.', 'Hasan T.', 'Ibrahim M.', 'Salim D.', 'Faisal N.', 'Tariq B.', 'Murat E.', 'Kerem Y.',
  'Ali H.', 'Sami Q.', 'Nabil Z.', 'Emre C.', 'Bilal W.', 'Hamza J.', 'Ziad L.', 'Adel P.', 'Rami V.', 'Fuat O.', 'Majid U.'];
const CONTRACTORS = [
  ['C01', 'Al-Safwa Cooling', 'Eng. Waleed', '+966 55 210 4471', ['hvac', 'refrigeration']],
  ['C02', 'Noor Electric', 'Eng. Sameer', '+966 55 318 9024', ['electrical', 'lighting']],
  ['C03', 'Zamzam Plumbing', 'Abu Fahd', '+966 56 774 1180', ['plumbing', 'water']],
  ['C04', 'Peken Tent Works', 'Mehmet Usta', '+966 50 913 2257', ['fabric', 'carpentry', 'furniture']],
  ['C05', 'Pure Care Cleaning', 'Ms. Huda', '+966 53 402 6618', ['cleaning', 'pest']],
  ['C06', 'Taqa Power', 'Eng. Rakan', '+966 54 660 3095', ['generator']],
  ['C07', 'Arabian Gas Safety', 'Eng. Majed', '+966 55 127 8843', ['gas', 'kitchen']],
  ['C08', 'Fonten Cooling', 'Eng. Serkan', '+966 59 448 2071', ['hvac', 'refrigeration']],
  ['C09', 'Bright Line Electric', 'Eng. Osama', '+966 58 205 7716', ['electrical', 'lighting', 'generator']],
  ['C10', 'Al-Hijaz Water', 'Abu Saad', '+966 50 371 9902', ['plumbing', 'water']]
];

export const campId = (s, r, c) => s + '-' + r + '-' + c;
const H = 3600e3, MIN = 60e3;

export function buildSeed(now) {
  const rows = { places: [], people: [], contractors: [], trade_owner: [], catalog: [], issues: [], media: [], events: [], handovers: [], calls: [], notifications: [] };
  let n = 0;
  // GPM, GMs, supervisors, camp managers
  rows.people.push(['gpm', 'Dr. Hisham A.', 'gpm', null, null, null, '+966 50 100 0001']);
  rows.people.push(['gm-arafat', 'Fahad Al-Otaibi', 'gm', 'arafat', null, null, '+966 50 100 0002']);
  rows.people.push(['gm-mina', 'Saeed Al-Ghamdi', 'gm', 'mina', null, null, '+966 50 100 0003']);
  const supNames = { 'arafat-IQ': 'Ali H.', 'arafat-EG': 'Sara M.', 'arafat-TR': 'Mustafa Y.', 'mina-IQ': 'Karim D.', 'mina-EG': 'Layla S.', 'mina-TR': 'Burak A.' };
  for (const k in supNames) { const [s, r] = k.split('-'); rows.people.push(['sup-' + k, supNames[k], 'supervisor', s, r, null, '+966 55 200 ' + String(1000 + n++).slice(-4)]); }
  let fi = 0;
  for (const s of ['arafat', 'mina']) for (const r of ['IQ', 'EG', 'TR']) for (let c = 1; c <= 4; c++) {
    const cid = campId(s, r, c);
    // Mina · Egypt · Camp 4 has no manager on purpose: its issues go straight to the Supervisor
    if (!(s === 'mina' && r === 'EG' && c === 4)) rows.people.push(['mgr-' + cid, FIRST[fi++ % FIRST.length], 'manager', s, r, c, '+966 56 300 ' + String(1000 + fi).slice(-4)]);
    let ord = 0;
    for (let t = 1; t <= 12; t++) rows.places.push([cid + '-T' + t, 'tent', s, r, c, String(t), ord++]);
    rows.places.push([cid + '-WA', 'toilet', s, r, c, 'A', ord++], [cid + '-WB', 'toilet', s, r, c, 'B', ord++]);
    rows.places.push([cid + '-K', 'kitchen', s, r, c, '', ord++]);
    rows.places.push([cid + '-G1', 'generator', s, r, c, '1', ord++], [cid + '-G2', 'generator', s, r, c, '2', ord++]);
    rows.places.push([cid + '-A1', 'tank', s, r, c, '1', ord++]);
    // trade owners for the camp: alternate between the two companies of each trade
    for (const tr of TRADES) {
      const opts = CONTRACTORS.filter((x) => x[4].indexOf(tr) >= 0);
      if (opts.length) rows.trade_owner.push([cid, tr, opts[(c + r.charCodeAt(0)) % opts.length][0]]);
    }
  }
  CONTRACTORS.forEach((x) => rows.contractors.push([x[0], x[1], x[2], x[3], x[3]]));
  CAT.forEach((x, i) => rows.catalog.push([x[0], x[1], x[2], x[3], x[4], x[5], x[6], SLA_H[x[6]], null, x[7], i, 1, now, 'gpm']));

  // ---- sample issues across the life cycle ----
  const owner = (s, r, c) => (s === 'mina' && r === 'EG' && c === 4) ? 'sup-mina-EG' : 'mgr-' + campId(s, r, c);
  const contractorFor = (s, r, c, trade) => { const t = rows.trade_owner.find((x) => x[0] === campId(s, r, c) && x[1] === trade); return t ? t[2] : null; };
  const catBy = (id) => CAT.find((x) => x[0] === id);
  let seq = 0;
  const mk = (o) => {
    seq++;
    const id = 'I' + String(1000 + seq);
    const ref = 'QMS-' + ['4F7K', '7Q2M', '9C3T', '2H8V', '5J1R', '8N4D', '3X6P', '6B9W', '1L5Z', '4D2Q', '7S8E', '2R7Y', '9K1A', '5M3U', '8T6G', '3V9C'][seq - 1];
    const c = o.cat ? catBy(o.cat) : null;
    const sev = c ? c[6] : (o.sev || null);
    const created = now - o.ageM * MIN;
    const due = created + SLA_H[sev || 'major'] * H;
    const [s, r, cm] = o.place.split('-');
    const issue = [id, ref, o.place, o.cat || null, c ? null : o.title, c ? c[5] : (o.category || null), sev, o.status, o.owner || owner(s, r, +cm),
      c ? contractorFor(s, r, +cm, c[5]) : (o.category ? contractorFor(s, r, +cm, o.category) : null),
      o.staff ? 'staff' : 'public', o.staff || null, o.note || null, null, created, created + 2 * MIN, created + ACK_M[sev || 'major'] * MIN, due, now - (o.updM || 0) * MIN, o.reports || 1, o.blockReason || null, null, null];
    rows.issues.push(issue);
    (o.before || []).forEach((p, k) => rows.media.push(['static:/mock/' + p + '#' + id + 'b' + k, id, 'before', p.endsWith('.mp4') ? 'video/mp4' : 'image/jpeg', 0, null, null, o.staff || 'public', created, 'clean', null, null]));
    (o.after || []).forEach((p, k) => rows.media.push(['static:/mock/' + p + '#' + id + 'a' + k, id, 'after', 'image/jpeg', 0, null, null, issue[8], now - (o.updM || 0) * MIN - 5 * MIN, 'clean', 21.3549, 39.9841]));
    let t = created;
    const ev = (by, type, data, at) => rows.events.push([id, at || (t += 2 * MIN), by, type, JSON.stringify(data || {})]);
    ev(o.staff || 'public', 'reported', { source: o.staff ? 'staff' : 'public', catalog: o.cat || null, title: o.title || null }, created);
    if (!o.staff) ev('system', 'verified', {}, created + 2 * MIN);
    ev('system', 'routed', { to: issue[8] }, created + 2 * MIN);
    (o.steps || []).forEach((st) => ev(st[0], st[1], st[2], created + st[3] * MIN));
    (o.handovers || []).forEach((hv) => rows.handovers.push([id, created + hv[4] * MIN, hv[0], hv[1], hv[2], hv[3]]));
    (o.calls || []).forEach((cl) => rows.calls.push([id, created + cl[2] * MIN, cl[0], issue[9], cl[1], cl[3] || null]));
    return id;
  };
  const A = 'arafat', Mi = 'mina';
  // Open, just arrived
  mk({ place: campId(A, 'IQ', 1) + '-T10', cat: 'T01', status: 'open', ageM: 12, before: ['ac-iced.jpg'], note: 'Very hot inside, elderly pilgrims.' });
  mk({ place: campId(A, 'IQ', 1) + '-T3', cat: 'T02', status: 'open', ageM: 6, before: ['socket.jpg'] });
  mk({ place: campId(Mi, 'EG', 3) + '-WB', cat: 'W01', status: 'open', ageM: 40, before: ['leak.jpg'], reports: 3 });
  // Unclassified "Others"
  mk({ place: campId(A, 'TR', 2) + '-T7', title: 'Zipper broken', status: 'open', ageM: 25, before: ['fabric.jpg'], note: 'Door zipper will not close at night.' });
  // Acknowledged
  mk({ place: campId(A, 'EG', 4) + '-A1', cat: 'A04', status: 'acknowledged', ageM: 70, before: ['leak.jpg'], steps: [['mgr-' + campId(A, 'EG', 4), 'acknowledged', {}, 20]] });
  // In progress with call log
  mk({ place: campId(A, 'IQ', 1) + '-T4', cat: 'T04', status: 'in_progress', ageM: 180, before: ['lamp.jpg'], calls: [['mgr-' + campId(A, 'IQ', 1), 'coming', 30, 'Technician arriving in 1 hour']],
    steps: [['mgr-' + campId(A, 'IQ', 1), 'acknowledged', {}, 10], ['mgr-' + campId(A, 'IQ', 1), 'call', { outcome: 'coming' }, 30], ['mgr-' + campId(A, 'IQ', 1), 'in_progress', {}, 30]] });
  mk({ place: campId(Mi, 'IQ', 1) + '-G2', cat: 'G04', status: 'in_progress', ageM: 300, before: ['generator.jpg'], staff: 'mgr-' + campId(Mi, 'IQ', 1), updM: 60,
    steps: [['mgr-' + campId(Mi, 'IQ', 1), 'acknowledged', {}, 1], ['mgr-' + campId(Mi, 'IQ', 1), 'call', { outcome: 'coming' }, 15], ['mgr-' + campId(Mi, 'IQ', 1), 'in_progress', {}, 15]],
    calls: [['mgr-' + campId(Mi, 'IQ', 1), 'coming', 15]] });
  // Overdue in progress (critical, past 2 h)
  mk({ place: campId(A, 'TR', 2) + '-K', cat: 'K02', status: 'in_progress', ageM: 560, before: ['ac-sparks.jpg'],
    steps: [['mgr-' + campId(A, 'TR', 2), 'acknowledged', {}, 30], ['mgr-' + campId(A, 'TR', 2), 'call', { outcome: 'no_answer' }, 40], ['mgr-' + campId(A, 'TR', 2), 'call', { outcome: 'coming' }, 90], ['mgr-' + campId(A, 'TR', 2), 'in_progress', {}, 90]],
    calls: [['mgr-' + campId(A, 'TR', 2), 'no_answer', 40], ['mgr-' + campId(A, 'TR', 2), 'coming', 90]] });
  // Blocked: Camp Manager → Supervisor
  mk({ place: campId(A, 'IQ', 2) + '-T6', cat: 'T03', status: 'blocked', ageM: 240, owner: 'sup-arafat-IQ', before: ['leak.jpg'], blockReason: 'contractor_no_answer',
    calls: [['mgr-' + campId(A, 'IQ', 2), 'no_answer', 20], ['mgr-' + campId(A, 'IQ', 2), 'no_answer', 80]],
    steps: [['mgr-' + campId(A, 'IQ', 2), 'acknowledged', {}, 10], ['mgr-' + campId(A, 'IQ', 2), 'call', { outcome: 'no_answer' }, 20], ['mgr-' + campId(A, 'IQ', 2), 'call', { outcome: 'no_answer' }, 80],
      ['mgr-' + campId(A, 'IQ', 2), 'blocked', { reason: 'contractor_no_answer', explanation: 'Called Zamzam Plumbing twice, no answer. Water is reaching the mattresses.', to: 'sup-arafat-IQ' }, 95]],
    handovers: [['mgr-' + campId(A, 'IQ', 2), 'sup-arafat-IQ', 'contractor_no_answer', 'Called Zamzam Plumbing twice, no answer. Water is reaching the mattresses.', 95]] });
  // Blocked twice: Manager → Supervisor → GM
  mk({ place: campId(Mi, 'TR', 3) + '-G1', cat: 'G05', status: 'blocked', ageM: 420, owner: 'gm-mina', before: ['wiring.jpg'], blockReason: 'needs_budget',
    steps: [['mgr-' + campId(Mi, 'TR', 3), 'acknowledged', {}, 5], ['mgr-' + campId(Mi, 'TR', 3), 'call', { outcome: 'coming' }, 12],
      ['mgr-' + campId(Mi, 'TR', 3), 'blocked', { reason: 'parts_unavailable', explanation: 'Contractor says the main feeder cable must be replaced; no stock on site.', to: 'sup-mina-TR' }, 120],
      ['sup-mina-TR', 'blocked', { reason: 'needs_budget', explanation: 'Replacement cable costs SAR 18,400 — above my approval limit.', to: 'gm-mina' }, 200]],
    calls: [['mgr-' + campId(Mi, 'TR', 3), 'coming', 12]],
    handovers: [['mgr-' + campId(Mi, 'TR', 3), 'sup-mina-TR', 'parts_unavailable', 'Contractor says the main feeder cable must be replaced; no stock on site.', 120],
      ['sup-mina-TR', 'gm-mina', 'needs_budget', 'Replacement cable costs SAR 18,400 — above my approval limit.', 200]] });
  // Camp without manager → straight to Supervisor
  mk({ place: campId(Mi, 'EG', 4) + '-T2', cat: 'T06', status: 'open', ageM: 50, before: ['mattress.jpg'] });
  // Pending GPM approval (after photo submitted)
  mk({ place: campId(A, 'IQ', 1) + '-T8', cat: 'T08', status: 'pending_approval', ageM: 300, updM: 20, before: ['socket.jpg'], after: ['after-socket.jpg'],
    calls: [['mgr-' + campId(A, 'IQ', 1), 'coming', 25]],
    steps: [['mgr-' + campId(A, 'IQ', 1), 'acknowledged', {}, 8], ['mgr-' + campId(A, 'IQ', 1), 'call', { outcome: 'coming' }, 25], ['mgr-' + campId(A, 'IQ', 1), 'in_progress', {}, 25], ['mgr-' + campId(A, 'IQ', 1), 'submitted', { note: 'Lock replaced, tested with the pilgrims.' }, 280]] });
  mk({ place: campId(A, 'TR', 1) + '-T5', cat: 'T05', status: 'pending_approval', ageM: 600, updM: 45, before: ['fabric.jpg'], after: ['after-fabric.jpg'],
    steps: [['mgr-' + campId(A, 'TR', 1), 'acknowledged', {}, 20], ['mgr-' + campId(A, 'TR', 1), 'call', { outcome: 'coming' }, 30], ['mgr-' + campId(A, 'TR', 1), 'in_progress', {}, 30], ['mgr-' + campId(A, 'TR', 1), 'submitted', { note: 'Panel re-stitched and sealed.' }, 555]],
    calls: [['mgr-' + campId(A, 'TR', 1), 'coming', 30]] });
  // Closed
  mk({ place: campId(A, 'IQ', 1) + '-T1', cat: 'T03', status: 'closed', ageM: 1500, updM: 1100, before: ['leak.jpg'], after: ['after-leak.jpg'],
    steps: [['mgr-' + campId(A, 'IQ', 1), 'acknowledged', {}, 15], ['mgr-' + campId(A, 'IQ', 1), 'call', { outcome: 'coming' }, 20], ['mgr-' + campId(A, 'IQ', 1), 'in_progress', {}, 20], ['mgr-' + campId(A, 'IQ', 1), 'submitted', { note: 'Pipe joint replaced.' }, 300], ['gpm', 'approved', {}, 400]] });
  mk({ place: campId(Mi, 'EG', 3) + '-T9', cat: 'T04', status: 'closed', ageM: 2600, updM: 2300, before: ['lamp.jpg'], after: ['after-lamp.jpg'],
    steps: [['mgr-' + campId(Mi, 'EG', 3), 'acknowledged', {}, 10], ['mgr-' + campId(Mi, 'EG', 3), 'in_progress', {}, 30], ['mgr-' + campId(Mi, 'EG', 3), 'submitted', { note: 'Bulb and holder replaced.' }, 200],
      ['gpm', 'rejected', { note: 'After photo is too dark — please retake in daylight.' }, 230], ['mgr-' + campId(Mi, 'EG', 3), 'submitted', { note: 'Retaken in daylight.' }, 280], ['gpm', 'approved', {}, 300]] });
  // fix the media/event bookkeeping for closed + pending issues
  return rows;
}

export const COLS = {
  places: ['id', 'type', 'sector', 'region', 'camp', 'code', 'ord'],
  people: ['id', 'name', 'role', 'sector', 'region', 'camp', 'phone'],
  contractors: ['id', 'company', 'contact', 'phone', 'whatsapp'],
  trade_owner: ['scope', 'trade', 'contractor_id'],
  catalog: ['id', 'place_type', 'name_en', 'name_ar', 'name_tr', 'category', 'severity', 'sla_h', 'contractor_id', 'icon', 'ord', 'active', 'updated', 'by'],
  issues: ['id', 'ref', 'place_id', 'catalog_id', 'title', 'category', 'severity', 'status', 'owner_id', 'contractor_id', 'source', 'reporter_id', 'note', 'qr_hash', 'created', 'opened', 'ack_due', 'due', 'updated', 'reports', 'block_reason', 'track', 'track_exp'],
  media: ['key', 'issue_id', 'kind', 'mime', 'size', 'sha256', 'duration', 'by', 'created', 'state', 'lat', 'lng'],
  events: ['issue_id', 'at', 'by', 'type', 'data'],
  handovers: ['issue_id', 'at', 'from_id', 'to_id', 'reason', 'explanation'],
  calls: ['issue_id', 'at', 'by', 'contractor_id', 'outcome', 'note'],
  notifications: ['person_id', 'issue_id', 'at', 'kind', 'data']
};
