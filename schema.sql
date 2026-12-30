CREATE TABLE IF NOT EXISTS time_entries (
  id UUID PRIMARY KEY NOT NULL,
  logged_by TEXT NOT NULL CHECK(logged_by IN ('Ramon','Rosa')),
  clock_in TEXT NOT NULL,
  clock_out TEXT CHECK(clock_out IS NULL OR clock_out >= clock_in),
  notes TEXT,
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS one_open ON time_entries ((1)) WHERE clock_out IS NULL;
