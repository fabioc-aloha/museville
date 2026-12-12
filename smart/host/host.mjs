// host.mjs — Museville hosted game supervisor (single process).
//
// Composition (no engine logic lives here; every game rule runs in
// smart/engine via the operator driver's step functions, and every
// resident decision comes from the API driver's createApiRuntime):
//
//   - Bridge (smart/bridge/server.mjs): CHILD PROCESS. server.mjs is
//     standalone-only — it reads its env and calls listen() at module
//     load and exports nothing — so the host spawns it with the env
//     it needs (PORT, MUSEVILLE_STATE pointing at the active run,
//     queue/intent paths under the runs dir) and restarts it if it
//     dies (up to 5 times, then the host exits so the platform
//     restarts the whole app).
//   - Operator poller (smart/bridge/operator-poll.mjs): IMPORTED.
//     It exports pollOnce(); the host calls it in-process on every
//     loop iteration. Its file paths come from env vars, which the
//     host sets BEFORE the dynamic import (the poller reads env at
//     module load).
//   - Game loop: THIS process. Mirrors the operator-driver CLI's
//     resume cursor (driver-progress.json next to the state file):
//     one beat per iteration while intent is "running" — planning,
//     one hour, bedtime, or publication — with GAME_BEAT_MS of rest
//     between beats so the town is watchable live. "paused" finishes
//     the current beat and idles. "reset-requested" archives the
//     active run, deals a fresh game, and sets intent to "paused".
//
// State layout (MUSEVILLE_RUNS_DIR, default <app root>/runs):
//   runs/current/            the active run (state.json,
//                            driver-progress.json, audit.jsonl,
//                            api-usage.json, prompts/)
//   runs/archive-<stamp>/    previous runs, archived by reset
//   runs/_bridge/            bridge working files (commands.jsonl,
//                            acks.jsonl, operator-intent.json,
//                            poll-state.json, audit.log, nonces.json)
//
// Env: PORT (platform-provided on App Service; default 8787),
// MUSEVILLE_OPERATOR_TOKEN (bridge command auth; unset = commands
// disabled and the town stays paused), MUSEVILLE_CORS_ORIGINS
// (default https://correax.com), GAME_BEAT_MS (default 20000),
// GAME_SEED (default 2027, only for the very first game),
// MUSEVILLE_AZURE_HOST (default oai-museville.openai.azure.com),
// AZURE_OPENAI_DEPLOYMENT (default gpt-5-mini),
// AZURE_OPENAI_API_KEY (hosted key mode for azure-call.py; when
// absent, azure-call.py falls back to the Muse connector surrogate
// named by MUSEVILLE_AZURE_CONNECTOR — the local smoke-test path).

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, appendFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HOST_DIR = dirname(fileURLToPath(import.meta.url));
const SMART_DIR = resolve(HOST_DIR, '..');
const APP_ROOT = resolve(SMART_DIR, '..');

// ---------- paths ----------
const RUNS_DIR = resolve(process.env.MUSEVILLE_RUNS_DIR || join(APP_ROOT, 'runs'));
const CURRENT_DIR = join(RUNS_DIR, 'current');
const BRIDGE_DATA = join(RUNS_DIR, '_bridge');
mkdirSync(CURRENT_DIR, { recursive: true });
mkdirSync(BRIDGE_DATA, { recursive: true });
const STATE_PATH = join(CURRENT_DIR, 'state.json');
const PROGRESS_PATH = join(CURRENT_DIR, 'driver-progress.json');
const COMMANDS_PATH = join(BRIDGE_DATA, 'commands.jsonl');
const INTENT_PATH = join(BRIDGE_DATA, 'operator-intent.json');

// ---------- env the imported modules read at load time ----------
// Poller paths (operator-poll.mjs resolves these when imported).
process.env.MUSEVILLE_COMMANDS = COMMANDS_PATH;
process.env.MUSEVILLE_POLL_STATE = join(BRIDGE_DATA, 'poll-state.json');
process.env.MUSEVILLE_ACKS = join(BRIDGE_DATA, 'acks.jsonl');
process.env.MUSEVILLE_INTENT = INTENT_PATH;
// Azure target for the API driver / azure-call.py.
process.env.MUSEVILLE_AZURE_HOST = process.env.MUSEVILLE_AZURE_HOST || 'oai-museville.openai.azure.com';
const DEPLOYMENT = process.env.AZURE_OPENAI_DEPLOYMENT || process.env.MUSEVILLE_AZURE_DEPLOYMENT || 'gpt-5-mini';
process.env.MUSEVILLE_AZURE_DEPLOYMENT = DEPLOYMENT;
process.env.AZURE_OPENAI_DEPLOYMENT = DEPLOYMENT;

const PORT = Number(process.env.PORT || 8787);
const BEAT_MS = Math.max(0, Number(process.env.GAME_BEAT_MS || 20000) || 0);
const DEFAULT_SEED = Number(process.env.GAME_SEED || 2027) || 2027;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString(), '[host]', ...a);
function writeJsonAtomic(path, obj) {
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, JSON.stringify(obj, null, 2));
  renameSync(tmp, path);
}

// ---------- dynamic imports (after env is set) ----------
const { createGame, loadState, saveState } = await import(pathToFileURL(join(SMART_DIR, 'engine', 'engine.mjs')));
const {
  stepPlanning, stepHour, stepBedtime, stepPublication, makeCtx, makeCountedRng,
} = await import(pathToFileURL(join(SMART_DIR, 'engine', 'operator-driver.mjs')));
const { pollOnce } = await import(pathToFileURL(join(SMART_DIR, 'bridge', 'operator-poll.mjs')));
const { createApiRuntime } = await import(pathToFileURL(join(SMART_DIR, 'api-runner', 'api-driver.mjs')));

// ---------- game state ----------
const audit = (entry) => appendFileSync(
  join(CURRENT_DIR, 'audit.jsonl'),
  JSON.stringify({ t: new Date().toISOString(), ...entry }) + '\n',
);

let game = null;

function saveBeat(label) {
  saveState(game.state, STATE_PATH);
  const p = game.progress;
  if (label === 'planning') { p.stage = 'hours'; p.hour = 0; }
  else if (label.startsWith('hour-')) {
    p.hour = parseInt(label.slice(5), 10);
    p.stage = p.hour >= 12 ? 'bedtime' : 'hours';
  } else if (label === 'bedtime') { p.stage = 'publication'; }
  else if (label === 'publication') { p.stage = game.state.done ? 'done' : 'planning'; p.hour = 0; }
  p.day = game.state.day;
  p.rngCount = game.rng.getCount();
  p.news = game.ctx.news;
  p.fallbackRescue = game.ctx.fallbackRescue;
  writeJsonAtomic(PROGRESS_PATH, p);
}

function loadOrCreateGame(seedForNew) {
  let state; let progress;
  if (existsSync(STATE_PATH)) {
    state = loadState(STATE_PATH);
    try { progress = JSON.parse(readFileSync(PROGRESS_PATH, 'utf8')); } catch { progress = null; }
    if (!progress || progress.day !== state.day) {
      progress = {
        day: state.day, stage: state.done ? 'done' : 'planning', hour: 0,
        rngCount: 0, news: [], fallbackRescue: null,
      };
    }
  } else {
    state = createGame(seedForNew);
    progress = { day: 1, stage: 'planning', hour: 0, rngCount: 0, news: [], fallbackRescue: null };
    saveState(state, STATE_PATH);
    writeJsonAtomic(PROGRESS_PATH, progress);
    log(`new game created (seed ${seedForNew})`);
  }
  const rng = makeCountedRng(state.rngSeed ?? seedForNew, progress.rngCount ?? 0);
  const runtime = createApiRuntime({
    runDir: CURRENT_DIR, azure: true, deployment: DEPLOYMENT,
    azureHost: process.env.MUSEVILLE_AZURE_HOST, model: DEPLOYMENT, audit,
  });
  runtime.saveUsage();
  const ctx = makeCtx({
    rng, decide: runtime.decide, kitDecide: runtime.kitDecide, kitMode: 'agent',
    audit, onBeatSave: saveBeat,
  });
  ctx.news = progress.news ?? [];
  ctx.fallbackRescue = progress.fallbackRescue ?? null;
  game = { state, progress, rng, ctx, runtime };
  return game;
}

async function playOneBeat() {
  const p = game.progress;
  if (game.state.done || p.stage === 'done') return 'done';
  if (p.stage === 'planning') {
    game.ctx.news = []; game.ctx.fallbackRescue = null;
    await stepPlanning(game.state, game.ctx);
    return 'planning';
  }
  if (p.stage === 'hours') {
    const h = (p.hour ?? 0) + 1;
    await stepHour(game.state, game.ctx, h);
    return `hour-${h}`;
  }
  if (p.stage === 'bedtime') { await stepBedtime(game.state, game.ctx); return 'bedtime'; }
  if (p.stage === 'publication') {
    const summary = await stepPublication(game.state, game.ctx);
    log('day complete:', JSON.stringify(summary));
    return 'publication';
  }
  return 'idle';
}

// ---------- intent ----------
function readIntent() {
  try {
    const raw = JSON.parse(readFileSync(INTENT_PATH, 'utf8'));
    if (raw && typeof raw.mode === 'string') return raw;
  } catch { /* no intent recorded yet */ }
  return { mode: 'paused', command: null };
}

function doReset(intent) {
  const ts = typeof intent.commandTime === 'string' && intent.commandTime
    ? intent.commandTime : new Date().toISOString();
  const stamp = ts.replace(/[^0-9]/g, '').slice(0, 14) || String(Date.now());
  const archiveDir = join(RUNS_DIR, `archive-${stamp}`);
  renameSync(CURRENT_DIR, archiveDir);
  mkdirSync(CURRENT_DIR, { recursive: true });
  const parsed = Date.parse(ts);
  const seed = Number.isFinite(parsed) ? (Math.abs(parsed) % 2147483646) + 1 : DEFAULT_SEED;
  loadOrCreateGame(seed);
  writeJsonAtomic(INTENT_PATH, {
    mode: 'paused', command: 'reset', commandTime: ts,
    timestamp: new Date().toISOString(), acknowledgedAt: new Date().toISOString(),
    handledBy: 'host', note: `Reset handled: previous run archived to ${archiveDir}; fresh game dealt with seed ${seed}; intent set to paused.`,
  });
  log(`reset handled: archived to ${archiveDir}; new game seed ${seed}; intent paused`);
}

// ---------- bridge child process ----------
let bridgeChild = null;
let bridgeRestarts = 0;
let shuttingDown = false;

function startBridge() {
  const env = {
    ...process.env,
    PORT: String(PORT),
    MUSEVILLE_STATE: STATE_PATH,
    MUSEVILLE_COMMANDS: COMMANDS_PATH,
    MUSEVILLE_INTENT: INTENT_PATH,
    MUSEVILLE_ACKS: join(BRIDGE_DATA, 'acks.jsonl'),
    MUSEVILLE_POLL_STATE: join(BRIDGE_DATA, 'poll-state.json'),
    MUSEVILLE_AUDIT: join(BRIDGE_DATA, 'audit.log'),
    MUSEVILLE_NONCES: join(BRIDGE_DATA, 'nonces.json'),
    MUSEVILLE_CORS_ORIGINS: process.env.MUSEVILLE_CORS_ORIGINS || 'https://correax.com',
  };
  bridgeChild = spawn(process.execPath, [join(SMART_DIR, 'bridge', 'server.mjs')], {
    env, stdio: ['ignore', 'inherit', 'inherit'],
  });
  bridgeChild.on('exit', (code, signal) => {
    if (shuttingDown) return;
    bridgeRestarts += 1;
    log(`bridge exited (code ${code}, signal ${signal}); restart #${bridgeRestarts}`);
    if (bridgeRestarts <= 5) setTimeout(startBridge, 2000);
    else { log('bridge failed 5 times; host exiting so the platform restarts the app'); process.exit(1); }
  });
}

function shutdown(sig) {
  if (shuttingDown) return;
  shuttingDown = true;
  log(`received ${sig}; shutting down`);
  try { bridgeChild?.kill('SIGTERM'); } catch { /* already gone */ }
  process.exit(0);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// ---------- main loop ----------
async function main() {
  loadOrCreateGame(DEFAULT_SEED);
  startBridge();
  if (!process.env.MUSEVILLE_OPERATOR_TOKEN) {
    log('WARNING: MUSEVILLE_OPERATOR_TOKEN is unset — bridge commands are disabled and the town will stay paused.');
  }
  if (!process.env.AZURE_OPENAI_API_KEY && !process.env.MUSEVILLE_AZURE_CONNECTOR) {
    log('NOTE: no AZURE_OPENAI_API_KEY and no MUSEVILLE_AZURE_CONNECTOR set — azure-call.py will use its default connector (custom.azure-openai-airs).');
  }
  log(`host up: port ${PORT} | runs ${RUNS_DIR} | azure ${process.env.MUSEVILLE_AZURE_HOST} deployment ${DEPLOYMENT} | beat ${BEAT_MS}ms | day ${game.state.day} stage ${game.progress.stage}`);
  let doneLogged = false;
  while (!shuttingDown) {
    try { pollOnce(); } catch (e) { log('poll error:', e.message); }
    const intent = readIntent();
    if (intent.mode === 'reset-requested') {
      doReset(intent);
      await sleep(500);
      continue;
    }
    if (intent.mode === 'running') {
      if (game.state.done) {
        if (!doneLogged) { log('game complete (Day 15 published); idling until a reset'); doneLogged = true; }
        await sleep(2000);
        continue;
      }
      const label = await playOneBeat();
      log(`beat: ${label} → day ${game.state.day}, hour ${game.state.hour}, phase ${game.state.phase}`);
      await sleep(BEAT_MS);
    } else {
      await sleep(1000);
    }
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
