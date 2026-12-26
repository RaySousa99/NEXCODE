// Notas (post-its): gerais (pasta de dados do NEXCODE) e por projeto (.nexcode/notas.json).
// O processo principal guarda tudo e avisa todas as janelas (a principal e os post-its flutuantes) quando muda.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

let userData = '', notify = () => {}, onReminder = () => {};
const cache = new Map();          // escopo -> dados
const roots = new Set();          // projetos abertos (para os lembretes)
const GLOBAL = 'global';

const DEFAULT_COLORS = [
  { id: 'vermelho', name: 'Urgente', hex: '#ff8a80', level: 5 },
  { id: 'laranja', name: 'Importante', hex: '#ffb74d', level: 4 },
  { id: 'amarelo', name: 'Normal', hex: '#fff176', level: 3 },
  { id: 'verde', name: 'Ideia', hex: '#aed581', level: 2 },
  { id: 'azul', name: 'Estudo', hex: '#81d4fa', level: 2 },
  { id: 'roxo', name: 'Pessoal', hex: '#ce93d8', level: 1 }
];
const uid = () => crypto.randomBytes(6).toString('base64url');

function init(dir, send, reminder) { userData = dir; notify = send; onReminder = reminder || (() => {}); }
function fileOf(scope) {
  if (scope === GLOBAL) return path.join(userData, 'notas.json');
  if (typeof scope !== 'string' || !path.isAbsolute(scope) || !fs.existsSync(scope)) throw new Error('NEX_NOTES_SCOPE');
  return path.join(scope, '.nexcode', 'notas.json');
}
function blank(scope) {
  return { v: 1, updated: 0, ...(scope === GLOBAL ? { colors: DEFAULT_COLORS.map((c) => ({ ...c })) } : {}), notes: [] };
}
/* garante que os dados têm o formato certo (arquivo editado à mão, versão antiga…) */
function clean(data, scope) {
  const out = blank(scope);
  if (!data || typeof data !== 'object') return out;
  out.updated = Number(data.updated) || 0;
  if (scope === GLOBAL && Array.isArray(data.colors) && data.colors.length) {
    out.colors = data.colors.slice(0, 12).map((c, i) => ({ id: String(c.id || 'c' + i).slice(0, 30), name: String(c.name || 'Cor').slice(0, 30), hex: /^#[0-9a-f]{6}$/i.test(c.hex) ? c.hex : '#fff176', level: Math.max(0, Math.min(5, Number(c.level) || 0)) }));
  }
  const cols = new Set(['todo', 'doing', 'done']);
  out.notes = (Array.isArray(data.notes) ? data.notes : []).slice(0, 500).map((n) => ({
    id: String(n.id || uid()), title: String(n.title || '').slice(0, 200), color: String(n.color || 'amarelo'), col: cols.has(n.col) ? n.col : 'todo',
    pinned: !!n.pinned, inbox: !!n.inbox, todos: !!n.todos, collapsed: !!n.collapsed, hideDone: !!n.hideDone, due: Number(n.due) || 0, created: Number(n.created) || Date.now(), updated: Number(n.updated) || Date.now(),
    float: n.float && typeof n.float === 'object' ? { open: !!n.float.open, x: Number(n.float.x) || 0, y: Number(n.float.y) || 0, w: Number(n.float.w) || 300, h: Number(n.float.h) || 360 } : null,
    tasks: (Array.isArray(n.tasks) ? n.tasks : []).slice(0, 300).map((t) => ({
      id: String(t.id || uid()), text: String(t.text || '').slice(0, 2000), done: !!t.done, star: !!t.star, due: Number(t.due) || 0, notified: !!t.notified, doneAt: Number(t.doneAt) || 0,
      link: t.link && typeof t.link === 'object' && typeof t.link.rel === 'string' ? { rel: t.link.rel.slice(0, 500), line: Math.max(1, Number(t.link.line) || 1) } : null
    }))
  }));
  return out;
}
function get(scope) {
  if (cache.has(scope)) return cache.get(scope);
  let data;
  try { data = JSON.parse(fs.readFileSync(fileOf(scope), 'utf8')); } catch { data = null; }
  const v = clean(data, scope);
  cache.set(scope, v);
  return v;
}
/* grava e avisa as janelas; "from" é quem mudou (a própria janela não precisa redesenhar duas vezes) */
function save(scope, data, from) {
  const v = clean(data, scope);
  v.updated = Date.now();
  const file = fileOf(scope);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + '.tmp', JSON.stringify(v, null, 1));
  fs.renameSync(file + '.tmp', file);
  cache.set(scope, v);
  notify({ scope, data: v, from: from || null });
  // prazo que já venceu: avisa logo, sem esperar a próxima volta de 30 s
  if (from !== 'reminder' && v.notes.some((n) => n.tasks.some((t) => t.due && !t.done && !t.notified && t.due <= Date.now()))) setTimeout(checkReminders, 800).unref?.();
  return v;
}
/* recarrega do disco (o arquivo do projeto pode ter mudado por fora, por exemplo num git pull) */
function reload(scope) { cache.delete(scope); return get(scope); }
function watch(root) { if (root) { roots.add(root); try { get(root); } catch {} } }
function unwatch(root) { roots.delete(root); }

/* lembretes: a cada 30 s procura tarefas e notas com prazo vencido que ainda não avisaram */
function checkReminders() {
  const now = Date.now();
  for (const scope of [GLOBAL, ...roots]) {
    let data; try { data = get(scope); } catch { continue; }
    let changed = false;
    for (const n of data.notes) {
      for (const t of n.tasks) {
        if (t.due && !t.done && !t.notified && t.due <= now) { t.notified = true; changed = true; onReminder({ scope, note: n.title, text: t.text, noteId: n.id, color: n.color }); }
      }
    }
    if (changed) { try { save(scope, data, 'reminder'); } catch {} }
  }
}
let timer = null;
function start() { if (!timer) { timer = setInterval(checkReminders, 30000); timer.unref?.(); setTimeout(checkReminders, 4000).unref?.(); } }

/* importa os comentários TODO / FIXME do projeto (arquivos de texto, até 2000 arquivos) */
const SKIP = /(^|[\\/])(node_modules|\.git|\.venv|venv|env|dist|build|out|__pycache__|\.next|target|bin|obj|vendor|\.nexcode)([\\/]|$)/;
const EXT = /\.(js|jsx|ts|tsx|mjs|cjs|py|html|css|scss|java|kt|cs|go|rs|php|rb|dart|gd|c|cc|cpp|h|hpp|vue|svelte|sql|sh|ps1|lua|swift)$/i;
function todos(root) {
  const out = []; let seen = 0;
  const walk = (dir, rel) => {
    let list = []; try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of list) {
      if (out.length >= 300 || seen >= 2000) return;
      const r = rel ? rel + '/' + e.name : e.name;
      if (SKIP.test(r)) continue;
      const abs = path.join(dir, e.name);
      if (e.isDirectory()) { walk(abs, r); continue; }
      if (!EXT.test(e.name)) continue;
      seen++;
      let txt; try { const st = fs.statSync(abs); if (st.size > 1024 * 1024) continue; txt = fs.readFileSync(abs, 'utf8'); } catch { continue; }
      txt.split(/\r?\n/).forEach((line, i) => {
        const m = /(?:\/\/|#|\/\*|<!--|--)\s*(TODO|FIXME|HACK|XXX)\b[:\s-]*(.*?)(?:\*\/|-->)?\s*$/.exec(line);
        if (m && out.length < 300) out.push({ kind: m[1].toUpperCase(), text: (m[2] || m[1]).trim().slice(0, 300) || m[1], rel: r, line: i + 1 });
      });
    }
  };
  walk(root, '');
  return out;
}
module.exports = { init, get, save, reload, watch, unwatch, start, todos, checkReminders, uid, GLOBAL, DEFAULT_COLORS, clean };
