// HAJJ 360 API — stores the demo's records in Cloudflare D1 and serves the static site.
//   GET  /api/data[?since=ms]  all records, or only those changed after `since`
//   POST /api/write  {ops:[...]}  set / update (dotted paths) / push to array
//   POST /api/reset  {docs:[...]} replace everything with the sample data
//   POST /api/photo  (JPEG/PNG body)  store a field photo → {url}
//   GET  /api/photo/:id                serve a stored photo
//   POST /api/classify {image: dataURI, note}  Workers AI classifies a defect photo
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
  stmts.push(db.prepare("INSERT OR REPLACE INTO docs (col, id, data, updated) VALUES ('meta', 'seed', ?, ?)").bind(JSON.stringify({ at: now }), now));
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
async function classify(env, body) {
  if (!env.AI) throw new Bad('Workers AI binding AI is missing', 501);
  const image = body && body.image;
  if (typeof image !== 'string' || !image.startsWith('data:image/') || image.length > 2000000) throw new Bad('image must be a data URI under 1.5 MB');
  const note = String((body && body.note) || '').slice(0, 400);
  const input = { messages: [{ role: 'system', content: PROMPT }, { role: 'user', content: 'Classify this tent defect.' + (note ? ' Inspector note: ' + note : '') }], image, max_tokens: 256, temperature: 0.1 };
  let out;
  try { out = await env.AI.run(MODEL, input); }
  catch (e) {
    if (!/agree/i.test(String(e && e.message))) throw e;
    await env.AI.run(MODEL, { prompt: 'agree' });   // one-time acceptance of the Meta Llama licence
    out = await env.AI.run(MODEL, input);
  }
  const raw = out && (out.response !== undefined ? out.response : out.result !== undefined ? out.result : out);
  const j = raw && typeof raw === 'object' ? raw : pickJson(raw);
  if (!j) throw new Bad('AI returned no classification', 502);
  return json({
    category: CATS.indexOf(j.category) >= 0 ? j.category : 'service',
    severity: SEVS.indexOf(j.severity) >= 0 ? j.severity : 'medium',
    confidence: Math.max(0, Math.min(1, Number(j.confidence) || 0.7)),
    title: { en: String(j.title_en || '').slice(0, 80), ar: String(j.title_ar || '').slice(0, 80) },
    notes: String(j.notes_en || '').slice(0, 300),
    model: MODEL
  });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      if (!env.DB) throw new Bad('database binding DB is missing', 500);
      await ensureSchema(env.DB);
      if (url.pathname === '/api/data' && req.method === 'GET') return await getData(env.DB, url);
      if (url.pathname.startsWith('/api/photo/') && req.method === 'GET') return await getPhoto(env.DB, url.pathname.slice(11));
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
