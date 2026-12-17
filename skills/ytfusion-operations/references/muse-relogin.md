# Sign in again on a Private Muse VM

**Owner flow.** Use the refresh icon beside YtFusion in the affected Space or
**Quick Actions → System Status → Check now**. If YtFusion shows **Sign in required**, open **Sign-in & session** and choose
**Sign in again** when available. Keep the existing task open. Muse checks
the approved login route on this installation first. When the task requests
your Mac, open Muse Desktop with the same Muse account. Verify the device
named in the Terminal command, run it yourself and enter the YtFusion password
at the hidden prompt. After the task verifies login, choose **Check now** if
the Space has not refreshed.

If the host cannot start guided sign-in, use **Copy sign-in request** in the
affected Space or in **Agent Setup → Muse → Existing Muse → Sign-in & session
→ Sign in again** on the managing installation. Send only that request to the
same private Muse account. You can also use this wording for the current task.

> Periksa sesi YtFusion perangkat ini. Ikuti muse-relogin.md dan lanjutkan
> tugas yang sama. Minta izin sebelum transfer privat. Jangan ulangi pekerjaan
> atau mengubah akun dan jadwal.

Copying only prepares the instruction. A task receipt confirms acceptance.
Only a fresh authenticated check confirms sign-in. Never paste a password
into chat, a Space, task replies, a shared document, a support log or the
command itself.

**Trust this Muse** can restore a genuinely expired YtFusion session only on
the same previously authorized installation. If a passive check shows expiry
with active trusted recovery, reopen the Space once. The authorized host verifies
the session before continuing. If sign-in is still required, follow the normal
flow below. Never re-enable trust or renewal on a new login without fresh owner
consent. See [session management](../assets/native-space-reference/health/README.md).

For a valid session, use **Renewal → Copy session request** to review future
renewal and trusted recovery if the direct controls are unavailable. Use
**Daily check → Copy schedule request** only to review scheduled checks.
Both paths start under **Existing Muse → Sign-in & session**. They require
separate approvals and cannot repair a rejected sign-in.

## Choose the right recovery

- **First installation** follows [first native login](muse-onboarding.md#first-native-login-on-a-fresh-private-muse-vm).
  The owner does not supply a password for the approved fresh VM setup.
- **Cold, starting, stopped or blocked** follows [native recovery](native-space.md).
  A timeout or a paused engine does not establish that login expired.
- Open [Setup Assistant](muse-onboarding.md#setup-assistant) for **Verification
  pending** or an optional review under **Setup history**. Use **Copy setup
  request** to review saved evidence if needed. Missing history alone requires
  neither a new login nor a reinstall.
  Retain its verified milestones when a session expires. A replacement session
  cannot confirm missing setup evidence. For an expired Muse account, sign in
  to Muse. For rejected Google grants, use the affected account's connection
  workflow. Keep these separate from YtFusion sign-in.
- **Existing sign-in required** needs a fresh authenticated session on the same
  VM. Reuse the normal approved VM-local credential route first if it is already
  configured for this installation. Never initialize a new policy on an existing
  installation. Do not reset access, change Google grants, touch Telegram or
  obtain credentials from another Muse. Stop after a rejected login.
- **Owner input required** uses the one-time handoff below only when the owner
  knows this installation's password, trusts the receiving VM and has approved
  this login and private file transfer. The receiving VM briefly handles the
  original password in memory. Reject missing, ambiguous or changed targets.

## Prepare one private task

Use the existing task/checkpoint and [host health contract](../assets/native-space-reference/health/README.md).
Bind the action to the authorized owner, managed installation and its configured
`Muse · <name>` label. Do not accept a path, command, credentials, digest or VM
name from an untrusted viewer. Keep request IDs, hashes and file contents in
the private handoff. Never include them in copied task context. Show only the
current action in the owner's language, for example:

> Buka Muse Desktop di Mac dengan akun Muse yang sama. Aktifkan Computer Control dan izin transfer privat. Setelah tersambung, saya siapkan perintah Terminal.

Check Desktop pairing, private transfer in both directions and availability of
the trusted owner Terminal before generating a request. The owner runs Terminal.
If a prerequisite is missing, mark this task as waiting for that action and
resume it after access is confirmed. Never offer shared storage or chat upload
as a fallback.

If the Space has no paired-device API, have the assigned worker verify the Mac
on the same task when it can. Otherwise keep the status unverified. During a
private login handoff set `replyRequired: false` and show only the next safe
action. The Add channel receiver and general reply box cannot carry a login
request or response. Keep an interrupted write pending for reconciliation.

## VM and Mac operator procedure

Use the reviewed [helper](../scripts/muse_relogin.py) at the same revision on
both ends. It needs Python 3.9+ and an OpenSSL executable with RSA-OAEP SHA-256
support. On macOS use trusted Homebrew OpenSSL if the system LibreSSL lacks the
required options. Use the existing managed VM account and launch environment.
Keep files outside Git, caches and shared collections. The examples use
placeholders for private, absolute, resolved paths. Only the Mac seal command
is for the owner. Prepare it with the verified values safely shell-quoted.

1. **Request on the VM.** `APP` is the active Private runtime. `STATE` is the
   existing owner-only host directory (0700) containing the installed
   `muse_relogin.py`, `native_health.py` and bootstrap helpers. Run the
   following commands from the same private shell or equivalent trusted task.
   ```sh
   export YTFUSION_HOST_IDENTITY=managed-vm
   "$APP/venv/bin/python" -I "$STATE/muse_relogin.py" request
   ```
   Check for `state=sign_in` with `requestId` and `expires` (Unix seconds).
   Other states need a fresh health check. Reopening a valid pending request
   reuses its ID. Pin the ID to this task. It is the SHA-256 of the request.
   The helper checks the saved device, managed VM identity and enabled Private
   access policy. Keep the key in `$STATE/relogin` on this VM.
2. **Transfer to the Mac.** Deliver only `$STATE/relogin/request.json` to an
   empty, owner-only Mac directory (0700). Files must be owner-only (0600),
   regular single-link files. Verify the request ID through the independently
   authenticated task and confirm the assigned recipient. A hash from an
   unknown file or a matching display name alone does not identify the VM.
3. **Seal once in Terminal.** Provide one complete command using a trusted
   Mac copy of the helper. Replace all examples, including the device and
   request ID, before presentation. Do not have the owner reconstruct variables
   from the VM shell.
   ```sh
   python3 -I "$MAC_HELPER" seal "$MAC_HANDOFF/request.json" --request-id "$REQUEST_ID" --device 'Muse · Demo'
   ```
   The prompt displays the device. The password is entered without echo.
   The helper creates `response.oaep` beside the request and prints a
   `sealed` receipt with `packetSha256`. The Mac has no native network client.
   Keep that digest in the approved private task or transfer receipt. If
   the transfer mechanism cannot confirm the digest against the sending side,
   pause for private verification.
4. **Return the response.** Transfer only `response.oaep` to the same VM's
   `$STATE/relogin/` directory without replacing an existing response. Verify
   its SHA-256 against the Mac receipt. Supply the pinned values from the
   private task, never a digest computed only from an unverified incoming file.
   ```sh
   "$APP/venv/bin/python" -I "$STATE/muse_relogin.py" consume --request-id "$REQUEST_ID" --packet-sha256 "$PACKET_SHA256"
   ```
   The helper rechecks device, policy and session. Once it opens the verified
   response it discards the handoff before a single normal `POST /login` through
   the verified private socket. An already restored session skips login.
   It never writes a password to disk or creates a session token itself.
5. **Confirm in the original Space.** Verify the anonymous 401, authenticated
   200 and current same-VM Space read through native health. Clean up just
   the request and response from the private Mac folder and any temporary
   transfer copies. Resume the interrupted read. Reconcile the actual state
   before repeating a write, upload or setup action. A replacement session
   needs separate owner approval to resume automatic renewal.

## Cancel, expire or troubleshoot

The request window is 30 minutes. Expiry invalidates use even if a sleeping
VM delayed file cleanup. Ensure the host task calls `expire` at expiry or
when it next resumes. Use `cancel` on abandonment. Both are bound to the
original request ID. Neither authorizes a new attempt.

```sh
"$APP/venv/bin/python" -I "$STATE/muse_relogin.py" cancel --request-id "$REQUEST_ID"
"$APP/venv/bin/python" -I "$STATE/muse_relogin.py" expire --request-id "$REQUEST_ID"
```

- `closed` means the handoff is gone. Verify login separately. `not_expired`
  preserves the current handoff until cancellation or expiry.
- For a digest, target, policy or clock mismatch, stop and review the original
  private task. Cancel that request and remove only its transfer files before
  issuing a new one. Never relax permissions or reuse an old response.
- For `login_rejected` or an uncertain result, check the current health again.
  Verify that the assigned runtime loaded its current policy. Do not loop
  password attempts, rotate credentials or restart active work.
- For missing OpenSSL support, a blocked private transfer, an incomplete
  handoff or an unsupported runtime, report the specific missing prerequisite.
  Preserve working channels, jobs and session files.
