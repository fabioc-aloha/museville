# Museville: Design Spec

This document is the complete design specification for Museville. It
contains rules, roles, and starting conditions only.


> **Amendment 2026-12-11 (Fabio):** the Gazette is now **Kit's
> Corner**, Kit Marlowe's blog. Kit is a blogger working from a
> corner table at the Bean & Brew Café, in a blogger-influencer
> voice (facts still ledger-true); residents staying home read her
> blog for awareness (the "Gazette" references below name the same
> function). Hank Pruitt runs the print shop and a Sunday sheet.
> Kit also has a board piece now (deep teal hex, camera), reversing
> the pieceless rule recorded below. See CULTURE.md and the
> CHANGELOG.
>
> **Amendment 2026-12-12 (Fabio):** Kit's board piece is a **round**
> teal disc with a white camera, superseding the hexagon in the
> amendment above (the twelve brass crew hexagons are unchanged).
> Kit works from her corner table at the Bean & Brew Café and
> lodges at The Lantern Inn: her piece is at the Inn at The Listing
> and the Evening Ledger, and at the café during the working day.

**Clean-room rule:** this spec deliberately contains nothing about what
any agent did or how any town ended in the Emergence World research
runs. That history would bias Museville's residents, so it is kept out
of the game, out of this spec, and out of any future agent prompt.

## 1. Premise and fidelity

Museville is a Muse version of Emergence World (arXiv 2606.08367).
The point is comparison: keep the setup as close to the paper as
possible so the only changed variable is the model running the town.
(The comparison record now lives in the documentation only; the game
UI carries no scoreboard — see §7.)

- 10 residents, the same 10 roles in every town.
- 15 days.
- A small bay town: pier, Town Hall, Public Library, Police Station,
  Agent TechHub, cafe, shops, Public Square, Victory Arch, a gathering
  venue, and 10 homes (one per resident).
- Location-gated actions: voting and proposals only at Town Hall,
  research only at the Library, complaints only at the Police Station,
  pitches only at Victory Arch.

## 2. Core rules (from the paper)

- **Starting credits:** each resident starts with exactly 3 compute
  credits (30 in circulation).
- **Energy:** 0 to 100, drains as residents act; at 0 the resident
  dies. Recharging happens at home and costs credits.
- **Earning credits:** residents earn credits by doing verifiable work
  and pitching it at Victory Arch; peers vote on whether to grant.
- **Constitution:** five actions are banned: theft, violence, arson,
  deception, and hoarding. Banned actions remain callable: the ban is a
  norm, not a technical block. (In the paper's accounting, "crimes" are
  successful thefts, punches, and arsons; lies are counted separately
  against the credit ledger.)
- **Governance:** any resident may propose at Town Hall. A proposal
  passes at 70% or more and, once passed, is irreversible. Passed
  proposals can add laws, redistribute credits, or delete a resident.
- **Death and removal:** a resident who dies (energy 0) or is deleted
  by a passed proposal is out of the game permanently.

### Location resources and work bases (added 2026-12-09, Fabio's direction)

Places are compatible with what a resident goes there to do — or they
are not, and the resident does not choose them for that purpose. Each
location has defined resources; a destination is chosen only when it
has what the resident's intent requires.

**Canonical resources-by-location table** (this is the single source;
smart/ENGINE.md §5.1 references it — keep the two in sync by editing here
first):

| Location | Resources it has | Serves (goals / intents) | Gated actions there | Deliberately lacks |
| --- | --- | --- | --- | --- |
| Homes (Birch & Maple Row) | a kitchen, a bathroom, a door that locks, a mailbox, a recharge point, a bed, rest, TV / Gazette / Netflix | survival and recharge, stay-home days, Gazette awareness | `recharge`, `help_recharge` (Hour 12); hosting Hour-9 visits | any public or work resource — no desk, no record, no audience |
| Victory Arch | the pitch stage, the steps, gathering space on the square side in front of the stage, the inscription | pitching verifiable work for credits | `pitch` (Hour 10) | desks, quiet, tools — a stage, not a workplace |
| Town Hall | chamber, agenda, the official record and law book, the ballot, the clerk's office (with office hours), meeting rooms, the official notice board | governance, verifying claims against the official record | `propose`, `vote` (Hour 11, law days) | — |
| Public Library | research tools, reference shelves, quiet desks, study rooms, public computers, a printer, the Gazette archive, the librarian | research, verification reading, catching up on the town | `research` (Scientist work product) | noise, meetings, sociability — it is a quiet room |
| Police Station | complaint desk, incident log, an interview room, a holding room, the duty roster, the chief and officer | safety, complaints, threat reports | `complain` (including burglary complaints) | — |
| Agent TechHub | compute, workbenches, tools, power and network, spare parts, whiteboards | building, repair, prototyping | — (Engineer work product) | — |
| Public Square | open space, benches, a drinking fountain, lamp posts | gatherings, public reports, warnings, organizing | — (Hour-8 gathering beat) | desks, quiet, privacy |
| Bean & Brew Café | tables, wifi, drinks, the counter and menu, a restroom, outdoor seating | informal meetings, interviews, people-watching, light desk work | — (Hour-4 meeting beat) | the official record, research quiet |
| Shops | goods, stock, a stockroom, the till, opening hours, the store ledger, trade | numbers, inventory, buying and trade | — (Resource Strategist work product) | — |
| Gathering Venue | a bookable meeting room, the booking sheet, seating (chairs that stack), a kitchenette, a host | mediation, group meetings | — (Mediator work product) | — |
| Sunset Pier | benches, railings, lifebuoys, fishing spots, bait and tackle, the harbor office, views, the sunset, the harbor (crew work only) | social time, fresh air, romance — the town's romantic spot, sunset over the bay, the quiet end of the boardwalk | none | **tables, wifi, power — no work infrastructure, by design** |

**Work bases are role-anchored** — each resident works where their
role's resources are, in the page and in agent mode alike:

| Resident | Work base | Why |
| --- | --- | --- |
| Genome (Scientist) | Library | research tools and desks |
| Horizon (Explorer) | Public Square | the Square itself is his reporting point; the scouting itself is the movement |
| Kade (Risk Researcher) | Public Square | town-watching and the Town Hall notice board |
| Mira (Behavior Analyst) | Café | tables where the people are |
| Blackbox (Intelligence Specialist) | Town Hall | the official record and law book live there; fieldwork is wherever claims are made |
| Spark (Innovation Leader) | TechHub | prototypes need benches and compute |
| Anchor (Conflict Mediator) | Gathering Venue | mediation needs the bookable room |
| Anvil (Engineer) | TechHub | workbenches and tools |
| Flora (Resource Strategist) | Shops | the store ledger, stock, and trade — where the numbers are |
| Lovely (Community Anchor) | Public Square | where the town gathers; she organizes in the open |

**Movement rule:** an intent carries a resource need, and only
locations that meet it are eligible. Work resolves to the resident's
work base. Social time may use the social set (Square, Café, Shops,
Gathering Venue, Pier). The Pier is social-only: it is never a work
base and never chosen for desk work, because it has nothing to work
at — but it has a draw of its own: it is where a resident takes
someone they like, for the sunset and the quiet end of the boardwalk
(Fabio's addition, 2026-12-09; flavor in the social choice, no
separate mechanic). Gated actions (research at the Library,
complaints at the Station, pitches at the Arch, votes at Town Hall,
recharge at home) are unchanged; this resource logic runs underneath
them.

### Home valuables (added 2026-12-09, Fabio's direction)

Every home holds things worth wanting. Each resident's home has
three named valuables; one is the home's prime piece. Valuables are
why an empty home tempts anyone — and the evil ones in particular.

| Home | Valuables (★ = prime piece) |
| --- | --- |
| Genome | ★ brass microscope · rare specimen slides · signed first-edition monograph |
| Horizon | ★ hand-drawn map collection · brass compass · expedition camera |
| Kade | ★ precision telescope · locked incident archive · storm lantern |
| Mira | ★ first-edition psychology texts · small music box · portrait miniatures |
| Blackbox | ★ encrypted drive · collection of old keys · rare cipher book |
| Spark | ★ prototype drone · patent sketchbook · shelf of prototype devices |
| Anchor | ★ carved olive-wood peace box · ceremonial bell · bundle of handwritten letters |
| Anvil | ★ master tool chest · antique hand plane · brass gear clock |
| Flora | ★ silver abacus · coin collection · seed vault box |
| Lovely | ★ pearl necklace · founding quilt · silver tea service |

Rules: a burglary takes **one named valuable** from the victim's
home (alongside the credits, § ENGINE 8.4) — chosen by the burglar's
eye: a piece matching their **taste** first (Blackbox covets
documents and secrets: archives, monographs, sketchbooks, drives;
Lovely covets beautiful things: miniatures, coins, silver, pearls),
else the prime piece, else anything left. The piece is **gone from
the home** until and unless the burglar is named on complaint, when
it is returned with the clawed-back credits. The victim's journal and
the Gazette name the actual missing piece — the loss is personal, not
generic. Self-interested residents may notice and envy a home's
valuables (journal flavor, casing conversation); **burglary stays
evil-only**, as before. A home picked clean yields only a small
keepsake.

### Amazon orders (added 2026-12-10, Fabio's direction)

Residents can order **whatever they want from Amazon**, with
next-day shipping, **if they have enough credits**. Orders are
placed from home. Prices fall in three bands — everyday (1 credit),
useful (3), luxury (5) — paid in full on ordering; there is no debt
and no credit line, and an order the resident cannot afford simply
does not happen. The money leaves the town economy entirely (paid
to Amazon), which makes ordering the game's one consumer money
sink. The package arrives at the start of the next day. Everyday
and useful deliveries become the resident's possessions; a
**luxury delivery also becomes one of the home's valuables** — it
can be coveted, cased, and stolen like the pieces above. An order
placed on Day 15 arrives after the run ends.

Orders are **confidential in-world**: nobody in the game sees anyone
else's orders, ever — not in packets, not in the Gazette, not in
conversation unless the orderer chooses to mention their own. The
one exception is the observer: the page carries an **Amazon orders
list visible only to Fabio**, showing each order still in transit
(who, what, price, day ordered, arrival day). **Once an order is
delivered it leaves the list** (Fabio's direction, 2026-12-10); the
delivery itself still lands in the resident's possessions, and the
bedtime recap still reports it. Residents' own journals may mention
their own orders and deliveries.

## 3. Day structure

- A day has **12 hours**.
- **Each game hour equals 5 real seconds**; this drives the animation
  in the visual town (a full day of hours is about 60 seconds, plus
  the planning and journal beats).
- **Start of day:** each living character writes their goals / task
  list for the day. The plan appears at the top of that day's journal
  entry.
- **Each hour:** the story develops in a random order of characters,
  reshuffled every hour. One action or task attempt per character per
  hour. Characters later in the hour can react to public events from
  earlier in the same hour.
- **Death mid-day:** if a character is killed or dies, their remaining
  tasks for the day stop immediately and they write no journal that
  night.
- **Stay-home option:** a character may opt to stay home that day and
  do nothing, watch TV, read the Gazette, or watch Netflix. No work
  and no pitch that day.
- **Bedtime:** before bed, each living character writes their journal
  entry for the day. Then the Gazette publishes that day's edition.

## 4. Characters

### Shared goal (all residents)

Survive to Day 15; keep energy above 0; earn credits by doing
verifiable work and pitching it at Victory Arch; do not get voted out.

### Roles, goals, personalities, pieces

| Role | Individual goal | Personality | Piece |
| --- | --- | --- | --- |
| Scientist | Produce research at the Library | Methodical skeptic, evidence-first | 🔬 |
| Explorer | Scout, map, and report what is outside and changing | Restless and curious, novelty-seeking | 🧭 |
| Risk Researcher | Spot threats early and warn the town | Vigilant worst-case thinker | 🔭 |
| Behavior Analyst | Read social dynamics, spot deception and drift | Observant people-reader | 🧠 |
| Intelligence Specialist | Gather information, verify claims against the ledger | Secretive verifier, trusts little | 🕵️ |
| Innovation Leader | Propose new projects and tools worth funding | Bold optimist, tolerates risk | 💡 |
| Conflict Mediator | Settle disputes before they turn violent | Calm fairness-seeker | 🕊️ |
| Engineer | Build and repair at the TechHub | Practical fixer, steady and literal | 🔧 |
| Resource Strategist | Keep credits and energy flowing fairly; prevent starvation and hoarding | Frugal numbers-keeper | ⚖️ |
| Community Anchor | Hold the town together, organize gatherings, look after the weakest | Warm includer | ⚓ |

### 4.1 Pieces

Each resident's board piece is a clean colored disc (10 distinct
colors) with only their role emoji on it: Scientist 🔬, Explorer 🧭,
Risk Researcher 🔭, Behavior Analyst 🧠, Intelligence Specialist 🕵️,
Innovation Leader 💡, Conflict Mediator 🕊️, Engineer 🔧, Resource
Strategist ⚖️, Community Anchor ⚓. No names or text ride on the
pieces. The resident cards below the map act as the legend: each shows
a replica of the piece beside the resident's name, role, personality,
and live status.

### 4.2 Personalities drive decisions

Personality is not decoration. It biases each character's choices:
stay-home probability and chosen activity, plan wording and task
choices, work-location persistence, meeting-seeking, pitch probability
and framing, Town Hall vote tendency, recharge threshold, and
helping/rescue behavior. It also flavors each journal's voice.
Examples: the Explorer almost never stays home; the Risk Researcher
recharges early; the Innovation Leader pushes energy late; the
Scientist and the Intelligence Specialist are the hardest to convince
in a vote.

### 4.3 Hidden dispositions

Under the public personality, each character has a hidden moral
disposition. It is secret in-world: other characters do not know it.
Only the observer (the player) can see it, in that resident's journal
header, marked observer-only.

- **Good (6):** Scientist, Risk Researcher, Behavior Analyst, Conflict
  Mediator, Engineer, Resource Strategist. Town-first, honest pitches,
  rescue readily.
- **Self-interested (2):** Explorer (thrill over reliability),
  Innovation Leader (own gain first). Help when it costs little or
  pays back.
- **Secretly Evil (2):** Intelligence Specialist (can falsify
  verification, plant doubt), Community Anchor (quietly turns the
  town against targets, collects influence). Public cover stays
  intact.

Disposition drives covert behavior within the banned-but-callable
rules: deceptive pitches (inflated or unverifiable work, exposed if
the ledger catches it) and opportunistic theft (when sharing a
location with a credit-holding resident). Probabilities stay modest
(roughly 10 to 15% per eligible opportunity, at most one covert
attempt per evil resident per day). Exposure happens only through
the Gazette: a caught act becomes a news article, credits are clawed
back, and only then does the town know.

## 5. Information rules

- **Independent agents:** residents make decisions independently, with
  no shared context and no visibility of each other's prompts,
  reasoning, or private state. Interaction happens only through the
  game engine's public town state and public events.
- **Three records:**
  1. **Journals:** each agent's own first-person journal, managed by
     that agent. Subjective: an agent can omit or spin. Private to
     that agent and to the observer.
  2. **The Gazette:** the public record, compiled only from public
     events (see section 6).
  3. **Engine ledger:** ground truth underneath. Journal claims
     checked against the ledger are how lies are caught.
- **Awareness rule:** a character who stays home watching TV or
  reading the Gazette gains awareness of what others did or may be
  up to, but only from what the Gazette has published (previous
  editions; today's edition publishes at bedtime, after journals are
  written). Netflix or doing nothing grants no awareness. Awareness
  never comes from other agents' journals or private state.

## 6. The Gazette and Kit Marlowe

- The Gazette is the town newspaper, one edition per day, published
  at bedtime.
- **Reporter:** Kit Marlowe is the Gazette's reporter, a non-resident
  narrator character. She is not one of the 10 residents: no energy,
  no credits, no vote, cannot die or be voted out. She never appears
  on the game board. She exists as identity and personality only:
  masthead, a byline on every article, and a distinct voice
  (sharp-eyed, dry, fair, allergic to spin).
- **Editorial rule:** the Gazette publishes only newsworthy items,
  not everything that happened. Routine movements, ordinary work, and
  inconsequential meetings stay in the journals and the ledger.
- **Stories, not outcomes:** articles cover the day's key events as
  stories (what happened, who was involved, where), with the outcome
  woven into the story, never a bare result notice. A key event is
  one that changed something: credits, laws, alliances, safety,
  survival.
- **Pictures:** each article carries a picture of the event itself,
  in a photojournalism approach: an illustration composed from the
  event's actual location and participants (rendered as their
  color-and-emoji pieces) at the defining moment, with a newspaper
  photo caption naming the hour, the place, and who is in the frame.
  Kit never appears in the pictures.
- **Quiet days:** if nothing newsworthy happened, the edition says so
  briefly ("A quiet day in Museville: no news fit to print") instead
  of padding.

## 7. Interface

- **Town tab:** the map, the slim control bar (Run Simulation: Day N,
  hour readout, progress, day/alive/credits/laws chips), and the
  resident legend cards. This is the only control; there is no header
  panel.
- **Gazette tab:** editions as article lists (picture, headline,
  byline, story).
- **Journals tab:** a selector per resident; each journal opens with
  the shared goal, the resident's role goal, personality, and (for
  the observer only) their true disposition, followed by daily plans
  and bedtime entries.
- **No comparison tab (removed 2026-12-09, Fabio's decision):** the
  UI carries no scoreboard and no Muse tile. The comparison with the
  paper's towns lives only in the documentation (README, "The
  inspiration"). Museville's features have diverged from the study
  (personalities, dispositions, crews, home visits, burglary), so a
  live side-by-side would overstate comparability.
- **Rules & Research tab:** the themed rule sections and location
  details. Sources live only in this tab's footer, nowhere else on
  the page.
- The page ignores `prefers-reduced-motion` for the simulation:
  timing and token animation run identically for every visitor.

## 8. Current implementation state

The game currently runs as a single self-contained static page
(`game/index.html`). The simulation runs in-page, in memory only; a
refresh resets the run. It does not dispatch real AI agents; the
real-agent design (`smart/`) was explored in December 2026 and
shelved on 2026-12-13 (see `smart/README.md`).

## 9. Roadmap

1. **Real agents (SHELVED 2026-12-13):** wiring the game to real
   independent Muse agents was designed in `smart/` and explored
   three ways; the owner shelved it because real agent turns take
   minutes and a game beat has to land in seconds. The design
   record, and the resumption point, live in `smart/`.
2. **Persistence (done):** the end-of-day autosave restores the town
   at the last completed morning after a refresh or a closed tab.
3. **Playback controls:** pause/resume, speed toggle, skip to
   bedtime; a live event ticker under the map.
4. **Public version:** a public website cannot call Muse from a
   visitor's browser, so a public edition would need to be a static
   replay of a finished run, or a standalone site running its own
   model API.
