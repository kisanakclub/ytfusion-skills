# Native YtFusion behind a Muse Space

This is the required route for a new Muse operations instance, and the route for
an assigned legacy migration. Read the [architecture requirement](muse-contract.md#required-architecture-for-a-new-muse).
YtFusion runs in the VM; Space is its task UI. Chat is another entry
point to the same engine. Record `execution_mode: native_app` and the Space
identity privately. An existing explicit independent `agent_executor` assignment
is preserved until migration is assigned. Legacy executor documents are not
new-setup options or fallback implementations.

## One engine, two entry points

For the assigned **Connections** Space, reuse the native `/connections` page and
its [access check and download contract](connections.md). Offer a Google check
for one owner-selected saved row. Quick Actions reads only the recent counts
through the same installation. The existing private bridge must also
prove that an explicit file download reaches the user's browser. Local catalog
and build checks alone do not establish that host capability.

```text
Space controls ─┐
               ├─ supported private host bridge ─ native YtFusion ─ Drive/YouTube
Muse chat ──────┘
```

Native owns connections, package inventory, cached reports, queue identities,
timing, transfers, accepted video IDs, receipts, finishing and cleanup. Space
owns rendering and UI preferences. It must not keep a competing operational
queue, derive Ready/Uploaded from its own rules, or ask AI to transcribe results.
Routine buttons call native operations directly. AI remains useful for setup
and assigned tasks, without being required for each refresh or status read.

## Establish the supported connection first

1. Follow [setup](setup.md) or [maintenance](maintenance.md) for the existing
   native installation. Inspect active jobs and startup effects before starting
   or restarting it. Native lifespan includes sync, dispatch and cleanup; turning
   off a separate scheduler does not disable those workers. Keep existing held
   work held. Do not clear queues, forge auth or stub imports to obtain a proof.
2. Inspect the current Space SDK's typed privileged host contract. An action
   sandbox rejecting host imports is not proof that the host cannot run native.
   A cloud browser being unable to open VM localhost is a separate UI boundary.
   Use only host capabilities supported by that runtime.
3. Prove one small real round trip: Space action → privileged bridge → native
   `/ping`, then an authenticated local read such as
   `/api/hds/yt_upload/parallel_settings`. Anonymous access to the protected route
   must still fail. Read twice from the same native instance; a host-only curl,
   exported fixture or build success does not establish the Space connection.
   Before building the full workspace, also prove an assigned, bounded Google
   read through that deployed action and native engine once a connection exists.
   A successful local/cache read alone cannot establish fresh Sync/Refresh.
   Distinguish host proxy rejection, Google permissions and API-disabled errors;
   preserve valid connections rather than repeating OAuth for a host failure.
4. Keep native authentication on the host. Use normal login/session handling,
   owner-only secret files and bounded requests. Map operation names to fixed
   endpoints/methods and validated inputs. Do not accept arbitrary commands,
   URLs, paths, headers or cookies from a browser action.

The real viewer can run its document at a `blob:` URL while a builder preview
uses HTTP. A relative native API URL cannot be resolved against that blob URL.
Parse allowlisted native paths/queries against a fixed synthetic HTTP base,
then invoke the private native operation; never send a request to that base.
Preserve the SDK's own action transport and reject unmapped native requests
instead of letting them fall through to Space routes. Verify this boundary in
an actual fresh blob viewer, including thumbnail and event/status paths.

A managed VM replacement can regenerate `/etc/machine-id` while preserving the
application disk. Native then correctly invalidates its old physical-device
registration. For an assigned persistent Linux installation, follow the app's
`docs/setup/MANAGED_VM_IDENTITY.md`: provision its own private
`secrets/managed_vm_identity.json` once, then opt its launcher into
`YTFUSION_HOST_IDENTITY=managed-vm`. Never copy another instance's identity,
forge `/etc/machine-id`, or re-join Drive automatically on each reboot. Missing
identity fails closed. Activation changes execution ownership once; inspect
held work and use native workspace verification, without importing another
device's journal. Ordinary Mac/VPS identity remains physical. This option does
not provide service uptime: verify supported startup/reconnection and persistent
disk separately before promising unattended scheduling.

Give each Muse installation a recognizable shared device name, `Muse · <assigned
Muse account name>`, through the authenticated native
`GET/POST /api/hds/yt_upload/device_profile`. Preserve the current optional
address. This supported rename changes display metadata only; preserve device
ID, managed identity, registration and queues. Use the assigned account name,
not the generic VM hostname or a channel/Drive account which may change.
Publish the name through the existing device-activity sync and verify it in a
peer's Drive Inbox after its next status sync. Native uses this name for local
and remote queue destinations. Do not overlay a name in Space-only data.

If this runtime needs an agent execution context to start its native service,
use its documented agent-task API for cold recovery only. The deployed Muse
runtime supports `ctx.agent.spawnTask` for this purpose: one fixed bootstrap
task per installation, coalesced across Spaces using shared host state. Normal
healthy controls still call native directly without AI. Keep command, paths,
message and allowed startup scope in reviewed host code, never browser input.
An accepted task is not Ready: require the identified engine, valid supervisor
and authenticated native read. Inspect native jobs read-only before startup;
missing/unknown inspection blocks instead of assuming idle. Never replay an
upload or other mutation automatically after recovery. A Space interaction can
wake this path; it does not run while the VM sleeps or promise 24/7 uptime.

After the native device name is saved, follow
[Telegram for Private Muse](muse-telegram.md) if assigned. Check the same
managed runtime and its proxy context. Preserve a previous disconnect, disabled
settings and any outbox. First enrollment enables Startup only. Confirm the owner
approves sharing the device, OS and available public IP before pairing. For
separately authorized YT Upload notifications, follow the host-side procedure
in that guide and read back both switches. Leave unassigned choices intact.
Keep the token, destination, pairing files and notification controls outside
all Spaces, bootstrap messages and artifacts. Shared skips this step.

Only a real native launch, including a cold recovery, can trigger automatic
Startup. Opening a healthy Space, polling or refreshing must never send it.
An install on a running engine waits for the next full launch. Report
configuration and confirmed delivery separately. Do not send a sample, add
a bot worker, restart for a message or submit an upload for setup verification.

A December 2026 instance proved a private Unix domain socket connection:
Uvicorn `--uds` and privileged Node `http.request({socketPath, path, ...})`, with
an owner-only directory (0700), socket (0600) and normal native session auth.
Its privileged HTTP calls inherited an egress proxy and failed before reaching
loopback. This is evidence from one runtime, not a universal platform guarantee.
Keep network/egress protections unchanged; never route prohibited network access
through IPC. Where host policy explicitly disallows IPC, report that constraint
instead of circumventing it. Do not expose a public endpoint or tunnel merely
to display a Space.

Google OAuth grants and the host's outbound-network approvals are separate.
A healthy native socket can still have a Google report waiting for a Muse
HTTPS approval. Check the existing pending approval before issuing another
refresh or treating a loading report as corrupt cache. Some hosts ask again
for each connection when permission is single-use. During assigned first-run
setup, explain that behavior and obtain the user's network-permission choice
for the exact required API hosts together, subject to host confirmation rules.
Persistent permission must be explicitly approved with its domain/subdomain
and future-task scope; never silently select Always allow, disable network
protections, or retry requests until a prompt disappears. Single-use access is
still a supported choice and does not imply a broader OAuth grant.

Verify Google access from the deployed Space action as well as the agent shell.
Their host-issued proxy contexts can differ: a working shell request does not
prove the service launched by a Space has working egress. Preserve the runtime's
declared capabilities and supported proxy environment propagation; do not embed
proxy credentials in an artifact/export, bypass the proxy or disable TLS checks.
If the host cannot give the persistent native engine supported Google egress,
stop at that concrete boundary. Do not cycle through daemon/spawn variants or
describe cache-only revival as an operational upload/report service. Record the
supported cached portion and unresolved fresh operations; a different execution
mode or external backend is a user decision, not a silent fallback.

## Reuse the actual product

Start with the maintained [reference adapters](../assets/native-space-reference/README.md)
and their [readiness limits](../assets/native-space-reference/STATUS.md) instead
of rewriting the transport/mount. They contain no generated native assets or
account data. Configure their host paths and current SDK wiring on the assigned
instance; this reference kit is not a turnkey installer or proof of cold-start
Google access on every host.

- Call native APIs/controllers. Long transfers belong to native durable jobs;
  actions submit/control briefly and read their persisted progress. Closing
  Space or ending an AI turn must not own the transfer lifetime.
  A synchronous report can also outlast a Space action's budget. Use the host's
  supported submit/status transport, coalesce the same operation, and poll only
  that local operation until terminal. A timed-out action does not prove native
  failed or cancelled: check its final result/committed cache before resubmitting.
  Show native source timestamps, not the time a cached response was displayed.
- Reuse the assigned source's real templates, styles, renderers and pure helpers
  through the host's supported build/mount mechanism. Keep a source revision and
  deterministic asset provenance. Do not hand-port business rules to TypeScript
  or store a second stylesheet in this skill package. If coupling requires a
  small source extraction, identify it for the source maintainer before creating
  an equivalent implementation. Do not claim unsupported embedding capability.
- Verify controls in the actual deployed viewer, not only direct action calls
  or a builder's HTTP preview. A Space can execute native scripts and direct
  listeners while leaving HTML `onclick`/`onchange` handlers inert, including
  handlers in dynamically rendered rows and dialogs appended outside the mount
  subtree. Adapt event registration
  through the supported mount/compiler, preserving the original native handler,
  arguments, `this`, cancellation and exactly-once behavior. Do not enable unsafe
  inline execution, relax CSP/sandbox policy or recreate controller logic to make
  a tab appear functional. Check navigation, a local filter and an inert dialog's
  open/Cancel path before accepting the integration.
- A native browser dialog can be blocked inside a Space iframe. Preserve the
  decision through a supported async host modal and minimal native dialog hook;
  never auto-accept or treat silent cancellation as a working action. Closing
  or failing a confirmation keeps the action unsubmitted. Preserve prompts and
  alerts too. Test the actual viewer's Cancel/Continue path with inert input.
  Check the native dialogs appended to `document.body`, not only elements under
  the mount root: root-scoped theme variables do not inherit into those dialogs,
  and the host CSS reset can change dialog placement. Preserve native stylesheet
  rules, readable opaque surfaces, bounded scrolling and backdrop in both plan
  and error states. Verify Preview → Cancel in the real viewer; a working Inbox
  does not establish deletion/confirmation parity. Test the confirmed worker
  path with disposable isolated I/O unless a real deletion was assigned.
  Use the maintained native-call action and connector error boundaries: argument
  failures return a concrete 400, transport/dispatch failures a concrete 502,
  and native response bodies normally pass through unchanged. For the
  [Telegram reads](../assets/native-space-reference/yt-upload/README.md#private-telegram-status),
  return only fields filtered on the host, including on errors. A lost dispatch response
  does not establish that a mutation never ran; do not automatically replay it.
  Analytics and Upload both use this contract. Only a missing/refused socket
  (ENOENT/ECONNREFUSED) proves the cold path: a reset or timeout before response
  headers can follow an accepted write and must not trigger bootstrap or replay.
- Carry binary assets through a bounded authenticated bridge using the host's
  supported byte/blob route. Keep paths constrained to native asset operations,
  revoke temporary object URLs and keep session/Google credentials on the host.
  A missing thumbnail is a visible limitation, not proof of complete UI reuse.
- Upload follows the native VPS flow: Upload Queues → Drive Inbox → supported
  Server Files → YouTube History. [Build and check the Upload Space](#build-and-check-the-upload-space)
  and follow [Upload Workspace](../../ytfusion-upload-workspace/SKILL.md)
  for behavior and visual references. Inventory, receipt and peer evidence use
  the native projector for rows, counts, filters, selection and admission.
- Analytics uses native Statistics/Insights/Content/Publishing caches and
  handlers. Follow [Analytics](../../ytfusion-channel-analytics/SKILL.md) and the
  source's product principles: basic overview stays light; optional groups have
  their own Load/Refresh; browsing and filters do not collect every report.
- Native handles upload defaults, review, receipt validation and cleanup through
  [the workflow contract](upload-workflow.md). A pilot's private visibility is
  instance data, not the default product mode. Account, channel, workspace and
  project choices are dynamic private configuration, never skill constants.

## Build and check the Upload Space

1. Match the private runtime's installed UI to its assigned canonical source
   commit. Use the [Upload extraction procedure](../assets/native-space-reference/yt-upload/README.md#extract-and-verify-the-upload-assets)
   from the matching installed kit. Verify the generated manifest and mount
   inputs in a fresh directory before replacing any deployed bundle. If the
   template guard fails, check the source and installed skill revisions, then
   report any remaining mismatch to the maintainer. Preserve the working Space
   and continue independent setup. Never remove the guard or reuse stale assets.
2. Apply the [required recovery overlay](../assets/native-space-reference/cold-bootstrap/README.md)
   to the fixed connector, actions and mount. Preserve preferences, the shared
   recovery claim and the original Space identity on updates. Typecheck and
   build the consumer. Verify the deployed action can read `publications` with
   `{"pairs":[]}`, HTTP 200 and `google_requests: 0`. On Private, bind and
   verify the [owner-only Telegram summary](../assets/native-space-reference/yt-upload/README.md#private-telegram-status).
   Use fixtures to check unauthorized reads stop before native dispatch.
   Keep Telegram setup, tokens and notification controls off the viewer.
   Omit Telegram on Shared.
3. Compare the [native reference states](../../ytfusion-upload-workspace/references/ui-reference.md)
   at desktop and narrow widths. Check the device header and compact Sync
   status, queue navigation and a working menu. Use isolated examples for
   **Prepared**, **Queued** and **Completed**. Expand Completed to verify one
   count and each video's result. **Scheduled** is future, **Scheduled for**
   retains elapsed WIB time, and **Uploaded** alone gives no visibility.
   Follow the [result rules](yt-upload.md#read-completion-and-publication-separately).
4. Open the deployed viewer afresh. Verify actual saved data, native controls,
   and one assigned **Sync status** through durable readback in that same
   viewer. A cache read or synthetic example cannot prove fresh collection.
   Keep fixture data out of production. Record tested states and any missing
   live evidence separately.

## Safely restart the same installation

Inspect native queues, active work and unresolved attempts first; use authorized
native Stop/Resume and wait for idle. Identify the actual supervisor and engine
owning this installation's socket, not just a pidfile or every process named
uvicorn. The maintained supervisor forwards TERM to its own child and waits.
Stop that supervisor normally, then verify both processes/socket are down before
starting a replacement from the supported agent execution context. If an older
supervisor was killed and left an orphan engine, verify ownership and idle again
before stopping only that engine. Never delete a lock to start a second one.

Verify one supervisor/engine, normal session auth, the instance's managed identity
and host trust/framing configuration on the engine. After VM replacement or an
unknown process lineage, ping/auth alone does not establish Google egress: prove
one assigned bounded Google read through native before execution, or restore the
known supervisor from the approved agent context while idle. Preserve TLS/proxy
protections; do not try detached daemon variants to bypass a host boundary.

## Routine availability and recovery

Install the [service panel, private checks and daily runner](../assets/native-space-reference/health/README.md)
on the same managed VM as the supervisor. Use [Sign in again](muse-relogin.md)
for confirmed native authentication loss. Preserve the existing first-login
procedure and any intentional owner pause. A scheduled check and the
on-demand recovery below share one claim.

Check the existing engine locally when a native-backed Space opens or becomes
visible again, before an accepted Quick Actions worker uses native, and before a
bound continuation resumes. Reuse the connector's lightweight health/session
check and shared bootstrap state. Task history and reply receipts remain readable
from durable Space state while native is unavailable. A native outage must not
turn an accepted task into successful completion.

Use the maintained supervisor for an engine crash in the same boot. When the
supervisor is absent after a cold start or VM replacement, use the existing
claim-scoped bootstrap path above. Upload, Analytics, Connections and Quick
Actions must refer to the same installation and shared recovery state.
For Connections and Quick Actions bind the [fixed health source](../assets/native-space-reference/health/native-host.mjs)
(`manual`) in the claim and dispatch. Check the adapter against the real helper
on disposable state before publishing, including upgrades from older builds.
Reuse the verified recovery bridge. If another Space has no wired recovery
operation, expose that concrete gap instead of creating another launcher. Check
the saved assignment for an intentional owner stop before attempting recovery.
Preserve active-work inspection, session checks and the instance's managed ID.

While recovery is in flight, show a compact service notice with the latest
checked time and keep task outcome separate. Use messages such as "YtFusion is
restarting; this task is waiting" and, on a blocked recovery, the concrete reason
and next step. Ready requires the local authenticated read and identified
supervisor/engine, not bootstrap task acceptance. An authentication rejection
uses normal session recovery; a reset/timeout requires reconciling the original
request. Neither proves a cold socket. Resume a bounded read after Ready; inspect
the existing native receipt/job before retrying a mutation or refresh.

A visible viewer may check local service status at a bounded cadence, coalesced
with its existing polling. Pause checks when hidden/unmounted and reconcile on
return. Keep one recovery claim across Spaces rather than spawning a worker on
every poll. Local health/status checks do not refresh Google reports or rescan
Drive. After a new process lineage, validate egress with the next assigned
bounded Google operation; do not add Google calls to routine health polling.

For an explicitly requested background check while Space is closed, use only the
host's supported scheduler, agree the cadence/cost, and reuse this same guarded
recovery path. Record its wakeup and observed behavior separately from on-demand
recovery. A scheduled agent check does not guarantee uptime while a VM sleeps.

Setup acceptance records the health/recovery path wired to each deployed Space.
At an idle authorized instance, verify an existing controlled engine stop and a
real Space reconnect, then confirm one engine/supervisor and preserved jobs.
Reuse earlier evidence when the path has not changed. A boot/replacement that
has not been observed remains unverified. If recovery blocks or the initial
worker exits without its own outcome, report that gap on the original task.

## Preserve existing state during a migration

Reuse authorized connections through supported native imports without repeating
GCP setup. Never copy another device's runtime identity. Preserve the old Space,
held jobs, settings, history, snapshots and credentials privately until their
native mapping is verified. Reconcile exact package/channel/job revisions;
backup data is not a second live authority. Migration alone does not authorize
submission or execution. When a later upload assignment selects a legacy held
intent, verify its exact package/revision and reconcile native jobs, receipts
and YouTube acceptance. If none exists, submit once through native, initially
paused when review is needed, and bind the old annotation to the returned job ID.
Read back settings before authorized Resume. A Space annotation is not another
queue; timeout recovery follows [native admission](yt-upload.md#native-api-operation-and-ambiguous-submission).

When replacing an independent executor, compare its actual grant with the native
connection before prescribing reauthentication: verified channel/account, OAuth
client/project, granted scopes and refresh capability. Follow
[Accounts](accounts.md) for private backed-up atomic transfer through the native
loader when an existing sufficient grant matches. Do not silently lose monetary
access or copy old report figures as a substitute. Saved channel email comes
from verified account metadata, not the GCP project owner's address.

Connecting native Drive may enable background native work. Inspect real pending
queues, cleanup and workspace registration before activation. Do not initialize
or migrate a shared workspace, change its marker or start pending work merely to
make onboarding pass. Keep unsupported or unresolved work held and explain the
specific remaining action.

## Verify and record the deployed path

Use one bounded brief per meaningful integration stage and review its result:

| Outcome | Evidence |
| --- | --- |
| Bridge | Actual deployed action result, same native instance, protected auth |
| Upload workspace | Live native reads; exact held identity/settings persist; real button commits and updates the open viewer |
| Queue/execution | Native controller plus bridge tested with isolated I/O; native durable ownership/control preserved |
| Analytics | Native cache/read and assigned scoped refresh return to the same Space; no shadow collector or eager optional queries |
| Recovery | Existing native service restarts safely; Space reconnects to retained jobs/cache instead of creating a second engine |
| Separately assigned first upload | Native attempt recorded, same video settings/publishAt verified, shared Drive receipt read back, and selected VM cleanup physically verified; processing/publication reported separately |

Keep live upload, Drive mutation and cleanup checks separately authorized.
Read-only transport proof does not prove media transfer. A deployed action proof
can pass while a broader artifact audit has an unrelated failure; record both
precisely without hiding either or expanding into unrelated fixes.

Record actual source/skill revisions, installed discovery, Space identity,
bridge entry points, native process/service and unfinished checks privately.
An instance-local adapter is not a reusable installer: before claiming first-run
setup repeatable, identify the maintained adapter/build inputs available to a
new instance and verify that route without pilot-specific paths or accounts.
