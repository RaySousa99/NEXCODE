// NEXCODE — painel de testes: descobre os testes no código, monta o comando e lê o relatório (JUnit XML ou JSON do Jest)
(() => {
const JS_TEST = /(^|\/)(__tests__\/.+\.[cm]?[jt]sx?|[^/]+\.(test|spec)\.[cm]?[jt]sx?)$/;
const NODE_TEST_DIR = /(^|\/)tests?\/.+\.[cm]?js$/;
const PY_TEST = /(^|\/)(test_[^/]+|[^/]+_test)\.py$/;
const SKIP_DIR = /(^|\/)(node_modules|\.venv|venv|dist|build|\.git)\//;

/* quais ferramentas de teste o projeto usa */
function detect(pkg, files) {
  const out = [];
  const deps = { ...(pkg?.dependencies || {}), ...(pkg?.devDependencies || {}) };
  const script = String(pkg?.scripts?.test || '');
  if (deps.vitest || /\bvitest\b/.test(script)) out.push('vitest');
  else if (deps.jest || /\bjest\b/.test(script)) out.push('jest');
  else if (/node\s+(--[\w-]+\s+)*--test\b/.test(script) || (pkg && files.some((f) => !f.dir && NODE_TEST_DIR.test(f.p) && !SKIP_DIR.test(f.p)) && !Object.keys(deps).some((d) => /^(mocha|ava|tap|jasmine)$/.test(d)))) out.push('node');
  const pyFiles = files.filter((f) => !f.dir && PY_TEST.test(f.p) && !SKIP_DIR.test(f.p));
  if (pyFiles.length || files.some((f) => /(^|\/)(conftest\.py|pytest\.ini)$/.test(f.p))) out.push('pytest');
  return out;
}
function testFiles(fw, files) {
  const re = fw === 'pytest' ? PY_TEST : fw === 'node' ? new RegExp(JS_TEST.source + '|' + NODE_TEST_DIR.source) : JS_TEST;
  return files.filter((f) => !f.dir && re.test(f.p) && !SKIP_DIR.test(f.p)).map((f) => f.p).sort();
}
/* testes escritos no arquivo (sem rodar): nome, grupo (describe/classe) e linha */
function parseJs(text) {
  const out = [], stack = [];
  const lines = String(text).split('\n');
  const re = /^(\s*)((?:test\.)?(?:describe|suite)|test|it)(?:\.(only|skip|todo|each\([^)]*\)))?\s*\(\s*(['"`])((?:\\.|(?!\4).)*)\4/;
  lines.forEach((ln, i) => {
    const m = re.exec(ln); if (!m) return;
    const ind = m[1].length, isGroup = /(describe|suite)$/.test(m[2]);
    while (stack.length && stack[stack.length - 1].ind >= ind) stack.pop();
    const name = m[5].replace(/\\(.)/g, '$1');
    if (isGroup) stack.push({ ind, name });
    else out.push({ name, suite: stack.map((s) => s.name), line: i + 1, skip: m[3] === 'skip' || m[3] === 'todo' });
  });
  return out;
}
function parsePy(text) {
  const out = []; let cls = null, clsInd = -1;
  String(text).split('\n').forEach((ln, i) => {
    const c = /^(\s*)class\s+(Test\w*)\s*[(:]/.exec(ln);
    if (c) { cls = c[2]; clsInd = c[1].length; return; }
    const d = /^(\s*)(?:async\s+)?def\s+(test\w*)\s*\(/.exec(ln);
    if (!d) { if (cls && /^\S/.test(ln) && ln.trim() && !ln.trim().startsWith('#') && !ln.trim().startsWith('@')) cls = null; return; }
    const ind = d[1].length;
    if (cls && ind > clsInd) out.push({ name: d[2], suite: [cls], line: i + 1 });
    else { cls = null; out.push({ name: d[2], suite: [], line: i + 1 }); }
  });
  return out;
}
const q = (s) => '"' + String(s).replace(/"/g, '\\"') + '"';
const reEsc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/* comando para rodar todos, um arquivo ou um teste; {REPORT} vira o caminho do relatório */
function commandFor(fw, { files = [], name = '', suite = [], py = 'python', all = [] } = {}) {
  const list = files.map(q).join(' ');
  if (fw === 'jest') return `npx --no-install jest --json --outputFile={REPORT} --testLocationInResults --colors=false ${list}${name ? ' -t ' + q('^' + reEsc([...suite, name].join(' ')) + '$') : ''}`.trim();
  if (fw === 'vitest') return `npx --no-install vitest run --reporter=junit --outputFile={REPORT} ${list}${name ? ' -t ' + q(reEsc(name)) : ''}`.trim();
  if (fw === 'node') return `node --test --test-reporter=junit --test-reporter-destination={REPORT}${name ? ' --test-name-pattern=' + q('^' + reEsc(name) + '$') : ''} ${(files.length ? files : all).map(q).join(' ')}`.trim();
  if (fw === 'pytest') {
    const target = name && files.length === 1 ? q(files[0] + '::' + [...suite, name].join('::')) : list;
    return `${py} -m pytest -q -p no:cacheprovider --junitxml={REPORT} ${target}`.trim();
  }
  return '';
}
/* JUnit XML (node --test, pytest, vitest) */
const unxml = (s) => String(s || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#10;/g, '\n').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&');
const attr = (tag, n) => { const m = new RegExp(`\\s${n}="([^"]*)"`).exec(tag); return m ? unxml(m[1]) : ''; };
function parseJUnit(xml) {
  const out = [], suites = [];
  const re = /<testsuite\b[^>]*>|<\/testsuite>|<testcase\b[^>]*?(\/>|>([\s\S]*?)<\/testcase>)/g;
  let m;
  while ((m = re.exec(String(xml)))) {
    const tag = m[0];
    if (tag.startsWith('<testsuite ') || tag === '<testsuite>') { suites.push(attr(tag, 'name')); continue; }
    if (tag === '</testsuite>') { suites.pop(); continue; }
    const open = tag.slice(0, tag.indexOf('>') + 1), body = m[2] || '';
    const fail = /<(failure|error)\b([^>]*)>([\s\S]*?)<\/\1>|<(failure|error)\b([^>]*)\/>/.exec(body);
    const skipped = /<skipped\b/.test(body);
    const message = fail ? (attr(fail[0], 'message') || unxml(fail[3] || '')).trim() : '';
    const detail = fail ? unxml(fail[3] || '').trim() : '';
    const loc = /([^\s()]+\.(?:[cm]?[jt]sx?|py)):(\d+)/.exec(detail);
    out.push({ name: attr(open, 'name'), classname: attr(open, 'classname'), suite: suites.filter((s) => s && s !== 'pytest' && s !== 'vitest tests'), file: attr(open, 'file'), ms: Math.round(parseFloat(attr(open, 'time') || '0') * 1000), status: fail ? 'failed' : skipped ? 'skipped' : 'passed', message, detail, failFile: loc?.[1] || '', failLine: loc ? +loc[2] : 0 });
  }
  return out;
}
/* JSON do Jest */
function parseJest(json, root = '') {
  let j; try { j = typeof json === 'string' ? JSON.parse(json) : json; } catch { return []; }
  const out = [], base = String(root).replace(/\\/g, '/').replace(/\/$/, '') + '/';
  for (const r of j?.testResults || []) {
    const file = String(r.name || '').replace(/\\/g, '/').replace(base, '');
    if (!r.assertionResults?.length && r.message) out.push({ name: '(arquivo)', suite: [], file, status: 'failed', message: r.message.slice(0, 4000), ms: 0, line: 1 });
    for (const a of r.assertionResults || []) out.push({ name: a.title, suite: a.ancestorTitles || [], file, ms: a.duration || 0, status: a.status === 'passed' ? 'passed' : a.status === 'failed' ? 'failed' : 'skipped', message: (a.failureMessages || []).join('\n').replace(/\x1b\[[0-9;]*m/g, '').slice(0, 4000), line: a.location?.line || 0 });
  }
  return out;
}
/* liga o resultado ao teste escrito no arquivo */
function pyFileOf(classname) { const parts = String(classname).split('.'); const i = parts.findIndex((p) => /^Test/.test(p)); return (i > 0 ? parts.slice(0, i) : parts).join('/') + '.py'; }
function resultKey(fw, r) {
  if (fw === 'pytest') { const parts = String(r.classname).split('.'); const cls = parts.find((p) => /^Test/.test(p)); return [pyFileOf(r.classname), cls || '', r.name].join('|'); }
  if (fw === 'jest') return [r.file, r.suite.join(' > '), r.name].join('|');
  return ['', r.suite.slice(-1)[0] || '', r.name].join('|');
}
function testKey(fw, file, t) {
  if (fw === 'pytest') return [file, t.suite[0] || '', t.name].join('|');
  if (fw === 'jest') return [file, t.suite.join(' > '), t.name].join('|');
  return ['', t.suite.slice(-1)[0] || '', t.name].join('|');
}
function summary(results) {
  const s = { passed: 0, failed: 0, skipped: 0, ms: 0 };
  for (const r of results) { s[r.status]++; s.ms += r.ms || 0; }
  return s;
}
const api = { detect, testFiles, parseJs, parsePy, commandFor, parseJUnit, parseJest, resultKey, testKey, summary, pyFileOf };
if (typeof window !== 'undefined') window.NexTests = api;
if (typeof module !== 'undefined') module.exports = api;
})();
