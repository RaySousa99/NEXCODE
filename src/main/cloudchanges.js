// Alterações na nuvem: guarda o que mudou e ainda não tem commit (diff + arquivos novos) num Gist secreto da conta
// do GitHub conectada, para continuar o trabalho em outro computador. Um arquivo por projeto dentro do mesmo Gist.
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');
const github = require('./github');

const DESC = 'NEXCODE · alterações na nuvem';
const LIMITS = { file: 1024 * 1024, total: 8 * 1024 * 1024, files: 300 };
let gistId = null;
const hostName = () => process.env.NEXCODE_MACHINE || os.hostname(); // NEXCODE_MACHINE: só para testes

function git(cwd, args, opts = {}) {
  return new Promise((resolve) => execFile('git', ['-C', cwd, ...args], { maxBuffer: 64 * 1024 * 1024, windowsHide: true, encoding: opts.buffer ? 'buffer' : 'utf8', timeout: opts.timeout || 60000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } }, (err, stdout, stderr) =>
    resolve({ ok: !err, missing: err?.code === 'ENOENT', stdout: opts.buffer ? stdout : String(stdout || ''), stderr: String(stderr || '') })));
}
function gitInput(cwd, args, input) {
  return new Promise((resolve) => {
    const child = require('child_process').spawn('git', ['-C', cwd, ...args], { windowsHide: true });
    let err = '';
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', (e) => resolve({ ok: false, stderr: e.message }));
    child.on('close', (code) => resolve({ ok: code === 0, stderr: err }));
    child.stdin.end(input);
  });
}
/* identificação do projeto: o endereço do remoto (igual em todos os computadores) ou, sem remoto, o nome da pasta */
async function identity(root) {
  const top = await git(root, ['rev-parse', '--show-toplevel']);
  if (top.missing) throw new Error('NEX_NO_GIT');
  if (!top.ok) throw new Error('NEX_CC_NOT_REPO');
  const dir = top.stdout.trim();
  const remote = (await git(dir, ['remote', 'get-url', 'origin'])).stdout.trim();
  const norm = remote.replace(/^git@github\.com:/i, 'https://github.com/').replace(/^https?:\/\/[^@/]+@/, 'https://').replace(/\.git$/i, '').toLowerCase();
  const label = norm ? norm.replace(/^https?:\/\/(www\.)?/, '') : path.basename(dir);
  const key = crypto.createHash('sha1').update(norm || 'pasta:' + path.basename(dir).toLowerCase()).digest('hex').slice(0, 16);
  return { dir, key, label, remote: norm };
}
async function findGist() {
  if (gistId) return gistId;
  for (let page = 1; page <= 10; page++) {
    const list = await github.api(`/gists?per_page=100&page=${page}`);
    const hit = list.find((g) => g.description === DESC);
    if (hit) return (gistId = hit.id);
    if (list.length < 100) break;
  }
  return null;
}
/* o que mudou no projeto: diff de tudo que tem commit + arquivos novos que não estão no .gitignore */
async function collect(root) {
  const id = await identity(root);
  const head = await git(id.dir, ['rev-parse', 'HEAD']);
  const base = head.ok ? head.stdout.trim() : '';
  const branch = (await git(id.dir, ['branch', '--show-current'])).stdout.trim();
  const diff = base ? await git(id.dir, ['diff', '--binary', 'HEAD']) : { ok: true, stdout: '' };
  if (!diff.ok) throw new Error((diff.stderr || 'git diff falhou').trim());
  const others = await git(id.dir, ['ls-files', '--others', '--exclude-standard', '-z']);
  const untracked = [], skipped = [];
  let total = Buffer.byteLength(diff.stdout);
  for (const rel of others.stdout.split('\0').filter(Boolean)) {
    if (untracked.length >= LIMITS.files) { skipped.push(rel); continue; }
    let st; try { st = fs.statSync(path.join(id.dir, rel)); } catch { continue; }
    if (!st.isFile() || st.size > LIMITS.file || total + st.size > LIMITS.total) { skipped.push(rel); continue; }
    untracked.push({ path: rel.replace(/\\/g, '/'), b64: fs.readFileSync(path.join(id.dir, rel)).toString('base64') });
    total += st.size;
  }
  if (total > LIMITS.total) throw new Error('NEX_CC_TOO_BIG');
  const changed = diff.stdout ? (diff.stdout.match(/^diff --git /gm) || []).length : 0;
  return { id, data: { nexcode: 'cloud-changes', v: 1, project: id.label, remote: id.remote, branch, base, patch: diff.stdout, untracked, skipped, files: changed + untracked.length, at: Date.now(), machine: hostName() } };
}
/* envia as alterações do projeto (vazio = apaga o que tinha na nuvem para este projeto) */
async function save(root) {
  const { id, data } = await collect(root);
  const name = `${id.key}.json`;
  const g = await findGist();
  if (!data.files) {
    if (g) await github.api(`/gists/${g}`, { method: 'PATCH', body: { files: { [name]: null } } }).catch(() => {});
    return { saved: false, empty: true, project: id.label };
  }
  const content = JSON.stringify(data);
  if (!g) {
    const r = await github.api('/gists', { method: 'POST', body: { description: DESC, public: false, files: { [name]: { content } } }, timeout: 120000 });
    gistId = r.id;
  } else {
    await github.api(`/gists/${g}`, { method: 'PATCH', body: { files: { [name]: { content } } }, timeout: 120000 });
  }
  return { saved: true, files: data.files, skipped: data.skipped, project: id.label, at: data.at };
}
async function readEntry(g, name) {
  const gist = await github.api(`/gists/${g}`, { timeout: 60000 });
  const f = gist.files?.[name];
  if (!f) return null;
  let content = f.content;
  if (f.truncated && f.raw_url) content = await (await fetch(f.raw_url)).text();
  try { return JSON.parse(content); } catch { return null; }
}
/* tem alteração guardada para este projeto? (sem baixar o conteúdo inteiro quando dá) */
async function peek(root) {
  const id = await identity(root);
  const g = await findGist();
  if (!g) return { has: false, project: id.label };
  const data = await readEntry(g, `${id.key}.json`);
  if (!data) return { has: false, project: id.label };
  return { has: true, project: id.label, at: data.at, machine: data.machine, files: data.files, branch: data.branch, sameMachine: data.machine === hostName() };
}
/* aplica as alterações guardadas: o diff com 3-way (resolve se o commit base for diferente) e os arquivos novos */
async function restore(root, opts = {}) {
  const id = await identity(root);
  const g = await findGist();
  const data = g ? await readEntry(g, `${id.key}.json`) : null;
  if (!data) throw new Error('NEX_CC_NOTHING');
  const status = await git(id.dir, ['status', '--porcelain']);
  if (status.stdout.trim() && !opts.force) throw new Error('NEX_CC_DIRTY');
  const result = { applied: 0, created: [], kept: [], conflicts: false };
  if (data.patch) {
    let r = await gitInput(id.dir, ['apply', '--3way', '--whitespace=nowarn', '-'], data.patch);
    if (!r.ok) r = await gitInput(id.dir, ['apply', '--reject', '--whitespace=nowarn', '-'], data.patch);
    if (!r.ok && !/Applied patch .* with conflicts|rejected/i.test(r.stderr)) throw new Error('NEX_CC_APPLY:' + r.stderr.trim().split('\n').slice(-2).join(' '));
    result.conflicts = !r.ok || /conflict/i.test(r.stderr);
    result.applied = (data.patch.match(/^diff --git /gm) || []).length;
  }
  for (const f of data.untracked || []) {
    const rel = String(f.path || '');
    if (!rel || rel.includes('..') || path.isAbsolute(rel)) continue;
    const abs = path.join(id.dir, rel);
    const buf = Buffer.from(f.b64 || '', 'base64');
    if (fs.existsSync(abs)) { if (!fs.readFileSync(abs).equals(buf)) result.kept.push(rel); continue; }
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, buf);
    result.created.push(rel);
  }
  return { ...result, machine: data.machine, at: data.at, branch: data.branch };
}
/* lista o que está guardado (todos os projetos) */
async function list() {
  const g = await findGist();
  if (!g) return [];
  const gist = await github.api(`/gists/${g}`, { timeout: 60000 });
  const out = [];
  for (const [name, f] of Object.entries(gist.files || {})) {
    let d = null; try { d = JSON.parse(f.truncated ? '{}' : f.content); } catch {}
    out.push({ key: name.replace(/\.json$/, ''), project: d?.project || name, at: d?.at || 0, machine: d?.machine || '', files: d?.files || 0 });
  }
  return out.sort((a, b) => b.at - a.at);
}
async function clear(root) {
  const id = await identity(root);
  const g = await findGist();
  if (g) await github.api(`/gists/${g}`, { method: 'PATCH', body: { files: { [`${id.key}.json`]: null } } }).catch(() => {});
  return true;
}
module.exports = { identity, collect, save, peek, restore, list, clear, DESC };
