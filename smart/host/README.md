# Museville host — the hosted game supervisor

One Node process that runs the whole playable game on a server
(Azure App Service): the web bridge, the operator-intent poller, and
the game loop that actually advances the town through the real
engine, with an Azure OpenAI deployment playing the residents.

## Architecture

```
                        ┌──────────────────── host.mjs ────────────────────┐
 web page ──HTTP───────▶│ bridge (child process: smart/bridge/server.mjs)  │
                        │    serves /api/snapshot (redacted), /api/status, │
                        │    queues signed commands → _bridge/commands.jsonl│
                        │                                                    │
                        │ poller (imported pollOnce, in-process)           │
                        │    commands.jsonl → acks.jsonl + operator-intent │
                        │                                                    │
                        │ game loop (this process)                         │
                        │    intent running → one engine beat per          │
                        │    GAME_BEAT_MS: planning / hour / bedtime /     │
                        │    publication, via smart/engine step functions  │
                        │    resident decisions: smart/api-runner          │
                        │    createApiRuntime → azure-call.py → Azure      │
                        │    OpenAI deployment (gpt-5-mini default)        │
                        └────────────────────────────────────────────────────┘
```

Why this composition:

- **Bridge as a child process.** `smart/bridge/server.mjs` is
  standalone-only: it reads env and calls `listen()` at module load
  and exports nothing. The host spawns it with the env it needs and
  restarts it if it dies (up to 5 restarts, then the host exits so
  the platform restarts the whole app).
- **Poller imported.** `smart/bridge/operator-poll.mjs` exports
  `pollOnce()`; the host sets its env paths first, then imports it
  and calls it every loop iteration. Exactly-once processing, acks,
  and intent semantics are the poller's own, unchanged.
- **No forked game logic.** Beats run through
  `smart/engine/operator-driver.mjs`'s `stepPlanning / stepHour /
  stepBedtime / stepPublication` with `makeCtx`, exactly as the
  operator-driver CLI drives them, including the resume cursor in
  `driver-progress.json`. Decisions come from
  `smart/api-runner/api-driver.mjs`'s exported `createApiRuntime`
  (the same prompt composition, validation retry, and 429 pacing the
  local API tests used). Kit runs in `agent` mode through the same
  runtime; an unusable Kit reply degrades to the engine's desk
  fallback, as designed.

## Intent semantics

The web page sends signed commands (`run` / `pause` / `reset`) to
the bridge; the bridge only queues them. The poller turns the latest
command into intent in `_bridge/operator-intent.json`, and the host
acts on it:

- **running** — play one beat, rest `GAME_BEAT_MS`, repeat. Days
  roll into each other; at Day 15 publication the game is complete
  and the loop idles until a reset.
- **paused** — the current beat (if one is mid-flight) finishes and
  saves; no new beat starts. The bridge keeps serving the board.
- **reset-requested** — the host archives `runs/current/` to
  `runs/archive-<timestamp>/` (timestamp from the reset command),
  deals a fresh game whose seed derives from that same timestamp,
  and rewrites intent to **paused** (with a `handledBy: "host"`
  note). A reset never auto-runs the new town; someone presses Run.

## State layout

Under `MUSEVILLE_RUNS_DIR` (default `<app root>/runs`; on App
Service set it to `/home/museville-runs` so state survives
redeploys — see AZURE-APP-STEPS.md):

```
runs/
  current/            state.json, driver-progress.json, audit.jsonl,
                      api-usage.json (cumulative call/token record),
                      prompts/ (every prompt the model was sent)
  archive-<stamp>/    previous runs, kept by reset
  _bridge/            commands.jsonl, acks.jsonl,
                      operator-intent.json, poll-state.json,
                      audit.log, nonces.json
```

The bridge serves its snapshot from `runs/current/state.json`
(`MUSEVILLE_STATE` is wired to it), read fresh per request, so the
page follows each saved beat. During a reset there is a brief
window where the state file is being replaced and the snapshot can
return 500; the next beat restores it.

## Environment

| Var | Default | Meaning |
| --- | --- | --- |
| `PORT` | `8787` | Listen port (App Service sets this). |
| `MUSEVILLE_RUNS_DIR` | `<app root>/runs` | Run state root (layout above). |
| `MUSEVILLE_OPERATOR_TOKEN` | *(unset)* | Bridge command token. Unset = commands disabled, town stays paused. Lives only in app settings. |
| `MUSEVILLE_CORS_ORIGINS` | `https://correax.com` | Web origins allowed to call the API. |
| `GAME_BEAT_MS` | `20000` | Rest between beats while running. |
| `GAME_SEED` | `2027` | Seed for the very first game only. |
| `MUSEVILLE_AZURE_HOST` | `oai-museville.openai.azure.com` | Azure OpenAI resource host. |
| `AZURE_OPENAI_DEPLOYMENT` | `gpt-5-mini` | Deployment that plays the residents. |
| `AZURE_OPENAI_API_KEY` | *(unset)* | Hosted key mode: azure-call.py sends this as the `api-key` header. Never logged. |
| `MUSEVILLE_AZURE_CONNECTOR` | *(unset)* | Local fallback: when no env key is set, azure-call.py uses this Muse connector's surrogate (local smoke tests). |

## Run it locally

```bash
cd smart/host
MUSEVILLE_OPERATOR_TOKEN='<a long random secret>' node host.mjs
# board + API on http://localhost:8787/  (bridge serves its client)
```

## Teardown

- Stop the process (SIGTERM/SIGINT): the host kills its bridge
  child and exits. State on disk is always the last completed beat;
  a restart resumes from `driver-progress.json`.
- On App Service: stop or delete the web app (`app-museville`) to
  stop all spend on hosting; delete `runs/` (or `/home/museville-runs`)
  to erase town state. The Azure OpenAI resource is separate and
  unaffected.
- Kill switch for commands only: the bridge's own switch still
  applies (`MUSEVILLE_KILLED` env or a `KILLED` file) — commands
  return 503 while the board stays readable.

See `AZURE-APP-STEPS.md` for the one-time Azure setup and
`SMOKE-TEST.md` for the local end-to-end verification record.
