#!/usr/bin/env bash
# Run the factory over tasks.md, one task per fresh Claude Code session.
# Stops at the first task that is not DONE, or after MAX tasks.
#   usage: ./run-tasks.sh [MAX]      (default MAX=3)
# Uses Claude Code itself (`claude -p`) on your own machine and subscription.
set -euo pipefail

MAX="${1:-3}"
mkdir -p .factory

# Tools Claude may use without asking. Recursa is Bun-only (never npm/npx).
ALLOWED='Read,Edit,Write,Grep,Glob,Task,Bash(git:*),Bash(bun:*),Bash(bunx:*)'

for i in $(seq 1 "$MAX"); do
  if ! grep -qE '^[[:space:]]*[-*] \[ \]' tasks.md; then
    echo "No open tasks left in tasks.md."
    exit 0
  fi

  rm -f .factory/last-status
  echo "== Run $i: next task =="
  claude -p "/factory next" \
    --max-turns 60 \
    --permission-mode acceptEdits \
    --allowedTools "$ALLOWED" \
    --output-format json > ".factory/run-$i.json" || true

  status="$(cat .factory/last-status 2>/dev/null || echo UNKNOWN)"
  echo "Result: $status"
  if [ "$status" != "DONE" ]; then
    echo "Stopping. Check .factory/ (questions.md / log.md) and run-$i.json."
    exit 1
  fi
done

echo "Finished $MAX task(s). Review with: git log --oneline main..factory/work"
