// Storage layer. One small API used by every screen:
//   store.init(onChange)          load data and keep it live (onChange fires after every change)
//   store.data                    { zones, camps, issues, tasks, tickets } — current snapshot
//   store.set(col, id, doc)       create or replace a record
//   store.update(col, id, patch)  change fields; "a.b" keys change one nested field
//   store.push(col, id, field, x) append to an array field
//   store.setMany([{col,id,doc}]) several creates in one write
//   store.reset()                 wipe and reload the sample data
// Order of choice: Firestore if firebase-config.js is filled in; otherwise the Cloudflare D1 API
// (/api/*, shared by everyone on the site); otherwise browser storage (local mode, e.g. a plain file server).
import { FIREBASE_CONFIG } from './firebase-config.js';
import { buildSeed, SEED_VERSION } from './seed.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';
const COLS = ['zones', 'camps', 'issues', 'tasks', 'tickets'];
const LS_KEY = 'hajj360-demo-v' + SEED_VERSION;

function setPath(obj, path, val) {
  const parts = path.split('.');
  let o = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (typeof o[parts[i]] !== 'object' || o[parts[i]] === null) o[parts[i]] = {};
    o = o[parts[i]];
  }
  o[parts[parts.length - 1]] = val;
}
const clone = (x) => JSON.parse(JSON.stringify(x));
const emptyData = () => ({ zones: {}, camps: {}, issues: {}, tasks: {}, tickets: {} });

/* ---------------- browser storage ---------------- */
function localAdapter() {
  const a = { mode: 'local', status: 'local', project: '', data: emptyData() };
  let notify = () => {};
  function save() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(a.data)); }
    catch (e) { throw new Error('browser storage is full or blocked (' + e.message + ')'); }
  }
  function load() {
    try { const raw = localStorage.getItem(LS_KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  a.init = async (cb) => {
    notify = cb;
    const saved = load();
    if (saved && saved.camps && Object.keys(saved.camps).length) a.data = Object.assign(emptyData(), saved);
    else { const s = buildSeed(Date.now()); delete s.meta; a.data = s; save(); }
    // keep several open tabs in step
    window.addEventListener('storage', (e) => {
      if (e.key !== LS_KEY || !e.newValue) return;
      try { a.data = Object.assign(emptyData(), JSON.parse(e.newValue)); notify(); } catch (err) { /* ignore */ }
    });
  };
  a.set = async (col, id, doc) => { a.data[col][id] = clone(doc); save(); notify(); };
  a.update = async (col, id, patch) => {
    const d = a.data[col][id];
    if (!d) throw new Error(col + '/' + id + ' not found');
    Object.keys(patch).forEach((k) => setPath(d, k, clone(patch[k])));
    save(); notify();
  };
  a.push = async (col, id, field, item) => {
    const d = a.data[col][id];
    if (!d) throw new Error(col + '/' + id + ' not found');
    (d[field] = d[field] || []).push(clone(item));
    save(); notify();
  };
  a.setMany = async (list) => { list.forEach((x) => { a.data[x.col][x.id] = clone(x.doc); }); save(); notify(); };
  a.reset = async () => { const s = buildSeed(Date.now()); delete s.meta; a.data = s; save(); notify(); };
  return a;
}

/* ---------------- Firebase Firestore ---------------- */
function firestoreAdapter(cfg) {
  const a = { mode: 'firestore', status: 'connecting', project: cfg.projectId || '', data: emptyData() };
  let fs, db, notify = () => {};

  async function writeSeed() {
    const seed = buildSeed(Date.now());
    const ops = [];
    COLS.forEach((c) => Object.keys(seed[c]).forEach((id) => ops.push([c, id, seed[c][id]])));
    ops.push(['meta', 'seed', seed.meta.seed]);
    for (let i = 0; i < ops.length; i += 400) {
      const b = fs.writeBatch(db);
      ops.slice(i, i + 400).forEach(([c, id, doc]) => b.set(fs.doc(db, c, id), doc));
      await b.commit();
    }
  }

  a.init = async (cb) => {
    notify = cb;
    const [appMod, authMod, fsMod] = await Promise.all([
      import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')
    ]);
    fs = fsMod;
    const app = appMod.initializeApp(cfg);
    try { await authMod.signInAnonymously(authMod.getAuth(app)); }
    catch (e) { console.warn('Anonymous sign-in failed (enable it in Firebase Auth):', e.code || e.message); }
    db = fs.initializeFirestore(app, { ignoreUndefinedProperties: true });

    const seedDoc = await fs.getDoc(fs.doc(db, 'meta', 'seed'));
    if (!seedDoc.exists() || seedDoc.data().version !== SEED_VERSION) await a.reset();

    // one live listener per collection; first snapshot of each resolves init
    await Promise.all(COLS.map((c) => new Promise((resolve, reject) => {
      let first = true;
      fs.onSnapshot(fs.collection(db, c), { includeMetadataChanges: true }, (snap) => {
        const m = {};
        snap.forEach((d) => { m[d.id] = d.data(); });
        a.data[c] = m;
        a.status = snap.metadata.fromCache ? 'offline' : 'live';
        if (first) { first = false; resolve(); } else notify();
      }, (err) => {
        a.status = 'error';
        if (first) { first = false; reject(err); } else notify();
      });
    })));
  };
  a.set = (col, id, doc) => fs.setDoc(fs.doc(db, col, id), doc);
  a.update = (col, id, patch) => fs.updateDoc(fs.doc(db, col, id), patch);
  a.push = (col, id, field, item) => fs.updateDoc(fs.doc(db, col, id), { [field]: fs.arrayUnion(item) });
  a.setMany = async (list) => {
    const b = fs.writeBatch(db);
    list.forEach((x) => b.set(fs.doc(db, x.col, x.id), x.doc));
    await b.commit();
  };
  a.reset = async () => {
    for (const c of COLS.concat(['meta'])) {
      const snap = await fs.getDocs(fs.collection(db, c));
      const ids = [];
      snap.forEach((d) => ids.push(d.id));
      for (let i = 0; i < ids.length; i += 400) {
        const b = fs.writeBatch(db);
        ids.slice(i, i + 400).forEach((id) => b.delete(fs.doc(db, c, id)));
        await b.commit();
      }
    }
    await writeSeed();
  };
  return a;
}

/* ---------------- Cloudflare D1 (via /api on the same Worker) ---------------- */
const POLL_MS = 3000, POLL_HIDDEN_MS = 15000;
function cloudAdapter(first) {
  const a = { mode: 'cloudflare', status: 'live', project: 'Cloudflare D1', data: emptyData() };
  let notify = () => {}, seedAt = null, last = 0, queue = Promise.resolve(), timer = null, polling = false;

  async function api(path, body) {
    const res = await fetch('/api/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.error || ('HTTP ' + res.status));
    return j;
  }
  function applyFull(j) {
    const d = emptyData();
    j.docs.forEach((x) => { if (d[x.col]) d[x.col][x.id] = x.data; });
    a.data = d;
    seedAt = j.seedAt; last = j.now;
  }
  async function seed() {
    const s = buildSeed(Date.now());
    const docs = [];
    COLS.forEach((c) => Object.keys(s[c]).forEach((id) => docs.push({ col: c, id, data: s[c][id] })));
    await api('reset', { docs, version: SEED_VERSION });
  }
  async function poll() {
    if (polling) return;
    polling = true;
    try {
      await queue;   // never read back before our own writes have landed
      const j = await api('data?since=' + (last - 2000));
      if (j.seedAt !== seedAt) { applyFull(await api('data')); a.status = 'live'; notify(); return; }
      let changed = false;
      j.docs.forEach((x) => {
        if (!a.data[x.col]) return;
        if (JSON.stringify(a.data[x.col][x.id]) !== JSON.stringify(x.data)) { a.data[x.col][x.id] = x.data; changed = true; }
      });
      last = j.now;
      if (a.status !== 'live') { a.status = 'live'; changed = true; }
      if (changed) notify();
    } catch (e) {
      if (a.status !== 'offline') { a.status = 'offline'; notify(); }
    } finally {
      polling = false;
      timer = setTimeout(poll, document.hidden ? POLL_HIDDEN_MS : POLL_MS);
    }
  }
  // Writes show at once (local copy), then go to the server in order. A failed write reloads from the server.
  function send(ops) {
    const p = queue.then(() => api('write', { ops }));
    queue = p.catch(() => {});
    return p.catch(async (e) => {
      try { applyFull(await api('data')); notify(); } catch (err) { /* stay on local copy */ }
      throw e;
    });
  }
  a.init = async (cb) => {
    notify = cb;
    let j = first;
    // first visit, or data from an older version of the demo: load the current sample
    if (!j.seedAt || j.seedVersion !== SEED_VERSION) { await seed(); j = await api('data'); }
    applyFull(j);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { clearTimeout(timer); poll(); } });
    timer = setTimeout(poll, POLL_MS);
  };
  a.set = async (col, id, doc) => { a.data[col][id] = clone(doc); notify(); return send([{ op: 'set', col, id, doc }]); };
  a.update = async (col, id, patch) => {
    const d = a.data[col][id];
    if (!d) throw new Error(col + '/' + id + ' not found');
    Object.keys(patch).forEach((k) => setPath(d, k, clone(patch[k])));
    notify();
    return send([{ op: 'update', col, id, patch }]);
  };
  a.push = async (col, id, field, item) => {
    const d = a.data[col][id];
    if (!d) throw new Error(col + '/' + id + ' not found');
    (d[field] = d[field] || []).push(clone(item));
    notify();
    return send([{ op: 'push', col, id, field, item }]);
  };
  a.setMany = async (list) => {
    list.forEach((x) => { a.data[x.col][x.id] = clone(x.doc); });
    notify();
    return send(list.map((x) => ({ op: 'set', col: x.col, id: x.id, doc: x.doc })));
  };
  a.reset = async () => { await queue; await seed(); applyFull(await api('data')); notify(); };
  return a;
}

/* ---------------- choose a backend ---------------- */
const configured = FIREBASE_CONFIG && FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId;
let impl = configured ? firestoreAdapter(FIREBASE_CONFIG) : null;
export const store = {
  get mode() { return impl ? impl.mode : 'connecting'; },
  get status() { return impl ? impl.status : 'connecting'; },
  get project() { return impl ? impl.project : ''; },
  get data() { return impl ? impl.data : emptyData(); },
  async init(cb) {
    if (!impl) {
      let first = null;
      try {
        const res = await fetch('/api/data', { cache: 'no-store' });
        if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) first = await res.json();
        else if (res.status >= 500) { const j = await res.json().catch(() => ({})); throw new Error(j.error || ('HTTP ' + res.status)); }
      } catch (e) {
        if (e instanceof TypeError) first = null;   // network: no API here
        else throw e;
      }
      impl = first ? cloudAdapter(first) : localAdapter();
    }
    return impl.init(cb);
  },
  set: (...a) => impl.set(...a),
  update: (...a) => impl.update(...a),
  push: (...a) => impl.push(...a),
  setMany: (...a) => impl.setMany(...a),
  reset: () => impl.reset(),
  // Field photos: stored on the server when the Cloudflare API is there, otherwise kept inline.
  async uploadPhoto(blob, dataUrl) {
    if (!impl || impl.mode !== 'cloudflare') return dataUrl;
    const res = await fetch('/api/photo', { method: 'POST', headers: { 'content-type': blob.type || 'image/jpeg' }, body: blob });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.error || ('HTTP ' + res.status));
    return j.url;
  },
  // AI defect classification (Cloudflare Workers AI). Throws when unavailable, so callers fall back to manual.
  async classify(dataUrl, note) {
    if (!impl || impl.mode !== 'cloudflare') throw new Error('AI classification needs the Cloudflare server');
    const res = await fetch('/api/classify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ image: dataUrl, note: note || '' }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.error || ('HTTP ' + res.status));
    return j;
  }
};
