# HAJJ 360 · QMS — functional test cases for the agent team

Source of truth: *HAJJ360 QMS Business Flow (Final)* and *Public API Security*. Each case has one owner agent.
Agents write one result file per case (see `qa/README.md` → Results). IDs never change; add new cases at the end of a group.

Legend — Priority: **P1** blocks go-live · **P2** must pass before Hajj · **P3** nice to have.
Personas (Phase 1 mock sign-in: pick the name on the sign-in screen): GPM = *Dr. Hisham A.*, GM Arafat = *Fahad Al-Otaibi*,
Supervisor Arafat · Iraq = *Ali H.*, Camp Manager Arafat · Iraq · Camp 1 = *Ahmet K.*. Names live in `qa/config.json`.

## A. Public reporter (agent: `pilgrim-reporter`, phone 390×844)

| ID | P | Steps | Expected |
|---|---|---|---|
| PUB-01 | P1 | Open `/report`. | "Report a problem", place line *Tent 10 · Camp 1 · Iraq · Arafat*, 8 quick choices + Others. No sign-in asked. |
| PUB-02 | P1 | Tap **AC not working**. | Camera opens at once; problem name shown on top; Photo / Video 10s switch. |
| PUB-03 | P1 | Take a photo → review → add note → **Send report**. | Thank-you with reference `QMS-XXXX`; steps Report received ✓, Photo check ✓, Sent to the camp manager ✓ within 30 s. |
| PUB-04 | P1 | Record a video and let it run. | Recording stops by itself at 0:10; review shows Video chip and duration. |
| PUB-05 | P1 | Tap **Others**. | Camera opens first. After capture the review asks *Problem name*; Send stays disabled until a name or a suggestion is chosen. |
| PUB-06 | P2 | Deny camera permission, pick a choice. | *Camera is off* screen with Try again and Choose photo or video. |
| PUB-07 | P2 | Switch language to العربية, then Türkçe. | Whole page switches; Arabic is right-to-left. |
| PUB-08 | P2 | Send the same problem twice within 30 min from the same QR. | Second report gets the same reference (merged), not a new issue. |
| PUB-09 | P2 | Open a revoked / reissued QR link. | Message that the tag is no longer active (HTTP 410). No form. |
| PUB-10 | P3 | Pick a gallery photo instead of the camera. | Accepted; stored copy has no location data (checked by `security-prober`). |

## B. Camp Manager — Path A, fixed (agent: `camp-manager`, phone and desktop)

| ID | P | Steps | Expected |
|---|---|---|---|
| MGR-01 | P1 | Sign in as the Camp 1 manager. Dashboard. | Counters Open / In progress / Blocked / Pending approval / Overdue; only own camp's issues (scope). |
| MGR-02 | P1 | Open the issue created in PUB-03. | Before photo, place, severity from catalog (not from reporter), SLA countdown, contractor card with Call and WhatsApp. |
| MGR-03 | P1 | **Acknowledge**. | Status Acknowledged; history entry with name and time. |
| MGR-04 | P1 | **Log call** → *No answer*, then *Answered — coming*. | Two call-log rows; status becomes In progress on the second. |
| MGR-05 | P1 | **Add after photo** with the camera, note → Send for approval. | Status Pending approval; GPM gets an alert. |
| MGR-06 | P2 | Open an *Others* issue (Unclassified) → **Classify** (trade + severity). | Severity and SLA set; contractor attached from the camp's trade owner. |
| MGR-07 | P2 | Try to open an issue of another camp by URL. | Not found (scope enforced on the server). |

## C. Blocked hand-up chain — Path B (agents: `camp-manager` → `region-supervisor` → `gm-viewer`)

| ID | P | Steps | Expected |
|---|---|---|---|
| BLK-01 | P1 | Manager: **Block** without reason / explanation. | Refused with a message; nothing changes. |
| BLK-02 | P1 | Manager: Block with *Contractor does not answer* + explanation. | Status Blocked, "waiting on Ali H. · Supervisor"; supervisor alerted. |
| BLK-03 | P1 | Supervisor: dashboard. | Blocked list shows the item and who holds it. |
| BLK-04 | P1 | Supervisor: Block again (*Needs budget*). | Moves to the sector GM; both hand-overs kept in history. |
| BLK-05 | P2 | Supervisor (or GM): **Reassign** back to a camp manager with explanation. | Status Open for the new owner; hand-over recorded. |
| BLK-06 | P2 | GM: open Scan / try to report. | View-only notice: GM cannot create records. |
| BLK-07 | P2 | Leave a new issue unacknowledged past its window, then run `node qa/tests/tick.mjs`. | Moves up one level automatically, reason "Not acknowledged in time". |

## D. GPM (agent: `gpm-approver`, desktop 1440×900)

| ID | P | Steps | Expected |
|---|---|---|---|
| GPM-01 | P1 | Filter Pending approval → open MGR-05's issue. | Before and after side by side. |
| GPM-02 | P1 | **Approve**. | Closed; owner alerted. |
| GPM-03 | P1 | On another pending issue: **Reject** without note, then with note. | First refused; then back to In progress with the note in history. |
| GPM-04 | P2 | Catalog: add a quick choice for Tent (EN/AR/TR, trade, severity, SLA). | Appears on the public page for tents at once. |
| GPM-05 | P2 | Catalog: hide it. | Gone from the public page; row kept (hidden, not deleted). |
| GPM-06 | P2 | Frequent "Others" → **Add as quick choice**. | Form pre-filled with the name. |
| GPM-07 | P2 | QR tags: **Reissue** Tent 10. | New code works; old link gives "no longer active". |
| GPM-08 | P3 | Audit log. | Every decision above is listed with actor and time. |

## E. Security and abuse (agent: `security-prober`, API only — test environment only)

| ID | P | Steps | Expected |
|---|---|---|---|
| SEC-01 | P1 | Read response headers of `/report`, `/qms/`, `/qms/api/*`. | HSTS, CSP with `frame-ancestors 'none'`, nosniff, X-Frame-Options DENY, Referrer-Policy no-referrer. |
| SEC-02 | P1 | Call the public API with an `Origin` of another site. | 403. |
| SEC-03 | P1 | Ask for a session with a failed bot-check token. | 403, no session. |
| SEC-04 | P1 | Re-use a session after a report was created. | 401 (single use). |
| SEC-05 | P1 | Upload-intent for a PDF, an 9 MB photo, 4 files. | 400 / 413 / 400. |
| SEC-06 | P1 | Tamper the signed upload URL; send a wrong Content-Type. | 403 / 415. |
| SEC-07 | P1 | 12 session requests in a minute from one IP to one QR. | 429 with Retry-After. |
| SEC-08 | P1 | Upload a JPEG with GPS EXIF, then fetch it as staff. | Stored file has no EXIF/GPS. |
| SEC-09 | P2 | Report with a choice from another place type; with control characters in the note. | 400; control characters removed. |
| SEC-10 | P2 | Staff media URL without sign-in; another camp's manager token. | 401; 404. |
