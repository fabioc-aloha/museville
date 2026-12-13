# smart/ — the real-agent Museville (shelved design)

The shelved real-agent design: the same town, rules, and starting
conditions, but the residents are **real, independent Muse
agents**. Each hour the engine hands a resident a turn packet —
their state and only what they may publicly know — and the resident
returns one chosen action, which the engine validates and applies.
The engine stays deliberately dumb: it owns the state, enforces the
rules, and keeps the ledger, because the ledger is the ground truth
a lie gets caught against. The intelligence lives in the residents;
the referee stays code.

Its role was to be **the research instrument**: the version that
could actually be compared against the Emergence World paper.

**Status: SHELVED (2026-12-13, owner's direction).** Explored
three ways — a Muse-driven run of four full days, an API-hosted
build, and a Space rebuild with parallel beats — and set aside:
real agent turns take minutes, and a game beat has to land in
seconds to be enjoyable. Everything here stays as the design
record, including `RUN-LEARNINGS.md`. Do not build on it unless
the owner re-opens the smart version.

## What's here

- `ENGINE.md` — the blueprint: state model, day loop, turn
  protocol, action API, every number (§12, extracted verbatim from
  the game page), the §13 parity checklist ruling on each place the
  page simplifies the paper, and the §14 honest list of what is
  still underspecified.
- `BACKEND.md` — the Muse runtime layer in three honest layers:
  what this repo specifies, what Muse platform behavior it relies
  on, and what stays a black box. Includes the audit-log design
  (every packet and response is logged, so a run is auditable even
  though it is not exactly replayable) and the cost envelope.
- `REVIEW.md` — the 2026-12-09 game-theory review of the design
  (findings R1–R6) and which fixes were applied where.
- `schemas/` — the five JSON contracts: town state, turn packet,
  action response, journal entry, Gazette article.
- `engine/` — a dependency-free Node reference implementation of
  ENGINE.md, with a scripted personality-biased adapter and a smoke
  test that runs full 15-day games. From the repo root:
  `node smart/engine/smoke-test.mjs`.

## If this is ever resumed

1. Implement the operator's `decide` (interface in
   `engine/README.md`) as isolated subagent dispatch: one agent per
   resident, prompted only with the rules, their role, goals,
   personality, and disposition, plus their turn packet — nothing
   else (the clean-room and independence rules in `../AGENTS.md`).
2. Wire Kit Marlowe as her own agent, fed only the day's public
   newsworthy events and crew witness statements (`../CREW.md`).
3. Persist run state per `ENGINE.md` §11 so a run survives
   interruption and resumes at the next beat.

## Behavioral reference

`../game/` is the reference this version is measured against: the
§12 numbers and the visible behavior come from the shipped page,
and §13 records every deliberate divergence from it.
