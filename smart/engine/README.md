# smart/engine/ — the Museville reference engine

A compact, dependency-free Node implementation of the back-end
contract in `../ENGINE.md`. It exists so the spec is testable: if the
prose and this code ever disagree, one of them is wrong, and the
smoke test is how you find out.

## Files

- `engine.mjs` — the whole engine: character table (verbatim from
  `../../game/index.html`), state creation, turn-packet construction, action
  validation, ledger application (work/pitch/vote/recharge/theft/
  deception/death), the day loop, the page-parity Hour-12
  recharge/rescue window, JSON save/load, and the scripted decision
  adapter.
- `smoke-test.mjs` — runs full days with the scripted adapter and
  asserts the invariants (credits conservation except documented
  mint/burn points, energy bounds, the dead never act, journals
  written, editions produced, save/load round-trip).

## Run it

```bash
node smart/engine/smoke-test.mjs          # 3 days, seed 42
node smart/engine/smoke-test.mjs 15 7     # a full run, seed 7
```

Or drive it yourself:

```js
import { createGame, runDay, makeScriptedDecide, makeRng, saveState } from './smart/engine/engine.mjs';
const rng = makeRng(42);
const state = createGame(42);
await runDay(state, makeScriptedDecide(rng), { rng });
saveState(state, 'museville-state.json');
```

## The adapter interface (wiring real Muse agents)

`runDay(state, decide, opts)` takes one decision function:

```js
async function decide(packet, resident) -> actionResponse
```

- `packet` conforms to `../schemas/turn-packet.schema.json` — it is
  everything the resident may know (ENGINE.md §4.1), and nothing else.
- The return value must conform to
  `../schemas/action-response.schema.json`. The engine validates it;
  an invalid response is re-asked once, then the resident idles the
  hour (ENGINE.md §4.3).

To wire real agents in Muse, the operator Muse implements
`decide` as: serialize the packet → dispatch an isolated subagent
whose system prompt is the resident's filled template
(`../../prompts/resident-template.md` + `../../prompts/characters/<id>.md`)
→ parse the reply as the action response → return it. Kit is wired
the same way once per day, from the engine's newsworthy-event list
(`state.lastEdition.events`) plus crew witness statements
(`../../CREW.md`), returning articles per
`../schemas/gazette-article.schema.json`. See `../BACKEND.md` for the
platform layer this relies on — and the parts that stay a black box.

## The operator driver (step machine, file rendezvous)

`operator-driver.mjs` is the same day loop as `runDay`, re-implemented
as resumable steps (`stepPlanning`, `stepHour`, `stepBedtime`,
`stepPublication`) on top of the engine's exported `buildPacket` /
`validateAction` / `applyAction`, so an external operator — a Muse
session dispatching isolated subagents, which no Node process can
do — can run a day packet by packet:

```bash
node engine/operator-driver.mjs ../runs/<run-id> --seed 42 --days 1
# answers arrive in <run-id>/inbox/response.json as { packetId, response }
```

Run directory: `state.json` (town state, saved atomically at beat
boundaries per ../ENGINE.md §11 — an interrupted beat replays from
its start), `outbox/packet.json` (the pending packet envelope:
packetId, day/beat/hour, resident, attempt, validationError, packet),
`inbox/response.json`, `audit.jsonl` (every packet sent, response
received, and validation outcome — ../BACKEND.md §9), and
`driver-progress.json` (operator bookkeeping: resume cursor, the
RNG draw count of `makeCountedRng` — an output-identical mulberry32
with an explicit counter, so one stream continues across processes —
and the day's accumulated news list).

Validation mirrors `runDay`: an invalid response is re-asked once
with the error noted in the envelope metadata (the packet itself is
re-sent byte-identical), then the resident idles / falls back.

**Kit seam.** Stock `runDay` never calls Kit: its publication beat
records `lastEdition.events` and appends formulaic archive lines.
The driver (default `--kit agent`) surfaces a Kit packet at that
seam — newsworthy events with participant refs, location-matched
crew witness statements, publishable town context (caught counter
only), previous headlines (../ENGINE.md §10.2) — and accepts
`{ articles: [...] }`, each article checked against
`../schemas/gazette-article.schema.json`. Accepted articles become
the edition (archive + `lastEdition.articles`); an unusable response
degrades to the desk fallback (§4.3). `--kit template` reproduces
stock behavior and exists for the differential test.

**Packet extension.** Journal-beat packets gain `ownActionLogToday`
(the resident's own action-log entries for today): ../ENGINE.md §3.3
gives the journal packet the resident's full day including its own
actions, which `buildPacket` does not carry. Nothing else is added;
a fresh agent answers from packet + character sheet alone.

**Tests.** `operator-diff-test.mjs` runs 15 days through both
`runDay` and the driver on one seed and demands deep-identical final
states (seeds 42, 7, 2026 verified). `operator-live-proof.mjs` runs
Day 1 through the files alone with `fake-operator.mjs` answering —
including one deliberately invalid response to prove the retry path
— and asserts the audit trail, the Kit articles in the archive, and
the Day-2 resume cursor.

## Parity notes

- All numbers come from the shipped page (ENGINE.md §12): pitch +2,
  recharge −1/+32, drain 4 or 10–18/day applied as `round(drain/12)`
  hourly, theft 13% / 1–2 credits / catch 32% (55% with Mira or
  Kade), deceptive pitch 14% / exposure 45%, vote ≥ 70%, stay-home
  cap 3, one covert attempt per day. Home visits (Hour 9, caps 2/day
  and 1 hosted) and burglary (Hours 2–9, empty home, 1–2 credits +
  a flavor item, discovery at homecoming, next-day Police Station
  complaint, witness naming 32%/55%, clawback when named) are
  implemented per ENGINE.md §5.2/§8.4 — the scripted adapter files
  the victim's complaint with probability 0.8, and in scripted runs
  burglaries fire often because the burglary fallback triggers
  whenever an evil resident has no co-located theft victim.
- Two deliberate reference-engine choices where agent mode needs a
  stand-in: (1) the day's pitcher is designated by the page's
  weighted lottery (`pitchW`, +0.35 self-interested bonus), and the
  designated pitcher's packet flags it — a real-agent host can
  instead let any resident travel to the Arch and pitch; (2) on law
  days with no resident proposal, the engine tables a placeholder
  proposal so the Hour-11 vote still happens, as the page's
  contentless vote does (ENGINE.md §13 (b)).
- The Hour-12 recharge/rescue window runs page-style (engine-
  resolved, `opts.pageRechargeWindow` can disable it) because the
  page's rescue depends on town-wide energy the residents' packets
  deliberately do not expose. The `recharge` / `help_recharge`
  actions are still validated and applied if an adapter returns them.
