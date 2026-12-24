/* NEXCODE — o que cada extensão do NEXCODE faz quando está instalada no projeto.
   Tudo roda no próprio editor (Prettier, ESLint) ou chama as ferramentas da linguagem (Ruff, gofmt, cargo…). */
(function (root) {
  'use strict';
  let A = null;
  const tr = (pt, en, es) => ({ pt, en, es }[A?.lang?.() || 'pt'] ?? pt);
  const on = (id) => !!A?.isOn(id);
  const active = new Map();   // id da extensão -> [disposables]
  const timers = new Map();
  const warned = new Set();
  const nodeBase = () => new URL('../../node_modules/', location.href).href;
  const relOf = (model) => { for (const [rel, d] of A.docs()) if (d.model === model) return rel; return null; };
  const isLooseRel = (rel) => /^([a-z]:[\\/]|\/)/i.test(rel || '');
  const extOf = (rel) => (String(rel).split('.').pop() || '').toLowerCase();
  const fullPath = (rel) => (A.project().root + '/' + rel).replace(/\\/g, '/');
  const dirOf = (rel) => (rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : '');
  const sev = () => A.monaco.MarkerSeverity;

  function debounce(key, ms, fn) { clearTimeout(timers.get(key)); timers.set(key, setTimeout(fn, ms)); }
  function amd(paths, names) {
    const req = root.require;
    req.config({ paths });
    return new Promise((res, rej) => req(names, (...mods) => res(mods), rej));
  }
  /* programa da linguagem não instalado: avisa uma vez só */
  function missing(tool, site) {
    if (warned.has(tool)) return;
    warned.add(tool);
    A.toast(tr(`Não encontrei o programa "${tool}" neste computador. Instale (${site}) e reabra o NEXCODE para a extensão funcionar.`, `Could not find "${tool}" on this computer. Install it (${site}) and reopen NEXCODE.`, `No encontré "${tool}" en esta computadora. Instálalo (${site}) y reabre NEXCODE.`), 'info', 7000);
  }
  async function tool(name, args, opts = {}) {
    const r = await A.nex.ext.run(name, args, { cwd: A.project()?.root, ...opts });
    return r;
  }
  function markers(model, owner, list) { if (!model.isDisposed()) A.monaco.editor.setModelMarkers(model, owner, list); }
  function clearOwner(owner) { for (const [, d] of A.docs()) markers(d.model, owner, []); }

  /* ===================== Prettier ===================== */
  const PRETTIER_LANG = { javascript: ['babel', ['babel', 'estree']], typescript: ['typescript', ['typescript', 'estree']], css: ['css', ['postcss']], scss: ['scss', ['postcss']], less: ['less', ['postcss']], json: ['json', ['babel', 'estree']], html: ['html', ['html', 'babel', 'estree', 'postcss']], markdown: ['markdown', ['markdown']], yaml: ['yaml', ['yaml']] };
  let prettierP = null;
  function prettier() {
    if (prettierP) return prettierP;
    const b = nodeBase() + 'prettier/';
    const plugs = ['babel', 'estree', 'typescript', 'postcss', 'html', 'markdown', 'yaml'];
    prettierP = amd({ 'nx-prettier': b + 'standalone', ...Object.fromEntries(plugs.map((p) => ['nx-pp-' + p, b + 'plugins/' + p])) }, ['nx-prettier', ...plugs.map((p) => 'nx-pp-' + p)])
      .then(([core, ...mods]) => ({ core, plugins: Object.fromEntries(plugs.map((p, i) => [p, mods[i]])) }));
    return prettierP;
  }
  async function prettierOptions() {
    for (const f of ['.prettierrc', '.prettierrc.json']) {
      try { const txt = await A.nex.read(A.project().root, f); return JSON.parse(txt); } catch {}
    }
    try { const pkg = JSON.parse(await A.nex.read(A.project().root, 'package.json')); if (pkg.prettier && typeof pkg.prettier === 'object') return pkg.prettier; } catch {}
    return {};
  }
  async function formatPrettier(model) {
    const lang = model.getLanguageId(), cfg = PRETTIER_LANG[lang]; if (!cfg) return null;
    const { core, plugins } = await prettier();
    const opts = { tabWidth: model.getOptions().tabSize, useTabs: !model.getOptions().insertSpaces, ...(await prettierOptions()) };
    const rel = relOf(model) || '';
    const parser = /\.(jsx|tsx)$/i.test(rel) && lang === 'typescript' ? 'typescript' : cfg[0];
    return core.format(model.getValue(), { ...opts, parser, filepath: rel.split('/').pop(), plugins: cfg[1].map((p) => plugins[p]) });
  }

  /* ===================== ESLint ===================== */
  // as regras ficam no processo principal (src/main/eslintrun.js); aqui só a lista para os testes
  const ESLINT_RULES = 'constructor-super for-direction getter-return no-async-promise-executor no-case-declarations no-class-assign no-compare-neg-zero no-cond-assign no-const-assign no-constant-binary-expression no-constant-condition no-control-regex no-debugger no-delete-var no-dupe-args no-dupe-class-members no-dupe-else-if no-dupe-keys no-duplicate-case no-empty no-empty-character-class no-empty-pattern no-empty-static-block no-ex-assign no-extra-boolean-cast no-fallthrough no-func-assign no-global-assign no-import-assign no-invalid-regexp no-irregular-whitespace no-loss-of-precision no-misleading-character-class no-new-native-nonconstructor no-nonoctal-decimal-escape no-obj-calls no-octal no-prototype-builtins no-redeclare no-regex-spaces no-self-assign no-setter-return no-shadow-restricted-names no-sparse-arrays no-this-before-super no-undef no-unexpected-multiline no-unreachable no-unsafe-finally no-unsafe-negation no-unsafe-optional-chaining no-unused-labels no-unused-private-class-members no-unused-vars no-useless-assignment no-useless-backreference no-useless-catch no-useless-escape no-with preserve-caught-error require-yield use-isnan valid-typeof'.split(' ');
  const eslintable = (rel, model) => model.getLanguageId() === 'javascript' && /\.(js|mjs|cjs|jsx)$/i.test(rel);
  const eslintLast = new WeakMap();
  /* O ESLint roda no processo principal (Node): ele gera código ao validar as regras,
     o que a política de segurança da janela não permite. */
  async function lintEslint(model, rel) {
    if (!on('eslint') || !eslintable(rel, model)) return;
    const version = model.getVersionId();
    let msgs;
    try { msgs = await A.nex.ext.eslint(model.getValue(), rel); } catch (err) { msgs = []; console.warn('ESLint', err); }
    if (model.isDisposed() || model.getVersionId() !== version) return;
    eslintLast.set(model, { version, msgs });
    markers(model, 'eslint', msgs.map((m) => ({ severity: m.severity === 2 ? sev().Error : sev().Warning, message: m.message, source: 'ESLint', code: m.ruleId || '', startLineNumber: m.line || 1, startColumn: m.column || 1, endLineNumber: m.endLine || m.line || 1, endColumn: m.endColumn || (m.column || 1) + 1 })));
  }

  /* ===================== Ruff (Python) ===================== */
  async function ruff(args, input, rel) {
    const r = await tool('ruff', [...args, '--stdin-filename', rel, '-'], { input, timeout: 300000 });
    if (r.missing) { missing('python', 'python.org'); return null; }
    if (/NEXPY_NO_PYTHON/.test(r.stderr)) { missing('python', 'python.org'); return null; }
    return r;
  }
  async function lintRuff(model, rel) {
    if (!on('ruff') || model.getLanguageId() !== 'python' || isLooseRel(rel)) return;
    try {
      const r = await ruff(['check', '--output-format', 'json', '--no-cache', '--exit-zero'], model.getValue(), rel);
      if (!r) return;
      const list = JSON.parse(r.stdout || '[]');
      markers(model, 'ruff', list.map((m) => ({ severity: /^(E9|F821|F82|F63|F7)/.test(m.code || '') || !m.code ? sev().Error : sev().Warning, message: m.message, source: 'Ruff', code: m.code || '', startLineNumber: m.location.row, startColumn: m.location.column, endLineNumber: m.end_location.row, endColumn: m.end_location.column })));
    } catch (err) { if (/NEXPY_INSTALL_FAIL/.test(String(err))) A.toast(tr('Não deu para instalar o Ruff. Confira a internet e o Python.', 'Could not install Ruff. Check the internet and Python.', 'No se pudo instalar Ruff.'), 'err'); }
  }

  /* ===================== Go, Rust, C/C++, PHP (verificam ao salvar) ===================== */
  const LINE = /^(?:vet: )?(?:\.\/)?([^:\n]+?):(\d+):(\d+):\s*(?:(error|warning|note)(?:\[\w+\])?:\s*)?(.*)$/;
  function parseLines(out, want) {
    const res = [];
    for (const line of String(out).split(/\r?\n/)) {
      const m = LINE.exec(line.trim()); if (!m) continue;
      if (want && !want(m[1])) continue;
      if (m[4] === 'note') continue;
      res.push({ file: m[1], line: +m[2], col: +m[3], level: m[4] || 'error', msg: m[5] });
    }
    return res;
  }
  const toMarker = (p, source) => ({ severity: p.level === 'warning' ? sev().Warning : sev().Error, message: p.msg, source, startLineNumber: p.line, startColumn: p.col || 1, endLineNumber: p.line, endColumn: (p.col || 1) + 200 });
  const findUp = (rel, name) => { const files = new Set(A.project().files.filter((f) => !f.dir).map((f) => f.p)); let d = dirOf(rel); for (;;) { const c = d ? d + '/' + name : name; if (files.has(c)) return d; if (!d) return null; d = dirOf(d); } };
  async function checkOnSave(model, rel) {
    const ext = extOf(rel), root = A.project().root;
    if (ext === 'go' && on('gotools')) {
      const dir = dirOf(rel);
      const r = await tool('go', ['vet', '.'], { cwd: dir ? root + '/' + dir : root, timeout: 120000 });
      if (r.missing) return missing('go', 'go.dev');
      const base = rel.split('/').pop();
      markers(model, 'gotools', parseLines(r.stderr + '\n' + r.stdout, (f) => f.split(/[\\/]/).pop() === base).map((p) => toMarker(p, 'go vet')));
    } else if (ext === 'rs' && on('rust')) {
      const crate = findUp(rel, 'Cargo.toml'); if (crate == null) return;
      const r = await tool('cargo', ['check', '--message-format', 'short', '--quiet'], { cwd: crate ? root + '/' + crate : root, timeout: 300000 });
      if (r.missing) return missing('cargo', 'rustup.rs');
      const want = crate ? rel.slice(crate.length + 1) : rel;
      markers(model, 'rust', parseLines(r.stderr, (f) => f.replace(/\\/g, '/') === want).map((p) => toMarker(p, 'cargo check')));
    } else if (/^(c|cc|cpp|cxx|h|hpp)$/.test(ext) && on('cppb')) {
      const cpp = ext !== 'c';
      const r = await tool(cpp ? 'g++' : 'gcc', ['-fsyntax-only', '-Wall', cpp ? '-std=c++17' : '-std=c11', fullPath(rel)], { cwd: root });
      if (r.missing) return missing(cpp ? 'g++' : 'gcc', 'MSYS2 / MinGW');
      const base = rel.split('/').pop();
      markers(model, 'cppb', parseLines(r.stderr, (f) => f.replace(/\\/g, '/').endsWith(base)).map((p) => toMarker(p, cpp ? 'g++' : 'gcc')));
    } else if (ext === 'php' && on('phps')) {
      const r = await tool('php', ['-l', fullPath(rel)]);
      if (r.missing) return missing('php', 'php.net');
      const out = r.stdout + '\n' + r.stderr, m = /(?:PHP )?(Parse error|Fatal error):\s*(.*?) in .*? on line (\d+)/i.exec(out);
      markers(model, 'phps', m ? [{ severity: sev().Error, message: m[2], source: 'php -l', startLineNumber: +m[3], startColumn: 1, endLineNumber: +m[3], endColumn: 500 }] : []);
    }
  }
  /* formatadores que recebem o código pela entrada padrão */
  async function formatWithTool(model) {
    const lang = model.getLanguageId(), rel = relOf(model) || 'arquivo';
    let r;
    if (lang === 'python' && on('ruff')) r = await ruff(['format'], model.getValue(), rel);
    else if (lang === 'go' && on('gotools')) { r = await tool('gofmt', [], { input: model.getValue() }); if (r.missing) { missing('gofmt', 'go.dev'); return null; } }
    else if (lang === 'rust' && on('rust')) { r = await tool('rustfmt', ['--edition', '2021'], { input: model.getValue() }); if (r.missing) { missing('rustfmt', 'rustup.rs'); return null; } }
    else return null;
    if (!r) return null;
    if (!r.ok) { A.toast(tr('Não deu para formatar: ', 'Could not format: ', 'No se pudo formatear: ') + (r.stderr || r.stdout).trim().split('\n')[0], 'err', 6000); return null; }
    return r.stdout;
  }

  /* ===================== Git: marcas de alteração na margem ===================== */
  const gitBase = new Map(); // rel -> texto no último commit (ou null se o arquivo é novo)
  async function gitGutter(model, rel, refetch) {
    const d = [...A.docs()].find(([r]) => r === rel)?.[1];
    if (!d) return;
    if (!on('git') || isLooseRel(rel) || model.getLineCount() > 4000) { d.gitIds = model.deltaDecorations(d.gitIds || [], []); return; }
    if (refetch || !gitBase.has(rel)) {
      try { const r = await A.nex.scm.fileAt(A.project().root, 'HEAD', rel); gitBase.set(rel, r?.exists ? r.text : null); } catch { gitBase.set(rel, null); }
    }
    const before = gitBase.get(rel);
    if (before == null) { d.gitIds = model.deltaDecorations(d.gitIds || [], []); return; }
    const decs = [];
    const mark = (line, kind) => decs.push({ range: new A.monaco.Range(line, 1, line, 1), options: kind === 'del' ? { linesDecorationsClassName: 'nx-git-del', overviewRuler: { color: '#e5534b', position: 4 }, minimap: { color: '#e5534b', position: 2 } } : { isWholeLine: true, linesDecorationsClassName: 'nx-git-' + kind, overviewRuler: { color: kind === 'add' ? '#3fb950' : '#2f81f7', position: 4 }, minimap: { color: kind === 'add' ? '#3fb950' : '#2f81f7', position: 2 } } });
    for (const h of gitHunks(String(before).replace(/\r\n/g, '\n'), model.getValue().replace(/\r\n/g, '\n'))) {
      if (!h.added) { mark(Math.max(1, Math.min(h.line, model.getLineCount())), 'del'); continue; }
      for (let i = 0; i < h.added; i++) mark(h.line + i, i < h.removed ? 'mod' : 'add');
    }
    d.gitIds = model.deltaDecorations(d.gitIds || [], decs);
  }

  /* trechos alterados entre o último commit (a) e o texto atual (b), com a linha no texto atual */
  function gitHunks(a, b) {
    const A1 = a.split('\n'), B1 = b.split('\n');
    let s0 = 0; while (s0 < A1.length && s0 < B1.length && A1[s0] === B1[s0]) s0++;
    let ea = A1.length, eb = B1.length; while (ea > s0 && eb > s0 && A1[ea - 1] === B1[eb - 1]) { ea--; eb--; }
    const ma = A1.slice(s0, ea), mb = B1.slice(s0, eb), hunks = [];
    if (!ma.length && !mb.length) return hunks;
    if (ma.length * mb.length > 400000) return [{ line: s0 + 1, added: mb.length, removed: ma.length }];
    const n = ma.length, m = mb.length, dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let x = n - 1; x >= 0; x--) for (let y = m - 1; y >= 0; y--) dp[x][y] = ma[x] === mb[y] ? dp[x + 1][y + 1] + 1 : Math.max(dp[x + 1][y], dp[x][y + 1]);
    let x = 0, y = 0, cur = null;
    const flush = () => { if (cur) { hunks.push(cur); cur = null; } };
    const open = () => (cur ||= { line: s0 + y + 1, added: 0, removed: 0 });
    while (x < n || y < m) {
      if (x < n && y < m && ma[x] === mb[y]) { flush(); x++; y++; }
      else if (y >= m || (x < n && dp[x + 1][y] >= dp[x][y + 1])) { open().removed++; x++; }
      else { open().added++; y++; }
    }
    flush();
    return hunks;
  }

  /* ===================== TODO ===================== */
  const TODO_RE = /\b(TODO|FIXME|HACK|XXX|BUG)\b[:\s(]/;
  function todoDecor(model, rel) {
    const d = [...A.docs()].find(([r]) => r === rel)?.[1]; if (!d) return;
    if (!on('todo')) { d.todoIds = model.deltaDecorations(d.todoIds || [], []); return; }
    const decs = [];
    const re = /\b(TODO|FIXME|HACK|XXX|BUG)\b/g;
    const n = Math.min(model.getLineCount(), 20000);
    for (let i = 1; i <= n; i++) {
      const s = model.getLineContent(i); if (!TODO_RE.test(s + ' ')) continue;
      re.lastIndex = 0; let m;
      while ((m = re.exec(s))) decs.push({ range: new A.monaco.Range(i, m.index + 1, i, m.index + 1 + m[1].length), options: { inlineClassName: 'nx-todo nx-todo-' + m[1].toLowerCase(), overviewRuler: { color: m[1] === 'TODO' ? '#e2b93d' : '#e5534b', position: 1 } } });
    }
    d.todoIds = model.deltaDecorations(d.todoIds || [], decs);
  }
  const todoState = { items: null, busy: false };
  async function scanTodos() {
    todoState.busy = true; renderNexTabs('todo');
    const found = new Map();
    for (const q of ['TODO', 'FIXME', 'HACK', 'XXX', 'BUG']) {
      let res = []; try { res = await A.search(q); } catch {}
      for (const r of res) {
        const m = TODO_RE.exec(r.text + ' '); if (!m || m[1] !== q) continue;
        if (/(^|\/)(node_modules|\.venv|venv|dist|build|\.git)\//.test(r.p) || /\.min\.(js|css)$/.test(r.p)) continue;
        const key = r.p + ':' + r.line; if (found.has(key)) continue;
        found.set(key, { p: r.p, line: r.line, tag: q, text: r.text.trim().slice(r.text.trim().indexOf(q) + q.length).replace(/^[:\s(]+/, '').replace(/\*\/\s*$|-->\s*$/, '').trim() });
      }
    }
    todoState.items = [...found.values()].sort((a, b) => a.p.localeCompare(b.p) || a.line - b.line);
    todoState.busy = false; renderNexTabs('todo');
  }
  function renderTodo(view) {
    const items = todoState.items;
    if (!items && !todoState.busy) scanTodos();
    const byFile = new Map(); for (const it of items || []) { if (!byFile.has(it.p)) byFile.set(it.p, []); byFile.get(it.p).push(it); }
    const count = (tag) => (items || []).filter((i) => i.tag === tag).length;
    view.innerHTML = `<div class="nx-page"><header class="nx-head"><div><h1>${A.esc(tr('Tarefas TODO', 'TODO tasks', 'Tareas TODO'))}</h1><p>${A.esc(tr('Comentários marcados com TODO, FIXME, HACK, XXX ou BUG em todos os arquivos do projeto.', 'Comments marked TODO, FIXME, HACK, XXX or BUG across the project.', 'Comentarios marcados con TODO, FIXME, HACK, XXX o BUG en el proyecto.'))}</p></div><button class="btn sm" data-nx="todoRefresh">${A.esc(todoState.busy ? tr('Procurando…', 'Searching…', 'Buscando…') : tr('Procurar de novo', 'Search again', 'Buscar de nuevo'))}</button></header>
      <div class="nx-chips">${['TODO', 'FIXME', 'HACK', 'XXX', 'BUG'].map((x) => `<span class="nx-chip nx-todo-${x.toLowerCase()}">${x} <b>${count(x)}</b></span>`).join('')}</div>
      ${items && !items.length ? `<div class="nx-empty">${A.esc(tr('Nenhuma tarefa encontrada. Escreva // TODO: algo num comentário e ela aparece aqui.', 'No tasks found. Write // TODO: something in a comment and it shows up here.', 'Ninguna tarea. Escribe // TODO: algo en un comentario.'))}</div>` : ''}
      ${[...byFile].map(([p, list]) => `<section class="nx-file"><h3>${A.icon(p)}<span>${A.esc(p)}</span><small>${list.length}</small></h3>${list.map((i) => `<button class="nx-todo-row" data-nx-open="${A.esc(p)}" data-line="${i.line}"><span class="nx-tag nx-todo-${i.tag.toLowerCase()}">${i.tag}</span><span class="nx-todo-text">${A.esc(i.text || '—')}</span><span class="nx-ln">${i.line}</span></button>`).join('')}</section>`).join('')}</div>`;
  }

  /* ===================== Cliente REST (.http) ===================== */
  function parseHttp(text) {
    const lines = text.split(/\r?\n/);
    const vars = {};
    for (const l of lines) { const m = /^\s*@([\w.-]+)\s*=\s*(.*?)\s*$/.exec(l); if (m) vars[m[1]] = m[2]; }
    const reqs = []; let cur = null;
    const start = (i, title) => { cur = { title, startLine: i + 1, lines: [] }; reqs.push(cur); };
    lines.forEach((l, i) => {
      if (/^###/.test(l)) { start(i, l.replace(/^#+\s*/, '').trim()); return; }
      if (!cur) start(i, '');
      cur.lines.push({ n: i + 1, s: l });
    });
    const out = [];
    for (const r of reqs) {
      const body = r.lines.filter((x) => !/^\s*@[\w.-]+\s*=/.test(x.s));
      let i = 0; while (i < body.length && (/^\s*$/.test(body[i].s) || /^\s*(#|\/\/)/.test(body[i].s))) i++;
      if (i >= body.length) continue;
      const m = /^\s*(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+(\S+)(?:\s+HTTP\/[\d.]+)?\s*$/i.exec(body[i].s) || /^\s*(https?:\/\/\S+)\s*$/i.exec(body[i].s);
      if (!m) continue;
      const method = m[2] ? m[1].toUpperCase() : 'GET', url = m[2] || m[1], line = body[i].n;
      i++;
      const headers = {};
      while (i < body.length && !/^\s*$/.test(body[i].s)) { const h = /^\s*([^:\s]+)\s*:\s*(.*)$/.exec(body[i].s); if (h && !/^\s*(#|\/\/)/.test(body[i].s)) headers[h[1]] = h[2]; i++; }
      const bodyText = body.slice(i + 1).map((x) => x.s).join('\n').replace(/\s+$/, '');
      out.push({ title: r.title || `${method} ${url}`, line, method, url, headers, body: bodyText });
    }
    return { vars, requests: out };
  }
  function fillVars(s, vars) {
    return String(s).replace(/\{\{\s*([$\w.-]+)\s*\}\}/g, (all, k) => {
      if (k === '$timestamp') return String(Math.floor(Date.now() / 1000));
      if (k === '$guid' || k === '$uuid') return (crypto.randomUUID?.() || String(Date.now()));
      if (k === '$isoTimestamp') return new Date().toISOString();
      return vars[k] != null ? fillVars(vars[k], {}) : all;
    });
  }
  const restState = { last: null, busy: false, show: 'body' };
  async function sendRequest(rel, line) {
    const d = [...A.docs()].find(([r]) => r === rel)?.[1]; if (!d) return;
    const { vars, requests } = parseHttp(d.model.getValue());
    const req = requests.find((r) => r.line === line) || requests[0]; if (!req) return;
    const final = { method: req.method, url: fillVars(req.url, vars), headers: Object.fromEntries(Object.entries(req.headers).map(([k, v]) => [k, fillVars(v, vars)])), body: fillVars(req.body, vars) };
    restState.busy = true; restState.req = final; restState.title = req.title;
    A.openNexTab('rest', tr('Resposta', 'Response', 'Respuesta'));
    renderNexTabs('rest');
    try { restState.last = await A.nex.ext.http(final); restState.error = ''; }
    catch (err) { restState.last = null; restState.error = A.errMsg(err); }
    restState.busy = false; renderNexTabs('rest');
  }
  async function renderRest(view) {
    const r = restState.last, req = restState.req;
    if (!req) { view.innerHTML = `<div class="nx-page"><div class="nx-empty">${A.esc(tr('Abra um arquivo .http e clique em "Enviar pedido" acima de um pedido.', 'Open a .http file and click "Send request" above a request.', 'Abre un archivo .http y haz clic en "Enviar petición".'))}</div></div>`; return; }
    let body = r?.body || '', lang = 'plaintext';
    const ctype = (r?.headers || []).find(([k]) => k.toLowerCase() === 'content-type')?.[1] || '';
    if (/json/.test(ctype) || /^\s*[[{]/.test(body)) { try { body = JSON.stringify(JSON.parse(body), null, 2); lang = 'json'; } catch {} }
    else if (/html/.test(ctype)) lang = 'html'; else if (/xml/.test(ctype)) lang = 'xml';
    const st = r ? (r.status < 300 ? 'ok' : r.status < 400 ? 'info' : 'err') : '';
    const size = r ? (r.size > 1024 ? (r.size / 1024).toFixed(1) + ' KB' : r.size + ' B') : '';
    view.innerHTML = `<div class="nx-page nx-rest"><header class="nx-head"><div><h1>${A.esc(restState.title || '')}</h1><p class="nx-mono"><b>${A.esc(req.method)}</b> ${A.esc(req.url)}</p></div></header>
      ${restState.busy ? `<div class="nx-empty">${A.esc(tr('Enviando…', 'Sending…', 'Enviando…'))}</div>` : restState.error ? `<div class="dj-error">${A.esc(restState.error)}</div>` : `
      <div class="nx-status"><span class="nx-pill ${st}">${r.status} ${A.esc(r.statusText || '')}</span><span>${r.ms} ms</span><span>${size}${r.truncated ? ' (cortado em 5 MB)' : ''}</span></div>
      <div class="nx-seg"><button data-nx="restShow" data-v="body" aria-pressed="${restState.show === 'body'}">${A.esc(tr('Corpo', 'Body', 'Cuerpo'))}</button><button data-nx="restShow" data-v="headers" aria-pressed="${restState.show === 'headers'}">${A.esc(tr('Cabeçalhos', 'Headers', 'Cabeceras'))} (${r.headers.length})</button><button data-nx="restCopy">${A.esc(tr('Copiar', 'Copy', 'Copiar'))}</button></div>
      ${restState.show === 'headers' ? `<table class="nx-table">${r.headers.map(([k, v]) => `<tr><th>${A.esc(k)}</th><td>${A.esc(v)}</td></tr>`).join('')}</table>` : `<pre class="nx-body" id="nxRestBody">${A.esc(body.slice(0, 400000))}</pre>`}`}</div>`;
    const pre = view.querySelector('#nxRestBody');
    if (pre && lang !== 'plaintext' && body.length < 200000) { try { pre.innerHTML = await A.monaco.editor.colorize(body, lang, { tabSize: 2 }); } catch {} }
    restState.bodyText = body;
  }

  /* ===================== Supabase ===================== */
  const supa = { url: '', key: '', tables: null, table: '', rows: null, total: null, error: '', busy: false, filterCol: '', filterVal: '', loaded: false };
  const supaName = () => 'supa:' + A.project().root;
  async function supaLoadSaved() {
    if (supa.loaded) return; supa.loaded = true;
    try { const v = JSON.parse((await A.nex.ext.secretGet(supaName())) || '{}'); supa.url = v.url || ''; supa.key = v.key || ''; } catch {}
    if (!supa.url) { try { const env = await A.nex.read(A.project().root, '.env'); supa.url = (/SUPABASE_URL\s*=\s*["']?([^"'\s]+)/.exec(env) || [])[1] || ''; } catch {} }
  }
  async function supaFetch(pathq, headers = {}) {
    const base = supa.url.replace(/\/+$/, '');
    return A.nex.ext.http({ url: base + '/rest/v1/' + pathq, headers: { apikey: supa.key, Authorization: 'Bearer ' + supa.key, Accept: 'application/json', ...headers } });
  }
  function supaErr(r) {
    if (r.status === 401 || r.status === 403) return tr('A chave foi recusada. Confira a chave em Project Settings > API no Supabase.', 'The key was rejected. Check it in Project Settings > API.', 'La clave fue rechazada. Revísala en Project Settings > API.');
    try { const j = JSON.parse(r.body); return j.message || j.hint || r.body.slice(0, 200); } catch { return `HTTP ${r.status}`; }
  }
  async function supaConnect() {
    supa.busy = true; supa.error = ''; supa.tables = null; renderNexTabs('supa');
    try {
      const r = await supaFetch('');
      if (r.status !== 200) throw new Error(supaErr(r));
      const spec = JSON.parse(r.body);
      supa.tables = Object.entries(spec.definitions || {}).map(([name, def]) => ({ name, cols: Object.keys(def.properties || {}) })).sort((a, b) => a.name.localeCompare(b.name));
      await A.nex.ext.secretSet(supaName(), JSON.stringify({ url: supa.url, key: supa.key }));
      if (!supa.tables.length) supa.error = tr('Conectou, mas nenhuma tabela apareceu. Com a chave anon só aparecem as tabelas liberadas; use a chave service_role para ver todas (ela fica guardada criptografada só neste computador).', 'Connected, but no tables showed up. The anon key only shows exposed tables; use the service_role key to see all (stored encrypted on this computer only).', 'Conectó, pero no aparecieron tablas. Usa la clave service_role para ver todas.');
    } catch (err) { supa.error = A.errMsg(err); }
    supa.busy = false; renderNexTabs('supa');
  }
  async function supaOpen(table) {
    supa.table = table; supa.busy = true; supa.rows = null; renderNexTabs('supa');
    try {
      const filter = supa.filterCol && supa.filterVal ? `&${encodeURIComponent(supa.filterCol)}=ilike.${encodeURIComponent('*' + supa.filterVal + '*')}` : '';
      const r = await supaFetch(`${encodeURIComponent(table)}?select=*&limit=100${filter}`, { Prefer: 'count=exact' });
      if (r.status >= 300) throw new Error(supaErr(r));
      supa.rows = JSON.parse(r.body);
      const range = r.headers.find(([k]) => k.toLowerCase() === 'content-range')?.[1] || '';
      supa.total = /\/(\d+)$/.exec(range)?.[1] ?? null;
      supa.error = '';
    } catch (err) { supa.error = A.errMsg(err); supa.rows = []; }
    supa.busy = false; renderNexTabs('supa');
  }
  async function renderSupa(view) {
    await supaLoadSaved();
    const cell = (v) => (v == null ? '<i class="nx-null">null</i>' : A.esc(typeof v === 'object' ? JSON.stringify(v) : String(v)).slice(0, 300));
    const cols = supa.rows?.length ? Object.keys(supa.rows[0]) : (supa.tables?.find((x) => x.name === supa.table)?.cols || []);
    view.innerHTML = `<div class="nx-page nx-supa"><header class="nx-head"><div><h1>Supabase</h1><p>${A.esc(tr('Veja as tabelas e os dados do seu banco Supabase sem sair do editor.', 'Browse your Supabase tables and data without leaving the editor.', 'Mira las tablas y datos de tu Supabase sin salir del editor.'))}</p></div></header>
      <div class="nx-form"><label>${A.esc(tr('URL do projeto', 'Project URL', 'URL del proyecto'))}<input id="nxSupaUrl" value="${A.esc(supa.url)}" placeholder="https://xxxx.supabase.co" spellcheck="false"></label>
      <label>${A.esc(tr('Chave (anon ou service_role)', 'Key (anon or service_role)', 'Clave (anon o service_role)'))}<input id="nxSupaKey" type="password" value="${A.esc(supa.key)}" placeholder="eyJ…" spellcheck="false" autocomplete="off"></label>
      <button class="btn sm pri" data-nx="supaConnect">${A.esc(supa.tables ? tr('Atualizar', 'Refresh', 'Actualizar') : tr('Conectar', 'Connect', 'Conectar'))}</button></div>
      ${supa.error ? `<div class="dj-error">${A.esc(supa.error)}</div>` : ''}
      ${supa.tables ? `<div class="nx-split"><nav class="nx-tables">${supa.tables.map((tb) => `<button data-nx="supaTable" data-v="${A.esc(tb.name)}" aria-pressed="${tb.name === supa.table}">${A.esc(tb.name)}</button>`).join('')}</nav>
        <div class="nx-grid">${supa.table ? `<div class="nx-gridbar"><b>${A.esc(supa.table)}</b>${supa.total != null ? `<span>${A.esc(tr(`${supa.rows?.length || 0} de ${supa.total} linhas`, `${supa.rows?.length || 0} of ${supa.total} rows`, `${supa.rows?.length || 0} de ${supa.total} filas`))}</span>` : ''}
          <select id="nxSupaCol"><option value="">${A.esc(tr('Filtrar coluna…', 'Filter column…', 'Filtrar columna…'))}</option>${cols.map((c) => `<option${c === supa.filterCol ? ' selected' : ''}>${A.esc(c)}</option>`).join('')}</select><input id="nxSupaVal" value="${A.esc(supa.filterVal)}" placeholder="${A.esc(tr('contém…', 'contains…', 'contiene…'))}"><button class="btn sm" data-nx="supaFilter">${A.esc(tr('Filtrar', 'Filter', 'Filtrar'))}</button></div>
          ${supa.busy ? `<div class="nx-empty">${A.esc(tr('Carregando…', 'Loading…', 'Cargando…'))}</div>` : supa.rows?.length ? `<div class="nx-scroll"><table class="nx-table data"><thead><tr>${cols.map((c) => `<th>${A.esc(c)}</th>`).join('')}</tr></thead><tbody>${supa.rows.map((row) => `<tr>${cols.map((c) => `<td>${cell(row[c])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : `<div class="nx-empty">${A.esc(tr('Nenhuma linha.', 'No rows.', 'Ninguna fila.'))}</div>`}` : `<div class="nx-empty">${A.esc(tr('Escolha uma tabela.', 'Pick a table.', 'Elige una tabla.'))}</div>`}</div></div>` : supa.busy ? `<div class="nx-empty">${A.esc(tr('Conectando…', 'Connecting…', 'Conectando…'))}</div>` : ''}</div>`;
  }

  /* ===================== abas próprias e cliques ===================== */
  function renderTab(tb, view) {
    view.onclick = onClick;
    view.dataset.nxView = tb.view;
    if (tb.view === 'todo') renderTodo(view);
    else if (tb.view === 'rest') renderRest(view);
    else if (tb.view === 'supa') renderSupa(view);
  }
  function renderNexTabs(which) { for (const v of document.querySelectorAll(`[data-nx-view="${which}"]`)) renderTab({ view: which }, v); }
  async function onClick(e) {
    const open = e.target.closest('[data-nx-open]'); if (open) { A.openFile(open.dataset.nxOpen, +open.dataset.line || 1); return; }
    const b = e.target.closest('[data-nx]'); if (!b) return;
    const a = b.dataset.nx, v = b.dataset.v;
    if (a === 'todoRefresh') scanTodos();
    else if (a === 'restShow') { restState.show = v; renderNexTabs('rest'); }
    else if (a === 'restCopy') { A.copy(restState.show === 'headers' ? (restState.last?.headers || []).map(([k, x]) => `${k}: ${x}`).join('\n') : restState.bodyText || ''); A.toast(tr('Copiado.', 'Copied.', 'Copiado.'), 'ok'); }
    else if (a === 'supaConnect') { supa.url = document.getElementById('nxSupaUrl').value.trim(); supa.key = document.getElementById('nxSupaKey').value.trim(); if (!/^https:\/\//.test(supa.url) || !supa.key) { supa.error = tr('Preencha a URL (https://…supabase.co) e a chave.', 'Fill in the URL and key.', 'Completa la URL y la clave.'); renderNexTabs('supa'); return; } supaConnect(); }
    else if (a === 'supaTable') { supa.filterCol = ''; supa.filterVal = ''; supaOpen(v); }
    else if (a === 'supaFilter') { supa.filterCol = document.getElementById('nxSupaCol').value; supa.filterVal = document.getElementById('nxSupaVal').value.trim(); supaOpen(supa.table); }
  }

  /* ===================== comandos (paleta) ===================== */
  function cmds() {
    if (!A) return [];
    const P = A.project(); if (!P) return [];
    const term = (c) => () => A.runTerminal(c);
    const WIN = A.win, py = A.venvPy();
    const list = [];
    const add = (id, label, run) => { if (on(id)) list.push({ t: label, run }); };
    const askRun = (label, tpl) => async () => { const v = await A.prompt(label); if (v) A.runTerminal(tpl(v.trim())); };
    add('todo', tr('Tarefas TODO: abrir lista', 'TODO tasks: open list', 'Tareas TODO: abrir lista'), () => { todoState.items = null; A.openNexTab('todo', tr('Tarefas TODO', 'TODO tasks', 'Tareas TODO')); });
    add('supa', tr('Supabase: abrir tabelas', 'Supabase: open tables', 'Supabase: abrir tablas'), () => A.openNexTab('supa', 'Supabase'));
    add('rest', tr('Cliente REST: novo arquivo de pedidos (.http)', 'REST Client: new requests file (.http)', 'Cliente REST: nuevo archivo .http'), async () => { const name = A.uniqueName('pedidos', 'http'); await A.nex.write(P.root, name, `@base = https://jsonplaceholder.typicode.com\n\n### ${tr('Listar posts', 'List posts', 'Listar posts')}\nGET {{base}}/posts?_limit=3\nAccept: application/json\n\n### ${tr('Criar post', 'Create post', 'Crear post')}\nPOST {{base}}/posts\nContent-Type: application/json\n\n{\n  "title": "NEXCODE",\n  "body": "teste",\n  "userId": 1\n}\n`); await A.refreshFiles(); A.openFile(name, 1); });
    add('git', tr('Git: ver alterações deste arquivo', 'Git: show changes in this file', 'Git: ver cambios de este archivo'), async () => { const rel = A.currentRel(); if (!rel) return; const r = await A.nex.scm.fileAt(P.root, 'HEAD', rel).catch(() => null); A.showDiff(rel, r?.text || '', A.docs().get(rel)?.model.getValue() || ''); });
    add('djangox', 'Django: makemigrations', term(`${py} manage.py makemigrations`));
    add('djangox', 'Django: migrate', term(`${py} manage.py migrate`));
    add('djangox', tr('Django: criar superusuário', 'Django: create superuser', 'Django: crear superusuario'), term(`${py} manage.py createsuperuser`));
    add('djangox', tr('Django: criar app…', 'Django: create app…', 'Django: crear app…'), askRun(tr('Nome do app', 'App name', 'Nombre de la app'), (v) => `${py} manage.py startapp ${v.replace(/[^\w]/g, '')}`));
    add('djangox', tr('Django: rodar testes', 'Django: run tests', 'Django: ejecutar pruebas'), term(`${py} manage.py test`));
    add('djangox', 'Django: shell', term(`${py} manage.py shell`));
    add('djangox', 'Django: collectstatic', term(`${py} manage.py collectstatic --noinput`));
    add('venv', tr('Python: criar ambiente .venv', 'Python: create .venv', 'Python: crear entorno .venv'), term('python -m venv .venv'));
    add('venv', tr('Python: instalar requirements.txt', 'Python: install requirements.txt', 'Python: instalar requirements.txt'), term(`${py} -m pip install -r requirements.txt`));
    add('venv', tr('Python: salvar dependências em requirements.txt', 'Python: save dependencies to requirements.txt', 'Python: guardar dependencias'), term(`${py} -m pip freeze > requirements.txt`));
    add('venv', tr('Python: instalar pacote…', 'Python: install package…', 'Python: instalar paquete…'), askRun(tr('Pacote (ex.: requests)', 'Package (e.g. requests)', 'Paquete'), (v) => `${py} -m pip install ${v}`));
    add('ruff', tr('Ruff: corrigir tudo neste arquivo', 'Ruff: fix all in this file', 'Ruff: corregir todo'), () => ruffFixAll());
    add('eslint', tr('ESLint: corrigir tudo neste arquivo', 'ESLint: fix all in this file', 'ESLint: corregir todo'), () => eslintFixAll());
    add('flutter', 'Flutter: pub get', term('flutter pub get'));
    add('flutter', tr('Flutter: rodar no emulador/celular', 'Flutter: run on device', 'Flutter: ejecutar'), term('flutter run'));
    add('flutter', tr('Flutter: gerar APK', 'Flutter: build APK', 'Flutter: generar APK'), term('flutter build apk --release'));
    add('flutter', 'Flutter: doctor', term('flutter doctor'));
    add('flutter', tr('Flutter: listar aparelhos', 'Flutter: list devices', 'Flutter: listar dispositivos'), term('flutter devices'));
    const gw = WIN ? '.\\gradlew.bat' : './gradlew';
    add('android', tr('Android: gerar APK de teste', 'Android: build debug APK', 'Android: generar APK'), term(`${gw} assembleDebug`));
    add('android', tr('Android: instalar no aparelho', 'Android: install on device', 'Android: instalar'), term(`${gw} installDebug`));
    add('android', tr('Android: gerar APK final (release)', 'Android: build release APK', 'Android: APK release'), term(`${gw} assembleRelease`));
    add('android', tr('Android: limpar build', 'Android: clean build', 'Android: limpiar'), term(`${gw} clean`));
    add('android', tr('Android: listar emuladores', 'Android: list emulators', 'Android: listar emuladores'), term('emulator -list-avds'));
    add('electron', tr('Electron: instalar Electron no projeto', 'Electron: install Electron', 'Electron: instalar'), term('npm install --save-dev electron electron-builder'));
    add('electron', tr('Electron: abrir como app', 'Electron: run as app', 'Electron: abrir como app'), term('npx electron .'));
    add('electron', tr('Electron: gerar instalador .exe', 'Electron: build .exe installer', 'Electron: generar .exe'), term('npx electron-builder --win nsis'));
    add('electron', tr('Electron: criar main.js de exemplo', 'Electron: create sample main.js', 'Electron: crear main.js'), () => electronScaffold());
    add('dotnet', '.NET: run', term('dotnet run'));
    add('dotnet', '.NET: build', term('dotnet build'));
    add('dotnet', '.NET: test', term('dotnet test'));
    add('dotnet', tr('.NET: rodar com recarga (watch)', '.NET: watch', '.NET: watch'), term('dotnet watch'));
    add('dotnet', tr('.NET: adicionar pacote NuGet…', '.NET: add NuGet package…', '.NET: agregar paquete…'), askRun(tr('Pacote NuGet', 'NuGet package', 'Paquete NuGet'), (v) => `dotnet add package ${v}`));
    add('rust', 'Rust: cargo run', term('cargo run'));
    add('rust', 'Rust: cargo test', term('cargo test'));
    add('rust', 'Rust: cargo build --release', term('cargo build --release'));
    add('rust', 'Rust: cargo clippy', term('cargo clippy'));
    add('gotools', 'Go: go run .', term('go run .'));
    add('gotools', 'Go: go test ./...', term('go test ./...'));
    add('gotools', 'Go: go mod tidy', term('go mod tidy'));
    add('gotools', 'Go: go build', term('go build'));
    add('cppb', tr('C/C++: compilar e rodar este arquivo', 'C/C++: compile and run this file', 'C/C++: compilar y ejecutar'), () => cppRun());
    add('phps', tr('PHP: iniciar servidor (localhost:8000)', 'PHP: start server (localhost:8000)', 'PHP: iniciar servidor'), term('php -S localhost:8000'));
    add('phps', 'PHP: composer install', term('composer install'));
    add('ai', tr('NEX IA: explicar o arquivo aberto', 'NEX AI: explain open file', 'NEX IA: explicar archivo'), () => A.aiAsk(tr('Explique o que este arquivo faz, em linguagem simples.', 'Explain what this file does in simple terms.', 'Explica qué hace este archivo.')));
    return list;
  }
  function cppRun() {
    const rel = A.currentRel(); if (!rel || !/\.(c|cc|cpp|cxx)$/i.test(rel)) { A.toast(tr('Abra um arquivo .c ou .cpp.', 'Open a .c or .cpp file.', 'Abre un archivo .c o .cpp.'), 'info'); return; }
    const out = rel.replace(/\.[^.]+$/, '') + (A.win ? '.exe' : '');
    const f = A.win ? rel.replace(/\//g, '\\') : rel, o = A.win ? out.replace(/\//g, '\\') : out;
    const cc = /\.c$/i.test(rel) ? 'gcc' : 'g++ -std=c++17';
    A.runTerminal(`${cc} -Wall "${f}" -o "${o}"${A.win ? ' ; if ($?) { & ".\\' + o + '" }' : ` && "./${o}"`}`);
  }
  async function electronScaffold() {
    const P = A.project();
    if (A.fileExists('main.js')) { A.openFile('main.js', 1); return; }
    await A.nex.write(P.root, 'main.js', "const { app, BrowserWindow } = require('electron');\n\nfunction criarJanela() {\n  const win = new BrowserWindow({ width: 1100, height: 750 });\n  win.loadFile('index.html');\n}\n\napp.whenReady().then(criarJanela);\napp.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });\n");
    try {
      const pkg = JSON.parse(await A.nex.read(P.root, 'package.json'));
      pkg.main = pkg.main || 'main.js'; pkg.scripts = { ...(pkg.scripts || {}), app: 'electron .', 'gerar-exe': 'electron-builder --win nsis' };
      await A.nex.write(P.root, 'package.json', JSON.stringify(pkg, null, 2) + '\n');
    } catch { await A.nex.write(P.root, 'package.json', JSON.stringify({ name: P.name.toLowerCase().replace(/[^a-z0-9-]/g, '-'), version: '1.0.0', main: 'main.js', scripts: { app: 'electron .', 'gerar-exe': 'electron-builder --win nsis' } }, null, 2) + '\n'); }
    await A.refreshFiles(); A.openFile('main.js', 1);
    A.toast(tr('main.js criado. Rode "Electron: instalar Electron no projeto" e depois "Electron: abrir como app".', 'main.js created. Run "Electron: install Electron" then "Electron: run as app".', 'main.js creado.'), 'ok', 6000);
  }
  async function eslintFixAll() {
    const rel = A.currentRel(), d = A.docs().get(rel); if (!d || !eslintable(rel, d.model)) return;
    const r = await A.nex.ext.eslintFix(d.model.getValue(), rel);
    if (r.fixed) A.replaceAll(d.model, r.output, 'ESLint');
    lintEslint(d.model, rel);
  }
  async function ruffFixAll() {
    const rel = A.currentRel(), d = A.docs().get(rel); if (!d || d.model.getLanguageId() !== 'python') return;
    const r = await ruff(['check', '--fix', '--exit-zero', '--no-cache'], d.model.getValue(), rel);
    if (r?.stdout && r.stdout !== d.model.getValue()) A.replaceAll(d.model, r.stdout, 'Ruff');
    lintRuff(d.model, rel);
  }

  /* ===================== liga/desliga recursos conforme as extensões ===================== */
  function hold(id, make) {
    if (on(id)) { if (!active.has(id)) active.set(id, make().filter(Boolean)); }
    else if (active.has(id)) { for (const d of active.get(id)) { try { d.dispose(); } catch {} } active.delete(id); }
  }
  const languages = (ids) => ids.filter((l) => A.monaco.languages.getLanguages().some((x) => x.id === l));
  let httpLang = false, commandsReady = false;
  function registerOnce() {
    const M = A.monaco;
    if (!httpLang) {
      httpLang = true;
      M.languages.register({ id: 'http', extensions: ['.http', '.rest'], aliases: ['HTTP', 'REST'] });
      M.languages.setMonarchTokensProvider('http', { tokenizer: { root: [
        [/^###.*$/, 'comment.doc'], [/^\s*(#|\/\/).*$/, 'comment'], [/^\s*@[\w.-]+/, 'variable'], [/\{\{[^}]*\}\}/, 'type'],
        [/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)(?=\s)/, 'keyword'], [/^[\w-]+(?=\s*:)/, 'attribute.name'], [/https?:\/\/[^\s{]+/, 'string'], [/"([^"\\]|\\.)*"/, 'string'], [/\b\d+\b/, 'number']
      ] } });
      M.languages.setLanguageConfiguration('http', { comments: { lineComment: '#' }, brackets: [['{', '}'], ['[', ']']], autoClosingPairs: [{ open: '{', close: '}' }, { open: '[', close: ']' }, { open: '"', close: '"' }] });
    }
    if (!commandsReady) {
      commandsReady = true;
      M.editor.registerCommand('nx.sendRequest', (_acc, rel, line) => sendRequest(rel, line));
      M.editor.registerCommand('nx.aiFix', (_acc, rel, line, msg) => A.aiAsk(tr(`Corrija este problema em ${rel}, linha ${line}: ${msg}`, `Fix this problem in ${rel}, line ${line}: ${msg}`, `Corrige este problema en ${rel}, línea ${line}: ${msg}`)));
      M.editor.registerCommand('nx.applyText', (_acc, model, text, who) => A.replaceAll(model, text, who));
    }
  }
  function refresh() {
    if (!A) return;
    registerOnce();
    const M = A.monaco, P = A.project();
    if (!P) { for (const id of [...active.keys()]) { for (const d of active.get(id)) { try { d.dispose(); } catch {} } active.delete(id); } return; }
    hold('prettier', () => Object.keys(PRETTIER_LANG).filter((l) => languages([l]).length).map((lang) => M.languages.registerDocumentFormattingEditProvider(lang, {
      displayName: 'Prettier',
      async provideDocumentFormattingEdits(model) {
        try { const out = await formatPrettier(model); if (out == null || out === model.getValue()) return []; return [{ range: model.getFullModelRange(), text: out }]; }
        catch (err) { A.toast('Prettier: ' + String(err.message || err).split('\n')[0], 'err', 6000); return []; }
      }
    })));
    hold('eslint', () => [M.languages.registerCodeActionProvider('javascript', {
      provideCodeActions(model, range, ctx) {
        const last = eslintLast.get(model); if (!last || last.version !== model.getVersionId()) return { actions: [], dispose() {} };
        const actions = [];
        for (const mk of ctx.markers.filter((m) => m.source === 'ESLint')) {
          const msg = last.msgs.find((x) => x.line === mk.startLineNumber && x.column === mk.startColumn && x.ruleId === mk.code);
          if (msg?.fix) {
            const s = model.getPositionAt(msg.fix.range[0]), e = model.getPositionAt(msg.fix.range[1]);
            actions.push({ title: tr(`Corrigir: ${msg.ruleId}`, `Fix: ${msg.ruleId}`, `Corregir: ${msg.ruleId}`), kind: 'quickfix', diagnostics: [mk], isPreferred: true, edit: { edits: [{ resource: model.uri, versionId: model.getVersionId(), textEdit: { range: new M.Range(s.lineNumber, s.column, e.lineNumber, e.column), text: msg.fix.text } }] } });
          }
        }
        if (last.msgs.some((m) => m.fix)) actions.push({ title: tr('Corrigir todos os problemas do ESLint', 'Fix all ESLint problems', 'Corregir todos los problemas de ESLint'), kind: 'source.fixAll', command: { id: 'nx.eslintFixAll', title: '' } });
        return { actions, dispose() {} };
      }
    }), M.editor.registerCommand('nx.eslintFixAll', () => eslintFixAll())]);
    hold('ruff', () => [M.languages.registerDocumentFormattingEditProvider('python', {
      displayName: 'Ruff',
      async provideDocumentFormattingEdits(model) { const out = await formatWithTool(model); return out == null || out === model.getValue() ? [] : [{ range: model.getFullModelRange(), text: out }]; }
    }), M.languages.registerCodeActionProvider('python', {
      provideCodeActions(model, range, ctx) {
        const mine = ctx.markers.filter((m) => m.source === 'Ruff'); if (!mine.length) return { actions: [], dispose() {} };
        return { actions: [{ title: tr('Corrigir com o Ruff (tudo que dá para corrigir sozinho)', 'Fix with Ruff (all auto-fixable)', 'Corregir con Ruff'), kind: 'quickfix', diagnostics: mine, command: { id: 'nx.ruffFixAll', title: '' } }], dispose() {} };
      }
    }), M.editor.registerCommand('nx.ruffFixAll', () => ruffFixAll())]);
    hold('gotools', () => [M.languages.registerDocumentFormattingEditProvider('go', { displayName: 'gofmt', async provideDocumentFormattingEdits(model) { const out = await formatWithTool(model); return out == null || out === model.getValue() ? [] : [{ range: model.getFullModelRange(), text: out }]; } })]);
    hold('rust', () => [M.languages.registerDocumentFormattingEditProvider('rust', { displayName: 'rustfmt', async provideDocumentFormattingEdits(model) { const out = await formatWithTool(model); return out == null || out === model.getValue() ? [] : [{ range: model.getFullModelRange(), text: out }]; } })]);
    hold('rest', () => [M.languages.registerCodeLensProvider('http', {
      provideCodeLenses(model) {
        const rel = relOf(model); if (!rel) return { lenses: [], dispose() {} };
        return { lenses: parseHttp(model.getValue()).requests.map((r) => ({ range: new M.Range(r.line, 1, r.line, 1), command: { id: 'nx.sendRequest', title: tr('▶ Enviar pedido', '▶ Send request', '▶ Enviar petición'), arguments: [rel, r.line] } })), dispose() {} };
      },
      resolveCodeLens: (_m, lens) => lens
    })]);
    hold('ai', () => [M.languages.registerCodeActionProvider('*', {
      provideCodeActions(model, range, ctx) {
        const rel = relOf(model); const mk = ctx.markers[0];
        if (!rel || !mk || !A.aiReady()) return { actions: [], dispose() {} };
        return { actions: [{ title: tr('✦ Corrigir com a NEX IA', '✦ Fix with NEX AI', '✦ Corregir con NEX IA'), kind: 'quickfix', diagnostics: [mk], command: { id: 'nx.aiFix', title: '', arguments: [rel, mk.startLineNumber, mk.message] } }], dispose() {} };
      }
    })]);
    hold('djangox', () => [A.isDjango() ? M.languages.registerCompletionItemProvider('html', {
      triggerCharacters: ['%', '{'],
      provideCompletionItems(model, pos) {
        const w = model.getWordUntilPosition(pos);
        const line = model.getLineContent(pos.lineNumber).slice(0, pos.column - 1);
        const inTag = /\{%\s*\w*$/.test(line);
        const range = new M.Range(pos.lineNumber, inTag ? line.lastIndexOf('{%') + 1 : w.startColumn, pos.lineNumber, w.endColumn);
        const S = [['block', '{% block ${1:content} %}\n$0\n{% endblock %}'], ['extends', "{% extends '${1:base.html}' %}"], ['include', "{% include '${1:parcial.html}' %}"], ['for', '{% for ${1:item} in ${2:lista} %}\n  $0\n{% empty %}\n  \n{% endfor %}'], ['if', '{% if ${1:condicao} %}\n  $0\n{% endif %}'], ['url', "{% url '${1:nome}' %}"], ['static', "{% static '${1:css/style.css}' %}"], ['load static', '{% load static %}'], ['csrf_token', '{% csrf_token %}'], ['with', '{% with ${1:nome}=${2:valor} %}\n  $0\n{% endwith %}'], ['comment', '{% comment %}\n$0\n{% endcomment %}'], ['var', '{{ ${1:variavel} }}']];
        return { suggestions: S.map(([label, body]) => ({ label: 'dj ' + label, filterText: (inTag ? '{% ' : '') + label, kind: M.languages.CompletionItemKind.Snippet, insertText: body, insertTextRules: M.languages.CompletionItemInsertTextRule.InsertAsSnippet, range, detail: 'Django', sortText: '0' + label })) };
      }
    }) : null]);
    hold('flutter', () => [languages(['dart']).length ? M.languages.registerCompletionItemProvider('dart', {
      provideCompletionItems(model, pos) {
        const w = model.getWordUntilPosition(pos), range = new M.Range(pos.lineNumber, w.startColumn, pos.lineNumber, w.endColumn);
        const S = [['stless', 'class ${1:MeuWidget} extends StatelessWidget {\n  const ${1:MeuWidget}({super.key});\n\n  @override\n  Widget build(BuildContext context) {\n    return ${2:const Placeholder()};\n  }\n}'], ['stful', 'class ${1:MeuWidget} extends StatefulWidget {\n  const ${1:MeuWidget}({super.key});\n\n  @override\n  State<${1:MeuWidget}> createState() => _${1:MeuWidget}State();\n}\n\nclass _${1:MeuWidget}State extends State<${1:MeuWidget}> {\n  @override\n  Widget build(BuildContext context) {\n    return ${2:const Placeholder()};\n  }\n}'], ['scaffold', "Scaffold(\n  appBar: AppBar(title: const Text('${1:Título}')),\n  body: ${2:const Center(child: Text('Olá'))},\n)"]];
        return { suggestions: S.map(([label, body]) => ({ label, kind: M.languages.CompletionItemKind.Snippet, insertText: body, insertTextRules: M.languages.CompletionItemInsertTextRule.InsertAsSnippet, range, detail: 'Flutter' })) };
      }
    }) : null]);
    hold('live', () => { A.nex.ext.liveCss?.(true); return [{ dispose: () => A.nex.ext.liveCss?.(false) }]; });
    hold('icons', () => { window.NEX_ICONS_RICH = true; A.rerenderIcons(); return [{ dispose: () => { window.NEX_ICONS_RICH = false; A.rerenderIcons(); } }]; });
    if (!on('eslint')) clearOwner('eslint');
    if (!on('ruff')) clearOwner('ruff');
    for (const id of ['gotools', 'rust', 'cppb', 'phps']) if (!on(id)) clearOwner(id);
    for (const [rel, d] of A.docs()) { if (isLooseRel(rel)) continue; onOpen(rel, d.model, true); }
    if (on('venv')) offerVenv();
  }
  let venvAsked = new Set();
  async function offerVenv() {
    const P = A.project();
    if (!P || P.venv || venvAsked.has(P.root)) return;
    const files = P.files.filter((f) => !f.dir);
    if (!files.some((f) => /\.py$/.test(f.p))) return;
    venvAsked.add(P.root);
    const req = files.some((f) => f.p === 'requirements.txt');
    if (!(await A.ask(tr('Criar o ambiente Python (.venv) deste projeto?', 'Create this project\'s Python environment (.venv)?', '¿Crear el entorno Python (.venv)?'), req ? tr('Também instala o que está no requirements.txt. Os terminais novos já abrem com ele ativado.', 'Also installs requirements.txt. New terminals open with it activated.', 'También instala requirements.txt.') : tr('Os terminais novos já abrem com ele ativado.', 'New terminals open with it activated.', 'Las terminales nuevas lo activan.'), tr('Criar', 'Create', 'Crear')))) return;
    const py = A.win ? '.venv\\Scripts\\python.exe' : '.venv/bin/python';
    A.runTerminal(`python -m venv .venv${req ? (A.win ? ' ; ' : ' && ') + `${py} -m pip install -r requirements.txt` : ''}`);
  }

  /* eventos vindos do app */
  function onOpen(rel, model, quiet) {
    if (!A || !A.project() || isLooseRel(rel)) return;
    if (on('eslint')) lintEslint(model, rel);
    if (on('ruff')) lintRuff(model, rel);
    if (on('git')) gitGutter(model, rel, !quiet);
    else if ([...A.docs()].some(([r]) => r === rel)) gitGutter(model, rel);
    todoDecor(model, rel);
  }
  function onChange(rel, model) {
    if (!A || !A.project() || isLooseRel(rel)) return;
    if (on('eslint') && eslintable(rel, model)) debounce('es:' + rel, 450, () => lintEslint(model, rel));
    if (on('git')) debounce('git:' + rel, 600, () => gitGutter(model, rel));
    if (on('todo')) debounce('todo:' + rel, 500, () => todoDecor(model, rel));
  }
  function onSave(rel, model) {
    if (!A || !A.project() || isLooseRel(rel)) return;
    if (on('ruff')) lintRuff(model, rel);
    if (on('git')) gitGutter(model, rel);
    checkOnSave(model, rel).catch(() => {});
    if (todoState.items && on('todo')) debounce('todoScan', 800, scanTodos);
  }
  /* extensões que formatam ao salvar (Ctrl+S) */
  function formatsOnSave(model) {
    if (!A) return false;
    const lang = model.getLanguageId();
    return (on('prettier') && !!PRETTIER_LANG[lang]) || (on('ruff') && lang === 'python') || (on('gotools') && lang === 'go') || (on('rust') && lang === 'rust');
  }
  function onScmChange() {
    if (!A) return; gitBase.clear(); for (const [rel, d] of A.docs()) if (!isLooseRel(rel)) gitGutter(d.model, rel, true); }

  /* o que cada extensão precisa no computador (mostrado nos detalhes) */
  const NEEDS = { ruff: ['python', ['--version'], 'python.org'], gotools: ['go', ['version'], 'go.dev'], rust: ['cargo', ['--version'], 'rustup.rs'], cppb: ['g++', ['--version'], 'MSYS2 / MinGW'], phps: ['php', ['--version'], 'php.net'], flutter: ['flutter', ['--version'], 'flutter.dev'], dotnet: ['dotnet', ['--version'], 'dotnet.microsoft.com'], electron: ['node', ['--version'], 'nodejs.org'], android: ['node', ['--version'], ''] };
  async function checkNeeds(id) {
    const n = NEEDS[id]; if (!n || !n[2]) return null;
    if (n[0] === 'python') return null;
    const r = await A.nex.ext.run(n[0], n[1], { timeout: 20000 }).catch(() => ({ missing: true }));
    return { tool: n[0], site: n[2], ok: !r.missing && (r.ok || !!r.stdout), version: (r.stdout || r.stderr || '').trim().split('\n')[0].slice(0, 80) };
  }

  const api = { init(o) { A = o; }, refresh, onOpen, onChange, onSave, onScmChange, formatsOnSave, commands: cmds, renderTab, checkNeeds, parseHttp, fillVars, scanTodos, gitHunks, ESLINT_RULES, tabTitle: (tb) => tb.title || tb.view };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NexExts = api;
})(typeof window !== 'undefined' ? window : globalThis);
