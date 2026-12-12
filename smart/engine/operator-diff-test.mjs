// Differential test — the trust gate for operator-driver.mjs.
//
// Runs a full 15-day game twice on the same seed with the scripted
// adapter: once through the stock engine runDay, once through the
// operator driver's stepped day loop (kitMode 'template', so the
// publication beat is stock behavior too). The two final states must
// be deep-identical; any difference is itemized by path. Also checks
// that makeCountedRng reproduces the engine's makeRng sequence
// exactly, including from a mid-stream start count.
//
// Usage: node engine/operator-diff-test.mjs [seed]
import { createGame, runDay, makeScriptedDecide, makeRng } from './engine.mjs';
import { runDayStepped, makeCountedRng } from './operator-driver.mjs';

const seed = parseInt(process.argv[2] ?? '42', 10);
let failures = 0;
const check = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`); if (!cond) failures++; };

// --- counted RNG parity -------------------------------------------
{
  const a = makeRng(seed);
  const b = makeCountedRng(seed);
  let same = true;
  for (let i = 0; i < 1000; i++) if (a() !== b()) { same = false; break; }
  check(same && b.getCount() === 1000, 'makeCountedRng matches makeRng for 1000 draws');
  const c = makeRng(seed); for (let i = 0; i < 500; i++) c();
  const d = makeCountedRng(seed, 500);
  let sameMid = true;
  for (let i = 0; i < 500; i++) if (c() !== d()) { sameMid = false; break; }
  check(sameMid && d.getCount() === 1000, 'makeCountedRng resumes mid-stream (start count 500)');
}

// --- the two runs ---------------------------------------------------
const rngA = makeRng(seed);
const stateA = createGame(seed);
const decideA = makeScriptedDecide(rngA);
for (let day = 0; day < 15; day++) await runDay(stateA, decideA, { rng: rngA });

const rngB = makeRng(seed);
const stateB = createGame(seed);
const decideB = makeScriptedDecide(rngB);
for (let day = 0; day < 15; day++) await runDayStepped(stateB, { rng: rngB, decide: decideB, kitMode: 'template' });

// --- comparison -----------------------------------------------------
function diffs(a, b, path, out) {
  if (Object.is(a, b)) return;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') { out.push(`${path}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`); return; }
  if (Array.isArray(a) !== Array.isArray(b)) { out.push(`${path}: array/object mismatch`); return; }
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    if (!(k in a)) { out.push(`${path}.${k}: only in driver state`); continue; }
    if (!(k in b)) { out.push(`${path}.${k}: only in stock state`); continue; }
    diffs(a[k], b[k], `${path}.${k}`, out);
  }
}
const out = [];
diffs(stateA, stateB, 'state', out);
check(out.length === 0, `final states deep-identical (${out.length} difference(s))`);
for (const line of out.slice(0, 40)) console.log(`  DIFF ${line}`);
if (out.length > 40) console.log(`  ... and ${out.length - 40} more`);

const brief = (s) => ({
  alive: s.residents.filter((r) => r.alive).map((r) => r.id),
  energy: Object.fromEntries(s.residents.map((r) => [r.id, Math.round(r.energy)])),
  credits: Object.fromEntries(s.residents.map((r) => [r.id, r.credits])),
  laws: s.lawCount,
  counters: s.counters,
  creditsInCirculation: s.creditsInCirculation,
  editionsPublished: s.editionsPublished,
  archiveEntries: s.gazetteArchive.length,
});
console.log('stock :', JSON.stringify(brief(stateA)));
console.log('driver:', JSON.stringify(brief(stateB)));

console.log(failures === 0 ? '\nDIFF TEST: ALL PASS' : `\nDIFF TEST: ${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
