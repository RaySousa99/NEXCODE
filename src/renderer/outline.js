/* NEXCODE — estrutura do arquivo (funções, classes, seções…) para o painel "Estrutura".
   JavaScript/TypeScript usam o próprio TypeScript do editor (no app); as outras linguagens são lidas aqui. */
(function (root) {
  'use strict';
  const sym = (name, kind, line, depth = 0, detail = '') => ({ name: String(name).trim().slice(0, 120), kind, line, depth, detail });

  function python(lines) {
    const out = [], stack = [];
    lines.forEach((s, i) => {
      const m = /^(\s*)(async\s+def|def|class)\s+([A-Za-z_]\w*)\s*(\([^)]*\)?)?/.exec(s);
      if (!m) { const v = /^([A-Z_][A-Z0-9_]{2,})\s*=/.exec(s); if (v) out.push(sym(v[1], 'const', i + 1)); return; }
      const ind = m[1].replace(/\t/g, '    ').length;
      while (stack.length && stack.at(-1) >= ind) stack.pop();
      const kind = m[2] === 'class' ? 'class' : stack.length ? 'method' : 'function';
      out.push(sym(m[3], kind, i + 1, stack.length, m[2] === 'class' ? '' : (m[4] || '()').replace(/\s+/g, ' ').slice(0, 60)));
      stack.push(ind);
    });
    return out;
  }
  function html(lines) {
    const out = [];
    lines.forEach((s, i) => {
      const re = /<(h[1-6]|section|header|nav|main|footer|form|article|aside|template|script|style)\b([^>]*)>/gi; let m;
      while ((m = re.exec(s))) {
        const tag = m[1].toLowerCase(), id = /\bid\s*=\s*["']([^"']+)/.exec(m[2])?.[1], cls = /\bclass\s*=\s*["']([^"']+)/.exec(m[2])?.[1];
        if (/^h[1-6]$/.test(tag)) { const text = s.slice(m.index + m[0].length).replace(/<\/h[1-6]>.*$/i, '').replace(/<[^>]+>/g, '').trim(); out.push(sym(text || tag, 'heading', i + 1, +tag[1] - 1, tag)); }
        else out.push(sym(`<${tag}>${id ? ' #' + id : cls ? ' .' + cls.split(/\s+/)[0] : ''}`, tag === 'script' || tag === 'style' ? 'code' : 'element', i + 1, 0));
      }
    });
    return out;
  }
  function css(lines) {
    const out = []; let depth = 0;
    lines.forEach((s, i) => {
      const clean = s.replace(/\/\*.*?\*\//g, '');
      const m = /^\s*([^{};/][^{};]*?)\s*\{/.exec(clean);
      if (m && !/^\s*[\w-]+\s*:/.test(m[1])) out.push(sym(m[1].replace(/\s+/g, ' '), m[1].startsWith('@') ? 'at' : 'selector', i + 1, depth));
      depth = Math.max(0, depth + (clean.match(/\{/g) || []).length - (clean.match(/\}/g) || []).length);
    });
    return out;
  }
  function markdown(lines) {
    const out = []; let fence = false;
    lines.forEach((s, i) => { if (/^\s*```/.test(s)) fence = !fence; if (fence) return; const m = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(s); if (m) out.push(sym(m[2], 'heading', i + 1, m[1].length - 1)); });
    return out;
  }
  function json(text) {
    try {
      const data = JSON.parse(text), out = [], lines = text.split('\n');
      const lineOf = (k, from = 0) => { const i = lines.findIndex((l, n) => n >= from && l.includes(JSON.stringify(k))); return i < 0 ? 1 : i + 1; };
      for (const k of Object.keys(data && typeof data === 'object' && !Array.isArray(data) ? data : {}).slice(0, 300)) {
        const v = data[k], line = lineOf(k);
        out.push(sym(k, v && typeof v === 'object' ? 'object' : 'key', line, 0, v && typeof v === 'object' ? '' : String(v).slice(0, 40)));
        if (v && typeof v === 'object' && !Array.isArray(v)) for (const k2 of Object.keys(v).slice(0, 100)) out.push(sym(k2, 'key', lineOf(k2, line - 1), 1, typeof v[k2] === 'object' ? '' : String(v[k2]).slice(0, 40)));
      }
      return out;
    } catch { return []; }
  }
  /* linguagens com chaves { }: Go, Rust, PHP, Java, Kotlin, C#, Dart, C/C++, Swift */
  const BRACE = {
    go: [[/^func\s+(\([^)]*\)\s*)?([A-Za-z_]\w*)/, (m) => [m[2], m[1] ? 'method' : 'function']], [/^type\s+([A-Za-z_]\w*)\s+(struct|interface)/, (m) => [m[1], m[2] === 'struct' ? 'class' : 'interface']]],
    rust: [[/^\s*(?:pub(?:\([^)]*\))?\s+)?(?:async\s+)?fn\s+([A-Za-z_]\w*)/, (m) => [m[1], 'function']], [/^\s*(?:pub\s+)?(struct|enum|trait|mod)\s+([A-Za-z_]\w*)/, (m) => [m[2], m[1] === 'mod' ? 'module' : 'class']], [/^\s*impl(?:<[^>]*>)?\s+(.+?)\s*\{/, (m) => ['impl ' + m[1], 'class']]],
    php: [[/^\s*(?:abstract\s+|final\s+)?(class|interface|trait)\s+([A-Za-z_]\w*)/, (m) => [m[2], 'class']], [/^\s*(?:(?:public|private|protected|static)\s+)*function\s+&?([A-Za-z_]\w*)/, (m) => [m[1], 'function']]],
    java: [[/^\s*(?:public|private|protected|static|final|abstract|sealed|\s)*(class|interface|enum|record)\s+([A-Za-z_]\w*)/, (m) => [m[2], 'class']], [/^\s*(?:public|private|protected|static|final|synchronized|\s)+[\w<>[\],\s]+\s+([a-zA-Z_]\w*)\s*\([^)]*\)\s*(\{|throws)/, (m) => [m[1], 'method']]],
    kotlin: [[/^\s*(?:data\s+|sealed\s+|open\s+|abstract\s+)?(class|object|interface)\s+([A-Za-z_]\w*)/, (m) => [m[2], 'class']], [/^\s*(?:private\s+|public\s+|override\s+|suspend\s+)*fun\s+(?:<[^>]*>\s*)?([A-Za-z_][\w.]*)/, (m) => [m[1], 'function']]],
    csharp: [[/^\s*(?:public|private|protected|internal|static|sealed|abstract|partial|\s)*(class|interface|struct|enum|record)\s+([A-Za-z_]\w*)/, (m) => [m[2], 'class']], [/^\s*(?:public|private|protected|internal|static|async|override|virtual|\s)+[\w<>[\],?\s]+\s+([A-Za-z_]\w*)\s*\([^)]*\)\s*(\{|=>)?\s*$/, (m) => [m[1], 'method']]],
    dart: [[/^\s*(?:abstract\s+)?(class|mixin|enum|extension)\s+([A-Za-z_]\w*)/, (m) => [m[2], 'class']], [/^\s*(?:static\s+|Future<[^>]*>\s+|void\s+|[A-Z]\w*(?:<[^>]*>)?\s+)([a-zA-Z_]\w*)\s*\([^)]*\)\s*(async\s*)?\{/, (m) => [m[1], 'method']]],
    cpp: [[/^\s*(class|struct|namespace)\s+([A-Za-z_]\w*)/, (m) => [m[2], m[1] === 'namespace' ? 'module' : 'class']], [/^[A-Za-z_][\w:<>*&\s]*\s+\**([A-Za-z_][\w:~]*)\s*\([^;]*\)\s*(const)?\s*\{?\s*$/, (m) => [m[1], 'function']]],
    swift: [[/^\s*(?:public\s+|private\s+|final\s+)*(class|struct|enum|protocol|extension)\s+([A-Za-z_]\w*)/, (m) => [m[2], 'class']], [/^\s*(?:public\s+|private\s+|static\s+|override\s+|@\w+\s+)*func\s+([A-Za-z_]\w*)/, (m) => [m[1], 'function']]]
  };
  const ALIAS = { c: 'cpp', 'objective-c': 'cpp', scala: 'java' };
  function brace(lines, lang) {
    const rules = BRACE[ALIAS[lang] || lang]; const out = []; let depth = 0;
    lines.forEach((s, i) => {
      const code = s.replace(/\/\/.*$/, '').replace(/"(?:[^"\\]|\\.)*"/g, '""');
      for (const [re, f] of rules) { const m = re.exec(code); if (m && !/^\s*(if|for|while|switch|return|else|catch)\b/.test(code)) { const [name, kind] = f(m); out.push(sym(name, kind, i + 1, Math.min(depth, 4))); break; } }
      depth = Math.max(0, depth + (code.match(/\{/g) || []).length - (code.match(/\}/g) || []).length);
    });
    return out;
  }
  /* JavaScript/TypeScript sem o TypeScript (reserva quando ele demora): classes, funções, métodos e constantes */
  function js(lines) {
    const out = []; let depth = 0; const classDepth = [];
    lines.forEach((s, i) => {
      const code = s.replace(/\/\/.*$/, '');
      let m;
      if ((m = /^\s*(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)/.exec(code))) { out.push(sym(m[1], 'class', i + 1, depth)); classDepth.push(depth + 1); }
      else if ((m = /^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)/.exec(code))) out.push(sym(m[1], 'function', i + 1, depth));
      else if ((m = /^\s*(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/.exec(code))) out.push(sym(m[1], 'function', i + 1, depth));
      else if (depth === 0 && (m = /^\s*(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*=/.exec(code))) out.push(sym(m[1], 'const', i + 1, 0));
      else if (classDepth.length && depth === classDepth.at(-1) && (m = /^\s*(?:static\s+|async\s+|get\s+|set\s+|#)*([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{/.exec(code)) && !/^(if|for|while|switch|catch)$/.test(m[1])) out.push(sym(m[1], 'method', i + 1, depth));
      depth = Math.max(0, depth + (code.match(/\{/g) || []).length - (code.match(/\}/g) || []).length);
      while (classDepth.length && depth < classDepth.at(-1)) classDepth.pop();
    });
    return out;
  }
  function yaml(lines) { const out = []; lines.forEach((s, i) => { const m = /^(\s*)([A-Za-z0-9_.-]+):(\s|$)/.exec(s); if (m && m[1].length <= 4) out.push(sym(m[2], 'key', i + 1, m[1].length / 2)); }); return out; }

  /* entrada: id da linguagem do Monaco e o texto */
  function parse(lang, text) {
    const lines = String(text).split(/\r?\n/);
    if (lines.length > 30000) return [];
    if (lang === 'python') return python(lines);
    if (lang === 'html' || lang === 'django-html' || lang === 'vue' || lang === 'php' && !/<\?php/.test(text)) return html(lines);
    if (/^(css|scss|less|sass)$/.test(lang)) return css(lines);
    if (lang === 'markdown') return markdown(lines);
    if (lang === 'json' || lang === 'jsonc') return json(text);
    if (lang === 'yaml') return yaml(lines);
    if (lang === 'javascript' || lang === 'typescript') return js(lines);
    if (BRACE[ALIAS[lang] || lang]) return brace(lines, lang);
    return null; // linguagem sem leitor aqui
  }
  /* árvore de navegação do TypeScript -> lista plana */
  const TS_KIND = { class: 'class', interface: 'interface', function: 'function', method: 'method', 'local function': 'function', const: 'const', let: 'var', var: 'var', enum: 'class', type: 'interface', module: 'module', property: 'key', getter: 'method', setter: 'method', constructor: 'method', alias: 'var' };
  function fromNavTree(tree, lineOf) {
    const out = [];
    const walk = (n, depth) => {
      // o TypeScript devolve em ordem alfabética: aqui fica na ordem do arquivo
      for (const c of [...(n.childItems || [])].sort((x, y) => (x.spans?.[0]?.start || 0) - (y.spans?.[0]?.start || 0))) {
        const kind = TS_KIND[c.kind];
        if (!kind || c.text === '<function>' || (kind === 'key' && depth === 0)) { if (c.childItems) walk(c, depth); continue; }
        out.push(sym(c.text, kind, lineOf(c.spans?.[0]?.start || 0), depth));
        if (c.childItems && depth < 5) walk(c, depth + 1);
      }
    };
    walk(tree, 0);
    return out;
  }

  const api = { parse, fromNavTree };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NexOutline = api;
})(typeof window !== 'undefined' ? window : globalThis);
