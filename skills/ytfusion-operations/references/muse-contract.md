# Muse implementation and completion contract

Read this before setting up or changing a Muse executor, Upload Workspace or
Analytics dashboard. It defines the shared boundaries; read only the linked
feature references needed by the assignment. Routine uploads and reports reuse
the verified implementation and do not repeat full setup or UI acceptance.
Full initial setup includes YT Upload, Channel Analytics and Connections Spaces.
Setup, Add Channel, Drive account changes and GCP/Firebase setup follow the
[desktop setup route](muse-onboarding.md#desktop-for-setup-browser-for-daily-work).
Browser chat/Spaces support daily operations with saved connections.
Use [the onboarding progress contract](muse-onboarding.md#report-progress-in-the-main-chat)
to show phase, verified setup percentage, next step and any owner action in chat.

## Required architecture for a new Muse

User decision, 2 December 2026: **native YtFusion in the VM + Muse Space UI** is
required for new Muse instances. Record `execution_mode: native_app`. Chat and
Space operate the same native installation. This is an architecture requirement,
not a preference to reconsider when a setup step fails.

- Native owns Google connections, Drive inventory/coordination, queues, schedules,
  transfers, accepted video IDs, finishing, receipts, cleanup and Analytics caches.
  Space calls the supported authenticated native APIs through the private bridge.
- [Build and check the Upload Space](native-space.md#build-and-check-the-upload-space)
  from the assigned source with the reviewed extractor and required shared
  recovery overlay. Verify the manifest, consumer build and deployed viewer. Adapt
  host transport, mounting and dialogs only; do not build a second collector,
  uploader, queue database, status projector or snapshot-refresh workflow.
- Follow the [native setup and proof](native-space.md), including one engine,
  private session/socket, per-installation identity and approved Google egress.
  A cloud browser unable to open VM localhost is a UI boundary, not a reason to
  replace the backend. A concrete host blocker stays a blocker; do not silently
  switch to an independent executor or ask AI to perform routine button refreshes.
- For assigned [Telegram notifications](muse-telegram.md), use the Private
  native engine after saving the device name. First enrollment enables
  Startup only. Enable upload alerts only when assigned. Keep connection
  material and controls outside every Space. Only the owner can read the
  [limited status summary](muse-telegram.md#read-status-in-the-yt-upload-space)
  in Private YT Upload. Preserve a prior disconnect.
- Keep accounts/project/channel/source, timezone and publication choices dynamic.
  Readiness tests do not authorize uploads, publication or source deletion. For
  assigned work follow [the upload workflow](upload-workflow.md) to receipt and
  eligible staging cleanup. A future YouTube publish time is distinct from when
  the VM starts uploading; save and verify the assigned time and timezone.

Independent-executor documents are legacy maintenance references only. Do not
follow them for new setup or as a fallback. Preserve data on an existing legacy
instance until its migration is assigned; keeping old data is not creating a
second execution route on a new instance. Routine Muse operation does not grant
permission to edit/push application or skill source.

## Preserve the product; adapt the host integration

1. Follow the user's current instruction and saved explicit choices. Accounts,
   project IDs, channels, sources, publication policy and cleanup are private
   instance data. A pilot, screenshot or newly introduced default cannot replace
   those choices. Preserve the chosen execution mode and existing artifact/job
   identities; reconnect or migrate only when assigned or actually required.
2. The assigned current YtFusion source and maintained feature contracts define
   observable workflow, settings, statuses, cache/request boundaries and UI.
   Read relevant final renderers, handlers and helpers, including overrides.
   Screenshots illustrate states; they do not override newer source or establish
   live data. Resolve a source/guide mismatch against the target implementation
   and record it for the maintainer instead of inventing a third behavior.
3. Choose supported connectors, transport, storage and host bindings freely
   within the assignment. This does not authorize a different operator flow,
   changed defaults, extra Google scans, an independent queue or a new visual
   design. Reuse current native styles/component structure. Use the existing
   callable native helpers for identity, state transitions, duplicate admission
   and receipts; a prose description is not a substitute for calling that code.
   Keep host adaptation at connector I/O, credential references, durable storage,
   task dispatch and rendering boundaries. If coupling prevents direct reuse,
   identify that specific boundary before implementing an equivalent; do not
   independently redesign the surrounding workflow. For native execution with
   Space, use [the private native bridge](native-space.md): the real native
   service owns operational state and routines call its APIs directly. Do not
   import `src/app.py` as a helper library or copy Private engines into this
   skill repo. An explicitly independent `agent_executor` is a separate route;
   preserve it until migration is assigned. Reuse the maintained adapter before
   creating another implementation of the same workflow.
4. A host limitation needs evidence from its current supported interface and a
   specific missing or failed capability. Keep working portions and expose the actual supported
   alternative from the feature guide. Record the difference privately and
   describe its user-visible effect. If a required behavior remains missing,
   report that portion as incomplete; a silent simplification is not parity.
   Ask only when the alternative materially changes the assigned outcome or
   needs new access. Ordinary authorized preparation and bounded recovery proceed
   without repeated permission questions; host approval requirements still apply.
5. Enforce identities, revisions, receipt/duplicate checks, validation and action
   authorization in the real backend/adapter at the action boundary. Disabled
   frontend buttons and assignment notes are not enforcement. Keep one durable
   authority or an identity-checked versioned bridge. Do not reconstruct rows,
   jobs or receipts from chat summaries when structured source results exist.
   Transfer parsed structured payloads through supported actions; validate schema,
   retained identity, row/series counts and a canonical payload digest on durable
   readback. A checksum of the source file alone does not validate the committed
   action payload. Never retype long arrays, fill omitted values from memory or
   use a new import timestamp to hide partial evidence.
6. Keep setup, UI work and reporting within their assigned access scope. Full
   Muse onboarding includes earnings/RPM access in its first combined channel
   consent as specified in [onboarding](muse-onboarding.md#google-project-branding-and-publication);
   grants still follow the host's actual consent requirements. A routine UI/report
   update does not add grants. Upload, publication, source deletion, billing,
   recurring work and source/skill pushes require their own assignment.
   Preserve already-authorized scopes. Use disposable fixtures for transfer and
   destructive failure paths unless live execution was separately assigned.

## Required acceptance for the changed portion

Give the host one bounded implementation brief: concrete gaps, native entry
points, allowed adaptations/side effects, preserved state and completion checks.
Let it finish independent authorized steps without a new chat message for each
one. Ask for an intermediate checkpoint only at a concrete blocker or a change
that affects correctness; do not repeatedly restate the same brief or expand
the acceptance boundary while it is working. Review the returned evidence before
assigning the next stage. A large context is useful when it removes ambiguity,
not when it repeats the entire pilot history.

Use existing checks and saved evidence where still applicable. Test the deployed
path that the user will actually invoke, not only an isolated replacement helper.

| Assigned portion | Evidence required before calling that portion complete |
| --- | --- |
| Visual workspace/dashboard | Current source styles, theme and final component structure are actual builder inputs. Compare like states at equal desktop/narrow viewports: typography, geometry, navigation, usable list/plot area and Privacy. Keep Upload Queues → Drive Inbox → History; Server Files belongs before History only when supported. Preserve the saved Drive email/folder and channel/project distinctions. |
| Refresh action | Click the real control once; follow its scoped request/task through actual collection, validated durable commit and readback to the same already-open viewer. Task acknowledgement is not running; task done alone is not successful collection. Source success dates come from collection, not dispatch/import/view clocks. Verify duplicate clicks share the in-flight request and failures retain the last success. |
| Queue/executor connection | A held job survives reload and the actual adapter reads that exact ID, revision, settings and dates. Verify supported claim/control semantics with isolated transport and unchanged production authorization. Prepared and worker-accepted Queued remain distinct. Export/dry-run alone proves preparation, not an operational queue. |
| Native Space integration | A fresh real viewer reads the native service and its controls work without AI dispatch. Verify iframe/mount/transport and session recovery, not only direct action invocation. Native confirmations must actually ask and respect the answer; a sandbox silently cancelling them is an incomplete action, not safe parity. Keep binary assets on a bounded authenticated host path. |
| Assigned Private notifications | Read back the native connection and separate Startup and YT Upload choices. Report actual delivery only with corresponding native confirmation. An unassigned notification setup does not block other work. |
| Connections Space | Inventory matches that same native installation. An explicit synthetic export reaches the owner's browser with the intended filename/bytes through supported private download transport. Do not expose credentials or export a real grant just to test the download. Local inventory does not prove Google grant validity. |
| Authorized real upload | Persist YouTube acceptance before finishing. Verify the same video's settings, thumbnail/playlist, recognized Drive receipt readback and assigned cleanup. Resolve uncertain outcomes before another insert; finishing failure resumes that video. Unassigned live transfer stays untested. |

Refresh acceptance follows the feature's existing collection scope. Analytics
refreshes only the selected overview/report/group; Inbox reconciles source data,
receipts and Inbox/History projections. Pending-task status polling reads local
stored state and stops when the collection request settles; it does not permit
periodic Google polling. Quick Actions may continue observing its saved task
records while the viewer is open, because an outcome or owner action can arrive
after an SDK worker ends. Pause observation when hidden/unmounted and reconcile
on return. Emit changed records without replacing a typed reply or selection.
A visual-only assignment uses fixtures/cached data and reports live collection
as untested. Do not scan Drive or fetch optional reports just for screenshots.
Do not close the verification session while its refresh is pending and report
success; retain the request identity and resume verification or report pending.

## Owner input across Spaces

Use the [shared health panel](../assets/native-space-reference/health/README.md)
for native connection state across Spaces. Keep this distinct from individual
task outcomes. Continue a confirmed [sign-in request](muse-relogin.md) on the
same owner task. Give one immediate action and the required device. Preserve
existing replies while waiting. The viewer never receives a credential field.
Bind [the worker check](../assets/native-space-reference/health/work.ts) after
owner and task authorization on start and continuation. Preserve receipts.
Renewal on use and trusted restoration require separate confirmations. Neither
creates a scheduled task. Daily checks require explicit approval of recurrence,
quota and renewal scope.

The same distinction applies to Quick Actions, Upload, Connections and Analytics:
queued/running describe work, needs-action describes an unresolved owner step,
and success requires the feature's actual readback evidence. Missing data may be
a valid partial report; ask for input only when the saved assignment and native
state cannot resolve it. Keep status labels visible alongside semantic colors.

A clarification resumes the same owner-facing task/request and scope. A host
can start a bound continuation worker using the persisted authorized context.
Keep its worker ID internal and deduplicate the handoff. Use the public
`replyHandoff` (pending/accepted/failed, or null) for the current input request;
acknowledge only actual worker receipt. Pending locks repeat sends, failed
permits retry, and the adapter polls saved state through that transition. Present a native choice
or destination when the user must select a package, queue, channel or connection.
Revalidate IDs, revision and authorization on continuation. Do not turn a
read-only report/diagnosis into repair, refresh, publication or deletion just
because the owner replied. Upload uncertainty requires reconciling the existing
video/receipt before a retry. Analytics preserves per-group Load/Refresh, dates
and last successful data on error. Connection secrets stay in the approved
private flow, outside copied task context. See the app's
`docs/MUSE_QUICK_ACTIONS_ACTIVITY.md` for the audited action matrix and optional
reply/request fields. Rendering fixtures and actual continuation are separate
verification boundaries.

SDK lifecycle completion alone is not a task outcome. The bound worker must
persist its result or exact unresolved question on the original record before
finishing. A task still awaiting owner input stays needs-action even if the
report also says a diagnostic step succeeded. Prefer explicit structured outcome
state over keyword guesses. If a worker ends without an outcome, expose that
actual failure and a useful explanation; do not render a blank detail or invent
a successful result. Verify this with a real dispatch and continuation, beyond
simulated SDK fixtures.

## Completion record

Keep one concise private record for the changed components, with:

- assigned scope/mode, app and skill revisions, installed skill/discovery version;
- existing artifact identity, deployed adapter/collector entry point and revision;
- checks performed, fixture versus live evidence, request/commit identity and
  actual source success/cutoff dates where relevant;
- concrete host differences, pending tasks and unmet assigned requirements.

Report implemented, deployed and verified separately. An unchanged API value can
still be fresh when its real retrieval/commit is verified; a new clock alone is
not proof. Repo push, Publish Shared, installed discovery and migrated Muse
artifacts/workers are distinct outcomes. Mark an assigned portion complete only
when its relevant evidence passes; retain partial progress without claiming the
whole task is done. Name the tested operations and boundaries: cached Inbox,
Sync and charts do not certify Delete, queue execution or all Analytics tabs.
Preview/Cancel, an isolated confirmed worker and a real destructive operation
are different evidence; never roll them into a blanket “100% verified” label. Keep the user-facing report short and free of credentials.

Feature details: [onboarding](muse-onboarding.md), [native bridge](native-space.md),
[upload workflow](upload-workflow.md), [Upload Workspace](../../ytfusion-upload-workspace/SKILL.md)
and [Analytics](../../ytfusion-channel-analytics/SKILL.md).
