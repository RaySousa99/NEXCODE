// NEXCODE — interface principal
(async () => {
const { VERSION, LANGS, PAIRS, MOBILE_OK, STACKS, EXTS, THEMES, RUN, CHANGELOG } = window.NEX_DATA;
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const L = Object.fromEntries(LANGS.map((l) => [l.id, l]));
const X = Object.fromEntries(EXTS.map((e) => [e.id, e]));
const T = Object.fromEntries(THEMES.map((t) => [t.id, t]));
const COMP = {}; for (const p of PAIRS) { const [a, b] = p.split('-'); (COMP[a] ??= new Set()).add(b); (COMP[b] ??= new Set()).add(a); }
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const info = await nex.info();
const WIN = info.platform === 'win32';
if (WIN) document.body.classList.add('win');
const store = await nex.store.get();
const FONTS = { cascadia: '"Cascadia Code", "Cascadia Mono", Consolas, monospace', consolas: 'Consolas, "Courier New", monospace', jetbrains: '"JetBrains Mono", Consolas, monospace', fira: '"Fira Code", Consolas, monospace' };
const DEF = {
  fontSize: 14, fontFamily: 'cascadia', tabSize: 2, wrap: false, minimap: true, lineNumbers: true, cursorStyle: 'line', smoothCaret: true,
  inlineSuggest: true, suggestions: true, autoCloseBrackets: true, autoHtmlClose: true, autoHtmlTags: true, autoFixTypos: true, autoSemicolon: true, autoCloseLine: true, pythonColon: true,
  theme: 'nexcode', shell: WIN ? 'powershell' : 'bash', venv: true, termFontSize: 13, termCursorBlink: true,
  autosave: true, autosaveDelay: 800, base: info.defaultBase, spaceMode: 'hifen', reopenLast: true, showWelcome: true,
  browser: 'padrao', port: 5500, saveBeforeRun: true, clearOnRun: false, sw: 260, ph: 260
};
const SET = { ...DEF, ...(store.settings || {}) };
let recent = store.recent || [];
const saveSettings = debounce(() => nex.store.set({ settings: SET }), 300);

/* ---------- Avisos ---------- */
function toast(msg, kind = 'ai', ms = 3200) {
  const box = $('#toasts');
  const el = document.createElement('div');
  el.className = 'toast ' + kind; el.textContent = msg;
  box.appendChild(el);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => el.remove(), ms);
}

/* ---------- Monaco ---------- */
await new Promise((res, rej) => { require.config({ paths: { vs: new URL('../../node_modules/monaco-editor/min/vs', location.href).href.replace(/\/$/, '') } }); require(['vs/editor/editor.main'], res, rej); });
for (const t of THEMES) {
  const c = (x) => x.slice(1);
  monaco.editor.defineTheme('nx-' + t.id, { base: t.base, inherit: true, rules: [
    { token: '', foreground: c(t.fg) }, { token: 'keyword', foreground: c(t.kw) }, { token: 'string', foreground: c(t.str) }, { token: 'number', foreground: c(t.num) },
    { token: 'comment', foreground: c(t.com), fontStyle: 'italic' }, { token: 'type', foreground: c(t.fn) }, { token: 'type.identifier', foreground: c(t.fn) },
    { token: 'tag', foreground: c(t.kw) }, { token: 'attribute.name', foreground: c(t.fn) }, { token: 'attribute.value', foreground: c(t.str) },
    { token: 'annotation', foreground: c(t.num) }, { token: 'delimiter', foreground: c(t.fg) }],
    colors: { 'editor.background': t.bg, 'editor.foreground': t.fg, 'editorLineNumber.foreground': t.ln, 'editorLineNumber.activeForeground': t.fg, 'editor.selectionBackground': t.sel, 'editor.lineHighlightBackground': t.sel + '55', 'editorCursor.foreground': '#06B6D4', 'editorGutter.background': t.bg, 'minimap.background': t.bg, 'editorGhostText.foreground': t.base === 'vs' ? '#9aa3b2' : '#5f6f8a', 'editorWidget.background': '#111827', 'editorSuggestWidget.background': '#111827', 'editorSuggestWidget.selectedBackground': '#1E3A5F', 'editorWidget.border': '#263449' } });
}
const editorOpts = () => ({
  fontFamily: FONTS[SET.fontFamily], fontSize: SET.fontSize, lineHeight: Math.round(SET.fontSize * 1.55), wordWrap: SET.wrap ? 'on' : 'off',
  minimap: { enabled: SET.minimap }, lineNumbers: SET.lineNumbers ? 'on' : 'off', cursorStyle: SET.cursorStyle, cursorSmoothCaretAnimation: SET.smoothCaret ? 'on' : 'off',
  autoClosingBrackets: SET.autoCloseBrackets ? 'always' : 'never', autoClosingQuotes: SET.autoCloseBrackets ? 'always' : 'never',
  inlineSuggest: { enabled: SET.inlineSuggest, suppressSuggestions: true, showToolbar: 'never' }, quickSuggestions: SET.suggestions, suggestOnTriggerCharacters: SET.suggestions, tabCompletion: 'on', acceptSuggestionOnEnter: 'off'
});
const ed = monaco.editor.create($('#mon'), { model: null, theme: 'nx-' + SET.theme, automaticLayout: true, smoothScrolling: true, scrollBeyondLastLine: false, padding: { top: 8 }, bracketPairColorization: { enabled: true }, guides: { bracketPairs: true }, stickyScroll: { enabled: true }, fixedOverflowWidgets: true, renderWhitespace: 'selection', ...editorOpts() });
let fixCount = 0;
const attachSmart = NexSmart.install(monaco, () => SET, (msg) => { fixCount++; $('#stFix').textContent = `✦ ${fixCount} correç${fixCount > 1 ? 'ões' : 'ão'}`; toast(msg + ' · Ctrl+Z desfaz', 'ai'); });
attachSmart(ed);
ed.addCommand(monaco.KeyCode.Tab, () => ed.trigger('nexcode', 'editor.action.inlineSuggest.commit', {}), 'inlineSuggestionVisible');
ed.onDidChangeCursorPosition((e) => { $('#stPos').textContent = `Ln ${e.position.lineNumber}, Col ${e.position.column}`; });

function applyTheme(id) {
  if (!T[id]) id = 'nexcode';
  SET.theme = id; monaco.editor.setTheme('nx-' + id);
  document.documentElement.style.setProperty('--edbg', T[id].bg);
  renderStatus();
}

/* ---------- Estado ---------- */
let P = null;                      // projeto aberto
const docs = new Map();            // arquivo -> { model, saved, dirty, timer }
let tabs = [], activeId = null, previewId = null;
const expanded = new Set();
let pyVersion = '';

/* ---------- Layout: barras que arrastam ---------- */
function applyLayout() {
  document.documentElement.style.setProperty('--sw', SET.sw + 'px');
  document.documentElement.style.setProperty('--ph', SET.ph + 'px');
}
function dragBar(el, axis, onMove) {
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('drag');
    document.body.style.cursor = axis === 'x' ? 'col-resize' : 'row-resize';
    const start = axis === 'x' ? e.clientX : e.clientY;
    const mv = (ev) => onMove((axis === 'x' ? ev.clientX : ev.clientY) - start, false);
    const up = () => { el.classList.remove('drag'); document.body.style.cursor = ''; el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); onMove(0, true); };
    onMove(0, null);
    el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up);
  });
}
let sw0 = 0, ph0 = 0;
dragBar($('#sash'), 'x', (d, end) => { if (end === null) { sw0 = SET.sw; return; } if (end) { saveSettings(); return; } SET.sw = Math.max(170, Math.min(innerWidth * 0.6, sw0 + d)); applyLayout(); });
dragBar($('#grip'), 'y', (d, end) => { if (end === null) { ph0 = $('#panel').offsetHeight; return; } if (end) { saveSettings(); fitTerm(); return; } SET.ph = Math.max(80, Math.min($('#work').clientHeight - 90, ph0 - d)); applyLayout(); fitTerm(); });
$('#sash').addEventListener('dblclick', () => { SET.sw = 260; applyLayout(); saveSettings(); });
$('#grip').addEventListener('dblclick', () => { SET.ph = 260; applyLayout(); saveSettings(); fitTerm(); });
$('#sash').addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { SET.sw = Math.max(170, SET.sw + (e.key === 'ArrowRight' ? 20 : -20)); applyLayout(); saveSettings(); } });
$('#grip').addEventListener('keydown', (e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { SET.ph = Math.max(80, SET.ph + (e.key === 'ArrowUp' ? 20 : -20)); applyLayout(); saveSettings(); fitTerm(); } });
const toggleSide = () => { document.body.classList.toggle('noside'); };
const showPanel = () => { if (document.body.classList.contains('nopanel')) { document.body.classList.remove('nopanel'); setTimeout(fitTerm, 30); } };
const togglePanel = () => { document.body.classList.toggle('nopanel'); if (!document.body.classList.contains('nopanel')) { setTimeout(fitTerm, 30); terms.get(activeTerm)?.xt.focus(); } };
let maxed = false, phBefore = 260;
$('#tMax').addEventListener('click', () => { if (maxed) SET.ph = phBefore; else { phBefore = SET.ph; SET.ph = $('#work').clientHeight - 90; } maxed = !maxed; $('#tMax svg').style.transform = maxed ? 'rotate(180deg)' : ''; applyLayout(); setTimeout(fitTerm, 30); });
$('#tHide').addEventListener('click', togglePanel);

/* ---------- Explorador ---------- */
const CHEV = '<svg class="chev" width="14" height="14" viewBox="0 0 16 16"><path d="M6 4l4 4-4 4" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>';
const DOTC = { js: '#f0db4f', ts: '#3d8fd6', py: '#4b8bbe', html: '#e96d3f', htm: '#e96d3f', css: '#2d9fd8', java: '#e2574c', kt: '#a97bff', dart: '#40c4ff', cs: '#9b6bd6', cpp: '#659ad2', rs: '#dea584', go: '#00add8', php: '#8892bf', md: '#8b98ad', json: '#F59E0B', toml: '#9c4221', yaml: '#cb171e', csproj: '#9b6bd6', txt: '#8b98ad' };
const extOf = (p) => (p.includes('.') ? p.split('.').pop().toLowerCase() : '');
const icon = (p) => `<i class="dot" style="background:${DOTC[extOf(p)] || '#64748b'}"></i>`;
let newEntry = null; // { dir: bool }

function renderTree() {
  const tree = $('#tree');
  if (!P) {
    $('#pname').hidden = true;
    tree.innerHTML = `<div class="empty-side"><p>Nenhuma pasta aberta.</p><button class="btn pri" data-a="open">Abrir pasta</button><button class="btn" data-a="new">Novo projeto</button></div>`;
    return;
  }
  $('#pname').hidden = false; $('#pname').textContent = P.name; $('#pname').title = P.root;
  const kids = new Map();
  for (const f of P.files) { const par = f.p.includes('/') ? f.p.slice(0, f.p.lastIndexOf('/')) : ''; if (!kids.has(par)) kids.set(par, []); kids.get(par).push(f); }
  for (const list of kids.values()) list.sort((a, b) => (a.dir === b.dir ? a.p.localeCompare(b.p, 'pt', { sensitivity: 'base' }) : a.dir ? -1 : 1));
  let h = newEntry ? `<div class="row" style="--d:0">${newEntry.dir ? CHEV : '<i class="chev"></i>'}<input id="newIn" placeholder="${newEntry.dir ? 'nome da pasta' : 'nome do arquivo (ex: src/app.js)'}" aria-label="Nome"></div>` : '';
  const walk = (par, d) => {
    for (const f of kids.get(par) || []) {
      const name = f.p.split('/').pop();
      if (f.dir) {
        const open = expanded.has(f.p) && !f.skip;
        h += `<button class="row${open ? ' open' : ''}${f.skip ? ' dim' : ''}" data-d="${esc(f.p)}" style="--d:${d}" title="${esc(f.p)}">${CHEV}<span>${esc(name)}</span></button>`;
        if (open) walk(f.p, d + 1);
      } else h += `<button class="row${'f:' + f.p === activeId ? ' on' : ''}" data-p="${esc(f.p)}" style="--d:${d}" title="${esc(f.p)}"><i class="chev"></i>${icon(f.p)}<span>${esc(name)}</span></button>`;
    }
  };
  walk('', 0);
  tree.innerHTML = h;
  if (newEntry) {
    const inp = $('#newIn'); inp.focus();
    inp.addEventListener('keydown', async (e) => {
      if (e.key === 'Escape') { newEntry = null; renderTree(); }
      if (e.key !== 'Enter') return;
      const v = inp.value.trim().replace(/\\/g, '/'); const isDir = newEntry.dir; newEntry = null;
      if (!v) return renderTree();
      try {
        if (isDir) await nex.mkdir(P.root, v); else await nex.write(P.root, v, '');
        await refreshFiles(); v.split('/').slice(0, -1).reduce((a, s) => { const k = a ? a + '/' + s : s; expanded.add(k); return k; }, '');
        if (isDir) expanded.add(v); renderTree(); if (!isDir) openFile(v, true);
      } catch (err) { toast(err.message, 'err'); renderTree(); }
    });
    inp.addEventListener('blur', () => { setTimeout(() => { if (newEntry) { newEntry = null; renderTree(); } }, 150); });
  }
}
function markTree() { $$('#tree .row[data-p]').forEach((b) => b.classList.toggle('on', 'f:' + b.dataset.p === activeId)); }
async function refreshFiles() { if (!P) return; const r = await nex.readProject(P.root); P.files = r.files; P.venv = r.venv; renderTree(); }

/* Um clique: pré-visualiza (substitui a aba de pré-visualização). Dois cliques: mantém aberta. */
$('#tree').addEventListener('click', (e) => {
  const a = e.target.closest('[data-a]'); if (a) { a.dataset.a === 'open' ? openFolder() : openDlg(); return; }
  const d = e.target.closest('[data-d]');
  if (d) { const k = d.dataset.d; expanded.has(k) ? expanded.delete(k) : expanded.add(k); renderTree(); return; }
  const f = e.target.closest('[data-p]');
  if (f) openFile(f.dataset.p, e.detail >= 2, null, e.detail >= 2);
});
$('#eNewFile').addEventListener('click', () => { if (!P) return toast('Abra um projeto primeiro.', 'info'); newEntry = { dir: false }; renderTree(); });
$('#eNewDir').addEventListener('click', () => { if (!P) return toast('Abra um projeto primeiro.', 'info'); newEntry = { dir: true }; renderTree(); });
$('#eRefresh').addEventListener('click', refreshFiles);
$('#eCollapse').addEventListener('click', () => { expanded.clear(); renderTree(); });

/* ---------- Abas e documentos ---------- */
async function openFile(rel, pin = false, line = null, focus = false) {
  if (!P) return;
  let doc = docs.get(rel);
  if (!doc) {
    let text;
    try { text = await nex.read(P.root, rel); } catch (err) { toast(err.message, 'err'); return; }
    if (docs.get(rel)) doc = docs.get(rel);
    else {
      const uri = monaco.Uri.file((P.root + '/' + rel).replace(/\\/g, '/'));
      const model = monaco.editor.getModel(uri) || monaco.editor.createModel(text, undefined, uri);
      model.updateOptions({ tabSize: SET.tabSize, insertSpaces: true });
      doc = { model, saved: model.getAlternativeVersionId(), dirty: false };
      model.onDidChangeContent(() => onEdit(rel));
      docs.set(rel, doc);
    }
  }
  const id = 'f:' + rel;
  if (!tabs.some((t) => t.id === id)) {
    const tab = { id, kind: 'file', p: rel };
    const pv = tabs.findIndex((t) => t.id === previewId);
    if (!pin && pv >= 0) { const old = tabs[pv]; tabs[pv] = tab; dropDoc(old); }
    else { const ai = tabs.findIndex((t) => t.id === activeId); tabs.splice(ai >= 0 ? ai + 1 : tabs.length, 0, tab); }
    if (!pin) previewId = id;
  } else if (pin && previewId === id) previewId = null;
  activate(id, focus || pin);
  if (line) { ed.setPosition({ lineNumber: line, column: 1 }); ed.revealLineInCenter(line); ed.focus(); }
}
function dropDoc(tab) {
  if (!tab || tab.kind !== 'file') return;
  const d = docs.get(tab.p);
  if (d && !d.dirty) { d.model.dispose(); docs.delete(tab.p); }
}
function onEdit(rel) {
  const d = docs.get(rel); if (!d) return;
  const was = d.dirty;
  d.dirty = d.model.getAlternativeVersionId() !== d.saved;
  let redraw = was !== d.dirty;
  if (previewId === 'f:' + rel) { previewId = null; redraw = true; }
  if (redraw) renderTabs();
  if (SET.autosave && d.dirty) { clearTimeout(d.timer); d.timer = setTimeout(() => save(rel), SET.autosaveDelay); }
}
async function save(rel) {
  const d = docs.get(rel); if (!d || !P) return;
  clearTimeout(d.timer);
  const v = d.model.getAlternativeVersionId();
  try { await nex.write(P.root, rel, d.model.getValue()); d.saved = v; d.dirty = d.model.getAlternativeVersionId() !== v; renderTabs(); }
  catch (err) { toast('Não consegui salvar: ' + err.message, 'err'); }
}
const saveActive = () => { const t = tabs.find((x) => x.id === activeId); if (t?.kind === 'file') save(t.p); };
const saveAll = async () => { for (const [rel, d] of docs) if (d.dirty) await save(rel); };

function activate(id, focus = false) {
  activeId = id;
  const t = tabs.find((x) => x.id === id);
  const view = $('#view');
  if (!t) {
    ed.setModel(null); $('#mon').hidden = true; view.hidden = false; renderEmpty();
  } else if (t.kind === 'file') {
    $('#mon').hidden = false; view.hidden = true;
    ed.setModel(docs.get(t.p).model);
    if (focus) ed.focus();
  } else {
    $('#mon').hidden = true; view.hidden = false;
    if (t.kind === 'welcome') renderWelcome(); else renderSettings(t.section);
  }
  renderTabs(); markTree(); renderStatus();
}
async function closeTab(id) {
  const i = tabs.findIndex((t) => t.id === id); if (i < 0) return;
  const t = tabs[i];
  if (t.kind === 'file') { const d = docs.get(t.p); if (d?.dirty) await save(t.p); if (d) { d.model.dispose(); docs.delete(t.p); } }
  tabs.splice(i, 1); if (previewId === id) previewId = null;
  if (activeId === id) activate((tabs[i] || tabs[i - 1])?.id || null); else renderTabs();
}
const TAB_ICON = { welcome: '<svg width="14" height="14" viewBox="0 0 64 64"><path d="M32 3l25 14.5v29L32 61 7 46.5v-29z" fill="#2563EB"/></svg>', settings: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="#06B6D4" stroke-width="1.5"><circle cx="8" cy="8" r="2.2"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4"/></svg>' };
function renderTabs() {
  $('#tabs').innerHTML = tabs.map((t) => {
    const name = t.kind === 'file' ? t.p.split('/').pop() : t.kind === 'welcome' ? 'Bem-vindo' : 'Configurações';
    const dirty = t.kind === 'file' && docs.get(t.p)?.dirty;
    const ic = t.kind === 'file' ? icon(t.p) : TAB_ICON[t.kind];
    return `<div class="tab${t.id === activeId ? ' on' : ''}${t.id === previewId ? ' pv' : ''}${dirty ? ' dirty' : ''}" role="tab" aria-selected="${t.id === activeId}" data-id="${esc(t.id)}" title="${esc(t.kind === 'file' ? t.p + (t.id === previewId ? ' (pré-visualização)' : '') : name)}">${ic}<span class="tn">${esc(name)}</span><button class="tx" data-x="${esc(t.id)}" aria-label="Fechar"><span>×</span></button></div>`;
  }).join('');
  $('#tabs .tab.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
$('#tabs').addEventListener('click', (e) => {
  const x = e.target.closest('[data-x]'); if (x) { e.stopPropagation(); closeTab(x.dataset.x); return; }
  const t = e.target.closest('[data-id]'); if (t && t.dataset.id !== activeId) activate(t.dataset.id, true);
});
$('#tabs').addEventListener('auxclick', (e) => { const t = e.target.closest('[data-id]'); if (t && e.button === 1) closeTab(t.dataset.id); });

function openSpecial(kind, section) {
  if (!tabs.some((t) => t.id === kind)) tabs.push({ id: kind, kind });
  const t = tabs.find((x) => x.id === kind); t.section = section;
  activate(kind);
}
function renderEmpty() {
  $('#view').innerHTML = `<div style="height:100%;display:grid;place-items:center;text-align:center;color:var(--mute)"><div><svg width="120" height="120" viewBox="0 0 64 64" style="opacity:.14"><path d="M32 3l25 14.5v29L32 61 7 46.5v-29z" fill="none" stroke="#06B6D4" stroke-width="3"/><path d="M23 42V22l18 20V22" fill="none" stroke="#2563EB" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg><div class="keys" style="margin-top:18px;text-align:left"><kbd>Ctrl+P</kbd><span>Pesquisar arquivos</span><kbd>Ctrl+Shift+P</kbd><span>Comandos</span><kbd>Ctrl+Alt+N</kbd><span>Novo projeto</span><kbd>F5</kbd><span>Executar</span></div></div></div>`;
}

/* ---------- Barra de status ---------- */
function renderStatus() {
  document.body.classList.toggle('noproj', !P);
  $('#stProj').textContent = P ? P.name : 'Nenhuma pasta';
  const t = tabs.find((x) => x.id === activeId);
  const model = t?.kind === 'file' ? docs.get(t.p)?.model : null;
  const lang = model?.getLanguageId();
  $('#stLang').textContent = lang ? (monaco.languages.getLanguages().find((l) => l.id === lang)?.aliases?.[0] || lang) : '';
  $('#stIndent').textContent = model ? `Espaços: ${model.getOptions().tabSize}` : '';
  $('#stPos').hidden = !model;
  $('#stPy').textContent = lang === 'python' ? (pyVersion || 'Python') + (P?.venv ? " ('.venv': venv)" : '') : '';
  $('#stTheme').textContent = 'Tema ' + T[SET.theme].n;
  $('#stAi').hidden = !SET.inlineSuggest;
}
$('#stTheme').addEventListener('click', () => openPal('>Tema'));
$('#stPos').addEventListener('click', () => openPal(':'));

/* ---------- Projeto ---------- */
async function openProject(root, { quiet = false, openMain = false } = {}) {
  let r;
  try { r = await nex.readProject(root); } catch (err) { if (!quiet) toast(err.message, 'err'); recent = recent.filter((x) => x !== root); nex.store.set({ recent }); return false; }
  for (const t of tabs.filter((x) => x.kind === 'file')) { const d = docs.get(t.p); if (d?.dirty) await save(t.p); }
  for (const d of docs.values()) d.model.dispose();
  docs.clear(); tabs = tabs.filter((t) => t.kind !== 'file'); previewId = null;
  P = r; expanded.clear();
  for (const f of P.files) if (f.dir && !f.skip && !f.p.includes('/')) expanded.add(f.p);
  recent = [root, ...recent.filter((x) => x !== root)].slice(0, 10);
  nex.store.set({ recent, lastProject: root });
  if (P.config?.tema && T[P.config.tema]) applyTheme(P.config.tema);
  document.title = P.name + ' — NEXCODE';
  renderTree(); renderExtList();
  killAllTerms(); await newTerminal();
  if (P.files.some((f) => /\.py$/.test(f.p))) nex.checkRuntime('python --version', 'Python 3').then((v) => { pyVersion = v.ok ? v.version.replace('Python ', '') : ''; renderStatus(); });
  if (openMain) { const m = mainFile(P.files.map((f) => f.p)); if (m) await openFile(m, true); }
  else activate(tabs.find((t) => t.id === activeId) ? activeId : tabs[0]?.id || null);
  return true;
}
function mainFile(list) {
  const order = ['index.html', 'src/index.js', 'src/app.ts', 'src/main.py', 'main.py', 'lib/main.dart', 'src/Main.kt', 'src/Main.java', 'Program.cs', 'src/main.cpp', 'src/main.rs', 'main.go', 'index.php'];
  return order.find((p) => list.includes(p)) || list.find((p) => !p.startsWith('.') && !/\.(json|md|toml|yaml|txt|csproj)$/.test(p));
}
async function openFolder() {
  const dir = await nex.pickFolder({ title: 'Abrir pasta', defaultPath: SET.base });
  if (dir) openProject(dir, { openMain: false });
}
$('#bOpen').addEventListener('click', openFolder);

/* ---------- Terminais ---------- */
const terms = new Map(); let activeTerm = null;
const XT_THEME = { background: '#0B1120', foreground: '#E2E8F0', cursor: '#06B6D4', cursorAccent: '#0B1120', selectionBackground: '#1E3A5F', black: '#1e293b', red: '#EF4444', green: '#22C55E', yellow: '#F59E0B', blue: '#3b82f6', magenta: '#A78BFA', cyan: '#06B6D4', white: '#E2E8F0', brightBlack: '#64748b', brightRed: '#f87171', brightGreen: '#4ade80', brightYellow: '#fbbf24', brightBlue: '#60a5fa', brightMagenta: '#c4b5fd', brightCyan: '#22d3ee', brightWhite: '#f8fafc' };
const SHELL_NAME = { powershell: 'PowerShell', cmd: 'Prompt de Comando', bash: 'Git Bash' };
async function newTerminal(kind = SET.shell) {
  showPanel();
  const el = document.createElement('div'); el.className = 'xt'; $('#terms').appendChild(el);
  const xt = new Terminal({ fontFamily: FONTS[SET.fontFamily], fontSize: SET.termFontSize, cursorBlink: SET.termCursorBlink, theme: XT_THEME, scrollback: 5000, allowTransparency: true });
  const fit = new FitAddon.FitAddon(); xt.loadAddon(fit); xt.open(el); try { fit.fit(); } catch {}
  const r = await nex.term.create({ cwd: P?.root, shell: kind, cols: xt.cols, rows: xt.rows, venv: SET.venv && !!P?.venv });
  const n = [...terms.values()].filter((t) => t.name === r.name).length;
  const t = { id: r.id, xt, fit, el, name: r.name, label: r.name + (n ? ' ' + (n + 1) : ''), mode: r.mode, buf: '' };
  terms.set(r.id, t);
  xt.onData((d) => (t.mode === 'pty' ? nex.term.write(t.id, d) : pipeInput(t, d)));
  xt.onResize(({ cols, rows }) => nex.term.resize(t.id, cols, rows));
  if (t.mode === 'pipe') xt.write(`\x1b[90mNEXCODE · ${r.name} em ${r.cwd}\x1b[0m\r\n`);
  selectTerm(r.id);
  return t;
}
function pipeInput(t, d) {
  for (const ch of d) {
    if (ch === '\r') { t.xt.write('\r\n'); nex.term.write(t.id, t.buf + '\r'); t.buf = ''; }
    else if (ch === '\x7f') { if (t.buf) { t.buf = t.buf.slice(0, -1); t.xt.write('\b \b'); } }
    else if (ch === '\x03') { nex.term.write(t.id, '\x03'); t.buf = ''; }
    else if (ch >= ' ') { t.buf += ch; t.xt.write(ch); }
  }
}
nex.term.onData((id, d) => terms.get(id)?.xt.write(d));
nex.term.onExit((id) => removeTerm(id));
function selectTerm(id) {
  activeTerm = id;
  for (const t of terms.values()) t.el.hidden = t.id !== id;
  renderTermList(); fitTerm();
  terms.get(id)?.xt.focus();
}
function removeTerm(id) {
  const t = terms.get(id); if (!t) return;
  t.xt.dispose(); t.el.remove(); terms.delete(id);
  if (activeTerm === id) { const next = [...terms.keys()].pop(); if (next) selectTerm(next); else { activeTerm = null; renderTermList(); } }
  else renderTermList();
}
function killTerm(id) { if (id == null) return; nex.term.kill(id); removeTerm(id); }
function killAllTerms() { for (const id of [...terms.keys()]) killTerm(id); }
const TICON = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 4l4 4-4 4M8 12h5"/></svg>';
function renderTermList() {
  const l = $('#tlist');
  l.hidden = terms.size < 2;
  l.innerHTML = [...terms.values()].map((t) => `<button class="${t.id === activeTerm ? 'on' : ''}" data-t="${t.id}" title="${esc(SHELL_NAME[t.name] || t.name)}">${TICON}<span>${esc(t.label)}</span><i data-k="${t.id}" title="Fechar terminal">×</i></button>`).join('');
}
$('#tlist').addEventListener('click', (e) => { const k = e.target.closest('[data-k]'); if (k) { killTerm(+k.dataset.k); return; } const b = e.target.closest('[data-t]'); if (b) selectTerm(+b.dataset.t); });
const fitTerm = debounce(() => { const t = terms.get(activeTerm); if (t && !t.el.hidden && t.el.offsetHeight) { try { t.fit.fit(); } catch {} } }, 40);
new ResizeObserver(fitTerm).observe($('#terms'));
$('#tNew').addEventListener('click', () => newTerminal());
$('#tKill').addEventListener('click', () => killTerm(activeTerm));
$('#tNewMenu').addEventListener('click', (e) => showMenu(Object.entries(SHELL_NAME).filter(([k]) => WIN || k === 'bash').map(([k, n]) => ({ t: n, run: () => newTerminal(k) })), e.currentTarget, 'down'));
const ensureTerm = async () => terms.get(activeTerm) || newTerminal();

/* ---------- Executar ---------- */
async function run() {
  if (!P) { toast('Abra ou crie um projeto primeiro.', 'info'); return; }
  const t = tabs.find((x) => x.id === activeId);
  const rel = t?.kind === 'file' ? t.p : null;
  const ext = rel ? extOf(rel) : '';
  if (SET.saveBeforeRun) await saveAll();
  const hasIndex = P.files.some((f) => f.p === 'index.html');
  const web = !rel || ['html', 'htm', 'css'].includes(ext) || (ext === 'js' && hasIndex && !rel.startsWith('src/'));
  if (web) {
    const page = rel && /\.html?$/.test(rel) ? rel : hasIndex ? 'index.html' : null;
    if (!page) { toast(rel ? `Ainda não sei executar arquivos .${ext}` : 'Abra um arquivo para executar.', 'info'); return; }
    try {
      const port = await nex.startServer(P.root, SET.port);
      const url = `http://127.0.0.1:${port}/${page.split('/').map(encodeURIComponent).join('/')}`;
      await nex.openUrl(url, SET.browser);
      const tt = await ensureTerm(); showPanel();
      tt.xt.write(`\r\n\x1b[36m● Site rodando em ${url}\x1b[0m \x1b[90m(o navegador recarrega quando você salva)\x1b[0m\r\n`);
      toast('Abrindo no navegador: ' + url, 'info');
    } catch (err) { toast('Não consegui abrir o site: ' + err.message, 'err'); }
    return;
  }
  const fn = RUN[ext];
  if (!fn) { toast(`Ainda não sei executar arquivos .${ext}`, 'info'); return; }
  const tt = await ensureTerm(); showPanel();
  const f = WIN ? rel.replace(/\//g, '\\') : rel;
  const cmd = fn(f, tt.name === 'powershell' ? ';' : '&&', tt.name);
  if (SET.clearOnRun) tt.xt.clear();
  if (tt.mode === 'pipe') tt.xt.write(cmd + '\r\n');
  nex.term.write(tt.id, cmd + '\r');
  tt.xt.focus();
}
const stop = () => { if (activeTerm != null) nex.term.write(activeTerm, '\x03'); };
$('#bRun').addEventListener('click', run); $('#bRun2').addEventListener('click', run); $('#bStop').addEventListener('click', stop);

/* ---------- Barra lateral: explorador, pesquisa, extensões ---------- */
function showSide(v) {
  document.body.classList.remove('noside');
  $$('.act [data-v]').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
  $('#vFiles').hidden = $('#tree').hidden = v !== 'files';
  $('#vSearch').hidden = $('#sRes').hidden = v !== 'search';
  $('#extList').hidden = v !== 'ext';
  if (v === 'search') setTimeout(() => $('#sIn').focus(), 20);
}
$$('.act [data-v]').forEach((b) => b.addEventListener('click', () => { if (b.classList.contains('on') && !document.body.classList.contains('noside')) toggleSide(); else showSide(b.dataset.v); }));
$('#sIn').addEventListener('input', debounce(async () => {
  const q = $('#sIn').value.trim(); const box = $('#sRes');
  if (!P) { box.innerHTML = '<div class="empty-side">Abra um projeto para pesquisar.</div>'; return; }
  if (q.length < 2) { box.innerHTML = ''; return; }
  const res = await nex.searchText(P.root, q);
  box.innerHTML = res.length ? res.map((r) => `<button class="row" style="height:auto;padding:4px 12px;display:block" data-sp="${esc(r.p)}" data-sl="${r.line}"><span style="display:block;color:var(--acc2);font-size:12px">${esc(r.p)}:${r.line}</span><span style="display:block;color:var(--mute);font-family:var(--code);font-size:12px;white-space:pre;overflow:hidden;text-overflow:ellipsis">${esc(r.text)}</span></button>`).join('') : '<div class="empty-side">Nada encontrado.</div>';
}, 250));
$('#sRes').addEventListener('click', (e) => { const b = e.target.closest('[data-sp]'); if (b) openFile(b.dataset.sp, true, +b.dataset.sl); });
function renderExtList() {
  const inst = new Set(P?.config?.extensoes || []);
  $('#extList').innerHTML = `<div class="sh"><span>EXTENSÕES</span><span style="padding-right:10px">${P ? inst.size + ' neste projeto' : ''}</span></div>` + EXTS.map((e) => `<div class="xrow"><div class="xic" style="background:${e.c}">${esc(e.n[0])}</div><div><b>${esc(e.n)}</b><small>${esc(e.d)}</small></div><button class="xb${inst.has(e.id) ? ' in' : ''}" data-x="${e.id}">${inst.has(e.id) ? 'Remover' : 'Instalar'}</button></div>`).join('');
}
$('#extList').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-x]'); if (!b) return;
  if (!P) { toast('Abra um projeto para instalar extensões nele.', 'info'); return; }
  P.config = P.config || { nome: P.name, linguagens: [], extensoes: [] };
  const set = new Set(P.config.extensoes || []); const id = b.dataset.x;
  set.has(id) ? set.delete(id) : set.add(id);
  P.config.extensoes = [...set];
  await nex.write(P.root, '.nexcode/projeto.json', JSON.stringify(P.config, null, 2) + '\n');
  toast(`${X[id].n} ${set.has(id) ? 'instalada' : 'removida'} neste projeto`, 'ok');
  renderExtList();
});

/* ---------- Menus ---------- */
const menu = $('#menu');
function showMenu(items, anchor, dir = 'up') {
  menu.innerHTML = items.map((it, i) => (it === '-' ? '<hr>' : `<button data-i="${i}" role="menuitem">${esc(it.t)}${it.k ? `<kbd>${esc(it.k)}</kbd>` : ''}</button>`)).join('');
  menu.hidden = false;
  const r = anchor.getBoundingClientRect();
  if (dir === 'up') { menu.style.left = r.right + 6 + 'px'; menu.style.top = ''; menu.style.bottom = innerHeight - r.bottom + 'px'; }
  else { menu.style.bottom = ''; menu.style.top = r.bottom + 4 + 'px'; menu.style.left = Math.min(r.left, innerWidth - 260) + 'px'; }
  menu.onclick = (e) => { const b = e.target.closest('[data-i]'); if (!b) return; menu.hidden = true; items[+b.dataset.i].run(); };
  menu.querySelector('button')?.focus();
}
document.addEventListener('mousedown', (e) => { if (!menu.hidden && !menu.contains(e.target)) menu.hidden = true; });
menu.addEventListener('keydown', (e) => { const items = $$('#menu button'); const i = items.indexOf(document.activeElement); if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); } if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); } });
$('#aGear').addEventListener('click', (e) => showMenu([
  { t: 'Paleta de comandos…', k: 'Ctrl+Shift+P', run: () => openPal('>') },
  '-',
  { t: 'Configurações', k: 'Ctrl+,', run: () => openSpecial('settings') },
  { t: 'Sugestões e correção', run: () => openSpecial('settings', 'smart') },
  { t: 'Tema de cores', run: () => openPal('>Tema') },
  { t: 'Terminal', run: () => openSpecial('settings', 'terminal') },
  { t: 'Atalhos de teclado', run: () => openSpecial('settings', 'keys') },
  { t: 'Extensões', k: 'Ctrl+Shift+X', run: () => showSide('ext') },
  '-',
  { t: 'Bem-vindo e novidades', run: () => openSpecial('welcome') },
  { t: 'Sobre o NEXCODE', run: () => openSpecial('settings', 'about') }
], e.currentTarget, 'up'));

/* ---------- Pesquisa do topo (como no VS Code) ---------- */
const ccIn = $('#ccIn'), pal = $('#pal');
let palItems = [], palSel = 0, palTimer = 0;
const COMMANDS = () => [
  { t: 'Novo projeto', k: 'Ctrl+Alt+N', run: openDlg }, { t: 'Abrir pasta', k: 'Ctrl+O', run: openFolder },
  { t: 'Salvar', k: 'Ctrl+S', run: saveActive }, { t: 'Salvar tudo', k: 'Ctrl+Shift+S', run: saveAll },
  { t: 'Executar', k: 'F5', run }, { t: 'Parar execução', k: 'Shift+F5', run: stop },
  { t: 'Terminal: novo terminal', k: "Ctrl+Shift+'", run: () => newTerminal() }, { t: 'Terminal: mostrar/ocultar', k: 'Ctrl+J', run: togglePanel },
  ...Object.entries(SHELL_NAME).map(([k, n]) => ({ t: 'Terminal: novo ' + n, run: () => newTerminal(k) })),
  { t: 'Mostrar/ocultar barra lateral', k: 'Ctrl+B', run: toggleSide }, { t: 'Pesquisar no projeto', k: 'Ctrl+Shift+F', run: () => showSide('search') },
  { t: 'Extensões', k: 'Ctrl+Shift+X', run: () => showSide('ext') }, { t: 'Configurações', k: 'Ctrl+,', run: () => openSpecial('settings') },
  { t: 'Bem-vindo e novidades', run: () => openSpecial('welcome') }, { t: 'Atalhos de teclado', run: () => openSpecial('settings', 'keys') },
  { t: 'Ir para linha', k: 'Ctrl+G', run: () => openPal(':') }, { t: 'Ir para símbolo no arquivo', k: 'Ctrl+Shift+O', run: () => openPal('@') },
  { t: 'Formatar documento', k: 'Shift+Alt+F', run: () => ed.getAction('editor.action.formatDocument')?.run() },
  { t: 'Fechar aba', k: 'Ctrl+W', run: () => closeTab(activeId) }, { t: 'Fechar todas as abas', run: async () => { for (const t of [...tabs]) await closeTab(t.id); } },
  { t: 'Abrir a pasta do projeto no Windows', run: () => P && nex.reveal(P.root) },
  { t: 'Recarregar a janela', run: () => location.reload() },
  ...THEMES.map((t) => ({ t: 'Tema de cores: ' + t.n, run: () => { applyTheme(t.id); saveSettings(); } }))
];
function fuzzy(q, s) {
  const a = norm(q), b = norm(s); let i = 0, score = 0, last = -2; const hits = [];
  for (let j = 0; j < b.length && i < a.length; j++) if (b[j] === a[i]) { score += j === last + 1 ? 3 : 1; if (j === 0 || /[\/._ -]/.test(b[j - 1])) score += 2; hits.push(j); last = j; i++; }
  return i === a.length ? { score: score - b.length * 0.02, hits } : null;
}
const markHits = (s, hits) => [...s].map((c, i) => (hits.includes(i) ? `<mark>${esc(c)}</mark>` : esc(c))).join('');
function openPal(prefix) { if (prefix != null) ccIn.value = prefix; pal.hidden = false; ccIn.focus(); const n = ccIn.value.length; ccIn.setSelectionRange(n, n); updatePal(); }
function closePal() { pal.hidden = true; ccIn.value = ''; ccIn.blur(); }
async function updatePal() {
  const v = ccIn.value; let mode = 'files', q = v;
  if (v.startsWith('>')) { mode = 'cmd'; q = v.slice(1).trim(); } else if (v.startsWith(':')) { mode = 'line'; q = v.slice(1).trim(); } else if (v.startsWith('@')) { mode = 'sym'; q = v.slice(1).trim(); } else if (v.startsWith('%')) { mode = 'text'; q = v.slice(1).trim(); } else if (v.startsWith('?')) mode = 'help';
  $('#palH').innerHTML = { files: 'Arquivos do projeto · <b>&gt;</b> comandos · <b>:</b> linha · <b>@</b> símbolos · <b>%</b> texto · <b>?</b> ajuda', cmd: 'Comandos', line: 'Ir para a linha (ex: :25 ou :25:4)', sym: 'Símbolos do arquivo aberto (funções, classes, variáveis)', text: 'Texto em todos os arquivos do projeto', help: 'O que dá pra fazer aqui' }[mode];
  let items = [];
  if (mode === 'files') {
    if (!P) items = [{ html: '<span class="d">Nenhuma pasta aberta.</span> Abrir pasta…', run: openFolder }];
    else {
      const files = P.files.filter((f) => !f.dir);
      const list = q ? files.map((f) => { const name = f.p.split('/').pop(); const m = fuzzy(q, name) || fuzzy(q, f.p); return m ? { f, name, m: fuzzy(q, name), s: m.score } : null; }).filter(Boolean).sort((a, b) => b.s - a.s).slice(0, 60)
        : files.slice(0, 60).map((f) => ({ f, name: f.p.split('/').pop() }));
      items = list.map(({ f, name, m }) => ({ html: `${icon(f.p)}<span>${m ? markHits(name, m.hits) : esc(name)}</span><span class="d">${esc(f.p.includes('/') ? f.p.slice(0, f.p.lastIndexOf('/')) : '')}</span>`, run: () => openFile(f.p, true, null, true) }));
    }
  } else if (mode === 'cmd') {
    items = COMMANDS().map((c) => ({ c, m: q ? fuzzy(q, c.t) : { score: 0, hits: [] } })).filter((x) => x.m).sort((a, b) => b.m.score - a.m.score).map(({ c, m }) => ({ html: `<span>${markHits(c.t, m.hits)}</span>${c.k ? `<kbd>${esc(c.k)}</kbd>` : ''}`, run: c.run }));
  } else if (mode === 'line') {
    const [ln, col] = q.split(':').map(Number); const model = ed.getModel();
    items = !model ? [{ html: '<span class="d">Abra um arquivo primeiro.</span>', run: () => {} }] : ln ? [{ html: `Ir para a linha ${ln}${col ? ', coluna ' + col : ''} <span class="d">de ${model.getLineCount()}</span>`, run: () => { ed.setPosition({ lineNumber: ln, column: col || 1 }); ed.revealLineInCenter(ln); ed.focus(); } }] : [{ html: `<span class="d">Digite o número da linha (1 a ${model.getLineCount()})</span>`, run: () => {} }];
  } else if (mode === 'sym') {
    const model = ed.getModel(); const syms = [];
    if (model) model.getLinesContent().forEach((l, i) => { const m = l.match(/(?:function|def|class|fun|fn|func|interface|struct|const|let|var|val)\s+([A-Za-z_$][\w$]*)/) || l.match(/^\s*([.#]?[\w-][\w\s.#:>,-]*?)\s*\{\s*$/) || l.match(/\bid="([^"]+)"/); if (m) syms.push({ n: m[1].trim(), line: i + 1, k: (l.match(/function|def|class|fun|fn|func|interface|struct|const|let|var|val/) || ['seletor'])[0] }); });
    items = syms.map((s) => ({ s, m: q ? fuzzy(q, s.n) : { hits: [] } })).filter((x) => x.m).map(({ s, m }) => ({ html: `<span>${markHits(s.n, m.hits)}</span><span class="d">${esc(s.k)}</span><kbd>${s.line}</kbd>`, run: () => { ed.setPosition({ lineNumber: s.line, column: 1 }); ed.revealLineInCenter(s.line); ed.focus(); } }));
    if (!model) items = [{ html: '<span class="d">Abra um arquivo primeiro.</span>', run: () => {} }];
  } else if (mode === 'text') {
    clearTimeout(palTimer);
    if (!P || q.length < 2) items = [{ html: `<span class="d">${P ? 'Digite pelo menos 2 letras.' : 'Abra um projeto primeiro.'}</span>`, run: () => {} }];
    else { palTimer = setTimeout(async () => { const res = await nex.searchText(P.root, q); if (ccIn.value.slice(1).trim() !== q) return; drawPal(res.map((r) => ({ html: `${icon(r.p)}<span>${esc(r.text)}</span><span class="d">${esc(r.p)}:${r.line}</span>`, run: () => openFile(r.p, true, r.line) }))); }, 200); items = [{ html: '<span class="d">Procurando…</span>', run: () => {} }]; }
  } else {
    items = [['', 'Pesquisar arquivos pelo nome'], ['>', 'Rodar um comando'], [':', 'Ir para uma linha'], ['@', 'Ir para uma função ou classe'], ['%', 'Procurar um texto em todo o projeto']].map(([p, d]) => ({ html: `<b style="color:var(--acc2);width:20px">${esc(p || '…')}</b><span>${esc(d)}</span>`, run: () => openPal(p), keep: true }));
  }
  drawPal(items);
}
function drawPal(items) {
  palItems = items; palSel = 0;
  $('#palL').innerHTML = items.length ? items.map((it, i) => `<li data-i="${i}" class="${i === 0 ? 'on' : ''}" role="option">${it.html}</li>`).join('') : '<li class="empty">Nada encontrado</li>';
}
function palMove(d) { if (!palItems.length) return; palSel = (palSel + d + palItems.length) % palItems.length; $$('#palL li').forEach((li, i) => li.classList.toggle('on', i === palSel)); $('#palL li.on')?.scrollIntoView({ block: 'nearest' }); }
function palRun(i) { const it = palItems[i]; if (!it) return; if (!it.keep) closePal(); it.run(); }
ccIn.addEventListener('focus', () => { if (pal.hidden) openPal(); });
ccIn.addEventListener('input', updatePal);
ccIn.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); palMove(1); } else if (e.key === 'ArrowUp') { e.preventDefault(); palMove(-1); } else if (e.key === 'Enter') { e.preventDefault(); palRun(palSel); } else if (e.key === 'Escape') { closePal(); } });
ccIn.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== ccIn) { pal.hidden = true; ccIn.value = ''; } }, 120));
$('#palL').addEventListener('mousedown', (e) => { e.preventDefault(); const li = e.target.closest('[data-i]'); if (li) palRun(+li.dataset.i); });

/* ---------- Boas-vindas ---------- */
function renderWelcome() {
  const [cur, ...old] = CHANGELOG;
  $('#view').innerHTML = `<div class="wel">
  <div class="whero"><svg width="96" height="96" viewBox="0 0 64 64"><defs><linearGradient id="wg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2563EB"/><stop offset="1" stop-color="#06B6D4"/></linearGradient></defs><path d="M32 3l25 14.5v29L32 61 7 46.5v-29z" fill="#0B1120" stroke="url(#wg)" stroke-width="3" stroke-linejoin="round"/><path d="M23 42V22l18 20V22" fill="none" stroke="url(#wg)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="48" cy="13" r="3" fill="#06B6D4"/></svg>
  <div><h1>Bem-vindo ao NEX<b>CODE</b></h1><p>Crie, escreva e rode projetos em várias linguagens, com ajuda pra digitar e corrigir.</p><span class="ver">versão ${VERSION}</span></div></div>
  <div class="wgrid"><div>
    <h2>Começar</h2><div class="wacts">
      <button data-w="new">+ Novo projeto<kbd>Ctrl+Alt+N</kbd></button><button data-w="open">Abrir pasta…<kbd>Ctrl+O</kbd></button>
      <button data-w="pal">Pesquisar arquivos e comandos<kbd>Ctrl+P</kbd></button><button data-w="settings">Configurações<kbd>Ctrl+,</kbd></button></div>
    <h2>Recentes</h2><div class="wrec">${recent.length ? recent.map((r) => `<button data-r="${esc(r)}"><span>${esc(r.split(/[\\/]/).pop())}</span><small>${esc(r)}</small></button>`).join('') : '<p class="none">Nenhum projeto aberto ainda.</p>'}</div>
  </div><div>
    <div class="news"><div class="nh"><b>Novidades da versão ${cur.v}</b><span>${esc(cur.title)} · ${esc(cur.date)}</span></div><ul>${cur.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>
    <div class="hist"><h2 style="margin-top:22px">Versões anteriores</h2>${old.map((c) => `<details><summary>${c.v}<span>${esc(c.title)} · ${esc(c.date)}</span></summary><ul>${c.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></details>`).join('')}</div>
  </div></div>
  <label class="wshow"><input type="checkbox" id="wShow"${SET.showWelcome ? ' checked' : ''}> Mostrar esta página ao abrir o NEXCODE</label></div>`;
  $('#wShow').addEventListener('change', (e) => { SET.showWelcome = e.target.checked; saveSettings(); });
}
$('#view').addEventListener('click', (e) => {
  const w = e.target.closest('[data-w]'); if (w) ({ new: openDlg, open: openFolder, pal: () => openPal(''), settings: () => openSpecial('settings') })[w.dataset.w]();
  const r = e.target.closest('[data-r]'); if (r) openProject(r.dataset.r, { openMain: true });
});

/* ---------- Configurações ---------- */
const SECTIONS = [
  { id: 'editor', t: 'Editor', d: 'Como o código aparece e se comporta enquanto você digita.', items: [
    { k: 'fontSize', t: 'Tamanho da fonte', d: 'Tamanho das letras do código.', type: 'range', min: 10, max: 26, unit: 'px' },
    { k: 'fontFamily', t: 'Fonte do código', type: 'select', opts: { cascadia: 'Cascadia Code', consolas: 'Consolas', jetbrains: 'JetBrains Mono', fira: 'Fira Code' } },
    { k: 'tabSize', t: 'Tamanho do recuo', d: 'Quantos espaços cada Tab vale.', type: 'select', opts: { 2: '2 espaços', 4: '4 espaços' } },
    { k: 'wrap', t: 'Quebra de linha automática', d: 'Linhas longas continuam na linha de baixo.', type: 'toggle' },
    { k: 'minimap', t: 'Minimapa', d: 'Miniatura do arquivo na lateral direita do editor.', type: 'toggle' },
    { k: 'lineNumbers', t: 'Números das linhas', type: 'toggle' },
    { k: 'cursorStyle', t: 'Formato do cursor', type: 'select', opts: { line: 'Linha', block: 'Bloco', underline: 'Sublinhado' } },
    { k: 'smoothCaret', t: 'Cursor com animação suave', type: 'toggle' }] },
  { id: 'smart', t: 'Sugestões e correção', d: 'O NEX ajuda a escrever e corrige erros pequenos sozinho, em todas as linguagens. Ctrl+Z desfaz qualquer correção.', items: [
    { k: 'inlineSuggest', t: 'Sugerir o resto da linha', d: 'Mostra em cinza como a linha pode terminar. Tab aceita; se continuar digitando, a sugestão some.', type: 'toggle' },
    { k: 'suggestions', t: 'Lista de sugestões ao digitar', d: 'Caixinha com nomes e palavras do arquivo e da linguagem.', type: 'toggle' },
    { k: 'autoCloseBrackets', t: 'Fechar parênteses, colchetes e aspas', d: 'Ao abrir ( [ { " o fechamento já aparece.', type: 'toggle' },
    { k: 'autoHtmlClose', t: 'Fechar tags HTML', d: 'Ao digitar <div> o </div> aparece sozinho.', type: 'toggle' },
    { k: 'autoHtmlTags', t: 'Completar < e > esquecidos no HTML', d: 'Escreveu input type="text" e apertou Enter? Vira <input type="text">.', type: 'toggle' },
    { k: 'autoFixTypos', t: 'Corrigir palavras digitadas errado', d: 'boddy → body, fucntion → function, pritn → print. Não mexe nos nomes que você mesmo criou.', type: 'toggle' },
    { k: 'autoSemicolon', t: 'Colocar ; no fim da linha', d: 'Em JS, TS, Java, C#, C++, PHP, Dart, Rust e CSS, ao apertar Enter.', type: 'toggle' },
    { k: 'autoCloseLine', t: 'Fechar o que ficou aberto na linha', d: 'console.log("oi" + Enter vira console.log("oi");', type: 'toggle' },
    { k: 'pythonColon', t: 'Dois-pontos no Python', d: 'if, for, def, class e outros ganham o : e o recuo certo.', type: 'toggle' }] },
  { id: 'look', t: 'Aparência', d: 'Cores do código.', items: [{ k: 'theme', t: 'Tema de cores do código', type: 'theme' }] },
  { id: 'terminal', t: 'Terminal', d: 'O terminal integrado embaixo do editor.', items: [
    { k: 'shell', t: 'Terminal padrão', d: 'Qual terminal abre quando você clica no +.', type: 'select', opts: { powershell: 'PowerShell', cmd: 'Prompt de Comando', bash: 'Git Bash' } },
    { k: 'venv', t: 'Ativar a .venv sozinho', d: 'Em projetos Python, o terminal já abre com o ambiente ativado, como no VS Code.', type: 'toggle' },
    { k: 'termFontSize', t: 'Tamanho da fonte do terminal', type: 'range', min: 10, max: 22, unit: 'px' },
    { k: 'termCursorBlink', t: 'Cursor piscando no terminal', type: 'toggle' }] },
  { id: 'files', t: 'Arquivos e projetos', d: 'Onde os projetos ficam e como são salvos.', items: [
    { k: 'autosave', t: 'Salvar automaticamente', d: 'Salva enquanto você digita.', type: 'toggle' },
    { k: 'autosaveDelay', t: 'Tempo para salvar sozinho', d: 'Quanto esperar depois da última tecla.', type: 'range', min: 300, max: 3000, step: 100, unit: 'ms' },
    { k: 'base', t: 'Pasta padrão dos novos projetos', d: 'Onde a janela de Novo projeto começa.', type: 'folder' },
    { k: 'spaceMode', t: 'Espaços no nome da pasta', d: 'Como o nome do projeto vira nome de pasta.', type: 'select', opts: { hifen: 'com hífen', under: 'com underline', pascal: 'JuntoMaiúsculo', manter: 'manter espaços' } },
    { k: 'reopenLast', t: 'Reabrir o último projeto', d: 'Ao abrir o NEXCODE, volta para onde você parou.', type: 'toggle' },
    { k: 'showWelcome', t: 'Mostrar boas-vindas ao abrir', type: 'toggle' }] },
  { id: 'run', t: 'Executar', d: 'O que acontece quando você aperta o play.', items: [
    { k: 'browser', t: 'Abrir sites no', type: 'select', opts: { padrao: 'Navegador padrão', chrome: 'Google Chrome', edge: 'Microsoft Edge', firefox: 'Firefox' } },
    { k: 'port', t: 'Porta do servidor local', d: 'Se estiver ocupada, o NEXCODE usa a próxima livre.', type: 'number', min: 1024, max: 65000 },
    { k: 'saveBeforeRun', t: 'Salvar antes de executar', type: 'toggle' },
    { k: 'clearOnRun', t: 'Limpar o terminal antes de executar', type: 'toggle' }] },
  { id: 'keys', t: 'Atalhos de teclado', d: 'Os principais atalhos do NEXCODE.', items: [{ k: '_keys', t: 'Lista de atalhos', type: 'keys' }] },
  { id: 'about', t: 'Sobre', d: '', items: [{ k: '_about', t: 'NEXCODE', type: 'about' }] }
];
const KEYS = [['Ctrl+P', 'Pesquisar arquivos'], ['Ctrl+Shift+P', 'Paleta de comandos'], ['Ctrl+G', 'Ir para linha'], ['Ctrl+Shift+O', 'Ir para símbolo'], ['Ctrl+Shift+F', 'Pesquisar no projeto'], ['Ctrl+S', 'Salvar'], ['Ctrl+W', 'Fechar aba'], ['Ctrl+Tab', 'Próxima aba'], ['F5', 'Executar'], ['Shift+F5', 'Parar'], ['Ctrl+J', 'Mostrar/ocultar terminal'], ["Ctrl+Shift+'", 'Novo terminal'], ['Ctrl+B', 'Mostrar/ocultar barra lateral'], ['Ctrl+Alt+N', 'Novo projeto'], ['Ctrl+O', 'Abrir pasta'], ['Ctrl+,', 'Configurações'], ['Tab', 'Aceitar a sugestão em cinza'], ['Ctrl+Z', 'Desfazer (inclusive correções automáticas)'], ['1 clique no explorador', 'Pré-visualizar arquivo'], ['2 cliques no explorador', 'Abrir e manter a aba']];
let setQuery = '';
function settingControl(it) {
  const v = SET[it.k];
  if (it.type === 'toggle') return `<input type="checkbox" class="sw" data-k="${it.k}"${v ? ' checked' : ''} aria-label="${esc(it.t)}">`;
  if (it.type === 'range') return `<div class="rng"><input type="range" data-k="${it.k}" min="${it.min}" max="${it.max}" step="${it.step || 1}" value="${v}" aria-label="${esc(it.t)}"><output>${v}${it.unit || ''}</output></div>`;
  if (it.type === 'number') return `<input class="t mono" type="number" data-k="${it.k}" min="${it.min}" max="${it.max}" value="${v}" style="width:110px" aria-label="${esc(it.t)}">`;
  if (it.type === 'select') return `<div class="seg">${Object.entries(it.opts).map(([o, n]) => `<button type="button" data-k="${it.k}" data-v="${o}" aria-pressed="${String(v) === o}">${esc(n)}</button>`).join('')}</div>`;
  if (it.type === 'folder') return `<div class="pathrow" style="min-width:min(420px,50vw)"><input class="t mono" data-k="${it.k}" value="${esc(v)}" aria-label="${esc(it.t)}"><button class="btn" data-pick="${it.k}">Procurar…</button></div>`;
  if (it.type === 'theme') return `<div class="seg">${THEMES.map((t) => `<button type="button" data-k="theme" data-v="${t.id}" aria-pressed="${t.id === SET.theme}"><i class="dot" style="background:${t.bg};box-shadow:inset 0 0 0 3px ${t.kw}"></i>${esc(t.n)}</button>`).join('')}</div>`;
  if (it.type === 'keys') return `<div class="keys">${KEYS.map(([k, d]) => `<kbd>${esc(k)}</kbd><span>${esc(d)}</span>`).join('')}</div>`;
  if (it.type === 'about') return `<p>Versão <b style="display:inline;color:var(--acc2)">${VERSION}</b> · Electron + Monaco (o editor do VS Code) + xterm.js.</p><p>Criado por Ray Sousa. Gratuito.</p><p>Terminal: ${info.ptyMode === 'pty' ? 'completo (node-pty)' : 'modo simples'} · Dados em ${esc(info.home)}</p>`;
  return '';
}
const hl = (s) => { if (!setQuery) return esc(s); const i = norm(s).indexOf(norm(setQuery)); return i < 0 ? esc(s) : esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + setQuery.length)) + '</mark>' + esc(s.slice(i + setQuery.length)); };
function renderSettings(section) {
  const view = $('#view');
  if (!view.querySelector('.set')) {
    view.innerHTML = `<div class="set"><nav class="snav" id="snav"></nav><div class="smain"><div class="shead"><h1>Configurações</h1><div class="ssearch"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="7" cy="7" r="4.6"/><path d="M10.5 10.5L14 14"/></svg><input id="setQ" placeholder="Pesquisar configurações pelo nome" autocomplete="off" value="${esc(setQuery)}"></div></div><div class="sscroll" id="sscroll"></div></div></div>`;
    $('#setQ').addEventListener('input', (e) => { setQuery = e.target.value.trim(); drawSettings(); });
    $('#sscroll').addEventListener('scroll', spy);
  }
  drawSettings();
  if (section) setTimeout(() => $('#sec-' + section)?.scrollIntoView({ block: 'start' }), 30);
}
function drawSettings() {
  const q = norm(setQuery);
  const secs = SECTIONS.map((s) => ({ ...s, list: s.items.filter((it) => !q || norm(s.t + ' ' + it.t + ' ' + (it.d || '') + ' ' + Object.values(it.opts || {}).join(' ')).includes(q)) })).filter((s) => s.list.length);
  $('#snav').innerHTML = SECTIONS.map((s) => { const c = secs.find((x) => x.id === s.id)?.list.length || 0; return `<button data-sec="${s.id}"${q && !c ? ' style="opacity:.4"' : ''}>${esc(s.t)}${q ? `<small>${c}</small>` : ''}</button>`; }).join('');
  $('#sscroll').innerHTML = secs.length ? secs.map((s) => `<section class="ssec" id="sec-${s.id}"><h2>${esc(s.t)}</h2>${s.d ? `<p>${esc(s.d)}</p>` : ''}${s.list.map((it) => `<div class="sitem${['keys', 'about', 'theme'].includes(it.type) ? ' full' : ''}"><div><b>${hl(it.t)}</b>${it.d ? `<p>${hl(it.d)}</p>` : ''}</div>${settingControl(it)}</div>`).join('')}</section>`).join('') : `<div class="snone">Nenhuma configuração com “${esc(setQuery)}”.</div>`;
  spy();
}
function spy() {
  const sc = $('#sscroll'); if (!sc) return;
  let cur = null; for (const s of $$('.ssec')) if (s.offsetTop - sc.offsetTop <= sc.scrollTop + 40) cur = s.id.slice(4);
  cur = cur || $$('.ssec')[0]?.id.slice(4);
  $$('#snav button').forEach((b) => b.classList.toggle('on', b.dataset.sec === cur));
}
function setSetting(k, v) {
  if (typeof DEF[k] === 'number') v = Number(v);
  SET[k] = v; saveSettings();
  ed.updateOptions(editorOpts());
  if (k === 'tabSize') for (const d of docs.values()) d.model.updateOptions({ tabSize: v });
  if (k === 'theme') applyTheme(v);
  for (const t of terms.values()) { t.xt.options.fontSize = SET.termFontSize; t.xt.options.cursorBlink = SET.termCursorBlink; t.xt.options.fontFamily = FONTS[SET.fontFamily]; }
  fitTerm(); renderStatus();
}
$('#view').addEventListener('click', async (e) => {
  const nav = e.target.closest('[data-sec]'); if (nav) { $('#sec-' + nav.dataset.sec)?.scrollIntoView({ block: 'start' }); return; }
  const b = e.target.closest('button[data-k]');
  if (b) { setSetting(b.dataset.k, b.dataset.v); b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); return; }
  const pick = e.target.closest('[data-pick]');
  if (pick) { const dir = await nex.pickFolder({ title: 'Pasta padrão dos projetos', defaultPath: SET[pick.dataset.pick] }); if (dir) { setSetting(pick.dataset.pick, dir); drawSettings(); } }
});
$('#view').addEventListener('input', (e) => {
  const el = e.target.closest('input[data-k]'); if (!el || el.type === 'checkbox') return;
  setSetting(el.dataset.k, el.value);
  if (el.type === 'range') el.nextElementSibling.textContent = el.value + (SECTIONS.flatMap((s) => s.items).find((i) => i.k === el.dataset.k)?.unit || '');
});
$('#view').addEventListener('change', (e) => { const el = e.target.closest('input[type=checkbox][data-k]'); if (el) setSetting(el.dataset.k, el.checked); });

/* ================= Novo projeto ================= */
const S = { space: SET.spaceMode, plat: 'both', langs: new Set(['html', 'js']), theme: SET.theme, ext: new Set(), off: new Set(), folderTouched: false };
const recOk = (e, langs, plat) => { if (e.f === '*') return true; if (e.p && !(plat === e.p || plat === 'both')) return false; return e.f.some((l) => langs.has(l)); };
function slug(name, mode) {
  const clean = name.trim().replace(/[<>:"/\\|?*]/g, '');
  if (mode === 'manter') return clean.replace(/\s+/g, ' ');
  const w = clean.normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^A-Za-z0-9]+/).filter(Boolean);
  if (mode === 'pascal') return w.map((x) => x[0].toUpperCase() + x.slice(1)).join('');
  return w.join(mode === 'under' ? '_' : '-').toLowerCase();
}
const sep = WIN ? '\\' : '/';
function fullPath() { const b = $('#pBase').value.trim().replace(/[\\/]+$/, ''); const f = $('#pFolder').value.trim(); const p = b + sep + f; return /\s/.test(p) ? `"${p}"` : p; }
function syncFolder() { if (!S.folderTouched) $('#pFolder').value = slug($('#pName').value, S.space); $('#pFull').textContent = fullPath(); validate(); }
const pressSeg = (box, v) => $$(box + ' [data-v]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === v));
function blockReason(id) {
  if (S.langs.has(id)) return '';
  if (S.plat === 'mobile' && !MOBILE_OK.includes(id)) return 'não serve para app mobile';
  for (const s of S.langs) if (!COMP[id]?.has(s)) return `não combina com ${L[s].name}`;
  return '';
}
function renderLangs() {
  $('#pStacks').innerHTML = STACKS.map((s, i) => `<button type="button" data-s="${i}" title="${esc(s.l.map((x) => L[x].name).join(' + '))}">${esc(s.n)}</button>`).join('');
  $('#pLangs').innerHTML = LANGS.map((l) => { const r = blockReason(l.id); return `<button type="button" data-l="${l.id}" aria-pressed="${S.langs.has(l.id)}"${r ? ` disabled title="${esc(l.name)} ${esc(r)}"` : ''}><i class="dot" style="background:${l.c}"></i>${l.name}</button>`; }).join('');
  const sel = [...S.langs].map((i) => L[i].name), can = LANGS.filter((l) => !S.langs.has(l.id) && !blockReason(l.id)).map((l) => l.name);
  $('#pLangHint').innerHTML = !sel.length ? 'Escolha uma linguagem ou um dos atalhos acima.' : `Você marcou <b>${esc(sel.join(' + '))}</b>. ` + (can.length ? `Ainda combina com: ${esc(can.join(', '))}.` : 'Nenhuma outra linguagem combina com essa escolha.');
}
function renderExts() {
  for (const e of EXTS) { if (recOk(e, S.langs, S.plat)) { if (!S.off.has(e.id)) S.ext.add(e.id); } else if (e.f !== '*' && e.f.length) S.ext.delete(e.id); }
  const rec = EXTS.filter((e) => recOk(e, S.langs, S.plat)), oth = EXTS.filter((e) => !recOk(e, S.langs, S.plat));
  const row = (e, r) => `<label class="ext"><input type="checkbox" data-e="${e.id}"${S.ext.has(e.id) ? ' checked' : ''}><span><b>${esc(e.n)}</b>${e.ia ? '<em class="ia">IA</em>' : ''}${r ? '<em>recomendada</em>' : ''}<small>${esc(e.d)}</small></span></label>`;
  $('#pExts').innerHTML = '<div class="exh">Recomendadas para este projeto</div>' + rec.map((e) => row(e, 1)).join('') + '<div class="exh">Outras</div>' + oth.map((e) => row(e, 0)).join('');
}
const themeChips = (sel) => THEMES.map((t) => `<button type="button" data-v="${t.id}" aria-pressed="${t.id === sel}"><i class="dot" style="background:${t.bg};box-shadow:inset 0 0 0 3px ${t.kw}"></i>${esc(t.n)}</button>`).join('');
function hlCode(code, t) {
  const re = /(\/\/[^\n]*|#[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`[^`]*`)|(\b\d+(?:\.\d+)?\b)|(\b(?:def|return|if|else|for|in|import|from|const|let|function|class|fun|val|fn|func|package|public|static|void|type|new|using|int|extends|final|override|echo)\b)|(\b[A-Za-z_]\w*(?=\s*\())/g;
  let h = '', i = 0, m;
  while ((m = re.exec(code))) { h += esc(code.slice(i, m.index)); const col = m[1] ? t.com : m[2] ? t.str : m[3] ? t.num : m[4] ? t.kw : t.fn; h += `<span style="color:${col}${m[1] ? ';font-style:italic' : ''}">${esc(m[0])}</span>`; i = re.lastIndex; }
  h += esc(code.slice(i));
  return h.split('\n').map((ln, k) => `<span class="n" style="color:${t.ln}">${k + 1}</span>${ln}`).join('\n');
}
function renderPrev() {
  const t = T[S.theme]; const first = LANGS.find((l) => S.langs.has(l.id) && l.id !== 'html') || L.js;
  const files = first.files($('#pName').value || 'Meu projeto', 'meu-projeto'); const p = mainFile(Object.keys(files));
  const pv = $('#pPrev'); pv.style.background = t.bg; pv.style.color = t.fg; pv.innerHTML = hlCode(files[p].trimEnd(), t);
}
function validate() {
  const okN = $('#pName').value.trim().length > 0, okF = $('#pFolder').value.trim().length > 0, okB = $('#pBase').value.trim().length > 0, okL = S.langs.size > 0;
  $('#pCreate').disabled = !(okN && okF && okB && okL);
  const h = $('#pHint'); h.classList.remove('err');
  h.textContent = !okN ? 'Dê um nome ao projeto.' : !okB ? 'Escolha onde salvar.' : !okF ? 'Defina o nome da pasta.' : !okL ? 'Marque pelo menos uma linguagem.' : `${S.langs.size} linguagem(ns) · ${S.ext.size} extensões`;
}
const refreshForm = () => { renderLangs(); renderExts(); renderPrev(); validate(); };
let creating = false;
function openDlg() {
  menu.hidden = true; closePal();
  $('#form').hidden = false; $('#prog').hidden = true; $('#pCreate').hidden = false; $('#pCancel').textContent = 'Cancelar'; $('#pCancel').disabled = false;
  if (!$('#pBase').value) $('#pBase').value = SET.base;
  S.theme = SET.theme; pressSeg('#pPlat', S.plat); pressSeg('#pSpace', S.space); $('#pTheme').innerHTML = themeChips(S.theme);
  refreshForm(); syncFolder();
  $('#dlg').hidden = false; setTimeout(() => { $('#pName').focus(); $('#pName').select(); }, 30);
}
const closeDlg = () => { if (!creating) $('#dlg').hidden = true; };
$('#bNew').addEventListener('click', openDlg);
$('#pName').addEventListener('input', () => { syncFolder(); renderPrev(); });
$('#pBase').addEventListener('input', syncFolder);
$('#pFolder').addEventListener('input', (e) => { S.folderTouched = e.target.value.trim() !== ''; syncFolder(); });
$('#pBrowse').addEventListener('click', async () => { const dir = await nex.pickFolder({ title: 'Onde criar o projeto', defaultPath: $('#pBase').value.trim() || SET.base }); if (dir) { $('#pBase').value = dir; syncFolder(); } });
$('#pSpace').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; S.space = b.dataset.v; S.folderTouched = false; pressSeg('#pSpace', S.space); syncFolder(); });
$('#pPlat').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; S.plat = b.dataset.v; pressSeg('#pPlat', S.plat); const removed = S.plat === 'mobile' ? [...S.langs].filter((id) => !MOBILE_OK.includes(id)) : []; removed.forEach((id) => S.langs.delete(id)); refreshForm(); if (removed.length) $('#pHint').textContent = `Removido para mobile: ${removed.map((i) => L[i].name).join(', ')}`; });
$('#pLangs').addEventListener('click', (e) => { const b = e.target.closest('[data-l]'); if (!b || b.disabled) return; const id = b.dataset.l; S.langs.has(id) ? S.langs.delete(id) : S.langs.add(id); refreshForm(); });
$('#pStacks').addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (!b) return; const s = STACKS[+b.dataset.s]; S.langs = new Set(s.l); S.plat = s.plat; pressSeg('#pPlat', S.plat); refreshForm(); });
$('#pExts').addEventListener('change', (e) => { const id = e.target.dataset.e; if (!id) return; if (e.target.checked) { S.ext.add(id); S.off.delete(id); } else { S.ext.delete(id); S.off.add(id); } validate(); });
$('#pTheme').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; S.theme = b.dataset.v; pressSeg('#pTheme', S.theme); renderPrev(); });
$('#pCancel').addEventListener('click', closeDlg); $('#dlgX').addEventListener('click', closeDlg);
$('#dlg').addEventListener('mousedown', (e) => { if (e.target.id === 'dlg') closeDlg(); });

$('#pCreate').addEventListener('click', async () => {
  if ($('#pCreate').disabled) return;
  creating = true;
  const name = $('#pName').value.trim(), folder = $('#pFolder').value.trim(), base = $('#pBase').value.trim();
  const langs = LANGS.filter((l) => S.langs.has(l.id)).map((l) => l.id), exts = EXTS.filter((e) => S.ext.has(e.id)).map((e) => e.id), plat = S.plat, theme = S.theme;
  const key = slug(name, 'hifen') || 'projeto';
  const files = {};
  for (const id of langs) Object.assign(files, L[id].files(name, key));
  files['README.md'] = `# ${name}\n\nPlataforma: ${{ desktop: 'Desktop', mobile: 'Mobile', both: 'Desktop e mobile' }[plat]}\nLinguagens: ${langs.map((i) => L[i].name).join(', ')}\n\nCriado com o NEXCODE ${VERSION}.\n`;
  files['.gitignore'] = 'node_modules/\n.venv/\n__pycache__/\ndist/\nbuild/\ntarget/\nbin/\nobj/\n*.exe\n*.jar\n.dart_tool/\n';
  files['.nexcode/projeto.json'] = JSON.stringify({ nome: name, pasta: folder, plataforma: plat, linguagens: langs, extensoes: exts, tema: theme, criadoCom: VERSION }, null, 2) + '\n';

  $('#form').hidden = true; $('#prog').hidden = false; $('#pCreate').hidden = true; $('#pCancel').disabled = true; $('#pCancel').textContent = 'Aguarde…'; $('#pgMiss').innerHTML = '';
  $('#pgT').textContent = `Criando ${name}…`; $('#pgBar').style.width = '0'; $('#pgPct').textContent = '0%';
  const list = $('#pgList'); list.innerHTML = '';
  const steps = []; let root = null; const missing = []; const found = {};
  const add = (t, fn) => steps.push({ t, fn });
  add('Criando a pasta e os arquivos', async () => { root = await nex.createProject({ base, folder, files }); return { ok: true, note: root }; });
  for (const id of langs) if (L[id].check) add(`Verificando ${L[id].rt}`, async () => { const r = await nex.checkRuntime(L[id].check[0], L[id].check[1]); found[id] = r.ok; if (r.ok) return { ok: true, note: r.version }; missing.push(id); return { warn: true, note: 'não encontrado neste computador' }; });
  if (langs.includes('py') && SET.venv) add('Criando o ambiente Python (.venv)', async () => { if (!found.py) return { warn: true, note: 'precisa do Python instalado' }; const r = await nex.exec('python -m venv .venv', root, 180000); return r.ok ? { ok: true, note: '.venv pronta' } : { warn: true, note: r.out.trim().split('\n').pop() }; });
  if (langs.includes('ts')) add('Instalando TypeScript no projeto', async () => { if (!found.ts) return { warn: true, note: 'precisa do Node.js instalado' }; const r = await nex.exec('npm i -D typescript tsx', root, 300000); return r.ok ? { ok: true, note: 'typescript e tsx instalados' } : { warn: true, note: r.out.trim().split('\n').pop() }; });
  if (exts.length) add('Ativando extensões', async () => ({ ok: true, note: exts.map((e) => X[e].n).join(', ') }));
  add(`Aplicando o tema ${T[theme].n}`, async () => ({ ok: true }));
  list.innerHTML = steps.map((s) => `<li><i class="st"></i><span>${esc(s.t)}<small></small></span></li>`).join('');
  const lis = $$('#pgList li');
  for (let i = 0; i < steps.length; i++) {
    lis[i].className = 'do'; lis[i].scrollIntoView({ block: 'nearest' });
    let r;
    try { r = await steps[i].fn(); } catch (err) {
      lis[i].className = 'warn'; lis[i].querySelector('small').textContent = err.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
      if (i === 0) { creating = false; $('#pCancel').disabled = false; $('#pCancel').textContent = 'Voltar'; $('#pCancel').onclick = () => { $('#pCancel').onclick = null; $('#form').hidden = false; $('#prog').hidden = true; $('#pCreate').hidden = false; $('#pCancel').textContent = 'Cancelar'; }; return; }
      continue;
    }
    lis[i].className = r.warn ? 'warn' : 'ok'; if (r.note) lis[i].querySelector('small').textContent = r.note;
    const pct = Math.round(((i + 1) / steps.length) * 100); $('#pgBar').style.width = pct + '%'; $('#pgPct').textContent = pct + '%';
  }
  SET.theme = theme; applyTheme(theme); saveSettings();
  creating = false; $('#pCancel').disabled = false;
  if (!missing.length) { $('#pgT').textContent = `${name} está pronto`; await wait(500); $('#dlg').hidden = true; await openProject(root, { openMain: true }); toast('Projeto criado em ' + root, 'ok'); return; }
  $('#pgT').textContent = `${name} foi criado, mas falta instalar algumas coisas`;
  $('#pgMiss').innerHTML = `<div class="missing"><b>Não encontrei no seu computador:</b>${missing.map((id) => `<div class="mrow"><span>${esc(L[id].rt)} <span style="color:var(--mute)">para ${esc(L[id].name)}</span></span>${L[id].install?.winget ? `<button class="btn" data-inst="${id}">Instalar no terminal</button>` : `<button class="btn" data-site="${id}">Abrir página de download</button>`}</div>`).join('')}<p style="color:var(--mute);margin:10px 0 0;font-size:12.5px">Depois de instalar, feche e abra um terminal novo (botão +) para o Windows encontrar o programa.</p></div>`;
  $('#pCancel').textContent = 'Abrir projeto';
  $('#pCancel').onclick = async () => { $('#pCancel').onclick = null; $('#dlg').hidden = true; await openProject(root, { openMain: true }); };
  $('#pgMiss').onclick = async (e) => {
    const b = e.target.closest('[data-inst]');
    if (b) { const id = b.dataset.inst; $('#dlg').hidden = true; $('#pCancel').onclick = null; await openProject(root, { openMain: true }); const t = await ensureTerm(); nex.term.write(t.id, `winget install -e --id ${L[id].install.winget} --accept-package-agreements --accept-source-agreements\r`); return; }
    const s = e.target.closest('[data-site]'); if (s) nex.openWeb(L[s.dataset.site].install.url);
  };
});

/* ---------- Atalhos ---------- */
document.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey;
  let h = null;
  if (e.key === 'Escape') { if (!menu.hidden) h = () => { menu.hidden = true; }; else if (!pal.hidden) h = closePal; else if (!$('#dlg').hidden) h = closeDlg; }
  else if (c && !e.shiftKey && !e.altKey && k === 'p') h = () => openPal('');
  else if (c && e.shiftKey && k === 'p') h = () => openPal('>');
  else if (c && !e.shiftKey && k === 'g') h = () => openPal(':');
  else if (c && e.shiftKey && k === 'o') h = () => openPal('@');
  else if (c && e.shiftKey && k === 'f') h = () => showSide('search');
  else if (c && e.shiftKey && k === 'e') h = () => showSide('files');
  else if (c && e.shiftKey && k === 'x') h = () => showSide('ext');
  else if (c && k === 's') h = e.shiftKey ? saveAll : saveActive;
  else if (c && k === 'w') h = () => closeTab(activeId);
  else if (c && !e.shiftKey && k === 'o') h = openFolder;
  else if (c && e.altKey && k === 'n') h = openDlg;
  else if (c && e.key === ',') h = () => openSpecial('settings');
  else if (c && k === 'b') h = toggleSide;
  else if (c && k === 'j') h = togglePanel;
  else if (c && e.shiftKey && (e.code === 'Backquote' || e.code === 'Quote' || e.key === '"')) h = () => newTerminal();
  else if (c && (e.code === 'Backquote' || e.code === 'Quote')) h = togglePanel;
  else if (e.key === 'F5') h = e.shiftKey ? stop : run;
  else if (c && e.key === 'Tab') h = () => { if (!tabs.length) return; const i = tabs.findIndex((t) => t.id === activeId); activate(tabs[(i + (e.shiftKey ? -1 : 1) + tabs.length) % tabs.length].id, true); };
  if (h) { e.preventDefault(); e.stopPropagation(); h(); }
}, true);
window.addEventListener('beforeunload', () => { for (const [rel, d] of docs) if (d.dirty) nex.write(P.root, rel, d.model.getValue()); });

/* ---------- Início ---------- */
applyLayout(); applyTheme(SET.theme); renderTree(); renderExtList(); renderStatus();
let opened = false;
if (SET.reopenLast && store.lastProject && (await nex.exists(store.lastProject))) opened = await openProject(store.lastProject, { quiet: true });
if (!opened) await newTerminal();
if (SET.showWelcome) openSpecial('welcome'); else activate(tabs[0]?.id || null);
window.__nex = { openFile, openProject, run, tabs: () => tabs, activeId: () => activeId, previewId: () => previewId, ed, terms, openPal, openSpecial, newTerminal };
})().catch((err) => { document.body.innerHTML = `<pre style="color:#EF4444;padding:20px;white-space:pre-wrap">Erro ao iniciar o NEXCODE:\n${String(err && err.stack || err)}</pre>`; });
