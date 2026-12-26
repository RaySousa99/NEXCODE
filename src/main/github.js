// Conta do GitHub dentro do NEXCODE: um token salvo criptografado neste computador (ou o token do GitHub CLI, se ele
// estiver instalado e logado). O mesmo token serve para a API (foto, nome, repositórios, criar repositório, Gist)
// e para o git (push, pull, clone) por cabeçalho HTTP, sem depender do gerenciador de credenciais do Windows.
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const API = process.env.NEXCODE_GH_API || 'https://api.github.com'; // NEXCODE_GH_API: só para testes
let file = '', safe = null, cache = null, ghCache = null;

function init(userData, safeStorage) { file = path.join(userData, 'github-conta.json'); safe = safeStorage; }
function readStore() { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; } }
function writeStore(data) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(data, null, 2)); }
function encrypt(token) {
  try { if (safe?.isEncryptionAvailable()) return 'enc:' + safe.encryptString(token).toString('base64'); } catch {}
  return 'b64:' + Buffer.from(token).toString('base64');
}
function decrypt(value) {
  if (typeof value !== 'string') return '';
  try {
    if (value.startsWith('enc:')) return safe.decryptString(Buffer.from(value.slice(4), 'base64'));
    if (value.startsWith('b64:')) return Buffer.from(value.slice(4), 'base64').toString('utf8');
  } catch {}
  return '';
}
function run(cmd, args, timeout = 15000) {
  return new Promise((resolve) => execFile(cmd, args, { timeout, windowsHide: true, encoding: 'utf8', env: { ...process.env, GH_PROMPT_DISABLED: '1' } }, (err, stdout, stderr) =>
    resolve({ ok: !err, missing: err?.code === 'ENOENT', stdout: String(stdout || ''), stderr: String(stderr || '') })));
}
// token do GitHub CLI (gh auth token), guardado por 1 minuto para não chamar o gh a cada clique
async function ghToken() {
  if (ghCache && Date.now() - ghCache.at < 60000) return ghCache;
  const r = await run('gh', ['auth', 'token', '--hostname', 'github.com']);
  ghCache = { at: Date.now(), installed: !r.missing, token: r.ok ? r.stdout.trim() : '' };
  return ghCache;
}
async function token() {
  const st = readStore();
  const saved = decrypt(st.token);
  if (saved) return { token: saved, source: 'token' };
  if (st.ignoreGh) return { token: '', source: '' };
  const g = await ghToken();
  return g.token ? { token: g.token, source: 'gh' } : { token: '', source: '' };
}
function cleanToken(raw) {
  const t = String(raw || '').trim().replace(/^Bearer\s+/i, '');
  if (!/^(gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,}|[0-9a-f]{40})$/.test(t)) throw new Error('NEX_GH_TOKEN_FORMAT');
  return t;
}
async function request(tok, urlPath, opts = {}) {
  const url = /^https?:\/\//.test(urlPath) ? urlPath : API + urlPath;
  let res;
  try {
    res = await fetch(url, {
      method: opts.method || 'GET',
      headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'NEXCODE', ...(tok ? { Authorization: `Bearer ${tok}` } : {}), ...(opts.body ? { 'Content-Type': 'application/json' } : {}) },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      signal: AbortSignal.timeout(opts.timeout || 30000)
    });
  } catch (err) { throw new Error(err?.name === 'TimeoutError' ? 'NEX_GH_TIMEOUT' : 'NEX_GH_OFFLINE'); }
  const text = await res.text();
  let data = null; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (res.status === 401) throw new Error('NEX_GH_BAD_TOKEN');
  if (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0') throw new Error('NEX_GH_RATE');
  if (!res.ok) {
    const e = new Error((data && data.message) || `GitHub respondeu ${res.status}`);
    e.status = res.status; e.data = data; e.scopes = res.headers.get('x-oauth-scopes');
    throw e;
  }
  return { data, scopes: res.headers.get('x-oauth-scopes'), link: res.headers.get('link') || '' };
}
async function api(urlPath, opts = {}) {
  const t = await token();
  if (!t.token) throw new Error('NEX_GH_LOGIN');
  return (await request(t.token, urlPath, opts)).data;
}
// conta conectada: nome, login, foto, e-mail para os commits
async function account(force) {
  const t = await token();
  if (!t.token) { cache = null; const g = await ghToken(); return { connected: false, ghInstalled: g.installed }; }
  if (!force && cache && cache.key === t.token.slice(-8) && Date.now() - cache.at < 10 * 60000) return cache.value;
  try {
    const r = await request(t.token, '/user');
    const u = r.data;
    let email = u.email || '';
    if (!email) {
      try { const em = (await request(t.token, '/user/emails')).data; email = (em.find((x) => x.primary && x.verified) || em.find((x) => x.verified) || {}).email || ''; } catch {}
    }
    const value = {
      connected: true, source: t.source, login: u.login, name: u.name || u.login, avatar: u.avatar_url, url: u.html_url,
      email, noreply: `${u.id}+${u.login}@users.noreply.github.com`, scopes: (r.scopes || '').split(',').map((s) => s.trim()).filter(Boolean),
      publicRepos: u.public_repos, privateRepos: u.total_private_repos ?? null
    };
    cache = { key: t.token.slice(-8), at: Date.now(), value };
    return value;
  } catch (err) {
    if (/NEX_GH_BAD_TOKEN/.test(err.message)) return { connected: false, expired: true, source: t.source };
    if (/NEX_GH_OFFLINE|NEX_GH_TIMEOUT/.test(err.message) && cache?.value) return { ...cache.value, offline: true };
    throw err;
  }
}
async function login(raw) {
  const tok = cleanToken(raw);
  await request(tok, '/user'); // confere antes de salvar
  const st = readStore(); st.token = encrypt(tok); delete st.ignoreGh; writeStore(st);
  cache = null;
  return account(true);
}
function logout() {
  const st = readStore(); delete st.token; st.ignoreGh = true; writeStore(st);
  cache = null;
  return true;
}
// usar de novo o login do GitHub CLI depois de ter saído
function useGh() { const st = readStore(); delete st.ignoreGh; writeStore(st); ghCache = null; cache = null; return account(true); }

// repositórios da conta (dono, colaborador e organizações), os mais recentes primeiro
async function repos() {
  const out = [];
  for (let page = 1; page <= 5; page++) {
    const list = await api(`/user/repos?per_page=100&page=${page}&sort=pushed&affiliation=owner,collaborator,organization_member`);
    for (const r of list) out.push({
      full: r.full_name, name: r.name, owner: r.owner?.login, ownerAvatar: r.owner?.avatar_url, private: r.private, fork: r.fork, archived: r.archived,
      desc: r.description || '', lang: r.language || '', stars: r.stargazers_count, pushed: r.pushed_at, url: r.html_url, clone: r.clone_url, branch: r.default_branch,
      canPush: !!r.permissions?.push
    });
    if (list.length < 100) break;
  }
  return out;
}
async function createRepo({ name, description = '', priv = true }) {
  try {
    const r = await api('/user/repos', { method: 'POST', body: { name, description: String(description).slice(0, 300), private: !!priv, auto_init: false } });
    return { url: r.html_url, clone: r.clone_url, full: r.full_name, branch: r.default_branch };
  } catch (err) {
    if (err.status === 422 && /already exists|name already/i.test(JSON.stringify(err.data || ''))) throw new Error('NEX_REPO_EXISTS');
    if (err.status === 403 || err.status === 404) throw new Error('NEX_GH_SCOPE_REPO');
    throw err;
  }
}
// variáveis de ambiente do git para usar o token só em endereços https://github.com: não aparece na lista de
// processos do Windows e não fica salvo em nenhum arquivo (o credential.helper vazio evita a janela de senha)
async function gitEnv(remoteUrl) {
  if (remoteUrl && !/^https:\/\/([^@/]+@)?github\.com\//i.test(remoteUrl)) return {};
  const t = await token();
  if (!t.token) return {};
  const basic = Buffer.from(`x-access-token:${t.token}`).toString('base64');
  const base = Number(process.env.GIT_CONFIG_COUNT) || 0;
  return { GIT_CONFIG_COUNT: String(base + 2), [`GIT_CONFIG_KEY_${base}`]: 'credential.https://github.com.helper', [`GIT_CONFIG_VALUE_${base}`]: '', [`GIT_CONFIG_KEY_${base + 1}`]: 'http.https://github.com/.extraheader', [`GIT_CONFIG_VALUE_${base + 1}`]: `AUTHORIZATION: basic ${basic}` };
}
module.exports = { init, token, account, login, logout, useGh, api, repos, createRepo, gitEnv, cleanToken, ghToken };
