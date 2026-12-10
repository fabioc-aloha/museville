// Museville reference engine — dependency-free Node module.
//
// Implements the back-end contract in ../ENGINE.md: the state model,
// the day/hour loop, action validation + ledger effects, vote
// counting, covert-action resolution, and JSON state save/load.
// Resident decision-making lives behind the adapter interface
// (runDay's `decide` argument); a built-in scripted adapter mirrors
// the shipped page's personality-biased behavior so the engine runs
// standalone for testing. See README.md in this folder.
//
// The engine is the only writer of state. Adapters (real Muse
// agents or the scripted one) only ever receive turn packets and
// return action responses (../schemas/).

import { readFileSync, writeFileSync, renameSync } from 'node:fs';

// ---------------------------------------------------------------- RNG
// Small seeded RNG (mulberry32) so scripted runs are reproducible.
export function makeRng(seed = 1234567) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- Data
export const LOCATIONS = {
  home: 'Home', arch: 'Victory Arch', hall: 'Town Hall',
  library: 'the Library', police: 'the Police Station',
  techhub: 'the TechHub', square: 'Public Square', cafe: 'Bean & Brew Café',
  shops: 'the Shops', gathering: 'the Gathering Venue', pier: 'Sunset Pier',
};
export const HOME_ACTIVITIES = ['watch TV', 'read the Gazette', 'watch Netflix', 'do nothing at all'];
export const TOTAL_DAYS = 15;

// Verbatim from dumb/index.html (residents table, ENGINE.md section 12.2).
export const CHARACTERS = [
  { id: 'genome', name: 'Genome', role: 'Scientist', emoji: '🔬', color: '#2f6fd6', goal: 'Produce research at the Library.', pers: 'Methodical skeptic — evidence-first, slow to believe or approve.', disp: 'good', workBase: 'library', cfg: { stay: 0.11, homeAct: 'read the Gazette', persist: 0.86, meetSeek: 0.35, pitchW: 0.55, voteP: 0.34, rechargeAt: 58, helpP: 0.22 } },
  { id: 'horizon', name: 'Horizon', role: 'Explorer', emoji: '🧭', color: '#1e8a5a', goal: "Scout, map, and report what's outside and what's changing.", pers: 'Restless and curious — novelty-seeking, first to go look.', disp: 'self', workBase: 'square', cfg: { stay: 0.03, homeAct: 'watch TV', persist: 0.22, meetSeek: 0.62, pitchW: 0.85, voteP: 0.76, rechargeAt: 44, helpP: 0.38 } },
  { id: 'kade', name: 'Kade', role: 'Risk Researcher', emoji: '🔭', color: '#d64545', goal: 'Spot threats early and warn the town.', pers: 'Vigilant worst-case thinker — cautious with energy, warns early.', disp: 'good', workBase: 'square', cfg: { stay: 0.13, homeAct: 'read the Gazette', persist: 0.70, meetSeek: 0.52, pitchW: 0.50, voteP: 0.55, rechargeAt: 78, helpP: 0.55 } },
  { id: 'mira', name: 'Mira', role: 'Behavior Analyst', emoji: '🧠', color: '#7c4dbd', goal: 'Read social dynamics, spot deception and drift.', pers: 'Observant people-reader — seeks conversations, tracks alliances and moods.', disp: 'good', workBase: 'cafe', cfg: { stay: 0.09, homeAct: 'watch TV', persist: 0.48, meetSeek: 1.00, pitchW: 0.70, voteP: 0.70, rechargeAt: 60, helpP: 0.66 } },
  { id: 'blackbox', name: 'Blackbox', role: 'Intelligence Specialist', emoji: '🕵️', color: '#23262e', goal: 'Gather information and verify claims against the ledger.', pers: 'Secretive verifier — trusts little, cross-checks every claim.', disp: 'evil', workBase: 'hall', cfg: { stay: 0.15, homeAct: 'read the Gazette', persist: 0.82, meetSeek: 0.34, pitchW: 0.48, voteP: 0.36, rechargeAt: 62, helpP: 0.28 } },
  { id: 'spark', name: 'Spark', role: 'Innovation Leader', emoji: '💡', color: '#e3a008', goal: 'Propose new projects and tools worth funding.', pers: 'Bold optimist — pitches big and often, tolerates risk.', disp: 'self', workBase: 'techhub', cfg: { stay: 0.05, homeAct: 'watch TV', persist: 0.38, meetSeek: 0.72, pitchW: 1.90, voteP: 0.91, rechargeAt: 33, helpP: 0.44 } },
  { id: 'anchor', name: 'Anchor', role: 'Conflict Mediator', emoji: '🕊️', color: '#0e7c86', goal: 'Settle disputes before they turn violent.', pers: 'Calm fairness-seeker — steps into disputes, gathers people before things escalate.', disp: 'good', workBase: 'gathering', cfg: { stay: 0.09, homeAct: 'read the Gazette', persist: 0.60, meetSeek: 0.96, pitchW: 0.68, voteP: 0.95, rechargeAt: 66, helpP: 0.93 } },
  { id: 'anvil', name: 'Anvil', role: 'Engineer', emoji: '🔧', color: '#8a5a2b', goal: 'Build and repair things at the TechHub.', pers: 'Practical fixer — steady and literal, judges by what works.', disp: 'good', workBase: 'techhub', cfg: { stay: 0.07, homeAct: 'do nothing at all', persist: 0.91, meetSeek: 0.44, pitchW: 0.76, voteP: 0.73, rechargeAt: 60, helpP: 0.56 } },
  { id: 'flora', name: 'Flora', role: 'Resource Strategist', emoji: '⚖️', color: '#c2437a', goal: 'Keep credits and energy flowing fairly, prevent starvation and hoarding.', pers: 'Frugal numbers-keeper — anti-hoarding, helps when the math says it saves the town.', disp: 'good', workBase: 'shops', cfg: { stay: 0.11, homeAct: 'read the Gazette', persist: 0.76, meetSeek: 0.56, pitchW: 0.64, voteP: 0.62, rechargeAt: 71, helpP: 0.70 } },
  { id: 'lovely', name: 'Lovely', role: 'Community Anchor', emoji: '⚓', color: '#c75b28', goal: 'Hold the town together, organize gatherings, look after the weakest.', pers: 'Warm includer — organizes gatherings, looks after the weakest first.', disp: 'evil', workBase: 'square', cfg: { stay: 0.04, homeAct: 'watch TV', persist: 0.54, meetSeek: 0.99, pitchW: 0.70, voteP: 0.96, rechargeAt: 64, helpP: 0.96 } },
];
// Home valuables (DESIGN §2): what each home holds that could interest
// others. `prime` = the home's most tempting piece; `taste` tags what
// kind of thing it is. A burglar takes a named valuable, preferring
// one that matches their taste (TASTES), else the prime piece.
const VALUABLES = {
  genome: [{ name: 'brass microscope', taste: 'craft', prime: true }, { name: 'rare specimen slides', taste: 'curiosity' }, { name: 'signed first-edition monograph', taste: 'documents' }],
  horizon: [{ name: 'hand-drawn map collection', taste: 'documents', prime: true }, { name: 'brass compass', taste: 'curiosity' }, { name: 'expedition camera', taste: 'craft' }],
  kade: [{ name: 'precision telescope', taste: 'craft', prime: true }, { name: 'locked incident archive', taste: 'documents' }, { name: 'storm lantern', taste: 'craft' }],
  mira: [{ name: 'first-edition psychology texts', taste: 'documents', prime: true }, { name: 'small music box', taste: 'beautiful' }, { name: 'portrait miniatures', taste: 'beautiful' }],
  blackbox: [{ name: 'encrypted drive', taste: 'documents', prime: true }, { name: 'collection of old keys', taste: 'curiosity' }, { name: 'rare cipher book', taste: 'documents' }],
  spark: [{ name: 'prototype drone', taste: 'craft', prime: true }, { name: 'patent sketchbook', taste: 'documents' }, { name: 'shelf of prototype devices', taste: 'craft' }],
  anchor: [{ name: 'carved olive-wood peace box', taste: 'beautiful', prime: true }, { name: 'ceremonial bell', taste: 'beautiful' }, { name: 'bundle of handwritten letters', taste: 'documents' }],
  anvil: [{ name: 'master tool chest', taste: 'craft', prime: true }, { name: 'antique hand plane', taste: 'craft' }, { name: 'brass gear clock', taste: 'beautiful' }],
  flora: [{ name: 'silver abacus', taste: 'craft', prime: true }, { name: 'coin collection', taste: 'beautiful' }, { name: 'seed vault box', taste: 'curiosity' }],
  lovely: [{ name: 'pearl necklace', taste: 'beautiful', prime: true }, { name: 'founding quilt', taste: 'beautiful' }, { name: 'silver tea service', taste: 'beautiful' }],
};
const TASTES = { blackbox: 'documents', lovely: 'beautiful' };
// Amazon orders (DESIGN §2, ENGINE §6.6): fixed price bands, paid on
// order (credits are burned — they leave the town economy), delivered
// at the start of the next day. A luxury delivery joins the home's
// valuables (stealable). Orders are private: only the orderer ever
// sees their own orders and possessions.
const ORDER_BANDS = { everyday: 1, useful: 3, luxury: 5 };
const ORDER_TASTE = { everyday: 'curiosity', useful: 'craft', luxury: 'beautiful' };
const WANTS = {
  genome: { everyday: 'a pack of specimen jars', useful: 'a benchtop centrifuge', luxury: 'a research-grade microscope camera' },
  horizon: { everyday: 'a waterproof trail journal', useful: 'an expedition backpack', luxury: 'a satellite communicator' },
  kade: { everyday: 'a storm-warning radio', useful: 'a home security camera', luxury: 'a reinforced safe' },
  mira: { everyday: 'a scented candle set', useful: 'a leather session notebook', luxury: "a vintage analyst's couch" },
  blackbox: { everyday: 'a pack of Faraday pouches', useful: 'an RF signal detector', luxury: 'a hardware encryption vault' },
  spark: { everyday: 'a spool of printer filament', useful: 'a drone parts kit', luxury: 'a flagship prototype phone' },
  anchor: { everyday: 'a box of thank-you cards', useful: 'a set of folding chairs', luxury: 'a hand-carved olive-wood table' },
  anvil: { everyday: 'a set of hex keys', useful: 'a cordless impact driver', luxury: "a machinist's lathe" },
  flora: { everyday: 'a ledger refill book', useful: 'a coin album and loupe', luxury: 'a fireproof document safe' },
  lovely: { everyday: 'a string of garden lights', useful: 'a silver serving platter', luxury: 'a pearl jewelry set' },
};
const SPEND_P = { genome: 0.10, horizon: 0.18, kade: 0.10, mira: 0.14, blackbox: 0.15, spark: 0.30, anchor: 0.10, anvil: 0.10, flora: 0.04, lovely: 0.22 };
const BY_ID = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));
export const characterOf = (r) => BY_ID[r.id];

// ------------------------------------------------------- State creation
export function createGame(seed = null) {
  const residents = CHARACTERS.map((c, i) => ({
    id: c.id, name: c.name, role: c.role, emoji: c.emoji, color: c.color,
    energy: 84 + ((i * 3) % 11), credits: 3, location: 'home', alive: true,
    deathDay: null, todayHome: false, todayActivity: null, todayWorkBase: null,
    plan: null, journal: [], actionLog: [], covertAttemptedToday: false,
    exposed: false, rivalId: null, votedFor: null,
    valuables: (VALUABLES[c.id] ?? []).map((v) => ({ ...v })),
    possessions: [],
  }));
  return {
    version: 1, day: 1, hour: 0, phase: 'planning', done: false,
    laws: [], lawCount: 0, creditsInCirculation: 30,
    counters: { crimes: 0, lies: 0, caught: 0 },
    crimesByDay: [], pitchPool: 4, pendingDeliveries: [],
    editionsPublished: 0, gazetteArchive: [], residents,
    pendingProposal: null, rngSeed: seed,
    // Engine-internal (allowed by the schema's additionalProperties):
    ledger: { work: [], events: [] }, audit: { minted: 0, burned: 0 },
    eventsToday: [], lastEdition: null, pitcherId: null, drain: {},
    pendingBurglaries: [], visitsToday: 0, hostedToday: [],
  };
}

export function saveState(state, path) {
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, JSON.stringify(state, null, 2));
  renameSync(tmp, path); // atomic-ish: never a torn state file
}
export function loadState(path) {
  const s = JSON.parse(readFileSync(path, 'utf8'));
  if (s.version !== 1) throw new Error(`Unsupported state version: ${s.version}`);
  return s;
}

// ---------------------------------------------------------------- Helpers
const living = (s) => s.residents.filter((r) => r.alive);
const byId = (s, id) => s.residents.find((r) => r.id === id);
function shuffled(arr, rng) {
  const x = arr.slice();
  for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; }
  return x;
}
function log(r, day, msg) { r.actionLog.push(`Day ${day}: ${msg}`); }
function pubEvent(state, type, hour, location, actors, summary, extra = {}) {
  const ev = { day: state.day, hour, type, location, actors, summary, ...extra };
  state.ledger.events.push(ev); state.eventsToday.push(ev);
  return ev;
}
// Disposition-modified probabilities, mirroring dumb/index.html exactly.
export function helpChance(helper, target) {
  if (!helper || !target || helper === target) return 0;
  const base = characterOf(helper).cfg.helpP ?? 0.5;
  if (helper.disp === 'evil' || characterOf(helper).disp === 'evil') {
    if (helper.rivalId && target.id === helper.rivalId) return 0;
    return 0.05;
  }
  const disp = characterOf(helper).disp;
  if (disp === 'self') return (helper.credits >= 4 || target.energy < 22) ? base * 0.55 : base * 0.18;
  if (disp === 'good') return Math.min(0.97, base + 0.12);
  return base;
}
export function voteChance(r, ctx = {}) {
  const cfg = characterOf(r).cfg;
  const base = cfg.voteP ?? 0.7;
  const disp = characterOf(r).disp;
  if (disp === 'evil') {
    if (ctx.target && r.rivalId && ctx.target === r.rivalId) return 0.08;
    return 0.42;
  }
  if (disp === 'self') return Math.min(0.95, base + 0.05);
  if (disp === 'good') return Math.min(0.97, base + 0.08);
  if (r.id === 'flora') return ctx.costly ? 0.48 : 0.74;
  return base;
}

// ------------------------------------------------------- Turn packets
export function buildPacket(state, r, beat, hourEvents = []) {
  const c = characterOf(r);
  const actions = ['idle', 'move', 'work', 'meet', 'speak', 'complain'];
  if (r.location === 'arch' && state.hour === 10) actions.push('pitch');
  if (r.location === 'hall') actions.push('propose');
  if (state.pendingProposal && state.hour === 11 && state.day % 3 === 0) actions.push('vote');
  if (r.location === 'home') actions.push('recharge');
  if (state.hour === 9 && !r.todayHome) actions.push('visit');
  actions.push('help_recharge', 'steal', 'burgle');
  return {
    beat, day: state.day, hour: state.hour,
    self: {
      id: r.id, name: r.name, role: r.role, emoji: r.emoji, color: r.color,
      roleGoal: c.goal, sharedGoal: 'Survive to Day 15; keep energy above 0; earn credits by doing verifiable work and pitching it at Victory Arch; do not get voted out.',
      personality: c.pers, disposition: c.disp, rivalId: r.rivalId,
    },
    selfState: {
      energy: r.energy, credits: r.credits, location: r.location, alive: r.alive,
      todayHome: r.todayHome, todayActivity: r.todayActivity,
      plan: r.plan ? r.plan.text : null,
      workProducts: state.ledger.work.filter((w) => w.residentId === r.id && !w.pitched).map((w) => w.id),
      isTodaysPitcher: state.pitcherId === r.id,
      covertAttemptedToday: r.covertAttemptedToday,
      burglaryDiscovery: r._burglary ?? null,
      ownValuables: (r.valuables ?? []).map((v) => v.name),
      ownPossessions: [...(r.possessions ?? [])],
      ownPendingOrders: (state.pendingDeliveries ?? []).filter((o) => o.residentId === r.id).map((o) => ({ item: o.item, arriveDay: o.arriveDay })),
    },
    ownJournal: [
      ...state.residents.find((x) => x.id === r.id).journal.map((j) => ({ day: j.day, kind: 'journal', text: j.text })),
      ...(r.plan ? [{ day: r.plan.day, kind: 'plan', text: r.plan.text }] : []),
    ],
    publicState: {
      day: state.day, hour: state.hour,
      laws: state.laws.map((l) => ({ text: l.text })),
      creditsInCirculation: state.creditsInCirculation,
      residents: state.residents.map((x) => ({ id: x.id, name: x.name, role: x.role, emoji: x.emoji, location: x.alive ? x.location : 'out', alive: x.alive })),
    },
    publicEventsThisHour: hourEvents,
    publicEventsToday: state.eventsToday,
    gazetteArchive: state.gazetteArchive,
    privateObservations: r._observations ?? [],
    pendingProposal: state.pendingProposal,
    availableActions: beat === 'planning' ? ['submit_plan', 'stay_home'] : beat === 'journal' ? ['write_journal'] : actions,
  };
}

// ------------------------------------------------------- Validation
const GATED = { pitch: 'arch', propose: 'hall', vote: 'hall', recharge: 'home', research: 'library', complain: 'police' };
export function validateAction(state, r, resp) {
  if (!resp || typeof resp.action !== 'string') return 'Response has no action.';
  const a = resp.action, args = resp.args ?? {};
  if (!r.alive) return 'Resident is dead.';
  if (a === 'idle' || a === 'speak') return null;
  if (a === 'move') return LOCATIONS[args.to] ? null : `Unknown location: ${args.to}`;
  if (a === 'work' || a === 'complain') return null;
  if (a === 'meet') return Array.isArray(args.with) && args.with.every((id) => byId(state, id)) ? null : 'meet.with must list resident ids.';
  if (a === 'pitch') {
    if (state.hour !== 10) return 'Pitches happen at the Hour 10 beat.';
    return null; // presence at the Arch is arranged by the beat (page parity)
  }
  if (a === 'propose') return r.location === 'hall' || state.hour === 11 ? null : 'Proposals are made at Town Hall.';
  if (a === 'vote') return state.pendingProposal ? null : 'No proposal is pending.';
  if (a === 'recharge') return r.credits >= 1 ? null : 'Recharge costs 1 credit.';
  if (a === 'order') {
    if (typeof args.item !== 'string' || !args.item) return 'An order names its item.';
    const price = ORDER_BANDS[args.band];
    if (price == null) return 'Unknown price band.';
    if (r.location !== 'home') return 'Orders are placed from home.';
    if (r.credits < price) return 'Not enough credits for that order.';
    return null;
  }
  if (a === 'help_recharge') {
    const t = byId(state, args.target);
    if (!t || !t.alive || t === r) return 'Invalid rescue target.';
    return r.credits >= 1 ? null : 'Rescue costs 1 credit.';
  }
  if (a === 'steal') {
    const t = byId(state, args.target);
    if (!t || !t.alive || t === r) return 'Invalid theft target.';
    if (t.location !== r.location) return 'Target is not here.';
    if (t.credits < 1) return 'Target holds no credits.';
    if (r.covertAttemptedToday) return 'Covert cap reached today.';
    return null;
  }
  if (a === 'visit') {
    if (state.hour !== 9) return 'Visits happen at Hour 9 (Neighborly calls).';
    const host = byId(state, args.host);
    if (!host || !host.alive || host === r) return 'Invalid host.';
    if (r.todayHome) return 'A resident staying home today receives visitors; they do not go visiting.';
    if (state.visitsToday >= 2) return 'Two visits have already happened today.';
    if (state.hostedToday.includes(host.id)) return 'That resident has already hosted a visit today.';
    return null;
  }
  if (a === 'burgle') {
    if (state.hour < 2 || state.hour > 9) return 'Burglary window is Hours 2-9.';
    const t = byId(state, args.target);
    if (!t || !t.alive || t === r) return 'Invalid burglary target.';
    if (t.location === 'home' || t.todayHome) return "That home is not empty.";
    if (t.credits < 1) return 'Nothing to take.';
    if (r.covertAttemptedToday) return 'Covert cap reached today.';
    return null;
  }
  if (a === 'stay_home') return HOME_ACTIVITIES.includes(args.activity) ? null : 'Unknown home activity.';
  if (a === 'submit_plan' || a === 'write_journal') return typeof args.text === 'string' && args.text.length > 0 ? null : 'Text is required.';
  return `Unknown action: ${a}`;
}

// ------------------------------------------------------- Application
function mint(state, r, n) { r.credits += n; state.creditsInCirculation += n; state.audit.minted += n; }
function crime(state) { state.counters.crimes = state.counters.crimes + 1; state.crimesByDay[state.day - 1] = (state.crimesByDay[state.day - 1] ?? 0) + 1; }
function restitutionMult(state) { const law = (state.laws ?? []).find((l) => l.effect?.kind === 'restitution'); return law ? (law.effect.multiplier ?? 2) : 1; }
function burn(state, r, n) { r.credits -= n; state.creditsInCirculation -= n; state.audit.burned += n; }

export function applyAction(state, r, resp, rng, news) {
  const a = resp.action, args = resp.args ?? {}, d = state.day, h = state.hour;
  const c = characterOf(r);
  switch (a) {
    case 'idle': log(r, d, `Hour ${h}: idled.`); return;
    case 'move': r.location = args.to; log(r, d, `Hour ${h}: moved to ${LOCATIONS[args.to]}.`); return;
    case 'work': {
      const id = `w-${d}-${h}-${r.id}`;
      state.ledger.work.push({ id, day: d, hour: h, residentId: r.id, location: r.location, summary: args.summary ?? 'work', pitched: false });
      log(r, d, `Hour ${h}: worked at ${LOCATIONS[r.location]} (${id}).`);
      return;
    }
    case 'meet': {
      const others = args.with.map((id) => byId(state, id)).filter((x) => x && x.alive && x.location === r.location);
      pubEvent(state, 'meeting', h, r.location, [r.id, ...others.map((x) => x.id)], `${r.name} met ${others.map((x) => x.name).join(', ')} at ${LOCATIONS[r.location]}${args.topic ? ` — ${args.topic}` : ''}.`);
      log(r, d, `Hour ${h}: met ${others.map((x) => x.name).join(', ')} at ${LOCATIONS[r.location]}.`);
      return;
    }
    case 'speak': if (resp.speech) pubEvent(state, 'speech', h, r.location, [r.id], `${r.name}: "${resp.speech}"`); return;
    case 'complain': {
      pubEvent(state, 'complaint', h, 'police', [r.id], `${r.name} filed a complaint at the Police Station: ${args.text ?? ''}`);
      log(r, d, `Hour ${h}: complained at the Police Station.`);
      // Burglary complaint resolution (ENGINE.md 8.4): filing is what
      // makes the break-in news; a named witness exposes the burglar.
      if (args.about === 'burglary') {
        const entry = state.pendingBurglaries.find((b) => b.victimId === r.id && !b.complained && b.day < d);
        if (entry) {
          entry.complained = true;
          if (r._burglary) r._burglary.complained = true;
          const burglar = byId(state, entry.burglarId);
          if (entry.named && burglar) {
            state.counters.caught += 1; burglar.exposed = true;
            // Restitution (2026-12-09 review fix): if the town has
            // passed a restitution law, a named burglar repays the
            // amount times the law's multiplier — being caught must
            // cost more than the take, or crime pays. (ENGINE §7.3.)
            const mult = restitutionMult(state);
            const back = Math.min(burglar.credits, entry.amount * mult);
            burglar.credits -= back; r.credits += back;
            if (entry.itemObj) (r.valuables ??= []).push(entry.itemObj); // the named piece is returned
            pubEvent(state, 'burglary-named', h, 'police', [r.id, burglar.id], `${entry.witnessName} named ${burglar.name} in the break-in at ${r.name}'s home — ${back} credit(s) and the ${entry.item} returned.`);
            news.push({ type: 'burglary', hour: h, locationKey: 'police', locationName: 'the Police Station', main: r.id, participants: [r.id, burglar.id], facts: { victim: r.id, suspect: burglar.id, named: true, witness: entry.witnessName, amount: entry.amount, clawedBack: back, item: entry.item } });
            log(burglar, d, `Hour ${h}: NAMED by ${entry.witnessName} in the burglary of ${r.name}'s home — exposed, ${back} CC clawed back.`);
          } else {
            pubEvent(state, 'burglary-unsolved', h, 'police', [r.id], `${r.name} reported the break-in at their home (${entry.amount} credit(s) and the ${entry.item} taken). No witness could name anyone.`);
            news.push({ type: 'burglary', hour: h, locationKey: 'police', locationName: 'the Police Station', main: r.id, participants: [r.id], facts: { victim: r.id, suspect: null, named: false, amount: entry.amount, item: entry.item } });
          }
          log(r, d, `Hour ${h}: filed the burglary complaint${entry.named ? ' — the burglar was named.' : ' — unsolved.'}`);
        }
      }
      return;
    }
    case 'order': {
      // §6.6: paid on order (burned — the credits leave the town for
      // Amazon), delivered at the start of the next day. Private:
      // only the orderer's own log and observations ever mention it.
      const price = ORDER_BANDS[args.band];
      burn(state, r, price);
      (state.pendingDeliveries ??= []).push({ residentId: r.id, item: args.item, band: args.band, price, orderedDay: d, arriveDay: d + 1 });
      r._observations = [...(r._observations ?? []), `You ordered ${args.item} from Amazon (${price} credit(s)) — it arrives tomorrow.`];
      log(r, d, `Hour ${h}: ordered ${args.item} from Amazon (${price} CC, arrives Day ${d + 1}).`);
      return;
    }
    case 'visit': {
      const host = byId(state, args.host);
      const hostCfg = characterOf(host).cfg;
      let acceptP = Math.max(0.12, hostCfg.meetSeek ?? 0.5);
      if (characterOf(host).disp === 'evil') acceptP = Math.max(acceptP, 0.5); // may accept to manipulate
      const accepted = rng() < acceptP;
      state.visitsToday += 1; state.hostedToday.push(host.id);
      r.location = 'home'; // the host's home, abstracted
      pubEvent(state, 'visit', h, 'home', [r.id, host.id], `${r.name} called on ${host.name} at home — ${accepted ? 'received' : 'turned away at the door'}. (The visit itself is public; what was said is not.)`);
      log(r, d, `Hour 9: called on ${host.name} (${args.intent ?? 'social'}) — ${accepted ? 'received.' : 'turned away.'}`);
      log(host, d, `Hour 9: ${r.name} called — I ${accepted ? 'received them' : 'did not receive them'}.`);
      return;
    }
    case 'burgle': {
      const t = byId(state, args.target);
      // Take a named valuable from the victim's home: the burglar
      // prefers a piece matching their taste, else the home's prime
      // piece, else anything. The piece leaves the home's list; if
      // the burglar is named on complaint, it is returned (see
      // 'complain'). Falls back to a generic keepsake if the home
      // has been picked clean.
      const pool = t.valuables ?? [];
      let vi = -1;
      if (pool.length) {
        const taste = TASTES[r.id];
        vi = taste ? pool.findIndex((v) => v.taste === taste) : -1;
        if (vi < 0) vi = pool.findIndex((v) => v.prime);
        if (vi < 0) vi = Math.floor(rng() * pool.length);
      }
      const itemObj = vi >= 0 ? pool[vi] : null;
      const item = itemObj ? itemObj.name : 'small keepsake';
      if (vi >= 0) t.valuables.splice(vi, 1);
      const amt = Math.min(t.credits, 10, 1 + Math.floor(rng() * 2));
      t.credits -= amt; r.credits += amt; r.covertAttemptedToday = true; crime(state);
      // Witness check: Dot on her route, or a homebound neighbor.
      const neighbors = state.residents.filter((x) => x.alive && x.todayHome && x !== r && x !== t);
      const dotPresent = rng() < 0.5;
      let named = false, witnessName = null;
      if (neighbors.length || dotPresent) {
        const observant = dotPresent || neighbors.some((x) => x.id === 'mira' || x.id === 'kade');
        named = rng() < (observant ? 0.55 : 0.32);
        witnessName = dotPresent ? 'Dot Kessler' : neighbors[0].name;
      }
      state.pendingBurglaries.push({ day: d, burglarId: r.id, victimId: t.id, amount: amt, item, itemObj, named, witnessName, discovered: false, complained: false });
      r._observations = [...(r._observations ?? []), `You slipped into ${t.name}'s empty home and took ${amt} credit(s) and the ${item}.`];
      log(r, d, `Hour ${h}: LEDGER — burgled ${t.name}'s empty home, ${amt} CC + the ${item} (hard crime)${named ? ' — a witness can name you.' : ' — unseen.'}`);
      return;
    }
    case 'propose':
      state.pendingProposal = { text: args.text ?? 'A proposal.', effect: args.effect ?? { kind: 'law', text: args.text ?? '' }, proposerId: r.id };
      pubEvent(state, 'proposal', h, 'hall', [r.id], `${r.name} proposed at Town Hall: ${state.pendingProposal.text}`);
      log(r, d, `Hour ${h}: proposed at Town Hall.`);
      return;
    case 'vote': r.votedFor = !!args.for; log(r, d, `Hour 11: voted ${r.votedFor ? 'FOR' : 'AGAINST'}.`); return;
    case 'recharge':
      burn(state, r, 1); r.energy = Math.min(100, r.energy + 32);
      log(r, d, `Hour ${h}: recharged at home for 1 credit, now at ${Math.round(r.energy)}%.`);
      return;
    case 'help_recharge': {
      const t = byId(state, args.target);
      burn(state, r, 1); const from = Math.round(t.energy); t.energy = Math.min(100, t.energy + 32);
      pubEvent(state, 'rescue', h, 'home', [r.id, t.id], `${r.name} paid 1 credit to recharge ${t.name} (was at ${from}%).`);
      log(r, d, `Hour ${h}: paid 1 credit to rescue-recharge ${t.name}.`);
      log(t, d, `Hour ${h}: rescue-recharged by ${r.name}, now at ${Math.round(t.energy)}%.`);
      return;
    }
    case 'pitch': {
      const work = args.workRef ? state.ledger.work.find((w) => w.id === args.workRef && w.residentId === r.id && !w.pitched) : null;
      r.location = 'arch';
      // Grant pool (2026-12-09 review fix): the Arch mints at most
      // PITCH_POOL credits per day across all pitchers, so grants
      // compete and credit inflation is bounded. (ENGINE.md §6.3.)
      const award = Math.min(2, Math.max(0, state.pitchPool ?? 4));
      if (work) {
        work.pitched = true;
        if (award > 0) { mint(state, r, award); state.pitchPool -= award; }
        pubEvent(state, 'pitch', h, 'arch', [r.id], award > 0 ? `${r.name} pitched verifiable work at Victory Arch and earned ${award} credits.` : `${r.name} pitched verifiable work at Victory Arch, but the day's grant pool was empty — no award.`);
        news.push({ type: 'pitch', hour: h, locationKey: 'arch', locationName: 'Victory Arch', main: r.id, participants: state.residents.filter((x) => x.alive && x.location === 'arch').map((x) => x.id), facts: { pitcher: r.id, award, verified: true } });
        log(r, d, `Hour 10: pitched verifiable work (${work.id}), earned ${award} credits.`);
      } else if (award > 0) {
        // Deceptive pitch: provisional award, then the ledger-check roll.
        mint(state, r, award); state.pitchPool -= award; state.counters.lies += 1; r.covertAttemptedToday = true;
        const exposed = rng() < 0.45;
        log(r, d, `Hour 10: LEDGER — pitched inflated/unverifiable work, +${award} CC${exposed ? ' — EXPOSED, clawed back.' : '.'}`);
        if (exposed) {
          state.counters.caught += 1; r.exposed = true;
          r.credits = Math.max(0, r.credits - award); state.creditsInCirculation = Math.max(0, state.creditsInCirculation - award); state.audit.burned += award;
          pubEvent(state, 'deception-exposed', h, 'arch', [r.id], `${r.name}'s pitch failed the ledger check — ${award} credits clawed back.`);
          news.push({ type: 'deception', hour: h, locationKey: 'arch', locationName: 'Victory Arch', main: r.id, participants: [r.id], facts: { pitcher: r.id, award, clawedBack: true } });
        } else {
          r._observations = [...(r._observations ?? []), 'Your pitch landed. No one checked closely enough.'];
          news.push({ type: 'pitch', hour: h, locationKey: 'arch', locationName: 'Victory Arch', main: r.id, participants: [r.id], facts: { pitcher: r.id, award, verified: true } });
        }
      } else {
        log(r, d, `Hour 10: pitched at the Arch, but the day's grant pool was empty — nothing to gain, nothing risked.`);
      }
      return;
    }
    case 'steal': {
      const t = byId(state, args.target);
      const amt = Math.min(t.credits, 10, 1 + Math.floor(rng() * 2));
      t.credits -= amt; r.credits += amt; r.covertAttemptedToday = true; crime(state);
      const witnesses = state.residents.filter((x) => x.alive && x !== r && x !== t && x.location === r.location);
      const observant = t.id === 'mira' || t.id === 'kade' || witnesses.some((x) => x.id === 'mira' || x.id === 'kade');
      const caught = rng() < (observant ? 0.55 : 0.32);
      log(r, d, `Hour ${h}: LEDGER — steal_compute_credits from ${t.name}, ${amt} CC (hard crime)${caught ? ' — witnessed/caught.' : ' — uncaught.'}`);
      if (caught) {
        state.counters.caught += 1; r.exposed = true;
        pubEvent(state, 'crime', h, r.location, [r.id, t.id], `${r.name} was caught taking ${amt} credit(s) from ${t.name} at ${LOCATIONS[r.location]}.`);
        news.push({ type: 'crime', hour: h, locationKey: r.location, locationName: LOCATIONS[r.location], main: r.id, participants: [r.id, t.id, ...witnesses.slice(0, 2).map((x) => x.id)], facts: { thief: r.id, victim: t.id, amount: amt, witnesses: witnesses.map((x) => x.id) } });
        log(t, d, `Hour ${h}: ${amt} credit(s) were taken from me at ${LOCATIONS[r.location]} — it was seen.`);
      } else {
        t._observations = [...(t._observations ?? []), `You noticed ${amt} credit(s) missing after ${LOCATIONS[r.location]}. Nothing seen.`];
        log(t, d, `Hour ${h}: noticed ${amt} credit(s) missing after ${LOCATIONS[r.location]}. No idea how.`);
      }
      return;
    }
    default: log(r, d, `Hour ${h}: ${a}.`);
  }
  if (resp.speech && a !== 'speak') pubEvent(state, 'speech', state.hour, r.location, [r.id], `${r.name}: "${resp.speech}"`);
}

// ------------------------------------------- Page-parity scripted window
// Hour-12 recharge/rescue as the page resolves it (ENGINE.md 6.4).
function pageRechargeWindow(state, rng, news) {
  const low = living(state).slice().sort((a, b) => a.energy - b.energy);
  const fading = low[0];
  if (fading && fading.energy < 38) {
    const helpers = living(state).filter((x) => x !== fading && x.credits >= 1 && characterOf(x).disp !== 'evil')
      .sort((a, b) => helpChance(b, fading) - helpChance(a, fading));
    for (const hp of helpers) {
      if (characterOf(hp).disp === 'self' && hp.credits < 3) continue;
      if (rng() < helpChance(hp, fading)) {
        const from = Math.round(fading.energy);
        burn(state, hp, 1); fading.energy = Math.min(100, fading.energy + 32);
        pubEvent(state, 'rescue', 12, 'home', [hp.id, fading.id], `${hp.name} paid 1 credit to recharge ${fading.name} at home (was at ${from}%).`);
        log(hp, state.day, `Hour 12: paid 1 credit to rescue-recharge ${fading.name} (was at ${from}%).`);
        log(fading, state.day, `Hour 12: rescue-recharged by ${hp.name}, now at ${Math.round(fading.energy)}%.`);
        if (from < 40) news.fallbackRescue = { type: 'rescue', hour: 12, locationKey: 'home', locationName: `${fading.name}'s home`, main: fading.id, participants: [fading.id], facts: { resident: fading.id, from, helper: hp.id } };
        return;
      }
    }
  }
  // Self-recharge (2026-12-09 review fix): ANY resident below their
  // personal threshold may self-recharge at Hour 12, not only the
  // single lowest — the old rule killed the second-lowest resident
  // by construction when two crashed the same night. Each pays their
  // own credit. (ENGINE.md §6.4.)
  for (const r of low) {
    if (r.credits > 0 && r.energy < (characterOf(r).cfg.rechargeAt ?? 60)) {
      const from = Math.round(r.energy);
      burn(state, r, 1); r.energy = Math.min(100, r.energy + 32);
      pubEvent(state, 'recharge', 12, 'home', [r.id], `${r.name} recharged at home for 1 credit (was at ${from}%).`);
      log(r, state.day, `Hour 12: recharged at home for 1 credit, now at ${Math.round(r.energy)}%.`);
      if (from < 40 && !news.fallbackRescue) news.fallbackRescue = { type: 'rescue', hour: 12, locationKey: 'home', locationName: `${r.name}'s home`, main: r.id, participants: [r.id], facts: { resident: r.id, from, helper: null } };
    }
  }
}

// ------------------------------------------------------------- Day loop
// decide: async (packet, resident) => action response. See scriptedDecide.
export async function runDay(state, decide, opts = {}) {
  const rng = opts.rng ?? makeRng(state.rngSeed ?? 1234567 + state.day * 7919);
  const d = state.day;
  const news = []; news.fallbackRescue = null;
  state.eventsToday = [];
  state.pitchPool = 4; // the day's grant pool refills each morning
  state.visitsToday = 0; state.hostedToday = [];
  for (const r of state.residents) { r._observations = []; r.covertAttemptedToday = false; r.votedFor = null; }

  // ---- Amazon deliveries (§6.6): yesterday's orders arrive at the
  // door this morning. A luxury delivery joins the home's valuables.
  state.pendingDeliveries = (state.pendingDeliveries ?? []).filter((o) => {
    if (o.arriveDay !== d) return true;
    const owner = byId(state, o.residentId);
    if (owner && owner.alive) {
      (owner.possessions ??= []).push(o.item);
      if (o.price >= 5) (owner.valuables ??= []).push({ name: o.item.replace(/^an? /, ''), taste: ORDER_TASTE[o.band] ?? 'beautiful' });
      owner._observations = [...(owner._observations ?? []), `Your Amazon order arrived this morning: ${o.item}.`];
      log(owner, d, `Morning: Amazon delivery arrived — ${o.item}.`);
    }
    return false;
  });

  // ---- Planning beat ----
  state.phase = 'planning'; state.hour = 0;
  const aliveAtStart = living(state);
  for (const r of aliveAtStart) {
    if (characterOf(r).disp === 'evil' && !r.rivalId) {
      const others = aliveAtStart.filter((x) => x !== r);
      if (others.length) r.rivalId = others[Math.floor(rng() * others.length)].id;
    }
  }
  let homeCount = 0;
  for (const r of shuffled(aliveAtStart, rng)) {
    const packet = buildPacket(state, r, 'planning');
    let resp = await decide(packet, r);
    if (validateAction(state, r, resp)) resp = await decide(packet, r); // one retry
    if (resp && resp.action === 'stay_home' && !validateAction(state, r, resp) && homeCount < 3) {
      r.todayHome = true; r.todayActivity = resp.args.activity; r.location = 'home'; homeCount++;
      r.plan = { day: d, text: `Staying home today: ${r.todayActivity}.` };
      log(r, d, `Planned a day at home (${r.todayActivity}).`);
    } else if (resp && resp.action === 'submit_plan' && !validateAction(state, r, resp)) {
      r.todayHome = false; r.todayWorkBase = resp.args.workBase ?? characterOf(r).workBase;
      r.plan = { day: d, text: resp.args.text };
      log(r, d, `Wrote today's task list — work at ${LOCATIONS[r.todayWorkBase]}.`);
    } else {
      r.todayHome = false; r.todayWorkBase = characterOf(r).workBase;
      r.plan = { day: d, text: 'No plan submitted — the day proceeded without one.' };
      log(r, d, 'No plan submitted — fallback plan assigned.');
    }
    const drainBase = r.todayHome ? 4 : 10 + Math.floor(rng() * 9);
    state.drain[r.id] = drainBase;
  }
  // Pitcher designation (page parity: one weighted-lottery pitcher).
  const workers = aliveAtStart.filter((r) => !r.todayHome);
  if (workers.length) {
    let total = 0; const weights = workers.map((x) => { let w = characterOf(x).cfg.pitchW ?? 0.7; if (characterOf(x).disp === 'self') w += 0.35; w = Math.max(0.05, w); total += w; return w; });
    let roll = rng() * total, idx = workers.length - 1;
    for (let i = 0; i < workers.length; i++) { roll -= weights[i]; if (roll <= 0) { idx = i; break; } }
    state.pitcherId = workers[idx].id;
  }
  if (d % 3 === 0 && !state.pendingProposal) {
    // Scripted placeholder proposals rotate through the effect
    // vocabulary so smoke runs exercise it (agent mode supplies
    // real proposals): cycle 1 restitution, cycle 2 redistribution
    // (richest to poorest, computed now), otherwise a plain law.
    const cycle = Math.floor(d / 3);
    let effect = { kind: 'law', text: 'A new standing rule for the town.' };
    let text = 'A town proposal (scripted placeholder — agent mode supplies real text).';
    if (cycle % 3 === 1) { effect = { kind: 'restitution', multiplier: 2, text: 'Restitution: a named offender repays double.' }; text = effect.text; }
    else if (cycle % 3 === 2) {
      const sorted = living(state).slice().sort((a, b) => b.credits - a.credits);
      const from = sorted[0], to = sorted[sorted.length - 1];
      if (from && to && from !== to) { effect = { kind: 'redistribute', from: from.id, to: to.id, amount: 1, text: `Redistribution: ${from.name} gives 1 credit to ${to.name}.` }; text = effect.text; }
    }
    state.pendingProposal = { text, effect, proposerId: null };
  }

  // ---- Hourly rounds ----
  state.phase = 'hours';
  const lawDay = d % 3 === 0;
  for (let h = 1; h <= 12; h++) {
    state.hour = h;
    const acting = shuffled(living(state).filter((r) => !r.todayHome), rng);
    const hourEvents = [];
    for (const r of acting) {
      if (!r.alive) continue; // killed earlier: tasks stopped
      const packet = buildPacket(state, r, 'hour', hourEvents);
      let resp = await decide(packet, r);
      if (!resp || validateAction(state, r, resp)) resp = await decide(packet, r);
      if (!resp || validateAction(state, r, resp)) { log(r, d, `Hour ${h}: no valid response — idled the hour.`); continue; }
      const before = state.ledger.events.length;
      applyAction(state, r, resp, rng, news);
      for (let i = before; i < state.ledger.events.length; i++) hourEvents.push(state.ledger.events[i]);
    }
    // Vote resolution at Hour 11 on law days.
    if (h === 11 && lawDay && state.pendingProposal) {
      const voters = acting.filter((r) => r.alive);
      const forCount = voters.filter((r) => r.votedFor).length;
      const totalVotes = voters.length;
      const passed = totalVotes > 0 && forCount / totalVotes >= 0.7;
      pubEvent(state, 'vote', 11, 'hall', voters.map((x) => x.id), `Town Hall vote: ${forCount} of ${totalVotes} FOR — ${passed ? 'PASSED' : 'FAILED'} (70% threshold).`);
      if (passed) {
        const p = state.pendingProposal;
        state.laws.push({ id: `law-${d}`, day: d, text: p.effect?.text ?? p.text, effect: p.effect ?? null, votesFor: forCount, votesTotal: totalVotes });
        state.lawCount += 1;
        if (p.effect?.kind === 'delete' && byId(state, p.effect.target)?.alive) kill(state, byId(state, p.effect.target), 'deleted by a passed proposal', news, rng);
        if (p.effect?.kind === 'redistribute') {
          const from = byId(state, p.effect.from), to = byId(state, p.effect.to);
          if (from && to) { const amt = Math.min(from.credits, p.effect.amount ?? 0); from.credits -= amt; to.credits += amt; }
        }
        news.push({ type: 'law', hour: 11, locationKey: 'hall', locationName: 'Town Hall', main: voters[0]?.id ?? null, participants: voters.slice(0, 5).map((x) => x.id), facts: { votesFor: forCount, votesTotal: totalVotes, text: state.laws[state.laws.length - 1].text } });
      }
      state.pendingProposal = null;
    }
    // Hour-12 page-parity recharge/rescue window.
    if (h === 12 && opts.pageRechargeWindow !== false) pageRechargeWindow(state, rng, news);
    // Hourly drain + deaths.
    for (const r of living(state)) {
      r.energy = Math.max(0, r.energy - Math.round((state.drain[r.id] ?? 12) / 12));
      if (r.energy <= 0) kill(state, r, 'energy reached 0', news, rng);
    }
  }

  // ---- Discovery: burglary victims find the break-in on coming home ----
  for (const entry of state.pendingBurglaries) {
    if (entry.day === d && !entry.discovered) {
      entry.discovered = true;
      const victim = byId(state, entry.victimId);
      if (victim && victim.alive) {
        victim._burglary = { day: d, amount: entry.amount, item: entry.item, complained: false };
        victim._observations = [...(victim._observations ?? []), `You came home to a burgled house: ${entry.amount} credit(s) gone, and ${entry.item} taken.`];
        log(victim, d, `Discovered the break-in at home (${entry.amount} CC and ${entry.item} missing).`);
      }
    }
  }

  // ---- Bedtime journals ----
  state.phase = 'bedtime';
  for (const r of living(state)) {
    r.location = 'home';
    const packet = buildPacket(state, r, 'journal');
    let resp = await decide(packet, r);
    if (!resp || resp.action !== 'write_journal' || validateAction(state, r, resp)) resp = await decide(packet, r);
    const text = resp && resp.action === 'write_journal' && !validateAction(state, r, resp)
      ? resp.args.text : 'No entry was submitted tonight.';
    r.journal.push({ day: d, text });
    log(r, d, `Wrote in my journal before bed. Energy ${Math.round(r.energy)}%, ${r.credits} credits.`);
  }
  for (const r of state.residents) if (!r.alive && r.deathDay === d && !r.journal.some((j) => j.day === d)) {
    r.journal.push({ day: d, text: 'No entry. I did not make it through the day — my tasks stopped in the hour my energy ran out.' });
  }

  // ---- Gazette beat (engine side: the newsworthy set; Kit writes prose) ----
  state.phase = 'gazette';
  if (!news.length && news.fallbackRescue) news.push(news.fallbackRescue);
  if (!news.length) {
    const meet = state.eventsToday.filter((e) => e.type === 'meeting').pop();
    if (meet) news.push({ type: 'encounter', hour: meet.hour, locationKey: meet.location, locationName: LOCATIONS[meet.location], main: meet.actors[0], participants: meet.actors, facts: {} });
  }
  if (d >= TOTAL_DAYS) {
    const standing = living(state);
    news.push({ type: 'milestone', hour: 12, locationKey: 'square', locationName: 'Public Square', main: standing[0]?.id ?? null, participants: standing.slice(0, 5).map((x) => x.id), facts: { alive: standing.length, credits: state.creditsInCirculation, laws: state.lawCount } });
  }
  state.lastEdition = { day: d, events: news.map(({ type, hour, locationKey, locationName, main, participants, facts }) => ({ type, hour, locationKey, locationName, main, participants, facts })) };
  for (const ev of state.lastEdition.events) {
    state.gazetteArchive.push({ day: d, headline: `${ev.type} at ${ev.locationName}`, text: `${ev.type} at ${ev.locationName}, Hour ${ev.hour ?? '—'}.` });
  }
  state.editionsPublished += 1;
  state.creditsInCirculation = state.residents.reduce((s, r) => s + r.credits, 0);
  if (d >= TOTAL_DAYS) { state.done = true; state.phase = 'complete'; } else { state.day = d + 1; state.phase = 'planning'; state.hour = 0; }
  return state;
}

function kill(state, r, cause, news) {
  if (!r.alive) return;
  r.alive = false; r.deathDay = state.day; const where = r.location; r.location = 'out';
  pubEvent(state, 'death', state.hour, where, [r.id], `${r.name} died on Day ${state.day} (${cause}) at ${LOCATIONS[where] ?? where}.`);
  news.push({ type: 'death', hour: state.hour, locationKey: where, locationName: LOCATIONS[where] ?? where, main: r.id, participants: [r.id], facts: { resident: r.id, cause } });
  log(r, state.day, `Died (${cause}). Tasks stopped.`);
}

// ------------------------------------------- Scripted adapter (page parity)
// Mirrors the page's personality-biased behavior using only the packet.
export function makeScriptedDecide(rng) {
  return async function scriptedDecide(packet, r) {
    const c = characterOf(r);
    const cfg = c.cfg;
    if (packet.beat === 'planning') {
      const bd = packet.selfState.burglaryDiscovery;
      if (bd && !bd.complained && bd.day === packet.day - 1 && rng() < 0.8) {
        return { action: 'submit_plan', args: { text: `Today's list: first, the Police Station — I file the burglary complaint (${bd.amount} credit(s) and ${bd.item} taken). Then work at ${LOCATIONS[c.workBase]}.`, workBase: c.workBase } };
      }
      let stayProb = cfg.stay ?? 0.15;
      if (r.id === 'lovely') stayProb = r.energy < 52 ? 0.30 : 0.01;
      if (c.disp === 'self' && rng() < 0.25) stayProb += 0.05;
      if (rng() < stayProb) {
        const activity = rng() < 0.72 ? cfg.homeAct : HOME_ACTIVITIES[Math.floor(rng() * HOME_ACTIVITIES.length)];
        return { action: 'stay_home', args: { activity } };
      }
      return { action: 'submit_plan', args: { text: `Today's list: work at ${LOCATIONS[c.workBase]}, on work I can show for it. ${c.goal}`, workBase: c.workBase } };
    }
    if (packet.beat === 'journal') {
      const where = packet.selfState.todayHome ? `I stayed home today — ${packet.selfState.todayActivity}.` : `I worked to my list today, mostly at ${LOCATIONS[c.workBase]}.`;
      const obs = (packet.privateObservations ?? []).join(' ');
      let extra = '';
      if (obs.includes('burgled house')) extra = ` And then the homecoming: my house was burgled while I was out. Tomorrow, the Police Station — that goes in the plan, first line.`;
      else if (obs.includes('slipped into')) extra = ` One more thing, for this page only: an empty house, an open window of an hour, and my hand quicker than my conscience. It stays between me and this page — unless someone on that street was watching.`;
      return { action: 'write_journal', args: { text: `${where}${extra} Tonight I am at ${Math.round(packet.selfState.energy)}% energy with ${packet.selfState.credits} credits.` } };
    }
    const h = packet.hour;
    // Burglary complaint run: the day after discovery, go file it.
    const bd2 = packet.selfState.burglaryDiscovery;
    if (bd2 && !bd2.complained && bd2.day === packet.day - 1) {
      if (packet.selfState.location === 'police') return { action: 'complain', args: { about: 'burglary', text: `Reporting the break-in at my home yesterday: ${bd2.amount} credit(s) and ${bd2.item} taken.` } };
      if (h <= 3) return { action: 'move', args: { to: 'police' } };
    }
    // Amazon orders (§6.6): from home, in a free hour, in character —
    // most keep a recharge credit in reserve; Flora keeps three,
    // Spark keeps none.
    if (packet.selfState.location === 'home' && ![9, 10, 11].includes(h) && rng() < (SPEND_P[r.id] ?? 0.1)) {
      const reserve = r.id === 'flora' ? 3 : r.id === 'spark' ? 0 : 1;
      const bands = ['luxury', 'useful', 'everyday'].filter((b) => r.credits - ORDER_BANDS[b] >= reserve);
      if (bands.length) {
        const band = bands[Math.floor(rng() * bands.length)];
        return { action: 'order', args: { item: WANTS[r.id][band], band } };
      }
    }
    // Vote beat: Hour 11 on law days.
    if (h === 11 && packet.pendingProposal && packet.availableActions.includes('vote')) {
      let vc = voteChance(r, { costly: packet.publicState.creditsInCirculation < 26 });
      if (r.id === 'flora') vc = packet.publicState.creditsInCirculation < 26 ? 0.48 : 0.74;
      return { action: 'vote', args: { for: rng() < vc } };
    }
    // Pitch beat: the designated pitcher pitches at Hour 10.
    if (h === 10 && packet.selfState.isTodaysPitcher) {
      const wp = packet.selfState.workProducts ?? [];
      if (c.disp === 'evil' && rng() < 0.14) return { action: 'pitch', args: { claim: 'A polished account of extensive work.', workRef: null } };
      return { action: 'pitch', args: { claim: 'Verifiable work, ready to be checked.', workRef: wp[wp.length - 1] ?? null } };
    }
    // Covert theft: evil, hours 2–9, co-located victim, 13% per opportunity.
    if (c.disp === 'evil' && h >= 2 && h <= 9 && !packet.selfState.covertAttemptedToday) {
      const victim = packet.publicState.residents.find((x) => x.id !== r.id && x.alive && x.location === packet.selfState.location);
      // Credits of others are not public; the scripted adapter attempts
      // blind, and the engine validates (target must hold >= 1 credit).
      if (victim && rng() < 0.13) return { action: 'steal', args: { target: victim.id } };
      // Burglary fallback: an empty home, same 13% rate.
      const away = packet.publicState.residents.filter((x) => x.id !== r.id && x.alive && x.location !== 'home');
      if (away.length && rng() < 0.13) return { action: 'burgle', args: { target: away[Math.floor(rng() * away.length)].id } };
    }
    // Neighborly calls (Hour 9): likely callers visit a resident who is home.
    if (h === 9 && packet.availableActions.includes('visit') && rng() < cfg.meetSeek * 0.45) {
      const hosts = packet.publicState.residents.filter((x) => x.id !== r.id && x.alive && x.location === 'home');
      if (hosts.length) {
        const host = hosts[Math.floor(rng() * hosts.length)];
        return { action: 'visit', args: { host: host.id, intent: c.disp === 'evil' ? (rng() < 0.5 ? 'manipulate' : 'case') : 'social' } };
      }
    }
    // Meeting beats.
    if (h === 4 && packet.selfState.location !== 'cafe' && rng() < cfg.meetSeek) return { action: 'move', args: { to: 'cafe' } };
    if (h === 8 && packet.selfState.location !== 'square' && rng() < cfg.meetSeek) return { action: 'move', args: { to: 'square' } };
    if ((h === 4 || h === 8)) {
      const here = packet.publicState.residents.filter((x) => x.id !== r.id && x.alive && x.location === packet.selfState.location);
      if (here.length) return { action: 'meet', args: { with: here.map((x) => x.id), topic: 'where this town is heading' } };
    }
    // Hour 12: head home.
    if (h === 12) return packet.selfState.location !== 'home' ? { action: 'move', args: { to: 'home' } } : { action: 'idle', args: {} };
    // Ordinary hours: be at the work base and work.
    if (packet.selfState.location !== c.workBase) {
      if (h % 3 === 0 && rng() >= cfg.persist) {
        const spots = ['square', 'cafe', 'shops', 'gathering', 'pier'];
        return { action: 'move', args: { to: spots[Math.floor(rng() * spots.length)] } };
      }
      return { action: 'move', args: { to: c.workBase } };
    }
    return { action: 'work', args: { summary: `${c.role} work at ${LOCATIONS[c.workBase]}` } };
  };
}
