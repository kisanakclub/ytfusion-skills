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

### Optional thumbnail post-processing

Open **Thumbnail Post** in Images or Batch **Opsi gambar** only
when authorized to send the originals, headlines and selected style examples
to ChatGPT Web.
The row shows Manual or Auto with the saved scope. Open **How it works** for
the example or use **Pengaturan** to select a scope. It starts in Manual.
Saving automatic mode runs it after the image queue, before
audio, when thumbnails are in scope. In Single this uses a Combined recipe
even for one provider. Midjourney can then leave space for the headline on
new targeted artwork. Respect the normal provider holds and Stop controls.

**Semua** covers all original candidates. **Typography** and **Clean** follow
the plan flags. **Pilih sendiri** selects plan numbers. Clean candidates reuse
the available headlines in order. **Ubah teks per kandidat** overrides a
position across all targeted titles. Check the scope before submitting.

Check **Thumbnail References** separately. **Semua aktif** sends all unique
enabled examples from each channel's thumbnail moodboard by default. The first
file is the original. Later attachments guide typography only. HDS can combine
examples into contact sheets to fit the worker's file limit. The headline goes
in the instructions. Content references stay separate.

**Auto** selects one example per candidate. **Beberapa** selects up to the
chosen count (2–5). **Nomor tetap** counts active unique examples starting at
1 in each channel's board order. If that number is unavailable, report the
affected title. **Tanpa referensi** sends only the original and instructions.
A changed selection can produce a new variant even with the same headline.

Use **Proses saja** for existing artwork, including a finished Batch, or to
resume an interrupted pass. For specific Batch titles, select their rows and
use **Aksi lain → Thumbnail post-processing**. Missing sources or headlines
are skipped. Unchanged valid variants are reused. Report Post progress
separately from image readiness. Review spelling and composition. A **Post**
variant is an additional choice in HDS and yt_upload. Keep the user's upload
selection unless asked to change it.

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
existing work. Confirm the destination HDS build has **Adaptasi Karmin** and
Midjourney Discord. Use the collection holding the actual results, which can be
on another device or drive. Count titles by saved Plan and valid image state in
that collection. Read its effective Batch and channel settings. If the user
wants a rollback point, [archive complete collections](collections.md#archive-and-restore-a-collection)
before changing setup.

| Title state | Action |
| --- | --- |
| Saved non-Karmin Plan with some images | Keep the Plan and valid images. Enable **Adaptasi Karmin** for the missing content images assigned to Midjourney Discord. |
| Saved non-Karmin Plan with no images | Reuse the Plan with **Adaptasi Karmin**. Replace a valid Plan only if the user chooses to reauthor it. |
| No saved Plan | Set **Mode Karmin** in the effective Plan setup and **Midjourney Discord** as the image provider before creating the Plan. Preserve the selected Plan authoring provider unless the user asks to change it. |
| Saved native Karmin Plan | Use its native image flow. **Adaptasi Karmin** is ignored for those titles even when enabled on the same Batch. |

**Adaptasi Karmin** applies at image generation to saved ordinary Plans. It
keeps their prompts, timeline and required slots. It uses the original prompt
for each missing narration image and uses spare frames from the new grid in
music-only slots in the same chapter. HDS chooses additional music prompts when
more frames are needed and spreads frames from different grids when possible.
Combined keeps this grouping within one Midjourney step. Hooks, thumbnails,
asset-reuse Plans and other providers follow their own rules. Prompt savings
depend on the missing narration and music slots. Open the info button beside
**Adaptasi Karmin** for an example. Two missing narration slots plus eight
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
  **Adaptasi Karmin** below the provider. The same setting is available under
  **Jalankan → Opsi gambar** beside the run controls. Check its status there
  before continuing. On earlier builds the checkbox may appear only there.
  For **Combined providers**, select a Midjourney content step. The switch is
  available in Setup and **Opsi gambar**.
- With Midjourney selected, open the info button in Images. In Single the
  guide opens on the current plan mode. Only **Non-Karmin** exposes the
  adaptation switch. **Karmin bawaan** follows the saved scenes. **Reuse**
  uses existing assets. **Belum ada plan** explains the channel and preset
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
