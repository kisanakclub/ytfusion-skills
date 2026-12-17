"""Owner-scoped Muse session renewal and cold recovery, disposable state only."""
import importlib.util
import json
from pathlib import Path
import shutil
import sqlite3
import tempfile
import unittest
from unittest.mock import patch
from urllib.parse import parse_qs


HOST = Path(__file__).resolve().parents[1] / "skills/ytfusion-operations/assets/native-space-reference/host"
spec = importlib.util.spec_from_file_location("daily_health", HOST / "daily_health.py")
daily = importlib.util.module_from_spec(spec)
spec.loader.exec_module(daily)
native = daily.native


class MuseHealthTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name).resolve()
        self.state = self.root / "host"
        app = self.root / "app"
        self.state.mkdir(mode=0o700)
        (app / "secrets").mkdir(parents=True)
        self.identity = app / "secrets/managed_vm_identity.json"
        self.write_identity("a" * 32)
        for script in ("bootstrap-claim.py", "bootstrap-native.sh"):
            shutil.copyfile(HOST / script, self.state / script)
        self.now = 1800000000
        self.jar = self.state / "cookies.txt"
        self.seed()
        self.cold = False
        self.rejected = set()
        self.posts = 0
        for obj, key, replacement in (
            (native, "APP", app), (native, "STATE", self.state),
            (native, "_supervisor", lambda: None if self.cold else 32),
            (native, "_request", self.request), (native.time, "time", lambda: self.now),
        ):
            swap = patch.object(obj, key, replacement)
            swap.start()
            self.addCleanup(swap.stop)

    def write_identity(self, instance):
        self.identity.write_text(json.dumps({
            "schema": "ytfusion-managed-vm-identity/v1", "instanceId": instance,
        }))
        self.identity.chmod(0o600)

    def seed(self, value="synthetic-0", days=14):
        self.jar.write_text(
            "# Netscape HTTP Cookie File\n"
            "example.test\tFALSE\t/\tFALSE\t0\tlocal\tpreserved\n"
            f"#HttpOnly_127.0.0.1\tFALSE\t/\tFALSE\t{self.now + days * native.DAY}\tsession\t{value}\n"
        )
        self.jar.chmod(0o600)

    def request(self, pid, path, session=None, form=None):
        if path == "/ping":
            if self.cold:
                raise native.Outcome("cold", "engine_cold")
            return 200, []
        if pid != 32:
            raise AssertionError("Missing supervisor")
        cookie = f"session=synthetic-{self.now}; path=/; Max-Age=1209600; httponly; samesite=lax"
        if path == "/api/test" and form is None:
            return (401, []) if not session or session in self.rejected else (200, [cookie])
        if path == "/login" and not session:
            self.posts += 1
            if parse_qs(form) == {"username": ["fixture"], "password": ["private+value"]}:
                return 303, [cookie]
            return 200, []
        raise AssertionError("Unexpected operation")

    def approve_daily(self):
        inspected = native._run("inspect-policy")[0]
        if inspected["state"] != "ready":
            return inspected
        return native.approve_daily(inspected["policyRevision"])

    def test_daily_cannot_inherit_approval_across_session_change_during_scheduling(self):
        first = native._run("inspect-policy")[0]["policyRevision"]
        self.seed("replacement")
        with self.assertRaises(ValueError):
            native.approve_daily(None)
        with self.assertRaises(ValueError):
            native.health("enable-daily")
        self.assertEqual(native.approve_daily(first)["reason"], "session_changed")
        self.assertFalse((self.state / native.POLICY).exists())
        self.assertFalse(native.health()["dailyAllowed"])
        self.assertTrue(self.approve_daily()["dailyAllowed"])
        self.assertEqual(native.health("disable-daily")["renewalMode"], "off")
        self.assertTrue(native.health("enable-use")["useAllowed"])
        self.assertEqual(native.health("disable-daily")["reason"], "session_changed")
        self.assertEqual(native.health()["renewalMode"], "use")

    def test_disabled_default_use_only_and_hard_expiration(self):
        original = self.jar.read_bytes()
        self.assertEqual(daily.run()["state"], "disabled")
        self.assertFalse(native.health("use")["useAllowed"])
        self.assertEqual(self.jar.read_bytes(), original)
        active = native.health("enable-use")
        self.assertTrue(active["useAllowed"])
        self.assertFalse(active["dailyAllowed"])
        self.assertFalse(active["dailyConfigured"])
        self.now += native.DAY
        self.assertEqual(daily.run()["state"], "disabled")
        self.assertFalse(native.health("check")["renewed"])
        self.assertEqual(self.jar.read_bytes(), original)
        renewed = native.health("use")
        self.assertTrue(renewed["renewed"])
        self.assertNotIn("synthetic", json.dumps(renewed))
        self.assertIn("preserved", self.jar.read_text())
        self.assertEqual(self.jar.stat().st_mode & 0o777, 0o600)
        self.assertNotIn("synthetic", (self.state / native.POLICY).read_text())
        self.now += 22 * 3600
        self.assertFalse(native.health("use")["renewed"])
        self.now += 2 * 3600
        self.assertTrue(native.health("use")["renewed"])
        self.now += 88 * native.DAY
        self.assertEqual(daily.run()["reason"], "policy_expired")
        self.assertFalse(native.health("check")["useAllowed"])

    def test_use_control_requires_the_exact_inspected_session_and_keeps_daily_separate(self):
        def inspect():
            return native._run("inspect-policy")[0]["policyRevision"]

        self.assertEqual(native.health()["renewalMode"], "off")
        self.assertNotIn("policyRevision", native.health())
        original = inspect()
        self.seed("changed")
        self.assertEqual(native.set_use_policy(True, original)["reason"], "session_changed")
        self.assertEqual(native.health()["renewalMode"], "off")
        self.assertEqual(native.set_use_policy(True, inspect())["renewalMode"], "use")
        self.assertEqual(self.approve_daily()["state"], "blocked")
        self.assertEqual(native.health("disable-daily")["state"], "blocked")
        current = inspect()
        self.cold = True
        self.assertEqual(native.set_use_policy(False, current)["state"], "cold")
        self.cold = False
        self.assertEqual(native.health()["renewalMode"], "use")
        self.assertEqual(native.set_use_policy(False, current)["renewalMode"], "off")
        self.assertEqual(self.approve_daily()["renewalMode"], "daily")
        self.assertEqual(native.set_use_policy(False, current)["state"], "blocked")
        self.assertEqual(native.set_use_policy(True, inspect())["state"], "blocked")
        self.assertTrue(native.health()["dailyAllowed"])
        self.assertEqual(native.health("disable-daily")["renewalMode"], "off")

    def test_approved_daily_renews_only_once_and_stops_at_deadline(self):
        self.seed(days=1)
        enrolled = self.approve_daily()
        self.assertTrue(enrolled["renewed"])
        self.assertIsNone(enrolled["lastDailyAt"])
        self.assertFalse(daily.run()["renewed"])
        self.now += native.DAY
        run = daily.run()
        self.assertTrue(run["renewed"])
        self.assertFalse(run["needsAttention"])
        self.assertEqual(run["lastDailyAt"], run["checkedAt"])
        self.assertEqual(run["renewUntil"], enrolled["renewUntil"])
        self.assertEqual(native.health()["lastDailyAt"], run["lastDailyAt"])
        self.assertFalse(native.health("use")["renewed"])
        self.now += 89 * native.DAY
        retired = daily.run()
        self.assertEqual(retired["reason"], "policy_expired")
        self.assertTrue(retired["dailyConfigured"])
        self.assertFalse(retired["dailyAllowed"])
        self.assertTrue(retired["needsAttention"])
        self.assertEqual(retired["lastDailyAt"], run["lastDailyAt"])

    def test_new_cookie_or_changed_instance_cannot_inherit_approval(self):
        self.approve_daily()
        self.seed("replacement")
        self.assertEqual(daily.run()["reason"], "approval_required")
        status = native.health("use")
        self.assertEqual(status["state"], "ready")
        self.assertFalse(status["useAllowed"])
        self.assertIsNone(status["renewUntil"])
        self.write_identity("b" * 32)
        self.assertEqual(native.health()["reason"], "identity_unverified")
        self.assertEqual(self.approve_daily()["state"], "blocked")

    def test_401_requires_login_with_new_approval_not_automatic_retry(self):
        self.approve_daily()
        self.rejected.add("synthetic-0")
        blocked = daily.run()
        self.assertEqual(blocked["state"], "sign_in")
        self.assertTrue(blocked["needsAttention"])
        self.assertFalse(blocked["dailyAllowed"])
        self.assertEqual(self.posts, 0)
        self.assertEqual(native.login("fixture", "wrong")["reason"], "login_rejected")
        success = native.login("fixture", "private+value")
        self.assertEqual(success["reason"], "signed_in")
        self.assertFalse(success["dailyAllowed"])
        self.assertNotIn("private", json.dumps(success) + self.jar.read_text())
        self.assertEqual(daily.run()["reason"], "approval_required")
        self.assertEqual(native.login("fixture", "unused")["reason"], "already_signed_in")
        self.assertEqual(self.posts, 2)

    def test_legacy_expiry_is_untrusted_until_verified(self):
        for days in (28, 0):
            with self.subTest(days=days):
                self.seed(days=days)
                if not days:
                    self.jar.write_text(self.jar.read_text().replace(str(self.now), "0"))
                original = self.jar.read_bytes()
                self.assertIsNone(native.health()["expiresAt"])
                native.health("enable-use")
                self.assertEqual(self.jar.read_bytes(), original)
                self.now += native.DAY
                response = native.health("use")
                self.assertTrue(response["renewed"])
                self.assertEqual(native._cookie(self.jar.read_bytes())[2], self.now + 14 * native.DAY)
                native.health("disable")

    def test_failed_renewal_survives_passive_checks_until_verified(self):
        native.health("enable-use")
        self.now += native.DAY
        def without_cookie(pid, path, session=None, form=None):
            code, _ = self.request(pid, path, session, form)
            return code, []
        with patch.object(native, "_request", without_cookie):
            self.assertEqual(native.health("use")["reason"], "renewal_unavailable")
        self.assertEqual(native.health()["reason"], "renewal_unavailable")
        self.assertTrue(native.health("use")["renewed"])
        self.assertEqual(native.health()["reason"], "authenticated")

    def test_trust_requires_separate_approval_and_restore_only_on_authorized_use(self):
        def inspect():
            return native._run("inspect-policy")[0]["policyRevision"]
        operations = []
        def device(pid, path, session=None, form=None, intent=None):
            if path == native.DEVICE:
                record = json.loads((self.state / native.INTENT).read_text())
                self.assertEqual(record["proof"], native._hash(intent))
                operations.append(record["action"])
                (self.state / native.VERIFIER).write_text(record["next"])
                return self.request(pid, native.STATUS, "device-accepted")
            code, headers = self.request(pid, path, session, form)
            result = native._Cookies(headers)
            result.device = "off"
            if session:
                policy = native._policy(native.installation())
                if policy.get("deviceKey") and policy.get("binding") == native._hash(session):
                    self.assertEqual((self.state / native.VERIFIER).read_text(), native._hash(policy["deviceKey"]))
                    result.device = "trusted"
            return code, result
        with patch.object(native, "_request", device):
            self.assertEqual(native.set_device_policy(True, inspect())["state"], "blocked")
            native.health("enable-use")
            self.assertFalse(native.health()["deviceEnabled"])
            stale = inspect()
            self.now += native.DAY
            self.assertTrue(native.health("use")["renewed"])
            self.assertEqual(native.set_device_policy(True, stale)["reason"], "session_changed")
            approved = native.set_device_policy(True, inspect())
            self.assertTrue(approved["deviceEnabled"])
            self.assertNotIn("deviceKey", json.dumps(approved))
            self.assertFalse((self.state / native.INTENT).exists())
            self.assertEqual(operations, ["trust"])
            self.now += 16 * native.DAY
            self.rejected.add(native._cookie(self.jar.read_bytes())[1])
            self.assertEqual(native.health()["state"], "sign_in")
            self.assertTrue(native.health()["deviceEnabled"])
            self.assertFalse(native.health("daily")["dailyAllowed"])
            self.assertEqual(operations, ["trust"])
            restored = native.health("use")
            self.assertEqual(restored["reason"], "restored")
            self.assertEqual(restored["renewUntil"], approved["renewUntil"])
            self.assertEqual(operations, ["trust", "restore"])
            self.assertTrue(native.health()["deviceEnabled"])
            revoked = native.set_device_policy(False, inspect())
            self.assertEqual(revoked["state"], "ready")
            self.assertTrue(revoked["useAllowed"])
            self.assertFalse(revoked["deviceEnabled"])
            self.now += 16 * native.DAY
            self.assertEqual(native.health("use")["state"], "sign_in")
            self.assertEqual(operations, ["trust", "restore"])
            self.assertEqual(self.posts, 0)

    def test_expired_and_missing_are_distinct_from_offline_or_timeout(self):
        self.seed(days=-1)
        self.assertEqual(native.health()["reason"], "session_expired")
        self.jar.unlink()
        self.assertEqual(native.health()["reason"], "session_missing")
        self.cold = True
        self.assertEqual(native.health()["state"], "cold")
        with patch.object(native, "_request", side_effect=TimeoutError("sensitive")):
            status = native.health()
            self.assertEqual(status["reason"], "service_unavailable")
            self.assertNotIn("sensitive", json.dumps(status))

    def test_unverified_session_or_unsafe_jar_is_never_replaced(self):
        original = self.jar.read_bytes()
        self.approve_daily()
        self.now += native.DAY
        self.rejected.add(f"synthetic-{self.now}")
        self.assertEqual(daily.run()["state"], "blocked")
        self.assertEqual(self.jar.read_bytes(), original)
        self.jar.chmod(0o644)
        self.assertEqual(native.health()["state"], "blocked")
        self.jar.chmod(0o600)
        self.jar.write_bytes(original + original)
        self.assertEqual(native.health()["state"], "blocked")

    def test_login_replacement_during_renewal_wins(self):
        native.health("enable-use")
        self.now += native.DAY

        def race(pid, path, session=None, form=None):
            if session == f"synthetic-{self.now}":
                self.seed("new-login")
            return self.request(pid, path, session, form)

        with patch.object(native, "_request", race):
            self.assertEqual(native.health("use")["reason"], "session_changed")
        self.assertIn("new-login", self.jar.read_text())
        self.assertFalse(native.health()["useAllowed"])

    def test_confirm_auth_only_for_existing_claim_with_no_interrupted_work(self):
        key = native._claim("claim", "manual")["claim_id"]
        native._claim("publish", key, "blocked", "auth_not_ready", "0")
        self.assertEqual(native._claim("confirm_auth", "stale")["result"], "stale_claim")
        self.rejected.add("synthetic-0")
        self.assertEqual(native.health()["state"], "sign_in")
        self.assertEqual(native._claim("read")["state"], "blocked")
        self.assertEqual(native.login("fixture", "private+value")["state"], "ready")
        self.assertEqual(native._claim("read")["reason"], "session_verified")
        native._claim("publish", key, "blocked", "auth_not_ready", "1")
        self.assertEqual(native.health()["state"], "blocked")
        self.assertEqual(native._claim("confirm_auth", key)["result"], "stale_claim")

    def test_paused_policy_readback_distinguishes_revoked_from_unreadable_without_probing(self):
        self.assertFalse(native.health()["dailyConfigured"])
        self.assertTrue(self.approve_daily()["dailyConfigured"])
        with patch.object(native, "_probe") as probe:
            self.assertTrue(native.health("stop")["dailyConfigured"])
            self.assertTrue(native.health()["dailyConfigured"])
            self.assertFalse(native.health()["dailyAllowed"])
            (self.state / native.POLICY).write_text("unreadable")
            status = native.health()
            self.assertEqual(status["state"], "stopped")
            self.assertIsNone(status["dailyConfigured"])
            self.assertIsNone(status["renewalMode"])
            self.assertFalse(native.health("disable")["dailyConfigured"])
            self.assertFalse(native.health()["dailyConfigured"])
            self.assertFalse(native.health("resume")["dailyConfigured"])
            probe.assert_not_called()

    def test_pause_resume_prevents_stale_start_and_preserves_other_blocks(self):
        self.approve_daily()
        key = native._claim("claim", "manual")["claim_id"]
        self.assertEqual(native.health("stop")["state"], "stopped")
        with patch.object(daily, "restore") as restore:
            self.assertEqual(daily.run()["state"], "stopped")
            restore.assert_not_called()
        self.assertEqual(native._claim("claim", "yt-upload")["reason"], "owner_stopped")
        self.assertEqual(native._claim("read")["reason"], "owner_stopped")
        self.assertEqual(native.health("resume")["reason"], "resumed")
        stale = native._claim("publish", key, "ready", "already_running", "0")
        self.assertEqual(stale["result"], "stale_claim")
        self.assertEqual(native.health()["state"], "ready")
        key = native._claim("claim", "manual")["claim_id"]
        native._claim("publish", key, "blocked", "active_work_present", "0")
        native.health("stop")
        native.health("resume")
        self.assertEqual(daily.run()["state"], "blocked")
        self.assertEqual(native._claim("claim_daily")["result"], "blocked")
        self.assertEqual(native._claim("read")["reason"], "active_work_present")

    def test_cold_daily_coalesces_and_checks_native_after_bootstrap(self):
        self.approve_daily()
        self.cold = True

        def start(key):
            self.assertEqual(native._claim("read")["claim_id"], key)
            self.assertEqual(native._claim("claim", "yt-upload")["result"], "coalesced")
            self.cold = False
            self.rejected.add("synthetic-0")
            native._claim("publish", key, "blocked", "auth_not_ready", "0")
            return False

        with patch.object(daily, "restore", side_effect=start) as restore:
            status = daily.run()
            restore.assert_called_once()
        self.assertNotIn("claim_id", status)
        self.assertTrue(status["needsAttention"])
        self.assertEqual(status["state"], "sign_in")
        self.assertEqual(native._claim("read")["reason"], "auth_not_ready")

    def test_real_bootstrap_refuses_active_drive_work(self):
        self.approve_daily()
        self.cold = True
        collection = self.root / "collection"
        for name, table in (
            ("drive_jobs/jobs.sqlite3", "jobs"),
            ("upload_dispatch/queue.sqlite3", "jobs"),
            ("youtube_attempts.sqlite3", "attempts"),
        ):
            path = collection / "runtime" / name
            path.parent.mkdir(parents=True, exist_ok=True)
            db = sqlite3.connect(path)
            with db:
                db.execute(f"CREATE TABLE {table}(state TEXT, progress TEXT)")
                if name.startswith("drive_jobs"):
                    db.execute("INSERT INTO jobs VALUES ('running', '{}')")
            db.close()
        with patch.dict("os.environ", BOOTSTRAP_COLLECTION_ROOT=str(collection)):
            result = daily.run()
        self.assertTrue(result["needsAttention"])
        self.assertEqual(result["state"], "blocked")
        self.assertEqual(result["reason"], "active_work_present")
        self.assertEqual(native._claim("read")["reason"], "active_work_present")
        self.assertFalse((self.state / "supervisor.log").exists())

    def test_only_reviewed_inspection_reasons_reach_the_viewer(self):
        for reason in ("interrupted_work_present", "inspection_unavailable", "internal details"):
            key = native._claim("claim", "manual")["claim_id"]
            native._claim("publish", key, "blocked", reason, "0")
            expected = "recovery_blocked" if reason == "internal details" else reason
            self.assertEqual(native.health()["reason"], expected)

    def test_disabling_pending_daily_start_leaves_space_and_manual_starts_intact(self):
        self.approve_daily()
        self.cold = True
        _, key = native.reserve_daily()
        self.assertIsNotNone(key)
        native._claim("publish", key, "starting", "bootstrap_running", "0")
        self.assertEqual(native.health("disable")["state"], "disabled")
        self.assertEqual(native._claim("read")["state"], "idle")
        self.assertEqual(native._claim("publish", key, "ready", "started", "0")["result"], "stale_claim")
        for source in ("manual", "yt-upload", "channel-analytics"):
            key = native._claim("claim", source)["claim_id"]
            native.health("disable")
            self.assertEqual(native._claim("read")["claim_id"], key)
            self.assertEqual(native._claim("publish", key, "ready", "started", "0")["result"], "published")

    def test_no_restore_after_revocation_between_checks(self):
        self.approve_daily()
        self.cold = True
        self.assertEqual(native.health("daily")["state"], "cold")
        native.health("disable")
        result, claim = native.reserve_daily()
        self.assertEqual(result["state"], "disabled")
        self.assertIsNone(claim)
        self.assertEqual(native._claim("read")["state"], "idle")


if __name__ == "__main__":
    unittest.main()
