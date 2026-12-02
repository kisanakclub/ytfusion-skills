# Phase 4 cold-bootstrap patch — Channel Analytics adapter fragments

One patch (adapter + host) closing the three cold-bootstrap bugs.
Only bootstrap-relevant fragments are exported — NOT the full
actions.ts, NOT any schema, NOT legacy store/shadow code.

## What changed

**Bug 1 — claim was not single-flight.** The old adapter claimed by
tmp+rename publish plus a verify re-read: two processes could both
read an empty/stale state, both publish, both verify their own
write, and both dispatch (the SDK dedupeKey cannot be relied on
across Spaces). That code is deleted. All bootstrap-state
read-check-writes now go through the single host helper
`host/bootstrap-claim.py`, which serializes claim / mark_blocked /
publish / read under one OS flock and gives each claim a unique
claim_id (UUID); terminal writes apply only to the matching claim.

- Privileged ops (see `privileged-bootstrap.fragment.ts`):
  `bootstrapStateClaim` (runs helper `claim <source>`; fixed source,
  no caller args), `bootstrapMarkBlocked {claim_id}` (helper
  `mark_blocked <claim_id> dispatch_failed` — reason fixed; replaces
  the old internal `bootstrap_mark_blocked` connector op),
  `bootstrapStateGet` (helper `read` PLUS host identification, see
  Bug 3). No free paths or args anywhere: the helper is invoked via
  execFile "python3" with fixed argv only.
- Cold path (`actions-bootstrap.fragment.ts`, `server/src/bootstrap.ts`):
  a connection-level failure returns the plain 503 engine_starting
  result; the action then claims via bootstrapStateClaim.
  Coalesced → engine_starting, no dispatch. Claimed → one spawnTask
  with the fixed message whose ONLY substituted value is the
  server-generated claim_id; the message instructs the agent to run
  only `<STATE_DIR>/bootstrap-native.sh channel-analytics <claim_id>`
  and then call reportbootstrapstate {claim_id, state, reason} from
  the script's final JSON line, forbidding everything else as
  before. Dispatch failure → bootstrapMarkBlocked(claim_id) →
  engine_blocked.
- `reportbootstrapstate` accepts {claim_id (UUID format), state:
  ready|blocked, reason ≤ 200} and stores it as AUDIT ONLY (a
  nullable claim_id audit column was added to the existing reports
  table by a local migration; the table schema is intentionally not
  part of this export).

**Bug 2 — inspection coerced errors to zero.** In
`host/bootstrap-native.sh` + the helper's `inspect`, the native
work stores are resolved from the native-configured collection
root and classified from source: drive_jobs (terminal
done/error/stopped; active queued/running/stopping; interrupted
counted separately), dispatch queue (terminal done/cancelled;
error terminal only without an attempt_id, else active), attempts
journal (terminal succeeded/rejected; pending/reserved/accepted/
uncertain are live receipt work). A missing store, wrong layout,
read failure, or ANY unknown state returns blocked
inspection_unavailable and the engine is NOT started; active or
interrupted work also blocks. No path/state guessing, no
`|| echo 0`.

**Bug 3 — getbootstrapstate trusted any answering engine.**
`bootstrapStateGet` returns the helper doc plus:
supervisor_valid = supervisor.pid alive AND /proc/<pid>/cmdline
contains supervise-native.sh; engine_identified = socket ping
returns pong AND GET /api/status with the host cookie jar returns
200 AND without cookies returns 401. Resolution (pure
`resolveBootstrapState` in `bootstrap.ts`): doc blocked → blocked
with the doc's reason EVEN IF the engine answers; else
supervisor_valid && engine_identified → ready (doc reason when the
doc is ready, else "already_running"); else doc starting →
starting; else terminal blocked/engine_not_identified — never
starting forever. The stored agent report is returned as a
separate `agent_report` audit field and never overrides a live
blocked. Mount behavior is unchanged (Starting/Ready/Blocked,
blocked reasons surface, reads retry once on ready, refresh and
mutations are never replayed).

## Files (sha256 of the exported, scrubbed copies)

- `bootstrap.ts` — 82566522cf0eb039847423afa8d8a2fed16faa6ca0f7d94b5c136b9717791859
  The whole protocol module (it contains only bootstrap code):
  fixed message builder, helper result parsers, identification and
  resolution functions, dispatch composition.
- `privileged-bootstrap.fragment.ts` — b2b00a25dcd864b412aa13e5ac4e2d08116a1532da5b0ecdcc80f30870fabd9f
  Host-boundary helpers, the three contracts, the connector's cold
  signal, the three handlers.
- `actions-bootstrap.fragment.ts` — dc89fdd5753a0c21a5afdc6f5057b4d061fd374f99b76e6f1c9d5dc5dcb192c1
  The engine_starting check, nativeChannelStatsCall,
  getbootstrapstate, reportbootstrapstate.
- `fixtures/bootstrap.fixtures.ts` — 39ce9af8437c59d9e75df3130ad3189ac179c1c8a40e830517de4b646aa3d66d
  Synthetic fixture claim ids are tokenized in this export copy
  (fixture-claim-id etc.); the production fixture uses UUID-shaped
  constants. Everything else is byte-identical.
- `host/bootstrap-claim.py` — 5ab3152a4f925ed5eb351dcf5d51487dd50b280ffae346225352103fe6c27954
- `host/bootstrap-native.sh` — 5aeb6b710305de686c090f762643c2f9259e669f7c9f37812465720d232d50be

Scrubbing: instance paths replaced with `<STATE_DIR>` / `<APP_DIR>`;
no emails, no real UUIDs, no secrets in this export (sweep-verified).

## Fixture results (real runs, `bun fixtures/bootstrap.fixtures.ts`)

63 passed, 0 failed:

- (a) REAL two-process concurrency — the actual helper via two
  parallel execFile processes against a temp BOOTSTRAP_STATE_DIR,
  8 rounds alternating the two Spaces' sources: exactly one
  "claimed" + one "coalesced" and one shared UUID claim_id per
  round (24 checks).
- (b) Stale-claim rejection — publish/mark_blocked with a foreign
  claim_id and with a superseded claim_id both return stale_claim
  and change nothing; the owning claim can mark blocked; a
  "starting" doc older than 600s reads back blocked/
  bootstrap_timeout (stale:true) without the read rewriting the
  file (12 checks).
- (c) getbootstrapstate semantics — blocked doc + fully identified
  engine → blocked; ping ok but anonymous status 200 → blocked
  engine_not_identified; supervisor invalid → not ready; stale
  starting → blocked bootstrap_timeout; agent report "ready" + doc
  blocked → blocked, report preserved as audit (16 checks).
- (d) Healthy path — a successful native call performs ZERO claim
  calls and ZERO dispatches; coalesced dispatches nothing; claimed
  dispatches exactly once with the fixed message; dispatch failure
  closes the claim and answers engine_blocked (8 checks).
- (e) Mount flow — ready replays a read exactly once, a mutation is
  never replayed, blocked stops polling with the reason (3 checks).

Production spot-checks after deploy (engine never stopped): the
healthy `statistics_get` returned the real native cache (HTTP 200)
and `getbootstrapstate` returned ready/already_running with
supervisor_valid and engine_identified both true; the host
bootstrap-state.json was byte-identical (same sha256 and mtime)
before and after both calls — zero claim calls on the healthy
path. A sandbox reportbootstrapstate with a claim_id round-tripped
and surfaced only as the `agent_report` audit field while the live
state stayed ready.

## Confirmations

- Zero Google calls were made for this patch; no refresh and no
  detail fetch was triggered.
- The engine and supervisor were never stopped or restarted; the
  adapter was redeployed over the running engine.
- The native bundle, every connector operation (including the
  publishing schedule write's deliberate 501), and the
  start-and-poll refresh are unchanged.
