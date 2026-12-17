# Mount native Connections in a private Muse Space

Render the assigned checkout's Connections template and its guide partial.
Mount its contents in the Space with the native theme and styles named in
[Connections](../../../references/connections.md). Use the checkout's
connections.js with the page-scoped transport hook.

Before loading that script, call
`installConnectionsTransport(document.getElementById('connectionsPage'), actions)`
with supported private viewer actions. The renderer owns tabs, search, project
dialog, per-account access checks and browser downloads.

| Action | Fixed native call |
| --- | --- |
| inventory() | GET /api/connections |
| exportConnection({kind, id}) | POST /api/connections/export |
| checkConnection({kind, id}) | POST /api/connections/check |
| getMuseConnectionSummary() in Quick Actions only | GET /api/connections/checks |

Use [native-host.mjs](native-host.mjs) in the privileged host. Supply the
existing authenticated, non-delegated viewer owner check and fixed native
Unix socket request helper for this installation. Have `requireOwner` reject
unverified viewers on every invocation. The helper must set the
trusted native Origin and use the assigned session server-side. Forward the
adapter's POST body, JSON content type and `X-Requested-With: YtFusion` header.
Set a bounded timeout, reject redirects, non-JSON and non-success responses,
and disable caching, automatic retries and request/response logging. Keep
the native 401 status distinct from a Google result requiring sign-in.

```js
// Privileged host. Register only the appropriate method per Space.
const {checkConnection, getMuseConnectionSummary} =
    bindNativeConnectionChecks({requireOwner, nativeRequest});
// Connections viewer. All methods below use the private typed client.
installConnectionsTransport(page, {
    inventory: client.inventory, exportConnection: client.exportConnection,
    checkConnection: client.checkConnection,
});
// Quick Actions viewer, beside installMuseHealth. Dispose both on owner change.
const disposeSetup = installMuseSetup(quickPage, {
    getMuseSetup: quickClient.getMuseSetup,
    getMuseConnectionSummary: quickClient.getMuseConnectionSummary,
});
```

The check accepts one saved `channel` catalog ID or the saved `drive` ID
(`drive`). The state is `verified`, `sign_in_required`, `access_denied`,
`not_verified`, `mismatch` or `unavailable`. Only an explicit user action in
Connections can initiate this Google request. **System Status** reads only the
local cache. For `channel` and `drive` separately the summary includes `total`,
`checked`, `verified` and `oldestAt` across checks in the last five minutes.
Unsupported hosts omit the respective callbacks. The transport advertises
`page.canCheckConnection` only when the private check is bound. A missing
summary or setup checkpoint cannot establish account access.

Use the existing private native bridge with server-side session and origin
headers. Validate kind and ID at the host boundary as well. The host maps each
action to its fixed route, returns parsed JSON on success and throws a sanitized
error otherwise. Never give the viewer a general URL/HTTP proxy or a native
session cookie. Enable export only on viewer-private transport where returned
bytes are excluded from action logs, traces, shared state and persistence.
If the host cannot provide that transport, show inventory and leave export
unavailable. Never fall through to browser fetch from a Space.

Mount the [shared service panel](../health/README.md) in a sibling slot.
On a native 401 keep only the sanitized numeric status (or the fixed code
`auth_not_ready` for a blocked bootstrap). The transport requests a local
session check. The owner must initiate any new export or Google check.

For QA, connect the same renderer and supported viewer download path to a
disposable native fixture with fake client credentials. Compare inventory,
click download and verify filename and bytes on the user's browser. Confirm
the mounted page keeps the same connection inventory after reload. Live Muse
action registration and browser delivery are separate from local validation.
In a disposable fixture, confirm that one selected row issues one POST, a
denied viewer cannot read results, and Quick Actions shows only recent counts
without triggering another Google call. Verify stale and partial results with
synthetic data. Check a real saved connection only when assigned.
