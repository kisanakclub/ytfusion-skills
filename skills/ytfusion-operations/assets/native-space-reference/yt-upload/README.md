# YT Upload — generic integration package (Fase 4, part A)

Apply [the required cold-bootstrap overlay](../cold-bootstrap/README.md)
before deployment. It replaces the legacy launch and retry branches in
the base code. Follow [the setup checks](../../../references/native-space.md#build-and-check-the-upload-space)
and see [verified scope](../STATUS.md).

The Space renders YtFusion **YT Upload** with native templates, scripts
and styles from the assigned commit. A fixed host connector calls the
native backend through its private Unix socket. The mount supplies the
Space integration and isolates the workspace from the host CSS reset.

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

The [Private engine](../../../references/muse-telegram.md) owns authorized
notifications. First enrollment enables Startup only. Upload alerts require
their own assignment. The owner's Private YT Upload Space can display a
[read-only summary](#private-telegram-status). Keep the native Telegram panel,
tokens, pairing files and all notification controls outside the viewer and
bootstrap tasks. Shared excludes Telegram.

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
| `<OUTPUT_DIR>` | Fresh private staging directory for this extraction. |
| `<GIT_REV>` | Full git revision of the repo being bundled. |
| `<STATE_DIR>` | Private host state shared by this installation’s Spaces. |
| `<SOCKET_PATH>` | `<STATE_DIR>/native.sock` — the native backend's Unix domain socket. |
| `<COOKIE_JAR>` | `<STATE_DIR>/cookies.txt` — the native session cookie jar (Netscape format). |
| `<LAUNCHER_PATH>` | Legacy placeholder only. Remove its launch branch when applying the overlay. |

In `extract_native.py` the first three are read from the environment
(`YTFUSION_SRC`, `NATIVE_OUT`, `YTFUSION_REV`) with the placeholders
as defaults, so a scrubbed checkout fails loudly instead of silently
reading the wrong tree.

## Extract and verify the Upload assets

Set `YTFUSION_SRC` to the verified canonical checkout, `YTFUSION_REV` to the
full assigned commit matching the installed UI, and `KIT` to this installation's
`native-space-reference` directory. Run from a private shell.

```sh
export YTFUSION_SRC YTFUSION_REV
NATIVE_OUT=$(mktemp -d) && export NATIVE_OUT &&
python3 "$KIT/yt-upload/extraction/extract_native.py"
```

Continue only on exit zero. Match `manifest.json` → `git_rev` to the assigned
commit. Check each file's size and SHA-256, including the source template
against the checkout. Verify each generated `assets.ts` value matches its
bundled bytes and every mount JS/CSS key resolves. Keep the manifest private
because it contains the source path. Install the verified assets beside
the consumer's mount. Preserve its SDK wiring and recovery overlay.
If the reviewed template hash differs, check installed skill and source
versions and report unresolved drift. Never edit the pin to force a build.

For Private, verify one `button#yuTgOpen` in the extracted header. The
reviewed shortcut supplies only the native paper plane SVG. Keep its
dashboard link, page script and settings panel out of the bundle.
On Shared, verify the button is absent and the workspace makes no
Telegram read.

`extract_native.py` reads the page template, its partials, and the
static JS/CSS from `<SOURCE_REPO>` at `<GIT_REV>` and emits:

- `skeleton.html` — the template's content block with includes
  inlined and the recorded Jinja substitutions applied;
- `inline.js` — the template's inline script (its closing tag is
  located dynamically, never by a stale line count);
- `css/upload-base.css` derives the shared theme, typography, controls,
  container and workspace variables from the native templates and styles.
  Linked JS and CSS files are copied in native load order, including
  `hds_selection_focus.css`. Inline blocks retain their place in the cascade.
- `manifest.json` — provenance + adaptations + gaps
  (see [manifest format](extraction/manifest-format.md));
- `assets.ts` — the generated string module the client imports.

Rules that keep the bundle honest:

- **Regenerate, never copy.** Native assets enter a consumer only by
  running this script against the repo. Hand-carrying CSS/JS files
  between projects creates a second, drifting source.
- **Fail-closed.** A missing substitution pattern in either section or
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
  inbox refresh 180 s, contract ceiling 200 s. Most responses have a
  64 KiB limit. The cached Inbox allows 2 MiB. Only `init` and
  `project_activity_get` allow up to 4 MiB each for large saved
  catalogs and device activity. Reject larger responses in full.
- **Host-set session and headers.** The handler reads the `session`
  cookie for `127.0.0.1` from `<COOKIE_JAR>` host-side and sends it
  with a fixed `Host: 127.0.0.1` header over
  `http.request({ socketPath })` — no TCP, no tunnel, no proxy. The
  cookie is never returned, logged, or part of any result. A missing
  jar or session is a hard failure: never anonymous, never forged.
- **Cold socket.** Replace the base launcher and retry branch. Only a
  missing or refused socket before any response (ENOENT/ECONNREFUSED)
  returns 503 with `engine_starting: true`. The action claims recovery
  once across Spaces. Preserve the [Telegram filtering](#private-telegram-status),
  other native responses and structured 400/502 failures. Lost responses
  and timeouts can follow an accepted request.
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

### Private Telegram status

Bind a server-side `requireOwner(ctx): Promise<void>` alongside
`nativeYtUploadCall` in the private YT Upload Space. Supply it from the
host's authenticated owner policy. For every read, verify the signed-in
viewer is the assigned owner of this installation, reject delegated access
and throw on any mismatch. Resolve with `undefined` on success. A missing
callback, an exception or any other return value must give a fixed 403
before privileged dispatch or cold recovery. Keep the privileged handler
reachable only through this checked action. Never infer ownership from a
viewer argument, the presence of a native session or a private Space URL.

Only the host may send these fixed bodies to
`POST /api/hds/yt_upload/telegram` over the authenticated socket with
`Origin: http://127.0.0.1` and `X-Requested-With: YtFusion`. Accept no
arguments or caller-selected action. Leave the raw panel route unmapped
in the viewer.

| Operation | Host body | Viewer data |
| --- | --- | --- |
| `telegram_status` | `{"action":"status"}` | Upload on, off or unavailable in the header |
| `telegram_details` | `{"action":"get"}` | Configured flag, route count, Upload scope and master switch, Startup, Uploaded, Scheduled, reminder channel filter and both reminder switches and lead times |
| `telegram_activity` | `{"action":"activity"}` | Separate pending and skipped reminder counts and up to five recent deliveries with event, state and time only |

Read status on open. Request details and activity only when the owner opens
or refreshes the summary. Use `settings.success` for Uploaded. Top-level
`success` indicates request success.

Map `settings.reminder_monetized` to `data.reminderMonetized`. With Upload
and either reminder mode on, show **Reminders → Channels**. True limits both
modes to monetized channels within the Upload scope (**Monetized only** or
**Monetized selection only** for a selection). False means **Same as upload**.

From the first 50 native `upcoming` rows, count `pending` in `data.upcoming`
and `skipped` in `data.skipped`. Show **Pending reminders** and **Skipped reminders**
only when their respective counts are nonzero. A skip can reflect current
ineligibility. The count gives no reason and leaves the upload schedule unchanged.

Build the result from validated fields **inside the privileged connector**
before any response reaches the action or viewer. Never forward raw bodies
or errors, titles, channel data, IDs, addresses, device information, tokens
or revisions. Return a safe unavailable state on a failed read. Keep the
shared recovery overlay and existing SDK bindings. Never poll Telegram,
call its API, set up a connection, preview or send messages, or change settings.

Run `node --test "$KIT/yt-upload/fixtures/telegram-connector-fixture.mjs"`
with Node 24 on synthetic data. Check the [header and details](../../../../ytfusion-upload-workspace/references/ui-reference.md#native-header-and-sync-overview)
separately in the deployed owner viewer on desktop and mobile.

### Sync and review

Deploy the connector, action schema and mount together. Keep the recovery
overlay in the deployed Space. Run `node --test fixtures/sync-queue-fixture.mjs`
with Node 24 to check the request contract using synthetic data.

- **Sync now** forwards `migrateIds` to the native status refresh. Only one
  of `full`, `retryFailed` and `migrateIds` can be true at once. Check the
  native acknowledgement and the final result before reporting completion.
- On a completed job, repairing the thumbnail or playlist requires the
  current job revision. Send one operation per request.
- **Link histories** and **Keep separate** send up to 200 eligible review
  pairs per request. The native service checks both IDs against its current
  review list. Preserve partial results and leave rejected pairs visible.
- **Manage files** opens the saved plan on the device that owns the footage.
  Use the native review and confirmation dialog. Keep and retry require
  confirmation. Retry also requires the signed review token for that list.
  Reload an expired review and ask again. Never replay a write after an
  uncertain response or send a list of paths supplied by the viewer.

Verify cancellations, stale reviews, partial results and file actions with
isolated fixtures. A maintenance update grants no permission to link real
projects, change a real job or delete footage.

## Part 3 — mount/

`mount.ts` is the only client-side glue around the bundled native
frontend. Use the matching mount and assets together. The extractor checks
both load orders. The mount rejects missing assets before touching the viewer.

### Check native rendering on updates

Run the offline comparison when the template, mount or layout changes.
Keep `YTFUSION_SRC` exported from extraction. Use Jinja2, Python Playwright,
Chromium and Node 24. Set `CHROME_PATH` if using an installed browser.

```sh
python3 "$KIT/yt-upload/fixtures/visual-parity.py" "$NATIVE_OUT"
```

The test renders the actual Jinja page and compares it with the extracted
Space under a host CSS reset on desktop, tablet and mobile. When available,
set `YT_UPLOAD_HOST_CSS` to a local copy of the compiled host stylesheet
before running the test. Without it, the fixture cannot detect extra rules
in the consumer's theme. Keep the stylesheet private.

Scope host control sizing to the host's own panels. A global minimum height
on buttons or summaries can stretch Drive and Parallel transfers help buttons
even in dialogs mounted outside the workspace. Check the
[dialog and mobile criteria](../../../../ytfusion-upload-workspace/references/ui-reference.md#dialog-and-mobile-checks)
in the deployed viewer too. Use a mount without a second theme, wrapper
padding or navigation. Set `--yu-mobile-toolbar` to the measured host overlay
height, including `0px` when the host already reserves its space. Safe area
is handled separately. Preserve any host SDK bindings and recovery overlay.
When native fails too, correct the native implementation and rebuild.

### Mount behavior

- **Header and project links.** Only the Space mount omits the host's **Folder HDS**
  trigger and dialog before native scripts run. A normal open makes no request
  for `/api/hds/collection-location`. Keep this endpoint outside the connector.
  Verify the disk indicator, sync controls, Drive **Source folder** filter and
  Upload Queues remain available. Open **How it works** and expand a branch
  of the guide. Keep the project status visible while hiding native Single
  and Batch editor links, including in dialogs. Keep reports from other
  devices read-only. See [Sync and review](#sync-and-review).
  Run the offline [header smoke test](fixtures/collection-picker.py) with
  `python3 "$KIT/yt-upload/fixtures/collection-picker.py" "$NATIVE_OUT"`
  after extraction, with Node 24 and Python Playwright available.
- **Channel details.** Set `window.__yuSpaceHost = true` before running native
  scripts. The extractor removes both native page URLs from `#yuJobs`. Keep
  account details from `init` and allow initials when the host blocks the
  saved avatar. Keep the host CSP unchanged. Do not guess an Analytics Space
  URL or expose a Channel Manager route. The phone sheet must clear the
  host toolbar. Test the avatar and Escape without expanding the queue.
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
  operation + args. Native routes receive a standard `Response` for
  `.json()` calls and streaming NDJSON. The [Telegram summary](#private-telegram-status)
  uses the three fixed reads directly. Raw panel requests stay blocked.
- **Recovery.** Coalesce matching reads and refreshes. On a cold socket
  the overlay checks shared state every three seconds for up to five
  minutes. Surface Blocked and timeout. After Ready, replay only a safe
  read once. A failed replay ends that request. Never replay writes or
  explicit refreshes, including Drive Inbox and schedule refresh GETs.
  Check the original result before retrying an uncertain operation.
- **Binary/blob handling.** Thumbnail `<img>`s are intercepted two
  ways — a patched `HTMLImageElement.src` setter for programmatic
  sets, and a `MutationObserver` for parser/innerHTML-inserted
  images — validated against the native asset forms, fetched
  through the typed thumbnail action, and swapped to blob
  objectURLs. In the read-only viewer, the connector supplies a
  preview JPEG only. The native fallback displays **Preview only**
  and disables **Download**. The viewer waits for real bytes before
  firing its load handler. For list images a placeholder is set so the browser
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
  fabricated. The Space skips the native base page. Its prelude must expose
  `hdsCollectionKey` before the queue scripts run, including when storage is
  unavailable. Keep an existing host key function. The fallback uses the
  isolated Upload viewer's own namespace. It grants no HDS access or durable
  storage. A failed draft save must remain visible.
- **Mount sequence.** Base theme variables → native CSS in template
  cascade order → `rootPath = ""` and `hdsCollectionKey` prelude → skeleton → inline-handler
  probe → native scripts in template load order → scope-probe
  script → a single re-fired `DOMContentLoaded` so the native boot
  sequence runs exactly as on the native page.
  On upgrades, check the installed prelude even if every extracted hash
  matches. Verify the server role, Drive Inbox, Upload Queues and History
  in the active viewer. A successful settings request alone cannot prove
  the workspace opened.

## Host prerequisites

- The native YtFusion backend running on the same host, serving its
  HTTP API on a Unix domain socket (`<SOCKET_PATH>`), with its
  session established in `<COOKIE_JAR>` (a `session` cookie for
  `127.0.0.1`, Netscape format). The connector never logs in and
  never creates a session.
- Start one [supervisor](../host/supervise-native.sh) from the approved
  agent context for initial installation. Cold recovery uses the fixed
  task and host claim helper. `ensure-native.sh` only checks health.
  Preserve the same managed identity, session, active-work guards and
  private state directory across Spaces.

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
  must provide `execFile` (for the fixed claim helper) and Node-style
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
- **Recovery verification.** Check the supervisor and authenticated
  native engine on the assigned host. After recovery verify one approved
  bounded Google read through the deployed action. Record any untested
  VM replacement separately. Use a disposable local test for replay
  behavior with `node --experimental-strip-types "$KIT/yt-upload/fixtures/recovery-replay-fixture.mjs"`.
- **What not to add.** No scheduled refresh, no shadow collector, no
  second store: the native backend and its cache are the single
  source of truth, and every routine control in the UI talks to it
  through this connector.
