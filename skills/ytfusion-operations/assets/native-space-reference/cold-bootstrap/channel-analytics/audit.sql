-- New scaffold only. For an existing table use its migration history and
-- add claim_id once if missing; never reset a deployed Space database.
CREATE TABLE bootstrap_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  claim_id TEXT,
  state TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  reported_at INTEGER NOT NULL
);
