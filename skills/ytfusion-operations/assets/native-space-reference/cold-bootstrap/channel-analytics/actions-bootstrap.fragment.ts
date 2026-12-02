// FRAGMENT — cold-bootstrap sections of server/src/actions.ts (Channel Analytics adapter).
// Extracted verbatim from the deployed source. Sections: (1) the engine_starting body
// check, (2) nativeChannelStatsCall (the connector action incl. its claim/dispatch cold
// path), (3) getbootstrapstate, (4) reportbootstrapstate. All other actions and every
// legacy store action are NOT part of this fragment.

// The native Channel Statistics connector's single error-format
// helper for the ACTION layer (parity with the YT Upload
// connector): a dispatch-level executePrivileged failure — or an
// untagged handler programming error that escaped the privileged
// boundary — becomes a structured 502 result in the native
// response shape, never an action throw (a throw reaches the
// browser only as the framework's generic 500). The detail is
// the error's bounded first line only (300 chars): no token,
// session, or credential-bearing URL should be included by connector
// failure sites. This catch cannot prove native did not run, and
// the call is never replayed — a lost write response stays
// uncertain.
function nativeStatsDispatchErrorResult(
  operation: string,
  err: unknown,
): { operation: string; status: number; body: string } {
  const detail =
    err instanceof Error
      ? (err.message.split("\n")[0] ?? "unknown error")
          .replace(/https?:\/\/[^\s"'<>]+/gi, "[URL]")
          .replace(/\bBearer\s+[^\s,;]+/gi, "Bearer [redacted]")
          .replace(/((?:access_token|refresh_token|client_secret|cookie|session)\s*[:=]\s*)[^\s,;]+/gi, "$1[redacted]")
          .slice(0, 300)
      : "unknown error";
  return {
    operation,
    status: 502,
    body: JSON.stringify({
      success: false,
      error: `Native connector call ${operation} failed: ${detail}`,
    }),
  };
}

// ---- (1) module-level helper ----
// True only for the connector's concrete cold-engine result
// (503 + engine_starting flag): the one result that enters the
// cold-bootstrap claim path in nativeChannelStatsCall.
function isEngineStartingBody(body: string): boolean {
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
}

// ---- (2)-(4) actions (inside the Actions map) ----
  nativeChannelStatsCall: defineAction({
    description:
      "Phase-3 native-first connector: one thin call to the native YtFusion backend's Channel Statistics / Insights / Content / Activity / Publishing surface over its private Unix socket, through the typed privileged nativeChannelStats contract only. The caller names one operation from the contract's fixed enum plus a plain-JSON args object; the contract maps it to one fixed native endpoint, validates the args against the native handler's own contract, and attaches the host-side native session plus the native request-guard headers. Returns the operation name plus the native HTTP status and body text. statistics_refresh is start-and-poll: it starts the native overview refresh in a detached host process and returns the cache baseline at once (a start while one is in flight coalesces onto it), and statistics_refresh_status reads that detached run's host-side state — the native POST itself never sits open inside an action call. Fase 4 cold bootstrap (claim-helper patch): a connection-level socket failure (nothing reached native) makes the contract return a concrete 503 engine_starting result; this action then claims through the privileged bootstrapStateClaim operation — the single host helper bootstrap-claim.py owns every bootstrap-state read-check-write under one OS flock with unique claim_id UUIDs, so the claim is single-flight across processes and Spaces. Coalesced means another claim owns the recovery and nothing is dispatched; claimed means this action dispatches ONE background agent task with a fixed message whose only substituted value is that claim_id (dedupeKey native-cold-bootstrap, expectsAction reportbootstrapstate), instructing the agent to run only the fixed host bootstrap script with the claim_id and report its final JSON line back. A failed dispatch is closed through the privileged bootstrapMarkBlocked operation (reason fixed to dispatch_failed, applied only to the matching claim) and the operation returns a 503 engine_blocked result. The healthy path never claims and never dispatches. The publishing schedule WRITE route, the Drive token endpoint, and every re-authenticate route are deliberately not mapped. No second collector, and no session cookie or secret is ever part of the result.",
    privileged: [
      PrivilegedContracts.nativeChannelStats,
      PrivilegedContracts.bootstrapStateClaim,
      PrivilegedContracts.bootstrapMarkBlocked,
    ],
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
      operation: z.string(),
      status: z.number(),
      body: z.string(),
    }),
    async handler(
      ctx,
      args,
    ): Promise<{ operation: string; status: number; body: string }> {
      let result: PrivilegedResponse<
        typeof PrivilegedContracts.nativeChannelStats
      >;
      try {
        result = await ctx.executePrivileged(
          PrivilegedContracts.nativeChannelStats,
          { operation: args.operation, args: args.args },
        );
      } catch (err) {
        // Dispatch-level connector failure (privileged worker
        // unavailable, contract mismatch, worker timeout) or an
        // untagged handler programming error: return it as a
        // structured 502 body naming the concrete failure via
        // the connector's single error-format helper, never as
        // an action throw. The call is not replayed.
        return nativeStatsDispatchErrorResult(args.operation, err);
      }
      // Fase 4 cold bootstrap (claim-helper patch): a 503
      // engine_starting result means the engine is cold and
      // nothing reached native. Claim through the privileged
      // bootstrapStateClaim operation — the host helper's flock
      // makes the claim single-flight across processes and
      // Spaces. Coalesced (or a claim that could not be made)
      // returns the engine_starting result unchanged and
      // dispatches nothing. Claimed dispatches the ONE fixed
      // bootstrap agent task for exactly that claim_id (message,
      // dedupe key, and expected report action are code constants
      // in server/src/bootstrap.ts — nothing from this request
      // enters them); a dispatch failure closes the claim through
      // bootstrapMarkBlocked and returns the concrete
      // engine_blocked result.
      if (result.status === 503 && isEngineStartingBody(result.body)) {
        let claimId: string | null = null;
        try {
          const claim = await ctx.executePrivileged(
            PrivilegedContracts.bootstrapStateClaim,
            {},
          );
          if (claim.result === "claimed") claimId = claim.claim_id;
        } catch {
          // A claim failure never masks the cold state: the plain
          // engine_starting result stands and a later call retries.
          claimId = null;
        }
        if (claimId) {
          const outcome = await dispatchBootstrapTask(
            (message, options) => ctx.agent.spawnTask(message, options),
            async (claim) => {
              try {
                const marked = await ctx.executePrivileged(
                  PrivilegedContracts.bootstrapMarkBlocked,
                  { claim_id: claim },
                );
                return marked.result === "marked_blocked";
              } catch {
                return false;
              }
            },
            claimId,
          );
          if (!outcome.dispatched) {
            return {
              operation: args.operation,
              status: 503,
              body: engineBlockedBody(
                ENGINE_BLOCKED_REASON_DISPATCH_FAILED,
              ),
            };
          }
        }
      }
      return {
        operation: args.operation,
        status: result.status,
        body: result.body,
      };
    },
  }),

  getbootstrapstate: defineAction({
    description:
      "Returns the native engine's cold-bootstrap state for the mount's status polling, resolved from the privileged bootstrapStateGet contract (the host helper's state doc plus the host identification checks: supervisor_valid and engine_identified). Resolution (Bug 3 semantics): a blocked state doc returns \"blocked\" with the doc's reason EVEN IF the engine answers; otherwise \"ready\" only when the supervisor is valid AND the engine is identified (reason is the doc's reason when the doc is ready, else \"already_running\"); a starting doc returns \"starting\"; anything else returns the terminal \"blocked\"/\"engine_not_identified\" — never starting forever. The latest stored agent report is included as a separate audit field (agent_report) and never overrides the live resolution. Read-only: it never claims, writes state, or dispatches anything.",
    privileged: [PrivilegedContracts.bootstrapStateGet],
    request: z.object({}),
    response: z.object({
      state: z.enum(["ready", "starting", "blocked"]),
      reason: z.string(),
      updated_at: z.string().nullable(),
      supervisor_valid: z.boolean(),
      engine_identified: z.boolean(),
      agent_report: z
        .object({
          state: z.string(),
          reason: z.string(),
          reported_at: z.string(),
        })
        .nullable(),
    }),
    async handler(
      ctx,
    ): Promise<{
      state: "ready" | "starting" | "blocked";
      reason: string;
      updated_at: string | null;
      supervisor_valid: boolean;
      engine_identified: boolean;
      agent_report: {
        state: string;
        reason: string;
        reported_at: string;
      } | null;
    }> {
      let result: PrivilegedResponse<
        typeof PrivilegedContracts.bootstrapStateGet
      >;
      try {
        result = await ctx.executePrivileged(
          PrivilegedContracts.bootstrapStateGet,
          {},
        );
      } catch (err) {
        throw new Error(
          `getbootstrapstate: the bootstrap state contract is not available in this runtime: ${
            err instanceof Error
              ? (err.message.split("\n")[0] ?? "unknown error")
              : "unknown error"
          }`,
        );
      }
      // The stored agent report is AUDIT ONLY: it rides along as
      // its own field and is never consulted for the live state.
      const db = ctx.db<typeof schema>();
      const reports = await db
        .select()
        .from(schema.bootstrapReports)
        .orderBy(desc(schema.bootstrapReports.reportedAt))
        .limit(1);
      const latest = reports[0];
      const agentReport = latest
        ? {
            state: latest.state,
            reason: latest.reason,
            reportedAt: latest.reportedAt.toISOString(),
          }
        : null;
      const resolved = resolveBootstrapState({
        doc: {
          state: result.state,
          reason: result.reason,
          source: result.source,
          claimId: result.claim_id,
          claimedAt: result.claimed_at,
          startedAt: result.started_at,
          finishedAt: result.finished_at,
          interruptedJobs: result.interrupted_jobs,
          stale: result.stale,
        },
        supervisorValid: result.supervisor_valid,
        engineIdentified: result.engine_identified,
        agentReport,
      });
      return {
        state: resolved.state,
        reason: resolved.reason,
        updated_at:
          result.finished_at ?? result.claimed_at ?? result.started_at,
        supervisor_valid: result.supervisor_valid,
        engine_identified: result.engine_identified,
        agent_report: resolved.agentReport
          ? {
              state: resolved.agentReport.state,
              reason: resolved.agentReport.reason,
              reported_at: resolved.agentReport.reportedAt,
            }
          : null,
      };
    },
  }),

  reportbootstrapstate: defineAction({
    description:
      "Records the terminal report of the dispatched cold-bootstrap agent task: the host-helper claim_id the report belongs to, the fixed host bootstrap script's final state (ready or blocked), and its reason string, stored with the report timestamp in bootstrap_reports as AUDIT ONLY. Called only by the bootstrap task itself (it is the task's expectsAction); the stored report never overrides the live bootstrap state, and the action changes no other store and triggers nothing.",
    request: z.object({
      claim_id: z.string().uuid(),
      state: z.enum(["ready", "blocked"]),
      reason: z.string().max(200),
    }),
    response: z.object({ recorded: z.literal(true) }),
    async handler(
      ctx,
      args,
    ): Promise<{ recorded: true }> {
      const db = ctx.db<typeof schema>();
      await db.insert(schema.bootstrapReports).values({
        claimId: args.claim_id,
        state: args.state,
        reason: args.reason,
        reportedAt: new Date(),
      });
      ctx.invalidateQueries();
      return { recorded: true };
    },
  }),
