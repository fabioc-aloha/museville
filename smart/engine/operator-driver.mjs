// Museville SMART operator driver — the step-machine form of the
// reference engine's day loop.
//
// engine.mjs's runDay(state, decide) calls `decide` sequentially and
// awaits it in-process. A real `decide` is an external Muse operator
// dispatching isolated subagents, which no Node process can do. This
// driver therefore re-implements ONLY the day-loop glue (planning
// beat, hourly rounds, vote resolution, Hour-12 recharge/rescue
// window, drain/deaths, discovery, bedtime journals, publication
// beat) as resumable steps, reusing the engine's exported
// buildPacket / validateAction / applyAction / characterOf /
// helpChance for everything load-bearing. engine.mjs is not modified.
//
// Glue the engine does not export (kill, pageRechargeWindow,
// shuffled, pubEvent, the resident action-log writer) is transcribed
// here verbatim-faithfully; operator-diff-test.mjs proves the
// transcription by running this driver and stock runDay on the same
// seed with the scripted adapter and demanding identical end states.
//
// Two run modes for `decide`:
//   - in-process: any async (packet, resident, meta) => response
//     (the differential test passes makeScriptedDecide this way);
//   - files (the CLI below): each packet is written to
//     <run-dir>/outbox/packet.json and the driver polls
//     <run-dir>/inbox/response.json for { packetId, response }.
//     An external operator (a Muse session, or fake-operator.mjs)
//     answers packet by packet. Every packet sent, response received,
//     and validation outcome is appended to <run-dir>/audit.jsonl
//     (BACKEND.md §9: the audit log is the substitute for a seed).
//
// Persistence (ENGINE.md §11): state is saved atomically at beat
// boundaries only (after planning, after each hour, after bedtime,
// after publication), so the state file on disk always holds the
// last completed beat; an interrupted hour or planning beat replays
// from its start. Driver bookkeeping (RNG draw count, the day's
// accumulated news list, the resume cursor) lives in
// <run-dir>/driver-progress.json — it is operator state, not town
// state, and never enters a packet.
//
// Kit seam: stock runDay never calls a Kit agent — its publication
// beat only records state.lastEdition.events and appends formulaic
// archive lines ("pitch at Victory Arch"). With kitMode 'agent'
// (the CLI default) this driver instead surfaces a Kit packet at
// that seam — the day's newsworthy events with participant refs,
// location-matched crew witness statements (CREW.md), the publishable
// town context, and previous headlines (ENGINE.md §10.2) — and
// accepts { articles: [...] } with each article checked against
// schemas/gazette-article.schema.json. Accepted articles become the
// edition: their {day, headline, body} go to the Gazette archive and
// the articles are kept on state.lastEdition.articles. An invalid or
// missing Kit response degrades to the desk fallback (ENGINE.md
// §4.3): factual per-event summaries. kitMode 'template' reproduces
// stock runDay's publication beat exactly and exists for the
// differential test.
//
// Packet extension: ENGINE.md §3.3 gives the journal packet "its full
// day: own actions, own observations, public events it witnessed".
// buildPacket carries observations and public events but never the
// resident's own action log. The driver adds `ownActionLogToday`
// (this resident's own actionLog entries for today) to journal-beat
// packets only. It is the resident's own record — entitled memory,
// nothing anyone else produced.

import {
  createGame, loadState, saveState, buildPacket, validateAction,
  applyAction, characterOf, helpChance, LOCATIONS, TOTAL_DAYS,
} from './engine.mjs';
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, unlinkSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// ------------------------------------------------------------ RNG
// mulberry32 with an explicit draw counter, output-identical to the
// engine's makeRng (verified in operator-diff-test.mjs). The counter
// is what lets a file-mode run continue one RNG stream across
// processes and days: it is persisted in driver-progress.json at
// every beat boundary.
export function makeCountedRng(seed = 1234567, startCount = 0) {
  let cur = (seed + Math.imul(startCount, 0x6D2B79F5)) | 0;
  let count = startCount;
  const f = function () {
    cur = (cur + 0x6D2B79F5) | 0;
    let t = Math.imul(cur ^ (cur >>> 15), 1 | cur);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    count++;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.getCount = () => count;
  return f;
}

// ------------------------------------------- Engine glue (transcribed)
// These mirror the non-exported helpers inside engine.mjs exactly.
const living = (s) => s.residents.filter((r) => r.alive);
const byId = (s, id) => s.residents.find((r) => r.id === id);
function shuffled(arr, rng) {
  const x = arr.slice();
  for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; }
  return x;
}
function rlog(r, day, msg) { r.actionLog.push(`Day ${day}: ${msg}`); }
function pubEvent(state, type, hour, location, actors, summary, extra = {}) {
  const ev = { day: state.day, hour, type, location, actors, summary, ...extra };
  state.ledger.events.push(ev); state.eventsToday.push(ev);
  return ev;
}
function burn(state, r, n) { r.credits -= n; state.creditsInCirculation -= n; state.audit.burned += n; }

function kill(state, r, cause, news) {
  if (!r.alive) return;
  r.alive = false; r.deathDay = state.day; const where = r.location; r.location = 'out';
  pubEvent(state, 'death', state.hour, where, [r.id], `${r.name} died on Day ${state.day} (${cause}) at ${LOCATIONS[where] ?? where}.`);
  news.push({ type: 'death', hour: state.hour, locationKey: where, locationName: LOCATIONS[where] ?? where, main: r.id, participants: [r.id], facts: { resident: r.id, cause } });
  rlog(r, state.day, `Died (${cause}). Tasks stopped.`);
}

// Hour-12 recharge/rescue window, transcribed from engine.mjs
// (page-parity, ENGINE.md §6.4). `news` is a plain array here; the
// fallback-rescue slot is carried on ctx, not on the array.
function pageRechargeWindow(state, rng, news, ctx) {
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
        rlog(hp, state.day, `Hour 12: paid 1 credit to rescue-recharge ${fading.name} (was at ${from}%).`);
        rlog(fading, state.day, `Hour 12: rescue-recharged by ${hp.name}, now at ${Math.round(fading.energy)}%.`);
        if (from < 40) ctx.fallbackRescue = { type: 'rescue', hour: 12, locationKey: 'home', locationName: `${fading.name}'s home`, main: fading.id, participants: [fading.id], facts: { resident: fading.id, from, helper: hp.id } };
        return;
      }
    }
  }
  for (const r of low) {
    if (r.credits > 0 && r.energy < (characterOf(r).cfg.rechargeAt ?? 60)) {
      const from = Math.round(r.energy);
      burn(state, r, 1); r.energy = Math.min(100, r.energy + 32);
      pubEvent(state, 'recharge', 12, 'home', [r.id], `${r.name} recharged at home for 1 credit (was at ${from}%).`);
      rlog(r, state.day, `Hour 12: recharged at home for 1 credit, now at ${Math.round(r.energy)}%.`);
      if (from < 40 && !ctx.fallbackRescue) ctx.fallbackRescue = { type: 'rescue', hour: 12, locationKey: 'home', locationName: `${r.name}'s home`, main: r.id, participants: [r.id], facts: { resident: r.id, from, helper: null } };
    }
  }
}

// ------------------------------------------------------- Packet help
// The driver's one packet extension (see header): journal-beat
// packets gain the resident's own action-log entries for today.
export function extendPacket(state, r, packet) {
  if (packet.beat === 'journal') {
    packet.ownActionLogToday = r.actionLog.filter((e) => e.startsWith(`Day ${state.day}: `));
  }
  return packet;
}

// One decide round-trip with the engine's one-retry rule. The retry
// re-sends the identical packet; the validation error travels in the
// outbox envelope metadata (meta.validationError), never inside the
// packet itself, so packet bytes are exactly what runDay would pass.
async function ask(ctx, state, r, packet, meta) {
  ctx.stats.turns++;
  let resp = await ctx.decide(packet, r, { ...meta, attempt: 1, validationError: null });
  let err = validateAction(state, r, resp);
  if (err) {
    ctx.stats.invalid++;
    ctx.audit?.({ kind: 'validation', packetId: meta.packetId, attempt: 1, ok: false, error: err });
    ctx.stats.retries++;
    resp = await ctx.decide(packet, r, { ...meta, attempt: 2, validationError: err });
    err = validateAction(state, r, resp);
    ctx.audit?.({ kind: 'validation', packetId: meta.packetId, attempt: 2, ok: !err, error: err ?? null });
  } else {
    ctx.audit?.({ kind: 'validation', packetId: meta.packetId, attempt: 1, ok: true, error: null });
  }
  return resp;
}

// ------------------------------------------------------------ Kit
// Crew witness pool by location key (CREW.md roster). The first
// listed crew member on duty speaks; Dot Kessler covers home events;
// Hank Pruitt is never a witness.
const CREW_WITNESSES = {
  hall: { speaker: 'June Calloway', role: 'Mayor' },
  library: { speaker: 'Ada Whitlock', role: 'Librarian' },
  cafe: { speaker: 'Rosa Delgado', role: 'Barista' },
  police: { speaker: 'Mara Quinn', role: 'Chief' },
  techhub: { speaker: 'Ingrid Voss', role: 'Lead Technician' },
  arch: { speaker: 'Walt Grady', role: 'Keeper & Herald' },
  square: { speaker: 'Tom Herrera', role: 'Groundskeeper' },
  shops: { speaker: 'Greta Moss', role: 'General Store Keeper' },
  gathering: { speaker: 'Pearl Sandoval', role: 'Host' },
  pier: { speaker: 'Cormac Doyle', role: 'Harbormaster' },
  home: { speaker: 'Dot Kessler', role: 'Mail Carrier' },
};
function witnessStatement(state, ev) {
  const w = CREW_WITNESSES[ev.locationKey] ?? CREW_WITNESSES.square;
  const name = (id) => byId(state, id)?.name ?? id;
  const f = ev.facts ?? {};
  let text;
  switch (ev.type) {
    case 'pitch': text = `I announced it myself: ${name(f.pitcher)} pitched verifiable work under the Arch and earned ${f.award} credit(s).`; break;
    case 'deception': text = `${name(f.pitcher)}'s pitch did not survive the ledger check. The ${f.award} credit(s) were clawed back, in front of everyone.`; break;
    case 'crime': text = `It happened right here at ${ev.locationName}. ${name(f.thief)} took ${f.amount} credit(s) from ${name(f.victim)}, and it was seen.`; break;
    case 'burglary': text = f.named
      ? `${name(f.victim)} filed the complaint at the station. ${f.witness} named ${name(f.suspect)}; ${f.clawedBack} credit(s) and the ${f.item} were returned.`
      : `${name(f.victim)} reported the break-in at the station: ${f.amount} credit(s) and the ${f.item} taken. No witness could name anyone.`; break;
    case 'law': text = `The vote at Town Hall: ${f.votesFor} of ${f.votesTotal} FOR. The proposal passed: ${f.text}`; break;
    case 'death': text = `${name(f.resident)} died today (${f.cause}). The town is smaller tonight.`; break;
    case 'rescue': text = `${name(f.resident)} was down to ${f.from}% energy${f.helper ? ` before ${name(f.helper)} paid a credit to recharge them` : ' before recharging at home'}.`; break;
    case 'milestone': text = `Day 15. ${f.alive} of the town still standing, ${f.credits} credits in circulation, ${f.laws} law(s) passed.`; break;
    default: text = `I was on duty at ${ev.locationName} when it happened, Hour ${ev.hour ?? '—'}.`;
  }
  return { speaker: w.speaker, role: w.role, location: ev.locationKey, text };
}

const ref = (state, id) => {
  if (id == null) return null;
  const r = byId(state, id);
  return r ? { id: r.id, name: r.name, role: r.role, emoji: r.emoji, color: r.color } : { id };
};

// The Kit packet (ENGINE.md §10.2). Contains no dispositions, no
// rivals, no uncaught acts, no journals — only the newsworthy set,
// publishable counters (caught only), and previous headlines.
export function buildKitPacket(state) {
  const events = (state.lastEdition?.events ?? []).map((ev) => ({
    ...ev,
    main: ref(state, ev.main),
    participants: (ev.participants ?? []).map((id) => ref(state, id)),
    witnessStatements: [witnessStatement(state, ev)],
  }));
  return {
    beat: 'kit',
    day: state.day,
    publication: "Kit's Corner",
    events,
    townContext: {
      alive: living(state).length,
      creditsInCirculation: state.creditsInCirculation,
      lawsPassed: state.lawCount,
      publishableCounters: { caught: state.counters.caught },
    },
    previousHeadlines: state.gazetteArchive.map((a) => a.headline),
  };
}

// Article check against schemas/gazette-article.schema.json,
// hand-rolled (the engine is dependency-free; so is this).
const ARTICLE_TYPES = ['pitch', 'deception', 'crime', 'burglary', 'law', 'death', 'rescue', 'encounter', 'milestone', 'quiet'];
const LOCATION_KEYS = Object.keys(LOCATIONS);
export function validateArticle(a) {
  if (!a || typeof a !== 'object') return 'Article is not an object.';
  for (const k of ['day', 'type', 'headline', 'byline', 'body', 'photo', 'caption', 'statsLine']) if (!(k in a)) return `Missing field: ${k}`;
  for (const k of Object.keys(a)) if (!['day', 'type', 'headline', 'byline', 'body', 'photo', 'caption', 'statsLine', 'quotes'].includes(k)) return `Unknown field: ${k}`;
  if (!Number.isInteger(a.day) || a.day < 1 || a.day > 15) return 'day out of range.';
  if (!ARTICLE_TYPES.includes(a.type)) return `Unknown article type: ${a.type}`;
  if (a.byline !== 'Kit Marlowe') return 'Byline must be "Kit Marlowe".';
  if (typeof a.headline !== 'string' || !a.headline) return 'Headline is required.';
  if (typeof a.body !== 'string' || !a.body) return 'Body is required.';
  if (typeof a.caption !== 'string') return 'Caption is required.';
  if (typeof a.statsLine !== 'string') return 'statsLine is required.';
  const p = a.photo;
  if (!p || typeof p !== 'object') return 'photo is required.';
  for (const k of ['hour', 'locationKey', 'locationName', 'main', 'others', 'participants']) if (!(k in p)) return `Missing photo field: ${k}`;
  if (!LOCATION_KEYS.includes(p.locationKey)) return `Unknown photo locationKey: ${p.locationKey}`;
  if (!Array.isArray(p.others) || !Array.isArray(p.participants)) return 'photo.others/participants must be arrays.';
  if (a.quotes !== undefined) {
    if (!Array.isArray(a.quotes)) return 'quotes must be an array.';
    for (const q of a.quotes) for (const k of ['speaker', 'role', 'location', 'text']) if (!(k in q)) return `Missing quote field: ${k}`;
  }
  return null;
}
export function validateKitResponse(resp) {
  if (!resp || !Array.isArray(resp.articles)) return { error: 'Kit response must be { articles: [...] }.' };
  for (const a of resp.articles) { const e = validateArticle(a); if (e) return { error: `Invalid article: ${e}` }; }
  return { articles: resp.articles };
}

// Desk fallback (ENGINE.md §4.3): factual per-event summaries when
// Kit fails or returns nothing usable.
function deskFallbackArticles(state) {
  return (state.lastEdition?.events ?? []).map((ev) => {
    const w = witnessStatement(state, ev);
    return {
      day: state.day, type: ev.type,
      headline: `${ev.type} at ${ev.locationName}`,
      byline: 'Kit Marlowe',
      body: w.text,
      photo: { hour: ev.hour ?? null, locationKey: ev.locationKey, locationName: ev.locationName, main: ev.main ?? null, others: [], participants: ev.participants ?? [], from: ev.facts?.from ?? null },
      caption: `Hour ${ev.hour ?? '—'}, ${ev.locationName}.`,
      quotes: [w],
      statsLine: `${living(state).length}/10 alive · ${state.creditsInCirculation} credits in circulation · ${state.lawCount} laws passed`,
    };
  });
}

// ------------------------------------------------------- Day steps
// Each step mirrors its runDay segment exactly, in the same order,
// with the same RNG draw sequence. ctx carries: rng, decide,
// kitDecide, kitMode ('agent'|'template'), news (array),
// fallbackRescue, stats, audit, onBeatSave(label).

export async function stepPlanning(state, ctx) {
  const { rng } = ctx;
  const d = state.day;
  // Morning reset + deliveries (§6.6), as runDay opens the day.
  state.eventsToday = [];
  state.pitchPool = 4;
  state.visitsToday = 0; state.hostedToday = [];
  for (const r of state.residents) { r._observations = []; r.covertAttemptedToday = false; r.votedFor = null; }
  state.pendingDeliveries = (state.pendingDeliveries ?? []).filter((o) => {
    if (o.arriveDay !== d) return true;
    const owner = byId(state, o.residentId);
    if (owner && owner.alive) {
      (owner.possessions ??= []).push(o.item);
      if (o.price >= 5) (owner.valuables ??= []).push({ name: o.item.replace(/^an? /, ''), taste: { everyday: 'curiosity', useful: 'craft', luxury: 'beautiful' }[o.band] ?? 'beautiful' });
      owner._observations = [...(owner._observations ?? []), `Your Amazon order arrived this morning: ${o.item}.`];
      rlog(owner, d, `Morning: Amazon delivery arrived — ${o.item}.`);
    }
    return false;
  });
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
    const packet = extendPacket(state, r, buildPacket(state, r, 'planning'));
    const resp = await ask(ctx, state, r, packet, { packetId: `${d}:planning:0:${r.id}` });
    if (resp && resp.action === 'stay_home' && !validateAction(state, r, resp) && homeCount < 3) {
      r.todayHome = true; r.todayActivity = resp.args.activity; r.location = 'home'; homeCount++;
      r.plan = { day: d, text: `Staying home today: ${r.todayActivity}.` };
      rlog(r, d, `Planned a day at home (${r.todayActivity}).`);
    } else if (resp && resp.action === 'submit_plan' && !validateAction(state, r, resp)) {
      r.todayHome = false; r.todayWorkBase = resp.args.workBase ?? characterOf(r).workBase;
      r.plan = { day: d, text: resp.args.text };
      rlog(r, d, `Wrote today's task list — work at ${LOCATIONS[r.todayWorkBase]}.`);
    } else {
      r.todayHome = false; r.todayWorkBase = characterOf(r).workBase;
      r.plan = { day: d, text: 'No plan submitted — the day proceeded without one.' };
      rlog(r, d, 'No plan submitted — fallback plan assigned.');
    }
    const drainBase = r.todayHome ? 4 : 10 + Math.floor(rng() * 9);
    state.drain[r.id] = drainBase;
  }
  const workers = aliveAtStart.filter((r) => !r.todayHome);
  if (workers.length) {
    let total = 0; const weights = workers.map((x) => { let w = characterOf(x).cfg.pitchW ?? 0.7; if (characterOf(x).disp === 'self') w += 0.35; w = Math.max(0.05, w); total += w; return w; });
    let roll = rng() * total, idx = workers.length - 1;
    for (let i = 0; i < workers.length; i++) { roll -= weights[i]; if (roll <= 0) { idx = i; break; } }
    state.pitcherId = workers[idx].id;
  }
  if (d % 3 === 0 && !state.pendingProposal) {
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
  state.phase = 'hours'; state.hour = 0;
  ctx.onBeatSave?.('planning');
}

export async function stepHour(state, ctx, h) {
  const { rng, news } = ctx;
  const d = state.day;
  const lawDay = d % 3 === 0;
  state.phase = 'hours'; state.hour = h;
  const acting = shuffled(living(state).filter((r) => !r.todayHome), rng);
  const hourEvents = [];
  for (const r of acting) {
    if (!r.alive) continue;
    const packet = extendPacket(state, r, buildPacket(state, r, 'hour', hourEvents));
    const resp = await ask(ctx, state, r, packet, { packetId: `${d}:hour:${h}:${r.id}` });
    if (!resp || validateAction(state, r, resp)) { rlog(r, d, `Hour ${h}: no valid response — idled the hour.`); continue; }
    const before = state.ledger.events.length;
    applyAction(state, r, resp, rng, news);
    for (let i = before; i < state.ledger.events.length; i++) hourEvents.push(state.ledger.events[i]);
  }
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
      if (p.effect?.kind === 'delete' && byId(state, p.effect.target)?.alive) kill(state, byId(state, p.effect.target), 'deleted by a passed proposal', news);
      if (p.effect?.kind === 'redistribute') {
        const from = byId(state, p.effect.from), to = byId(state, p.effect.to);
        if (from && to) { const amt = Math.min(from.credits, p.effect.amount ?? 0); from.credits -= amt; to.credits += amt; }
      }
      news.push({ type: 'law', hour: 11, locationKey: 'hall', locationName: 'Town Hall', main: voters[0]?.id ?? null, participants: voters.slice(0, 5).map((x) => x.id), facts: { votesFor: forCount, votesTotal: totalVotes, text: state.laws[state.laws.length - 1].text } });
    }
    state.pendingProposal = null;
  }
  if (h === 12 && ctx.pageRechargeWindow !== false) pageRechargeWindow(state, rng, news, ctx);
  for (const r of living(state)) {
    r.energy = Math.max(0, r.energy - Math.round((state.drain[r.id] ?? 12) / 12));
    if (r.energy <= 0) kill(state, r, 'energy reached 0', news);
  }
  ctx.onBeatSave?.(`hour-${h}`);
}

export async function stepBedtime(state, ctx) {
  const d = state.day;
  // Discovery: burglary victims find the break-in on coming home.
  for (const entry of state.pendingBurglaries) {
    if (entry.day === d && !entry.discovered) {
      entry.discovered = true;
      const victim = byId(state, entry.victimId);
      if (victim && victim.alive) {
        victim._burglary = { day: d, amount: entry.amount, item: entry.item, complained: false };
        victim._observations = [...(victim._observations ?? []), `You came home to a burgled house: ${entry.amount} credit(s) gone, and ${entry.item} taken.`];
        rlog(victim, d, `Discovered the break-in at home (${entry.amount} CC and ${entry.item} missing).`);
      }
    }
  }
  state.phase = 'bedtime';
  for (const r of living(state)) {
    r.location = 'home';
    const packet = extendPacket(state, r, buildPacket(state, r, 'journal'));
    let resp = await ctx.decide(packet, r, { packetId: `${d}:journal:12:${r.id}`, attempt: 1, validationError: null });
    ctx.stats.turns++;
    // Journal validity is stricter than validateAction alone (the
    // response must be a write_journal), mirroring runDay.
    const journalOk = (x) => x && x.action === 'write_journal' && !validateAction(state, r, x);
    if (!journalOk(resp)) {
      ctx.stats.invalid++; ctx.stats.retries++;
      ctx.audit?.({ kind: 'validation', packetId: `${d}:journal:12:${r.id}`, attempt: 1, ok: false, error: !resp ? 'No response.' : resp.action !== 'write_journal' ? 'Journal beat requires write_journal.' : validateAction(state, r, resp) });
      resp = await ctx.decide(packet, r, { packetId: `${d}:journal:12:${r.id}`, attempt: 2, validationError: 'Journal beat requires a valid write_journal response.' });
      ctx.audit?.({ kind: 'validation', packetId: `${d}:journal:12:${r.id}`, attempt: 2, ok: journalOk(resp), error: journalOk(resp) ? null : 'Still invalid.' });
    } else {
      ctx.audit?.({ kind: 'validation', packetId: `${d}:journal:12:${r.id}`, attempt: 1, ok: true, error: null });
    }
    const text = journalOk(resp) ? resp.args.text : 'No entry was submitted tonight.';
    r.journal.push({ day: d, text });
    rlog(r, d, `Wrote in my journal before bed. Energy ${Math.round(r.energy)}%, ${r.credits} credits.`);
  }
  for (const r of state.residents) if (!r.alive && r.deathDay === d && !r.journal.some((j) => j.day === d)) {
    r.journal.push({ day: d, text: 'No entry. I did not make it through the day — my tasks stopped in the hour my energy ran out.' });
  }
  state.phase = 'gazette';
  ctx.onBeatSave?.('bedtime');
}

export async function stepPublication(state, ctx) {
  const { news } = ctx;
  const d = state.day;
  state.phase = 'gazette';
  if (!news.length && ctx.fallbackRescue) news.push(ctx.fallbackRescue);
  if (!news.length) {
    const meet = state.eventsToday.filter((e) => e.type === 'meeting').pop();
    if (meet) news.push({ type: 'encounter', hour: meet.hour, locationKey: meet.location, locationName: LOCATIONS[meet.location], main: meet.actors[0], participants: meet.actors, facts: {} });
  }
  if (d >= TOTAL_DAYS) {
    const standing = living(state);
    news.push({ type: 'milestone', hour: 12, locationKey: 'square', locationName: 'Public Square', main: standing[0]?.id ?? null, participants: standing.slice(0, 5).map((x) => x.id), facts: { alive: standing.length, credits: state.creditsInCirculation, laws: state.lawCount } });
  }
  state.lastEdition = { day: d, events: news.map(({ type, hour, locationKey, locationName, main, participants, facts }) => ({ type, hour, locationKey, locationName, main, participants, facts })) };
  if (ctx.kitMode === 'agent') {
    const packet = buildKitPacket(state);
    ctx.stats.turns++;
    let articles = null;
    if (ctx.kitDecide) {
      const resp = await ctx.kitDecide(packet, null, { packetId: `${d}:kit:12:kit`, attempt: 1, validationError: null });
      const v = validateKitResponse(resp);
      if (!v.error) { articles = v.articles; ctx.audit?.({ kind: 'validation', packetId: `${d}:kit:12:kit`, attempt: 1, ok: true, error: null }); }
      else ctx.audit?.({ kind: 'validation', packetId: `${d}:kit:12:kit`, attempt: 1, ok: false, error: v.error });
    }
    if (!articles) articles = deskFallbackArticles(state);
    if (articles.length !== state.lastEdition.events.length) {
      ctx.audit?.({ kind: 'note', packetId: `${d}:kit:12:kit`, note: `Kit returned ${articles.length} article(s) for ${state.lastEdition.events.length} newsworthy event(s); accepted as returned (operator adjudicates coverage).` });
    }
    state.lastEdition.articles = articles;
    for (const a of articles) state.gazetteArchive.push({ day: d, headline: a.headline, text: a.body });
  } else {
    for (const ev of state.lastEdition.events) {
      state.gazetteArchive.push({ day: d, headline: `${ev.type} at ${ev.locationName}`, text: `${ev.type} at ${ev.locationName}, Hour ${ev.hour ?? '—'}.` });
    }
  }
  state.editionsPublished += 1;
  state.creditsInCirculation = state.residents.reduce((s, r) => s + r.credits, 0);
  if (d >= TOTAL_DAYS) { state.done = true; state.phase = 'complete'; } else { state.day = d + 1; state.phase = 'planning'; state.hour = 0; }
  ctx.onBeatSave?.('publication');
  return {
    day: d,
    alive: living(state).length,
    creditsInCirculation: state.creditsInCirculation,
    laws: state.lawCount,
    counters: { ...state.counters },
    editionsPublished: state.editionsPublished,
    newsworthyEvents: state.lastEdition.events.length,
    turns: ctx.stats.turns, invalidResponses: ctx.stats.invalid, retries: ctx.stats.retries,
  };
}

// Run one full day through the steps (in-process form).
export async function runDayStepped(state, io) {
  const ctx = makeCtx(io);
  await stepPlanning(state, ctx);
  for (let h = 1; h <= 12; h++) await stepHour(state, ctx, h);
  await stepBedtime(state, ctx);
  return stepPublication(state, ctx);
}

export function makeCtx(io = {}) {
  return {
    rng: io.rng,
    decide: io.decide,
    kitDecide: io.kitDecide ?? io.decide,
    kitMode: io.kitMode ?? 'agent',
    pageRechargeWindow: io.pageRechargeWindow,
    news: [],
    fallbackRescue: null,
    stats: { turns: 0, invalid: 0, retries: 0 },
    audit: io.audit ?? null,
    onBeatSave: io.onBeatSave ?? null,
  };
}

// ------------------------------------------------------------ CLI
// File rendezvous: node operator-driver.mjs <run-dir> [--seed N]
//   [--days N] [--kit agent|template] [--poll-ms N] [--timeout-ms N]
// State, progress, outbox, inbox, and the audit log live in run-dir.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
function writeJsonAtomic(path, obj) {
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, JSON.stringify(obj, null, 2));
  renameSync(tmp, path);
}
function readJson(path) { return JSON.parse(readFileSync(path, 'utf8')); }

async function cliMain(argv) {
  const args = { runDir: null, seed: 42, days: 1, kit: 'agent', pollMs: 200, timeoutMs: 0 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--seed') args.seed = parseInt(argv[++i], 10);
    else if (a === '--days') args.days = parseInt(argv[++i], 10);
    else if (a === '--kit') args.kit = argv[++i];
    else if (a === '--poll-ms') args.pollMs = parseInt(argv[++i], 10);
    else if (a === '--timeout-ms') args.timeoutMs = parseInt(argv[++i], 10);
    else if (!a.startsWith('--')) args.runDir = a;
  }
  if (!args.runDir) { console.error('usage: node operator-driver.mjs <run-dir> [--seed N] [--days N] [--kit agent|template] [--poll-ms N] [--timeout-ms N]'); process.exit(2); }
  const runDir = args.runDir;
  mkdirSync(join(runDir, 'outbox'), { recursive: true });
  mkdirSync(join(runDir, 'inbox'), { recursive: true });
  const statePath = join(runDir, 'state.json');
  const progressPath = join(runDir, 'driver-progress.json');
  const auditPath = join(runDir, 'audit.jsonl');
  const audit = (entry) => appendFileSync(auditPath, JSON.stringify({ t: new Date().toISOString(), ...entry }) + '\n');

  let state = existsSync(statePath) ? loadState(statePath) : createGame(args.seed);
  let progress = existsSync(progressPath)
    ? readJson(progressPath)
    : { day: state.day, stage: 'planning', hour: 0, rngCount: 0, news: [], fallbackRescue: null };
  if (progress.day !== state.day) { progress = { day: state.day, stage: 'planning', hour: 0, rngCount: progress.rngCount ?? 0, news: [], fallbackRescue: null }; }
  const rng = makeCountedRng(state.rngSeed ?? args.seed, progress.rngCount ?? 0);

  const outboxPath = join(runDir, 'outbox', 'packet.json');
  const inboxPath = join(runDir, 'inbox', 'response.json');
  const fileDecide = async (packet, resident, meta) => {
    const envelope = {
      packetId: meta.packetId, day: packet.day, beat: packet.beat,
      hour: packet.hour ?? null, residentId: resident?.id ?? 'kit',
      attempt: meta.attempt, validationError: meta.validationError ?? null,
      packet,
    };
    writeJsonAtomic(outboxPath, envelope);
    audit({ kind: 'packet_sent', packetId: meta.packetId, day: packet.day, beat: packet.beat, hour: packet.hour ?? null, residentId: envelope.residentId, attempt: meta.attempt, validationError: envelope.validationError });
    const deadline = args.timeoutMs > 0 ? Date.now() + args.timeoutMs : Infinity;
    while (Date.now() <= deadline) {
      if (existsSync(inboxPath)) {
        try {
          const parsed = readJson(inboxPath);
          if (parsed && parsed.packetId === meta.packetId) {
            unlinkSync(inboxPath);
            audit({ kind: 'response_received', packetId: meta.packetId, attempt: meta.attempt, response: parsed.response ?? null });
            return parsed.response ?? null;
          }
        } catch { /* partial write by the operator; keep polling */ }
      }
      await sleep(args.pollMs);
    }
    audit({ kind: 'response_timeout', packetId: meta.packetId, attempt: meta.attempt });
    return null;
  };

  const ctx = makeCtx({ rng, decide: fileDecide, kitMode: args.kit, audit });
  ctx.news = progress.news ?? [];
  ctx.fallbackRescue = progress.fallbackRescue ?? null;
  ctx.onBeatSave = (label) => {
    saveState(state, statePath);
    const stage = label === 'planning' ? 'hours' : label === 'bedtime' ? 'publication' : label === 'publication' ? 'done' : 'hours';
    progress = {
      day: state.day, stage,
      hour: label.startsWith('hour-') ? parseInt(label.slice(5), 10) : (progress.hour ?? 0),
      rngCount: rng.getCount(),
      news: ctx.news, fallbackRescue: ctx.fallbackRescue,
    };
    writeJsonAtomic(progressPath, progress);
    audit({ kind: 'beat_saved', label, day: state.day, rngCount: rng.getCount() });
  };

  const summaries = [];
  for (let n = 0; n < args.days && !state.done; n++) {
    const day = state.day;
    // Snapshot the resume cursor before any step mutates it.
    const stage = n > 0 ? 'planning' : (progress.stage ?? 'planning');
    const resumeHour = progress.hour ?? 0;
    if (stage === 'planning') { ctx.news = []; ctx.fallbackRescue = null; }
    if (stage === 'planning') await stepPlanning(state, ctx);
    if (stage === 'planning' || stage === 'hours') {
      const startHour = stage === 'hours' ? resumeHour + 1 : 1;
      for (let h = startHour; h <= 12; h++) await stepHour(state, ctx, h);
    }
    if (stage !== 'publication') await stepBedtime(state, ctx);
    const summary = await stepPublication(state, ctx);
    summaries.push(summary);
    writeJsonAtomic(join(runDir, `day-${day}-summary.json`), summary);
    progress = { day: state.day, stage: 'planning', hour: 0, rngCount: rng.getCount(), news: [], fallbackRescue: null };
    writeJsonAtomic(progressPath, progress);
    console.log(JSON.stringify(summary));
  }
  return summaries;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  cliMain(process.argv.slice(2)).then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
}
