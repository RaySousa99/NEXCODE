// Configurações na nuvem: um Gist secreto na conta do GitHub da pessoa, usando o GitHub CLI (gh)
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

const DESC = 'NEXCODE · configurações sincronizadas';
const FILE = 'nexcode-settings.json';

function gh(args, opts = {}) {
  return new Promise((resolve) => {
    execFile('gh', args, { timeout: opts.timeout || 30000, windowsHide: true, maxBuffer: 8 * 1024 * 1024, encoding: 'utf8', env: { ...process.env, GH_PROMPT_DISABLED: '1' } }, (err, stdout, stderr) => {
      resolve({ ok: !err, missing: err?.code === 'ENOENT', stdout: String(stdout || ''), stderr: String(stderr || '') });
    });
  });
}
async function ready() {
  const r = await gh(['auth', 'status', '--hostname', 'github.com']);
  if (r.missing) throw new Error('NEX_NO_GH');
  if (!r.ok) throw new Error('NEX_GH_LOGIN');
  // o gist precisa da permissão "gist" no login do gh
  if (/Token scopes:/i.test(r.stdout + r.stderr) && !/\bgist\b/.test(r.stdout + r.stderr)) throw new Error('NEX_GH_SCOPE');
}
const fail = (r, msg) => { throw new Error((r.stderr || r.stdout || msg).trim().split('\n').pop() || msg); };
function tmpJson(name, data) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexsync-'));
  const file = path.join(dir, name);
  fs.writeFileSync(file, typeof data === 'string' ? data : JSON.stringify(data));
  return { file, done: () => fs.rmSync(dir, { recursive: true, force: true }) };
}
async function find() {
  const r = await gh(['api', 'gists', '--paginate', '-q', `.[] | select(.description == "${DESC}") | .id`]);
  if (!r.ok) fail(r, 'Não consegui ler seus Gists.');
  return r.stdout.split(/\r?\n/).map((x) => x.trim()).filter(Boolean)[0] || null;
}
async function create(content) {
  const t = tmpJson(FILE, content);
  try {
    const r = await gh(['gist', 'create', t.file, '--desc', DESC], { timeout: 60000 });
    if (!r.ok) fail(r, 'Não consegui criar o Gist.');
    const id = (/gist\.github\.com\/(?:[^/\s]+\/)?([0-9a-f]{20,})/i.exec(r.stdout + r.stderr) || [])[1];
    if (!id) throw new Error('Não consegui ler o endereço do Gist criado.');
    return id;
  } finally { t.done(); }
}
async function push(id, content) {
  if (!/^[0-9a-f]{20,}$/i.test(String(id))) throw new Error('NEX_SYNC_ID');
  const t = tmpJson('body.json', { description: DESC, files: { [FILE]: { content } } });
  try {
    const r = await gh(['api', '-X', 'PATCH', `gists/${id}`, '--input', t.file, '-q', '.updated_at'], { timeout: 60000 });
    if (!r.ok) { if (/404|Not Found/i.test(r.stderr)) throw new Error('NEX_SYNC_GONE'); fail(r, 'Não consegui enviar para o Gist.'); }
    return r.stdout.trim();
  } finally { t.done(); }
}
async function pull(id) {
  if (!/^[0-9a-f]{20,}$/i.test(String(id))) throw new Error('NEX_SYNC_ID');
  const r = await gh(['api', `gists/${id}`], { timeout: 60000 });
  if (!r.ok) { if (/404|Not Found/i.test(r.stderr)) throw new Error('NEX_SYNC_GONE'); fail(r, 'Não consegui ler o Gist.'); }
  const g = JSON.parse(r.stdout);
  const f = g.files?.[FILE];
  if (!f) return null;
  return { content: f.content, updated: g.updated_at, url: g.html_url };
}
// liga: usa o Gist que já existe (de outro computador) ou cria um com o conteúdo deste
async function enable(content) {
  await ready();
  const existing = await find();
  if (existing) { const remote = await pull(existing); return { id: existing, created: false, remote }; }
  return { id: await create(content), created: true, remote: null };
}
module.exports = { ready, find, create, push, pull, enable, DESC, FILE };
