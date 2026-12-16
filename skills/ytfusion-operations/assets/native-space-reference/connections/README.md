# Mount native Connections in a private Muse Space

Render the assigned checkout's Connections template and its guide partial.
Mount its contents in the Space with the native theme and styles named in
[Connections](../../../references/connections.md). Use the checkout's
connections.js with the page-scoped transport hook.

Before loading that script, call
`installConnectionsTransport(document.getElementById('connectionsPage'), actions)`
with two supported private viewer actions. Keep the renderer responsible for tabs,
search, the project dialog and the browser download.

| Action | Fixed native call |
| --- | --- |
| inventory() | GET /api/connections |
| exportConnection({kind, id}) | POST /api/connections/export |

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
session check. The owner must initiate any new export.

For QA, connect the same renderer and supported viewer download path to a
disposable native fixture with fake client credentials. Compare inventory,
click download and verify filename and bytes on the user's browser. Confirm
the mounted page keeps the same connection inventory after reload. Live Muse
action registration and browser delivery are separate from local validation.
