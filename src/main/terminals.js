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

function activateCmd(cwd, shellName) {
  const win = process.platform === 'win32';
  const dir = path.join(cwd, '.venv', win ? 'Scripts' : 'bin');
  if (!fs.existsSync(dir)) return '';
  if (shellName === 'powershell') return '.venv\\Scripts\\Activate.ps1\r';
  if (shellName === 'cmd') return '.venv\\Scripts\\activate.bat\r';
  return win ? 'source .venv/Scripts/activate\n' : 'source .venv/bin/activate\n';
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

function create({ cwd, shell, cols, rows, venv }, send) {
  const id = nextId++;
  const sh = shellFor(shell);
  const dir = cwd && fs.existsSync(cwd) ? cwd : require('os').homedir();
  if (pty) {
    const p = pty.spawn(sh.file, sh.args, { name: 'xterm-256color', cols: cols || 80, rows: rows || 24, cwd: dir, env: process.env, useConpty: true });
    terms.set(id, { write: (d) => p.write(d), resize: (c, r) => { try { p.resize(c, r); } catch {} }, kill: () => { killTree(p.pid); try { p.kill(); } catch {} } });
    p.onData((d) => send('term:data', id, d));
    p.onExit(() => { terms.delete(id); send('term:exit', id); });
  } else {
    const p = spawn(sh.file, sh.args.filter(a => a !== '-i'), { cwd: dir, env: process.env, windowsHide: true });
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
  if (venv) { const a = activateCmd(dir, sh.name); if (a) setTimeout(() => write(id, a), 400); }
  return { id, name: sh.name, mode: pty ? 'pty' : 'pipe', cwd: dir };
}

const write = (id, d) => terms.get(id)?.write(d);
const resize = (id, c, r) => terms.get(id)?.resize(c, r);
const kill = (id) => { terms.get(id)?.kill(); terms.delete(id); };
const killAll = () => { for (const id of [...terms.keys()]) kill(id); };
const mode = () => (pty ? 'pty' : 'pipe');

module.exports = { create, write, resize, kill, killAll, mode };
