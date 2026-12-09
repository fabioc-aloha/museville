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

## Project structure

```text
index.html    The whole game: board, simulation, journals, Gazette.
README.md     This file.
AGENTS.md     The operator guide for Muse: setup, the clean-room and
              independence rules, how a day runs, the agent roadmap.
DESIGN.md     The full game design spec (rules, characters, information
              rules, Gazette editorial rules, roadmap).
CHANGELOG.md  What changed, version by version.
assets/       README banner and the Museville mark.
.github/      Banner brand config (colors, watermarks) for regenerating
              banners in the house style.
```

## Current state and limitations

The simulation currently runs **inside the page**: the residents'
behavior is simulated client-side, state is held in memory only, and a
browser refresh resets the run to Day 1. It does **not** yet dispatch
real independent AI agents.

The roadmap's next step is wiring the Run Day button to real isolated
per-resident Muse agents, with engine-mediated actions and the
journals and Gazette written back from their actual decisions, plus
persisted run state. See DESIGN.md for the full spec and roadmap.

## License / access

Private project repository. Access is granted by the owner.
