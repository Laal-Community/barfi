#!/usr/bin/env bash
# Full pre-merge checks for Barfi (what the maintainer runs before squash-merging).
# Usage: scripts/release/check.sh [tag]   (logs go to /tmp/*-<tag>.log)
# Optional extras, skipped when unset:
#   ESLINT_CONFIG  an eslint flat config to run over src/ (e.g. react-hooks rules)
#   SMOKE_SCRIPT   a Playwright script run as: node "$SMOKE_SCRIPT" <url> <screenshot.png>
T=${1:-x}; cd "$(dirname "$0")/../.."
pkill -f "vite preview" 2>/dev/null
npx vitest run --maxWorkers=2 --testTimeout=60000 --exclude src/lib/streakRepair.test.ts > /tmp/t-$T.log 2>&1; A=$?
npx vitest run src/lib/streakRepair.test.ts --testTimeout=60000 > /tmp/ts-$T.log 2>&1; B=$?
npm run build > /tmp/b-$T.log 2>&1; C=$?
D=skip; if [ -n "${ESLINT_CONFIG:-}" ]; then npx eslint -c "$ESLINT_CONFIG" --no-inline-config src/ > /tmp/l-$T.log 2>&1; D=$?; fi
E=skip; if [ -n "${SMOKE_SCRIPT:-}" ]; then
  (npx vite preview --port 4173 > /tmp/prev.log 2>&1 &); sleep 4
  node "$SMOKE_SCRIPT" http://localhost:4173/ /tmp/home-$T.png > /tmp/s-$T.log 2>&1; E=$?
  pkill -f "vite preview" 2>/dev/null
fi
echo "vitest=$A streak=$B build=$C lint=$D smoke=$E"
grep -hE "Test Files|Tests  " /tmp/t-$T.log /tmp/ts-$T.log | sed 's/\x1b\[[0-9;]*m//g'
[ "$C" != 0 ] && tail -20 /tmp/b-$T.log
[ "$D" != 0 ] && [ "$D" != skip ] && cat /tmp/l-$T.log
[ "$E" != 0 ] && [ "$E" != skip ] && cat /tmp/s-$T.log
[ "$A" != 0 ] && grep -E "FAIL|✗|×" /tmp/t-$T.log | head -20
[ "$A$B$C" = 000 ]
