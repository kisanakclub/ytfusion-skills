// Error-boundary fixtures (Analytics connector parity pass,
// 2026-12-02) — REAL privileged handler + REAL action, fake UDS.
//
// Proves the nativeChannelStats connector error boundary AFTER
// the patch, WITHOUT touching the production native engine or
// any Google call:
//
//   - Maintained connector/action functions execute against temporary fake UDS
//     and cookie paths. SDK registration and cold-overlay orchestration have
//     separate fixture/deployment proof; no production account is used here.
//
// Assertions, mapped to the brief:
//   invalid args        -> structured 400, ZERO native hits
//   cap exceeded        -> structured 502 naming the cap
//   socket failure      -> structured 502 (mid-response destroy)
//   missing session     -> structured 502 naming the session
//   native 401/403/500  -> status + body verbatim
//   lost response       -> mutation hit the backend EXACTLY once
//                          (no replay at handler or action level)
//   executePrivileged   -> action RETURNS structured 502 with a
//     throw                bounded first line, never throws
//   cold engine         -> concrete 503 engine_starting preserved
//                          (handler and action, claim coalesced,
//                          zero dispatches)
//
// Run: node --experimental-strip-types channel-analytics/fixtures/error-boundary.fixtures.ts
// The temp dir is removed afterwards; nothing outside it is touched.

import { createServer, type Server } from "node:http";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { tmpdir } from "node:os";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");


let passed = 0;
let failed = 0;
const failures: string[] = [];
function check(name: string, cond: boolean, detail = "") {
  if (cond) {
    passed++;
    console.log(`  ok - ${name}`);
  } else {
    failed++;
    failures.push(name);
    console.log(`  FAIL - ${name}${detail ? ` (${detail})` : ""}`);
  }
}

const tmp = join(tmpdir(), `ca-${process.pid}`);
await rm(tmp, { recursive: true, force: true });
await mkdir(tmp, { recursive: true });

const BODY_401 = '{"success":false,"error":"fake native 401: session expired"}';
const BODY_403 = '{"success":false,"error":"fake native 403: guard rejected"}';
const BODY_500 = '{"success":false,"error":"fake native 500: backend exploded"}';
const BODY_STATS = '{"success":true,"channels":[],"last_updated":"2026-12-02T00:00:00Z"}';

type Seen = { method: string; url: string; body: string };
const seen: Seen[] = [];
const hits = (url: string) => seen.filter((s) => s.url === url).length;

let server: Server | null = null;
try {
  // ---- fake native backend on a unix socket ----
  server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      seen.push({
        method: req.method ?? "",
        url: req.url ?? "",
        body: Buffer.concat(chunks).toString("utf8"),
      });
      const sendRaw = (status: number, text: string) => {
        res.writeHead(status, { "Content-Type": "application/json" });
        res.end(text);
      };
      if (req.method === "GET" && req.url === "/api/channel-statistics") {
        sendRaw(200, BODY_STATS);
      } else if (
        req.method === "POST" &&
        req.url === "/api/channel-statistics/detail"
      ) {
        sendRaw(200, '{"success":true,"detail":"fake"}');
      } else if (req.method === "GET" && req.url === "/api/status?operation_type=statistics") {
        sendRaw(401, BODY_401);
      } else if (req.method === "GET" && req.url === "/api/categories") {
        sendRaw(403, BODY_403);
      } else if (req.method === "GET" && req.url === "/api/channel-publishing") {
        sendRaw(500, BODY_500);
      } else if (
        req.method === "POST" &&
        req.url === "/api/channel-statistics/activity"
      ) {
        // Over the operation's 1 MiB cap.
        sendRaw(200, `{"success":true,"pad":"${"x".repeat(1024 * 1024 + 4096)}"}`);
      } else if (
        req.method === "POST" &&
        req.url === "/api/channel-publishing/refresh"
      ) {
        // Lost response on a MUTATION: headers + a partial body
        // go out, then the socket dies. The write may or may not
        // have been applied natively — it must never be replayed.
        res.writeHead(200, { "Content-Type": "application/json" });
        res.write('{"success":true,"partial":');
        res.socket?.destroy();
      } else {
        sendRaw(404, '{"success":false,"error":"fake native: not found"}');
      }
    });
  });
  await new Promise<void>((resolve, reject) => { server!.once("error", reject); server!.listen(join(tmp, "native.sock"), resolve); });

  // ---- fake session cookie jar (Netscape format) ----
  const cookiePath = join(tmp, "cookies.txt");
  await writeFile(
    cookiePath,
    "# Netscape HTTP Cookie File\n127.0.0.1\tFALSE\t/\tFALSE\t1893456000\tsession\tfake-session-value-123\n",
    "utf8",
  );

  // Extract maintained functions. SDK registration and required cold-overlay
  // orchestration are covered by deployed proof and their own fixture.
  const source = await readFile(join(ROOT, "connector/native-channel-stats-connector.ts"), "utf8");
  const start = source.indexOf("  async nativeChannelStats({ operation, args }) {");
  const end = source.indexOf("  async googleEgressProbe()", start);
  if (start < 0 || end < 0) throw new Error("connector boundaries changed");
  const handler = source.slice(start, end)
    .replaceAll("<SOCKET_PATH>", join(tmp, "native.sock"))
    .replaceAll("<COOKIE_JAR>", join(tmp, "cookies.txt"))
    .replaceAll("<STATE_DIR>", tmp)
    .replaceAll("<LAUNCHER_PATH>", "/bin/false");
  const copyPath = join(tmp, "connector-copy.ts");
  await writeFile(copyPath, `
    import { execFile, spawn } from "node:child_process";
    import { readFile, unlink, writeFile } from "node:fs/promises";
    import { request as httpRequest } from "node:http";
    export const handlers = {${handler}};
  `);
  const mod = await import(pathToFileURL(copyPath).href);
  const call = mod.handlers.nativeChannelStats;
  const actions = await readFile(join(ROOT, "connector/action-wrappers.ts"), "utf8");
  const hs = actions.indexOf("function nativeStatsDispatchErrorResult(");
  const he = actions.indexOf("export const NativeChannelStatsActions");
  const as = actions.indexOf("    async handler(");
  const ae = actions.indexOf("  probeGoogleEgress:", as);
  const chunk = actions.slice(as, ae);
  const me = chunk.lastIndexOf("    },");
  if ([hs, he, as, ae, me].some(i => i < 0)) throw new Error("action boundaries changed");
  const actionPath = join(tmp, "action-copy.ts");
  await writeFile(actionPath, `const PrivilegedContracts = {nativeChannelStats:{name:"nativeChannelStats"}};
    ${actions.slice(hs, he)}
    export const Actions = {nativeChannelStatsCall:{${chunk.slice(0, me + 6)}}};
  `);
  const { Actions } = await import(pathToFileURL(actionPath).href);

  const parse = (r: { body: string }) => {
    try {
      return JSON.parse(r.body) as Record<string, unknown>;
    } catch {
      return {} as Record<string, unknown>;
    }
  };

  // ---------- handler level ----------

  // 1) invalid args -> structured 400, ZERO native hits
  let r = await call({
    operation: "statistics_detail",
    args: { channel: 123, period: "30d", section: "overview" },
  });
  check(
    "handler: statistics_detail channel:123 returns structured 400 (no throw)",
    r.status === 400 && parse(r).success === false,
    `status=${r.status} body=${r.body}`,
  );
  check(
    "handler: 400 body names the concrete validator cause (channel)",
    /channel/.test(String(parse(r).error ?? "")),
    r.body,
  );
  r = await call({ operation: "statistics_get", args: { bogus: 1 } });
  check(
    "handler: statistics_get with an arg returns structured 400",
    r.status === 400 && parse(r).success === false,
    `status=${r.status}`,
  );
  r = await call({ operation: "status_get", args: { operation_type: "stream" } });
  check("handler: worker status projection is fixed", r.status === 400, `status=${r.status}`);
  check(
    "handler: no invalid call reached the fake backend",
    seen.length === 0,
    `saw ${seen.length} request(s)`,
  );

  // 2) positive read -> native 200 verbatim
  r = await call({ operation: "statistics_get" });
  check(
    "handler: statistics_get returns native 200 with verbatim body",
    r.status === 200 && r.body === BODY_STATS,
    `status=${r.status} body=${r.body}`,
  );

  // 3) native 401/403/500 -> status + body verbatim
  r = await call({ operation: "status_get" });
  check(
    "handler: statistics worker status uses the fixed GET and preserves native 401",
    r.status === 401 && r.body === BODY_401 &&
      seen.at(-1)?.url === "/api/status?operation_type=statistics",
    `status=${r.status} body=${r.body}`,
  );
  r = await call({ operation: "categories_get" });
  check(
    "handler: native 403 passes through verbatim",
    r.status === 403 && r.body === BODY_403,
    `status=${r.status} body=${r.body}`,
  );
  r = await call({ operation: "publishing_get" });
  check(
    "handler: native 500 passes through verbatim",
    r.status === 500 && r.body === BODY_500,
    `status=${r.status} body=${r.body}`,
  );

  // 4) cap exceeded -> structured 502 naming the cap
  r = await call({
    operation: "statistics_activity",
    args: { channel: "Loyce_Kaiser" },
  });
  check(
    "handler: over-cap response returns structured 502",
    r.status === 502 && parse(r).success === false,
    `status=${r.status} body=${r.body.slice(0, 200)}`,
  );
  check(
    "handler: 502 body names the response cap",
    /cap/.test(String(parse(r).error ?? "")),
    String(parse(r).error ?? ""),
  );

  // 5) lost response on a mutation -> structured 502, EXACTLY one hit
  const refreshHitsBefore = hits("/api/channel-publishing/refresh");
  r = await call({ operation: "publishing_refresh", args: {} });
  check(
    "handler: mid-response socket failure returns structured 502",
    r.status === 502 && parse(r).success === false,
    `status=${r.status} body=${r.body.slice(0, 200)}`,
  );
  check(
    "handler: lost-response mutation was sent EXACTLY once (no replay)",
    hits("/api/channel-publishing/refresh") === refreshHitsBefore + 1,
    `hits=${hits("/api/channel-publishing/refresh") - refreshHitsBefore}`,
  );

  // 6) missing session -> structured 502 naming the session
  await rename(cookiePath, `${cookiePath}.away`);
  const seenBeforeNoSession = seen.length;
  try {
    r = await call({ operation: "statistics_get" });
  } finally {
    await rename(`${cookiePath}.away`, cookiePath);
  }
  check(
    "handler: missing session cookie returns structured 502",
    r.status === 502 && parse(r).success === false,
    `status=${r.status} body=${r.body}`,
  );
  check(
    "handler: 502 body names the missing native session",
    /session/.test(String(parse(r).error ?? "")),
    String(parse(r).error ?? ""),
  );
  check(
    "handler: missing-session call never reached the backend",
    seen.length === seenBeforeNoSession,
  );

  // ---------- action level (REAL nativeChannelStatsCall) ----------

  const actionHandler = Actions.nativeChannelStatsCall.handler as unknown as (
    ctx: unknown,
    args: { operation: string; args?: Record<string, unknown> },
  ) => Promise<{ operation: string; status: number; body: string }>;

  const makeCtx = (
    executePrivileged: (contract: unknown, args: unknown) => Promise<unknown>,
    spawnCalls: unknown[],
  ) => ({
    executePrivileged,
    agent: {
      spawnTask: async (...a: unknown[]) => {
        spawnCalls.push(a);
        return { ok: true, taskId: "fake" };
      },
    },
    db: () => {
      throw new Error("db must not be used by nativeChannelStatsCall");
    },
    invalidateQueries: () => undefined,
  });

  // 7) invalid via the REAL action -> RETURNS 400, never throws,
  //    and the backend is not hit.
  {
    const spawnCalls: unknown[] = [];
    let privilegedCalls = 0;
    const ctx = makeCtx(async (contract, args) => {
      const name = (contract as { name?: string })?.name;
      if (name === "nativeChannelStats") {
        privilegedCalls++;
        return await call(args as { operation: string });
      }
      throw new Error(`unexpected contract ${String(name)}`);
    }, spawnCalls);
    const seenBefore = seen.length;
    const res = await actionHandler(ctx, {
      operation: "statistics_detail",
      args: { channel: 123, period: "30d", section: "overview" },
    });
    check(
      "action: statistics_detail channel:123 RETURNS structured 400 (no throw)",
      res.status === 400 && parse(res).success === false,
      `status=${res.status} body=${res.body}`,
    );
    check(
      "action: 400 body carries the validator's concrete message",
      /channel/.test(String(parse(res).error ?? "")),
      res.body,
    );
    check(
      "action: invalid call produced ZERO native hits",
      seen.length === seenBefore && privilegedCalls === 1,
      `hits=${seen.length - seenBefore} privilegedCalls=${privilegedCalls}`,
    );
  }

  // 8) executePrivileged throws -> action RETURNS bounded 502.
  {
    const spawnCalls: unknown[] = [];
    const ctx = makeCtx(async () => {
      throw new Error(
        "worker exploded on line one\nSECOND LINE MUST NOT LEAK",
      );
    }, spawnCalls);
    const res = await actionHandler(ctx, { operation: "statistics_get" });
    check(
      "action: dispatch failure RETURNS structured 502 (no throw)",
      res.status === 502 && parse(res).success === false,
      `status=${res.status} body=${res.body}`,
    );
    check(
      "action: 502 error is the bounded first line only",
      String(parse(res).error ?? "").includes("worker exploded on line one") &&
        !res.body.includes("SECOND LINE MUST NOT LEAK"),
      res.body,
    );
  }

  {
    const res = await actionHandler(makeCtx(async () => {
      throw new Error("dispatch https://example.invalid/?access_token=private-token Bearer private-bearer session=private-session");
    }, []), {operation:"statistics_get"});
    check("dispatch error redacts URL/token/session material", res.status === 502 &&
      !res.body.includes("private-token") && !res.body.includes("private-bearer") && !res.body.includes("private-session"));
  }

  // 9) lost response via the REAL action -> 502, privileged called
  //    EXACTLY once (the action never replays a mutation).
  {
    const spawnCalls: unknown[] = [];
    let privilegedCalls = 0;
    const ctx = makeCtx(async (contract, args) => {
      const name = (contract as { name?: string })?.name;
      if (name === "nativeChannelStats") {
        privilegedCalls++;
        return await call(args as { operation: string });
      }
      throw new Error(`unexpected contract ${String(name)}`);
    }, spawnCalls);
    const hitsBefore = hits("/api/channel-publishing/refresh");
    const res = await actionHandler(ctx, {
      operation: "publishing_refresh",
      args: {},
    });
    check(
      "action: lost-response mutation RETURNS structured 502",
      res.status === 502 && parse(res).success === false,
      `status=${res.status}`,
    );
    check(
      "action: mutation dispatched EXACTLY once, backend hit EXACTLY once",
      privilegedCalls === 1 &&
        hits("/api/channel-publishing/refresh") === hitsBefore + 1,
      `privilegedCalls=${privilegedCalls} hits=${hits("/api/channel-publishing/refresh") - hitsBefore}`,
    );
  }

  // 10) positive read via the REAL action -> 200 verbatim
  {
    const spawnCalls: unknown[] = [];
    const ctx = makeCtx(async (contract, args) => {
      const name = (contract as { name?: string })?.name;
      if (name === "nativeChannelStats") {
        return await call(args as { operation: string });
      }
      throw new Error(`unexpected contract ${String(name)}`);
    }, spawnCalls);
    const res = await actionHandler(ctx, { operation: "statistics_get" });
    check(
      "action: cached read returns native 200 verbatim",
      res.status === 200 && res.body === BODY_STATS,
      `status=${res.status}`,
    );
  }

  // ---------- cold path preserved (socket gone) ----------
  await new Promise<void>((resolve) => server?.close(() => resolve()));
  server = null;
  await rm(join(tmp, "native.sock"), { force: true });

  // 11) handler: cold engine -> concrete 503 engine_starting,
  //     NOT a 502 and NOT a throw.
  r = await call({ operation: "statistics_get" });
  check(
    "handler: cold engine returns 503 engine_starting (not 502, not throw)",
    r.status === 503 && parse(r).engine_starting === true,
    `status=${r.status} body=${r.body}`,
  );

  // 12) action: cold + coalesced claim -> 503 engine_starting
  //     unchanged, ZERO dispatches.
  {
    const spawnCalls: unknown[] = [];
    const ctx = makeCtx(async (contract, args) => {
      const name = (contract as { name?: string })?.name;
      if (name === "nativeChannelStats") {
        return await call(args as { operation: string });
      }
      if (name === "bootstrapStateClaim") {
        return {
          result: "coalesced",
          claim_id: null,
          state: "starting",
          source: "channel-analytics",
        };
      }
      throw new Error(`unexpected contract ${String(name)}`);
    }, spawnCalls);
    const res = await actionHandler(ctx, { operation: "statistics_get" });
    check(
      "action: cold engine returns 503 engine_starting unchanged",
      res.status === 503 && parse(res).engine_starting === true,
      `status=${res.status} body=${res.body}`,
    );
    check(
      "action: coalesced claim dispatched NOTHING",
      spawnCalls.length === 0,
      `dispatches=${spawnCalls.length}`,
    );
  }
} finally {
  server?.close();
  await rm(tmp, { recursive: true, force: true });
}

console.log(
  `\nerror-boundary-fixture: ${passed} passed, ${failed} failed`,
);
if (failed > 0) {
  console.log(`failures: ${failures.join("; ")}`);
  process.exit(1);
}
