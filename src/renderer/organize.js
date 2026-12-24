// NEXCODE — organizar imports (JavaScript/TypeScript e Python) e limpeza básica para linguagens sem formatador
(() => {
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const used = (name, rest) => new RegExp(`(^|[^\\w$.])${esc(name)}(?![\\w$])`).test(rest);
const cmp = (a, b) => a.localeCompare(b, 'en', { sensitivity: 'base', numeric: true });

/* ---------- JavaScript / TypeScript ---------- */
// Lê o bloco de imports do começo do arquivo (depois de comentários e 'use strict').
function jsBlock(text) {
  const re = /^(?:\s*(?:\/\/[^\n]*|\/\*[\s\S]*?\*\/)\s*|\s*(['"])use (?:strict|client|server)\1;?[ \t]*)*/y;
  re.lastIndex = 0; re.exec(text);
  let pos = re.lastIndex;
  // volta para o começo da linha
  while (pos > 0 && text[pos - 1] !== '\n') pos--;
  const start = pos, items = [];
  const imp = /[ \t]*import\s+(?:(type)\s+)?(?:([^'"`;]*?)\s+from\s+)?(['"])([^'"\n]+)\3[ \t]*;?[ \t]*(?:\/\/[^\n]*)?(?:\n|$)/y;
  for (;;) {
    const blank = /(?:[ \t]*\n)+/y; blank.lastIndex = pos; if (blank.exec(text)) pos = blank.lastIndex;
    imp.lastIndex = pos;
    const m = imp.exec(text);
    if (!m) break;
    items.push({ type: !!m[1], clause: m[2] ? m[2].trim() : null, q: m[3], from: m[4], raw: m[0] });
    pos = imp.lastIndex;
  }
  return { start, end: pos, items };
}
function parseClause(clause) {
  const out = { def: null, ns: null, named: [] };
  if (!clause) return out;
  let rest = clause;
  const brace = rest.match(/\{([\s\S]*)\}/);
  if (brace) { out.named = brace[1].split(',').map((s) => s.trim()).filter(Boolean); rest = rest.replace(brace[0], ''); }
  for (const part of rest.split(',').map((s) => s.trim()).filter(Boolean)) {
    const ns = part.match(/^\*\s+as\s+([\w$]+)$/);
    if (ns) out.ns = ns[1]; else if (/^[\w$]+$/.test(part)) out.def = part; else return null;
  }
  return out;
}
const localOf = (spec) => { const m = spec.replace(/^type\s+/, '').match(/\bas\s+([\w$]+)$/); return m ? m[1] : spec.replace(/^type\s+/, '').trim(); };
function organizeJs(text) {
  const blk = jsBlock(text);
  if (!blk.items.length) return null;
  const rest = text.slice(blk.end);
  const side = [], byKey = new Map();
  for (const it of blk.items) {
    if (it.clause == null) { if (!side.some((s) => s.from === it.from)) side.push(it); continue; }
    const c = parseClause(it.clause);
    if (!c) return null; // forma que não entendemos: não mexe no arquivo
    const key = (it.type ? 'type:' : '') + it.from;
    const cur = byKey.get(key) || { type: it.type, from: it.from, q: it.q, def: null, ns: [], named: [] };
    if (c.def) cur.def = cur.def || c.def;
    if (c.ns) cur.ns.push(c.ns);
    for (const n of c.named) if (!cur.named.some((x) => localOf(x) === localOf(n))) cur.named.push(n);
    byKey.set(key, cur);
  }
  const q = blk.items[0].q, semi = blk.items.some((it) => /;\s*(\/\/[^\n]*)?\n?$/.test(it.raw));
  const lines = side.map((s) => `import ${s.q}${s.from}${s.q}${semi ? ';' : ''}`);
  const mods = [...byKey.values()].map((m) => {
    m.def = m.def && used(m.def, rest) ? m.def : null;
    m.ns = m.ns.filter((n) => used(n, rest));
    m.named = m.named.filter((n) => used(localOf(n), rest)).sort((a, b) => cmp(a.replace(/^type\s+/, ''), b.replace(/^type\s+/, '')));
    return m;
  }).filter((m) => m.def || m.ns.length || m.named.length);
  const rank = (from) => (from.startsWith('.') ? 2 : from.startsWith('@/') || from.startsWith('~/') ? 1 : 0);
  mods.sort((a, b) => rank(a.from) - rank(b.from) || cmp(a.from, b.from) || (a.type - b.type));
  let lastRank = null;
  for (const m of mods) {
    const r = rank(m.from);
    if (lastRank !== null && r !== lastRank) lines.push('');
    lastRank = r;
    const parts = [];
    if (m.def) parts.push(m.def);
    for (const n of m.ns) parts.push(`* as ${n}`);
    if (m.named.length) parts.push(`{ ${m.named.join(', ')} }`);
    // namespace e chaves não podem ficar juntos: separa em duas linhas
    if (m.ns.length && m.named.length) {
      lines.push(`import ${m.type ? 'type ' : ''}${[m.def, `* as ${m.ns[0]}`].filter(Boolean).join(', ')} from ${q}${m.from}${q}${semi ? ';' : ''}`);
      lines.push(`import ${m.type ? 'type ' : ''}{ ${m.named.join(', ')} } from ${q}${m.from}${q}${semi ? ';' : ''}`);
      continue;
    }
    lines.push(`import ${m.type ? 'type ' : ''}${parts.join(', ')} from ${q}${m.from}${q}${semi ? ';' : ''}`);
  }
  const after = rest.replace(/^\n*/, '');
  const head = text.slice(0, blk.start);
  const out = head + (lines.length ? lines.join('\n') + '\n' + (after ? '\n' : '') : '') + after;
  return out;
}

/* ---------- Python ---------- */
const PY_STD = new Set('abc argparse array ast asyncio base64 bisect builtins calendar collections concurrent contextlib copy csv ctypes dataclasses datetime decimal difflib email enum errno fnmatch fractions functools gc getpass glob gzip hashlib heapq hmac html http importlib inspect io ipaddress itertools json logging math mimetypes multiprocessing numbers operator os pathlib pickle platform pprint queue random re secrets select shlex shutil signal socket sqlite3 ssl stat statistics string struct subprocess sys tempfile textwrap threading time timeit tkinter traceback types typing unicodedata unittest urllib uuid warnings weakref xml zipfile zlib zoneinfo'.split(' '));
function pyBlock(text) {
  const lines = text.split('\n');
  let i = 0;
  // pula shebang, docstring, comentários e linhas em branco do começo
  if (lines[0]?.startsWith('#!')) i++;
  for (;;) {
    while (i < lines.length && (!lines[i].trim() || lines[i].trim().startsWith('#'))) i++;
    const ds = lines[i]?.trim().match(/^[rRuU]?("""|''')/);
    if (ds) {
      const qq = ds[1];
      if (lines[i].trim().length > 3 + (ds[0].length - 3) && lines[i].trim().endsWith(qq) && lines[i].trim() !== qq) { i++; continue; }
      i++; while (i < lines.length && !lines[i].includes(qq)) i++; i++; continue;
    }
    break;
  }
  const start = i, items = [];
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    let m;
    if ((m = l.match(/^import\s+(.+?)\s*(#.*)?$/))) { items.push({ kind: 'import', names: m[1].split(',').map((s) => s.trim()) }); i++; continue; }
    if ((m = l.match(/^from\s+(\S+)\s+import\s+(.+?)\s*(#.*)?$/))) {
      let names = m[2];
      if (names.startsWith('(')) {
        let buf = names.slice(1);
        while (!buf.includes(')') && i + 1 < lines.length) { i++; buf += ',' + lines[i].replace(/#.*$/, ''); }
        names = buf.replace(/\).*$/, '');
      }
      if (/\\\s*$/.test(names)) return null;
      items.push({ kind: 'from', mod: m[1], names: names.split(',').map((s) => s.trim()).filter(Boolean) });
      i++; continue;
    }
    break;
  }
  // volta para não engolir as linhas em branco antes do código
  let end = i; while (end > start && !lines[end - 1].trim()) end--;
  return { lines, start, end, items };
}
function organizePy(text, { file = '' } = {}) {
  const blk = pyBlock(text);
  if (!blk || !blk.items.length) return null;
  const rest = blk.lines.slice(blk.end).join('\n');
  const keepAll = /(^|\/)__init__\.py$/.test(file) || /__all__\s*=/.test(rest);
  const plain = new Map(), froms = new Map();
  for (const it of blk.items) {
    if (it.kind === 'import') { for (const n of it.names) plain.set(n, true); continue; }
    if (it.names.includes('*')) { froms.set(it.mod, ['*']); continue; }
    const cur = froms.get(it.mod) || [];
    if (cur[0] === '*') continue;
    for (const n of it.names) if (!cur.includes(n)) cur.push(n);
    froms.set(it.mod, cur);
  }
  const alias = (n) => { const m = n.match(/\s+as\s+(\w+)$/); return m ? m[1] : n.split('.')[0]; };
  const group = (mod) => (mod === '__future__' ? 0 : mod.startsWith('.') ? 3 : PY_STD.has(mod.split('.')[0]) ? 1 : 2);
  const out = [[], [], [], []];
  for (const n of plain.keys()) if (keepAll || used(alias(n), rest)) out[group(n.split(/\s/)[0])].push({ sort: n, line: `import ${n}` });
  for (const [mod, names] of froms) {
    const keep = names[0] === '*' || mod === '__future__' || keepAll ? names : names.filter((n) => used(alias(n), rest));
    if (!keep.length) continue;
    keep.sort(cmp);
    let line = `from ${mod} import ${keep.join(', ')}`;
    if (line.length > 88) line = `from ${mod} import (\n${keep.map((n) => '    ' + n + ',').join('\n')}\n)`;
    out[group(mod)].push({ sort: mod, line, from: true });
  }
  const blocks = out.filter((g) => g.length).map((g) => g.sort((a, b) => (a.from === b.from ? cmp(a.sort, b.sort) : a.from ? 1 : -1)).map((x) => x.line).join('\n'));
  const before = blk.lines.slice(0, blk.start).join('\n');
  const after = rest.replace(/^\n*/, '');
  const gap = /^\s*(def|class|@)/.test(after) ? '\n\n\n' : '\n\n';
  return (blk.start ? before + '\n' : '') + (blocks.length ? blocks.join('\n\n') + (after ? gap : '\n') : '') + after;
}

function organize(lang, text, opts = {}) {
  if (['javascript', 'typescript', 'javascriptreact', 'typescriptreact'].includes(lang)) return organizeJs(text);
  if (lang === 'python') return organizePy(text, opts);
  return null;
}

/* ---------- limpeza básica (linguagens sem formatador) ---------- */
const KEEP_TABS = new Set(['makefile', 'go']);
function tidy(text, { lang = '', tabSize = 2, insertSpaces = true } = {}) {
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  let lines = text.split(/\r?\n/);
  const md = lang === 'markdown';
  let inFence = false;
  lines = lines.map((l) => {
    if (md && /^\s*(```|~~~)/.test(l)) inFence = !inFence;
    // no Markdown, dois espaços no fim são quebra de linha: ficam
    let out = md && !inFence && / {2,}$/.test(l) && l.trim() ? l.replace(/\s+$/, '  ') : l.replace(/[ \t]+$/, '');
    if (insertSpaces && !KEEP_TABS.has(lang)) out = out.replace(/^\t+/, (m) => ' '.repeat(m.length * tabSize));
    return out;
  });
  const res = [];
  let blanks = 0;
  for (const l of lines) { if (!l.trim()) { blanks++; if (blanks > 2) continue; } else blanks = 0; res.push(l); }
  while (res.length && !res[0].trim()) res.shift();
  while (res.length && !res[res.length - 1].trim()) res.pop();
  return res.length ? res.join(nl) + nl : '';
}

window.NexOrganize = { organize, organizeJs, organizePy, tidy };
if (typeof module !== 'undefined') module.exports = window.NexOrganize;
})();
