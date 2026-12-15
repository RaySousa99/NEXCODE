/* NEX IA — conversa com a API do Claude (Anthropic) pelo processo principal.
   A chave de API fica criptografada pelo sistema (safeStorage) e nunca vai para a janela. */
const { safeStorage } = require('electron');
const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');

const API = 'https://api.anthropic.com/v1';
const API_VERSION = '2026-10-21';
const MODELS = ['claude-sonnet-5-5', 'claude-opus-5-5', 'claude-haiku-5-5', 'claude-fable-5-2'];

let keyFile = null;
const streams = new Map();

function init(userDataDir) { keyFile = path.join(userDataDir, 'nex-ia.key'); }

function readKey() {
  try {
    if (!keyFile || !fs.existsSync(keyFile)) return '';
    const raw = fs.readFileSync(keyFile);
    return safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(raw) : raw.toString('utf8');
  } catch { return ''; }
}
function status() {
  const key = readKey();
  return { hasKey: !!key, hint: key ? '…' + key.slice(-4) : '', encrypted: safeStorage.isEncryptionAvailable(), models: MODELS };
}
async function setKey(key) {
  key = String(key || '').trim();
  if (!/^sk-ant-[A-Za-z0-9_\-]{20,}$/.test(key)) throw new Error('NEXIA_BAD_KEY');
  // confere a chave antes de guardar (lista de modelos: não gasta tokens)
  const res = await fetch(`${API}/models?limit=1`, { headers: { 'x-api-key': key, 'anthropic-version': API_VERSION } });
  if (res.status === 401 || res.status === 403) throw new Error('NEXIA_KEY_REJECTED');
  if (!res.ok && res.status !== 404) throw new Error(`NEXIA_HTTP_${res.status}`);
  const data = safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(key) : Buffer.from(key, 'utf8');
  fs.mkdirSync(path.dirname(keyFile), { recursive: true });
  fs.writeFileSync(keyFile, data, { mode: 0o600 });
  return status();
}
function clearKey() { try { if (keyFile && fs.existsSync(keyFile)) fs.unlinkSync(keyFile); } catch {} return status(); }

/* Uma chamada com streaming. Os eventos SSE da API vão para a janela como chegam (onEvent). */
async function stream(id, body, onEvent) {
  const key = readKey();
  if (!key) throw new Error('NEXIA_NO_KEY');
  if (!MODELS.includes(body.model)) body.model = MODELS[0];
  const controller = new AbortController();
  streams.set(id, controller);
  try {
    const res = await fetch(`${API}/messages`, {
      method: 'POST', signal: controller.signal,
      headers: { 'x-api-key': key, 'anthropic-version': API_VERSION, 'content-type': 'application/json' },
      body: JSON.stringify({ ...body, stream: true })
    });
    if (!res.ok) {
      let message = `HTTP ${res.status}`;
      try { const err = await res.json(); message = err?.error?.message || message; } catch {}
      const kind = res.status === 401 ? 'NEXIA_KEY_REJECTED' : res.status === 429 ? 'NEXIA_RATE' : res.status === 529 || res.status === 503 ? 'NEXIA_OVERLOADED' : res.status === 400 && /credit|billing|balance/i.test(message) ? 'NEXIA_CREDIT' : null;
      throw new Error(kind ? `${kind}:${message}` : message);
    }
    await consumeSSE(res.body, onEvent);
    return true;
  } catch (err) {
    if (err.name === 'AbortError') return false;
    throw err;
  } finally { streams.delete(id); }
}
/* lê o fluxo de eventos (server-sent events) da API e chama onEvent para cada evento */
async function consumeSSE(body, onEvent) {
  const decoder = new TextDecoder();
  let buffer = '';
  const handle = (raw) => {
    const dataLine = raw.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n');
    if (!dataLine) return;
    let event; try { event = JSON.parse(dataLine); } catch { return; }
    if (event.type === 'ping') return;
    if (event.type === 'error') throw new Error(event.error?.type === 'overloaded_error' ? 'NEXIA_OVERLOADED:' + (event.error?.message || '') : (event.error?.message || 'Erro da API'));
    onEvent(event);
  };
  for await (const chunk of body) {
    buffer += typeof chunk === 'string' ? chunk : decoder.decode(chunk, { stream: true });
    buffer = buffer.replace(/\r\n/g, '\n');
    let cut;
    while ((cut = buffer.indexOf('\n\n')) >= 0) { const raw = buffer.slice(0, cut); buffer = buffer.slice(cut + 2); handle(raw); }
  }
  if (buffer.trim()) handle(buffer);
}
function abort(id) { streams.get(id)?.abort(); return true; }

/* comando pedido pela IA (só roda depois que a pessoa aprova na tela) */
function runCommand(root, command) {
  return new Promise((resolve) => {
    const win = process.platform === 'win32';
    const env = { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' };
    for (const venv of ['.venv', 'venv']) {
      const bin = path.join(root, venv, win ? 'Scripts' : 'bin');
      if (fs.existsSync(bin)) { env.VIRTUAL_ENV = path.join(root, venv); env.PATH = bin + path.delimiter + (env.PATH || env.Path || ''); if (win) env.Path = env.PATH; break; }
    }
    exec(command, { cwd: root, env, timeout: 120000, windowsHide: true, maxBuffer: 8 * 1024 * 1024, shell: win ? 'powershell.exe' : '/bin/bash', encoding: 'utf8' }, (err, stdout, stderr) => {
      const cut = (s) => (s.length > 20000 ? s.slice(0, 8000) + '\n…\n' + s.slice(-10000) : s);
      resolve({ code: err ? (err.code ?? 1) : 0, timedOut: !!err?.killed, stdout: cut(String(stdout || '')), stderr: cut(String(stderr || '')) });
    });
  });
}

module.exports = { init, status, setKey, clearKey, stream, abort, runCommand, consumeSSE, MODELS, API_VERSION };
