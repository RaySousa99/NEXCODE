const test = require('node:test');
const assert = require('node:assert/strict');
const X = require('../src/renderer/nex-exts.js');

test('Git: trechos alterados com a linha certa no texto atual', () => {
  const base = 'a\nb\nc\nd\ne';
  assert.deepEqual(X.gitHunks(base, 'a\nb\nc\nd\ne'), []);
  assert.deepEqual(X.gitHunks(base, 'a\nB\nc\nd\ne'), [{ line: 2, added: 1, removed: 1 }]);
  assert.deepEqual(X.gitHunks(base, 'a\nb\nnova\nc\nd\ne'), [{ line: 3, added: 1, removed: 0 }]);
  assert.deepEqual(X.gitHunks(base, 'a\nc\nd\ne'), [{ line: 2, added: 0, removed: 1 }]);
  assert.deepEqual(X.gitHunks(base, 'x\na\nb\nc\nD\ne\ny'), [{ line: 1, added: 1, removed: 0 }, { line: 5, added: 1, removed: 1 }, { line: 7, added: 1, removed: 0 }]);
});

test('Cliente REST: lê pedidos, cabeçalhos, corpo e variáveis', () => {
  const txt = '@base = https://api.x.com\n@tk = 123\n\n### Listar\nGET {{base}}/itens\nAuthorization: Bearer {{tk}}\n\n### Criar\n# comentário\nPOST {{base}}/itens HTTP/1.1\nContent-Type: application/json\n\n{"a": 1}\n\n###\nhttps://exemplo.com/sem-metodo\n';
  const { vars, requests } = X.parseHttp(txt);
  assert.equal(vars.base, 'https://api.x.com');
  assert.equal(requests.length, 3);
  assert.deepEqual([requests[0].method, requests[0].line, requests[0].title], ['GET', 5, 'Listar']);
  assert.equal(X.fillVars(requests[0].headers.Authorization, vars), 'Bearer 123');
  assert.equal(requests[1].method, 'POST'); assert.equal(requests[1].body, '{"a": 1}'); assert.equal(requests[1].headers['Content-Type'], 'application/json');
  assert.equal(X.fillVars(requests[1].url, vars), 'https://api.x.com/itens');
  assert.deepEqual([requests[2].method, requests[2].url], ['GET', 'https://exemplo.com/sem-metodo']);
  assert.match(X.fillVars('{{$timestamp}}', {}), /^\d{10}$/);
});

test('ESLint: regras recomendadas, globais do navegador/Node e correção automática', () => {
  const E = require('../src/main/eslintrun.js');
  const msgs = E.verify('let a = 1;\nif (x == 2) { debugger }\ndocument.title = "ok";\n', 'app.js');
  const ids = msgs.map((m) => m.ruleId).sort();
  assert.deepEqual(ids, ['eqeqeq', 'no-debugger', 'no-undef', 'no-unused-vars', 'prefer-const'].sort());
  assert.equal(E.verify('const fs = require("fs");\nmodule.exports = fs;\n', 'a.js').length, 0);
  assert.equal(E.verify('import x from "y";\nexport default x;\n', 'a.js').length, 0);
  const r = E.fix('function f() {\n  let b = 2;\n  return b;\n}\nf();\n', 'a.js');
  assert.equal(r.fixed, true); assert.match(r.output, /const b = 2;/);
});
