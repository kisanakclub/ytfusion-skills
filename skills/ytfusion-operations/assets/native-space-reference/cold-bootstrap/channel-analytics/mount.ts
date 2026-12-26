// Native Channel Statistics mount + transport adapter (phase-3
// native-first cutover).
//
// This module is the ONLY Space-side glue around the original native
// frontend bundled under ./assets.ts (byte-for-byte copies of the
// YtFusionX @ 0046763d sources — see ./manifest.json). It contains no
// native business logic:
//
//   1. installNativeTransport() replaces window.fetch /
//      XMLHttpRequest for the native /api/ prefixes only. Each
//      (method, path, JSON body) is mapped to one fixed
//      nativeChannelStatsCall operation + args and the native HTTP
//      status + body text are handed back as a standard Response, so
//      the native code's .json() calls work unchanged. Non-native
//      fetches pass through. Endpoints the connector deliberately
//      does not carry — above all POST /api/channel-publishing/
//      schedule (the publishing schedule WRITE) — get an explicit
//      501 JSON error naming the path, never a fake success and never
//      a network fall-through.
//   2. The localStorage bridge replaces window.localStorage with a
//      Storage shim: the sandboxed viewer has an opaque origin, so
//      the native code's own localStorage reads/writes would throw
//      or vanish. The native selections (base theme, mini-chart
//      period, RPM basis, privacy mode, active tab, Publishing
//      view, activity upcoming/horizon)
//      are hydrated from — and saved back to — the Space's durable
//      native_local_storage table; every other key lives in the
//      shim's in-memory map for the session. Defaults stay the
//      native code's own when a key has no stored value.
//   3. The dialog hooks implement window.__csConfirmHook /
//      __csAlertHook / __csPromptHook as host modals that return the
//      REAL user decision. The generated bundle's one transformed
//      call site (the template's API-enable helper — see
//      manifest.json adaptations) awaits them because the sandboxed
//      viewer blocks window.confirm/alert outright. Cancel, Escape,
//      backdrop click and hook errors all resolve as cancel — never
//      auto-OK.
//   4. The link guard intercepts clicks on same-origin native page
//      links the bundled code renders (/re-authenticate/<channel>
//      "Enable earnings" / "Reconnect Analytics" anchors or a
//      /fitur_tambahan/yt_upload link from an older bundle):
//      those routes are never called and the click never navigates
//      the viewer away; a concrete not-connected note is shown
//      instead. External links (YouTube Studio, watch pages, Google
//      Cloud Console) pass through untouched.
//   5. mountNativeAnalytics() injects the native CSS (in the native
//      cascade order), the extracted template skeleton, and the
//      native scripts in the native load order (Chart.js first),
//      then fires DOMContentLoaded so the native boot sequence runs
//      exactly as on the native page.
//   6. The inline-handler bridge reconnects the native inline
//      event-handler attributes (onclick="ChannelInsights.tab('reach')"
//      and the rest across the template + dynamic markup). The
//      production viewer's CSP blocks inline handler attributes
//      (script-src-attr) — proven on the YT Upload space with the
//      same mount pattern — so the bridge is a constrained
//      parser/evaluator for exactly the handler grammar the bundled
//      sources use (no eval, no Function constructor, no CSP/sandbox
//      change): it attaches addEventListener equivalents, strips the
//      original attribute so each handler fires exactly once,
//      bridges dynamically inserted nodes via MutationObserver over
//      the whole document body (native dialogs/markup are appended
//      outside the mount subtree), honors native el.on* property
//      assignments as superseding the attribute handler, preserves
//      the member-call receiver (this), fails closed on cancel, and
//      reports any attribute outside the covered grammar instead of
//      guessing.

import { api, type ApiRequest } from "../api";
import { NATIVE_ASSETS } from "./assets";
import { withEngineStartingRetry } from "./engine-starting-retry";
// Stage channel-analytics/preferences/selection.ts beside the mount and server actions.
import { isNativeSelection, LS_DURABLE_KEYS } from "./selection";

export type NativeCallResult = { status: number; body: string };
type NativeOperation = ApiRequest<typeof api, "nativeChannelStatsCall">["operation"];

// ---- routing-base parsing --------------------------------------------
//
// The published viewer serves this document from a blob: URL, and
// resolving an absolute-path reference against a blob: base THROWS,
// so native routing decisions parse the request's pathname + query
// against a FIXED synthetic HTTP base used purely as a parser (the
// exact lesson of the YT Upload mount). Nothing is ever sent to that
// origin — every routed request still becomes a typed
// nativeChannelStatsCall over the private UDS socket, unmapped
// targets get the explicit-gap contract, and the SDK's own /actions
// transport (which captured the original fetch before this adapter
// was installed) is untouched.

const ROUTE_PARSE_BASE = "http://127.0.0.1/";

function parseRouteUrl(rawUrl: string): URL | null {
  try {
    return new URL(rawUrl, ROUTE_PARSE_BASE);
  } catch {
    return null;
  }
}

// The concrete, secret-free shape of a failed action call: the SDK
// error's own message plus its HTTP status / platform error code /
// detail line when present. Native session material never appears
// in action errors (the session lives host-side), so this is safe
// to show in the UI and hand back to the native code.
function describeActionError(err: unknown): string {
  if (!(err instanceof Error)) return "Native connector failed.";
  const e = err as Error & {
    status?: unknown;
    code?: unknown;
    detail?: unknown;
  };
  const parts: string[] = [e.message.split("\n")[0] ?? e.message];
  if (typeof e.status === "number" && e.status > 0) {
    parts.push(`status ${e.status}`);
  }
  if (typeof e.code === "string" && e.code) parts.push(`code ${e.code}`);
  if (
    typeof e.detail === "string" &&
    e.detail &&
    e.detail !== e.message
  ) {
    parts.push(e.detail.split("\n")[0] ?? e.detail);
  }
  return parts.join(" · ").slice(0, 400);
}

// ---- connector resilience -------------------------------------------
//
// A boot call can fail when the action call itself rejects (cold
// action worker / the SDK's viewer-assertion auth-refresh handshake
// on a fresh production session), and the native code latches its
// error states without retrying. The bridge therefore:
//
//   - retries READ operations a bounded number of times with
//     backoff when the ACTION CALL ITSELF throws (the native
//     request never ran, so a retry cannot duplicate work); a
//     native HTTP error is a normal { status, body } result and is
//     never retried. Mutations are never auto-retried.
//     statistics_activity counts as a read: it is a local saved-data
//     projection (no Google collection), idempotent by contract.
//   - fase 4 (cold bootstrap via official agent task): when the
//     connector answers an operation with its concrete 503
//     engine_starting result (the engine is cold; a bootstrap
//     claim/dispatch has happened host-side), the bridge shows a
//     mount-level local status "Starting native engine…" and
//     polls getbootstrapstate every ~3s for up to ~5 minutes (see
//     engine-starting-retry.ts). On ready it retries the original
//     READ operation exactly once — a mutation/refresh is never
//     replayed automatically ("Engine ready — please retry"). On
//     blocked, on an engine_blocked result, or on timeout it shows
//     "Blocked: <reason>" and stops polling. Any real native
//     response, including native errors, ends the flow; non-503
//     failures are never retried here, and no timer runs while no
//     call is in flight.
//   - coalesces identical in-flight read calls (the native page
//     polls /api/status and re-reads caches concurrently at boot).
//   - surfaces the concrete connector error in a small adapter-owned
//     chip (operation + the action error's own message + a Retry
//     button) instead of leaving only the native generic states.

const READ_OPERATIONS = new Set<NativeOperation>([
  "statistics_get",
  "statistics_refresh_status",
  "statistics_activity",
  "publishing_get",
  "status_get",
  "categories_get",
]);

const RETRY_DELAYS_MS = [1000, 3000];
const inflightReads = new Map<string, Promise<NativeCallResult>>();

let chipEl: HTMLDivElement | null = null;
let chipTextEl: HTMLSpanElement | null = null;
// The chip carries either a connector error or a one-time
// not-connected note (link guard); a successful bridge call only
// clears a connector error, never the note.
let chipMode: "connector" | "note" = "connector";

function ensureChip(): HTMLDivElement | null {
  if (chipEl) return chipEl;
  const host = document.querySelector<HTMLElement>(".cs-native-root");
  if (!host) return null;
  const chip = document.createElement("div");
  chip.id = "csConnectorChip";
  chip.setAttribute("role", "alert");
  chip.style.cssText =
    "position:fixed;left:12px;bottom:12px;z-index:9999;max-width:min(520px,calc(100vw - 24px));" +
    "display:none;align-items:flex-start;gap:10px;padding:10px 12px;border-radius:10px;" +
    "border:1px solid var(--danger-color,#ff4136);background:var(--card-bg,#27272a);" +
    "color:var(--text-primary,#f0fdfa);font-size:12px;line-height:1.45;" +
    "box-shadow:0 10px 30px rgba(0,0,0,.45)";
  const text = document.createElement("span");
  text.style.cssText = "flex:1;word-break:break-word";
  const retry = document.createElement("button");
  retry.type = "button";
  retry.className = "btn btn-secondary";
  retry.textContent = "Retry";
  retry.addEventListener("click", () => {
    retry.disabled = true;
    void bridge("statistics_get")
      .then(() => {
        chipMode = "connector";
        hideConnectorError();
        window.location.reload();
      })
      .catch((err: unknown) => {
        retry.disabled = false;
        showConnectorError(
          "statistics_get",
          err instanceof Error ? err.message : String(err),
        );
      });
  });
  const close = document.createElement("button");
  close.type = "button";
  close.className = "btn btn-secondary";
  close.textContent = "×";
  close.setAttribute("aria-label", "Dismiss connector message");
  close.addEventListener("click", () => {
    chipMode = "connector";
    hideConnectorError();
  });
  chip.append(text, retry, close);
  host.appendChild(chip);
  chipEl = chip;
  chipTextEl = text;
  return chip;
}

function showConnectorError(operation: string, message: string) {
  const chip = ensureChip();
  if (!chip || !chipTextEl) return;
  chipMode = "connector";
  chipTextEl.textContent =
    `Native connector error — ${operation}: ${message} ` +
    "The page above shows the native offline state; Retry re-checks the connection.";
  chip.style.display = "flex";
}

function showChipNote(message: string) {
  const chip = ensureChip();
  if (!chip || !chipTextEl) return;
  chipMode = "note";
  chipTextEl.textContent = message;
  chip.style.display = "flex";
}

function hideConnectorError() {
  if (chipEl && chipMode === "connector") chipEl.style.display = "none";
}

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

// ---- cold-bootstrap status line (fase 4) --------------------------
//
// A mount-level local status, separate from the connector error
// chip and from the native UI (which stays untouched): shown only
// while a bootstrap flow is in flight or has reached a terminal
// note the user must act on. "Starting native engine…" while
// polling; cleared when a replayed read lands; "Engine ready —
// please retry" when a mutation must be retried by hand;
// "Blocked: <reason>" as the terminal blocked/timeout note.

let bootstrapStatusEl: HTMLDivElement | null = null;

function showBootstrapStatus(text: string) {
  const host = document.querySelector<HTMLElement>(".cs-native-root");
  if (!host) return;
  if (!bootstrapStatusEl) {
    const el = document.createElement("div");
    el.id = "csBootstrapStatus";
    el.setAttribute("role", "status");
    el.style.cssText =
      "position:fixed;left:12px;bottom:12px;z-index:9998;max-width:min(520px,calc(100vw - 24px));" +
      "padding:10px 12px;border-radius:10px;" +
      "border:1px solid var(--border-color,#3f3f46);background:var(--card-bg,#27272a);" +
      "color:var(--text-primary,#f0fdfa);font-size:12px;line-height:1.45;" +
      "box-shadow:0 10px 30px rgba(0,0,0,.45)";
    host.appendChild(el);
    bootstrapStatusEl = el;
  }
  bootstrapStatusEl.textContent = text;
  bootstrapStatusEl.style.display = "block";
}

function hideBootstrapStatus() {
  if (bootstrapStatusEl) bootstrapStatusEl.style.display = "none";
}

type Bridge = (
  operation: NativeOperation,
  args?: Record<string, unknown>,
) => Promise<NativeCallResult>;

const bridge: Bridge = async (operation, args) => {
  const isRead = READ_OPERATIONS.has(operation);
  const key = isRead ? `${operation}:${JSON.stringify(args ?? {})}` : null;
  if (key) {
    const existing = inflightReads.get(key);
    if (existing) return existing;
  }
  const run = (async (): Promise<NativeCallResult> => {
    // One connector call, with the pre-existing bounded retry for
    // ACTION-CALL throws (reads only). A resolved { status, body }
    // — including the connector's 503 engine-starting result — is
    // returned to the engine-starting wrapper below, never retried
    // here.
    const callOnce = async (): Promise<NativeCallResult> => {
      const attempts = isRead ? RETRY_DELAYS_MS.length + 1 : 1;
      let lastError: unknown = null;
      for (let attempt = 0; attempt < attempts; attempt++) {
        try {
          const res = await api.nativeChannelStatsCall({ operation, args });
          if (res.status === 401) document.dispatchEvent(new Event("muse-health-check"));
          hideConnectorError();
          return { status: res.status, body: res.body };
        } catch (err) {
          lastError = err;
          const delay = RETRY_DELAYS_MS[attempt];
          if (attempt < attempts - 1 && delay !== undefined) {
            await sleep(delay);
          }
        }
      }
      const message = describeActionError(lastError);
      showConnectorError(operation, message);
      throw lastError instanceof Error ? lastError : new Error(message);
    };
    // Fase 4 cold-bootstrap flow: an engine_starting result starts
    // the bounded getbootstrapstate poll with the mount-level
    // status line; a terminal note (blocked / ready-needs-retry)
    // stays visible after the call resolves, while a successful
    // ready replay clears the status.
    let bootstrapTerminalNote = false;
    const outcome = await withEngineStartingRetry(operation, callOnce, {
      getBootstrapState: async () => {
        const res = await api.getbootstrapstate({});
        return { state: res.state, reason: res.reason };
      },
      sleep,
      onStarting: () => {
        bootstrapTerminalNote = false;
        showBootstrapStatus("Starting native engine…");
      },
      onReadyNeedsRetry: () => {
        bootstrapTerminalNote = true;
        showBootstrapStatus("Engine ready — please retry");
      },
      onBlocked: (reason) => {
        if (reason === "auth_not_ready") document.dispatchEvent(new Event("muse-health-check"));
        bootstrapTerminalNote = true;
        showBootstrapStatus(`Blocked: ${reason}`);
      },
    });
    if (!bootstrapTerminalNote) hideBootstrapStatus();
    return outcome;
  })();
  if (key) {
    inflightReads.set(key, run);
    void run.then(
      () => inflightReads.delete(key),
      () => inflightReads.delete(key),
    );
  }
  return run;
};

// ---- statistics refresh: start-and-poll ------------------------------
//
// Native's POST /api/channel-statistics/refresh runs synchronously
// for >30s (Data + Analytics queries per channel) — past the Space
// action wall-clock budget — so the connector STARTS it in a
// detached host process and this poller keeps the native fetch
// pending until the run resolves. The native refresh button keeps
// its own busy/disabled state the whole time its fetch is
// unresolved; nothing here touches the button. Poll cadence ~3s;
// bounded at ~5 minutes. Resolution mirrors a direct native
// refresh exactly:
//   - success: the fresh statistics_get payload ({success, channels,
//     last_updated} — the same shape the native POST returns);
//   - native failure: the detached run's captured native response
//     (or a concrete synthesized error), so the native code shows
//     the error and keeps its last-good cache, as it does for a
//     failed direct refresh;
//   - deadline with the run still going: a concrete timeout error
//     in the same shape (the detached run may still land later;
//     the next page load picks it up from the native cache).

const REFRESH_POLL_INTERVAL_MS = 3000;
const REFRESH_POLL_DEADLINE_MS = 5 * 60 * 1000;

let refreshPollInFlight: Promise<NativeCallResult> | null = null;

function parseJsonObject(body: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(body);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    /* not JSON */
  }
  return null;
}

function refreshFailureResult(
  status: Record<string, unknown>,
): NativeCallResult {
  const httpStatus =
    typeof status.http_status === "number" && status.http_status >= 100
      ? status.http_status
      : 502;
  const body =
    typeof status.body === "string" && status.body
      ? status.body
      : JSON.stringify({
          success: false,
          error:
            typeof status.error === "string"
              ? status.error
              : "The overview refresh failed.",
        });
  return { status: httpStatus, body };
}

function runStatisticsRefresh(): Promise<NativeCallResult> {
  // Concurrent refresh fetches share one poller (the host coalesces
  // the underlying native POST as well).
  if (refreshPollInFlight) return refreshPollInFlight;
  const run = (async (): Promise<NativeCallResult> => {
    const start = await bridge("statistics_refresh");
    const startData = parseJsonObject(start.body);
    if (start.status !== 200 || !startData || startData.success !== true) {
      // The start itself failed concretely (the connector's own
      // error body) — hand it to the native code unchanged.
      return start;
    }
    const baseline =
      typeof startData.baseline_last_updated === "string"
        ? startData.baseline_last_updated
        : null;
    const deadline = Date.now() + REFRESH_POLL_DEADLINE_MS;
    while (Date.now() < deadline) {
      await sleep(REFRESH_POLL_INTERVAL_MS);
      // The detached run's state first: a failed run must surface
      // even when the cache never moves, and a succeeded run
      // resolves through a fresh cache read.
      let status: Record<string, unknown> | null = null;
      try {
        const statusRes = await bridge("statistics_refresh_status");
        status = parseJsonObject(statusRes.body);
      } catch {
        // A status-read hiccup does not end the wait; the cache
        // check below still runs and the deadline still bounds it.
      }
      if (status && status.state === "failed") {
        return refreshFailureResult(status);
      }
      if (status && status.state === "succeeded") {
        return await bridge("statistics_get");
      }
      try {
        const get = await bridge("statistics_get");
        const data = parseJsonObject(get.body);
        const lastUpdated =
          typeof data?.last_updated === "string" ? data.last_updated : null;
        if (lastUpdated && (!baseline || lastUpdated > baseline)) {
          return get;
        }
      } catch {
        // Keep polling until the deadline.
      }
    }
    // Deadline: one last state read so a run that finished (or
    // failed) right at the boundary still resolves concretely.
    try {
      const statusRes = await bridge("statistics_refresh_status");
      const status = parseJsonObject(statusRes.body);
      if (status && status.state === "succeeded") {
        return await bridge("statistics_get");
      }
      if (status && status.state === "failed") {
        return refreshFailureResult(status);
      }
    } catch {
      // Fall through to the timeout result.
    }
    return {
      status: 502,
      body: JSON.stringify({
        success: false,
        error:
          "The overview refresh did not finish within 5 minutes. " +
          "It may still complete in the background; reopening the page then shows the new overview. " +
          "The data above is still the previous overview.",
      }),
    };
  })();
  refreshPollInFlight = run;
  void run.then(
    () => {
      if (refreshPollInFlight === run) refreshPollInFlight = null;
    },
    () => {
      if (refreshPollInFlight === run) refreshPollInFlight = null;
    },
  );
  return run;
}

// ---- localStorage bridge ----------------------------------------------
//
// The bundled native frontend persists selection keys in
// localStorage (base.html theme; the statistics inline script's
// mini-chart period / RPM basis / privacy mode; channel_activity's
// upcoming + horizon; Publishing view and channel comparison layout). Under the
// viewer's opaque origin the real localStorage throws on access, so
// the mount replaces it with this shim BEFORE any native script
// runs: reads/writes hit an in-memory map that is hydrated from the
// Space's durable store before boot, and allowlisted writes are
// saved back (debounced). Defaults stay the native code's own: a
// key with no stored value reads null, exactly like a fresh native
// profile.

const lsMemory = new Map<string, string>();
let lsSaveTimer: ReturnType<typeof setTimeout> | null = null;

function persistLocalStorage() {
  if (lsSaveTimer) clearTimeout(lsSaveTimer);
  lsSaveTimer = setTimeout(() => {
    lsSaveTimer = null;
    const entries: Record<string, string> = {};
    for (const key of LS_DURABLE_KEYS) {
      const value = lsMemory.get(key);
      // An oversized layout stays available for this session without blocking
      // a privacy or theme change from being saved.
      if (value !== undefined && isNativeSelection(key, value)) entries[key] = value;
    }
    if (Object.keys(entries).length === 0) return;
    void api.setNativeLocalStorage({ entries }).catch(() => undefined);
  }, 250);
}

const lsShim = {
  getItem(key: string): string | null {
    const value = lsMemory.get(String(key));
    return value === undefined ? null : value;
  },
  setItem(key: string, value: string): void {
    const k = String(key);
    const next = String(value);
    if (k === "channelComparison.v1") {
      const help = document.querySelector('label[for="csViewName"] small');
      if (help) help.textContent = isNativeSelection(k, next)
        ? "Optional · this Space" : "Session only · shorten the list or remove @ from view names";
    }
    if (lsMemory.get(k) === next) return;
    lsMemory.set(k, next);
    if (LS_DURABLE_KEYS.has(k)) persistLocalStorage();
  },
  removeItem(key: string): void {
    const k = String(key);
    lsMemory.delete(k);
    if (LS_DURABLE_KEYS.has(k)) persistLocalStorage();
  },
  clear(): void {
    lsMemory.clear();
    persistLocalStorage();
  },
  key(index: number): string | null {
    return [...lsMemory.keys()][index] ?? null;
  },
  get length(): number {
    return lsMemory.size;
  },
};

let localStorageBridgeInstalled = false;

function installLocalStorageBridge() {
  if (localStorageBridgeInstalled) return;
  localStorageBridgeInstalled = true;
  try {
    Object.defineProperty(window, "localStorage", {
      value: lsShim,
      configurable: true,
      writable: true,
    });
  } catch (err) {
    // If the platform refuses the replacement, the native code's
    // own try/catch sites still survive; record it as QC evidence.
    console.error(
      `[channel-analytics] localStorage bridge could not be installed: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

async function hydrateLocalStorage() {
  try {
    const res = await api.getNativeLocalStorage({});
    for (const [key, value] of Object.entries(res.entries)) {
      if (isNativeSelection(key, value)) lsMemory.set(key, value);
    }
  } catch {
    // No stored selections: the native defaults apply, exactly as
    // on a fresh native profile.
  }
}

// ---- native page-link guard -------------------------------------------
//
// The bundled native code renders anchors to native PAGES outside
// the Space surface: /re-authenticate/<channel> ("Enable earnings" /
// "Reconnect Analytics") and older Publishing panels' upload link
// (/fitur_tambahan/yt_upload). Those routes must never be called
// from the Space (no re-authentication flow, no second app), and
// following them would navigate the sandboxed viewer to a dead
// internal URL. The guard intercepts exactly same-origin absolute
// path links, leaves every external link (YouTube Studio, watch
// pages, Google Cloud Console) untouched, and explains concretely.

let linkGuardInstalled = false;

function installNativeLinkGuard() {
  if (linkGuardInstalled) return;
  linkGuardInstalled = true;
  document.addEventListener(
    "click",
    (event) => {
      const target = event.target as Element | null;
      const anchor = target?.closest?.("a[href]") as
        | HTMLAnchorElement
        | null
        | undefined;
      if (!anchor) return;
      const href = anchor.getAttribute("href") ?? "";
      if (!href.startsWith("/") || href.startsWith("//")) return;
      event.preventDefault();
      showChipNote(
        `Not connected through this Space: ${href.slice(0, 120)} — ` +
          "native account/page routes (re-authentication, the native upload page) stay outside the Channel Analytics Space; nothing was opened or changed.",
      );
    },
    true,
  );
}

// ---- async dialog hooks ----------------------------------------------
//
// The host-modal surface for the bundled bundle's one transformed
// call site (see the module header, point 3):
//   await window.__csConfirmHook(message)  -> boolean
//   await window.__csAlertHook(message)    -> void
//   await window.__csPromptHook(message, defaultValue) -> string | null
// A native-structured modal (dialog + header + body + footer with
// the base theme's .btn buttons) returns the REAL user decision.
// Cancel button, Escape, and backdrop click all resolve as cancel
// (confirm: false, prompt: null); nothing ever auto-approves and no
// guard is bypassed. Calls are serialized so dialogs never stack.

declare global {
  interface Window {
    __csReadOnlyPublishing?: boolean;
    __csConfirmHook?: (message: string) => Promise<boolean>;
    __csAlertHook?: (message: string) => Promise<void>;
    __csPromptHook?: (
      message: string,
      defaultValue?: string,
    ) => Promise<string | null>;
  }
}

let hookQueue: Promise<void> = Promise.resolve();

function enqueueHook<T>(fn: () => Promise<T>): Promise<T> {
  const run = hookQueue.then(fn, fn);
  hookQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

type HookKind = "confirm" | "alert" | "prompt";

function runHookDialog(
  kind: HookKind,
  message: string,
  defaultValue: string,
): Promise<string | boolean | null> {
  return new Promise((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.className = "cs-hook-dialog";
    dialog.setAttribute(
      "aria-label",
      kind === "confirm"
        ? "Confirmation"
        : kind === "alert"
          ? "Information"
          : "Enter a value",
    );
    const header = document.createElement("header");
    const title = document.createElement("h2");
    title.textContent =
      kind === "confirm"
        ? "Confirmation"
        : kind === "alert"
          ? "Information"
          : "Enter a value";
    header.appendChild(title);
    const body = document.createElement("p");
    body.className = "cs-hook-message";
    body.style.whiteSpace = "pre-wrap";
    body.textContent = message;
    dialog.append(header, body);

    let input: HTMLInputElement | null = null;
    if (kind === "prompt") {
      const field = document.createElement("div");
      field.className = "cs-hook-field";
      input = document.createElement("input");
      input.type = "text";
      input.value = defaultValue;
      input.setAttribute("aria-label", "Value");
      field.appendChild(input);
      dialog.appendChild(field);
    }

    const footer = document.createElement("footer");
    footer.style.cssText =
      "display:flex;align-items:center;justify-content:flex-end;gap:8px";
    const status = document.createElement("span");
    status.setAttribute("role", "status");
    footer.appendChild(status);

    let settled = false;
    const settle = (value: string | boolean | null) => {
      if (settled) return;
      settled = true;
      if (dialog.open) dialog.close();
      dialog.remove();
      resolve(value);
    };

    if (kind !== "alert") {
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.className = "btn btn-secondary";
      cancel.textContent = "Cancel";
      cancel.addEventListener("click", () =>
        settle(kind === "confirm" ? false : null),
      );
      footer.appendChild(cancel);
    }
    const ok = document.createElement("button");
    ok.type = "button";
    ok.className = "btn btn-primary";
    ok.textContent = kind === "confirm" ? "Continue" : "OK";
    ok.addEventListener("click", () =>
      settle(kind === "confirm" ? true : kind === "prompt" ? (input?.value ?? "") : null),
    );
    footer.appendChild(ok);
    dialog.appendChild(footer);

    // Escape (the dialog 'cancel' event) and backdrop clicks both
    // resolve as cancel — never as approval.
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      settle(kind === "confirm" ? false : null);
    });
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) {
        settle(kind === "confirm" ? false : null);
      }
    });
    if (input) {
      input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          settle(input.value);
        }
      });
    }

    document.body.appendChild(dialog);
    dialog.showModal();
    if (input) {
      input.focus();
      input.select();
    } else if (kind === "confirm") {
      // Safe default: focus sits on Cancel, so an accidental Enter
      // cancels instead of approving.
      footer.querySelector<HTMLButtonElement>(".btn.btn-secondary")?.focus();
    } else {
      ok.focus();
    }
  });
}

let dialogHooksInstalled = false;

export function installDialogHooks() {
  if (dialogHooksInstalled) return;
  dialogHooksInstalled = true;
  window.__csConfirmHook = (message: string) =>
    enqueueHook(async () => {
      const result = await runHookDialog("confirm", message, "");
      return result === true;
    });
  window.__csAlertHook = (message: string) =>
    enqueueHook(async () => {
      await runHookDialog("alert", message, "");
    });
  window.__csPromptHook = (message: string, defaultValue?: string) =>
    enqueueHook(async () => {
      const result = await runHookDialog(
        "prompt",
        message,
        defaultValue ?? "",
      );
      return typeof result === "string" ? result : null;
    });
}

// ---- transport --------------------------------------------------------

function jsonResponse(status: number, body: string): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function gapResponse(path: string, why: string): Response {
  return jsonResponse(
    501,
    JSON.stringify({
      success: false,
      error: `Not available through the Channel Analytics Space connector: ${path} — ${why}`,
    }),
  );
}

const GAP_SCHEDULE =
  "the publishing schedule write is not connected through this Space — schedule edits stay outside the Space by design (named gap, phase-3).";

const STATS = "/api/channel-statistics";
const PUB = "/api/channel-publishing";

type Route =
  | { operation: NativeOperation; args?: Record<string, unknown> }
  | { gap: string };

function parseBody(init: RequestInit | undefined): Record<string, unknown> {
  if (!init || typeof init.body !== "string") return {};
  try {
    const parsed: unknown = JSON.parse(init.body);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    /* non-JSON body: native API calls are JSON; treat as empty */
  }
  return {};
}

function routeNative(
  method: string,
  path: string,
  body: Record<string, unknown>,
): Route | null {
  if (path === "/api/status") {
    return method === "GET"
      ? { operation: "status_get" }
      : { gap: `no connector operation is mapped for ${method} ${path}.` };
  }
  if (path === "/api/categories") {
    return method === "GET"
      ? { operation: "categories_get" }
      : { gap: `no connector operation is mapped for ${method} ${path}.` };
  }
  if (path === STATS) {
    return method === "GET"
      ? { operation: "statistics_get" }
      : { gap: `no connector operation is mapped for ${method} ${path}.` };
  }
  if (path === `${STATS}/refresh`) {
    // The native overview refresh: the connector's operation takes
    // no body (any body the caller built is dropped here, matching
    // the native route, which reads none).
    return method === "POST"
      ? { operation: "statistics_refresh" }
      : { gap: `no connector operation is mapped for ${method} ${path}.` };
  }
  if (path === `${STATS}/detail`) {
    return method === "POST"
      ? { operation: "statistics_detail", args: body }
      : { gap: `no connector operation is mapped for ${method} ${path}.` };
  }
  if (path === `${STATS}/content`) {
    return method === "POST"
      ? { operation: "statistics_content", args: body }
      : { gap: `no connector operation is mapped for ${method} ${path}.` };
  }
  if (path === `${STATS}/activity`) {
    return method === "POST"
      ? { operation: "statistics_activity", args: body }
      : { gap: `no connector operation is mapped for ${method} ${path}.` };
  }
  if (path === PUB) {
    return method === "GET"
      ? { operation: "publishing_get" }
      : { gap: `no connector operation is mapped for ${method} ${path}.` };
  }
  if (path === `${PUB}/refresh`) {
    return method === "POST"
      ? { operation: "publishing_refresh", args: body }
      : { gap: `no connector operation is mapped for ${method} ${path}.` };
  }
  if (path === `${PUB}/schedule`) {
    // Deliberately NOT mapped, for every method: the schedule write
    // must not cross the Space boundary in this phase.
    return { gap: GAP_SCHEDULE };
  }
  if (path === "/api" || path.startsWith("/api/")) {
    return { gap: `no connector operation is mapped for ${method} ${path}.` };
  }
  return null;
}

let transportInstalled = false;

export function installNativeTransport() {
  if (transportInstalled) return;
  transportInstalled = true;
  const originalFetch = window.fetch.bind(window);

  const adapterFetch = async (
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> => {
    const rawUrl =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    // Parse for ROUTING ONLY against the fixed synthetic base (see
    // parseRouteUrl): the viewer's blob: document URL cannot be a
    // resolution base, and falling back to the network here is what
    // would let native API requests escape the mapper.
    const url = parseRouteUrl(rawUrl);
    const path = url?.pathname ?? "";
    const isNativeApi = path === "/api" || path.startsWith("/api/");
    if (!url || !isNativeApi) {
      return originalFetch(input, init);
    }
    const method = (
      init?.method ??
      (typeof input === "object" && "method" in input ? input.method : "GET") ??
      "GET"
    ).toUpperCase();
    let body: Record<string, unknown> = {};
    if (init?.body !== undefined) {
      body = parseBody(init);
    } else if (typeof input === "object" && "clone" in input && method !== "GET") {
      try {
        body = parseBody({ body: await (input as Request).clone().text() });
      } catch {
        body = {};
      }
    }
    const route = routeNative(method, path, body);
    if (!route) return originalFetch(input, init);
    if ("gap" in route) return gapResponse(path, route.gap);
    try {
      // The overview refresh resolves through the start-and-poll
      // poller (the native fetch stays pending while the detached
      // native refresh runs); every other operation is one bridge
      // call.
      const result =
        route.operation === "statistics_refresh"
          ? await runStatisticsRefresh()
          : await bridge(route.operation, route.args);
      return jsonResponse(result.status, result.body);
    } catch (err) {
      // The native code treats a failed fetch as "backend unavailable"
      // and keeps its last good state; surface a 502 JSON error in the
      // same shape instead of fabricating a success. The error text is
      // the concrete connector failure (operation + the action
      // error's own message), never a generic placeholder.
      const detail = describeActionError(err);
      return jsonResponse(
        502,
        JSON.stringify({
          success: false,
          error: `Native connector call ${route.operation} failed: ${detail}`,
        }),
      );
    }
  };

  // No bundled native code uses XMLHttpRequest; the guard exists so
  // an /api/ XHR can never escape the mapper to the Space origin —
  // it receives the same concrete 501 JSON shape as a fetch gap.
  const OriginalXHR = window.XMLHttpRequest;
  class NativeGapXHR extends OriginalXHR {
    private gapPath: string | null = null;
    override open(
      method: string,
      url: string | URL,
      async?: boolean,
      username?: string | null,
      password?: string | null,
    ): void {
      const parsed = parseRouteUrl(String(url));
      const path = parsed?.pathname ?? "";
      if (path === "/api" || path.startsWith("/api/")) {
        this.gapPath = path;
        return;
      }
      super.open(method, url, async ?? true, username, password);
    }
    override send(body?: Document | XMLHttpRequestBodyInit | null): void {
      if (this.gapPath !== null) {
        const path = this.gapPath;
        setTimeout(() => {
          const text = JSON.stringify({
            success: false,
            error: `Not available through the Channel Analytics Space connector: ${path} — XMLHttpRequest is not a mapped native transport in this Space.`,
          });
          Object.defineProperty(this, "readyState", { value: 4 });
          Object.defineProperty(this, "status", { value: 501 });
          Object.defineProperty(this, "responseText", { value: text });
          Object.defineProperty(this, "response", { value: text });
          this.dispatchEvent(new Event("readystatechange"));
          this.dispatchEvent(new Event("load"));
          this.dispatchEvent(new Event("loadend"));
        }, 0);
        return;
      }
      super.send(body);
    }
  }
  window.XMLHttpRequest = NativeGapXHR;

  window.fetch = Object.assign(adapterFetch, {
    preconnect: originalFetch.preconnect?.bind(originalFetch),
  });
}
// ---- inline-handler bridge -------------------------------------------
//
// See the module header (point 6) for the root-cause finding. This
// section contains: the CSP/scope diagnostic (securitypolicyviolation
// trace + live probe, recorded to the console as QC evidence), the
// global-lexical scope probe for the four let/const globals
// handler bodies reference, a constrained tokenizer/parser/evaluator
// for the handler grammar, and the DOM bridge (whole-document
// initial scan + MutationObserver + property supersede). The
// evaluator preserves receiver binding on every member call: a
// callee reached through member/index access is invoked with its
// object as `this`, including chains rooted at `this` and chains
// through call results — this.closest('dialog').close() evaluates
// closest on the element, then close() on the returned dialog; a
// bare callee is invoked with the element as `this`, matching
// inline-handler semantics. Methods are never extracted bare.

type ScopeBridge = {
  has(name: string): boolean;
  get(name: string): unknown;
  set(name: string, value: unknown): boolean;
};

declare global {
  interface Window {
    __csScopeBridge?: ScopeBridge;
    __csInlineHandlerProbe?: number;
  }
}

// A classic script runs in the same global scope as the native
// modules, so its closures can read/write the native top-level
// let/const bindings that never become window properties. The name
// set is fixed — exactly the lexical globals the bundled handler
// attributes reference (enumerated from the sources) — and every
// access is guarded: an absent binding reads as undefined and a
// failed write reports false instead of throwing.
const SCOPE_PROBE_SOURCE = `
window.__csScopeBridge = (function () {
  var READABLE = {
    ChannelInsights: function () { return ChannelInsights; },
    ChannelContent: function () { return ChannelContent; },
    ChannelActivity: function () { return ChannelActivity; },
    miniChartTimeframe: function () { return miniChartTimeframe; }
  };
  var WRITABLE = {};
  function own(obj, name) { return Object.prototype.hasOwnProperty.call(obj, name); }
  return {
    has: function (name) { return own(READABLE, name) || own(WRITABLE, name); },
    get: function (name) {
      if (!own(READABLE, name)) return undefined;
      try { return READABLE[name](); } catch (e) { return undefined; }
    },
    set: function (name, value) {
      if (!own(WRITABLE, name)) return false;
      try { WRITABLE[name](value); return true; } catch (e) { return false; }
    }
  };
})();
`;

// ---- CSP / scope diagnostic ------------------------------------------

type CspViolation = { directive: string; blockedURI: string };
const cspViolations: CspViolation[] = [];
let inlineProbeRan: boolean | null = null;
let handlerDiagnosticsInstalled = false;

function installHandlerDiagnostics() {
  if (handlerDiagnosticsInstalled) return;
  handlerDiagnosticsInstalled = true;
  document.addEventListener("securitypolicyviolation", (event) => {
    if (event.violatedDirective.startsWith("script-src")) {
      cspViolations.push({
        directive: event.violatedDirective,
        blockedURI: event.blockedURI,
      });
    }
  });
}

// A self-contained probe handler (no native global involved): if it
// does not run on a synthetic click, inline handler attributes are
// blocked in THIS viewer regardless of scope. Runs synchronously,
// before the bridge scan, on an adapter-owned element.
function probeInlineHandlers(root: HTMLElement) {
  const probe = document.createElement("button");
  probe.type = "button";
  probe.hidden = true;
  probe.setAttribute(
    "onclick",
    "window.__csInlineHandlerProbe=(window.__csInlineHandlerProbe||0)+1",
  );
  root.appendChild(probe);
  probe.click();
  probe.remove();
  inlineProbeRan = (window.__csInlineHandlerProbe ?? 0) > 0;
}

function showHandlerDiagnostic() {
  const scopeOk =
    typeof (window as unknown as Record<string, unknown>)["sortTable"] ===
      "function" &&
    (window.__csScopeBridge?.has("ChannelInsights") ?? false);
  const violation =
    cspViolations.find((v) => v.directive.includes("attr")) ??
    cspViolations[0];
  let headline: string;
  if (inlineProbeRan === false) {
    headline =
      "Inline-handler diagnostic — this viewer BLOCKS the native inline " +
      "event handlers: the adapter's probe handler did not run" +
      (violation
        ? `; securitypolicyviolation ${violation.directive} (blockedURI: ${violation.blockedURI})`
        : "") +
      (scopeOk
        ? ". Native handler functions ARE in global scope (typeof sortTable === 'function', ChannelInsights reachable through the scope probe), so the dead layer is the CSP inline-attribute block (script-src-attr), not a scope miss."
        : ". Native handler functions are not all in global scope either; the bridge resolves them through its scope registry regardless.");
  } else {
    headline =
      "Inline-handler diagnostic — inline handlers run in this viewer " +
      `(probe fired; native functions ${scopeOk ? "are" : "are not all"} in global scope); ` +
      "the adapter bridge serves them exactly once either way.";
  }
  const coverage =
    `Bridge coverage: ${bridgeStats.bridged}/${bridgeStats.found} handler attributes connected` +
    (bridgeStats.uncovered > 0
      ? `; ${bridgeStats.uncovered} outside the covered grammar (${bridgeStats.uncoveredSamples.join(" | ")})`
      : "; 0 uncovered") +
    ".";
  // The verdict + coverage are build/QC evidence, not product UI:
  // they go to the console only, in every state. The product
  // surface shows only real operational errors (connector/action
  // failures with message + status + code + detail, via the
  // connector chip) — never a diagnostic banner.
  console.info(`[channel-analytics] ${headline} ${coverage}`);
}

// ---- handler grammar: tokenizer ---------------------------------------

type Token =
  | { kind: "num"; value: number }
  | { kind: "str"; value: string }
  | { kind: "ident"; value: string }
  | { kind: "punct"; value: string };

function tokenizeHandler(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const isIdStart = (c: string) => /[A-Za-z_$]/.test(c);
  const isIdChar = (c: string) => /[A-Za-z0-9_$]/.test(c);
  while (i < source.length) {
    const c = source[i] ?? "";
    if (c === " " || c === "\t" || c === "\n" || c === "\r") {
      i++;
      continue;
    }
    if (c === "'" || c === '"') {
      let j = i + 1;
      let out = "";
      while (j < source.length && source[j] !== c) {
        if (source[j] === "\\") {
          const n = source[j + 1] ?? "";
          out +=
            n === "n" ? "\n" : n === "t" ? "\t" : n === "r" ? "\r" : n === "0" ? "\0" : n;
          j += 2;
        } else {
          out += source[j];
          j++;
        }
      }
      if (j >= source.length) throw new Error("unterminated string literal");
      tokens.push({ kind: "str", value: out });
      i = j + 1;
      continue;
    }
    if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(source[i + 1] ?? ""))) {
      let j = i;
      while (j < source.length && /[0-9.]/.test(source[j] ?? "")) j++;
      if (source[j] === "e" || source[j] === "E") {
        let k = j + 1;
        if (source[k] === "+" || source[k] === "-") k++;
        if (/[0-9]/.test(source[k] ?? "")) {
          while (k < source.length && /[0-9]/.test(source[k] ?? "")) k++;
          j = k;
        }
      }
      const raw = source.slice(i, j);
      const value = Number(raw);
      if (Number.isNaN(value)) throw new Error(`bad number literal ${raw}`);
      tokens.push({ kind: "num", value });
      i = j;
      continue;
    }
    if (isIdStart(c)) {
      let j = i;
      while (j < source.length && isIdChar(source[j] ?? "")) j++;
      tokens.push({ kind: "ident", value: source.slice(i, j) });
      i = j;
      continue;
    }
    const three = source.slice(i, i + 3);
    if (three === "===" || three === "!==") {
      tokens.push({ kind: "punct", value: three });
      i += 3;
      continue;
    }
    const two = source.slice(i, i + 2);
    if (["==", "!=", "<=", ">=", "&&", "||", "=>", "?."].includes(two)) {
      tokens.push({ kind: "punct", value: two });
      i += 2;
      continue;
    }
    if ("(){}[].,;:?=!<>+-*/%".includes(c)) {
      tokens.push({ kind: "punct", value: c });
      i++;
      continue;
    }
    throw new Error(`unexpected character ${JSON.stringify(c)}`);
  }
  return tokens;
}

// ---- handler grammar: parser ------------------------------------------

type ExprNode =
  | { type: "literal"; value: unknown }
  | { type: "ident"; name: string }
  | { type: "this" }
  | { type: "member"; object: ExprNode; property: string }
  | { type: "index"; object: ExprNode; index: ExprNode }
  | { type: "call"; callee: ExprNode; args: ExprNode[] }
  | { type: "unary"; op: string; arg: ExprNode }
  | { type: "binary"; op: string; left: ExprNode; right: ExprNode }
  | { type: "cond"; test: ExprNode; cons: ExprNode; alt: ExprNode }
  | { type: "assign"; target: ExprNode; value: ExprNode }
  | { type: "object"; entries: { key: string; value: ExprNode }[] }
  | { type: "array"; items: ExprNode[] }
  | {
      type: "func";
      params: string[];
      body: StmtNode[] | null;
      exprBody: ExprNode | null;
    };

type StmtNode =
  | { type: "expr"; expr: ExprNode }
  | { type: "if"; test: ExprNode; then: StmtNode[]; els: StmtNode[] | null }
  | { type: "return"; expr: ExprNode | null }
  | { type: "block"; body: StmtNode[] };

const BINARY_PRECEDENCE: Record<string, number> = {
  "||": 1,
  "&&": 2,
  "==": 3,
  "!=": 3,
  "===": 3,
  "!==": 3,
  "<": 4,
  "<=": 4,
  ">": 4,
  ">=": 4,
  "+": 5,
  "-": 5,
  "*": 6,
  "/": 6,
  "%": 6,
};

class HandlerParser {
  private pos = 0;
  constructor(private readonly tokens: Token[]) {}

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }
  private advance(): Token | undefined {
    return this.tokens[this.pos++];
  }
  private atPunct(value: string): boolean {
    const t = this.peek();
    return t?.kind === "punct" && t.value === value;
  }
  private eatPunct(value: string): boolean {
    if (!this.atPunct(value)) return false;
    this.pos++;
    return true;
  }
  private expectPunct(value: string) {
    if (!this.eatPunct(value)) throw new Error(`expected '${value}'`);
  }
  private atIdent(value?: string): boolean {
    const t = this.peek();
    return t?.kind === "ident" && (value === undefined || t.value === value);
  }
  private expectIdent(): string {
    const t = this.advance();
    if (!t || t.kind !== "ident") throw new Error("expected identifier");
    return t.value;
  }

  parseProgram(): StmtNode[] {
    const body = this.parseStatements(false);
    if (this.pos < this.tokens.length) throw new Error("trailing tokens");
    return body;
  }

  private parseStatements(inBlock: boolean): StmtNode[] {
    const out: StmtNode[] = [];
    for (;;) {
      while (this.eatPunct(";")) {
        /* empty statements */
      }
      if (this.pos >= this.tokens.length) break;
      if (inBlock && this.atPunct("}")) break;
      out.push(this.parseStatement());
    }
    return out;
  }

  private parseStatementOrBlock(): StmtNode[] {
    if (this.atPunct("{")) {
      this.advance();
      const body = this.parseStatements(true);
      this.expectPunct("}");
      return body;
    }
    return [this.parseStatement()];
  }

  private parseStatement(): StmtNode {
    if (this.atIdent("if")) {
      this.advance();
      this.expectPunct("(");
      const test = this.parseExpr();
      this.expectPunct(")");
      const then = this.parseStatementOrBlock();
      let els: StmtNode[] | null = null;
      if (this.atIdent("else")) {
        this.advance();
        els = this.parseStatementOrBlock();
      }
      return { type: "if", test, then, els };
    }
    if (this.atIdent("return")) {
      this.advance();
      if (
        this.pos >= this.tokens.length ||
        this.atPunct(";") ||
        this.atPunct("}")
      ) {
        return { type: "return", expr: null };
      }
      return { type: "return", expr: this.parseExpr() };
    }
    if (this.atPunct("{")) {
      return { type: "block", body: this.parseStatementOrBlock() };
    }
    return { type: "expr", expr: this.parseExpr() };
  }

  private parseExpr(): ExprNode {
    return this.parseAssign();
  }

  private parseAssign(): ExprNode {
    const left = this.parseCond();
    if (this.atPunct("=")) {
      if (left.type !== "ident" && left.type !== "member" && left.type !== "index") {
        throw new Error("invalid assignment target");
      }
      this.advance();
      return { type: "assign", target: left, value: this.parseAssign() };
    }
    return left;
  }

  private parseCond(): ExprNode {
    const test = this.parseBinary(1);
    if (this.eatPunct("?")) {
      const cons = this.parseAssign();
      this.expectPunct(":");
      const alt = this.parseAssign();
      return { type: "cond", test, cons, alt };
    }
    return test;
  }

  private parseBinary(minPrec: number): ExprNode {
    let left = this.parseUnary();
    for (;;) {
      const t = this.peek();
      if (!t || t.kind !== "punct") break;
      const prec = BINARY_PRECEDENCE[t.value];
      if (prec === undefined || prec < minPrec) break;
      this.advance();
      const right = this.parseBinary(prec + 1);
      left = { type: "binary", op: t.value, left, right };
    }
    return left;
  }

  private parseUnary(): ExprNode {
    const t = this.peek();
    if (
      t?.kind === "punct" &&
      (t.value === "!" || t.value === "-" || t.value === "+")
    ) {
      this.advance();
      return { type: "unary", op: t.value, arg: this.parseUnary() };
    }
    if (this.atIdent("typeof")) {
      this.advance();
      return { type: "unary", op: "typeof", arg: this.parseUnary() };
    }
    return this.parsePostfix();
  }

  private parsePostfix(): ExprNode {
    let expr = this.parsePrimary();
    for (;;) {
      if (this.eatPunct(".") || this.eatPunct("?.")) {
        expr = { type: "member", object: expr, property: this.expectIdent() };
        continue;
      }
      if (this.atPunct("[")) {
        this.advance();
        const index = this.parseExpr();
        this.expectPunct("]");
        expr = { type: "index", object: expr, index };
        continue;
      }
      if (this.atPunct("(")) {
        this.advance();
        const args: ExprNode[] = [];
        if (!this.atPunct(")")) {
          for (;;) {
            args.push(this.parseAssign());
            if (!this.eatPunct(",")) break;
          }
        }
        this.expectPunct(")");
        expr = { type: "call", callee: expr, args };
        continue;
      }
      break;
    }
    return expr;
  }

  private parseParams(): string[] {
    this.expectPunct("(");
    const params: string[] = [];
    if (!this.atPunct(")")) {
      for (;;) {
        params.push(this.expectIdent());
        if (!this.eatPunct(",")) break;
      }
    }
    this.expectPunct(")");
    return params;
  }

  private parseFunctionBody(): { body: StmtNode[] | null; exprBody: ExprNode | null } {
    if (this.atPunct("{")) {
      this.advance();
      const body = this.parseStatements(true);
      this.expectPunct("}");
      return { body, exprBody: null };
    }
    return { body: null, exprBody: this.parseAssign() };
  }

  private parsePrimary(): ExprNode {
    const t = this.peek();
    if (!t) throw new Error("unexpected end of handler");
    if (t.kind === "num" || t.kind === "str") {
      this.advance();
      return { type: "literal", value: t.value };
    }
    if (t.kind === "punct" && t.value === "(") {
      // Arrow function with parenthesized params, or a parenthesized
      // expression: try the arrow shape, restore on failure.
      const save = this.pos;
      try {
        const params = this.parseParams();
        if (!this.eatPunct("=>")) throw new Error("not an arrow function");
        const { body, exprBody } = this.parseFunctionBody();
        return { type: "func", params, body, exprBody };
      } catch {
        this.pos = save;
      }
      this.advance();
      const inner = this.parseExpr();
      this.expectPunct(")");
      return inner;
    }
    if (t.kind === "punct" && t.value === "{") {
      this.advance();
      const entries: { key: string; value: ExprNode }[] = [];
      if (!this.atPunct("}")) {
        for (;;) {
          const keyTok = this.advance();
          if (!keyTok || (keyTok.kind !== "ident" && keyTok.kind !== "str")) {
            throw new Error("expected object key");
          }
          this.expectPunct(":");
          entries.push({ key: String(keyTok.value), value: this.parseAssign() });
          if (!this.eatPunct(",")) break;
          if (this.atPunct("}")) break;
        }
      }
      this.expectPunct("}");
      return { type: "object", entries };
    }
    if (t.kind === "punct" && t.value === "[") {
      this.advance();
      const items: ExprNode[] = [];
      if (!this.atPunct("]")) {
        for (;;) {
          items.push(this.parseAssign());
          if (!this.eatPunct(",")) break;
        }
      }
      this.expectPunct("]");
      return { type: "array", items };
    }
    if (t.kind === "ident") {
      this.advance();
      switch (t.value) {
        case "this":
          return { type: "this" };
        case "true":
          return { type: "literal", value: true };
        case "false":
          return { type: "literal", value: false };
        case "null":
          return { type: "literal", value: null };
        case "undefined":
          return { type: "literal", value: undefined };
        case "function": {
          if (this.atIdent()) this.advance(); // optional name
          const params = this.parseParams();
          const { body } = this.parseFunctionBody();
          return { type: "func", params, body, exprBody: null };
        }
        default:
          break;
      }
      if (this.eatPunct("=>")) {
        const { body, exprBody } = this.parseFunctionBody();
        return { type: "func", params: [t.value], body, exprBody };
      }
      return { type: "ident", name: t.value };
    }
    throw new Error(`unexpected token ${JSON.stringify(t.value)}`);
  }
}

// ---- handler grammar: evaluator ----------------------------------------

type HandlerEnv = {
  element: Element;
  event: Event;
  locals: Map<string, unknown>;
};

function resolveIdent(name: string, env: HandlerEnv): unknown {
  if (env.locals.has(name)) return env.locals.get(name);
  if (name === "event") return env.event;
  const scope = window.__csScopeBridge;
  if (scope?.has(name)) return scope.get(name);
  if (name in window) {
    return (window as unknown as Record<string, unknown>)[name];
  }
  throw new Error(`ReferenceError: ${name} is not defined`);
}

function assignIdent(name: string, value: unknown, env: HandlerEnv) {
  if (env.locals.has(name)) {
    env.locals.set(name, value);
    return;
  }
  const scope = window.__csScopeBridge;
  if (scope?.has(name) && scope.set(name, value)) return;
  (window as unknown as Record<string, unknown>)[name] = value;
}

function readMember(object: unknown, property: string): unknown {
  if (object === null || object === undefined) {
    throw new Error(`TypeError: cannot read '${property}' of ${object}`);
  }
  return (object as Record<string, unknown>)[property];
}

function looseEqual(a: unknown, b: unknown): boolean {
  // Intentional loose equality: handler bodies use JS semantics.
  return (a as string) == (b as string); // eslint-disable-line eqeqeq
}

function evalBinary(op: string, left: ExprNode, right: ExprNode, env: HandlerEnv): unknown {
  if (op === "&&") {
    const l = evalExpr(left, env);
    return l ? evalExpr(right, env) : l;
  }
  if (op === "||") {
    const l = evalExpr(left, env);
    return l ? l : evalExpr(right, env);
  }
  const l = evalExpr(left, env);
  const r = evalExpr(right, env);
  switch (op) {
    case "===":
      return l === r;
    case "!==":
      return l !== r;
    case "==":
      return looseEqual(l, r);
    case "!=":
      return !looseEqual(l, r);
    case "<":
      return (l as number) < (r as number);
    case "<=":
      return (l as number) <= (r as number);
    case ">":
      return (l as number) > (r as number);
    case ">=":
      return (l as number) >= (r as number);
    case "+":
      return typeof l === "string" || typeof r === "string"
        ? String(l) + String(r)
        : Number(l) + Number(r);
    case "-":
      return Number(l) - Number(r);
    case "*":
      return Number(l) * Number(r);
    case "/":
      return Number(l) / Number(r);
    case "%":
      return Number(l) % Number(r);
    default:
      throw new Error(`unsupported operator ${op}`);
  }
}

function evalExpr(node: ExprNode, env: HandlerEnv): unknown {
  switch (node.type) {
    case "literal":
      return node.value;
    case "this":
      return env.element;
    case "ident":
      return resolveIdent(node.name, env);
    case "member":
      return readMember(evalExpr(node.object, env), node.property);
    case "index": {
      const object = evalExpr(node.object, env);
      const key = evalExpr(node.index, env);
      return readMember(object, String(key));
    }
    case "call": {
      let fn: unknown;
      let thisArg: unknown;
      if (node.callee.type === "member") {
        thisArg = evalExpr(node.callee.object, env);
        fn = readMember(thisArg, node.callee.property);
      } else if (node.callee.type === "index") {
        thisArg = evalExpr(node.callee.object, env);
        fn = readMember(thisArg, String(evalExpr(node.callee.index, env)));
      } else {
        fn = evalExpr(node.callee, env);
        thisArg = env.element;
      }
      if (typeof fn !== "function") {
        throw new Error("TypeError: handler callee is not a function");
      }
      const args = node.args.map((arg) => evalExpr(arg, env));
      const result: unknown = fn.apply(thisArg, args);
      if (
        result !== null &&
        (typeof result === "object" || typeof result === "function") &&
        typeof (result as { then?: unknown }).then === "function"
      ) {
        (result as Promise<unknown>).then(undefined, (err: unknown) =>
          reportHandlerRuntimeError(err),
        );
      }
      return result;
    }
    case "unary": {
      if (node.op === "typeof") {
        if (node.arg.type === "ident") {
          try {
            return typeof resolveIdent(node.arg.name, env);
          } catch {
            return "undefined";
          }
        }
        return typeof evalExpr(node.arg, env);
      }
      const value = evalExpr(node.arg, env);
      if (node.op === "!") return !value;
      if (node.op === "-") return -Number(value);
      return Number(value);
    }
    case "binary":
      return evalBinary(node.op, node.left, node.right, env);
    case "cond":
      return evalExpr(node.test, env)
        ? evalExpr(node.cons, env)
        : evalExpr(node.alt, env);
    case "assign": {
      const value = evalExpr(node.value, env);
      const target = node.target;
      if (target.type === "ident") {
        assignIdent(target.name, value, env);
      } else if (target.type === "member") {
        const object = evalExpr(target.object, env);
        if (object === null || object === undefined) {
          throw new Error(`TypeError: cannot set '${target.property}' of ${object}`);
        }
        (object as Record<string, unknown>)[target.property] = value;
      } else if (target.type === "index") {
        const object = evalExpr(target.object, env);
        if (object === null || object === undefined) {
          throw new Error("TypeError: cannot set index of " + String(object));
        }
        const key = String(evalExpr(target.index, env));
        (object as Record<string, unknown>)[key] = value;
      }
      return value;
    }
    case "object": {
      const out: Record<string, unknown> = {};
      for (const entry of node.entries) out[entry.key] = evalExpr(entry.value, env);
      return out;
    }
    case "array":
      return node.items.map((item) => evalExpr(item, env));
    case "func": {
      const captured = env;
      const { params, body, exprBody } = node;
      return (...args: unknown[]) => {
        const locals = new Map(captured.locals);
        params.forEach((param, index) => locals.set(param, args[index]));
        const childEnv: HandlerEnv = {
          element: captured.element,
          event: captured.event,
          locals,
        };
        if (exprBody) return evalExpr(exprBody, childEnv);
        const signal = body ? execStatements(body, childEnv) : null;
        return signal ? signal.value : undefined;
      };
    }
  }
}

type ReturnSignal = { value: unknown };

function execStatements(stmts: StmtNode[], env: HandlerEnv): ReturnSignal | null {
  for (const stmt of stmts) {
    const signal = execStatement(stmt, env);
    if (signal) return signal;
  }
  return null;
}

function execStatement(stmt: StmtNode, env: HandlerEnv): ReturnSignal | null {
  switch (stmt.type) {
    case "expr":
      evalExpr(stmt.expr, env);
      return null;
    case "return":
      return { value: stmt.expr ? evalExpr(stmt.expr, env) : undefined };
    case "block":
      return execStatements(stmt.body, env);
    case "if":
      if (evalExpr(stmt.test, env)) return execStatements(stmt.then, env);
      return stmt.els ? execStatements(stmt.els, env) : null;
  }
}

function runHandlerProgram(program: StmtNode[], element: Element, event: Event) {
  const env: HandlerEnv = { element, event, locals: new Map() };
  try {
    const signal = execStatements(program, env);
    // Native inline-handler semantics: returning false cancels the
    // event's default action (form submits, link follows, toggles).
    if (signal && signal.value === false) event.preventDefault();
  } catch (err) {
    reportHandlerRuntimeError(err);
  }
}

// ---- bridge: DOM wiring -------------------------------------------------

const HANDLER_EVENT_NAMES = [
  "click",
  "change",
  "input",
  "submit",
  "keydown",
  "keyup",
  "keypress",
  "focus",
  "blur",
  "dblclick",
  "toggle",
  "cancel",
  "pointerenter",
  "pointerleave",
  "mouseover",
  "mouseout",
  "mousedown",
  "mouseup",
  "contextmenu",
  "error",
  "load",
  "progress",
  "invalid",
  "select",
  "reset",
] as const;
const HANDLER_ATTRIBUTES: string[] = HANDLER_EVENT_NAMES.map((n) => `on${n}`);

const bridgeStats = {
  found: 0,
  bridged: 0,
  uncovered: 0,
  uncoveredSamples: [] as string[],
  runtimeErrors: 0,
  runtimeErrorSamples: [] as string[],
};

const bridgedListeners = new WeakMap<Element, Map<string, (event: Event) => void>>();
const bridgeSkippedAttrs = new WeakMap<Element, Set<string>>();
const propertyOwnedHandlers = new WeakMap<Element, Set<string>>();

function reportHandlerRuntimeError(err: unknown) {
  bridgeStats.runtimeErrors++;
  const message =
    err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  if (bridgeStats.runtimeErrorSamples.length < 4) {
    bridgeStats.runtimeErrorSamples.push(message);
  }
  // QC evidence only (console), never a product banner: the
  // product surface reserves its chip for real connector/action
  // failures.
  console.error(
    `[channel-analytics] native handler error via the adapter bridge — ${message}`,
  );
}

function removeBridgedListener(el: Element, eventName: string) {
  const map = bridgedListeners.get(el);
  const listener = map?.get(eventName);
  if (map && listener) {
    el.removeEventListener(eventName, listener);
    map.delete(eventName);
  }
}

function bridgeElement(el: Element) {
  for (const eventName of HANDLER_EVENT_NAMES) {
    const attr = `on${eventName}`;
    if (!el.hasAttribute(attr)) continue;
    if (propertyOwnedHandlers.get(el)?.has(eventName)) continue;
    if (bridgeSkippedAttrs.get(el)?.has(attr)) continue;
    if (bridgedListeners.get(el)?.has(eventName)) continue;
    const source = el.getAttribute(attr) ?? "";
    bridgeStats.found++;
    let program: StmtNode[];
    try {
      program = new HandlerParser(tokenizeHandler(source)).parseProgram();
    } catch {
      // Outside the covered grammar: leave the attribute in place
      // (it still works wherever the platform permits inline
      // handlers) and report it — never guess at its meaning.
      bridgeStats.uncovered++;
      if (bridgeStats.uncoveredSamples.length < 6) {
        bridgeStats.uncoveredSamples.push(`${attr}="${source.slice(0, 80)}"`);
      }
      let skipped = bridgeSkippedAttrs.get(el);
      if (!skipped) {
        skipped = new Set();
        bridgeSkippedAttrs.set(el, skipped);
      }
      skipped.add(attr);
      continue;
    }
    const listener = (event: Event) => runHandlerProgram(program, el, event);
    el.addEventListener(eventName, listener);
    let map = bridgedListeners.get(el);
    if (!map) {
      map = new Map();
      bridgedListeners.set(el, map);
    }
    map.set(eventName, listener);
    el.removeAttribute(attr);
    bridgeStats.bridged++;
  }
}

function bridgeTree(node: Node) {
  if (!(node instanceof Element)) return;
  bridgeElement(node);
  node.querySelectorAll("*").forEach((el) => bridgeElement(el));
}

let inlineBridgeInstalled = false;

function installInlineHandlerBridge(root: HTMLElement) {
  if (inlineBridgeInstalled) return;
  inlineBridgeInstalled = true;
  // Scope is the WHOLE document body, not just the mount subtree:
  // native dialogs (the queue-setup dialog among them) are created
  // with createElement + innerHTML and appended to document.body,
  // outside the mount root — a root-scoped observer never saw their
  // handler attributes (the Close-button gap Root's QC found).
  // Exactly-once semantics are unchanged (strip-after-bridge).
  const scope = document.body ?? root;
  bridgeTree(scope);
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === "attributes") {
        bridgeElement(mutation.target as Element);
      }
      mutation.addedNodes.forEach((node) => bridgeTree(node));
    }
  });
  observer.observe(scope, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: HANDLER_ATTRIBUTES,
  });
}

// Native code that assigns el.onclick = fn SUPERSEDES the content
// attribute handler in native semantics (native modules reassign
// some elements' handlers as their state changes). The adapter patches the
// on* IDL setters — the same technique as the thumbnail img.src
// patch — so a property assignment drops the bridged attribute
// listener and marks the event property-owned: the handler still
// fires exactly once, and it is the native property handler.
let handlerPropertyPatchInstalled = false;

function installHandlerPropertySupersede() {
  if (handlerPropertyPatchInstalled) return;
  handlerPropertyPatchInstalled = true;
  for (const eventName of HANDLER_EVENT_NAMES) {
    const prop = `on${eventName}`;
    let owner: object | null = HTMLElement.prototype;
    let desc: PropertyDescriptor | undefined;
    while (owner) {
      desc = Object.getOwnPropertyDescriptor(owner, prop);
      if (desc) break;
      owner = Object.getPrototypeOf(owner) as object | null;
    }
    if (!owner || !desc?.set || !desc.get) continue;
    const originalSet = desc.set;
    const originalGet = desc.get;
    Object.defineProperty(owner, prop, {
      configurable: true,
      enumerable: desc.enumerable,
      get: originalGet,
      set(this: Element, value: unknown) {
        let owned = propertyOwnedHandlers.get(this);
        if (!owned) {
          owned = new Set();
          propertyOwnedHandlers.set(this, owned);
        }
        owned.add(eventName);
        removeBridgedListener(this, eventName);
        originalSet.call(this, value);
      },
    });
  }
}

// ---- mount -----------------------------------------------------------

// Mount-scoped glue styles ONLY (not native CSS): the native page
// renders the content region inside the app shell, whose sidebar
// accounts for .main-wrapper's 250px left margin in base.css; the
// Space renders the content region alone (no sidebar/shell nav), so
// the margin is neutralized here. The hook dialog + root sizing are
// adapter-owned surfaces. Everything else is the bundled native CSS.
const MOUNT_CSS = `
.cs-native-root { min-height: 100%; }
.cs-native-root .main-wrapper { margin-left: 0; }
.cs-hook-dialog {
  width: min(480px, calc(100vw - 32px));
  max-height: calc(100dvh - 32px);
  box-sizing: border-box;
  overflow: auto;
  border: 1px solid var(--border-color, #3f3f46);
  border-radius: 12px;
  padding: 20px 22px;
  background: var(--card-bg, #27272a);
  color: var(--text-primary, #f0fdfa);
  font-family: var(--font-sans, "Roboto", sans-serif);
  box-shadow: 0 24px 80px rgba(0,0,0,.5);
}
.cs-hook-dialog::backdrop { background: rgba(0,0,0,.6); }
.cs-hook-dialog header h2 { font-size: 17px; margin: 0 0 10px; font-weight: 650; }
.cs-hook-dialog .cs-hook-message { font-size: 13px; line-height: 1.6; margin: 0 0 16px; color: var(--text-secondary, #d1d5db); }
.cs-hook-dialog .cs-hook-field { margin-bottom: 16px; }
.cs-hook-dialog .cs-hook-field input {
  width: 100%; box-sizing: border-box; padding: 9px 11px;
  border: 1px solid var(--border-color, #3f3f46); border-radius: 7px;
  background: var(--input-bg, #2e2e32); color: inherit; font: inherit; font-size: 13px;
}
`;

// Native cascade order (base.html head, then the template's
// head_styles block): fonts.css carries only @font-face rules for
// the bundled Inter build inputs; it has no cascade rules.
const CSS_ORDER = [
  "css/fonts.css",
  "css/base.css",
  "css/channel_publishing.css",
  "css/channel_insights.css",
  "css/template-inline.css",
  "css/teal-theme.css",
  "css/channel_views.css",
  "css/channel_calendar.css",
];

// Native load order: Chart.js + hds_time.js from the head, then the
// scripts block in template order (inline script, then the
// channel modules in their template sequence).
const JS_ORDER = [
  "js/chart.umd.min.js",
  "js/hds_time.js",
  "inline.js",
  "js/channel_content.js",
  "js/channel_activity.js",
  "js/channel_insights.js",
  "js/channel_publishing.js",
  "js/channel_calendar.js",
  "js/channel_ypp.js",
  "js/channel_views.js",
];

let mounted = false;

export async function mountNativeAnalytics(root: HTMLElement) {
  if (mounted) return;
  for (const key of ["skeleton.html", ...CSS_ORDER, ...JS_ORDER]) {
    if (!NATIVE_ASSETS[key]) throw new Error("Missing native Analytics asset: " + key);
  }
  mounted = true;
  // Suppress native-only Publishing actions before loading any frontend scripts.
  // The connector independently refuses schedule writes and queue operations.
  window.__csReadOnlyPublishing = true;
  installHandlerDiagnostics();
  installNativeTransport();
  installLocalStorageBridge();
  // Hydrate the durable selections BEFORE any native script runs:
  // the native boot reads localStorage synchronously (privacy mode,
  // mini-chart period, RPM basis) and must see the saved values.
  await hydrateLocalStorage();
  installDialogHooks();
  installHandlerPropertySupersede();
  installNativeLinkGuard();

  // base.html's theme boot: the saved theme class, defaulting to
  // dark-mode — the native dark theme this dashboard ships with.
  document.documentElement.classList.add(lsMemory.get("theme") || "dark-mode");

  const mountStyle = document.createElement("style");
  mountStyle.dataset.nativeAsset = "mount-glue";
  mountStyle.textContent = MOUNT_CSS;
  document.head.appendChild(mountStyle);

  for (const key of CSS_ORDER) {
    const css = NATIVE_ASSETS[key];
    if (!css) continue;
    const style = document.createElement("style");
    style.dataset.nativeAsset = key;
    style.textContent = css;
    document.head.appendChild(style);
  }

  // base.html defines rootPath for the native scripts; the native
  // app is root-mounted on the VM, so the value is "".
  const prelude = document.createElement("script");
  prelude.textContent = 'const rootPath = "";';
  document.body.appendChild(prelude);

  root.innerHTML = NATIVE_ASSETS["skeleton.html"] ?? "";

  // Probe whether inline handler attributes execute at all in this
  // viewer (CSP script-src-attr) before anything strips them.
  probeInlineHandlers(root);

  for (const key of JS_ORDER) {
    const src = NATIVE_ASSETS[key];
    if (!src) continue;
    const script = document.createElement("script");
    script.dataset.nativeAsset = key;
    script.textContent = src;
    document.body.appendChild(script);
  }

  // Scope probe: runs as a classic script in the native modules' own
  // global scope, after them, so its closures can reach the native
  // top-level let/const bindings the handler bridge resolves.
  const scopeScript = document.createElement("script");
  scopeScript.dataset.nativeAsset = "adapter-scope-probe";
  scopeScript.textContent = SCOPE_PROBE_SOURCE;
  document.body.appendChild(scopeScript);

  // The scripts were injected after the document's own
  // DOMContentLoaded, so fire it for the native listeners (the
  // statistics boot sequence) exactly once.
  document.dispatchEvent(new Event("DOMContentLoaded", { bubbles: true }));

  // Reconnect every native inline handler attribute through the
  // bridge (the production viewer blocks them at the CSP layer),
  // then record the diagnostic verdict + coverage to the console
  // once the boot renders have settled.
  installInlineHandlerBridge(root);
  setTimeout(() => showHandlerDiagnostic(), 1500);
}
