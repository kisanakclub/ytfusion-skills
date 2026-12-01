# Native-compatible execution across devices

Read when implementing or repairing a Muse worker that shares a Drive workspace
with native Mac/VPS uploads. This is an implementation contract, not an upload
assignment or permission to initialize/migrate a workspace. Routine jobs reuse
the verified adapter. Read the assigned current source before adapting it.

## Reuse the native state machine

| Boundary | Native source / entry points |
| --- | --- |
| Workspace and export binding | `hds_upload_coordination.py`: `UploadCoordination.binding`, `prepare`, `export_key` |
| Source needed by a durable queue | `SourceAdmissions.prepare`, `verify`, `_needed`, `reconcile` |
| Shared transactions | `hds_drive_coordination.py`: `Chain`, `registry_transition`, `package_chain`, `package_transition` |
| ID-pinned transport | `hds_drive_coordination_transport.py`: `DriveCoordinationTransport.generate_ids`, `read`, `create` |
| Attempt permission and acceptance | `hds_upload_journal.py`: `UploadJournal.begin`, result persistence, `recorded`, `resolve_absent`, startup recovery |
| Finishing / retry | `hds_youtube_upload.py` upload/queue completion path; the installed resumable transport and finishing callbacks |
| Receipt / disposal | `hds_drive_upload_bridge.py` receipt builder/validator; `CleanupCoordination`; `hds_upload_cleanup.py` reservation and disposal |

For a native engine behind a Space, call the actual native controller/API via
[the private host bridge](native-space.md); do not rebuild the protocol below
in Space. The adapter details here apply when an independent executor is
explicitly assigned.

Inspect imports, then reuse pure reducers/Chain/identity/receipt helpers with an
injected supported transport where possible. Keep host code in the instance's
maintained adapter; do not copy Private engines into the skill repository.
Do not import `src/app.py` or start native YtFusion in `agent_executor` mode.
A local log/SQL transaction coordinates only that instance. Device activity is
advisory, as explained in [Drive state](../../ytfusion-upload-workspace/references/native-drive-state.md).

## Establish the actual binding and transport

The registered ready marker supplies coordination folder ID, registry ID and
scope, plus pinned legacy-history evidence when present. Validate it against the
job's saved workspace, account/connection and source identity on every relevant
boundary. Marker mismatch, partial rollout or moved ownership keeps work held.
Do not derive a registry from folder names, initialize a new workspace chain,
create missing system folders or silently change the rollout marker on upload.
An unregistered package can be registered through the native package-chain flow
only after the workspace binding is valid and that execution is authorized.

Resolve a reported history mismatch narrowly. Use the current marker for the
assigned workspace; a descriptor cached on another host is a discovery hint.
Parse the actual downloaded JSON and compare `hds_drive_coordination.digest`
against `legacyHistory.sha256`, retaining schema, scope and receipt validation.
Do not compare a CLI envelope or raw file bytes, retype a hash, or round-trip
through a serializer that changes numeric types. Report actual and expected
digests and descriptor provenance before declaring a mismatch. Correct a local
parser/cache error locally; never rewrite remote history or its marker to make
verification pass. Reuse the downloaded evidence before another bounded read.

The pilot's vendored `gws 0.22.5` routed `application/json` through its JSON
renderer even with `alt=media --output`; binary-video success did not establish
this read boundary. Inspect the installed interface rather than repeating LRO
`files.download` calls or fetching an authenticated download URI without auth.
Formatting differences alone are harmless to the native object digest. Remove
only a documented connector envelope/metadata at its actual boundary, then
verify the payload digest; do not discard unknown data or coerce numbers. If
the payload still differs and no preserving supported route exists, record that
specific transport limitation and keep execution held. An authorized official
Drive API connection can use the same native helpers; never export a connector's
credentials or change the shared hashing protocol to work around its renderer.
See the upstream [JSON/binary response routing](https://github.com/googleworkspace/cli/blob/main/crates/google-workspace-cli/src/executor.rs).

Native `binding()` can return no coordination for an eligible legacy workspace.
That is legacy behavior, not proof of a shared atomic claim. Preserve its recorded
mode and report the actual coverage. Do not claim cross-device exclusion from a
legacy return value, advisory peer reports or disjoint local ledgers. Workspace
rollout is separate from repairing a worker and must follow the assigned native
rollout procedure; do not migrate active queues as an incidental setup action.

The native transport needs all of these capabilities:

- Pre-generate Drive IDs, create JSON at a supplied ID in the pinned parent,
  and read that exact ID/content with parent/type/size checks.
- Preserve HTTP 409 as a lost create race, and distinguish an unused ID's
  metadata 404 from failure after a successful metadata read.
- After timeout/uncertain create, read/retry the same slot. Never allocate a
  replacement root/slot to assume permission, overwrite a record or take over
  because a heartbeat is old.

Drive documents [pre-generated IDs and duplicate-create 409 responses](https://developers.google.com/workspace/drive/api/guides/create-file#generate_ids_to_use_with_your_files).
`Chain` verifies schema/root/scope/sequence/previous hash and reduced state hash,
then replays the winner. Cursor caches accelerate reads; they cannot authorize
an upload or cleanup by themselves. Preserve this protocol rather than replacing
it with file-name locks, update-CAS, rename or expiring leases. Install the native
helpers' required dependencies in the actual worker environment; do not inject
compatibility stubs into `sys.modules`, suppress locks or replace production
locking merely to make an import/test pass. Fake I/O belongs in isolated tests.

Inspect the connector's actual interface, including generic request-body/JSON
inputs as well as convenience flags. Missing a dedicated `--id` flag is not proof
that `files.create` cannot accept an ID. Inspect help/schema and the serialized
request with injected I/O; a command labelled dry-run can still trigger a host
approval card. Do not create probes in the real coordinator folder or infer
permission from that label. If the interface lacks the required operations, an
already authorized official Drive API transport may supply them. Do not infer capability
from generic create-file, fabricate method names or add credentials/permissions
without the applicable assignment. Record the specific missing capability if no
supported transport exists. Test with injected transports without network access;
live activation remains a separate evidence boundary.

## Preserve the ordering and recovery boundary

1. Validate the selected source/export identity and reviewed job revision. Persist
   a source-dependency ticket before its remote registration; the existing queue
   transaction durably references it. Retain unresolved or retryable needs across
   restart/pause. Release only the same owner's unneeded tickets, never by age.
2. Derive the package key from validated project/export identity, not from a
   title, filename, incoming browser proof or VM-local folder. Persist attempt
   owner/token/source/channel and binding before claiming. Reuse the same attempt
   on recovery; reconcile an old queue snapshot rather than silently rebasing it.
3. Native claim registers `depend` before `claim`. A claim permits the exact
   package/channel/attempt; save confirmed permission before submitting YouTube.
   Failed or uncertain coordination cannot fall back to a local-only claim.
4. Persist resumable/session progress and accepted video ID durably before any
   finishing operation. Lost final response stays uncertain until reconciled.
   `absent` requires durable not-submitted/no-accepted-result evidence from the
   existing recovery path; HTTP timeout, age or an empty response is insufficient.
5. Retry metadata/thumbnail/playlist/receipt finishing for that accepted video.
   Never issue a second insert to repair finishing. Apply the native `uploaded`
   and dependency release transitions at their inspected lifecycle boundaries;
   do not reorder them into an invented all-purpose success flag.
6. Write/read back the matching immutable shared receipt per the
   [upload workflow](upload-workflow.md#mark-previously-uploaded-on-drive).
   Keep accepted, finishing pending, history pending and cleanup pending distinct.
7. Disposal needs the exact source identity and saved consent revision, ownership,
   recognized recorded result, and no remaining source dependencies. Reserve via
   native reducer before bytes are removed and confirm disposal afterward. Local
   staging cleanup and Drive-source cleanup have separate authorizations.

## Prove the changed deployed path

Use existing tests first, adding only missing affected cases on disposable state:

| Case | Required observation |
| --- | --- |
| Two executors for one package/channel | Native reducer/Chain admits one attempt; loser never calls insert |
| Shared source needed by another queued job | Cleanup reservation is refused; no delete transport call |
| 409 or uncertain create and restart | Replay the winning/same ID; no alternate-root permission or second insert |
| Lost YouTube acceptance / later finishing failure | Same accepted video survives restart; pending outcome blocks another insert |
| Receipt write fails after acceptance | Retry that receipt; retain source and video identity; no fabricated history |
| Foreign owner, changed binding or old review | Actual action/runner rejects it; old job evidence remains intact |

Exercise the real runner/adapter/driver entry points with fake Google/Drive and a
separate temporary ledger, not just an unused replacement helper. Verify supported
artifact action routes without mutating the active queue. Record adapter paths,
source revision, fixture results, real store readback and concrete pending live
checks separately. Deployed code plus fixtures does not prove real multi-host
coordination. Keep execution disabled until the assignment and required actual
transport/binding evidence permit activation; never enable a real upload merely
to complete this implementation test.
