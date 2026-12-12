// server.mjs — Museville web bridge.
//
// Zero-dependency Node HTTP server. It serves:
//   GET  /api/snapshot  — REDACTED public projection of the run state
//   GET  /api/status    — bridge health + run day + snapshot timestamp
//   GET  /api/blog      — published Kit's Corner editions only
//   POST /api/command   — operator-only command queue (run|pause|reset)
//   GET  /api/commands/status — queue counts + latest operator intent (no secrets)
//   GET  /...           — the static web client in ./public/
//
// The server NEVER executes game actions. An accepted command is appended
// to a queue file (commands.jsonl) that the operator Muse polls; the
// operator is the only component that advances the town.
//
// Security model (see README.md): bearer token from the environment,
// fresh timestamp (120 s window), single-use nonce (in-memory + file
// backed), per-IP and per-token rate limits, auth-failure abuse
// detection with a temporary IP block, a kill switch, and a full audit
// log of every command attempt.

import http from 'node:http';
import { createHash } from 'node:crypto';
import {
  readFileSync, existsSync, appendFileSync, writeFileSync, statSync, mkdirSync,
} from 'node:fs';
import { dirname, join, resolve, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { projectSnapshot, projectBlog } from './project-snapshot.mjs';

const BRIDGE_DIR = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = join(BRIDGE_DIR, 'public');

const PORT = Number(process.env.PORT || 8787);
const STATE_PATH = resolve(
  process.env.MUSEVILLE_STATE || join(BRIDGE_DIR, '..', 'runs', 'run-1', 'state.json'),
);
const AUDIT_PATH = resolve(process.env.MUSEVILLE_AUDIT || join(BRIDGE_DIR, 'audit.log'));
const COMMANDS_PATH = resolve(process.env.MUSEVILLE_COMMANDS || join(BRIDGE_DIR, 'commands.jsonl'));
const NONCES_PATH = resolve(process.env.MUSEVILLE_NONCES || join(BRIDGE_DIR, 'nonces.json'));
const INTENT_PATH = resolve(process.env.MUSEVILLE_INTENT || join(BRIDGE_DIR, 'operator-intent.json'));
const OPERATOR_TOKEN = process.env.MUSEVILLE_OPERATOR_TOKEN || null;
const COMMANDS_ENABLED = Boolean(OPERATOR_TOKEN);
// Cross-origin access for the hosted web client (e.g. correax.com) is OFF
// unless the operator allowlists origins here, comma-separated. Same-origin
// requests (the bundled client) never need CORS. The bearer token still
// gates every command; CORS only decides which web origins may ask.
const CORS_ORIGINS = new Set(
  (process.env.MUSEVILLE_CORS_ORIGINS || '').split(',').map((o) => o.trim()).filter(Boolean),
);

const VALID_COMMANDS = new Set(['run', 'pause', 'reset']);
const TIMESTAMP_WINDOW_MS = 120_000;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 10;               // command attempts / minute / IP and / token
const ABUSE_WINDOW_MS = 10 * 60_000;
const ABUSE_MAX_FAILURES = 5;      // auth failures in the window before a block
const ABUSE_BLOCK_MS = 10 * 60_000;

// ---------- small helpers ----------

function nowIso() { return new Date().toISOString(); }

function clientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

function killed() {
  if (process.env.MUSEVILLE_KILLED) return true;
  return existsSync(join(BRIDGE_DIR, 'KILLED')) || existsSync(join(process.cwd(), 'KILLED'));
}

function audit(entry) {
  try {
    appendFileSync(AUDIT_PATH, JSON.stringify({ time: nowIso(), ...entry }) + '\n');
  } catch { /* auditing must never take the bridge down */ }
}

function loadState() {
  return JSON.parse(readFileSync(STATE_PATH, 'utf8'));
}

function stateMtimeIso() {
  try { return statSync(STATE_PATH).mtime.toISOString(); } catch { return null; }
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

// ---------- nonce store (in-memory + file-backed) ----------

const nonces = new Set();
try {
  if (existsSync(NONCES_PATH)) {
    const saved = JSON.parse(readFileSync(NONCES_PATH, 'utf8'));
    if (Array.isArray(saved)) for (const n of saved) if (typeof n === 'string') nonces.add(n);
  }
} catch { /* a corrupt nonce file must not brick the bridge; memory store still applies */ }

function persistNonces() {
  try { writeFileSync(NONCES_PATH, JSON.stringify([...nonces])); } catch { /* see above */ }
}

// ---------- rate limiting + abuse detection ----------

const attemptsByIp = new Map();    // ip -> [timestamps]
const attemptsByToken = new Map(); // sha256(token) -> [timestamps]
const authFailuresByIp = new Map();// ip -> [timestamps]
const blockedUntil = new Map();    // ip -> epoch ms

function prune(list, windowMs, now) {
  const cut = now - windowMs;
  return list.filter((t) => t > cut);
}

function tokenKey(token) {
  return createHash('sha256').update(String(token)).digest('hex');
}

function rateLimited(ip, token) {
  const now = Date.now();
  const ipList = prune(attemptsByIp.get(ip) || [], RATE_WINDOW_MS, now);
  ipList.push(now);
  attemptsByIp.set(ip, ipList);
  if (ipList.length > RATE_MAX) return true;
  if (token) {
    const key = tokenKey(token);
    const tokList = prune(attemptsByToken.get(key) || [], RATE_WINDOW_MS, now);
    tokList.push(now);
    attemptsByToken.set(key, tokList);
    if (tokList.length > RATE_MAX) return true;
  }
  return false;
}

function noteAuthFailure(ip) {
  const now = Date.now();
  const list = prune(authFailuresByIp.get(ip) || [], ABUSE_WINDOW_MS, now);
  list.push(now);
  authFailuresByIp.set(ip, list);
  if (list.length >= ABUSE_MAX_FAILURES && !(blockedUntil.get(ip) > now)) {
    blockedUntil.set(ip, now + ABUSE_BLOCK_MS);
    audit({ type: 'ABUSE_ALERT', ip, outcome: 'abuse_alert', reason: `${list.length} auth failures in 10 minutes; IP blocked for 10 minutes`, command: null });
  }
}

function isBlocked(ip) {
  const until = blockedUntil.get(ip);
  return typeof until === 'number' && until > Date.now();
}

// ---------- command handling ----------

function readBody(req) {
  return new Promise((resolveBody, rejectBody) => {
    const chunks = [];
    let size = 0;
    req.on('data', (ch) => {
      size += ch.length;
      if (size > 64 * 1024) { rejectBody(new Error('body too large')); req.destroy(); return; }
      chunks.push(ch);
    });
    req.on('end', () => resolveBody(Buffer.concat(chunks).toString('utf8')));
    req.on('error', rejectBody);
  });
}

async function handleCommand(req, res) {
  const ip = clientIp(req);
  const auth = req.headers.authorization || '';
  const presentedToken = auth.startsWith('Bearer ') ? auth.slice('Bearer '.length).trim() : null;

  const reject = (status, reason, command = null, outcome = 'rejected') => {
    audit({ ip, command, outcome, reason });
    sendJson(res, status, { ok: false, error: reason });
  };

  // Kill switch first: when killed, ALL commands return 503.
  if (killed()) return reject(503, 'bridge killed: commands are disabled by the kill switch', null, 'killed');

  // Abuse block.
  if (isBlocked(ip)) return reject(429, 'too many failed attempts: this IP is temporarily blocked', null, 'abuse_blocked');

  // Rate limit counts every command attempt, per IP and per token.
  if (rateLimited(ip, presentedToken)) {
    return reject(429, 'rate limit: more than 10 command attempts per minute', null, 'rate_limited');
  }

  // Command handling is disabled unless the operator token is configured.
  if (!COMMANDS_ENABLED) {
    return reject(503, 'operator token not configured on the server: command handling is disabled');
  }

  // Auth.
  if (!presentedToken || presentedToken !== OPERATOR_TOKEN) {
    noteAuthFailure(ip);
    return reject(401, 'missing or wrong operator token');
  }

  // Body.
  let body;
  try {
    body = JSON.parse(await readBody(req));
  } catch {
    return reject(400, 'malformed JSON body');
  }
  if (!body || typeof body !== 'object') return reject(400, 'body must be a JSON object');

  const command = typeof body.command === 'string' ? body.command : null;

  // Timestamp freshness (accept epoch ms or epoch s).
  const tsRaw = body.timestamp;
  if (typeof tsRaw !== 'number' || !Number.isFinite(tsRaw)) {
    return reject(400, 'timestamp is required and must be a number', command);
  }
  const tsMs = tsRaw > 1e12 ? tsRaw : tsRaw * 1000;
  const age = Date.now() - tsMs;
  if (age > TIMESTAMP_WINDOW_MS) return reject(400, 'stale timestamp: older than 120 seconds', command);
  if (age < -TIMESTAMP_WINDOW_MS) return reject(400, 'timestamp too far in the future', command);

  // Nonce: required, single-use.
  const nonce = typeof body.nonce === 'string' ? body.nonce : null;
  if (!nonce || nonce.length < 8 || nonce.length > 200) {
    return reject(400, 'nonce is required (8-200 chars)', command);
  }
  if (nonces.has(nonce)) return reject(409, 'nonce already used: replay rejected', command, 'replay_rejected');
  nonces.add(nonce);
  persistNonces();

  // Command validity (checked after the nonce is consumed, so a nonce
  // cannot be probed repeatedly with junk commands).
  if (!command || !VALID_COMMANDS.has(command)) {
    return reject(400, `unknown command: ${command ?? '(missing)'}`, command);
  }

  // Queue it for the operator. The server itself executes nothing.
  const entry = { time: nowIso(), command, nonce, sourceIp: ip };
  try {
    appendFileSync(COMMANDS_PATH, JSON.stringify(entry) + '\n');
  } catch (e) {
    return reject(500, `could not write command queue: ${e.message}`, command, 'queue_failed');
  }
  audit({ ip, command, outcome: 'accepted', reason: 'queued for operator' });
  return sendJson(res, 202, {
    ok: true, accepted: true, queued: true, command,
    note: 'Queued for the Muse operator. The town advances when the operator picks this up; watch /api/status.',
  });
}

// ---------- static files ----------

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

function serveStatic(req, res, urlPath) {
  let rel = urlPath === '/' ? '/index.html' : urlPath;
  try { rel = decodeURIComponent(rel); } catch { /* keep raw */ }
  const filePath = normalize(join(PUBLIC_DIR, rel));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' }); res.end('forbidden'); return;
  }
  try {
    const data = readFileSync(filePath);
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('not found');
  }
}

// ---------- server ----------

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  const path = url.pathname;

  // CORS: only allowlisted web origins get cross-origin access to the API.
  const reqOrigin = req.headers.origin;
  const corsOrigin = reqOrigin && CORS_ORIGINS.has(reqOrigin) ? reqOrigin : null;
  if (corsOrigin && path.startsWith('/api/')) {
    res.setHeader('Access-Control-Allow-Origin', corsOrigin);
    res.setHeader('Vary', 'Origin');
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
        'Access-Control-Max-Age': '600',
        'Cache-Control': 'no-store',
      });
      return res.end();
    }
  }

  try {
    if (path === '/api/snapshot' && req.method === 'GET') {
      try {
        const snap = projectSnapshot(loadState(), nowIso());
        snap.snapshotTimestamp = stateMtimeIso();
        return sendJson(res, 200, snap);
      } catch (e) {
        return sendJson(res, 500, { ok: false, error: `state unavailable: ${e.message}` });
      }
    }
    if (path === '/api/blog' && req.method === 'GET') {
      try {
        return sendJson(res, 200, projectBlog(loadState(), nowIso()));
      } catch (e) {
        return sendJson(res, 500, { ok: false, error: `state unavailable: ${e.message}` });
      }
    }
    if (path === '/api/status' && req.method === 'GET') {
      let day = null, hour = null, phase = null, done = null, editionsPublished = null, stateError = null;
      try {
        const s = loadState();
        day = s.day ?? null; hour = s.hour ?? null; phase = s.phase ?? null;
        done = s.done === true;
        editionsPublished = typeof s.editionsPublished === 'number' ? s.editionsPublished : null;
      } catch (e) { stateError = e.message; }
      return sendJson(res, 200, {
        ok: stateError === null,
        bridge: 'museville-bridge',
        version: 1,
        time: nowIso(),
        day, hour, phase, done, editionsPublished,
        snapshotTimestamp: stateMtimeIso(),
        stateError,
        commandsEnabled: COMMANDS_ENABLED,
        killed: killed(),
      });
    }
    if (path === '/api/commands/status' && req.method === 'GET') {
      // Read-only queue status for the web client: counts and the latest
      // operator intent ONLY. No token material, no nonces — the intent is
      // projected to its public fields before it leaves the server.
      let queued = 0;
      let lastCommand = null;
      try {
        const lines = readFileSync(COMMANDS_PATH, 'utf8').split('\n').filter((l) => l.trim().length > 0);
        queued = lines.length;
        for (let i = lines.length - 1; i >= 0; i -= 1) {
          try {
            const e = JSON.parse(lines[i]);
            if (e && typeof e.command === 'string') {
              lastCommand = { command: e.command, receivedAt: e.time ?? null };
              break;
            }
          } catch { /* skip malformed lines */ }
        }
      } catch { /* no queue file yet: queued stays 0 */ }
      let intent = null;
      try {
        const raw = JSON.parse(readFileSync(INTENT_PATH, 'utf8'));
        if (raw && typeof raw === 'object') {
          intent = {
            mode: raw.mode ?? null,
            command: raw.command ?? null,
            commandTime: raw.commandTime ?? null,
            timestamp: raw.timestamp ?? null,
            acknowledgedAt: raw.acknowledgedAt ?? null,
          };
        }
      } catch { /* no intent recorded yet */ }
      return sendJson(res, 200, { ok: true, queued, lastCommand, intent });
    }
    if (path === '/api/command') {
      if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'POST only' });
      return await handleCommand(req, res);
    }
    if (path.startsWith('/api/')) return sendJson(res, 404, { ok: false, error: 'unknown API route' });
    if (req.method !== 'GET') { res.writeHead(405, { 'Content-Type': 'text/plain' }); return res.end('method not allowed'); }
    return serveStatic(req, res, path);
  } catch (e) {
    return sendJson(res, 500, { ok: false, error: `internal error: ${e.message}` });
  }
});

mkdirSync(PUBLIC_DIR, { recursive: true });

server.listen(PORT, () => {
  const addr = server.address();
  console.log(`LISTENING ${addr.port}`);
  console.log(`museville-bridge on port ${addr.port} | state: ${STATE_PATH} | commands: ${COMMANDS_ENABLED ? 'enabled' : 'DISABLED (MUSEVILLE_OPERATOR_TOKEN unset)'}`);
  if (!COMMANDS_ENABLED) {
    console.warn('WARNING: MUSEVILLE_OPERATOR_TOKEN is not set. Command handling is disabled; read routes still serve.');
  }
});
