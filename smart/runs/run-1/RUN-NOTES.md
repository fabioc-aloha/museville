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
