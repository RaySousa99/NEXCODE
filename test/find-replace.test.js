const test = require('node:test');
const assert = require('node:assert');
const F = require('../src/renderer/find-replace.js');

test('busca simples ignora maiúsculas e escapa símbolos', () => {
  const { re } = F.buildRegex({ q: 'a.b' });
  const m = F.findInText('x A.B\naxb\nfim a.b', re);
  assert.deepStrictEqual(m.map((x) => [x.line, x.col]), [[1, 3], [3, 5]]);
  assert.strictEqual(m[0].lineText, 'x A.B');
});

test('palavra inteira entende acentos', () => {
  const { re } = F.buildRegex({ q: 'preço', word: true });
  assert.strictEqual(F.findInText('preço preçoTotal o preço.', re).length, 2);
});

test('regex com grupos na substituição e só as escolhidas', () => {
  const opts = { q: 'cor-(\\w+)', regex: true, matchCase: true };
  const { re } = F.buildRegex(opts);
  const text = 'cor-azul cor-verde\ncor-azul';
  const found = F.findInText(text, re);
  assert.strictEqual(found.length, 3);
  const only = new Set([found[0].offset, found[2].offset]);
  const r = F.replaceInText(text, re, 'color-$1', { regex: true, only });
  assert.strictEqual(r.text, 'color-azul cor-verde\ncolor-azul');
  assert.strictEqual(r.count, 2);
});

test('sem regex o $ da substituição é literal e CRLF é preservado', () => {
  const { re } = F.buildRegex({ q: 'preco' });
  assert.strictEqual(F.replaceInText('preco\r\nPreco', re, 'R$ 1').text, 'R$ 1\r\nR$ 1');
  assert.strictEqual(F.findInText('a\r\npreco', re)[0].lineText, 'preco');
});

test('regex inválida e filtro de arquivos', () => {
  assert.ok(F.buildRegex({ q: '(', regex: true }).error);
  const inc = F.includeFilter('*.html, src/');
  assert.ok(inc('index.html') && inc('pages/a.html') && inc('src/app.js'));
  assert.ok(!inc('style.css'));
  assert.ok(F.includeFilter('')('qualquer.txt'));
});

test('prévia mostra antes, ocorrência e substituição', () => {
  const { re } = F.buildRegex({ q: 'azul' });
  const [m] = F.findInText('  color: azul;', re);
  assert.deepStrictEqual(F.preview(m, re, 'blue', false), { before: 'color: ', match: 'azul', after: ';', repl: 'blue' });
});
