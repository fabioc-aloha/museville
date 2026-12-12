// Fake operator for the live-mode proof — plays the external Muse
// operator's role mechanically, through the file rendezvous only.
//
// It watches <run-dir>/outbox/packet.json; for each new
// (packetId, attempt) it writes { packetId, response } to
// <run-dir>/inbox/response.json. Resident turns are answered by the
// engine's scripted adapter (fed a shim resident built from the
// packet — all it reads is id/energy/credits). Kit packets are
// answered with mechanically built articles, one per event, so the
// proof can verify the Kit seam end to end.
//
// Sabotage, on purpose: the FIRST hour-beat packet it sees is
// answered (attempt 1 only) with an unknown action, to prove the
// driver's validation + one-retry path over the files.
//
// Usage: node fake-operator.mjs <run-dir> [--seed N]
import { makeScriptedDecide, makeRng } from './engine.mjs';
import { existsSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';

const runDir = process.argv[2];
const seedArg = process.argv.indexOf('--seed');
const seed = seedArg >= 0 ? parseInt(process.argv[seedArg + 1], 10) : 999;
if (!runDir) { console.error('usage: node fake-operator.mjs <run-dir> [--seed N]'); process.exit(2); }
const outboxPath = join(runDir, 'outbox', 'packet.json');
const inboxPath = join(runDir, 'inbox', 'response.json');
const rng = makeRng(seed);
const scripted = makeScriptedDecide(rng);
const handled = new Set();
let sabotaged = false;
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

function writeResponse(packetId, response) {
  const tmp = `${inboxPath}.tmp`;
  writeFileSync(tmp, JSON.stringify({ packetId, response }, null, 2));
  renameSync(tmp, inboxPath);
}

function kitArticles(packet) {
  const ctxLine = `${packet.townContext.alive}/10 alive · ${packet.townContext.creditsInCirculation} credits in circulation · ${packet.townContext.lawsPassed} laws passed`;
  return {
    articles: packet.events.map((ev) => ({
      day: packet.day,
      type: ev.type,
      headline: `Kit's Corner: ${ev.type} at ${ev.locationName}`,
      byline: 'Kit Marlowe',
      body: ev.witnessStatements?.[0]?.text ?? `It happened at ${ev.locationName}, Hour ${ev.hour ?? '—'}.`,
      photo: {
        hour: ev.hour ?? null,
        locationKey: ev.locationKey,
        locationName: ev.locationName,
        main: ev.main?.id ?? null,
        others: [],
        participants: (ev.participants ?? []).map((p) => p?.id ?? p),
        from: ev.facts?.from ?? null,
      },
      caption: `Hour ${ev.hour ?? '—'}, ${ev.locationName}.`,
      quotes: ev.witnessStatements ?? [],
      statsLine: ctxLine,
    })),
  };
}

const deadline = Date.now() + 10 * 60 * 1000;
while (Date.now() < deadline) {
  if (existsSync(outboxPath)) {
    let env = null;
    try { env = JSON.parse(readFileSync(outboxPath, 'utf8')); } catch { env = null; }
    if (env && env.packetId) {
      const key = `${env.packetId}#${env.attempt}`;
      if (!handled.has(key)) {
        handled.add(key);
        if (env.beat === 'kit') {
          writeResponse(env.packetId, kitArticles(env.packet));
        } else if (env.beat === 'hour' && !sabotaged && env.attempt === 1) {
          sabotaged = true;
          writeResponse(env.packetId, { action: 'teleport', args: { to: 'moon' } });
        } else {
          const p = env.packet;
          const shim = { id: p.self.id, energy: p.selfState.energy, credits: p.selfState.credits };
          writeResponse(env.packetId, await scripted(p, shim));
        }
      }
    }
  }
  await sleep(25);
}
