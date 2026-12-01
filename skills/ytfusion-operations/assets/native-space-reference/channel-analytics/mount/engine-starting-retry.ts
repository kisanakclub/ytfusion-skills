// Engine-starting retry for native READ operations (fase 4
// service-on-request revive) — Space glue beside mount.ts, NOT part
// of the byte-for-byte native bundle.
//
// When the native engine is stopped, the host connector revives it
// on request (fixed launcher + one retry) and, if it is still
// starting, answers the operation with a concrete 503 result whose
// body is {success:false, error:"native engine starting",
// engine_starting:true} instead of a generic failure. For the read
// operations below, the mount keeps the call pending — the native
// code keeps showing its own loading state meanwhile — and retries
// on a bounded budget: at most ENGINE_STARTING_MAX_RETRIES retries,
// ~ENGINE_STARTING_RETRY_DELAY_MS apart. ANY other result (a real
// native response, including native errors and non-503 statuses)
// ends the retry at once and is returned unchanged; a thrown call
// (the action call itself failed) propagates unchanged — non-503
// failures are never retried here. No timers exist outside an
// in-flight call: nothing polls while idle.

export type EngineStartingResult = { status: number; body: string };

export const ENGINE_STARTING_READ_OPERATIONS: ReadonlySet<string> = new Set([
  "statistics_get",
  "statistics_activity",
  "publishing_get",
  "status_get",
  "categories_get",
]);

export const ENGINE_STARTING_MAX_RETRIES = 5;
export const ENGINE_STARTING_RETRY_DELAY_MS = 10_000;

export function isEngineStartingResult(
  result: EngineStartingResult,
): boolean {
  if (result.status !== 503) return false;
  try {
    const parsed: unknown = JSON.parse(result.body);
    return (
      typeof parsed === "object" &&
      parsed !== null &&
      (parsed as { engine_starting?: unknown }).engine_starting === true
    );
  } catch {
    return false;
  }
}

export async function withEngineStartingRetry(
  operation: string,
  call: () => Promise<EngineStartingResult>,
  sleepFn: (ms: number) => Promise<void>,
): Promise<EngineStartingResult> {
  const maxRetries = ENGINE_STARTING_READ_OPERATIONS.has(operation)
    ? ENGINE_STARTING_MAX_RETRIES
    : 0;
  let result = await call();
  for (
    let retry = 0;
    retry < maxRetries && isEngineStartingResult(result);
    retry++
  ) {
    await sleepFn(ENGINE_STARTING_RETRY_DELAY_MS);
    result = await call();
  }
  return result;
}
