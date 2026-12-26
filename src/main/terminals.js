// Terminais reais: usa node-pty (como o VS Code) e, se não estiver disponível, um modo simples por pipes
const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const { StringDecoder } = require('string_decoder');

let pty = null;
try { pty = require('@lydell/node-pty'); } catch { try { pty = require('node-pty'); } catch { pty = null; } }

const terms = new Map();
let nextId = 1;

function shellFor(kind) {
  if (process.platform === 'win32') {
    if (kind === 'cmd') return { file: 'cmd.exe', args: [], name: 'cmd' };
    if (kind === 'bash') {
      const gb = ['C:\\Program Files\\Git\\bin\\bash.exe', 'C:\\Program Files (x86)\\Git\\bin\\bash.exe'].find(p => fs.existsSync(p));
      if (gb) return { file: gb, args: ['--login', '-i'], name: 'bash' };
    }
    return { file: 'powershell.exe', args: ['-NoLogo', '-ExecutionPolicy', 'Bypass'], name: 'powershell' };
  }
  return { file: process.env.SHELL || '/bin/bash', args: ['-i'], name: path.basename(process.env.SHELL || 'bash') };
}

/* ambiente virtual do Python: .venv, venv, env ou qualquer pasta com pyvenv.cfg, procurando na pasta do terminal e
   subindo até a raiz do projeto */
const VENV_NAMES = ['.venv', 'venv', 'env', '.env', 'virtualenv'];
function venvIn(dir) {
  const win = process.platform === 'win32';
  for (const n of VENV_NAMES) {
    const v = path.join(dir, n);
    try { if (fs.statSync(v).isDirectory() && fs.existsSync(path.join(v, 'pyvenv.cfg')) && fs.existsSync(path.join(v, win ? 'Scripts' : 'bin'))) return v; } catch {}
  }
  return '';
}
function findVenv(cwd, root) {
  let dir = path.resolve(cwd);
  const stop = root ? path.resolve(root) : dir;
  for (let i = 0; i < 8; i++) {
    const v = venvIn(dir); if (v) return v;
    if (dir === stop || !dir.startsWith(stop)) break;
    const up = path.dirname(dir); if (up === dir) break; dir = up;
  }
  return root && path.resolve(root) !== path.resolve(cwd) ? venvIn(path.resolve(root)) : '';
}
/* ativa pelo ambiente (como o VS Code faz): python e pip já apontam para a venv desde o primeiro comando, sem depender
   de um comando digitado no tempo certo; o script activate ainda roda para mostrar o "(venv)" no começo da linha */
function venvEnv(venv) {
  const win = process.platform === 'win32';
  const bin = path.join(venv, win ? 'Scripts' : 'bin');
  const env = { ...process.env, VIRTUAL_ENV: venv, VIRTUAL_ENV_PROMPT: path.basename(venv) };
  const key = Object.keys(env).find((k) => k.toUpperCase() === 'PATH') || 'PATH';
  env[key] = bin + path.delimiter + (env[key] || '');
  delete env.PYTHONHOME;
  return env;
}
function venvShell(sh, venv) {
  const win = process.platform === 'win32';
  if (sh.name === 'powershell') {
    const ps1 = path.join(venv, 'Scripts', 'Activate.ps1');
    if (fs.existsSync(ps1)) return { ...sh, args: [...sh.args, '-NoExit', '-Command', `& '${ps1.replace(/'/g, "''")}'`] };
  }
  if (sh.name === 'cmd') {
    const bat = path.join(venv, 'Scripts', 'activate.bat');
    if (fs.existsSync(bat)) return { ...sh, args: ['/K', `"${bat}"`] };
  }
  return sh;
}
function activateLine(venv, shellName) {
  // bash (Linux, Mac ou Git Bash no Windows): o .bashrc pode trocar o PS1, então o source vai depois que o shell abre
  if (shellName === 'powershell' || shellName === 'cmd') return '';
  const win = process.platform === 'win32';
  const act = path.join(venv, win ? 'Scripts' : 'bin', 'activate');
  if (!fs.existsSync(act)) return '';
  const p = win ? act.replace(/\\/g, '/').replace(/^([A-Za-z]):/, (_, d) => '/' + d.toLowerCase()) : act;
  return ` source '${p.replace(/'/g, "'\\''")}'\n`;
}

/* Fechar o terminal encerra tudo o que rodou nele (ex.: python manage.py runserver), como no VS Code.
   Matar só o shell deixava o servidor vivo ocupando a porta. */
function killTree(pid) {
  if (!pid) return;
  if (process.platform === 'win32') {
    try { spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true, timeout: 5000 }); } catch {}
    return;
  }
  const children = new Map();
  try {
    const out = spawnSync('ps', ['-A', '-o', 'pid=,ppid='], { encoding: 'utf8', timeout: 3000 }).stdout || '';
    for (const line of out.split('\n')) {
      const [child, parent] = line.trim().split(/\s+/).map(Number);
      if (child && parent) children.set(parent, [...(children.get(parent) || []), child]);
    }
  } catch {}
  const all = [];
  const walk = (id) => { for (const c of children.get(id) || []) { walk(c); all.push(c); } };
  walk(pid); all.push(pid);
  for (const id of all) { try { process.kill(id, 'SIGTERM'); } catch {} }
  setTimeout(() => { for (const id of all) { try { process.kill(id, 'SIGKILL'); } catch {} } }, 1500).unref?.();
}

function create({ cwd, shell, cols, rows, venv, root }, send) {
  const id = nextId++;
  const dir = cwd && fs.existsSync(cwd) ? cwd : require('os').homedir();
  const venvDir = venv ? findVenv(dir, root && fs.existsSync(root) ? root : dir) : '';
  const sh = venvDir ? venvShell(shellFor(shell), venvDir) : shellFor(shell);
  const env = venvDir ? venvEnv(venvDir) : process.env;
  if (pty) {
    const p = pty.spawn(sh.file, sh.args, { name: 'xterm-256color', cols: cols || 80, rows: rows || 24, cwd: dir, env, useConpty: true });
    terms.set(id, { write: (d) => p.write(d), resize: (c, r) => { try { p.resize(c, r); } catch {} }, kill: () => { killTree(p.pid); try { p.kill(); } catch {} } });
    p.onData((d) => send('term:data', id, d));
    p.onExit(() => { terms.delete(id); send('term:exit', id); });
  } else {
    const p = spawn(sh.file, sh.args.filter(a => a !== '-i'), { cwd: dir, env, windowsHide: true });
    terms.set(id, { write: (d) => p.stdin.write(d.replace(/\r(?!\n)/g, '\r\n')), resize: () => {}, kill: () => { killTree(p.pid); try { p.kill(); } catch {} } });
    const stdoutDecoder = new StringDecoder('utf8');
    const stderrDecoder = new StringDecoder('utf8');
    p.stdout.on('data', (d) => { const text = stdoutDecoder.write(d); if (text) send('term:data', id, text); });
    p.stderr.on('data', (d) => { const text = stderrDecoder.write(d); if (text) send('term:data', id, text); });
    p.on('close', () => {
      const stdoutTail = stdoutDecoder.end(), stderrTail = stderrDecoder.end();
      if (stdoutTail) send('term:data', id, stdoutTail);
      if (stderrTail) send('term:data', id, stderrTail);
      terms.delete(id); send('term:exit', id);
    });
    p.on('error', (err) => { terms.delete(id); send('term:error', id, err.message); });
  }
  if (venvDir) { const a = activateLine(venvDir, sh.name); if (a) setTimeout(() => write(id, a), 600); }
  return { id, name: sh.name, mode: pty ? 'pty' : 'pipe', cwd: dir, venv: venvDir ? path.basename(venvDir) : '' };
}

const write = (id, d) => terms.get(id)?.write(d);
const resize = (id, c, r) => terms.get(id)?.resize(c, r);
const kill = (id) => { terms.get(id)?.kill(); terms.delete(id); };
const killAll = () => { for (const id of [...terms.keys()]) kill(id); };
const mode = () => (pty ? 'pty' : 'pipe');

module.exports = { findVenv, venvEnv, venvShell, activateLine, create, write, resize, kill, killAll, mode };
