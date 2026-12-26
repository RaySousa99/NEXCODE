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

test('plano: valida caminhos, limita e mantém o papel de cada arquivo', () => {
  const A = require('../src/renderer/ai-project.js');
  const p = A.parsePlan('ok ```json\n' + JSON.stringify({ name: 'Loja Ágil', summary: 'Loja', stack: 'Flask', languages: ['Python'], run: 'python app.py', features: ['Carrinho', 3], files: [{ path: 'app.py', purpose: 'Rotas' }, { path: '../x', purpose: 'mau' }, 'README.md', { path: 'app.py', purpose: 'dup' }] }) + '\n```');
  assert.strictEqual(p.name, 'loja-agil');
  assert.deepStrictEqual(p.files.map((f) => f.path), ['app.py', 'README.md']);
  assert.strictEqual(p.files[0].purpose, 'Rotas');
  assert.deepStrictEqual(p.features, ['Carrinho']);
  assert.deepStrictEqual(p.languages, ['python']);
  assert.ok(A.parsePlan('nada').error);
  assert.ok(A.parsePlan('{"files":[]}').error);
});

test('lotes: arquivos de código pesam mais e o README fica por último', () => {
  const A = require('../src/renderer/ai-project.js');
  const files = ['README.md', 'app.py', 'models.py', 'routes.py', 'templates/base.html', 'templates/index.html', 'static/style.css', 'requirements.txt', '.gitignore'].map((path) => ({ path, purpose: '' }));
  const b = A.batches(files);
  assert.deepStrictEqual(b.at(-1).map((f) => f.path), ['README.md']);
  assert.strictEqual(b.flat().length, files.length);
  assert.ok(b.every((g) => g.length <= 6));
  assert.ok(b.length >= 3);
});

test('pedidos levam a linguagem escolhida, os extras e o que já foi escrito', () => {
  const A = require('../src/renderer/ai-project.js');
  const sys = A.planSystemPrompt('pt', { stack: 'fastapi', extras: ['tests', 'db'] });
  assert.ok(sys.includes('FastAPI') && sys.includes('Automated tests') && sys.includes('real database') && sys.includes('Brazilian Portuguese'));
  const plan = { name: 'api', summary: 's', stack: 'FastAPI', run: 'uvicorn', features: ['x'], files: [{ path: 'app/main.py', purpose: 'p1' }, { path: 'app/models.py', purpose: 'p2' }] };
  const u = A.filesUserPrompt('desc', plan, [plan.files[1]], { 'app/main.py': 'from fastapi import FastAPI' });
  assert.ok(u.includes('from fastapi import FastAPI') && u.includes('Now write ONLY these files:\n- app/models.py'));
  // contexto grande demais vira só o nome do arquivo
  const big = A.filesUserPrompt('d', plan, [plan.files[1]], { 'app/main.py': 'x'.repeat(100) }, 10);
  assert.ok(big.includes('already written, 100 characters'));
  assert.ok(Object.keys(A.STACKS).length >= 15);
});
