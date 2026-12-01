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

The tested host requires a supervisor launched from an active agent execution
context and the host-provided TLS bundle for httplib2. TLS verification stays
enabled. Direct HTTPS from a supported privileged action was proven, but a
separately launched daemon did not inherit equivalent Google egress. A systemd
service or cold Space-spawned process therefore cannot be assumed to refresh
Google just because its native local endpoints answer successfully.

After VM replacement, service-on-request may restore cached/local UI while
Google operations still fail until the agent safely restores the supervisor.
Inspect active native work before changing process ownership. Never launch a
second engine alongside an existing one, auto-rejoin Drive, copy installation
identity or replace Google grants for a host network failure. Do not promise
24/7 availability while the VM sleeps. Revalidate the supported host lifecycle
on the target runtime; do not experiment with alternate lineages to evade policy.

A new account/VM has not been commissioned using this exported kit. The SDK
project wiring, private session provisioning, host paths, capability approvals
and cold-start Google access still require verification on that instance.
The instance's account, grants, job identities, logs and exact QC results belong
in its private completion record, not this package.
