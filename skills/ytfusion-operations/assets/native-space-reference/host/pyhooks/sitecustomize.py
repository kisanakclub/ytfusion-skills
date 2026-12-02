# Host I/O-boundary trust wiring (no native source change, TLS stays verified):
# httplib2 defaults CA_CERTS to certifi, which lacks the host egress CA. When
# the host provides a trust bundle (SSL_CERT_FILE), point httplib2 at it so
# native Google calls verify against the host bundle instead of failing.
import os

try:
    import httplib2

    _bundle = os.environ.get("SSL_CERT_FILE") or "/run/hatch/egress-tls/ca-bundle.pem"
    if os.path.isfile(_bundle):
        httplib2.CA_CERTS = _bundle
    if os.environ.get('YTFUSION_MUSE_EMPTY_UPLOAD_PROBE') == 'chunked':
        from muse_http import install
        install(httplib2)
except Exception:
    pass
