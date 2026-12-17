import type { Desktop, Health } from "./bridge";

type API = {
  getMuseHealth(): Promise<Health>;
  checkMuseHealth(): Promise<Health>;
  useMuseHealth(): Promise<Health>;
  setMuseDailyHealth?(input: {enabled:boolean}): Promise<Health>;
  setMuseUseHealth?(input: {enabled:boolean}): Promise<Health>;
  setMuseDeviceHealth?(input: {enabled:boolean}): Promise<Health>;
  openMuseSystemStatus?(): void | Promise<void>;
  reconnectMuseHealth?(): Promise<Health>;
  checkMuseDesktop?(): Promise<Desktop>;
};

function unavailable(): Health {
  return {
    state: "unknown", reason: "state_unavailable",
    checkedAt: null, expiresAt: null, renewedAt: null, renewUntil: null,
    dailyAllowed: false, dailyConfigured: null, useAllowed: false,
    renewalMode: null, useAvailable: false,
    daily: {enabled: null, available: false, time: null, timeZone: null,
      nextRunAt: null, lastAttemptAt: null, lastRunAt: null},
  };
}

export function installMuseHealth(page: HTMLElement & Partial<API>, api: API) {
  const doc = page.ownerDocument;
  let disposed = false, generation = 0, checks = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let reading: Promise<Health> | undefined;
  let changing: Promise<Health> | undefined;
  let recheck = false;
  let using = false, requestedUse = false, resumeUse = false;
  let latest: Health | undefined;
  function visiblePage() {
    return !disposed && page.isConnected && !doc.hidden;
  }
  function show(row: Health, version: number) {
    if (disposed || !page.isConnected || generation !== version) return row;
    latest = row;
    clearTimeout(timer);
    page.dispatchEvent(new CustomEvent("muse-health-update", {detail: row}));
    // Only wait for an active recovery. Never retry a login or a schedule change.
    if (row.state === "starting" && visiblePage()) {
      if (checks++ < 60) timer = setTimeout(() => refresh(false), 5000);
      else resumeUse = false;
    }
    return row;
  }
  // A native 401 can arrive after a probe has already sampled the session.
  // Reconcile a burst of rejections before publishing that older response.
  async function reconcile(row: Health) {
    if (recheck) {
      recheck = false;
      if (!visiblePage()) return unavailable();
      try { row = await api.checkMuseHealth(); }
      catch { row = unavailable(); }
    }
    return row ?? unavailable();
  }
  function drainRecheck() {
    // A further rejection during reconciliation, or a lost change response.
    if (!recheck || reading || changing) return;
    recheck = false;
    refresh(false);
  }
  async function sample(use: boolean) {
    using = use;
    requestedUse = false;
    if (!visiblePage()) return unavailable();
    let row: Health;
    try { row = await (use ? api.useMuseHealth() : api.checkMuseHealth()); }
    catch { row = unavailable(); }
    return reconcile(row);
  }
  function read(use: boolean) {
    if (!visiblePage()) return Promise.resolve(unavailable());
    if (changing) return changing;
    // An opening can upgrade an unsent check or follow an in-flight passive
    // one. All callers await the same final result, including Check now.
    if (use && !using) requestedUse = true;
    if (reading) return reading;
    clearTimeout(timer);
    const version = ++generation;
    reading = Promise.resolve().then(async () => {
      let row = await sample(requestedUse);
      // Poll passively. Only finish an interrupted opening when the service
      // can verify an existing renewal or a separate device authorization.
      const eligible = (row.state === "ready" && row.useAllowed) ||
        (row.state === "needs-sign-in" && row.deviceEnabled === true);
      const finishing = !using && !requestedUse && resumeUse && eligible;
      if (!using && !changing && visiblePage() && (requestedUse || finishing)) {
        row = await sample(true);
      }
      if (!visiblePage()) return unavailable();
      resumeUse = !changing && !finishing && row.state === "starting" && (using || resumeUse);
      return show(row, version);
    }).finally(() => {
      reading = undefined;
      using = false;
      drainRecheck();
    });
    return reading;
  }
  function refresh(use: boolean) {
    if (!disposed && !changing && page.isConnected && !doc.hidden) {
      void read(use);
    }
  }
  function visible() {
    clearTimeout(timer);
    requestedUse = resumeUse = false;
    if (!doc.hidden) { checks = 0; refresh(true); }
  }
  async function change(call: () => Promise<Health>) {
    if (changing || disposed) throw new Error("Unavailable");
    changing = Promise.resolve(reading).then(async () => {
      if (disposed || !page.isConnected) throw new Error("Unavailable");
      requestedUse = resumeUse = false;
      const version = ++generation;
      try {
        const result = await call();
        return show(await reconcile(result), version);
      } catch {
        // A lost response may follow an accepted action. Clear stale state
        // until an explicit check reconciles it. Never resubmit automatically.
        show(unavailable(), version);
        throw new Error("Action unconfirmed");
      }
    }).finally(() => { changing = undefined; drainRecheck(); });
    return changing;
  }
  // Only bind supported, owner-scoped functions. No browser-provided paths,
  // credentials, command strings or target identities.
  page.getMuseHealth = () => changing ?? reading ?? (latest ? Promise.resolve(latest) :
    (doc.hidden || !page.isConnected ? Promise.resolve(unavailable()) : api.getMuseHealth().catch(unavailable)));
  page.checkMuseHealth = () => { checks = 0; return read(false); };
  if (api.setMuseDailyHealth) {
    page.setMuseDailyHealth = input => change(() => api.setMuseDailyHealth!(input));
  }
  if (api.setMuseUseHealth) {
    page.setMuseUseHealth = input => change(() => api.setMuseUseHealth!(input));
  }
  if (api.setMuseDeviceHealth) {
    page.setMuseDeviceHealth = input => change(() => api.setMuseDeviceHealth!(input));
  }
  // The adapter resolves the exact owner destination. Never forward an event,
  // browser-supplied URL or task identifier to navigation.
  if (api.openMuseSystemStatus) {
    page.openMuseSystemStatus = () => {
      if (!disposed && page.isConnected) return api.openMuseSystemStatus!();
    };
  }
  if (api.reconnectMuseHealth) {
    page.reconnectMuseHealth = () => change(() => api.reconnectMuseHealth!());
  }
  if (api.checkMuseDesktop) page.checkMuseDesktop = () => api.checkMuseDesktop!();
  const rejected = () => {
    if (disposed || !page.isConnected || doc.hidden) return;
    if (reading || changing) recheck = true;
    else refresh(false);
  };
  doc.addEventListener("visibilitychange", visible);
  doc.addEventListener("muse-health-check", rejected);
  visible();
  return () => {
    disposed = true;
    clearTimeout(timer);
    doc.removeEventListener("visibilitychange", visible);
    doc.removeEventListener("muse-health-check", rejected);
    delete page.getMuseHealth;
    delete page.checkMuseHealth;
    delete page.setMuseDailyHealth;
    delete page.setMuseUseHealth;
    delete page.setMuseDeviceHealth;
    delete page.openMuseSystemStatus;
    delete page.reconnectMuseHealth;
    delete page.checkMuseDesktop;
  };
}
