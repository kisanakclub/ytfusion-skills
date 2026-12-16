#!/usr/bin/env python3
"""Build the shared service card from one reviewed, pinned native template."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess

SOURCE = "src/templates/muse_quick_actions.html"


def extract(source):
    def fragment(prefix, suffix=""):
        start = prefix + " begin muse-health" + suffix
        end = prefix + " end muse-health" + suffix
        if source.count(start) != 1 or source.count(end) != 1:
            raise ValueError("Expected exactly one native service panel")
        block = source.split(start, 1)[1].split(end, 1)
        if len(block) != 2 or any(marker in block[0] for marker in ("{{", "{%", "{#")):
            raise ValueError("Health panel must be standalone")
        return block[0].strip()

    css = fragment("/*", " */")
    html = fragment("<!--", " -->")
    js = fragment("//")
    if (not html.startswith('<details class="muse-health" hidden>') or
            not js.startswith("function mountMuseHealth(page)") or "<script" in html.lower()):
        raise ValueError("Unrecognized health panel")
    return f"""// Generated from {SOURCE}. Keep this module outside the HTML payload.
const css = {json.dumps(css)};
const markup = {json.dumps(html)};
{js}

export function mountHealthCard(slot) {{
    if (!slot.isConnected || typeof slot.getMuseHealth !== 'function' || slot.childNodes.length)
        throw new Error('Provide one empty, connected health slot after installing its bridge');
    const doc = slot.ownerDocument;
    const style = doc.createElement('style');
    style.textContent = css;
    const panel = doc.createElement('template');
    panel.innerHTML = markup;
    slot.append(style, panel.content);
    mountMuseHealth(slot);
}}
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("repo", type=Path)
    parser.add_argument("rev")
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    if not re.fullmatch(r"[0-9a-f]{40}", args.rev):
        parser.error("Use the full approved commit ID")
    source = subprocess.check_output(["git", "-C", str(args.repo), "show", f"{args.rev}:{SOURCE}"])
    asset = extract(source.decode("utf-8")).encode("utf-8")
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output / "health-ui.mjs").write_bytes(asset)
    manifest = {"revision": args.rev, "source": SOURCE,
                "sourceSha256": hashlib.sha256(source).hexdigest(),
                "outputSha256": hashlib.sha256(asset).hexdigest()}
    (args.output / "health-ui.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
