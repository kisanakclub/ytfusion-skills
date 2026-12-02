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
Live uploads/finishing/cleanup were not repeated during this integration test.

The Drive deletion preview and Cancel were separately verified in the actual
Chrome viewer at desktop and narrow widths, after fixing theme inheritance and
centering for body-appended native dialogs. Confirmed deletion is covered only
by disposable connector fixtures; no live package was trashed for QC. The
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

A new account/VM has not been commissioned using this exported kit. The SDK
project wiring, private session provisioning, host paths, capability approvals
and cold-start Google access still require verification on that instance.
The instance's account, grants, job identities, logs and exact QC results belong
in its private completion record, not this package.

Analytics now has the same structured 400/502 boundary as Upload, with isolated
real-handler/action fixtures for invalid calls, native failures, response caps,
lost responses without replay and cold-socket separation. Host upload-probe
compatibility is explicit opt-in; see host/pyhooks/README.md. Its native SDK tests
cover partial/final response loss in one session and actual empty-chunk framing.
These fixtures do not prove recovery of an interrupted live Google upload.
