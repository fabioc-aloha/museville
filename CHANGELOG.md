# Changelog

## 2026-12-29: SEO/GEO treatment and Fleet Tracker onboarding

- **Page head treatment** on `game/index.html` (deployed copy at
  correax.com/museville): meta description, canonical URL,
  Open Graph and Twitter cards with a new `game/og-image.png`
  (1200x630, from the town screenshot), and JSON-LD structured
  data (WebPage + VideoGame, author Fabio Correa).
- **Fleet Tracker:** the page now loads the hosted CorreaX Fleet
  Tracker client (site key `museville`, EU opt-in consent) with
  the fleet-standard consent banner and
  `game/client/tracker-bootstrap.js`.
- Note: the Muse Space remains the source of the page; this
  head-only change should be reapplied if the page is re-exported
  from the Space.

## 2026-12-13: Smart version shelved; the game is the only version

- **Shelved (owner's direction).** After the Space rebuild proved
  parallel beats, the owner set the playability bar at 5 to 10
  seconds per beat; real agent turns take minutes, and he shelved
  the smart version rather than take either workaround
  (buffer-ahead playback, policy hybrid). The fullstack game Space
  built for it was deleted. `smart/` stays as the design record.
- **Renamed `dumb/` to `game/`.** The surviving version is simply
  the game; all path references and version labels in the docs
  were updated (this changelog's history is left as written).
- **Documentation updated** across README, AGENTS, DESIGN,
  CULTURE, `game/README`, and `smart/README` to match: one game,
  Kit's Corner naming, five tabs, the smart design marked shelved.

## 2026-12-13: API variant removed (Fabio's direction)

- **The API direction is closed.** Fabio directed a return to the
  original idea: the game as a Space, driven directly by Muse.
  Deleted from the repo: `smart/api-runner/`, `smart/host/`,
  `smart/bridge/` (server, poller, snapshot projection, web client),
  the Deploy Museville App workflow, and the API test runs
  (`smart/runs/api-test-1`, `smart/runs/api-test-azure-1`). The
  engine, schemas, prompts, and the Muse-driven `smart/runs/run-1`
  are untouched. The Azure resources are Fabio's to delete with the
  resource group.

## 2026-12-12: Prompt-contract fix for the API driver (smoke-test follow-up)

- **ACTION CONTRACT block in every hourly turn note**
  (`smart/api-runner/api-driver.mjs`, shared by the CLI and the
  host): the per-action argument contract is generated at compose
  time from the engine's own sources — location keys from
  `engine.mjs` `LOCATIONS`, arg names and value enums parsed from
  `smart/schemas/action-response.schema.json`, the schema-omitted
  actions (idle, recharge, order, visit, burgle) derived from
  `validateAction`, resident ids from the packet's `publicState` —
  ending with a worked `{"action":"move","args":{"to":"cafe"}}`
  example. Fixes the host smoke test's check-9 failure, where
  gpt-5-mini answered `move` with a display name under
  `args.location` (18 of 20 turns invalid). The deploy workflow now
  stages the action-response schema so the hosted app root carries
  it; if the schema is absent the driver falls back to the
  validateAction-derived spec.
- **Completion budgets raised** for gpt-5-class reasoning:
  planning 800 → 2000, hourly 500 → 1200, journal 700 → 1200.
  One-line contracts added to the planning (`submit_plan` /
  `stay_home`) and journal (`write_journal`) prompts.
- **Verified live** (details in `smart/host/SMOKE-TEST.md`, second
  run): staged app root, port 8797, fresh copy of the
  `api-test-azure-2` state, one Hour 2 beat against
  `oai-museville` / `gpt-5-mini` — **10 of 10 resident turns valid,
  zero retries**, 10 calls / 39,566 tokens (≈ $0.014).

## 2026-12-12: App Service host package — bridge, intent, and game loop in one process

- **Host supervisor added** (`smart/host/host.mjs`, zero
  dependencies): a single Node process for the Azure App Service.
  It spawns the bridge (`smart/bridge/server.mjs`, standalone-only,
  so a child process) with its state wired to the active run,
  imports the operator poller's `pollOnce()` in-process, and runs
  the game loop itself: while intent is *running* it plays one
  engine beat per `GAME_BEAT_MS` (default 20s) through the operator
  driver's step functions with the CLI's `driver-progress.json`
  resume cursor; *paused* finishes the current beat and idles;
  *reset-requested* archives `runs/current/` to
  `runs/archive-<timestamp>/`, deals a fresh game seeded from the
  reset command's timestamp, and sets intent to paused. State lives
  under `MUSEVILLE_RUNS_DIR` (`current/`, `archive-*/`, `_bridge/`).
- **API driver refactored for reuse** (`smart/api-runner/`): the
  decide/kitDecide pair is now an exported `createApiRuntime()`
  factory (same prompt composition, one-retry validation, 429
  pacing) used by both the CLI and the host; journal and Kit beats
  gained proper turn notes and a Kit prompt composed from
  `prompts/kit-marlowe.md`. CLI behavior unchanged (dry run still
  10 turns / 0 invalid; bridge suite 19/19, poller suite 15/15).
- **Env-key mode for Azure calls** (`azure-call.py`): when
  `AZURE_OPENAI_API_KEY` is set it is used directly as the `api-key`
  header (the hosted path; never printed or logged); otherwise the
  Muse connector surrogate flow is used as before. Host env:
  `MUSEVILLE_AZURE_HOST` (default `oai-museville.openai.azure.com`),
  `AZURE_OPENAI_DEPLOYMENT` (default `gpt-5-mini`),
  `MUSEVILLE_OPERATOR_TOKEN`.
- **Deploy workflow** (`.github/workflows/deploy-museville-app.yml`,
  `workflow_dispatch` only): stages one deployable app root
  (root `package.json` starting `smart/host/host.mjs`, plus
  `smart/{host,engine,bridge,api-runner}` and `prompts/`, so all
  relative imports resolve as in the repo), zips it, and deploys
  with `azure/webapps-deploy@v3` using
  `secrets.AZURE_WEBAPP_PUBLISH_PROFILE`; app name input defaults
  to `app-museville`. YAML validated.
- **Setup doc** (`smart/host/AZURE-APP-STEPS.md`): the exact
  Fabio-only steps — B1 Linux plan + `NODE:22-lts` web app in
  `rg-museville`, app settings with the model key piped in-shell
  and the operator token generated in-shell (with its read-back
  path), publish-profile secret, workflow run, `/api/status` check.
- **Smoke test** (`smart/host/SMOKE-TEST.md`): the staged package
  run locally on port 8796 against a copy of the api-test-azure-2
  state. Signed run → intent running → Hour 2 and Hour 3 beats
  played against the real `gpt-5-mini` deployment (38 calls, all
  HTTP 200, 141,554 tokens, roughly $0.06) → pause finished the
  in-flight beat and idled → clean SIGTERM shutdown. One quality
  failure, recorded in full: only 2 of 20 resident turns produced a
  valid action — gpt-5-mini answers `move` with a display name under
  `args.location` instead of a location key under `args.to`, a
  prompt-contract gap the Muse operator bridged implicitly.
  Follow-up fixes are listed in the smoke doc; none applied here.
  Nothing pushed, no Azure resources created, no deploy run.

## 2026-12-12: Bridge operator poller, queue-status endpoint, and client acknowledgement watch

- **Operator poller added** (`smart/bridge/operator-poll.mjs`,
  zero-dependency): polls `commands.jsonl` by a byte offset persisted
  in `poll-state.json`, appends one acknowledgement per command to
  `acks.jsonl`, and records the latest intent in
  `operator-intent.json` (`run` → running, `pause` → paused,
  `reset` → reset-requested). Single-pass by default, `--watch` with
  `--interval` for continuous polling. It never executes game
  actions, never touches the run directory, and never deletes
  commands; a reset is recorded as intent for an operator decision,
  nothing more.
- **`GET /api/commands/status` added** to the bridge: read-only, no
  auth, returns `{queued, lastCommand, intent}` with the intent
  projected to public fields only — no token material, no nonces.
- **Both web clients now watch for acknowledgement**: after a command
  is queued, the bridge's bundled page and the correax-web
  `museville-live` page poll the status endpoint every 5s for up to
  60s and distinguish "still queued" from "acknowledged by the
  operator poller", without ever claiming the town moved.
- **Tests**: `test-bridge.mjs` still passes 19/19; new
  `test-poller.mjs` passes 15/15 (exactly-once processing across
  passes, ack and intent files, status shape and counts, reset
  leaving a sentinel file and the state copy byte-identical). A
  wired-page end-to-end harness (bridge and page on separate
  origins, page script executed in a DOM stub) passes 9/9 steps:
  page load, snapshot render, Run click → queue → poller ack →
  status intent → page text flipping to acknowledged. All tests ran
  against copies of the run-1 state; the live run was not touched.
  Not pushed, not deployed; public hosting still waits on Fabio's
  decision (see the entry below).

## 2026-12-12: Web bridge wired to a hosted live page (local verification; public hosting pending Fabio's decision)

- **CORS support added to the bridge** (`smart/bridge/server.mjs`): a
  hosted page on another origin could not call the API at all. New env
  var `MUSEVILLE_CORS_ORIGINS` allowlists web origins (off by default);
  allowlisted origins get `Access-Control-Allow-Origin` + `OPTIONS`
  preflight for the API routes, other origins get nothing. The bearer
  token still gates every command. All 19 existing bridge tests pass.
- **Live page built in correax-web**: `sites/contact/public/museville-live/index.html`,
  the bridge client with one marked `CONFIG` point (`const API_BASE`)
  at the top of its script. It bundles no town state; every render is a
  fetch from the configured API base.
- **Verified locally end to end** (bridge on a copy of run-1 state,
  page served from a different origin, page's own script executed in a
  DOM stub): 14/14 checks passed, including CORS preflight, snapshot
  redaction shape, rendering resident cards and town stats from the
  live snapshot, and a token-authorized Run command landing in
  `commands.jsonl`.
- **Not deployed.** No public host for the bridge exists yet from this
  VM (no Azure CLI/session; Tailscale is client-only and hosts
  nothing; the contact SWA workflow is static-only). The static page
  push, the link from the scripted page, and the production
  `API_BASE` value all wait on Fabio's hosting decision. Details in
  `smart/bridge/README.md`.

## 2026-12-12: Smart version — Day 2 played live by real agents

- **Day 2 of run 1 is complete**: 141 turns, 0 invalid responses,
  all 10 residents alive, circulation 34, counters unchanged
  (crimes 1, lies 0, caught 0). Mira filed her burglary complaint
  at the Police Station (no suspect named); Coffee Hour and the
  Gathering each drew all ten residents for the first time; the
  Arch grant pool paid exactly two pitches (Blackbox, Genome)
  and seven verified pitches went unpaid, a structural finding
  the residents named themselves. Kit's Day 2 edition carries her
  nine real pitch articles, no fallback. The observer-side
  witness thread (Dot Kessler can name the Day 1 burglar) did
  not surface: no exposure event fired, and it carries into
  Day 3 unresolved. Full record: `smart/runs/run-1/` (state,
  audit log, day-2 summary, RUN-NOTES.md Day 2 section).

## 2026-12-12: Smart version — Day 1 played live by real agents

- **The smart version's first live day is complete.** The operator
  driver (`smart/engine/operator-driver.mjs`, with its differential
  test proving deep-identical states against stock `runDay` on
  three seeds) ran Day 1 of run 1 (seed 2026) with one fresh,
  isolated agent per resident per turn: 141 turns, all 10 residents
  alive at bedtime, 33 credits in circulation, 2 pitches granted,
  1 crime (an unwitnessed burglary, discovered by the victim at
  homecoming), 0 caught. Full record: `smart/runs/run-1/`
  (state, audit log, day summary, RUN-NOTES.md).
- **BACKEND.md canon sync**: §6 rewritten to the blogger era
  (Kit's Corner; Hank at the print shop, never a witness), and a
  new "Observed platform behavior" note in §4 records four run-1
  findings (file-brief refusals, empty agent returns, the driver's
  mid-beat death and resume, and the byline drift below).
- **Kit byline fix**: `prompts/kit-marlowe.md` told Kit the byline
  was "By Kit Marlowe" while the article schema requires exactly
  "Kit Marlowe"; Day 1's articles were rejected on that word and
  the edition degraded to the desk fallback. The prompt now states
  the schema contract. **Edition repaired at Fabio's direction:**
  Kit's articles (preserved in the run's audit log) were restored
  into the saved state and archive after passing the driver's own
  validator; the pre-repair state is kept in the run folder.
- **Culture canon**: CULTURE.md gains "The Hand" and "The Voice"
  (the watcher above the town who still asks under the Arch; the
  influencer the town crowns through practice, never appointed),
  from Fabio's 2026-12-12 culture ruling on the future user role.

## 2026-12-12: Kit's piece goes round; Kit lodges at the Inn

- **Round piece (Fabio)**: Kit's board piece is now a **round teal
  disc** with a white camera: the board puck, her card replica,
  and the Pieces legend swatch all follow. This reverses the
  hexagon set on 2026-12-11, at Fabio's direction; her teal stays
  hers alone and the twelve brass crew hexagons are unchanged.
- **Works at the Café, lodges at the Inn (Fabio)**: Kit still
  works from her corner table at the Bean & Brew Café, and she
  now lodges at **The Lantern Inn**, in one of Pearl Sandoval's
  rooms. Her piece starts the day on the Inn porch at The Listing
  and returns there at the Evening Ledger; the working day stays
  at the café, and her travel to the day's key event to
  photograph it is unchanged. Copy updated in her staff card, the
  Town Directory, the Culture tab, and the blog's About Kit
  sidebar. Still a non-player: no credits, energy, or vote; no
  save-format change.

## 2026-12-11: Residents' pier anchor fixed

- Fabio approved fixing the loose end from the position audit:
  the residents' shared pier anchor (LOC.pier) moved from
  (458,254), the Lantern Inn's roof edge, to (336,248), the pier
  deck planks point the staff fix already uses; the staff spot
  table now references the same anchor so the two cannot drift
  apart. Placement only: the Pier's doubled wander draw, the
  slot fan, homes, and all other anchors are unchanged, so
  outcomes per seed are identical. Verified in the probe (Day 1
  ran clean; the anchor point screenshot-verified in use, slot
  fan geometry entirely on the planks). A live mid-wander
  capture of a resident at the pier could not be frozen (probe
  timer suspension, same limit as prior builds).

## 2026-12-11: Run button pinned; notice board gets a hover

- **Run button (Fabio)**: fixed 252px width, and every label is
  exactly 24 characters ("▶ Run Simulation, Day 01" with a
  zero-padded day, "Running Day 01, Working…" mid-run, "↺ Restart
  the Simulation" at the end), so the control bar never shifts at
  day boundaries or state changes. Width measured identical at
  Day 1 idle, mid-run, Day 3, and Day 10 in the probe.
- **Town Hall notice hover (Fabio)**: the notice board answers
  hover, tap, and keyboard focus with a readable tooltip in the
  pieces' treatment, showing the full current posting (proposal,
  vote result with count, removal notice, or "No notices
  posted"), read live from the notice state so it stays correct
  after a reload. Verified by screenshot in the idle and law-day
  proposal states; the phone tap path shares the desktop-verified
  click listener (the probe cannot drive board-internal taps).

## 2026-12-11: The billboard is gone; law notices move to Town Hall

- **Fabio reversed his 2026-12-10 billboard pick**: the Square
  billboard (overlay and painted sign alike) is removed from the
  board; the painting was re-edited so the plaza edge is
  cobblestone and flower beds again. Headlines need no new home:
  Kit's Corner covers the news.
- **The law function moved to a small notice board at the foot
  of the Town Hall steps**: law days post the proposal until the
  Hour 11 vote, then the result with its count; a passed removal
  stays posted through the following day, then clears; otherwise
  "No notices posted". The posting saves and restores with the
  run, and an old save's billboard field migrates (only a removal
  posting carries over). Verified across a full 15-day run: all
  five law days posted their proposals (Restitution,
  Redistribution, Plain law) and cleared after publication. Two
  branches rest on the carried-over logic verified in source,
  not live capture: the mid-day result window (probe time
  virtualization) and a passed-removal posting (the test seed
  produced no exposed resident).
- **Hank Pruitt's base moved** from the billboard to the Town
  Hall notice board (he posts the law notices now); his route,
  staff card, Directory and Culture entries, and Kit's blog
  About all follow.

## 2026-12-11: Initial positions re-audited, five pieces reseated

- Fabio asked for a fresh check of every piece's starting
  position at The Listing. Five were still wrong, all from
  anchors that land on scenery in the current painting: Bia (and
  Hugo and Faye when visiting) stood on the Lantern Inn's roof
  because the shared pier anchor sits at the roof's edge; Pearl
  stood on the first Birch Row house's roof; Dev stood on the
  shoreline rocks west of the Police Station; Leo stood in the
  trees east of the TechHub; Kit's hex sat on the yellow shop's
  roof instead of her café table. Staff now use their own
  ground points (pier deck planks, Inn porch deck, station front
  steps, TechHub entrance, café terrace among the tables, and
  Kit's police photo spot on the station's front path). The
  other eight reps and all ten residents were verified correct
  and left alone; resident placement and outcomes are untouched.
- **Left standing, flagged for Fabio's call**: the shared
  resident pier anchor itself also maps to the Inn roof edge, so
  residents visiting the pier mid-day stand there too. That is
  resident calibration, outside this audit's scope.

## 2026-12-11: Kit the blogger, and her teal hex

- **Kit Marlowe is a blogger now** (Fabio, voice call): she works
  from a corner table at the Bean & Brew Café, and the Gazette is
  gone. Her daily post is the blog **Kit's Corner** (Freddy's name
  suggestion, shipped as-is): the tab and page were redesigned as
  a personal blog (warm café panel, her portrait header, "From my
  table at Rosa's", posts stacked as dated entries with her
  photograph on top, About sidebar). Her voice changed with the
  job: first person, scene-first, a little gossip in the
  seasoning, facts still ledger-true, and the signature closing
  now reads "Café talk had it as X. The record shows Y."
  Residents staying home read Kit's Corner for awareness (same
  function and timing). Hank Pruitt runs the print shop, prints a
  Sunday sheet from her posts, and still pins her headline at the
  billboard. The saying is now "Kit posts it; the café repeats
  it; the ledger proves it." Every remaining "Gazette" string in
  the page is an internal id or the historical research record.
- **Kit has a board piece, reversing Fabio's 2026-12-09 rule**:
  a deep teal hexagon with a white camera (brass stays
  staff-only), based at her café table, traveling to the day's
  key event to photograph it, with a hover tooltip and a Town
  Staff card. His reason, recorded in her bio, Directory entry,
  and Culture text: she is the most important person in town.
  Still a non-player; her choreography rides the staff stream.
  One verification limit: a mid-beat capture of her hex at the
  Arch could not be taken (probe timer throttling); her travel
  uses the same machinery as the staff reps, verified at The
  Listing and across full skip-to-bedtime runs.

## 2026-12-11: Humanizer pass over all copy

- Every surface humanized (32-pattern AI-tell method, two passes):
  header and intro, control bar, location cards, Directory,
  Amazon panel, recap, finale, Gazette masthead and article
  banks, journal banks, Rules & Research, Culture tab, sayings,
  tooltips. **833 em dashes removed** (551 literal + 282 escaped),
  replaced by commas, periods, or colons as each sentence wanted;
  the Gazette intro's triple restatement, Kit's doubled negatives,
  the Culture intro's knot, and the finale's comma splices recast
  in place. A second self-audit pass fixed 29 splices the first
  pass introduced. Character voice deliberately untouched (Kit
  stays dry, emotion and gossip banks keep their edges, sayings
  keep their punch). Verified: zero em dashes remain, every
  numeral unchanged, function and element sets identical, a full
  Day 1 runs clean. Copy only: no behavior, RNG, or save changes.

## 2026-12-11: Crew starting positions fixed, per-person mood lines, Square lore

- **Root cause found and fixed**: each crew representative carried
  a large "scenery offset" (up to ±70px) from their location
  anchor, applied at every beat including day start — so at The
  Listing, Dev stood on the Sunset Pier, Leo floated in the trees
  east of the Café, Hugo sat in the greenery east of the Shops,
  Dot was on the lawn below the billboard, and Hank was anchored
  to a phantom "Gazette office" mid-Square. Reps now use only the
  small staff-slot offset from their base's ground point: June at
  the Town Hall steps, Priya at the Library, Eli on the Café
  terrace, Dev on the Station's front path, Leo at the TechHub,
  Nina at the Victory Arch, Faye by the fountain, Hugo on the
  Shops sidewalk, Pearl at the Inn porch, Bia alone on the pier
  deck, Hank at the billboard base (his card, Directory entry,
  and Culture card now say the Gazette has no building and he
  posts the edition at the billboard), Dot beside the first
  Birch Row doorstep. Verified region by region at fresh load,
  at Day 2's Listing, at bedtime, and after a reload.
- **Staff mood reasons are per person** now (guests and rooms for
  Pearl, patrol notes for Dev, the mail route stays Dot's),
  confirmed in source; tooltip screenshots remain beyond the
  probe, as before.
- **Culture**: the folklore entry "The Square That Isn't" and the
  saying "Square in name, round in fact — like most of
  Museville" are in the Culture tab and CULTURE.md. The Square
  itself is unchanged, at Fabio's word.

## 2026-12-11: The Lantern Inn, visitors, hex crew, hover moods

- **Board painting edited in place** (no rebuild): the Gathering
  Venue's gazebo is now The Lantern Inn (two-story, porch, stage
  deck), and a stone clock tower stands painted between the Arch
  plaza and Town Hall. The overlay clock tower is gone — the live
  clock (hands + plaque) is fitted onto the painted tower's face.
  The billboard overlay was re-measured onto the new, larger
  painted sign.
- **Visitors**: from Day 2, one visitor at a time stays 2–3 days
  at the Inn (eight archetypes: Food Critic, Genealogist,
  Storm-Watcher, Shop Scout, Traveling Musician, Sea Captain,
  City Journalist, Quiet Guest), with a visitor card, journal
  mentions, and gossip — no credits/votes/mechanics, on the
  separate staff stream so resident outcomes per seed hold.
  Verified live: Ruth Ellery (Sea Captain) arrived Day 2, was
  written into Mira's journal, and departed at Day 3 bedtime.
  Canon: CULTURE.md "The Lantern Inn & Visitors".
- **Crew pieces are hexagons** now (board, legend, cards), and a
  **Town Staff card row** under the resident cards pulses a rep's
  hex on the board when clicked.
- **Hover/tap any piece** — resident, staff, visitor — for name,
  role, mood (with its reason, from the same emotional register
  the journals use) and current activity in plain words. The
  tooltip wiring is verified in source and audit; the probe could
  not screenshot the tooltip itself (tokens expose no
  accessibility nodes), so this one is confirmed by construction
  rather than by capture.

## 2026-12-11: Clock tower, Kit's camera, emotional journals, culture, crew on the board

Five stacked builds in one pass (Fabio, 2026-12-11):

- **Clock tower** at the Public Square showing Museville time
  (7 AM–7 PM): hour hand steps per hour, minute hand sweeps with
  game timing (Pause freezes, speed scales, Skip jumps to 7 PM),
  digital plaque with the current beat name. Display only.
- **Kit's photographs**: the Gazette retires its composed SVG
  scenes; ten tilt-shift miniature photographs (pitch, vote, law,
  removal, theft, complaint, burglary, death, rescue, gathering)
  ship as page assets, matched per article type, captioned from
  the event's data and credited "Photo: Kit Marlowe". Masthead:
  words and photographs by Kit Marlowe.
- **Emotional journals**: the universal "I worked to my list
  today" opener is retired. Entries open and run on the resident's
  emotional state from their own day's ledger (grants, burglary,
  exposure, covert work, grief, votes, visits, home days), voiced
  by personality and disposition, with a no-repeat variety guard.
- **Culture package + Culture tab** (fifth tab): the founding
  storm-night story, the Ritual Day (The Listing, Coffee Hour,
  The Gathering, The Knocking Hour, Arch Hour, The Eleventh
  Hour, The Evening Ledger), sayings, folklore (Lantern Keeper,
  Thirteenth Bell, Founders' Ten, Third Shop Curse), the three
  stores, the Arch/Ledger factions, and all ten ambitions. Beat
  names show in the hour readout and clock plaque; law days gain
  campaigning and faction-named vote stories (no vote-math
  change); gossip circulates distorted rumors into journals as
  hearsay and into Kit's "Town talk had it as… the record shows…"
  closings. Canon: CULTURE.md.
- **The Empty Shop economy**: venture pitches at Arch Hour from
  Day 4 (Flora/Spark/Lovely); the winner keeps the shop; ~half of
  orders fill locally and pay the Keeper instead of burning;
  closure on the Keeper's fall. Verified live: Spark's Venture
  Goods opened and persisted. A shop-filled "via" order was not
  observed in the probe (orders were rare and the post-opening
  ones were the Keeper's own, which correctly stay on Amazon);
  the fill branch conserves credits by construction.
- **Crew representatives**: twelve named staff (June, Priya,
  Eli, Dev, Leo, Nina, Faye, Hugo, Pearl, Bia, Hank, Dot) ride
  the board as brass discs on purposeful rounds, on a separate
  seeded stream so resident outcomes per seed are unchanged.
- The Space itself was renamed **Museville: The Eleventh Hour**
  with an arch icon (it had kept its research-page name).

## 2026-12-10: Final results rows no longer collapse on phones

- Fabio's iPhone screenshot: in the Final results pop-out, the
  Fallen row for a voted-out resident wrapped his name and role
  letter-by-letter (the long removal text squeezed the name
  block to one character wide). The name block now keeps its
  natural width (120px floor, name never wraps), the fate text
  wraps in its own column, and at ≤480px it drops to its own
  line under the name. Same-pattern audit of order/recap/chip
  rows: no other row needed the fix. Desktop unchanged.
- Verified with a full 15-day run driven at 390px (seed
  X77RTCSC): two voted-out residents (Blackbox, Lovely) — both
  Fallen rows render with name and role on single lines.

## 2026-12-10: Hula hoops fixed at the root, legend goes flat

- **Root cause found** (Fabio's annotated screenshot of a restored
  Day 8/9 run): the state glow/halo layer on board tokens was
  centred on the token's anchor point — the lowest tip of the
  puck's footprint — so each ring's top arc hid behind the puck
  and its bottom arc hung below it ("hula hoops"). The glow and
  the ground shadow are now centred on the footprint's actual
  centre; one layer serves every seating path (fresh, hourly,
  planning-beat, save/restore). CSS only.
- **Legend pieces are flat** (Fabio): the five swatches are flat
  26px top-down discs like the cards and journals — dashed
  outline for stayed home, gold/red box-shadow rings for
  recharging/low energy, grey fade for dead — no separate glow
  layer to drift.
- Verified in the rendered page: homebound halos concentric at
  zoom crops across Days 3–5 and still concentric after a
  save/reload re-seat; the recharging gold glow hugs its puck;
  the low-energy red glow is verified in the legend and by
  construction (identical box and centre — a natural low-energy
  day-end did not occur in six probe days). Deterministic replay
  of seed DAR5N47J matched frame-for-frame: engine untouched.

## 2026-12-10: Real billboard, icons, iPhone pass

- **Billboard looks like a billboard** (Fabio): the painted sign is
  covered by a proper billboard overlay — cream panel 1.65× the
  painted face in the same slanted plane, deep wood frame with
  brass trim, three spotlights on a top rail, two posts and a
  cross brace. Headlines wrap at 21 chars/line on the bigger face;
  content rules unchanged.
- **Favicon + Apple touch icon** (Fabio): a gold-rimmed teal coin
  with the Victory Arch. Favicon inlined as a data URI;
  apple-touch-icon ships as `dumb/apple-touch-icon.png` beside the
  page (the snapshot copies link it relatively — iOS ignores
  data-URI touch icons); theme-color #014552 and the
  mobile-web-app-capable metas for fullscreen home-screen use.
- **iPhone pass** (Fabio picked the full pass): at ≤480px the
  board is a zoomable viewport (pinch, double-tap to 2×, pan,
  2.5× cap) with a **Follow camera** (on by default, toggle in the
  control bar) that eases to each hour's action at 1.8× — Café
  Hour 4, Square Hour 8, Arch Hour 10, Town Hall Hour 11 — returns
  to fit-width at planning/bedtime, suspends on manual gestures
  until the next hour, and holds under Pause/Skip. All phone touch
  targets ≥44px, no horizontal overflow at 390px; desktop
  untouched. Verified for layout/targets in the rendered page; the
  follow framings rest on the shared camera code path exercised
  at the planning beat (probe timer throttling blocked live
  mid-day captures, as before). Known leftover: the Rules &
  Research tables still scroll sideways at phone width —
  pre-existing, out of scope for this pass.

## 2026-12-10: Slim coins, status aligned to the puck

- Fabio: the pucks were too thick and the status "not aligned
  properly to it" (annotated screenshot: a stayed-home halo offset
  below its puck; the legend's three state glows likewise). Fixes:
  the side wall dropped to ~5px against the 27px top (≈18%, coin
  depth); every state visual re-anchored to the puck's
  **ground-contact point** — shadow and glow/halo ellipses centered
  on the base center and sized to ring the footprint snugly — on
  the board and in the Pieces legend (his second circle).
  Co-located residents now take horizontal slots (0, −34, +34…)
  instead of stacking into a tower. Verified with zoomed crops
  (Blackbox homebound, halo centered on his base); the side-by-side
  slot spread is source-verified, the probe's throttled timers
  blocked a live mid-hour capture.

## 2026-12-10: Thick pucks, doorstep placement, wide Homes card

- **Pieces are thick 3D pucks on the board** (Fabio): elliptical
  gold-rimmed top with domed highlight, an extruded side wall
  shaded darker, ground shadow, state glows on the ground beneath;
  the Pieces legend matches. In **resident cards, the Journals
  selector/headers, and order rows the same pieces are flat discs
  from directly above** (perfect circles, upright pictograms, thin
  rims) — two renderings of one piece, per Fabio's direction.
- **Placement recalibrated to the ground** (Fabio's screenshot
  showed tokens on the cottages' roofs): every anchor now sits at
  the ground point in front of the building's entrance — cottage
  doorsteps, Town Hall steps, Café terrace, Arch plaza base, pier
  deck, and so on, measured on the painting. Older saves re-seat
  onto the new anchors on load. Verified by Day 1/Day 2 probe
  screenshots at the homes; mid-day captures at the Café/Arch/Hall
  were blocked by probe timer throttling, those anchors rest on
  the same measurement method and code path.
- **Homes card is 5 tiles wide** (Fabio): the Town Directory Homes
  card spans the full grid width, intro on top, the ten homes as
  mini-blocks five across by two rows (Birch over Maple); content
  unchanged.

## 2026-12-10: Billboard angle + pieces in board perspective

- **Billboard text follows the billboard's angle** (Fabio): the
  overlay is pinned to the painted face's measured quadrilateral
  (skewY 16°, percent-based), so postings sit in the face's plane
  like print; verified by zoomed screenshots with the welcome line
  and a long headline.
- **Pieces match the concept tokens, in the board's perspective**
  (Fabio, two directions): chunky domed enamel discs with beveled
  metallic gold rims and **white pictograms** instead of emoji
  (flask, compass rose, telescope, eye, keyhole, bulb, dove,
  wrench, scales, anchor), rendered as ground-plane **ellipses**
  (0.62 foreshortening, measured from the painting's fountain
  basin) with shadows falling lower-right like the painted light;
  state glows are ground ellipses under the discs. Applied
  everywhere pieces render: board tokens, legend swatches,
  resident cards, journal selector/headers, and Gazette
  illustrations. This supersedes the 2026-12-09 emoji-on-pieces
  rule at Fabio's direction.

## 2026-12-10: The painting becomes the board

- Fabio judged the vector diorama "better, but nothing like your
  proposed diorama," so the board is now the **generated diorama
  painting itself** (raster): composed to the game's real layout
  (bay/pier west, Library, Arch, Town Hall, TechHub across the
  top, Police Station mid-left, fountain Square with billboard at
  center, Café and Shops east, Gathering Venue pavilion, exactly
  ten cottages in two rows of five). Location anchors were
  recalibrated to the painted buildings; labels are name-only
  chips overlaid on the painting; the working billboard text sits
  on the painted billboard's blank face with a slight perspective
  tilt, same content rules as before. The prior vector version is
  preserved at commit `ad44ea85` for revert.
- The header title is now a **single line**, "Museville: The
  Eleventh Hour" (Fabio's direction — the subtitle moved up onto
  the name line).
- The painting ships as an artifact asset and is inlined by the
  export, so `dumb/index.html` stays one self-contained file
  (now ~1.36 MB). Engine, seeds, and saves unchanged (one restore
  tweak re-seats homebound residents from older saves onto the
  painted cottages). Verified in the rendered page over three
  probe days: seating, a pitch at the Arch, billboard
  welcome → headline → law-day proposal → removal outcome
  (Lovely, 8 of 10), zero console errors.

## 2026-12-10: Diorama board, working billboard, new title

- Fabio reversed the flat-board visual direction (settled
  2026-12-09) after approving generated concept art: the Town tab
  is rebuilt as a **miniature-diorama illustration** in vector/CSS
  at the game's exact layout and anchors — cobblestones, colonial
  Town Hall with clock cupola, brick Library and Police Station,
  glass TechHub, fountain Square, café umbrellas, Gathering Venue
  stage, awninged Shops, ten distinct cottages, golden-hour
  palette. Pieces are **glossy enamel discs** with metallic rims;
  states are light now (red glow low energy, gold glow recharging,
  dashed pale halo stayed home, faded dead), and the Pieces
  legend uses the identical treatment. The Amazon orders panel
  moved out of the map into a card under the board.
- The Square **billboard works** (Fabio's pick: headlines + civic
  notices): founding welcome on Day 1, the latest Gazette headline
  after each edition, the proposal on law days until the Hour 11
  vote, the result with its count after, and a removal notice
  posted through the following day; it persists through
  save/restore (one added save field).
- The game is retitled **"Museville: The Eleventh Hour"** (Fabio's
  pick — the Town Hall vote falls at Hour 11): page header and
  document title updated.
- Simulation, RNG/seed behavior, controls, recap, and finale are
  unchanged; no new random draws were added, so seeded runs
  replay identically (verified at source level this pass; the
  full in-browser replay drive from the previous build was not
  repeated). README screenshots predate the redesign. Snapshot at
  `dumb/index.html`; public copy redeployed to
  correax.com/museville.

## 2026-12-10: End-of-game results pop-out

- Fabio's direction ("the end is anticlimatic as it is today"):
  when Day 15 completes, a **results pop-out** closes the run — a
  headline verdict (how many of the 10 made it) with a one-line
  epitaph, the survivors with final energy and credits, the fallen
  with the day and cause (ran out of energy, or voted out at Town
  Hall with the removal vote count), town totals from the engine's
  counters (laws, crimes by kind, pitch grants, deliveries,
  credits in circulation), and the run's seed. Buttons: read the
  final Gazette, replay this seed, new town, dismiss. A **Final
  results** button in the control bar reopens it anytime; a
  restored completed run shows the button, never an auto-pop.
  Verified over a full seeded 15-day run: the pop-out fired
  exactly at completion and every number matched the town state;
  the voted-out row was not exercised live (that run's removal
  proposal failed) — its data is persisted at removal and rendered
  from state. Snapshot at `dumb/index.html`; public copy
  redeployed to correax.com/museville.

## 2026-12-10: Seed field and piece legend

- Fabio's direction: since the dumb version is random, the control
  bar now has a **Seed field** (plus a shuffle button). All
  simulation randomness runs through a seeded mulberry32 PRNG —
  no unseeded draws remain — so a run is reproducible: the same
  seed replays the same town. The field shows the current seed
  (fresh pages generate and show one; an empty field falls back to
  a generated seed), Enter or Reset starts a new run on the field's
  seed, Reset alone replays the same run, and the autosave stores
  the seed and PRNG state so a reload continues the identical
  story. Verified by double-run: one seed played twice produced
  identical days (Gazette editions byte-identical), a different
  seed diverged, and a mid-run reload continued the same story.
- Also at Fabio's direction (he had removed the text legend line
  that morning; seeing unexplained red rings in his own run changed
  his mind): a slim visual **Pieces legend** under the map shows
  the five token states with the tokens' own ring styling — out in
  town, stayed home (dashed grey), recharging (gold), low energy
  under 25% (red), dead or voted out (faded). Snapshot updated at
  `dumb/index.html`; the public copy at correax.com/museville was
  redeployed to match.

## 2026-12-10: Repo reorganized around two versions — dumb and smart

- Fabio's direction: the repo now names Museville's two versions
  and gives each its own home. **dumb/** holds the current game —
  the scripted, dice-driven in-page simulation (no LLM), the
  public watchable demo live at correax.com/museville:
  `index.html` moved there byte-identical, plus a new
  dumb/README.md covering what it is, where it is published, how
  the Space snapshot maintains it, and its known simplifications
  vs the paper.
- **smart/** holds the future game — the real-agent back end, the
  research instrument: ENGINE.md, BACKEND.md, REVIEW.md, schemas/,
  and the Node reference engine/ moved there, plus a new
  smart/README.md (status: specified, not yet wired; the roadmap;
  dumb/ as its behavioral reference).
- Shared canon stays at the root: DESIGN.md, CREW.md, prompts/,
  assets/. The top README was rewritten around the two versions,
  AGENTS.md gained a routing section (page/Space work → dumb/;
  agent back-end work → smart/; canon changes keep both versions
  consistent), and every cross-reference to a moved file was
  updated and asserted (70 replacements). Entries below keep the
  paths that were true when they were written.

## 2026-12-10: Published at correax.com/museville; subdomain pending quota

- The page `<title>` now reads "Museville" (it still carried the
  research page's name, "Emergence World — Rules and Outcomes").
  No og:title/twitter:title tags exist to mirror. Fabio first
  picked **museville.correax.com** (Azure Static Web Apps, the
  family pattern); resource group `rg-museville` was created, but
  SWA creation hit the subscription's Free-SKU quota. He then
  chose the path deploy, and at his direction `swa-brigade-legacy`
  was deleted to free a slot — the Free count dropped to 11 and
  creation still refuses, so the effective cap sits below the
  current count (or the deletion has not released yet). The
  subdomain stays pending; no other app was touched.
- **Live now: https://correax.com/museville** — the exported page
  was added to the correax-web repo at
  `sites/contact/public/museville/index.html` (the /family
  pattern, commit f0637c45), the contact production workflow
  (manual dispatch) deployed successfully, and the URL verified
  serving the exact 263,234-byte page, title "Museville".
- Side effect, at Fabio's direction: deleting `swa-brigade-legacy`
  ended the brigade.correax.com 301 redirect to
  thesmartbrigade.com; its DNS CNAME in the correax.com zone now
  points at a deleted host (cleanup offered, not yet done).
  `index.html` re-snapshotted.

## 2026-12-10: Delivered orders leave the orders panel

- Fabio's direction: the observer-only Amazon orders panel now
  lists only orders still in transit; when a delivery arrives the
  order's row is removed (empty state: "No orders in transit.").
  Delivery itself is unchanged — possessions/valuables still gain
  the item, the bedtime recap still reports the day's deliveries,
  and a reload cannot resurrect a delivered row (the panel renders
  through the same in-transit filter the recap and save read).
  DESIGN §2 updated. Verified live with a natural order (Lovely's
  garden lights): in transit on Day 1, gone from the panel on
  Day 2, present in her possessions, delivery line in the recap,
  still gone after reload. `index.html` re-snapshotted.

## 2026-12-10: Save, playback controls, recap, reset

- Fabio picked all three UX suggestions and added a fourth: the
  run now **autosaves at the end of every day** (versioned local
  storage key `museville-save-v1`: full state incl. laws, Gazette,
  journals, orders, valuables, and the latest recap) and restores
  exactly on load, not auto-running; a corrupt save is ignored
  silently. He had just lost a run to a refresh — this is the fix.
- Playback controls in the control bar: Pause/Resume (freezes the
  day clock and pins tokens mid-glide), a 1×/2×/4× speed toggle
  (5000/2500/1250 ms hours), and Skip to bedtime (resolves the
  remaining hours without animation, then journals/Gazette/recap/
  save as usual).
- A bedtime recap card under the control bar summarizes each day
  from the record: deaths/removals, critical energy, grants,
  orders and deliveries, thefts/burglaries/complaints with
  outcomes, the law and its vote, and who enters tomorrow lowest.
  Dismissible until the next day completes.
- A **Reset run** button (Fabio's addition): two-step in-page
  confirmation ("Reset the run? Click to confirm"), then stops any
  running day, clears the save, and resets to a fresh Day 1 with
  no reload. (The native confirm() dialog cannot run in the
  artifact shell, hence the two-step button.)
- Verified live: three days driven by Skip with recaps
  spot-checked against the run (a removal law passed 7/10 and
  removed Lovely; two burglaries resolved exactly as recapped);
  reload restored the Day-4 state; reset verified armed, confirmed,
  and mid-run. Real-time pacing (hour gaps at 4×, an hour boundary
  crossing while paused) could not be watched in the probe browser,
  which suspends timers between interactions — the pause/speed
  logic is in the shipped code and all state toggles were driven
  live. `index.html` re-snapshotted.

## 2026-12-10: Resident cards open their journal

- Fabio's direction: clicking a resident's card below the town map
  now goes to their journal — the Journals tab opens with that
  resident selected and their journal scrolled into view. Cards
  carry pointer/hover/focus affordances and an "Open <Name>'s
  journal" tooltip; Enter/Space works too. Card content, tokens,
  and mechanics unchanged. Verified by clicking through in the
  rendered page (Blackbox, Lovely). `index.html` re-snapshotted.

## 2026-12-10: Map label removed, orders panel enlarged

- Fabio's direction: "The 10 homes" map label and its "one per
  resident · recharge at home" subline are removed; the houses and
  tokens are untouched. The Amazon orders panel now fills the
  freed lawn area alone — centered in the bottom-right region and
  about 60% taller (roughly double the visible rows before
  scrolling); on phone widths it stays below the map with the
  taller bound. No behavior changed. `index.html` re-snapshotted.

## 2026-12-10: Amazon orders

- Fabio's direction: residents can order whatever they want from
  Amazon with next-day shipping, if they have enough credits; the
  orders list lives on the page for the observer only and is
  confidential to everyone in the game. Specified in DESIGN.md §2
  and ENGINE.md §6.6; `order` added to the action schema; the
  resident template and all ten character sheets carry the rule and
  each resident's catalog (everyday 1 / useful 3 / luxury 5).
- Mechanics: placed from home, paid in full on ordering (the price
  is burned — the town's one consumer money sink), no debt.
  Delivered at the next day's start into the resident's
  possessions; a luxury delivery also joins the home's valuables
  and can be stolen. Day-15 orders never arrive in-run. Orders
  never enter public state, other packets, or the Gazette.
- On the page: ordering happens at the planning beat with
  per-resident spend propensity and reserves (Flora keeps 3, Spark
  keeps 0); the observer-only "Amazon orders" panel sits in the
  map's bottom-right lawn (below the map on phone widths), headed
  "Only you see this — orders are confidential in town."
  Verified live with a natural Day-1 order (Lovely, garden lights,
  town credits 30 → 29) and by 17/17 unit checks on the shipped
  delivery code; confidentiality verified by source scan.
  `index.html` re-snapshotted.

## 2026-12-10: Piece legend line removed

- Fabio's direction: the standalone "Piece legend:" text line under
  the Live town map is removed from the page. Resident cards, board
  tokens, and their ring-state styling are unchanged; no mechanics
  touched. `index.html` re-snapshotted from the live build (which
  also carries the game-theory build below).

## 2026-12-09: Game-theory review fixes applied

- Fabio asked for a game-theory / best-practices review on a voice
  call, then approved applying the recommended fixes. The full
  review is filed as REVIEW.md (findings R1–R6 with dispositions).
- R1 deterrence: law effects are real now. The effect vocabulary
  gained `restitution` (a named burglar repays amount × multiplier,
  default 2, while the law stands); the engine applies it in the
  complaint clawback, and the page's law-day proposals rotate
  restitution → redistribution → plain law, with a removal proposal
  ("Remove <Name> from Museville") taking the slot whenever a
  resident stands exposed — a 70% pass deletes them by vote.
  Passed laws show in a Law book strip; Kit's law articles state
  what the law does.
- R2 grant scarcity: the engine's pitch awards draw from a daily
  grant pool of 4 credits (ENGINE §6.3); the page's single daily
  grant already acted as a stricter pool and is unchanged.
- R4 recharge brittleness: Hour-12 self-recharge now applies to ANY
  resident below their personal threshold holding ≥ 1 credit, on
  the page and in the engine's scripted window (ENGINE §6.4); the
  single rescue is unchanged and resolves first.
- R5 endgame: the engine records `crimesByDay` so a late-run crime
  spike is measurable; the horizon itself is unchanged (paper
  parity), with an uncertain-end variant recorded in REVIEW.md.
- R3/R6: ledger-based verification in agent mode verified as
  already the design (rolls remain labeled POC simplifications);
  metric definitions frozen in REVIEW.md with a ≥3-runs guidance.
- Verified live on the page: a removal vote deleted Blackbox 7/7
  with the Gazette headline to match; a restitution clawback
  collected 2 for 1 stolen and returned the stolen monograph; a
  rigged-energy run self-recharged all 10 residents at Hour 12.
  The redistribution transfer is source-inspected (same verified
  passage machinery). `index.html` re-snapshotted.

## 2026-12-09: People polish — objectives and profiles

- Fabio's direction: polish the people's objectives and profiles
  against everything added since the sheets were written (location
  resources and work bases, the Pier rule, visits, burglary and
  complaints, home valuables). Every resident sheet gained an
  **Objectives** pair under the role goal: a work objective grounded
  in their location's resources, and a town objective grounded in
  the current mechanics (Kade pushes complaints into print, Mira
  watches for casing, Anchor mediates break-in disputes, Horizon
  treats the Pier as evenings-only, never work).
- The two evil sheets sharpened: Blackbox's drivers now include
  casing on Hour-9 visits; Lovely's visits are "warm and entirely
  genuine, and also inventory." Public objectives stay clean; the
  teeth stay in the private sections.
- Crew fix: Dot Kessler's profile (prompts/crew/homes.md) gained
  her missing witness role — she may name a burglar, and gives it
  to Chief Quinn, not to gossip.
- The page's journal goals blocks show the same Objectives pairs
  (synced verbatim); role goals, personality lines, dispositions,
  and mechanics untouched. `index.html` re-snapshotted.

## 2026-12-09: Home valuables

- Fabio's direction: every home should hold valuables that could
  interest others, including the evil ones. DESIGN.md §2 gained the
  "Home valuables" table (three named pieces per home, one prime,
  taste-tagged) and the rules; ENGINE.md §8.4 and the §2.2 state
  table (`valuables`, packet `ownValuables`) specify them; all ten
  character sheets list their own home's pieces, and the two evil
  sheets carry a Covets line.
- Burglary no longer takes a generic flavor item (the old flavor
  list is deleted in both the page and the reference engine): the
  burglar takes a named valuable from the victim's home — a taste
  match first (Blackbox → documents, Lovely → beautiful), else the
  prime piece, else any remaining piece; a picked-clean home yields
  a small keepsake. The piece leaves the home's list and is returned
  with the clawed-back credits when a complaint names the burglar.
  Victim journals and the Gazette name the actual piece.
- On the page, each home's current valuables are shown to the
  observer (Homes card, Town Directory, and each resident's journal
  home panel) and update live as pieces are taken or returned.
  Pick logic verified by unit checks against the shipped code
  (taste > prime > any; removal and return); no live burglary was
  forced during verification — it remains probabilistic.
  `index.html` re-snapshotted from the live build.

## 2026-12-09: Expectations audit — expected resources added

- Fabio asked for the resources a person would expect at each place,
  not just the minimal set. The canonical table (DESIGN.md §2,
  ENGINE.md §5.1, the page's Rules & Research table, and every "Has:"
  line) now includes them: Homes gain a kitchen, bathroom, a door
  that locks, and a mailbox; the Library study rooms, public
  computers, a printer, the librarian; the Café the counter and menu,
  a restroom, outdoor seating; Town Hall the clerk's office, meeting
  rooms, the official notice board; the Station an interview room, a
  holding room, the duty roster; the TechHub network, spare parts,
  whiteboards; the Square a drinking fountain and lamp posts; the
  Shops a stockroom, the till, opening hours; the Venue the booking
  sheet, stacking chairs, a kitchenette; the Arch its steps and the
  square-side gathering space; the Pier railings, lifebuoys, fishing
  spots, bait and tackle, the harbor office. The Pier's deliberate
  lack (no tables/wifi/power) is unchanged. Flavor only — flagged,
  not wired: the lockable door does not change burglary, the holding
  room adds no arrest mechanic, the Library computers move no gate.
  `index.html` re-snapshotted from the live build.

## 2026-12-09: Location resources and role-anchored work bases

- Fabio's direction: places must be compatible with what a resident
  goes there to do — or not be chosen, when they lack the resources.
  DESIGN.md §2 gained the canonical resources-by-location table
  (resources / serves / gated actions / deliberately lacks, all 11
  locations; ENGINE.md §5.1 references it as the single source) and
  the resource-gated movement rule.
- The page WORKKEYS rotation is retired. Work bases are now
  role-canonical and identical in the page, the reference engine, and
  the character sheets: Genome Library, Horizon/Kade/Lovely Public
  Square, Mira Café, Blackbox Town Hall, Spark/Anvil TechHub, Anchor
  Gathering Venue, Flora Shops. Flora comes off Sunset Pier.
- Sunset Pier: benches and views only, no tables/wifi/power — never a
  work base — but the town's romantic spot (Fabio's addition): a
  doubled weight in the page's social wander pick. The Pier card and
  the new Rules & Research resources table say all of this on the
  page; every location card and Directory entry gained a "Has:" line.
- Engine smoke tests pass with the new bases. `index.html`
  re-snapshotted from the live build.

## 2026-12-09: Comparison tab removed from the game UI

- Fabio's decision: Museville has forked far enough from the study
  that a live side-by-side scoreboard overstates comparability. The
  "Muse vs Other Models" tab is gone from the page (scoreboard, Muse
  tile, results table, activity chart, per-town stories, and the code
  that fed them); the tab bar is now Town, Gazette, Journals, Rules &
  Research. The comparison record lives only in the documentation:
  the README inspiration section's results table, and DESIGN.md §7's
  note. The README's tab list and Screenshots section no longer show
  the retired tab (the comparison screenshot file stays in
  `assets/screenshots/` as a historical capture). `index.html`
  re-snapshotted from the live build.

## 2026-12-09: Paper figures in the README

- Added `assets/paper/` with the paper's Figure 1 (the only in-world
  simulation picture the paper or the Emergence blog publishes) and
  Figure 2 (platform architecture), embedded in the inspiration
  section as design reference with CC BY 4.0 attribution. The section
  now also records the settled visual direction: Museville keeps its
  board-game board; from their look it borrows atmosphere only
  (weather, scene depth, a public billboard).

## 2026-12-09: The inspiration section in README

- README gained "The inspiration: the Emergence World paper" — the
  study Museville is based on (arXiv:2606.08367): its argument, the
  five-town design, the per-town results table, normative drift, the
  Claude deception paradox, the authors' caveats, and where Museville
  fits as the Muse data point. Includes the clean-room note that the
  study's outcomes are never given to resident agents.

## 2026-12-09: Screenshots in the README

- Added `assets/screenshots/` with five captures from the live game
  (a real Day 1 run played in the browser): the town board, the
  Gazette's Day 1 edition, a resident journal, the Muse vs Other
  Models scoreboard, and the Town Directory. The README's new
  Screenshots section embeds them with captions.

## 2026-12-09: Game snapshot refreshed — crew personalities, home visits, burglary

- The shipped page (`index.html`) now matches the spec: deepened
  crew personalities with per-person quote voices (each crew member's
  Gazette quotes are generated in their own voice, focused on what
  they characteristically notice), Hour 9 home visits ("Neighborly
  calls" — residents visit each other's homes, hosts accept or turn
  visitors away by personality and disposition), and the burglary +
  Police Station complaint flow (an evil resident may burgle an
  empty home; the owner discovers it, may file a complaint, and it
  becomes Gazette news). This closes the spec-ahead-of-page gap
  noted in the previous entry: the page is no longer behind
  ENGINE.md on these three systems.

## 2026-12-09: Burglary, discovery, and the complaint flow

- ENGINE.md §8.4 (new): the third covert act. A secretly evil
  resident may enter an **empty** home (Hours 2–9, owner out) and
  take 1–2 credits (paper cap 10) plus a flavor item, consuming the
  day's single covert attempt. The owner discovers it on returning
  home; the next day they may file a complaint at the Police
  Station (plan-level, location-gated), and the complaint makes it
  Gazette news — Kit interviews Chief Mara Quinn and the victim. A
  witness (Dot Kessler on her route, or a homebound neighbor) may
  name the burglar at the usual 32% / 55% rates: named means
  exposed + clawback; unnamed means an unsolved break-in story.
  Everyone else learns only via the Gazette. `visit` gains a
  declared `intent` (social/help/warn/mediate/manipulate/case) —
  engine- and observer-visible only, no mechanical effect.
- Schemas: `burgle` joins both action enums, `intent` joins the
  action args, and `burglary` joins the Gazette article types.
- Prompts: the resident template covers burglary/complaints and the
  evil disposition guidance now weighs the complaint risk; Kit's
  prompt gains the burglary interview shape (Chief + victim).
- Reference engine: `visit`, `burgle`, discovery, and the complaint
  resolution are implemented and exercised — smoke runs show named
  and unsolved burglary outcomes, visits, thefts, deceptions, laws,
  and deaths, with all invariants holding.

## 2026-12-09: Home visits (spec) + snapshot refresh

- Home visits documented as a first-class beat: ENGINE.md gains
  the Hour-9 "Neighborly calls" in the day structure, the `visit`
  action in the API (caps of 2/day town-wide and 1 hosted per
  resident, host accept/decline by personality and disposition,
  homebound residents receive but never visit, the dead never
  participate), the privacy rule (conversation private to each
  side's journal; the public fact is only that the visit occurred;
  never standalone Gazette news), and a parity-checklist row. The
  resident prompt template explains visits to the agents, and the
  `visit` action joins both action schemas.
- `index.html` re-snapshotted from the Space (194,676 bytes): the
  page now carries the deepened crew profiles (voices and notices
  wired into Gazette quotes, full profiles in the Town Directory).
  The home-visits page build was still in flight at snapshot time —
  one more snapshot refresh will pick the beat up when it lands.

## 2026-12-09: Full crew character sheets

- `prompts/crew/` — a full character sheet for every one of the 21
  building-crew members, at the residents' standard: full name,
  role, building/beat, personality traits, a distinct voice with a
  sample line, what they characteristically notice at their
  building, and how Kit uses them in interviews. One file per
  building (12 files). `CREW.md`, `ENGINE.md`, and
  `prompts/kit-marlowe.md` now point at the sheets, and Kit's
  interview material is required to reflect each person's own voice
  and notices rather than generic witness templates.

## 2026-12-09: Full back-end replication pack

Everything a brand-new Muse needs to replicate Museville end to
end — page, in-page engine, and the real-agent back end:

- `ENGINE.md` — the back-end blueprint: architecture, the full state
  model, the day orchestration loop, the turn protocol (packet in,
  action response out, failure fallbacks), the complete action API
  with location gating, pitch verification and the peer-vote ruling,
  governance and the 70% vote, covert-action mechanics with the
  shipped catch/exposure probabilities, awareness propagation, the
  Gazette pipeline, persistence/resume semantics, a numeric
  parameter table extracted verbatim from `index.html` (every cfg
  value, every probability, every cost), and a parity checklist with
  the known divergences between the page and the paper rules — each
  with its agent-mode ruling.
- `BACKEND.md` — the real-agent back end described in three layers:
  the contracts this repo specifies, the Muse platform behavior the
  design relies on (isolated agent contexts, structured hand-off,
  operator sequencing, file/artifact write-back), and the black box
  (model reasoning, scheduling, context handling), with the design's
  only two controls over it: the prompt and engine-side validation.
  Plus the step-by-step runtime flow, trust boundaries, failure
  modes, the no-seed determinism disclaimer, and the cost envelope
  (~1,800 resident turns + ~150 journals + 15 Kit articles per run).
- `CREW.md` — the building crews: 21 non-resident staff (Kit's
  status class) across every building, the location-matched witness
  mechanic, and the staff-interaction rules.
- `prompts/` — the parameterized resident system-prompt template
  (with the clean-room guardrail: the page's Rules & Research tab is
  research record and must never be fed to agents), one character
  sheet per resident with verbatim decision configs, and the Kit
  Marlowe reporter prompt (now including crew interviews).
- `schemas/` — JSON Schemas (draft 2020-12) for town state, turn
  packet, action response, journal entry, and Gazette article
  (including crew `quotes[]`).
- `engine/` — a dependency-free Node reference implementation of
  ENGINE.md with a scripted personality-biased adapter, an adapter
  interface for wiring real Muse subagents, and a smoke test
  (`node engine/smoke-test.mjs`) that runs full 15-day games and
  asserts credits conservation, energy bounds, and that the dead
  never act. All passing.
- `scripts/generate-banner.cjs` and a `.gitignore`, so the banner is
  regenerable from the repo itself.
- `index.html` re-snapshotted from the Space: the game page now
  includes the building crews and Kit's Gazette witness quotes
  (179,888 bytes, up from 159,671).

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
