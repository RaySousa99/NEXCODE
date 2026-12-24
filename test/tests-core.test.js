const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const N = require('../src/renderer/tests-core.js');

test('descobre a ferramenta de teste do projeto', () => {
  const files = [{ p: 'test/a.test.js' }, { p: 'node_modules/x/test/b.js' }];
  assert.deepStrictEqual(N.detect({ devDependencies: { jest: '29' } }, files), ['jest']);
  assert.deepStrictEqual(N.detect({ devDependencies: { vitest: '2' } }, files), ['vitest']);
  assert.deepStrictEqual(N.detect({ scripts: { test: 'node --test test/' } }, files), ['node']);
  assert.deepStrictEqual(N.detect(null, [{ p: 'tests/test_loja.py' }]), ['pytest']);
  assert.deepStrictEqual(N.testFiles('node', [{ p: 'test/a.test.js' }, { p: 'src/app.js' }, { p: 'node_modules/x/a.test.js' }]), ['test/a.test.js']);
});

test('lê os testes escritos no código (JS com describe e Python com classes)', () => {
  const js = "describe('carrinho', () => {\n  test('soma itens', () => {});\n  it.skip('pulado', () => {});\n  describe('desconto', () => {\n    test(\"10%\", () => {});\n  });\n});\ntest('fora', () => {});\n";
  assert.deepStrictEqual(N.parseJs(js).map((t) => [t.suite.join('>'), t.name, t.line, t.skip]), [['carrinho', 'soma itens', 2, false], ['carrinho', 'pulado', 3, true], ['carrinho>desconto', '10%', 5, false], ['', 'fora', 8, false]]);
  assert.deepStrictEqual(N.parseJs("test.describe('carrinho', () => {\n  test('soma', () => {});\n});\n").map((t) => t.suite.join('>') + ':' + t.name), ['carrinho:soma']);
  const py = 'import pytest\ndef test_soma():\n    pass\nclass TestCarrinho:\n    def test_total(self):\n        pass\n    @pytest.mark.skip\n    def test_pulado(self):\n        pass\ndef test_fim():\n    pass\n';
  assert.deepStrictEqual(N.parsePy(py).map((t) => [t.suite.join(''), t.name, t.line]), [['', 'test_soma', 2], ['TestCarrinho', 'test_total', 5], ['TestCarrinho', 'test_pulado', 8], ['', 'test_fim', 10]]);
});

test('monta os comandos de cada ferramenta', () => {
  assert.strictEqual(N.commandFor('node', { all: ['test/a.test.js'] }), 'node --test --test-reporter=junit --test-reporter-destination={REPORT} "test/a.test.js"');
  assert.match(N.commandFor('pytest', { files: ['tests/test_a.py'], name: 'test_total', suite: ['TestX'], py: '.venv\\Scripts\\python.exe' }), /^\.venv\\Scripts\\python\.exe -m pytest .*"tests\/test_a\.py::TestX::test_total"$/);
  assert.match(N.commandFor('jest', { files: ['a.test.js'], name: 'soma (1+1)', suite: ['carrinho'] }), /-t "\^carrinho soma \\\(1\\\+1\\\)\$"/);
});

test('lê relatórios JUnit (node --test e pytest) e JSON do Jest', () => {
  const node = `<testsuites><testsuite name="carrinho"><testcase name="soma itens" time="0.0004" classname="test"/><testcase name="desconto" time="0.0005" classname="test" failure="x"><failure type="testCodeFailure" message="9 !== 8">Error\n at TestContext.&lt;anonymous> (/p/test/soma.test.js:4:40)</failure></testcase></testsuite><testcase name="fora" time="0.0001" classname="test"/><testcase name="pulado" time="0" classname="test"><skipped type="skipped" message="true"/></testcase></testsuites>`;
  const r = N.parseJUnit(node);
  assert.deepStrictEqual(r.map((x) => [x.suite.join('>'), x.name, x.status]), [['carrinho', 'soma itens', 'passed'], ['carrinho', 'desconto', 'failed'], ['', 'fora', 'passed'], ['', 'pulado', 'skipped']]);
  assert.strictEqual(r[1].message, '9 !== 8'); assert.strictEqual(r[1].failLine, 4);
  const py = '<testsuites><testsuite name="pytest"><testcase classname="tests.test_loja.TestCarrinho" name="test_total" time="0.001"/><testcase classname="tests.test_loja" name="test_falha" time="0"><failure message="assert [1, 2] == [1, 3]">tests/test_loja.py:5: AssertionError</failure></testcase></testsuite></testsuites>';
  const p = N.parseJUnit(py);
  assert.strictEqual(N.resultKey('pytest', p[0]), 'tests/test_loja.py|TestCarrinho|test_total');
  assert.strictEqual(N.resultKey('pytest', p[1]), 'tests/test_loja.py||test_falha');
  const jest = { testResults: [{ name: '/proj/src/soma.test.js', assertionResults: [{ title: 'soma', ancestorTitles: ['carrinho'], status: 'passed', duration: 3, failureMessages: [], location: { line: 2 } }, { title: 'pulado', ancestorTitles: [], status: 'pending', failureMessages: [] }] }] };
  const j = N.parseJest(jest, '/proj');
  assert.deepStrictEqual(j.map((x) => [x.file, x.status, x.line]), [['src/soma.test.js', 'passed', 2], ['src/soma.test.js', 'skipped', 0]]);
  assert.strictEqual(N.resultKey('jest', j[0]), N.testKey('jest', 'src/soma.test.js', { name: 'soma', suite: ['carrinho'] }));
});

test('relatórios de verdade gerados no teste do painel', { skip: !fs.existsSync('/tmp/tst/n.xml') }, () => {
  const r = N.parseJUnit(fs.readFileSync('/tmp/tst/n.xml', 'utf8'));
  assert.ok(r.some((x) => x.status === 'failed' && x.failLine === 4));
});
