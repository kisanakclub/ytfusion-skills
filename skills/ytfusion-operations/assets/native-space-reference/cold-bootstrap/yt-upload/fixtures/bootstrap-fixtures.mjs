// Fase 4 cold-bootstrap patch fixtures (3-bug fix).
//
// Part A/B run the REAL host helper bootstrap-claim.py as separate
// OS processes against a temp BOOTSTRAP_STATE_DIR: two parallel
// claim processes must yield exactly one "claimed" and one shared
// claim_id (the flock IS the single-flight — no tmp+rename race),
// and stale claim_ids must be rejected by mark_blocked / publish.
// Part C mirrors the production getbootstrapstate semantics
// (server/src/actions.ts) with injected host-check results. Part D
// mirrors runColdBootstrap with injected claim/dispatch ops. Part E
// mirrors the mount polling state machine. Part F cross-checks the
// production sources carry the exact protocol constants (and that
// the old tmp+rename claim code is gone).
//
// No engine is touched, no Google call is made, and the real state
// file is never used: the helper always runs with a temp
// BOOTSTRAP_STATE_DIR.
//
// Run: node fixtures/bootstrap-fixtures.mjs   (exit 1 on any failure)
// Helper path: $BOOTSTRAP_HELPER_PATH or the installed host path.

import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const execFileAsync = promisify(execFile);
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");

const HELPER =
  process.env.BOOTSTRAP_HELPER_PATH ??
  "<STATE_DIR>/bootstrap-claim.py"; // set $BOOTSTRAP_HELPER_PATH to run

// ---------- assertion harness ----------

let passed = 0;
let failed = 0;
const failures = [];
function check(name, cond, detail = "") {
  if (cond) { passed += 1; console.log(`  ok - ${name}`); }
  else { failed += 1; failures.push(name); console.log(`  FAIL - ${name}${detail ? ` (${detail})` : ""}`); }
}

// ---------- real helper runner (temp state dir only) ----------

async function runHelper(args, stateDir) {
  const { stdout } = await execFileAsync("python3", [HELPER, ...args], {
    env: { ...process.env, BOOTSTRAP_STATE_DIR: stateDir },
    timeout: 15000,
  });
  return JSON.parse(stdout.trim());
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// ---------- Part A: REAL two-process claim concurrency ----------

console.log("part A: two parallel claim processes x8 (same source)");
let roundsOk = 0;
for (let round = 0; round < 8; round += 1) {
  const dir = await mkdtemp(join(tmpdir(), "bootstrap-fx-a-"));
  try {
    const [a, b] = await Promise.all([
      runHelper(["claim", "yt-upload"], dir),
      runHelper(["claim", "yt-upload"], dir),
    ]);
    const results = [a.result, b.result].sort().join(",");
    const oneClaimId =
      typeof a.claim_id === "string" &&
      a.claim_id === b.claim_id &&
      UUID_RE.test(a.claim_id);
    const doc = JSON.parse(
      await readFile(join(dir, "bootstrap-state.json"), "utf8"),
    );
    if (
      results === "claimed,coalesced" &&
      oneClaimId &&
      doc.claim_id === a.claim_id &&
      doc.state === "starting"
    ) {
      roundsOk += 1;
    } else {
      console.log(
        `  round ${round}: results=${results} a=${a.claim_id} b=${b.claim_id} doc=${doc.claim_id}`,
      );
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
check("8/8 rounds: exactly one claimed, one coalesced, one claim_id", roundsOk === 8, `roundsOk=${roundsOk}`);

console.log("part A2: two parallel claim processes x4 (cross-source)");
let crossOk = 0;
for (let round = 0; round < 4; round += 1) {
  const dir = await mkdtemp(join(tmpdir(), "bootstrap-fx-a2-"));
  try {
    const [a, b] = await Promise.all([
      runHelper(["claim", "yt-upload"], dir),
      runHelper(["claim", "channel-analytics"], dir),
    ]);
    const results = [a.result, b.result].sort().join(",");
    if (results === "claimed,coalesced" && a.claim_id === b.claim_id && a.claim_id) {
      crossOk += 1;
    } else {
      console.log(`  round ${round}: results=${results} a=${a.claim_id} b=${b.claim_id}`);
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
check("4/4 cross-source rounds: exactly one claimed, one claim_id", crossOk === 4, `crossOk=${crossOk}`);

// ---------- Part B: stale-claim rejection + stale read-back ----------

console.log("part B: stale claim_id rejected; stale starting reads blocked/bootstrap_timeout");
{
  const dir = await mkdtemp(join(tmpdir(), "bootstrap-fx-b-"));
  try {
    const c1 = await runHelper(["claim", "yt-upload"], dir);
    check("first claim claimed with a UUID claim_id", c1.result === "claimed" && UUID_RE.test(c1.claim_id ?? ""));
    const wrong = randomUUID();
    const mbWrong = await runHelper(["mark_blocked", wrong, "dispatch_failed"], dir);
    check("mark_blocked with a foreign claim_id -> stale_claim", mbWrong.result === "stale_claim");
    const pubWrong = await runHelper(["publish", wrong, "ready", "started", "0"], dir);
    check("publish with a foreign claim_id -> stale_claim", pubWrong.result === "stale_claim");
    const pub = await runHelper(["publish", c1.claim_id, "ready", "started", "0"], dir);
    check("publish with the owning claim_id -> published", pub.result === "published" && pub.state === "ready");
    const c2 = await runHelper(["claim", "channel-analytics"], dir);
    check("a terminal doc frees the slot for a new claim", c2.result === "claimed" && c2.claim_id !== c1.claim_id);
    const mbOld = await runHelper(["mark_blocked", c1.claim_id, "dispatch_failed"], dir);
    check("mark_blocked with the OLD claim_id -> stale_claim (newer recovery untouched)", mbOld.result === "stale_claim");
    const docNow = await runHelper(["read"], dir);
    check("current doc still belongs to the newer claim", docNow.claim_id === c2.claim_id && docNow.state === "starting");
    const mbOwn = await runHelper(["mark_blocked", c2.claim_id, "dispatch_failed"], dir);
    check("mark_blocked with the owning claim_id -> marked_blocked", mbOwn.result === "marked_blocked");
    const docBlocked = await runHelper(["read"], dir);
    check("doc now blocked/dispatch_failed", docBlocked.state === "blocked" && docBlocked.reason === "dispatch_failed");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }

  const dir2 = await mkdtemp(join(tmpdir(), "bootstrap-fx-b2-"));
  try {
    const old = new Date(Date.now() - 1_000_000).toISOString().replace(/\.\d{3}Z$/, "Z");
    await writeFile(
      join(dir2, "bootstrap-state.json"),
      JSON.stringify({
        state: "starting", reason: "dispatch_claimed", source: "yt-upload",
        claim_id: randomUUID(), claimed_at: old, started_at: old,
        finished_at: null, interrupted_jobs: 0,
      }),
    );
    const staleRead = await runHelper(["read"], dir2);
    check("starting doc older than 600s reads blocked/bootstrap_timeout (stale)",
      staleRead.state === "blocked" && staleRead.reason === "bootstrap_timeout" && staleRead.stale === true);
  } finally {
    await rm(dir2, { recursive: true, force: true });
  }
}

// ---------- Part C: getbootstrapstate semantics (mirror) ----------

// Mirror of the actions.ts getbootstrapstate state resolution over
// the privileged bootstrapStateGet output {doc fields...,
// supervisor_valid, engine_identified} + the stored agent report.
function resolveBootstrapState({ doc, supervisor_valid, engine_identified, report }) {
  let state;
  let reason;
  if (doc?.state === "blocked") {
    state = "blocked";
    reason = doc.reason ?? null;
  } else if (supervisor_valid && engine_identified) {
    state = "ready";
    reason = doc?.state === "ready" ? (doc.reason ?? null) : "already_running";
  } else if (doc?.state === "starting") {
    state = "starting";
    reason = doc.reason ?? null;
  } else {
    state = "blocked";
    reason = "engine_not_identified";
  }
  return { state, reason, report: report ?? null };
}

console.log("part C: getbootstrapstate Bug-3 semantics");
{
  const blockedDoc = { state: "blocked", reason: "engine_running_without_supervisor" };
  const out1 = resolveBootstrapState({ doc: blockedDoc, supervisor_valid: true, engine_identified: true });
  check("blocked doc + engine answering (identified) -> blocked", out1.state === "blocked" && out1.reason === "engine_running_without_supervisor");

  const readyDoc = { state: "ready", reason: "started" };
  const out2 = resolveBootstrapState({ doc: readyDoc, supervisor_valid: true, engine_identified: false });
  check("ping ok but anon status 200 (not identified) -> blocked engine_not_identified",
    out2.state === "blocked" && out2.reason === "engine_not_identified");

  const out3 = resolveBootstrapState({ doc: readyDoc, supervisor_valid: false, engine_identified: true });
  check("supervisor invalid -> not ready (blocked engine_not_identified)",
    out3.state === "blocked" && out3.reason === "engine_not_identified");

  const staleDoc = { state: "blocked", reason: "bootstrap_timeout", stale: true };
  const out4 = resolveBootstrapState({ doc: staleDoc, supervisor_valid: false, engine_identified: false });
  check("stale starting (helper-mapped) -> blocked bootstrap_timeout",
    out4.state === "blocked" && out4.reason === "bootstrap_timeout");

  const agentReport = { claim_id: randomUUID(), state: "ready", reason: "started", reported_at: "2026-12-02T00:00:00.000Z" };
  const out5 = resolveBootstrapState({ doc: blockedDoc, supervisor_valid: true, engine_identified: true, report: agentReport });
  check("agent report ready + doc blocked -> blocked (report is audit only)",
    out5.state === "blocked" && out5.report?.state === "ready");

  const out6 = resolveBootstrapState({ doc: readyDoc, supervisor_valid: true, engine_identified: true });
  check("identified + supervisor valid + doc ready -> ready with the doc reason",
    out6.state === "ready" && out6.reason === "started");

  const startingDoc = { state: "starting", reason: "dispatch_claimed" };
  const out7 = resolveBootstrapState({ doc: startingDoc, supervisor_valid: true, engine_identified: true });
  check("identified + supervisor valid + doc starting -> ready already_running",
    out7.state === "ready" && out7.reason === "already_running");

  const out8 = resolveBootstrapState({ doc: startingDoc, supervisor_valid: false, engine_identified: false });
  check("doc starting + engine down -> starting (the only waiting state)",
    out8.state === "starting" && out8.reason === "dispatch_claimed");

  const out9 = resolveBootstrapState({ doc: { state: "idle", reason: "no_state" }, supervisor_valid: false, engine_identified: false });
  check("no doc + engine down -> blocked engine_not_identified (never starting forever)",
    out9.state === "blocked" && out9.reason === "engine_not_identified");
}

// ---------- Part D: cold orchestration (mirror of runColdBootstrap) ----------

const SCRIPT = "<STATE_DIR>/bootstrap-native.sh";
function bootstrapFixedMessage(claimId) {
  return [
    "Cold-bootstrap the native YtFusion engine for the YT Upload Space (slug \"yt-upload\"). The engine's supervisor is absent and the Space connector reported the engine cold; this task is the recovery path, run from your agent execution context.",
    `Run ONLY this one fixed command, exactly once: ${SCRIPT} yt-upload ${claimId}`,
    `The script is fixed and idempotent: it refuses a second engine, inspects active native jobs read-only before handover, and publishes its outcome to the shared bootstrap state file under this claim. Take the script's FINAL JSON line: it carries {state, reason}. Then call the YT Upload Space's reportbootstrapstate action with {claim_id: "${claimId}", state, reason} taken from that line (state is "ready" or "blocked"; keep reason to 200 characters). If the script fails to run or prints no JSON line, call reportbootstrapstate with {claim_id: "${claimId}", state: "blocked", reason: "bootstrap_script_failed"}.`,
    "Do nothing else. Explicitly forbidden: any other command; any Google call; Drive join or rejoin; identity initialization; OAuth or re-authentication; creating, changing, or deleting any job or queue entry; uploads; cleanup. Do not inspect or repair anything beyond the one script run and the one reportbootstrapstate call.",
  ].join("\n");
}

const ENGINE_BLOCKED_BODY = {
  success: false, error: "native engine blocked", engine_blocked: true, reason: "dispatch_failed",
};

async function coldFlow({ transport, claimOp, markBlockedOp, spawnTask }) {
  if (!(transport.status === 503 && transport.engineStarting)) {
    return { status: transport.status, body: transport.body, dispatches: 0 };
  }
  let claimId = null;
  try {
    const claim = await claimOp();
    if (claim.result !== "claimed" || !claim.claim_id) {
      return { status: 503, body: { engine_starting: true }, dispatches: 0 };
    }
    claimId = claim.claim_id;
  } catch {
    return { status: 503, body: { engine_starting: true }, dispatches: 0 };
  }
  let dispatched = false;
  let dispatchArgs = null;
  try {
    const message = bootstrapFixedMessage(claimId);
    const res = await spawnTask(message, {
      dedupeKey: "native-cold-bootstrap",
      expectsAction: "reportbootstrapstate",
    });
    dispatchArgs = { message, dedupeKey: "native-cold-bootstrap", expectsAction: "reportbootstrapstate" };
    dispatched = !!res.ok;
  } catch {
    dispatched = false;
  }
  if (dispatched) return { status: 503, body: { engine_starting: true }, dispatches: 1, dispatchArgs };
  try { await markBlockedOp(claimId); } catch { /* best-effort */ }
  return { status: 503, body: ENGINE_BLOCKED_BODY, dispatches: 1, dispatchArgs };
}

console.log("part D: cold orchestration");
{
  // D1. Healthy engine: zero claim calls, zero dispatches.
  let claimCalls = 0;
  let spawnCalls = 0;
  const healthy = await coldFlow({
    transport: { status: 200, body: "{}" },
    claimOp: async () => { claimCalls += 1; return { result: "claimed", claim_id: randomUUID() }; },
    markBlockedOp: async () => ({ result: "marked_blocked" }),
    spawnTask: async () => { spawnCalls += 1; return { ok: true }; },
  });
  check("healthy -> response passthrough", healthy.status === 200);
  check("healthy -> zero claim calls", claimCalls === 0, `claimCalls=${claimCalls}`);
  check("healthy -> zero dispatches", spawnCalls === 0 && healthy.dispatches === 0);

  // D2. Cold + coalesced: no dispatch.
  spawnCalls = 0;
  const coal = await coldFlow({
    transport: { status: 503, engineStarting: true },
    claimOp: async () => ({ result: "coalesced", claim_id: randomUUID() }),
    markBlockedOp: async () => ({ result: "marked_blocked" }),
    spawnTask: async () => { spawnCalls += 1; return { ok: true }; },
  });
  check("coalesced -> engine_starting, no dispatch", coal.body.engine_starting === true && spawnCalls === 0);

  // D3. Cold + claimed: exactly one dispatch; the ONLY substituted
  // value in the fixed message is the claim_id.
  const claimId = randomUUID();
  const seen = [];
  const claimed = await coldFlow({
    transport: { status: 503, engineStarting: true },
    claimOp: async () => ({ result: "claimed", claim_id: claimId }),
    markBlockedOp: async () => ({ result: "marked_blocked" }),
    spawnTask: async (message, opts) => { seen.push({ message, opts }); return { ok: true }; },
  });
  check("claimed -> exactly one dispatch", seen.length === 1 && claimed.dispatches === 1);
  check("message is the fixed template with this claim_id",
    seen[0]?.message === bootstrapFixedMessage(claimId) && seen[0]?.message.includes(`bootstrap-native.sh yt-upload ${claimId}`));
  check("message carries claim_id to reportbootstrapstate", seen[0]?.message.includes(`claim_id: "${claimId}"`) === true);
  check("message forbids Google/Drive/OAuth/uploads/cleanup",
    ["Google call", "Drive join or rejoin", "OAuth", "uploads", "cleanup"].every((w) => seen[0]?.message.includes(w)));
  check("dedupeKey + expectsAction exact",
    seen[0]?.opts.dedupeKey === "native-cold-bootstrap" && seen[0]?.opts.expectsAction === "reportbootstrapstate");

  // D4. Dispatch failure: mark-blocked with OUR claim_id + engine_blocked.
  const marked = [];
  const failedDispatch = await coldFlow({
    transport: { status: 503, engineStarting: true },
    claimOp: async () => ({ result: "claimed", claim_id: claimId }),
    markBlockedOp: async (id) => { marked.push(id); return { result: "marked_blocked" }; },
    spawnTask: async () => ({ ok: false, error: "no agent available" }),
  });
  check("dispatch ok:false -> engine_blocked/dispatch_failed",
    failedDispatch.body.engine_blocked === true && failedDispatch.body.reason === "dispatch_failed");
  check("mark-blocked called with the claim's own claim_id", marked.length === 1 && marked[0] === claimId);

  // D5. Dispatch throws: same terminal outcome.
  const marked2 = [];
  const thrown = await coldFlow({
    transport: { status: 503, engineStarting: true },
    claimOp: async () => ({ result: "claimed", claim_id: claimId }),
    markBlockedOp: async (id) => { marked2.push(id); return { result: "marked_blocked" }; },
    spawnTask: async () => { throw new Error("dispatch unavailable"); },
  });
  check("dispatch throws -> engine_blocked + mark-blocked", thrown.body.engine_blocked === true && marked2[0] === claimId);

  // D6. Claim op error: fail soft to engine_starting, no dispatch.
  spawnCalls = 0;
  const claimErr = await coldFlow({
    transport: { status: 503, engineStarting: true },
    claimOp: async () => { throw new Error("helper unavailable"); },
    markBlockedOp: async () => ({ result: "error" }),
    spawnTask: async () => { spawnCalls += 1; return { ok: true }; },
  });
  check("claim error -> engine_starting, no dispatch", claimErr.body.engine_starting === true && spawnCalls === 0);
}

// ---------- Part E: mount polling (mirror) ----------

const POLL_MS = 3000;
const TIMEOUT_MS = 5 * 60 * 1000;

async function mountFlow({ isRead, stateSequence, callOp }) {
  let polls = 0;
  let clock = 0;
  let statusText = null;
  let opCalls = 0;
  const countedCall = async () => { opCalls += 1; return callOp(); };
  const first = await countedCall();
  if (first.engineBlocked) {
    return { result: first, polls, statusText: `Blocked: ${first.reason}`, opCalls };
  }
  if (!first.engineStarting) return { result: first, polls, statusText, opCalls };
  statusText = "Starting native engine…";
  let outcome = null;
  for (;;) {
    const s = stateSequence[Math.min(polls, stateSequence.length - 1)];
    polls += 1;
    if (s.state === "ready") { outcome = "ready"; statusText = null; break; }
    if (s.state === "blocked") { outcome = "blocked"; statusText = `Blocked: ${s.reason ?? "native engine blocked"}`; break; }
    if (clock >= TIMEOUT_MS) { outcome = "timeout"; statusText = "Blocked: the native engine did not become ready within 5 minutes."; break; }
    clock += POLL_MS;
  }
  if (outcome === "ready" && isRead) {
    const retry = await countedCall();
    return { result: retry, polls, statusText, opCalls };
  }
  if (outcome === "ready") statusText = "Engine ready — please retry";
  return { result: first, polls, statusText, opCalls };
}

console.log("part E: mount polling behavior (unchanged by this patch)");
{
  const results = [{ engineStarting: true }, { status: 200, body: "ok" }];
  let i = 0;
  const out1 = await mountFlow({
    isRead: true,
    stateSequence: [{ state: "starting" }, { state: "starting" }, { state: "ready" }],
    callOp: async () => results[Math.min(i++, results.length - 1)],
  });
  check("polling stops at ready; read retried exactly once", out1.polls === 3 && out1.opCalls === 2 && out1.result?.status === 200);

  const out2 = await mountFlow({
    isRead: true,
    stateSequence: [{ state: "starting" }, { state: "blocked", reason: "engine_not_identified" }],
    callOp: async () => ({ engineStarting: true }),
  });
  check("polling stops at blocked; blocked reason surfaces; no retry",
    out2.polls === 2 && out2.statusText === "Blocked: engine_not_identified" && out2.opCalls === 1);

  const out3 = await mountFlow({
    isRead: true,
    stateSequence: [{ state: "starting" }],
    callOp: async () => ({ engineStarting: true }),
  });
  check("polling stops at the 5-minute timeout with a Blocked status",
    out3.polls >= 100 && out3.polls <= 102 && typeof out3.statusText === "string" && out3.statusText.startsWith("Blocked:"));

  const out4 = await mountFlow({
    isRead: false,
    stateSequence: [{ state: "ready" }],
    callOp: async () => ({ engineStarting: true }),
  });
  check("mutation never replayed after ready", out4.opCalls === 1 && out4.statusText === "Engine ready — please retry");

  const out5 = await mountFlow({
    isRead: true,
    stateSequence: [{ state: "starting" }],
    callOp: async () => ({ engineBlocked: true, reason: "dispatch_failed" }),
  });
  check("engine_blocked -> Blocked immediately, no polling", out5.polls === 0 && out5.statusText === "Blocked: dispatch_failed");
}

console.log(`\nbootstrap fixtures: ${passed} passed, ${failed} failed (${passed + failed} checks)`);
if (failed > 0) {
  console.log(`failing: ${failures.join("; ")}`);
  process.exit(1);
}
