"""Connect a fresh Drive account to the native Muse runtime over its private socket."""
import argparse
from datetime import datetime, timedelta, timezone
import getpass
import json
import os
from pathlib import Path
import subprocess
import sys
from urllib.parse import urlsplit

from muse_channel import callback_code, ConnectionCheckError

REQUIRED = {'openid', 'https://www.googleapis.com/auth/userinfo.email',
            'https://www.googleapis.com/auth/drive'}


def check_grant(token):
    if not REQUIRED <= set(token.get('scope', '').split()):
        raise ConnectionCheckError('Google did not confirm every required Drive scope')
    if not token.get('refresh_token') or not token.get('access_token'):
        raise ConnectionCheckError('Incomplete offline grant')


def connect(args):
    import requests
    from google_auth_oauthlib.flow import Flow
    import app as native

    port = urlsplit(args.redirect).port
    if not port or args.redirect != f'http://127.0.0.1:{port}/callback' or not sys.stdin.isatty():
        raise ConnectionCheckError('Use a private terminal and the current receiver address')
    config = native.GoogleClientStore(native.PROJECT_ROOT).resolve('localhost', args.project_key)
    client = config.get('installed', {})
    if client.get('project_id') != args.project:
        raise ConnectionCheckError('Assigned Desktop project mismatch')
    flow = Flow.from_client_config(config, scopes=sorted(REQUIRED), redirect_uri=args.redirect,
                                   autogenerate_code_verifier=True)
    url, state = flow.authorization_url(access_type='offline', prompt='consent',
                                        include_granted_scopes='false')
    print(url, flush=True)
    code = callback_code(getpass.getpass('Private callback URL: '), args.redirect, state)
    response = requests.post('https://oauth2.googleapis.com/token', timeout=45, data={
        'grant_type': 'authorization_code', 'code': code, 'redirect_uri': args.redirect,
        'client_id': client['client_id'], 'client_secret': client['client_secret'],
        'code_verifier': flow.code_verifier})
    response.raise_for_status()
    token = response.json()
    check_grant(token)
    profile = requests.get('https://openidconnect.googleapis.com/v1/userinfo', timeout=30,
                           headers={'Authorization': 'Bearer ' + token['access_token']})
    profile.raise_for_status()
    identity = profile.json()
    if identity.get('email_verified') is not True or identity.get('email', '').casefold() != args.email.casefold():
        raise ConnectionCheckError('Verified Drive email differs from assignment')
    saved = {key: token[key] for key in ('access_token', 'refresh_token', 'token_type')}
    saved['expiry'] = (datetime.now(timezone.utc) + timedelta(seconds=int(token['expires_in']))).isoformat()
    payload = dict(token=json.dumps(saved), client_id=client['client_id'], client_secret=client['client_secret'])
    reply = subprocess.run(['curl', '--disable', '--fail', '--silent', '--max-time', '90',
                            '--unix-socket', str(args.state_dir / 'native.sock'),
                            '--cookie', str(args.state_dir / 'cookies.txt'), '-H', 'Content-Type: application/json',
                            '--data-binary', '@-', 'http://127.0.0.1/api/gdrive/save-token'],
                           input=json.dumps(payload), capture_output=True, text=True, check=True)
    if json.loads(reply.stdout).get('success') is not True:
        raise ConnectionCheckError('Native Drive save failed')
    print('Drive connection saved; verify native identity and workspace.')


if __name__ == '__main__':
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('project', 'email', 'redirect'):
        parser.add_argument('--' + name, required=True)
    parser.add_argument('--state-dir', type=Path, required=True)
    parser.add_argument('--project-key', default='')
    try:
        connect(parser.parse_args())
    except Exception as exc:
        sys.exit(f'Drive connection stopped ({type(exc).__name__}). Check native status before retry.')
