// HAJJ 360 · QMS Worker — public QR reporting API, staff API, media pipeline, SLA timer.
import { SCHEMA, SEED_VERSION, buildSeed, COLS, SLA_H, ACK_M, PENDING_MAX_MS, SESSION_MS, LIMITS, UPLOAD, MERGE_MS, SPIKE,
  BLOCK_REASONS, CALL_OUTCOMES, TRADES, SECTORS, REGIONS, TYPES, OTHERS_SUGGEST } from './data.js';
import { cleanMedia } from './media.js';

const TURNSTILE_TEST_SECRET = '1x0000000000000000000000000000000AA';
const enc = new TextEncoder();

/* ================= helpers ================= */
const b64url = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const rand = (n) => b64url(crypto.getRandomValues(new Uint8Array(n)));
async function sha256(data) {
  const d = await crypto.subtle.digest('SHA-256', typeof data === 'string' ? enc.encode(data) : data);
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
async function hmac(secret, msg) {
  const k = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
}
const clean = (s, max) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const now = () => Date.now();

const SEC_HEADERS = {
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=(self)',
  'Content-Security-Policy': "default-src 'self'; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'"
};
function withHeaders(res, extra) {
  const h = new Headers(res.headers);
  for (const k in SEC_HEADERS) h.set(k, SEC_HEADERS[k]);
  if (extra) for (const k in extra) h.set(k, extra[k]);
  return new Response(res.body, { status: res.status, headers: h });
}
const json = (data, status = 200, extra) => withHeaders(new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store' } }), extra);
const fail = (code, status, extra) => json({ error: code }, status, extra);       // generic, no internals

async function readJson(req, max = 16384) {
  const len = +(req.headers.get('content-length') || 0);
  if (len > max) throw new HttpError('too_large', 413);
  const buf = await req.arrayBuffer();
  if (buf.byteLength > max) throw new HttpError('too_large', 413);
  try { return buf.byteLength ? JSON.parse(new TextDecoder().decode(buf)) : {}; } catch (e) { throw new HttpError('bad_request', 400); }
}
class HttpError extends Error { constructor(code, status, extra) { super(code); this.code = code; this.status = status; this.extra = extra; } }

function clientIp(req) { return req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || '0.0.0.0'; }
function ipPrefix(ip) {
  if (ip.indexOf(':') >= 0) return ip.split(':').slice(0, 3).join(':') + '::/48';
  return ip.split('.').slice(0, 3).join('.') + '.0/24';
}

/* ================= init + secret ================= */
let READY = null;
async function ensure(env) {
  if (!READY) READY = init(env).catch((e) => { READY = null; throw e; });
  return READY;
}
async function init(env) {
  await env.DB.batch(SCHEMA.map((s) => env.DB.prepare(s)));
  const v = await env.DB.prepare('SELECT v FROM meta WHERE k = ?').bind('seed').first();
  if (!v || +v.v !== SEED_VERSION) await seed(env);
}
async function secret(env) {
  if (env.QR_SECRET) return env.QR_SECRET;
  let r = await env.DB.prepare('SELECT v FROM meta WHERE k = ?').bind('secret').first();
  if (!r) { await env.DB.prepare('INSERT OR IGNORE INTO meta (k, v) VALUES (?, ?)').bind('secret', rand(32)).run(); r = await env.DB.prepare('SELECT v FROM meta WHERE k = ?').bind('secret').first(); }
  return r.v;
}
// QR token for a place and tag version: 128-bit, derived with the server secret; only its hash is stored
async function qrToken(env, placeId, version) { return b64url((await hmac(await secret(env), 'qr:' + placeId + ':' + version)).subarray(0, 16)); }

async function seed(env) {
  const t = now();
  const keep = ['meta'];
  const tables = ['places', 'qr', 'people', 'contractors', 'trade_owner', 'catalog', 'issues', 'media', 'events', 'handovers', 'calls', 'notifications', 'sessions', 'intents', 'staff_sessions', 'rl', 'blocks', 'idem', 'audit'];
  await env.DB.batch(tables.filter((x) => keep.indexOf(x) < 0).map((x) => env.DB.prepare('DELETE FROM ' + x)));
  const rows = buildSeed(t);
  const stmts = [];
  for (const tbl in COLS) {
    const cols = COLS[tbl];
    const sql = 'INSERT INTO ' + tbl + ' (' + cols.join(',') + ') VALUES (' + cols.map(() => '?').join(',') + ')';
    rows[tbl].forEach((r) => stmts.push(env.DB.prepare(sql).bind(...r)));
  }
  for (const p of rows.places) {
    const tok = await qrToken(env, p[0], 1);
    stmts.push(env.DB.prepare('INSERT INTO qr (hash, place_id, version, state, created) VALUES (?, ?, 1, ?, ?)').bind(await sha256(tok), p[0], 'active', t));
  }
  stmts.push(env.DB.prepare('INSERT OR REPLACE INTO meta (k, v) VALUES (?, ?)').bind('seed', String(SEED_VERSION)));
  stmts.push(env.DB.prepare('INSERT OR REPLACE INTO meta (k, v) VALUES (?, ?)').bind('seedAt', String(t)));
  for (let i = 0; i < stmts.length; i += 100) await env.DB.batch(stmts.slice(i, i + 100));
}

/* ================= rate limits ================= */
async function limited(env, key, limit, windowMs = 60e3) {
  const t = now();
  const bl = await env.DB.prepare('SELECT until FROM blocks WHERE k = ?').bind(key).first();
  if (bl && bl.until > t) return Math.ceil((bl.until - t) / 1000);
  const r = await env.DB.prepare('INSERT INTO rl (k, n, reset) VALUES (?1, 1, ?2) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN reset < ?3 THEN 1 ELSE n + 1 END, reset = CASE WHEN reset < ?3 THEN ?2 ELSE reset END RETURNING n, reset')
    .bind(key, t + windowMs, t).first();
  if (r.n <= limit) return 0;
  // repeat offenders: growing block time (1, 2, 4 … 60 minutes)
  const b = await env.DB.prepare('INSERT INTO blocks (k, until, strikes) VALUES (?1, ?2, 1) ON CONFLICT(k) DO UPDATE SET strikes = strikes + 1, until = ?3 + MIN(3600000, 60000 * (1 << MIN(strikes, 6))) RETURNING until')
    .bind(key, t + 60e3, t).first();
  await audit(env, 'anon', 'rate_limited', { key: key.split(':')[0] });
  return Math.max(1, Math.ceil((Math.max(b.until, r.reset) - t) / 1000));
}
async function guard(env, req, qrHash, throttled) {
  const ip = await sha256((await secret(env)) + ipPrefix(clientIp(req)));
  const checks = [['dq:' + ip + ':' + qrHash, LIMITS.perDeviceQr], ['q:' + qrHash, throttled ? 5 : LIMITS.perQr], ['g', LIMITS.global]];
  for (const c of checks) { const wait = await limited(env, c[0], c[1]); if (wait) throw new HttpError('rate_limited', 429, { 'Retry-After': String(wait) }); }
  return ip;
}
async function audit(env, actor, action, detail) {
  await env.DB.prepare('INSERT INTO audit (at, actor, action, detail) VALUES (?, ?, ?, ?)').bind(now(), actor, action, JSON.stringify(detail || {})).run();
}

/* ================= places, labels, catalog ================= */
const L3 = { en: { tent: 'Tent', camp: 'Camp', tank: 'Tank', gen: 'Generator', toilets: 'Toilets', kitchen: 'Kitchen' },
  ar: { tent: 'خيمة', camp: 'مخيم', tank: 'خزان', gen: 'مولّد', toilets: 'دورات المياه', kitchen: 'المطبخ' },
  tr: { tent: 'Çadır', camp: 'Kamp', tank: 'Tank', gen: 'Jeneratör', toilets: 'Tuvaletler', kitchen: 'Mutfak' } };
export function placeLabel(p, lang) {
  const l = L3[lang] || L3.en;
  const head = p.type === 'tent' ? l.tent + ' ' + p.code : p.type === 'toilet' ? l.toilets + ' ' + p.code : p.type === 'kitchen' ? l.kitchen : p.type === 'generator' ? l.gen + ' ' + p.code : l.tank + ' ' + p.code;
  return [head, l.camp + ' ' + p.camp, REGIONS[p.region][lang] || REGIONS[p.region].en, SECTORS[p.sector][lang] || SECTORS[p.sector].en].join(' · ');
}
const labels = (p) => ({ en: placeLabel(p, 'en'), ar: placeLabel(p, 'ar'), tr: placeLabel(p, 'tr') });

async function qrLookup(env, token) {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token || '')) return null;
  const h = await sha256(token);
  const q = await env.DB.prepare('SELECT q.hash, q.state, q.throttled_until, p.* FROM qr q JOIN places p ON p.id = q.place_id WHERE q.hash = ?').bind(h).first();
  return q;
}
async function choicesFor(env, type) {
  const r = await env.DB.prepare('SELECT id, name_en, name_ar, name_tr, icon FROM catalog WHERE place_type = ? AND active = 1 ORDER BY ord').bind(type).all();
  return r.results.map((c) => ({ id: c.id, icon: c.icon, name: { en: c.name_en, ar: c.name_ar, tr: c.name_tr } }));
}
async function othersSuggest(env, type) {
  const r = await env.DB.prepare("SELECT title, COUNT(*) n FROM issues i JOIN places p ON p.id = i.place_id WHERE p.type = ? AND i.catalog_id IS NULL AND i.title IS NOT NULL AND i.status != 'discarded' AND i.created > ? GROUP BY lower(title) HAVING n >= 2 ORDER BY n DESC LIMIT 4")
    .bind(type, now() - 30 * 864e5).all();
  const extra = r.results.map((x) => x.title);
  const out = {};
  for (const lang in OTHERS_SUGGEST) out[lang] = [...new Set(extra.concat(OTHERS_SUGGEST[lang]))].slice(0, 8);
  return out;
}

/* ================= people, scope, routing ================= */
async function person(env, id) { return id ? env.DB.prepare('SELECT * FROM people WHERE id = ?').bind(id).first() : null; }
async function campManager(env, p) { return env.DB.prepare("SELECT * FROM people WHERE role = 'manager' AND sector = ? AND region = ? AND camp = ?").bind(p.sector, p.region, p.camp).first(); }
async function supervisorOf(env, p) { return env.DB.prepare("SELECT * FROM people WHERE role = 'supervisor' AND sector = ? AND region = ?").bind(p.sector, p.region).first(); }
async function gmOf(env, p) { return env.DB.prepare("SELECT * FROM people WHERE role = 'gm' AND sector = ?").bind(p.sector).first(); }
async function firstOwner(env, place) { return (await campManager(env, place)) || (await supervisorOf(env, place)) || (await gmOf(env, place)); }
// hand-over chain: Camp Manager → Region Supervisor → Sector GM → GPM
async function nextUp(env, ownerId, place) {
  const o = await person(env, ownerId);
  const role = o ? o.role : 'manager';
  if (role === 'manager') return (await supervisorOf(env, place)) || (await gmOf(env, place)) || person(env, 'gpm');
  if (role === 'supervisor') return (await gmOf(env, place)) || person(env, 'gpm');
  if (role === 'gm') return person(env, 'gpm');
  return null;
}
function scopeSql(me, alias = 'p') {
  if (me.role === 'gpm') return ['1=1', []];
  if (me.role === 'gm') return [alias + '.sector = ?', [me.sector]];
  if (me.role === 'supervisor') return [alias + '.sector = ? AND ' + alias + '.region = ?', [me.sector, me.region]];
  return [alias + '.sector = ? AND ' + alias + '.region = ? AND ' + alias + '.camp = ?', [me.sector, me.region, me.camp]];
}
function inScope(me, p) {
  if (me.role === 'gpm') return true;
  if (me.role === 'gm') return p.sector === me.sector;
  if (me.role === 'supervisor') return p.sector === me.sector && p.region === me.region;
  return p.sector === me.sector && p.region === me.region && +p.camp === +me.camp;
}
async function contractorFor(env, place, trade, catalogContractor) {
  if (!trade) return null;
  const r = await env.DB.prepare('SELECT contractor_id FROM trade_owner WHERE scope = ? AND trade = ?').bind(place.id, trade).first()
    || await env.DB.prepare('SELECT contractor_id FROM trade_owner WHERE scope = ? AND trade = ?').bind(place.sector + '-' + place.region + '-' + place.camp, trade).first();
  return r ? r.contractor_id : (catalogContractor || null);
}
async function notify(env, personIds, issueId, kind, data) {
  const t = now();
  const ids = [...new Set(personIds.filter(Boolean))];
  if (ids.length) await env.DB.batch(ids.map((p) => env.DB.prepare('INSERT INTO notifications (person_id, issue_id, at, kind, data) VALUES (?, ?, ?, ?, ?)').bind(p, issueId, t, kind, JSON.stringify(data || {}))));
}
const event = (env, issueId, by, type, data) => env.DB.prepare('INSERT INTO events (issue_id, at, by, type, data) VALUES (?, ?, ?, ?, ?)').bind(issueId, now(), by, type, JSON.stringify(data || {}));

async function newRef(env) {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let k = 0; k < 8; k++) {
    const u = crypto.getRandomValues(new Uint8Array(4));
    const ref = 'QMS-' + [...u].map((x) => A[x % A.length]).join('');
    if (!(await env.DB.prepare('SELECT 1 FROM issues WHERE ref = ?').bind(ref).first())) return ref;
  }
  return 'QMS-' + rand(6).toUpperCase();
}

/* ================= media: intents and verification ================= */
async function signUpload(env, key, mime, max, exp, owner) { return b64url((await hmac(await secret(env), ['up', key, mime, max, exp, owner].join('|'))).subarray(0, 18)); }
async function makeIntents(env, owner, files) {
  if (!Array.isArray(files) || !files.length || files.length > UPLOAD.maxFiles) throw new HttpError('bad_files', 400);
  const exp = now() + 5 * 60e3;
  const out = [];
  for (const f of files) {
    const mime = String(f.type || '').toLowerCase();
    if (UPLOAD.types.indexOf(mime) < 0) throw new HttpError('bad_type', 400);
    const isVideo = mime.startsWith('video/');
    const max = isVideo ? UPLOAD.video : UPLOAD.photo;
    const size = +f.size || 0;
    if (size <= 0 || size > max) throw new HttpError('too_large', 413);
    if (isVideo && f.duration && +f.duration > UPLOAD.videoSec) throw new HttpError('too_long', 400);
    const key = crypto.randomUUID();
    const sig = await signUpload(env, key, mime, size, exp, owner);
    await env.DB.prepare('INSERT INTO intents (key, session, mime, max, exp) VALUES (?, ?, ?, ?, ?)').bind(key, owner, mime, size, exp).run();
    out.push({ key, method: 'PUT', url: '/u/' + key + '?e=' + exp + '&s=' + sig, headers: { 'Content-Type': mime }, expires: exp });
  }
  return out;
}
async function putUpload(env, req, key, url) {
  if (!/^[0-9a-f-]{36}$/.test(key)) throw new HttpError('not_found', 404);
  const it = await env.DB.prepare('SELECT * FROM intents WHERE key = ?').bind(key).first();
  const exp = +url.searchParams.get('e');
  if (!it || it.exp < now() || exp !== it.exp) throw new HttpError('expired', 403);
  const sig = await signUpload(env, key, it.mime, it.max, it.exp, it.session);
  if (sig !== url.searchParams.get('s')) throw new HttpError('forbidden', 403);
  if ((req.headers.get('content-type') || '').split(';')[0].trim().toLowerCase() !== it.mime) throw new HttpError('bad_type', 415);
  const len = +(req.headers.get('content-length') || 0);
  if (len > it.max) throw new HttpError('too_large', 413);
  const buf = await req.arrayBuffer();
  if (!buf.byteLength || buf.byteLength > it.max) throw new HttpError('too_large', 413);
  // private quarantine area; anything not attached is swept after 24 h
  await env.MEDIA.put('q/' + key, buf, { expirationTtl: 86400, metadata: { mime: it.mime } });
  await env.DB.prepare('UPDATE intents SET uploaded = 1, size = ? WHERE key = ?').bind(buf.byteLength, key).run();
  return json({ ok: true });
}
async function checkKeys(env, owner, keys) {
  if (!Array.isArray(keys) || !keys.length || keys.length > UPLOAD.maxFiles) throw new HttpError('media_required', 400);
  const out = [];
  for (const k of keys) {
    const it = await env.DB.prepare('SELECT * FROM intents WHERE key = ? AND session = ? AND uploaded = 1').bind(String(k), owner).first();
    if (!it) throw new HttpError('bad_media', 400);
    out.push(it);
  }
  return out;
}
// verify one quarantined file: exists, size matches, real type, length, metadata removed → main store
async function verifyFile(env, m) {
  const obj = await env.MEDIA.get('q/' + m.key, 'arrayBuffer');
  if (!obj) return { ok: false, why: 'missing' };
  const u8 = new Uint8Array(obj);
  if (m.size && u8.length !== m.size) return { ok: false, why: 'size_mismatch' };
  const r = cleanMedia(u8, m.mime);
  if (!r.ok) return r;
  if (r.isVideo && r.duration !== null && r.duration > UPLOAD.videoSec) return { ok: false, why: 'too_long' };
  if (!r.isVideo && r.bytes.length > UPLOAD.photo) return { ok: false, why: 'too_large' };
  const hash = await sha256(r.bytes);
  await env.MEDIA.put('m/' + m.key, r.bytes, { metadata: { mime: r.mime } });
  await env.MEDIA.delete('q/' + m.key);
  return { ok: true, mime: r.mime, size: r.bytes.length, sha: hash, duration: r.duration };
}
async function verifyIssue(env, issueId) {
  const iss = await env.DB.prepare('SELECT * FROM issues WHERE id = ?').bind(issueId).first();
  if (!iss) return;
  const ms = (await env.DB.prepare("SELECT * FROM media WHERE issue_id = ? AND state = 'quarantine'").bind(issueId).all()).results;
  let bad = null;
  const done = [];
  for (const m of ms) {
    const r = await verifyFile(env, m);
    if (!r.ok) { bad = r.why; break; }
    done.push([m.key, r]);
  }
  const place = await env.DB.prepare('SELECT * FROM places WHERE id = ?').bind(iss.place_id).first();
  if (bad) {
    for (const m of ms) { await env.MEDIA.delete('q/' + m.key); await env.MEDIA.delete('m/' + m.key); }
    const stmts = [env.DB.prepare("UPDATE media SET state = 'rejected' WHERE issue_id = ? AND state = 'quarantine'").bind(issueId)];
    if (iss.status === 'pending_verification') stmts.push(env.DB.prepare("UPDATE issues SET status = 'discarded', updated = ? WHERE id = ?").bind(now(), issueId));
    stmts.push(event(env, issueId, 'system', 'verification_failed', { why: bad }));
    await env.DB.batch(stmts);
    await audit(env, 'system', 'media_rejected', { issue: issueId, why: bad });
    return;
  }
  const stmts = done.map(([k, r]) => env.DB.prepare("UPDATE media SET state = 'clean', mime = ?, size = ?, sha256 = ?, duration = ? WHERE key = ?").bind(r.mime, r.size, r.sha, r.duration, k));
  // exact duplicate photos from other reports are flagged on the timeline
  for (const [k, r] of done) {
    const dup = await env.DB.prepare("SELECT issue_id FROM media WHERE sha256 = ? AND key != ? AND state = 'clean' LIMIT 1").bind(r.sha, k).first();
    if (dup) stmts.push(event(env, issueId, 'system', 'duplicate_media', { of: dup.issue_id }));
  }
  if (iss.status === 'pending_verification') {
    const t = now();
    const sev = iss.severity || 'major';
    stmts.push(env.DB.prepare("UPDATE issues SET status = 'open', opened = ?, ack_due = ?, due = ?, updated = ? WHERE id = ?").bind(t, t + ACK_M[sev] * 60e3, t + SLA_H[sev] * 3600e3, t, issueId));
    stmts.push(event(env, issueId, 'system', 'verified', {}));
    stmts.push(event(env, issueId, 'system', 'routed', { to: iss.owner_id }));
    await env.DB.batch(stmts);
    const sup = place ? await supervisorOf(env, place) : null;
    await notify(env, [iss.owner_id], issueId, 'new', {});
    if (sup && sup.id !== iss.owner_id) await notify(env, [sup.id], issueId, 'watch', {});
  } else {
    stmts.push(event(env, issueId, 'system', 'media_added', { n: done.length }));
    await env.DB.batch(stmts);
  }
}

/* ================= public QR API ================= */
async function publicApi(env, req, ctx, parts, url) {
  const token = parts[2];
  const q = await qrLookup(env, token);
  if (!q) { await limited(env, 'miss:' + ipPrefix(clientIp(req)), 30); throw new HttpError('not_found', 404); }
  if (q.state !== 'active') throw new HttpError('gone', 410);
  const throttled = q.throttled_until > now();
  const action = parts[3] || '';
  if (req.method === 'GET' && !action) {
    const wait = await limited(env, 'look:' + ipPrefix(clientIp(req)), 60);
    if (wait) throw new HttpError('rate_limited', 429, { 'Retry-After': String(wait) });
    return json({ place: { label: labels(q), type: q.type }, choices: await choicesFor(env, q.type), others: await othersSuggest(env, q.type), turnstile: env.TURNSTILE_SITE_KEY || '1x00000000000000000000AA' });
  }
  if (req.method !== 'POST') throw new HttpError('not_found', 404);
  // rate limits apply to the steps that create something: sessions and reports
  const ipHash = action === 'session' || action === 'issues' ? await guard(env, req, q.hash, throttled) : await sha256((await secret(env)) + ipPrefix(clientIp(req)));
  const uaHash = await sha256(req.headers.get('user-agent') || '');
  if (action === 'session') {
    const body = await readJson(req);
    // bot check first: verify the challenge token with the provider before anything is issued
    const form = new FormData();
    form.append('secret', env.TURNSTILE_SECRET || TURNSTILE_TEST_SECRET);
    form.append('response', clean(body.turnstile, 4096));
    form.append('remoteip', clientIp(req));
    let okBot = false;
    try { const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form }); okBot = !!(await r.json()).success; } catch (e) { okBot = false; }
    if (!okBot) { await audit(env, 'anon', 'bot_check_failed', { place: q.id }); throw new HttpError('bot_check', 403); }
    const sid = rand(32);
    await env.DB.prepare('INSERT INTO sessions (id, qr_hash, ip, ua, exp) VALUES (?, ?, ?, ?, ?)').bind(await sha256(sid), q.hash, ipHash, uaHash, now() + SESSION_MS).run();
    return json({ session: sid, expires: now() + SESSION_MS });
  }
  // everything below needs a live session bound to this QR, network prefix and browser
  const sidRaw = req.headers.get('x-session') || '';
  const sid = await sha256(sidRaw);
  // a retried report (same session + Idempotency-Key) gets the original answer, even after the session was consumed
  const idemKey = clean(req.headers.get('idempotency-key'), 80);
  const idemHash = await sha256(q.hash + ':' + sid + ':' + idemKey);
  if (action === 'issues' && idemKey.length >= 8) {
    const prior = await env.DB.prepare('SELECT ref, track FROM idem WHERE k = ?').bind(idemHash).first();
    if (prior) return json({ ref: prior.ref, track: prior.track, repeat: true });
  }
  const s = await env.DB.prepare('SELECT * FROM sessions WHERE id = ?').bind(sid).first();
  if (!s || s.used || s.exp < now() || s.qr_hash !== q.hash || s.ip !== ipHash || s.ua !== uaHash) throw new HttpError('session', 401);
  if (action === 'upload-intent') {
    const body = await readJson(req);
    return json({ uploads: await makeIntents(env, 'anon:' + sid, body.files) });
  }
  if (action === 'issues') {
    if (!idemKey || idemKey.length < 8) throw new HttpError('idempotency_key', 400);
    const body = await readJson(req);
    const catalogId = body.catalogId ? clean(body.catalogId, 20) : null;
    let cat = null;
    if (catalogId) {
      cat = await env.DB.prepare('SELECT * FROM catalog WHERE id = ? AND active = 1').bind(catalogId).first();
      if (!cat || cat.place_type !== q.type) throw new HttpError('bad_choice', 400);
    }
    const name = clean(body.name, 80);
    const note = clean(body.note, 500);
    if (!cat && name.length < 2) throw new HttpError('name_required', 400);
    const its = await checkKeys(env, 'anon:' + sid, body.keys);
    // consume the session atomically: single use
    const used = await env.DB.prepare('UPDATE sessions SET used = 1 WHERE id = ? AND used = 0 AND exp > ? RETURNING id').bind(sid, now()).first();
    if (!used) throw new HttpError('session', 401);
    const t = now();
    // abuse watch: same QR and same problem inside a short window is merged into the open issue
    const dup = cat
      ? await env.DB.prepare("SELECT * FROM issues WHERE place_id = ? AND catalog_id = ? AND status NOT IN ('closed','discarded') AND created > ? ORDER BY created DESC LIMIT 1").bind(q.id, cat.id, t - MERGE_MS).first()
      : await env.DB.prepare("SELECT * FROM issues WHERE place_id = ? AND catalog_id IS NULL AND lower(title) = lower(?) AND status NOT IN ('closed','discarded') AND created > ? ORDER BY created DESC LIMIT 1").bind(q.id, name, t - MERGE_MS).first();
    let issueId, ref, track = rand(18);
    const stmts = [];
    if (dup) {
      issueId = dup.id; ref = dup.ref;
      stmts.push(env.DB.prepare('UPDATE issues SET reports = reports + 1, updated = ?, track = ?, track_exp = ? WHERE id = ?').bind(t, await sha256(track), t + 2 * 3600e3, issueId));
      stmts.push(event(env, issueId, 'public', 'merged', { note: note || null }));
    } else {
      issueId = 'I' + t.toString(36).toUpperCase() + rand(3).toUpperCase().replace(/[-_]/g, 'X');
      ref = await newRef(env);
      const owner = await firstOwner(env, q);
      const sev = cat ? cat.severity : null;
      const contractor = cat ? await contractorFor(env, q, cat.category, cat.contractor_id) : null;
      stmts.push(env.DB.prepare('INSERT INTO issues (id, ref, place_id, catalog_id, title, category, severity, status, owner_id, contractor_id, source, note, qr_hash, created, ack_due, due, updated, track, track_exp) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(issueId, ref, q.id, cat ? cat.id : null, cat ? null : name, cat ? cat.category : null, sev, 'pending_verification', owner ? owner.id : 'gpm', contractor, 'public', note || null, q.hash, t,
          t + ACK_M[sev || 'major'] * 60e3, t + SLA_H[sev || 'major'] * 3600e3, t, await sha256(track), t + 2 * 3600e3));
      stmts.push(event(env, issueId, 'public', 'reported', { source: 'public', catalog: cat ? cat.id : null, title: cat ? null : name, lang: clean(body.lang, 5) }));
    }
    its.forEach((it) => stmts.push(env.DB.prepare('INSERT INTO media (key, issue_id, kind, mime, size, by, created, state) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(it.key, issueId, 'before', it.mime, it.size, 'public', t, 'quarantine')));
    its.forEach((it) => stmts.push(env.DB.prepare('DELETE FROM intents WHERE key = ?').bind(it.key)));
    stmts.push(env.DB.prepare('INSERT INTO idem (k, ref, track, created) VALUES (?, ?, ?, ?)').bind(idemHash, ref, track, t));
    await env.DB.batch(stmts);
    await audit(env, 'anon', dup ? 'report_merged' : 'report_created', { ref, place: q.id });
    // spike alert per QR: auto throttle and tell the GPM
    const recent = await env.DB.prepare("SELECT COUNT(*) n FROM audit WHERE action IN ('report_created','report_merged') AND detail LIKE ? AND at > ?").bind('%"place":"' + q.id + '"%', t - SPIKE.windowMs).first();
    if (recent.n >= SPIKE.count && !throttled) {
      await env.DB.prepare('UPDATE qr SET throttled_until = ? WHERE hash = ?').bind(t + SPIKE.throttleMs, q.hash).run();
      await notify(env, ['gpm'], issueId, 'spike', { place: q.id, n: recent.n });
      await audit(env, 'system', 'qr_throttled', { place: q.id, n: recent.n });
    }
    ctx.waitUntil(verifyIssue(env, issueId));
    return json({ ref, track });
  }
  throw new HttpError('not_found', 404);
}
async function trackApi(env, req, token) {
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) throw new HttpError('not_found', 404);
  const i = await env.DB.prepare('SELECT ref, status, track_exp FROM issues WHERE track = ?').bind(await sha256(token)).first();
  if (!i || i.track_exp < now()) throw new HttpError('not_found', 404);
  const checked = i.status !== 'pending_verification';
  return json({ ref: i.ref, received: true, check: i.status === 'discarded' ? 'failed' : checked ? 'done' : 'pending', sent: checked && i.status !== 'discarded' });
}

/* ================= staff API ================= */
async function staffAuth(env, req) {
  const h = req.headers.get('authorization') || '';
  const tok = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!tok) throw new HttpError('auth', 401);
  const s = await env.DB.prepare('SELECT * FROM staff_sessions WHERE id = ?').bind(await sha256(tok)).first();
  if (!s || s.exp < now()) throw new HttpError('auth', 401);
  const me = await person(env, s.person_id);
  if (!me) throw new HttpError('auth', 401);
  return me;
}
function slaInfo(i) {
  const t = now();
  return { due: i.due, ackDue: i.ack_due, overdue: i.status !== 'closed' && i.due < t, left: i.due - t };
}
async function issueRows(env, where, args) {
  const r = await env.DB.prepare('SELECT i.*, p.type ptype, p.sector, p.region, p.camp, p.code, o.name owner_name, o.role owner_role, c.name_en cat_en, c.name_ar cat_ar, c.name_tr cat_tr, c.icon cat_icon, ' +
    "(SELECT key FROM media m WHERE m.issue_id = i.id AND m.kind = 'before' AND m.state = 'clean' ORDER BY created LIMIT 1) thumb " +
    'FROM issues i JOIN places p ON p.id = i.place_id LEFT JOIN people o ON o.id = i.owner_id LEFT JOIN catalog c ON c.id = i.catalog_id WHERE ' + where + ' ORDER BY i.created DESC LIMIT 400').bind(...args).all();
  return r.results.map(shape);
}
function shape(i) {
  const p = { id: i.place_id, type: i.ptype, sector: i.sector, region: i.region, camp: i.camp, code: i.code };
  return { id: i.id, ref: i.ref, status: i.status, severity: i.severity, category: i.category, unclassified: !i.catalog_id && !i.severity,
    title: i.catalog_id ? { en: i.cat_en, ar: i.cat_ar, tr: i.cat_tr } : { en: i.title, ar: i.title, tr: i.title }, others: !i.catalog_id, icon: i.cat_icon || 'dots',
    place: Object.assign(p, { label: labels(p) }), owner: { id: i.owner_id, name: i.owner_name, role: i.owner_role }, source: i.source, reports: i.reports,
    created: i.created, opened: i.opened, updated: i.updated, blockReason: i.block_reason, sla: slaInfo(i), thumb: i.thumb };
}
async function listIssues(env, me, url) {
  const [w, a] = scopeSql(me);
  const mine = url.searchParams.get('scope') === 'mine';
  const where = "i.status NOT IN ('pending_verification','discarded') AND " + (mine ? 'i.owner_id = ?' : '(' + w + ' OR i.owner_id = ?)');
  return issueRows(env, where, mine ? [me.id] : a.concat([me.id]));
}
async function dashboard(env, me) {
  const list = await listIssues(env, me, new URL('http://x/?scope=all'));
  const c = { open: 0, in_progress: 0, blocked: 0, pending_approval: 0, overdue: 0, closed: 0, mine: 0 };
  list.forEach((i) => {
    if (i.status === 'open' || i.status === 'acknowledged') c.open++;
    else if (c[i.status] !== undefined) c[i.status]++;
    if (i.sla.overdue && i.status !== 'closed') c.overdue++;
    if (i.owner.id === me.id && i.status !== 'closed') c.mine++;
  });
  const pv = await env.DB.prepare("SELECT COUNT(*) n FROM issues WHERE status = 'pending_verification'").first();
  return { counts: c, pendingVerification: me.role === 'gpm' ? pv.n : undefined, blocked: list.filter((i) => i.status === 'blocked').map((i) => ({ id: i.id, ref: i.ref, holder: i.owner, place: i.place.label, title: i.title, since: i.updated, reason: i.blockReason })) };
}
function allowed(me, i, place) {
  const own = i.owner_id === me.id;
  const s = i.status;
  const a = [];
  const active = ['open', 'acknowledged', 'in_progress', 'blocked'].indexOf(s) >= 0;
  if (own && (s === 'open' || s === 'blocked')) a.push('ack');
  if (own && active && i.contractor_id) a.push('call');
  if (own && (s === 'acknowledged' || s === 'open' || s === 'blocked')) a.push('start');
  if (own && active && !i.catalog_id && !i.severity) a.push('classify');
  if (own && (s === 'in_progress' || s === 'acknowledged')) a.push('submit');
  if (own && active && me.role !== 'gpm') a.push('block');
  if (own && active && me.role !== 'manager') a.push('reassign');
  if (me.role === 'gpm' && s === 'pending_approval') a.push('approve', 'reject');
  return a;
}
async function issueDetail(env, me, id) {
  const i = await env.DB.prepare('SELECT * FROM issues WHERE id = ?').bind(id).first();
  if (!i || i.status === 'discarded' || i.status === 'pending_verification') throw new HttpError('not_found', 404);
  const place = await env.DB.prepare('SELECT * FROM places WHERE id = ?').bind(i.place_id).first();
  if (!inScope(me, place) && i.owner_id !== me.id) throw new HttpError('not_found', 404);
  const row = (await issueRows(env, 'i.id = ?', [id]))[0];
  const contractor = i.contractor_id ? await env.DB.prepare('SELECT * FROM contractors WHERE id = ?').bind(i.contractor_id).first() : null;
  const media = (await env.DB.prepare("SELECT key, kind, mime, duration, by, created, lat, lng FROM media WHERE issue_id = ? AND state = 'clean' ORDER BY created").bind(id).all()).results;
  const events = (await env.DB.prepare('SELECT at, by, type, data FROM events WHERE issue_id = ? ORDER BY at, id').bind(id).all()).results.map((e) => Object.assign(e, { data: JSON.parse(e.data || '{}') }));
  const handovers = (await env.DB.prepare('SELECT * FROM handovers WHERE issue_id = ? ORDER BY at').bind(id).all()).results;
  const calls = (await env.DB.prepare('SELECT * FROM calls WHERE issue_id = ? ORDER BY at').bind(id).all()).results;
  const ids = new Set([i.owner_id, i.reporter_id]);
  events.forEach((e) => { ids.add(e.by); if (e.data.to) ids.add(e.data.to); });
  handovers.forEach((h) => { ids.add(h.from_id); ids.add(h.to_id); });
  calls.forEach((c) => ids.add(c.by));
  const people = {};
  for (const pid of ids) { const p = pid && await person(env, pid); if (p) people[pid] = { name: p.name, role: p.role, camp: p.camp, region: p.region, sector: p.sector }; }
  const next = await nextUp(env, i.owner_id, place);
  const watchers = [await supervisorOf(env, place), await gmOf(env, place)].filter(Boolean).map((p) => ({ id: p.id, name: p.name, role: p.role }));
  let reassignTo = [];
  if (allowed(me, i, place).indexOf('reassign') >= 0) {
    const [w, a] = scopeSql(me, 'x');
    reassignTo = (await env.DB.prepare("SELECT id, name, role, camp, region, sector FROM people x WHERE x.id != ? AND x.role IN ('manager','supervisor') AND " + w).bind(me.id, ...a).all()).results
      .filter((p) => p.role === 'manager' ? (p.sector === place.sector && p.region === place.region) : p.sector === place.sector);
  }
  return { issue: Object.assign(row, { note: i.note, contractorId: i.contractor_id, reporter: i.reporter_id }), contractor, media, events, handovers, calls, people,
    next: next ? { id: next.id, name: next.name, role: next.role } : null, watchers, actions: allowed(me, i, place), reassignTo };
}
async function act(env, me, id, body, ctx) {
  const i = await env.DB.prepare('SELECT * FROM issues WHERE id = ?').bind(id).first();
  if (!i) throw new HttpError('not_found', 404);
  const place = await env.DB.prepare('SELECT * FROM places WHERE id = ?').bind(i.place_id).first();
  const can = allowed(me, i, place);
  const type = String(body.type || '');
  if (can.indexOf(type) < 0) throw new HttpError('not_allowed', 403);
  const t = now();
  const stmts = [];
  const set = (sql, ...a) => stmts.push(env.DB.prepare('UPDATE issues SET ' + sql + ', updated = ? WHERE id = ?').bind(...a, t, id));
  let notifyIds = [], kind = null;
  if (type === 'ack') { set("status = 'acknowledged'"); stmts.push(event(env, id, me.id, 'acknowledged', {})); }
  else if (type === 'start') { set("status = 'in_progress'"); stmts.push(event(env, id, me.id, 'in_progress', {})); }
  else if (type === 'call') {
    const outcome = String(body.outcome || '');
    if (CALL_OUTCOMES.indexOf(outcome) < 0) throw new HttpError('bad_outcome', 400);
    const note = clean(body.note, 300);
    stmts.push(env.DB.prepare('INSERT INTO calls (issue_id, at, by, contractor_id, outcome, note) VALUES (?, ?, ?, ?, ?, ?)').bind(id, t, me.id, i.contractor_id, outcome, note || null));
    stmts.push(event(env, id, me.id, 'call', { outcome, note: note || null }));
    if ((outcome === 'coming' || outcome === 'fixed_by_phone') && i.status !== 'in_progress') { set("status = 'in_progress'"); stmts.push(event(env, id, me.id, 'in_progress', {})); }
  } else if (type === 'classify') {
    const cat = String(body.category || ''), sev = String(body.severity || '');
    if (TRADES.indexOf(cat) < 0 || !SLA_H[sev]) throw new HttpError('bad_class', 400);
    const contractor = await contractorFor(env, place, cat, null);
    const base = i.opened || i.created;
    set('category = ?, severity = ?, contractor_id = ?, due = ?, ack_due = ?', cat, sev, contractor, base + SLA_H[sev] * 3600e3, base + ACK_M[sev] * 60e3);
    stmts.push(event(env, id, me.id, 'classified', { category: cat, severity: sev, contractor }));
  } else if (type === 'submit') {
    const its = await checkKeys(env, 'staff:' + me.id, body.keys);
    const note = clean(body.note, 500);
    const lat = Number.isFinite(+body.lat) ? +(+body.lat).toFixed(5) : null, lng = Number.isFinite(+body.lng) ? +(+body.lng).toFixed(5) : null;
    const verified = [];
    for (const it of its) {
      await env.DB.prepare('INSERT INTO media (key, issue_id, kind, mime, size, by, created, state, lat, lng) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(it.key, id, 'after', it.mime, it.size, me.id, t, 'quarantine', lat, lng).run();
      const r = await verifyFile(env, it);
      if (!r.ok) { await env.DB.prepare("UPDATE media SET state = 'rejected' WHERE key = ?").bind(it.key).run(); throw new HttpError('bad_media', 400); }
      verified.push([it.key, r]);
    }
    verified.forEach(([k, r]) => stmts.push(env.DB.prepare("UPDATE media SET state = 'clean', mime = ?, size = ?, sha256 = ?, duration = ? WHERE key = ?").bind(r.mime, r.size, r.sha, r.duration, k)));
    its.forEach((it) => stmts.push(env.DB.prepare('DELETE FROM intents WHERE key = ?').bind(it.key)));
    set("status = 'pending_approval'");
    stmts.push(event(env, id, me.id, 'submitted', { note: note || null, photos: its.length }));
    notifyIds = ['gpm']; kind = 'approve';
  } else if (type === 'block') {
    const reason = String(body.reason || ''), why = clean(body.explanation, 500);
    if (BLOCK_REASONS.indexOf(reason) < 0) throw new HttpError('reason_required', 400);
    if (why.length < 5) throw new HttpError('explanation_required', 400);
    const up = await nextUp(env, i.owner_id, place);
    if (!up) throw new HttpError('no_next', 400);
    set("status = 'blocked', owner_id = ?, block_reason = ?", up.id, reason);
    stmts.push(env.DB.prepare('INSERT INTO handovers (issue_id, at, from_id, to_id, reason, explanation) VALUES (?, ?, ?, ?, ?, ?)').bind(id, t, me.id, up.id, reason, why));
    stmts.push(event(env, id, me.id, 'blocked', { reason, explanation: why, to: up.id }));
    notifyIds = [up.id]; kind = 'blocked';
  } else if (type === 'reassign') {
    const to = await person(env, String(body.to || ''));
    const why = clean(body.explanation, 500);
    if (!to || ['manager', 'supervisor'].indexOf(to.role) < 0 || !inScope(me, place)) throw new HttpError('bad_target', 400);
    if (why.length < 5) throw new HttpError('explanation_required', 400);
    set("status = 'open', owner_id = ?, block_reason = NULL, ack_due = ?", to.id, t + ACK_M[i.severity || 'major'] * 60e3);
    stmts.push(env.DB.prepare('INSERT INTO handovers (issue_id, at, from_id, to_id, reason, explanation) VALUES (?, ?, ?, ?, ?, ?)').bind(id, t, me.id, to.id, 'reassigned', why));
    stmts.push(event(env, id, me.id, 'reassigned', { to: to.id, explanation: why }));
    notifyIds = [to.id]; kind = 'assigned';
  } else if (type === 'approve') {
    set("status = 'closed'");
    stmts.push(event(env, id, me.id, 'approved', {}));
    notifyIds = [i.owner_id]; kind = 'approved';
  } else if (type === 'reject') {
    const note = clean(body.note, 500);
    if (note.length < 3) throw new HttpError('note_required', 400);
    set("status = 'in_progress'");
    stmts.push(event(env, id, me.id, 'rejected', { note }));
    notifyIds = [i.owner_id]; kind = 'rejected';
  }
  await env.DB.batch(stmts);
  if (kind) await notify(env, notifyIds, id, kind, {});
  await audit(env, me.id, 'issue_' + type, { issue: id });
  return issueDetail(env, me, id);
}
async function staffPlace(env, me, token) {
  const q = await qrLookup(env, token);
  if (!q) throw new HttpError('not_found', 404);
  if (q.state !== 'active') throw new HttpError('gone', 410);
  const open = await issueRows(env, "i.place_id = ? AND i.status NOT IN ('closed','discarded','pending_verification')", [q.id]);
  return { place: { id: q.id, label: labels(q), type: q.type, inScope: inScope(me, q) }, choices: await choicesFor(env, q.type), others: await othersSuggest(env, q.type), open, canReport: me.role !== 'gm' };
}
async function staffCreate(env, me, body) {
  if (me.role === 'gm') throw new HttpError('not_allowed', 403);      // GM cannot create records
  const q = await qrLookup(env, String(body.token || ''));
  if (!q || q.state !== 'active') throw new HttpError('not_found', 404);
  const catalogId = body.catalogId ? clean(body.catalogId, 20) : null;
  const cat = catalogId ? await env.DB.prepare('SELECT * FROM catalog WHERE id = ? AND active = 1').bind(catalogId).first() : null;
  if (catalogId && (!cat || cat.place_type !== q.type)) throw new HttpError('bad_choice', 400);
  const name = clean(body.name, 80), note = clean(body.note, 500);
  if (!cat && name.length < 2) throw new HttpError('name_required', 400);
  const its = await checkKeys(env, 'staff:' + me.id, body.keys);
  const t = now();
  const id = 'I' + t.toString(36).toUpperCase() + rand(3).toUpperCase().replace(/[-_]/g, 'X');
  const ref = await newRef(env);
  const owner = await firstOwner(env, q);
  const sev = cat ? cat.severity : null;
  const contractor = cat ? await contractorFor(env, q, cat.category, cat.contractor_id) : null;
  await env.DB.prepare('INSERT INTO issues (id, ref, place_id, catalog_id, title, category, severity, status, owner_id, contractor_id, source, reporter_id, note, qr_hash, created, opened, ack_due, due, updated) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, ref, q.id, cat ? cat.id : null, cat ? null : name, cat ? cat.category : null, sev, 'open', owner ? owner.id : 'gpm', contractor, 'staff', me.id, note || null, q.hash, t, t, t + ACK_M[sev || 'major'] * 60e3, t + SLA_H[sev || 'major'] * 3600e3, t).run();
  for (const it of its) {
    await env.DB.prepare('INSERT INTO media (key, issue_id, kind, mime, size, by, created, state) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(it.key, id, 'before', it.mime, it.size, me.id, t, 'quarantine').run();
    const r = await verifyFile(env, it);
    if (!r.ok) { await env.DB.batch([env.DB.prepare("UPDATE media SET state = 'rejected' WHERE issue_id = ?").bind(id), env.DB.prepare("UPDATE issues SET status = 'discarded' WHERE id = ?").bind(id)]); throw new HttpError('bad_media', 400); }
    await env.DB.prepare("UPDATE media SET state = 'clean', mime = ?, size = ?, sha256 = ?, duration = ? WHERE key = ?").bind(r.mime, r.size, r.sha, r.duration, it.key).run();
    await env.DB.prepare('DELETE FROM intents WHERE key = ?').bind(it.key).run();
  }
  await env.DB.batch([event(env, id, me.id, 'reported', { source: 'staff', catalog: cat ? cat.id : null, title: cat ? null : name }), event(env, id, 'system', 'routed', { to: owner ? owner.id : 'gpm' })]);
  const sup = await supervisorOf(env, q);
  if (owner && owner.id !== me.id) await notify(env, [owner.id], id, 'new', {});
  if (sup && sup.id !== (owner && owner.id)) await notify(env, [sup.id], id, 'watch', {});
  await audit(env, me.id, 'report_created', { ref, place: q.id, staff: true });
  return { id, ref };
}
async function catalogApi(env, me, req, parts) {
  if (req.method === 'GET' && !parts[2]) {
    const r = await env.DB.prepare('SELECT c.*, k.company contractor_name FROM catalog c LEFT JOIN contractors k ON k.id = c.contractor_id ORDER BY place_type, ord').all();
    const contractors = (await env.DB.prepare('SELECT id, company FROM contractors ORDER BY company').all()).results;
    return json({ entries: r.results, contractors, trades: TRADES, types: Object.keys(TYPES) });
  }
  if (req.method === 'GET' && parts[2] === 'others') {
    const r = await env.DB.prepare("SELECT p.type, lower(i.title) k, MIN(i.title) title, COUNT(*) n, MAX(i.created) last FROM issues i JOIN places p ON p.id = i.place_id WHERE i.catalog_id IS NULL AND i.title IS NOT NULL AND i.status != 'discarded' GROUP BY p.type, lower(i.title) ORDER BY n DESC LIMIT 40").all();
    return json({ others: r.results });
  }
  if (me.role !== 'gpm') throw new HttpError('not_allowed', 403);
  if (req.method === 'POST') {
    const b = await readJson(req);
    const e = {
      place_type: String(b.place_type || ''), name_en: clean(b.name_en, 60), name_ar: clean(b.name_ar, 60), name_tr: clean(b.name_tr, 60),
      category: String(b.category || ''), severity: String(b.severity || ''), icon: clean(b.icon, 12) || 'dots', active: b.active === false || b.active === 0 ? 0 : 1,
      contractor_id: b.contractor_id ? String(b.contractor_id) : null
    };
    if (!TYPES[e.place_type] || TRADES.indexOf(e.category) < 0 || !SLA_H[e.severity] || e.name_en.length < 2) throw new HttpError('bad_entry', 400);
    e.name_ar = e.name_ar || e.name_en; e.name_tr = e.name_tr || e.name_en;
    const sla = Number.isFinite(+b.sla_h) && +b.sla_h > 0 ? Math.min(240, +b.sla_h) : SLA_H[e.severity];
    let id = b.id ? clean(b.id, 20) : null;
    if (id) {
      const ex = await env.DB.prepare('SELECT id FROM catalog WHERE id = ?').bind(id).first();
      if (!ex) throw new HttpError('not_found', 404);
      await env.DB.prepare('UPDATE catalog SET place_type = ?, name_en = ?, name_ar = ?, name_tr = ?, category = ?, severity = ?, sla_h = ?, contractor_id = ?, icon = ?, active = ?, updated = ?, by = ? WHERE id = ?')
        .bind(e.place_type, e.name_en, e.name_ar, e.name_tr, e.category, e.severity, sla, e.contractor_id, e.icon, e.active, now(), me.id, id).run();
    } else {
      id = 'X' + now().toString(36).toUpperCase();
      const ord = await env.DB.prepare('SELECT COALESCE(MAX(ord), 0) + 1 o FROM catalog WHERE place_type = ?').bind(e.place_type).first();
      await env.DB.prepare('INSERT INTO catalog (id, place_type, name_en, name_ar, name_tr, category, severity, sla_h, contractor_id, icon, ord, active, updated, by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(id, e.place_type, e.name_en, e.name_ar, e.name_tr, e.category, e.severity, sla, e.contractor_id, e.icon, ord.o, e.active, now(), me.id).run();
    }
    await audit(env, me.id, 'catalog_saved', { id, active: e.active });
    return json({ ok: true, id });
  }
  throw new HttpError('not_found', 404);
}
async function qrApi(env, me, req, parts, url) {
  if (me.role !== 'gpm') throw new HttpError('not_allowed', 403);
  if (req.method === 'GET') {
    const camp = String(url.searchParams.get('camp') || 'arafat-IQ-1').split('-');
    const places = (await env.DB.prepare('SELECT p.*, q.version, q.state, q.throttled_until FROM places p LEFT JOIN qr q ON q.place_id = p.id AND q.version = (SELECT MAX(version) FROM qr WHERE place_id = p.id) WHERE p.sector = ? AND p.region = ? AND p.camp = ? ORDER BY p.ord')
      .bind(camp[0], camp[1], +camp[2]).all()).results;
    const out = [];
    for (const p of places) out.push({ id: p.id, type: p.type, label: labels(p), version: p.version, state: p.state, throttled: p.throttled_until > now(), link: p.state === 'active' ? '/q/' + await qrToken(env, p.id, p.version) : null });
    return json({ places: out });
  }
  const placeId = String(parts[2] || '');
  const cur = await env.DB.prepare('SELECT * FROM qr WHERE place_id = ? ORDER BY version DESC LIMIT 1').bind(placeId).first();
  if (!cur) throw new HttpError('not_found', 404);
  if (parts[3] === 'revoke') {
    await env.DB.prepare("UPDATE qr SET state = 'revoked', revoked = ? WHERE place_id = ? AND state = 'active'").bind(now(), placeId).run();
    await audit(env, me.id, 'qr_revoked', { place: placeId, version: cur.version });
    return json({ ok: true });
  }
  if (parts[3] === 'reissue') {
    await env.DB.prepare("UPDATE qr SET state = 'revoked', revoked = ? WHERE place_id = ? AND state = 'active'").bind(now(), placeId).run();
    const v = cur.version + 1;
    await env.DB.prepare('INSERT INTO qr (hash, place_id, version, state, created) VALUES (?, ?, ?, ?, ?)').bind(await sha256(await qrToken(env, placeId, v)), placeId, v, 'active', now()).run();
    await audit(env, me.id, 'qr_reissued', { place: placeId, version: v });
    return json({ ok: true, link: '/q/' + await qrToken(env, placeId, v) });
  }
  if (parts[3] === 'unthrottle') { await env.DB.prepare('UPDATE qr SET throttled_until = 0 WHERE place_id = ?').bind(placeId).run(); return json({ ok: true }); }
  throw new HttpError('not_found', 404);
}
async function staffApi(env, req, ctx, parts, url) {
  const route = parts[1];
  if (route === 'staff' && parts[2] === 'people' && req.method === 'GET') {
    // Phase 1 demo sign-in: pick a mock person
    const r = await env.DB.prepare('SELECT id, name, role, sector, region, camp FROM people ORDER BY CASE role WHEN \'gpm\' THEN 0 WHEN \'gm\' THEN 1 WHEN \'supervisor\' THEN 2 ELSE 3 END, sector, region, camp').all();
    return json({ people: r.results });
  }
  if (route === 'staff' && parts[2] === 'login' && req.method === 'POST') {
    const wait = await limited(env, 'login:' + ipPrefix(clientIp(req)), 20);
    if (wait) throw new HttpError('rate_limited', 429, { 'Retry-After': String(wait) });
    const b = await readJson(req);
    const p = await person(env, String(b.person || ''));
    if (!p) throw new HttpError('auth', 401);
    const tok = rand(32);
    await env.DB.prepare('INSERT INTO staff_sessions (id, person_id, exp) VALUES (?, ?, ?)').bind(await sha256(tok), p.id, now() + 12 * 3600e3).run();
    await audit(env, p.id, 'signed_in', {});
    return json({ token: tok, me: p });
  }
  const me = await staffAuth(env, req);
  if (route === 'me') {
    const n = await env.DB.prepare('SELECT COUNT(*) n FROM notifications WHERE person_id = ? AND seen = 0').bind(me.id).first();
    return json({ me, unread: n.n, rules: { sla: SLA_H, ack: ACK_M, blockReasons: BLOCK_REASONS, outcomes: CALL_OUTCOMES, trades: TRADES } });
  }
  if (route === 'staff' && parts[2] === 'logout') { await env.DB.prepare('DELETE FROM staff_sessions WHERE id = ?').bind(await sha256((req.headers.get('authorization') || '').slice(7))).run(); return json({ ok: true }); }
  if (route === 'dashboard') return json(await dashboard(env, me));
  if (route === 'issues' && req.method === 'GET' && !parts[2]) return json({ issues: await listIssues(env, me, url) });
  if (route === 'issues' && req.method === 'GET') return json(await issueDetail(env, me, parts[2]));
  if (route === 'issues' && req.method === 'POST' && parts[3] === 'action') return json(await act(env, me, parts[2], await readJson(req), ctx));
  if (route === 'upload-intent' && req.method === 'POST') { const b = await readJson(req); return json({ uploads: await makeIntents(env, 'staff:' + me.id, b.files) }); }
  if (route === 'place' && req.method === 'GET') return json(await staffPlace(env, me, parts[2]));
  if (route === 'report' && req.method === 'POST') return json(await staffCreate(env, me, await readJson(req)));
  if (route === 'catalog') return catalogApi(env, me, req, parts);
  if (route === 'qr') return qrApi(env, me, req, parts, url);
  if (route === 'notifications') {
    if (req.method === 'POST') { await env.DB.prepare('UPDATE notifications SET seen = 1 WHERE person_id = ?').bind(me.id).run(); return json({ ok: true }); }
    const r = await env.DB.prepare('SELECT n.*, i.ref FROM notifications n LEFT JOIN issues i ON i.id = n.issue_id WHERE n.person_id = ? ORDER BY n.at DESC LIMIT 50').bind(me.id).all();
    return json({ items: r.results });
  }
  if (route === 'media' && req.method === 'GET') {
    const key = decodeURIComponent(parts.slice(2).join('/'));
    const m = await env.DB.prepare("SELECT m.*, p.sector, p.region, p.camp, i.owner_id FROM media m JOIN issues i ON i.id = m.issue_id JOIN places p ON p.id = i.place_id WHERE m.key = ? AND m.state = 'clean'").bind(key).first();
    if (!m || (!inScope(me, m) && m.owner_id !== me.id)) throw new HttpError('not_found', 404);
    if (key.startsWith('static:')) { const r = await env.ASSETS.fetch(new Request(new URL(key.slice(7).split('#')[0], url).toString())); return withHeaders(r, { 'Cache-Control': 'private, max-age=300' }); }
    const obj = await env.MEDIA.getWithMetadata('m/' + key, 'arrayBuffer');
    if (!obj.value) throw new HttpError('not_found', 404);
    return withHeaders(new Response(obj.value, { headers: { 'Content-Type': (obj.metadata && obj.metadata.mime) || m.mime, 'Cache-Control': 'private, no-store' } }));
  }
  if (route === 'audit' && me.role === 'gpm') { const r = await env.DB.prepare('SELECT * FROM audit ORDER BY id DESC LIMIT 100').all(); return json({ items: r.results }); }
  if (route === 'reset' && req.method === 'POST' && me.role === 'gpm') { await seed(env); return json({ ok: true }); }
  // Demo / test only: run the 5-minute timer now, so testers can check escalation without waiting.
  if (route === 'tick' && req.method === 'POST' && me.role === 'gpm') { await tick(env); return json({ ok: true }); }
  throw new HttpError('not_found', 404);
}

/* ================= SLA timer (every 5 minutes) ================= */
export async function tick(env) {
  await ensure(env);
  const t = now();
  // reports stuck in Pending verification are discarded
  const stale = (await env.DB.prepare("SELECT id FROM issues WHERE status = 'pending_verification' AND created < ?").bind(t - PENDING_MAX_MS).all()).results;
  for (const s of stale) {
    const ms = (await env.DB.prepare('SELECT key FROM media WHERE issue_id = ?').bind(s.id).all()).results;
    for (const m of ms) { await env.MEDIA.delete('q/' + m.key); await env.MEDIA.delete('m/' + m.key); }
    await env.DB.batch([env.DB.prepare("UPDATE issues SET status = 'discarded', updated = ? WHERE id = ?").bind(t, s.id), event(env, s.id, 'system', 'verification_failed', { why: 'timeout' })]);
  }
  // not acknowledged in time → moves to the next owner up the chain
  const late = (await env.DB.prepare("SELECT i.*, p.sector, p.region, p.camp, p.type FROM issues i JOIN places p ON p.id = i.place_id WHERE i.status = 'open' AND i.ack_due < ?").bind(t).all()).results;
  for (const i of late) {
    const place = { id: i.place_id, sector: i.sector, region: i.region, camp: i.camp };
    const up = await nextUp(env, i.owner_id, place);
    if (!up) continue;
    await env.DB.batch([
      env.DB.prepare('UPDATE issues SET owner_id = ?, ack_due = ?, updated = ? WHERE id = ?').bind(up.id, t + ACK_M[i.severity || 'major'] * 60e3, t, i.id),
      env.DB.prepare('INSERT INTO handovers (issue_id, at, from_id, to_id, reason, explanation) VALUES (?, ?, ?, ?, ?, ?)').bind(i.id, t, i.owner_id, up.id, 'sla_ack', 'Not acknowledged within the SLA window.'),
      event(env, i.id, 'system', 'escalated', { from: i.owner_id, to: up.id, why: 'sla_ack' })
    ]);
    await notify(env, [up.id], i.id, 'escalated', {});
  }
  // overdue: tell the owner and the supervisor once
  const over = (await env.DB.prepare("SELECT i.*, p.sector, p.region, p.camp FROM issues i JOIN places p ON p.id = i.place_id WHERE i.status IN ('open','acknowledged','in_progress','blocked') AND i.due < ? AND NOT EXISTS (SELECT 1 FROM events e WHERE e.issue_id = i.id AND e.type = 'overdue')").bind(t).all()).results;
  for (const i of over) {
    const sup = await supervisorOf(env, i);
    await env.DB.batch([event(env, i.id, 'system', 'overdue', {})]);
    await notify(env, [i.owner_id, sup && sup.id], i.id, 'overdue', {});
  }
  // housekeeping (sessions, intents, counters — not issue history)
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE exp < ?').bind(t - 3600e3),
    env.DB.prepare('DELETE FROM intents WHERE exp < ?').bind(t - 86400e3),
    env.DB.prepare('DELETE FROM rl WHERE reset < ?').bind(t - 3600e3),
    env.DB.prepare('DELETE FROM blocks WHERE until < ?').bind(t - 86400e3),
    env.DB.prepare('DELETE FROM staff_sessions WHERE exp < ?').bind(t),
    env.DB.prepare('DELETE FROM idem WHERE created < ?').bind(t - 86400e3)
  ]);
}

/* ================= router ================= */
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const path = url.pathname;
    try {
      // same-origin only: no cross-site API calls
      const origin = req.headers.get('origin');
      if (origin && origin !== url.origin && (path.startsWith('/api/') || path.startsWith('/u/'))) return fail('forbidden', 403);
      if (req.method === 'OPTIONS') return fail('forbidden', 403);
      if (path.startsWith('/api/') || path.startsWith('/u/')) {
        await ensure(env);
        const parts = path.split('/').filter(Boolean);          // ['api', ...]
        if (path.startsWith('/u/') && req.method === 'PUT') return await putUpload(env, req, parts[1], url);
        if (parts[1] === 'q' && parts[2]) return await publicApi(env, req, ctx, parts, url);
        if (parts[1] === 'track' && parts[2]) return await trackApi(env, req, parts[2]);
        if (parts[1] === 'config') return json({ turnstile: env.TURNSTILE_SITE_KEY || '1x00000000000000000000AA' });
        return await staffApi(env, req, ctx, parts, url);
      }
      // public demo link: opens the reporter page for Tent 10 · Camp 1 · Iraq · Arafat (its current active tag)
      if (path === '/demo-report') {
        await ensure(env);
        const cur = await env.DB.prepare("SELECT version FROM qr WHERE place_id = ? AND state = 'active' ORDER BY version DESC LIMIT 1").bind('arafat-IQ-1-T10').first();
        if (!cur) return fail('gone', 410);
        return withHeaders(new Response(null, { status: 302, headers: { Location: (url.searchParams.get('base') === 'qms' ? '/qms' : '') + '/q/' + await qrToken(env, 'arafat-IQ-1-T10', cur.version) + '?public', 'Cache-Control': 'private, no-store' } }));
      }
      // public QR landing: always the reporter page; no shared caching
      if (path.startsWith('/q/')) {
        const r = await env.ASSETS.fetch(new Request(new URL('/report', url).toString()));
        return withHeaders(r, { 'Cache-Control': 'private, no-store' });
      }
      const r = await env.ASSETS.fetch(req);
      return withHeaders(r);
    } catch (e) {
      if (e instanceof HttpError) return fail(e.code, e.status, e.extra);
      console.error('error', e && e.message);
      return fail('server_error', 500);
    }
  },
  async scheduled(evt, env, ctx) { ctx.waitUntil(tick(env)); }
};
