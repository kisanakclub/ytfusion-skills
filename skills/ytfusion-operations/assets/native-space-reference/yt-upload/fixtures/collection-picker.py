"""Check the Space header against an extracted YT Upload bundle, offline.

Run with Python Playwright, Node 24 and the extractor's output directory.
Set CHROME_PATH to use an installed Chrome executable.
"""
import os
from pathlib import Path
import subprocess
import sys

from playwright.sync_api import sync_playwright


def check_unavailable(page):
    # Close before the first status and detail reads return. A late status
    # must resolve Checking without reopening the dialog.
    telegram = page.locator('button#yuTgOpen')
    telegram.wait_for(timeout=3000)
    page.wait_for_function("!document.querySelector('#yuTgOpen').disabled", timeout=3000)
    assert page.evaluate('window.calls') == [['telegram_status', {}]]
    telegram.click(timeout=3000)
    dialog = page.locator('#yuTgDetails[open]')
    page.keyboard.press('Escape')
    dialog.wait_for(state='hidden', timeout=3000)
    page.evaluate('window.releaseReads()')
    label = 'Telegram · Status unavailable'
    page.get_by_role('button', name=label, exact=True).wait_for(timeout=3000)
    assert telegram.get_attribute('title') == label
    # A failed read leaves the shortcut usable. No raw native error or
    # settings control may reach the dialog.
    telegram.click(timeout=3000)
    dialog.get_by_text('Notification settings unavailable.').wait_for(timeout=3000)
    dialog.get_by_text('Delivery history unavailable.').wait_for(timeout=3000)
    assert not dialog.locator('input, select, textarea, a[href]').count()
    assert 'Upload off' not in dialog.inner_text() and 'synthetic failure' not in dialog.inner_text()
    dialog.get_by_role('button', name='Close', exact=True).click(timeout=3000)
    assert telegram.get_attribute('aria-label') == label


def smoke(bundle):
    mount = (Path(__file__).resolve().parents[1] / "mount/mount.ts").read_text()
    # Use only the offline header modules. Simulate an unavailable Telegram
    # read while leaving out scripts that start other data loads.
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
    private = 'id="yuTgOpen"' in assets["skeleton.html"]
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("CHROME_PATH"))
        page = browser.new_page()
        page.route("**/*", lambda route: route.abort())
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.set_content('<main id="workspace"></main>')
        page.evaluate("data => window.NATIVE_ASSETS = data", assets)
        page.add_script_tag(type="module", content="""
            window.calls = [];
            const ready = new Promise(resolve => { window.releaseReads = resolve; });
            const api = {
                nativeYtUploadCall: async ({operation, args}) => {
                    window.calls.push([operation, args ?? {}]);
                    await ready;
                    return {status:503, body:'{"success":false,"error":"synthetic failure"}'};
                },
            };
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
            // Limit this fixture to the header scripts. The visual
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
            // Native settings normally enable the device menu after startup.
            // This header-only mount skips that load and must not wake the VM.
            if (window.calls.length) throw new Error("Read before native startup");
            document.getElementById('yuRoleChange').disabled = false;
        """)
        assert page.locator('script[data-native-asset="js/hds_collection_location.js"]').count() == 1
        assert not page.locator('[data-hds-location-open], #hds-location-dialog, a[href*="telegram"]').count()
        if private:
            check_unavailable(page)
        else:
            assert not page.locator('#yuTgOpen, #yuTgDetails').count()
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
        # The native panel stays unmapped, including its write actions.
        for action in ('status', 'get', 'activity', 'save', 'test', 'test_startup'):
            assert page.evaluate("""async action =>
                (await fetch('/api/hds/yt_upload/telegram', {
                    method:'POST', body:JSON.stringify({action})
                })).status
            """, action) == 501, action
        # These review operations support only explicitly submitted POSTs.
        for method, path in [('GET', 'collection-location'), ('GET', 'yt_upload/project_links'),
                             ('GET', 'yt_upload/telegram'),
                             ('GET', 'yt_upload/cleanup/footage'), ('POST', 'yt_upload/cleanup/unknown')]:
            assert page.evaluate("""async ([method, path]) =>
                (await fetch('/api/hds/' + path, {method})).status
            """, [method, path]) == 501, path
        expected = [['telegram_status', {}]] + 2 * [
            ['telegram_activity', {}], ['telegram_details', {}],
        ] if private else []
        assert sorted(page.evaluate('window.calls')) == sorted(expected)
        assert not errors, errors
        browser.close()


if __name__ == '__main__':
    smoke(Path(sys.argv[1]))
