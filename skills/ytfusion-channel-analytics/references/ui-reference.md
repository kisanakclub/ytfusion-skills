# Native UI reference

Open these images when creating or revising a Muse dashboard, and supply the
images plus the relevant written/data brief to the artifact builder. The user
should not need to take screenshots for ordinary setup. These are captures of
the native templates with synthetic channels and metrics, not a public demo or
live account evidence. Do not copy sample identities, amounts or worker states
into an instance assignment or real snapshot.

## Reuse the current native CSS

The assigned YtFusion checkout is the visual source of truth. Read the current
template structure and CSS, including inline styles and the final cascade:
`src/templates/base.html` for theme/font/common controls,
`src/templates/channel_statistics.html`, `src/static/css/channel_insights.css`,
`src/static/css/channel_publishing.css`,
`src/templates/partials/management_teal_theme.html`, then
`src/static/css/channel_views.css` and `src/static/css/channel_calendar.css`.
Follow template load order;
a base rule may be superseded by a later feature or theme rule.

Import the relevant source styles into the artifact build and transfer required
inline rules/custom properties. Match native class/element structure in the host
components so the rules apply. Scope global selectors to the artifact root and
adapt shell/data bindings. A VM-local `/static` URL does not host CSS for the
artifact: supply current files through supported builder inputs or their exact
CSS contents with source paths/revision. Keep those as generated build assets;
do not maintain a second stylesheet in this skill repo. On an assigned UI
update, regenerate from the updated checkout rather than patching an old copy.

Preserve native font/fallback, type size/weight/line-height, theme, control
shapes, spacing, radii, table widths and responsive rules. Verify font
availability; a family declaration alone does not prove its face loaded. Do not
introduce a new heading font, pill controls or card system by builder preference.
Reuse the native chart library where supported, or match its typography, colors,
grid, strokes and tooltips in the host chart. Keep API/cache behavior unchanged.

Compare same-size desktop/narrow screenshots and representative computed styles:
header/filter/earnings height, table text, dialog width, topic/date controls,
primary strip and plot. Include long titles, empty/pending states and Privacy.
Remove duplicate footer totals in favor of native compact coverage. Functional
QA alone is not visual acceptance. Record specific host-driven differences.
Derive numeric values from the current source, not a fixed token table copied
into this guide. Source CSS, installed skill and delivered artifact are separate
verification steps; a repo pull alone does not update a dashboard.

## Statistics

![Channels with compact rows and grouped Daily overview columns](ui/statistics-desktop.png)

Keep **Channels** and **Calendar** in the same artifact. Start new users
in **Daily overview** with the channel column pinned. Highlight **Last 2 days**
beside the chart, then show **Latest day**. The date caption identifies two
consecutive reported Pacific dates. Rolling 48-hour data is available in
Studio Realtime. Keep **7d** in the chart selector only.
Use the column groups to expand across all rows and the channel drawer for
video details. Preserve shared search, category, Privacy, density and saved
column selections. **Publishing** is available in the view selector and
beside the schedule check time. Choose **Revenue** for the earnings strip.
Test reload and Back in the same browser tab. Restore the section and
calendar range when the viewer retains its history entry. Check **Reload
saved data** separately from reopening the Space. A fresh visit uses the
saved Channels layout. Keep searches and categories out of shared links.

![Daily overview with the channel, two-day total and chart on a phone](ui/statistics-daily-mobile.png)

![Native local overview when there are no server queue entries](ui/statistics-local.png)

![Local queue counts and draft counts on a phone](ui/statistics-local-mobile.png)

Keep **Queue** and **Last upload** in place when selected. **0 queued**
shows a confirmed empty dispatch queue. The local browser may also have
unsubmitted drafts. Show those on a separate line. Native users can
select the count to open YT Upload. Hide links in the read-only Space.

![Native channel highlighted after opening View analytics from YT Upload](ui/statistics-linked-channel.png)

In native YT Upload, **View analytics** opens **Channels** and highlights
the exact internal name once. Keep the saved layout for future visits.
Privacy suppresses that highlight. This jump uses saved statistics and
does not request an analytics refresh.

![Performance with adjacent subscribers, estimated hours and YPP comparison](ui/statistics-performance.png)

![Default 8,000-hour comparison and filter settings](ui/statistics-ypp.png)

Open with **Ads · 8,000 h · From 1 Feb 2027**. Keep **Ads · 4,000 h ·
Ends 31 Jan 2027** and **Early YPP · 3,000 h · Fan funding** available
as separate comparisons.

Keep **Subs** and **Watch hrs · 365d** together. Match the bars to the
selected target and its legend. Use blue below 90%, amber from 90% to
below 100%, and teal at 100% or above. Keep numbers neutral. In **YPP
check**, use plain gray text for comparisons, gaps and activity warnings.
Reserve the green check mark for **Monetized**. Show it once per row, in
the separate **Monetization** column when present or under the pinned
channel name on phones in Daily overview. Preserve filter counts.
Check qualified metrics in Studio → Earn. Hide
direct Studio links in Privacy and read-only views. Follow the
[data contract](data-contract.md) for freshness and missing data.
**Saved data** indicates an outdated comparison. A recent watch time
report can still show progress when its last day with activity was earlier.

![Read-only Calendar with channel status and a continuous WIB timeline](ui/calendar-desktop.png)

![Calendar on a phone with a pinned channel column](ui/calendar-mobile.png)

![Date preview with activity totals across the filtered channels](ui/calendar-hover.png)

Hover a date or tap its header to see the counts. Check that the highlight
tracks the pointer as dates scroll. Hover markers for times and titles.
Privacy hides channel names and titles. Escape clears the preview.

![Calendar options with status counts, category, activity, sort and density](ui/calendar-options.png)

![Calendar marker and status guide](ui/calendar-guide.png)

Use one Calendar toolbar on wide displays. Keep dates, zoom and search
visible. **Options** groups status, category, activity, sorting and density.
On phones use the sliders icon. Keep active filter counts visible when
Options is closed. Use **?** for the legend and status definitions. Check
that search, category and row density survive switching back to Channels.

![WIB date range with three adjacent months on wide screens](ui/calendar-range.png)

![Date range on a phone](ui/calendar-range-mobile.png)

![Selecting a range of whole months](ui/calendar-months.png)

![Year selection](ui/calendar-years.png)

Use **−** or **+** beside the day count to zoom the timeline. Open the
date range beside **Today**. Inside it, **−** and **+** move between
**Years**, **Months** and **Days** on desktop and mobile. Show three adjacent
months at 1100 px and above, two at 660–1099 px and one below. Use the
month grid to select a whole month or start and end months across years.
Keep a pending start date
when switching months to choose an end. Only **Apply** changes the timeline.

Check the one-day and weekly layouts and zoom out to 365 days. Test the
date picker, activity filters, issue badges and saved event details. Keep
the channel visible when scrolling dates. Calendar is for monitoring only.
**Reload saved data** reads local snapshots and worker status. Use
**Refresh publishing** to check YouTube. Asterisks identify limited
reviews. Keep the Partial filter available even for rows showing plans.

The compact earnings strip reads left to right: **Latest reported day → This
month so far → Last month → Total earnings**. The latest-day amount sums the
saved latest day for each eligible channel; its date or **Dates vary** stays
visible with the contributor count. All four totals follow Privacy and use cache.

![Native earnings strip: reporting day, current month, previous month, available history](ui/statistics-earnings-summary.png)

![Native earnings strip on a narrow viewport](ui/statistics-earnings-summary-mobile.png)

The source manifest's `capture_groups` records scoped updates and their source
hashes for the listed images; those entries supersede the older full-capture
baseline for that group. Use `--summary-only` with the capture helper for a
summary/Privacy change, preserving provenance for unrelated captures.

Preserve the table-first density, restrained teal accents, aligned numbers,
category/search controls and chart cells. The Chart header has a shared interval
selector with a 90d default; each row shows a cached views sparkline. The modal
retains its separate period controls and 30d default. The current header groups Privacy,
view-specific Refresh and its retrieval time at the right. The app sidebar is
cropped out; a Muse artifact does not need to reproduce unrelated app navigation.
Keep unavailable revenue distinct from zero.

The main header uses a small framed action group: a bright teal Refresh button,
secondary Privacy and an info icon, with the timestamp beneath the action row.
Use equal-height controls, consistent inset padding, and a fine divider above
the left-aligned timestamp row; keep the info control aligned with the buttons.
Keep the group compact (under 80px high), including on mobile; avoid a large card
or an ungrouped line of controls and metadata.

![Compact header action group](ui/statistics-header.png)

Tips expands from the filter row,
and earnings totals form a thin strip with per-channel coverage. Keep the table
near the top instead of stacking large control cards. Connected Gmail addresses
appear below channel names and in dialog headers. Non-Gmail saved identities
display Brand. Unknowns remain Email not saved. Show any local Manager Email
next to that identity and hide both addresses and Studio links in Privacy. Sample account identities in these images are synthetic.

![Native chart dialog with period controls, dated series and metric selection](ui/statistics-chart.png)

![Overview with loaded average video length and cached Reach state](ui/statistics-overview-loaded.png)

![Selectable daily net-subscriber chart](ui/statistics-subscribers.png)

Views and Engaged views are simultaneous lines, with one date tooltip and
distinct legend colors. Show total subscribers separately from net growth.
Average video length has its own Load/Refresh and explicit video-count coverage.
Overview starts with Views, Engaged views, Watch time and Subscribers change,
with total subscribers as context. Engaged views includes its same-period
percentage of Views; no extra query.
Last 48h* uses the latest two reported daily dates, with the dates and a visible
non-realtime cue; it is not the Studio rolling-hour feed.
The graph follows this single compact primary
row. Average view duration, average viewed, original runtime and saved Reach
appear below as supporting metrics. Do not lead with original runtime or repeat
the totals in large footer cards. Definitions/retrieval dates use tooltips.
Impressions/CTR are saved Reach summaries: Pending is visible without a new
Reporting request. Preserve these data boundaries in the Muse artifact.

![Revenue groups Earnings and Estimated RPM](ui/statistics-revenue.png)

![RPM denominator control inside Revenue](ui/statistics-revenue-rpm.png)

![Revenue navigation at a narrow viewport](ui/statistics-revenue-mobile.png)

Tabs are topics: Overview / Content / Reach / Traffic / Audience / Revenue.
Views, Watch time and Subscribers are graph metrics inside Overview. Earnings
and Estimated RPM belong in Revenue; Impressions and CTR stay inside Reach.
Country/demographics/viewing groups stay in Audience. Keep narrow tab navigation
scrollable without squeezing labels; select Revenue when opening an earnings
chart from the channel table. Grouping never implies a Refresh all cascade.
Every tab uses the same responsive frame dimensions. Header and navigation remain
visible while the body scrolls; Content uses internal horizontal table scrolling.

Use a real chart dialog with period and metric controls. Hover/touch selects the
nearest reporting date across the plot. Dates, units and permission states follow
the data contract; an attractive screenshot alone is not proof of working charts.

![Native Audience with country shares and watch time](ui/statistics-audience.png)

![Audience with independently loaded demographics and viewing habits](ui/statistics-audience-loaded.png)

![Optional Audience cards at a narrow viewport](ui/statistics-audience-mobile.png)

Keep additional groups compact: Demographics pairs age/gender; Viewing habits
pairs devices/subscriber watch time. Each group owns Load data / Refresh and its
own timestamp/range. Empty groups stay unloaded until explicitly requested;
switching tabs/periods or the header refresh must not fetch them. Country average
duration/percentage enrich the existing table query. Overview adds net subscribers
and a daily subscriber metric without another query.

![Top five own videos with original length and viewing performance](ui/statistics-top-videos.png)

The optional Top videos group sits below Overview. Preserve title links, modest
thumbnails, separate original length / average viewing duration, aligned metrics
and its own Load / Refresh. Include Engaged views from that same Analytics query,
plus saved per-video impressions/CTR with pending/partial coverage labels and
Reach's separate control. It uses five ranked rows, not a full channel scan.

![Native Reach with daily impressions CTR](ui/statistics-reach.png)

![Pending Reach with its last check and earliest next manual check](ui/statistics-reach-pending.png)

Pending Reach shows Last checked and Check again after; its check control stays
disabled for one hour. That time permits another manual check, not an automatic
fetch or a promise that Google has prepared the report. Cached reads show Loading
rather than Refreshing, and other report tabs remain usable.

Load Overview, Audience, Reach and Traffic details on demand with their own dated caches.
Keep zero, withheld countries, pending Reach setup and API-disabled states distinct.

![Native Traffic with source table and trends](ui/statistics-traffic.png)

![Long Traffic report with navigation still visible](ui/statistics-traffic-scrolled.png)

![Traffic with explicit pending Impressions/CTR cells](ui/statistics-traffic-pending.png)

![Last 48h selection and same-period Engaged percentage](ui/statistics-overview-48h.png)

Missing Reach values have compact readable states and explanations, not bare
dashes. Keep Pending, Not loaded, No data, Not reported and access failures
distinct; reported zero impressions differs from an actual zero CTR.

![Native Browse detail with valid total-source trend](ui/statistics-browse.png)

![Suggested video titles with clickable watch URLs](ui/statistics-suggested.png)

![Suggested-video detail in a narrow viewport](ui/statistics-suggested-mobile.png)

Use titles as links without separate URL labels or arrows, two-line title
wrapping and aligned metrics. Unknown titles keep their exact link. Optional
title metadata has its own cached Data API lookup; it does not refresh Analytics.

![Clickable API, project and refresh usage information](ui/statistics-api-info.png)

Keep the table/graph relationship, explicit refresh scope and per-report dates.
The Browse table is an aggregate; its graph shows the valid total-source daily
trend, not invented per-feature daily values. API details are progressively
disclosed. Real unavailable/partial Reach states follow the data contract.

![Native chart at a narrow viewport](ui/statistics-chart-mobile.png)

Keep the modal, period controls and summary cards inside the viewport. Sparklines
stay inside their column; the wide channel table scrolls within its container.

![Native Privacy state with hidden identities and monetary placeholders](ui/statistics-privacy.png)

Use the native $$$$ monetary placeholder and mask identity in the dialog too.
The written privacy contract also covers open charts, summaries and tooltips.

## Content inside the channel dialog

![Catalog loaded without automatically loading Performance or Earnings](ui/statistics-content-catalog.png)

![Content with explicit page Performance and saved Reach](ui/statistics-content.png)

![Content at a narrow viewport](ui/statistics-content-mobile.png)

![Content columns scrolled while video identity stays pinned](ui/statistics-content-scroll-right.png)

![Visible per-video earnings and Engaged share](ui/statistics-content-earnings.png)

![Unloaded period explains how to fetch its metrics](ui/statistics-content-empty-period.png)

![Initial Content state points to the header Load action](ui/statistics-content-unloaded.png)

Keep Catalog, Performance and Earnings independently loaded and timestamped.
Default to newest uploads and one bounded page, with loaded-page search/sort,
Previous/Next over saved pages and explicit Load older uploads. The same responsive
dialog keeps the table internally scrollable without changing size. Do not fetch
period metrics merely because metadata is shown or the period changes. Show
original length separately from average viewing duration, and preserve unknown,
pending, partial, unavailable and valid-zero values. Use the current data contract
and development principles for the real backend behavior.
Content's reporting interval starts at Available (up to 730 days); other topics
start at 30d. The two windows, including custom dates, restore independently.

Keep Earnings visible next to Views/Engaged views, with its permission/unloaded
state and the local Engaged/Views percentage. Use a bounded viewport with sticky
header/video cells, a synchronized top scrollbar, explicit left/right controls
and page navigation above the table. The header refresh is limited to current
page Performance and previously loaded Earnings combined in one query; one missing Catalog page is
loaded first. Date changes stay cache-only and provide an actionable explanation.

Use the native Content table's Thumbnail CTR header refresh for Reach. In Space
QC, record the selected channel, period, page and Performance timestamp, click
Refresh Reach once, and verify the result and checked time on the same page.
Performance and Earnings retain their previous load states. Both Reach columns
show actual coverage dates. A partial period shows reported versus selected days.
Render the native thumbnail CTR percentage once and preserve its strict above-6%
indicator. A successful check can retain the same reporting end date.

## Publishing

Use the clickable headers and active direction arrow in both views. On a
narrow viewport, use **Sort by** and the arrow above the cards. Keep the
existing rows visible during refresh. Show the loading indicator until
the first saved read finishes, before showing an empty result or **Retry**.

Keep the subheaders **Publishing history**, **YT Upload · This device**
and **YouTube Studio** in Simple and Advanced. On phones, group local
queue rows and confirmed schedules separately within each channel card.

![Simple with posting patterns, local plans and confirmed schedules](ui/publishing-simple.png)

![Simple with separate YT Upload and YouTube Studio sections on a phone](ui/publishing-simple-mobile.png)

![Advanced separates upload start, target publish, scheduled range and check times](ui/publishing-advanced.png)

![Native Publishing overview with one channel's scheduled-video details expanded](ui/publishing-desktop.png)

Preserve the **Publishing** view with Simple and Advanced layouts, shared
filters, observed cadence/time columns and video lists in the side panel. Follow
[Publishing behavior](publishing.md), including its separate refresh/cache.
Native write buttons are visible in this source capture; a reporting-only Muse
assignment does not gain permission to edit schedules or upload from this image.
Offer those actions only when an assigned, implemented host route supports them.

![Native Publishing detail panel at a narrow viewport](ui/publishing-mobile.png)

Adapt the component to the artifact viewport. Keep table overflow inside its
scrolling region or use the native stacked presentation; chart/dialog controls
must remain reachable. Do not copy an existing app-shell overflow into Muse.

## Keep the reference current

The [capture manifest](ui/source.json) records the source commit and hashes of
the relevant native files. Compare it with the assigned checkout before a new
build or source-driven UI update. A different commit alone is not a UI change:
inspect the page/partials/CSS/JS diff. Current source and the user's explicit
choices determine behavior; these images document a reviewed baseline.

Read these together:

- src/templates/channel_statistics.html and src/templates/base.html for page
  structure, theme tokens, table/chart behavior and final style overrides.
- src/templates/partials/channel_publishing.html,
  src/static/css/channel_publishing.css and src/static/js/channel_publishing.js
  for the Publishing view and the shared header.
- src/static/js/channel_calendar.js, src/static/js/channel_ypp.js and
  src/static/js/channel_views.js load after Publishing in that order.
  Include the Calendar and Channels stylesheets.
  Test both desktop and mobile against the same native revision.
- src/channel_analytics.py, src/channel_publishing.py, src/channel_publishing_queue.py, the matching src/app.py
  handlers and docs/channel-publishing.md for real data and action contracts.
- src/channel_insights.py, src/channel_reach.py, src/static/js/channel_insights.js
  and src/static/css/channel_insights.css for lazy detail requests, cache behavior,
  thumbnail Reach and modal layout.

When a UI-affecting source update is assigned, update the same artifact and
inspect desktop, a narrow viewport, chart/Privacy and Publishing details. Keep
the existing connections, data and preferred chat. If the host cannot view
images, use the source plus the written composition above and report that
visual verification is pending; do not make a user's screenshot the default
prerequisite or claim an unseen viewer was verified.

## Rebuild the captures

Maintainers can run scripts/capture_ui_reference.py from this skill using an
assigned YtFusion checkout, Jinja2, Playwright/Chromium and a local copy of the
Chart.js 4.4.0 UMD file used by that checkout:

```bash
python scripts/capture_ui_reference.py --source /path/to/Yt_FusionX --chart-js /path/to/chart.umd.min.js
```

Run from the skill folder, or use the script's absolute path. An optional
--browser argument selects a locally installed Chromium/Chrome. The default
output is references/ui; --output selects another folder. Obtain dependencies
through the host's supported installation process only when needed. This is
a reference-maintenance tool, not a prerequisite for every Muse setup.

The script renders current templates with deterministic fictional data in an
isolated browser, intercepts every page request and rejects operational write requests.
Read-only report refresh POSTs are fulfilled from synthetic fixtures.
It does not import src/app.py, start a backend, read account/config files, call
Google, or require a connected Mac. Inspect all generated images before replacing
the reviewed references. Do not change the running application to create them.
## Publication counts and planned activity

The current native Overview draws publication icons/counts directly on a
dedicated date-aligned chart axis, above the date labels. Counts stay visible
without hover or scrolling below the plot. Clicking a canvas marker opens saved
titles/links and WIB times in `.chart-activity`. Its published-total button also
opens an accessible date list for keyboard users. Planned YouTube
schedules and this installation's queued plans have separate labels/counts.
Use the current app's `channel_activity.js` and `.ca-*` rules from
`channel_insights.css`; do not recreate a separate timeline theme or infer
publication from a private upload. Preserve partial/unloaded coverage and Privacy.

![Native visible publication counts and planned dates](ui/statistics-activity.png)

![Native activity on a narrow viewport](ui/statistics-activity-mobile.png)

Recent + Upcoming extends the selected historical graph with a Next 7/30/90
days selector, Today divider and future shading. Keep performance totals and
series semantics unchanged. Align colored counts on a thin shared date baseline;
only different kinds on the same date stack, with at most three rows. Use sparse
horizontal short date labels and keep the compact legend above the plot. Reuse `extendWindow`, the
native marker plugin and current CSS instead of creating a future API period.

![Native recent history and upcoming plans](ui/statistics-upcoming.png)

![Native upcoming view on mobile](ui/statistics-upcoming-mobile.png)

Hover shows the same date's counts alongside performance; a future date or
marker shows an activity-only tooltip instead of an older nearest metric.

![Native performance hover with publication count](ui/statistics-activity-hover.png)

![Native future hover with scheduled and queued counts](ui/statistics-upcoming-hover.png)

Keep Performance updated and Schedules checked separate and visible. The compact
Refresh schedules control beside the plot affects this channel only and retains
the old successful clock during a check or error. A refresh that introduces
a new kind on the same date resizes the native marker axis; additional dates
must not grow it. Omit empty/zero activity lines from hover. The source component and CSS are
the authority; this screenshot is an anonymous example.

![Native selected-channel schedule refresh](ui/statistics-schedules-refreshed.png)

Long intervals use the same slim activity strip, without alternating dates
between rows. Exact kind/date details remain clickable on narrow screens.

![Native compact activity over a long interval](ui/statistics-activity-dense.png)

![Native compact activity on a narrow viewport](ui/statistics-activity-dense-mobile.png)

Keep the dialog identity, topic/metric bar and date/custom-date toolbar outside
its scrolling report body. Desktop metric choices align beside topics; presets
and Custom dates share a compact toolbar. Reduce spacing rather than hiding
primary metrics, and keep schedule checks distinct from performance dates. The
complete plot and date axis fit with range choices on a laptop-height viewport.
Scroll the report without moving those controls; do not add data requests.

![Native compact header and visible range controls on a laptop](ui/statistics-overview-compact.png)

The anchored marker card keeps the count and Pacific date above up to four
saved title/thumbnail rows. Show each video's full WIB date and time under
its title without moving the graph. Keep missing images and private identities
masked. Read `src/channel_managers.py` for local email labels and
`src/static/js/channel_activity.js` for the marker card.
Planned activity starts collapsed. Expand it to a time-ordered table with WIB
date/time, direct video titles and distinct schedule/queue timing, not date chips
that require another click. Its bounded list adapts to a narrow viewport.

![Native marker card with saved titles and thumbnails](ui/statistics-publication-card.png)

![Optional expanded Planned activity list](ui/statistics-plans-expanded.png)
