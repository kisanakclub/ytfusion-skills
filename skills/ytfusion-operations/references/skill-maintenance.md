# Keep operating skills aligned with application changes

Use this for assigned source, skill or onboarding changes. Routine operations
reuse installed guides. Read the matching sections and direct consumers. Give
each contributor the task, relevant paths, shared findings and checks still
needed. Reuse valid evidence across agents.

## Choose the affected guide

For app workflow or label changes, look up the feature in the app's
`docs/ARCHITECTURE_MAP.md` when available. Update only affected diagrams
and tutorials with the code. Check the overview if routes between features change.

| Change | Start here |
| --- | --- |
| YT Upload UI in Muse | [Upload Workspace](../../ytfusion-upload-workspace/SKILL.md), [native CSS](../../ytfusion-upload-workspace/references/ui-reference.md#reuse-the-current-native-css) and the affected component. Use [dialog and mobile checks](../../ytfusion-upload-workspace/references/ui-reference.md#dialog-and-mobile-checks) for overlays or sizing. |
| Upload controls, queues, timing, cancel or retry | [Workspace contract](../../ytfusion-upload-workspace/references/workspace.md), [YT Upload](yt-upload.md#queue-and-schedule-contract), `docs/yt-upload-channel-queue-plan.md` and relevant dispatch/reschedule handlers. For bridge changes follow [Native behind Space](native-space.md#reuse-the-actual-product). |
| Defaults, Original/Extend, payloads, receipts, history or cleanup | [Upload workflow](upload-workflow.md) and the affected package, uploader, receipt or completion helper |
| Private Telegram | [Notifications](yt-upload.md#optional-private-yt-upload-alerts), [Muse onboarding](muse-onboarding.md), [Muse Telegram](muse-telegram.md) and [host helper](../scripts/muse_telegram.py). Test saved choices and activation on synthetic state. For the [owner-only Upload summary](../assets/native-space-reference/yt-upload/README.md#private-telegram-status), verify host filtering and the header on desktop and mobile. Keep controls outside Space. |
| Statistics, Publishing, charts or metrics | [Analytics](../../ytfusion-channel-analytics/SKILL.md), affected data/dashboard/Publishing contract and [visual map](../../ytfusion-channel-analytics/references/ui-reference.md) |
| Google API, OAuth, accounts, branding or domain | [Google project](google-project.md), [Accounts](accounts.md), [Domain/VPS](../../ytfusion-domain-vps/SKILL.md) or [Muse onboarding](muse-onboarding.md) as applicable |
| Setup, update, discovery or execution mode | [Setup](setup.md), [Maintenance](maintenance.md), [Muse onboarding](muse-onboarding.md), [Native behind Space](native-space.md) and [Muse contract](muse-contract.md) for the affected platform |
| HDS generation | [HDS](../../hds-home-production/SKILL.md) and installed feature guidance. The Muse media provider and the Muse host have separate roles. |
| Animation from a still or stream-copy repeats | [Motion Loop](../../motion-loop/SKILL.md), [stream copy](../../motion-loop/references/stream-copy.md), [Regular](regular-studio.md) and [Live](live.md). Verify with synthetic media. |

## Close the same change

1. Check both revisions and local diffs. Preserve existing work. Compare affected
   code, helpers, fields and controls against current instructions and examples.
   Update only changed decisions, procedures or evidence. Explain briefly when
   guidance still applies. Keep user-specific choices private.
2. For UI work, inspect current source and relevant synthetic captures before
   briefing a builder. Refresh the map, manifest and reviewed captures when
   their baseline changes. Follow the [Muse contract](muse-contract.md)
   for host boundaries and [acceptance](muse-contract.md#required-acceptance-for-the-changed-portion).
   Align Analytics data/cache changes with its dashboard brief and assigned artifact.
3. For Agent Setup or discovery, reconcile `src/static/js/agent_setup.js`, README,
   onboarding, affected `agents/openai.yaml` and skill entry points. Keep the
   contract linked and navigation and completion claims consistent. For Google
   setup changes check the wizard API list, saved schema/defaults, project links,
   prompts and guides. Distinguish saved choices, activation, grants and data.
4. Validate changed manifests and examples. From the skill repo, check local
   links with `python3 -m unittest discover -s tests -p test_guide_links.py`.
   Test changed helpers on disposable data and run focused checks for affected
   code. Keep fixtures and live evidence separate.
5. Report affected guides and verification limits. Publish only when assigned,
   using each repo's workflow and verifying Publish Shared for app pushes.
   Protect credentials. For assigned instance updates, check work in flight,
   sync supported skills and discovery while preserving host policy, then adapt
   and verify the same deployed viewer or executor. Keep identity, grants,
   ledger, snapshots and jobs. Report each result separately.

## First-run claims

Check what the test account already knew. Move reusable setup guidance from chat
into onboarding, setup or the maintained kit. Keep account facts private.
Report clean first-run validation as pending until an untouched instance
completes setup without technical coaching. A new chat retains installed
files, account knowledge and grants.
