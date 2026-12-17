/* NEXCODE — ESLint (extensão "ESLint"), rodando no processo principal.
   No Node ele pode validar as regras normalmente; na janela a política de segurança não deixa. */
const RULES = 'constructor-super for-direction getter-return no-async-promise-executor no-case-declarations no-class-assign no-compare-neg-zero no-cond-assign no-const-assign no-constant-binary-expression no-constant-condition no-control-regex no-debugger no-delete-var no-dupe-args no-dupe-class-members no-dupe-else-if no-dupe-keys no-duplicate-case no-empty no-empty-character-class no-empty-pattern no-empty-static-block no-ex-assign no-extra-boolean-cast no-fallthrough no-func-assign no-global-assign no-import-assign no-invalid-regexp no-irregular-whitespace no-loss-of-precision no-misleading-character-class no-new-native-nonconstructor no-nonoctal-decimal-escape no-obj-calls no-octal no-prototype-builtins no-redeclare no-regex-spaces no-self-assign no-setter-return no-shadow-restricted-names no-sparse-arrays no-this-before-super no-undef no-unexpected-multiline no-unreachable no-unsafe-finally no-unsafe-negation no-unsafe-optional-chaining no-unused-labels no-unused-private-class-members no-unused-vars no-useless-assignment no-useless-backreference no-useless-catch no-useless-escape no-with preserve-caught-error require-yield use-isnan valid-typeof'.split(' ');
const BROWSER = 'window document console fetch localStorage sessionStorage setTimeout setInterval clearTimeout clearInterval alert confirm prompt navigator location history URL URLSearchParams FormData Blob File FileReader Image Event CustomEvent KeyboardEvent MouseEvent HTMLElement Element Node NodeList MutationObserver IntersectionObserver ResizeObserver requestAnimationFrame cancelAnimationFrame performance crypto structuredClone queueMicrotask AbortController Headers Request Response WebSocket Worker self atob btoa TextEncoder TextDecoder getComputedStyle matchMedia screen Audio DOMParser XMLHttpRequest EventSource Notification indexedDB caches'.split(' ');
const NODE = 'process require module exports __dirname __filename Buffer global setImmediate clearImmediate'.split(' ');
let linter = null;
function get() {
  if (!linter) { const { Linter } = require('eslint-linter-browserify'); linter = new Linter({ configType: 'flat' }); }
  return linter;
}
function config(text, rel) {
  const node = /\brequire\s*\(|module\.exports|__dirname|process\.env/.test(text);
  const globals = Object.fromEntries([...BROWSER, ...(node ? NODE : [])].map((g) => [g, 'readonly']));
  const rules = Object.fromEntries(RULES.map((r) => [r, 'error']));
  Object.assign(rules, { 'no-unused-vars': 'warn', 'no-empty': 'warn', 'no-useless-assignment': 'warn', eqeqeq: 'warn', 'prefer-const': 'warn', 'no-var': 'warn' });
  const module = /^\s*(import|export)\b/m.test(text) || /\.mjs$/i.test(rel);
  return [{ languageOptions: { ecmaVersion: 'latest', sourceType: module ? 'module' : 'script', globals, parserOptions: { ecmaFeatures: { jsx: /\.jsx$/i.test(rel) } } }, rules }];
}
function verify(text, rel) {
  text = String(text); rel = String(rel || 'arquivo.js');
  return get().verify(text, config(text, rel), { filename: rel }).map((m) => ({ ruleId: m.ruleId, severity: m.severity, message: m.message, line: m.line, column: m.column, endLine: m.endLine, endColumn: m.endColumn, fix: m.fix || null }));
}
function fix(text, rel) {
  text = String(text); rel = String(rel || 'arquivo.js');
  const r = get().verifyAndFix(text, config(text, rel), { filename: rel });
  return { fixed: r.fixed, output: r.output };
}
module.exports = { verify, fix, config, RULES };
