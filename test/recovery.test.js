const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const rec = require('../src/main/recovery');

test('guarda, lista e apaga cópias de segurança por projeto', () => {
  const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'nexrec-'));
  rec.init(ud);
  const root = path.join(ud, 'Projetos', 'loja');
  assert.ok(rec.put({ key: root + '|index.html', root, rel: 'index.html', text: '<h1>novo</h1>' }));
  assert.ok(rec.put({ key: root + '|a.css', root, rel: 'a.css', text: 'a{}' }));
  assert.ok(rec.put({ key: '/tmp/nota.txt', loose: true, text: 'nota' }));
  const disk = { 'index.html': '<h1>velho</h1>', 'a.css': 'a{}' };
  const list = rec.pending({ root }, (e) => (e.rel in disk ? disk[e.rel] : null));
  assert.deepStrictEqual(list.map((e) => e.rel), ['index.html'], 'cópia igual ao disco some sozinha');
  assert.strictEqual(list[0].text, '<h1>novo</h1>');
  assert.strictEqual(rec.pending({ root: root + '/' }, () => null).length, 1, 'caminho com barra no fim é o mesmo projeto');
  assert.strictEqual(rec.pending({ loose: true }, () => null)[0].missing, true);
  assert.deepStrictEqual(rec.projects().map((p) => p.n), [1]);
  assert.ok(rec.drop(root + '|index.html'));
  assert.strictEqual(rec.pending({ root }, () => null).length, 0);
});

test('ignora arquivos corrompidos e textos enormes', () => {
  const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'nexrec-'));
  rec.init(ud);
  fs.mkdirSync(path.join(ud, 'recovery'), { recursive: true });
  fs.writeFileSync(path.join(ud, 'recovery', 'ruim.json'), '{quebrado');
  assert.deepStrictEqual(rec.pending({ loose: true }, () => null), []);
  assert.ok(!fs.existsSync(path.join(ud, 'recovery', 'ruim.json')));
  assert.strictEqual(rec.put({ key: 'x', loose: true, text: 'a'.repeat(21 * 1024 * 1024) }), false);
});
