// One authenticated assignment per host. The private adapter reconciles the
// saved checkpoint with installation evidence before returning these facts.
// No viewer-supplied paths, targets, commands or progress percentages.
type Phase = "verified" | "pending" | "unknown";
type Step = "open-desktop" | "connect-drive" | "connect-channel" | "check-now";
const milestones = ["appAndSkills", "service", "accountsAndSpaces", "finalChecks"] as const;
const spaces = ["quickActions", "upload", "analytics", "connections"] as const;

export type SetupEvidence = {
  mode: "fresh" | "existing";
  checkedAt: string;
  // true = evidence verified for this assignment, false = known outstanding,
  // missing = no reliable observation. Session status is a separate probe.
  milestones?: Partial<Record<typeof milestones[number], boolean>>;
  // Installed runtime and discovery revisions, never the remote branch tip.
  appRevision?: string;
  skillsRevision?: string;
  activeSpaces?: Partial<Record<typeof spaces[number], boolean>>;
  // Only the current owner's original, unresolved setup task may be linked.
  task?: {taskId: string; state: "running" | "needs-action"; nextAction?: Step};
};

export type SetupStatus = {
  mode: SetupEvidence["mode"] | "unknown";
  state: "complete" | "running" | "needs-action" | "review" | "unknown";
  phases: Phase[];
  percent: 0 | 25 | 50 | 75 | 100 | null;
  nextAction: Step | "review-setup" | "open-task" | null;
  taskId: string | null;
  checkedAt: string | null;
  versions: {app: string | null; skills: string | null; spaces: number | null};
};

type SetupHost = {
  requireOwner: () => Promise<void>;
  // Read existing owner-scoped evidence only. No worker, recovery, or Google I/O.
  readSetup?: () => Promise<SetupEvidence | null>;
};
type Counts = {total: number; checked: number; verified: number; oldestAt: string | null};
type SetupAPI = {
  getMuseSetup?: () => Promise<SetupStatus>;
  getMuseConnectionSummary?: () => Promise<{channel: Counts; drive: Counts} | null>;
};

function unavailable(): SetupStatus {
  return {
    mode: "unknown", state: "unknown", phases: milestones.map(() => "unknown"),
    percent: null, nextAction: null, taskId: null, checkedAt: null,
    versions: {app: null, skills: null, spaces: null},
  };
}

function revision(value?: string) {
  return typeof value === "string" && /^[0-9a-f]{40}$/i.test(value)
    ? value.slice(0, 8).toLowerCase() : null;
}

function project(row: SetupEvidence | null): SetupStatus {
  if (!row || (row.mode !== "existing" && row.mode !== "fresh") ||
      typeof row.checkedAt !== "string" ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(row.checkedAt) ||
      !Number.isFinite(Date.parse(row.checkedAt))) return unavailable();

  const phases = milestones.map((key): Phase => {
    const fact = row.milestones?.[key];
    return fact === true ? "verified" : fact === false ? "pending" : "unknown";
  });
  const verified = phases.filter(p => p === "verified").length;
  const active = spaces.map(key => row.activeSpaces?.[key]);
  const complete = verified === milestones.length;
  const result: SetupStatus = {
    mode: row.mode, phases, checkedAt: new Date(row.checkedAt).toISOString(),
    state: complete ? "complete" : "review",
    percent: !verified && row.mode === "existing" ? null : ([0, 25, 50, 75, 100] as const)[verified] ?? null,
    nextAction: complete ? null : "review-setup", taskId: null,
    versions: {
      app: revision(row.appRevision), skills: revision(row.skillsRevision),
      spaces: active.every(v => typeof v === "boolean") ? active.filter(Boolean).length : null,
    },
  };
  const task = row.task;
  if (!complete && task && (task.state === "running" || task.state === "needs-action") &&
      typeof task.taskId === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(task.taskId)) {
    result.state = task.state;
    result.taskId = task.taskId;
    result.nextAction = "open-task";
    if (task.state === "needs-action") {
      switch (task.nextAction) {
        case "open-desktop": case "connect-drive": case "connect-channel": case "check-now":
          result.nextAction = task.nextAction;
      }
    }
  }
  return result;
}

// Privileged host only. Expose only this method through the private transport.
export function createMuseSetup(host: SetupHost): SetupAPI {
  if (!host.readSetup) return {};
  return {
    async getMuseSetup() {
      try { await host.requireOwner(); }
      catch { throw new Error("Setup unavailable"); }
      try { return project(await host.readSetup!()); }
      catch { return unavailable(); }
    },
  };
}

// Quick Actions calls this read on demand. Mounting the adapter does no work.
export function installMuseSetup(page: {readonly isConnected: boolean; ownerDocument?: EventTarget} & SetupAPI, api: SetupAPI) {
  const get = async () => {
    if (!page.isConnected || page.getMuseSetup !== get) return unavailable();
    try {
      const row = await api.getMuseSetup!();
      return page.isConnected && page.getMuseSetup === get ? row : unavailable();
    } catch { return unavailable(); }
  };
  // No Google request here. This reads only counts from the native cache.
  // A rejected summary can trigger one session check, never a refresh loop.
  let rejected = false;
  const summary = async () => {
    if (!page.isConnected || page.getMuseConnectionSummary !== summary) return null;
    try {
      const row = await api.getMuseConnectionSummary!();
      rejected = false;
      return page.isConnected && page.getMuseConnectionSummary === summary ? row : null;
    } catch (error) {
      const status = error as {status?: number; code?: string};
      if (!rejected && page.isConnected && page.getMuseConnectionSummary === summary &&
          (status?.status === 401 || status?.code === "auth_not_ready")) {
        rejected = true;
        page.ownerDocument?.dispatchEvent(new Event("muse-health-check"));
      }
      return null;
    }
  };
  if (api.getMuseSetup) page.getMuseSetup = get;
  else delete page.getMuseSetup;
  if (api.getMuseConnectionSummary) page.getMuseConnectionSummary = summary;
  else delete page.getMuseConnectionSummary;
  return () => {
    if (page.getMuseSetup === get) delete page.getMuseSetup;
    if (page.getMuseConnectionSummary === summary) delete page.getMuseConnectionSummary;
  };
}
