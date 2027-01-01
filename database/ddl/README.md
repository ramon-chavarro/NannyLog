# NannyLog database schema

The server runs [schema.sql](schema.sql) at startup to create any missing
tables and indexes in SQLite.

## `time_entries`

Each row represents one nanny shift. NannyLog uses these rows to display the
live timer and shift history, calculate daily and weekly hours, and export CSV files.

| Column | Purpose |
| --- | --- |
| `id` | Unique identifier for the shift. |
| `logged_by` | Parent who clocked in (Ramon or Rosa). Clocking out or editing the shift preserves this value. |
| `clock_in` | Shift start time in UTC. |
| `clock_out` | Shift end time in UTC. A `NULL` value means the shift is active. |
| `notes` | Optional notes about the shift. |
| `created_at` | When the row was created in UTC. Correcting the start time leaves this unchanged. |

The `one_open` unique index allows only one active shift across both phones.
A check constraint prevents a shift from ending before it starts.
