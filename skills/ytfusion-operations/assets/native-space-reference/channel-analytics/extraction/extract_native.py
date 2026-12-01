#!/usr/bin/env python3
"""Extract the native YtFusion Channel Statistics frontend into a
client bundle, byte-for-byte except for the recorded
substitutions/adaptations. Writes <OUTPUT_DIR>/* + manifest.json.

Configuration (environment variables; no instance paths are baked in):
  YTFUSION_SRC   path to the YtFusion source repo checkout    (<SOURCE_REPO>)
  NATIVE_OUT     output directory for the bundled assets      (<OUTPUT_DIR>)
  NATIVE_INPUTS  directory holding the build-time input files (<INPUTS_DIR>)
  YTFUSION_REV   full git revision of the repo being bundled  (<GIT_REV>)

Build-time external inputs (downloaded once into <INPUTS_DIR>,
hashes recorded in the manifest): the original Chart.js 4.4.0 UMD
from the exact jsdelivr URL the template references, and the Inter
latin woff2 files behind base.html's Google Fonts @import (the
sandboxed viewer cannot load the @import; no rule in this page's
cascade applies Inter, so the native font stack is unchanged).
"""
import base64, hashlib, json, os, re, sys
from pathlib import Path

SRC = Path(os.environ.get("YTFUSION_SRC", "<SOURCE_REPO>"))
OUT = Path(os.environ.get("NATIVE_OUT", "<OUTPUT_DIR>"))
INPUTS = Path(os.environ.get("NATIVE_INPUTS", "<INPUTS_DIR>"))
REV = os.environ.get("YTFUSION_REV", "<GIT_REV>")

# A manifest names a commit, so its source tree must actually match that commit.
# Refuse drift without touching the checkout or any previous output.
import subprocess
if not re.fullmatch(r"[0-9a-fA-F]{40}", REV):
    raise SystemExit("Set YTFUSION_REV to the full assigned source commit.")
try:
    actual_rev = subprocess.check_output(["git", "-C", str(SRC), "rev-parse", "HEAD"], text=True).strip()
    changed = subprocess.check_output(["git", "-C", str(SRC), "diff", "--no-ext-diff", "--no-textconv", "--name-only", REV, "--", "src/templates", "src/static"], text=True).strip()
except subprocess.CalledProcessError as error:
    raise SystemExit("Cannot verify the assigned native source revision.") from error
if actual_rev.lower() != REV.lower() or changed:
    raise SystemExit("Native UI source differs from YTFUSION_REV; preserve local changes and choose a verified committed source before extracting.")

CHART_URL = "https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js"
INTER_URLS = {
    400: "https://fonts.gstatic.com/s/inter/v20/UcCO3FwrK3iLTeHuS_nVMrMxCp50SjIw2boKoduKmMEVuLyfAZ9hiA.woff2",
    500: "https://fonts.gstatic.com/s/inter/v20/UcCO3FwrK3iLTeHuS_nVMrMxCp50SjIw2boKoduKmMEVuI6fAZ9hiA.woff2",
    600: "https://fonts.gstatic.com/s/inter/v20/UcCO3FwrK3iLTeHuS_nVMrMxCp50SjIw2boKoduKmMEVuGKYAZ9hiA.woff2",
    700: "https://fonts.gstatic.com/s/inter/v20/UcCO3FwrK3iLTeHuS_nVMrMxCp50SjIw2boKoduKmMEVuFuYAZ9hiA.woff2",
}

manifest = {"source_repo": str(SRC), "git_rev": REV, "files": [], "adaptations": [], "notes": [], "gaps": []}
ASSETS = {}

def esc(s: str) -> str:
    return json.dumps(s, ensure_ascii=False)

def sha(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()

def emit(rel_out: str, data: bytes, source: str):
    p = OUT / rel_out
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_bytes(data)
    manifest["files"].append({
        "bundled": f"client/src/native-analytics/{rel_out}",
        "source": source,
        "sha256": sha(data),
        "bytes": len(data),
    })
    ASSETS[rel_out] = data.decode("utf-8")

def adapt(where, original, replacement, handling):
    manifest["adaptations"].append({"where": where, "original": original,
                                    "replacement": replacement, "handling": handling})

def copy_file(rel_src: str, rel_out: str):
    data = (SRC / rel_src).read_bytes()
    emit(rel_out, data, rel_src)
    return data

# ---- static JS / CSS, byte-for-byte ----
for name in ["hds_time.js", "channel_content.js", "channel_activity.js",
             "channel_insights.js", "channel_publishing.js"]:
    copy_file(f"src/static/js/{name}", f"js/{name}")
for name in ["channel_publishing.css", "channel_insights.css"]:
    copy_file(f"src/static/css/{name}", f"css/{name}")

# ---- Chart.js 4.4.0 UMD: the exact file the template references ----
chart = (INPUTS / "chart.umd.min.js").read_bytes()
emit("js/chart.umd.min.js", chart,
     f"{CHART_URL} (template channel_statistics.html head_styles line 9; fetched at build time)")

# ---- Inter: base.html's @import, bundled as @font-face build inputs ----
font_rules = []
for weight, url in INTER_URLS.items():
    data = (INPUTS / f"inter-{weight}.woff2").read_bytes()
    manifest["files"].append({
        "bundled": f"(embedded as data URI in css/fonts.css, weight {weight})",
        "source": url,
        "sha256": sha(data),
        "bytes": len(data),
    })
    b64 = base64.b64encode(data).decode("ascii")
    font_rules.append(
        "@font-face{font-family:'Inter';font-style:normal;font-weight:%d;"
        "font-display:swap;src:url(data:font/woff2;base64,%s) format('woff2');}" % (weight, b64))
emit("css/fonts.css", ("\n".join(font_rules) + "\n").encode(),
     "Inter latin woff2 (400/500/600/700) behind base.html's Google Fonts @import, bundled as @font-face data URIs")

# ---- base.html theme: the two head <style> blocks, byte-for-byte
# except the @import line (superseded by css/fonts.css above) ----
base = (SRC / "src/templates/base.html").read_text(encoding="utf-8")
base_styles = re.findall(r"<style>\n(.*?)</style>", base, re.S)
assert len(base_styles) >= 2, "base.html head style blocks not found"
IMPORT_LINE = "@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');"
assert IMPORT_LINE in base_styles[0]
base_css = base_styles[0].replace(IMPORT_LINE + "\n", "", 1) + "\n" + base_styles[1] + "\n"
adapt("css/base.css (base.html head <style> #1)", IMPORT_LINE,
      "(removed; replaced by the bundled @font-face rules in css/fonts.css)",
      "the sandboxed viewer cannot load the external @import; the font files are bundled as build inputs instead. No rule in this page's cascade applies Inter (base --font-sans is \"Roboto\", sans-serif), so the native font stack/fallbacks are unchanged.")
emit("css/base.css", base_css.encode(),
     "src/templates/base.html head <style> blocks (theme variables, dark-mode tokens, common controls)")

# ---- template ----
tpl = (SRC / "src/templates/channel_statistics.html").read_text(encoding="utf-8")
tpl_lines = tpl.split("\n")
manifest["files"].append({
    "bundled": "(template itself is not shipped; skeleton/inline/styles extracted below)",
    "source": "src/templates/channel_statistics.html",
    "sha256": sha(tpl.encode()),
    "bytes": len(tpl.encode()),
    "lines": len(tpl_lines),
})

# stats_icon macro: expand exactly as Jinja would render it.
macro = re.search(r"\{% macro stats_icon\(name\) -%\}(.*?)\{%- endmacro %\}", tpl, re.S).group(1)
svg_open = macro[:macro.index("{% if")]
branches = re.findall(r"\{% (?:el)?if name == '(\w+)' %\}(.*?)(?=\{% (?:elif|endif))", macro, re.S)
ICONS = {name: svg_open + inner + "</svg>" for name, inner in branches}
assert set(ICONS) == {"chart", "trend", "eye", "lock", "refresh", "info", "warning", "folder", "clock", "tool"}, ICONS.keys()

def expand_icons(text: str) -> str:
    return re.sub(r"\{\{ stats_icon\('(\w+)'\) \}\}",
                  lambda m: ICONS[m.group(1)], text)

def expand_icons_tojson(text: str) -> str:
    def repl(m):
        dumped = json.dumps(ICONS[m.group(1)], ensure_ascii=False)
        # Jinja's tojson htmlsafe escaping.
        return (dumped.replace("<", "\\u003c").replace(">", "\\u003e")
                      .replace("&", "\\u0026").replace("'", "\\u0027"))
    return re.sub(r"\{\{ stats_icon\('(\w+)'\) \| tojson \}\}", repl, text)

def expand_url_path(text: str, where: str) -> str:
    def repl(m):
        path = m.group(2)
        adapt(where, m.group(0), path,
              "url_path() resolved to the root-mounted native path; the transport adapter maps this exact path to a typed nativeChannelStatsCall operation (or answers its concrete not-connected error).")
        return path
    return re.sub(r"\{\{ url_path\((['\"])((?:(?!\1).)*)\1\) \}\}", repl, text)

# ---- head_styles <style> (template lines: the <style> after the
# hds_time <script> tag, up to the management_teal_theme include) ----
head_region = tpl.split("{% block head_styles %}")[1].split("{% endblock %}")[0]
tpl_style = re.search(r"<style>\n(.*)\n</style>", head_region, re.S).group(1)
emit("css/template-inline.css", (tpl_style + "\n").encode(),
     "src/templates/channel_statistics.html head_styles <style> block")

teal = (SRC / "src/templates/partials/management_teal_theme.html").read_text(encoding="utf-8")
teal_style = re.search(r"<style>\n(.*)</style>", teal, re.S).group(1)
emit("css/teal-theme.css", (teal_style + "\n").encode(),
     "src/templates/partials/management_teal_theme.html <style> (included at the end of head_styles)")

# ---- skeleton: content block with the publishing partial inlined,
# wrapped in base.html's .main-wrapper > .container (the shell's
# sidebar/header/flash region is not part of the content region) ----
content = tpl.split("{% block content %}")[1].split("{% endblock %}")[0]
pub = (SRC / "src/templates/partials/channel_publishing.html").read_text(encoding="utf-8")
assert "{% include 'partials/channel_publishing.html' %}" in content
content = content.replace("{% include 'partials/channel_publishing.html' %}", pub.rstrip("\n"))
content = expand_url_path(content, "skeleton (channel_statistics.html content block + partials/channel_publishing.html)")
content = expand_icons(content)
leftover = re.findall(r"\{\{.*?\}\}|\{%.*?%\}", content)
if leftover:
    print("LEFTOVER JINJA IN SKELETON:", leftover, file=sys.stderr)
    sys.exit(1)
skeleton = ('<div class="main-wrapper" id="mainWrapper">\n<div class="container">\n'
            + content.strip("\n") + "\n</div>\n</div>\n")
emit("skeleton.html", skeleton.encode(),
     "src/templates/channel_statistics.html content block with partials/channel_publishing.html inlined, wrapped in base.html's .main-wrapper > .container")

# ---- inline script (scripts block) ----
scripts_region = tpl.split("{% block scripts %}")[1].split("{% endblock %}")[0]
inline = re.search(r"<script>\n(.*)\n</script>", scripts_region, re.S).group(1)
inline = expand_url_path(inline, "inline script (channel_statistics.html scripts block)")
inline = expand_icons_tojson(inline)
inline = expand_icons(inline)  # two plain {{ stats_icon(...) }} inside JS template literals (status / earnings-chart cells)

# Dialog adaptation (brief-enumerated): the API-enable helper's three
# synchronous window.confirm/alert sites become awaited host hooks.
# The function is never called elsewhere in this revision, and the
# native source files stay untouched — only the generated bundle
# carries the transform, recorded here.
dialog_subs = [
    ("    function enableAnalyticsAPIForChannel(projectId, channelName) {",
     "    async function enableAnalyticsAPIForChannel(projectId, channelName) {",
     "the helper becomes async so its confirm/alert sites can await the host modal decision"),
    ("            alert('Could not detect project ID. Please enable manually in Google Cloud Console.');",
     "            await window.__csAlertHook('Could not detect project ID. Please enable manually in Google Cloud Console.');",
     "window.alert is unavailable in the sandboxed viewer; the mount's host alert modal shows the same message and resolves on dismissal"),
    ("        const confirmed = confirm(",
     "        const confirmed = await window.__csConfirmHook(",
     "window.confirm is unavailable in the sandboxed viewer; the mount's host confirm modal returns the real user decision (explicit OK only; cancel/close/error resolve false)"),
    ("            setTimeout(() => {\n                alert(",
     "            setTimeout(async () => {\n                await window.__csAlertHook(",
     "the post-open alert inside setTimeout awaits the host alert modal the same way"),
]
for orig, repl, why in dialog_subs:
    n = inline.count(orig)
    if n != 1:
        print(f"DIALOG SUBSTITUTION COUNT {n} != 1: {orig[:70]}", file=sys.stderr)
        sys.exit(1)
    inline = inline.replace(orig, repl)
    adapt("inline script (enableAnalyticsAPIForChannel)", orig, repl, why)

leftover = re.findall(r"\{\{.*?\}\}|\{%.*?%\}", inline)
if leftover:
    print("LEFTOVER JINJA IN INLINE SCRIPT:", leftover, file=sys.stderr)
    sys.exit(1)
emit("inline.js", (inline + "\n").encode(),
     "src/templates/channel_statistics.html scripts-block inline <script>")

adapt("base.html line 15 (used by the native scripts)",
      'const rootPath = "{{ root_path }}";', 'const rootPath = "";',
      "root_path is empty when the native app is root-mounted (the VM deployment); the mount glue defines rootPath=\"\" before the native scripts run")

manifest["notes"] = [
    "Load order follows the native page: Chart.js + hds_time.js (head), then the scripts-block order — inline.js, channel_content.js, channel_activity.js, channel_insights.js, channel_publishing.js. CSS order follows base.html + head_styles: base.css, channel_publishing.css, channel_insights.css, template-inline.css, teal-theme.css (fonts.css @font-face rules load first; they carry no cascade rules).",
    "The skeleton keeps base.html's .main-wrapper > .container wrappers (recorded above) but not the app sidebar/shell nav or the hidden main-header: the brief scopes the mount to the Statistics content region. The mount glue neutralizes .main-wrapper's 250px sidebar margin.",
    "base.html assets outside the Statistics content region (title_picker.css/js, hds_selection_focus.css, installation_identity.js, sidebar scripts) are not bundled: the content region never references them.",
    "enableAnalyticsAPIForChannel is defined by the template but has no caller in this source revision; its dialog transform is still applied so the bundled copy can never hit the sandbox-blocked window.confirm/alert.",
]
manifest["gaps"] = [
    "POST /api/channel-publishing/schedule (publishing schedule WRITE) is deliberately NOT mapped in the connector: the mount router answers a concrete 501 JSON error and the native Publishing code surfaces it in its schedule editor. No schedule write can cross the Space boundary.",
    "GET/POST /api/gdrive/get-token and /re-authenticate/* are never called: the native 'Enable earnings' / 'Reconnect Analytics' anchors point at /re-authenticate/<channel>; the mount intercepts clicks on same-origin native page links (including the Publishing panel's /fitur_tambahan/yt_upload upload link) and shows a concrete not-connected message instead of navigating.",
    "Any other /api/* path the bundled native code might request is unmapped by design: the mount router answers a concrete 501 JSON error naming the path — requests never fall through to the network.",
]

(OUT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")

lines = ["// GENERATED by the native-bundle extraction (see manifest.json).",
         "// Do not edit by hand: re-run extract_native.py from the YtFusion repo @ <GIT_REV>.",
         "export const NATIVE_ASSETS: Record<string, string> = {"]
for key in sorted(ASSETS):
    lines.append(f"  {esc(key)}: {esc(ASSETS[key])},")
lines.append("};")
lines.append("")
(OUT / "assets.ts").write_text("\n".join(lines), encoding="utf-8")
print("assets.ts keys:", len(ASSETS))
print("files:", len(manifest["files"]))
for f in manifest["files"]:
    print(f["bundled"], f["sha256"][:12], f["bytes"])
print("adaptations:", len(manifest["adaptations"]))
