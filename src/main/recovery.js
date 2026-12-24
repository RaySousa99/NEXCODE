// Cópias de segurança de arquivos com alterações não salvas.
// Se o NEXCODE ou o computador desligar de repente, o texto fica em userData/recovery
// e é oferecido de volta na próxima abertura do projeto (ou do arquivo avulso).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

let dir = null;
const MAX_TEXT = 20 * 1024 * 1024;

function init(userData) { dir = path.join(userData, 'recovery'); }
const fileFor = (key) => path.join(dir, crypto.createHash('sha1').update(String(key)).digest('hex').slice(0, 20) + '.json');
const norm = (p) => path.resolve(String(p || '')).replace(/[\\/]+$/, '').toLowerCase();

function put(entry) {
  if (!dir || !entry || !entry.key || typeof entry.text !== 'string' || entry.text.length > MAX_TEXT) return false;
  fs.mkdirSync(dir, { recursive: true });
  const data = { key: String(entry.key), root: entry.root || null, rel: entry.rel || null, loose: !!entry.loose, text: entry.text, at: Date.now() };
  const file = fileFor(data.key), tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data));
  fs.renameSync(tmp, file);
  return true;
}

function drop(key) {
  if (!dir) return false;
  try { fs.unlinkSync(fileFor(key)); return true; } catch { return false; }
}

function readAll() {
  if (!dir || !fs.existsSync(dir)) return [];
  const out = [];
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith('.json')) continue;
    const file = path.join(dir, name);
    try { const data = JSON.parse(fs.readFileSync(file, 'utf8')); if (data && data.key && typeof data.text === 'string') out.push({ ...data, file }); else fs.unlinkSync(file); }
    catch { try { fs.unlinkSync(file); } catch {} }
  }
  return out;
}

// Diz o que existe para restaurar: num projeto (root) ou entre os arquivos avulsos (loose).
// Cópias iguais ao que já está no disco são apagadas sem perguntar.
// readDisk(entry) devolve o texto atual do arquivo, ou null se ele não existe mais.
function pending({ root = null, loose = false } = {}, readDisk) {
  const want = root ? norm(root) : null;
  const list = [];
  for (const e of readAll()) {
    if (loose ? !e.loose : (e.loose || !e.root || norm(e.root) !== want)) continue;
    let disk = null;
    try { disk = readDisk ? readDisk(e) : null; } catch { disk = null; }
    if (disk !== null && disk === e.text) { try { fs.unlinkSync(e.file); } catch {} continue; }
    list.push({ key: e.key, root: e.root, rel: e.rel, loose: e.loose, at: e.at, text: e.text, missing: disk === null, bytes: Buffer.byteLength(e.text) });
  }
  return list.sort((a, b) => b.at - a.at);
}

// Projetos (fora o atual) que ainda têm cópias guardadas, para avisar na tela inicial.
function projects() {
  const seen = new Map();
  for (const e of readAll()) if (!e.loose && e.root) { const k = norm(e.root); const cur = seen.get(k) || { root: e.root, n: 0, at: 0 }; cur.n++; cur.at = Math.max(cur.at, e.at); seen.set(k, cur); }
  return [...seen.values()];
}

module.exports = { init, put, drop, pending, projects, _fileFor: fileFor };
