# HAJJ 360 — agent test team

A team of AI tester agents runs the functional test cases on the real app in a real browser, then writes a report.
Each agent acts as one role from the business flow. The full research report is linked from the team chat.

```
qa-lead ── pilgrim-reporter   (phone)   group A  PUB
        ├─ camp-manager       (phone + desktop)  group B  MGR, BLK-01/02
        ├─ region-supervisor  (desktop) BLK-03..05
        ├─ gm-viewer          (desktop) BLK-06/07
        ├─ gpm-approver       (desktop + phone)  group D  GPM
        ├─ security-prober    (HTTP only) group E  SEC
        └─ report-writer      → report.html · junit.xml · summary.md · findings.md
playwright-test-planner / -generator / -healer: turn stable cases into fixed Playwright tests (tests/generated)
```

## What is where

| Path | What it is |
|---|---|
| `.claude/agents/*.md` | The agents: role, rules, allowed tools, model. |
| `.mcp.json` | Browser servers the agents use: `pw-phone` (iPhone 15), `pw-desktop` (1440×900), `playwright-test`. Browser shows on screen. |
| `qa/mcp/ci.mcp.json` | Same, with no window (for CI and servers). |
| `qa/mcp/fake-camera.js` | Test camera, so photo and video capture work with no real camera. |
| `qa/test-cases.md` | The 42 test cases (from Business Flow Final and Public API Security). Edit here. |
| `qa/prompts/tester-rules.md` | Rules every tester follows, and the result file format. |
| `qa/config.example.json` | Address of the app, persona names, budget. Copy to `qa/config.json`. |
| `qa/run.sh` | Starts a run. |
| `qa/report/build.mjs` | Builds the report from the result files. `live.mjs` prints progress during a run. |
| `qa/tests/` | Fixed Playwright tests: `seed`, `smoke`, and `generated/` from the generator agent. `tick.mjs` runs the QMS timer once. |
| `qa/runs/<time>/` | One folder per run: results, screenshots, videos, report. `qa/runs/latest` points to the newest. |

## First setup (once per machine)

1. Node 20 or newer, and Claude Code: `npm install -g @anthropic-ai/claude-code`, then `claude` once to sign in (or set `ANTHROPIC_API_KEY`).
2. `cd qa && npm install && npm run setup` (installs Playwright and Chromium).
3. `cp qa/config.example.json qa/config.json` and set `baseUrl` to the app you want to test. Use the demo or a staging address, never production.

## Run

From the repo root:

```
bash qa/run.sh            # all cases, browser on screen
bash qa/run.sh P1         # only go-live blockers
bash qa/run.sh PUB,GPM    # only these groups, or IDs: PUB-03,MGR-05
HEADLESS=1 bash qa/run.sh P1   # no window (server or CI)
```

Or open Claude Code in the repo and say: *Use the qa-lead agent, CASES=P1*.

The run stops when it reaches `limits.maxBudgetUsd` in the config.

## Watch it live

- **Browser window**: with the normal `.mcp.json` the phone and desktop browsers open on your screen and you see every click.
- **Terminal**: `run.sh` prints one line per step: which agent, which page, which result.
- **Full log**: `qa/runs/latest/agent-log.jsonl` has every agent message and tool call.
- **Videos**: one per case in `qa/runs/latest/video/` and `phone/`, `desktop/`.
- **Fixed tests**: `cd qa && npm run ui` opens Playwright UI mode with a live trace of each step.

## Results

- `qa/runs/latest/report.html`: open in a browser. Go / no-go, every case with steps, screenshots and video.
- `qa/runs/latest/findings.md`: defects table, case problems, what was not tested.
- `qa/runs/latest/junit.xml`: for CI dashboards.
- `qa/runs/latest/results/<CASE>.json`: one file per case (format in `qa/prompts/tester-rules.md`).

**Go** means every P1 case passed. Any P1 fail, blocked or not run means **no-go**.

## Point it at your new API or UI

1. Set `baseUrl`, `qmsPath`, `reportPath`, `apiPath` in `qa/config.json`.
2. If sign-in is no longer the name picker, write the new steps in `qa/prompts/tester-rules.md` under a new heading "Sign-in", and keep test passwords in a `qa/.env` file listed in `.mcp.json` with `--secrets qa/.env` (the browser server hides them from the agents).
3. Add or change cases in `qa/test-cases.md`. Keep the table format: `| ID | P | Steps | Expected |`.
4. For a new role, copy `camp-manager.md`, change the persona and the cases, and add it to the order in `qa-lead.md`.

## Make stable cases cheap

Agent runs cost money each time. When a case passes three runs in a row:
1. In Claude Code: *Use playwright-test-planner to write a plan for MGR-03 from qa/test-cases.md into qa/specs/manager.md* — then *Use playwright-test-generator for qa/specs/manager.md*.
2. The test lands in `qa/tests/generated/` and runs in seconds with `cd qa && npm test`.
3. If it breaks after a UI change: *Use playwright-test-healer on the failing test*. Review its change. It must not change what the test checks.

## Notes for the demo

- `POST /qms/api/tick` (GPM only) runs the 5-minute timer at once. `node qa/tests/tick.mjs` calls it.
- The demo uses the Cloudflare test bot-check key, so SEC-03 reports **blocked** until the real key is set.
- Agents add records (reports, catalog items named `QA test item …`). GPM can press *Reset demo data* after a run.
