# Regular Studio operations

Use `/studio_dashboard` and the channel's installed Studio settings. Read the
relevant parts of `src/worker_studio.py`, its native controls in `src/app.py`, and
the matching template if the selected mode is unclear. Do not infer behavior
from the dashboard name or copy an HDS upload API payload into Studio.

## Match the task to the channel pipeline

On the Regular Dashboard, **Overview** lists configured batches (including Manual
and schedules switched off), active work and issues. **Not configured** shows
incomplete batches and channels without batches. A channel with a mix can appear
in both counts. Search includes all channels and respects the other filters.
Each channel header and its batch rows share one border. Match the channel ID
and Regular batch number together. Choose **Configure** or
**Add Batch → Set up #** to use an existing empty batch. **+ Add Batch** creates a
new batch, which starts with the scheduler off even when copying a schedule.
Review its sources and times before enabling it. Use Channel Manager for
channel-level removal. Filters never remove data.

Times and upload days use WIB (Asia/Jakarta). The batch toggle and central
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

## Run and follow the existing worker

1. Preserve the channel's saved pipeline. Fill only missing inputs that block the
   task; do not reset rotation, metadata, schedules, or cleanup on every run.
2. Apply only authorized configuration changes through native settings. Use the
   actual UI/API contract for this version, including session/origin protections.
3. Use native Start/Resume for the assigned channel. Check an existing worker
   before starting another. Let YtFusion own preparation, render, transfer slots,
   upload, metadata, and the next-item lifecycle.
4. Track native status and logs without displaying credentials. Separate media
   preparation/render failure from transfer, OAuth, quota, and YouTube processing
   failures so the next action targets the actual problem.
5. After an uncertain upload outcome, inspect native history and the destination
   account before retrying. Reuse an established video ID for metadata repairs
   where the installed workflow offers that action. Do not assume every Studio
   mode has the same recovery implementation as YT Upload.

Use native Stop/Pause controls when requested and preserve unfinished work and
used-media state. A paused native worker is different from a killed application.
Do not restart the whole host or clean its media folders to clear one job.

Report the selected workflow, resulting video ID/link and publication status or
time. Record the observed result in private progress notes. Successful YT Upload
on a host does not prove Regular's render dependencies or account setup work;
actual Studio execution remains a separate validation.
