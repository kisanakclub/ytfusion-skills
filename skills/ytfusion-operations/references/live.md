# Live operations

First choose the workflow the user assigned. Read current native status before
starting a stream; do not create a new broadcast or encoder on each status check.

| Workflow | Entry point | Account requirement |
| --- | --- | --- |
| Live with API | `/live_dashboard` | Connected channel with required YouTube authorization and Live access |
| Live without API | `/live_without_api` | Broadcast configured in YouTube Studio and its private stream key |

Inspect the corresponding controls in `src/app.py` and their worker. For encoder-only
Live, read `src/direct_live.py` and `src/direct_media.py` when media or runtime
behavior needs checking. Do not apply encoder-only assumptions to API Live.

**How it works** opens a centered modal on either Live dashboard, starting
on **Overview**. To compare sources, select **+** on **Media & metadata**
with API or **Server video** without API. The guide shows paths side by
side using the same example, stacked on small screens. Mode icons and
highlighted steps show where the paths differ.
Comparisons leave settings and streams unchanged. Check the dashboard for
encoder status and YouTube Studio for the actual broadcast.
Where available, **YtFusion Map** opens the current Live flow in a separate
tab. The API and stream-key paths have separate diagrams.

Hover over a step or focus it with Tab for an Indonesian explanation.
Click or tap a step without **+** to pin its tooltip. Only one branch opens
at a time. Select the same step again, use the branch’s **×** or press Escape
to collapse it.

## Prepare the assigned source

Confirm channel/broadcast identity, final video or selected media pipeline,
start/end or duration, loop behavior, and the requested action. Reuse saved
assignment choices. Let the user enter a stream key through the app's intended
secret field; keep it out of shell arguments typed by the agent, logs and reports.

Use the native media library/import workflow for Drive downloads. A file listed
as downloading, checking, interrupted, or paused is not a ready input. Use the
native retry action; it can download again rather than resume at the same byte.
Never mark an unfinished download complete by editing its state file.

Encoder-only Live checks one H.264 4:2:0 + AAC file at Start and copies both
streams to YouTube RTMPS. Loop repeats the entire file. Match track lengths
before looping. A changed source needs another check. No viewer API or Auto
extend is available in this workflow.

## Live with API

Both Live pages have a **Server monitor** for CPU, RAM and free disk space.
The **Storage** gauge shows how much disk space is used. The figure marked
**free** is the remaining capacity. Samples refresh every five seconds while
the panel and page are visible.
Closing the panel stops resource checks and leaves stream monitoring active.

Each channel header and its batch rows share one border.
Use **Overview** for configured Live batches, active work and issues. Search or
use **Not configured** and **All** to find unused channels. Open **Configure**
for an existing empty batch instead of adding another. Check the Live batch
number independently of Regular. A **One-time run** can start without a daily
schedule. The dashboard displays times in WIB and refreshes worker snapshots
while visible. **Fetch Viewers** is a separate action. **Clean up streams** can
end selected YouTube broadcasts and requires explicit scope. Channel removal
belongs in Channel Manager.

**Configure** opens the Live batch editor with two tabs. Refreshing the page
keeps the selected tab and discards unsaved edits.

In the editor, **How it works** opens the same centered modal. The active
tab sets the initial topic. **Schedule & stream** opens **Schedule & duration**.
**Media** opens **Assets**. Check **Live Preview** for the draft schedule.

- **Run modes** marks the editor’s current mode with **Config**. Both modes
  begin with **First start**. A **One-time run** can contain several
  broadcasts. Only **Daily cycle** repeats at **Daily start**.
- **Schedule & duration** compares four example broadcasts starting at
  08.00, 10.00, 12.00 and 14.00 WIB. With **2h duration**, each finishes
  as the next starts. With **3h duration**, each consecutive pair overlaps
  for one hour. These examples keep the start interval fixed at two hours.
- **Midnight cutoff** applies to main starts. With four hourly slots
  starting at 22.00 WIB, only 22.00 and 23.00 start in that cycle.
  A broadcast already running can continue beyond midnight.
- **Duplicates** compares **Manual duplicate**, **Auto duplicate** and
  **Duplicate batch**. On an active row, **Duplicate** requests the first
  copy immediately. **Gap (min)** separates later copies. The automatic
  version waits for **First copy after (min)** before the first request.
  Both share the encoder. **Duplicate batch** copies settings to a new batch.
- **Reuse metadata** keeps the original description with any existing
  tracklist. **Use tracklist in copies** applies to new descriptions only.

- **Schedule & stream** groups **Run schedule**, **Visibility & metadata**
  and **Stream controls**. Check **One-time run** versus **Daily cycle**,
  both privacy choices, cleanup and automatic extension. Expand **Manage keys**
  if needed. Applying a preset changes the draft. Review changes to a shared
  preset separately from saving a batch.
- **Media** holds the source controls. **Asset Manager** in the heading opens
  a new browser tab. **Add Batch** defaults all five sources to **Private**.
  Visual and Video Only use **Processed**. Audio, thumbnails and text files
  use **Input**. Existing batches keep their settings. **Processed** selects
  prepared files and leaves conversion to Asset Manager.

Live API checks the selected files before creating a broadcast. Use compatible
H.264 4:2:0 originals up to 60 fps or prepare them once in Asset Manager.
Joined visuals must match. Allow space for a picture cycle and AAC or MP3
soundtrack. The worker can prepare the next slot up to five minutes early.
It waits for the scheduled time and ready media before creating the broadcast.
Transmission and reconnect copy both streams. No video encoding fallback.

In **Media → Audio mix**, **Audio and visuals**
starts with **Added music** at 100% and **Audio from visuals** muted (25% when
enabled). Mute remembers the level. Muting **Added music** skips the music folder.
**Match audio filename** temporarily uses one random visual in that case.
**Video only** starts at 100% original audio.
Use **Input** for original sound. A processed visual can have
a silent track even when Asset Manager detects audio.

Keep `name.opening.mp4` and `name.loop.mp4` together. Processed pairs must
share the same suffix and format, such as `.opening_processed.mp4` and `.loop_processed.mp4`.
The matching preview is skipped. Only the first pair's opening plays.
The selected bodies and ordinary clips repeat, including after reconnect.
Verify the installed version before relying on pairing or mixing.

**Auto extend duration** starts off. On timed streams the initial settings
check each broadcast during the final 30 minutes, every 10 minutes and
again with 2 minutes left when possible. At least 2 concurrent viewers add
1 hour without restarting. Keep custom thresholds. Non-stop skips these checks.
**Fetch Viewers** uses the channel’s YouTube API access. Wait for the worker
result and read the timestamp for each broadcast. Missing counts are unknown.
Check quota or channel authorization when indicated. Cookies are not required.

In **Assets**, compare channel folders (**Private**), one shared collection
(**Shared library**) and a source per asset type (**Mix & match**).
Search by library name or ID. **All**, **Has assets** and **Empty** apply to
the entire **Shared library** or each source in **Mix & match**. A selected
source stays visible. A dash means the count is unknown. Check the required
folder even if the library has assets. Counts refresh on return from Asset
Manager or via **Refresh asset counts**. Verify playback separately.

Use the batch menu's **Duplicate batch** for a separate configuration.
**Duplicate & edit** creates a new batch in the same channel with saved media
and metadata settings. Both batches can use the same files. Review Move and
Delete rules. **Include schedule** defaults off when available. Without a
schedule, the copy returns to **One-time run**. Either way, the copy uses
**New key per stream** with an empty pool. Cleanup of stalled streams on start
and periodic cleanup are off. **Auto duplicate** is also off. When enabled,
it creates additional broadcasts using the original stream and encoder.
Ending one broadcast can leave the encoder running for the others.

Even with the schedule included, open **Review settings** and confirm
**First start (WIB)**. Set the daily time for **Daily cycle**. For a one-time
run, enter tomorrow's start for **Tomorrow** or a fallback time for
**Custom Time**. Use **Save changes** before **Start**.
Matching start times are advisory. Check durations, dates and server capacity
separately.

In **Stream keys**, compare the same encoder setup. **New key per stream**
requests a new stream from YouTube. **Reuse keys** draws from the configured
pool. Two simultaneous encoders need two distinct keys in either mode.
After releasing a used key, the same worker waits 30 minutes before it
can select that key again. If all keys are active or cooling down, check
**Manage keys**. The cooldown belongs to that worker.
For **Reuse keys**, Start checks the pool against active API Live
batches on this channel and server. Coordinate keys separately across channels,
Live without API and other servers.

**Live Preview** shows the same schedule on both tabs. In Daily cycle mode,
compare **First cycle** and **Daily cycle**. Different start times in WIB
can change how many main streams start before midnight. The **Stream** column
numbers the originals. **Copy 1.1** is the first copy of stream 1.
**End** shows the earliest and latest estimated finish for variable durations.
A raised **+1d** marks a time on the following day.
The bars share a WIB scale. Amber stripes indicate **Overlap**, purple dots
indicate **Possible overlap**, and a pale teal tail shows **Range**.
**Non-stop** shows **∞** in **End** and an open-ended bar. Use **Stop** to end the run.
In **Daily cycle**, a new cycle can start while a Non-stop broadcast is still
running. **Stop** on a single row targets one broadcast. The batch-level
**Stop** also stops the remaining schedule for that worker.
Copy rows are targets that require the original stream to remain active.
The estimates exclude automatic extensions. Concurrent broadcasts can
share an encoder when they use Auto duplicate.
Drag the preview header to detach the panel. **Discard** restores saved settings.
**Save changes** applies to the next start and leaves active workers running.

Inspect the connected channel, native schedule, existing broadcast/stream IDs,
and worker state. Confirm that YouTube permits Live for the account. Native
creation/binding/transition controls should own the broadcast lifecycle. If a
request times out, reconcile returned IDs and YouTube/native state before
creating another resource. A connected upload channel does not establish Live
eligibility or an active broadcast.

Start only the assigned pipeline. Observe source preparation, encoder progress,
ingest health, and broadcast transition where the installed interface exposes
them. Distinguish a future broadcast, an encoder connection, and a live broadcast.

## Live without API

In **How it works**, follow the YtFusion and YouTube Studio columns in
**Overview**. Expand **Check settings** to see how Studio handles Auto-start
and Auto-stop. Scheduling in Studio still requires **Start** in YtFusion.
Open **Connection** to compare **Add Stream** and **Duplicate stream**.
**Video sources** follows the picker order of **On this server**,
**Google Drive** and **Upload**.
In **Playback**, the highlighted step at the end of the file is **Replay**
for **Loop continuously** and **Completed** for **Play once**. Pressing
**Stop** leads to **Stopped** in either mode.
In **Start & stop**, **Start** shows when to check YouTube Auto-start and
**Stop** shows when to check Auto-stop. **YouTube Studio ↗** opens a separate tab.

The stream list shows all saved encoders by default. **Active** includes
connecting and reconnecting senders, so it can overlap **Issues**. **Ready**
identifies an idle entry. The **Stopped** filter includes **Completed** after
one play and **Stopped** after a manual stop. Confirm the current server
video before starting.
Use **Refresh streams** to recheck status and **Activity** for details. If the dashboard
reports a failed refresh, treat prior values as stale until it recovers.

Use **Add Stream** or edit a stopped encoder from **More actions**. Verify
the selected server video, loop setting, and masked key. Use **Change** for the
video and **Replace** for a new key. **Keep current** retains the saved key.
**Save stream** saves the settings. **Start** is separate. If an import finishes after switching
drafts, select the completed server file explicitly. When another tab has saved
the same entry, reopen it and review the latest values before editing again.

**More actions → Duplicate stream** opens an unsaved draft with the same server
video, notes and loop setting. The source keeps its current state. Enter a
separate authorized key from YouTube Studio, then use **Save stream** and
**Start** separately. The key check covers concurrent Live without API senders
on this installation only. Coordinate with API Live, other Muse instances and
VPSs. Manage the broadcast itself in YouTube Studio.

A running FFmpeg PID is not proof YouTube is broadcasting. Check native sending
progress/reconnect/error status and, when available, the user's YouTube Studio
ingest/live state. Report only the state observed. After restart, inspect native
interrupted state; do not promise automatic restoration or start a second sender.

## Stop and report

Stopping the encoder and ending the YouTube broadcast are distinct actions.
Follow the requested scope and available native controls, preserving the source
and any scheduled future work. Do not delete a broadcast or rotate a key merely
to stop sending.

Report the stream/broadcast ID, observed encoder and broadcast state, and the next
specific action if attention is needed. Sustained throughput, network permission,
and process lifetime must be tested on the actual host before promising unattended
Live; shell access and a successful video upload do not establish them.
