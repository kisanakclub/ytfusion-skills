// UI-preferences store — table definition ONLY.
//
// This is the complete server-side store schema behind the
// getpreferences / savepreferences actions: a single key/value table.
// One row holds the whole UI-preferences document (see actions.ts):
// the actions store a JSON string under the key "meta:ui_preferences".
//
// Extracted verbatim (table definition only) from the production
// Drizzle schema of the Space this code was exported from. No other
// tables are part of the preferences store.

import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

// Key/value preferences: UI preferences + import/check metadata.
// `key` is the primary key; `value` is an opaque string (for UI
// preferences, a JSON document). `updated_at` is a millisecond epoch
// timestamp maintained by the write path.
export const preferences = sqliteTable("preferences", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
