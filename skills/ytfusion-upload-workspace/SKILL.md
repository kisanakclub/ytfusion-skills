---
name: ytfusion-upload-workspace
description: Build or update a private Muse YT Upload Space with a real Drive Inbox, durable Upload Queue and upload History, following current YtFusion source and bundled visual references. Use for browsing available Drive packages, selecting videos and inspecting or preparing executor jobs; actual transfers require the instance's upload authorization.
---

# YtFusion Upload Workspace

Respond in the user's language; keep the workspace UI in English. Reuse the
instance's assigned Drive, channels, existing executor and private state. This
skill builds the operator's visual workspace; use
[Operations](../ytfusion-operations/SKILL.md) for Google onboarding and actual
transfer/finishing/receipt/cleanup procedures.
Before building or updating, read the shared
[Muse implementation and completion contract](../ytfusion-operations/references/muse-contract.md).
Host bindings may change; native operator flow, settings, states, request
boundaries and visual structure remain requirements.

For a new Muse, use the required [native YtFusion behind Space](../ytfusion-operations/references/native-space.md).
Native owns the actual queue, inventory, reports and transfers; Space reuses its
renderers and sends controls through the supported private bridge. The separate
worker/store procedures below apply only to an explicitly independent executor.
Preserve existing data and mode until migration is assigned.

Keep native Review Uploads and same-session resume in the Space. Verify
that a disconnected response does not create a new upload. Follow the
[interruption procedure](../ytfusion-operations/references/yt-upload.md#interrupted-uploads-on-muse-vps-and-local-devices).
Agents must never certify absence or infer acceptance from progress alone.

## Build from actual capabilities

1. Inspect the saved assignment and any existing upload Space before creating
   anything. Reopen/update that Space on later requests. Keep Channel Analytics
   separate. A new channel, Drive folder or account is assignment data, never a
   hardcoded skill edit.
2. Read [workspace contract](references/workspace.md), open the
   [native visual references](references/ui-reference.md), and inspect their
   relevant current source. Give the builder the images and data/action brief;
   the user should not need to supply screenshots.
   For Inbox/status/admission work, follow the
   [native Drive state contract](references/native-drive-state.md). Preserve
   manifest identity and reconcile peer device reports as well as receipts;
   checking only this artifact's queue cannot establish Ready status.
   Use [native CSS as build input](references/ui-reference.md#reuse-the-current-native-css),
   including current inline/theme rules and matching component classes. Verify
   visual parity as well as working data/actions. Keep the assigned app checkout
   authoritative rather than maintaining a second CSS source in the skill.
   Inspect the final JavaScript renderers/overrides too: an older template or a
   copied stylesheet does not establish the current component structure.
3. Establish which host-supported Space actions, persistent storage and worker
   read/write routes actually work. Prefer direct UI actions when supported.
   Do not assume a snapshot-only limit from an older artifact or promise that
   arbitrary VM processes are reachable from the frontend. No tokens, resumable
   session URLs or private machine paths belong in the frontend.
4. Build one private **YT Upload** Space with queue-first navigation:
   **Upload Queues → Drive Inbox → History**. Include Server Files before History
   only when the executor supports that surface. Use real assigned metadata and
   receipts; preserve stable source/job identities, last-successful data and
   honest partial/error states.
   Follow the native queue-first flow: channel queue → select videos → review
   the batch plan → native API admission/control. An explicitly independent
   executor uses its verified worker bridge instead. Resolve source/assignment defaults
   once; per-video editing is an optional override, not a mandatory form for
   every upload. Review stores the actual settings and planned dates. Follow the
   [operator flow](references/workspace.md#operator-flow-and-status) before
   exposing controls; a styled draft list is not a complete review workflow.
5. Verify in the real viewer: filtering, video detail/thumbnail, select → save
   draft/held queue → reload → worker dry-run reads that same job. Retrying the
   same action must not create another job. Inspect desktop and narrow layouts.
   This proof must not perform an upload, download full media, modify Drive or
   activate a recurring task. Keep authorization flags unchanged.
   Verify date/channel/settings validation at the action boundary, and keep
   queue state, validation verdict/time and actual execution separate in the UI.
   Apply the [readiness and admission checks](references/workspace.md#readiness-and-admission)
   before describing a draft as queued or a complete workspace as operational.
   Verify [inventory refresh](references/workspace.md#inventory-refresh) from
   source collection through durable import to the already-open viewer; a task
   marked done does not by itself make the displayed inventory fresh.
   Include a package assigned on another device in the deployed-path proof:
   it must stay out of Ready and cannot be admitted as new work. Verify the
   collector, stored identities, projection and action boundary together.

## Keep operation and evidence consistent

The native queue and journal are the operational authority. Space persists UI
preferences only and sends controls through the typed private bridge. Space cards
and chat notes never become another queue. Show saved, held, eligible, running, accepted and complete as
their actual states. Saving a draft or date does not authorize execution.

Expose Start, schedule, Pause, Cancel, Retry or cleanup only when the assigned
executor implements their semantics and the action's authorization is resolved.
A held queue and implemented read-only worker contract are useful completion
milestones, not completion of an assigned operational queue. Use the maintained
native adapter and current source extraction; verify the installed action against
that same native queue. A host failure remains a concrete blocker, not permission
to build a separate worker/store or switch execution mode. Preserve existing
legacy data until migration is assigned.

Deliver the stable Space link/card in the chosen chat, record its identity and
source/skill revisions privately, and distinguish viewer storage, worker access,
real Drive reads and live transfer verification. Repository sync alone does not
update a Space or implement a worker.
