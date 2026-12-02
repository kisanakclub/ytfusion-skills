// Root-maintained minimal schema for actions-bootstrap.fragment.ts.
// This is task outcome audit only; host bootstrap state remains authoritative.
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
export const bootstrapReports = sqliteTable("bootstrap_reports", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  claimId: text("claim_id"),
  state: text("state", { enum: ["ready", "blocked"] }).notNull(),
  reason: text("reason").notNull().default(""),
  reportedAt: integer("reported_at", { mode: "timestamp_ms" })
    .notNull().$defaultFn(() => new Date()),
});
