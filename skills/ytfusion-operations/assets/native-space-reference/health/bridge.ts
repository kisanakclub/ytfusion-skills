// One bridge per verified owner/installation. Keep host methods out of the viewer.
// This module has no scheduler, credentials, native commands or SDK dependencies.

export type HealthState = "ready" | "starting" | "blocked" | "needs-sign-in" |
  "offline" | "stopped" | "disabled" | "unknown";
export type Schedule = {
  enabled: boolean;
  time: string;
  timeZone: string;
  nextRunAt: string | null;
  // Only an observed successful scheduled task for this owner and installation.
  lastSuccessAt?: string | null;
};
type RenewalMode = "off" | "use" | "daily";
type UsePolicyHost = {
  exclusive: <T>(action: () => Promise<T>) => Promise<T>;
  readPolicy: () => Promise<Record<string, unknown>>;
  setUsePolicy: (enabled: boolean, revision: string) => Promise<Record<string, unknown>>;
  // Host-side confirmation for this exact owner, installation and session.
  requireUseApproval: (request: {
    enabled: boolean; mode: "off" | "use"; days: 90 | 0; policyRevision: string;
  }) => Promise<boolean>;
  // Separate approval to restore an expired session on this device. The
  // existing use permission sets the deadline, including when revoking.
  requireDeviceApproval?: (request: {
    enabled: boolean; mode: "use"; renewUntil: string; policyRevision: string;
  }) => Promise<boolean>;
  setDevicePolicy?: (enabled: boolean, revision: string) => Promise<Record<string, unknown>>;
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
  renewalMode: RenewalMode | null;
  useAvailable: boolean;
  deviceEnabled?: boolean;
  deviceAvailable?: boolean;
  daily: {
    enabled: boolean | null;
    available: boolean;
    time: string | null;
    timeZone: string | null;
    nextRunAt: string | null;
    lastAttemptAt: string | null;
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
  // Optional independent consent. The same installation lock must guard daily changes.
  onUse?: UsePolicyHost;
};

// Whitelist before returning any host result. Never forward an exception, path,
// scheduler ID, raw bootstrap receipt, session, token or free-form host message.
const reasons: Record<HealthState, string[]> = {
  ready: ["authenticated", "renewed", "enabled", "already_signed_in", "signed_in",
    "renewal_unavailable", "policy_expired", "approval_required", "restored", "device_unavailable"],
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
    return {enabled: row.enabled, time: row.time, timeZone, lastSuccessAt: timestamp(row.lastSuccessAt),
      nextRunAt: row.enabled ? timestamp(row.nextRunAt) : null};
  } catch { return null; }
}

function renewalModeOf(row: Record<string, unknown>): RenewalMode | null {
  const mode = row.renewalMode;
  if ((mode !== "off" && mode !== "use" && mode !== "daily") ||
      row.dailyConfigured !== (mode === "daily") ||
      typeof row.useAllowed !== "boolean" || row.dailyAllowed !== (mode === "daily" && row.useAllowed) ||
      (mode === "off" && row.useAllowed)) return null;
  return mode;
}

function hasUseControl(host: HealthHost) {
  const binding = host.onUse;
  return !!binding && typeof binding.exclusive === "function" &&
    typeof binding.readPolicy === "function" && typeof binding.setUsePolicy === "function" &&
    typeof binding.requireUseApproval === "function";
}

function hasDeviceControl(host: HealthHost) {
  return hasUseControl(host) && typeof host.requireOwner === "function" &&
    typeof host.onUse?.requireDeviceApproval === "function" && typeof host.onUse.setDevicePolicy === "function";
}

function independentMode(host: HealthHost, row: Record<string, unknown>, schedule: Schedule | null) {
  const mode = renewalModeOf(row);
  if (row.state !== "ready" || typeof row.reason !== "string" || !reasons.ready.includes(row.reason) ||
      !timestamp(row.checkedAt) || (mode !== "off" && mode !== "use") ||
      (host.readSchedule && schedule?.enabled !== false)) return null;
  return mode;
}

function deviceDeadline(host: HealthHost, row: Record<string, unknown>, schedule: Schedule | null) {
  const until = timestamp(row.renewUntil);
  if (independentMode(host, row, schedule) !== "use" || row.useAllowed !== true ||
      row.deviceSupported !== true || typeof row.deviceEnabled !== "boolean" ||
      !until || Date.parse(until) <= Math.max(Date.now(), Date.parse(timestamp(row.checkedAt)!))) return null;
  return until;
}

async function inspectUse(host: HealthHost) {
  const row = await host.onUse!.readPolicy();
  const schedule = await scheduleOf(host);
  const mode = independentMode(host, row, schedule);
  const revision = row.policyRevision;
  if (!mode || typeof revision !== "string" || !/^[a-f0-9]{64}$/.test(revision))
    throw new Error("Renewal unavailable");
  return {mode, revision, active: row.useAllowed === true, row, schedule};
}

async function configureDevice(host: HealthHost, enabled: boolean) {
  const control = host.onUse!;
  return control.exclusive(async () => {
    async function inspect() {
      const {row, revision, schedule} = await inspectUse(host);
      const until = deviceDeadline(host, row, schedule);
      if (!until) throw new Error("Device approval unavailable");
      return {revision, until, schedule, trusted: row.deviceEnabled === true};
    }
    const before = await inspect();
    if (before.trusted !== enabled) {
      const approved = await control.requireDeviceApproval!({
        enabled, mode: "use", renewUntil: before.until, policyRevision: before.revision,
      });
      if (approved !== true) throw new Error("Device approval required");
      await host.requireOwner();
      const current = await inspect();
      if (current.revision !== before.revision || current.until !== before.until || current.trusted !== before.trusted)
        throw new Error("Device approval changed");
      const result = await control.setDevicePolicy!(enabled, current.revision);
      if (result.deviceEnabled !== enabled || deviceDeadline(host, result, current.schedule) !== before.until)
        throw new Error("Device change unconfirmed");
    }
    const after = await probe(host, "check");
    if (!after.deviceAvailable || after.deviceEnabled !== enabled || after.renewUntil !== before.until)
      throw new Error("Device change did not match after readback");
    return after;
  });
}

async function configureUse(host: HealthHost, enabled: boolean) {
  const control = host.onUse!;
  return control.exclusive(async () => {
    async function confirmed(method: "check" | "use") {
      const after = await probe(host, method);
      if (!after.useAvailable || after.useAllowed !== enabled || after.renewalMode !== (enabled ? "use" : "off"))
        throw new Error("Renewal did not match after readback");
      return after;
    }
    const before = await inspectUse(host);
    // Do not reset the consent window on a duplicate click. Inactive stored
    // use policies can still be explicitly revoked or reauthorized.
    if (enabled ? before.active : before.mode === "off") return confirmed("check");
    const approved = await control.requireUseApproval({
      enabled, mode: before.mode, days: enabled ? 90 : 0, policyRevision: before.revision,
    });
    if (approved !== true) throw new Error("Approval required");
    await host.requireOwner();
    const current = await inspectUse(host);
    if (before.revision !== current.revision || before.mode !== current.mode || before.active !== current.active)
      throw new Error("Renewal changed");
    const result = await control.setUsePolicy(enabled, current.revision);
    if (result.state !== (enabled ? "ready" : "disabled") ||
        renewalModeOf(result) !== (enabled ? "use" : "off") || result.useAllowed !== enabled)
      throw new Error("Renewal unconfirmed");
    const after = await confirmed("check");
    if (result.reason === "renewal_unavailable" || result.reason === "device_unavailable")
      return {...after, reason: result.reason};
    // A newly enrolled, valid session can still need its first renewal.
    // Respect native cooldowns and never replay a failed attempt or re-enroll.
    if (enabled && result.reason === "enabled" && after.reason === "authenticated" &&
        !result.renewedAt && !after.renewedAt && after.renewUntil &&
        timestamp(result.renewUntil) === after.renewUntil && Date.parse(after.renewUntil) > Date.now()) {
      await host.requireOwner();
      return confirmed("use");
    }
    return after;
  });
}

// A stalled native read must not poison all future checks via the shared
// pending promise. Bound probes only. Never time out or replay consent writes.
async function until<T>(deadline: number, read: () => Promise<T>): Promise<T> {
  const remaining = deadline - Date.now();
  if (remaining <= 0) throw new Error("Read timed out");
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      read(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Read timed out")), remaining);
      }),
    ]);
  } finally { clearTimeout(timer); }
}

async function probe(host: HealthHost, method: "check" | "use", recover = false,
                     deadline = Date.now() + 10000): Promise<Health> {
  let row: Record<string, unknown> = {};
  try {
    const raw = await until(deadline, () => host[method]());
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
      const result = await until(deadline, () => host.recoverCold!());
      // Dispatch isn't proof. A fresh authenticated probe must confirm readiness.
      if (result === "ready") return probe(host, method, false, deadline);
      state = result === "starting" ? "starting" : "blocked";
    } catch { state = "blocked"; }
  }
  const schedule = await until(Math.min(deadline, Date.now() + 2000), () => scheduleOf(host)).catch(() => null);
  const renewalMode = state === "unknown" ? null : renewalModeOf(row);
  return {
    state,
    reason: state === "unknown" ? "state_unavailable" :
      reason === "engine_cold" && state === "blocked" ? "recovery_blocked" :
      state === "starting" ? "starting" : reason,
    checkedAt, expiresAt: timestamp(row.expiresAt), renewedAt: timestamp(row.renewedAt),
    renewUntil: timestamp(row.renewUntil), dailyAllowed: row.dailyAllowed === true,
    dailyConfigured: typeof row.dailyConfigured === 'boolean' ? row.dailyConfigured : null,
    useAllowed: row.useAllowed === true,
    renewalMode,
    useAvailable: hasUseControl(host) && independentMode(host, row, schedule) !== null,
    // An expired login has no active session to renew. The private helper
    // verifies device trust separately, even when renewUntil is redacted.
    deviceEnabled: renewalMode === "use" && row.deviceEnabled === true &&
      ((state === "ready" && row.useAllowed === true) || state === "needs-sign-in"),
    deviceAvailable: hasDeviceControl(host) && deviceDeadline(host, row, schedule) !== null,
    daily: {
      enabled: schedule?.enabled ?? null,
      available: !!schedule && !!host.configureSchedule && renewalMode !== null &&
        (renewalMode !== "use" || schedule.enabled),
      time: schedule?.time ?? null, timeZone: schedule?.timeZone ?? null,
      nextRunAt: schedule?.nextRunAt ?? null, lastAttemptAt: timestamp(row.lastDailyAt),
      lastRunAt: schedule?.lastSuccessAt ?? null,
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

  function choice(input: {enabled: boolean}) {
    if (!input || !Object.hasOwn(input, "enabled") || typeof input.enabled !== "boolean" ||
        Object.keys(input).length !== 1) throw new Error("Invalid renewal choice");
    return input.enabled;
  }

  return {
    getMuseHealth: () => owned(() => read(false)),
    checkMuseHealth: () => owned(() => read(false)),
    useMuseHealth: () => owned(() => read(true)),
    checkMuseDesktop: host.checkDesktop ? () => owned(() => desktop(() => host.checkDesktop!())) : undefined,
    setMuseUseHealth: hasUseControl(host) ?
      (input: {enabled: boolean}) => owned(() => change(() => configureUse(host, choice(input)))) : undefined,
    setMuseDeviceHealth: hasDeviceControl(host) ?
      (input: {enabled: boolean}) => owned(() => change(() => configureDevice(host, choice(input)))) : undefined,
    setMuseDailyHealth: host.configureSchedule && host.readSchedule ?
        (input: {enabled: boolean}) => owned(() => change(async () => {
      const enabled = choice(input);
      const before = await probe(host, "check");
      if (!before.daily.available || (enabled && (before.state !== "ready" || before.renewalMode === "use"))) {
        throw new Error("Schedule unavailable.");
      }
      // Reauthorization is distinct from attaching a duplicate scheduled task.
      if (before.daily.enabled === enabled && before.dailyConfigured === enabled &&
          before.dailyAllowed === enabled) return before;
      await host.configureSchedule!(enabled);
      const after = await probe(host, "check");
      if (after.renewalMode === null || after.daily.enabled !== enabled || after.dailyConfigured !== enabled ||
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
