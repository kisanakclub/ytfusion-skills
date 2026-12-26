"""Compare the native Upload page and the extracted Space in Chromium, offline.

Run after extraction with YTFUSION_SRC still exported, Jinja2, Python
Playwright and Node 24. Set CHROME_PATH to use an installed Chrome.
    python3 visual-parity.py "$NATIVE_OUT"

Render the real Jinja page and its static files from the checkout. The Space
uses the extracted bundle, CSP and a host CSS reset. Both use synthetic reads.
Set YT_UPLOAD_HOST_CSS to the Space's compiled host stylesheet to test it too.
"""
import os
from pathlib import Path
import re
import subprocess
import sys
from time import time
from urllib.parse import urlsplit

from jinja2 import Environment, FileSystemLoader
from playwright.sync_api import sync_playwright


ORIGIN = "https://fixture.invalid"
AVATAR = "https://yt3.ggpht.com/synthetic-studio"
READY = """_yuMode === 'vps' && yuNavigationReady && yuChannelReady &&
           !document.querySelector('.yu-workspace').inert"""
RESET = """
@layer base {
  *, ::before, ::after, ::backdrop {
    box-sizing: border-box; margin: 0; padding: 0; border: 0 solid;
  }
  html { line-height: 1.5; font-family: ui-sans-serif, system-ui; }
  button, input, select, textarea {
    font: inherit; color: inherit; background-color: transparent; border-radius: 0;
  }
  h1, h2, h3, h4 { font-size: inherit; font-weight: inherit; }
  img, svg, video { display: block; vertical-align: middle; }
  ul, ol, menu { list-style: none; }
  a { color: inherit; text-decoration: inherit; }
}
"""


def fixtures():
    ts = time()
    parts = {k: dict(state="done", checkedAt=ts) for k in ("drive", "history", "devices")}
    refresh = dict(state="done", finishedAt=ts, parts=parts)
    limits = dict(drive_upload=1, drive_download=1, youtube=1, youtube_channel=1, metadata=1, total=1)
    return dict(
        settings=dict(installationRole="vps", deviceName="Studio Server", trashSupported=False),
        init=dict(projects=[], channels=[dict(id="studio", name="Studio", email="channel@example.org",
                                            manager_email="manager@example.org", thumbnail_url=AVATAR)],
                  categories={}, channel_mappings={}),
        status=dict(status="idle", jobs=[]),
        channel_queue_get=dict(jobs=[], queues=[dict(id="studio-test", channel="studio", mode="public",
                                                    name="", paused=True, settings={}, created=ts)],
                               reservations=[], paused=[], server_now=ts),
        drive_context=dict(ready=True, account="creator@example.org", root="Example"),
        drive_inbox_cached=dict(rows=[], available=True, checkedAt=ts, snapshotReadAt=ts),
        upload_sync=dict(state="done", lastSuccess=ts, revision=1, refresh=refresh),
        project_activity_get=dict(projects=[], devices=[], connected=True, health=dict(lastSuccess=ts)),
        device_profile_get=dict(profile=dict(device="studio", name="Studio Server", role="vps")),
        storage_get=dict(total=8e10, free=4e10), parallel_settings_get=dict(settings=limits, limits=limits),
        recovery_get=dict(rows=[], attempts=[]), staged_get=dict(rows=[]), drive_jobs_get=dict(jobs=[]),
        publications=dict(rows=[], google_requests=0), status_refresh_get=refresh,
        youtube_upload_history_get=dict(rows=[]), cleanup_get=dict(items=[]),
        telegram_status=dict(upload=True),
        telegram_details=dict(configured=True, upload=True, startup=False, uploaded=True, scheduled=False,
                              scope="all", routes=6, reminder=True, uploadReminder=True,
                              reminderMonetized=True, minutes=30, uploadMinutes=45),
        telegram_activity=dict(upcoming=2, skipped=1, recent=[
            dict(kind="uploaded", state="sent", at=1797391440),  # 10:24 WIB
            dict(kind="scheduled", state="failed", at=1797387840),
            dict(kind="reminder", state="unknown", at=1797384240),
            dict(kind="failure", state="skipped", at=1797380640),
            dict(kind="system", state="sending", at=1797377040),
        ]),
    )


def render_native(source):
    templates = Environment(loader=FileSystemLoader(source / "src/templates"))
    # Only the offline native page can render the Private link. The Space uses
    # the extracted assets and its own read-only dialog, never this template.
    shortcut = source / "private_features/templates/yt_telegram_shortcut.html"
    private = {}
    if shortcut.is_file():
        private = dict(release_edition="private", yu_telegram_panel=templates.from_string(shortcut.read_text()),
                       yu_telegram_status=lambda username: "Telegram · Upload on")
    html = templates.get_template("yt_upload.html").render(
        url_path=lambda path: path, root_path="", url_for=lambda *a, **kw: "/",
        get_flashed_messages=lambda request: [], request={"app": {"state": {}}},
        username="UI reference", installation_device=lambda: "vps",
        dashboard_home=lambda request: "/", hds_collection_context="synthetic-collection",
        **private,
    )
    return html, bool(private)


def open_native(page, source, html, reads, errors):
    static = source / "src/static"
    # Only first-load, local reads. Never return a success for a write or refresh.
    endpoints = {
        "/api/hds/upload_sync": reads["upload_sync"],
        "/api/hds/collection-location": dict(activePath="/synthetic/Studio", available=True, status="ready"),
        "/api/hds/yt_upload/drive_inbox?cached_only=true": reads["drive_inbox_cached"],
    }
    for operation in ("settings", "init", "status", "drive_context", "project_activity_get",
                      "storage_get", "channel_queue_get", "recovery_get", "drive_jobs_get",
                      "parallel_settings_get"):
        endpoints["/api/hds/yt_upload/" + operation.removesuffix("_get")] = reads[operation]

    def intercept(route):
        req = route.request
        url = urlsplit(req.url)
        if req.method == "GET" and req.url == AVATAR and req.resource_type == "image":
            # A missing profile photo and a host-blocked one must both leave initials.
            assert "referer" not in req.headers
            return route.fulfill(status=404, body="")
        if req.method == "GET" and req.url.startswith(ORIGIN + "/"):
            if url.path == "/":
                return route.fulfill(content_type="text/html", body=html)
            if url.path == "/favicon.svg":
                return route.fulfill(status=204, body="")
            if url.path.startswith("/static/"):
                file = (static / url.path.removeprefix("/static/")).resolve()
                if file.is_relative_to(static) and file.suffix in (".css", ".js") and file.is_file():
                    return route.fulfill(path=file)
            endpoint = req.url.removeprefix(ORIGIN)
            if endpoint in endpoints:
                return route.fulfill(json=dict(success=True, **endpoints[endpoint]))
        # base.html imports an optional stylesheet. Resolve fonts locally on both sides.
        if (req.method == "GET" and req.url.startswith("https://fonts.googleapis.com/")
                and req.resource_type == "stylesheet"):
            return route.fulfill(content_type="text/css", body="")
        errors.append((req.method, url.path))
        route.abort()

    page.route("**/*", intercept)
    page.add_init_script("localStorage.setItem('theme','dark-mode');localStorage.setItem('sidebarCollapsed','true')")
    page.goto(ORIGIN + "/")
    page.wait_for_function(READY)
    assert page.locator("#mainWrapper .yu-mobile-nav").count() == 1
    assert not page.locator("[data-native-asset]").count()
    # Wait for the native sidebar transition before sampling container queries.
    page.locator("#mainWrapper").evaluate("e => Promise.all(e.getAnimations().map(a => a.finished))")


# Use the real mount, navigation and dialog handlers. Supply read-only
# responses through a synthetic SDK. Keep unexpected operations visible.
SDK = """
window.unexpected = [];
window.telegramReads = [];
const reads = window.fixtureReads;
const api = {
  getpreferences:async()=>({preferences:{}}),
  savepreferences:async()=>({}),
  nativeYtUploadCall:async({operation,args})=>{
    if (operation.startsWith("telegram_")) window.telegramReads.push([operation,args ?? {}]);
    const ok = Object.hasOwn(reads,operation);
    if (!ok) window.unexpected.push(operation);
    return {status:ok?200:405,body:JSON.stringify({success:ok,...reads[operation]})};
  }
};
"""


def load_mount():
    path = Path(__file__).resolve().parents[1] / "mount/mount.ts"
    code = subprocess.check_output([
        "node", "--input-type=module", "-e",
        "import {stripTypeScriptTypes} from 'node:module';"
        "import {readFileSync} from 'node:fs';"
        "process.stdout.write(stripTypeScriptTypes(readFileSync(0, 'utf8'), {mode:'transform'}));",
    ], input=path.read_text(), text=True)
    return "\n".join(line for line in code.splitlines() if not line.startswith("import "))


def mount(page, assets, script, reads, errors):
    def intercept(route):
        if route.request.method == "GET" and route.request.url == ORIGIN + "/":
            route.fulfill(content_type="text/html", body="""<!doctype html>
                <meta http-equiv="Content-Security-Policy" content="script-src-attr 'none'; img-src 'self' data: blob:">
                <link rel="icon" href="data:,"><style>body { margin: 0 }</style>
                <main id="workspace"></main>""")
        else:
            errors.append("Unexpected external request")
            route.abort()

    page.route("**/*", intercept)
    page.goto(ORIGIN + "/")
    page.add_style_tag(content=RESET)
    if host_css := os.environ.get("YT_UPLOAD_HOST_CSS"):
        page.add_style_tag(content=Path(host_css).read_text())
    page.evaluate("([assets, reads]) => { window.NATIVE_ASSETS = assets; window.fixtureReads = reads; }",
                  [assets, reads])
    page.add_script_tag(type="module", content=SDK + script + """
        mountNativeWorkspace(document.getElementById('workspace'));
    """)
    page.wait_for_function(READY)
    styles = page.locator("style[data-native-asset], script[data-native-asset]")
    mounted = styles.evaluate_all("nodes => nodes.map(n => n.dataset.nativeAsset)")
    missing = set(assets) - {"skeleton.html"} - set(mounted)
    assert not missing, missing
    assert page.locator("#workspace.yu-native-root").count() == 1
    assert page.locator("#workspace #mainWrapper > .container .yu-page").count() == 1
    assert not page.locator(".yu-mobile-nav").count()
    assert page.locator(".page-title").evaluate("e => getComputedStyle(e).fontWeight") == "600"
    assert page.locator(".page-header").evaluate("e => getComputedStyle(e).borderBottomWidth") == "1px"


def check_panel(page, selector, *, centered=True):
    panel = page.locator(selector)
    panel.wait_for()
    box = panel.bounding_box()
    for axis, size in (("x", "width"), ("y", "height")):
        space = page.viewport_size[size] - box[size]
        assert -1 <= box[axis] <= space + 1, (selector, "outside viewport", box)
        if centered:
            assert abs(box[axis] - space / 2) <= 1, (selector, "off center", box)
    assert panel.evaluate("p => p.scrollWidth <= p.clientWidth + 1"), (selector, "overflows")
    # Canvas also resolves computed CSS Color 4 values.
    light, dark, alpha = panel.evaluate("""p => {
      const ctx = document.createElement('canvas').getContext('2d',{willReadFrequently:true});
      function sample(color) {
        ctx.clearRect(0,0,1,1);
        ctx.fillStyle = color;
        ctx.fillRect(0,0,1,1);
        const [r,g,b,a] = ctx.getImageData(0,0,1,1).data;
        const linear = x => x <= 10 ? x/3294.6 : ((x/255+.055)/1.055)**2.4;
        return [.2126*linear(r)+.7152*linear(g)+.0722*linear(b),a];
      }
      const [bg,alpha] = sample(getComputedStyle(p).backgroundColor);
      const [fg] = sample(getComputedStyle(p.querySelector('h2') || p).color);
      return [Math.max(fg,bg),Math.min(fg,bg),alpha];
    }""")
    assert alpha >= 245 and (light + .05) / (dark + .05) >= 4.5, (selector, "contrast", light, dark, alpha)
    return box


def check_channel_details(page, space, sample):
    find = page.locator
    assert page.evaluate("window.__yuSpaceHost === true") == space
    jobs = find("#yuJobs")
    for key, path in [("analytics", "/channel-stats"), ("manager", "/channel_manager")]:
        assert jobs.get_attribute("data-" + key + "-url") == (None if space else path)
    phone = page.viewport_size["width"] <= 540
    toolbar = 72 if phone and space else 0
    if toolbar:
        find("#workspace").evaluate("(e,h)=>e.style.setProperty('--yu-mobile-toolbar',h+'px')", toolbar)
    trigger = find(".yu-channel-group:not([open]) > summary .yu-account-trigger")
    assert trigger.locator(".yu-account-avatar").text_content() == "S"
    trigger.locator("img").wait_for(state="detached")
    trigger.click()
    selector = "#yuChannelAccount"
    panel = find(selector)
    box = check_panel(page, selector, centered=not phone)
    if phone:
        assert abs(box["y"] + box["height"] + toolbar - page.viewport_size["height"]) <= 1, box
    assert panel.evaluate("e=>e.matches(':modal') && e.contains(document.activeElement)")
    panel.locator("img").wait_for(state="detached")
    assert panel.locator("dd").all_text_contents() == ["studio", "channel@example.org", "manager@example.org"]
    links = panel.locator("a").evaluate_all("links=>links.map(a=>a.getAttribute('href'))")
    assert links == ([] if space else ["/channel-stats#channel=studio", "/channel_manager#account=studio"])
    sample("#yuAccountTitle", "#yuChannelAccount dt:first-child", "#yuChannelAccount .yu-account-avatar")
    page.keyboard.press("Escape")
    panel.wait_for(state="detached")
    assert trigger.evaluate("e=>e===document.activeElement")
    # Space omits the navigation row, so only compare width and horizontal position.
    return {key: box[key] for key in ("x", "width")}


def measure_workspace(page, *, space=False):
    """Use the same controls and visual state in two independent documents."""
    find = page.locator
    styles = {}

    def sample(*selectors):
        for selector in selectors:
            node = find(selector)
            node.wait_for()
            styles[selector] = node.evaluate("""e => {
              const s = getComputedStyle(e);
              const keys = ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight',
                            'letterSpacing', 'color', 'backgroundColor'];
              return Object.fromEntries(keys.map(k => [k, s[k]]));
            }""")

    # The native sidebar takes horizontal space. Compare typography in the
    # workspace, and both typography and geometry in the viewport-based dialogs.
    sample(".page-title", "#yuRoleChange", "[data-yu-view=queue]")
    boxes = {"account": check_channel_details(page, space, sample)}
    if find("#yuTgOpen").count():
        label = "Telegram · Upload on"
        button = find(f'.yu-header-actions #yuTgOpen[aria-label="{label}"]')
        button.wait_for()
        assert button.get_attribute("title") == label
        assert button.evaluate("""e => {
            const b = e.getBoundingClientRect();
            const sync = document.querySelector('#hdsUploadFreshnessSlot').getBoundingClientRect();
            const help = document.querySelector('.yu-header-help').getBoundingClientRect();
            return sync.right <= b.left && b.right <= help.left && help.right <= innerWidth + 1;
        }"""), "Telegram overlaps header controls"
        for selector in ("#yuTgOpen", "#yuTgOpen svg"):
            size = find(selector).bounding_box()
            assert size and size["width"] > 0 and size["height"] > 0
            boxes[selector] = {key: size[key] for key in ("width", "height")}
        styles["telegram"] = button.evaluate("e => getComputedStyle(e).color")
    find(".yu-header-help").click()
    guide = find("#yuFlowGuide")
    assert guide.evaluate("e => e.matches(':modal') && e.contains(document.activeElement)")
    find(".yuf-motion").click()
    find("#yuFlowCanvas[data-paused=true]").wait_for()
    boxes["guide"] = check_panel(page, "#yuFlowGuide")
    styles["backdrop"] = guide.evaluate("""d => {
      const s = getComputedStyle(d, '::backdrop');
      return [s.backgroundColor, s.backdropFilter];
    }""")
    sample("#yuFlowGuide", "#yuFlowCanvas", "#yuFlowTitle", ".yuf-source [data-project-name]",
           ".yuf-heads [data-anchor=server]", ".yuf-example")
    # Resets can also erase SVG presentation attributes without moving the dialog.
    photo = find(".yuf-source svg.yuf-photo").bounding_box()
    assert photo and photo["width"] > 0 and photo["height"] > 0, photo
    boxes["svg"] = photo
    styles["source illustration"] = find(".yuf-photo circle").evaluate("""e => {
      const s = getComputedStyle(e);
      return [s.fill, s.cx, s.cy, s.r];
    }""")
    find("#yuFlowGuide [data-place=source]").click()
    find("#yuFlowGuide [data-place=source][aria-expanded=true]").wait_for()
    sample("#yuf-open h4")
    boxes["expanded"] = check_panel(page, "#yuFlowGuide")
    assert guide.evaluate("e => e.scrollHeight > e.clientHeight && getComputedStyle(e).overflowY === 'auto'")
    find("#yuFlowGuide .yuf-close").click()
    guide.wait_for(state="hidden")
    find(".yu-header-help:focus").wait_for()

    # This dialog is attached directly to body, outside the mounted tree.
    page.evaluate("yuOpenQueueSetup()")
    boxes["setup"] = check_panel(page, "body > #yuQueueSetup")
    sample("#yuQueueSetupTitle")
    find("#yuQueueSetup .yu-setup-close").click()

    # Host-wide minimum heights can turn round controls into ovals even
    # when dialog positioning is correct. Preserve larger touch targets.
    def check_help(selector):
        button = find(selector).first
        button.wait_for()
        size = button.bounding_box()
        assert abs(size["width"] - size["height"]) <= 1, (selector, "distorted", size)
        if page.evaluate("matchMedia('(pointer: fine) and (width > 64rem)').matches"):
            boxes[selector] = {key: size[key] for key in ("width", "height")}

    check_help("#yuDriveContextHelp")
    badge = find("#yuRoleChange")
    assert "Studio Server" in badge.inner_text()
    badge.click()
    check_panel(page, "#yuRoleOverlay", centered=False)
    page.get_by_text("Parallel transfers", exact=True).click()
    find("#yuParallelError").wait_for(state="attached")
    page.wait_for_function("document.querySelector('#yuParallelError').textContent !== 'Loading…'")
    error = find("#yuParallelError").inner_text()
    assert not error and find("#yuParallelSave").is_enabled(), error
    assert find("#yuParallelFields input").count() == 6
    check_panel(page, "#yuParallelSettings")
    check_help("#yuParallelSettings .yu-parallel-help button")
    find("#yuParallelSettings header button").click()
    print(f"  {boxes}, title={styles['#yuFlowTitle']['fontSize']}", flush=True)
    return boxes, styles


def compare(native, space):
    expected_boxes, expected_styles = native
    boxes, styles = space
    for name, expected in expected_boxes.items():
        for key, size in expected.items():
            assert abs(boxes[name][key] - size) <= 1, (name, key, "native", expected, "Space", boxes[name])
    for selector, expected in expected_styles.items():
        assert styles[selector] == expected, (selector, "native", expected, "Space", styles[selector])


def exercise_telegram(page):
    # Initial load reads only the switch. On demand the dialog has just
    # Refresh and Close, no connection link, editor or test action.
    assert page.evaluate("window.telegramReads") == [["telegram_status", {}]]
    button = page.locator("button#yuTgOpen")
    toolbar = 72 if page.viewport_size["width"] < 500 else 0
    if toolbar:
        page.locator("#workspace").evaluate(
            "(root, h) => root.style.setProperty('--yu-mobile-toolbar', h+'px')", toolbar)
        button.tap()
    else:
        button.press("Enter")
    dialog = page.locator("#yuTgDetails")
    check_panel(page, "#yuTgDetails")
    assert dialog.evaluate("e => e.matches(':modal') && e.contains(document.activeElement)")
    assert not dialog.locator("input, select, textarea, a[href], [contenteditable]").count()
    assert dialog.get_by_role("button").count() == 2
    settings = dialog.locator("#yuTgSettings")
    activity = dialog.locator("#yuTgActivity")
    settings.get_by_text("Startup", exact=True).wait_for()
    text = settings.inner_text()
    for pattern in (r"Startup\s+Off", r"Upload notifications\s+On", r"Uploaded\s+On",
                    r"Scheduled\s+Off", r"Upload events\s+Channels\s+All channels",
                    r"Reminders\s+Channels\s+Monetized only", "30 min before publish", "45 min before upload"):
        assert re.search(pattern, text, re.I), text
    latest = activity.get_by_text("Sent", exact=True)
    latest.wait_for()
    text = activity.inner_text()
    for pattern in (r"Uploaded.*10[:.]24 WIB.*Sent", r"Scheduled.*Failed",
                    r"Pending reminders\s+2\b", r"Skipped reminders\s+1\b"):
        assert re.search(pattern, text, re.S), text
    assert text.count("WIB") == 5
    latest.scroll_into_view_if_needed()
    # Read a changed setting without writing to the native service.
    page.evaluate("fixtureReads.telegram_details.upload = false")
    refresh = dialog.get_by_role("button", name="Refresh Telegram status")
    box = refresh.bounding_box()
    assert box and box["y"] + box["height"] <= page.viewport_size["height"] - toolbar, box
    refresh.click()
    page.locator('#yuTgOpen[aria-label="Telegram · Upload off"][title="Telegram · Upload off"]').wait_for()
    assert re.search(r"Upload notifications\s+Off", settings.inner_text())
    # A missing connection must not lead to enrollment or controls in Space.
    page.evaluate("""() => {
        fixtureReads.telegram_details.configured = false;
        fixtureReads.telegram_details.routes = 0;
        fixtureReads.telegram_activity = {upcoming:0, skipped:0, recent:[]};
    }""")
    refresh.click()
    settings.get_by_text("Telegram is not set up on this device.").wait_for()
    activity.get_by_text("No recent upload notifications.").wait_for()
    assert not dialog.locator("input, select, textarea, a[href], [contenteditable]").count()
    assert dialog.get_by_role("button").count() == 2
    dialog.get_by_role("button", name="Close", exact=True).click()
    dialog.wait_for(state="hidden")
    page.locator("#yuTgOpen:focus").wait_for()
    expected = [["telegram_status", {}]] + 3 * [["telegram_activity", {}], ["telegram_details", {}]]
    assert sorted(page.evaluate("window.telegramReads")) == sorted(expected)


def exercise_space(page):
    find = page.locator
    find(".hds-sync-now").click(trial=True)
    find(".hds-upload-sync-details > summary").click()
    check_panel(page, ".hds-upload-sync-detail-panel", centered=False)
    find(".hds-sync-sources").click()
    find("#hdsSyncSources").wait_for()
    page.get_by_text("Delivery status", exact=True).click()
    check_panel(page, "#yuProjectActivity")
    find("#yuProjectActivity [data-devices]").click()
    find("#yuActivityDevices article").first.wait_for()
    check_panel(page, "#yuActivityDevices")
    find("#yuActivityDevices [data-close]").click()
    find("#yuProjectActivity [data-close]").click()

    # Use the native dialog factories, never an imitation of their markup.
    page.evaluate("yuQueueScheduleDialog().showModal()")
    check_panel(page, "#yuQueueScheduleDialog")
    find("#yuQueueScheduleDialog [data-close]").click()
    page.evaluate("yuQueue.push({title:'Example'}); yuOpenDuration(yuQueue.length-1)")
    check_panel(page, "#yuDurationDialog")
    find('#yuDurationDialog [aria-label="Close"]').click()

    for kind, cancel in (("Confirm", False), ("Prompt", None)):
        page.evaluate("kind => {window.choice = window['__yu'+kind+'Hook']('Example');}", kind)
        check_panel(page, ".yu-hook-dialog")
        find(".yu-hook-dialog .secondary").click()
        assert page.evaluate("window.choice") is cancel

    # Unlike centered modals, the inline editor tracks the clicked control.
    page.evaluate("yuOpenCellEditor({title:'Example'},'title',document.querySelector('#yuRoleChange'),false)")
    cell = check_panel(page, "#yuCellEditor", centered=False)
    for axis, prop in (("x", "left"), ("y", "top")):
        anchor = find("#yuCellEditor").evaluate("(d, prop) => parseFloat(d.style[prop])", prop)
        assert abs(cell[axis] - anchor) < 1, ("editor moved away from anchor", cell)
    find("#yuCellEditor header button").click()
    for view in ("drive", "files", "history", "queue"):
        tab = find(f'[data-yu-view="{view}"]')
        tab.click()
        assert tab.get_attribute("aria-pressed") == "true", view
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), view
        if view == "drive":
            # Reserve space for the mobile host controls and simulate a long Inbox.
            toolbar = 72 if page.viewport_size["width"] < 500 else 0
            page.evaluate("""height => {
                document.querySelector('#workspace').style.setProperty('--yu-mobile-toolbar', height+'px');
                document.querySelector('#yuDrivePickerBody').style.minHeight = '200vh';
            }""", toolbar)
            target = find("#yuDriveQueueTarget button")
            page.wait_for_function("yuCollectionLoaded && !window._yuDriveLoading")
            assert target.evaluate("""button =>
                document.querySelector('#yuDriveImportFooter').getBoundingClientRect().top >=
                button.getBoundingClientRect().bottom
            """), "Footer hides New queue"
            target.click(trial=True)
            page.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
            for selector in ("#yuDeleteSelectedPackages", "#yuImportSelected"):
                box = find(selector).bounding_box()
                assert box and box["height"] > 0 and box["y"] >= 0, selector
                assert box["y"] + box["height"] <= page.viewport_size["height"] - toolbar, (selector, box)
                assert box["x"] >= 0 and box["x"] + box["width"] <= page.viewport_size["width"], (selector, box)
            page.evaluate("window.scrollTo(0, 0)")
        if view == "history":
            search = find("#yuHistorySearch")
            search.click(trial=True)
            assert search.bounding_box()["width"] > 100
            find("#yuHistoryCollection").click(trial=True)


def smoke(source, bundle):
    if os.environ.get("YT_UPLOAD_HOST_CSS"):
        print("Including consumer host CSS in Space checks.", flush=True)
    html, private = render_native(source)
    assets = {p.relative_to(bundle).as_posix(): p.read_text()
              for p in bundle.rglob("*") if p.suffix in {".html", ".css", ".js"}}
    assert ('id="yuTgOpen"' in assets["skeleton.html"]) == private, "Source and bundle editions differ"
    script = load_mount()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROME_PATH"),
                                     args=["--disable-background-networking", "--disable-sync",
                                           "--host-resolver-rules=MAP * ~NOTFOUND"])
        for width, height in ((1756, 774), (834, 738), (390, 758)):
            reads = fixtures()
            for profile in ("native", "Space with reset"):
                print(f"{width}x{height} {profile}", flush=True)
                page = browser.new_page(viewport={"width": width, "height": height},
                                        has_touch=width < 500, offline=True, service_workers="block",
                                        reduced_motion="no-preference")
                page.set_default_timeout(4000)
                errors = []
                page.on("pageerror", lambda exc: errors.append(str(exc)))
                try:
                    if profile == "native":
                        open_native(page, source, html, reads, errors)
                        assert page.locator("#yuTgOpen").count() == int(private)
                        native = measure_workspace(page)
                    else:
                        mount(page, assets, script, reads, errors)
                        compare(native, measure_workspace(page, space=True))
                        if private:
                            exercise_telegram(page)
                        exercise_space(page)
                        if not private:
                            assert not page.locator("#yuTgOpen, #yuTgDetails").count()
                            assert not page.evaluate("window.telegramReads")
                        errors.extend(page.evaluate("window.unexpected"))
                    assert not errors, errors
                finally:
                    page.close()
        browser.close()


if __name__ == "__main__":
    if not os.environ.get("YTFUSION_SRC") or len(sys.argv) != 2:
        sys.exit('Export YTFUSION_SRC and run python3 visual-parity.py "$NATIVE_OUT" after extraction.')
    smoke(Path(os.environ["YTFUSION_SRC"]).resolve(), Path(sys.argv[1]))
