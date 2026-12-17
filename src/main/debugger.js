const { spawn } = require('child_process');
const path = require('path');
const { pathToFileURL, fileURLToPath } = require('url');
const { promisify } = require('util');
const { execFile } = require('child_process');
const runFile = promisify(execFile);

const sessions = new Map();
let nextId = 1;

function emit(session, event) {
  session.send('debug:event', session.id, event);
}

function sendCommand(session, method, params = {}) {
  if (!session.socket || session.socket.readyState !== 1) return Promise.reject(new Error('A conexão com o depurador Node.js foi encerrada.'));
  const id = ++session.sequence;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      session.pending.delete(id);
      reject(new Error(`Tempo esgotado ao executar ${method}.`));
    }, 10000);
    session.pending.set(id, { resolve, reject, timer, method });
    session.socket.send(JSON.stringify({ id, method, params }));
  });
}

function relativePath(session, url) {
  if (!url?.startsWith('file:')) return '';
  try {
    const relative = path.relative(session.root, fileURLToPath(url));
    return relative.startsWith('..') || path.isAbsolute(relative) ? '' : relative.split(path.sep).join('/');
  } catch { return ''; }
}

function fileOf(url) { try { return url?.startsWith('file:') ? fileURLToPath(url) : ''; } catch { return ''; } }
function formatRemote(value) {
  if (value?.value !== undefined) return typeof value.value === 'string' ? value.value : JSON.stringify(value.value);
  return value?.unserializableValue || value?.description || value?.type || '';
}

/* Mensagens que o próprio Node.js escreve ao abrir/fechar o inspetor: não são saída do programa */
const INSPECTOR_NOISE = /^(Debugger listening on ws:\/\/.*|For help, see: https?:\/\/nodejs\.org\/.*|Debugger attached\.|Waiting for the debugger to disconnect\.\.\.|Debugger ending on ws:\/\/.*)$/;
function cleanInspectorOutput(text) {
  return text.split(/(?<=\n)/).filter((line) => !INSPECTOR_NOISE.test(line.replace(/\r?\n$/, '').trim())).join('');
}

function handleMessage(session, message) {
  if (message.id) {
    const pending = session.pending.get(message.id);
    if (!pending) return;
    clearTimeout(pending.timer); session.pending.delete(message.id);
    if (message.error) pending.reject(new Error(message.error.message || 'Falha no protocolo do depurador.'));
    else pending.resolve(message.result || {});
    return;
  }
  const { method, params = {} } = message;
  if (method === 'Debugger.scriptParsed') {
    session.scriptUrls.set(params.scriptId, params.url || '');
  } else if (method === 'Debugger.paused') {
    // --inspect-brk para na primeira linha só para dar tempo de marcar os pontos; segue direto (como no VS Code)
    if (session.skipEntry && (params.reason === 'Break on start' || session.state === 'starting')) { session.skipEntry = false; sendCommand(session, 'Debugger.resume').catch(() => {}); return; }
    session.state = 'paused'; session.frames = params.callFrames || [];
    const top = session.frames[0];
    const url = top?.url || session.scriptUrls.get(top?.location?.scriptId);
    const reason = { other: 'breakpoint', exception: 'exception', promiseRejection: 'exception', step: 'step', Break: 'pause' }[params.reason] || params.reason;
    emit(session, { type: 'paused', reason: session.stepping ? 'step' : reason, file: relativePath(session, url) || fileOf(url), line: (top?.location?.lineNumber || 0) + 1, column: (top?.location?.columnNumber || 0) + 1, functionName: top?.functionName || '' });
    session.stepping = false;
  } else if (method === 'Debugger.resumed') {
    session.state = 'running'; session.frames = []; emit(session, { type: 'running' });
  // console.log já chega pela saída padrão do processo (stdout/stderr); repetir Runtime.consoleAPICalled duplicava as linhas.
  } else if (method === 'Runtime.exceptionThrown') {
    const details = params.exceptionDetails || {};
    emit(session, { type: 'exception', text: details.exception?.description || details.text || 'Exceção JavaScript', file: relativePath(session, details.url), line: (details.lineNumber || 0) + 1 });
  } else if (method === 'Runtime.executionContextDestroyed') {
    emit(session, { type: 'executionEnd' });
    queueMicrotask(() => session.socket?.close());
  } else if (method === 'Debugger.breakpointResolved') {
    emit(session, { type: 'breakpointResolved', breakpointId: params.breakpointId, line: (params.location?.lineNumber || 0) + 1 });
  }
}

function connect(session, url) {
  if (typeof WebSocket !== 'function') return Promise.reject(new Error('Este ambiente não disponibiliza WebSocket para o protocolo de depuração.'));
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url);
    session.socket = socket;
    const timer = setTimeout(() => reject(new Error('Tempo esgotado ao conectar ao depurador Node.js.')), 10000);
    socket.addEventListener('open', () => { clearTimeout(timer); resolve(); }, { once: true });
    socket.addEventListener('error', () => { clearTimeout(timer); reject(new Error('Não foi possível conectar ao depurador Node.js.')); }, { once: true });
    socket.addEventListener('message', (event) => {
      let message;
      try { message = JSON.parse(String(event.data)); } catch { return; }
      handleMessage(session, message);
    });
    socket.addEventListener('close', () => {
      for (const pending of session.pending.values()) { clearTimeout(pending.timer); pending.reject(new Error('A conexão com o depurador Node.js foi encerrada.')); }
      session.pending.clear();
    });
  });
}

async function setBreakpoints(sessionId, file, lines) {
  const session = sessions.get(sessionId);
  if (!session) throw new Error('Sessão de depuração não encontrada.');
  const url = pathToFileURL(file).href;
  for (const id of session.breakpoints.get(file) || []) await sendCommand(session, 'Debugger.removeBreakpoint', { breakpointId: id });
  const results = [];
  for (const line of [...new Set(lines)].filter((value) => Number.isInteger(value) && value > 0)) {
    results.push(await sendCommand(session, 'Debugger.setBreakpointByUrl', { url, lineNumber: line - 1, columnNumber: 0 }));
  }
  session.breakpoints.set(file, results.map((result) => result.breakpointId).filter(Boolean));
  return results;
}

async function start({ root, file, breakpoints = [] }, send) {
  const ext = path.extname(file).toLowerCase();
  if (!['.js', '.cjs', '.mjs', '.ts', '.cts', '.mts'].includes(ext)) throw new Error('A depuração integrada aceita arquivos JavaScript e TypeScript.');
  const args = ['--inspect-brk=127.0.0.1:0'];
  if (ext === '.ts' || ext === '.cts' || ext === '.mts') {
    try { await runFile('node', ['--experimental-strip-types', '--version'], { timeout: 5000, windowsHide: true }); }
    catch { throw new Error('NEXCODE_DEBUG_TYPESCRIPT_UNSUPPORTED'); }
    args.push('--experimental-strip-types');
  }
  args.push('--enable-source-maps', file);
  const session = {
    id: nextId++, root: path.resolve(root), file, send, skipEntry: true, sequence: 0, pending: new Map(), frames: [], breakpoints: new Map(), scriptUrls: new Map(), state: 'starting', child: null, socket: null
  };
  sessions.set(session.id, session);

  try {
    session.child = spawn('node', args, { cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let stderrBuffer = '';
    const endpoint = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('O Node.js não iniciou o inspetor de depuração no tempo esperado.')), 12000);
      session.child.once('error', (err) => { clearTimeout(timer); reject(err); });
      session.child.once('close', (code) => { clearTimeout(timer); reject(new Error(`O processo Node.js encerrou antes da conexão com o depurador (código ${code ?? 'desconhecido'}).`)); });
      session.child.stderr.on('data', (data) => {
        const text = data.toString('utf8');
        const visible = cleanInspectorOutput(text);
        if (visible) emit(session, { type: 'output', stream: 'stderr', text: visible });
        stderrBuffer = (stderrBuffer + text).slice(-8192);
        const url = stderrBuffer.match(/ws:\/\/127\.0\.0\.1:\d+\/[^\s]+/)?.[0];
        if (url) { clearTimeout(timer); resolve(url); }
      });
      session.child.stdout.on('data', (data) => emit(session, { type: 'output', stream: 'stdout', text: data.toString('utf8') }));
    });
    const url = await endpoint;
    await connect(session, url);
    await sendCommand(session, 'Debugger.enable');
    await sendCommand(session, 'Runtime.enable');
    for (const breakpoint of breakpoints) await setBreakpoints(session.id, breakpoint.file, breakpoint.lines || []);
    await sendCommand(session, 'Runtime.runIfWaitingForDebugger');
    if (session.state === 'starting') session.state = 'running';
    session.child.once('close', (code, signal) => {
      emit(session, { type: 'exit', code, signal });
      stop(session.id);
    });
    return { id: session.id, kind: 'node' };
  } catch (err) {
    stop(session.id);
    throw err;
  }
}

const ACTIONS = { continue: 'Debugger.resume', next: 'Debugger.stepOver', step: 'Debugger.stepOver', stepIn: 'Debugger.stepInto', stepOut: 'Debugger.stepOut', pause: 'Debugger.pause' };
async function control(sessionId, action) {
  const session = sessions.get(sessionId);
  if (!session) throw new Error('Sessão de depuração não encontrada.');
  const method = ACTIONS[action]; if (!method) throw new Error('Ação de depuração inválida.');
  session.stepping = /^(next|step|stepIn|stepOut)$/.test(action);
  return sendCommand(session, method);
}
/* pilha de chamadas, escopos e variáveis (painel Executar e Depurar) */
async function stack(sessionId) {
  const session = sessions.get(sessionId); if (!session) return [];
  return session.frames.map((f, i) => {
    const url = f.url || session.scriptUrls.get(f.location?.scriptId) || '';
    return { id: i, name: f.functionName || '(anônima)', file: relativePath(session, url) || fileOf(url) || url, line: (f.location?.lineNumber || 0) + 1, column: (f.location?.columnNumber || 0) + 1 };
  });
}
const SCOPE_NAMES = { local: 'Locais', closure: 'Closure', block: 'Bloco', catch: 'Catch', module: 'Módulo', script: 'Script', global: 'Globais', with: 'With', eval: 'Eval', wasmExpressionStack: 'Pilha' };
async function scopes(sessionId, frameId) {
  const session = sessions.get(sessionId); const f = session?.frames[frameId]; if (!f) return [];
  return (f.scopeChain || []).filter((sc) => sc.object?.objectId).map((sc) => ({ name: (SCOPE_NAMES[sc.type] || sc.type) + (sc.name && sc.type === 'closure' ? ` (${sc.name})` : ''), ref: sc.object.objectId, expensive: sc.type === 'global' }));
}
async function variables(sessionId, ref) {
  const session = sessions.get(sessionId); if (!session || !ref) return [];
  const r = await sendCommand(session, 'Runtime.getProperties', { objectId: ref, ownProperties: true, generatePreview: false });
  return (r.result || []).filter((p) => p.value && !p.name.startsWith('__')).slice(0, 300).map((p) => {
    const v = p.value;
    const expandable = v.objectId && v.type === 'object' && v.subtype !== 'null';
    return { name: p.name, value: v.type === 'string' ? JSON.stringify(v.value) : formatRemote(v), type: v.subtype || v.type || '', ref: expandable ? v.objectId : 0 };
  });
}

async function evaluate(sessionId, expression, frameId = 0) {
  const session = sessions.get(sessionId);
  if (!session) throw new Error('Sessão de depuração não encontrada.');
  if (typeof expression !== 'string' || !expression.trim()) throw new Error('Digite uma expressão para avaliar.');
  const frame = session.frames[frameId] || session.frames[0];
  const method = session.state === 'paused' && frame ? 'Debugger.evaluateOnCallFrame' : 'Runtime.evaluate';
  const params = method === 'Debugger.evaluateOnCallFrame'
    ? { callFrameId: frame.callFrameId, expression, returnByValue: true, awaitPromise: true }
    : { expression, returnByValue: true, awaitPromise: true };
  const result = await sendCommand(session, method, params);
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text || 'A expressão causou uma exceção.');
  return formatRemote(result.result);
}

function stop(sessionId) {
  const session = sessions.get(sessionId);
  if (!session) return;
  sessions.delete(sessionId);
  session.socket?.close();
  if (session.child && session.child.exitCode == null) session.child.kill();
  for (const pending of session.pending.values()) { clearTimeout(pending.timer); pending.reject(new Error('Sessão de depuração encerrada.')); }
  session.pending.clear();
}

function stopAll() { for (const id of [...sessions.keys()]) stop(id); }

const has = (id) => sessions.has(id);
module.exports = { cleanInspectorOutput, start, control, evaluate, setBreakpoints, stack, scopes, variables, stop, stopAll, has };
