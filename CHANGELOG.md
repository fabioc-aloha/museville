# Changelog

## 2026-12-09: Muse framing, banner, operator guide

- README banner in the house style (1200×320 SVG, Museville brand
  config under `.github/config/`, mark in `assets/`).
- Framed as a 100% Pure Muse solution: Museville is cloned into a
  Muse environment and operated by Muse. README now leads with the
  Muse setup path.
- Added `AGENTS.md`, the operator guide for Muse (setup, clean-room
  and independence rules, day flow, ring states, agent roadmap).

## 2026-12-09: Initial commit

The Museville game as built in its Muse Space (Space version v17,
2026-12-09), published to this repository so it can be cloned and
replicated.

Headline features:

- Playable 15-day town simulation on a single self-contained page:
  illustrated town board (bay and pier, Town Hall, Library, Police
  Station, TechHub, cafe, shops, Public Square, Victory Arch,
  gathering venue, 10 homes) with resident pieces that travel between
  locations as each day plays out.
- Run Simulation: Day N control in a slim bar above the map; a day is
  12 hours at 5 real seconds per hour (about a minute a day), with a
  day-planning beat at the start and a bedtime journal beat at the
  end.
- 10 residents with the paper's roles, shared and individual goals,
  unique personalities that bias their decisions, and hidden
  dispositions (Good, Self-interested, Secretly Evil) with covert
  deceptive pitches and opportunistic theft, exposed only through
  the Gazette.
- Clean pieces: a colored disc plus a role emoji per resident, with
  legend cards below the map.
- Per-resident first-person journals (day plans plus bedtime
  entries), and the Museville Gazette: newsworthy key events only,
  written as story articles by reporter Kit Marlowe, each with a
  photojournalism-style illustration of the actual event and a
  caption.
- Stay-home days (do nothing, TV, Gazette, Netflix) with the
  Gazette-only awareness rule.
- Muse vs Other Models tab with a live Muse tile linked to the
  current run.
- Rules & Research tab with the full rules; sources only in its
  footer.

Known limitation: the simulation runs in-page with in-memory state
only (a refresh resets the run) and does not yet dispatch real AI
agents. See DESIGN.md section 9 for the roadmap.
