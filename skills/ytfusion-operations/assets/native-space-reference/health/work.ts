import {createMuseHealth, type HealthHost, type HealthState} from "./bridge.ts";

export class MuseWorkUnavailable extends Error {
  readonly state: Exclude<HealthState, "ready">;
  readonly reason: string | null;

  constructor(state: MuseWorkUnavailable["state"], reason: string | null) {
    super("YtFusion readiness could not be confirmed.");
    this.name = "MuseWorkUnavailable";
    this.state = state;
    this.reason = reason;
  }
}

// Private host only. Bind once per owner and installation. Await the hook
// after validating an accepted task or continuation and before native work.
// The existing task handler owns its receipt, recovery and any later resume.
export function createBeforeMuseWork(host: Pick<HealthHost, "requireOwner" | "check" | "use">) {
  // Explicitly omit cold dispatch, login, approval and scheduling capabilities
  // even when the caller passes the same host object used by the Space.
  const bridge = createMuseHealth({
    requireOwner: () => host.requireOwner(),
    check: () => host.check(),
    use: () => host.use(),
  });
  return async function beforeMuseWork(): Promise<void> {
    let status;
    try {
      status = await bridge.useMuseHealth();
      // The assignment may change while the native check is in flight.
      await host.requireOwner();
    } catch {
      throw new MuseWorkUnavailable("unknown", "state_unavailable");
    }
    // Renewal consent is independent of a currently valid native session.
    if (status.state !== "ready") throw new MuseWorkUnavailable(status.state, status.reason);
  };
}
