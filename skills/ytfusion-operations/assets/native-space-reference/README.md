# Fase 4 generic package — YtFusion native-Space integrations

The reusable supporting code behind the two Muse Spaces that embed
original YtFusion frontends — **YT Upload** and **Channel
Analytics** — exported from the production Spaces for review and
reuse. Each Space keeps the same architecture: the native frontend
bundled byte-for-byte from the YtFusion repo, driven through one
fixed host-side connector to the one native backend on its private
Unix socket. The native backend and its caches are the single data
authority in both; neither Space adds a second store, a shadow
collector, or a scheduled refresh.

This package contains **adapter code only**. It deliberately does
not contain copies of native CSS/JS/template assets (always
regenerated from the repo), the native backend, any user data, or
any credential, cookie value, token, account identity, or
installation path. Instance specifics are replaced by placeholders
(`<STATE_DIR>`, `<SOCKET_PATH>`, `<COOKIE_JAR>`, `<LAUNCHER_PATH>`,
`<SOURCE_REPO>`, `<OUTPUT_DIR>`, `<GIT_REV>`, …), defined per part.

## Layout

| Path | What it is |
|---|---|
| `yt-upload/` | Part A — the YT Upload Space's extraction script + manifest format, fixed UDS connector (JSON surface + binary thumbnail path), action wrappers, and mount adapter. See `yt-upload/README.md`. |
| `channel-analytics/` | Part B — the Channel Analytics Space's extraction script + manifest format, fixed UDS connector (`nativeChannelStats`: statistics/insights/content/activity/publishing surface, start-and-poll refresh) plus the fixed `googleEgressProbe` capability-probe contract, action wrappers, and mount adapter (+ engine-starting retry). See `channel-analytics/README.md`. |
| `host/` | One within-boot supervisor, shared claim helper and guarded bootstrap script. The legacy `ensure-native.sh` only checks health. |
| [`health/`](health/README.md) | Shared owner-only service panel, private probe, guided sign-in and opt-in daily checks across Spaces. |
| [`connections/`](connections/README.md) | Owner-selected Google access check, recent counts for Quick Actions, private inventory and download transport. |
| `STATUS.md` | Verified scope, lifecycle constraints and untested first-run boundaries. |
| `cold-bootstrap/` | Required claim/dispatch/status overlay and UI fragments for both Spaces. |
| `DEPENDENCIES.md` | Observed SDK/toolchain versions and external build inputs. |

## The two Spaces at a glance

| | YT Upload | Channel Analytics |
|---|---|---|
| Native surface | YT Upload workspace (Drive Inbox, Upload Queue, History) | Channel Statistics (Statistics / Insights / Content / Activity / Publishing) |
| Connector contract | `nativeYtUpload` (+ `nativeYtUploadThumbnail` for the one binary path) | `nativeChannelStats` (+ `googleEgressProbe`, diagnostic only) |
| Deliberate gaps | Host file pickers, multipart upload, HDS-side endpoints, the native token endpoint | Publishing schedule WRITE, Drive token endpoint, re-authenticate routes |
| Long operations | Streaming inbox refresh (180 s) | Overview refresh via start-and-poll (detached native POST + status reads) |
| Durable Space-side state | Navigation/preferences bridge only | localStorage bridge keys only (UI selections) |

Both connectors share the same security shape: a fixed operation
enum mapped to fixed `(method, path)` pairs, per-operation arg
validation before any call, per-operation timeouts and response
caps, the native session cookie read host-side from the fixed jar
and never exposed, host-set request headers, and the
required cold-bootstrap overlay: a definite cold socket claims one shared
fixed agent task and waits for verified readiness. Only safe reads replay once;
mutations and uncertain responses are not automatically replayed. Base connector
legacy-launcher code is superseded by that overlay; never deploy it alone.

## Readiness on the reference host

Healthy controls use native directly. Cold recovery uses the supported fixed
agent task from the required [cold-bootstrap overlay](cold-bootstrap/README.md).
That task starts the supervisor in an approved agent execution context with
the host TLS trust bundle. No new Google grant or proxy bypass is involved.

Controlled idle-stop recovery from the deployed Space and a subsequent native
Google read passed on one runtime. Whole-VM replacement, 24/7 uptime and setup
of a new account have not been proved. The [readiness record](STATUS.md) states
that boundary. The old detached-launcher path is superseded; install the overlay
before deploying either Space. host/ensure-native.sh is now a read-only legacy
compatibility hook, never an engine launcher.

## Scope and configuration

Use these files with the assigned runtime's SDK scaffold. They are maintained
reference adapters, not a standalone compiled project or a one-command installer.
Keep the deployed SDK interfaces; configure the named placeholders host-side.
Do not copy a pilot's secrets/session/identity or generated native assets.
Check permissions (state directory 0700, credentials/session/socket 0600), source
revision and existing native work before installation. Launch exactly one engine;
when taking over an older cached process, inspect idle/Stop/Resume and replace
only that installation's identified supervisor/engine. Follow the
[native shutdown/restart procedure](../../references/native-space.md#safely-restart-the-same-installation).
Normal TERM is forwarded by the supervisor; verify its child/socket are down
before replacement. No delete-lock or second-engine workaround is allowed.

The Upload template extractor deliberately rejects template drift because it
contains reviewed offsets. Maintainers must review changes before updating its pin. Run extraction
into a new temporary output directory and use it only after exit 0 and matching
manifest hashes. Failed or partial output must never replace a deployed bundle.
The assets are verified against the assigned source, not a second skill CSS copy.

## Build order for a new Muse

1. **Host first.** Stand up the native YtFusion backend on the
   host with its session established in `<COOKIE_JAR>`, and
   install the `host/` lifecycle files and required `cold-bootstrap/` overlay.
   `<LAUNCHER_PATH>` refers only to the read-only compatibility health hook;
   cold startup comes from the fixed agent task. Neither Space logs in or
   creates a session.
2. **Extract.** Follow the [Upload asset checks](yt-upload/README.md#extract-and-verify-the-upload-assets). Run the part's `extraction/extract_native.py`
   against the YtFusion repo at the pinned `<GIT_REV>` to generate
   the native bundle + `manifest.json` + `assets.ts`. Never
   hand-carry native assets from another project.
3. **Connector.** Install the part's privileged contract +
   handler with the instance's `<STATE_DIR>` / `<SOCKET_PATH>` /
   `<COOKIE_JAR>` / `<LAUNCHER_PATH>` filled in, and its action
   wrappers in the Space's Actions map. Verify the operation enum
   matches exactly between action schema and contract.
4. **UI preferences.** Install the part's `preferences/` actions, table and
   migration using its wiring example. These stores contain UI selections only.
   Preserve the scaffold's `client/src/api.ts` type exports (including
   `ApiRequest`) that the mount imports; do not replace its action client.
5. **Mount.** Wire the part's mount adapter to the typed action
   client and the generated `assets.ts`; keep the mount sequence
   and bridges as exported (they encode viewer constraints —
   blob-URL base, opaque origin, CSP `script-src-attr` — that are
   not visible from the native sources).
6. **Capabilities.** Declare exactly what the part's README lists
   for the Muse Space runtime (for Channel Analytics: the
   connector's `public_web_read` egress declaration). Add nothing
   else.
7. **Verify against the manifest.** Check the shipped bundle's
   hashes against `manifest.json` before trusting it, and confirm
   the connector's named gaps answer with their explicit errors.

## Maintainer review

The source extractors verify the committed source before writing output. The
Upload extractor additionally checks its reviewed template hash because its
current offsets are template-specific. The supervisor reference refuses a
second healthy engine and serializes startup with the shared recovery path. These
packaging guards were added after export; the live instance remains separately
verified. Do not redeploy or restart it merely to synchronize reference files.

## Provenance rules

- **Regenerate, never copy.** Native frontend bytes enter a Space
  only through the extraction scripts from the repo at a pinned
  revision. The manifest (source path + git rev + sha256 per file)
  is the provenance record; a bundle whose hashes do not match its
  manifest is not trustworthy.
- **No silent edits.** Every non-byte-for-byte change an extraction
  makes is recorded in the manifest's adaptations list
  (where/original/replacement/handling); every endpoint a connector
  deliberately does not carry is named as a gap and answered with
  an explicit error, never a fake success.
- **Exports are scrubbed.** Package files carry placeholders, not
  instance paths, emails, cookies/tokens, UUIDs/space IDs, or
  private data. An export is produced by transforming the live
  sources with named, verifiable substitutions — structure and
  validation logic stay intact so the package is the code that
  actually runs, not a rewrite of it.
- **One authority.** The native backend and its caches are the
  single source of truth for both Spaces. The package's durable
  Space-side stores hold UI selections/navigation only.
