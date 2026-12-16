#!/usr/bin/env python3
"""Fixed entry point for an approved persistent Muse scheduled task, never a viewer action."""
import json
import os
from pathlib import Path
import subprocess
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parent))
import native_health as native


def restore(claim_id):
    # This runner executes in authorized agent lineage. The installation owner
    # must set BOOTSTRAP_COLLECTION_ROOT to the assigned collection as at setup.
    path = native.STATE / "bootstrap-native.sh"
    if path.is_symlink() or not path.is_file():
        return False
    result = subprocess.run(
        ["bash", str(path), "manual", claim_id],
        env={**os.environ, "BOOTSTRAP_STATE_DIR": str(native.STATE),
             "BOOTSTRAP_APP_DIR": str(native.APP)},
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=310,
    )
    return result.returncode == 0


def check():
    result = native.health("daily")
    if result["reason"] == "check_in_progress":
        time.sleep(3)
        return native.health("daily")
    return result


def run():
    result = check()
    if result["state"] == "cold" and result["reason"] == "engine_cold" and result["dailyAllowed"]:
        result, claim_id = native.reserve_daily()
    else:
        claim_id = None
    if claim_id:
        try:
            # Inspect the authenticated result even if bootstrap reported
            # failure. A 401 is recoverable through the sign-in flow.
            if not restore(claim_id):
                native._claim("fail_start", claim_id)
            result = check()
        except (subprocess.SubprocessError, OSError, ValueError):
            result = dict(result, state="blocked", reason="recovery_blocked")
    attention = (result["state"] in {"sign_in", "blocked", "cold", "starting"}
                 or result["reason"] in {"approval_required", "policy_expired", "renewal_unavailable"})
    return dict(result, needsAttention=attention)


if __name__ == "__main__":
    if len(sys.argv) != 1:
        sys.exit("No arguments allowed")
    print(json.dumps(run()))
