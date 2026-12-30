# NannyLog project instructions

## Purpose and scope

Build a minimal, mobile-first progressive web app (PWA) for Ramon and Rosa
to track their nanny's working hours on her behalf. Both parents share the
same data, controls, and permissions. Keep everything on one screen. Do not
add a separate `/admin` view, PIN screen, login, or nanny-facing workflow.

Keep NannyLog as the working name pending a decision. Suggested alternatives
include NateTime, NateLog, CareLog, OurClock, HomeClock, and ShiftLog.

## Main screen

- Put a large **Clock In** or **Clock Out** button at the top. Its label
  should describe the next action based on the shared shift status.
- Show a clear status banner. During a shift, show the local start time,
  who clocked in (for example, "Clocked in at 8:02 AM by Rosa"), and a
  live elapsed timer calculated from the saved start time.
- Put **Edit start time** directly on the active shift card. Allow a parent
  to correct a late tap without stopping the shift.
- After either clock action succeeds, show a brief toast with **Undo**.
- Below the controls, show the current week's total hours, recent shifts
  with inline **Edit time** controls for start and end, and **Download CSV**.
  Keep the timer, totals, history, and CSV consistent after edits and undo.

## Shared use and synchronization

- On first use, ask **Who are you?** Offer Ramon and Rosa. Save the choice
  in `localStorage` on that browser and allow changes in settings. Use the
  choice for attribution only. It does not authenticate a parent or protect
  household data.
- Prioritize real-time updates between phones. Refresh shared state on
  initial load, window `focus`, and `visibilitychange` when the document
  becomes visible. Reconcile with the shared store after every write.
- Send explicit clock-in and clock-out actions. Never blindly toggle the
  latest server state. Enforce at most one active shift atomically in the
  shared store. Target the expected shift when clocking out.
- Prevent repeat taps while saving. If another phone already changed the
  shift, refresh and show what happened. Apply edits and undo only if the
  affected state still matches the expected state.

## Data model

Use this baseline schema. Store instants in UTC and display local times.
An open shift has a null `clock_out`. Validate that the end does not precede
the start. Restrict `logged_by` to Ramon or Rosa.

```sql
CREATE TABLE time_entries (
    id            UUID PRIMARY KEY,
    logged_by     TEXT NOT NULL, -- 'Ramon' or 'Rosa'
    clock_in      TIMESTAMP WITH TIME ZONE NOT NULL,
    clock_out     TIMESTAMP WITH TIME ZONE,
    notes         TEXT,
    created_at    TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

Use `logged_by` for the parent who clocked in. Preserve it when the other
parent clocks out or edits the shift. This single field cannot independently
attribute both taps. Confirm any requirement for separate attribution before
expanding the schema.

## Development and verification

- Keep changes small, follow existing conventions, and avoid unnecessary
  dependencies. Explain significant architecture choices before implementation.
- Protect household information, keep secrets out of Git, and validate
  inputs in the shared service. Confirm how household access will be
  restricted before exposing data on a public network.
- Check Git status, preserve unrelated changes, and get authorization before
  committing, pushing, merging, or deleting existing data. Review migrations
  before applying them.
- Test with two browser sessions. Have Rosa clock in while Ramon's screen
  still says **Clock In**. His stale tap must leave Rosa's shift open,
  preserve her attribution, and refresh his screen without creating a duplicate.
- Verify foreground refresh, identity persistence, timer recovery after
  reload, inline corrections, undo after a competing change, weekly totals
  across week boundaries, and CSV accuracy.
- Keep README.md current as setup, configuration, APIs, and storage evolve.
  Explain unfamiliar concepts with project examples. Summarize changes,
  checks performed, failures, and anything left unverified.
