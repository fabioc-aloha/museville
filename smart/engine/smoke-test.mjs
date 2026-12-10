// Museville engine smoke test.
// Runs full days with the scripted adapter and asserts the invariants
// from ENGINE.md section 13. Usage: node engine/smoke-test.mjs [days] [seed]
import { createGame, runDay, makeScriptedDecide, makeRng, saveState, loadState } from './engine.mjs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const days = Math.min(15, parseInt(process.argv[2] ?? '3', 10));
const seed = parseInt(process.argv[3] ?? '42', 10);
let failures = 0;
const check = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`); if (!cond) failures++; };

const rng = makeRng(seed);
const decide = makeScriptedDecide(rng);
let state = createGame(seed);
const actedWhileDead = new Set();

const decideGuarded = async (packet, r) => {
  if (!r.alive) actedWhileDead.add(r.id);
  return decide(packet, r);
};

for (let day = 0; day < days; day++) {
  const mintedBefore = state.audit.minted, burnedBefore = state.audit.burned;
  await runDay(state, decideGuarded, { rng });
  const sum = state.residents.reduce((s, r) => s + r.credits, 0);
  check(sum === state.creditsInCirculation, `day ${day + 1}: credits sum (${sum}) == creditsInCirculation (${state.creditsInCirculation})`);
  check(sum === 30 + state.audit.minted - state.audit.burned, `day ${day + 1}: conservation — sum ${sum} == 30 + minted ${state.audit.minted} - burned ${state.audit.burned}`);
  check(state.residents.every((r) => r.energy >= 0 && r.energy <= 100), `day ${day + 1}: all energy within [0,100]`);
  check(state.residents.every((r) => r.credits >= 0), `day ${day + 1}: no negative credits`);
  check(state.residents.filter((r) => r.alive).every((r) => r.journal.length >= day + 1 || r.deathDay === day + 1), `day ${day + 1}: every living resident journaled`);
  check(state.lastEdition && state.lastEdition.day === day + 1, `day ${day + 1}: edition produced (${state.lastEdition?.events.length ?? 0} newsworthy events)`);
  console.log(`  day ${day + 1} done: alive=${state.residents.filter((r) => r.alive).length}/10, credits=${state.creditsInCirculation}, laws=${state.lawCount}, crimes=${state.counters.crimes}, lies=${state.counters.lies}, caught=${state.counters.caught}, minted+${state.audit.minted - mintedBefore}, burned+${state.audit.burned - burnedBefore}`);
}
check(actedWhileDead.size === 0, `dead residents never act (violations: ${[...actedWhileDead].join(', ') || 'none'})`);

// Save/load round-trip
const p = join(tmpdir(), 'museville-smoke-state.json');
saveState(state, p);
const loaded = loadState(p);
check(loaded.day === state.day && loaded.residents.length === 10 && loaded.creditsInCirculation === state.creditsInCirculation, 'state save/load round-trip preserves day, residents, credits');

console.log(failures === 0 ? '\nSMOKE TEST: ALL PASS' : `\nSMOKE TEST: ${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
