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
| `host/` | The engine lifecycle files both connectors depend on: `ensure-native.sh` (flock-guarded, idempotent service-on-request launcher the connectors call on a connection-level failure), `supervise-native.sh` (within-boot supervisor), `systemd-unit-template.md` (the standard unit shape, with the evidence note for hosts where it does not apply). |
| `STATUS.md` | Verified scope, lifecycle constraints and untested first-run boundaries. |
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
service-on-request revive (fixed launcher via `execFile`, one
retry, concrete 503 `engine_starting` while the engine starts).

## Readiness on the reference host

On the reference host, systemd is rejected as the engine's
service manager (evidence: `host/systemd-unit-template.md`) —
systemd does **not** give a working engine there. The egress
capability check is closed (`STATUS.md`): a supported HTTPS path
exists at the Space's privileged-action layer (proven by the
deployed `probeGoogleEgress` action), but it cannot serve
native's I/O and does not lift the 407 lineage constraint for
the engine process. Both engine layers are resolved in the
supported configuration — agent-lineage supervision (proxy
layer) plus the host CA bundle at the I/O boundary (TLS layer,
fixed without disabling TLS) — and a real refresh + detail load
through the Space proved it end-to-end on 2026-12-02. The one
remaining constraint is the daemon-spawn revive lineage (407 on
Google hosts until a supervisor owns the engine). The single
source for this status is `STATUS.md`; nothing else in this
package restates it differently, and no broader readiness is
claimed beyond the proven configuration.

## Scope and configuration

Use these files with the assigned runtime's SDK scaffold. They are maintained
reference adapters, not a standalone compiled project or a one-command installer.
Keep the deployed SDK interfaces; configure the named placeholders host-side.
Do not copy a pilot's secrets/session/identity or generated native assets.
Check permissions (state directory 0700, credentials/session/socket 0600), source
revision and existing native work before installation. Launch exactly one engine;
when taking over a cold cached process, inspect idle/Stop/Resume and replace only
that installation's known process safely before starting its supervisor.

The Upload template extractor deliberately rejects template drift because it
contains reviewed offsets. Update it when that template changes. Run extraction
into a new temporary output directory and use it only after exit 0 and matching
manifest hashes. Failed or partial output must never replace a deployed bundle.
The assets are verified against the assigned source, not a second skill CSS copy.

## Build order for a new Muse

1. **Host first.** Stand up the native YtFusion backend on the
   host with its session established in `<COOKIE_JAR>`, and
   install the `host/` lifecycle files (`<LAUNCHER_PATH>` =
   `ensure-native.sh`; a supervisor or service manager for normal
   lifecycle). Nothing in either Space logs in or creates a
   session.
2. **Extract.** Run the part's `extraction/extract_native.py`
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
second healthy engine and serializes startup with the Space launcher. These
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
