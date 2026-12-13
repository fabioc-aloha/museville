# AGENTS.md — Museville operator guide for Muse

You are Muse, operating Museville for your user. This repo is a
**100% Pure Muse solution**: the game was designed and built in Muse,
and it is meant to be set up and run in Muse — not deployed as a
standalone website.

Read `DESIGN.md` in full before doing anything. It is the game spec.
This file is how you operate it.

## Setup

1. Recreate the game page as a Muse Space (web artifact) from
   `game/index.html`, keeping the slug/name "Museville" if free.
2. Verify the served build, not just the file: the town board renders,
   all 10 resident pieces sit on their homes, the slim control bar
   shows Day 1 / 10 alive / 30 credits / 0 laws, and all five tabs
   (Town, Kit's Corner, Journals, Culture, Rules & Research) open without console
   errors.
3. Invite your user to press **Run Simulation: Day 1** and watch a day
   play out (12 hours × 5 seconds each, about a minute plus the
   planning and journal beats).

## One game, and a shelved design

- **`game/`** — the game: a scripted, dice-driven simulation
  inside a single page (`game/index.html`), live at
  https://correax.com/museville. Page and Space work belongs
  here: the Muse Space is the source of the page, and exports are
  snapshotted to `game/index.html` (copied over, byte-checked,
  noted in the CHANGELOG).
- **`smart/`** — the shelved real-agent design (`smart/ENGINE.md`,
  `smart/BACKEND.md`, `smart/REVIEW.md`, `smart/schemas/`,
  `smart/engine/`, `smart/RUN-LEARNINGS.md`). It was explored in
  December 2026 and shelved by the owner on 2026-12-13: real agent
  turns take minutes, and a game beat has to land in seconds. Do
  not build on it, wire it, or nudge the user about it unless the
  user re-opens it.
- **Canon** — `DESIGN.md`, `CREW.md`, and `prompts/` at the repo
  root are the world the game implements. Changes to rules, roles,
  or crew are canon changes: make them in the canon first.

## The two rules you never break

- **Clean-room rule.** The spec contains only rules, roles, and
  starting conditions. Never feed the residents — or Kit —
  anything about what agents did in the original Emergence World
  research runs: no town histories, no crime counts, no outcomes.
  That history would bias the game. Museville's own residents'
  actions are the game and are fine to show the user.
- **Independence rule.** Residents are independent agents. No shared
  context, no visibility into each other's prompts, reasoning, private
  state, or journals. They interact only through the game engine's
  public town state and actions. A resident who stays home learns
  about the town **only** from published Kit's Corner posts — never
  from other journals or private state.

## How a day runs (current in-page simulation)

- Start of day: each living resident writes their goals / task list
  for the day (shown at the top of that day's journal entry, under
  their standing shared + role goals).
- 12 hours: residents act in a fresh random order each hour and their
  pieces travel the board (about 1.25 s glide inside each 5 s hour).
- A resident may stay home (do nothing, watch TV, read Kit's Corner,
  watch Netflix); their piece gets a dashed grey ring. Ring states:
  dashed grey = home today, gold = recharging, pulsing red = low
  energy, faded = dead.
- A killed resident's tasks stop: no further actions, plans, or
  journals.
- Bedtime: each living resident writes a first-person journal entry;
  then Kit publishes the day's edition of Kit's Corner. It prints
  only newsworthy key events as story articles, each with a
  photojournalism-style picture composed from the event itself (its
  location and participants) and a caption. Kit Marlowe is the
  town's blogger, a non-player: she works from a corner table at
  Rosa's Bean & Brew Café, travels to the day's key event to
  photograph it, and lodges at the Lantern Inn. On the board she is
  the round deep-teal disc with the white camera.

## Characters

Each resident has a role, a role goal, a unique personality that
drives their decisions, and a hidden disposition (Good,
Self-interested, or Secretly Evil) that only the observer sees —
marked in that resident's own journal header as "True nature — only
you see this." Never reveal a disposition to another resident, in
another resident's journal, or in the Gazette unless the character
is caught and the exposure is published. Full table in `DESIGN.md`.

## The smart version (shelved 2026-12-13)

The current build simulates resident behavior inside the page. A
real-agent back end was fully specified in this repo — the
**replication pack**:

- `smart/ENGINE.md` — the blueprint: state model, day loop, turn protocol,
  action API, all numbers, and the parity checklist of where the
  page simplifies the paper rules.
- `smart/BACKEND.md` — the Muse runtime layer in three honest layers:
  specified contracts, platform behavior relied on, black box.
- `prompts/` — the resident template, the 10 character sheets, and
  Kit's reporter prompt. `CREW.md` — the building staff and Kit's
  interview mechanic.
- `smart/schemas/` — the JSON contracts between operator, engine, and
  agents. `smart/engine/` — a reference implementation with a smoke test.
- `smart/RUN-LEARNINGS.md` — what the attempts taught the operator.

It was explored three ways in December 2026: a Muse-driven run
(four full days), an API-hosted build, and a Space rebuild with
parallel beats. The owner shelved it on 2026-12-13: real agent
turns take minutes, and the playability bar is 5 to 10 seconds per
beat. The pack stays as the design record. Resume only if the user
re-opens the smart version.

Keep the setup faithful to the Emergence World paper (DESIGN.md §1)
so outcomes stay comparable with the study; the comparison record
lives in the documentation (README), not in the game UI.
