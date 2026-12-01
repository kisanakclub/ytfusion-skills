# systemd unit template (REJECTED on this host — evidence, not the lifecycle path)

A systemd unit was built and live-tested, then removed: the host egress proxy
binds its credentials to the runtime spawn lineage that minted them. A systemd
service (different cgroup lineage) receives proxy 407 for Google hosts even
with agent-minted credentials in an EnvironmentFile, and artifact-host spawn
credentials are scoped away from Google hosts. Within-boot crash supervision
therefore comes from supervise-native.sh (agent-lineage supervisor), and
service-on-request from ensure-native.sh (connector launcher). On a host
without lineage-bound egress credentials, the unit below is the standard
shape: WorkingDirectory=<APP_DIR>, Environment=YTFUSION_HOST_IDENTITY=managed-vm,
Environment=HOME=<HOME>, ExecStart=<APP_DIR>/venv/bin/python -m uvicorn
src.hds_startup:create_app --factory --uds <STATE_DIR>/native.sock,
Restart=on-failure, RestartSec=5.
