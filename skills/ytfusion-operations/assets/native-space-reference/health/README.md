# YtFusion System Status and session renewal in Muse

Use this kit with the existing [native setup](../../../references/native-space.md)
and [cold-start overlay](../cold-bootstrap/README.md). Keep one installation,
one private session jar, one task per interruption and at most one daily
schedule per owner and installation. Routine use works with the schedule off.

## What the owner sees

Open **Quick Actions → System Status** on the intended Muse account. Use
**Check now** for a fresh service and sign-in check. Expand **Sign-in &
session** to inspect renewal choices and timestamps. The side
panel shows **Session flow** when available. Switch to **Connection map**
or close the session section to return to the device and account diagram.
**Advanced settings** shows the daily schedule and its available run history.
Use the [Setup Assistant](../../../references/muse-onboarding.md#setup-assistant)
to review the existing setup checkpoint. The compact YtFusion row in YT Upload,
Channel Analytics and Connections shows the observation age and a refresh
icon. Expand it for **Check now** and the full result. It checks the
local service without launching it, extending the session or contacting Google.
On entering a Space, the ordinary authorized recovery path may also restore
a cold service.

| Status or action | What to do |
| --- | --- |
| Connected | Check the age beside the latest result. Expand for the exact time and any scheduled run. |
| Last connected / Check required | The last successful check is at least five minutes old, or the reported session deadline passed. Use **Check now**. |
| Checking… / Status unavailable | Wait for confirmation or retry the passive check. A timeout alone cannot establish a sign-out. |
| Connecting… | Wait for the same recovery. Keep the existing task. |
| Paused | Respect the owner's pause. Resume only when requested. |
| Service offline / Needs attention | Follow the specific message. Check the service and unfinished jobs without replaying the original operation. |
| Sign in required | Choose **Sign in again** and follow [the existing task](../../../references/muse-relogin.md). If a Mac step is needed, open Muse Desktop on the same account. |
| Renew on use | With approval, keep a valid session current when opening a Space or resuming authorized work. This creates no schedule and does nothing while unused. |
| Trust this Muse | Approve restoration of a genuinely expired session only on this installation, up to the existing on-use deadline. Turn off to retire recovery and keep the current session. |
| Copy session request | If direct permission controls are unavailable, copy the request to review the session options in the same private Muse account. |
| Copy sign-in request | When guided sign-in cannot start directly, ask the same private Muse account to resume the existing sign-in task. |
| Copy setup request | For older installations with no outstanding task or step, expand **Setup Assistant → Setup history** to request a read-only review. Use **Installation** to check confirmed versions. Return to an active task to continue setup. |
| Approval needed | Reauthorize the current valid session or disable its renewal mode. A saved daily task can still consume quota while renewal is inactive. |
| Schedule missing | Use **Revoke renewal** to clear the remaining policy or enable the schedule again with approval. |
| Daily check · Not verified | Check the owner's existing schedule in Muse. The Space cannot verify it. Never infer an Off state or create a duplicate. A host without scheduling can still offer independent on-use renewal. |

The actions **Renew on use**, **Trust this Muse** and **Set up daily check**
open a confirmation. Use **Turn off renewal**, **Turn off recovery** or
**Stop daily check** to review the corresponding change. Keep the last verified
state until the host confirms the new state.

Copying a request never sends it, starts a task, approves a change or confirms
success. Verify the result in **System Status** after the owner responds.
Renewal, trusted recovery and scheduling are optional. Skipping these choices
does not block ordinary work or lower the setup verification score.

**Add channel → Check Mac** tests the paired device on demand. A missing or
offline Desktop, disabled Computer Control, and unavailable private transfer
need different owner actions. Keep the form and task open. Ordinary use of
saved connections can continue in a browser. An expired Muse account session
requires Muse sign-in. A rejected Google grant requires the relevant Google
connection procedure. Neither is fixed by renewing YtFusion.

[Desktop System Status](../../muse-system-1180.png) · [Mobile System Status](../../muse-system-390.png) ·
[Desktop consent](../../muse-health-desktop.png) · [Daily check history](../../muse-system-daily.png) · [Mobile recovery](../../muse-health-mobile.png).
[Trust confirmation](../../muse-trust-1180.png) · [Private operator fallback](../../muse-operator-390.png) ·
[Recent account checks](../../muse-status-access.png) · [Existing installation](../../muse-existing.png) ·
[Optional history review](../../muse-setup-history.png).
Synthetic captures come from `tests/preview_muse_health.py`. The existing
installation, optional history review and private operator fallback use
YtFusion `8464adc84704e6cc9295c2496f6022e536cc6646` and template SHA-256
`be089f2b8fb2598a94621ce93f63e0b4ccbb12b3187e7d5e9dcf9eed8b686900`.
The unchanged examples use `6c1914fa8e40cfa838495178ab6c1e30eb8cb577` and
template SHA-256 `a7b74de14481c4b1820c18ffaa47ce07746f2eca37d250ae638c16cd460198e0`.
The example progress and schedule are fixture values. Verify each live owner
independently.

## Install on the assigned managed Linux VM

- Start with [first native login](../../../references/muse-onboarding.md#first-native-login-on-a-fresh-private-muse-vm)
  on a fresh Private VM. Preserve the working runtime and login policy on updates.
  Verify the saved managed identity, named device, assistant owner, collection
  and absence of conflicting work before activating new lifecycle code.
- Install [native_health.py](../host/native_health.py),
  [daily_health.py](../host/daily_health.py), the matching
  [claim helper](../host/bootstrap-claim.py), [bootstrap](../host/bootstrap-native.sh)
  and [supervisor](../host/supervise-native.sh) in the existing owner-only
  state directory (0700). Use the reviewed [login helper](../../../scripts/muse_relogin.py)
  on eligible Private installations. Resolve the kit placeholders to the active
  runtime and its existing paths. Keep scripts owner-controlled, the supervisor
  executable, and the native Netscape jar `cookies.txt` private (0600).
  Preserve `health-policy.json`, `native-health.stopped`, all jobs and identities.
  Never move the jar or policy between machines.
- This probe requires Linux peer credentials and readable process identity for
  the assigned supervisor and its Uvicorn child. Check the owner-only
  `native.sock` and existing `supervisor.pid`. Verify local ping, anonymous 401
  and authenticated 200. A missing peer capability, ambiguous process, timeout
  or stale work record must stay unconfirmed. Do not loosen the probe.
- In the following commands `APP`, `STATE` and `COLLECTION` come from that
  assignment. Only the private host runs them. Check first and after each
  change. Do not use a live login or create a schedule for testing.

```sh
"$APP/venv/bin/python" -I "$STATE/native_health.py" check
```

`use` is for entering a Space or resuming an authorized task. With explicit
approval, `enable-use` allows renewal only on use. The private daily adapter
authorizes renewal on use or a scheduled check. These are alternative modes.
The default is off. The old direct `enable-daily` command is no longer accepted.
Before switching modes, turn off the previous mode and confirm the change.
The daily adapter uses `disable-daily` so it can never revoke a new on-use
policy. The operator-only `disable` revokes renewal and retires any pending daily
startup. For daily mode also cancel the scheduler entry as described below. The independent
`stop` marker prevents new automatic starts without interrupting a live job.
`resume` clears that pause only. These are trusted operator operations,
never raw command names supplied by a viewer.

A renewal must come from the normal authenticated response, pass another
authenticated check and match the original installation, policy and jar under
lock. It does not change application session lifetime. Successful renewals
are throttled to 23 hours to tolerate drift in daily runs. Approval expires
after 90 days even when renewals succeed. A changed login needs new approval.
Never auto-login with a password, synthesize cookies or modify auth settings.
The Private supervisor exports `YTFUSION_MUSE_STATE` pointing to its existing
0700 state directory. Preserve that launcher and use the assigned Unix socket.
The lightweight authenticated probe uses `GET /api/test`. Confirm anonymous 401
and signed 200 independently. A verified server timestamp takes precedence over
a legacy cookie jar. Never use a guessed expiry as proof of a successful renewal.
Keep renewal errors visible until a verified renewal, revocation or new login.

## Bind supported private actions

The scaffold's SDK and scheduling capabilities vary. These are local adapter
interfaces. Supply callbacks from the target's supported owner-only host.
Keep privileged handlers outside the browser bundle. Fail closed if the host
cannot establish the current owner, assignment or capability.

```js
// Private, per authenticated assignment. No client controls these paths.
const native = bindNativeHealth(assignedPython, assignedStateDir);
const onUse = await bindOwnerConsent({
  python: assignedPython, stateDir: assignedStateDir, ownerId, installationId,
  deviceLabel, requireOwner, requestOwnerDecision,
});
const daily = scheduler && {
  exclusive: createPolicyLock(assignedPython, assignedStateDir),
  requireApproval, readSchedule, setScheduled,
  readPolicy: native.readPolicy, setPolicy: native.setPolicy,
};
const actions = createMuseHealth({
  requireOwner, check: native.check, use: native.use,
  recoverCold, beginSignIn, checkDesktop, onUse,
  readSchedule: canReadSchedule ? readSchedule : undefined,
  configureSchedule: daily ? enabled => configureDaily(daily, enabled) : undefined,
});
```

Use [native-host.mjs](native-host.mjs), [owner-consent.mjs](owner-consent.mjs),
[bridge.ts](bridge.ts) and
[schedule.ts](schedule.ts). Bind only the returned supported actions through
the existing private transport. Omit unsupported optional callbacks. Have
`requireOwner` reject unauthorized viewers on every invocation. Use the same
private claim for `recoverCold` and all other native operations. Never spawn
a second launcher.

For Quick Actions and Connections, import `HEALTH_BOOTSTRAP_SOURCE` from
[`native-host.mjs`](native-host.mjs) in the privileged adapter. Use its fixed
value `manual` for both `bootstrap-claim.py claim manual` and the winning
task's `bootstrap-native.sh manual <claim_id>`. Keep the source fixed on
the host. A display name or Space slug such as `muse-quick-actions` is
rejected as `bad_source`. Upload and Analytics keep their dedicated sources.
Follow the [shared startup rules](../cold-bootstrap/README.md#coordination-and-completion).
Verify the actual adapter with a disposable state directory and a stub
dispatcher. A passive check must dispatch nothing. Two simultaneous cold
opens must share one claim. A stopped installation must stay paused.
An already running VM cannot establish cold-start coverage.

`beginSignIn` opens or resumes **one** fixed login task
on the assigned owner and installation using [Sign in again](../../../references/muse-relogin.md).
Do not accept a target, command, password, path or arbitrary prompt from the
browser. Keep terminal steps and transfer receipts private. Recheck the
session on completion. `checkDesktop` reads the paired device and returns
only boolean `online`, `control` and `transfer` or unknown.

On Quick Actions, call `installMuseHealth(page, api)` from [mount.ts](mount.ts)
on the connected `#museQuickActions` before the native script. Also bind
`installMuseSetup(page, api)` from [setup.ts](setup.ts) for the
[Setup Assistant](../../../references/muse-onboarding.md#setup-assistant).
Keep the two disposers together. The template already includes the panel.
Bind the optional owner-only [connection summary](../connections/README.md)
to `installMuseSetup` alongside `getMuseSetup`. Its local counts provide recent
evidence for the map. Open **Connections** to explicitly verify one saved
channel or Drive workspace. A setup checkpoint does not verify a Google grant.
In the other three Spaces use one empty connected
sibling slot outside any region replaced by native refresh. Extract the same
card from the assigned source commit and verify both hashes in `health-ui.json`.
Use the same installation time zone on all four Spaces. Set `page.museTimeZone`
on Quick Actions and `slot.museTimeZone` on each sibling before mounting the
card (for example, `Asia/Jakarta` for WIB). Without a valid installation
zone, session timestamps use the viewer's zone. Keep the scheduler zone for
scheduled checks. Verify **Last checked** and **On-use renewal until** against
the same instant, including a date change at midnight. Keep stored timestamps
and renewal deadlines unchanged.
Bind the optional viewer method `api.openMuseSystemStatus()` only for a
verified destination on the same account and installation. It takes no URL
or parameters. Without it, keep the directions to Quick Actions visible.

```sh
python3 "$KIT/health/extract_ui.py" "$SOURCE_REPO" "$FULL_COMMIT" "$OUTPUT_DIR"
```

```js
slot.museTimeZone = installationTimeZone; // Same assigned zone as Quick Actions.
const dispose = installMuseHealth(slot, api);
mountHealthCard(slot);  // from the generated health-ui.mjs
// During unmount call dispose() and remove the slot.
```

Use a typed viewer client for `api`. Preserve the `muse-health-check` events
in the Upload and Analytics overlays and Connections transport. They request
a passive check after a native rejection. Opening or returning to a visible
Space coalesces checks. A fresh passive result can be reused for up to one
minute on return while renewal is off and the session has time left. Keep
approved renewal and recovery on use. Only an in-progress recovery gets
bounded polling. The native card ages the displayed result locally, then
requests one passive check at the reported expiry while visible. No timer
starts an agent or refreshes Google. The mount emits `muse-health-checking`
and `muse-health-update` for a bounded read, and `muse-health-dispose` for
timer cleanup. Timed-out reads cannot restore an older green result.
On unmount or owner change dispose the old adapter and remove the old panel.
For Quick Actions workers and continuations perform the same authorized check
before native work. Preserve queued receipts. Never resend an uncertain write.

For the host worker use [work.ts](work.ts) in all four Spaces. Bind once
per owner and installation. Await this hook once at authorized task start or
continuation, after checking the task and owner and before calling native code.

```ts
const beforeMuseWork = createBeforeMuseWork({requireOwner, check: native.check, use: native.use});
await beforeMuseWork();
```

On failure preserve the same task and use its existing recovery or sign-in
flow. The hook performs no work replay, cold dispatch, scheduled wakeup or
provider call. Do not attach it to passive polls or history views. The viewer
can complete one pending use when a cold service becomes ready or requires
a previously approved trusted restore. A passive **Check now** grants nothing.

## Owner decisions without a recurring agent

An existing trusted private approval surface can support direct changes
without a chat or scheduler. The binding is a server adapter. The reference
Muse scaffold does not establish that a trusted prompt exists on any given
installation. Check the assigned host before offering controls. Leave
`requestOwnerDecision` undefined if it cannot provide the following guarantees.

- Resolve one owner, installation, display label, Python executable and private
  state directory on the server. `requireOwner()` resolves to `undefined` on
  success and must reject on any uncertainty about the authenticated caller or
  assignment, including account changes.
- Map `requestOwnerDecision(request, signal)` to a trusted confirmation on the
  authenticated owner's device. Require a fresh, explicit human decision.
  Display the supplied device label, title, message and expiry as plain text.
  Never trust a viewer-provided flag, browser dialog, task completion, copied
  request or arbitrary chat reply as a host approval.
- The private action creates a single-use request ID for one change
  (`renew-on`, `renew-off`, `trust-on` or `trust-off`). On acceptance the trusted
  channel returns `{requestId, action, decision: "approve", ownerId, installationId}`.
  Derive ownership and target from authenticated channel metadata. The adapter
  checks those values and the request against the original assignment. Never
  construct a positive receipt from the prompt alone. Deny on cancellation,
  transport failure, timeout (90 seconds) or a missing, stale or mismatched
  receipt. Dismiss the prompt on abort. Keep receipts and policy revisions out
  of chat, Space payloads and logs. The bridge rechecks the session and policy
  revision after confirmation and verifies the resulting status.
- Use `createPolicyLock` across all four Spaces, the private operator and daily
  changes on the **same** Linux VM, local filesystem and owner-only state
  directory. The Python subprocess uses `flock` on an inherited descriptor for
  `.muse-policy.lock`. The host holds it through confirmation and readback.
  A concurrent change fails without waiting or replay. Never remove a live
  lock. Verify contention between separate privileged handlers on the target
  runtime before enabling controls. If the host cannot share this lock, keep
  changes unavailable or retain an existing verified installation-wide lock
  and approval adapter for every writer. Do not mix lock mechanisms.

The binding returns no controls when the owner channel or lock is unavailable.
Rebind after an owner or capability change. Existing hosts with separate verified
`requireUseApproval` and `requireDeviceApproval` callbacks can continue using
their current bridge. Omit the latter callback if it cannot independently verify
device approval. Use the matching native policy methods as described below.

Run `node --test tests/test_muse_owner_consent.mjs tests/test_muse_health.mjs`
from the skill checkout with Node 24 for synthetic decision and lock checks.
These tests do not certify the target host's private approval or deployment.

## Enable or revoke renewal on use

Install the matching Python helper, private binding, bridge and viewer together.
The host may support this option without any scheduling SDK. Omit `onUse`
if the host cannot attest the owner, obtain explicit permission or serialize
changes across this owner's Spaces using the same installation lock as daily
changes. Do not set up a background task, recurring agent or chat relay.

Expose only `setMuseUseHealth({enabled: boolean})` through the private viewer
transport. The action and `muse-health-update` return the same filtered health
shape. `renewalMode` is the verified stored mode (`off`, `use`, `daily`) or
`null` when unknown. A daily policy also allows renewal on use. Check
`useAllowed` separately for current permission. Render a change control only
when `useAvailable` is true. An existing daily policy, even if expired, blocks
switching directly to on-use. A supplied scheduler reader must confirm the
daily task is disabled. Omit the reader on hosts that cannot inspect schedules.
If stopping a leftover daily task, preserve independent on-use permission.

The private host calls `requireUseApproval({enabled, mode, days, policyRevision})`.
Return `true` only for a verified confirmation by this assignment's owner
covering that exact change, current session and installation. Enabling covers
90 days of renewal for authorized use only. Revoking covers that same policy
and leaves the current session intact. Keep the opaque revision on the
private host, out of prompts, logs and browser payloads. A UI click alone
cannot grant permission. The bridge rechecks the owner and current policy
after approval. The helper compares the revision again under its native lock.
A changed login, simultaneous change or unconfirmed result requires a fresh
read. Never retry a change automatically. Verify the mode and permission with
**Check now**. Record a later verified renewal separately from enrollment.

## Trust this Muse

The Private Linux installation must have a working native supervisor, the
matching middleware, on-use permission, a valid session and an owner-only
adapter. Enabling on-use can run its first authorized renewal immediately.
Only expose `setMuseDeviceHealth({enabled: boolean})` when supported. The private
host calls `requireDeviceApproval({enabled, mode, renewUntil, policyRevision})`
for this exact owner, installation and session. Show the existing deadline.
The opaque revision stays on the private host. Confirm each change separately
under the same exclusive lock, then re-read the owner, policy and schedule
before `setDevicePolicy(enabled, revision)`. Verify **Trust this Muse** and
the unchanged **Permission until**. If the viewer cannot request approval,
use **Copy session request** or **Existing Muse → Sign-in & session → Renewal** in Agent Setup.
On the assigned private operator host use the same inspect, approval and
revision-checked adapter sequence. Keep all revisions out of chat. If safe
confirmation is unavailable, leave the settings unchanged.

Only authorized `use` can restore a signed but expired session. The fixed
lifetime ends with the current on-use approval, at most 90 days after issuance.
Rotation never changes that date. **Check now**, daily checks and startup
polls cannot restore a session. Disabling on-use also revokes trust. A new
login, new installation, missing jar, revoked access or invalid credential
requires the regular sign-in or approval flow. Honor pauses. Never copy
`health-policy.json`, the device verifier, intent or session jar across
devices. The app and host rotate the private device credential on restoration
and store no password. A restored session still needs an authenticated probe.
Verify actual restoration only on a real authorized return, never by changing
a live clock, session or policy for a test.

## Enable or cancel one daily run

Use a supported persistent Muse task in authorized agent context. A browser
timer or VM-local cron cannot prove a sleeping VM will wake. On new setup or
an existing owner's request, offer **00:00 WIB (Asia/Jakarta) every day**
only after verifying there is no task and no preferred time. The check covers
the assigned VM's YtFusion service and still-valid session. It cannot restore
an expired session. Leave it off until the owner approves the time, zone,
daily recurrence, Muse quota use and 90-day renewal permission.
Do not change any YouTube publishing or Analytics refresh schedule.

For lower quota use, keep **Renew on use** without a recurring task. If the
owner wants to switch from that mode, explain that **Turn off renewal** also
revokes **Trust this Muse**. Obtain separate approval and verify the old mode
is off before offering activation of the daily task. Keep existing choices
intact when the host cannot verify the requested change.

1. Resolve the existing task by a persistent owner and installation key.
   Use one lock across all Spaces, with server-side idempotency. Return
   `{enabled, time, timeZone, nextRunAt}` from the real scheduler. Preserve
   an existing task and its time zone, including a disabled task. Return
   `null` on ambiguous or inaccessible state. Only for a verified absence,
   return a disabled proposal using the owner's chosen time and zone or
   [`midnightProposal()`](schedule.ts) if no preference exists. Use the same
   verified proposal when creating the approved task. Never substitute a
   default for an unknown schedule. Omit mutation support if either creation
   or cancellation cannot be verified.
2. Implement `requireApproval(enabled, schedule, policyRevision)` on the
   private host. Return `true` only for explicit approval covering this
   owner, installation, session, time, zone, scope, quota and duration.
   A UI click alone cannot grant host privileges. For activation, require
   the revision from the original private `readPolicy()` before approval.
   Create or resume the one fixed task, verify it and pass that same revision
   to `setPolicy("enable-daily", policyRevision)`. The native helper checks
   the revision under its session lock. Never replace it with a fresh revision
   after scheduling. If the session changed, check the existing task and show
   that it may still consume quota. Obtain fresh approval for the replacement
   session before activating renewal. Keep revisions out of chat and logs.
   On cancellation, revoke the daily policy first and cancel only this task.
   Preserve separate on-use approval when cancelling a leftover schedule.
   Read both states back. Reconcile lost replies before retrying.
3. If only the Muse assistant can manage schedules, use that same sequence
   in the assigned private task after explicit approval. Confirm task
   identity, time, status and next run in Muse. If the platform cannot create
   or verify a task, leave renewal off and report the missing capability.
   Never simulate scheduler state from a saved preference.
4. Resolve the fixed command on the assigned VM. The recurring task runs
   only this command with the authorized environment. Use the existing
   collection and allow time for bounded startup and the final probe.

```sh
BOOTSTRAP_COLLECTION_ROOT="$COLLECTION" "$APP/venv/bin/python" -I "$STATE/daily_health.py"
```

Keep successful checks quiet. On `needsAttention`, update the private owner
task with one action. Respect pauses and unresolved jobs. Once permission
expires the helper leaves the engine and session alone. A scheduled wakeup
can still consume quota until cancelled. Never extend approval automatically.
Do not scan Drive, fetch Google reports, upload or reauthorize accounts.

Verify the actual scheduler run timestamp and result separately from
registration, a manual probe or an open viewer. The local `lastDailyAt` maps
to `daily.lastAttemptAt` and may precede a failure. Supply the optional
`readSchedule().lastSuccessAt` only from a verified successful scheduled
result for this task. Otherwise `daily.lastRunAt` stays unknown. Keep the
actual session renewal time in `renewedAt`. Check the supervised service and authenticated read
after recovery. A missed run, VM replacement and 24-hour wakeup reliability
remain unverified until observed on that assignment.
