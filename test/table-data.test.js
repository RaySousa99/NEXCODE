const test = require('node:test');
const assert = require('node:assert');
const T = require('../src/renderer/table-data.js');

test('lê CSV com ; do Excel, aspas e quebra de linha dentro do campo', () => {
  const csv = '\uFEFFnome;preço;obs\r\nBolo de pote;"12,50";"diz ""oi"""\r\nTorta;45,00;"linha 1\nlinha 2"\r\n';
  const t = T.fromCSV(csv);
  assert.strictEqual(t.delim, ';');
  assert.deepStrictEqual(t.headers, ['nome', 'preço', 'obs']);
  assert.deepStrictEqual(t.rows, [['Bolo de pote', '12,50', 'diz "oi"'], ['Torta', '45,00', 'linha 1\nlinha 2']]);
  assert.deepStrictEqual(T.numericCols(t), [false, true, false]);
});

test('CSV sem cabeçalho ganha colunas A, B, C e TSV é detectado', () => {
  assert.deepStrictEqual(T.fromCSV('1,2,3\n4,5,6\n').headers, ['A', 'B', 'C']);
  assert.strictEqual(T.fromCSV('a\tb\n1\t2\n').delim, '\t');
  assert.strictEqual(T.colName(26), 'AA');
});

test('números brasileiros e americanos', () => {
  assert.strictEqual(T.num('1.234,56'), 1234.56);
  assert.strictEqual(T.num('1,234.56'), 1234.56);
  assert.strictEqual(T.num('R$ 12,50'), 12.5);
  assert.strictEqual(T.num('0,5'), 0.5);
  assert.strictEqual(T.num('15%'), 15);
  assert.strictEqual(T.num('abc'), null);
  assert.strictEqual(T.num(''), null);
});

test('ordena (números e texto) e filtra', () => {
  const rows = [['b', '10'], ['a', '9'], ['c', ''], ['á', '100']];
  assert.deepStrictEqual(T.sortRows(rows, 1, 'asc', true).map((r) => r[0]), ['a', 'b', 'á', 'c']);
  assert.deepStrictEqual(T.sortRows(rows, 0, 'asc', false).map((r) => r[0]), ['a', 'á', 'b', 'c']);
  assert.deepStrictEqual(T.filterRows(rows, '10').map((r) => r[0]), ['b', 'á']);
});

test('JSON: lista de objetos, objeto com lista dentro e JSON que não é tabela', () => {
  const t = T.fromJSON('[{"id":1,"nome":"Ana"},{"id":2,"nome":"Rui","extra":{"x":1}}]');
  assert.deepStrictEqual(t.headers, ['id', 'nome', 'extra']);
  assert.deepStrictEqual(t.rows[1], ['2', 'Rui', '{"x":1}']);
  assert.deepStrictEqual(T.fromJSON('{"produtos":[{"a":1}]}').headers, ['a']);
  assert.strictEqual(T.fromJSON('{"nome":"x"}'), null);
  assert.strictEqual(T.fromJSON('quebrado'), null);
});
