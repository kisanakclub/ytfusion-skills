-- UI-preferences store — table DDL, exactly as created by the
-- production migration that introduced the preferences table.
-- This is the only table the preferences actions read or write.

CREATE TABLE preferences (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
