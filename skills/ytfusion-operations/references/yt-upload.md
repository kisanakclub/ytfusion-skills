# YT Upload: final videos and Drive packages

This reference operates native YtFusion queues, including the required Muse
native engine + Space UI. Legacy independent-executor documents are maintenance
context only, not setup alternatives. Preserve the
[upload workflow contract](upload-workflow.md).
Read it before the first upload: AI/audience/category defaults, thumbnail and
playlist finishing, recognized Drive history and selected cleanup are part of
the workflow, not just title/description/tags plus an MP4 transfer.

Open `/fitur_tambahan/yt_upload`. Read the installed
`docs/yt-upload-channel-queue-plan.md` for current queues/timing/controls,
`docs/HDS_UPLOAD_FORMAT_MIGRATION.md` for the current Drive package contract and
`docs/YT_UPLOAD_QUEUE_RECOVERY_AUDIT.md` for scheduling and recovery behavior.
Those documents describe a dated implementation; confirm relevant behavior in
`src/app.py`, `src/templates/yt_upload.html`, and the referenced queue/Drive helpers
when the installed version differs. Do not treat historical audit steps as new
work to repeat.

## Check sync and resolve project history

Select **Last sync** or the current status beside **Sync now** in the
native YT Upload header. The overview reads saved results.

- Under **Sync complete** or the current sync state, expand the source
  details. Check the timestamps for **Drive files**, **Upload history**
  and **Device reports**, plus any failures, before reporting an update.
  The first successful check saves a baseline.
- In **Projects & uploads**, open **Delivery status** for all projects.
  Expand the job count to see which device reported each job. Stale reports
  appear under **Unverified activity**. **Previously uploaded** and **In Drive**
  open matching project lists. A project can appear in both lists.
- In **Storage**, check free space on this device. Open **Cleanup history**
  for past results. **Local footage** appears when there are files to review.

Open the device name menu for **Manage devices** and **Parallel transfers**.
The folder icon opens **Folder HDS** and the question mark opens
**How it works**. The folder name and help label appear when space allows.

Expand **What changed** for counts and examples of recorded uploads,
reopened or archived projects, linked histories and changes to the Drive
package list. **Recent changes** can show earlier results. Use their
timestamps. A cached result cannot confirm
that nothing has changed, and a package missing from a list does not prove
deletion.

**Sync now** also checks whether older projects on this device can
safely receive a portable ID. Copy hidden files when moving HDS folders.
An active project or conflicting evidence can postpone migration.

**Unlinked history** retains unmatched receipts. The app checks them again
when a matching folder, package or active job appears. Keep the receipts.
In **Review list**, expand a row to inspect both IDs. **Select eligible**
applies only to unambiguous suggestions. Confirm **Link histories** or
**Keep separate** only for authorized pairs. Check any remaining rows after a
partial result. A similar title or even the same video cannot establish
project ownership by itself.

### Review footage on the source device

Under **Storage → Local footage**, verify the project name and file count
before choosing **Manage files**. **Cleanup paused** means automatic checks
stopped cleanup.
**Kept by choice** records the saved Keep decision. A failed cleanup can
also appear under **Needs attention → Review files**. Open
**Storage → Cleanup history** to read results without retrying any job.
Its **Manage files** action opens the specific local review.

Use **Open project** to inspect **Video Footage** in a new tab, or the
Batch name to locate the matching row. Return to the original dialog to
review the files. A device report or **Project unavailable** means the
local source could not be confirmed. Never substitute a same-titled folder.

Compare **Previously uploaded**, the channel and the time with the assigned
video. **Marked as uploaded** is a manual entry. A matching local upload
and saved source revision can prompt a suggestion to delete footage or
move it to Trash after editing and rendering are finished. The suggestion
grants no permission. Verify the assignment and any need for another render.

**Keep files** cancels cleanup for the remaining footage. **Retry cleanup**
rechecks an unchanged selection. If storage or the project changed, the
dialog opens the list. Verify the device, project, files and authorization
before **Review & delete** or **Review & move to Trash**. Check the count
and confirm only the authorized action. Deletion is permanent. For a changed
mixed selection, **Review cleanup** shows each file's action. If the list
changes or the 15-minute review expires, inspect the refreshed list
again. Leave unverified files in place. These actions leave final videos,
Drive packages, YouTube videos and upload history alone.

## Read completion and publication separately

**Completed** shows a single job count on local and VPS queues. Expand it
for each video's result. Hover over the label to distinguish upload settings
from a saved YouTube observation. **Public**, **Private** and **Unlisted**
describe visibility. **Uploaded** is the fallback when visibility is missing
or the observation has expired. Review **Processing failed**, **Rejected**
or **Deleted** against the original job before retrying.

**Scheduled** shows a future time in WIB. **Scheduled for** retains an
elapsed time without creating a task. A public setting or elapsed schedule
alone cannot establish that a video is live. For an assigned publication
check, use Studio or **Refresh schedules** in the channel's Overview and
inspect the result. Opening a queue adds no YouTube requests. **Clear
completed** preserves receipts and future entries in the VPS **Global
schedule**. Newer matching observations can move or remove those entries.

## Optional Private YT Upload alerts

On a managed Private Muse, the owner can open the paper plane in the
[YT Upload Space](muse-telegram.md#read-status-in-the-yt-upload-space)
for read-only status and recent activity. For setup, follow
[Telegram for Muse](muse-telegram.md#decide-once-during-native-setup).
New pairing enables Startup with device, OS and available public IP.
For assigned Upload notifications,
[preview the saved switches on that VM](muse-telegram.md#enable-assigned-alerts)
and verify the result. Use the browser procedure below on Mac and VPS.

Routine updates in the same checkout retain the bot connection, topic routes
and notification choices. Skip enrollment during updates. If the owner also
asks for activation, reuse the saved connection and change only the requested
switches. Never derive a token from repository history.

**Open Telegram** in the Private sidebar. The page at `/telegram` opens
**Overview**, with the connection and device name for this installation.
Open **Startup** (`#startup`) for launch notifications and **YT Upload**
(`#yt-upload`) for channel scope, upload events, reminders and message details.
Use **Activity** (`#activity`) to check upload deliveries.
The paper plane in the Private YT Upload header opens `/telegram#yt-upload`.
Its tooltip and accessible name show **Telegram · Upload on** or
**Telegram · Upload off** for the upload switch alone. If the shortcut says
**Check settings**, verify the switch on the Telegram page.
Sign in on the registered HTTPS dashboard of the target Private VPS or
on localhost to manage settings and run authorized tests. A VPS checks
its own enabled YtFusion dashboard domains. Other signed-in sessions can
view settings, Activity and Live preview. Keep the settings page and all
notification controls outside Spaces.

**Check a saved connection.** On the VPS dashboard or localhost,
**Telegram → Overview → Connection settings** opens a dialog. **Back** returns
to the current Telegram tab. Direct access through
`/yt-upload/telegram/setup` remains available. **Bot & destination** shows
a masked chat ID and the token suffix. **Telegram topics** lists the topic
IDs. Use **Change** only for an assigned change. Only direct localhost or a
tunnel to localhost offers **Lihat ID** after password confirmation,
encrypted file transfer and Private source preparation.

**Transfer to another trusted Private device or VPS.** On localhost, under
**Perangkat lain & VPS**, the owner selects **Ekspor koneksi** and transfers
the encrypted JSON privately. Keep the password separate. The transfer
requires no Git access or token disclosure. On the unconnected target, use
**Impor koneksi** with the same Private login password. Import checks the bot
and chat with Telegram without sending a message or overwriting a saved
connection. Verify the destination and topics. Upload alerts and Startup
both stay off until separately enabled on the target.

**Existing topics on another Private device.** After pulling the Private
source, use the same bot and chat. Leave topic fields blank on first setup.
For an existing connection the backend also fills empty routes on read.
The map under `release_admin/telegram/topics.json` matches the numeric bot
and chat via a fingerprint, including after token rotation for the same bot.
Local choices take priority, then matching local defaults, then the Private
map. This lookup needs no Telegram call or manual import. It cannot connect
a bot, turn on notifications, or create a topic. Shared excludes the map.

Check the six labels under **Connection settings** before creating anything.
If any are missing or repeated, report the labels and check local overrides
first. Save 0 for a route that should use the main chat. Older versions
stored 0 and blank identically, so re-enter 0 once for such legacy routes.
Never include bot credentials, passwords, raw chat IDs or secrets files in a
topic-map commit. Only the recipient fingerprint and validated topic IDs
belong there. Leave the existing notification settings intact.

**Separate Private source workflow.** An owner may prepare an encrypted
connection once in any configured Private
source checkout. In **Connection settings** on localhost, enter the current password and select
**Siapkan untuk VPS**. This creates the encrypted file
`release_admin/telegram/connection.json` locally. It does not publish
or deploy anything. Anyone with that file and password can control the bot.
Prepare it again after changing the password, bot, chat or topics. Earlier
copies still exist. Never share the password or add local secrets to Git.

A new independent Private backend with that file can offer **Hubungkan
Telegram dan aktifkan Startup** on direct localhost or SSH tunnel login.
Leave it unchecked during ordinary setup. The owner can choose it to unlock
the bot, chat and topics with the same login password. The backend checks
the bot and chat directly. No other device needs to be online. Startup then
begins on the next launch and upload alerts stay off. No connection is
installed by a pull alone. Existing settings, even after disconnection, and
existing notification queues are left alone.

For manual setup, both master switches start off. Check the recipient
and shared fields before enabling either. The optional login offer enables
Startup with the device, OS and available public IP. Existing devices retain
their settings. Clients and Spaces use the same backend connection.

For an assigned new connection, the owner opens **Telegram → Overview → Connection settings**
on the registered HTTPS dashboard of the target VPS or on localhost.
Use **How it works** for guidance. Enter the token from **@BotFather** only
in the connection form. Open the bot and press **Start**, or add it to the intended group.
Enter the numeric chat ID manually. For a dedicated bot, **Find ID** can
look up the displayed command sent by the owner to one destination in the
last ten minutes. Verify the match. Use manual entry if a webhook, ad
confirmation receiver or another application reads updates. Confirm with
the current app password and **Save connection**.

When the owner saves a changed bot token or chat, the backend checks both
with Telegram before replacing the connection. This check sends no message.
If verification fails, the previous connection and reminders stay in place.
A token or chat change switches off automatic alerts, ad confirmation
and public IP sharing, and clears the Telegram device alias. Changing an
upload route switches off upload notifications, ad confirmation and upload IP
sharing. Changing only the Startup route turns off Startup and its extra
details while preserving upload reminders. Recheck permissions before enabling
anything again.

Save known IDs first. Topic creation requires separate authorization. Use
**Create missing topics** only for genuinely new topics.
It can enable bot-wide topic mode and a sidebar in
private chats. Forum groups require bot permission to manage topics.
The existing **Published** and **Monetization** threads retain their IDs for
**Uploaded** and **Reminders**. Their actual names can differ from the panel
labels. Only when assigned, confirm both distinct IDs and use **Update topic
names** with the current login password to rename the threads in Telegram.
This affects every client using the same chat. Verify any uncertain creation
or rename in Telegram before retrying. Ordinary updates leave topics alone.

### Configure alerts on the uploading installation

Use **Telegram → YT Upload → Upload notifications** to choose the channel scope
and events. Both reminder modes default to 60 minutes for monetized channels.
Each mode has its own switch and lead time. **Monetized channels only** under
**Reminders** filters both modes within the wider **Channel scope**.
Delivery rechecks [manager and monetization choices](accounts.md) against
the saved upload connection. A monetized-only filter excludes unknown status.

| Topic | When it applies |
| --- | --- |
| Uploaded | YouTube accepted a Public, Private or Unlisted video. |
| Scheduled | YouTube accepted the video with a publishing schedule. |
| Reminders | **Publish Mode** precedes the planned first upload of a queued public video. **Schedule Mode** precedes scheduled publication of an already accepted video. |
| Upload Failed | Terminal download or upload failures and uncertain results requiring review. Follow [same-session recovery](#interrupted-uploads-on-muse-vps-and-local-devices) for uncertain results. |
| System | Problems with thumbnails, playlists, recording or cleanup after acceptance, plus grouped storage or sustained Drive connection issues. Repair the affected step on the same video. |
| 🚀 Startup | A backend launch on this Private installation. Its switch is independent of Upload. |

Keep the backend running. An immediate upload with no future start has no
Publish Mode reminder. The engine can rebuild missing future reminders from
local queue and receipt evidence without repeating old acceptance alerts.
A confirmed Publishing change can move or cancel a reminder while preserving
the original acceptance. The sender makes no extra YouTube calls to check
publication and sends no follow-up when the schedule passes.
Saving **Upload notifications** off cancels pending
messages and reminders. Do not cycle it to test delivery.

- **YT Upload → Message details → Manager Gmail & Copy Gmail** uses the
  assigned manager first, then the connected Gmail for the same channel grant.
  When enabled with no usable Gmail, Uploaded and Scheduled show a short
  Channel Manager hint and omit the copy button. Check **Account** on the sender.
  **Upload duration** measures
  transfer time until acceptance when known. **Direct** or **via Drive**
  identifies the route on the uploading device. **YouTube & Studio links**
  starts off and can expose Private and Unlisted video links.
- **Ad guidance** can prompt a monetized channel to check ads. In private chat,
  **Ad review button** lets the owner record a manual check via **Iklan sudah
  dicek**. This never changes ads. Use one receiver per bot with no webhook
  or other update consumer.
- **Startup → Startup notification** applies from the next backend launch.
  **Overview → Device name** overrides the name for Telegram only.
  In YT Upload, select the device name and **Manage devices → Edit this
  device** to set the shared display name.
  Clear it to return to automatic naming without changing the device ID.
  A VPS uses its safe hostname or, for numeric provider names, a unique
  dashboard subdomain when available. With **Show device name** and Startup
  enabled for this chat, uploads can use the same automatic hostname.
  With Startup off, an unnamed VPS uses a short code. Device labels containing
  private identifiers or addresses may be omitted from Telegram.
  New connections default to **Device, OS & public IP** in **Startup details**.
  The second line shows the Private edition and the actual launch time in WIB.
  Choose **Device only** to omit OS and IP.
- **YT Upload → Message details → Public IP** defaults to on independently
  for new connections. Upload notices omit the OS.
  It covers accepted uploads, scheduled videos, both reminder modes, upload
  failures and system alerts. The address comes from the sending device at
  delivery time. For older receipts without a device label, a successful lookup
  can show the current sender and IP without inferring the original upload route.
  Review the recipient and HTTPS request to `api.ipify.org` before either
  IP option. This address can be shared by several machines. A successful
  lookup is cached in memory for five minutes. A failed lookup omits the
  address and may be retried after 30 seconds. Disabling **Overview → Show device name** clears both IP options.
- **Live preview** shows the permitted device label with fictional message
  details and unsaved choices, even without a bot. Previewing sends nothing.
  **Send example** needs separate authorization. It sends a
  fictional message to the saved route even with alerts off. It does not
  save changes, acknowledge ad review or schedule a reminder. Use **Save
  changes** for agreed preferences across tabs. If another tab changed
  the settings or the engine restarted, reload and review the destination
  before saving or sending.
- **Activity → Refresh** reads this installation's saved **Upcoming reminders**
  and **Recent deliveries** for upload alerts in WIB. **Ready** means a reminder is pending.
  **Sent** confirms Telegram accepted a message. New deliveries show
  **included**, **off** or **unavailable** for applicable Gmail and IP fields.
  **Gmail unavailable** opens the matching Account on the sender when that
  channel still exists. Verify the channel and current login before editing.
  Earlier activity has no field history. Both lists keep the recorded
  delivery time after a lead time change. For **Unconfirmed**, check
  the destination before any further action. Check actual publication only
  when assigned. Verify finishing, receipt and cleanup separately.

## Scheduled queue preparation

While a scheduled video uploads, the native worker can download the next due
package in that queue. Its row stays queued. A Drive percentage or a local-ready
label describes the local copy only. Leave that row in the queue and let native
dispatch recheck its source, publish time and upload receipt at its turn.
If early preparation is skipped or interrupted, the normal worker can resume
verified bytes. Use the existing review flow for an uncertain YouTube result.
Direct publish, private and unlisted queues prepare at their normal turn.

## Establish the input and destination

Read the instance assignment and inspect the existing channel queues, connection,
Drive Inbox, and upload history. Match the intended YouTube channel by channel ID
and the source by Drive identity. Drive Inbox routing and an account's channel
display name are not proof of destination authorization.

For a current manual Drive package, the app documents this form:

```text
YTFusion Upload/
  Channel/
    Batch/
      Batch name/
        Videos/Final video.mp4
        Metadata/Final video.json
        Metadata/Final video.jpg
```

```json
{
  "videoFile": "Final video.mp4",
  "title": "The full YouTube title",
  "description": "The approved description.",
  "tags": ["example"],
  "thumbnailFile": "Final video.jpg"
}
```

The thumbnail is optional; omit `thumbnailFile` if absent. `videoFile` must match
the video filename. Native HDS output can carry richer package identities. A
bare final MP4 in an arbitrary Drive folder is not automatically a YT Upload
package. Use the installed supported import/preparation path and the user's
metadata; do not invent project ownership or force HDS generation/Master setup
to upload a completed video.

Preserve an explicit Original/Extend choice and actual source-duration metadata;
read [media preparation](upload-workflow.md#original-extend-and-measured-duration)
before transferring a package that requires extension. The target duration and
an upload-time estimate are not the measured duration of the original file.

For manual packages, current identity derives from workspace root and JSON path.
After uploading, renaming/moving that JSON can create a different package identity.
Use stable paths, distinct batches for duplicate names, and native review for
identity conflicts. Do not infer sameness from title alone.

The app manages the Drive workspace binding. When a device needs migration/join,
use **Google Drive → Migrasi / Hubungkan perangkat** and inspect its preview.
Do not move the workspace manually, delete its registration, or assume another
host's successful migration registered this one. Coordinate writers before an
authorized migration. `_Workspace.json` and `_Upload Results` are operational data.

## Queue and schedule contract

For **Local → YouTube**, a channel shortcut from Statistics helps locate
drafts. Select its draft count to jump to the first match. Check each
video's target after adding it. The shortcut moves the channel to the top
of the choices after the blank option and leaves draft assignments intact.

Find the target channel first in **Upload Queues**. Check the queue name,
mode, counts and timing before acting. Expand the row to confirm source
folders, durations and individual videos. A paused queue's **Saved start**
is its recorded time. **Next upload** appears while waiting for a schedule.
Native Statistics links can reveal all queues for one channel on this
server or the selected queue within that channel and mode. Opening a link
does not create, start or resume a queue.

Select the destination photo or initials for **Channel details**. Use the
saved internal name and account to distinguish similar channel names.
On the native site, **View analytics** and **Channel Manager** open the
matching channel. The Upload Space keeps these details read-only and omits
both links. Do not infer permission to change an account from its email.

Native queues belong to one channel and one publication mode. Reuse that queue
by default; create a separate named queue when assigned. New queue creation or
browser drafts do not start a transfer. Admission commits reviewed dates and jobs
together. Server queues persist; unsent drafts remain browser-local. Muse uses
that native queue, never another ledger or invented native queue rows.

| Mode | Meaning |
| --- | --- |
| Publish on upload | Public after upload/processing; the pattern governs earliest upload start, not an exact publication deadline |
| Private / Unlisted | Earliest upload start and the explicit visibility; no inferred YouTube publishAt |
| Schedule on YouTube | A future publishAt; transfer starts when capacity is available, without a second user-defined upload schedule |

Days and clocks are separate choices. Current native server controls support
fixed day gaps or inclusive random whole-day ranges from 1 to 365; equal bounds
give a fixed gap. Random clock ranges apply to public/scheduled queues;
private/unlisted retain their fixed clock. Local YouTube/Drive scheduling uses
publication metadata and also supports random day ranges; legacy fractional
fixed intervals on that local panel remain valid. Inspect the chosen mode and
installed validation rather than imposing an OS-based scheduling restriction.

Draw each gap/clock once for a reviewed plan. Save the exact timestamps and
per-job interval_days as well as the chosen day_interval pattern for future
additions. Polling, retries, restart or reopen must not redraw accepted dates.
Append after the existing tail, preserve explicit per-video choices, and reject
stale previews instead of overwriting an updated queue.

Read **Parallel transfers** and **Global schedule** for the current device.
Total, YouTube and per-channel limits constrain concurrent work. The estimate
uses up to 20 recent completed transfers with reliable timing for this owner,
or a configured estimate when no samples are available.
Pause/Resume belongs to the chosen queue and Pause lets the current video finish.
Capacity reservations are advisory, not guaranteed completion times or a lock
across independent hosts. Muse uses this same native controller with
[private bridge recovery](native-space.md).

After a delay, use the current recovery path and preserve the chosen mode.
Automatic native public patterns can move missed calendar-day slots together
while retaining clock times, order and sampled gaps; a delay within the intended
day alone does not skip that day. Private/unlisted interval queues preserve
spacing after a late start. Scheduled publication has its own journal/recovery
checks; do not convert a missed publication into immediate public upload.
Keep manual overrides and uncertain prior attempts under their existing guards.

## Queue through the native workflow

1. Select only assigned packages and resolve any native Review requirement.
   Confirm destination channel, title/description/tags, optional thumbnail and
   playlist, privacy, and schedule from the saved task. Preserve confirmed values.
2. Use the native transfer/import and channel queue controls. Let the app stage
   files and allocate transfer slots. Keep the package/file IDs and returned job
   ID for reconciliation; do not start a parallel downloader/uploader for the same
   item. Multiple hosts must have non-overlapping assigned inputs unless actual
   cross-host coordination has been established.
3. Inspect the current scheduling mode. **Publish on upload** describes the upload
   start pattern; **Schedule on YouTube** uploads before a separate publication
   time. Read the UI's timezone explicitly (the documented queue uses WIB) and
   translate user times if necessary. Do not assume the VM's OS timezone matches.
4. Start/continue only authorized work. Observe native queue Activity, transfer,
   and upload status. Editing queued schedules should use the app's preview/Save
   transaction; do not rewrite active/completed jobs or regenerate a random
   schedule on each poll. If state changed during editing, reload before retrying.

## Native API operation and ambiguous submission

Prefer the mounted native controls. A chat operator uses the same authenticated,
allowlisted operations after reading the current handler/payload contract; do
not construct a second uploader. The source of the worked sequence is
`hds_channel_queue_submit` in `src/app.py`, `UploadDispatch.submit` in
`src/hds_upload_dispatch.py` and the current frontend payload builder.

1. Resolve the exact native connected-channel key (case-sensitive) and verify
   its YouTube `UC...` ID; do not use the package's display/target string as a key.
2. Read the exact validated Inbox manifest and bound workspace root. Derive
   `_drive_source` from native results: `root`, `manifestPath`, and `videoPath`
   relative to root (remove the root prefix from manifest `drive.videoDropPath`,
   then append `videoFile`). Retain file
   revision, manifest identity, reviewed metadata/defaults and existing playlist.
3. In the native browser, **Drafts → Schedule N drafts** previews all drafts
   for that queue. **Select drafts** scopes scheduling, playlist edits and
   removal to the checked drafts. Other browser drafts reserve no transfer slots.
   For an undated, unscheduled transfer use **When ready** for the next eligible
   start after checks and the required queue interval, **Continue schedule** to follow an
   existing pattern, or **Set date & time** for a lower bound in WIB.
   Review the effective times, including minimum intervals for Private and
   Unlisted. For **Schedule on YouTube**, review the future publication time
   against existing work and estimated transfer times. Adjust new drafts
   when the gap is too small. Keep the original plan for earlier videos.
   **Add N videos to queue** saves a new queue for a separate Start.
   Use **Add & start** only for an idle queue with authorization to start.
   An active queue continues automatically and a paused queue stays paused.
   Local **Prepare next batch** keeps new drafts separate until an explicit
   Start. Local rescheduling from the overview affects Scheduled drafts only.
   Choose a new future time for an expired Scheduled draft or interrupted upload.
   Use **Retry** and **Stop** within Device Activity for the indicated rows.
   A transfer attached to a draft has its own controls. Use
   **Queued → Edit schedule** for jobs already waiting on the server.
   In **Reorder**, review the thumbnail, title and time at each position before **Save order**. For a scheduled server queue, choose **Publish slots** to swap release times or **Upload order** to change transfer order.
   Reuse/create the native channel queue with the selected publication mode.
   For scheduled mode, submit `privacy: scheduled`, the assigned future
   `publish_at` in RFC3339 UTC, and the native transfer-start plan. The handler
   stores private + publishAt. Upload now and publish later are separate choices.
   Send one queue per `channel_queue_post` with the reviewed jobs and pause policy.
   For native queue preview pass the queue ID, mode, timing choice and proposed
   jobs. On compatible hosts, `when_ready: true` on each admitted job lets the
   server resolve the start after checks. For an adjusted When ready slot,
   send its previewed start as `reviewed_not_before` in ISO 8601 format.
   This preserves the gap even if the previous transfer finishes during checks.
   Omit both fields for Scheduled.
   Only **Add & start** requests `start_if_idle: true` on the batch jobs.
   Generate one random 32-character lowercase hexadecimal `submission_id` per
   confirmed batch. Keep the ID and exact payload together across retries.
4. Match the submission ID and queue ID in `channel_queue_get` → `queues[].booking`.
   While checking, show metadata checked and packages verified out of count.
   Keep the drafts. On saved, verify job IDs, publish times and pause state.
   On failed, show the native error and retain drafts for correction.
5. After a lost response, read native state before retrying the original request.
   For a legacy backend returning job IDs directly, verify those jobs against
   the original selections. Leave ambiguous outcomes pending. A separate named
   queue supports a stable `creation_id` on creation. Resume only within the
   upload assignment. Keep local and Drive cleanup choices explicit.

## Continue without duplicate uploads

Use the app's journal, receipts, YouTube video ID and Review Uploads before
retrying an interrupted/ambiguous result. A missing response is not proof the
upload failed. Once a video exists, repair thumbnail, playlist or metadata through
supported actions rather than inserting the same video again.

### Interrupted uploads on Muse, VPS and local devices

1. Keep the original queue, job, attempt, channel and schedule. Record the
   last observation and next check in the task. If the Space times out, check
   native health and reload the same job. Restore an assigned offline engine
   only under the maintenance procedure. Never restart a live transfer to
   speed it up. Never run a parallel uploader.
2. While the worker is active or backing off, wait. Download resumption,
   local percentage, missing video ID, elapsed time, HTTP 411 and missing
   responses prove nothing about YouTube acceptance. A slow job is not absent.
3. For an authorized interrupted Drive dispatch, open Review Uploads. When
   native offers **Resume same session**, send one request and follow that
   attempt to its outcome. A queued acknowledgement leaves the task open.
   After a lost acknowledgement, read the same job before deciding any action. The queue must be active and a slot available. Native queries
   YouTube for the offset or final result. Do not expose session URLs.
   No checkpoint is guaranteed for older jobs, local direct uploads, moved
   files, changed installations or expired sessions. Do not assume a percent.
4. For repeated errors, unavailable resume, expired sessions or ambiguous
   results, stop retries. Inspect the correct channel in Studio including
   private, scheduled and processing videos. Compare title, upload time,
   duration, schedule and IDs against the receipt. A title alone is not proof.
   Record a unique verified result through **Record Uploaded Video**. For
   multiple candidates or incomplete visibility, retain the lock and escalate.
5. Never submit confirmedAbsent or type the absence challenge as an agent.
   A human must independently verify absence in Studio and make that decision.
   An instruction to finish all uploads does not authorize bypassing review,
   creating replacement uploads or deleting duplicates. Continue independent
   work only where the native queue permits. For 411 report the request phase,
   attempt ID and time. Never change proxy, TLS or framing to force a retry.
6. Report completed receipts and unique video IDs separately from pending
   processing, scheduled publication and unresolved attempts. Confirm Drive
   coordination before cleanup. Keep staged files and evidence for review.

### Finish an assigned upload queue

For “operate until all are uploaded”, track the originally assigned job IDs and
channel in the same task. On wake or after a follow-up chat, read those jobs and
their receipts again. Apply later user changes to the assignment explicitly.

- While a transfer is running, backing off or waiting for its slot, keep the
  task in progress. Follow a native completion event where available. Otherwise
  use one task-scoped follow-up at the reported retry time or expected finish;
  reuse any pending check. If this host cannot wake itself, record that limit
  and the next check in the visible task. Avoid recurring agent sweeps.
- When a retry budget ends, stop sending transfer requests for that attempt.
  Continue the review steps above and any independent assigned jobs native
  permits. Respect Pause, Stop, queue order and publication times. Never
  create another queue to move past a blocked item.
- If only the owner can resolve a conflict, leave the task awaiting their
  decision. Show completed/assigned counts, the affected video and one
  specific decision. Example: “7/8 uploaded. Two private videos match the
  final job. Which video ID should I record?” After their reply, reconcile
  the same task ID and finish the remaining work.
- Close the assignment when every assigned item has a verified YouTube ID,
  a matching native receipt and the requested finishing results. For scheduled
  work verify the target channel and publication timestamp with its time zone.
  For a pending receipt, recover recording against the accepted ID. Report
  processing or future publication separately. Reuse recorded evidence;
  routine checks do not require a fresh full-channel scan.

Pause normally holds following jobs; Stop requests cancellation of active work.
Wait for native stopping/recovery status rather than killing a process. A saved
`videoId` remains a real upload even if Stop skips remaining metadata steps.

**Cancel** removes a waiting job without recreating a browser draft.
**Cancel N** affects waiting jobs in that queue, leaving active work to finish;
use **Pause after current** to prevent later work from starting.
**Withdraw & edit** is the route for returning a non-running item to editing.
Check the current journal result first when an earlier upload is uncertain.
Cancellation does not delete Drive media or an existing YouTube upload.

**Clear Completed** dismisses only selected clean results from the visible list.
Use the current completion helper, not state=done alone: warnings, uncertain
remote state, pending/failed metadata sync or cleanup need follow-up. Preserve
the durable job/video/receipt and duplicate-prevention evidence. Clearing cards
is separate from physical file cleanup. Deleting an empty queue only removes its
definition; a queue with live jobs or completed history is not empty, including
when those completed cards are hidden.

Clean up only through the configured native lifecycle and the user's assignment,
after the app establishes the outcome. Preserve receipts and unresolved attempts.
Do not delete original Drive media or local recovery files because a task merely
disappeared from the active list.

Report the final native job/video ID and any pending metadata action. An uploaded
video also needs its durable receipt and assigned Drive history sync; a private
agent ledger alone does not create the native “previously uploaded” marker.
Report pending recording/cleanup separately and repair those steps without
another video insertion. An uploaded
video scheduled for tomorrow is upload-complete, not published today. Distinguish
YouTube processing/publication from transfer completion and an accepted schedule.
