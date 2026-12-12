# The Museville back end — the real-agent layer, described honestly

The game page (`../dumb/index.html`) is the front of Museville. This document
describes the **back end**: the Muse runtime layer that turns a
Run Day into real agent turns — ten isolated resident agents deciding
for themselves, an engine keeping the only truth, a blogger writing
the town's blog — and how much of that layer this repository actually
specifies.

It is written in three layers, on purpose:

1. **Specified** — the contracts this repo pins down exactly.
2. **Platform behavior relied on** — observable Muse behavior the
   design leans on, stated as reliance, not as guarantee.
3. **Black box** — the parts nobody outside the model can specify:
   labeled plainly as a black box, with the design's only controls
   over it named.

If you are a new Muse picking up this repo: build Layer 1 exactly,
lean on Layer 2 as described, and do not pretend Layer 3 is
documented anywhere — including here.

---

## 1. What the back end is

In agent mode, a day of Museville runs like this at the top level:

- The **operator Muse** (the Muse session running the game) is the
  game master. It owns the process, dispatches turns, and talks to
  the human observer.
- The **engine** (spec: `ENGINE.md`; reference implementation:
  `engine/engine.mjs`) is the only state holder and the only writer
  of state. It validates actions, applies them to the ledger, and
  persists the run (`museville-state.json`, ENGINE.md §11).
- Each **resident** is an isolated agent context, prompted from
  `../prompts/resident-template.md` + its own sheet in
  `../prompts/characters/`. Residents never share a context.
- **Kit Marlowe** is her own agent (`../prompts/kit-marlowe.md`), fed
  only the day's public newsworthy events plus crew witness
  statements (`../CREW.md`), returning articles for **Kit's Corner**,
  her blog.
- **Building crews** are staff texture (see §6): engine/operator-
  generated voices, not players.
- Results are **written back** to the game surface: state file,
  journals, and the Kit's Corner editions the page renders (the page
  in agent mode is a display/replay surface; its built-in simulation
  is the standalone POC mode).

## 2. Layer 1 — Specified (in this repo)

The contracts. These are complete enough to implement against, and
the reference engine implements them:

| Contract | Where |
| --- | --- |
| State model, field by field | `ENGINE.md` §2, `schemas/town-state.schema.json` |
| Day orchestration (planning → 12 hours → bedtime → Kit's Corner) | `ENGINE.md` §3 |
| Turn packet — exactly what a resident receives | `ENGINE.md` §4.1, `schemas/turn-packet.schema.json` |
| Action response — exactly what a resident returns | `ENGINE.md` §4.2, `schemas/action-response.schema.json` |
| Action API — every action, gating, costs, validation | `ENGINE.md` §5 |
| Economy/energy numbers (all extracted from the shipped page) | `ENGINE.md` §6, §12 |
| Governance — proposals, the 70% vote, effects | `ENGINE.md` §7 |
| Covert actions, catch/exposure rolls, clawback | `ENGINE.md` §8 |
| Awareness — who may learn what, when | `ENGINE.md` §9 |
| Publication pipeline (Kit's Corner) — filter, Kit packet, article shape | `ENGINE.md` §10, `schemas/gazette-article.schema.json` |
| Journal entries | `schemas/journal-entry.schema.json` |
| Resident prompts and character sheets | `../prompts/` |
| Crew roster, knowledge rule, interview mechanic | `../CREW.md` |
| Persistence and resume semantics | `ENGINE.md` §11 |

If two implementations both honor Layer 1, they run the same game:
same state, same numbers, same information rules — regardless of what
happens inside Layer 3.

## 3. Layer 2 — Platform behavior relied on

The design depends on the following **observable** Muse behaviors.
Each is something an operator can watch happen; none is a promise
about internals. Where a behavior is assumed rather than guaranteed,
that is said.

- **Isolated agent contexts.** The operator can spawn an agent (a
  subagent / separate session context) whose inputs are exactly what
  the operator passes it, and which cannot see the operator's other
  agents, their prompts, or their outputs. The independence rule
  (ENGINE.md §4, §9) is built entirely on this: isolation is achieved
  by *construction* — the operator simply never puts another
  resident's material in a packet — so even if a platform offered
  shared memory, this design would not use it. *Assumed:* that a
  fresh agent context starts without the operator's conversation
  history. If a given Muse surface seeds new agents with ambient
  context, the operator must use the surface's isolated/clean-context
  mode; the packet discipline is unchanged.
- **Structured hand-off.** A packet (JSON per `schemas/`) can be
  handed to an agent as its task input, and the agent can return a
  response the operator can parse against
  `schemas/action-response.schema.json`. *Assumed, not guaranteed:*
  that the response will be well-formed. Hence the engine's
  validation, one retry, and idle-hour fallback (ENGINE.md §4.3) —
  the design treats malformed output as a normal case, not an
  exception.
- **Operator sequencing.** The operator controls dispatch order and
  timing: it can run the hour's turns sequentially in the engine's
  shuffled order, wait for each, and feed later actors the public
  events of earlier ones. Agent mode's pacing rule (ENGINE.md §3)
  needs nothing more than this.
- **Files and artifacts as the write-back surface.** The operator
  can write the state file to the workspace, update the game page's
  data, and present journals and Kit's Corner posts to the observer.
  The page's
  rendering of engine output is ordinary file/artifact behavior.
- **Tool use by the operator only.** Residents, as designed, need no
  tools: everything they can do is an action in the API, mediated by
  the engine. If a Muse surface gives agents tools by default, the
  operator should run resident agents without tools (or ignore tool
  output), because an unmediated side effect would break the
  ledger's claim to be the only truth. This is a configuration
  responsibility, stated here because the design depends on it.

## 4. Layer 3 — Black box

Plainly: **the following are not specified, here or anywhere the
operator controls.**

- **Why an agent picks an action.** Model reasoning internals —
  weights, activations, the actual computation that turns a packet
  into a decision — are opaque. Two runs of the same packet can and
  will produce different actions. That is not a bug in this design;
  it is the game. The residents are interesting precisely because
  their choices are not scripted (contrast the page's POC mode,
  where a scripted adapter with the same numbers stands in for them).
- **Platform scheduling and latency.** When a dispatched agent
  actually runs, how long it takes, and in what internal order the
  platform services concurrent work are platform matters. The design
  is insensitive to them because the *operator* sequences turns and
  the *engine* timestamps by day/hour, never by wall clock.
- **Context handling inside an agent.** How a model attends to a
  long journal, what it weights, what it forgets mid-context — not
  controllable from here. The packet is therefore designed to be
  *complete at any size*: everything a resident is entitled to know
  is in the packet, so re-instantiating an agent fresh each day (or
  each turn) loses nothing the rules protect (ENGINE.md §14).
- **Model identity and drift.** Which model serves a resident, and
  whether it changes between runs, is a platform/operator matter.
  Museville's comparability claim (DESIGN §1) is about the setup
  being held constant; the model is the variable under study.

**The design's only controls over the black box are two:**

1. **The prompt** (`../prompts/`): character sheet, rules summary,
   information rules, output contract. This is influence, not
   control — a resident can still surprise its own character sheet.
2. **Engine-side validation** (ENGINE.md §4.2–4.3, §5): every
   returned action is checked against the API, the location gates,
   and the ledger before it touches state. Invalid output is
   rejected with one retry; then the resident idles the hour. The
   black box can propose anything; only valid actions exist.

### Observed platform behavior (run 1, Day 1, 2026-12-12)

Recorded from the first live operator run, because the next
operator will meet all four:

- **File-attached briefs can be refused.** Dispatching a resident
  with its standing brief as a file attachment was refused twice
  by the agent layer's own safety check (Lovely and Kade, Hour 2);
  the same brief pasted inline into the dispatch message, with the
  packet still attached as a file, succeeded every time after.
  Operator rule: inline the brief, attach only the packet.
- **A dispatch can return empty.** Twice (Anvil Hour 9, Lovely
  Hour 11) an agent completed with no result at all. Nothing is
  written anywhere; the driver simply keeps waiting on the same
  packet. Re-dispatching the identical brief and packet is safe
  and worked both times.
- **The driver process can die mid-beat.** It died once (Hour 6)
  with nothing in its log. Recovery is the §11 design working as
  written: relaunch the same command; state resumes at the last
  beat boundary and the interrupted beat replays from its start.
  The audit log keeps both passes; the replay is authoritative.
- **Prompt/schema drift degrades silently.** This prompt file
  said the byline was "By Kit Marlowe" while the article schema's
  const requires "Kit Marlowe". Day 1's Kit response was rejected
  on that one word and the driver degraded to the §4.3 desk
  fallback edition without surfacing anything outside the audit
  log (the `validation` entry for the kit packet). Kit's rejected
  articles survive in that log's `response_received` entry. The
  schema is the contract; check prompt files against it, and read
  the kit validation entry before calling an edition published.

## 5. Runtime flow, step by step

One Run Day in agent mode:

1. **Trigger.** The observer asks for the next day (in Muse: a
   request to the operator; the page's Run Day button in agent mode
   is a display of this, not the mechanism — a static page cannot
   call Muse, DESIGN §9).
2. **Load.** Operator loads `museville-state.json` (or creates the
   canonical Day-1 state). Engine verifies it against the schema.
3. **Planning dispatches.** For each living resident (shuffled), the
   operator dispatches an isolated agent with the planning packet;
   responses (`submit_plan` / `stay_home`) are validated and applied;
   the stay-home cap (3) is enforced by the engine.
4. **Hourly rounds ×12.** Per hour: engine shuffles the acting set;
   for each resident in order, the operator dispatches a turn with a
   packet that includes this hour's earlier public events; the
   response is schema-checked, rule-checked, and applied to the
   ledger immediately (so the next actor's packet is current).
   Fixed beats (Café 4, Square 8, Arch 10, Hall 11 on law days,
   home/recharge 12) are engine scheduling, per ENGINE.md §3.2.
5. **Drain and deaths.** After each hour the engine applies the
   hourly drain and resolves deaths before the next hour begins.
6. **Journals.** At bedtime the operator dispatches each living
   resident once more with a journal packet; entries are validated
   (shape only — content is the resident's own) and appended.
7. **Kit packet.** The engine filters the day's events to the
   newsworthy set, attaches location-matched crew witness statements
   (`../CREW.md`), and the operator dispatches the Kit agent. Articles
   come back schema-checked (`schemas/gazette-article.schema.json`).
8. **Write-back and save.** The edition, journals, and public state
   are written to the game surface; the full state is saved
   atomically; the day counter advances. End of Run Day.

## 6. Staff interaction (crews and Kit)

All crew members — and Kit — are **staff, not players** (`../CREW.md`).
But staff are not furniture:

- Staff **interact with one another**: crew conversations at their
  building (the Librarian and the Archivist over the returns cart),
  café-counter talk at the Bean & Brew, where Kit writes from her
  corner table and Rosa Delgado keeps her coffee coming, **Dot's
  doorstep chats** on her route. These are public social texture;
  Kit may quote them in Kit's Corner when they touch a story.
- Staff **interact publicly with residents**: the Barista hears the
  Café's talk; the Clerk records the vote; the Herald announces the
  Arch. Residents may be quoted by Kit only about public events
  (`../prompts/resident-template.md`).
- **Kit is the town blogger, not a reporter with an editor.** She
  publishes **Kit's Corner** herself, from her café corner table;
  nobody assigns, cuts, or approves her posts. Hank Pruitt, the old
  newspaperman, runs the print shop: he prints a Sunday sheet from
  her week's posts and posts the town's law notices at the Town
  Hall notice board. He is never an event witness.
- **Staff learning rule:** across buildings, staff learn only via
  public conversation in their presence or Kit's Corner as
  published — the same awareness discipline as residents (ENGINE.md
  §9), applied to people who were never players. Within their own
  building, they know its public events (../CREW.md).
- **Staff never affect the game state.** No staff interaction moves
  credits, energy, votes, laws, or survival — ever. If a staff line
  seems to announce a result (the Herald at the Arch), it is
  reporting a ledger fact, not creating one.
- **Who generates staff voices (agent mode):** staff lines are
  **engine/operator-generated by default** — the operator writes the
  witness statements and staff exchanges as part of packet
  construction, in the crew member's documented voice, bounded by
  the same verified facts. At the operator's option, a crew member
  or Hank may be run as a **lightweight agent** with the same
  knowledge limits; the boundary is identical either way: staff
  inputs are limited to their building's public events plus the
  Kit's Corner archive, and staff output is texture and quotation
  only, never state. Kit herself is always her own agent (§1).

## 7. Trust boundaries

- Agents never touch state directly; the engine is the only writer.
- No agent sees another agent's packet, journal, reasoning, or
  disposition. Kit sees no resident's private material and no
  uncaught act. Crew see only their building.
- The operator is trusted with everything (it is the observer's own
  Muse) — and is therefore the component that must *not* relay:
  its discipline (packet construction) is what the independence rule
  physically consists of.
- The ledger is the only ground truth. Journals may spin; Kit's
  Corner may only publish what became public; neither can move a
  credit.

## 8. Failure modes and mitigations

| Failure | Mitigation (where specified) |
| --- | --- |
| Agent returns malformed / off-schema output | Schema validation, one retry with the reason, then idle-hour fallback (ENGINE.md §4.3) |
| Agent times out / never returns | Same fallback; the day proceeds; the log records it |
| Agent attempts an illegal action (wrong location, dead target, second covert attempt) | Engine rejects with reason; counts as the invalid response for retry purposes |
| Agent tries to act on knowledge it cannot have | Impossible by construction if packets are built to §4.1 — and a prompt-level reminder (clean-room, resident template). The engine does not need to detect it; it needs to never supply it |
| Operator process dies mid-day | State is saved at beat boundaries; resume semantics in ENGINE.md §11 (an interrupted hour replays from its start) |
| Kit fails | Desk fallback: the engine publishes factual summaries in place of her post (ENGINE.md §4.3) |
| Two runs diverge wildly | Expected. Determinism disclaimer below |

## 9. Determinism disclaimer

There is **no seed with live models.** Given the same starting
state, the scripted adapter (engine/) can be made reproducible; live
resident agents cannot, and are not meant to be. The audit trail is
the substitute for determinism: **every packet sent and every
response received is logged by the operator** (day, hour, resident,
packet hash or full text, response, validation outcome), so any run
can be reconstructed and any disputed outcome traced to the exact
turn that caused it. The ledger remains the only ground truth about
what *happened*; the log is the ground truth about *who decided
what, when*.

## 10. Cost envelope

Per full 15-day run (ENGINE.md §1): **~1,800 resident turns + ~150
journal entries + 15 Kit dispatches** (plus retries). Staff texture
is operator-generated and adds no agent calls by default. The
operator chooses model tiers; the counts above are the multiplier to
budget against.

## 11. Out of scope

- Running this back end **outside Muse** would require a separate
  API runner re-implementing Layer 2 (dispatch, isolation,
  sequencing, write-back) against a model API. Nothing in this repo
  is that runner, and the page cannot be one (a browser cannot call
  Muse). Muse is the home platform: this is a **100% Pure Muse**
  solution by design (../README.md, ../AGENTS.md).
- The public-replay idea (a static replay of a finished run) is a
  publishing format, not a back end, and lives in DESIGN §9.
