// Generic package — the Space actions that expose the connector.
//
// These are the thin defineAction wrappers from the reference Space's
// server actions: nativeChannelStatsCall only forwards to its typed
// privileged contract via ctx.executePrivileged and returns
// { operation, status, body }; probeGoogleEgress forwards to the
// fixed egress-probe contract (see the connector);
// getNativeLocalStorage / setNativeLocalStorage back the mount's
// localStorage bridge with the Space's durable native_local_storage
// table (one row per allowlisted key; UI selections only, never
// analytics data). The
// operation enum is repeated in the action schema on purpose: action
// schema and privileged contract must name exactly the same
// operations. Assumes the host file already imports defineAction, z,
// PrivilegedContracts, the PrivilegedResponse type, and the schema
// from the Space SDK. In the reference Space these entries sit
// directly in the Actions map; here they are wrapped in a named
// object so the file stands alone — merge the entries into your
// Actions map.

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

export const NativeChannelStatsActions = {
  nativeChannelStatsCall: defineAction({
    description:
      "Phase-3 native-first connector: one thin call to the native YtFusion backend's Channel Statistics / Insights / Content / Activity / Publishing surface over its private Unix socket, through the typed privileged nativeChannelStats contract only. The caller names one operation from the contract's fixed enum plus a plain-JSON args object; the contract maps it to one fixed native endpoint, validates the args against the native handler's own contract, and attaches the host-side native session plus the native request-guard headers. Returns the operation name plus the native HTTP status and body text. statistics_refresh is start-and-poll: it starts the native overview refresh in a detached host process and returns the cache baseline at once (a start while one is in flight coalesces onto it), and statistics_refresh_status reads that detached run's host-side state — the native POST itself never sits open inside an action call. Fase 4 service-on-request revive: a connection-level socket failure (nothing reached native) makes the contract run the fixed host launcher once and retry the operation once; if the engine is still starting it returns a concrete 503 engine_starting result instead of a generic failure. The publishing schedule WRITE route, the Drive token endpoint, and every re-authenticate route are deliberately not mapped. No spawnTask, no second collector, and no session cookie or secret is ever part of the result.",
    privileged: [PrivilegedContracts.nativeChannelStats],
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
      return {
        operation: args.operation,
        status: result.status,
        body: result.body,
      };
    },
  }),

  probeGoogleEgress: defineAction({
    description:
      "Host-capability probe (egress check, 2026-12-02): runs the privileged googleEgressProbe contract, which — inside the privileged handler process itself, with no child process — opens a direct HTTPS connection (CONNECT via the handler process's configured egress proxy when one is set, then TLS) to the fixed, already-allowed Google API hosts (youtube.googleapis.com, youtubeanalytics.googleapis.com, oauth2.googleapis.com) with a credential-free GET /. The caller supplies nothing: no URL, host, or header can be passed, so this is not a relay. Returns per-host outcomes (a Google HTTP response, a proxy 407, or a connect/TLS/timeout failure) plus whether the handler environment carried a proxy with embedded credentials (booleans only — never a value). It reads and writes no Space data and makes no native call; it exists to close the host egress capability question with evidence from a deployed action, distinguishing direct HTTPS from a privileged action from the native engine's child-daemon contexts.",
    privileged: [PrivilegedContracts.googleEgressProbe],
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
    async handler(
      ctx,
    ): Promise<PrivilegedResponse<typeof PrivilegedContracts.googleEgressProbe>> {
      try {
        return await ctx.executePrivileged(
          PrivilegedContracts.googleEgressProbe,
          {},
        );
      } catch (err) {
        throw new Error(
          `probeGoogleEgress: the egress probe contract is not available in this runtime: ${
            err instanceof Error
              ? (err.message.split("\n")[0] ?? "unknown error")
              : "unknown error"
          }`,
        );
      }
    },
  }),


  getNativeLocalStorage: defineAction({
    description:
      "Returns the durable host-side values for the allowlisted localStorage keys the bundled native Channel Statistics frontend persists (mini-chart period, RPM basis, privacy mode, active tab, activity upcoming/horizon, base theme), so the mount's localStorage bridge can hydrate before the native scripts boot. Keys with no stored row are absent from the result — the native code's own defaults apply. UI selections only; never analytics data.",
    request: z.object({}),
    response: z.object({
      entries: z.record(z.string(), z.string()),
    }),
    async handler(ctx): Promise<{ entries: Record<string, string> }> {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.nativeLocalStorage);
      const entries: Record<string, string> = {};
      for (const row of rows) {
        if (NATIVE_LOCAL_STORAGE_KEYS.includes(row.key)) {
          entries[row.key] = row.value;
        }
      }
      return { entries };
    },
  }),

  setNativeLocalStorage: defineAction({
    description:
      "Persists values for the allowlisted native-frontend localStorage keys (same allowlist as getNativeLocalStorage) from the mount's localStorage bridge. Keys outside the allowlist are rejected; values are bounded UI selection strings. Stores UI selections only — never analytics data.",
    request: z.object({
      entries: z
        .record(z.string().max(64), z.string().max(512))
        .refine((entries) => Object.keys(entries).length <= 16, {
          message: "at most 16 entries per save",
        }),
    }),
    response: z.object({ saved: z.number() }),
    async handler(
      ctx,
      args,
    ): Promise<{ saved: number }> {
      for (const key of Object.keys(args.entries)) {
        if (!NATIVE_LOCAL_STORAGE_KEYS.includes(key)) {
          throw new Error(
            `setNativeLocalStorage: "${key}" is not an allowlisted native localStorage key.`,
          );
        }
      }
      const db = ctx.db<typeof schema>();
      let saved = 0;
      for (const [key, value] of Object.entries(args.entries)) {
        await db
          .insert(schema.nativeLocalStorage)
          .values({ key, value, updatedAt: new Date() })
          .onConflictDoUpdate({
            target: schema.nativeLocalStorage.key,
            set: { value, updatedAt: new Date() },
          });
        saved++;
      }
      return { saved };
    },
  }),
};

// The exact localStorage keys the bundled native Channel Statistics
// frontend (the YtFusion sources @ <GIT_REV>: base.html,
// channel_statistics.html inline script, channel_activity.js,
// channel_publishing.js) reads and writes. The mount bridges only
// these keys to durable storage; any other key stays in the bridge's
// in-memory map for the session.
const NATIVE_LOCAL_STORAGE_KEYS: string[] = [
  "theme",
  "channelStatsMiniPeriod",
  "channelStatsRpmBasis",
  "channelStatsPrivacyMode",
  "channelStatsTab",
  "channelActivityUpcoming",
  "channelActivityHorizon",
];
