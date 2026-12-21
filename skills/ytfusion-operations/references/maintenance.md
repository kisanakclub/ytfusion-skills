# Update and maintain an existing installation

Use this reference for device, VPS and Muse updates and GitHub access repair. Reuse
the installed app, its edition and dependency profile. For a new installation,
start with [setup](setup.md); for DNS/HTTPS and Google clients use the sibling
[domain/VPS skill](../../ytfusion-domain-vps/SKILL.md).

If assigned to change source/skills, follow the
[skill maintenance map](skill-maintenance.md). For an installed Muse update,
compare relevant workflow changes with its executor/artifact after syncing
source and installed skills/discovery; fetching repositories alone does not
apply those changes. Preserve the existing assignment and account connections.

## Update an existing Muse

For a session issue start with the [host health check](../assets/native-space-reference/health/README.md).
Only a confirmed native sign-in problem follows [Sign in again](muse-relogin.md).
Retain the owner stop marker, cookie jar, policy, managed identity, existing
schedule and task receipts across updates. Update the host helpers together
with their matching private bridge. Recheck all mounted panels without
enabling a schedule, resetting credentials or creating a second task.
Update the managed supervisor together with the new app and `native_health.py`
at idle. Preserve the same owner-only STATE and the private socket. Only the
supervisor sets `YTFUSION_MUSE_STATE`. Confirm the lightweight protected
`/api/test` returns 401 anonymously and 200 for a valid session. Check the
owner-facing expiry and renewal separately. Do not grant trust or simulate an
expired login for QC. Bind [authorized worker checks](../assets/native-space-reference/health/work.ts)
at task start and continuation, and retain the guided fallback for missing actions.
For System Status, follow the [Setup Assistant](muse-onboarding.md#setup-assistant)
instructions. Bind `installMuseSetup` separately from `installMuseHealth`
in Quick Actions. Use the existing private setup evidence, preserving
unverified stages on older installations. For a changed compact card,
regenerate the other three panels from that same native revision and
verify the destination or manual directions on each Space.

1. Match the account, persistent VM, saved device name, execution mode and
   existing Space identity. Work on the assigned VM through its supported
   private agent. Do not assume the Mac or a VPS shares its runtime. If the
   host has disconnected this account, report the host's recovery step and
   continue on other assigned instances.
2. Check native activity, future jobs and local changes before updating.
   Follow the installed Git channel and dependency profile. For a managed
   native VM, use the existing [supervisor and recovery contract](native-space.md).
   The standard VPS systemd steps below apply only to actual VPS services.
3. Sync assigned skill folders including scripts and metadata. Preserve host
   policy. Compare the installed files with the fetched revision and reopen
   the skills through discovery. For changes to the YT Upload template,
   scripts, styles or mount, update the existing Space from the matching
   [Upload kit](../assets/native-space-reference/yt-upload/README.md).
   Verify its manifest, a native read and the viewer. Guide-only changes
   require neither an engine restart nor rebuilding unrelated Spaces.
4. Keep Telegram choices on ordinary updates. If activation is also assigned,
   [check the saved connection and preview the requested switches](muse-telegram.md#enable-assigned-alerts).
   Report startup and upload delivery evidence separately. Preserve queues,
   OAuth and pairing. Do not trigger a test upload, restart or message for proof.

## Find the target

Read the installation's `AGENTS.md`, `docs/RELEASE_ACCESS_RUNBOOK.md`, platform
updater and relevant maintenance guide. A development checkout can also be the
running Private installation. Preserve dirty work; do not reset it to update.

For a remote host, use the management installation's saved Server Transfer /
Remote Nodes connection, including application path, user, port and identity.
With shell access these are in `global_config/remote_nodes.json`; resolve the
configured key through that installation's private `secrets` store. Verify the
SSH host key and preserve the target selection. Do not embed the owner's host
list, IPs, keys or account names in a reusable skill.

## Prove independent update access

Access from the management computer to the VPS does not grant that VPS access
to a private GitHub repository. A transferred clone or Git bundle proves code
delivery, not future independent maintenance.

1. Use the application user, not root or another user's GitHub session. Check
   the installed edition, branch and repository before configuring access.
   Source Private uses `kisanakclub/Yt_FusionX`; Shared uses its assigned snapshot
   repository. Keep both the saved origin and updater channel consistent.
2. Read `docs/setup/GITHUB_ACCESS.md` from the application. Retain working access.
   An assigned GitHub CLI login is suitable for an interactive/development host.
   A production VPS needing one repository can use a unique read-only deploy key:
   its private half stays on the VPS and only its public half is registered with
   that repository by an authorized administrator. Preserve other identities.
   Owner GitHub tokens and the management SSH private key stay on their device.
3. Persist the selected access under the application user. For a deploy key,
   follow the app guide's repository-local SSH command and exact URL rewrites;
   the updater fetches a canonical HTTPS URL even when the origin uses SSH.
   A host alias or a rewrite for only a differently cased URL can leave the
   updater unable to fetch. Keep repository/edition validation enabled. Verify
   GitHub's host key against its official published fingerprint.
4. Open a fresh SSH connection with agent forwarding disabled (`ssh -a`, or the
   equivalent supported connection option). Do not inject management tokens,
   `GIT_CONFIG_*`, a temporary bundle rewrite, or an agent socket for this test.
   On that host, run `git ls-remote --exit-code origin refs/heads/main` and repeat
   for the canonical repository URL used by its updater. Require exit zero and
   a real branch SHA. A successful `gh auth status` alone is insufficient.
5. With affected jobs idle, run the actual platform updater below from that fresh
   login. Compare the installed commit with the fetched branch. If already
   current, record a successful no-op; do not claim a new deployment. If login or
   repository approval needs the user, finish other preparation and identify the
   exact remaining step. Do not call self-service updates ready before this proof.

An application login, a Google OAuth grant and GitHub access are separate. Repair
only the connection that failed. Keep one-time login codes and secrets in their
intended private UI; do not print token stores, private keys or process environments.

## Run the installed updater

Inspect active HDS/Studio/render, upload, transfer, Live and migration work before
changing a running installation. Auto-reload can activate Python edits before an
explicit restart. Wait for idle or use the user's authorized Stop/Resume flow.
Preserve future queued jobs and journals; their scheduled date is not a reason
to wait until the queue is empty. Avoid starting an update across an imminent job.

Run as the application owner from the actual installation root:

| Host | Normal command | Saved dependency profile |
| --- | --- | --- |
| Mac | `bash mac/update.sh` | Full or VM (`venv/.ytfusion_profile`) |
| Ubuntu VPS | `bash vps/update.sh` | Full or Minimal (`venv/.ytfusion_requirements`) |
| Debian 13 VPS | `bash vps-debian13/update.sh` | Full or Minimal (same marker) |
| Windows | Follow the installed Windows guidance; the checked helper is `venv\Scripts\python.exe scripts\release_update.py` | Do not assume a legacy wrapper uses the checked helper |

If a legacy installation lacks a profile, choose the assigned profile explicitly:
Mac `--full` / `--vm`, Linux `--full` / `--minimal`. These are dependency profiles,
not Private/Shared editions. Do not rerun initial setup on an existing service.
Use the installed runbook's explicit migration route for an old repository or
snapshot; do not change origin or edition merely to work around authentication.

The checked updater protects local data/configuration, validates its source or
release manifest, and fast-forwards ordinary updates. Respect its dirty source,
local-ahead, collision and channel errors. Inspect the actual failure rather than
substituting `git reset --hard`, deleting files, or bypassing validation. Recovery
backups outside the checkout are intentional and are not full media/venv backups.

The current Mac and VPS updaters use Git `--progress`. A steady object percentage with
increasing bytes still indicates progress. It reports a wait after 15 seconds
without Git output and retries the fetch once after 90 seconds of silence or a
recognized network failure. Check access separately for authentication errors.
The first run from an older installation still uses its previous updater.

If code advanced but dependency installation failed, resolve that step before
activation. On Mac, `bash mac/update.sh --repair` checks for updates and runs
the saved profile's package installation even at the same commit. Confirm
`Update complete` and the expected revision and profile. On a VPS use the
updater for the installed OS. The current scripts retry pending dependency
installs even at the same revision. `--repair` runs the package installation for
the chosen profile. Check the saved profile before changing it. Older updaters
can miss a failed install at the same commit. Once the new script is present,
use `--repair` if needed, then verify the profile and activation state.

## Activate and verify

Restart for backend/dependency changes after affected work is idle. Documentation
alone needs no application restart. Reload the page for changed browser assets.
For extension changes follow the app's build/update coordinator; a built package
does not establish that the browser has activated it.

On Mac, `bash mac/stop.sh --dry-run` lists the target server and processes for
this installation without stopping them. After verifying idle, stop with
`bash mac/stop.sh` or Ctrl+C in the server Terminal. The script waits up to
20 seconds by default. Inspect remaining PIDs before retrying. Use `--force`
only with explicit authorization. Start with `bash mac/start.sh` and wait for
Uvicorn's `Application startup complete` before checking the local HTTP response.
If port 5050 is occupied, identify its owner before taking any action.

For Ubuntu, run `./vps/status.sh` from the installation. For Debian 13 use
`./vps-debian13/status.sh`. Check the local systemd unit, app response, installed
revision, restart indication and activity. Check the dashboard as well for
in-memory or imminent work. The inspection is a snapshot. A successful HTTP
check alone does not establish idle or prove which revision is running.

Use `restart.sh --dry-run` in the same OS folder before a planned restart.
If activation is assigned and work is idle, use `restart.sh`. Use `start.sh`
or `stop.sh` when that operation is assigned. The wrappers target the installed
unit, check permissions and wait for the requested state. If work is detected
or cannot be checked, resolve it before retrying. Never bypass a guard by
killing processes or submitting the raw service command.

For older installations without these wrappers, after independent idle and
permission checks, use the account's permitted restart operation:
`sudo systemctl restart ytfusionx`, or the installed domain helper's `restart`
operation where authorized. That helper accepts only JSON
`{"confirmed_idle":true}` on stdin after idle has actually been checked. Inspect
its installed contract before use. Failure of generic `sudo -n true` does not
establish that a narrowly allowed helper operation is unavailable.

After a restart timeout, inspect service state, PID and readiness before retrying;
systemd may still be finishing the original request. Do not submit duplicate
restarts. Verify the installed commit, service state, a new process when restart
was needed, and the expected app/assets over local and public HTTPS paths.
Check saved queues and credential-file metadata without printing credential
contents or modifying queue databases. An unauthenticated Login response proves
HTTP readiness only; actual uploads and authenticated workflows need their own
evidence. Never forge a session to manufacture a readiness check.

For source publication, verify the automatic Publish Shared result and remote
manifest source commit as required by the installed runbook. Report source push,
Shared publication, installed revision and runtime activation separately.

## Access failures and temporary bundle delivery

Separate GitHub authentication, network/host-key failure, repository policy and
local changes. For CLI access inspect normal auth status; for a deploy key verify
its registration, read permission, fingerprint and repository-specific transport.
Do not replace working access on another host because one server failed.

When direct GitHub access is unavailable and delivery is authorized, a verified
Git bundle sent over the saved SSH connection can be a bounded fallback. Bind it
to the reviewed commit, verify transfer checksum and Git bundle prerequisites on
the target, and retain the checked updater's repository/edition/data checks. A
temporary exact URL rewrite can let that updater fetch the verified local bundle;
scope it to that invocation, not persistent Git configuration. Restore normal
transport afterward. Record this as SSH-assisted delivery; it does not satisfy
independent-update readiness. Resume direct access setup rather than making the
management device an undocumented permanent requirement.
