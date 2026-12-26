const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const t = require('../src/main/terminals');

function fakeVenv(dir, name) {
  const v = path.join(dir, name);
  fs.mkdirSync(path.join(v, process.platform === 'win32' ? 'Scripts' : 'bin'), { recursive: true });
  fs.writeFileSync(path.join(v, 'pyvenv.cfg'), 'home = /usr/bin\n');
  return v;
}
test('acha venv, .venv ou env (com pyvenv.cfg) subindo da subpasta até a raiz do projeto', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nexvenv-'));
  fs.mkdirSync(path.join(root, 'src', 'app'), { recursive: true });
  assert.strictEqual(t.findVenv(path.join(root, 'src', 'app'), root), '');
  fs.mkdirSync(path.join(root, 'env')); // pasta "env" sem pyvenv.cfg não é venv
  assert.strictEqual(t.findVenv(root, root), '');
  const v = fakeVenv(root, 'venv');
  assert.strictEqual(t.findVenv(path.join(root, 'src', 'app'), root), v);
  const dot = fakeVenv(root, '.venv');
  assert.strictEqual(t.findVenv(root, root), dot, '.venv tem preferência');
  // não sobe além da raiz do projeto
  const inner = fs.mkdtempSync(path.join(os.tmpdir(), 'nexvenv2-'));
  assert.strictEqual(t.findVenv(inner, inner), '');
});
test('ambiente da venv: PATH com a pasta de scripts primeiro e VIRTUAL_ENV', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nexvenv3-'));
  const v = fakeVenv(root, 'venv');
  const env = t.venvEnv(v);
  const key = Object.keys(env).find((k) => k.toUpperCase() === 'PATH');
  assert.ok(env[key].startsWith(path.join(v, process.platform === 'win32' ? 'Scripts' : 'bin') + path.delimiter));
  assert.strictEqual(env.VIRTUAL_ENV, v);
  assert.strictEqual(env.PYTHONHOME, undefined);
});
test('PowerShell e cmd recebem o script de ativação na abertura', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "nex venv's-"));
  const v = path.join(root, 'venv'); fs.mkdirSync(path.join(v, 'Scripts'), { recursive: true });
  fs.writeFileSync(path.join(v, 'Scripts', 'Activate.ps1'), ''); fs.writeFileSync(path.join(v, 'Scripts', 'activate.bat'), '');
  const ps = t.venvShell({ file: 'powershell.exe', args: ['-NoLogo', '-ExecutionPolicy', 'Bypass'], name: 'powershell' }, v);
  assert.deepStrictEqual(ps.args.slice(0, 4), ['-NoLogo', '-ExecutionPolicy', 'Bypass', '-NoExit']);
  assert.strictEqual(ps.args[5], `& '${path.join(v, 'Scripts', 'Activate.ps1').replace(/'/g, "''")}'`);
  const cmd = t.venvShell({ file: 'cmd.exe', args: [], name: 'cmd' }, v);
  assert.deepStrictEqual(cmd.args, ['/K', `"${path.join(v, 'Scripts', 'activate.bat')}"`]);
  assert.strictEqual(t.activateLine(v, 'powershell'), '');
});
