"""Private callback handoff for a headless VM, without contacting Google."""
import importlib.util
import os
from pathlib import Path
import selectors
import subprocess
import tempfile
import time
import unittest
from types import SimpleNamespace
from unittest.mock import patch
from urllib.request import urlopen

SCRIPT = Path(__file__).resolve().parents[1] / 'skills/ytfusion-operations/scripts/muse_channel.py'
spec = importlib.util.spec_from_file_location('muse_channel', SCRIPT)
helper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helper)


class PrivateHandoffTests(unittest.TestCase):
    def test_manager_requires_explicit_brand_choice_and_updated_vm(self):
        args = SimpleNamespace(save_brand_manager=False, allow_brand_alias=True, email='preview@gmail.com')
        native = SimpleNamespace(login_access=SimpleNamespace(CORRECT_USERNAME='vm', ACCESS_ENABLED=True),
                                 commit_channel=lambda: None)
        self.assertEqual(helper.manager_assignment(args, native), {})
        args.save_brand_manager = True
        with self.assertRaises(helper.ConnectionCheckError):
            helper.manager_assignment(args, native)
        native.commit_channel = lambda *, brand_manager=None: None
        with patch.dict('sys.modules', channel_managers=SimpleNamespace(
                gmail=lambda value: value if value.endswith('@gmail.com') else '')):
            self.assertEqual(helper.manager_assignment(args, native), {'brand_manager': ('vm', args.email)})
            args.allow_brand_alias = False
            with self.assertRaises(helper.ConnectionCheckError):
                helper.manager_assignment(args, native)
            args.allow_brand_alias = True
            args.email = 'brand@pages.plusgoogle.com'
            with self.assertRaises(helper.ConnectionCheckError):
                helper.manager_assignment(args, native)

    def test_standalone_command_runs_without_a_local_checkout(self):
        with tempfile.TemporaryDirectory() as folder:
            env = dict(os.environ, TMPDIR=folder)
            with subprocess.Popen(['/bin/sh', '-c', helper.receiver_command()], cwd=folder,
                                  env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                  text=True, bufsize=1) as process:
                lines = []
                selector = selectors.DefaultSelector()
                selector.register(process.stdout, selectors.EVENT_READ)
                deadline = time.monotonic() + 8
                redirect = None
                try:
                    while time.monotonic() < deadline and redirect is None:
                        if not selector.select(timeout=.5):
                            continue
                        chunk = os.read(process.stdout.fileno(), 4096).decode()
                        lines.append(chunk)
                        redirect = next((line for line in ''.join(lines).splitlines()
                                         if line.startswith('http://127.0.0.1:') and line.endswith('/callback')), None)
                    self.assertIsNotNone(redirect, ''.join(lines))
                    with urlopen(redirect + '?code=fixture&state=assigned', timeout=3) as response:
                        self.assertEqual(response.status, 200)
                    output, errors = process.communicate(timeout=5)
                    output = ''.join(lines) + output
                    self.assertEqual(process.returncode, 0, errors)
                    self.assertNotIn('code=fixture', output + errors)
                    callback = Path(next(line.removeprefix('Callback file: ') for line in output.splitlines()
                                         if line.startswith('Callback file: ')))
                    self.assertTrue(callback.resolve().is_relative_to(Path(folder).resolve()))
                    self.assertEqual(callback.stat().st_mode & 0o777, 0o600)
                    self.assertEqual(callback.parent.stat().st_mode & 0o777, 0o700)
                    self.assertEqual(helper.callback_code(callback.read_text(), redirect, 'assigned'), 'fixture')
                finally:
                    selector.close()
                    if process.poll() is None:
                        process.terminate()
                        process.communicate(timeout=5)

    def test_command_generation_has_no_receiver_side_effects(self):
        with tempfile.TemporaryDirectory() as folder:
            result = subprocess.run(['python3', str(SCRIPT), 'receiver-command'], cwd=folder,
                                    env=dict(os.environ, TMPDIR=folder), capture_output=True,
                                    text=True, timeout=5, check=True)
            self.assertTrue(result.stdout.startswith("python3 - <<'YTFUSION_RECEIVER'\n"))
            self.assertEqual(list(Path(folder).iterdir()), [])

    def test_private_file_is_consumed_and_deleted(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'callback'
            helper.private_inbox(path)
            path.touch(mode=0o600)
            path.write_text('http://127.0.0.1:15000/callback?code=example&state=assigned')
            received = helper.read_handoff(path)
            self.assertFalse(path.exists())
            self.assertEqual(helper.callback_code(received, 'http://127.0.0.1:15000/callback', 'assigned'), 'example')
            with self.assertRaises(helper.ConnectionCheckError):
                helper.callback_code(received, 'http://127.0.0.1:15000/callback', 'other-attempt')

    def test_existing_file_is_preserved_before_start(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'callback'
            path.touch(mode=0o600)
            with self.assertRaises(helper.ConnectionCheckError):
                helper.private_inbox(path)
            self.assertTrue(path.exists())

    def test_public_callback_file_is_rejected(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'callback'
            path.touch(mode=0o600)
            path.chmod(0o644)
            with self.assertRaises(helper.ConnectionCheckError):
                helper.read_handoff(path)
            self.assertTrue(path.exists())

    def test_symlink_is_not_consumed(self):
        with tempfile.TemporaryDirectory() as folder:
            target = Path(folder) / 'original'
            target.touch(mode=0o600)
            path = Path(folder) / 'callback'
            path.symlink_to(target)
            with self.assertRaises(OSError):
                helper.read_handoff(path)
            self.assertTrue(target.exists())


if __name__ == '__main__':
    unittest.main()
