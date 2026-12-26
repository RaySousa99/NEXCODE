// Túnel remoto: o computador que liga o acesso guarda o link (com a chave) num Gist secreto da conta do GitHub,
// e os outros computadores da mesma conta veem a lista e entram com um clique.
const os = require('os');
const github = require('./github');
const DESC = 'NEXCODE · túneis remotos';
const FILE = 'tuneis.json';
let gistId = null;
const machine = () => process.env.NEXCODE_MACHINE || os.hostname(); // NEXCODE_MACHINE: só para testes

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
async function read() {
  const g = await findGist();
  if (!g) return { g: null, list: [] };
  const gist = await github.api(`/gists/${g}`);
  let list = []; try { list = JSON.parse(gist.files?.[FILE]?.content || '[]'); } catch {}
  return { g, list: Array.isArray(list) ? list : [] };
}
async function write(g, list) {
  const content = JSON.stringify(list, null, 1);
  if (g) return github.api(`/gists/${g}`, { method: 'PATCH', body: { files: { [FILE]: { content } } } });
  const r = await github.api('/gists', { method: 'POST', body: { description: DESC, public: false, files: { [FILE]: { content } } } });
  gistId = r.id; return r;
}
async function publish({ link, project }) {
  if (!/^wss?:\/\/.+[?&]k=/.test(String(link || ''))) throw new Error('NEX_LIVE_LINK');
  const { g, list } = await read();
  const next = list.filter((x) => x.machine !== machine());
  next.push({ machine: machine(), project: String(project || '').slice(0, 120), link, at: Date.now(), os: process.platform });
  await write(g, next);
  return true;
}
async function unpublish() {
  const { g, list } = await read();
  if (!g) return true;
  const next = list.filter((x) => x.machine !== machine());
  if (next.length !== list.length) await write(g, next);
  return true;
}
// lista sem este computador; túneis com mais de 3 dias são descartados (o link do Cloudflare muda a cada vez)
async function list() {
  const { list } = await read();
  return list.filter((x) => x.machine !== machine() && Date.now() - (x.at || 0) < 3 * 86400e3).sort((a, b) => b.at - a.at);
}
module.exports = { publish, unpublish, list, machine };
