# Muse transport hooks

Install this directory privately beside the native supervisor and keep it on
that process's `PYTHONPATH`. `sitecustomize.py` preserves host CA verification.
It never disables TLS or changes proxy credentials/lineage.

On a host proven to reject empty `Content-Length: 0` upload-status PUTs, set
`YTFUSION_MUSE_EMPTY_UPLOAD_PROBE=chunked` in that installation's supervisor
environment before its next safe restart. Without the explicit setting, native
request behavior is unchanged. Copy `muse_http.py` with `sitecustomize.py`.

The hook affects only the Google SDK's empty YouTube resumable status query:
HTTPS port 443, known Google upload host/path, an existing `upload_id`, PUT,
`Content-Range: bytes */N`, no entity bytes and zero Content-Length. It replaces
length framing with a properly terminated empty chunked entity. It does not add
JSON/media, change the session URI or authorization, alter chunks/metadata,
retry/reinsert a video, or change Stop and uncertain-result ownership. The
native uploader and SDK still own byte offsets and completion receipts.

Test the real native uploader and SDK against disposable wire responses with
`PYTHONPATH=<app>:<app>/src <app>/venv/bin/python -m pytest -q <kit>/host/tests/test_muse_http.py`.
This includes partial/final response loss in the same session and actual stdlib
chunk terminator bytes. A credential-free probe on an invalid upload session
can establish host framing and origin response, not successful recovery of a
real Google upload. Never start a live upload just to call setup complete.
Record those evidence levels separately and preserve the native attempt journal.
