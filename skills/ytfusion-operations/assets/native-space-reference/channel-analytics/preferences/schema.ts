// Generic package — the durable store behind the localStorage-bridge
// preferences actions (see actions.ts in this folder).
//
// This is the ONLY table the preferences actions use, copied from the
// reference Space's server/src/schema.ts. It is deliberately the
// whole store surface of this folder: no snapshot, publishing,
// detail, content, refresh-request, job, or ledger tables belong to
// the UI-preferences bridge, and none are included here.

import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

// Durable host-side backing for the native frontend's localStorage
// selections: one row per allowlisted key the bundled native Channel
// Statistics code persists (mini-chart period, RPM basis, privacy
// mode, active tab, Publishing view, activity upcoming/horizon, base
// theme). The sandboxed viewer has no usable localStorage (opaque
// origin), so the mount bridges those keys to this table through
// getNativeLocalStorage / setNativeLocalStorage; defaults stay the
// native code's own when a key has no row. This table stores UI
// selections only — never analytics data (the native backend's own
// caches are the single data authority).
export const nativeLocalStorage = sqliteTable("native_local_storage", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
