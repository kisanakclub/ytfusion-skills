// UI-preferences actions — getpreferences / savepreferences.
//
// Extracted from the production server actions module of the Space
// this code was exported from, with the action definitions, request /
// response schemas, and handler logic unchanged. Only the surrounding
// module context was reduced: in production these two actions sit in
// a large `Actions` map alongside unrelated actions; here they are
// exported as a standalone fragment (`PreferencesActions`) that
// wiring-example.ts shows how to register.
//
// Storage model (exactly as deployed):
//   - The whole UI-preferences document is ONE row of the
//     `preferences` key/value table (see schema.ts), under the key
//     "meta:ui_preferences" (the `meta:` prefix is applied by
//     getMeta / setMeta below).
//   - The row's value is a JSON string of a flat record:
//     Record<string, unknown>. There is no per-key row, no key
//     allowlist, and no size cap in the deployed code: any string key
//     with any JSON-serializable value is accepted.
//   - savepreferences SHALLOW-merges the submitted record over the
//     stored one ({ ...current, ...submitted }): a submitted key
//     replaces the stored value for that key wholesale; keys absent
//     from the submission are preserved. There is no delete: a key
//     can only be overwritten, not removed.
//   - A missing row, invalid JSON, or a JSON value that is not a
//     plain object (array / scalar) all read back as {} — the
//     handlers never throw on stored content.

import { defineAction, z, type Ctx } from "@hatch/space-sdk";
import { eq } from "drizzle-orm";
import * as schema from "./schema";

// ---------- helpers (verbatim from production) ----------

function parseJson(value: string | null | undefined): unknown {
  if (value == null) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

// Key/value store read/write behind the preferences actions. Keys are
// namespaced with the "meta:" prefix inside the preferences table;
// the preferences document itself uses the key "ui_preferences".
async function getMeta(ctx: Ctx, key: string): Promise<string | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.preferences)
    .where(eq(schema.preferences.key, `meta:${key}`))
    .limit(1);
  return rows[0]?.value ?? null;
}

async function setMeta(ctx: Ctx, key: string, value: string): Promise<void> {
  const db = ctx.db<typeof schema>();
  await db
    .insert(schema.preferences)
    .values({ key: `meta:${key}`, value })
    .onConflictDoUpdate({
      target: schema.preferences.key,
      set: { value, updatedAt: new Date() },
    });
}

// ---------- actions (verbatim from production) ----------

export const PreferencesActions = {
  getpreferences: defineAction({
    description: "Returns the saved UI preferences (active tab and filters).",
    request: z.object({}),
    response: z.object({
      preferences: z.record(z.string(), z.unknown()),
    }),
    async handler(ctx) {
      const raw = await getMeta(ctx, "ui_preferences");
      const parsed = parseJson(raw);
      const preferences =
        parsed && typeof parsed === "object" && !Array.isArray(parsed)
          ? (parsed as Record<string, unknown>)
          : {};
      return { preferences };
    },
  }),

  savepreferences: defineAction({
    description: "Saves UI preferences (active tab and filters) in the durable store.",
    request: z.object({
      preferences: z.record(z.string(), z.unknown()),
    }),
    response: z.object({ saved: z.literal(true) }),
    async handler(ctx, args): Promise<{ saved: true }> {
      const raw = await getMeta(ctx, "ui_preferences");
      const parsed = parseJson(raw);
      const current =
        parsed && typeof parsed === "object" && !Array.isArray(parsed)
          ? (parsed as Record<string, unknown>)
          : {};
      await setMeta(
        ctx,
        "ui_preferences",
        JSON.stringify({ ...current, ...args.preferences }),
      );
      return { saved: true };
    },
  }),
};
