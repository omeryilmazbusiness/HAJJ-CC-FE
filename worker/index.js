// HAJJ 360 API — stores the demo's records in Cloudflare D1 and serves the static site.
//   GET  /api/data[?since=ms]  all records, or only those changed after `since`
//   POST /api/write  {ops:[...]}  set / update (dotted paths) / push to array
//   POST /api/reset  {docs:[...]} replace everything with the sample data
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
    db.prepare('CREATE INDEX IF NOT EXISTS docs_updated ON docs(updated)')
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
  const stmts = [db.prepare('DELETE FROM docs')];
  docs.forEach((x) => {
    checkRef(x.col, x.id);
    stmts.push(db.prepare('INSERT INTO docs (col, id, data, updated) VALUES (?, ?, ?, ?)').bind(x.col, x.id, JSON.stringify(x.data), now));
  });
  stmts.push(db.prepare("INSERT OR REPLACE INTO docs (col, id, data, updated) VALUES ('meta', 'seed', ?, ?)").bind(JSON.stringify({ at: now }), now));
  await db.batch(stmts);
  return json({ ok: true, now, seedAt: now });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      if (!env.DB) throw new Bad('database binding DB is missing', 500);
      await ensureSchema(env.DB);
      if (url.pathname === '/api/data' && req.method === 'GET') return await getData(env.DB, url);
      if (req.method !== 'POST') throw new Bad('not found', 404);
      const body = await req.json().catch(() => { throw new Bad('invalid JSON'); });
      if (url.pathname === '/api/write') return await write(env.DB, body);
      if (url.pathname === '/api/reset') return await reset(env.DB, body);
      throw new Bad('not found', 404);
    } catch (e) {
      return json({ error: e.message || String(e) }, e.status || 500);
    }
  }
};
