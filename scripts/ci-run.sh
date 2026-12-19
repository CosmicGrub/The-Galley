#!/usr/bin/env bash
# CI helper: run a command, and if it fails, publish the last lines of its
# output as a GitHub check annotation (readable from the PR's Checks tab and the
# check-runs API, even where raw job logs aren't accessible).
#   scripts/ci-run.sh "<title>" <command...>
set -uo pipefail
title="$1"; shift
log="$(mktemp)"
"$@" 2>&1 | tee "$log"
status=${PIPESTATUS[0]}
if [ "$status" -ne 0 ]; then
  # Prefer real error lines; fall back to the tail.
  { grep -nE "(error|Error|ERROR|FAILURE|What went wrong|Exception|Could not|failed)" "$log" | tail -n 40; echo "---- last lines ----"; tail -n 40 "$log"; } > "$log.sum"
  msg=$(sed -e 's/%/%25/g' -e 's/\r/%0D/g' "$log.sum" | awk 'BEGIN{ORS="%0A"} {print}' | cut -c1-60000)
  echo "::error title=${title} failed (exit ${status})::${msg}"
fi
exit "$status"
