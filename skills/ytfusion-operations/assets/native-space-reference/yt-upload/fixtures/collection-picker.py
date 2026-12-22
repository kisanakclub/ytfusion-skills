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
    # Use the native header modules that work offline. Leave out scripts that
    # start data loads, including the sync controller.
    code = subprocess.check_output([
        "node", "--input-type=module", "-e",
        "import {stripTypeScriptTypes} from 'node:module';"
        "import {readFileSync} from 'node:fs';"
        "process.stdout.write(stripTypeScriptTypes(readFileSync(0, 'utf8'), {mode:'transform'}));",
    ], input=mount, text=True)
    code = "\n".join(line for line in code.splitlines() if not line.startswith("import "))
    assets = {p.relative_to(bundle).as_posix(): p.read_text()
              for p in bundle.rglob("*") if p.suffix in {".html", ".css", ".js"}}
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
            const workspace = document.getElementById('workspace');
            // An incomplete bundle must fail before the adapter changes the page.
            const theme = NATIVE_ASSETS["css/upload-base.css"];
            delete NATIVE_ASSETS["css/upload-base.css"];
            try {
                mountNativeWorkspace(workspace);
                throw new Error("Accepted incomplete CSS");
            } catch (error) {
                if (!String(error).includes("css/upload-base.css") || workspace.childElementCount) throw error;
            }
            NATIVE_ASSETS["css/upload-base.css"] = theme;
            // Limit this no-request fixture to the header scripts. The visual
            // comparison covers the complete load order and simulated API reads.
            const header = ["js/hds_collection_location.js", "js/hds_project_links.js", "js/yt_flow_guide.js"];
            JS_ORDER.splice(0, JS_ORDER.length, ...JS_ORDER.filter(key => header.includes(key)));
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
        assert not page.locator('[data-hds-location-open], #hds-location-dialog, #yuTgOpen').count()
        for item in ('yuDiskSpace', 'hdsUploadFreshnessSlot', 'yuInboxCollection',
                     'yuFilesCollection', 'yuHistoryCollection', 'yuQueueCollection'):
            assert page.locator('#' + item).count() == 1, item
        for key in ("css/yt_flow_guide.css", "css/hds_upload_sync.css"):
            assert page.locator(f'style[data-native-asset="{key}"]').count() == 1
        page.locator('.yu-header-help').click(timeout=3000)
        assert page.locator('#yuFlowGuide[open]').is_visible()
        source = page.locator('#yuFlowGuide [data-place=source]')
        source.click(timeout=3000)
        assert source.get_attribute('aria-expanded') == 'true'
        page.locator('#yuFlowGuide .yuf-close').click(timeout=3000)
        # Some native dialogs are mounted directly on the document body.
        assert page.evaluate("""() => {
            const report = document.body.appendChild(document.createElement('div'));
            report.innerHTML = HdsProjectLinks.html({
                ref: {projectType:'batch', batchKey:'demo', projectKey:'example'},
                local:true, uploaded:true
            });
            return report.innerText.trim() === 'Previously uploaded' &&
                [...report.querySelectorAll('a')].every(a => !a.getClientRects().length);
        }""")
        assert not page.evaluate('window.requested')
        # These review operations support only explicitly submitted POSTs.
        for method, path in [('GET', 'collection-location'), ('GET', 'yt_upload/project_links'),
                             ('GET', 'yt_upload/cleanup/footage'), ('POST', 'yt_upload/cleanup/unknown')]:
            assert page.evaluate("""async ([method, path]) =>
                (await fetch('/api/hds/' + path, {method})).status
            """, [method, path]) == 501, path
        assert not errors, errors
        browser.close()


if __name__ == '__main__':
    smoke(Path(sys.argv[1]))
