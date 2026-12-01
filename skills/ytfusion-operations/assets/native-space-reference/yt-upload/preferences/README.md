# UI preferences — supporting code for `getpreferences` / `savepreferences`

The generic package's mount (`../mount/`) calls two Space actions —
`getpreferences` and `savepreferences` — to persist UI state in the
Space's durable store. This folder is the server-side code behind
those actions, exported from the production Space exactly as
deployed: action definitions, request/response schemas, the store
table, and the read/write logic. Nothing else is included — no job,
inbox, history, or queue tables, no ledger, no handoff tables.

## Files

| File | Purpose |
| --- | --- |
| `actions.ts` | The two `defineAction` definitions plus the `getMeta` / `setMeta` key/value read/write helpers and the `parseJson` helper they use. |
| `schema.ts` | The `preferences` table definition (Drizzle), the whole store schema for these actions. |
| `preferences.sql` | The same table as DDL, verbatim from the production migration that created it. |
| `wiring-example.ts` | How the actions register into the SDK scaffold (`Actions` map + typed client proxy) — copy this pattern, do not invent an API wrapper. |

## What the store holds

One row of the `preferences` table:

- **Row key:** `meta:ui_preferences` (the helpers prefix every key
  with `meta:`; the preferences document uses `ui_preferences`).
- **Row value:** a JSON string of a flat record,
  `Record<string, unknown>`.
- **Semantics:**
  - `getpreferences` takes no arguments and returns
    `{ preferences: <the stored record> }`. A missing row, invalid
    JSON, or a non-object JSON value reads back as `{}`.
  - `savepreferences` takes `{ preferences: Record<string, unknown> }`
    and **shallow-merges** it over the stored record
    (`{ ...current, ...submitted }`): a submitted key replaces the
    stored value for that key wholesale; unsubmitted keys are
    preserved. It returns `{ saved: true }`.
  - There is **no key allowlist, no per-key validation, and no size
    cap** in the deployed code: any string key with any
    JSON-serializable value is accepted, and there is no way to
    delete a key — only overwrite it. A consumer that needs
    restrictions must add them itself; do not assume they exist.

### Keys written by the mount in production

The record is open-ended; the mount currently writes exactly one key:

- **`native_navigation`** — `{ tab: string, filter: string }`, the
  native workspace's selected view and Drive filter, in the native
  URL vocabulary (e.g. tab `queue` / `inbox` / `files` / `history`;
  filter `all` / `ready` / `queued` / `uploaded` / `review`). Written
  so the chosen tab survives a reload under the artifact viewer's
  opaque origin, where both the URL query and `localStorage` are
  unavailable to the mounted UI. No preference *values* from any real
  instance are included in this export — schema and code only.

## How the mount consumes it

From `../mount/` (the mount glue around the native UI):

- **Write:** the mount wraps `history.pushState` / `replaceState`;
  every navigation write is parsed for its `tab` / `filter` params
  (absent params mean the default queue view), debounced 250 ms, and
  saved with
  `api.savepreferences({ preferences: { native_navigation: { tab, filter } } })`.
  The call is fire-and-forget — a failed save is swallowed and never
  blocks navigation.
- **Read:** once at mount, after the native boot/restore completes,
  the mount calls `api.getpreferences({})`, reads
  `preferences["native_navigation"]`, and — only when the document
  URL itself carries no `tab` param — applies a differing saved view
  once through the native UI's own tab/filter controllers.

## Dependencies — everything actually required

Server side (versions as pinned in the source artifact's
`package.json`):

- **`@hatch/space-sdk`** — provides `defineAction`, the `z` re-export
  used for the request/response schemas, and the `Ctx` type
  (`ctx.db<typeof schema>()`). Pinned in the artifact's
  `package.json` as a `file:` dependency on the ts-runtime scaffold's
  bundled SDK tarball (package coordinate `@hatch/space-sdk`, local
  tarball supplied by the scaffold) — it is part of the Space
  scaffold, not an npm download.
- **`drizzle-orm` 0.45.2** — the table definition
  (`drizzle-orm/sqlite-core`) and the query builder used by the
  helpers (`eq` from `drizzle-orm`). The scaffold's SQLite database
  behind `ctx.db` is the runtime primitive; the actions need no
  direct database driver, file access, or network access.
- **Zod** — used only through the SDK's `z` re-export; the scaffold
  pins `zod` 4.4.3.

Client side:

- **`@hatch/space-sdk/client`** — `createActionClient` for the typed
  `api` proxy (see `wiring-example.ts`). The preferences calls need
  nothing else; the production client also uses
  `@tanstack/react-query` 5.100.10 and React 19.2.5 for the rest of
  the UI, but neither is required by these two actions or their call
  sites in the mount.

Build inputs:

- **Bun 1.3.10** (`packageManager` in the artifact's `package.json`)
  — server bundle: `bun build ./src/actions.ts --target=bun`.
- **TypeScript 5.6.3** for typechecking, with `strict`,
  `noUncheckedIndexedAccess`, and `verbatimModuleSyntax` (the last
  is why the client imports `Actions` with `import type`).
- The scaffold's `space.json` (runtime `typescript`) and the standard
  layout: `server/src/actions.ts`, `server/src/schema.ts`,
  `client/src/api.ts`, migrations under `drizzle/`.

No privileged contracts, no connectors, no external network calls,
and no environment variables are involved in these two actions.
