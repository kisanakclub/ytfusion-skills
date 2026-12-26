# Channel Analytics — generic integration package (Fase 4, part B)

**Current recovery contract:** apply [the required cold-bootstrap overlay](../cold-bootstrap/README.md)
before deployment. It supersedes this base extraction/transport reference's
older detached-launcher revival sections. The legacy launcher is read-only;
healthy native operation maps/assets stay in this base. See ../STATUS.md for
verified scope and limits.

The reusable supporting code behind a Muse Space that embeds the
original YtFusion **Channel Statistics** frontend: the native
frontend bundled byte-for-byte from the YtFusion repo, driven
through a fixed host-side connector to the native backend on its
private Unix socket. A new Muse instance can rebuild this
integration from this package without rewriting the adapter layer.

This reference package omits instance specifics (see *Placeholders*).
Rebuild and verify each assigned Space after an update. The package excludes

- copies of the native CSS/JS/template assets — those are always
  regenerated from the YtFusion repo by `extraction/` (there is no
  second source of native code);
- the native backend itself, its database, or any user data;
- any credential, cookie value, token, account identity, or
  installation path.

## Layout

| Path | What it is |
|---|---|
| `extraction/extract_native.py` | The extraction script that generates the bundled native Channel Statistics frontend from a YtFusion repo checkout. |
| `extraction/manifest-format.md` | The manifest schema (source path + git rev + sha256 per file), the build-input pattern (Chart.js / Inter), and the adaptations pattern (including the confirm/alert host-hook transforms). |
| `connector/native-channel-stats-connector.ts` | The fixed UDS connector: the `nativeChannelStats` privileged contract + handler (operation enum, fixed map, validation, start-and-poll refresh, engine revive), plus the `googleEgressProbe` capability-probe contract + handler. |
| `connector/action-wrappers.ts` | The thin Space actions that forward to the contracts (including `probeGoogleEgress`), plus the localStorage-bridge actions and their key allowlist. |
| `mount/mount.ts` | The client mount adapter: native-path routing, SDK transport, refresh polling loop, engine-starting read-retry wiring, storage/preferences bridge, dialog host hooks, link guard, inline-handler bridge, and the mount sequence. |
| `mount/engine-starting-retry.ts` | The bounded 503 `engine_starting` retry policy for read operations, used by `mount.ts`. |

## Placeholders

| Placeholder | Meaning |
|---|---|
| `<SOURCE_REPO>` | Path of the YtFusion source repo checkout on the build host. |
| `<OUTPUT_DIR>` | Where the extraction writes the bundled native assets (the consumer's `client/src/native-analytics/`). |
| `<INPUTS_DIR>` | Directory holding the downloaded build-time inputs (Chart.js UMD, Inter woff2 files). |
| `<GIT_REV>` | Full git revision of the repo being bundled. |
| `<STATE_DIR>` | Per-installation host state directory (0700) holding the three paths below plus the refresh state files. |
| `<SOCKET_PATH>` | `<STATE_DIR>/native.sock` — the native backend's Unix domain socket. |
| `<COOKIE_JAR>` | `<STATE_DIR>/cookies.txt` — the native session cookie jar (Netscape format). |
| `<LAUNCHER_PATH>` | `<STATE_DIR>/ensure-native.sh` — the fixed engine launcher (see *Host prerequisites* and `../host/`). |

In `extract_native.py` the first four are read from the environment
(`YTFUSION_SRC`, `NATIVE_OUT`, `NATIVE_INPUTS`, `YTFUSION_REV`) with
the placeholders as defaults, so a scrubbed checkout fails loudly
instead of silently reading the wrong tree.

## Part 1 — extraction/

`extract_native.py` reads the Channel Statistics page template
(`channel_statistics.html`), its partials (`channel_publishing.html`,
`management_teal_theme.html`), the `base.html` head styles, and the
static JS/CSS from `<SOURCE_REPO>` at `<GIT_REV>` and emits:

- `skeleton.html` — the template's content block with the
  publishing partial inlined and the recorded Jinja resolutions
  applied (`url_path()`, the `stats_icon` macro), wrapped in
  `base.html`'s `.main-wrapper > .container` (the app
  sidebar/shell is not part of the content region);
- `inline.js` — the template's inline script, with the dialog
  adaptations applied (below);
- `css/*.css`, `js/*.js` — byte-for-byte copies in the template's
  load order. Load the comparison and calendar styles after the theme.
  After Publishing, load `channel_calendar.js`, `channel_ypp.js` and
  `channel_views.js` in that order in both base and cold-bootstrap mounts.
- `manifest.json` — provenance + adaptations + gaps
  (see `manifest-format.md`);
- `assets.ts` — the generated string module the client imports.

Rules that keep the bundle honest:

- **Regenerate, never copy.** Native assets enter a consumer only
  by running this script against the repo. Hand-carrying CSS/JS
  files between projects creates a second, drifting source.
- **Build inputs are pinned by the template, not chosen.** The
  Chart.js 4.4.0 UMD is the exact file the template references;
  the Inter woff2 files are the ones behind `base.html`'s Google
  Fonts `@import`, bundled as `@font-face` data URIs because the
  sandboxed viewer cannot load the `@import`. No cascade rule
  applies Inter (native `--font-sans` is `"Roboto", sans-serif`),
  so the native font stack is unchanged.
- **Adaptations are recorded and count-checked.** Every
  non-byte-for-byte change lands in the manifest's `adaptations`
  with where/original/replacement/handling. The dialog pattern:
  the template API-enable helper's three synchronous
  `window.confirm`/`window.alert` sites become awaited host hooks
  (`window.__csConfirmHook` / `window.__csAlertHook`, implemented
  by the mount) and the helper becomes `async` — each substitution
  must occur exactly once or the extraction aborts. Native source
  files are never modified.
- **Fail-closed.** Any leftover Jinja in the skeleton or inline
  script aborts the run; a partial bundle is never emitted as if
  complete.
- **Gaps are named.** Endpoints the connector deliberately does
  not carry (the publishing schedule write, the Drive token
  endpoint, re-authenticate routes) are listed in the manifest's
  `gaps`, and the mount adapter answers them with an explicit 501
  JSON error or a concrete not-connected note — never a fake
  success.

## Part 2 — connector/

One privileged host contract, `nativeChannelStats`. Security shape:

- **Fixed map.** The caller names ONE operation from a fixed enum
  plus a plain-JSON args object. The handler maps each operation
  to ONE fixed `(method, path)` on the native backend:

  | Operation | Method + path | Notes |
  |---|---|---|
  | `statistics_get` | GET `/api/channel-statistics` | Cached overview read; no Google call. |
  | `statistics_refresh` | (start-and-poll, below) | Never holds the native POST open. |
  | `statistics_refresh_status` | (host state read, below) | No native request of its own, except the revive probe. |
  | `statistics_detail` | POST `/api/channel-statistics/detail` | One channel report (insights contract). |
  | `statistics_content` | POST `/api/channel-statistics/content` | One Content page/group operation. |
  | `statistics_activity` | POST `/api/channel-statistics/activity` | Saved publication activity projection; local stores only. |
  | `publishing_get` | GET `/api/channel-publishing` | Cached YouTube data and the signed-in owner's local queue projection. |
  | `publishing_refresh` | POST `/api/channel-publishing/refresh` | Explicit per-channel publishing refresh. |
  | `status_get` | GET `/api/status?operation_type=statistics` | Fixed compact read of categories, Regular and Live for the current installation. |
  | `categories_get` | GET `/api/categories` | Category list for the filter. |

  No URL, path, header, command, socket path, or cookie value can
  be supplied by the caller. Deliberately NOT mapped:
  `POST /api/channel-publishing/schedule` (publishing schedule
  WRITE), `/api/gdrive/get-token`, and every re-authenticate route.
- **Per-operation validation before any call.** Args must be plain
  JSON (objects/arrays/strings/finite numbers/booleans/null, depth
  ≤ 32, ≤ 64 KiB serialized). Each operation's key set is closed
  (`keysSubset`): unknown keys are rejected. Typed validators
  (`reqStr`, `optStr`, `optBool`) enforce the native handlers' own
  field contracts and bounds (e.g. `channel` ≤ 128 chars;
  `statistics_content`'s `action` is one of
  peek/catalog/more/performance/earnings/performance_earnings and
  its `page` an integer in 0..10000).
- **Caps and timeouts.** Per-operation: reads 30 s (activity
  60 s), detail/content/publishing-refresh 180 s; response caps
  256 KiB (status/categories) up to 4 MiB (statistics cache). An
  over-cap response is rejected, not truncated. The contract
  timeout (320 s) covers the longest synchronous operation with
  margin.
- **Host-set session and headers.** The handler reads the `session`
  cookie for `127.0.0.1` from `<COOKIE_JAR>` host-side and sends it
  with fixed `Host: 127.0.0.1`, `X-Requested-With: YtFusion`, and
  `Origin: http://127.0.0.1` headers (the pairing the native
  request guard requires against the UDS base URL) over
  `http.request({ socketPath })` — no TCP, no tunnel, no proxy.
  The cookie is never returned, logged, or part of any result. A
  missing jar or session is a hard failure: never anonymous, never
  forged. The cookie is re-read on every attempt, so a session
  refreshed by the stored session flow after an engine restart is
  picked up unchanged.
- **Refresh start-and-poll.** Native's
  `POST /api/channel-statistics/refresh` is synchronous and takes
  >30 s (Data + Analytics queries per channel) — past the Space
  action wall-clock budget. `statistics_refresh` therefore claims
  a run in fixed host-side state files under `<STATE_DIR>`
  (marker/result/body/error), reads the cache's current
  `last_updated` as the baseline through the same
  session-authenticated cache GET, and launches the SAME native
  POST from a detached host process (`spawn` detached = setsid;
  curl over the fixed UDS reading the fixed session jar, with the
  same guard headers), returning immediately with the baseline. A
  start while a run is in flight coalesces onto the in-flight run
  — no second native POST is ever launched.
  `statistics_refresh_status` reads that state: `running` while
  the detached process lives (or the marker is fresh), then
  `succeeded` only when the native response parses as
  `success:true`, else `failed` with the captured native body (≤
  256 KiB) or a concrete transport error. The mount polls this
  (see Part 3) and resolves the native fetch with a fresh
  `statistics_get` on success.
- **Engine revive + `engine_starting`.** A connection-level failure
  (socket ENOENT / ECONNREFUSED / ECONNRESET / EPIPE / ETIMEDOUT
  *before any response byte*) runs `<LAUNCHER_PATH>` once via
  `execFile` (no shell, no caller input; ~20 s wait budget) and
  retries the operation once. A native response — success or
  error — is returned untouched and never retried; timeouts and
  mid-response errors are never revived. If the retry also fails
  at connection level, the caller gets HTTP 503 with
  `{success:false, error:"native engine starting",
  engine_starting:true}` so the mount can keep the native loading
  state and re-check (see Part 3). The status operation doubles as
  the mount's startup probe: with no live run state it makes one
  revive-aware cache read and surfaces the 503 instead of stale
  file state.

**Egress probe contract.** Alongside the connector, the same
privileged file carries a second, diagnostic-only contract,
`googleEgressProbe` (action wrapper `probeGoogleEgress`). It takes
an empty request — the caller supplies no URL, host, path, or
header, so it is not a relay — and, IN the privileged handler
process (no child process), opens a direct HTTPS connection
(CONNECT via the egress proxy configured in the handler process
environment, then TLS) to three constant Google hosts
(`youtube.googleapis.com`, `youtubeanalytics.googleapis.com`,
`oauth2.googleapis.com`) with a credential-free `GET /`. It
returns per-host outcomes plus two booleans (proxy env present /
credentials embedded — never a value). It exists to close the
host egress capability question with evidence from a deployed
action; on the reference host it proved the privileged ACTION
process's egress works for Google hosts while detached
child-daemon contexts are proxy-407-rejected (see the package
STATUS.md, the single source for that finding). It reads and
writes no Space data and makes no native call.

`action-wrappers.ts` holds the `defineAction` entries that forward
to the contract via `ctx.executePrivileged`
(`nativeChannelStatsCall`), plus `getNativeLocalStorage` /
`setNativeLocalStorage` — the durable backing for the mount's
storage bridge (Part 3). The operation enum is repeated in the
action schema on purpose: action schema and privileged contract
must name exactly the same operations.

## Part 3 — mount/

`mount.ts` is the only client-side glue around the bundled native
frontend; it contains no native business logic.

- **Native-path routing.** The viewer may serve the document from
  a `blob:` URL, against which resolving an absolute-path
  reference *throws* — so all routing decisions parse the request
  path against a fixed synthetic base (`http://127.0.0.1/`) used
  purely as a parser. Nothing is ever sent to that origin; routed
  requests become typed connector action calls, unmapped native
  endpoints get the explicit 501 gap response, and non-native
  fetches pass through untouched. `window.fetch` is wrapped for
  the native `/api/` prefixes only; a guard `XMLHttpRequest`
  subclass answers any `/api/` XHR with the same 501 shape so no
  native request can escape the mapper.
- **SDK transport.** Each `(method, path, JSON body)` maps to one
  connector operation + args (the route table mirrors the
  connector's fixed map); the native status + body text are handed
  back as a standard `Response`, so the native code's `.json()`
  calls work unchanged. The one deliberate gap at this layer is
  `POST /api/channel-publishing/schedule`, answered 501 for every
  method.
- **Refresh polling loop.** The native overview refresh resolves
  through the connector's start-and-poll: the mount starts the
  run, then polls `statistics_refresh_status` every ~3 s (bounded
  at ~5 minutes) while the native fetch stays pending — the native
  refresh button keeps its own busy state throughout. A `failed`
  state resolves with the detached run's captured native response
  (the native code shows the error and keeps its last-good cache,
  exactly as for a failed direct refresh); a `succeeded` state —
  or a cache `last_updated` newer than the start baseline —
  resolves with a fresh `statistics_get` payload in the same shape
  the native POST returns. Concurrent refresh fetches share one
  poller. Deadline expiry resolves with a concrete timeout error,
  never a fake success.
- **Resilience + engine-starting read-retry.** Read operations
  coalesce identical in-flight calls and retry a bounded number of
  times with backoff when the *action call itself* throws (the
  native request never ran); native HTTP errors are normal results
  and are never retried, and mutations are never auto-retried. On
  the connector's 503 `engine_starting`, read operations retry up
  to 5 more times at ~10 s gaps (`engine-starting-retry.ts`) while
  the native loading state stays on screen; writes return the 503
  immediately so the user retries explicitly. Connector failures
  surface in a small adapter-owned chip (operation + concrete error
  + Retry) instead of leaving only the native generic offline
  states. No timers exist outside these bounded loops; nothing
  polls while idle.
- **Storage / preferences bridge.** Under the viewer's opaque
  origin the real `localStorage` throws on access, so the mount
  installs a `Storage` shim before any native script runs: reads
  and writes hit an in-memory map hydrated from the Space's
  durable store before boot, and the nine keys the bundled native
  frontend persists — `theme`, `channelStatsMiniPeriod`,
  `channelStatsRpmBasis`, `channelStatsPrivacyMode`,
  `channelStatsTab`, `channelPublishingView`, `channelActivityUpcoming`,
  `channelActivityHorizon`, `channelComparison.v1` — are saved back (debounced) through
  `setNativeLocalStorage`. Every other key lives in memory for the
  session only. Defaults stay the native code's own when a key has
  no stored value. The backing store holds UI selections only —
  never analytics data (the native backend's caches are the single
  data authority). Copy `preferences/selection.ts` beside the consuming
  mount and server actions to satisfy their `./selection` imports.
  Only the validated comparison layout can use up to 16,384 UTF-16 units.
  Layouts beyond the validation limits stay in memory. Keep existing limits
  for all other preferences.
- **Privacy masking hook surface.** Privacy mode is native
  behavior: the native frontend masks monetary values (`$$$$`) and
  channel identity from its own `channelStatsPrivacyMode`
  selection. The mount's part is the surface that makes it work in
  the Space: the selection is one of the bridge's durable keys, so
  the saved Privacy choice is hydrated before the native boot
  reads it synchronously and persists across reopenings without a
  refetch. The adapter adds no masking logic of its own and never
  unmasks anything.
- **Dialog host hooks.** `window.__csConfirmHook` /
  `__csAlertHook` / `__csPromptHook` render a host modal in the
  native dialog structure and return the REAL user decision, for
  the bundle's transformed API-enable helper to await (see Part
  1). Calls are serialized (dialogs never stack); Cancel button,
  Escape, and backdrop click all resolve as cancel (confirm →
  `false`, prompt → `null`) — cancel fails closed, nothing
  auto-approves, and the confirm dialog focuses Cancel by default.
  These hooks do not replace `window.confirm/alert/prompt`.
- **Publishing in the Space.** Set `window.__csReadOnlyPublishing = true`
  before any native script runs. Both the base and cold-bootstrap mounts
  do this. The existing `publishing_get` operation includes the signed-in
  owner's `queued` entries on this VM and a separate `to_verify` list.
  Publish shows upload start. Schedule shows the target publication time.
  Neither a queued job nor an elapsed target proves a video is public.
  Display times in WIB. Keep upload links, queue controls and schedule
  editing out of the Space. Retain the existing connector allowlist and
  the explicit per-channel refresh. The Simple and Advanced views reuse
  one response and persist only the view choice in `channelPublishingView`.
  Verify the choice survives reopening without starting a scan.
- **Channels and Calendar.** Preserve shared filters, the grouped channel
  layouts, the detail panel, local activity timeline and read-only zoom.
  **Reload saved data** reuses the Publishing and compact status GETs.
  It must not make a Google request. Keep channel and operation shortcuts
  within the read-only host boundary and test Privacy on both tabs.
  After changing the range, check **Channels → Calendar** and **Reload
  saved data** in the same viewer. Test a full viewer reload separately.
  Native restoration needs the same history entry, `#calendar` and
  `history.state?.channelReturn?.timeline`. Report only their presence.
  A new or restricted viewer can lose browser history. Keep the
  [preference allowlist](preferences/README.md#what-the-store-holds)
  unchanged and never copy history state into the durable store.
- **Link guard.** Clicks on same-origin native page links the
  bundled code renders (`/re-authenticate/<channel>` "Enable
  earnings" / "Reconnect Analytics" anchors, legacy
  `/fitur_tambahan/yt_upload` links) are intercepted:
  those routes are never called and the click never navigates the
  viewer away; a concrete not-connected note is shown instead.
  External links (YouTube Studio, watch pages, Google Cloud
  Console) pass through untouched.
- **Inline-handler bridge.** Production viewers may block inline
  event-handler attributes via CSP `script-src-attr` (script
  elements and `addEventListener` still work). The bridge is a
  constrained tokenizer/parser/evaluator for exactly the handler
  grammar the bundled sources use — no `eval`, no `Function`
  constructor, no CSP/sandbox change. It attaches
  `addEventListener` equivalents, strips the original attribute so
  each handler fires **exactly once**, bridges dynamically
  inserted nodes via a `MutationObserver` scoped to
  **`document.body`** (native dialogs are appended outside the
  mount root), honors native `el.on*` property assignments as
  superseding the attribute handler (via patched IDL setters),
  resolves the few top-level `let`/`const` globals handler bodies
  reference through a fixed-name scope probe script, preserves the
  member-call receiver (`this`), and reports attributes outside
  the covered grammar instead of guessing. A boot-time probe
  handler + `securitypolicyviolation` listener record the
  per-viewer verdict and bridge coverage to the console as QC
  evidence only.
- **Mount sequence.** Handler diagnostics → transport → storage
  bridge install + durable hydration → dialog hooks → handler
  property supersede → link guard → saved theme class → mount-glue
  styles → native CSS in template cascade order → `rootPath = ""`
  prelude → skeleton → inline-handler probe → native scripts in
  template load order (Chart.js first) → scope-probe script → a
  single re-fired `DOMContentLoaded` so the native boot sequence
  runs exactly as on the native page → inline-handler bridge.

## Host prerequisites

- The native YtFusion backend running on the same host, serving
  its HTTP API on a Unix domain socket (`<SOCKET_PATH>`), with its
  session established in `<COOKIE_JAR>` (a `session` cookie for
  `127.0.0.1`, Netscape format). The connector never logs in and
  never creates a session.
- `<STATE_DIR>` must be private (0700): besides the socket and jar
  it holds the refresh marker/result/body/error state files the
  start-and-poll machinery writes.
- `<LAUNCHER_PATH>`: a fixed, host-owned launcher that starts the
  engine and nothing else. Required properties: flock-guarded (no
  double starts), idempotent (a no-op when the engine is already
  up), no arguments, no shell interpretation of caller input. The
  connector invokes it at most once per failed call. The reference
  lifecycle files live in `../host/`.
- A service manager / supervisor for the engine's normal lifecycle
  (see *Per-runtime instructions*). The launcher path is a
  service-on-request revive, not a supervisor.

## Per-runtime instructions — Muse Space runtime

- **Blob URL base.** The published viewer serves the artifact
  document from a `blob:` URL with an opaque origin (sandboxed
  iframe without `allow-same-origin`). Consequences, all handled
  by `mount.ts`: never parse request URLs against `location.href`
  (throws) — use the synthetic base; `localStorage` is unavailable
  — use the storage bridge; relative asset URLs do not resolve —
  assets ship as generated string modules (`assets.ts`), not
  files.
- **CSP `script-src-attr`.** The production viewer's CSP blocks
  inline handler attributes but not script elements or
  `addEventListener`. The inline-handler bridge in `mount.ts` is
  therefore load-bearing, not optional; do not "fix" handlers by
  weakening the sandbox or CSP.
- **Privileged execution.** Connector handlers run through the
  Space runtime's privileged-handler mechanism
  (`definePrivilegedContracts` / `definePrivilegedHandlers`,
  invoked from actions via `ctx.executePrivileged`). The host side
  must provide `execFile` (for the launcher), `spawn` (for the
  detached refresh runner), and Node-style `http.request` with
  `socketPath` (UDS) — all used without a shell and without
  caller-supplied paths. The action/contract timeout chain must
  cover the longest operation: contract 320 s.
- **Egress capability declaration.** The connector contract
  declares the `public_web_read` capability so the Space's host
  egress permits the native engine's own Google API calls
  (`youtube.googleapis.com`, `youtubeanalytics.googleapis.com`,
  `oauth2.googleapis.com`) when the engine is revived from this
  Space's privileged host context. The declaration changes no
  operation, schema, or handler behavior. The declaration is
  necessary, not sufficient: on the reference host, Google-touching
  actions work only in the supported engine configuration (see
  the readiness limit under *systemd / launcher expectations*
  below). The egress capability
  check is now CLOSED (see Part 2, *Egress probe contract*): the
  supported HTTPS path exists at the privileged-action layer, but
  it does not lift the 407 lineage constraint for the engine
  process, and a second TLS CA layer (httplib2's certifi bundle
  ignoring the host `SSL_CERT_FILE` bundle) is fixable at the host
  I/O boundary — a launcher `sitecustomize` pointing
  `httplib2.CA_CERTS` at the host bundle, TLS verification still
  ON, no native logic moved. Both findings are documented once in
  the package STATUS.md — see `../STATUS.md` (*Egress capability
  check — CLOSED*); this package does not restate them
  differently.
- **systemd / launcher expectations.** Keep `<LAUNCHER_PATH>` as
  the on-demand start path the connector calls when the socket is
  absent (VM resume, service stopped), and run the engine under
  the lifecycle in `../host/`. **On the reference host, systemd is
  rejected** as the engine's service manager — the evidence is in
  `../host/systemd-unit-template.md`. Readiness limit, stated
  plainly: in the supported configuration (agent-lineage
  supervisor from `../host/` + the host CA bundle at the I/O
  boundary), Google-touching actions are **proven working**
  end-to-end (real refresh + detail through the Space,
  2026-12-02). The remaining constraint is a cold revive from
  the artifact-host daemon-spawn lineage, whose proxy
  credentials are 407-scoped for Google hosts: that lineage
  serves the cached/native-local UI fully, but Google actions
  fail honestly until the supervisor owns the engine again.
  The single source for this status is `../STATUS.md` (*Egress
  capability check — CLOSED* and the readiness statement); this
  package does not restate it differently. It is also **not** a 24/7 guarantee: if the host
  itself is hibernated or down, the first call waits out the
  revive budget (~20 s launcher wait per connector call, plus the
  mount's read retries) and then shows the native offline state
  honestly.
- **What not to add.** No scheduled refresh, no agent-mediated
  collector, no second store: the native backend and its cache are
  the single source of truth, and every routine control in the UI
  talks to it through this connector. The publishing schedule
  write stays unmapped.
