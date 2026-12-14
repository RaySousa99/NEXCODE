const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const dj = require('../src/main/django.js');

test('coloca o app novo em INSTALLED_APPS respeitando aspas e recuo', () => {
  const src = 'INSTALLED_APPS = [\n    "django.contrib.admin",\n    "django.contrib.auth",\n]\nX = 1\n';
  const out = dj.addInstalledApp(src, 'loja');
  assert.match(out, /"django\.contrib\.auth",\n    "loja",\n\]/);
  assert.equal(dj.addInstalledApp(out, 'loja'), out);
  assert.match(dj.addInstalledApp("INSTALLED_APPS = ['a', 'b']", 'c'), /'b',\n\s+'c',\n\]/);
});

let django = true;
try { execFileSync('python3', ['-c', 'import django']); } catch { django = false; }

test('lê migrações pendentes, tabelas e linhas de um projeto Django de verdade', { skip: !django && 'Django não instalado' }, async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nex-dj-'));
  execFileSync('python3', ['-m', 'django', 'startproject', 'config', root]);
  const st = await dj.status(root);
  assert.ok(st.pending.length > 5);
  const mig = await dj.manage(root, 'migrate');
  assert.equal(mig.ok, true, mig.stderr);
  assert.equal((await dj.status(root)).pending.length, 0);
  const su = await dj.manage(root, 'createsuperuser', { username: 'admin', email: 'a@a.com', password: 'Senha!123' });
  assert.equal(su.ok, true, su.stderr);
  const t = await dj.tables(root);
  const users = t.tables.find((x) => x.name === 'auth_user');
  assert.equal(users.count, 1);
  assert.equal(users.model, 'auth.User');
  const r = await dj.rows(root, 'auth_user');
  assert.equal(r.rows[0][r.columns.indexOf('username')], 'admin');
  await assert.rejects(dj.rows(root, 'auth_user; DROP TABLE x'), /Tabela não encontrada/);
  const app = await dj.manage(root, 'startapp', { name: 'loja' });
  assert.equal(app.ok, true, app.stderr);
  await assert.rejects(dj.manage(root, 'startapp', { name: 'x; rm -rf /' }), /BAD_NAME/);
  assert.ok(dj.settingsFile(root).endsWith(path.join('config', 'settings.py')));
});
