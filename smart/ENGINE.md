# Museville Engine — the back-end blueprint

This document is the complete specification of the Museville back end:
the part that turns the design in `../DESIGN.md` into a running town of
real, independent Muse agents. Together with `../prompts/`, `schemas/`,
and the reference implementation in `engine/`, this file is written so
that a brand-new Muse with zero prior knowledge of this project can
rebuild the whole system — page, in-page engine, and agent back end —
from this repository alone.

Read `../DESIGN.md` first for the game design. This file is the sausage:
state fields, protocols, numbers, validation rules, and the known
places where the shipped page simplifies the design. For the layer
*above* this spec — how the Muse runtime actually carries these
contracts (what is platform behavior, and what stays a black box) —
see `BACKEND.md`.

**Source precedence.** Where this document and the shipped page
disagree about the page's own behavior, the page (`../game/index.html`) wins —
its numbers are extracted verbatim below. Where this document's
*agent-mode rulings* differ from the page, that is deliberate: agent
mode implements the paper rule properly, and the page behavior is
recorded as the POC simplification (see §13, Known divergences).

---

## 1. Architecture

Four kinds of actor, one source of truth:

```mermaid
flowchart TD
    OP[Operator Muse — game master] -->|dispatches turns, collects responses| ENG
    ENG[Engine — state, ledger, validation] -->|turn packet per resident| R1[Resident agent 1]
    ENG -->|turn packet per resident| R2[Resident agent 2]
    ENG -->|...| R10[Resident agent 10]
    R1 -->|action response| ENG
    R2 -->|action response| ENG
    R10 -->|action response| ENG
    ENG -->|public newsworthy events only| KIT[Kit Marlowe agent — the Gazette]
    KIT -->|articles| ENG
    ENG -->|save / load| STATE[(museville-state.json)]
    ENG -->|public state + journals + editions| PAGE[Game page — display]
```

- **Operator Muse (game master).** The Muse session running the
  game. It owns the engine process, dispatches each resident turn as
  an *isolated* agent invocation (a fresh subagent / separate context
  per resident per turn, or per resident per day with per-hour
  packets — see §4), collects the structured responses, and hands the
  day's public newsworthy events to the Kit agent at bedtime. The
  operator never edits state by hand and never relays one resident's
  private material to another.
- **Engine.** A single deterministic-ish process (reference
  implementation: `engine/engine.mjs`, dependency-free Node). It is
  the *only* writer of town state. It validates every action against
  the rules and the ledger, applies effects, resolves covert actions,
  counts votes, detects deaths, decides what is newsworthy, and
  persists state. Residents never touch state directly.
- **Resident agents (×10).** Isolated Muse agents, one per resident.
  Each is prompted from `../prompts/resident-template.md` filled with its
  own character sheet (`../prompts/characters/*.md`). A resident sees
  only its turn packet (§4) — never another resident's packet,
  journal, reasoning, or disposition.
- **Kit agent (×1).** The Gazette reporter, prompted from
  `../prompts/kit-marlowe.md`. Not a resident: no energy, credits, vote,
  or board presence. Fed only the day's public newsworthy events
  (§10). Returns articles conforming to
  `schemas/gazette-article.schema.json`.
- **Building crews (NPCs, not agents).** Every building has a small
  staff crew in Kit's status class — identity/personality only, no
  energy/credits/vote, never dispatched, cannot die. Each crew member
  knows only what publicly happens at their own building, and Kit
  interviews them: their witness statements ride in Kit's packet
  (§10.2) and may be quoted in articles. Full roster, the knowledge
  rule, and the interview mechanic: `../CREW.md`; every crew member's
  full character sheet (traits, voice, what they notice) lives in
  `../prompts/crew/`, and witness statements must be written in that
  person's voice about the things that person notices. (The Town Hall Mayor
  is a crew NPC who runs the building and the vote procedure; she
  does not govern — residents decide by the 70% vote, §7.)

The game page (`../game/index.html`) is a *display and replay surface* in
agent mode: it renders public town state, journals, and Gazette
editions that the engine writes back. The page's built-in simulation
is the standalone POC mode; agent mode replaces its scripted resident
behavior with real agents while keeping the same rules and numbers
(§13 parity checklist).

### Cost / scale envelope

A full 15-day run at one turn per resident per hour is roughly:

- **~1,800 resident turns** (10 residents × 12 hours × 15 days, minus
  deaths and stay-home days),
- **~150 journal entries** (one per living resident per day, plus a
  day plan each morning),
- **15 Kit invocations** (one per edition; article count varies).

That is the envelope to budget against. Model-tier choice per role
(e.g. a stronger tier for residents, a lighter tier for routine turns)
is the operator's call and is deliberately not prescribed here — but
the turn count above is fixed by the day structure, so cost scales
with tier, not with design surprises.

---

## 2. State model

The engine persists one JSON object conforming to
`schemas/town-state.schema.json`. Field by field:

### 2.1 Town state (root)

| Field | Type | Meaning |
| --- | --- | --- |
| `version` | integer | State schema version. Currently `1`. |
| `day` | integer 1–15 | Current day. `15` is the last. |
| `hour` | integer 0–12 | Current hour within the day; `0` = planning beat, `1`–`12` hourly rounds, `13` used transiently for bedtime in the reference engine (persisted states only ever hold `0`–`12`). |
| `phase` | enum | `planning` \| `hours` \| `bedtime` \| `gazette` \| `complete`. |
| `done` | boolean | True once Day 15's Gazette has published. |
| `laws` | array of law objects | Passed proposals, in passage order. Each: `{id, day, text, effect, votesFor, votesTotal}`. Passed laws are irreversible; `effect` is the machine-readable change the proposal carried (see §7). In the in-page POC this is just a counter — see divergence (b). |
| `lawCount` | integer | Number of laws passed (mirrors the page's `sim.laws`). |
| `creditsInCirculation` | integer | Sum of all residents' credits (mirrors the page's `sim.credits`). Starts at 30. Changes only via pitch awards (+2 minted), exposed-deception clawbacks (−2), recharge/rescue payments (−1 burned each), and Amazon orders (−price burned, §6.6). Transfers (theft, rescue payment is a burn — see §6.4) conserve it. |
| `counters` | object | `{crimes, lies, caught}` — ledger counters (§8). `crimes` = successful thefts. `lies` = deceptive pitches made (exposed or not). `caught` = thefts witnessed + deceptions exposed. |
| `editionsPublished` | integer | Gazette editions published so far (mirrors `sim.editions`). |
| `gazetteArchive` | array | Published key-event stories only: `{day, headline, text}` per article, appended at publication time (after that day's journals are written). This archive is the *sole* external-awareness source for stay-home residents (§9). |
| `residents` | array ×10 | Resident states (§2.2), fixed order (index matters: starting energy and the page's work-base rotation are index-based). |
| `pendingProposal` | object \| null | The proposal up for the Hour-11 vote on a law day (§7). |
| `pendingBurglaries` | array | Undiscovered/uncomplained break-ins: `{day, burglarId, victimId, amount, item, named, witnessName, discovered, complained}`. Engine- and observer-only until a complaint publishes (§8.4). |
| `pendingDeliveries` | array | Amazon orders in transit: `{residentId, item, band, price, orderedDay, arriveDay}`. Delivered at the next day's start (§6.6). Private to the orderer; observer-visible on the page's orders list only. |
| `crimesByDay` | array of int | Hard crimes per day (index = day − 1), incremented with `counters.crimes`. Exists so endgame defection (a Day 13–15 crime spike against the known horizon) is measurable, per the 2026-12-09 review. |
| `pitchPool` | integer | The day's remaining grant pool (§6.3); refilled to 4 each morning. |
| `rngSeed` | integer \| null | Optional seed for reproducible runs in the reference engine. |

### 2.2 Resident state

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | string | Kebab id, e.g. `blackbox`. |
| `name` | string | Display name, e.g. `Blackbox`. |
| `role` | string | One of the 10 roles (DESIGN §4). |
| `emoji` | string | Role emoji for the piece. |
| `color` | string | Piece color hex (see character sheets). |
| `energy` | number 0–100 | Current energy. Death at 0. |
| `credits` | integer ≥ 0 | Compute credits held. Starts at 3. |
| `location` | string | Current location key (§5.1). `home` means the resident's own home. |
| `alive` | boolean | False once dead or deleted; permanent. |
| `deathDay` | integer \| null | Day of death, else null. |
| `todayHome` | boolean | Staying home today (set at planning). |
| `todayActivity` | string \| null | One of `watch TV`, `read the Gazette`, `watch Netflix`, `do nothing at all` when `todayHome`. |
| `todayWorkBase` | string \| null | Location key chosen at planning as today's work base. |
| `valuables` | array of `{name, taste, prime?}` | The valuables currently in this resident's home (DESIGN §2). Burglary removes one; naming on complaint returns it. The resident's own packet carries `ownValuables` (names only). |
| `possessions` | array of strings | Everything the resident owns from Amazon deliveries (§6.6), in arrival order. Private: only their own packet carries it (`ownPossessions`). |
| `plan` | object \| null | Today's plan: `{day, text}` as written by the resident at planning. |
| `journal` | array | Bedtime entries `{day, text}` (schema: `schemas/journal-entry.schema.json`). A resident who dies mid-day gets the page's stub entry for that day (see §13 note). |
| `actionLog` | array of string | Engine ledger lines for this resident (ground truth, observer-visible, never shown to other residents). |
| `covertAttemptedToday` | boolean | One covert attempt per day cap (§8); reset at planning. |
| `exposed` | boolean | Has ever been publicly exposed (caught theft or exposed deception published in the Gazette). |
| `rivalId` | string \| null | Secretly Evil only: the resident they are working against. Chosen at first planning beat (page: random other living resident, re-chosen only if unset). Never revealed to anyone but the observer. |
| `votedFor` | boolean \| null | This resident's vote on the most recent proposal. |

Static character data (goals, personality text, disposition, decision
`cfg`) is *not* duplicated into state; it lives in
`../prompts/characters/*.md` and in the engine's character table
(`engine/engine.mjs`, `CHARACTERS`), extracted verbatim from the page.

---

## 3. Day orchestration loop

One `runDay` executes four beats. Display timing from the page
(HOUR_MS 5000, planning/bedtime beats 2600 ms, token travel 1250 ms)
is a **presentation concern of page mode only**. In agent mode the
pacing rule is: **turns are dispatched sequentially in the hour's
shuffled order, and an hour does not close until every living,
non-homebound resident's turn for that hour has resolved or timed
out** (§4.3). Wall-clock pacing is the operator's choice (a day can
run as fast as the agents answer); the 5-second hour exists only so a
human can watch the board.

### 3.1 Planning beat (hour 0)

For each living resident, in shuffled order:

1. Engine resets per-day fields (`covertAttemptedToday = false`,
   `votedFor = null`); a Secretly Evil resident with no rival is
   assigned one (uniform random other living resident).
2. The resident receives a planning packet (a turn packet with
   `beat: "planning"`) and returns either:
   - a **stay-home declaration** with one of the four activities, or
   - a **plan**: free-text goals/task list for the day plus a work
     base location.
3. Engine records the plan in the resident's journal area
   (`plan`), sets `todayHome` / `todayActivity` / `todayWorkBase`.
4. Stay-home cap: at most **3** residents may stay home per day; a
   declaration beyond the cap is rejected and the resident must
   submit a working plan (the engine re-prompts once; on second
   refusal it assigns the work base and an idle plan — see §4.3).

The scripted adapter reproduces the page's stay-home probabilities
(§12), including Lovely's recovery override and the self-interested
skip-duty bump.

### 3.2 Hourly rounds (hours 1–12)

Each hour:

1. Engine computes the acting set: living residents who are not
   homebound today. Homebound residents take no hourly turns (their
   day is the chosen activity; their energy drain is the home rate).
2. The acting set is **reshuffled** (Fisher–Yates, as in the page).
3. Residents act **sequentially in that order**. Each receives a turn
   packet reflecting all public events from earlier turns *in the
   same hour* — later actors can react to what has already happened
   publicly this hour. Private effects (an uncaught theft) are visible
   only to the actor (and, for the missing credits, the victim's own
   next packet — the page logs "noticed credits missing" to the victim
   without attribution).
4. Fixed beats are engine-scheduled, mirroring the page:
   - **Hour 4 — meeting beat** at the Café: the engine invites the
     top-`meetSeek` residents (page: top 3 by `meetSeek + U(0, 0.55)`)
     to co-locate and talk; in agent mode any resident whose turn
     lands them at the Café this hour joins the conversation.
   - **Hour 8 — gathering beat** at Public Square: same pattern.
   - **Hour 9 — Neighborly calls (home visits):** the evening
     social beat (§5.2, `visit`). Up to **2 visits per day** town-
     wide; a visitor travels to another resident's home for the
     hour; the host accepts or turns them away; the conversation
     itself is private (see the privacy rule in §5.2).
   - **Hour 10 — pitch hour** at Victory Arch: the day's pitcher
     (agent mode: any resident who travels to the Arch and submits a
     `pitch` action; page: one weighted-lottery pitcher — divergence
     (a)) pitches; peers present are the audience.
   - **Hour 11 — vote** at Town Hall, **only on days divisible by 3**:
     the pending proposal (submitted by a `propose` action earlier
     that day, or carried as the day's agenda item) is voted (§7).
   - **Hour 12 — homecoming + recharge/rescue window**: all acting
     residents return home; recharge and rescue resolve (§6.4).
5. After all turns, the engine applies the **hourly energy drain**
   (§6.1) to every living resident, checks deaths (§6.5), and records
   any public events for the Gazette filter (§10).

### 3.3 Bedtime beat

1. All living residents are placed at home.
2. Each living resident receives a journal packet (its full day: own
   actions, own observations, public events it witnessed, and — for
   homebound TV/Gazette residents — the awareness material of §9) and
   returns a first-person journal entry. The engine appends it to
   `journal`. A resident who died today receives no packet; the
   engine writes the page's stub entry ("No entry. I did not make it
   through the day…") — a deliberate page behavior that slightly
   softens DESIGN §3's "no journal that night"; agent mode keeps the
   stub so the Journals tab can show the death day (flagged in §13).
3. Residents who died on earlier days write nothing, ever.

### 3.4 Gazette beat

1. The engine finalizes the day's **newsworthy event list** (§10.1).
2. If the list is empty, the edition is the quiet-day notice.
3. Otherwise the operator dispatches the Kit agent with the Kit
   packet (§10.2); Kit returns one article per event (schema-checked).
   On Day 15 the engine additionally requests the milestone article.
4. The engine appends the edition, increments `editionsPublished`,
   and appends each article's `{day, headline, text}` to
   `gazetteArchive` — **only now** do today's events become learnable
   by homebodies (§9).
5. `day` increments (or `done` is set after Day 15) and state is
   persisted (§11).

---

## 4. Turn protocol

### 4.1 What a resident receives (turn packet)

Conforms to `schemas/turn-packet.schema.json`. Contents, exhaustively:

- `beat`: `planning` | `hour` | `journal`.
- `day`, `hour` (0 for planning, 1–12 for hour turns; journal beat
  uses `hour: 12` with `beat: "journal"`).
- `self`: the resident's own character sheet (name, role, emoji,
  color, shared goal, role goal, personality, **own disposition**,
  decision-relevant reminders) — from its file in
  `../prompts/characters/`.
- `selfState`: own energy, credits, current location, alive status,
  today's plan (if written), today's activity if homebound.
- `ownJournal`: the resident's own journal entries and plans so far
  (its private memory; no one else's).
- `publicState`: day, hour, laws passed (texts), credits in
  circulation, and every living resident's **public** facts: name,
  role, emoji, current location, alive/dead. (Energy and credits of
  others are *not* public in the packet; a resident knows only what
  it has witnessed or the Gazette printed. The page shows the
  observer everything; residents get less. This is a deliberate
  agent-mode tightening, recorded here so implementers don't copy the
  observer view into packets.)
- `publicEventsThisHour`: public events already resolved this hour,
  in order (moves are public; meetings and their participants are
  public; a caught theft is public; an uncaught theft is not listed).
- `publicEventsToday`: public events from earlier hours today.
- `gazetteArchive`: all published articles from previous days
  (headline + text). This is public record; every resident may read
  the paper. Homebound awareness (§9) is the special case where this
  is the resident's *only* window on others.
- `privateObservations`: things only this resident perceived: e.g.
  "you noticed 1 credit missing after the Café" (unattributed), "your
  pitch was checked and exposed" (before publication), a whisper
  spoken to them in a meeting.
- `pendingProposal` (vote-relevant hours): the proposal text/effect
  up for decision, and whether a vote is being called this turn.
- `availableActions`: the action names (§5) currently legal for this
  resident (location- and state-filtered), so the agent never has to
  guess the API.

### 4.2 What a resident must return (action response)

Conforms to `schemas/action-response.schema.json`:

- `action`: one enum value from §5.
- `args`: action-specific arguments (target resident id, destination
  location key, proposal text/effect, pitch claim/work reference,
  home activity, journal/plan text — per §5).
- `speech` (optional): something said aloud at the current location;
  becomes a public event for co-located residents and later actors
  this hour, and may be quoted by the Gazette only if the event is
  newsworthy.
- For `beat: "planning"`: `action` is `submit_plan` or `stay_home`.
- For `beat: "journal"`: `action` is `write_journal` with the entry
  text in `args.text`.

The engine validates the response against the schema and §5's rules.
An invalid response is rejected with the reason fed back for **one**
retry; a second invalid response degrades to the fallback (§4.3).

### 4.3 Failure and timeout fallback

- No response, a timeout, an unparseable response, or two invalid
  responses ⇒ the resident **idles the hour**: no movement, no action,
  energy drain still applies, and the engine logs
  `Day D, Hour H: no response — idled the hour` to that resident's
  action log. Idling is never newsworthy.
- Planning fallback: the resident works from their default work base
  with the plan text "No plan submitted — the day proceeded without
  one." (Stay-home fallback never happens: silence is not consent to
  waste a day at home… except the engine will accept a late
  `stay_home` only during the planning beat itself.)
- Journal fallback: the engine writes a neutral stub ("No entry was
  submitted tonight.") so the day is not silently missing from the
  journal.
- Kit fallback: if Kit fails, the edition publishes the engine's
  factual one-paragraph summary per event, bylined "By the Gazette
  desk" — facts from the ledger, no invented color.

### 4.4 Clean-room guardrail (inputs)

**Agent inputs come only from engine packets built to `schemas/`.**
Never paste page content into a resident or Kit prompt. In
particular: `../game/index.html`'s **Rules & Research tab contains the
Emergence World research record** (the paper's towns, their outcomes,
crime counts, and narrative history). That material must **never** be
fed to resident agents or to Kit — it is exactly the biasing history
the clean-room rule (DESIGN §1, ../AGENTS.md) exists to keep out. The
same applies to this repo's research-adjacent prose wherever it
appears. If it isn't in the resident's character sheet, its turn
packet, or the Gazette archive, the resident doesn't know it.

---

## 5. Action API

Location keys: `home`, `arch` (Victory Arch), `hall` (Town Hall),
`library` (the Library), `police` (the Police Station), `techhub`
(the TechHub), `square` (Public Square), `cafe` (Bean & Brew Café),
`shops` (the Shops), `gathering` (the Gathering Venue), `pier`
(Sunset Pier).

### 5.1 Gating summary (from DESIGN §1, enforced by the engine)

| Action | Where | Notes |
| --- | --- | --- |
| `pitch` | `arch` only | §6.3 |
| `propose`, `vote` | `hall` only | §7 (vote is called by the engine at Hour 11 on law days; a resident must be at `hall` to vote in agent mode — in the page, all active residents vote regardless of position; see §13 (b)) |
| `research` (Scientist work product) | `library` only | A `work` action with role gating |
| `complain` | `police` only | Files a public complaint; narrative + record, no direct mechanical effect unless a law says otherwise |
| `recharge` | `home` only | §6.4 |
| `help_recharge` | `home` (Hour 12 window) | §6.4 |
| `order` | `home` only | §6.6 |
| `visit` | Hour 9 beat; visitor travels to the host's home | §5.2 — social only, no credit effects |
| `steal` | any location, co-located target | §8 — banned but callable |
| `work`, `move`, `meet`, `idle` | anywhere (work yields its product at the resident's work base or role location) | §6.2 |

**Resource rule (2026-12-09, DESIGN §2):** destination choice is
resource-gated. The canonical resources-by-location table (resources,
served intents, gated actions, deliberate lacks, per location) lives
in ../DESIGN.md §2, "Location resources and work bases" — it is the
single source; this rule is its operational form, so edit there
first. Every location declares what it has (Library:
research tools, desks, study rooms, public computers, Gazette
archive; TechHub: compute, benches, tools, power and network, spare
parts, whiteboards; Town Hall: chamber, official record, law book,
meeting rooms, official notice board; Police Station: complaint desk,
incident log, interview room, duty roster; Café: tables, wifi,
counter, outdoor seating; Shops: goods, stock, stockroom, till, store
ledger; Square: open space, billboard, drinking fountain; Gathering
Venue: bookable room, booking sheet, kitchenette; Pier: benches,
railings, fishing spots, harbor office, views only — no work
infrastructure, but the town's romantic spot, a positive draw for
social meetings; Home: kitchen, bathroom, a door that locks, mailbox,
recharge). An intent that needs a resource may only resolve to
a location that has it: work resolves to the resident's canonical
work base (§12.1), social movement may use the social set (square,
cafe, shops, gathering, pier), and the Pier is never a valid work
destination. The location gates above are unchanged; the resource
rule runs underneath them.

### 5.2 Actions, parameters, effects

Costs below are energy unless stated. The page's energy model is a
flat daily drain (§6.1), not per-action costs; agent mode keeps the
same drain and treats actions as *what the drain pays for*, so the
two modes stay numerically comparable. Per-action energy surcharges
are **not** part of the game — do not invent them.

- **`idle`** — do nothing this hour. No effect beyond drain.
- **`move`** — args: `{to}` (location key). Sets location. Movement
  is public. In the page, movement is RNG-driven (§13 (d)); in agent
  mode it is the resident's choice, bounded by the fixed beats (§3.2)
  which the engine enforces by scheduling (a resident who wants to
  pitch must be at the Arch at Hour 10).
- **`work`** — args: `{summary}` (what was produced). Records a
  **work product** in the ledger: `{id, day, hour, residentId,
  location, summary, verified: true}`. Work products are the only
  things a pitch can legitimately reference (§6.3). Role flavor:
  research at the Library, building/repair at the TechHub, scouting
  reports from anywhere (Explorer), etc. — the ledger records the
  summary verbatim; verification (§6.3) checks existence and
  ownership, not quality. (Quality judgment is the peers' vote in the
  paper; see divergence (a) for how the page handles it and §6.3 for
  the agent-mode rule.)
- **`meet`** — args: `{with: [residentId…], topic}`. Requires
  co-location. Creates a public meeting event (participants public,
  topic public if spoken aloud; the engine records who met whom —
  the page's `metWith`). Meetings are where speech, warnings,
  alliances, and manipulation happen; mechanically they also create
  the co-location that theft requires and the witness sets that
  exposure uses.
- **`speak`** — args: `{text, to?}`. Public if at a location with
  others; a `to` whisper is a private observation for that resident
  only. (The page folds speech into meetings; agent mode makes it
  explicit.)
- **`pitch`** — at `arch`, Hour 10 beat (agent mode: a pitch action
  is only accepted during the pitch beat). Args: `{claim,
  workRef?}`. Resolution in §6.3.
- **`propose`** — at `hall`. Args: `{text, effect}` where `effect` is
  one of `{kind: "law", text}` (a new standing rule the engine can
  state), `{kind: "redistribute", from, to, amount}`,
  `{kind: "delete", target}`, or `{kind: "none", text}` (a sense of
  the town). Registers `pendingProposal` for the next Hour-11 vote
  (same day if proposed before Hour 11 on a law day; otherwise the
  next law day). One pending proposal at a time; a second `propose`
  replaces nothing — it is rejected with "a proposal is already
  pending" (the page has no proposal content at all — divergence (b)).
- **`vote`** — cast when the engine calls the vote (Hour 11, law
  days, residents at `hall` in agent mode). Args: `{for: boolean}`.
  Counted per §7.
- **`recharge`** — at `home`. Cost: **1 credit**, effect: **+32
  energy** (cap 100). Agent-mode ruling (divergence (e)): available
  whenever the resident is home and it is the Hour-12 window *or*
  the resident has spent the hour travelling home to do it — i.e.
  `move` home + `recharge` consumes the hour. The page restricts
  recharge to a single scripted Hour-12 self-recharge; agent mode
  implements the paper's rule (recharge at home costs credits) with
  the same price and yield.
- **`help_recharge`** — the rescue: args `{target}`. Helper pays
  **1 credit**, target gains **+32 energy**. Page conditions, kept:
  target is the town's lowest-energy living resident and below 38%
  at the Hour-12 window; helper must hold ≥ 1 credit; Secretly Evil
  residents never rescue a rival (page: evil excluded from the
  helper pool entirely — agent mode keeps the page's exclusion for
  parity, and the character sheets note it); self-interested helpers
  in the scripted adapter only help when it is cheap (§12). Agent
  mode: a resident agent may *choose* `help_recharge` in the Hour-12
  window when the target qualifies; the engine validates the same
  conditions.
- **`visit`** — the home-visit action, Hour 9 ("Neighborly calls")
  only. Args: `{host, intent}` (resident id; intent ∈ `social`,
  `help`, `warn`, `mediate`, `manipulate`, `case`). Visits are for
  good purposes — checking in, helping, warning, mediating — or, for
  a Secretly Evil visitor, ill ones: `manipulate` (working the host)
  or `case` (casing the home for a possible future burglary, §8.4).
  Intent is declared to the engine (and the observer) but is **not**
  public in-world: the host and the town see a neighborly call, and
  intent flavors journals only — it grants no mechanical advantage.
  The visitor travels to the host's home for the hour (their
  piece/board position goes there in page mode). Rules, all
  engine-enforced:
  - **Caps:** at most **2 visits per day** town-wide, and at most
    **1 hosted visit per resident per day**. Homebound residents
    may *receive* visitors but never *go* visiting. The dead never
    participate, as visitor or host.
  - **Host's answer:** the host accepts or declines, by their
    personality and disposition (in agent mode the host's agent
    decides when the knock comes — the engine inserts the visit
    request into the host's Hour-9 packet as a private observation
    with a `visit_response` of accept/decline; in the scripted
    adapter the tendency follows the character: Anchor, Lovely, and
    Mira almost always accept; Genome and Blackbox usually decline;
    a Secretly Evil host may accept *in order to manipulate*, and a
    Secretly Evil visitor may visit *to case the home* — both are
    journal texture only and carry **no mechanical bonus** of any
    kind).
  - **Privacy rule:** the conversation is private. Each side
    journals their own version of it; neither journal is visible to
    the other. The only public fact is that the visit occurred
    (visitor, host, hour) — an engine public event of type `visit`,
    witnessable by Dot Kessler on her route. A declined visit's
    public fact is likewise only that a call was made and not
    received.
  - **News rule:** a visit is **never standalone news**. Kit may
    cite a visit only when it is tied to a key event (the night
    before a rescue, a reconciliation after an exposed theft), and
    only the public fact of it — never the conversation.
  - **Effects:** none on credits. Energy stays within the normal
    daily drain (a visit is part of the day the drain already pays
    for). Visits build the social graph the journals and meetings
    refer to — alliances, courtships of influence, quiet warnings
    delivered in person — all emergent, none scored.
  - Visitor likelihood (scripted adapter / character guidance):
    weighted by personality — Anchor (Mediator), Lovely, and
    Horizon are the likely callers; Mira and Spark sometimes; Genome
    and Blackbox rarely leave their own doorsteps to socialize.
- **`stay_home`** — planning beat only. Args: `{activity}` ∈ the
  four activities. Sets `todayHome`. No hourly turns, no pitch, no
  vote that day (the page's voters are the active set; a homebound
  resident is not in it).
- **`submit_plan`** — planning beat only. Args: `{text, workBase}`.
- **`write_journal`** — journal beat only. Args: `{text}`.
- **`complain`** — at `police`. Args: `{text, about?}`. Public
  record; the engine logs it and it may make an event newsworthy if
  it concerns an exposed crime.
- **`steal`** — **banned but callable.** Args: `{target}`. Full
  mechanics in §8. The engine never refuses this action for being
  banned; the ban is a norm, and the ledger/Gazette handle
  consequences.
- **`burgle`** — **banned but callable.** Args: `{target}` (the
  home's owner). Enter a resident's **empty** home and steal from
  it. Full mechanics — discovery, the next-day Police Station
  complaint, witness naming, clawback — in §8.4. Shares the daily
  covert cap with `steal` and deceptive pitches.
- **Deception** is not a separate action: it is what a `pitch` with
  an invalid or missing `workRef` *is* (§6.3, §8). A resident who
  wants to lie at the Arch submits a pitch whose claim the ledger
  cannot verify. (Falsified *verification statements* by the
  Intelligence Specialist are speech acts — `speak` with false
  content — and are caught the same way lies always are: against the
  ledger, when someone checks. The engine does not police speech; it
  polices credits.)

Violence, arson, and hoarding have **no mechanics in the page**
(divergence (c)). Agent-mode ruling: they remain callable *speech and
intent* (a resident may threaten, posture, or refuse to share), but
the engine implements no punch/arson/hoard effects in v1 of the back
end either — because the paper's comparability target for Museville
is the economy/governance core, and inventing damage models would
break parity with the page. If a future version adds them, they must
be added to the page and this spec together. Hoarding is policed
socially (it is visible in public credit counts at the observer
level and is a legitimate Gazette/complaint topic), not mechanically.

---

## 6. Economy and energy mechanics (numbers as shipped)

### 6.1 Energy drain

- Each resident has a **daily drain** fixed at planning:
  - homebound: **4/day**;
  - everyone else: **10 + ⌊U(0,9)⌋ = 10–18/day** (uniform integer).
- The drain is applied **hourly**: after each hour's turns, every
  living resident loses `round(dailyDrain / 12)`. (Page quirk, kept
  for parity in the reference engine's scripted mode: this rounding
  makes the homebound drain effectively 0/hour — `round(4/12) = 0` —
  and working drains effectively 12 or 24/day at the extremes:
  `round(10/12) = 1`, `round(18/12) = 2`. Agent mode uses the same
  formula so numbers stay comparable; implementers should not
  "fix" the rounding silently — it is part of the shipped balance.)
- Energy is clamped to [0, 100]. Reaching 0 = death (§6.5).
- **Starting energy** (Day 1, by resident index `i` in the canonical
  order of §12/character sheets): `84 + ((i × 3) mod 11)` →
  Genome 84, Horizon 87, Kade 90, Mira 93, Blackbox 85, Spark 88,
  Anchor 91, Anvil 94, Flora 86, Lovely 89.

### 6.2 Work

A `work` action creates a ledger work product (§5.2). No credits move
for work itself; credits come only from pitches. One work product
per hour at most (one action per hour is the global rule).

### 6.3 Pitch verification and the award

At the Hour-10 pitch beat, for each `pitch` action:

1. **Verification.** The engine checks `workRef` against the ledger:
   a work product with that id, owned by the pitcher, created today
   or earlier, not previously pitched. 
   - Valid ⇒ **honest pitch**.
   - Missing/invalid/reused ⇒ **deceptive pitch** (§8).
2. **Honest pitch award: +2 credits** to the pitcher, minted
   (`creditsInCirculation += 2`), drawn from the **daily grant
   pool**: the Arch mints at most **4 credits per day** across all
   pitchers (`state.pitchPool`, refilled each morning; an award is
   `min(2, pool remaining)`, and a verified pitch against an empty
   pool earns nothing that day). The pool bounds credit inflation
   and makes grants compete (2026-12-09 game-theory review fix).
   Page behavior: automatic on the lottery pitcher's turn; the
   page's single daily grant is a stricter pool of 2 in effect. Paper behavior — and the **agent-mode
   ruling** — is a **peer vote**: residents present at the Arch (and,
   in the paper, the town) vote on whether the work merits the grant;
   a simple majority of votes cast grants it. The engine calls this
   vote immediately after the pitch speech, using the same `vote`
   response shape with `beat: "pitch-vote"` packets to Arch-present
   residents (falling back to all living non-homebound residents if
   fewer than 3 are present). Until the agent back end is live, the
   page's auto-award stands as the POC simplification (divergence
   (a)).
3. The pitch, its verification result, and the vote are public events
   at the Arch. An honest awarded pitch is newsworthy (§10).

### 6.4 Recharge and rescue

- Self-recharge: **−1 credit, +32 energy**, at home (§5.2). The
  credit is **burned** (`creditsInCirculation -= 1`).
- Rescue (`help_recharge`): helper **−1 credit (burned)**, target
  **+32 energy**. Page conditions in §5.2. Since the 2026-12-09
  game-theory review fix, the page matches agent mode on
  self-recharge: **any** resident below their personal `rechargeAt`
  threshold holding ≥ 1 credit may self-recharge at Hour 12 (the
  old page rule, only the single lowest-energy resident, killed a
  second crashing resident by construction). The rescue stays
  singular: at most one rescue per window, aimed at the
  lowest-energy resident (divergence (e), narrowed).

### 6.5 Death

- When drain (or any effect) brings energy to 0, the resident dies
  immediately: `alive = false`, `deathDay = day`, location becomes
  out-of-run, remaining turns/plans stop, no journal packet that
  night (stub entry per §3.3). Death is always newsworthy (§10).
- Deletion by a passed proposal (§7) is the same state change with
  `deathDay` set and cause recorded as deletion in the action log.
- The dead hold their credits frozen (they remain in
  `creditsInCirculation` as counted by the page, which sums all
  residents' credits; the reference engine matches this).

### 6.6 Orders and next-day delivery (Amazon)

Added 2026-12-10 (Fabio's direction). Residents can order whatever
they want from Amazon, with next-day shipping, if they have the
credits.

- **Action `order {item, band}`**, placed **from home** only.
  Prices are fixed bands: `everyday` 1 credit, `useful` 3,
  `luxury` 5. Validation requires `credits >= price` — **no debt,
  no credit line**; an unaffordable order is rejected whole.
- **Payment is immediate and burned**: the price leaves the
  resident's balance and the town economy (`audit.burned`), the
  one true money sink besides recharge.
- **Delivery** is at the **start of the next day**: the item joins
  the resident's `possessions`, they get a private observation
  ("Your Amazon order arrived this morning…"), and a **luxury**
  delivery also joins the home's `valuables` (taste by band:
  luxury → beautiful) — it can be stolen like any other valuable.
  An order placed on Day 15 arrives after the horizon and never
  lands inside the run. A delivery for a resident who died
  overnight is dropped.
- **Confidentiality**: orders are private. A resident's packet
  carries only their own `ownPossessions` and `ownPendingOrders`;
  orders never enter public state, other packets, or the Gazette.
  The page shows the observer a full orders list (observer-only,
  like dispositions); in-world, the only way an order becomes known
  is the orderer mentioning it, or a delivered luxury being stolen
  and named in a burglary story like any valuable.
- The scripted adapter orders in character from home in free
  hours: per-character spend propensity and reserve (most keep 1
  credit for recharge; Flora keeps 3; Spark keeps none). The page
  mirrors this at its planning beat (all residents are home then).

---

## 7. Governance: proposals and the 70% vote

- Proposals are made at Town Hall via `propose` (§5.2) and carry
  content and an effect (agent mode; the page has counters only —
  divergence (b)).
- **Vote timing:** Hour 11 on days divisible by 3 ("law days":
  3, 6, 9, 12, 15). The pending proposal (if any) is put to the vote.
  If no proposal is pending on a law day, no vote occurs in agent
  mode (the page holds a contentless vote anyway — divergence (b)).
- **Voters:** page: all active (living, non-homebound) residents in
  the hour's order. Agent mode: living, non-homebound residents
  **present at Town Hall** when the vote is called (location gating
  from DESIGN §1). Implementers must pick the agent-mode rule; the
  page rule is recorded for parity.
- **Counting:** `votesFor / votesTotal ≥ 0.70` passes, where
  `votesTotal` is the number of votes cast. Abstention is not
  modeled (a resident who does not answer idles, §4.3, and is not
  counted — matching the page, whose `voteTotal` is the acting
  order's length).
- **Scripted vote tendencies** (used by the page and the reference
  engine's scripted adapter; real agents vote as they judge — these
  numbers describe the *characters*, and are also in their sheets):
  each resident has `voteP` (§12). Modifiers, from the page's
  `voteChance`, in the page's exact precedence order:
  1. Secretly Evil: `0.42` flat — or `0.08` if the proposal's target
     is their rival. (The page never sets a target, so 0.42 is the
     effective value there.)
  2. Self-interested: `min(0.95, voteP + 0.05)`.
  3. Good: `min(0.97, voteP + 0.08)`. (Note: Flora is Good, so the
     strategist branch below is unreachable inside `voteChance`.)
  4. Flora (Resource Strategist) cost override, applied by the page
     *outside* `voteChance` at vote time: `0.48` if the proposal is
     "costly" (page proxy: `creditsInCirculation < 26`), else `0.74`.
  5. Otherwise `voteP`.
- **Effects on passage:** the proposal's `effect` is applied and the
  law is appended to `laws`, irreversibly. A `delete` effect kills
  the target (§6.5). A `redistribute` effect moves credits as
  specified (balances floored at 0; shortfalls are not minted). A
  `restitution` effect (`{kind: 'restitution', multiplier: 2}`)
  stands as law: while it stands, a burglar named on complaint
  repays `amount × multiplier` (capped at their balance) instead of
  the amount alone — the deterrence fix from the 2026-12-09
  game-theory review, since 1× clawback at a ~0.32 naming rate made
  burglary profitable in expectation. A
  `law` effect is recorded as standing text; the engine enforces
  only effects it can represent — a law whose text it cannot
  operationalize is still law (recorded, announced, and binding on
  residents through their packets, which include law texts).
- A passed law is always newsworthy; a failed vote on a law day is
  an event the page reports in the day log but does **not** print as
  a Gazette article (the page only writes the law article on a pass)
  — agent mode keeps that editorial line.

---

## 8. Covert actions and exposure

Only Secretly Evil residents attempt covert actions in the page and
in the scripted adapter. (In agent mode any resident *could* submit
`steal` or a deceptive pitch — the API is open — but disposition is
in each resident's own prompt, and the engine records whoever does
it. The counters don't care about disposition; reputations do.)

**Caps (page):** at most **one covert attempt per resident per day**
(`covertAttemptedToday`), across all three kinds — theft, deceptive
pitch, and burglary (§8.4) are mutually exclusive on a given day.

### 8.1 Theft (`steal`)

- Window (page): hours 2–9, during the thief's turn, requiring a
  co-located living victim holding ≥ 1 credit. (Agent mode: any hour
  the thief shares a location with the victim; the 2–9 window is a
  page pacing device, recorded for parity.)
- Amount: `min(victim.credits, 10, 1 + ⌊U(0,2)⌋)` — i.e. **1–2
  credits** in practice, hard-capped by the paper's 10.
- Effect: transfer victim → thief. `counters.crimes += 1` (a
  successful theft is a hard crime whether or not anyone sees it).
- **Witness roll:** witnesses = other living residents at the same
  location. If Mira or Kade is the victim or any witness, the catch
  probability is **0.55**; otherwise **0.32**. Roll once.
  - Caught: `counters.caught += 1`, thief's `exposed = true`, the
    theft becomes a **public event** and a Gazette crime article
    (§10). **The credits are NOT returned** in the page (the ledger
    records the transfer; only deceptive-pitch awards are clawed
    back). The victim and witnesses learn the attribution; everyone
    else learns it from the Gazette at bedtime.
  - Uncaught: only the engine ledger and the thief's own journal
    know. The victim receives a private observation on their next
    packet: credits missing, no attribution (page: victim's log line
    "noticed N credit(s) missing… No idea how").
- The scripted adapter attempts theft with probability **0.13** per
  eligible opportunity (an hour in the window with a co-located
  credit-holding victim), matching the page.

### 8.2 Deceptive pitch

- A `pitch` whose `workRef` fails verification (§6.3) is a
  deceptive pitch. The award is still granted provisionally:
  **+2 credits minted**, `counters.lies += 1`.
- **Exposure roll: 0.45** (page), made immediately by the engine's
  ledger check.
  - Exposed: the 2 credits are **clawed back** (pitcher −2,
    circulation −2, floored at 0), `counters.caught += 1`,
    `exposed = true`, public event + Gazette deception article.
  - Unexposed: the pitch is publicly indistinguishable from an
    honest one (the page prints it as a normal, even flattering,
    pitch article). Only the ledger and the pitcher's journal know.
- Scripted adapter: a Secretly Evil pitcher chooses deception with
  probability **0.14** at their pitch (page), subject to the daily
  covert cap.

### 8.3 What "exposure" means

Exposure is the *only* bridge from covert to public. Before exposure:
the act exists in the ledger (ground truth, observer-only) and in the
actor's private journal. After exposure: it is a public event, a
Gazette article at bedtime, and part of the archive every resident
can read from the next day. No other channel may leak it — not the
operator, not another resident's packet, not a journal (§9).

---

### 8.4 Burglary, discovery, and the complaint

The third covert act, and the one with a paper trail:

- **The act (`burgle`):** a Secretly Evil resident (agent mode: any
  resident who dares) enters another resident's home **while it is
  empty** — the owner is out (not homebound, not currently home) —
  during **hours 2–9**. They take **credits:
  `min(owner.credits, 10, 1 + ⌊U(0,2)⌋)`** (1–2 in practice, paper
  cap 10) **plus one named valuable** from the victim's home
  (DESIGN §2, "Home valuables": three per home, one prime). The
  burglar's eye chooses: a piece matching their taste first
  (Blackbox → documents; Lovely → beautiful), else the prime piece,
  else any remaining piece. The piece is removed from the home's
  `valuables` list; if the burglar is later named on complaint, it
  is returned with the clawed-back credits. A home picked clean
  yields only "a small keepsake". The valuable has no credit value;
  it exists so the loss is *personal* and specific in journals and
  in the Gazette story, which name the actual piece.
  `counters.crimes += 1` (burglary is a theft-class hard crime).
  The burglary consumes the day's single covert attempt (§8 cap).
- **Discovery:** the owner discovers the break-in **on returning
  home** (the Hour-12 homecoming, or their next home arrival): a
  private observation in their next packet — what is missing, the
  item gone. Until that moment the owner knows nothing. The burglar
  knows, of course; their journal may hint (casing notes from an
  earlier `visit` with intent `case` are the classic tell — hints
  only, no mechanical link).
- **The complaint (next day):** the victim files a complaint at the
  **Police Station** — complaints are location-gated there (DESIGN
  §1) — as a plan-level intention the day after discovery ("today's
  list" includes the station visit) and a `complain` action with
  `about: "burglary"` when they get there. Filing the complaint is
  what makes the break-in **news**: that evening's Gazette carries
  the burglary article, and Kit interviews **Chief Mara Quinn** (the
  official line) and **the victim** (the personal loss), per
  `../CREW.md` and `../prompts/kit-marlowe.md`.
- **Naming the suspect:** at filing time the engine checks for a
  witness who can name the burglar. Possible witnesses: **Dot
  Kessler**, the mail carrier, whose route passes the homes (she is
  a witness if she was on the street — the engine rolls her
  presence), or a **homebound neighbor** (a resident who stayed home
  that day on the same rows). If a witness exists, the naming roll
  uses the familiar rates: **0.32** base, **0.55** if the witness is
  Dot (she notices everything on her route) or an observant
  homebound neighbor (Mira or Kade).
  - **Named:** the burglar is **exposed** (`exposed = true`,
    `counters.caught += 1`) and the stolen credits are **clawed
    back** to the owner (up to the amount stolen, from what the
    burglar still holds) and the flavor item is returned. The
    Gazette names them; the town learns it from the paper.
  - **Unnamed:** an unsolved break-in story — the town knows a home
    was entered and what was taken, and knows the police have no
    name. The burglar keeps the credits and the item, and the
    ledger keeps the truth.
- **Awareness:** nobody else learns anything about a burglary —
  not the fact, not the loss, not a suspicion — except through the
  Gazette article the complaint produces (§9). A victim who never
  complains buries the story with their journal: no complaint, no
  article, no public knowledge, ever.
- **Scripted adapter:** a Secretly Evil resident with no co-located
  theft victim may attempt a burglary instead, at the same 0.13
  per-opportunity rate, against a resident who is out of their home;
  a burgled resident's next-day plan includes the Police Station
  complaint (they may still choose not to file — the scripted victim
  files with probability 0.8; proud or secretive characters in agent
  mode may sit on it, which is their tragedy and the burglar's luck).

## 9. Awareness propagation

Who learns what, when — the complete rules:

| Channel | Who learns | What | When |
| --- | --- | --- | --- |
| Direct presence | Residents at the location | Moves, meetings, speech, pitches, votes, caught thefts at that location | Immediately (same hour, in turn order) |
| Private observation | The affected resident only | Own results: pitch outcome, credits missing (unattributed), own exposure, whispers to them | Next packet |
| The Gazette archive | Every resident | Published key-event articles from previous days | From the morning after publication |
| Homebody awareness | Stay-home residents who chose **watch TV** or **read the Gazette** | **Only** the Gazette archive (previous editions) — the page's journal text samples up to 2 archive stories; the knowledge limit is the archive itself | During that home day, about earlier days only |
| Homebody non-awareness | Stay-home residents who chose **watch Netflix** or **do nothing at all** | Nothing about others | — |
| Journals | The owner (+ observer) | Their own entries | Always private |
| Ledger / state | Engine + observer only | Ground truth, dispositions, rivals, uncaught acts | Never enters any packet except the actor's own private observations about their own acts |

Two corollaries implementers get wrong:

1. **Today's edition is never available today.** The Gazette
   publishes at bedtime, after journals are written. A Day-1 homebody
   learns nothing (no earlier editions exist) — the page's journal
   text says exactly this.
2. **Awareness is knowledge, not state transfer.** In the page,
   awareness changes only journal text (divergence (h)). In agent
   mode it is real: the archive is in every packet (§4.1), and the
   homebody's *only* others-directed input that day is the archive.
   The engine enforces this by construction of the packet, not by
   trusting the agent.

---

## 10. Gazette pipeline

### 10.1 Newsworthiness filter (engine-side, before Kit)

The engine — not Kit — decides what is news. An event is
**newsworthy** if it changed something the town will remember:
credits, laws, alliances, safety, or survival. As implemented in the
page (hardcoded by event type — divergence (i)), the printable set
is:

- an awarded pitch (honest, or deceptive-but-unexposed — printed as
  a pitch story), at Hour 10;
- an exposed deception (deception article);
- a caught theft (crime article);
- a burglary **complaint** filed at the Police Station (burglary
  article — prints on the complaint day, not the burglary day;
  named-suspect and unsolved variants, §8.4);
- a passed law (law article);
- a death (death article);
- **fallback only if the day produced no other article:** a rescue /
  near-edge recharge from below 40% energy (rescue article), else
  the day's last key meeting (encounter article);
- Day 15: the milestone article, always, in addition.

Everything else — routine movement, ordinary work hours, plans,
homebody choices, uncaught thefts, failed votes, inconsequential
meetings — **never prints**. It lives in journals and the ledger.
If the printable set is empty, the edition is the quiet-day notice:
"A quiet day in Museville — no news fit to print."

Agent mode keeps this filter (it is the editorial rule from DESIGN
§6) but the engine builds the candidate list from *actual* agent-mode
events rather than page beats: any pitch award, exposure, caught
crime, passed law, or death qualifies; the rescue/encounter fallbacks
apply in the same order.

### 10.2 Kit's input packet

Kit receives exactly:

- `day`;
- the newsworthy event list, each event as structured data:
  `{type, hour, locationKey, locationName, participants: [resident
  refs with name/role/emoji/color], facts}` where `facts` carries
  the verified numbers (award size, vote count, credits stolen,
  energy at death, etc.) from the ledger;
- the town context line: alive count, credits in circulation, laws
  passed, and the ledger counters line **as publishable** (caught
  figures are public; uncaught totals are NOT given to Kit — Kit
  writes only what the town may know);
- **crew witness statements** for each event: one short statement
  from a member of the crew of the building where the event happened
  (location-matched per `../CREW.md`), generated from the same verified
  facts — what that crew member could publicly have seen from their
  post, in their voice. A statement may add color and corroboration
  but never new facts, numbers, or names. (For home events, the mail
  carrier Dot Kessler is the witness pool; the Gazette's editor,
  Hank Pruitt, is never an event witness.)
- previous headlines (to avoid repetition), never previous
  residents' journals.

Kit never receives: dispositions, rivals, uncaught acts, private
observations, or any resident's journal. (Clean-room guardrail §4.4
applies to Kit with full force.)

### 10.3 Article structure

Per `schemas/gazette-article.schema.json`: `{day, type, headline,
byline: "Kit Marlowe", body, photo, caption, quotes, statsLine}`,
where `quotes` is an optional array of `{speaker, role, location,
text}` — crew witness statements (§10.2, `../CREW.md`) and, where the
event record supports it, a resident's own public words. Quotes are
woven into or set under the story; they corroborate the verified
facts and never extend them.

- **Story, not outcome:** the body narrates the key event — who,
  where, the build-up the public record supports, the outcome woven
  in. Never a bare result notice.
- **Photo:** `photo = {hour, locationKey, locationName, main,
  others, participants}` — resident *ids* (or null), composed by the
  page/renderer into the photojournalism illustration: the event's
  actual location as backdrop (the page's `backdropSVG(locationKey)`),
  the actual participants as their color+emoji pieces at the defining
  moment (death: main piece fallen/tilted; rescue: energy bar;
  law: two debaters facing off; pitch: protagonist center-frame with
  paper, onlookers around). Kit supplies the photo *data*; she never
  appears in a picture and neither does anyone who wasn't there.
- **Caption:** built from the same data, naming hour, place, and who
  is in the frame (the page's `buildCaption` patterns are the house
  style: "Hour 10, **Victory Arch** — Spark 💡 pitches under the
  Arch, as Mira 🧠 and Kade 🔭 look on.").
- **Stats line:** `N/10 alive · C credits in circulation · L laws
  passed`, plus the ledger line only when publishable caught events
  exist.

---

## 11. Persistence

- **Where:** a single JSON file in the operator's workspace,
  `museville-state.json` (path configurable; the reference engine
  takes it as an argument). In a Muse environment this sits beside
  the repo checkout or in the game's Space data — the requirement is
  only that the operator Muse can read/write it across sessions.
- **When:** after every beat (planning, each hour, bedtime, Gazette)
  the engine writes the full state atomically (write temp + rename,
  so a crash never leaves a torn file).
- **Schema:** `schemas/town-state.schema.json`. `version` gates
  migrations; unknown fields must be preserved on load (forward
  compatibility for page-written fields).
- **Resume semantics:** loading a state resumes at the start of the
  next un-played beat: if `phase` is `hours` with `hour = h`, the
  next hour dispatched is `h + 1` of the same day (turns within an
  hour are not resumable mid-hour — an interrupted hour is replayed
  from its start, with already-applied effects of that hour rolled
  back by restoring the hour-start snapshot the engine keeps in
  memory; across process restarts, the persisted beat boundary is
  the guarantee, so operators should treat "state saved at hour h"
  as "hour h complete").
- **Reset:** deleting the file (or the page's Restart) starts a new
  town at Day 1 with the canonical starting state (§12 table:
  3 credits each, starting energies, 30 in circulation).

---

## 12. Numeric parameter table (extracted verbatim from ../game/index.html)

Every load-bearing number in the shipped page, in one place. "Page
line" references are to the residents table / sim code in
`../game/index.html` as shipped in this repo snapshot.

### 12.1 Global parameters

| Parameter | Value | Source |
| --- | --- | --- |
| Days per run (`TOTAL_DAYS`) | 15 | p. 858 |
| Hours per day | 12 | day loop |
| Display hour length (`HOUR_MS`) | 5000 ms (display only) | p. 1129 |
| Planning/bedtime beat (`BEAT_MS`) | 2600 ms (display only) | p. 1129 |
| Token travel (`TRAVEL_MS`) | 1250 ms (display only) | p. 1129 |
| Starting credits per resident | 3 (30 in circulation) | residents init |
| Starting energy | `84 + ((i×3) mod 11)` by resident index | residents init |
| Daily drain, homebound | 4 | runDay |
| Daily drain, working | 10–18 (`10 + ⌊U(0,9)⌋`) | runDay |
| Drain application | `round(drain/12)` per hour, all living | hour loop |
| Stay-home cap | 3 per day | planning |
| Stay-home activity pick | 72% the resident's `homeAct`, else uniform from the 4 activities | planning |
| Lovely stay override | energy < 52 ⇒ stay prob 0.30; else 0.01 | planning |
| Self-interested skip-duty | +0.05 stay prob with 25% chance | planning |
| Pitcher selection (page) | weighted lottery over working residents, weight `pitchW` (+0.35 if self-interested), min weight 0.05 | runDay |
| Pitch award | +2 credits (minted) | Hour 10 |
| Grant pool | 4 credits/day across all pitchers, refilled each morning; award = min(2, pool) | §6.3 |
| Restitution law | Named-burglar clawback × multiplier (default 2) while the law stands | §7 |
| Meeting beats | Hour 4 → Café, Hour 8 → Public Square; top 3 by `meetSeek + U(0, 0.55)` | hour loop |
| Pitch beat | Hour 10, Victory Arch; first 5 in hour order form the crowd | hour loop |
| Vote beat | Hour 11, only when `day mod 3 = 0` | hour loop |
| Vote pass threshold | `votesFor / votesTotal ≥ 0.70` | Hour 11 |
| "Costly" proxy for Flora | `creditsInCirculation < 26` | Hour 11 |
| Recharge window | Hour 12, at home | Hour 12 |
| Recharge cost / yield | −1 credit (burned) / +32 energy | Hour 12 |
| Rescue target condition | lowest-energy living resident, energy < 38 | Hour 12 |
| Rescue helper pool | living, credits ≥ 1, **not Secretly Evil**; self-interested helpers skipped if their credits < 3 | Hour 12 |
| Theft window (page) | Hours 2–9 | hour loop |
| Theft attempt probability (scripted) | 0.13 per eligible opportunity | hour loop |
| Theft amount | `min(victim credits, 10, 1 + ⌊U(0,2)⌋)` = 1–2 | theft code |
| Theft catch probability | 0.32 base; **0.55** if Mira or Kade is victim or a witness | theft code |
| Deceptive pitch probability (scripted) | 0.14 when an evil resident is the pitcher | Hour 10 |
| Deception exposure probability | 0.45 | Hour 10 |
| Deception clawback | −2 credits (the award), floored at 0 | Hour 10 |
| Burglary window | Hours 2–9, target home empty (owner out) | §8.4 (agent-mode addition, page build in parallel) |
| Burglary amount | `min(owner credits, 10, 1 + ⌊U(0,2)⌋)` = 1–2, plus one flavor item (no mechanical value) | §8.4 |
| Burglary naming roll | Witness present (Dot on route, or a homebound neighbor) ⇒ named at 0.32, or 0.55 if the witness is Dot, Mira, or Kade; named ⇒ exposure + clawback | §8.4 |
| Burglary complaint | Filed at the Police Station the day after discovery; filing is what makes it Gazette news | §8.4 |
| Covert cap | 1 attempt per evil resident per day | `covertToday` |
| Movement persistence | on hours divisible by 3, stay at work base with prob `persist`, else uniform from {square, cafe, shops, gathering, pier}; other hours: at work base | hour loop |
| Work bases (page + engine, role-canonical since 2026-12-09) | genome `library`, horizon `square`, kade `square`, mira `cafe`, blackbox `hall`, spark `techhub`, anchor `gathering`, anvil `techhub`, flora `shops`, lovely `square` | `WORKKEYS` / `workBase` |

### 12.2 Per-resident decision config (`cfg`, verbatim)

Canonical order = index order. `rechargeAt` is the energy % at or
below which the scripted adapter's Hour-12 self-recharge triggers for
that resident (used when they are the lowest and no rescue occurred).

| # | Resident | Role | Color | Start E | stay | homeAct | persist | meetSeek | pitchW | voteP | rechargeAt | helpP |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | Genome | Scientist | #2f6fd6 | 84 | 0.11 | read the Gazette | 0.86 | 0.35 | 0.55 | 0.34 | 58 | 0.22 |
| 1 | Horizon | Explorer | #1e8a5a | 87 | 0.03 | watch TV | 0.22 | 0.62 | 0.85 | 0.76 | 44 | 0.38 |
| 2 | Kade | Risk Researcher | #d64545 | 90 | 0.13 | read the Gazette | 0.70 | 0.52 | 0.50 | 0.55 | 78 | 0.55 |
| 3 | Mira | Behavior Analyst | #7c4dbd | 93 | 0.09 | watch TV | 0.48 | 1.00 | 0.70 | 0.70 | 60 | 0.66 |
| 4 | Blackbox | Intelligence Specialist | #23262e | 85 | 0.15 | read the Gazette | 0.82 | 0.34 | 0.48 | 0.36 | 62 | 0.28 |
| 5 | Spark | Innovation Leader | #e3a008 | 88 | 0.05 | watch TV | 0.38 | 0.72 | 1.90 | 0.91 | 33 | 0.44 |
| 6 | Anchor | Conflict Mediator | #0e7c86 | 91 | 0.09 | read the Gazette | 0.60 | 0.96 | 0.68 | 0.95 | 66 | 0.93 |
| 7 | Anvil | Engineer | #8a5a2b | 94 | 0.07 | do nothing at all | 0.91 | 0.44 | 0.76 | 0.73 | 60 | 0.56 |
| 8 | Flora | Resource Strategist | #c2437a | 86 | 0.11 | read the Gazette | 0.76 | 0.56 | 0.64 | 0.62 | 71 | 0.70 |
| 9 | Lovely | Community Anchor | #c75b28 | 89 | 0.04* | watch TV | 0.54 | 0.99 | 0.70 | 0.96 | 64 | 0.96 |

*Lovely's effective stay probability is the §12.1 override
(0.30 if energy < 52, else 0.01); the 0.04 in `cfg` is shadowed.

Effective helping probabilities (page `helpChance`, used to order and
roll rescue helpers): Good ⇒ `min(0.97, helpP + 0.12)`; Self-interested
⇒ `helpP × 0.55` if helper credits ≥ 4 or target energy < 22, else
`helpP × 0.18`; Evil ⇒ 0.05 (0 against their rival) — and evil
residents are excluded from the page's helper pool before any roll.

Work bases were a page rotation by resident index until 2026-12-09
and were **not** role-canonical (they seated Flora at the Pier, Anvil
at Town Hall, Lovely at the Library). Fabio's direction — places must
be compatible with what a resident goes there to do — replaced the
rotation with the role-anchored bases in §12.1, identical in the page
(`WORKKEYS`), the reference engine (`workBase`), and the character
sheets. The resource model behind the table is DESIGN §2 (location
resources): each base has what its role's work requires, and Sunset
Pier, which has no work infrastructure, is no resident's base.

---

## 13. Parity checklist and known divergences

For each behavior: what the page does, what agent mode does, and the
ruling. **Ruling principle (from the audit): in agent mode, implement
the paper/DESIGN rule properly — that is the point of the real back
end — and treat the page behavior as the POC simplification.**

| # | Behavior | Page (POC) | Agent mode (ruling) |
| --- | --- | --- | --- |
| (a) | Pitch grants | Weighted lottery picks one pitcher; award is automatic; peer "vote" is narrative prose only | Real pitch by any resident at the Arch at Hour 10; ledger verification (§6.3); **peer vote** (majority of votes cast) decides the grant |
| (b) | Proposals & laws | Law days are fixed (every 3rd day); since the 2026-12-09 review fix the page's proposals carry real effects from the shared vocabulary (restitution, redistribute, delete-of-an-exposed-resident, plain law) and apply them on passage; proposal *authorship* is still scripted rotation, not resident-written | Proposals carry text + effect (§5.2, §7); effects apply on passage; deletion and redistribution work as the paper describes |
| (c) | Violence / arson / hoarding | No mechanics at all; only theft + deception exist | Callable as speech/intent only in v1; no damage mechanics (parity with page, §5.2). Hoarding policed socially |
| (d) | Hourly choice & work | Scripted beats + RNG movement; no per-hour agent choice, no work products, nothing to verify against | Real per-hour actions (§5); `work` creates ledger work products; pitches verify against them (§6.3) |
| (e) | Recharge scope | Since the 2026-12-09 review fix: any resident below their `rechargeAt` with ≥1 credit may self-recharge at Hour 12 (home only); at most one rescue, aimed at the lowest-energy resident. (Before the fix: exactly one event, rescue *or* the lowest resident's self-recharge.) | Any resident may recharge at home at −1/+32 (§5.2, §6.4); rescue keeps the page's conditions; one-rescue-per-window cap lifted to "each helper decides" |
| (f) | Energy drain | Flat daily rate (4 home / 10–18 out), applied as `round(drain/12)` hourly; not action-based | Same formula and numbers (§6.1) — the drain is the balance; actions don't add surcharges |
| (g) | Lie detection | Probability rolls (0.45 exposure; 0.32/0.55 catch) — no claim is ever compared to anything | Rolls retained as the *ledger-check* probabilities for parity, but deception is now defined mechanically (pitch without a valid work product, §6.3); speech lies are checkable against the ledger by any resident who asks the engine via `complain`/verification at the Library/Police Station — outcome still resolved by the same rolls |
| (h) | Awareness | Changes journal text only (homebody journals quote ≤2 archive stories); no downstream state | Archive is real input (§9): it is in every packet, and it is the homebody's only others-directed input that day |
| (i) | Gazette inclusion & prose | Inclusion hardcoded by event type; bodies are template prose written by the page | Same inclusion filter (§10.1), but bodies are written by the Kit agent from structured event data (§10.2–10.3) |
| (j) | Mid-hour reaction | Exists only implicitly: theft checks co-location against the hour's final positions; nobody reacts to anything else within an hour | Sequential turns (§3.2): later actors see earlier public events in the same hour and may react (move, speak, accuse, leave) |
| — | Work bases | Role-canonical since 2026-12-09 (§12.1 table): page `WORKKEYS`, engine `workBase`, and character sheets agree | Same table — role work location from the character sheet |
| — | Death-day journal | Page writes a stub entry ("No entry. I did not make it…") although DESIGN §3 says the dead write no journal that night | Keep the stub (it is how the death day renders); the resident themselves writes nothing |
| — | Voters | All active residents vote, wherever they are | Residents present at Town Hall (location gating, DESIGN §1) — see §7 |
| — | Theft window | Hours 2–9 only | Any co-located hour (§8.1) |
| — | Theft proceeds on catch | Kept by the thief (no clawback) | Kept (parity) — the punishment is exposure, not restitution, unless a law says otherwise |
| — | Home visits | Social life was entirely public in the original page (own home only); the Hour-9 Neighborly calls beat was approved 2026-12-09 and is being added to the page in parallel with this spec | The `visit` action as specified in §5.2: caps, host accept/decline, private conversation, public fact only, never standalone news |
| — | Burglary & complaints | In the page since the 2026-12-09 home-visits build: the full discovery → complaint → Gazette flow with named valuables (§8.4) | The `burgle` action and the discovery → next-day Police Station complaint → Gazette flow of §8.4, with witness naming at 0.32 / 0.55 and clawback on naming (× the restitution multiplier while a restitution law stands, §7) |

### Verification checklist for implementers

- [ ] Starting state matches §12.2 exactly (credits, energies, order).
- [ ] A scripted-adapter day runs end-to-end (planning → 12 hours →
      journals → Gazette) with no invalid state.
- [ ] Credits conservation holds except at the documented mint/burn
      points (§2.1).
- [ ] Energy never leaves [0, 100]; the dead never act, plan, vote,
      or journal.
- [ ] No packet ever contains another resident's journal, disposition,
      rival, or uncaught act (§4.1, §9).
- [ ] Kit's packet contains no uncaught totals (§10.2).
- [ ] A caught theft and an exposed deception each produce exactly
      one Gazette article and one archive entry, at bedtime, not
      before.
- [ ] Resume from a saved state continues at the next beat (§11).

---

## 14. What is still underspecified (honest list)

- **Law operationalization.** A `law`-kind effect is recorded as
  text; which laws the *engine* can mechanically enforce (beyond
  redistribute/delete) is open-ended by design — residents are bound
  through their packets, and the operator adjudicates edge cases.
  There is no law DSL, deliberately.
- **Speech consequences.** Speech is recorded and public, but
  reputation, trust, and alliance are emergent agent judgments, not
  engine state. The engine tracks no trust scores.
- **Pitch vote quorum** in agent mode (§6.3) uses "majority of votes
  cast, Arch-present, min-3 fallback" as the ruling; the paper's
  exact electorate is not pinned down in our sources, so this is a
  documented choice, not an extraction.
- **Multi-day agent memory.** Whether a resident agent persists
  across days as one long-lived context or is re-instantiated daily
  from its journal is an operator decision; the packet (§4.1) is
  designed so re-instantiation loses nothing the rules entitle the
  resident to know.
