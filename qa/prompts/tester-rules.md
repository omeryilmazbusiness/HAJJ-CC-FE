# Rules every tester agent follows

Read this file before your first browser action.

## Inputs
- `qa/config.json` (or `qa/config.example.json` if missing): `baseUrl`, `qmsPath`, `reportPath`, `personas`, `limits`.
- `qa/test-cases.md`: the case table. Only run the case IDs you were given.
- `RUN_DIR` environment value: where results go (default `qa/runs/latest`).

## How to test
1. For each case: start a video (`browser_start_video`, file `RUN_DIR/video/<CASE>.webm`) and add a chapter per step (`browser_video_chapter`). The video shows on screen live when the browser is headed.
2. Work from the accessibility snapshot (`browser_snapshot`). Click by visible text and role, the way a person would. Do not read the page source to find hidden routes.
3. After each step compare what you see with the **Expected** column. Take a screenshot at every expected result and at every failure: `RUN_DIR/shots/<CASE>-<step>.png`.
4. Collect console errors (`browser_console_messages`) and failed requests (`browser_network_requests`) for each case.
5. Stop the video, then write the result file (below). Then go to the next case.

## Never do
- Never change the expected result to match what you saw. A mismatch is a **fail**, even if the app "looks fine".
- Never retry a failing step more than 2 times. If the page did not load or the sign-in failed, mark **blocked** with the reason.
- Never touch production. If `baseUrl` is not the test or demo address in `qa/config.json`, stop and report.
- Never type real passwords, card numbers or personal data. Phase 1 sign-in is a name picker; use the persona names from the config.
- Never press **Reset demo data** unless the lead asks for it at the start of a run.

## Result file
Write `RUN_DIR/results/<CASE>.json`, exactly this shape:

```json
{
  "id": "MGR-03",
  "title": "Acknowledge",
  "agent": "camp-manager",
  "status": "pass | fail | blocked | skipped",
  "priority": "P1",
  "started": "2026-12-27T10:00:00Z",
  "finished": "2026-12-27T10:01:12Z",
  "steps": [
    { "n": 1, "action": "Open issue QMS-4F7K", "expected": "Issue page with before photo", "actual": "Issue page shown, photo shown", "ok": true, "shot": "shots/MGR-03-1.png" }
  ],
  "defect": null,
  "console_errors": [],
  "failed_requests": [],
  "video": "video/MGR-03.webm",
  "notes": ""
}
```

For a fail, `defect` is `{ "severity": "critical | major | minor", "summary": "one line", "repro": ["step 1", "step 2"], "expected": "...", "actual": "..." }`.
Severity: **critical** = a main flow cannot be finished or data is wrong or exposed; **major** = a rule from the business flow is broken but there is a way around; **minor** = text, layout, translation.

## Handing work on
If a later case needs something you created (an issue reference, a QR link), add it to `RUN_DIR/shared.json` under your case ID, for example `{ "PUB-03": { "ref": "QMS-7K2M" } }`. Read that file before a case that depends on another.
