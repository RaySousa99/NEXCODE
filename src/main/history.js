/* NEXCODE — Linha do tempo: versões antigas dos arquivos guardadas automaticamente (mesmo sem Git).
   Fica em userData/history/<projeto>/<arquivo>/ — nada é escrito dentro do projeto. */
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const crypto = require('crypto');

const MAX_ENTRIES = 60, MAX_SIZE = 2 * 1024 * 1024, MERGE_MS = 60 * 1000;
let base = null;
const queues = new Map(); // grava um arquivo por vez (evita índice corrompido)

const hash = (s, n = 16) => crypto.createHash('sha1').update(String(s)).digest('hex').slice(0, n);
const normRoot = (root) => path.resolve(root).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
function dirOf(root, rel) { return path.join(base, hash(normRoot(root), 12), hash(String(rel).replace(/\\/g, '/'))); }

function init(userData) { base = path.join(userData, 'history'); }

async function readIndex(dir) {
  try { const idx = JSON.parse(await fsp.readFile(path.join(dir, 'index.json'), 'utf8')); return Array.isArray(idx.entries) ? idx : { entries: [] }; }
  catch { return { entries: [] }; }
}
async function writeIndex(dir, idx) {
  const tmp = path.join(dir, 'index.json.tmp');
  await fsp.writeFile(tmp, JSON.stringify(idx));
  await fsp.rename(tmp, path.join(dir, 'index.json'));
}
function serial(key, fn) {
  const prev = queues.get(key) || Promise.resolve();
  const next = prev.then(fn, fn);
  queues.set(key, next.catch(() => {}));
  return next;
}

/* guarda uma versão. reason: save | replace | ai | rename | restore | external */
function add(root, rel, text, reason = 'save', now = Date.now()) {
  if (!base || typeof text !== 'string' || text.length > MAX_SIZE || text.includes('\u0000')) return Promise.resolve(null);
  const dir = dirOf(root, rel);
  return serial(dir, async () => {
    await fsp.mkdir(dir, { recursive: true });
    const idx = await readIndex(dir);
    idx.rel = rel;
    const sum = hash(text, 20), last = idx.entries[0];
    if (last && last.sum === sum) return last; // igual à última versão
    // vários salvamentos seguidos (ex.: salvar automático) viram uma versão só
    if (last && reason === 'save' && last.reason === 'save' && now - last.time < MERGE_MS) {
      await fsp.writeFile(path.join(dir, last.id + '.txt'), text);
      Object.assign(last, { sum, time: now, size: Buffer.byteLength(text) });
      await writeIndex(dir, idx);
      return last;
    }
    const entry = { id: now.toString(36) + crypto.randomBytes(3).toString('hex'), time: now, reason, sum, size: Buffer.byteLength(text) };
    await fsp.writeFile(path.join(dir, entry.id + '.txt'), text);
    idx.entries.unshift(entry);
    for (const old of idx.entries.splice(MAX_ENTRIES)) await fsp.rm(path.join(dir, old.id + '.txt'), { force: true });
    await writeIndex(dir, idx);
    return entry;
  });
}

async function list(root, rel) {
  if (!base) return [];
  return (await readIndex(dirOf(root, rel))).entries.map(({ id, time, reason, size }) => ({ id, time, reason, size }));
}

async function read(root, rel, id) {
  if (!/^[a-z0-9]+$/i.test(String(id))) throw new Error('Versão inválida.');
  return fsp.readFile(path.join(dirOf(root, rel), id + '.txt'), 'utf8');
}

module.exports = { init, add, list, read, MAX_ENTRIES };
