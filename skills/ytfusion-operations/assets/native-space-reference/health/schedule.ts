import type { Schedule } from "./bridge";

// Use only after confirming that the owner has no existing task or preferred
// time. An unknown schedule must stay null. This does not schedule a run.
export function midnightProposal(): Schedule {
  return {enabled: false, time: "00:00", timeZone: "Asia/Jakarta", nextRunAt: null};
}

type Policy = {
  state: string; dailyAllowed: boolean; dailyConfigured: boolean | null; useAllowed: boolean;
  renewalMode: "off" | "use" | "daily" | null; policyRevision?: string;
};

// Map these capabilities to the installed host. Scope every method to the
// authenticated owner and persistent installation, never a name from a viewer.
export type DailyHost = {
  exclusive: <T>(action: () => Promise<T>) => Promise<T>;
  // Resolve the one owned task by its stable assignment key. An absence is an
  // explicit disabled row with the configured time and zone. Ambiguity is null.
  readSchedule: () => Promise<Schedule | null>;
  // Fixed task only. Enabling creates or resumes the original task; disabling
  // cancels that task only. Use the same persistent idempotency key in all
  // Spaces, including after a lost response. Never take time/ID from clients.
  setScheduled: (enabled: boolean) => Promise<void>;
  readPolicy: () => Promise<Policy>; // native check, no renewal or recovery
  setPolicy: (...change: ["enable-daily", string] | ["disable"]) => Promise<Policy>;
  // Host authorization checks the owner and binds approval to this exact
  // session revision, scheduled time, time zone, duration, scope and quota.
  requireApproval: (enabled: boolean, schedule: Schedule, policyRevision?: string) => Promise<boolean>;
};

async function read(host: DailyHost, expected?: Schedule): Promise<Schedule> {
  const row = await host.readSchedule();
  if (!row || typeof row.enabled !== "boolean" || typeof row.time !== "string" ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(row.time) || !row.timeZone || typeof row.timeZone !== "string") {
    throw new Error("Schedule unavailable");
  }
  if (expected && (row.time !== expected.time || row.timeZone !== expected.timeZone ||
      row.enabled !== expected.enabled)) throw new Error("Schedule changed");
  // Snapshot before approval; a mutable host row must not mask a changed plan.
  return {enabled: row.enabled, time: row.time, timeZone: row.timeZone, nextRunAt: row.nextRunAt};
}

export function configureDaily(host: DailyHost, enabled: boolean) {
  return host.exclusive(async () => {
    if (typeof enabled !== "boolean") throw new Error("Schedule unavailable");
    const before = await read(host);
    const policy = {...await host.readPolicy()};
    if (!policy.renewalMode || !["off","use","daily"].includes(policy.renewalMode) ||
        policy.dailyConfigured !== (policy.renewalMode === "daily") ||
        (enabled && policy.renewalMode === "use")) throw new Error("Policy unavailable");
    if (enabled && policy.state !== "ready") throw new Error("Authentication required");
    // Another Space may have completed the same request while we waited.
    // A duplicate enable must not extend an existing 90-day authorization.
    if (before.enabled === enabled && policy.dailyConfigured === enabled &&
        policy.dailyAllowed === enabled) return;
    const revision = policy.policyRevision;
    if (enabled && (typeof revision !== "string" || !/^[a-f0-9]{64}$/.test(revision)))
      throw new Error("Policy revision unavailable");
    if (await host.requireApproval(enabled, {...before}, revision) !== true)
      throw new Error("Approval required");
    const current = await read(host, before);
    const active = await host.readPolicy();
    if (active.renewalMode !== policy.renewalMode || active.dailyConfigured !== policy.dailyConfigured ||
        active.dailyAllowed !== policy.dailyAllowed || active.useAllowed !== policy.useAllowed ||
        active.policyRevision !== policy.policyRevision || (enabled && active.state !== "ready"))
      throw new Error("Policy changed");
    const expected = {...before, enabled};
    if (!enabled) {
      // Stop renewal even if scheduler cancellation later needs reconciliation.
      // Preserve independently approved use-only renewal.
      if (policy.dailyConfigured) {
        const row = await host.setPolicy("disable");
        if (row.state !== "disabled" || row.renewalMode !== "off" || row.dailyConfigured !== false ||
            row.dailyAllowed !== false) throw new Error("Policy unavailable");
      }
      if (current.enabled) await host.setScheduled(false);
    } else {
      // Never authorize a nonexistent schedule. Avoid blind retries after a
      // transport error: the task may already exist, with the policy still off.
      if (!current.enabled) await host.setScheduled(true);
      await read(host, expected);
      // Creating the schedule can outlive the session that was approved.
      // Native compares this original revision under its session lock.
      const row = await host.setPolicy("enable-daily", revision!);
      if (row.state !== "ready" || row.renewalMode !== "daily" || row.dailyAllowed !== true)
        throw new Error("Approval not applied");
    }
    await read(host, expected);
    const confirmed = await host.readPolicy();
    const mode = enabled ? "daily" : policy.renewalMode === "use" ? "use" : "off";
    if (confirmed.renewalMode !== mode || confirmed.dailyConfigured !== enabled || confirmed.dailyAllowed !== enabled)
      throw new Error("Policy unconfirmed");
  });
}
