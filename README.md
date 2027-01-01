# NannyLog

A local, one-screen shift tracker for Ramon and Rosa. Use Node.js 24.12 or newer.
No npm install is needed for the app. Node 24.12 prints an experimental SQLite warning.

## Run locally

From this folder in PowerShell run `npm start`, then open http://127.0.0.1:3030
in Chrome or Edge. Stop with Ctrl+C. For a disposable trial instead, run

```powershell
$env:DEMO = '1'
npm start
# After stopping the server
Remove-Item Env:DEMO
```

Use a normal window and an InPrivate or incognito window to choose different
parents. Each browser remembers its choice in localStorage. Tap the name to switch.
Identity only labels the clock-in. Anyone with local access can read and change shifts.

## Private HTTPS on a Raspberry Pi

Node still listens only on loopback. Tailscale Serve forwards HTTPS requests
to it. Anyone allowed to reach this service can read and edit all shifts.
Restrict access to the household in Tailscale before enabling it. Avoid Funnel.

With Serve already forwarding to port 3030, stop the old Node process with
Ctrl+C. From the repository on the Pi, replace the example hostname with the
one shown by `tailscale serve status` (no scheme, port or trailing slash).

```bash
TAILSCALE_HOST=machine.example.ts.net npm start
```

Use the HTTPS URL in Safari with Tailscale connected. The variable applies
only to this launch. Set it again on restart or in the service configuration.
Without it, only the original loopback host is accepted.

## Planned enhancement

Give NannyLog its own private HTTPS name, such as
`https://nannylog.example.ts.net`, while keeping the Pi's hostname available
for other projects. Evaluate Tailscale Services and verify household-only
access and synchronization on both phones before switching addresses.

## Storage and behavior

Keep table and index definitions in [database/ddl/schema.sql](database/ddl/schema.sql).
The server runs this file at startup. Save queries you run manually in
[database/sql](database/sql/). The server skips that folder.

The single Node process creates a SQLite database at
`%LOCALAPPDATA%\NannyLog\hours.sqlite` on Windows. Demo mode uses memory.
Run only one server per database. The schema uses UUID strings and canonical
UTC ISO text for SQLite timestamps. A unique partial index allows one open shift.
No schema migrations or cloud services are required.

Today and This Week combine completed and active shifts, updating every second.
Today starts at local midnight and This Week starts Monday at local midnight.
Only hours within each period count. History shows ten completed shifts. CSV includes all shifts
with UTC timestamps and full durations through download time for open shifts.
Edits use local time. Clock-in attribution stays unchanged.

GET /api returns entries and a revision. POST /api accepts JSON with that revision
and an action of in (parent), out (id), edit (id, start, end), delete (id), or undo.
Use null end for active edits. Any intervening write invalidates the revision
(HTTP 409). Tap the trash icon beside Edit to discard an active shift or delete
a completed shift. Confirming removes it from both phones, totals and future CSV
exports. Undo briefly restores the original shift, including its start time.
Undo applies only to the latest clock action or deletion and
expires on server restart. Undoing clock-in removes that newly created shift.
GET /events streams change notifications so other browsers refresh immediately.
The service worker caches only app files. Shared data and writes require the server.

## Verification

Run `npm test` for week boundary and CSV tests. The optional two-session check
uses installed Chrome and Playwright Core in a temporary folder. It starts its
own disposable server and disables live notifications for Ramon to simulate a stale tap.

```powershell
npm install --prefix "$env:TEMP\nannycheck" playwright-core
$env:NODE_PATH = "$env:TEMP\nannycheck\node_modules"
node checks/browser.cjs
```
