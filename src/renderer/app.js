// NEXCODE — interface principal
(async () => {
const { VERSION, LANGS, PAIRS, MOBILE_OK, STACKS, EXTS, THEMES, RUN, CHANGELOG, DARK_ANSI, LIGHT_ANSI } = window.NEX_DATA;
const { fileIcon, folderIcon, IMG } = window.NEX_ICONS;
const I18N = window.NEX_I18N, t = I18N.t;
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const L = Object.fromEntries(LANGS.map((l) => [l.id, l]));
const X = Object.fromEntries(EXTS.map((e) => [e.id, e]));
const T = Object.fromEntries(THEMES.map((th) => [th.id, th]));
const COMP = {}; for (const p of PAIRS) { const [a, b] = p.split('-'); (COMP[a] ??= new Set()).add(b); (COMP[b] ??= new Set()).add(a); }
const debounce = (fn, ms) => { let h; return (...a) => { clearTimeout(h); h = setTimeout(() => fn(...a), ms); }; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const extOf = (p) => { const n = p.split('/').pop(); return n.includes('.') ? n.split('.').pop().toLowerCase() : ''; };
const parentOf = (p) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '');
const baseName = (p) => p.split(/[\\/]/).pop();
/* arquivo avulso: caminho completo do computador, aberto sem abrir a pasta como projeto */
const isLoose = (p) => /^([A-Za-z]:[\\/]|\\\\|\/)/.test(p || '');
const imgUrl = (p) => (isLoose(p) ? nex.loose.dataUrl(p) : nex.dataUrl(P.root, p));
const errMsg = (e) => String(e?.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');

const info = await nex.info();
const WIN = info.platform === 'win32';
if (WIN) document.body.classList.add('win');
const store = await nex.store.get();
const FONTS = { cascadia: '"Cascadia Code", "Cascadia Mono", Consolas, monospace', consolas: 'Consolas, "Courier New", monospace', jetbrains: '"JetBrains Mono", Consolas, monospace', fira: '"Fira Code", Consolas, monospace' };
const DEF = { termSuggest: true, runOpenBrowser: true, iconTheme: '', customThemes: [], syncAuto: true,
  lang: 'pt', fontSize: 14, fontFamily: 'cascadia', tabSize: 2, wrap: false, minimap: true, minimapSize: 'normal', lineNumbers: true, cursorStyle: 'line', smoothCaret: true,
  inlineSuggest: true, suggestions: true, autoCloseBrackets: true, autoHtmlClose: true, autoHtmlTags: true, autoFixTypos: true, autoCorrectText: true, spellIgnore: [], autoSemicolon: true, autoCloseLine: true, pythonColon: true,
  formatOnPaste: true, formatOnType: true, formatOnSave: false,
  notesDock: false, notesSort: 'manual', notesSync: true,
  theme: 'nexcode', shell: WIN ? 'powershell' : 'bash', venv: true, termFontSize: 13, termCursorBlink: true,
  autosave: true, autosaveDelay: 800, autosaveWhen: 'delay', base: info.defaultBase, spaceMode: 'hifen', reopenLast: true, showWelcome: true,
  browser: 'padrao', port: 5500, saveBeforeRun: true, clearOnRun: false, sw: 260, ph: 260, keys: {}, custom: [],
  aiModel: 'claude-sonnet-5-5', aiProvider: 'anthropic', aiModels: {}, aiAutoApply: false, aiContext: true, aiInline: false
};
const SET = { ...DEF, ...(store.settings || {}) };
/* temas criados no editor de temas */
for (const raw of Array.isArray(SET.customThemes) ? SET.customThemes : []) {
  const th = NexThemeMaker.validate(raw); if (!th) continue;
  if (/^meu-[a-z0-9-]+$/.test(raw.id || '')) th.id = raw.id;
  if (!T[th.id]) { THEMES.push(th); T[th.id] = th; }
}
if (!Object.prototype.hasOwnProperty.call(I18N.LANGS, SET.lang)) SET.lang = 'pt';
I18N.setLang(SET.lang);
I18N.applyStatic();
let recent = store.recent || [];
let pstate = store.projects || {};
const saveSettings = debounce(() => { nex.store.set({ settings: SET }); syncSoon(); }, 300);

/* ---------- Avisos e confirmação ---------- */
function toast(msg, kind = 'ai', ms = 3200) {
  const box = $('#toasts'); const el = document.createElement('div');
  el.className = 'toast ' + kind; el.textContent = msg; box.appendChild(el);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => el.remove(), ms);
}
/* erros da janela: guardados para o "Relatar problema" */
const rendererErrors = [];
function keepError(text) {
  const line = `${new Date().toLocaleTimeString('pt-BR')} ${String(text).slice(0, 600)}`;
  if (/Canceled/.test(line) || rendererErrors.at(-1)?.endsWith(String(text).slice(0, 600))) return;
  rendererErrors.push(line); if (rendererErrors.length > 60) rendererErrors.shift();
  nex.report?.error(text).catch(() => {});
}
window.addEventListener('error', (e) => keepError(e.error?.stack || e.message));
window.addEventListener('unhandledrejection', (e) => keepError(e.reason?.stack || e.reason?.message || String(e.reason)));
async function reportProblem() {
  const note = await askText(t('rep.ask'), t('rep.askPh'));
  if (note === null && !(await ask(t('rep.noNoteT'), t('rep.noNoteD'), t('rep.create')))) return;
  try {
    const file = await nex.report.build({ note: note || '', rendererErrors, project: P ? { linguagens: P.config?.linguagens, extensoes: P.config?.extensoes, files: P.files.length } : null });
    toast(t('rep.done', { f: file }), 'ok', 9000);
  } catch (err) { toast(errMsg(err), 'err'); }
}
async function askText(title, placeholder = '', value = '') {
  const inp = document.createElement('input'); inp.className = 't ask-in'; inp.placeholder = placeholder; inp.spellcheck = false; inp.value = value;
  $('#askD').after(inp);
  const pending = ask(title, '', t('ok'));
  setTimeout(() => inp.focus(), 30);
  inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#askYes').click(); } };
  const ok = await pending; const v = inp.value.trim(); inp.remove();
  return ok && v ? v : null;
}
function ask(title, desc, yes) {
  return new Promise((res) => {
    $('#askT').textContent = title; $('#askD').textContent = desc || '';
    $('#askYes').textContent = yes || t('ok'); $('#askNo').textContent = t('cancel');
    const box = $('#ask'); box.hidden = false; $('#askYes').focus();
    const done = (v) => { box.hidden = true; $('#askYes').onclick = $('#askNo').onclick = null; box.onkeydown = null; res(v); };
    $('#askYes').onclick = () => done(true); $('#askNo').onclick = () => done(false);
    box.onkeydown = (e) => { if (e.key === 'Escape') { e.stopPropagation(); done(false); } };
  });
}

/* ---------- Monaco ---------- */
performance.mark('nex:settings');
await new Promise((res, rej) => { require.config({ paths: { vs: new URL('../../node_modules/monaco-editor/min/vs', location.href).href.replace(/\/$/, '') } }); require(['vs/editor/editor.main'], res, rej); });
performance.mark('nex:monaco');
for (const th of THEMES) defineNxTheme(th);
function defineNxTheme(th) {
  const s = th.syn, u = th.ui, c = (x) => x.slice(1);
  monaco.editor.defineTheme('nx-' + th.id, { base: th.type === 'light' ? 'vs' : th.id === 'alto-contraste' ? 'hc-black' : 'vs-dark', inherit: true, rules: [
    { token: '', foreground: c(s.fg) }, { token: 'keyword', foreground: c(s.kw) }, { token: 'keyword.flow', foreground: c(s.ctl) }, { token: 'string', foreground: c(s.str) }, { token: 'string.escape', foreground: c(s.num) },
    { token: 'number', foreground: c(s.num) }, { token: 'comment', foreground: c(s.com), fontStyle: 'italic' }, { token: 'type', foreground: c(s.type) }, { token: 'type.identifier', foreground: c(s.type) },
    { token: 'identifier', foreground: c(s.vr) }, { token: 'variable', foreground: c(s.vr) }, { token: 'predefined', foreground: c(s.fn) }, { token: 'function', foreground: c(s.fn) },
    { token: 'tag', foreground: c(s.tag) }, { token: 'metatag', foreground: c(s.tag) }, { token: 'attribute.name', foreground: c(s.attr) }, { token: 'attribute.value', foreground: c(s.str) },
    { token: 'annotation', foreground: c(s.num) }, { token: 'delimiter', foreground: c(s.fg) }, { token: 'regexp', foreground: c(s.num) },
    // nomes usados pelas gramáticas TextMate (linguagens vindas de extensões do VS Code)
    { token: 'keyword.control', foreground: c(s.ctl) }, { token: 'storage', foreground: c(s.kw) }, { token: 'storage.type', foreground: c(s.type) }, { token: 'constant.numeric', foreground: c(s.num) }, { token: 'constant.language', foreground: c(s.kw) },
    { token: 'entity.name.function', foreground: c(s.fn) }, { token: 'support.function', foreground: c(s.fn) }, { token: 'entity.name.type', foreground: c(s.type) }, { token: 'support.type', foreground: c(s.type) }, { token: 'entity.name.class', foreground: c(s.type) },
    { token: 'entity.name.tag', foreground: c(s.tag) }, { token: 'entity.other.attribute-name', foreground: c(s.attr) }, { token: 'variable', foreground: c(s.vr) }, { token: 'punctuation', foreground: c(s.fg) }, { token: 'markup.heading', foreground: c(s.kw), fontStyle: 'bold' }],
    colors: { 'editor.background': s.bg, 'editor.foreground': s.fg, 'editorLineNumber.foreground': s.ln, 'editorLineNumber.activeForeground': s.fg, 'editor.selectionBackground': s.sel, 'editor.lineHighlightBackground': s.sel + '44', 'editor.lineHighlightBorder': '#00000000', 'editorCursor.foreground': u.acc2, 'editorGutter.background': s.bg, 'minimap.background': s.bg, 'editorGhostText.foreground': th.type === 'light' ? '#9aa3b2' : '#66768f', 'editorWidget.background': u.p1, 'editorWidget.border': u.ln, 'editorSuggestWidget.background': u.p1, 'editorSuggestWidget.border': u.ln, 'editorSuggestWidget.selectedBackground': u.sel, 'editorHoverWidget.background': u.p1, 'editorHoverWidget.border': u.ln, 'input.background': u.bg, 'input.border': u.ln, 'focusBorder': u.acc2, 'list.hoverBackground': u.p2, 'editorIndentGuide.background1': u.ln + '88', 'editorBracketMatch.border': u.acc2 } });
}
const editorOpts = () => ({
  fontFamily: FONTS[SET.fontFamily], fontSize: SET.fontSize, lineHeight: Math.round(SET.fontSize * 1.55), wordWrap: SET.wrap ? 'on' : 'off',
  minimap: { enabled: SET.minimap, showSlider: 'always', showRegionSectionHeaders: true, showMarkSectionHeaders: true, sectionHeaderFontSize: 10, ...(SET.minimapSize === 'large' ? { scale: 2, maxColumn: 100 } : SET.minimapSize === 'fill' ? { size: 'fill' } : {}) }, lineNumbers: SET.lineNumbers ? 'on' : 'off', cursorStyle: SET.cursorStyle, cursorSmoothCaretAnimation: SET.smoothCaret ? 'on' : 'off',
  autoClosingBrackets: SET.autoCloseBrackets ? 'always' : 'never', autoClosingQuotes: SET.autoCloseBrackets ? 'always' : 'never',
  inlineSuggest: { enabled: SET.inlineSuggest, suppressSuggestions: true, showToolbar: 'never' }, quickSuggestions: SET.suggestions, suggestOnTriggerCharacters: SET.suggestions,
  tabCompletion: 'on', acceptSuggestionOnEnter: 'off', formatOnPaste: SET.formatOnPaste, formatOnType: SET.formatOnType, autoIndent: 'full'
});
const createEditor = (container) => monaco.editor.create(container, { model: null, automaticLayout: true, smoothScrolling: true, scrollBeyondLastLine: false, padding: { top: 6 }, bracketPairColorization: { enabled: true }, guides: { bracketPairs: true }, stickyScroll: { enabled: true }, fixedOverflowWidgets: true, glyphMargin: true, renderWhitespace: 'selection',
  // soltar arquivos no editor abre o arquivo (como no VS Code); o Monaco escrevia o caminho no código com \\ e $0
  dropIntoEditor: { enabled: false }, ...editorOpts() });
const editorLayout = window.NEX_EDITOR_LAYOUT;
const groupLayoutEl = $('#groupLayout');
const groups = new Map();
let editorLayoutTree, focusedGroupId = 'g1', groupSequence = 1, splitSequence = 0, edFocused = false;
/* Tab e Enter são registrados uma vez só: o Monaco aplica addCommand a todos os editores,
   então o comando precisa agir no editor que está com o cursor (com o editor dividido, antes agia no último criado). */
const focusedEditor = () => [...groups.values()].map((group) => group.editor).find((editor) => editor.hasTextFocus()) || currentEditor();
let editorKeysBound = false;
function bindEditorKeys(editor) {
  if (editorKeysBound) return;
  editorKeysBound = true;
  // Enter: com a lista de sugestões aberta, completa com o item selecionado (qualquer tipo de item).
  // Sem a lista, o Enter quebra a linha normalmente. A linha inteira (texto cinza) é só do Tab.
  editor.addCommand(monaco.KeyCode.Enter, () => focusedEditor().trigger('nexcode', 'acceptSelectedSuggestion', {}), 'editorTextFocus && suggestWidgetVisible && suggestWidgetHasFocusedSuggestion');
  editor.addCommand(monaco.KeyCode.Tab, () => {
    const target = focusedEditor();
    // linha cinza visível: aceita; senão, se existe completação de linha (a lista de sugestões estava por cima), insere ela
    if (target.getContribution('editor.contrib.inlineCompletionsController')?.model?.get?.()?.state?.get?.()) target.trigger('nexcode', 'editor.action.inlineSuggest.commit', {});
    else if (!target.nexAcceptLine?.()) target.trigger('nexcode', 'editor.action.inlineSuggest.commit', {});
  }, 'editorTextFocus && (inlineSuggestionVisible || nexLineSuggestion)');
}
function bindEditor(editor, groupId) {
  liveTrackCursor(editor);
  bindEditorKeys(editor);
  // Monaco monta a caixa de busca na primeira vez que precisa dela; se isso acontece no meio do Ctrl+D
  // (vários cursores) ele se perde e só a primeira ocorrência fica selecionada. Montamos antes.
  try { const fc = editor.getContribution('editor.contrib.findController'); if (fc && !fc._widget && typeof fc._createFindWidget === 'function') fc._createFindWidget(); } catch {}
  // NEX IA no menu do botão direito do editor
  const aiAction = (id, label, prompt, order) => editor.addAction({ id, label, contextMenuGroupId: '0_nexia', contextMenuOrder: order, run: () => askAi(prompt()) });
  aiAction('nex.ai.explain', t('ai.menuExplain'), () => t('ai.pExplain'), 1);
  aiAction('nex.ai.fix', t('ai.menuFix'), () => t('ai.pFix'), 2);
  aiAction('nex.ai.tests', t('ai.menuComment'), () => t('ai.pComment'), 3);
  editor.addAction({ id: 'nex.notes.add', label: t('ntp.fromCodeMenu'), contextMenuGroupId: '9_nexnotes', contextMenuOrder: 1, run: (ed) => notesFromSelection(ed) });
  editor.addAction({ id: 'nex.ai.docFile', label: t('doc.fileMenu'), contextMenuGroupId: '0_nexia', contextMenuOrder: 3.5, run: () => aiDocFile() });
  // Shift+Alt+F: formata em qualquer linguagem. No menu, o "Formatar documento" do Monaco aparece quando há formatador; senão, aparece o nosso
  editor.addAction({ id: 'nex.formatAny', label: t('cmd.format'), keybindings: [monaco.KeyMod.Shift | monaco.KeyMod.Alt | monaco.KeyCode.KeyF], run: (ed) => formatDocument(ed) });
  editor.addAction({ id: 'nex.formatBasic', label: t('cmd.format'), precondition: '!editorHasDocumentFormattingProvider', contextMenuGroupId: '1_modification', contextMenuOrder: 1.3, run: (ed) => formatDocument(ed) });
  editor.addAction({ id: 'nex.organizeImports', label: t('cmd.organize'), keybindings: [monaco.KeyMod.Shift | monaco.KeyMod.Alt | monaco.KeyCode.KeyO], contextMenuGroupId: '1_modification', contextMenuOrder: 1.4, precondition: 'editorLangId == javascript || editorLangId == typescript || editorLangId == python', run: (ed) => organizeImports(ed) });
  editor.addAction({ id: 'nex.timeline', label: t('cmd.timeline'), contextMenuGroupId: '9_nexcode', contextMenuOrder: 1, run: () => showTimeline() });
  // cores e botões nos conflitos do Git (<<<<<<< ======= >>>>>>>)
  const conflictsLater = debounce(() => decorateConflicts(editor), 250);
  editor.onDidChangeModel(() => decorateConflicts(editor));
  editor.onDidChangeModelContent(conflictsLater);
  editor.onDidFocusEditorText(() => { focusEditorGroup(groupId); edFocused = true; });
  editor.onDidBlurEditorText(() => { setTimeout(() => { edFocused = [...groups.values()].some((group) => group.editor.hasTextFocus()); }, 0); });
  editor.onDidChangeCursorPosition((e) => {
    if (focusedGroupId !== groupId) return;
    $('#stPos').textContent = t('st.ln', { l: e.position.lineNumber, c: e.position.column });
    crumbSyms();
    if (olOpen && olItems.length) { clearTimeout(olCursorTimer); olCursorTimer = setTimeout(markOutlineCursor, 80); }
  });
  editor.onMouseDown((event) => {
    if (event.target.type === monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN && event.target.position) toggleBreakpoint(groupId, event.target.position.lineNumber);
  });
  // ponto apagado ao passar o mouse na margem, como no VS Code
  editor.onMouseMove((event) => { const g = groups.get(groupId); if (g) bpHint(g, event.target.type === monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN ? event.target.position?.lineNumber : 0); });
  editor.onMouseLeave(() => { const g = groups.get(groupId); if (g) bpHint(g, 0); });
}
let fixCount = 0;
const attachSmart = NexSmart.install(monaco, () => SET, (m) => {
  if (m.type === 'fix') { fixCount++; $('#stFix').textContent = '✦ ' + t('st.fixes', { n: fixCount }); toast(t('t.corrected', { a: m.from, b: m.to }), 'ai'); }
  else if (m.type === 'tag') toast(t('t.tag', { a: m.text }), 'ai');
});
const attachFormat = NexFormat.install(monaco, () => SET);
/* correção automática do texto enquanto digita (comentários, Markdown, notas, commit e NEX IA) */
const autoCorrect = NexAutocorrect.create({ lang: () => SET.lang, check: (w) => nex.spell.check(w), suggest: (w) => nex.spell.suggest(w), ignored: SET.spellIgnore,
  onIgnore: (w) => setSetting('spellIgnore', [...new Set([...(SET.spellIgnore || []), w])].slice(-300)) });
const attachAutocorrect = (ed) => NexAutocorrect.installEditor(ed, () => autoCorrect, () => SET.autoCorrectText !== false);
NexAutocorrect.installInputs(document, '.nt-title, .nt-add input, .nt-edit, #aiInput, #scmMessage', () => autoCorrect, () => SET.autoCorrectText !== false);
nex.spell.lang(SET.lang).catch(() => {});
/* mapa do código: erros e avisos aparecem como faixas no minimapa (clique leva até a linha) */
const mmMarks = new Map();
monaco.editor.onDidChangeMarkers((uris) => {
  for (const uri of uris) {
    const model = monaco.editor.getModel(uri); if (!model || model.isDisposed()) continue;
    const S = monaco.MarkerSeverity;
    const decs = monaco.editor.getModelMarkers({ resource: uri }).filter((m) => m.severity >= S.Warning).slice(0, 500).map((m) => ({
      range: new monaco.Range(m.startLineNumber, 1, m.startLineNumber, 1),
      options: { isWholeLine: true, minimap: { color: m.severity === S.Error ? '#f85149cc' : '#d29922b3', position: monaco.editor.MinimapPosition.Inline } }
    }));
    mmMarks.set(uri.toString(), model.deltaDecorations(mmMarks.get(uri.toString()) || [], decs));
  }
});
/* Formatar documento em qualquer linguagem: usa o formatador da linguagem quando existe e sempre faz a limpeza básica
   (espaços no fim, linhas em branco demais, tabs no recuo, uma linha no fim) */
const FORMAT_HINT = { python: ['ruff', 'Ruff'], markdown: ['prettier', 'Prettier'], yaml: ['prettier', 'Prettier'] };
function replaceAll(editor, text, source) {
  const model = editor.getModel(), pos = editor.getPosition(), top = editor.getScrollTop();
  editor.pushUndoStop();
  editor.executeEdits(source, [{ range: model.getFullModelRange(), text }]);
  editor.pushUndoStop();
  if (pos) editor.setPosition(model.validatePosition(pos));
  editor.setScrollTop(top);
}
async function formatDocument(editor = focusedEditor(), { quiet = false } = {}) {
  const model = editor?.getModel(); if (!model) return false;
  const start = model.getAlternativeVersionId();
  const action = editor.getAction('editor.action.formatDocument');
  let ran = false;
  if (action?.isSupported()) { try { await action.run(); ran = true; } catch {} }
  const opts = model.getOptions(), lang = model.getLanguageId(), cur = model.getValue();
  const tidied = NexOrganize.tidy(cur, { lang, tabSize: opts.tabSize, insertSpaces: opts.insertSpaces });
  if (tidied !== cur) replaceAll(editor, tidied, 'nexcode-formatar');
  if (quiet) return true;
  const hint = FORMAT_HINT[lang];
  if (!ran && hint && !(P?.config?.extensoes || []).includes(hint[0])) toast(t('fmt.hint', { x: hint[1] }), 'ai', 5200);
  else if (model.getAlternativeVersionId() === start) toast(t('fmt.already'), 'ok');
  return true;
}
function organizeImports(editor = focusedEditor()) {
  const model = editor?.getModel(); if (!model) return;
  const rel = [...docs].find(([, d]) => d.model === model)?.[0] || '';
  const text = model.getValue();
  let out = null;
  try { out = NexOrganize.organize(model.getLanguageId(), text, { file: rel }); } catch (err) { console.error(err); }
  if (out == null) { toast(t(['javascript', 'typescript', 'python'].includes(model.getLanguageId()) ? 'org.none' : 'org.lang'), 'ai'); return; }
  if (out === text) { toast(t('org.already'), 'ok'); return; }
  replaceAll(editor, out, 'nexcode-organizar');
  toast(t('org.done'), 'ok');
}
/* IA enquanto digita: quando não há regra local para a linha, a IA conectada no painel sugere o resto em cinza (Tab aceita) */
const aiIn = { st: null, at: 0, last: null, busy: 0, errAt: 0, warned: false };
async function aiInlineProvider() {
  if (!aiIn.st || Date.now() - aiIn.at > 60000) { try { aiIn.st = await nex.ai.status(); aiIn.at = Date.now(); } catch { return null; } }
  const pid = SET.aiProvider || 'anthropic';
  return aiIn.st?.providers?.find((p) => p.id === pid && p.configured) || null;
}
function aiInlineBusy(d) { aiIn.busy = Math.max(0, aiIn.busy + d); $('#stAi')?.classList.toggle('think', aiIn.busy > 0); }
Object.defineProperty(SET, 'aiInlineHook', { enumerable: false, configurable: true, value: async (model, pos, token) => {
  if (model.getValueLength() > 400000 || model.getLanguageId() === 'plaintext') return '';
  const full = model.getValue(), offset = model.getOffsetAt(pos), uri = model.uri.toString();
  // continuando a digitar o que a IA sugeriu: mostra o resto sem pedir de novo
  const L = aiIn.last;
  if (L && L.uri === uri && offset >= L.offset && offset - L.offset < L.text.length && full.slice(L.offset, offset) === L.text.slice(0, offset - L.offset)) return L.text.slice(offset - L.offset);
  const prefix = full.slice(Math.max(0, offset - 6000), offset);
  if (!prefix.trim()) return '';
  if (Date.now() - aiIn.errAt < 60000) return '';
  const prov = await aiInlineProvider(); if (!prov) return '';
  await new Promise((r) => setTimeout(r, 450));
  if (token?.isCancellationRequested) return '';
  aiInlineBusy(1);
  let r;
  try { r = await nex.ai.complete({ prefix, suffix: full.slice(offset, offset + 1500), lang: model.getLanguageId(), file: [...docs].find(([, d]) => d.model === model)?.[0] || '' }, prov.id, (SET.aiModels || {})[prov.id] || ''); }
  finally { aiInlineBusy(-1); }
  if (r?.error) {
    aiIn.errAt = Date.now();
    if (!aiIn.warned) { aiIn.warned = true; toast(t('aiin.err', { e: String(r.error).replace(/^NEXIA_[A-Z_]+:?/, '').slice(0, 160) || r.error }), 'err'); }
    return '';
  }
  if (token?.isCancellationRequested || model.isDisposed() || !r?.text) return '';
  aiIn.last = { uri, offset, text: r.text };
  return r.text;
} });
function createEditorGroup(id) {
  const element = document.createElement('section');
  element.className = 'editor-group';
  element.dataset.groupId = id;
  element.innerHTML = `<div class="group-tabbar"><div class="group-tabs" role="tablist"></div><div class="group-actions">
    <button class="ib" data-group-action="preview" title="" aria-label=""><svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8 12.1 12.5 8 12.5 1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2"/></svg></button><button class="ib" data-group-action="envForm" title="${esc(t('env.open'))}" aria-label="${esc(t('env.open'))}"><svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2" y="3" width="12" height="10" rx="1.5"/><path d="M2 6.5h12M6 6.5V13"/></svg></button><button class="ib play" data-group-action="run" title="${esc(t('cmd.run'))}"><svg width="15" height="15" viewBox="0 0 18 18"><path d="M5 3l10 6-10 6z" fill="currentColor"/></svg></button><button class="ib play-more" data-group-action="runMenu" title="${esc(t('run.choose'))}" aria-label="${esc(t('run.choose'))}"><svg width="9" height="9" viewBox="0 0 10 10"><path d="M2 3.5l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.4"/></svg></button>
    <button class="ib stop" data-group-action="stop" title="${esc(t('cmd.stop'))}"><svg width="14" height="14" viewBox="0 0 16 16"><rect x="3" y="3" width="10" height="10" rx="1.5" fill="currentColor"/></svg></button>
    <button class="ib" data-group-action="sitePreview" title="${esc(t('cmd.sitePreview'))}"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="1.5" y="2.5" width="9" height="7" rx="1"/><rect x="11.5" y="5.5" width="3" height="6" rx=".8"/><path d="M4 12.5h4M6 9.5v3"/></svg></button>
    <button class="ib" data-group-action="split" aria-pressed="false" title="${esc(t('cmd.splitEditor'))}"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="1.5" y="2" width="13" height="12" rx="1.5"/><path d="M8 2v12"/></svg></button>
    <button class="ib" data-group-action="more" title="${esc(t('cmd.editorActions'))}" aria-haspopup="menu"><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><circle cx="3" cy="8" r="1.2"/><circle cx="8" cy="8" r="1.2"/><circle cx="13" cy="8" r="1.2"/></svg></button>
    <button class="ib" data-group-action="closeGroup" title="${esc(t('ed.splitClose'))}" aria-label="${esc(t('ed.splitClose'))}">×</button>
  </div></div><nav class="crumbs" aria-label="${esc(t('ed.path'))}"></nav><div class="group-content"><div class="mon-host"></div><div class="group-view" hidden></div></div>`;
  groupLayoutEl.appendChild(element);
  const group = {
    id, element, tabsEl: element.querySelector('.group-tabs'), actions: element.querySelector('.group-actions'),
    crumbs: element.querySelector('.crumbs'), content: element.querySelector('.group-content'),
    monHost: element.querySelector('.mon-host'), view: element.querySelector('.group-view'),
    tabs: [], activeId: null, previewId: null, editor: null, breakpointDecorations: []
  };
  groups.set(id, group);
  group.editor = createEditor(group.monHost);
  group.editor.addCommand(monaco.KeyMod.chord(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyK, monaco.KeyCode.KeyZ), () => toggleZen());
  bindEditor(group.editor, id);
  attachSmart(group.editor); attachFormat(group.editor); attachAutocorrect(group.editor);
  return group;
}
let firstGroup = createEditorGroup('g1');
editorLayoutTree = editorLayout.group(firstGroup.id);
const activeGroup = () => groups.get(focusedGroupId) || firstGroup;
const currentEditor = () => activeGroup().editor;
const allTabs = () => [...groups.values()].flatMap((group) => group.tabs);
const activeTab = (group = activeGroup()) => group?.tabs.find((tab) => tab.id === group.activeId);
const focusedTab = activeTab;
function focusEditorGroup(groupId) {
  if (!groups.has(groupId) || focusedGroupId === groupId) return;
  focusedGroupId = groupId;
  renderTabs(); renderStatus(); renderCrumbs(); saveProjectState();
}
function groupForTab(id) { return [...groups.values()].find((group) => group.tabs.some((tab) => tab.id === id)); }
const tabIdForPath = (path) => IMG.has(extOf(path)) ? 'i:' + path : 'f:' + path;
function layoutEditors() { for (const group of groups.values()) group.editor.layout(); }

/* ---------- Tema da interface inteira ---------- */
const termTheme = (th) => ({ background: th.ui.bg, foreground: th.ui.ink, cursor: th.ui.acc2, cursorAccent: th.ui.bg, selectionBackground: th.ui.sel, ...(th.type === 'light' ? LIGHT_ANSI : DARK_ANSI) });
function applyTheme(id) {
  const th = T[id] || T.nexcode; SET.theme = th.id;
  const st = document.documentElement.style;
  for (const [k, v] of Object.entries(th.ui)) st.setProperty('--' + k, v);
  st.setProperty('--accInk', th.ui.accInk || '#fff');
  if (!th.ui.title) st.setProperty('--title', th.ui.p1);
  st.setProperty('--edbg', th.syn.bg); st.colorScheme = th.type;
  monaco.editor.setTheme('nx-' + th.id);
  nex.win.theme({ color: th.ui.title || th.ui.p1, symbolColor: th.ui.ink }).catch((err) => toast(errMsg(err), 'err'));
  for (const tm of terms.values()) tm.xt.options.theme = termTheme(th);
  renderStatus();
}

/* ---------- Estado ---------- */
let P = null;
const docs = new Map();      // caminho -> { rel, model, saved, dirty, timer }
const expanded = new Set(), loadedSkip = new Set();
let sel = new Set(), focusP = null, anchorP = null, clip = null, editing = null, visible = [];
let pyVersion = '', sideView = 'files';
const terms = new Map(), pendingTermData = new Map(), pendingTermExit = new Set(), pendingTermError = new Map();
let activeTerm = null, selectedPanel = 'terminal', terminalCreations = 0;

/* ---------- Bordas que arrastam ---------- */
function applyLayout() { document.documentElement.style.setProperty('--sw', SET.sw + 'px'); document.documentElement.style.setProperty('--ph', SET.ph + 'px'); }
function dragBar(el, axis, onMove) {
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('drag');
    document.body.style.cursor = axis === 'x' ? 'col-resize' : 'row-resize';
    const start = axis === 'x' ? e.clientX : e.clientY;
    const mv = (ev) => onMove((axis === 'x' ? ev.clientX : ev.clientY) - start, false);
    const up = () => { el.classList.remove('drag'); document.body.style.cursor = ''; el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); onMove(0, true); };
    onMove(0, null); el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up);
  });
}
let sw0 = 0, ph0 = 0;
dragBar($('#sash'), 'x', (d, end) => { if (end === null) { sw0 = SET.sw; return; } if (end) { saveSettings(); return; } SET.sw = Math.max(170, Math.min(innerWidth * 0.6, sw0 + d)); applyLayout(); });
dragBar($('#grip'), 'y', (d, end) => { if (end === null) { ph0 = $('#panel').offsetHeight; return; } if (end) { saveSettings(); fitTerm(); return; } SET.ph = Math.max(80, Math.min($('#work').clientHeight - 90, ph0 - d)); applyLayout(); fitTerm(); });
$('#sash').addEventListener('dblclick', () => { SET.sw = 260; applyLayout(); saveSettings(); });
$('#grip').addEventListener('dblclick', () => { SET.ph = 260; applyLayout(); saveSettings(); fitTerm(); });
const toggleSide = () => {
  document.body.classList.toggle('noside');
  requestAnimationFrame(() => {
    activeGroup().tabsEl.querySelector('.tab.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    layoutEditors();
    requestAnimationFrame(fitTerm);
  });
};
const panelOpen = () => !document.body.classList.contains('nopanel');
function selectPanel(id) {
  if (!['problems', 'output', 'debug', 'terminal', 'ports'].includes(id)) return;
  selectedPanel = id;
  $$('.ptabs .pt[data-panel]').forEach((button) => {
    const active = button.dataset.panel === id;
    button.classList.toggle('on', active); button.setAttribute('aria-selected', String(active));
  });
  $$('.panel-view[data-panel-view]').forEach((view) => { view.hidden = view.dataset.panelView !== id; });
  $('#panelActions').hidden = id !== 'terminal';
  if (id === 'terminal') requestAnimationFrame(fitTerm);
  if (id === 'ports') refreshPorts();
  if (id === 'problems') renderProblems();
  if (id === 'output') renderOutput();
  if (id === 'debug') renderDebugState();
  saveProjectState();
}
$('.ptabs').addEventListener('click', (event) => {
  const tab = event.target.closest('[data-panel]');
  if (tab) selectPanel(tab.dataset.panel);
});
const outputRecords = new Map();
let activeOutputChannel = '';
function logOutput(channel, message) {
  const text = String(message ?? '');
  if (!text) return;
  const records = outputRecords.get(channel) || [];
  records.push(text);
  while (records.length > 1500 || records.reduce((sum, entry) => sum + entry.length, 0) > 250000) records.shift();
  outputRecords.set(channel, records);
  if (!activeOutputChannel) activeOutputChannel = channel;
  renderOutput();
}
function renderOutput() {
  const select = $('#outputChannel'), keys = [...outputRecords.keys()];
  if (!keys.includes(activeOutputChannel)) activeOutputChannel = keys[0] || '';
  select.innerHTML = keys.length
    ? keys.map((key) => `<option value="${esc(key)}">${esc(t('output.' + key))}</option>`).join('')
    : `<option value="">${esc(t('panel.noOutput'))}</option>`;
  select.value = activeOutputChannel;
  select.disabled = !keys.length;
  const records = outputRecords.get(activeOutputChannel) || [];
  $('#outputContent').textContent = records.join('') || t('panel.noOutput');
  $('#outputContent').scrollTop = $('#outputContent').scrollHeight;
}
$('#outputChannel').addEventListener('change', (event) => { activeOutputChannel = event.target.value; renderOutput(); });
let problemMarkers = [];
function renderProblems() {
  const list = $('#problemsList');
  if (!list) return;
  problemMarkers = monaco.editor.getModelMarkers({}).flatMap((marker) => {
    const doc = [...docs.values()].find((item) => item.model.uri.toString() === marker.resource.toString());
    return doc ? [{ marker, path: doc.rel }] : [];
  }).sort((a, b) => a.path.localeCompare(b.path) || a.marker.startLineNumber - b.marker.startLineNumber);
  const lang = SET.lang || 'pt';
  const termRows = terminalProblems.map((item, index) => {
    const info = NexErrors.explain(item.err, lang);
    const fixLabel = item.err.fix ? (item.err.fix.type === 'ports' ? t('err.fixPorts') : item.err.fix.type === 'migrate' ? t('err.fixMigrate') : t('err.fixInstall', { p: item.err.fix.pkg })) : '';
    const loc = item.rel ? `${item.rel}${item.err.line ? ':' + item.err.line : ''}` : '';
    return `<div class="problem-term ${item.err.severity}" data-term-problem="${index}">
      <span class="problem-severity">${item.err.severity === 'warning' ? '!' : '×'}</span>
      <div class="problem-body"><div class="problem-title"><strong>${esc(info.title)}</strong><code>${esc((item.err.type === 'Migrations' || item.err.type === 'PortInUse' || item.err.type === 'CommandMissing') ? item.err.message : `${item.err.type}: ${item.err.message}`)}</code></div>
      <div class="problem-help">${esc(info.text)}</div>
      <div class="problem-actions"><button class="btn sm ai-btn" data-term-ai="${index}">✦ ${esc(t('ai.explainError'))}</button>${loc ? `<button class="btn sm" data-term-open="${index}">${esc(t('err.open', { f: loc }))}</button>` : ''}${fixLabel ? `<button class="btn sm pri" data-term-fix="${index}">${esc(fixLabel)}</button>` : ''}</div></div>
    </div>`;
  }).join('');
  const total = terminalProblems.length + problemMarkers.length;
  const tab = document.querySelector('.ptabs [data-panel="problems"]');
  if (tab) tab.dataset.count = total ? String(total) : '';
  if (!total) { list.innerHTML = `<div class="panel-empty">${esc(t('panel.noProblems'))}</div>`; return; }
  list.innerHTML = (termRows ? `<div class="problems-head"><span>${esc(t('err.fromTerminal'))} · ${terminalProblems.length}</span><button class="btn sm" data-term-clear>${esc(t('err.clear'))}</button></div>${termRows}` : '') + (problemMarkers.length ? `<div class="problems-head"><span>${esc(t('err.fromEditor'))} · ${problemMarkers.length}</span></div>` : '') + problemMarkers.map(({ marker, path }, index) => {
    const severity = marker.severity === monaco.MarkerSeverity.Error ? 'error' : marker.severity === monaco.MarkerSeverity.Warning ? 'warning' : 'info';
    const symbol = severity === 'error' ? '×' : severity === 'warning' ? '!' : 'i';
    return `<button class="problem-row ${severity}" data-problem="${index}"><span class="problem-severity">${symbol}</span><span>${esc(marker.message)}</span><span class="problem-loc">${esc(path)}:${marker.startLineNumber}:${marker.startColumn}</span></button>`;
  }).join('');
}
monaco.editor.onDidChangeMarkers(() => renderProblems());
$('#problemsList').addEventListener('click', (event) => {
  if (event.target.closest('[data-term-clear]')) { terminalProblems = []; renderProblems(); return; }
  const aiBtn = event.target.closest('[data-term-ai]');
  if (aiBtn) {
    const item = terminalProblems[+aiBtn.dataset.termAi];
    if (item) askAi(t('ai.pError', { e: `${item.err.type}: ${item.err.message}`, f: item.rel ? `${item.rel}${item.err.line ? ':' + item.err.line : ''}` : '-' }), { context: false });
    return;
  }
  const open = event.target.closest('[data-term-open]'), fix = event.target.closest('[data-term-fix]');
  if (open) { const item = terminalProblems[+open.dataset.termOpen]; if (item?.rel) openPath(item.rel, true, item.err.line || 1).catch((err) => toast(errMsg(err), 'err')); return; }
  if (fix) { const item = terminalProblems[+fix.dataset.termFix]; if (item) { terminalProblems = terminalProblems.filter((x) => x !== item); renderProblems(); runQuickFix(item.err.fix); } return; }
  const row = event.target.closest('[data-problem]'), item = row && problemMarkers[+row.dataset.problem];
  if (item) openPath(item.path, true, item.marker.startLineNumber, true, focusedGroupId).then(() => currentEditor().setPosition({ lineNumber: item.marker.startLineNumber, column: item.marker.startColumn }));
});
let portsBusy = false;
async function refreshPorts() {
  if (portsBusy || !nex.ports) return;
  portsBusy = true;
  try {
    const ports = await nex.ports.list();
    $('#portsList').innerHTML = ports.length ? ports.map((entry) => {
      const host = entry.host === '0.0.0.0' || entry.host === '::' ? '127.0.0.1' : entry.host;
      return `<div class="port-row"><span>${esc(entry.port)}</span><span>${esc(entry.process || t('panel.unknownProcess'))}</span><small>${esc(entry.protocol)} · PID ${esc(entry.pid)} · ${esc(entry.host)}</small><button class="btn sm" data-port="${entry.port}" data-host="${esc(host)}">${esc(t('panel.openPort'))}</button></div>`;
    }).join('') : `<div class="panel-empty">${esc(t('panel.noPorts'))}</div>`;
  } catch (err) {
    $('#portsList').innerHTML = `<div class="panel-empty">${esc(errMsg(err))}</div>`;
    logOutput('app', `${errMsg(err)}\n`);
  } finally { portsBusy = false; }
}
$('#portsRefresh').addEventListener('click', refreshPorts);
$('#portsList').addEventListener('click', (event) => {
  const button = event.target.closest('[data-port]');
  if (!button) return;
  const port = Number(button.dataset.port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) { toast(t('panel.invalidPort'), 'err'); return; }
  const host = button.dataset.host.includes(':') ? `[${button.dataset.host}]` : button.dataset.host;
  nex.openUrl(`http://${host}:${port}`, SET.browser).catch((err) => toast(errMsg(err), 'err'));
});
setInterval(() => { if (panelOpen() && selectedPanel === 'ports') refreshPorts(); }, 5000);
/* ================= Executar e Depurar =================
   Pontos de interrupção (ponto vermelho ao lado do número da linha, como no VS Code), sessões de depuração
   de Node.js/TypeScript e Python (debugpy), painel lateral com variáveis, observação, pilha e pontos,
   barra flutuante de controles e console de depuração no painel de baixo. */
const DEBUGGABLE = /\.(m?js|cjs|ts|mts|cts|py)$/i;
const bps = new Map();           // rel -> Map(line -> ativo?)
let bpsAllOff = false;           // "desativar todos"
const debugMessages = [], pendingDebugEvents = [];
let debugSessionId = null, debugKind = null, debugStarting = false, debugStatusKey = 'debug.idle', debugStatusParams = {};
let dbgFrames = [], dbgFrame = 0, dbgLastConfig = null, dbgWatch = [], dbgPausedAt = null;
const dbgOpen = new Set(['s:0']); // nós abertos na árvore de variáveis
const activeLines = (rel) => [...(bps.get(rel) || [])].filter(([, on]) => on && !bpsAllOff).map(([l]) => l);
function bpRender(rel) {
  const d = docs.get(rel); if (!d) return;
  const map = bps.get(rel) || new Map();
  d.bpIds = d.model.deltaDecorations(d.bpIds || [], [...map].map(([line, on]) => ({
    range: new monaco.Range(line, 1, line, 1),
    options: { stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges, glyphMarginClassName: 'nex-bp' + (on && !bpsAllOff ? '' : ' off'), glyphMarginHoverMessage: { value: t(on ? 'dbg.bpHover' : 'dbg.bpHoverOff', { line }) } }
  })));
  d.bpKey = [...map.keys()].join(',');
}
/* o ponto acompanha a linha quando o texto muda (como no VS Code) */
function bpSync(doc) {
  if (!doc.bpIds?.length) return;
  const map = bps.get(doc.rel); if (!map) return;
  const next = new Map(), entries = [...map];
  doc.bpIds.forEach((id, i) => { const r = doc.model.getDecorationRange(id); if (r && entries[i] && !next.has(r.startLineNumber)) next.set(r.startLineNumber, entries[i][1]); });
  if ([...next.keys()].join(',') === doc.bpKey) return;
  bps.set(doc.rel, next); doc.bpKey = [...next.keys()].join(',');
  bpChanged(doc.rel);
}
function bpChanged(rel) {
  bpRender(rel); renderDebugView(); saveProjectState();
  if (debugSessionId && P && !isLoose(rel) && matchesSession(rel)) nex.debug.setBreakpoints(debugSessionId, P.root, rel, activeLines(rel)).catch((err) => appendDebugMessage(errMsg(err), 'error'));
}
const matchesSession = (rel) => (debugKind === 'python' ? /\.py$/i.test(rel) : /\.(m?js|cjs|ts|mts|cts)$/i.test(rel));
function toggleBreakpointAt(rel, line) {
  if (!rel || isLoose(rel)) return;
  const map = new Map(bps.get(rel) || []);
  if (map.has(line)) map.delete(line); else map.set(line, true);
  if (map.size) bps.set(rel, new Map([...map].sort((x, y) => x[0] - y[0]))); else bps.delete(rel);
  bpChanged(rel);
}
function toggleBreakpoint(groupId, line) { const tab = activeTab(groups.get(groupId)); if (tab?.kind === 'file') toggleBreakpointAt(tab.p, line); }
function loadBreakpoints(ps) {
  bps.clear(); bpsAllOff = !!ps?.bpsOff; dbgWatch = Array.isArray(ps?.watch) ? ps.watch.slice(0, 50) : [];
  for (const [rel, list] of Object.entries(ps?.breakpoints || {})) if (Array.isArray(list) && list.length) bps.set(rel, new Map(list.map(([l, on]) => [l, on !== false])));
  renderDebugView();
}
const serializeBps = () => Object.fromEntries([...bps].map(([rel, m]) => [rel, [...m].map(([l, on]) => [l, on])]));
/* dica: ponto apagado ao passar o mouse na margem */
function bpHint(group, line) {
  const tab = activeTab(group), has = line && tab?.kind === 'file' && !isLoose(tab.p) && !bps.get(tab.p)?.has(line);
  group.bpHint = group.editor.deltaDecorations(group.bpHint || [], has ? [{ range: new monaco.Range(line, 1, line, 1), options: { glyphMarginClassName: 'nex-bp-hint' } }] : []);
}
function renderBreakpointDecorations(group) { const tab = activeTab(group); if (tab?.kind === 'file') bpRender(tab.p); }

/* ---------- console de depuração (painel de baixo) ---------- */
function renderDebugMessages() {
  $('#debugMessages').innerHTML = debugMessages.map((entry) => `<div class="debug-message ${esc(entry.kind)}">${esc(entry.text)}</div>`).join('');
  $('#debugMessages').scrollTop = $('#debugMessages').scrollHeight;
}
function appendDebugMessage(text, kind = '') {
  if (!text) return;
  debugMessages.push({ text: String(text), kind });
  if (debugMessages.length > 1000) debugMessages.shift();
  renderDebugMessages();
  logOutput('debug', `${String(text)}\n`);
}
function renderDebugState() {
  $('#debugState').textContent = t(debugStatusKey, debugStatusParams);
  const paused = debugStatusKey === 'debug.paused', on = !!debugSessionId;
  $('#debugStart').disabled = debugStarting || on;
  $('#debugContinue').disabled = !on || !paused;
  $('#debugStep').disabled = !on || !paused;
  $('#debugStop').disabled = !on;
  $('#debugEvalForm button').disabled = !on;
  // barra flutuante
  const bar = $('#dbgBar'); bar.hidden = !on && !debugStarting;
  bar.classList.toggle('paused', paused);
  $('#dbgBar [data-dbg="continue"]').hidden = !paused; $('#dbgBar [data-dbg="pause"]').hidden = paused;
  $$('#dbgBar [data-dbg="next"], #dbgBar [data-dbg="stepIn"], #dbgBar [data-dbg="stepOut"]').forEach((b) => { b.disabled = !paused; });
  document.body.classList.toggle('debugging', on);
  renderDebugView();
}

/* ---------- configurações de início ---------- */
function debugConfigs() {
  const list = [{ id: 'file', label: t('dbg.cfgFile') }];
  if (isDjango()) list.push({ id: 'django', label: t('dbg.cfgDjango') });
  return list;
}
async function startDebug(cfgId = $('#dbgCfg')?.value || 'file') {
  if (!P) { toast(t('t.noProject'), 'info'); return; }
  let file, args = [], label;
  if (cfgId === 'django') { file = 'manage.py'; args = ['runserver', '--noreload', '127.0.0.1:8001']; label = 'Django'; }
  else {
    const tab = focusedTab();
    if (tab?.kind !== 'file' || isLoose(tab.p) || !DEBUGGABLE.test(tab.p)) { toast(t('dbg.openSupported'), 'info'); showSide('debug'); return; }
    file = tab.p; label = tab.p;
    await save(tab.p, true);
    if (docs.get(tab.p)?.dirty) { toast(t('t.saveFail', { e: t('debug.saveBeforeStart') }), 'err'); return; }
  }
  if (debugSessionId) await stopDebug();
  dbgLastConfig = cfgId;
  debugKind = /\.py$/i.test(file) ? 'python' : 'node';
  selectPanel('debug'); showPanel();
  debugMessages.length = 0; pendingDebugEvents.length = 0; renderDebugMessages();
  debugStarting = true; debugStatusKey = debugKind === 'python' ? 'dbg.startingPy' : 'debug.starting'; debugStatusParams = {}; dbgFrames = []; renderDebugState();
  try {
    const breakpoints = [...bps.keys()].filter(matchesSession).map((rel) => ({ file: rel, lines: activeLines(rel) })).filter((b) => b.lines.length);
    const session = await nex.debug.start({ root: P.root, file, breakpoints, args });
    debugSessionId = session.id; debugStarting = false;
    for (const pending of pendingDebugEvents.splice(0)) if (pending.id === debugSessionId) handleDebugEvent(pending.id, pending.event);
    if (/^(debug\.starting|dbg\.startingPy|dbg\.pyInstalling)$/.test(debugStatusKey)) { debugStatusKey = 'dbg.running'; debugStatusParams = {}; }
    renderDebugState();
    logOutput('app', t('out.debugStarted', { f: label }) + '\n');
    if (cfgId === 'django') { appendDebugMessage(t('dbg.djangoAt', { u: 'http://127.0.0.1:8001/' })); setTimeout(() => debugSessionId && nex.openUrl('http://127.0.0.1:8001/', SET.browser).catch(() => {}), 2500); }
  } catch (err) {
    debugStarting = false;
    const raw = errMsg(err);
    const message = raw === 'NEXCODE_DEBUG_TYPESCRIPT_UNSUPPORTED' ? t('debug.tsUnsupported') : raw.includes('NEXPY_NO_PYTHON') ? t('intel.py.nopython') : raw.includes('NEXPY_INSTALL_FAIL') ? t('dbg.pyInstallFail') : raw;
    debugStatusKey = 'debug.idle'; debugStatusParams = {};
    appendDebugMessage(message, 'error'); renderDebugState(); toast(message, 'err');
  }
}
async function debugControl(action) {
  if (!debugSessionId) { toast(t('debug.noSession'), 'info'); return; }
  try {
    await nex.debug.control(debugSessionId, action);
    if (action !== 'pause') { debugStatusKey = 'dbg.running'; debugStatusParams = {}; dbgFrames = []; clearPausedLine(); renderDebugState(); }
  } catch (err) { appendDebugMessage(errMsg(err), 'error'); toast(errMsg(err), 'err'); }
}
async function stopDebug() {
  if (!debugSessionId) return;
  const id = debugSessionId; debugSessionId = null;
  try { await nex.debug.stop(id); }
  catch (err) { appendDebugMessage(errMsg(err), 'error'); }
  debugStatusKey = 'debug.idle'; debugStatusParams = {}; dbgFrames = []; clearPausedLine(); renderDebugState();
}
async function restartDebug() { const cfg = dbgLastConfig || 'file'; await stopDebug(); await startDebug(cfg); }

/* linha onde parou: destaque amarelo */
function clearPausedLine() {
  if (dbgPausedAt) { const d = docs.get(dbgPausedAt.rel); if (d) d.pauseIds = d.model.deltaDecorations(d.pauseIds || [], []); }
  dbgPausedAt = null;
}
async function showPausedLine(rel, line, top = true) {
  clearPausedLine();
  if (!rel || !P?.files.some((f) => f.p === rel && !f.dir)) return;
  const target = groupForTab(tabIdForPath(rel)) || activeGroup();
  await openPath(rel, true, line, true, target.id).catch(() => {});
  const d = docs.get(rel); if (!d) return;
  d.pauseIds = d.model.deltaDecorations(d.pauseIds || [], [{ range: new monaco.Range(line, 1, line, 1), options: { isWholeLine: true, className: top ? 'nex-dbg-line' : 'nex-dbg-line frame', marginClassName: 'nex-dbg-margin' } }]);
  dbgPausedAt = { rel, line };
}
async function handleDebugEvent(id, event) {
  if (debugStarting && debugSessionId == null) { pendingDebugEvents.push({ id, event }); return; }
  if (id !== debugSessionId) return;
  if (event.type === 'paused') {
    debugStatusKey = 'debug.paused'; debugStatusParams = { file: event.file || '?', line: event.line };
    const why = t('dbg.reason.' + event.reason) !== 'dbg.reason.' + event.reason ? t('dbg.reason.' + event.reason) : event.reason;
    appendDebugMessage(t('debug.pausedMsg', { r: why }) + (event.file ? ` · ${event.file}:${event.line}` : ''));
    dbgFrame = 0;
    dbgFrames = await nex.debug.stack(id).catch(() => []);
    await showPausedLine(event.file, event.line);
    showSide('debug');
  } else if (event.type === 'running') {
    debugStatusKey = 'dbg.running'; debugStatusParams = {}; dbgFrames = []; clearPausedLine();
  } else if (event.type === 'console') appendDebugMessage(event.text, event.level === 'error' ? 'error' : '');
  else if (event.type === 'exception') appendDebugMessage(`${event.text}${event.file ? ` · ${event.file}:${event.line}` : ''}`, 'error');
  else if (event.type === 'output') appendDebugMessage(String(event.text).replace(/\n$/, ''), event.stream === 'stderr' ? 'error' : '');
  else if (event.type === 'executionEnd') appendDebugMessage(t('debug.finished'));
  else if (event.type === 'exit') {
    appendDebugMessage(t(debugKind === 'python' ? 'dbg.exitedPy' : 'debug.exited'));
    debugSessionId = null; debugStarting = false; debugStatusKey = 'debug.idle'; debugStatusParams = {}; dbgFrames = []; clearPausedLine();
  }
  renderDebugState();
}
nex.debug.onEvent((id, event) => {
  if (debugStarting && debugSessionId == null) pendingDebugEvents.push({ id, event });
  else handleDebugEvent(id, event);
});
nex.onPyStatus((st) => { if (st.what === 'debugpy' && st.state === 'installing') { appendDebugMessage(t('dbg.pyInstalling')); debugStatusKey = 'dbg.pyInstalling'; renderDebugState(); } });

/* ---------- painel lateral "Executar e Depurar" ---------- */
const fmtVal = (v) => { const s = String(v ?? '').replace(/\s+/g, ' '); return s.length > 140 ? s.slice(0, 140) + '…' : s; };
async function varRows(ref, key, depth) {
  const list = await nex.debug.variables(debugSessionId, ref).catch(() => []);
  let out = '';
  for (const [i, v] of list.entries()) {
    const k = key + '/' + i + ':' + v.name, open = dbgOpen.has(k);
    out += `<div class="dv" style="--d:${depth}"${v.ref ? ` data-vk="${esc(k)}"` : ''}><span class="dv-tw">${v.ref ? (open ? '⌄' : '›') : ''}</span><span class="dv-n">${esc(v.name)}</span><span class="dv-v t-${esc(String(v.type).toLowerCase())}" title="${esc(v.value)}">${esc(fmtVal(v.value))}</span></div>`;
    if (v.ref && open && depth < 6) out += await varRows(v.ref, k, depth + 1);
  }
  return out || `<div class="dv empty" style="--d:${depth}">${esc(t('dbg.noVars'))}</div>`;
}
/* cartão do topo: o que vai ser depurado (parado) ou o estado e os controles (rodando) */
const DBG_CTL = [['continue', 'F5'], ['pause', 'F6'], ['next', 'F10'], ['stepIn', 'F11'], ['stepOut', 'Shift+F11'], ['restart', 'Ctrl+Shift+F5'], ['stop', 'Shift+F5']];
function renderDebugCard(cfgs) {
  const cfgSel = $('#dbgCfg'), cfg = cfgSel.value || 'file', running = !!debugSessionId, paused = running && debugStatusKey === 'debug.paused';
  cfgSel.hidden = running || cfgs.length < 2;
  const card = $('#dbgCard');
  card.className = 'dbg-card' + (paused ? ' paused' : running ? ' running' : debugStarting ? ' starting' : '');
  let html;
  if (running || debugStarting) {
    const where = paused && debugStatusParams.file ? `${baseName(debugStatusParams.file)}:${debugStatusParams.line}` : '';
    const label = debugStarting ? t(debugStatusKey) : paused ? t('dbg.pausedShort') : t('dbg.running');
    html = `<span class="dbg-pill">${paused ? '❚❚' : '●'} ${esc(label)}</span>${where ? `<span class="dbg-where" title="${esc(debugStatusParams.file)}">${esc(where)}</span>` : ''}<span class="dbg-kind">${esc(debugKind === 'python' ? 'Python · debugpy' : 'Node.js')}</span>`;
  } else {
    const tab = focusedTab();
    const okFile = tab?.kind === 'file' && !isLoose(tab.p) && DEBUGGABLE.test(tab.p);
    if (cfg === 'django') html = `<span class="dbg-ic">${fileIcon('manage.py')}</span><span class="dbg-tt"><b>manage.py runserver</b><small>${esc(t('dbg.kindDjango'))}</small></span>`;
    else if (okFile) html = `<span class="dbg-ic">${fileIcon(tab.p)}</span><span class="dbg-tt"><b>${esc(baseName(tab.p))}</b><small>${esc(/\.py$/i.test(tab.p) ? t('dbg.kindPy') : t('dbg.kindNode'))}</small></span>`;
    else html = `<span class="dbg-ic dim">▷</span><span class="dbg-tt"><b>${esc(t('dbg.noTarget'))}</b><small>${esc(t('dbg.noTargetHint'))}</small></span>`;
  }
  $('#dbgTarget').innerHTML = html;
  const ctl = $('#dbgCtl'); ctl.hidden = !running;
  if (running) ctl.innerHTML = DBG_CTL.filter(([a]) => a !== (paused ? 'pause' : 'continue')).map(([a, k]) => `<button data-dbg="${a}" class="${a === 'stop' ? 'dbg-stop' : ''}"${!paused && /^(next|stepIn|stepOut)$/.test(a) ? ' disabled' : ''} title="${esc(t('dbg.k.' + a))} (${k})" aria-label="${esc(t('dbg.k.' + a))}">${$(`#dbgBar [data-dbg="${a}"]`)?.innerHTML || ''}</button>`).join('');
  const go = $('#dbgGo');
  go.hidden = running; go.disabled = debugStarting;
  go.innerHTML = `<svg width="13" height="13" viewBox="0 0 16 16"><path d="M4 2l10 6-10 6z" fill="currentColor"/></svg><span>${esc(t('dbg.start'))}</span><kbd>Ctrl+F5</kbd>`;
}
$('#dbgCtl').addEventListener('click', (e) => { const b = e.target.closest('[data-dbg]'); if (!b) return; const a = b.dataset.dbg; if (a === 'stop') stopDebug(); else if (a === 'restart') restartDebug(); else debugControl(a); });
$('#dbgCfg').addEventListener('change', () => renderDebugView());
let dvToken = 0;
async function renderDebugView() {
  const box = $('#dbgView'); if (!box) return;
  const cfgSel = $('#dbgCfg');
  const cfgs = debugConfigs(); const cur = cfgSel.value || 'file';
  cfgSel.innerHTML = cfgs.map((c) => `<option value="${c.id}"${c.id === cur ? ' selected' : ''}>${esc(c.label)}</option>`).join('');
  renderDebugCard(cfgs);
  const token = ++dvToken;
  const paused = debugStatusKey === 'debug.paused' && debugSessionId;
  // variáveis
  let vars = '';
  if (paused && dbgFrames[dbgFrame]) {
    const scopes = await nex.debug.scopes(debugSessionId, dbgFrames[dbgFrame].id).catch(() => []);
    for (const [i, sc] of scopes.entries()) {
      const k = 's:' + i, open = dbgOpen.has(k) || (!sc.expensive && i === 0 && !dbgOpen.has('!' + k));
      vars += `<div class="dv scope" data-vk="${esc(k)}" style="--d:0"><span class="dv-tw">${open ? '⌄' : '›'}</span><span class="dv-n">${esc(sc.name)}</span></div>`;
      if (open) vars += await varRows(sc.ref, k, 1);
    }
  }
  // observação
  const watch = [];
  for (const expr of dbgWatch) {
    let val = '';
    if (paused) { try { val = fmtVal(await nex.debug.evaluate(debugSessionId, expr, dbgFrames[dbgFrame]?.id)); } catch (err) { val = errMsg(err).split('\n')[0]; } }
    watch.push(`<div class="dw"><span class="dv-n">${esc(expr)}</span><span class="dv-v">${esc(paused ? val : t('dbg.notAvailable'))}</span><button class="ib" data-wdel="${esc(expr)}" title="${esc(t('dbg.removeWatch'))}">×</button></div>`);
  }
  if (token !== dvToken) return;
  $('#dbgVars').innerHTML = paused ? vars : `<div class="dbg-empty"><i>${debugSessionId ? '⏵' : '◇'}</i>${esc(t(debugSessionId ? 'dbg.varsRunning' : 'dbg.varsIdle'))}</div>`;
  $('#dbgWatch').innerHTML = watch.join('') || `<div class="dbg-empty">${esc(t('dbg.watchEmpty'))}</div>`;
  $('#dbgStack').innerHTML = paused && dbgFrames.length ? dbgFrames.map((f, i) => {
    const mine = f.file && P?.files.some((x) => x.p === f.file);
    return `<div class="ds${i === dbgFrame ? ' on' : ''}${mine ? '' : ' ext'}" data-frame="${i}"><span class="ds-n">${esc(f.name)}</span><span class="ds-f">${esc(f.file ? baseName(f.file) : '')}${f.line ? ':' + f.line : ''}</span></div>`;
  }).join('') : `<div class="dbg-empty">${esc(t(debugSessionId ? 'dbg.varsRunning' : 'dbg.stackIdle'))}</div>`;
  const allBps = [...bps].flatMap(([rel, m]) => [...m].map(([line, on]) => ({ rel, line, on })));
  // cada ponto de parada mostra o código da linha (como no VS Code)
  const lineText = (rel, line) => { const d = docs.get(rel); try { return d && line <= d.model.getLineCount() ? d.model.getLineContent(line).trim() : ''; } catch { return ''; } };
  $('#dbgBps').innerHTML = allBps.length ? allBps.map((b) => { const code = lineText(b.rel, b.line); const hit = dbgPausedAt && dbgPausedAt.rel === b.rel && dbgPausedAt.line === b.line; return `<div class="db${b.on && !bpsAllOff ? '' : ' off'}${hit ? ' hit' : ''}" data-brel="${esc(b.rel)}" data-bline="${b.line}" title="${esc(b.rel + ':' + b.line)}"><input type="checkbox"${b.on ? ' checked' : ''} aria-label="${esc(t('dbg.bpToggle'))}"><i class="db-dot"></i><span class="db-main"><span class="db-f">${esc(baseName(b.rel))}<span class="db-d">${esc(b.rel.includes('/') ? b.rel.slice(0, b.rel.lastIndexOf('/')) : '')}</span></span>${code ? `<code class="db-c">${esc(code.slice(0, 80))}</code>` : ''}</span><span class="db-l">${b.line}</span><button class="ib" data-bdel title="${esc(t('dbg.bpRemove'))}">×</button></div>`; }).join('') : `<div class="dbg-empty">${esc(t('dbg.bpsEmpty'))}</div>`;
  $('#dbgBpsN').textContent = allBps.length ? String(allBps.length) : '';
  $('#dbgStackN').textContent = paused && dbgFrames.length ? String(dbgFrames.length) : '';
  $('#dbgHelp').hidden = !!debugSessionId || allBps.length > 0;
}
$('#dbgGo').addEventListener('click', () => (debugSessionId ? stopDebug() : startDebug()));
$('#dbgVars').addEventListener('click', (e) => {
  const row = e.target.closest('[data-vk]'); if (!row) return;
  const k = row.dataset.vk, isScope = k.startsWith('s:') && !k.includes('/');
  const open = dbgOpen.has(k) || (isScope && k === 's:0' && !dbgOpen.has('!' + k));
  if (open) { dbgOpen.delete(k); if (isScope) dbgOpen.add('!' + k); } else { dbgOpen.add(k); dbgOpen.delete('!' + k); }
  renderDebugView();
});
$('#dbgStack').addEventListener('click', async (e) => {
  const row = e.target.closest('[data-frame]'); if (!row) return;
  dbgFrame = +row.dataset.frame; const f = dbgFrames[dbgFrame];
  if (f?.file) await showPausedLine(f.file, f.line, dbgFrame === 0);
  renderDebugView();
});
$('#dbgWatchAdd').addEventListener('click', (e) => {
  e.stopPropagation(); e.preventDefault();
  $('#dbgWatchSec').open = true;
  const input = $('#dbgWatchIn'); input.hidden = false; input.value = ''; input.focus();
});
$('#dbgWatchIn').addEventListener('keydown', (e) => {
  const input = e.currentTarget;
  if (e.key === 'Escape') { input.hidden = true; return; }
  if (e.key !== 'Enter') return;
  const expr = input.value.trim(); input.hidden = true;
  if (expr && !dbgWatch.includes(expr)) { dbgWatch.push(expr); saveProjectState(); renderDebugView(); }
});
$('#dbgWatchIn').addEventListener('blur', (e) => { e.currentTarget.hidden = true; });
$('#dbgWatch').addEventListener('click', (e) => { const b = e.target.closest('[data-wdel]'); if (b) { dbgWatch = dbgWatch.filter((x) => x !== b.dataset.wdel); saveProjectState(); renderDebugView(); } });
$('#dbgBps').addEventListener('click', (e) => {
  const row = e.target.closest('[data-brel]'); if (!row) return;
  const rel = row.dataset.brel, line = +row.dataset.bline, map = bps.get(rel); if (!map) return;
  if (e.target.matches('input[type=checkbox]')) { map.set(line, e.target.checked); bpChanged(rel); return; }
  if (e.target.closest('[data-bdel]')) { map.delete(line); if (!map.size) bps.delete(rel); bpChanged(rel); return; }
  openPath(rel, true, line, true).catch(() => {});
});
$('#dbgBpsOff').addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); bpsAllOff = !bpsAllOff; for (const rel of bps.keys()) bpChanged(rel); renderDebugView(); });
$('#dbgBpsClear').addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); const rels = [...bps.keys()]; bps.clear(); rels.forEach(bpChanged); renderDebugView(); });
$('#dbgBar').addEventListener('click', (e) => {
  const b = e.target.closest('[data-dbg]'); if (!b || b.disabled) return;
  const a = b.dataset.dbg;
  if (a === 'stop') stopDebug(); else if (a === 'restart') restartDebug(); else debugControl(a);
});
$('#debugStart').addEventListener('click', () => startDebug());
$('#debugContinue').addEventListener('click', () => debugControl('continue'));
$('#debugStep').addEventListener('click', () => debugControl('next'));
$('#debugStop').addEventListener('click', stopDebug);
$('#debugEvalForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!debugSessionId) { toast(t('debug.noSession'), 'info'); return; }
  const input = $('#debugEval'), expression = input.value.trim();
  if (!expression) return;
  input.value = '';
  try { appendDebugMessage(`> ${expression}`); appendDebugMessage(String(await nex.debug.evaluate(debugSessionId, expression, dbgFrames[dbgFrame]?.id)), 'result'); }
  catch (err) { appendDebugMessage(errMsg(err), 'error'); }
});
/* teclas de depuração (só durante uma sessão, como no VS Code; fora dela F5 continua sendo Executar e F11 tela cheia) */
function debugKey(combo) {
  if (!debugSessionId) return null;
  const paused = debugStatusKey === 'debug.paused';
  return { F5: paused ? () => debugControl('continue') : null, F6: !paused ? () => debugControl('pause') : null, F10: paused ? () => debugControl('next') : null, F11: paused ? () => debugControl('stepIn') : null, 'Shift+F11': paused ? () => debugControl('stepOut') : null, 'Shift+F5': () => stopDebug(), 'Ctrl+Shift+F5': () => restartDebug() }[combo] || null;
}
function showPanel() { if (!panelOpen()) { document.body.classList.remove('nopanel'); setTimeout(fitTerm, 30); saveProjectState(); } }
function hidePanel() { document.body.classList.add('nopanel'); saveProjectState(); }
async function togglePanel() {
  if (panelOpen()) { hidePanel(); currentEditor().focus(); return; }
  showPanel(); selectPanel(selectedPanel);
  if (selectedPanel === 'terminal') { if (!terms.size) await newTerminal(); else terms.get(activeTerm)?.xt.focus(); }
  else if (selectedPanel === 'debug') $('#debugEval').focus();
}
let maxed = false, phBefore = 260;
$('#tMax').addEventListener('click', () => { if (maxed) SET.ph = phBefore; else { phBefore = SET.ph; SET.ph = $('#work').clientHeight - 90; } maxed = !maxed; $('#tMax svg').style.transform = maxed ? 'rotate(180deg)' : ''; applyLayout(); setTimeout(fitTerm, 30); });
$('#tHide').addEventListener('click', hidePanel);

/* ================= Explorador ================= */
const CHEV = '<svg class="chev" width="16" height="16" viewBox="0 0 16 16"><path d="M6 4l4 4-4 4" stroke="currentColor" stroke-width="1.4" fill="none"/></svg>';
const CHEV_OPEN = '<svg class="chev" width="16" height="16" viewBox="0 0 16 16"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.4" fill="none"/></svg>';
const SPACER = '<i class="chev" style="width:16px;display:inline-block"></i>';
const tree = $('#tree');
const absOf = (rel) => P.root + (WIN ? '\\' : '/') + (rel || '').split('/').join(WIN ? '\\' : '/');
const isDir = (p) => P?.files.some((f) => f.p === p && f.dir);

let treeKids = { files: null, n: 0, map: new Map() };
const TREE_PAGE = 2000, treeMore = new Map();
function renderTree() {
  if (!P) {
    $('#pname').hidden = true;
    tree.innerHTML = `<div class="empty-side"><p>${esc(t('ex.noFolder'))}</p><button class="btn pri" data-a="open">${esc(t('cmd.openFolder'))}</button><button class="btn" data-a="new">${esc(t('cmd.newProject'))}</button></div>`;
    return;
  }
  $('#pname').hidden = false; $('#pnText').textContent = P.name; $('#pname').title = P.root;
  // o agrupamento por pasta só é refeito quando a lista de arquivos muda (projetos grandes ficam leves ao clicar)
  if (treeKids.files !== P.files || treeKids.n !== P.files.length) {
    const map = new Map(), coll = new Intl.Collator('pt', { sensitivity: 'base', numeric: true });
    for (const f of P.files) { const par = parentOf(f.p); if (!map.has(par)) map.set(par, []); map.get(par).push(f); }
    for (const list of map.values()) list.sort((a, b) => (a.dir === b.dir ? coll.compare(a.p, b.p) : a.dir ? -1 : 1));
    treeKids = { files: P.files, n: P.files.length, map };
  }
  const kids = treeKids.map;
  let h = ''; visible = [];
  const inputRow = (d, isDirNew, value = '') => `<div class="row" style="--d:${d}">${isDirNew ? CHEV + folderIcon('', false) : SPACER + fileIcon(value || 'x')}<input id="exIn" value="${esc(value)}" placeholder="${esc(t(isDirNew ? 'ex.folderName' : 'ex.fileName'))}" spellcheck="false"></div>`;
  const walk = (par, d) => {
    if (editing?.mode === 'new' && editing.dir === par) h += inputRow(d, editing.isDir);
    const all = kids.get(par) || [], limit = treeMore.get(par) || TREE_PAGE;
    for (const f of all.length > limit ? all.slice(0, limit) : all) {
      const name = baseName(f.p);
      if (editing?.mode === 'rename' && editing.p === f.p) { h += inputRow(d, f.dir, name); if (f.dir && expanded.has(f.p)) walk(f.p, d + 1); continue; }
      visible.push(f.p);
      const activePath = activeTab()?.p;
      const cls = `row${sel.has(f.p) ? ' sel' : ''}${focusP === f.p ? ' focus' : ''}${clip?.mode === 'cut' && clip.paths.includes(f.p) ? ' cut' : ''}${allTabs().some((tab) => tab.p === f.p) ? ' open' : ''}${activePath === f.p ? ' on' : ''}`;
      if (f.dir) {
        const open = expanded.has(f.p);
        h += `<div class="${cls} dir${f.skip ? ' dim' : ''}" data-p="${esc(f.p)}" data-dir="1" draggable="true" role="treeitem" aria-expanded="${open}" style="--d:${d}" title="${esc(f.p)}">${open ? CHEV_OPEN : CHEV}${folderIcon(name, open)}<span>${esc(name)}</span></div>`;
        if (open) walk(f.p, d + 1);
      } else h += `<div class="${cls}" data-p="${esc(f.p)}" draggable="true" role="treeitem" style="--d:${d}" title="${esc(f.p)}">${SPACER}${fileIcon(f.p)}<span>${esc(name)}</span></div>`;
    }
    if (all.length > limit) h += `<button class="row tmore" data-tmore="${esc(par)}" style="--d:${d}">${SPACER}<span>${esc(t('big.more', { n: (all.length - limit).toLocaleString() }))}</span></button>`;
  };
  walk('', 0);
  tree.innerHTML = h;
  const inp = $('#exIn');
  if (inp) {
    inp.focus();
    if (editing.mode === 'rename') { const dot = inp.value.lastIndexOf('.'); inp.setSelectionRange(0, dot > 0 && !isDir(editing.p) ? dot : inp.value.length); }
    let done = false;
    const finish = async (ok) => {
      if (done) return; done = true;
      const ctx = editing; editing = null; const v = inp.value.trim().replace(/\\/g, '/');
      if (!ok || !v) { renderTree(); tree.focus(); return; }
      try {
        if (ctx.mode === 'new') {
          const rel = (ctx.dir ? ctx.dir + '/' : '') + v;
          if (ctx.isDir) await nex.mkdir(P.root, rel); else await nex.write(P.root, rel, '');
          let acc = ''; for (const part of rel.split('/').slice(0, ctx.isDir ? undefined : -1)) { acc = acc ? acc + '/' + part : part; expanded.add(acc); }
          await refreshFiles(); selectOnly(rel); if (!ctx.isDir) openPath(rel, true, null, true);
        } else {
          if (v === baseName(ctx.p)) { renderTree(); return; }
          const nrel = await nex.rename(P.root, ctx.p, v);
          remap(ctx.p, nrel); await refreshFiles(); selectOnly(nrel);
        }
      } catch (err) { toast(errMsg(err), 'err'); renderTree(); }
      tree.focus();
    };
    inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') finish(true); if (e.key === 'Escape') finish(false); });
    inp.addEventListener('blur', () => finish(true));
  }
}
function markSel() {
  $$('#tree .row[data-p]').forEach((r) => {
    const p = r.dataset.p;
    r.classList.toggle('sel', sel.has(p)); r.classList.toggle('focus', focusP === p);
    r.classList.toggle('open', allTabs().some((tab) => tab.p === p));
    r.classList.toggle('on', activeTab()?.p === p);
    r.classList.toggle('cut', clip?.mode === 'cut' && clip.paths.includes(p));
  });
  $('#tree .row.focus')?.scrollIntoView({ block: 'nearest' });
}
function selectOnly(p) { sel = new Set([p]); focusP = anchorP = p; renderTree(); }
async function refreshFiles() {
  if (!P) return;
  const r = await nex.readProject(P.root); P.files = r.files; P.venv = r.venv;
  updateDjangoActivity();
  for (const d of [...loadedSkip]) { loadedSkip.delete(d); if (expanded.has(d)) await loadSkip(d); }
  renderTree();
  if (live.role === 'host') liveSendTree();
}
async function loadSkip(dir) {
  if (loadedSkip.has(dir)) return;
  try { const list = await nex.listDir(P.root, dir); const have = new Set(P.files.map((f) => f.p)); for (const f of list) if (!have.has(f.p)) P.files.push(f); loadedSkip.add(dir); } catch (err) { toast(errMsg(err), 'err'); }
}
async function toggleDir(p, force) {
  const open = force ?? !expanded.has(p);
  if (open) { expanded.add(p); const f = P.files.find((x) => x.p === p); if (f?.skip) await loadSkip(p); } else expanded.delete(p);
  renderTree(); saveProjectState();
}
/* Pasta onde um novo item ou colagem vai parar */
function targetDir() { if (!focusP) return ''; return isDir(focusP) ? focusP : parentOf(focusP); }
async function startNew(isDirNew) {
  if (!P) { toast(t('ex.openProjectFirst'), 'info'); return; }
  showSide('files'); document.body.classList.remove('noside');
  const dir = targetDir(); if (dir) { expanded.add(dir); const f = P.files.find((x) => x.p === dir); if (f?.skip) await loadSkip(dir); }
  editing = { mode: 'new', dir, isDir: isDirNew }; renderTree();
}
function startRename(p) { if (!p) return; editing = { mode: 'rename', p }; renderTree(); }
async function deletePaths(paths) {
  if (!paths.length) return;
  const ok = await ask(paths.length === 1 ? t('ex.confirmDelete', { n: baseName(paths[0]) }) : t('ex.confirmDeleteMany', { n: paths.length }), t('ex.canRestore'), t('ex.moveToTrash'));
  if (!ok) return;
  for (const p of paths) { try { await nex.trash(P.root, p); closeTabsUnder(p); } catch (err) { toast(errMsg(err), 'err'); } }
  sel.clear(); focusP = null; await refreshFiles();
}
function copyToClip(mode) { if (!sel.size) return; clip = { mode, paths: [...sel] }; navigator.clipboard?.writeText(clip.paths.map(absOf).join('\n')).catch(() => {}); markSel(); }
async function paste(dir = targetDir()) {
  if (!clip || !P) return;
  const out = [];
  for (const p of clip.paths) {
    try {
      if (clip.mode === 'cut') { const n = await nex.move(P.root, p, dir); remap(p, n); out.push(n); }
      else out.push(await nex.copy(P.root, p, dir));
    } catch (err) { toast(errMsg(err), 'err'); }
  }
  if (clip.mode === 'cut') clip = null;
  if (dir) expanded.add(dir);
  await refreshFiles(); sel = new Set(out); focusP = out[0] || focusP; markSel();
}
function copyPath(rel) { const paths = sel.size ? [...sel] : [focusP]; navigator.clipboard?.writeText(paths.map((p) => (rel ? p : absOf(p))).join('\n')).then(() => toast(t('ex.pathCopied'), 'info')).catch(() => {}); }
/* Atualiza abas e documentos quando um arquivo muda de nome ou lugar */
function remap(oldP, newP) {
  const map = (p) => (p === oldP ? newP : p.startsWith(oldP + '/') ? newP + p.slice(oldP.length) : null);
  for (const [k, d] of [...docs]) { const n = map(k); if (n) { docs.delete(k); d.rel = n; docs.set(n, d); if (extOf(k) !== extOf(n)) { const lang = monaco.languages.getLanguages().find((l) => l.extensions?.includes('.' + extOf(n)))?.id || 'plaintext'; monaco.editor.setModelLanguage(d.model, lang); } } }
  for (const group of groups.values()) for (const tb of group.tabs) if (tb.p) {
    const n = map(tb.p);
    if (n) {
      const old = tb.id; tb.p = n; tb.id = (tb.kind === 'image' ? 'i:' : 'f:') + n;
      if (group.activeId === old) group.activeId = tb.id;
      if (group.previewId === old) group.previewId = tb.id;
    }
  }
  for (const e of [...expanded]) { const n = map(e); if (n) { expanded.delete(e); expanded.add(n); } }
  sel = new Set([...sel].map((p) => map(p) || p)); if (focusP && map(focusP)) focusP = map(focusP);
  renderTabs(); renderCrumbs(); saveProjectState();
}
function closeTabsUnder(p) {
  for (const group of groups.values()) for (const tb of [...group.tabs]) {
    if (tb.p && (tb.p === p || tb.p.startsWith(p + '/'))) {
      const d = docs.get(tb.p); if (d) d.dirty = false;
      closeTab(tb.id, true, group.id);
    }
  }
}

tree.addEventListener('click', async (e) => {
  const more = e.target.closest('[data-tmore]');
  if (more) { const par = more.dataset.tmore; treeMore.set(par, (treeMore.get(par) || TREE_PAGE) + TREE_PAGE * 5); renderTree(); return; }
  const a = e.target.closest('[data-a]'); if (a) { a.dataset.a === 'open' ? openFolder() : openDlg(); return; }
  if (e.target.closest('#exIn')) return;
  const row = e.target.closest('.row[data-p]');
  if (!row) { sel.clear(); focusP = null; markSel(); return; }
  const p = row.dataset.p;
  if (e.ctrlKey || e.metaKey) { sel.has(p) ? sel.delete(p) : sel.add(p); focusP = anchorP = p; markSel(); return; }
  if (e.shiftKey && anchorP) { const a1 = visible.indexOf(anchorP), b1 = visible.indexOf(p); if (a1 >= 0 && b1 >= 0) { sel = new Set(visible.slice(Math.min(a1, b1), Math.max(a1, b1) + 1)); focusP = p; markSel(); return; } }
  sel = new Set([p]); focusP = anchorP = p;
  if (row.dataset.dir) { if (e.detail <= 1) await toggleDir(p); else markSel(); }
  else { markSel(); openPath(p, e.detail >= 2, null, e.detail >= 2); }
});
tree.addEventListener('keydown', async (e) => {
  if (!P || e.target.id === 'exIn') return;
  const k = e.key, c = e.ctrlKey || e.metaKey;
  const i = visible.indexOf(focusP);
  if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); const n = visible[Math.max(0, Math.min(visible.length - 1, (i < 0 ? -1 : i) + (k === 'ArrowDown' ? 1 : -1)))]; if (n) { focusP = n; if (e.shiftKey) sel.add(n); else { sel = new Set([n]); anchorP = n; } markSel(); } }
  else if (k === 'ArrowRight' && focusP && isDir(focusP)) { e.preventDefault(); if (!expanded.has(focusP)) toggleDir(focusP, true); }
  else if (k === 'ArrowLeft' && focusP) { e.preventDefault(); if (isDir(focusP) && expanded.has(focusP)) toggleDir(focusP, false); else if (parentOf(focusP)) { focusP = parentOf(focusP); sel = new Set([focusP]); markSel(); } }
  else if (k === 'Enter' && focusP) { e.preventDefault(); if (isDir(focusP)) toggleDir(focusP); else openPath(focusP, true, null, true); }
  else if (k === 'F2') { e.preventDefault(); startRename(focusP); }
  else if (k === 'Delete') { e.preventDefault(); deletePaths([...sel]); }
  else if (c && k.toLowerCase() === 'c') { e.preventDefault(); copyToClip('copy'); }
  else if (c && k.toLowerCase() === 'x') { e.preventDefault(); copyToClip('cut'); }
  else if (c && k.toLowerCase() === 'v') { e.preventDefault(); paste(); }
  else if (c && k.toLowerCase() === 'a') { e.preventDefault(); sel = new Set(visible); markSel(); }
});
tree.addEventListener('contextmenu', (e) => {
  e.preventDefault(); if (!P) return;
  const row = e.target.closest('.row[data-p]');
  const p = row?.dataset.p || null;
  if (p && !sel.has(p)) sel = new Set([p]);
  if (!p) sel.clear();
  focusP = p; markSel();
  const dir = p && isDir(p), img = p && IMG.has(extOf(p));
  const it = (k, run, key, dis) => ({ t: t(k), run, k: key, dis });
  const it2 = (label, run) => ({ t: label, run });
  const common = [it('cmd.cut', () => copyToClip('cut'), 'Ctrl+X'), it('cmd.copy', () => copyToClip('copy'), 'Ctrl+C'), it('cmd.paste', () => paste(), 'Ctrl+V', !clip), '-', it('ex.copyPath', () => copyPath(false), 'Shift+Alt+C'), it('ex.copyRel', () => copyPath(true)), '-', it('ex.rename', () => startRename(p), 'F2'), it('ex.delete', () => deletePaths([...sel]), 'Delete')];
  let items;
  if (!p) items = [it('cmd.newFile', () => startNew(false)), it('cmd.newFolder', () => startNew(true)), '-', it('cmd.paste', () => paste(''), 'Ctrl+V', !clip), '-', it('ex.reveal', () => nex.showInFolder(P.root, '')), it('ex.openTerm', () => newTerminal(SET.shell, P.root)), '-', it('ex.refresh', refreshFiles), it('ex.collapse', () => { expanded.clear(); renderTree(); })];
  else if (dir) items = [it('cmd.newFile', () => startNew(false)), it('cmd.newFolder', () => startNew(true)), '-', it('ex.reveal', () => nex.showInFolder(P.root, p), 'Shift+Alt+R'), it('ex.openTerm', () => newTerminal(SET.shell, absOf(p))), it('ex.findIn', () => findIn(p)), ...(imagesIn([...sel]).length ? [it('img.menu', () => openImageOptimizer([...sel]))] : []), '-', ...common];
  else items = [it('ex.open', () => openPath(p, true, null, true)), ...(img ? [it('ex.openPreview', () => openPath(p, true))] : []), ...(EDITABLE_IMG.test(p) ? [it('ie.edit', () => openImageEditor(p))] : []), ...(imagesIn([...sel]).length ? [it('img.menu', () => openImageOptimizer([...sel]))] : []), it('ex.openDefault', () => nex.openDefault(P.root, p)), it('cmp.select', () => selectForCompare(p)), ...(cmpBase && cmpBase !== p ? [it2(t('cmp.with', { n: baseName(cmpBase) }), () => compareFiles(cmpBase, p))] : []), it('ex.reveal', () => nex.showInFolder(P.root, p), 'Shift+Alt+R'), it('ex.openTerm', () => newTerminal(SET.shell, absOf(parentOf(p)))), '-', ...common];
  showMenu(items, { x: e.clientX, y: e.clientY });
});
/* Arrastar e soltar (dentro do explorador e arquivos vindos do Windows) */
let dragPaths = null, dragTimer = 0, dragOver = null;
const dropDirFor = (row) => (row ? (row.dataset.dir ? row.dataset.p : parentOf(row.dataset.p)) : '');
function markDrop(dir) {
  $$('#tree .row.drop').forEach((r) => r.classList.remove('drop'));
  tree.classList.toggle('droproot', dir === '');
  if (dir) tree.querySelector(`.row[data-p="${CSS.escape(dir)}"]`)?.classList.add('drop');
}
tree.addEventListener('dragstart', (e) => {
  const row = e.target.closest('.row[data-p]'); if (!row) return;
  const p = row.dataset.p; if (!sel.has(p)) { sel = new Set([p]); focusP = p; markSel(); }
  dragPaths = [...sel]; e.dataTransfer.setData('application/x-nexcode-paths', JSON.stringify(dragPaths)); e.dataTransfer.setData('text/plain', dragPaths.map(absOf).join('\n')); e.dataTransfer.effectAllowed = 'copyMove';
  const tip = $('#dragTip'); tip.textContent = dragPaths.length > 1 ? `${dragPaths.length} itens` : baseName(p);
});
tree.addEventListener('dragover', (e) => {
  if (!P) return;
  e.preventDefault();
  const row = e.target.closest('.row[data-p]'); const dir = dropDirFor(row);
  e.dataTransfer.dropEffect = !dragPaths || e.ctrlKey ? 'copy' : 'move';
  if (dir !== dragOver) {
    dragOver = dir; markDrop(dir); clearTimeout(dragTimer);
    if (row?.dataset.dir && !expanded.has(row.dataset.p)) dragTimer = setTimeout(() => toggleDir(row.dataset.p, true).then(() => markDrop(dragOver)), 700);
  }
  const tip = $('#dragTip'); if (dragPaths) { tip.hidden = false; tip.style.left = e.clientX + 14 + 'px'; tip.style.top = e.clientY + 14 + 'px'; tip.title = t('ex.dragHint'); }
});
tree.addEventListener('dragleave', (e) => { if (!tree.contains(e.relatedTarget)) { dragOver = null; markDrop(null); tree.classList.remove('droproot'); clearTimeout(dragTimer); } });
tree.addEventListener('drop', async (e) => {
  e.preventDefault(); clearTimeout(dragTimer); $('#dragTip').hidden = true;
  const dir = dragOver ?? ''; dragOver = null; markDrop(null); tree.classList.remove('droproot');
  if (!P) return;
  if (dragPaths) {
    const copy = e.ctrlKey; const out = [];
    for (const p of dragPaths) {
      if (!copy && (parentOf(p) === dir || dir === p || dir.startsWith(p + '/'))) continue;
      try { if (copy) out.push(await nex.copy(P.root, p, dir)); else { const n = await nex.move(P.root, p, dir); remap(p, n); out.push(n); } } catch (err) { toast(errMsg(err), 'err'); }
    }
    dragPaths = null;
    if (out.length) { if (dir) expanded.add(dir); await refreshFiles(); sel = new Set(out); focusP = out[0]; markSel(); toast(t(copy ? 'ex.copied' : 'ex.moved', { n: out.length }), 'info'); }
    return;
  }
  const paths = [...(e.dataTransfer.files || [])].map((f) => nex.pathForFile(f)).filter(Boolean);
  if (paths.length) { try { const out = await nex.importPaths(P.root, paths, dir); if (dir) expanded.add(dir); await refreshFiles(); sel = new Set(out); markSel(); toast(t('ex.imported', { n: out.length }), 'info'); } catch (err) { toast(errMsg(err), 'err'); } }
});
tree.addEventListener('dragend', () => { dragPaths = null; dragOver = null; markDrop(null); tree.classList.remove('droproot'); $('#dragTip').hidden = true; });
$('#eNewFile').addEventListener('click', (e) => { e.stopPropagation(); startNew(false); });
$('#eNewDir').addEventListener('click', (e) => { e.stopPropagation(); startNew(true); });
$('#eRefresh').addEventListener('click', (e) => { e.stopPropagation(); refreshFiles(); });
$('#eCollapse').addEventListener('click', (e) => { e.stopPropagation(); expanded.clear(); renderTree(); saveProjectState(); });
$('#pname').addEventListener('click', () => { sel.clear(); focusP = null; markSel(); tree.focus(); });

/* ================= Abas, documentos e imagens ================= */
async function openPath(rel, pin = false, line = null, focus = false, groupId = focusedGroupId) {
  const loose = isLoose(rel);
  if (!P && !loose) return;
  const group = groups.get(groupId) || activeGroup();
  const image = IMG.has(extOf(rel));
  const id = (image ? 'i:' : 'f:') + rel;
  if (!image && !docs.get(rel)) {
    let text;
    try { const early = prefetched.get(rel); prefetched.delete(rel); text = await (early || (loose ? nex.loose.read(rel) : nex.read(P.root, rel))); }
    catch (err) { if (/NEX_BINARY/.test(String(err?.message || err))) return openBinary(rel, group, pin, focus); toast(errMsg(err), 'err'); return; }
    if (!docs.get(rel)) {
      const uri = monaco.Uri.file(loose ? rel.replace(/\\/g, '/') : (P.root + '/' + rel).replace(/\\/g, '/'));
      NexIntel.claim(rel);
      const reuse = monaco.editor.getModel(uri);
      if (reuse && reuse.getValue() !== text) reuse.setValue(text);
      // arquivo grande (mais de 5 MB, como logs e dumps): abre como texto simples, sem análise de código, para não travar
      const big = text.length > 5 * 1024 * 1024;
      const model = reuse || monaco.editor.createModel(text, big ? 'plaintext' : undefined, uri);
      model.updateOptions({ tabSize: model.getLanguageId() === 'python' ? 4 : SET.tabSize, insertSpaces: true });
      const doc = { rel, model, saved: model.getAlternativeVersionId(), dirty: false, enc: '', big };
      if (big) toast(t('big.file', { mb: Math.round(text.length / 1024 / 1024) }), 'info', 7000);
      (loose ? nex.encoding(rel) : nex.encoding(P.root, rel)).then((e) => { doc.enc = e; renderStatus(); }).catch(() => {});
      doc.sub = model.onDidChangeContent(() => onEdit(doc));
      docs.set(rel, doc);
      if (!loose) nex.history.add(P.root, rel, model.getValue(), 'open').catch(() => {});
      if (!loose && !big) setTimeout(() => NexExts.onOpen(rel, model), 0);
      if (tst.files[rel]) setTimeout(markTestsInEditors, 0);
    }
  }
  if (!group.tabs.some((x) => x.id === id)) {
    const tab = { id, kind: image ? 'image' : 'file', p: rel };
    const pv = group.tabs.findIndex((x) => x.id === group.previewId);
    if (!pin && pv >= 0) { const old = group.tabs[pv]; group.tabs[pv] = tab; dropDoc(old); }
    else { const ai = group.tabs.findIndex((x) => x.id === group.activeId); group.tabs.splice(ai >= 0 ? ai + 1 : group.tabs.length, 0, tab); }
    if (!pin) group.previewId = id;
  } else if (pin && group.previewId === id) group.previewId = null;
  activate(id, focus, group.id);
  if (loose) rememberLoose();
  if (line) { const editor = group.editor; editor.setPosition({ lineNumber: line, column: 1 }); editor.revealLineInCenter(line); editor.focus(); }
}
/* arquivo que não é texto (Word, PDF, programa, zip…): explica e oferece abrir no programa do Windows */
function openBinary(rel, group, pin, focus) {
  const id = 'b:' + rel;
  if (!group.tabs.some((x) => x.id === id)) {
    const ai = group.tabs.findIndex((x) => x.id === group.activeId);
    group.tabs.splice(ai >= 0 ? ai + 1 : group.tabs.length, 0, { id, kind: 'binary', p: rel });
  }
  activate(id, focus, group.id);
}
function renderBinary(tb, view) {
  const loose = isLoose(tb.p);
  view.innerHTML = `<div class="bin-view"><div class="bin-ic">${fileIcon(tb.p)}</div><h2>${esc(baseName(tb.p))}</h2><p>${esc(t('bin.desc'))}</p>
    <div class="dj-row"><button class="btn pri" data-bin="open">${esc(t('bin.openDefault'))}</button><button class="btn" data-bin="reveal">${esc(t('bin.reveal'))}</button></div><p class="mute bin-path">${esc(loose ? tb.p : (P.root + '/' + tb.p))}</p></div>`;
  view.onclick = (e) => {
    const b = e.target.closest('[data-bin]'); if (!b) return;
    const run = b.dataset.bin === 'open' ? (loose ? nex.openDefault(tb.p) : nex.openDefault(P.root, tb.p)) : (loose ? nex.loose.reveal(tb.p) : nex.showInFolder(P.root, tb.p));
    Promise.resolve(run).catch((err) => toast(errMsg(err), 'err'));
  };
}
function dropDoc(tab) {
  if (tab?.kind !== 'file' || allTabs().some((open) => open.p === tab.p) || live.binds.has(tab.p)) return;
  const d = docs.get(tab.p); if (d && !d.dirty) { d.sub?.dispose(); clearTimeout(d.timer); docs.delete(tab.p); if (!NexIntel.release(tab.p, d.model)) d.model.dispose(); }
}
function onEdit(doc) {
  bpSync(doc);
  if (olOpen && doc.rel === olFor && !doc.big) refreshOutlineSoon(450);
  if (!doc.big) NexExts.onChange(doc.rel, doc.model);
  previewSoon(doc.rel);
  const was = doc.dirty;
  doc.dirty = doc.model.getAlternativeVersionId() !== doc.saved;
  let redraw = was !== doc.dirty;
  for (const group of groups.values()) if (group.previewId === 'f:' + doc.rel) { group.previewId = null; redraw = true; }
  if (redraw) saveProjectState();
  if (redraw) renderTabs();
  if (SET.autosave && SET.autosaveWhen !== 'focus' && doc.dirty && !P?.gone) { clearTimeout(doc.timer); doc.timer = setTimeout(() => save(doc.rel), SET.autosaveDelay); }
  backupSoon(doc);
}
/* cópia de segurança do que ainda não foi salvo: se o NEXCODE ou o PC desligar de repente, o texto volta na próxima abertura */
const recKey = (rel) => (isLoose(rel) ? rel : P ? P.root + '|' + rel : null);
function backupSoon(doc) {
  clearTimeout(doc.recTimer);
  if (!doc.dirty) { if (doc.recSaved) { doc.recSaved = false; const key = recKey(doc.rel); if (key) nex.recovery.drop(key).catch(() => {}); } return; }
  doc.recTimer = setTimeout(() => {
    const key = recKey(doc.rel); if (!key || !doc.dirty || doc.model.isDisposed()) return;
    const loose = isLoose(doc.rel);
    doc.recSaved = true;
    nex.recovery.put({ key, loose, root: loose ? null : P.root, rel: loose ? null : doc.rel, text: doc.model.getValue() }).catch(() => {});
  }, 1500);
}
function backupDone(doc) {
  clearTimeout(doc.recTimer);
  if (doc.recSaved && !doc.dirty) { doc.recSaved = false; const key = recKey(doc.rel); if (key) nex.recovery.drop(key).catch(() => {}); }
}
// salvar ao trocar de aba ou de janela (quando "Salvar automaticamente" está em "Ao trocar de aba ou janela")
function saveOnLeave(rel) { if (SET.autosave && SET.autosaveWhen === 'focus' && rel && docs.get(rel)?.dirty && !P?.gone) save(rel); }
window.addEventListener('blur', () => { if (SET.autosave && SET.autosaveWhen === 'focus') for (const [rel, d] of docs) if (d.dirty) saveOnLeave(rel); });
async function checkRecovery(where) {
  let list = [];
  try { list = await nex.recovery.pending(where); } catch { return; }
  list = list.filter((e) => !(e.loose && e.missing));
  if (!list.length || (where.root && P?.root !== where.root)) return;
  const box = $('#recDlg'), body = $('#recB');
  $('#recT').textContent = t('rec.title', { n: list.length });
  body.innerHTML = `<p class="rec-d">${esc(t(list.length === 1 ? 'rec.desc1' : 'rec.desc'))}</p><div class="rec-list">${list.map((e, i) => {
    const name = e.loose ? e.key : e.rel;
    return `<label class="rec-row"><input type="checkbox" data-rec="${i}" checked><span class="rec-ic">${fileIcon(name)}</span><span class="rec-n"><b>${esc(baseName(name))}</b><small>${esc(e.loose ? name : (e.rel.includes('/') ? e.rel.replace(/\/[^/]*$/, '/') : t('rec.root')))}</small></span><span class="rec-m">${esc(e.missing ? t('rec.missing') : agoText(e.at))}</span></label>`;
  }).join('')}</div><p class="rec-tip">${esc(t('rec.tip'))}</p>`;
  $('#recGo').textContent = t('rec.restore'); $('#recNo').textContent = t('rec.discard');
  box.hidden = false; $('#recGo').focus();
  const choice = await new Promise((res) => {
    const done = (v) => { box.hidden = true; $('#recGo').onclick = $('#recNo').onclick = $('#recX').onclick = null; box.onkeydown = null; res(v); };
    $('#recGo').onclick = () => done('go'); $('#recNo').onclick = () => done('no'); $('#recX').onclick = () => done('later');
    box.onkeydown = (e) => { if (e.key === 'Escape') { e.stopPropagation(); done('later'); } };
  });
  if (choice === 'later') return;
  const picked = new Set([...body.querySelectorAll('[data-rec]:checked')].map((c) => +c.dataset.rec));
  let restored = 0;
  for (const [i, e] of list.entries()) {
    if (choice !== 'go' || !picked.has(i)) { await nex.recovery.drop(e.key).catch(() => {}); continue; }
    try {
      if (!e.loose && P?.root !== where.root) break;
      const rel = e.loose ? e.key : e.rel;
      if (!e.loose && e.missing) { await nex.write(P.root, rel, ''); await refreshFiles(); }
      await openPath(rel, true, null, false);
      const doc = docs.get(rel); if (!doc) continue;
      if (!e.loose) nex.history.add(P.root, rel, doc.model.getValue(), 'restore').catch(() => {});
      doc.model.pushEditOperations([], [{ range: doc.model.getFullModelRange(), text: e.text }], () => null);
      doc.recSaved = true;
      restored++;
    } catch (err) { toast(errMsg(err), 'err'); }
  }
  if (restored) toast(t('rec.done', { n: restored }), 'ok');
}
async function save(rel, manual = false) {
  const d = docs.get(rel); if (!d || (!P && !isLoose(rel))) return false;
  if (isLoose(rel)) {
    clearTimeout(d.timer);
    const v = d.model.getAlternativeVersionId();
    try { await nex.loose.write(rel, d.model.getValue()); d.saved = v; d.dirty = d.model.getAlternativeVersionId() !== v; backupDone(d); renderTabs(); return !d.dirty; }
    catch (err) { toast(t('t.saveFail', { e: errMsg(err) }), 'err'); return false; }
  }
  clearTimeout(d.timer);
  const editor = [...groups.values()].map((group) => group.editor).find((candidate) => candidate.getModel() === d.model);
  if (manual && (SET.formatOnSave || NexExts.formatsOnSave(d.model)) && editor) { try { await formatDocument(editor, { quiet: true }); } catch {} }
  const v = d.model.getAlternativeVersionId();
  try { const text = d.model.getValue(); await nex.write(P.root, d.rel, text); nex.history.add(P.root, d.rel, text, 'save').then(() => refreshTimelineSoon(d.rel)).catch(() => {}); NexExts.onSave(d.rel, d.model); if (/(^|\/)(package\.json|manage\.py|pubspec\.yaml|Cargo\.toml|go\.mod|Makefile)$|\.(py|csproj)$/.test(d.rel)) { runPlanCache = null; refreshRunHint(); } d.saved = v; d.dirty = d.model.getAlternativeVersionId() !== v; backupDone(d); renderTabs(); if (sideView === 'scm') refreshScm(); if (tst.loaded && (tst.files[d.rel] || testFwOf(d.rel))) testsFileChanged(d.rel, text); return !d.dirty; }
  catch (err) { toast(errMsg(err) === 'NEXCODE_PROJECT_GONE' ? t('proj.goneSave') : t('t.saveFail', { e: errMsg(err) }), 'err'); return false; }
}
const saveActive = () => { const tb = focusedTab(); if (tb?.kind === 'file') save(tb.p, true); else if (tb?.kind === 'live') { nex.live.guestSend({ t: 'save', rel: tb.rel }); toast(t('live.savedHost'), 'ok'); } };
const saveAll = async () => { for (const [rel, d] of docs) if (d.dirty) await save(rel); };
function renderGroup(group) {
  const tb = activeTab(group), view = group.view;
  if (group.diffEditor && tb?.kind !== 'diff') { group.diffEditor.dispose(); group.diffModels?.forEach((m) => m.dispose()); group.diffEditor = null; group.diffModels = null; }
  group.element.classList.toggle('focused', group.id === focusedGroupId);
  if (!tb) {
    group.editor.setModel(null); group.monHost.hidden = true; view.hidden = false; renderEmpty(group);
  } else if (tb.kind === 'live') {
    const model = liveModelFor(tb.rel);
    if (!model) { group.tabs = group.tabs.filter((tab) => tab.id !== tb.id); group.activeId = null; return renderGroup(group); }
    group.editor.setModel(model); group.editor.updateOptions({ readOnly: !live.canEdit }); group.monHost.hidden = false; view.hidden = true;
    liveDecorate();
  } else if (tb.kind === 'file') {
    if (group.editor.getOption(monaco.editor.EditorOption.readOnly)) group.editor.updateOptions({ readOnly: false });
    const doc = docs.get(tb.p);
    if (!doc) { group.tabs = group.tabs.filter((tab) => tab.id !== tb.id); group.activeId = null; return renderGroup(group); }
    group.editor.setModel(doc.model); group.monHost.hidden = false; view.hidden = true;
    bpRender(tb.p); bpHint(group, 0);
  } else {
    group.editor.setModel(null); group.monHost.hidden = true; view.hidden = false;
    if (tb.kind === 'welcome') renderWelcome(group);
    else if (tb.kind === 'news') renderNews(tb, group);
    else if (tb.kind === 'settings') renderSettings(tb.section, group);
    else if (tb.kind === 'extension') renderExtDetails(tb.extId, group);
    else if (tb.kind === 'vsx') renderVsxDetails(tb, group);
    else if (tb.kind === 'nexext') NexExts.renderTab(tb, group.view);
    else if (tb.kind === 'binary') renderBinary(tb, group.view);
    else if (tb.kind === 'pkgs') NexPkgs.render(group.view);
    else if (tb.kind === 'env') renderEnv(tb, group);
    else if (tb.kind === 'themeEdit') renderThemeEditor(tb, group);
    else if (tb.kind === 'dbt') renderDbGrid(tb, group);
    else if (tb.kind === 'dbq') renderDbQuery(tb, group);
    else if (tb.kind === 'ghRepos') renderGhRepos(tb, group);
    else if (tb.kind === 'notesBoard') { bindBoard(group); renderNotesBoard(tb, group); }
    else if (tb.kind === 'aiProject') renderAiProject(tb, group);
    else if (tb.kind === 'preview') renderPreview(tb, group);
    else if (tb.kind === 'image') renderImage(tb.p, group);
    else if (tb.kind === 'site') renderSitePreview(tb, group);
    else if (tb.kind === 'db') renderDbTable(tb, group);
    else if (tb.kind === 'gitlog') renderGitHistory(tb, group);
    else if (tb.kind === 'diff') renderDiff(tb, group);
    else renderEmpty(group);
  }
  renderGroupTabs(group);
}
function activate(id, focus = false, groupId = focusedGroupId) {
  const group = groups.get(groupId);
  if (!group) return;
  refreshTimelineSoon();
  const leaving = activeTab(group);
  if (leaving?.kind === 'file' && leaving.id !== id) saveOnLeave(leaving.p);
  focusedGroupId = groupId;
  group.activeId = group.tabs.some((tab) => tab.id === id) ? id : null;
  renderGroup(group); renderTabs(); markSel(); renderStatus(); renderCrumbs(); layoutEditors(); saveProjectState();
  if (focus && group.activeId) group.editor.focus();
}
function renderGroupTabs(group) {
  const tab = activeTab(group);
  // o ▶ roda o projeto (não só o arquivo aberto), então aparece sempre que há projeto ou arquivo
  const canRun = !!P || (tab?.kind === 'file');
  group.actions.querySelector('[data-group-action="run"]').hidden = !canRun;
  group.actions.querySelector('[data-group-action="runMenu"]').hidden = !P;
  group.actions.querySelector('[data-group-action="stop"]').hidden = !canRun;
  group.actions.querySelector('[data-group-action="envForm"]').hidden = !(tab?.kind === 'file' && ENV_FILE.test(tab.p));
  const pvKind = tab?.kind === 'file' ? previewKindOf(tab.p) : null, pvBtn = group.actions.querySelector('[data-group-action="preview"]');
  pvBtn.hidden = !pvKind; if (pvKind) { const lbl = t(pvKind === 'md' ? 'pv.md' : 'pv.table'); pvBtn.title = lbl; pvBtn.setAttribute('aria-label', lbl); }
  group.actions.querySelector('[data-group-action="sitePreview"]').hidden = !(tab?.kind === 'file' && isSiteFile(tab.p));
  group.actions.querySelector('[data-group-action="closeGroup"]').hidden = groups.size < 2;
  group.actions.querySelector('[data-group-action="split"]').setAttribute('aria-pressed', String(groups.size > 1));
  group.tabsEl.innerHTML = group.tabs.map((tb) => {
    const name = tb.kind === 'env' ? `${baseName(tb.p)} · ${t('env.tab')}` : tb.p ? baseName(tb.p) + (docs.get(tb.p)?.deleted ? ` (${t('proj.deletedTag')})` : '') : tb.kind === 'extension' ? (X[tb.extId]?.n || t('ext.title')) : tb.kind === 'vsx' ? (tb.title || tb.vsxId) : tb.kind === 'nexext' ? (tb.title || tb.view) : tb.kind === 'binary' ? baseName(tb.p) : tb.kind === 'pkgs' ? t('pk.title') : tb.kind === 'env' ? `${baseName(tb.p)} · ${t('env.tab')}` : tb.kind === 'themeEdit' ? t('te.tab') : tb.kind === 'live' ? baseName(tb.rel) : tb.kind === 'ghRepos' ? t('gh.repos') : tb.kind === 'news' ? t('nw.tab') : tb.kind === 'notesBoard' ? t('ntp.board') : tb.kind === 'dbt' ? tb.t.name : tb.kind === 'dbq' ? `SQL · ${tb.label}` : tb.kind === 'aiProject' ? t('aip.tab') : tb.kind === 'preview' ? `${baseName(tb.src)} · ${t(tb.mode === 'md' ? 'pv.tabMd' : 'pv.tabTable')}` : tb.kind === 'site' ? t('site.title') : tb.kind === 'db' ? tb.table : tb.kind === 'gitlog' ? t('git.history') : tb.kind === 'diff' ? (tb.cmp ? `${baseName(tb.leftPath)} ↔ ${baseName(tb.rightPath)}` : `${baseName(tb.path)} (${tb.label})`) : t(tb.kind === 'welcome' ? 'tab.welcome' : 'tab.settings');
    const dirty = tb.kind === 'file' && docs.get(tb.p)?.dirty;
    const ic = tb.p ? fileIcon(tb.p) : SPECIAL_ICON[tb.kind] || '';
    const title = tb.p ? tb.p + (tb.id === group.previewId ? ` (${t('tab.preview')})` : '') : name;
    const btn = tb.pinned ? `<button class="tx tpin" data-unpin="${esc(tb.id)}" aria-label="${esc(t('tab.unpin'))}" title="${esc(t('tab.unpin'))}"><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path fill="currentColor" d="M9.6 1.4a.6.6 0 0 1 .85 0l4.15 4.15a.6.6 0 0 1 0 .85l-1.2 1.2a.6.6 0 0 1-.6.15l-1.4-.45-2.3 2.3.3 2.2a.6.6 0 0 1-.17.5l-.8.8a.6.6 0 0 1-.85 0L5.2 10.7 2 13.9a.6.6 0 1 1-.85-.85L4.35 9.85 2 7.5a.6.6 0 0 1 0-.85l.8-.8a.6.6 0 0 1 .5-.17l2.2.3 2.3-2.3-.45-1.4a.6.6 0 0 1 .15-.6z"/></svg></button>` : `<button class="tx" data-x="${esc(tb.id)}" aria-label="${esc(t('tab.close'))}"><span>×</span></button>`;
    return `<div class="tab${tb.id === group.activeId ? ' on' : ''}${tb.id === group.previewId ? ' preview' : ''}${dirty ? ' dirty' : ''}${tb.pinned ? ' pinned' : ''}" role="tab" aria-selected="${tb.id === group.activeId}" data-id="${esc(tb.id)}" title="${esc(title)}" draggable="${tb.p ? 'true' : 'false'}">${ic}<span class="tn">${esc(name)}</span>${btn}</div>`;
  }).join('');
  group.tabsEl.querySelector('.tab.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function renderTabs() {
  for (const group of groups.values()) {
    group.element.classList.toggle('focused', group.id === focusedGroupId);
    renderGroupTabs(group);
  }
}
async function closeTab(id, noSave = false, groupId = focusedGroupId) {
  const group = groups.get(groupId); if (!group) return;
  if (isLoose(group.tabs.find((x) => x.id === id)?.p)) setTimeout(rememberLoose, 0);
  const i = group.tabs.findIndex((tab) => tab.id === id); if (i < 0) return;
  const tb = group.tabs[i], wasActive = group.activeId === id;
  if (tb.kind === 'image' && tb.ieInst?.isDirty() && !noSave && !(await ask(t('ie.discardT'), t('ie.discardD'), t('ie.discardYes')))) return;
  if (tb.kind === 'image') { tb.ieInst?.destroy(); tb.ieInst = null; tb.ieEl = null; }
  if (tb.kind === 'themeEdit' && !tb.saved && tb.prevTheme) applyTheme(tb.prevTheme);
  if (tb.kind === 'preview') tb.scrollSub?.dispose();
  if (tb.kind === 'dbq') { tb.editor?.dispose(); tb.model?.dispose(); }
  if (tb.kind === 'file') {
    const doc = docs.get(tb.p);
    if (doc?.dirty && !noSave && !(await save(tb.p))) return;
  }
  group.tabs.splice(i, 1);
  if (tb.kind === 'file' || tb.kind === 'image') rememberClosed(tb, group);
  if (group.previewId === id) group.previewId = null;
  if (wasActive) group.activeId = (group.tabs[i] || group.tabs[i - 1])?.id || null;
  if (tb.kind === 'file' && !allTabs().some((tab) => tab.p === tb.p) && !live.binds.has(tb.p)) {
    const doc = docs.get(tb.p);
    if (doc && !doc.dirty) { doc.model.dispose(); docs.delete(tb.p); }
  }
  if (!group.tabs.length && groups.size > 1 && removeEmptyEditorGroup(group.id)) return;
  renderGroup(group); renderTabs(); renderStatus(); renderCrumbs(); markSel(); saveProjectState();
}
/* abas fixadas ficam no começo, sem o ×, e não fecham com "Fechar as outras" */
function togglePin(group, tab) {
  const i = group.tabs.indexOf(tab); if (i < 0) return;
  group.tabs.splice(i, 1);
  tab.pinned = !tab.pinned;
  if (tab.pinned && group.previewId === tab.id) group.previewId = null;
  const lastPinned = group.tabs.reduce((n, x, k) => (x.pinned ? k + 1 : n), 0);
  group.tabs.splice(lastPinned, 0, tab);
  renderTabs(); saveProjectState();
}
/* reabrir aba fechada (Ctrl+Shift+T) */
const closedTabs = [];
function rememberClosed(tab, group) {
  if (!tab.p || allTabs().some((x) => x.p === tab.p)) return;
  const pos = group.editor.getModel() === docs.get(tab.p)?.model ? group.editor.getPosition() : null;
  closedTabs.push({ p: tab.p, root: isLoose(tab.p) ? null : P?.root || null, group: group.id, line: pos?.lineNumber || null, pinned: !!tab.pinned });
  if (closedTabs.length > 30) closedTabs.shift();
}
async function reopenClosedTab() {
  while (closedTabs.length) {
    const c = closedTabs.pop();
    if (c.root ? c.root !== P?.root : !isLoose(c.p)) continue;
    if (allTabs().some((x) => x.p === c.p)) continue;
    const gid = groups.has(c.group) ? c.group : focusedGroupId;
    try { await openPath(c.p, true, c.line, true, gid); } catch { continue; }
    if (c.pinned) { const g = groups.get(gid); const tb = g?.tabs.find((x) => x.p === c.p); if (tb && !tb.pinned) togglePin(g, tb); }
    return;
  }
  toast(t('tab.noClosed'), 'ai');
}
function removeEmptyEditorGroup(groupId) {
  if (groups.size < 2) return false;
  const group = groups.get(groupId);
  if (!group || group.tabs.length) return false;
  const nextId = editorLayout.groupIds(editorLayoutTree).find((id) => id !== groupId);
  group.editor.dispose(); group.element.remove(); groups.delete(groupId);
  if (firstGroup.id === groupId) firstGroup = groups.get(nextId);
  editorLayoutTree = editorLayout.removeGroup(editorLayoutTree, groupId);
  focusedGroupId = nextId || groups.keys().next().value;
  renderEditorLayout(); renderTabs(); renderStatus(); renderCrumbs(); saveProjectState();
  return true;
}
async function closeEditorGroup(groupId) {
  if (groups.size < 2) return;
  const group = groups.get(groupId); if (!group) return;
  for (const tab of [...group.tabs]) await closeTab(tab.id, false, groupId);
}
function createEditorSplit(targetGroupId = focusedGroupId, axis = 'horizontal', before = false, move = null) {
  const source = groups.get(targetGroupId), tab = move?.empty ? null : move?.tab || activeTab(source);
  if (!source || (!tab && !move?.empty)) { toast(t('ed.splitNeedsFile'), 'info'); return null; }
  const id = 'g' + (++groupSequence), group = createEditorGroup(id);
  try { editorLayoutTree = editorLayout.splitGroup(editorLayoutTree, targetGroupId, id, axis, before, 's' + (++splitSequence)); }
  catch (err) { group.editor.dispose(); group.element.remove(); groups.delete(id); toast(errMsg(err), 'err'); return null; }
  if (tab) {
    if (move?.move) {
      const origin = groups.get(move.originGroupId);
      if (origin) {
        const index = origin.tabs.findIndex((item) => item.id === tab.id);
        if (index >= 0) origin.tabs.splice(index, 1);
        if (origin.previewId === tab.id) origin.previewId = null;
        if (origin.activeId === tab.id) origin.activeId = origin.tabs[Math.min(index, origin.tabs.length - 1)]?.id || origin.tabs.at(-1)?.id || null;
        renderGroup(origin);
      }
    }
    group.tabs.push({ ...tab }); group.activeId = tab.id;
    if (tab.id === source.previewId && !move?.move) group.previewId = tab.id;
  }
  focusedGroupId = id; renderEditorLayout(); renderGroup(group); renderTabs(); renderCrumbs(); renderStatus(); saveProjectState();
  if (move?.move && move.originGroupId !== id) { removeEmptyEditorGroup(move.originGroupId); focusedGroupId = id; renderEditorLayout(); renderTabs(); }
  if (group.activeId && group.tabs.find((item) => item.id === group.activeId)?.kind === 'file') group.editor.focus();
  return group;
}
function toggleSplitEditor(axis = 'horizontal', targetGroupId = focusedGroupId) {
  createEditorSplit(targetGroupId, axis);
}
function openSplitMenuForGroup(groupId, anchor) {
  const at = anchor || groups.get(groupId)?.actions.querySelector('[data-group-action="split"]');
  if (!at) return;
  at.dataset.menuOverflow = 'true';
  showMenu([
    { t: t('ed.splitRight'), run: () => createEditorSplit(groupId, 'horizontal', false) },
    { t: t('ed.splitLeft'), run: () => createEditorSplit(groupId, 'horizontal', true) },
    { t: t('ed.splitDown'), run: () => createEditorSplit(groupId, 'vertical', false) },
    { t: t('ed.splitUp'), run: () => createEditorSplit(groupId, 'vertical', true) }
  ], at);
}
function renderLayoutNode(node) {
  if (node.type === 'group') return groups.get(node.groupId).element;
  const split = document.createElement('div'), first = document.createElement('div'), second = document.createElement('div'), sash = document.createElement('div');
  split.className = `editor-layout-split ${node.axis}`; split.dataset.splitId = node.id;
  first.className = second.className = 'editor-layout-pane';
  sash.className = `editor-layout-sash ${node.axis}`; sash.tabIndex = 0; sash.setAttribute('role', 'separator');
  sash.setAttribute('aria-orientation', node.axis === 'horizontal' ? 'vertical' : 'horizontal');
  sash.setAttribute('aria-label', t('ed.resizeSplit'));
  first.appendChild(renderLayoutNode(node.first)); second.appendChild(renderLayoutNode(node.second));
  split.append(first, sash, second);
  const applyRatio = () => {
    const ratio = Math.min(0.85, Math.max(0.15, node.ratio || 0.5));
    split.style.gridTemplateColumns = node.axis === 'horizontal' ? `minmax(0,${ratio}fr) 5px minmax(0,${1 - ratio}fr)` : '';
    split.style.gridTemplateRows = node.axis === 'vertical' ? `minmax(0,${ratio}fr) 5px minmax(0,${1 - ratio}fr)` : '';
  };
  applyRatio();
  sash.addEventListener('pointerdown', (event) => {
    event.preventDefault(); sash.setPointerCapture(event.pointerId); sash.classList.add('drag');
    const rect = split.getBoundingClientRect(), start = node.axis === 'horizontal' ? event.clientX : event.clientY;
    const size = node.axis === 'horizontal' ? rect.width : rect.height, origin = node.ratio || 0.5;
    const move = (e) => { node.ratio = Math.min(0.85, Math.max(0.15, origin + ((node.axis === 'horizontal' ? e.clientX : e.clientY) - start) / size)); applyRatio(); layoutEditors(); };
    const up = () => { sash.classList.remove('drag'); sash.removeEventListener('pointermove', move); sash.removeEventListener('pointerup', up); saveProjectState(); };
    sash.addEventListener('pointermove', move); sash.addEventListener('pointerup', up);
  });
  sash.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault(); node.ratio = Math.min(0.85, Math.max(0.15, (node.ratio || 0.5) + (['ArrowRight', 'ArrowDown'].includes(event.key) ? 0.05 : -0.05))); applyRatio(); layoutEditors(); saveProjectState();
  });
  return split;
}
function renderEditorLayout() { groupLayoutEl.replaceChildren(renderLayoutNode(editorLayoutTree)); requestAnimationFrame(layoutEditors); renderTabs(); }
function dropZone(group, event) {
  const rect = group.element.getBoundingClientRect(), x = (event.clientX - rect.left) / rect.width, y = (event.clientY - rect.top) / rect.height;
  const edge = 0.22;
  if (x < edge) return { axis: 'horizontal', before: true, zone: 'left' };
  if (x > 1 - edge) return { axis: 'horizontal', before: false, zone: 'right' };
  if (y < edge) return { axis: 'vertical', before: true, zone: 'top' };
  if (y > 1 - edge) return { axis: 'vertical', before: false, zone: 'bottom' };
  return { zone: 'center' };
}
function transferPaths(dataTransfer) {
  if (dragPaths?.length) return [...dragPaths];
  try { const paths = JSON.parse(dataTransfer.getData('application/x-nexcode-paths') || '[]'); return Array.isArray(paths) ? paths.filter((path) => typeof path === 'string') : []; }
  catch { return []; }
}
async function dropExternalFiles(event, targetGroupId) {
  if (!P || !transferPaths(event.dataTransfer).length) {
    // arquivos do Windows arrastados para o editor: os de fora do projeto abrem avulsos (sem abrir a pasta)
    const external = [...(event.dataTransfer.files || [])].map((file) => nex.pathForFile(file)).filter(Boolean);
    const root = P ? P.root.replace(/[\\/]+$/, '').replace(/\\/g, '/').toLowerCase() : null;
    const outside = external.filter((p) => !root || !p.replace(/\\/g, '/').toLowerCase().startsWith(root + '/'));
    if (outside.length) {
      for (const p of outside) if (await nex.isDir(p) === false && await nex.loose.allow(p)) await openPath(p, true, null, true, targetGroupId);
      if (outside.length === external.length) return;
    }
    if (!P) return;
  }
  let paths = transferPaths(event.dataTransfer).filter((path) => P.files.some((file) => file.p === path && !file.dir)), imported = [];
  if (!paths.length) {
    const external = [...(event.dataTransfer.files || [])].map((file) => nex.pathForFile(file)).filter(Boolean);
    const root = P.root.replace(/[\\/]+$/, '').replace(/\\/g, '/'), inProject = [], outside = [];
    for (const path of external) {
      const normalized = path.replace(/\\/g, '/');
      if (normalized.toLowerCase().startsWith(root.toLowerCase() + '/')) inProject.push(normalized.slice(root.length + 1));
      else outside.push(path);
    }
    paths = inProject;
    // (os de fora do projeto já abriram avulsos acima)
    paths.push(...imported);
  }
  paths = [...new Set(paths)];
  if (!paths.length) return;
  if (imported.length) await refreshFiles();
  for (const path of paths) await openPath(path, true, null, true, targetGroupId);
}
groupLayoutEl.addEventListener('pointerdown', (event) => {
  const element = event.target.closest?.('.editor-group'), group = groups.get(element?.dataset.groupId);
  if (group) focusEditorGroup(group.id);
});
groupLayoutEl.addEventListener('click', (event) => {
  const groupElement = event.target.closest('.editor-group'), group = groups.get(groupElement?.dataset.groupId);
  if (!group) return;
  focusEditorGroup(group.id);
  const welcomeCommand = event.target.closest('[data-w]');
  if (welcomeCommand) { runCmd(welcomeCommand.dataset.w); return; }
  const recentProject = event.target.closest('[data-r]');
  if (recentProject) {
    const file = recentProject.dataset.f;
    openProject(recentProject.dataset.r, { openMain: !file }).then((ok) => { if (ok !== false && file && P) openPath(file, true, null, true).catch(() => {}); });
    return;
  }
  const looseFile = event.target.closest('[data-loose]');
  if (looseFile) { nex.loose.allow(looseFile.dataset.loose).then((ok) => ok && openPath(looseFile.dataset.loose, true, null, true)).catch((err) => toast(errMsg(err), 'err')); return; }
  const extensionAction = event.target.closest('[data-ext-action]');
  if (extensionAction) { setProjectExtension(extensionAction.dataset.extId, extensionAction.dataset.extAction); return; }
  const section = event.target.closest('[data-sec]');
  if (section) { group.view.querySelector('#sec-' + section.dataset.sec)?.scrollIntoView({ block: 'start' }); return; }
  const keyButton = event.target.closest('[data-kb]');
  if (keyButton) { recordKey(keyButton, group); return; }
  const syncBtn = event.target.closest('[data-sync]');
  if (syncBtn) { syncAction(syncBtn.dataset.sync); return; }
  if (event.target.closest('[data-theme-new]')) { openThemeEditor(SET.theme, false); return; }
  if (event.target.closest('[data-theme-edit]')) { openThemeEditor(SET.theme, true); return; }
  if (event.target.closest('[data-theme-import]')) { importTheme(); return; }
  const kbv = event.target.closest('[data-kbview]');
  if (kbv) { kbView = kbv.dataset.kbview; drawSettings(group); return; }
  if (event.target.closest('[data-kbimport]')) { importVscodeKeys(group); return; }
  const sreset = event.target.closest('[data-sreset]');
  if (sreset) { const k = sreset.dataset.sreset; setSetting(k, structuredClone(DEF[k])); if (k === 'theme') applyTheme(SET.theme); drawSettings(group); return; }
  const keyReset = event.target.closest('[data-kbreset]');
  if (keyReset) {
    if (keyReset.dataset.kbreset === '*') SET.keys = {}; else delete SET.keys[keyReset.dataset.kbreset];
    saveSettings(); buildKeymap(); drawSettings(group); return;
  }
  if (event.target.closest('#cuAdd')) { (SET.custom ||= []).push({ id: Date.now().toString(36), name: '', cmd: '', key: '' }); saveSettings(); drawSettings(group); setTimeout(() => group.view.querySelector('.crow input[data-cf="name"]:last-of-type')?.focus(), 20); return; }
  const customRemove = event.target.closest('[data-curm]');
  if (customRemove) { SET.custom = SET.custom.filter((item) => item.id !== customRemove.dataset.curm); saveSettings(); buildKeymap(); buildMenus(); drawSettings(group); return; }
  const settingButton = event.target.closest('button[data-k]');
  if (settingButton) { setSetting(settingButton.dataset.k, settingButton.dataset.v); if (settingButton.dataset.k !== 'theme') settingButton.parentElement.querySelectorAll('button').forEach((button) => button.setAttribute('aria-pressed', button === settingButton)); return; }
  const pick = event.target.closest('[data-pick]');
  if (pick) { nex.pickFolder({ title: t('set.base'), defaultPath: SET[pick.dataset.pick] }).then((dir) => { if (dir) { setSetting(pick.dataset.pick, dir); drawSettings(group); } }).catch((err) => toast(errMsg(err), 'err')); return; }
  const action = event.target.closest('[data-group-action]')?.dataset.groupAction;
  if (action) {
    focusedGroupId = group.id;
    if (action === 'run') run();
    else if (action === 'runMenu') openRunMenu(event.target.closest('button'));
    else if (action === 'envForm') { const tb = activeTab(group); if (tb?.p) openEnvEditor(tb.p); }
    else if (action === 'sitePreview') openSitePreview();
    else if (action === 'preview') { const tb = activeTab(group); if (tb?.p) openPreview(tb.p, group.id); }
    else if (action === 'stop') stop();
    else if (action === 'split') openSplitMenuForGroup(group.id);
    else if (action === 'more') openEditorActionsMenu(event.target.closest('button'));
    else if (action === 'closeGroup') closeEditorGroup(group.id);
    return;
  }
  const close = event.target.closest('[data-x]');
  if (close) { event.stopPropagation(); closeTab(close.dataset.x, false, group.id); return; }
  const unpin = event.target.closest('[data-unpin]');
  if (unpin) { event.stopPropagation(); const tb = group.tabs.find((x) => x.id === unpin.dataset.unpin); if (tb) togglePin(group, tb); return; }
  const tab = event.target.closest('.tab[data-id]');
  if (tab) { activate(tab.dataset.id, true, group.id); return; }
  const dir = event.target.closest('[data-cd]');
  if (dir) { const path = dir.dataset.cd; showSide('files'); let acc = ''; for (const part of path.split('/')) { acc = acc ? acc + '/' + part : part; expanded.add(acc); } renderTree(); selectOnly(path); const item = P.files.find((file) => file.p === path); if (item?.skip) loadSkip(path); return; }
  const file = event.target.closest('[data-cf]');
  if (file) { const path = activeTab(group)?.p; if (path) { showSide('files'); let acc = ''; for (const part of path.split('/').slice(0, -1)) { acc = acc ? acc + '/' + part : part; expanded.add(acc); } renderTree(); selectOnly(path); } group.editor.focus(); return; }
  const symbol = event.target.closest('[data-cl]');
  if (symbol) { group.editor.setPosition({ lineNumber: +symbol.dataset.cl, column: 1 }); group.editor.revealLineInCenter(+symbol.dataset.cl); group.editor.focus(); }
});
groupLayoutEl.addEventListener('auxclick', (event) => { const tab = event.target.closest('.tab[data-id]'), group = groups.get(tab?.closest('.editor-group')?.dataset.groupId); if (tab && event.button === 1 && group) closeTab(tab.dataset.id, false, group.id); });
groupLayoutEl.addEventListener('dragstart', (event) => {
  const tab = event.target.closest('.tab[data-id][draggable="true"]');
  if (!tab) return;
  const group = groups.get(tab.closest('.editor-group').dataset.groupId);
  event.dataTransfer.setData('application/x-nexcode-tab', tab.dataset.id);
  event.dataTransfer.setData('application/x-nexcode-group', group.id);
  event.dataTransfer.effectAllowed = 'move';
});
groupLayoutEl.addEventListener('dragover', (event) => {
  const types = [...(event.dataTransfer?.types || [])];
  if (!types.some((type) => ['Files', 'application/x-nexcode-paths', 'application/x-nexcode-tab'].includes(type))) return;
  const element = event.target.closest('.editor-group'), group = groups.get(element?.dataset.groupId);
  if (!group) return;
  event.preventDefault();
  groupLayoutEl.querySelectorAll('.editor-group').forEach((el) => el.classList.remove('drop-left', 'drop-right', 'drop-top', 'drop-bottom', 'drag-target'));
  const zone = event.target.closest('.group-tabs') ? { zone: 'center' } : dropZone(group, event);
  group.element.classList.add(zone.zone === 'center' ? 'drag-target' : `drop-${zone.zone}`);
  event.dataTransfer.dropEffect = event.dataTransfer.types.includes('application/x-nexcode-tab') ? 'move' : 'copy';
});
groupLayoutEl.addEventListener('dragleave', (event) => {
  if (groupLayoutEl.contains(event.relatedTarget)) return;
  groupLayoutEl.querySelectorAll('.editor-group').forEach((el) => el.classList.remove('drop-left', 'drop-right', 'drop-top', 'drop-bottom', 'drag-target'));
});
groupLayoutEl.addEventListener('drop', async (event) => {
  const types = [...(event.dataTransfer?.types || [])];
  if (!types.some((type) => ['Files', 'application/x-nexcode-paths', 'application/x-nexcode-tab'].includes(type))) return;
  const targetElement = event.target.closest('.editor-group'), target = groups.get(targetElement?.dataset.groupId);
  if (!target) return;
  event.preventDefault(); event.stopPropagation();
  groupLayoutEl.querySelectorAll('.editor-group').forEach((el) => el.classList.remove('drop-left', 'drop-right', 'drop-top', 'drop-bottom', 'drag-target'));
  const zone = event.target.closest('.group-tabs') ? { zone: 'center' } : dropZone(target, event);
  const tabId = event.dataTransfer.getData('application/x-nexcode-tab');
  const originId = event.dataTransfer.getData('application/x-nexcode-group'), origin = groups.get(originId);
  const tab = origin?.tabs.find((item) => item.id === tabId);
  let destination = target;
  if (zone.zone !== 'center') destination = createEditorSplit(target.id, zone.axis, zone.before, tab ? { tab, originGroupId: originId, move: true } : { empty: true });
  else if (tab && origin && origin.id !== target.id) {
    origin.tabs.splice(origin.tabs.indexOf(tab), 1);
    if (origin.previewId === tab.id) origin.previewId = null;
    if (origin.activeId === tab.id) origin.activeId = origin.tabs.at(-1)?.id || null;
    if (!target.tabs.some((item) => item.id === tab.id)) target.tabs.push(tab);
    target.activeId = tab.id; focusedGroupId = target.id; renderGroup(origin); renderGroup(target); renderTabs(); renderStatus(); renderCrumbs(); saveProjectState();
    removeEmptyEditorGroup(origin.id); // última aba arrastada para fora: o grupo vazio some, como no VS Code
  } else if (tab) { activate(tab.id, true, target.id); return; }
  if (destination && !tab) await dropExternalFiles(event, destination.id);
  dragPaths = null;
});
/* botão direito numa aba */
groupLayoutEl.addEventListener('contextmenu', (event) => {
  const tabEl = event.target.closest('.group-tabs .tab'); if (!tabEl) return;
  const group = groups.get(tabEl.closest('.editor-group')?.dataset.groupId); const tab = group?.tabs.find((x) => x.id === tabEl.dataset.id); if (!tab) return;
  event.preventDefault();
  const items = [{ t: t('tab.close'), run: () => closeTab(tab.id, false, group.id) }, { t: t('tab.closeOthers'), run: async () => { for (const other of [...group.tabs]) if (other.id !== tab.id && !other.pinned) await closeTab(other.id, false, group.id); } }, { t: t('tab.closeRight'), run: async () => { const k = group.tabs.indexOf(tab); for (const other of group.tabs.slice(k + 1)) if (!other.pinned) await closeTab(other.id, false, group.id); } },
    '-', { t: t(tab.pinned ? 'tab.unpin' : 'tab.pin'), run: () => togglePin(group, tab) }, { t: t('tab.reopen'), k: 'Ctrl+Shift+T', dis: !closedTabs.length, run: () => reopenClosedTab() }];
  if (tab.p) {
    items.push('-', { t: t('tab.copyPath'), run: () => nex.clipboard.writeText(isLoose(tab.p) ? tab.p : (P.root + (WIN ? '\\' : '/') + tab.p.split('/').join(WIN ? '\\' : '/'))) });
    if (isLoose(tab.p)) items.push({ t: t('loose.openFolder'), run: () => openProject(tab.p.replace(/[\\/][^\\/]+$/, '')) });
    if (tab.kind === 'file') {
      items.push('-', { t: t('cmp.select'), run: () => selectForCompare(tab.p) });
      if (cmpBase && cmpBase !== tab.p) items.push({ t: t('cmp.with', { n: baseName(cmpBase) }), run: () => compareFiles(cmpBase, tab.p) });
      items.push({ t: t('cmp.pick'), run: () => { activate(tab.id, false, group.id); compareActiveWithPicked(); } });
    }
  }
  showMenu(items, { x: event.clientX, y: event.clientY });
});
function openSpecial(kind, section, background = false) {
  const group = activeGroup();
  if (!group.tabs.some((tab) => tab.id === kind)) group.tabs.push({ id: kind, kind });
  group.tabs.find((tab) => tab.id === kind).section = section;
  // em segundo plano: a aba entra, mas o arquivo que a pessoa abriu continua na frente
  if (background && group.activeId) { renderTabs(); return; }
  activate(kind, false, group.id);
}
function openExtDetails(id) {
  const group = activeGroup(), tabId = 'extension:' + id;
  if (!group.tabs.some((tab) => tab.id === tabId)) group.tabs.push({ id: tabId, kind: 'extension', extId: id });
  activate(tabId, false, group.id);
}
function renderEmpty(group) {
  const k = (id) => esc(keyFor(id) || '');
  group.view.innerHTML = `<div style="height:100%;display:grid;place-items:center;text-align:center;color:var(--mute)"><div><svg width="120" height="120" viewBox="0 0 64 64" style="opacity:.14"><path d="M32 3l25 14.5v29L32 61 7 46.5v-29z" fill="none" stroke="var(--acc2)" stroke-width="3"/><path d="M23 42V22l18 20V22" fill="none" stroke="var(--acc)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg><div class="keys" style="margin-top:18px;text-align:left"><kbd>${k('go.file')}</kbd><span>${esc(t('cmd.goFile'))}</span><kbd>${k('view.palette')}</kbd><span>${esc(t('cmd.palette'))}</span><kbd>${k('project.new')}</kbd><span>${esc(t('cmd.newProject'))}</span><kbd>${k('run.run')}</kbd><span>${esc(t('cmd.run'))}</span></div></div></div>`;
}
const EDITABLE_IMG = /\.(png|jpe?g|webp|bmp)$/i;
async function renderImage(rel, group) {
  const view = group.view, token = group.renderToken = (group.renderToken || 0) + 1;
  const tab = activeTab(group);
  // editor aberto nesta aba: volta do jeito que estava (com as edições)
  if (tab?.ieEl) { view.innerHTML = ''; view.appendChild(tab.ieEl); tab.ieEl.querySelector('.ie')?.focus(); return; }
  view.innerHTML = `<div class="imgv"><div class="stage fit" data-img-stage></div><div class="bar2"><span>${esc(rel)}</span><span data-img-info></span>${EDITABLE_IMG.test(rel) ? `<button class="btn sm pri" data-img-edit>${esc(t('ie.edit'))}</button>` : ''}</div></div>`;
  view.querySelector('[data-img-edit]')?.addEventListener('click', () => openImageEditor(rel, group));
  try {
    const url = await imgUrl(rel);
    if (group.renderToken !== token || activeTab(group)?.id !== 'i:' + rel) return;
    const img = new Image(); img.src = url; img.alt = baseName(rel);
    img.onload = () => { if (group.renderToken === token) view.querySelector('[data-img-info]').textContent = `${img.naturalWidth} × ${img.naturalHeight} px · ${Math.round((url.length * 0.75) / 1024)} KB`; };
    view.querySelector('[data-img-stage]').appendChild(img);
    view.querySelector('[data-img-stage]').addEventListener('click', (e) => e.currentTarget.classList.toggle('fit'));
  } catch (err) { if (group.renderToken === token) view.querySelector('[data-img-stage]').textContent = errMsg(err); }
}
/* ---------- Editor de fotos ---------- */
let modelProgressCb = null;
nex.models.onProgress((p) => modelProgressCb?.(p.pct));
async function openImageEditor(rel, group = activeGroup()) {
  if (activeTab(group)?.id !== 'i:' + rel) await openPath(rel, true, null, false, group.id);
  const tab = group.tabs.find((x) => x.id === 'i:' + rel); if (!tab) return;
  const url = await imgUrl(rel).catch((err) => { toast(errMsg(err), 'err'); return null; }); if (!url) return;
  const host = document.createElement('div'); host.className = 'ie-host';
  tab.ieEl = host; group.view.innerHTML = ''; group.view.appendChild(host);
  tab.ieInst = NexImageEditor.open(host, {
    name: baseName(rel), url, t, toast,
    loadModel: (onProgress) => { modelProgressCb = onProgress; return nex.models.read('remove-bg').finally(() => { modelProgressCb = null; }); },
    confirmDiscard: () => ask(t('ie.discardT'), t('ie.discardD'), t('ie.discardYes')),
    confirmReplace: () => ask(t('ie.replaceT'), t('ie.replaceD', { f: baseName(rel) }), t('ie.saveReplace')),
    save: async (b64, name, replace) => {
      if (isLoose(rel)) {
        const target = replace ? rel : rel.replace(/[^\\/]+$/, '') + name;
        await nex.loose.writeBytes(target, b64);
        if (!replace) await openPath(target, true, null, false, group.id).catch(() => {});
        return target;
      }
      const dir = rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/') + 1) : '';
      let target = replace ? rel : dir + name;
      for (let n = 2; !replace && P.files.some((f) => f.p === target); n++) target = dir + name.replace(/(\.[^.]+)$/, `-${n}$1`);
      await nex.writeBytes(P.root, target, b64);
      await refreshFiles();
      return target;
    },
    onClose: () => { tab.ieInst?.destroy(); tab.ieInst = null; tab.ieEl = null; if (activeTab(group)?.id === tab.id) renderImage(rel, group); }
  });
}
const SPECIAL_ICON = { gitlog: '<svg class="fi" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#F97316" stroke-width="1.4"><circle cx="4" cy="3" r="1.6"/><circle cx="4" cy="13" r="1.6"/><circle cx="12" cy="6" r="1.6"/><path d="M4 4.6v6.8M5.4 12c4 0 6.6-2 6.6-4.4"/></svg>', diff: '<svg class="fi" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#38BDF8" stroke-width="1.4"><rect x="1.5" y="2" width="5.5" height="12" rx="1"/><rect x="9" y="2" width="5.5" height="12" rx="1"/><path d="M3 6h2.5M10.5 6h2.5M11.75 4.75v2.5"/></svg>', db: '<svg class="fi" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#44B78B" stroke-width="1.3"><ellipse cx="8" cy="3.5" rx="5.5" ry="2"/><path d="M2.5 3.5v9c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2v-9M2.5 8c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2"/></svg>', site: '<svg class="fi" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#06B6D4" stroke-width="1.3"><rect x="1.5" y="2.5" width="9" height="7" rx="1"/><rect x="11.5" y="5.5" width="3" height="6" rx=".8"/><path d="M4 12.5h4M6 9.5v3"/></svg>', welcome: '<svg class="fi" width="16" height="16" viewBox="0 0 64 64"><path d="M32 3l25 14.5v29L32 61 7 46.5v-29z" fill="none" stroke="#06B6D4" stroke-width="5"/><path d="M23 42V22l18 20V22" fill="none" stroke="#2563EB" stroke-width="6" stroke-linecap="round"/></svg>', settings: '<svg class="fi" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="8" cy="8" r="2.2"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4"/></svg>', extension: '<svg class="fi" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M6 2h2a1.5 1.5 0 1 1 3 0h2v4h1a1.5 1.5 0 1 1 0 3h-1v5H8v-1a1.5 1.5 0 1 0-3 0v1H2V9h1a1.5 1.5 0 1 0 0-3H2V2h4z"/></svg>' };
/* ---------- Caminho embaixo das abas (breadcrumbs) ---------- */
const SYM_ICON = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M8 1.8l5.5 3.1v6.2L8 14.2 2.5 11.1V4.9z"/><path d="M2.5 4.9L8 8l5.5-3.1M8 8v6.2"/></svg>';
const TAG_ICON = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M5.5 4L1.5 8l4 4M10.5 4l4 4-4 4"/></svg>';
const SEP = '<svg class="sep" width="12" height="12" viewBox="0 0 16 16"><path d="M6 3.5l4.5 4.5L6 12.5" stroke="currentColor" stroke-width="1.4" fill="none"/></svg>';
function renderCrumbs() {
  for (const group of groups.values()) renderGroupCrumbs(group);
}
function renderGroupCrumbs(group) {
  const tb = activeTab(group), el = group.crumbs;
  if (!tb?.p) { el.innerHTML = ''; return; }
  if (isLoose(tb.p)) {
    const parts = tb.p.split(/[\\/]/).filter(Boolean);
    el.innerHTML = parts.slice(0, -1).map((s) => `<span class="crumb-loose">${esc(s)}</span>`).join(SEP) + SEP + `<button data-cf="1">${fileIcon(tb.p)}${esc(parts.at(-1))}</button>`;
    return;
  }
  const parts = tb.p.split('/');
  let h = '', acc = '';
  parts.slice(0, -1).forEach((s) => { acc = acc ? acc + '/' + s : s; h += `<button data-cd="${esc(acc)}">${esc(s)}</button>${SEP}`; });
  h += `<button data-cf="1">${fileIcon(tb.p)}${esc(parts.at(-1))}</button>`;
  for (const s of group.symChain || []) h += `${SEP}<button class="sym" data-cl="${s.line}">${s.tag ? TAG_ICON : SYM_ICON}${esc(s.n)}</button>`;
  el.innerHTML = h;
}
function computeSyms() {
  const editor = currentEditor(), model = editor.getModel(), pos = editor.getPosition();
  if (!model || !pos) return [];
  const lang = model.getLanguageId();
  if (lang === 'html' || lang === 'xml' || lang === 'php' || lang === 'vue') {
    const text = model.getValueInRange(new monaco.Range(1, 1, pos.lineNumber, pos.column)).replace(/<!--[\s\S]*?-->/g, '');
    const stack = []; const re = /<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>/g; let m;
    const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
    while ((m = re.exec(text))) {
      const tag = m[2].toLowerCase(); const line = model.getPositionAt(m.index).lineNumber;
      if (m[1]) { const i = stack.map((s) => s.n.split(/[.#]/)[0]).lastIndexOf(tag); if (i >= 0) stack.length = i; }
      else if (!m[4] && !VOID.has(tag)) { const id = (m[3].match(/\bid="([^"]+)"/) || [])[1], cls = (m[3].match(/\bclass="([^"\s]+)/) || [])[1]; stack.push({ n: tag + (id ? '#' + id : cls ? '.' + cls : ''), line, tag: true }); }
    }
    return stack.slice(-5);
  }
  if (lang === 'css' || lang === 'scss' || lang === 'less') {
    const text = model.getValueInRange(new monaco.Range(1, 1, pos.lineNumber, pos.column));
    let depth = 0; for (let i = text.length - 1; i >= 0; i--) { const ch = text[i]; if (ch === '}') depth++; else if (ch === '{') { if (depth) depth--; else { const before = text.slice(0, i); const selStart = Math.max(before.lastIndexOf('}'), before.lastIndexOf(';')) + 1; const s = before.slice(selStart).trim(); return s ? [{ n: s.replace(/\s+/g, ' ').slice(0, 60), line: model.getPositionAt(selStart).lineNumber + (before.slice(selStart).match(/^\s*\n/) ? 1 : 0) }] : []; } } }
    return [];
  }
  const SYM = /^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:(?:public|private|protected|static|override|final|abstract|internal|open|suspend|pub)\s+)*(?:function\*?\s+([\w$]+)|class\s+([\w$]+)|def\s+(\w+)|fun\s+(?:<[^>]*>\s*)?(?:\w+\.)?(\w+)|fn\s+(\w+)|func\s+(?:\([^)]*\)\s*)?(\w+)|interface\s+(\w+)|struct\s+(\w+)|enum\s+(\w+)|impl(?:<[^>]*>)?\s+(\w+)|(?:const|let|var)\s+([\w$]+)\s*=\s*(?:async\s*)?(?:function|\([^)]*\)\s*=>|[\w$]+\s*=>)|(?:[\w<>\[\],.?]+\s+)?([A-Za-z_$][\w$]*)\s*\([^;]*\)\s*(?:throws\s+[\w, ]+)?\{\s*$)/;
  const KW = new Set(['if', 'for', 'while', 'switch', 'catch', 'return', 'else', 'elif', 'with', 'try', 'do', 'new', 'foreach', 'using', 'lock', 'when']);
  const out = []; let limit = Infinity;
  const curLine = model.getLineContent(pos.lineNumber);
  if (curLine.trim()) limit = curLine.match(/^\s*/)[0].length + 1;
  for (let ln = pos.lineNumber; ln >= 1 && out.length < 5; ln--) {
    const l = model.getLineContent(ln); if (!l.trim()) continue;
    const ind = l.match(/^\s*/)[0].length;
    if (ind >= limit) continue;
    const m = l.match(SYM);
    if (m) { const n = m.slice(1).find(Boolean); if (n && !KW.has(n)) { out.unshift({ n, line: ln }); limit = ind; if (ind === 0) break; continue; } }
    if (ind < limit && ln !== pos.lineNumber) limit = Math.min(limit, ind + (lang === 'python' ? 0 : 1));
    if (ind === 0) break;
  }
  return out;
}
const crumbSyms = debounce(() => {
  const group = activeGroup(), next = computeSyms();
  if (JSON.stringify(next) !== JSON.stringify(group.symChain || [])) { group.symChain = next; renderGroupCrumbs(group); }
}, 120);

/* ---------- Barra de status ---------- */
function renderStatus() {
  if (!$('#vDebug').hidden && !debugSessionId) renderDebugCard(debugConfigs());
  if (olOpen) { const tb = focusedTab(); if ((tb?.kind === 'file' ? tb.p : null) !== olFor) refreshOutlineSoon(30); }
  refreshRunHint();
  document.body.classList.toggle('noproj', !P);
  $('#stProj').textContent = P ? P.name : t('st.noFolder');
  const tb = focusedTab(); const model = tb?.kind === 'file' ? docs.get(tb.p)?.model : null;
  const lang = model?.getLanguageId();
  $('#stLang').textContent = lang ? (monaco.languages.getLanguages().find((l) => l.id === lang)?.aliases?.[0] || lang) : '';
  $('#stIndent').textContent = model ? t('st.spaces', { n: model.getOptions().tabSize }) : '';
  const encDoc = tb?.kind === 'file' ? docs.get(tb.p) : null;
  $('#stEnc').textContent = encDoc?.enc || ''; $('#stEnc').title = encDoc?.enc ? t('st.encTitle') : '';
  $('#stPos').hidden = !model;
  $('#stPy').textContent = lang === 'python' ? (pyVersion || 'Python') + (P?.venv ? " ('.venv': venv)" : '') : '';
  $('#stTheme').textContent = (T[SET.theme] || T.nexcode).n;
  $('#stAi').hidden = !SET.inlineSuggest;
}
$('#stTheme').addEventListener('click', () => openPal('>' + t('cmd.themeOf', { n: '' }).replace(/\s*$/, '')));
$('#stPos').addEventListener('click', () => openPal(':'));

/* ================= Projeto ================= */
/* leituras de arquivos começadas antes (abas que voltam ao reabrir o projeto são lidas todas ao mesmo tempo) */
const prefetched = new Map();
async function openProject(root, { openMain = false } = {}) {
  let r;
  try { r = await nex.readProject(root); } catch (err) { toast(errMsg(err), 'err'); recent = recent.filter((x) => x !== root); nex.store.set({ recent }); return false; }
  await closeProjectQuiet();
  P = r; expanded.clear(); loadedSkip.clear(); sel.clear(); focusP = null;
  const ps = pstate[root];
  loadBreakpoints(ps);
  if (ps?.expanded) ps.expanded.forEach((e) => expanded.add(e)); else for (const f of P.files) if (f.dir && !f.skip && !f.p.includes('/')) expanded.add(f.p);
  for (const e of [...expanded]) { const f = P.files.find((x) => x.p === e); if (!f) expanded.delete(e); else if (f.skip) await loadSkip(e); }
  recent = [root, ...recent.filter((x) => x !== root)].slice(0, 10);
  nex.store.set({ recent, lastProject: root });
  if (SET.cloudChanges) setTimeout(() => { if (P?.root === root) ccResume(false); }, 2500);
  notesSt.project = null; notesWatchProject(root);
  nex.watchProject(root);
  setTimeout(() => { if (P?.root === root) NexIntel.loadProject().catch(() => {}); }, 400);
  if (P.config?.tema && T[P.config.tema]) applyTheme(P.config.tema);
  else if (/^vsx-/.test(P.config?.tema || '')) NexVsx.themeObject(P.config.tema).then((o) => { if (o) { T[o.id] = o; applyTheme(o.id); } }).catch(() => {});
  document.title = P.name + ' — NEXCODE';
  renderTree(); renderExtList(); renderStatus(); buildMenus(); if (sideView === 'scm') refreshScm();
  NexExts.refresh(); NexPkgs.reset();
  djData = djTables = djPackages = null; djError = ''; updateDjangoActivity(); if (sideView === 'django') refreshDjango();
  if (P.files.some((f) => /\.py$/.test(f.p))) nex.checkRuntime('python --version', 'Python 3').then((v) => { pyVersion = v.ok ? v.version.replace('Python ', '') : ''; renderStatus(); });
  // Volta como estava: abas, terminal aberto ou fechado
  restoring = true;
  prefetched.clear();
  for (const tab of [...(ps?.groups || []).flatMap((g) => g?.tabs || []), ...(ps?.tabs || [])]) {
    if (tab?.p && !prefetched.has(tab.p) && P.files.some((f) => f.p === tab.p && !f.dir && !/\.(png|jpe?g|gif|webp|ico|bmp|svg)$/i.test(f.p))) prefetched.set(tab.p, nex.read(root, tab.p).catch(() => null));
  }
  if (Array.isArray(ps?.groups) && ps.groups.length) {
    const idMap = new Map(), savedGroups = ps.groups.filter((group) => group && Array.isArray(group.tabs));
    if (savedGroups.length) {
      idMap.set(savedGroups[0].id, firstGroup.id);
      for (const saved of savedGroups.slice(1)) {
        const id = 'g' + (++groupSequence);
        idMap.set(saved.id, id); createEditorGroup(id);
      }
      const restoreNode = (node) => {
        if (!node || typeof node !== 'object') return null;
        if (node.type === 'group') return idMap.has(node.groupId) ? editorLayout.group(idMap.get(node.groupId)) : null;
        if (node.type !== 'split' || !['horizontal', 'vertical'].includes(node.axis)) return null;
        const first = restoreNode(node.first), second = restoreNode(node.second);
        if (!first) return second;
        if (!second) return first;
        return { type: 'split', id: 's' + (++splitSequence), axis: node.axis, ratio: Math.min(0.85, Math.max(0.15, Number(node.ratio) || 0.5)), first, second };
      };
      const restoredTree = restoreNode(ps.layout);
      editorLayoutTree = restoredTree || editorLayout.group(firstGroup.id);
      for (const saved of savedGroups) {
        const group = groups.get(idMap.get(saved.id)); if (!group) continue;
        for (const tab of saved.tabs) {
          if (P.files.some((file) => file.p === tab.p && !file.dir)) { await openPath(tab.p, !tab.pv || tab.pin, null, false, group.id); if (tab.pin) { const tb = group.tabs.find((x) => x.p === tab.p); if (tb) tb.pinned = true; } }
        }
        if (saved.active && group.tabs.some((tab) => tab.p === saved.active)) group.activeId = tabIdForPath(saved.active);
      }
      for (const id of idMap.values()) if (!editorLayout.groupIds(editorLayoutTree).includes(id)) {
        const extra = editorLayout.group(id);
        editorLayoutTree = editorLayoutTree ? editorLayout.splitGroup(editorLayoutTree, editorLayout.groupIds(editorLayoutTree).at(-1), id, 'horizontal', false, 's' + (++splitSequence)) : extra;
      }
      focusedGroupId = idMap.get(ps.focusedGroup) || idMap.values().next().value || firstGroup.id;
      renderEditorLayout();
      for (const group of groups.values()) renderGroup(group); // cada grupo mostra o arquivo que estava ativo nele
    }
  } else if (ps?.tabs?.length) {
    for (const tab of ps.tabs) if (P.files.some((file) => file.p === tab.p && !file.dir)) await openPath(tab.p, !tab.pv, null, false, firstGroup.id);
    if (ps.active && firstGroup.tabs.some((tab) => tab.p === ps.active)) firstGroup.activeId = tabIdForPath(ps.active);
    if (ps.split && P.files.some((file) => file.p === ps.split && !file.dir)) {
      const split = createEditorSplit(firstGroup.id, 'horizontal', false);
      if (split) await openPath(ps.split, true, null, false, split.id);
    }
    activate(firstGroup.activeId, false, firstGroup.id);
  } else if (openMain) {
    const main = mainFile(P.files.filter((file) => !file.dir).map((file) => file.p));
    if (main) await openPath(main, true, null, true, firstGroup.id); else activate(null, false, firstGroup.id);
  } else activate(firstGroup.tabs[0]?.id || null, false, firstGroup.id);
  prefetched.clear();
  if (ps?.panel) document.body.classList.remove('nopanel'); else hidePanelSilent();
  if (ps?.panelView) selectPanel(ps.panelView);
  if (ps?.side) showSide(ps.side);
  // os terminais (que demoram mais para abrir) voltam depois que o projeto já está na tela
  const termCount = ps?.panel ? Math.max(0, Math.min(ps.terms || 0, 4)) : 0;
  const projectRoot = root;
  restoring = false; saveProjectState();
  setTimeout(() => checkRecovery({ root }), 400);
  if (P.truncated) toast(t('big.truncated', { n: P.files.length.toLocaleString() }), 'info', 9000);
  renderTasks(); refreshBranch();
  Object.assign(tst, { loaded: false, files: {}, results: new Map(), out: '', last: null, err: '' }); if (sideView === 'tests') discoverTests();
  // o terminal "▶ Executar" não volta (o servidor que rodava nele já parou); os outros voltam com o mesmo tipo (PowerShell, CMD…)
  if (termCount) (async () => { for (let i = 0; i < termCount && P?.root === projectRoot; i++) await newTerminal(ps.termShells?.[i] || undefined); if (ps?.panelView && ps.panelView !== 'terminal') selectPanel(ps.panelView); })().catch((err) => console.error(err));
  return true;
}
let restoring = false;
function hidePanelSilent() { document.body.classList.add('nopanel'); }
async function closeProjectQuiet() {
  if (P) { nex.notes.unwatch(P.root).catch(() => {}); notesSt.project = null; if (notesSt.scope === 'project') notesSt.scope = 'global'; }
  if (live.role === 'host') await liveEnd();
  if (SET.cloudChanges && P) await Promise.race([ccSave(false), new Promise((r) => setTimeout(r, 8000))]);
  for (const [rel, d] of docs) if (d.dirty) await save(rel);
  for (const group of groups.values()) group.editor.setModel(null);
  // arquivos avulsos continuam abertos ao trocar ou fechar o projeto
  for (const [rel, d] of [...docs]) if (!isLoose(rel)) { d.sub?.dispose(); d.model.dispose(); docs.delete(rel); }
  NexIntel.reset();
  const preserved = [...new Map(allTabs().filter((tab) => !tab.p || isLoose(tab.p)).map((tab) => [tab.id, tab])).values()];
  for (const group of [...groups.values()]) {
    if (group !== firstGroup) { group.editor.dispose(); group.element.remove(); groups.delete(group.id); }
    else { group.tabs = []; group.activeId = null; group.previewId = null; }
  }
  firstGroup.tabs = preserved; firstGroup.activeId = preserved[0]?.id || null; firstGroup.previewId = null;
  focusedGroupId = firstGroup.id; editorLayoutTree = editorLayout.group(firstGroup.id);
  renderEditorLayout(); renderGroup(firstGroup); renderTabs();
  killAllTerms();
}
async function closeFolder() {
  saveProjectState(true);
  nex.unwatchProject();
  // fechar a pasta = na próxima vez o NEXCODE abre sem projeto (antes reabria o projeto fechado)
  store.lastProject = null; nex.store.set({ lastProject: null });
  await closeProjectQuiet(); P = null; document.title = 'NEXCODE';
  hidePanelSilent(); renderTree(); renderStatus(); activate(firstGroup.activeId, false, firstGroup.id); buildMenus(); if (sideView === 'scm') refreshScm();
  NexExts.refresh();
}
function mainFile(list) {
  const order = ['index.html', 'templates/index.html', 'src/index.js', 'src/app.ts', 'src/main.py', 'main.py', 'manage.py', 'lib/main.dart', 'src/Main.kt', 'src/Main.java', 'Program.cs', 'src/main.cpp', 'src/main.rs', 'main.go', 'index.php'];
  return order.find((p) => list.includes(p)) || list.find((p) => !p.startsWith('.') && !/\.(json|md|toml|yaml|txt|csproj|lock)$/.test(p));
}
async function openFolder() { const dir = await nex.pickFolder({ title: t('cmd.openFolder'), defaultPath: SET.base }); if (dir) openProject(dir); }
function saveProjectState(now) {
  if (!P || restoring) return;
  pstate[P.root] = {
    groups: [...groups.values()].map((group) => ({ id: group.id, tabs: group.tabs.filter((tab) => tab.p && !isLoose(tab.p)).map((tab) => ({ p: tab.p, pv: tab.id === group.previewId, pin: !!tab.pinned })), active: isLoose(activeTab(group)?.p) ? null : activeTab(group)?.p || null })),
    layout: editorLayout.serialize(editorLayoutTree), focusedGroup: focusedGroupId,
    panel: panelOpen(), panelView: selectedPanel, terms: [...terms.values()].filter((x) => !x.runner && !x.task).length, termShells: [...terms.values()].filter((x) => !x.runner && !x.task).map((x) => x.name).slice(0, 4), expanded: [...expanded], side: sideView,
    breakpoints: serializeBps(), bpsOff: bpsAllOff, watch: dbgWatch,
    at: Date.now(), langs: (P.config?.linguagens || []).slice(0, 4)
  };
  const keys = Object.keys(pstate); if (keys.length > 30) delete pstate[keys[0]];
  now ? nex.store.set({ projects: pstate }) : persistState();
}
const persistState = debounce(() => nex.store.set({ projects: pstate }), 500);

/* ================= Terminais ================= */
const SHELL_NAME = { powershell: 'PowerShell', cmd: 'Prompt de Comando', bash: 'Git Bash' };
/* ---------- Sugestões de comandos no terminal (Tab completa) ---------- */
const TS = window.NexTermSuggest;
let termHistory = Array.isArray(store.termHistory) ? store.termHistory : [];
const saveTermHistory = debounce(() => nex.store.set({ termHistory }), 1500);
let pkgScripts = { root: null, list: [] };
async function projectScripts() {
  if (!P) return [];
  if (pkgScripts.root === P.root) return pkgScripts.list;
  pkgScripts = { root: P.root, list: [] };
  if (P.files.some((f) => f.p === 'package.json')) { try { pkgScripts.list = Object.keys(JSON.parse(await nex.read(P.root, 'package.json')).scripts || {}); } catch {} }
  return pkgScripts.list;
}
/* o que está digitado na linha do cursor (null se não for um prompt ou se o cursor não estiver no fim) */
function termInput(tm) {
  if (tm.mode === 'pipe') return tm.cursor === tm.buf.length ? tm.buf : null;
  const buf = tm.xt.buffer.active; let y = buf.baseY + buf.cursorY;
  let text = buf.getLine(y)?.translateToString(true) || '';
  const cursorAtEnd = buf.cursorX >= text.replace(/\s+$/, '').length;
  if (!cursorAtEnd) return null;
  text = text.slice(0, buf.cursorX);
  while (y > 0 && buf.getLine(y)?.isWrapped) { y--; text = (buf.getLine(y)?.translateToString(true) || '') + text; }
  return TS.extractInput(text);
}
const termSuggestSoon = (tm) => { clearTimeout(tm.sugTimer); tm.sugTimer = setTimeout(() => updateTermSuggest(tm).catch(() => {}), 40); };
async function updateTermSuggest(tm) {
  if (!SET.termSuggest || terms.get(tm.id) !== tm) return hideTermSuggest(tm);
  const input = termInput(tm);
  if (input == null || !input.trim()) return hideTermSuggest(tm);
  const items = TS.suggest(input, { history: termHistory, files: P?.files || [], scripts: await projectScripts(), django: isDjango(), shell: tm.name });
  if (!items.length) return hideTermSuggest(tm);
  const same = tm.sug && tm.sug.input === input && tm.sug.items.map((x) => x.text).join('\n') === items.map((x) => x.text).join('\n');
  tm.sug = { input, items, index: same ? tm.sug.index : 0 };
  renderTermSuggest(tm);
}
function hideTermSuggest(tm) { if (!tm) return; tm.sug = null; tm.sugEl?.remove(); tm.sugEl = null; }
function renderTermSuggest(tm) {
  const screen = tm.xt.element?.querySelector('.xterm-screen'); if (!screen || !tm.sug) return;
  if (!tm.sugEl) { tm.sugEl = document.createElement('div'); tm.sugEl.className = 'tsug'; screen.appendChild(tm.sugEl); }
  const cw = screen.clientWidth / tm.xt.cols, ch = screen.clientHeight / tm.xt.rows, buf = tm.xt.buffer.active;
  const x = buf.cursorX * cw, y = buf.cursorY * ch;
  const pick = tm.sug.items[tm.sug.index], rest = pick.text.slice(tm.sug.input.length);
  const below = buf.cursorY < tm.xt.rows - Math.min(7, tm.sug.items.length + 1);
  const icon = { history: '↺', cmd: '›', script: '▶', django: 'dj', file: '·', dir: '▸' };
  tm.sugEl.innerHTML = `<span class="tsug-ghost" style="left:${x}px;top:${y}px;height:${ch}px;line-height:${ch}px;font-size:${SET.termFontSize}px;font-family:${esc(FONTS[SET.fontFamily])}">${esc(rest)}</span>`
    + (tm.sug.items.length > 1 || pick.kind !== 'history' ? `<div class="tsug-list" style="left:${Math.max(0, Math.min(x - tm.sug.input.length * cw, screen.clientWidth - 320))}px;${below ? `top:${y + ch + 2}px` : `bottom:${screen.clientHeight - y + 2}px`}">${tm.sug.items.map((it, i) => `<div class="tsug-it${i === tm.sug.index ? ' on' : ''}"><i>${icon[it.kind] || '›'}</i><span>${esc(it.text)}</span>${i === tm.sug.index ? '<kbd>Tab</kbd>' : ''}</div>`).join('')}</div>` : '');
}
/* teclas enquanto há sugestão: Tab/→ completa, ↑/↓ escolhe, Esc fecha. Enter guarda no histórico */
function termSuggestKey(tm, e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    const line = termInput(tm); if (line && line.trim()) { termHistory = TS.remember(termHistory, line); saveTermHistory(); }
    hideTermSuggest(tm); return true;
  }
  if (!tm.sug?.items.length) return true;
  const plain = !e.ctrlKey && !e.altKey && !e.metaKey;
  if (plain && (e.key === 'Tab' && !e.shiftKey || e.key === 'ArrowRight')) {
    const rest = tm.sug.items[tm.sug.index].text.slice(tm.sug.input.length);
    e.preventDefault(); hideTermSuggest(tm);
    if (rest) { tm.lastKey = Date.now(); if (tm.mode === 'pty') nex.term.write(tm.id, rest); else pipeInput(tm, rest); }
    return false;
  }
  if (plain && (e.key === 'ArrowDown' || e.key === 'ArrowUp') && tm.sug.items.length > 1) {
    e.preventDefault();
    const n = tm.sug.items.length; tm.sug.index = (tm.sug.index + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; renderTermSuggest(tm);
    return false;
  }
  if (e.key === 'Escape') { e.preventDefault(); hideTermSuggest(tm); return false; }
  if (e.ctrlKey && e.key.toLowerCase() === 'c') hideTermSuggest(tm);
  return true;
}
/* ---------- buscar no terminal (Ctrl+F) ---------- */
const findOpts = () => ({ caseSensitive: $('#tFindCase').getAttribute('aria-pressed') === 'true', decorations: { matchBackground: '#e2b93d55', activeMatchBackground: '#e2b93d', matchOverviewRuler: '#e2b93d', activeMatchColorOverviewRuler: '#f69d50' } });
function openTermFind() {
  const tm = terms.get(activeTerm); if (!tm) return;
  $('#tFind').hidden = false;
  const sel = tm.xt.getSelection(); if (sel && !sel.includes('\n')) $('#tFindQ').value = sel;
  $('#tFindQ').focus(); $('#tFindQ').select();
  if ($('#tFindQ').value) termFind(true);
}
function closeTermFind() { $('#tFind').hidden = true; for (const tm of terms.values()) tm.xt.__search?.clearDecorations(); terms.get(activeTerm)?.xt.focus(); }
function termFind(next) {
  const tm = terms.get(activeTerm), q = $('#tFindQ').value; if (!tm?.xt.__search) return;
  if (!q) { tm.xt.__search.clearDecorations(); $('#tFindN').textContent = ''; return; }
  const found = next ? tm.xt.__search.findNext(q, findOpts()) : tm.xt.__search.findPrevious(q, findOpts());
  if (!found) { $('#tFindN').textContent = t('tf.none'); $('#tFind').classList.add('miss'); } else $('#tFind').classList.remove('miss');
}
function showFindCount(r) {
  if ($('#tFind').hidden) return;
  $('#tFindN').textContent = r.resultCount ? t('tf.count', { i: r.resultIndex + 1, n: r.resultCount >= 1000 ? '1000+' : r.resultCount }) : t('tf.none');
  $('#tFind').classList.toggle('miss', !r.resultCount);
}
$('#tFindQ').addEventListener('input', () => termFind(true));
$('#tFindQ').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); termFind(!e.shiftKey); } if (e.key === 'Escape') { e.preventDefault(); closeTermFind(); } });
$('#tFindNext').addEventListener('click', () => termFind(true));
$('#tFindPrev').addEventListener('click', () => termFind(false));
$('#tFindX').addEventListener('click', closeTermFind);
$('#tFindCase').addEventListener('click', (e) => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); termFind(true); });
async function newTerminal(kind = SET.shell, cwd) {
  document.body.classList.remove('nopanel'); selectPanel('terminal');
  let el, xt, id;
  const tmRef = {};
  try {
    el = document.createElement('div'); el.className = 'xt'; $('#terms').appendChild(el);
    xt = new Terminal({ fontFamily: FONTS[SET.fontFamily], fontSize: SET.termFontSize, cursorBlink: SET.termCursorBlink, theme: termTheme(T[SET.theme] || T.nexcode), scrollback: 5000, allowTransparency: true, allowProposedApi: true });
    const fit = new FitAddon.FitAddon(); xt.loadAddon(fit); xt.open(el);
    const search = new SearchAddon.SearchAddon(); xt.loadAddon(search); xt.__search = search;
    search.onDidChangeResults((r) => { if (terms.get(activeTerm)?.xt === xt) showFindCount(r); });
    addTerminalLinks(xt);
    try {
      const initialSize = fit.proposeDimensions();
      if (initialSize?.cols > 0 && initialSize?.rows > 0) fit.fit();
    } catch (err) { console.error('Não foi possível calcular o tamanho inicial do terminal.', err); }
    xt.attachCustomKeyEventHandler((e) => {
      // Ctrl+F: buscar no terminal
      if (e.type === 'keydown' && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'f') { openTermFind(); return false; }
      if (e.type === 'keydown' && tmRef.tm && termSuggestKey(tmRef.tm, e) === false) return false;
      if (e.type !== 'keydown' || !(e.ctrlKey || e.metaKey)) return true;
      const key = e.key.toLowerCase();
      if (key === 'c' && xt.hasSelection()) {
        e.preventDefault();
        writeTermClipboard(xt.getSelection()).catch((err) => toast(errMsg(err), 'err'));
        return false;
      }
      if (key === 'v') {
        e.preventDefault();
        readTermClipboard().then((text) => { if (text) xt.paste(text); }).catch((err) => toast(errMsg(err), 'err'));
        return false;
      }
      return true;
    });
    terminalCreations++;
    let r;
    try { r = await nex.term.create({ cwd: cwd || P?.root, shell: kind, cols: xt.cols, rows: xt.rows, venv: SET.venv !== false, root: P?.root }); }
    finally { terminalCreations--; }
    id = r.id;
    const n = [...terms.values()].filter((x) => x.name === r.name).length;
    const tm = { id: r.id, xt, fit, el, name: r.name, label: r.name + (n ? ' ' + (n + 1) : ''), mode: r.mode, cols: xt.cols, rows: xt.rows, buf: '', cursor: 0, history: [], historyIndex: 0, inputPending: '' };
    tm.resize = (cols, rows) => {
      if (!Number.isInteger(cols) || cols < 2 || !Number.isInteger(rows) || rows < 1) return;
      if (tm.cols === cols && tm.rows === rows) return;
      tm.cols = cols; tm.rows = rows;
      nex.term.resize(tm.id, cols, rows);
    };
    terms.set(r.id, tm); tmRef.tm = tm;
    xt.onData((d) => { tm.lastKey = Date.now(); (tm.mode === 'pty' ? nex.term.write(tm.id, d) : pipeInput(tm, d)); termSuggestSoon(tm); });
    xt.onWriteParsed(() => { if (Date.now() - (tm.lastKey || 0) < 1500) termSuggestSoon(tm); else if (tm.sug?.items.length) hideTermSuggest(tm); });
    xt.onScroll(() => hideTermSuggest(tm));
    xt.onResize(({ cols, rows }) => tm.resize(cols, rows));
    if (pendingTermError.has(r.id)) throw new Error(pendingTermError.get(r.id));
    pendingTermError.delete(r.id);
    for (const data of pendingTermData.get(r.id) || []) xt.write(data);
    pendingTermData.delete(r.id);
    if (pendingTermExit.delete(r.id)) { removeTerm(r.id); return tm; }
    if (tm.mode === 'pipe') xt.write(`\x1b[90mNEXCODE · ${r.name} — ${r.cwd}\x1b[0m\r\n`);
    selectTerm(r.id); saveProjectState();
    requestAnimationFrame(() => {
      if (terms.get(r.id) !== tm) return;
      try { tm.fit.fit(); tm.resize(tm.xt.cols, tm.xt.rows); }
      catch (err) { console.error('Não foi possível sincronizar o tamanho inicial do terminal.', err); }
    });
    return tm;
  } catch (err) {
    if (id != null) { terms.delete(id); pendingTermData.delete(id); pendingTermExit.delete(id); pendingTermError.delete(id); nex.term.kill(id); }
    xt?.dispose(); el?.remove();
    if (!terms.size) hidePanelSilent();
    toast(errMsg(err), 'err');
    throw err;
  }
}
async function writeTermClipboard(text) {
  let electronError;
  if (typeof nex.clipboard?.writeText === 'function') {
    try { await nex.clipboard.writeText(text); return; } catch (err) { electronError = err; }
  }
  if (typeof navigator.clipboard?.writeText === 'function') { await navigator.clipboard.writeText(text); return; }
  throw electronError || new Error(t('ex.clipboardUnavailable'));
}
async function readTermClipboard() {
  let electronError;
  if (typeof nex.clipboard?.readText === 'function') {
    try { return await nex.clipboard.readText(); } catch (err) { electronError = err; }
  }
  if (typeof navigator.clipboard?.readText === 'function') return navigator.clipboard.readText();
  throw electronError || new Error(t('ex.clipboardUnavailable'));
}
/* Links no terminal (ex.: "Starting development server at http://127.0.0.1:8000/"): Ctrl+clique abre no navegador */
const TERM_URL = /\bhttps?:\/\/[^\s"'<>()\[\]{}`]+/g;
function addTerminalLinks(xt) {
  xt.registerLinkProvider({
    provideLinks(y, callback) {
      const line = xt.buffer.active.getLine(y - 1);
      if (!line) { callback(undefined); return; }
      const text = line.translateToString(true), links = [];
      for (const m of text.matchAll(TERM_URL)) {
        const url = m[0].replace(/[.,;:!?]+$/, '');
        links.push({
          text: url,
          range: { start: { x: m.index + 1, y }, end: { x: m.index + url.length, y } },
          decorations: { underline: true, pointerCursor: true },
          hover: (event) => { event.target.title = t('term.linkHint'); },
          activate: (event, link) => {
            if (!(event.ctrlKey || event.metaKey)) return;
            nex.openUrl(link, SET.browser).catch((err) => toast(errMsg(err), 'err'));
          }
        });
      }
      for (const ref of NexErrors.fileRefs(text)) {
        const rel = projectRelative(ref.file);
        if (!rel) continue;
        links.push({
          text: ref.file,
          range: { start: { x: ref.index + 1, y }, end: { x: ref.index + ref.length, y } },
          decorations: { underline: true, pointerCursor: true },
          hover: (event) => { event.target.title = t('term.fileHint'); },
          activate: (event) => { if (event.ctrlKey || event.metaKey) openPath(rel, true, ref.line).catch((err) => toast(errMsg(err), 'err')); }
        });
      }
      callback(links.length ? links : undefined);
    }
  });
}
/* caminho que aparece no terminal → caminho dentro do projeto (ou null se não for um arquivo do projeto) */
function projectRelative(file) {
  if (!P || !file) return null;
  const norm = (value) => value.replace(/\\\\/g, '\\').replace(/\\/g, '/');
  let candidate = norm(String(file).trim());
  const root = norm(P.root).replace(/\/+$/, '');
  const same = (a, b) => (WIN ? a.toLowerCase() === b.toLowerCase() : a === b);
  if (/^([A-Za-z]:)?\//.test(candidate)) {
    if (!same(candidate.slice(0, root.length + 1), root + '/')) return null;
    candidate = candidate.slice(root.length + 1);
  }
  candidate = candidate.replace(/^\.\//, '');
  const hit = P.files.find((f) => !f.dir && same(f.p, candidate));
  return hit ? hit.p : null;
}

/* ================= Erros do terminal =================
   A saída de cada terminal é analisada quando para de chegar texto: erros de Python, Django e Node viram itens
   no painel Problemas, com explicação no idioma do NEXCODE e correção com um clique quando for um comando. */
let terminalProblems = [];
function feedTerminalErrors(tm, data) {
  tm.errText = ((tm.errText || '') + data).slice(-40000);
  clearTimeout(tm.errTimer);
  tm.errTimer = setTimeout(() => {
    const text = tm.errText; tm.errText = '';
    const found = NexErrors.parse(text);
    if (!found.length) return;
    let added = null;
    for (const err of found) {
      const sig = `${err.key}|${err.message}|${err.file}|${err.line}`;
      terminalProblems = terminalProblems.filter((item) => item.sig !== sig);
      const item = { sig, err, rel: projectRelative(err.file), term: tm.id, at: Date.now() };
      terminalProblems.unshift(item); added = item;
    }
    terminalProblems = terminalProblems.slice(0, 50);
    renderProblems();
    if (added && SET.terminalErrors !== false) {
      const info = NexErrors.explain(added.err, SET.lang || 'pt');
      toast(t('err.found', { t: info.title }), added.err.severity === 'warning' ? 'info' : 'err', 6000);
    }
  }, 400);
}
function quickFixCommand(fix) {
  if (!fix) return null;
  const py = `${WIN ? '& ' : ''}${venvPy()}`;
  if (fix.type === 'pip') return `${py} -m pip install ${fix.pkg}`;
  if (fix.type === 'npm') return `npm install ${fix.pkg}`;
  if (fix.type === 'migrate') return `${py} manage.py migrate`;
  return null;
}
async function runQuickFix(fix) {
  if (fix?.type === 'ports') { showPanel(); selectPanel('ports'); refreshPorts(); return; }
  const cmd = quickFixCommand(fix);
  if (!cmd || !P) return;
  // terminal novo: o terminal do erro pode estar ocupado com um servidor rodando
  const tm = await newTerminal();
  logOutput('runtime', t('out.running', { c: cmd }) + '\n');
  if (tm.mode === 'pipe') tm.xt.write(cmd + '\r\n');
  nex.term.write(tm.id, cmd + '\r');
}
function pipeInput(tm, d) {
  // Redesenha só a linha digitada (a partir do início do texto, sem apagar o prompt do shell).
  // screenCursor = posição em que o cursor do terminal está agora, contada do início do texto digitado.
  const redraw = (previousLength, screenCursor) => {
    const pad = Math.max(0, previousLength - tm.buf.length);
    let out = screenCursor > 0 ? `\x1b[${screenCursor}D` : '';
    out += tm.buf + ' '.repeat(pad);
    const back = tm.buf.length + pad - tm.cursor;
    if (back > 0) out += `\x1b[${back}D`;
    tm.xt.write(out);
  };
  tm.inputPending += d;
  while (tm.inputPending) {
    if (tm.inputPending === '\x1b') break;
    if (tm.inputPending.startsWith('\x1b[')) {
      const end = tm.inputPending.slice(2).search(/[A-Za-z~]/);
      if (end < 0) break;
      const key = tm.inputPending.slice(0, end + 3);
      tm.inputPending = tm.inputPending.slice(end + 3);
      if (key === '\x1b[A' || key === '\x1b[B') {
        const previousLength = tm.buf.length, screenCursor = tm.cursor;
        if (key === '\x1b[A' && tm.historyIndex > 0) tm.historyIndex--;
        if (key === '\x1b[B' && tm.historyIndex < tm.history.length) tm.historyIndex++;
        tm.buf = tm.history[tm.historyIndex] || '';
        tm.cursor = tm.buf.length;
        redraw(previousLength, screenCursor);
      } else if (key === '\x1b[D' && tm.cursor > 0) {
        tm.cursor--; tm.xt.write('\x1b[D');
      } else if (key === '\x1b[C' && tm.cursor < tm.buf.length) {
        tm.cursor++; tm.xt.write('\x1b[C');
      } else if (key === '\x1b[H' || key === '\x1b[1~') {
        if (tm.cursor > 0) tm.xt.write(`\x1b[${tm.cursor}D`); // \x1b[0D moveria uma coluna
        tm.cursor = 0;
      } else if (key === '\x1b[F' || key === '\x1b[4~') {
        if (tm.buf.length > tm.cursor) tm.xt.write(`\x1b[${tm.buf.length - tm.cursor}C`);
        tm.cursor = tm.buf.length;
      } else if (key === '\x1b[3~' && tm.cursor < tm.buf.length) {
        const previousLength = tm.buf.length;
        tm.buf = tm.buf.slice(0, tm.cursor) + tm.buf.slice(tm.cursor + 1);
        redraw(previousLength, tm.cursor);
      }
      continue;
    }
    const ch = tm.inputPending[0];
    tm.inputPending = tm.inputPending.slice(1);
    if (ch === '\x1b') continue;
    if (ch === '\r' || ch === '\n') {
      tm.xt.write('\r\n');
      if (tm.buf && tm.history.at(-1) !== tm.buf) tm.history.push(tm.buf);
      tm.historyIndex = tm.history.length;
      nex.term.write(tm.id, tm.buf + '\r');
      tm.buf = ''; tm.cursor = 0;
    } else if (ch === '\x7f' || ch === '\b') {
      if (tm.cursor > 0) {
        const previousLength = tm.buf.length;
        tm.buf = tm.buf.slice(0, tm.cursor - 1) + tm.buf.slice(tm.cursor);
        tm.cursor--; redraw(previousLength, tm.cursor + 1);
      }
    } else if (ch === '\x03') {
      nex.term.write(tm.id, '\x03'); tm.buf = ''; tm.cursor = 0; tm.historyIndex = tm.history.length;
      tm.xt.write('\r\n');
    } else if (ch >= ' ') {
      tm.buf = tm.buf.slice(0, tm.cursor) + ch + tm.buf.slice(tm.cursor);
      tm.cursor++; tm.xt.write(ch);
      if (tm.cursor < tm.buf.length) redraw(tm.buf.length, tm.cursor);
    }
  }
}
nex.term.onData((id, data) => {
  const tm = terms.get(id);
  if (tm) { tm.xt.write(data); feedTerminalErrors(tm, data); if (tm.urlWatch) watchRunUrl(tm, data); }
  else if (terminalCreations) pendingTermData.set(id, [...(pendingTermData.get(id) || []), data]);
});
nex.term.onExit((id) => {
  if (terms.has(id)) { stopTermServers(terms.get(id)); removeTerm(id); }
  else if (terminalCreations) pendingTermExit.add(id);
});
nex.term.onError((id, message) => {
  if (terms.has(id)) { removeTerm(id); toast(errMsg(message), 'err'); }
  else if (terminalCreations) pendingTermError.set(id, message);
});
function selectTerm(id) { activeTerm = id; for (const tm of terms.values()) tm.el.hidden = tm.id !== id; renderTermList(); fitTerm(); terms.get(id)?.xt.focus(); }
function removeTerm(id) {
  const tm = terms.get(id); if (!tm) return;
  tm.xt.dispose(); tm.el.remove(); terms.delete(id);
  pendingTermData.delete(id); pendingTermExit.delete(id); pendingTermError.delete(id);
  if (activeTerm === id) { const next = [...terms.keys()].pop(); if (next) selectTerm(next); else { activeTerm = null; renderTermList(); if (selectedPanel === 'terminal') hidePanelSilent(); } } else renderTermList();
  saveProjectState();
}
/* servidores ligados a partir de um terminal (Django pelo play, site estático) desligam quando esse terminal fecha */
function stopTermServers(tm) {
  if (tm?.servers?.has('proxy')) djangoUrl = null;
  if (tm?.servers?.size) nex.device.close();
  for (const kind of tm?.servers || []) nex.stopServer(kind).catch(() => {});
  tm?.servers?.clear();
}
function killTerm(id) { if (id == null) return; stopTermServers(terms.get(id)); nex.term.kill(id); removeTerm(id); }
function killAllTerms() { for (const id of [...terms.keys()]) { stopTermServers(terms.get(id)); nex.term.kill(id); const tm = terms.get(id); tm.xt.dispose(); tm.el.remove(); terms.delete(id); } activeTerm = null; renderTermList(); }
const TICON = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 4l4 4-4 4M8 12h5"/></svg>';
function renderTermList() {
  const l = $('#tlist'); l.hidden = terms.size < 2;
  l.innerHTML = [...terms.values()].map((tm) => `<button class="${tm.id === activeTerm ? 'on' : ''}" data-t="${tm.id}" title="${esc(SHELL_NAME[tm.name] || tm.name)}">${TICON}<span>${esc(tm.label)}</span><i data-k="${tm.id}" title="${esc(t('cmd.killTerm'))}">×</i></button>`).join('');
}
$('#tlist').addEventListener('click', (e) => { const k = e.target.closest('[data-k]'); if (k) { killTerm(+k.dataset.k); return; } const b = e.target.closest('[data-t]'); if (b) selectTerm(+b.dataset.t); });
const fitTerm = debounce(() => {
  const tm = terms.get(activeTerm);
  if (!tm || tm.el.hidden || !tm.el.isConnected) return;
  const { width, height } = tm.el.getBoundingClientRect();
  if (width < 2 || height < 2) return;
  try { tm.fit.fit(); tm.resize(tm.xt.cols, tm.xt.rows); }
  catch (err) { console.error('Não foi possível ajustar o tamanho do terminal.', err); }
}, 25);
const termResizeObserver = new ResizeObserver(fitTerm);
for (const el of [$('#terms'), $('#panel'), $('#work')]) termResizeObserver.observe(el);
window.addEventListener('resize', fitTerm);
$('#tNew').addEventListener('click', () => newTerminal());
$('#tKill').addEventListener('click', () => killTerm(activeTerm));
$('#tNewMenu').addEventListener('click', (e) => showMenu(shellItems(), e.currentTarget));
const shellItems = () => Object.entries(SHELL_NAME).filter(([k]) => WIN || k === 'bash').map(([k, n]) => ({ t: n, run: () => newTerminal(k) }));
const ensureTerm = async () => { showPanel(); selectPanel('terminal'); return terms.get(activeTerm) || newTerminal(); };

/* ================= Executar ================= */
const isDjango = () => P && (P.config?.linguagens?.includes('django') || P.files.some((f) => f.p === 'manage.py'));
const venvPy = () => { const v = typeof P?.venv === 'string' ? P.venv : P?.venv ? '.venv' : ''; return v ? (WIN ? v + '\\Scripts\\python.exe' : v + '/bin/python') : 'python'; };
/* servidor do site estático; devolve o endereço da página (o terminal que mostra o aviso desliga o servidor ao fechar) */
async function startStaticSite(page) {
  const port = await nex.startServer(P.root, SET.port);
  const url = `http://127.0.0.1:${port}/${page.split('/').map(encodeURIComponent).join('/')}`;
  const tm = [...terms.values()].find((x) => x.servers?.has('static'));
  if (!tm) {
    logOutput('runtime', t('out.previewStarted', { u: url }) + '\n');
    const term = await ensureTerm();
    (term.servers ||= new Set()).add('static');
    term.xt.write(`\r\n\x1b[36m● ${t('term.site', { u: url })}\x1b[0m \x1b[90m${t('term.reload')}\x1b[0m\r\n`);
  }
  return url;
}
async function openSite(page) {
  try {
    const url = await startStaticSite(page);
    await nex.openUrl(url, SET.browser);
    toast(t('t.opening', { u: url }), 'info');
  } catch (err) { logOutput('runtime', `${errMsg(err)}\n`); toast(t('t.siteFail', { e: errMsg(err) }), 'err'); }
}
/* Django pelo NEXCODE: roda o runserver e o atalho com atualização automática. Se já está rodando, só devolve o endereço. */
let djangoUrl = null;
async function startDjango() {
  const running = [...terms.values()].find((x) => x.servers?.has('proxy'));
  if (running && djangoUrl) return { url: djangoUrl, started: false };
  const tm = await ensureTerm();
  const cmd = `${WIN && tm.name === 'powershell' ? '& ' : ''}${venvPy()} manage.py runserver`;
  logOutput('runtime', t('out.running', { c: cmd }) + '\n');
  if (tm.mode === 'pipe') tm.xt.write(cmd + '\r\n');
  nex.term.write(tm.id, cmd + '\r');
  // o navegador abre pelo proxy do NEXCODE, que repassa para o Django (8000) e recarrega a página a cada alteração
  let url = 'http://127.0.0.1:8000/';
  try {
    const port = await nex.startProxy(P.root, 8000, SET.port);
    (tm.servers ||= new Set()).add('proxy');
    url = `http://127.0.0.1:${port}/`;
    djangoUrl = url;
    setTimeout(() => tm.xt.write(`\r\n\x1b[36m● ${t('term.liveDjango', { u: url })}\x1b[0m \x1b[90m${t('term.reload')}\x1b[0m\r\n`), 2500);
  } catch (err) { logOutput('runtime', `${errMsg(err)}\n`); }
  return { url, started: true };
}
const isSiteFile = (rel) => !!rel && (/\.(html?|css|scss|js)$/i.test(rel) || (isDjango() && /\.py$/i.test(rel)));
/* ---------- o que o ▶ executa (analisa o projeto) ---------- */
let runPlanCache = null, runPlanKey = '';
async function runPlan() {
  if (!P) return null;
  const tb = focusedTab(), rel = tb?.kind === 'file' && !isLoose(tb.p) ? tb.p : null;
  const key = [P.root, P.files.length, rel, JSON.stringify(P.config?.executar || null), P.venv].join('|');
  if (runPlanCache && runPlanKey === key) return runPlanCache;
  const hasNodeModules = P.files.some((f) => f.p === 'package.json') ? await nex.isDir(P.root + '/node_modules').catch(() => true) : true;
  const plan = await NexRunPlan.analyze({
    files: P.files, read: (r) => nex.read(P.root, r), venv: !!P.venv, win: WIN, hasNodeModules,
    activeRel: rel, activeText: rel ? docs.get(rel)?.model.getValue() : '', saved: P.config?.executar || null,
    runnable: (e) => !!RUN[e] || e === 'html' || e === 'htm', fileCmd: (r) => fileRunCmd(r, 'powershell')
  });
  runPlanCache = plan; runPlanKey = key;
  return plan;
}
const planTarget = (plan) => (plan?.pick.id === 'custom' ? { id: 'custom', kind: 'cmd', label: t('run.custom'), detail: P.config.executar.cmd, cmd: P.config.executar.cmd, open: 'detect' } : plan?.targets.find((x) => x.id === plan.pick.id) || null);
function fileRunCmd(rel, shell) {
  const e = extOf(rel), fn = RUN[e]; if (!fn) return '';
  const f = WIN ? rel.replace(/\//g, '\\') : rel;
  const cmd = fn(f, shell === 'powershell' ? ';' : '&&', shell);
  return e === 'py' && P?.venv ? cmd.replace(/^python\b/, venvPy()) : cmd;
}
/* ---------- tarefas: comandos favoritos do projeto (salvos em .nexcode/projeto.json) ---------- */
let tkOpen = !!SET.tasksOpen;
const projTasks = () => (Array.isArray(P?.config?.tarefas) ? P.config.tarefas.filter((x) => x && x.nome && x.cmd) : []);
async function saveTasks(list) {
  if (!P) return;
  const config = { ...(P.config || {}) };
  if (list.length) config.tarefas = list; else delete config.tarefas;
  P.config = config;
  await nex.write(P.root, '.nexcode/projeto.json', JSON.stringify(config, null, 2) + '\n').catch((err) => toast(errMsg(err), 'err'));
  renderTasks();
}
let tkSugg = [];
async function renderTasks() {
  const box = $('#tk'); if (!box) return;
  box.hidden = !P; box.classList.toggle('open', tkOpen);
  $('#tkHead').setAttribute('aria-expanded', tkOpen); $('#tkBody').hidden = !tkOpen;
  const saved = projTasks();
  $('#tkCount').textContent = saved.length ? String(saved.length) : '';
  if (!tkOpen || !P) return;
  const plan = await runPlan().catch(() => null);
  tkSugg = (plan?.targets || []).map((x) => ({ nome: x.label, cmd: x.cmd || x.detail })).filter((x) => x.cmd && !/^python\s+\S+\.py$|\.(html?)$/.test(x.cmd) && !saved.some((s) => s.cmd === x.cmd)).slice(0, 8);
  const row = (x, i, sugg) => `<div class="tk-row"><button class="tk-run" data-tk-run="${sugg ? 's' : 't'}${i}" title="${esc(t('tk.run'))}" aria-label="${esc(t('tk.run'))}: ${esc(x.nome)}"><svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 1l7 4-7 4z" fill="currentColor"/></svg></button><span class="tk-n"><b>${esc(x.nome)}</b><small>${esc(x.cmd)}</small></span>${sugg ? `<button class="ib" data-tk-keep="${i}" title="${esc(t('tk.keep'))}" aria-label="${esc(t('tk.keep'))}">☆</button>` : `<button class="ib" data-tk-edit="${i}" title="${esc(t('tk.edit'))}" aria-label="${esc(t('tk.edit'))}">✎</button><button class="ib" data-tk-del="${i}" title="${esc(t('tk.del'))}" aria-label="${esc(t('tk.del'))}">×</button>`}</div>`;
  $('#tkBody').innerHTML = (saved.length ? saved.map((x, i) => row(x, i, false)).join('') : `<p class="tk-empty">${esc(t('tk.empty'))}</p>`)
    + `<button class="tk-add" data-tk-add>+ ${esc(t('tk.add'))}</button>`
    + (tkSugg.length ? `<div class="tk-sub">${esc(t('tk.sugg'))}</div>` + tkSugg.map((x, i) => row(x, i, true)).join('') : '');
}
async function runTask(task) {
  if (!P) return;
  let tm = [...terms.values()].find((x) => x.task === task.nome);
  if (!tm) { tm = await newTerminal(); tm.task = task.nome; tm.label = '⚙ ' + task.nome; renderTermList(); }
  else { nex.term.write(tm.id, '\x03'); await new Promise((r) => setTimeout(r, 300)); }
  showPanel(); selectPanel('terminal'); selectTerm(tm.id);
  if (tm.mode === 'pipe') tm.xt.write(task.cmd + '\r\n');
  nex.term.write(tm.id, task.cmd + '\r'); tm.xt.focus();
}
async function editTask(i) {
  const list = projTasks(), cur = i == null ? { nome: '', cmd: '' } : list[i];
  const cmd = await askText(t('tk.cmdT'), 'npm run build', cur.cmd); if (!cmd) return;
  const nome = await askText(t('tk.nameT'), t('tk.namePh'), cur.nome || cmd.split(/\s+/).slice(-1)[0]); if (!nome) return;
  if (i == null) list.push({ nome, cmd }); else list[i] = { nome, cmd };
  await saveTasks(list);
}
function openTaskMenu() {
  if (!P) { toast(t('t.noProject'), 'info'); return; }
  const list = projTasks();
  const items = list.length ? list.map((x) => ({ t: x.nome + '  —  ' + x.cmd, run: () => runTask(x) })) : [{ t: t('tk.empty'), dis: true }];
  items.push('-', { t: t('tk.add') + '…', run: () => editTask(null) });
  showMenu(items, { x: Math.round(innerWidth / 2 - 160), y: 70 });
}
$('#tkHead')?.addEventListener('click', () => { tkOpen = !tkOpen; SET.tasksOpen = tkOpen; saveSettings(); renderTasks(); });
$('#tkBody')?.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const list = projTasks();
  if (b.dataset.tkRun) { const k = b.dataset.tkRun, i = +k.slice(1); const task = k[0] === 's' ? tkSugg[i] : list[i]; if (task) runTask(task); return; }
  if (b.dataset.tkKeep != null) { const x = tkSugg[+b.dataset.tkKeep]; if (x) await saveTasks([...list, x]); return; }
  if (b.dataset.tkEdit != null) { await editTask(+b.dataset.tkEdit); return; }
  if (b.dataset.tkDel != null) { list.splice(+b.dataset.tkDel, 1); await saveTasks(list); return; }
  if (b.hasAttribute('data-tk-add')) await editTask(null);
});
/* atualiza a dica do ▶ e o item da barra de status ("▶ npm run dev") */
const refreshRunHint = debounce(async () => {
  const plan = await runPlan().catch(() => null), tg = planTarget(plan);
  const label = tg ? t('run.hint', { w: tg.detail || tg.label }) : t('cmd.run');
  for (const g of groups.values()) { const b = g.actions?.querySelector('[data-group-action="run"]'); if (b) b.title = label + ' (F5)'; }
  const st = $('#stRun');
  st.hidden = !tg; st.textContent = tg ? '▶ ' + (tg.detail || tg.label) : ''; st.title = tg ? t('run.stTitle') : '';
}, 120);
async function run() {
  const tb = focusedTab(); const rel = tb?.kind === 'file' ? tb.p : null; const ext = rel ? extOf(rel) : '';
  if (rel && isLoose(rel)) return runLoose(rel, ext);
  if (!P) { toast(t('t.noProject'), 'info'); return; }
  if (SET.saveBeforeRun) await saveAll();
  const plan = await runPlan(), tg = planTarget(plan);
  if (!tg) { toast(rel ? t('t.cantRun', { e: ext }) : t('run.nothing'), 'info'); return; }
  return runTarget(tg);
}
async function runTarget(tg) {
  if (tg.kind === 'django') {
    const { url, started } = await startDjango();
    setTimeout(() => nex.openUrl(url, SET.browser).catch(() => {}), started ? 3000 : 0);
    toast(t('t.opening', { u: url }), 'info');
    return;
  }
  if (tg.kind === 'site') return openSite(tg.page);
  if (tg.kind === 'file') {
    const tm = await ensureTerm();
    const rel = focusedTab()?.p, cmd = fileRunCmd(rel, tm.name);
    logOutput('runtime', t('out.runningFile', { f: rel, c: cmd }) + '\n');
    if (SET.clearOnRun) tm.xt.clear();
    if (tm.mode === 'pipe') tm.xt.write(cmd + '\r\n');
    nex.term.write(tm.id, cmd + '\r'); tm.xt.focus();
    return;
  }
  // comando do projeto (npm run dev, flask, uvicorn, go run…): terminal próprio do ▶, reiniciado a cada ▶
  await runInRunTerminal(tg.cmd, tg.open === 'detect');
  if (tg.kind === 'php') setTimeout(() => { nex.openUrl(tg.url, SET.browser).catch(() => {}); toast(t('t.opening', { u: tg.url }), 'info'); }, 1500);
}
async function runInRunTerminal(cmd, detectUrl) {
  let tm = [...terms.values()].find((x) => x.runner);
  const fresh = !tm;
  if (fresh) { tm = await newTerminal(); tm.runner = true; tm.label = '▶ ' + t('run.term'); renderTermList(); }
  else { nex.term.write(tm.id, '\x03'); await new Promise((r) => setTimeout(r, 350)); }
  showPanel(); selectPanel('terminal'); selectTerm(tm.id);
  const ps = (x) => (WIN && x.name === 'powershell' && /^(\.venv[\\/]|[A-Za-z]:\\)/.test(cmd) ? '& ' : '');
  if (SET.clearOnRun) tm.xt.clear();
  const line = ps(tm) + cmd;
  logOutput('runtime', t('out.running', { c: line }) + '\n');
  if (tm.mode === 'pipe') tm.xt.write(line + '\r\n');
  nex.term.write(tm.id, line + '\r'); tm.xt.focus();
  tm.urlWatch = detectUrl ? { until: Date.now() + 120000, tail: '' } : null;
}
/* o servidor escreveu o endereço no terminal (Vite, Next, Flask, uvicorn…): abre o navegador uma vez */
function watchRunUrl(tm, data) {
  const w = tm.urlWatch;
  if (Date.now() > w.until) { tm.urlWatch = null; return; }
  w.tail = (w.tail + data).slice(-2000);
  const url = NexRunPlan.findUrl(w.tail);
  if (!url) return;
  tm.urlWatch = null;
  if (SET.runOpenBrowser === false) return;
  nex.openUrl(url, SET.browser).catch(() => {});
  toast(t('t.opening', { u: url }), 'info');
}
/* escolher o que o ▶ executa neste projeto (fica salvo em .nexcode/projeto.json) */
async function saveRunChoice(value) {
  if (!P) return;
  const config = { ...(P.config || {}) };
  if (value) config.executar = value; else delete config.executar;
  P.config = config; runPlanCache = null;
  await nex.write(P.root, '.nexcode/projeto.json', JSON.stringify(config, null, 2) + '\n').catch((err) => toast(errMsg(err), 'err'));
  refreshRunHint();
}
$('#stRun').addEventListener('click', (e) => openRunMenu(e.currentTarget));
$('#stGitBr').addEventListener('click', (e) => openBranchMenu(e.currentTarget));
async function openRunMenu(anchor) {
  const plan = await runPlan(); if (!plan) return;
  const cur = plan.pick, saved = P.config?.executar;
  const items = [{ head: t('run.menuHead') }];
  for (const tg of plan.targets) items.push({ t: `${tg.file ? t('run.thisFile') + ': ' : ''}${tg.label} — ${tg.detail}`, check: cur.id === tg.id, run: () => saveRunChoice({ id: tg.id }).then(() => runTarget(tg)) });
  if (saved?.cmd) items.push({ t: `${t('run.custom')} — ${saved.cmd}`, check: cur.id === 'custom', run: () => runTarget(planTarget(plan)) });
  if (!plan.targets.length && !saved?.cmd) items.push({ t: t('run.nothing'), dis: true, run: () => {} });
  items.push('-');
  items.push({ t: t('run.customNew'), run: async () => { const v = await askText(t('run.customAsk'), WIN ? 'npm run dev' : 'npm run dev'); if (v) { await saveRunChoice({ cmd: v }); runInRunTerminal(v, true); } } });
  items.push({ t: t('run.auto'), check: !saved, run: () => saveRunChoice(null) });
  showMenu(items, anchor);
}
/* arquivo avulso: roda pelo caminho completo (sem servidor de site, que precisa da pasta do projeto) */
async function runLoose(file, ext) {
  if (['html', 'htm', 'css'].includes(ext)) { toast(t('loose.siteNeedsFolder'), 'info'); return; }
  const fn = RUN[ext]; if (!fn) { toast(t('t.cantRun', { e: ext }), 'info'); return; }
  await save(file);
  const tm = await ensureTerm();
  const cmd = fn('"' + file + '"', tm.name === 'powershell' ? ';' : '&&', tm.name);
  logOutput('runtime', t('out.runningFile', { f: file, c: cmd }) + '\n');
  if (SET.clearOnRun) tm.xt.clear();
  if (tm.mode === 'pipe') tm.xt.write(cmd + '\r\n');
  nex.term.write(tm.id, cmd + '\r'); tm.xt.focus();
}
const stop = () => {
  if (activeTerm == null) return;
  logOutput('runtime', t('out.interrupted') + '\n');
  nex.term.write(activeTerm, '\x03');
};
async function runCustom(c) {
  if (!c.cmd) return;
  const tb = focusedTab();
  const vars = { file: tb?.p && P ? absOf(tb.p) : '', fileName: tb?.p ? baseName(tb.p) : '', fileDir: tb?.p && P ? absOf(parentOf(tb.p)) : P?.root || '', project: P?.root || '' };
  const cmd = c.cmd.replace(/\$\{(\w+)\}/g, (m, k) => vars[k] ?? m);
  logOutput('runtime', t('out.customCmd', { c: cmd }) + '\n');
  const tm = await ensureTerm(); if (tm.mode === 'pipe') tm.xt.write(cmd + '\r\n'); nex.term.write(tm.id, cmd + '\r'); tm.xt.focus();
}

/* ================= Barra lateral ================= */
let searchScope = '';
function showSide(v) {
  sideView = v; document.body.classList.remove('noside');
  $$('.act [data-v]').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
  $('#vFiles').hidden = v !== 'files'; $('#vSearch').hidden = v !== 'search'; $('#vExt').hidden = v !== 'ext'; $('#vScm').hidden = v !== 'scm'; $('#vDjango').hidden = v !== 'django'; $('#vAi').hidden = v !== 'ai'; $('#vDebug').hidden = v !== 'debug'; $('#vTests').hidden = v !== 'tests'; $('#vDbs').hidden = v !== 'dbs'; $('#vLive').hidden = v !== 'live'; $('#vNotes').hidden = v !== 'notes';
  requestAnimationFrame(() => { layoutEditors(); fitTerm(); });
  if (v === 'search') setTimeout(() => $('#sIn').focus(), 20);
  if (v === 'scm') refreshScm();
  if (v === 'django') refreshDjango();
  if (v === 'debug') renderDebugView();
  if (v === 'dbs') refreshDbs();
  if (v === 'live') renderLive();
  if (v === 'notes') renderNotesPanel();
  if (v === 'tests') { if (!tst.loaded || tst.root !== P?.root) discoverTests(); else renderTests(); }
  if (v === 'ai') { NexAI.render(); setTimeout(() => $('#aiInput')?.focus(), 30); }
  saveProjectState();
}
function findIn(dir) { searchScope = dir; showSide('search'); $('#sIn').placeholder = t('srch.ph') + (dir ? ` — ${dir}/` : ''); doSearch(); }
$$('.act [data-v]').forEach((b) => b.addEventListener('click', () => { if (b.classList.contains('on') && !document.body.classList.contains('noside')) toggleSide(); else showSide(b.dataset.v); }));
/* ---------- Otimizar imagens (WebP / menor tamanho), direto no explorador ---------- */
const OPT_IMG = /\.(png|jpe?g|webp|bmp)$/i;
function imagesIn(paths) {
  const out = new Set();
  for (const p of paths) {
    if (isDir(p)) for (const f of P.files) { if (!f.dir && f.p.startsWith(p + '/') && OPT_IMG.test(f.p)) out.add(f.p); }
    else if (OPT_IMG.test(p)) out.add(p);
  }
  return [...out].sort();
}
const fmtSize = (n) => n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
const imgOpt = { list: [], fmt: 'webp', maxW: 1920, busy: false };
function openImageOptimizer(paths) {
  imgOpt.list = imagesIn(paths); if (!imgOpt.list.length) return;
  $('#imgWhat').textContent = imgOpt.list.length === 1 ? imgOpt.list[0] : t('img.many', { n: imgOpt.list.length });
  $('#imgOpts').hidden = false; $('#imgRes').hidden = true; $('#imgRes').innerHTML = ''; $('#imgGo').hidden = false; $('#imgGo').disabled = false;
  $('#imgNo').textContent = t('cancel'); $('#imgHint').textContent = t('img.hint');
  syncImgOpts(); $('#imgDlg').hidden = false; $('#imgGo').focus();
}
function syncImgOpts() {
  pressSeg('#imgFmt', imgOpt.fmt); pressSeg('#imgW', String(imgOpt.maxW));
  $('#imgRefs').closest('label').hidden = imgOpt.fmt !== 'webp'; $('#imgTrash').closest('label').hidden = imgOpt.fmt !== 'webp';
  $('#imgQv').textContent = $('#imgQ').value;
}
async function encodeImage(rel, { fmt, maxW, quality }) {
  const url = await imgUrl(rel);
  const img = new Image(); img.src = url; await img.decode();
  const k = maxW && img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
  const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d'); ctx.imageSmoothingQuality = 'high';
  const ext = extOf(rel).toLowerCase();
  const type = fmt === 'webp' || ext === 'webp' ? 'image/webp' : ext === 'png' ? 'image/png' : 'image/jpeg';
  if (type === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); }
  ctx.drawImage(img, 0, 0, w, h);
  const blob = await new Promise((res) => canvas.toBlob(res, type, quality));
  if (!blob) throw new Error(t('img.fail'));
  const b64 = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.readAsDataURL(blob); });
  return { b64, size: blob.size, w, h, resized: k < 1, type };
}
async function runImageOptimizer() {
  if (imgOpt.busy || !P) return;
  imgOpt.busy = true; $('#imgGo').disabled = true; $('#imgOpts').hidden = true;
  const res = $('#imgRes'); res.hidden = false;
  res.innerHTML = imgOpt.list.map((p) => `<li data-img="${esc(p)}"><span class="ir-name">${fileIcon(p)}${esc(p)}</span><span class="ir-st">…</span></li>`).join('');
  const quality = +$('#imgQ').value / 100, refs = $('#imgRefs').checked, trash = $('#imgTrash').checked;
  let before = 0, after = 0, done = 0;
  const renames = [];
  for (const rel of imgOpt.list) {
    const li = res.querySelector(`[data-img="${CSS.escape(rel)}"] .ir-st`);
    try {
      const orig = await nex.fileSize(P.root, rel);
      const enc = await encodeImage(rel, { fmt: imgOpt.fmt, maxW: imgOpt.maxW, quality });
      let target = rel;
      if (enc.type === 'image/webp' && extOf(rel).toLowerCase() !== 'webp') {
        target = rel.replace(/\.[^./]+$/, '.webp');
        if (P.files.some((f) => f.p === target)) target = rel.replace(/\.[^./]+$/, '-otimizada.webp');
      }
      if (target === rel && enc.size >= orig) { li.textContent = t('img.already', { s: fmtSize(orig) }); li.className = 'ir-st same'; before += orig; after += orig; continue; }
      await nex.writeBytes(P.root, target, enc.b64);
      if (target !== rel) { renames.push([rel, target]); if (trash) await nex.trash(P.root, rel).catch(() => {}); }
      before += orig; after += enc.size; done++;
      li.innerHTML = `${esc(fmtSize(orig))} → <b>${esc(fmtSize(enc.size))}</b> <em>−${Math.max(0, Math.round((1 - enc.size / orig) * 100))}%</em>${target !== rel ? ` <span class="mute">${esc(baseName(target))}</span>` : ''}${enc.resized ? ` <span class="mute">${enc.w}×${enc.h}</span>` : ''}`;
      li.className = 'ir-st ok';
    } catch (err) { li.textContent = errMsg(err); li.className = 'ir-st err'; }
  }
  // atualiza o nome das imagens no código (foto.jpg → foto.webp)
  let refCount = 0;
  if (refs && renames.length) {
    const textFiles = P.files.filter((f) => !f.dir && /\.(html?|css|scss|js|jsx|ts|tsx|vue|php|py|md|json)$/i.test(f.p));
    for (const f of textFiles) {
      const d = docs.get(f.p);
      let text; try { text = d ? d.model.getValue() : await nex.read(P.root, f.p); } catch { continue; }
      let next = text;
      for (const [from, to] of renames) next = next.split(baseName(from)).join(baseName(to));
      if (next === text) continue;
      refCount++;
      await nex.history.add(P.root, f.p, text, 'image').catch(() => {});
      if (d) { d.model.pushEditOperations([], [{ range: d.model.getFullModelRange(), text: next }], () => null); await save(f.p); }
      else await nex.write(P.root, f.p, next);
    }
  }
  await refreshFiles();
  $('#imgHint').textContent = t('img.done', { n: done, b: fmtSize(before), a: fmtSize(after), p: before ? Math.round((1 - after / before) * 100) : 0 }) + (refCount ? ' ' + t('img.refsDone', { n: refCount }) : '');
  $('#imgGo').hidden = true; $('#imgNo').textContent = t('img.close');
  imgOpt.busy = false;
}
$('#imgFmt').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) { imgOpt.fmt = b.dataset.v; syncImgOpts(); } });
$('#imgW').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) { imgOpt.maxW = +b.dataset.v; syncImgOpts(); } });
$('#imgQ').addEventListener('input', syncImgOpts);
$('#imgGo').addEventListener('click', () => runImageOptimizer().catch((err) => { imgOpt.busy = false; toast(errMsg(err), 'err'); }));
const closeImg = () => { if (!imgOpt.busy) $('#imgDlg').hidden = true; };
$('#imgNo').addEventListener('click', closeImg); $('#imgX').addEventListener('click', closeImg);
$('#imgDlg').addEventListener('keydown', (e) => { if (e.key === 'Escape') closeImg(); });

/* ---------- Estrutura do arquivo (funções, classes, seções) ---------- */
let olCursorTimer = 0;
function markOutlineCursor() { const cur = olItems[currentOutlineIndex()]; $$('#olList .ol-row').forEach((r) => r.classList.toggle('on', !!cur && +r.dataset.line === cur.line)); $('#olList .ol-row.on')?.scrollIntoView({ block: 'nearest' }); }
let olOpen = !!SET.outlineOpen, olItems = [], olFor = null, olTimer = 0, olToken = 0;
const OL_ICON = { class: ['C', '#e5a50a'], interface: ['I', '#4fc1ff'], function: ['ƒ', '#c586c0'], method: ['m', '#c586c0'], const: ['k', '#4fc1ff'], var: ['v', '#9cdcfe'], module: ['M', '#e5a50a'], key: ['•', '#9cdcfe'], object: ['{}', '#e5a50a'], heading: ['H', '#3fb950'], element: ['<>', '#f69d50'], code: ['</>', '#f69d50'], selector: ['#', '#d7ba7d'], at: ['@', '#c586c0'] };
function refreshOutlineSoon(delay = 350) { clearTimeout(olTimer); olTimer = setTimeout(renderOutline, delay); }
async function outlineSymbols(model) {
  if (model.getValueLength() > 2 * 1024 * 1024) return [];
  const lang = model.getLanguageId();
  if (lang === 'javascript' || lang === 'typescript') {
    // o TypeScript às vezes demora (ou não responde) logo ao abrir: depois de 2,5 s usa o leitor próprio e tenta de novo
    const ts = (async () => {
      const get = lang === 'typescript' ? monaco.languages.typescript.getTypeScriptWorker : monaco.languages.typescript.getJavaScriptWorker;
      const worker = await (await get())(model.uri);
      const tree = await worker.getNavigationTree(model.uri.toString());
      return tree ? NexOutline.fromNavTree(tree, (off) => model.getPositionAt(off).lineNumber) : null;
    })();
    const res = await Promise.race([ts.catch(() => null), new Promise((r) => setTimeout(() => r('late'), 2500))]);
    if (res && res !== 'late') return res;
    if (res === 'late') ts.then((r) => { if (r && olFor && docs.get(olFor)?.model === model) { olItems = r; drawOutline(); } }).catch(() => {});
    return NexOutline.parse(lang, model.getValue());
  }
  return NexOutline.parse(lang, model.getValue());
}
async function renderOutline() {
  const tb = focusedTab(), d = tb?.kind === 'file' ? docs.get(tb.p) : null;
  $('#olHead').setAttribute('aria-expanded', olOpen); $('#ol').classList.toggle('open', olOpen); $('#olBody').hidden = !olOpen;
  $('#olFile').textContent = d ? baseName(tb.p) : '';
  if (!olOpen) return;
  const token = ++olToken;
  let items = [];
  if (d) { try { items = await outlineSymbols(d.model); } catch { items = []; } }
  if (token !== olToken) return;
  olItems = items || []; olFor = d ? tb.p : null;
  drawOutline();
}
function drawOutline() {
  const q = $('#olQ').value.trim().toLowerCase();
  const list = olItems.filter((x) => !q || x.name.toLowerCase().includes(q));
  const cur = currentOutlineIndex();
  $('#olList').innerHTML = !olFor ? `<div class="ftl-empty">${esc(t('ol.noFile'))}</div>` : olItems === null || !olItems.length ? `<div class="ftl-empty">${esc(t('ol.empty'))}</div>` : list.map((x) => {
    const [g, c] = OL_ICON[x.kind] || ['•', 'var(--mute)'];
    return `<div class="ol-row${olItems.indexOf(x) === cur ? ' on' : ''}" role="treeitem" data-line="${x.line}" style="padding-left:${10 + (q ? 0 : x.depth) * 12}px" title="${esc(x.name)} · ${esc(t('ol.line', { n: x.line }))}"><i style="color:${c}">${esc(g)}</i><span>${esc(x.name)}</span>${x.detail ? `<small>${esc(x.detail)}</small>` : ''}</div>`;
  }).join('') || `<div class="ftl-empty">${esc(t('ext.noResults'))}</div>`;
}
/* símbolo onde o cursor está (o último que começa antes da linha do cursor) */
function currentOutlineIndex() {
  const ed = activeGroup()?.editor, line = ed?.getPosition()?.lineNumber || 0;
  let best = -1; olItems.forEach((x, i) => { if (x.line <= line) best = i; });
  return best;
}
$('#olHead').addEventListener('click', () => { olOpen = !olOpen; SET.outlineOpen = olOpen; saveSettings(); renderOutline(); });
$('#olQ').addEventListener('input', drawOutline);
$('#olQ').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.target.value = ''; drawOutline(); } if (e.key === 'Enter') $('#olList .ol-row')?.click(); });
$('#olList').addEventListener('click', (e) => {
  const row = e.target.closest('.ol-row'); if (!row) return;
  const ed = activeGroup().editor, line = +row.dataset.line;
  ed.setPosition({ lineNumber: line, column: 1 }); ed.revealLineInCenter(line); ed.focus();
});

/* ---------- Linha do tempo do arquivo (versões locais, mesmo sem Git) ---------- */
let tlOpen = false, tlTimer = 0, tlRel = null;
function timelineFile() { const tb = focusedTab(); return tb?.kind === 'file' ? tb.p : null; }
function refreshTimelineSoon(rel) { if (rel && rel !== timelineFile()) return; clearTimeout(tlTimer); tlTimer = setTimeout(renderTimeline, 150); }
function tlWhen(time) {
  const d = new Date(time), now = new Date(), lang = SET.lang === 'en' ? 'en-US' : SET.lang === 'es' ? 'es-ES' : 'pt-BR';
  const hm = d.toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' });
  const days = Math.round((new Date(now.toDateString()) - new Date(d.toDateString())) / 864e5);
  return days === 0 ? t('tl.today', { h: hm }) : days === 1 ? t('tl.yesterday', { h: hm }) : d.toLocaleDateString(lang, { day: '2-digit', month: 'short' }) + ' ' + hm;
}
async function renderTimeline() {
  const rel = timelineFile(); tlRel = rel;
  $('#tlFile').textContent = rel ? baseName(rel) : '';
  $('#tlHead').setAttribute('aria-expanded', tlOpen); $('#tl').classList.toggle('open', tlOpen); $('#tlBody').hidden = !tlOpen;
  if (!tlOpen) return;
  const body = $('#tlBody');
  if (!P || !rel) { body.innerHTML = `<div class="ftl-empty">${esc(t('tl.noFile'))}</div>`; return; }
  const list = await nex.history.list(P.root, rel).catch(() => []);
  if (rel !== tlRel) return;
  body.innerHTML = list.length ? list.map((e, i) => `<div class="ftl-row" data-tl="${e.id}"><i class="ftl-dot r-${esc(e.reason)}"></i><span class="ftl-what">${esc(t('tl.r.' + e.reason))}</span><span class="ftl-when">${esc(tlWhen(e.time))}</span><button class="ib" data-tl-restore="${e.id}" title="${esc(t('tl.restore'))}">↺</button></div>`).join('') : `<div class="ftl-empty">${esc(t('tl.empty'))}</div>`;
}
async function timelineCompare(id) {
  const rel = tlRel; if (!P || !rel) return;
  const old = await nex.history.read(P.root, rel, id);
  const d = docs.get(rel), now = d ? d.model.getValue() : await nex.read(P.root, rel);
  const e = (await nex.history.list(P.root, rel)).find((x) => x.id === id);
  openDiff({ path: rel, left: 'TEXT', right: 'TEXT', leftText: old, rightText: now, commit: t('tl.vsNow', { w: e ? tlWhen(e.time) : '' }) });
}
async function timelineRestore(id) {
  const rel = tlRel; if (!P || !rel) return;
  const old = await nex.history.read(P.root, rel, id);
  const d = docs.get(rel), now = d ? d.model.getValue() : await nex.read(P.root, rel);
  if (old === now) { toast(t('tl.same'), 'info'); return; }
  await nex.history.add(P.root, rel, now, 'restore');
  if (d) { d.model.pushEditOperations([], [{ range: d.model.getFullModelRange(), text: old }], () => null); await save(rel); }
  else await nex.write(P.root, rel, old);
  toast(t('tl.restored'), 'info'); renderTimeline();
}
function showTimeline() { tlOpen = true; showSide('files'); renderTimeline(); }
$('#tlHead').addEventListener('click', () => { tlOpen = !tlOpen; renderTimeline(); });
$('#tlBody').addEventListener('click', (e) => {
  const r = e.target.closest('[data-tl-restore]'); if (r) { timelineRestore(r.dataset.tlRestore).catch((err) => toast(errMsg(err), 'err')); return; }
  const row = e.target.closest('[data-tl]'); if (row) timelineCompare(row.dataset.tl).catch((err) => toast(errMsg(err), 'err'));
});
/* ---------- Pesquisar e substituir em todos os arquivos ---------- */
const NF = window.NexFind;
const srch = { opts: { matchCase: false, word: false, regex: false }, files: [], total: 0, truncated: false, off: new Set(), closed: new Set(), dismissed: new Set(), replaceOn: false, error: '' };
const srchKey = (p, m) => p + ':' + m.offset;
function srchOpts() { return { q: $('#sIn').value, include: $('#sInc').value, ...srch.opts }; }
const doSearch = debounce(async () => {
  const box = $('#sRes'), opts = srchOpts();
  if (!P) { box.innerHTML = `<div class="empty-side">${esc(t('ex.openProjectFirst'))}</div>`; $('#sSum').textContent = ''; return; }
  srch.files = []; srch.total = 0; srch.error = ''; srch.off.clear(); srch.dismissed.clear();
  if (!opts.q || (!opts.regex && opts.q.trim().length < 2)) { renderSearch(); return; }
  const { re, error } = NF.buildRegex(opts);
  if (error) { srch.error = t('srch.badRegex'); renderSearch(); return; }
  const r = await nex.searchFind(P.root, opts);
  if (r.error) { srch.error = t('srch.badRegex'); renderSearch(); return; }
  // arquivos abertos: usa o texto do editor (pode ter mudanças ainda não salvas)
  const include = NF.includeFilter(opts.include);
  const byPath = new Map(r.files.map((f) => [f.p, f]));
  for (const [rel, d] of docs) {
    if (isLoose(rel) || !include(rel)) continue;
    const matches = NF.findInText(d.model.getValue(), re);
    if (matches.length) byPath.set(rel, { p: rel, matches }); else byPath.delete(rel);
  }
  srch.files = [...byPath.values()].filter((f) => !searchScope || f.p.startsWith(searchScope + '/')).sort((x, y) => x.p.localeCompare(y.p));
  srch.total = srch.files.reduce((n, f) => n + f.matches.length, 0); srch.truncated = r.truncated;
  renderSearch();
}, 250);
function renderSearch() {
  const box = $('#sRes'), opts = srchOpts(), rep = srch.replaceOn ? $('#sRep').value : null;
  const { re } = NF.buildRegex(opts);
  const files = srch.files.filter((f) => !srch.dismissed.has(f.p));
  const chosen = files.reduce((n, f) => n + f.matches.filter((m) => !srch.off.has(srchKey(f.p, m))).length, 0);
  $('#sSum').textContent = srch.error || (files.length ? t(srch.replaceOn ? 'srch.sumRep' : 'srch.sum', { n: srch.total, f: files.length, c: chosen }) + (srch.truncated ? ' ' + t('srch.truncated') : '') : (opts.q.trim().length >= 2 ? t('srch.none') : ''));
  $('#sSum').classList.toggle('err', !!srch.error);
  $('#sRepAll').disabled = !srch.replaceOn || !chosen;
  $('#sRepAll').textContent = t('srch.replaceAll') + (srch.replaceOn && chosen ? ` (${chosen})` : '');
  if (!files.length) { box.innerHTML = ''; return; }
  box.innerHTML = files.map((f) => {
    const closed = srch.closed.has(f.p), dir = f.p.includes('/') ? f.p.slice(0, f.p.lastIndexOf('/')) : '';
    const head = `<div class="sr-file" data-file="${esc(f.p)}"><span class="sr-chev">${closed ? '›' : '⌄'}</span>${fileIcon(f.p)}<b>${esc(baseName(f.p))}</b><span class="sr-dir">${esc(dir)}</span><span class="sr-n">${f.matches.length}</span>`
      + (srch.replaceOn ? `<span class="sr-acts"><button class="ib" data-fdiff="${esc(f.p)}" title="${esc(t('srch.diff'))}">⇄</button><button class="ib" data-frep="${esc(f.p)}" title="${esc(t('srch.replaceFile'))}">✓</button><button class="ib" data-fdis="${esc(f.p)}" title="${esc(t('srch.dismiss'))}">✕</button></span>` : '') + '</div>';
    if (closed) return head;
    return head + f.matches.slice(0, 400).map((m) => {
      const pv = NF.preview(m, re, rep, opts.regex), k = srchKey(f.p, m), on = !srch.off.has(k);
      return `<div class="sr-hit${on ? '' : ' off'}" data-sp="${esc(f.p)}" data-sl="${m.line}" data-sc="${m.col}" data-len="${m.len}">${srch.replaceOn ? `<input type="checkbox" data-k="${esc(k)}"${on ? ' checked' : ''} aria-label="${esc(t('srch.pick'))}">` : ''}<span class="sr-ln">${m.line}</span><span class="sr-txt">${esc(pv.before)}<mark${rep != null ? ' class="del"' : ''}>${esc(pv.match)}</mark>${rep != null ? `<ins>${esc(pv.repl)}</ins>` : ''}${esc(pv.after)}</span></div>`;
    }).join('');
  }).join('');
}
async function replaceInFiles(paths) {
  const opts = srchOpts(), { re, error } = NF.buildRegex(opts); if (error || !P) return;
  const rep = $('#sRep').value;
  let files = 0, count = 0;
  for (const f of srch.files.filter((x) => paths.includes(x.p) && !srch.dismissed.has(x.p))) {
    const only = new Set(f.matches.filter((m) => !srch.off.has(srchKey(f.p, m))).map((m) => m.offset));
    if (!only.size) continue;
    const d = docs.get(f.p);
    try {
      const before = d ? d.model.getValue() : await nex.read(P.root, f.p);
      const r = NF.replaceInText(before, re, rep, { regex: opts.regex, only });
      if (!r.count) continue;
      await nex.history?.add(P.root, f.p, before, 'replace').catch(() => {});
      if (d) { d.model.pushEditOperations([], [{ range: d.model.getFullModelRange(), text: r.text }], () => null); await save(f.p); }
      else await nex.write(P.root, f.p, r.text);
      files++; count += r.count;
    } catch (err) { toast(errMsg(err), 'err'); }
  }
  toast(t('srch.replaced', { n: count, f: files }), 'info');
  doSearch();
}
async function searchDiff(rel) {
  const opts = srchOpts(), { re } = NF.buildRegex(opts), f = srch.files.find((x) => x.p === rel); if (!f) return;
  const d = docs.get(rel), before = d ? d.model.getValue() : await nex.read(P.root, rel);
  const only = new Set(f.matches.filter((m) => !srch.off.has(srchKey(rel, m))).map((m) => m.offset));
  const after = NF.replaceInText(before, re, $('#sRep').value, { regex: opts.regex, only }).text;
  openDiff({ path: rel, left: 'TEXT', right: 'TEXT', leftText: before, rightText: after, commit: t('srch.afterReplace') });
}
$('#sIn').addEventListener('input', doSearch);
$('#sInc').addEventListener('input', doSearch);
$('#sRep').addEventListener('input', renderSearch);
$('#sTog').addEventListener('click', () => { srch.replaceOn = !srch.replaceOn; $('#sTog').setAttribute('aria-expanded', srch.replaceOn); $('#sRepRow').hidden = !srch.replaceOn; renderSearch(); if (srch.replaceOn) $('#sRep').focus(); });
$$('#vSearch [data-opt]').forEach((b) => b.addEventListener('click', () => { srch.opts[b.dataset.opt] = !srch.opts[b.dataset.opt]; b.setAttribute('aria-pressed', srch.opts[b.dataset.opt]); doSearch(); }));
$('#sRepAll').addEventListener('click', () => replaceInFiles(srch.files.map((f) => f.p)));
$('#sIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') doSearch(); });
$('#sRes').addEventListener('change', (e) => { const k = e.target.dataset.k; if (!k) return; if (e.target.checked) srch.off.delete(k); else srch.off.add(k); renderSearch(); });
$('#sRes').addEventListener('click', (e) => {
  if (e.target.matches('input[type=checkbox]')) return;
  const fd = e.target.closest('[data-fdiff]'); if (fd) { searchDiff(fd.dataset.fdiff); return; }
  const fr = e.target.closest('[data-frep]'); if (fr) { replaceInFiles([fr.dataset.frep]); return; }
  const fx = e.target.closest('[data-fdis]'); if (fx) { srch.dismissed.add(fx.dataset.fdis); renderSearch(); return; }
  const head = e.target.closest('[data-file]'); if (head) { const p = head.dataset.file; if (srch.closed.has(p)) srch.closed.delete(p); else srch.closed.add(p); renderSearch(); return; }
  const b = e.target.closest('[data-sp]'); if (!b) return;
  const line = +b.dataset.sl, col = +b.dataset.sc, len = +b.dataset.len;
  openPath(b.dataset.sp, true, line).then(() => { const ed = currentEditor(); if (ed) { ed.setSelection(new monaco.Range(line, col, line, col + len)); ed.revealRangeInCenter(ed.getSelection()); } });
});
let extQuery = '';
function extensionVersions() {
  const versions = P?.config?.extensoesVersoes;
  return versions && typeof versions === 'object' && !Array.isArray(versions) ? versions : {};
}
function extensionAction(id) {
  const installed = new Set(P?.config?.extensoes || []).has(id);
  if (!installed) return 'install';
  // Projetos antigos não guardavam a versão: sem versão registrada a extensão conta como atual (mostra Remover).
  const saved = extensionVersions()[id];
  return saved && compareVersions(saved, VERSION) < 0 ? 'update' : 'remove';
}
function compareVersions(a, b) {
  const pa = String(a).split('.').map((n) => parseInt(n, 10) || 0), pb = String(b).split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  return 0;
}
async function setProjectExtension(id, action) {
  const ext = X[id];
  if (!ext) return;
  if (!P) { toast(t('ex.openProjectFirst'), 'info'); return; }
  const root = P.root;
  const config = { ...(P.config || { nome: P.name, linguagens: [], extensoes: [] }) };
  const installed = new Set(Array.isArray(config.extensoes) ? config.extensoes : []);
  const versions = { ...extensionVersions() };
  if (action === 'remove') { installed.delete(id); delete versions[id]; }
  else {
    installed.add(id); versions[id] = VERSION;
  }
  config.extensoes = [...installed]; config.extensoesVersoes = versions;
  try {
    await nex.write(root, '.nexcode/projeto.json', JSON.stringify(config, null, 2) + '\n');
    if (P?.root === root) {
      P.config = config;
      NexExts.refresh();
      renderExtList();
      for (const group of groups.values()) if (activeTab(group)?.kind === 'extension' && activeTab(group)?.extId === id) renderExtDetails(id, group);
    }
    logOutput('extensions', t(action === 'remove' ? 'out.extRemoved' : action === 'update' ? 'out.extUpdated' : 'out.extInstalled', { n: ext.n, v: VERSION }) + '\n');
    toast(t(action === 'remove' ? 'ext.removed' : action === 'update' ? 'ext.updated' : 'ext.installed', { n: ext.n, v: VERSION }), 'ok');
  } catch (err) { toast(errMsg(err), 'err'); }
}
let extTab = 'nexcode';
function renderExtList() {
  if (extTab === 'vsx') return renderVsxList();
  const installed = new Set(P?.config?.extensoes || []);
  const q = norm(extQuery);
  const matches = EXTS.filter((ext) => !q || norm(ext.n + ' ' + extDesc(ext) + ' ' + ext.id).includes(q));
  const installedMatches = matches.filter((ext) => installed.has(ext.id));
  const availableMatches = matches.filter((ext) => !installed.has(ext.id));
  const rows = (items) => items.map((ext) => {
    const action = extensionAction(ext.id);
    const label = action === 'install' ? t('ext.install') : action === 'update' ? t('ext.update') : t('ext.remove');
    return `<div class="xrow"><button class="xinfo" data-ext-details="${ext.id}" title="${esc(t('ext.details'))}">${extIcon(ext)}<span><b>${esc(ext.n)}</b><small>${esc(extDesc(ext))}</small></span></button><button class="xb${installed.has(ext.id) ? ' in' : ''}" data-ext-action="${action}" data-ext-id="${ext.id}"${P ? '' : ' disabled'}>${esc(label)}</button></div>`;
  }).join('');
  $('#extList').innerHTML = `<div class="sh"><span>${esc(t('ext.title'))}</span><span style="padding-right:10px">${P ? esc(t('ext.inProject', { n: installed.size })) : ''}</span></div>${extTabsHtml()}
    <div class="ext-tools"><input class="t" id="extSearch" value="${esc(extQuery)}" placeholder="${esc(t('ext.search'))}" aria-label="${esc(t('ext.search'))}"></div>
    <div class="sbody">${matches.length ? `${installedMatches.length ? `<div class="ext-section-head">${esc(t('ext.installedSection'))} · ${installedMatches.length}</div>${rows(installedMatches)}` : ''}${availableMatches.length ? `<div class="ext-section-head">${esc(t('ext.availableSection'))} · ${availableMatches.length}</div>${rows(availableMatches)}` : ''}` : `<div class="empty-side">${esc(t('ext.noResults'))}</div>`}</div>`;
}
function renderExtDetails(id, group = activeGroup()) {
  const view = group.view;
  const ext = X[id];
  if (!ext) { view.innerHTML = `<div class="empty-side">${esc(t('ext.noResults'))}</div>`; return; }
  const installed = new Set(P?.config?.extensoes || []).has(id);
  const action = extensionAction(id);
  const actionLabel = action === 'install' ? t('ext.install') : action === 'update' ? t('ext.update') : t('ext.remove');
  const currentVersion = extensionVersions()[id] || '0.0.0';
  const supported = ext.f === '*' ? t('ext.allLanguages') : Array.isArray(ext.f) && ext.f.length ? ext.f.map((l) => L[l]?.name || l).join(', ') : t('ext.general');
  const feats = (() => { const k = 'xf.' + id, v = t(k); return v === k ? [] : v.split('|'); })();
  view.innerHTML = `<article class="ext-detail"><header class="ext-detail-head">${extIcon(ext, true)}<div><h1>${esc(ext.n)}</h1><span class="publisher">NEXCODE${installed ? ` · <span class="ext-on">● ${esc(t('ext.activeHere'))}</span>` : ''}</span></div></header>
    <p class="description">${esc(extDesc(ext))}</p><div class="actions"><button class="btn pri" data-ext-action="${action}" data-ext-id="${ext.id}"${P ? '' : ' disabled'}>${esc(actionLabel)}</button>${action === 'update' ? `<button class="btn" data-ext-action="remove" data-ext-id="${ext.id}">${esc(t('ext.remove'))}</button>` : ''}</div>
    ${feats.length ? `<h2 class="ext-h2">${esc(t('ext.whatItDoes'))}</h2><ul class="ext-feats">${feats.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}
    <div class="ext-needs" id="extNeeds"></div>
    <div class="version-info">${installed ? `<span>${esc(t('ext.installedVersion', { v: currentVersion }))}</span>` : ''}<span>${esc(t('ext.availableVersion', { v: VERSION }))}</span><span>${esc(t('ext.supported'))}: ${esc(supported)}</span></div>
    <p class="notice">${esc(t('ext.inThisProject'))} ${esc(t('ext.cmdHint'))}</p></article>`;
  const needsBox = view.querySelector('#extNeeds');
  needsBox.innerHTML = `<span class="mute">${esc(t('ext.checking'))}</span>`;
  NexExts.checkNeeds(id).then((r) => {
    if (!needsBox.isConnected) return;
    needsBox.innerHTML = r ? `<h2 class="ext-h2">${esc(t('ext.needs'))}</h2><div class="ext-need ${r.ok ? 'ok' : 'miss'}">${r.ok ? '✓ ' + esc(t('ext.found', { t: r.tool, v: r.version || 'ok' })) : '! ' + esc(t('ext.notFound', { t: r.tool, s: r.site }))}</div>` : '';
  }).catch(() => { needsBox.innerHTML = ''; });
}
$('#extList').addEventListener('input', (e) => {
  if (e.target.id === 'vsxQ') { vsx.q = e.target.value; vsxSearchSoon(); return; }
  if (e.target.id !== 'extSearch') return;
  extQuery = e.target.value; renderExtList();
  const input = $('#extSearch'); input.focus(); input.setSelectionRange(extQuery.length, extQuery.length);
});
$('#extList').addEventListener('click', (e) => {
  const tabBtn = e.target.closest('[data-exttab]'); if (tabBtn) { extTab = tabBtn.dataset.exttab; renderExtList(); if (extTab === 'vsx') setTimeout(() => $('#vsxQ')?.focus(), 20); return; }
  const vAct = e.target.closest('[data-vsx-act]'); if (vAct) { e.stopPropagation(); vsxAction(vAct.dataset.vsxAct, vAct.dataset.ns, vAct.dataset.name); return; }
  const vRow = e.target.closest('[data-vsx-open]'); if (vRow) { openVsxDetails(vRow.dataset.ns, vRow.dataset.name, vRow.dataset.title); return; }
  if (e.target.closest('#vsxMore')) { vsxSearch(true); return; }
  const detail = e.target.closest('[data-ext-details]'); if (detail) { openExtDetails(detail.dataset.extDetails); return; }
  const action = e.target.closest('[data-ext-action]'); if (action) setProjectExtension(action.dataset.extId, action.dataset.extAction);
});

/* ---------- Extensões do VS Code (loja aberta Open VSX) ---------- */
const vsx = { q: '', items: [], total: 0, loading: false, error: '', busy: new Map(), timer: 0, searched: false };
/* ícone da extensão: símbolo claro ou escuro conforme a cor do fundo */
function extIcon(ext, big) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(ext.c.slice(i, i + 2), 16));
  const ink = 0.299 * r + 0.587 * g + 0.114 * b > 165 ? '#0b1120' : '#ffffff';
  return `<i class="xic${big ? ' big' : ''}" style="background:${ext.c};color:${ink}">${ext.ic ? `<svg viewBox="0 0 24 24" width="${big ? 34 : 20}" height="${big ? 34 : 20}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ext.ic}</svg>` : esc(ext.n[0])}</i>`;
}
const extDesc = (ext) => { const k = 'xd.' + ext.id; const v = t(k); return v === k ? ext.d : v; };
const extTabsHtml = () => `<div class="ext-tabs" role="tablist"><button data-exttab="nexcode" aria-pressed="${extTab === 'nexcode'}">${esc(t('vsx.tabNex'))}</button><button data-exttab="vsx" aria-pressed="${extTab === 'vsx'}">${esc(t('vsx.tabVsx'))}</button></div>`;
const fmtCount = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' mi' : n >= 1e3 ? Math.round(n / 1e3) + ' mil' : String(n));
/* extensões do VS Code que só rodam código: o NEXCODE tem o equivalente embutido */
const VSX_EQUIV = {
  'esbenp.prettier-vscode': 'prettier', 'dbaeumer.vscode-eslint': 'eslint', 'charliermarsh.ruff': 'ruff', 'ms-python.black-formatter': 'ruff', 'ms-python.flake8': 'ruff', 'ms-python.pylint': 'ruff',
  'ms-python.python': 'venv', 'ms-python.vscode-pylance': 'venv', 'golang.go': 'gotools', 'rust-lang.rust-analyzer': 'rust', 'ms-vscode.cpptools': 'cppb', 'llvm-vs-code-extensions.vscode-clangd': 'cppb',
  'ms-dotnettools.csharp': 'dotnet', 'ms-dotnettools.csdevkit': 'dotnet', 'dart-code.flutter': 'flutter', 'dart-code.dart-code': 'flutter', 'bmewburn.vscode-intelephense-client': 'phps', 'xdebug.php-debug': 'phps',
  'humao.rest-client': 'rest', 'rangav.vscode-thunder-client': 'rest', 'gruntfuggly.todo-tree': 'todo', 'wayou.vscode-todo-highlight': 'todo', 'eamodio.gitlens': 'git', 'mhutchie.git-graph': 'git', 'donjayamanne.githistory': 'git',
  'ritwickdey.liveserver': 'live', 'ms-vscode.live-server': 'live', 'batisteo.vscode-django': 'djangox', 'supabase.vscode-supabase-extension': 'supa', 'vscjava.vscode-java-pack': 'android', 'mathiasfrohlich.kotlin': 'android'
};
const vsxEquiv = (id) => X[VSX_EQUIV[String(id).toLowerCase()]] || null;
function vsxWorks(m) {
  if (!m) return '';
  const tags = [];
  if (m.themes.length) tags.push(t('vsx.w.theme')); if (m.iconThemes.length) tags.push(t('vsx.w.icons')); if (m.snippets.length) tags.push(t('vsx.w.snippets'));
  if (m.grammars.length || m.languages.length) tags.push(t('vsx.w.lang'));
  if (m.pack?.length) tags.push(t('vsx.w.pack', { n: m.pack.length }));
  const eq = vsxEquiv(m.id);
  return tags.map((x) => `<span class="vsx-tag ok">${esc(x)}</span>`).join('') + (eq ? `<span class="vsx-tag ok">${esc(t('vsx.w.equiv', { n: eq.n }))}</span>` : m.hasCode ? `<span class="vsx-tag warn" title="${esc(t('vsx.codeNote'))}">${esc(t('vsx.w.code'))}</span>` : '');
}
function vsxRow(it, mine) {
  const busy = vsx.busy.get(it.id), installed = NexVsx.installed().find((m) => m.id === it.id);
  const [ns, name] = it.id.split(/\.(.+)/);
  const btn = busy ? `<button class="btn sm" disabled>${esc(busy)}</button>` : installed ? `<button class="btn sm" data-vsx-act="remove" data-ns="${esc(ns)}" data-name="${esc(name)}">${esc(t('ext.remove'))}</button>` : `<button class="btn sm pri" data-vsx-act="install" data-ns="${esc(ns)}" data-name="${esc(name)}">${esc(t('ext.install'))}</button>`;
  const icon = it.icon ? `<img class="vsx-ic" src="${esc(it.icon)}" alt="" loading="lazy">` : `<i class="xic" style="background:var(--p3)">${esc((it.displayName || it.name || '?')[0])}</i>`;
  return `<div class="xrow vsx-row" data-vsx-open data-ns="${esc(ns)}" data-name="${esc(name)}" data-title="${esc(it.displayName || it.name)}">${icon}<span class="vsx-txt"><b>${esc(it.displayName || it.name)}</b><small>${esc(it.description || '')}</small><span class="vsx-meta">${esc(it.publisher || ns)}${it.downloads ? ` · ⬇ ${fmtCount(it.downloads)}` : ''}${installed ? ' ' + vsxWorks(installed).replace(/<span class="vsx-tag warn"[\s\S]*$/, '') : ''}</span></span>${btn}</div>`;
}
function renderVsxList() {
  const mine = NexVsx.installed();
  const q = vsx.q.trim().toLowerCase();
  const mineRows = mine.filter((m) => !q || (m.name + ' ' + m.id).toLowerCase().includes(q)).map((m) => vsxRow({ id: m.id, displayName: m.name, description: m.description, publisher: m.publisher, icon: '' }, true)).join('');
  $('#extList').innerHTML = `<div class="sh"><span>${esc(t('ext.title'))}</span></div>${extTabsHtml()}
    <div class="ext-tools"><input class="t" id="vsxQ" value="${esc(vsx.q)}" placeholder="${esc(t('vsx.search'))}" aria-label="${esc(t('vsx.search'))}" spellcheck="false"></div>
    <div class="sbody">
      <p class="vsx-note">${esc(t('vsx.note'))}</p>
      ${mineRows ? `<div class="ext-section-head">${esc(t('vsx.installed'))} · ${mine.length}</div>${mineRows}` : ''}
      <div class="ext-section-head">${esc(q ? t('vsx.results') : t('vsx.popular'))}${vsx.total ? ` · ${fmtCount(vsx.total)}` : ''}</div>
      ${vsx.error ? `<div class="empty-side">${esc(vsx.error)}</div>` : vsx.loading && !vsx.items.length ? `<div class="empty-side">${esc(t('vsx.loading'))}</div>` : vsx.items.filter((it) => !mine.some((m) => m.id === it.id)).map((it) => vsxRow(it)).join('') || `<div class="empty-side">${esc(t('ext.noResults'))}</div>`}
      ${vsx.items.length < vsx.total && !vsx.error ? `<button class="btn sm vsx-more" id="vsxMore">${esc(vsx.loading ? t('vsx.loading') : t('vsx.more'))}</button>` : ''}
    </div>`;
  if (!vsx.searched) vsxSearch();
}
// ícone da loja que não carregou (sem internet etc.) some em vez de aparecer quebrado
document.addEventListener('error', (e) => { if (e.target?.classList?.contains('vsx-ic')) e.target.style.visibility = 'hidden'; }, true);
const vsxSearchSoon = () => { clearTimeout(vsx.timer); vsx.timer = setTimeout(() => vsxSearch(), 350); };
async function vsxSearch(more = false) {
  if (vsx.loading) return;
  vsx.loading = true; vsx.searched = true; vsx.error = ''; if (!more) { vsx.items = []; vsx.total = 0; }
  const q = vsx.q.trim();
  if (extTab === 'vsx') renderVsxKeepFocus();
  try {
    const r = await nex.vsx.search(q, more ? vsx.items.length : 0);
    if (q !== vsx.q.trim()) return;
    vsx.items = more ? [...vsx.items, ...r.items] : r.items; vsx.total = r.total;
  } catch (err) { vsx.error = t('vsx.offline', { e: errMsg(err) }); }
  finally { vsx.loading = false; if (extTab === 'vsx') renderVsxKeepFocus(); }
}
function renderVsxKeepFocus() {
  const had = document.activeElement?.id === 'vsxQ', pos = $('#vsxQ')?.selectionStart;
  const scroll = $('#extList .sbody')?.scrollTop || 0;
  renderVsxList();
  if (had) { const i = $('#vsxQ'); i.focus(); i.setSelectionRange(pos, pos); }
  const sb = $('#extList .sbody'); if (sb) sb.scrollTop = scroll;
}
nex.vsx.onProgress((p) => { vsx.busy.set(p.id, p.stage === 'extract' ? t('vsx.extracting') : t('vsx.downloading', { p: p.pct || 0 })); if (extTab === 'vsx') renderVsxKeepFocus(); refreshVsxDetails(p.id); });
async function vsxAction(act, ns, name) {
  const id = `${ns}.${name}`;
  if (act === 'remove') {
    if (!(await ask(t('vsx.removeT', { n: name }), t('vsx.removeD'), t('ext.remove')))) return;
    try {
      await nex.vsx.uninstall(id);
      if (NexVsx.themes().some((th) => th.ext === id && th.key === SET.theme)) setSetting('theme', 'nexcode');
      if ((SET.iconTheme || '').startsWith(id + ':')) useIconTheme('');
      NexVsx.unregister(id); toast(t('vsx.removed', { n: name }), 'ok');
    } catch (err) { toast(errMsg(err), 'err'); }
  } else {
    vsx.busy.set(id, t('vsx.downloading', { p: 0 })); renderExtList(); refreshVsxDetails(id);
    try {
      const m = await nex.vsx.install(ns, name);
      await NexVsx.register(m);
      logOutput('extensions', t('vsx.installedLog', { n: m.name, v: m.version }) + '\n');
      const eq = vsxEquiv(m.id);
      if (!m.supported && !eq) toast(t('vsx.nothing', { n: m.name }), 'info');
      else toast(t('vsx.installedToast', { n: m.name }), 'ok');
      vsx.busy.delete(id); renderExtList(); refreshVsxDetails(id);
      // a extensão roda código do VS Code, mas o NEXCODE tem o mesmo recurso embutido: oferece ligar no projeto
      if (eq && P && !(P.config?.extensoes || []).includes(eq.id) && await ask(t('vsx.equivT', { n: m.name, e: eq.n }), t('vsx.equivD', { e: eq.n }), t('vsx.equivYes'))) await setProjectExtension(eq.id, 'install');
      if (m.pack?.length && await ask(t('vsx.packT', { n: m.name, c: m.pack.length }), m.pack.join(', '), t('vsx.packYes'))) {
        for (const member of m.pack) { const [mns, ...rest] = member.split('.'); if (!NexVsx.installed().some((x) => x.id.toLowerCase() === member.toLowerCase())) await vsxAction('install', mns, rest.join('.')); }
      }
      // tema ou ícones: pergunta se já quer usar (como o VS Code)
      const themes = NexVsx.themes().filter((th) => th.ext === id), icons = NexVsx.iconThemes().filter((it) => it.ext === id);
      if (themes.length && await ask(t('vsx.useThemeT', { n: themes[0].label }), themes.length > 1 ? t('vsx.useThemeMore', { n: themes.length }) : '', t('vsx.use'))) useExtTheme(themes[0].key);
      else if (icons.length && await ask(t('vsx.useIconsT', { n: icons[0].label }), '', t('vsx.use'))) useIconTheme(icons[0].key);
    } catch (err) { toast(t('vsx.installFail', { e: errMsg(err) }), 'err'); }
    finally { vsx.busy.delete(id); renderExtList(); refreshVsxDetails(id); }
  }
  renderExtList(); refreshVsxDetails(id);
}
async function useExtTheme(key) {
  try { const o = await NexVsx.themeObject(key); if (!o) return; T[o.id] = o; setSetting('theme', o.id); toast(t('vsx.themeOn', { n: o.n }), 'ok'); }
  catch (err) { toast(t('vsx.themeFail', { e: errMsg(err) }), 'err'); }
}
async function useIconTheme(key) {
  SET.iconTheme = key; saveSettings();
  window.NEX_ICON_HOOK = key ? (name, isDir, open) => NexVsx.iconFor(name, isDir, open) : null;
  await NexVsx.setIconTheme(key).catch((err) => toast(errMsg(err), 'err'));
}
function openVsxDetails(ns, name, title) {
  const group = activeGroup(), tabId = 'vsx:' + ns + '.' + name;
  if (!group.tabs.some((tab) => tab.id === tabId)) group.tabs.push({ id: tabId, kind: 'vsx', vsxId: ns + '.' + name, ns, name, title });
  activate(tabId, false, group.id);
}
function refreshVsxDetails(id) { for (const group of groups.values()) { const tb = activeTab(group); if (tb?.kind === 'vsx' && tb.vsxId === id) renderVsxDetails(tb, group, true); } }
const vsxCache = new Map();
async function renderVsxDetails(tb, group, quick = false) {
  const view = group.view, id = tb.vsxId, m = NexVsx.installed().find((x) => x.id === id), busy = vsx.busy.get(id);
  let d = vsxCache.get(id);
  const paint = () => {
    const btn = busy ? `<button class="btn" disabled>${esc(busy)}</button>` : m ? `<button class="btn" data-vsx-act="remove" data-ns="${esc(tb.ns)}" data-name="${esc(tb.name)}">${esc(t('ext.remove'))}</button>` : `<button class="btn pri" data-vsx-act="install" data-ns="${esc(tb.ns)}" data-name="${esc(tb.name)}">${esc(t('ext.install'))}</button>`;
    const uses = m ? [...NexVsx.themes().filter((th) => th.ext === id).map((th) => `<button class="btn sm" data-vsx-theme="${esc(th.key)}">${esc(t('vsx.useTheme', { n: th.label }))}</button>`), ...NexVsx.iconThemes().filter((it) => it.ext === id).map((it) => `<button class="btn sm" data-vsx-icons="${esc(it.key)}">${esc(t('vsx.useIcons', { n: it.label }))}</button>`)].join('') : '';
    const eqx = vsxEquiv(id);
    const eqNote = eqx ? `<p class="notice vsx-eq">${esc(t('vsx.equivNote', { e: eqx.n }))} ${P ? ((P.config?.extensoes || []).includes(eqx.id) ? `<b>${esc(t('vsx.equivOn'))}</b>` : `<button class="btn sm" data-nex-equiv="${eqx.id}">${esc(t('vsx.equivYes'))}</button>`) : ''}</p>` : '';
    const works = m ? `<div class="vsx-works"><b>${esc(t('vsx.worksTitle'))}</b> ${vsxWorks(m) || esc(t('vsx.worksNone'))}${m.hasCode && !eqx ? `<p class="notice">${esc(t('vsx.codeNote'))}</p>` : ''}</div>${eqNote}` : `${eqNote}<p class="notice">${esc(t('vsx.beforeNote'))}</p>`;
    view.innerHTML = `<article class="ext-detail vsx-detail"><header class="ext-detail-head">${d?.icon ? `<img class="vsx-ic big" src="${esc(d.icon)}" alt="">` : `<i class="xic" style="background:var(--p3)">${esc((tb.title || '?')[0])}</i>`}<div><h1>${esc(d?.displayName || tb.title || id)}</h1><span class="publisher">${esc(d?.namespace || tb.ns)}${d ? ` · v${esc(d.version)} · ⬇ ${fmtCount(d.downloads)}${d.license ? ' · ' + esc(d.license) : ''}` : ''}</span></div></header>
      <p class="description">${esc(d?.description || m?.description || '')}</p>
      <div class="actions">${btn}${uses}</div>${works}
      <div class="vsx-readme">${d ? (d.readme ? NexAI.markdown(d.readme.replace(/<img[^>]*>/gi, '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[\s*\]\([^)]*\)/g, '').replace(/<\/?(p|div|a|picture|source)[^>]*>/gi, '')) : '') : `<p class="mute">${esc(t('vsx.loading'))}</p>`}</div></article>`;
    view.onclick = (e) => {
      const a = e.target.closest('[data-vsx-act]'); if (a) { vsxAction(a.dataset.vsxAct, a.dataset.ns, a.dataset.name); return; }
      const th = e.target.closest('[data-vsx-theme]'); if (th) { useExtTheme(th.dataset.vsxTheme); return; }
      const ic = e.target.closest('[data-vsx-icons]'); if (ic) useIconTheme(ic.dataset.vsxIcons);
      const eqb = e.target.closest('[data-nex-equiv]'); if (eqb) { setProjectExtension(eqb.dataset.nexEquiv, 'install').then(() => renderVsxDetails(tb, group, true)); return; }
      const link = e.target.closest('a[href]'); if (link) { e.preventDefault(); if (/^https?:/.test(link.href)) nex.openUrl(link.href, SET.browser).catch(() => {}); }
    };
  };
  paint();
  if (!d && !quick) {
    try { d = await nex.vsx.details(tb.ns, tb.name); vsxCache.set(id, d); if (activeTab(group) === tb) paint(); }
    catch (err) { if (activeTab(group) === tb) view.querySelector('.vsx-readme').innerHTML = `<p class="mute">${esc(t('vsx.offline', { e: errMsg(err) }))}</p>`; }
  }
}

let scmData = null, scmError = '', scmBusy = false, commitMessage = '';
function scmNotice() {
  if (!P) return t('scm.noProject');
  if (scmError) return t('scm.statusError', { e: scmError });
  if (!scmData) return t('scm.refresh');
  if (!scmData.gitAvailable) return t('scm.gitMissing');
  if (!scmData.repo) return t('scm.repoNeeded');
  if (!scmData.hasRemote) return t('scm.localOnly');
  if (scmData.connected) return t('scm.connected');
  return t('scm.remoteReady');
}
function renderScm() {
  const data = scmData, files = data?.files || [];
  const isConflict = (file) => /U/.test(file.code) || file.code === 'AA' || file.code === 'DD';
  const conflicted = files.filter(isConflict);
  const staged = files.filter((file) => file.staged && !isConflict(file)), unstaged = files.filter((file) => file.unstaged && !isConflict(file));
  const canCommit = !!data?.repo && (staged.length > 0 || unstaged.length > 0) && !conflicted.length && !scmBusy;
  const commitLabel = staged.length || !unstaged.length ? t('scm.commit') : t('scm.commitAll', { n: unstaged.length });
  const canSync = !!data?.repo && !!data.hasRemote && !scmBusy;
  const syncRow = canSync ? `<div class="scm-sync"><button class="btn sm" data-scm-sync="pull">${esc(t('scm.pull'))}${data.behind ? ` ↓${data.behind}` : ''}</button><button class="btn sm${data.ahead || !data.upstream ? ' pri' : ''}" data-scm-sync="push">${esc(t('scm.push'))}${data.ahead ? ` ↑${data.ahead}` : ''}</button></div>` : '';
  const stateDetail = data?.repo ? t('scm.branch', { n: data.branch }) : '';
  const row = (file, action) => `<div class="scm-file"><span class="status">${esc(file.code)}</span><button class="path scm-open" data-scm-diff="${action === 'stage' ? (file.code === '??' ? 'new' : 'worktree') : action === 'conflict' ? 'conflict' : 'index'}" data-scm-path="${esc(file.path)}" title="${esc(t('git.openDiff'))}: ${esc(file.path)}">${esc(file.path)}</button><button class="ib" data-scm-file="${action === 'conflict' ? 'stage' : action}" data-scm-path="${esc(file.path)}" aria-label="${esc(t(action === 'conflict' ? 'git.markResolved' : action === 'stage' ? 'scm.stage' : 'scm.unstage'))}" title="${esc(t(action === 'conflict' ? 'git.markResolved' : action === 'stage' ? 'scm.stage' : 'scm.unstage'))}">${action === 'conflict' ? '✓' : action === 'stage' ? '+' : '−'}</button></div>`;
  const connectionAction = !data?.authenticated && data?.remoteGithub ? `<button class="btn pri sm" data-scm-connect>${esc(t('scm.connect'))}</button>` : '';
  // projeto que ainda não está no GitHub (sem Git ou sem remoto): publicar com um clique
  const publishAction = P && data && !scmBusy && (!data.repo || !data.hasRemote) ? `<div class="scm-pub"><p>${esc(t('gd.scmHint'))}</p><button class="btn pri sm" data-scm-publish>${esc(t('gd.pubCmdShort'))}</button></div>` : '';
  const conflictSection = conflicted.length ? `<section class="scm-group conflicts"><h3>${esc(t('git.conflicts'))} · ${conflicted.length}</h3>${conflicted.map((file) => row(file, 'conflict')).join('')}<div class="scm-empty">${esc(t('git.conflictsHint'))}</div></section>` : '';
  const changedFiles = data?.repo ? conflictSection + `<section class="scm-group"><h3>${esc(t('scm.staged'))} · ${staged.length}</h3>${staged.length ? staged.map((file) => row(file, 'unstage')).join('') : `<div class="scm-empty">${esc(t('scm.noStaged'))}</div>`}</section>
    <section class="scm-group"><h3>${esc(t('scm.unstaged'))} · ${unstaged.length}${unstaged.length ? ` <button class="btn sm" data-scm-stage-all>${esc(t('scm.stageAll'))}</button>` : ''}</h3>${unstaged.length ? unstaged.map((file) => row(file, 'stage')).join('') : `<div class="scm-empty">${esc(t('scm.noChanges'))}</div>`}</section>` : '';
  $('#scmView').innerHTML = `<div class="scm">${ghCard()}<header class="scm-head"><h2>${esc(t('scm.title'))}</h2>${data?.repo ? `<button class="btn sm" data-scm-history>${esc(t('git.history'))}</button>` : ''}<button class="ib" data-scm-refresh title="${esc(t('scm.refresh'))}" aria-label="${esc(t('scm.refresh'))}"${scmBusy ? ' disabled' : ''}>↻</button></header>
    <div class="scm-state"><strong>${esc(scmNotice())}</strong>${esc(stateDetail)}${scmBusy ? ` · ${esc(t('scm.loading'))}` : ''}</div>${connectionAction}${syncRow}${publishAction}
    ${changedFiles}<div class="scm-commit"><textarea id="scmMessage" placeholder="${esc(t('scm.commitPlaceholder'))} (Ctrl+Enter)">${esc(commitMessage)}</textarea><div class="scm-commit-row"><button class="btn sm scm-ai" data-scm-ai${data?.repo && !scmBusy && !aiCommitBusy ? '' : ' disabled'} title="${esc(t('scm.aiMsgT'))}">${esc(aiCommitBusy ? t('scm.aiWriting') : '✦ ' + t('scm.aiMsg'))}</button><button class="btn pri" data-scm-commit${canCommit ? '' : ' disabled'} title="${esc(staged.length ? t('scm.commitT') : t('scm.commitAllT'))} (Ctrl+Enter)">${esc(commitLabel)}</button></div></div></div>`;
}
/* mensagem de commit escrita pela IA a partir do que está preparado */
let aiCommitBusy = false;
const aiErrText = (e) => (/NEXIA_NO_KEY/.test(e) ? t('scm.aiNoKey') : /NEXIA_TIMEOUT/.test(e) ? t('scm.aiTimeout') : String(e).replace(/^NEXIA_[A-Z_]+:?/, '').slice(0, 200));
async function aiCommitMessage() {
  if (!P || aiCommitBusy) return;
  const root = P.root;
  let ctx;
  try { ctx = await nex.scm.commitContext(root); } catch (err) { toast(errMsg(err), 'err'); return; }
  if (!ctx.diff.trim()) { toast(t('scm.aiNoStaged'), 'info', 5000); return; }
  aiCommitBusy = true; renderScm();
  const lang = { pt: 'Brazilian Portuguese', en: 'English', es: 'Spanish' }[SET.lang] || 'English';
  const system = `You write git commit messages. Reply with ONLY the message, no quotes or markdown fences. First line: a short summary in the imperative, at most 72 characters. If the change has several parts, add a blank line and up to 5 short lines starting with "- ". Follow the language and style (prefixes like feat:/fix:, capitalization) of the recent commits; if there are none, write in ${lang}.`;
  const user = `Branch: ${ctx.branch || '?'}\nRecent commits:\n${ctx.recent.map((x) => '- ' + x).join('\n') || '(none)'}\n\nFiles:\n${ctx.stat}\n\nDiff:\n${ctx.diff}`;
  const pid = SET.aiProvider || 'anthropic';
  const r = await nex.ai.once({ system, user, max: 300, provider: pid, model: pid === 'anthropic' ? SET.aiModel : (SET.aiModels || {})[pid] });
  aiCommitBusy = false;
  if (P?.root !== root) return;
  if (r.error) { renderScm(); toast(aiErrText(r.error), 'err', 6000); if (/NEXIA_NO_KEY/.test(r.error)) showSide('ai'); return; }
  commitMessage = r.text.replace(/^\s*```[\w-]*\n?|```\s*$/g, '').replace(/^["'“]|["'”]$/g, '').trim();
  renderScm();
  const ta = $('#scmMessage'); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
}
/* branch atual na barra de status: clique troca, cria branch ou abre Pull Request */
let gitBr = null;
const refreshBranch = debounce(async () => {
  if (!P) { gitBr = null; renderBranch(); return; }
  const root = P.root;
  try { const b = await nex.scm.branches(root); if (P?.root === root) gitBr = b; } catch { if (P?.root === root) gitBr = null; }
  renderBranch();
}, 150);
function renderBranch() {
  const b = $('#stGitBr'); if (!b) return;
  b.hidden = !gitBr;
  b.innerHTML = `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="4" cy="3.5" r="1.8"/><circle cx="4" cy="12.5" r="1.8"/><circle cx="12" cy="5.5" r="1.8"/><path d="M4 5.3v5.4M12 7.3c0 3-8 2-8 3.4"/></svg><span>${esc(gitBr?.current || t('br.detached'))}</span>`;
  b.title = t('br.title');
}
window.addEventListener('focus', () => { if (P) refreshBranch(); });
function openBranchMenu(anchor) {
  if (!gitBr) return;
  const items = [{ head: t('br.local') }, ...gitBr.local.slice(0, 15).map((b) => ({ t: b.name + (b.track ? '  ' + b.track.replace(/[[\]]/g, '') : ''), check: b.name === gitBr.current, run: () => switchBranch(b.name) }))];
  items.push({ t: t('br.new'), run: () => createBranch() });
  if (gitBr.remote.length) items.push('-', { head: t('br.remote') }, ...gitBr.remote.slice(0, 10).map((r) => ({ t: r, run: () => switchBranch(r, { remote: true }) })));
  items.push('-', { t: t('pr.cmd'), run: () => openPrDialog() });
  showMenu(items, anchor);
}
function branchErr(err) {
  const m = String(err?.message || err);
  return /NEX_DIRTY/.test(m) ? t('br.dirty') : /NEX_BAD_BRANCH/.test(m) ? t('br.bad') : /NEX_BRANCH_EXISTS/.test(m) ? t('br.exists') : errMsg(err);
}
async function switchBranch(name, opts = {}) {
  if (!P || name === gitBr?.current) return;
  await saveAll();
  try { const b = await nex.scm.checkout(P.root, name, opts); toast(t(opts.create ? 'br.created' : 'br.switched', { n: b }), 'ok'); }
  catch (err) { toast(branchErr(err), 'err', 7000); }
  runPlanCache = null; refreshBranch(); await refreshFiles().catch(() => {}); if (sideView === 'scm') refreshScm();
}
async function createBranch() {
  const raw = await askText(t('br.newT'), 'feature/nova-tela'); if (!raw) return;
  await switchBranch(raw.replace(/\s+/g, '-'), { create: true });
}
async function openPrDialog() {
  if (!P) { toast(t('t.noProject'), 'info'); return; }
  let br = gitBr, ctx = null;
  try { br = await nex.scm.branches(P.root); ctx = await nex.scm.commitContext(P.root); } catch (err) { toast(errMsg(err), 'err'); return; }
  gitBr = br; renderBranch();
  if (br.defaultBranch && br.current === br.defaultBranch) { toast(t('pr.onDefault', { b: br.defaultBranch }), 'info', 7000); return; }
  gitDlg.pr = { title: ctx?.recent?.[0] || br.current, bases: [...new Set([br.defaultBranch, ...br.local.map((b) => b.name)].filter((x) => x && x !== br.current))], branch: br.current };
  openGitDialog('pr');
}
async function refreshScm() {
  if (!P) { scmData = null; scmError = ''; scmBusy = false; renderScm(); return; }
  const root = P.root;
  scmBusy = true; scmError = ''; renderScm();
  try {
    const data = await nex.scm.status(root);
    if (P?.root !== root) return;
    scmData = data;
  } catch (err) {
    if (P?.root !== root) return;
    scmData = null; scmError = errMsg(err);
  } finally {
    if (P?.root === root) { scmBusy = false; renderScm(); refreshBranch(); }
  }
}
async function connectGithub() { openGhLogin(); }
$('#scmView').addEventListener('input', (e) => { if (e.target.id === 'scmMessage') commitMessage = e.target.value; });
$('#scmView').addEventListener('keydown', (e) => { if (e.target.id === 'scmMessage' && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (P) doCommit(P.root); } });
/* commit: salva os arquivos abertos do projeto, faz commit do que está preparado (ou de tudo, se nada estiver),
   e pede nome e e-mail do Git na primeira vez, já preenchidos com a conta do GitHub */
async function doCommit(root, retry) {
  if (!commitMessage.trim()) { toast(t('scm.commitEmpty'), 'info'); $('#scmMessage')?.focus(); return; }
  if (scmBusy) return;
  const staged = (scmData?.files || []).some((f) => f.staged);
  scmBusy = true; renderScm();
  try {
    for (const [rel, d] of docs) if (d.dirty && !isLoose(rel)) await save(rel);
    await nex.scm.commit(root, commitMessage, { all: !staged });
    NexExts.onScmChange();
    commitMessage = ''; toast(t('scm.commitSuccess'), 'ok');
  } catch (err) {
    const m = String(err?.message || err);
    if (/NEX_GIT_IDENTITY/.test(m) && !retry) { scmBusy = false; if (await openGitIdentity(root)) return doCommit(root, true); }
    else if (/NEX_GIT_HOOK:/.test(m)) toast(t('scm.err.hook', { e: m.split('NEX_GIT_HOOK:')[1] }), 'err', 10000);
    else toast(gitErr(err), 'err', 8000);
  }
  scmBusy = false; await refreshScm();
}
$('#scmView').addEventListener('click', async (e) => {
  const button = e.target.closest('button');
  if (!button) return;
  if (button.hasAttribute('data-scm-refresh')) { await refreshScm(); return; }
  if (button.hasAttribute('data-scm-history')) { openGitHistory(); return; }
  if (button.dataset.scmDiff) {
    const rel = button.dataset.scmPath, mode = button.dataset.scmDiff;
    if (mode === 'conflict') {
      // abre já no primeiro conflito
      await openPath(rel, true);
      const ed = currentEditor(), first = GG.conflicts(ed.getModel()?.getValue() || '')[0];
      if (first) { ed.revealLineInCenter(first.start); ed.setPosition({ lineNumber: first.start, column: 1 }); }
      return;
    }
    if (mode === 'new' || !P.files.some((f) => f.p === rel) && mode === 'worktree') { if (P.files.some((f) => f.p === rel)) openPath(rel, true); return; }
    if (mode === 'worktree') openDiff({ path: rel, left: 'INDEX', right: 'WORKTREE' });
    else openDiff({ path: rel, left: 'HEAD', right: 'INDEX' });
    return;
  }
  if (button.hasAttribute('data-scm-connect')) { await connectGithub(); return; }
  if (button.hasAttribute('data-scm-publish')) { openGitDialog('publish'); return; }
  if (!P) { toast(t('scm.noProject'), 'info'); return; }
  const root = P.root;
  if (button.hasAttribute('data-scm-stage-all')) {
    try { await nex.scm.stageAll(root); await refreshScm(); }
    catch (err) { toast(errMsg(err), 'err'); }
    return;
  }
  if (button.hasAttribute('data-scm-file')) {
    try { await nex.scm.stage(root, button.dataset.scmPath, button.dataset.scmFile === 'stage'); await refreshScm(); }
    catch (err) { toast(errMsg(err), 'err'); }
    return;
  }
  if (button.hasAttribute('data-scm-sync')) {
    const action = button.dataset.scmSync;
    scmBusy = true; renderScm();
    try {
      await nex.scm.sync(root, action);
      toast(t(action === 'push' ? 'scm.pushDone' : 'scm.pullDone'), 'ok');
    } catch (err) {
      const msg = errMsg(err);
      if (/NEX_GH_AUTH/.test(msg)) { toast(t(ghAcc?.connected ? 'scm.err.ghAuthNoAccess' : 'scm.err.ghAuth'), 'err', 9000); if (!ghAcc?.connected) openGhLogin(); }
      else toast(msg === 'NEXCODE_SCM_NO_REMOTE' ? t('scm.noRemote') : gitErr(err), 'err', 9000);
    }
    scmBusy = false; await refreshScm();
    return;
  }
  if (button.hasAttribute('data-scm-ai')) { await aiCommitMessage(); return; }
  if (button.hasAttribute('data-scm-commit')) await doCommit(root);
});

/* ================= Menus ================= */
const menu = $('#menu'); let menuOwner = null;
function showMenu(items, at, owner = null) {
  menuOwner = owner;
  menu.innerHTML = items.map((it, i) => (it === '-' ? '<hr>' : it.head ? `<div class="sub">${esc(it.head)}</div>` : `<button data-i="${i}" role="menuitem" class="${it.dis ? 'dis' : ''}"><span class="lbl">${it.check !== undefined ? `<span class="chk">${it.check ? '✓' : ''}</span>` : ''}${esc(it.t)}</span>${it.k ? `<kbd>${esc(it.k)}</kbd>` : ''}</button>`)).join('');
  menu.hidden = false;
  const r = at.getBoundingClientRect ? at.getBoundingClientRect() : { left: at.x, right: at.x, top: at.y, bottom: at.y };
  const mw = menu.offsetWidth, mh = menu.offsetHeight;
  let x = r.left, y = r.bottom + 2;
  if (at.id === 'aGear' || at.id === 'aAcct') { x = r.right + 6; y = r.bottom - mh; }
  if (['aLayout', 'bMore'].includes(at.id) || at.dataset?.menuOverflow) x = r.right - mw;
  menu.style.left = Math.max(4, Math.min(x, innerWidth - mw - 4)) + 'px';
  menu.style.top = Math.max(4, Math.min(y, innerHeight - mh - 4)) + 'px';
  menu.onclick = (e) => { const b = e.target.closest('[data-i]'); if (!b) return; closeMenu(); items[+b.dataset.i].run(); };
  if (!owner) menu.querySelector('button')?.focus();
}
function closeMenu() { menu.hidden = true; $$('.mbar>button').forEach((b) => b.classList.remove('open')); menuOwner = null; }
document.addEventListener('mousedown', (e) => { if (!menu.hidden && !menu.contains(e.target) && !e.target.closest('.mbar')) closeMenu(); });
menu.addEventListener('keydown', (e) => {
  const items = $$('#menu button:not(.dis)'); const i = items.indexOf(document.activeElement);
  if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length]?.focus(); }
  if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
  if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && menuOwner != null) { e.preventDefault(); openTopMenu((menuOwner + (e.key === 'ArrowRight' ? 1 : -1) + MENUS.length) % MENUS.length, true); }
});
$('#aGear').addEventListener('click', (e) => showMenu([cmdItem('view.palette'), '-', cmdItem('pref.settings'), cmdItem('pref.theme'), cmdItem('pref.language'), cmdItem('pref.keys'), cmdItem('pref.custom'), cmdItem('view.extensions'), '-', cmdItem('pref.export'), cmdItem('pref.import'), '-', cmdItem('help.welcome'), cmdItem('help.update'), cmdItem('help.report'), cmdItem('help.about')], e.currentTarget));
function openLayoutMenu(anchor = $('#aLayout')) {
  showMenu([
    { t: t('cmd.toggleSide'), k: 'Ctrl+B', check: !document.body.classList.contains('noside'), run: toggleSide },
    { t: t('cmd.togglePanel'), k: 'Ctrl+J', check: panelOpen(), run: togglePanel },
    '-', cmdItem('view.minimap'), cmdItem('view.wrap')
  ], anchor);
}
function copyActivePath(relative) {
  const p = focusedTab()?.p;
  if (!p) return;
  const clipboard = navigator.clipboard;
  if (!clipboard?.writeText) { toast(t('ex.clipboardUnavailable'), 'err'); return; }
  clipboard.writeText(relative ? p : absOf(p))
    .then(() => toast(t('ex.pathCopied'), 'info'))
    .catch((err) => toast(errMsg(err), 'err'));
}
function openEditorActionsMenu(anchor = activeGroup().actions.querySelector('[data-group-action="more"]')) {
  const hasFile = !!focusedTab()?.p;
  showMenu([
    cmdItem('run.run'), cmdItem('run.stop'), '-',
    cmdItem('view.splitEditor'), '-',
    { ...cmdItem('file.closeTab'), dis: !focusedTab() },
    { ...cmdItem('file.closeAll'), dis: !allTabs().length },
    '-', { t: t('ex.copyPath'), run: () => copyActivePath(false), dis: !hasFile },
    { t: t('ex.copyRel'), run: () => copyActivePath(true), dis: !hasFile },
    { ...cmdItem('help.reveal'), dis: !P }
  ], anchor);
}
$('#aLayout').addEventListener('click', (e) => openLayoutMenu(e.currentTarget));

/* ================= Comandos e atalhos ================= */
const ed_ = (action) => () => { const editor = currentEditor(); editor.focus(); editor.trigger('nexcode', action, {}); };
const role = (r, action) => () => { if (edFocused || (!document.activeElement || document.activeElement === document.body)) { const editor = currentEditor(); editor.focus(); if (action) editor.trigger('nexcode', action, {}); else nex.editRole(r); } else nex.editRole(r); };
const CMDS = [
  { id: 'file.newFile', t: 'cmd.newFile', k: 'Ctrl+N', run: () => startNew(false) },
  { id: 'file.newFolder', t: 'cmd.newFolder', run: () => startNew(true) },
  { id: 'project.new', t: 'cmd.newProject', k: 'Ctrl+Alt+N', run: () => openDlg() },
  { id: 'file.openFile', t: 'cmd.openFile', k: 'Ctrl+O', run: () => openLooseFiles() },
  { id: 'file.openFolder', t: 'cmd.openFolder', k: 'Ctrl+Alt+O', run: () => openFolder() },
  { id: 'file.openFileFolder', t: 'loose.openFolder', run: () => { const tb = focusedTab(); if (tb?.p && isLoose(tb.p)) openProject(tb.p.replace(/[\\/][^\\/]+$/, '')); } },
  { id: 'file.save', t: 'cmd.save', k: 'Ctrl+S', run: () => saveActive() },
  { id: 'file.saveAll', t: 'cmd.saveAll', k: 'Ctrl+Alt+S', run: () => saveAll() },
  { id: 'file.autoSave', t: 'cmd.autoSave', check: () => SET.autosave, run: () => setSetting('autosave', !SET.autosave) },
  { id: 'file.closeTab', t: 'cmd.closeTab', k: 'Ctrl+W', run: () => { const tab = focusedTab(); if (tab) closeTab(tab.id, false, focusedGroupId); } },
  { id: 'file.closeAll', t: 'cmd.closeAll', run: async () => { for (const group of groups.values()) for (const tab of [...group.tabs]) await closeTab(tab.id, false, group.id); } },
  { id: 'file.reopenClosed', t: 'tab.reopen', k: 'Ctrl+Shift+T', run: () => reopenClosedTab() },
  { id: 'file.pinTab', t: 'tab.pinCmd', run: () => { const g = activeGroup(), tb = activeTab(g); if (tb) togglePin(g, tb); } },
  { id: 'git.branch', t: 'br.cmd', run: () => { if (gitBr) openBranchMenu($('#stGitBr')); else toast(t('br.noRepo'), 'info'); } },
  { id: 'git.newBranch', t: 'br.new', run: () => (gitBr ? createBranch() : toast(t('br.noRepo'), 'info')) },
  { id: 'git.pr', t: 'pr.cmd', run: () => openPrDialog() },
  { id: 'git.aiCommit', t: 'scm.aiMsgT', run: () => { showSide('scm'); aiCommitMessage(); } },
  { id: 'task.run', t: 'tk.cmd', run: () => openTaskMenu() },
  { id: 'pref.themeNew', t: 'te.cmd', run: () => openThemeEditor(SET.theme, !!T[SET.theme]?.custom) },
  { id: 'help.tour', t: 'tour.cmd', run: () => startTour() },
  { id: 'pref.sync', t: 'sync.cmd', run: () => openSpecial('settings', 'sync') },
  { id: 'view.preview', t: 'pv.cmd', k: 'Ctrl+Shift+M', run: () => { const tb = focusedTab(); if (tb?.kind === 'file' && previewKindOf(tb.p)) openPreview(tb.p); else toast(t('pv.none'), 'info'); } },
  { id: 'view.tests', t: 'tst.title', run: () => showSide('tests') },
  { id: 'test.all', t: 'tst.runAll', run: () => runTests({}) },
  { id: 'test.file', t: 'tst.runFile', run: () => { const tb = focusedTab(); const fw = tb?.p && testFwOf(tb.p); if (fw) runTests({ fw, files: [tb.p] }); else toast(t('tst.notTestFile'), 'info'); } },
  { id: 'ai.newProject', t: 'aip.cmd', run: () => openAiProject() },
  { id: 'ai.readme', t: 'doc.readmeCmd', run: () => aiReadme() },
  { id: 'ai.docFile', t: 'doc.fileCmd', run: () => aiDocFile() },
  { id: 'view.dbs', t: 'dbx.title', run: () => showSide('dbs') },
  { id: 'db.new', t: 'dbx.newCmd', run: () => openDbDialog() },
  { id: 'gh.login', t: 'gh.connectCmd', run: () => openGhLogin() },
  { id: 'acc.menu', t: 'acc.menuCmd', run: () => ghMenu($('#aAcct')) },
  { id: 'notes.quick', t: 'ntp.quickCmd', k: 'Ctrl+Alt+K', run: () => notesQuick() },
  { id: 'notes.view', t: 'ntp.viewCmd', run: () => showSide('notes') },
  { id: 'notes.board', t: 'ntp.boardCmd', run: () => openNotesBoard() },
  { id: 'notes.dock', t: 'ntp.dockCmd', check: () => !!SET.notesDock, run: () => { SET.notesDock = !SET.notesDock; saveSettings(); renderNotesAll(); } },
  { id: 'notes.todos', t: 'ntp.todosCmd', run: () => notesImportTodos() },
  { id: 'notes.colors', t: 'ntp.colorsCmd', run: () => openNoteColors() },
  { id: 'notes.fromCode', t: 'ntp.fromCodeCmd', run: () => { const g = activeGroup(); if (g?.editor?.getModel()) notesFromSelection(g.editor); } },
  { id: 'acc.ccSave', t: 'acc.ccSaveCmd', run: () => ccSave(true) },
  { id: 'acc.ccResume', t: 'acc.ccResumeCmd', run: () => ccResume(true) },
  { id: 'acc.tunnel', t: 'acc.tunCmd', run: () => (remote.on ? remoteDisable() : remoteEnable()) },
  { id: 'acc.tunConnect', t: 'acc.tunConnectCmd', run: () => remoteConnect() },
  { id: 'gh.repos', t: 'gh.reposCmd', run: () => openGhRepos() },
  { id: 'gh.identity', t: 'gh.identityCmd', run: () => openGitIdentity(P?.root || '') },
  { id: 'live.start', t: 'live.startCmd', run: () => liveStart() },
  { id: 'live.join', t: 'live.joinCmd', run: () => liveJoin() },
  { id: 'live.stop', t: 'live.stopCmd', run: () => liveEnd() },
  { id: 'file.closeFolder', t: 'cmd.closeFolder', run: () => closeFolder() },
  { id: 'app.quit', t: 'cmd.quit', run: () => nex.win.quit() },
  { id: 'edit.undo', t: 'cmd.undo', nk: 'Ctrl+Z', run: role('undo', 'undo') },
  { id: 'edit.redo', t: 'cmd.redo', nk: 'Ctrl+Y', run: role('redo', 'redo') },
  { id: 'edit.cut', t: 'cmd.cut', nk: 'Ctrl+X', run: role('cut') },
  { id: 'edit.copy', t: 'cmd.copy', nk: 'Ctrl+C', run: role('copy') },
  { id: 'edit.paste', t: 'cmd.paste', nk: 'Ctrl+V', run: role('paste') },
  { id: 'edit.find', t: 'cmd.find', nk: 'Ctrl+F', run: ed_('actions.find') },
  { id: 'edit.replace', t: 'cmd.replace', nk: 'Ctrl+H', run: ed_('editor.action.startFindReplaceAction') },
  { id: 'edit.findInFiles', t: 'cmd.findInFiles', k: 'Ctrl+Shift+F', run: () => findIn('') },
  { id: 'edit.lineComment', t: 'cmd.lineComment', nk: 'Ctrl+/', run: ed_('editor.action.commentLine') },
  { id: 'edit.blockComment', t: 'cmd.blockComment', nk: 'Shift+Alt+A', run: ed_('editor.action.blockComment') },
  { id: 'edit.format', t: 'cmd.format', nk: 'Shift+Alt+F', run: () => formatDocument() },
  { id: 'edit.organize', t: 'cmd.organize', nk: 'Shift+Alt+O', run: () => organizeImports() },
  { id: 'sel.all', t: 'cmd.selectAll', nk: 'Ctrl+A', run: role('selectAll', 'editor.action.selectAll') },
  { id: 'sel.expand', t: 'cmd.expandSel', nk: 'Shift+Alt+Right', run: ed_('editor.action.smartSelect.expand') },
  { id: 'sel.shrink', t: 'cmd.shrinkSel', nk: 'Shift+Alt+Left', run: ed_('editor.action.smartSelect.shrink') },
  { id: 'sel.copyLineUp', t: 'cmd.copyLineUp', nk: 'Shift+Alt+Up', run: ed_('editor.action.copyLinesUpAction') },
  { id: 'sel.copyLineDown', t: 'cmd.copyLineDown', nk: 'Shift+Alt+Down', run: ed_('editor.action.copyLinesDownAction') },
  { id: 'sel.moveLineUp', t: 'cmd.moveLineUp', nk: 'Alt+Up', run: ed_('editor.action.moveLinesUpAction') },
  { id: 'sel.moveLineDown', t: 'cmd.moveLineDown', nk: 'Alt+Down', run: ed_('editor.action.moveLinesDownAction') },
  { id: 'sel.cursorAbove', t: 'cmd.cursorAbove', nk: 'Ctrl+Alt+Up', run: ed_('editor.action.insertCursorAbove') },
  { id: 'sel.cursorBelow', t: 'cmd.cursorBelow', nk: 'Ctrl+Alt+Down', run: ed_('editor.action.insertCursorBelow') },
  { id: 'sel.nextMatch', t: 'cmd.nextMatch', nk: 'Ctrl+D', run: ed_('editor.action.addSelectionToNextFindMatch') },
  { id: 'sel.allMatches', t: 'cmd.allMatches', nk: 'Ctrl+Shift+L', run: ed_('editor.action.selectHighlights') },
  { id: 'sel.skipMatch', t: 'cmd.skipMatch', nk: 'Ctrl+K Ctrl+D', run: ed_('editor.action.moveSelectionToNextFindMatch') },
  { id: 'sel.undoCursor', t: 'cmd.undoCursor', nk: 'Ctrl+U', run: ed_('cursorUndo') },
  { id: 'view.palette', t: 'cmd.palette', k: 'Ctrl+Shift+P', run: () => openPal('>') },
  { id: 'view.explorer', t: 'cmd.explorer', k: 'Ctrl+Shift+E', run: () => showSide('files') },
  { id: 'view.search', t: 'cmd.search', run: () => findIn('') },
  { id: 'view.scm', t: 'scm.title', k: 'Ctrl+Shift+G', run: () => showSide('scm') },
  { id: 'view.extensions', t: 'cmd.extensions', k: 'Ctrl+Shift+X', run: () => showSide('ext') },
  { id: 'view.toggleSide', t: 'cmd.toggleSide', k: 'Ctrl+B', run: toggleSide },
  { id: 'view.togglePanel', t: 'cmd.togglePanel', k: 'Ctrl+J', run: togglePanel },
  { id: 'view.splitEditor', t: 'cmd.splitEditor', check: () => groups.size > 1, run: toggleSplitEditor },
  { id: 'view.minimap', t: 'cmd.minimap', check: () => SET.minimap, run: () => setSetting('minimap', !SET.minimap) },
  { id: 'view.wrap', t: 'cmd.wrap', k: 'Alt+Z', check: () => SET.wrap, run: () => setSetting('wrap', !SET.wrap) },
  { id: 'view.zoomIn', t: 'cmd.zoomIn', k: 'Ctrl+=', run: () => nex.win.zoom(0.5) },
  { id: 'view.zoomOut', t: 'cmd.zoomOut', k: 'Ctrl+-', run: () => nex.win.zoom(-0.5) },
  { id: 'view.zoomReset', t: 'cmd.zoomReset', k: 'Ctrl+0', run: () => nex.win.zoom(0) },
  { id: 'view.fullscreen', t: 'cmd.fullscreen', k: 'F11', run: () => nex.win.fullscreen() },
  { id: 'go.file', t: 'cmd.goFile', k: 'Ctrl+P', run: () => openPal('') },
  { id: 'go.line', t: 'cmd.goLine', k: 'Ctrl+G', run: () => openPal(':') },
  { id: 'go.symbol', t: 'cmd.goSymbol', k: 'Ctrl+Shift+O', run: () => openPal('@') },
  { id: 'go.def', t: 'cmd.goDef', nk: 'F12', run: ed_('editor.action.revealDefinition') },
  { id: 'go.peekDef', t: 'cmd.peekDef', nk: 'Alt+F12', run: ed_('editor.action.peekDefinition') },
  { id: 'go.refs', t: 'cmd.goRefs', nk: 'Shift+F12', run: ed_('editor.action.referenceSearch.trigger') },
  { id: 'go.rename', t: 'cmd.renameSymbol', nk: 'F2', run: ed_('editor.action.rename') },
  { id: 'file.timeline', t: 'cmd.timeline', run: () => showTimeline() },
  { id: 'go.nextTab', t: 'cmd.nextTab', k: 'Ctrl+Tab', run: () => cycleTab(1) },
  { id: 'go.prevTab', t: 'cmd.prevTab', k: 'Ctrl+Shift+Tab', run: () => cycleTab(-1) },
  { id: 'run.run', t: 'cmd.run', k: 'F5', run: () => run() },
  { id: 'run.choose', t: 'run.choose', run: () => openRunMenu($('#stRun').hidden ? $('#stProj') : $('#stRun')) },
  { id: 'run.debug', t: 'dbg.start', k: 'Ctrl+F5', run: () => startDebug() },
  { id: 'term.suggest', t: 'cmd.termSuggest', check: () => SET.termSuggest, run: () => setSetting('termSuggest', !SET.termSuggest) },
  { id: 'proj.packages', t: 'pk.cmd', run: () => openPackages() },
  { id: 'git.clone', t: 'gd.cloneCmd', run: () => openGitDialog('clone') },
  { id: 'git.publish', t: 'gd.pubCmd', run: () => openGitDialog('publish') },
  { id: 'ai.inline', t: 'aiin.cmd', check: () => SET.aiInline, run: () => { setSetting('aiInline', !SET.aiInline); toast(t(SET.aiInline ? 'aiin.on' : 'aiin.off'), 'ai'); } },
  { id: 'view.zen', t: 'zen.cmd', nk: 'Ctrl+K Z', check: () => document.body.classList.contains('zen'), run: () => toggleZen() },
  { id: 'file.compare', t: 'cmp.cmd', run: () => compareActiveWithPicked() },
  { id: 'term.find', t: 'cmd.termFind', run: () => { showPanel(); selectPanel('terminal'); openTermFind(); } },
  { id: 'run.debugStop', t: 'dbg.stopDebug', run: () => stopDebug() },
  { id: 'run.toggleBp', t: 'dbg.toggleBp', k: 'F9', run: () => { const tb = focusedTab(), ed = currentEditor(); if (tb?.kind === 'file' && ed?.getPosition()) toggleBreakpointAt(tb.p, ed.getPosition().lineNumber); } },
  { id: 'view.debug', t: 'dbg.title', k: 'Ctrl+Shift+D', run: () => showSide('debug') },
  { id: 'run.stop', t: 'cmd.stop', k: 'Shift+F5', run: stop },
  { id: 'run.browser', t: 'cmd.openBrowser', run: () => { if (!P) return toast(t('t.noProject'), 'info'); const tb = focusedTab(); const page = tb?.p && /\.html?$/.test(tb.p) ? tb.p : 'index.html'; openSite(page); } },
  { id: 'term.new', t: 'cmd.newTerm', k: "Ctrl+Shift+'", run: () => newTerminal() },
  { id: 'term.runFile', t: 'cmd.runFileTerm', run: () => run() },
  { id: 'term.clear', t: 'cmd.clearTerm', run: () => terms.get(activeTerm)?.xt.clear() },
  { id: 'term.kill', t: 'cmd.killTerm', run: () => killTerm(activeTerm) },
  { id: 'term.toggle', t: 'cmd.togglePanel', k: "Ctrl+'", run: togglePanel },
  { id: 'pref.settings', t: 'cmd.settings', k: 'Ctrl+,', run: () => openSpecial('settings') },
  { id: 'pref.theme', t: 'cmd.theme', run: () => openPal('>' + t('cmd.themeOf', { n: '' }).trim()) },
  { id: 'pref.iconTheme', t: 'vsx.iconTheme', run: () => openPal('>' + t('vsx.iconsOf', { n: '' }).trim()) },
  { id: 'pref.language', t: 'cmd.language', run: () => openPal('>' + t('cmd.languageOf', { n: '' }).trim()) },
  { id: 'pref.keys', t: 'cmd.keys', run: () => openSpecial('settings', 'keys') },
  { id: 'pref.custom', t: 'cmd.customCmds', run: () => openSpecial('settings', 'custom') },
  { id: 'pref.export', t: 'cmd.exportSettings', run: () => exportSettings() },
  { id: 'pref.import', t: 'cmd.importSettings', run: () => importSettings() },
  { id: 'help.welcome', t: 'cmd.welcome', run: () => openSpecial('welcome') },
  { id: 'help.news', t: 'nw.cmd', run: () => openSpecial('news') },
  { id: 'view.ai', t: 'ai.title', k: 'Ctrl+Alt+I', run: () => showSide('ai') },
  { id: 'view.sitePreview', t: 'cmd.sitePreview', k: 'Ctrl+Shift+V', run: () => openSitePreview() },
  { id: 'help.update', t: 'cmd.checkUpdate', run: () => checkUpdates(true) },
  { id: 'help.report', t: 'rep.cmd', run: () => reportProblem() },
  { id: 'help.about', t: 'cmd.about', run: () => openSpecial('settings', 'about') },
  { id: 'help.repo', t: 'cmd.repo', run: () => nex.openWeb('https://github.com/RaySousa99/NEXCODE') },
  { id: 'help.devtools', t: 'cmd.devtools', k: 'Ctrl+Shift+I', run: () => nex.win.devtools() },
  { id: 'help.reload', t: 'cmd.reload', k: 'Ctrl+R', run: () => location.reload() },
  { id: 'help.reveal', t: 'cmd.revealProject', run: () => P && nex.showInFolder(P.root, '') }
];
const CMD = Object.fromEntries(CMDS.map((c) => [c.id, c]));
const customCmds = () => (SET.custom || []).filter((c) => c.name && c.cmd).map((c) => ({ id: 'custom.' + c.id, label: t('cmd.custom') + ': ' + c.name, k: c.key || '', run: () => runCustom(c), custom: c }));
const keyFor = (id) => { const c = CMD[id]; if (!c) return customCmds().find((x) => x.id === id)?.k || ''; return SET.keys[id] !== undefined ? SET.keys[id] : c.k || c.nk || ''; };
let KEYMAP = new Map();
function buildKeymap() {
  KEYMAP = new Map();
  for (const c of CMDS) { const k = SET.keys[c.id] !== undefined ? SET.keys[c.id] : c.k; if (k) KEYMAP.set(k, c.id); }
  for (const c of customCmds()) if (c.k) KEYMAP.set(c.k, c.id);
}
const cmdLabel = (c) => (c.label ? c.label : t(c.t));
const cmdItem = (id) => { const c = CMD[id]; return { t: cmdLabel(c), k: keyFor(id), run: c.run, check: c.check ? c.check() : undefined }; };
function runCmd(id) { const c = CMD[id] || customCmds().find((x) => x.id === id); c?.run(); }
const CODE_KEY = { Backquote: "'", Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: '~', Comma: ',', Period: '.', Slash: '/', IntlBackslash: '\\', IntlRo: '/', Space: 'Space', Enter: 'Enter', Escape: 'Escape', Tab: 'Tab', Backspace: 'Backspace', Delete: 'Delete', Insert: 'Insert', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', NumpadAdd: '=', NumpadSubtract: '-', NumpadDivide: '/', NumpadMultiply: '*', NumpadEnter: 'Enter' };
function keyOf(e) {
  const c = e.code;
  if (/^(Control|Shift|Alt|Meta)(Left|Right)$/.test(c)) return '';
  let k = /^Key[A-Z]$/.test(c) ? c.slice(3) : /^Digit\d$/.test(c) ? c.slice(5) : /^Numpad\d$/.test(c) ? c.slice(6) : /^F\d+$/.test(c) ? c : CODE_KEY[c] || (e.key.length === 1 ? e.key.toUpperCase() : e.key);
  return [(e.ctrlKey || e.metaKey) && 'Ctrl', e.shiftKey && 'Shift', e.altKey && 'Alt', k].filter(Boolean).join('+');
}
function cycleTab(d) {
  const group = activeGroup();
  if (!group.tabs.length) return;
  const i = group.tabs.findIndex((tab) => tab.id === group.activeId);
  activate(group.tabs[(i + d + group.tabs.length) % group.tabs.length].id, true, group.id);
}
let recording = null;
document.addEventListener('keydown', (e) => {
  if (recording) return;
  if (e.key === 'Escape') {
    if (!menu.hidden) { e.preventDefault(); closeMenu(); return; }
    if (!pal.hidden) { e.preventDefault(); closePal(); return; }
    if (!$('#dlg').hidden) { e.preventDefault(); closeDlg(); return; }
    return;
  }
  if (!$('#ask').hidden || !$('#dlg').hidden && !/^(F5)$/.test(e.key)) return;
  const combo = keyOf(e); if (!combo) return;
  const dk = debugKey(combo); if (dk) { e.preventDefault(); e.stopPropagation(); dk(); return; }
  const id = KEYMAP.get(combo); if (!id) return;
  if (e.target.closest?.('#exIn')) return;
  // No terminal, os atalhos de edição (copiar, colar, desfazer, seleção…) e os Ctrl+letra que o shell usa ficam com ele
  // (Ctrl+C interrompe, Ctrl+R busca no histórico…). Os demais (Ctrl+J, Ctrl+P, F5, Ctrl+Shift+'…) continuam funcionando.
  if (e.target.closest?.('.xterm') && (/^(edit|sel)\./.test(id) || /^Ctrl\+[ACDEKLRUVWZ]$/.test(combo))) return;
  e.preventDefault(); e.stopPropagation(); runCmd(id);
}, true);
window.addEventListener('beforeunload', () => { for (const [, d] of docs) if (d.dirty) { if (isLoose(d.rel)) nex.loose.write(d.rel, d.model.getValue()); else if (P) nex.write(P.root, d.rel, d.model.getValue()); } saveProjectState(true); });

/* ---------- Barra de menus (Arquivo, Editar…) ---------- */
const MENUS = [
  ['menu.file', () => [cmdItem('file.newFile'), cmdItem('file.newFolder'), cmdItem('project.new'), cmdItem('ai.newProject'), '-', cmdItem('file.openFile'), cmdItem('file.openFolder'), cmdItem('git.clone'), ...(recent.length ? [{ head: t('cmd.openRecent') }, ...recent.slice(0, 6).map((r) => ({ t: r.split(/[\\/]/).pop() + '  —  ' + r, run: () => openProject(r) }))] : []), '-', cmdItem('file.save'), cmdItem('file.saveAll'), cmdItem('file.autoSave'), '-', cmdItem('pref.settings'), cmdItem('pref.theme'), cmdItem('pref.language'), cmdItem('pref.keys'), '-', cmdItem('file.closeTab'), cmdItem('file.closeAll'), { ...cmdItem('file.closeFolder'), dis: !P }, '-', cmdItem('app.quit')]],
  ['menu.edit', () => ['edit.undo', 'edit.redo', '-', 'edit.cut', 'edit.copy', 'edit.paste', '-', 'edit.find', 'edit.replace', '-', 'edit.findInFiles', '-', 'edit.lineComment', 'edit.blockComment', 'edit.format'].map((x) => (x === '-' ? x : cmdItem(x)))],
  ['menu.selection', () => ['sel.all', 'sel.expand', 'sel.shrink', '-', 'sel.copyLineUp', 'sel.copyLineDown', 'sel.moveLineUp', 'sel.moveLineDown', '-', 'sel.cursorAbove', 'sel.cursorBelow', 'sel.nextMatch', 'sel.skipMatch', 'sel.allMatches', 'sel.undoCursor'].map((x) => (x === '-' ? x : cmdItem(x)))],
  ['menu.view', () => ['view.palette', '-', 'view.explorer', 'view.search', 'view.scm', 'view.debug', 'view.extensions', 'proj.packages', '-', 'view.zen', 'view.sitePreview', 'view.toggleSide', 'view.togglePanel', 'view.splitEditor', 'view.minimap', 'view.wrap', '-', 'view.zoomIn', 'view.zoomOut', 'view.zoomReset', 'view.fullscreen'].map((x) => (x === '-' ? x : cmdItem(x)))],
  ['menu.go', () => ['go.file', 'go.line', 'go.symbol', '-', 'go.def', 'go.peekDef', 'go.refs', 'go.rename', '-', 'file.timeline', '-', 'go.nextTab', 'go.prevTab'].map((x) => (x === '-' ? x : cmdItem(x)))],
  ['menu.run', () => ['run.run', 'run.stop', '-', 'run.debug', 'run.debugStop', 'run.toggleBp', '-', 'view.debug', '-', 'run.browser'].map((x) => (x === '-' ? x : cmdItem(x)))],
  ['menu.terminal', () => [cmdItem('term.new'), ...shellItems().map((s) => ({ ...s, t: t('cmd.newTermOf', { n: s.t }) })), '-', cmdItem('term.runFile'), cmdItem('term.clear'), cmdItem('term.kill'), '-', { head: t('cmd.customCmds') }, ...customCmds().map((c) => ({ t: c.custom.name, k: c.k, run: c.run })), cmdItem('pref.custom')]],
  ['menu.help', () => ['help.welcome', 'help.news', 'help.tour', 'help.update', 'help.report', 'pref.keys', '-', 'help.repo', 'help.reveal', '-', 'help.devtools', 'help.reload', '-', 'help.about'].map((x) => (x === '-' ? x : cmdItem(x)))]
];
function buildMenus() {
  $('#mbar').innerHTML = MENUS.map(([k], i) => `<button data-m="${i}" role="menuitem" aria-haspopup="true">${esc(t(k))}</button>`).join('') +
    `<button id="topMore" data-menu-overflow="1" role="menuitem" aria-label="${esc(t('cmd.moreMenus'))}" title="${esc(t('cmd.moreMenus'))}" aria-haspopup="menu" hidden><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><circle cx="3" cy="8" r="1.2"/><circle cx="8" cy="8" r="1.2"/><circle cx="13" cy="8" r="1.2"/></svg></button>`;
  requestAnimationFrame(() => { adaptTopMenus(); requestAnimationFrame(adaptTopMenus); });
}
function adaptTopMenus() {
  const nav = $('#mbar'), left = $('.tl'), search = $('#cc');
  if (!nav || !left || !search) return;
  const buttons = [...nav.querySelectorAll('button[data-m]')], more = $('#topMore');
  if (!more) return;
  buttons.forEach((b) => { b.hidden = false; });
  more.hidden = true;
  const widths = buttons.map((b) => b.getBoundingClientRect().width);
  const gap = parseFloat(getComputedStyle(nav).columnGap) || 0;
  const total = widths.reduce((sum, width) => sum + width, 0) + gap * Math.max(0, widths.length - 1);
  const searchLeft = search.getBoundingClientRect().left;
  const leftStart = left.getBoundingClientRect().left;
  const maxLeftWidth = `${Math.max(0, Math.floor(searchLeft - leftStart - 8))}px`;
  if (left.style.maxWidth !== maxLeftWidth) left.style.maxWidth = maxLeftWidth;
  const available = Math.floor(nav.getBoundingClientRect().width);
  if (!available || total <= available) return;
  more.hidden = false;
  let used = total + more.getBoundingClientRect().width + gap;
  for (let i = buttons.length - 1; i >= 0 && used > available; i--) {
    buttons[i].hidden = true;
    used -= widths[i] + gap;
  }
}
const topMenuObserver = new ResizeObserver(adaptTopMenus);
topMenuObserver.observe($('#mbar'));
topMenuObserver.observe($('.top'));
window.addEventListener('resize', adaptTopMenus);
window.addEventListener('fullscreenchange', adaptTopMenus);
function openTopMenu(i, focus, anchor) {
  const btn = $(`.mbar>button[data-m="${i}"]`); if (!btn) return;
  const source = btn.hidden ? (anchor || $('#topMore')) : btn;
  $$('.mbar>button').forEach((b) => b.classList.toggle('open', b === source));
  showMenu(MENUS[i][1](), source, i);
  if (focus) menu.querySelector('button')?.focus();
}
$('#mbar').addEventListener('click', (e) => {
  const more = e.target.closest('[data-menu-overflow]');
  if (more) {
    const hidden = [...$('#mbar').querySelectorAll('button[data-m]')].filter((b) => b.hidden);
    showMenu(hidden.map((b) => ({ t: t(MENUS[+b.dataset.m][0]), run: () => openTopMenu(+b.dataset.m, true, more) })), more);
    return;
  }
  const b = e.target.closest('[data-m]'); if (!b) return;
  if (menuOwner === +b.dataset.m) closeMenu(); else openTopMenu(+b.dataset.m, true);
});
$('#mbar').addEventListener('mouseover', (e) => { const b = e.target.closest('[data-m]'); if (b && menuOwner != null && menuOwner !== +b.dataset.m) openTopMenu(+b.dataset.m); });

/* ================= Pesquisa do topo ================= */
const ccIn = $('#ccIn'), pal = $('#pal');
let palItems = [], palSel = 0, palTimer = 0;
const allCommands = () => [
  ...CMDS.map((c) => ({ t: t(c.t), k: keyFor(c.id), run: c.run })),
  ...customCmds().map((c) => ({ t: c.label, k: c.k, run: c.run })),
  ...Object.entries(SHELL_NAME).filter(([k]) => WIN || k === 'bash').map(([k, n]) => ({ t: t('cmd.newTermOf', { n }), run: () => newTerminal(k) })),
  ...THEMES.map((th) => ({ t: t('cmd.themeOf', { n: th.n }), run: () => setSetting('theme', th.id) })),
  ...NexExts.commands(),
  ...NexVsx.themes().map((th) => ({ t: t('cmd.themeOf', { n: th.label + ' · VS Code' }), run: () => useExtTheme(th.key) })),
  { t: t('vsx.iconsOf', { n: t('vsx.iconsDefault') }), run: () => useIconTheme('') },
  ...NexVsx.iconThemes().map((it) => ({ t: t('vsx.iconsOf', { n: it.label }), run: () => useIconTheme(it.key) })),
  ...Object.entries(I18N.LANGS).map(([k, n]) => ({ t: t('cmd.languageOf', { n }), run: () => setSetting('lang', k) }))
];
function fuzzy(q, s) {
  const a = norm(q), b = norm(s); let i = 0, score = 0, last = -2; const hits = [];
  for (let j = 0; j < b.length && i < a.length; j++) if (b[j] === a[i]) { score += j === last + 1 ? 3 : 1; if (j === 0 || /[\/._ :-]/.test(b[j - 1])) score += 2; hits.push(j); last = j; i++; }
  return i === a.length ? { score: score - b.length * 0.02, hits } : null;
}
const markHits = (s, hits) => [...s].map((c, i) => (hits.includes(i) ? `<mark>${esc(c)}</mark>` : esc(c))).join('');
function openPal(prefix) { if (prefix != null) ccIn.value = prefix; pal.hidden = false; ccIn.focus(); const n = ccIn.value.length; ccIn.setSelectionRange(n, n); updatePal(); }
function closePal() { pal.hidden = true; ccIn.value = ''; ccIn.blur(); }
async function updatePal() {
  const v = ccIn.value; let mode = 'files', q = v;
  if (v.startsWith('>')) { mode = 'cmd'; q = v.slice(1).trim(); } else if (v.startsWith(':')) { mode = 'line'; q = v.slice(1).trim(); } else if (v.startsWith('@')) { mode = 'sym'; q = v.slice(1).trim(); } else if (v.startsWith('%')) { mode = 'text'; q = v.slice(1).trim(); } else if (v.startsWith('?')) mode = 'help';
  $('#palH').innerHTML = t({ files: 'pal.files', cmd: 'pal.cmd', line: 'pal.line', sym: 'pal.sym', text: 'pal.text', help: 'pal.help' }[mode]);
  let items = [];
  if (mode === 'files') {
    if (!P) items = [{ html: `<span class="d">${esc(t('ex.noFolder'))}</span> ${esc(t('cmd.openFolder'))}`, run: openFolder }];
    else {
      const files = P.files.filter((f) => !f.dir);
      const list = q ? files.map((f) => { const name = baseName(f.p); const m = fuzzy(q, name) || fuzzy(q, f.p); return m ? { f, name, m: fuzzy(q, name), s: m.score } : null; }).filter(Boolean).sort((a, b) => b.s - a.s).slice(0, 60) : files.slice(0, 60).map((f) => ({ f, name: baseName(f.p) }));
      items = list.map(({ f, name, m }) => ({ html: `${fileIcon(f.p)}<span>${m ? markHits(name, m.hits) : esc(name)}</span><span class="d">${esc(parentOf(f.p))}</span>`, run: () => openPath(f.p, true, null, true) }));
    }
  } else if (mode === 'cmd') {
    items = allCommands().map((c) => ({ c, m: q ? fuzzy(q, c.t) : { score: 0, hits: [] } })).filter((x) => x.m).sort((a, b) => b.m.score - a.m.score).map(({ c, m }) => ({ html: `<span>${markHits(c.t, m.hits)}</span>${c.k ? `<kbd>${esc(c.k)}</kbd>` : ''}`, run: c.run }));
  } else if (mode === 'line') {
    const [ln, col] = q.split(':').map(Number), editor = currentEditor(), model = editor.getModel();
    items = !model ? [{ html: `<span class="d">${esc(t('pal.noFile'))}</span>`, run: () => {} }] : ln ? [{ html: `${esc(t('pal.goLine', { l: ln }))}${col ? ':' + col : ''} <span class="d">${esc(t('pal.of', { n: model.getLineCount() }))}</span>`, run: () => { editor.setPosition({ lineNumber: ln, column: col || 1 }); editor.revealLineInCenter(ln); editor.focus(); } }] : [{ html: `<span class="d">${esc(t('pal.typeLine', { n: model.getLineCount() }))}</span>`, run: () => {} }];
  } else if (mode === 'sym') {
    const editor = currentEditor(), model = editor.getModel(); const syms = [];
    if (model) model.getLinesContent().forEach((l, i) => { const m = l.match(/(?:function|def|class|fun|fn|func|interface|struct|const|let|var|val)\s+([A-Za-z_$][\w$]*)/) || l.match(/^\s*([.#]?[\w-][\w\s.#:>,-]*?)\s*\{\s*$/) || l.match(/\bid="([^"]+)"/); if (m) syms.push({ n: m[1].trim(), line: i + 1, k: (l.match(/function|def|class|fun|fn|func|interface|struct|const|let|var|val/) || ['css'])[0] }); });
    items = model ? syms.map((s) => ({ s, m: q ? fuzzy(q, s.n) : { hits: [] } })).filter((x) => x.m).map(({ s, m }) => ({ html: `${SYM_ICON}<span>${markHits(s.n, m.hits)}</span><span class="d">${esc(s.k)}</span><kbd>${s.line}</kbd>`, run: () => { editor.setPosition({ lineNumber: s.line, column: 1 }); editor.revealLineInCenter(s.line); editor.focus(); } })) : [{ html: `<span class="d">${esc(t('pal.noFile'))}</span>`, run: () => {} }];
  } else if (mode === 'text') {
    clearTimeout(palTimer);
    if (!P || q.length < 2) items = [{ html: `<span class="d">${esc(P ? t('pal.min2') : t('ex.openProjectFirst'))}</span>`, run: () => {} }];
    else { palTimer = setTimeout(async () => { const res = await nex.searchText(P.root, q); if (ccIn.value.slice(1).trim() !== q) return; drawPal(res.map((r) => ({ html: `${fileIcon(r.p)}<span>${esc(r.text)}</span><span class="d">${esc(r.p)}:${r.line}</span>`, run: () => openPath(r.p, true, r.line) }))); }, 200); items = [{ html: `<span class="d">${esc(t('pal.searching'))}</span>`, run: () => {} }]; }
  } else {
    items = [['', 'pal.h.files'], ['>', 'pal.h.cmd'], [':', 'pal.h.line'], ['@', 'pal.h.sym'], ['%', 'pal.h.text']].map(([p, d]) => ({ html: `<b style="color:var(--acc2);width:20px">${esc(p || '…')}</b><span>${esc(t(d))}</span>`, run: () => openPal(p), keep: true }));
  }
  drawPal(items);
}
function drawPal(items) { palItems = items; palSel = 0; $('#palL').innerHTML = items.length ? items.map((it, i) => `<li data-i="${i}" class="${i === 0 ? 'on' : ''}" role="option">${it.html}</li>`).join('') : `<li class="empty">${esc(t('pal.none'))}</li>`; }
function palMove(d) { if (!palItems.length) return; palSel = (palSel + d + palItems.length) % palItems.length; $$('#palL li').forEach((li, i) => li.classList.toggle('on', i === palSel)); $('#palL li.on')?.scrollIntoView({ block: 'nearest' }); }
function palRun(i) { const it = palItems[i]; if (!it) return; if (!it.keep) closePal(); it.run(); }
ccIn.addEventListener('focus', () => { if (pal.hidden) openPal(); });
ccIn.addEventListener('input', updatePal);
ccIn.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); palMove(1); } else if (e.key === 'ArrowUp') { e.preventDefault(); palMove(-1); } else if (e.key === 'Enter') { e.preventDefault(); palRun(palSel); } });
ccIn.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== ccIn) { pal.hidden = true; ccIn.value = ''; } }, 120));
$('#palL').addEventListener('mousedown', (e) => { e.preventDefault(); const li = e.target.closest('[data-i]'); if (li) palRun(+li.dataset.i); });

/* ================= Boas-vindas ================= */
/* tela inicial: continuar de onde parou, começar algo novo, recentes e novidades */
function agoText(at) {
  if (!at) return '';
  const m = Math.round((Date.now() - at) / 60000);
  if (m < 1) return t('w.agoNow'); if (m < 60) return t('w.agoMin', { n: m });
  const h = Math.round(m / 60); if (h < 24) return t('w.agoH', { n: h });
  const d = Math.round(h / 24); return d === 1 ? t('w.agoYesterday') : t('w.agoD', { n: d });
}
const monoColor = (name) => { let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360; return `hsl(${h} 55% 42%)`; };
function renderWelcome(group = activeGroup()) {
  const [cur, ...old] = CHANGELOG;
  const hour = new Date().getHours(), greet = t(hour < 12 ? 'w.morning' : hour < 18 ? 'w.afternoon' : 'w.evening');
  const name = (p) => p.split(/[\\/]/).filter(Boolean).pop() || p;
  const recentInfo = recent.map((r) => ({ r, ps: pstate[r] || {} })).sort((a, b) => (b.ps.at || 0) - (a.ps.at || 0));
  const last = recentInfo[0];
  const lastFiles = last ? [...new Set((last.ps.groups || []).flatMap((g) => (g.tabs || []).map((x) => x.p)))].slice(0, 5) : [];
  const loose = (store.looseFiles || []).slice(-5).reverse();
  const action = (cmd, icon, label, hint) => `<button class="w2-act" data-w="${cmd}"><span class="w2-ic">${icon}</span><span><b>${esc(label)}</b><small>${esc(hint)}</small></span><kbd>${esc(keyFor(cmd) || '')}</kbd></button>`;
  const I = (d) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  group.view.innerHTML = `<div class="w2">
  <header class="w2-top"><div class="w2-brand"><svg width="30" height="30" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 3l18 10.5v21L24 45 6 34.5v-21z" fill="none" stroke="var(--acc2)" stroke-width="2.6"/><path d="M17 32V16l14 16V16" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg><div><h1>${esc(greet)}</h1><p>${esc(t('w.sub2'))}</p></div></div><span class="w2-ver">NEXCODE ${esc(VERSION)}</span></header>
  <div class="w2-grid">
    <section class="w2-main">
      ${last ? `<div class="w2-cont"><div class="w2-cont-h"><span class="w2-label">${esc(t('w.continue'))}</span><span class="w2-when">${esc(agoText(last.ps.at))}</span></div>
        <button class="w2-cont-p" data-r="${esc(last.r)}"><i class="w2-mono" style="background:${monoColor(name(last.r))}">${esc(name(last.r)[0].toUpperCase())}</i><span><b>${esc(name(last.r))}</b><small>${esc(last.r)}</small></span><span class="w2-open">${esc(t('w.openProject'))}</span></button>
        ${lastFiles.length ? `<div class="w2-files">${lastFiles.map((f) => `<button class="w2-file" data-r="${esc(last.r)}" data-f="${esc(f)}">${fileIcon(f)}<span>${esc(baseName(f))}</span></button>`).join('')}</div>` : ''}</div>` : `<div class="w2-cont empty"><span class="w2-label">${esc(t('w.firstTime'))}</span><p>${esc(t('w.firstTimeD'))}</p></div>`}
      <h2 class="w2-h">${esc(t('w.recent'))}</h2>
      <div class="w2-rec">${recentInfo.slice(last ? 1 : 0, 9).map(({ r, ps }) => `<button data-r="${esc(r)}"><i class="w2-mono sm" style="background:${monoColor(name(r))}">${esc(name(r)[0].toUpperCase())}</i><span class="w2-rn"><b>${esc(name(r))}</b><small>${esc(r)}</small></span>${(ps.langs || []).length ? `<span class="w2-langs">${ps.langs.slice(0, 3).map((l) => `<em>${esc(l)}</em>`).join('')}</span>` : ''}<span class="w2-when">${esc(agoText(ps.at))}</span></button>`).join('') || `<p class="w2-none">${esc(recentInfo.length ? t('w.onlyOne') : t('w.noRecent'))}</p>`}</div>
      ${loose.length ? `<h2 class="w2-h">${esc(t('w.looseFiles'))}</h2><div class="w2-rec loose">${loose.map((f) => `<button data-loose="${esc(f)}">${fileIcon(f)}<span class="w2-rn"><b>${esc(baseName(f))}</b><small>${esc(f)}</small></span></button>`).join('')}</div>` : ''}
    </section>
    <aside class="w2-side">
      <h2 class="w2-h">${esc(t('w.start'))}</h2>
      <div class="w2-acts">
        ${action('project.new', I('<path d="M12 5v14M5 12h14"/>'), t('cmd.newProject'), t('w.newHint'))}
        ${action('ai.newProject', I('<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z"/>'), t('aip.cmdShort'), t('aip.hint'))}
        ${action('file.openFolder', I('<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>'), t('cmd.openFolder'), t('w.folderHint'))}
        ${action('file.openFile', I('<path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5"/>'), t('cmd.openFile'), t('w.fileHint'))}
        ${action('git.clone', I('<circle cx="6" cy="6" r="2.2"/><circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="8" r="2.2"/><path d="M6 8.2v7.6M18 10.2c0 3.4-3.4 4-9.8 5.8"/>'), t('gd.cloneT'), t('w.cloneHint'))}
      </div>
      <div class="w2-tips"><button data-w="help.tour">${esc(t('tour.cmd'))}<kbd></kbd></button><button data-w="go.file">${esc(t('w.search'))}<kbd>${esc(keyFor('go.file'))}</kbd></button><button data-w="view.palette">${esc(t('w.palette'))}<kbd>${esc(keyFor('view.palette'))}</kbd></button><button data-w="pref.settings">${esc(t('cmd.settings'))}<kbd>${esc(keyFor('pref.settings'))}</kbd></button></div>
      <div class="w2-news"><div class="w2-news-h"><b>${esc(t('w.news', { v: cur.v }))}</b><span>${esc(cur.title)}</span></div><ul>${cur.items.slice(0, 4).map((i) => `<li>${esc(newsSplit(i).title)}</li>`).join('')}</ul>
        <button class="btn sm w2-news-all" data-w="help.news">${esc(t('nw.all', { n: cur.items.length }))}</button></div>
    </aside>
  </div>
  <label class="wshow"><input type="checkbox" id="wShow"${SET.showWelcome ? ' checked' : ''}> ${esc(t('w.show'))}</label></div>`;
  group.view.querySelector('#wShow').addEventListener('change', (e) => { SET.showWelcome = e.target.checked; saveSettings(); });
}

/* ================= Novidades da versão ================= */
/* cada item do histórico vira um cartão: título curto + explicação + categoria pelo assunto */
function newsSplit(text) {
  const s = String(text);
  const m = /^(.{6,110}?)(?::\s|\s—\s)([\s\S]+)$/.exec(s);
  const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  if (m && !/https?$/.test(m[1])) { const ex = (m[1].match(/\(([^)]*)\)\s*$/) || [])[1] || ''; return { title: m[1].replace(/\s*\([^)]*\)\s*$/, '').trim(), extra: ex ? cap(ex) : '', body: cap(m[2].trim()) }; }
  const cut = s.search(/[.;](\s|$)/);
  return cut > 10 && cut < 120 ? { title: s.slice(0, cut), extra: '', body: s.slice(cut + 1).trim() } : { title: s.length > 90 ? s.slice(0, 88).replace(/\s+\S*$/, '') + '…' : s, extra: '', body: s.length > 90 ? s : '' };
}
const NEWS_CATS = [
  ['fix', /^corre[çc]|corrigid|consert|\bbug\b|n[ãa]o funcionava/i],
  ['git', /github|\bgit\b|commit|reposit[óo]ri|pull request|branch/i],
  ['ai', /\bIA\b|NEX IA|intelig[êe]ncia|\bAI\b/],
  ['cloud', /ao vivo|trabalhar junto|t[úu]nel|nuvem|sincroniza|backup|\bcontas?\b/i],
  ['term', /terminal|venv|powershell/i],
  ['sites', /\bsites?\b|modelo|landing|card[áa]pio|portf[óo]lio|cat[áa]logo|painel/i],
  ['theme', /\btemas?\b|cores|visual/i],
  ['db', /banco de dados|sqlite|postgres|mysql|\bSQL\b/i],
  ['tests', /\btestes?\b/i],
  ['preview', /pr[ée]via|markdown|csv/i]
];
const NEWS_IC = { fix: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>', git: '<circle cx="6" cy="6" r="2.2"/><circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="8" r="2.2"/><path d="M6 8.2v7.6M18 10.2c0 3.4-3.4 4-9.8 5.8"/>', ai: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z"/>', cloud: '<path d="M7 18a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.4 1.6A3.8 3.8 0 0 1 17 18z"/>', term: '<rect x="3" y="4.5" width="18" height="15" rx="2"/><path d="m7 9.5 3 2.5-3 2.5M12.5 15H17"/>', sites: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 20V9"/>', theme: '<circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="9.5" r="1.3"/><circle cx="12" cy="7.5" r="1.3"/><circle cx="15.5" cy="9.5" r="1.3"/><path d="M12 21a2.5 2.5 0 0 1 0-5h1.5a3 3 0 0 0 3-3"/>', db: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>', tests: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/>', preview: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', editor: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>' };
const newsCat = (text) => { const title = newsSplit(text).title; return (NEWS_CATS.find(([, re]) => re.test(title)) || NEWS_CATS.find(([, re]) => re.test(text)) || ['editor'])[0]; };
function renderNews(tb, group) {
  const view = group.view;
  const sel = CHANGELOG.find((c) => c.v === tb.v) || CHANGELOG[0];
  const q = norm(tb.q || '');
  const svg = (k) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${NEWS_IC[k] || NEWS_IC.editor}</svg>`;
  const card = (item, i, featured) => {
    const p = newsSplit(item), c = newsCat(item);
    return `<article class="nw-card nw-${c}${featured ? ' nw-feat' : ''}"><div class="nw-card-h"><span class="nw-ic">${svg(c)}</span><span class="nw-cat">${esc(t('nw.c.' + c))}</span></div><h3>${esc(p.title)}</h3>${p.extra ? `<p class="nw-extra">${esc(p.extra)}</p>` : ''}${p.body ? `<p>${esc(p.body)}</p>` : ''}</article>`;
  };
  let body;
  if (q) {
    const hits = CHANGELOG.flatMap((c) => c.items.filter((i) => norm(i).includes(q)).map((i) => ({ c, i })));
    body = `<h2 class="nw-res">${esc(t('nw.results', { n: hits.length, q: tb.q }))}</h2><div class="nw-grid">${hits.map(({ c, i }) => card(i, 0, false).replace('<span class="nw-cat">', `<span class="nw-ver">${esc(c.v)}</span><span class="nw-cat">`)).join('') || `<p class="mute">${esc(t('nw.none'))}</p>`}</div>`;
  } else {
    const cats = [...new Set(sel.items.map(newsCat))];
    body = `<header class="nw-head"><div><span class="nw-badge${sel === CHANGELOG[0] ? ' cur' : ''}">${esc(sel === CHANGELOG[0] ? (sel.v === VERSION ? t('nw.installed') : t('nw.latest')) : t('nw.older'))}</span><h1>NEXCODE ${esc(sel.v)}</h1><p class="nw-title">${esc(sel.title)}</p><p class="mute">${esc(sel.date)} · ${esc(t('nw.count', { n: sel.items.length }))}</p></div>
      <div class="nw-cats">${cats.map((c) => `<span class="nw-chip nw-${c}">${svg(c)}${esc(t('nw.c.' + c))}</span>`).join('')}</div></header>
      ${t('w.newsLang') ? `<p class="nw-lang">${esc(t('w.newsLang'))}</p>` : ''}
      <div class="nw-grid">${sel.items.map((i, n) => card(i, n, n === 0 && sel.items.length > 2)).join('')}</div>`;
  }
  const focusQ = document.activeElement?.id === 'nwQ';
  view.innerHTML = `<div class="nw"><aside class="nw-side"><input class="t" id="nwQ" placeholder="${esc(t('nw.search'))}" value="${esc(tb.q || '')}"><nav aria-label="${esc(t('nw.versions'))}">${CHANGELOG.map((c, i) => `<button class="nw-v${!q && c === sel ? ' on' : ''}" data-nwv="${esc(c.v)}"><b>${esc(c.v)}${i === 0 ? ` <i>${esc(t('nw.new'))}</i>` : ''}</b><span>${esc(c.title)}</span></button>`).join('')}</nav>
      <div class="nw-side-f"><button class="btn sm" data-nwgh>${esc(t('nw.github'))}</button><label class="gd-chk"><input type="checkbox" id="nwShow"${SET.showNews !== false ? ' checked' : ''}> ${esc(t('nw.show'))}</label></div></aside>
    <main class="nw-main">${body}</main></div>`;
  if (focusQ) { const i = view.querySelector('#nwQ'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
  view.onclick = (e) => {
    const v = e.target.closest('[data-nwv]'); if (v) { tb.v = v.dataset.nwv; tb.q = ''; renderNews(tb, group); view.querySelector('.nw-main').scrollTop = 0; return; }
    if (e.target.closest('[data-nwgh]')) nex.openUrl(`https://github.com/RaySousa99/NEXCODE/releases/tag/v${sel.v}`, SET.browser).catch(() => {});
  };
  view.oninput = (e) => { if (e.target.id === 'nwQ') { tb.q = e.target.value; renderNews(tb, group); } };
  view.onchange = (e) => { if (e.target.id === 'nwShow') { SET.showNews = e.target.checked; saveSettings(); } };
}

/* ================= Configurações ================= */
const SECTIONS = () => [
  { id: 'language', items: [{ k: 'lang', type: 'select', opts: I18N.LANGS }] },
  { id: 'editor', items: [
    { k: 'fontSize', type: 'range', min: 10, max: 26, unit: 'px' }, { k: 'fontFamily', type: 'select', opts: { cascadia: 'Cascadia Code', consolas: 'Consolas', jetbrains: 'JetBrains Mono', fira: 'Fira Code' } },
    { k: 'tabSize', type: 'select', opts: { 2: t('opt.spaces2'), 4: t('opt.spaces4') } }, { k: 'wrap', type: 'toggle' }, { k: 'minimap', type: 'toggle' }, { k: 'minimapSize', type: 'select', opts: { normal: t('mm.normal'), large: t('mm.large'), fill: t('mm.fill') } }, { k: 'lineNumbers', type: 'toggle' },
    { k: 'cursorStyle', type: 'select', opts: { line: t('opt.line'), block: t('opt.block'), underline: t('opt.underline') } }, { k: 'smoothCaret', type: 'toggle' }] },
  { id: 'smart', items: ['inlineSuggest', 'aiInline', 'suggestions', 'autoCloseBrackets', 'autoHtmlClose', 'autoHtmlTags', 'autoFixTypos', 'autoCorrectText', 'autoSemicolon', 'autoCloseLine', 'pythonColon'].map((k) => ({ k, type: 'toggle' })) },
  { id: 'format', items: ['formatOnPaste', 'formatOnType', 'formatOnSave'].map((k) => ({ k, type: 'toggle' })) },
  { id: 'look', items: [{ k: 'theme', type: 'theme' }] },
  { id: 'terminal', items: [{ k: 'shell', type: 'select', opts: { powershell: 'PowerShell', cmd: 'Prompt de Comando', bash: 'Git Bash' } }, { k: 'venv', type: 'toggle' }, { k: 'termFontSize', type: 'range', min: 10, max: 22, unit: 'px' }, { k: 'termCursorBlink', type: 'toggle' }] },
  { id: 'files', items: [{ k: 'autosave', type: 'toggle' }, { k: 'autosaveWhen', type: 'select', opts: { delay: t('as.delay'), focus: t('as.focus') } }, { k: 'autosaveDelay', type: 'range', min: 300, max: 3000, step: 100, unit: 'ms' }, { k: 'base', type: 'folder' }, { k: 'spaceMode', type: 'select', opts: { hifen: t('sp.hifen'), under: t('sp.under'), pascal: t('sp.pascal'), manter: t('sp.manter') } }, { k: 'reopenLast', type: 'toggle' }, { k: 'showWelcome', type: 'toggle' }] },
  { id: 'run', items: [{ k: 'browser', type: 'select', opts: { padrao: t('opt.defaultBrowser'), chrome: 'Google Chrome', edge: 'Microsoft Edge', firefox: 'Firefox' } }, { k: 'port', type: 'number', min: 1024, max: 65000 }, { k: 'saveBeforeRun', type: 'toggle' }, { k: 'clearOnRun', type: 'toggle' }] },
  { id: 'sync', items: [{ k: '_sync', type: 'sync' }] },
  { id: 'keys', items: [{ k: '_keys', type: 'keys' }] },
  { id: 'custom', items: [{ k: '_custom', type: 'custom' }] },
  { id: 'about', items: [{ k: '_about', type: 'about' }] }
];
const itTitle = (it) => (it.k.startsWith('_') ? '' : t('set.' + it.k));
const itDesc = (it) => { const d = t('set.' + it.k + '.d'); return d === 'set.' + it.k + '.d' ? '' : d; };
let setQuery = '', kbFilter = '', kbView = 'all', setChangedOnly = false;
const isChanged = (k) => k in DEF && JSON.stringify(SET[k]) !== JSON.stringify(DEF[k]);
const defLabel = (it) => { const v = DEF[it.k]; if (it.type === 'toggle') return t(v ? 'set.on' : 'set.off'); if (it.opts) return it.opts[v] ?? String(v); return String(v) + (it.unit || ''); };
function themeCard(th) {
  const s = th.syn;
  return `<button type="button" class="thc" data-k="theme" data-v="${th.id}" aria-pressed="${th.id === SET.theme}"><div class="pv2" style="background:${s.bg}"><i style="background:${th.ui.p1};border-right:2px solid ${th.ui.acc2}"></i><pre style="color:${s.fg}"><span style="color:${s.kw}">function</span> <span style="color:${s.fn}">ola</span>() {
  <span style="color:${s.com}">// ${esc(th.n)}</span>
  <span style="color:${s.ctl}">return</span> <span style="color:${s.str}">"oi"</span> + <span style="color:${s.num}">42</span>;
}</pre></div><b>${esc(th.n)}</b></button>`;
}
function keysTable() {
  const q = norm(kbFilter || setQuery);
  const all = [...CMDS.map((c) => ({ id: c.id, label: t(c.t), key: keyFor(c.id), custom: SET.keys[c.id] !== undefined })), ...customCmds().map((c) => ({ id: c.id, label: c.label, key: c.k, isCustom: true }))];
  const conf = NexVsKeys.conflicts(all);
  const labelOf = (id) => all.find((x) => x.id === id)?.label || id;
  const rows = all.filter((r) => (!q || norm(r.label + ' ' + r.key + ' ' + r.id).includes(q)) && (kbView === 'all' || (kbView === 'set' && r.key) || (kbView === 'mine' && r.custom) || (kbView === 'conf' && conf.has(r.id))));
  const chip = (v, n) => `<button type="button" data-kbview="${v}" aria-pressed="${kbView === v}">${esc(t('kb.v.' + v))}${n != null ? ` <small>${n}</small>` : ''}</button>`;
  return `<div class="kbtools"><input class="t" id="kbF" placeholder="${esc(t('kb.filter'))}" value="${esc(kbFilter)}"><button class="btn sm" data-kbimport>${esc(t('kb.import'))}</button><button class="btn sm" data-kbreset="*">${esc(t('kb.resetAll'))}</button></div>
  <div class="seg kbviews">${chip('all')}${chip('set')}${chip('mine', all.filter((r) => r.custom).length)}${chip('conf', conf.size)}</div>
  <div class="kbwrap"><table class="kbt"><thead><tr><th>${esc(t('kb.cmd'))}</th><th>${esc(t('kb.key'))}</th><th></th></tr></thead><tbody>${rows.length ? rows.map((r) => `<tr${conf.has(r.id) ? ' class="kbconf"' : ''}><td><span class="kbl">${esc(r.label)}</span><div class="grp">${esc(r.id)}</div>${conf.has(r.id) ? `<div class="kbcw">${esc(t('kb.conflictW', { c: conf.get(r.id).map(labelOf).join(', ') }))}</div>` : ''}</td><td><button class="kbtn${r.key ? '' : ' empty'}${r.custom ? ' custom' : ''}" data-kb="${esc(r.id)}">${esc(r.key || t('kb.none'))}</button></td><td>${r.custom ? `<button class="btn sm" data-kbreset="${esc(r.id)}">${esc(t('kb.reset'))}</button>` : ''}</td></tr>`).join('') : `<tr><td colspan="3" class="kbnone">${esc(t('kb.noneFound'))}</td></tr>`}</tbody></table></div>`;
}
function customEditor() {
  const list = SET.custom || [];
  return `<p style="color:var(--mute);font-size:13px;margin:4px 0">${esc(t('cu.vars'))}</p><div class="cust">${list.length ? list.map((c) => `<div class="crow" data-cu="${esc(c.id)}"><input class="t" data-cf="name" value="${esc(c.name)}" placeholder="${esc(t('cu.exName'))}" aria-label="${esc(t('cu.name'))}"><input class="t mono" data-cf="cmd" value="${esc(c.cmd)}" placeholder="${esc(t('cu.exCmd'))}" aria-label="${esc(t('cu.cmd'))}"><button class="kbtn${c.key ? '' : ' empty'}" data-kb="custom.${esc(c.id)}">${esc(c.key || t('kb.none'))}</button><button class="btn sm" data-curm="${esc(c.id)}">${esc(t('cu.remove'))}</button></div>`).join('') : `<p style="color:var(--mute)">${esc(t('cu.empty'))}</p>`}</div><button class="btn pri sm" id="cuAdd" style="margin-top:10px">+ ${esc(t('cu.add'))}</button>`;
}
function settingControl(it) {
  const v = SET[it.k];
  if (it.type === 'toggle') return `<input type="checkbox" class="sw" data-k="${it.k}"${v ? ' checked' : ''} aria-label="${esc(itTitle(it))}">`;
  if (it.type === 'range') return `<div class="rng"><input type="range" data-k="${it.k}" min="${it.min}" max="${it.max}" step="${it.step || 1}" value="${v}" aria-label="${esc(itTitle(it))}"><output>${v}${it.unit || ''}</output></div>`;
  if (it.type === 'number') return `<input class="t mono" type="number" data-k="${it.k}" min="${it.min}" max="${it.max}" value="${v}" style="width:110px">`;
  if (it.type === 'select') return `<div class="seg">${Object.entries(it.opts).map(([o, n]) => `<button type="button" data-k="${it.k}" data-v="${o}" aria-pressed="${String(v) === o}">${esc(n)}</button>`).join('')}</div>`;
  if (it.type === 'folder') return `<div class="pathrow" style="min-width:min(420px,50vw)"><input class="t mono" data-k="${it.k}" value="${esc(v)}"><button class="btn" data-pick="${it.k}">${esc(t('s.browse'))}</button></div>`;
  if (it.type === 'theme') return `<div class="thgrid">${THEMES.map(themeCard).join('')}</div><div class="thacts"><button class="btn sm" data-theme-new>${esc(t('te.new'))}</button>${T[SET.theme]?.custom ? `<button class="btn sm" data-theme-edit>${esc(t('te.editCur', { n: T[SET.theme].n }))}</button>` : ''}<button class="btn sm" data-theme-import>${esc(t('te.import'))}</button></div>`;
  if (it.type === 'keys') return keysTable();
  if (it.type === 'sync') return syncPanel();
  if (it.type === 'custom') return customEditor();
  if (it.type === 'about') return `<p>${esc(t('ab.version', { v: VERSION }))} · Electron + Monaco + xterm.js</p><p>${esc(t('ab.made'))}</p><p style="color:var(--mute)">${esc(t('ab.term', { m: t(info.ptyMode === 'pty' ? 'ab.full' : 'ab.simple') }))}</p><p><button class="btn sm" data-w="help.repo">${esc(t('cmd.repo'))}</button></p>`;
  return '';
}
const hl = (s) => { if (!setQuery) return esc(s); const i = norm(s).indexOf(norm(setQuery)); return i < 0 ? esc(s) : esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + setQuery.length)) + '</mark>' + esc(s.slice(i + setQuery.length)); };
function renderSettings(section, group = activeGroup()) {
  const view = group.view;
  if (!view.querySelector('.set')) {
    view.innerHTML = `<div class="set"><nav class="snav" id="snav"></nav><div class="smain"><div class="shead"><h1>${esc(t('s.title'))}</h1><div class="ssearch"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="7" cy="7" r="4.6"/><path d="M10.5 10.5L14 14"/></svg><input id="setQ" placeholder="${esc(t('s.search'))}" autocomplete="off" value="${esc(setQuery)}"></div><button type="button" class="btn sm schanged" id="setChanged" aria-pressed="false"></button></div><div class="sscroll" id="sscroll"></div></div></div>`;
    view.querySelector('#setQ').addEventListener('input', (e) => { setQuery = e.target.value.trim(); drawSettings(group); });
    view.querySelector('#sscroll').addEventListener('scroll', () => spy(group));
    view.querySelector('#setChanged').addEventListener('click', () => { setChangedOnly = !setChangedOnly; drawSettings(group); });
  }
  drawSettings(group);
  if (section) setTimeout(() => { view.querySelector('#sec-' + section)?.scrollIntoView({ block: 'start' }); }, 30);
}
function drawSettings(group = activeGroup()) {
  const view = group.view;
  const q = norm(setQuery);
  const secs = SECTIONS().map((s) => ({ ...s, title: t('sec.' + s.id), desc: (() => { const d = t('sec.' + s.id + '.d'); return d.startsWith('sec.') ? '' : d; })(), list: s.items.filter((it) => !setChangedOnly || isChanged(it.k)).filter((it) => !q || it.type === 'keys' || norm(t('sec.' + s.id) + ' ' + itTitle(it) + ' ' + itDesc(it) + ' ' + Object.values(it.opts || {}).join(' ')).includes(q)) }))
    .filter((s) => s.list.length && (!q || s.list.some((it) => it.type !== 'keys') || norm(keysTable()).includes(q)));
  view.querySelector('#snav').innerHTML = SECTIONS().map((s) => { const c = secs.find((x) => x.id === s.id)?.list.length || 0; return `<button data-sec="${s.id}"${q && !c ? ' style="opacity:.4"' : ''}>${esc(t('sec.' + s.id))}${q ? `<small>${c}</small>` : ''}</button>`; }).join('');
  view.querySelector('#sscroll').innerHTML = secs.length ? secs.map((s) => `<section class="ssec" id="sec-${s.id}"><h2>${esc(s.title)}</h2>${s.desc ? `<p>${esc(s.desc)}</p>` : ''}${s.list.map((it) => `<div class="sitem${['keys', 'about', 'theme', 'custom'].includes(it.type) || it.type === 'sync' ? ' full' : ''}${isChanged(it.k) && it.type !== 'keys' ? ' changed' : ''}"><div>${itTitle(it) ? `<b>${hl(itTitle(it))}${isChanged(it.k) && !['keys', 'custom', 'about'].includes(it.type) ? `<button class="sreset" data-sreset="${it.k}" title="${esc(t('s.resetOne', { v: defLabel(it) }))}">${esc(t('s.changed'))} · ↺</button>` : ''}</b>` : ''}${itDesc(it) ? `<p>${hl(itDesc(it))}</p>` : ''}</div>${settingControl(it)}</div>`).join('')}</section>`).join('') : `<div class="snone">${esc(setChangedOnly && !q ? t('s.noneChanged') : t('s.none', { q: setQuery }))}</div>`;
  const nChanged = Object.keys(DEF).filter((k) => isChanged(k) && SECTIONS().some((sx) => sx.items.some((it) => it.k === k))).length;
  const chb = view.querySelector('#setChanged'); if (chb) { chb.textContent = t('s.onlyChanged', { n: nChanged }); chb.setAttribute('aria-pressed', String(setChangedOnly)); chb.disabled = !nChanged && !setChangedOnly; }
  const kf = view.querySelector('#kbF'); if (kf) kf.addEventListener('input', (e) => { kbFilter = e.target.value; const pos = e.target.selectionStart; drawSettings(group); const k2 = view.querySelector('#kbF'); k2.focus(); k2.setSelectionRange(pos, pos); });
  spy(group);
}
function spy(group = activeGroup()) {
  const view = group.view, sc = view.querySelector('#sscroll'); if (!sc) return;
  const sections = [...view.querySelectorAll('.ssec')];
  let cur = null; for (const s of sections) if (s.offsetTop - sc.offsetTop <= sc.scrollTop + 40) cur = s.id.slice(4);
  cur = cur || sections[0]?.id.slice(4);
  view.querySelectorAll('#snav button').forEach((b) => b.classList.toggle('on', b.dataset.sec === cur));
}
function setSetting(k, v) {
  if (typeof DEF[k] === 'number') v = Number(v);
  if (k === 'lang') { SET.lang = v; nex.store.set({ settings: SET }).then(() => { toast(t('t.langReload'), 'info'); setTimeout(() => location.reload(), 500); }); return; }
  SET[k] = v; saveSettings();
  if (k === 'autoCorrectText') nex.notes.lang(ntLang(), v !== false).catch(() => {});
  for (const group of groups.values()) group.editor.updateOptions(editorOpts());
  if (k === 'tabSize') for (const d of docs.values()) if (d.model.getLanguageId() !== 'python') d.model.updateOptions({ tabSize: v });
  if (k === 'theme') { applyTheme(v); if (P?.config) { P.config.tema = v; nex.write(P.root, '.nexcode/projeto.json', JSON.stringify(P.config, null, 2) + '\n'); } for (const group of groups.values()) if (activeTab(group)?.kind === 'settings') group.view.querySelectorAll('.thc').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === v)); }
  for (const tm of terms.values()) { tm.xt.options.fontSize = SET.termFontSize; tm.xt.options.cursorBlink = SET.termCursorBlink; tm.xt.options.fontFamily = FONTS[SET.fontFamily]; }
  fitTerm(); renderStatus();
}
/* ---------- NEX IA: documentação (README e comentários do arquivo) ---------- */
function aiReadme() {
  if (!P) { toast(t('t.noProject'), 'info'); return; }
  const has = P.files.some((f) => /^readme\.md$/i.test(f.p));
  askAi(t(has ? 'doc.pReadmeUpdate' : 'doc.pReadme', { n: P.name }));
}
function aiDocFile() {
  const tb = focusedTab();
  if (!P || tb?.kind !== 'file' || isLoose(tb.p)) { toast(t('doc.needFile'), 'info'); return; }
  askAi(t('doc.pFile', { f: tb.p }));
}
/* ---------- NEX IA cria o projeto inteiro: descreve, revisa os arquivos e só então cria ---------- */
const AIP_EXAMPLES = ['aip.ex1', 'aip.ex2', 'aip.ex3', 'aip.ex4'];
function openAiProject() {
  const group = activeGroup();
  let tb = allTabs().find((x) => x.kind === 'aiProject');
  if (!tb) { tb = { id: 'aiProject', kind: 'aiProject', stage: 'ask', desc: '', base: SET.base || info.defaultBase, sel: new Set(), view: '', token: 0, stack: 'auto', extras: new Set(['design']), keep: new Set(), notes: '' }; group.tabs.push(tb); }
  const owner = [...groups.values()].find((g) => g.tabs.includes(tb)) || group;
  activate(tb.id, false, owner.id);
}
async function aiProviderNow() {
  const st = await nex.ai.status().catch(() => null);
  const pid = SET.aiProvider || 'anthropic';
  const prov = st?.providers?.find((p) => p.id === pid && p.configured) || st?.providers?.find((p) => p.configured);
  if (!prov) return null;
  const model = prov.id === 'anthropic' ? SET.aiModel : ((SET.aiModels || {})[prov.id] || prov.models[0]);
  return { id: prov.id, name: prov.name, model };
}
const AIP_LANG = { javascript: 'js', typescript: 'ts', python: 'py', node: 'js', nodejs: 'js', react: 'js', 'c#': 'cs', csharp: 'cs', golang: 'go', dart: 'dart', flutter: 'dart', gdscript: 'godot', kotlin: 'kotlin', rust: 'rust' };
/* etapa 1: a IA planeja (funcionalidades e arquivos com o papel de cada um) */
async function generateAiProject(tb, group) {
  const desc = tb.desc.trim(); if (desc.length < 8) { tb.err = t('aip.errDesc'); renderAiProject(tb, group); return; }
  const prov = await aiProviderNow();
  if (!prov) { tb.err = t('aip.errNoAi'); renderAiProject(tb, group); showSide('ai'); return; }
  const token = ++tb.token;
  Object.assign(tb, { stage: 'planning', err: '', started: Date.now(), prov });
  renderAiProject(tb, group);
  const timer = aipTimer(tb, group);
  const opts = { stack: tb.stack, extras: [...tb.extras] };
  const r = await nex.ai.once({ system: NexAiProject.planSystemPrompt(SET.lang, opts), user: NexAiProject.planUserPrompt(desc, { notes: tb.notes, previous: tb.notes && tb.plan ? { ...tb.plan, files: tb.plan.files } : null }), max: 8000, fast: false, provider: prov.id, model: prov.model, timeout: 240000 });
  clearInterval(timer);
  if (token !== tb.token) return;
  if (r.error) { Object.assign(tb, { stage: tb.plan ? 'plan' : 'ask', err: aiErrText(r.error) }); renderAiProject(tb, group); return; }
  const plan = NexAiProject.parsePlan(r.text);
  if (plan.error) { Object.assign(tb, { stage: tb.plan ? 'plan' : 'ask', err: t(plan.error === 'NEX_AI_BAD_JSON' ? 'aip.errJson' : 'aip.errFiles') }); renderAiProject(tb, group); return; }
  Object.assign(tb, { stage: 'plan', plan, notes: '', keep: new Set(plan.files.map((f) => f.path)) });
  renderAiProject(tb, group);
}
function aipTimer(tb, group) {
  return setInterval(() => { const el = group.view.querySelector('#aipSecs'); if (el && ['planning', 'building'].includes(tb.stage)) el.textContent = String(Math.round((Date.now() - tb.started) / 1000)); }, 1000);
}
/* etapa 2: escreve os arquivos do plano em lotes; cada lote vê o plano inteiro e o que já foi escrito */
async function buildAiProject(tb, group) {
  const plan = { ...tb.plan, files: tb.plan.files.filter((f) => tb.keep.has(f.path)) };
  if (!plan.files.length) { toast(t('aip.errNone'), 'info'); return; }
  const prov = tb.prov || await aiProviderNow();
  if (!prov) { tb.err = t('aip.errNoAi'); renderAiProject(tb, group); return; }
  const token = ++tb.token;
  const groupsOf = NexAiProject.batches(plan.files);
  Object.assign(tb, { stage: 'building', err: '', started: Date.now(), prov, prog: { done: 0, total: groupsOf.length, files: 0, of: plan.files.length, now: '' } });
  renderAiProject(tb, group);
  const timer = aipTimer(tb, group);
  const opts = { stack: tb.stack, extras: [...tb.extras] };
  const done = {}, dropped = [];
  const ask = async (batch) => {
    const r = await nex.ai.once({ system: NexAiProject.filesSystemPrompt(SET.lang, opts), user: NexAiProject.filesUserPrompt(tb.desc, plan, batch, done), max: prov.id === 'anthropic' ? 16000 : 8000, fast: false, provider: prov.id, model: prov.model, timeout: 300000 });
    if (r.error) return { error: r.error };
    const m = NexAiProject.parseManifest(r.text);
    if (m.error) return { files: [] };
    const want = new Set(batch.map((f) => f.path.toLowerCase()));
    m.dropped.forEach((d) => dropped.push(d));
    return { files: m.files.filter((f) => want.has(f.path.toLowerCase())) };
  };
  for (const batch of groupsOf) {
    if (token !== tb.token) { clearInterval(timer); return; }
    tb.prog.now = batch.map((f) => f.path).join(', '); renderAiBuilding(tb, group);
    let r = await ask(batch);
    if (r.error) { clearInterval(timer); if (token === tb.token) { Object.assign(tb, { stage: 'plan', err: aiErrText(r.error) }); renderAiProject(tb, group); } return; }
    for (const f of r.files) done[f.path] = f.content;
    // o que faltou no lote é pedido de novo, um por vez
    for (const f of batch.filter((x) => !(x.path in done))) {
      if (token !== tb.token) break;
      const again = await ask([f]);
      if (again.files?.[0]) done[f.path] = again.files[0].content; else dropped.push({ path: f.path, why: 'missing' });
    }
    tb.prog.done++; tb.prog.files = Object.keys(done).length; renderAiBuilding(tb, group);
  }
  clearInterval(timer);
  if (token !== tb.token) return;
  const files = plan.files.filter((f) => f.path in done).map((f) => ({ path: f.path, content: done[f.path].replace(/\r\n/g, '\n'), bytes: new TextEncoder().encode(done[f.path]).length }));
  if (!files.length) { Object.assign(tb, { stage: 'plan', err: t('aip.errFiles') }); renderAiProject(tb, group); return; }
  const m = { name: plan.name, summary: plan.summary, run: plan.run, languages: plan.languages, files, dropped: dropped.filter((d) => !(d.path in done)) };
  Object.assign(tb, { stage: 'review', manifest: m, folder: tb.folder || m.name, sel: new Set(files.map((f) => f.path)), view: (files.find((f) => /(^|\/)(index\.html|main\.\w+|app\.\w+|page\.\w+|server\.js|README\.md)$/i.test(f.path)) || files[0]).path });
  renderAiProject(tb, group);
}
function renderAiBuilding(tb, group) {
  const el = group.view.querySelector('.aip-prog'); if (!el) return renderAiProject(tb, group);
  const p = tb.prog;
  el.querySelector('i').style.width = Math.round((p.done / p.total) * 100) + '%';
  el.querySelector('.aip-prog-t').textContent = t('aip.building', { d: p.files, n: p.of });
  el.querySelector('.aip-prog-now').textContent = p.done < p.total ? t('aip.writing', { f: p.now }) : '';
}
async function createAiProject(tb, group) {
  const m = tb.manifest, folder = NexAiProject.slug(tb.folder) || m.name;
  const files = Object.fromEntries(m.files.filter((f) => tb.sel.has(f.path)).map((f) => [f.path, f.content]));
  if (!Object.keys(files).length) { toast(t('aip.errNone'), 'info'); return; }
  const langs = [...new Set(m.languages.map((x) => AIP_LANG[x] || x))];
  files['.nexcode/projeto.json'] = JSON.stringify({ nome: folder, linguagens: langs, criadoPor: 'NEX IA', ...(m.run ? { executar: { cmd: m.run } } : {}) }, null, 2) + '\n';
  tb.stage = 'creating'; renderAiProject(tb, group);
  let root;
  try { root = await nex.createProject({ base: tb.base, folder, files }); }
  catch (err) { Object.assign(tb, { stage: 'review', err: errMsg(err) }); renderAiProject(tb, group); return; }
  closeTab(tb.id, true, group.id);
  toast(t('aip.created', { n: Object.keys(files).length - 1 }), 'ok', 6000);
  await openProject(root, { openMain: true });
}
function renderAiProject(tb, group) {
  const view = group.view;
  const err = tb.err ? `<div class="dj-error aip-err">${esc(tb.err)}</div>` : '';
  if (tb.stage === 'planning' || tb.stage === 'building' || tb.stage === 'creating') {
    const p = tb.prog || {};
    view.innerHTML = `<div class="aip"><div class="aip-busy"><span class="aip-spin" aria-hidden="true"></span><h2>${esc(t(tb.stage === 'planning' ? 'aip.planning' : tb.stage === 'building' ? 'aip.buildingT' : 'aip.creating'))}</h2>${tb.stage !== 'creating' ? `<p>${esc(t(tb.stage === 'planning' ? 'aip.planningD' : 'aip.busyD', { p: tb.prov?.name || '' }))} <b id="aipSecs">0</b> s</p>` : ''}
      ${tb.stage === 'building' ? `<div class="aip-prog"><div class="upd-bar"><i style="width:${Math.round(((p.done || 0) / (p.total || 1)) * 100)}%"></i></div><b class="aip-prog-t">${esc(t('aip.building', { d: p.files || 0, n: p.of || 0 }))}</b><span class="aip-prog-now mute"></span></div>` : ''}
      ${tb.stage !== 'creating' ? `<button class="btn" data-aip="cancel">${esc(t('cancel'))}</button>` : ''}</div></div>`;
    if (tb.stage === 'building') renderAiBuilding(tb, group);
  } else if (tb.stage === 'plan') {
    const pl = tb.plan;
    const stackName = NexAiProject.STACKS[tb.stack]?.l === 'auto' ? (pl.stack || t('aip.stackAuto')) : (NexAiProject.STACKS[tb.stack]?.l || pl.stack);
    view.innerHTML = `<div class="aip aip-plan"><header class="aip-rh"><div><h1>${esc(t('aip.planT'))}</h1><p>${esc(pl.summary)}</p></div>
      <div class="aip-acts"><button class="btn" data-aip="back">${esc(t('aip.adjust'))}</button><button class="btn pri" data-aip="build">✦ ${esc(t('aip.buildGo', { n: tb.keep.size }))}</button></div></header>
      ${err}
      <div class="aip-plan-g">
        <section><h2>${esc(t('aip.features'))}</h2><ul class="aip-feat">${pl.features.map((f) => `<li><span class="aip-ck" aria-hidden="true">✓</span>${esc(f)}</li>`).join('') || `<li>${esc(pl.summary)}</li>`}</ul>
          <dl class="aip-facts"><div><dt>${esc(t('aip.stack'))}</dt><dd>${esc(stackName)}</dd></div>${pl.run ? `<div><dt>${esc(t('aip.run'))}</dt><dd><code>${esc(pl.run)}</code></dd></div>` : ''}<div><dt>${esc(t('aip.folder'))}</dt><dd><code>${esc(pl.name)}</code></dd></div></dl>
          <label class="gd-f aip-notes">${esc(t('aip.notes'))}<textarea class="t" id="aipNotes" rows="3" placeholder="${esc(t('aip.notesPh'))}">${esc(tb.notes || '')}</textarea></label>
          <button class="btn sm" data-aip="replan">${esc(t('aip.replan'))}</button></section>
        <section><h2>${esc(t('aip.filesT', { n: pl.files.length }))}</h2><ul class="aip-pfiles">${pl.files.map((f) => `<li><label><input type="checkbox" data-aip-keep="${esc(f.path)}"${tb.keep.has(f.path) ? ' checked' : ''}><span class="aip-fic">${fileIcon(f.path)}</span><b>${esc(f.path)}</b></label><p>${esc(f.purpose)}</p></li>`).join('')}</ul></section>
      </div></div>`;
  } else if (tb.stage === 'review') {
    const m = tb.manifest, cur = m.files.find((f) => f.path === tb.view) || m.files[0];
    const kb = (n) => (n < 1024 ? n + ' B' : (n / 1024).toFixed(1).replace('.', ',') + ' KB');
    view.innerHTML = `<div class="aip aip-rev"><header class="aip-rh"><div><h1>${esc(t('aip.reviewT'))}</h1><p>${esc(m.summary || '')}</p></div>
      <div class="aip-acts"><button class="btn" data-aip="back">${esc(t('aip.adjust'))}</button><button class="btn" data-aip="again">${esc(t('aip.again'))}</button><button class="btn pri" data-aip="create">${esc(t('aip.create', { n: tb.sel.size }))}</button></div></header>
      ${err}
      <div class="aip-meta"><label class="gd-f">${esc(t('aip.folder'))}<input class="t" id="aipFolder" value="${esc(tb.folder)}" spellcheck="false"></label><div class="gd-f">${esc(t('gd.where'))}<div class="gd-row"><code>${esc(tb.base)}</code><button class="btn sm" data-aip="base">${esc(t('gd.change'))}</button></div></div>${m.run ? `<div class="gd-f">${esc(t('aip.run'))}<code class="aip-run">${esc(m.run)}</code></div>` : ''}</div>
      ${m.dropped.length ? `<p class="aip-drop">${esc(t('aip.dropped', { n: m.dropped.length, l: m.dropped.map((d) => d.path).slice(0, 5).join(', ') }))}</p>` : ''}
      <div class="aip-split"><ul class="aip-files" role="listbox">${m.files.map((f) => `<li class="${f.path === cur.path ? 'on' : ''}" data-aip-view="${esc(f.path)}"><input type="checkbox" data-aip-sel="${esc(f.path)}"${tb.sel.has(f.path) ? ' checked' : ''} aria-label="${esc(t('aip.include', { f: f.path }))}">${fileIcon(f.path)}<span>${esc(f.path)}</span><small>${kb(f.bytes)}</small></li>`).join('')}</ul>
      <pre class="aip-code" id="aipCode"></pre></div></div>`;
    const code = view.querySelector('#aipCode');
    code.textContent = cur.content;
    const lang = monaco.languages.getLanguages().find((l) => l.extensions?.includes('.' + extOf(cur.path)))?.id;
    if (lang) monaco.editor.colorize(cur.content, lang, { tabSize: 2 }).then((h) => { if (code.isConnected) code.innerHTML = h; }).catch(() => {});
  } else {
    view.innerHTML = `<div class="aip"><div class="aip-ask"><h1>${esc(t('aip.title'))}</h1><p class="aip-sub">${esc(t('aip.sub'))}</p>
      <textarea class="t" id="aipDesc" rows="6" placeholder="${esc(t('aip.ph'))}">${esc(tb.desc)}</textarea>
      <div class="aip-opt"><span>${esc(t('aip.stack'))}</span><div class="aip-stacks">${Object.entries(NexAiProject.STACKS).map(([id, st]) => `<button type="button" class="chip${tb.stack === id ? ' on' : ''}" data-aip-stack="${id}" aria-pressed="${tb.stack === id}">${esc(id === 'auto' ? t('aip.stackAuto') : st.l)}</button>`).join('')}</div></div>
      <div class="aip-opt"><span>${esc(t('aip.extras'))}</span><div class="aip-extras">${Object.keys(NexAiProject.EXTRAS).map((id) => `<label class="chip chk"><input type="checkbox" data-aip-extra="${id}"${tb.extras.has(id) ? ' checked' : ''}>${esc(t('aip.x.' + id))}</label>`).join('')}</div></div>
      <div class="aip-ex"><span>${esc(t('aip.exT'))}</span>${AIP_EXAMPLES.map((k) => `<button type="button" class="chip" data-aip-ex="${k}">${esc(t(k))}</button>`).join('')}</div>
      ${err}
      <div class="aip-foot"><span class="mute">${esc(t('aip.note'))}</span><button class="btn pri" data-aip="go">✦ ${esc(t('aip.planGo'))}</button></div></div></div>`;
    setTimeout(() => view.querySelector('#aipDesc')?.focus(), 20);
  }
  view.oninput = (e) => { if (e.target.id === 'aipDesc') tb.desc = e.target.value; if (e.target.id === 'aipFolder') tb.folder = e.target.value; if (e.target.id === 'aipNotes') tb.notes = e.target.value; };
  view.onchange = (e) => {
    const x = e.target.closest('[data-aip-extra]'); if (x) { if (x.checked) tb.extras.add(x.dataset.aipExtra); else tb.extras.delete(x.dataset.aipExtra); return; }
    const k = e.target.closest('[data-aip-keep]'); if (k) { if (k.checked) tb.keep.add(k.dataset.aipKeep); else tb.keep.delete(k.dataset.aipKeep); const b = view.querySelector('[data-aip="build"]'); if (b) b.textContent = '✦ ' + t('aip.buildGo', { n: tb.keep.size }); return; }
    const c = e.target.closest('[data-aip-sel]'); if (c) { if (c.checked) tb.sel.add(c.dataset.aipSel); else tb.sel.delete(c.dataset.aipSel); const b = view.querySelector('[data-aip="create"]'); if (b) b.textContent = t('aip.create', { n: tb.sel.size }); } };
  view.onclick = async (e) => {
    const ex = e.target.closest('[data-aip-ex]'); if (ex) { tb.desc = t(ex.dataset.aipEx); renderAiProject(tb, group); return; }
    const stb = e.target.closest('[data-aip-stack]'); if (stb) { tb.stack = stb.dataset.aipStack; view.querySelectorAll('[data-aip-stack]').forEach((x) => { const on = x === stb; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }); return; }
    if (e.target.closest('[data-aip-keep],[data-aip-extra]')) return;
    if (e.target.closest('[data-aip-sel]')) return;
    const v = e.target.closest('[data-aip-view]'); if (v) { tb.view = v.dataset.aipView; renderAiProject(tb, group); return; }
    const a = e.target.closest('[data-aip]')?.dataset.aip; if (!a) return;
    if (a === 'go') generateAiProject(tb, group);
    else if (a === 'cancel') { tb.token++; Object.assign(tb, { stage: tb.stage === 'building' && tb.plan ? 'plan' : 'ask', err: '' }); renderAiProject(tb, group); }
    else if (a === 'back') { tb.token++; Object.assign(tb, { stage: tb.stage === 'review' && tb.plan ? 'plan' : 'ask', err: '' }); renderAiProject(tb, group); }
    else if (a === 'replan') generateAiProject(tb, group);
    else if (a === 'build') buildAiProject(tb, group);
    else if (a === 'again') buildAiProject(tb, group);
    else if (a === 'create') createAiProject(tb, group);
    else if (a === 'base') { const dir = await nex.pickFolder({ title: t('gd.where'), defaultPath: tb.base }).catch(() => null); if (dir) { tb.base = dir; renderAiProject(tb, group); } }
  };
  view.onkeydown = (e) => { if (e.target.id === 'aipDesc' && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); generateAiProject(tb, group); } };
}
/* ---------- Notas (post-its): painel, coluna ao lado do editor, quadro e janelas flutuantes ---------- */
const NU = window.NexNotesUI;
const notesSt = { global: null, project: null, scope: 'global', color: '', q: '', undoTimer: 0, deferred: new Set() };
const ntScopeKey = (which) => (which === 'project' ? P?.root : 'global');
const ntData = (key) => (key === 'global' ? notesSt.global : key && key === P?.root ? notesSt.project : null);
const ntColors = () => notesSt.global?.colors || [];
const ntLang = () => (SET.lang === 'en' ? 'en' : SET.lang === 'es' ? 'es' : 'pt');
async function notesLoad() {
  nex.notes.lang(ntLang(), SET.autoCorrectText !== false).catch(() => {});
  try { notesSt.global = await nex.notes.get('global'); } catch { notesSt.global = { colors: [], notes: [] }; }
  renderNotesAll();
}
async function notesWatchProject(root) {
  try { const d = await nex.notes.watch(root); if (P?.root === root) { notesSt.project = d; renderNotesAll(); } } catch {}
}
/* aplica uma mudança: atualiza a tela na hora e grava (o processo principal avisa as outras janelas) */
async function notesCommit(key, fn, opts = {}) {
  const cur = ntData(key); if (!cur) return;
  const next = JSON.parse(JSON.stringify(cur));
  fn(next);
  if (key === 'global') notesSt.global = next; else notesSt.project = next;
  renderNotesAll(opts);
  try {
    const saved = await nex.notes.save(key, next, 'main');
    if (key === 'global') { notesSt.global = saved; store.syncDirty = true; syncSoon(); } else if (P?.root === key) notesSt.project = saved;
  } catch (err) { toast(errMsg(err), 'err'); }
}
nex.notes.onChange((p) => {
  if (p.from === 'main') return;
  if (p.scope === 'global') notesSt.global = p.data;
  else if (P?.root === p.scope) notesSt.project = p.data;
  else return;
  renderNotesAll();
});
nex.notes.onOpen(async (p) => {
  if (p.task?.rel) { if (p.scope === P?.root || p.scope === 'global') await openPath(p.task.rel, true, p.task.line, true); return; }
  notesSt.scope = p.scope === 'global' ? 'global' : 'project';
  showSide('notes');
  setTimeout(() => { const el = document.querySelector(`#notesView [data-note="${CSS.escape(p.id)}"]`); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('nt-pisca'); setTimeout(() => el.classList.remove('nt-pisca'), 1600); } }, 150);
});
nex.notes.onReminder((r) => toast('⏰ ' + (r.note ? r.note + ': ' : '') + r.text, 'info', 12000));
function ntHost(key) {
  return {
    openLink: (rel, line) => (key === 'global' || key === P?.root ? openPath(rel, true, line, true) : toast(t('ntp.otherProject'), 'info')),
    float: (id) => nex.notes.float(key, id, ntLang()).catch((err) => toast(errMsg(err), 'err')),
    closeFloat: (id) => nex.notes.floatClose(key, id),
    undo: (label, restore, msg) => ntUndo(label, restore, msg),
    editColors: () => openNoteColors()
  };
}
/* cada post-it diz de onde veio (data-scope), e o contexto é montado a partir dele */
function ntCtxFor(el) {
  const key = el?.closest?.('[data-scope]')?.dataset.scope || ntScopeKey(notesSt.scope);
  return { lang: ntLang(), colors: ntColors(), data: ntData(key) || { notes: [] }, commit: (fn, opts) => notesCommit(key, fn, opts), host: ntHost(key), layout: el?.closest?.('.ntb') ? 'grid' : 'list' };
}
function ntUndo(label, restore, msg) {
  let bar = $('#ntUndo');
  if (!bar) { bar = document.createElement('div'); bar.id = 'ntUndo'; bar.className = 'nt-undo'; document.body.appendChild(bar); }
  bar.innerHTML = `<span>${esc(msg || t('ntp.deleted', { n: label || t('ntp.untitled') }))}</span><button class="btn sm">${esc(t('ntp.undo'))}</button>`;
  bar.hidden = false;
  bar.querySelector('button').onclick = () => { bar.hidden = true; restore(); };
  clearTimeout(notesSt.undoTimer); notesSt.undoTimer = setTimeout(() => { bar.hidden = true; }, 7000);
}
/* não redesenha uma área enquanto a pessoa digita nela; desenha quando sair do campo */
function ntBusy(el) { const a = document.activeElement; return a && el.contains(a) && (a.classList.contains('nt-title') || a.classList.contains('nt-edit')); }
function ntCards(key, notes, opts = {}) { return notes.map((n) => `<div class="nt-w" data-scope="${esc(key)}">${NU.noteHtml(n, { lang: ntLang(), colors: ntColors(), isFloat: false })}</div>`).join(''); }
function ntFilter(notes) {
  const q = norm(notesSt.q);
  const list = notes.filter((n) => (!notesSt.color || n.color === notesSt.color) && (!q || norm(n.title + ' ' + n.tasks.map((x) => x.text).join(' ')).includes(q)));
  return NU.sortNotes(list, SET.notesSort || 'manual', ntColors());
}
function ntRefocus(el, opts) {
  if (opts.focusAdd) { const i = el.querySelector(`[data-note="${CSS.escape(opts.focusAdd)}"] .nt-add input`); if (i) { i.focus(); return; } }
  if (opts.focusTitle) el.querySelector(`[data-note="${CSS.escape(opts.focusTitle)}"] .nt-title`)?.focus();
}
function renderNotesAll(opts = {}) {
  renderNotesPanel(opts); renderNotesDock(opts);
  for (const group of groups.values()) { const tb = activeTab(group); if (tb?.kind === 'notesBoard') renderNotesBoard(tb, group, opts); }
  const b = document.querySelector('[data-v="notes"]');
  if (b) { const late = [notesSt.global, notesSt.project].filter(Boolean).flatMap((d) => d.notes.flatMap((n) => n.tasks)).filter((x) => x.due && !x.done && x.due < Date.now()).length; b.classList.toggle('nt-badge', late > 0); b.dataset.n = late || ''; }
}
function renderNotesPanel(opts = {}) {
  const box = $('#notesView'); if (!box || $('#vNotes').hidden) return;
  if (ntBusy(box)) { notesSt.deferred.add('panel'); return; }
  const key = ntScopeKey(notesSt.scope), d = ntData(key);
  const all = d?.notes || [];
  const list = ntFilter(all);
  const counts = Object.fromEntries(ntColors().map((c) => [c.id, all.filter((n) => n.color === c.id).length]));
  const open = all.reduce((s, n) => s + n.tasks.filter((x) => !x.done).length, 0);
  const keepScroll = box.querySelector('.ntp-list')?.scrollTop || 0;
  box.innerHTML = `<header class="ntp-head"><h2>${esc(t('ntp.title'))}</h2><div class="ntp-acts"><button class="ib" data-ntp="board" title="${esc(t('ntp.board'))}" aria-label="${esc(t('ntp.board'))}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/></svg></button><button class="ib" data-ntp="dock" aria-pressed="${!!SET.notesDock}" title="${esc(t('ntp.dock'))}" aria-label="${esc(t('ntp.dock'))}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/></svg></button><button class="ib" data-ntp="more" title="${esc(t('ntp.more'))}" aria-label="${esc(t('ntp.more'))}">⋯</button></div></header>
    <div class="seg ntp-scope"><button type="button" data-ntscope="global" aria-pressed="${notesSt.scope === 'global'}">${esc(t('ntp.global'))}</button><button type="button" data-ntscope="project" aria-pressed="${notesSt.scope === 'project'}"${P ? '' : ' disabled'} title="${esc(P ? P.name : t('t.noProject'))}">${esc(P ? P.name : t('ntp.project'))}</button></div>
    <div class="ntp-new"><button class="btn pri sm" data-ntp="new"${d ? '' : ' disabled'}>+ ${esc(t('ntp.new'))}</button><select id="ntSort" class="t" aria-label="${esc(t('ntp.sort'))}">${['manual', 'importance', 'due', 'recent'].map((m) => `<option value="${m}"${(SET.notesSort || 'manual') === m ? ' selected' : ''}>${esc(t('ntp.s.' + m))}</option>`).join('')}</select></div>
    <input class="t ntp-q" id="ntQ" placeholder="${esc(t('ntp.search'))}" value="${esc(notesSt.q)}">
    <div class="ntp-cores"><button type="button" data-ntcolor="" aria-pressed="${!notesSt.color}">${esc(t('ntp.all'))}</button>${ntColors().map((c) => `<button type="button" data-ntcolor="${esc(c.id)}" aria-pressed="${notesSt.color === c.id}" title="${esc(c.name)} · ${'★'.repeat(c.level || 0)}"><i style="background:${c.hex}"></i>${esc(c.name)}${counts[c.id] ? ` <small>${counts[c.id]}</small>` : ''}</button>`).join('')}</div>
    <p class="ntp-sum mute">${esc(d ? t('ntp.sum', { n: all.length, t: open }) : t('t.noProject'))}</p>
    <div class="ntp-list">${list.length ? ntCards(key, list) : `<div class="ntp-empty"><p>${esc(t(all.length ? 'ntp.noMatch' : 'ntp.empty'))}</p>${all.length ? '' : `<button class="btn sm" data-ntp="new">+ ${esc(t('ntp.new'))}</button>`}</div>`}</div>`;
  const lst = box.querySelector('.ntp-list'); if (lst && keepScroll) { lst.scrollTop = keepScroll; lst.classList.toggle('rolou', lst.scrollTop > 2); }
  if (!box.__rolou) { box.__rolou = true; box.addEventListener('scroll', (e) => { if (e.target.classList?.contains('ntp-list')) e.target.classList.toggle('rolou', e.target.scrollTop > 2); }, true); }
  ntRefocus(box, opts);
}
function renderNotesDock(opts = {}) {
  const dock = $('#notesDock'); if (!dock) return;
  const pins = [['global', notesSt.global], [P?.root, notesSt.project]].filter(([k, d]) => k && d).flatMap(([k, d]) => d.notes.filter((n) => n.pinned).map((n) => [k, n]));
  const show = !!SET.notesDock;
  dock.hidden = !show; $('#ed').classList.toggle('com-notas', show);
  if (!show) return;
  if (ntBusy(dock)) { notesSt.deferred.add('dock'); return; }
  const keepScroll = dock.querySelector('.ntd-list')?.scrollTop || 0;
  dock.innerHTML = `<header class="ntd-head"><b>${esc(t('ntp.pinned'))}</b><button class="ib" data-ntd="new" title="${esc(t('ntp.newPinned'))}" aria-label="${esc(t('ntp.newPinned'))}">+</button><button class="ib" data-ntd="close" title="${esc(t('ntp.dockClose'))}" aria-label="${esc(t('ntp.dockClose'))}">×</button></header>
    <div class="ntd-list">${pins.length ? pins.map(([k, n]) => `<div class="nt-w" data-scope="${esc(k)}">${NU.noteHtml(n, { lang: ntLang(), colors: ntColors(), inDock: true })}</div>`).join('') : `<p class="ntd-empty">${esc(t('ntp.dockEmpty'))}</p>`}</div>`;
  if (keepScroll) dock.querySelector('.ntd-list').scrollTop = keepScroll;
  ntRefocus(dock, opts);
}
function renderNotesBoard(tb, group, opts = {}) {
  const view = group.view;
  if (ntBusy(view)) { notesSt.deferred.add('board'); return; }
  const keepScroll = [...view.querySelectorAll('.ntb-list')].map((l) => l.scrollTop);
  const scope = tb.scope || notesSt.scope, key = ntScopeKey(scope), d = ntData(key);
  const all = (d?.notes || []).filter((n) => !notesSt.color || n.color === notesSt.color);
  const cols = [['todo', t('ntp.c.todo')], ['doing', t('ntp.c.doing')], ['done', t('ntp.c.done')]];
  view.innerHTML = `<div class="ntb"><header class="ntb-head"><h1>${esc(t('ntp.board'))}</h1>
      <div class="seg"><button type="button" data-ntbscope="global" aria-pressed="${scope === 'global'}">${esc(t('ntp.global'))}</button><button type="button" data-ntbscope="project" aria-pressed="${scope === 'project'}"${P ? '' : ' disabled'}>${esc(P ? P.name : t('ntp.project'))}</button></div>
      <div class="ntp-cores">${[['', t('ntp.all'), '']].concat(ntColors().map((c) => [c.id, c.name, c.hex])).map(([id, n, hex]) => `<button type="button" data-ntcolor="${esc(id)}" aria-pressed="${notesSt.color === id}">${hex ? `<i style="background:${hex}"></i>` : ''}${esc(n)}</button>`).join('')}</div>
      <button class="btn sm" data-ntb="colors">${esc(t('ntp.colors'))}</button></header>
    ${d ? `<div class="ntb-cols">${cols.map(([c, label]) => { const items = NU.sortNotes(all.filter((n) => n.col === c), SET.notesSort || 'manual', ntColors()); return `<section class="ntb-col" data-col="${c}" data-scope="${esc(key)}"><header><b>${esc(label)}</b><span>${items.length}</span><button class="ib" data-ntb="new" data-c="${c}" title="${esc(t('ntp.new'))}" aria-label="${esc(t('ntp.new'))}">+</button></header><div class="ntb-list">${items.map((n) => NU.noteHtml(n, { lang: ntLang(), colors: ntColors() })).join('') || `<p class="ntb-empty">${esc(t('ntp.dropHere'))}</p>`}</div></section>`; }).join('')}</div>` : `<p class="mute ntb-none">${esc(t('t.noProject'))}</p>`}
  </div>`;
  view.querySelectorAll('.ntb-list').forEach((l, i) => { if (keepScroll[i]) l.scrollTop = keepScroll[i]; });
  ntRefocus(view, opts);
}
document.addEventListener('focusout', () => setTimeout(() => {
  if (!notesSt.deferred.size) return;
  const a = document.activeElement; if (a && (a.classList.contains('nt-title') || a.classList.contains('nt-edit'))) return;
  notesSt.deferred.clear(); renderNotesAll();
}, 0));
function openNotesBoard() {
  const id = 'notesBoard', group = activeGroup();
  if (!allTabs().some((x) => x.id === id)) group.tabs.push({ id, kind: 'notesBoard', scope: notesSt.scope });
  activate(id, false, group.id);
}
async function newNote(key, patch = {}) {
  if (!ntData(key)) { toast(t('t.noProject'), 'info'); return null; }
  const color = patch.color || (notesSt.color || 'amarelo');
  const n = { ...NU.newNote(color, patch.col), ...patch, color };
  await notesCommit(key, (d) => { d.notes.unshift(n); }, { focusTitle: n.id });
  return n;
}
/* caixa de entrada: nota usada pelo atalho rápido e pelo "Adicionar às notas" */
async function inboxNote(key) {
  const d = ntData(key); if (!d) return null;
  let n = d.notes.find((x) => x.inbox);
  if (!n) { n = { ...NU.newNote('amarelo'), title: t('ntp.inbox'), inbox: true }; await notesCommit(key, (dd) => { dd.notes.unshift(n); }); }
  return n;
}
async function addTasksTo(key, tasks, noteId) {
  const target = noteId || (await inboxNote(key))?.id; if (!target) return;
  await notesCommit(key, (d) => { const n = d.notes.find((x) => x.id === target); if (n) { n.tasks.push(...tasks.map((x) => ({ id: NU.uid(), done: false, star: false, due: 0, ...x }))); n.updated = Date.now(); } });
  return target;
}
/* atalho rápido: digite e pronto ("!" no começo marca como prioridade) */
async function notesQuick() {
  const key = P ? P.root : 'global';
  const txt = await askText(t('ntp.quickT', { w: P ? P.name : t('ntp.global') }), t('ntp.quickPh'));
  if (!txt) return;
  const star = /^!/.test(txt);
  await addTasksTo(key, [{ text: txt.replace(/^!+\s*/, ''), star }]);
  toast(t('ntp.quickDone'), 'ok');
}
/* seleção do editor vira tarefa com link para o arquivo e a linha */
async function notesFromSelection(editor) {
  const model = editor.getModel(); const rel = [...docs].find(([, d]) => d.model === model)?.[0];
  if (!rel || !P) { toast(t('t.noProject'), 'info'); return; }
  const sel = editor.getSelection();
  let text = model.getValueInRange(sel).trim() || model.getLineContent(sel.startLineNumber).trim();
  text = text.split(/\r?\n/)[0].replace(/^\s*(\/\/|#|\/\*+|\*|<!--)\s*/, '').replace(/\s*(\*\/|-->)\s*$/, '').slice(0, 240);
  const v = await askText(t('ntp.fromCodeT', { f: baseName(rel), l: sel.startLineNumber }), '', text);
  if (!v) return;
  await addTasksTo(P.root, [{ text: v, link: { rel, line: sel.startLineNumber } }]);
  toast(t('ntp.fromCodeDone'), 'ok');
}
async function notesImportTodos() {
  if (!P) { toast(t('t.noProject'), 'info'); return; }
  let list; try { list = await nex.notes.todos(P.root); } catch (err) { toast(errMsg(err), 'err'); return; }
  if (!list.length) { toast(t('ntp.todosNone'), 'info'); return; }
  const d = ntData(P.root);
  const have = new Set(d.notes.flatMap((n) => n.tasks.filter((x) => x.link).map((x) => x.link.rel + ':' + x.link.line)));
  const fresh = list.filter((x) => !have.has(x.rel + ':' + x.line));
  if (!fresh.length) { toast(t('ntp.todosSame'), 'info'); return; }
  let note = d.notes.find((x) => x.todos);
  if (!note) { note = { ...NU.newNote('laranja'), title: t('ntp.todosTitle'), todos: true }; await notesCommit(P.root, (dd) => { dd.notes.unshift(note); }); }
  await addTasksTo(P.root, fresh.map((x) => ({ text: (x.kind !== 'TODO' ? x.kind + ': ' : '') + x.text, star: x.kind === 'FIXME', link: { rel: x.rel, line: x.line } })), note.id);
  notesSt.scope = 'project'; showSide('notes');
  toast(t('ntp.todosDone', { n: fresh.length }), 'ok');
}
/* cores e importância (ficam nas notas gerais e valem para todas) */
function openNoteColors() {
  document.querySelectorAll('.nt-pop').forEach((x) => x.remove());
  let rows = JSON.parse(JSON.stringify(ntColors()));
  const back = document.createElement('div'); back.className = 'back ntc-back';
  const draw = () => {
    back.innerHTML = `<div class="box ntc" role="dialog" aria-modal="true" aria-labelledby="ntcT"><div class="bh"><h2 id="ntcT">${esc(t('ntp.colors'))}</h2><button class="x" data-ntc="x" aria-label="${esc(t('tab.close'))}">×</button></div>
      <div class="ntc-b"><p class="mute">${esc(t('ntp.colorsD'))}</p>
      ${rows.map((c, i) => `<div class="ntc-row" data-i="${i}"><input type="color" value="${c.hex}" data-f="hex" aria-label="${esc(t('ntp.cColor'))}"><input class="t" value="${esc(c.name)}" data-f="name" maxlength="30" aria-label="${esc(t('ntp.cName'))}"><select class="t" data-f="level" aria-label="${esc(t('ntp.cLevel'))}">${[5, 4, 3, 2, 1, 0].map((l) => `<option value="${l}"${c.level === l ? ' selected' : ''}>${l ? '★'.repeat(l) : t('ntp.cNone')}</option>`).join('')}</select><button class="ib" data-ntc="del" title="${esc(t('ntp.cDel'))}" aria-label="${esc(t('ntp.cDel'))}"${rows.length <= 1 ? ' disabled' : ''}>×</button></div>`).join('')}
      ${rows.length < 12 ? `<button class="btn sm" data-ntc="add">+ ${esc(t('ntp.cAdd'))}</button>` : ''}</div>
      <div class="foot"><button class="btn" data-ntc="reset">${esc(t('ntp.cReset'))}</button><span style="flex:1"></span><button class="btn" data-ntc="x">${esc(t('cancel'))}</button><button class="btn pri" data-ntc="ok">${esc(t('env.save'))}</button></div></div>`;
  };
  draw(); document.body.appendChild(back);
  back.addEventListener('input', (e) => { const r = e.target.closest('[data-i]'); if (!r) return; const f = e.target.dataset.f; rows[+r.dataset.i][f] = f === 'level' ? Number(e.target.value) : e.target.value; });
  back.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-ntc]')?.dataset.ntc; if (!a && e.target !== back) return;
    if (a === 'x' || e.target === back) { back.remove(); return; }
    if (a === 'add') { rows.push({ id: 'c' + Date.now().toString(36), name: t('ntp.cNew'), hex: '#b0bec5', level: 1 }); draw(); }
    if (a === 'del') { rows.splice(+e.target.closest('[data-i]').dataset.i, 1); draw(); }
    if (a === 'reset') { rows = [{ id: 'vermelho', name: 'Urgente', hex: '#ff8a80', level: 5 }, { id: 'laranja', name: 'Importante', hex: '#ffb74d', level: 4 }, { id: 'amarelo', name: 'Normal', hex: '#fff176', level: 3 }, { id: 'verde', name: 'Ideia', hex: '#aed581', level: 2 }, { id: 'azul', name: 'Estudo', hex: '#81d4fa', level: 2 }, { id: 'roxo', name: 'Pessoal', hex: '#ce93d8', level: 1 }]; draw(); }
    if (a === 'ok') { const clean = rows.filter((c) => c.name.trim()).map((c) => ({ ...c, name: c.name.trim() })); back.remove(); await notesCommit('global', (d) => { d.colors = clean; }); toast(t('ntp.cSaved'), 'ok'); }
  });
  back.addEventListener('keydown', (e) => { if (e.key === 'Escape') back.remove(); });
  back.querySelector('input')?.focus();
}
// eventos das telas (os post-its em si são ligados pelo NexNotesUI)
NU.bind($('#notesView'), ntCtxFor);
NU.bind($('#notesDock'), ntCtxFor);
$('#notesView').addEventListener('click', async (e) => {
  const sc = e.target.closest('[data-ntscope]'); if (sc && !sc.disabled) { notesSt.scope = sc.dataset.ntscope; renderNotesPanel(); return; }
  const col = e.target.closest('[data-ntcolor]'); if (col) { notesSt.color = col.dataset.ntcolor; renderNotesAll(); return; }
  const a = e.target.closest('[data-ntp]')?.dataset.ntp; if (!a) return;
  if (a === 'new') newNote(ntScopeKey(notesSt.scope));
  else if (a === 'board') openNotesBoard();
  else if (a === 'dock') { SET.notesDock = !SET.notesDock; saveSettings(); renderNotesAll(); }
  else if (a === 'more') showMenu([cmdItem('notes.quick'), cmdItem('notes.todos'), cmdItem('notes.colors'), cmdItem('notes.board'), cmdItem('notes.dock')], e.target.closest('button'));
});
$('#notesView').addEventListener('input', (e) => { if (e.target.id === 'ntQ') { notesSt.q = e.target.value; const pos = e.target.selectionStart; renderNotesPanel(); const i = $('#ntQ'); i.focus(); i.setSelectionRange(pos, pos); } });
$('#notesView').addEventListener('change', (e) => { if (e.target.id === 'ntSort') { SET.notesSort = e.target.value; saveSettings(); renderNotesAll(); } });
$('#notesDock').addEventListener('click', (e) => {
  const a = e.target.closest('[data-ntd]')?.dataset.ntd; if (!a) return;
  if (a === 'close') { SET.notesDock = false; saveSettings(); renderNotesAll(); }
  if (a === 'new') newNote(P ? P.root : 'global', { pinned: true });
});
// o quadro fica numa aba: os eventos são ligados no container da aba na primeira vez
function bindBoard(group) {
  if (group.view.__ntb) return; group.view.__ntb = true;
  NU.bind(group.view, (el) => (el?.closest?.('.ntb') ? ntCtxFor(el) : { data: { notes: [] }, commit: () => {}, host: {}, colors: [], lang: ntLang() }));
  group.view.addEventListener('click', (e) => {
    if (!e.target.closest('.ntb')) return;
    const tb = activeTab(group); if (tb?.kind !== 'notesBoard') return;
    const sc = e.target.closest('[data-ntbscope]'); if (sc && !sc.disabled) { tb.scope = sc.dataset.ntbscope; renderNotesBoard(tb, group); return; }
    const col = e.target.closest('[data-ntcolor]'); if (col) { notesSt.color = col.dataset.ntcolor; renderNotesAll(); return; }
    const b = e.target.closest('[data-ntb]'); if (!b) return;
    if (b.dataset.ntb === 'colors') openNoteColors();
    if (b.dataset.ntb === 'new') newNote(ntScopeKey(tb.scope || notesSt.scope), { col: b.dataset.c });
  });
}
notesLoad();

/* ---------- trabalhar junto ao vivo (Yjs) ---------- */
const live = { role: null, ydoc: null, files: null, aw: null, binds: new Map(), guests: new Map(), clientGuest: new Map(), info: null, canEdit: true, hostName: '', tree: [], filter: '', pending: new Set(), widgets: new Map(), decos: new Map(), busy: '' };
const { Y: LY, Awareness: LAwareness, encodeAwarenessUpdate: lEncAw, applyAwarenessUpdate: lApplyAw, removeAwarenessStates: lRemoveAw } = window.NexYjs || {};
const LOCAL = 'local';
async function liveName() {
  if (SET.liveName) return SET.liveName;
  const n = await askText(t('live.nameQ'), t('live.namePh'), ghAcc?.name || '');
  if (n) { SET.liveName = n.slice(0, 40); saveSettings(); }
  return n;
}
function liveNewDoc(name) {
  live.ydoc = new LY.Doc(); live.files = live.ydoc.getMap('files');
  live.aw = new LAwareness(live.ydoc);
  live.aw.setLocalState({ name, color: NexLive.colorFor(live.ydoc.clientID), cur: null, host: live.role === 'host' });
  live.aw.on('change', () => { liveDecorate(); renderLive(); });
}
/* liga um modelo do editor a um Y.Text: o que um digita aparece no outro */
function liveBind(rel, model) {
  if (live.binds.has(rel)) return live.binds.get(rel);
  const yt = live.files.get(rel);
  let applying = false;
  const sub = model.onDidChangeContent((e) => {
    if (applying) return;
    live.ydoc.transact(() => NexLive.applyOps(yt, NexLive.changesToOps(e.changes)), LOCAL);
  });
  const obs = (ev, tr) => {
    if (tr.origin === LOCAL) return;
    const edits = NexLive.deltaToEdits(ev.delta).map((d) => ({ range: monaco.Range.fromPositions(model.getPositionAt(d.start), model.getPositionAt(d.end)), text: d.text }));
    applying = true;
    try { model.applyEdits(edits); } finally { applying = false; }
    if (model.getValue() !== yt.toString()) { applying = true; try { model.setValue(yt.toString()); } finally { applying = false; } }
  };
  yt.observe(obs);
  const b = { model, yt, dispose: () => { sub.dispose(); yt.unobserve(obs); } };
  live.binds.set(rel, b);
  return b;
}
/* anfitrião: coloca um arquivo do projeto na sessão (abre o documento em segundo plano se precisar) */
async function liveShare(rel) {
  if (live.files.has(rel)) { if (!live.binds.has(rel) && docs.get(rel)) liveBind(rel, docs.get(rel).model); return true; }
  const f = P?.files.find((x) => x.p === rel && !x.dir);
  if (!f || NexLive.isSecret(rel) || isLoose(rel)) return false;
  let doc = docs.get(rel);
  if (!doc) {
    let text; try { text = await nex.read(P.root, rel); } catch { return false; }
    if (text.length > 5 * 1024 * 1024) return false;
    if (!docs.get(rel)) {
      const model = monaco.editor.getModel(monaco.Uri.file((P.root + '/' + rel).replace(/\\/g, '/'))) || monaco.editor.createModel(text, undefined, monaco.Uri.file((P.root + '/' + rel).replace(/\\/g, '/')));
      const d = { rel, model, saved: model.getAlternativeVersionId(), dirty: false, enc: '', bg: true };
      d.sub = model.onDidChangeContent(() => onEdit(d)); docs.set(rel, d);
    }
    doc = docs.get(rel);
  }
  live.ydoc.transact(() => { if (!live.files.has(rel)) live.files.set(rel, new LY.Text(doc.model.getValue())); }, LOCAL);
  liveBind(rel, doc.model);
  return true;
}
const liveTreeNow = () => (P?.files || []).filter((f) => !f.dir && !f.skip && !NexLive.isSecret(f.p)).map((f) => f.p).slice(0, 20000);
const liveSendTree = debounce(() => { if (live.role === 'host') nex.live.hostSend('*', { t: 'tree', tree: liveTreeNow() }); }, 400);
function liveUpdateHandler(u, origin) {
  if (live.role === 'host') { const except = typeof origin === 'string' && origin.startsWith('guest:') ? origin.slice(6) : undefined; nex.live.hostSend('*', { t: 'upd', u: NexLive.b64(u), __except: except }); }
  else if (live.role === 'guest' && origin !== 'remote') nex.live.guestSend({ t: 'upd', u: NexLive.b64(u) });
}
function liveAwHandler({ added, updated, removed }, origin) {
  const ids = [...added, ...updated, ...removed]; if (!ids.length) return;
  const u = NexLive.b64(lEncAw(live.aw, ids));
  if (live.role === 'host') { const except = typeof origin === 'string' && origin.startsWith('guest:') ? origin.slice(6) : undefined; if (except) for (const id of [...added, ...updated]) live.clientGuest.set(id, except); nex.live.hostSend('*', { t: 'aw', u, __except: except }); }
  else if (live.role === 'guest' && origin !== 'remote') nex.live.guestSend({ t: 'aw', u });
}
async function liveStart(opts = {}) {
  if (!P) { toast(t('t.noProject'), 'info'); return false; }
  if (live.role) { if (!opts.quiet) showSide('live'); return live.role === 'host'; }
  if (!window.NexYjs) { toast('Yjs', 'err'); return; }
  const name = opts.name || await liveName(); if (!name) return false;
  try { live.info = await nex.live.start({ name }); } catch (err) { toast(errMsg(err), 'err'); return false; }
  live.role = 'host'; live.canEdit = true; live.hostName = name;
  liveNewDoc(name);
  live.ydoc.on('update', liveUpdateHandler); live.aw.on('update', liveAwHandler);
  for (const tb of allTabs()) if (tb.kind === 'file' && !isLoose(tb.p)) liveShare(tb.p);
  if (!opts.quiet) { showSide('live'); toast(t('live.started'), 'ok', 6000); }
  renderLiveStatus();
  return true;
}
async function liveJoin(link) {
  if (live.role) { toast(t('live.already'), 'info'); return; }
  let clip = ''; try { clip = String(nex.clipboard.readText() || ''); } catch {}
  link = link || await askText(t('live.linkQ'), 'ws://192.168.0.10:51234/?k=…', /^wss?:\/\/.+[?&]k=/.test(clip) ? clip.trim() : '');
  if (!link) return;
  const name = await liveName(); if (!name) return;
  live.busy = 'join'; renderLive();
  try { await nex.live.join(link, name); }
  catch (err) { live.busy = ''; renderLive(); toast(t(/NEX_LIVE_KEY/.test(errMsg(err)) ? 'live.e.key' : /NEX_LIVE_LINK/.test(errMsg(err)) ? 'live.e.link' : 'live.e.connect'), 'err', 8000); return; }
  live.role = 'guest'; live.pendingName = name;
  liveNewDoc(name);
  live.ydoc.on('update', liveUpdateHandler); live.aw.on('update', liveAwHandler);
  live.busy = ''; showSide('live'); renderLiveStatus();
}
function liveModelFor(rel) {
  if (live.role !== 'guest') return null;
  const b = live.binds.get(rel); if (b) return b.model;
  if (!live.files?.has(rel)) return null;
  const yt = live.files.get(rel);
  const lang = monaco.languages.getLanguages().find((l) => l.extensions?.includes('.' + extOf(rel)))?.id;
  const model = monaco.editor.createModel(yt.toString(), lang, monaco.Uri.parse('nexlive://host/' + encodeURI(rel)));
  return liveBind(rel, model).model;
}
async function liveOpen(rel) {
  if (live.role !== 'guest') return;
  if (!live.files.has(rel)) { live.pending.add(rel); nex.live.guestSend({ t: 'open', rel }); renderLive(); return; }
  const id = 'lv:' + rel, group = activeGroup();
  if (!allTabs().some((x) => x.id === id)) group.tabs.push({ id, kind: 'live', rel });
  activate(id, true, group.id);
}
async function liveEnd(silent) {
  const role = live.role; if (!role) return;
  if (role === 'host' && remote.on) { remote.on = false; nex.tun.unpublish().catch(() => {}); }
  if (role === 'host') await nex.live.stop(); else await nex.live.leave();
  for (const b of live.binds.values()) b.dispose();
  for (const [, ws] of live.widgets) for (const w of ws.values()) w.editor.removeContentWidget(w);
  live.widgets.clear();
  for (const group of groups.values()) { group.liveDecos = group.editor.deltaDecorations(group.liveDecos || [], []); }
  if (role === 'guest') { for (const group of groups.values()) for (const tb of [...group.tabs]) if (tb.kind === 'live') closeTab(tb.id, true, group.id); for (const b of live.binds.values()) b.model.dispose(); }
  live.binds.clear(); live.guests.clear(); live.clientGuest.clear(); live.pending.clear();
  try { live.aw?.destroy(); live.ydoc?.destroy(); } catch {}
  Object.assign(live, { role: null, ydoc: null, files: null, aw: null, info: null, tree: [] });
  renderLive(); renderLiveStatus();
  if (!silent) toast(t(role === 'host' ? 'live.stopped' : 'live.left'), 'info');
}
nex.live.onEvent(async (ev) => {
  if (ev.kind === 'guest-join' && live.role === 'host') {
    live.guests.set(ev.id, { id: ev.id, name: ev.name });
    await nex.live.hostSend(ev.id, { t: 'hello', host: live.hostName, project: P?.name || '', canEdit: live.canEdit, tree: liveTreeNow(), state: NexLive.b64(LY.encodeStateAsUpdate(live.ydoc)), aw: NexLive.b64(lEncAw(live.aw, [...live.aw.getStates().keys()])) });
    toast(t('live.joined', { n: ev.name }), 'ok'); renderLive(); renderLiveStatus();
  } else if (ev.kind === 'guest-leave' && live.role === 'host') {
    const g = live.guests.get(ev.id); live.guests.delete(ev.id);
    const ids = [...live.clientGuest].filter(([, gid]) => gid === ev.id).map(([cid]) => cid);
    if (ids.length) lRemoveAw(live.aw, ids, 'host');
    if (g) toast(t('live.leftGuest', { n: g.name }), 'info'); renderLive(); renderLiveStatus();
  } else if (ev.kind === 'host-gone' && live.role === 'guest') { await liveEnd(true); toast(t('live.hostGone'), 'info', 7000); }
  else if (ev.kind === 'download') { live.busy = 'tunnel:' + ev.p; renderLive(); }
  else if (ev.kind === 'tunnel-down') { live.info = await nex.live.info(); renderLive(); toast(t('live.tunnelDown'), 'info'); }
});
nex.live.onMsg(async ({ from, msg }) => {
  if (!live.role || !msg) return;
  if (live.role === 'host') {
    if (msg.t === 'upd') { if (live.canEdit) LY.applyUpdate(live.ydoc, NexLive.unb64(msg.u), 'guest:' + from); }
    else if (msg.t === 'aw') lApplyAw(live.aw, NexLive.unb64(msg.u), 'guest:' + from);
    else if (msg.t === 'open') { const ok = await liveShare(String(msg.rel || '')); nex.live.hostSend(from, { t: ok ? 'opened' : 'denied', rel: msg.rel }); }
    else if (msg.t === 'save' && live.canEdit && docs.get(msg.rel)) save(msg.rel);
    return;
  }
  if (msg.t === 'hello') {
    Object.assign(live, { hostName: msg.host, project: msg.project, canEdit: !!msg.canEdit, tree: msg.tree || [] });
    LY.applyUpdate(live.ydoc, NexLive.unb64(msg.state), 'remote');
    if (msg.aw) lApplyAw(live.aw, NexLive.unb64(msg.aw), 'remote');
    toast(t('live.welcome', { n: msg.host, p: msg.project }), 'ok', 6000); renderLive(); renderLiveStatus();
  } else if (msg.t === 'upd') LY.applyUpdate(live.ydoc, NexLive.unb64(msg.u), 'remote');
  else if (msg.t === 'aw') lApplyAw(live.aw, NexLive.unb64(msg.u), 'remote');
  else if (msg.t === 'tree') { live.tree = msg.tree || []; renderLive(); }
  else if (msg.t === 'perm') { live.canEdit = !!msg.canEdit; for (const g of groups.values()) if (activeTab(g)?.kind === 'live') g.editor.updateOptions({ readOnly: !live.canEdit }); toast(t(live.canEdit ? 'live.canEditOn' : 'live.canEditOff'), 'info'); renderLive(); }
  else if (msg.t === 'opened') { live.pending.delete(msg.rel); liveOpen(msg.rel); }
  else if (msg.t === 'denied') { live.pending.delete(msg.rel); toast(t('live.denied'), 'info'); renderLive(); }
  else if (msg.t === 'bye') { await liveEnd(true); toast(t(msg.why === 'kick' ? 'live.kicked' : 'live.hostGone'), 'info', 7000); }
});
/* cursor e seleção de cada pessoa, com a cor e o nome dela */
function liveRelOfModel(model) { for (const [rel, b] of live.binds) if (b.model === model) return rel; return null; }
function liveTrackCursor(editor) {
  editor.onDidChangeCursorSelection(() => {
    if (!live.role || !live.aw) return;
    const model = editor.getModel(), rel = model && liveRelOfModel(model);
    const sel = editor.getSelection();
    live.aw.setLocalStateField('cur', rel && sel ? { rel, a: model.getOffsetAt(sel.getSelectionStart()), h: model.getOffsetAt(sel.getPosition()) } : null);
  });
}
function liveDecorate() {
  if (!live.aw) return;
  const me = live.ydoc.clientID, states = [...live.aw.getStates()].filter(([id, s]) => id !== me && s?.cur);
  for (const group of groups.values()) {
    const model = group.editor.getModel(), rel = model && liveRelOfModel(model);
    const mine = states.filter(([, s]) => s.cur.rel === rel);
    const decos = mine.flatMap(([id, s]) => {
      const n = COLORS_IDX(s.color), a = model.getPositionAt(Math.min(s.cur.a, model.getValueLength())), h = model.getPositionAt(Math.min(s.cur.h, model.getValueLength()));
      const out = [{ range: monaco.Range.fromPositions(h, h), options: { beforeContentClassName: 'live-caret lc' + n, hoverMessage: { value: s.name }, stickiness: 1 } }];
      if (s.cur.a !== s.cur.h) out.push({ range: monaco.Range.fromPositions(a.isBefore(h) ? a : h, a.isBefore(h) ? h : a), options: { className: 'live-sel lc' + n } });
      return out;
    });
    group.liveDecos = group.editor.deltaDecorations(group.liveDecos || [], rel ? decos : []);
    // etiqueta com o nome em cima do cursor
    const ws = live.widgets.get(group.id) || new Map(); live.widgets.set(group.id, ws);
    const keep = new Set();
    for (const [id, s] of (rel ? mine : [])) {
      keep.add(id);
      let w = ws.get(id);
      const pos = model.getPositionAt(Math.min(s.cur.h, model.getValueLength()));
      if (!w) { const dom = document.createElement('div'); dom.className = 'live-label'; w = { editor: group.editor, dom, pos, getId: () => 'live.' + group.id + '.' + id, getDomNode: () => dom, getPosition: () => ({ position: w.pos, preference: [monaco.editor.ContentWidgetPositionPreference.ABOVE, monaco.editor.ContentWidgetPositionPreference.BELOW] }) }; ws.set(id, w); group.editor.addContentWidget(w); }
      w.dom.textContent = s.name; w.dom.style.background = s.color; w.pos = pos; group.editor.layoutContentWidget(w);
    }
    for (const [id, w] of ws) if (!keep.has(id)) { group.editor.removeContentWidget(w); ws.delete(id); }
  }
}
const COLORS_IDX = (c) => Math.max(0, ['#e5534b', '#57ab5a', '#539bf5', '#c69026', '#b083f0', '#39c5cf', '#e275ad', '#ec775c'].indexOf(c));
function renderLiveStatus() {
  const b = $('#stLive'); if (!b) return;
  b.hidden = !live.role;
  if (live.role === 'host') b.textContent = '● ' + t('live.stHost', { n: live.guests.size });
  else if (live.role === 'guest') b.textContent = '● ' + t('live.stGuest', { n: live.hostName || '…' });
}
$('#stLive')?.addEventListener('click', () => showSide('live'));
function renderLive() {
  const box = $('#liveView'); if (!box || $('#vLive').hidden) return;
  const head = `<header class="tst-head"><h2>${esc(t('live.title'))}</h2>${live.role ? `<button class="btn sm" data-live="end">${esc(t(live.role === 'host' ? 'live.stop' : 'live.leave'))}</button>` : ''}</header>`;
  if (!live.role) {
    box.innerHTML = head + `<div class="live-off"><p>${esc(t('live.offD'))}</p><button class="btn pri" data-live="start"${P ? '' : ' disabled'}>${esc(t('live.start'))}</button><button class="btn" data-live="join"${live.busy === 'join' ? ' disabled' : ''}>${esc(live.busy === 'join' ? t('live.connecting') : t('live.join'))}</button><p class="mute live-note">${esc(t('live.note'))}</p></div>`;
    return;
  }
  const states = live.aw ? [...live.aw.getStates()] : [];
  const people = states.map(([id, s]) => `<li><i style="background:${esc(s?.color || '#888')}"></i><span>${esc(s?.name || '?')}${id === live.ydoc.clientID ? ' ' + esc(t('live.you')) : ''}${s?.host ? ' · ' + esc(t('live.hostTag')) : ''}</span>${s?.cur?.rel ? `<small>${esc(baseName(s.cur.rel))}</small>` : ''}${live.role === 'host' && !s?.host && live.clientGuest.get(id) ? `<button class="ib" data-live-kick="${esc(live.clientGuest.get(id))}" title="${esc(t('live.kick'))}" aria-label="${esc(t('live.kick'))}">×</button>` : ''}</li>`).join('');
  let body = `<div class="dbs-g">${esc(t('live.people', { n: states.length }))}</div><ul class="live-people">${people}</ul>`;
  if (live.role === 'host') {
    const info = live.info || {};
    const dl = live.busy.startsWith('tunnel') ? (live.busy.split(':')[1] ? t('live.downloading', { p: live.busy.split(':')[1] }) : t('live.tunneling')) : '';
    body += `<div class="dbs-g">${esc(t('live.links'))}</div><div class="live-links">${(info.lan || []).map((l) => `<div class="live-link"><span>${esc(t('live.lan'))}</span><code title="${esc(l)}">${esc(l.replace(/\/\?k=.*/, ''))}</code><button class="btn sm" data-live-copy="${esc(l)}">${esc(t('live.copy'))}</button></div>`).join('') || `<p class="mute">${esc(t('live.noLan'))}</p>`}
      ${info.internet ? `<div class="live-link"><span>${esc(t('live.internet'))}</span><code title="${esc(info.internet)}">${esc(info.internet.replace(/\/\?k=.*/, ''))}</code><button class="btn sm" data-live-copy="${esc(info.internet)}">${esc(t('live.copy'))}</button></div>` : `<button class="btn sm" data-live="tunnel"${dl ? ' disabled' : ''}>${esc(dl || t('live.makeInternet'))}</button><p class="mute live-note">${esc(t('live.internetNote'))}</p>`}</div>
      <label class="gd-chk live-perm"><input type="checkbox" id="liveCanEdit"${live.canEdit ? ' checked' : ''}> ${esc(t('live.canEdit'))}</label><p class="mute live-note">${esc(t('live.hostNote'))}</p>`;
  } else {
    const q = live.filter.toLowerCase();
    const list = live.tree.filter((p) => !q || p.toLowerCase().includes(q)).slice(0, 500);
    body += `<div class="dbs-g">${esc(t('live.filesOf', { p: live.project || '' }))}</div><input class="t live-q" id="liveQ" placeholder="${esc(t('live.filter'))}" value="${esc(live.filter)}"><div class="live-files">${list.map((p) => `<div class="dbt-row" data-live-open="${esc(p)}" title="${esc(p)}">${fileIcon(p)}<span>${esc(p)}</span>${live.pending.has(p) ? '<span class="ts run"></span>' : live.files?.has(p) ? '<small class="live-open">●</small>' : ''}</div>`).join('')}</div>${live.canEdit ? '' : `<p class="mute live-note">${esc(t('live.readonly'))}</p>`}`;
  }
  const focusQ = document.activeElement?.id === 'liveQ';
  box.innerHTML = head + body;
  if (focusQ) { const q = $('#liveQ'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
}
$('#liveView')?.addEventListener('click', async (e) => {
  const a = e.target.closest('[data-live]')?.dataset.live;
  if (a === 'start') return liveStart();
  if (a === 'join') return liveJoin();
  if (a === 'end') return liveEnd();
  if (a === 'tunnel') {
    live.busy = 'tunnel'; renderLive();
    try { live.info = await nex.live.tunnel(); toast(t('live.internetOk'), 'ok', 6000); }
    catch (err) { toast(t(/NEX_LIVE_DOWNLOAD/.test(errMsg(err)) ? 'live.e.download' : /TIMEOUT|EXIT/.test(errMsg(err)) ? 'live.e.tunnel' : 'live.e.tunnel'), 'err', 9000); }
    live.busy = ''; renderLive(); return;
  }
  const cp = e.target.closest('[data-live-copy]'); if (cp) { nex.clipboard.writeText(cp.dataset.liveCopy); toast(t('live.copied'), 'ok'); return; }
  const k = e.target.closest('[data-live-kick]'); if (k) { nex.live.kick(k.dataset.liveKick); return; }
  const o = e.target.closest('[data-live-open]'); if (o) liveOpen(o.dataset.liveOpen);
});
$('#liveView')?.addEventListener('input', (e) => { if (e.target.id === 'liveQ') { live.filter = e.target.value; renderLive(); } });
$('#liveView')?.addEventListener('change', (e) => { if (e.target.id === 'liveCanEdit') { live.canEdit = e.target.checked; nex.live.hostSend('*', { t: 'perm', canEdit: live.canEdit }); } });
/* ---------- banco de dados: SQLite, MySQL e PostgreSQL ---------- */
const dbs = { conns: new Map(), saved: [], root: null };
const DB_FILE = /\.(sqlite3?|db|db3)$/i;
const DB_KIND = { sqlite: 'SQLite', mysql: 'MySQL', postgres: 'PostgreSQL' };
function dbErrText(err) {
  const m = errMsg(err);
  const map = { NEX_DB_REFUSED: 'dbx.e.refused', NEX_DB_HOST: 'dbx.e.host', NEX_DB_AUTH: 'dbx.e.auth', NEX_DB_TIMEOUT: 'dbx.e.timeout', NEX_DB_NOFILE: 'dbx.e.nofile', NEX_DB_URL: 'dbx.e.url', NEX_DB_NOPK: 'dbx.e.nopk', NEX_DB_WHERE: 'dbx.e.where', NEX_DB_CLOSED: 'dbx.e.closed', NEX_DB_EMPTY: 'dbx.e.empty' };
  const k = Object.keys(map).find((x) => m.includes(x));
  return k ? t(map[k]) : m;
}
async function refreshDbs() {
  if (P?.root !== dbs.root) { for (const c of dbs.conns.values()) if (c.id) nex.db.close(c.id); dbs.conns.clear(); dbs.root = P?.root || null; }
  dbs.saved = await nex.db.list().catch(() => []);
  const want = new Map();
  if (P) {
    for (const f of P.files.filter((x) => !x.dir && DB_FILE.test(x.p)).slice(0, 20)) want.set('f:' + f.p, { key: 'f:' + f.p, label: f.p, kind: 'sqlite', cfg: { kind: 'sqlite', root: P.root, rel: f.p }, from: 'project' });
    for (const ef of P.files.filter((x) => !x.dir && /(^|\/)\.env(\.[\w.-]+)?$/.test(x.p) && !/example|sample/i.test(x.p)).slice(0, 4)) {
      const text = docs.get(ef.p)?.model.getValue() ?? await nex.read(P.root, ef.p).catch(() => '');
      for (const e of NexEnv.parse(text)) if (e.kind === 'var' && /^(postgres(ql)?|mysql2?):\/\//i.test(e.value)) want.set('e:' + ef.p + ':' + e.key, { key: 'e:' + ef.p + ':' + e.key, label: `${e.key} (${ef.p})`, kind: /^mysql/i.test(e.value) ? 'mysql' : 'postgres', cfg: { url: e.value }, from: 'env' });
    }
  }
  for (const c of dbs.saved) want.set('s:' + c.id, { key: 's:' + c.id, label: c.name || c.database || c.host || c.file, kind: c.kind, cfg: { savedId: c.id }, from: 'saved', saved: c });
  for (const [k, c] of want) if (!dbs.conns.has(k)) dbs.conns.set(k, { ...c, id: null, tables: null, open: false, err: '', busy: false }); else Object.assign(dbs.conns.get(k), { label: c.label, saved: c.saved });
  for (const k of [...dbs.conns.keys()]) if (!want.has(k)) { const c = dbs.conns.get(k); if (c.id) nex.db.close(c.id); dbs.conns.delete(k); }
  renderDbs();
}
async function dbEnsure(c) {
  if (c.id) return c.id;
  c.busy = true; c.err = ''; renderDbs();
  try { const r = await nex.db.connect(c.cfg); c.id = r.id; c.tables = await nex.db.tables(c.id); c.open = true; }
  catch (err) { c.err = dbErrText(err); c.id = null; }
  c.busy = false; renderDbs();
  return c.id;
}
function renderDbs() {
  const box = $('#dbsView'); if (!box || $('#vDbs').hidden) return;
  const groups3 = [['project', t('dbx.fromProject')], ['env', t('dbx.fromEnv')], ['saved', t('dbx.saved')]];
  const item = (c) => `<div class="dbc"><div class="dbc-h" data-dbc="${esc(c.key)}">${CHEV_OF(c.open)}<span class="dbk ${c.kind}">${esc(DB_KIND[c.kind] || c.kind)}</span><span class="dbc-n" title="${esc(c.label)}">${esc(c.label)}</span>${c.busy ? '<span class="ts run"></span>' : ''}<button class="ib" data-dbsql="${esc(c.key)}" title="${esc(t('dbx.sql'))}" aria-label="${esc(t('dbx.sql'))}">SQL</button>${c.from === 'saved' ? `<button class="ib" data-dbedit="${esc(c.key)}" title="${esc(t('dbx.edit'))}" aria-label="${esc(t('dbx.edit'))}">✎</button>` : ''}</div>
    ${c.err ? `<div class="dbc-err">${esc(c.err)}</div>` : ''}${c.open && c.tables ? (c.tables.length ? c.tables.map((tt, i) => `<div class="dbt-row" data-dbxt="${esc(c.key)}" data-i="${i}" title="${esc((tt.schema ? tt.schema + '.' : '') + tt.name)}">${tt.view ? '◇' : '▦'} <span>${esc(tt.schema && tt.schema !== 'public' ? tt.schema + '.' + tt.name : tt.name)}</span></div>`).join('') : `<div class="dbc-err mute">${esc(t('dbx.noTables'))}</div>`) : ''}</div>`;
  const list = [...dbs.conns.values()];
  box.innerHTML = `<header class="tst-head"><h2>${esc(t('dbx.title'))}</h2><button class="ib" data-dbs="refresh" title="${esc(t('tst.refresh'))}" aria-label="${esc(t('tst.refresh'))}">↻</button><button class="btn sm" data-dbs="new">+ ${esc(t('dbx.new'))}</button></header>`
    + (list.length ? groups3.map(([from, title]) => { const xs = list.filter((c) => c.from === from); return xs.length ? `<div class="dbs-g">${esc(title)}</div>` + xs.map(item).join('') : ''; }).join('') : `<div class="tst-empty">${esc(t('dbx.empty'))}</div>`);
}
$('#dbsView')?.addEventListener('click', async (e) => {
  const a = e.target.closest('[data-dbs]')?.dataset.dbs;
  if (a === 'refresh') { refreshDbs(); return; }
  if (a === 'new') { openDbDialog(); return; }
  const ed = e.target.closest('[data-dbedit]'); if (ed) { openDbDialog(dbs.conns.get(ed.dataset.dbedit)?.saved); return; }
  const sq = e.target.closest('[data-dbsql]'); if (sq) { const c = dbs.conns.get(sq.dataset.dbsql); if (c && await dbEnsure(c)) openDbQuery(c); return; }
  const h = e.target.closest('[data-dbc]');
  if (h) { const c = dbs.conns.get(h.dataset.dbc); if (!c) return; if (!c.id) await dbEnsure(c); else { c.open = !c.open; renderDbs(); } return; }
  const tr = e.target.closest('[data-dbxt]');
  if (tr) { const c = dbs.conns.get(tr.dataset.dbxt); const tt = c?.tables?.[+tr.dataset.i]; if (tt) openDbxTable(c, tt); }
});
function openDbxTable(c, tt) {
  const id = 'dbt:' + c.key + ':' + (tt.schema || '') + '.' + tt.name, group = activeGroup();
  const ex = [...groups.values()].find((g) => g.tabs.some((x) => x.id === id));
  if (ex) { activate(id, true, ex.id); return; }
  group.tabs.push({ id, kind: 'dbt', conn: c.key, t: tt, offset: 0, limit: 100, order: '', dir: 'asc', where: '' });
  activate(id, true, group.id);
}
function openDbQuery(c) {
  const group = activeGroup(), id = 'dbq:' + c.key + ':' + Date.now();
  group.tabs.push({ id, kind: 'dbq', conn: c.key, label: c.label.split(' (')[0], sql: c.kind === 'sqlite' ? 'select name from sqlite_master where type = \'table\';' : c.kind === 'mysql' ? 'show tables;' : 'select table_name from information_schema.tables where table_schema = \'public\';' });
  activate(id, true, group.id);
}
const dbCell = (v) => (v === null ? '<i class="dbnull">NULL</i>' : typeof v === 'object' && v?.bin != null ? `<i class="dbnull">${esc(t('dbx.binary', { n: v.bin }))}</i>` : esc(String(v).length > 300 ? String(v).slice(0, 300) + '…' : String(v)));
function dbResultTable(r, { editable = false, pkIdx = [] } = {}) {
  const head = r.columns.map((c, i) => `<th data-col="${i}">${esc(c === '__rowid' ? 'rowid' : c)}${r.sortCol === i ? `<span class="tv-arrow">${r.sortDir === 'desc' ? '▼' : '▲'}</span>` : ''}</th>`).join('');
  const body = r.rows.map((row, k) => `<tr data-row="${k}">${editable ? `<td class="tv-n"><button class="ib dbdel" data-dbdel="${k}" title="${esc(t('dbx.delRow'))}" aria-label="${esc(t('dbx.delRow'))}">×</button></td>` : `<td class="tv-n">${k + 1}</td>`}${row.map((v, i) => `<td data-ci="${i}" class="${typeof v === 'number' ? 'num' : ''}${pkIdx.includes(i) ? ' pk' : ''}"${editable && !pkIdx.includes(i) ? ' data-edit="1"' : ''}>${dbCell(v)}</td>`).join('')}</tr>`).join('');
  return `<table class="tv-t db-t"><thead><tr><th class="tv-n">${editable ? '' : '#'}</th>${head}</tr></thead><tbody>${body}</tbody></table>`;
}
async function renderDbGrid(tb, group) {
  const view = group.view, c = dbs.conns.get(tb.conn);
  if (!c) { view.innerHTML = `<div class="pv-err">${esc(t('dbx.e.closed'))}</div>`; return; }
  if (!c.id && !(await dbEnsure(c))) { view.innerHTML = `<div class="pv-err">${esc(c.err)}</div>`; return; }
  let r;
  try { r = await nex.db.rows(c.id, tb.t, { offset: tb.offset, limit: tb.limit, order: tb.order, dir: tb.dir, where: tb.where }); tb.err = ''; }
  catch (err) { tb.err = dbErrText(err); r = null; }
  if (activeTab(group) !== tb) return;
  tb.data = r;
  const pk = r ? r.cols.filter((x) => x.pk).map((x) => x.name) : [];
  const keyCols = r?.rowid ? ['__rowid'] : pk;
  const editable = !!r && !tb.t.view && keyCols.length > 0;
  const pkIdx = r ? keyCols.map((k) => r.columns.indexOf(k)) : [];
  if (r) { r.sortCol = r.columns.indexOf(tb.order); r.sortDir = tb.dir; }
  const from = r ? Math.min(r.total, r.offset + 1) : 0, to = r ? Math.min(r.total, r.offset + r.rows.length) : 0;
  view.innerHTML = `<div class="tv"><div class="tv-bar db-bar"><b>${esc(tb.t.name)}</b><span class="dbk ${c.kind}">${esc(DB_KIND[c.kind])}</span><input class="t" id="dbWhere" placeholder="${esc(t('dbx.where'))}" value="${esc(tb.where)}" spellcheck="false"><span class="tv-info">${r ? esc(t('dbx.range', { a: from.toLocaleString(), b: to.toLocaleString(), n: r.total.toLocaleString() })) : ''}</span>
    <button class="ib" data-dbg="prev" aria-label="${esc(t('dbx.prev'))}"${!r || tb.offset === 0 ? ' disabled' : ''}>‹</button><button class="ib" data-dbg="next" aria-label="${esc(t('dbx.next'))}"${!r || to >= r.total ? ' disabled' : ''}>›</button>
    ${editable ? `<button class="btn sm" data-dbg="add">+ ${esc(t('dbx.addRow'))}</button>` : ''}<button class="ib" data-dbg="reload" title="${esc(t('tst.refresh'))}" aria-label="${esc(t('tst.refresh'))}">↻</button></div>
    ${tb.err ? `<div class="dbc-err">${esc(tb.err)}</div>` : ''}${r && !editable && !tb.t.view ? `<div class="db-ro">${esc(t('dbx.readonly'))}</div>` : ''}
    ${tb.adding && r ? `<div class="db-add"><b>${esc(t('dbx.newRow'))}</b>${r.cols.map((col) => `<label>${esc(col.name)}${col.pk ? ' 🔑' : ''}<input class="t" data-addcol="${esc(col.name)}" placeholder="${esc(col.type)}${col.pk ? ' · ' + esc(t('dbx.auto')) : ''}"></label>`).join('')}<div class="db-add-acts"><button class="btn sm" data-dbg="addCancel">${esc(t('cancel'))}</button><button class="btn pri sm" data-dbg="addSave">${esc(t('dbx.save'))}</button></div></div>` : ''}
    <div class="tv-scroll">${r ? dbResultTable(r, { editable, pkIdx }) : ''}</div></div>`;
  const keyOf = (row) => Object.fromEntries(keyCols.map((k) => [k, row[r.columns.indexOf(k)]]));
  view.onclick = async (e) => {
    const th = e.target.closest('th[data-col]');
    if (th && r) { const col = r.columns[+th.dataset.col]; if (col === '__rowid') return; if (tb.order !== col) { tb.order = col; tb.dir = 'asc'; } else if (tb.dir === 'asc') tb.dir = 'desc'; else tb.order = ''; tb.offset = 0; renderDbGrid(tb, group); return; }
    const del = e.target.closest('[data-dbdel]');
    if (del && r) { const row = r.rows[+del.dataset.dbdel]; if (!(await ask(t('dbx.delQ'), Object.entries(keyOf(row)).map(([k, v]) => `${k === '__rowid' ? 'rowid' : k} = ${v}`).join(', '), t('dbx.delRow')))) return; try { await nex.db.remove_row(c.id, tb.t, keyOf(row)); toast(t('dbx.deleted'), 'ok'); } catch (err) { toast(dbErrText(err), 'err', 7000); } renderDbGrid(tb, group); return; }
    const b = e.target.closest('[data-dbg]')?.dataset.dbg; if (!b) return;
    if (b === 'prev') { tb.offset = Math.max(0, tb.offset - tb.limit); renderDbGrid(tb, group); }
    else if (b === 'next') { tb.offset += tb.limit; renderDbGrid(tb, group); }
    else if (b === 'reload') renderDbGrid(tb, group);
    else if (b === 'add') { tb.adding = true; renderDbGrid(tb, group); }
    else if (b === 'addCancel') { tb.adding = false; renderDbGrid(tb, group); }
    else if (b === 'addSave') {
      const values = Object.fromEntries([...view.querySelectorAll('[data-addcol]')].map((i) => [i.dataset.addcol, i.value]).filter(([, v]) => v !== ''));
      try { await nex.db.insert(c.id, tb.t, values); tb.adding = false; toast(t('dbx.inserted'), 'ok'); } catch (err) { toast(dbErrText(err), 'err', 8000); return; }
      renderDbGrid(tb, group);
    }
  };
  view.ondblclick = (e) => {
    const td = e.target.closest('td[data-edit]'); if (!td || !r) return;
    const row = r.rows[+td.closest('tr').dataset.row], ci = +td.dataset.ci, col = r.columns[ci], old = row[ci];
    if (old && typeof old === 'object') return;
    const inp = document.createElement('input'); inp.className = 't db-edit'; inp.value = old === null ? '' : String(old); inp.placeholder = 'NULL';
    td.textContent = ''; td.appendChild(inp); inp.focus(); inp.select();
    let done = false;
    const finish = async (ok) => {
      if (done) return; done = true;
      const v = inp.value;
      if (!ok || v === (old === null ? '' : String(old))) { renderDbGrid(tb, group); return; }
      try { await nex.db.update(c.id, tb.t, keyOf(row), { [col]: v === '' && old === null ? null : v }); toast(t('dbx.cellSaved'), 'ok'); } catch (err) { toast(dbErrText(err), 'err', 8000); }
      renderDbGrid(tb, group);
    };
    inp.onkeydown = (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); finish(true); } else if (ev.key === 'Escape') { ev.preventDefault(); finish(false); } };
    inp.onblur = () => finish(true);
  };
  view.onkeydown = (e) => { if (e.target.id === 'dbWhere' && e.key === 'Enter') { tb.where = e.target.value.trim(); tb.offset = 0; renderDbGrid(tb, group); } };
}
/* aba SQL: editor com autocompletar das tabelas, Ctrl+Enter roda */
const DANGER_SQL = /^\s*(drop|truncate|alter)\b|^\s*(delete|update)\b(?![\s\S]*\bwhere\b)/im;
let dbSqlCompletion = null;
function ensureDbCompletion() {
  if (dbSqlCompletion) return;
  dbSqlCompletion = monaco.languages.registerCompletionItemProvider('sql', {
    provideCompletionItems(model, pos) {
      const tb = allTabs().find((x) => x.kind === 'dbq' && x.model === model); const c = tb && dbs.conns.get(tb.conn);
      const w = model.getWordUntilPosition(pos), range = new monaco.Range(pos.lineNumber, w.startColumn, pos.lineNumber, w.endColumn);
      const kws = ['select', 'from', 'where', 'order by', 'group by', 'limit', 'insert into', 'values', 'update', 'set', 'delete from', 'join', 'left join', 'on', 'and', 'or', 'count(*)', 'distinct', 'create table', 'alter table'];
      return { suggestions: [...(c?.tables || []).map((x) => ({ label: x.name, kind: monaco.languages.CompletionItemKind.Struct, insertText: x.name, detail: x.view ? 'view' : t('dbx.table'), range })), ...kws.map((k) => ({ label: k, kind: monaco.languages.CompletionItemKind.Keyword, insertText: k, range }))] };
    }
  });
}
function renderDbQuery(tb, group) {
  const view = group.view, c = dbs.conns.get(tb.conn);
  ensureDbCompletion();
  tb.editor?.dispose();
  view.innerHTML = `<div class="dbq"><div class="tv-bar db-bar"><b>SQL</b><span class="dbk ${c?.kind || ''}">${esc(DB_KIND[c?.kind] || '')}</span><span class="tv-info">${esc(c?.label || '')}</span><button class="btn pri sm" data-dbq="run">▶ ${esc(t('dbx.run'))}</button></div><div class="dbq-ed"></div><div class="dbq-res" id="dbqRes">${tb.result || `<p class="tst-empty">${esc(t('dbx.queryHint'))}</p>`}</div></div>`;
  if (!tb.model || tb.model.isDisposed()) tb.model = monaco.editor.createModel(tb.sql, 'sql');
  tb.editor = monaco.editor.create(view.querySelector('.dbq-ed'), { model: tb.model, automaticLayout: true, minimap: { enabled: false }, fontFamily: FONTS[SET.fontFamily], fontSize: SET.fontSize, lineNumbers: 'on', scrollBeyondLastLine: false, wordWrap: 'on' });
  tb.editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => runDbQuery(tb, group));
  setTimeout(() => tb.editor?.focus(), 30);
  view.onclick = (e) => { if (e.target.closest('[data-dbq="run"]')) runDbQuery(tb, group); };
}
async function runDbQuery(tb, group) {
  const c = dbs.conns.get(tb.conn); if (!c) return;
  const sel = tb.editor.getSelection(), sql = (sel && !sel.isEmpty() ? tb.model.getValueInRange(sel) : tb.model.getValue()).trim();
  tb.sql = tb.model.getValue();
  if (!sql) return;
  if (DANGER_SQL.test(sql) && !(await ask(t('dbx.dangerT'), sql.slice(0, 300), t('dbx.run')))) return;
  if (!c.id && !(await dbEnsure(c))) return;
  const box = group.view.querySelector('#dbqRes'); if (box) box.innerHTML = `<p class="tst-empty">${esc(t('dbx.running'))}</p>`;
  try {
    const r = await nex.db.query(c.id, sql);
    tb.result = r.columns.length ? `<div class="dbq-info">${esc(t('dbx.rowsMs', { n: r.rows.length.toLocaleString(), ms: r.ms }))}${r.truncated ? ' · ' + esc(t('dbx.truncated')) : ''}</div>${dbResultTable(r)}` : `<div class="dbq-info ok">${esc(t('dbx.affected', { n: r.rowCount ?? 0, ms: r.ms }))}</div>`;
    if (!r.columns.length) { c.tables = await nex.db.tables(c.id).catch(() => c.tables); renderDbs(); }
  } catch (err) { tb.result = `<div class="dbc-err">${esc(dbErrText(err))}</div>`; }
  if (activeTab(group) === tb) { const b2 = group.view.querySelector('#dbqRes'); if (b2) b2.innerHTML = tb.result; }
}
/* nova conexão / editar conexão salva */
const dbDlg = { editing: null, kind: 'postgres' };
function openDbDialog(saved = null) {
  dbDlg.editing = saved; dbDlg.kind = saved?.kind || 'postgres';
  $('#dbDlgT').textContent = t(saved ? 'dbx.editT' : 'dbx.newT');
  $('#dbDlgTest').textContent = t('dbx.test'); $('#dbDlgNo').textContent = saved ? t('dbx.remove') : t('cancel'); $('#dbDlgGo').textContent = t('dbx.save');
  drawDbDialog(); $('#dbDlg').hidden = false;
  setTimeout(() => $('#dbDlgB input')?.focus(), 30);
}
function drawDbDialog() {
  const s = dbDlg.editing || {}, k = dbDlg.kind;
  $('#dbDlgB').innerHTML = `<div class="gd-f">${esc(t('dbx.kind'))}<div class="seg" id="dbKind">${['postgres', 'mysql', 'sqlite'].map((x) => `<button type="button" data-v="${x}" aria-pressed="${k === x}">${DB_KIND[x]}</button>`).join('')}</div></div>
    ${k === 'sqlite' ? `<div class="gd-f">${esc(t('dbx.file'))}<div class="gd-row"><code id="dbFile">${esc(s.file || t('dbx.noFile'))}</code><button class="btn sm" id="dbPick">${esc(t('gd.change'))}</button></div></div>`
    : `<label class="gd-f">${esc(t('dbx.url'))}<input class="t" id="dbUrl" placeholder="${k === 'mysql' ? 'mysql://usuario:senha@localhost:3306/banco' : 'postgres://usuario:senha@localhost:5432/banco'}" spellcheck="false"></label>
    <div class="db-grid2"><label class="gd-f">${esc(t('dbx.host'))}<input class="t" id="dbHost" value="${esc(s.host || 'localhost')}" spellcheck="false"></label><label class="gd-f">${esc(t('dbx.port'))}<input class="t" id="dbPort" value="${esc(s.port || (k === 'mysql' ? 3306 : 5432))}"></label>
    <label class="gd-f">${esc(t('dbx.user'))}<input class="t" id="dbUser" value="${esc(s.user || '')}" spellcheck="false"></label><label class="gd-f">${esc(t('dbx.password'))}<input class="t" id="dbPass" type="password" placeholder="${s.hasPassword ? esc(t('dbx.keepPass')) : ''}"></label>
    <label class="gd-f">${esc(t('dbx.database'))}<input class="t" id="dbName" value="${esc(s.database || '')}" spellcheck="false"></label><label class="gd-chk" style="align-self:end"><input type="checkbox" id="dbSsl"${s.ssl ? ' checked' : ''}> SSL</label></div>`}
    <label class="gd-f">${esc(t('dbx.label'))}<input class="t" id="dbLabel" value="${esc(s.name || '')}" placeholder="${esc(t('dbx.labelPh'))}"></label>
    <p class="mute gd-hint">${esc(t('dbx.passHint'))}</p><div class="dj-error" id="dbDlgErr" hidden></div>`;
}
function dbDlgValues() {
  const v = (id) => $('#' + id)?.value.trim() ?? '';
  if (dbDlg.kind === 'sqlite') return { kind: 'sqlite', file: dbDlg.file || dbDlg.editing?.file || '', name: v('dbLabel') || (dbDlg.file || '').split(/[\\/]/).pop() };
  const url = v('dbUrl');
  if (url) { const m = /^(\w+):\/\/(?:([^:@/]*)(?::([^@/]*))?@)?([^:/?]+)(?::(\d+))?\/?([^?]*)/.exec(url); if (m) return { kind: /mysql/i.test(m[1]) ? 'mysql' : 'postgres', host: m[4], port: m[5] ? +m[5] : undefined, user: decodeURIComponent(m[2] || ''), password: decodeURIComponent(m[3] || ''), database: m[6], ssl: /ssl/.test(url), name: v('dbLabel') || m[6] || m[4] }; }
  const pass = $('#dbPass').value;
  return { kind: dbDlg.kind, host: v('dbHost'), port: +v('dbPort') || undefined, user: v('dbUser'), ...(pass || !dbDlg.editing ? { password: pass } : {}), database: v('dbName'), ssl: $('#dbSsl').checked, name: v('dbLabel') || v('dbName') || v('dbHost') };
}
const dbDlgErr = (m) => { const e = $('#dbDlgErr'); e.hidden = !m; e.textContent = m || ''; };
$('#dbDlgB').addEventListener('click', async (e) => {
  const k = e.target.closest('#dbKind [data-v]'); if (k) { dbDlg.kind = k.dataset.v; drawDbDialog(); return; }
  if (e.target.closest('#dbPick')) { const f = await nex.pickFile?.({ title: 'SQLite', filters: [{ name: 'SQLite', extensions: ['db', 'sqlite', 'sqlite3', 'db3'] }] }).catch(() => null) ?? await nex.loose.pick().then((x) => (Array.isArray(x) ? x[0] : x)).catch(() => null); if (f) { dbDlg.file = f; $('#dbFile').textContent = f; } }
});
$('#dbDlgTest').addEventListener('click', async () => {
  dbDlgErr(''); const c = dbDlgValues(); if (dbDlg.editing && c.password === undefined) c.savedId = dbDlg.editing.id;
  $('#dbDlgTest').disabled = true;
  try { const r = await nex.db.connect(c); const tbs = await nex.db.tables(r.id); await nex.db.close(r.id); toast(t('dbx.testOk', { n: tbs.length }), 'ok'); } catch (err) { dbDlgErr(dbErrText(err)); }
  $('#dbDlgTest').disabled = false;
});
$('#dbDlgGo').addEventListener('click', async () => {
  const c = dbDlgValues(); if (dbDlg.editing) c.id = dbDlg.editing.id;
  if (c.kind === 'sqlite' && !c.file) { dbDlgErr(t('dbx.e.nofile')); return; }
  await nex.db.save(c); $('#dbDlg').hidden = true; toast(t('dbx.savedConn'), 'ok'); showSide('dbs'); refreshDbs();
});
$('#dbDlgNo').addEventListener('click', async () => {
  if (dbDlg.editing && await ask(t('dbx.removeQ', { n: dbDlg.editing.name || '' }), '', t('dbx.remove'))) { const key = 's:' + dbDlg.editing.id; const c = dbs.conns.get(key); if (c?.id) nex.db.close(c.id); dbs.conns.delete(key); await nex.db.remove(dbDlg.editing.id); refreshDbs(); }
  $('#dbDlg').hidden = true;
});
$('#dbDlgX').addEventListener('click', () => { $('#dbDlg').hidden = true; });
$('#dbDlg').addEventListener('keydown', (e) => { if (e.key === 'Escape') $('#dbDlg').hidden = true; });
/* ---------- painel de testes ---------- */
const tst = { root: null, loaded: false, busy: false, fws: [], files: {}, results: new Map(), out: '', last: null, open: new Set(), err: '' };
const testFwOf = (rel) => tst.fws.find((fw) => NexTests.testFiles(fw, [{ p: rel }]).length);
async function discoverTests() {
  if (!P) { tst.loaded = false; renderTests(); return; }
  const root = P.root;
  let pkg = null;
  if (P.files.some((f) => f.p === 'package.json')) { try { pkg = JSON.parse(await nex.read(root, 'package.json')); } catch {} }
  const fws = NexTests.detect(pkg, P.files);
  const files = {};
  for (const fw of fws) for (const rel of NexTests.testFiles(fw, P.files).slice(0, 400)) files[rel] = { fw, tests: [] };
  const rels = Object.keys(files);
  for (let i = 0; i < rels.length; i += 24) {
    const batch = rels.slice(i, i + 24);
    const texts = await Promise.all(batch.map((r) => Promise.resolve(docs.get(r)?.model.getValue() ?? nex.read(root, r)).catch(() => '')));
    batch.forEach((r, k) => { files[r].tests = files[r].fw === 'pytest' ? NexTests.parsePy(texts[k] || '') : NexTests.parseJs(texts[k] || ''); });
  }
  if (P?.root !== root) return;
  Object.assign(tst, { root, loaded: true, fws, files });
  for (const [rel, f] of Object.entries(files)) if (!f.tests.length) delete files[rel];
  renderTests(); markTestsInEditors();
}
const tKey = (fw, rel, tt) => NexTests.testKey(fw, rel, tt);
function testsFileChanged(rel, text) {
  const fw = tst.files[rel]?.fw || testFwOf(rel); if (!fw) return;
  const tests = fw === 'pytest' ? NexTests.parsePy(text) : NexTests.parseJs(text);
  if (tests.length) tst.files[rel] = { fw, tests }; else delete tst.files[rel];
  renderTests(); markTestsInEditors();
}
function statusOf(fw, rel, tt) { return tst.results.get(tKey(fw, rel, tt)) || null; }
const ST_ICON = { passed: '<span class="ts ok" aria-label="passou">✓</span>', failed: '<span class="ts bad" aria-label="falhou">✗</span>', skipped: '<span class="ts skip" aria-label="pulado">○</span>', none: '<span class="ts none" aria-hidden="true">•</span>', run: '<span class="ts run" aria-label="rodando"></span>' };
function renderTests() {
  const box = $('#tstView'); if (!box || $('#vTests').hidden) return;
  if (!P) { box.innerHTML = `<div class="tst-empty">${esc(t('tst.noProject'))}</div>`; return; }
  const files = Object.entries(tst.files);
  const all = files.flatMap(([rel, f]) => f.tests.map((tt) => statusOf(f.fw, rel, tt)?.status || 'none'));
  const count = (st) => all.filter((x) => x === st).length;
  const head = `<header class="tst-head"><h2>${esc(t('tst.title'))}</h2><button class="ib" data-tst="refresh" title="${esc(t('tst.refresh'))}" aria-label="${esc(t('tst.refresh'))}">↻</button>${tst.busy ? `<button class="btn sm" data-tst="stop">${esc(t('tst.stop'))}</button>` : `<button class="btn pri sm" data-tst="all"${files.length ? '' : ' disabled'}>▶ ${esc(t('tst.runAll'))}</button>`}</header>`;
  if (!tst.loaded) { box.innerHTML = head + `<div class="tst-empty">${esc(t('tst.loading'))}</div>`; return; }
  if (!files.length) { box.innerHTML = head + `<div class="tst-empty">${esc(t('tst.none'))}</div>`; return; }
  const sum = tst.last ? `<div class="tst-sum${count('failed') ? ' bad' : ''}">${tst.busy ? esc(t('tst.running')) : esc(t('tst.sum', { p: count('passed'), f: count('failed'), s: count('skipped'), ms: (tst.last.ms / 1000).toFixed(1).replace('.', ',') }))}</div>` : `<div class="tst-sum mute">${esc(t('tst.found', { n: all.length, f: files.length, fw: tst.fws.map((x) => ({ jest: 'Jest', vitest: 'Vitest', node: 'node --test', pytest: 'pytest' })[x]).join(', ') }))}</div>`;
  const rows = files.map(([rel, f]) => {
    const sts = f.tests.map((tt) => statusOf(f.fw, rel, tt)?.status || 'none');
    const fileSt = tst.busy && tst.running?.has(rel) ? 'run' : sts.includes('failed') ? 'failed' : sts.every((x) => x === 'passed' || x === 'skipped') && sts.includes('passed') ? 'passed' : 'none';
    const open = tst.open.has(rel) || sts.includes('failed');
    const tests = open ? f.tests.map((tt, i) => {
      const r = statusOf(f.fw, rel, tt), st = tst.busy && tst.running?.has(rel) ? 'run' : r?.status || (tt.skip ? 'skipped' : 'none');
      return `<div class="tst-t" data-tst-open="${esc(rel)}" data-line="${tt.line}">${ST_ICON[st]}<span class="tst-n">${tt.suite.length ? `<small>${esc(tt.suite.join(' › '))} › </small>` : ''}${esc(tt.name)}</span>${r?.ms ? `<em>${r.ms} ms</em>` : ''}<button class="ib tst-play" data-tst-one="${esc(rel)}" data-i="${i}" title="${esc(t('tst.runOne'))}" aria-label="${esc(t('tst.runOne'))}">▶</button></div>${r?.status === 'failed' && r.message ? `<pre class="tst-msg">${esc(r.message.slice(0, 1500))}</pre>` : ''}`;
    }).join('') : '';
    return `<div class="tst-f"><div class="tst-fh" data-tst-toggle="${esc(rel)}">${CHEV_OF(open)}${ST_ICON[fileSt]}<span class="tst-fn" title="${esc(rel)}">${esc(baseName(rel))}<small>${esc(rel.includes('/') ? rel.replace(/\/[^/]*$/, '') : '')}</small></span><em>${f.tests.length}</em><button class="ib tst-play" data-tst-file="${esc(rel)}" title="${esc(t('tst.runFile'))}" aria-label="${esc(t('tst.runFile'))}">▶</button></div>${tests}</div>`;
  }).join('');
  box.innerHTML = head + sum + (tst.err ? `<div class="tst-err">${esc(tst.err)}</div>` : '') + `<div class="tst-list">${rows}</div>${tst.out ? `<details class="tst-out"><summary>${esc(t('tst.output'))}</summary><pre>${esc(tst.out.slice(-8000))}</pre></details>` : ''}`;
}
const CHEV_OF = (open) => `<svg class="chev${open ? ' open' : ''}" width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4l4 4-4 4" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>`;
async function runTests({ fw, files, name, suite } = {}) {
  if (!P) { toast(t('t.noProject'), 'info'); return; }
  if (tst.busy) return;
  if (!tst.loaded || tst.root !== P.root) await discoverTests();
  const groups2 = fw ? [{ fw, files: files || [] }] : tst.fws.map((x) => ({ fw: x, files: [] }));
  if (!groups2.length) { toast(t('tst.none'), 'info', 6000); return; }
  if (SET.saveBeforeRun) await saveAll();
  showSide('tests');
  tst.busy = true; tst.err = ''; tst.running = new Set(groups2.flatMap((g) => g.files.length ? g.files : Object.keys(tst.files).filter((r) => tst.files[r].fw === g.fw)));
  tst.last = tst.last || { ms: 0 }; renderTests();
  let total = 0, outs = [];
  try {
    for (const g of groups2) {
      const py = P.venv ? (WIN ? '.venv\\Scripts\\python.exe' : '.venv/bin/python') : (WIN ? 'python' : 'python3');
      const cmd = NexTests.commandFor(g.fw, { files: g.files, name, suite, py, all: Object.keys(tst.files).filter((r) => tst.files[r].fw === g.fw) });
      logOutput('tests', t('out.running', { c: cmd }) + '\n');
      let r;
      try { r = await nex.tests.run(P.root, cmd); } catch (err) { tst.err = errMsg(err); break; }
      total += r.ms; outs.push(r.out);
      logOutput('tests', r.out + '\n');
      const results = g.fw === 'jest' ? NexTests.parseJest(r.report, P.root) : NexTests.parseJUnit(r.report);
      if (!results.length && r.code !== 0) tst.err = r.code === 'stopped' ? t('tst.stopped') : t(/not found|não é reconhecido|ENOENT|No module named pytest|could not determine executable/i.test(r.out) ? 'tst.missing' : 'tst.noReport', { fw: g.fw });
      // rodando um teste só, as ferramentas podem marcar os outros como pulados: só o teste escolhido muda
      for (const res of results) if (!name || res.name === name) tst.results.set(NexTests.resultKey(g.fw, res), res);
    }
  } finally {
    tst.busy = false; tst.running = null; tst.out = outs.join('\n').trim(); tst.last = { ms: total };
    renderTests(); markTestsInEditors();
  }
  const sum = NexTests.summary([...tst.results.values()]);
  if (sum.failed) toast(t('tst.failedToast', { n: sum.failed }), 'err', 5000);
}
/* marcas ✓/✗ na margem e "▶ Rodar" em cima de cada teste */
const testDecos = new Map();
function markTestsInEditors() {
  for (const [rel, d] of docs) {
    const f = tst.files[rel];
    const decs = !f ? [] : f.tests.map((tt) => { const st = statusOf(f.fw, rel, tt)?.status; return st ? { range: new monaco.Range(tt.line, 1, tt.line, 1), options: { glyphMarginClassName: 'tglyph ' + st, glyphMarginHoverMessage: { value: t('tst.st.' + st) } } } : null; }).filter(Boolean);
    testDecos.set(rel, d.model.deltaDecorations(testDecos.get(rel) || [], decs));
  }
  codeLensEmitter.fire();
}
const codeLensEmitter = new monaco.Emitter();
monaco.editor.registerCommand('nex.test.run', (_acc, rel, i) => { const f = tst.files[rel], tt = f?.tests[i]; if (tt) runTests({ fw: f.fw, files: [rel], name: tt.name, suite: tt.suite }); });
for (const lang of ['javascript', 'typescript', 'python']) monaco.languages.registerCodeLensProvider(lang, {
  onDidChange: codeLensEmitter.event,
  provideCodeLenses(model) {
    const rel = [...docs].find(([, d]) => d.model === model)?.[0], f = rel && tst.files[rel];
    if (!f) return { lenses: [], dispose() {} };
    return { lenses: f.tests.map((tt, i) => { const r = statusOf(f.fw, rel, tt); return { range: new monaco.Range(tt.line, 1, tt.line, 1), command: { id: 'nex.test.run', title: '▶ ' + t('tst.runOne') + (r ? ' · ' + t('tst.st.' + r.status) : ''), arguments: [rel, i] } }; }), dispose() {} };
  },
  resolveCodeLens: (_m, l) => l
});
$('#tstView')?.addEventListener('click', (e) => {
  const b = e.target.closest('[data-tst]');
  if (b) { const a = b.dataset.tst; if (a === 'all') runTests({}); else if (a === 'stop') nex.tests.stop(); else if (a === 'refresh') { tst.loaded = false; discoverTests(); } return; }
  const one = e.target.closest('[data-tst-one]');
  if (one) { const rel = one.dataset.tstOne, f = tst.files[rel], tt = f?.tests[+one.dataset.i]; if (tt) runTests({ fw: f.fw, files: [rel], name: tt.name, suite: tt.suite }); return; }
  const file = e.target.closest('[data-tst-file]');
  if (file) { const rel = file.dataset.tstFile; runTests({ fw: tst.files[rel].fw, files: [rel] }); return; }
  const tog = e.target.closest('[data-tst-toggle]');
  if (tog) { const rel = tog.dataset.tstToggle; if (tst.open.has(rel)) tst.open.delete(rel); else tst.open.add(rel); renderTests(); return; }
  const op = e.target.closest('[data-tst-open]');
  if (op) openPath(op.dataset.tstOpen, true, +op.dataset.line, true);
});
/* ---------- prévias: Markdown formatado ao lado e CSV/JSON em tabela ---------- */
const MD_FILE = /\.(md|markdown|mdx)$/i, TABLE_FILE = /\.(csv|tsv)$/i;
const previewKindOf = (rel) => (!rel ? null : MD_FILE.test(rel) ? 'md' : TABLE_FILE.test(rel) || /\.json$/i.test(rel) ? 'table' : null);
function openPreview(rel, groupId = focusedGroupId) {
  const mode = previewKindOf(rel); if (!mode) return;
  const id = 'pv:' + rel;
  const existing = [...groups.values()].find((g) => g.tabs.some((x) => x.id === id));
  if (existing) { activate(id, false, existing.id); return; }
  const tab = { id, kind: 'preview', mode, src: rel, sort: null, q: '', limit: 1000 };
  if (mode === 'md') {
    // Markdown: ao lado do código, para ver enquanto escreve
    const other = [...groups.values()].find((g) => g.id !== groupId);
    const target = other || createEditorSplit(groupId, 'horizontal', false, { empty: true });
    if (!target) return;
    target.tabs.push(tab); activate(id, false, target.id); focusedGroupId = groupId; groups.get(groupId)?.editor.focus();
    return;
  }
  const g = groups.get(groupId); g.tabs.splice(g.tabs.findIndex((x) => x.id === g.activeId) + 1, 0, tab);
  activate(id, true, groupId);
}
const previewTimers = new Map();
function previewSoon(rel) {
  const targets = [...groups.values()].filter((g) => { const tb = activeTab(g); return tb?.kind === 'preview' && tb.src === rel; });
  if (!targets.length) return;
  clearTimeout(previewTimers.get(rel));
  previewTimers.set(rel, setTimeout(() => { for (const g of targets) if (activeTab(g)?.src === rel) renderPreview(activeTab(g), g, true); }, 250));
}
async function previewText(rel) {
  const d = docs.get(rel); if (d) return d.model.getValue();
  return isLoose(rel) ? nex.loose.read(rel) : nex.read(P.root, rel);
}
const relJoin = (base, href) => { const parts = (base.includes('/') ? base.replace(/\/[^/]*$/, '') + '/' + href : href).split('/'); const out = []; for (const p of parts) { if (p === '..') out.pop(); else if (p && p !== '.') out.push(p); } return out.join('/'); };
async function renderPreview(tb, group, live = false) {
  const view = group.view;
  let text;
  try { text = await previewText(tb.src); } catch (err) { view.innerHTML = `<div class="pv-err">${esc(errMsg(err))}</div>`; return; }
  if (activeTab(group) !== tb) return;
  if (tb.mode === 'md') return renderMarkdown(tb, group, text, live);
  return renderTableView(tb, group, text);
}
function renderMarkdown(tb, group, text, live) {
  const view = group.view;
  const prevScroll = view.querySelector('.mdv-wrap')?.scrollTop || 0;
  const html = DOMPurify.sanitize(marked.parse(text, { gfm: true, breaks: false }), { ADD_ATTR: ['target'] });
  view.innerHTML = `<div class="mdv-wrap"><article class="mdv">${html || `<p class="mute">${esc(t('pv.empty'))}</p>`}</article></div>`;
  const wrap = view.querySelector('.mdv-wrap');
  if (live) wrap.scrollTop = prevScroll;
  // imagens do projeto (caminho relativo ao .md)
  for (const img of view.querySelectorAll('img')) {
    const src = img.getAttribute('src') || '';
    if (!src || /^(https?:|data:)/i.test(src)) continue;
    img.removeAttribute('src');
    const rel = isLoose(tb.src) ? null : relJoin(tb.src, decodeURI(src.split(/[?#]/)[0]));
    if (rel && P?.files.some((f) => f.p === rel)) nex.dataUrl(P.root, rel).then((u) => { img.src = u; }).catch(() => {});
  }
  // blocos de código com as cores do tema
  for (const code of view.querySelectorAll('pre > code')) {
    const lang = (/language-([\w+-]+)/.exec(code.className) || [])[1];
    const id = lang && (monaco.languages.getLanguages().find((l) => l.id === lang || l.aliases?.some((a) => a.toLowerCase() === lang.toLowerCase()) || l.extensions?.includes('.' + lang))?.id);
    if (id) monaco.editor.colorize(code.textContent.replace(/\n$/, ''), id, { tabSize: 2 }).then((h) => { code.innerHTML = h; code.classList.add('colorized'); }).catch(() => {});
  }
  view.onclick = (e) => {
    const a = e.target.closest('a[href]'); if (!a) return;
    e.preventDefault();
    const href = a.getAttribute('href');
    if (href.startsWith('#')) { const target = view.querySelector(`[id="${CSS.escape(decodeURIComponent(href.slice(1)))}"]`) || [...view.querySelectorAll('h1,h2,h3,h4')].find((h) => h.textContent.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-') === href.slice(1).toLowerCase()); target?.scrollIntoView({ block: 'start' }); return; }
    if (/^(https?:|mailto:)/i.test(href)) { nex.openUrl(href, SET.browser).catch(() => {}); return; }
    const rel = relJoin(tb.src, decodeURI(href.split('#')[0]));
    if (P?.files.some((f) => f.p === rel)) openPath(rel, true, null, true);
  };
  // rolar o código rola a prévia junto
  const ed = [...groups.values()].find((g) => g !== group && g.editor.getModel() === docs.get(tb.src)?.model)?.editor;
  tb.scrollSub?.dispose();
  if (ed) tb.scrollSub = ed.onDidScrollChange((ev) => {
    if (activeTab(group) !== tb || !ev.scrollTopChanged) return;
    const max = ev.scrollHeight - ed.getLayoutInfo().height, w = group.view.querySelector('.mdv-wrap');
    if (w && max > 0) w.scrollTop = (ev.scrollTop / max) * (w.scrollHeight - w.clientHeight);
  });
}
function renderTableView(tb, group, text) {
  const view = group.view;
  const data = /\.json$/i.test(tb.src) ? NexTable.fromJSON(text) : NexTable.fromCSV(text, /\.tsv$/i.test(tb.src) ? '\t' : undefined);
  if (!data || !data.headers.length) { view.innerHTML = `<div class="pv-err">${esc(t(/\.json$/i.test(tb.src) ? 'pv.notTable' : 'pv.empty'))}</div>`; return; }
  const numeric = NexTable.numericCols(data);
  let rows = NexTable.filterRows(data.rows, tb.q);
  if (tb.sort) rows = NexTable.sortRows(rows, tb.sort.col, tb.sort.dir, numeric[tb.sort.col]);
  const shown = rows.slice(0, tb.limit);
  const sep = { ',': t('pv.sepComma'), ';': t('pv.sepSemi'), '\t': 'Tab', '|': '|' }[data.delim];
  const head = data.headers.map((h, i) => `<th data-col="${i}" class="${numeric[i] ? 'num' : ''}" aria-sort="${tb.sort?.col === i ? (tb.sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}" title="${esc(t('pv.sortHint'))}">${esc(h)}<span class="tv-arrow">${tb.sort?.col === i ? (tb.sort.dir === 'asc' ? '▲' : '▼') : ''}</span></th>`).join('');
  const body = shown.map((r, k) => `<tr><td class="tv-n">${k + 1}</td>${data.headers.map((_, c) => { const v = r[c] ?? ''; return `<td class="${numeric[c] ? 'num' : ''}"${v.length > 60 ? ` title="${esc(v.slice(0, 2000))}"` : ''}>${esc(v.length > 200 ? v.slice(0, 200) + '…' : v)}</td>`; }).join('')}</tr>`).join('');
  const focusQ = document.activeElement?.id === 'tvQ', pos = focusQ ? document.activeElement.selectionStart : 0;
  view.innerHTML = `<div class="tv"><div class="tv-bar"><input class="t" id="tvQ" placeholder="${esc(t('pv.filter'))}" value="${esc(tb.q)}" spellcheck="false"><span class="tv-info">${esc(t('pv.info', { r: rows.length.toLocaleString(), t: data.rows.length.toLocaleString(), c: data.headers.length }))}${sep ? ' · ' + esc(t('pv.sep', { s: sep })) : ''}</span><button class="btn sm" data-tv="source">${esc(t('pv.source'))}</button></div>
    <div class="tv-scroll"><table class="tv-t"><thead><tr><th class="tv-n">#</th>${head}</tr></thead><tbody>${body}</tbody></table>${rows.length > shown.length ? `<button class="btn sm tv-more" data-tv="more">${esc(t('pv.more', { n: Math.min(1000, rows.length - shown.length).toLocaleString() }))}</button>` : ''}</div></div>`;
  if (focusQ) { const q = view.querySelector('#tvQ'); q.focus(); q.setSelectionRange(pos, pos); }
  view.oninput = (e) => { if (e.target.id === 'tvQ') { tb.q = e.target.value; tb.limit = 1000; renderTableView(tb, group, text); } };
  view.onclick = (e) => {
    const th = e.target.closest('th[data-col]');
    if (th) { const col = +th.dataset.col; tb.sort = tb.sort?.col !== col ? { col, dir: 'asc' } : tb.sort.dir === 'asc' ? { col, dir: 'desc' } : null; renderTableView(tb, group, text); return; }
    const b = e.target.closest('[data-tv]'); if (!b) return;
    if (b.dataset.tv === 'more') { tb.limit += 1000; renderTableView(tb, group, text); }
    else if (b.dataset.tv === 'source') openPath(tb.src, true, null, true, group.id);
  };
}
/* ---------- editor de temas ---------- */
const TE_UI = [['bg', 'te.bg'], ['ink', 'te.ink'], ['mute', 'te.mute'], ['acc', 'te.acc'], ['acc2', 'te.acc2'], ['status', 'te.status']];
const TE_CODE = [['bg', 'te.cbg'], ['fg', 'te.cfg'], ['kw', 'te.kw'], ['ctl', 'te.ctl'], ['str', 'te.str'], ['num', 'te.num'], ['com', 'te.com'], ['fn', 'te.fn'], ['type', 'te.type'], ['tag', 'te.tag'], ['attr', 'te.attr']];
const TE_SAMPLE = `// Carrinho da loja
import { formatar } from "./util";

class Carrinho {
  constructor() { this.itens = []; }
  adicionar(produto, qtd = 1) {
    if (qtd <= 0) return false;
    this.itens.push({ produto, qtd });
    return true;
  }
  total() {
    return this.itens.reduce((s, i) => s + i.produto.preco * i.qtd, 0);
  }
}
const LIMITE = 42;
export default new Carrinho();`;
function openThemeEditor(baseId, editing) {
  const base = T[baseId] || T.nexcode;
  const group = activeGroup();
  let tb = allTabs().find((x) => x.kind === 'themeEdit');
  if (!tb) {
    const name = editing ? base.n : t('te.defaultName', { n: base.n });
    tb = { id: 'themeEdit', kind: 'themeEdit', prevTheme: SET.theme, saved: false, baseId: base.id, draft: NexThemeMaker.draftOf(base, editing ? base.id : 'meu-' + NexThemeMaker.slug(name) + '-' + Date.now().toString(36).slice(-4), name) };
    group.tabs.push(tb);
  }
  const owner = [...groups.values()].find((g) => g.tabs.includes(tb)) || group;
  activate(tb.id, false, owner.id);
}
let tePreviewRaf = 0;
function themePreview(tb) {
  cancelAnimationFrame(tePreviewRaf);
  tePreviewRaf = requestAnimationFrame(() => {
    const th = NexThemeMaker.build(tb.draft);
    T[th.id] = th; defineNxTheme(th); applyTheme(th.id);
    for (const group of groups.values()) if (activeTab(group) === tb) drawThemeChecks(tb, group, th);
  });
}
const teGet = (d, k) => (k.startsWith('code.') ? d.code[k.slice(5)] : d[k]);
const teSet = (d, k, v) => { if (k.startsWith('code.')) d.code[k.slice(5)] = v; else d[k] = v; };
function drawThemeChecks(tb, group, th) {
  const box = group.view.querySelector('#teChecks'); if (!box) return;
  const bad = NexThemeMaker.checks(th);
  const names = Object.fromEntries([...TE_UI.map(([k, l]) => [k, t(l)]), ...TE_CODE.map(([k, l]) => ['code.' + k, t(l)]), ['status', t('te.status')]]);
  box.innerHTML = bad.length ? `<b>${esc(t('te.hard'))}</b> ${bad.map((b) => `${esc(names[b.key] || b.key)} (${String(b.ratio).replace('.', ',')}:1, ${esc(t('te.need', { n: String(b.min).replace('.', ',') }))})`).join(' · ')}` : `<span class="te-ok">${esc(t('te.allGood'))}</span>`;
  box.classList.toggle('bad', !!bad.length);
  for (const el of group.view.querySelectorAll('[data-te-row]')) el.classList.toggle('warn', bad.some((b) => b.key === el.dataset.teRow));
  const pv = group.view.querySelector('#tePrev'); if (pv) { pv.style.background = th.syn.bg; pv.style.color = th.syn.fg; pv.innerHTML = hlCode(TE_SAMPLE, th); }
}
function renderThemeEditor(tb, group) {
  const d = tb.draft, view = group.view;
  const row = (k, label) => { const v = teGet(d, k); return `<label class="te-row" data-te-row="${k}"><input type="color" data-tc="${k}" value="${v}" aria-label="${esc(t(label))}"><span>${esc(t(label))}</span><input class="t te-hex" data-th="${k}" value="${v}" maxlength="7" spellcheck="false" aria-label="${esc(t(label))} (hex)"></label>`; };
  const isCustom = !!T[d.id]?.custom && (SET.customThemes || []).some((x) => x.id === d.id);
  view.innerHTML = `<div class="te"><div class="te-form">
    <h1>${esc(t('te.title'))}</h1><p class="te-sub">${esc(t('te.sub'))}</p>
    <div class="te-top"><label class="gd-f">${esc(t('te.name'))}<input class="t" id="teName" value="${esc(d.n)}" maxlength="40"></label>
    <label class="gd-f">${esc(t('te.base'))}<select class="t" id="teBase">${THEMES.filter((x) => x.id !== d.id).map((x) => `<option value="${x.id}"${x.id === tb.baseId ? ' selected' : ''}>${esc(x.n)}</option>`).join('')}</select></label>
    <div class="gd-f">${esc(t('te.kind'))}<div class="seg" id="teType"><button type="button" data-v="dark" aria-pressed="${d.type !== 'light'}">${esc(t('te.dark'))}</button><button type="button" data-v="light" aria-pressed="${d.type === 'light'}">${esc(t('te.light'))}</button></div></div></div>
    <h2>${esc(t('te.uiH'))}</h2><div class="te-grid">${TE_UI.map(([k, l]) => row(k, l)).join('')}</div>
    <h2>${esc(t('te.codeH'))}</h2><div class="te-grid">${TE_CODE.map(([k, l]) => row('code.' + k, l)).join('')}</div>
    <div class="te-checks" id="teChecks" role="status"></div>
    <div class="te-acts"><button class="btn pri" id="teSave">${esc(t('te.save'))}</button><button class="btn" id="teExport">${esc(t('te.export'))}</button><button class="btn" id="teDiscard">${esc(t('te.discard'))}</button>${isCustom ? `<button class="btn danger" id="teDelete">${esc(t('te.delete'))}</button>` : ''}</div>
  </div><div class="te-side"><pre class="te-prev" id="tePrev"></pre><p class="te-tip">${esc(t('te.tip'))}</p></div></div>`;
  const sync = (k, v, from) => {
    if (!NexThemeMaker.HEX.test(v)) return;
    teSet(d, k, v.toLowerCase()); tb.saved = false;
    if (from !== 'color') view.querySelector(`[data-tc="${k}"]`).value = v;
    if (from !== 'hex') view.querySelector(`[data-th="${k}"]`).value = v;
    themePreview(tb);
  };
  view.oninput = (e) => {
    const c = e.target.dataset.tc, h = e.target.dataset.th;
    if (c) sync(c, e.target.value, 'color');
    else if (h) { const v = e.target.value.trim(); sync(h, v.startsWith('#') ? v : '#' + v, 'hex'); }
    else if (e.target.id === 'teName') { d.n = e.target.value.trim() || d.n; tb.saved = false; }
  };
  view.onchange = (e) => {
    if (e.target.id !== 'teBase') return;
    const base = T[e.target.value]; if (!base) return;
    tb.baseId = base.id; tb.draft = NexThemeMaker.draftOf(base, d.id, d.n); tb.saved = false;
    renderThemeEditor(tb, group); themePreview(tb);
  };
  view.onclick = async (e) => {
    const ty = e.target.closest('#teType [data-v]');
    if (ty) { const next = ty.dataset.v; if (next !== d.type) { d.type = next; tb.saved = false; renderThemeEditor(tb, group); themePreview(tb); } return; }
    if (e.target.closest('#teSave')) { saveCustomTheme(tb); return; }
    if (e.target.closest('#teExport')) { exportTheme(NexThemeMaker.build(d)); return; }
    if (e.target.closest('#teDiscard')) { tb.saved = false; closeTab(tb.id, false, group.id); return; }
    if (e.target.closest('#teDelete')) {
      if (!(await ask(t('te.deleteQ', { n: d.n }), '', t('te.delete')))) return;
      setSetting('customThemes', (SET.customThemes || []).filter((x) => x.id !== d.id));
      const i = THEMES.findIndex((x) => x.id === d.id); if (i >= 0) THEMES.splice(i, 1); delete T[d.id];
      tb.saved = true; setSetting('theme', THEMES.some((x) => x.id === tb.prevTheme) ? tb.prevTheme : 'nexcode'); closeTab(tb.id, true, group.id);
    }
  };
  drawThemeChecks(tb, group, NexThemeMaker.build(d));
  if (SET.theme !== d.id) themePreview(tb);
}
function registerCustomTheme(th) {
  T[th.id] = th; defineNxTheme(th);
  const i = THEMES.findIndex((x) => x.id === th.id); if (i >= 0) THEMES[i] = th; else THEMES.push(th);
  setSetting('customThemes', [...(SET.customThemes || []).filter((x) => x.id !== th.id), th]);
}
function saveCustomTheme(tb) {
  const th = NexThemeMaker.build(tb.draft);
  registerCustomTheme(th);
  tb.saved = true; tb.prevTheme = th.id;
  setSetting('theme', th.id);
  toast(t('te.saved', { n: th.n }), 'ok');
  for (const group of groups.values()) if (activeTab(group) === tb) renderThemeEditor(tb, group);
}
async function exportTheme(th) {
  const json = JSON.stringify({ nexcode: 'theme', version: VERSION, theme: { n: th.n, type: th.type, ui: th.ui, syn: th.syn } }, null, 2);
  try { const f = await nex.settingsFile.export(json, 'tema-' + NexThemeMaker.slug(th.n) + '.json'); if (f) toast(t('te.exported', { f }), 'ok', 5000); } catch (err) { toast(errMsg(err), 'err'); }
}
async function importTheme() {
  let th;
  try { const text = await nex.settingsFile.import(); if (text == null) return; th = NexThemeMaker.validate(JSON.parse(text)); } catch { th = null; }
  if (!th) { toast(t('te.importBad'), 'err', 6000); return; }
  if (T[th.id] && !T[th.id].custom) th.id += '-2';
  registerCustomTheme(th); setSetting('theme', th.id);
  toast(t('te.imported', { n: th.n }), 'ok');
  for (const group of groups.values()) if (activeTab(group)?.kind === 'settings') drawSettings(group);
}
/* ---------- tour para iniciantes: mostra onde fica cada coisa ---------- */
const TOUR = [
  { el: () => $('nav.act [data-v="files"]'), k: 'files' },
  { el: () => $('#cc'), k: 'search' },
  { el: () => document.querySelector('.editor-group.focused [data-group-action="run"]:not([hidden])') || $('#stRun:not([hidden])') || $('#mbar'), k: 'run' },
  { el: () => $('nav.act [data-v="scm"]'), k: 'git' },
  { el: () => $('nav.act [data-v="ai"]'), k: 'ai' },
  { el: () => $('nav.act [data-v="ext"]'), k: 'ext' },
  { el: () => $('#aGear'), k: 'gear' }
];
let tourStep = -1;
function startTour() {
  closeMenu?.();
  tourStep = 0; document.body.classList.remove('zen');
  let box = $('#tour');
  if (!box) {
    box = document.createElement('div'); box.id = 'tour'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
    box.innerHTML = '<div class="tour-hole"></div><div class="tour-card" aria-live="polite"><small class="tour-n"></small><h3></h3><p></p><div class="tour-acts"><button class="btn sm tour-skip"></button><span class="tour-sp"></span><button class="btn sm tour-back"></button><button class="btn pri sm tour-next"></button></div></div>';
    document.body.appendChild(box);
    box.querySelector('.tour-skip').onclick = () => endTour();
    box.querySelector('.tour-back').onclick = () => { if (tourStep > 0) { tourStep--; drawTour(); } };
    box.querySelector('.tour-next').onclick = () => { if (tourStep < TOUR.length - 1) { tourStep++; drawTour(); } else endTour(); };
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); endTour(); } else if (e.key === 'ArrowRight') box.querySelector('.tour-next').click(); else if (e.key === 'ArrowLeft') box.querySelector('.tour-back').click(); });
    window.addEventListener('resize', () => { if (tourStep >= 0) drawTour(); });
  }
  box.hidden = false; drawTour();
}
function drawTour() {
  const box = $('#tour'), step = TOUR[tourStep]; if (!box || !step) return;
  const el = step.el(), r = el?.getBoundingClientRect();
  const hole = box.querySelector('.tour-hole'), card = box.querySelector('.tour-card');
  const pad = 6, R = r && r.width ? { x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 } : { x: innerWidth / 2, y: innerHeight / 3, w: 0, h: 0 };
  Object.assign(hole.style, { left: R.x + 'px', top: R.y + 'px', width: R.w + 'px', height: R.h + 'px' });
  card.querySelector('.tour-n').textContent = t('tour.of', { a: tourStep + 1, b: TOUR.length });
  card.querySelector('h3').textContent = t('tour.' + step.k + '.t');
  card.querySelector('p').textContent = t('tour.' + step.k + '.d', { k: keyFor('go.file'), p: keyFor('view.palette'), r: keyFor('run.run') });
  card.querySelector('.tour-skip').textContent = t('tour.skip');
  card.querySelector('.tour-back').textContent = t('tour.back'); card.querySelector('.tour-back').hidden = tourStep === 0;
  card.querySelector('.tour-next').textContent = t(tourStep === TOUR.length - 1 ? 'tour.done' : 'tour.next');
  // o cartão fica do lado com mais espaço (direita da barra lateral, ou embaixo da barra de cima)
  const cw = 320;
  card.style.width = cw + 'px';
  const ch = card.offsetHeight || 170;
  let x = R.x + R.w + 14, y = R.y;
  if (x + cw > innerWidth - 12) { x = Math.max(12, Math.min(R.x, innerWidth - cw - 12)); y = R.y + R.h + 12; }
  if (y + ch > innerHeight - 12) y = Math.max(12, R.y - ch - 12);
  Object.assign(card.style, { left: x + 'px', top: Math.max(12, y) + 'px' });
  card.querySelector('.tour-next').focus();
}
function endTour() {
  tourStep = -1; const box = $('#tour'); if (box) box.hidden = true;
  if (!store.tourDone) { store.tourDone = true; nex.store.set({ tourDone: true }); }
  activeGroup()?.editor.focus();
}
/* ---------- configurações na nuvem (Gist secreto no GitHub) ---------- */
const sync = { busy: false, err: '', applying: false, timer: 0 };
function syncPayload() {
  const settings = Object.fromEntries(Object.entries(SET).filter(([k]) => k in DEF && !MACHINE_KEYS.includes(k)));
  return { nexcode: 'sync', version: VERSION, at: Date.now(), settings, extensions: NexVsx.installed().map((m) => m.id), ...(SET.notesSync !== false && notesSt.global ? { notes: notesSt.global } : {}) };
}
function mergeSettings(src) {
  const next = { ...SET }, changed = [];
  for (const [k, v] of Object.entries(src || {})) {
    if (!(k in DEF) || MACHINE_KEYS.includes(k)) continue;
    if (typeof v !== typeof DEF[k] || Array.isArray(v) !== Array.isArray(DEF[k])) continue;
    if (JSON.stringify(v) !== JSON.stringify(SET[k])) changed.push(k);
    next[k] = v;
  }
  return { next, changed };
}
const syncErr = (err) => { const m = String(err?.message || err); return /NEX_GH_BAD_TOKEN/.test(m) ? t('gh.err.expired') : /NEX_NO_GH/.test(m) ? t('gd.err.noGh') : /NEX_GH_LOGIN/.test(m) ? t('sync.err.login') : /NEX_GH_SCOPE/.test(m) ? t('sync.err.scope') : /NEX_SYNC_GONE/.test(m) ? t('sync.err.gone') : errMsg(err); };
async function syncTerminal(cmd) { const tm = await ensureTerm(); if (tm.mode === 'pipe') tm.xt.write(cmd + '\r\n'); nex.term.write(tm.id, cmd + '\r'); showPanel(); selectPanel('terminal'); }
function syncFailed(err, manual) {
  sync.err = syncErr(err);
  const m = String(err?.message || err);
  if (/NEX_SYNC_GONE/.test(m)) { store.syncGist = null; nex.store.set({ syncGist: null }); }
  if (manual) { toast(sync.err, 'err', 8000); if (/NEX_GH_LOGIN|NEX_GH_BAD_TOKEN/.test(m)) openGhLogin(); }
}
function refreshSyncPanel() { for (const group of groups.values()) if (activeTab(group)?.kind === 'settings') { const el = group.view.querySelector('#syncBox'); if (el) el.outerHTML = syncPanel(); } }
function syncPanel() {
  const on = !!store.syncGist;
  const status = sync.busy ? t('sync.busy') : sync.err ? sync.err : on ? (store.syncAt ? t('sync.last', { a: agoText(store.syncAt) }) : t('sync.never')) : '';
  return `<div id="syncBox" class="syncbox${sync.err ? ' err' : ''}">${on
    ? `<p class="sync-st"><b>${esc(t('sync.on'))}</b> ${esc(status)}</p><div class="sync-acts"><button class="btn sm" data-sync="push"${sync.busy ? ' disabled' : ''}>${esc(t('sync.push'))}</button><button class="btn sm" data-sync="pull"${sync.busy ? ' disabled' : ''}>${esc(t('sync.pull'))}</button><button class="btn sm" data-sync="off"${sync.busy ? ' disabled' : ''}>${esc(t('sync.off'))}</button></div>
       <label class="gd-chk"><input type="checkbox" data-k="syncAuto"${SET.syncAuto ? ' checked' : ''}> ${esc(t('sync.auto'))}</label>`
    : `<p>${esc(t('sync.offD'))}</p>${status ? `<p class="sync-st">${esc(status)}</p>` : ''}<button class="btn pri sm" data-sync="on"${sync.busy ? ' disabled' : ''}>${esc(sync.busy ? t('sync.busy') : t('sync.enable'))}</button>`}
    <p class="mute sync-priv">${esc(t('sync.privacy'))}</p></div>`;
}
async function applyRemote(data) {
  if (SET.notesSync !== false && data.notes && Array.isArray(data.notes.notes) && (data.notes.updated || 0) > (notesSt.global?.updated || 0)) { try { notesSt.global = await nex.notes.save('global', data.notes, 'sync'); renderNotesAll(); } catch {} }
  const { next, changed } = mergeSettings(data.settings);
  store.syncAt = data.at; store.syncDirty = false;
  await nex.store.set({ syncAt: data.at, syncDirty: false, ...(changed.length ? { settings: next } : {}) });
  const missing = (Array.isArray(data.extensions) ? data.extensions : []).filter((id) => typeof id === 'string' && /^[\w-]+\.[\w.-]+$/.test(id) && !NexVsx.installed().some((m) => m.id.toLowerCase() === id.toLowerCase()));
  if (missing.length && await ask(t('sync.extT', { n: missing.length }), missing.join(', '), t('sync.extYes'))) {
    for (const id of missing.slice(0, 30)) { const [ns, ...rest] = id.split('.'); await vsxAction('install', ns, rest.join('.')).catch(() => {}); }
  }
  if (changed.length) { sync.applying = true; toast(t('sync.applied', { n: changed.length }), 'ok'); setTimeout(() => location.reload(), 1100); }
  return changed.length;
}
function syncSoon() {
  if (!store.syncGist || !SET.syncAuto || sync.applying) return;
  if (!store.syncDirty) { store.syncDirty = true; nex.store.set({ syncDirty: true }); }
  clearTimeout(sync.timer); sync.timer = setTimeout(() => syncPush(false), 15000);
}
async function syncPush(manual) {
  if (!store.syncGist || sync.busy) return;
  clearTimeout(sync.timer);
  sync.busy = true; refreshSyncPanel();
  const payload = syncPayload();
  try {
    await nex.sync.push(store.syncGist, JSON.stringify(payload, null, 1));
    store.syncAt = payload.at; store.syncDirty = false; sync.err = '';
    nex.store.set({ syncAt: payload.at, syncDirty: false });
    if (manual) toast(t('sync.pushed'), 'ok');
  } catch (err) { syncFailed(err, manual); }
  sync.busy = false; refreshSyncPanel();
}
async function syncPull(manual) {
  if (!store.syncGist || sync.busy) return;
  sync.busy = true; refreshSyncPanel();
  let data = null;
  try {
    const r = await nex.sync.pull(store.syncGist);
    data = r ? JSON.parse(r.content) : null;
    if (data?.nexcode !== 'sync') throw new Error(t('sync.err.bad'));
    sync.err = '';
  } catch (err) { syncFailed(err, manual); sync.busy = false; refreshSyncPanel(); return; }
  sync.busy = false; refreshSyncPanel();
  const newer = data.at > (store.syncAt || 0);
  if (!manual && !newer) { if (store.syncDirty && SET.syncAuto) syncPush(false); return; }
  // os dois computadores mudaram desde a última vez: pergunta qual vale
  if (newer && store.syncDirty) {
    const useCloud = await ask(t('sync.bothT'), t('sync.bothD', { d: new Date(data.at).toLocaleString() }), t('sync.useCloud'));
    if (!useCloud) { await syncPush(manual); return; }
  }
  const n = await applyRemote(data);
  if (!n && manual) toast(t('sync.same'), 'ok');
}
async function syncAction(act) {
  if (act === 'push') return syncPush(true);
  if (act === 'pull') return syncPull(true);
  if (act === 'off') { store.syncGist = null; sync.err = ''; nex.store.set({ syncGist: null }); toast(t('sync.offDone'), 'info', 6000); refreshSyncPanel(); return; }
  if (act !== 'on' || sync.busy) return;
  sync.busy = true; sync.err = ''; refreshSyncPanel();
  const payload = syncPayload();
  let r;
  try { r = await nex.sync.enable(JSON.stringify(payload, null, 1)); }
  catch (err) { sync.busy = false; syncFailed(err, true); refreshSyncPanel(); return; }
  sync.busy = false;
  store.syncGist = r.id; nex.store.set({ syncGist: r.id });
  if (r.created || !r.remote) { store.syncAt = payload.at; store.syncDirty = false; nex.store.set({ syncAt: payload.at, syncDirty: false }); toast(t('sync.created'), 'ok', 6000); refreshSyncPanel(); return; }
  let data = null; try { data = JSON.parse(r.remote.content); } catch {}
  refreshSyncPanel();
  if (data?.nexcode === 'sync' && await ask(t('sync.foundT'), t('sync.foundD', { d: new Date(data.at).toLocaleString() }), t('sync.useCloud'))) await applyRemote(data);
  else await syncPush(true);
}
/* Importar atalhos do VS Code (keybindings.json) */
async function importVscodeKeys(group = activeGroup()) {
  let f;
  try { f = await nex.keys.readVscode(); } catch (err) { toast(errMsg(err), 'err'); return; }
  if (!f) return;
  let r;
  const defaults = Object.fromEntries(CMDS.map((c) => [c.id, c.k || c.nk || '']));
  try { r = NexVsKeys.importKeybindings(f.text, { defaults, known: new Set(CMDS.map((c) => c.id)) }); } catch { toast(t('kb.importBad'), 'err', 6000); return; }
  if (!r.applied.length) { toast(t('kb.importNone', { s: r.skipped.length }), 'info', 6000); return; }
  if (!(await ask(t('kb.importT'), t('kb.importD', { n: r.applied.length, s: r.skipped.length }), t('kb.importYes')))) return;
  // como ao gravar um atalho na mão: quem vem do VS Code fica com a tecla, e ela sai do outro comando
  const taken = [];
  for (const [id, key] of Object.entries(r.keys)) {
    if (!key) continue;
    for (const c of CMDS) if (c.id !== id && !(c.id in r.keys) && keyFor(c.id).toLowerCase() === key.toLowerCase()) { SET.keys[c.id] = ''; taken.push(t(c.t)); }
  }
  SET.keys = { ...SET.keys, ...r.keys }; saveSettings(); buildKeymap();
  kbView = 'mine'; drawSettings(group);
  toast(t(taken.length ? 'kb.importedTaken' : 'kb.imported', { n: r.applied.length, c: [...new Set(taken)].join(', ') }), 'ok', 8000);
}
/* Gravar um atalho novo */
function recordKey(btn, group = activeGroup()) {
  if (recording) return;
  const id = btn.dataset.kb; btn.classList.add('rec'); btn.textContent = t('kb.press');
  recording = (e) => {
    e.preventDefault(); e.stopPropagation();
    const combo = keyOf(e); if (!combo) return;
    document.removeEventListener('keydown', recording, true); recording = null;
    if (combo === 'Escape') { drawSettings(group); return; }
    const val = combo === 'Backspace' ? '' : combo;
    if (val) { // tira o atalho de quem já usava
      for (const c of CMDS) if (c.id !== id && keyFor(c.id) === val) { SET.keys[c.id] = ''; toast(t('kb.conflict', { c: t(c.t) }), 'info'); }
      for (const c of SET.custom || []) if ('custom.' + c.id !== id && c.key === val) { c.key = ''; toast(t('kb.conflict', { c: c.name }), 'info'); }
    }
    if (id.startsWith('custom.')) { const c = (SET.custom || []).find((x) => 'custom.' + x.id === id); if (c) c.key = val; }
    else { const def = CMD[id].k || CMD[id].nk || ''; if (val === def) delete SET.keys[id]; else SET.keys[id] = val; }
    saveSettings(); buildKeymap(); drawSettings(group);
  };
  document.addEventListener('keydown', recording, true);
}
groupLayoutEl.addEventListener('input', (event) => {
  const group = groups.get(event.target.closest('.editor-group')?.dataset.groupId);
  if (!group) return;
  const customField = event.target.closest('[data-cf]');
  if (customField && customField.closest('[data-cu]')) {
    const item = SET.custom.find((candidate) => candidate.id === customField.closest('[data-cu]').dataset.cu);
    if (item) { item[customField.dataset.cf] = customField.value; saveSettings(); buildKeymap(); }
    return;
  }
  const input = event.target.closest('input[data-k]');
  if (!input || input.type === 'checkbox') return;
  setSetting(input.dataset.k, input.value);
  if (input.type === 'range') input.nextElementSibling.textContent = input.value + (SECTIONS().flatMap((section) => section.items).find((item) => item.k === input.dataset.k)?.unit || '');
});
groupLayoutEl.addEventListener('change', (event) => {
  const group = groups.get(event.target.closest('.editor-group')?.dataset.groupId);
  if (!group) return;
  const checkbox = event.target.closest('input[type=checkbox][data-k]');
  if (checkbox) setSetting(checkbox.dataset.k, checkbox.checked);
});

/* ================= Novo projeto ================= */
const S = { space: SET.spaceMode, plat: 'both', langs: new Set(['html', 'js']), theme: SET.theme, ext: new Set(), off: new Set(), folderTouched: false, tpl: '', step: 1 };
const NT = window.NexTemplates;
function clientData() { return { name: $('#pName').value.trim(), whatsapp: $('#cWhats').value, city: $('#cCity').value, instagram: $('#cIg').value, color: $('#cColor').value, accent: $('#cAccent').value, tagline: $('#cTag').value, address: $('#cAddr').value, hours: $('#cHours').value, email: $('#cMail').value }; }
const TPL_ICON = '<svg viewBox="0 0 48 48" width="40" height="40" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M18 14 8 24l10 10M30 14l10 10-10 10"/></svg>';
function renderTpls() {
  const box = $('#pTpls');
  if (!box.children.length) {
    box.innerHTML = [['', 'blank'], ...NT.TEMPLATES.map((x) => [x.id, x.id])].map(([id, k]) => `<button type="button" class="tpl" data-tpl="${id}" aria-pressed="false"><span class="tpl-thumb">${id ? '<iframe sandbox="" tabindex="-1" aria-hidden="true"></iframe>' : TPL_ICON}</span><b>${esc(t('tpl.' + k))}</b><small>${esc(t('tpl.' + k + 'D'))}</small></button>`).join('');
    // miniaturas reais dos modelos (com cores de exemplo)
    box.querySelectorAll('[data-tpl] iframe').forEach((f) => { f.srcdoc = NT.preview(f.closest('[data-tpl]').dataset.tpl, { name: t('np.sampleName'), whatsapp: '19999990000', city: 'Analândia - SP', color: '#1f3a5f', accent: '#e8b04a' }).replace(/<script[\s\S]*?<\/script>/g, ''); });
  }
  box.querySelectorAll('[data-tpl]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tpl === S.tpl));
  const on = !!S.tpl;
  $('#pClient').hidden = !on; $$('#form .np-code').forEach((el) => { el.hidden = on; });
  $('#pTplPrev').hidden = !on;
  if (on) { S.langs = new Set(['html', 'js']); S.plat = 'both'; }
  renderTplPrev();
}
/* etapas do Novo projeto: 1 o que criar · 2 detalhes · 3 ajustes finais */
function stepOk(n) {
  if (n !== 2) return '';
  if (!$('#pName').value.trim()) return t('v.name');
  if (!$('#pBase').value.trim()) return t('v.base');
  if (!$('#pFolder').value.trim()) return t('v.folder');
  if (!S.langs.size) return t('v.lang');
  return '';
}
function goStep(n) {
  n = Math.max(1, Math.min(3, n));
  for (let i = 1; i < n; i++) if (stepOk(i)) { n = i; break; } // não pula uma etapa incompleta
  S.step = n;
  $$('#form .step').forEach((sec) => { sec.hidden = +sec.dataset.step !== S.step; });
  if (S.step === 1) requestAnimationFrame(() => $$('#pTpls .tpl-thumb iframe').forEach((f) => { const w = f.parentElement.clientWidth; if (w) f.style.transform = `scale(${w / 1280})`; }));
  $$('#pSteps li').forEach((li) => { const k = +li.dataset.step; li.classList.toggle('on', k === S.step); li.classList.toggle('done', k < S.step); });
  if (S.step === 2) { renderTplPrev(); setTimeout(() => { $('#pName').focus(); $('#pName').select(); }, 30); }
  if (S.step === 3) { renderExts(); renderPrev(); renderSummary(); }
  validate();
}
function renderSummary() {
  const rows = [
    [t('np.sumWhat'), S.tpl ? t('tpl.' + S.tpl) : t('tpl.blank')],
    [t('np.name'), $('#pName').value.trim()],
    [t('np.sumFolder'), fullPath()],
    S.tpl ? [t('np.client'), [$('#cWhats').value.trim() && 'WhatsApp ' + $('#cWhats').value.trim(), $('#cCity').value.trim(), $('#cIg').value.trim()].filter(Boolean).join(' · ') || '—'] : [t('np.langs'), [...S.langs].map((i) => L[i].name).join(', ')],
    [t('np.exts'), String(S.ext.size)]
  ];
  $('#pSum').innerHTML = rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
}
let tplPrevTimer = 0;
function renderTplPrev() {
  if (!S.tpl) return;
  clearTimeout(tplPrevTimer);
  tplPrevTimer = setTimeout(() => {
    const box = $('#pTplPrev'), frame = box.querySelector('iframe');
    frame.style.transform = `scale(${(box.clientWidth || 380) / 1280})`;
    frame.srcdoc = NT.preview(S.tpl, { ...clientData(), name: clientData().name || t('np.defaultName') });
  }, 180);
}
const recOk = (e, langs, plat) => { if (e.f === '*') return true; if (e.p && !(plat === e.p || plat === 'both')) return false; return e.f.some((l) => langs.has(l)); };
function slug(name, mode) {
  const clean = name.trim().replace(/[<>:"/\\|?*]/g, '');
  if (mode === 'manter') return clean.replace(/\s+/g, ' ');
  const w = clean.normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^A-Za-z0-9]+/).filter(Boolean);
  if (mode === 'pascal') return w.map((x) => x[0].toUpperCase() + x.slice(1)).join('');
  return w.join(mode === 'under' ? '_' : '-').toLowerCase();
}
const SEPCH = WIN ? '\\' : '/';
function fullPath() { const b = $('#pBase').value.trim().replace(/[\\/]+$/, ''); const f = $('#pFolder').value.trim(); const p = b + SEPCH + f; return /\s/.test(p) ? `"${p}"` : p; }
function syncFolder() { if (!S.folderTouched) $('#pFolder').value = slug($('#pName').value, S.space); $('#pFull').textContent = fullPath(); validate(); }
const pressSeg = (box, v) => $$(box + ' [data-v]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === v));
function blockReason(id) {
  if (S.langs.has(id)) return '';
  if (S.plat === 'mobile' && !MOBILE_OK.includes(id)) return t('br.mobile');
  for (const s of S.langs) if (!COMP[id]?.has(s)) return t('br.comb', { l: L[s].name });
  return '';
}
function renderLangs() {
  $('#pStacks').innerHTML = STACKS.map((s, i) => `<button type="button" data-s="${i}" title="${esc(s.l.map((x) => L[x].name).join(' + '))}">${esc(t('stk.' + s.n))}</button>`).join('');
  $('#pLangs').innerHTML = LANGS.map((l) => { const r = blockReason(l.id); return `<button type="button" data-l="${l.id}" aria-pressed="${S.langs.has(l.id)}"${r ? ` disabled title="${esc(l.name)} ${esc(r)}"` : ''}>${fileIcon(l.id === 'django' ? 'manage.py' : 'x.' + ({ html: 'html', js: 'js', ts: 'ts', py: 'py', php: 'php', go: 'go', cs: 'cs', java: 'java', kotlin: 'kt', dart: 'dart', cpp: 'cpp', rs: 'rs' }[l.id]))}${l.name}</button>`; }).join('');
  const selN = [...S.langs].map((i) => L[i].name), can = LANGS.filter((l) => !S.langs.has(l.id) && !blockReason(l.id)).map((l) => l.name);
  $('#pLangHint').innerHTML = !selN.length ? esc(t('lh.pick')) : t('lh.sel', { s: esc(selN.join(' + ')) }) + ' ' + esc(can.length ? t('lh.can', { c: can.join(', ') }) : t('lh.noMore'));
}
function renderExts() {
  for (const e of EXTS) { if (recOk(e, S.langs, S.plat)) { if (!S.off.has(e.id)) S.ext.add(e.id); } else if (e.f !== '*' && e.f.length) S.ext.delete(e.id); }
  const rec = EXTS.filter((e) => recOk(e, S.langs, S.plat)), oth = EXTS.filter((e) => !recOk(e, S.langs, S.plat));
  const row = (e, r) => `<label class="ext"><input type="checkbox" data-e="${e.id}"${S.ext.has(e.id) ? ' checked' : ''}><span><b>${esc(e.n)}</b>${e.ia ? '<em class="ia">IA</em>' : ''}${r ? `<em>${esc(t('np.recommended'))}</em>` : ''}<small>${esc(e.d)}</small></span></label>`;
  $('#pExts').innerHTML = `<div class="exh">${esc(t('np.recHead'))}</div>` + rec.map((e) => row(e, 1)).join('') + `<div class="exh">${esc(t('np.others'))}</div>` + oth.map((e) => row(e, 0)).join('');
}
const themeChips = (selId) => THEMES.map((th) => `<button type="button" data-v="${th.id}" aria-pressed="${th.id === selId}"><i class="dot" style="background:${th.syn.bg};box-shadow:inset 0 0 0 3px ${th.syn.kw}"></i>${esc(th.n)}</button>`).join('');
function hlCode(code, th) {
  const s = th.syn;
  const re = /(\/\/[^\n]*|#[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`[^`]*`)|(\b\d+(?:\.\d+)?\b)|(\b(?:def|return|if|else|for|in|import|from|const|let|function|class|fun|val|fn|func|package|public|static|void|type|new|using|int|extends|final|override|echo)\b)|(\b[A-Za-z_]\w*(?=\s*\())/g;
  let h = '', i = 0, m;
  while ((m = re.exec(code))) { h += esc(code.slice(i, m.index)); const col = m[1] ? s.com : m[2] ? s.str : m[3] ? s.num : m[4] ? s.kw : s.fn; h += `<span style="color:${col}${m[1] ? ';font-style:italic' : ''}">${esc(m[0])}</span>`; i = re.lastIndex; }
  h += esc(code.slice(i));
  return h.split('\n').map((ln, k) => `<span class="n" style="color:${s.ln}">${k + 1}</span>${ln}`).join('\n');
}
function renderPrev() {
  const th = T[S.theme] || T.nexcode; const first = LANGS.find((l) => S.langs.has(l.id) && !['html', 'django'].includes(l.id)) || L.js;
  const files = first.files($('#pName').value || 'Meu projeto', 'meu-projeto'); const p = mainFile(Object.keys(files));
  const pv = $('#pPrev'); pv.style.background = th.syn.bg; pv.style.color = th.syn.fg; pv.innerHTML = hlCode(files[p].trimEnd(), th);
}
function validate() {
  const step = S.step || 1, err = stepOk(2), last = step === 3;
  $('#pBack').hidden = step === 1; $('#pNext').hidden = last; $('#pCreate').hidden = !last;
  $('#pNext').disabled = step === 2 && !!err; $('#pCreate').disabled = !!err;
  const h = $('#pHint'); h.classList.remove('err');
  h.textContent = step === 1 ? t('np.hint1') : step === 2 ? (err || t('np.hint2')) : (err || t('v.ok', { l: S.langs.size, e: S.ext.size }));
}
const refreshForm = () => { renderLangs(); renderExts(); renderPrev(); validate(); renderTplPrev(); };
let creating = false;
function openDlg() {
  closeMenu(); closePal();
  $('#form').hidden = false; $('#prog').hidden = true; $('#pSteps').hidden = false; $('#pCancel').textContent = t('cancel'); $('#pCancel').disabled = false; $('#pCancel').onclick = null; S.step = 1;
  if (!$('#pBase').value) $('#pBase').value = SET.base;
  if (!$('#pName').value) $('#pName').value = t('np.defaultName');
  S.theme = SET.theme; renderTpls(); pressSeg('#pPlat', S.plat); pressSeg('#pSpace', S.space); $('#pTheme').innerHTML = themeChips(S.theme);
  refreshForm(); syncFolder(); goStep(1);
  $('#dlg').hidden = false; setTimeout(() => $('#pTpls [aria-pressed="true"]')?.focus(), 30);
}
const closeDlg = () => { if (!creating) $('#dlg').hidden = true; };
$('#pName').addEventListener('input', () => { syncFolder(); renderPrev(); renderTplPrev(); });
$('#pTpls').addEventListener('click', (e) => { const b = e.target.closest('[data-tpl]'); if (!b) return; S.tpl = b.dataset.tpl; renderTpls(); pressSeg('#pPlat', S.plat); refreshForm(); goStep(2); });
$('#pNext').addEventListener('click', () => goStep(S.step + 1));
$('#pBack').addEventListener('click', () => goStep(S.step - 1));
$('#pSteps').addEventListener('click', (e) => { const li = e.target.closest('[data-step]'); if (li && +li.dataset.step < S.step) goStep(+li.dataset.step); });
$('#form').addEventListener('keydown', (e) => { if (e.key === 'Enter' && S.step === 2 && e.target.matches('input.t') && !$('#pNext').disabled) { e.preventDefault(); goStep(3); } });
['#cWhats', '#cCity', '#cIg', '#cColor', '#cAccent', '#cTag', '#cAddr', '#cHours', '#cMail'].forEach((id) => $(id).addEventListener('input', renderTplPrev));
$('#pBase').addEventListener('input', syncFolder);
$('#pFolder').addEventListener('input', (e) => { S.folderTouched = e.target.value.trim() !== ''; syncFolder(); });
$('#pBrowse').addEventListener('click', async () => { const dir = await nex.pickFolder({ title: t('np.base'), defaultPath: $('#pBase').value.trim() || SET.base }); if (dir) { $('#pBase').value = dir; syncFolder(); } });
$('#pSpace').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; S.space = b.dataset.v; S.folderTouched = false; pressSeg('#pSpace', S.space); syncFolder(); });
$('#pPlat').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; S.plat = b.dataset.v; pressSeg('#pPlat', S.plat); const removed = S.plat === 'mobile' ? [...S.langs].filter((id) => !MOBILE_OK.includes(id)) : []; removed.forEach((id) => S.langs.delete(id)); refreshForm(); if (removed.length) $('#pHint').textContent = t('np.removedMobile', { l: removed.map((i) => L[i].name).join(', ') }); });
$('#pLangs').addEventListener('click', (e) => { const b = e.target.closest('[data-l]'); if (!b || b.disabled) return; const id = b.dataset.l; if (S.langs.has(id)) S.langs.delete(id); else { S.langs.add(id); if (id === 'django') S.langs.add('py'); } refreshForm(); });
$('#pStacks').addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (!b) return; const s = STACKS[+b.dataset.s]; S.langs = new Set(s.l); S.plat = s.plat; pressSeg('#pPlat', S.plat); refreshForm(); });
$('#pExts').addEventListener('change', (e) => { const id = e.target.dataset.e; if (!id) return; if (e.target.checked) { S.ext.add(id); S.off.delete(id); } else { S.ext.delete(id); S.off.add(id); } validate(); });
$('#pTheme').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; S.theme = b.dataset.v; pressSeg('#pTheme', S.theme); renderPrev(); });
$('#pCancel').addEventListener('click', () => { if (!$('#pCancel').onclick) closeDlg(); });
$('#dlgX').addEventListener('click', closeDlg);
$('#dlg').addEventListener('mousedown', (e) => { if (e.target.id === 'dlg') closeDlg(); });

$('#pCreate').addEventListener('click', async () => {
  if ($('#pCreate').disabled) return;
  creating = true;
  const name = $('#pName').value.trim(), folder = $('#pFolder').value.trim(), base = $('#pBase').value.trim();
  const langs = LANGS.filter((l) => S.langs.has(l.id)).map((l) => l.id), exts = EXTS.filter((e) => S.ext.has(e.id)).map((e) => e.id), plat = S.plat, theme = S.theme;
  const key = slug(name, 'hifen') || 'projeto';
  const django = langs.includes('django');
  let files = {};
  if (!S.tpl) for (const id of langs) if (!(django && ['html', 'js'].includes(id))) Object.assign(files, L[id].files(name, key));
  if (S.tpl) files = NT.build(S.tpl, clientData());
  if (django) {
    delete files['src/main.py'];
    if (langs.includes('js')) { files['static/script.js'] = L.html.files(name)['script.js'].replace('document.getElementById("botao").addEventListener', 'document.getElementById("botao")?.addEventListener'); files['templates/index.html'] = files['templates/index.html'].replace('</main>', '</main>\n  <script src="{% static \'script.js\' %}"></script>'); }
  }
  files['README.md'] = `# ${name}\n\n${t('np.platform')}: ${t({ desktop: 'pl.desktop', mobile: 'pl.mobile', both: 'pl.both' }[plat])}\n${t('np.langs')}: ${langs.map((i) => L[i].name).join(', ')}\n\nNEXCODE ${VERSION}.\n`;
  files['.gitignore'] = 'node_modules/\n.venv/\n__pycache__/\ndist/\nbuild/\ntarget/\nbin/\nobj/\n*.exe\n*.jar\n.dart_tool/\ndb.sqlite3\n';
  files['.nexcode/projeto.json'] = JSON.stringify({ nome: name, pasta: folder, plataforma: plat, linguagens: langs, extensoes: exts, extensoesVersoes: Object.fromEntries(exts.map((id) => [id, VERSION])), tema: theme, ...(S.tpl ? { modelo: S.tpl } : {}), criadoCom: VERSION }, null, 2) + '\n';

  $('#form').hidden = true; $('#pSteps').hidden = true; $('#prog').hidden = false; $('#pCreate').hidden = true; $('#pBack').hidden = true; $('#pCancel').disabled = true; $('#pCancel').textContent = t('np.wait'); $('#pgMiss').innerHTML = '';
  $('#pgT').textContent = t('np.creating', { n: name }); $('#pgBar').style.width = '0'; $('#pgPct').textContent = '0%';
  const steps = []; let root = null; const missing = []; const found = {}; let warned = false;
  const add = (title, fn) => steps.push({ t: title, fn });
  const vpy = WIN ? '.venv\\Scripts\\python.exe' : '.venv/bin/python';
  add(t('step.mkdir'), async () => { root = await nex.createProject({ base, folder, files }); return { ok: true, note: root }; });
  for (const id of langs) if (L[id].check && !(id === 'py' && django)) add(t('step.check', { r: L[id].rt }), async () => { const r = await nex.checkRuntime(L[id].check[0], L[id].check[1]); found[id] = r.ok; if (id === 'django') found.py = r.ok; if (r.ok) return { ok: true, note: r.version }; missing.push(id); return { warn: true, note: t('n.notFound') }; });
  if ((langs.includes('py') && SET.venv) || django) add(t('step.venv'), async () => { if (!found.py && !found.django) return { warn: true, note: t('n.needPy') }; const r = await nex.exec('python -m venv .venv', root, 180000); found.venv = r.ok; return r.ok ? { ok: true, note: '.venv' } : { warn: true, note: r.out.trim().split('\n').pop() }; });
  if (django) {
    add(t('step.django'), async () => { if (!found.venv) return { warn: true, note: t('n.needVenv') }; let r = await nex.exec(`"${vpy}" -m pip install django`, root, 600000); if (!r.ok && /No module named pip/.test(r.out)) { await nex.exec(`"${vpy}" -m ensurepip --upgrade`, root, 180000); r = await nex.exec(`"${vpy}" -m pip install django`, root, 600000); } found.dj = r.ok; return r.ok ? { ok: true, note: (r.out.match(/Successfully installed[^\n]*/) || ['django'])[0].slice(0, 80) } : { warn: true, note: r.out.trim().split('\n').pop() }; });
    add(t('step.djproj'), async () => {
      if (!found.dj) return { warn: true, note: t('n.needVenv') };
      const r = await nex.exec(`"${vpy}" -m django startproject config .`, root, 120000);
      if (!r.ok) return { warn: true, note: r.out.trim().split('\n').pop() };
      try {
        let st = await nex.read(root, 'config/settings.py');
        st = st.replace(/(["'])DIRS\1:\s*\[\]/, "$1DIRS$1: [BASE_DIR / 'templates']").replace(/LANGUAGE_CODE = (["'])en-us\1/, "LANGUAGE_CODE = 'pt-br'").replace(/TIME_ZONE = (["'])UTC\1/, "TIME_ZONE = 'America/Sao_Paulo'") + "\nSTATICFILES_DIRS = [BASE_DIR / 'static']\n";
        await nex.write(root, 'config/settings.py', st);
        await nex.write(root, 'config/urls.py', "from django.contrib import admin\nfrom django.urls import path\nfrom django.views.generic import TemplateView\n\nurlpatterns = [\n    path('admin/', admin.site.urls),\n    path('', TemplateView.as_view(template_name='index.html'), name='inicio'),\n]\n");
      } catch (err) { return { warn: true, note: errMsg(err) }; }
      return { ok: true, note: 'manage.py · config/' };
    });
  }
  if (langs.includes('ts')) add(t('step.ts'), async () => { if (!found.ts) return { warn: true, note: t('n.needNode') }; const r = await nex.exec('npm i -D typescript tsx', root, 300000); return r.ok ? { ok: true, note: 'typescript · tsx' } : { warn: true, note: r.out.trim().split('\n').pop() }; });
  if (exts.length) add(t('step.exts'), async () => ({ ok: true, note: exts.map((e) => X[e].n).join(', ') }));
  add(t('step.theme', { t: (T[theme] || T.nexcode).n }), async () => ({ ok: true }));
  $('#pgList').innerHTML = steps.map((s) => `<li><i class="st"></i><span>${esc(s.t)}<small></small></span></li>`).join('');
  const lis = $$('#pgList li');
  for (let i = 0; i < steps.length; i++) {
    lis[i].className = 'do'; lis[i].scrollIntoView({ block: 'nearest' });
    let r;
    try { r = await steps[i].fn(); } catch (err) {
      lis[i].className = 'warn'; lis[i].querySelector('small').textContent = errMsg(err);
      if (i === 0) { creating = false; $('#pCancel').disabled = false; $('#pCancel').textContent = t('np.back'); $('#pCancel').onclick = () => { $('#pCancel').onclick = null; $('#form').hidden = false; $('#pSteps').hidden = false; $('#prog').hidden = true; $('#pCancel').textContent = t('cancel'); goStep(3); }; return; }
      continue;
    }
    lis[i].className = r.warn ? 'warn' : 'ok'; if (r.note) lis[i].querySelector('small').textContent = r.note; if (r.warn) warned = true;
    const pct = Math.round(((i + 1) / steps.length) * 100); $('#pgBar').style.width = pct + '%'; $('#pgPct').textContent = pct + '%';
  }
  SET.theme = theme; applyTheme(theme); saveSettings();
  creating = false; $('#pCancel').disabled = false;
  if (!missing.length && warned) { $('#pgT').textContent = t('np.ready', { n: name }); $('#pCancel').textContent = t('np.openProject'); $('#pCancel').onclick = async () => { $('#pCancel').onclick = null; $('#dlg').hidden = true; await openProject(root, { openMain: true }); }; return; }
  if (!missing.length) { $('#pgT').textContent = t('np.ready', { n: name }); await wait(500); $('#dlg').hidden = true; await openProject(root, { openMain: true }); toast(t('t.created', { p: root }), 'ok'); return; }
  $('#pgT').textContent = t('np.missingT', { n: name });
  $('#pgMiss').innerHTML = `<div class="missing"><b>${esc(t('np.missing'))}</b>${missing.map((id) => `<div class="mrow"><span>${esc(L[id].rt)} <span style="color:var(--mute)">${esc(t('np.for', { l: L[id].name }))}</span></span>${L[id].install?.winget ? `<button class="btn" data-inst="${id}">${esc(t('np.installTerm'))}</button>` : `<button class="btn" data-site="${id}">${esc(t('np.download'))}</button>`}</div>`).join('')}<p style="color:var(--mute);margin:10px 0 0;font-size:12.5px">${esc(t('np.afterInstall'))}</p></div>`;
  $('#pCancel').textContent = t('np.openProject');
  $('#pCancel').onclick = async () => { $('#pCancel').onclick = null; $('#dlg').hidden = true; await openProject(root, { openMain: true }); };
  $('#pgMiss').onclick = async (e) => {
    const b = e.target.closest('[data-inst]');
    if (b) { const id = b.dataset.inst; $('#dlg').hidden = true; $('#pCancel').onclick = null; await openProject(root, { openMain: true }); const tm = await ensureTerm(); nex.term.write(tm.id, `winget install -e --id ${L[id].install.winget} --accept-package-agreements --accept-source-agreements\r`); return; }
    const s = e.target.closest('[data-site]'); if (s) nex.openWeb(L[s.dataset.site].install.url);
  };
});

/* ================= Visualização do site =================
   Aba com computador, tablet e celular lado a lado (mesmo endereço do play, atualiza sozinho).
   "Inspecionar": clicar num elemento do site abre a linha do HTML/template e mostra as regras de CSS dele. */
const SP = window.NexSitePreview;
/* modo atual da visualização: 'desktop' (aba no editor) ou 'phone'/'tablet' (janela flutuante); só um por vez */
let siteUrl = null, sitePath = '/', siteInspect = false;
async function prepareSiteUrl() {
  if (isDjango()) return (await startDjango()).url;
  const tb = focusedTab(), rel = tb?.kind === 'file' ? tb.p : null;
  const page = rel && /\.html?$/i.test(rel) ? rel : P.files.find((f) => f.p === 'index.html') ? 'index.html' : P.files.find((f) => /\.html?$/i.test(f.p))?.p;
  if (!page) return null;
  return startStaticSite(page);
}
const deviceLabels = () => ({ desktop: t('site.desktop'), tablet: t('site.tablet'), phone: t('site.phone'), reload: t('site.reload'), rotate: t('site.rotate'), inspect: t('site.inspect'), inspectHint: t('site.inspectHint'), openBrowser: t('site.openBrowser'), close: t('site.close'), noMatch: t('site.noMatch') });
async function openSitePreview(kind = SET.siteDevice || 'desktop') {
  if (!P) { toast(t('t.noProject'), 'info'); return; }
  if (SET.saveBeforeRun) await saveAll();
  let url;
  try { url = await prepareSiteUrl(); } catch (err) { toast(t('t.siteFail', { e: errMsg(err) }), 'err'); return; }
  if (!url) { toast(t('site.notSite'), 'info'); return; }
  const parsed = new URL(url);
  siteUrl = parsed.origin + '/';
  sitePath = parsed.pathname + parsed.search;
  showSiteMode(kind);
}
function closeDesktopPreview() {
  for (const group of groups.values()) for (const tab of [...group.tabs]) if (tab.kind === 'site') closeTab(tab.id, true, group.id);
}
function showSiteMode(kind) {
  SET.siteDevice = kind; saveSettings();
  if (kind === 'desktop') {
    nex.device.close();
    let target = [...groups.values()].find((g) => g.tabs.some((x) => x.kind === 'site'));
    if (!target) {
      const others = [...groups.values()].filter((g) => g.id !== focusedGroupId);
      target = others[0] || createEditorSplit(focusedGroupId, 'horizontal', false, { empty: true });
    }
    if (!target) return;
    let tab = target.tabs.find((x) => x.kind === 'site');
    if (!tab) { tab = { id: 'site', kind: 'site' }; target.tabs.push(tab); }
    tab.nonce = Date.now();
    activate('site', false, target.id);
  } else {
    // celular/tablet: janela flutuante; a aba do computador fecha (um modo por vez)
    closeDesktopPreview();
    nex.device.open({ kind, url: siteUrl, path: sitePath, inspect: siteInspect, labels: deviceLabels() }).catch((err) => toast(errMsg(err), 'err'));
  }
}
function sitePreviewGroup() { return [...groups.values()].find((g) => activeTab(g)?.kind === 'site'); }
function renderSitePreview(tb, group) {
  const view = group.view;
  if (!siteUrl) { view.innerHTML = `<div class="panel-empty">${esc(t('site.notSite'))}</div>`; return; }
  view.innerHTML = `<div class="site-preview">
    <div class="site-bar">
      <button class="ib" data-site="reload" title="${esc(t('site.reload'))}">↻</button>
      <input class="site-path" value="${esc(sitePath)}" spellcheck="false" aria-label="${esc(t('site.path'))}">
      <div class="site-devices">${['desktop', 'tablet', 'phone'].map((d) => `<button class="seg${d === 'desktop' ? ' on' : ''}" data-device="${d}">${esc(t('site.' + d))}</button>`).join('')}</div>
      <button class="btn sm${siteInspect ? ' pri' : ''}" data-site="inspect" title="${esc(t('site.inspectHint'))}">${esc(t('site.inspect'))}</button>
      <button class="ib" data-site="browser" title="${esc(t('site.openBrowser'))}">↗</button>
    </div>
    <div class="site-result" hidden></div>
    <div class="site-full"><iframe src="${esc(new URL(sitePath, siteUrl).href)}" title="${esc(t('site.desktop'))}"></iframe></div>
  </div>`;
  view.querySelector('.site-bar').onclick = (event) => {
    const dev = event.target.closest('[data-device]');
    if (dev) { if (dev.dataset.device !== 'desktop') showSiteMode(dev.dataset.device); return; }
    const action = event.target.closest('[data-site]')?.dataset.site;
    const frame = view.querySelector('iframe');
    if (action === 'reload') frame.src = new URL(sitePath, siteUrl).href;
    else if (action === 'browser') nex.openUrl(new URL(sitePath, siteUrl).href, SET.browser).catch((err) => toast(errMsg(err), 'err'));
    else if (action === 'inspect') { setSiteInspect(!siteInspect); if (siteInspect) toast(t('site.inspectHint'), 'info'); }
  };
  view.querySelector('.site-path').onkeydown = (event) => {
    if (event.key !== 'Enter') return;
    let path = event.target.value.trim() || '/'; if (!path.startsWith('/')) path = '/' + path;
    sitePath = path; view.querySelector('iframe').src = new URL(path, siteUrl).href;
  };
}
function setSiteInspect(on) {
  siteInspect = on;
  const group = sitePreviewGroup();
  if (group) { group.view.querySelector('[data-site="inspect"]')?.classList.toggle('pri', on); postInspect(group.view, on); }
  nex.device.command({ type: 'inspect', on });
}
function postInspect(view, on) { view.querySelectorAll('iframe').forEach((f) => { try { f.contentWindow.postMessage({ nexInspect: on }, '*'); } catch {} }); }
window.addEventListener('message', async (event) => {
  if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(event.origin) || !event.data) return;
  const group = sitePreviewGroup(); if (!group) return;
  const frame = group.view.querySelector('iframe');
  if (!frame || frame.contentWindow !== event.source) return;
  if (event.data.nexReady) {
    sitePath = event.data.nexReady; const input = group.view.querySelector('.site-path'); if (input && document.activeElement !== input) input.value = sitePath;
    if (siteInspect) event.source.postMessage({ nexInspect: true }, '*');
  } else if (event.data.nexPick) await showPickedElement(event.data.nexPick, group);
});
/* eventos da janela do celular/tablet */
nex.device.onEvent(async (ev) => {
  if (ev.type === 'switch') { sitePath = ev.path || sitePath; showSiteMode(ev.kind); }
  else if (ev.type === 'path') sitePath = ev.path;
  else if (ev.type === 'inspect') siteInspect = !!ev.on;
  else if (ev.type === 'inspectOff') setSiteInspect(false);
  else if (ev.type === 'pick') await showPickedElement(ev.pick, null);
  else if (ev.type === 'openCode') openPath(ev.rel, true, ev.line).then(() => highlightLine(currentEditor(), ev.line)).catch((err) => toast(errMsg(err), 'err'));
  else if (ev.type === 'browser') nex.openUrl(new URL(ev.path || '/', siteUrl).href, SET.browser).catch(() => {});
});
function highlightLine(ed, line) {
  if (!ed?.getModel()) return;
  ed.setPosition({ lineNumber: line, column: 1 }); ed.revealLineInCenter(line);
  const deco = ed.createDecorationsCollection([{ range: new monaco.Range(line, 1, line, 1), options: { isWholeLine: true, className: 'site-pick-line' } }]);
  setTimeout(() => deco.clear(), 1800);
}
async function siteSources() {
  const wanted = P.files.filter((f) => !f.dir && (SP.TEMPLATE_EXT.test(f.p) || SP.STYLE_EXT.test(f.p)) && !/(^|\/)(node_modules|\.venv|venv|dist|build|staticfiles)\//.test(f.p)).slice(0, 400);
  return Promise.all(wanted.map(async (f) => {
    const doc = docs.get(f.p);
    if (doc) return { p: f.p, text: doc.model.getValue() };
    try { return { p: f.p, text: await nex.read(P.root, f.p) }; } catch { return { p: f.p, text: '' }; }
  }));
}
async function showPickedElement(pick, group) {
  const files = await siteSources();
  const markup = SP.findMarkup(pick, files), styles = SP.findStyles(pick, files);
  if (!group) {
    // janela do celular/tablet: o resultado aparece em cima do aparelho e o HTML abre no editor
    nex.device.command({ type: 'result', describe: SP.describe(pick), markup, styles });
    if (markup) { await openPath(markup.p, true, markup.line); highlightLine(currentEditor(), markup.line); }
    return;
  }
  const bar = group.view.querySelector('.site-result'); if (!bar) return;
  bar.hidden = false;
  bar.innerHTML = `<code>${esc(SP.describe(pick))}</code>${markup ? `<button class="btn sm pri" data-open="${esc(markup.p)}" data-line="${markup.line}">${esc(markup.p)}:${markup.line}</button>` : `<span class="mute">${esc(t('site.noMatch'))}</span>`}${styles.length ? `<span class="mute">${esc(t('site.css'))}</span>${styles.map((s) => `<button class="btn sm" data-open="${esc(s.p)}" data-line="${s.line}" title="${esc(s.text)}">${esc(s.selector)} · ${esc(baseName(s.p))}:${s.line}</button>`).join('')}` : ''}<button class="ib" data-close-result title="${esc(t('site.close'))}">✕</button>`;
  bar.onclick = (event) => { if (event.target.closest('[data-close-result]')) { bar.hidden = true; return; } const b = event.target.closest('[data-open]'); if (b) openCodeBesidePreview(b.dataset.open, +b.dataset.line, group); };
  if (markup) openCodeBesidePreview(markup.p, markup.line, group);
}
async function openCodeBesidePreview(rel, line, previewGroup) {
  let target = [...groups.values()].find((g) => g.id !== previewGroup.id);
  if (!target) target = createEditorSplit(previewGroup.id, 'horizontal', true, { empty: true });
  await openPath(rel, true, line, true, target.id);
  highlightLine(target.editor, line); target.editor.focus();
}

/* ================= Painel do Django =================
   Servidor, migrações, apps, superusuário, banco de dados e pacotes do pip com botões. Os comandos rodam
   com o Python do projeto (.venv); o resultado vai para Saída > Django. */
let djData = null, djTables = null, djPackages = null, djBusy = '', djError = '';
function updateDjangoActivity() {
  const btn = document.querySelector('.act [data-v="django"]'); if (!btn) return;
  btn.hidden = !isDjango();
  if (btn.hidden && sideView === 'django') showSide('files');
}
async function refreshDjango(what = 'all') {
  if (!P || !isDjango()) { renderDjango(); return; }
  const root = P.root;
  djError = ''; renderDjango();
  try {
    if (what === 'all' || what === 'status') djData = await nex.django.status(root);
    if (what === 'all' || what === 'tables') djTables = await nex.django.tables(root);
    if (what === 'all' || what === 'pip') djPackages = await nex.django.pip(root, 'list');
  } catch (err) { djError = djangoErr(err); }
  if (P?.root === root) renderDjango();
}
function djangoErr(err) {
  const m = errMsg(err);
  const key = { NEXCODE_DJANGO_BAD_NAME: 'dj.badName', NEXCODE_DJANGO_BAD_USER: 'dj.badUser', NEXCODE_DJANGO_BAD_PASSWORD: 'dj.badPassword', NEXCODE_DJANGO_BAD_PACKAGE: 'dj.badPackage', NEXCODE_DJANGO_NOT_PROJECT: 'dj.notProject' }[m];
  return key ? t(key) : m;
}
const djServerTerm = () => [...terms.values()].find((x) => x.servers?.has('proxy'));
function renderDjango() {
  const box = $('#djangoView'); if (!box) return;
  if (!P || !isDjango()) { box.innerHTML = `<div class="empty-side">${esc(t('dj.notProject'))}</div>`; return; }
  const d = djData, running = !!djServerTerm(), busy = (name) => (djBusy === name ? ' disabled' : djBusy ? ' disabled' : '');
  const pending = d?.pending || [];
  const section = (id, title, body, open = true) => `<details class="dj-sec" data-sec="${id}"${open ? ' open' : ''}><summary>${esc(title)}</summary><div class="dj-body">${body}</div></details>`;
  box.innerHTML = `<div class="dj">
    <header class="scm-head"><h2>Django${d ? ` <small>${esc(d.django)} · ${esc(d.database)}${d.debug ? ' · DEBUG' : ''}</small>` : ''}</h2><button class="ib" data-dj="refresh" title="${esc(t('scm.refresh'))}"${djBusy ? ' disabled' : ''}>↻</button></header>
    ${djBusy ? `<div class="dj-busy">${esc(t('dj.running', { a: t('dj.act.' + djBusy) }))}</div>` : ''}
    ${djError ? `<div class="dj-error">${esc(djError)}</div>` : ''}
    ${section('server', t('dj.server'), `<div class="dj-state ${running ? 'on' : ''}">${esc(running ? t('dj.serverOn', { u: djangoUrl || 'http://127.0.0.1:8000/' }) : t('dj.serverOff'))}</div>
      <div class="dj-row">${running ? `<button class="btn sm" data-dj="stop">${esc(t('dj.stop'))}</button>` : `<button class="btn sm pri" data-dj="start">${esc(t('dj.start'))}</button>`}<button class="btn sm" data-dj="preview">${esc(t('cmd.sitePreview'))}</button><button class="btn sm" data-dj="admin">/admin</button></div>`)}
    ${section('migrations', t('dj.migrations'), `<div class="dj-state ${pending.length ? 'warn' : 'ok'}">${esc(d ? (pending.length ? t('dj.pending', { n: pending.length }) : t('dj.noPending')) : t('scm.loading'))}</div>
      ${pending.length ? `<ul class="dj-list">${pending.slice(0, 6).map((m) => `<li>${esc(m)}</li>`).join('')}${pending.length > 6 ? `<li>…</li>` : ''}</ul>` : ''}
      <div class="dj-row"><button class="btn sm" data-dj="makemigrations"${busy('makemigrations')}>${esc(t('dj.act.makemigrations'))}</button><button class="btn sm${pending.length ? ' pri' : ''}" data-dj="migrate"${busy('migrate')}>${esc(t('dj.act.migrate'))}</button></div>`)}
    ${section('apps', t('dj.apps'), `${d?.apps?.length ? `<ul class="dj-list">${d.apps.map((a) => `<li><button class="dj-link" data-dj-app="${esc(a.path)}">${esc(a.label)}</button><small>${esc(a.path)}</small></li>`).join('')}</ul>` : `<div class="dj-muted">${esc(t('dj.noApps'))}</div>`}
      <div class="dj-row"><input id="djAppName" placeholder="${esc(t('dj.appName'))}" spellcheck="false"><button class="btn sm" data-dj="startapp"${busy('startapp')}>${esc(t('dj.act.startapp'))}</button></div>`)}
    ${section('admin', t('dj.superuser'), `<div class="dj-form"><input id="djUser" placeholder="${esc(t('dj.user'))}" autocomplete="off"><input id="djEmail" placeholder="${esc(t('dj.email'))}" autocomplete="off"><input id="djPass" type="password" placeholder="${esc(t('dj.password'))}" autocomplete="new-password"></div>
      <div class="dj-row"><button class="btn sm" data-dj="createsuperuser"${busy('createsuperuser')}>${esc(t('dj.act.createsuperuser'))}</button></div>`, false)}
    ${section('db', t('dj.database'), djTables ? `<ul class="dj-list dj-tables">${djTables.tables.map((tb) => `<li><button class="dj-link" data-dj-table="${esc(tb.name)}">${esc(tb.name)}</button><small>${tb.model ? esc(tb.model) + ' · ' : ''}${tb.count ?? '?'}</small></li>`).join('')}</ul>` : `<div class="dj-muted">${esc(t('scm.loading'))}</div>`)}
    ${section('pip', t('dj.packages'), `<div class="dj-row"><input id="djPkg" placeholder="${esc(t('dj.pkgName'))}" spellcheck="false"><button class="btn sm" data-dj="install"${busy('install')}>${esc(t('dj.act.install'))}</button></div>
      <div class="dj-row"><button class="btn sm" data-dj="freeze"${busy('freeze')}>${esc(t('dj.act.freeze'))}</button><button class="btn sm" data-dj="requirements"${busy('requirements')}${P.files.some((f) => f.p === 'requirements.txt') ? '' : ' disabled'}>${esc(t('dj.act.requirements'))}</button></div>
      ${djPackages ? `<ul class="dj-list dj-pkgs">${djPackages.map((p) => `<li><span>${esc(p.name)}</span><small>${esc(p.version)}</small><button class="ib" data-dj-uninstall="${esc(p.name)}" title="${esc(t('dj.act.uninstall'))}">×</button></li>`).join('')}</ul>` : ''}`, false)}
    ${section('tools', t('dj.tools'), `<div class="dj-row"><button class="btn sm" data-dj="check"${busy('check')}>${esc(t('dj.act.check'))}</button><button class="btn sm" data-dj="collectstatic"${busy('collectstatic')}>${esc(t('dj.act.collectstatic'))}</button><button class="btn sm" data-dj="shell">${esc(t('dj.act.shell'))}</button></div>`, false)}
  </div>`;
}
async function djangoAction(name, fn, after = 'status') {
  if (djBusy || !P) return;
  const root = P.root;
  djBusy = name; djError = ''; renderDjango();
  let ok = false;
  try {
    const r = await fn(root);
    const out = r && typeof r === 'object' && 'stdout' in r ? `${r.stdout}${r.stderr}` : '';
    if (out) logOutput('django', `> ${t('dj.act.' + name)}\n${out}\n`);
    ok = !r || r.ok !== false;
    if (!ok) { djError = (r.stderr || r.stdout || '').trim().split(/\r?\n/).slice(-4).join('\n'); showPanel(); selectPanel('output'); }
    toast(t(ok ? 'dj.done' : 'dj.failed', { a: t('dj.act.' + name) }), ok ? 'ok' : 'err');
  } catch (err) { djError = djangoErr(err); toast(djError, 'err'); }
  djBusy = '';
  if (P?.root === root) { await refreshDjango(after); if (ok && ['startapp', 'makemigrations', 'freeze', 'collectstatic'].includes(name)) refreshFiles(); }
  return ok;
}
$('#djangoView').addEventListener('click', async (event) => {
  const tableBtn = event.target.closest('[data-dj-table]');
  if (tableBtn) { openDbTable(tableBtn.dataset.djTable); return; }
  const appBtn = event.target.closest('[data-dj-app]');
  if (appBtn) { const path = appBtn.dataset.djApp; showSide('files'); let acc = ''; for (const part of path.split('/')) { acc = acc ? acc + '/' + part : part; expanded.add(acc); } renderTree(); selectOnly(path); return; }
  const un = event.target.closest('[data-dj-uninstall]');
  if (un) { const pkg = un.dataset.djUninstall; if (await ask(t('dj.uninstallQ', { p: pkg }), '', t('dj.act.uninstall'))) djangoAction('uninstall', (root) => nex.django.pip(root, 'uninstall', pkg), 'pip'); return; }
  const a = event.target.closest('[data-dj]')?.dataset.dj; if (!a) return;
  if (a === 'refresh') return refreshDjango();
  if (a === 'start') { const { started } = await startDjango(); if (started) toast(t('t.opening', { u: djangoUrl || 'http://127.0.0.1:8000/' }), 'info'); setTimeout(renderDjango, 300); return; }
  if (a === 'stop') { const tm = djServerTerm(); if (tm) killTerm(tm.id); renderDjango(); return; }
  if (a === 'preview') return openSitePreview();
  if (a === 'admin') { const { url, started } = await startDjango(); setTimeout(() => nex.openUrl(new URL('admin/', url).href, SET.browser).catch(() => {}), started ? 3000 : 0); return; }
  if (a === 'shell') { const tm = await newTerminal(); const cmd = `${WIN && tm.name === 'powershell' ? '& ' : ''}${venvPy()} manage.py shell`; if (tm.mode === 'pipe') tm.xt.write(cmd + '\r\n'); nex.term.write(tm.id, cmd + '\r'); return; }
  if (['makemigrations', 'migrate', 'check', 'collectstatic'].includes(a)) return djangoAction(a, (root) => nex.django.manage(root, a), a === 'migrate' ? 'all' : 'status');
  if (a === 'startapp') { const name = $('#djAppName').value.trim(); return djangoAction('startapp', (root) => nex.django.manage(root, 'startapp', { name })); }
  if (a === 'createsuperuser') {
    const options = { username: $('#djUser').value.trim(), email: $('#djEmail').value.trim(), password: $('#djPass').value };
    return djangoAction('createsuperuser', (root) => nex.django.manage(root, 'createsuperuser', options), 'tables');
  }
  if (a === 'install') { const pkg = $('#djPkg').value.trim(); return djangoAction('install', (root) => nex.django.pip(root, 'install', pkg), 'pip'); }
  if (a === 'freeze') return djangoAction('freeze', (root) => nex.django.pip(root, 'freeze'), 'pip');
  if (a === 'requirements') return djangoAction('requirements', (root) => nex.django.pip(root, 'requirements'), 'pip');
});
$('#djangoView').addEventListener('keydown', (event) => {
  if (event.key !== 'Enter') return;
  if (event.target.id === 'djAppName') $('#djangoView [data-dj="startapp"]').click();
  if (event.target.id === 'djPkg') $('#djangoView [data-dj="install"]').click();
});
/* tabela do banco numa aba (somente leitura, 100 linhas por página) */
function openDbTable(table) {
  const group = activeGroup(), id = 'db:' + table;
  if (!group.tabs.some((x) => x.id === id)) group.tabs.push({ id, kind: 'db', table, offset: 0 });
  activate(id, false, group.id);
}
async function renderDbTable(tb, group) {
  const view = group.view;
  view.innerHTML = `<div class="dbv"><div class="dbv-bar"><strong>${esc(tb.table)}</strong><span class="dbv-info">${esc(t('scm.loading'))}</span></div></div>`;
  let data;
  try { data = await nex.django.rows(P.root, tb.table, tb.offset || 0, 100); }
  catch (err) { view.innerHTML = `<div class="dbv"><div class="dj-error">${esc(djangoErr(err))}</div></div>`; return; }
  if (activeTab(group) !== tb) return;
  const end = Math.min(data.total, data.offset + data.rows.length);
  view.innerHTML = `<div class="dbv"><div class="dbv-bar"><strong>${esc(tb.table)}</strong>
    <span class="dbv-info">${esc(t('dj.rowsInfo', { a: data.total ? data.offset + 1 : 0, b: end, n: data.total }))} · ${esc(t('dj.readOnly'))}</span>
    <button class="btn sm" data-dbv="prev"${data.offset ? '' : ' disabled'}>‹</button><button class="btn sm" data-dbv="next"${end < data.total ? '' : ' disabled'}>›</button><button class="ib" data-dbv="reload" title="${esc(t('site.reload'))}">↻</button></div>
    <div class="dbv-grid"><table><thead><tr>${data.columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${data.rows.map((r) => `<tr>${r.map((v) => `<td${v === null ? ' class="null"' : ''} title="${esc(v === null ? 'NULL' : String(v))}">${esc(v === null ? 'NULL' : String(v).slice(0, 200))}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${data.columns.length}" class="null">${esc(t('dj.emptyTable'))}</td></tr>`}</tbody></table></div></div>`;
  view.querySelector('.dbv-bar').onclick = (event) => {
    const a = event.target.closest('[data-dbv]')?.dataset.dbv; if (!a) return;
    if (a === 'prev') tb.offset = Math.max(0, (tb.offset || 0) - 100);
    if (a === 'next') tb.offset = (tb.offset || 0) + 100;
    renderDbTable(tb, group);
  };
}

/* ================= Git visual =================
   Histórico em gráfico (todas as branches), arquivos de cada commit, comparação lado a lado e ajuda com conflitos. */
const GG = window.NexGitGraph;
const LANE_COLORS = ['#06B6D4', '#A78BFA', '#22C55E', '#F59E0B', '#F472B6', '#38BDF8', '#EF4444', '#84CC16'];
function openGitHistory() {
  if (!P) return;
  const group = activeGroup();
  if (!group.tabs.some((x) => x.id === 'gitlog')) group.tabs.push({ id: 'gitlog', kind: 'gitlog' });
  const tb = group.tabs.find((x) => x.id === 'gitlog'); tb.reload = true;
  activate('gitlog', false, group.id);
}
const dateLocale = () => (SET.lang === 'en' ? 'en' : SET.lang === 'es' ? 'es' : 'pt-BR');
function timeAgo(ms) {
  const s = Math.max(1, Math.round((Date.now() - ms) / 1000));
  const rtf = new Intl.RelativeTimeFormat(dateLocale(), { numeric: 'auto' });
  for (const [unit, size] of [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]]) if (s >= size) return rtf.format(-Math.floor(s / size), unit);
  return rtf.format(-s, 'second');
}
function graphSvg(row, maxWidth) {
  const W = 14, H = 28, x = (c) => 9 + c * W, y = (v) => (v / 2) * H;
  const w = Math.min(row.width, maxWidth) * W + 6;
  const segs = row.segments.filter((s) => s.x1 < maxWidth && s.x2 < maxWidth).map((s) => {
    const color = LANE_COLORS[s.lane % LANE_COLORS.length];
    if (s.x1 === s.x2) return `<path d="M${x(s.x1)} ${y(s.y1)}V${y(s.y2)}" stroke="${color}"/>`;
    const my = (y(s.y1) + y(s.y2)) / 2;
    return `<path d="M${x(s.x1)} ${y(s.y1)}C${x(s.x1)} ${my} ${x(s.x2)} ${my} ${x(s.x2)} ${y(s.y2)}" stroke="${color}"/>`;
  }).join('');
  const color = LANE_COLORS[row.col % LANE_COLORS.length];
  return `<svg class="gl-graph" width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" fill="none" stroke-width="2">${segs}${row.col < maxWidth ? `<circle cx="${x(row.col)}" cy="${y(1)}" r="4.2" fill="var(--bg)" stroke="${color}" stroke-width="2.4"/>` : ''}</svg>`;
}
async function renderGitHistory(tb, group) {
  const view = group.view;
  if (tb.reload || !tb.commits) {
    view.innerHTML = `<div class="gl"><div class="gl-bar"><strong>${esc(t('git.history'))}</strong><span class="dbv-info">${esc(t('scm.loading'))}</span></div></div>`;
    try { tb.commits = await nex.scm.log(P.root, 500); tb.rows = GG.layout(tb.commits); tb.reload = false; }
    catch (err) { view.innerHTML = `<div class="gl"><div class="dj-error">${esc(errMsg(err))}</div></div>`; return; }
    if (activeTab(group) !== tb) return;
  }
  const maxWidth = 12;
  const q = norm(tb.filter || '');
  const list = tb.commits.map((c, i) => ({ c, i })).filter(({ c }) => !q || norm(`${c.subject} ${c.author} ${c.hash}`).includes(q));
  view.innerHTML = `<div class="gl"><div class="gl-bar"><strong>${esc(t('git.history'))}</strong><span class="dbv-info">${esc(t('git.commitsCount', { n: tb.commits.length }))}</span>
      <input class="gl-filter" placeholder="${esc(t('git.filter'))}" value="${esc(tb.filter || '')}"><button class="ib" data-gl="reload" title="${esc(t('site.reload'))}">↻</button></div>
    <div class="gl-main"><div class="gl-list">${list.length ? list.map(({ c, i }) => `<div class="gl-row${tb.selected === c.hash ? ' on' : ''}" data-hash="${c.hash}">${q ? '' : graphSvg(tb.rows[i], maxWidth)}<span class="gl-refs">${GG.parseRefs(c.refs).map((r) => `<span class="ref ${r.kind}">${esc(r.name)}</span>`).join('')}</span><span class="gl-subject">${esc(c.subject)}</span><span class="gl-author">${esc(c.author)}</span><span class="gl-date" title="${esc(new Date(c.date).toLocaleString(dateLocale()))}">${esc(timeAgo(c.date))}</span><code class="gl-hash">${c.hash.slice(0, 7)}</code></div>`).join('') : `<div class="panel-empty">${esc(t('git.noCommits'))}</div>`}</div>
    <div class="gl-detail"${tb.selected ? '' : ' hidden'}></div></div></div>`;
  const input = view.querySelector('.gl-filter');
  input.oninput = debounce(() => { tb.filter = input.value; renderGitHistory(tb, group).then(() => { const i2 = group.view.querySelector('.gl-filter'); i2?.focus(); i2?.setSelectionRange(i2.value.length, i2.value.length); }); }, 200);
  view.querySelector('[data-gl="reload"]').onclick = () => { tb.reload = true; renderGitHistory(tb, group); };
  view.querySelector('.gl-list').onclick = (event) => { const row = event.target.closest('[data-hash]'); if (row) { tb.selected = row.dataset.hash; view.querySelectorAll('.gl-row.on').forEach((r) => r.classList.remove('on')); row.classList.add('on'); showCommitDetail(tb, group); } };
  if (tb.selected) showCommitDetail(tb, group);
}
async function showCommitDetail(tb, group) {
  const box = group.view.querySelector('.gl-detail'); if (!box) return;
  const c = tb.commits.find((x) => x.hash === tb.selected); if (!c) return;
  box.hidden = false; box.innerHTML = `<div class="dbv-info">${esc(t('scm.loading'))}</div>`;
  let info;
  try { info = await nex.scm.commitFiles(P.root, c.hash); } catch (err) { box.innerHTML = `<div class="dj-error">${esc(errMsg(err))}</div>`; return; }
  const label = { A: t('git.added'), M: t('git.modified'), D: t('git.deleted'), R: t('git.renamed'), C: t('git.copied'), T: t('git.modified') };
  box.innerHTML = `<div class="gl-msg"><strong>${esc(info.message.split('\n')[0])}</strong>${info.message.includes('\n') ? `<pre>${esc(info.message.split('\n').slice(1).join('\n').trim())}</pre>` : ''}</div>
    <div class="gl-meta">${esc(c.author)} &lt;${esc(c.email)}&gt; · ${esc(new Date(c.date).toLocaleString(dateLocale()))} · <code>${c.hash.slice(0, 10)}</code>${c.parents.length > 1 ? ` · ${esc(t('git.merge'))}` : ''}</div>
    <div class="gl-files">${info.files.map((f) => `<button class="gl-file" data-file="${esc(f.path)}" data-code="${f.code}"><span class="code c-${f.code}">${f.code}</span><span>${esc(f.path)}</span><small>${esc(label[f.code] || '')}${f.from ? ' ← ' + esc(f.from) : ''}</small></button>`).join('') || `<div class="scm-empty">${esc(t('git.noFiles'))}</div>`}${info.outside ? `<div class="scm-empty">${esc(t('git.outside', { n: info.outside }))}</div>` : ''}</div>`;
  box.querySelector('.gl-files').onclick = (event) => {
    const f = event.target.closest('[data-file]'); if (!f) return;
    openDiff({ path: f.dataset.file, left: c.parents[0] ? c.hash + '^' : null, right: c.hash, deleted: f.dataset.code === 'D', added: f.dataset.code === 'A', commit: c.hash.slice(0, 7) });
  };
}
/* comparação lado a lado. left/right: hash, 'HEAD', 'INDEX', 'WORKTREE' ou null (arquivo não existia) */
/* ---------- Editor do .env (variáveis numa tabela, senhas escondidas) ---------- */
const ENV_FILE = /(^|[\\/])\.env(\.[\w.-]+)?$/i;
function openEnvEditor(rel) {
  const group = activeGroup(), id = 'env:' + rel;
  if (!group.tabs.some((x) => x.id === id)) { const ai = group.tabs.findIndex((x) => x.id === group.activeId); group.tabs.splice(ai + 1, 0, { id, kind: 'env', p: rel }); }
  activate(id, false, group.id);
}
const envShown = new Set();
async function renderEnv(tb, group) {
  const view = group.view, d = docs.get(tb.p);
  if (!d) { await openPath(tb.p, true, null, false, group.id).catch(() => {}); activate(tb.id, false, group.id); return; }
  const entries = NexEnv.parse(d.model.getValue());
  const base = baseName(tb.p), isExample = /example|sample|modelo/i.test(base);
  let ignored = true, example = '';
  if (!isLoose(tb.p)) {
    try { const gi = await nex.read(P.root, '.gitignore'); ignored = gi.split(/\r?\n/).map((x) => x.trim()).some((x) => x && !x.startsWith('#') && (x === base || x === '/' + base || x === tb.p || x === '.env*' || x === '*.env' || x === '.env.*' && base !== '.env' || x === '.env' && base === '.env')); } catch { ignored = false; }
    if (!isExample) { const ex = P.files.find((f) => /^\.env\.(example|sample)$/i.test(baseName(f.p)) && f.p.replace(/[^/]+$/, '') === tb.p.replace(/[^/]+$/, '')); if (ex) example = await nex.read(P.root, ex.p).catch(() => ''); }
  }
  const chk = NexEnv.check(entries, example);
  const vars = entries.filter((e) => e.kind === 'var');
  view.innerHTML = `<div class="nx-page envp"><header class="nx-head"><div><h1>${esc(base)}</h1><p>${esc(t('env.desc'))}</p></div><div class="dj-row"><button class="btn sm" data-env="text">${esc(t('env.asText'))}</button><button class="btn sm pri" data-env="save"${d.dirty ? '' : ' disabled'}>${esc(t('env.save'))}</button></div></header>
    ${!ignored && !isExample ? `<div class="env-warn">${esc(t('env.notIgnored', { n: base }))} <button class="btn sm" data-env="ignore">${esc(t('env.addIgnore'))}</button></div>` : ''}
    ${chk.missing.length ? `<div class="env-warn info">${esc(t('env.missing', { n: chk.missing.length }))} <b>${esc(chk.missing.join(', '))}</b> <button class="btn sm" data-env="addMissing">${esc(t('env.addMissing'))}</button></div>` : ''}
    ${chk.dup.length ? `<div class="env-warn">${esc(t('env.dup', { k: chk.dup.join(', ') }))}</div>` : ''}
    <table class="nx-table env-table"><thead><tr><th>${esc(t('env.name'))}</th><th>${esc(t('env.value'))}</th><th></th></tr></thead><tbody>
    ${vars.map((e) => { const secret = NexEnv.isSecret(e.key), shown = envShown.has(tb.p + '|' + e.i); return `<tr data-i="${e.i}"${chk.dup.includes(e.key) ? ' class="dup"' : ''}><td><input class="t env-k${NexEnv.KEY_OK.test(e.key) ? '' : ' bad'}" value="${esc(e.key)}" spellcheck="false" aria-label="${esc(t('env.name'))}"></td><td><div class="env-v"><input class="t" type="${secret && !shown ? 'password' : 'text'}" value="${esc(e.value)}" spellcheck="false" autocomplete="off" aria-label="${esc(t('env.value'))} ${esc(e.key)}">${secret ? `<button class="ib" data-env="eye" title="${esc(t(shown ? 'env.hide' : 'env.show'))}">${shown ? '◡' : '👁'}</button>` : ''}<button class="ib" data-env="copy" title="${esc(t('env.copy'))}">⧉</button></div></td><td><button class="ib" data-env="del" title="${esc(t('env.del'))}">×</button></td></tr>`; }).join('')}
    </tbody></table>
    <button class="btn sm env-add" data-env="add">＋ ${esc(t('env.add'))}</button>
    <p class="mute env-note">${esc(t('env.note'))}</p></div>`;
  const apply = (fn) => {
    const list = NexEnv.parse(d.model.getValue()); fn(list);
    const text = NexEnv.serialize(list, d.model.getEOL());
    if (text !== d.model.getValue()) d.model.pushEditOperations([], [{ range: d.model.getFullModelRange(), text }], () => null);
    view.querySelector('[data-env="save"]').disabled = !d.dirty;
  };
  view.oninput = (e) => {
    const tr = e.target.closest('tr[data-i]'); if (!tr) return;
    const i = +tr.dataset.i, isKey = e.target.classList.contains('env-k');
    if (isKey) e.target.classList.toggle('bad', !NexEnv.KEY_OK.test(e.target.value.trim()));
    apply((list) => { const en = list[i]; if (!en || en.kind !== 'var') return; if (isKey) en.key = e.target.value.trim() || en.key; else en.value = e.target.value; en.changed = true; });
  };
  view.onclick = async (e) => {
    const b = e.target.closest('[data-env]'); if (!b) return;
    const a = b.dataset.env, tr = b.closest('tr[data-i]'), i = tr ? +tr.dataset.i : -1;
    if (a === 'save') { await save(tb.p); renderEnv(tb, group); }
    else if (a === 'text') openPath(tb.p, true, null, true, group.id);
    else if (a === 'eye') { const k = tb.p + '|' + i; envShown.has(k) ? envShown.delete(k) : envShown.add(k); renderEnv(tb, group); }
    else if (a === 'copy') { nex.clipboard.writeText(tr.querySelector('.env-v input').value); toast(t('env.copied'), 'ok'); }
    else if (a === 'del') { if (await ask(t('env.delT', { k: tr.querySelector('.env-k').value }), '', t('env.del'))) { const lines = d.model.getValue().split(/\r?\n/); lines.splice(i, 1); d.model.pushEditOperations([], [{ range: d.model.getFullModelRange(), text: lines.join(d.model.getEOL()) }], () => null); renderEnv(tb, group); } }
    else if (a === 'add' || a === 'addMissing') {
      const keys = a === 'add' ? [await askText(t('env.addAsk'), 'NOME_DA_VARIAVEL')] : NexEnv.check(NexEnv.parse(d.model.getValue()), example).missing;
      const clean = keys.filter(Boolean).map((k) => k.trim().toUpperCase().replace(/[^A-Z0-9_.-]/g, '_'));
      if (!clean.length) return;
      const cur = d.model.getValue();
      d.model.pushEditOperations([], [{ range: d.model.getFullModelRange(), text: cur.replace(/\s*$/, '') + (cur.trim() ? d.model.getEOL() : '') + clean.map((k) => k + '=').join(d.model.getEOL()) + d.model.getEOL() }], () => null);
      renderEnv(tb, group);
      setTimeout(() => [...view.querySelectorAll('.env-k')].find((x) => x.value === clean[0])?.closest('tr').querySelector('.env-v input').focus(), 30);
    } else if (a === 'ignore') {
      let gi = ''; try { gi = await nex.read(P.root, '.gitignore'); } catch {}
      await nex.write(P.root, '.gitignore', gi.replace(/\s*$/, '') + (gi.trim() ? '\n' : '') + `${base}\n`);
      await refreshFiles(); toast(t('env.ignored', { n: base }), 'ok'); renderEnv(tb, group);
    }
  };
}

/* ---------- Pacotes do projeto (npm e pip) ---------- */
function openPackages() {
  if (!P) { toast(t('t.noProject'), 'info'); return; }
  const group = activeGroup(), id = 'pkgs';
  for (const g of groups.values()) if (g.tabs.some((x) => x.id === id)) { activate(id, false, g.id); return; }
  group.tabs.push({ id, kind: 'pkgs' }); activate(id, false, group.id);
}
NexPkgs.init({ nex, t, toast, esc, errMsg, ask, lang: () => SET.lang || 'pt', project: () => P, venvPy, refreshFiles, log: (ch, txt) => logOutput(ch, txt) });

/* ---------- Conta do GitHub: foto e nome, entrar com token (ou pelo GitHub CLI), repositórios ---------- */
let ghAcc = null;
const GH_TOKEN_URL = 'https://github.com/settings/tokens/new?scopes=repo,gist,read:user,user:email,workflow&description=NEXCODE';
async function refreshGh(force) {
  try { ghAcc = await nex.gh.account(force); } catch { ghAcc = ghAcc?.connected ? { ...ghAcc, offline: true } : { connected: false }; }
  renderGhButton();
  if (sideView === 'scm') renderScm();
  for (const group of groups.values()) if (activeTab(group)?.kind === 'ghRepos') renderGhRepos(activeTab(group), group);
  return ghAcc;
}
const ghAvatar = (acc, size = 22) => acc?.avatar ? `<img class="gh-av" src="${esc(acc.avatar + (acc.avatar.includes('?') ? '&' : '?') + 's=' + size * 2)}" width="${size}" height="${size}" alt="" referrerpolicy="no-referrer">` : '';
function renderGhButton() {
  const b = $('#aAcct'); if (!b) return;
  b.classList.toggle('on', !!ghAcc?.connected);
  if (ghAcc?.connected) { b.innerHTML = ghAvatar(ghAcc, 24) + (ghAcc.offline ? '' : '<i class="gh-dot"></i>'); b.title = `${ghAcc.name} (@${ghAcc.login})`; }
  else { b.innerHTML = '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="12" cy="8.5" r="3.6"/><path d="M4.5 20c1.2-3.6 4-5.4 7.5-5.4s6.3 1.8 7.5 5.4"/></svg>' + (ghAcc?.expired ? '<i class="gh-dot warn"></i>' : ''); b.title = t(ghAcc?.expired ? 'gh.expiredT' : 'gh.account'); }
}
function ghCard() {
  if (ghAcc?.connected) return `<div class="gh-card">${ghAvatar(ghAcc, 34)}<div class="gh-who"><b>${esc(ghAcc.name)}</b><span>@${esc(ghAcc.login)}${ghAcc.offline ? ' · ' + esc(t('gh.offline')) : ''}</span></div><button class="btn sm" data-gh-repos>${esc(t('gh.repos'))}</button><button class="ib" data-gh-menu title="${esc(t('gh.account'))}" aria-label="${esc(t('gh.account'))}">⋯</button></div>`;
  return `<div class="gh-card off"><div class="gh-who"><b>${esc(t(ghAcc?.expired ? 'gh.expired' : 'gh.notConnected'))}</b><span>${esc(t('gh.notConnectedD'))}</span></div><button class="btn pri sm" data-gh-login>${esc(t('gh.connect'))}</button></div>`;
}
/* menu de contas (como o do VS Code): GitHub, backup das configurações, alterações na nuvem e túnel remoto */
function ghMenu(at) {
  const acc = ghAcc?.connected ? ghAcc : null;
  const ccOn = !!SET.cloudChanges, syncOn = !!store.syncGist;
  const items = [];
  if (acc) items.push({ head: `${acc.name} (@${acc.login}) · GitHub` }, { t: t('gh.repos'), run: () => openGhRepos() }, { t: t('gh.profile'), run: () => nex.openUrl(acc.url, SET.browser).catch(() => {}) }, { t: t('gh.identityCmd'), run: () => openGitIdentity(P?.root || '') }, { t: acc.source === 'gh' ? t('gh.logoutGh') : t('gh.logout'), run: ghLogout });
  else items.push({ head: t(ghAcc?.expired ? 'gh.expired' : 'gh.notConnected') }, { t: t('acc.signIn'), run: () => openGhLogin() });
  items.push('-');
  if (syncOn) items.push({ t: t('acc.syncOn'), check: true, run: () => syncAction('push') }, { t: t('sync.pull'), run: () => syncAction('pull') }, { t: t('acc.syncOff'), run: () => syncAction('off') });
  else items.push({ t: t('acc.syncEnable'), run: () => needGh().then((ok) => ok && syncAction('on')) });
  items.push('-');
  if (ccOn) items.push({ t: t('acc.ccOn'), check: true, run: () => ccSave(true) }, { t: t('acc.ccSave'), dis: !P, run: () => ccSave(true) }, { t: t('acc.ccResume'), dis: !P, run: () => ccResume(true) }, { t: t('acc.ccOff'), run: ccDisable });
  else items.push({ t: t('acc.ccEnable'), run: ccEnable });
  items.push('-');
  if (remote.on) items.push({ t: t('acc.tunOn', { m: remote.machine || '' }), check: true, run: remoteCopy }, { t: t('acc.tunCopy'), run: remoteCopy }, { t: t('acc.tunOff'), run: remoteDisable });
  else items.push({ t: t('acc.tunEnable'), run: remoteEnable });
  items.push({ t: t('acc.tunConnect'), run: remoteConnect });
  items.push('-', { t: t('cmd.settings'), run: () => runCmd('pref.settings') });
  showMenu(items, at);
}
async function ghLogout() { if (await ask(t('gh.logoutQ'), t('gh.logoutD'), t('gh.logout'))) { await nex.gh.logout(); await refreshGh(true); toast(t('gh.loggedOut'), 'info'); } }
/* os recursos de nuvem usam a conta do GitHub: conecta primeiro se precisar */
async function needGh() {
  if (ghAcc?.connected) return true;
  const ok = await openGhLogin();
  return !!ok && !!ghAcc?.connected;
}

/* ---------- Alterações na nuvem ---------- */
const cc = { busy: false, sig: {}, asked: new Set(), timer: 0 };
async function ccEnable() {
  if (!await ask(t('acc.ccT'), t('acc.ccD'), t('acc.ccYes'))) return;
  if (!await needGh()) return;
  SET.cloudChanges = true; saveSettings();
  toast(t('acc.ccEnabled'), 'ok', 7000);
  if (P) { await ccSave(false); ccResume(false); }
}
function ccDisable() { SET.cloudChanges = false; saveSettings(); toast(t('acc.ccDisabled'), 'info'); }
const ccErr = (err) => { const m = String(err?.message || err); return /NEX_CC_NOT_REPO/.test(m) ? t('acc.ccNotRepo') : /NEX_CC_DIRTY/.test(m) ? t('acc.ccDirty') : /NEX_CC_NOTHING/.test(m) ? t('acc.ccNothing') : /NEX_CC_TOO_BIG/.test(m) ? t('acc.ccBig') : /NEX_CC_APPLY:/.test(m) ? t('acc.ccApply', { e: m.split('NEX_CC_APPLY:')[1] }) : gitErr(err); };
/* salva as alterações do projeto aberto (manual mostra o resultado; automático só se algo mudou desde a última vez) */
async function ccSave(manual) {
  if (!P || cc.busy) { if (manual && !P) toast(t('t.noProject'), 'info'); return; }
  if (!ghAcc?.connected) { if (manual) needGh().then((ok) => ok && ccSave(true)); return; }
  const root = P.root;
  for (const [rel, d] of docs) if (d.dirty && !isLoose(rel) && manual) await save(rel);
  let status = null; try { status = await nex.scm.status(root); } catch {}
  if (!status?.repo) { if (manual) toast(t('acc.ccNotRepo'), 'info', 7000); return; }
  const sig = JSON.stringify(status.files.map((f) => f.code + f.path)) + [...docs.values()].filter((d) => !isLoose(d.rel)).map((d) => d.model.getAlternativeVersionId()).join(',');
  if (!manual && cc.sig[root] === sig) return;
  cc.busy = true;
  try {
    const r = await nex.cc.save(root);
    cc.sig[root] = sig;
    if (manual) toast(r.empty ? t('acc.ccEmpty') : t('acc.ccSaved', { n: r.files }) + (r.skipped?.length ? ' ' + t('acc.ccSkipped', { n: r.skipped.length }) : ''), 'ok', 6000);
  } catch (err) { if (manual) toast(ccErr(err), 'err', 8000); }
  cc.busy = false;
}
/* ao abrir um projeto: se outro computador guardou alterações dele, oferece retomar */
async function ccResume(manual) {
  if (!P) return;
  if (!ghAcc?.connected) { if (manual) needGh().then((ok) => ok && ccResume(true)); return; }
  const root = P.root;
  let info;
  try { info = await nex.cc.peek(root); } catch (err) { if (manual) toast(ccErr(err), 'err', 7000); return; }
  if (P?.root !== root) return;
  if (!info.has) { if (manual) toast(t('acc.ccNothing'), 'info'); return; }
  if (!manual && (info.sameMachine || cc.asked.has(root + info.at))) return;
  cc.asked.add(root + info.at);
  const when = new Date(info.at).toLocaleString(dateLocale());
  if (!await ask(t('acc.ccResumeT'), t('acc.ccResumeD', { n: info.files, m: info.machine, d: when, b: info.branch || '—' }), t('acc.ccResumeYes'))) return;
  try {
    const r = await nex.cc.restore(root);
    await refreshFiles();
    for (const [rel, d] of docs) if (!d.dirty && !isLoose(rel)) { try { const txt = await nex.read(P.root, rel); if (txt !== d.model.getValue()) { d.model.setValue(txt); d.saved = d.model.getAlternativeVersionId(); } } catch {} }
    if (sideView === 'scm') refreshScm();
    toast(t(r.conflicts ? 'acc.ccResumedConf' : 'acc.ccResumed', { n: r.applied + r.created.length }) + (r.kept.length ? ' ' + t('acc.ccKept', { l: r.kept.slice(0, 3).join(', ') }) : ''), r.conflicts ? 'info' : 'ok', 9000);
  } catch (err) { toast(ccErr(err), 'err', 9000); }
}
setInterval(() => { if (SET.cloudChanges && P && document.visibilityState === 'visible') ccSave(false); }, 4 * 60000);

/* ---------- Acesso por túnel remoto ---------- */
const remote = { on: false, link: '', machine: '' };
async function remoteEnable() {
  if (!P) { toast(t('acc.tunNoProject'), 'info', 7000); return; }
  if (!await ask(t('acc.tunT'), t('acc.tunD'), t('acc.tunYes'))) return;
  if (!await needGh()) return;
  const name = SET.liveName || ghAcc?.name || ghAcc?.login || 'NEXCODE';
  toast(t('acc.tunStarting'), 'info', 8000);
  if (!await liveStart({ name, quiet: true })) return;
  live.canEdit = true;
  try {
    live.info = await nex.live.tunnel();
    remote.link = live.info.internet; remote.machine = await nex.tun.machine(); remote.on = true;
    await nex.tun.publish({ link: remote.link, project: P?.name || '' });
    nex.clipboard.writeText(remote.link);
    toast(t('acc.tunReady', { m: remote.machine }), 'ok', 10000);
  } catch (err) {
    toast(t(/NEX_LIVE_DOWNLOAD/.test(errMsg(err)) ? 'live.e.download' : /NEX_GH/.test(errMsg(err)) ? 'gh.err.offline' : 'live.e.tunnel'), 'err', 9000);
    if (!remote.on) await liveEnd(true);
  }
  renderLive(); renderLiveStatus();
}
function remoteCopy() { if (remote.link) { nex.clipboard.writeText(remote.link); toast(t('live.copied'), 'ok'); } }
async function remoteDisable() { await liveEnd(true); toast(t('acc.tunOffDone'), 'info'); }
/* entrar num computador meu: lista os túneis ligados na mesma conta */
async function remoteConnect() {
  if (!await needGh()) return;
  let list = [];
  try { list = await nex.tun.list(); } catch (err) { toast(gitErr(err), 'err'); return; }
  if (!list.length) { toast(t('acc.tunNone'), 'info', 8000); return; }
  showMenu([{ head: t('acc.tunPick') }, ...list.map((x) => ({ t: `${x.machine} — ${x.project || '?'} (${agoText(x.at)})`, run: () => liveJoin(x.link) }))], $('#aAcct'));
}
$('#aAcct')?.addEventListener('click', (e) => ghMenu(e.currentTarget));
/* foto que não carregou (sem internet): troca pela inicial do nome */
document.addEventListener('error', (e) => {
  const img = e.target; if (!(img instanceof HTMLImageElement) || !img.matches('.gh-av,.ghr-av')) return;
  const span = document.createElement('span'); span.className = img.className + ' gh-ini';
  span.style.width = img.width + 'px'; span.style.height = img.height + 'px';
  const row = img.closest('.ghr-row'); const who = row ? (row.querySelector('.ghr-t b')?.textContent || '?') : (ghAcc?.name || ghAcc?.login || '?');
  span.textContent = who.trim()[0]?.toUpperCase() || '?'; img.replaceWith(span);
}, true);
/* janela de conectar: criar o token no GitHub, colar e pronto; ou entrar pelo GitHub CLI se ele estiver instalado */
const ghDlg = { mode: '', busy: false, resolve: null };
function ghDlgOpen(mode, title, go) {
  Object.assign(ghDlg, { mode, busy: false });
  $('#ghT').textContent = title; $('#ghNo').textContent = t('cancel'); $('#ghGo').textContent = go; $('#ghGo').disabled = false;
  $('#ghDlg').hidden = false;
}
function ghDlgErr(msg) { const e = $('#ghErr'); if (e) { e.hidden = !msg; e.textContent = msg || ''; } }
function ghDlgClose(v) { if (ghDlg.busy) return; $('#ghDlg').hidden = true; const r = ghDlg.resolve; ghDlg.resolve = null; r?.(v); }
function openGhLogin() {
  return new Promise((resolve) => {
    ghDlg.resolve = resolve;
    ghDlgOpen('login', t('gh.connectT'), t('gh.connect'));
    $('#ghB').innerHTML = `
      ${ghAcc?.expired ? `<p class="gh-warn">${esc(t('gh.expiredD'))}</p>` : ''}
      <ol class="gh-steps">
        <li><b>${esc(t('gh.step1'))}</b><span>${esc(t('gh.step1D'))}</span><button class="btn sm" id="ghMake">${esc(t('gh.makeToken'))}</button></li>
        <li><b>${esc(t('gh.step2'))}</b><span>${esc(t('gh.step2D'))}</span><input class="t" id="ghTok" type="password" placeholder="ghp_… ou github_pat_…" spellcheck="false" autocomplete="off"></li>
      </ol>
      <p class="mute gd-hint">${esc(t('gh.tokenSafe'))}</p>
      <details class="gh-cli"><summary>${esc(t('gh.cliT'))}</summary><p class="mute">${esc(t('gh.cliD'))}</p><button class="btn sm" id="ghCli">${esc(t('gh.cliBtn'))}</button></details>
      <div class="dj-error" id="ghErr" hidden></div>`;
    setTimeout(() => $('#ghTok')?.focus(), 30);
  });
}
function openGitIdentity(root) {
  return new Promise(async (resolve) => {
    ghDlg.resolve = resolve;
    ghDlgOpen('identity', t('gh.idT'), t('env.save'));
    const cur = await nex.git.identity(root).catch(() => ({}));
    const name = cur.name || ghAcc?.name || '', email = cur.email || ghAcc?.email || ghAcc?.noreply || '';
    $('#ghB').innerHTML = `<p class="mute gd-hint">${esc(t('gh.idD'))}</p>
      <label class="gd-f">${esc(t('gh.idName'))}<input class="t" id="ghIdN" value="${esc(name)}" spellcheck="false"></label>
      <label class="gd-f">${esc(t('gh.idEmail'))}<input class="t" id="ghIdE" value="${esc(email)}" spellcheck="false"></label>
      ${ghAcc?.connected ? `<div class="gh-idopts"><button class="btn sm" data-gh-email="${esc(ghAcc.noreply)}">${esc(t('gh.idNoreply'))}</button>${ghAcc.email ? `<button class="btn sm" data-gh-email="${esc(ghAcc.email)}">${esc(ghAcc.email)}</button>` : ''}</div><p class="mute gd-hint">${esc(t('gh.idNoreplyD'))}</p>` : ''}
      <div class="dj-error" id="ghErr" hidden></div>`;
    setTimeout(() => $('#ghIdN')?.focus(), 30);
  });
}
async function ghGo() {
  if (ghDlg.busy) return;
  ghDlgErr('');
  if (ghDlg.mode === 'login') {
    const tok = $('#ghTok').value.trim(); if (!tok) { ghDlgErr(t('gh.err.empty')); return; }
    ghDlg.busy = true; $('#ghGo').disabled = true; $('#ghGo').textContent = t('gh.checking');
    try {
      ghAcc = await nex.gh.login(tok);
      ghDlg.busy = false; ghDlgClose(true);
      renderGhButton(); if (sideView === 'scm') refreshScm();
      toast(t('gh.welcome', { n: ghAcc.name }), 'ok', 5000);
      if (ghAcc.scopes?.length && !ghAcc.scopes.includes('repo')) toast(t('gh.err.scopeRepo'), 'info', 9000);
    } catch (err) { ghDlg.busy = false; $('#ghGo').disabled = false; $('#ghGo').textContent = t('gh.connect'); ghDlgErr(String(err?.message).includes('NEX_GH_BAD_TOKEN') ? t('gh.err.bad') : gitErr(err)); }
  } else if (ghDlg.mode === 'identity') {
    const n = $('#ghIdN').value.trim(), em = $('#ghIdE').value.trim();
    if (!n) { ghDlgErr(t('gh.idErrName')); return; }
    if (!/^[^\s@]+@[^\s@]+$/.test(em)) { ghDlgErr(t('gh.idErrEmail')); return; }
    try { await nex.git.setIdentity(n, em); toast(t('gh.idSaved'), 'ok'); ghDlgClose(true); }
    catch (err) { ghDlgErr(errMsg(err)); }
  }
}
$('#ghGo').addEventListener('click', ghGo);
$('#ghNo').addEventListener('click', () => ghDlgClose(false)); $('#ghX').addEventListener('click', () => ghDlgClose(false));
$('#ghDlg').addEventListener('keydown', (e) => { if (e.key === 'Escape') ghDlgClose(false); if (e.key === 'Enter' && e.target.tagName === 'INPUT') ghGo(); });
$('#ghB').addEventListener('click', async (e) => {
  if (e.target.closest('#ghMake')) { nex.openUrl(GH_TOKEN_URL, SET.browser).catch(() => {}); setTimeout(() => $('#ghTok')?.focus(), 100); return; }
  const em = e.target.closest('[data-gh-email]'); if (em) { $('#ghIdE').value = em.dataset.ghEmail; return; }
  if (e.target.closest('#ghCli')) {
    ghDlgClose(false);
    const tm = await ensureTerm(); const cmd = 'gh auth login --hostname github.com --git-protocol https --web --scopes repo,gist,read:user,workflow';
    if (tm.mode === 'pipe') tm.xt.write(cmd + '\r\n'); nex.term.write(tm.id, cmd + '\r'); showPanel(); selectPanel('terminal');
    toast(t('gh.cliStarted'), 'info', 9000);
    await nex.gh.useGh().catch(() => {});
    // confere a cada 4 s por até 3 minutos se o login terminou
    for (let i = 0; i < 45; i++) { await new Promise((r) => setTimeout(r, 4000)); const a = await nex.gh.account(true).catch(() => null); if (a?.connected) { ghAcc = a; renderGhButton(); if (sideView === 'scm') refreshScm(); toast(t('gh.welcome', { n: a.name }), 'ok'); return; } }
  }
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-gh-login],[data-gh-repos],[data-gh-menu]'); if (!b) return;
  if (b.hasAttribute('data-gh-login')) openGhLogin();
  else if (b.hasAttribute('data-gh-repos')) openGhRepos();
  else ghMenu(b);
});
/* aba "Repositórios do GitHub": lista, procura, abre (clona se ainda não estiver no computador) e mostra no GitHub */
const ghr = { list: null, err: '', loading: false, q: '', filter: 'all', local: {}, cloning: '', pct: 0 };
function openGhRepos() {
  if (!ghAcc?.connected) { openGhLogin().then((ok) => ok && openGhRepos()); return; }
  const id = 'ghrepos', group = activeGroup();
  if (!allTabs().some((x) => x.id === id)) group.tabs.push({ id, kind: 'ghRepos' });
  activate(id, false, group.id);
  if (!ghr.list && !ghr.loading) loadGhRepos();
}
async function loadGhRepos() {
  ghr.loading = true; ghr.err = ''; ghRerender();
  try {
    const [list, local] = await Promise.all([nex.gh.repos(), nex.gh.localClones([SET.base || info.defaultBase, ...(recent || []).map((r) => r.replace(/[\\/][^\\/]+$/, ''))].filter((v, i, a) => v && a.indexOf(v) === i))]);
    ghr.list = list; ghr.local = local;
    for (const r of recent || []) { /* projetos recentes que são clones contam também */ }
  } catch (err) { ghr.err = gitErr(err); }
  ghr.loading = false; ghRerender();
}
function ghRerender() { for (const group of groups.values()) { const tb = activeTab(group); if (tb?.kind === 'ghRepos') renderGhRepos(tb, group); } }
function renderGhRepos(tb, group) {
  const view = group.view;
  const q = ghr.q.toLowerCase();
  const list = (ghr.list || []).filter((r) => (ghr.filter === 'all' || (ghr.filter === 'mine' && r.owner === ghAcc?.login) || (ghr.filter === 'private' && r.private) || (ghr.filter === 'local' && ghr.local[r.full.toLowerCase()])) && (!q || (r.full + ' ' + r.desc + ' ' + r.lang).toLowerCase().includes(q)));
  const chip = (v, l) => `<button class="ghr-f${ghr.filter === v ? ' on' : ''}" data-ghr-filter="${v}">${esc(l)}</button>`;
  const rows = list.map((r) => {
    const local = ghr.local[r.full.toLowerCase()];
    const busy = ghr.cloning === r.full;
    return `<article class="ghr-row">
      <img class="ghr-av" src="${esc(r.ownerAvatar + '&s=64')}" width="32" height="32" alt="" referrerpolicy="no-referrer">
      <div class="ghr-main"><div class="ghr-t"><b>${esc(r.owner === ghAcc?.login ? r.name : r.full)}</b>${r.private ? `<span class="ghr-tag">${esc(t('gh.private'))}</span>` : ''}${r.fork ? `<span class="ghr-tag">fork</span>` : ''}${r.archived ? `<span class="ghr-tag">${esc(t('gh.archived'))}</span>` : ''}${local ? `<span class="ghr-tag ok">${esc(t('gh.onPc'))}</span>` : ''}</div>
      ${r.desc ? `<p>${esc(r.desc)}</p>` : ''}<div class="ghr-meta">${r.lang ? `<span><i class="ghr-lang" data-l="${esc(r.lang)}"></i>${esc(r.lang)}</span>` : ''}${r.stars ? `<span>★ ${r.stars}</span>` : ''}<span>${esc(t('gh.updated', { t: timeAgo(Date.parse(r.pushed)) }))}</span>${local ? `<span class="ghr-path" title="${esc(local)}">${esc(local)}</span>` : ''}</div>
      ${busy ? `<div class="upd-bar ghr-bar"><i style="width:${ghr.pct}%"></i></div>` : ''}</div>
      <div class="ghr-act"><button class="btn sm pri" data-ghr-open="${esc(r.full)}"${ghr.cloning ? ' disabled' : ''}>${esc(busy ? t('gh.cloning', { p: ghr.pct }) : local ? t('gh.open') : t('gh.cloneOpen'))}</button><button class="btn sm" data-ghr-web="${esc(r.url)}">GitHub</button></div>
    </article>`;
  }).join('');
  const focusQ = document.activeElement?.id === 'ghrQ';
  view.innerHTML = `<div class="ghr">
    <header class="ghr-head">${ghAvatar(ghAcc, 44)}<div><h1>${esc(t('gh.reposOf', { n: ghAcc?.name || '' }))}</h1><p class="mute">@${esc(ghAcc?.login || '')}${ghr.list ? ' · ' + esc(t('gh.count', { n: ghr.list.length })) : ''}</p></div><button class="btn sm" data-ghr-reload${ghr.loading ? ' disabled' : ''}>↻ ${esc(t('gh.reload'))}</button><button class="btn sm" data-ghr-clone-url>${esc(t('gd.cloneT'))}</button></header>
    <div class="ghr-bar-top"><input class="t" id="ghrQ" placeholder="${esc(t('gh.search'))}" value="${esc(ghr.q)}" spellcheck="false">${chip('all', t('gh.fAll'))}${chip('mine', t('gh.fMine'))}${chip('private', t('gh.fPrivate'))}${chip('local', t('gh.fLocal'))}</div>
    <p class="mute ghr-hint">${esc(t('gh.reposHint'))}</p>
    ${ghr.err ? `<div class="dj-error">${esc(ghr.err)}</div>` : ''}
    ${ghr.loading && !ghr.list ? `<p class="mute ghr-empty">${esc(t('gh.loading'))}</p>` : list.length ? `<div class="ghr-list">${rows}</div>` : ghr.list ? `<p class="mute ghr-empty">${esc(t('gh.none'))}</p>` : ''}
  </div>`;
  if (focusQ) { const i = view.querySelector('#ghrQ'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
}
nex.git.onProgress((p) => { if (!ghr.cloning) return; ghr.pct = p.pct; const bar = document.querySelector('.ghr-bar i'); if (bar) bar.style.width = p.pct + '%'; const btn = document.querySelector(`[data-ghr-open="${CSS.escape(ghr.cloning)}"]`); if (btn) btn.textContent = t('gh.cloning', { p: p.pct }); });
document.addEventListener('input', (e) => { if (e.target.id === 'ghrQ') { ghr.q = e.target.value; ghRerender(); } });
document.addEventListener('click', async (e) => {
  const v = e.target.closest('.ghr'); if (!v) return;
  const f = e.target.closest('[data-ghr-filter]'); if (f) { ghr.filter = f.dataset.ghrFilter; ghRerender(); return; }
  if (e.target.closest('[data-ghr-reload]')) { loadGhRepos(); return; }
  if (e.target.closest('[data-ghr-clone-url]')) { openGitDialog('clone'); return; }
  const w = e.target.closest('[data-ghr-web]'); if (w) { nex.openUrl(w.dataset.ghrWeb, SET.browser).catch(() => {}); return; }
  const o = e.target.closest('[data-ghr-open]'); if (!o || ghr.cloning) return;
  const r = ghr.list.find((x) => x.full === o.dataset.ghrOpen); if (!r) return;
  const local = ghr.local[r.full.toLowerCase()];
  if (local) { await openProject(local); return; }
  ghr.cloning = r.full; ghr.pct = 0; ghRerender();
  try {
    const dest = await nex.git.clone(r.clone, SET.base || info.defaultBase);
    ghr.local[r.full.toLowerCase()] = dest;
    toast(t('gd.cloned', { n: baseName(dest) }), 'ok');
    ghr.cloning = ''; ghRerender();
    await openProject(dest);
  } catch (err) { ghr.cloning = ''; ghRerender(); toast(gitErr(err), 'err', 8000); }
});
refreshGh();
setInterval(() => { if (document.visibilityState === 'visible') refreshGh(); }, 15 * 60000);
/* ---------- Clonar do GitHub / Publicar no GitHub ---------- */
const gitDlg = { mode: '', busy: false, parent: '', priv: true, error: '' };
function gitErr(err) {
  const m = String(err?.message || err);
  const map = { NEX_BAD_REPO_URL: 'gd.err.url', NEX_NO_GIT: 'gd.err.noGit', NEX_REPO_PRIVATE: 'gd.err.private', NEX_NO_GH: 'gd.err.noGh', NEX_GH_LOGIN: 'gd.err.login', NEX_GIT_IDENTITY: 'gd.err.identity', NEX_HAS_ORIGIN: 'gd.err.hasOrigin', NEX_REPO_EXISTS: 'gd.err.exists', NEX_PR_SAME: 'pr.err.same', NEX_BAD_BRANCH: 'br.bad' };
  Object.assign(map, { NEX_GH_AUTH: 'scm.err.ghAuth', NEX_GIT_AUTH: 'scm.err.auth', NEX_GIT_OFFLINE: 'scm.err.offline', NEX_GIT_NOREPO: 'scm.err.norepo', NEX_GIT_BEHIND: 'scm.err.behind', NEX_GIT_DIVERGED: 'scm.err.diverged', NEX_DIRTY: 'scm.err.dirty', NEX_GIT_NO_UPSTREAM: 'scm.err.noUpstream', NEX_GIT_SSH: 'scm.err.ssh', NEX_GIT_CONFLICT: 'scm.err.conflict', NEX_NOTHING_STAGED: 'scm.noStaged', NEX_GH_BAD_TOKEN: 'gh.err.expired', NEX_GH_OFFLINE: 'gh.err.offline', NEX_GH_TIMEOUT: 'gh.err.offline', NEX_GH_RATE: 'gh.err.rate', NEX_GH_SCOPE_REPO: 'gh.err.scopeRepo', NEX_PR_EMPTY: 'pr.err.empty', NEX_PR_NOT_GITHUB: 'pr.err.notGithub', NEX_GH_TOKEN_FORMAT: 'gh.err.format' });
  const k = Object.keys(map).find((x) => m.includes(x));
  return k ? t(map[k]) : errMsg(err);
}
function openGitDialog(mode) {
  if (mode === 'publish' && !P) { toast(t('t.noProject'), 'info'); return; }
  Object.assign(gitDlg, { mode, busy: false, error: '', parent: gitDlg.parent || SET.base || info.defaultBase });
  $('#gitT').textContent = t(mode === 'clone' ? 'gd.cloneT' : mode === 'pr' ? 'pr.title' : 'gd.pubT');
  $('#gitNo').textContent = t('cancel'); $('#gitGo').textContent = t(mode === 'clone' ? 'gd.clone' : mode === 'pr' ? 'pr.create' : 'gd.publish');
  const defName = P ? P.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() : '';
  const pr = gitDlg.pr || {};
  $('#gitB').innerHTML = mode === 'pr' ? `
    <p class="mute gd-hint">${esc(t('pr.from', { b: pr.branch || '' }))}</p>
    <label class="gd-f">${esc(t('pr.titleF'))}<input class="t" id="gdPrT" value="${esc(pr.title || '')}" spellcheck="true"></label>
    <label class="gd-f">${esc(t('pr.body'))}<textarea class="t" id="gdPrB" rows="5" placeholder="${esc(t('pr.bodyPh'))}"></textarea></label>
    <label class="gd-f">${esc(t('pr.base'))}<select class="t" id="gdPrBase">${(pr.bases || []).map((b) => `<option>${esc(b)}</option>`).join('')}</select></label>
    <label class="gd-chk"><input type="checkbox" id="gdPrDraft"> ${esc(t('pr.draft'))}</label>
    <p class="mute gd-hint">${esc(t('pr.hint'))}</p>` : mode === 'clone' ? `
    <label class="gd-f">${esc(t('gd.url'))}<input class="t" id="gdUrl" placeholder="https://github.com/usuario/projeto" spellcheck="false"></label>
    <div class="gd-f">${esc(t('gd.where'))}<div class="gd-row"><code id="gdParent">${esc(gitDlg.parent)}</code><button class="btn sm" id="gdPick">${esc(t('gd.change'))}</button></div></div>
    <p class="mute gd-hint">${esc(t('gd.cloneHint'))}</p>` : `
    <label class="gd-f">${esc(t('gd.name'))}<input class="t" id="gdName" value="${esc(defName)}" spellcheck="false"></label>
    <label class="gd-f">${esc(t('gd.desc'))}<input class="t" id="gdDesc" placeholder="${esc(t('gd.descPh'))}"></label>
    <div class="gd-f">${esc(t('gd.vis'))}<div class="seg" id="gdVis"><button type="button" data-v="1" aria-pressed="${gitDlg.priv}">${esc(t('gd.private'))}</button><button type="button" data-v="0" aria-pressed="${!gitDlg.priv}">${esc(t('gd.public'))}</button></div></div>
    <p class="mute gd-hint">${esc(t('gd.pubHint'))}</p>`;
  $('#gitB').insertAdjacentHTML('beforeend', '<div class="gd-prog" id="gdProg" hidden><div class="upd-bar"><i></i></div><span></span></div><div class="dj-error" id="gdErr" hidden></div>');
  $('#gitDlg').hidden = false;
  setTimeout(() => $(mode === 'clone' ? '#gdUrl' : mode === 'pr' ? '#gdPrT' : '#gdName')?.focus(), 30);
}
function gitBusy(on, text) {
  gitDlg.busy = on; $('#gitGo').disabled = on; $('#gdProg').hidden = !on;
  if (text != null) $('#gdProg span').textContent = text;
}
function gitShowErr(msg) { const e = $('#gdErr'); e.hidden = !msg; e.textContent = msg || ''; }
nex.git.onProgress((p) => { if (!gitDlg.busy) return; $('#gdProg i').style.width = p.pct + '%'; $('#gdProg span').textContent = t(p.stage === 'resolve' ? 'gd.resolving' : 'gd.receiving', { p: p.pct }); });
async function gitGo() {
  if (gitDlg.busy) return;
  gitShowErr('');
  if (gitDlg.mode === 'clone') {
    const url = $('#gdUrl').value.trim(); if (!url) { gitShowErr(t('gd.err.url')); return; }
    gitBusy(true, t('gd.connecting')); $('#gdProg i').style.width = '0%';
    try {
      const dest = await nex.git.clone(url, gitDlg.parent);
      $('#gitDlg').hidden = true; gitBusy(false);
      toast(t('gd.cloned', { n: baseName(dest) }), 'ok');
      await openProject(dest);
    } catch (err) { gitBusy(false); gitShowErr(gitErr(err)); }
  } else if (gitDlg.mode === 'pr') {
    const title = $('#gdPrT').value.trim(); if (!title) { gitShowErr(t('pr.err.title')); return; }
    gitBusy(true, t('pr.sending')); $('#gdProg i').style.width = '100%';
    try {
      await saveAll();
      const r = await nex.git.pr(P.root, { title, body: $('#gdPrB').value, base: $('#gdPrBase').value, draft: $('#gdPrDraft').checked });
      $('#gitDlg').hidden = true; gitBusy(false);
      toast(t(r.existed ? 'pr.existed' : 'pr.done'), 'ok', 6000);
      if (r.url) nex.openUrl(r.url, SET.browser).catch(() => {});
      refreshBranch(); if (sideView === 'scm') refreshScm();
    } catch (err) {
      gitBusy(false); gitShowErr(/NEX_GH_LOGIN/.test(String(err?.message)) ? t('pr.err.login') : gitErr(err));
      if (/NEX_GH_LOGIN|NEX_GH_BAD_TOKEN/.test(String(err?.message))) openGhLogin();
      else if (/NEX_GIT_IDENTITY/.test(String(err?.message)) && P) { if (await openGitIdentity(P.root)) gitGo(); }
    }
  } else {
    const name = $('#gdName').value.trim(); if (!name) { gitShowErr(t('gd.err.name')); return; }
    gitBusy(true, t('gd.publishing')); $('#gdProg i').style.width = '100%';
    try {
      for (const [rel, d] of docs) if (d.dirty && !isLoose(rel)) await save(rel);
      const url = await nex.git.publish(P.root, { name, description: $('#gdDesc').value.trim(), private: gitDlg.priv });
      $('#gitDlg').hidden = true; gitBusy(false);
      toast(t('gd.published', { u: url || name }), 'ok', 8000);
      if (url) nex.openUrl(url, SET.browser).catch(() => {});
      refreshScm?.();
    } catch (err) {
      gitBusy(false); gitShowErr(gitErr(err));
      if (/NEX_GH_LOGIN|NEX_GH_BAD_TOKEN/.test(String(err?.message))) openGhLogin();
      else if (/NEX_GIT_IDENTITY/.test(String(err?.message)) && P) { if (await openGitIdentity(P.root)) gitGo(); }
    }
  }
}
$('#gitGo').addEventListener('click', gitGo);
const closeGit = () => { if (!gitDlg.busy) $('#gitDlg').hidden = true; };
$('#gitNo').addEventListener('click', closeGit); $('#gitX').addEventListener('click', closeGit);
$('#gitDlg').addEventListener('keydown', (e) => { if (e.key === 'Escape') closeGit(); if (e.key === 'Enter' && e.target.tagName === 'INPUT') gitGo(); });
$('#gitB').addEventListener('click', async (e) => {
  const v = e.target.closest('#gdVis [data-v]');
  if (v) { gitDlg.priv = v.dataset.v === '1'; $$('#gdVis button').forEach((b) => b.setAttribute('aria-pressed', b === v)); return; }
  if (e.target.closest('#gdPick')) { const dir = await nex.pickFolder({ title: t('gd.where'), defaultPath: gitDlg.parent }).catch(() => null); if (dir) { gitDlg.parent = dir; $('#gdParent').textContent = dir; } }
});

/* ---------- modo foco (Zen): só o código na tela ---------- */
let zenEscAt = 0;
function toggleZen(force) {
  const on = force ?? !document.body.classList.contains('zen');
  document.body.classList.toggle('zen', on);
  if (on) toast(t('zen.on'), 'info', 4000);
  layoutEditors?.(); fitTerm();
  activeGroup()?.editor.focus();
}
window.addEventListener('keydown', (e) => {
  if (!document.body.classList.contains('zen') || e.key !== 'Escape') return;
  if (document.querySelector('.suggest-widget.visible, .find-widget.visible, #pal:not([hidden]), dialog[open]')) return;
  const now = Date.now(); if (now - zenEscAt < 600) { toggleZen(false); zenEscAt = 0; } else zenEscAt = now;
}, true);
let zenChordAt = 0;
window.addEventListener('keydown', (e) => {
  // fora do editor: Ctrl+K e depois Z
  if (edFocused) return;
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'k') { zenChordAt = Date.now(); return; }
  if (zenChordAt && Date.now() - zenChordAt < 1500 && !e.ctrlKey && e.key.toLowerCase() === 'z' && !/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) { e.preventDefault(); zenChordAt = 0; toggleZen(); }
  else if (!['Control', 'Meta'].includes(e.key)) zenChordAt = 0;
}, true);

/* ---------- comparar dois arquivos quaisquer ---------- */
let cmpBase = null;
const readAny = async (p) => (docs.get(p)?.model.getValue() ?? (isLoose(p) ? nex.loose.read(p) : nex.read(P.root, p)));
function compareFiles(a, b) {
  if (!a || !b || a === b) return;
  const group = activeGroup(), id = 'cmp:' + a + '|' + b;
  if (!group.tabs.some((x) => x.id === id)) group.tabs.push({ id, kind: 'diff', cmp: true, path: b, left: 'FILE', right: 'FILE', leftPath: a, rightPath: b, label: baseName(a) });
  activate(id, false, group.id);
}
function selectForCompare(p) { cmpBase = p; toast(t('cmp.selected', { n: baseName(p) }), 'info'); }
async function compareActiveWithPicked() {
  const tb = focusedTab(); const a = tb?.kind === 'file' ? tb.p : null;
  if (!a) { toast(t('cmp.openFirst'), 'info'); return; }
  const picked = await nex.loose.pick().catch(() => []);
  const b = picked?.[0]; if (!b) return;
  const root = P ? P.root.replace(/\\/g, '/').replace(/\/+$/, '') + '/' : null, nb = b.replace(/\\/g, '/');
  compareFiles(a, root && nb.toLowerCase().startsWith(root.toLowerCase()) ? nb.slice(root.length) : b);
}
function openDiff(spec) {
  const group = activeGroup();
  const id = spec.left === 'TEXT' ? `diff:ai:${spec.path}` : `diff:${spec.left}:${spec.right}:${spec.path}`;
  const label = spec.right === 'WORKTREE' ? t('git.workingTree') : spec.right === 'INDEX' ? t('git.staged') : spec.commit || String(spec.right).slice(0, 7);
  const existing = group.tabs.find((x) => x.id === id);
  if (existing) Object.assign(existing, spec, { label }); else group.tabs.push({ id, kind: 'diff', ...spec, label });
  activate(id, false, group.id);
}
async function diffSide(ref, rel, missing, text) {
  if (ref === 'TEXT') return text ?? '';
  if (!ref || missing) return '';
  if (ref === 'WORKTREE') { const doc = docs.get(rel); if (doc) return doc.model.getValue(); try { return await nex.read(P.root, rel); } catch { return ''; } }
  return (await nex.scm.fileAt(P.root, ref, rel)).text;
}
async function renderDiff(tb, group) {
  const view = group.view;
  view.innerHTML = tb.cmp ? `<div class="gdiff"><div class="gl-bar"><strong>${esc(baseName(tb.leftPath))} ↔ ${esc(baseName(tb.rightPath))}</strong><span class="dbv-info">${esc(t('cmp.sides', { a: tb.leftPath, b: tb.rightPath }))}</span><label class="gdiff-inline"><input type="checkbox" ${tb.inline ? 'checked' : ''}> ${esc(t('git.inline'))}</label><button class="btn sm" data-gd="swap">${esc(t('cmp.swap'))}</button></div><div class="gdiff-host"></div></div>` : `<div class="gdiff"><div class="gl-bar"><strong>${esc(tb.path)}</strong><span class="dbv-info">${esc(t('git.diffSides', { a: tb.left === 'TEXT' ? t('ai.currentVersion') : tb.left === 'INDEX' ? t('git.staged') : tb.left ? (tb.left === 'HEAD' ? 'HEAD' : String(tb.left).replace(/\^$/, '').slice(0, 7) + '^') : t('git.none'), b: tb.label }))}</span><label class="gdiff-inline"><input type="checkbox" ${tb.inline ? 'checked' : ''}> ${esc(t('git.inline'))}</label>${tb.right === 'WORKTREE' ? `<button class="btn sm" data-gd="edit">${esc(t('git.editFile'))}</button>` : ''}</div><div class="gdiff-host"></div></div>`;
  let left, right;
  try { [left, right] = tb.cmp ? await Promise.all([readAny(tb.leftPath), readAny(tb.rightPath)]) : await Promise.all([diffSide(tb.left, tb.path, tb.added, tb.leftText), diffSide(tb.right, tb.path, tb.deleted, tb.rightText)]); }
  catch (err) { view.querySelector('.gdiff-host').innerHTML = `<div class="dj-error">${esc(errMsg(err))}</div>`; return; }
  if (activeTab(group) !== tb) return;
  if (group.diffEditor) { group.diffEditor.dispose(); group.diffModels?.forEach((m) => m.dispose()); }
  const lang = monaco.languages.getLanguages().find((l) => l.extensions?.includes('.' + extOf(tb.path)))?.id || 'plaintext';
  const original = monaco.editor.createModel(left, lang), modified = monaco.editor.createModel(right, lang);
  group.diffModels = [original, modified];
  group.diffEditor = monaco.editor.createDiffEditor(view.querySelector('.gdiff-host'), { readOnly: true, originalEditable: false, automaticLayout: true, renderSideBySide: !tb.inline, fontFamily: FONTS[SET.fontFamily], fontSize: SET.fontSize, minimap: { enabled: false }, scrollBeyondLastLine: false, ignoreTrimWhitespace: false });
  group.diffEditor.setModel({ original, modified });
  view.querySelector('.gdiff-inline input').onchange = (event) => { tb.inline = event.target.checked; group.diffEditor.updateOptions({ renderSideBySide: !tb.inline }); };
  const edit = view.querySelector('[data-gd="edit"]'); if (edit) edit.onclick = () => openPath(tb.path, true);
  const swap = view.querySelector('[data-gd="swap"]'); if (swap) swap.onclick = () => { [tb.leftPath, tb.rightPath] = [tb.rightPath, tb.leftPath]; tb.path = tb.rightPath; renderDiff(tb, group); renderTabs(); };
}
/* conflitos: botões em cima de cada bloco <<<<<<< ======= >>>>>>> e cores nas duas versões */
const conflictCmd = monaco.editor.registerCommand('nexcode.resolveConflict', (_accessor, uri, index, choice) => {
  const doc = [...docs.values()].find((d) => d.model.uri.toString() === uri); if (!doc) return;
  const model = doc.model, blocks = GG.conflicts(model.getValue()), block = blocks[index]; if (!block) return;
  if (choice === 'compare') { openDiff({ path: doc.rel, left: 'HEAD', right: 'WORKTREE' }); return; }
  const lines = model.getValue().split(/\r?\n/);
  const currentEnd = (block.base || block.mid) - 1;
  const current = lines.slice(block.start, currentEnd), incoming = lines.slice(block.mid, block.end - 1);
  const text = (choice === 'current' ? current : choice === 'incoming' ? incoming : current.concat(incoming)).join(model.getEOL());
  const endCol = model.getLineMaxColumn(block.end);
  model.pushEditOperations([], [{ range: new monaco.Range(block.start, 1, block.end, endCol), text }], () => null);
  if (!GG.conflicts(model.getValue()).length) toast(t('git.allResolved'), 'ok', 6000);
});
monaco.languages.registerCodeLensProvider('*', {
  provideCodeLenses(model) {
    const blocks = GG.conflicts(model.getValue());
    const lenses = blocks.flatMap((b, i) => ['current', 'incoming', 'both', 'compare'].map((choice) => ({
      range: new monaco.Range(b.start, 1, b.start, 1),
      command: { id: 'nexcode.resolveConflict', title: t('git.accept.' + choice), arguments: [model.uri.toString(), i, choice] }
    })));
    return { lenses, dispose() {} };
  },
  resolveCodeLens(_model, lens) { return lens; }
});
function decorateConflicts(editor) {
  const model = editor.getModel(); if (!model) return;
  const blocks = model.getLineCount() < 20000 ? GG.conflicts(model.getValue()) : [];
  const decos = blocks.flatMap((b) => [
    { range: new monaco.Range(b.start, 1, b.start, 1), options: { isWholeLine: true, className: 'cf-head-current' } },
    { range: new monaco.Range(b.start + 1, 1, Math.max(b.start + 1, (b.base || b.mid) - 1), 1), options: { isWholeLine: true, className: 'cf-current' } },
    { range: new monaco.Range(b.mid, 1, b.mid, 1), options: { isWholeLine: true, className: 'cf-sep' } },
    { range: new monaco.Range(b.mid + 1, 1, Math.max(b.mid + 1, b.end - 1), 1), options: { isWholeLine: true, className: 'cf-incoming' } },
    { range: new monaco.Range(b.end, 1, b.end, 1), options: { isWholeLine: true, className: 'cf-head-incoming' } }
  ]);
  editor.conflictDecos ||= editor.createDecorationsCollection();
  editor.conflictDecos.set(decos);
}

/* ================= Exportar / importar configurações =================
   Um arquivo .json com tema, fonte, idioma, atalhos, comandos personalizados e preferências.
   A pasta de projetos não vai junto (é diferente em cada computador). */
const MACHINE_KEYS = ['base', 'sw', 'ph', 'syncAuto'];
async function exportSettings() {
  const settings = Object.fromEntries(Object.entries(SET).filter(([k]) => !MACHINE_KEYS.includes(k)));
  const json = JSON.stringify({ nexcode: 'settings', version: VERSION, exportedAt: new Date().toISOString(), settings }, null, 2);
  try { const file = await nex.settingsFile.export(json); if (file) toast(t('set.exported', { f: file }), 'ok', 5000); }
  catch (err) { toast(errMsg(err), 'err'); }
}
async function importSettings() {
  let data;
  try {
    const text = await nex.settingsFile.import(); if (text == null) return;
    data = JSON.parse(text);
    if (data?.nexcode !== 'settings' || typeof data.settings !== 'object') throw new Error('x');
  } catch { toast(t('set.importInvalid'), 'err'); return; }
  if (!(await ask(t('set.importQ'), t('set.importDesc'), t('cmd.importSettings')))) return;
  // só chaves que o NEXCODE conhece e com o mesmo tipo do padrão
  const next = { ...SET };
  for (const [k, v] of Object.entries(data.settings)) {
    if (!(k in DEF) || MACHINE_KEYS.includes(k)) continue;
    if (typeof v !== typeof DEF[k] || Array.isArray(v) !== Array.isArray(DEF[k])) continue;
    next[k] = v;
  }
  await nex.store.set({ settings: next });
  toast(t('set.imported'), 'ok');
  setTimeout(() => location.reload(), 600);
}

/* ================= Mudanças fora do NEXCODE =================
   Explorador sempre atualizado; arquivo apagado por fora fecha a aba (ou fica marcado "(excluído)" se tinha
   alterações não salvas); arquivo alterado por fora recarrega se não tinha alterações; pasta do projeto
   excluída ou movida fecha o projeto e sai dos recentes. */
const refreshFilesSoon = debounce(() => { if (P && !P.gone) refreshFiles().catch(() => {}); }, 250);
const pathSep = () => (WIN ? '\\' : '/');
nex.onProjectChanged(async ({ root, paths }) => {
  if (!P || P.root !== root || P.gone) return;
  refreshFilesSoon();
  const touched = new Set(paths);
  const closed = paths.filter((p) => !docs.has(p));
  Promise.all(closed.map(async (p) => [p, (await nex.isDir(P.root + pathSep() + p.split('/').join(pathSep()))) === false])).then((r) => NexIntel.onDiskChange(r.filter(([, gone]) => !gone).map(([p]) => p), r.filter(([, gone]) => gone).map(([p]) => p))).catch(() => {});
  for (const [rel, d] of [...docs]) {
    const hit = touched.has(rel) || paths.some((p) => rel.startsWith(p + '/'));
    if (!hit) continue;
    const exists = (await nex.isDir(P.root + pathSep() + rel.split('/').join(pathSep()))) === false;
    if (!exists) {
      if (d.dirty) { if (!d.deleted) { d.deleted = true; renderTabs(); } }
      else closeTabsUnder(rel);
      continue;
    }
    if (d.deleted) { d.deleted = false; renderTabs(); }
    if (d.dirty) continue;
    let text; try { text = await nex.read(P.root, rel); } catch { continue; }
    if (text === d.model.getValue() || d.dirty) continue;
    // recarrega mantendo o desfazer (Ctrl+Z) e a posição do cursor
    d.model.pushEditOperations([], [{ range: d.model.getFullModelRange(), text }], () => null);
    d.saved = d.model.getAlternativeVersionId(); d.dirty = false; renderTabs();
  }
});
nex.onProjectGone(async (root) => {
  if (!P || P.root !== root) return;
  const name = P.name;
  recent = recent.filter((x) => x !== root);
  delete pstate[root];
  store.lastProject = null;
  nex.store.set({ recent, lastProject: null, projects: pstate });
  const dirty = [...docs.values()].filter((d) => d.dirty);
  if (dirty.length && !(await ask(t('proj.goneT', { n: name }), t('proj.goneDirty', { n: dirty.length }), t('proj.close')))) {
    // mantém aberto para copiar o texto; nada mais é gravado nessa pasta
    P.gone = true; for (const d of docs.values()) d.deleted = true; renderTabs();
    return;
  }
  for (const d of docs.values()) { d.dirty = false; clearTimeout(d.timer); }
  nex.unwatchProject();
  await closeProjectQuiet(); P = null; document.title = 'NEXCODE';
  hidePanelSilent(); renderTree(); renderStatus(); activate(firstGroup.activeId, false, firstGroup.id); buildMenus(); if (sideView === 'scm') refreshScm();
  if (!allTabs().length) openSpecial('welcome');
  toast(t('proj.gone', { n: name }), 'info', 7000);
});

/* ================= NEX IA ================= */
function askAi(prompt, options) {
  showSide('ai');
  if (!NexAI.hasKey()) { NexAI.render(); return; }
  if (NexAI.isBusy()) { toast(t('ai.busy'), 'info'); return; }
  NexAI.send(prompt, options);
}
function aiEditorContext() {
  const tb = focusedTab(); if (!tb || tb.kind !== 'file' || !P) return null;
  const ed = currentEditor(), model = ed.getModel(); if (!model) return null;
  const sel = ed.getSelection(), pos = ed.getPosition();
  const selection = sel && !sel.isEmpty() ? model.getValueInRange(sel) : '';
  return { file: tb.p, line: pos?.lineNumber || 1, selection: selection.slice(0, 40000), selStart: sel?.startLineNumber, selEnd: sel?.endLineNumber, text: model.getValueLength() < 60000 ? model.getValue() : null };
}
/* entender o código (JS/TS e Python) */
NexIntel.init({
  monaco, nex, t, toast,
  project: () => (P && !P.gone ? P : null),
  isOpen: (rel) => docs.has(rel),
  openAt: (rel, line, col) => openPath(rel, true, null, true).then(() => { const ed = currentEditor(); if (!ed) return; ed.setSelection(new monaco.Range(line, col, line, col)); ed.revealLineInCenter(line); ed.focus(); }),
  changedOnDisk: () => { if (sideView === 'scm') refreshScm(); }
});
nex.onPyStatus((st) => NexIntel.onPyStatus(st));
NexAI.init({
  nex, t, toast, errMsg,
  container: () => $('#aiView'),
  settings: () => SET,
  setSetting: (k, v) => { SET[k] = v; saveSettings(); },
  platform: () => (WIN ? 'Windows' : info.platform || 'Linux'),
  project: () => (P && !P.gone ? { root: P.root, name: P.name, files: P.files, config: P.config, isDjango: isDjango() } : null),
  editorContext: aiEditorContext,
  cleanPath: (p) => { const rel = String(p || '').replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, ''); return !rel || rel.split('/').includes('..') ? null : rel; },
  fileExists: (rel) => P.files.some((f) => f.p === rel && !f.dir),
  readText: async (rel) => { const d = docs.get(rel); return d ? d.model.getValue() : nex.read(P.root, rel); },
  writeText: async (rel, text, exists) => {
    const d = docs.get(rel);
    if (exists) { const before = d ? d.model.getValue() : await nex.read(P.root, rel).catch(() => null); if (before != null) await nex.history.add(P.root, rel, before, 'ai').catch(() => {}); }
    if (d) { d.model.pushEditOperations([], [{ range: d.model.getFullModelRange(), text }], () => null); await save(rel); }
    else { await nex.write(P.root, rel, text); if (!exists) await refreshFiles(); }
    await openPath(rel, true);
  },
  search: (q) => nex.searchText(P.root, q),
  problems: () => [
    ...terminalProblems.map((x) => `[terminal] ${x.err.type}: ${x.err.message}${x.rel ? ` (${x.rel}${x.err.line ? ':' + x.err.line : ''})` : ''}`),
    ...monaco.editor.getModelMarkers({}).filter((m) => m.severity >= monaco.MarkerSeverity.Warning).slice(0, 60).map((m) => `[editor] ${relOfModel(m.resource)}:${m.startLineNumber}: ${m.message}`)
  ],
  openFile: (rel, line) => openPath(rel, true, line).catch((err) => toast(errMsg(err), 'err')),
  showDiff: (rel, before, after) => openDiff({ path: rel, left: 'TEXT', right: 'TEXT', leftText: before, rightText: after, commit: t('ai.proposal') }),
  openUrl: (url) => nex.openUrl(url, SET.browser).catch(() => {}),
  copy: (text) => nex.clipboard.writeText(text),
  insert: (text) => { const ed = currentEditor(); if (!ed?.getModel() || focusedTab()?.kind !== 'file') { toast(t('ai.noEditor'), 'info'); return; } ed.executeEdits('nexia', [{ range: ed.getSelection(), text, forceMoveMarkers: true }]); ed.focus(); },
  log: (text) => logOutput('nexia', text)
});
function relOfModel(uri) { for (const [rel, d] of docs) if (d.model.uri.toString() === uri.toString()) return rel; return uri.path.split('/').pop(); }
/* extensões do NEXCODE: o que cada uma faz quando está instalada no projeto */
NexExts.init({
  monaco, nex, t, toast, esc, errMsg, win: WIN,
  lang: () => SET.lang || 'pt',
  project: () => (P && !P.gone ? P : null),
  isOn: (id) => !!(P && !P.gone && (P.config?.extensoes || []).includes(id)),
  docs: () => docs,
  openFile: (rel, line) => openPath(rel, true, line).catch((err) => toast(errMsg(err), 'err')),
  currentRel: () => { const tb = focusedTab(); return tb?.kind === 'file' && !isLoose(tb.p) ? tb.p : null; },
  fileExists: (rel) => !!P?.files.some((f) => f.p === rel && !f.dir),
  runTerminal: async (cmd) => { if (!P) return; const tm = await newTerminal(); showPanel(); selectPanel('terminal'); logOutput('runtime', t('out.running', { c: cmd }) + '\n'); if (tm.mode === 'pipe') tm.xt.write(cmd + '\r\n'); nex.term.write(tm.id, cmd + '\r'); tm.xt.focus(); },
  prompt: (title) => askText(title),
  ask,
  uniqueName: (base, ext) => { let n = `${base}.${ext}`, i = 2; while (P.files.some((f) => f.p === n)) n = `${base}-${i++}.${ext}`; return n; },
  refreshFiles,
  replaceAll: (model, text, who) => { model.pushEditOperations([], [{ range: model.getFullModelRange(), text }], () => null); toast(t('nx.fixed', { w: who }), 'ok'); },
  aiAsk: (text) => { showSide('ai'); setTimeout(() => NexAI.send(text), 50); },
  aiReady: () => NexAI.hasKey(),
  isDjango, venvPy: () => (P?.venv ? (WIN ? '.venv\\Scripts\\python.exe' : '.venv/bin/python') : 'python'),
  lineDiff: (a, b) => NexAI.lineDiff(a, b),
  icon: (p) => fileIcon(p),
  copy: (text) => nex.clipboard.writeText(text),
  search: (q) => nex.searchText(P.root, q),
  showDiff: (rel, before, after) => openDiff({ path: rel, left: 'TEXT', right: 'TEXT', leftText: before, rightText: after, commit: 'HEAD' }),
  rerenderIcons: () => { renderTree(); renderTabs(); },
  openNexTab: (view, title) => {
    const group = activeGroup(), id = 'nx:' + view;
    for (const g of groups.values()) { const tb = g.tabs.find((x) => x.id === id); if (tb) { tb.title = title; activate(id, false, g.id); return; } }
    group.tabs.push({ id, kind: 'nexext', view, title }); activate(id, false, group.id);
  }
});
NexExts.refresh();
$('#aiView').addEventListener('click', (e) => NexAI.onClick(e));
$('#aiView').addEventListener('change', (e) => NexAI.onChange(e));
$('#aiView').addEventListener('keydown', (e) => NexAI.onKey(e));
$('#aiView').addEventListener('input', (e) => NexAI.onInput(e));
$('#stAi').style.cursor = 'pointer';
$('#stAi').addEventListener('click', () => showSide('ai'));

/* ================= Atualização automática ================= */

/* ---------- Atualizações: janela com progresso e aviso na barra de status ---------- */
let updState = { state: 'idle' };
function renderUpdate() {
  const s = updState, st = $('#stUpd');
  st.hidden = !/^(downloading|ready)$/.test(s.state);
  st.textContent = s.state === 'downloading' ? `⬇ ${t('upd.barDownloading', { p: s.percent || 0 })}` : s.state === 'ready' ? `⟳ ${t('upd.barReady')}` : '';
  st.classList.toggle('ready', s.state === 'ready');
  if ($('#updDlg').hidden) return;
  const msg = { checking: t('upd.checking'), none: t('upd.none', { v: s.current }), downloading: t('upd.downloading', { v: s.version }), ready: t('upd.ready', { v: s.version }), error: t('upd.error', { e: s.message || '' }), dev: t('upd.dev'), idle: t('upd.checking') }[s.state] || '';
  $('#updCur').textContent = t('upd.current', { v: s.current || VERSION });
  $('#updMsg').textContent = msg; $('#updMsg').className = 'upd-msg ' + s.state;
  if (s.state === 'none') {
    const loc = { pt: 'pt-BR', en: 'en-US', es: 'es-ES' }[SET.lang] || 'pt-BR';
    const date = s.latestDate ? new Date(s.latestDate).toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    const when = s.checkedAt ? new Date(s.checkedAt).toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' }) : '';
    $('#updMsg').textContent = msg + '\n' + (s.latest ? t('upd.latestInfo', { v: s.latest, d: date }) + ' ' : '') + (when ? t('upd.checkedAt', { h: when }) : '') + '\n' + t('upd.noneHint');
  }
  $('#updBar').hidden = s.state !== 'downloading';
  $('#updBar i').style.width = (s.percent || 0) + '%';
  $('#updPct').textContent = s.state === 'ready' ? t('upd.readyDesc') : s.state === 'downloading' ? `${s.percent || 0}%${s.speed ? ` · ${s.speed >= 1024 ? (s.speed / 1024).toFixed(1).replace('.', ',') + ' MB/s' : s.speed + ' KB/s'}` : ''}` : '';
  $('#updNotes').hidden = !s.notes || !/^(downloading|ready)$/.test(s.state); $('#updNotes').textContent = s.notes || '';
  $('#updInstall').hidden = s.state !== 'ready'; $('#updRetry').hidden = !/^(error|none)$/.test(s.state);
  $('#updRetry').textContent = s.state === 'none' ? t('upd.checkAgain') : t('upd.retry');
  $('#updWeb').hidden = s.state !== 'error'; $('#updClose').textContent = s.state === 'ready' ? t('upd.laterBtn') : s.state === 'downloading' ? t('upd.background') : t('img.close');
}
async function checkUpdates(manual) {
  if (manual) { $('#updDlg').hidden = false; }
  try { updState = await nex.update.check(); } catch (err) { updState = { state: 'error', message: errMsg(err), current: VERSION }; }
  renderUpdate();
}
async function installUpdate() {
  await saveAll(); saveProjectState(true);
  $('#updMsg').textContent = t('upd.installing'); $('#updInstall').disabled = true;
  nex.update.install();
}
nex.update.onStatus((s) => {
  const was = updState.state; updState = s; renderUpdate();
  if (s.state === 'ready' && was !== 'ready') { logOutput('app', t('upd.ready', { v: s.version }) + '\n'); if ($('#updDlg').hidden) toast(t('upd.readyToast', { v: s.version }), 'ok'); }
  if (s.state === 'error') logOutput('app', t('upd.error', { e: s.message }) + '\n');
});
nex.update.state().then((s) => { updState = s; renderUpdate(); }).catch(() => {});
$('#stUpd').addEventListener('click', () => { $('#updDlg').hidden = false; renderUpdate(); });
$('#updClose').addEventListener('click', () => { $('#updDlg').hidden = true; });
$('#updX').addEventListener('click', () => { $('#updDlg').hidden = true; });
$('#updRetry').addEventListener('click', () => checkUpdates(true));
$('#updWeb').addEventListener('click', () => nex.update.releases());
$('#updInstall').addEventListener('click', installUpdate);
$('#updDlg').addEventListener('keydown', (e) => { if (e.key === 'Escape') $('#updDlg').hidden = true; });

/* ================= Início ================= */
/* extensões do VS Code instaladas: carregam antes do tema (o tema escolhido pode vir de uma delas) */
NexVsx.init({ monaco, nex, t, toast, onIcons: () => { renderTree(); renderTabs(); } });
// só espera as extensões do VS Code quando o tema ou os ícones em uso vêm delas; senão carregam em segundo plano
const vsxNeeded = /^vsx-/.test(SET.theme) || !!SET.iconTheme;
const vsxLoading = NexVsx.loadAll().catch(() => []);
if (vsxNeeded) {
  await vsxLoading;
  if (/^vsx-/.test(SET.theme)) { const o = await NexVsx.themeObject(SET.theme).catch(() => null); if (o) T[o.id] = o; else SET.theme = 'nexcode'; }
  if (SET.iconTheme) await useIconTheme(SET.iconTheme);
}
// arquivos abertos antes de as extensões carregarem: ganham a linguagem certa (ex.: .prisma) quando elas chegam
vsxLoading.then(() => {
  const langs = monaco.languages.getLanguages();
  for (const [rel, d] of docs) {
    if (d.model.getLanguageId() !== 'plaintext') continue;
    const name = baseName(rel).toLowerCase(), l = langs.find((x) => (x.filenames || []).some((f) => f.toLowerCase() === name) || (x.extensions || []).some((e) => name.endsWith(e.toLowerCase())));
    if (l) monaco.editor.setModelLanguage(d.model, l.id);
  }
});
applyLayout(); applyTheme(SET.theme); buildKeymap(); buildMenus();
document.body.classList.add('nopanel');
renderTree(); renderExtList(); renderStatus();
let opened = false;
/* "Abrir com NEXCODE" (botão direito no Explorador) ou arrastar para o atalho: pasta vira projeto; arquivo abre com a pasta dele */
async function openLooseFiles() {
  const picked = await nex.loose.pick().catch((err) => { toast(errMsg(err), 'err'); return []; });
  for (const p of picked) {
    const root = P?.root;
    if (root && p.toLowerCase().startsWith(root.toLowerCase() + (WIN ? '\\' : '/'))) await openPath(p.slice(root.length + 1).replace(/\\/g, '/'), true, null, true);
    else await openPath(p, true, null, true);
  }
}
let looseTimer = 0;
function rememberLoose() { clearTimeout(looseTimer); looseTimer = setTimeout(() => { const list = [...new Set(allTabs().map((tb) => tb.p).filter(isLoose))]; store.looseFiles = [...new Set([...(store.looseFiles || []).filter((x) => !list.includes(x)), ...list])].slice(-12); nex.loose.remember(list); }, 300); }
async function openFromSystem(target) {
  const isDir = await nex.isDir(target);
  if (isDir == null) return false;
  if (isDir) return openProject(target);
  const within = (root) => root && (target.toLowerCase().startsWith(root.toLowerCase() + '\\') || target.startsWith(root + '/'));
  if (within(P?.root)) { await openPath(target.slice(P.root.length + 1).replace(/\\/g, '/'), true, null, true); return true; }
  // arquivo de fora do projeto: abre só o arquivo, sem abrir a pasta dele como projeto
  await openPath(target, true, null, true);
  return true;
}
nex.onOpenPath((target) => openFromSystem(target).catch((err) => toast(errMsg(err), 'err')));
if (info.openPath) opened = await openFromSystem(info.openPath);
// primeira vez que a versão instalada (.exe) abre: começa limpa, na tela de boas-vindas, sem reabrir projetos de testes antigos
// (também logo depois de instalar uma versão nova ou atualizar: nada de reabrir o projeto anterior)
const firstInstalledRun = info.packaged && (store.installedVersion !== VERSION || info.launchedByInstaller);
if (firstInstalledRun) nex.store.set({ installedRun: true, installedVersion: VERSION, lastProject: null });
if (store.lastProject && !(await nex.exists(store.lastProject))) {
  recent = recent.filter((x) => x !== store.lastProject); nex.store.set({ recent, lastProject: null }); store.lastProject = null;
}
if (!opened && !firstInstalledRun && SET.reopenLast && store.lastProject) opened = await openProject(store.lastProject);
// arquivos avulsos que estavam abertos
if (!firstInstalledRun && SET.reopenLast) for (const p of store.looseFiles || []) if (await nex.exists(p)) await openPath(p, true).catch(() => {});
setTimeout(() => checkRecovery({ loose: true }), 900);
// versão nova (atualização instalada): abre a aba de boas-vindas com as novidades, mesmo com um projeto aberto
// e mesmo se "mostrar ao abrir" estiver desligado. Depois disso só volta a abrir na próxima versão.
performance.mark('nex:project');
const newVersion = store.seenVersion !== VERSION;
if (newVersion) {
  // atualizou: abre o Bem-vindo (na frente) e a aba de Novidades junto, ao lado
  const busy = allTabs().some((tb) => tb.kind === 'file');
  openSpecial('welcome', undefined, busy);
  if (store.seenVersion && SET.showNews !== false) openSpecial('news', undefined, true);
  nex.store.set({ seenVersion: VERSION });
}
else if (SET.showWelcome && !opened) openSpecial('welcome');
if (store.syncGist && SET.syncAuto) setTimeout(() => syncPull(false), 4000);
// primeira vez no NEXCODE: um tour rápido mostrando onde fica cada coisa
if (!store.tourDone && !opened && !recent.length && (!store.seenVersion || !newVersion)) setTimeout(() => { if (!P && tourStep < 0) startTour(); }, 1400);
else if (!allTabs().length) activate(null);
document.getElementById('boot')?.remove();
window.__nex = { runCmd, notesSt, renderNotesAll, openNotesBoard, gh: () => ghAcc, refreshGh, openGhRepos, ghr, live, liveJoin, liveOpen, updTest: (s) => { updState = s; $("#updDlg").hidden = false; renderUpdate(); }, openPath, openProject, run, useExtTheme, useIconTheme, tabs: () => allTabs(), groups: () => [...groups.values()], layout: () => editorLayout.serialize(editorLayoutTree), activeId: () => activeGroup().activeId, previewId: () => activeGroup().previewId, ed: currentEditor(), terms, openPal, openSpecial, newTerminal, sel: () => sel, setSetting, P: () => P, showSide, openSitePreview };
})().catch((err) => { document.body.innerHTML = `<pre style="color:#EF4444;padding:20px;white-space:pre-wrap">NEXCODE:\n${String((err && err.stack) || err)}</pre>`; });
