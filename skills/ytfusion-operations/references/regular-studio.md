# Regular Studio operations

Use `/studio_dashboard` and the channel's installed Studio settings. Read the
relevant parts of `src/worker_studio.py`, its native controls in `src/app.py`, and
the matching template if the selected mode is unclear. Do not infer behavior
from the dashboard name or copy an HDS upload API payload into Studio.

## Match the task to the channel pipeline

On the Regular Dashboard, **Overview** lists configured batches (including
**Package Only** and schedules switched off), active work and issues.
**Not configured** shows
incomplete batches and channels without batches. A channel with a mix can appear
in both counts. Search includes all channels and respects the other filters.
Each channel header and its batch rows share one border. Match the channel ID
and Regular batch number together. Choose **Configure** or
**Add Batch → Set up #** to use an existing empty batch. **+ Add Batch** creates a
new batch with channel defaults and no schedule. Use Channel Manager for
channel-level removal. Filters never remove data.

**How it works** opens the same centered modal on the dashboard and in the
batch editor. The dashboard starts on **Overview**, which shows the paths
to YouTube and the channel output folder. In the editor, the active tab sets
the initial topic. **General** opens **Workflows**, **Media** opens **Assets**
and **Schedule** opens the schedule comparison. Mode icons and highlighted
steps show where the paths differ. The guide leaves the draft unchanged.
Check real activity on the dashboard.
Where available, **YtFusion Map** opens the Regular flow in a separate tab.
Follow **Compatibility check** or **Audio and visuals** for that decision.

In **Overview**, expand **Scheduler** to compare the batch switch with the
global scheduler. Expand **Schedule grid** to see why two 75-minute sessions
starting at 07.00 and 08.00 WIB overlap for 15 minutes. Moving the second
start to 08.15 removes that conflict. The grid day filter changes the view.
Use **General → Render days** to change the days a batch can run.

**Workflows** shows two calendars side by side (stacked on small screens)
and a separate **Package Only** path that starts when you press **Run**.
**Schedule** shows the same four videos in **Schedule grid → Bulk edit**.
Drag any selected block, use the arrow keys or set **Move first to**.
All four sessions move together. Each reserves 15 minutes for render and
60 minutes for upload in this example. Try **Shift publish** with **Private**.
When on, all four **Routine Upload** publish times move by the same amount.
When off, they stay fixed. The **Upload Ahead** calendar stays at 12.00 on
5–8 January either way. Expand **+** next to **Shift publish** to compare
both outcomes. Changing topics keeps the simulation until the modal closes.
The actual schedule stays unchanged.
In the editor, **Config** marks the mode matching the draft when it appears
in the comparison.

In the **Private** example, both modes render four videos on Monday
4 January 2027 at 07.00, 09.00, 11.00 and 13.00 WIB. **Routine Upload**
schedules all four for that Monday at 10.00, 12.00, 14.00 and 16.00.
**Upload Ahead** schedules one video per day at 12.00 from Tuesday
5 January through Friday 8 January. Hover over a video or focus it with Tab
to match its render and publish times. **Unlisted** shows no publish dates.

In **Overview**, select **+** on **Media & metadata** to compare sources
side by side for the same batch. **Private** uses channel folders,
**Shared library** uses one collection, and **Mix & match** lets each asset
type use a different source.
Check the **Input** or **Processed** folder separately. Hover over a step or
focus it with Tab for an Indonesian explanation. Click or tap a step without
**+** to pin its tooltip. Only one branch opens at a time. Close it with
**×**, Escape or another click on the same step.

In **Duplicate**, compare copying the same batch with or without its schedule.
Use **Duplicate batch** in the batch menu to reuse saved media, processing
and metadata settings. **Include schedule** defaults off and appears only
for upload batches with a schedule.
**Duplicate & edit** creates a new batch number in the same channel with
separate history. Both batches can use the same files. Review Move and Delete
rules before running either batch.

A copied upload batch starts **Off** even with a schedule. Review the
**Schedule grid**, adjust slots as needed and **Save changes**. Turn the batch
**On** and check that the central scheduler is running for automatic execution.
For **Package Only**, use **Run** on the dashboard when ready.

Times and render days use WIB (Asia/Jakarta). The batch toggle and central
scheduler are independent. An amber **On** switch with **Paused** saves the
batch for the next scheduler start. A green **On** enables automatic execution
while the scheduler is running. A gray **Off** excludes future slots. A blue
switch means the saved choice is on while status is being checked. Confirm an
actual slot with **Queued**. A configured time alone is only a forecast.

Turning a batch off or stopping the central scheduler leaves work in progress
alone. During **Stopping**, wait for the active worker to finish before starting
again. A scheduled worker handles one render slot. Check **Needs attention**
details and the upload result before retrying. If a refresh fails, the last
displayed state can be stale.

Open **Server monitor** to check CPU, RAM and disk space. The **Storage** gauge
shows the percentage used. The figure marked **free** is the remaining space.
The monitor refreshes every five seconds while the panel and page are visible.
Closing the panel stops resource checks and leaves scheduler monitoring active.

Read the saved assignment and current worker/queue status. Match the channel ID,
its Studio operation type, media folders, mode, title/description/tag rules,
thumbnail/playlist, privacy and publication schedule. A channel configured for
Live is not automatically the same Regular worker configuration.

For Drive-sourced final videos, use the installed Google Drive downloader or
asset-import workflow to place finished downloads in the intended native media
library. Inspect download completion and selected file identity before starting
Studio. Do not move partial downloads into input folders or assume the HDS Drive
Inbox and Regular media library share one import contract.

Current Studio supports modes including `video_only`, `audio_visual`, and
`narasi_backsound_visual`. **Video Only does not promise upload without processing**:
the current worker selects media and can prepare/render it with FFmpeg. Read the
actual selected pipeline, duration, ordering, rotation, and used-file rules.

If the user's request is to upload an unchanged finished MP4, first establish
whether that installed Studio configuration supports the intended result. When
it requires assembly or processing outside the assignment, explain the specific
choice and use an authorized supported final-video upload path instead. Do not
silently generate new media, change duration, or claim byte-for-byte passthrough.

## Edit a Regular batch

**Configure** opens the batch form. **General** groups **Workflow**,
**Render days** and content. Enable **Use thumbnail** in **Content & metadata**
to show the **Thumbnail settings** card. **Media** holds source and processing
choices. **Schedule** appears for the two upload modes.
Refreshing the page keeps the selected tab and discards unsaved edits.
**Discard** restores the last saved configuration and clears pending moves
of other batches.

| Workflow | What to check |
| --- | --- |
| **Routine Upload** | Each render session has its own publish time. The day offset applies to the whole batch. Check any time variation. |
| **Upload Ahead** | Render sessions feed a separate publishing calendar. Check **First publish date**, **Videos per day** and **Daily publish times**. |
| **Package Only** | **Run** creates video and metadata on the server without uploading to YouTube. This mode hides **Schedule** and bypasses the scheduler. |

Both upload modes share the batch's **Privacy** setting. Choose **Private**
for scheduled publication. **Unlisted** allows access by link and omits
`publishAt` from the YouTube upload. **Routine Upload** shows **Publish off**
and keeps the saved times for a return to **Private**. **Upload Ahead** also
keeps its calendar. Unlisted uploads follow render sessions and leave the
Private calendar slots available. Older receipts without a privacy field
retain their recorded time and count toward the original sequence.

**Vary publish time** only delays Routine publication. With a 15-minute
variation, 10.00 can become 10.00–10.15 WIB. Check the active row for
the selected time. **Upload Ahead** can show **Pending slot** before the
worker selects a time. For **Private**, the worker continues the batch history
for the same first publish date. It skips elapsed or occupied slots and
rechecks after waiting for a transfer slot. Check YouTube Studio to verify
actual visibility.

**Live Preview** follows the current draft. Each row shows **Render** start,
estimated **Upload end** and a bar on the same WIB scale. Teal is rendering
and blue is uploading. A raised **+1d** means the following day. Hover over
a row to see the time of the switch between the two stages. **Routine Upload**
shows the planned **Publish** time per session. Check any publish variation.
**Upload Ahead** shows the first date and daily slots separately. Actual slot
assignment depends on queue history. **Unlisted** hides publish times.
**Package Only** shows the video and metadata going to the server.

In **Schedule**, both upload modes have a settings card and a **Sessions**
card. In **Upload Ahead**, set the first date, daily count and times on the
settings card. The render sessions stay separate from the publishing calendar.
**+1 min** adds a draft render session one minute from the current WIB time.
Neither adding a row nor reading the preview starts a job.

In **Media → Audio mix**, **Audio and visuals** starts with **Added music** at
100% and **Audio from visuals** muted (25% on first unmute). **Mute** keeps
the last level. With **Added music** muted, **Use General duration** needs no music
folder. **Use audio duration** still reads songs for timing only. **Video
only** has an independent original level starting at 100%. Use **Input**
for embedded sound. A track
reported by Asset Manager can contain silence in **Visual → Processed**.
Regular always copies video, even if legacy settings requested encoding.
It checks each selected file and compares visuals before joining. Use compatible
originals or prepare the indicated clips in Asset Manager. Only audio may need
encoding during a routine run. For older fades, prepare the transition separately
or choose **Use direct cuts** if the user wants cuts.

For either mode, a matching `name.opening.mp4` and
`name.loop.mp4` form one choice. Match both processing suffix and extension
for processed files. Keep any `name.preview.mp4` beside the
pair for review. **Loop one visual** plays the opening once and repeats
the loop to the requested duration. **Loop playlist** uses the first pair's
opening once and cycles all selected loop parts and ordinary clips.
In **Video only**, natural duration plays the opening and one cycle.
Fixed duration repeats the body as needed.
Check codec compatibility and the channel's post-success file handling.
Treat an opening without a loop as incomplete. A loop by itself plays
as an ordinary clip. Verify one-time playback on the installed version
before relying on it for a production run.

Select **Asset Manager** in the **Media** heading to open it in a new tab.
**Add Batch** defaults all five sources to **Private · Input** (audio, visual,
Video Only, thumbnails and text files). Existing batches keep their settings.
**Processed** selects files already prepared in Asset Manager. Check the
selected folder before moving or deleting files, including shared Video Only.

Search by library name or ID. **All**, **Has assets** and **Empty** apply to
the entire **Shared library** or each source in **Mix & match**. The current
selection stays visible. A dash means the count is unknown. Check the required
folder even if the library has assets. Counts refresh on return from Asset
Manager or via **Refresh asset counts**. They do not predict remaining uploads.

Read the **Schedule grid** in WIB. Day buttons and the 5–60 minute interval
change the view only. A new browser starts at 15 minutes. Set actual render days
in **General**. An empty selection means every day. A session covers render and
upload time, including any part after midnight. The next session can start at
the exact end. A single cell can contain more than one session.

Use a free time to add a row. Select an existing session to inspect or edit it.
Use **Bulk edit** only for the assigned batches. Select sessions, drag them or
enter the target start time for the first selection. **Shift publish** moves
the publish time by the same interval for **Routine Upload** with **Private**
privacy. **Upload Ahead** keeps its separate calendar. Review moves and use
**Undo** as needed. Switching off Bulk edit keeps pending changes.
A disabled batch can overlap another batch until enabled.
Conflict checks compare planned render and upload windows across enabled
Regular batches on this server. Allow for actual runtime and capacity.

Refresh an unverified grid. **Save changes** validates the combined schedule,
then refreshes the active queue. Confirm the other batches listed in the dialog
before proceeding. A stale revision needs review before retrying. Saving leaves
running jobs alone and preserves the batch toggle. Choosing **Package Only**
or clearing the schedule switches the batch off. Verify the queue on the dashboard.

## Run and follow the existing worker

1. Preserve the channel's saved pipeline. Fill only missing inputs that block the
   task; do not reset rotation, metadata, schedules, or cleanup on every run.
2. Apply only authorized configuration changes through native settings. Use the
   actual UI/API contract for this version, including session/origin protections.
3. Check for an existing worker before starting another. For uploads, verify
   the batch toggle, central scheduler and queue. For **Package Only**, use
   **Run** on the assigned batch. Let YtFusion manage the selected workflow.
4. Track native status and logs without displaying credentials. Separate media
   preparation/render failure from transfer, OAuth, quota, and YouTube processing
   failures so the next action targets the actual problem.
5. After an uncertain upload outcome, inspect native history and the destination
   account before retrying. Reuse an established video ID for metadata repairs
   where the installed workflow offers that action. Do not assume every Studio
   mode has the same recovery implementation as YT Upload.

Use **Stop** for a running **Package Only** batch. For uploads, turn off the
assigned batch to pause future slots. **Stop scheduler** affects all scheduled
batches on the server. Preserve unfinished work and used-media state.
Do not restart the whole host or clean its media folders to clear one job.

Report the selected workflow. For uploads, include the resulting video ID/link
and verified visibility or publication time. For **Package Only**, report the
local package and its status. Record the observed result in private progress
notes. Validate Regular's render dependencies and account setup independently
of any successful YT Upload on the host.
