# HAJJ 360 · QMS (v2)

Separate from the command-center demo in the repository root: its own Cloudflare Worker (`hajj360-qms`), its own D1 database and its own media store. Phase 1 runs on mock data (Arafat and Mina, 3 regions, 4 camps each, 18 places per camp).

| Link | Who |
|---|---|
| `/` | Staff app (Camp Manager, Region Supervisor, GM, GPM). Phase 1 sign-in picks a mock person. Arabic by default, English toggle. |
| `/q/{token}` | Public problem report from a QR tag (EN / AR / TR). Staff who are signed in on the same phone get a staff report instead (status Open at once, their name recorded). |

## Business rules (Final flow)
- The QR tells the place and its type (tent, toilet block, kitchen, generator, water tank). The type decides the quick choices. Every type ends with **Others**.
- Severity, SLA and contractor come from the GPM catalog, never from the reporter. SLA: Critical 2 h, Major 8 h, Minor 48 h. Acknowledge windows: 30 min / 2 h / 8 h; when one is missed, the issue moves to the next owner.
- Media is required (photo, or video of up to 10 s). Others needs a name and arrives Unclassified; the Camp Manager sets category and severity.
- Life cycle: Pending verification → Open → Acknowledged → In progress → Pending approval → Closed. Side states: Blocked (reason + explanation, handed to Camp Manager → Region Supervisor → GM → GPM) and Rejected (GPM sends back to In progress).
- The GPM approves every repair, comparing the before and after photos. Calls to the contractor are logged ("No answer" allows Block).
- Everyone except the GPM sees only their scope. The GM cannot create records. History (events, hand-overs, calls) is append-only.

## Public API security (as implemented)
1. Security headers on every response (HSTS, CSP, nosniff, frame deny, no referrer), same-origin API only, JSON bodies capped at 16 KB, no cookies.
2. QR tokens: 128-bit, derived with a server secret; only the SHA-256 hash is stored. Revoked or reissued tags give 410, unknown ones 404.
3. Landing returns only the place label, type and quick choices; private, no-store.
4. Bot check: Cloudflare Turnstile verified on the server before a session is issued.
5. Session: 256-bit, 8 minutes, bound to the QR, the /24 network prefix and a user-agent hash, consumed atomically when the report is created.
6. Rate limits: 10/min per device and QR, 60/min per QR, global cap; 429 with Retry-After; growing block for repeat offenders.
7. Upload intent: allow-listed types, at most 3 files, photo ≤ 8 MiB, video ≤ 25 MiB and 10 s; server-chosen keys; signed PUT URL valid 5 minutes, bound to type and size, into a quarantine area swept after 24 h.
8. Create: needs the session and an Idempotency-Key; the choice must belong to the place type; name ≤ 80 and note ≤ 500 characters with control characters removed.
9. Media check: real type by magic bytes, size match, video length, EXIF/GPS and metadata removed (JPEG, PNG, WebP, MP4/MOV), exact-duplicate detection; clean files move to the main store and the issue opens; failures are discarded silently.
10. Abuse watch: same QR + same problem within 30 minutes is merged; spike alert and auto-throttle per QR; one-click revoke.
11. Privacy: IP stored only as a salted hash of its prefix; no reporter personal data; audit log of decisions; generic errors.

**Phase 2 items:** antivirus scanning and perceptual hashing need an external scanning service (Workers cannot run ClamAV/ffprobe); real Turnstile keys; the QR secret as a Worker secret; real places, people and contractors.

## Go-live settings
- `TURNSTILE_SITE_KEY` (var) and `TURNSTILE_SECRET` (secret) — the config ships Cloudflare's always-pass test key.
- `QR_SECRET` (secret, optional) — otherwise a random secret is generated and kept in the database. Changing it changes every printed QR code.

## Deploy
Cloudflare → Workers & Pages → Create → Import a repository → this repository, **Root directory `qms`**, Worker name `hajj360-qms`. The D1 database and KV store are created on the first deploy. The 5-minute cron (SLA escalation, cleanup) comes from `wrangler.jsonc`.
