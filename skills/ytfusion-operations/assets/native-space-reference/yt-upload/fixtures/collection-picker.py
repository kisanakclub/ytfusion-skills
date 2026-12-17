"""Check the Space header against an extracted YT Upload bundle, offline.

Run with Python Playwright, Node 24 and the extractor's output directory.
Set CHROME_PATH to use an installed Chrome executable.
"""
import os
from pathlib import Path
import subprocess
import sys

from playwright.sync_api import sync_playwright


def smoke(bundle):
    mount = (Path(__file__).resolve().parents[1] / "mount/mount.ts").read_text()
    # Run the real adapter with only the native collection script. The other
    # scripts start data loads that have no place in a header test.
    code = subprocess.check_output([
        "node", "--input-type=module", "-e",
        "import {stripTypeScriptTypes} from 'node:module';"
        "import {readFileSync} from 'node:fs';"
        "process.stdout.write(stripTypeScriptTypes(readFileSync(0, 'utf8'), {mode:'transform'}));",
    ], input=mount, text=True)
    code = "\n".join(line for line in code.splitlines() if not line.startswith("import "))
    assets = {key: (bundle / key).read_text() for key in ("skeleton.html", "js/hds_collection_location.js")}
    assert "data-hds-location-open" in assets["skeleton.html"]
    assert 'id="hds-location-dialog"' in assets["skeleton.html"]
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("CHROME_PATH"))
        page = browser.new_page()
        page.route("**/*", lambda route: route.abort())
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.set_content('<main id="workspace"></main>')
        page.evaluate("data => window.NATIVE_ASSETS = data", assets)
        page.add_script_tag(type="module", content="""
            const api = {};
            window.requested = [];
            window.fetch = async path => {
                window.requested.push(String(path));
                throw new Error('Unexpected request');
            };
        """ + code + """
            const transport = installNativeTransport;
            installNativeTransport = () => {
                transport();
                const send = window.fetch;
                window.fetch = (...args) => {
                    window.requested.push(String(args[0]));
                    return send(...args);
                };
            };
            mountNativeWorkspace(document.getElementById('workspace'));
        """)
        assert page.locator('script[data-native-asset="js/hds_collection_location.js"]').count() == 1
        assert not page.locator('[data-hds-location-open], #hds-location-dialog').count()
        for item in ('yuDiskSpace', 'hdsUploadFreshnessSlot', 'yuInboxCollection',
                     'yuFilesCollection', 'yuHistoryCollection', 'yuQueueCollection'):
            assert page.locator('#' + item).count() == 1, item
        assert not page.evaluate('window.requested')
        assert page.evaluate("async () => (await fetch('/api/hds/collection-location')).status") == 501
        assert not errors, errors
        browser.close()


if __name__ == '__main__':
    smoke(Path(sys.argv[1]))
