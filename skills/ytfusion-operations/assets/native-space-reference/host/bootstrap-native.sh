#!/bin/bash
# bootstrap-native.sh — FIXED cold-bootstrap for the native YtFusion engine.
# Run only from an agent execution context (dispatched Space agent task or
# an agent turn), so the supervisor inherits egress-capable lineage.
# All state coordination goes through bootstrap-claim.py (one OS flock,
# claim_id-scoped writes). Cold starts are gated by a fail-closed
# inspection of the native work stores: unreadable/unknown/active work
# blocks the start; the engine is never started over unclear work.
# Never: Drive join/rejoin, identity init, OAuth, job DB writes, second
# engine.
set -u
STATE="${BOOTSTRAP_STATE_DIR:-<STATE_DIR>}"
HELPER="$STATE/bootstrap-claim.py"
paused() { [ -e "$STATE/native-health.stopped" ] || [ -L "$STATE/native-health.stopped" ]; }
if paused; then echo '{"state":"blocked","reason":"owner_stopped"}'; exit 1; fi
SOURCE="${1:-manual}"
CLAIM_ARG="${2:-}"
case "$SOURCE" in yt-upload|channel-analytics|manual) ;; *) SOURCE="manual" ;; esac

if [ -n "$CLAIM_ARG" ]; then
  claim_json=$(python3 "$HELPER" read) || { echo '{"state":"blocked","reason":"claim_unavailable"}'; exit 1; }
  CLAIM_ID=$(python3 -c 'import json,sys;d=json.loads(sys.argv[1]);print(d.get("claim_id", "") if d.get("state")=="starting" else "")' "$claim_json")
  if [ "$CLAIM_ID" != "$CLAIM_ARG" ]; then
    echo '{"state":"blocked","reason":"superseded_claim"}'; exit 0
  fi
else
  claim_json=$(python3 "$HELPER" claim "$SOURCE") || { echo "$claim_json"; exit 1; }
  CLAIM_ID=$(python3 -c 'import json,sys;d=json.loads(sys.argv[1]);print(d.get("claim_id", "") if d.get("result")=="claimed" else "")' "$claim_json")
fi
[ -n "$CLAIM_ID" ] || { echo '{"state":"blocked","reason":"recovery_already_in_flight"}'; exit 0; }

publish() { python3 "$HELPER" publish "$CLAIM_ID" "$1" "$2" "${3:-0}"; }
ping_ok() { curl -s -m 3 --unix-socket "$STATE/native.sock" http://127.0.0.1/ping 2>/dev/null | grep -q pong; }
auth_status() { curl -s -m 5 --unix-socket "$STATE/native.sock" -b "$STATE/cookies.txt" -o /dev/null -w '%{http_code}' http://127.0.0.1/api/status 2>/dev/null; }
auth_ok() { [ "$(auth_status)" = "200" ]; }
sup_alive() { local p; p=$(cat "$STATE/supervisor.pid" 2>/dev/null) && [ -n "$p" ] && kill -0 "$p" 2>/dev/null && grep -q "supervise-native" "/proc/$p/cmdline" 2>/dev/null; }
wait_ready() {
  local deadline=$((SECONDS + $1))
  while [ $SECONDS -lt $deadline ]; do
    if paused; then publish blocked owner_stopped 0; exit 1; fi
    if ping_ok && sup_alive; then
      case "$(auth_status)" in
        200) return 0 ;;
        401) publish blocked auth_not_ready 0; exit 1 ;;
      esac
    fi
    sleep 3
  done
  return 1
}

published=$(publish starting bootstrap_running 0) || { echo '{"state":"blocked","reason":"claim_unavailable"}'; exit 1; }
if ! python3 -c 'import json,sys;sys.exit(0 if json.loads(sys.argv[1]).get("result")=="published" else 1)' "$published"; then
  echo '{"state":"blocked","reason":"superseded_claim"}'; exit 0
fi

if sup_alive && ping_ok && auth_ok; then
  publish ready already_running 0; exit 0
fi

if sup_alive; then
  # Supervisor already owns recovery; bootstrap initiates nothing.
  if wait_ready 150; then publish ready supervisor_recovered 0; exit 0; fi
  publish blocked supervisor_not_recovering 0; exit 1
fi

if ping_ok; then
  publish blocked engine_running_without_supervisor 0; exit 1
fi

# Cold start gate: fail-closed inspection of native work stores.
inspect_json=$(python3 "$HELPER" inspect) || { publish blocked inspection_unavailable 0; exit 1; }
IRESULT=$(python3 -c "import json,sys;print(json.loads(sys.argv[1]).get('result') or '')" "$inspect_json")
if [ "$IRESULT" != "clear" ]; then
  IREASON=$(python3 -c "import json,sys;print(json.loads(sys.argv[1]).get('reason') or 'inspection_unavailable')" "$inspect_json")
  publish blocked "$IREASON" 0; exit 1
fi

if paused; then publish blocked owner_stopped 0; exit 1; fi
# Inspection may have outlived its claim (for example, after Stop/Resume).
claim_json=$(python3 "$HELPER" read) || { echo '{"state":"blocked","reason":"claim_unavailable"}'; exit 1; }
if ! python3 -c 'import json,sys; d=json.loads(sys.argv[1]); sys.exit(0 if d.get("state") == "starting" and d.get("claim_id") == sys.argv[2] else 1)' "$claim_json" "$CLAIM_ID"; then
  echo '{"state":"blocked","reason":"superseded_claim"}'; exit 0
fi
nohup "$STATE/supervise-native.sh" >>"$STATE/supervisor.log" 2>&1 &
if wait_ready 240; then publish ready started 0; exit 0; fi
if ping_ok; then publish blocked engine_not_identified 0; else publish blocked start_timeout 0; fi
exit 1
