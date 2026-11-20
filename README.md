# HAJJ 360 — Command Center demo (Firestore edition)

Built to the detailed design ("Enterprise Command Center 2"). Every screen reads from storage and
every action writes back to it. Arabic (RTL, main): `/` · English: `/en` — both pages share the same data.

## Run it

**Local mode (no setup).** Serve the `public` folder with any static server, e.g.
`npx serve public` or `python3 -m http.server -d public 8080`, then open http://localhost:8080.
With no Firebase config the app stores data in the browser (localStorage). Open tabs stay in sync,
but other people and devices do not see your changes. (Opening `index.html` straight from disk
will not work, because the app uses JavaScript modules.)

**Shared live mode (Firebase Firestore).**
1. In the Firebase console create a project, then add a **Web app** and copy its config.
2. Paste the config into `public/js/firebase-config.js`.
3. **Build › Firestore Database** → create a database (production mode is fine).
4. **Build › Authentication › Sign-in method** → enable **Anonymous**.
5. Put your project ID in `.firebaserc`, then from this folder:
   `npm i -g firebase-tools` · `firebase login` · `firebase deploy --only hosting,firestore:rules`

On the first visit the app writes the sample data into Firestore (collections `zones`, `camps`,
`issues`, `tasks`, `tickets`, `meta`). After that, everyone on the site sees the same data and
changes appear in all open browsers within a second. **Avatar menu › Reset demo data** wipes and
reloads the sample for everyone.

**Deploy on Cloudflare (Workers static assets).** From this folder run
`npx wrangler login` once, then `npx wrangler deploy`. The site goes live at
`https://hajj360-demo.<your-subdomain>.workers.dev` (English at `/en`). Hosting on Cloudflare doesn't
change storage: with a Firebase config in `public/js/firebase-config.js` the data is shared via
Firestore; without one each browser keeps its own copy.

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
- **Tent readiness** = weighted components: AC 25, fire safety 25, lighting 15, mattresses 20, sockets 15.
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
