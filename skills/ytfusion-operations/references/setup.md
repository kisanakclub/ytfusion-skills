# Set up an operations instance

This guide is shared by Codex, other device/VPS agents and Muse. Ordinary agents
operate the assigned native dashboard and supported terminal/SSH/browser tools;
they do not need a Space or the Muse callback helper. For first-run Muse
onboarding, begin with [Muse onboarding](muse-onboarding.md), including its four
stages and progress reports. Muse-specific sections below apply only to that host.

A new Muse must install/run native YtFusion and use Space as its UI, following
[Native behind Space](native-space.md) and the [required architecture](muse-contract.md#required-architecture-for-a-new-muse).
Do not replace the native engine with a generated uploader or separate queue.

After [first native login](muse-onboarding.md#first-native-login-on-a-fresh-private-muse-vm),
install [shared session checks](../assets/native-space-reference/health/README.md).
Use [Sign in again](muse-relogin.md) for a previously configured Private VM.
Initial setup grants no recurring task or renewal permission.

## Pre-clone access for a new Muse

This procedure is available in the skill package before the private app can be
cloned. Do not send the user to an inaccessible app document to resolve access.
Inspect existing assigned credentials without printing them. Keep working access.
On a fresh Muse use the tested GitHub CLI route as the primary path, after the
owner authorizes its actual scopes/storage. Reuse working access first. Check
`gh --version` as the application user. If missing, install GitHub CLI from its
official distribution for the VM architecture and verify it in a new shell. Run
`gh auth login --hostname github.com --git-protocol https --web` on the VM;
the owner completes GitHub authorization. Inspect requested scopes and storage
first. Ajo approved repo, read:org and gist plus storage without a keyring.
Obtain the new owner’s decision for that scope/storage. Run `gh auth setup-git`
and verify repository reads below. This route needs no Mac-to-VM SSH key.
The transport alternatives below serve other hosts or an explicitly assigned
alternative after a concrete blocker. Do not offer a fresh Muse a menu of keys,
tokens and login methods, copy Mac credentials, or involve another Muse instance.
For other route selections check host-supported HTTPS and SSH transport with bounded, credential-
free probes before generating a deploy key or starting authorization. An HTTPS
connection to port 443 does not prove SSH on port 443; transport success alone
does not prove repository permission. Preserve host proxy and TLS protections.

- **HTTPS available:** prepare the supported GitHub login/credential handoff.
  For one read-only private repo, evaluate a fine-grained token limited to the
  assigned repository and Contents read access; account/organization policy must
  permit it. The user authorizes it through GitHub and a supported private secret
  handoff, never chat or the clone URL. Do not make a token if no private handoff
  is available. Use the host's secure credential mechanism and record expiry and
  renewal instructions privately, not the secret. Never copy a management
  device's token. Inspect actual scopes/storage before a GitHub CLI grant: its
  normal OAuth login may be broader than repository-read access. Do not present
  that flow as a repo-scoped read-only grant.
- **SSH available and deploy key selected:** create a unique key in this VM;
  private half stays there with owner-only permissions. Guide the repository
  administrator to **Settings → Deploy keys → Add deploy key**, provide only the
  public key/title, and leave **Allow write access** off. A separate agent is not
  required. Verify GitHub's published host key and repository read access.
- **Neither supported route works:** stop source installation with the actual
  transport/access blocker. Do not ask the user to open host egress they cannot
  control, build a tunnel/mirror, switch edition, or generate another key. A
  transferred checkout/bundle is a separately authorized fallback, not the default
  self-service route or proof of independent updates. Never repackage a rejected
  export to bypass its approval boundary.

Use official [GitHub credential guidance](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens),
[CLI login documentation](https://cli.github.com/manual/gh_auth_login), and
[deploy keys](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys)
for the selected route only. After authorization, verify a bounded `git ls-remote`
from a fresh application-user process without forwarded manager credentials,
then clone the assigned repo. Read its `docs/setup/GITHUB_ACCESS.md` to persist
canonical updater access and verify the updater while idle. Record source access
and update readiness separately. Do not expose tokens in command output/logs.

## Find or install YtFusion

Inspect the host, existing checkout, app service, and saved assignment before
installing. Read the selected checkout's `AGENTS.md`. Preserve dirty work,
credentials, channel data, queues, and the configured Private/Shared edition.
Resolve paths on this host rather than copying another device's absolute paths.

For a new owner instance, obtain these two repositories in a persistent workspace:

```sh
git clone https://github.com/kisanakclub/ytfusion-skills.git
git clone https://github.com/kisanakclub/Yt_FusionX.git
```

These are clone commands, not installation commands. Reuse an existing checkout
instead of repeating them. The application is private: use the account assigned
repository access, normally Read for an operations host. Let the user complete
GitHub's normal browser/device login when needed; never request a token in chat
or embed one in the clone URL. Read `docs/setup/GITHUB_ACCESS.md` once available.
Use a Shared repository only when the user actually assigns that edition; do not
change editions to work around access or dependency failures.

For a production VPS that only receives updates, a unique read-only repository
deploy key is also supported. Follow the installed `docs/setup/GITHUB_ACCESS.md`:
generate the key as the application user on the VPS, register only its public
half on the assigned repository, verify GitHub's host key, and persist the
repository-specific transport settings used by the updater. A working assigned
GitHub CLI login can be retained. Do not copy the management device's GitHub
token or SSH private key onto a new host. SSH into the VPS and repository access
from that VPS are separate connections.

Before declaring a native installation ready for ordinary maintenance, follow
[maintenance](maintenance.md#prove-independent-update-access): open a fresh
application-user login without forwarded credentials, verify the origin and the
updater's canonical repository URL, then run the installed updater while idle.
Record whether it applied a new revision or was already current. A transferred
clone or Git bundle can bootstrap installation, but does not establish that the
VPS can subsequently update itself. Leave a short continuation command and the
private key reference or login method in the instance assignment, without secrets.

Read this skill and make it available through the host agent's supported skill
mechanism, if provided. Reading `SKILL.md` explicitly can supply the procedure for
the current task; cloning alone does not prove future automatic skill discovery.
Do not invent a Muse skills-directory path based on Codex or another product.

Determine OS/version, Python availability, install permissions, persistent disk,
available space, process supervision, browser access, and network capabilities.
Inspect installer scripts before choosing a supported route:

| Host | Installed app guidance |
| --- | --- |
| New Muse VM | Follow [Muse VM foundation](#muse-vm-foundation) on the assigned VM. |
| Debian 13 | `vps-debian13/README.md`, `vps-debian13/SETUP_GUIDE.md`, `vps-debian13/setup.sh` |
| Ubuntu 22.04 | `vps/2_SETUP_GUIDE.md` and its referenced installer |
| Existing install | Its configured updater and maintenance guidance; do not rerun initial setup |
| Other environment | Read current platform instructions and dependencies; establish compatibility first |

The current Debian installer uses a non-root application user with sudo, Python
3.12 and a virtualenv, apt, systemd, and web-server setup. Root access inside a
container does not prove host-level privileges or systemd support. Minimal is the
documented upload/Live profile; check the assigned YT Upload page and dependencies
actually work before declaring readiness. Full is needed only for assigned features
that require it. Do not install every generation provider by default.

On standard VPS installations the current installer uses the matching
`start.sh` to wait for an HTTP response. Run `./vps/status.sh` on Ubuntu or
`./vps-debian13/status.sh` on Debian 13 after setup. Check local readiness
and public HTTPS separately. If startup times out, inspect status and logs
before another request. See [Maintenance](maintenance.md) for activation.

Muse's official [runtime description](https://muse.ai/blog/security-and-safety-for-ai-agents-our-approach-with-muse)
describes a dedicated Linux environment and controlled network access. Establish
the actual account's disk persistence, service lifetime, usable dashboard URL and
proxy behavior, and required outbound connections. Google HTTPS uploads and Drive
downloads differ from sustained RTMPS Live egress. Do not infer arbitrary inbound
ports, a permanent public IP, or unattended 24/7 streaming from shell access.
If the supported installer cannot operate on this host, report the concrete
missing capability and the smallest next step; do not alter app authentication
or silently substitute a different hosting scheme.

## Muse VM foundation

1. **Register the skills.** Use the host's custom-skill registration for the
   assigned account. Confirm the active directory on this VM. Install the
   complete assigned folders, including helpers and the native kit. Compare
   them to the checked-out revision. For a full setup, find and open
   `ytfusion-operations`, `ytfusion-upload-workspace` and
   `ytfusion-channel-analytics` through host discovery. If only the
   checkout is readable, record discovery as pending and diagnose registration.
2. **Prepare the runtime.** Record the source revision and persistent private
   runtime and state paths. Inspect the current checkout's installer for its
   supported Python and requirements profile. Create the runtime venv with
   that Python, install the chosen requirements via its `python -m pip`,
   and check `ffmpeg -version` on the runtime PATH. If startup raises
   `ModuleNotFoundError`, preserve the first traceback and check the failing
   import against this revision's declarations and installer. Install the
   declared distribution/version into that venv and retry startup. If the
   revision cannot establish the distribution or compatible version, report
   the packaging gap with the revision and import. Avoid guessing a package
   from an import name. Check `firebase --version` at the branding stage
   only if the selected procedure uses the Firebase CLI.
3. **Start one engine and log in.** Follow the [native Space contract](native-space.md)
   and [kit status](../assets/native-space-reference/STATUS.md). Bind the host
   scripts' placeholders to the actual private runtime, venv and state paths.
   Start the configured `host/supervise-native.sh` from the supported agent
   context after checking ownership and idle state. Follow the
   [first native login](muse-onboarding.md#first-native-login-on-a-fresh-private-muse-vm)
   for the isolated runtime. Verify socket ping, anonymous status 401,
   authenticated status 200, and an authenticated read through the Space bridge.
   After saving the native device name, follow
   [Private Telegram](muse-telegram.md) when assigned. Check the saved
   destination first. New enrollment enables Startup only. Confirm sharing the
   device, OS and available public IP before pairing.
   For assigned Upload alerts, verify the saved scope after channel setup
   and [preview the switches](muse-telegram.md#enable-assigned-alerts)
   before applying them. Keep these controls on the VM. Skip unassigned
   notification work without blocking other setup.
4. **Verify recovery separately.** Install the kit's gated cold-bootstrap
   overlay including `host/bootstrap-native.sh`. Use the contract's idle
   restart procedure and verify exactly one healthy engine and supervisor.
   Record which recovery was observed: same-boot restart, cold start from an
   operator opening the Space without chat coaching, or manual agent recovery.
   Record VM replacement as untested unless actually observed. A live account
   needs no forced VM replacement just to complete onboarding.

## Native trial beside an existing executor

When the user asks to try native YtFusion without replacing a working executor,
keep the primary assignment, credentials, dashboard and job ledger intact. Save
the trial's checkout/revision, service name, control commands and results in a
separate private checkpoint; do not silently change `execution_mode` or migrate
connections/queues. Reuse the existing native installation where appropriate.

Inspect queues and active work before startup. Native startup can launch HDS
dispatch/sync/cleanup loops independently of CentralScheduler, so leaving the
scheduler off does not prove no jobs will run. Do not clear queue data to make a
trial appear safe. Use one loopback-bound instance with no development auto-reload;
for an explicitly temporary trial, keep its service manual rather than enabling
boot startup or recurring tasks without that scope.

Check backend responses through a legitimate VM-local authenticated session and
check interactive UI separately. A cloud browser's blocked localhost route does
not establish that the VM cannot call its own backend. Use supported host UI
delivery when available; report the UI boundary accurately when it is not.
Verify final authenticated page URLs/content and API payloads, not HTTP 200 alone:
a redirect back to Login or a JSON connection-not-configured result is not
workflow readiness. Separate installed dependencies from configured accounts.

If native Google calls fail certificate verification behind a host egress proxy,
inspect the actual HTTP transport before changing OAuth grants or app code. A
working `requests` connector does not prove `googleapiclient`/`httplib2` uses the
same trust bundle. Where the installed `httplib2.certs.where()` supports
`HTTPLIB2_CA_CERTS`, set it to the existing host-maintained CA bundle in the private
trial launcher **before import/startup**; `SSL_CERT_FILE` and
`REQUESTS_CA_BUNDLE` alone do not configure that transport. Keep certificate
verification enabled and do not download a new CA or patch upload logic for this
runtime setting. Verify a fresh-process read-only call, then the running native
server's own Google call after an idle controlled restart. This proves that
connection path, not an actual video upload or every other transport.

For a Muse UI-access problem, inspect the current browser and artifact SDK
contracts and follow [Native behind Space](native-space.md). Establish a real
supported privileged-host action to the native installation before delivering
its UI. An older trial's browser/loopback failure does not establish the current
host action capability; a working standalone Analytics artifact does not prove
native integration either. Keep authentication and network protections intact,
use fixed validated native operations, and do not expose a public tunnel or
silently substitute a second executor. Record the deployed viewer's actual
control/data path and any concrete unsupported boundary.

After confirming no jobs are affected, a controlled restart of the trial service
can verify process supervision. It does not prove restart after VM replacement,
idle/hibernation, or upload continuation. Read the host's current startup/service
guidance before claiming those capabilities. Record the final running/stopped and
enabled/disabled states, actual account/Drive gaps, and preserved primary mode.
Installing a binary in a persistent user directory is not a tested reboot or
replacement recovery path; retain that distinction in the trial notes.

## Connect the existing application

Open the actual running dashboard and use its normal login. Verify the assigned
workflow page and runtime tools: FFmpeg/FFprobe for media work, and the installed
Drive/rclone connection for Drive sources. Keep credentials and account consent
in their intended UI. Reuse existing app connections before requesting setup.

For an empty installation, first channel/Drive connection, additional channel, or
re-login, follow [Channels and Drive](accounts.md). It covers the actual onboarding
actions and their completion checks; do not stop at requesting account names.
If the requested setup needs its own project, branding pages, publishing, or new
clients, execute [Google project setup](google-project.md) before account login.

For Google setup, read the sibling [domain/VPS skill](../../ytfusion-domain-vps/SKILL.md)
and `docs/setup/DOMAIN_CLOUDFLARE.md` from the app. Current behavior matters:

- Linux is identified as a server by `installation_device()` in `src/app.py`.
  A browser inside Muse or a URL containing localhost does not automatically
  make its OAuth flow the Mac Desktop flow.
- A configured HTTPS dashboard uses its installed Web client for Add Channel
  and Drive, with separate user grants. Local management imports/installations
  and Desktop OAuth have different eligibility checks. Inspect
  `src/google_oauth_routes.py` when host/proxy behavior is uncertain. A Muse
  browser's availability does not establish a registered Google callback.
- Choose the actual supported callback route. A local Mac/PC uses native Desktop
  login. Native VPS Add Channel can use Desktop with a Mac/PC SSH loopback forward,
  following [VPS Desktop login](vps-desktop-login.md), and saves the channel on the
  VPS. New Muse uses the maintained helper and private Mac callback handoff in
  onboarding; do not assume SSH access to a Muse VM. HTTPS VPS login uses Web.
  The VPS SSH entry is scoped to Add Channel, not Drive or every localhost API.
  Original JSON archives and active managed snapshots are distinct. Preserve
  `secrets/google_oauth/`, channel auth, and Drive's saved client/token pair.
- Existing Google projects and connected accounts can be reused as assigned.
  Client installation is not account authorization; publishing status is not
  branding or scope verification. Do not promise Google acceptance or create
  extra projects to work around quotas.

Ask only for unresolved task inputs: repository/app access, the intended Google
project/client if missing, channel identity and account login, Drive source,
operation mode, privacy/schedule/timezone, or the stream key for encoder-only
Live. The GCP owner, channel account, and Drive account can be different. Do not
make the user repeat facts already available in the assignment or app.

## Keep a private instance assignment

Create the assignment through the agent once choices are known; the user need
not write JSON. Keep it outside both Git checkouts and any directory served by
the web app. Use the host's persistent private state location, for example:

```text
~/.local/state/ytfusion-operations/<instance-id>/
  assignment.json
  progress.json
```

Use an absolute `$XDG_STATE_HOME` instead of `~/.local/state` when configured.
Restrict directory/file permissions to the owner (0700/0600 where supported).
Choose a stable instance ID and record how to find the profile using the agent's
supported persistent memory/instructions. Reopen it on later tasks instead of
creating a new profile per chat. If no persistent discovery mechanism is available,
give the user a short continuation prompt containing its location.

Example shape for a newly prepared, not yet assigned instance:

```json
{
  "schema": 1,
  "instance_id": "uploader-one",
  "execution_mode": "native_app",
  "app_root": "<resolved installation directory>",
  "dashboard_url": "<verified dashboard URL>",
  "workflows": ["yt_upload"],
  "channels": [],
  "drive_sources": [],
  "timezone": null,
  "schedule": null,
  "upload_concurrency": 1,
  "cleanup": "preserve_sources",
  "reporting": ["completion", "failure_needing_attention"],
  "execution_authorized": false
}
```

For a new Muse keep `execution_mode: native_app`; this profile is private agent
context, not another application queue. Resolve IDs and timezone from confirmed
app/user choices. When an ongoing task is
authorized, record its actual scope and boundaries, then reuse them. Keep credential
references here, never secret values. The app does not read this example format:
native configuration must still be changed through native controls, and an agent's
`execution_authorized` note is not an application security setting.

Update only the relevant assignment fields when the user changes the task.
For an executor, capture local staged-video disposal,
Drive-source cleanup and source footage retention separately; do not treat the
old `preserve_sources` example as a requirement to retain every VM download.
Resolve an absent policy before disposal, preserve explicit Keep, and follow
[recording and cleanup](upload-workflow.md#clean-the-assigned-local-copy-after-recording).
Reuse connected accounts and native settings. Start with one upload at a time on a new
assignment unless directed otherwise; do not reduce existing parallelism silently.
Cleanup remains at the app's saved behavior on an existing workflow, within the
user's authorized scope. Do not enable Drive deletion merely to free disk.

## Readiness, updates, and continuation

Record what was actually checked: installed app and revision/edition, running
dashboard, workflow/tools available, connection and account status, accessible
assigned source, and any required user login. Missing account consent means
prepared for login, not ready to upload. An installation request alone does not
authorize a trial publication or stream. Test media only when within the task.

Before an update/restart, inspect active render, transfer, upload, Live, and
migration operations. Follow the installed updater and allowed Stop/Resume flow;
wait for affected work to be idle. A future queued publication does not require
waiting until its date, but preserve the queue and recovery state. Never reset
`user_data`, channel auth, journals, or settings to complete an ordinary update.
Verify the service and saved jobs afterward. Restarting a host does not prove
byte-level upload resume or automatic restoration of a live encoder.

Use [maintenance](maintenance.md) for the platform commands, GitHub access checks,
restart verification and bounded bundle fallback. Keep personal host inventories
and verification receipts in private instance state, outside this skill repository.

On each continuation, read assignment → inspect native state → reconcile stable
IDs and pending outcomes → perform the next authorized action → report a useful
result. Schedule recurring checks only when requested and supported by the host;
keep the durable upload queue in YtFusion.
