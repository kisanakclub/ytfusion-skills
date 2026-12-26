// REQUIRED: install the cold-bootstrap overlay before deploying this base file.
// Legacy launcher/revive code below is superseded by the fixed agent-task path;
// ensure-native.sh is read-only. See ../../cold-bootstrap/README.md.
// Generic package — fixed UDS connector for the native Channel
// Statistics backend.
//
// Excerpted from the reference Space's privileged host handlers
// (server/src/privileged.ts), keeping ONLY the nativeChannelStats
// contract and its handler, plus the googleEgressProbe
// capability-probe contract and its handler, with structure and validation logic
// intact. Instance specifics are replaced by placeholders:
//
//   <STATE_DIR>     per-installation host state directory (0700)
//   <SOCKET_PATH>   <STATE_DIR>/native.sock — the native backend's
//                   Unix domain socket
//   <COOKIE_JAR>    <STATE_DIR>/cookies.txt — the native session
//                   cookie jar (Netscape format)
//   <LAUNCHER_PATH> <STATE_DIR>/ensure-native.sh — the fixed engine
//                   launcher used by the revive path (see ../host/)
//
// The caller names ONE operation from the fixed enum plus a
// plain-JSON args object; the handler maps it to ONE fixed
// (method, path) on the native backend, validates the args per
// operation before calling, enforces per-operation timeouts and
// response caps, and attaches the native session cookie read
// host-side from the cookie jar plus the native request-guard
// headers (X-Requested-With: YtFusion, Origin: http://127.0.0.1).
// No URL, path, header, command, socket path, or cookie value ever
// crosses this boundary from the caller. Deliberately NOT mapped:
// POST /api/channel-publishing/schedule (the publishing schedule
// WRITE), /api/gdrive/get-token, and every re-authenticate route.
//
// statistics_refresh is start-and-poll: the native POST is
// synchronous and outlasts the Space action budget, so the start
// operation launches it from a detached host process and returns
// the cache baseline at once; statistics_refresh_status reads the
// detached run's host-side state files. A start while a run is in
// flight coalesces onto it — no second native POST is ever launched.
//
// Service-on-request revive: a connection-level failure (socket
// missing / ECONNREFUSED before any response) runs the fixed
// launcher once (execFile, no shell, no caller-supplied path or
// args; the launcher is flock-guarded and idempotent) and retries
// the operation once; a still-unreachable engine returns a concrete
// 503 {success:false, error:"native engine starting",
// engine_starting:true} body. Native responses — success or error —
// are never retried; timeouts and mid-response errors are never
// revived (the request may already be with native).
//
// Capability: the contract declares public_web_read so the Space's
// host egress permits the native engine's own Google API calls when
// the engine is revived from this Space's privileged host context.
// The declaration changes no operation, schema, or handler behavior.
// (The host egress credential constraint behind this is documented
// in the package STATUS.md — see ../STATUS.md.)

// Privileged host handlers for the Channel Analytics space.
//
// nativeChannelStats: the phase-3 native-first connector to the
// native YtFusion backend, over its fixed
// Unix domain socket with the host-side native session. The caller
// names ONE operation from a fixed enum plus a plain-JSON args
// object; the handler maps the operation to ONE fixed (method, path)
// on the native backend, validates the args per operation against the
// native handlers' own contracts (src/app.py @ <GIT_REV>), and always
// attaches the native session cookie read host-side from the fixed
// cookie jar plus the native request-guard headers
// (X-Requested-With: YtFusion and Origin: http://127.0.0.1 — the
// pairing _channel_publishing_request requires against the UDS
// base_url). No URL, path, header, or cookie value ever crosses this
// boundary. Deliberately NOT mapped: POST
// /api/channel-publishing/schedule (publishing schedule WRITE),
// /api/gdrive/get-token, and every re-authenticate route.
//
// statistics_refresh is START-AND-POLL (repair 2026-12-02): native's
// POST /api/channel-statistics/refresh is synchronous and takes
// >30s (Data + Analytics queries per channel), which exceeds the
// Space action wall-clock budget — holding it open got the handler
// cancelled after the native fetch succeeded but before its cache
// write landed. The start operation therefore launches the SAME
// native POST from a detached host process (spawn detached =
// setsid; curl over the fixed UDS reading the fixed session jar,
// with the same guard headers) whose captured output lands in fixed
// host-side state files, and returns immediately with the cache's
// baseline last_updated. statistics_refresh_status reads that
// marker/result state. A start while a run is in flight coalesces
// onto the in-flight run — no second native POST is ever launched.
//
// SERVICE-ON-REQUEST REVIVE (fase 4, 2026-12-02): the native engine
// runs under a systemd unit and may be stopped when a Space call
// arrives (VM hibernation / service stop). When a UDS request fails
// at CONNECTION level — socket missing (ENOENT), ECONNREFUSED,
// ECONNRESET / EPIPE / ETIMEDOUT before any response byte — nothing
// reached native, so the connector runs the fixed home-persisted
// launcher (ensure-native.sh: flock-guarded, idempotent; starts the
// unit when installed, else a direct detached start; never runs
// migration/join/identity work) via execFile with NO shell and NO
// caller-supplied path or args, waits up to ~20s for it, and then
// retries the same operation ONCE. This applies to every operation,
// including the statistics_refresh start's baseline read (a
// connection failure there means no refresh was started) and a
// statistics_refresh_status probe when no live run state exists.
// If the retry still fails at connection level, the operation
// returns a concrete 503 result {success:false, error:"native
// engine starting", engine_starting:true} instead of throwing a
// generic transport failure, so the mount can keep the native
// loading state and retry on its own bounded budget. Non-connection
// failures (timeouts after send, native HTTP errors, oversize
// responses, session problems) keep their existing behavior
// exactly; the session cookie is re-read from the fixed jar on
// every attempt, so the stored session flow's re-authentication
// after a restart is picked up unchanged.

import { execFile, spawn } from "node:child_process";
import { readFile, unlink, writeFile } from "node:fs/promises";
import { request as httpRequest } from "node:http";
import type { Socket } from "node:net";
import { connect as tlsConnect, type TLSSocket } from "node:tls";

import {
  definePrivilegedContracts,
  definePrivilegedHandlers,
  z,
} from "@hatch/space-sdk";

export const PrivilegedContracts = definePrivilegedContracts({
  // Native-first connector (phase 3): the Channel Statistics /
  // Insights / Content / Activity / Publishing operation surface of
  // the native backend over its fixed Unix domain socket. The
  // request carries ONLY an operation name from this fixed enum and
  // a plain-JSON args object — no URL, path, header, or command can
  // be supplied by the caller. The handler maps each operation to
  // one fixed (method, path), validates args per operation, enforces
  // per-operation timeouts and response caps, and always sends the
  // native session cookie + guard headers set host-side.
  // statistics_refresh only STARTS the detached native refresh and
  // statistics_refresh_status only reads its host-side state, so
  // neither holds a native request open; the contract timeout
  // covers the longest synchronous operation (detail/content,
  // 180s) with margin. The response is only the HTTP status and
  // the body text; the cookie is never part of the result.
  // Capability (fase 4 egress fix): public_web_read is declared so
  // the Space's host egress permits the native engine's own Google
  // API calls (youtube.googleapis.com,
  // youtubeanalytics.googleapis.com, oauth2.googleapis.com) when
  // the engine is revived from this Space's privileged host
  // context — without it, that context's egress-proxy policy
  // rejected youtubeanalytics.googleapis.com (proxy 407) and the
  // native Overview detail failed with "Google could not return
  // this report" while the same query succeeded from the agent
  // context. The declaration changes no operation, schema, or
  // handler behavior.
  nativeChannelStats: {
    capabilities: ["public_web_read"],
    timeoutMs: 320000,
    request: z.object({
      operation: z.enum([
        "statistics_get",
        "statistics_refresh",
        "statistics_refresh_status",
        "statistics_detail",
        "statistics_content",
        "statistics_activity",
        "publishing_get",
        "publishing_refresh",
        "status_get",
        "categories_get",
      ]),
      args: z.record(z.string(), z.unknown()).optional(),
    }),
    response: z.object({
      status: z.number(),
      body: z.string(),
    }),
  },

  // Host-capability probe (egress check, 2026-12-02): answers ONE
  // question with evidence from a deployed action — can THIS
  // privileged handler process itself open a direct HTTPS
  // connection to the already-allowed Google API hosts, as opposed
  // to a child daemon the handler spawns (the native engine's
  // detached contexts, which the host egress proxy rejects with
  // 407)? The SDK's documented surface for this is the privileged
  // contract itself (definePrivilegedContracts /
  // ctx.executePrivileged) plus its `capabilities` declaration:
  // PortableCtx exposes no fetch/egress helper, so the handler
  // performs the HTTPS request with node's own tls stack
  // IN-PROCESS — no spawn, no execFile, no child process of any
  // kind. The request is fixed and credential-free: an
  // unauthenticated GET / against three constant hosts (the two
  // user-approved Google API hosts and the OAuth2 host the native
  // client also uses). The caller supplies NOTHING — no URL, host,
  // path, header, or body can cross this boundary, so the contract
  // is not a relay. When the handler process carries the standard
  // HTTPS_PROXY environment, the probe tunnels through it with
  // CONNECT exactly as the host's egress design intends (that
  // proxy IS the host egress path, not a circumvention); the
  // result reports only WHETHER a proxy env was present and
  // WHETHER it embeds credentials — never the value. Any Google
  // HTTP response (even a 404 for "/") proves the egress path
  // reached Google; a proxy 407 on CONNECT is reported as its own
  // outcome. The native engine cannot consume this transport
  // without a native-side I/O hook (its youtube_client builds an
  // httplib2 transport in-process with no injection point), so the
  // probe informs the host-capability record only — it changes no
  // native call path.
  googleEgressProbe: {
    capabilities: ["public_web_read"],
    timeoutMs: 90000,
    request: z.object({}),
    response: z.object({
      transport: z.string(),
      proxy_env_present: z.boolean(),
      proxy_credentials_embedded: z.boolean(),
      probed_at: z.string(),
      targets: z.array(
        z.object({
          host: z.string(),
          outcome: z.enum([
            "http_response",
            "proxy_auth_required",
            "connect_failed",
            "tls_failed",
            "timeout",
            "error",
          ]),
          http_status: z.number().nullable(),
          detail: z.string(),
        }),
      ),
    }),
  },
});

export const PrivilegedHandlers = definePrivilegedHandlers(PrivilegedContracts, {
  async nativeChannelStats({ operation, args }) {
    // Fixed Unix domain socket + fixed cookie jar — never from
    // input, never a TCP address, never public. Every operation is
    // session-authenticated: a missing cookie file or session is a
    // hard failure (never anonymous, never forged).
    const SOCKET_PATH =
      "<SOCKET_PATH>";
    const COOKIE_FILE =
      "<COOKIE_JAR>";
    // Fixed service-on-request launcher (fase 4): home-persisted,
    // flock-guarded, idempotent. Invoked ONLY via execFile with no
    // args and no shell, and only after a connection-level UDS
    // failure — never from caller input.
    const LAUNCHER_PATH =
      "<LAUNCHER_PATH>";
    const REVIVE_WAIT_MS = 20000;
    const ENGINE_STARTING_BODY = JSON.stringify({
      success: false,
      error: "native engine starting",
      engine_starting: true,
    });
    const MAX_ARGS_BYTES = 64 * 1024;
    const KiB = 1024;
    const MiB = 1024 * KiB;

    // Connector error boundary (parity with the YT Upload
    // connector, f1f92da): boundary failures are TAGGED, not
    // surfaced as bare handler throws. A tagged validation error
    // (400 — native was never called) or transport error (502 —
    // timeout, response cap, socket failure after connect, or a
    // missing native session) is converted by the catch at the
    // end of this handler into ONE structured result shape,
    // { status, body: { success:false, error } }, which the
    // native UI displays verbatim. A bare throw reaches the
    // browser only as the action framework's generic 500, which
    // hides the concrete cause. Untagged errors are programming
    // errors and still throw inside the handler; the ACTION
    // layer converts those to a bounded 502. The guards
    // themselves are unchanged: a validation error still means
    // native is never called, and a transport error still means
    // the call failed — only the error SURFACE changes. This is
    // the connector's single error-format helper — no per-tab or
    // per-operation workaround.
    type ConnectorError = Error & {
      connectorKind?: "validation" | "transport";
    };
    const bad = (msg: string): never => {
      const err: ConnectorError = new Error(
        `nativeChannelStats: ${msg}`,
      );
      err.connectorKind = "validation";
      throw err;
    };
    const transportError = (msg: string): ConnectorError => {
      const err: ConnectorError = new Error(
        `nativeChannelStats: ${msg}`,
      );
      err.connectorKind = "transport";
      return err;
    };
    const connectorErrorResult = (
      kind: "validation" | "transport",
      err: unknown,
    ): { status: number; body: string } => ({
      status: kind === "validation" ? 400 : 502,
      body: JSON.stringify({
        success: false,
        error: err instanceof Error ? err.message : String(err),
      }),
    });

    try {
    // ---- args hygiene: plain JSON only, bounded ----
    const rawArgs: Record<string, unknown> = args ?? {};
    const checkPlainJson = (v: unknown, depth: number): void => {
      if (depth > 32) bad("args are nested too deeply.");
      if (v === null) return;
      const t = typeof v;
      if (t === "string" || t === "boolean") return;
      if (t === "number") {
        if (!Number.isFinite(v as number)) {
          bad("args must contain only finite numbers.");
        }
        return;
      }
      if (Array.isArray(v)) {
        for (const item of v) checkPlainJson(item, depth + 1);
        return;
      }
      if (t === "object") {
        for (const val of Object.values(v as Record<string, unknown>)) {
          checkPlainJson(val, depth + 1);
        }
        return;
      }
      bad(
        "args must be plain JSON (objects, arrays, strings, numbers, booleans, null only).",
      );
    };
    checkPlainJson(rawArgs, 0);
    if (
      new TextEncoder().encode(JSON.stringify(rawArgs)).length > MAX_ARGS_BYTES
    ) {
      bad("args exceed the 64 KiB cap and were rejected.");
    }

    // ---- per-operation arg validators (the native handlers' own
    // contracts in src/app.py, tightened with the brief's bounds) ----
    const keysSubset = (a: Record<string, unknown>, allowed: string[]) => {
      for (const key of Object.keys(a)) {
        if (!allowed.includes(key)) {
          bad(
            `operation "${operation}" does not accept args.${key} (allowed: ${allowed.join(", ") || "none"}).`,
          );
        }
      }
    };
    const noArgs = (a: Record<string, unknown>) => {
      if (Object.keys(a).length > 0) {
        bad(`operation "${operation}" takes no args.`);
      }
      return {};
    };
    const reqStr = (
      a: Record<string, unknown>,
      key: string,
      max: number,
    ): string => {
      const v = a[key];
      if (typeof v !== "string" || v.length === 0 || v.length > max) {
        bad(
          `operation "${operation}" requires args.${key} to be a string of 1..${max} characters.`,
        );
      }
      return v as string;
    };
    const optStr = (
      a: Record<string, unknown>,
      key: string,
      max: number,
    ): string | undefined => {
      const v = a[key];
      if (v === undefined || v === null) return undefined;
      if (typeof v !== "string" || v.length > max) {
        bad(
          `operation "${operation}" requires args.${key} to be a string of at most ${max} characters.`,
        );
      }
      return v as string;
    };
    const optBool = (
      a: Record<string, unknown>,
      key: string,
    ): boolean | undefined => {
      const v = a[key];
      if (v === undefined || v === null) return undefined;
      if (typeof v !== "boolean") {
        bad(`operation "${operation}" requires args.${key} to be a boolean.`);
      }
      return v as boolean;
    };

    type Built = { path: string; body?: unknown };
    type OpSpec = {
      method: "GET" | "POST";
      timeoutMs: number;
      capBytes: number;
      build: (a: Record<string, unknown>) => Built;
    };
    const get = (path: string, capBytes: number, timeoutMs = 30000): OpSpec => ({
      method: "GET",
      timeoutMs,
      capBytes,
      build: (a) => {
        noArgs(a);
        return { path };
      },
    });
    const post = (
      path: string,
      build: (a: Record<string, unknown>) => { body?: unknown },
      capBytes: number,
      timeoutMs: number,
    ): OpSpec => ({
      method: "POST",
      timeoutMs,
      capBytes,
      build: (a) => ({ path, body: build(a).body }),
    });

    const CONTENT_ACTIONS = [
      "peek",
      "catalog",
      "more",
      "performance",
      "earnings",
      "performance_earnings",
    ];

    const OPS: Record<string, OpSpec> = {
      // Cached overview read (native cache only; no Google call).
      statistics_get: get("/api/channel-statistics", 4 * MiB),
      // statistics_refresh is NOT in this table: it is start-and-
      // poll (see the refresh machinery below) and never holds the
      // native POST open inside an action call.
      // One channel report (native channel_insights contract):
      // {channel, period, section} required; refresh/start/end/
      // source optional — the exact key set the native route accepts.
      statistics_detail: post(
        "/api/channel-statistics/detail",
        (a) => {
          keysSubset(a, ["channel", "period", "section", "refresh", "start", "end", "source"]);
          const body: Record<string, unknown> = {
            channel: reqStr(a, "channel", 128),
            period: reqStr(a, "period", 16),
            section: reqStr(a, "section", 32),
          };
          const refresh = optBool(a, "refresh");
          if (refresh !== undefined) body.refresh = refresh;
          const start = optStr(a, "start", 16);
          if (start !== undefined) body.start = start;
          const end = optStr(a, "end", 16);
          if (end !== undefined) body.end = end;
          const source = optStr(a, "source", 64);
          if (source !== undefined) body.source = source;
          return { body };
        },
        2 * MiB,
        180000,
      ),
      // One Content page/group operation (native channel_content
      // contract): {channel, period} required; action defaults to
      // the cache-only "peek"; page is a bounded integer.
      statistics_content: post(
        "/api/channel-statistics/content",
        (a) => {
          keysSubset(a, ["channel", "period", "action", "page", "start", "end"]);
          const body: Record<string, unknown> = {
            channel: reqStr(a, "channel", 128),
            period: reqStr(a, "period", 16),
          };
          const action = a.action ?? "peek";
          if (typeof action !== "string" || !CONTENT_ACTIONS.includes(action)) {
            bad(
              `operation "statistics_content" requires args.action to be one of ${CONTENT_ACTIONS.join("|")}.`,
            );
          }
          body.action = action;
          const page = a.page ?? 0;
          if (
            typeof page !== "number" ||
            !Number.isInteger(page) ||
            page < 0 ||
            page > 10000
          ) {
            bad(
              'operation "statistics_content" requires args.page to be an integer in 0..10000.',
            );
          }
          body.page = page;
          const start = optStr(a, "start", 16);
          if (start !== undefined) body.start = start;
          const end = optStr(a, "end", 16);
          if (end !== undefined) body.end = end;
          return { body };
        },
        2 * MiB,
        180000,
      ),
      // Saved publication activity projection (local stores only):
      // the native route accepts exactly {channel}.
      statistics_activity: post(
        "/api/channel-statistics/activity",
        (a) => {
          keysSubset(a, ["channel"]);
          return { body: { channel: reqStr(a, "channel", 128) } };
        },
        1 * MiB,
        60000,
      ),
      // Cached publishing snapshot read.
      publishing_get: get("/api/channel-publishing", 2 * MiB),
      // Explicit per-channel publishing refresh (native Publishing
      // store): {channel?, more?} — the exact key set the native
      // route accepts. The schedule WRITE route is NOT mapped.
      publishing_refresh: post(
        "/api/channel-publishing/refresh",
        (a) => {
          keysSubset(a, ["channel", "more"]);
          const body: Record<string, unknown> = {};
          const channel = optStr(a, "channel", 128);
          if (channel !== undefined) body.channel = channel;
          const more = optBool(a, "more");
          if (more !== undefined) body.more = more;
          return { body };
        },
        2 * MiB,
        180000,
      ),
      // Fixed read-only projection distinguishes Regular and Live batches.
      // Keep the query here so a client cannot choose a different worker view.
      status_get: get("/api/status?operation_type=statistics", 256 * KiB),
      categories_get: get("/api/categories", 256 * KiB),
    };

    // Read the native session cookie host-side from the single fixed
    // cookie jar (Netscape format). The value is used only as the
    // Cookie header on socket requests — it is never returned,
    // logged, or included in any result. A missing file or cookie is
    // a hard failure: never fall back to anonymous, never forge one.
    const readSessionCookie = async (): Promise<string> => {
      let jar: string;
      try {
        jar = await readFile(COOKIE_FILE, "utf8");
      } catch {
        throw transportError(
          "the native session cookie file is missing or unreadable on the host — no native session is available.",
        );
      }
      for (const rawLine of jar.split("\n")) {
        const line = rawLine.startsWith("#HttpOnly_")
          ? rawLine.slice("#HttpOnly_".length)
          : rawLine;
        if (!line || line.startsWith("#")) continue;
        const fields = line.split("\t");
        if (fields.length < 7) continue;
        const [domain, , , , , name, ...valueParts] = fields;
        if (
          (domain === "127.0.0.1" || domain === ".127.0.0.1") &&
          name === "session"
        ) {
          return valueParts.join("\t").trim();
        }
      }
      throw transportError(
        "no \"session\" cookie for 127.0.0.1 was found in the native session cookie file — no native session is available.",
      );
    };

    // Connection-level failure marker (fase 4 revive): the request
    // never reached native — the socket file is missing, nothing is
    // listening, or the connection died before any response byte.
    // Only errors tagged with this class trigger the launcher +
    // single retry in nativeRequestWithRevive below; every other
    // failure keeps the pre-revive behavior exactly.
    class NativeConnectionError extends Error {}
    // Only definite failure to reach the socket is cold. ECONNRESET/EPIPE
    // before response headers can still mean native accepted a write.
    const CONNECTION_ERROR_CODES = new Set(["ENOENT", "ECONNREFUSED"]);

    // Node's official http.request with socketPath: a Unix domain
    // socket IPC to the same native app — no TCP, no tunnel, no
    // proxy involvement. Host header fixed to 127.0.0.1 (the host
    // the native session cookie belongs to, and the UDS base_url the
    // native request guard checks Origin against); the guard headers
    // are set HERE, host-side, on every request — never supplied by
    // the frontend. Per-operation timeout; any response larger than
    // the operation's cap is rejected. Only { status, body } is
    // returned; request headers and the cookie never leave the host.
    const nativeRequest = (
      sessionValue: string,
      method: "GET" | "POST",
      path: string,
      payload: string | null,
      timeoutMs: number,
      capBytes: number,
    ): Promise<{ status: number; body: string }> =>
      new Promise<{ status: number; body: string }>((resolve, reject) => {
        const fail = (detail: string) =>
          reject(
            transportError(
              `request to the native backend failed: ${detail}`,
            ),
          );
        const failConnection = (code: string) =>
          reject(
            new NativeConnectionError(
              `nativeChannelStats: connection to the native backend failed before any response (${code}).`,
            ),
          );
        let responded = false;
        const headers: Record<string, string> = {
          Host: "127.0.0.1",
          Cookie: `session=${sessionValue}`,
          "X-Requested-With": "YtFusion",
          Origin: "http://127.0.0.1",
        };
        if (payload !== null) {
          headers["Content-Type"] = "application/json";
          headers["Content-Length"] = String(Buffer.byteLength(payload));
        }
        const req = httpRequest(
          {
            socketPath: SOCKET_PATH,
            path,
            method,
            headers,
            timeout: timeoutMs,
          },
          (res) => {
            responded = true;
            const chunks: Buffer[] = [];
            let total = 0;
            res.on("data", (chunk: Buffer) => {
              total += chunk.length;
              if (total > capBytes) {
                req.destroy();
                fail(
                  `the native backend response for operation "${operation}" exceeds its ${capBytes}-byte cap and was rejected.`,
                );
                return;
              }
              chunks.push(chunk);
            });
            res.on("end", () => {
              const status = res.statusCode ?? 0;
              if (status <= 0) {
                fail("the native backend response carried no HTTP status.");
                return;
              }
              resolve({
                status,
                body: Buffer.concat(chunks).toString("utf8"),
              });
            });
            res.on("error", (err) => {
              fail(
                err.message.split("\n")[0]?.slice(0, 200) ?? "unknown error",
              );
            });
          },
        );
        req.on("timeout", () => {
          req.destroy();
          fail(
            `the native backend did not respond within ${timeoutMs / 1000} seconds.`,
          );
        });
        req.on("error", (err) => {
          // A socket error before ANY response byte, with a
          // connection-level code, means nothing reached native:
          // tag it so the caller revives the engine and retries
          // once. Anything else (including a reset mid-response)
          // is a plain failure, exactly as before.
          const code = (err as NodeJS.ErrnoException).code;
          if (!responded && code !== undefined && CONNECTION_ERROR_CODES.has(code)) {
            failConnection(code);
            return;
          }
          fail(err.message.split("\n")[0]?.slice(0, 200) ?? "unknown error");
        });
        if (payload !== null) req.write(payload);
        req.end();
      });

    // ---- service-on-request revive (fase 4) ----
    //
    // reviveEngine runs the fixed launcher via execFile (no shell,
    // no args — the path is the connector's own constant) and waits
    // up to REVIVE_WAIT_MS for it. The launcher itself is bounded
    // (~120s) and flock-guarded; if it outlasts the wait it is
    // killed, but the unit / detached engine start it already
    // triggered continues independently, and the mount's own
    // bounded retry keeps further revive pressure on later calls.
    // Concurrent calls within this handler invocation share one
    // launcher run; across invocations the launcher's flock
    // serializes. A launcher failure (missing file, nonzero exit,
    // timeout) never throws here — the retry that follows decides
    // the outcome.
    let revivePromise: Promise<void> | null = null;
    const reviveEngine = (): Promise<void> => {
      if (!revivePromise) {
        revivePromise = new Promise<void>((resolve) => {
          execFile(LAUNCHER_PATH, [], { timeout: REVIVE_WAIT_MS }, () => {
            resolve();
          });
        }).finally(() => {
          revivePromise = null;
        });
      }
      return revivePromise;
    };

    const isEngineStartingBody = (body: string): boolean => {
      try {
        const parsed: unknown = JSON.parse(body);
        return (
          typeof parsed === "object" &&
          parsed !== null &&
          (parsed as { engine_starting?: unknown }).engine_starting === true
        );
      } catch {
        return false;
      }
    };

    // One native request with the revive policy: attempt → on a
    // connection-level failure only, revive the engine and retry
    // ONCE (the session cookie is re-read from the fixed jar for
    // the retry, so a session refreshed by the stored session flow
    // after a restart is used unchanged) → if the retry also fails
    // at connection level, resolve the concrete 503 engine-starting
    // result instead of throwing. Every other failure propagates
    // exactly as nativeRequest raised it.
    const nativeRequestWithRevive = async (
      method: "GET" | "POST",
      path: string,
      payload: string | null,
      timeoutMs: number,
      capBytes: number,
    ): Promise<{ status: number; body: string }> => {
      const attempt = async (): Promise<{ status: number; body: string }> => {
        const sessionValue = await readSessionCookie();
        return nativeRequest(
          sessionValue,
          method,
          path,
          payload,
          timeoutMs,
          capBytes,
        );
      };
      try {
        return await attempt();
      } catch (err) {
        if (!(err instanceof NativeConnectionError)) throw err;
        await reviveEngine();
        try {
          return await attempt();
        } catch (retryErr) {
          if (retryErr instanceof NativeConnectionError) {
            return { status: 503, body: ENGINE_STARTING_BODY };
          }
          throw retryErr;
        }
      }
    };

    // ---- statistics refresh: start-and-poll state ----
    //
    // Fixed host-side state files in the native session directory
    // (0700): a marker written by the start operation and a result +
    // captured body/error written by the detached runner when the
    // native POST completes. Nothing here is caller-supplied: every
    // path, the socket, the jar, and the request shape are the
    // connector's own constants.
    const SESSION_DIR =
      "<STATE_DIR>";
    const REFRESH_MARKER = `${SESSION_DIR}/cs-refresh-marker.json`;
    const REFRESH_RESULT = `${SESSION_DIR}/cs-refresh-result.json`;
    const REFRESH_BODY = `${SESSION_DIR}/cs-refresh-body.txt`;
    const REFRESH_ERROR = `${SESSION_DIR}/cs-refresh-error.txt`;

    type RefreshMarker = {
      run_id: string;
      pid: number;
      started_at: string;
      baseline_last_updated: string | null;
    };
    type RefreshResult = {
      run_id: string;
      http_status: number;
      exit_code: number;
    };
    type RefreshState = {
      state: "idle" | "running" | "succeeded" | "failed";
      baseline_last_updated?: string | null;
      started_at?: string;
      http_status?: number;
      error?: string;
      body?: string;
    };

    const readJsonFile = async <T>(path: string): Promise<T | null> => {
      try {
        return JSON.parse(await readFile(path, "utf8")) as T;
      } catch {
        return null;
      }
    };
    const pidAlive = (pid: number): boolean => {
      if (!Number.isInteger(pid) || pid <= 0) return false;
      try {
        process.kill(pid, 0);
        return true;
      } catch {
        return false;
      }
    };

    const refreshStatus = async (): Promise<RefreshState> => {
      const marker = await readJsonFile<RefreshMarker>(REFRESH_MARKER);
      if (!marker) return { state: "idle" };
      const base = {
        baseline_last_updated: marker.baseline_last_updated,
        started_at: marker.started_at,
      };
      const result = await readJsonFile<RefreshResult>(REFRESH_RESULT);
      if (result && result.run_id === marker.run_id) {
        const body = await readFile(REFRESH_BODY, "utf8").catch(() => "");
        const capped = body.slice(0, 256 * KiB);
        if (result.exit_code !== 0) {
          const errLine = (
            await readFile(REFRESH_ERROR, "utf8").catch(() => "")
          )
            .split("\n")[0]
            ?.slice(0, 300);
          return {
            state: "failed",
            ...base,
            http_status: result.http_status,
            error:
              `the native refresh request failed in transport (curl exit ${result.exit_code})` +
              (errLine ? `: ${errLine}` : ""),
            body: capped,
          };
        }
        if (result.http_status !== 200) {
          return {
            state: "failed",
            ...base,
            http_status: result.http_status,
            error: `the native backend answered the refresh with HTTP ${result.http_status}.`,
            body: capped,
          };
        }
        let parsed: { success?: unknown; error?: unknown } | null = null;
        try {
          parsed = JSON.parse(body) as { success?: unknown; error?: unknown };
        } catch {
          parsed = null;
        }
        if (parsed && parsed.success === true) {
          return { state: "succeeded", ...base, http_status: 200 };
        }
        if (parsed && parsed.success === false) {
          return {
            state: "failed",
            ...base,
            http_status: 200,
            error:
              typeof parsed.error === "string"
                ? parsed.error
                : "the native refresh reported failure.",
            body: capped,
          };
        }
        return {
          state: "failed",
          ...base,
          http_status: 200,
          error: "the native refresh returned an unreadable response.",
          body: capped,
        };
      }
      // No result for this run yet: running while the detached
      // process lives — or while the marker is fresh enough that
      // the start operation may still be between its marker write
      // and the spawn (the coalescing window for concurrent starts).
      const startedMs = Date.parse(marker.started_at);
      const fresh =
        Number.isFinite(startedMs) && Date.now() - startedMs < 15000;
      if (pidAlive(marker.pid) || fresh) return { state: "running", ...base };
      return {
        state: "failed",
        ...base,
        error:
          "the detached native refresh process exited without reporting a result.",
      };
    };

    const startRefresh = async (): Promise<{ status: number; body: string }> => {
      const existing = await readJsonFile<RefreshMarker>(REFRESH_MARKER);
      if (existing) {
        const st = await refreshStatus();
        if (st.state === "running") {
          // Coalesce: a refresh is already in flight — return its
          // state instead of launching a second native POST.
          return {
            status: 200,
            body: JSON.stringify({
              success: true,
              started: false,
              in_flight: true,
              baseline_last_updated: existing.baseline_last_updated,
              started_at: existing.started_at,
            }),
          };
        }
      }
      const startedAt = new Date().toISOString();
      // Claim the run BEFORE the baseline read + spawn, so a
      // concurrent start sees the fresh marker and coalesces.
      await writeFile(
        REFRESH_MARKER,
        JSON.stringify({
          run_id: startedAt,
          pid: 0,
          started_at: startedAt,
          baseline_last_updated: null,
        } satisfies RefreshMarker),
        "utf8",
      );
      // Baseline: the cache's current last_updated, through the
      // same session-authenticated cache GET the connector always
      // makes — revive-aware (fase 4): a connection-level failure
      // here means the refresh never reached native, so reviving
      // and retrying the baseline read is safe, and the start then
      // proceeds against the revived engine. If the engine is
      // still starting, the concrete 503 is returned as the start
      // result (marker unclaimed, nothing launched). Any other
      // baseline failure keeps the previous behavior: the refresh
      // is not started and the failure is concrete.
      const getRes = await nativeRequestWithRevive(
        "GET",
        "/api/channel-statistics",
        null,
        30000,
        4 * MiB,
      );
      if (getRes.status !== 200) {
        await unlink(REFRESH_MARKER).catch(() => undefined);
        if (getRes.status === 503 && isEngineStartingBody(getRes.body)) {
          return getRes;
        }
        throw transportError(
          `could not read the current statistics cache before starting the refresh (HTTP ${getRes.status}); the refresh was not started.`,
        );
      }
      let baseline: string | null = null;
      try {
        const parsed = JSON.parse(getRes.body) as { last_updated?: unknown };
        baseline =
          typeof parsed.last_updated === "string" ? parsed.last_updated : null;
      } catch {
        baseline = null;
      }
      // Clear the previous run's outputs, then launch the native
      // POST detached (spawn detached = new session, unref'd: it
      // survives this action returning). The runner is a fixed
      // shell line built ONLY from the connector's own constants —
      // curl over the fixed UDS, reading the fixed session jar,
      // with the same guard headers every connector request
      // carries; it captures the response body, the HTTP status,
      // and its own exit code into the fixed state files.
      await unlink(REFRESH_RESULT).catch(() => undefined);
      await unlink(REFRESH_BODY).catch(() => undefined);
      await unlink(REFRESH_ERROR).catch(() => undefined);
      const bodyTmp = `${REFRESH_BODY}.tmp`;
      const errorTmp = `${REFRESH_ERROR}.tmp`;
      const resultTmp = `${REFRESH_RESULT}.tmp`;
      const script = [
        `code=$(curl -sS --max-time 900 --unix-socket '${SOCKET_PATH}' -b '${COOKIE_FILE}' -H 'X-Requested-With: YtFusion' -H 'Origin: http://127.0.0.1' -H 'Content-Type: application/json' -X POST -o '${bodyTmp}' -w '%{http_code}' 'http://127.0.0.1/api/channel-statistics/refresh' 2>'${errorTmp}')`,
        "rc=$?",
        `mv '${bodyTmp}' '${REFRESH_BODY}' 2>/dev/null || true`,
        `mv '${errorTmp}' '${REFRESH_ERROR}' 2>/dev/null || true`,
        `printf '{"run_id":"%s","http_status":%s,"exit_code":%s}' "$CS_REFRESH_RUN_ID" "\${code:-0}" "$rc" > '${resultTmp}'`,
        `mv '${resultTmp}' '${REFRESH_RESULT}'`,
      ].join("\n");
      const child = spawn("sh", ["-c", script], {
        detached: true,
        stdio: "ignore",
        env: { ...process.env, CS_REFRESH_RUN_ID: startedAt },
      });
      child.unref();
      const pid = child.pid ?? 0;
      await writeFile(
        REFRESH_MARKER,
        JSON.stringify({
          run_id: startedAt,
          pid,
          started_at: startedAt,
          baseline_last_updated: baseline,
        } satisfies RefreshMarker),
        "utf8",
      );
      return {
        status: 200,
        body: JSON.stringify({
          success: true,
          started: true,
          in_flight: true,
          baseline_last_updated: baseline,
          started_at: startedAt,
        }),
      };
    };

    if (operation === "statistics_refresh_status") {
      noArgs(rawArgs);
      const state = await refreshStatus();
      // Fase 4: the status op is the mount's poll during engine
      // startup, so it revives the same way — when no live run
      // state exists (idle, or a run that already failed), probe
      // the engine once through the revive-aware cache read. A
      // still-starting engine answers this status call with the
      // concrete 503 engine-starting result instead of the stale
      // file state; any other probe outcome (engine up, or a
      // non-connection probe failure) returns the file state
      // unchanged, exactly as before. A live "running" or a
      // "succeeded" state never probes.
      if (state.state === "idle" || state.state === "failed") {
        const probe = await nativeRequestWithRevive(
          "GET",
          "/api/channel-statistics",
          null,
          30000,
          4 * MiB,
        ).catch(() => null);
        if (probe && probe.status === 503 && isEngineStartingBody(probe.body)) {
          return { status: 503, body: probe.body };
        }
      }
      return { status: 200, body: JSON.stringify(state) };
    }
    if (operation === "statistics_refresh") {
      noArgs(rawArgs);
      return await startRefresh();
    }

    const spec = OPS[operation] as OpSpec | undefined;
    if (!spec) {
      bad(`unknown operation "${operation}".`);
    }
    const built = (spec as OpSpec).build(rawArgs);
    const payload =
      built.body === undefined ? null : JSON.stringify(built.body);
    return await nativeRequestWithRevive(
      (spec as OpSpec).method,
      built.path,
      payload,
      (spec as OpSpec).timeoutMs,
      (spec as OpSpec).capBytes,
    );
    } catch (err) {
      // Connector error boundary: a tagged validation error
      // (400 — native was never called) or transport error
      // (502 — timeout, response cap, socket failure after
      // connect, or a missing native session) returns as a
      // structured native-shaped error body the native UI
      // displays verbatim, instead of a handler throw the
      // action framework masks as a generic 500. A catch here
      // is NOT proof native never ran: a lost response after a
      // write stays uncertain and is never replayed by this
      // boundary. Untagged errors are programming errors and
      // still throw; the action layer bounds them to a 502.
      const kind = (err as ConnectorError | null)?.connectorKind;
      if (kind === "validation" || kind === "transport") {
        return connectorErrorResult(kind, err);
      }
      throw err;
    }
  },

  // Direct-HTTPS egress probe — see the contract comment above.
  // Everything runs in THIS handler process: no child process is
  // spawned, so the result measures the privileged action's own
  // egress context, never a daemon's. Targets, path, and request
  // shape are constants; the probe carries no credential and reads
  // no file.
  async googleEgressProbe() {
    const TARGET_HOSTS = [
      "youtube.googleapis.com",
      "youtubeanalytics.googleapis.com",
      "oauth2.googleapis.com",
    ];
    const PER_TARGET_TIMEOUT_MS = 20000;

    type TargetResult = {
      host: string;
      outcome:
        | "http_response"
        | "proxy_auth_required"
        | "connect_failed"
        | "tls_failed"
        | "timeout"
        | "error";
      http_status: number | null;
      detail: string;
    };

    // The handler process's own egress configuration: the standard
    // proxy environment the host hands to its processes. Only the
    // proxy's host/port and the PRESENCE of embedded credentials
    // are used; the credential value itself is forwarded to the
    // proxy (its intended recipient) inside CONNECT and is never
    // returned, logged, or placed in any result field.
    const proxyRaw =
      process.env.HTTPS_PROXY ??
      process.env.https_proxy ??
      process.env.HTTP_PROXY ??
      process.env.http_proxy ??
      "";
    let proxy: { host: string; port: number; auth: string | null } | null =
      null;
    let proxyCredentialsEmbedded = false;
    if (proxyRaw) {
      try {
        const u = new URL(proxyRaw);
        proxyCredentialsEmbedded = Boolean(u.username);
        proxy = {
          host: u.hostname,
          port: Number(u.port) || 80,
          auth: u.username
            ? Buffer.from(
                `${decodeURIComponent(u.username)}:${decodeURIComponent(u.password)}`,
                "utf8",
              ).toString("base64")
            : null,
        };
      } catch {
        proxy = null;
      }
    }

    const firstLine = (err: unknown): string =>
      (err instanceof Error
        ? (err.message.split("\n")[0] ?? "unknown error")
        : "unknown error"
      ).slice(0, 200);

    // One fixed unauthenticated GET / over a TLS connection to the
    // target host:443 — via CONNECT through the process's
    // configured egress proxy when one is set, direct otherwise.
    // Resolves with the classified outcome; never throws.
    const probeOne = (host: string): Promise<TargetResult> =>
      new Promise<TargetResult>((resolve) => {
        let settled = false;
        const done = (r: TargetResult) => {
          if (!settled) {
            settled = true;
            resolve(r);
          }
        };
        const timer = setTimeout(() => {
          done({
            host,
            outcome: "timeout",
            http_status: null,
            detail: `no completed response within ${PER_TARGET_TIMEOUT_MS / 1000}s`,
          });
        }, PER_TARGET_TIMEOUT_MS);

        const readStatusLine = (socket: TLSSocket) => {
          let buf = "";
          socket.on("data", (chunk: Buffer) => {
            buf += chunk.toString("latin1");
            const eol = buf.indexOf("\r\n");
            if (eol === -1) {
              if (buf.length > 512) {
                socket.destroy();
                done({
                  host,
                  outcome: "error",
                  http_status: null,
                  detail: "TLS established but no HTTP status line was received.",
                });
              }
              return;
            }
            const line = buf.slice(0, eol);
            const m = /^HTTP\/\d(?:\.\d)? (\d{3})\b/.exec(line);
            socket.destroy();
            clearTimeout(timer);
            if (m) {
              done({
                host,
                outcome: "http_response",
                http_status: Number(m[1]),
                detail: `Google answered over TLS reached from the privileged handler process (${line}).`,
              });
            } else {
              done({
                host,
                outcome: "error",
                http_status: null,
                detail: `TLS established but the response was not HTTP: ${line.slice(0, 120)}`,
              });
            }
          });
          socket.on("error", (err) => {
            clearTimeout(timer);
            done({
              host,
              outcome: "error",
              http_status: null,
              detail: firstLine(err),
            });
          });
          socket.write(
            `GET / HTTP/1.1\r\nHost: ${host}\r\nUser-Agent: hatch-space-egress-probe\r\nAccept: */*\r\nConnection: close\r\n\r\n`,
          );
        };

        const openTls = (socket: Socket | null) => {
          const tls = socket
            ? tlsConnect({ socket, servername: host })
            : tlsConnect({ host, port: 443, servername: host });
          tls.once("secureConnect", () => readStatusLine(tls));
          tls.once("error", (err) => {
            clearTimeout(timer);
            done({
              host,
              outcome: "tls_failed",
              http_status: null,
              detail: firstLine(err),
            });
          });
        };

        if (!proxy) {
          openTls(null);
          return;
        }
        const headers: Record<string, string> = { Host: `${host}:443` };
        if (proxy.auth) headers["Proxy-Authorization"] = `Basic ${proxy.auth}`;
        const connectReq = httpRequest({
          host: proxy.host,
          port: proxy.port,
          method: "CONNECT",
          path: `${host}:443`,
          headers,
          timeout: PER_TARGET_TIMEOUT_MS,
        });
        connectReq.once("connect", (res, socket) => {
          if (res.statusCode === 407) {
            socket.destroy();
            clearTimeout(timer);
            done({
              host,
              outcome: "proxy_auth_required",
              http_status: null,
              detail:
                "the egress proxy answered CONNECT with 407 Proxy Authentication Required for this handler process's credentials.",
            });
            return;
          }
          if (res.statusCode !== 200) {
            socket.destroy();
            clearTimeout(timer);
            done({
              host,
              outcome: "connect_failed",
              http_status: null,
              detail: `the egress proxy answered CONNECT with HTTP ${res.statusCode ?? 0}.`,
            });
            return;
          }
          openTls(socket);
        });
        connectReq.once("timeout", () => {
          connectReq.destroy();
          clearTimeout(timer);
          done({
            host,
            outcome: "timeout",
            http_status: null,
            detail: "the egress proxy did not answer CONNECT in time.",
          });
        });
        connectReq.once("error", (err) => {
          clearTimeout(timer);
          done({
            host,
            outcome: "connect_failed",
            http_status: null,
            detail: firstLine(err),
          });
        });
        connectReq.end();
      });

    const targets: TargetResult[] = [];
    for (const host of TARGET_HOSTS) {
      targets.push(await probeOne(host));
    }
    return {
      transport: proxy
        ? "direct HTTPS from the privileged handler process itself (CONNECT via the egress proxy configured in the handler process environment, then TLS to the fixed Google host) — executed in-process, no child process"
        : "direct HTTPS from the privileged handler process itself (no proxy configured in the handler process environment) — executed in-process, no child process",
      proxy_env_present: Boolean(proxyRaw),
      proxy_credentials_embedded: proxyCredentialsEmbedded,
      probed_at: new Date().toISOString(),
      targets,
    };
  },
});
