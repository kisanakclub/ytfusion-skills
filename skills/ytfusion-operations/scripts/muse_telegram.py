"""Enable assigned alerts on an already paired Private Muse. Read-only unless --apply."""
import argparse
import json
import os
from pathlib import Path
import stat
import sys


class Blocked(Exception):
    """Only fixed reason codes are safe for operator output."""


def native(root):
    if os.environ.get('YTFUSION_HOST_IDENTITY', '').strip() != 'managed-vm':
        raise Blocked('managed_vm_required')
    if sys.prefix == sys.base_prefix or Path(sys.prefix).resolve() != (root / 'venv').resolve():
        raise Blocked('use_native_venv')
    sys.path[:0] = [str(root / 'src'), str(root)]
    import login_access
    from hds_youtube_upload import list_upload_channels
    from private_features import yt_muse, yt_telegram
    service = yt_telegram.Service(root, login_access, list_upload_channels, 'vps')
    return service, yt_muse


def inspect_connection(service, muse):
    muse._target(service)  # Native edition, owner, persistent VM identity and saved name.
    path = muse.yt_config._path(service.root)
    if not path.exists():
        raise Blocked('no_saved_connection')
    info = path.lstat()
    if (not stat.S_ISREG(info.st_mode) or info.st_uid != os.getuid()
            or info.st_nlink != 1 or info.st_mode & 0o077):
        raise Blocked('unsafe_saved_connection')
    cfg = service._active(test=True)
    if not cfg:
        raise Blocked('no_active_owner_connection')
    routes = muse._routes(service.root, cfg)  # Complete Private recipient map.
    if len(set(routes.values())) != 6:
        raise Blocked('incomplete_routes')
    return cfg


def run(service, muse, *, upload=False, startup=False, apply=False,
        approve_upload_ip=False, approve_startup_details=False):
    previous = inspect_connection(service, muse)
    current = previous['settings']
    requested = {}
    if upload:
        requested.update(enabled=True, success=True)
    if startup:
        requested.update(startup=True)
    if apply and not requested:
        raise Blocked('select_alerts_first')
    changes = [key for key in requested if not current[key]]
    activating_upload = 'enabled' in changes or 'success' in changes
    if activating_upload and current.get('show_ip') and not approve_upload_ip:
        raise Blocked('review_upload_public_ip')
    if 'enabled' in changes and current['confirm_ads']:
        raise Blocked('review_callback_receiver')
    if 'startup' in changes and current['startup_details'] and not approve_startup_details:
        raise Blocked('review_device_details')
    if changes:
        wanted = {**current, **requested}
        channels = {c['id'] for c in service.channels()} if wanted['scope'] == 'selected' else None
        try:
            validated = muse.yt_config.preferences(wanted, channels)
        except ValueError:
            raise Blocked('review_preferences_or_channels') from None
        if validated != wanted:
            raise Blocked('unexpected_preference_change')
        if apply:
            if inspect_connection(service, muse) != previous:
                raise Blocked('connection_changed')
            updated = {**previous, 'settings': validated}
            # Native configure checks for stale settings and preserves the same target.
            service.configure(updated, previous)
            if inspect_connection(service, muse) != updated:
                raise Blocked('verify_saved_settings')
            current = updated['settings']
    # Older engines share the two acceptance switches and reminder intervals.
    # Only report settings present on the assigned runtime. Never return the
    # saved device alias, selected channels, addresses or other free text.
    events = ('scheduled', 'failure', 'system', 'monetization', 'upload_reminder',
              'reminder', 'reminder_monetized')
    return dict(configured=True, routes=6, upload=current['enabled'], success=current['success'],
                startup=current['startup'], scope=current['scope'], confirm_ads=current['confirm_ads'],
                details=current['startup_details'], changes=changes, applied=bool(apply and changes),
                events={k: current[k] for k in events if type(current.get(k)) is bool},
                lead_minutes={k: current[k] for k in ('upload_minutes', 'minutes') if type(current.get(k)) is int},
                fields={k: v for k, v in current.items()
                        if (k.startswith('show_') or k in ('thumbnail', 'hashtags')) and type(v) is bool})


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument('--enable-upload', action='store_true',
                        help='Enable Upload notifications and Uploaded for the saved scope. Preserve Scheduled.')
    parser.add_argument('--enable-startup', action='store_true', help='Enable Startup with its saved format')
    parser.add_argument('--approve-upload-ip', action='store_true',
                        help='Confirm owner approval for the saved public IP option on upload alerts')
    parser.add_argument('--approve-startup-details', action='store_true',
                        help='Confirm owner approval for the saved OS and public IP option on Startup')
    parser.add_argument('--apply', action='store_true', help='Save the explicitly assigned switches')
    args = parser.parse_args()
    try:
        result = run(*native(Path.cwd().resolve()), upload=args.enable_upload,
                     startup=args.enable_startup, apply=args.apply,
                     approve_upload_ip=args.approve_upload_ip, approve_startup_details=args.approve_startup_details)
    except Blocked as exc:
        result = dict(blocked=str(exc))
    except Exception:
        # Native errors may include credentials, local paths or account identifiers.
        result = dict(blocked='check_private_runtime_identity_routes_and_settings')
    print(json.dumps(result, sort_keys=True))
    return 2 if 'blocked' in result else 0


if __name__ == '__main__':
    sys.exit(main())
