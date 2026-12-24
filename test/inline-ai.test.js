const test = require('node:test');
const assert = require('node:assert');
const { cleanCompletion } = require('../src/main/ai');

test('limpa a resposta da IA enquanto digita', () => {
  assert.strictEqual(cleanCompletion('```js\nreturn a + b;\n```', { prefix: 'function soma(a, b) {\n  ', suffix: '\n}' }), 'return a + b;');
  assert.strictEqual(cleanCompletion('const total = itens.length;', { prefix: 'const total = ', suffix: '' }), 'itens.length;', 'tira o começo da linha repetido');
  assert.strictEqual(cleanCompletion('x = 1\n  y = 2\n}\nfoo()', { prefix: 'def f():\n  ', suffix: '\n}\nfoo()' }), 'x = 1\n  y = 2', 'para antes de repetir o que vem depois');
  assert.strictEqual(cleanCompletion('soma(1, 2))', { prefix: 'print(', suffix: ')' }).endsWith(')') , true);
  assert.strictEqual(cleanCompletion('1,2)', { prefix: 'f(', suffix: ')' }), '1,2', 'não duplica o fecha-parênteses que já existe');
  assert.strictEqual(cleanCompletion('   \n', {}), '');
  assert.strictEqual(cleanCompletion(Array.from({ length: 20 }, (_, i) => 'l' + i).join('\n'), {}).split('\n').length, 8);
});
