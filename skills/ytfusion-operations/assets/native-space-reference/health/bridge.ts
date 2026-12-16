// One bridge per verified owner/installation. Keep host methods out of the viewer.
// This module has no scheduler, credentials, native commands or SDK dependencies.

export type HealthState = "ready" | "starting" | "blocked" | "needs-sign-in" |
  "offline" | "stopped" | "disabled" | "unknown";
export type Schedule = {
  enabled: boolean;
  time: string;
  timeZone: string;
  nextRunAt: string | null;
};
export type Desktop = { online: boolean | null; control: boolean | null; transfer: boolean | null };
export type Health = {
  state: HealthState;
  reason: string | null;
  checkedAt: string | null;
  expiresAt: string | null;
  renewedAt: string | null;
  renewUntil: string | null;
  dailyAllowed: boolean;
  dailyConfigured: boolean | null;
  useAllowed: boolean;
  daily: {
    enabled: boolean | null;
    available: boolean;
    time: string | null;
    timeZone: string | null;
    nextRunAt: string | null;
    lastRunAt: string | null;
  };
};

export type HealthHost = {
  // Reject unless the authenticated caller owns this installation. Check on
  // every call, even when a different viewer already has a read in progress.
  requireOwner: () => Promise<void>;
  check: () => Promise<unknown>;
  use: () => Promise<unknown>;
  checkDesktop?: () => Promise<unknown>;
  // Bind only to the existing approval- and claim-gated recovery path.
  recoverCold?: () => Promise<"starting" | "blocked" | "ready">;
  // Starts/resumes the private guided login task. Never accepts a user secret.
  beginSignIn?: () => Promise<void>;
  // Read the current host schedule. Return null for unavailable/ambiguous state.
  readSchedule?: () => Promise<Schedule | null>;
  // Owner-confirmed, assignment-locked and idempotent, with schedule readback.
  // Omit on hosts without real schedule creation *and* cancellation.
  configureSchedule?: (enabled: boolean) => Promise<void>;
};

// Whitelist before returning any host result. Never forward an exception, path,
// scheduler ID, raw bootstrap receipt, session, token or free-form host message.
const reasons: Record<HealthState, string[]> = {
  ready: ["authenticated", "renewed", "enabled", "already_signed_in", "signed_in",
    "renewal_unavailable", "policy_expired", "approval_required"],
  "needs-sign-in": ["session_missing", "session_expired", "session_rejected", "login_rejected"],
  offline: ["engine_cold"],
  starting: ["starting"],
  blocked: ["recovery_blocked", "service_unavailable", "engine_not_identified",
    "supervisor_unverified", "identity_unverified", "state_unavailable",
    "session_changed", "check_in_progress", "login_unverified", "active_work_present",
    "interrupted_work_present", "inspection_unavailable"],
  stopped: ["owner_stopped"],
  disabled: ["disabled", "resumed", "policy_expired", "approval_required"],
  unknown: [],
};

async function desktop(check: () => Promise<unknown>): Promise<Desktop> {
  const flag = (value: unknown) => typeof value === "boolean" ? value : null;
  try {
    const row = await check() as Record<string, unknown>;
    return {online: flag(row.online), control: flag(row.control), transfer: flag(row.transfer)};
  } catch { return {online: null, control: null, transfer: null}; }
}

function timestamp(value: unknown): string | null {
  if (typeof value !== "string" ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(value) ||
      !Number.isFinite(Date.parse(value))) return null;
  return new Date(value).toISOString();
}

async function scheduleOf(host: HealthHost): Promise<Schedule | null> {
  try {
    const row = await host.readSchedule?.();
    if (!row || typeof row.enabled !== "boolean" ||
        typeof row.time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(row.time) ||
        typeof row.timeZone !== "string" || !row.timeZone) return null;
    const timeZone = new Intl.DateTimeFormat("en", {timeZone: row.timeZone}).resolvedOptions().timeZone;
    return {enabled: row.enabled, time: row.time, timeZone,
      nextRunAt: row.enabled ? timestamp(row.nextRunAt) : null};
  } catch { return null; }
}

async function probe(host: HealthHost, method: "check" | "use", recover = false): Promise<Health> {
  let row: Record<string, unknown> = {};
  try {
    const raw = await host[method]();
    if (raw && typeof raw === "object") row = raw as Record<string, unknown>;
  } catch { /* unavailable host, never assume cold */ }
  const checkedAt = timestamp(row.checkedAt);
  const reason = typeof row.reason === "string" ? row.reason : null;
  let state: HealthState = "unknown";
  if (checkedAt && reason) {
    switch (row.state) {
      case "sign_in": state = "needs-sign-in"; break;
      case "cold": state = "offline"; break;
      case "ready": case "starting": case "blocked": case "disabled": case "stopped":
        state = row.state; break;
    }
    if (!reasons[state].includes(reason)) state = "unknown";
  }
  if (state === "offline" && reason === "engine_cold" && recover && host.recoverCold) {
    try {
      const result = await host.recoverCold();
      // Dispatch isn't proof. A fresh authenticated probe must confirm readiness.
      if (result === "ready") return probe(host, method);
      state = result === "starting" ? "starting" : "blocked";
    } catch { state = "blocked"; }
  }
  const schedule = await scheduleOf(host);
  return {
    state,
    reason: state === "unknown" ? "state_unavailable" :
      reason === "engine_cold" && state === "blocked" ? "recovery_blocked" :
      state === "starting" ? "starting" : reason,
    checkedAt, expiresAt: timestamp(row.expiresAt), renewedAt: timestamp(row.renewedAt),
    renewUntil: timestamp(row.renewUntil), dailyAllowed: row.dailyAllowed === true,
    dailyConfigured: typeof row.dailyConfigured === 'boolean' ? row.dailyConfigured : null,
    useAllowed: row.useAllowed === true,
    daily: {
      enabled: schedule?.enabled ?? null,
      available: !!schedule && !!host.configureSchedule,
      time: schedule?.time ?? null, timeZone: schedule?.timeZone ?? null,
      nextRunAt: schedule?.nextRunAt ?? null, lastRunAt: timestamp(row.lastDailyAt),
    },
  };
}

export function createMuseHealth(host: HealthHost) {
  let pending: Promise<Health> | undefined;
  let using = false;
  let changing: Promise<Health> | undefined;

  async function owned<T>(call: () => Promise<T>) {
    try {
      await host.requireOwner();
      return await call();
    } catch {
      throw new Error("Action unconfirmed. Check the current connection status.");
    }
  }

  // Coalesce visibility events and ignore duplicate submits. The host still
  // serializes changes across Spaces, processes, and scheduled invocations.
  function read(use: boolean) {
    if (changing) return changing;
    if (!pending || (use && !using)) {
      // A passive probe must not suppress the open/visible renewal check.
      using = use;
      const next = Promise.resolve(pending).then(() => probe(host, use ? "use" : "check", use))
        .finally(() => { if (pending === next) pending = undefined; });
      pending = next;
    }
    return pending;
  }

  async function change(run: () => Promise<Health>) {
    if (changing) throw new Error("An account action is already in progress.");
    changing = Promise.resolve(pending).then(run).finally(() => { changing = undefined; });
    return changing;
  }

  return {
    getMuseHealth: () => owned(() => read(false)),
    checkMuseHealth: () => owned(() => read(false)),
    useMuseHealth: () => owned(() => read(true)),
    checkMuseDesktop: host.checkDesktop ? () => owned(() => desktop(() => host.checkDesktop!())) : undefined,
    setMuseDailyHealth: host.configureSchedule && host.readSchedule ?
        (input: {enabled: boolean}) => owned(() => change(async () => {
      if (!input || !Object.hasOwn(input, "enabled") || typeof input.enabled !== "boolean" ||
          Object.keys(input).length !== 1) {
        throw new Error("Invalid schedule choice.");
      }
      const {enabled} = input;
      const before = await probe(host, "check");
      if (!before.daily.available || (enabled && before.state !== "ready")) {
        throw new Error("Schedule unavailable.");
      }
      // Reauthorization is distinct from attaching a duplicate scheduled task.
      if (before.daily.enabled === enabled && before.dailyConfigured === enabled &&
          before.dailyAllowed === enabled) return before;
      await host.configureSchedule!(enabled);
      const after = await probe(host, "check");
      if (after.daily.enabled !== enabled || after.dailyConfigured !== enabled ||
          after.dailyAllowed !== enabled || (enabled && after.state !== "ready")) {
        throw new Error("Schedule did not match after readback.");
      }
      return after;
    })) : undefined,
    reconnectMuseHealth: host.beginSignIn ? () => owned(() => change(async () => {
      const before = await probe(host, "check");
      if (before.state !== "needs-sign-in") return before;
      await host.beginSignIn!();
      return probe(host, "check");
    })) : undefined,
  };
}
