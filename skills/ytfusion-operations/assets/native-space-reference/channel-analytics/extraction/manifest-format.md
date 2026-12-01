# Manifest format — native Channel Statistics extraction

`extract_native.py` writes `manifest.json` next to the bundled
assets. The manifest is the provenance record for the bundle: it
proves which source revision every bundled byte came from, and
records every adaptation the extraction applied. A bundle without a
manifest that matches its bytes is not trustworthy — regenerate it.

## Top level

```json
{
  "source_repo": "<SOURCE_REPO>",
  "git_rev": "<GIT_REV>",
  "files": [ ... ],
  "adaptations": [ ... ],
  "notes": [ "..." ],
  "gaps": [ "..." ]
}
```

- `source_repo` — path of the source repo checkout the extraction
  read (an instance path in a live manifest; a placeholder here).
- `git_rev` — the full git revision the bundle was extracted from.
  The extraction is pinned to one revision: the template block
  anchors, the `stats_icon` macro shape, and the dialog-substitution
  sites are properties of that revision. Moving the revision means
  re-checking those anchors and re-running the whole extraction —
  the script fails closed when an anchor or substitution site does
  not match exactly.
- `notes` — free-text extraction notes (native load order, why the
  shell/sidebar assets outside the Statistics content region are
  not bundled).
- `gaps` — named endpoints the bundle deliberately does NOT carry
  (the publishing schedule write, the Drive token endpoint,
  re-authenticate routes), with how the mount adapter answers them
  instead (an explicit 501 JSON error; link clicks intercepted with
  a concrete not-connected note). A gap is explicit, never silent.

## `files[]` — one entry per bundled file

```json
{
  "bundled": "client/src/native-analytics/js/channel_insights.js",
  "source": "src/static/js/channel_insights.js",
  "sha256": "<sha256 of the bundled bytes>",
  "bytes": 38714
}
```

- `bundled` — path of the emitted file, relative to the consumer's
  client tree (the prefix follows the consuming project's layout).
- `source` — path of the origin file inside the source repo. For
  derived files (template skeleton, inline script, extracted style
  blocks) the source names the template and the exact block it was
  cut from. For build-time external inputs (below) the source is
  the exact download URL.
- `sha256` / `bytes` — hash and size of the BUNDLED bytes (after
  any recorded adaptation), so a reviewer can verify a shipped
  bundle against the manifest without the repo.
- The source template itself gets an entry (hash + byte + line
  count) marked as not shipped: only its extracted skeleton,
  styles, and inline script are.

## Build inputs (not repo files)

Two inputs do not come from the repo checkout; they are downloaded
once into `<INPUTS_DIR>` at bundle-build time and recorded in
`files[]` with their URLs as `source`:

- **Chart.js 4.4.0 UMD** — the exact file the template's
  `head_styles` block references (jsdelivr), bundled as
  `js/chart.umd.min.js`. The version is the template's own pin,
  never a "latest".
- **Inter latin woff2 (400/500/600/700)** — the files behind
  `base.html`'s Google Fonts `@import`. The sandboxed viewer cannot
  load the `@import`, so the fonts are bundled as `@font-face`
  data URIs in `css/fonts.css`, and the `@import` line is removed
  from `css/base.css` (recorded as an adaptation). No rule in this
  page's cascade applies Inter — the native `--font-sans` is
  `"Roboto", sans-serif` — so the native font stack and fallbacks
  are unchanged; the fonts are build inputs, not a restyle.

## `adaptations[]` — every non-byte-for-byte change

```json
{
  "where": "inline script (enableAnalyticsAPIForChannel)",
  "original": "        const confirmed = confirm(",
  "replacement": "        const confirmed = await window.__csConfirmHook(",
  "handling": "window.confirm is unavailable in the sandboxed viewer; the mount's host confirm modal returns the real user decision (explicit OK only; cancel/close/error resolve false)"
}
```

Rules of the pattern:

- No silent edits. If it is not in `adaptations[]`, the bundled
  bytes are identical to the source bytes and the `files[]` hash
  proves it.
- Adaptations resolve server-side template constructs to the
  values the root-mounted native deployment itself would produce:
  `{{ url_path('/api/...') }}` → the literal root-mounted path;
  `{{ stats_icon('name') }}` (and its `| tojson` form, with Jinja's
  htmlsafe escaping) → the macro expanded exactly as Jinja would
  render it; the publishing partial inlined at its
  `{% include %}` site.
- The `rootPath` prelude is recorded the same way: `base.html`
  renders `const rootPath = "{{ root_path }}";`; the native app is
  root-mounted, so the mount glue defines `rootPath = ""` before
  the native scripts run.
- **Dialog adaptations.** The template's API-enable helper
  (`enableAnalyticsAPIForChannel`) has three synchronous
  `window.confirm` / `window.alert` sites, which the sandboxed
  viewer blocks outright. The extraction rewrites exactly those
  sites in the generated bundle — the function becomes `async`,
  and the sites become `await window.__csConfirmHook(...)` /
  `await window.__csAlertHook(...)` (the mount's host modals; see
  `../mount/`). Each substitution is count-checked: if a site does
  not occur exactly once, the extraction aborts. The native source
  files are never modified — only the generated bundle carries the
  transform, recorded here.
- Fail-closed: any leftover `{{ … }}` / `{% … %}` in the skeleton
  or the inline script aborts the extraction. A partial bundle is
  never emitted as if complete.

## `assets.ts`

Alongside the manifest, the extraction emits a deterministic
TypeScript module carrying the exact asset bytes as strings
(`Record<path, contents>`), so the client bundle needs no loader
support for text imports. It is generated, never hand-edited: its
header names the source revision, and re-running the extraction is
the only way to change it.
