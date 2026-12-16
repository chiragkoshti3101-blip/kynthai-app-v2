#!/usr/bin/env bash
# Exercise the actual workflow in a subprocess. curl and sleep are shell
# fixtures. No runner secrets, repository checkout token or live calls.
set -euo pipefail
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
fixture="$scratch/worker"
cat > "$fixture" <<'STUB'
set -e
sleep() { SECONDS=$((SECONDS + $1)); }
curl() {
  local target="" path="" mode="" status=200 body="" fail=0
  while (( $# )); do
    case "$1" in
      -o) target="$2"; shift ;;
      https://*) path="$1" ;;
    esac
    shift
  done
  case "$path" in
    */dispatches)
      echo dispatch >> "$TRACE"
      if [[ "$CASE" == dispatch ]]; then printf 403; else printf 204; fi
      return 0 ;;
    */api/health)
      [[ "$CASE" != health ]] || return 28
      body='{"status":"ok","checks":{"database":"ok"}}' ;;
    */api/reminders/schedule)
      body='{"medicationsScanned":1,"remindersCreated":1}' ;;
    */api/reminders/escalate)
      echo escalate >> "$TRACE"
      case "$CASE" in
        server) status=503 ;;
        partial) fail=1 ;;
        timeout) return 28 ;;
      esac
      body="{\"checked\":true,\"failed\":$fail,\"example\":\"SYNTHETIC_BODY_MARKER\"}"
      if [[ "$CASE" == malformed ]]; then body='SYNTHETIC_BODY_MARKER'; fi ;;
    */api/reminders/send?mode=*)
      mode="${path##*=}"
      echo "$mode" >> "$TRACE"
      case "$CASE" in
        server) status=503 ;;
        partial) fail=1 ;;
        timeout) return 28 ;;
      esac
      body="{\"checked\":true,\"mode\":\"$mode\",\"failed\":$fail,\"example\":\"SYNTHETIC_BODY_MARKER\"}"
      if [[ "$CASE" == malformed ]]; then body='SYNTHETIC_BODY_MARKER'; fi ;;
    *) return 1 ;;
  esac
  printf '%s' "$body" > "$target"
  if [[ "$path" != */api/health ]]; then printf '%s' "$status"; fi
}
STUB
awk '/^        run: \|$/ {run=1; next} run {sub(/^          /,""); print}' .github/workflows/reminder-push-cron.yml >> "$fixture"
bash -n "$fixture"
run_case() {
  local event="$1" scenario="$2" expected="$3" duration="$4" expected_ticks="$5" actual=0
  : > "$scratch/trace"
  env -i PATH="$PATH" EVENT_NAME="$event" CASE="$scenario" TRACE="$scratch/trace" \
    APP_URL=https://example.invalid CRON_SECRET=FIXTURE_TOKEN DISPATCH_TOKEN=FIXTURE_TOKEN \
    GH_REPO=fixture/test RUN_ID=123 LOOP_MINUTES="$duration" \
    bash "$fixture" > "$scratch/log" 2>&1 || actual=$?
  if [[ "$actual" != "$expected" ]] || grep -Eq 'SYNTHETIC_BODY_MARKER|FIXTURE_TOKEN' "$scratch/log"; then
    echo "Worker fixture failed ($event $scenario)" >&2
    exit 1
  fi
  [[ $(grep -c '^tick$' "$scratch/trace" || true) == "$expected_ticks" ]]
  if [[ "$scenario" != invalid ]]; then grep -qx dispatch "$scratch/trace"; fi
  if [[ "$event" == schedule ]]; then grep -qx catchup "$scratch/trace"; fi
}
run_case schedule ok 0 1 1
run_case schedule dispatch 1 1 1
run_case schedule server 1 1 1
run_case workflow_dispatch ok 0 2 2
run_case workflow_dispatch partial 1 6 6
run_case workflow_dispatch health 1 2 2
run_case workflow_dispatch server 1 6 5
run_case workflow_dispatch malformed 1 6 5
run_case workflow_dispatch timeout 1 6 5
run_case workflow_dispatch invalid 1 331 0
echo 'PASS 10 synthetic reminder worker cases'
