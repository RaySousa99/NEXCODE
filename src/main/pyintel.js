/* NEXCODE — "entender o código" para Python: roda pyintel.py com o Python do projeto (o .venv, se houver)
   e instala o Jedi sozinho na primeira vez, numa pasta do próprio NEXCODE (não mexe no projeto). */
const { spawn, execFile } = require('child_process');
const path = require('path');
const fs = require('fs');

const JEDI = 'jedi==0.20.2';
let base = null;        // pasta do NEXCODE em userData
let notify = () => {};  // avisa o renderer do estado (instalando, pronto, sem Python…)
let srv = null;         // { proc, root, ready: Promise, pending: Map, buf }
let installing = null;
let seq = 0;

function init(userData, onStatus) {
  base = path.join(userData, 'pyintel');
  notify = onStatus || notify;
}
const libDir = () => path.join(base, 'lib');
function scriptFile() {
  // o arquivo .py precisa estar fora do app.asar para o Python conseguir ler
  fs.mkdirSync(base, { recursive: true });
  const dest = path.join(base, 'server.py');
  const src = fs.readFileSync(path.join(__dirname, 'pyintel.py'), 'utf8');
  try { if (fs.readFileSync(dest, 'utf8') === src) return dest; } catch {}
  fs.writeFileSync(dest, src);
  return dest;
}

function run(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    execFile(cmd, args, { windowsHide: true, timeout: opts.timeout || 15000, maxBuffer: 8 * 1024 * 1024 }, (err, stdout, stderr) => resolve({ ok: !err, out: String(stdout || '') + String(stderr || '') }));
  });
}

/* Python do projeto (venv) ou o do sistema */
async function findPython(root) {
  const win = process.platform === 'win32';
  const cands = [];
  for (const v of ['.venv', 'venv', 'env']) cands.push([path.join(root, v, win ? 'Scripts\\python.exe' : 'bin/python'), []]);
  if (win) cands.push(['python', []], ['py', ['-3']]); else cands.push(['python3', []], ['python', []]);
  for (const [cmd, pre] of cands) {
    if (path.isAbsolute(cmd) && !fs.existsSync(cmd)) continue;
    const r = await run(cmd, [...pre, '-c', 'import sys;print(sys.version_info[0]*100+sys.version_info[1])']);
    if (r.ok && Number(r.out.trim()) >= 308) return { cmd, pre };
  }
  return null;
}

/* instala um pacote do pip numa pasta do NEXCODE (não mexe no Python nem no projeto) */
const installs = new Map();
async function installPkg(py, spec, dir, label) {
  if (installs.has(dir)) return installs.get(dir);
  notify({ state: 'installing', what: label });
  const job = (async () => {
    // o pip do venv pode não existir; tenta com o Python achado e depois com o do sistema
    const tries = [py];
    if (path.isAbsolute(py.cmd)) { const sys = await findPython(path.parse(py.cmd).root + '__nenhum__'); if (sys) tries.push(sys); }
    for (const p of tries) {
      const r = await run(p.cmd, [...p.pre, '-m', 'pip', 'install', '--disable-pip-version-check', '--no-warn-script-location', '--upgrade', '--target', dir, spec], { timeout: 300000 });
      if (r.ok) return true;
    }
    return false;
  })();
  installs.set(dir, job);
  try { return await job; } finally { installs.delete(dir); }
}
const install = (py) => installPkg(py, JEDI, libDir(), 'jedi');

/* debugpy (o depurador de Python do VS Code), para "Executar e Depurar" */
const DEBUGPY = 'debugpy==1.8.22';
const dbgDir = () => path.join(base, 'debugpy');
async function ensureDebugpy(root) {
  const py = await findPython(root);
  if (!py) throw new Error('NEXPY_NO_PYTHON');
  const probe = await run(py.cmd, [...py.pre, '-c', 'import sys; sys.path.insert(0, sys.argv[1]); import debugpy; print(debugpy.__version__)', dbgDir()]);
  if (!probe.ok) {
    if (!(await installPkg(py, DEBUGPY, dbgDir(), 'debugpy'))) { notify({ state: 'installfail', what: 'debugpy' }); throw new Error('NEXPY_INSTALL_FAIL'); }
    notify({ state: 'debugpyReady' });
  }
  return { py, dir: dbgDir() };
}

function stop() {
  if (!srv) return;
  try { srv.proc.kill(); } catch {}
  for (const p of srv.pending.values()) p.reject(new Error('NEXPY_STOPPED'));
  srv = null;
}

function start(root, py) {
  const proc = spawn(py.cmd, [...py.pre, '-u', scriptFile(), libDir(), root], { cwd: root, windowsHide: true, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
  const s = { proc, root, pending: new Map(), buf: '' };
  s.ready = new Promise((resolve) => {
    s.onReady = resolve;
    proc.on('exit', (code) => { if (srv === s) srv = null; resolve({ ready: false, error: code === 3 ? 'nojedi' : 'exit' }); for (const p of s.pending.values()) p.reject(new Error('NEXPY_STOPPED')); });
    proc.on('error', () => resolve({ ready: false, error: 'spawn' }));
  });
  proc.stdout.setEncoding('utf8');
  proc.stdout.on('data', (chunk) => {
    s.buf += chunk;
    let i;
    while ((i = s.buf.indexOf('\n')) >= 0) {
      const line = s.buf.slice(0, i); s.buf = s.buf.slice(i + 1);
      let msg; try { msg = JSON.parse(line); } catch { continue; }
      if ('ready' in msg) { s.onReady(msg); continue; }
      const p = s.pending.get(msg.id); if (!p) continue;
      s.pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error)); else p.resolve(msg.result);
    }
  });
  proc.stderr.on('data', () => {});
  srv = s;
  return s;
}

/* garante um servidor pronto para a pasta do projeto */
async function ensure(root) {
  if (srv && srv.root === root) { const r = await srv.ready; if (r.ready) return srv; }
  stop();
  const py = await findPython(root);
  if (!py) { notify({ state: 'nopython' }); throw new Error('NEXPY_NO_PYTHON'); }
  let s = start(root, py), r = await s.ready;
  if (!r.ready && r.error === 'nojedi') {
    stop();
    if (!(await install(py))) { notify({ state: 'installfail' }); throw new Error('NEXPY_INSTALL_FAIL'); }
    s = start(root, py); r = await s.ready;
  }
  if (!r.ready) { stop(); notify({ state: 'error' }); throw new Error('NEXPY_START_FAIL'); }
  notify({ state: 'ready', jedi: r.jedi, python: r.python });
  return s;
}

async function request(root, req, timeout = 20000) {
  const s = await ensure(root);
  const id = ++seq;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { s.pending.delete(id); reject(new Error('NEXPY_TIMEOUT')); }, timeout);
    s.pending.set(id, { resolve: (v) => { clearTimeout(timer); resolve(v); }, reject: (e) => { clearTimeout(timer); reject(e); } });
    s.proc.stdin.write(JSON.stringify({ ...req, id }) + '\n');
  });
}

module.exports = { init, request, stop, findPython, ensureDebugpy, installPkg };
