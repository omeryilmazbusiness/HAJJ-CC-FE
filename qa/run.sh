#!/usr/bin/env bash
# Starts one agent test run.
#   bash qa/run.sh                 all cases, browser on screen (watch it live)
#   bash qa/run.sh P1              only P1 cases
#   bash qa/run.sh PUB,MGR         only these groups (or IDs like PUB-03,MGR-05)
#   HEADLESS=1 bash qa/run.sh P1   no browser window (CI)
# Needs: Node 20+, Claude Code (`claude`), ANTHROPIC_API_KEY or a signed-in Claude Code, `npm install` in qa/.
set -euo pipefail
cd "$(dirname "$0")/.."
CASES="${1:-ALL}"
STAMP="$(date -u +%Y%m%d-%H%M%S)"
export RUN_DIR="qa/runs/$STAMP"
mkdir -p "$RUN_DIR/results" "$RUN_DIR/shots" "$RUN_DIR/video" "$RUN_DIR/phone" "$RUN_DIR/desktop"
ln -sfn "$STAMP" qa/runs/latest
[ -f qa/config.json ] || cp qa/config.example.json qa/config.json
echo '{}' > "$RUN_DIR/shared.json"

MCP=".mcp.json"; [ "${HEADLESS:-0}" = "1" ] && MCP="qa/mcp/ci.mcp.json"
BUDGET="$(node -e "console.log(require('./qa/config.json').limits?.maxBudgetUsd ?? 40)")"

echo "Run $STAMP · cases $CASES · results in $RUN_DIR"
claude -p "Use the qa-lead agent. CASES=$CASES RUN_DIR=$RUN_DIR. Follow its steps and stop when the report is written." \
  --mcp-config "$MCP" --strict-mcp-config \
  --allowedTools "Agent,Read,Write,Glob,Bash,mcp__pw-phone,mcp__pw-desktop" \
  --permission-mode acceptEdits \
  --max-budget-usd "$BUDGET" \
  --output-format stream-json --verbose \
  | tee "$RUN_DIR/agent-log.jsonl" \
  | node qa/report/live.mjs

node qa/report/build.mjs "$RUN_DIR"
echo "Open: $RUN_DIR/report.html   ·   findings: $RUN_DIR/findings.md"
