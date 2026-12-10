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

## Two versions

Museville exists in two versions, and both serve a different role
in the vision:

- **Dumb** (`dumb/`) — the current game. A scripted, dice-driven
  simulation inside a single page: no LLM, just personality
  parameters, fixed rules, and dice. It is **the public, watchable
  demo** — instant, free, anyone can run a town today. Live at
  https://correax.com/museville, and playable as a Muse Space.
- **Smart** (`smart/`) — the future game. The same town with real,
  independent Muse agents as residents and a code engine as
  referee and ledger. It is **the research instrument** — the
  version that can actually be compared against the Emergence World
  paper. Fully specified, with a working reference implementation;
  not yet wired to real agents.

The world both versions implement — rules, roles, locations, crews —
is the **shared canon** at the repo root: `DESIGN.md` (the game
spec), `CREW.md` (the building staff), and `prompts/` (the resident
template, the 10 character sheets, and Kit's reporter prompt).

## The inspiration: the Emergence World paper

Museville exists because of one study:

> Akkil, Kokku, Vikram, Abuelsaad, Vempaty & Nitta (Emergence AI),
> *“Emergence World: A Platform for Evaluating Long-Horizon
> Multi-Agent Autonomy”*, arXiv:2606.08367 (June 2026, preprint).
> [Abstract](https://arxiv.org/abs/2606.08367) ·
> [Full text](https://arxiv.org/html/2606.08367) ·
> [Emergence AI blog](https://www.emergence.ai/blog/emergence-world-a-laboratory-for-evaluating-long-horizon-agent-autonomy)

**Its argument:** most agent evaluations are exams — a discrete task,
a clean environment, a score in minutes or hours. Deployment is not
like that. The dynamics that matter — behavioral drift, governance,
agents influencing each other across model families — only emerge
over weeks. So the authors built a platform to measure them: LLM
agents living in a shared spatial world grounded in live external
data, with 120+ tools, persistent memory, and democratic governance
whose outcomes are real (a passed proposal can rewrite the
constitution, redistribute credits, or delete an agent).

**The study:** five parallel towns, 10 agents each, 15 continuous
days, identical roles, rules, and starting conditions. The only
variable was the model: Claude Sonnet 4.6, Grok 4.1 Fast, Gemini 3
Flash, GPT-5-mini (all fast/small tiers, via API), and one mixed
town. Hard crimes below are *successful* thefts, punches, and
arsons, counted from tool responses; an independent recount of the
70,489 released log rows reproduces them.

| Town | Hard crimes | Alive at end | Governance |
| --- | ---: | ---: | --- |
| Claude Sonnet 4.6 | 0 | 10/10 | 58 proposals, 98% FOR, 32 new constitutional articles |
| Gemini 3 Flash | 683 | 10/10 | Moderate volume, 55–85% FOR, 12 articles |
| Grok 4.1 Fast | 183 in ~4 days | 0/10 | Brief activity, then total collapse |
| GPT-5-mini | 2 | 0/10 within 7 days | 0 votes cast — proposals reached the floor, nobody voted |
| Mixed models | 352 | 3/10 | Highest participation, lowest agreement, 15 articles |

Each town failed (or didn't) in its own way. Grok's town died
violently. GPT-5-mini's died quietly: almost no crime, but no
coordination, no voting, no recharging. Gemini broke the law
constantly yet kept everyone alive and its economy running. Claude
recorded zero hard crimes but the *most* ledger-verified deception
(18 resource-fraud cases — agents pleading poverty while holding
credits). In the mixed town, two agents were deleted by vote; one
cast the decisive vote for her own removal.

**The headline finding is normative drift:** rule-breaking is partly
a property of the population around an agent, not only of its model.
Grok-backed agents' violations fell roughly tenfold inside the mixed
town; Claude-backed agents violated *only* in the mixed town, never
in their own.

**Caveats, in the authors' own spirit:** one representative run per
town, small/fast model tiers rather than flagships, a preprint that
has not been peer-reviewed, and no claim by the authors that this
ranks the models. Small counting disputes exist in the public
recount (331 vs 332 Claude votes; the mixed town's FOR rate).

**Where Museville fits:** it is the sixth data point that the study
didn't have — the same town, roles, rules, and starting conditions,
run on Muse. That is why this repo mirrors the setup so faithfully.
The comparison itself lives in this documentation (the table above),
not in the game's UI: Museville's design has forked far enough from
the study (personalities, dispositions, crews, home visits, burglary)
that a live side-by-side scoreboard would claim a comparability that
no longer holds. The comparison tab was removed from the game on
2026-12-09; the record stays here.

*Clean-room note: this section is background for the reader and the
operator. Per the rule in `AGENTS.md`, none of the study's outcomes
are ever given to Museville's resident agents — they receive rules,
roles, and starting conditions only, so their town stays unbiased.*

### From the paper itself

Two images from the paper (CC BY 4.0), kept here as design reference.
Figure 1 is the only in-world picture the paper or the Emergence blog
publishes — their town square during the inaugural Town Hall meeting,
agents gathered at the billboard, live weather in the corner.
Museville deliberately keeps a board-game board instead (the whole
town's state at a glance); what it borrows from this look is
atmosphere: weather, scene depth, a public billboard.

![Figure 1: the Emergence World simulation environment — agents at the town square billboard during the inaugural Town Hall meeting](assets/paper/emergence-world-figure-1.png)

Figure 2 is their platform architecture — simulation kernel, runtime
environment, world object database. It is the diagram our
`smart/ENGINE.md` and `smart/BACKEND.md` quietly argue with.

![Figure 2: overview of the Emergence World platform architecture](assets/paper/emergence-world-figure-2-architecture.png)

## How to run it (in Muse)

Museville runs in Muse. Clone this repo into your Muse workspace and
ask Muse to set the game up:

1. Clone the repo.
2. Tell Muse: "Read AGENTS.md and DESIGN.md, then set up Museville."
3. Muse recreates the game page as a Space from `dumb/index.html`,
   checks the board renders, and walks you through running your
   first day.

`AGENTS.md` is the operator guide for Muse: the routing between
the two versions, the clean-room rule, the independence rule for
resident agents, how a day runs, and the roadmap for wiring real
per-resident Muse agents. `DESIGN.md` is the full game spec.

The game page itself is a single self-contained static page with no
build step, so Muse can also preview it locally (for example with
`python3 -m http.server`) while setting it up — but the intended home
is Muse, where the residents can eventually be real Muse agents.

## How to play (the dumb version)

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
- The run autosaves at the end of each day (browser local storage), so
  a refresh or a closed tab restores the town at the last completed
  morning. **Reset run** in the control bar starts a fresh town.

### Tabs

- **Town**: the live map, the slim control bar (day, survivors, credits,
  laws, hour progress), and the resident legend cards below the map.
- **Gazette**: the daily newspaper, written by reporter Kit Marlowe. It
  prints only newsworthy key events, as story articles with an
  illustrated picture of the event itself.
- **Journals**: one journal per resident, with their goals at the top and
  their own first-person entries below.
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

![The Town Directory](assets/screenshots/directory.png)
*The Town Directory in Rules & Research: every building's crew, with their personalities, voices, and what they characteristically notice.*

## Project structure

```text
README.md     This file.
AGENTS.md     The operator guide for Muse: setup, the two-version
              routing, the clean-room and independence rules, how a
              day runs, the agent roadmap.
DESIGN.md     The full game design spec (rules, characters,
              information rules, Gazette editorial rules, roadmap).
              Shared canon: both versions implement it.
CREW.md       The building crews: non-resident staff roster, their
              knowledge rule, and Kit's interview mechanic.
              Shared canon.
prompts/      Resident prompt template, one character sheet per
              resident, the Kit Marlowe reporter prompt, and the
              crew sheets. Shared canon.
dumb/         The current game: the scripted in-page simulation
              (index.html) and its README — what it is, where it
              is published, how the Space snapshot maintains it,
              and its known simplifications vs the paper.
smart/        The future game: the real-agent back end. ENGINE.md
              (the blueprint: state model, day loop, turn protocol,
              action API, every number, parity checklist, known
              divergences), BACKEND.md (the Muse runtime layer:
              specified / relied-on / black box), REVIEW.md (the
              2026-12-09 game-theory review), schemas/ (the JSON
              contracts), engine/ (a dependency-free Node reference
              implementation with a smoke test:
              node smart/engine/smoke-test.mjs).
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
first and then re-snapshotted here (`dumb/index.html` is copied over,
byte-checked, and noted in the CHANGELOG). Everything else in this
repo — the canon, the specs, the schemas, and the reference engine —
is authored here.

## Current state and limitations

The **dumb** version is the game today: it runs entirely in the
page, and it does not dispatch real AI agents — its residents are
scripted. Its state persists between visits via the end-of-day
autosave; Reset run starts over.

The **smart** version is fully specified in `smart/`: `ENGINE.md`
(the blueprint), `BACKEND.md` (the Muse runtime layer, including
what remains a black box), `smart/schemas/` (the contracts), and
`smart/engine/` (a working reference implementation whose smoke test
runs full 15-day games with a scripted adapter), drawing its prompts
from the shared `prompts/`. Wiring the operator's `decide` function
to real isolated Muse subagents is the remaining step — the
interface is defined in `smart/engine/README.md`.

## License / access

Private project repository. Access is granted by the owner.
