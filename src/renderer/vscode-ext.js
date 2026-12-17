/* NEXCODE — aplica extensões do VS Code (Open VSX) no editor:
   temas de cores, temas de ícones de arquivos, snippets, linguagens (configuração) e gramáticas TextMate
   (realce de sintaxe igual ao do VS Code). Código JavaScript das extensões não roda aqui. */
(function (root) {
  'use strict';
  let A = null;                         // { monaco, nex, t, toast, onIcons }
  const installed = new Map();          // id -> manifesto
  const themeList = new Map();          // chave 'vsx:<id>:<n>' -> { ext, label, uiTheme, path }
  const iconList = new Map();           // chave '<id>:<iconId>' -> { ext, label, path }
  const scopes = new Map();             // scopeName -> { ext, path, language }
  const disposers = new Map();          // id -> [dispose]
  const nodeBase = () => new URL('../../node_modules/', location.href).href;

  /* ---------- JSON com comentários e vírgulas sobrando (padrão do VS Code) ---------- */
  function jsonc(text) {
    let out = '', i = 0, str = false;
    while (i < text.length) {
      const c = text[i], n = text[i + 1];
      if (str) { out += c; if (c === '\\') { out += n ?? ''; i += 2; continue; } if (c === '"') str = false; i++; continue; }
      if (c === '"') { str = true; out += c; i++; continue; }
      if (c === '/' && n === '/') { while (i < text.length && text[i] !== '\n') i++; continue; }
      if (c === '/' && n === '*') { i += 2; while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) i++; i += 2; continue; }
      out += c; i++;
    }
    return JSON.parse(out.replace(/,(\s*[}\]])/g, '$1'));
  }
  /* .tmTheme (plist em XML) -> objeto */
  function plist(xml) {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const val = (el) => {
      if (!el) return null;
      if (el.tagName === 'dict') { const o = {}; const kids = [...el.children]; for (let i = 0; i < kids.length; i += 2) o[kids[i].textContent] = val(kids[i + 1]); return o; }
      if (el.tagName === 'array') return [...el.children].map(val);
      if (el.tagName === 'true') return true; if (el.tagName === 'false') return false;
      if (el.tagName === 'integer' || el.tagName === 'real') return Number(el.textContent);
      return el.textContent;
    };
    return val(doc.querySelector('plist > dict'));
  }
  const dirOf = (p) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/') + 1) : '');
  const joinPath = (dir, rel) => {
    const parts = (dir + String(rel).replace(/^\.\//, '')).split('/'), out = [];
    for (const s of parts) { if (s === '..') out.pop(); else if (s && s !== '.') out.push(s); }
    return out.join('/');
  };
  async function readJson(ext, path) { const text = await A.nex.vsx.read(ext, path); return /\.(tmTheme|plist|xml)$/i.test(path) ? plist(text) : jsonc(text); }

  /* ---------- cores ---------- */
  const hex = (c) => { if (typeof c !== 'string') return null; const m = /^#([0-9a-f]{3,8})$/i.exec(c.trim()); if (!m) return null; let h = m[1]; if (h.length === 3 || h.length === 4) h = [...h].map((x) => x + x).join(''); return '#' + h.toLowerCase(); };
  const rgb = (c) => { const h = hex(c) || '#000000'; return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); };
  const mix = (a, b, t) => '#' + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
  const solid = (c, bg) => { const h = hex(c); if (!h) return null; if (h.length === 9) return mix(bg || '#000000', h.slice(0, 7), parseInt(h.slice(7), 16) / 255); return h; };

  /* tema do VS Code -> tema do Monaco + cores da interface do NEXCODE */
  async function loadThemeJson(ext, path, depth = 0) {
    const json = await readJson(ext, path);
    let colors = {}, tokenColors = [];
    if (json.include && depth < 5) { const base = await loadThemeJson(ext, joinPath(dirOf(path), json.include), depth + 1); colors = base.colors; tokenColors = base.tokenColors; }
    let tc = json.tokenColors || json.settings || [];
    if (typeof tc === 'string') { const t2 = await readJson(ext, joinPath(dirOf(path), tc)); tc = t2.settings || t2.tokenColors || []; }
    return { colors: { ...colors, ...(json.colors || {}) }, tokenColors: [...tokenColors, ...(Array.isArray(tc) ? tc : [])], type: json.type };
  }
  function convertTheme(key, label, uiTheme, data) {
    const dark = !/^(vs|hc-light)$/.test(uiTheme) && data.type !== 'light';
    const base = uiTheme === 'hc-black' ? 'hc-black' : uiTheme === 'hc-light' ? 'hc-light' : dark ? 'vs-dark' : 'vs';
    const C = data.colors || {};
    const rules = [], scopeColor = new Map();
    let defFg = null, defBg = null;
    for (const tc of data.tokenColors) {
      const s = tc.settings || {}; if (!tc.scope) { defFg = hex(s.foreground) || defFg; defBg = hex(s.background) || defBg; continue; }
      const list = (Array.isArray(tc.scope) ? tc.scope : String(tc.scope).split(',')).map((x) => x.trim().split(/\s+/).pop()).filter(Boolean);
      for (const sc of list) {
        const rule = { token: sc };
        if (hex(s.foreground)) { rule.foreground = hex(s.foreground).slice(1, 7); scopeColor.set(sc, hex(s.foreground)); }
        if (typeof s.fontStyle === 'string') rule.fontStyle = s.fontStyle;
        rules.push(rule);
      }
    }
    const bg = solid(C['editor.background'], '#000000') || defBg || (dark ? '#1e1e1e' : '#ffffff');
    const fg = solid(C['editor.foreground'], bg) || defFg || (dark ? '#d4d4d4' : '#333333');
    // cor de um "tipo" de código: a regra mais específica que for prefixo
    const pick = (...cands) => { for (const want of cands) { let best = null, len = -1; for (const [sc, col] of scopeColor) if ((want === sc || want.startsWith(sc + '.')) && sc.length > len) { best = col; len = sc.length; } if (best) return best; } return null; };
    const syn = { bg, fg, kw: pick('keyword', 'storage') || fg, ctl: pick('keyword.control', 'keyword') || fg, str: pick('string.quoted', 'string') || fg, num: pick('constant.numeric', 'constant') || fg, com: pick('comment') || mix(fg, bg, 0.45), fn: pick('entity.name.function', 'support.function') || fg, type: pick('entity.name.type', 'support.type', 'storage.type') || fg, vr: pick('variable.other', 'variable') || fg, tag: pick('entity.name.tag') || fg, attr: pick('entity.other.attribute-name') || fg, ln: solid(C['editorLineNumber.foreground'], bg) || mix(fg, bg, 0.6), sel: solid(C['editor.selectionBackground'], bg) || mix(fg, bg, 0.75) };
    // as linguagens com realce próprio do Monaco usam nomes simples (keyword, string…): ligamos às cores do tema
    const monarch = { keyword: syn.kw, 'keyword.flow': syn.ctl, string: syn.str, number: syn.num, comment: syn.com, type: syn.type, 'type.identifier': syn.type, function: syn.fn, predefined: syn.fn, variable: syn.vr, identifier: syn.vr, tag: syn.tag, metatag: syn.tag, 'attribute.name': syn.attr, 'attribute.value': syn.str, regexp: pick('string.regexp') || syn.str, annotation: pick('meta.decorator', 'entity.name.function.decorator') || syn.fn, delimiter: pick('punctuation') || fg };
    for (const [token, col] of Object.entries(monarch)) if (col && !rules.some((r) => r.token === token)) rules.push({ token, foreground: col.slice(1, 7), ...(token === 'comment' && !pick('comment') ? { fontStyle: 'italic' } : {}) });
    rules.unshift({ token: '', foreground: fg.slice(1, 7), background: bg.slice(1, 7) });
    const colors = {};
    for (const [k, v] of Object.entries(C)) if (hex(v)) colors[k] = hex(v);
    A.monaco.editor.defineTheme('nx-' + key, { base, inherit: true, rules, colors: { 'editor.background': bg, 'editor.foreground': fg, ...colors } });
    const p1 = solid(C['sideBar.background'], bg) || solid(C['activityBar.background'], bg) || mix(bg, fg, 0.04);
    const ink = solid(C.foreground, bg) || solid(C['sideBar.foreground'], bg) || fg;
    const ui = {
      bg, p1, p2: solid(C['list.hoverBackground'], p1) || solid(C['input.background'], bg) || mix(p1, fg, 0.06), p3: solid(C['list.inactiveSelectionBackground'], p1) || mix(p1, fg, 0.12),
      ln: solid(C['panel.border'], bg) || solid(C['sideBar.border'], bg) || solid(C['editorGroup.border'], bg) || solid(C.contrastBorder, bg) || mix(bg, fg, 0.14),
      ink, mute: solid(C.descriptionForeground, bg) || mix(ink, bg, 0.42),
      acc: solid(C['button.background'], bg) || solid(C.focusBorder, bg) || solid(C['activityBarBadge.background'], bg) || syn.kw,
      acc2: solid(C['textLink.foreground'], bg) || solid(C['activityBar.activeBorder'], bg) || syn.fn,
      sel: syn.sel, status: solid(C['statusBar.background'], bg) || solid(C['button.background'], bg) || syn.kw, statusInk: solid(C['statusBar.foreground'], bg) || '#ffffff',
      title: solid(C['titleBar.activeBackground'], bg) || p1
    };
    return { id: key, n: label, type: dark ? 'dark' : 'light', ui, syn, vsx: true };
  }
  async function themeObject(key) {
    const th = themeList.get(key); if (!th) return null;
    const data = await loadThemeJson(th.ext, th.path);
    return convertTheme(key, th.label, th.uiTheme, data);
  }

  /* ---------- gramáticas TextMate (o mesmo motor do VS Code) ---------- */
  let tmP = null;
  function textmate() {
    if (tmP) return tmP;
    tmP = (async () => {
      const amd = root.require;
      amd.config({ paths: { 'vscode-textmate': nodeBase() + 'vscode-textmate/release/main', 'vscode-oniguruma': nodeBase() + 'vscode-oniguruma/release/main' } });
      const [vsctm, onig] = await new Promise((res, rej) => amd(['vscode-textmate', 'vscode-oniguruma'], (a, b) => res([a, b]), rej));
      await onig.loadWASM(await (await fetch(nodeBase() + 'vscode-oniguruma/release/onig.wasm')).arrayBuffer());
      const registry = new vsctm.Registry({
        onigLib: Promise.resolve({ createOnigScanner: (p) => new onig.OnigScanner(p), createOnigString: (s) => new onig.OnigString(s) }),
        loadGrammar: async (scope) => {
          const g = scopes.get(scope); if (!g) return null;
          const text = await A.nex.vsx.read(g.ext, g.path);
          return vsctm.parseRawGrammar(text, /\.json$/i.test(g.path) ? 'g.json' : 'g.plist');
        },
        getInjections: (scope) => [...scopes.entries()].filter(([, g]) => g.injectTo?.includes(scope)).map(([s]) => s)
      });
      return { vsctm, registry };
    })();
    return tmP;
  }
  function attachGrammar(lang, scopeName) {
    A.monaco.languages.onLanguage(lang, async () => {
      try {
        const { vsctm, registry } = await textmate();
        const grammar = await registry.loadGrammar(scopeName); if (!grammar) return;
        class St { constructor(r) { this.r = r; } clone() { return new St(this.r); } equals(o) { return o instanceof St && (o.r === this.r || (!!o.r && !!this.r && o.r.equals(this.r))); } }
        A.monaco.languages.setTokensProvider(lang, {
          getInitialState: () => new St(vsctm.INITIAL),
          tokenize: (line, state) => {
            const r = grammar.tokenizeLine(line, state.r, 300);
            return { tokens: r.tokens.map((tk) => ({ startIndex: tk.startIndex, scopes: tk.scopes[tk.scopes.length - 1] || '' })), endState: new St(r.ruleStack) };
          }
        });
      } catch (err) { console.warn('Gramática', scopeName, err); }
    });
  }
  const LANG_MAP = { javascriptreact: 'javascript', typescriptreact: 'typescript', jsonc: 'json', shellscript: 'shell', 'objective-c': 'objective-c' };
  const langId = (l) => LANG_MAP[l] || l;

  function regex(v) { try { return v ? new RegExp(typeof v === 'string' ? v : v.pattern, typeof v === 'object' ? (v.flags || '') : '') : undefined; } catch { return undefined; } }
  function languageConfig(cfg) {
    const pairs = (arr) => (arr || []).map((p) => (Array.isArray(p) ? { open: p[0], close: p[1] } : { open: p.open, close: p.close, notIn: p.notIn }));
    const out = { comments: cfg.comments, brackets: cfg.brackets, autoClosingPairs: pairs(cfg.autoClosingPairs), surroundingPairs: pairs(cfg.surroundingPairs), wordPattern: regex(cfg.wordPattern) };
    if (cfg.folding?.markers) out.folding = { markers: { start: regex(cfg.folding.markers.start), end: regex(cfg.folding.markers.end) }, offSide: cfg.folding.offSide };
    if (cfg.indentationRules) out.indentationRules = { increaseIndentPattern: regex(cfg.indentationRules.increaseIndentPattern), decreaseIndentPattern: regex(cfg.indentationRules.decreaseIndentPattern) };
    for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
    return out;
  }

  /* ---------- registra tudo de uma extensão ---------- */
  async function register(m) {
    installed.set(m.id, m);
    const disp = [];
    const known = new Set(A.monaco.languages.getLanguages().map((l) => l.id));
    const fresh = new Set();
    for (const l of m.languages) {
      if (!l.id) continue;
      if (!known.has(l.id)) { A.monaco.languages.register({ id: l.id, extensions: l.extensions, aliases: l.aliases, filenames: l.filenames }); known.add(l.id); fresh.add(l.id); }
      if (l.configuration && fresh.has(l.id)) { try { A.monaco.languages.setLanguageConfiguration(l.id, languageConfig(await readJson(m.id, l.configuration.replace(/^\.\//, '')))); } catch {} }
    }
    for (const g of m.grammars) {
      scopes.set(g.scopeName, { ext: m.id, path: g.path.replace(/^\.\//, ''), language: g.language, injectTo: g.injectTo });
      // só troca o realce de linguagens que o NEXCODE não tinha (as que já existem continuam como estão)
      if (g.language && fresh.has(g.language)) attachGrammar(g.language, g.scopeName);
    }
    for (const s of m.snippets) {
      try {
        const data = await readJson(m.id, s.path.replace(/^\.\//, ''));
        const items = Object.entries(data).filter(([, v]) => v && v.prefix && v.body).map(([name, v]) => ({ name, prefixes: Array.isArray(v.prefix) ? v.prefix : [v.prefix], body: Array.isArray(v.body) ? v.body.join('\n') : String(v.body), description: v.description || '' }));
        const langs = s.language ? String(s.language).split(',').map((x) => langId(x.trim())) : ['*'];
        for (const lang of langs) {
          disp.push(A.monaco.languages.registerCompletionItemProvider(lang, {
            provideCompletionItems(model, pos) {
              const w = model.getWordUntilPosition(pos), range = new A.monaco.Range(pos.lineNumber, w.startColumn, pos.lineNumber, w.endColumn);
              return { suggestions: items.flatMap((it) => it.prefixes.map((p) => ({ label: { label: p, description: it.name }, kind: A.monaco.languages.CompletionItemKind.Snippet, insertText: it.body, insertTextRules: A.monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet, documentation: { value: (it.description ? it.description + '\n\n' : '') + '```\n' + it.body + '\n```' }, detail: m.name, range, sortText: '~' + p }))) };
            }
          }));
        }
      } catch (err) { console.warn('Snippets', m.id, err); }
    }
    // ids só com letras, números e '-': o Monaco recusa ':' e '.' no nome do tema
  m.themes.forEach((th, i) => themeList.set(`vsx-${m.id.replace(/[^a-z0-9]/gi, '-')}-${i}`, { ext: m.id, label: th.label, uiTheme: th.uiTheme, path: th.path.replace(/^\.\//, '') }));
    for (const it of m.iconThemes) iconList.set(`${m.id}:${it.id}`, { ext: m.id, label: it.label, path: it.path.replace(/^\.\//, '') });
    disposers.set(m.id, disp);
  }
  function unregister(id) {
    for (const d of disposers.get(id) || []) { try { d.dispose(); } catch {} }
    disposers.delete(id); installed.delete(id);
    for (const [k, v] of [...themeList]) if (v.ext === id) themeList.delete(k);
    for (const [k, v] of [...iconList]) if (v.ext === id) iconList.delete(k);
    for (const [k, v] of [...scopes]) if (v.ext === id) scopes.delete(k);
    if (icon.key?.startsWith(id + ':')) setIconTheme('');
  }
  async function loadAll() {
    const list = await A.nex.vsx.list().catch(() => []);
    for (const m of list) { try { await register(m); } catch (err) { console.warn('Extensão', m.id, err); } }
    return list;
  }

  /* ---------- tema de ícones de arquivos ---------- */
  const icon = { key: '', def: null, dir: '', ext: '', urls: new Map(), pending: new Set(), timer: 0 };
  async function setIconTheme(key) {
    icon.key = ''; icon.def = null; icon.urls.clear();
    const it = iconList.get(key);
    if (it) { icon.def = await readJson(it.ext, it.path); icon.dir = dirOf(it.path); icon.ext = it.ext; icon.key = key; }
    A.onIcons();
  }
  function iconFor(name, isDir, open, lang) {
    const d = icon.def; if (!d) return null;
    const low = name.toLowerCase();
    let id = null;
    if (isDir) id = (open ? d.folderNamesExpanded?.[low] : null) || d.folderNames?.[low] || (open ? d.folderExpanded : d.folder);
    else {
      id = d.fileNames?.[low] || d.fileNames?.[name];
      const parts = low.split('.');
      for (let i = 1; !id && i < parts.length; i++) id = d.fileExtensions?.[parts.slice(i).join('.')];
      if (!id && lang) id = d.languageIds?.[lang];
      if (!id) id = d.file;
    }
    const def = id && d.iconDefinitions?.[id]; if (!def?.iconPath) return null;
    const rel = joinPath(icon.dir, def.iconPath);
    const url = icon.urls.get(rel);
    if (url) return `<img class="fi xi" src="${url}" alt="" width="16" height="16">`;
    if (!icon.pending.has(rel)) { icon.pending.add(rel); clearTimeout(icon.timer); icon.timer = setTimeout(flushIcons, 20); }
    return null;
  }
  async function flushIcons() {
    const rels = [...icon.pending]; icon.pending.clear(); if (!rels.length || !icon.ext) return;
    const map = await A.nex.vsx.images(icon.ext, rels).catch(() => ({}));
    for (const [rel, url] of Object.entries(map)) icon.urls.set(rel, url);
    A.onIcons();
  }

  const api = {
    init(o) { A = o; },
    loadAll, register, unregister, jsonc, plist, convertTheme, themeObject, setIconTheme, iconFor,
    installed: () => [...installed.values()],
    themes: () => [...themeList.entries()].map(([key, v]) => ({ key, label: v.label, ext: v.ext })),
    iconThemes: () => [...iconList.entries()].map(([key, v]) => ({ key, label: v.label, ext: v.ext })),
    iconKey: () => icon.key
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NexVsx = api;
})(typeof window !== 'undefined' ? window : globalThis);
