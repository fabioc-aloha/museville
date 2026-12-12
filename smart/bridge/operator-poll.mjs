// operator-poll.mjs — the operator-side queue poller for the Museville bridge.
//
// The bridge server never executes game actions; it only appends accepted
// commands to commands.jsonl. This poller is the operator-side counterpart:
// it reads new commands past a persisted byte offset, acknowledges each one
// in acks.jsonl, and records the latest operator intent in
// operator-intent.json.
//
// It NEVER executes game actions, NEVER touches the run directory, and
// NEVER deletes or rewrites commands. In particular, a `reset` command is
// recorded as intent ("reset-requested") for a human/operator decision —
// this script does not reset anything.
//
// Usage:
//   node operator-poll.mjs              # one pass, then exit
//   node operator-poll.mjs --watch      # keep polling (default 5s interval)
//   node operator-poll.mjs --watch --interval 2000
//
// Env:
//   MUSEVILLE_COMMANDS   command queue file   (default ./commands.jsonl)
//   MUSEVILLE_POLL_STATE poll offset file     (default ./poll-state.json)
//   MUSEVILLE_ACKS       acknowledgements     (default ./acks.jsonl)
//   MUSEVILLE_INTENT     intent file          (default ./operator-intent.json)

import {
  readFileSync, existsSync, appendFileSync, writeFileSync, statSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const BRIDGE_DIR = dirname(fileURLToPath(import.meta.url));

const COMMANDS_PATH = resolve(process.env.MUSEVILLE_COMMANDS || join(BRIDGE_DIR, 'commands.jsonl'));
const POLL_STATE_PATH = resolve(process.env.MUSEVILLE_POLL_STATE || join(BRIDGE_DIR, 'poll-state.json'));
const ACKS_PATH = resolve(process.env.MUSEVILLE_ACKS || join(BRIDGE_DIR, 'acks.jsonl'));
const INTENT_PATH = resolve(process.env.MUSEVILLE_INTENT || join(BRIDGE_DIR, 'operator-intent.json'));

const INTENT_MODE = { run: 'running', pause: 'paused', reset: 'reset-requested' };

function nowIso() { return new Date().toISOString(); }

function loadOffset() {
  try {
    const s = JSON.parse(readFileSync(POLL_STATE_PATH, 'utf8'));
    if (typeof s.offset === 'number' && s.offset >= 0) return s.offset;
  } catch { /* missing or corrupt state: start from the beginning */ }
  return 0;
}

function saveOffset(offset) {
  writeFileSync(POLL_STATE_PATH, JSON.stringify({ offset, updatedAt: nowIso() }, null, 2) + '\n');
}

// One polling pass. Returns { processed, skipped, offset }.
export function pollOnce() {
  let offset = loadOffset();
  if (!existsSync(COMMANDS_PATH)) {
    return { processed: 0, skipped: 0, offset };
  }
  const size = statSync(COMMANDS_PATH).size;
  if (size < offset) offset = 0; // queue file was replaced/truncated: re-read from the start
  if (size === offset) return { processed: 0, skipped: 0, offset };

  const buf = readFileSync(COMMANDS_PATH);
  const chunk = buf.subarray(offset).toString('utf8');
  const lastNl = chunk.lastIndexOf('\n');
  if (lastNl === -1) return { processed: 0, skipped: 0, offset }; // no complete line yet

  const complete = chunk.slice(0, lastNl + 1);
  const lines = complete.split('\n').filter((l) => l.trim().length > 0);
  let processed = 0;
  let skipped = 0;
  let lastIntent = null;

  for (const line of lines) {
    let entry;
    try { entry = JSON.parse(line); } catch { skipped += 1; continue; }
    if (!entry || typeof entry.command !== 'string' || !(entry.command in INTENT_MODE)) {
      skipped += 1; continue;
    }
    const ack = {
      time: nowIso(),
      command: entry.command,
      nonce: entry.nonce ?? null,
      id: entry.nonce ?? null,
      commandTime: entry.time ?? null,
      sourceIp: entry.sourceIp ?? null,
    };
    appendFileSync(ACKS_PATH, JSON.stringify(ack) + '\n');
    lastIntent = {
      mode: INTENT_MODE[entry.command],
      command: entry.command,
      nonce: entry.nonce ?? null,
      id: entry.nonce ?? null,
      commandTime: entry.time ?? null,
      timestamp: ack.time,
      acknowledgedAt: ack.time,
    };
    processed += 1;
  }

  if (lastIntent) writeFileSync(INTENT_PATH, JSON.stringify(lastIntent, null, 2) + '\n');
  offset += Buffer.byteLength(complete, 'utf8');
  saveOffset(offset);
  return { processed, skipped, offset };
}

function main() {
  const args = process.argv.slice(2);
  const watch = args.includes('--watch');
  const ivIdx = args.indexOf('--interval');
  const intervalMs = ivIdx >= 0 ? Math.max(250, Number(args[ivIdx + 1]) || 5000) : 5000;

  const pass = () => {
    try {
      const r = pollOnce();
      console.log(`POLL processed=${r.processed} skipped=${r.skipped} offset=${r.offset}`);
    } catch (e) {
      console.error(`POLL error: ${e.message}`);
      if (!watch) process.exitCode = 1;
    }
  };

  pass();
  if (watch) {
    console.log(`operator-poll watching ${COMMANDS_PATH} every ${intervalMs}ms`);
    setInterval(pass, intervalMs);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
