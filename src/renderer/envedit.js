/* NEXCODE — editor do .env: as variáveis numa tabela, com senhas e chaves escondidas.
   Edita o mesmo texto do arquivo (comentários e linhas em branco continuam onde estavam). */
(function (root) {
  'use strict';
  const SECRET = /(KEY|SECRET|TOKEN|PASS|PWD|PRIVATE|CREDENTIAL|AUTH|DSN|DATABASE_URL|_URI$|SENHA|CHAVE)/i;
  const KEY_OK = /^[A-Za-z_][A-Za-z0-9_.-]*$/;

  /* texto -> linhas; cada variável guarda onde está */
  function parse(text) {
    const lines = String(text).split(/\r?\n/);
    return lines.map((raw, i) => {
      const m = /^(\s*)(export\s+)?([^=#\s][^=]*?)\s*=\s*(.*)$/.exec(raw);
      if (!m || /^\s*#/.test(raw)) return { i, raw, kind: raw.trim() ? 'comment' : 'blank' };
      let v = m[4], quote = '';
      if (/^"/.test(v)) { quote = '"'; const end = v.lastIndexOf('"'); v = end > 0 ? v.slice(1, end).replace(/\\n/g, '\n').replace(/\\"/g, '"') : v.slice(1); }
      else if (/^'/.test(v)) { quote = "'"; const end = v.lastIndexOf("'"); v = end > 0 ? v.slice(1, end) : v.slice(1); }
      else v = v.replace(/\s+#.*$/, '').trim();
      return { i, raw, kind: 'var', key: m[3].trim(), value: v, quote, exp: !!m[2] };
    });
  }
  const needsQuote = (v) => /[\s#'"\\]|^$/.test(v) && v !== '';
  function line(e) {
    const v = e.value ?? '';
    const val = e.quote === "'" && !v.includes("'") ? `'${v}'` : (e.quote || needsQuote(v)) ? `"${v.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"` : v;
    return `${e.exp ? 'export ' : ''}${e.key}=${val}`;
  }
  function serialize(entries, eol = '\n') { return entries.map((e) => (e.kind === 'var' ? (e.changed ? line(e) : e.raw) : e.raw)).join(eol); }
  /* avisos: chaves repetidas, nomes inválidos, faltando em relação ao .env.example */
  function check(entries, exampleText) {
    const vars = entries.filter((e) => e.kind === 'var');
    const seen = new Map(), dup = new Set(), bad = [];
    for (const e of vars) { if (seen.has(e.key)) dup.add(e.key); seen.set(e.key, e); if (!KEY_OK.test(e.key)) bad.push(e.key); }
    const missing = exampleText ? parse(exampleText).filter((e) => e.kind === 'var' && !seen.has(e.key)).map((e) => e.key) : [];
    return { dup: [...dup], bad, missing };
  }
  const isSecret = (key) => SECRET.test(key);
  const api = { parse, serialize, check, isSecret, line, KEY_OK };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NexEnv = api;
})(typeof window !== 'undefined' ? window : globalThis);
