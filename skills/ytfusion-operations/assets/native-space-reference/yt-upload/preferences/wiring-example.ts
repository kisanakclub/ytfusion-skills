// Minimal wiring example — how the preferences actions register into
// the SDK scaffold this Space actually uses.
//
// There is NO custom API wrapper and NO HTTP route to declare. The
// scaffold's contract is:
//   server: one module exporting `Actions` — a plain object whose
//           values are defineAction(...) results — annotated
//           `satisfies ActionsModule`. The runtime dispatches client
//           calls to actions by property name.
//   client: a typed proxy created once with
//           createActionClient<typeof Actions>() from
//           "@hatch/space-sdk/client"; each action is then callable
//           as api.<name>(args) with full request/response typing.
//
// Copy the two halves into server/src/actions.ts and
// client/src/api.ts respectively (shown in one file here only so the
// pattern is readable end to end).

// ============================ server ============================
// server/src/actions.ts

import { type ActionsModule } from "@hatch/space-sdk";
import { PreferencesActions } from "./preferences/actions";
// ...plus this Space's schema module (server/src/schema.ts), which
// must include the `preferences` table from preferences/schema.ts.

export const Actions = {
  // Spread the fragment in alongside the Space's own actions, or use
  // it as the whole map for a preferences-only Space:
  ...PreferencesActions,

  // ...every other defineAction(...) of the Space goes here, as
  // sibling properties of the same object...
} satisfies ActionsModule;

// That export is the entire registration. The scaffold's server build
// (bun build of server/src/actions.ts) picks the module up as the
// action entry point; action names are the object keys, lowercased
// exactly as written (getpreferences, savepreferences).

// ============================ client ============================
// client/src/api.ts

import type { Actions } from "../../server/src/actions";
import { createActionClient } from "@hatch/space-sdk/client";

export const api = createActionClient<typeof Actions>();

// `import type` is load-bearing: the client bundle must never pull in
// server runtime code; with verbatimModuleSyntax dropping `type` is a
// compile error.

// ======================= call sites (client) =====================
// Exactly how the native mount consumes the pair:
//
// Read once at mount/restore time:
//   const res = await api.getpreferences({});
//   const nav = res.preferences["native_navigation"];
//
// Write debounced after a change (fire-and-forget; failures are
// swallowed so a failed save never blocks the UI):
//   void api
//     .savepreferences({ preferences: { native_navigation: { tab, filter } } })
//     .catch(() => undefined);
