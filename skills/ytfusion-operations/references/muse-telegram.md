# Telegram on a new Private Muse installation

YtFusion owns the connection and sends Startup itself. The native engine can
enroll on launch without an AI task, browser, localhost form or second login.
Muse may still need its existing [cold recovery](native-space.md) to start
the engine after VM replacement. Opening a Space alone never sends a message.

## Decide once during native setup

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
   If `configured` or `preserved` is true, leave it alone. An intentional
   disconnect, disabled switch or existing outbox survives updates and recovery.
   An unreadable store is a blocker. Do not delete or replace it. With an
   empty installation, `source` reports `host`, `sealed` or `none` in this
   process. A credential mounted only in the supervisor may be unavailable
   in a separate shell. Check the deployment assignment before pairing.
3. A dedicated credential provisioned by the owner for this VM or an approved
   VM-specific sealed response authorizes Startup Ringkas in the owner's
   private chat. It shares the saved device name, Private status and WIB launch
   time, plus the last confirmed time when available. The VM obtains full bot
   access. Never infer permission from repository access, a label or the topic
   map. If pairing was assigned but this VM lacks approval, include this one
   choice with the existing onboarding questions. If unassigned, skip the
   transfer and continue other setup. Never ask for a token in chat.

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

## Verify the outcome

- Validation uses `getMe` and `getChat` through the managed engine's normal
  HTTPS proxy and TLS. All six distinct routes must match the Private map.
  A mismatch or network failure leaves the connection unwritten. Inspect the
  saved label, identity, owner-only permissions, proxy availability and topic
  map. Keep setup active for other tasks. Never force a write or create topics.
- Run `status` again and check the authenticated native panel read from the
  host. Expect `configured`, `startup` and `device` true, `routes` 6,
  `details`, `confirm_ads` and `upload` false. Confirm the saved device label and mode 0600.
  Leave all Telegram operations outside the Space bridge.
- Launch-time enrollment can send the first real Startup on that same launch.
  CLI installation on a running engine waits for the next full start.
  Check the local `startup_notice.confirmed` against that launch if available.
  Report delivery as pending until confirmed. No test message, resend, extra
  production restart or schedule is part of first-use verification.
- See [Private notifications](yt-upload.md#optional-private-yt-upload-alerts)
  for later owner changes. Keep notifications for uploads and ad confirmation
  disabled unless separately assigned.
