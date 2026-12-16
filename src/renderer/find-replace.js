/* NEXCODE — buscar e substituir em todos os arquivos (lógica pura, usada no app e nos testes) */
(function (root) {
  'use strict';

  /* monta a expressão de busca; erro de regex vira { error } */
  function buildRegex({ q, regex = false, matchCase = false, word = false }) {
    if (!q) return { error: 'empty' };
    let src = regex ? q : q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (word) src = `(?<![\\p{L}\\p{N}_])(?:${src})(?![\\p{L}\\p{N}_])`;
    try { return { re: new RegExp(src, 'gu' + (matchCase ? '' : 'i')) }; } catch (e) { return { error: e.message }; }
  }

  /* arquivos a incluir: "*.html, src/, *.css" (vazio = todos) */
  function includeFilter(spec) {
    const parts = String(spec || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (!parts.length) return () => true;
    const tests = parts.map((p) => {
      if (p.endsWith('/')) return (f) => f.startsWith(p) || f.includes('/' + p);
      const re = new RegExp('(^|/)' + p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*').replace(/\?/g, '[^/]') + '$', 'i');
      return (f) => re.test(f);
    });
    return (f) => tests.some((t) => t(f));
  }

  /* ocorrências num texto: [{ line, col, len, offset, lineText }] (line/col começam em 1) */
  function findInText(text, re, limit = 5000) {
    const out = [];
    const starts = [0];
    for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) starts.push(i + 1);
    re.lastIndex = 0;
    let m, lo = 0;
    while ((m = re.exec(text)) && out.length < limit) {
      if (m[0].length === 0) { re.lastIndex++; continue; }
      while (lo + 1 < starts.length && starts[lo + 1] <= m.index) lo++;
      const end = lo + 1 < starts.length ? starts[lo + 1] - 1 : text.length;
      out.push({ line: lo + 1, col: m.index - starts[lo] + 1, len: m[0].length, offset: m.index, lineText: text.slice(starts[lo], end).replace(/\r$/, '') });
    }
    return out;
  }

  /* texto da substituição para uma ocorrência ($1, $& etc. só com regex) */
  function replacementFor(match, re, replacement, regex) {
    if (!regex) return replacement;
    const one = new RegExp(re.source, re.flags.replace('g', ''));
    return match.replace(one, replacement);
  }

  /* aplica a substituição só nas ocorrências escolhidas (por offset). Devolve { text, count } */
  function replaceInText(text, re, replacement, { regex = false, only = null } = {}) {
    re.lastIndex = 0;
    let count = 0;
    const out = text.replace(re, (...args) => {
      const match = args[0], offset = args.find((a) => typeof a === 'number');
      if (match.length === 0 || (only && !only.has(offset))) return match;
      count++;
      return replacementFor(match, re, replacement, regex);
    });
    return { text: out, count };
  }

  /* prévia de uma linha: antes e depois da ocorrência */
  function preview(m, re, replacement, regex, max = 70) {
    const a = m.col - 1, b = a + m.len;
    const before = m.lineText.slice(Math.max(0, a - 28), a), match = m.lineText.slice(a, b), after = m.lineText.slice(b, b + max);
    return { before: (a > 28 ? '…' : '') + before.trimStart(), match, after, repl: replacement == null ? null : replacementFor(match, re, replacement, regex) };
  }

  const api = { buildRegex, includeFilter, findInText, replaceInText, preview };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NexFind = api;
})(typeof window !== 'undefined' ? window : globalThis);
