# Reference adapter readiness

This is maintained integration code exported from two deployed Muse Spaces.
It is a reference kit for an assigned installation, not a turnkey installer or
an unattended-service guarantee. It contains no native engine or generated
native assets; extract those from the assigned YtFusion checkout.

Verified on one Muse runtime: deployed Space → authenticated private Unix
socket → native YtFusion; actual UI Sync and Analytics refresh committed real
Google results back to the open viewer. Navigation, saved filters, native
confirmations, thumbnails, cached reports and Privacy were also exercised.
Native owns operational data. Optional reports remain scoped to native controls.
That earlier integration test did not repeat live uploads. A separate authorized
2 December 2026 run subsequently completed one real scheduled upload through the
same native engine and Space: exact package admission, download, resumable upload,
thumbnail/playlist and saved status settings, native recorded attempt, shared
Drive receipt readback and physically verified staging-MP4 removal. Source Drive
files were preserved. The actual Publishing UI showed the assigned future time.
The last bounded YouTube read still reported uploaded/pending processing, not
processed or published. This proves that one workflow, not every channel, mode,
failure path or a new-VM commissioning.

The Drive deletion preview and Cancel were separately verified in the actual
Chrome viewer at desktop and narrow widths, after fixing theme inheritance and
centering for body-appended native dialogs. A separate user-authorized live package deletion on 2 December completed all
three files; readback confirmed Trash state and metadata-last order. Disposable
fixtures cover additional failure paths; one live success does not prove all
package layouts. The
original intermittent generic action 500 could not be traced to its exception;
structured connector errors improve diagnosis without proving that cause fixed.

The tested host requires a supervisor launched from an approved agent execution
context and the host-provided TLS bundle for httplib2; verification remains on.
The required cold-bootstrap overlay uses the runtime's documented agent-task
API: a cold Space read claims one shared bootstrap, dispatches the fixed task,
then waits for verified native readiness. Normal healthy actions do not use AI.

Controlled idle stop of the supervisor/engine, recovery triggered from deployed
Space actions and a subsequent native Google read passed. Identity, grants,
Inbox contents and held work were preserved. Cross-process claim serialization,
stale-task/result protection, fail-closed job inspection and Ready resolution
have separate fixture coverage. Recovery is triggered by a Space interaction;
nothing runs while the VM sleeps. No full VM replacement or 24/7 claim is made.

Cold recovery blocks if the configured native stores cannot be inspected or
contain queued/interrupted/unresolved receipt work. It never starts another
engine alongside an existing one, auto-rejoins Drive, copies installation
identity, substitutes Google grants or automatically replays a mutation.
Native recovery/Stop/Resume remains the proper route for unresolved jobs.

Full commissioning from the exported kit alone remains unverified. For the
private host session, follow [first native login](../../references/muse-onboarding.md#first-native-login-on-a-fresh-private-muse-vm).
Verify it on the new instance along with SDK project wiring, host paths,
capability approvals and cold-start Google access.
The instance's account, grants, job identities, logs and exact QC results belong
in its private completion record, not this package.

Analytics now has the same structured 400/502 boundary as Upload, with isolated
real-handler/action fixtures for invalid calls, native failures, response caps,
lost responses without replay and cold-socket separation. Host upload-probe
compatibility is explicit opt-in; see host/pyhooks/README.md. Its native SDK tests
cover partial/final response loss in one session and actual empty-chunk framing.
These fixtures do not prove recovery of an interrupted live Google upload.

The host supervisor now forwards normal TERM/INT to its own engine and waits,
so stopping it does not leave that engine holding the installation lock. A
real-signal disposable-process regression covers child exit and pidfile cleanup;
the existing healthy-engine refusal check remains. This does not establish safe
forced termination during active work: inspect/stop native jobs and wait for idle
before maintenance. A previously orphaned engine needs identity-checked recovery.
