---
name: ytfusion-operations
description: Set up or maintain YtFusion on a local device, VPS or Muse. Recover a Muse session, configure approved daily checks, GitHub access, Google connections and Private Telegram alerts. Operate assigned uploads, Regular Studio or Live. Use for onboarding, updates, existing queues, upload finishing and authorized recurring work. Reuse the instance assignment.
---

# YtFusion Operations

## Start with the assignment

Reply in the user's language. Read the assigned installation's `AGENTS.md`.
Verify private assignment notes against relevant connections, channel IDs,
queues, workers and receipts. Never start another installation or worker
to check status.

Read only matching sections and prerequisites. Check installed docs, UI and
handlers as needed. Routine operations never authorize editing or publishing
either repository. Assigned maintainers follow the [maintenance map](references/skill-maintenance.md).

### Installation and Muse

- [Install](references/setup.md) the [app](https://github.com/kisanakclub/Yt_FusionX)
  and verify independent update access. Follow [maintenance](references/maintenance.md)
  for updates, GitHub repairs or safe restarts on devices, VPS and Muse.
- In **Agent Setup → Muse**, choose **New setup** for installation or **Existing Muse**
  for targeted help. Use [Muse Desktop](references/muse-onboarding.md#desktop-for-setup-browser-for-daily-work)
  for setup and Google changes. Browser chat/Spaces support saved connections.
- For new or incomplete setup, execute [Muse onboarding](references/muse-onboarding.md)
  from the last verified checkpoint when available. Report the four phases
  in main chat with verified 0/25/50/75/100% milestones, next step and owner
  action. Mount Quick Actions first, then YT Upload, Channel Analytics and
  Connections for full setup.
- Before Muse setup or executor/dashboard changes, apply the
  [Muse contract](references/muse-contract.md). Every [new Muse](references/muse-contract.md#required-architecture-for-a-new-muse)
  requires `native_app` in the VM with Space UI. Follow [Native behind Space](references/native-space.md)
  for service and recovery. Prove the private bridge first. Verify native
  behavior through deployed controls and viewer.
- Native owns settings, grants, queues, transfers, schedules, receipts and
  report caches. Preserve an explicitly assigned legacy `agent_executor`
  with its independent jobs and private ledger. It needs no native backend.
  Never switch modes, migrate or recreate jobs as a fallback.
- Check **Quick Actions → System Status** on the assigned Muse. Older installations
  offer **Setup Assistant → Setup history** without reinstalling.
  For expired sessions (“pulihkan sesi YtFusion”), [sign in again](references/muse-relogin.md)
  on the same VM and resume. Respect owner pauses.
- For **Existing Muse → Sign-in & session**, follow [session options](references/muse-onboarding.md#keep-the-same-session-across-spaces)
  and [host checks](assets/native-space-reference/health/README.md). Each change to Renew on use,
  Trust this Muse or Daily check needs separate owner approval.
- The owner can [check Telegram status](references/muse-telegram.md#read-status-in-the-yt-upload-space)
  in the Private Muse YT Upload header. For assigned Startup or Upload changes,
  check the saved destination and preview the switches on the VM.
  On [Mac/VPS](references/yt-upload.md#optional-private-yt-upload-alerts), use the
  registered VPS HTTPS dashboard or localhost. Encrypted transfers require localhost.

### Accounts and workflows

- Use [Connections](references/connections.md) at `/connections` for grant checks,
  client downloads and transfers. Reuse valid access. Prepare only
  required [channels and Drive](references/accounts.md) and guide logins via
  `/channel_manager`, `/add_channel` or `/gdrive-downloader`.
- For [Google projects](references/google-project.md), configure APIs, branding
  and hosting, publish and verify as authorized, and install clients.
  Use [ytfusion-domain-vps](../ytfusion-domain-vps/SKILL.md)
  for HTTPS and managed clients.
- Use [hds-home-production](../hds-home-production/SKILL.md) for generation and
  [YT Upload](references/yt-upload.md) at `/fitur_tambahan/yt_upload` for
  final Drive or local packages. Follow the [workflow contract](references/upload-workflow.md)
  from defaults through finishing. Verify the Muse [Upload Workspace](../ytfusion-upload-workspace/SKILL.md)
  Inbox, held queue, History and worker bridge separately from upload permission.
- [Regular Studio](references/regular-studio.md) opens at `/studio_dashboard`.
- For a requested still-image animation or a seamless visual for Regular or Live,
  use the optional [Motion Loop](../motion-loop/SKILL.md) skill. Keep render,
  import, upload and broadcast as separate actions.
- [Channel Analytics](../ytfusion-channel-analytics/SKILL.md) covers reports,
  comparisons at `/channel-stats` and private Muse dashboards.
- [Live](references/live.md) uses `/live_dashboard` or `/live_without_api`.
  Encoder-only Live with local media needs no YouTube OAuth.

## Follow the user's scope

- Stop setup at requested readiness. Upload, publish or start Live only under
  current or saved authorization. Save channels, sources, schedule, privacy and
  cleanup privately. Ask only about material gaps or conflicts.
- Preserve settings and credentials. New assignments default to one upload at
  a time, no automatic source deletion, no inferred schedule and reports on
  completion or actionable failure. Separate local staging disposal from Drive
  deletion. Finish history sync and assigned cleanup, including disposable VM copies.
- Bind channel and Drive file/folder IDs. Across hosts, require distinct
  inputs or shared coordination beyond local queues.
- Use native UI or inspected authenticated API contracts. Preserve session,
  origin and CSRF checks. Never guess payloads, fake status, edit queue databases
  directly or import `src/app.py` for diagnostics. Keep Google downloads, tokens,
  stream keys, passwords and GitHub credentials out of chat, repositories,
  screenshots and command output.

## Continue and report

Resume authorized work using the assigned executor's Start, Pause, Resume,
Stop, Retry and review controls. After timeouts inspect the same durable job.
Native Muse owns download, retry and Stop. Never bypass it with separate transfers.
Retry transient failures within bounds without asking again. Reconcile uncertain
YouTube results before retrying videos or broadcasts.
Never attest absence or clear pending claims to force retries.
Follow [same-session recovery](references/yt-upload.md#interrupted-uploads-on-muse-vps-and-local-devices)
and [finish assigned queues](references/yt-upload.md#finish-an-assigned-upload-queue)
through verified receipts or a concrete owner decision.

Keep necessary IDs in private checkpoints. Use the authorized host scheduler
for legacy jobs or requested monitoring. Verify persistence, endpoints and
restart recovery before promising them.

Report completed work, video/broadcast ID or link, publication time and timezone,
and blockers. Distinguish downloaded, queued, uploaded, scheduled, published,
encoder sending and confirmed live. Report pending settings, thumbnail,
playlist, recognized Drive history and cleanup even with a video ID.
Documentation and fixtures alone cannot prove installation, grants, uploads or uptime.
