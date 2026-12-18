"""Desktop OAuth on the assigned VM with a loopback receiver on the browser device."""
import argparse
import asyncio
import getpass
import hmac
import inspect
import os
from pathlib import Path
import stat
import sys
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import parse_qs, urlsplit


class ConnectionCheckError(ValueError):
    """Contains only safe, locally defined diagnostic messages."""


def callback_code(url, redirect, state):
    received = urlsplit(url)
    expected = urlsplit(redirect)
    if (received.scheme, received.netloc, received.path) != (expected.scheme, expected.netloc, expected.path):
        raise ConnectionCheckError("Callback address mismatch")
    params = parse_qs(received.query)
    if ('error' in params or len(params.get('state', [])) != 1
            or not hmac.compare_digest(params['state'][0], state)
            or len(params.get('code', [])) != 1):
        raise ConnectionCheckError("Consent declined or callback mismatch")
    return params['code'][0]


def receive(path):
    # Exclusive creation protects an earlier handoff. No HTTP request logging.
    with path.open('x') as output:
        class Receiver(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_GET(self):
                parts = urlsplit(self.path)
                if (parts.path != '/callback' or parts.netloc or parts.scheme
                        or not {'code', 'state'} <= parse_qs(parts.query).keys()):
                    self.send_error(400)
                    return
                output.write(redirect + '?' + parts.query)
                output.flush()
                self.send_response(200)
                self.end_headers()
                self.wfile.write(b'Callback received. You may close this tab.')
                self.server.done = True

        with HTTPServer(('127.0.0.1', 0), Receiver) as server:
            redirect = f'http://127.0.0.1:{server.server_port}/callback'
            print(redirect, flush=True)
            server.done = False
            server.timeout = 1
            deadline = time.monotonic() + 600
            while not server.done and time.monotonic() < deadline:
                server.handle_request()
            if not server.done:
                raise TimeoutError("Consent session expired")


def receiver_command():
    """Build a standalone Mac command from the maintained receiver, without starting it."""
    source = '''from pathlib import Path
import os, tempfile, time
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import parse_qs, urlsplit

'''+ inspect.getsource(receive) + '''
os.umask(0o077)
folder = Path(tempfile.mkdtemp(prefix="ytfusion-oauth-"))
callback = folder / "callback.txt"
print("Receiver di Mac. Biarkan Terminal ini terbuka; Ctrl+C untuk membatalkan.", flush=True)
print("Salin alamat http://127.0.0.1 di bawah ke kolom Receiver address di Muse.", flush=True)
try:
    receive(callback)
    print("Callback diterima. Ikuti instruksi transfer file privat di Muse.", flush=True)
    print("Callback file: " + str(callback), flush=True)
except KeyboardInterrupt:
    print("Receiver dihentikan.", flush=True)
except TimeoutError:
    print("Receiver kedaluwarsa. Jalankan lagi untuk alamat baru.", flush=True)
finally:
    if callback.exists() and callback.stat().st_size == 0:
        callback.unlink()
    if not callback.exists():
        folder.rmdir()
'''
    return "python3 - <<'YTFUSION_RECEIVER'\n" + source + "YTFUSION_RECEIVER"


def private_inbox(path):
    parent = path.parent.stat()
    if (not path.is_absolute() or parent.st_uid != os.getuid()
            or parent.st_mode & 0o077 or os.path.lexists(path)):
        raise ConnectionCheckError("Use a new filename inside your own private directory")


def read_handoff(path):
    deadline = time.monotonic() + 600
    while time.monotonic() < deadline:
        try:
            fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
        except FileNotFoundError:
            time.sleep(0.25)
            continue
        with os.fdopen(fd, 'rb') as stream:
            info = os.fstat(fd)
            if (not stat.S_ISREG(info.st_mode) or info.st_uid != os.getuid()
                    or info.st_mode & 0o077 or info.st_nlink != 1):
                raise ConnectionCheckError("Expected a private callback file")
            path.unlink()
            data = stream.read(16385)
            if len(data) > 16384:
                raise ConnectionCheckError("Callback file too large")
            return data.decode().strip()
    raise ConnectionCheckError("Private handoff expired; check native registry")


def manager_assignment(args, native):
    """Use the verified VM login's scope, never infer a manager from an alias."""
    if not args.save_brand_manager:
        return {}
    if ('brand_manager' not in inspect.signature(native.commit_channel).parameters
            or not args.allow_brand_alias or not native.login_access.ACCESS_ENABLED):
        raise ConnectionCheckError("Check native Account support and Brand selection")
    from channel_managers import gmail
    address = gmail(args.email)
    if not address:
        raise ConnectionCheckError("Use an explicitly assigned manager Gmail")
    return {'brand_manager': (native.login_access.CORRECT_USERNAME, address)}


def connect(args):
    from google_auth_oauthlib.flow import Flow
    from google.auth.transport.requests import AuthorizedSession
    import app as native

    parts = urlsplit(args.redirect)
    if (parts.scheme != 'http' or parts.hostname != '127.0.0.1' or not parts.port
            or args.redirect != f'http://127.0.0.1:{parts.port}/callback'):
        raise ConnectionCheckError("Use the receiver's loopback address")
    if (native.sanitize_channel_name(args.channel) != args.channel
            or (Path(native.CHANNELS_DIR) / args.channel).exists()):
        raise ConnectionCheckError("Use a new valid channel key")
    manager = manager_assignment(args, native)
    config = native.GoogleClientStore(native.PROJECT_ROOT).resolve('localhost', args.project_key)
    if config.get('installed', {}).get('project_id') != args.project:
        raise ConnectionCheckError("Desktop client project mismatch")
    scopes = native.channel_auth_scopes(native.SCOPES, None, args.earnings)
    flow = Flow.from_client_config(config, scopes=scopes, redirect_uri=args.redirect,
                                   autogenerate_code_verifier=True)
    if args.callback_file:
        private_inbox(args.callback_file)
    elif not sys.stdin.isatty():
        raise ConnectionCheckError("Provide --callback-file for a headless VM")
    url, state = flow.authorization_url(access_type='offline', prompt='consent')
    print(url, flush=True)
    response = (read_handoff(args.callback_file) if args.callback_file else
                getpass.getpass('Callback URL from private receiver file: '))
    flow.fetch_token(code=callback_code(response, args.redirect, state), timeout=45)
    creds = flow.credentials
    if not creds.refresh_token or not set(scopes) <= set(native.granted_scopes(creds) or ()):
        raise ConnectionCheckError("Incomplete grant")
    with AuthorizedSession(creds) as session:
        def get(url, params=None):
            result = session.get(url, params=params, timeout=30)
            result.raise_for_status()
            return result.json()
        email = get('https://www.googleapis.com/oauth2/v2/userinfo')['email']
        channels = get('https://www.googleapis.com/youtube/v3/channels',
                       {'part': 'snippet', 'mine': 'true'})['items']
    if len(channels) != 1:
        raise ConnectionCheckError("Expected exactly one authenticated channel")
    if channels[0]['id'] != args.channel_id:
        raise ConnectionCheckError("Authenticated channel ID differs from assigned channel")
    brand_alias = email.casefold().endswith('@pages.plusgoogle.com')
    if email.casefold() != args.email.casefold() and not (args.allow_brand_alias and brand_alias):
        raise ConnectionCheckError("Google email differs from assignment; verify Brand Account selection")
    if manager and not brand_alias:
        raise ConnectionCheckError("Expected the assigned Brand Account alias before saving the manager")
    native.commit_channel(native.CHANNELS_DIR, args.channel, config, creds,
                          dict(gcp_email=email, youtube_channel=channels[0]['snippet']['title'],
                               youtube_channel_id=args.channel_id, project_id=args.project),
                          native.initialize_channel_folders, Path(native.USER_DATA_DIR) / 'channel_template',
                          **manager)
    print('Connected', args.channel_id, flush=True)
    try:
        asyncio.run(native.backup_channel_auth(args.channel, trigger='add_channel'))
    except Exception:
        print('Channel saved; native backup pending', file=sys.stderr)


if __name__ == '__main__':
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='action', required=True)
    sub.add_parser('receive').add_argument('path', type=Path)
    sub.add_parser('receiver-command', help='Print the standalone Mac receiver command; does not start login')
    vm = sub.add_parser('connect')
    for name in ('project', 'channel', 'channel-id', 'email', 'redirect'):
        vm.add_argument('--' + name, required=True)
    vm.add_argument('--project-key', default='')
    vm.add_argument('--allow-brand-alias', action='store_true',
                    help='Accept a Brand Account alias after exact assigned channel ID verification')
    vm.add_argument('--save-brand-manager', action='store_true',
                    help='Save the explicitly assigned --email as Manager Gmail for this new Brand channel')
    vm.add_argument('--callback-file', type=Path, help='New VM path for atomic private handoff')
    vm.add_argument('--earnings', action='store_true')
    args = parser.parse_args()
    try:
        if args.action == 'receiver-command':
            print(receiver_command())
        elif args.action == 'receive':
            receive(args.path)
        else:
            connect(args)
    except ConnectionCheckError as exc:
        sys.exit(str(exc))
    except Exception as exc:
        sys.exit(f'Connection stopped ({type(exc).__name__}). Check registry before retry.')
