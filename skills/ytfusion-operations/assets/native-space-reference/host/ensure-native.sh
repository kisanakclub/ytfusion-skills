#!/bin/bash
# Compatibility hook for the base UDS connector. This file NEVER starts native.
# Install cold-bootstrap/ to dispatch the supported fixed agent task when cold.
set -u
STATE="<STATE_DIR>"
if curl -s -m 3 --unix-socket "$STATE/native.sock" http://127.0.0.1/ping 2>/dev/null | grep -q pong; then
  echo "already-running"
  exit 0
fi
echo "agent-bootstrap-required"
exit 1
