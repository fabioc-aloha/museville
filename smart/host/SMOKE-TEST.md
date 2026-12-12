# Host smoke test — local, 2026-12-12

The host package run end to end on this machine, from the **staged
app root** (the exact layout `.github/workflows/deploy-museville-app.yml`
zips: root `package.json` + `prompts/` + `smart/{host,engine,bridge,
api-runner}`), against a **copy** of the `api-test-azure-2` state
(Day 1, Hour 1, phase hours, resume cursor at Hour 2) in a temp runs
dir. `smart/runs/run-1/` and the `api-test-azure-2` originals were
not touched. Azure calls went to the real `oai-museville` resource,
deployment `gpt-5-mini`, via the Muse connector surrogate
(`MUSEVILLE_AZURE_CONNECTOR=custom.azure-openai-museville`) — the
local credential path; the hosted env-key path is the same code with
`AZURE_OPENAI_API_KEY` set.

Config: `PORT=8796`, `GAME_BEAT_MS=2000`, temporary operator token
(generated for the test, kept outside the repo, discarded after).

## Checks

| # | Check | Result |
| --- | --- | --- |
| 1 | Host boots from the staged app root; all relative imports resolve | **PASS** — `host up: port 8796 … day 1 stage hours` |
| 2 | Bridge child process up; `GET /api/status` | **PASS** — `ok:true, day:1, hour:1, phase:"hours", commandsEnabled:true` |
| 3 | Signed `run` command through the bridge API (Bearer token, fresh timestamp + nonce) | **PASS** — HTTP 202, queued |
| 4 | Poller (in-process `pollOnce`) flips intent to running | **PASS** — `operator-intent.json` mode `running` ~1s after the command; ack recorded |
| 5 | Game plays the next beat via gpt-5-mini; state advances | **PASS (mechanics)** — state hour 1 → 2 at ~120s; beat log `hour-2`; 19 API calls, all HTTP 200. **Quality caveat: check 9.** |
| 6 | Signed `pause` command mid-beat: current beat finishes, then the loop idles | **PASS** — pause queued during Hour 3; Hour 3 completed (hour 2 → 3), intent then flipped to `paused`, no new beat started |
| 7 | Idle stability after pause | **PASS** — over a 22s window: state hour 3 → 3, API call count 38 → 38 |
| 8 | Shutdown: SIGTERM to the host | **PASS** — host logged the shutdown, bridge child reaped, port 8796 closed |
| 9 | Resident action validity (the model's replies vs the engine contract) | **FAIL (model quality)** — see below |

## Call and token totals (the two beats played: Hours 2 and 3)

- API calls through the host: **38, all HTTP 200, 0 transport errors**
- Tokens: **141,554 total** — 128,604 prompt / 12,950 completion
- Cost: roughly **$0.06** at gpt-5-mini list prices (estimate; most
  prompt tokens are the repeated resident briefs and are largely
  cache-eligible — the one diagnostic call below showed 3,200 of
  3,304 prompt tokens cached)
- One extra diagnostic call was made directly (not through the
  host) to replay a saved Hour-2 prompt verbatim: 3,744 tokens.

## Check 9 in detail — why most turns idled

Of 20 resident turns across the two beats, **2 produced a valid
action; 18 failed validation twice and idled the hour** (38
validation audit entries: 2 ok, 36 not ok). Error breakdown:

- 26 × `Unknown location: undefined` — the model answered `move`
  with the destination under the wrong argument
- 9 × `Response has no action.` — no parseable action object
- 1 × `Unknown location: sunset_pier` — an invented location key

The verbatim replay of Anchor's Hour-2 prompt shows the shape of
the problem. The reply is clean JSON and a sensible action — with
the destination as a display **name** under `args.location` instead
of a location **key** under `args.to`:

```json
{"action":"move","args":{"location":"Bean & Brew Café"},"speech":"Heading to Bean & Brew to set up for the Hour 4 mediation…"}
```

The engine contract is `move` with `args.to` ∈ {home, arch, hall,
library, police, techhub, square, cafe, shops, gathering, pier}.
The driver's turn note never spells that contract out; the Muse
operator in the smart run bridged the gap implicitly, gpt-5-mini
does not, and the retry (which does carry the validation error)
usually repeated the same shape. Nothing here is a host, bridge, or
engine defect: the pipeline carried every reply faithfully and the
engine rejected what the contract rejects. Candidate fixes, in
order of preference, for a follow-up change (not made here):

1. Spell the per-action argument contract in the API driver's turn
   note (keys, not names, for `move`; the same for `meet.with`,
   `visit.host`, etc.).
2. Raise the hour-beat completion budget (gpt-5-mini spent 384 of
   440 completion tokens on reasoning in the replay; the 9
   no-action replies may include truncated outputs).
3. A stronger deployment for comparison (Sonnet-class) on the same
   harness — the usage and audit files make the comparison exact.

## Bottom line

The hosted package works: commands flow in signed, intent flips,
beats play against the real Azure deployment, pause and shutdown
behave, and every call is accounted in `api-usage.json`. What the
smoke test actually caught is a **prompt-contract gap for small
models**, which is precisely what it was for.

---

# Second run — prompt-contract fix verification, 2026-12-12

Follow-up to check 9. The fix (in `smart/api-runner/api-driver.mjs`,
so the CLI and the host both get it):

- Every hourly turn note now carries an **ACTION CONTRACT** block
  generated at compose time from the engine's own sources: location
  keys from `engine.mjs` `LOCATIONS`, per-action arg names and value
  enums parsed from `smart/schemas/action-response.schema.json`,
  and the actions that schema omits (idle, recharge, order, visit,
  burgle) derived from `validateAction`. Resident ids come from the
  packet's own `publicState`. The block ends with a worked example:
  `{"action":"move","args":{"to":"cafe"}}`. The deploy workflow now
  stages the schema file so the hosted app root carries it.
- Completion budgets raised: planning 800 → **2000**, hourly
  500 → **1200**, journal 700 → **1200** (the diagnostic replay had
  spent 384 of 440 completion tokens on hidden reasoning).
- One-line contracts added to the planning prompt (`submit_plan
  {text, workBase}` / `stay_home {activity}` with the key and
  activity lists) and the journal prompt (`write_journal {text}`).
  Kit's prompt already spelled out its article contract in full.

Setup: same staged app root as run 1 (plus the schema), port 8797,
fresh copy of the `api-test-azure-2` state (Day 1, planning done,
Hour 1 position, resume cursor at Hour 2), temporary operator
token, `GAME_BEAT_MS=2000`, same Azure target
(`oai-museville` / `gpt-5-mini` via the connector surrogate).

## Result

| Check | Result |
| --- | --- |
| Signed `run` accepted; Hour 2 beat plays | **PASS** — 10 calls, all HTTP 200, ~65 s, state hour 1 → 2 |
| **Resident action validity, Hour 2** | **PASS — 10 of 10 turns valid**, 10 validation entries, all ok, **zero retries needed** (run 1: 2 of 20 across two beats) |
| Town actually moved | Residents ended the hour at their work bases and plan targets (Genome/Kade/Blackbox at the Library, Spark/Anvil at the TechHub, Mira/Anchor/Lovely at the Café, Horizon at the Pier, Flora at the Arch) — run 1's `args.location` failure shape is gone |
| Pause | **PARTIAL** — the signed pause was accepted (HTTP 202), but with a 2 s beat gap it was polled only after Hour 3 had already started (pause semantics finish the current beat). To keep the run to the one verified hour, the host was stopped by SIGTERM mid-Hour-3; the state on disk is the Hour 2 boundary, so Hour 3's partial play was discarded by design |
| Shutdown | **PASS** — SIGTERM logged, bridge child reaped, port 8797 closed |

Hour 3's partial record, for completeness: 6 turns completed before
the stop, all 6 valid; 1 first attempt returned "Response has no
action." and its retry succeeded. Not counted toward the verified
hour.

## Call and token totals

- Verified hour (Hour 2): **10 calls, 39,566 tokens** (37,378
  prompt / 2,188 completion), ≈ **$0.014** at gpt-5-mini list prices
- Whole session (incl. the discarded partial Hour 3): 17 calls,
  69,374 tokens, ≈ $0.025
- 429 throttling: none observed this run

## Bottom line

The prompt-contract gap is closed for gpt-5-mini on this evidence:
with the contract spelled out and the completion budget raised, a
full hour of resident turns validated first-try, 10 for 10. The
remaining nit is operational, not contractual: at very short beat
intervals a pause can only take effect after the in-flight beat,
which is the host's documented finish-the-beat semantics.
