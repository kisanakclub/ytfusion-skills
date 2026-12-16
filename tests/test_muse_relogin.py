"""Synthetic private handoff, using the real local OpenSSL but no service."""
from contextlib import redirect_stdout
import importlib.util
import io
import json
import os
from pathlib import Path
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch
from urllib.parse import parse_qs

SCRIPT = Path(__file__).resolve().parents[1] / 'skills/ytfusion-operations/scripts/muse_relogin.py'
spec = importlib.util.spec_from_file_location('muse_relogin', SCRIPT)
helper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helper)

DEVICE = 'Muse · Demo'
PASSWORD = 'Synthetic demo · X & Y !'


class ReloginTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.state = Path(tmp.name).resolve()
        self.mac = self.state / 'mac'
        self.mac.mkdir(mode=0o700)
        self.vm = self.state / 'relogin'
        self.native = SimpleNamespace(
            STATE=self.state,
            health=Mock(return_value=dict(state='sign_in')),
            login=Mock(return_value=dict(state='ready', reason='signed_in')),
        )
        target = patch.object(helper, 'native_target', return_value=(DEVICE, 'a' * 64, 'demo-owner'))
        self.target = target.start()
        self.addCleanup(target.stop)

    def request(self):
        result = helper.host(self.native, 'request')
        self.assertEqual(set(result), {'state', 'requestId', 'expires'})
        self.pending = result
        self.rid = result['requestId']
        self.req = self.mac / helper.REQUEST
        helper.write_new(self.req, helper.read(self.vm / helper.REQUEST))
        self.assertEqual(helper.digest(self.req.read_bytes()), self.rid)

    def transfer(self):
        self.request()
        capture = io.StringIO()
        with patch.object(helper, 'prompt', return_value=PASSWORD.encode()), redirect_stdout(capture):
            receipt = helper.seal(self.req, self.rid, DEVICE)
        self.assertEqual(receipt['state'], 'sealed')
        self.pin = receipt['packetSha256']
        packet = helper.read(self.mac / helper.PACKET)
        self.assertEqual(len(packet), 384)
        helper.write_new(self.vm / helper.PACKET, packet)
        self.assertNotIn(PASSWORD, capture.getvalue() + json.dumps(receipt))
        for path in [*self.vm.iterdir(), *self.mac.iterdir()]:
            self.assertEqual(path.stat().st_mode & 0o777, 0o600)
            self.assertNotIn(PASSWORD.encode(), path.read_bytes())
        self.assertFalse((self.mac / helper.KEY).exists())

    def consume(self):
        return helper.host(self.native, 'consume', self.rid, self.pin)

    def test_native_session_saved_after_verification_without_replay(self):
        source = SCRIPT.parents[1] / 'assets/native-space-reference/host/native_health.py'
        spec = importlib.util.spec_from_file_location('synthetic_native_health', source)
        native = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(native)
        self.native = native
        native.STATE = self.state
        native.APP = self.state / 'app'
        (native.APP / 'secrets').mkdir(mode=0o700, parents=True)
        helper.write_new(native.APP / 'secrets/managed_vm_identity.json', json.dumps({
            'schema': 'ytfusion-managed-vm-identity/v1', 'instanceId': 'a' * 32}).encode())
        native._claim = lambda *args: {'state': 'idle'}
        native._supervisor = lambda: 111
        posts = []

        def respond(pid, path, session=None, form=None):
            if path == '/ping':
                return 200, []
            if path == '/api/status':
                return (200 if session == 'demo-session' else 401), []
            if path == '/login':
                posts.append(parse_qs(form))
                return 303, ['session=demo-session; path=/; Max-Age=1209600; httponly; samesite=lax']
            raise ValueError()

        native._request = respond
        self.transfer()
        self.assertEqual(helper.host(self.native, 'request'), self.pending)
        result = self.consume()
        self.assertEqual((result['state'], result['reason']), ('ready', 'signed_in'))
        self.assertFalse(result['dailyAllowed'])
        self.assertEqual(native.health('check')['state'], 'ready')
        self.assertNotIn('demo-session', json.dumps(result))
        self.assertNotIn(PASSWORD.encode(), helper.read(self.state / native.JAR))
        self.assertFalse(list(self.vm.iterdir()))
        self.assertEqual(self.consume()['state'], 'closed')
        self.assertEqual(posts, [{'username': ['demo-owner'], 'password': [PASSWORD]}])

    def test_sign_in_only_and_race_with_another_login(self):
        for state in ('cold', 'ready', 'blocked', 'stopped', 'starting'):
            self.native.health.return_value = dict(state=state)
            self.assertEqual(helper.host(self.native, 'request'), dict(state=state))
        self.target.assert_not_called()
        self.assertFalse(list(self.vm.iterdir()))
        self.native.health.return_value = dict(state='sign_in')
        self.transfer()
        self.native.health.return_value = dict(state='ready')
        self.assertEqual(self.consume()['state'], 'ready')
        self.native.login.assert_not_called()
        self.assertFalse(list(self.vm.iterdir()))

    def test_rejection_does_not_keep_credentials_or_retry(self):
        self.transfer()
        self.native.login.return_value = {'state': 'sign_in', 'reason': 'login_rejected'}
        self.assertEqual(self.consume()['reason'], 'login_rejected')
        self.assertFalse(list(self.vm.iterdir()))
        self.assertEqual(self.consume()['state'], 'closed')
        self.native.login.assert_called_once()

    def test_wrong_device_or_insecure_request_fails_before_prompt(self):
        self.request()
        with patch.object(helper, 'prompt') as prompt:
            with self.assertRaisesRegex(helper.Blocked, 'wrong_recipient'):
                helper.seal(self.req, self.rid, 'Muse · Other')
            with self.assertRaisesRegex(helper.Blocked, 'request_mismatch'):
                helper.seal(self.req, '0' * 64, DEVICE)
            self.req.chmod(0o644)
            with self.assertRaisesRegex(helper.Blocked, 'unsafe_transfer_file'):
                helper.seal(self.req, self.rid, DEVICE)
            prompt.assert_not_called()
        self.assertFalse((self.mac / helper.PACKET).exists())
        self.assertEqual(helper.host(self.native, 'cancel', self.rid)['reason'], 'cancelled')
        self.assertFalse(list(self.vm.iterdir()))

    def test_expiry_requires_new_request(self):
        self.transfer()
        with self.assertRaisesRegex(helper.Blocked, 'not_expired'):
            helper.host(self.native, 'expire', self.rid)
        with patch.object(helper.time, 'time', return_value=self.pending['expires']):
            self.assertEqual(self.consume()['reason'], 'expired')
        self.native.login.assert_not_called()
        self.assertFalse(list(self.vm.iterdir()))

    def test_changed_policy_or_transfer_never_reaches_login(self):
        self.transfer()
        self.target.return_value = (DEVICE, 'b' * 64, 'demo-owner')
        with self.assertRaisesRegex(helper.Blocked, 'wrong_recipient'):
            self.consume()
        self.target.return_value = (DEVICE, 'a' * 64, 'demo-owner')
        with self.assertRaisesRegex(helper.Blocked, 'request_mismatch'):
            helper.host(self.native, 'cancel', '0' * 64)
        tampered = b'\x00' * 384
        (self.vm / helper.PACKET).write_bytes(tampered)
        with self.assertRaisesRegex(helper.Blocked, 'packet_mismatch'):
            self.consume()
        self.pin = helper.digest(tampered)
        with self.assertRaises(helper.subprocess.CalledProcessError):
            self.consume()
        self.native.login.assert_not_called()
        self.assertFalse(list(self.vm.iterdir()))

    def test_terminal_required(self):
        with patch.object(sys, 'stdin', io.StringIO('synthetic')), self.assertRaisesRegex(
                helper.Blocked, 'local_terminal_required'):
            helper.prompt()


class RuntimeTests(unittest.TestCase):
    def test_official_runtime_policy_and_alias_required(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            (root / 'secrets').mkdir(mode=0o700)
            native = SimpleNamespace(APP=root, installation=lambda: 'identity')
            access = SimpleNamespace(ACCESS_ENABLED=True, CORRECT_USERNAME='demo',
                                     access_version=lambda: 'version')
            identity = SimpleNamespace(INSTALLATION_ROOT=root, managed_vm_signature=lambda: 'identity')
            runtime = root / 'runtime'
            runtime.mkdir()
            registration = runtime / 'drive_device.json'
            profile = runtime / 'device_profile.json'
            registration.write_text(json.dumps(dict(id='vm-a', machine='identity')))
            profile.write_text(json.dumps(dict(device='vm-a', name=DEVICE)))
            modules = {'distribution': SimpleNamespace(EDITION='private'),
                       'login_access': access, 'hds_host_identity': identity,
                       'hds_upload_paths': SimpleNamespace(device_root=lambda path: path),
                       'channel_statistics_cache': SimpleNamespace(read_snapshot=lambda path: json.loads(path.read_text()))}
            with patch.object(sys, 'prefix', str(root / 'venv')), patch.object(sys, 'path', sys.path[:]), \
                    patch.dict(sys.modules, modules), patch.dict(os.environ, YTFUSION_HOST_IDENTITY='managed-vm'), \
                    patch('socket.gethostname', return_value='demo'):
                # The assigned alias is Muse · Demo, even on a machine named demo.
                device, first, username = helper.native_target(native)
                self.assertEqual((device, username), (DEVICE, 'demo'))
                access.access_version = lambda: 'new-version'
                self.assertNotEqual(helper.native_target(native)[1], first)
                access.ACCESS_ENABLED = False
                with self.assertRaisesRegex(helper.Blocked, 'check_installation'):
                    helper.native_target(native)
                access.ACCESS_ENABLED = True
                for name, device_id, machine in [('VPS', 'vm-a', 'identity'),
                                                  (DEVICE, 'vm-b', 'identity'),
                                                  (DEVICE, 'vm-a', 'foreign')]:
                    with self.subTest(name=name, device_id=device_id, machine=machine):
                        profile.write_text(json.dumps(dict(device=device_id, name=name)))
                        saved = json.dumps(dict(id='vm-a', machine=machine))
                        registration.write_text(saved)
                        with self.assertRaisesRegex(helper.Blocked, 'check_muse_device'):
                            helper.native_target(native)
                        self.assertEqual(registration.read_text(), saved)
                (root / 'release-channel.json').touch()
                with self.assertRaisesRegex(helper.Blocked, 'private_managed_runtime_required'):
                    helper.native_target(native)


if __name__ == '__main__':
    unittest.main()
