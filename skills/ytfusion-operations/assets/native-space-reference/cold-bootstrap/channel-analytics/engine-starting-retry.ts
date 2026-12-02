// Engine-starting / cold-bootstrap flow for native operations
// (fase 4) — Space glue beside mount.ts, NOT part of the
// byte-for-byte native bundle. The DOM-free core (this file) is
// exercised directly by fixtures/bootstrap.fixtures.ts; mount.ts
// supplies the real getbootstrapstate call, the real sleep, and
// the status-line callbacks.
//
// Protocol: when the connector answers an operation with its
// concrete 503 engine_starting result (the engine is cold and a
// bootstrap claim/dispatch has happened host-side), the mount
// shows its own local status "Starting native engine…" and polls
// getbootstrapstate every ~3s for up to ~5 minutes:
//   - ready: clear the status and retry the original READ
//     operation exactly once. A mutation/refresh is NEVER replayed
//     automatically — the status becomes "Engine ready — please
//     retry" and the original engine_starting result is returned.
//   - blocked: show "Blocked: <reason>" and STOP polling.
//   - timeout: show "Blocked: <reason>" (the last known reason, or
//     a timeout note) and STOP polling.
// A 503 engine_blocked result (the bootstrap dispatch itself
// failed) is terminal at once: "Blocked: <reason>", no polling.
// Any other result — a real native response, including native
// errors and non-503 statuses — ends the flow immediately and is
// returned unchanged; a thrown call propagates unchanged. No
// timers exist outside an in-flight call: nothing polls while
// idle or healthy.

export type EngineStartingResult = { status: number; body: string };

export type BootstrapState = {
  state: "ready" | "starting" | "blocked" | "idle";
  reason: string;
};

// Operations that may be replayed ONCE after the engine reports
// ready: pure reads only. statistics_refresh (a mutation that
// starts work) and every other non-read operation are never
// replayed — the user retries them explicitly.
export const ENGINE_STARTING_READ_OPERATIONS: ReadonlySet<string> = new Set([
  "statistics_get",
  "statistics_activity",
  "publishing_get",
  "status_get",
  "categories_get",
]);

export function shouldReplayAfterReady(operation: string): boolean {
  return ENGINE_STARTING_READ_OPERATIONS.has(operation);
}

export const BOOTSTRAP_POLL_INTERVAL_MS = 3000;
export const BOOTSTRAP_POLL_TIMEOUT_MS = 5 * 60 * 1000;

function parseBodyObject(body: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(body);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Not JSON — not a bootstrap result.
  }
  return null;
}

export function isEngineStartingResult(
  result: EngineStartingResult,
): boolean {
  if (result.status !== 503) return false;
  const parsed = parseBodyObject(result.body);
  return parsed !== null && parsed.engine_starting === true;
}

export function engineBlockedReason(
  result: EngineStartingResult,
): string | null {
  if (result.status !== 503) return null;
  const parsed = parseBodyObject(result.body);
  if (parsed === null || parsed.engine_blocked !== true) return null;
  return typeof parsed.reason === "string" && parsed.reason
    ? parsed.reason
    : "bootstrap blocked";
}

export interface EngineStartingDeps {
  // The mount's getbootstrapstate action call.
  getBootstrapState: () => Promise<BootstrapState>;
  sleep: (ms: number) => Promise<void>;
  // Mount-level local status callbacks (native UI untouched).
  onStarting?: () => void;
  onReadyNeedsRetry?: () => void;
  onBlocked?: (reason: string) => void;
  pollIntervalMs?: number;
  pollTimeoutMs?: number;
}

export async function withEngineStartingRetry(
  operation: string,
  call: () => Promise<EngineStartingResult>,
  deps: EngineStartingDeps,
): Promise<EngineStartingResult> {
  const result = await call();

  const blockedReason = engineBlockedReason(result);
  if (blockedReason !== null) {
    deps.onBlocked?.(blockedReason);
    return result;
  }
  if (!isEngineStartingResult(result)) return result;

  deps.onStarting?.();
  const interval = deps.pollIntervalMs ?? BOOTSTRAP_POLL_INTERVAL_MS;
  const timeout = deps.pollTimeoutMs ?? BOOTSTRAP_POLL_TIMEOUT_MS;
  let lastReason = "";
  let elapsed = 0;
  for (;;) {
    await deps.sleep(interval);
    elapsed += interval;
    let state: BootstrapState;
    try {
      state = await deps.getBootstrapState();
    } catch {
      // A failed state read is not a terminal state: keep polling
      // within the same bounded budget.
      state = { state: "starting", reason: lastReason };
    }
    if (state.reason) lastReason = state.reason;
    if (state.state === "ready") {
      if (shouldReplayAfterReady(operation)) {
        // Exactly one replay of the original read; whatever it
        // returns (even another engine_starting) is final.
        return await call();
      }
      deps.onReadyNeedsRetry?.();
      return result;
    }
    if (state.state === "blocked") {
      deps.onBlocked?.(state.reason || "bootstrap blocked");
      return result;
    }
    if (elapsed >= timeout) {
      deps.onBlocked?.(
        lastReason || "timed out waiting for the native engine to start",
      );
      return result;
    }
  }
}
