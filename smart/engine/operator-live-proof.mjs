// Live-mode proof: Day 1 through the operator driver using ONLY the
// file rendezvous (outbox/inbox/audit), with fake-operator.mjs
// playing the external operator. Proves the mechanics end to end,
// including the invalid-response retry path and the Kit seam.
//
// Usage: node engine/operator-live-proof.mjs [run-dir] [seed]
// Defaults: run dir smart/runs/live-proof-day1, seed 7.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const runDir = process.argv[2] ?? join(here, '..', 'runs', 'live-proof-day1');
const seed = process.argv[3] ?? '7';
let failures = 0;
const check = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`); if (!cond) failures++; };

rmSync(runDir, { recursive: true, force: true });

const driver = spawn('node', [join(here, 'operator-driver.mjs'), runDir, '--seed', seed, '--days', '1', '--kit', 'agent', '--poll-ms', '50'], { stdio: ['ignore', 'pipe', 'pipe'] });
let driverOut = '', driverErr = '';
driver.stdout.on('data', (d) => { driverOut += d; });
driver.stderr.on('data', (d) => { driverErr += d; });
const operator = spawn('node', [join(here, 'fake-operator.mjs'), runDir, '--seed', '999'], { stdio: 'ignore' });

const driverExit = await new Promise((resolve) => {
  const timer = setTimeout(() => resolve('timeout'), 240000);
  driver.on('exit', (code) => { clearTimeout(timer); resolve(code); });
});
operator.kill();
if (driverExit === 'timeout') { driver.kill(); check(false, 'driver finished Day 1 within 240s'); console.log(driverErr); process.exit(1); }
check(driverExit === 0, `driver exited 0 (got ${driverExit})`);
if (driverExit !== 0) console.log(driverErr);

const summary = JSON.parse(readFileSync(join(runDir, 'day-1-summary.json'), 'utf8'));
const state = JSON.parse(readFileSync(join(runDir, 'state.json'), 'utf8'));
const audit = readFileSync(join(runDir, 'audit.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));

check(summary.day === 1 && state.day === 2 && state.phase === 'planning', `Day 1 completed; state advanced to Day 2 (summary day ${summary.day}, state day ${state.day})`);
check(state.editionsPublished === 1, 'one edition published');
check(summary.newsworthyEvents >= 1, `Day 1 produced newsworthy events (${summary.newsworthyEvents})`);
check(Array.isArray(state.lastEdition.articles) && state.lastEdition.articles.length === summary.newsworthyEvents, `Kit articles stored on lastEdition (${state.lastEdition.articles?.length} for ${summary.newsworthyEvents} events)`);
const day1Archive = state.gazetteArchive.filter((a) => a.day === 1);
check(day1Archive.length === summary.newsworthyEvents && day1Archive.every((a) => a.headline.startsWith("Kit's Corner:")), 'archive Day-1 entries are the Kit articles (not the desk fallback)');
check(state.residents.filter((r) => r.alive).every((r) => r.journal.some((j) => j.day === 1)), 'every living resident journaled Day 1');

// The retry path: find the sabotaged packet (first hour packet).
const hourSent = audit.filter((e) => e.kind === 'packet_sent' && e.beat === 'hour');
check(hourSent.length > 0, `hour packets flowed through the outbox (${hourSent.length} sends)`);
const target = hourSent[0]?.packetId;
const badValidation = audit.find((e) => e.kind === 'validation' && e.packetId === target && e.attempt === 1 && e.ok === false);
check(!!badValidation && /Unknown action/.test(badValidation.error ?? ''), `invalid response rejected with reason (${badValidation?.error ?? 'none'})`);
const retrySend = audit.find((e) => e.kind === 'packet_sent' && e.packetId === target && e.attempt === 2);
check(!!retrySend && /Unknown action/.test(retrySend.validationError ?? ''), 'packet re-emitted once, attempt 2, validation error noted in the envelope');
const goodValidation = audit.find((e) => e.kind === 'validation' && e.packetId === target && e.attempt === 2 && e.ok === true);
check(!!goodValidation, 'retry response validated and applied');
const received = audit.filter((e) => e.kind === 'response_received');
check(received.length >= summary.turns, `every turn has a response_received audit entry (${received.length} >= ${summary.turns})`);
const kitSent = audit.find((e) => e.kind === 'packet_sent' && e.beat === 'kit');
check(!!kitSent, 'Kit packet surfaced through the outbox at the publication seam');
check(!existsSync(join(runDir, 'inbox', 'response.json')), 'inbox drained at end of day');
const progress = JSON.parse(readFileSync(join(runDir, 'driver-progress.json'), 'utf8'));
check(progress.stage === 'planning' && progress.day === 2 && progress.rngCount > 0, `progress cursor ready for Day 2 (stage ${progress.stage}, rng draws ${progress.rngCount})`);

console.log('day summary:', driverOut.trim());
console.log(failures === 0 ? '\nLIVE PROOF: ALL PASS' : `\nLIVE PROOF: ${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
