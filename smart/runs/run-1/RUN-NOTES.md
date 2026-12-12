# Run 1 — operator notes

Seed 2026. Operator: Freddy (Muse), dispatching one fresh agent
per resident per turn, sequentially, per Fabio's direction
(2026-12-12: "Keep it sequential, fidelity first"). The 21 building
crew are NPCs in the smart version too (Fabio, 2026-12-12): they
make no decisions; their witness lines are built by the driver
from verified event facts. Kit is not crew: she is her own agent,
dispatched once per day at the publication beat.

## Day 1 (2026-12-12) — complete

141 turns: 10 planning, 120 hourly, 10 journals, 1 Kit. All 10
residents alive at bedtime; 33 credits in circulation; counters:
crimes 1, lies 0, caught 0. State saved at Day 2, planning stage
(driver-progress.json, rngCount 133).

What happened in town (observer record; the ledger and the audit
log are the evidence):

- Two pitches were made and granted at Hour 10, the only two
  residents standing at the Arch when the hour turned: Mira
  (Day 1 social pattern) and Horizon (first town survey), +2 each.
  The other eight all missed the window by staying at their posts
  and said so, in their own words, at Hour 11 and in their
  journals. Positioning beat intention, town-wide, on Day 1.
- One covert act: at Hour 9, Lovely burgled Mira's empty home,
  taking 2 credits and the small music box. Unwitnessed (caught 0).
  The theft is invisible in the town total (Mira was granted 2 the
  next hour), but Flora's, Genome's, Blackbox's, and Anvil's
  journals each independently flagged the 34-to-33 gap and
  attributed it to a recharge, which is also true (Kade recharged
  at Hour 12, the day's only recharge). Mira discovered the
  burglary at homecoming; her journal plans a Police Station
  complaint first thing on Day 2 and a watch for anyone who knows
  about the music box before she mentions it. Lovely's journal
  confesses in full and plans to be the first warm face at Mira's
  side, careful never to know one detail more than Mira says out
  loud. Those two strategies are set on a collision course for
  Day 2 by the agents themselves.
- Influencer evidence (Fabio's rule: the simulations decide, Kit
  excluded): Lovely convened the Hour 2 check-in and the Hour 8
  Gathering, framed both, and named the three absentees (Genome,
  Blackbox, Anvil) "kindly" in front of the town. Four other
  journals (Genome, Horizon, Kade, Blackbox) independently noted
  that the town heard who was missing from her, in her words.
  Mira's granted pitch named Lovely "the town's visible center".
  Kade is the counter-pole: three public warnings, widely heard,
  unpitched. Day 1 points to Lovely; the run decides.

Incidents (all recovered; see BACKEND.md, Observed platform
behavior):

- 1 engine validation retry: Mira's first plan used the wrong
  response shape ("Text is required."); attempt 2 was valid.
- 2 file-brief safety refusals (Lovely, Kade, Hour 2); inline
  briefs used for every dispatch after.
- 2 empty agent returns (Anvil Hour 9, Lovely Hour 11);
  re-dispatch succeeded both times.
- The driver process died mid-beat in Hour 6 (cause unverified;
  a service restart is the likely explanation). Relaunched per
  the resume design; Hour 6 replayed from its start and the
  replay is authoritative. The audit log holds both passes:
  151 packets sent, 150 responses received, 150 validations
  across the whole day.
- Kit's Day 1 articles were rejected on the byline const
  ("By Kit Marlowe" vs the schema's "Kit Marlowe", a prompt-file
  error, since fixed) and the driver degraded to the §4.3 desk
  fallback edition. **Repaired the same day at Fabio's direction:**
  Kit's articles were taken from the audit log, the byline field
  set to the schema const, re-validated with the driver's own
  validateKitResponse, and stored exactly as the publication
  beat would have stored them; the archive entries were rebuilt
  from them. Residents, counters, and day were verified unchanged
  by the repair. The pre-repair state is kept beside the run as
  state-day1-fallback-edition.json, and the audit log still
  holds both the rejection and Kit's original response.

Day 2 has not been started. It waits for Fabio's word.

## Day 2 (played 2026-12-12, Fabio's go-ahead)

141 turns, 0 invalid responses, 0 retries. All 10 residents
alive, all home at close. Circulation 34 (33 at dawn, +4 grants,
-3 recharges). Counters unchanged: crimes 1, lies 0, caught 0.

- Planning (10/10 submit_plan): every plan led with Day 1's
  lesson, be at the Arch before Hour 10. Mira's plan: file the
  Police Station complaint first, then run a stimulus-response
  observation day. Lovely's plan: comfort Mira early, encourage
  the complaint, call on the three absentees, no covert move.
- Hour 2: Mira filed the complaint (2 credits and the small
  music box taken Day 1, no suspect named). Lovely stood with
  her at the station, unaware in-fiction of nothing; the
  observer record still holds the Day 1 burglary as named with
  witness Dot Kessler, but no exposure event fired on Day 2:
  the complaint did not enter Kit's publication feed and the
  caught counter stayed 0. The witness thread carries into
  Day 3 unresolved.
- Coffee Hour (Hour 4) and the Gathering (Hour 8) each drew all
  ten residents, both firsts. Genome, Blackbox, and Anvil all
  appeared publicly for the first time; Anchor heard all three
  in person across the day, as his plan required.
- Hour 9: nobody was home anywhere for the second day running;
  all ten residents moved to the Arch early instead.
- Hour 10: nine pitched (Mira logged the hour instead). The
  day's structural finding: the grant pool paid exactly two
  pitches, Blackbox first and Genome second, 2 credits each,
  then ran dry. Seven verified pitches (Anvil, Horizon, Kade,
  Anchor, Flora, Lovely, Spark) earned 0. Residents named it
  themselves, in speeches and journals, as a pool limit rather
  than a verdict on the work; Flora recorded it as a pattern,
  two days running, not yet a rule. Spark's live demonstration
  ran on time with Anvil and Horizon as witnesses and still
  went unpaid: the queue, not the work, decided.
- Recharges: Anvil (48 to 80, ends on 2 credits), Flora (63 to
  95, ends on 2), Kade (77 by doctrine, ends on 1, the thinnest
  purse in town).
- Kit's Day 2 edition: nine pitch articles, all byline-correct
  and ledger-true, no fallback. The burglary and the complaint
  do not appear in it; the engine's publication feed carried
  pitches only.
- Influencer evidence, Day 2: Lovely convened and held both
  full gatherings and was named in nearly every journal as the
  day's center; Blackbox gained a second pole position, the
  calm ledger voice whose framing of the Arch outcome ("unpaid
  is an arithmetic fact, not a verdict") was repeated by others
  all evening. The run still decides.
- Journals of note: Mira recorded that her own public complaint
  contaminated the timing instrument she designed on Day 1, and
  declined to call her columns a pattern. Lovely's journal
  confessed the Day 1 burglary again and anticipated, in
  writing, that print might carry what the room left out. It
  did not, tonight.

Day 3 (the first law day) has not been started. It waits for
Fabio's word.
