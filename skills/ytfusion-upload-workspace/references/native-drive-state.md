# Native Drive state across devices

Read this when setting up or changing a Muse Inbox, collector, status projection
or upload admission. Follow the assigned current YtFusion checkout. Accounts,
device names, package IDs and counts are instance data, never skill defaults.
Similar CSS, a successful scan or a local queue test alone does not establish
the deployed native behavior below.

## Trace the actual source

| Concern | Native implementation to inspect |
| --- | --- |
| Workspace/system folder | `src/hds_drive_system.py`: `select_parent`, `logical`, `path`; registered marker/binding |
| Device schema/freshness | `src/hds_shared_activity.py`: `validate`, `ActivityCache.accept`, `observations`, `DriveTransport.read` |
| Native cached Inbox | `src/hds_inbox_status.py` joins verified activity and history to packages. `src/hds_inbox_dashboard.py` builds the compact index and validates the selected detail pages. |
| Package-scoped pending work | `src/static/js/yt_project_activity.js`: `find`, `pendingYouTube`, `packageQueueRows`, `yuInboxQueueActivity` |
| Facets/selection/destinations | `src/static/js/yt_drive_inbox.js`: `yuFilterDriveRows`; `yt_drive_jobs.js`: `yuDriveRowPresentation`, `yuInboxQueueDestinations` |
| Manifest inventory/receipts | `src/hds_drive_index.py`, `hds_drive_upload_bridge.py`: normalization, `inbox_snapshot`, `package_history`, receipt validation |
| Refresh scopes | Relevant `_hds_start_status_refresh` handlers in `src/app.py`: Drive, history and devices are separate parts |
| Execution coordination | `src/hds_upload_coordination.py`: `UploadCoordination`, `SourceAdmissions`; `hds_drive_coordination.py` and its transport |

With [native behind Space](../../ytfusion-operations/references/native-space.md),
call the actual native APIs and reuse their frontend projector rather than
porting these rules into the artifact. Keep these functions in the native
service; adapt supported host I/O only. Do not import `src/app.py` as a library
or create a Space collector/store/projector. Trace calls to deployed native handlers. Correct contradictory local bridge
notes against current source; an old adapter's omission is not a host limitation.

## Independent evidence and identity

| Evidence | Establishes | Does not establish |
| --- | --- | --- |
| Manifest/current file metadata | Package identity, settings and source availability | No other device assigned this package |
| Valid matching receipts | Accepted upload/history and pending finishing | Which not-yet-uploaded packages are queued elsewhere |
| Native device reports | Last reported work, executor/channel and timing | Exclusive upload lock or permission to take over |
| Registered durable coordination | Dependencies/attempt ownership under that protocol | Fresh source availability, completed finishing or upload authorization |

Carry manifest `projectId`, `jobId` (package ID), `sourceRevision`, `exportIdentity`
when present, `projectRef`, `collectionId`, manifest ID/path/version and video
ID/version through collector → payload → durable store → row/action. Names may
be mapped, for example `projectId` to `project_id`, while retaining value and
provenance. Reject contradictory identities; missing identity is unresolved,
not a new ID. Keep source settings and measured duration. Titles/profile/file
names cannot replace package/version identity.
A changed source revision does not cancel a matching package's peer assignment;
hold it for reconciliation. A receipt for another revision must not silently
mark the current export Uploaded.

Keep manifest inventory independent from binary presence. An uploaded package
whose video was cleaned up remains visible with its history. Do not drop those
manifests or create fake video IDs to fit a video-only schema. Distinguish package
counts, available video files, history events and local queue entries. Explain
coverage instead of forcing equal counters.

## Read and preserve peer reports

`_Device Status` is a real native Drive source. Resolve the registered system
parent: current workspaces can use `_YtFusion System/_Device Status`; legacy
workspaces can keep `_Device Status` at the root. Inspect the marker and
`hds_drive_system.py` rather than guessing between duplicate folders. Inbox reads
must not move system files, create replacement folders or publish a fake native
device identity. Use the existing approved Drive connector/API for small JSON
reads; installing rclone is not required merely to read this schema.

Follow native validation for `ytfusion-device-activity/v1`: matching workspace
scope, device/file identity, positive revision, finite clocks, bounded size/rows,
unique row IDs and supported kind/state. Preserve `generatedAt`, revision, device
label/info and row `projectId`, `packageId`, `draft`, `kind`, `state`, `channel`,
`runAt`, `publishAt`, `stage`, `videoId`, `needsDriveSource` and known issue fields.
Keep the native compatibility treatment of separate `cleanups`. Match project
identity and package ID, using the native legacy draft fallback only where that
evidence actually exists.

Older/conflicting revisions, duplicate device files, wrong scopes, impossible
clocks or failed peer reads must not overwrite good reports. Retain last-known
evidence and coverage/errors. An old pending report is not queue cancellation:
keep the work visible and unavailable for selection until reconciled. Successful
file or receipt sync cannot mark peer coverage complete. Keep each evidence
group's source-check time separate.

Read the current `reviewCount` from the native status projection. A null count
means the check was unavailable. `unlinkedCount` describes preserved history
with no current action. Do not count old job results or duplicated packages
as additional conflicts. Only server-approved `bulkEligible` pairs belong in
**Select eligible**. Revalidate each submitted pair and report partial
results. A transfer fingerprint can help compare rows. It never authorizes
linking histories, admitting an upload or deleting a file.

## One projection for rows, facets and actions

Follow native `pendingYouTube`: `kind == youtube`, state in `queued`, `running`,
`paused`, `stopping`, `interrupted`, `error`. Preserve their distinct meanings.

| Package evidence | Required result |
| --- | --- |
| Matching accepted upload/receipt | Uploaded, retaining finishing/recording issues; not selectable |
| Matching pending peer work | In queue or native attention state, with device/channel/timing; not Ready/selectable |
| Local held/draft work | Prepared / Not started; In queue membership is not executor acceptance |
| Present source, complete applicable evidence, no assignment/history | Ready in Drive |
| Missing/conflicting identity, incomplete peer/history check, uncertain upload | Unresolved/Needs action or held; never confirmed Ready |
| Cleaned-up video plus valid receipt | Uploaded with source absent; not a fresh candidate |

Use the same projection in facets, row badges, bulk selection, details, Add/review
and worker checks. Show `runAt` as **Upload start**, `publishAt` as **Scheduled
publish**, with timezone; neither is inferred from the other. Source profile/batch
is not the destination channel.

Enforce known external assignment/receipt conflicts at the server action,
including stale clients and direct calls without a checkbox. Matching local
work returns its existing job/revision; external work stays with its owner.
Existing held jobs stay held during repairs. Device reports are advisory:
never turn them into a distributed lease, expire them to steal work or use them
to release an attempt. Before real insertion/cleanup, implement the applicable
registered native coordination with supported transport. A local SQL/log claim
only coordinates that executor. If this leg is unavailable, hold execution and
report the specific gap; do not claim native coordination.

## Cached Inbox on the native dashboard and in a Space

The native dashboard requests `X-YT-View: inbox-v1` on cached reads. It keeps
a small index for instant filters, sorting and cross-page selection. Before Add
it requests full metadata from `POST /api/hds/yt_upload/drive_inbox/details`
in pages of up to 50 selected `detailVersion` values. These are opaque keys
bound to the account, root, package and video. Preserve the selection across
pages, reject a changed version or assignment, and prepare drafts only after
every page has passed. Reading details never starts a transfer.

The existing Space bridge requests the regular full-manifest response from
`/drive_inbox?cached_only=true`. It includes the native queue projection and
requires no new action or header. Keep this contract together. A bridge that
requests compact rows must also implement the validated details operation.
Do not treat a title-only manifest as complete metadata or invent missing
descriptions, thumbnail settings or tags.

Use `queueCheckedAt` for the device check, `checkedAt` for the inventory and
`snapshotReadAt` for the server read. A local page reload or HTTP 304 never
advances the device check. A failed or incomplete check, a missing verified
peer report or more than 20 minutes since the last successful device check
holds unconfirmed candidates in **Checking…**. Keep matching pending reports
visible even when old. **History pending** holds a reported upload until its
receipt or an explicit reopening of that same upload is verified. An older
completed job cannot reverse the reopening. If the source file is gone, show
the missing source. Never infer an active upload from a historical entry alone.

## Efficient refresh and acceptance

For Muse file ingestion, test the installed SDK with a small non-sensitive file
before declaring that a transport is unavailable. When action code rejects
Node/Bun host imports, inspect its supported typed host functions in
`server/src/privileged.ts` and the declared `ctx.executePrivileged` contract.
Prove the route by matching the file's source length/digest with the actual action
result; an absent helper in existing source is not a platform limitation.
Read only allowlisted collector outputs bound to the request/workspace, with
bounded size and path checks, then reuse the real schema/digest/import helper.
Pass file references and hashes through the agent, not copied rows or base64.
Wire the dispatched worker to this same entry point so the next **Update Inbox**
click uses it too. Follow the installed SDK's access requirements; do not bypass
its sandbox or write managed artifact storage directly.

Render/filter/page from cached normalized data without Drive scans. Explicit
scoped updates reuse unchanged manifest/report JSON by ID/version/hash and read
only relevant metadata. No video/thumbnail download is needed for queue state.
A normalized package-observation subset is not a new native device report. If
transport needs such a subset, validate the complete source report first and
retain its device/revision/hash, source row count and actual coverage separately
from the projected observations. Never relabel filtered rows as the complete
report or expand coverage to make an import pass. A missing peer read must hold
unconfirmed candidates in both the UI and server; a tooltip alone is insufficient.

Carry parsed structured results to storage; validate identity, row counts,
coverage and payload digest before commit and read back afterward. Never retype
arrays or mark an omitted group fresh. Verify that the supported action actually
consumes the payload: a runner that only emits a request is not a completed
import. For supported chunked intake, use honest partial coverage, stable source
and import identities, per-chunk digest/readback and final identity-set equality;
do not infer missing packages or advance full-scan success from a partial chunk.
The already-open viewer must re-read committed local data without another Google
scan; rebuilding code may require loading its new bundle once, but each later
data refresh must not require another page reload or chat request.
A failed/partial part retains its last success; task Done alone is not reconciliation. Do not scan other workspaces or
query YouTube to compensate for a missing Drive report reader.

Use existing tests first; add only missing affected cases on disposable state:

| Case | Observable acceptance |
| --- | --- |
| Exact package queued/paused on a peer | Not Ready/selectable; device/channel/timing survive reload |
| Same title, different package/project/version | No accidental match or fabricated history |
| Peer report old, unreadable or contradictory | Last-known/uncertain evidence retained; no fresh Ready/takeover |
| Completed receipt and removed binary | Package retained in Uploaded/History; no fake file ID |
| Importer round trip | Identity and normalized rows survive payload/action/durable readback |
| Direct Add/review/claim bypass | Server refuses conflicting/unresolved work; injected insert not called |
| Refresh completion | Same open viewer updates rows/facets; duplicate clicks coalesce; browsing does no collection |

When real status repair is assigned, reuse saved manifests/receipts and one
bounded peer-metadata read for missing evidence, then check the affected exact
package set in the actual viewer. Save source revision and separate evidence
times. Do not hardcode pilot counts/IDs or start upload/cleanup/cron to prove UI
parity. Report tested, deployed and actually verified portions separately.


## Explicit Drive package deletion

Use the assigned native `src/hds_drive_package_delete.py` preview/execute path
and existing durable `trash_packages` worker when package removal is requested.
The native confirmation pins the selection and exact files; source dependency
claims serialize admission against `discard_source`/`discard_cancelled`. Preview
is inert. It trashes video, manifest and owned thumbnail/music; references from
unselected packages retain their assets. Cancel queued source use first. History,
receipts, source projects and YouTube media stay; deletion is not status reset.
Keep general package selection distinct from upload eligibility. Older readers
stop on these new commands, so update the affected executors before using those
chains there. A source/skill update alone does not implement this in a Muse Space.
