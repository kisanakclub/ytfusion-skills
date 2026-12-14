# Fase 4 cold-bootstrap patch — YT Upload Space (adapter fragments)

Root patch closing the 3 cold-bootstrap bugs in the Space adapter.
Adapter/host-boundary only: the native bundle, the connector
operation set, all stored data, the held job, and
`execution_authorized=false` are untouched. The engine was NOT
stopped or restarted for this patch (deployed onto the running
engine), no Sync was clicked, and **zero Google calls** were made.

## Install with the current Upload adapter

Use the [shared overlay instructions](../README.md). Preserve the current
`nativeYtUploadCall` operation schema, including `publications`, and its
dispatch error handler. Include `bootstrapStateClaim` and
`bootstrapStateMarkBlocked` alongside `nativeYtUpload` in that action's
privileged declarations. Use `bootstrapStateGet` for `getbootstrapstate`.
Remove the connector's legacy launcher and immediate retry. Keep the
mount's current coalescing and safe-read checks when merging the poller
and cold branch. Explicit refreshes and writes must never auto-replay.
Run the [replay fixture](../../yt-upload/fixtures/recovery-replay-fixture.mjs)
against the reference files, then verify the assembled viewer separately.

## Host contract coded against (already fixed host-side)

A single host helper `<STATE_DIR>/bootstrap-claim.py` owns ALL
bootstrap-state read-check-writes under one OS flock, with unique
`claim_id` UUIDs; terminal writes apply only to the matching claim.
It prints one JSON object; the adapter invokes it via
`execFile "python3"` with fixed argv only:

- `claim yt-upload` → `{result:"claimed"|"coalesced", claim_id, state:"starting", source}`
- `mark_blocked <claim_id> dispatch_failed` → `{result:"marked_blocked"|"stale_claim"}`
- `read` → state doc `{state: starting|ready|blocked|idle, reason, source, claim_id, claimed_at, started_at, finished_at, interrupted_jobs}`; a starting doc older than 600 s reads back as `blocked`/`bootstrap_timeout` (`stale:true`).

## What changed

1. **Privileged ops** (`privileged-bootstrap.ts.fragment`)
   - `bootstrapStateClaim` runs the helper `claim` — no arguments
     beyond the fixed source. The old adapter-side tmp+rename +
     re-read claim code is **removed entirely** (Bug 1): the
     helper's flock is the single-flight, so two processes can no
     longer both read-empty, rename, re-read-own, and dispatch.
   - `bootstrapMarkBlocked {claim_id}` runs the helper
     `mark_blocked` with the reason `dispatch_failed` fixed
     host-side; the write lands only on the matching claim.
   - `bootstrapStateGet` runs the helper `read` PLUS the host
     identification checks: `supervisor_valid` = `supervisor.pid`
     alive AND `/proc/<pid>/cmdline` contains `supervise-native.sh`;
     `engine_identified` = socket ping returns "pong" AND
     `GET /api/status` with the host cookie jar returns 200 AND
     without cookies returns 401. Returns `{doc fields...,
     supervisor_valid, engine_identified}`. No free paths/args
     anywhere.
2. **Cold path** (`actions-bootstrap.ts.fragment`,
   `runColdBootstrap`): claim via `bootstrapStateClaim`; coalesced →
   `engine_starting`, no dispatch; claimed → `spawnTask` with the
   fixed message template whose ONLY substituted value is the
   server-generated `claim_id`. The message instructs the agent to
   run ONLY `<STATE_DIR>/bootstrap-native.sh yt-upload <claim_id>`,
   then call `reportbootstrapstate {claim_id, state, reason}` from
   the script's final JSON line, forbidding everything else as
   before. Dispatch failure → `bootstrapMarkBlocked(claim_id)` →
   `engine_blocked`.
3. **`reportbootstrapstate`** accepts `{claim_id (UUID format),
   state: ready|blocked, reason ≤ 200}` and stores it as AUDIT ONLY.
4. **`getbootstrapstate` semantics (Bug 3)**: doc `blocked` →
   `{state:"blocked", reason:doc.reason}` EVEN IF the engine
   answers; else `supervisor_valid && engine_identified` → `ready`
   (reason: doc.reason when the doc is ready, else
   `"already_running"`); else doc `starting` → `starting`; else
   terminal `{state:"blocked", reason:"engine_not_identified"}` —
   never starting forever. The stored agent report rides along as a
   separate audit field and never overrides a live blocked.
5. **Mount** (`mount-bootstrap.ts.fragment`): unchanged by this
   patch — Starting/Ready/Blocked behavior kept, blocked reasons
   surface, a READ is retried exactly once on ready, mutations are
   never replayed. Excerpts included for review context.

Bug 2 (bootstrap-native.sh inspection fail-closed) is host-side and
already fixed in the helper/script; no adapter change was needed.

## Fixtures — real runs (`fixtures/bootstrap-fixtures.mjs`)

53/53 checks passed (node, against the built sources):

- **(a) REAL two-process concurrency**: the helper `claim` run via
  two parallel `execFile` processes against a temp
  `BOOTSTRAP_STATE_DIR`, ×8 same-source rounds → 8/8 exactly one
  `claimed`, one `coalesced`, one shared claim_id; plus ×4
  cross-source rounds (yt-upload vs channel-analytics) → 4/4.
- **(b) Stale-claim rejection**: `mark_blocked`/`publish` with a
  foreign claim_id → `stale_claim`; publish with the owning claim_id
  → `published`; after a newer claim, the OLD claim_id →
  `stale_claim` (newer recovery untouched); a starting doc older
  than 600 s reads back `blocked`/`bootstrap_timeout` (`stale:true`).
- **(c) getbootstrapstate semantics**: blocked doc + ping ok →
  blocked; ping ok but anonymous status 200 (not identified) →
  blocked `engine_not_identified`; supervisor invalid → not ready;
  stale starting → blocked `bootstrap_timeout`; agent report ready +
  doc blocked → blocked (report audit-only); identified + supervisor
  valid → ready; starting doc + engine down → starting; no doc +
  engine down → blocked `engine_not_identified`.
- **(d) Healthy path**: zero dispatches, zero claim calls (mirror),
  and on the deployed artifact a healthy `nativeYtUploadCall`
  (settings → native 200) left the shared state file's mtime/size
  byte-identical — no claim write, no dispatch.
- Mount mirrors: polling stops at ready (read retried once), at
  blocked (reason surfaced, no retry), and at the 5-minute timeout;
  mutations never replayed; `engine_blocked` → Blocked immediately.

Sandbox action proof on the built artifact: `getbootstrapstate` →
`{state:"ready", reason:"already_running", engine_up:true,
supervisor_valid:true, engine_identified:true}`; a stored "blocked"
audit report via `reportbootstrapstate` did NOT override the live
ready (report returned as the separate audit field, with its
claim_id); a non-UUID claim_id was rejected by the action schema.

## Confirmations

- Zero Google calls; no Sync click; engine/supervisor never stopped
  or restarted (supervisor pid and the state file verified unchanged
  before/after the healthy-path proof).
- Native bundle, connector ops, stored data, held job, and
  `execution_authorized=false` untouched. No schema/migration change
  (the audit report stays in the existing key/value meta).

## Files

SHA-256 hashes are listed in the delivery report for this patch
(the README cannot hash itself). Fragments only — no full
actions.ts/schema.ts, no unrelated store code. Instance paths are
scrubbed to `<STATE_DIR>`; no emails, UUIDs, or secrets appear in
any fragment (the fixtures' helper default path is scrubbed — set
`$BOOTSTRAP_HELPER_PATH` to run the exported copy).
