const test = require('node:test');
const assert = require('node:assert');
const A = require('../src/renderer/ai-project.js');

test('lê o projeto que a IA devolveu, mesmo com texto e cercas de código em volta', () => {
  const reply = 'Claro! Aqui está:\n```json\n{"name":"Barbearia do Zé","summary":"Site","languages":["HTML","css"],"run":"","files":[{"path":"./index.html","content":"<h1>Oi</h1>\\r\\n"},{"path":"css\\\\style.css","content":"body{}"}]}\n```\nBoa sorte!';
  const m = A.parseManifest(reply);
  assert.strictEqual(m.name, 'barbearia-do-ze');
  assert.deepStrictEqual(m.files.map((f) => f.path), ['css/style.css', 'index.html']);
  assert.strictEqual(m.files[1].content, '<h1>Oi</h1>\n');
  assert.deepStrictEqual(m.languages, ['html', 'css']);
});

test('recusa caminhos perigosos, duplicados e pastas que não devem vir', () => {
  const m = A.parseManifest(JSON.stringify({ name: 'x', files: [
    { path: '../fora.txt', content: 'x' }, { path: '/etc/passwd', content: 'x' }, { path: 'C:\\Windows\\a.txt', content: 'x' },
    { path: 'node_modules/a.js', content: 'x' }, { path: 'package-lock.json', content: '{}' }, { path: 'ok.txt', content: 'a' }, { path: 'OK.txt', content: 'b' }, { path: 'img.png', content: 5 }
  ] }));
  assert.deepStrictEqual(m.files.map((f) => f.path), ['ok.txt']);
  assert.deepStrictEqual(m.dropped.map((d) => d.why), ['path', 'path', 'path', 'path', 'path', 'dup', 'content']);
});

test('respostas inválidas viram erro sem criar nada', () => {
  assert.strictEqual(A.parseManifest('desculpe, não consigo').error, 'NEX_AI_BAD_JSON');
  assert.strictEqual(A.parseManifest('{"name":"x","files":[]}').error, 'NEX_AI_NO_FILES');
  assert.strictEqual(A.parseManifest(JSON.stringify({ files: [{ path: 'a.txt', content: 'x'.repeat(A.LIMITS.fileBytes + 1) }] })).error, 'NEX_AI_NO_FILES');
});
