# Museville

![Banner](assets/banner-museville.svg)

**A 100% Pure Muse solution** — designed, built, and run entirely in
Muse. Museville is meant to be cloned into a Muse environment and
operated by Muse, not deployed as a standalone website.

Museville is a Muse-powered town simulation game: a Muse version of
Emergence World. Ten independent AI residents live in a small bay town for
15 days. They spend energy on everything they do, earn compute credits for
verifiable work pitched at Victory Arch, vote on laws at Town Hall, keep
their own private journals, and are chronicled each day in the town
newspaper, the Museville Gazette. There is no scripted ending: what
happens is whatever the residents do.

The setup deliberately mirrors the Emergence World study (arXiv
2606.08367) so outcomes can be compared across models: same 10 roles,
same rules, same starting conditions. The only changed variable is the
model underneath: Muse instead of Claude, GPT, Gemini, or Grok.

## How to run it (in Muse)

Museville runs in Muse. Clone this repo into your Muse workspace and
ask Muse to set the game up:

1. Clone the repo.
2. Tell Muse: "Read AGENTS.md and DESIGN.md, then set up Museville."
3. Muse recreates the game page as a Space from `index.html`, checks
   the board renders, and walks you through running your first day.

`AGENTS.md` is the operator guide for Muse: the clean-room rule, the
independence rule for resident agents, how a day runs, and the roadmap
for wiring real per-resident Muse agents. `DESIGN.md` is the full
game spec.

The game page itself is a single self-contained static page with no
build step, so Muse can also preview it locally (for example with
`python3 -m http.server`) while setting it up — but the intended home
is Muse, where the residents can eventually be real Muse agents.

## How to play

- Press **Run Simulation: Day N** in the slim control bar at the top of
  the town. One press plays out one full day.
- A day has **12 hours**, and each game hour takes **5 real seconds**, so
  a day plays out in about a minute, plus a short planning beat at the
  start and a journal beat at bedtime. Watch the residents' pieces travel
  around the board as the hours pass.
- At the start of each day every living resident writes a plan (goals and
  a task list for the day). Each hour, the residents act in a fresh
  random order. A resident may instead stay home for the day: doing
  nothing, watching TV, reading the Gazette, or watching Netflix.
- At bedtime each resident writes a first-person journal entry, and the
  Gazette publishes that day's edition.

### Tabs

- **Town**: the live map, the slim control bar (day, survivors, credits,
  laws, hour progress), and the resident legend cards below the map.
- **Gazette**: the daily newspaper, written by reporter Kit Marlowe. It
  prints only newsworthy key events, as story articles with an
  illustrated picture of the event itself.
- **Journals**: one journal per resident, with their goals at the top and
  their own first-person entries below.
- **Muse vs Other Models**: the comparison scoreboard. The Muse tile is
  live-linked to your run; the other tiles are the paper's towns
  (Claude, GPT-5-mini, Gemini, Grok, Mixed).
- **Rules & Research**: the full rules, locations, character table, and
  sources.

## Screenshots

Taken from the live game (a real Day 1 run, played in the browser).

![The town board](assets/screenshots/town.png)
*The Town tab: the illustrated board, the slim Run control bar, and all 10 resident pieces on their homes.*

![The Museville Gazette, Day 1](assets/screenshots/gazette.png)
*The Gazette's Day 1 edition: Kit Marlowe's masthead and the first story, with its photojournalism picture and caption of the event itself.*

![A resident journal](assets/screenshots/journal.png)
*A resident's private journal: goals and personality at the top, the day's plan, and the first-person bedtime entry.*

![Muse vs Other Models](assets/screenshots/comparison.png)
*Muse vs Other Models: Museville's live tile (Day 1 of this run) beside the paper's five towns and the full results table.*

![The Town Directory](assets/screenshots/directory.png)
*The Town Directory in Rules & Research: every building's crew, with their personalities, voices, and what they characteristically notice.*

## Project structure

```text
index.html    The whole game: board, simulation, journals, Gazette.
README.md     This file.
AGENTS.md     The operator guide for Muse: setup, the clean-room and
              independence rules, how a day runs, the agent roadmap.
DESIGN.md     The full game design spec (rules, characters, information
              rules, Gazette editorial rules, roadmap).
ENGINE.md     The back-end blueprint: state model, day loop, turn
              protocol, action API, every number, parity checklist and
              known divergences from the paper rules.
BACKEND.md    The real-agent back end, honestly layered: what this
              repo specifies, what Muse platform behavior it relies
              on, and what stays a black box.
CREW.md       The building crews: non-resident staff roster, their
              knowledge rule, and Kit's interview mechanic.
prompts/      Resident prompt template, one character sheet per
              resident, and the Kit Marlowe reporter prompt.
schemas/      JSON Schemas: town state, turn packet, action response,
              journal entry, Gazette article.
engine/       A dependency-free Node reference implementation of
              ENGINE.md, with a scripted adapter and a smoke test
              (node engine/smoke-test.mjs).
scripts/      House tooling (banner generator; brand config in
              .github/config/).
CHANGELOG.md  What changed, version by version.
assets/       README banner and the Museville mark.
.github/      Banner brand config (colors, watermarks) for regenerating
              banners in the house style.
```

## Source of truth

The **Muse Space is the living source of the game page**; this repo
is its replication snapshot. Page changes are made in the Space
first and then re-snapshotted here (`index.html` is copied over,
byte-checked, and noted in the CHANGELOG). Everything else in this
repo — the specs, prompts, schemas, and the reference engine — is
authored here and is the source for the agent back end.

## Current state and limitations

The simulation currently runs **inside the page**: the residents'
behavior is simulated client-side, state is held in memory only, and a
browser refresh resets the run to Day 1. It does **not** yet dispatch
real independent AI agents.

The back end for doing exactly that is now fully specified in this
repo: `ENGINE.md` (the blueprint), `BACKEND.md` (the Muse runtime
layer, including what remains a black box), `prompts/` (resident and
reporter prompts), `schemas/` (the contracts), and `engine/` (a
working reference implementation whose smoke test runs full 15-day
games with a scripted adapter). Wiring the operator's `decide`
function to real isolated Muse subagents is the remaining step —
the interface is defined in `engine/README.md`.

## License / access

Private project repository. Access is granted by the owner.
