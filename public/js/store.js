// Storage layer. One small API used by every screen:
//   store.init(onChange)          load data and keep it live (onChange fires after every change)
//   store.data                    { zones, camps, issues, tasks, tickets } — current snapshot
//   store.set(col, id, doc)       create or replace a record
//   store.update(col, id, patch)  change fields; "a.b" keys change one nested field
//   store.push(col, id, field, x) append to an array field
//   store.setMany([{col,id,doc}]) several creates in one write
//   store.reset()                 wipe and reload the sample data
// With a Firebase config it uses Firestore (shared, real-time); without one it uses localStorage.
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
    if (!seedDoc.exists()) await writeSeed();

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

const configured = FIREBASE_CONFIG && FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId;
export const store = configured ? firestoreAdapter(FIREBASE_CONFIG) : localAdapter();
