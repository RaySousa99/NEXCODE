/* NEXCODE — modelos de IA que rodam no próprio computador (sem internet depois de baixar).
   Baixados uma única vez para userData/models e conferidos pela impressão digital (SHA-256). */
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const crypto = require('crypto');

/* remover fundo: U²-Net "silueta" (Apache 2.0), o mesmo usado pelo rembg */
const MODELS = {
  'remove-bg': {
    file: 'silueta.onnx',
    url: 'https://github.com/danielgatis/rembg/releases/download/v0.0.0/silueta.onnx',
    sha256: '75da6c8d2f8096ec743d071951be73b4a8bc7b3e51d9a6625d63644f90ffeedb',
    size: 44173029
  }
};
let base = null;
const jobs = new Map();
function init(userData) { base = path.join(userData, 'models'); }

async function sha256(file) {
  const h = crypto.createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) h.update(chunk);
  return h.digest('hex');
}

async function download(m, onProgress) {
  await fsp.mkdir(base, { recursive: true });
  const dest = path.join(base, m.file), tmp = dest + '.parcial';
  const res = await fetch(m.url, { redirect: 'follow' });
  if (!res.ok || !res.body) throw new Error(`Não deu para baixar o modelo (HTTP ${res.status}).`);
  const total = Number(res.headers.get('content-length')) || m.size;
  const out = fs.createWriteStream(tmp);
  let got = 0, last = 0;
  try {
    for await (const chunk of res.body) {
      got += chunk.length;
      if (!out.write(chunk)) await new Promise((r) => out.once('drain', r));
      const pct = Math.floor((got / total) * 100);
      if (pct !== last) { last = pct; onProgress?.(pct); }
    }
  } finally { await new Promise((r) => out.end(r)); }
  if ((await sha256(tmp)) !== m.sha256) { await fsp.rm(tmp, { force: true }); throw new Error('O arquivo do modelo veio corrompido. Tente de novo.'); }
  await fsp.rename(tmp, dest);
  return dest;
}

/* devolve o caminho do modelo, baixando se precisar */
async function ensure(name, onProgress) {
  const m = MODELS[name]; if (!m) throw new Error('Modelo desconhecido.');
  const dest = path.join(base, m.file);
  try { if ((await fsp.stat(dest)).size === m.size) return dest; } catch {}
  if (!jobs.has(name)) jobs.set(name, download(m, onProgress).finally(() => jobs.delete(name)));
  return jobs.get(name);
}
async function read(name, onProgress) { return fsp.readFile(await ensure(name, onProgress)); }
async function has(name) { const m = MODELS[name]; try { return (await fsp.stat(path.join(base, m.file))).size === m.size; } catch { return false; } }

module.exports = { init, ensure, read, has, MODELS };
