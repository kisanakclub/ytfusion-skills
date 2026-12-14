# YT Upload — generic integration package (Fase 4, part A)

**Current recovery contract:** apply [the required cold-bootstrap overlay](../cold-bootstrap/README.md)
before deployment. It supersedes this base extraction/transport reference's
older detached-launcher revival sections. The legacy launcher is read-only;
healthy native operation maps/assets stay in this base. See ../STATUS.md for
verified scope and limits.

The reusable supporting code behind a Muse Space that embeds the
original YtFusion **YT Upload** workspace: the native frontend bundled
byte-for-byte from the YtFusion repo, driven through a fixed
host-side connector to the native backend on its private Unix
socket. A new Muse instance can rebuild this integration from this
package without rewriting the adapter layer.

Regenerate from the assigned YT Upload source and record its revision and
file hashes in the extraction manifest.
Load `yt_publication.js` immediately after `yt_completed_groups.js`.
The `publications` operation reads visibility and publication times from
the local cache using up to 250 channel/video pairs within the request cap.
Verify a read with `{"pairs":[]}` returns HTTP 200 and `google_requests: 0`.
Use the native **Completed** count and per-video visibility or schedule.
The elapsed **Scheduled for** label retains the saved WIB time. Only future
schedules remain in the VPS agenda for completed uploads, including cleared
cards. Keep this lookup local and avoid adding publication polling.
Keep Telegram setup on the local Private dashboard. The extraction omits
its panel and the connector exposes no Telegram operations.

This package uses placeholders for installation details (see
*Placeholders*). It excludes the following items.

- copies of the native CSS/JS/template assets — those are always
  regenerated from the YtFusion repo by `extraction/` (there is no
  second source of native code);
- the native backend itself, its database, or any user data;
- any credential, cookie value, token, account identity, or
  installation path.

## Layout

| Path | What it is |
|---|---|
| `extraction/extract_native.py` | The extraction script that generates the bundled native frontend from a YtFusion repo checkout. |
| `extraction/manifest-format.md` | The manifest schema (source path + git rev + sha256 per file) and the adaptations-list pattern. |
| `connector/native-yt-upload-connector.ts` | The fixed UDS connector: privileged contracts + handlers for the JSON operation surface and the binary thumbnail path. |
| `connector/action-wrappers.ts` | The two thin Space actions that forward to those contracts. |
| `mount/mount.ts` | The client mount adapter: transport interception, routing, resilience, thumbnails, dialog hooks, navigation bridge, inline-handler bridge, and the mount sequence. |

## Placeholders

| Placeholder | Meaning |
|---|---|
| `<SOURCE_REPO>` | Path of the YtFusion source repo checkout on the build host. |
| `<OUTPUT_DIR>` | Where the extraction writes the bundled native assets (the consumer's `client/src/native/`). |
| `<GIT_REV>` | Full git revision of the repo being bundled. |
| `<STATE_DIR>` | Per-installation host state directory holding the three paths below. |
| `<SOCKET_PATH>` | `<STATE_DIR>/native.sock` — the native backend's Unix domain socket. |
| `<COOKIE_JAR>` | `<STATE_DIR>/cookies.txt` — the native session cookie jar (Netscape format). |
| `<LAUNCHER_PATH>` | `<STATE_DIR>/ensure-native.sh` — the fixed engine launcher (see *Host prerequisites*). |

In `extract_native.py` the first three are read from the environment
(`YTFUSION_SRC`, `NATIVE_OUT`, `YTFUSION_REV`) with the placeholders
as defaults, so a scrubbed checkout fails loudly instead of silently
reading the wrong tree.

## Part 1 — extraction/

`extract_native.py` reads the page template, its partials, and the
static JS/CSS from `<SOURCE_REPO>` at `<GIT_REV>` and emits:

- `skeleton.html` — the template's content block with includes
  inlined and the recorded Jinja substitutions applied;
- `inline.js` — the template's inline script (its closing tag is
  located dynamically, never by a stale line count);
- `css/*.css`, `js/*.js` — byte-for-byte copies, in the template's
  own load order;
- `manifest.json` — provenance + adaptations + gaps
  (see `manifest-format.md`);
- `assets.ts` — the generated string module the client imports.

Rules that keep the bundle honest:

- **Regenerate, never copy.** Native assets enter a consumer only by
  running this script against the repo. Hand-carrying CSS/JS files
  between projects creates a second, drifting source.
- **Fail-closed.** A missing substitution pattern (script section) or
  any leftover Jinja in the skeleton/inline script aborts the run.
- **Gaps are named.** Endpoints the connector deliberately does not
  carry (host file pickers, multipart upload, HDS-side endpoints)
  are listed in the manifest's `gaps`, and the mount adapter answers
  them with an explicit 501 JSON error — never a fake success.

## Part 2 — connector/

One privileged host contract, `nativeYtUpload`, plus one binary
contract, `nativeYtUploadThumbnail`. Security shape:

- **Fixed map.** The caller names ONE operation from a fixed enum
  plus a plain-JSON args object. The handler maps each operation to
  ONE fixed `(method, path)` on the native backend. No URL, path,
  header, command, socket path, or cookie value can be supplied by
  the caller. The native token endpoint (`/api/gdrive/get-token`) is
  deliberately NOT in the map.
- **Per-operation validation before any call.** Args must be plain
  JSON (objects/arrays/strings/finite numbers/booleans/null, depth
  ≤ 32, ≤ 64 KiB serialized). Typed validators (`reqStr`, `optStr`,
  `optBool`, `optInt`, `reqArray`, `reqProjectRef`, `pathId`) check
  each operation's actual fields; path-segment ids are restricted to
  a conservative charset with no traversal and are URI-encoded.
  Some operations narrow the body to exactly the fields the native
  endpoint accepts (e.g. the Drive-bridge config can never change
  the bridge root; the bridge test can never run as a write probe).
- **Caps and timeouts.** Reads 30 s, writes 120 s, the streaming
  inbox refresh 180 s, contract ceiling 200 s. Response caps are
  per-operation (64 KiB for most, up to 2 MiB for the cached inbox).
  An over-cap response is rejected, not truncated.
- **Host-set session and headers.** The handler reads the `session`
  cookie for `127.0.0.1` from `<COOKIE_JAR>` host-side and sends it
  with a fixed `Host: 127.0.0.1` header over
  `http.request({ socketPath })` — no TCP, no tunnel, no proxy. The
  cookie is never returned, logged, or part of any result. A missing
  jar or session is a hard failure: never anonymous, never forged.
- **Engine revive + `engine_starting`.** A connection-level failure
  (socket ENOENT / ECONNREFUSED *before any response*) runs
  `<LAUNCHER_PATH>` once via `execFile` (no shell, no caller input;
  20 s wait budget) and retries the operation once. A native
  response — success or error — is returned untouched and never
  retried; timeouts and mid-response errors are never revived. If
  the retry also fails at connection level, the caller gets HTTP
  503 with `{success:false, error:"native engine starting",
  engine_starting:true}` so the mount can keep the native loading
  state and re-check (see Part 3).
- **Binary thumbnail path.** `nativeYtUploadThumbnail` performs ONE
  GET of the native `drive_thumbnail` endpoint over the same
  socket/session. The caller names only what the native UI's
  selected row already carries: a job id in the native 12-hex shape,
  or the row's Drive-root-relative manifest `.json` path (no leading
  `/`, no `..`/empty segments, no backslashes or control chars),
  plus an optional cache-buster in a fixed charset. Bytes are capped
  at 512 KiB and returned as base64 + content type; a native JSON
  error passes through as `error` text, never disguised as image
  bytes.

`action-wrappers.ts` holds the two `defineAction` entries
(`nativeYtUploadCall`, `nativeYtUploadThumbnail`) that forward to
the contracts via `ctx.executePrivileged`. The operation enum is
repeated in the action schema on purpose: action schema and
privileged contract must name exactly the same operations.

## Part 3 — mount/

`mount.ts` is the only client-side glue around the bundled native
frontend; it contains no native business logic.

- **Synthetic-base route parsing.** The viewer may serve the
  document from a `blob:` URL, against which resolving an
  absolute-path reference *throws* — so all routing decisions parse
  the request path + query against a fixed synthetic base
  (`http://127.0.0.1/`) used purely as a parser. Nothing is ever sent
  to that origin; routed requests become typed connector action
  calls, unmapped native endpoints get the explicit 501 gap
  response, and non-native fetches pass through untouched.
- **SDK transport.** `window.fetch` (and `XMLHttpRequest`, for the
  one multipart endpoint) are wrapped for the native API prefixes
  only. Each `(method, path, JSON body)` maps to one connector
  operation + args; the native status + body text are handed back as
  a standard `Response`, so the native code's `.json()` calls and
  NDJSON stream reader work unchanged.
- **Resilience.** Read operations coalesce identical in-flight
  calls and retry a bounded number of times with backoff when the
  *action call itself* throws (the native request never ran);
  native HTTP errors are normal results and are never retried, and
  mutations are never auto-retried. On the connector's 503
  `engine_starting`, reads retry up to 5 more times at ~10 s gaps
  while the native loading state stays on screen; writes return the
  503 immediately so the user retries explicitly. Connector failures
  surface in a small adapter-owned chip (operation + concrete error
  + Retry) instead of leaving only the native generic offline
  states. No timers exist outside these bounded loops; nothing
  polls while idle.
- **Binary/blob handling.** Thumbnail `<img>`s are intercepted two
  ways — a patched `HTMLImageElement.src` setter for programmatic
  sets, and a `MutationObserver` for parser/innerHTML-inserted
  images — validated against the native asset forms, fetched
  through the typed thumbnail action, and swapped to blob
  objectURLs. A placeholder is set synchronously so the browser
  never fires the native `onerror` for the unroutable origin URL;
  on a native error the adapter reproduces the native fallback
  exactly (parent gets `.preview-missing`, the img is removed).
- **Dialog host hooks.** `window.__yuConfirmHook` /
  `__yuAlertHook` / `__yuPromptHook` render a host modal in the
  native dialog structure and return the REAL user decision. Calls
  are serialized (dialogs never stack); Cancel button, Escape, and
  backdrop click all resolve as cancel (confirm → `false`, prompt →
  `null`) — cancel fails closed, nothing auto-approves, and the
  confirm dialog focuses Cancel by default. These hooks do not
  replace `window.confirm/alert/prompt`.
- **Inline/dynamic handler bridge.** Production viewers may block
  inline event-handler attributes via CSP `script-src-attr` (script
  elements and `addEventListener` still work). The bridge is a
  constrained tokenizer/parser/evaluator for exactly the handler
  grammar the bundled sources use — no `eval`, no `Function`
  constructor, no CSP/sandbox change. It attaches `addEventListener`
  equivalents, strips the original attribute so each handler fires
  **exactly once**, bridges dynamically inserted nodes via a
  `MutationObserver` scoped to **`document.body`** (native dialogs
  are appended outside the mount root), honors native `el.on*`
  property assignments as superseding the attribute handler (via
  patched IDL setters), resolves the few top-level `let`/`const`
  globals handler bodies reference through a fixed-name scope probe
  script, and reports attributes outside the covered grammar
  instead of guessing. A boot-time probe handler +
  `securitypolicyviolation` listener record the per-viewer verdict
  and bridge coverage to the console as QC evidence only.
- **Navigation + storage bridge.** Under the viewer's opaque
  origin, `history.pushState` throws `SecurityError` and
  `localStorage` is unavailable. The navigation adapter wraps
  push/replaceState: the intended tab/filter (native URL vocabulary)
  is recorded on every write, persisted to the Space's durable
  preferences through its actions, and restored once on mount
  through the native tab controller itself. No `popstate` is
  fabricated. (Other native `localStorage` uses are already
  try/catch-guarded in the native sources and simply no-op.)
- **Mount sequence.** Base theme variables → native CSS in template
  cascade order → `rootPath = ""` prelude → skeleton → inline-handler
  probe → native scripts in template load order → scope-probe
  script → a single re-fired `DOMContentLoaded` so the native boot
  sequence runs exactly as on the native page.

## Host prerequisites

- The native YtFusion backend running on the same host, serving its
  HTTP API on a Unix domain socket (`<SOCKET_PATH>`), with its
  session established in `<COOKIE_JAR>` (a `session` cookie for
  `127.0.0.1`, Netscape format). The connector never logs in and
  never creates a session.
- `<LAUNCHER_PATH>`: a fixed, host-owned launcher that starts the
  engine and nothing else. Required properties: flock-guarded (no
  double starts), idempotent (a no-op when the engine is already
  up), no arguments, no shell interpretation of caller input. The
  connector invokes it at most once per failed call.
- A service manager for the engine's normal lifecycle (see
  *Per-runtime instructions*). The launcher path is a
  service-on-request revive, not a supervisor.

## Per-runtime instructions — Muse Space runtime

- **Blob URL base.** The published viewer serves the artifact
  document from a `blob:` URL with an opaque origin (sandboxed
  iframe without `allow-same-origin`). Consequences, all handled by
  `mount.ts`: never parse request URLs against `location.href`
  (throws) — use the synthetic base; `localStorage` and history
  writes are blocked — use the preferences/navigation bridge;
  relative asset URLs do not resolve — assets ship as generated
  string modules (`assets.ts`), not files.
- **CSP `script-src-attr`.** The production viewer's CSP blocks
  inline handler attributes but not script elements or
  `addEventListener`. The inline-handler bridge in `mount.ts` is
  therefore load-bearing, not optional; do not "fix" handlers by
  weakening the sandbox or CSP.
- **Privileged execution.** Connector handlers run through the
  Space runtime's privileged-handler mechanism
  (`definePrivilegedContracts` / `definePrivilegedHandlers`,
  invoked from actions via `ctx.executePrivileged`). The host side
  must provide `execFile` (for the launcher) and Node-style
  `http.request` with `socketPath` (UDS) — both are used without a
  shell and without caller-supplied paths. The action/contract
  timeout chain must cover the longest operation: contract 200 s.
- **Egress capability declaration.** The connector itself makes no
  external network calls (UDS only). The native engine's own Google
  API traffic happens host-side in the native process and is governed
  by the host's egress rules, not by artifact code — the deployment
  must allow the engine's Google hosts (`youtube.googleapis.com`,
  `youtubeanalytics.googleapis.com`) at the host level. If a variant
  integration reads Drive thumbnails through a Google Drive
  connector instead of the native endpoint, declare that connector
  capability (`google_drive` `files.get`, read-only) in the Space's
  capability manifest; nothing in this package needs it.
- **systemd / launcher expectations.** Keep `<LAUNCHER_PATH>` as the
  on-demand start path the connector calls when the socket is
  absent (VM resume, service stopped), and run the engine under
  the lifecycle in `../host/`. **On the reference host, systemd is
  rejected** as the engine's service manager — the evidence is in
  `../host/systemd-unit-template.md`. Readiness limit, stated
  plainly: in the supported configuration (agent-lineage
  supervisor from `../host/` + the host CA bundle at the I/O
  boundary), the shared engine's Google-touching actions are
  **proven working** end-to-end (2026-12-02); a cold revive from
  the artifact-host daemon-spawn lineage remains 407-limited for
  Google hosts and serves the cached/native-local UI only until
  the supervisor owns the engine again. The single source for
  this status is `../STATUS.md`; this package does not restate
  it differently. It is also **not** a
  24/7 guarantee: if the host itself is hibernated or down, the
  first call waits out the revive budget (~20 s launcher wait per
  connector call, plus the mount's read retries) and then shows the
  native offline state honestly.
- **What not to add.** No scheduled refresh, no shadow collector, no
  second store: the native backend and its cache are the single
  source of truth, and every routine control in the UI talks to it
  through this connector.
