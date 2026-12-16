# YtFusion connection and daily checks in Muse

Use this kit with the existing [native setup](../../../references/native-space.md)
and [cold-start overlay](../cold-bootstrap/README.md). Keep one installation,
one private session jar, one task per interruption and at most one daily
schedule per owner and installation. Routine use works with the schedule off.

## What the owner sees

Open the YtFusion status row in Quick Actions, YT Upload, Channel Analytics
or Connections. **Check now** verifies the local service without launching
it, extending the session or contacting Google. On entering a Space, the
ordinary authorized recovery path may also restore a cold service.

| Status or action | What to do |
| --- | --- |
| Connected | Continue work. Expand for the check time and any scheduled run. |
| Connecting… | Wait for the same recovery. Keep the existing task. |
| Paused | Respect the owner's pause. Resume only when requested. |
| Service offline / Needs attention | Follow the specific message. Check the service and unfinished jobs without replaying the original operation. |
| Sign in required | Choose **Sign in again** and follow [the existing task](../../../references/muse-relogin.md). If a Mac step is needed, open Muse Desktop on the same account. |
| Approval needed | Reauthorize the current valid session or switch off the schedule. A saved task can still consume quota while renewal is inactive. |
| Schedule missing | Use **Revoke renewal** to clear the remaining policy or enable the schedule again with approval. |
| Schedule unavailable | Check the owner's existing schedule in Muse. The Space cannot verify it. Never infer an Off state or create a duplicate. |

**Add channel → Check Mac** tests the paired device on demand. A missing or
offline Desktop, disabled Computer Control, and unavailable private transfer
need different owner actions. Keep the form and task open. Ordinary use of
saved connections can continue in a browser. An expired Muse account session
requires Muse sign-in. A rejected Google grant requires the relevant Google
connection procedure. Neither is fixed by renewing YtFusion.

[Desktop consent](../../muse-health-desktop.png) · [Mobile recovery](../../muse-health-mobile.png).
Synthetic captures from `tests/preview_muse_health.py` on YtFusion
commit `555dd5971c14c65fb767bf4850f86eb6c14188e5`, template SHA-256
`5130e65057e599180b0f125e800933564abf3b13f5f815bf54095182148b0e76`.
These images use synthetic records only.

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
approval, `enable-use` allows renewal only on use. `enable-daily` allows it
on use or a scheduled check. These are alternative modes. The default is off.
`disable` revokes renewal and retires any pending daily startup. For daily
mode also cancel the scheduler entry, as described below. The independent
`stop` marker prevents new automatic starts without interrupting a live job.
`resume` clears that pause only. These are trusted operator operations,
never raw command names supplied by a viewer.

A renewal must come from the normal authenticated response, pass another
authenticated check and match the original installation, policy and jar under
lock. It does not change application session lifetime. Successful renewals
are throttled to 23 hours to tolerate drift in daily runs. Approval expires
after 90 days even when renewals succeed. A changed login needs new approval.
Never auto-login with a password, synthesize cookies or modify auth settings.

## Bind supported private actions

The scaffold's SDK and scheduling capabilities vary. These are local adapter
interfaces. Supply callbacks from the target's supported owner-only host.
Keep privileged handlers outside the browser bundle. Fail closed if the host
cannot establish the current owner, assignment or capability.

```js
// Private, per authenticated assignment. No client controls these paths.
const native = bindNativeHealth(assignedPython, assignedStateDir);
const daily = scheduler && {
  exclusive, requireApproval, readSchedule, setScheduled,
  readPolicy: native.readPolicy, setPolicy: native.setPolicy,
};
const actions = createMuseHealth({
  requireOwner, check: native.check, use: native.use,
  recoverCold, beginSignIn, checkDesktop,
  readSchedule: canReadSchedule ? readSchedule : undefined,
  configureSchedule: daily ? enabled => configureDaily(daily, enabled) : undefined,
});
```

Use [native-host.mjs](native-host.mjs), [bridge.ts](bridge.ts) and
[schedule.ts](schedule.ts). Bind only the returned supported actions through
the existing private transport. Omit unsupported optional callbacks. Have
`requireOwner` reject unauthorized viewers on every invocation. Use the same
private claim for `recoverCold` and all other native operations. Never spawn
a second launcher. `beginSignIn` opens or resumes **one** fixed login task
on the assigned owner and installation using [Sign in again](../../../references/muse-relogin.md).
Do not accept a target, command, password, path or arbitrary prompt from the
browser. Keep terminal steps and transfer receipts private. Recheck the
session on completion. `checkDesktop` reads the paired device and returns
only boolean `online`, `control` and `transfer` or unknown.

On Quick Actions, call `installMuseHealth(page, api)` from [mount.ts](mount.ts)
on the connected `#museQuickActions` before the native script. The template
already includes the panel. In the other three Spaces use one empty connected
sibling slot outside any region replaced by native refresh. Extract the same
card from the assigned source commit and verify both hashes in `health-ui.json`.

```sh
python3 "$KIT/health/extract_ui.py" "$SOURCE_REPO" "$FULL_COMMIT" "$OUTPUT_DIR"
```

```js
const dispose = installMuseHealth(slot, api);
mountHealthCard(slot);  // from the generated health-ui.mjs
// During unmount call dispose() and remove the slot.
```

Use a typed viewer client for `api`. Preserve the `muse-health-check` events
in the Upload and Analytics overlays and Connections transport. They request
a passive check after a native rejection. Opening or returning to a visible
Space coalesces checks. Only an in-progress recovery gets bounded polling.
On unmount or owner change dispose the old adapter and remove the old panel.
For Quick Actions workers and continuations perform the same authorized check
before native work. Preserve queued receipts. Never resend an uncertain write.

## Enable or cancel one daily run

Use a supported persistent Muse task in authorized agent context. A browser
timer or VM-local cron cannot prove a sleeping VM will wake. During setup
offer one local time in the assignment's time zone, for example 05:00
Asia/Jakarta. Ask for the actual owner's choice, cadence, quota and 90-day
upkeep authorization. Leave it off on a new installation until approved.
Do not change any YouTube publishing or Analytics refresh schedule.

1. Resolve the existing task by a persistent owner and installation key.
   Use one lock across all Spaces, with server-side idempotency. Return
   `{enabled, time, timeZone, nextRunAt}` from the real scheduler. Use a
   disabled row with the proposed time only after verifying absence. Return
   null on ambiguous or inaccessible state. Omit mutation support if either
   creation or cancellation cannot be verified.
2. Bind `requireApproval` to the current owner, exact displayed time, time
   zone, scope, quota and duration. Reject a changed proposal. The UI click
   alone cannot grant host privileges. Create or resume the one fixed task,
   verify it, then enable policy. On cancellation revoke the stored daily
   policy first and cancel only this task. Read both back. Reconcile lost
   replies before retrying. Preserve separate on-use approval when cancelling
   a leftover schedule.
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
registration, a manual probe or an open viewer. `lastDailyAt` records an
attempt. Check the supervised service and authenticated read
after recovery. A missed run, VM replacement and 24-hour wakeup reliability
remain unverified until observed on that assignment.
