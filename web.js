// web.js — Max: complete server with llama.cpp backend
import http from 'node:http';
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, statSync, createReadStream, accessSync, unlinkSync, constants as fsConstants } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Agent } from './agent.js';
import { SessionStore } from './sessions.js';
import { UserProfile } from './user-memory.js';
const MAX_SEND_BODY_BYTES = 6 * 1024 * 1024; // ~6 MB text-send cap (Max is text-only)

const __dirname = fileURLToPath(new URL('.', import.meta.url));

let config;
try {
  config = JSON.parse(readFileSync(join(__dirname, 'config.json'), 'utf8'));
} catch {
  console.error('No config.json found.');
  process.exit(1);
}

let backend = null;

async function getBackend() {
  if (!backend) {
    try {
      const module = await import('./llama-backend.js');
      backend = new module.LlamaBackend(config, { dataDir: DATA_DIR, modelsDir: join(DATA_DIR, 'models') });
    } catch (err) {
      console.error('[web] Failed to load llama-backend:', err.message);
    }
  }
  return backend;
}

function parseArgs() {
  const args = process.argv.slice(2);
  let port = Number(process.env.WEB_PORT) || 8793; // match the launchers + README (8793, not ismini's 8787)
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--port' && args[i + 1]) {
      const val = Number(args[++i]);
      if (val < 1 || val > 65535) throw new Error(`Invalid port: ${val}`);
      port = val;
    } else if (/^\d+$/.test(args[i])) {
      const val = Number(args[i]);
      if (val < 1 || val > 65535) throw new Error(`Invalid port: ${val}`);
      port = val;
    }
  }
  return port;
}

const PORT = parseArgs();
const HOST = '127.0.0.1';

class WebUI {
  constructor(broadcast) { this.broadcast = broadcast; }
  showWarning(text) { this.broadcast({ type: 'warn', text: String(text) }); }
  showError(text) { this.broadcast({ type: 'error', text: String(text) }); }
  showModelMessage(text) { this.broadcast({ type: 'model', text: String(text) }); }
  showToolOutput(name, result) { this.broadcast({ type: 'tool', name: String(name), result: String(result) }); }
  _c(color, text) { return text; }
}

const clients = new Set();
const broadcast = (evt) => {
  const payload = `data: ${JSON.stringify(evt)}\n\n`;
  for (const res of clients) {
    try {
      if (res.writableLength > 1024 * 1024) { res.destroy(); clients.delete(res); continue; }
      const ok = res.write(payload);
      if (!ok) res.once('drain', () => {});
    } catch { clients.delete(res); }
  }
};

// Max is a resident tray companion: the server must stay alive while the tray lives.
// MAX_NO_AUTOEXIT=1 (set by the `max` launcher) keeps it resident.
const AUTO_EXIT = process.env.MAX_NO_AUTOEXIT !== '1';
const SHUTDOWN_GRACE_MS = 5000;
let shutdownTimer = null;

function cancelShutdown() {
  if (shutdownTimer) { clearTimeout(shutdownTimer); shutdownTimer = null; console.log('client returned — staying alive'); }
}

let busy = false; // true while Max is mid-turn — also blocks the auto-exit below

function scheduleShutdown(reason) {
  if (!AUTO_EXIT || shutdownTimer || clients.size > 0) return;
  if (busy) return;
  console.log(`last client gone (${reason}) — exiting in ${SHUTDOWN_GRACE_MS / 1000}s`);
  shutdownTimer = setTimeout(async () => {
    shutdownTimer = null;
    if (busy) return;
    console.log('no clients — shutting down');
    const b = await getBackend();
    if (b) await b.stop();
    for (const res of clients) { try { res.end(); } catch {} }
    process.exit(0);
  }, SHUTDOWN_GRACE_MS);
}

function resolveDataDir() {
  const candidates = [];
  // Max's own home first (set by the `max` launcher), then ~/max.
  if (process.env.MAX_HOME) candidates.push(process.env.MAX_HOME);
  try { candidates.push(join(homedir(), 'max')); } catch {}
  candidates.push(__dirname);
  for (const dir of candidates) {
    try {
      mkdirSync(dir, { recursive: true });
      if (existsSync(join(dir, 'sessions.json'))) return dir;
      accessSync(dir, fsConstants.W_OK);
      return dir;
    } catch {}
  }
  return __dirname;
}

const DATA_DIR = resolveDataDir();

if (DATA_DIR !== __dirname && existsSync(join(__dirname, 'sessions.json'))) {
  try { renameSync(join(__dirname, 'sessions.json'), join(DATA_DIR, 'sessions.json')); } catch {}
}

const LOG_FILE = join(DATA_DIR, 'max.log');
try {
  const stats = statSync(LOG_FILE);
  if (stats.size > 10 * 1024 * 1024) renameSync(LOG_FILE, LOG_FILE + '.old');
} catch {}

const ui = new WebUI(broadcast);
const sessions = new SessionStore(DATA_DIR);
// Max's durable, human-readable profile of the user (memory.md). Survives a
// session reset; read at the start of every session so Max "knows" them.
const userProfile = new UserProfile(DATA_DIR);

function isDisplayableMessage(m) {
  if (!m || typeof m !== 'object') return false;
  if (!['user', 'assistant', 'tool'].includes(m.role)) return false;
  if (m.internal === true) return false;
  return true;
}

function visibleMessages(messages) {
  return Array.isArray(messages) ? messages.filter(isDisplayableMessage) : [];
}

function getAgentConfig() {
  return { baseUrl: `http://localhost:${config.llamaCpp?.port || 8080}`, apiKey: '' };
}

// Max's character lives in system-prompt.md (app code, replaced on every install —
// same pattern as ismini). Read it from the file; fall back to a minimal default
// if the file is missing so Max still boots.
function resolveSystemPrompt() {
  try {
    const content = readFileSync(join(__dirname, 'system-prompt.md'), 'utf8').trim();
    if (content) return content;
  } catch {}
  return 'You are Max, a warm, gentle, 100% local AI companion.';
}

const agentConfig = getAgentConfig();
const agent = new Agent({
  baseUrl: agentConfig.baseUrl,
  apiKey: agentConfig.apiKey,
  modelId: '',
  systemPrompt: resolveSystemPrompt() + userProfile.toSystemPromptBlock(),
  timeoutSeconds: config.agent?.timeoutSeconds || 3600,
  contextWindow: config.agent?.contextWindow || 16384,
  temperature: config.agent?.temperature,
  maxTurns: config.agent?.maxTurns,
  maxTokens: config.agent?.maxTokens,
  enabledTools: config.tools?.enabled || ['read', 'web_search', 'web_fetch', 'memory_note'],
  userProfile,
  ui: ui,
});

async function detectModel() {
  try {
    const r = await fetch(`http://localhost:${config.llamaCpp?.port || 8080}/v1/models`, { signal: AbortSignal.timeout(3000) });
    const j = await r.json();
    return j?.data?.[0]?.id || null;
  } catch { return null; }
}

async function detectLoadedModel() {
  try {
    const resp = await fetch(`http://localhost:${config.llamaCpp?.port || 8080}/v1/models`, { signal: AbortSignal.timeout(3000) });
    if (!resp.ok) return null;
    const data = await resp.json();
    const m = (data.data || [])[0];
    if (!m) return null;
    // The context is whatever the user set in config (manual, no auto-detection).
    const ctx = config.llamaCpp?.context || 16384;
    return { id: m.id, context: ctx, tools: true };
  } catch { return null; }
}

function applyLoadedModel(agent, det, cfg) {
  const ctx = det?.context || cfg.agent?.contextWindow || 16384;
  const cfgMax = cfg.agent?.maxTokens || 8192;
  const max = Math.max(256, Math.min(cfgMax, ctx - 1024));
  agent.contextWindow = ctx;
  agent.maxTokens = max;
  agent.loadedModel = det;
  if (det?.id) agent.modelId = det.id;
  return { ctx, max };
}

try {
  const det = await detectLoadedModel();
  if (det) { applyLoadedModel(agent, det, config); console.log(`model → ${det.id}`); }
} catch {}

const rawActiveSession = sessions.getActive();
const activeMessages = visibleMessages(rawActiveSession?.messages || []);
if (rawActiveSession) {
  agent.loadMessages(activeMessages);
  sessions.saveActive(activeMessages);
  console.log(`session → restored (${activeMessages.length} messages)`);
} else {
  sessions.create();
  console.log('session → new');
}

async function runTurn(text) {
  busy = true;
  try {
    const det = await detectLoadedModel();
    const prevId = agent.loadedModel?.id;
    applyLoadedModel(agent, det, config);
    if (det && det.id !== prevId) broadcast({ type: 'modelSwitch', id: det.id });
  } catch {}

  const orig = process.stdout.write;
  process.stdout.write = (chunk, encoding, callback) => {
    const enc = typeof encoding === 'string' ? encoding : 'utf8';
    const cb = typeof encoding === 'function' ? encoding : callback;
    const s = Buffer.isBuffer(chunk) ? chunk.toString(enc) : String(chunk);
    const t = s.trim();
    if (t && !/^─+$/.test(t)) {
      // Tag lines ([turn], [llama], [web]…) are excluded; plain prose passes
      // through untouched — including lowercase-starting words (the old filter
      // looked like it also ate those, but the on-disk regex never did).
      if (!/^\[(turn|data|max|llama|web)\]/.test(t) && !/^(model|session|last client|no clients|client returned)/.test(t) && !/^bye!/.test(t)) {
        broadcast({ type: 'token', text: s });
      }
    }
    if (typeof callback === 'function') callback();
    else if (typeof cb === 'function') cb();
    return true;
  };

  let paused = false;
  const turnStart = Date.now();
  try {
    await agent.run(text);
    console.log(`[turn] ok in ${((Date.now() - turnStart) / 1000).toFixed(1)}s`);
  } catch (err) {
    if (err.name === 'AbortError') { paused = true; broadcast({ type: 'paused' }); }
    else { console.error(`[turn] FAILED:\n${err?.stack || err}`); broadcast({ type: 'error', text: err?.message || String(err) }); }
  } finally {
    process.stdout.write = orig;
    busy = false;
    sessions.saveActive(visibleMessages(agent.messages));
    if (!paused) broadcast({ type: 'done', messages: visibleMessages(agent.messages).length });
    if (clients.size === 0) scheduleShutdown('turn finished');
  }
}

const SECURITY_HEADERS = { 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer' };

function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { ...SECURITY_HEADERS, 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(body) });
  res.end(body);
}

function readBody(req, limit = 1e6) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0; let tooLarge = false;
    req.on('data', (d) => { if (tooLarge) return; size += d.length; if (size > limit) { tooLarge = true; req.destroy(); const error = new Error('request body is too large'); error.statusCode = 413; reject(error); return; } chunks.push(d); });
    req.on('end', () => { if (!tooLarge) resolve(Buffer.concat(chunks).toString('utf8')); });
    req.on('error', reject);
  });
}

function isLocalOrigin(origin) {
  try {
    const url = new URL(origin);
    const port = url.port || (url.protocol === 'https:' ? '443' : '80');
    return (url.protocol === 'http:' || url.protocol === 'https:') && (url.hostname === '127.0.0.1' || url.hostname === 'localhost') && port === String(PORT);
  } catch { return false; }
}

const LIVE_TTS_MODULE = readFileSync(join(__dirname, 'web', 'live-tts.js'), 'utf8');

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  const fetchSite = req.headers['sec-fetch-site'];
  if ((origin && !isLocalOrigin(origin)) || (!origin && fetchSite === 'cross-site')) return sendJson(res, 403, { error: 'cross-origin requests are not allowed' });

  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch { return sendJson(res, 400, { error: 'bad url' }); }

  try {
    cancelShutdown();

    if (req.method === 'GET' && url.pathname === '/') {
      // Max is a tray companion — the home page redirects to the mini window.
      res.writeHead(302, { ...SECURITY_HEADERS, 'location': '/max' });
      res.end();
    }
    else if (req.method === 'GET' && url.pathname === '/max') {
      // Max mini-window page (Step 1: static amber hologram dog + chat UI, no AI yet).
      const path = join(__dirname, 'web', 'max.html');
      try { const buf = readFileSync(path); res.writeHead(200, { ...SECURITY_HEADERS, 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'content-length': buf.length }); res.end(buf); }
      catch { return sendJson(res, 404, { error: 'no max.html' }); }
    }
    else if (req.method === 'GET' && url.pathname === '/live-tts.js') {
      res.writeHead(200, { ...SECURITY_HEADERS, 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-cache' });
      res.end(LIVE_TTS_MODULE);
    }
    else if (req.method === 'GET' && url.pathname === '/max.png') {
      // Max's one icon (the transparent master) — a single source for everywhere
      // Max needs an icon.
      const path = join(__dirname, 'max.png');
      try { statSync(path); } catch { return sendJson(res, 404, { error: 'no icon' }); }
      res.writeHead(200, { ...SECURITY_HEADERS, 'content-type': 'image/png', 'cache-control': 'public, max-age=31536000' });
      createReadStream(path).pipe(res);
    }
    else if (req.method === 'GET' && url.pathname === '/max.jpeg') {
      // Max's photo avatar (the fluffy dog) — shown in the mini window.
      const path = join(__dirname, 'max.jpeg');
      try { statSync(path); } catch { return sendJson(res, 404, { error: 'no avatar' }); }
      res.writeHead(200, { ...SECURITY_HEADERS, 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=31536000' });
      createReadStream(path).pipe(res);
    }
    else if (req.method === 'GET' && url.pathname === '/max-avatar.png') {
      // Max's bubble avatar (web/max-avatar.png, transparent PNG).
      // NOTE: no-cache on purpose. The avatar is a face that gets swapped
      // (tasos has already replaced it once), and a long max-age here means
      // Chromium's app-mode window serves the OLD face for a year after a
      // new install — the ?v= stamp only busts the PAGE cache, not this URL.
      const path = join(__dirname, 'web', 'max-avatar.png');
      try { statSync(path); } catch { return sendJson(res, 404, { error: 'no avatar' }); }
      res.writeHead(200, { ...SECURITY_HEADERS, 'content-type': 'image/png', 'cache-control': 'no-cache' });
      createReadStream(path).pipe(res);
    }
    else if (req.method === 'GET' && url.pathname === '/events') {
      res.writeHead(200, { ...SECURITY_HEADERS, 'content-type': 'text/event-stream', 'cache-control': 'no-cache, no-transform', 'connection': 'keep-alive' });
      res.write('retry: 2000\n\n');
      clients.add(res);
      cancelShutdown();
      const ping = setInterval(() => { try { res.write(': ping\n\n'); } catch {} }, 15000);
      res.on('close', () => { clearInterval(ping); clients.delete(res); scheduleShutdown('tab closed'); });
      const model = await detectModel();
      const b0 = await getBackend();
      const backendInfo = b0 ? { state: b0.state, model: b0.currentModel } : { state: 'error', model: null };
      try { res.write(`data: ${JSON.stringify({ type: 'hello', model, busy, messages: visibleMessages(agent.messages).length, contextWindow: agent.contextWindow, backend: backendInfo })}\n\n`); } catch {}
    }
    else if (req.method === 'POST' && url.pathname === '/send') {
      if (busy) return sendJson(res, 409, { error: 'agent busy' });
      const b = await getBackend();
      if (!b || b.state !== 'ready') {
        const msg = !b ? 'Max’s model engine could not start.' : b.state === 'starting' ? 'Max’s model is still loading. ⏳' : 'Max’s model engine stopped.';
        return sendJson(res, 409, { error: msg });
      }
      const body = await readBody(req, MAX_SEND_BODY_BYTES);
      let payload;
      try { payload = JSON.parse(body); } catch { return sendJson(res, 400, { error: 'expected JSON' }); }
      const text = typeof payload?.text === 'string' ? payload.text.trim() : '';
      if (!text) return sendJson(res, 400, { error: 'enter a message' });
      sendJson(res, 202, { ok: true });
      runTurn(text);
    }
    else if (req.method === 'POST' && url.pathname === '/pause') {
      if (!busy) return sendJson(res, 409, { error: 'agent not running' });
      agent.pause();
      sendJson(res, 200, { ok: true });
    }

    else if (req.method === 'POST' && url.pathname === '/new') {
      if (busy) return sendJson(res, 409, { error: 'agent busy' });
      // Max: one session at a time, always fresh — replace (don't archive) the old one.
      const newSession = sessions.resetToNew();
      agent.reset();
      // Refresh the profile block: memory_note may have written new facts to
      // memory.md (or the user edited it by hand) since startup, and the
      // baked-in prompt is stale after a reset. refresh() re-reads from disk.
      agent._fullSystemPrompt = resolveSystemPrompt() + userProfile.refresh();
      broadcast({ type: 'reset', sessionId: newSession.id });
      sendJson(res, 200, { ok: true, sessionId: newSession.id });
    }
    else if (req.method === 'GET' && url.pathname === '/api/window-size') {
      const ws = config.windowSize;
      const ok = ws && Number.isInteger(ws.width) && Number.isInteger(ws.height) && ws.width >= 200 && ws.height >= 150;
      sendJson(res, 200, ok ? { width: ws.width, height: ws.height } : {});
    }
    else if (req.method === 'POST' && url.pathname === '/api/window-size') {
      const body = await readBody(req);
      let parsed;
      try { parsed = JSON.parse(body); } catch { return sendJson(res, 400, { error: 'expected { width: int, height: int }' }); }
      const width = Math.round(Number(parsed.width));
      const height = Math.round(Number(parsed.height));
      if (!Number.isInteger(width) || !Number.isInteger(height) || width < 200 || width > 8000 || height < 150 || height > 8000) {
        return sendJson(res, 400, { error: 'expected integer width (200-8000) and height (150-8000)' });
      }
      config.windowSize = { width, height };
      let saved = true;
      try { writeFileSync(join(__dirname, 'config.json'), JSON.stringify(config, null, 2) + '\n', 'utf8'); } catch { saved = false; }
      sendJson(res, saved ? 200 : 500, saved ? { ok: true, width, height } : { error: 'could not save window size' });
    }
    else if (req.method === 'GET' && url.pathname === '/api/context') {
      // Report the configured context length and what the backend is actually using.
      let activeCtx = null;
      try { const b = await getBackend(); activeCtx = b?.status?.()?.context || null; } catch {}
      const cfg = Number(config.llamaCpp?.context);
      sendJson(res, 200, {
        active: activeCtx || null,
        configured: Number.isFinite(cfg) && cfg > 0 ? cfg : 16384,
      });
    }
    else if (req.method === 'POST' && url.pathname === '/api/context') {
      const body = await readBody(req);
      let value;
      try { value = JSON.parse(body).value; } catch { return sendJson(res, 400, { error: 'expected { value: int }' }); }
      if (busy) return sendJson(res, 409, { error: 'Max is busy — try again in a moment' });
      const b = await getBackend();
      if (!b) return sendJson(res, 503, { error: 'backend not available' });
      const v = Math.round(Number(value));
      if (!Number.isInteger(v) || v < 4096 || v > 262144) return sendJson(res, 400, { error: 'context must be an integer 4096–262144' });
      config.llamaCpp = config.llamaCpp || {};
      config.llamaCpp.context = v;
      config.agent = config.agent || {};
      config.agent.contextWindow = v;
      try { writeFileSync(join(__dirname, 'config.json'), JSON.stringify(config, null, 2) + '\n', 'utf8'); } catch {}
      // Restart the backend so the new -c takes effect (KV cache is allocated at
      // llama-server startup, so a context change requires a restart).
      broadcast({ type: 'toast', msg: 'Applying context length… (reloading model)' });
      const ok = await b.switchModel(b.currentModel);
      if (!ok) return sendJson(res, 500, { error: 'Could not restart the model — context change not applied' });
      const det = await detectLoadedModel();
      applyLoadedModel(agent, det, config);
      broadcast({ type: 'toast', msg: `Context length set to ${v.toLocaleString()} tokens` });
      sendJson(res, 200, { ok: true, active: v, value: v });
    }
    else if (req.method === 'GET' && url.pathname === '/state') {
      const model = await detectModel();
      sendJson(res, 200, { busy, model, messages: visibleMessages(agent.messages).length, contextWindow: agent.contextWindow, maxTokens: agent.maxTokens, sessionId: sessions.getActive()?.id || null });
    }
    else if (req.method === 'GET' && url.pathname === '/transcript') {
      const s = sessions.getActive();
      const msgs = s ? visibleMessages(s.messages) : [];
      sendJson(res, 200, { messages: msgs, busy, sessionId: s?.id || null });
    }
    else if (req.method === 'GET' && url.pathname === '/api/backend') {
      const b = await getBackend();
      sendJson(res, 200, b ? b.status() : { state: 'error', models: [] });
    }
    else {
      sendJson(res, 404, { error: 'not found' });
    }
  } catch (err) {
    try { sendJson(res, err?.statusCode || 500, { error: err?.message || String(err) }); } catch {}
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Max → http://${HOST}:${PORT}`);
  console.log(`model endpoint → http://localhost:${config.llamaCpp?.port || 8080}`);
});

{
  const b = await getBackend();
  if (b) {
    b.onStateChange = (state, extra = {}) => {
      console.log(`[web] backend → ${state}${extra.model ? ' (' + extra.model + ')' : ''}`);
      broadcast({ type: 'backend', state, model: extra.model || b.currentModel || null });
    };
    b.start().then(ok => { if (ok) console.log('[web] llama.cpp backend is up'); else console.log('[web] no model yet'); }).catch(err => console.error('[web] backend start failed:', err.message));
  }
}

process.on('unhandledRejection', (err) => { console.error('[max] unhandled rejection:', err?.stack || err); });
// Stop the llama-server child on exit — otherwise it survives the web server
// and keeps holding the model in RAM (and the llama port). SIGINT = Ctrl-C;
// SIGTERM = what install.sh's stop_running_app sends before replacing files.
let shuttingDown = false;
async function gracefulShutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log('\nbye!');
  for (const res of clients) { try { res.end(); } catch {} }
  const b = await getBackend();
  if (b) await b.stop().catch(() => {});
  process.exit(0);
}
process.on('SIGINT', gracefulShutdown);
process.on('SIGTERM', gracefulShutdown);
// The max launcher writes ~/max/server.pid for this process. The auto-exit
// path (last tab closed) used to leave it behind — a STALE PID FILE IS THE
// NORMAL STATE, and after a reboot the number can belong to an unrelated
// process. Remove it on every exit so a leftover pid file never points at us.
function removeLauncherPidFile() {
  try {
    const f = join(DATA_DIR, 'server.pid');
    if (existsSync(f)) {
      const p = parseInt(readFileSync(f, 'utf8').trim(), 10);
      if (p === process.pid) unlinkSync(f);
    }
  } catch {}
}
process.on('exit', removeLauncherPidFile);
server.on('error', (err) => { if (err.code === 'EADDRINUSE') { console.error(`Port ${PORT} is already in use.`); process.exit(1); } throw err; });