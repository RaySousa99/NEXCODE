/* NEXCODE — ferramentas usadas pelas extensões do NEXCODE:
   - roda verificadores e formatadores (Ruff, gofmt, go vet, cargo, rustfmt, php -l, g++)
   - pedidos HTTP do Cliente REST e do Supabase (sem as travas de CORS do navegador)
   - chaves guardadas criptografadas (safeStorage) */
const { safeStorage } = require('electron');
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const pyintel = require('./pyintel');

const RUFF = 'ruff==0.17.8';
// programas que as extensões podem chamar (nada fora desta lista roda por aqui)
const ALLOWED = new Set(['ruff', 'gofmt', 'go', 'cargo', 'rustfmt', 'php', 'g++', 'gcc', 'clang++', 'clang', 'dart', 'flutter', 'dotnet', 'node', 'npx']);
let base = null, secretsFile = null;

function init(userData) { base = path.join(userData, 'exttools'); secretsFile = path.join(userData, 'nex-secrets.json'); }
const ruffDir = () => path.join(base, 'ruff');
function ruffBin() {
  const exe = path.join(ruffDir(), 'bin', process.platform === 'win32' ? 'ruff.exe' : 'ruff');
  return fs.existsSync(exe) ? exe : null;
}
async function ensureRuff(root) {
  if (ruffBin()) return ruffBin();
  const py = await pyintel.findPython(root);
  if (!py) throw new Error('NEXPY_NO_PYTHON');
  if (!(await pyintel.installPkg(py, RUFF, ruffDir(), 'ruff')) || !ruffBin()) throw new Error('NEXPY_INSTALL_FAIL');
  return ruffBin();
}

function exec(file, args, { cwd, input, timeout = 60000 } = {}) {
  return new Promise((resolve) => {
    const child = execFile(file, args, { cwd, timeout, windowsHide: true, maxBuffer: 16 * 1024 * 1024, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1', CARGO_TERM_COLOR: 'never' } }, (err, stdout, stderr) => {
      resolve({ ok: !err, code: err ? (typeof err.code === 'number' ? err.code : 1) : 0, missing: err?.code === 'ENOENT', timedOut: !!err?.killed, stdout: String(stdout || ''), stderr: String(stderr || '') });
    });
    if (input != null) { child.stdin.on('error', () => {}); child.stdin.end(input); }
  });
}
/* roda um programa da lista; 'ruff' é instalado sozinho na primeira vez */
async function run(tool, args, opts = {}) {
  if (!ALLOWED.has(tool)) throw new Error('Ferramenta não permitida: ' + tool);
  if (!Array.isArray(args) || args.some((a) => typeof a !== 'string')) throw new Error('Argumentos inválidos.');
  const cwd = opts.cwd && path.isAbsolute(opts.cwd) && fs.existsSync(opts.cwd) ? opts.cwd : undefined;
  let file = tool;
  if (tool === 'ruff') file = await ensureRuff(cwd);
  else if (process.platform === 'win32' && /^(npx|flutter|dart)$/.test(tool)) file = tool + '.cmd';
  const r = await exec(file, args, { cwd, input: opts.input, timeout: Math.min(Number(opts.timeout) || 60000, 300000) });
  if (r.missing && process.platform === 'win32' && file === tool + '.cmd') return exec(tool + '.bat', args, { cwd, input: opts.input });
  return r;
}

/* pedido HTTP (Cliente REST / Supabase) */
async function http(req) {
  const url = String(req?.url || '');
  if (!/^https?:\/\//i.test(url)) throw new Error('O endereço precisa começar com http:// ou https://');
  const method = String(req.method || 'GET').toUpperCase();
  const headers = {};
  for (const [k, v] of Object.entries(req.headers || {})) if (k && /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(k)) headers[k] = String(v);
  const started = Date.now();
  const res = await fetch(url, { method, headers, body: /^(GET|HEAD)$/.test(method) || req.body == null || req.body === '' ? undefined : String(req.body), redirect: 'follow', signal: AbortSignal.timeout(Math.min(Number(req.timeout) || 30000, 120000)) });
  const buf = Buffer.from(await res.arrayBuffer());
  const max = 5 * 1024 * 1024;
  return {
    status: res.status, statusText: res.statusText, ms: Date.now() - started, url: res.url,
    headers: [...res.headers.entries()], size: buf.length,
    body: buf.subarray(0, max).toString('utf8'), truncated: buf.length > max
  };
}

/* chaves (ex.: Supabase) criptografadas pelo sistema */
function readSecrets() { try { return JSON.parse(fs.readFileSync(secretsFile, 'utf8')); } catch { return {}; } }
function secretGet(name) {
  const v = readSecrets()[String(name)];
  if (!v) return '';
  try { const raw = Buffer.from(v, 'base64'); return safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(raw) : raw.toString('utf8'); } catch { return ''; }
}
function secretSet(name, value) {
  const all = readSecrets();
  if (value == null || value === '') delete all[String(name)];
  else all[String(name)] = (safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(String(value)) : Buffer.from(String(value), 'utf8')).toString('base64');
  fs.mkdirSync(path.dirname(secretsFile), { recursive: true });
  fs.writeFileSync(secretsFile, JSON.stringify(all), { mode: 0o600 });
  return true;
}

module.exports = { init, run, http, secretGet, secretSet, ensureRuff, ALLOWED };
