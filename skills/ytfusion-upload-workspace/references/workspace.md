# Upload Queues, Drive Inbox and History in Muse

## Authority and first useful proof

For a new Muse instance, native YtFusion behind the Space is required; follow
[the private bridge guide](../../ytfusion-operations/references/native-space.md).
Its authenticated `/api/hds/yt_upload` routes operate the real native queue,
inventory and durable jobs. Space renders results and sends controls; it has no
competing job store or ported status rules, and routine clicks do not need AI.
Preserve an existing explicit `agent_executor` choice until migration is assigned.
Legacy worker/store instructions apply only to that existing legacy assignment,
never to a new native instance. Do not import `src/app.py` as
a helper, copy Private engines into a skill or fabricate native project state.

Use the actual supported Space storage/actions and worker invocation facilities.
Inspect their current documentation before selecting a bridge. A Space can
persist interactive data; this does not by itself establish that the worker VM
can read it or that a Space action can launch a long-running transfer. Conversely,
an older artifact's manual chat refresh is not evidence of a platform-wide limit.
No public tunnel or new grant is part of workspace setup.

The initial proof is read/preparation only: list assigned Drive packages, save an
explicitly selected real package as a draft/held job, reload the viewer, read it
through the executor's supported dry-run path and confirm matching IDs/settings.
The dry-run does not download video contents, insert/update a YouTube video,
write Drive history, delete files, set `execution_authorized`, or create a
recurring schedule. It does not consume or mark the job complete. Use existing
disposable fixture rows for mutation failure checks; keep live selections held.

If no direct worker bridge is available, retain the useful Inbox and persistent
held queue. Implement a bounded, explicit agent-mediated reconciliation from
the durable store if the host supports it, then show its actual acknowledgement
and time. Explain the concrete missing automated leg. Do not call manual transfer
automatic, silently mirror jobs to unrelated files, or require the user to copy
tokens/technical JSON. A script that loads a private export is only an export
reader until actual supported retrieval and round-trip identity are verified.

## Operator flow and status

Use the native **channel queue → select videos → review batch plan** flow even
when execution is not enabled. A private pilot is existing data, not the normal
assignment or the default for every new Muse. Inspect the current queue setup,
Inbox picker and Review & queue source, not just a pilot screenshot.

- **New queue** selects a connected target and publication policy; **Add videos**
  selects source packages for that queue. Channel/mode are inherited rather than
  reselected for each video. Reuse an existing channel/mode queue by default.
  Retain explicit private/unlisted queues without silently converting them.
  An explicit visibility change while editing a Drive draft moves it to a
  separate queue for that mode. Review its timing there before admission.
- **Review queue** shows the batch timing and a per-video preview. Resolve the
  recorded package, assignment and workflow defaults once. Use **Edit metadata**
  only for overrides or genuinely missing choices; do not force the user through
  description/tags/audience forms for every video. Batch review stores each exact
  settings snapshot and planned time. An untouched legacy draft stays unreviewed.
- Source selection and Save can prepare held jobs without starting execution.
  Name actions for their real effect (**Prepare N videos** in a held executor);
  use Start/Pause only once an actual supported executor implements them.
- Populate targets from a private registry of verified connected channels,
  including connection identity and saved verification evidence. The registry
  is assignment data, not a channel constant in frontend source. Render it
  without a new Google request. An unverified target remains incomplete; a
  typed name or non-empty channel ID does not establish a connection.
- An **Ask Muse to review/update** control uses an actual supported host handoff
  with the stored job ID/revision or Inbox scope. Verify delivery before saying
  Sent. A request saved in a database is not a running worker. If delivery is
  unavailable, show the concrete next step without asking for tokens or JSON.
  Read/review requests do not authorize transfers or new account onboarding.
- Keep queue state (**Draft**, **On hold**, **Running**) separate from validation
  (**Passed**, **Needs review**, **Expired**). A dry-run's Held verdict must not
  masquerade as the entry's queue state or a worker heartbeat. Show validation
  time and expire it by the actual validator's revision/age policy. Preserve
  the previous acknowledgement as evidence.
- Lead with the snapshot's last successful check and the job's saved/validated
  times in WIB. Reading the store now does not make its data current. Keep
  technical read times and export/schema details in the info panel.

## Readiness and admission

For the source map, identity fields, peer report reader, state precedence and
bounded acceptance cases, read [Native Drive state](native-drive-state.md).
Its requirements apply to the collector, durable store, UI and executor together.

Use the native distinctions, with one projection for Inbox, queue and History:

| Evidence | Operator-facing state |
| --- | --- |
| Peer coverage missing or expired | Checking… until a successful device check verifies availability |
| Executor reports acceptance while its matching receipt is missing | History pending, held until reconciled |
| Source exists in the saved inventory with verified coverage and no assigned work | Ready in Drive, with the inventory's actual check time |
| Saved draft or held plan; executor has not accepted it | Prepared / Draft · Not started |
| Executor accepted the exact revision; no active claim | Queued, Paused or Waiting for schedule, according to its actual control/timing state |
| Current executor report/claim | Processing and the measured stage/progress; show last report time |
| YouTube accepted a video ID | Uploaded, retaining publication intent and pending finishing/receipt work |
| Required finishing, shared receipt and selected cleanup resolved | Completed |
| Uncertain outcome, conflicting source/report or failed required leg | Needs attention, with the specific next action |

The **In queue** facet may include preparation, as native does. Its row badge
still says **Prepared** until executor acceptance; the selected target is not a
worker report. **On hold** on a draft is not a paused running queue. Validation
expiry belongs in review/info, not as the upload stage or several repeated badges.
Private/public/unlisted/scheduled are publication policies, not execution states.
Unknown historical completion details remain **Not recorded**.

For completed YouTube jobs, show one count in **Completed**. Expand it for
per-video visibility or schedule. Prefer the newest matching saved YouTube
result or local Publishing/Content observation and indicate the source on
hover. **Public**, **Private** and **Unlisted** describe visibility.
**Uploaded** is the fallback when visibility is missing or the observation
has expired. Preserve **Processing failed**, **Rejected** and **Deleted**
when observed. Report actual publication only with separate evidence.

**Scheduled** includes a future time in WIB. **Scheduled for** retains the
elapsed time without creating a task. Keep only future schedules of completed
uploads in the VPS **Global schedule**, including cleared results. Apply
matching schedule changes and cancellations without restoring hidden cards.
Opening queues uses local data only. The optional
[Private alerts](../../ytfusion-operations/references/yt-upload.md#optional-private-yt-upload-alerts)
report acceptance and reminders without polling YouTube for publication.
On Private Muse, show the owner only the Upload switch status in the header.
Opening the icon or selecting **Refresh** reads the [settings and activity summary](../../ytfusion-operations/assets/native-space-reference/yt-upload/README.md#private-telegram-status)
from the same VM. A failed read leaves the workspace usable. Omit Telegram on Shared.
Keep bot controls, credentials and update handling outside the Space.

Browsing cached inventory must not initiate a scan. Stale source data can be
saved as a draft with a pending source check; neither Add nor a saved time makes
it executable. On explicit review/update, resolve only the selected package's
metadata/file identity and version, shared receipts and applicable device reports
through the existing transport. Retain the successful check's scope, version,
time and partial/failed coverage. Unavailable evidence is unknown, not Ready.

Enforce those checks at server admission/validation and again before an execution
claim, bound to the reviewed revision and fingerprint. A cached receipt gate or
stale tooltip alone is insufficient. A changed source, receipt-pending upload,
another device's active assignment or incomplete relevant coverage holds the job
for reconciliation. Keep the last successful inventory on failure. Do not fetch
all workspaces or media for each click, or describe an instance-local claim lock
as cross-device exclusion.

Distinguish four deliverables: **prepared UI**, **implemented adapter**,
**connected worker round trip**, and **live upload verified**. When an operational
queue is assigned, a draft-only store and export/dry-run/ack are intermediate
results. Connect the Space to the existing native queue/journal using
[the maintained bridge](../../ytfusion-operations/references/native-space.md).
Verify its controls and result reports with an isolated transport; preserve real
authorization/jobs until an actual run is assigned. Do not call a missing adapter
a Muse limitation without evidence from the host's supported APIs.

## Drive Inbox

Read the connected Drive workspace using its existing connector/API. Inspect the
binding/root and include only assigned sources. Read package metadata, declared
thumbnail and receipt history; listing is not a reason to download large videos
or run media generation. Preserve measured duration when present and leave it
unknown otherwise. Source profile/batch labels do not identify the destination
YouTube channel.

Show the source Drive account email and workspace/folder label in a compact
visible header, rather than only "Assigned workspace" or a hover tooltip. Read
the verified identity from the active saved connector binding; it is separate
from the GCP project owner and target YouTube account. Do not hardcode a pilot
email, infer it from folder ownership, or query Google on each render. If several
bindings are assigned, show the active one; an unrecorded account remains
unrecorded. Keep binding/root IDs and verification time in details, and honor
the workspace's Privacy setting when displaying the email.

Retain stable Drive file IDs plus version/fingerprint, workspace/package identity,
manifest/video/thumbnail references, source folder/profile/batch, title, size,
duration choice/measurement and upload history evidence. Keep credential-bearing
download URLs backend-only; render safe host-served thumbnail previews or an
honest placeholder. A short-lived thumbnail URL can expire independently of the
source; do not convert its failure into a missing-video state.
Preserve native **Original / Extended** source settings, including target minutes
and music count, separately from measured runtime. Retain those settings in the
reviewed snapshot. An executor that cannot perform an assigned extension must
hold that leg explicitly, never silently upload the original instead. A final-video
assignment does not authorize new generation/rendering merely to fill this UI.
Retain the available manifest's YouTube settings and value-presence/provenance
in the private cache. Importer-omitted or not-yet-loaded metadata is not proof
that the source has no description/tags. Resolve cached values first; an explicit
selected-package review can request its small metadata JSON through the existing
transport without scanning all packages or downloading video contents. Listing
and sorting the saved Inbox do not trigger that work.

Follow native facets: **All**, **Ready**, **In queue**, **Uploaded**, **Needs action**;
search title/source/profile/batch; source folder/profile/batch filters; sort and
selection count. Filtering changes the visible list, never actual queue order.
Include a collection filter when several collections are represented. Do not
invent source-folder values when the importer did not record them. Put bulk
select/unselect and clearing selection beside the count, scoped to all matching
eligible packages, not just the rendered page.
Already prepared or accepted non-cancelled work is not eligible for selection
again. Keep its Prepared/Queued row visible in the facet. At the action boundary,
a repeated request returns the same unchanged job; a conflicting queue/target
requires an explicit supported move, never an implicit reassignment.
Show **Loading Drive Inbox…** during the first read. On later reads keep the
last list, search, page and filters usable with **Updating…**. Keep the
selection tied to package identity. Revoke upload eligibility if the evidence
changes, even when a package remains selected for an explicit deletion.
Use the [native cached Inbox contract](native-drive-state.md#cached-inbox-on-the-native-dashboard-and-in-a-space)
for queue evidence, refresh times and full metadata before Add.

Open the Inbox on **Newest in Drive**. Sort by the creation time of the
metadata file when the index has it, with the manifest's recorded creation time
as fallback. Show the same date in the **Drive added** column (native
**Added to Drive**), with a labeled row on mobile. The column header switches between
newest and oldest. Put undated packages after dated results. Editing a title,
thumbnail, or upload status does not give a package a new arrival date. In the
Status cell for a queued video, show its assigned worker and YouTube channel
from the queue or the package-scoped device report. Display **Upload start** and
**Scheduled publish** separately when recorded. Use the assignment's timezone
and display it. Identify stale worker reports as last known.
Native Inbox renders 50 rows per page from the cached inventory. Browsing and
sorting that inventory require no additional Drive calls. Keep
search, filters, sort, and status totals scoped to the complete inventory. Store
selection by package identity across pages, show selections outside the page or
filters in the count, and apply bulk select to all matching eligible packages. Uploaded/conflicting/missing/unknown-source items must not silently become
ready. One source's failure does not erase the last successful Inbox snapshot.
Keep retrieval time and partial/failed status separate from successful empty data.
Provide an explicit supported **Update Inbox via Muse** handoff when the agent
owns inventory refresh. Reloading `listinbox` from storage is not a Drive refresh.
Thumbnail reads can have their own connector/cache cost; load bounded previews
and do not equate listing/filtering cached rows with zero thumbnail requests.

Combine valid source/package receipts with the same executor ledger. If history
access is incomplete, status is unknown, not confirmed Ready. Titles and display
names can help review but cannot establish duplicate identity. For matching source
IDs/versions already assigned to a non-cancelled job, return that job rather than
creating a second one. Do not invent a native receipt for arbitrary raw files.
Enforce source eligibility, receipt/ledger checks and duplicate handling in the
server action as well as the client. A disabled checkbox is not an admission
guard. Pending receipts and uncertain prior uploads require reconciliation,
not normal admission as a fresh upload.
Follow [upload workflow](../../ytfusion-operations/references/upload-workflow.md)
for supported package normalization and recognized history.

### Inventory refresh

When supported, a click dispatches the existing private collector and returns a
request/task identity. Coalesce concurrent refreshes for the same binding/scope.
Poll only that task's stored status while pending, then reread Inbox, facets,
History and status after its result commits. Stop polling at a terminal state;
do not poll Google or require reopening the viewer to see a completed update.
Dispatch accepted, task done and successful source collection are distinct facts.
An acknowledged request is not evidence that a collector is running. Verify the
currently deployed action-to-collector path through commit and viewer readback;
do not substitute an isolated helper's test for that path.
Failure retains the last success and shows the failed check separately.

Carry collector output through a deterministic supported bridge, not an agent's
retyped array of rows or IDs. Persist the source binding/scope, scan identity,
schema, source-check times and coverage/errors with the payload; validate its
identity and version before committing. A payload hash detects altered transport,
not whether Drive actually contains the source. A fresh import clock cannot
stand in for source verification. Replaying a scan must be idempotent.

Reconcile metadata, receipts and relevant device reports into the shared
Inbox/History projection. Account for missing files and packages whose uploaded
media was cleaned up. An incomplete listing or omitted row is not proof of
deletion, successful upload or eligibility. Retain last-known data with its real
coverage; a successful empty scan is different from an unavailable source.
Package inventory includes valid manifests with cleaned-up video files; a
video-present-only payload is a transfer-source subset, not the complete Inbox.
History and Inbox use different units and need not have identical counts.
Resolve conflicting canonical identities before merging records. If an earlier
import created a phantom row, use a reversible audited retirement linked to the
verified canonical record; preserve jobs, original receipt evidence and history.

Verify the same already-open viewer sees a committed result, duplicate clicks
share one task, errors preserve the success time, and ordinary browsing causes
no collection. Separate these checks from real transfer authorization.

## Upload Queue

One queue belongs to a destination channel ID and publication mode. Reuse that
queue by default; separately named queues are an explicit option. Keep distinct
source labels. Initially keep jobs **Draft / Held · Not started** until execution
is assigned and implemented. Keep a private pilot's assigned visibility; routine
jobs inherit their explicitly chosen queue policy. Never turn a pilot into the
production default or infer Public from an empty field or native screenshot.
Preserve explicit choices and existing schedule/authorization data.

### Batch timing follows the publication policy

Read the current native queue/timing source and
[queue contract](../../ytfusion-operations/references/yt-upload.md#queue-and-schedule-contract).
For **Publish on upload**, a pattern controls earliest transfer starts, followed
by public visibility after upload/processing. **Schedule on YouTube** controls
future publication dates; transfer can start when capacity is available, without
a second user-defined execution schedule. Private/unlisted retain their explicit
visibility and use upload-start timing. These are publication policies within an
upload task, not different agent assignment types.

Offer **When ready** on undated transfer queues. Use **Continue schedule**
when inheriting a pattern and **Set date & time** for an explicit lower bound.
Show the time grid for custom times. Scheduled always uses a future YouTube
publish time. Preview effective WIB times including previous jobs and retain
earlier slots on append. Keep Video duration compact with expandable details.
Use **Add to drafts** in Inbox. **Add to queue** on an idle queue waits for
Start. **Add & start** also requests execution after checks and metadata sync.
Appending preserves an active or paused queue. Expose only supported actions.
Native supports fixed or inclusive random whole-day gaps
1–365; public/scheduled clocks support fixed/random ranges, private/unlisted a
fixed clock. Sample dates once and save that preview, pattern and per-job gaps
atomically. Append after the saved tail, retain explicit overrides and reject
stale previews. Reload, retry and reopening never redraw accepted dates. This is
a held plan until execution is actually assigned and implemented; rendering a
calendar is not evidence that a scheduler is running.

Persist enough data for the same worker to validate the reviewed job:

| Data | Required meaning |
| --- | --- |
| Identity/version | Stable queue/job IDs, source file/version and package/export identity, destination channel ID, schema revision and action/request ID |
| Reviewed settings | Title/description/tags, category, audience/AI choices, privacy/publication mode, declared thumbnail, explicit/default/none playlist |
| Timing | Timezone, earliest transfer vs YouTube publish time, fixed/random pattern and already sampled dates; null means unset, not immediately due |
| State | Draft/held/eligible/running/accepted/finishing/complete/error/review/cancelled, revision, last worker acknowledgement and error |
| Result | Accepted video ID, finishing evidence, receipt/history sync and selected cleanup outcomes; never credential/session secrets |

Treat this as a semantic contract, not a requirement to adopt invented field
names over an existing working ledger. Keep edits transactional/versioned and
reject stale revisions rather than clobbering a newly claimed or changed job.
Retried UI requests must be idempotent. A UI acknowledgement says **Saved** only
after durable storage succeeds; a worker acknowledgement records the exact same
job/version. Browser localStorage alone cannot own operational jobs.

Review includes title, description, tags, category, audience, AI disclosure,
thumbnail reference and playlist choice, plus inherited target/mode and timing.
Resolve recorded package/assignment values and the installed workflow defaults,
showing their origin and genuinely missing choices honestly. An explicitly saved
empty description or empty tags is a choice, not missing data.
Save the complete reviewed snapshot with an expected revision; do not reconstruct
different settings from package defaults after handoff. Legacy minimal drafts
remain unreviewed, with their identity/state/history unchanged until saved.
Changing reviewed settings invalidates the old validation without erasing it.

Keep explicit thumbnail removal and replacement choices when refreshing a
Drive draft. Use the current package revision for thumbnail previews. If an
edit conflicts with a newer package, refresh the Inbox and select the video
again. Preserve the exact publication time on thumbnail-only saves. The
standard Muse connector reads Drive thumbnails but has no Finder or multipart
upload operation. For a local file replacement, use the native YT Upload app
and verify the updated package before reviewing it in the Space.

Validate modes/dates and channel readiness at the server boundary. A scheduled
review requires a valid future publication timestamp with an explicit timezone;
do not offer a schedulable job that always saves `publish_at=null`. If timing is
not implemented, hide or disable that choice with a concise reason. Saving a
reviewed date does not start a scheduler. Persist incomplete preparation as
incomplete, never Passed/ready for execution. Full transfer defaults remain in
the [upload workflow](../../ytfusion-operations/references/upload-workflow.md).

For full controls, follow
[native queue semantics](../../ytfusion-operations/references/yt-upload.md#queue-and-schedule-contract)
and [native bridge recovery](../../ytfusion-operations/references/native-space.md).
Separate transfer start from scheduled YouTube publication. Random dates are
drawn once and persist across refresh/retry. Pause stops future claims while the
active video finishes; removing a draft/cancelling a waiting job does not delete
Drive/YouTube files. Unknown upload outcomes require reconciliation before Retry.
Do not expose unsupported destructive/running-job actions as working controls.

## Progress and History

Show genuine worker stages and heartbeat/update time. Render byte percentage,
speed or ETA only when measured. A missed heartbeat means stale status, not an
assumed failure or permission to create another upload. Opening/closing a Space
must not start/stop workers. Scheduler persistence and surviving an in-flight
VM restart are separate capabilities requiring evidence.

History includes accepted upload facts even when thumbnail, playlist, receipt or
cleanup is pending. Label proven pending/failed work **Needs action / Finishing
pending**. Missing historical finishing/cleanup evidence is **Not recorded**,
not an invented pending task or successful completion. A video ID alone is not
completion. Sync native-compatible Drive history before declaring
the package Uploaded across devices; show pending sync explicitly. Never rewrite
metadata to claim success. Hide completed cards only after the required workflow
is resolved, while retaining identity/receipt/recovery evidence. Staging cleanup
follows assigned ownership/policy; clearing a card does not delete any media.

Use the same evidence-based status projection in Inbox facets and History.
Recognized receipt/accepted evidence can establish Uploaded while completion
details remain Not recorded; genuine receipt/finishing failures remain visible.
Complete requires the assigned finishing, receipt and cleanup outcomes, with
optional cleanup Not requested distinct from pending. Derive coverage captions
and counts from the same current data, not a hardcoded pilot summary. Provide
local History search/channel/status filters and a YouTube link from a known
video ID, keeping long receipt diagnostics in expandable details.

## Verification and handoff

- Use real assigned metadata for the delivered Inbox; synthetic references remain
  fixtures and never seed live queues or History.
- Verify a selection and its held job survive reload, repeated Add returns the
  same identity, worker dry-run reads the same revision without claiming it, and
  a changed/unknown source is blocked or explicitly held for review.
- Verify empty/search/filter states, thumbnail/detail, selection scope and clear
  removal of only a disposable held draft. No transfer is needed for these checks.
- Use disposable fixtures for full review/save/export round trips, stale
  validation, invalid schedules, revision conflicts, dynamic target readiness
  and receipt/duplicate admission. Confirm missing historical evidence does not
  become pending work, and test cached filtering/bulk selection across pages.
  Keep fixtures out of the delivered inventory and preserve real jobs/flags.
- Verify a normal production queue plan: multiple source packages inherit the
  target/policy, fixed/random day and applicable clock patterns preview once,
  save/reload preserves the exact dates, and append follows the saved tail.
  Keep optional per-video overrides without requiring repeated metadata entry.
- Inspect desktop/narrow viewers; keep a compact native-like list and useful
  controls. UI copy stays short; secondary explanation belongs in tooltips/detail.
- Verify Prepared versus executor-accepted Queued with different fixtures, and
  stale/foreign-device/receipt evidence at the action boundary. Fixture transport
  checks cover exclusive claim, pause/cancel and acceptance-before-finishing;
  they do not authorize production transfer. Reuse already-passing planner tests.
- Record source/skill revisions, Space identity, authoritative store and actual
  bridge. Report what is implemented, what is held and what was not live-tested.
  Update the same Space on future changes and preserve jobs/grants/preferences.
  Use the shared [completion record](../../ytfusion-operations/references/muse-contract.md#completion-record)
  for the changed portion; do not report a pending refresh as a verified result.
