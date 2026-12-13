// NEXCODE — alinhamento automático: ao colar, enquanto digita e no "Formatar documento"
(() => {
/* Linguagens que o Monaco já formata sozinho */
const NATIVE = new Set(['javascript', 'typescript', 'html', 'css', 'scss', 'less', 'json', 'handlebars', 'razor']);
/* Linguagens com chaves { } que o NEXCODE formata */
const BRACE = ['java', 'csharp', 'cpp', 'c', 'go', 'rust', 'php', 'dart', 'kotlin', 'swift', 'scala', 'objective-c'];

/* Calcula o recuo certo de cada linha olhando as chaves, parênteses e colchetes */
function braceIndent(lines, tab, lang) {
  const out = []; let depth = 0, inBlock = false;
  for (const raw of lines) {
    const t = raw.trim();
    if (!t) { out.push(''); continue; }
    if (inBlock) { out.push(' '.repeat(tab * depth) + (t.startsWith('*') ? ' ' : '') + t); if (t.includes('*/')) inBlock = false; continue; }
    let lead = 0; for (const ch of t) { if ('})]'.includes(ch)) lead++; else break; }
    out.push(' '.repeat(tab * Math.max(0, depth - lead)) + t);
    let q = null;
    for (let i = 0; i < t.length; i++) {
      const ch = t[i], nx = t[i + 1];
      if (q) { if (ch === '\\') i++; else if (ch === q) q = null; continue; }
      if (ch === '/' && nx === '/') break;
      if (ch === '#' && lang === 'php') break;
      if (ch === '/' && nx === '*') { const end = t.indexOf('*/', i + 2); if (end < 0) { inBlock = true; break; } i = end + 1; continue; }
      if (ch === '"' || ch === "'" || ch === '`') { q = ch; continue; }
      if ('{(['.includes(ch)) depth++;
      else if ('})]'.includes(ch)) depth = Math.max(0, depth - 1);
    }
  }
  return out;
}
function edits(model, from, to, monaco) {
  const tab = model.getOptions().tabSize;
  const lines = model.getLinesContent().map((l) => l.replace(/\t/g, ' '.repeat(tab)));
  const fixed = braceIndent(lines, tab, model.getLanguageId());
  const res = [];
  for (let i = from; i <= to; i++) {
    const cur = model.getLineContent(i);
    if (fixed[i - 1] !== cur) res.push({ range: new monaco.Range(i, 1, i, cur.length + 1), text: fixed[i - 1] });
  }
  return res;
}

/* Ao colar em linguagens sem formatador (Python, YAML…): mantém o recuo relativo do trecho e encaixa onde colou */
function reindentPaste(editor, range, monaco) {
  const model = editor.getModel();
  if (!model || range.startLineNumber === range.endLineNumber) return;
  const tab = model.getOptions().tabSize;
  const exp = (s) => s.replace(/\t/g, ' '.repeat(tab));
  const firstLine = model.getLineContent(range.startLineNumber);
  const prefix = firstLine.slice(0, range.startColumn - 1);
  if (prefix.trim()) return; // colou no meio de uma linha: não mexe
  const target = exp(prefix);
  const pastedFirst = exp(firstLine.slice(range.startColumn - 1));
  const firstWs = pastedFirst.match(/^\s*/)[0].length;
  const rest = [];
  for (let i = range.startLineNumber + 1; i <= range.endLineNumber; i++) rest.push(exp(model.getLineContent(i)));
  const inds = rest.filter((l) => l.trim()).map((l) => l.match(/^\s*/)[0].length);
  const restMin = inds.length ? Math.min(...inds) : 0;
  const nextInd = inds.length ? inds[0] : 0;
  let base;
  if (firstWs > 0) base = firstWs;
  else if (/[:{(\[]\s*$/.test(pastedFirst) && inds.length) base = restMin < nextInd ? restMin : Math.max(0, nextInd - tab);
  else base = restMin;
  const out = [{ range: new monaco.Range(range.startLineNumber, 1, range.startLineNumber, firstLine.length + 1), text: target + pastedFirst.trim() }];
  rest.forEach((l, k) => {
    const ln = range.startLineNumber + 1 + k;
    const ind = l.match(/^\s*/)[0].length;
    const text = l.trim() ? ' '.repeat(target.length + Math.max(0, ind - base)) + l.trim() : '';
    if (text !== model.getLineContent(ln)) out.push({ range: new monaco.Range(ln, 1, ln, model.getLineContent(ln).length + 1), text });
  });
  editor.pushUndoStop();
  editor.executeEdits('nexcode-colar', out);
  editor.pushUndoStop();
}

function install(monaco, getS) {
  for (const lang of BRACE) {
    monaco.languages.registerDocumentFormattingEditProvider(lang, { provideDocumentFormattingEdits: (m) => edits(m, 1, m.getLineCount(), monaco) });
    monaco.languages.registerDocumentRangeFormattingEditProvider(lang, { provideDocumentRangeFormattingEdits: (m, r) => edits(m, r.startLineNumber, r.endLineNumber, monaco) });
    monaco.languages.registerOnTypeFormattingEditProvider(lang, {
      autoFormatTriggerCharacters: ['}', ';', '\n'],
      provideOnTypeFormattingEdits: (m, pos, ch) => (getS().formatOnType ? edits(m, Math.max(1, pos.lineNumber - (ch === '\n' ? 1 : 0)), pos.lineNumber, monaco).filter((e) => !(ch === '\n' && e.range.startLineNumber === pos.lineNumber && !m.getLineContent(pos.lineNumber).trim())) : [])
    });
  }
  return function attach(editor) {
    editor.onDidPaste((e) => {
      const S = getS(); const model = editor.getModel();
      if (!S.formatOnPaste || !model) return;
      const lang = model.getLanguageId();
      if (NATIVE.has(lang) || BRACE.includes(lang)) return; // o próprio editor formata (formatOnPaste)
      setTimeout(() => reindentPaste(editor, e.range, monaco), 0);
    });
  };
}
window.NexFormat = { install, braceIndent };
})();
