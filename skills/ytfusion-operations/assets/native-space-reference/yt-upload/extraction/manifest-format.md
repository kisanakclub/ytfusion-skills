# Manifest format — native asset extraction

`extract_native.py` writes `manifest.json` next to the bundled assets.
The manifest is the provenance record for the bundle: it proves which
source revision every bundled byte came from, and records every
adaptation the extraction applied. A bundle without a manifest that
matches its bytes is not trustworthy — regenerate it.

## Top level

```json
{
  "source_repo": "<SOURCE_REPO>",
  "git_rev": "<GIT_REV>",
  "files": [ ... ],
  "jinja": [ ... ],
  "notes": [ "..." ],
  "gaps": [ "..." ]
}
```

- `source_repo` — path of the source repo checkout the extraction read.
- `git_rev` — the full git revision the bundle was extracted from. The
  extraction is pinned to one revision; moving the revision means
  re-deriving the template line anchors the script uses (style-block,
  content-block, and inline-script line ranges are properties of that
  revision's template) and re-running the whole extraction.
- `notes` — free-text extraction notes (load order, why extra files
  beyond the headline list are bundled).
- `gaps` — named endpoints/assets the bundle deliberately does NOT
  carry (e.g. binary or host-desktop endpoints), with how the mount
  adapter answers them instead. A gap is explicit, never silent.

## `files[]` — one entry per bundled file

```json
{
  "bundled": "client/src/native/js/yt_channel_queue.js",
  "source": "src/static/js/yt_channel_queue.js",
  "sha256": "<sha256 of the bundled bytes>",
  "bytes": 12345
}
```

- `bundled` — path of the emitted file, relative to the consumer's
  client tree (the prefix follows the consuming project's layout).
- `source` — path of the origin file inside the source repo. For
  derived files (template skeleton, inline script, extracted style
  blocks) the source names the template and the selected blocks.
  `css/upload-base.css` records both the base theme and the workspace styles
  used to generate scoped rules. Host navigation and session markup stay out.
- `sha256` / `bytes` — hash and size of the BUNDLED bytes (after any
  recorded substitution), so a reviewer can verify a shipped bundle
  against the manifest without the repo.
- The source template itself gets an entry (hash + line count) marked
  as not shipped: only its extracted skeleton/styles/script are.

## `jinja[]` — the adaptations list

Every non-byte-for-byte change the extraction makes is a Jinja
substitution, and every substitution is recorded:

```json
{
  "where": "skeleton (template content block)",
  "original": "data-owner=\"{{ username }}\"",
  "replacement": "data-owner=\"\"",
  "handling": "why this substitution is safe/required (occurrences: 1)"
}
```

Rules of the pattern:

- Record Jinja substitutions here. Derived CSS is identified by its inputs in
  `files[]`. Linked static files must match their source bytes. Check the
  mount order against the template, including deferred scripts and partials.
- Substitutions resolve server-side template constructs (`url_path()`,
  `{{ variables }}`, includes) to the values the root-mounted native
  deployment itself would produce, or to an explicit neutral value
  where the host must not leak into the bundle (host filesystem paths,
  session user names, pages the consumer does not serve).
- A missing substitution pattern or unresolved `{{ … }}` / `{% … %}`
  in the skeleton or inline script aborts extraction. Discard incomplete
  output and verify the next build in a fresh directory.

## `assets.ts`

Alongside the manifest, the extraction emits a deterministic TypeScript
module carrying the exact asset bytes as strings
(`Record<path, contents>`), so the client bundle needs no loader
support for text imports. It is generated, never hand-edited: its
header names the source revision, and re-running the extraction is
the only way to change it.
