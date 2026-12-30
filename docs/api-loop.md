# Connecting the GPM screens to the API

One API at a time goes round this loop. The next one starts when the last step of the one before is done.

| Step | What happens | Done when |
|---|---|---|
| 1. Connect | The form is compared with the contract of the backend (`api/openapi.yaml`) field by field; what the backend lacks is added there first. Then the screen calls the API through `src/api`, whose types are made from the contract. | It compiles, and no field of the form is lost on the way. |
| 2. Test | A real browser fills in the real form, against the real backend on an empty database. Also what goes wrong: taken, not allowed, wrong values, no connection, pressed twice. | `npm run api:check <word>` passes. |
| 3. Verify | Proof that does not rest on the screen: the row in the database, a read in a new session, another company that must not see it, the audit log. | `verifyCreated` in `api-check/verify.mjs` passes. |
| 4. Lock | The check stays, and GitHub runs all of them on every pull request. Then merge, one try on the live system, and the row in the table below is marked. | The pull request is green and merged, and the live try worked. |

The operations come in this order: create, update, delete, read. While reading comes last, the lists of the screens are
samples: **a new record is kept by the backend but leaves the list after a reload.** Step 3 is what proves that it is there.
Undo is not offered for a record that the backend keeps; that comes with delete.

## Running the checks

```sh
npm run api:check           # everything
npm run api:check region    # only the files with this word in their path
npm run api:types           # after a change of the contract
```

Needs Go, PostgreSQL 16 or newer, Playwright and `hajj-cc-be` beside this repository (or its path in `HAJJ_BE`). It starts its
own database in a temporary folder and removes it afterwards. It never touches the live system.

## Loading the real places

`npm run places:load` compares the regions and camps of the catalogue with a backend and lists what is missing; with `-- --write`
it adds them, and says what a camp is planned for (pilgrims, places, class, ground, transport) where nobody has said it yet. It also
enters the surveyed ground: the boundary and the gate of every camp, and the latitude and longitude of its tents. The maps look the
same before and after. It never
changes or removes anything else and can be repeated. `HAJJ_API`, `HAJJ_USER` and `HAJJ_PASSWORD` say where and as whom.

## Loading the first ready issues

`npm run ready:load` does the same for the ready issues, with `-- --write` to add them. A thing that has a list already is left alone.

## Loading the samples of the screens

`npm run samples:load` does the same for what the screens show as sample data, read from their own modules: contractors with
agreements and papers, tents, the list of things in each tent that has none yet, and people. Announcements (as drafts) come only with
`-- --work`. Tasks and issues have no samples any more: the screens show what the backend holds. It needs the places first. `HAJJ_LIST` names the file that receives the id of every record made, one per line. `-- --no-files` leaves out the papers,
which need the storage. Nobody can sign in as the people: their first password is thrown away unread.

Where the backend asks for what the screens do not know, this was filled in: grade A, B or C of a pilgrim tent from the class of its
camp and always standard service; capacity 1 for kitchens and service tents; open day and night; Amirs on the first pilgrim tent of
their camp.
Not loaded: scores and videos, which have no place in the backend, and the 24 tents without a camp.

## Adding one

1. `src/api/`: the call. `src/api/problems.ts`: the refusals, in English and Arabic.
2. `src/shell/control/remote.ts`: the kind of record, for the forms of the control panel.
3. `api-check/create/<name>.test.mjs`: the check; `region.test.mjs` is the pattern.

## Create

In the order of dependency: nothing can be stored before the place it belongs to.

| # | Record | Form | API | What is missing | State |
|---|---|---|---|---|---|
| 0 | Season, two sectors | none | ready | Nothing | live: sectors and the season Hajj 2027 |
| 1 | Region | control panel | `POST /regions` (with `center`) | A map opens for it: name, country and the coordinates of the centre. Arabic name is not kept | done |
| 2 | Camp | control panel | `POST /camps` (with `place`) | A map opens for it: number, then the corners of the boundary as coordinates (pasted, from a file or clicked) and the gate, then the tents in rows. Over another camp, crossing itself or far away is refused at once and by the backend. The season is the active or next planned one, 12/204 is stored as number 12204 and name 12/204 | steps 1 to 3 done, merged; the try of the form on the live system is open |
| 3 | Tent, one or many | control panel | `POST /tents`, `POST /camps/{id}/tents/import` | Service class and grade are not asked: taken from the pilgrim tents of the camp, else standard and C. Without a number, a shared tent gets capacity 1. Shared tents are open day and night. After the form the map opens, so that the new tents get their place | steps 1 to 3 done; the try on the live system is open |
| 4 | Contractor | control panel | `POST /contractors` with `profile` | Nothing: name and profile go in one call, all or none | steps 1 to 3 done; the try on the live system is open |
| 5 | User | control panel | `POST /users` | An Amir leads a tent, so the form now asks for it. The profile in Personnel Spotlight adds people the same way, and so does the quick start | steps 1 to 3 done; the try on the live system is open |
| 6 | Task | control panel | `POST /tasks` | The first task with a time limit makes its SLA profile ("24 h"); Arabic text is not kept | steps 1 to 3 done; the try on the live system is open |
| 7 | QR codes | QR screen | `POST /tents/{id}/qr/ensure`, `/tents/{id}/assets/import`, `/qr/labels` | No "printed" state. What exists already is skipped | steps 1 to 3 done; the try on the live system is open |
| 8 | Ready issues | QMS board | `POST /qms/ready-issues` (new) | The id is chosen by the form | steps 1 to 3 done; the try on the live system is open |
| 9 | Agreement of a contractor | contractors, Agreements | `POST /contractors/{id}/contracts` | The season is not asked. The value is in SAR, without decimals | steps 1 to 3 done; the try on the live system is open |
| 10 | Paper of a contractor | contractors, Documents | `POST /media/uploads`, then `/contractors/{id}/documents` | PDF, JPG or PNG up to 25 MB. A paper cannot be changed, only replaced | steps 1 to 3 done; the try on the live system is open |
| 11 | Announcement | control panel | `POST /announcements`, `/announcements/{id}/publish` | It reaches the accounts of the place, and Dashboard 1 shows it. The mobile app does not show announcements yet, so nobody can mark one as read | steps 1 to 3 done; the try on the live system is open |

Announcements and SLA profiles have an API but no form. The support message is already connected.

## Update

What is on a printed QR sticker cannot be changed: the country of a region, the digits of a camp, the number of a tent, and the
place each of them belongs to. A wrong one is deleted and added again.

| # | Record | Form | API | What can change | State |
|---|---|---|---|---|---|
| 1 | Region, camp | control panel | `PUT /regions/{id}`, `/camps/{id}`, `/camps/{id}/plan` (new), `/regions/{id}/center` and `/camps/{id}/place` (new) | "Place on the map": the centre of a region, the boundary, gate and tents of a camp. No tent may stay outside. The name of a region; how a camp number is written (2/156 for 21/56); what the camp is planned for | steps 1 to 3 done; the try on the live system is open |
| 2 | Tent | control panel | `PUT /tents/{id}` | Use, size, pilgrims, status. What the form does not show stays as it is | steps 1 to 3 done; the try on the live system is open |
| 3 | Contractor | control panel | `PUT /contractors/{id}`, `/contractors/{id}/profile` | Everything on the form. The name goes first, because it can be refused | steps 1 to 3 done; the try on the live system is open |
| 4 | User | control panel | `PUT /users/{id}`, `/users/{id}/assignments`, `/enable`, `/disable` | Everything on the form. The new place is given before the old one is taken away. Somebody who works in several places is refused | steps 1 to 3 done; the try on the live system is open |
| 5 | Task | control panel | `PUT /tasks/{id}` (new) | Everything but the place. The time limit runs from the creation of the task, also after a change. | steps 1 to 3 done; the try on the live system is open |
| 6 | Ready issues | QMS board | `PUT /qms/ready-issues/{id}` (new) | Everything on the form | steps 1 to 3 done; the try on the live system is open |
| 7 | What stands in a tent | tent, Contents | `PUT /tents/{id}/items` (new) | The whole list at once: things and how many of each. Where fewer remain than have a QR code, the last codes are deleted after a warning, with `POST /tents/{id}/assets/remove` (new) | steps 1 to 3 done; the try on the live system is open |
| 8 | Who holds each part of a tent | tent, Contractors | `PUT /tents/{id}` | Contractor and state of the handover for each part | steps 1 to 3 done; the try on the live system is open |
| 9 | Agreement of a contractor | contractors, Agreements | `PATCH /contractors/{id}/contracts/{contractId}` | Everything on the form | steps 1 to 3 done; the try on the live system is open |
| 10 | Announcement | control panel | `PATCH /announcements/{id}` | Text, priority and last day of a draft. The place stays; a published one cannot be changed | steps 1 to 3 done; the try on the live system is open |
| 11 | New password for a person | control panel, form of a person | `POST /users/{id}/password-reset` | Shown once. The old one stops working, every device is signed out, and it has to be changed at the next sign-in. People do it themselves with "Forgot password?" (row 15) | steps 1 to 3 done; the try on the live system is open |
| 12 | Start and close a season | settings, Company and season | `POST /seasons/{id}/activate`, `/close` | Neither can be taken back, so closing asks for the year. The next season is prepared by hand and begins without camps | steps 1 to 3 done; the live season is not touched, that is for the GPM |
| 13 | Profile photo | settings, Profile; control panel, form of a new or existing person; shown in the header, the list of users and the task boards | `PUT` and `DELETE /me/photo` and `/users/{id}/photo` (new) | The browser sends a small square, the backend writes it anew without place and camera, deletes the one before it and hands out addresses that work for a quarter of an hour. The photo that a browser had kept until now is dropped, not carried over | steps 1 to 3 done; the try on the live system is open |
| 14 | Logo of a contractor | control panel, form of a new or existing contractor; shown on every screen that names the firm | `PUT` and `DELETE /contractors/{id}/logo` (new) | JPG, PNG, WebP or SVG. The backend cuts the empty border off and puts the mark on a square ground on which it can be read. Without a logo the sample companies keep their drawn mark and others their first letters | steps 1 to 3 done; the try on the live system is open |
| 15 | Forgotten password | sign-in page; the page behind the link, for everybody with an account | `POST /auth/password/forgot`, `/auth/password/reset` | A link by mail from the Gmail account of the backend, once, for 30 minutes; a second mail says that the password has changed. What the page says never depends on whether the account exists. Somebody without an email address asks the manager. Needs `PASSWORD_RESET_DELIVERY=email` there. `sign-in-forgotten.test.mjs` uses a stand-in for Google | steps 1 to 3 done; the try on the live system is open |
| 16 | Sign-in with the company account | settings, Company sign-in; the button on the sign-in page | `GET` and `PUT /company/sso`, `GET /auth/options`, `POST /auth/sso/start`, `/auth/sso/finish` (all new) | Microsoft, Google or another OpenID Connect provider. The backend asks the provider before it stores anything, and never gives the secret back. The button only shows while a provider is connected. Accounts are not made by it: people are found by their email address, administrators keep their password. Needs `SECRETS_KEY` there; its `docs/sign-in.md` has the details. `sign-in-company.test.mjs` uses a stand-in for the provider | steps 1 to 3 done; no real provider has been tried |

## Delete

A removal is asked once more and cannot be undone. What still holds something is refused: a region with camps, a camp with tents, and
any of them with people, tasks or issues. What is gone already counts as removed.

| # | Record | Form | API | What happens | State |
|---|---|---|---|---|---|
| 1 | Region, camp, tent | control panel | `DELETE /regions/{id}`, `/camps/{id}`, `/tents/{id}` | The things in a tent and their QR codes go with it. The code of the place itself is revoked, so that a printed sticker says so | steps 1 to 3 done; the try on the live system is open |
| 2 | Contractor | control panel | `DELETE /contractors/{id}` | Profile, agreements and papers go with it. Refused while it works in a tent | steps 1 to 3 done; the try on the live system is open |
| 3 | User | control panel | `POST /users/{id}/disable`, `DELETE /users/{id}/assignments/{id}` | The account is closed and has no place any more. The name stays on tasks and reports, so the phone number and email address stay taken | steps 1 to 3 done; the try on the live system is open |
| 4 | Task | control panel | `POST /tasks/{id}/cancel` | It stays as cancelled | steps 1 to 3 done; the try on the live system is open |
| 5 | Ready issues | QMS board | `DELETE /qms/ready-issues/{id}` (new) | Removed for good | steps 1 to 3 done; the try on the live system is open |
| 6 | Agreement and paper of a contractor | contractors | `DELETE /contractors/{id}/contracts/{contractId}`, `/documents/{docId}` | Removed for good, after a second press | steps 1 to 3 done; the try on the live system is open |
| 7 | Announcement | control panel | `POST /announcements/{id}/archive` | Nobody sees it any more; the backend keeps it | steps 1 to 3 done; the try on the live system is open |
| 8 | One QR code | QR screen | `POST /qr/labels/{id}/revoke` | The printed sticker stops working. The place or thing stays and can get a new code, for a thing with `POST /qr/labels` and `purpose: asset` (new) | steps 1 to 3 done; the try on the live system is open |

A single QR code can be revoked (`POST /qr/labels/{id}/revoke`), but no screen has a button for it.

## Read

The screens stop showing samples, one after the other. A screen that has not been read yet still shows them.

| # | Screen | API | What is different | State |
|---|---|---|---|---|
| 1 | Control panel | `GET /tents/brief` (new: all tents in one answer) and the lists of sectors, regions, camps, users, contractors, tasks and time limits | Read each time the panel opens. Not in the lists: finished and cancelled tasks, deleted people, the accounts of the head office and places outside Arafat and Mina. Arabic names are only known for what the samples had | steps 1 to 3 done; the try on the live system is open |
| 2 | QR screen | `GET /qr/codes` (new: all codes in one answer), `GET /qr/labels?code=` (new) | The places and the codes that exist, with their day and the real link in the picture. How many things a tent needs comes from its list (row 10). Labels print on A4, 24 on a sheet of 3 by 8 labels of 64 by 34 mm; more than 50 sheets come in parts. The backend does not know what was printed | steps 1 to 3 done; the try on a real printer is open |
| 3 | Page behind a QR | `GET /q/{token}`, `GET /q/{token}/ready-issues` (new), `POST /q/{token}/session`, `/upload-intent`, `/issues`, `DELETE /q/{token}/issues/{id}` (new) | One tap sends a ready issue; anything else goes with photos and a short video, which the worker checks first. Undo works for 8 seconds on the page and 2 minutes in the backend, until somebody starts on it. Codes of camps and regions take photos only, those of sectors take nothing Before each session the page solves a small sum that the backend sets (`GET /q/{token}/challenge`, new; `src/scan/proof.ts`), so that sending by the thousand is expensive; no outside service, nothing to configure. | tried on the live system on 2026-12-29 with a photo and a video, taken back after |
| 4 | Ready issues | `GET /qms/ready-issues` | Read each time the tab opens. No samples any more: `npm run ready:load` enters a first list for each thing that has none | steps 1 to 3 done; the try on the live system is open |
| 5 | QMS board, and the issues on the maps and Dashboard 2 | `GET /qms/issues` (now with number, place, log, links to the pictures and `changed_since`), `POST /qms/issues/{id}/submit`, `/approve`, `/return`, `/block` (new; `/resolve` and `/close` are gone) | Asks every 30 seconds for what changed. An issue goes from the camp manager to the supervisor, the sector general manager and the GPM; a level that nobody holds is left out. The mobile app does not send work in yet, so nothing reaches "In review" by itself. | steps 1 to 3 done; the try on the live system is open |
| 6 | Task Management: both boards, the details, profiles and Import Q&Q | `GET /tasks` (now with number, blocked places and `changed_since`), `GET /tasks/{id}/log`, `POST /tasks/{id}/comments`, `POST /tasks/{id}/units/{unitId}/start` and `/block` (all new) | Asks every 30 seconds for what changed. People stand under whoever is responsible for their place. New Task opens the form of the control panel. The rows of an Excel or CSV file become Quality & Quantity tasks; the names of the columns are our guess until we see a real file. No screen starts, blocks, sends in or checks a place yet: the mobile app is not connected, so tasks stay Opened. A camp task made here has one place, not one per tent. A picture, an employee number and a link from a task to an issue have no home in the backend and are gone | steps 1 to 3 done; the try on the live system is open |
| 7 | Contractors, and who is responsible in a tent, a camp on Dashboard 2, a QMS issue and a QR code | `GET /contractors/overview`, `/contractors/{id}/scope`, `/camps/{id}/contractors` (all new), `/contractors/{id}/contracts` and `/documents` (now with a link to the file) | The backend knows who holds each part of a tent (cooling, water, ...) and how far its handover is; that is the state of a thing in the tent. An issue belongs to whoever holds the part of the reported thing, which the KPI of a contractor follows now too; a report that names no thing has no contractor. Supplies, payments, the reporting chain and the reminders have no home in the backend and are gone. The list exports to a real CSV file. No screen changes a contract, a paper, the parts of a tent or a handover yet | steps 1 to 3 done; the try on the live system is open |
| 8 | Dashboard 1, and the days to the Hajj in the header | `GET /tasks/progress` (new), `/announcements`, and the lists of issues, contractors and places | The three programmes are counted in places of work, now and on each of the last 14 days; the projection goes on at the pace of these days up to the day at Arafat. "SLA compliance" is what was finished in time out of what is finished or late, issues and tasks together. What has no data yet shows 0; a dash only says that it could not be loaded. Sample reminders became "Waiting for you": issues in review and issues blocked up to the GPM. Found on the way: publishing an announcement and a request of a pilgrim always failed in the backend (wrong column of `outbox_events`); fixed. | steps 1 to 3 done; the try on the live system is open |
| 9 | Quick start, and in the settings company, season and response times | `GET` and `PUT /company` (new), `PUT /seasons/{id}`, `POST /seasons`, `/users`, and the lists of places and contractors | One record for the whole company; the time limits count in both dashboards. The settings save by themselves as soon as everything is valid. The quick start creates people at once and shows the first password; an Amir needs a tent and is added in the control panel. The year of a season that exists cannot change. The key of the AI is still neither checked, stored nor sent; the choices for notifications stay in the browser, because nothing in the backend uses them yet | steps 1 to 3 done; the try on the live system is open |
| 10 | Camps and tents: all maps, the tent, both dashboards | `GET /tents/site` (new: all tents with place and things in one answer) | Which tents there are, how many pilgrims they hold and what stands in them. A tent stands where the backend says, else where the survey put it; without either it is listed as not on the map. Read when a map opens, and again after a change in the control panel. Pilgrims, official places, class, ground, transport and handover paper of a camp come from `GET /camps` (`plan`), for each sector on its own; a dash stands for what nobody has said. Still from the document of the camps: the terrain and parcels, the camp number of five digits, and what stands in the whole camp (gates, fridges, heaters) | steps 1 to 3 done; the try on the live system is open |
| 11 | Satisfaction of the pilgrims: page behind a QR sticker, Dashboard 1 | `GET` and `PUT /q/{token}/rating`, `GET /satisfaction` (all new) | On the sticker of a tent or camp a pilgrim taps one of five faces; who gives 1 to 3 can tap what should be better. The figure is the share of 4 and 5 (CSAT), 0 without ratings; a press on it opens faces, reasons, days and camps. Asked on the days of the season only, both included. Nothing about the person is kept, so once a day per phone is a matter of the phone; the bot check and limits of the sessions hold programs off | steps 1 to 3 done; the try on the live system is open |
| 12 | Temperature in the header | `GET /weather` (new) | The backend asks MET Norway (free, also for commercial use, CC BY 4.0) for the middle of Arafat and of Mina and their height, and keeps the answer as long as the service says, so the number of users does not matter. It is the value of a weather model for the present minute, not of a thermometer. After 6 hours without an answer the backend gives none and the header shows a dash. Needs `WEATHER_CONTACT`: the service wants to know whom to turn to | steps 1 to 3 done; the try on the live system is open |

Every record now goes by its id, so the forms no longer look for samples in the backend. Kitchens and dining tents are one kind in the
backend; what stands in them (`seating_or_sleeping_type`) or the model of the catalogue tells them apart.
