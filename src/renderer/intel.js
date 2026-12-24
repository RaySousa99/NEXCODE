/* NEXCODE — "entender o código": ir para definição (F12), ver referências (Shift+F12),
   renomear em todo o projeto (F2) e autocompletar com contexto.
   - JavaScript/TypeScript: o analisador do Monaco, com todos os arquivos JS/TS do projeto carregados
     (assim as importações entre arquivos funcionam).
   - Python: Jedi, rodando no processo principal (pyintel). */
(function (root) {
  'use strict';
  const JS_EXT = /\.(m?js|cjs|jsx|ts|tsx|mts|cts)$/i;
  // o Monaco avisa de vazamento acima de 200 ouvintes no mesmo evento (um por arquivo): projetos enormes analisam os 150 arquivos mais perto da raiz
  const MAX_FILES = 150, MAX_SIZE = 512 * 1024;

  let A = null;                 // api do app: { monaco, nex, project(), isOpen(rel), openAt(rel, line, col), refresh(), toast, t }
  const bg = new Map();         // rel -> { model, sub } (arquivos JS/TS do projeto que não estão abertos em abas)
  let loadToken = 0, suppress = false;
  const writeTimers = new Map();

  /* caminhos: uri do Monaco <-> caminho relativo do projeto */
  const norm = (p) => String(p).replace(/\\/g, '/').replace(/^\/([A-Za-z]:)/, '$1');
  const isWin = () => /^[A-Za-z]:/.test(A.project()?.root || '');
  function relOf(uriOrPath) {
    const P = A.project(); if (!P) return null;
    const full = norm(typeof uriOrPath === 'string' ? uriOrPath : uriOrPath.path);
    const r = norm(P.root).replace(/\/+$/, '');
    const a = isWin() ? full.toLowerCase() : full, b = isWin() ? r.toLowerCase() : r;
    return a.startsWith(b + '/') ? full.slice(r.length + 1) : null;
  }
  const uriOf = (abs) => A.monaco.Uri.file(norm(abs));
  const uriOfRel = (rel) => uriOf(A.project().root.replace(/\\/g, '/') + '/' + rel);
  const absOfRel = (rel) => { const P = A.project(); return P.root + (isWin() ? '\\' : '/') + rel.replace(/\//g, isWin() ? '\\' : '/'); };

  function init(api) {
    A = api;
    const { monaco } = A;
    const ts = monaco.languages.typescript;
    const opts = {
      allowJs: true, checkJs: false, allowNonTsExtensions: true, esModuleInterop: true, allowSyntheticDefaultImports: true,
      target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.NodeJs, jsx: ts.JsxEmit.Preserve
    };
    for (const d of [ts.javascriptDefaults, ts.typescriptDefaults]) { d.setCompilerOptions({ ...d.getCompilerOptions(), ...opts }); d.setEagerModelSync(true); }

    // abrir definição/referência de outro arquivo numa aba do NEXCODE
    monaco.editor.registerEditorOpener({
      openCodeEditor(_source, resource, sel) {
        const rel = relOf(resource);
        const line = sel ? (sel.startLineNumber || sel.lineNumber || 1) : 1, col = sel ? (sel.startColumn || sel.column || 1) : 1;
        if (rel) { A.openAt(rel, line, col); return true; }
        A.toast(A.t('intel.external', { f: norm(resource.path).split('/').slice(-3).join('/'), l: line }), 'info');
        return true;
      }
    });
    registerPython();
  }

  /* ---------- JS/TS: modelos dos arquivos do projeto ---------- */
  async function loadProject() {
    reset();
    const P = A.project(); if (!P) return;
    const token = ++loadToken;
    const depth = (p) => p.split('/').length;
    const files = P.files.filter((f) => !f.dir && JS_EXT.test(f.p) && !(f.size > MAX_SIZE)).sort((a, b) => depth(a.p) - depth(b.p)).slice(0, MAX_FILES);
    for (let i = 0; i < files.length; i += 24) {
      const batch = files.slice(i, i + 24);
      const texts = await Promise.all(batch.map((f) => A.nex.read(P.root, f.p).catch(() => null)));
      if (token !== loadToken) return;
      batch.forEach((f, k) => { if (texts[k] != null && texts[k].length <= MAX_SIZE) adopt(f.p, texts[k]); });
    }
  }
  function adopt(rel, text, model) {
    if (!JS_EXT.test(rel) || A.isOpen(rel) || bg.has(rel)) return;
    const uri = uriOfRel(rel);
    model = model || A.monaco.editor.getModel(uri) || A.monaco.editor.createModel(text, undefined, uri);
    // mudança num arquivo fechado (ex.: renomear em todo o projeto): grava no disco
    const sub = model.onDidChangeContent(() => { if (!suppress && !A.isOpen(rel)) scheduleWrite(rel, model); });
    bg.set(rel, { model, sub });
  }
  function scheduleWrite(rel, model) {
    clearTimeout(writeTimers.get(rel));
    writeTimers.set(rel, setTimeout(async () => {
      writeTimers.delete(rel);
      const P = A.project(); if (!P || model.isDisposed()) return;
      try { await A.nex.write(P.root, rel, model.getValue()); A.changedOnDisk([rel]); } catch (err) { A.toast(String(err.message || err), 'err'); }
    }, 250));
  }
  /* a aba do arquivo foi fechada: o modelo volta a ser só de análise */
  function release(rel, model) {
    if (!JS_EXT.test(rel) || !A.project()) return false;
    const was = bg.get(rel); if (was) { was.sub.dispose(); bg.delete(rel); }
    adopt(rel, null, model);
    return true;
  }
  /* a aba vai abrir este arquivo: o NEXCODE assume o modelo */
  function claim(rel) { const b = bg.get(rel); if (!b) return; b.sub.dispose(); bg.delete(rel); }
  /* mudanças feitas fora do NEXCODE */
  async function onDiskChange(paths, deleted) {
    const P = A.project(); if (!P) return;
    for (const rel of deleted || []) { const b = bg.get(rel); if (b) { b.sub.dispose(); b.model.dispose(); bg.delete(rel); } }
    for (const rel of paths || []) {
      if (!JS_EXT.test(rel) || A.isOpen(rel) || writeTimers.has(rel)) continue;
      const text = await A.nex.read(P.root, rel).catch(() => null);
      if (text == null) continue;
      const b = bg.get(rel);
      if (!b) { adopt(rel, text); continue; }
      if (b.model.getValue() !== text) { suppress = true; try { b.model.setValue(text); } finally { suppress = false; } }
    }
  }
  function reset() {
    loadToken++;
    for (const t of writeTimers.values()) clearTimeout(t); writeTimers.clear();
    for (const [, b] of bg) { b.sub.dispose(); if (!b.model.isDisposed()) b.model.dispose(); }
    bg.clear();
  }

  /* ---------- Python (Jedi) ---------- */
  const pyStatus = { state: 'idle' };
  let warned = '';
  function onPyStatus(st) {
    Object.assign(pyStatus, st);
    if (st.state === 'installing') A.toast(A.t('intel.pyInstalling'), 'info');
    else if (st.state === 'ready' && warned === 'installing') A.toast(A.t('intel.pyReady'), 'info');
    else if (['nopython', 'installfail', 'error'].includes(st.state) && warned !== st.state) A.toast(A.t('intel.py.' + st.state), st.state === 'nopython' ? 'info' : 'err');
    warned = st.state;
  }
  async function py(model, pos, op, extra = {}) {
    const P = A.project(); if (!P) return null;
    const rel = relOf(model.uri);
    try {
      return await A.nex.pyIntel(P.root, { op, path: rel ? absOfRel(rel) : norm(model.uri.path), source: model.getValue(), line: pos.lineNumber, column: pos.column - 1, ...extra });
    } catch (err) {
      if (op === 'rename') throw err;
      return null;
    }
  }
  async function modelFor(path) {
    const uri = uriOf(path);
    const have = A.monaco.editor.getModel(uri); if (have) return have;
    const rel = relOf(uri);
    const text = rel ? await A.nex.read(A.project().root, rel).catch(() => null) : await A.nex.readExternal(path).catch(() => null);
    if (text == null) return null;
    return A.monaco.editor.getModel(uri) || A.monaco.editor.createModel(text, 'python', uri);
  }
  async function locations(list) {
    const out = [];
    for (const d of list || []) {
      if (!d.path) continue;
      if (!(await modelFor(d.path))) continue;
      out.push({ uri: uriOf(d.path), range: new A.monaco.Range(d.line, d.column + 1, d.line, d.column + 1 + (d.name || '').length) });
    }
    return out;
  }
  const KIND = (k) => { const K = A.monaco.languages.CompletionItemKind; return { module: K.Module, class: K.Class, instance: K.Variable, function: K.Function, param: K.Variable, path: K.File, keyword: K.Keyword, property: K.Property, statement: K.Variable }[k] ?? K.Text; };
  function registerPython() {
    const { monaco } = A;
    monaco.languages.registerCompletionItemProvider('python', {
      triggerCharacters: ['.'],
      async provideCompletionItems(model, pos) {
        const items = await py(model, pos, 'complete');
        if (!items) return { suggestions: [] };
        const w = model.getWordUntilPosition(pos);
        const range = new monaco.Range(pos.lineNumber, w.startColumn, pos.lineNumber, w.endColumn);
        return { suggestions: items.map((c, i) => ({ label: c.name, kind: KIND(c.type), insertText: c.name, range, detail: c.description, sortText: String(i).padStart(4, '0') })) };
      }
    });
    monaco.languages.registerDefinitionProvider('python', { async provideDefinition(model, pos) { return locations(await py(model, pos, 'goto')); } });
    monaco.languages.registerReferenceProvider('python', { async provideReferences(model, pos) { return locations(await py(model, pos, 'refs')); } });
    monaco.languages.registerHoverProvider('python', {
      async provideHover(model, pos) {
        const h = await py(model, pos, 'hover');
        if (!h || (!h.signature && !h.doc && !h.full)) return null;
        const parts = [];
        if (h.signature || h.full) parts.push({ value: '```python\n' + (h.signature || h.full) + '\n```' });
        if (h.doc) parts.push({ value: h.doc.replace(/</g, '&lt;') });
        return { contents: parts };
      }
    });
    monaco.languages.registerRenameProvider('python', {
      async provideRenameEdits(model, pos, newName) {
        if (!/^[A-Za-z_]\w*$/.test(newName)) return { edits: [], rejectReason: A.t('intel.badName') };
        let changes;
        try { changes = await py(model, pos, 'rename', { newName }); } catch (err) { return { edits: [], rejectReason: A.t('intel.renameFail', { e: String(err.message || err).replace(/^\w+Error: /, '') }) }; }
        const edits = [], onDisk = [];
        for (const [file, code] of Object.entries(changes || {})) {
          const rel = relOf(uriOf(file)); if (!rel) continue;
          const m = A.monaco.editor.getModel(uriOfRel(rel));
          if (m && A.isOpen(rel)) edits.push({ resource: m.uri, versionId: undefined, textEdit: { range: m.getFullModelRange(), text: code } });
          else { const root = A.project().root; const before = await A.nex.read(root, rel).catch(() => null); if (before != null) await A.nex.history?.add(root, rel, before, 'rename').catch(() => {}); await A.nex.write(root, rel, code); onDisk.push(rel); }
        }
        if (onDisk.length) A.changedOnDisk(onDisk);
        A.toast(A.t('intel.renamed', { n: edits.length + onDisk.length }), 'info');
        return { edits };
      },
      async resolveRenameLocation(model, pos) {
        const w = model.getWordAtPosition(pos);
        if (!w) return { range: new monaco.Range(pos.lineNumber, pos.column, pos.lineNumber, pos.column), text: '', rejectReason: A.t('intel.noSymbol') };
        return { range: new monaco.Range(pos.lineNumber, w.startColumn, pos.lineNumber, w.endColumn), text: w.word };
      }
    });
  }

  const api = { init, loadProject, release, claim, onDiskChange, reset, onPyStatus, relOf, stats: () => ({ jsModels: bg.size, py: { ...pyStatus } }) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NexIntel = api;
})(typeof window !== 'undefined' ? window : globalThis);
