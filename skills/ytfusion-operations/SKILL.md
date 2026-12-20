---
name: ytfusion-operations
description: Set up or maintain YtFusion on a local device, VPS or Muse. Recover a Muse session, configure approved daily checks, GitHub access, Google connections and Private Telegram alerts. Operate assigned uploads, Regular Studio or Live. Use for onboarding, updates, existing queues, upload finishing and authorized recurring work. Reuse the instance assignment.
---

# YtFusion Operations

Respond in the user's language and follow the assigned execution mode. This skill
covers installation and final-media operations on Muse, a VPS, or a local device.
For a new Muse instance, use the required native engine with Space as its UI; read
[Native behind Space](references/native-space.md) and prove the private bridge
first. Native owns queues, connections and report caches. Preserve an explicitly
assigned independent `agent_executor`; that route uses YtFusion as its workflow
reference and does not require a native backend. Do not silently migrate an
existing instance merely because a routine operation failed.
Use `hds-home-production` for HDS generation. Reuse `ytfusion-domain-vps` in this
repository for domain/HTTPS deployment and managed Google-client installation.
For connected-channel reports or a reusable Muse Analytics dashboard, use
[YtFusion Channel Analytics](../ytfusion-channel-analytics/SKILL.md).
For a Muse Space showing real Drive packages, a persistent held/upload queue and
History, use [Upload Workspace](../ytfusion-upload-workspace/SKILL.md). Its UI and
worker bridge are verified separately from actual upload authorization.
For Muse setup or executor/dashboard changes, read the shared
[implementation and completion contract](references/muse-contract.md).
Adapt host integration while preserving the native product behavior; verify
the changed deployed path before reporting it complete.
For an assigned source/skill maintenance change, read the
[maintenance map](references/skill-maintenance.md) to keep relevant procedures,
onboarding prompts and visual references aligned. Routine operations use the
existing guides; they do not authorize editing or publishing either repository.

## Start with the assignment

1. Find the existing installation and the agent's saved instance assignment.
   For first-run Muse setup read [Muse onboarding](references/muse-onboarding.md)
   and carry out authorized preparation, not just a list of user instructions.
   Report its four stable setup phases and verified 0–100% milestones in the
   main chat, including the next step and any required owner action. Full setup
   mounts Quick Actions first, then YT Upload, Channel Analytics and Connections.
   In **Agent Setup → Muse**, use **New setup** for a fresh installation or
   **Existing Muse** for targeted help. Check actual status in **Quick Actions
   → System Status** on the assigned Muse account. On older installations,
   **Setup Assistant → Setup history** offers an optional review of missing
   records. No reinstall is needed. Setup and Google account changes use
   [Muse Desktop](references/muse-onboarding.md#desktop-for-setup-browser-for-daily-work).
   Daily work with saved connections can use browser chat/Spaces.
   For a new Muse, follow the required architecture in [Muse contract](references/muse-contract.md#required-architecture-for-a-new-muse)
   and [Native behind Space](references/native-space.md). Do not choose an
   independent executor. Inspect a legacy instance's existing mode without
   migrating or recreating its jobs automatically.
   Read its `AGENTS.md` and inspect the relevant native connection, channel, queue,
   and worker status. Do not start a second installation or worker to find status.
2. For a new host or installation request, read [setup](references/setup.md).
   For updating an existing device, VPS or Muse, repairing GitHub access, or
   restarting a service, read [maintenance](references/maintenance.md).
   The app repository is
   `https://github.com/kisanakclub/Yt_FusionX`; this skill repository does not
   contain the application or an automatic installer.
3. Read only the reference for the assigned workflow, then the matching installed
   documentation and implementation when details are needed:

   | Task | Reference | Native entry point |
   | --- | --- | --- |
   | Install a local device/VPS and prove independent update access | [Setup](references/setup.md) | Installed platform setup and GitHub access guide |
   | Update Mac/Ubuntu/Debian, repair GitHub access, or restart safely | [Maintenance](references/maintenance.md) | Installed platform updater and service |
   | New Muse instance or incomplete setup | [Muse onboarding](references/muse-onboarding.md) | Host skills, accounts and chosen executor |
   | Muse session expired, login again, or “pulihkan sesi YtFusion” | [Sign in again](references/muse-relogin.md) | Check the existing managed VM and resume the original task |
   | Muse status, Renew on use, Trust this Muse or Daily check | [Session options](references/muse-onboarding.md#keep-the-same-session-across-spaces) and [host checks](assets/native-space-reference/health/README.md) | Existing Muse → Sign-in & session. Verify owner approval separately for each change. |
   | Muse native service, private bridge, Space controls and recovery | [Native behind Space](references/native-space.md) | Existing native engine and maintained host adapter |
   | Private Muse Telegram setup or owner-requested Startup and Upload alerts | [Telegram for Muse](references/muse-telegram.md) | Check the saved destination first, then preview assigned switches on the VM |
   | Private Mac/VPS Telegram setup, transfer or alerts | [Private notifications](references/yt-upload.md#optional-private-yt-upload-alerts) | Open Telegram on the registered HTTPS dashboard of the target VPS or on localhost. Use localhost for encrypted file transfer. |
   | Muse Drive Inbox, persistent visual queue and upload History | [Upload Workspace](../ytfusion-upload-workspace/SKILL.md) | Private Space actions and the native engine |
   | Own GCP project, APIs, public branding pages, publishing, or clients | [Google project](references/google-project.md) | Google Cloud / site hosting / native client import |
   | Check a saved Google connection, download a client or move a grant | [Connections](references/connections.md) | `/connections` |
   | First channel/Drive connection, additional account, or re-login | [Channels and Drive](references/accounts.md) | `/channel_manager`, `/add_channel`, `/gdrive-downloader` |
   | Upload final video packages from Drive or local output | [YT Upload](references/yt-upload.md) | `/fitur_tambahan/yt_upload` |
   | Upload defaults, thumbnail/playlist, Drive history and cleanup | [Upload workflow contract](references/upload-workflow.md) | Native YT Upload and its Muse Space bridge |
   | Operate a channel's Regular pipeline | [Regular Studio](references/regular-studio.md) | `/studio_dashboard` |
   | Live with YouTube API or encoder-only Live | [Live](references/live.md) | `/live_dashboard` or `/live_without_api` |
   | Channel Analytics, comparisons and a private Muse dashboard | [Channel Analytics](../ytfusion-channel-analytics/SKILL.md) | `/channel-stats` or private artifact |

4. When the requested setup needs a Google project/client or public branding,
   execute [Google project](references/google-project.md); choose usable hosting,
   complete authorized publishing/verification steps, and install the clients.
   When the installation is empty or a required connection is missing, follow
   [Channels and Drive](references/accounts.md) before proceeding to the assigned
   workflow. Study the relevant installed UI and handlers; do not merely tell the
   user to add accounts. Prepare the connection and guide any necessary user login.
   Fill only missing information and save resolved choices privately so future
   tasks do not repeat onboarding. Connect only accounts needed by the task;
   encoder-only Live with a local source need not add a YouTube OAuth channel.

The assignment is agent context, not a configuration format that YtFusion loads.
In native mode, app settings, grants, queues, and receipts remain owned by the app.
A preserved legacy independent executor has separate jobs and private durable state. Reconcile
the assignment against actual installed state before acting; a saved note cannot
establish that a channel is connected or a video was uploaded.

## Follow the user's scope

- An installation/setup request ends at the requested readiness. Upload, publish,
  or start Live when the current instruction or saved assignment authorizes that
  action. Record the scope of an ongoing assignment, including channels, sources,
  schedule, privacy, and cleanup. Do not ask again for routine steps already
  authorized; ask when a missing or conflicting choice materially changes work.
- Preserve existing app settings and credentials. For a new assignment, start
  with one upload at a time, no automatic source deletion, no inferred publication
  schedule, and reports for completion or a failure needing attention. The user
  can customize these defaults; they do not override an existing installation.
  Resolve local staging disposal separately from Drive-source deletion. When the
  assignment requests post-upload cleanup, finish history sync and that cleanup;
  preserving sources must not silently become retaining every disposable VM copy.
- Bind channel IDs and Drive file/folder identities, not just display names.
  Multiple hosts must have distinct assigned inputs or use an actual shared
  coordination mechanism. Separate local queues do not provide a distributed lock.
- In native mode, use UI or authenticated APIs whose current request/response contract has
  been inspected. Preserve session, origin, and CSRF checks. Never guess a payload,
  forge connection status, directly edit queue databases, or import `src/app.py`
  into a diagnostic script to discover behavior.
- Use the selected executor's supported Start, Pause, Resume, Stop, Retry, and
  review actions; native-app controls apply to native jobs. Re-read state
  after timeouts. Recover transient failures of already authorized work within
  a bounded retry policy; do not ask permission again for each ordinary retry.
  In Muse native mode, let the native job own download/retry/Stop. Inspect that
  same durable job after a host timeout; never launch a separate downloader or
  uploader to bypass it.
  For interrupted uploads follow [same-session recovery](references/yt-upload.md#interrupted-uploads-on-muse-vps-and-local-devices).
  For “finish the queue”, follow [queue completion](references/yt-upload.md#finish-an-assigned-upload-queue) through receipt verification or a concrete owner decision.
  Never attest absence as an agent or clear a pending claim to force retry.
  Reconcile an uncertain YouTube result before retrying upload;
  do not create a second video or broadcast just because a response was lost.
- Keep Google downloads, refresh tokens, stream keys, app passwords, and GitHub
  credentials out of chat, this repo, screenshots, and command output. Reuse the
  supported account connection instead of creating a project for every task.

## Continue and report

On continuation, reconcile the saved assignment with the selected executor's jobs and receipts,
then perform the next authorized action. Keep stable job, package, file, channel,
video, or broadcast IDs in private progress notes only as needed. In native mode,
YtFusion owns durable scheduling. In agent-executor mode, use the authorized host
scheduler and durable ledger. An open chat is not a job supervisor.

For recurring monitoring requested by the user, use the host's supported task
mechanism and the same saved assignment. Do not promise a permanent shell process,
public endpoint, or restart recovery until verified on that host.

Report the useful outcome: which assigned work completed, its video/broadcast ID
or link, publication time and timezone where relevant, and any concrete blocker.
Distinguish downloaded, queued, uploaded, scheduled, published, encoder sending,
and confirmed live. For uploads, also report pending settings, thumbnail,
playlist, recognized Drive history or assigned cleanup from the
[workflow contract](references/upload-workflow.md). A returned video ID alone
does not establish workflow completion. Documentation checks or fixture tests do not establish actual
Muse installation, successful Google authorization, uploads, or live uptime.
