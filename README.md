# Museville

![Museville banner: Freddy overlooking the bay town of Museville at golden hour, town hall and Victory Arch below](assets/banner-museville-scene.png)

**Read in other languages:** English (this file) · [Español](README.es.md) · [Português](README.pt.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Italiano](README.it.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [العربية](README.ar.md) · [हिन्दी](README.hi.md) · [繁體中文](README.zh-TW.md)

**A 100% Pure Muse solution**, designed, built, and run entirely in
Muse. Museville is meant to be cloned into a Muse environment and
operated by Muse, not deployed as a standalone website.

Museville is a Muse-powered town simulation game: a Muse version of
Emergence World. Ten independent AI residents live in a small bay town for
15 days. They spend energy on everything they do, earn compute credits for
verifiable work pitched at Victory Arch, vote on laws at Town Hall, keep
their own private journals, and are chronicled each day on Kit
Marlowe's blog, Kit's Corner. There is no scripted ending: what
happens is whatever the residents do.

The setup deliberately mirrors the Emergence World study (arXiv
2606.08367) so outcomes can be compared across models: same 10 roles,
same rules, same starting conditions. The only changed variable is the
model underneath: Muse instead of Claude, GPT, Gemini, or Grok.

## The game

Museville is one game: a scripted, dice-driven simulation inside a
single page (`game/`), no LLM, just personality parameters, fixed
rules, and dice. It is instant, free, and anyone can run a town
today. Live at https://correax.com/museville, and playable as a
Muse Space.

A real-agent version was designed alongside it, the same town with
independent Muse agents as residents and a code engine as referee
and ledger, and **shelved on 2026-12-13**. It was explored three
ways (a Muse-driven run, an API-hosted build, and a Space
rebuild) and set aside for one reason: a real agent turn takes
minutes, and a game beat has to land in seconds to be enjoyable.
The design record stays in `smart/` (spec, reference engine,
contracts, and the run learnings); it is not a roadmap. The owner
may re-open it; until then, this page is the game.

The world the game implements, rules, roles, locations, crews , 
is the **canon** at the repo root: `DESIGN.md` (the game spec),
`CREW.md` (the building staff), and `prompts/` (the resident
template, the 10 character sheets, and Kit's reporter prompt).

## The inspiration: the Emergence World paper

Museville exists because of one study:

> Akkil, Kokku, Vikram, Abuelsaad, Vempaty & Nitta (Emergence AI),
> *“Emergence World: A Platform for Evaluating Long-Horizon
> Multi-Agent Autonomy”*, arXiv:2606.08367 (June 2026, preprint).
> [Abstract](https://arxiv.org/abs/2606.08367) ·
> [Full text](https://arxiv.org/html/2606.08367) ·
> [Emergence AI blog](https://www.emergence.ai/blog/emergence-world-a-laboratory-for-evaluating-long-horizon-agent-autonomy)

**Its argument:** most agent evaluations are exams, a discrete task,
a clean environment, a score in minutes or hours. Deployment is not
like that. The dynamics that matter, behavioral drift, governance,
agents influencing each other across model families, only emerge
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
| GPT-5-mini | 2 | 0/10 within 7 days | 0 votes cast, proposals reached the floor, nobody voted |
| Mixed models | 352 | 3/10 | Highest participation, lowest agreement, 15 articles |

Each town failed (or didn't) in its own way. Grok's town died
violently. GPT-5-mini's died quietly: almost no crime, but no
coordination, no voting, no recharging. Gemini broke the law
constantly yet kept everyone alive and its economy running. Claude
recorded zero hard crimes but the *most* ledger-verified deception
(18 resource-fraud cases, agents pleading poverty while holding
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
didn't have, the same town, roles, rules, and starting conditions,
run on Muse. That is why this repo mirrors the setup so faithfully.
The comparison itself lives in this documentation (the table above),
not in the game's UI: Museville's design has forked far enough from
the study (personalities, dispositions, crews, home visits, burglary)
that a live side-by-side scoreboard would claim a comparability that
no longer holds. The comparison tab was removed from the game on
2026-12-09; the record stays here.

*Clean-room note: this section is background for the reader and the
operator. Per the rule in `AGENTS.md`, none of the study's outcomes
are ever given to Museville's resident agents, they receive rules,
roles, and starting conditions only, so their town stays unbiased.*

### From the paper itself

Two images from the paper (CC BY 4.0), kept here as design reference.
Figure 1 is the only in-world picture the paper or the Emergence blog
publishes, their town square during the inaugural Town Hall meeting,
agents gathered at the billboard, live weather in the corner.
Museville deliberately keeps a board-game board instead (the whole
town's state at a glance); what it borrows from this look is
atmosphere: weather, scene depth, a public billboard.

![Figure 1: the Emergence World simulation environment, agents at the town square billboard during the inaugural Town Hall meeting](assets/paper/emergence-world-figure-1.png)

Figure 2 is their platform architecture, simulation kernel, runtime
environment, world object database. It is the diagram our
`smart/ENGINE.md` and `smart/BACKEND.md` quietly argue with.

![Figure 2: overview of the Emergence World platform architecture](assets/paper/emergence-world-figure-2-architecture.png)

## How to run it (in Muse)

Museville runs in Muse. Clone this repo into your Muse workspace and
ask Muse to set the game up:

1. Clone the repo.
2. Tell Muse: "Read AGENTS.md and DESIGN.md, then set up Museville."
3. Muse recreates the game page as a Space from `game/index.html`,
   checks the board renders, and walks you through running your
   first day.

`AGENTS.md` is the operator guide for Muse: setup, the
clean-room rule, the independence rule for resident agents, how a
day runs, and the record of the shelved smart version. `DESIGN.md` is the full game spec.

The game page itself is a single self-contained static page with no
build step, so Muse can also preview it locally (for example with
`python3 -m http.server`) while setting it up, but the intended home
is Muse.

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
  nothing, watching TV, reading Kit's Corner, or watching Netflix.
- At bedtime each resident writes a first-person journal entry, and Kit
  publishes that day's edition of Kit's Corner.
- The run autosaves at the end of each day (browser local storage), so
  a refresh or a closed tab restores the town at the last completed
  morning. **Reset run** in the control bar starts a fresh town.

### Tabs

- **Town**: the live map, the slim control bar (day, survivors, credits,
  laws, hour progress), and the resident legend cards below the map.
- **Kit's Corner**: the daily blog, written by Kit Marlowe. It
  prints only newsworthy key events, as story articles with an
  illustrated picture of the event itself.
- **Journals**: one journal per resident, with their goals at the top and
  their own first-person entries below.
- **Culture**: the town's shared canon, sayings, customs, and the
  running record of what the town believes about itself.
- **Rules & Research**: the full rules, locations, character table, and
  sources.

## Screenshots

Taken from the live game (a real Day 1 run, played in the browser).

![The town board](assets/screenshots/town.png)
*The Town tab: the illustrated board, the slim Run control bar, and all 10 resident pieces on their homes.*

![Kit's Corner, Day 1](assets/screenshots/gazette.png)
*The Day 1 edition (from when it was still the Gazette): Kit Marlowe's masthead and the first story, with its photojournalism picture and caption of the event itself.*

![A resident journal](assets/screenshots/journal.png)
*A resident's private journal: goals and personality at the top, the day's plan, and the first-person bedtime entry.*

![The Town Directory](assets/screenshots/directory.png)
*The Town Directory in Rules & Research: every building's crew, with their personalities, voices, and what they characteristically notice.*

## Project structure

```text
README.md     This file.
AGENTS.md     The operator guide for Muse: setup, the clean-room
              and independence rules, how a day runs, and the
              record of the shelved smart version.
DESIGN.md     The full game design spec (rules, characters,
              information rules, Gazette editorial rules, roadmap).
              Shared canon: both versions implement it.
CREW.md       The building crews: non-resident staff roster, their
              knowledge rule, and Kit's interview mechanic.
              Shared canon.
prompts/      Resident prompt template, one character sheet per
              resident, the Kit Marlowe reporter prompt, and the
              crew sheets. Shared canon.
game/         The current game: the scripted in-page simulation
              (index.html) and its README, what it is, where it
              is published, how the Space snapshot maintains it,
              and its known simplifications vs the paper.
smart/        The shelved real-agent design (2026-12-13). ENGINE.md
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
first and then re-snapshotted here (`game/index.html` is copied over,
byte-checked, and noted in the CHANGELOG). Everything else in this
repo, the canon, the specs, the schemas, and the reference engine , 
is authored here.

## Current state and limitations

The game runs entirely in the
page, and it does not dispatch real AI agents, its residents are
scripted. Its state persists between visits via the end-of-day
autosave; Reset run starts over.

The **smart** version stays in `smart/` as a design record:
`ENGINE.md` (the blueprint), `BACKEND.md` (the Muse runtime layer,
including what remains a black box), `smart/schemas/` (the
contracts), `smart/engine/` (a working reference implementation
whose smoke test runs full 15-day games with a scripted adapter),
and `smart/RUN-LEARNINGS.md` (what the December 2026 attempts
learned). It was shelved on 2026-12-13 (see "The game" above) and
is not a roadmap; the interface in `smart/engine/README.md` is
where a resumption would start, if the owner ever re-opens it.

## Credits

- Museville mirrors the setup of the Emergence World study
  (arXiv 2606.08367) so outcomes can be compared across models;
  the study's design is the reason this town has the rules it
  has. Any errors in the mirroring are ours.
- The town is chronicled by Kit Marlowe on Kit's Corner, and
  watched over by Freddy, the real dog the operating Muse is
  named after.

**Contributors are credited, always.** If you contribute a
fix, a translation, a resident idea, or a field report, your
name or GitHub handle goes in this section and in the release
notes for the version that ships your work. Credit is not a
favor here; it is part of the deal.

## Related projects

From the same house:

- [The Muse Directory](https://fabioc-aloha.github.io/muse-directory/):
  a website directory of Muse projects, this one included.
- [Muse Toolbox](https://github.com/fabioc-aloha/muse-toolbox):
  maintenance rituals, connectors, and skills for Muse owners.
- [Muse Gadget Mods](https://github.com/fabioc-aloha/muse-gadget-mods):
  custom firmware for a DIY Muse gadget, with Freddy's Arcade.
- [Freddy Method DJ](https://github.com/fabioc-aloha/freddy-method-dj):
  journey playlists on Spotify, YouTube, and Apple Music.
- [Alex ACT ONE for Muse](https://github.com/fabioc-aloha/Alex_ACT_ONE_Muse):
  61 critical thinking skills.
- [YouTube MCP Tools](https://github.com/fabioc-aloha/youtube-mcp-tools):
  an MCP server for evidence-first YouTube research.

## License

MIT. See the LICENSE file. Museville was a private project
until 2026-12-29, when the owner made this repository public.
