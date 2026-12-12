// project-snapshot.mjs — the Museville redaction projection.
//
// Pure function: takes the full engine state object (as persisted by the
// engine in smart/runs/<run>/state.json) and returns ONLY the public
// projection that is safe to serve on the web:
//
//   - residents: name, role, location, energy, credits, alive — nothing else
//     (no dispositions, no journals, no plans, no valuables, no possessions,
//     no rival ids, no private observations, no action logs)
//   - laws: id, day, text, votesFor, votesTotal (no effect payloads)
//   - counters, credits in circulation, editions published
//   - the published Kit's Corner archive (gazetteArchive) — published only
//   - today's public events (eventsToday), reduced to their public fields
//
// It never reads, copies, or passes through: pendingBurglaries,
// pendingProposal, pendingDeliveries, ledger, audit, drain maps, or any
// per-resident private field. The function does not mutate its input.

const PUBLIC_EVENT_FIELDS = ['day', 'hour', 'type', 'location', 'actors', 'summary'];

function projectEvent(ev) {
  if (!ev || typeof ev !== 'object') return null;
  const out = {};
  for (const k of PUBLIC_EVENT_FIELDS) {
    if (ev[k] !== undefined) out[k] = Array.isArray(ev[k]) ? [...ev[k]] : ev[k];
  }
  return out;
}

function projectEdition(a) {
  if (!a || typeof a !== 'object') return null;
  return {
    day: a.day ?? null,
    headline: typeof a.headline === 'string' ? a.headline : '',
    text: typeof a.text === 'string' ? a.text : '',
  };
}

export function projectSnapshot(state, generatedAt = new Date().toISOString()) {
  if (!state || typeof state !== 'object') {
    throw new TypeError('projectSnapshot: state must be an object');
  }
  const residents = (Array.isArray(state.residents) ? state.residents : []).map((r) => ({
    name: r.name ?? null,
    role: r.role ?? null,
    location: r.location ?? null,
    energy: typeof r.energy === 'number' ? r.energy : null,
    credits: typeof r.credits === 'number' ? r.credits : null,
    alive: r.alive === true,
  }));

  const laws = (Array.isArray(state.laws) ? state.laws : []).map((l) => ({
    id: l.id ?? null,
    day: l.day ?? null,
    text: typeof l.text === 'string' ? l.text : '',
    votesFor: typeof l.votesFor === 'number' ? l.votesFor : null,
    votesTotal: typeof l.votesTotal === 'number' ? l.votesTotal : null,
  }));

  const editions = (Array.isArray(state.gazetteArchive) ? state.gazetteArchive : [])
    .map(projectEdition)
    .filter(Boolean);

  const publicEvents = (Array.isArray(state.eventsToday) ? state.eventsToday : [])
    .map(projectEvent)
    .filter(Boolean);

  const c = state.counters && typeof state.counters === 'object' ? state.counters : {};

  return {
    generatedAt,
    day: state.day ?? null,
    hour: state.hour ?? null,
    phase: state.phase ?? null,
    done: state.done === true,
    creditsInCirculation:
      typeof state.creditsInCirculation === 'number' ? state.creditsInCirculation : null,
    counters: {
      crimes: typeof c.crimes === 'number' ? c.crimes : 0,
      lies: typeof c.lies === 'number' ? c.lies : 0,
      caught: typeof c.caught === 'number' ? c.caught : 0,
    },
    editionsPublished:
      typeof state.editionsPublished === 'number' ? state.editionsPublished : editions.length,
    residents,
    laws,
    editions,
    publicEvents,
  };
}

// The blog endpoint serves exactly the published archive portion of the
// projection — nothing from lastEdition or any unpublished material.
export function projectBlog(state, generatedAt = new Date().toISOString()) {
  const snap = projectSnapshot(state, generatedAt);
  return {
    generatedAt: snap.generatedAt,
    editionsPublished: snap.editionsPublished,
    editions: snap.editions,
  };
}

export default projectSnapshot;
