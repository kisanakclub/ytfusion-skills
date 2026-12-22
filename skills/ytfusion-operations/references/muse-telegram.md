# Telegram on a Private Muse installation

The native engine owns the connection, alerts and delivery. Keep credentials
and controls outside every Space. A launch can send **Startup**.
**Uploaded** and **Scheduled** report accepted videos on this installation.
The engine handles both reminder modes without an agent timer. A sleeping VM may still need
[cold recovery](native-space.md) to start the engine.

## Read status in the YT Upload Space

On **Private** Muse, the owner can check the paper plane beside **Sync now**
in the YT Upload Space. **Upload on** and **Upload off** describe this VM's
master switch. **Status unavailable** means the read could not confirm the
switch. The queue remains usable. Shared omits Telegram entirely.

Open the icon to check **Startup** and **Upload notifications** independently.
When upload notifications are on, the panel also shows **Uploaded**,
**Scheduled**, channel scope and reminder choices for **Publish mode** and
**Schedule mode**. Turning off the master switch hides these choices and
preserves their saved values.

When either reminder mode is on, check **Reminders → Channels**.
**Same as upload** uses the Upload channel scope. **Monetized only** limits
both modes to monetized channels within that scope. For selected channels,
the panel calls this **Monetized selection only**.

Under **Upcoming reminders**, the panel counts **Pending reminders** and
**Skipped reminders** separately across the first 50 entries and hides zero
counts. A reminder may be ineligible now. The count alone cannot tell you why
it was skipped. Skipping a reminder leaves the upload schedule unchanged.

Check up to five recent deliveries by event, state and time in WIB.
**Refresh** reads local settings and activity again.
Use [native evidence](#verify-delivery-separately) to verify a specific delivery.

These [owner-only reads](../assets/native-space-reference/yt-upload/README.md#private-telegram-status)
use local native state. The reads never contact Telegram. A separate
[cold launch](native-space.md) can still trigger an authorized Startup.
Keep setup, changes and tests on the authorized host. Never reconnect or
enable alerts to fill a missing status.

## Decide once during native setup

Use the owner's instructions for this VM. If Telegram is unassigned, continue
other setup. For assigned Telegram work, resolve only missing choices with
the other onboarding questions. Record which notifications, recipient,
channel scope and shared fields the owner approved. Keep secrets out of
the assignment. Setup grants no permission to run a sample upload or send
a test message.

1. Check the assigned **Private** runtime, its own persistent managed identity,
   and the saved [device name](native-space.md) such as `Muse · Demo`. Use the
   operating system account that owns the app. Keep the normal supervisor,
   proxy, TLS trust, session and launch environment. Verify the runtime has
   `private_features/yt_muse.py`. An older clone alone cannot perform setup.
2. From the actual runtime root, use the packaged helper in the same managed
   environment. With a separate authorized shell, set the identity mode only
   after confirming this installation already uses it.
   ```sh
   export YTFUSION_HOST_IDENTITY=managed-vm
   venv/bin/python -m private_features.yt_muse status
   ```
   - `configured=true` means reuse the existing connection. Skip enrollment.
     Change switches only for an explicit assignment using
     [Enable assigned alerts](#enable-assigned-alerts).
   - `preserved=true` or an unreadable store requires review. Preserve a
     disconnect, owner mismatch or existing outbox. Never overwrite, delete
     or reconnect it during setup, update or recovery.
   - On an empty installation, `source` reports `host`, `sealed` or `none`
     in this process. A credential mounted only in the supervisor may be
     unavailable in a separate shell. Check the deployment before pairing.
3. A dedicated credential provisioned by the owner for this VM or an approved
   VM-specific sealed response enables Startup in the owner's private chat.
   Confirm the owner approves the saved device name, OS, public IP when
   available from `api.ipify.org`, Private edition and launch time in WIB
   before enrollment. The VM obtains full bot
   access. Never infer permission from repository access, a label or the topic
   map. If pairing was assigned but this VM lacks approval, include this one
   choice with the existing onboarding questions. Never ask for a token in chat.
   Enrollment always enables Startup and leaves Upload off. If a fresh VM
   is assigned Upload alone, resolve permission for Startup before enrolling.
   An existing connection can enable Upload while leaving Startup off.

## Unattended launch with a managed credential

Use this path if the host already has a trusted credential manager. Have it
deliver its encrypted-at-rest secret at launch as an owner-readable, regular
file named `ytfusion-telegram-startup.json` inside `CREDENTIALS_DIRECTORY`.
Only the directory path goes into the environment. Require an absolute private
directory without symlinks, a single file link, the app user's UID and mode
0400 or 0600. The UTF-8 JSON object has exactly three strings.

| Field | Meaning |
| --- | --- |
| `device` | Exact saved native name for the assigned VM |
| `token` | Bot credential from the owner's secret store |
| `chat_id` | Existing private recipient, stored as a decimal string |

Do not put this file in a repo, Space, assignment, prompt, archive or command
arguments. The host decrypts at delivery. Never assume that a particular Muse
account exposes a credential manager. If the initial launch preceded device
naming, the next full launch with the saved name imports automatically.
For an already running installation with that credential available to the
app user, `venv/bin/python -m private_features.yt_muse install` imports it
without sending. Normal updates need no import step.

## Pair once from the owner's configured Mac

Use this route when the host has no mounted credential. Use private device
file transfer on the same authorized Muse Desktop account, with no keys or
files posted into messages. Confirm the actual recipient VM at both ends.
An arbitrary request file with a matching name could belong to someone else.
The example uses fresh private working directories outside both repositories.

1. On the target VM, in the same managed shell, generate the request. Only
   the public request leaves the VM. The one-time X25519 key stays under
   installation `secrets/` with a one-hour validity window.
   ```sh
   transfer=$(mktemp -d)
   venv/bin/python -m private_features.yt_muse request "$transfer/request.json"
   ```
2. Deliver that request privately to a fresh owner-only directory on the Mac.
   Verify its provenance and checksum through the approved transfer. On the
   configured Private Mac, from its app root, prepare one command for the
   owner with the actual received path and assigned device name safely quoted.
   Muse Desktop cannot operate Terminal. The owner can run this one command
   without copying a token, password or ID. The paths below are examples.
   ```sh
   venv/bin/python -m private_features.yt_muse seal "$HOME/PrivateTransfer/request.json" "$HOME/PrivateTransfer/response.hpke" --device 'Muse · Demo'
   ```
3. Return only `response.hpke` to the requesting VM via private transfer.
   Verify its checksum. Before an already planned full launch, place this
   sealed response as `secrets/yt_telegram_startup.hpke` in the target runtime
   with mode 0600 and no overwrite. Native consumes it on launch. For a
   running engine, use the helper directly instead, without an extra restart.
   ```sh
   venv/bin/python -m private_features.yt_muse install "$transfer/response.hpke"
   ```
   Remove only this handoff's temporary files after successful readback.
   Native removes the consumed key and any response consumed from its staging
   location. If a request expires, create a new request and seal again for
   that VM. Never copy the VM key, the Mac's configuration or login secrets.

## Verify enrollment

Native enrollment uses `getMe` and `getChat` through the managed engine's
normal HTTPS proxy and TLS. All six distinct routes must match the Private
map. On a mismatch or network failure, check the label, identity, permissions,
proxy and topic map. Never force a write or create topics.

Run `venv/bin/python -m private_features.yt_muse status` again. Immediately
after new enrollment expect `configured`, `startup`, `details` and `device`
true, `routes` 6 and both `confirm_ads` and `upload` false. Confirm the
assigned device label and mode 0600 on the saved connection. Stop here for
Startup-only enrollment. Preserve existing settings on ordinary updates.

## Enable assigned alerts

Use this procedure after enrollment or with an existing approved connection.
Work as the app owner from the actual Private VM runtime root, in the same
managed environment. Set `ops` to the absolute directory of the installed
`ytfusion-operations` skill. Verify the [helper](../scripts/muse_telegram.py)
is present in that copy. If missing, synchronize the assigned skill first.
The native panel requires direct loopback for writes. Keep an existing
Unix socket private and use the helper on the host. Do not add a listener,
forge a local request or edit the connection or outbox directly.

1. Read the saved settings without changing them.
   ```sh
   venv/bin/python -I "$ops/scripts/muse_telegram.py"
   ```
   Check the active owner and expected private destination with six routes.
   Read `events`, `lead_minutes` and `fields` for saved preferences. A saved
   event still requires `upload=true`. Older runtimes can lack separate
   switches or reminder intervals.
   In the native Private sidebar open **Telegram → Overview** for device
   settings. **Startup** controls launch notices. **YT Upload** contains
   upload events, reminders and **Message details**. The YT Upload shortcut
   opens `/telegram#yt-upload`. For an authenticated host read, use the
   existing session. Send `POST /api/hds/yt_upload/telegram` with JSON
   `{"action":"get"}`, the matching `Origin` and `X-Requested-With: YtFusion`.
   Keep the session, response and channel list private. Inspect
   `settings.success` for **Uploaded** and `settings.scheduled` for **Scheduled**.
   Top-level `success` on the panel only confirms the request.
2. Review scope and content before turning on **Upload notifications**.
   A new connection defaults to `scope=all`. For `selected`, verify the saved
   IDs against the current native channel list after connecting those channels.
   For `monetized`, unknown or unmonetized channels are excluded at delivery.
   Preserve the assigned scope. If the owner wants a different selection,
   resolve that change in the supported
   [native settings](yt-upload.md#optional-private-yt-upload-alerts) before
   enabling alerts. Never widen a failed selection.

   The master switch also activates other saved choices. New defaults include
   both acceptance events, failures, system issues and ad guidance. Both
   reminders default to 60 minutes for monetized channels. **Publish Mode**
   uses `upload_minutes` before a queued public upload starts. **Schedule Mode**
   uses `minutes` before the accepted video's scheduled publish time. The
   engine can restore future reminders from this installation's existing
   queue and receipts. Review the [alert routes](yt-upload.md#optional-private-yt-upload-alerts)
   before activation. Messages can include the manager email, title, channel,
   device and time. New connections use the available public IP for all
   five upload-related topics without OS. Video links, thumbnails and ad
   confirmation start off. Resolve any unwanted settings first.
   Check [Account on this VM](accounts.md#channel-manager-account-settings)
   for the correct manager. Brand aliases need an explicitly assigned Gmail.
   **Telegram → Activity** shows field availability for new deliveries without
   retaining a copy of the address in the delivery status. Never trigger an
   upload to populate that history.
3. For approved Upload alerts, preview changes before the first authorized
   upload. The helper sets `enabled=true` and `success=true`. It preserves the
   separate **Scheduled** switch, reminder settings and Startup. If the
   assignment needs a different combination, use native settings instead.
   ```sh
   venv/bin/python -I "$ops/scripts/muse_telegram.py" --enable-upload
   ```
   If sharing the stored public IP is approved, include `--approve-upload-ip`
   in both preview and apply commands. For Startup with OS and IP, use
   `--approve-startup-details` only with that separate approval. These flags
   preserve saved formats. Neither enables a field that was off.
   For Startup alone use `--enable-startup` instead. For both, include both
   flags. Preview reports the current switches and proposed `changes`.
   A blocked command exits with code 2. Resolve the reported condition
   before retrying. If already active, skip the
   write. Otherwise repeat the approved preview command with `--apply`.
   For example, with approved upload IP sharing, run
   ```sh
   venv/bin/python -I "$ops/scripts/muse_telegram.py" --enable-upload --approve-upload-ip --apply
   venv/bin/python -I "$ops/scripts/muse_telegram.py"
   ```
   Expect `upload=true`, `success=true`, the assigned `startup` value and
   unchanged scope and unrelated choices. A write reports `applied=true`.
   An unchanged repeat reports `applied=false` with an empty `changes` list.
   The helper sends no message.
   Do not use an off/on cycle for verification. Disabling Upload cancels
   pending messages and reminders.
4. Without its approval flag, activating Upload or Uploaded with `show_ip` is blocked
   (`review_upload_public_ip`). It also blocks enabling the master Upload
   switch with stored `confirm_ads` (`review_callback_receiver`).
   Activating Startup with `startup_details` without its approval flag returns
   (`review_device_details`). Preserve these choices and use native settings
   for an approved change. One installation per bot may receive callbacks.
   Full Startup shares the device label, OS and public IP when available.
   Resolve a missing connection with native `yt_muse status`
   first. Never repeat enrollment to clear a settings error.

## Verify delivery separately

- For approved IP sharing, verify `details` for Startup and `fields.show_ip`
  for upload-related alerts separately. With the owner's approval for lookup,
  check `bool(yt_startup.public_ip())` from `private_features` under the
  managed engine's normal proxy and TLS settings. Report availability only.
  The address can belong to a shared egress proxy. A lookup failure leaves
  the address out of the message. Keep the host proxy and TLS checks intact.
- **Startup** can send on the launch that enrolled this VM. A CLI install or
  later enablement waits for the next full launch. Check the local
  `startup_notice` row for the same destination and launch. Its `confirmed`
  time must have advanced to that launch or later, at whole-second precision.
  A reserved launch can still carry the previous confirmation.
- **Uploaded** or **Scheduled** is queued as soon as YouTube returns the accepted
  video ID and the uploader records it, before optional finishing work.
  Public, Private and Unlisted go to **Uploaded**, scheduled uploads to
  **Scheduled**. Both reminder modes use **Reminders**. No second acceptance
  alert follows when a schedule passes. Check receipt and cleanup separately.
  For an authenticated read of this installation's saved reminders and
  recent deliveries, use **Telegram → Activity → Refresh** or send `{"action":"activity"}`
  to the same panel endpoint with the existing session and headers.
  **Ready** indicates a pending reminder. **Sent** records Telegram acceptance.
  On the next authorized upload, verify the matching native outbox entry
  (`kind=success`, `state=sent`) read-only for that destination, channel
  and video. A queued alert or accepted video ID alone cannot confirm delivery.
- Report missing delivery evidence as pending. Keep any diagnostic read
  local and omit raw event data, tokens, IDs and addresses from reports.
  Never resend a message, restart production, schedule work or upload a
  video solely to verify setup.
