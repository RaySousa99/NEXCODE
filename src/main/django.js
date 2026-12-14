/* Painel do Django: roda comandos do manage.py e do pip com o Python do projeto (.venv) e lê o banco
   pelo próprio Django (funciona com SQLite, PostgreSQL, MySQL...). Nada é digitado no terminal. */
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');

const MARK = '@@NEXCODE@@';

function pythonFor(root) {
  const win = process.platform === 'win32';
  for (const venv of ['.venv', 'venv', 'env']) {
    const file = win ? path.join(root, venv, 'Scripts', 'python.exe') : path.join(root, venv, 'bin', 'python');
    if (fs.existsSync(file)) return file;
  }
  return win ? 'python' : 'python3';
}

function run(root, args, { timeout = 180000, env = {} } = {}) {
  return new Promise((resolve) => {
    execFile(pythonFor(root), args, {
      cwd: root, timeout, windowsHide: true, maxBuffer: 16 * 1024 * 1024, encoding: 'utf8',
      env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1', ...env }
    }, (err, stdout, stderr) => resolve({ ok: !err, code: err?.code ?? 0, stdout: String(stdout || ''), stderr: String(stderr || ''), missing: err?.code === 'ENOENT' }));
  });
}

/* código Python rodado com "manage.py shell -c"; os parâmetros vão pela variável NEX_PARAMS (nunca colados no código) */
async function shellJson(root, code, params = {}) {
  const result = await run(root, ['manage.py', 'shell', '-c', code], { env: { NEX_PARAMS: JSON.stringify(params) } });
  const line = result.stdout.split(/\r?\n/).find((l) => l.startsWith(MARK));
  if (!line) throw new Error((result.stderr || result.stdout || 'O Django não respondeu.').trim().split(/\r?\n/).slice(-8).join('\n'));
  const data = JSON.parse(line.slice(MARK.length));
  if (data && data.error) throw new Error(data.error);
  return data;
}

const TABLES_PY = `
import json
from django.db import connection
from django.apps import apps
models = {m._meta.db_table: m._meta.app_label + "." + m.__name__ for m in apps.get_models()}
out = []
with connection.cursor() as c:
    for name in connection.introspection.table_names():
        try:
            c.execute("SELECT COUNT(*) FROM " + connection.ops.quote_name(name))
            count = c.fetchone()[0]
        except Exception:
            count = None
        out.append({"name": name, "model": models.get(name, ""), "count": count})
print("${MARK}" + json.dumps({"vendor": connection.vendor, "tables": out}))
`;

const ROWS_PY = `
import json, os, datetime, decimal, uuid
from django.db import connection
p = json.loads(os.environ["NEX_PARAMS"])
def val(v):
    if v is None or isinstance(v, (int, float, str, bool)): return v
    if isinstance(v, (bytes, memoryview)): return "<" + str(len(bytes(v))) + " bytes>"
    return str(v)
try:
    names = connection.introspection.table_names()
    if p["table"] not in names: raise Exception("Tabela não encontrada: " + p["table"])
    q = connection.ops.quote_name(p["table"])
    limit = max(1, min(int(p.get("limit", 100)), 500)); offset = max(0, int(p.get("offset", 0)))
    with connection.cursor() as c:
        c.execute("SELECT COUNT(*) FROM " + q); total = c.fetchone()[0]
        c.execute("SELECT * FROM " + q + " LIMIT %s OFFSET %s", [limit, offset])
        cols = [d[0] for d in c.description]
        rows = [[val(v) for v in r] for r in c.fetchall()]
    print("${MARK}" + json.dumps({"columns": cols, "rows": rows, "total": total, "offset": offset, "limit": limit}))
except Exception as e:
    print("${MARK}" + json.dumps({"error": str(e)}))
`;

const STATUS_PY = `
import json
from django.db import connections, DEFAULT_DB_ALIAS
from django.db.migrations.executor import MigrationExecutor
from django.apps import apps
from django.conf import settings
pending = []
try:
    ex = MigrationExecutor(connections[DEFAULT_DB_ALIAS])
    pending = [m.app_label + "." + m.name for m, _ in ex.migration_plan(ex.loader.graph.leaf_nodes())]
except Exception as e:
    pending = ["?" + str(e)]
local = []
import os
base = str(settings.BASE_DIR)
for cfg in apps.get_app_configs():
    if os.path.abspath(cfg.path).startswith(os.path.abspath(base)) and "site-packages" not in cfg.path:
        local.append({"label": cfg.label, "name": cfg.name, "path": os.path.relpath(cfg.path, base).replace(os.sep, "/")})
import django
print("${MARK}" + json.dumps({"pending": pending, "apps": local, "django": django.get_version(), "debug": settings.DEBUG, "database": settings.DATABASES["default"]["ENGINE"].split(".")[-1]}))
`;

const SAFE_NAME = /^[A-Za-z_][A-Za-z0-9_]{0,60}$/;
const SAFE_PKG = /^[A-Za-z0-9][A-Za-z0-9._\-\[\],<>=!~ ]{0,120}$/;

async function status(root) { return shellJson(root, STATUS_PY); }
async function tables(root) { return shellJson(root, TABLES_PY); }
async function rows(root, table, offset = 0, limit = 100) { return shellJson(root, ROWS_PY, { table: String(table), offset, limit }); }

async function manage(root, action, options = {}) {
  let args;
  if (action === 'makemigrations') args = ['manage.py', 'makemigrations'];
  else if (action === 'migrate') args = ['manage.py', 'migrate'];
  else if (action === 'check') args = ['manage.py', 'check'];
  else if (action === 'collectstatic') args = ['manage.py', 'collectstatic', '--noinput'];
  else if (action === 'showmigrations') args = ['manage.py', 'showmigrations'];
  else if (action === 'startapp') {
    if (!SAFE_NAME.test(options.name || '')) throw new Error('NEXCODE_DJANGO_BAD_NAME');
    args = ['manage.py', 'startapp', options.name];
  } else if (action === 'createsuperuser') {
    if (!/^[\w.@+-]{1,150}$/.test(options.username || '')) throw new Error('NEXCODE_DJANGO_BAD_USER');
    if (!options.password) throw new Error('NEXCODE_DJANGO_BAD_PASSWORD');
    args = ['manage.py', 'createsuperuser', '--noinput', '--username', options.username, '--email', options.email || ''];
    return run(root, args, { env: { DJANGO_SUPERUSER_PASSWORD: options.password } });
  } else throw new Error('Ação inválida.');
  return run(root, args);
}

async function pip(root, action, pkg) {
  if (action === 'list') {
    const r = await run(root, ['-m', 'pip', 'list', '--format=json', '--disable-pip-version-check']);
    if (!r.ok) throw new Error((r.stderr || r.stdout).trim());
    return JSON.parse(r.stdout.trim().split(/\r?\n/).pop() || '[]');
  }
  if (action === 'freeze') {
    const r = await run(root, ['-m', 'pip', 'freeze', '--disable-pip-version-check']);
    if (!r.ok) throw new Error((r.stderr || r.stdout).trim());
    fs.writeFileSync(path.join(root, 'requirements.txt'), r.stdout.replace(/\r\n/g, '\n'));
    return r;
  }
  if (action === 'requirements') return run(root, ['-m', 'pip', 'install', '-r', 'requirements.txt', '--disable-pip-version-check'], { timeout: 900000 });
  if (!SAFE_PKG.test(pkg || '')) throw new Error('NEXCODE_DJANGO_BAD_PACKAGE');
  const names = pkg.trim().split(/\s+/);
  if (action === 'install') return run(root, ['-m', 'pip', 'install', ...names, '--disable-pip-version-check'], { timeout: 900000 });
  if (action === 'uninstall') return run(root, ['-m', 'pip', 'uninstall', '-y', ...names, '--disable-pip-version-check']);
  throw new Error('Ação inválida.');
}

/* coloca o app novo em INSTALLED_APPS no settings.py */
function addInstalledApp(source, appName) {
  const m = source.match(/INSTALLED_APPS\s*=\s*[\[(]([\s\S]*?)[\])]/);
  if (!m) return null;
  if (new RegExp(`["']${appName}(\\.apps\\.\\w+)?["']`).test(m[1])) return source;
  const body = m[1];
  const indent = (body.match(/\n([ \t]+)["']/) || [, '    '])[1];
  const quote = /"/.test(body) && !/'/.test(body) ? '"' : (body.match(/["']/) || ["'"])[0];
  const trimmed = body.replace(/\s*$/, '');
  const sep = trimmed.endsWith(',') || trimmed === '' ? '' : ',';
  const newBody = `${trimmed}${sep}\n${indent}${quote}${appName}${quote},\n`;
  const start = m.index + m[0].indexOf(m[1]);
  return source.slice(0, start) + newBody + source.slice(start + body.length);
}

function settingsFile(root) {
  try {
    const manage = fs.readFileSync(path.join(root, 'manage.py'), 'utf8');
    const mod = (manage.match(/DJANGO_SETTINGS_MODULE['"]\s*,\s*['"]([\w.]+)['"]/) || [])[1];
    if (mod) {
      const file = path.join(root, ...mod.split('.')) + '.py';
      if (fs.existsSync(file)) return file;
    }
  } catch {}
  return null;
}

module.exports = { pythonFor, run, status, tables, rows, manage, pip, addInstalledApp, settingsFile };
