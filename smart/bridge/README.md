# Museville web bridge

A zero-dependency Node HTTP server that puts the playable web version of
Museville on top of the **real smart-town engine state** — not a page
with preloaded or scripted days. The board the page renders is whatever
the engine's state file says right now, projected through a strict
redaction filter. When the operator Muse advances the town, the state
file changes and the page follows.

```
web client ──GET /api/snapshot──▶ bridge ──reads──▶ runs/run-1/state.json
     │                             (redacted projection, project-snapshot.mjs)
     └──POST /api/command──▶ bridge ──appends──▶ commands.jsonl
                                                        │ polled by
                                                        ▼
                                              operator-poll.mjs (acks +
                                              intent) → operator Muse
                                              (the only component that
                                              moves the town)
```

## Run it

```bash
cd smart/bridge
MUSEVILLE_OPERATOR_TOKEN='<a long random secret>' node server.mjs
# then open http://localhost:8787/
```

| Env var | Default | Meaning |
| --- | --- | --- |
| `PORT` | `8787` | Listen port. `0` picks an ephemeral port (used by the tests). |
| `MUSEVILLE_STATE` | `../runs/run-1/state.json` | Engine state file to project. Read fresh on every request. |
| `MUSEVILLE_OPERATOR_TOKEN` | *(unset)* | Bearer token for `POST /api/command`. If unset, the server still serves the read routes but **command handling is disabled** (commands return 503). The token is never generated, stored, or logged by the server. |
| `MUSEVILLE_AUDIT` | `./audit.log` | Append-only audit log for command attempts. |
| `MUSEVILLE_COMMANDS` | `./commands.jsonl` | The operator command queue. |
| `MUSEVILLE_NONCES` | `./nonces.json` | File backing for the used-nonce store. |
| `MUSEVILLE_INTENT` | `./operator-intent.json` | Latest operator intent, written by `operator-poll.mjs`, read by `GET /api/commands/status`. |
| `MUSEVILLE_POLL_STATE` | `./poll-state.json` | Poller's persisted byte offset into the commands file (poller only). |
| `MUSEVILLE_ACKS` | `./acks.jsonl` | Poller's acknowledgements, one line per processed command (poller only). |
| `MUSEVILLE_KILLED` | *(unset)* | If set to anything, the kill switch is on. |
| `MUSEVILLE_CORS_ORIGINS` | *(unset)* | Comma-separated web origins allowed to call the API cross-origin (e.g. `https://correax.com`). Off when unset: only same-origin pages (the bundled client) can use the API. The operator token still gates every command; CORS only decides which web origins may ask. |

Kill switch: set `MUSEVILLE_KILLED`, or create a file named `KILLED` in
this folder (or the server's working directory). While it is on, every
command returns **503**. Read routes keep working.

## Routes

- `GET /api/snapshot` — the redacted public projection: day, hour, phase,
  credits in circulation, counters, residents (**name, role, location,
  energy, credits, alive — nothing else**), laws (text and vote counts),
  today's public events, and the published Kit's Corner archive.
- `GET /api/status` — bridge health, run day/hour/phase, and the state
  file's modification time as `snapshotTimestamp` (the client watches it
  to know the town has advanced).
- `GET /api/blog` — published Kit's Corner editions only.
- `POST /api/command` — operator-only command queue (below).
- `GET /api/commands/status` — read-only queue status for the web
  client: `{queued, lastCommand: {command, receivedAt} | null, intent}`.
  No auth: it exposes only the count of queued commands, the last
  command's name and arrival time, and the operator poller's latest
  intent (projected to `mode`, `command`, `commandTime`, `timestamp`,
  `acknowledgedAt`). No token material and no nonces ever appear in it,
  even though the intent file on disk records the command's nonce.
- `GET /…` — the static web client in `./public/`.

All API responses carry `Cache-Control: no-store`.

## The security model, in plain words

**The public never sees the real state file.** The state file contains
private material — journals, plans, hidden dispositions' working fields,
unresolved covert actions, private observations. The only thing the
server ever serves is the output of `project-snapshot.mjs`, a pure
function that builds a brand-new object out of an explicit allowlist of
public fields. Private fields are not filtered out of the output; they
are never copied into it. `test-bridge.mjs` proves this with a deep key
scan of everything the API returns.

**Commands are queued, never executed.** The server has no game code and
cannot move a resident, mint a credit, or advance a day. An accepted
command becomes one JSON line in `commands.jsonl`. Only the operator
Muse — the session that runs the engine — acts on it. A compromised
bridge can therefore spam the queue, but it cannot touch the town.

**Every command must prove it is fresh and from the operator:**

- `Authorization: Bearer <token>` — compared against
  `MUSEVILLE_OPERATOR_TOKEN` from the server's environment. Wrong or
  missing token: **401**.
- `timestamp` — epoch ms (or s). Older than 120 seconds (or too far in
  the future): **400**. This bounds how long a captured request stays
  useful.
- `nonce` — a random single-use string. Reused nonces: **409**. Used
  nonces are kept in memory **and** persisted to `nonces.json`, so a
  restart does not reopen the replay window.
- Body must be valid JSON with `command` one of `run`, `pause`,
  `reset`: anything else is **400**.
- Rate limit: at most **10 command attempts per minute** per IP and per
  token; beyond that, **429**.

**Abuse detection.** Failed authentications are counted per IP. Five
failures inside ten minutes write an `ABUSE_ALERT` line to the audit
log and block that IP for ten minutes (**429**). Every command attempt —
accepted, rejected, rate-limited, blocked, or killed — appends one JSON
line to the audit log with the time, IP, command, outcome, and reason,
so probing is visible after the fact.

**Kill switch.** One file or one env var stops all commands with
**503** while leaving the public board readable — the way to freeze
operator control without taking the town's window down.

**The web client** asks for the operator token once and keeps it only
in the tab's `sessionStorage` (gone when the tab closes, never in
`localStorage`, never baked into the page). Each command it sends
carries a fresh `crypto.getRandomValues` nonce and the current
timestamp, and the page says plainly whether the command was queued or
rejected — and that a queued command does not move the town until the
operator picks it up.

## How the operator Muse polls the queue

The operator side (the Muse session running the town) polls
`commands.jsonl` — the Muse side only ever makes outbound
connections; nothing connects into it. The mechanical half of that
polling is `operator-poll.mjs`:

```bash
node operator-poll.mjs              # one pass, then exit
node operator-poll.mjs --watch      # keep polling every 5s (--interval <ms> to change)
```

Each pass:

1. Reads the byte offset persisted in `poll-state.json`
   (`MUSEVILLE_POLL_STATE`) and reads only complete new lines past it
   in `commands.jsonl`. Each line is `{time, command, nonce, sourceIp}`.
   Because the offset is persisted, a command is processed **exactly
   once** across passes and restarts.
2. Appends one acknowledgement line per command to `acks.jsonl`
   (`MUSEVILLE_ACKS`): `{time, command, nonce, id, commandTime,
   sourceIp}`.
3. Rewrites `operator-intent.json` (`MUSEVILLE_INTENT`) with the
   latest command's intent: `run` → `{mode: "running"}`,
   `pause` → `{mode: "paused"}`, `reset` →
   `{mode: "reset-requested"}`, plus the command, its nonce/id, and
   timestamps.

The poller **never executes game actions, never touches the run
directory, and never deletes or rewrites commands.** A `reset` is
recorded as intent only — actually resetting a run is a human/operator
decision made outside this script. Acting on intent is the operator
session's own step: `running` = advance the town through the engine
and save state, `paused` = stop advancing until a `run` arrives,
`reset-requested` = wait for the operator's explicit go.

The acknowledgement flow back to the web page: the client, after a
command is accepted, polls `GET /api/commands/status` every 5 seconds
for up to 60 seconds. Until the poller has processed the command, the
page says the command is **still queued** (with the queue count). Once
the intent file's latest command matches, the page says
**acknowledged by the operator poller** and names the intent mode.
Neither state claims the town moved: the town advances only when the
operator acts, at which point the state file's new mtime shows up in
`/api/status` as `snapshotTimestamp`, the client's 15-second status
poll sees it change, and the board re-renders from `/api/snapshot`.

Duplicate delivery cannot happen from the bridge side (a nonce is
accepted exactly once), and a command the operator has already handled
is never re-queued.

## The hosted web page (correax.com/museville-live)

The bridge's bundled client (`./public/`) is the same-origin test page.
The page Fabio opens lives in the correax-web repo at
`sites/contact/public/museville-live/index.html` (deployed with the
contact site to `https://correax.com/museville-live/`). It is the same
client with exactly one configuration point, marked `CONFIG` at the top
of its script:

```js
const API_BASE = "";   // "" = same origin; otherwise the bridge's public origin, no trailing slash
```

The page bundles no town state: every render is a fetch from
`API_BASE + /api/snapshot`, and if the API is unreachable the page shows
an error instead of a town. Because the hosted page is cross-origin to
the bridge, the bridge must be started with its origin allowlisted:

```bash
MUSEVILLE_CORS_ORIGINS='https://correax.com' MUSEVILLE_OPERATOR_TOKEN='…' node server.mjs
```

Non-allowlisted origins receive no CORS headers; allowlisted origins get
preflight (`OPTIONS`) support for `GET`/`POST` with the `Authorization`
header.

**Deployment status (2026-12-12): wired and verified locally, not yet
publicly hosted.** The static page deploys through the normal
correax-web path (delta push + `deploy-contact-production.yml`
dispatch). The bridge itself still needs a public host next to the run
state: this VM has no `az` CLI or Azure session, Tailscale here is a
client-only connector that hosts nothing, and the contact SWA workflow
deploys static content only (`api_location: ''`). The remaining step is
Fabio's hosting decision (a paid Azure resource, or approving another
exposure route); once the bridge has a public origin, set `API_BASE` to
it, push the page, dispatch the workflow, and verify the live bytes.

## Tests

```bash
node test-bridge.mjs   # 19 checks: the server contract
node test-poller.mjs   # 15 checks: the poller + /api/commands/status
```

Both start the server on an ephemeral port against a **copy** of the
run-1 state in a temp folder (the live run is never touched).
`test-bridge.mjs` asserts: snapshot redaction (deep key scan),
resident field allowlist, blog = published editions only, 401 without
a token, 202 + queue entry with a token and fresh nonce, 409 on nonce
replay, 400 on a stale timestamp, 400 on unknown command and malformed
JSON, audit lines for the attempts, the client page carrying no
bundled town data, and 503 under the kill switch (with recovery after
it is removed). `test-poller.mjs` queues commands through the real API
and runs the poller as a separate process per pass, asserting:
exactly-once processing across two passes (offset persistence), one
ack line per command, the intent file following the last command
(run → running, pause → paused, reset → reset-requested), the
`/api/commands/status` shape and counts with no nonce/token material,
and that a reset leaves a sentinel file beside the temp state (and
the state copy itself) byte-for-byte untouched.
