// Cold-bootstrap coordination protocol + fixed dispatch constants
// (fase 4, claim-helper patch 2026-12-02).
//
// ALL bootstrap-state read-check-writes are owned by ONE host
// helper, bootstrap-claim.py, in the native-session state dir: it
// serializes claim / mark_blocked / publish / read across processes
// and Spaces under one OS flock, and every claim carries a unique
// claim_id (UUID) — terminal writes apply only to the matching
// claim, so a stale bootstrap can never overwrite a newer recovery.
// (The previous adapter-side protocol — claim by tmp+rename publish
// plus a verify re-read — was NOT single-flight: two processes
// could both read an empty/stale file, both publish, both verify
// their own write, and both dispatch. It is removed entirely; this
// module contains no state-file writes at all.)
//
// Flow: when the native engine is cold (a connection-level socket
// failure — nothing reached native), the ACTION layer claims via
// the privileged bootstrapStateClaim operation (which runs the
// helper). "coalesced" means another claim already owns the
// recovery: no dispatch. "claimed" means this Space dispatches ONE
// background agent task with the FIXED message built by
// fixedBootstrapMessage — the server-generated claim_id is the ONLY
// substituted value. The dispatched agent runs only the fixed host
// bootstrap script with that claim_id and reports the terminal
// state back through reportbootstrapstate (stored as AUDIT ONLY).
// A dispatch failure is closed through the privileged
// bootstrapMarkBlocked operation (reason fixed to dispatch_failed),
// which the helper applies only while the claim still matches.
//
// getbootstrapstate readiness is decided HERE (resolveBootstrapState)
// from the helper's state doc plus the privileged layer's host
// identification checks — never from a bare ping or HTTP 200, and
// the stored agent report is audit only: it can never override a
// live blocked state.
//
// This module is pure protocol: every host effect goes through the
// injected dependencies, so fixtures/bootstrap.fixtures.ts exercises
// the exact production decision code, and drives the REAL helper
// through real subprocesses for the claim protocol itself.

export const BOOTSTRAP_SOURCE = "channel-analytics";
export const BOOTSTRAP_DEDUPE_KEY = "native-cold-bootstrap";
export const BOOTSTRAP_EXPECTS_ACTION = "reportbootstrapstate";

const BOOTSTRAP_SESSION_DIR =
  "<STATE_DIR>";
export const BOOTSTRAP_HELPER_PATH = `${BOOTSTRAP_SESSION_DIR}/bootstrap-claim.py`;
const BOOTSTRAP_SCRIPT_PATH = `${BOOTSTRAP_SESSION_DIR}/bootstrap-native.sh`;

// The FIXED agent-task message. The claim_id is the only value ever
// substituted (it is generated server-side by the host helper's
// claim — never request-derived). The message authorizes exactly
// one fixed script run with that claim_id and the terminal report
// back to this Space — nothing else.
export function fixedBootstrapMessage(claimId: string): string {
  return [
    "Run the fixed native-engine cold bootstrap for this installation, and nothing else.",
    `Execute exactly one command: ${BOOTSTRAP_SCRIPT_PATH} channel-analytics ${claimId}`,
    "The script is flock-serialized and claim-scoped: it refuses to start a second engine, inspects active jobs read-only before handover (and blocks, without starting anything, when that inspection is unavailable or the work state is unclear), and starts the existing supervisor with the existing host trust bundle.",
    `When the script finishes, take the FINAL line of its stdout — a JSON object with "state" and "reason" fields — and report back by calling this Space's reportbootstrapstate action with {claim_id: "${claimId}", state, reason} taken from that JSON line (state is "ready" or "blocked").`,
    "Do NOT run any other command. Do NOT make any Google API call yourself. Do NOT join or rejoin Drive, do NOT initialize or repair any identity, do NOT run OAuth or any re-authentication, do NOT change, start, or cancel any job, do NOT upload anything, and do NOT delete or clean up anything.",
  ].join("\n");
}

// ---- host helper result shapes ----

// `bootstrap-claim.py claim channel-analytics` prints exactly one of
// {result:"claimed", claim_id, state:"starting", source} or
// {result:"coalesced", claim_id, state:"starting", source} (the
// coalesced claim_id is the EXISTING claim's id).
export interface BootstrapClaimResult {
  result: "claimed" | "coalesced" | "error";
  claimId: string | null;
  state: string;
  source: string;
}

export function parseClaimResult(raw: unknown): BootstrapClaimResult {
  const o =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const result =
    o.result === "claimed" || o.result === "coalesced"
      ? o.result
      : "error";
  return {
    result,
    claimId: typeof o.claim_id === "string" ? o.claim_id : null,
    state: typeof o.state === "string" ? o.state : "",
    source: typeof o.source === "string" ? o.source : "",
  };
}

// `bootstrap-claim.py read` prints the state doc. A "starting" doc
// older than the helper's TTL (600s) reads back as blocked with
// reason bootstrap_timeout and stale:true — that conversion is the
// helper's, and this parser preserves it verbatim.
export interface BootstrapStateDoc {
  state: string;
  reason: string;
  source: string | null;
  claimId: string | null;
  claimedAt: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  interruptedJobs: number | null;
  stale: boolean;
}

export function parseStateDoc(raw: unknown): BootstrapStateDoc {
  const o =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const str = (v: unknown): string | null =>
    typeof v === "string" && v ? v : null;
  return {
    state: typeof o.state === "string" ? o.state : "idle",
    reason: typeof o.reason === "string" ? o.reason : "",
    source: str(o.source),
    claimId: str(o.claim_id),
    claimedAt: str(o.claimed_at),
    startedAt: str(o.started_at),
    finishedAt: str(o.finished_at),
    interruptedJobs:
      typeof o.interrupted_jobs === "number" ? o.interrupted_jobs : null,
    stale: o.stale === true,
  };
}

// ---- host identification (Bug 3) ----
//
// The privileged bootstrapStateGet handler performs the raw probes
// host-side (pid liveness + /proc cmdline read; socket ping; the
// session-authenticated and anonymous /api/status probes) and these
// pure functions turn the probe outcomes into the two validity
// booleans, so the exact production logic is fixture-testable.

// supervisor_valid = the supervisor.pid process is alive AND its
// cmdline is the fixed supervisor script — an arbitrary live pid or
// an unrelated process never counts.
export function supervisorValidFrom(input: {
  pidAlive: boolean;
  cmdline: string | null;
}): boolean {
  return (
    input.pidAlive &&
    typeof input.cmdline === "string" &&
    input.cmdline.includes("supervise-native.sh")
  );
}

// engine_identified = the socket ping answers pong AND /api/status
// with the host session cookie jar returns 200 AND the same request
// WITHOUT cookies returns 401. A bare ping, or a 200 that anonymous
// callers also get, does not identify the native engine.
export function engineIdentifiedFrom(input: {
  pingPong: boolean;
  statusWithSession: number | null;
  statusAnonymous: number | null;
}): boolean {
  return (
    input.pingPong &&
    input.statusWithSession === 200 &&
    input.statusAnonymous === 401
  );
}

// ---- getbootstrapstate resolution (Bug 3) ----

// The dispatched agent's terminal report, as stored by
// reportbootstrapstate. AUDIT ONLY: it is carried through to the
// caller as a separate field and is NEVER consulted for the live
// state — in particular a stored "ready" report must not override
// a live blocked doc.
export interface AgentBootstrapReport {
  state: string;
  reason: string;
  reportedAt: string;
}

export interface ResolvedBootstrapState {
  state: "ready" | "starting" | "blocked";
  reason: string;
  agentReport: AgentBootstrapReport | null;
}

export function resolveBootstrapState(input: {
  doc: BootstrapStateDoc;
  supervisorValid: boolean;
  engineIdentified: boolean;
  agentReport: AgentBootstrapReport | null;
}): ResolvedBootstrapState {
  const { doc } = input;
  let state: ResolvedBootstrapState["state"];
  let reason: string;
  if (doc.state === "blocked") {
    // A live blocked doc wins EVEN IF the engine answers: e.g.
    // engine_running_without_supervisor means something is up that
    // the supervisor does not own — that is not a healthy ready.
    state = "blocked";
    reason = doc.reason || "bootstrap blocked";
  } else if (input.supervisorValid && input.engineIdentified) {
    state = "ready";
    reason = doc.state === "ready" ? doc.reason : "already_running";
  } else if (doc.state === "starting") {
    state = "starting";
    reason = doc.reason || "starting";
  } else {
    // Terminal: never "starting" forever. Whatever is (or is not)
    // answering could not be identified as the supervised native
    // engine.
    state = "blocked";
    reason = "engine_not_identified";
  }
  return { state, reason, agentReport: input.agentReport };
}

// ---- dispatch composition ----

export interface SpawnTaskLike {
  (
    message: string,
    options: { dedupeKey: string; expectsAction: string },
  ): Promise<{ ok: boolean; taskId?: string; error?: string }>;
}

export type DispatchOutcome =
  | { dispatched: true }
  | { dispatched: false; blockedWritten: boolean };

// Dispatch the ONE fixed bootstrap agent task for a held claim; on
// any dispatch failure (ok:false or a throw) close the claim
// through the injected markBlocked — in production the privileged
// bootstrapMarkBlocked operation (the helper applies it only while
// the claim_id still matches); in fixtures a fake with the same
// contract.
export async function dispatchBootstrapTask(
  spawnTask: SpawnTaskLike,
  markBlocked: (claimId: string) => Promise<boolean>,
  claimId: string,
): Promise<DispatchOutcome> {
  let ok = false;
  try {
    const res = await spawnTask(fixedBootstrapMessage(claimId), {
      dedupeKey: BOOTSTRAP_DEDUPE_KEY,
      expectsAction: BOOTSTRAP_EXPECTS_ACTION,
    });
    ok = res.ok === true;
  } catch {
    ok = false;
  }
  if (ok) return { dispatched: true };
  const blockedWritten = await markBlocked(claimId).catch(() => false);
  return { dispatched: false, blockedWritten };
}

export const ENGINE_BLOCKED_REASON_DISPATCH_FAILED = "dispatch_failed";

export function engineBlockedBody(reason: string): string {
  return JSON.stringify({
    success: false,
    error: "native engine blocked",
    engine_blocked: true,
    reason,
  });
}
