# Brief, Plan, media, resume and progress

## Execute the requested scope

Read the selected Batch/profile, current stop target and existing project state.
Use the user's configured providers and native execution controls. A request
for preparation or a report does not start generation. When production is
authorized, continue the requested work without routine re-approval per title.
Do not introduce a separate pilot unless requested.

If no end stage was supplied, settle that material scope before paid execution.
For a preparation workflow modeled around images, propose stopping after content
images and thumbnails. Do not silently include audio, footage, export or upload.

Provider and UI details vary by installed version. Inspect the native controls
or applicable version documentation rather than guessing payloads. Preserve
authentication, source binding, ownership, cleanup and retry behavior.

## Batch selection and upload marks

On builds with the compact table toolbar, **Daftar judul** is on the left;
**Editor**, **Render Lab** and **Pilih judul** are grouped on the right. Choose
the export editor before entering selection mode. In **Pilih judul**, the bar
shows the selected count, **Export** with its editor, **Status upload**, **Aksi
lain**, and **Selesai**. Hold/release, stop target, metadata, image deletion and
title deletion remain under **Aksi lain**, with their existing authorization
and confirmation requirements.

Use **Status upload** only when the assignment includes marking prior uploads
or reopening them. Selection may mix production stages and upload states. Follow
the [manual upload marking contract](../../ytfusion-operations/references/upload-workflow.md#manual-upload-marks-from-hds-batch):
the Bulk actions preserve files, old history and YouTube videos. This capability
does not authorize uploading videos or deleting media. Report changed, already
matching, skipped and failed items separately; a failed history read is unknown,
not proof that nothing was uploaded.

When a previously uploaded video is removed by the user for a new strategy,
**Mark as Not Uploaded** returns Batch and Single to the same appearance as a
project that has never uploaded: no upload-status badge and no third category.
Old upload and settled cleanup facts stay in Detail. A remaining footage
count describes files on disk; reopening upload status does not recreate media.

## Brief and Plan

Use the installed brief builder and inspect the actual resulting brief. Confirm
title, locale, duration, promised counts, format, room/property scale, references,
narration direction, thumbnail style and title template.

Keep hooks, causality and progression specific to the title. Deliver the
promised ideas, examples or reveal. Avoid unsupported measurements, invented
owners or budgets, factual claims borrowed from a different property, and
repetitive visual padding.

Generate plans with the selected provider through HDS. Validate the canonical
plan using the installed native checks. Review narrative progression, originality,
shot/prompt fit and reference continuity on actual production results. Different
plan requests alone do not prove different content.

Reuse a valid plan instead of ordering a replacement merely because a session
or agent changed. Respect existing review mode and the user's accept/retry choice.

## Images and optional later stages

Resolve assigned references from the active collection. The supported number of
images per request can differ by provider; a larger moodboard library does not
mean every reference is sent on every generation.

On versions with separate visual tabs, check the
[profile sources](preparation.md#midjourney-moodboard-codes) and the saved
plan. Provider selection lives in Single or Batch. In Combined, **Follow
image settings** may split thumbnail candidates across providers. Midjourney
uses the plan's thumbnail code independently of the content section strategy.
A dedicated thumbnail step can follow each title's plan, override with one
code or explicitly disable personalization. Check previews for one content
section and a thumbnail, including any override. Older plans may lack a
separate thumbnail code. Do not assume a profile change updated old plans or
a running attempt. Preserve manual selections on Resume.

Honor the selected Combined recipe, storage quality and thumbnail provider.
Keep the content split separate from the thumbnail recipe. Preserve native
allocation, rounding and provenance; do not regenerate valid assets to make
provider attribution look exact.

Follow the native sequence: complete the selected work for the current title
before moving on when HDS requires that order. Use its available worker settings;
do not assume a fixed worker count per browser profile.

In Single, open **View all** in Image References to browse the current
content groups and thumbnail examples together. A project override supplies
its own content groups. Use **Manage project references** to rearrange them.
In Batch, click a reference count in the channel summary to inspect its boards.
The arrows and group selector work across boards without closing the gallery.

### Midjourney thumbnail optimization

In **Single → Images** or **Batch → Setup / Image options**, open
**Thumbnail optimization** when Midjourney handles thumbnails. This works
independently of **Karmin adaptation**, including on native Karmin plans.
New plans retain ten concepts. Older plans keep their own candidates.
In Combined, only the concepts assigned to Midjourney are filtered.
Other provider assignments and the content split stay in place.
The first quick toggle enables **Balanced**. Turning it off restores **All**.
Turning it on again restores the last optimization choice.

| Mode | Target for a new ten-concept plan using Midjourney for every thumbnail |
| --- | --- |
| **All** (default) | All ten concepts |
| **Balanced** | Two Clean and two Typography. With Mixed layout each pair covers a single image and a collage. |
| **Economy** | One Clean and one Typography. With Mixed layout one is a collage. |
| **Custom** | The selected candidate numbers across titles |

In Single, read the chosen numbers for this title. Grid artwork is illustrative.
In Batch, **Example title** shows one possible selection. The job count covers
checked titles only. Keep unchecked estimates separate. The comparison with
**All** counts remaining Midjourney jobs after checking saved originals,
provider assignments, replacements and retry limits. It does not measure
credits spent. Report submitted jobs, available variations and completed
concepts separately. Optional concepts
outside this target do not count as missing work. A deliberately deselected
**Thumbnails** step still skips the thumbnail pass.

**Balanced** and **Economy** vary the selection by title. Stop and Continue
preserve the chosen concepts. Use **Reshuffle** only for an intentional
change, then **Save changes**. Saving keeps the artwork and starts no jobs.
In Single, **Regenerate selected concepts** removes the listed originals
and their grid variations. Reserve it for intentional replacements.
To fill the remaining concepts, choose **All** with **Keep** and continue
when generation is authorized.

### Optional thumbnail post-processing

Use **Thumbnail Post-processing** only when authorized to send originals,
headlines and selected style examples to ChatGPT Web. Click the feature name
or the sliders icon on its right to open settings. The switch on the left
and **Automatic processing** at the top of the dialog control the same
setting. It starts off. Both switches save the On/Off state immediately.
Turning it off preserves the last saved choices. Turning it on reuses them.

Use **Save changes** to keep edits to candidates, replacement text, style
references, design prompt and profile, even when automatic processing is
off. Switching On or Off leaves pending edits unsaved. Neither switching
nor saving starts a job.

- **Single → Images** controls one project. **Process once** uses the current
  edits on existing artwork with Auto on or off. It leaves saved settings
  unchanged.
- **Batch → Setup** or **Image options** configures future Batch runs.
- For existing Batch artwork, including a finished Batch, use **Pilih judul**,
  select the rows, then choose **Aksi lain → Thumbnail Post-processing**.
  This one-time dialog has no Auto switch. **View titles** lists the titles,
  candidate counts and reasons for skips, such as **On hold**, **No plan**
  or **No match**. **Process selected (N)**
  counts eligible titles. The thumbnail estimate is an upper bound. Switching
  the title in **Preview** only changes the example. Processing the selection
  leaves automatic settings unchanged and does not resume video production.

Under **Choose candidates**, select the scope. Beside the heading, open
**Diagram** for an example with sample artwork or **Preview** for project
images. Both start closed. Click the active button again to hide its view.
**Style references** is available directly below the cards when both views
are closed. In Single, the numbers
come from the project plan. Batch settings show **Standard plan** example
counts. Each title's own plan determines the candidates at run time.
**Custom** shows the numbers you select. The looping **Before**, **Processing**
and **After** example illustrates the default prompt's request to replace a
previous headline or add text to a clean image. Post preserves the original
file. This is a local demonstration. Check the job status separately. The
animation can be paused and respects reduced motion. Open the information
icon next to the dialog title for **How it works**, then **Back** to return.
Hover over a candidate or setting for help in Indonesian. Tap the information
icon beside a label to keep its explanation open. Press Escape to dismiss
it. The **Automatic processing** tooltip explains the timing for the current
workflow. **How it works** includes the setup details.

With automatic processing enabled in Single, **Generate** or **Continue** runs the
Combined image queue with **Thumbnails** included, then processes the selected
candidates. Automatic mode uses Combined even for one provider. In automatic Batch runs,
**Jalankan Batch** or **Lanjutkan** runs the image queue for the participating
titles first. HDS then processes thumbnails by title at the end of phase 2
(Images), before phase 3 (Audio), even for an Images-only target. Include
**Thumbnails** when selecting steps. Midjourney can leave space for the headline on
new targeted artwork. Respect the normal provider holds and Stop controls.

Automatic processing applies to the image run's target concepts. Under
**Auto / plan**, **2/5** means two of the five concepts are in scope for
Auto. Check the switch to see whether Auto is enabled. A one-time pass can
use any available candidate from the original plan.
**All** covers the candidates in scope. **Typography** and **Clean** follow
the plan flags. **Custom** selects plan numbers. Clean candidates reuse the
available headlines in order. Open **Text on thumbnails** to change a
candidate's wording. An empty replacement field keeps each video's own
planned text. In Batch, a replacement applies to the same candidate number
across all targeted titles. Check the scope before submitting.

**Source variations** chooses which images to edit for each candidate.
Use **Preview** to inspect the available grid cells A–D. A is the original.
**View all** enlarges the grid images. A missing cell keeps its position.

- **Automatic · 1 per candidate** keeps one source per concept on Continue.
- **Custom** lets you select one or more cells per candidate and title.
  Clearing a candidate's choices skips it. Untouched candidates stay
  automatic. A missing choice in a Midjourney grid is skipped. When a
  single-image provider supplies only the original, Post uses that image
  and keeps prior grid preferences for later. Deliberate skips still apply.
- **All variations** requests one edit for each available cell. With two
  Typography concepts and two full grids, that is up to eight edits,
  compared with two on Automatic. Preserve the requested cost scope.

Choosing a source for an edit leaves the upload selection intact. Review
the separate results in **Processed**. Changing sources preserves previous
edits while their original images remain valid.

In **Preview**, use the arrows to browse candidates or click the candidate
number to jump to one. Click the Batch
title to switch projects. In **Text on thumbnails**, **Planned text for
this video** is a read-only example for that title. **Original** shows the
source image. **Text preview** simulates the headline locally and turns on
when you enter replacement text. It can overlap lettering already
in the original. Click the large image to enlarge the current view. Switching
views leaves the text and processing settings intact. Check the actual output
after processing. Open **Style references** to choose the examples.
**All active** sends all unique
enabled examples from each channel's thumbnail moodboard by default. The first
file is the original. Later attachments guide typography only. HDS can combine
examples into contact sheets to fit the worker's file limit. The headline goes
in the instructions. Content references stay separate.

**Auto** selects one example per candidate. **Multiple** selects up to the
chosen count (2–5). **Fixed number** counts active unique examples starting at
1 in each channel's board order. Check the **#** label in the **Thumbnail
Refs** gallery. Duplicates share a number and disabled images have none.
If the chosen number is unavailable, report the affected title.
**No references** sends only the original and instructions.
A changed selection can produce a new variant even with the same headline.

Open **Design prompt** to edit the instructions.
**Final prompt** shows the final wording for the selection. Check whether
it is labeled as an example. Open the image previews to inspect the original
and the chosen style examples in order, before any contact sheets are made.
The default asks for the lettering style of the closest example while keeping
the original scene. In a custom prompt, `{headline}` inserts the exact text
and `{references}` adds style guidance when examples are available. Omitting
`{headline}` appends the text. **Restore default** resets the draft. Save the change to keep it for the
project or Batch.

Under **ChatGPT profile**, **Same as image generation** follows the ChatGPT
thumbnail step, then the first ChatGPT image step, then the main settings.
**Use all available profiles** distributes work across ready profiles.
A fixed profile waits if it goes offline. **Thumbnails at once per profile**
inherits the generator setting or accepts 1–10 jobs.
Each job runs in a background tab of the chosen profile. Respect the user's
profile and capacity choices. Changing workers alone preserves valid variants.

For both Single and Batch, candidates with missing sources or headlines
are skipped. Unchanged valid variants are reused. Report Post progress
separately from image readiness. In Single, the **Thumbnail Post-processing** row in generated
images is for review and stays outside required image totals and bulk asset
actions. In Images and Export use **All**, **Candidates**, **Processed** and
**Assets** to compare the available sources. Click an image to inspect it.
Only the check button or **Use as thumbnail** selects a new image. **No
thumbnail** explicitly clears it. In the metadata dialog, clicking the selected
image opens the same project's gallery for review only. Check spelling and
composition. A variant is an additional choice in HDS and YT Upload. Keep
the user's upload selection unless asked to change it.

### Verify image readiness

Check required image IDs, valid saved content and thumbnail candidates through
native readiness. A file's existence does not prove decodability, ownership or
completeness. Review artistic fit on production examples without building a new
quality-audit system or restarting every prior provider investigation.

When later stages are requested, follow the installed narration/audio, footage
and export flow. Upload or publication requires the user's corresponding scope;
creating a finished file is distinct from publishing it.

## Switch image production to Midjourney Discord

Use this procedure when the user chooses Midjourney Discord and wants to retain
existing work. Confirm the destination HDS build has **Karmin adaptation** and
Midjourney Discord. Use the collection holding the actual results, which can be
on another device or drive. Count titles by saved Plan and valid image state in
that collection. Read its effective Batch and channel settings. If the user
wants a rollback point, [archive complete collections](collections.md#archive-and-restore-a-collection)
before changing setup.

| Title state | Action |
| --- | --- |
| Saved non-Karmin Plan with some images | Keep the Plan and valid images. Enable **Karmin adaptation** for the missing content images assigned to Midjourney Discord. |
| Saved non-Karmin Plan with no images | Reuse the Plan with **Karmin adaptation**. Replace a valid Plan only if the user chooses to reauthor it. |
| No saved Plan | Set **Mode Karmin** in the effective Plan setup and **Midjourney Discord** as the image provider before creating the Plan. Preserve the selected Plan authoring provider unless the user asks to change it. |
| Saved native Karmin Plan | Use its native image flow. **Karmin adaptation** is ignored for those titles even when enabled on the same Batch. |

**Karmin adaptation** applies at image generation to saved ordinary Plans. It
keeps their prompts, timeline and required slots. It uses the original prompt
for each missing narration image and uses spare frames from the new grid in
music-only slots in the same chapter. HDS chooses additional music prompts when
more frames are needed and spreads frames from different grids when possible.
Combined keeps this grouping within one Midjourney step. Hooks, thumbnails,
asset-reuse Plans and other providers follow their own rules. Prompt savings
depend on the missing narration and music slots. Open the info button beside
**Karmin adaptation** for an example. Two missing narration slots plus eight
music-only slots in one chapter and step take three prompts. Six music slots
use spare frames from the two narration grids. HDS sends the fifth music
prompt for the remaining two images. All ten prompts remain in the Plan.
The title bar shows the current setting. Each tab opens an example, even
when its Batch count is zero. Select Grid A, B or C to trace its frames to
the video timeline. Select it again to show all routes. On **Non-Karmin**,
expand **Pemilihan prompt dan aturan Lanjutkan** below the diagram for the
selection and resume example. In this example, C1 and C2 fill M5 and M7
while C3 and C4 remain alternatives. The diagram illustrates Chapter 1 and
does not read the current project's files. Continue recalculates from missing
slots. Review actual results before
comparing their visual fit with a newly authored native Karmin Plan.

- In Batch, choose **Setup → Single provider → Midjourney** and enable
  **Karmin adaptation** below the provider. The small number counts saved
  Non-Karmin plans, including titles on hold. Hover over the number or the
  info button for details. The same setting is available under
  **Jalankan → Image options** beside the run controls. Check its status there
  before continuing. On earlier builds the checkbox may appear only there.
  For **Combined providers**, select a Midjourney content step. The switch is
  available in Setup and **Image options**.
- With Midjourney selected, open the info button in Images. In Single the
  guide opens on the current plan mode. Only **Non-Karmin** exposes the
  adaptation switch. **Native Karmin** follows the saved scenes. **Reuse**
  uses existing assets. **No plan yet** explains the channel and preset
  settings used when authoring a new Plan.
- For a mixed Batch, check the mode beside each title and the counts on the
  four guide tabs. These describe the report, including titles on hold.
  The examples illustrate how frames are placed. They do not predict job
  counts. Use live Midjourney dispatch progress when reporting sent prompts.
  A count labeled **di plan** describes the prompts authored for the title.
- Use **Single provider → Midjourney Discord** when one provider is intended
  for the remaining content work. Its **Existing images** policy is fixed at
  **Keep**, including valid images from a previous provider. Use **Combined
  providers** when the user wants multiple provider shares or an explicit
  **Regenerate affected** policy. **Keep** fills gaps. **Regenerate affected** can
  replace selected images whose saved provider or model no longer matches the
  current assignment. HDS keeps the old image until its replacement is verified
  and saved. Apply replacement only when requested.
- Combined recalculates allocation against the full Plan when percentages change;
  selecting particular steps for a run leaves the allocation intact. Changing
  settings while idle saves configuration. Generation starts through the native
  Generate/Start/Continue controls. Verify the saved settings and remaining
  image slots. Follow the requested stop stage and thumbnail selection.

## Resume and handoff

Use native Start/Continue/Stop, disk-first results and bounded retry behavior.
Do not create a second writer for the same project, reset a Batch to recover it,
silently switch providers, or skip missing work as if it were complete.

Record actual completed units, remaining units, current owner/path and evidence
in the same ledger. Preserve chosen names, handles, URLs and transfer notes when
refreshing a workbook, matching records by their identities.

Use existing progress weights when supplied. Otherwise agree on meaningful
outputs rather than counting tests or files. Partial images count only against
the verified requirement list. Do not claim native validation from the bundled
diagnostic helper, or cross-device completion without opening on the destination.
