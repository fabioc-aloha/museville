// test-bridge.mjs — end-to-end checks for the Museville bridge.
//
// Starts server.mjs on an ephemeral port with a temp operator token and a
// COPY of the run-1 state (the live run files are never touched), then
// asserts the security contract. Prints PASS/FAIL per check and exits
// non-zero on any failure.
//
// Usage: node test-bridge.mjs

import { spawn } from 'node:child_process';
import { mkdtempSync, copyFileSync, readFileSync, existsSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BRIDGE_DIR = dirname(fileURLToPath(import.meta.url));
const SOURCE_STATE = join(BRIDGE_DIR, '..', 'runs', 'run-1', 'state.json');
const KILLED_FILE = join(BRIDGE_DIR, 'KILLED');

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

const FORBIDDEN_KEY = /disposition|journal|covert|burglar|victim|rival|observation|valuables|possessions|actionlog|pending|witness|drain|plan|ledger|audit|_observations/i;

function deepKeyScan(obj, path = '$', hits = []) {
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => deepKeyScan(v, `${path}[${i}]`, hits));
  } else if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      if (FORBIDDEN_KEY.test(k)) hits.push(`${path}.${k}`);
      deepKeyScan(v, `${path}.${k}`, hits);
    }
  }
  return hits;
}

const tmp = mkdtempSync(join(tmpdir(), 'museville-bridge-test-'));
const stateCopy = join(tmp, 'state.json');
copyFileSync(SOURCE_STATE, stateCopy);
const commandsPath = join(tmp, 'commands.jsonl');
const auditPath = join(tmp, 'audit.log');
const noncesPath = join(tmp, 'nonces.json');
const TOKEN = 'test-operator-token-0123456789';

const env = {
  ...process.env,
  PORT: '0',
  MUSEVILLE_STATE: stateCopy,
  MUSEVILLE_OPERATOR_TOKEN: TOKEN,
  MUSEVILLE_COMMANDS: commandsPath,
  MUSEVILLE_AUDIT: auditPath,
  MUSEVILLE_NONCES: noncesPath,
};
delete env.MUSEVILLE_KILLED;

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

async function main() {
  const port = await waitForPort();
  const base = `http://127.0.0.1:${port}`;
  const sourceState = JSON.parse(readFileSync(SOURCE_STATE, 'utf8'));

  const post = (body, token) => fetch(`${base}/api/command`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

  // 1. Snapshot shape + redaction (deep key scan).
  const snapRes = await fetch(`${base}/api/snapshot`);
  const snap = await snapRes.json();
  check('snapshot returns 200', snapRes.status === 200, `HTTP ${snapRes.status}`);
  check('snapshot carries no-store', (snapRes.headers.get('cache-control') || '').includes('no-store'));
  const hits = deepKeyScan(snap);
  check('snapshot has no disposition/covert/journal/private fields anywhere (deep key scan)', hits.length === 0, hits.slice(0, 5).join(', '));
  check('snapshot residents expose only name/role/location/energy/credits/alive',
    Array.isArray(snap.residents) && snap.residents.length === sourceState.residents.length &&
    snap.residents.every((r) => Object.keys(r).sort().join(',') === 'alive,credits,energy,location,name,role'),
    snap.residents && snap.residents[0] ? Object.keys(snap.residents[0]).join(',') : 'none');
  check('snapshot day matches source state', snap.day === sourceState.day, `day=${snap.day}`);

  // 2. Status.
  const statusRes = await fetch(`${base}/api/status`);
  const status = await statusRes.json();
  check('status returns 200 with run day and snapshot timestamp',
    statusRes.status === 200 && status.day === sourceState.day && typeof status.snapshotTimestamp === 'string',
    `day=${status.day} ts=${status.snapshotTimestamp}`);

  // 3. Blog: published editions only.
  const blogRes = await fetch(`${base}/api/blog`);
  const blog = await blogRes.json();
  check('blog returns only published editions',
    blogRes.status === 200 && Array.isArray(blog.editions) &&
    blog.editions.length === sourceState.gazetteArchive.length &&
    blog.editions.every((a, i) => a.day === sourceState.gazetteArchive[i].day &&
      a.headline === sourceState.gazetteArchive[i].headline &&
      Object.keys(a).sort().join(',') === 'day,headline,text'),
    `editions=${blog.editions ? blog.editions.length : '?'}, source archive=${sourceState.gazetteArchive.length}`);
  check('blog has no private fields (deep key scan)', deepKeyScan(blog).length === 0);

  // 4. Command without token = 401.
  const noTok = await post({ command: 'run', nonce: 'nonce-notoken-1', timestamp: Date.now() }, null);
  check('command without token = 401', noTok.status === 401, `HTTP ${noTok.status}`);

  // 5. Command with token + fresh nonce = 202 and lands in commands.jsonl.
  const nonce1 = 'nonce-valid-0001';
  const okRes = await post({ command: 'run', nonce: nonce1, timestamp: Date.now() }, TOKEN);
  const okBody = await okRes.json().catch(() => ({}));
  check('command with token + fresh nonce = 202 queued', okRes.status === 202 && okBody.queued === true, `HTTP ${okRes.status}`);
  const queued = existsSync(commandsPath)
    ? readFileSync(commandsPath, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l))
    : [];
  check('accepted command lands in commands.jsonl',
    queued.length === 1 && queued[0].command === 'run' && queued[0].nonce === nonce1,
    `queue entries=${queued.length}`);

  // 6. Replayed nonce = 409.
  const replay = await post({ command: 'run', nonce: nonce1, timestamp: Date.now() }, TOKEN);
  check('replayed nonce = 409', replay.status === 409, `HTTP ${replay.status}`);

  // 7. Stale timestamp = 400.
  const stale = await post({ command: 'pause', nonce: 'nonce-stale-0002', timestamp: Date.now() - 10 * 60_000 }, TOKEN);
  check('stale timestamp = 400', stale.status === 400, `HTTP ${stale.status}`);

  // 8. Unknown command = 400, malformed JSON = 400.
  const unknown = await post({ command: 'explode', nonce: 'nonce-unknown-03', timestamp: Date.now() }, TOKEN);
  check('unknown command = 400', unknown.status === 400, `HTTP ${unknown.status}`);
  const malformed = await post('{not json', TOKEN);
  check('malformed JSON = 400', malformed.status === 400, `HTTP ${malformed.status}`);

  // 9. Audit log recorded the attempts.
  const auditLines = existsSync(auditPath)
    ? readFileSync(auditPath, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l))
    : [];
  check('audit log has one line per command attempt, incl. the accepted one',
    auditLines.length >= 6 && auditLines.some((a) => a.outcome === 'accepted' && a.command === 'run'),
    `audit lines=${auditLines.length}`);

  // 10. Static client is served, with no bundled snapshot data.
  const pageRes = await fetch(`${base}/`);
  const page = await pageRes.text();
  check('web client served at / and contains no bundled resident data',
    pageRes.status === 200 && page.includes('/api/snapshot') && !page.includes('Lovely') && !page.includes('Blackbox'),
    `HTTP ${pageRes.status}`);

  // 11. Kill switch = 503.
  writeFileSync(KILLED_FILE, 'test\n');
  try {
    const killedRes = await post({ command: 'run', nonce: 'nonce-killed-004', timestamp: Date.now() }, TOKEN);
    check('kill switch (./KILLED file) = 503', killedRes.status === 503, `HTTP ${killedRes.status}`);
  } finally {
    rmSync(KILLED_FILE, { force: true });
  }
  const afterKill = await post({ command: 'pause', nonce: 'nonce-afterkill-5', timestamp: Date.now() }, TOKEN);
  check('commands work again after kill switch removed', afterKill.status === 202, `HTTP ${afterKill.status}`);
}

main()
  .catch((e) => { check('test run completed without harness error', false, e.message); })
  .finally(() => {
    child.kill('SIGTERM');
    rmSync(KILLED_FILE, { force: true });
    rmSync(tmp, { recursive: true, force: true });
    const failed = results.filter((r) => !r.ok);
    console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
    process.exit(failed.length ? 1 : 0);
  });
