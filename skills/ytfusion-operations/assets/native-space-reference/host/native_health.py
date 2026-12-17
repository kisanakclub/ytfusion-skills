#!/usr/bin/env python3
"""Fixed managed-VM health probe, optional session upkeep and private login.

Install beside bootstrap-claim.py and substitute APP as for supervise-native.sh.
The privileged bridge may expose only check/use; daily is the trusted scheduler.
Policy changes are host-only operations after owner confirmation. The helper
never launches a process for cold recovery; the caller uses the shared claim.
login() is an in-process function for the private receiver only, never a CLI.
"""
from __future__ import annotations

import contextlib
import errno
import fcntl
import hashlib
import http.client
import json
import os
from pathlib import Path
import re
import secrets
import socket
import stat
import struct
import subprocess
import sys
import tempfile
import time
from http.cookies import SimpleCookie
from urllib.parse import urlencode

STATE = Path(__file__).resolve().parent
APP = Path("<APP_DIR>")
DAY = 86400
WINDOW = 90 * DAY
RENEW_INTERVAL = 23 * 3600  # tolerate scheduling drift
POLICY = "health-policy.json"
JAR = "cookies.txt"
STATUS = "/api/test"  # authenticated constant-time JSON, no channel enumeration
DEVICE = "/api/private/muse-device"
INTENT = ".muse-device-intent"
VERIFIER = ".muse-device-verifier"
MAX_AGE = 14 * DAY
STOP = "native-health.stopped"
ENABLE = {"enable-use": "use", "enable-daily": "daily"}
COMMANDS = ("check", "use", "daily", "stop", "resume", "disable", "disable-daily", "enable-use")


class Outcome(Exception):
    """Only fixed labels can cross the host boundary."""


def _iso(epoch):
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(epoch)) if epoch else None


def _hash(value):
    return hashlib.sha256(value.encode()).hexdigest()


def _private(info):
    if (not stat.S_ISREG(info.st_mode) or info.st_uid != os.getuid()
            or info.st_mode & 0o077 or info.st_nlink != 1 or info.st_size > 65536):
        raise ValueError


def _read(path):
    try:
        fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    except FileNotFoundError:
        return None
    with os.fdopen(fd, "rb") as f:
        _private(os.fstat(fd))
        data = f.read(65537)
        if len(data) > 65536:
            raise ValueError
        return data


def _replace(name, data):
    fd, tmp = tempfile.mkstemp(dir=STATE)
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp, STATE / name)
    finally:
        Path(tmp).unlink(missing_ok=True)


@contextlib.contextmanager
def _lock():
    info = STATE.lstat()
    if not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid() or info.st_mode & 0o077:
        raise ValueError
    fd = os.open(STATE / ".native-session.lock", os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW, 0o600)
    with os.fdopen(fd, "r+b") as f:
        _private(os.fstat(fd))
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise Outcome("blocked", "check_in_progress") from None
        yield


def installation():
    """Same binding as native hds_host_identity.managed_vm_signature, no init."""
    try:
        if not APP.is_absolute() or (APP / "secrets").is_symlink():
            raise ValueError
        raw = _read(APP / "secrets/managed_vm_identity.json")
        if not raw or len(raw) > 4096:
            raise ValueError
        data = json.loads(raw)
        key = data["instanceId"]
        schema = "ytfusion-managed-vm-identity/v1"
        if data["schema"] != schema or not re.fullmatch("[0-9a-f]{32}", key):
            raise ValueError
        return _hash(f"{schema}:{APP.resolve()}:{key}")
    except (ValueError, KeyError, TypeError, OSError):
        raise Outcome("blocked", "identity_unverified") from None


def _policy(instance):
    content = _read(STATE / POLICY)
    if content is None:
        return {"instance": instance, "mode": "off"}
    doc = json.loads(content)
    if doc["instance"] != instance:
        raise Outcome("blocked", "identity_unverified")
    if doc["mode"] not in ENABLE.values() or not re.fullmatch("[0-9a-f]{64}", doc["binding"]):
        raise ValueError
    for field in ("approved", "lastDaily", "renewed"):
        stamp = doc.get(field, 0)
        if type(stamp) is not int or not 0 <= stamp <= time.time():
            raise ValueError
    if not doc["approved"]:
        raise ValueError
    return doc


def _supervisor():
    path = STATE / "supervisor.pid"
    try:
        if path.is_symlink():
            raise ValueError
        pid = int(path.read_text().strip())
        if pid <= 1:
            raise ValueError
        proc = Path("/proc") / str(pid)
        if proc.stat().st_uid != os.getuid():
            raise ValueError
        if os.fsencode(STATE / "supervise-native.sh") not in (proc / "cmdline").read_bytes().split(b"\0"):
            raise ValueError
        return pid
    except FileNotFoundError:
        if Path("/proc/self/cmdline").is_file():
            return None
    except (OSError, ValueError):
        pass
    raise Outcome("blocked", "supervisor_unverified")


def _verify_peer(sock, pid):
    # Check ownership of each new connection *before* sending a credential.
    peer, uid, _ = struct.unpack("3i", sock.getsockopt(socket.SOL_SOCKET, socket.SO_PEERCRED, 12))
    proc = Path("/proc") / str(peer)
    if (not pid or uid != os.getuid() or (proc / "cwd").resolve() != APP.resolve()
            or f"PPid:\t{pid}" not in (proc / "status").read_text().splitlines()
            or b"src.hds_startup:create_app" not in (proc / "cmdline").read_bytes().split(b"\0")
            or b"YTFUSION_HOST_IDENTITY=managed-vm" not in (proc / "environ").read_bytes().split(b"\0")):
        raise Outcome("blocked", "engine_not_identified")


class _Cookies(list):
    device = None
    expiry = None


def _request(pid, path, session=None, form=None, *, intent=None):
    # Never use a proxy, follow redirects, forward headers, or print response bodies.
    sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    with sock, contextlib.closing(http.client.HTTPConnection("127.0.0.1")) as client:
        sock.settimeout(3)
        try:
            sock.connect(str(STATE / "native.sock"))
        except OSError as e:
            if path == "/ping" and e.errno in (errno.ENOENT, errno.ECONNREFUSED):
                if pid:
                    raise Outcome("starting", "starting") from None
                raise Outcome("cold", "engine_cold") from None
            raise
        _verify_peer(sock, pid)
        client.sock = sock
        headers = {"Connection": "close"}
        if session:
            headers["Cookie"] = "session=" + session
        if intent:
            if path != DEVICE or form:
                raise ValueError
            headers["X-YtFusion-Intent"] = intent
        if form:
            headers.update({"Origin": "http://127.0.0.1", "Content-Type": "application/x-www-form-urlencoded"})
        client.request("POST" if form or intent else "GET", path, form, headers)
        with client.getresponse() as response:
            if path != "/login" and response.status == 200:
                if response.headers.get_content_type() != "application/json":
                    raise Outcome("blocked", "engine_not_identified")
                value = json.loads(response.read(2 * 1024 * 1024 + 1))
                if not isinstance(value, dict) or (path == "/ping" and value.get("ping") != "pong"):
                    raise Outcome("blocked", "engine_not_identified")
                if ((path == STATUS and value != {"status": "ok"})
                        or (path == DEVICE and value != {"ok": True})):
                    raise Outcome("blocked", "engine_not_identified")
            cookies = _Cookies(response.headers.get_all("Set-Cookie", []))
            if path == STATUS:
                cookies.device = response.getheader("X-YtFusion-Device")
                stamp = response.getheader("X-YtFusion-Expiry", "")
                if stamp.isdigit() and len(stamp) <= 12:
                    cookies.expiry = int(stamp)
            return response.status, cookies


def _claim(*args):
    result = subprocess.run(
        [sys.executable, str(STATE / "bootstrap-claim.py"), *args],
        env={**os.environ, "BOOTSTRAP_STATE_DIR": str(STATE)},
        stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=3, check=True,
    )
    return json.loads(result.stdout)


def _probe():
    claim = _claim("read")
    auth_block = (claim.get("reason") == "auth_not_ready" and claim.get("state") == "blocked"
                  and claim.get("interrupted_jobs") == 0 and bool(claim.get("claim_id")))
    if claim["state"] == "starting":
        raise Outcome("starting", "starting")
    if claim.get("interrupted_jobs", 0) or (claim["state"] not in ("idle", "ready") and not auth_block):
        reason = claim.get("reason")
        if reason in ("active_work_present", "interrupted_work_present", "inspection_unavailable"):
            raise Outcome("blocked", reason)
        raise Outcome("blocked", "recovery_blocked")
    pid = _supervisor()
    if _request(pid, "/ping")[0] != 200 or _request(pid, STATUS)[0] != 401:
        raise Outcome("blocked", "engine_not_identified")
    return pid, claim.get("claim_id") if auth_block else None


def _cookie(raw):
    # Keep other entries and file comments. Reject ambiguous host cookies.
    found = None
    for idx, line in enumerate((raw or b"").decode("utf-8").splitlines()):
        line = line.removeprefix("#HttpOnly_")
        fields = line.split("\t")
        if len(fields) < 6 or fields[0] not in ("127.0.0.1", ".127.0.0.1") or fields[5] != "session":
            continue
        if (found or len(fields) != 7 or fields[2:4] != ["/", "FALSE"]
                or not re.fullmatch(r"[a-zA-Z0-9._+=/-]{1,8192}", fields[6])):
            raise ValueError
        found = idx, fields[6], int(fields[4])
    return found or (None, None, 0)


def _issued(headers, now):
    cookies = [h for h in headers if h.lstrip().startswith("session=")]
    if len(cookies) == 1:
        parsed = SimpleCookie(cookies[0])
        if set(parsed) == {"session"}:
            c = parsed["session"]
            if (c["path"] == "/" and c["httponly"] and not c["domain"] and not c["secure"]
                    and re.fullmatch(r"[a-zA-Z0-9._+=/-]{1,8192}", c.value)
                    and c["max-age"].isdigit() and 0 < int(c["max-age"]) <= MAX_AGE):
                return c.value, now + int(c["max-age"])
    return None, 0


def _device_request(pid, cookie, action, now):
    # The one-shot proof is sent only to the verified supervisor child. The
    # next device credential never leaves this host or appears in receipts.
    nonce, key = secrets.token_hex(32), secrets.token_hex(32)
    _replace(INTENT, json.dumps(dict(action=action, at=now, proof=_hash(nonce), next=_hash(key))).encode())
    try:
        status, headers = _request(pid, DEVICE, cookie, intent=nonce)
        if status != 200:
            if action == "restore":
                raise Outcome("sign_in", "session_rejected")
            raise Outcome("blocked", "login_unverified")
        return headers, key
    finally:
        (STATE / INTENT).unlink(missing_ok=True)


def _save_policy(raw, policy, **changes):
    if (installation() != policy["instance"] or _read(STATE / JAR) != raw
            or _policy(policy["instance"]) != policy or os.path.lexists(STATE / STOP)):
        raise Outcome("blocked", "session_changed")
    policy.update(changes)
    if policy.get("deviceKey") is None:
        policy.pop("deviceKey", None)
    _replace(POLICY, json.dumps(policy).encode())


def _save_cookie(raw, index, token, expiry, policy, now, login, next_key=None):
    if (installation() != policy["instance"] or _read(STATE / JAR) != raw
            or _policy(policy["instance"]) != policy or os.path.lexists(STATE / STOP)):
        raise Outcome("blocked", "session_changed")
    lines = (raw.decode() if raw is not None else "# Netscape HTTP Cookie File").splitlines()
    row = f"#HttpOnly_127.0.0.1\tFALSE\t/\tFALSE\t{expiry}\tsession\t{token}"
    if index is None:
        lines.append(row)
    else:
        lines[index] = row
    _replace(JAR, ("\n".join(lines) + "\n").encode())
    if login:
        (STATE / VERIFIER).unlink(missing_ok=True)
        if policy.pop("deviceKey", None):
            _replace(POLICY, json.dumps(policy).encode())
    else:
        policy.pop("failed", None)
        if next_key:
            policy["deviceKey"] = next_key
        # A crash between these two replacements disables further renewal.
        policy.update(binding=_hash(token), renewed=now)
        _replace(POLICY, json.dumps(policy).encode())


def _operate(action, result, credentials, expected=None):
    now = int(time.time())
    if action in ("disable", "disable-daily"):
        # The scheduler may only revoke its own policy. Preserve a concurrent
        # on-use approval even when the schedule response arrived late.
        if action == "disable-daily" and _policy(installation())["mode"] != "daily":
            raise Outcome("blocked", "session_changed")
        (STATE / POLICY).unlink(missing_ok=True)
        (STATE / VERIFIER).unlink(missing_ok=True)
        result.update(renewalMode="off", dailyConfigured=False)
        if _claim("cancel_daily").get("result") != "cancelled":
            raise Outcome("blocked", "recovery_blocked")
        raise Outcome("disabled", "disabled")
    if action == "stop":
        _replace(STOP, b"paused\n")
    if action in ("stop", "resume") or os.path.lexists(STATE / STOP):
        # A pause must still work with an unreadable policy. No socket probe
        # or session access is needed to distinguish stored from active consent.
        with contextlib.suppress(Outcome, ValueError, KeyError, OSError, TypeError):
            mode = _policy(installation())["mode"]
            result.update(renewalMode=mode, dailyConfigured=mode == "daily")
        if action == "resume":
            if _claim("resume").get("result") != "resumed":
                raise Outcome("blocked", "recovery_blocked")
            raise Outcome("disabled", "resumed")
        raise Outcome("stopped", "owner_stopped")
    policy = _policy(installation())
    mode = policy["mode"]
    result.update(renewalMode=mode, dailyConfigured=mode == "daily")
    if ((action in ("enable-use", "disable-use") and mode == "daily")
            or (action == "enable-daily" and (mode == "use" or expected is None))):
        raise Outcome("blocked", "session_changed")
    raw = _read(STATE / JAR)
    index, current, expiry = _cookie(raw)
    if action == "inspect-policy" or expected is not None:
        # Private compare-and-set across the owner prompt. The opaque revision
        # never reaches a viewer or a normal check, login or scheduled receipt.
        revision = _hash(json.dumps([policy, _hash(current or ""), expiry], sort_keys=True))
        if expected is not None and expected != revision:
            raise Outcome("blocked", "session_changed")
        if action == "inspect-policy":
            result["policyRevision"] = revision
    until = policy.get("approved", 0) + WINDOW if policy["mode"] != "off" else 0
    inactive = None
    if not until:
        inactive = "disabled"
    elif now >= until:
        inactive = "policy_expired"
    elif not current or policy["binding"] != _hash(current):
        inactive = "approval_required"
    # Old cookie jars can contain a guessed 30-day or unknown expiry. Do
    # not present an impossible date or use it to reject a verified refresh.
    if expiry > now + MAX_AGE:
        expiry = 0
    result.update(renewUntil=_iso(until) if inactive != "approval_required" else None, expiresAt=_iso(expiry),
                  renewedAt=_iso(policy.get("renewed")) if inactive != "approval_required" else None,
                  lastDailyAt=_iso(policy.get("lastDaily")), useAllowed=not inactive,
                  dailyAllowed=policy["mode"] == "daily" and not inactive)
    if action in ("approve-device", "revoke-device"):
        if mode != "use" or expected is None:
            raise Outcome("blocked", "session_changed")
        if action == "revoke-device":
            (STATE / VERIFIER).unlink(missing_ok=True)
            _save_policy(raw, policy, deviceKey=None)
        elif inactive:
            raise Outcome("blocked", "session_changed")
    if action == "daily":
        if not result["dailyAllowed"]:
            raise Outcome("disabled", inactive or "disabled")
        policy["lastDaily"] = now
        result["lastDailyAt"] = _iso(now)
        _replace(POLICY, json.dumps(policy).encode())
    try:
        pid, pending_auth = _probe()
        needs = None
        headers = []
        next_key = None
        if not current:
            needs = "session_missing"
        elif expiry and expiry <= now and not (mode == "use" and not inactive and policy.get("deviceKey")):
            needs = "session_expired"
        else:
            status, headers = _request(pid, STATUS, current)
            device = getattr(headers, "device", None)
            supported = device in ("off", "trusted")
            trusted = bool(mode == "use" and not inactive and policy.get("deviceKey") and device == "trusted")
            result.update(deviceSupported=supported, deviceEnabled=trusted)
            if status == 401:
                needs = "session_expired" if expiry and expiry <= now else "session_rejected"
            elif status != 200:
                raise Outcome("blocked", "engine_not_identified")
            elif getattr(headers, "expiry", None) and now <= headers.expiry <= now + MAX_AGE:
                expiry = headers.expiry
                result["expiresAt"] = _iso(expiry)
        if needs and action == "use" and result["deviceEnabled"]:
            # Native verifies an expired signature, the current access revision
            # and the rotating grant. Never try this on check, daily or login.
            headers, next_key = _device_request(pid, current, "restore", now)
            reason = "restored"
        elif needs and credentials is None:
            raise Outcome("sign_in", needs)
        elif action == "approve-device":
            if not result["deviceSupported"] or result["deviceEnabled"]:
                raise Outcome("blocked", "session_changed")
            _, key = _device_request(pid, current, "trust", now)
            _save_policy(raw, policy, deviceKey=key)
            status, proof = _request(pid, STATUS, current)
            if status != 200 or getattr(proof, "device", None) != "trusted":
                raise Outcome("blocked", "login_unverified")
            result.update(deviceEnabled=True)
            reason = "enabled"
        elif credentials is not None and not needs:
            reason = "already_signed_in"
        elif action in ENABLE or action == "disable-use":
            if (installation() != policy["instance"] or _read(STATE / JAR) != raw
                    or _policy(policy["instance"]) != policy or os.path.lexists(STATE / STOP)):
                raise Outcome("blocked", "session_changed")
            if action == "disable-use":
                if mode != "use" or expected is None:
                    raise Outcome("blocked", "session_changed")
                (STATE / POLICY).unlink()
                (STATE / VERIFIER).unlink(missing_ok=True)
                result.update(renewalMode="off", deviceEnabled=False, useAllowed=False, renewUntil=None, renewedAt=None)
                return "disabled", "disabled"
            (STATE / VERIFIER).unlink(missing_ok=True)
            result["deviceEnabled"] = False
            until = now + WINDOW
            policy = {"instance": policy["instance"], "mode": ENABLE[action],
                      "approved": now, "binding": _hash(current)}
            _replace(POLICY, json.dumps(policy).encode())
            result.update(renewalMode=policy["mode"], renewUntil=_iso(until), useAllowed=True,
                          dailyAllowed=policy["mode"] == "daily",
                          dailyConfigured=policy["mode"] == "daily",
                          lastDailyAt=None, renewedAt=None)
            reason = "renewed" if expiry and expiry < now + 2 * DAY else "enabled"
        elif credentials is not None:
            username, password = credentials
            if not isinstance(username, str) or not username or not isinstance(password, str) or not password:
                raise Outcome("blocked", "login_unverified")
            status, headers = _request(pid, "/login", form=urlencode({"username": username, "password": password}))
            if status != 303:
                raise Outcome("sign_in", "login_rejected")
            reason = "signed_in"
        elif not inactive and action in ("use", "daily") and now - policy.get("renewed", 0) >= RENEW_INTERVAL:
            reason = "renewed"
        else:
            reason = inactive if inactive in ("approval_required", "policy_expired") else "authenticated"
        if reason in ("renewed", "signed_in", "restored"):
            token, expires = _issued(headers, now)
            # Only an authenticated native timestamp is authoritative. Never
            # compare a fresh native expiry to a guessed legacy jar value.
            verified = getattr(headers, "expiry", None)
            if not token or token == current or (not needs and verified and expires <= verified):
                if needs:
                    raise Outcome("blocked", "login_unverified")
                if not policy.get("failed"):
                    _save_policy(raw, policy, failed=True)
                reason = "renewal_unavailable"
            else:
                if _request(pid, STATUS, token)[0] != 200:
                    if not needs and not policy.get("failed"):
                        _save_policy(raw, policy, failed=True)
                    raise Outcome("blocked", "login_unverified")
                _save_cookie(raw, index, token, expires, policy, now, reason == "signed_in", next_key)
                result["expiresAt"] = _iso(expires)
                if reason == "signed_in":
                    result.update(deviceEnabled=False, useAllowed=False, dailyAllowed=False, renewUntil=None, renewedAt=None)
                else:
                    result.update(renewed=True, renewedAt=_iso(now))
        if reason in ("authenticated", "renewed") and not inactive:
            if policy.get("failed"):
                reason = "renewal_unavailable"
            elif policy.get("deviceKey") and not result["deviceEnabled"]:
                reason = "device_unavailable"
        if pending_auth and _claim("confirm_auth", pending_auth).get("result") != "published":
            raise Outcome("blocked", "recovery_blocked")
        return "ready", reason
    except (OSError, http.client.HTTPException):
        raise Outcome("blocked", "service_unavailable") from None


def _run(action, credentials=None, *, reserve=False, expected=None):
    claim_id = None
    result = dict(checkedAt=_iso(time.time()), expiresAt=None, renewed=False, renewUntil=None,
                  renewedAt=None, lastDailyAt=None, dailyAllowed=False, dailyConfigured=None,
                  useAllowed=False, renewalMode=None, deviceEnabled=False, deviceSupported=False)
    try:
        with _lock():
            try:
                state, reason = _operate(action, result, credentials, expected)
            except Outcome as outcome:
                if (not reserve or action != "daily" or not result["dailyAllowed"]
                        or outcome.args != ("cold", "engine_cold")):
                    raise
                # Second cold probe, stop/approval check and claim are inside
                # one session lock. No claim ID is part of a public result.
                claim = _claim("claim_daily")
                if claim.get("result") == "claimed":
                    claim_id = claim["claim_id"]
                elif claim.get("result") != "coalesced":
                    raise Outcome("blocked", "recovery_blocked")
                state, reason = "starting", "starting"
    except Outcome as outcome:
        state, reason = outcome.args
    except Exception:
        state, reason = "blocked", "state_unavailable"
    if state == "sign_in":
        result.update(useAllowed=False, dailyAllowed=False, renewUntil=None, renewedAt=None)
    return dict(result, state=state, reason=reason), claim_id


def health(action="check"):
    if action not in COMMANDS:
        raise ValueError("unsupported action")
    return _run(action)[0]


def login(username, password):
    return _run("login", (username, password))[0]


def _change_policy(action, revision):
    """Privileged, owner-approved changes only. Recheck the session under lock."""
    if not isinstance(revision, str) or not re.fullmatch("[0-9a-f]{64}", revision):
        raise ValueError("Missing policy revision")
    return _run(action, expected=revision)[0]


def set_use_policy(enabled, revision):
    if type(enabled) is not bool:
        raise ValueError("Invalid renewal choice")
    return _change_policy("enable-use" if enabled else "disable-use", revision)


def set_device_policy(enabled, revision):
    if type(enabled) is not bool:
        raise ValueError("Invalid device choice")
    return _change_policy("approve-device" if enabled else "revoke-device", revision)


def approve_daily(revision):
    return _change_policy("enable-daily", revision)


def reserve_daily():
    """Private scheduler only. Return one guarded claim or an updated probe."""
    return _run("daily", reserve=True)


if __name__ == "__main__":
    command = sys.argv[1] if len(sys.argv) == 2 else None
    if command == "inspect-policy":
        reply = _run(command)[0]
    elif command in ("approve-use", "revoke-use"):
        reply = set_use_policy(command == "approve-use", os.environ.get("NATIVE_POLICY_REVISION"))
    elif command in ("approve-device", "revoke-device"):
        reply = set_device_policy(command == "approve-device", os.environ.get("NATIVE_POLICY_REVISION"))
    elif command == "approve-daily":
        reply = approve_daily(os.environ.get("NATIVE_POLICY_REVISION"))
    elif command in COMMANDS:
        reply = health(command)
    else:
        sys.exit("Unsupported native health operation")
    print(json.dumps(reply))
