/* NEXCODE — depurador de Python: roda o arquivo com o debugpy (o mesmo do VS Code) e conversa com ele
   pelo Debug Adapter Protocol (DAP). Mesma interface do depurador de Node.js (debugger.js). */
const { spawn } = require('child_process');
const net = require('net');
const path = require('path');
const pyintel = require('./pyintel');

const sessions = new Map();
let nextId = 1000; // separado dos ids do Node.js

const emit = (s, event) => s.send('debug:event', s.id, event);
const rel = (s, file) => {
  if (!file) return '';
  const r = path.relative(s.root, file);
  return r.startsWith('..') || path.isAbsolute(r) ? file : r.split(path.sep).join('/');
};

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => { const { port } = srv.address(); srv.close(() => resolve(port)); });
  });
}

/* ---------- DAP: mensagens com cabeçalho Content-Length ---------- */
function request(s, command, args = {}, timeout = 15000) {
  const seq = ++s.seq;
  const msg = JSON.stringify({ seq, type: 'request', command, arguments: args });
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { s.pending.delete(seq); reject(new Error(`Tempo esgotado em ${command}.`)); }, timeout);
    s.pending.set(seq, { resolve, reject, timer, command });
    s.sock.write(`Content-Length: ${Buffer.byteLength(msg)}\r\n\r\n${msg}`);
  });
}
function onData(s, chunk) {
  s.buf = Buffer.concat([s.buf, chunk]);
  for (;;) {
    const head = s.buf.indexOf('\r\n\r\n'); if (head < 0) return;
    const len = Number(/Content-Length: *(\d+)/i.exec(s.buf.slice(0, head).toString())?.[1]);
    if (!Number.isFinite(len) || s.buf.length < head + 4 + len) return;
    const body = s.buf.slice(head + 4, head + 4 + len).toString('utf8');
    s.buf = s.buf.slice(head + 4 + len);
    let msg; try { msg = JSON.parse(body); } catch { continue; }
    handle(s, msg);
  }
}
function handle(s, msg) {
  if (msg.type === 'response') {
    const p = s.pending.get(msg.request_seq); if (!p) return;
    clearTimeout(p.timer); s.pending.delete(msg.request_seq);
    if (msg.success) p.resolve(msg.body || {}); else p.reject(new Error(msg.body?.error?.format || msg.message || `Falha em ${p.command}.`));
    return;
  }
  if (msg.type !== 'event') return;
  const b = msg.body || {};
  if (msg.event === 'initialized') s.onInitialized?.();
  else if (msg.event === 'stopped') onStopped(s, b).catch(() => {});
  else if (msg.event === 'continued') { s.frames = []; emit(s, { type: 'running' }); }
  else if (msg.event === 'output' && b.category === 'important') emit(s, { type: 'output', stream: 'stderr', text: b.output });
  // o programa terminou: desconecta para o debugpy encerrar o processo (o fim chega pelo 'close' do processo)
  else if (msg.event === 'terminated') { request(s, 'disconnect', { terminateDebuggee: false }, 3000).catch(() => {}).finally(() => { try { s.sock?.end(); } catch {} setTimeout(() => { if (s.child && s.child.exitCode == null) try { s.child.kill(); } catch {} }, 1500); }); }
}
async function onStopped(s, b) {
  s.threadId = b.threadId || s.threadId;
  const st = await request(s, 'stackTrace', { threadId: s.threadId, startFrame: 0, levels: 60 });
  s.frames = (st.stackFrames || []).map((f) => ({ id: f.id, name: f.name, file: rel(s, f.source?.path), line: f.line, column: f.column }));
  const top = s.frames[0] || {};
  const reason = { breakpoint: 'breakpoint', step: 'step', pause: 'pause', exception: 'exception', entry: 'entry' }[b.reason] || b.reason;
  emit(s, { type: 'paused', reason, file: top.file, line: top.line, column: top.column, functionName: top.name, text: b.text || b.description || '' });
  if (b.reason === 'exception') {
    try { const info = await request(s, 'exceptionInfo', { threadId: s.threadId }); emit(s, { type: 'exception', text: `${info.exceptionId || 'Exceção'}: ${info.description || ''}`, file: top.file, line: top.line }); } catch {}
  }
}

async function connect(s, port) {
  const deadline = Date.now() + 20000;
  for (;;) {
    try {
      await new Promise((resolve, reject) => {
        const sock = net.connect(port, '127.0.0.1');
        sock.once('connect', () => { s.sock = sock; resolve(); });
        sock.once('error', reject);
      });
      break;
    } catch (err) {
      if (s.stopped || s.child.exitCode != null) throw new Error('O Python encerrou antes de conectar ao depurador.');
      if (Date.now() > deadline) throw new Error('Tempo esgotado ao conectar ao depurador de Python.');
      await new Promise((r) => setTimeout(r, 150));
    }
  }
  s.sock.on('data', (c) => onData(s, c));
  s.sock.on('close', () => { for (const p of s.pending.values()) { clearTimeout(p.timer); p.reject(new Error('A conexão com o depurador de Python foi encerrada.')); } s.pending.clear(); });
}

async function setBreakpoints(sessionId, file, lines) {
  const s = sessions.get(sessionId); if (!s) throw new Error('Sessão de depuração não encontrada.');
  return request(s, 'setBreakpoints', { source: { path: file }, breakpoints: [...new Set(lines)].filter((l) => Number.isInteger(l) && l > 0).map((line) => ({ line })) });
}

/* start: arquivo .py (ou manage.py com args, ex. runserver --noreload) */
async function start({ root, file, breakpoints = [], args = [] }, send) {
  const { py, dir } = await pyintel.ensureDebugpy(root);
  const port = await freePort();
  const s = { id: nextId++, kind: 'python', root: path.resolve(root), send, seq: 0, pending: new Map(), buf: Buffer.alloc(0), frames: [], threadId: 1, child: null, sock: null, stopped: false };
  sessions.set(s.id, s);
  try {
    const env = { ...process.env, PYTHONPATH: dir + (process.env.PYTHONPATH ? path.delimiter + process.env.PYTHONPATH : ''), PYTHONUNBUFFERED: '1', PYTHONIOENCODING: 'utf-8', PYDEVD_DISABLE_FILE_VALIDATION: '1' };
    s.child = spawn(py.cmd, [...py.pre, '-Xfrozen_modules=off', '-m', 'debugpy', '--listen', `127.0.0.1:${port}`, '--wait-for-client', file, ...args], { cwd: root, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    s.child.stdout.on('data', (d) => emit(s, { type: 'output', stream: 'stdout', text: d.toString('utf8') }));
    s.child.stderr.on('data', (d) => { const text = d.toString('utf8').replace(/^.*frozen modules.*\n?/gim, ''); if (text) emit(s, { type: 'output', stream: 'stderr', text }); });
    s.child.once('close', (code, signal) => { if (!s.stopped) emit(s, { type: 'exit', code, signal }); stop(s.id); });
    await connect(s, port);
    await request(s, 'initialize', { clientID: 'nexcode', clientName: 'NEXCODE', adapterID: 'debugpy', pathFormat: 'path', linesStartAt1: true, columnsStartAt1: true, supportsVariableType: true, locale: 'pt-br' });
    const initialized = new Promise((r) => { s.onInitialized = r; });
    const attached = request(s, 'attach', { justMyCode: true, redirectOutput: false, subProcess: false }, 30000);
    await initialized;
    for (const bp of breakpoints) await setBreakpoints(s.id, path.resolve(root, bp.file), bp.lines || []);
    await request(s, 'setExceptionBreakpoints', { filters: ['uncaught'] });
    await request(s, 'configurationDone');
    await attached;
    emit(s, { type: 'running' });
    return { id: s.id, kind: 'python' };
  } catch (err) { stop(s.id); throw err; }
}

const ACTIONS = { continue: 'continue', next: 'next', step: 'next', stepIn: 'stepIn', stepOut: 'stepOut', pause: 'pause' };
async function control(sessionId, action) {
  const s = sessions.get(sessionId); if (!s) throw new Error('Sessão de depuração não encontrada.');
  const cmd = ACTIONS[action]; if (!cmd) throw new Error('Ação de depuração inválida.');
  if (cmd === 'pause') { const th = await request(s, 'threads'); s.threadId = th.threads?.[0]?.id ?? s.threadId; }
  return request(s, cmd, { threadId: s.threadId });
}
async function stack(sessionId) { return sessions.get(sessionId)?.frames || []; }
async function scopes(sessionId, frameId) {
  const s = sessions.get(sessionId); if (!s) return [];
  const r = await request(s, 'scopes', { frameId });
  const names = { Locals: 'Locais', Globals: 'Globais' };
  return (r.scopes || []).map((sc) => ({ name: names[sc.name] || sc.name, ref: sc.variablesReference, expensive: !!sc.expensive || sc.name === 'Globals' }));
}
async function variables(sessionId, ref) {
  const s = sessions.get(sessionId); if (!s || !ref) return [];
  const r = await request(s, 'variables', { variablesReference: ref });
  return (r.variables || []).filter((v) => !/^(special variables|function variables)$/.test(v.name)).slice(0, 300).map((v) => ({ name: v.name, value: v.value, type: v.type || '', ref: v.variablesReference || 0 }));
}
async function evaluate(sessionId, expression, frameId) {
  const s = sessions.get(sessionId); if (!s) throw new Error('Sessão de depuração não encontrada.');
  const r = await request(s, 'evaluate', { expression, frameId: frameId ?? s.frames[0]?.id, context: 'repl' });
  return r.result;
}
function stop(sessionId) {
  const s = sessions.get(sessionId); if (!s) return;
  s.stopped = true; sessions.delete(sessionId);
  try { s.sock?.end(); s.sock?.destroy(); } catch {}
  if (s.child && s.child.exitCode == null) { try { s.child.kill(); } catch {} }
  for (const p of s.pending.values()) { clearTimeout(p.timer); p.reject(new Error('Sessão de depuração encerrada.')); }
  s.pending.clear();
}
const has = (id) => sessions.has(id);
function stopAll() { for (const id of [...sessions.keys()]) stop(id); }

module.exports = { start, control, setBreakpoints, stack, scopes, variables, evaluate, stop, stopAll, has };
