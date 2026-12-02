"""Real native uploader + Google SDK, with only the wire replaced.

Run with the assigned YtFusion venv and PYTHONPATH=<app>:<app>/src.
No account, network connection, upload session or media outside tmp_path is used.
"""
import http.client
import importlib.util
import json
from pathlib import Path
import socket
from types import SimpleNamespace

import httplib2
import pytest
from google.auth.credentials import AnonymousCredentials
from src import hds_youtube_upload as upload

spec = importlib.util.spec_from_file_location('muse_http', Path(__file__).parents[1] / 'pyhooks/muse_http.py')
hook = importlib.util.module_from_spec(spec)
spec.loader.exec_module(hook)
SESSION = 'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&upload_id=fixture-session'
CHUNK = 256 * 1024


@pytest.mark.parametrize('lost_final', [False, True])
def test_real_native_sdk_recovers_same_session_through_muse_framing(monkeypatch, tmp_path, lost_final):
    video = tmp_path / 'fixture.mp4'
    video.write_bytes(b'a' * CHUNK + b'b' * 100)
    size, committed = video.stat().st_size, CHUNK // 2
    replies = [(200, {'location': SESSION}, b''), socket.timeout('lost response')]
    if lost_final:
        replies = [(200, {'location': SESSION}, b''),
                   (308, {'range': f'bytes=0-{CHUNK-1}'}, b''), socket.timeout('lost final')]
        replies.append((200, {}, b'{"id":"accepted-fixture"}'))
    else:
        replies.extend([(308, {'range': f'bytes=0-{committed-1}'}, b''),
                        (308, {'range': f'bytes=0-{committed+CHUNK-1}'}, b''),
                        (200, {}, b'{"id":"accepted-fixture"}')])
    calls = []

    def exchange(self, conn, uri, method, body, headers):
        payload = body.read() if hasattr(body, 'read') else body
        calls.append((uri, method, dict(headers), payload))
        # Emulate the proven host behavior: status CL:0 fails, even though a
        # normal native upload would work. The adapter must preserve empty data.
        if headers.get('content-range', '').startswith('bytes */'):
            assert headers.get('transfer-encoding') == 'chunked'
            assert 'content-length' not in headers and payload == b''
        item = replies.pop(0)
        if isinstance(item, Exception):
            raise item
        code, extra, content = item
        return httplib2.Response({'status': str(code), **extra}), content

    monkeypatch.setattr(socket, 'getaddrinfo', lambda *a, **k: pytest.fail('unexpected network'))
    monkeypatch.setattr(httplib2.Http, '_conn_request', exchange)
    monkeypatch.setenv('YTFUSION_MUSE_EMPTY_UPLOAD_PROBE', 'chunked')
    hook.install(httplib2)
    monkeypatch.setattr(upload, '_load_creds', lambda _: AnonymousCredentials())
    monkeypatch.setattr(upload, 'UPLOAD_CHUNK_BYTES', CHUNK)
    monkeypatch.setattr(upload, '_wait_upload_retry', lambda *a: None)
    receipts = []
    result = upload.upload_video('fixture', str(video), title='Fixture', result_cb=receipts.append)
    assert result['videoId'] == 'accepted-fixture'
    assert len(receipts) == 1 and not replies
    assert sum(method == 'POST' for _, method, _, _ in calls) == 1
    assert all(uri.startswith('/upload/youtube/v3/videos?') for uri, method, _, _ in calls if method == 'PUT')
    probes = [i for i, (_, _, fields, _) in enumerate(calls) if fields.get('content-range') == f'bytes */{size}']
    assert len(probes) == 1
    if not lost_final:
        resumed = calls[probes[0]+1:]
        assert resumed[0][2]['content-range'].startswith(f'bytes {committed}-')
        assert b''.join(item[3] for item in resumed) == video.read_bytes()[committed:]


def test_stdlib_emits_terminated_empty_chunk_not_just_a_header(monkeypatch):
    sent = []
    conn = http.client.HTTPConnection('www.googleapis.com', 443)
    conn.send = lambda data: sent.append(bytes(data))
    def exchange(self, connection, uri, method, body, headers):
        connection.request(method, uri, body, headers)
        return httplib2.Response({'status': '308'}), b''
    monkeypatch.setattr(httplib2.Http, '_conn_request', exchange)
    monkeypatch.setenv('YTFUSION_MUSE_EMPTY_UPLOAD_PROBE', 'chunked')
    hook.install(httplib2)
    headers = {'content-length': '0', 'content-range': 'bytes */123', 'authorization': 'Bearer fixture'}
    httplib2.Http()._conn_request(conn, '/upload/youtube/v3/videos?upload_id=fixture', 'PUT', None, headers)
    wire = b''.join(sent)
    assert b'transfer-encoding: chunked\r\n' in wire.lower()
    assert b'content-length:' not in wire.lower()
    assert wire.endswith(b'\r\n\r\n0\r\n\r\n')
    assert headers['content-length'] == '0'  # caller headers are not mutated


@pytest.mark.parametrize('change', ['disabled', 'host', 'path', 'port', 'method', 'body', 'range', 'length'])
def test_other_requests_are_unchanged(monkeypatch, change):
    monkeypatch.setenv('YTFUSION_MUSE_EMPTY_UPLOAD_PROBE', 'chunked')
    conn = SimpleNamespace(host='www.googleapis.com', port=443)
    uri, method, body = '/upload/youtube/v3/videos?upload_id=fixture', 'PUT', None
    fields = {'content-length': '0', 'content-range': 'bytes */123'}
    if change == 'disabled': monkeypatch.delenv('YTFUSION_MUSE_EMPTY_UPLOAD_PROBE')
    if change == 'host': conn.host = 'www.googleapis.com.example.invalid'
    if change == 'path': uri = '/drive/v2/files/fixture/trash'
    if change == 'port': conn.port = 80
    if change == 'method': method = 'POST'
    if change == 'body': body = b'video'
    if change == 'range': fields['content-range'] = 'bytes 0-122/123'
    if change == 'length': fields['content-length'] = '123'
    assert not hook._is_status_probe(conn, uri, method, body, fields)
