# Native YT Upload visual reference

Use the current native source for layout and behavior. Give the builder the
relevant captures and [action contract](workspace.md). Captures use fictional
data. Preserve the assigned channel, visibility and timing. For visual work,
use cached data or fixtures. Preserve real selections, jobs, source IDs,
receipts, drafts, queue state and authorizations. No startup, scan, transfer,
scheduling or write is needed to populate a screenshot.

## Reuse the current native CSS

1. Trace the affected [source files](#current-source-map), from
   `src/templates/base.html` through `src/templates/yt_upload.html`, includes,
   role/body selectors, inline styles and final renderers. Preserve stylesheet
   order including `yt_drive_workspace.css`, `yt_drive_inbox.css`,
   `yt_channel_queue.css`, `yt_queue_schedule.css` and applicable overrides.
2. Build from these inputs at the assigned revision. A VM-local `/static`
   path will not serve Space. Use supported generated assets and the maintained
   [mount](../../ytfusion-operations/assets/native-space-reference/yt-upload/README.md#part-3--mount).
   Generate the CSS from native source without maintaining a second stylesheet
   or palette. Scope global rules to Upload, including its body-level dialogs.
   Preserve native classes and the Muse shell, storage and worker bindings.
   Keep Folder HDS and Telegram settings on the native dashboard. Retain disk,
   sync, the [Private status icon](#native-header-and-sync-overview) and the
   Inbox source folder filter.
3. Compare the same state at matching desktop and mobile **content** widths.
   Check the actual font and fallback, size, weight, line height, spacing,
   colors, controls, visible rows and wrapping. Include affected long titles,
   empty, partial or held states. Record which build and viewer were checked.

## Dialog and mobile checks

- Compare the native page with the actual Space. Reproducing a defect in
  both points to the native source. If only Space differs, check missing assets,
  theme variables, stylesheet order and the host reset before changing layout.
  Limit adapter fixes to proven host differences. Keep design rules in native.
- Inspect dialogs inside the mount and those attached to `document.body`.
  Compare computed margins and position with native. A host margin reset can
  move a native modal to the top left even with its stylesheet loaded.
  Check backdrop, focus, scrolling and Close or Cancel without submitting.
- Check the round help controls in Drive and Parallel transfers in the deployed
  viewer. If they look oval, inspect the host theme's global minimum sizes.
  Scope custom rules to host controls and preserve larger platform touch targets.
- For How it works on [desktop](ui/how-it-works-desktop.png) and
  [mobile](ui/how-it-works-mobile.png), use the read-only map from
  `_yt_flow_guide.html`, `yt_flow_guide.css` and `yt_flow_guide.js`. Keep the
  animated HDS export, chosen uploader and matching receipt fictional. On a
  narrow screen verify that real host navigation leaves the last control reachable.
  Distinguish a local comparison from a verified deployment.

## Match the rendered structure

Follow the final `yuRenderChannels`/`yuRenderQueue` and booking/editor overrides
in `yt_channel_queue.js`, not just the older `.yu-jsels` markup in the template.
Use native component structure and styles together:

- **Queues** use expandable `details`/`summary`. Lead with the target channel,
  optional queue name and mode. Align counts, status, next time and controls
  across rows. Keep the neutral background and narrow mode accent. On a
  wide screen, a typical collapsed row occupies about 56 px. On narrow screens,
  keep the destination, optional queue name, mode and counts above the
  status and timing. Place the queue name on its own line. Put
  **+** (Add videos) and **…** above **Start queue** or **Pause queue** at
  the right. At 480 px or less, the source folder filter takes its own row
  below the queue toolbar. Check that the controls, countdown and next start
  remain readable at 320, 390 and 430 px. Expand for source
  folders, Original/Extended counts, drafts, accepted jobs and completed
  results. Place **Schedule N drafts** beside Drafts and **Edit schedule** beside Queued. Keep Select all, the selected count, Schedule, Edit playlist, Remove and Done together beside Drafts. Scheduling in selection mode uses only checked drafts. Keep Start/Pause at queue level. Keep aligned Video / Timing / Playlist / Status / Actions columns.
  Retain the native structural attributes such as mobile `data-label`/group
  labels: hiding column headers must not leave bare "Not set" or "—" values.
  Show the collection filter and a compact global agenda from saved plans when
  useful; a saved agenda does not imply a live scheduler.
- **Inbox:** queue-first workspace navigation, facets/search, source filters, page range,
  **Add to drafts** queue picker adjoining the table and a selection footer.
  **Delete packages** also accepts uploaded or missing-video packages, while
  the add action still counts only upload-eligible selections. Reuse native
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
- **When ready** shows the upload order, duration summary and separate save and
  start actions for an idle queue. Compare the [desktop](ui/when-ready-desktop.png)
  and [mobile](ui/when-ready-mobile.png) dialogs.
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

### Drafts and Inbox

![Selected draft and scoped actions](ui/upload-queue-selected-desktop.png)

![Native queue with a prepared scheduled draft and separate accepted private jobs](ui/upload-queue-prepared-desktop.png)

![Native Inbox: Prepared differs from an accepted job's worker/channel/timing](ui/drive-inbox-prepared-desktop.png)

These additional fixtures show the state distinction and Original/Extended
source settings. They do not prescribe a pilot's channel, visibility or dates.

![Native Drive Inbox: compact tabs, facets, filters, selectable video rows](ui/drive-inbox-desktop.png)

![Native package deletion confirmation with fictional source data](ui/drive-package-delete-desktop.png)

![Native deletion progress counts confirmed files and packages](ui/drive-package-delete-progress-desktop.png)

Keep the native density: compact title/actions, workspace navigation, status
filters, source facets and aligned rows. Keep the page range and previous/next
controls beside the result count. Show **Newest in Drive** as the default
sort in the existing filter row. Show the Drive arrival timestamp in a sortable
**Drive added** column (**Added to Drive** in the native capture), with a labeled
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

### Queue timing and completion

![Six collapsed server queues on desktop](ui/upload-queue-compact-desktop.png)

![Compact mobile queues with actions at the right](ui/upload-queue-compact-mobile.png)

Select the channel photo or initials to check **Channel details** without
expanding the queue. The same control appears beside a saved destination
on local YouTube and Google Drive drafts. Confirm the internal name and
saved Google account or manager email. A Brand account may hide the
underlying address. The source Drive account can be different.

![Native channel details and navigation on desktop](ui/channel-account-desktop.png)

![Native channel details on a phone](ui/channel-account-mobile.png)

On the native site, **View analytics** and **Channel Manager** open the
matching channel in a new tab. The Upload Space shows the account details
without those links. Keep initials if an image is unavailable. Closing the
dialog returns focus to the channel control.

On narrow screens, **Waiting** with a countdown means **Waiting for schedule**.
**Saved start** on a paused queue is the recorded time. The queue must
resume before it can upload. **Next upload** shows the upcoming start on
an active queue waiting for its schedule.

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

### Narrow lists

![Native Drive Inbox on a narrow viewport](ui/drive-inbox-mobile.png)

![Native Upload Queues on a narrow viewport](ui/upload-queue-mobile.png)

Wrap filters, keep video identity/status readable and actions reachable. Prefer
the native stacked treatment or a contained scroll region over page overflow.
Report native layout defects at their source. Keep unrelated navigation out of Space.
The narrow captures crop the native app-shell header. Muse supplies its own
compact header. See the [thumbnail preview](#thumbnail-preview) for the
updated image controls on compact rows.
Adapt bottom spacing/sticky controls to the actual Muse navigation overlay on
narrow screens. Test the end of the list and expanded details in the real viewer;
a full-page builder screenshot does not prove controls are unobstructed.

## Thumbnail preview

The [capture manifest](ui/source.json) records the source revision, local
change flag and file hashes. The examples below use synthetic data.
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

## Native header and sync overview

Use these [desktop](ui/native-header/desktop.png) and
[mobile](ui/native-header/mobile.png) examples for the current native header.
The [header manifest](ui/native-header/source.json) records the revision and
the local source hashes for these two captures. The [workspace manifest](ui/source.json)
covers the queue and Inbox examples. The captures show the native dashboard.
Omit the host folder picker in Space.

In the owner's Private YT Upload Space, keep the native paper plane beside
**Sync now**. Verify the tooltip and accessible name distinguish **Upload on**,
**Upload off** and **Status unavailable**. On desktop and mobile, open the
[read-only summary](../../ytfusion-operations/references/muse-telegram.md#read-status-in-the-yt-upload-space)
by keyboard or touch. Verify scrolling, **Refresh** and **Close**. Check
that Refresh updates the header after a switch change in a fixture and
Close returns focus to the icon. Preserve the queue. Never navigate to the
native settings page from Space. Shared has no Telegram indicator.

## Current source map

Read the [capture manifest](ui/source.json) and compare its relevant file hashes
with the assigned app. A new commit alone does not invalidate a screenshot.
Inspect changed templates/assets and refresh the visual baseline if needed.

- `src/templates/yt_upload.html`: main composition, editor/defaults, Inbox and
  queue navigation, settings dialogs and referenced final scripts/styles.
  The native device name menu contains **Manage devices** and
  **Parallel transfers**. The **Folder HDS** and **How it works** icons
  show the folder name and help label when space allows. The Private
  Telegram shortcut comes from `private_features/templates/yt_telegram_shortcut.html`.
  Only the native dashboard links to `/telegram#yt-upload`. Muse supplies
  its own shell and uses the [filtered reads](../../ytfusion-operations/assets/native-space-reference/yt-upload/README.md#private-telegram-status)
  for the status icon.
- In the native header, `src/static/js/hds_upload_sync.js` and
  `src/static/css/hds_upload_sync.css` render **Last sync** beside
  **Sync now**. Open it for three sections. Under **Sync complete** or
  the current sync state, expand the source details to inspect individual
  timestamps and the first comparison baseline. Keep **Needs attention**
  conditional and **Unlinked history** separate from decisions in
  **Review list**. Reuse server eligibility for individual and bulk review.
  Follow `src/hds_sync_changes.py` for **What changed** counts and examples.
  Preserve the original timestamps under **Recent changes** and avoid
  claiming a fresh check from cached data.
- In **Projects & uploads**, **Delivery status** opens all projects.
  Expand the job count to see which device reported each job. Keep remote
  jobs with outdated reports under **Unverified activity**. Open the matching
  **Delivery status** filter for **Previously uploaded** and **In Drive**.
  Both counts refer to projects. A project can appear in both lists.
- Follow `src/static/js/yt_project_activity.js` for **Storage**. Show free
  space and, when applicable, **Local footage** with the project name,
  file count and **Manage files**. Keep completed results in **Cleanup history**.
  **Cleanup paused** indicates an automatic check stopped cleanup.
  **Kept by choice** records the saved choice to keep files.
  A failure can also surface under **Needs attention → Review files**.
  **Cleanup history** shows results without retrying any cleanup.
  **Manage files** opens the relevant local review only where the host
  can verify the saved plan. Keep device reports read-only.
  Show a cleanup suggestion only for an eligible matching local upload
  and source revision. Follow the [source device review](../../ytfusion-operations/references/yt-upload.md#review-footage-on-the-source-device)
  for manual marks, matching uploads and confirmation.
  In native **Footage cleanup**, a storage or project change expands the
  remaining files in place. Confirm the file count and distinguish permanent
  deletion from Trash. A failed attempt refreshes the list without repeating
  the action. Keep unverified files on disk.
- On the native dashboard, `src/static/js/hds_project_links.js` links
  expanded reviews, Delivery status, upload history and queue details to
  local HDS projects. **Open project** in **Footage cleanup** targets the
  saved selection's Video Footage panel. The Batch link highlights one row.
  Keep the review open in its original tab. Show a device report or an
  unavailable state when no local source is verified. Space cannot infer
  device access from a matching title, a receipt or a video copy.
  The queue captures show closed menus without local HDS source projects.
  They do not illustrate the expanded overview, cleanup dialogs or
  navigation from reviews or history.
- In native Local → YouTube, a Statistics link with a single available
  `channel` and no queue mode or ID shows **Channel shortcut** when empty.
  With drafts, select the channel's count to jump to the first matching
  draft, or look for **No matching drafts**. The target list puts that
  channel first after the blank option. Preserve each draft's existing
  target or project mapping. This shortcut is absent in Drive and Space.
- On the native server dashboard, Statistics links with `channel` reveal
  all queues for that channel after the first successful load. An optional
  `queue_mode` narrows the result to `public`, `scheduled`, `private` or
  `unlisted`. A specific `queue_id` requires a matching channel and mode.
  The channel is preselected when the user opens **New queue**.
  A missing queue never starts a replacement.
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
