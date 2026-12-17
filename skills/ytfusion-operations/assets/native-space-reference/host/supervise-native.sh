#!/bin/bash
# supervise-native.sh — keep the native YtFusion engine running (agent-lineage supervisor).
#
# Why not systemd: the host egress proxy binds its credentials to the runtime
# spawn lineage that minted them. Agent-context credentials work only from
# agent-lineage processes; a systemd service (different cgroup lineage) gets
# proxy 407s, and artifact-host spawn credentials are scoped away from Google
# hosts. Proven 2026-12-02 (systemd + agent creds -> 407; agent lineage +
# agent creds -> Google OK). This supervisor must therefore be started from
# an agent context so the engine inherits working egress credentials; it then
# restarts the engine on crash within the boot. After a VM replacement, the
# required cold-bootstrap overlay starts one supervisor from a supported fixed
# agent task. The legacy health hook never starts a cached/daemon engine.
set -u
STATE="<STATE_DIR>"
APP="<APP_DIR>"
LOCK="$STATE/.supervisor.lock"
PIDFILE="$STATE/supervisor.pid"

exec 9>"$LOCK"
if ! flock -n 9; then
  echo "supervisor already running"
  exit 0
fi
# Serialize startup with the Space launcher. An existing fallback/manual engine
# must be inspected and stopped safely before a supervisor takes ownership;
# starting another app would also start another set of native workers.
exec 8>"$STATE/.ensure-native.lock"
if ! flock -w 120 8; then
  echo "native startup is owned by another process"
  exit 1
fi
if curl -s -m 3 --unix-socket "$STATE/native.sock" http://127.0.0.1/ping 2>/dev/null | grep -q pong; then
  echo "native already running; inspect ownership before starting a supervisor"
  exit 2
fi
echo $$ > "$PIDFILE"
flock -u 8
engine_pid=''
cleanup_supervisor() {
  trap - EXIT TERM INT
  # Stop only this supervisor's child; do not orphan an engine holding the lock.
  if [ -n "$engine_pid" ]; then
    kill -TERM "$engine_pid" 2>/dev/null || true
    wait "$engine_pid" 2>/dev/null || true
  fi
  rm -f "$PIDFILE"
}
trap cleanup_supervisor EXIT
trap 'exit 143' TERM
trap 'exit 130' INT

cd "$APP" || exit 1
export HOME="<HOME>"
export YTFUSION_HOST_IDENTITY=managed-vm
export YTFUSION_MUSE_STATE="$STATE"
export PYTHONPATH="$STATE/pyhooks"
# Enable only on a host whose empty upload-status PUT framing was verified
# incompatible; see pyhooks/README.md. Other requests remain native.
# export YTFUSION_MUSE_EMPTY_UPLOAD_PROBE=chunked
export PATH="$HOME/.local/bin:$PATH"

backoff=3
while true; do
  if [ -e "$STATE/native-health.stopped" ] || [ -L "$STATE/native-health.stopped" ]; then exit 0; fi
  "$APP/venv/bin/python" -m uvicorn src.hds_startup:create_app \
    --factory --uds "$STATE/native.sock" >>"$STATE/server-uds.log" 2>&1 &
  engine_pid=$!
  wait "$engine_pid"
  code=$?
  engine_pid=''
  echo "supervisor: engine exited code=$code, restarting in ${backoff}s" >>"$STATE/server-uds.log"
  sleep "$backoff"
  [ "$backoff" -lt 30 ] && backoff=$((backoff * 2))
done
