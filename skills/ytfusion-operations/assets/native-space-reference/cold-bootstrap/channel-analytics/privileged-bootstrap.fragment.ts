// FRAGMENT — cold-bootstrap sections of server/src/privileged.ts (Channel Analytics adapter).
// Extracted verbatim from the deployed source; instance paths scrubbed to <STATE_DIR>.
// Sections: (1) host-boundary helpers, (2) the bootstrapStateClaim / bootstrapMarkBlocked /
// bootstrapStateGet contracts, (3) the connector's cold signal inside nativeChannelStats,
// (4) the three handlers. The native operation contracts/handlers, the start-and-poll
// refresh machinery, and the egress probe are NOT part of this fragment.

// ---- (1) host-boundary helpers (module level) ----
// ---- cold-bootstrap host boundary (claim-helper patch) ----
//
// Fixed host paths — never from input. The helper, the socket, the
// cookie jar, and the supervisor pid file all live in the one
// native-session state dir.
const BOOTSTRAP_SESSION_DIR =
  "<STATE_DIR>";
const BOOTSTRAP_SOCKET_PATH = `${BOOTSTRAP_SESSION_DIR}/native.sock`;
const BOOTSTRAP_COOKIE_FILE = `${BOOTSTRAP_SESSION_DIR}/cookies.txt`;
const BOOTSTRAP_SUPERVISOR_PID_FILE = `${BOOTSTRAP_SESSION_DIR}/supervisor.pid`;

// Run the fixed host bootstrap helper with FIXED args only and
// parse the one JSON object it prints. No caller-supplied value
// ever reaches the argv: the claim's source is the code constant
// BOOTSTRAP_SOURCE, and mark_blocked's reason is the literal
// "dispatch_failed" at its single call site.
function runBootstrapHelper(
  args: string[],
): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    execFile(
      "python3",
      [BOOTSTRAP_HELPER_PATH, ...args],
      { timeout: 20000, maxBuffer: 256 * 1024 },
      (err, stdout) => {
        if (err) {
          reject(
            new Error(
              `the host bootstrap helper failed: ${err.message
                .split("\n")[0]
                ?.slice(0, 200) ?? "unknown error"}`,
            ),
          );
          return;
        }
        const line =
          stdout.trim().split("\n").filter(Boolean).pop() ?? "";
        try {
          const parsed: unknown = JSON.parse(line);
          if (
            parsed &&
            typeof parsed === "object" &&
            !Array.isArray(parsed)
          ) {
            resolve(parsed as Record<string, unknown>);
            return;
          }
        } catch {
          // Fall through to the unreadable-result error.
        }
        reject(new Error("the host bootstrap helper returned an unreadable result."));
      },
    );
  });
}

// The host session cookie value from the fixed jar (same Netscape
// jar parse the connector uses), or null when no session is
// available. Used only for the bootstrapStateGet identification
// probe; the value never leaves this layer.
async function readHostSessionCookie(): Promise<string | null> {
  let jar: string;
  try {
    jar = await readFile(BOOTSTRAP_COOKIE_FILE, "utf8");
  } catch {
    return null;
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
  return null;
}

// One unauthenticated-or-session GET over the fixed engine socket
// for the identification probes; null on any transport failure.
function udsProbe(
  path: string,
  sessionValue: string | null,
): Promise<{ status: number; body: string } | null> {
  return new Promise((resolve) => {
    let settled = false;
    const done = (v: { status: number; body: string } | null) => {
      if (!settled) {
        settled = true;
        resolve(v);
      }
    };
    const headers: Record<string, string> = {};
    if (sessionValue) headers["Cookie"] = `session=${sessionValue}`;
    const req = httpRequest(
      {
        socketPath: BOOTSTRAP_SOCKET_PATH,
        path,
        method: "GET",
        headers,
        timeout: 4000,
      },
      (res) => {
        const chunks: Buffer[] = [];
        let total = 0;
        res.on("data", (chunk: Buffer) => {
          total += chunk.length;
          if (total <= 4096) chunks.push(chunk);
        });
        res.on("end", () =>
          done({
            status: res.statusCode ?? 0,
            body: Buffer.concat(chunks).toString("utf8"),
          }),
        );
        res.on("error", () => done(null));
      },
    );
    req.on("timeout", () => {
      req.destroy();
      done(null);
    });
    req.on("error", () => done(null));
    req.end();
  });
}

// ---- (2) contracts (inside definePrivilegedContracts) ----

  // Cold-bootstrap claim (fase 4, claim-helper patch): runs the
  // fixed host helper's claim for this Space's fixed source — no
  // caller-supplied anything (no path, no source, no args can
  // cross this boundary). The helper serializes the claim under
  // one OS flock shared by both Spaces: result "claimed" carries
  // the new unique claim_id this Space must dispatch for;
  // "coalesced" carries the existing claim's id and means another
  // claim already owns the recovery (dispatch nothing).
  bootstrapStateClaim: {
    capabilities: ["public_web_read"],
    timeoutMs: 30000,
    request: z.object({}),
    response: z.object({
      result: z.enum(["claimed", "coalesced", "error"]),
      claim_id: z.string().nullable(),
      state: z.string(),
      source: z.string(),
    }),
  },

  // Cold-bootstrap dispatch-failure close (claim-helper patch):
  // runs the fixed host helper's mark_blocked for one claim_id
  // with the reason fixed host-side to dispatch_failed. The helper
  // applies the write only while that exact claim still owns the
  // state; a superseded claim answers "stale_claim" and changes
  // nothing. Internal to the adapter: only the
  // nativeChannelStatsCall action invokes it, after its own
  // bootstrap dispatch failed — it is not part of any
  // client-callable surface.
  bootstrapMarkBlocked: {
    capabilities: ["public_web_read"],
    timeoutMs: 30000,
    request: z.object({
      claim_id: z.string().uuid(),
    }),
    response: z.object({
      result: z.enum(["marked_blocked", "stale_claim", "error"]),
    }),
  },

  // Cold-bootstrap state read (fase 4, claim-helper patch): ONE
  // fixed operation with no caller-supplied anything — it runs the
  // fixed host helper's read (the state doc; a stale "starting"
  // already reads back as blocked/bootstrap_timeout) AND performs
  // the host identification checks: supervisor_valid (the
  // supervisor.pid process is alive and its /proc cmdline is the
  // fixed supervisor script) and engine_identified (socket ping
  // answers pong AND /api/status with the host cookie jar returns
  // 200 AND without cookies returns 401). The getbootstrapstate
  // action resolves the UI state from these facts (a blocked doc
  // wins even over an answering engine; readiness requires BOTH
  // identification booleans). Nothing here claims, writes, or
  // dispatches.
  bootstrapStateGet: {
    capabilities: ["public_web_read"],
    timeoutMs: 30000,
    request: z.object({}),
    response: z.object({
      state: z.string(),
      reason: z.string(),
      source: z.string().nullable(),
      claim_id: z.string().nullable(),
      claimed_at: z.string().nullable(),
      started_at: z.string().nullable(),
      finished_at: z.string().nullable(),
      interrupted_jobs: z.number().nullable(),
      stale: z.boolean(),
      supervisor_valid: z.boolean(),
      engine_identified: z.boolean(),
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

// ---- (3) cold signal (inside the nativeChannelStats handler) ----
    // ---- cold bootstrap signal (fase 4, claim-helper patch) ----
    //
    // On a connection-level failure the engine is cold: answer the
    // concrete 503 engine-starting result. The claim itself is NOT
    // made here — the ACTION layer claims through the fixed
    // bootstrapStateClaim operation (the host helper owns every
    // state read-check-write under its flock) and dispatches the
    // one fixed bootstrap agent task when it wins the claim. This
    // handler never touches the bootstrap state.
    const coldBootstrapResult = async (): Promise<{
      status: number;
      body: string;
    }> => ({ status: 503, body: ENGINE_STARTING_BODY });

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

    // One native request with the cold-bootstrap policy: attempt →
    // on a connection-level failure only, nothing reached native

// ---- (4) handlers (inside definePrivilegedHandlers) ----
  // Cold-bootstrap claim — see the contract comment above. Runs
  // the fixed host helper's claim for this Space's fixed source;
  // the helper's flock makes the claim single-flight across
  // processes and Spaces.
  async bootstrapStateClaim() {
    const claim = parseClaimResult(
      await runBootstrapHelper(["claim", BOOTSTRAP_SOURCE]),
    );
    return {
      result: claim.result,
      claim_id: claim.claimId,
      state: claim.state,
      source: claim.source,
    };
  },

  // Cold-bootstrap dispatch-failure close — see the contract
  // comment above. The reason is the fixed literal dispatch_failed;
  // the helper applies the write only to the matching claim.
  async bootstrapMarkBlocked({ claim_id }: { claim_id: string }) {
    const raw = await runBootstrapHelper([
      "mark_blocked",
      claim_id,
      "dispatch_failed",
    ]);
    const result =
      raw.result === "marked_blocked"
        ? "marked_blocked"
        : raw.result === "stale_claim"
          ? "stale_claim"
          : "error";
    return { result: result as "marked_blocked" | "stale_claim" | "error" };
  },

  // Cold-bootstrap state read + host identification — see the
  // contract comment above. The state doc comes from the fixed
  // host helper's read (which already maps a stale "starting" to
  // blocked/bootstrap_timeout); supervisor_valid and
  // engine_identified come from the fixed host probes below.
  // Reads only: no claim, no state write, no dispatch.
  async bootstrapStateGet() {
    let doc: BootstrapStateDoc;
    try {
      doc = parseStateDoc(await runBootstrapHelper(["read"]));
    } catch {
      doc = parseStateDoc(null);
    }

    // supervisor_valid: supervisor.pid alive AND its cmdline is
    // the fixed supervisor script.
    let pidAlive = false;
    let cmdline: string | null = null;
    try {
      const pid = Number(
        (await readFile(BOOTSTRAP_SUPERVISOR_PID_FILE, "utf8")).trim(),
      );
      if (Number.isInteger(pid) && pid > 0) {
        try {
          process.kill(pid, 0);
          pidAlive = true;
        } catch {
          pidAlive = false;
        }
        if (pidAlive) {
          try {
            cmdline = await readFile(`/proc/${pid}/cmdline`, "utf8");
          } catch {
            cmdline = null;
          }
        }
      }
    } catch {
      // No readable pid file: not a valid supervisor.
    }
    const supervisorValid = supervisorValidFrom({ pidAlive, cmdline });

    // engine_identified: ping pong AND /api/status 200 with the
    // host session AND 401 without it. The status probes run only
    // when the ping answered — a dead socket identifies nothing.
    const ping = await udsProbe("/ping", null);
    const pingPong =
      ping !== null && ping.status === 200 && ping.body.includes("pong");
    let statusWithSession: number | null = null;
    let statusAnonymous: number | null = null;
    if (pingPong) {
      const sessionValue = await readHostSessionCookie();
      if (sessionValue) {
        const authed = await udsProbe("/api/status", sessionValue);
        statusWithSession = authed ? authed.status : null;
      }
      const anon = await udsProbe("/api/status", null);
      statusAnonymous = anon ? anon.status : null;
    }
    const engineIdentified = engineIdentifiedFrom({
      pingPong,
      statusWithSession,
      statusAnonymous,
    });

    return {
      state: doc.state,
      reason: doc.reason,
      source: doc.source,
      claim_id: doc.claimId,
      claimed_at: doc.claimedAt,
      started_at: doc.startedAt,
      finished_at: doc.finishedAt,
      interrupted_jobs: doc.interruptedJobs,
      stale: doc.stale,
      supervisor_valid: supervisorValid,
      engine_identified: engineIdentified,
    };
  },
