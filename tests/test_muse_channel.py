"""Private callback handoff for a headless VM, without contacting Google."""
import importlib.util
import os
from pathlib import Path
import tempfile
import unittest

SCRIPT = Path(__file__).resolve().parents[1] / 'skills/ytfusion-operations/scripts/muse_channel.py'
spec = importlib.util.spec_from_file_location('muse_channel', SCRIPT)
helper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helper)


class PrivateHandoffTests(unittest.TestCase):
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
