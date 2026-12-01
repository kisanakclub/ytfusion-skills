#!/bin/bash
# ensure-native.sh — start the native YtFusion engine on request (service-on-request).
# Idempotent and flock-guarded. Starts the server only; never runs migration,
# join or identity changes. Native startup may resume its own workers; inspect
# active jobs and assignment before enabling this launcher. Registration persists via the managed-VM
# identity the server itself reads (YTFUSION_HOST_IDENTITY=managed-vm).
#
# Ownership: an agent-lineage supervisor (supervise-native.sh) normally owns
# the engine so its Google egress credentials stay valid (the host proxy binds
# credentials to spawn lineage; systemd/artifact-host lineages get 407s for
# Google hosts — proven 2026-12-02). When the supervisor is alive this
# launcher only waits for its engine. When it is gone (e.g. after a VM
# replacement) the launcher direct-starts the engine: cached/native-local UI
# works fully, Google actions stay honestly unavailable until an agent turn
# re-establishes the supervisor.
set -u
STATE="<STATE_DIR>"
SOCK="$STATE/native.sock"
APP="<APP_DIR>"
LOCK="$STATE/.ensure-native.lock"
SUP_PIDFILE="$STATE/supervisor.pid"

ping_native() {
  curl -s -m 3 --unix-socket "$SOCK" http://127.0.0.1/api/ping 2>/dev/null | grep -q pong
}

supervisor_alive() {
  [ -f "$SUP_PIDFILE" ] && kill -0 "$(cat "$SUP_PIDFILE" 2>/dev/null)" 2>/dev/null
}

if ping_native; then
  echo "already-running"
  exit 0
fi

exec 9>"$LOCK"
if ! flock -w 120 9; then
  echo "lock-timeout"
  exit 1
fi

# Re-check under the lock: another caller may have started it.
if ping_native; then
  echo "already-running"
  exit 0
fi

if supervisor_alive; then
  # The supervisor restarts its engine within seconds; just wait for it.
  :
else
  cd "$APP" || exit 1
  HOME="<HOME>" YTFUSION_HOST_IDENTITY=managed-vm PYTHONPATH="$STATE/pyhooks" PATH="$HOME/.local/bin:$PATH" \
    setsid nohup "$APP/venv/bin/python" -m uvicorn src.hds_startup:create_app \
    --factory --uds "$SOCK" >>"$STATE/server-uds.log" 2>&1 < /dev/null &
fi

for _ in $(seq 1 60); do
  if ping_native; then
    echo "started"
    exit 0
  fi
  sleep 2
done
echo "start-timeout"
exit 1
