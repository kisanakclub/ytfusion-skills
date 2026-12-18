# Connect YouTube channels and Google Drive

For downloading a GCP client or moving an existing account to another installation,
use native **Connections & backups** (`/connections`), following
[clients and connection downloads](connections.md). Client JSON starts a new
login; the channel ZIP and Drive backup carry the selected existing connection.

To verify an existing grant, choose the assigned channel or Drive workspace
in [Connections](connections.md#verify-a-saved-connection) and request that
row's access check. A list reload reads local files. A Muse session check
confirms the YtFusion service and sign-in on the assigned VM.

Use this reference when an installation starts empty, an assigned channel or
Drive connection is missing, or the user requests another channel or re-login.
Connect only what the assigned workflow needs. Installed OAuth clients and
authorized channel/Drive accounts are separate things.
For a new Muse, follow the required native engine + Space architecture in
[Muse onboarding](muse-onboarding.md). Its maintained OAuth helper adapts the
callback transport to that host; it does not replace the native account store.
Ordinary Codex/device/VPS agents use the native routes below.

## Learn the installed connection flow

Before the first connection on this version, inspect the actual pages and read
the matching portions of these files when available:

| Connection | Installed implementation to inspect |
| --- | --- |
| Channel Manager | `src/templates/channel_manager.html`, `src/static/css/channel_manager.css`, `src/static/js/channel_manager.js`, `src/channel_managers.py`, `src/channel_identity.py`, `src/channel_statistics_cache.py` |
| Add Channel | `src/templates/add_channel.html`, `/add_channel`, `_google_client_for_login` and `oauth2_callback_route` in `src/app.py`, `src/channel_oauth_commit.py` |
| Drive login/import/status | `src/templates/gdrive_downloader.html`, `src/static/js/gdrive_connection.js`, `src/google_oauth_routes.py`, and relevant `src/gdrive_downloader.py` methods |

Follow the form fields, selected method, project selector, status checks, and
callback handling actually offered by this installation. Read only the relevant
handlers, not the entire application. Use native UI or inspected authenticated
APIs or the maintained Muse channel helper linked from onboarding; do not invent a shell OAuth utility or manually construct credential files.

Inspect existing channels and Drive status first. Ask together for unresolved
account/channel choices and Drive source, then prepare every step that does not
depend on user login. The GCP owner, YouTube account, and Drive account need not
be the same Gmail. Do not ask again for choices already saved in the assignment.

## Add a YouTube channel

Native **Google login** groups **Mac/PC ini** and **VPS · callback di Mac/PC** under
**Desktop app**. **Web app** is the HTTPS dashboard route. For the native VPS
SSH procedure and UI references see [Desktop login](vps-desktop-login.md).
Muse VM setup keeps its maintained helper path in onboarding.

1. Open **Channel Manager → Add Channel** (`/channel_manager` → `/add_channel`).
   Reuse an existing matching channel. The app's local channel key/name and the
   real YouTube channel identity are distinct; typing a name does not select the
   corresponding Google or Brand Account. For operational API calls, take the
   exact case-sensitive local `id` from the native connected-channel registry;
   verify its associated `UC...` identity. A package's `uploadTarget.channelId` or
   a display label is not a substitute. An ID mismatch can resemble missing
   credentials: check that mapping before importing tokens or logging in again.
2. Choose the supported connection method:

   | Current environment | Native method |
   | --- | --- |
   | Configured HTTPS server dashboard | **Google login → Web app**; select its installed Web project, enter the app's channel name, then **Hubungkan YouTube** |
   | Local Mac/PC installation | **Google login → Desktop app → Mac/PC ini**; select a saved Desktop project or import its Desktop JSON once when absent |
   | Native VPS with callback on a Mac/PC | **Google login → Desktop app → VPS · callback di Mac/PC**; follow [the SSH loopback procedure](vps-desktop-login.md), log into the forwarded VPS app, then select its saved Desktop client or upload the missing JSON |
   | New Muse VM | Open Muse Desktop on this Muse account, check its Mac connection, then use [muse_channel.py with the real Mac receiver and private handoff](muse-onboarding.md#youtube-channel-on-a-new-native-muse-instance); verify and commit on the VM. Do not substitute native VPS SSH instructions or require local Mac YtFusion |
   | Existing authorization from a trusted installation | Use **Token files**, **Channel folder**, or the installed channel-transfer workflow as appropriate to the requested migration; preserve the matching client/token pair |

   Native YtFusion checks runtime, request hostname, route and peer. Its explicit
   Add Channel SSH-loopback entry supports Desktop on a VPS; it does not turn all
   Linux localhost routes into Desktop flows. The Muse helper has its own actual
   browser/receiver handoff. Preserve both routes' state/session/PKCE checks.
   If Web login lacks a configured project,
   HTTPS address, or registered callback, follow [setup](setup.md) and the sibling
   [domain/VPS skill](../../ytfusion-domain-vps/SKILL.md). Reuse an assigned client
   or supported existing authorization. When preparing a project is part of the
   setup request, execute [Google project setup](google-project.md); do not create
   a new project merely because another account login is being added.
   A configured Web dashboard does not require JSON upload for each new channel.
3. Start the native login and preserve its application/browser session. Direct
   the user to choose the intended Google account and YouTube/Brand channel and
   complete consent/2FA through the supported UI handoff. Never request passwords,
   OTPs, token contents, or an OAuth callback code in chat. Do not finish the
   callback in an unrelated browser profile or bypass its state/session checks.
4. After the callback/import completes, inspect the actual result in Channel
   Manager and available auth information. Confirm the resolved YouTube identity
   and selected project rather than the typed label alone. Record the app channel
   key and the YouTube channel ID when available. Cached auth metadata is useful
   identification, not proof of a fresh API request or successful video upload.

### Channel Manager account settings

Use [Simple](../assets/channel-manager-simple.png) for everyday edits. In
[Advanced](../assets/channel-manager-connections.png), each channel also shows
its description, OAuth account, GCP project with Desktop/Web client type and
YouTube ID when available. Click a column heading to sort. **Filters** contains
the GCP project, category, account type, Gmail and monetization filters, plus
more sorting options. The connection guide sits by the channel count.
**Auth tools** groups bulk authentication updates and backups. This page reads the
local registry and saved Statistics in one request without refreshing Google.
Client type comes from the saved client JSON. It does not establish grant
validity or account type. Regenerate both anonymous references with
`tests/preview_channel_manager.py` from the assigned app source. The compact
references use Git blob revisions `dd591fba6c2e` (template), `ddaa0e9e8205`
(CSS), `6dfaa07ea3e9` (JavaScript) and `7330f863c59a` (fixture).

- Open **Account** on the uploading installation. Click the Gmail address,
  **Add Gmail** or **Review Gmail**, enter the confirmed manager Gmail and
  choose **Save**. **Use auto** clears that choice. Automatic Gmail requires
  a usable connected Gmail. Never copy a Brand alias, GCP owner or Drive email
  as the manager. Review the actual channel again after a connection change.
- Choose **Set type** to record a confirmed **Brand** or **Personal** account.
  **Automatic** recognizes a saved Brand alias. A Gmail address alone cannot
  establish the type. **Advanced → Check type** opens the
  [Google Brand Accounts list](https://myaccount.google.com/brandaccounts).
  Confirm the selected Google account before drawing any conclusion.
- **Monetization** automatically uses the latest matching Channel Statistics
  snapshot. Hover over the status to see its source. Manual selections keep a
  visible **Manual** label. Older snapshots must match the local Insights connection and YouTube
  channel ID. **No data** means the status is unavailable or unverified.
  Check its tooltip before requesting a new Overview load. A manual choice,
  including **Unknown**, overrides the saved value for YT Upload.
  **Use statistics** restores automatic reporting. These edits leave
  Google login, YouTube ads and reported metrics unchanged.
- For **Bulk edit**, filter first and choose **Manager Gmail** or
  **Monetization**. Review the selected matches before saving. Only visible
  eligible channels are offered. Editing one field preserves the others.

Settings are scoped to the installation, login, channel and OAuth connection.
For a single **Send to Server → Fresh Setup** or **Update Auth**, check
**Include account settings** only when authorized to send the manual choices.
It appears when choices exist and starts unchecked. A matching receiver uses
them for the same login and connection. Its local edits and resets take
precedence. Bulk auth and Full Copy omit the manager profile. Updates made later
stay local. For an existing destination, edit **Account** there directly.
Do not replace a token just to correct Gmail. See `src/channel_managers.py`.

If consent is cancelled or incomplete, inspect the native error and retry that
login only after its cause is addressed. Preserve working credentials and data.
For an existing channel requiring a new grant, use native re-authentication or
project-switch controls rather than deleting/recreating the channel. Connecting
a channel does not start Studio, upload a trial video, or establish Live access.

Full Muse onboarding prepares YouTube/Analytics plus
`yt-analytics-monetary.readonly` in the initial channel consent by default; follow
[onboarding](muse-onboarding.md#google-project-branding-and-publication). Inspect
the selected helper's real scope handling before login. Native ordinary Add
Channel and Enable earnings are distinct paths: do not assume adding a URL
parameter to Add Channel requests monetary access. An existing native connection
can use **Enable earnings** (`/re-authenticate/<internal-name>?earnings=true`),
then transfer the verified matching client/token through the private supported
route if the executor needs it. Preserve the old connection until success.
Do not recreate projects/clients or repeat login when the grant already suffices.

For a Muse executor using local authorization, transfer only the selected
channel's matching token/client pair through supported private host transfer or
the native export/import path. Keep the original connection intact. Verify
`channels.list(mine=true)` from the **VM** matches the assigned YouTube channel
ID and record actual scopes/refresh capability without exposing tokens. A Mac
success banner alone does not prove VM access. If no private transfer is
available, request the smallest supported handoff, never tokens in chat.

Prefer a supported native private export or host file transfer for the selected
connection. When formats differ, the official Google Credentials authorized-user
JSON serialization/constructor provides a data-only transfer; keep it private and
do not print its contents. Do not treat an incoming pickle as ordinary JSON or
bypass a host execution-risk prompt. Verify the transferred checksum, matching
client/project, actual scopes/refresh capability and VM channel identity before
backing up and atomically replacing the active credential through its supported
loader. Confirm the active path, not only the staging file. A successful grant
does not refresh old report caches; reconcile affected permission states as in
[Analytics recovery](../../ytfusion-channel-analytics/references/data-contract.md#access-and-recovery),
without repeating login or refreshing unrelated groups.

## Connect Google Drive

1. Open **Google Drive** (`/gdrive-downloader`) and inspect **Koneksi Google Drive**.
   Check rclone availability, saved own client, token validity, and the displayed
   account identity. A stored token or installed rclone binary alone is not a
   usable connection. Reuse a valid connection that can access the assigned source.
2. Choose the native route available on this host:

   | Route | Action |
   | --- | --- |
   | Configured HTTPS server dashboard | **Login Google**, select the installed Web project, then **Hubungkan Google Drive**; complete the separate Drive consent |
   | Supported local Desktop flow | **Login Google** using the saved own client or Desktop JSON selected in the connection wizard, then **Login ke Google Drive** |
   | Existing connection backup | **Impor koneksi → Pilih cadangan JSON**, or its **Tempel koneksi** option, then **Hubungkan** |

   For Muse connection/reconnection, follow the [desktop setup route](muse-onboarding.md#desktop-for-setup-browser-for-daily-work).
   Check the Mac device, Computer Control and private transfer before Google login.
   For a fresh Muse VM connection, confirm the assigned Drive email and check
   that the native connection is empty before saving. Verify VM access to the
   Google token and identity endpoints first. Use the Mac loopback receiver
   from the Add Channel procedure with a fresh private output filename. On the
   VM run [muse_drive.py](../scripts/muse_drive.py) in the native Python environment
   with the application src on PYTHONPATH, passing --project, --email, --redirect,
   --state-dir (the native socket and cookie jar directory), and --project-key
   when needed. Open its consent URL in the assigned Chrome profile and hand off
   the callback privately. The helper checks the actual returned scopes, verified
   email and offline grant before saving through the native endpoint. After save,
   verify the native account, preview/join the assigned workspace and confirm
   ready before testing Update Inbox in the deployed Space.

   A Drive connection backup from **Detail koneksi → Unduh cadangan JSON** or
   **Salin untuk VPS** includes account access and its matching own client. It is
   not the OAuth client JSON downloaded from GCP. Import through the intended
   private UI; do not print it, paste it in chat, or put it in the skill repo.
3. Let the user complete account login and Drive consent if needed. A successful
   YouTube login does not authorize Drive, even when both use the same Web client.
   Conversely, a connected Drive account does not add a YouTube channel.
4. Refresh native status after login/import. Distinguish **Koneksi tersimpan** from
   a verified account identity. Confirm the assigned folder/file is accessible
   through the native browser/Inbox and record its stable identity privately.
   If the account cannot access a source, resolve the source/account choice or
   sharing permission; do not repeatedly replace the OAuth client.

The current Drive workflow uses the configured `gdrive` rclone connection across
the installation. Do not connect a different Drive account for each channel and
silently replace it for existing jobs. Inspect active transfers and migration
state before an authorized account/client change and honor the app's guards.
Multiple assigned source folders must be accessible to the configured connection.

For YT Upload, connection readiness and workspace registration are separate.
For an independent Muse connector, inspect the actual connector's account and
binary read/write capabilities rather than forcing the native rclone import.
Writing upload history requires a supported write operation on the assigned
Drive workspace; download access alone does not establish that permission.
Follow [YT Upload](yt-upload.md) for native workspace join/migration and package
format. For Regular/Live, use their native downloader/media-library path instead
of assuming every Drive file is an HDS package.

## Finish initial onboarding

Save only resolved account identifiers, source references, and connection choices
in the private instance assignment described in [setup](setup.md). Native app
stores retain credentials. Report each state separately: client prepared,
channel connected, Drive connected, source accessible, workspace ready if needed,
and any user login still pending. Stop only the dependent step while waiting for
required login/input; finish other authorized setup that can proceed independently.

Adding another channel later follows the same native flow, reusing installed
clients and preserving existing channels, queues, and Drive connections. Do not
repeat full installation or all account setup because the assignment expands.
