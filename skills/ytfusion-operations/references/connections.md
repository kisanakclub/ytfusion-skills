# Verify saved access and download connections

Use the assigned native YtFusion `/connections` page for credential downloads.
Its New login, YouTube backup and Drive backup tabs share a local search and bounded tables.
Each tab shows its file contents directly under the label (Client JSON,
Client JSON + token.pickle, or Client + Drive token in a backup JSON).
App name, project, account owner, client type, callback and download action use
separate columns in New login. YouTube and Drive backups show their GCP project.
Click a Project ID to inspect the full client ID and saved branding website.
App names/owners/websites come from the exact linked API Setup project notes or
installed client metadata. Web callbacks come from that client JSON. Desktop
shows Localhost, with the saved redirect list in details. Missing metadata stays
Not recorded. Never infer a branding site from a callback or an app name from
a channel/account label. An unmatched Drive client retains its client ID without
an inferred project. The details dialog uses already loaded native metadata. Headers stay visible while scrolling and the download column stays
accessible during horizontal scrolling on narrow screens.
It is linked from Channel Manager, Drive connection and Agent Setup as
**Connections & backups**. Open the page on the installation that holds the
selected client or connection. Inventory reads local files and cached identity;
**Reload list** does not call Google or verify a current grant.

| User intent | Native download | Destination |
| --- | --- | --- |
| Sign in and add a new channel or Drive account | New login → Desktop row → JSON | Native Desktop Add Channel on Mac/PC or documented VPS SSH flow; Muse uses its maintained helper. Drive uses its separate own-client flow |
| Configure a dashboard with registered HTTPS callbacks | New login → Web row → JSON | Existing YouTube API Setup / supported server installation procedure |
| Reuse a channel already connected on the source | YouTube backup → channel row → ZIP | Extract the ZIP, then Add Channel → Token files with its matching token.pickle and client_secret.json |
| Reuse a connected Drive account | Drive backup → account row → Backup JSON | Drive connection → Import connection, then verify/join the workspace on the destination |

Client JSON identifies a GCP project/client and starts a new Google login. A
channel ZIP contains an existing grant for the selected channel. Keep those
choices explicit. A Desktop JSON alone does not make a remote browser callback
reach the VM; follow the supported Muse Desktop callback helper in
[onboarding](muse-onboarding.md), or the native [Mac/PC and VPS SSH login flow](vps-desktop-login.md).
Do not change callbacks or turn a Web JSON into a Desktop JSON.

## Verify a saved connection

Choose the relevant row under **YouTube backup** or **Drive backup** in
**Connections**. Select **Check access** for that saved connection. This
read contacts Google and can consume API quota. A channel check compares
the current grant against the expected channel. For a legacy connection
without a saved channel ID, the check requires one authorized channel with
the saved title. A title can be shared by multiple channels. Always verify
the destination ID separately before an authorized upload. Drive checks the saved
account and its workspace. Keep each request explicit. Do not check all
accounts on load, poll Google or run an upload or write as a connectivity test.

Use the result for that exact target. If a grant needs sign-in, follow the
[existing account procedure](accounts.md) after confirming the assignment.
For a mismatch, confirm the intended account before continuing. For denied
access check permissions. Missing target evidence or an unavailable response
leaves access unverified. These results alone never authorize deleting a
connection, repeating OAuth or creating a replacement workspace. A successful
read covers that request only. Upload, publishing and write access have their
own verification requirements.

The Muse **Connection map** can read a five-minute summary per service. A
partial result covers only the rows checked. **Check now** verifies YtFusion
on the VM. **Reload list** reads inventory. Neither initiates a Google check.

## How it works map

The native header opens one complete diagram for all three tabs. Preserve its
Desktop/Web branches, source-to-destination direction, and distinction between
new sign-in and saved account connections. The Desktop route shows local login,
the Muse helper with Mac callback, and transfer of a locally authorized account
to a VPS. The Web route uses the configured HTTPS callback. YouTube ZIP and Drive
backup each lead to their existing native import flow. Project owner and the
Google account/channel chosen at sign-in may differ.

The map is static guidance with no credential read, refresh or export request.
Its source-tab buttons close the dialog and select the related Connections tab.
Keep Escape, close/backdrop, keyboard focus and mobile scrolling functional.
Use the [project details reference](../assets/connections-project-details.png)
for metadata presentation and the [native diagram reference](../assets/connections-flow.png) as a visual
check alongside current source.

## Connections Space

Use the [Connections mount and transport adapter](../assets/native-space-reference/connections/README.md) with the current native renderer. Verify the private host actions before enabling downloads.

When preparing the assigned Connections Space, reuse the current native
`src/templates/connections.html`, its `src/templates/partials/connections_flow.html`,
`src/static/css/connections.css`, shared `src/static/css/hds_storage_guide.css`,
and `src/static/js/connections.js`. Mount the same content and theme as the other
native Spaces. Adapt only its private transport and host-supported file download.
The service is `src/google_connections.py`, registered by `src/app.py`.
This page needs no independent collector, credential database or Google fetcher.

Allowlist these operations through the established authenticated native bridge:

- `GET /api/connections` returns device, OAuth clients, saved YouTube identities,
  cached Drive identity and local read issues. It contains no token/secret.
- `POST /api/connections/check` accepts one user-selected `kind` (`channel`
  or `drive`) and its catalog `id` via the private Connections action. Keep
  the same origin and request headers as export. It returns `kind`, `id`,
  `state` and `checkedAt`. No token, export bytes or raw Google errors.
- `GET /api/connections/checks` reads recent counts for Quick Actions without
  contacting Google. Register only the [owner-scoped adapter](../assets/native-space-reference/connections/README.md)
  for that Space. Keep per-account details in Connections.
- `POST /api/connections/export` accepts exactly the selected `kind` (`client`,
  `channel`, `drive`) and catalog `id`. Preserve the native same-origin check and
  `X-Requested-With: YtFusion` on the private host request. The response contains
  `filename`, `media_type`, and `content_base64`. Decode into a file only for the
  explicit download action. All responses use `Cache-Control: no-store`.

The browser must receive the file through the supported private download
mechanism. Build success or a base64 response on the VM does not establish a
download to the user's device. Do not embed credentials in the artifact bundle,
page markup, storage, chat, screenshots or logs. Report a concrete unsupported
download boundary instead of displaying token text as a fallback.

Native downloads preserve their current import formats. YouTube ZIP contains
`client_secret.json`, `token.pickle`, and instructions. The Drive JSON retains
`ytfusion-drive-connection/v1`. Avoid importing an untrusted pickle; use the
source and destination installations the user assigned.

### Owner downloads in a Muse Space

In the production Space, each click on a native client, channel or Drive row
starts a fresh download for that catalog item. The same owner can download it
again. Check the host-provided authenticated, non-delegated owner identity on
each export request. A logged-in native VM session alone only authenticates
the bridge. Verify the viewer context in the deployed browser.

Aminna's working transport binds a fresh browser public key to the owner
request, encrypts the native export before temporary blob storage, decrypts
in the requesting browser and removes the temporary blob after retrieval.
Keep the private key in browser memory. Never return plaintext credentials
in a Space action response. Retain the native tabs and download controls;
keep fixture panels and pilot banners out of the operator UI. Do not carry
a one-download pilot limit or a per-click chat approval into normal use.

## Completion evidence

Verify the deployed Space inventory against that same native installation.
Use an authorized or synthetic download to prove the actual browser receives
the intended filename and bytes. Check the native destination import fields
without replacing an existing account merely for QC. Real account import,
Google grant verification, client publication state, and deployed Muse download
support require their own observed evidence. An empty installation should show
the native empty states and setup links.

The synthetic [desktop reference](../assets/connections-desktop.png) and
[per-channel action](../assets/connections-youtube.png) use the native
template/CSS/JS with the real local catalog/export handlers and simulated
Google responses.
Regenerate the fixture with `tests/preview_connections.py` in the app checkout.
The source baseline is app `6c1914fa8e40cfa838495178ab6c1e30eb8cb577`.
Rebuild from the assigned current source when the UI
changes. The reference establishes native visual/download fixture checks;
deployed Muse transport and real Google account migration remain separate.
