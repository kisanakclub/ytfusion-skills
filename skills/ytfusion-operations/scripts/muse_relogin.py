"""One authorized re-login for a Private Muse VM via the owner's Mac.

Install beside native_health.py on the host. The Mac needs only this reviewed
script, Python 3 and OpenSSL. There is no network client on the Mac.
"""
import argparse
import base64
import fcntl
import getpass
import hashlib
import json
import os
from pathlib import Path
import resource
import stat
import subprocess
import sys
import tempfile
import time
import warnings
from contextlib import contextmanager

TTL = 30 * 60
KEY = 'private.pem'
REQUEST = 'request.json'
PACKET = 'response.oaep'
LABEL = b'YtFusion/Muse/relogin/1\x00'
OAEP = ['-pkeyopt', 'rsa_padding_mode:oaep', '-pkeyopt', 'rsa_oaep_md:sha256',
        '-pkeyopt', 'rsa_mgf1_md:sha256']


class Blocked(Exception):
    """Only fixed reason codes may be returned to the caller."""


def digest(data):
    return hashlib.sha256(data).hexdigest()


def private_dir(folder):
    info = folder.lstat()
    if (folder.resolve() != folder or not stat.S_ISDIR(info.st_mode)
            or info.st_uid != os.getuid() or info.st_mode & 0o077):
        raise Blocked('private_directory_required')


def read(path):
    with os.fdopen(os.open(path, os.O_NOFOLLOW | os.O_NONBLOCK | os.O_RDONLY), 'rb') as f:
        info = os.fstat(f.fileno())
        if (not stat.S_ISREG(info.st_mode) or info.st_uid != os.getuid()
                or info.st_nlink != 1 or info.st_mode & 0o077 or info.st_size > 8192):
            raise Blocked('unsafe_transfer_file')
        data = f.read(8193)
        if len(data) != info.st_size:
            raise Blocked('transfer_incomplete')
        return data


def write_new(path, data):
    with os.fdopen(os.open(path, os.O_CREAT | os.O_WRONLY | os.O_EXCL, 0o600), 'wb') as f:
        f.write(data)


def openssl_binary():
    # Never search PATH or execute an arbitrary symlink target with a secret.
    paths = [Path('/usr/bin/openssl')]
    if sys.platform == 'darwin':
        # Apple's LibreSSL may not support the OAEP digest options.
        paths = [Path('/opt/homebrew/bin/openssl'), Path('/usr/local/bin/openssl'), *paths]
    for path in paths:
        try:
            binary = path.resolve(strict=True)
            if path != binary and not binary.is_relative_to(path.parent.parent / 'Cellar'):
                continue
            info = binary.stat()
            if (stat.S_ISREG(info.st_mode) and info.st_uid in {0, os.getuid()}
                    and not info.st_mode & 0o022 and os.access(binary, os.X_OK)):
                return binary
        except OSError:
            continue
    raise Blocked('check_openssl_installation')


def openssl(args, data=b''):
    # Never use a shell, arguments, logs or an environment variable for the input.
    return subprocess.run([openssl_binary(), *args], input=data, stdout=subprocess.PIPE,
                          stderr=subprocess.DEVNULL, check=True, timeout=30,
                          env={'PATH': '/usr/bin:/bin'}).stdout


def check_expiry(expires):
    now = time.time()
    if type(expires) is not int or not now < expires <= now + TTL + 30:
        raise Blocked('request_expired_or_clock_mismatch')


def read_request(path, expected):
    data = read(path)
    if digest(data) != expected:
        raise Blocked('request_mismatch')
    return json.loads(data)


def prompt():
    if not all(stream.isatty() for stream in (sys.stdin, sys.stdout, sys.stderr)):
        raise Blocked('local_terminal_required')
    with warnings.catch_warnings():
        warnings.simplefilter('error', getpass.GetPassWarning)
        password = getpass.getpass('Password YtFusion > ').encode('utf-8')
    if not 1 <= len(password) <= 72:
        raise Blocked('check_password_length')
    return password


def seal(path, expected, device):
    """Mac only. Pin the request from a separately verified owner channel."""
    private_dir(path.parent)
    req = read_request(path, expected)
    check_expiry(req['expires'])
    if (req['device'] != device or not device.startswith('Muse · ') or not device.isprintable()
            or not device.removeprefix('Muse · ').strip()
            or req['v'] != 1):
        raise Blocked('wrong_recipient')
    response = path.parent / PACKET
    if os.path.lexists(response):
        raise Blocked('response_exists')
    with tempfile.TemporaryDirectory() as temp:
        public = Path(temp) / 'public.der'
        write_new(public, base64.b64decode(req['public'], validate=True))
        args = ['pkeyutl', '-encrypt', '-pubin', '-keyform', 'DER', '-inkey', str(public), *OAEP]
        # Ensure the public key and local OpenSSL support the expected operation before input.
        try:
            check = openssl(args, LABEL)
        except subprocess.CalledProcessError:
            raise Blocked('check_openssl_and_request') from None
        if len(check) != 384:
            raise Blocked('invalid_public_key')
        print(f'Login sekali pakai untuk {device}. Karakter password tidak akan tampil.', flush=True)
        payload = LABEL + bytes.fromhex(expected) + prompt()
        check_expiry(req['expires'])
        encrypted = openssl(args, payload)
        if len(encrypted) != 384:
            raise Blocked('check_openssl_and_request')
    write_new(response, encrypted)
    return {'state': 'sealed', 'packetSha256': digest(encrypted)}


def native_target(native):
    root = native.APP.resolve()
    if (not native.APP.is_absolute() or sys.prefix == sys.base_prefix
            or Path(sys.prefix).resolve() != (root / 'venv').resolve()
            or os.environ.get('YTFUSION_HOST_IDENTITY') != 'managed-vm'
            or os.path.lexists(root / 'release-channel.json')):
        raise Blocked('private_managed_runtime_required')
    for folder in (root, root / 'secrets'):
        info = folder.lstat()
        if (not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid() or info.st_mode & 0o022):
            raise Blocked('check_installation')
    sys.path[:0] = [str(root / 'src'), str(root)]
    import distribution
    import hds_host_identity
    import login_access
    from channel_statistics_cache import read_snapshot
    from hds_upload_paths import device_root
    identity = hds_host_identity.managed_vm_signature()
    if (not identity or identity != native.installation() or distribution.EDITION != 'private'
            or root != hds_host_identity.INSTALLATION_ROOT.resolve()
            or not login_access.ACCESS_ENABLED):
        raise Blocked('check_installation')
    # Use the saved profile. Startup notifications can mask a valid alias
    # containing the hostname, and device_id() can change the registration.
    runtime = device_root(root) / 'runtime'
    registration = read_snapshot(runtime / 'drive_device.json')
    profile = read_snapshot(runtime / 'device_profile.json')
    registered_id = registration.get('id')
    device = profile.get('name')
    if (not isinstance(registered_id, str) or not registered_id.strip()
            or registration.get('machine') != identity or profile.get('device') != registered_id
            or not isinstance(device, str) or not device.startswith('Muse · ')
            or not device.removeprefix('Muse · ').strip() or not device.isprintable()):
        raise Blocked('check_muse_device')
    binding = digest(LABEL + identity.encode() + login_access.access_version().encode())
    return device, binding, login_access.CORRECT_USERNAME


@contextmanager
def transfer_dir(state):
    private_dir(state)
    folder = state / 'relogin'
    folder.mkdir(mode=0o700, exist_ok=True)
    private_dir(folder)
    # The directory lock serializes request/consume/cancel on the VM.
    # Session checks and replacement have a separate shared native lock.
    fd = os.open(folder, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX)
        yield folder
    finally:
        os.close(fd)


def discard(folder):
    for name in (KEY, PACKET, REQUEST):
        (folder / name).unlink(missing_ok=True)


def request(folder, device, binding):
    if os.path.lexists(folder / REQUEST):
        data = read(folder / REQUEST)
        old = json.loads(data)
        if old['expires'] > time.time():
            check_expiry(old['expires'])
            if old['device'] != device or old['binding'] != binding:
                raise Blocked('pending_for_other_target')
            read(folder / KEY)
            return {'state': 'sign_in', 'requestId': digest(data), 'expires': old['expires']}
        discard(folder)
    if os.path.lexists(folder / KEY) or os.path.lexists(folder / PACKET):
        raise Blocked('review_incomplete_handoff')
    private = openssl(['genpkey', '-algorithm', 'RSA', '-pkeyopt', 'rsa_keygen_bits:3072'])
    public = openssl(['pkey', '-pubout', '-outform', 'DER'], private)
    expires = int(time.time()) + TTL
    doc = dict(v=1, device=device, binding=binding, expires=expires,
               public=base64.b64encode(public).decode('ascii'))
    data = json.dumps(doc, sort_keys=True, separators=(',', ':')).encode()
    try:
        write_new(folder / KEY, private)
        write_new(folder / REQUEST, data)
    except BaseException:
        discard(folder)
        raise
    return {'state': 'sign_in', 'requestId': digest(data), 'expires': expires}


def host(native, action, expected=None, packet_sha256=None):
    with transfer_dir(native.STATE) as folder:
        if action == 'request':
            status = native.health('check')
            if status['state'] != 'sign_in':
                return status
            device, binding, _ = native_target(native)
            return request(folder, device, binding)
        if not os.path.lexists(folder / REQUEST):
            return {'state': 'closed', 'reason': 'no_pending_request'}
        req = read_request(folder / REQUEST, expected)
        if action == 'cancel' or req['expires'] <= time.time():
            discard(folder)
            return {'state': 'closed', 'reason': 'cancelled' if action == 'cancel' else 'expired'}
        if action != 'consume':
            raise Blocked('not_expired')
        check_expiry(req['expires'])
        device, binding, username = native_target(native)
        if req['device'] != device or req['binding'] != binding:
            raise Blocked('wrong_recipient')
        packet = read(folder / PACKET)
        if len(packet) != 384 or digest(packet) != packet_sha256:
            raise Blocked('packet_mismatch')
        try:
            status = native.health('check')
            if status['state'] != 'sign_in':
                return status
            read(folder / KEY)  # Refuse unsafe permissions/links before OpenSSL opens the key.
            check_expiry(req['expires'])
            payload = openssl(['pkeyutl', '-decrypt', '-inkey', str(folder / KEY), *OAEP], packet)
            prefix = LABEL + bytes.fromhex(expected)
            if not payload.startswith(prefix) or not 1 <= len(payload) - len(prefix) <= 72:
                raise Blocked('invalid_response')
        finally:
            # Never leave a retryable packet after decryption, even if login fails.
            discard(folder)
        check_expiry(req['expires'])
        return native.login(username, payload[len(prefix):].decode('utf-8'))


def main():
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    sub = parser.add_subparsers(dest='action', required=True)
    sub.add_parser('request')
    for name in ('seal', 'consume', 'cancel', 'expire'):
        command = sub.add_parser(name, allow_abbrev=False)
        command.add_argument('--request-id', required=True)
        if name == 'seal':
            command.add_argument('source', type=Path)
            command.add_argument('--device', required=True)
        if name == 'consume':
            command.add_argument('--packet-sha256', required=True)
    args = parser.parse_args()
    try:
        if args.action == 'seal':
            result = seal(args.source, args.request_id, args.device)
        else:
            state = Path(__file__).resolve().parent
            private_dir(state)
            sys.path.insert(0, str(state))
            import native_health
            if native_health.STATE != state:
                raise Blocked('install_in_private_host_state')
            result = host(native_health, args.action, getattr(args, 'request_id', None),
                          getattr(args, 'packet_sha256', None))
    except Blocked as exc:
        result = {'state': 'blocked', 'reason': str(exc)}
    except (Exception, KeyboardInterrupt):
        # Never emit raw exceptions, HTTP details, passwords, paths or key material.
        result = {'state': 'blocked', 'reason': 'check_private_transfer_and_runtime'}
    print(json.dumps(result, sort_keys=True))
    return 2 if result['state'] == 'blocked' else 0


if __name__ == '__main__':
    sys.exit(main())
