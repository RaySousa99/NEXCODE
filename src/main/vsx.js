/* NEXCODE — extensões do VS Code vindas da Open VSX (a loja aberta usada pelo VSCodium, Cursor etc.).
   Instala o .vsix em userData/extensions/<editor>.<nome>/ e lê as partes que o NEXCODE entende:
   temas de cores, temas de ícones, snippets, linguagens e gramáticas (realce de sintaxe). */
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const zlib = require('zlib');

const API = 'https://open-vsx.org/api';
let base = null;
function init(userData) { base = path.join(userData, 'extensions'); }

async function getJson(url) {
  const r = await fetch(url, { headers: { accept: 'application/json' } });
  if (!r.ok) throw new Error(`A loja de extensões respondeu ${r.status}.`);
  return r.json();
}
const card = (e) => ({
  id: `${e.namespace}.${e.name}`, namespace: e.namespace, name: e.name, displayName: e.displayName || e.name, description: e.description || '',
  version: e.version, icon: e.files?.icon || '', downloads: e.downloadCount || 0, rating: e.averageRating || 0, verified: !!e.verified
});
async function search(query, offset = 0) {
  const q = new URLSearchParams({ query: String(query || ''), size: '30', offset: String(offset | 0), sortBy: query ? 'relevance' : 'downloadCount', sortOrder: 'desc' });
  const r = await getJson(`${API}/-/search?${q}`);
  return { total: r.totalSize || 0, items: (r.extensions || []).map(card) };
}
async function details(namespace, name) {
  const e = await getJson(`${API}/${encodeURIComponent(namespace)}/${encodeURIComponent(name)}`);
  let readme = '';
  if (e.files?.readme) { try { const r = await fetch(e.files.readme); if (r.ok) readme = (await r.text()).slice(0, 60000); } catch {} }
  return { ...card(e), categories: e.categories || [], tags: e.tags || [], license: e.license || '', repository: e.repository || '', publishedBy: e.publishedBy?.loginName || '', readme, download: e.files?.download || '' };
}

/* ---------- .vsix (zip) sem bibliotecas extras ---------- */
function readZip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('Pacote da extensão inválido.');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const entries = [];
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('Pacote da extensão inválido.');
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), usize = buf.readUInt32LE(p + 24);
    const nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32), local = buf.readUInt32LE(p + 42);
    entries.push({ name: buf.toString('utf8', p + 46, p + 46 + nlen), method, csize, usize, local });
    p += 46 + nlen + xlen + clen;
  }
  const data = (e) => {
    const l = e.local, start = l + 30 + buf.readUInt16LE(l + 26) + buf.readUInt16LE(l + 28);
    const raw = buf.subarray(start, start + e.csize);
    return e.method === 0 ? raw : zlib.inflateRawSync(raw, { maxOutputLength: 64 * 1024 * 1024 });
  };
  return { entries, data };
}
const extDir = (id) => {
  if (!/^[\w.-]+$/.test(String(id)) || id.includes('..')) throw new Error('Extensão inválida.');
  return path.join(base, id);
};

async function install(namespace, name, onProgress) {
  const d = await details(namespace, name);
  if (!d.download) throw new Error('Esta extensão não tem pacote para baixar.');
  onProgress?.({ stage: 'download', pct: 0 });
  const r = await fetch(d.download);
  if (!r.ok || !r.body) throw new Error(`Não deu para baixar a extensão (HTTP ${r.status}).`);
  const total = Number(r.headers.get('content-length')) || 0, parts = [];
  let got = 0, last = -1;
  for await (const chunk of r.body) {
    parts.push(chunk); got += chunk.length;
    if (got > 120 * 1024 * 1024) throw new Error('A extensão é grande demais.');
    const pct = total ? Math.floor((got / total) * 100) : 0; if (pct !== last) { last = pct; onProgress?.({ stage: 'download', pct }); }
  }
  onProgress?.({ stage: 'extract' });
  const zip = readZip(Buffer.concat(parts));
  const dir = extDir(`${namespace}.${name}`), tmp = dir + '.novo';
  await fsp.rm(tmp, { recursive: true, force: true });
  let written = 0, files = 0;
  for (const e of zip.entries) {
    if (!e.name.startsWith('extension/') || e.name.endsWith('/')) continue;
    const rel = e.name.slice('extension/'.length);
    // código e dependências não são usados pelo NEXCODE: não precisa extrair
    if (/(^|\/)node_modules\//.test(rel) || /\.(map|ts|d\.ts)$/.test(rel) && !/\.json$/.test(rel)) continue;
    const target = path.join(tmp, rel);
    if (!target.startsWith(tmp + path.sep)) continue; // caminho malicioso
    written += e.usize; files++;
    if (written > 150 * 1024 * 1024 || files > 30000) throw new Error('A extensão é grande demais.');
    await fsp.mkdir(path.dirname(target), { recursive: true });
    await fsp.writeFile(target, zip.data(e));
  }
  if (!fs.existsSync(path.join(tmp, 'package.json'))) { await fsp.rm(tmp, { recursive: true, force: true }); throw new Error('Pacote da extensão sem package.json.'); }
  await fsp.rm(dir, { recursive: true, force: true });
  await fsp.rename(tmp, dir);
  return manifest(`${namespace}.${name}`);
}

/* troca %chave% pelo texto do package.nls(.pt-br).json */
async function nls(dir) {
  for (const f of ['package.nls.pt-br.json', 'package.nls.pt.json', 'package.nls.json']) { try { return JSON.parse(await fsp.readFile(path.join(dir, f), 'utf8')); } catch {} }
  return {};
}
const loc = (v, map) => (typeof v === 'string' && /^%.+%$/.test(v) ? (typeof map[v.slice(1, -1)] === 'string' ? map[v.slice(1, -1)] : map[v.slice(1, -1)]?.message || v) : v);
async function manifest(id) {
  const dir = extDir(id);
  const pkg = JSON.parse(await fsp.readFile(path.join(dir, 'package.json'), 'utf8'));
  const map = await nls(dir), c = pkg.contributes || {};
  const arr = (x) => (Array.isArray(x) ? x : []);
  const out = {
    id, name: loc(pkg.displayName, map) || pkg.name, publisher: pkg.publisher, version: pkg.version, description: loc(pkg.description, map) || '',
    icon: pkg.icon || '', hasCode: !!(pkg.main || pkg.browser),
    pack: Array.isArray(pkg.extensionPack) ? pkg.extensionPack.filter((x) => /^[\w-]+\.[\w.-]+$/.test(x)).slice(0, 40) : [],
    themes: arr(c.themes).map((th) => ({ label: loc(th.label, map) || th.id || th.path, uiTheme: th.uiTheme || 'vs-dark', path: th.path })),
    iconThemes: arr(c.iconThemes).map((th) => ({ id: th.id, label: loc(th.label, map) || th.id, path: th.path })),
    snippets: arr(c.snippets).filter((s) => s.path).map((s) => ({ language: s.language, path: s.path })),
    languages: arr(c.languages).map((l) => ({ id: l.id, aliases: l.aliases || [], extensions: l.extensions || [], filenames: l.filenames || [], configuration: l.configuration || '' })),
    grammars: arr(c.grammars).filter((g) => g.path && g.scopeName).map((g) => ({ language: g.language || '', scopeName: g.scopeName, path: g.path, embeddedLanguages: g.embeddedLanguages || {}, injectTo: g.injectTo || [] }))
  };
  out.supported = !!(out.themes.length || out.iconThemes.length || out.snippets.length || out.grammars.length || out.languages.length || out.pack.length);
  return out;
}
async function list() {
  let names = [];
  try { names = await fsp.readdir(base); } catch { return []; }
  const out = [];
  for (const n of names) { if (n.endsWith('.novo')) continue; try { out.push(await manifest(n)); } catch {} }
  return out;
}
async function uninstall(id) { await fsp.rm(extDir(id), { recursive: true, force: true }); return true; }
function fileOf(id, rel) {
  const dir = extDir(id), full = path.resolve(dir, String(rel || ''));
  if (!full.startsWith(dir + path.sep)) throw new Error('Arquivo fora da extensão.');
  return full;
}
async function readText(id, rel) { const f = fileOf(id, rel); if ((await fsp.stat(f)).size > 20 * 1024 * 1024) throw new Error('Arquivo grande demais.'); return fsp.readFile(f, 'utf8'); }
const MIME = { '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp' };
/* ícones (temas de ícones de arquivo): vários de uma vez, como data: URL */
async function images(id, rels) {
  const out = {};
  for (const rel of (Array.isArray(rels) ? rels : []).slice(0, 400)) {
    try {
      const f = fileOf(id, rel), mime = MIME[path.extname(f).toLowerCase()]; if (!mime) continue;
      const b = await fsp.readFile(f); if (b.length > 512 * 1024) continue;
      out[rel] = `data:${mime};base64,${b.toString('base64')}`;
    } catch {}
  }
  return out;
}

module.exports = { init, search, details, install, list, uninstall, readText, images, readZip };
