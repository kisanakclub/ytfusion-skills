# Channel statistics and Analytics data contract

## Native source and endpoints

Inspect the installed version before relying on field names. The reference
implementation has these entry points:

| Entry point | Purpose |
| --- | --- |
| `/channel-stats` | `src/templates/channel_statistics.html`: cached channel table, search/category filter, privacy toggle, sortable metrics and chart detail |
| `GET /api/channel-statistics` | Cache payload: `success`, `channels`, `last_updated`; no cache is an empty list, not proof of no connected channels |
| `POST /api/channel-statistics/refresh` | Fetch connected native channels, write cache, return channel results; per-channel errors may coexist with top-level success |
| `POST /api/channel-statistics/detail` | Same-origin `X-Requested-With: YtFusion` request with required `channel`, `period`, `section`, optional Boolean `refresh`, custom `start`/`end`, and traffic `source`; manual aggregate/country/RPM/Reach/Traffic cache |
| `POST /api/channel-statistics/content` | Same guard; `channel`, `period`, optional `action` (peek/catalog/more/performance/earnings/performance_earnings), integer zero-based `page`, custom `start`/`end`; independent paged catalog and report collection |
| `GET /api/status?operation_type=statistics` | Compact worker/category snapshot for Regular and Live on this installation |
| `GET /api/categories` | Category choices for the native shared filter |
| `fetch_channel_statistics`, `fetch_channel_analytics` in `src/app.py`; `src/channel_analytics.py` | Channel credentials, Data API identity/status/totals, dated independent Analytics reports and calendar aggregation |
| `src/channel_insights.py`, `src/channel_reach.py` | Connection-bound persistent detail cache, one-day Reach imports, revision replacement and weighted CTR |
| `GET /api/channel-publishing`; `POST /api/channel-publishing/refresh` | Separate cached publication/schedule overview and explicit per-channel refresh; see [Publishing](publishing.md) |
| `src/channel_publishing.py`, `src/channel_publishing_queue.py`, `docs/channel-publishing.md` | Reviewed-upload coverage, current installation's queue, observed cadence, WIB clocks and guarded schedule actions |

**Retry** after a failed snapshot read repeats the affected Statistics or
Publishing GET only. Keep a pending read, an error and a successful empty
list distinct. Prevent overlapping reads and refreshes for the same table.
Use the same compact status response for worker status, saved activity and
channel categories. Preserve the operation type on each batch. Regular and
Live can share batch numbers. Missing worker data stays unknown. Sorting,
filtering and zooming use current rows without a connector call.

Use an existing authenticated session, preserve origin/CSRF checks and never import
`src/app.py` into a helper just to call it. Inspect responses for per-channel
and per-metric errors. The overview cache preserves successful values after a
transient failure only when the saved channel and OAuth connection match.
`refresh_errors`/`partial` and per-row `refresh_error` describe the attempt;
`last_attempted` is not a new successful `last_updated`. Keep the saved table
visible with the native Saved data status. Valid empty results, another account
or changed permissions must not inherit previous numbers. Writes are atomic;
never replace these rules with a Space-owned report cache.
Native refresh can fetch more channels than assigned: keep
unassigned records out of the artifact's server response and exported data.

Statistics rows include locally recorded `account_email` from the channel's
authorization metadata (`config.json:gcp_email` in native). This is separate from
`google_project.owner`; do not infer a manager Gmail for a Brand identity. Show
Gmail/Googlemail values in the table and dialog header, other saved identities
as Brand by user preference, and missing values as Email not saved. This display
convention is not proof of ownership. Mask the account and Studio link in Privacy.
Reading saved metadata makes no userinfo/Google request and does not rewrite
report retrieval times.

An optional `manager_email` comes from an explicit **Channel Manager → Manager
Email** assignment on this installation. Keep that label beside the connected
account, including Brand. It is scoped to this login, channel and OAuth
connection. Privacy hides it. Never derive it from a Google project owner,
Drive account or channel title.

[Channel Manager](../../ytfusion-operations/references/accounts.md) also allows
a local monetization choice for YT Upload. Preserve Statistics' API-derived
Monetization column and earnings state independently. A local choice does
not change data grants or trigger report collection.

For an independent executor, inventory actual assigned connections instead of
assuming native folders exist. Keep credential loading/refresh in the trusted
backend. Use `channels.list(mine=true)` to reconcile channel identity when needed;
cache it rather than requesting identity on every filter click. Read reports from
`https://youtubeanalytics.googleapis.com/v2/reports` with the matching channel's
credentials. Bind the credential to the resolved channel ID, not its display name.

Call the assigned source's `channel_analytics.fetch_reports(overview_only=True)`
for the table refresh, using a supported injected request/service adapter when
the host needs one. Keep native calendar, gap, permission and report aggregation
helpers authoritative rather than maintaining copies of their formulas in a
host fetch script. Use the existing `InsightsStore.detail` / Content handlers
for their groups; the full-report default is not a substitute for the lightweight
overview or permission to prefetch RPM. Mapping native output into an artifact
payload must preserve series, dates, status and request boundaries.

## Metrics and honest labels

| Data | Meaning and presentation |
| --- | --- |
| Data API `subscriberCount`, `viewCount`, `videoCount` | Current reported channel totals, not growth within the selected period. Honor hidden subscriber status; do not imply exact subscriber precision. |
| Analytics `views`, dimension `day` | Daily views within explicit start/end dates; sort and join by ISO date. This is not Studio's rolling realtime 48-hour report. |
| `estimatedMinutesWatched` | Divide by 60 for hours; preserve precision before formatting. Show the exact period. This alone does not establish YPP-eligible public watch hours. |
| Native-style Watch Hrs (365d) | Query the actual 365-day period with the existing grant, record its dates/availability and convert minutes to hours. Do not relabel a 30/57-day sum as a 365-day query. Failure is unavailable, not zero. Do not copy a Ready/YPP-eligible badge from a simple hours/subscriber threshold. |
| `subscribersGained`, `subscribersLost` | Optional period metrics; net growth is gained minus lost for the same period. Keep separate from current subscriber total. |
| `averageViewDuration` | Optional average in seconds. Query the aggregate for the selected period or weight compatible components correctly; do not average daily averages unweighted. |
| `averageViewPercentage` | API aggregate percentage viewed for the selected period. Do not derive it by dividing channel average duration by average video length. |
| Data API `status.isChannelMonetizationEnabled` | Use the explicit Boolean, when returned by `channels.list(part=snippet,statistics,status,mine=true)`. `true` = **Monetized**, `false` = **Not monetized**; absent = **Unknown**. Show these in a dedicated Monetization column. Do not infer membership from revenue, ad presence or hours/subscriber thresholds. |
| `estimatedRevenue` | Optional estimate, with currency and coverage. Requires the granted `yt-analytics-monetary.readonly` scope and YPP access. Failure/absence is not proof of no monetization and not revenue zero. Valid returned zero stays zero. It is not finalized AdSense payments. |

Use supported metric/dimension combinations from the current channel-report
documentation. Keep optional monetary queries separate so an access failure or
slower revenue availability does not discard newer views/watch-time data. Do not
attempt every possible Analytics dimension for a simple dashboard.

### YPP comparisons

Use the assigned revision of `src/static/js/channel_ypp.js` for **YPP check**.
It compares cached counts locally. Its targets are comparison settings.
Verify qualification and current program terms in **YouTube Studio → Earn**
before giving advice. Never derive an application decision, membership or
loss of monetization from a threshold or activity estimate.

| Native target | Subscribers | Estimated hours compared by the UI |
| --- | ---: | ---: |
| Ads · 8,000 h · From 1 Feb 2027 | 1,000 | 8,000 |
| Ads · 4,000 h · Ends 31 Jan 2027 | 1,000 | 4,000 |
| Early YPP · 3,000 h · Fan funding | 500 | 3,000 |

Default to `future` (8,000 hours), including before 1 February 2027.
Keep `legacy` fixed at 4,000 hours for historical comparisons even after
31 January 2027. Use `early` for the fan funding comparison. The selector
has no automatic date switch.

The early comparison also prompts the user to verify three valid public
uploads in 90 days. Check any Shorts alternative directly in Studio.

Use visible subscribers and the version 2 watch-time report's
`available_total` in minutes divided by 60. The rounded
`watch_hours_365d` fallback cannot establish that an exact boundary was
reached. For example, 3,999 hours must stay below a 4,000-hour target.

In both Ads modes compare the same saved values against Early and the
selected Ads thresholds. Use a single column. Below Early, show the gap
to Early. Once both Early thresholds are met, show **Check Early YPP**
and the remaining gap to Ads. Replace this with **Check Ads YPP** when
both Ads thresholds are met. The Early-only mode stops at the Early check.
These checks prompt verification in Studio. Keep **Verify status** when
membership is unknown. Hidden subscribers or unusable watch data prevent
an applicant comparison.

Apply **Close** at 90% of both subscriber and watch time targets for the
next milestone. For example, 950 subscribers and 8,100 estimated hours
under the 8,000-hour target match both **Check Early YPP** and **Close**.
Display the remaining 50 subscribers in neutral text. Filter counts can
overlap. Each progress bar compares a single metric with the selected
target, independently of the next milestone. Rounded fallback hours at
exactly 90% or 100% stay in the lower band. Reserve the green badge for
channels explicitly reported as monetized.

Seven days is the local freshness window. Check the channel fetch timestamp
and the watch report's `fetched_at`, falling back to the Analytics and then
channel timestamp. Compare timestamps as instants. Check the report's
`requested_end` against the Pacific date of the fetch. Use
`latest_reported_day` as the cutoff only if the request end is missing.
A current query can have an older last day of activity. Preserve the
reported total and leave gaps unfilled.

Use **Saved data** for an old channel snapshot or an otherwise usable
applicant report whose fetch or query window is too old. Show **Refresh
overview** and withhold a current comparison. Use **No data** for missing,
hidden or unusable inputs and failed checks. An earnings-only failure can
leave the channel and watch time current.

For a channel reported as monetized, keep the explicit status. Under the
updated ads comparison, **Activity risk** flags fewer than 1,000 estimated
hours and fewer than two distinct observed public releases in 90 days.
Require recent matching channel and watch data, unrounded totals from a
365-day request with uninterrupted coverage through the latest report
and a reported day within the last seven Pacific days,
and a fresh complete Publishing scan with no unresolved checks. A partial
scan cannot justify this flag. Confirm qualified activity and alternative
paths in Studio. Neither this check nor a target change starts a refresh.

## Efficient overview and on-demand details

The native table refresh passes `overview_only=True` to `fetch_reports`.
It combines daily `views,estimatedMinutesWatched,subscribersGained,subscribersLost,engagedViews` in one query, preserves the
365-day Watch Hrs window, and retains up to 730 days for graphs. Revenue remains
an independent query. RPM becomes `on_demand`; a modal request gets the matching
joint revenue/views/engagedViews series. The helper's default full-report mode
remains available to existing callers. A successful native table refresh uses
one Data API request plus one Analytics request, plus one monetary request when
granted. A failed combined report can fall back to independent reports.

Sections `overview`, `audience`, `earnings`, `rpm`, `reach`, `traffic` load on demand.
The dashboard's Refresh overview does not check Reach jobs or invalidate modal
snapshots. Returning to a channel/tab reads its successful snapshot, even when
old. Saved selections survive browser reloads and an overview refresh that
advances its reporting date; do not silently reinterpret a saved relative period
as a request for new data. Refresh report explicitly refreshes only the selected
channel/report/period and advances its saved date window.
Pending Reporting snapshots also wait for explicit refresh. Pending Reach
responses expose `next_check_at`: a one-hour recheck delay shared across periods
and browser sessions. Before that deadline, even explicit refresh returns the
saved pending result with its original `fetched_at` and no Google report request;
the guard runs before any daily-basis refresh. Re-enable the control after the
deadline without automatically fetching. This does not delay other sections or
successful reports. Concurrent requests coalesce; errors retain the last success
and receive a short retry cooldown.

Details live in private `user_data/channel_insights.sqlite3`, bound to the
verified channel ID and OAuth connection. Never put secrets in this file's
frontend response. A changed account/client cannot inherit another connection's
cache. Cached daily data may serve multiple intervals; exact averages for a new
period can still need one aggregate. Missing dates are not zero. A manual refresh
can update an old daily basis for this channel without refreshing all channels.

- Overview shares dashboard views/watch-time series; its exact period averages
  and gained/lost/net subscribers share one query. A daily net-subscriber graph
  subtracts same-date lost from gained in the existing daily query.
  Include `engagedViews` in that same aggregate; daily `reports.engaged_views`
  comes from the existing combined daily query. Plot Views and Engaged views
  simultaneously with distinct colors, one legend and a shared date tooltip;
  never replace this with a choice between the two. Missing days stay gaps.
  Total subscribers is the saved Data API count, not period growth. Keep the
  subscriber graph selectable on old caches and expose missing history with the
  existing Refresh Overview action instead of a disabled control.
- Audience is one country query (paginate when necessary), with same-period
  channel totals as denominator, plus average duration and average percentage.
  Withheld countries stay unreported.
- Earnings stays independent from basic activity and its dates/permissions.
  RPM combines daily revenue/views/engagedViews in one query; cache at least the
  requested range and a useful 90-day daily window, then reuse it for smaller
  periods. Do not let a monetary failure erase valid activity data.
- Traffic combines compatible metrics in one daily source query, plus one exact
  source aggregate for the selected period. Paginate full results. Retain the
  daily source data across date choices; do not query each metric/source in a loop.
  Browse detail is `insightTrafficSourceType==SUBSCRIBER`; Suggested is
  `RELATED_VIDEO` (also returned as `YT_RELATED`). These names are unrelated to
  the viewer's subscribed status. Display Browse features / Suggested videos.
  Detail tables load only on drill-down, use the required maxResults <= 25 with -views sorting, and are labeled top 25. Use the parent source total as the share denominator when available; a top-referrer sum is not the whole source total. `day,insightTrafficSourceDetail` was
  rejected in the native live probe: show the valid total-source daily trend
  with the exact per-feature aggregate table. Do not invent per-feature daily
  series. Browse detail `PP` matched Personalized playlists in the pilot Studio
  comparison; preserve unknown returned codes instead of guessing labels.

Suggested rows keep exact case-sensitive video IDs, including `_` and `-`.
Expose `video_title` and canonical `video_url`, and preserve all traffic metrics
when a title is missing. The native decorator enriches old saved traffic reports
without re-querying Analytics or rewriting `fetched_at`. Resolve titles through
YouTube Data API `videos.list(part=snippet,id=comma-separated IDs)` in batches of
up to 50; do not combine `maxResults` with `id`. Top-25 Suggested normally needs
one extra Data API request/unit on first use. Cache titles per connection across
periods for 30 days, omitted titles for one day, and failed lookups for five
minutes; explicit Suggested refresh may renew titles. Keep title retrieval time
separate (`video_titles_fetched_at`) and count the current metadata calls via
`video_titles_usage`, also included in `current_usage`. Listing metadata may omit
inaccessible videos; do not infer deleted/private status from an omission.

## Optional cards never load automatically

Additional native sections `demographics`, `viewing`, `videos`, `video_lengths` use the same detail
endpoint. Without `refresh:true` they read only the saved snapshot for that
verified connection/period, returning `status:not_loaded` on a miss. No Google
request, credential renewal, identity probe, daily-basis refresh or Reporting job
is started. Keep the same rule in an independent Muse executor: opening a card,
changing tabs/periods or refreshing the main table must not prefetch these groups.

Each group has its own Load data / Refresh button, retrieval time, requested
Pacific dates and failure state. Explicit refresh fetches only that group, keeps
the last success on failure and uses the known overview cutoff. Main, Overview
and country refreshes do not cascade to these groups. A new period with no saved
report stays unloaded until requested; returning to a saved period makes no
Google request. Reject late results for another channel/period.

- Demographics: one `ageGroup,gender` / `viewerPercentage` query gives both cards
  by summing joint cells into margins. Keep privacy limitations explicit.
- Viewing habits: one `deviceType,subscribedStatus` query with views and watch
  minutes gives device and subscribed/not-subscribed watch-time shares.
- Top videos: one `dimensions=video`, `sort=-views`, `maxResults=5` query gives
  views, engaged views, watch time, average duration and percentage. Resolve missing metadata
  through one batched `videos.list(part=snippet,contentDetails)` call. Cache across
  periods up to 30 days (one day missing / five minutes failed). Keep Analytics
  usable on metadata failure. Cache-only reads omit expired metadata, without
  silently renewing it. Show original ISO video length separately from average
  watch duration. Do not scan playlists/search or call each video separately.
  Add impressions and weighted CTR per video only from saved Combined Reach
  imports, marking partial coverage. Never trigger Reporting from this card.
  Retain `video_id` daily aggregates when importing the same CSV; a legacy
  channel-only index must not become zero per video. The next explicit Reach
  refresh can backfill still-available files once, without rolling a newer
  revision/cursor back. Empty revisions replace prior video aggregates too.
- Average video length (`video_lengths`) is a separate Overview card, with its
  own Load/Refresh. One Analytics query requests at most 200 ranked video IDs
  with views in the selected period. Average positive actual runtimes, unweighted
  per video, using the shared metadata cache in batches of at most 50 IDs.
  Display known/returned video counts and dates. If 200 rows are returned, label
  Top 200 only; omit missing durations and never call a top-5 or bounded sample
  the whole channel's runtime. At most four cold Data API batches; no automatic
  scan or request to infer an average. Expired metadata does not auto-refresh.

Overview also reuses the saved Reach snapshot for Impressions and weighted CTR.
It must not call Reporting or initialize a job. Surface Pending / Not loaded /
no selected-period coverage / partial coverage rather than zero. Reach keeps its
own control and timestamp. Returning after a Reach refresh reads the latest
saved Reach state without re-querying Overview Analytics.

Do not invent Studio's unique monthly audience, active-hour heatmap, notification
bell percentage or New/Casual/Regular groups. Do not call the top-5 average length
the channel's average video duration. No new API/client/grant is needed for these
non-monetary queries when the existing Analytics and Data connection works.

## Content catalog and page reports

Read `src/channel_content.py`, `src/static/js/channel_content.js` and the source
product principles. Content is a separate modal tab, not Reach or the top-five
summary. The response contains catalog/performance/earnings states, videos, page,
loaded pages/videos, has_more, cached Reach, actual current_usage and project.

The default `action:peek`, period changes and cached-page navigation make no
Google calls. Catalog / more are explicit single-page uploads reads (max 50 IDs),
plus one metadata batch with snippet/contentDetails/status/statistics. Missing
uploads metadata may add one channel lookup. Verify snippet.channelId; never
accept arbitrary frontend IDs/page tokens or reuse another connection's catalog.
Refresh Catalog renews that page's current metadata and restarts newest-first
pagination. More appends one page; do not loop over the whole catalog on setup.

Performance is one `dimensions=video` Analytics query with the selected page IDs
in the multi-value `video` filter, plus compatible views/engaged views/watch time/
average duration/percentage. Earnings is optional, using the existing grant.
`performance_earnings` collects both in one compatible aggregate when requested;
group controls still request only their own group. Missing monetary permission
skips money; an access/metric rejection permits at most one basic-only fallback,
not a retry on quota, disabled API or 5xx errors. Save distinct group states and
count failed attempts in actual usage. Cache both by connection, period/custom dates and exact ID
selection. Never prefetch either group with Catalog or when another period opens.
Keep old successes/dates on failure and missing rows unavailable, not zero.
Use direct period aggregates as the numerical source. Daily rows summed or
reweighted locally can differ through rounding/granularity; they are not an
exact replacement for another period's aggregate. Content defaults to Available
(up to 730 days), with a separate period/custom-date window from other topics.

The page-local Content header action is an explicit composition: load one Catalog
page only if missing, then Performance, plus Earnings only if this page/period
previously loaded it, combining those metrics in one query. Individual Catalog actions still fetch metadata only.
Never refresh another page, scan the full catalog, or silently enable monetary
collection. Date changes read snapshots; explain missing selections with Use
Refresh Content, distinct from no-data, failed refresh and empty filters.

Keep Earnings visible beside Views/Engaged views even while Not loaded or missing
permission. Engaged share is the same-query `engagedViews / views * 100`, with
undefined zero/missing denominators. Pin video/header cells in a bounded scroll
viewport; the top scrollbar, arrow controls, keyboard/touch scrolling and cached
pagination make no Google request.

Decorate rows with saved per-video Reach only; no jobs/checks/downloads from
Content. Comments are Data API totals; period performance/earnings have their own
dates. Show which page and how many uploads are loaded. Label search/sort as this
page; never imply it ranked unloaded videos. Apply Privacy to titles, URLs,
thumbnails and revenue. Catalog remains usable independently from Analytics.

## Thumbnail impressions and CTR

Use **YouTube Reporting API**, `youtubereporting.googleapis.com`, and
`channel_reach_combined_a1` for impressions/CTR including traffic source/detail.
One Combined job can serve Reach, traffic totals and Browse/Suggested detail;
do not create overlapping Basic/Traffic jobs just to fill each UI tab.
Reuse a live matching job; keep any unrelated existing jobs. Verify activation
and `reportTypes.list` availability with the actual channel grant. Reporting
uses the Analytics read grant; activating it alone does not inherently require
new clients, account setup, or reauthentication. Monetary access is separate.

Keep VM network permission, transport health, API activation and report readiness
as separate states. A host approval or TLS handshake timeout does not prove that
an API is disabled. Use the VM's supported proxy and trusted CA configuration,
bounded timeouts/retries and a single read probe when diagnosing transport;
never disable TLS verification. If an installed transport cannot use the VM's
network path, adapt the executor transport while preserving this data/cache
contract. Pending or failed Reach must not block Overview, Audience, Traffic or
UI work that can use saved data. Honor the host's network approvals without
silently replacing one-time approval with persistent site access.

Combined CSVs include date/channel/video, traffic source/type detail, device/OS,
`video_thumbnail_impressions`, `video_thumbnail_impressions_ctr`. Aggregate
CTR as **sum(impressions × CTR percentage) / sum(impressions)**; preserve the
percentage unit. Zero impressions give unavailable CTR. Validate ownership/day;
new revisions replace the entire day, including empty files. Store report/job
IDs and a cursor only after successful imports. Read result pages, download only
new/revised required reports, and retain already imported data. Never persist
credential-bearing download URLs or raw CSVs in frontend artifacts.

Google generates daily files after a job is created; initial reports can take
48 hours, with about 30 days of historical data. Download availability is limited
(30/60 days depending on historical/regular files). A continuous long CTR history
requires retaining reports before expiry; occasional manual use cannot recover
arbitrarily old files. Do not promise 90 days immediately after activation.
No new recurring archival task is implied by dashboard setup: schedule only
when assigned. Preserve incomplete coverage and separate Reporting timestamps.
Mark partial-period impressions/CTR and expose dates; don't present partial
Reporting coverage as if it matched the full Analytics period.

## Refresh information and project identity

Keep API details behind a clickable info control. Show Updated (retrieval time)
and Data through (actual latest returned day) for the visible data group.
Aggregate responses don't disclose their last processed day; label Requested
through when that day is unknown, rather than inventing an actual cutoff.
Components can have different times: show series/summary/CTR dates in the info.

API info includes refresh scope, API names, actual matched Project ID, recorded
project manager email, estimated requests and last measured API calls. Match the
active OAuth client; for a legacy client, its matching original JSON can identify
the project and reuse that project's unambiguous recorded manager. The account
authorizing a channel is not proof of GCP ownership. Unknown manager/project stays unknown. Link API activation to the
matched project. Estimates are not remaining quota or billing: keep usage per
API/project, count pagination/retries, and do not assign a made-up Reporting
quota-unit cost. Refreshing the overview normally uses one Data call and one or
two Analytics queries per channel, with independent permission/fallback states.

Official references: [Analytics reports](https://developers.google.com/youtube/analytics/channel_reports),
[Reporting dimensions](https://developers.google.com/youtube/reporting/v1/reports/dimensions#traffic-sources),
[Reach Combined](https://developers.google.com/youtube/reporting/v1/reports/channel_reports#reach-combined),
[report imports and retention](https://developers.google.com/youtube/reporting/v1/reports).

### Dates, gaps and comparisons

- Analytics reporting days use Pacific time (`America/Los_Angeles`, including
  daylight saving), not the VM or user's local calendar. Display retrieval times
  in the user's timezone, separately from the reporting-day timezone.
- Default to a 30-day selection anchored to the latest known reported day unless
  a saved/user-selected period exists. Show requested start/end and actual latest
  returned report date. The API can lag: a successful request made today does not
  imply data through today or yesterday. Revenue can have a different cutoff.
- Filter by calendar boundaries, not the last N returned rows. Preserve ISO dates
  including the year in stored/chart data. Join views and revenue by date rather
  than array index. Gaps remain unknown unless the response contract establishes
  zero; never fill unavailable recent days with zero or draw them as a crash.
- Use 7/14/30/90/180-day and custom selections as useful controls, not separate
  queries on every click when the cached dated series already covers them.
  Fetch additional coverage only when necessary. Label bounded history by its
  range; reserve Lifetime for genuinely complete history or Data API totals.
- Compare equal calendar spans with the same filters and coverage. Identify
  partial comparisons; do not announce growth from mismatched cutoffs. A zero
  prior value needs a new/no-baseline label, not an infinite percentage.
- Across channels, show selected count and valid reporting count. Do not sum
  unknowns as zero, mix currencies, or silently combine different report dates.

### Latest reported day and two-day columns

The modal also offers **Last 48h*** (`period:48h`): select the latest two
consecutive daily reporting dates ending at the saved cutoff, retaining gaps.
Show the actual dates and a visible non-realtime cue. This is not Studio's
rolling realtime 48-hour report. Reuse the same per-period caches and wide daily
series; do not interpret the string 48h as 48 days or issue hourly queries.
Engaged views can show `engagedViews / views * 100` from the same period aggregate,
without another API call. Missing/zero Views makes that ratio unavailable; zero
Engaged views with positive Views gives 0%.

Impressions/CTR cells show cached availability: Pending, Not loaded, No data,
API/access/quota failure, or Not reported when no matching saved row exists.
Do not use a bare dash or fabricate zero. For a saved row with zero impressions,
keep impressions 0 and explain CTR as No impressions; a valid CTR 0 remains 0.0%.

Show sortable **Last 2 days** (`views_48h`) before the chart and **Latest day**
(`views_24h`) after it. Keep the reporting dates beside the two-day value.
Use the reported Pacific days note. Rolling 48-hour views are available
separately in Studio → Analytics → Realtime.

- Derive each channel's latest date from its full dated daily series, independently
  of the chart's selected 7/14/30-day window. **Latest day** is that day's views.
- For **Last 2 days**, require that latest date and the immediately preceding calendar date
  in reporting time. Sum those two available daily values, preserving valid zeros.
  A missing preceding date means unavailable or explicitly partial coverage, not
  zero; do not silently combine nonconsecutive rows. If no report exists, both
  summaries are unavailable with the channel's data state.
- Preserve exact dates alongside values when refreshing. Different channels may
  have different cutoffs; neither sorting nor changing the chart period should
  change which dates these columns summarize. Do not infer hourly bars from them.

### Native version 2 contract

After updating source, inspect `src/channel_analytics.py` and the actual payload.
Native `analytics.report_version == 2` includes:

- `reports.views`, `reports.earnings`, `reports.watch_time`, each with its own
  `status`, `error`, ISO `dates`/`values`, `requested_start`, `requested_end`,
  `latest_reported_day`, `reported_days`, `available_total` and calendar `totals`.
  Validate `dates.length == values.length`, unique ordered ISO dates and
  finite-or-null values before committing and after durable readback. Preserve
  parsed source pairs with a canonical digest instead of retyping arrays. A
  returned zero is valid; an omitted or truncated pair is unknown, not zero.
- Failure states distinguish `permission_required`, `api_disabled`, `unauthorized`,
  `forbidden`, `quota_exceeded`, `unavailable` and legitimate `no_data`. A generic
  403 does not prove non-YPP. A watch-time failure remains null, not zero.
- Latest-day `views_24h`/`earnings_24h`, consecutive-day `*_48h`, and 7/14/30/90/180
  calendar totals. A total with missing days is null. A graph may sum reported
  days only if partial coverage is clearly labeled; do not describe it as a
  complete calendar total.
  The all-channel Latest reported day summary sums eligible cached `earnings_24h`
  values in the same currency, with contributor coverage. Its channels can have
  different `reports.earnings.latest_reported_day` dates: disclose this instead
  of describing their sum as one shared calendar day's revenue. It adds no API
  collection and follows the same monetary Privacy as monthly/history totals.
- `reports.earnings.periods.this_month` / `last_month`: Pacific calendar boundaries,
  `value` (sum of reported daily API revenue), requested dates, latest reporting
  day, `reported_days` / `expected_days`, `complete` and status. Flat fields
  `earnings_this_month` / `earnings_last_month` mirror these values. They are not
  rolling 30-day windows; missing reports/grants remain null. A valid zero remains
  zero. On the first Pacific day of a month there may be no completed day yet.
- `reports.rpm` / `rpm_engaged`: derived Estimated RPM using Views / Engaged views
  respectively. A separate joint daily query requests
  `estimatedRevenue,views,engagedViews`, so its numerators and denominators have
  matching reporting dates/filter/currency. Its failure must not discard the
  independent earnings history/month totals. Each report keeps `dates`, `values`,
  `revenue_values`, `denominator_values`, basis, cutoff and status. Missing or zero
  denominators yield null. Revenue zero with a positive denominator yields zero.
  For a selected period, compute **sum(matched revenue) / sum(matched denominator)
  × 1000**; never average/sum daily RPM values. Keep the basis explicit. Shorts
  use Engaged views; a mixed channel estimate is not guaranteed to match Studio's
  RPM. Do not substitute CPM or claim RPM is returned directly by the API.
- `views_available` / `earnings_available` are bounded returned-data sums, up to
  730 days. Views use `chart_labels`/`chart_values`; revenue uses independent
  `earnings_chart_labels`/`earnings_chart_values`. Never align these by array index.
  The Revenue dialog uses its saved earnings detail report when available, with
  its own `latest_reported_day` and date window. Reuse native
  `selectReportWindow` in `src/templates/channel_statistics.html`: inclusive UTC
  calendar dates, ISO-date lookup, `value ?? null` and finite-value checks.
  Header range, chart, daily table, total and reported-day coverage must derive
  from that same window. An overview Views cutoff or main-snapshot array cannot
  override a valid detail report. Verify this in the viewer, not just getdetail.
- Channel-level `is_monetized` comes only from the Data API status field and is
  nullable. It does not come from `analytics.is_monetized` or revenue access.

The status field is exposed by Google's Discovery schema and generated Python
client documentation; it may be absent from responses or narrative REST docs.
Keep absence unknown and re-check current schema if support changes. It does not
state payment eligibility, ad serving on a particular video, or payout amounts.

Older native caches may contain `views_all_time` for only ~730 days, short labels
without years, inferred `analytics.is_monetized=false`, or watch-time errors as
zero. Do not reuse those guesses. Refresh the native cache after updating, or
retrieve a dated series in the executor without starting native YtFusion. Updating
this skill alone does not authorize native source edits, restarts or new grants.

## Access and recovery

Verify YouTube Data API and YouTube Analytics API are enabled in the actual
credential's project, and inspect granted scopes plus real API results. Normal
Analytics uses `yt-analytics.readonly` (the monetary scope also covers user-activity
reports). Estimated channel revenue requires the exact
`https://www.googleapis.com/auth/yt-analytics-monetary.readonly` grant. The same
YouTube Analytics API serves it: no additional GCP API/library, client JSON or
AdSense API is required for this metric. Enabling an API or declaring a consent
scope does not expand an old token's actual grant. Verify the actual failure
before prescribing another login.

Full Muse onboarding includes earnings/RPM access by default, with the monetary
scope bundled into the first supported channel consent. It does not require a
separate earnings choice; narrower reporting/UI assignments keep their scope.
When that setup or an earnings request finds the grant missing, explain one-time
reauthorization with the existing client/channel; preserve working credentials
until it succeeds. Native v2 exposes **Enable earnings** in channel-stats and uses
`/re-authenticate/<internal-name>?earnings=true`. Ordinary Add Channel does not
require monetary access; regular reauthentication preserves an already granted
monetary scope. An executor must use its own supported reconnection/handoff and
reimport the authorized connection when needed; a native relative URL in a Muse
artifact would point to the wrong host. Do not auto-grant Google access or promise
revenue on a channel that is not eligible. Keep upload/normal statistics usable
without the optional monetary grant.

After an authorized grant change, verify the installed executor credential and
reuse completed identity/read proofs instead of repeating login/API probes.
Replace old `permission_required` cache states only for affected reports: reuse
compatible saved results or mark an unfetched group `not_loaded` with its normal
Load/Refresh action. Do not retain an obsolete reauthorization prompt or claim
RPM/data availability merely from its now-sufficient grant. Refresh earnings
alone when assigned; preserve other groups and their successful fetch times.
Import/reprojection keeps the original collection time. If overlapping queries
disagree, compare saved request identity/options, raw rows, parsing and selected
cache before more probing. Report an unproven cause honestly; never convert an
empty response to zero to make views agree. A validated compatible daily cache
can serve a narrower date window without another Google request.

Classify disabled API, insufficient scope, expired/revoked credentials, wrong
channel, network error, and legitimate empty data separately. Keep unaffected
channels and valid old snapshots visible with their timestamps. Use bounded
retry/backoff for transient network/429/5xx responses, then show the error and
last successful data; avoid repeated login loops or a dashboard that spins forever.

## Authoritative references

- [Reports query, available dates and currency](https://developers.google.com/youtube/analytics/reference/reports/query)
- [Reporting dimensions and Pacific days](https://developers.google.com/youtube/analytics/dimensions)
- [Metrics and their units](https://developers.google.com/youtube/analytics/metrics)
- [Supported channel reports](https://developers.google.com/youtube/analytics/channel_reports)
- [Authorization](https://developers.google.com/youtube/reporting/guides/authorization)

- [Data API generated channel status schema](https://googleapis.github.io/google-api-python-client/docs/dyn/youtube_v3.channels.html)
- [Current YouTube Discovery schema](https://www.googleapis.com/discovery/v1/apis/youtube/v3/rest)

- [YouTube RPM definition and view bases](https://support.google.com/youtube/answer/9314357?hl=en)
## Publishing and dates

Use WIB for exact instants including publication, schedule, upload start and
saved/checked times across Publishing, Content, Top videos and Overview. Keep
date-only Analytics/Reporting buckets and the corresponding chart axis in
Pacific time. A UTC timestamp can fall on the next calendar date in Jakarta.
Do not infer a public release from a private video's upload timestamp.

Channels and Calendar combine the existing saved overview, Publishing and
compact status reads. Keep them on the assigned installation. Do not start
workers or scan Content, other devices or YouTube to populate these views.
Saved Content metadata can supplement the Publishing snapshot only when the
native channel and connection checks pass. Preserve source, expiry, partial
coverage and verification warnings. Last upload uses saved evidence on this
device, including successful Regular uploads and matched upload receipts.
Keep it separate from Last published, which requires a public observation.

The Publishing snapshot and per-channel refresh return `queued` with mode
`public` (earliest upload start) or `scheduled` (planned release), status,
pause flag and times. Honor `needs_attention` even if the queued job state
looks active. `queue_status` and `queue_partial` are separate from
YouTube review coverage. At most 1,000 outstanding and 1,000 completed jobs
are examined per channel. `scheduled` can include confirmed receipt observations.
Keep `to_verify` (pending or elapsed) separate from `unpublished` and from
scheduled counts. The native `queue_links` flag only indicates support for
opening a matching YT Upload queue. Keep Space read-only.

Keep the selected **YT Upload → Queue** and **Last upload** columns visible
regardless of queue contents or timestamp coverage. Count active Publish
and Schedule dispatch jobs, excluding paused jobs and jobs needing attention.
Show **0 queued** for a confirmed empty queue. Mark incomplete reads
**Partial** and unknown queue status **Unavailable**. Keep missing upload
dates blank or use an em dash.

The local Queue cell can show a separate count of YouTube drafts matching
the channel in the current browser and active HDS collection. Exclude
unassigned drafts, Drive drafts and demo data. Keep these counts out of
dispatch totals and YouTube Studio schedules. Submitted direct local
uploads run outside the dispatch queue. Check YT Upload for their status.

## Cached publication activity

Native `POST /api/channel-statistics/activity` with `{channel}` reads the current
connection's saved Content metadata, matching-channel Publishing cache and this
installation's owner-scoped queue. Use `src/channel_activity.py` and
`src/static/js/channel_activity.js` as the current behavior/component reference.
No Google calls, credential refresh, dispatcher initialization or job writes
occur. Extend history through the existing explicit Content/Publishing controls.

Draw visible icons/counts per Pacific date on the native chart's separate
publication axis, aligned above its date labels. Canvas clicks open saved
titles/links; the total control also opens an accessible date list.
`published` requires public metadata; `scheduled` is a saved
YouTube schedule or a `confirmation_due` record displayed as To verify.
`queued` is a local plan with separate upload/publish timing and pause state.
Separate paused, failed/interrupted and private/unlisted jobs from active plans.
Keep at most three plotted lanes and show precise state labels in details.
Keep plans separate from historical performance. Retain coverage/completeness,
source times, partial queue limits and local-device scope; never imply all VPS
queues are known. Cache-only clicks/date/metric changes must not request Google.
Privacy hides titles and links. Reuse native helpers where supported; adapt the
host transport/store without changing these event meanings or copying real data.

Recent + Upcoming is a client-only chart extension, not an Analytics period.
Keep `currentChartTimeframe` and historical totals unchanged; extend labels to
Pacific today + 7/30/90 days and pad both performance series with null, never
zero or predictions. Use the native Today divider and color-coded Published, Scheduled and Queued
counts. Dates share one baseline; stack only different kinds on the same date
(at most three rows). Clicks select the exact kind/date, including dense markers.
The visible legend counts the plotted interval; a saved-plans list may be wider.
Range/horizon changes must not collect Google data or call report/detail refresh.
Performance hover appends same-date activity counts; future/marker hover uses
the native activity tooltip without showing an older nearest performance point.
Keep queued upload-start and queued publish counts distinct. Hover reads cache
only. Omit zero/no-event tooltip lines; unknown/partial coverage stays in the
coverage control rather than becoming a fabricated zero. Short, sparse horizontal
date ticks keep long intervals readable without changing exact tooltip dates.

Performance and schedules have separate visible retrieval clocks. The native
Refresh schedules action calls only the selected channel's existing
`/api/channel-publishing/refresh`, then rereads saved activity; it must not
refresh Analytics, revenue, Reach or other channels. Preserve the last successful
check and events while pending or failed, dedupe concurrent checks, and reject
late results for a different channel. Explain request cost in the button tooltip
(usually two Data API calls, possible identity/pagination additions). Queue
plans remain local to this executor. Do not advance any clock from a chat
acknowledgement, local render or cache read.

Keep the Pacific day in the marker header. For up to four saved rows, show
thumbnail, title and each event's own WIB date and time from `at`, including
next-day times. Keep upload-start, planned publish and elapsed-schedule
labels. A click or keyboard selection opens all rows. Missing thumbnails
use a placeholder without an API lookup. Privacy masks images/titles/links. Planned activity starts collapsed and
expands directly into event-time-ordered rows with WIB time, video and the exact
YouTube schedule or local queue timing/state. These are presentation changes,
not new collection, scheduling or refresh operations.
