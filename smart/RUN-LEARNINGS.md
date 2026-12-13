# Run Learnings (from run-1, Days 1 to 4, deleted 2026-12-13 at Fabio's direction)

Run-1 was the first Muse-driven town: four complete days played
through the reference engine with one fresh agent per packet. Fabio
closed the run, declined importing its state into the Space version,
and ordered the run deleted. These are the lessons worth keeping;
they carry into the Space build.

## Operator discipline

- One fresh agent per packet; the resident brief is composed INLINE
  in the spawn message. File-attached briefs were refused twice by
  the agent safety layer on Day 1; never attach or paste the brief
  files.
- Long agent texts (plans, journals, Kit articles) are written to
  the inbox as JSON via a python3 heredoc with json.dump, so quotes
  and newlines survive. Kit articles: write the JSON to a temp file
  first, then wrap it.
- Sequential fidelity: one agent at a time. Fabio declined
  simultaneous hours and a background coordinator.
- The driver can crash mid-day (Day 3 Hour 9, Day 4 Hour 5) and
  replay the hour safely from the packet. A restart budget of two
  was set; a third death means stop and report, not another restart.

## Contracts that cost real retries until they were spelled out

- Turn responses are `{"action": ..., "args": {...}}` plus an
  optional top-level `"speech"` only. The packet's
  `availableActions` is the per-turn authority.
- Planning responses must be `submit_plan {"text": ...}`; a flat
  `{"plan": ...}` fails validation.
- Kit's article contract (from `validateArticle`): response
  `{"articles": [...]}`; one article per packet event, in packet
  order; each article has EXACTLY `day, type, headline, byline,
  body, photo, caption, statsLine` plus optional `quotes`.
  `byline` is exactly "Kit Marlowe". `photo` must be an OBJECT
  `{hour, locationKey, locationName, main, others, participants}`
  built from the packet event. Quote entries need
  `{speaker, role, location, text}`. Days 2 and 3 fell back to desk
  summaries because the photo was sent in the wrong shape; Day 4
  was the first fully genuine edition after Day 1. Spell the whole
  contract out in Kit's packet, every time.

## What the town itself taught

- The Hour 10 pitch pool is finite and paid exactly 4 credits (the
  first two pitchers, 2 each) on each of Days 1 to 4.
- Pitch order does NOT match arrival order at the Arch (Mira's
  two-column instrument, Day 4). How pitch order is set stayed a
  confirmed unknown; Walt Grady never answered.
- Recharge economics bite: a resident who spends down to 0 credits
  cannot recharge (Kade ended Day 4 at 0) and becomes dependent on
  `help_recharge` charity.
- The first law passed on Day 3, 10-0: Kade's same-day reporting
  rule (report a discovered loss at the Police Station the same
  day, only what is missing and when; name a suspect only on direct
  evidence).
- A covert act can stay buried for days: Lovely's Day 1 burglary of
  Mira's home (2 credits and a music box) was discovered and
  complained about, but the witness thread (Dot Kessler) never
  surfaced in four days, and the engine's complained flag never
  flipped on the pending burglary record. Watch both in the next
  run: witness surfacing and complaint bookkeeping.
- Influence, measured from the record as Fabio directed: Lovely led
  after Day 4 (designed favorite, collecting influence quietly),
  Blackbox formed a second pole, and Kade gained by authoring the
  first law.

## Prompt wording

- Agents play best when the turn note spells out the action argument
  contract in full (arg names, location keys, enums). The API
  experiment proved the same point from the other side: with the
  contract generated from the engine's own sources, valid turns went
  from 2 of 20 to 10 of 10. The Space version's packets should carry
  the full contract too.
