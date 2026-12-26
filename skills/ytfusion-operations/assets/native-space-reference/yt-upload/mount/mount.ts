// Native YT Upload mount + transport adapter (phase-2 step B).
//
// This module is the ONLY Space-side glue around the original native
// frontend bundled under ./assets.ts (byte-for-byte copies of the
// YtFusion sources @ <GIT_REV> — see ./manifest.json). It contains no
// native business logic:
//
//   1. installNativeTransport() replaces window.fetch / XMLHttpRequest
//      for the native API prefixes only. Each (method, path, JSON body)
//      is mapped to one fixed nativeYtUploadCall operation + args and
//      the native HTTP status + body text are handed back as a standard
//      Response, so the native code's .json() calls and the NDJSON
//      stream reader work unchanged. Non-native fetches pass through.
//      Endpoints the connector deliberately does not carry (host
//      file pickers, HDS-side endpoints) get an explicit 501 JSON
//      error — never a fake success. The one binary endpoint, the
//      native drive_thumbnail, is carried by the dedicated typed
//      thumbnail operation (bytes -> blob/objectURL; see the
//      thumbnail section below).
//   2. mountNativeWorkspace() injects the native CSS (in the template's
//      cascade order), the extracted template skeleton, and the native
//      scripts in the template's load order, then fires DOMContentLoaded
//      so the native boot sequence runs exactly as on the native page.
//   3. The held-job glue only annotates the Drive Inbox row of the one
//      migrated prepared job with its saved settings (read from the
//      preserved Space backup store by the caller) and pre-fills the
//      native queue-setup dialog with that target + mode when the user
//      explicitly enqueues it. It never enqueues, submits, or starts
//      anything itself.
//   4. The thumbnail adapter supplies real bytes (typed privileged
//      operation -> base64 -> blob objectURL) for the exact
//      drive_thumbnail assets the native code requests, and the
//      dialog-hook adapter implements window.__yuConfirmHook /
//      __yuAlertHook / __yuPromptHook as native-structured host
//      modals returning the real user decision, for the patched
//      native source to await. Neither replaces native logic.
//   5. The navigation adapter shims history.pushState /
//      replaceState: in the sandboxed blob viewer (opaque origin)
//      the native yuWriteNavigation write throws SecurityError
//      BEFORE yuShowWorkspace reaches its hidden/aria DOM update,
//      so tab clicks died silently. The shim swallows exactly that
//      boundary throw, records the intended tab/filter in the
//      Space's durable preferences, and lets the native controller
//      finish its DOM update; on mount it restores the saved view
//      through the native yuShowWorkspace / yuSetDriveFilter once.
//      The native tab controller itself is untouched.
//   6. The inline-handler bridge reconnects the native inline
//      event-handler attributes (onclick="yuShowWorkspace('drive')"
//      and 228 more across the template + dynamic row markup).
//      ROOT-CAUSE DETERMINATION (2026-12-01): in Root's production
//      blob viewer the handler BODIES never execute. The
//      discriminator is onclick="this.closest('dialog').close()"
//      — it references no global at all, so a scope/binding miss
//      (b) cannot explain its failure, while JS addEventListener
//      buttons and el.onclick property handlers on the same page
//      work; and the source census shows every handler callee is
//      a top-level function declaration (a real global) or an
//      explicit window/root assignment, with the few let/const
//      globals reachable through the scope probe below. The dead
//      layer is therefore (a): the production viewer's CSP blocks
//      inline handler attributes (script-src-attr), which does not
//      block script elements or addEventListener. That production
//      policy cannot be reproduced in the staging/capture viewer
//      (its probe fires there), so the mount ALSO installs a
//      securitypolicyviolation listener + a live probe handler at
//      boot and records the per-viewer trace (directive +
//      blockedURI, probe result, scope check, bridge coverage) to
//      the console as build/QC evidence. Per Root's direction the
//      product surface shows only real operational errors
//      (connector/action failures), never a diagnostic banner.
//      The bridge itself is
//      a constrained parser/evaluator for exactly the handler
//      grammar the bundled sources use (no eval, no Function
//      constructor, no CSP/sandbox change): it attaches
//      addEventListener equivalents, strips the original attribute
//      so each handler fires exactly once, bridges dynamically
//      inserted nodes via MutationObserver, honors native
//      el.on* property assignments as superseding the attribute
//      handler (the yuDriveBtn case), and reports any attribute
//      outside the covered grammar instead of guessing.

import { api, type ApiRequest } from "../api";
import { NATIVE_ASSETS } from "./assets";

export type NativeCallResult = { status: number; body: string };
type NativeOperation = ApiRequest<typeof api, "nativeYtUploadCall">["operation"];

export type HeldJobInfo = {
  jobId: string;
  sourceRevision: string | null;
  channelName: string;
  mode: string; // native queue mode: public | scheduled | private | unlisted
  modeLabel: string;
  ackLabel: string;
};

const YU = "/api/hds/yt_upload";
const HDS = "/api/hds";

type Bridge = (
  operation: NativeOperation,
  args?: Record<string, unknown>,
) => Promise<NativeCallResult>;

// ---- routing-base parsing --------------------------------------------
//
// PROVEN ROOT CAUSE (2026-12-01, Root's viewer evidence + host-side
// Node repro): the published viewer serves this document from a
// blob: URL (document.URL = blob:https://muse.ai/<uuid>). Resolving
// an absolute-path reference against a blob: base THROWS
// (new URL("/api/hds/yt_upload/settings", "blob:https://muse.ai/…")
// -> TypeError: Invalid URL), so the previous adapter — which parsed
// with window.location.href as the base — got url = null and passed
// every native API request through to the captured original fetch.
// The requests escaped the mapper entirely: they hit the Space
// origin/tunnel as plain HTTP (404), never became nativeYtUploadCall
// action calls, and zero of them reached the native backend — while
// the same action invoked directly answered 200. The fix is at this
// boundary only: native routing decisions parse the request's
// pathname + query against a FIXED synthetic HTTP base used purely
// as a parser. Nothing is ever sent to that origin — every routed
// request still becomes a typed nativeYtUploadCall over the private
// UDS socket, unmapped targets keep the existing explicit-gap /
// pass-through contract, and the SDK's own /actions transport (which
// captured the original fetch before this adapter was installed) is
// untouched.

const ROUTE_PARSE_BASE = "http://127.0.0.1/";

function parseRouteUrl(rawUrl: string): URL | null {
  // Absolute URLs parse identically under any base; relative and
  // absolute-path references resolve against the synthetic base so
  // pathname/searchParams are available even when the document's
  // own URL is a blob: URL that cannot act as a resolution base.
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
// With routing fixed, a boot call can still fail when the action
// call itself rejects (cold action worker / the SDK's
// viewer-assertion auth-refresh handshake on a fresh production
// session), and the native code latches its error states (role
// failed, Sync "View unavailable", monitoring disconnected,
// "Couldn't load workspace") without retrying. The bridge therefore:
//
//   - retries safe reads only on an SDK exception. The outcome of a
//     dispatched write or explicit refresh can be unknown.
//   - requires the cold-bootstrap/yt-upload overlay before deployment.
//     Replace the legacy engine-starting loop below with that overlay's
//     shared poller and single replay of a safe read after Ready.
//   - coalesces identical in-flight read calls (the native modules
//     poll several of the same endpoints concurrently at boot).
//   - surfaces the concrete connector error in a small adapter-owned
//     chip (operation + the action error's own message + a Retry
//     button) instead of leaving only the native generic states.

const READ_OPERATIONS = new Set<NativeOperation>([
  "settings",
  "init",
  "status",
  "drive_context",
  "upload_sync",
  "status_refresh_get",
  "project_activity_get",
  "drive_inbox_cached",
  "drive_inbox_refresh",
  "drive_jobs_get",
  "channel_queue_get",
  "channel_queue_events",
  "staged_get",
  "cleanup_get",
  "drive_migration_get",
  "drive_bridge_status",
  "parallel_settings_get",
  "youtube_upload_history_get",
  "recovery_get",
  "publications",
  "device_profile_get",
  "channel_queue_metadata_get",
  "storage_get",
  "playlists_get",
  "schedule_reference_get",
  "project_meta_get",
  "imported_meta_get",
  "drive_package_delete_get",
]);

const RETRY_DELAYS_MS = [1000, 3000];
// Fase 4 engine-starting budget for reads: the connector's 503
// engine_starting body means the engine is still coming up after
// the connector's own launcher run + single retry. Cold starts
// measure ~8 s warm and ~61 s first-ever, so 5 retries at ~10 s
// gaps (plus the connector's own ~20 s launcher wait per call)
// cover a first-ever start with room to spare.
const ENGINE_STARTING_DELAY_MS = 10000;
const ENGINE_STARTING_MAX_RETRIES = 5;

function isEngineStarting(res: NativeCallResult): boolean {
  if (res.status !== 503) return false;
  try {
    const parsed: unknown = JSON.parse(res.body);
    return (
      parsed !== null &&
      typeof parsed === "object" &&
      (parsed as { engine_starting?: unknown }).engine_starting === true
    );
  } catch {
    return false;
  }
}

const inflightReads = new Map<string, Promise<NativeCallResult>>();

let chipEl: HTMLDivElement | null = null;
let chipTextEl: HTMLSpanElement | null = null;
// The chip carries either a connector error or the one-time
// navigation diagnostic; a successful bridge call only clears a
// connector error, never the navigation note.
let chipMode: "connector" | "navigation" | "diagnostic" = "connector";

function ensureChip(): HTMLDivElement | null {
  if (chipEl) return chipEl;
  const host = document.querySelector<HTMLElement>(".yu-native-root");
  if (!host) return null;
  const chip = document.createElement("div");
  chip.id = "yuConnectorChip";
  chip.setAttribute("role", "alert");
  chip.style.cssText =
    "position:fixed;left:12px;bottom:12px;z-index:9999;max-width:min(520px,calc(100vw - 24px));" +
    "display:none;align-items:flex-start;gap:10px;padding:10px 12px;border-radius:10px;" +
    "border:1px solid var(--yu-inbox-error,#ff9d97);background:var(--card-bg,#27272a);" +
    "color:var(--text-primary,#f0fdfa);font-size:12px;line-height:1.45;" +
    "box-shadow:0 10px 30px rgba(0,0,0,.45)";
  const text = document.createElement("span");
  text.style.cssText = "flex:1;word-break:break-word";
  const retry = document.createElement("button");
  retry.type = "button";
  retry.className = "yu-btn secondary sm";
  retry.textContent = "Retry";
  retry.addEventListener("click", () => {
    retry.disabled = true;
    void bridge("settings")
      .then(() => {
        chipMode = "connector";
        hideConnectorError();
        window.location.reload();
      })
      .catch((err: unknown) => {
        retry.disabled = false;
        showConnectorError(
          "settings",
          err instanceof Error ? err.message : String(err),
        );
      });
  });
  const close = document.createElement("button");
  close.type = "button";
  close.className = "yu-btn secondary sm";
  close.textContent = "×";
  close.setAttribute("aria-label", "Dismiss connector error");
  close.addEventListener("click", () => {
    // Dismiss works in both chip modes: reset to connector mode so
    // hideConnectorError applies, whatever note is showing.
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
    "The workspace above shows the native offline state; Retry re-checks the connection.";
  chip.style.display = "flex";
}

function hideConnectorError() {
  if (chipEl && chipMode === "connector") chipEl.style.display = "none";
}

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

const bridge: Bridge = async (operation, args) => {
  // Refresh GETs can start collection. Concurrent callers share one request,
  // but neither an SDK exception nor a cold recovery may repeat it.
  const coalesce = READ_OPERATIONS.has(operation);
  const isRead = coalesce && operation !== "drive_inbox_refresh" &&
    !(operation === "schedule_reference_get" && args?.refresh === true);
  const key = coalesce ? `${operation}:${JSON.stringify(args ?? {})}` : null;
  if (key) {
    const existing = inflightReads.get(key);
    if (existing) return existing;
  }
  const run = (async (): Promise<NativeCallResult> => {
    let throwRetries = 0;
    let engineStartingRetries = 0;
    let lastError: unknown = null;
    for (;;) {
      try {
        const res = await api.nativeYtUploadCall({ operation, args });
        const result: NativeCallResult = { status: res.status, body: res.body };
        if (
          isRead &&
          isEngineStarting(result) &&
          engineStartingRetries < ENGINE_STARTING_MAX_RETRIES
        ) {
          // Engine still starting: keep this bridge call pending
          // (the native loading state stays up) and re-check after
          // the gap. Any real native response — success or error —
          // falls through and is returned untouched.
          engineStartingRetries += 1;
          await sleep(ENGINE_STARTING_DELAY_MS);
          continue;
        }
        hideConnectorError();
        return result;
      } catch (err) {
        lastError = err;
        const delay = RETRY_DELAYS_MS[throwRetries];
        throwRetries += 1;
        if (isRead && delay !== undefined) {
          await sleep(delay);
          continue;
        }
        break;
      }
    }
    const message = describeActionError(lastError);
    showConnectorError(operation, message);
    throw lastError instanceof Error ? lastError : new Error(message);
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

// ---- navigation (history) adapter ------------------------------------
//
// PROVEN ROOT CAUSE (2026-12-01, Root's viewer + the bundled source
// yt_drive_jobs.js @ <GIT_REV>): yuShowWorkspace sets yuWorkspaceView,
// then calls yuWriteNavigation() (line 75) BEFORE the hidden/aria
// DOM update (lines 76-79). yuWriteNavigation builds its URL from
// window.location.href — the blob: viewer URL — and calls
// history.pushState/replaceState with that URL plus ?tab/&filter.
// The artifact iframe is sandboxed WITHOUT allow-same-origin, so the
// document has an opaque origin and the history write throws
// SecurityError. The exception aborts yuShowWorkspace before the DOM
// update: the clicked tab keeps aria-pressed=false, the previous
// pane stays visible, and nothing surfaces the error.
//
// The adaptation lives ONLY at this host boundary — the native tab
// controller is not rewritten and the sandbox/CSP are untouched:
//   - pushState/replaceState are wrapped: the original runs first
//     and, where the platform allows it, behavior is byte-identical.
//     The intended URL's navigation params (tab/filter, in the
//     native URL vocabulary) are recorded on every write — on a
//     throw so yuShowWorkspace can proceed to its DOM update, and
//     on success so a reload that restarts from the base URL still
//     restores the chosen tab host-side (where the write succeeded
//     the URL itself carries the tab and restore defers to it).
//     The first caught exception (name + message; history URLs
//     carry no secrets) is surfaced once through the adapter's
//     diagnostic chip.
//   - The recorded choice is persisted host-side in the Space's
//     durable preferences (getpreferences/savepreferences):
//     localStorage is equally blocked under the opaque origin.
//   - On mount, after the native boot/restore completes, a saved
//     view that differs from the current one is applied ONCE through
//     the native yuShowWorkspace (the native controller performs the
//     switch; its navigation write is shimmed and harmless), and a
//     saved drive filter through the native yuSetDriveFilter. No
//     popstate event is fabricated; Back/forward stay the native
//     code's own popstate path.

const NAV_TAB_TO_VIEW: Record<string, string> = {
  queue: "queue",
  inbox: "drive",
  files: "files",
  history: "history",
};
const NAV_FILTER_TO_NATIVE: Record<string, string> = {
  all: "all",
  ready: "ready",
  queued: "queued",
  uploaded: "published",
  review: "attention",
};

type SavedNavigation = { tab: string; filter: string };

let pendingNavigation: SavedNavigation | null = null;
let navSaveTimer: ReturnType<typeof setTimeout> | null = null;
let navDiagnosticShown = false;

function showNavigationDiagnostic(err: unknown) {
  if (navDiagnosticShown) return;
  navDiagnosticShown = true;
  const chip = ensureChip();
  if (!chip || !chipTextEl) return;
  const detail =
    err instanceof Error
      ? `${err.name}: ${err.message.split("\n")[0] ?? err.message}`
      : String(err);
  chipMode = "navigation";
  chipTextEl.textContent =
    `Navigation note — the viewer blocked a history update (${detail}). ` +
    "Tab switching still works: the Space keeps your tab choice and restores it on reload.";
  chip.style.display = "flex";
}

function recordNavigation(urlArg: unknown, err?: unknown) {
  if (err !== undefined) showNavigationDiagnostic(err);
  if (urlArg === undefined || urlArg === null) return;
  const url = parseRouteUrl(String(urlArg));
  if (!url) return;
  // yuWriteNavigation deletes tab/filter for the default queue view,
  // so a navigation URL without them IS the queue state.
  pendingNavigation = {
    tab: url.searchParams.get("tab") ?? "queue",
    filter: url.searchParams.get("filter") ?? "all",
  };
  if (navSaveTimer) clearTimeout(navSaveTimer);
  navSaveTimer = setTimeout(() => {
    navSaveTimer = null;
    const nav = pendingNavigation;
    if (!nav) return;
    void api
      .savepreferences({ preferences: { native_navigation: { ...nav } } })
      .catch(() => undefined);
  }, 250);
}

let navigationAdapterInstalled = false;

function installNavigationAdapter() {
  if (navigationAdapterInstalled) return;
  navigationAdapterInstalled = true;
  const wrap = (
    original: History["pushState"],
  ): History["pushState"] =>
    function (
      this: History,
      state: unknown,
      unused: string,
      url?: string | URL | null,
    ): void {
      try {
        original.call(this, state, unused, url);
        // Record the intended view on success too: a reload that
        // restarts from the base URL (the capture viewer, or any
        // reopen that drops the query) then still restores the
        // chosen tab host-side. Where the write succeeded, the URL
        // itself carries the tab and restore defers to it.
        recordNavigation(url);
      } catch (err) {
        recordNavigation(url, err);
      }
    };
  try {
    const proto = History.prototype;
    proto.pushState = wrap(proto.pushState);
    proto.replaceState = wrap(proto.replaceState);
  } catch {
    // Prototype not patchable in this context: try the instance.
    try {
      const history = window.history;
      history.pushState = wrap(history.pushState.bind(history));
      history.replaceState = wrap(history.replaceState.bind(history));
    } catch {
      /* navigation writes keep the native fail-safe behavior */
    }
  }
}

let navRestoreStarted = false;

async function restoreSavedNavigation() {
  if (navRestoreStarted) return;
  navRestoreStarted = true;
  let saved: SavedNavigation | null = null;
  try {
    const res = await api.getpreferences({});
    const raw = res.preferences["native_navigation"];
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      const record = raw as Record<string, unknown>;
      saved = {
        tab: typeof record.tab === "string" ? record.tab : "queue",
        filter: typeof record.filter === "string" ? record.filter : "all",
      };
    }
  } catch {
    return;
  }
  if (!saved) return;
  const view = NAV_TAB_TO_VIEW[saved.tab];
  if (!view) return;
  const filter = NAV_FILTER_TO_NATIVE[saved.filter];
  // If the document URL itself carries a tab, the native
  // yuRestoreNavigation already honored it — never override the URL.
  if (parseRouteUrl(window.location.href)?.searchParams.get("tab")) return;

  // Wait for the native boot to finish: the workspace starts inert
  // and leaves that state only after settings/init/restore ran (on
  // the failure path the role label carries the native error text).
  let ready = false;
  for (let attempt = 0; attempt < 100 && !ready; attempt++) {
    const roleLabel = document.getElementById("yuRoleLabel");
    if (roleLabel?.textContent?.includes("gagal dimuat")) return;
    const workspace = document.querySelector<HTMLElement>(".yu-workspace");
    const pressed = document.querySelector<HTMLElement>(
      "[data-yu-view][aria-pressed='true']",
    );
    ready = Boolean(
      workspace &&
        pressed &&
        !(workspace as { inert?: boolean }).inert,
    );
    if (!ready) await sleep(300);
  }
  if (!ready) return;

  const showWorkspace = window.yuShowWorkspace;
  if (typeof showWorkspace !== "function") return;
  const current = document.querySelector<HTMLElement>(
    "[data-yu-view][aria-pressed='true']",
  )?.dataset.yuView;
  if (view !== current) {
    try {
      await showWorkspace(view);
    } catch {
      return;
    }
  }
  if (
    view === "drive" &&
    filter &&
    filter !== "all" &&
    window._yuDriveFilter !== filter &&
    typeof window.yuSetDriveFilter === "function"
  ) {
    window.yuSetDriveFilter(filter);
  }
}

// ---- thumbnails ------------------------------------------------------
//
// The native UI builds <img src="/api/hds/yt_upload/drive_thumbnail?…">
// (and occasionally fetches the same URL) from the selected row's own
// data. The adapter supplies the REAL bytes for exactly that asset
// through the typed nativeYtUploadThumbnail action and hands them to
// the page as a blob objectURL / binary Response. The native
// thumbnail logic is untouched: same URLs built by the same native
// code, same lazy loading, same onerror preview-missing fallback —
// on a native error the adapter reproduces that fallback outcome
// (parent gets .preview-missing, the img is removed) instead of
// faking an image. Assets are validated against the native forms
// here AND host-side: jobId must be the native 12-hex jobId shape;
// manifestPath must be a Drive-root-relative manifest .json path.

const THUMB_PATH = "/api/hds/yt_upload/drive_thumbnail";
const THUMB_PLACEHOLDER =
  "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";

function validManifestPath(p: string): boolean {
  return (
    p.length > 0 &&
    p.length <= 1024 &&
    p.endsWith(".json") &&
    !p.startsWith("/") &&
    !p.includes("\\") &&
    // eslint-disable-next-line no-control-regex
    !/[\u0000-\u001f\u007f]/.test(p) &&
    p.split("/").every((seg) => seg !== ".." && seg !== "")
  );
}

function parseThumbParams(rawUrl: string): ThumbParams | null {
  const url = parseRouteUrl(rawUrl);
  if (!url) return null;
  if (url.pathname !== THUMB_PATH) return null;
  const jobId = url.searchParams.get("jobId") ?? undefined;
  const manifestPath = url.searchParams.get("manifestPath") ?? undefined;
  const v = url.searchParams.get("v") || undefined;
  if (jobId !== undefined) {
    if (!/^[0-9a-f]{12}$/.test(jobId)) return null;
    return { jobId, v };
  }
  if (manifestPath !== undefined) {
    if (!validManifestPath(manifestPath)) return null;
    return { manifestPath, v };
  }
  return null;
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

const thumbUrlCache = new Map<string, Promise<string>>();

function loadThumbObjectUrl(params: ThumbParams): Promise<string> {
  const key = `${params.jobId ?? ""}|${params.manifestPath ?? ""}|${params.v ?? ""}`;
  const existing = thumbUrlCache.get(key);
  if (existing) return existing;
  const promise = (async (): Promise<string> => {
    const res = await api.nativeYtUploadThumbnail({
      job_id: params.jobId,
      manifest_path: params.manifestPath,
      v: params.v,
    });
    if (res.status !== 200 || !res.base64) {
      throw new Error(
        res.error ??
          `native thumbnail request failed with HTTP ${res.status}.`,
      );
    }
    const blob = new Blob([base64ToBytes(res.base64) as BlobPart], {
      type: res.content_type || "image/jpeg",
    });
    return URL.createObjectURL(blob);
  })();
  thumbUrlCache.set(key, promise);
  void promise.catch(() => thumbUrlCache.delete(key));
  return promise;
}

async function thumbFetch(params: ThumbParams): Promise<Response> {
  try {
    const res = await api.nativeYtUploadThumbnail({
      job_id: params.jobId,
      manifest_path: params.manifestPath,
      v: params.v,
    });
    if (res.status === 200 && res.base64) {
      return new Response(base64ToBytes(res.base64) as BodyInit, {
        status: 200,
        headers: {
          "Content-Type": res.content_type || "image/jpeg",
          "Cache-Control": "private, max-age=300",
        },
      });
    }
    return jsonResponse(
      res.status,
      JSON.stringify({
        success: false,
        error: res.error ?? `native thumbnail HTTP ${res.status}`,
      }),
    );
  } catch (err) {
    return jsonResponse(
      502,
      JSON.stringify({
        success: false,
        error: `Native thumbnail connector failed: ${describeActionError(err)}`,
      }),
    );
  }
}

// Swap one thumbnail <img> to its real objectURL. The placeholder is
// set synchronously so the browser never fires the native onerror
// for the unroutable origin URL while the bytes are in flight; on
// failure the adapter reproduces the native onerror outcome exactly
// (parent .preview-missing + img removed).
const thumbHandled = new WeakSet<HTMLImageElement>();

function handleThumbImg(img: HTMLImageElement, params: ThumbParams) {
  if (thumbHandled.has(img)) return;
  thumbHandled.add(img);
  // Attribute writes keep this out of the patched property setter;
  // the observer ignores imgs already in thumbHandled.
  const apply = (value: string) => img.setAttribute("src", value);
  apply(THUMB_PLACEHOLDER);
  void loadThumbObjectUrl(params).then(
    (objectUrl) => {
      if (img.isConnected) apply(objectUrl);
    },
    () => {
      if (!img.isConnected) return;
      img.parentElement?.classList.add("preview-missing");
      img.remove();
    },
  );
}

function scanThumbImgs(scope: ParentNode) {
  scope.querySelectorAll?.("img").forEach((img) => {
    if (thumbHandled.has(img)) return;
    const params = parseThumbParams(img.getAttribute("src") ?? "");
    if (params) handleThumbImg(img, params);
  });
}

let thumbObserverInstalled = false;

function installThumbnailAdapter() {
  if (thumbObserverInstalled) return;
  thumbObserverInstalled = true;
  // Programmatic src sets (the native code assigns img.src in the
  // hover popup and viewers): intercept the property setter so a
  // native thumbnail URL never reaches the network as-is.
  const proto = HTMLImageElement.prototype;
  const desc = Object.getOwnPropertyDescriptor(proto, "src");
  if (desc?.set && desc?.get) {
    const originalSet = desc.set;
    const originalGet = desc.get;
    Object.defineProperty(proto, "src", {
      configurable: true,
      enumerable: desc.enumerable,
      get: originalGet,
      set(this: HTMLImageElement, value: string) {
        const params =
          typeof value === "string" ? parseThumbParams(value) : null;
        if (!params) {
          originalSet.call(this, value);
          return;
        }
        // The viewer owns a new image element per selection. Its onload enables
        // Download for original bytes, so never load a placeholder or treat the
        // connector's bounded JPEG as the original. Let native onerror retry
        // with the preview URL and show the actual result.
        if (this.id === "yuThumbPreviewImage") {
          const failed = () => {
            if (this.isConnected) this.dispatchEvent(new Event("error"));
          };
          if (parseRouteUrl(value)?.searchParams.get("full") === "true") {
            queueMicrotask(failed);
          } else {
            void loadThumbObjectUrl(params).then((url) => {
              if (this.isConnected) originalSet.call(this, url);
            }, failed);
          }
          return;
        }
        originalSet.call(this, THUMB_PLACEHOLDER);
        handleThumbImg(this, params);
      },
    });
  }
  // Parser/innerHTML-inserted imgs carry the URL in the attribute;
  // the observer swaps them in a microtask, before the origin 404
  // can return and trigger the native onerror removal.
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === "attributes") {
        const img = mutation.target as HTMLImageElement;
        if (!thumbHandled.has(img)) {
          const params = parseThumbParams(img.getAttribute("src") ?? "");
          if (params) handleThumbImg(img, params);
        }
        continue;
      }
      mutation.addedNodes.forEach((node) => {
        if (node instanceof HTMLImageElement) {
          const params = parseThumbParams(node.getAttribute("src") ?? "");
          if (params) handleThumbImg(node, params);
        } else if (node instanceof Element) {
          scanThumbImgs(node);
        }
      });
    }
  });
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["src"],
  });
}

// ---- async dialog hooks ----------------------------------------------
//
// The official modal hook surface for the native UI (Root's minimal
// async-confirmation design): the patched native source will call
//   await window.__yuConfirmHook(message)  -> boolean
//   await window.__yuAlertHook(message)    -> void
//   await window.__yuPromptHook(message, defaultValue) -> string | null
// and the Space adapter's only job is the UI transport: a host modal
// in the native dialog structure (bare <dialog> + header/h2 + body +
// footer with .yu-btn buttons, styled by the bundled native CSS)
// that returns the REAL user decision. Cancel button, Escape, and
// backdrop click all resolve as cancel (confirm: false, prompt:
// null); nothing ever auto-approves and no guard is bypassed. Calls
// are serialized so dialogs never stack. The native wrappers await
// these hooks, leaving window.confirm/alert/prompt untouched.

declare global {
  interface Window {
    __yuConfirmHook?: (message: string) => Promise<boolean>;
    __yuAlertHook?: (message: string) => Promise<void>;
    __yuPromptHook?: (
      message: string,
      defaultValue?: string,
    ) => Promise<string | null>;
    // Native workspace globals the navigation restore drives (the
    // native controller performs the switch itself).
    yuShowWorkspace?: (view: string) => Promise<unknown>;
    yuSetDriveFilter?: (value: string) => void;
    _yuDriveFilter?: string;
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
    // Reuse the native compact confirmation surface and backdrop. Only
    // one hook is active at a time, so the accessible IDs are unique.
    dialog.className = "yu-hook-dialog yu-discard-dialog";
    dialog.setAttribute("aria-labelledby", "yuHookTitle");
    dialog.setAttribute("aria-describedby", "yuHookMessage");
    const header = document.createElement("header");
    const title = document.createElement("h2");
    title.id = "yuHookTitle";
    title.textContent = { confirm: "Confirm", alert: "Notice", prompt: "Enter a value" }[kind];
    header.appendChild(title);
    const body = document.createElement("p");
    body.id = "yuHookMessage";
    body.className = "yu-hook-message";
    body.textContent = message;
    dialog.append(header, body);

    let input: HTMLInputElement | null = null;
    if (kind === "prompt") {
      const field = document.createElement("div");
      field.className = "yu-f";
      input = document.createElement("input");
      input.type = "text";
      input.value = defaultValue;
      input.setAttribute("aria-label", "Value");
      field.appendChild(input);
      dialog.appendChild(field);
    }

    const footer = document.createElement("footer");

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
      cancel.className = "yu-btn secondary";
      cancel.textContent = "Cancel";
      cancel.addEventListener("click", () =>
        settle(kind === "confirm" ? false : null),
      );
      footer.appendChild(cancel);
    }
    const ok = document.createElement("button");
    ok.type = "button";
    ok.className = "yu-btn";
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
        if (event.key === "Enter" && !event.isComposing) {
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
      footer.querySelector<HTMLButtonElement>(".yu-btn.secondary")?.focus();
    } else {
      ok.focus();
    }
  });
}

let dialogHooksInstalled = false;

export function installDialogHooks() {
  if (dialogHooksInstalled) return;
  dialogHooksInstalled = true;
  window.__yuConfirmHook = (message: string) =>
    enqueueHook(async () => {
      const result = await runHookDialog("confirm", message, "");
      return result === true;
    });
  window.__yuAlertHook = (message: string) =>
    enqueueHook(async () => {
      await runHookDialog("alert", message, "");
    });
  window.__yuPromptHook = (message: string, defaultValue?: string) =>
    enqueueHook(async () => {
      const result = await runHookDialog(
        "prompt",
        message,
        defaultValue ?? "",
      );
      return typeof result === "string" ? result : null;
    });
}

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
      error: `Not available through the YT Upload Space connector: ${path} — ${why}`,
    }),
  );
}

const GAP_HOST_FILE =
  "host file picking / upload is a host-desktop interaction and the connector is JSON-only (named gap, phase-2 step B).";
const GAP_HDS =
  "this HDS endpoint is outside the YT Upload connector's fixed operation set (named gap, phase-2 step B).";

type ThumbParams = { jobId?: string; manifestPath?: string; v?: string };

type Route =
  | { operation: NativeOperation; args?: Record<string, unknown> }
  | { thumb: ThumbParams }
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
  query: URLSearchParams,
  body: Record<string, unknown>,
): Route | null {
  const seg = path.slice(YU.length); // "" or "/..."
  const q = (key: string) => {
    const v = query.get(key);
    return v === null ? undefined : v;
  };
  const withQuery = (
    operation: NativeOperation,
    spec: Record<string, string | undefined>,
  ): Route => {
    const args: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(spec)) {
      if (v !== undefined) args[k] = v;
    }
    return { operation, args };
  };

  if (path === `${HDS}/upload_sync` && method === "GET") return { operation: "upload_sync" };
  if (path === `${HDS}/drive_bridge/status` && method === "GET") return { operation: "drive_bridge_status" };
  if (path === `${HDS}/drive_bridge/config` && method === "POST") return { operation: "drive_bridge_config", args: body };
  if (path === `${HDS}/drive_bridge/test` && method === "POST") return { operation: "drive_bridge_test", args: body };
  if (path === `${HDS}/youtube_upload_history`) {
    if (method === "GET") {
      return withQuery("youtube_upload_history_get", {
        project: q("project"),
        source: q("source"),
        batch: q("batch"),
      });
    }
    if (method === "POST") return { operation: "youtube_upload_history_post", args: body };
  }
  if (path === `${HDS}/upload_statuses` && method === "POST") return { operation: "upload_statuses_post", args: body };
  if (path.startsWith(`${HDS}/thumbnails`) || path.startsWith(`${HDS}/collection-location`)) {
    return { gap: GAP_HDS };
  }
  if (path.startsWith(`${HDS}/batch/`)) return { gap: GAP_HDS };
  if (!path.startsWith(YU)) return null;

  // The native drive_thumbnail endpoint is binary; it is carried by
  // the dedicated typed thumbnail operation (see the thumbnail
  // section below), with the asset named exactly as the native code
  // built it from the selected row (jobId / manifestPath / v).
  if (seg === "/drive_thumbnail" && method === "GET") {
    const thumb: ThumbParams = {};
    const jobId = q("jobId");
    const manifestPath = q("manifestPath");
    const v = q("v");
    if (jobId !== undefined) thumb.jobId = jobId;
    if (manifestPath !== undefined) thumb.manifestPath = manifestPath;
    if (v !== undefined) thumb.v = v;
    return { thumb };
  }
  // Named gaps (host-desktop endpoints).
  if (seg === "/pick_file" || seg === "/pick_files" || seg === "/upload_file") {
    return { gap: GAP_HOST_FILE };
  }

  if (method === "GET") {
    switch (seg) {
      case "/settings": return { operation: "settings" };
      case "/init": return { operation: "init" };
      case "/status": return { operation: "status" };
      case "/drive_context": return { operation: "drive_context" };
      case "/status_refresh": return { operation: "status_refresh_get" };
      case "/project_activity": return { operation: "project_activity_get" };
      case "/drive_inbox": {
        const refresh = q("refresh") === "true" || q("stream") === "true";
        return { operation: refresh ? "drive_inbox_refresh" : "drive_inbox_cached" };
      }
      case "/drive_jobs": return { operation: "drive_jobs_get" };
      case "/channel_queue": return { operation: "channel_queue_get" };
      case "/channel_queue/events":
        return withQuery("channel_queue_events", {
          queue_id: q("queue_id"),
          limit: q("limit"),
        });
      case "/staged": return { operation: "staged_get" };
      case "/cleanup": return { operation: "cleanup_get" };
      case "/drive_migration": return { operation: "drive_migration_get" };
      case "/parallel_settings": return { operation: "parallel_settings_get" };
      case "/recovery": return { operation: "recovery_get" };
      case "/device_profile": return { operation: "device_profile_get" };
      case "/channel_queue/metadata":
        return withQuery("channel_queue_metadata_get", { id: q("id") });
      case "/storage": return { operation: "storage_get" };
      case "/playlists":
        return withQuery("playlists_get", { channel: q("channel") });
      case "/schedule_reference": {
        const args: Record<string, unknown> = { channel: q("channel") };
        if (q("refresh") === "1") args.refresh = true;
        return { operation: "schedule_reference_get", args };
      }
      case "/meta":
        return withQuery("project_meta_get", {
          project: q("project"),
          source: q("source"),
          batch: q("batch"),
        });
      case "/imported_meta":
        return withQuery("imported_meta_get", { video_path: q("video_path") });
      default: {
        const del = /^\/drive_package_delete\/([^/]+)$/.exec(seg);
        if (del) return { operation: "drive_package_delete_get", args: { plan_id: decodeURIComponent(del[1] ?? "") } };
        return { gap: `no connector operation is mapped for GET ${path}.` };
      }
    }
  }

  if (method === "POST") {
    switch (seg) {
      case "/publications": return { operation: "publications", args: body };
      case "/status_refresh": return { operation: "status_refresh_post", args: body };
      case "/project_activity/refresh": return { operation: "project_activity_refresh" };
      case "/device_reports/recover": return { operation: "device_reports_recover" };
      case "/device_profile": return { operation: "device_profile_post", args: body };
      case "/drive_jobs": return { operation: "drive_jobs_post", args: body };
      case "/drive_jobs/reorder": return { operation: "drive_jobs_reorder", args: body };
      case "/channel_queue": return { operation: "channel_queue_post", args: body };
      case "/channel_queue/preview": return { operation: "channel_queue_preview", args: body };
      case "/channel_queue/reschedule": return { operation: "channel_queue_reschedule", args: body };
      case "/channel_queue/bulk_reschedule": return { operation: "channel_queue_bulk_reschedule", args: body };
      case "/channel_queue/randomize": return { operation: "channel_queue_randomize", args: body };
      case "/channel_queue/reorder": return { operation: "channel_queue_reorder", args: body };
      case "/channel_queue/control": return { operation: "channel_queue_control", args: body };
      case "/channel_queue/queues": return { operation: "channel_queue_queues", args: body };
      case "/channel_queue/metadata": return { operation: "channel_queue_metadata_post", args: body };
      case "/start": return { operation: "start_post", args: body };
      case "/control": return { operation: "yt_control_post", args: body };
      case "/cleanup/preview": return { operation: "cleanup_preview", args: body };
      case "/cleanup/apply": return { operation: "cleanup_apply", args: body };
      case "/cleanup/retry": return { operation: "cleanup_retry" };
      case "/cleanup/footage": return { operation: "cleanup_footage", args: body };
      case "/project_link": return { operation: "project_link", args: body };
      case "/project_links": return { operation: "project_links", args: body };
      case "/allow_reupload": return { operation: "allow_reupload", args: body };
      case "/archive_uploaded": return { operation: "archive_uploaded", args: body };
      case "/recovery": return { operation: "recovery_post", args: body };
      case "/drive_package_delete/preview": return { operation: "drive_package_delete_preview", args: body };
      case "/drive_migration": return { operation: "drive_migration_post", args: body };
      case "/settings": return { operation: "settings_post", args: body };
      case "/parallel_settings": return { operation: "parallel_settings_post", args: body };
      case "/match_project": return { operation: "match_project_post", args: body };
      case "/channel_mapping": return { operation: "channel_mapping_post", args: body };
      case "/video_duration": return { operation: "video_duration_post", args: body };
      case "/extended_music": return { operation: "extended_music_post", args: body };
      default: {
        const ctl = /^\/drive_jobs\/([^/]+)\/control$/.exec(seg);
        if (ctl) {
          return {
            operation: "drive_jobs_control",
            args: { job_id: decodeURIComponent(ctl[1] ?? ""), action: body.action },
          };
        }
        const del = /^\/drive_package_delete\/([^/]+)$/.exec(seg);
        if (del) return { operation: "drive_package_delete_post", args: { plan_id: decodeURIComponent(del[1] ?? "") } };
        return { gap: `no connector operation is mapped for POST ${path}.` };
      }
    }
  }

  if (method === "DELETE") {
    const staged = /^\/staged\/([^/]+)$/.exec(seg);
    if (staged) return { operation: "staged_delete", args: { job_id: decodeURIComponent(staged[1] ?? "") } };
    return { gap: `no connector operation is mapped for DELETE ${path}.` };
  }

  return { gap: `no connector operation is mapped for ${method} ${path}.` };
}

// channel_queue_events takes a numeric limit; the native code sends it
// as a query string, so coerce here (adapter concern, not logic).
function coerceArgs(route: { operation: NativeOperation; args?: Record<string, unknown> }) {
  if (route.operation === "channel_queue_events" && route.args) {
    const raw = route.args.limit;
    if (typeof raw === "string") {
      const n = Number.parseInt(raw, 10);
      if (Number.isFinite(n)) route.args.limit = n;
      else delete route.args.limit;
    }
    if (route.args.queue_id === "") delete route.args.queue_id;
  }
}

// Records the jobId -> inbox row index map from every drive_inbox
// response the adapter carries, so the held-job glue can find the row
// in the DOM (rows carry data-index) without touching native state.
const inboxIndexByJobId = new Map<string, number>();

function observeInboxBody(body: string) {
  try {
    const parsed: unknown = JSON.parse(body);
    if (!parsed || typeof parsed !== "object") return;
    const rows = (parsed as { rows?: unknown }).rows;
    if (!Array.isArray(rows)) return;
    rows.forEach((row, index) => {
      const jobId = (row as { manifest?: { jobId?: unknown } })?.manifest?.jobId;
      if (typeof jobId === "string") inboxIndexByJobId.set(jobId, index);
    });
  } catch {
    /* NDJSON stream or non-JSON: the final cached read re-maps the rows */
  }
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
    // let native API requests escape the mapper. A parse failure
    // leaves url null and the request passes through untouched —
    // that can now only happen for inputs that are not URLs at all.
    const url = parseRouteUrl(rawUrl);
    const path = url?.pathname ?? "";
    const isNativeApi =
      path === YU || path.startsWith(`${YU}/`) || path.startsWith(`${HDS}/`);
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
    const route = routeNative(method, path, url.searchParams, body);
    if (!route) return originalFetch(input, init);
    if ("gap" in route) return gapResponse(path, route.gap);
    if ("thumb" in route) return thumbFetch(route.thumb);
    coerceArgs(route);
    try {
      const result = await bridge(route.operation, route.args);
      if (
        route.operation === "drive_inbox_cached" ||
        route.operation === "drive_inbox_refresh"
      ) {
        observeInboxBody(result.body);
      }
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

  // XMLHttpRequest is used by the native code only for /upload_file
  // (multipart). Answer it with the same explicit gap instead of
  // letting it hit the Space origin and fail as an opaque 404.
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
      const text = String(url);
      if (text.includes("/upload_file")) {
        this.gapPath = text;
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
            error: `Not available through the YT Upload Space connector: ${path} — ${GAP_HOST_FILE}`,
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
// global-lexical scope probe for the seven let/const globals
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
    __yuScopeBridge?: ScopeBridge;
    __yuInlineHandlerProbe?: number;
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
window.__yuScopeBridge = (function () {
  var READABLE = {
    yuQueue: function () { return yuQueue; },
    yuBookingJobs: function () { return yuBookingJobs; },
    yuReviewSelected: function () { return yuReviewSelected; },
    _yuScheduleConfig: function () { return _yuScheduleConfig; },
    _yuBulkTargetMode: function () { return _yuBulkTargetMode; },
    _yuBulkEditValue: function () { return _yuBulkEditValue; },
    _yuBulkEditField: function () { return _yuBulkEditField; }
  };
  var WRITABLE = {
    _yuBulkTargetMode: function (v) { _yuBulkTargetMode = v; },
    _yuBulkEditValue: function (v) { _yuBulkEditValue = v; },
    _yuBulkEditField: function (v) { _yuBulkEditField = v; }
  };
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
    "window.__yuInlineHandlerProbe=(window.__yuInlineHandlerProbe||0)+1",
  );
  root.appendChild(probe);
  probe.click();
  probe.remove();
  inlineProbeRan = (window.__yuInlineHandlerProbe ?? 0) > 0;
}

function showHandlerDiagnostic() {
  const scopeOk =
    typeof (window as unknown as Record<string, unknown>)["yuShowWorkspace"] ===
    "function";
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
        ? ". Native handler functions ARE in global scope (typeof yuShowWorkspace === 'function'), so the dead layer is the CSP inline-attribute block (script-src-attr), not a scope miss."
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
  console.info(`[yt-upload] ${headline} ${coverage}`);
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
  const scope = window.__yuScopeBridge;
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
  const scope = window.__yuScopeBridge;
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
    `[yt-upload] native handler error via the adapter bridge — ${message}`,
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
// attribute handler in native semantics (the template #yuDriveBtn
// starts as onclick="yuOpenDriveInbox()" and is reassigned to
// yuOpenQueueSetup by yt_channel_queue.js). The adapter patches the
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

// ---- held-job glue -------------------------------------------------

function annotateHeldRow(held: HeldJobInfo) {
  const index = inboxIndexByJobId.get(held.jobId);
  if (index === undefined) return;
  const row = document.querySelector(
    `#yuDriveRows .yu-library-row[data-index="${index}"]`,
  );
  if (!row || row.querySelector(".yu-held-note")) return;
  const statusCell = row.querySelector(".yu-media-status") ?? row;
  const note = document.createElement("small");
  note.className = "yu-held-note";
  note.style.display = "block";
  note.textContent = `Prepared · Held — ${held.channelName} · ${held.modeLabel} · ${held.ackLabel} (saved in the previous workspace; not enqueued in the native queue yet)`;
  statusCell.appendChild(note);
}

function heldJobSelected(held: HeldJobInfo): boolean {
  const index = inboxIndexByJobId.get(held.jobId);
  if (index === undefined) return false;
  const box = document.querySelector<HTMLInputElement>(
    `#yuDriveRows .yu-library-row[data-index="${index}"] input.yu-drive-select`,
  );
  return !!box?.checked;
}

function prefillQueueSetup(held: HeldJobInfo) {
  const dialog = document.getElementById("yuQueueSetup");
  if (!dialog || !(dialog as HTMLDialogElement).open) return;
  if (!heldJobSelected(held)) return;
  const channelSelect =
    document.querySelector<HTMLSelectElement>("#yuNewQueueChannel");
  if (channelSelect) {
    const wanted = held.channelName.trim().toLowerCase();
    const option = Array.from(channelSelect.options).find(
      (o) => o.text.trim().toLowerCase() === wanted,
    );
    if (option && channelSelect.value !== option.value) {
      channelSelect.value = option.value;
      channelSelect.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }
  const radio = document.querySelector<HTMLInputElement>(
    `input[name="yuQueueMode"][value="${held.mode}"]`,
  );
  if (radio && !radio.checked) {
    radio.checked = true;
    radio.dispatchEvent(new Event("change", { bubbles: true }));
  }
}

// ---- mount -----------------------------------------------------------

// Native dialogs can live inside the workspace or directly on body.
// Scope the adapter to Upload surfaces, including id-less HDS dialogs.
// :where() lets the extracted component selectors keep their precedence.
const NATIVE_DIALOG = `:where(
  .yu-native-root dialog,
  dialog:is([id^="yu"], [class^="yu-"], [class*=" yu-"],
    #hsg-dialog, .hds-finder-dialog, .hds-sync-match-editor, .hds-device-review)
)`;

// Reuse the extracted shell styles on the root and on native dialogs
// rendered directly under body. Keep the Space host and other dialogs intact.
const NATIVE_SCOPE = `:where(.yu-native-root, ${NATIVE_DIALOG},
  #yuTooltipPortal, #driveHelpPopup, #yuStatusPopover, #yuProgressMonitor,
  #yuProjectMenu, #yuPickOverlay, .yu-thumbnail-hover, .yu-order-drag-layer)`;
const BASE_THEME_CSS = `
/* Undo the host reset before applying native styles. Zero specificity lets
   native component rules win, including positioned editors and overlays.
   UA defaults include dialog centering, fieldset sizing and button fonts.
   Custom properties and the surrounding Muse shell stay intact. */
${NATIVE_SCOPE}, ${NATIVE_SCOPE} *,
${NATIVE_SCOPE} *::before, ${NATIVE_SCOPE} *::after,
${NATIVE_DIALOG}::backdrop {
  box-sizing: revert;
  margin: revert;
  padding: revert;
  border: revert;
}
dialog${NATIVE_DIALOG} { margin: revert; }
${NATIVE_SCOPE} :where(button, input, select, textarea, h1, h2, h3, h4, h5, h6, strong, b) {
  font: revert;
  letter-spacing: revert;
}
${NATIVE_SCOPE} :where(button, input, select, textarea) {
  color: revert;
  background: revert;
  border-radius: revert;
}
${NATIVE_SCOPE} :where(svg, img, video, canvas) { display: revert; vertical-align: revert; }
${NATIVE_SCOPE} :where(ul, ol) { list-style: revert; }
.yu-native-root { min-width: 0; min-height: 100%; }
${NATIVE_SCOPE} [hidden] { display: none !important; }
.yu-hook-dialog { --primary: var(--yu-role-solid); }
.yu-hook-dialog .yu-hook-message { white-space: pre-wrap; overflow-wrap: anywhere; margin: 0; }
.yu-hook-dialog .yu-f { margin-top: 12px; min-width: 0; }
.yu-hook-dialog footer { flex-wrap: wrap; }
.yu-hook-dialog :focus-visible { outline: 2px solid var(--yu-role); outline-offset: 2px; }
/* Keep project status labels, including in body-mounted dialogs. The
   Single and Batch editor pages are unavailable in the Upload Space. */
.hds-project-links a[href^="/fitur_tambahan/home_design_studio?"],
.hds-project-links a[href^="/fitur_tambahan/hds_batch?"],
.yu-native-root :is(#yuDriveContext, #yuMigrationClientHelp, .yu-empty) a[href="#"] {
  display: none !important;
}
.yu-native-root .yu-empty:has(a[href="#"])::after,
#yuMigrationClientHelp:has(a[href="#"])::before {
  content: "Manage Google Drive in the Connections Space.";
  display: block;
  color: var(--text-primary);
}
`;

// A narrow Space can be the whole phone or a desktop side panel.
const SPACE_LAYOUT_CSS = `
/* Keep the Private shortcut at native size even in a narrow side panel. */
.yu-native-root #yuTgOpen {
  position:relative; display:inline-grid; place-items:center; flex:0 0 36px; width:36px; height:36px;
  padding:0; border:0; border-radius:8px; color:var(--text-muted); background:transparent; cursor:pointer;
}
#yuTgOpen svg { width:18px; height:18px }
#yuTgOpen[aria-label$="Upload on"] { color:var(--info-color,#45b6ef) }
#yuTgOpen[aria-label$="Status unavailable"]::after {
  content:""; position:absolute; right:4px; top:4px; width:6px; height:6px;
  background:var(--warning-color,#e5ab51); border-radius:50%;
}
#yuTgOpen:hover { background:#289edb14; color:#289edb }
#yuTgOpen:focus-visible, #yuTgDetails button:focus-visible { outline:2px solid var(--text-primary); outline-offset:2px }
#yuTgDetails[open] {
  display:flex; flex-direction:column; width:400px; max-height:calc(100dvh - 24px);
  padding:0; font-size:13px; line-height:1.4;
}
#yuTgDetails :is(header,footer) {
  padding:10px 16px; margin:0; flex:none; justify-content:space-between; align-items:center;
}
#yuTgDetails header { border-bottom:1px solid var(--border-color) }
#yuTgDetails footer { border-top:1px solid var(--border-color); color:var(--text-muted); font-size:12px }
#yuTgDetails button { min-height:34px }
#yuTgDetails button:hover { background:var(--input-bg) }
#yuTgDetails h2 { margin:0; font-size:17px; font-weight:600 }
#yuTgDetails .yu-tg-body { overflow:auto; overscroll-behavior:contain; padding:12px 16px }
#yuTgDetails h3 { margin:12px 0 4px; font-size:12px; font-weight:600; color:var(--text-muted) }
#yuTgDetails #yuTgSettings h3:first-child { margin-top:0 }
#yuTgDetails #yuTgActivity { margin-top:12px; border-top:1px solid var(--border-color) }
#yuTgDetails .yu-tg-row { display:flex; justify-content:space-between; gap:10px; align-items:center; padding:4px 0 }
#yuTgDetails strong { text-align:right; font-weight:500 }
#yuTgDetails small { display:block; font-size:12px; color:var(--text-muted) }
#yuTgDetails .is-on { color:var(--info-color,#2dd4bf) }
#yuTgDetails .is-failed { color:#ff9696 }
@media (max-width: 700px) {
  .yu-native-root {
    --yu-host-inset: calc(var(--yu-mobile-toolbar, 66px) + env(safe-area-inset-bottom, 0px));
    padding-bottom: var(--yu-host-inset);
  }
  /* Leave room for the host toolbar outside the viewer's top layer. */
  #yuTgDetails[open], .yu-native-root #yuChannelAccount[open] {
    max-height:calc(100dvh - 2 * max(12px, var(--yu-host-inset)));
  }
  /* The list already scrolls. Floating above the bottom bar would cover
     the destination picker and filters before the list enters view. */
  .yu-native-root #yuDrivePane #yuDriveImportFooter { position: static; }
}
@media (max-width: 540px) {
  /* The native sheet already pads its content for the device safe area. */
  .yu-native-root #yuChannelAccount[open] {
    bottom:var(--yu-mobile-toolbar, 66px);
    max-height:calc(100dvh - var(--yu-mobile-toolbar, 66px) - 32px);
  }
}
`;

const CSS_ORDER = [
  "css/upload-base.css",
  "css/hds_gallery_controls.css",
  "css/template-inline.css",
  "css/yt_flow_guide.css",
  "css/yt_drive_workspace.css",
  "css/template-completed.css",
  "css/hds_selection_focus.css",
  "css/drive-help.css",
  "css/drive-migration.css",
  "css/hds_collection_location.css",
  "css/hds_storage_guide.css",
  "css/yt_channel_queue.css",
  "css/yt_queue_schedule.css",
  "css/yt_drive_inbox.css",
  "css/yt_project_activity.css",
  "css/hds_upload_sync.css",
];

// Native execution order. The collection and storage partials use defer.
const JS_ORDER = [
  "js/hds_gallery_controls.js",
  "js/hds_time.js",
  "js/drive-help.js",
  "inline.js",
  "js/hds_project_links.js",
  "js/yt_title_tools.js",
  "js/yt_video_duration.js",
  "js/yt_thumbnail_hover.js",
  "js/yt_completed_groups.js",
  "js/yt_publication.js",
  "js/yt_upload_progress.js",
  "js/yt_drive_migration.js",
  "js/upload_sync_tooltip.js",
  "js/yt_drive_jobs.js",
  "js/yt_video_editor.js",
  "js/yt_queue_metadata.js",
  "js/yt_upload_clock.js",
  "js/yt_channel_queue.js",
  "js/yt_queue_schedule.js",
  "js/yt_drive_inbox.js",
  "js/yt_drive_package_delete.js",
  "js/yt_extended_package.js",
  "js/yt_project_activity.js",
  "js/yt_parallel_settings.js",
  "js/yt_queue_order.js",
  "js/yt_flow_guide.js",
  "js/hds_upload_sync.js",
  "js/hds_collection_location.js",
  "js/hds_storage_guide.js",
  "js/hds_finder_check.js",
];

let mounted = false;
let heldInfo: HeldJobInfo | null = null;

// The caller reads the held job's saved settings from the preserved
// Space backup store and hands them over whenever they arrive; the
// annotation / pre-fill glue picks them up from here.
export function setHeldJobInfo(info: HeldJobInfo | null) {
  heldInfo = info;
  if (info) annotateHeldRow(info);
}

// Private only. Wait for the native role to load so the optional header
// never starts a second bootstrap or clears the workspace's error banner.
function installTelegramSummary(root: HTMLElement) {
  const trigger = root.querySelector<HTMLButtonElement>("button#yuTgOpen");
  const role = root.querySelector<HTMLButtonElement>("#yuRoleChange");
  if (!trigger || !role) return;

  const dialog = document.createElement("dialog");
  dialog.id = "yuTgDetails";
  dialog.className = "yu-discard-dialog";
  dialog.setAttribute("aria-labelledby", "yuTgTitle");
  dialog.innerHTML = `
    <header>
      <h2 id="yuTgTitle">Telegram</h2>
      <button type="button" class="yu-btn sm secondary" aria-label="Close" autofocus>Close</button>
    </header>
    <div class="yu-tg-body" aria-live="polite">
      <section id="yuTgSettings"></section>
      <section id="yuTgActivity"></section>
    </div>
    <footer>
      <span>Read only</span>
      <button type="button" class="yu-btn sm secondary" aria-label="Refresh Telegram status">Refresh</button>
    </footer>`;
  root.appendChild(dialog);
  const settings = dialog.querySelector<HTMLElement>("#yuTgSettings")!;
  const activity = dialog.querySelector<HTMLElement>("#yuTgActivity")!;
  const refresh = dialog.querySelector<HTMLButtonElement>("footer button")!;
  const onOff = (on: boolean) => on ? "On" : "Off";
  let headerUpdated = false;
  const header = (upload: unknown) => {
    headerUpdated = true;
    const label = typeof upload === "boolean" ? "Upload " + onOff(upload).toLowerCase() : "Status unavailable";
    trigger.title = "Telegram · " + label;
    trigger.setAttribute("aria-label", trigger.title);
  };

  // The privileged action returns only checked, owner-scoped scalars.
  // Never render raw error details or send arguments to Telegram operations.
  async function read(operation: "telegram_status" | "telegram_details" | "telegram_activity") {
    let timer: number | undefined;
    try {
      const res = await Promise.race([
        api.nativeYtUploadCall({ operation, args: {} }),
        new Promise<never>((_, reject) => { timer = window.setTimeout(reject, 30000); }),
      ]);
      if (res.status !== 200) return null;
      const data = JSON.parse(res.body);
      return data?.success === true ? data : null;
    } catch {
      return null;
    } finally {
      window.clearTimeout(timer);
    }
  }

  function label(parent: HTMLElement, tag: string, value: string) {
    const node = document.createElement(tag);
    node.textContent = value;
    parent.appendChild(node);
    return node;
  }

  function row(parent: HTMLElement, name: string, value: string, tone = "") {
    const line = document.createElement("div");
    line.className = "yu-tg-row";
    const key = label(line, "span", name);
    label(line, "strong", value).className = tone;
    parent.appendChild(line);
    return key;
  }

  const scopes: Record<string, string> = {
    all: "All channels", selected: "Selected channels", monetized: "Monetized only",
  };
  const events: Record<string, string> = {
    uploaded: "Uploaded", scheduled: "Scheduled", failure: "Upload failed", system: "System alert",
    reminder: "Schedule reminder", upload_reminder: "Publish reminder",
  };
  const states: Record<string, string> = {
    sent: "Sent", unknown: "Unconfirmed", failed: "Failed", skipped: "Skipped", sending: "Sending",
  };
  const time = new Intl.DateTimeFormat("en-GB", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta",
  });
  let revision = 0;
  async function load() {
    const current = ++revision;
    refresh.disabled = true;
    refresh.textContent = "Checking…";
    settings.textContent = "Checking notification settings…";
    activity.textContent = "Checking deliveries…";
    const details = read("telegram_details").then(data => {
      if (current !== revision) return;
      header(data?.upload);
      settings.replaceChildren();
      if (!data) {
        label(settings, "p", "Notification settings unavailable.");
        return;
      }
      if (!data.configured) {
        label(settings, "p", "Telegram is not set up on this device.");
        return;
      }
      const flag = (name: string, on: boolean) => row(settings, name, onOff(on), on ? "is-on" : "");
      label(settings, "h3", "This device");
      flag("Startup", data.startup);
      flag("Upload notifications", data.upload);
      if (data.routes) row(settings, "Configured topics", String(data.routes));
      if (!data.upload) return;
      label(settings, "h3", "Upload events");
      row(settings, "Channels", scopes[data.scope]);
      flag("Uploaded", data.uploaded);
      flag("Scheduled", data.scheduled);
      label(settings, "h3", "Reminders");
      if (data.uploadReminder || data.reminder) {
        // This restriction applies within the upload scope, including a
        // selection of channels. Never widen "Selected" to all monetized.
        const scope = data.reminderMonetized === true
          ? (data.scope === "selected" ? "Monetized selection only" : "Monetized only")
          : data.reminderMonetized === false ? "Same as upload" : "Unavailable";
        row(settings, "Channels", scope);
      }
      row(settings, "Publish mode", data.uploadReminder ? data.uploadMinutes + " min before upload" : "Off");
      row(settings, "Schedule mode", data.reminder ? data.minutes + " min before publish" : "Off");
    });
    const deliveries = read("telegram_activity").then(data => {
      if (current !== revision) return;
      activity.replaceChildren();
      if (!data) {
        label(activity, "p", "Delivery history unavailable.");
        return;
      }
      if (data.upcoming || data.skipped) {
        label(activity, "h3", "Upcoming reminders");
        if (data.upcoming) row(activity, "Pending reminders", String(data.upcoming));
        if (data.skipped) {
          row(activity, "Skipped reminders", String(data.skipped));
          label(activity, "small", "Skipped reminders leave upload schedules unchanged.");
        }
      }
      label(activity, "h3", "Recent deliveries");
      if (!data.recent.length) label(activity, "p", "No recent upload notifications.");
      for (const { kind, state, at } of data.recent) {
        const tone = state === "sent" ? "is-on" : state === "failed" ? "is-failed" : "";
        const event = row(activity, events[kind], states[state], tone);
        label(event, "small", time.format(at * 1000) + " WIB");
      }
    });
    await Promise.allSettled([details, deliveries]);
    if (current !== revision) return;
    refresh.disabled = false;
    refresh.textContent = "Refresh";
  }

  trigger.addEventListener("click", () => {
    dialog.showModal();
    dialog.querySelector(".yu-tg-body")!.scrollTop = 0;
    void load();
  });
  refresh.addEventListener("click", () => void load());
  dialog.querySelector("header button")!.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    if (!dialog.open) {
      revision++;
      trigger.focus({ preventScroll: true });
    }
  });
  const ready = new MutationObserver(() => {
    // A failed workspace load replaces the role label but keeps it disabled.
    if (role.disabled) {
      header(undefined);
      return;
    }
    ready.disconnect();
    headerUpdated = false;
    trigger.disabled = false;
    void read("telegram_status").then(data => {
      if (!headerUpdated) header(data?.upload);
    });
  });
  ready.observe(role, { attributes: true, attributeFilter: ["disabled"], childList: true, subtree: true });
}

export function mountNativeWorkspace(root: HTMLElement) {
  if (mounted) return;
  const missing = ["skeleton.html", ...CSS_ORDER, ...JS_ORDER].filter(key => !NATIVE_ASSETS[key]);
  if (missing.length) throw new Error("Incomplete native Upload assets: " + missing.join(", "));
  mounted = true;
  installHandlerDiagnostics();
  installNativeTransport();
  installNavigationAdapter();
  installThumbnailAdapter();
  installDialogHooks();
  installHandlerPropertySupersede();

  root.classList.add("yu-native-root");
  document.documentElement.classList.add("dark-mode");
  const baseStyle = document.createElement("style");
  baseStyle.dataset.nativeAsset = "base-theme";
  baseStyle.textContent = BASE_THEME_CSS;
  document.head.appendChild(baseStyle);

  for (const key of CSS_ORDER) {
    const css = NATIVE_ASSETS[key];
    const style = document.createElement("style");
    style.dataset.nativeAsset = key;
    style.textContent = key === "css/upload-base.css"
      ? css.replaceAll(":where(.yu-native-root)", NATIVE_SCOPE)
      : css;
    document.head.appendChild(style);
  }

  const layout = document.createElement("style");
  layout.dataset.nativeAsset = "space-layout";
  layout.textContent = SPACE_LAYOUT_CSS;
  document.head.appendChild(layout);

  // The Space omits base.html and its hds_collection_context.js. Queue
  // revision checks need a key even before trying to read localStorage.
  // Preserve an existing host binding. No HDS path or credentials are needed.
  const prelude = document.createElement("script");
  prelude.textContent = `
    const rootPath = "";
    window.__yuSpaceHost = true;
    if (typeof hdsCollectionKey !== "function") {
      window.hdsCollectionKey = key => "muse:yt-upload:" + key;
    }
  `;
  document.body.appendChild(prelude);

  // Retain the native page gutters, including the compact mobile container.
  // The host supplies navigation, so there is no native sidebar offset.
  const container = document.createElement("div");
  container.className = "container";
  container.innerHTML = NATIVE_ASSETS["skeleton.html"];
  if (root.closest("#mainWrapper > .container")) {
    root.replaceChildren(...Array.from(container.childNodes));
  } else if (root.id === "mainWrapper") {
    root.replaceChildren(container);
  } else {
    const wrapper = document.createElement("div");
    if (!document.getElementById("mainWrapper")) wrapper.id = "mainWrapper";
    wrapper.appendChild(container);
    root.replaceChildren(wrapper);
  }
  // The host supplies its own navigation. Omit the native sidebar toggle.
  root.querySelector(".yu-mobile-nav")?.remove();
  installTelegramSummary(root);
  // The VM collection picker has no Space operation. Omit its dialog as
  // well as the button before the native script can probe the host path.
  // Drive's Source folder filter is independent of this installation setting.
  root.querySelectorAll("[data-hds-location-open], #hds-location-dialog")
    .forEach(element => element.remove());

  // Probe whether inline handler attributes execute at all in this
  // viewer (CSP script-src-attr) before anything strips them.
  probeInlineHandlers(root);

  for (const key of JS_ORDER) {
    const src = NATIVE_ASSETS[key];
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

  // The scripts were injected after the document's own DOMContentLoaded,
  // so fire it for the native listeners (boot sequence, channel-queue
  // polling, drive-help, flow guide) exactly once.
  document.dispatchEvent(new Event("DOMContentLoaded", { bubbles: true }));

  // Reconnect every native inline handler attribute through the
  // bridge (the production viewer blocks them at the CSP layer),
  // then record the diagnostic verdict + coverage to the console
  // once the boot renders have settled.
  installInlineHandlerBridge(root);
  setTimeout(() => showHandlerDiagnostic(), 1500);

  const observer = new MutationObserver(() => {
    if (!heldInfo) return;
    annotateHeldRow(heldInfo);
    prefillQueueSetup(heldInfo);
  });
  observer.observe(document.body, { childList: true, subtree: true });
  if (heldInfo) annotateHeldRow(heldInfo);

  // Restore the tab/filter the history shim last recorded (reload
  // persistence for the blob viewer, whose URL cannot carry them).
  void restoreSavedNavigation();
}
