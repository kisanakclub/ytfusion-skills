# Required cold-start overlay for the native Space adapters

Apply this overlay when deploying the base connector/mount references in this
kit. The base native operation maps and frontend extraction remain reusable;
this overlay replaces their old detached-launcher cold path. Do not deploy the
old revival path by itself. No native backend, CSS or business logic is copied.

## Wiring

Install the [service panel and host helpers](../health/README.md) alongside
this overlay. The mount changes signal a check on native 401 or
`auth_not_ready`. Only the host probe can confirm a sign-in problem.
Do not turn this event into another dispatch of the user's operation.

1. Configure one private state directory for all four Spaces (0700). Install the
   canonical host/bootstrap-claim.py, bootstrap-native.sh, supervise-native.sh
   and pyhooks/ from the parent kit there. Fill host placeholders. Set the
   app/collection root from the actual native installation configuration; the
   default collection path is valid only for the default native installation.
   Host scripts/state and session files stay private. Never copy identity or
   session data from another instance.
2. In each Space, merge its privileged-bootstrap fragment: module helpers,
   three contracts, three handlers and the connection-failure signal. Keep the
   existing fixed native operation map. Replace the old execFile launcher and
   retry branch with a plain 503 engine_starting result on connection failure
   before a response. Only ENOENT/ECONNREFUSED prove a cold socket. A reset,
   timeout or lost response must not trigger bootstrap/replay, even before
   response headers: the backend may already have accepted a write.
   Preserve the base connector's tagged 400/502 error boundary when replacing
   that branch; errors must still reach the native UI as structured failures.
3. Merge its actions-bootstrap fragment in place of the old native call action;
   register getbootstrapstate and reportbootstrapstate. No duplicate action keys. Keep the
   base native-call action's structured dispatch error catch; a failed dispatch
   is an uncertain result, never proof that a mutation did not run.
   For [Private Upload status](../yt-upload/README.md#private-telegram-status),
   retain the owner check before dispatch and the filtered result and error
   paths. Keep all three reads out of the bootstrap message.
   Analytics imports the pure bootstrap.ts functions named by its fragment and
   drizzle-orm desc. Its audit-schema.ts/audit.sql supply only bootstrapReports
   (including nullable claimId). Reuse the consumer's migration history; do not
   copy a legacy dashboard schema. Upload reuses its preferences getMeta/setMeta.
4. For Upload, merge mount-bootstrap.ts.fragment into its base mount: replace
   the old engine-starting retries with shared local status polling and a single
   read replay on Ready. The fragment's last portion belongs inside bridge(),
   not at module scope. For Analytics use mount.ts + engine-starting-retry.ts
   from this overlay in place of the base mount pair. Retain the existing SDK
   client, generated native assets and preferences wiring.
5. Configure the fixed host path in the action message and helper invocations.
   Only the host-generated UUID claim ID is substituted into that message;
   browser input never supplies a command, path, prompt, grant or free URL.
   ctx.agent.spawnTask is used only when the engine is cold, never per routine
   action. Confirm this API remains supported on the target SDK. New capability
   grants still require their ordinary authorization; do not weaken host policy.

## Coordination and completion

The two operation-specific adapters keep `yt-upload` and `channel-analytics`.
For Quick Actions and Connections use the host constant
[`HEALTH_BOOTSTRAP_SOURCE`](../health/native-host.mjs) (`manual`) when claiming
and launching. Never derive the source from the Space slug, a viewer field or
a task message. Only a confirmed cold opening may call this recovery path.

The helper is the single writer of bootstrap-state.json. Its OS lock serializes
claim/read/publish/mark_blocked across all Spaces and processes. Claims have a
UUID; stale results cannot overwrite a newer claim. An agent task runs only the
fixed bootstrap script, then records its final result as audit. A delayed task
must match a still-starting claim before startup; it cannot mint a new claim.

Cold startup reads the native Drive jobs, dispatch queue and attempts journal
in read-only mode. Missing/unknown/corrupt stores block. Running/queued or
unresolved receipt work blocks instead of being resumed by this setup helper.
The source journal's recorded/confirmed_absent states are terminal; succeeded
still needs native finishing and blocks cold startup. Existing healthy native
work is not stopped or inspected as if it were a new cold process.

Ready requires the identified native socket/session and valid supervisor.
Blocked host state takes priority over a ping or an agent's reported success.
Polling is local, bounded and stops at Ready/Blocked/timeout. Reads can replay
once after Ready; mutations/refreshes require an explicit retry and never replay.
Normal healthy operations neither claim nor dispatch an agent task.

## Evidence and limits

One deployed runtime passed controlled idle stop → real Space action → official
agent bootstrap → preserved identity/cache/held work → real native Google read.
Cross-process claims, stale-result protection, fail-closed inspection and Ready
resolution are also tested with disposable fixtures. A whole VM replacement and
first-run setup of a new account have not been tested. Nothing runs while the VM
sleeps; no cron/watch or 24/7 guarantee is implied. Actual uploads/finishing/cleanup
were not performed just to test this adapter.

The fragments are integration inputs for the supplied SDK scaffold, not a
standalone compilable application. Typecheck/build the resulting consumer and
verify the real viewer. The review tests use real temporary host state; never
point fixture environment variables at a production state directory.

Root-maintained additions after export: native journal terminal-state matching,
stale task validation, the minimal audit schema, and reference fixture import
paths. Their verification is separate from the earlier live cold-stop proof.
