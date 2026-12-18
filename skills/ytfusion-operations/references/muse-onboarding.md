# Set up a Muse operations instance

Read this for a new Muse, a changed assignment, or missing onboarding. Continue
from the private assignment and actual state; do not reinstall on every chat.
The outcome is an instance that can perform its assigned workflow with minimal
user intervention. Setup alone does not authorize an upload, publication or Live.

Read the [implementation and completion contract](muse-contract.md) before setup
or a relevant update. It binds the native behavior, allowed host adaptations and
completion evidence for the assigned Spaces and native engine; free choice of a
connector is not permission to redesign the product.

## Start from the user-facing guide

Prepare the native **Connections** Space alongside Upload and Analytics for
client/connection downloads. Follow
[Connections](connections.md), using the assigned installation's native page,
local inventory and explicit export action. Its file-download transport needs
deployed proof in addition to the existing read/refresh checks.

Open **Extra Features → Agent Setup → Muse** in the managing Private YtFusion
installation. This local guide prepares instructions. Check live status and
permissions in **Quick Actions → System Status** on the intended Muse account.

- **New setup** ([desktop](../assets/agent-setup-muse.png),
  [mobile](../assets/agent-setup-muse-mobile.png)). Check the Mac requirements,
  enter the account assignment and choose future-job preferences. Select
  **Copy setup instructions** and paste the result in private chat in **Muse Desktop**.
  Follow **Verify installation** after handoff. Under [**Recommended settings**](../assets/agent-setup-recommended.png),
  offer the [session options](#keep-the-same-session-across-spaces) after
  sign-in. Skipping them has no effect on setup progress.
- **Existing Muse** ([desktop](../assets/agent-setup-session.png),
  [mobile](../assets/agent-setup-session-mobile.png)). Keep the existing
  assignment. Choose **System Status** for directions, **Sign-in & session**
  for [session options](#keep-the-same-session-across-spaces), or
  **Troubleshooting → Copy review request** for a read-only review. Use
  **Add channel** or **Reconnect Google** on Muse Desktop for an assigned
  Google change. **Update YtFusion & skills** prepares a separate maintenance
  request for an idle installation. None of these require the new setup form.

The Agent Setup examples are synthetic captures from `tests/preview_agent_setup.py`
at YtFusion revision `cfe6477b61aab10e569e23426bee90ec11d7dea4`.
The SHA-256 of `src/templates/agent_setup.html` is `fee18758bbddc652d0f7c267cdc883d5e1138b1776577c4fd7e02ed07645e59f`.
The Add Channel and Tasks examples come from `tests/preview_muse_quick_actions.py`
at YtFusion revision `9dbcecdc1b8c28482660a1174178ddfe540b8dfa`.

For the first two phases, report progress in the original chat. Once the private service
and login are verified, mount **Quick Actions → System Status → Setup Assistant**
from the same checkpoint. Continue through the remaining Spaces there and keep
the chat in sync. On an existing installation, review the recorded setup first.
That prompt plus this repository must be sufficient procedural input. Do not
require a separate maintenance agent, a pilot chat, screenshots supplied by the
user, or access to another Muse instance. The user supplies account choices,
repository entitlement and required login/consent; Muse performs the preparation.
If the app UI is unavailable, use the “Mulai di Muse” entry in the package README.

Read the supplied account assignments in the copied setup prompt first. The Chrome profile identifies the browser context only. Resolve the channel to the intended UC ID before consent. Collect missing inputs once: GitHub account entitled to the assigned edition,
GCP owner/browser profile, channel URL/account, Drive account/source folder, and
branding contact. Reuse answered choices; ask only the unresolved subset later.
Use the prompt's privacy/timezone/cleanup defaults for future jobs, not permission
to execute them. Prepare any required approval with its actual scope at the point
of action. Setup cannot remove the user's login/2FA or grant responsibilities.

For assigned Private Telegram setup, record the owner's choices for this VM
separately. **Startup** reports a backend launch. **Uploaded** and **Scheduled**
report acceptance on this installation, with separate switches. Confirm the
intended channels, reminders, other enabled events and shared fields with the
other outstanding setup choices. Review public IP disclosure for Startup and
upload events separately. Skip unassigned Telegram work and continue onboarding.

After saving the device name, follow [Telegram for Private Muse](muse-telegram.md).
Check existing settings first. New enrollment via the assigned host credential
or encrypted pairing enables Startup only. New connections include OS and
available public IP for Startup and public IP for upload-related alerts by
default. Confirm disclosure before pairing. For approved Upload alerts, check
the channel scope and [enable Upload](muse-telegram.md#enable-assigned-alerts)
before the first authorized upload. Preserve prior choices and pending messages.
Keep credentials and controls out of chat and Spaces. Report saved settings,
Startup delivery and Upload delivery separately.

### Desktop for setup, browser for daily work

User decision, 10 December 2026. Initial setup, adding a YouTube channel,
connecting/reconnecting Drive and Google Cloud/Firebase account setup use
Muse Desktop on the same Muse account. Daily Analytics, YT Upload, queues,
schedules and native refresh with saved grants can run from browser chat/Spaces.

Before a local login, check the actual account's Mac device is online and
Computer Control plus private device file transfer are available. Use the
assigned Chrome profile through Computer Control. The owner runs the supplied
receiver command in Terminal because Muse Mac Computer Control excludes
Terminal. Keep the explicit login/consent steps and private callback handoff.

If setup was started from web or the Mac is offline, preserve its original task,
inputs and checkpoint. Explain the next action immediately: open Muse Desktop,
sign in to this Muse account and enable Computer Control. For a task, retain
needs-action with replyRequired false until its desktop connection is ready.
After the owner resumes from desktop, inspect the saved task and continue it.
Verify device readiness before starting a fresh consent timer. Opening the
desktop app alone does not prove its device connection or permissions.

This is the supported workflow for this project. A browser user agent or the
existence of an extension does not prove desktop readiness. Web-triggered
Computer Control with a desktop session has not been verified for this release.
An expired receiver uses a fresh session inside the same task after checking
native registry; preserve successful steps.

The worker checks current readiness through its device tools on start/resume.
A Space server without a device-list API can dispatch that recheck on the same
task; its worker template requires verification before OAuth. Readiness must
never be an offline constant or a recorded value that requires editing code and
republishing to resume. Project the task's actual pending instruction. Preserve
saved replies while a recheck runs and use the existing progress/continuation
contract for its result.


### Required form inputs and saved project selection

The four required fields for **New setup** are the channel reference,
YouTube login email, Drive email and Chrome profile. Workspace/project overrides,
GCP owner, GitHub username, branding contact and preset upload preferences are
in its optional disclosure. Resolve these additional choices from the assignment
or collect the remaining ones together before the step that uses them. An older
setup prompt with incomplete inputs can still prepare the authorized VM work.

Quick Actions Add Channel requires channel reference, Google account and Chrome
profile. Channel ID, a refining handle and project ID are optional form inputs.
When project is blank, reuse the instance's assigned Desktop client; resolve
its exact project ID and native client key before calling muse_channel.py. The
helper still requires --project and verifies that it matches the chosen client.
An absent or ambiguous saved project choice needs clarification before consent.
Do not create a new GCP project solely because this Add Channel field is blank.
Use the anonymous [desktop form](../assets/muse-add-channel-form-desktop.png)
and [narrow form](../assets/muse-add-channel-form-mobile.png) as field-layout
references from the native renderer.
For legacy tasks without a profile, use the saved account/profile mapping when
it is unambiguous or request only that missing choice. Never infer the Google
account from a Chrome profile label.

### Setup map

Use this map to locate the next step from the instance's verified state. The
user-facing version is **Agent Setup → Muse → How it works → Overview**.

```mermaid
flowchart TD
    P["Agent Setup → Muse → New setup"] --> S["Muse Desktop → same Muse account → Computer Control and private transfer ready"]
    S --> A["GitHub access → install native YtFusion and skills on Muse"]
    A --> F["One native engine → persistent identity → device name → verified login and private bridge"]
    F --> Q["Quick Actions → System Status → Setup Assistant"]
    Q --> B["Assigned Google project → enable APIs → branding on Firebase → production consent → Desktop client"]
    F -.->|Private Telegram assigned| T["Check saved connection → enroll only if empty and approved → verify Startup settings"]
    T -.->|Upload alerts assigned| R["Check saved channel scope → preview switches → apply and read back on the VM"]
    B --> C{"Working grant for the assigned YouTube channel?"}
    C -->|Yes| V["Verify project, scopes and exact channel ID on Muse"]
    C -->|No| H["Muse helper starts OAuth → select channel in assigned Chrome profile"]
    H -->|Mac receiver gets callback| V
    B --> D{"Matching Drive connection?"}
    D -->|On Muse| W["Verify Drive account and join assigned workspace"]
    D -->|On Mac| I["Privately import authorized connection backup"]
    I --> W
    D -->|New connection| L["Sign in to assigned Drive account"]
    L --> W
    V --> N["Verify the connected native engine on the same VM"]
    W --> N
    N --> U["YT Upload Space → Sync status → verify Inbox and queue"]
    N --> Y["Channel Analytics Space → Refresh overview → verify channel and update time"]
    N --> K["Connections Space → compare native inventory → verify repeatable owner downloads"]
```

The account branches can progress independently. If Upload alerts use a saved
selection, complete channel verification before applying them. Unassigned
alerts can be skipped. For exact commands and Brand
Account checks, follow [Add Channel](#youtube-channel-on-a-new-native-muse-instance).
For device registration and private imports, follow [Join a Drive workspace](#join-an-existing-drive-workspace-on-a-fresh-vm).

### Work in dependency order

| Stage | Do | Completion evidence |
| --- | --- | --- |
| App & skills | Follow [pre-clone access](setup.md#pre-clone-access-for-a-new-muse), install required skills and verify discovery | Assigned source readable, revision recorded, installed skills found |
| YtFusion service | Follow [Muse VM foundation](setup.md#muse-vm-foundation) and [native Space contract](native-space.md). Verify persistent identity, [first login](#first-native-login-on-a-fresh-private-muse-vm) or existing session, private bridge and cold-start protection. Mount [Quick Actions](#muse-quick-actions) | Authenticated native read in the owner Space and evidence of safe restart/reconnection |
| Accounts & Spaces | Follow Google setup below. Build YT Upload, Channel Analytics and Connections from the assigned source | Exact channel ID and Drive workspace, required API/grant evidence, all assigned Spaces connected to native and an approved bounded read through the Space |
| Final checks | Use the native contract's checks for each assigned Space | Native refresh updates the same viewer, cached navigation stays cached, queue and receipt states agree with native, errors and progress are visible. Verify Connections inventory and a private synthetic download. Upload/delete only on separately assigned test data |

At a blocker, report the failed stage, evidence, what remains usable, and the
smallest user action with a direct supported UI path. Continue independent setup
work once, without retry loops or switching architecture. Resume this table from
private checkpoints after the user's action; do not ask the user to write shell
commands or assignment JSON when Muse can prepare them.

### Report progress in the main chat

At kickoff, each verified milestone, a change in who must act, and completion,
post one compact update in the owner's language in the main chat, without
waiting for a status question. Number the four stages above 1–4 and keep them
stable through retries and resumes. Count a completed stage only after its
evidence passes: 0/25/50/75/100% are verified setup milestones, not elapsed time,
an ETA or the number of commands run. Independent work can advance while a stage
stays open; name the incomplete evidence rather than inventing an intermediate
percentage. Keep the latest status and pending action in the private progress
checkpoint, alongside the source/skill revisions and artifact identities.

Use a short status with these fields:

> Setup 50% · Phase 3/4 · Waiting for you — Connect Drive
> Done: native bridge and YouTube channel ID verified.
> Your action: open the Drive consent card and choose the assigned account.
> Next: I verify Drive/workspace, then finish the three Spaces and operator QC.

Translate labels into the owner's language. When Muse is working, say Running
and No action needed instead of a user-action line. Include the exact supported
card/link when waiting, which permission/identity is needed, and what Muse will
do once it is observable. Never leave the owner with an unexplained tool pause,
an expired card, or a completed subtask and no next step.
If a card expires, report that immediately when observed and give the exact
retry action. If Muse can proceed, say what is running and continue in the
same task; never end a runnable step asking for “continue”. If a new message
is technically required to resume, say exactly when and what to reply.
On resume, read the private checkpoint, inspect whether the pending action has
already succeeded, report the resumed phase, and continue at the next unfinished
step. Existing valid consent is reused. Report 100% only after operator acceptance
for all assigned Spaces; a full first setup includes Upload, Analytics and
Connections. List the tested operations and any unassigned live upload/delete
checks separately. An empty channel/Drive can pass native empty-state and
synthetic action checks; do not create a video, delete data or move credentials
merely to make the percentage reach 100.

### Keep setup evidence independent of chat coaching

Before changing an existing/partly prepared instance, inventory its installed
skills/revisions, assignment, relevant persistent memory/checkpoints and prior
setup messages. Record provenance privately: **guide**, **user choice/consent**,
**observed host fact**, or **extra procedural coaching**. Record paths/section
names and outcomes, never secrets. Do not overwrite or delete working memory to
simulate a fresh account. A new chat in the same account is not a clean test.

An instance that already received procedural coaching is an **assisted resume**,
not proof of unaided setup. Every necessary instruction known only from chat is
a gap for the source/skill maintainer to reconcile into this runbook or its kit.
Muse reports that gap; ordinary setup does not authorize it to edit/push either
repository. A maintainer can review documents against the gap without claiming
live commissioning. Only a genuinely untouched instance following the published
UI prompt and guides, with user choices/consents but no extra technical coaching,
proves first-run reproducibility. Keep pending live checks explicit; a successful
old upload or fixture tests do not satisfy them.

Retain successful new-instance tests as live evidence for the operations they
actually exercised, even if technical coaching was needed. Record instance
readiness separately from guide reproducibility. Reconcile required chat-only
instructions into the maintained guide/helper, then reuse unchanged successful
evidence; do not discard all prior tests or repeat OAuth merely because the
documentation was improved. A documentation audit is not a new live setup test.

### First native login on a fresh private Muse VM

Use this single route for first admin login on a fresh Private Muse VM. Complete
it as soon as the native backend is ready, even when channel and Drive choices
are pending. If the owner already approved a VM-local credential, proceed;
otherwise ask once for that specific approval. The owner supplies no password.

First check for an existing authenticated host session and reuse it if valid.
Before initializing a credential, verify the installation is fresh with no
owner-configured credential or active jobs. If that cannot be established,
preserve the installation and report the specific blocker. Do not offer a
menu of login methods, request a chat attachment, wait for an owner terminal
or Secure Vault, or mint a session directly. The host performs the login.
Keep the canonical clone clean. Use an isolated Private runtime copy on this VM
and its official Private credential manager (see the application's
`docs/RELEASE_ACCESS_RUNBOOK.md`). Generate the random password on the host,
keep it in owner-only private storage outside Git, and supply it through hidden
input. Keep password, cookie and session key out of chat, attachments, arguments
and logs. Restart the isolated runtime to load its Private policy. Use the normal
`POST /login` over the private socket and keep the resulting cookie jar on the host.

On Aminnashalma, anonymous status returned 401, authenticated status returned
200, and the native connector's read using the host cookie jar also returned 200.
Repeat those checks on each new VM. This verifies host login only. Check each
Space separately after connecting its assigned accounts. On update, sync code
from the canonical clone into the isolated runtime while preserving its local
policy, identity, session material and data, then repeat the status checks.
Updating the clone alone does not update this runtime.

### Keep the same session across Spaces

During native setup, install the [service panel and host checks](../assets/native-space-reference/health/README.md).
Verify the first login before enabling any upkeep. Install the supervisor's
private state binding and the authorized worker hook in all four Spaces.
Keep renewal, trusted recovery and daily scheduling off on a new installation.
Preserve existing choices on an update. In Muse, open **Quick Actions →
System Status**. Look at the age of the YtFusion result. **Check now** runs
a passive service and session check on this VM. In the other Spaces use
the refresh icon beside YtFusion. **Last connected** or **Check required**
needs fresh evidence before continuing. The local Agent Setup preview uses
sample data. To review the renewal choices, open **Sign-in & session**.
The side panel shows **Session flow**
when guidance is available. Select **Connection map** to inspect devices and
accounts. Switching diagrams leaves the session and permissions unchanged.
The local guide under **Agent Setup → Muse → Existing Muse → Sign-in & session**
offers three paths.

| Local guide | Owner action on the assigned Muse |
| --- | --- |
| **Renewal** | For a valid session, offer **Renew on use** without a schedule. After activation, **Trust this Muse** needs separate approval to restore a genuinely expired session on this installation during use. Both end at the same deadline, at most 90 days after the first approval. If direct controls are unavailable, use **Copy session request** to review options. |
| **Sign in again** | If **Check now** confirms **Sign in required**, resume [the original sign-in task](muse-relogin.md). Use **Copy sign-in request** if guided sign-in is unavailable. |
| [**Daily check**](../assets/agent-setup-daily.png) | Review **Advanced settings** and the assigned schedule. **Copy schedule request** asks for a review. For **Not verified**, check **Scheduled tasks** in Muse before making any proposal. Preserve all existing tasks, including paused ones. |

For new setup and schedule reviews, offer one optional daily check of the
YtFusion service and session on the assigned VM. Suggest **00:00 WIB**
(Asia/Jakarta) only after confirming there is no task and no preferred time.
Keep **Renew on use** as the lower-quota option for a valid session. A daily
task can consume Muse quota even while the owner is away. Obtain explicit
approval for the recurrence, time, zone, quota and 90-day permission to
renew a still-valid session. Follow the [daily task procedure](../assets/native-space-reference/health/README.md#enable-or-cancel-one-daily-run)
before changing modes. Never create a second task or infer consent from setup.

Paste only the relevant request in private chat on that same account. Copying
does not send a message, start a task or authorize a change. After approval,
use **Check now** to verify the saved permission and deadline. **Last renewal**
records a successful renewal separately. A passive check cannot restore an
expired session. Keep Muse account login and Google grants separate from
YtFusion sign-in. Verify Mac availability through a paired-device check.

For direct on-use and trust decisions, the host can bind
[owner-consent.mjs](../assets/native-space-reference/health/owner-consent.mjs)
to a [trusted owner decision channel](../assets/native-space-reference/health/README.md#owner-decisions-without-a-recurring-agent).
The adapter requires verified owner and installation identity, fresh approval
for each change and one installation-wide lock across all policy writers.
It supplies no decision channel or scheduler by itself. If the host lacks a
verified path, omit the affected controls and preserve the current policy.
A browser click or copied request cannot stand in for a host approval.

During viewer QC, inspect Quick Actions, Upload, Analytics and Connections on
the same assignment. Verify the service notice, Add channel Mac guidance and
the absence of unsupported buttons. Keep a new Daily check off until approved.
Record existing schedule, next run, renewal permission and actual scheduled
run separately. Missing background permission does not block ordinary setup.

## Discover once, save the decisions

For a new instance the execution mode is fixed: `native_app`, with Space as its
UI, following the [required architecture](muse-contract.md#required-architecture-for-a-new-muse).
Do not offer an independent-executor choice or use it as a fallback. In that mode the upload
workspace's review/admission contract is implemented by native queues; it does
not call for a new Space queue database or a standalone generated worker.
Prove an assigned bounded Google operation from the deployed Space through
native once a connection exists, before building the complete UI. Local/cache
access and agent-shell Google access do not prove the same host egress context.
Follow [the native connection acceptance](native-space.md) if the host rejects it;
do not keep trying daemon variants or silently switch execution mode.

1. Obtain the skill package and the assigned YtFusion source following
   [setup](setup.md). Install/register the required skill folders using Muse's
   supported mechanism and verify discovery. Record the source and installed
   skill revisions; updating a checkout alone does not update an installed copy.
   Also inspect host-generated discovery metadata when search still shows old
   capabilities. Refresh it through the supported registration mechanism, or
   synchronize supported descriptive fields from `SKILL.md` while preserving
   host policy/dependency fields. Matching source hashes alone does not update
   a separate host catalog such as a generated `skill.yaml`.
   Include [Upload Workspace](../../ytfusion-upload-workspace/SKILL.md) in
   discovery during setup. When visual Upload Queues, Drive Inbox or History are
   assigned, open its bundled captures and reuse the existing private Space for
   that assignment when possible. Verify the Space-to-native bridge and native
   queue readback; use isolated transport for admission/control tests before
   enabling assigned execution.
   The workspace must also support a complete upload-settings review and an
   honest next action. Follow its operator-flow contract for dynamic connected
   targets, schedule validation, saved settings and distinct state/validation
   timestamps; a persistent source-ID draft alone is not a reviewed job.
   Follow the native channel-queue and batch-plan workflow for routine uploads.
   Existing private pilot data is not the default task; per-video metadata forms
   are optional overrides to the resolved package/assignment settings.
   A prepared UI is an intermediate milestone. Prepared becomes Queued only
   after admission by the native controller. Use the maintained native Space
   adapter kit and current source extraction, including its required cold-start
   overlay. Verify the deployed bridge, controls and persisted native state with
   isolated transport before assigned real work. Accounts, source folders and
   channels belong in private configuration, never a newly generated worker.
   Record adapter/source revisions; a previous instance's private worker or a
   screenshot is not the installation input.
2. Apply [the desktop setup route](#desktop-for-setup-browser-for-daily-work).
   Inspect actual connectors, cloud browser, local computer control, execution,
   persistent storage, networking and job facilities. Follow an existing mode
   choice on an existing legacy instance. For a new Muse, use native YtFusion with Space as its UI
   and follow [Native behind Space](native-space.md). Prove the supported private
   bridge before building a shadow queue or collector. Native owns both Upload
   and Analytics; chat is another entry point to that same engine. Keep an
   explicitly assigned legacy executor intact until migration is assigned;
   its separate-store procedures do not apply to a new Muse. A full HDS generation setup is not needed for
   final-video operations.
3. Resolve only missing choices: instance role, GCP owner/browser profile,
   channel and account, Drive account/source, branding/contact, and task scope.
   GCP, channel and Drive accounts may differ. A profile name, Gmail tab or typed
   channel label is a lead; verify the account at consent and channel ID by API.
4. For a **new Muse instance**, prepare a **new project** unless the user assigns
   an existing one. Offer a distinct role-based name such as `<owner>-muse` and
   save the actual ID. Never reuse the project currently selected in a browser
   without checking the assignment. Later tasks on this instance reuse its
   assigned project; this is not a way to multiply quota for the same service.
5. Save resolved identifiers, credential references, chosen execution/login
   route, public URLs and readiness evidence outside both repos and public web
   roots. Follow the private assignment in [setup](setup.md). Have the agent
   create/update it; do not ask the user to compose JSON or repeat known inputs.

## Google project, branding and publication

Execute [Google project setup](google-project.md), including the API readiness
table and actual account connections. Verify APIs before declaring completion:
Data API for channel/upload/API Live, Analytics API for reports, Reporting API for thumbnail impressions/CTR and traffic reach, Drive API when
the own project will serve Drive. A working built-in Drive connector may use a
different project; do not replace it merely to make the project list uniform.

Resolve runtime, branding host and login receiver independently using the
[Google setup routes](google-project.md#resolve-runtime-branding-and-login-independently).
Use the actual project/grants for upload, Publishing and Analytics readiness;
saved setup checkboxes or client archives alone are not connection evidence.
Resolve the host's outbound-network approvals separately from OAuth, following
[Native behind Space](native-space.md). Inspect existing permissions and batch
only the exact API hosts required by the assigned workflow, explaining single-use
versus persistent access. Do not discover each approval by repeatedly opening
uncached reports during visual tests.

Full Muse setup includes earnings and RPM access by default. Plan
`yt-analytics-monetary.readonly` together with the assigned YouTube/upload and
Analytics scopes before the first channel consent; do not ask the user to choose
earnings again or postpone that scope until a card is opened. Declare the actual
scope in the same project's Data Access and explain it in the public privacy
page. Use a supported combined authorization route; inspect the helper's actual
scope support before starting login. Drive may need its own account/consent.
Host-required consent still applies at the actual grant; this setup policy does
not bypass Google or host approval. Explicitly narrower assignments retain their
scope. A visual-only update does not authorize a new grant.

For an existing connection, inspect the granted scopes first. Reuse a sufficient
grant; otherwise complete one additional consent with the same assigned
client/channel, preserving working credentials until success. Verify the grant
and a bounded monetary read, then record grant readiness separately from revenue
availability/YPP eligibility. If the scope is not granted or cannot be verified,
preserve working upload/basic Analytics and report that exact pending step.
Do not silently call full setup ready with only a permission-required card.
A verified grant with unavailable/non-eligible revenue is a separate data state,
not a reason to repeat consent or block uploads. Classify actual API failures;
do not infer eligibility from a generic permission error. Reuse this evidence
instead of checking each card.

For a new Muse branding site, use **Firebase Hosting on Spark as the first
choice**, preferably in the assigned Google project/account, following the
successful pilot. Check the current no-billing plan, access and terms, then
prepare and deploy homepage/privacy/terms and verify their public HTTPS URLs.
Do not make the user select from a hosting menu or research every provider first.
Preserve an explicitly assigned working site. If Firebase is unavailable or
cannot meet an actual requirement, diagnose that constraint and choose suitable
existing hosting, Cloudflare, GitHub or another supported alternative. Do not
add billing or buy services as an incidental setup step, or enable Google
Analytics merely to host the pages. Static branding pages and a working OAuth
callback are different capabilities; this preference does not choose a login route.

Publish truthful homepage/privacy/terms pages, free of private mappings, tokens
and draft-only notices. Describe Google and Muse/hosting processing accurately;
do not promise control over third-party advertising, analytics or retention.
Verify live pages without login, saved Branding/authorized domains, and the
actual **In production** Audience state. Record domain ownership, brand review,
scope review and any unverified-app warning separately. Publishing removes the
External Testing token condition, not all possible token expiration/revocation.

## Connect Drive and YouTube with the available route

Connect Drive through the native supported account/import route in
[Accounts](accounts.md), then verify the assigned workspace through the native
engine and deployed Space. Native owns transfers, coordination and receipt
writes. Use a host connector only as a supported native transport adapter after
proving byte-exact binary and semantic JSON I/O; do not add an independent
Space collector or uploader. A working built-in connector alone does not prove
that the native engine is connected. For upload assignments, also inspect its supported JSON receipt create/read
operations and access to the existing workspace's history folder; download alone
does not establish post-upload recording capability. For native coordination,
check semantic JSON readback plus pre-generated-ID/create-only support from
[native execution](native-execution.md) before choosing the connection route.
A video download does not prove that the same transport preserves JSON records.
If a connector cannot meet that contract, plan an authorized direct Drive API
connection at initial setup rather than requiring a second Drive login later.
The Drive account may differ from the YouTube account; keep that choice private
and dynamic. An existing connection backup can avoid another login when its
transfer to this VM is explicitly authorized. Keep the working connector intact.
Do not write a fake receipt
as a probe. Rclone, a Mac connector and the native Drive UI are alternatives, not
universal requirements. Verify access to the exact assigned file/folder.
Enabling an API, installing client JSON and granting account access are separate.

### Join an existing Drive workspace on a fresh VM

Check for pending jobs before import. For an authorized Mac connection backup,
match the Mac account and workspace first. If device control cannot open the Mac
app, ask the owner once for the displayed Drive email and workspace. Never infer
either from the Chrome profile. Verify the identity again after import.
Use the native connection export
and import. When using an attachment to cross devices, encrypt the export for
a one-time recipient key created on the destination VM. Verify the selected
attachment and ciphertext checksum, decrypt privately on the VM, and remove
temporary key and transfer files after successful import. Keep secrets out of
messages and logs. Verify the imported account through native Drive status.

When native Drive uses rclone, ensure the service can find a verified binary
after runtime replacement. On Muse hosts with ephemeral system packages and
persistent home, install it in a persistent executable location visible to the
service. If the binary disappears, restore it and check the saved connection
before requesting another login. After an observed runtime replacement, check
the native supervisor through the deployed Space, recover using the existing
cold-bootstrap procedure and repeat the bounded read. Preserve the active job
guards during recovery. Join the assigned existing workspace through
native registration. Confirm account, root and registration, then click Sync
status in the deployed Server Space and wait for completion. Compare package
and queue counts and a representative row with the same synced workspace.
Inspect differing review counts separately before changing any package status.

### YouTube channel on a new native Muse instance

1. Check the VM's native channel registry for the assigned channel. Reuse a
   working grant for the intended project, channel and scopes. An authorized
   private import of an existing matching client/token pair can also skip login.
2. For a new Muse channel use the maintained [Muse channel helper](../scripts/muse_channel.py).
   Resolve the assigned public handle to its UC ID before consent. Use a fresh
   local channel key, the assigned browser profile and the installed Desktop client
   for this assignment. Read these values per instance.
   Before starting the receiver, check VM egress to the token endpoint and both
   Google endpoints used by the helper (www.googleapis.com and
   openidconnect.googleapis.com). Exercise the same network path without a
   token; an HTTP response confirms reachability only. Resolve approval timeouts
   before starting consent. Use a fresh private filename per attempt. On
   FileExistsError check the native registry before deciding to retry.
   It follows Ajo's VM-side authorization and native registration with a real
   loopback receiver. On the device running the assigned browser, run
   `python3 muse_channel.py receive PRIVATE_NEW_FILE` inside a private directory.
   It prints a temporary loopback redirect. Only Python is needed on the Mac.
   When the owner operates through Quick Actions, prepare a standalone command
   on the VM with `python3 /installed/path/muse_channel.py receiver-command`.
   This prints a ready-to-paste Mac command from the maintained receiver without
   starting a receiver, OAuth or a timer. The generated command needs Python 3
   only; the Mac does not need a checkout, helper download or an invented local
   path. It creates a fresh owner-only callback file and prints the plain receiver
   address before consent. It never prints the callback code/state.
   The trusted adapter supplies that exact stdout as the waiting task's
   `command`, sets `replyKind:"loopback-redirect"`, and preserves both through listMuseTasks,
   getLatestMuseTask and muse-task-update. The native detail renders the Terminal
   Mac → Receiver address → Google login steps, Copy command and typed reply.
   Keep the instruction to the next action. Do not merely tell the owner to run
   a receiver, paste a placeholder filename, or require them to find a script.
   Accept only the printed plain loopback address through Send reply; the later
   callback file is transferred privately as described below, never via chat or
   the task reply. The bridge revalidates the reply kind/address before spawning.
   Use the reviewed native [desktop](../assets/muse-add-channel-receiver-desktop.png)
   and [narrow](../assets/muse-add-channel-receiver-mobile.png) receiver references
   for this waiting state, including the always-visible Task ID and chat-context
   controls. They are anonymous fixtures from `src/templates/muse_quick_actions.html`,
   regenerated by `tests/preview_muse_quick_actions.py`, not a separate UI
   implementation or live authorization evidence.
   The current native template remains the implementation source of truth.
3. On the VM, from the YtFusion checkout run
   `PYTHONPATH=src venv/bin/python /path/to/muse_channel.py connect --redirect REDIRECT --project PROJECT_ID --channel LOCAL_KEY --channel-id UC_ID --email AUTH_EMAIL`.
   Supply the installed client key with `--project-key` if required and
   `--earnings` for monetary access. Open the authorization link in the assigned
   browser profile and select the assigned channel in the Google channel chooser,
   including when one Gmail manages several channels. For an assigned Brand
   Account, use --allow-brand-alias with helper revision b94a111 or later. This
   accepts a Google Brand alias only after exactly one authenticated channel
   matches the expected UC ID. Keep exact email matching for ordinary accounts.
   For a new Brand channel, add `--save-brand-manager` alongside
   `--allow-brand-alias` only if the owner explicitly assigned the Gmail in
   `--email` as this installation's manager. The helper checks native support
   before login and requires the verified Brand alias and exact channel ID.
   Without that option, or on an existing VM, use
   [Channel Manager → Account](accounts.md#channel-manager-account-settings)
   on the VM. A separate Mac assignment does not change the VM.
   On headless Muse pass `--callback-file ABSOLUTE_NEW_VM_PATH` at startup,
   inside an owner-only directory (0700). Keep the printed consent URL private.
   The owner runs the Mac receiver when local shell access is unavailable.
   After consent use Muse device file transfer, stage the completed upload in
   the private VM directory, chmod 0600, then atomically rename it to the
   waiting path on the same filesystem. The helper consumes and unlinks it.
   Remove the Mac receiver output and any intermediate upload/URL files after
   handoff or expiry. Confirm cleanup on each device. If verification failed,
   check native registry before starting fresh; never replay a used code.
   With a private interactive terminal, deliver the file contents directly
   into the requesting terminal's hidden input through an authorized private
   handoff. Never put the callback in chat or command arguments. Remove the
   receiver file when consumed or expired. The VM verifies state, project,
   scopes, email and UC ID before native registration. Reopen the channel in
   native registry using its saved grant and verify channels.list(mine=true)
   returns the expected ID. When adding a second channel, verify the original
   channel separately. Check the backup result and report Space visibility
   separately if tested. The Cleo second-channel run verified this native flow
   on 3 December 2026, including monetary access and the existing channel.
   For app_blocked on a previous callback tab, bring an ordinary tab in the
   assigned profile forward before resuming. If the receiver expired, start a
   fresh session. Diagnose the reported validation failure before another login.
4. If the receiver or private handoff is unavailable, retain needs-action on the
   same task and restore the Muse Desktop connection before consent. Recheck
   native registry before creating a fresh receiver session.

Desktop loopback requires a real receiver reachable by the authorizing browser.
Do not copy a code from a failed loopback URL or revive deprecated OOB login.
Evaluate device flow against current Google app-type requirements and allowed
scopes, not just whether an API accepts a request. The pilot did not establish a
supported device-flow deployment; do not install a TV client as the default for
every server or promise full Analytics/revenue access through it.

**Field reference — VM OAuth experiment, December 2026.** Muse's run log
identified two instance-local scripts, `channel_begin.py` and
`channel_complete.py`. The VM initiated Desktop OAuth and Chrome on the Mac
handled consent. The Mac had no loopback receiver. The experiment consumed
four authorization attempts, including an exchange timeout and a certificate
validation failure during identity lookup. On the fourth attempt the native
`commit_channel` function registered the grant. Muse later inspected both files on the VM.
The begin script recorded the expected account. The completion script checked
scopes, refresh-token presence and email before registration. It queried the
channel identity but only printed its UC ID for operator comparison. Email
alone cannot distinguish multiple channels managed by one account. The scripts
also duplicated folder setup and depended on VM-specific paths and proxy CA
configuration. Use the native workflow above and explicitly match the UC ID.

For a resumed installation with a callback error in its history, check the
native registry before starting another login. In this experiment the VM
subsequently returned the assigned UC ID from `channels.list(mine=true)` and
the deployed Analytics Space completed a native Refresh. Those checks establish
that the saved connection works. For a fresh installation use steps 1–3 above.

Keep original client downloads when creating them: a later download may not
recover the same secret. Use supported private file/credential transfer with
owner-only permissions. Match client/project/channel before and after transfer;
never request tokens, passwords or auth codes in chat. Preserve existing grants.
For a CLI login, inspect the installed version's actual handoff/state contract
rather than assuming its process must remain alive; a URL or exited process
alone proves neither success nor failure. Exchange short-lived codes promptly.

## Continue autonomously within authorization

Navigate, read source, stage files, verify identities, and complete ordinary
confirmations whose facts you have verified. Once the user authorizes work,
continue until its outcome or a real blocker; do not wait for another “continue”
after each step. Group unresolved choices and prepare reviewable requests.
Legal terms, new credentials/grants, security warnings and host approval cards
follow the host's actual rules; a skill never grants or bypasses permission.

Collect known setup inputs in one short batch: role, account/profile mapping,
source/destination, branding contacts, privacy/timezone/cadence when assigned,
and separate local/Drive cleanup. Save answers and use reasonable app defaults
for routine choices. Prepare concrete approvals together when they are ready;
do not demand blanket consent to grants/terms whose scope is not yet known.
Explain available reusable host permission modes and their actual scope if the
user wants fewer prompts, but never change approval settings or blocked apps
as a side effect of onboarding. Reusable permission does not add tool abilities.

For a Mac assignment with named Chrome profiles, follow the desktop setup route
and use Muse Computer Control. An available desktop session needs no browser-extension setup. On a
permitted account chooser, select the exact assigned email yourself. Verify
the channel handle and Drive workspace independently when their turn comes.
Ask about identity only if the target is absent or ambiguous.

For Firebase CLI, keep the permitted Computer Control session open from the
fresh official login link through the account chooser. In a pilot, reopening
an old consent tab returned HTTP 400; the host had also reported
`app_blocked` when attempting to activate that window. These are distinct
observations. If Google rejects a stale request, check the CLI's logged-in
identity first. If login is still needed, start one fresh official flow and
match its session ID before completing the exchange privately. The pilot
reported selecting the assigned account and completing authorized consent
in the fresh session without a user click. Follow the permissions actually
shown and the host's approval rules for this instance.

When the user pauses the whole setup to choose a different channel, checkpoint
completed work and suspend all onboarding tasks, including queued retries and
independent Drive checks. Resume only on explicit instruction, using the new
channel assignment and reusing verified project, Hosting and client setup.

If the host blocks interaction on a Google sign-in page, respect that boundary.
Bring the user to the exact tab and group the remaining personal steps on that
page in one handoff (account selection if blocked, 2FA if prompted, consent).
Resume at the first permitted screen once completion is observable. Ask for
one completion signal only if the host cannot observe the transition. For a
full setup assignment, carry the same task through public branding URL checks,
OAuth, the Upload/Analytics native read/refresh checks and Connections inventory/
private-download checks before the final report.

Before asking the user to focus a window, copy a file or repeat login, inspect
supported computer/file-transfer controls and use them when allowed. Confirm
the right browser profile/window is visible; repeatedly waiting on an occluded
or wrong window is not evidence the page failed. Do not convert a local control
failure into a claim that all Muse instances lack that capability.

In the pilot Mac tool, `open_app` could launch Chrome, but the documented browser
control targeted existing windows without a profile selector and did not bring
apps to the foreground. Do not assume another agent's window-raising API exists
in Muse. When no supported profile-opening/focus route is available, ask once
for the intended profile/window to be prepared for login; do other preparation
first. This is a bounded initial handoff, not a requirement to keep the Mac in
front for VM uploads. Verify current tools before carrying this limitation to
another host/version; a locked/asleep Mac or blocked app is a separate condition.

## Channel dashboard during full first-run setup

When the assigned first-run setup includes Channel Analytics, install/register
the sibling ytfusion-channel-analytics skill and verify discovery. Read its
SKILL.md, dashboard/data references, bundled UI screenshots and Publishing
reference, plus its development-principles reference and the source's
`docs/CHANNEL_STATISTICS_PRODUCT_PRINCIPLES.md`. Build using the maintained kit
extractor at the assigned source revision and verify its manifest. Mount the
extracted native template/renderers/CSS/JS; screenshots verify parity rather
than defining a similar-looking replacement. Reuse the same private Library Space.

For both Channel Analytics and YT Upload Workspace, follow each UI reference's
source CSS procedure: use the assigned app's current styles/inline theme as
artifact build inputs, with matching component classes. Pass actual style
files/text to the builder, not screenshots alone. Keep CSS authoritative in
YtFusion, with generated copies only in build output. Compare typography,
colors, density and geometry at equal desktop/narrow viewports. An installed
guide or working data does not prove that the delivered visuals match native.
Inspect final JavaScript render/override structure as well as CSS: native compact
expandable channel summaries, draft/accepted/completed sections, Inbox selection
footer and Original/Extended source settings must not be replaced by a new card
system. Review expiry and technical IDs belong in detail, not the main upload stage.

Reopen each deployed Space from the Library for visual acceptance. Compare the
viewer canvas, heading, tabs and table against the matching native theme and
viewport. Check the background outside cards too. For Analytics, observe initial
snapshot loading and the settled channel/timestamp before pressing Refresh.
Reserve the first-refresh prompt for a confirmed empty snapshot. For a server
upload assignment, verify Server (VPS) on first open and reopen. A disconnected
Drive should show an unavailable Inbox; show zero totals only after a successful
read of an empty workspace. Record the observed result for each Space separately.
A settled “Local · This Mac” with YouTube / Google Drive tabs fails server-mode
acceptance. Reopen from the normal sidebar entry and verify the VM identity,
Upload Queues, Drive Inbox, Server Files and YouTube History. In both viewers
check the full viewport with an empty or short table: a pale canvas under a
dark theme or unreadable heading fails visual acceptance even if Refresh works.
Fix the launch mode or theme root and reopen before marking the Space ready.
Set the installation's native shared device name to `Muse · <assigned Muse
account name>` using the device-profile procedure in [Native behind
Space](native-space.md). Verify the saved name and its published device report;
new setup is incomplete while queue ownership still relies on a generic VM
hostname. Keep the device ID and registration intact when naming an existing
installation.
For a fresh headless Drive grant use the [Drive helper procedure](accounts.md).
These visual checks can run before any credential transfer.

Full channel-stats-style setup includes Statistics and the read-only Publishing
overview, English labels by default, filters, charts, available earnings/RPM,
Privacy, separate refresh timestamps and the user's chosen Analytics chat.
Include the modal Content catalog with independent Catalog / Performance /
Earnings Load/Refresh. Optional groups start unloaded; do not scan the full
catalog or prefetch every report during setup. Load one uploads page at a time,
batch its performance metrics, reuse saved Reach, and preserve per-period caches.
Plot Views and Engaged views together; expose subscriber total/growth and the
separately loaded original-video-length card. Use Overview/Content/Reach/Traffic/
Audience/Revenue, with Earnings/RPM in Revenue and Impressions/CTR in Reach.
Lead Overview with Views, Engaged views, watch time and subscriber change before
the graph; place viewing averages/runtime/saved Reach below. Verify the current
contracts instead of copying a pilot account, sample data or fixed Gmail.
Record source/skill revisions and verify the delivered viewer. On visual-only
updates, missing revenue permission stays explicit without a new grant just for
a screenshot. Full onboarding follows the combined consent procedure above.
An uploader-only assignment does not require creating this dashboard.

On an assigned update, reconcile source/skill changes with the existing artifact;
updating the repo or installed skill does not update the artifact automatically.
Preserve its identity, snapshots, connections and chat preference. Schedule
editing/upload actions remain separate from read-only dashboard setup.

## Finish with evidence, not a readiness promise

Read the [upload workflow contract](upload-workflow.md) **before** implementing
the first uploader. Source metadata alone does not include every YT Upload default
or finishing operation. Check actual source, scopes, API activation and channel
eligibility; fix the relevant missing leg without repeating all onboarding.

When authorized, prove download identity/size/hash, then one assigned upload and
its settings, thumbnail, playlist, recognized Drive history and selected cleanup.
Report each stage separately. A missing history receipt or retained cleanup is
pending work, not an excuse to upload again. Before recurring operation, resolve
cadence/timezone, publication intent, overlap control and durable recovery using
native queues and [Native behind Space](native-space.md). Do not infer these from a successful private
upload. Regular Studio, render and sustained Live need their own assigned proof.

Maintain private operational evidence and assignment state. Skill authorship and
repo publication belong to the maintainer unless the user explicitly delegates
them; running this skill does not authorize Muse to rewrite its shared guidance.

Upload Workspace setup also proves the
[native Drive state contract](../../ytfusion-upload-workspace/references/native-drive-state.md):
manifest identity survives import, peer assignments exclude the same package
from Ready/selection, and cleaned-up uploaded packages remain represented.
Check the deployed bridge/native projector/viewer and native admission boundary
with bounded fixtures plus assigned real metadata; a local draft test alone is
insufficient. No Space-side operational store is required.

For full Analytics onboarding, also follow the current Channel Analytics data
contract for Reporting activation, a reused Reach Combined job, pending/history
coverage, manual cache refresh, and API/project identity. Collect the dynamic
project manager/channel/Drive assignment once; no pilot Gmail or project is a
default. Use the bundled native screenshots (including Traffic, Browse and API
info) plus current source when briefing an artifact builder. Verify the actual
executor/backend refresh action and the same existing private artifact; pulling
the skill repo or swapping images alone does not implement these behaviors.

Check the assigned VM's network transport before diagnosing Google setup from a
timeout. Some VM tools use an approved proxy path that an SDK does not pick up
automatically. Preserve TLS verification and use bounded requests; keep network
approval, API activation, OAuth grants and report availability distinct. If this
host rejects empty YouTube upload-status PUTs with 411, use only the opt-in
[maintained framing hook](../assets/native-space-reference/host/pyhooks/README.md).
It carries an empty entity with valid chunked framing; it must not add JSON,
reinsert a video or bypass the approved proxy/TLS path. Verify actual wire
framing and the native same-session recovery test; an invalid-session probe
is transport evidence, not a successful live upload. A Reach
connection failure does not block other reports or the cached dashboard. Resume
from durable checkpoints after a host response failure rather than repeating
account setup, completed fetches or artifact creation.

For Connections acceptance, follow the [owner download checks](connections.md#owner-downloads-in-a-muse-space). Verify all three populated tabs in the production owner browser, including a repeat download. Report empty inventory separately.
Verify the [per-row access check](connections.md#verify-a-saved-connection)
and recent counts with a synthetic fixture. Use actual Google access only
for the assigned account and requested check.

### Muse Quick Actions

After verifying the private service and login, mount the Quick Actions shell
from `/fitur_tambahan/agent_setup?tab=quick-actions` in the owner's private
Space. Reuse the existing artifact when present. Show the setup checkpoint
before all operational Spaces are ready. Keep unfinished destinations unavailable
until their ownership and routing are verified. As each Space comes online,
bind its compact YtFusion panel's `openMuseSystemStatus` to this same owner's
**Quick Actions → System Status** when supported. Resolve the destination on
the assigned host. Set `page.museInitialView = "system-status"` before mounting
the destination, or use its supported `#system-status` fragment. If the host
cannot open that view, omit the callback and keep the local check and manual
navigation hint. Use `src/templates/muse_quick_actions.html` and its
native styles, including the expanded action's tinted heading, thin left
accent and solid lighter body with a visible boundary. Keep the rest of the
native palette intact. Use the real application view for deployment. The
`preview=1` route is a local demonstration with synthetic accounts and
disabled actions.

When rendering the template for a standalone Space, use a Jinja loader
rooted at the assigned app's `src/templates`. The base shell must include
`head_styles`, `content` and `scripts` in that order, with the matching
`src/static/css/agent_setup.css`. Preserve the inline guide CSS, SVG symbols
and guide renderer from `partials/agent_setup_guide.css`,
`partials/agent_setup_art.html` and `partials/agent_setup_guide.js`.
Mount owner adapters before the Quick Actions renderer runs. Check that
the published viewer contains no sample tasks. In **System Status**, verify
that opening **Sign-in & session** can show **Session flow**, switching to
**Connection map** preserves form state, and closing the section restores
the map. On narrow screens check that the guide fits above the details.

Preserve the single **Check now** action beside the YtFusion observation age.
Entering **System Status** can request a fresh session check once the last
result is a minute old. Keep **Refresh setup** scoped to setup evidence.
Install the owner-only [Connections bridge](../assets/native-space-reference/connections/README.md)
to bind `getMuseConnectionSummary` separately from `getMuseSetup`. The map
reports recent access checks for each service. For a current Google check,
open the relevant **Connections** backup tab and press **Check access** on
the selected row. Loading a map must never call Google.

Resolve the `data-muse-action` links to this owner's
Drive Inbox and Upload Queues views, Channel Analytics and Connections Spaces. Discover their
actual destinations on this account. Schedule, performance, upload diagnostics and Add Channel forms prepare commands for
the user. Add Channel shows the Muse Desktop requirement in the form and
pending detail. Its server-side task template instructs the worker to verify
current desktop readiness through device tools before OAuth, including when
dispatched from a browser. A readiness recheck may start on the same task even
if a previous observation was offline. A missing desktop
connection retains needs-action on the original task with a precise open-app
instruction. Keep daily action templates usable from browser.
For direct submission, install an owner-scoped dispatchMuseTask({action, fields}) on the native page element before its script mounts. Map the four fixed action IDs to validated server-side task templates. Use the supported private agent task dispatcher, coalesce pending duplicate submissions, and return {taskId} only on actual acceptance. Preserve scope restrictions in the native prompts. Leave the native copy flow active if no verified dispatcher is installed. Queue preparation opens the native package and queue picker. Keep the performance refresh opt-in and diagnostics read-only. Preserve the editable inputs and selectable output
when clipboard access is unavailable. Opening the page must not start OAuth,
enqueue a video, export credentials or refresh analytics. Reopen the published
Space and check each destination. Test copying a sample command only in clipboard mode.

#### Setup Assistant

Use [setup.ts](../assets/native-space-reference/health/setup.ts) beside the
[health adapter](../assets/native-space-reference/health/README.md). In the
privileged host, expose `createMuseSetup({requireOwner, readSetup}).getMuseSetup`
through the verified private transport. Bind `installMuseSetup(page, api)` to
the Quick Actions element before its script mounts. Dispose it on owner change
or unmount. **System Status** requests the snapshot on entry and on **Refresh
setup**. Reading setup must not dispatch work, scan Drive, contact Google,
start OAuth or create a schedule.

Implement `readSetup` as a read of the current owner's reconciled
[private checkpoint](setup.md#keep-a-private-instance-assignment). Bind it to
the verified installation. Return only the following evidence to the adapter.

- Set `mode` to `fresh` only after establishing a new installation. Use
  `existing` for a known installation, even if older records are incomplete.
  Set `checkedAt` to the ISO time of the observation. Return `null` on an
  uncertain assignment. Unreadable state never authorizes initialization.
- Map the four rows above to `milestones.appAndSkills`, `service`,
  `accountsAndSpaces` and `finalChecks`. Supply `true` for verified evidence,
  `false` for a known pending step and omit unverified facts. A healthy
  YtFusion session alone establishes neither setup completion nor Google access.
  Review existing evidence and continue only missing work. Never reinitialize
  identity, repeat OAuth, or replay jobs to produce a percentage.
- Supply full verified `appRevision` and `skillsRevision` from the running
  installation and active skill discovery. Record verified availability in
  `activeSpaces` under `quickActions`, `upload`, `analytics` and `connections`.
  The viewer receives short revisions and a count only when all four Space
  states are known. A checkout or build manifest alone cannot prove deployment.
- Link only an existing owner-scoped setup `task` with its public `taskId` and
  observed `state` of `running` or `needs-action`. For the latter, optional
  `nextAction` is one of `open-desktop`, `connect-drive`, `connect-channel` or
  `check-now`. Open the saved task for details. Keep commands, private
  request IDs, file locations, credentials and raw records out of this projection.

On existing installations with no active setup task or pending milestone,
**System Status → Installation** shows the known revisions and verified
Space count when available. Expand **Setup Assistant → Setup history** for
an optional review. If all four milestones are unknown, the percentage and
stage list stay hidden. Retain any partial evidence and keep actual tasks
and pending stages visible. Review the checkpoint without reinstalling.
**Verification pending** covers checks still outstanding or unavailable.
**Open task** needs the matching owner task in the list or the supported
`openMuseTask` action.
If the host cannot read the checkpoint, omit the API and use **Copy setup
request** to review the saved evidence in the same private account.
The local guide links to **Existing Muse**. Keep session recovery
in [Sign in again](muse-relogin.md). Verify the owner viewer shows the same
checkpoint after reopening and that an unsupported host shows no invented
progress. Record those checks separately from first-run evidence.

#### Task progress and chat delivery

Track accepted tasks by the dispatch receipt. Show the action, target, last update
and a progress link in the Space. Preserve active tasks and history across reloads.
Before a task or continuation calls native, follow
[routine availability and recovery](native-space.md#routine-availability-and-recovery).
During setup, wire each Space to the same guarded engine recovery path and
record which cold-start/replacement recovery was actually observed. A stopped
engine is a service condition, and the saved task must retain its real outcome
or pending input. Reuse local health checks on open/resume and existing polling;
background checks while Space is closed need a supported, explicitly assigned
schedule and cadence.
Use one owner-private side chat named “Muse Quick Actions” for progress. Include
the same task ID and the actual outcome there so the owner can follow a request
without asking in the main chat. When a task needs input, state the next action.
Distinguish an ended worker from a successful operation. For example, an expired
Add Channel handoff must retain its expired outcome even after the owner closes
the task. Closing a task must not start another authorization attempt.

Show immediate feedback at the point of submission. While awaiting dispatch,
show Mengirim. On a real receipt show Diterima, the action, target and a
detail link. Use Sedang diproses only after a recorded worker start. For an
authorized active relay, post a short acknowledgment to the owner's progress
chat at the earliest supported event, then post the outcome. When chat can
only post later, explain the verified timing beside the Space receipt.
Respect pauses and leave the result available in **Tasks** even if chat
delivery is unavailable. Deduplicate by task ID, stage and bound
thread ID. Bind delivery to the stored owner-private thread ID and validate that
exact destination before sending; never choose it from the active chat or a
matching title. Include needs-action outcomes in the result relay. A message in
another thread is not delivery evidence. Keep delivery state separate from
task outcome. Verify sending capability in the actual spawned worker. A worker
with only chat list/read access must persist the outcome for an authorized
parent relay. Verify what wakes the relay without user input. When delivery
is unverified, direct the owner to **Tasks** without promising a chat update.
Confirm each delivered stage by reading the matching receipt in
that thread. If sending or readback fails, retain the pending delivery and
reconcile by receipt and stage before retrying. If the task already finished,
report its outcome directly. Preserve the original timestamps for any historical
events. Report a late message as late. Avoid adding recurring paid work by default.

Use the native Quick Actions status renderer for all Spaces. Before its script
mounts, install openMuseTask(taskId) to reveal the matching persistent detail,
and getLatestMuseTask() to read the most recent owner-scoped record or null.
Map executor records to {taskId, subject, state}, with subject containing the
action and target and state one of queued, running, needs-action, connected, succeeded, failed,
expired, closed. After dispatch, forward changes to the page element as CustomEvent
muse-task-update with the mapped record in detail. Supply the current state
in the dispatch receipt when available. Reuse existing status polling or
subscriptions and send the current record after the receipt renders. Let
native render the inline feedback and latest task on reopen. Remove duplicate
status banners in the adapter. Keep actual execution, persistent records and
verified private side-chat delivery in the owner-scoped bridge.

Quick Actions task states use the native compact renderer and semantic color
labels. Reuse `docs/MUSE_QUICK_ACTIONS_ACTIVITY.md` from the assigned app revision
for navigation, fields, clipboard fallbacks and continuation. Opening an action
reveals inputs; an accepted dispatch opens its receipt. Preserve the selected
task, typed replies and scroll during updates. Use native `channel_id` / `handle`
fields for Add channel instead of maintaining a divergent Space-only form.
For a receiver step, use the maintained receiver-command output and typed
replyKind above. The worker records the known pending-input kind, and the trusted
adapter derives the command from the maintained generator, without accepting
arbitrary shell text from a worker. Map any supported structured outcome schema
through its service/store/projection; do not hardcode command to null. Preserve
command, optional commandLabel/commandHint and replyKind in all public records.
A terminal worker event must not remove those fields while
the owner input remains unresolved. Test the actual pending receiver detail,
Copy command (including clipboard refusal), valid plain redirect submission and
rejection of a callback containing code/state. Do not claim this path ready from
a needs-action label alone. For an existing affected task, enrich only its missing
instruction fields or derive the known receiver step in projection; preserve ID, actual outcome,
input request, grants and worker-source evidence, and do not restart consent.
For any action needing owner input, persist the exact question and current
request ID. Advertise direct reply only for a real durable continuation; keep
the existing task ID and revalidate the current choice and permission. A copy
fallback displays selectable text when clipboard access is denied in the iframe.
A supported spawn operation can implement continuation by binding a new worker
to the original task/request and reconstructing its saved authorized context.
Keep the original owner-facing ID, record child IDs internally, deduplicate and
verify worker acceptance. The public `replyHandoff` is null/pending/accepted/failed
for the current `replyRequestId`. Pending locks sending, accepted confirms worker
acknowledgement, and an observed failed handoff enables retry. The optional
`replyMuseTask` response includes accepted plus handoff and the current record;
keep polling saved state while pending. Reuse the app's full protocol in
`docs/MUSE_QUICK_ACTIONS_ACTIVITY.md`. SDK worker completion and task completion have separate
timestamps when an input request remains unresolved.
Persist workerFinishedAt only when the SDK supplies its terminal timestamp.
When it supplies terminal status without a timestamp, record the first observed
terminal time once as workerTerminalObservedAt. Keep that observation separate
from outcome/finishedAt and never present or backfill it as the worker finish
time. Unavailable historical SDK status leaves both worker fields unknown.
While the viewer is open, observe saved task state even after the SDK worker
ends so late outcomes and organization changes appear without reopening. Pause
while hidden/unmounted and reconcile on return; this is not a Google refresh.
Workers record their result or explicit unresolved question before finishing.
For the supported Muse task dispatcher, prepare a private one-use outcome
capability before the initial spawn and use its concrete completion action
through expectsAction "recordDispatchOutcome". The callback validates the
capability, original task and result scope, then persists both outcome and an
audit source event before SDK completion. Keep raw capabilities private. A
coordinator-written outcome is identified separately. Use the assigned app's
initial-worker acceptance section in docs/MUSE_QUICK_ACTIONS_ACTIVITY.md.
Verify one owner-clicked bounded read: its own worker callback event precedes
worker completion, the open detail updates, and the same ID survives reload.
Other action-specific completion gates still apply. If that SDK cannot deliver
the completion action, explain the concrete limitation before claiming ready.
Keep unresolved owner input as needs-action; worker completion or success words
inside a partial diagnostic report must not mark the whole task complete.
Explain a missing outcome honestly in Failed details.
Keep the native detail's Task ID, Copy task ID and Copy task context visible
outside Technical details. When the owner pastes that context into another chat
on the same account, inspect the original saved task and existing worker first;
do not dispatch a duplicate. If work completes through that chat, verify the
native result and persist the terminal outcome on the same task ID through the
typed `settleDispatchOutcome` service action. Install this bridge during Quick
Actions setup, separately from the initial worker callback and task organization.
The verified Add Channel input is
`{taskId, expectedRevision, verdict:"connected", evidence:{registryName, targetUcId}}`.
The evidence fields identify the registry entry and target, not proof of success.
Require owner mutation authority, not merely permission to read task status or
a worker's callback capability. Validate the actual platform caller context;
an owner-named helper is not proof that its gate rejects viewerless/read-only
delegates. Verify the legitimate owner-chat invocation still works after this
check. If the host cannot attest that delegation, explain the exact supported
owner action instead of weakening the gate or claiming chat-only completion.
The caller supplies references; the service
verifies the native result itself. For Add Channel, match the exact UC ID and
local grant; if the original assignment lacks an ID, require a unique binding
from its requested handle/name and saved helper evidence. Never rewrite the
original assignment or trust caller-supplied success booleans. Other actions
retain their feature-specific completion gates.
Record cross-chat reconciliation provenance, preserve
the original events and clear fulfilled input/command fields. A chat answer or
history event alone is insufficient: verify the updated list/detail and reload.
Unknown host-provided chat/actor identity stays explicitly unknown, never invented.
Verify duplicate settlement is a no-op, stale revisions/mismatched targets and
unauthorized callers are rejected, and late worker events cannot restore a
resolved question. Use isolated fixtures for rejection paths; do not create a
Google login/upload or modify an unrelated production task just to test setup.
Follow the app's “Completion through another chat” contract; never reuse a
consumed initial-worker capability or mark success from wording alone. If the
host lacks a settlement action, report that gap explicitly.
Use explicit Copy task ID / Copy reply for Muse labels. Task organization uses
the optional owner-scoped controlMuseTask bridge and availableActions per record.
End requests scoped cancellation; Archive and reversible Trash preserve results,
receipts and events. Dates use actual createdAt/updatedAt in the installation
timezone. Persist organization on the service, not only in a browser. Follow the
app contract for confirmation, revision checks, stopping and Restore.
Reuse the native bulk selection toolbar for Archive, Restore, End tasks and
Move to trash. Reuse the native 5/10/25/50/100 rows selector (default 10), range
count and Previous/Next footer; do not restore the former five-row/Show all UI.
Select page affects only the current page. Select all N matching selects the
supported IDs in the loaded filter/search snapshot across pages, with the
off-page count visible. Preserve selection across pages and page-size changes;
clear it on filter/search changes. Polling must not implicitly select new tasks.
Paging uses saved task records and never triggers Google or dispatch requests;
controls show eligible counts from each task's availableActions. The renderer
reuses controlMuseTask sequentially with current revisions, confirms End/Trash
once per group, and stops on an unconfirmed mutation. Preserve its progress,
partial-result and late-readback feedback. Do not replace it with a Space-only
bulk executor or infer successful cancellation from an accepted stop request.
Verify the updated renderer with isolated fixtures; live bulk organization uses
only authorized QA records and restores them afterward. Never stop operational
jobs merely to demonstrate the bulk UI.
Use the anonymous native pagination references
[desktop](../assets/muse-tasks-pagination-desktop.png) and
[narrow](../assets/muse-tasks-pagination-mobile.png), generated from
`tests/preview_muse_quick_actions.py`. They are fixture evidence, not a separate
stylesheet or proof of a production bulk mutation.

Set `page.museChatDelivery` from the current owner's verified relay state before
mounting Quick Actions. Leave periodic delivery off unless separately approved.
Preserve the configured cadence and any pause during updates. Remove legacy
static delivery footers, including the old ten-minute notice. Account names,
past receipts and the YtFusion session renewal schedule cannot establish the
current chat cadence.

| Verified delivery capability | Value on the native page | Chat notifications |
| --- | --- | --- |
| Enabled recurring relay with a confirmed positive safe integer interval in minutes | `{mode: "scheduled", enabled: true, intervalMinutes: N}` | Every N min |
| Parent relay confirmed to run when Muse is active | `{mode: "when-active"}` | When Muse is active |
| Confirmed owner pause | `{mode: "paused"}` | Paused |
| Missing, disabled without evidence of a pause, inaccessible or ambiguous | Omit or delete the property | Not verified |

When the observed state changes, replace or delete the property first, then
call `page.dispatchEvent(new CustomEvent("muse-chat-delivery-update"))`.
The native renderer rereads the property for active receipts and **System
Status → Automation → Chat notifications**. A legacy interval alone or
`enabled: false` must never show a scheduled cadence. Clear the previous
owner's value on teardown. This is a display update only. Never create,
resume, reschedule or send a message to populate the label. Keep delivery
receipts and their timestamps in the task detail.

For assigned installation acceptance, submit exactly one read-only **Upload
issues** diagnostic from the owner browser. Use the same receipt for all
checks, even on a fresh installation with empty history.

1. Observe feedback beside the submitting button and open **View task** for
   the accepted ID (**View steps** for pending input or **View result** if
   already terminal). Verify the delivery notice reflects the installed mode
   while queued, running or stopping and disappears on completion.
2. After completion, reopen the Space and click **View result** above the forms.
   Match the ID, target and native outcome.
3. For a paused or unavailable relay, confirm the **Tasks** result and
   matching chat status. Leave delivery untested. For an enabled and
   authorized relay, open the configured side chat. Without posting the ID or
   prompting the agent, verify when the acknowledgment appears and when the
   outcome appears for that ID. Record observed delivery times separately from
   worker event times.
4. If the enabled relay missed the outcome, report “Space lulus, chat belum terverifikasi”.
   Diagnose the existing receipt and reconcile the missing outcome once.
   Historical recovery proves recovery only. After an actual delivery fix,
   run one fresh diagnostic to verify automatic delivery without prompting.
