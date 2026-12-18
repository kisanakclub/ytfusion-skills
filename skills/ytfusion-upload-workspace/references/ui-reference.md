# Native YT Upload visual reference

Open these captures and give them to the Space builder with the
[workspace/data-action contract](workspace.md). They render the maintained native
template/assets with fictional accounts and packages, without a running backend
or Google requests. The fixtures illustrate composition, not live upload proof.
The example Private queue is a captured state, not a production-task default.
Use the current native New queue → Add videos → Review & queue flow; compare
publication timing and batch controls as well as fonts/colors. Preserve an
existing pilot privately without making every new task another pilot.

## Reuse the current native CSS

In the Muse header, omit the host-only **Folder HDS** picker and dialog
using the [Space mount](../../ytfusion-operations/assets/native-space-reference/yt-upload/README.md#part-3--mount).
Keep the disk and sync indicators and the **Source folder** filter shown
in the Inbox captures. The native installation retains its folder picker.

Build from the assigned YtFusion checkout's actual styles and template structure.
Read `src/templates/base.html` for native theme/font/fallback/common controls,
then `src/templates/yt_upload.html` inline styles and its linked
`src/static/css/yt_drive_workspace.css`, `yt_drive_inbox.css`,
`yt_channel_queue.css`, `yt_queue_schedule.css` and relevant final overrides.
Follow template load order; inspect other includes when the shown surface uses
them. Import/copy current styles as artifact build inputs, transfer necessary
inline/theme rules and use the corresponding native classes/structure in host
components. Scope global selectors and adapt native role/body selectors to the
artifact root. Preserve the Muse shell and existing storage/worker bindings.

A VM-local `/static` URL cannot serve the artifact's stylesheet. Use supported
builder files or exact CSS text with source paths/revision. These are generated
artifact assets: regenerate from the updated app on an assigned UI update, and
do not maintain another stylesheet in this skill repo. Screenshots verify the
result rather than stand in for the actual source styles.

Keep native font/fallback, text size/weight/line-height, neutral panels, restrained
source/action colors, row density, control shapes, spacing and responsive rules.
Verify the font actually available; avoid a different decorative heading font
or new pill/card system. Compare same-size desktop/narrow screenshots and
computed styles for header/tabs, filters, Inbox rows, status/timing, channel
queue cards and detail panels. Derive values from current source, not a fixed
second token table. Check long titles, empty/partial data and draft/held states.
Working queue actions alone do not establish visual parity; report actual host
limitations and distinguish source, installed skill and delivered workspace.

### Match the rendered structure

Follow the final `yuRenderChannels`/`yuRenderQueue` and booking/editor overrides
in `yt_channel_queue.js`, not just the older `.yu-jsels` markup in the template.
Use native component structure and styles together:

- **Queues:** compact expandable `details`/`summary`, mode/target/counts/source,
  meaningful status and next time, quiet utilities and the primary supported
  action. Inside, separate draft rows, accepted-job rows and collapsed completed
  results. Place **Schedule N drafts** beside Drafts and **Edit schedule** beside Queued. Keep Select all, the selected count, Schedule, Edit playlist, Remove and Done together beside Drafts. Scheduling in selection mode uses only checked drafts. Keep Start/Pause at queue level. Keep aligned Video / Timing / Playlist / Status / Actions columns.
  Retain the native structural attributes such as mobile `data-label`/group
  labels: hiding column headers must not leave bare "Not set" or "—" values.
  Show the collection filter and a compact global agenda from saved plans when
  useful; a saved agenda does not imply a live scheduler.
- **Inbox:** queue-first workspace navigation, facets/search, source filters, page range,
  queue picker adjoining the table, then the selection footer's **Add N videos**.
  **Delete packages** also accepts uploaded or missing-video packages, while
  **Add N videos** still counts only upload-eligible selections. Reuse native
  `yt_drive_package_delete.js` and its confirmation layout only when the executor
  supports the preview/durable Trash action. Do not add a decorative deletion
  button or a delete-by-name substitute to unsupported Muse instances.
  Preserve the native file-count percentage and package/file counters during
  deletion; show preparation separately and never substitute byte-transfer speed.
  A compact source header shows the active saved Drive account email and folder
  without hover; keep it distinct from the queue's destination channel.
  Retain native Original/Extended information and readable worker/channel/timing
  when actual evidence exists. Put unknown source binding and retrieval details
  in info rather than a large disabled field or another helper paragraph.
- **Review:** use native compact batch timing groups and optional per-video
  overrides. Keep revision/validation diagnostics in detail/info. The normal
  screen should answer which channel, which videos, what timing and what stage.

Derive content width and typography from the native workspace, adapting only
for the Muse shell. A wider root, large always-open cards, tiny text and repeated
validation badges are not visual parity merely because the same CSS is loaded.
Check actual visible list area, not an offscreen DOM height. Compare like states:
a collapsed native queue versus a fully expanded Muse editor is not a valid
comparison. Include prepared, accepted/waiting and completed fixture views when
their components change; never seed fixtures into delivered jobs.

![Selected draft and scoped actions](ui/upload-queue-selected-desktop.png)

![Native queue with a prepared scheduled draft and separate accepted private jobs](ui/upload-queue-prepared-desktop.png)

![Native Inbox: Prepared differs from an accepted job's worker/channel/timing](ui/drive-inbox-prepared-desktop.png)

These additional fixtures show the state distinction and Original/Extended
source settings. They do not prescribe a pilot's channel, visibility or dates.

A visual-only update preserves Inbox/queue/History snapshots, source/job IDs,
receipts, draft/held acknowledgement, selection and execution flags. It does not
authorize a Drive scan, media transfer, draft mutation, scheduling or native-app
startup merely to populate or test the design.

![Native Drive Inbox: compact tabs, facets, filters, selectable video rows](ui/drive-inbox-desktop.png)

![Native package deletion confirmation with fictional source data](ui/drive-package-delete-desktop.png)

![Native deletion progress counts confirmed files and packages](ui/drive-package-delete-progress-desktop.png)

Keep the native density: compact title/actions, workspace navigation, status
filters, source facets and aligned rows. Keep the page range and previous/next
controls beside the result count. Show **Newest in Drive** as the default
sort in the existing filter row. Show the Drive arrival timestamp in a sortable
**Drive added** column (**Masuk Drive** in the native capture), with a labeled
row on narrow screens. Put thumbnail/title
and source labels before file size/status. For queued packages, show the actual
executor/last-known device report and YouTube destination in Status, keeping
validation separate from worker activity, plus the upload start and scheduled
publish time in WIB when available. Use a restrained Drive accent for source actions and
YouTube/VPS accent for queue actions; avoid large summary cards or long setup
explanations. UI labels are English. Follow native VPS order: **Upload Queues /
Drive Inbox / Server Files / YouTube History**, omitting unsupported surfaces
rather than simulating them. A Muse History surface can retain its shorter name;
its own shell replaces the unrelated YtFusion sidebar.
Keep the video list the primary workspace. Compact filters and the destination
queue picker must leave a useful number of rows visible. Measure the actual
remaining height inside the Muse frame; do not copy a native fixed header offset
that leaves a tiny list after the host has already consumed space. Let a short
window scroll the page rather than compressing the list to a few rows. Retain
the bounded list, sticky header/footer and 50-row pagination.

![Native Upload Queues: channel/mode groups with compact video cards](ui/upload-queue-desktop.png)

Retain per-channel/mode groups, destination clarity, next timing and expandable
video details. A source profile is not the destination. Native action buttons
are design references: enable only actions the assigned executor implements.
Queue state and the distinct validation verdict/time must stay visible. Prefer
**Review queue** for batch timing and a supported agent handoff when those are
the next working steps; per-video **Edit metadata** remains optional. Show the
connected target from assignment data, not a hardcoded pilot
channel or a free-text ID that appears verified.

![Completed uploads with saved schedule status](ui/upload-queue-completed-desktop.png)

![Completed uploads on a narrow viewport](ui/upload-queue-completed-mobile.png)

Show one total in the collapsed **Completed** group. Expanded **Timing**
shows visibility or the saved schedule in WIB. The example pairs a future
**Scheduled** row with an elapsed **Scheduled for** row. Keep **Status**
separate. No action is due solely because a schedule has elapsed.

![Native timing and queue review](ui/queue-settings-desktop.png)

Use this layout when timing is implemented: compact field groups, preview and
clear save action. For the first held-queue proof, hide unused timing controls
rather than imitating an active native scheduler. Retain explicit settings in
the durable job; saving them alone does not authorize an upload.
Routine preparation reviews first date, day pattern, clock pattern and sampled
per-video dates together. Inherit the queue's channel/publication mode in its
videos; keep detailed metadata/default explanations behind Edit/info controls.

![Native Drive Inbox on a narrow viewport](ui/drive-inbox-mobile.png)

![Native Upload Queues on a narrow viewport](ui/upload-queue-mobile.png)

Wrap filters, keep video identity/status readable and actions reachable. Prefer
the native stacked treatment or a contained scroll region over page overflow.
Do not reproduce unrelated navigation or a native layout defect in a Muse Space.
The narrow captures crop the native app-shell header. Muse supplies its own
compact header. See the [thumbnail preview](#thumbnail-preview) for the
updated image controls on compact rows.
Adapt bottom spacing/sticky controls to the actual Muse navigation overlay on
narrow screens. Test the end of the list and expanded details in the real viewer;
a full-page builder screenshot does not prove controls are unobstructed.

## Thumbnail preview

The [capture manifest](ui/source.json) records the committed native UI and
its file hashes. The desktop and mobile examples below use synthetic data.
The native dashboard can load originals. The Space connector supplies a
small JPEG, so show **Preview only** with **Download** disabled there.

| Surface | Desktop | Narrow |
| --- | --- | --- |
| Drive Inbox | [Preview buttons](ui/drive-inbox-desktop.png) | [Compact rows](ui/drive-inbox-mobile.png) |
| Upload Queues | [With and without thumbnails](ui/upload-queue-desktop.png) | [Stacked rows](ui/upload-queue-mobile.png) |
| Read-only viewer | [From Inbox](ui/thumbnail-preview-desktop.png) | [From a queued video](ui/thumbnail-preview-mobile.png) |

In **Drive Inbox**, show **Preview thumbnail** beside the title when the
package declares a thumbnail and the host supports preview. Open it on demand.
The checkbox keeps its own action. In **Upload Queues**, clicking the thumbnail
of a server job opens the same read-only viewer. Keep the center of the image
clear of edit and remove controls, including on narrow screens. Show
**No thumbnail** for a queued video with no image.

For one image, show the video title, filename and close control. Hide the
candidate strip, source filters and selection actions. Offer **Download** only
if the host supports it and the original is available. When only a small preview
loads, label it **Preview only** and disable download. A failed image read
leaves the package, video availability, queue selection and schedule unchanged.
See the [workspace contract](workspace.md) for host permissions and media access.

## Current source map

Read the [capture manifest](ui/source.json) and compare its relevant file hashes
with the assigned app. A new commit alone does not invalidate a screenshot.
Inspect changed templates/assets and refresh the visual baseline if needed.

- `src/templates/yt_upload.html`: main composition, editor/defaults, Inbox and
  queue navigation, settings dialogs and referenced final scripts/styles.
  The native header groups the title, role and storage beside compact
  sync and other actions. Muse supplies its own shell. Keep the Private
  Telegram controls on the native dashboard only.
- On the native dashboard, Publishing links with `channel` select the
  channel for an explicitly opened **New queue** dialog. A server link
  can also supply `queue_mode=public` or `queue_mode=scheduled` to reveal
  matching queues after the first successful load. An optional `queue_id`
  must match both fields. A missing queue never starts a replacement.
  Opening a link leaves paused jobs paused. The Analytics Space displays
  queue information without linking to the native workspace.
- `src/static/js/yt_drive_inbox.js`, `yt_drive_jobs.js`, `hds_upload_sync.js`:
  source facets, package/status/selection rendering and refresh contract.
  Keep the small progress indicator beside the result count. A background
  read preserves the current page. Show the count of waiting or unavailable
  items when present. Keep **Checking…** and **History pending** out of Ready.
  Use the full manifests from the native Space bridge as described in the
  [cached Inbox contract](native-drive-state.md#cached-inbox-on-the-native-dashboard-and-in-a-space).
  The updated `yuDriveLibraryRow` checks `manifest.thumbnailFile` and
  `manifestPath`, excluding `identityConflict` and `reviewOnly` rows.
  `yuPreviewInboxThumbnail` requests the image with `uploadMetadataRevision`.
- In `src/templates/yt_upload.html`, follow `yuReadOnlyThumbnail`,
  `yuViewerOriginalUrl` and `yuRenderViewerImage` for the original request
  (`full=true`), preview fallback and download state. Read
  `src/static/js/yt_queue_metadata.js` for job and History preview sources,
  `yt_queue_order.js` for reorder previews and `yt_video_editor.js` for the
  separate edit controls. The viewer uses `src/static/js/hds_gallery_controls.js`
  and `src/static/css/hds_gallery_controls.css` alongside the template styles,
  `yt_drive_workspace.css` and `yt_channel_queue.css`.
- `src/static/js/yt_project_activity.js`, `src/hds_shared_activity.py` and
  `src/hds_drive_system.py`: peer queue observations, package matching and the
  registered `_Device Status` location. Follow the
  [native Drive state contract](native-drive-state.md); a local queue counter
  alone cannot reproduce the native Inbox status.
  Current upload status uses `activeHistories` after reopen events, with
  `uploadReopened` / `reopenedVideoIds` separating old accepted videos from
  current work. Raw `histories` remain audit evidence. Not Uploaded has the same
  no-upload-badge appearance as a project that has never uploaded; do not add a
  third status or replacement badge. Settled cleanup belongs in details, while
  live work and pending/error cleanup remain visible. The accepted/prepared/package-deletion
  captures do not depict reopening or quiet cleanup, so those image baselines
  remain applicable; use the new native projection for that additional state.
- `src/static/js/yt_channel_queue.js`, `yt_queue_schedule.js`,
  `yt_upload_clock.js`, `yt_queue_order.js`: persistent groups, timing, ordering
  and controls. Read `yt_completed_groups.js`, `yt_publication.js`,
  `src/yt_publication.py` and `yt_drive_workspace.css` for the saved visibility
  labels, local publications lookup, future agenda and Completed group.
- `src/app.py`: inspect only the relevant `/api/hds/yt_upload/drive_inbox`,
  `channel_queue`, `status_refresh`, History/receipt and worker handlers. The
  native authenticated routes are not automatically available to a Space.
- `src/hds_upload_dispatch.py`, `hds_youtube_upload.py`, `hds_drive_upload_bridge.py`
  and `docs/yt-upload-channel-queue-plan.md`: backend behavior reference. Reuse
  appropriate installed pure identity/format helpers; do not copy Private engines
  to this repo or fabricate native state for an independent executor.

## Refresh captures

For thumbnail work in progress, run
`scripts/capture_ui_reference.py --source /path/to/Yt_FusionX --thumbnail-preview`.
This keeps the six preview images and their manifest under `ui/preview/`.
Before promoting them, capture from the committed app source, review the
native Upload extraction anchors and Private exclusions, then verify the
Space bundle and its independent template hash check.

Maintainers run `scripts/capture_ui_reference.py --source /path/to/Yt_FusionX`
from this skill, using installed Jinja2, Playwright and Chromium/Chrome. Optional
`--browser` chooses an existing executable; `--output` selects another directory.
It intercepts all network requests, blocks operational writes and uses a temporary
synthetic queue. No live app, credentials, collection or account is loaded. Review
every resulting PNG before updating the manifest. This helper is reference
maintenance, not a prerequisite for each user setup.
