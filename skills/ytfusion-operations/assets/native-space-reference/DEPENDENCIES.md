# External dependencies & build inputs (complete list)

These versions describe the tested scaffold. Use the target host's supplied SDK
and compatible lockfile, then verify the typed contracts and build. Do not force
an older SDK or invent API wrappers beyond the scaffold wiring examples.

## Space SDK scaffold (both Spaces)
- `@hatch/space-sdk` — scaffold file: dependency (local tarball supplied by
  the scaffold; no registry version). Provides `defineAction`, the
  re-exported `z` (zod), `ActionsModule`, `ctx.db`, privileged contracts
  (`definePrivilegedContracts`/`definePrivilegedHandlers`,
  `ctx.executePrivileged`), and `createActionClient` from
  `@hatch/space-sdk/client`.
- Capability manifest: `public_web_read` as declared per Space; connector
  methods: none required by this package's actions.

## Server/store
- `drizzle-orm` 0.45.2 — `drizzle-orm/sqlite-core` (`sqliteTable`, `text`,
  `integer`); queries run behind `ctx.db` (select / insert /
  onConflictDoUpdate).
- `zod` 4.4.3 — in the dependency set; code uses the SDK's re-exported `z`,
  never a direct zod import.
- Runtime primitives: per-artifact SQLite DB behind `ctx.db`; platform
  drizzle migration flow (DDL files in each preferences/ folder).

## Build toolchain
- Bun 1.3.10 (packageManager pin; server build `bun build ./src/actions.ts
  --target=bun`).
- TypeScript 5.6.3 + `@types/bun` 1.4.2 (dev; strict typecheck).

## Native frontend build inputs (regenerated from the YtFusion repo)
- Native HTML templates/partials, native CSS, native JS modules — extracted
  byte-for-byte by each extraction/extract_native.py with sha256 manifest;
  never hand-copied.
- Chart.js 4.4.0 UMD (bundled build input, SHA recorded in manifest).
- Inter font (bundled build input).
- Adaptations are enumerated in each extraction/manifest-format.md
  (confirm/alert/prompt host hooks; no other native edits).

## Host side (engine lifecycle)
- Python 3.12 venv from the YtFusion repo (uvicorn + native app deps are
  repo-provided; this package adds no Python packages).
- `host/pyhooks/sitecustomize.py` — stdlib only; points httplib2.CA_CERTS
  at the host trust bundle (SSL_CERT_FILE) when present.
- Host trust bundle path: provided by the runtime via SSL_CERT_FILE
  (e.g. /run/hatch/egress-tls/ca-bundle.pem on this host class).
- bash, flock, curl (launcher); systemd optional (rejected on this host —
  see host/systemd-unit-template.md).

## Not required
- No privileged contracts, connectors, or network access for the
  preferences actions. No ledger/shadow-collector/job tables anywhere in
  this package.
