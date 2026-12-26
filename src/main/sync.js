// Configurações na nuvem: um Gist secreto na conta do GitHub da pessoa, usando a conta conectada no NEXCODE
// (o token salvo ou o login do GitHub CLI)
const github = require('./github');

const DESC = 'NEXCODE · configurações sincronizadas';
const FILE = 'nexcode-settings.json';

async function ready() {
  const t = await github.token();
  if (!t.token) throw new Error('NEX_GH_LOGIN');
  // o gist precisa da permissão "gist" (tokens finos do GitHub não acessam Gists)
  const acc = await github.account();
  if (!acc.connected) throw new Error(acc.expired ? 'NEX_GH_BAD_TOKEN' : 'NEX_GH_LOGIN');
  if (acc.scopes?.length && !acc.scopes.includes('gist')) throw new Error('NEX_GH_SCOPE');
}
const gone = (err) => { if (err?.status === 404) throw new Error('NEX_SYNC_GONE'); if (err?.status === 403) throw new Error('NEX_GH_SCOPE'); throw err; };
async function find() {
  for (let page = 1; page <= 10; page++) {
    const list = await github.api(`/gists?per_page=100&page=${page}`).catch(gone);
    const hit = list.find((g) => g.description === DESC);
    if (hit) return hit.id;
    if (list.length < 100) break;
  }
  return null;
}
async function create(content) {
  const g = await github.api('/gists', { method: 'POST', body: { description: DESC, public: false, files: { [FILE]: { content } } }, timeout: 60000 }).catch(gone);
  if (!g?.id) throw new Error('Não consegui ler o endereço do Gist criado.');
  return g.id;
}
async function push(id, content) {
  if (!/^[0-9a-f]{20,}$/i.test(String(id))) throw new Error('NEX_SYNC_ID');
  const g = await github.api(`/gists/${id}`, { method: 'PATCH', body: { description: DESC, files: { [FILE]: { content } } }, timeout: 60000 }).catch(gone);
  return g.updated_at;
}
async function pull(id) {
  if (!/^[0-9a-f]{20,}$/i.test(String(id))) throw new Error('NEX_SYNC_ID');
  const g = await github.api(`/gists/${id}`, { timeout: 60000 }).catch(gone);
  const f = g.files?.[FILE];
  if (!f) return null;
  let content = f.content;
  if (f.truncated && f.raw_url) content = await (await fetch(f.raw_url)).text();
  return { content, updated: g.updated_at, url: g.html_url };
}
// liga: usa o Gist que já existe (de outro computador) ou cria um com o conteúdo deste
async function enable(content) {
  await ready();
  const existing = await find();
  if (existing) { const remote = await pull(existing); return { id: existing, created: false, remote }; }
  return { id: await create(content), created: true, remote: null };
}
module.exports = { ready, find, create, push, pull, enable, DESC, FILE };
