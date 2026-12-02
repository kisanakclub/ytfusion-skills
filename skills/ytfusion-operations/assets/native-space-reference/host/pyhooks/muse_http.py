"""Narrow, opt-in framing compatibility for Muse's Google upload egress.

The Google SDK's status query has an empty entity. Some Muse egress versions
reject Content-Length: 0 with 411. Chunked framing carries the same empty entity;
it never adds media/JSON, changes the upload session, or retries an operation.
"""
import os
import re
from urllib.parse import parse_qs, urlsplit


def _is_status_probe(conn, uri, method, body, headers):
    if os.environ.get('YTFUSION_MUSE_EMPTY_UPLOAD_PROBE') != 'chunked':
        return False
    if method != 'PUT' or body not in (None, b'', ''):
        return False
    if str(getattr(conn, 'host', '')).lower() not in ('www.googleapis.com', 'youtube.googleapis.com'):
        return False
    if getattr(conn, 'port', 443) != 443:
        return False
    target = urlsplit(uri)
    if (target.path != '/upload/youtube/v3/videos'
            or not parse_qs(target.query).get('upload_id')):
        return False
    fields = {key.lower(): value for key, value in headers.items()}
    return (fields.get('content-length') == '0' and 'transfer-encoding' not in fields
            and re.fullmatch(r'bytes \*/[1-9][0-9]*', fields.get('content-range', '')) is not None)


class _ChunkedProbeConnection:
    def __init__(self, connection):
        self._connection = connection

    def __getattr__(self, name):
        return getattr(self._connection, name)

    def request(self, method, uri, body, headers):
        # httplib2 normally omits encode_chunked. Setting only the TE header
        # would leave an unterminated body; stdlib must emit the final 0 chunk.
        return self._connection.request(method, uri, body, headers, encode_chunked=True)


def install(httplib2):
    original = httplib2.Http._conn_request
    if getattr(original, '_ytfusion_muse_empty_probe', False):
        return

    def exchange(self, conn, uri, method, body, headers):
        if _is_status_probe(conn, uri, method, body, headers):
            headers = {key: value for key, value in headers.items() if key.lower() != 'content-length'}
            headers['transfer-encoding'] = 'chunked'
            conn, body = _ChunkedProbeConnection(conn), b''
        return original(self, conn, uri, method, body, headers)

    exchange._ytfusion_muse_empty_probe = True
    httplib2.Http._conn_request = exchange
