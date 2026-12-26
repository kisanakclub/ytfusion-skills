# Preferences — localStorage-bridge actions + store

The supporting server code behind the two actions the Channel
Analytics mount (`../mount/mount.ts`) calls for UI preferences:
`getNativeLocalStorage` and `setNativeLocalStorage`. Root review
found the mount and the action wrappers were already in this
package (`../connector/action-wrappers.ts` repeats the same two
entries next to the connector wrappers), but the store behind them —
the table, its migration, and the registration pattern — was not.
This folder closes that gap. It contains **code and schema only**:
no stored preference values, no data rows, and nothing from any
other store (no snapshots, publishing/detail/content stores,
refresh requests, jobs, or ledger).

| File | What it is |
|---|---|
| [selection.ts](selection.ts) | The shared client and server allowlist and layout validator. |
| `actions.ts` | The two `defineAction` entries with the same preference validation as [the connector wrappers](../connector/action-wrappers.ts). |
| `schema.ts` | The one Drizzle table definition the actions read/write: `native_local_storage`. |
| `migration.sql` | The DDL that creates that table (a new Space adds it as its next `drizzle/` migration). |
| `wiring-example.ts` | Minimal registration into the SDK scaffold: how the entries join the `Actions` map in `server/src/actions.ts`, and how the client reaches them through the typed action client. |

## What the store holds

One row per key in the `native_local_storage` table
(`key` TEXT PRIMARY KEY, `value` TEXT NOT NULL, `updated_at` INTEGER
millisecond timestamp). It stores the nine UI selections below.

| Key | Written by | Semantics |
|---|---|---|
| `theme` | native base template | Base theme selection. |
| `channelStatsMiniPeriod` | statistics inline script | Mini-chart (sparkline) period selection. |
| `channelStatsRpmBasis` | statistics inline script | RPM basis selection. |
| `channelStatsPrivacyMode` | statistics inline script | Privacy mode on/off (masks identities/earnings in the UI). |
| `channelStatsTab` | earlier publishing module | Legacy preference used when no saved layout exists. |
| `channelComparison.v1` | channel views | Current view, row density, visible columns and named layouts. |
| `channelPublishingView` | publishing module | `simple` (default) or `advanced`. Switching view uses the same data. |
| `channelActivityUpcoming` | activity module | Publication-activity upcoming selection. |
| `channelActivityHorizon` | activity module | Publication-activity horizon selection. |

Values are native localStorage strings. For `channelPublishingView`, the
server rejects other values on save and ignores malformed rows on read.
Missing selections use the native defaults. Existing installations keep
the same table. An update needs no migration or preference reset.

Calendar selection and zoom belong to the browser history entry.
`channelComparison.v1` stores the Channels layout. A new viewer can
restore that layout while opening Channels at the default calendar range.
Leave history state and search terms out of preferences.

Use [selection.ts](selection.ts) in both the client and server. Stage a
copy beside the chosen mount and one beside the server action entry point
so both can import `./selection`. This module has no SDK or data dependencies.
Keep the two copies identical on every build.

The layout has exactly four fields, `view`, `density`, `columns` and `custom`.
It accepts native view names or a valid saved index, a supported density and
unique column identifiers including `title`. A custom view holds only its
name and columns. Names must contain visible text, fit the native 40-character
field and omit control characters and `@`. Use descriptive names without
account details. The bridge excludes search text, channel records, email
addresses, calendar events, analytics values and queue data. The `account`
column identifier controls visibility only. The `ypp` column uses this
same layout key. Older layouts containing `views_7d` remain valid even
when the native page no longer displays that column.

### Contract

- `getNativeLocalStorage` — request `{}`; response
  `{ entries: Record<string, string> }`. Reads the whole table but
  returns only rows whose key is in the allowlist, so a stray row
  can never leak into the bridge.
- `setNativeLocalStorage` — request `{ entries }` where `entries`
  is a record with keys up to 64 characters and at most 16 entries per
  save. Only `channelComparison.v1` may exceed 512 characters. Its JSON
  string is limited to 16,384 UTF-16 code units. The handler then
  rejects any key outside the allowlist with an error
  naming the key, before writing anything. Each accepted entry is
  upserted on the `key` primary key with a fresh `updated_at`;
  response `{ saved: number }` is the count of entries written.
- Keep both server variants and the [base mount](../mount/mount.ts)
  aligned with the [cold-bootstrap mount](../../cold-bootstrap/channel-analytics/mount.ts).
  Register the two actions once. When copying them inline, include the
  `./selection` import.

## How the mount's bridge consumes it

The sandboxed viewer runs under an opaque origin, where the real
`localStorage` throws on access. The mount therefore replaces
`window.localStorage` with a shim **before any native script runs**
(see `../mount/mount.ts`):

1. **Hydrate:** on mount, before boot, it calls
   `api.getNativeLocalStorage({})` once and loads the returned
   entries into an in-memory map. If the call fails, the map stays
   empty and the native defaults apply.
2. **Read/write:** native code reads and writes the shim's
   in-memory map synchronously, exactly like real localStorage —
   no native code knows the bridge exists.
3. **Save back:** `setItem` / `removeItem` / `clear` on an
   allowlisted key schedules a debounced save (250 ms) that sends
   every valid selection currently in the map via
   `api.setNativeLocalStorage({ entries })`. An oversized or invalid
   layout stays in memory. The Columns dialog indicates session-only
   storage. Other preferences still save, and the previous durable layout
   remains available after reload. Save failures are
   swallowed: the in-memory map stays authoritative for the
   session, and the next change retries.
4. **Non-allowlisted keys** the native code may touch stay in the
   in-memory map only, for the session — they are never sent to
   the server (and the server would reject them anyway).

## Dependencies — everything this supporting code actually needs

No other inputs are required, and no API beyond the ones named
here is used. Do not invent a wrapper: registration is the plain
`defineAction` / `Actions` map pattern in `wiring-example.ts`, and
the client transport is the SDK's typed action client.

### SDK scaffold pieces (from `@hatch/space-sdk`)

- `defineAction`, `z`, and the `ActionsModule` type — imported by
  `server/src/actions.ts`; the action entries' `z` is the SDK's
  re-export, exactly as in production (the code never imports
  `zod` directly).
- `ctx.db<typeof schema>()` — the per-artifact database accessor
  the handlers use for all reads/writes.
- `createActionClient` from `@hatch/space-sdk/client` — the typed
  client proxy (`client/src/api.ts`), fed by a **type-only**
  `import type { Actions } from "../../server/src/actions"`.
- The scaffold itself: `server/src/actions.ts` as the server entry
  (exported `Actions` map), `server/src/schema.ts` as the Drizzle
  schema module, and `drizzle/*.sql` migrations applied by the
  platform. The package is supplied by the scaffold as a `file:`
  dependency (the runtime's `space-sdk.tgz`); it has no separate
  version pin in the artifact's `package.json`.

### npm packages, as pinned in the reference artifact

| Package | Pin | Used for |
|---|---|---|
| `@hatch/space-sdk` | scaffold `file:` dependency | `defineAction`, `z`, `ActionsModule`, `ctx.db`, `createActionClient` (above). |
| `drizzle-orm` | `0.45.2` | `sqliteTable` / `text` / `integer` from `drizzle-orm/sqlite-core` in `schema.ts`; the query builder behind `ctx.db` (select / insert / `onConflictDoUpdate`). |
| `zod` | `4.4.3` | In the artifact's dependency set; the schemas are written with the SDK's re-exported `z` (same Zod), never a direct `zod` import. |
| `typescript` | `5.6.3` (dev) | Typechecking (`strict`, `verbatimModuleSyntax` — hence the type-only `Actions` import on the client). |
| `@types/bun` | `1.4.2` (dev) | Bun runtime types for the server typecheck. |

### Runtime primitives

- **Bun `1.3.10`** (the artifact's `packageManager` pin): builds
  the server bundle with
  `bun build ./src/actions.ts --target=bun --outfile=./dist/actions.js`.
- **The per-artifact SQLite database** behind `ctx.db` — the only
  storage these actions touch; the table arrives via the Space's
  normal Drizzle migration flow (`migration.sql` here).
- **No privileged contracts, no connector, no network access**:
  unlike the connector actions, the preferences actions are plain
  database actions — they declare no `privileged:` contracts and
  call nothing outside the artifact's own DB.
- The surrounding Space shell (React `19.2.5` mounting the native
  UI) is part of the wider scaffold, not a dependency of this
  folder: the bridge call sites are plain TypeScript through the
  typed action client.
