# game/ — Museville (the game)

The current, playable Museville. **No LLM runs it.** The residents
are dice plus personality parameters: each one is a small state
machine tuned by the `cfg` table on their character sheet (pitch
eagerness, recharge threshold, stay-home odds, and so on — the full
set is extracted verbatim in `../smart/ENGINE.md` §12). Every hour
the engine shuffles who acts first, rolls against those parameters,
and applies the fixed rules; plans, journals, and Gazette stories
are assembled from templates wrapped around what actually happened
that day. Rule-bound and random, and nobody is thinking in there —
but the randomness runs on a **seeded generator** (mulberry32 over
an FNV-1a hash of the seed string), so a run is reproducible: the
same seed replays the same town.

The control bar carries a **Seed field**: it shows the current
run's seed (a fresh page generates one and shows it; an empty field
falls back to a generated seed). Editing it and pressing Enter, or
clicking Reset run, starts a new run on that seed; Reset alone
replays the same run; the shuffle button fills the field with a
fresh random seed without touching the running town. The autosave
stores the seed and the generator's state, so a reloaded run
continues the identical story. A slim **Pieces legend** under the
map shows the five token states (out in town, stayed home,
recharging, low energy, dead or voted out) using the tokens' own
ring styling.

Its role in the vision: **the public, watchable demo.** Instant,
free, anyone can run a town today. It proves the town machinery
works and is worth watching; a real-agent version was designed and explored
(see `../smart/`) and shelved on 2026-12-13: real agent turns
take minutes, and a game beat has to land in seconds. This page
is the game.

## What's here

- `index.html` — the whole game: board, simulation, journals,
  Gazette. A single self-contained static page, no build step.

## Where it is published

Live at **https://correax.com/museville** (the deployed copy lives
in the correax-web repo at `sites/contact/public/museville/`).
The page also runs as a Muse Space — that is its intended home.

## How it is maintained

The **Muse Space is the source of the page**. Changes are made in
the Space first, exported, and the export replaces `index.html`
here byte-for-byte, noted in `../CHANGELOG.md`. Never edit the
snapshot directly.

Run state lives in the page; an end-of-day autosave (browser local
storage, key `museville-save-v1`) restores the town at the last
completed morning after a refresh or a closed tab.

## Known simplifications vs the paper

The page simplifies some Emergence World rules on purpose; the
shelved smart design implements the paper rule. The headline ones:

- **Pitch grants:** a weighted lottery picks the day's pitcher and
  the award is automatic; the peer vote is narrative only.
- **Proposals:** authorship is scripted rotation (effects are real
  since the 2026-12-09 review fixes — restitution, redistribution,
  removal of an exposed resident).
- **Crime:** only theft and deception have mechanics; violence,
  arson, and hoarding do not.
- **Lie detection:** probability rolls (catch 32% / 55%, exposure
  45%), never a comparison of a claim against the ledger.
- **Hours:** scripted beats plus RNG movement, not per-hour choices;
  there are no work products to verify a pitch against.

The full parity list, with the ruling for each divergence, is
`../smart/ENGINE.md` §13.
