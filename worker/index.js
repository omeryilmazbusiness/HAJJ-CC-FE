import qms from '../qms/src/worker.js';
// HAJJ 360 API — stores the demo's records in Cloudflare D1 and serves the static site.
//   GET  /api/data[?since=ms]  all records, or only those changed after `since`
//   POST /api/write  {ops:[...]}  set / update (dotted paths) / push to array
//   POST /api/reset  {docs:[...]} replace everything with the sample data
//   POST /api/photo  (JPEG/PNG body)  store a field photo → {url}
//   GET  /api/photo/:id                serve a stored photo
//   POST /api/classify {image: dataURI, note}  Workers AI classifies a defect photo
//   GET  /api/ai                       activate the vision model (licence) and report whether AI is ready
// Each record is one row: (col, id, data JSON, updated ms).

const COLS = ['zones', 'camps', 'issues', 'tasks', 'tickets', 'meta'];
const KEY = /^[A-Za-z0-9_-]+$/;
const FIELD = /^[A-Za-z_][A-Za-z0-9_]*$/;

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
});
class Bad extends Error { constructor(msg, status) { super(msg); this.status = status || 400; } }

function checkRef(col, id) {
  if (COLS.indexOf(col) < 0) throw new Bad('unknown collection ' + col);
  if (typeof id !== 'string' || !KEY.test(id)) throw new Bad('bad id');
}
function setPath(obj, path, val) {
  const parts = path.split('.');
  parts.forEach((p) => { if (!FIELD.test(p)) throw new Bad('bad field ' + path); });
  let o = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (typeof o[parts[i]] !== 'object' || o[parts[i]] === null || Array.isArray(o[parts[i]])) o[parts[i]] = {};
    o = o[parts[i]];
  }
  o[parts[parts.length - 1]] = val;
}

let schemaReady = false;
async function ensureSchema(db) {
  if (schemaReady) return;
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS docs (col TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY (col, id))'),
    db.prepare('CREATE INDEX IF NOT EXISTS docs_updated ON docs(updated)'),
    db.prepare('CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, mime TEXT NOT NULL, data TEXT NOT NULL, created INTEGER NOT NULL)')
  ]);
  schemaReady = true;
}

async function getData(db, url) {
  const since = parseInt(url.searchParams.get('since') || '', 10);
  const rows = Number.isFinite(since)
    ? await db.prepare('SELECT col, id, data FROM docs WHERE updated > ?').bind(since).all()
    : await db.prepare('SELECT col, id, data FROM docs').all();
  const seed = await db.prepare("SELECT data FROM docs WHERE col = 'meta' AND id = 'seed'").first();
  return json({
    now: Date.now(),
    seedAt: seed ? JSON.parse(seed.data).at : null,
    seedVersion: seed ? (JSON.parse(seed.data).version || 1) : null,
    docs: (rows.results || []).map((r) => ({ col: r.col, id: r.id, data: JSON.parse(r.data) }))
  });
}

async function write(db, body) {
  const ops = Array.isArray(body && body.ops) ? body.ops : null;
  if (!ops || !ops.length || ops.length > 200) throw new Bad('ops must be a list of 1–200 changes');
  let now = Date.now();
  const pending = new Map();   // read-modify-write per record, then one batch write
  const load = async (col, id) => {
    const k = col + '/' + id;
    if (pending.has(k)) return pending.get(k);
    const row = await db.prepare('SELECT data FROM docs WHERE col = ? AND id = ?').bind(col, id).first();
    if (!row) throw new Bad(col + '/' + id + ' not found', 404);
    const d = JSON.parse(row.data);
    pending.set(k, d);
    return d;
  };
  for (const op of ops) {
    checkRef(op.col, op.id);
    const k = op.col + '/' + op.id;
    if (op.op === 'set') {
      if (!op.doc || typeof op.doc !== 'object') throw new Bad('set needs doc');
      pending.set(k, op.doc);
    } else if (op.op === 'update') {
      const d = await load(op.col, op.id);
      Object.keys(op.patch || {}).forEach((p) => setPath(d, p, op.patch[p]));
    } else if (op.op === 'push') {
      if (!FIELD.test(op.field || '')) throw new Bad('bad field');
      const d = await load(op.col, op.id);
      if (!Array.isArray(d[op.field])) d[op.field] = [];
      d[op.field].push(op.item);
    } else throw new Bad('unknown op ' + op.op);
  }
  const stmts = [];
  for (const [k, d] of pending) {
    const [col, id] = k.split('/');
    stmts.push(db.prepare('INSERT OR REPLACE INTO docs (col, id, data, updated) VALUES (?, ?, ?, ?)').bind(col, id, JSON.stringify(d), now));
  }
  await db.batch(stmts);
  return json({ ok: true, now });
}

async function reset(db, body) {
  const docs = Array.isArray(body && body.docs) ? body.docs : null;
  if (!docs || !docs.length) throw new Bad('docs required');
  const now = Date.now();
  const stmts = [db.prepare('DELETE FROM docs'), db.prepare('DELETE FROM photos')];
  docs.forEach((x) => {
    checkRef(x.col, x.id);
    stmts.push(db.prepare('INSERT INTO docs (col, id, data, updated) VALUES (?, ?, ?, ?)').bind(x.col, x.id, JSON.stringify(x.data), now));
  });
  const version = Number(body.version) || 1;
  stmts.push(db.prepare("INSERT OR REPLACE INTO docs (col, id, data, updated) VALUES ('meta', 'seed', ?, ?)").bind(JSON.stringify({ at: now, version }), now));
  await db.batch(stmts);
  return json({ ok: true, now, seedAt: now });
}

/* ---------- photos (kept in D1 as base64; field photos are resized to ~100 KB on the phone) ---------- */
const MAX_PHOTO = 1500000;
function toB64(buf) {
  const u8 = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}
async function putPhoto(db, req) {
  const mime = (req.headers.get('content-type') || '').split(';')[0];
  if (['image/jpeg', 'image/png', 'image/webp'].indexOf(mime) < 0) throw new Bad('photo must be JPEG, PNG or WebP');
  const buf = await req.arrayBuffer();
  if (!buf.byteLength || buf.byteLength > MAX_PHOTO) throw new Bad('photo must be under 1.5 MB');
  const id = crypto.randomUUID();
  await db.prepare('INSERT INTO photos (id, mime, data, created) VALUES (?, ?, ?, ?)').bind(id, mime, toB64(buf), Date.now()).run();
  return json({ url: '/api/photo/' + id });
}
async function getPhoto(db, id) {
  if (!KEY.test(id)) throw new Bad('bad id');
  const row = await db.prepare('SELECT mime, data FROM photos WHERE id = ?').bind(id).first();
  if (!row) throw new Bad('photo not found', 404);
  const bin = atob(row.data);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Response(u8, { headers: { 'content-type': row.mime, 'cache-control': 'public, max-age=31536000, immutable' } });
}

/* ---------- AI classification (Workers AI, Llama 3.2 Vision) ---------- */
const MODEL = '@cf/meta/llama-3.2-11b-vision-instruct';
const CATS = ['electrical', 'power', 'fire', 'hvac', 'plumbing', 'lighting', 'egress', 'bedding', 'structure', 'service'];
const SEVS = ['critical', 'high', 'medium'];
const PROMPT = 'You are a quality inspector for pilgrim tents at Hajj camps. Look at the photo of a defect' +
  ' and classify it. Reply with ONLY a JSON object, no other text: {"category": one of ' + JSON.stringify(CATS) +
  ', "severity": one of ' + JSON.stringify(SEVS) + ' (critical = risk to life or safety: exposed wiring, fire, blocked exit, gas;' +
  ' high = service failure: no cooling, no water, no power; medium = comfort or quality), "confidence": number 0-1,' +
  ' "title_en": short defect title in English (max 6 words), "title_ar": the same title in Arabic,' +
  ' "notes_en": one sentence describing what you see}.';
function pickJson(text) {
  const m = String(text || '').match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch (e) { return null; }
}
const BACKUP = '@cf/llava-hf/llava-1.5-7b-hf';
// Keyword fallback when a model answers in prose instead of JSON.
const WORDS = [
  ['fire', /fire|extinguish|smoke|flame|burn/i], ['electrical', /wire|wiring|cable|socket|outlet|electric|plug|spark/i],
  ['power', /generator|power|battery|breaker/i], ['hvac', /air ?condition|\bac\b|hvac|cooling|fan|compressor|vent|ice|frost|condens/i],
  ['plumbing', /water|leak|pipe|drip|tap|faucet|toilet|sink/i], ['lighting', /\blights?\b|\blamps?\b|\bbulbs?\b|lighting/i],
  ['egress', /\bexits?\b|\bdoors?\b|\bblock(ed|age|ing)\b|\bcrates?\b|\bbox(es)?\b|obstruct/i], ['bedding', /mattress|bed|blanket|pillow|sheet/i],
  ['structure', /tent|canvas|fabric|torn|tear|pole|rope|frame/i]
];
const SEV_OF = { fire: 'critical', electrical: 'critical', egress: 'critical', power: 'high', hvac: 'high', plumbing: 'high', lighting: 'medium', bedding: 'medium', structure: 'medium', service: 'medium' };
function fromProse(text) {
  // the subject mentioned first usually is the defect ("an air conditioner with smoke…" → HVAC)
  let hit = null, at = Infinity;
  WORDS.forEach((w) => { const m = String(text || '').search(w[1]); if (m >= 0 && m < at) { at = m; hit = w; } });
  const category = hit ? hit[0] : 'service';
  return { category, severity: SEV_OF[category], confidence: hit ? 0.6 : 0.3, title_en: '', title_ar: '', notes_en: String(text || '').trim().split(/(?<=\.)\s/)[0] };
}
function shape(j, model) {
  const category = CATS.indexOf(j.category) >= 0 ? j.category : 'service';
  return json({
    category, severity: SEVS.indexOf(j.severity) >= 0 ? j.severity : SEV_OF[category],
    confidence: Math.max(0, Math.min(1, Number(j.confidence) || 0.7)),
    title: { en: String(j.title_en || '').slice(0, 80), ar: String(j.title_ar || '').slice(0, 80) },
    notes: String(j.notes_en || '').slice(0, 300), model
  });
}
async function runMain(env, input) {
  try { return await env.AI.run(MODEL, input); }
  catch (e) {
    if (!/agree/i.test(String(e && e.message))) throw e;
    await env.AI.run(MODEL, { prompt: 'agree' });   // one-time acceptance of the Meta Llama licence
    return await env.AI.run(MODEL, input);
  }
}
async function classify(env, body) {
  if (!env.AI) throw new Bad('Workers AI binding AI is missing', 501);
  const image = body && body.image;
  if (typeof image !== 'string' || !image.startsWith('data:image/') || image.length > 2000000) throw new Bad('image must be a data URI under 1.5 MB');
  const note = String((body && body.note) || '').slice(0, 400);
  const ask = 'Classify this tent defect.' + (note ? ' Inspector note: ' + note : '');
  let mainErr;
  try {
    const out = await runMain(env, { messages: [{ role: 'system', content: PROMPT }, { role: 'user', content: ask }], image, max_tokens: 256, temperature: 0.1 });
    const raw = out && (out.response !== undefined ? out.response : out.result !== undefined ? out.result : out);
    const j = raw && typeof raw === 'object' ? raw : (pickJson(raw) || fromProse(raw));
    return shape(j, MODEL);
  } catch (e) { mainErr = e; }
  // Backup: LLaVA describes the photo; categories come from its JSON or from keywords.
  try {
    const b64 = image.slice(image.indexOf(',') + 1), bin = atob(b64), bytes = new Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const out = await env.AI.run(BACKUP, { image: bytes, prompt: PROMPT + ' ' + ask, max_tokens: 256 });
    const text = out && (out.description || out.response || '');
    return shape(pickJson(text) || fromProse(text), BACKUP);
  } catch (e) {
    throw new Bad('AI unavailable: ' + (mainErr && mainErr.message) + ' / backup: ' + (e && e.message), 502);
  }
}
// GET /api/ai — accepts the model licence if needed and checks both models answer.
async function aiStatus(env) {
  if (!env.AI) return json({ ready: false, error: 'Workers AI binding AI is missing' });
  const res = { ready: false, model: MODEL, backup: BACKUP };
  try {
    const out = await runMain(env, { messages: [{ role: 'user', content: 'Reply with the single word OK.' }], max_tokens: 5 });
    res.main = 'ok'; res.reply = String((out && out.response) || '').slice(0, 20); res.ready = true;
  } catch (e) { res.main = 'error: ' + (e && e.message); }
  if (!res.ready) {
    try { await env.AI.run('@cf/meta/llama-3.1-8b-instruct', { prompt: 'Say OK', max_tokens: 3 }); res.workersAi = 'ok'; }
    catch (e) { res.workersAi = 'error: ' + (e && e.message); }
  }
  return json(res);
}

// HAJJ 360 · QMS lives under /qms with its own D1 database and KV media store.
function qmsEnv(env) {
  return {
    DB: env.QMS_DB, MEDIA: env.QMS_MEDIA,
    TURNSTILE_SITE_KEY: env.QMS_TURNSTILE_SITE_KEY, TURNSTILE_SECRET: env.QMS_TURNSTILE_SECRET, QR_SECRET: env.QMS_QR_SECRET,
    // the QMS asks for /x; its files live at /qms/x
    ASSETS: { fetch: (r) => { const u = new URL(typeof r === 'string' ? r : r.url); u.pathname = '/qms' + u.pathname; return env.ASSETS.fetch(new Request(u.toString(), { method: 'GET', headers: r.headers })); } }
  };
}
function toQms(req, url) {
  const u = new URL(req.url);
  u.pathname = url.pathname.slice(4) || '/';
  return new Request(u.toString(), req);
}

export default {
  async scheduled(evt, env, ctx) { if (env.QMS_DB) await qms.scheduled(evt, qmsEnv(env), ctx); },
  async fetch(req, env, ctx) {
    const qu = new URL(req.url);
    if (qu.pathname === '/qms') return Response.redirect(qu.origin + '/qms/', 301);
    // public "report a problem" link for anyone (no staff sign-in)
    if (qu.pathname === '/report' || qu.pathname === '/report/') { const u = new URL(req.url); u.pathname = '/demo-report'; u.search = '?base=qms'; return qms.fetch(new Request(u.toString(), req), qmsEnv(env), ctx); }
    if (qu.pathname.startsWith('/qms/')) return qms.fetch(toQms(req, qu), qmsEnv(env), ctx);
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      if (!env.DB) throw new Bad('database binding DB is missing', 500);
      await ensureSchema(env.DB);
      if (url.pathname === '/api/data' && req.method === 'GET') return await getData(env.DB, url);
      if (url.pathname.startsWith('/api/photo/') && req.method === 'GET') return await getPhoto(env.DB, url.pathname.slice(11));
      if (url.pathname === '/api/ai' && req.method === 'GET') return await aiStatus(env);
      if (req.method !== 'POST') throw new Bad('not found', 404);
      if (url.pathname === '/api/photo') return await putPhoto(env.DB, req);
      const body = await req.json().catch(() => { throw new Bad('invalid JSON'); });
      if (url.pathname === '/api/write') return await write(env.DB, body);
      if (url.pathname === '/api/reset') return await reset(env.DB, body);
      if (url.pathname === '/api/classify') return await classify(env, body);
      throw new Bad('not found', 404);
    } catch (e) {
      return json({ error: e.message || String(e) }, e.status || 500);
    }
  }
};
