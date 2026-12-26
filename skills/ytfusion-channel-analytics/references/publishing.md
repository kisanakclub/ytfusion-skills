# Publishing overview and schedule actions

Read this for the Publishing view or questions about actual publication patterns
and scheduled YouTube videos. Follow the assigned source's
docs/channel-publishing.md, src/channel_publishing.py, src/channel_publishing_queue.py, matching src/app.py routes,
and the page's Publishing partial/CSS/JS. View the bundled
[UI references](ui-reference.md) for composition.

## Display and dates

In **Channels**, choose **Publishing** using the view selector or the shortcut
by the schedule timestamp. Daily overview also opens the video panel directly
from a channel or schedule count. **Calendar** monitors saved activity only.
Share category, search and Privacy across views. Keep the overview and
Publishing refresh state and last successful times independent. Opening a
view, reading cached details, filtering or inspecting a chart must not
trigger a Google refresh.

**Simple** is the default. In both views keep **Channel** at the left and
**Action** at the right. Preserve the three groups in between.

| Group | Simple | Advanced |
| --- | --- | --- |
| Publishing history | Last published, Posting pattern | Last published, Typical interval, Typical time |
| YT Upload · This device | Queued, Next | Queue mode, Queued, Next, Last planned |
| YouTube Studio | Scheduled, Next publish, Last scheduled | Scheduled, Next publish, Last scheduled, Last checked |

**Posting pattern** combines typical interval and WIB time. For each queue
mode, **Next** identifies an upload **Start** or a planned release **Target**.
**Next publish** and **Last scheduled** use confirmed YouTube schedules.
Preserve `channelPublishingView` (simple/advanced) separately from the channel layout.
Both views use the same data. On narrow screens keep counts with their mode.
Space mounts set `window.__csReadOnlyPublishing` before boot and show Details
instead of native queue navigation or schedule editing.

Start with **Last published** ascending. Click a sortable header to sort
ascending, then click it again to reverse the order. Show the active arrow
and `aria-sort`. On stacked cards use **Sort by** and the direction button.
Keep filters and expanded details attached to the same channel. Sort saved
rows locally, keeping missing values last in both directions and counting
a known zero as a number.

| Header | Sort by |
| --- | --- |
| Channel | Display name in natural order, then internal name |
| Last published, Last checked | Actual publication or check timestamp |
| Posting pattern, Typical interval | Median gap between public videos |
| Typical time | Median WIB clock time |
| YT Upload · Queued | Total active jobs across Publish and Schedule |
| Next, Last planned | Earliest or latest active queue time across both modes |
| YouTube Studio · Scheduled | Known future YouTube schedule count |
| Next publish, Last scheduled | Earliest or latest known YouTube schedule |

When switching views, keep a shared sort key and direction. If the chosen
column is absent, return to **Last published** ascending.

Use channel avatars/name/internal name, with privacy masking. Zero scheduled
videos is a real zero and can still expand private/unlisted details; missing
data is unavailable. Click a channel for All plans. Expand the Scheduled,
To verify and Private / unlisted lists, with
titles, dates, Studio links, reviewed-upload coverage and an explicit Older
uploads action. Failed refreshes retain the previous result and its check time.
Do not present counts as the whole channel when only some pages were reviewed.

- Last published is the latest publication time among reviewed public videos.
  Exclude future, failed, deleted and rejected videos from posting history.
- YT Upload scope is the signed-in user's active collection on this installation.
  **Publish** shows the earliest upload start. **Schedule** shows the target
  YouTube release while the job still awaits upload. Exclude paused,
  interrupted and failed jobs and those needing a metadata sync repair
  from active counts and next/last times. Running jobs count
  as active, but a Publish upload in progress already started. Distinguish empty,
  partial and unavailable data. Do not infer the state of other devices.
- Once a video ID is known, remove it from the upload count. Accept a receipt
  as a YouTube schedule only when the native projection confirms channel,
  private status, timestamp and future target. Follow per-video freshness.
  **To verify** covers incomplete evidence and elapsed targets. Move elapsed
  entries locally while the page is open. Only a public observation proves
  publication. Keep completed uploads separate from private drafts.
- Scheduled means a private video with a future publishAt. Next/last schedule
  are the earliest/latest such timestamps. A passed schedule is not proof of
  successful publication; a fresh status read establishes that.
- Typical interval describes observed public history, not a target queue setting.
  Reuse up to 10 newest reviewed public videos; require at least six videos.
  Native shows the middle 50% of intervals and median, with mean/full range and
  sample size in a tooltip. Fewer samples show Not enough data.
- Typical time uses those public timestamps in Asia/Jakarta, with the same
  minimum sample. Reuse the native circular-clock calculation: a cluster around
  midnight must stay around midnight. Show the typical window, overnight cue,
  median and sample size, rather than averaging 23:00 and 01:00 into noon.
- Publishing dates/editor times use WIB (UTC+7), regardless of browser/VM
  timezone. Statistics daily reports and earnings months remain Pacific dates.

## Local channel shortcuts

In the native local app, the count under **YT Upload → Queue** in Daily
overview opens YT Upload with that channel as context. Use one link in
the Queue cell and keep the channel name free of extra upload icons.
The **Upload** action in Publishing also opens the channel shortcut.
An empty queue shows the linked channel name. When there are drafts, use
the matching draft count to jump to the first match. The target picker
lists the linked channel first among manual choices. Check each target
before starting a batch. Navigation keeps existing drafts, project mappings
and unassigned targets intact. It starts no upload.

Local drafts can exist even when the dispatch queue shows **0 queued**.
The draft count covers assigned YouTube drafts for that channel in the
current browser and active collection. Check YT Upload for the status of
direct local uploads after submission. A VPS with queue links supports
direct queue navigation. Keep shortcuts hidden in Privacy and in a
read-only Space.

## Reads and refresh

Native endpoints are GET /api/channel-publishing and
POST /api/channel-publishing/refresh with a channel and optional more flag.
Use an existing authenticated native session when assigned native operation.
The view reopens from local data. Show **Loading publishing data…** during
the first read. Hide the channel count until it resolves. On return, keep
saved rows visible while reading the snapshot again. **Retry** repeats the
saved read. **Refresh publishing** checks the channels visible when clicked
and reports the number checked against that total. Older uploads preserves
the latest-page check time.
Refreshing schedules in Overview checks only that channel. Invalidate its
saved view after a successful edit or refresh in Publishing. Keep the original
check time and indicate failed refreshes. A YouTube edit with a cache warning
needs another successful check before relying on local data.
In agent_executor mode, use existing assigned credentials through the trusted
backend and the native algorithm as a reference; do not start YtFusion or
forward native relative URLs into the artifact.

Use YouTube Data API, not Analytics reports, for this overview. Reuse the
uploads playlist ID; otherwise resolve it with channels.list. Read
playlistItems.list(maxResults=50) then batch videos.list for those IDs. Continue
only until a page contains a public video or no next page remains. Repeated
page tokens must stop safely. Older uploads explicitly adds one page. A normal
refresh starts again at the newest page. Preserve per-channel partial coverage,
failures and assigned-channel isolation; use bounded concurrency and coalesce
duplicate refreshes. Merely enabling the Data API does not prove account access.

Use the dashboard's supported real refresh path or verified chosen-chat handoff.
Maintain separate Statistics and Publishing snapshots/timestamps in durable
storage. A new check time requires a successful upstream read, not a tab click.
Inspect the current route/response before relying on the endpoint names above.

## Editing a schedule is a separate operation

Reading Publishing data or building the dashboard does not authorize changing
YouTube. A reporting-only artifact can provide a supported Studio link; leave
schedule editing unavailable until an actual edit is assigned and implemented.
Do not copy an Upload link that points to an absent native app.

When schedule editing is assigned, follow the native safeguards: fresh-read the
video with the matching channel credential, verify ownership, private status
and expected existing schedule, then require the new timestamp at least one
minute ahead. Preserve other writable status fields. Native uses
POST /api/channel-publishing/schedule; retain its login/origin checks. An executor
needs its own trusted backend action with the same checks and a supported grant,
not a frontend credential or a fake success state.

Reject stale/conflicting edits, refresh the relevant saved row after success and
keep the same artifact. Editing an uploaded video's YouTube schedule does not
reschedule local/VPS jobs awaiting upload. Setup does not authorize enabling a
write scope, reauthentication, an upload, publication or a recurring schedule.
