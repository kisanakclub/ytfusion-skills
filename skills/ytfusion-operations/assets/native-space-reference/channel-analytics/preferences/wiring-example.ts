// Generic package — minimal wiring example for the preferences
// actions, following the exact scaffold pattern the reference Space
// uses. Copy the pattern; do not invent an API wrapper around the
// actions — the SDK's typed action client IS the transport.
//
// ── Server: server/src/actions.ts ──────────────────────────────────
//
// The Space's server entry is one module that imports defineAction,
// z, and the ActionsModule type from @hatch/space-sdk, imports the
// whole Drizzle schema namespace, and exports a single Actions map
// closed with `satisfies ActionsModule`. The platform builds this
// file as the action bundle (in the reference Space:
// `bun build ./src/actions.ts --target=bun`).

import { type ActionsModule } from "@hatch/space-sdk";
import { NativeLocalStorageActions } from "./actions";

// Prerequisites in the host Space:
// - server/src/schema.ts must export the table from schema.ts in
//   this folder (merged in alongside whatever other tables that
//   Space has), because actions.ts imports it as `./schema` — in a
//   real Space, actions.ts and schema.ts are the Space's own
//   server/src/ modules, so the relative import is unchanged.
// - The table must exist in the Space's database: add the DDL from
//   migration.sql in this folder as the next migration in the
//   Space's drizzle/ sequence.

export const Actions = {
  // …the Space's other actions…

  // The two preferences entries, spread in from actions.ts (in the
  // reference Space the identical entries are written inline in this
  // same map, using this module's own defineAction / z / schema
  // imports — spreading changes nothing about registration).
  ...NativeLocalStorageActions,
} satisfies ActionsModule;

// ── Client: client/src/api.ts ──────────────────────────────────────
//
// The client never fetches the actions endpoint by hand. It builds
// one typed proxy from the server module's TYPE (type-only import —
// the client bundle never pulls in server runtime code):
//
//   import type { Actions } from "../../server/src/actions";
//   import { createActionClient } from "@hatch/space-sdk/client";
//
//   export const api = createActionClient<typeof Actions>();
//
// ── Client: the mount's bridge call sites ──────────────────────────
//
// Hydrate once, before any native script boots (a failure leaves the
// in-memory map empty and the native defaults apply):
//
//   const res = await api.getNativeLocalStorage({});
//   for (const [key, value] of Object.entries(res.entries)) {
//     lsMemory.set(key, value);
//   }
//
// Save allowlisted writes back, debounced (250 ms in the reference
// mount); failures are swallowed by the bridge — the in-memory map
// stays authoritative for the session:
//
//   void api.setNativeLocalStorage({ entries }).catch(() => undefined);
//
// See ../mount/mount.ts for the full bridge (shim, debounce, and the
// matching client-side key set, which must name the same keys as
// the server allowlist in actions.ts and connector/action-wrappers.ts).
