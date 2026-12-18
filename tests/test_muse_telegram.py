"""Offline policy and privacy checks for the Muse operator helper."""
import importlib.util
import json
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import Mock

SCRIPT = Path(__file__).resolve().parents[1] / 'skills/ytfusion-operations/scripts/muse_telegram.py'
spec = importlib.util.spec_from_file_location('muse_telegram', SCRIPT)
helper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helper)


class TelegramSwitchTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name)
        self.path = root / 'saved'
        self.path.touch(mode=0o600)
        self.settings = dict(enabled=False, success=False, startup=False, confirm_ads=False,
                             startup_details=False, monetization=True, reminder=False, system=True,
                             failure=True, scope='selected', selected=['private-channel'], show_email=False)
        self.cfg = dict(token='private-value', settings=self.settings)
        self.service = Mock(root=root)
        self.service._active.side_effect = lambda **kw: self.cfg
        self.service.channels.return_value = [dict(id='private-channel')]
        self.service.configure.side_effect = self.save
        self.native = Mock()
        self.native._routes.return_value = {i: i for i in range(6)}
        self.native.yt_config._path.return_value = self.path
        self.native.yt_config.preferences.side_effect = self.validate

    def validate(self, settings, channels):
        if set(settings['selected']) - channels:
            raise ValueError()
        return settings

    def save(self, updated, previous):
        self.assertEqual(previous, self.cfg)
        self.cfg = updated

    def run_helper(self, **args):
        return helper.run(self.service, self.native, **args)

    def test_preview_then_enable_upload_preserves_startup_scope_and_event_choices(self):
        result = self.run_helper(upload=True)
        self.assertFalse(result['upload'] or result['applied'])
        self.assertEqual(result['changes'], ['enabled', 'success'])
        self.assertNotIn('private-', json.dumps(result))
        self.service.configure.assert_not_called()
        result = self.run_helper(upload=True, apply=True)
        self.assertTrue(result['applied'] and result['upload'] and result['success'])
        self.assertEqual(self.cfg['settings'], dict(self.settings, enabled=True, success=True))
        self.assertFalse(self.run_helper(upload=True, apply=True)['applied'])
        self.service.configure.assert_called_once()

    def test_startup_never_implies_upload(self):
        result = self.run_helper(startup=True, apply=True)
        self.assertTrue(result['startup'])
        self.assertEqual(self.cfg['settings'], dict(self.settings, startup=True))

    def test_split_event_choices_remain_private_and_unchanged(self):
        self.settings.update(scheduled=False, upload_reminder=True, reminder_monetized=True,
                             upload_minutes=15, minutes=45, show_ip=False, show_duration=True,
                             thumbnail=True, hashtags=False, device_name='private-device')
        result = self.run_helper(upload=True, apply=True)
        self.assertEqual(self.cfg['settings'], dict(self.settings, enabled=True, success=True))
        self.assertFalse(result['events']['scheduled'] or result['events']['reminder'])
        self.assertTrue(result['events']['upload_reminder'] and result['events']['reminder_monetized'])
        self.assertEqual(result['lead_minutes'], dict(upload_minutes=15, minutes=45))
        self.assertTrue(result['fields']['thumbnail'] and result['fields']['show_duration'])
        self.assertFalse(result['fields']['show_ip'] or result['fields']['hashtags'])
        self.assertNotIn('private-', json.dumps(result))

    def test_upload_ip_requires_review_but_does_not_change_compact_startup(self):
        self.settings.update(show_ip=True, device_name='private-device')
        self.assertTrue(self.run_helper()['fields']['show_ip'])
        for enabled, success in ((False, False), (False, True), (True, False)):
            self.settings.update(enabled=enabled, success=success)
            for apply in (False, True):
                with self.subTest(enabled=enabled, success=success, apply=apply):
                    with self.assertRaisesRegex(helper.Blocked, 'review_upload_public_ip'):
                        self.run_helper(upload=True, startup=True, apply=apply)
        self.service.configure.assert_not_called()
        self.settings.update(enabled=True, success=True)
        self.assertFalse(self.run_helper(upload=True, apply=True)['applied'])
        self.assertTrue(self.run_helper(startup=True, apply=True)['startup'])
        self.assertEqual(self.cfg['settings'], dict(self.settings, startup=True))

    def test_no_partial_write_on_invalid_selection_callback_or_details(self):
        for key in ('confirm_ads', 'startup_details', 'selected'):
            with self.subTest(key=key):
                old = self.settings[key]
                self.settings[key] = ['missing'] if key == 'selected' else True
                with self.assertRaises(helper.Blocked):
                    self.run_helper(upload=True, startup=True, apply=True)
                self.settings[key] = old
        self.service.configure.assert_not_called()

    def test_separate_approvals_preserve_saved_formats_and_require_apply(self):
        self.settings.update(show_ip=True, startup_details=True)
        both = dict(upload=True, startup=True)
        with self.assertRaisesRegex(helper.Blocked, 'review_device_details'):
            self.run_helper(**both, approve_upload_ip=True, apply=True)
        with self.assertRaisesRegex(helper.Blocked, 'review_upload_public_ip'):
            self.run_helper(**both, approve_startup_details=True, apply=True)
        approved = dict(both, approve_upload_ip=True, approve_startup_details=True)
        self.assertEqual(self.run_helper(**approved)['changes'], ['enabled', 'success', 'startup'])
        self.service.configure.assert_not_called()
        self.assertTrue(self.run_helper(**approved, apply=True)['applied'])
        self.assertEqual(self.cfg['settings'], dict(self.settings, enabled=True, success=True, startup=True))

    def test_approval_never_turns_on_sharing_or_bypasses_callback_review(self):
        self.settings.update(show_ip=False, startup_details=False, confirm_ads=True)
        approved = dict(upload=True, startup=True, approve_upload_ip=True, approve_startup_details=True, apply=True)
        with self.assertRaisesRegex(helper.Blocked, 'review_callback_receiver'):
            self.run_helper(**approved)
        self.service.configure.assert_not_called()
        self.settings['confirm_ads'] = False
        self.run_helper(**approved)
        self.assertEqual(self.cfg['settings'], dict(self.settings, enabled=True, success=True, startup=True))

    def test_refuses_missing_owner_wrong_routes_changed_config_and_readable_secret(self):
        with self.assertRaises(helper.Blocked):
            self.run_helper(apply=True)
        self.service._active.side_effect = [None, self.cfg, self.cfg, dict(self.cfg, token='changed')]
        with self.assertRaises(helper.Blocked):
            self.run_helper(upload=True, apply=True)
        self.native._routes.return_value = {}
        with self.assertRaises(helper.Blocked):
            self.run_helper(upload=True, apply=True)
        self.native._routes.return_value = {i: i for i in range(6)}
        with self.assertRaises(helper.Blocked):
            self.run_helper(upload=True, apply=True)
        self.path.chmod(0o644)
        with self.assertRaises(helper.Blocked):
            self.run_helper(upload=True, apply=True)
        self.service.configure.assert_not_called()
