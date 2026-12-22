#!/usr/bin/env python3
"""Extract the native YtFusion YT Upload frontend into a client bundle,
byte-for-byte except for the recorded Jinja substitutions.

Configuration (environment variables; no instance paths are baked in):
  YTFUSION_SRC  path to the YtFusion source repo checkout   (<SOURCE_REPO>)
  NATIVE_OUT    output directory for the bundled assets     (<OUTPUT_DIR>)
  YTFUSION_REV  full git revision of the repo being bundled (<GIT_REV>)

Writes <OUTPUT_DIR>/{skeleton.html, inline.js, js/*, css/*,
manifest.json, assets.ts}. See manifest-format.md for the manifest
schema and the adaptations-list pattern."""
import hashlib, json, os, re, sys
from pathlib import Path

SRC = Path(os.environ.get("YTFUSION_SRC", "<SOURCE_REPO>"))
OUT = Path(os.environ.get("NATIVE_OUT", "<OUTPUT_DIR>"))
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

# The extraction anchors apply to this reviewed template only. Static modules may
# update independently; a changed template requires a maintained extractor.
_template = SRC / "src/templates/yt_upload.html"
_expected_template_sha256 = "1c1b6be256c15ed3d3e7ed8e0b98521e79190bb4e4a565d034523a0e7b52fd81"
if not _template.is_file() or hashlib.sha256(_template.read_bytes()).hexdigest() != _expected_template_sha256:
    raise SystemExit("Native Upload template changed: update the maintained extraction anchors before rebuilding. No output was written.")

manifest = {"source_repo": str(SRC), "git_rev": REV, "files": [], "jinja": [], "notes": []}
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
        "bundled": f"client/src/native/{rel_out}",
        "source": source,
        "sha256": sha(data),
        "bytes": len(data),
    })
    ASSETS[rel_out] = data.decode("utf-8")

def copy_file(rel_src: str, rel_out: str):
    data = (SRC / rel_src).read_bytes()
    emit(rel_out, data, rel_src)
    return data

JS = [
    "hds_gallery_controls.js", "hds_time.js", "hds_project_links.js",
    "yt_title_tools.js", "yt_video_duration.js", "yt_thumbnail_hover.js",
    "yt_completed_groups.js", "yt_publication.js", "yt_upload_progress.js", "yt_drive_migration.js",
    "upload_sync_tooltip.js", "yt_drive_jobs.js", "yt_video_editor.js",
    "yt_queue_metadata.js", "yt_upload_clock.js", "yt_channel_queue.js",
    "yt_queue_schedule.js", "yt_drive_inbox.js", "yt_drive_package_delete.js",
    "yt_extended_package.js", "yt_project_activity.js",
    "yt_parallel_settings.js", "yt_queue_order.js", "yt_flow_guide.js",
    "hds_upload_sync.js",
    "hds_collection_location.js", "hds_storage_guide.js", "hds_finder_check.js",
]
for name in JS:
    copy_file(f"src/static/js/{name}", f"js/{name}")

CSS = [
    "hds_gallery_controls.css", "yt_flow_guide.css",
    "yt_drive_workspace.css", "yt_channel_queue.css", "yt_queue_schedule.css",
    "yt_drive_inbox.css", "yt_project_activity.css", "hds_upload_sync.css",
    "hds_collection_location.css", "hds_storage_guide.css",
]
for name in CSS:
    copy_file(f"src/static/css/{name}", f"css/{name}")

tpl = (SRC / "src/templates/yt_upload.html").read_text(encoding="utf-8")
tpl_lines = tpl.split("\n")
manifest["files"].append({
    "bundled": "(template itself is not shipped; skeleton/inline/styles extracted below)",
    "source": "src/templates/yt_upload.html",
    "sha256": sha(tpl.encode()),
    "bytes": len(tpl.encode()),
    "lines": len(tpl_lines),
})

def jinja(where, original, replacement, handling):
    manifest["jinja"].append({"where": where, "original": original,
                               "replacement": replacement, "handling": handling})

# Extract the two style blocks from the reviewed head, independent of asset tags.
head = tpl.split("{% block head_styles %}", 1)[1].split("{% endblock %}", 1)[0]
style1, style2 = re.findall(r"<style>(.*?)</style>", head, re.S)
mig = (SRC / "src/templates/_yt_drive_migration.html").read_text(encoding="utf-8")
mig_styles = "\n".join(re.findall(r"<style>(.*?)</style>", mig, re.S))
# Keep the native cascade. The flow and workspace styles sit between the
# two head blocks. The migration partial follows Drive help in the body.
emit("css/template-inline.css", (style1 + "\n").encode(),
     "src/templates/yt_upload.html head_styles first <style>")
emit("css/template-completed.css", (style2 + "\n").encode(),
     "src/templates/yt_upload.html head_styles second <style>")
emit("css/drive-migration.css", (mig_styles + "\n").encode(),
     "src/templates/_yt_drive_migration.html <style> blocks")

# ---- _drive_help.html: split style + script + (no body markup) ----
help_tpl = (SRC / "src/templates/_drive_help.html").read_text(encoding="utf-8")
help_style = re.findall(r"<style>(.*?)</style>", help_tpl, re.S)[0]
help_script = re.findall(r"<script>(.*?)</script>", help_tpl, re.S)[0]
emit("css/drive-help.css", (help_style + "\n").encode(), "src/templates/_drive_help.html <style>")
emit("js/drive-help.js", (help_script + "\n").encode(), "src/templates/_drive_help.html <script>")

# ---- skeleton: template content block ----
_body_start = tpl_lines.index("{% block content %}") + 1
_body_close = tpl_lines.index("{% endblock %}", _body_start)
body = "\n".join(tpl_lines[_body_start:_body_close])

# inline the includes
mig_html = re.sub(r"<style>.*?</style>", "", mig, flags=re.S)
body = body.replace("{% include '_yt_drive_migration.html' %}", mig_html)
body = body.replace("{% include '_drive_help.html' %}", "")  # style/script bundled separately
flow = (SRC / "src/templates/_yt_flow_guide.html").read_text(encoding="utf-8")
body = body.replace("{% include '_yt_flow_guide.html' %}", flow)

coll = (SRC / "src/templates/partials/hds_collection_location.html").read_text(encoding="utf-8")
coll_html = re.sub(r"<link[^>]*>\s*", "", coll)
coll_html = re.sub(r"<script[^>]*></script>\s*", "", coll_html)
body = body.replace("{% include 'partials/hds_collection_location.html' %}", coll_html)

sg = (SRC / "src/templates/partials/hds_storage_guide.html").read_text(encoding="utf-8")
sg_html = re.sub(r"<link[^>]*>\s*", "", sg)
sg_html = re.sub(r"<script[^>]*></script>\s*", "", sg_html)
body = body.replace('{% with hds_storage_guide_label="Storage Guide" %}{% include "partials/hds_storage_guide.html" %}{% endwith %}', sg_html)

# Jinja substitutions in the skeleton
subs = [
    ("{% if release_edition == 'private' %}{% include yu_telegram_panel %}{% endif %}", "",
     "Telegram settings belong to the local Private dashboard and have no Space connector"),
    ('data-owner="{{ username }}"', 'data-owner=""',
     "cosmetic owner label on #yuProgressMonitor; the Space does not expose the native session user name"),
    ("{{ url_path('/gdrive-downloader?connection=1') }}", "#",
     "the native Drive connection page is a separate native page that the Space does not serve; Drive bridge status/test stay available through the nativeYtUpload connector (drive_bridge_status / drive_bridge_test)"),
    ('data-status-url="{{ url_path(\'/api/hds/collection-location\') }}"',
     'data-status-url="/api/hds/collection-location"',
     "url_path() resolved to the root-mounted native path; the transport adapter answers this non-YT-Upload endpoint with an explicit 501 (see manifest gaps)"),
    ('data-default-path="{% if request.app.state.hds_collection_runtime is defined %}{{ request.app.state.hds_collection_runtime.storage.user_data_root }}/hds{% elif request.app.state.hds_recovery_location is defined %}{{ request.app.state.hds_recovery_location.installation }}/user_data/hds{% endif %}"',
     'data-default-path=""',
     "host filesystem path of the HDS collection root is not exposed to the Space; the collection-location dialog is outside the YT Upload connector surface"),
    ('{{ hds_storage_guide_label|default("How it works") }}', "Storage Guide",
     "the including {% with %} block sets hds_storage_guide_label to \"Storage Guide\""),
    ('data-storage-entry="{{ \'true\' if hds_storage_guide_label is defined else \'false\' }}"',
     'data-storage-entry="true"', "the label is defined by the {% with %} include"),
]
for orig, repl, why in subs:
    n = body.count(orig)
    if n == 0:
        raise SystemExit(f"Missing reviewed skeleton pattern: {orig[:60]}")
    body = body.replace(orig, repl)
    jinja("skeleton (yt_upload.html content block)", orig, repl, f"{why} (occurrences: {n})")

leftover = re.findall(r"\{\{.*?\}\}|\{%.*?%\}", body, re.S)
if leftover:
    print("LEFTOVER JINJA IN SKELETON:", leftover, file=sys.stderr)
    sys.exit(1)
emit("skeleton.html", (body + "\n").encode(),
     f"src/templates/yt_upload.html lines {_body_start + 1}-{_body_close} (content block) with _yt_drive_migration.html, _yt_flow_guide.html, partials/hds_collection_location.html and partials/hds_storage_guide.html inlined")

# Extract only the inline code, even when the content block changes length.
_script_start = tpl_lines.index("<script>", tpl_lines.index("{% block scripts %}")) + 1
_script_close = tpl_lines.index("</script>", _script_start)
script = "\n".join(tpl_lines[_script_start:_script_close])
ssubs = [
    ('const YU_API = "{{ url_path(\'/api/hds/yt_upload\') }}";',
     'const YU_API = "/api/hds/yt_upload";',
     "url_path() resolved to the root-mounted native API path; the transport adapter intercepts this exact prefix"),
    ("const yuCollectionMediaPaths={{ hds_media_paths|default({})|tojson }};",
     "const yuCollectionMediaPaths={};",
     "hds_media_paths carries host-local media paths for the local-project editor; the Space provides the empty default (the native default({}) branch), so local media URLs resolve to '' exactly as the native code handles a missing map"),
    ('const YU_DRIVE_SETTINGS_URL = "{{ url_path(\'/gdrive-downloader?connection=1\') }}";',
     'const YU_DRIVE_SETTINGS_URL = "#";',
     "same Drive connection page handling as the skeleton links"),
]
for orig, repl, why in ssubs:
    if orig not in script:
        print(f"WARN: script pattern not found: {orig[:60]}", file=sys.stderr)
        sys.exit(1)
    script = script.replace(orig, repl)
    jinja(f"inline script (yt_upload.html lines {_script_start + 1}-{_script_close})", orig, repl, why)
leftover = re.findall(r"\{\{.*?\}\}|\{%.*?%\}", script, re.S)
if leftover:
    print("LEFTOVER JINJA IN SCRIPT:", leftover, file=sys.stderr)
    sys.exit(1)
emit("inline.js", (script + "\n").encode(),
     f"src/templates/yt_upload.html inline <script> lines {_script_start + 1}-{_script_close}")

jinja("base.html line 15 (used by the inline script)",
      'const rootPath = "{{ root_path }}";', 'const rootPath = "";',
      "root_path is empty when the native app is root-mounted (the VM deployment); the mount glue defines rootPath=\"\" before the inline script runs")

manifest["notes"] = [
    "Load hds_gallery_controls.js and hds_time.js before drive-help.js and inline.js. Load the partial scripts and the remaining upload modules in mount order.",
    "Keep the guide markup with yt_flow_guide.css and yt_flow_guide.js. Load hds_project_links.js before the upload modules and hds_upload_sync.css after yt_project_activity.css.",
    "Pair this bundle with the matching mount, actions and private connector. Sync now forwards migrateIds. Project review and local footage actions require native validation and user confirmation.",
]
manifest["gaps"] = [
    "The Private Telegram panel and its setup and notification endpoints stay on the native installation. The Space has no Telegram operation.",
    "The Space hides links to the native Single and Batch editors. A different device's report grants no access to its local footage.",
    "The nativeYtUploadThumbnail operation returns a bounded JPEG preview. The viewer falls back to Preview only for Drive images. Original downloads are unavailable through this connector.",
    "pick_file / pick_files / upload_file: host OS file-picker + multipart upload endpoints; the connector is JSON-only and the picker is a host-desktop interaction, so the adapter answers an explicit 501 JSON error and the native code shows its failure state.",
    "HDS collection-location, load_state, thumbnails and thumbnails/select are outside the YT Upload connector. The adapter returns a 501 error.",
    "Links to other native pages (/gdrive-downloader?connection=1) are replaced with '#' — those pages are not served through the Space.",
]

(OUT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")

# Deterministic TS module carrying the exact asset bytes as strings, so
# the client bundle needs no loader support for text imports.
lines = ["// GENERATED by the native-bundle extraction (see manifest.json).",
         "// Do not edit by hand: re-run the extraction from the source repo @ " + REV[:8] + ".",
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
