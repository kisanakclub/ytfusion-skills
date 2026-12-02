#!/usr/bin/env python3
"""bootstrap-claim.py — atomic cold-bootstrap state coordination.

Single host-side authority for bootstrap-state.json. Every read-check-write
(claim, mark-blocked, publish) is serialized across processes and Spaces
with one OS flock on .bootstrap-state.lock; state writes are atomic
tmp+rename under that lock. A claim carries a unique claim_id (UUID);
terminal writes apply only when the claim_id matches the current claim, so
a stale bootstrap can never overwrite a newer recovery.

Usage:
  bootstrap-claim.py claim <source>
  bootstrap-claim.py mark_blocked <claim_id> <reason>
  bootstrap-claim.py publish <claim_id> <state> <reason> <interrupted_jobs>
  bootstrap-claim.py read
  bootstrap-claim.py inspect

Env: BOOTSTRAP_STATE_DIR (default: script dir), BOOTSTRAP_COLLECTION_ROOT
(default: <APP>/user_data/hds), BOOTSTRAP_CLAIM_TTL (seconds, default 600).
Prints one JSON object; exit 0 on handled outcomes, 2 on usage errors.
"""
import fcntl, json, os, sqlite3, sys, time, uuid

STATE_DIR = os.environ.get("BOOTSTRAP_STATE_DIR") or os.path.dirname(os.path.abspath(__file__))
STATE_FILE = os.path.join(STATE_DIR, "bootstrap-state.json")
LOCK_FILE = os.path.join(STATE_DIR, ".bootstrap-state.lock")
TTL = int(os.environ.get("BOOTSTRAP_CLAIM_TTL", "600"))
APP_DIR = os.environ.get("BOOTSTRAP_APP_DIR", "<APP_DIR>")
COLLECTION_ROOT = os.environ.get("BOOTSTRAP_COLLECTION_ROOT") or os.path.join(APP_DIR, "user_data", "hds")
SOURCES = {"yt-upload", "channel-analytics", "manual"}

def now_iso():
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())

def parse_iso(s):
    try:
        return time.mktime(time.strptime(s, "%Y-%m-%dT%H:%M:%SZ")) - time.timezone
    except Exception:
        return None

class Locked:
    def __enter__(self):
        self.f = open(LOCK_FILE, "a+")
        fcntl.flock(self.f, fcntl.LOCK_EX)
        return self
    def __exit__(self, *a):
        fcntl.flock(self.f, fcntl.LOCK_UN); self.f.close()

def read_state():
    try:
        with open(STATE_FILE) as f: return json.load(f)
    except FileNotFoundError:
        return None
    except Exception:
        return {"state": "blocked", "reason": "state_unreadable"}

def write_state(doc):
    tmp = f"{STATE_FILE}.tmp{os.getpid()}"
    with open(tmp, "w") as f: json.dump(doc, f)
    os.chmod(tmp, 0o600); os.replace(tmp, STATE_FILE)

def emit(doc, code=0):
    print(json.dumps(doc)); sys.exit(code)

def cmd_claim(source):
    if source not in SOURCES: emit({"result": "error", "reason": "bad_source"}, 2)
    with Locked():
        cur = read_state()
        if cur and cur.get("state") == "starting":
            t = parse_iso(cur.get("claimed_at") or cur.get("started_at") or "")
            if t is not None and (time.time() - t) < TTL:
                emit({"result": "coalesced", "claim_id": cur.get("claim_id"),
                      "state": "starting", "source": cur.get("source")})
        claim_id = str(uuid.uuid4())
        doc = {"state": "starting", "reason": "dispatch_claimed", "source": source,
               "claim_id": claim_id, "claimed_at": now_iso(), "started_at": now_iso(),
               "finished_at": None, "interrupted_jobs": 0}
        write_state(doc)
        emit({"result": "claimed", "claim_id": claim_id, "state": "starting", "source": source})

def cmd_mark_blocked(claim_id, reason):
    with Locked():
        cur = read_state()
        if not cur or cur.get("claim_id") != claim_id:
            emit({"result": "stale_claim", "state": (cur or {}).get("state")})
        cur.update(state="blocked", reason=reason[:200], finished_at=now_iso())
        write_state(cur)
        emit({"result": "marked_blocked", "claim_id": claim_id, "reason": cur["reason"]})

def cmd_publish(claim_id, state, reason, interrupted):
    if state not in ("starting", "ready", "blocked"): emit({"result": "error", "reason": "bad_state"}, 2)
    with Locked():
        cur = read_state()
        if not cur or cur.get("claim_id") != claim_id:
            emit({"result": "stale_claim", "state": (cur or {}).get("state")})
        cur.update(state=state, reason=reason[:200], interrupted_jobs=int(interrupted),
                   finished_at=now_iso() if state != "starting" else cur.get("finished_at"))
        write_state(cur)
        emit({"result": "published", "claim_id": claim_id, "state": state, "reason": cur["reason"]})

def cmd_read():
    with Locked():
        cur = read_state()
        if cur is None: emit({"state": "idle", "reason": "no_state", "claim_id": None})
        if cur.get("state") == "starting":
            t = parse_iso(cur.get("claimed_at") or cur.get("started_at") or "")
            if t is None or (time.time() - t) >= TTL:
                emit({**cur, "state": "blocked", "reason": "bootstrap_timeout", "stale": True})
        emit(cur)

# --- fail-closed inspection of native work stores (source-resolved) ---
# drive_jobs (hds_drive_jobs.py): terminal done/error/stopped; active
# queued/running/stopping; interrupted = native-reconciled, manual retry.
# dispatch queue (hds_upload_dispatch.py): terminal done/cancelled; error
# terminal only without attempt_id (else auto-retry candidate); active
# queued/running/interrupted. attempts journal (hds_upload_journal.py):
# terminal recorded/confirmed_absent; pending/succeeded = live
# receipt work. Any unknown state, missing store, wrong layout, or read
# failure -> inspection_unavailable (fail closed, engine not started).
def inspect_store(path, table, required_cols, classify):
    if not os.path.isfile(path): return ("unavailable", f"missing:{os.path.basename(path)}")
    try:
        db = sqlite3.connect(f"file:{path}?mode=ro", uri=True, timeout=5)
        cols = [r[1] for r in db.execute(f"PRAGMA table_info({table})")]
        if not cols or not set(required_cols) <= set(cols):
            return ("unavailable", f"layout:{table}")
        rows = db.execute(f"SELECT state, progress FROM {table}").fetchall() if "progress" in cols \
            else [(r[0], None) for r in db.execute(f"SELECT state FROM {table}")]
        db.close()
    except Exception as e:
        return ("unavailable", f"read:{type(e).__name__}")
    active = interrupted = 0
    for state, progress in rows:
        kind = classify(state, progress)
        if kind == "unknown": return ("unavailable", f"unknown_state:{state}")
        if kind == "active": active += 1
        elif kind == "interrupted": interrupted += 1
    return ("ok", {"active": active, "interrupted": interrupted})

def classify_drive(state, _p):
    if state in ("done", "error", "stopped"): return "terminal"
    if state in ("queued", "running", "stopping"): return "active"
    if state == "interrupted": return "interrupted"
    return "unknown"

def classify_dispatch(state, progress):
    if state in ("done", "cancelled"): return "terminal"
    if state == "error":
        try: has_attempt = bool(json.loads(progress or "{}").get("attempt_id"))
        except Exception: return "unknown"
        return "active" if has_attempt else "terminal"
    if state in ("queued", "running", "interrupted"): return "active"
    return "unknown"

def classify_attempts(state, _p):
    if state in ("recorded", "confirmed_absent"): return "terminal"
    if state in ("pending", "succeeded"): return "active"
    return "unknown"

def cmd_inspect():
    rt = os.path.join(COLLECTION_ROOT, "runtime")
    checks = [
        ("drive_jobs", os.path.join(rt, "drive_jobs", "jobs.sqlite3"), "jobs", ["state", "progress"], classify_drive),
        ("dispatch", os.path.join(rt, "upload_dispatch", "queue.sqlite3"), "jobs", ["state", "progress"], classify_dispatch),
        ("attempts", os.path.join(rt, "youtube_attempts.sqlite3"), "attempts", ["state"], classify_attempts),
    ]
    counts = {}
    for name, path, table, cols, classify in checks:
        status, detail = inspect_store(path, table, cols, classify)
        if status != "ok":
            emit({"result": "blocked", "reason": "inspection_unavailable", "store": name, "detail": detail})
        counts[name] = detail
    active = sum(c["active"] for c in counts.values())
    interrupted = sum(c["interrupted"] for c in counts.values())
    if active > 0:
        emit({"result": "blocked", "reason": "active_work_present", "counts": counts})
    if interrupted > 0:
        emit({"result": "blocked", "reason": "interrupted_work_present", "counts": counts})
    emit({"result": "clear", "counts": counts})

if __name__ == "__main__":
    args = sys.argv[1:]
    if not args: emit({"result": "error", "reason": "usage"}, 2)
    op = args[0]
    if op == "claim" and len(args) == 2: cmd_claim(args[1])
    elif op == "mark_blocked" and len(args) == 3: cmd_mark_blocked(args[1], args[2])
    elif op == "publish" and len(args) == 5: cmd_publish(args[1], args[2], args[3], args[4])
    elif op == "read" and len(args) == 1: cmd_read()
    elif op == "inspect" and len(args) == 1: cmd_inspect()
    else: emit({"result": "error", "reason": "usage"}, 2)
