// test-poller.mjs — checks for the operator poller + /api/commands/status.
//
// Starts server.mjs on an ephemeral port against a COPY of the run-1 state
// in a temp folder (the live run files are never touched), queues commands
// through the real API, runs operator-poll.mjs as a separate process per
// pass, and asserts: exactly-once processing across passes (offset
// persistence), the acks file, the intent file, the status endpoint's
// shape, and that a reset records intent without touching a sentinel file
// placed beside the temp state. Prints PASS/FAIL per check, exits non-zero
// on any failure.
//
// Usage: node test-poller.mjs

import { spawn, execFileSync } from 'node:child_process';
import {
  mkdtempSync, copyFileSync, readFileSync, existsSync, writeFileSync, rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BRIDGE_DIR = dirname(fileURLToPath(import.meta.url));
const SOURCE_STATE = join(BRIDGE_DIR, '..', 'runs', 'run-1', 'state.json');

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

const tmp = mkdtempSync(join(tmpdir(), 'museville-poller-test-'));
const stateCopy = join(tmp, 'state.json');
copyFileSync(SOURCE_STATE, stateCopy);
// Sentinel beside the temp state: a reset must never touch it (or anything).
const sentinelPath = join(tmp, 'sentinel.txt');
const SENTINEL_BYTES = 'sentinel: the town was here, do not touch\n';
writeFileSync(sentinelPath, SENTINEL_BYTES);
const stateBytesBefore = readFileSync(stateCopy);

const commandsPath = join(tmp, 'commands.jsonl');
const auditPath = join(tmp, 'audit.log');
const noncesPath = join(tmp, 'nonces.json');
const acksPath = join(tmp, 'acks.jsonl');
const intentPath = join(tmp, 'operator-intent.json');
const pollStatePath = join(tmp, 'poll-state.json');
const TOKEN = 'test-operator-token-0123456789';

const env = {
  ...process.env,
  PORT: '0',
  MUSEVILLE_STATE: stateCopy,
  MUSEVILLE_OPERATOR_TOKEN: TOKEN,
  MUSEVILLE_COMMANDS: commandsPath,
  MUSEVILLE_AUDIT: auditPath,
  MUSEVILLE_NONCES: noncesPath,
  MUSEVILLE_INTENT: intentPath,
};
delete env.MUSEVILLE_KILLED;

const pollerEnv = {
  ...process.env,
  MUSEVILLE_COMMANDS: commandsPath,
  MUSEVILLE_POLL_STATE: pollStatePath,
  MUSEVILLE_ACKS: acksPath,
  MUSEVILLE_INTENT: intentPath,
};

function runPoller() {
  return execFileSync(process.execPath, [join(BRIDGE_DIR, 'operator-poll.mjs')], {
    env: pollerEnv, encoding: 'utf8',
  }).trim();
}

function readJsonLines(path) {
  if (!existsSync(path)) return [];
  return readFileSync(path, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
}

const child = spawn(process.execPath, [join(BRIDGE_DIR, 'server.mjs')], {
  env, stdio: ['ignore', 'pipe', 'pipe'],
});
let childErr = '';
child.stderr.on('data', (d) => { childErr += d; });

function waitForPort() {
  return new Promise((resolvePort, rejectPort) => {
    let buf = '';
    const to = setTimeout(() => rejectPort(new Error(`server did not start. stderr: ${childErr}`)), 10000);
    child.stdout.on('data', (d) => {
      buf += d;
      const m = buf.match(/LISTENING (\d+)/);
      if (m) { clearTimeout(to); resolvePort(Number(m[1])); }
    });
    child.on('exit', (code) => { clearTimeout(to); rejectPort(new Error(`server exited early (${code}). stderr: ${childErr}`)); });
  });
}

let nonceSeq = 0;
async function main() {
  const port = await waitForPort();
  const base = `http://127.0.0.1:${port}`;
  const post = (command) => fetch(`${base}/api/command`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}` },
    body: JSON.stringify({ command, nonce: `poller-nonce-${++nonceSeq}-xxxx`, timestamp: Date.now() }),
  });
  const cmdStatus = async () => {
    const r = await fetch(`${base}/api/commands/status`);
    return { status: r.status, body: await r.json() };
  };

  // 1. Status before anything: empty queue, no intent, right shape.
  const s0 = await cmdStatus();
  check('commands/status returns 200 with {queued, lastCommand, intent} shape',
    s0.status === 200 && s0.body.queued === 0 && s0.body.lastCommand === null && s0.body.intent === null,
    JSON.stringify(s0.body));
  check('commands/status exposes no nonce or token material',
    !/nonce|token/i.test(JSON.stringify(s0.body)));

  // 2. Queue a run command through the real API.
  const runRes = await post('run');
  check('run command queued via API (202)', runRes.status === 202, `HTTP ${runRes.status}`);

  // 3. First poller pass: processes it exactly once.
  const out1 = runPoller();
  const acks1 = readJsonLines(acksPath);
  check('poller pass 1 processes the queued run command', out1.includes('processed=1'), out1);
  check('acks file gains exactly one line for the run command',
    acks1.length === 1 && acks1[0].command === 'run' && typeof acks1[0].nonce === 'string',
    `acks=${acks1.length}`);
  const intent1 = JSON.parse(readFileSync(intentPath, 'utf8'));
  check('intent file records mode "running" for run',
    intent1.mode === 'running' && intent1.command === 'run' && typeof intent1.timestamp === 'string',
    JSON.stringify(intent1.mode));

  // 4. Second pass with no new commands: nothing reprocessed (offset persisted).
  const out2 = runPoller();
  const acks2 = readJsonLines(acksPath);
  check('poller pass 2 processes nothing new (offset persistence)',
    out2.includes('processed=0') && acks2.length === 1,
    `${out2}; acks=${acks2.length}`);
  const pollState = JSON.parse(readFileSync(pollStatePath, 'utf8'));
  check('poll state file persists a byte offset past the first command',
    typeof pollState.offset === 'number' && pollState.offset > 0, `offset=${pollState.offset}`);

  // 5. Status after ack: queued count and lastCommand, intent sanitized.
  const s1 = await cmdStatus();
  check('commands/status shows queued=1 and lastCommand run with receivedAt',
    s1.body.queued === 1 && s1.body.lastCommand && s1.body.lastCommand.command === 'run' &&
    typeof s1.body.lastCommand.receivedAt === 'string',
    JSON.stringify(s1.body.lastCommand));
  check('commands/status intent matches the run command, sanitized (no nonce field)',
    s1.body.intent && s1.body.intent.mode === 'running' && s1.body.intent.command === 'run' &&
    !('nonce' in s1.body.intent) && !/nonce/i.test(JSON.stringify(s1.body)),
    JSON.stringify(s1.body.intent));

  // 6. Pause: intent follows the LAST command.
  await post('pause');
  runPoller();
  const intent2 = JSON.parse(readFileSync(intentPath, 'utf8'));
  const acks3 = readJsonLines(acksPath);
  check('intent file reflects the last command (pause → paused)',
    intent2.mode === 'paused' && intent2.command === 'pause' && acks3.length === 2,
    `mode=${intent2.mode}, acks=${acks3.length}`);

  // 7. Reset: records intent only; sentinel and state copy untouched.
  await post('reset');
  runPoller();
  const intent3 = JSON.parse(readFileSync(intentPath, 'utf8'));
  check('reset records intent "reset-requested"',
    intent3.mode === 'reset-requested' && intent3.command === 'reset', JSON.stringify(intent3.mode));
  check('reset does not touch the sentinel file beside the temp state',
    readFileSync(sentinelPath, 'utf8') === SENTINEL_BYTES);
  check('reset does not touch the temp state copy',
    readFileSync(stateCopy).equals(stateBytesBefore));
  const s2 = await cmdStatus();
  check('commands/status counts all three queued commands',
    s2.body.queued === 3 && s2.body.lastCommand.command === 'reset', `queued=${s2.body.queued}`);
}

main()
  .catch((e) => { check('test run completed without harness error', false, e.message); })
  .finally(() => {
    child.kill('SIGTERM');
    rmSync(tmp, { recursive: true, force: true });
    const failed = results.filter((r) => !r.ok);
    console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
    process.exit(failed.length ? 1 : 0);
  });
