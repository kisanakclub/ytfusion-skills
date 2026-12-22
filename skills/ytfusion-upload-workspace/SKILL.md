---
name: ytfusion-upload-workspace
description: Build or update a private Muse YT Upload Space with a real Drive Inbox, durable Upload Queue and upload History, following current YtFusion source and bundled visual references. Use for browsing available Drive packages, selecting videos and inspecting or preparing executor jobs. Actual transfers require the instance's upload authorization.
---

# YtFusion Upload Workspace

Reply in the user's language. Keep the UI in English. Check the assignment
and reuse one private **YT Upload** Space, separate from Analytics. Preserve
Drive, channels, preferences, jobs and grants. Keep the executor until migration
is assigned. Use [Operations](../ytfusion-operations/SKILL.md) for Google onboarding and
authorized transfers, finishing, receipts and cleanup. Routine use skips setup.
Edit repositories or deploy only within the assigned scope.

## Build from actual capabilities

Before changes, read the relevant [Muse contract](../ytfusion-operations/references/muse-contract.md)
sections and [acceptance checks](../ytfusion-operations/references/muse-contract.md#required-acceptance-for-the-changed-portion).
Reuse valid evidence.

- **Focused UI work** starts with [native CSS](references/ui-reference.md#reuse-the-current-native-css),
  [dialog and mobile checks](references/ui-reference.md#dialog-and-mobile-checks)
  and the affected [native source](references/ui-reference.md#current-source-map).
  Supply relevant [captures](references/ui-reference.md) and action requirements.
  Reuse current native templates, component structure, CSS,
  inline/theme rules, final JavaScript renderers and overrides. Adapt only to
  demonstrated host constraints. Compare matching native and Space states
  at equal desktop/mobile sizes. Visual checks use fixtures or cache without
  starting native, scanning Drive, changing jobs or transferring media.
- On Private Muse, the owner opens a [read-only Telegram summary](../ytfusion-operations/references/muse-telegram.md#read-status-in-the-yt-upload-space)
  from the [YT Upload header](references/ui-reference.md#native-header-and-sync-overview).
  Keep notification controls on the host. Shared omits Telegram.
- **Full setup** requires [native YtFusion behind Space](../ytfusion-operations/references/native-space.md),
  current source extraction, the [workspace contract](references/workspace.md) and all
  [handoff checks](references/workspace.md#verification-and-handoff).
  Verify direct actions, storage and worker access. Native owns inventory,
  queue, journal and transfers. Space stores only preferences and uses the
  maintained authenticated private bridge. Keep tokens, session URLs and machine paths
  outside the viewer. Report blockers without switching modes. Independent
  executors are legacy-only. For assigned deployments, follow the
  [build and viewer checks](../ytfusion-operations/references/native-space.md#build-and-check-the-upload-space).
- **Queue** navigation follows **Upload Queues → Drive Inbox → History**.
  Show Server Files before History only if supported. Follow the
  [operator flow](references/workspace.md#operator-flow-and-status)
  from channel queue through selection and batch review to native admission.
  Resolve defaults once, allow per-video overrides and save exact settings and
  dates. Validate channel, dates and settings server-side.
- **Inbox, status and admission** require [native Drive state](references/native-drive-state.md)
  and [readiness checks](references/workspace.md#readiness-and-admission).
  Reconcile manifest identities, receipts and peer reports. Verify another
  device's assignment blocks Ready and admission. Trace [inventory refresh](references/workspace.md#inventory-refresh)
  through collection, durable storage and the already-open viewer. Preserve
  last success and show partial results or errors.

## Keep operation and evidence consistent

For setup or queue integration, test filters, thumbnails, details and
selection with assigned metadata in the real viewer. Save a held draft, reload
and verify the worker dry-run reads that revision. Verify retries preserve identity.
Never upload, download full media, modify Drive, change authorization or
enable recurrence for proof.

Separate queue state, validation verdict/time, execution, acceptance and
completion. Saving never authorizes execution. Require executor acceptance
for **Queued**. Expose only implemented, authorized controls. Verify their
effects with isolated transport before claiming operational readiness.
Keep **Review Uploads** and
[same-session resume](../ytfusion-operations/references/yt-upload.md#interrupted-uploads-on-muse-vps-and-local-devices).
Verify disconnects never duplicate uploads. Never certify absence or infer
acceptance from progress.

Share the stable Space link in the chosen chat. Record identity and app/skill
revisions privately. Report deployment, viewer persistence, worker access,
Drive reads and live transfers separately.
