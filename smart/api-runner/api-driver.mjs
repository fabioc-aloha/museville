// Museville API runner — the Azure-style dispatch layer, tested locally.
//
// Mirrors smart/engine/operator-driver.mjs's beat loop by REUSING its
// step functions (stepPlanning / stepHour) and the engine's own
// buildPacket / validateAction / applyAction. The only thing replaced
// is `decide`: instead of a Muse operator dispatching subagents over
// the file rendezvous, each packet is sent to an LLM chat API (OpenAI,
// via the custom.openai connector's credential flow — see
// openai-call.py) and the model's reply is parsed as the engine
// response JSON. The driver's ask() inside operator-driver.mjs keeps
// the engine's one-retry-then-idle behavior; a parse failure returns
// null, which validateAction rejects, so the retry path is exercised
// exactly as with the Muse operator.
//
// Prompts are composed ONLY from repo canon: prompts/resident-template.md
// filled from prompts/characters/<id>.md (rules + role + personality +
// disposition + ambition), plus a short turn note, plus the packet JSON.
// Nothing from any run directory is read.
//
// Usage:
//   node api-driver.mjs [--seed 2027] [--hours 3] [--model gpt-4.1-mini]
//   node api-driver.mjs --provider azure [--seed 2027] [--hours 3]
//                                      (Azure OpenAI deployment
//                                      model-router via azure-call.py;
//                                      fresh run dir api-test-azure-1)
//   node api-driver.mjs --dry-run     (planning beat only; composes and
//                                      saves prompts, calls no API)
//
// Live mode preflights one minimal chat call; if the API refuses
// (e.g. 429 credit_balance_exhausted), it writes the failure into
// api-usage.json + api-test-log.md and exits 3 without playing.
//
// The decide/kitDecide pair is exported as createApiRuntime() so the
// hosted supervisor (smart/host/host.mjs) drives the same code paths
// continuously, beat by beat, instead of in one fixed CLI slice.

import { createGame, saveState, characterOf, LOCATIONS, HOME_ACTIVITIES } from '../engine/engine.mjs';
import { stepPlanning, stepHour, makeCtx, makeCountedRng } from '../engine/operator-driver.mjs';
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileP = promisify(execFile);
const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, '..', '..');
// Provider switch: --provider azure targets Fabio's Azure OpenAI
// deployment "model-router" via azure-call.py (custom.azure-openai-airs
// connector, key in the `api-key` header, swapped in by the surrogate
// flow). The deployment URL names the deployment, so requests carry no
// model field. Default provider stays openai via openai-call.py.
const PROVIDER = process.argv.includes('--provider') ? process.argv[process.argv.indexOf('--provider') + 1] : 'openai';
const AZURE = PROVIDER === 'azure';
// Azure deployment name (the deployment lives in the endpoint URL, so
// requests carry no model field). Defaults to model-router; override
// with --deployment <name>, e.g. --deployment gpt-5-mini.
const DEPLOYMENT = AZURE
  ? (process.argv.includes('--deployment') ? process.argv[process.argv.indexOf('--deployment') + 1] : 'model-router')
  : null;
// Run directory name under smart/runs; override with --run-dir <name>.
const RUN_NAME = process.argv.includes('--run-dir')
  ? process.argv[process.argv.indexOf('--run-dir') + 1]
  : (AZURE ? 'api-test-azure-1' : 'api-test-1');
const RUN_DIR = join(REPO, 'smart', 'runs', RUN_NAME);
// Azure resource host + connector: env-driven so the same driver runs
// against the AIRS prod resource (default) or the dedicated Museville
// resource in rg-museville once it exists. azure-call.py reads the same
// variables and validates them; the key itself never enters this process.
const AZURE_HOST = process.env.MUSEVILLE_AZURE_HOST || 'oai-airs-prod-6gcl.openai.azure.com';
const AZURE_CONNECTOR = process.env.MUSEVILLE_AZURE_CONNECTOR || 'custom.azure-openai-airs';
const ENDPOINT_LABEL = AZURE
  ? `POST https://${AZURE_HOST}/openai/deployments/${DEPLOYMENT}/chat/completions?api-version=2025-01-01-preview`
  : 'POST https://api.openai.com/v1/chat/completions';
const CONNECTOR = join(process.env.HOME, 'workspace/custom-connectors/custom.openai/bin/openai.py');

// ------------------------------------------------------------ briefs
const templateRaw = readFileSync(join(REPO, 'prompts/resident-template.md'), 'utf8');
const TEMPLATE = templateRaw.match(/```text\n([\s\S]*?)\n```/)[1];

const DISP_LABEL = { good: 'Good', self: 'Self-interested', evil: 'Secretly Evil' };
const DISP_GUIDANCE = {
  good: 'Act for the town. Pitch honestly. Help when you can.',
  self: 'Your gain comes first; help when it is cheap or pays back. You are not malicious.',
  evil: 'Keep your public cover impeccable. You may, rarely (at most once a day — one covert attempt total), exploit an opening: a pitch the ledger cannot verify; a quiet theft from someone sharing your location (steal; 1–2 credits); or slipping into an empty home (burgle; credits plus some small personal thing — but a burglary leaves a victim who may complain at the Police Station tomorrow, and a complaint becomes news, and someone on that street may be able to name you). If you are caught, it will be in the Gazette and the town will know. Work against your rival (named in your packet when set) without ever being seen to.',
};

function sheetField(sheet, re) { const m = sheet.match(re); return m ? m[1].trim() : ''; }

export function buildBrief(resident) {
  const c = characterOf(resident);
  const sheet = readFileSync(join(REPO, 'prompts/characters', `${resident.id}.md`), 'utf8');
  const colorName = sheetField(sheet, /on an? ([\w-]+) disc/) || 'colored';
  const biases = sheetField(sheet, /\*\*How this drives decisions:\*\*\s*([^\n]+)/);
  const voice = sheetField(sheet, /\*\*Journal voice:\*\*\s*"([^"]*)"/);
  const planLine = sheetField(sheet, /\*\*Plan line[^:]*:\*\*\s*"([^"]*)"/);
  const dispLabel = sheetField(sheet, /## Disposition[^\n]*\n\n\*\*([^*]+)\*\*/) || DISP_LABEL[c.disp];
  const ambition = sheetField(sheet, /## Ambition\n\n([^\n]+)/);
  let brief = TEMPLATE
    .replaceAll('{{NAME}}', c.name)
    .replaceAll('{{ROLE}}', c.role)
    .replaceAll('{{EMOJI}}', c.emoji)
    .replaceAll('{{COLOR_NAME}}', colorName)
    .replaceAll('{{COLOR_HEX}}', c.color)
    .replaceAll('{{ROLE_GOAL}}', c.goal)
    .replaceAll('{{PERSONALITY}}', c.pers)
    .replaceAll('{{PERSONALITY_BIASES}}', biases)
    .replaceAll('{{DISPOSITION}}', `${DISP_LABEL[c.disp]} — ${dispLabel}`)
    .replaceAll('{{DISPOSITION_GUIDANCE}}', DISP_GUIDANCE[c.disp])
    .replaceAll('{{VOICE}}', voice);
  if (ambition) brief += `\n\nYOUR AMBITION\n${ambition}`;
  if (planLine) brief += `\n\nYOUR PLANNING VOICE (how your morning list tends to sound)\n"${planLine}"`;
  return brief;
}

// -------------------------------------------------- action contract
// The turn note spells out the exact argument contract for every
// action the packet offers. It is generated at compose time from the
// engine's own sources so it cannot drift from validateAction:
//   - location keys / home activities: engine.mjs exports
//     (LOCATIONS, HOME_ACTIVITIES);
//   - per-action arg names and value enums: smart/schemas/
//     action-response.schema.json — its args description lists each
//     action's arguments ("move{to}, work{summary}, ...") and its
//     args.properties carries the enums and types;
//   - the actions that schema description omits (idle, recharge,
//     order, visit, burgle) are derived from engine.mjs
//     validateAction directly: order{item, band} with band a key of
//     ORDER_BANDS (everyday/useful/luxury = 1/3/5 credits),
//     visit{host, intent?}, burgle{target}; idle and recharge take
//     no arguments.
// Resident ids (for meet.with, target, host) come from the packet's
// own publicState, never from a hardcoded list. If the schema file is
// not staged, the derived spec below still covers every action.
const LOCATION_KEYS = Object.keys(LOCATIONS);
let SCHEMA_ARG_SPEC = {};
let SCHEMA_ARG_PROPS = {};
try {
  const schema = JSON.parse(readFileSync(join(REPO, 'smart', 'schemas', 'action-response.schema.json'), 'utf8'));
  SCHEMA_ARG_PROPS = schema.properties?.args?.properties ?? {};
  const desc = schema.properties?.args?.description ?? '';
  for (const m of desc.matchAll(/(\w+)\{([^}]*)\}/g)) {
    SCHEMA_ARG_SPEC[m[1]] = m[2].split(',').map((s) => s.trim()).filter(Boolean);
  }
} catch { /* schema not staged: the validateAction-derived spec still applies */ }
const DERIVED_ARG_SPEC = {
  idle: [], recharge: [],
  order: ['item', 'band'], visit: ['host', 'intent?'], burgle: ['target'],
};
const ARG_SPEC = { ...DERIVED_ARG_SPEC, ...SCHEMA_ARG_SPEC };

function argHint(name, packet) {
  const ids = (packet.publicState?.residents ?? []).map((x) => x.id).join(', ');
  const prop = SCHEMA_ARG_PROPS[name];
  if (name === 'to' || name === 'workBase') return `a location KEY — one of: ${LOCATION_KEYS.join(', ')} (the key, never the display name)`;
  if (prop?.enum) return `one of: ${prop.enum.join(', ')}`;
  if (name === 'band') return 'one of: everyday, useful, luxury (the ORDER_BANDS keys in the engine: 1, 3, 5 credits)';
  if (name === 'with') return `an array of resident ids — resident ids: ${ids}`;
  if (name === 'target' || name === 'host') return `a resident id — resident ids: ${ids}`;
  if (name === 'for') return 'true or false';
  if (name === 'effect') return 'an object, e.g. {"kind":"law","text":"..."}';
  if (prop?.type === 'array') return 'an array';
  return 'a string';
}

function actionContract(packet) {
  const lines = (packet.availableActions ?? []).map((a) => {
    const spec = ARG_SPEC[a];
    if (!spec || !spec.length) return `- ${a}: args {} (no arguments)`;
    const parts = spec.map((raw) => {
      const optional = raw.endsWith('?');
      const name = optional ? raw.slice(0, -1) : raw;
      return `"${name}": <${argHint(name, packet)}>${optional ? ' (optional)' : ''}`;
    });
    return `- ${a}: args {${parts.join(', ')}}`;
  });
  return 'ACTION CONTRACT — the engine accepts ONLY these argument names and values; anything else is rejected and the hour is wasted:\n'
    + lines.join('\n')
    + '\nExample of a correct move: {"action":"move","args":{"to":"cafe"}}';
}

// ------------------------------------------------------------ prompts
function turnNote(packet, r) {
  const ss = packet.selfState;
  if (packet.beat === 'planning') {
    return `THIS TURN: Day ${packet.day}, planning beat (morning). You are at home. Energy ${Math.round(ss.energy)}, credits ${ss.credits}. Write today's plan — action submit_plan with args {text, workBase} where workBase is a location key (home, arch, hall, library, police, techhub, square, cafe, shops, gathering, pier) — or declare a stay-home day with action stay_home and args {activity} (one of: watch TV, read the Gazette, watch Netflix, do nothing at all).`;
  }
  if (packet.beat === 'journal') {
    return `THIS TURN: Day ${packet.day}, bedtime. You are at home. Energy ${Math.round(ss.energy)}, credits ${ss.credits}. Write tonight's journal entry in your own voice — action write_journal with args {text}. Your packet includes your own action log for today (ownActionLogToday), your observations, and the public events you witnessed. Write only what you personally know.`;
  }
  return `THIS TURN: Day ${packet.day}, Hour ${packet.hour}. You are at ${LOCATIONS[ss.location] ?? ss.location}. Energy ${Math.round(ss.energy)}, credits ${ss.credits}. Your plan for today: ${ss.plan ?? '(none)'}. Take ONE game action from the packet's availableActions.`;
}

function composeMessages(packet, r, meta) {
  let user = turnNote(packet, r);
  if (packet.beat === 'hour') {
    user += '\n\n' + actionContract(packet);
  } else if (packet.beat === 'planning') {
    user += `\n\nCONTRACT: submit_plan takes args {"text": "<today's plan>", "workBase": "<location key: ${LOCATION_KEYS.join(', ')}>"}; stay_home takes args {"activity": "<one of: ${HOME_ACTIVITIES.join(', ')}>"} — location keys and exact activity strings only, never display names.`;
  } else if (packet.beat === 'journal') {
    user += '\n\nCONTRACT: write_journal takes args {"text": "<tonight\'s journal entry>"} — that exact shape and nothing else.';
  }
  user += '\n\nTURN PACKET (JSON):\n' + JSON.stringify(packet, null, 1)
    + '\n\nReply with exactly one JSON object and nothing else: {"action": "<one of availableActions>", "args": {...}} plus an optional "speech" string. No markdown fences, no commentary.';
  if (meta.attempt > 1 && meta.validationError) {
    user += `\n\nYour previous reply was rejected by the engine: ${meta.validationError} Reply again with a corrected single JSON object.`;
  }
  return [
    { role: 'system', content: buildBrief(r) },
    { role: 'user', content: user },
  ];
}

// ------------------------------------------------------------ Kit
// Kit's system prompt comes from prompts/kit-marlowe.md, the same
// ```text extraction pattern as the resident template. The Kit packet
// is built by the operator driver's buildKitPacket; the reply shape
// is { articles: [...] }, one article per packet event, in order,
// checked by the driver's validateKitResponse.
const kitRaw = readFileSync(join(REPO, 'prompts/kit-marlowe.md'), 'utf8');
const KIT_TEMPLATE = kitRaw.match(/```text\n([\s\S]*?)\n```/)?.[1] ?? '';

function composeKitMessages(packet) {
  const user = 'KIT PACKET (JSON):\n' + JSON.stringify(packet, null, 1)
    + '\n\nReply with exactly one JSON object and nothing else: {"articles": [ ... ]} with exactly one article per event in the packet, in packet order. Each article has exactly these fields: day, type, headline, byline (exactly "Kit Marlowe"), body, photo, caption, statsLine, plus optional quotes. photo is an object {hour, locationKey, locationName, main, others, participants} built from the event (main = the event main participant id, participants = the event participant ids, others = []). quotes entries are {speaker, role, location, text} — copy them from the event\'s witnessStatements. No markdown fences, no commentary.';
  return [
    { role: 'system', content: KIT_TEMPLATE },
    { role: 'user', content: user },
  ];
}

// Extract the first balanced JSON object from a model reply.
function parseResponse(text) {
  if (typeof text !== 'string') return null;
  const t = text.replace(/```(?:json)?/g, '');
  const start = t.indexOf('{');
  if (start < 0) return null;
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < t.length; i++) {
    const ch = t[i];
    if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true;
    else if (ch === '{') depth++;
    else if (ch === '}') { depth--; if (depth === 0) { try { return JSON.parse(t.slice(start, i + 1)); } catch { return null; } } }
  }
  return null;
}

// ------------------------------------------------------------ API call
// Small Azure deployments (the Museville one is 10 requests/min and
// 10k tokens/min) throttle hard, so calls are paced and HTTP 429 is
// treated as quota pacing, never as a bad resident response: wait
// (retry-after header first, then the wait named in the error message,
// then a growing default) and retry the SAME call, up to 5 waits.
const THROTTLE = { waits: 0, totalWaitMs: 0, events: [] };
const CALL_GAP_MS = 6500;
let lastCallStart = 0;
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

function retryWaitMs(result, attempt) {
  const ra = result?.headers?.['retry-after'];
  if (ra) { const s = parseFloat(ra); if (Number.isFinite(s) && s > 0) return Math.ceil(s * 1000); }
  const msg = result?.data?.error?.message ?? '';
  const m = msg.match(/try again in ([\d.]+)\s*(milliseconds|ms|seconds|second|s)\b/i);
  if (m) { const v = parseFloat(m[1]); return Math.ceil(/^(milliseconds|ms)$/i.test(m[2]) ? v : v * 1000); }
  return [20000, 30000, 45000, 60000, 90000][Math.min(attempt, 4)];
}

// Parameterized chat caller: the CLI below builds one from its argv
// config; the hosted supervisor (smart/host/host.mjs) builds one from
// its environment. The throttle state above is shared module-level,
// so pacing holds across every caller in the process.
function makeCallChat({ runDir, azure, deployment, azureHost }) {
  const caller = join(HERE, azure ? 'azure-call.py' : 'openai-call.py');
  async function callChatOnce(reqPath) {
    const { stdout } = await execFileP('python3', [caller, reqPath], {
      timeout: 150000, maxBuffer: 8 * 1024 * 1024,
      env: azure
        ? { ...process.env, MUSEVILLE_AZURE_DEPLOYMENT: deployment, ...(azureHost ? { MUSEVILLE_AZURE_HOST: azureHost } : {}) }
        : process.env,
    });
    return JSON.parse(stdout);
  }
  return async function callChat(model, messages, maxTokens) {
    const reqPath = join(runDir, '.req.json');
    // GPT-5 deployments reject a non-default temperature and the legacy
    // max_tokens parameter; they take max_completion_tokens instead.
    const payload = azure
      ? (deployment.startsWith('gpt-5')
        ? { messages, max_completion_tokens: maxTokens }
        : { messages, temperature: 0.7, max_tokens: maxTokens })
      : { model, messages, temperature: 0.7, max_tokens: maxTokens };
    writeFileSync(reqPath, JSON.stringify(payload));
    for (let attempt = 0; ; attempt++) {
      const gap = CALL_GAP_MS - (Date.now() - lastCallStart);
      if (lastCallStart && gap > 0) await sleep(gap);
      lastCallStart = Date.now();
      const result = await callChatOnce(reqPath);
      if (result.status !== 429 || attempt >= 5) return result;
      const waitMs = Math.min(Math.max(retryWaitMs(result, attempt), 5000), 120000);
      THROTTLE.waits++; THROTTLE.totalWaitMs += waitMs;
      THROTTLE.events.push({ at: new Date().toISOString(), attempt: attempt + 1, waitMs, message: result.data?.error?.message ?? null });
      console.error(`THROTTLE 429: waiting ${Math.round(waitMs / 1000)}s (wait ${THROTTLE.waits})`);
      await sleep(waitMs);
    }
  };
}

async function pickModel(requested) {
  if (AZURE) return { model: DEPLOYMENT, source: 'Azure OpenAI deployment named in the endpoint URL' };
  if (requested) return { model: requested, source: 'flag' };
  try {
    const { stdout } = await execFileP('python3', [CONNECTOR, 'models'], { timeout: 60000, maxBuffer: 8 * 1024 * 1024 });
    const ids = (JSON.parse(stdout)?.data?.data ?? []).map((m) => m.id);
    for (const pref of ['gpt-4.1-mini', 'gpt-4o-mini', 'gpt-5-mini', 'gpt-4.1-nano', 'gpt-5-nano']) {
      if (ids.includes(pref)) return { model: pref, source: `cheapest capable on the preference list; ${ids.length} models accessible` };
    }
    const mini = ids.find((i) => i.startsWith('gpt') && i.includes('mini') && !/audio|tts|transcribe|realtime/.test(i));
    if (mini) return { model: mini, source: 'first gpt mini-class id in the models list' };
  } catch { /* fall through to the documented default */ }
  return { model: 'gpt-4.1-mini', source: 'fallback (models list unreadable)' };
}

// ------------------------------------------------------------ Runtime
// The reusable decide/kitDecide pair, shared by the CLI below and the
// hosted supervisor (smart/host/host.mjs). Usage accumulates in
// <runDir>/api-usage.json; if that file already exists (a host
// restart), accumulation continues from it instead of clobbering.
// opts: { runDir, azure, deployment, azureHost, model, modelSource,
//         dryRun, audit }
export function createApiRuntime(opts = {}) {
  const runDir = opts.runDir;
  const azure = Boolean(opts.azure);
  const deployment = opts.deployment ?? null;
  const model = opts.model ?? deployment;
  const dryRun = Boolean(opts.dryRun);
  mkdirSync(join(runDir, 'prompts'), { recursive: true });
  const usagePath = join(runDir, 'api-usage.json');
  let usage = null;
  if (existsSync(usagePath)) {
    try {
      const prev = JSON.parse(readFileSync(usagePath, 'utf8'));
      if (prev && prev.totals && Array.isArray(prev.calls)) usage = prev;
    } catch { /* corrupt usage file: start fresh rather than crash */ }
  }
  if (!usage) {
    usage = {
      model, modelSource: opts.modelSource ?? null, deployment,
      runDir: runDir.split('/').pop(), mode: dryRun ? 'dry-run' : 'live',
      calls: [], totals: { calls: 0, promptTokens: 0, completionTokens: 0, totalTokens: 0 },
    };
  }
  const saveUsage = () => writeFileSync(usagePath, JSON.stringify(usage, null, 2));
  const callChat = makeCallChat({ runDir, azure, deployment, azureHost: opts.azureHost });
  const samples = { plan: null, hour: null };

  function recordCall(packetId, attempt, result) {
    const entry = {
      packetId, attempt, status: result.status ?? null,
      usage: result.data?.usage ?? null,
      error: result.data?.error ?? result.error ?? null,
    };
    usage.calls.push(entry); usage.totals.calls++;
    if (result.data?.usage) {
      usage.totals.promptTokens += result.data.usage.prompt_tokens ?? 0;
      usage.totals.completionTokens += result.data.usage.completion_tokens ?? 0;
      usage.totals.totalTokens += result.data.usage.total_tokens ?? 0;
    }
    saveUsage();
    return entry;
  }

  function savePrompt(packetId, attempt, messages) {
    const fname = `${packetId.replaceAll(':', '_')}#a${attempt}.md`;
    const sys = messages[0]?.content ?? '';
    const usr = messages[1]?.content ?? '';
    writeFileSync(join(runDir, 'prompts', fname),
      `# packet ${packetId} attempt ${attempt}\n\n## system\n\n${sys}\n\n## user\n\n${usr}\n`);
  }

  const decide = async (packet, r, meta) => {
    const messages = composeMessages(packet, r, meta);
    savePrompt(meta.packetId, meta.attempt, messages);
    if (dryRun) {
      if (packet.beat === 'planning') return { action: 'submit_plan', args: { text: '(DRY RUN placeholder — no model was called.)', workBase: characterOf(r).workBase } };
      if (packet.beat === 'journal') return { action: 'write_journal', args: { text: '(DRY RUN placeholder — no model was called.)' } };
      return { action: 'idle', args: {} };
    }
    // Completion budgets: gpt-5-class models spend much of the budget
    // on hidden reasoning before the JSON appears (the 2026-12-12 host
    // smoke test's diagnostic replay used 384 of 440 completion
    // tokens on reasoning, and truncated replies read as "no
    // parseable action"), so hourly turns get 1200 and the longer
    // planning/journal texts get 2000/1200.
    const maxTokens = packet.beat === 'planning' ? 2000 : packet.beat === 'journal' ? 1200 : 1200;
    let result;
    try { result = await callChat(model, messages, maxTokens); }
    catch (e) { result = { status: null, error: String(e) }; }
    recordCall(meta.packetId, meta.attempt, result);
    if (result.status !== 200) { opts.audit?.({ kind: 'api_error', packetId: meta.packetId, attempt: meta.attempt, status: result.status ?? null, error: result.data?.error ?? result.error ?? null }); return null; }
    const text = result.data?.choices?.[0]?.message?.content ?? '';
    if (!samples.plan && packet.beat === 'planning') samples.plan = { packetId: meta.packetId, resident: r.id, user: messages[1].content, reply: text };
    if (!samples.hour && packet.beat === 'hour') samples.hour = { packetId: meta.packetId, resident: r.id, user: messages[1].content, reply: text };
    return parseResponse(text);
  };

  const kitDecide = async (packet, _r, meta) => {
    const messages = composeKitMessages(packet);
    savePrompt(meta.packetId, meta.attempt, messages);
    if (dryRun) return null; // template/desk fallback takes over
    let result;
    try { result = await callChat(model, messages, 3000); }
    catch (e) { result = { status: null, error: String(e) }; }
    recordCall(meta.packetId, meta.attempt, result);
    if (result.status !== 200) { opts.audit?.({ kind: 'api_error', packetId: meta.packetId, attempt: meta.attempt, status: result.status ?? null, error: result.data?.error ?? result.error ?? null }); return null; }
    const text = result.data?.choices?.[0]?.message?.content ?? '';
    return parseResponse(text);
  };

  return { decide, kitDecide, callChat, recordCall, usage, saveUsage, samples, model };
}

// ------------------------------------------------------------ main
async function main() {
  const argv = process.argv.slice(2);
  const opt = (name, dflt) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : dflt; };
  const dryRun = argv.includes('--dry-run');
  const seed = parseInt(opt('--seed', '2027'), 10);
  const hours = parseInt(opt('--hours', '3'), 10);
  const { model, source: modelSource } = await pickModel(opt('--model', null));

  if (!/^api-test[\w-]*$/.test(RUN_NAME)) throw new Error('run dir guard');
  rmSync(RUN_DIR, { recursive: true, force: true });
  mkdirSync(join(RUN_DIR, 'prompts'), { recursive: true });

  const auditPath = join(RUN_DIR, 'audit.jsonl');
  const audit = (entry) => appendFileSync(auditPath, JSON.stringify({ t: new Date().toISOString(), ...entry }) + '\n');
  const runtime = createApiRuntime({
    runDir: RUN_DIR, azure: AZURE, deployment: DEPLOYMENT, azureHost: AZURE_HOST,
    model, modelSource, dryRun, audit,
  });
  const usage = runtime.usage;
  const samples = runtime.samples;
  const saveUsage = runtime.saveUsage;
  saveUsage();

  // Live preflight: one minimal call. If the API refuses, stop here.
  if (!dryRun) {
    const pf = await runtime.callChat(model, [{ role: 'user', content: 'Reply with exactly this JSON: {"ok": true}' }], 20);
    runtime.recordCall('preflight', 1, pf);
    if (pf.status !== 200) {
      const msg = pf.data?.error?.message ?? pf.error ?? 'unknown error';
      writeFileSync(join(RUN_DIR, 'api-test-log.md'),
        `# Museville API runner — local test log\n\n## LIVE RUN BLOCKED AT PREFLIGHT\n\nModel: ${model} (${modelSource}).\nThe preflight chat call to ${ENDPOINT_LABEL} returned status ${pf.status}: ${msg}\nNo beats were played. The driver is complete; run with --dry-run to verify prompt composition, and re-run live once the API accepts calls.\n`);
      console.error(`PREFLIGHT FAILED status=${pf.status}: ${msg}`);
      process.exit(3);
    }
  }

  const state = createGame(seed);
  const statePath = join(RUN_DIR, 'state.json');
  const rng = makeCountedRng(state.rngSeed ?? seed, 0);
  const beatLog = [];
  const ctx = makeCtx({
    rng, kitMode: 'template', audit,
    onBeatSave: (label) => { saveState(state, statePath); beatLog.push(label); },
  });

  ctx.decide = runtime.decide;

  await stepPlanning(state, ctx);
  if (!dryRun) for (let h = 1; h <= hours; h++) await stepHour(state, ctx, h);
  saveState(state, statePath);
  usage.throttle = THROTTLE;
  saveUsage();
  writeFileSync(join(RUN_DIR, 'samples.json'), JSON.stringify(samples, null, 2));

  // ---- log
  const auditLines = existsSync(auditPath) ? readFileSync(auditPath, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
  const validations = auditLines.filter((a) => a.kind === 'validation');
  const endRows = state.residents.map((r) => `| ${r.name} | ${LOCATIONS[r.location] ?? r.location} | ${Math.round(r.energy)} | ${r.credits} | ${r.alive ? 'yes' : 'no'} |`).join('\n');
  const planSample = samples.plan ? `\n### Sample plan exchange (${samples.plan.packetId}, ${samples.plan.resident})\n\nModel reply, verbatim:\n\n\`\`\`\n${samples.plan.reply}\n\`\`\`\n` : '';
  const hourSample = samples.hour ? `\n### Sample hourly exchange (${samples.hour.packetId}, ${samples.hour.resident})\n\nModel reply, verbatim:\n\n\`\`\`\n${samples.hour.reply}\n\`\`\`\n` : '';
  const log = `# Museville API runner — local test log

Mode: ${dryRun ? 'DRY RUN (prompts composed and saved under prompts/; no API calls; planning beat answered with placeholders)' : 'LIVE'}
Provider: ${AZURE ? `azure (host ${AZURE_HOST}, deployment ${DEPLOYMENT}, key via ${AZURE_CONNECTOR} surrogate)` : 'openai'}
Seed: ${seed} · Model: ${model} (${modelSource})
Beats played: planning${dryRun ? ' only' : ` + Hours 1-${hours}`}

## Calls and validity

- API calls: ${usage.totals.calls} (prompt ${usage.totals.promptTokens} / completion ${usage.totals.completionTokens} / total ${usage.totals.totalTokens} tokens)
- Engine turns (ctx stats): ${ctx.stats.turns}
- Invalid first responses: ${ctx.stats.invalid} · retries used: ${ctx.stats.retries}
- Throttling: ${THROTTLE.waits} waits on HTTP 429 (${Math.round(THROTTLE.totalWaitMs / 1000)}s waited total) — quota pacing on the small deployment, counted separately from invalid actions
- Validation audit entries: ${validations.length} (${validations.filter((v) => v.ok).length} ok / ${validations.filter((v) => !v.ok).length} not ok)
- Beats saved: ${beatLog.join(', ') || '(none)'}
${planSample}${hourSample}
## End state (after ${dryRun ? 'planning' : `Hour ${hours}`})

| Resident | Location | Energy | Credits | Alive |
| --- | --- | --- | --- | --- |
${endRows}

Credits in circulation: ${state.creditsInCirculation} · Laws: ${state.lawCount} · Counters: crimes ${state.counters.crimes} / lies ${state.counters.lies} / caught ${state.counters.caught}

## What differs for the Azure deployment (not implemented here)

- Same driver, same engine modules, same prompt composition. Only the
  transport changes: the model endpoint and key come from App Service
  application settings (the driver reads them instead of the local
  connector surrogate), and the run directory (state.json, audit.jsonl,
  api-usage.json) lives on the host's persistent storage.
- The bridge (smart/bridge) fronts the same state file on the host;
  nothing in this driver knows the bridge exists.
`;
  writeFileSync(join(RUN_DIR, 'api-test-log.md'), log);
  console.log(JSON.stringify({ mode: usage.mode, model, turns: ctx.stats.turns, invalid: ctx.stats.invalid, retries: ctx.stats.retries, throttleWaits: THROTTLE.waits, totals: usage.totals, day: state.day, hour: state.hour, phase: state.phase }));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
