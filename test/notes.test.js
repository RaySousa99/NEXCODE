const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const notes = require('../src/main/notes');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexnotes-'));
const sent = [], reminders = [];
notes.init(dir, (p) => sent.push(p), (r) => reminders.push(r));

test('notas gerais começam com a escala de cores e salvam avisando as janelas', () => {
  const g = notes.get('global');
  assert.deepStrictEqual(g.colors.map((c) => c.name), ['Urgente', 'Importante', 'Normal', 'Ideia', 'Estudo', 'Pessoal']);
  g.notes.push({ id: 'n1', title: 'Hoje', color: 'vermelho', tasks: [{ id: 't1', text: 'Enviar orçamento' }] });
  notes.save('global', g, 'janela-1');
  assert.ok(fs.existsSync(path.join(dir, 'notas.json')));
  assert.strictEqual(sent.at(-1).from, 'janela-1');
  assert.strictEqual(notes.reload('global').notes[0].tasks[0].text, 'Enviar orçamento');
});

test('dados estranhos são limpos (coluna, cor, tamanho, link)', () => {
  const v = notes.clean({ notes: [{ title: 'x'.repeat(500), col: 'lixo', tasks: [{ text: 'a', link: { rel: 'src/a.js', line: -3 } }, { text: 'b', link: 'ruim' }] }] }, 'global');
  assert.strictEqual(v.notes[0].title.length, 200);
  assert.strictEqual(v.notes[0].col, 'todo');
  assert.deepStrictEqual(v.notes[0].tasks[0].link, { rel: 'src/a.js', line: 1 });
  assert.strictEqual(v.notes[0].tasks[1].link, null);
  assert.ok(v.notes[0].id && v.notes[0].tasks[0].id);
});

test('notas do projeto ficam em .nexcode/notas.json e lembrete vencido avisa uma vez', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nexproj-'));
  const p = notes.get(root);
  assert.strictEqual(p.colors, undefined);
  p.notes.push({ id: 'p1', title: 'Projeto', tasks: [{ id: 'a', text: 'Revisar', due: Date.now() - 1000 }, { id: 'b', text: 'Futuro', due: Date.now() + 3600e3 }, { id: 'c', text: 'Feita', done: true, due: 1 }] });
  notes.save(root, p);
  assert.ok(fs.existsSync(path.join(root, '.nexcode', 'notas.json')));
  notes.watch(root);
  notes.checkReminders(); notes.checkReminders();
  assert.deepStrictEqual(reminders.map((r) => r.text), ['Revisar']);
  assert.strictEqual(notes.get(root).notes[0].tasks[0].notified, true);
});

test('importa TODO e FIXME do código, sem node_modules', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nextodo-'));
  fs.mkdirSync(path.join(root, 'src')); fs.mkdirSync(path.join(root, 'node_modules'));
  fs.writeFileSync(path.join(root, 'src', 'a.js'), 'const x = 1;\n// TODO: validar o e-mail\nfoo(); /* FIXME tratar erro */\n');
  fs.writeFileSync(path.join(root, 'app.py'), '# TODO - salvar no banco\n');
  fs.writeFileSync(path.join(root, 'node_modules', 'b.js'), '// TODO não deve aparecer\n');
  const t = notes.todos(root).sort((a, b) => a.rel.localeCompare(b.rel));
  assert.deepStrictEqual(t.map((x) => [x.kind, x.text, x.rel, x.line]), [['TODO', 'salvar no banco', 'app.py', 1], ['TODO', 'validar o e-mail', 'src/a.js', 2], ['FIXME', 'tratar erro', 'src/a.js', 3]]);
});
