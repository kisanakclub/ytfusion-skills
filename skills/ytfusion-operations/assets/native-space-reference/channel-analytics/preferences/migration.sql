-- Generic package — the Drizzle migration that creates the
-- native_local_storage table behind the preferences actions.
-- Verbatim DDL from the reference Space's migration for this table
-- (the migration number in a new Space is whatever comes next in
-- that Space's own drizzle/ sequence; the DDL is the contract).
CREATE TABLE `native_local_storage` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` integer NOT NULL
);
