# Keep operating skills aligned with application changes

Use this when assigned to maintain YtFusion source, skills or their onboarding
instructions. Routine uploads/reports use the existing guides and assignment;
they do not require editing repositories.

## Choose the affected guide

| Source change | Guides to review |
| --- | --- |
| YT Upload queue/modes, timing, cancellation, retry | [YT Upload](yt-upload.md), [Native behind Space](native-space.md); current docs/yt-upload-channel-queue-plan.md and dispatch/reschedule handlers |
| Drive Inbox/Upload Queue/History UI or Space-to-executor contract | [Upload Workspace](../../ytfusion-upload-workspace/SKILL.md), its [workspace contract](../../ytfusion-upload-workspace/references/workspace.md) and [native captures/source map](../../ytfusion-upload-workspace/references/ui-reference.md) |
| Payload/defaults, Original/Extend, receipt, history or cleanup | [Upload workflow](upload-workflow.md); package, uploader, receipt and completion helpers |
| Private Telegram pairing, alert timing, settings or routes | [Private notifications](yt-upload.md#optional-private-yt-upload-alerts), [Muse onboarding](muse-onboarding.md), [Muse Telegram](muse-telegram.md) and the [host helper](../scripts/muse_telegram.py). Test saved choices and activation against synthetic native state. Keep Space free of notification controls. |
| Channel Statistics, Publishing, chart or metrics | [Analytics skill](../../ytfusion-channel-analytics/SKILL.md), its data/dashboard/Publishing references and [visual source map](../../ytfusion-channel-analytics/references/ui-reference.md) |
| Google project/API/scopes, OAuth, branding, domain setup | [Google project](google-project.md), [Accounts](accounts.md), [Domain/VPS](../../ytfusion-domain-vps/SKILL.md), [Muse onboarding](muse-onboarding.md) |
| Agent Setup instructions, install/update/discovery or Muse implementation boundaries | [Setup](setup.md), [Maintenance](maintenance.md), [Muse onboarding](muse-onboarding.md), [Native behind Space](native-space.md), [Muse contract](muse-contract.md), package README, affected agents/openai.yaml and the app's src/static/js/agent_setup.js |
| HDS workflow exposed to an operating agent | Relevant [HDS guide](../../hds-home-production/SKILL.md) and the installed app's product/feature guidance |

Read only the changed behavior and its direct consumers. Distinguish HDS's Muse
media provider from Muse operating as an upload/Analytics executor; a change to
one does not require rewriting the other's instructions.

## Close the same change

1. Establish the app and skill revisions and preserve existing dirty work.
   Compare the assigned source diff with the relevant guide, including linked
   helpers/partials and actual request/response fields. Reuse an existing skill
   checkout; a clone alone is not proof that its installed copy is current.
2. Update instructions when an agent's decisions, defaults, fields, controls,
   recovery or completion evidence change. Keep new Muse setup on the required
   native_app + Space route; legacy agent_executor documents are maintenance
   context only, never new-setup alternatives or failure fallbacks. An internal refactor can leave guidance unchanged; state
   briefly why it remains valid. Do not turn a pilot account or one user's job
   into a default for every instance.
3. For a UI change, update the source map and reviewed synthetic screenshots
   when their baseline changes. Inspect the source and images before briefing
   a builder; the user should not need to supply screenshots for normal setup.
   Preserve real-data/permission/privacy requirements regardless of the fixture.
   Muse UI builds reuse the assigned app's current CSS/template styles; derive
   generated artifact assets from that source, not a separate skill stylesheet.
   Check final inline/theme overrides, computed typography/geometry and same-size
   captures as well as data behavior when closing a visual update.
   For prompt changes, align the app entry point, README and onboarding reference.
   Keep the shared Muse contract linked from affected skill entry points; preserve
   the same navigation order and completion claims in copyable/default prompts.
4. Validate changed manifests, relative links and examples. Execute a changed
   helper on disposable data; visually inspect refreshed images. Use existing
   focused app checks for changed code, not a broad unrelated suite. A documented
   procedure or fixture is not live Google/Muse/production evidence.
5. Report the skill files updated, or why no skill change was needed, with the
   relevant verification. When publication is assigned, publish each repo through
   its own workflow and verify Publish Shared for an app source push as required
   by the installed runbook. Preserve other work and never publish credentials.

Record installed copies and discovery separately from repository revisions.
When instance updates are assigned, inspect work in flight, synchronize supported
skill metadata without replacing host policy, then adapt the existing executor
or artifact to the relevant contract changes and verify it on that host.
Keep its identity, grants, ledger, snapshots and jobs. Updating a repo does not
change a running worker, an installed skill copy or a generated Muse dashboard.

When an API or Google setup contract changes, check the native wizard's API
list, persisted project schema/defaults, project-specific links, Agent Setup
prompts, README onboarding, Google project/accounts guides, and Muse onboarding.
For Analytics cache/refresh changes also update its data contract, dashboard
brief, screenshot/source manifest and the assigned executor/artifact. Keep
recorded readiness distinct from activation, actual grants and available data.

## First-run claims

For Muse onboarding changes, inventory procedural knowledge already supplied to
the test account before evaluating it. Reconcile extra chat instructions into
muse-onboarding/setup or the maintained kit as appropriate. Keep user-specific
choices and observed host facts in private assignment, not reusable instructions.
Check the app-generated prompt and README entry against the same runbook. A
resumed/coached instance proves only that assisted path; new chats do not erase
account memory, installed files or grants. Report clean first-run validation as
pending until an untouched instance completes it without technical coaching.
