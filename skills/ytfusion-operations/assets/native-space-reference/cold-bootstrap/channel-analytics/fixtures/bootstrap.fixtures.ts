// Fase 4 cold-bootstrap fixtures (claim-helper patch) — REAL host
// helper subprocesses, fake spawnTask, production decision code.
// Run: bun fixtures/bootstrap.fixtures.ts
//
// Coverage, mapped to the patch brief:
//   (a) REAL two-process concurrency: the actual host helper
//       (bootstrap-claim.py) is run via two parallel execFile
//       processes against a temp BOOTSTRAP_STATE_DIR, 8 rounds —
//       exactly one "claimed" and one claim_id per round.
//   (b) Stale-claim rejection: publish / mark_blocked with a wrong
//       or superseded claim_id are refused by the real helper and
//       change nothing; a stale "starting" doc reads back as
//       blocked/bootstrap_timeout.
//   (c) getbootstrapstate semantics (production
//       resolveBootstrapState + the pure identification functions
//       the privileged probes feed): blocked doc + answering
//       engine -> blocked; ping ok but anonymous status 200 ->
//       blocked engine_not_identified; supervisor invalid -> not
//       ready; agent report "ready" + doc blocked -> blocked, with
//       the report preserved as audit.
//   (d) Healthy path: a successful native call performs ZERO
//       claim calls and ZERO dispatches; a coalesced claim
//       dispatches nothing; a won claim dispatches exactly once
//       with the fixed message; a failed dispatch closes the claim
//       and answers engine_blocked. The composition mirrors
//       actions.ts's nativeChannelStatsCall cold path, using the
//       production dispatchBootstrapTask.
//   (e) Mount flow (client engine-starting-retry.ts, unchanged):
//       ready replays a READ exactly once, never replays a
//       mutation, blocked stops the poll.

import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  BOOTSTRAP_DEDUPE_KEY,
  BOOTSTRAP_EXPECTS_ACTION,
  BOOTSTRAP_HELPER_PATH,
  dispatchBootstrapTask,
  engineBlockedBody,
  engineIdentifiedFrom,
  fixedBootstrapMessage,
  parseClaimResult,
  parseStateDoc,
  resolveBootstrapState,
  supervisorValidFrom,
  ENGINE_BLOCKED_REASON_DISPATCH_FAILED,
  type AgentBootstrapReport,
  type BootstrapStateDoc,
  type SpawnTaskLike,
} from "../bootstrap.ts";
import {
  withEngineStartingRetry,
  type BootstrapState,
  type EngineStartingResult,
} from "../engine-starting-retry.ts";

let passed = 0;
let failed = 0;
function check(name: string, cond: boolean, detail = "") {
  if (cond) {
    passed++;
    console.log(`ok   ${name}`);
  } else {
    failed++;
    console.log(`FAIL ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

// ---------- real helper runner ----------

function runHelper(
  args: string[],
  env: Record<string, string>,
): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    execFile(
      "python3",
      [process.env.BOOTSTRAP_HELPER_PATH ?? BOOTSTRAP_HELPER_PATH, ...args],
      { env: { ...process.env, ...env }, timeout: 20000 },
      (err, stdout) => {
        if (err) {
          reject(err);
          return;
        }
        try {
          resolve(JSON.parse(stdout.trim()) as Record<string, unknown>);
        } catch {
          reject(new Error(`helper printed non-JSON: ${stdout}`));
        }
      },
    );
  });
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// ---------- (a) real two-process claim concurrency ----------

async function fixtureConcurrency() {
  for (let round = 0; round < 8; round++) {
    const dir = await mkdtemp(join(tmpdir(), "bootstrap-claim-"));
    const env = { BOOTSTRAP_STATE_DIR: dir };
    try {
      // Alternate which Space's source wins the scheduling race;
      // the invariant is identical either way.
      const sources =
        round % 2 === 0
          ? ["channel-analytics", "yt-upload"]
          : ["yt-upload", "channel-analytics"];
      const [a, b] = await Promise.all([
        runHelper(["claim", sources[0] as string], env),
        runHelper(["claim", sources[1] as string], env),
      ]);
      const results = [a, b].map((r) => parseClaimResult(r));
      const claimed = results.filter((r) => r.result === "claimed");
      const coalesced = results.filter((r) => r.result === "coalesced");
      check(
        `concurrency round ${round + 1}: exactly one claimed, one coalesced`,
        claimed.length === 1 && coalesced.length === 1,
        JSON.stringify(results),
      );
      check(
        `concurrency round ${round + 1}: one shared claim_id, UUID-shaped`,
        claimed.length === 1 &&
          coalesced.length === 1 &&
          claimed[0]?.claimId !== null &&
          claimed[0]?.claimId === coalesced[0]?.claimId &&
          UUID_RE.test(claimed[0]?.claimId ?? ""),
        JSON.stringify(results),
      );
      const doc = parseStateDoc(await runHelper(["read"], env));
      check(
        `concurrency round ${round + 1}: state doc holds the winning claim`,
        doc.state === "starting" && doc.claimId === claimed[0]?.claimId,
        JSON.stringify(doc),
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }
}

// ---------- (b) stale-claim rejection + stale starting ----------

async function fixtureStaleClaims() {
  const dir = await mkdtemp(join(tmpdir(), "bootstrap-stale-"));
  const env = { BOOTSTRAP_STATE_DIR: dir };
  try {
    const first = parseClaimResult(
      await runHelper(["claim", "channel-analytics"], env),
    );
    check(
      "stale: first claim wins a UUID claim_id",
      first.result === "claimed" &&
        first.claimId !== null &&
        UUID_RE.test(first.claimId ?? ""),
      JSON.stringify(first),
    );
    const firstId = first.claimId as string;
    const wrongId = "fixture-foreign-claim-id";

    const badPublish = await runHelper(
      ["publish", wrongId, "ready", "started", "0"],
      env,
    );
    check(
      "stale: publish with a foreign claim_id is rejected",
      badPublish.result === "stale_claim",
      JSON.stringify(badPublish),
    );
    const badMark = await runHelper(
      ["mark_blocked", wrongId, "dispatch_failed"],
      env,
    );
    check(
      "stale: mark_blocked with a foreign claim_id is rejected",
      badMark.result === "stale_claim",
      JSON.stringify(badMark),
    );

    // Force the first claim stale (TTL 0) and take a newer claim:
    // the old claim_id must no longer be able to publish or mark.
    const second = parseClaimResult(
      await runHelper(["claim", "yt-upload"], {
        ...env,
        BOOTSTRAP_CLAIM_TTL: "0",
      }),
    );
    check(
      "stale: a newer claim supersedes the first",
      second.result === "claimed" &&
        second.claimId !== null &&
        second.claimId !== firstId,
      JSON.stringify(second),
    );
    const oldPublish = await runHelper(
      ["publish", firstId, "ready", "started", "0"],
      env,
    );
    check(
      "stale: superseded claim cannot publish over the newer recovery",
      oldPublish.result === "stale_claim",
      JSON.stringify(oldPublish),
    );
    const oldMark = await runHelper(
      ["mark_blocked", firstId, "dispatch_failed"],
      env,
    );
    check(
      "stale: superseded claim cannot mark blocked",
      oldMark.result === "stale_claim",
      JSON.stringify(oldMark),
    );
    const doc = parseStateDoc(await runHelper(["read"], env));
    check(
      "stale: state still belongs to the newer claim, untouched",
      doc.state === "starting" && doc.claimId === second.claimId,
      JSON.stringify(doc),
    );
    const goodMark = await runHelper(
      ["mark_blocked", second.claimId as string, "dispatch_failed"],
      env,
    );
    check(
      "stale: the owning claim CAN mark blocked",
      goodMark.result === "marked_blocked",
      JSON.stringify(goodMark),
    );
    const blockedDoc = parseStateDoc(await runHelper(["read"], env));
    check(
      "stale: blocked doc carries the fixed reason",
      blockedDoc.state === "blocked" && blockedDoc.reason === "dispatch_failed",
      JSON.stringify(blockedDoc),
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }

  // A "starting" doc older than the helper TTL reads back blocked.
  const dir2 = await mkdtemp(join(tmpdir(), "bootstrap-timeout-"));
  try {
    const old = new Date(Date.now() - 601_000)
      .toISOString()
      .replace(/\.\d+Z$/, "Z");
    await writeFile(
      join(dir2, "bootstrap-state.json"),
      JSON.stringify({
        state: "starting",
        reason: "dispatch_claimed",
        source: "channel-analytics",
        claim_id: "fixture-stale-claim-id",
        claimed_at: old,
        started_at: old,
        finished_at: null,
        interrupted_jobs: 0,
      }),
    );
    const raw = await runHelper(["read"], { BOOTSTRAP_STATE_DIR: dir2 });
    const doc = parseStateDoc(raw);
    check(
      "stale: old starting doc reads back blocked/bootstrap_timeout (stale)",
      doc.state === "blocked" &&
        doc.reason === "bootstrap_timeout" &&
        doc.stale === true,
      JSON.stringify(raw),
    );
    const resolved = resolveBootstrapState({
      doc,
      supervisorValid: false,
      engineIdentified: false,
      agentReport: null,
    });
    check(
      "stale: resolution of a timed-out claim is terminal blocked",
      resolved.state === "blocked" && resolved.reason === "bootstrap_timeout",
      JSON.stringify(resolved),
    );
    const onDisk = await readFile(join(dir2, "bootstrap-state.json"), "utf8");
    check(
      "stale: the read did not rewrite the doc on disk",
      (JSON.parse(onDisk) as { state?: string }).state === "starting",
    );
  } finally {
    await rm(dir2, { recursive: true, force: true });
  }
}

// ---------- (c) getbootstrapstate semantics ----------

function doc(partial: Partial<BootstrapStateDoc>): BootstrapStateDoc {
  return {
    state: "idle",
    reason: "",
    source: "channel-analytics",
    claimId: null,
    claimedAt: null,
    startedAt: null,
    finishedAt: null,
    interruptedJobs: null,
    stale: false,
    ...partial,
  };
}

function fixtureResolution() {
  // Blocked doc wins even when the engine is fully identified.
  const blocked = resolveBootstrapState({
    doc: doc({ state: "blocked", reason: "engine_running_without_supervisor" }),
    supervisorValid: true,
    engineIdentified: true,
    agentReport: null,
  });
  check(
    "resolve: blocked doc + answering engine -> blocked",
    blocked.state === "blocked" &&
      blocked.reason === "engine_running_without_supervisor",
    JSON.stringify(blocked),
  );

  // Identification truth table (the privileged probes' inputs).
  check(
    "identify: pong + authed 200 + anon 401 -> identified",
    engineIdentifiedFrom({
      pingPong: true,
      statusWithSession: 200,
      statusAnonymous: 401,
    }) === true,
  );
  check(
    "identify: ping ok but anonymous status also 200 -> NOT identified",
    engineIdentifiedFrom({
      pingPong: true,
      statusWithSession: 200,
      statusAnonymous: 200,
    }) === false,
  );
  check(
    "identify: pong + authed probe failed -> NOT identified",
    engineIdentifiedFrom({
      pingPong: true,
      statusWithSession: null,
      statusAnonymous: 401,
    }) === false,
  );
  check(
    "identify: no pong -> NOT identified",
    engineIdentifiedFrom({
      pingPong: false,
      statusWithSession: 200,
      statusAnonymous: 401,
    }) === false,
  );
  check(
    "supervisor: alive + supervisor cmdline -> valid",
    supervisorValidFrom({
      pidAlive: true,
      cmdline: "/bin/bash /x/supervise-native.sh\0",
    }) === true,
  );
  check(
    "supervisor: alive but unrelated cmdline -> invalid",
    supervisorValidFrom({ pidAlive: true, cmdline: "/usr/bin/python3 app.py\0" }) ===
      false,
  );
  check(
    "supervisor: dead pid -> invalid",
    supervisorValidFrom({ pidAlive: false, cmdline: null }) === false,
  );

  // Ping ok, anon 200 (not identified), doc ready -> blocked.
  const anonOk = resolveBootstrapState({
    doc: doc({ state: "ready", reason: "started" }),
    supervisorValid: true,
    engineIdentified: engineIdentifiedFrom({
      pingPong: true,
      statusWithSession: 200,
      statusAnonymous: 200,
    }),
    agentReport: null,
  });
  check(
    "resolve: unidentified engine -> blocked engine_not_identified",
    anonOk.state === "blocked" && anonOk.reason === "engine_not_identified",
    JSON.stringify(anonOk),
  );

  // Supervisor invalid -> not ready even with an identified engine.
  const noSup = resolveBootstrapState({
    doc: doc({ state: "ready", reason: "started" }),
    supervisorValid: false,
    engineIdentified: true,
    agentReport: null,
  });
  check(
    "resolve: supervisor invalid -> not ready (blocked engine_not_identified)",
    noSup.state === "blocked" && noSup.reason === "engine_not_identified",
    JSON.stringify(noSup),
  );

  // Healthy: valid supervisor + identified engine + ready doc.
  const healthy = resolveBootstrapState({
    doc: doc({ state: "ready", reason: "already_running" }),
    supervisorValid: true,
    engineIdentified: true,
    agentReport: null,
  });
  check(
    "resolve: valid + identified + ready doc -> ready with doc reason",
    healthy.state === "ready" && healthy.reason === "already_running",
    JSON.stringify(healthy),
  );
  const healthyNoDoc = resolveBootstrapState({
    doc: doc({ state: "idle" }),
    supervisorValid: true,
    engineIdentified: true,
    agentReport: null,
  });
  check(
    "resolve: valid + identified + no ready doc -> ready already_running",
    healthyNoDoc.state === "ready" &&
      healthyNoDoc.reason === "already_running",
    JSON.stringify(healthyNoDoc),
  );

  // Starting doc while a bootstrap is in flight.
  const starting = resolveBootstrapState({
    doc: doc({ state: "starting", reason: "dispatch_claimed" }),
    supervisorValid: false,
    engineIdentified: false,
    agentReport: null,
  });
  check(
    "resolve: starting doc -> starting",
    starting.state === "starting" && starting.reason === "dispatch_claimed",
    JSON.stringify(starting),
  );

  // Agent report is audit only: a stored "ready" report must not
  // override a live blocked doc, and it rides along untouched.
  const report: AgentBootstrapReport = {
    state: "ready",
    reason: "started",
    reportedAt: "2026-12-02T00:34:32.000Z",
  };
  const audited = resolveBootstrapState({
    doc: doc({ state: "blocked", reason: "auth_not_ready" }),
    supervisorValid: true,
    engineIdentified: true,
    agentReport: report,
  });
  check(
    "resolve: agent report ready + doc blocked -> blocked",
    audited.state === "blocked" && audited.reason === "auth_not_ready",
    JSON.stringify(audited),
  );
  check(
    "resolve: agent report preserved as a separate audit field",
    audited.agentReport?.state === "ready" &&
      audited.agentReport?.reportedAt === report.reportedAt,
    JSON.stringify(audited.agentReport),
  );
}

// ---------- (d) healthy path + action cold-path composition ----------

const ENGINE_STARTING_BODY = JSON.stringify({
  success: false,
  error: "native engine starting",
  engine_starting: true,
});

function isEngineStarting(result: EngineStartingResult): boolean {
  if (result.status !== 503) return false;
  try {
    const parsed: unknown = JSON.parse(result.body);
    return (
      !!parsed &&
      typeof parsed === "object" &&
      (parsed as { engine_starting?: unknown }).engine_starting === true
    );
  } catch {
    return false;
  }
}

function makeFakeSpawn(
  behavior: "ok" | "not_ok" | "throw",
): {
  spawnTask: SpawnTaskLike;
  calls: {
    message: string;
    options: { dedupeKey: string; expectsAction: string };
  }[];
} {
  const calls: {
    message: string;
    options: { dedupeKey: string; expectsAction: string };
  }[] = [];
  const spawnTask: SpawnTaskLike = async (message, options) => {
    calls.push({ message, options });
    if (behavior === "throw") throw new Error("dispatch exploded");
    if (behavior === "not_ok")
      return { ok: false, error: "no agent available" };
    return { ok: true, taskId: "task-fake-1" };
  };
  return { spawnTask, calls };
}

// Mirrors the production composition in actions.ts
// nativeChannelStatsCall: attempt -> on the concrete 503
// engine_starting result ONLY, claim (injected; production runs
// the privileged bootstrapStateClaim op) -> claimed dispatches via
// the production dispatchBootstrapTask with the production
// mark-blocked seam; coalesced dispatches nothing.
async function simulateActionCall(opts: {
  attempt: () => Promise<EngineStartingResult>;
  claim: () => Promise<{ result: string; claimId: string | null }>;
  spawnTask: SpawnTaskLike;
  markBlocked: (claimId: string) => Promise<boolean>;
}): Promise<EngineStartingResult> {
  const result = await opts.attempt();
  if (result.status === 503 && isEngineStarting(result)) {
    let claimId: string | null = null;
    try {
      const claim = await opts.claim();
      if (claim.result === "claimed") claimId = claim.claimId;
    } catch {
      claimId = null;
    }
    if (claimId) {
      const outcome = await dispatchBootstrapTask(
        opts.spawnTask,
        opts.markBlocked,
        claimId,
      );
      if (!outcome.dispatched) {
        return {
          status: 503,
          body: engineBlockedBody(ENGINE_BLOCKED_REASON_DISPATCH_FAILED),
        };
      }
    }
  }
  return result;
}

async function fixtureHealthyAndDispatch() {
  const claimId = "fixture-claim-id";

  // Healthy: the native call succeeds — no claim, no dispatch.
  {
    let claimCalls = 0;
    const spawn = makeFakeSpawn("ok");
    const res = await simulateActionCall({
      attempt: async () => ({ status: 200, body: '{"success":true}' }),
      claim: async () => {
        claimCalls++;
        return { result: "claimed", claimId };
      },
      spawnTask: spawn.spawnTask,
      markBlocked: async () => true,
    });
    check(
      "healthy: native result returned unchanged",
      res.status === 200 && res.body === '{"success":true}',
    );
    check("healthy: ZERO claim calls", claimCalls === 0);
    check("healthy: ZERO dispatches", spawn.calls.length === 0);
  }

  // Cold + coalesced: engine_starting, no dispatch.
  {
    const spawn = makeFakeSpawn("ok");
    const res = await simulateActionCall({
      attempt: async () => ({ status: 503, body: ENGINE_STARTING_BODY }),
      claim: async () => ({ result: "coalesced", claimId }),
      spawnTask: spawn.spawnTask,
      markBlocked: async () => true,
    });
    check(
      "cold+coalesced: engine_starting returned, ZERO dispatches",
      res.status === 503 &&
        isEngineStarting(res) &&
        spawn.calls.length === 0,
      JSON.stringify(res),
    );
  }

  // Cold + claimed + dispatch ok: exactly one dispatch, fixed
  // message with ONLY the claim_id substituted.
  {
    const spawn = makeFakeSpawn("ok");
    const res = await simulateActionCall({
      attempt: async () => ({ status: 503, body: ENGINE_STARTING_BODY }),
      claim: async () => ({ result: "claimed", claimId }),
      spawnTask: spawn.spawnTask,
      markBlocked: async () => true,
    });
    const call = spawn.calls[0];
    check(
      "cold+claimed: exactly one dispatch with fixed key/expectation",
      spawn.calls.length === 1 &&
        call?.options.dedupeKey === BOOTSTRAP_DEDUPE_KEY &&
        call?.options.expectsAction === BOOTSTRAP_EXPECTS_ACTION,
      JSON.stringify(spawn.calls),
    );
    check(
      "cold+claimed: message is the fixed template with only claim_id substituted",
      call?.message === fixedBootstrapMessage(claimId) &&
        (call?.message.includes(
          `bootstrap-native.sh channel-analytics ${claimId}`,
        ) ??
          false) &&
        (call?.message.includes(`claim_id: "${claimId}"`) ?? false),
    );
    check(
      "cold+claimed: engine_starting returned after dispatch",
      res.status === 503 && isEngineStarting(res),
    );
  }

  // Cold + claimed + dispatch failure: claim closed via
  // mark-blocked with the same claim_id; engine_blocked answered.
  {
    const spawn = makeFakeSpawn("not_ok");
    const markedFor: string[] = [];
    const res = await simulateActionCall({
      attempt: async () => ({ status: 503, body: ENGINE_STARTING_BODY }),
      claim: async () => ({ result: "claimed", claimId }),
      spawnTask: spawn.spawnTask,
      markBlocked: async (id) => {
        markedFor.push(id);
        return true;
      },
    });
    const body = JSON.parse(res.body) as {
      engine_blocked?: unknown;
      reason?: unknown;
    };
    check(
      "cold+dispatch-fails: mark-blocked called with the claim_id",
      markedFor.length === 1 && markedFor[0] === claimId,
      JSON.stringify(markedFor),
    );
    check(
      "cold+dispatch-fails: engine_blocked/dispatch_failed answered",
      res.status === 503 &&
        body.engine_blocked === true &&
        body.reason === "dispatch_failed",
      res.body,
    );
  }
}

// ---------- (e) mount flow (unchanged production code) ----------

async function fixtureMountFlow() {
  const noSleep = async () => {};
  let calls = 0;
  const readCall = async (): Promise<EngineStartingResult> => {
    calls++;
    return calls === 1
      ? { status: 503, body: ENGINE_STARTING_BODY }
      : { status: 200, body: '{"success":true}' };
  };
  const readyState = async (): Promise<BootstrapState> => ({
    state: "ready",
    reason: "started",
  });
  const replayed = await withEngineStartingRetry("statistics_get", readCall, {
    getBootstrapState: readyState,
    sleep: noSleep,
    pollIntervalMs: 1,
    pollTimeoutMs: 1000,
  });
  check(
    "mount: ready replays a READ exactly once",
    replayed.status === 200 && calls === 2,
    `calls=${calls}`,
  );

  calls = 0;
  let needsRetry = false;
  const mutationCall = async (): Promise<EngineStartingResult> => {
    calls++;
    return { status: 503, body: ENGINE_STARTING_BODY };
  };
  const mutationResult = await withEngineStartingRetry(
    "statistics_refresh",
    mutationCall,
    {
      getBootstrapState: readyState,
      sleep: noSleep,
      pollIntervalMs: 1,
      pollTimeoutMs: 1000,
      onReadyNeedsRetry: () => {
        needsRetry = true;
      },
    },
  );
  check(
    "mount: a mutation/refresh is NEVER replayed after ready",
    calls === 1 && needsRetry && mutationResult.status === 503,
    `calls=${calls}`,
  );

  let blockedReason = "";
  const blockedResult = await withEngineStartingRetry(
    "statistics_get",
    async () => ({ status: 503, body: ENGINE_STARTING_BODY }),
    {
      getBootstrapState: async () => ({
        state: "blocked",
        reason: "engine_not_identified",
      }),
      sleep: noSleep,
      pollIntervalMs: 1,
      pollTimeoutMs: 1000,
      onBlocked: (r) => {
        blockedReason = r;
      },
    },
  );
  check(
    "mount: blocked stops polling and surfaces the reason",
    blockedResult.status === 503 && blockedReason === "engine_not_identified",
    blockedReason,
  );
}

// ---------- run ----------

await fixtureConcurrency();
await fixtureStaleClaims();
fixtureResolution();
await fixtureHealthyAndDispatch();
await fixtureMountFlow();

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
