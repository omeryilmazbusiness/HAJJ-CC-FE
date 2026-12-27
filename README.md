# HAJJ 360 — Command Center demo

Built to the detailed design ("Enterprise Command Center 2"). Every screen reads from storage and
every action writes back to it. Arabic (RTL, main): `/` · English: `/en` — both pages share the same data.

## Where it runs and where data is saved

**Live:** https://hajj360-demo.wifad-travel.workers.dev (Arabic) · `/en` (English).
**Mobile field app:** `/field` (Arabic) · `/field-en` (English) — open on a phone.
**Tent QR codes:** Camps › *Print tent QR codes* (`/qr?camp=arafat-TR-01`). Each code links to
`/field#t=<zone>-<sector>-<camp>-<tent>`, so scanning with the phone camera opens the field app with the tent locked.
Every push to `main` is deployed automatically by Cloudflare Workers Builds.

**Storage: Cloudflare D1** (database `hajj360-demo`, bound as `DB` in `wrangler.jsonc`).
`worker/index.js` serves the site and a small API:
- `GET /api/data[?since=ms]` — all records, or those changed since a time
- `POST /api/write` — `set` / `update` (dotted paths) / `push` changes
- `POST /api/reset` — replace everything with the sample data (Avatar menu › Reset demo data)
- `POST /api/photo`, `GET /api/photo/:id` — field photos (resized on the phone, stored in D1)
- `POST /api/classify` — Cloudflare Workers AI (Llama 3.2 11B Vision) classifies a defect photo into
  category + urgency + title. If AI is unavailable the inspector picks them by hand.

Each record is one row `docs(col, id, data JSON, updated)`. The first visit to an empty database
writes the sample data. Pages show changes instantly and save them in the background; other open
browsers pick them up within ~3 seconds.

**Fallbacks:** if `public/js/firebase-config.js` is filled in, Firestore is used instead. If the
API isn't there (e.g. `python3 -m http.server -d public`), the app runs in local mode and keeps
data in that browser only.

## Data version

The sample data has a version (`SEED_VERSION` in `seed.js`, now 3). When the site finds older data in
the database it replaces it with the current sample automatically.

Version 3 adds: camp boundaries (map), contractor / tent type / package / pilgrims / plan per camp and
tent, nine tent components, the four-tier escalation chain on pilgrim requests (`tier`, `chain` with a
block reason per tier, `resolved`), and task `dueAt` with picked tents.

## Pilgrim request escalation

Manager (camp) → Supervisor (sector) → General Manager (zone PM) → GPM. Whoever holds a request either
resolves it or blocks it with a reason, which moves it up one tier. Managers and supervisors do this on
the mobile app (Alerts › Pilgrim requests); the General Manager and GPM on the Support page.

## Mobile field app

- **QMS inspector:** scan the tent QR (or enter the tent) → take a photo → AI classification
  (editable) → note → *Instant Dispatch*. Creates a QMS issue assigned to that camp's manager, with a
  response SLA by urgency (critical 4h, high 12h, medium 24h).
- **Camp staff** (pick yourself under Profile): Alerts sorted by SLA with a live countdown →
  *Set In Progress*, *Mark Done / Resolved*, or *Mark Blocked* with a required reason, which hands
  the issue to the camp's supervisor. Dashboard and Tents tabs summarise your camps.
- Everything shows up on the command center's QMS board (photo, blocked reason, history).

## What reads and writes storage

| Screen | Reads | Writes |
|---|---|---|
| Dashboard | KPIs, sector/camp %, 30-day trend, issues, task counters — all calculated from stored records | Today's Nusuk % per zone into `zones/{id}.history` (one point per day, feeds the trend) |
| Camps | Checklist, tent matrix, readiness, open issues per tent | Approve / Return / Reset each ministry criterion |
| Tent inspector | Component status, last update, authorization | Mark components done/pending, Authorize & Sync (only at 100%) |
| QMS board | Issues by status, photos, owner, age | Issue dialog: owner, status (with history log) |
| Tasks | Kanban, live SLA countdown and pace label | Status changes (blocked needs a reason), assignee, per-tent status with reason/progress, **New Task** and **Import Q&Q** (General Manager only) |
| Support | Queue, conversation, AI translations | Replies, templates, escalation level, supervisor, status, Assign & Notify, Create QMS issue from a request |

Calculations (in `public/js/model.js`):
- **Tent readiness** = 9 components, each 0–100%, weighted: shell & site 20, lighting 10, carpeting 10,
  sockets 10, AC 15, sleeping units 15, luggage 5, fire safety 10, mosquito traps 5. A component shows
  **Issue** while an open QMS issue of the matching category sits on that tent.
- **Camp readiness** = average of checklist % and tent readiness %. Sector and zone % are averages of camps.
- **Compliance** = criteria approved ÷ criteria inspected (approved + returned).
- **Task pace** compares work done (tents done/in progress) with the share of the SLA window used.
- **Pilgrim satisfaction** is a stored value per zone (no ratings feed yet).

Import Q&Q reads the first sheet of an `.xlsx` (or a `.csv`) with columns Priority, Title,
Description, Zone, Sector, Camp, Tent, SLA, Manager. A sample is in `public/samples/`.

## Files
- `public/js/store.js` — storage layer (Firestore or localStorage behind one API)
- `public/js/seed.js` — the sample data written on first run / reset
- `public/js/model.js` — all calculations
- `public/js/app.js` — screens and actions · `public/js/i18n.js` — English and Arabic text
- `public/js/xlsx.js` — spreadsheet reader for Import Q&Q (no library)
- `firestore.rules` — demo rules: any signed-in (anonymous) visitor can read/write the demo collections

## Limits of this demo
- Roles are picked from the avatar menu, not enforced by login; the Firestore rules allow any visitor
  of the site to write. Add real sign-in and role checks before using real data.
- The "3D" tent view is three fixed SVG views, not an orbitable model.
- WhatsApp messages and AI translations are sample data; replies are stored but not sent.
- The camp-manager mobile app from the mobile PDF is not part of this build.

## Agent test team

AI tester agents that run the functional test cases in a real browser and write a report: see [`qa/README.md`](qa/README.md). Start with `bash qa/run.sh P1`.
