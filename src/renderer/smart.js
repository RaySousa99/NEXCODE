// NEXCODE — sugestões de linha (Tab aceita) e correção automática, para todas as linguagens
(() => {
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const TAGS = ['html', 'head', 'body', 'title', 'meta', 'link', 'script', 'style', 'main', 'header', 'footer', 'nav', 'section', 'article', 'aside', 'div', 'span', 'p', 'a', 'img', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'form', 'input', 'button', 'label', 'select', 'option', 'textarea', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'strong', 'em', 'small', 'br', 'hr', 'video', 'audio', 'source', 'canvas', 'svg', 'iframe', 'figure', 'figcaption', 'blockquote', 'code', 'pre', 'details', 'summary', 'dialog', 'template', 'picture'];
const CSS_PROPS = ['display', 'position', 'top', 'right', 'bottom', 'left', 'width', 'height', 'min-height', 'max-width', 'margin', 'padding', 'border', 'border-radius', 'background', 'background-color', 'color', 'font-family', 'font-size', 'font-weight', 'line-height', 'text-align', 'text-decoration', 'justify-content', 'align-items', 'flex-direction', 'flex-wrap', 'gap', 'grid-template-columns', 'place-items', 'overflow', 'cursor', 'opacity', 'transition', 'transform', 'box-shadow', 'box-sizing', 'z-index', 'object-fit'];
const CSS_VAL = { display: 'flex;', position: 'relative;', color: '#E2E8F0;', background: '#0B1120;', 'background-color': '#0B1120;', 'font-size': '16px;', 'font-weight': '600;', 'font-family': 'system-ui, sans-serif;', margin: '0;', padding: '16px;', 'justify-content': 'center;', 'align-items': 'center;', 'flex-direction': 'column;', 'flex-wrap': 'wrap;', gap: '8px;', 'border-radius': '8px;', border: '1px solid #263449;', width: '100%;', height: '100%;', 'min-height': '100vh;', 'max-width': '1200px;', 'text-align': 'center;', 'text-decoration': 'none;', cursor: 'pointer;', 'box-sizing': 'border-box;', transition: 'all 0.2s ease;', overflow: 'hidden;', 'line-height': '1.5;', 'place-items': 'center;', 'grid-template-columns': 'repeat(3, 1fr);', opacity: '1;', 'z-index': '10;', 'box-shadow': '0 4px 12px rgba(0, 0, 0, 0.3);', transform: 'translateY(-2px);', 'object-fit': 'cover;' };

/* Palavras conhecidas por linguagem: base para corrigir erros de digitação */
const WORDS = {
  html: TAGS.concat(['class', 'href', 'src', 'alt', 'type', 'name', 'value', 'placeholder', 'charset', 'content', 'lang', 'rel', 'style', 'action', 'method', 'required', 'disabled', 'checked', 'width', 'height', 'target']),
  css: CSS_PROPS.concat(['flex', 'grid', 'block', 'inline', 'none', 'center', 'relative', 'absolute', 'fixed', 'sticky', 'hidden', 'pointer', 'solid', 'bold', 'normal', 'auto', 'inherit', 'column', 'wrap', 'space-between', 'transparent', 'important']),
  javascript: ['function', 'return', 'const', 'let', 'var', 'if', 'else', 'for', 'while', 'switch', 'case', 'break', 'continue', 'class', 'extends', 'constructor', 'import', 'export', 'default', 'async', 'await', 'new', 'this', 'true', 'false', 'null', 'undefined', 'typeof', 'console', 'log', 'error', 'document', 'window', 'getElementById', 'querySelector', 'querySelectorAll', 'addEventListener', 'textContent', 'innerHTML', 'length', 'push', 'forEach', 'map', 'filter', 'reduce', 'JSON', 'stringify', 'parse', 'fetch', 'then', 'catch', 'try', 'finally', 'throw', 'Promise', 'setTimeout', 'setInterval', 'localStorage', 'Math', 'random', 'floor', 'require', 'module', 'exports'],
  python: ['def', 'return', 'if', 'elif', 'else', 'for', 'while', 'in', 'not', 'and', 'import', 'from', 'class', 'self', 'True', 'False', 'None', 'print', 'input', 'range', 'len', 'str', 'int', 'float', 'list', 'dict', 'tuple', 'append', 'open', 'with', 'try', 'except', 'finally', 'raise', 'lambda', 'yield', 'pass', 'break', 'continue', 'global', 'format', 'items', 'keys', 'values', 'enumerate', 'sorted'],
  java: ['public', 'private', 'protected', 'static', 'void', 'class', 'return', 'String', 'System', 'println', 'print', 'new', 'import', 'package', 'extends', 'implements', 'interface', 'boolean', 'double', 'final', 'while', 'switch', 'break', 'continue', 'this', 'null', 'true', 'false', 'args', 'main'],
  kotlin: ['fun', 'val', 'var', 'class', 'return', 'println', 'print', 'when', 'else', 'while', 'import', 'package', 'object', 'override', 'private', 'public', 'String', 'null', 'true', 'false'],
  csharp: ['using', 'namespace', 'class', 'public', 'private', 'static', 'void', 'string', 'return', 'Console', 'WriteLine', 'ReadLine', 'new', 'var', 'while', 'foreach', 'switch', 'break', 'true', 'false', 'null'],
  cpp: ['include', 'iostream', 'string', 'vector', 'return', 'using', 'namespace', 'std', 'cout', 'endl', 'class', 'public', 'private', 'void', 'while', 'switch', 'break', 'const', 'true', 'false', 'nullptr'],
  go: ['package', 'import', 'func', 'return', 'var', 'const', 'type', 'struct', 'for', 'range', 'if', 'else', 'switch', 'case', 'break', 'fmt', 'Println', 'Printf', 'main', 'string', 'true', 'false', 'nil'],
  rust: ['fn', 'let', 'mut', 'return', 'struct', 'impl', 'enum', 'match', 'while', 'loop', 'println', 'String', 'Vec', 'use', 'pub', 'true', 'false', 'Some', 'None', 'Ok', 'Err'],
  php: ['echo', 'function', 'return', 'class', 'public', 'private', 'static', 'array', 'foreach', 'while', 'require', 'include', 'true', 'false', 'null', 'isset', 'empty', 'count'],
  dart: ['void', 'main', 'class', 'return', 'final', 'const', 'print', 'import', 'extends', 'override', 'Widget', 'build', 'context', 'StatelessWidget', 'StatefulWidget', 'MaterialApp', 'Scaffold', 'Center', 'Text', 'true', 'false', 'null']
};
WORDS.typescript = WORDS.javascript.concat(['interface', 'type', 'string', 'number', 'boolean', 'enum', 'implements', 'readonly', 'private', 'public']);

/* Sugestões do resto da linha: [regex no texto antes do cursor, sugestão (snippet; $0 = onde o cursor fica)] */
const C_IF = [[/^\s*if$/, ' (${1:condicao}) {\n\t$0\n}'], [/^\s*while$/, ' (${1:condicao}) {\n\t$0\n}'], [/^\s*else$/, ' {\n\t$0\n}']];
const RULES = {
  html: [
    [/^\s*<!$/, 'DOCTYPE html>'], [/^\s*<!D$/, 'OCTYPE html>'],
    [/<input$/, ' type="text" name="${1}" placeholder="${2}">'],
    [/<img$/, ' src="${1}" alt="${2}">'], [/<a$/, ' href="${1:#}">${2}</a>'],
    [/<link$/, ' rel="stylesheet" href="${1:style.css}">'], [/<script$/, ' src="${1:script.js}"></script>'],
    [/<meta$/, ' name="viewport" content="width=device-width, initial-scale=1">'],
    [/<button$/, ' type="button">${1}</button>'], [/<form$/, ' action="${1}" method="post">'],
    [/<label$/, ' for="${1}">${2}</label>'], [/<select$/, ' name="${1}">\n\t<option value="${2}">${3}</option>\n</select>'],
    [/<(div|p|span|h[1-6]|section|main|header|footer|nav|ul|ol|li|article|aside|strong|em|title|textarea|table|tr|td|th|small|figure|code|pre)$/, '>$0</{{1}}>'],
    [/<(div|section|p|span|ul|button)\s+class$/, '="${1}">$0</{{1}}>'],
    [/\s(class|id|href|src|alt|type|name|for)$/, '="$0"']
  ],
  css: [
    [/^\s*([a-z-]+)\s*:\s*$/, (m) => CSS_VAL[m[1]] || null],
    [/^\s*([a-z][a-z-]{1,})$/, (m) => { const p = CSS_PROPS.find((x) => x.startsWith(m[1]) && x !== m[1]); return p ? p.slice(m[1].length) + ': ' + (CSS_VAL[p] || '$0;') : null; }],
    [/^\s*[.#]?[\w-]+$/, ' {\n\t$0\n}']
  ],
  javascript: [
    [/console\.$/, 'log($0);'], [/console\.l$/, 'og($0);'], [/console\.log\($/, '$0);'],
    [/document\.$/, 'querySelector("${1}")'], [/document\.getE$/, 'lementById("${1}")'], [/document\.q$/, 'uerySelector("${1}")'],
    [/\.addEventListener\($/, '"${1:click}", (e) => {\n\t$0\n});'], [/\.addE$/, 'ventListener("${1:click}", (e) => {\n\t$0\n});'],
    [/^\s*function$/, ' ${1:nome}(${2}) {\n\t$0\n}'], [/^\s*(async\s+)?function\s+\w+$/, '(${1}) {\n\t$0\n}'],
    [/^\s*for$/, ' (let i = 0; i < ${1:lista}.length; i++) {\n\t$0\n}'],
    [/^\s*(const|let)\s+\w+$/, ' = $0;'], [/^\s*class\s+\w+$/, ' {\n\tconstructor(${1}) {\n\t\t$0\n\t}\n}'],
    [/^\s*import$/, ' ${1} from "${2}";'], [/^\s*return$/, ' $0;'], [/^\s*try$/, ' {\n\t$0\n} catch (erro) {\n\tconsole.error(erro);\n}'],
    [/\.then$/, '((${1:resposta}) => {\n\t$0\n});'], [/=>$/, ' {\n\t$0\n}'],
    ...C_IF
  ],
  python: [
    [/^\s*def$/, ' ${1:nome}(${2}):\n\t$0'], [/^\s*def\s+\w+$/, '(${1}):\n\t$0'],
    [/^\s*if$/, ' ${1:condicao}:\n\t$0'], [/^\s*elif$/, ' ${1:condicao}:\n\t$0'], [/^\s*else$/, ':\n\t$0'],
    [/^\s*for$/, ' ${1:item} in ${2:lista}:\n\t$0'], [/^\s*for\s+\w+$/, ' in ${1:lista}:\n\t$0'],
    [/^\s*while$/, ' ${1:condicao}:\n\t$0'], [/^\s*class\s+\w+$/, ':\n\tdef __init__(self${1}):\n\t\t$0'],
    [/\bprint$/, '($0)'], [/\bprint\($/, '$0)'], [/\binput$/, '("${1}")'], [/^\s*from\s+\w+$/, ' import $0'],
    [/^\s*if __name__$/, ' == "__main__":\n\t$0'], [/^\s*try$/, ':\n\t$0\nexcept Exception as erro:\n\tprint(erro)'],
    [/^\s*with open$/, '("${1:arquivo.txt}", "r", encoding="utf-8") as f:\n\t$0']
  ],
  java: [[/System\.$/, 'out.println($0);'], [/System\.out\.$/, 'println($0);'], [/\bsout$/, null], [/^\s*public static void main$/, '(String[] args) {\n\t$0\n}'], [/^\s*for$/, ' (int i = 0; i < ${1:10}; i++) {\n\t$0\n}'], ...C_IF],
  csharp: [[/Console\.$/, 'WriteLine($0);'], [/Console\.W$/, 'riteLine($0);'], [/^\s*foreach$/, ' (var ${1:item} in ${2:lista})\n{\n\t$0\n}'], ...C_IF],
  cpp: [[/^\s*#include$/, ' <iostream>'], [/std::$/, 'cout << $0 << std::endl;'], [/\bcout$/, ' << $0 << std::endl;'], [/^\s*int main$/, '() {\n\t$0\n\treturn 0;\n}'], [/^\s*for$/, ' (int i = 0; i < ${1:10}; i++) {\n\t$0\n}'], ...C_IF],
  go: [[/fmt\.$/, 'Println($0)'], [/fmt\.P$/, 'rintln($0)'], [/^\s*func\s+\w+$/, '(${1}) {\n\t$0\n}'], [/^\s*if$/, ' ${1:condicao} {\n\t$0\n}'], [/^\s*for$/, ' i := 0; i < ${1:10}; i++ {\n\t$0\n}'], [/^\s*\w+\s*:$/, '= $0']],
  rust: [[/\bprintln$/, '!("{}", $0);'], [/^\s*fn\s+\w+$/, '(${1}) {\n\t$0\n}'], [/^\s*let$/, ' ${1:nome} = $0;'], [/^\s*for$/, ' ${1:i} in ${2:0..10} {\n\t$0\n}'], [/^\s*if$/, ' ${1:condicao} {\n\t$0\n}']],
  php: [[/\becho$/, ' "$0";'], [/^\s*function\s+\w+$/, '(${1}) {\n\t$0\n}'], [/^\s*foreach$/, ' ($${1:lista} as $${2:item}) {\n\t$0\n}'], [/^\s*<\?$/, 'php\n$0'], ...C_IF],
  dart: [[/\bprint$/, "('$0');"], [/^\s*void main$/, '() {\n\t$0\n}'], ...C_IF],
  kotlin: [[/\bprintln$/, '($0)'], [/^\s*fun\s+\w+$/, '(${1}) {\n\t$0\n}'], [/^\s*fun main$/, '() {\n\t$0\n}'], [/^\s*for$/, ' (${1:i} in ${2:0..10}) {\n\t$0\n}'], [/^\s*if$/, ' (${1:condicao}) {\n\t$0\n}']]
};
RULES.typescript = RULES.javascript;

/* Distância de edição (com troca de letras vizinhas) */
function dist(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
function fixWord(word, lang, model) {
  const list = WORDS[lang];
  if (!list || word.length < 3 || list.includes(word)) return null;
  const re = new RegExp('\\b' + word.replace(/[$]/g, '\\$') + '\\b', 'g');
  if ((model.getValue().match(re) || []).length > 1) return null; // é um nome seu, usado em outro lugar
  const max = word.length >= 7 ? 2 : 1;
  let best = null, bestD = 99, tie = false;
  for (const w of list) {
    if (Math.abs(w.length - word.length) > max) continue;
    const dd = dist(word.toLowerCase(), w.toLowerCase());
    if (dd < bestD) { best = w; bestD = dd; tie = false; } else if (dd === bestD) tie = true;
  }
  return best && bestD <= max && !tie && best !== word ? best : null;
}

/* Fecha parênteses, colchetes e aspas que ficaram abertos numa linha */
function closers(line) {
  const stack = []; let q = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) { if (ch === '\\') i++; else if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'" || ch === '`') q = ch;
    else if (ch === '(' || ch === '[') stack.push(ch === '(' ? ')' : ']');
    else if (ch === ')' || ch === ']') { if (stack.at(-1) === ch) stack.pop(); else return null; }
    else if ((ch === '/' && line[i + 1] === '/') || (ch === '#' && false)) break;
  }
  return (q || '') + stack.reverse().join('');
}

const SEMI = new Set(['javascript', 'typescript', 'java', 'csharp', 'cpp', 'php', 'dart', 'rust']);
const STMT = /^(return\b|const\b|let\b|var\b|await\b|throw\b|break\b|continue\b|import\b|export\b|console\.|System\.|Console\.|std::|cout\b|echo\b|\$\w+|print|println|int\b|double\b|float\b|char\b|bool\b|boolean\b|string\b|String\b|auto\b|final\b|[A-Za-z_$][\w$.]*(\[[^\]]*\])?\s*(\(|=[^=>]|\+\+|--|\+=|-=))/;
const BLOCK = /^(if|else|for|while|switch|do|try|catch|finally|function|class|interface|enum|struct|impl|fn|func|namespace|public\s+class|@|#|\/\/|\/\*|\*)/;

function lineFix(lang, text, S) {
  const indent = text.match(/^\s*/)[0];
  const t = text.trim();
  if (!t) return null;
  if (lang === 'html' && S.autoHtmlTags) {
    if (/[<>]/.test(t)) {
      const m = t.match(/^<\s*([a-zA-Z][\w-]*)([^<>]*)$/); // <input type="x"   (faltou >)
      if (m && TAGS.includes(m[1].toLowerCase())) return indent + '<' + m[1] + m[2].replace(/\s+$/, '') + '>' + (VOID.has(m[1].toLowerCase()) ? '' : '</' + m[1] + '>');
      const m2 = t.match(/^([a-zA-Z][\w-]*)(\s[^<>]*)?>$/); // input type="x">   (faltou <)
      if (m2 && TAGS.includes(m2[1].toLowerCase())) return indent + '<' + t;
      return null;
    }
    const m = t.match(/^(\/)?([a-zA-Z][\w-]*)(\s+[^<>]*)?$/); // input type="text"   (faltou < e >)
    if (m && TAGS.includes(m[2].toLowerCase()) && (m[3] ? /=/.test(m[3]) : true)) {
      if (m[1]) return indent + '</' + m[2] + '>';
      const attrs = (m[3] || '').replace(/\s+$/, '');
      return indent + '<' + m[2] + attrs + '>' + (VOID.has(m[2].toLowerCase()) || !m[3] && !S.autoHtmlClose ? '' : '</' + m[2] + '>');
    }
    return null;
  }
  if (lang === 'css' && S.autoSemicolon) {
    if (/^[a-z-]+\s*:\s*[^;{}]+$/.test(t)) return indent + t + ';';
    return null;
  }
  if (lang === 'python') {
    let out = t; const c = S.autoCloseLine ? closers(t) : '';
    if (c === null) return null;
    out += c;
    if (S.pythonColon && /^(if|elif|else|for|while|def|class|try|except|finally|with)\b/.test(out) && !out.endsWith(':') && !/#/.test(out)) out += ':';
    return out !== t ? indent + out : null;
  }
  if (SEMI.has(lang)) {
    if (BLOCK.test(t) || /[;{},(\[:=+\-*/&|?<>.\\]$/.test(t) && !/[)\]"'`\w]$/.test(t) && !/(\+\+|--)$/.test(t)) return null;
    let out = t; const c = S.autoCloseLine ? closers(t) : '';
    if (c === null) return null;
    out += c;
    if (S.autoSemicolon && STMT.test(out) && !/[;{}]$/.test(out) && !/[,([{]$/.test(t)) {
      if (!(lang === 'javascript' || lang === 'typescript') || !/^\w+\s*:/.test(out)) out += ';';
    }
    return out !== t ? indent + out : null;
  }
  return null;
}

function install(monaco, getS, notify) {
  /* Completação de linha inteira (regras por linguagem) para a posição do cursor */
  const lineRule = (model, pos) => {
    const line = model.getLineContent(pos.lineNumber);
    const before = line.slice(0, pos.column - 1);
    if (line.slice(pos.column - 1).trim()) return '';
    for (const [re, sug] of RULES[model.getLanguageId()] || []) {
      const m = before.match(re);
      if (!m || sug == null) continue;
      const out = typeof sug === 'function' ? sug(m) : sug.replace(/\{\{(\d)\}\}/g, (x, d) => m[+d] || '');
      if (out) return out;
    }
    return '';
  };
  /* 1) Sugestão do resto da linha, em cinza; Tab aceita */
  monaco.languages.registerInlineCompletionsProvider('*', {
    async provideInlineCompletions(model, pos, context, token) {
      const S = getS();
      if (!S.inlineSuggest) return { items: [] };
      const line = model.getLineContent(pos.lineNumber);
      const before = line.slice(0, pos.column - 1), after = line.slice(pos.column - 1);
      if (after.trim()) return { items: [] };
      const lang = model.getLanguageId();
      const range = new monaco.Range(pos.lineNumber, pos.column, pos.lineNumber, pos.column);
      const s = lineRule(model, pos);
      if (s) return { items: [{ insertText: { snippet: s }, range }] };
      // Completa a palavra usando palavras do próprio arquivo e da linguagem
      const wm = before.match(/([A-Za-z_$][\w$-]*)$/);
      if (wm && wm[1].length >= 3) {
        const pre = wm[1];
        const counts = new Map();
        for (const w of model.getValue().match(/[A-Za-z_$][\w$-]{3,}/g) || []) if (w.startsWith(pre) && w !== pre) counts.set(w, (counts.get(w) || 0) + 1);
        for (const w of WORDS[lang] || []) if (w.startsWith(pre) && w !== pre) counts.set(w, (counts.get(w) || 0) + 0.5);
        const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
        if (best) return { items: [{ insertText: best[0].slice(pre.length), range }] };
      }
      // sem regra local: a NEX IA pode sugerir (só se "IA enquanto digita" estiver ligada)
      if (S.aiInline && typeof S.aiInlineHook === 'function') {
        const text = await S.aiInlineHook(model, pos, token);
        if (text && !token?.isCancellationRequested) return { items: [{ insertText: text, range }] };
      }
      return { items: [] };
    },
    freeInlineCompletions() {},
    disposeInlineCompletions() {}
  });

  /* 2) Correção automática enquanto digita */
  return function attach(editor) {
    let busy = false;
    /* A linha inteira tem prioridade sobre a lista de sugestões: com a lista aberta o Monaco esconde o texto cinza
       e o Tab aceitaria o item da lista. Quando há uma linha para completar, a lista fecha e a linha cinza aparece. */
    const hasLine = editor.createContextKey('nexLineSuggestion', false);
    let lineTimer = 0;
    const refreshLine = () => {
      const model = editor.getModel(), pos = editor.getPosition();
      const S = getS();
      const ok = !!(model && pos && S.inlineSuggest && editor.getSelection()?.isEmpty() && lineRule(model, pos));
      hasLine.set(ok);
      return ok;
    };
    editor.onDidChangeCursorPosition(() => refreshLine());
    editor.onDidChangeModel(() => refreshLine());
    editor.onDidChangeModelContent((e) => {
      clearTimeout(lineTimer);
      if (e.isUndoing || e.isRedoing || e.isFlush) return;
      lineTimer = setTimeout(() => {
        if (!editor.hasTextFocus() || !refreshLine()) return;
        editor.trigger('nexcode', 'hideSuggestWidget', {});
        editor.trigger('nexcode', 'editor.action.inlineSuggest.trigger', {});
      }, 60);
    });
    editor.nexAcceptLine = () => {
      const model = editor.getModel(), pos = editor.getPosition();
      const snippet = model && pos ? lineRule(model, pos) : '';
      if (!snippet) return false;
      editor.trigger('nexcode', 'hideSuggestWidget', {});
      editor.getContribution('snippetController2')?.insert(snippet);
      return true;
    };
    editor.onDidChangeModelContent((e) => {
      if (busy || e.isUndoing || e.isRedoing || e.isFlush || e.changes.length !== 1) return;
      const S = getS();
      const ch = e.changes[0];
      const model = editor.getModel();
      if (!model) return;
      const lang = model.getLanguageId();
      const typed = ch.text;
      const ln = ch.range.startLineNumber;
      const apply = (edits, sel, msg) => {
        busy = true;
        try {
          editor.pushUndoStop();
          editor.executeEdits('nexcode-auto', edits, sel ? [sel] : undefined);
          editor.pushUndoStop();
          if (msg) notify(msg);
        } finally { busy = false; }
      };
      setTimeout(() => {
        if (editor.getModel() !== model || model.isDisposed() || ln > model.getLineCount()) return;
        // a) palavra digitada errado: corrige ao terminar a palavra
        if (S.autoFixTypos && (/^[\s>(;:.,)=\[{]$|^\r?\n/.test(typed) || /^(\(\)|\[\]|\{\})$/.test(typed)) && ch.rangeLength === 0) {
          const lineText = model.getLineContent(ln);
          const upto = lineText.slice(0, ch.range.startColumn - 1);
          const wm = upto.match(/([A-Za-z_][\w-]*)$/);
          if (wm) {
            const word = wm[1];
            const inTag = lang === 'html' && /<\/?[\w-]*$/.test(upto) ;
            const ok = lang !== 'html' || inTag || /^\s*\/?[\w-]+$/.test(upto) || /\s[\w-]+$/.test(upto) && /<[^>]*$/.test(upto);
            const fix = ok ? fixWord(word, lang, model) : null;
            if (fix) {
              const col = ch.range.startColumn - word.length;
              apply([{ range: new monaco.Range(ln, col, ln, ch.range.startColumn), text: fix }], null, { type: 'fix', from: word, to: fix });
            }
          }
        }
        // b) fechou uma tag no HTML: coloca o fechamento </tag>
        if (lang === 'html' && S.autoHtmlClose && typed === '>') {
          const lineText = model.getLineContent(ln);
          const pos = editor.getPosition();
          const upto = lineText.slice(0, pos.column - 1);
          const m = upto.match(/<([a-zA-Z][\w-]*)(\s[^<>]*)?>$/);
          if (m && !VOID.has(m[1].toLowerCase()) && !upto.endsWith('/>') && !lineText.slice(pos.column - 1).startsWith('</' + m[1])) {
            apply([{ range: new monaco.Range(ln, pos.column, ln, pos.column), text: '</' + m[1] + '>' }], new monaco.Selection(ln, pos.column, ln, pos.column));
          }
        }
        // c) apertou Enter: completa a linha anterior (< >, ; , :, parênteses e aspas)
        if (/^\r?\n/.test(typed) && ch.rangeLength === 0) {
          const prev = model.getLineContent(ln);
          const fixed = lineFix(lang, prev, S);
          if (fixed && fixed !== prev) {
            const pos = editor.getPosition();
            const edits = [{ range: new monaco.Range(ln, 1, ln, prev.length + 1), text: fixed }];
            let sel = new monaco.Selection(pos.lineNumber, pos.column, pos.lineNumber, pos.column);
            if (lang === 'python' && fixed.trimEnd().endsWith(':') && !prev.trimEnd().endsWith(':') && ln + 1 <= model.getLineCount()) {
              const extra = ' '.repeat(model.getOptions().tabSize);
              edits.push({ range: new monaco.Range(ln + 1, 1, ln + 1, 1), text: extra });
              sel = new monaco.Selection(pos.lineNumber, pos.column + extra.length, pos.lineNumber, pos.column + extra.length);
            }
            apply(edits, sel, lang === 'html' ? { type: 'tag', text: fixed.trim() } : null);
          }
        }
      }, 0);
    });
  };
}

window.NexSmart = { install, lineFix, fixWord, closers };
})();
