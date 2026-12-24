const test = require('node:test');
const assert = require('node:assert');
global.window = global.window || {};
global.btoa = global.btoa || ((s) => Buffer.from(s, 'binary').toString('base64'));
global.atob = global.atob || ((s) => Buffer.from(s, 'base64').toString('binary'));
require('../src/renderer/vendor/yjs.bundle.js');
const L = require('../src/renderer/live-core.js');
const { Y } = window.NexYjs;

/* "editor" de mentira: um texto que recebe mudanças no formato do Monaco */
function fakeEditor(doc, rel) {
  const yt = doc.getMap('files').get(rel);
  const ed = { text: yt.toString(), applying: false };
  yt.observe((ev, tr) => { if (tr.origin === 'local') return; ed.text = L.applyEdits(ed.text, L.deltaToEdits(ev.delta)); });
  ed.change = (offset, len, ins) => { const changes = [{ rangeOffset: offset, rangeLength: len, text: ins }]; ed.text = ed.text.slice(0, offset) + ins + ed.text.slice(offset + len); doc.transact(() => L.applyOps(yt, L.changesToOps(changes)), 'local'); };
  return ed;
}
function link(a, b) {
  a.on('update', (u, origin) => { if (origin !== 'remote') Y.applyUpdate(b, u, 'remote'); });
  b.on('update', (u, origin) => { if (origin !== 'remote') Y.applyUpdate(a, u, 'remote'); });
}

test('delta do Yjs vira edições certas no texto antigo', () => {
  assert.deepStrictEqual(L.deltaToEdits([{ retain: 3 }, { delete: 2 }, { insert: 'XY' }, { retain: 1 }, { insert: '!' }]), [{ start: 3, end: 5, text: 'XY' }, { start: 6, end: 6, text: '!' }]);
  assert.strictEqual(L.applyEdits('abcdefg', [{ start: 3, end: 5, text: 'XY' }, { start: 6, end: 6, text: '!' }]), 'abcXYf!g');
  const ops = L.changesToOps([{ rangeOffset: 1, rangeLength: 0, text: 'A' }, { rangeOffset: 5, rangeLength: 1, text: '' }]);
  assert.deepStrictEqual(ops.map((o) => o.at), [5, 1], 'do fim para o começo');
});

test('dois computadores editando o mesmo arquivo ao mesmo tempo ficam iguais', () => {
  const host = new Y.Doc(), guest = new Y.Doc();
  host.getMap('files').set('index.html', new Y.Text('<h1>Loja</h1>\n<p>Bem vindo</p>\n'));
  Y.applyUpdate(guest, Y.encodeStateAsUpdate(host), 'remote');
  const a = fakeEditor(host, 'index.html'), b = fakeEditor(guest, 'index.html');
  link(host, guest);
  a.change(4, 4, 'Doce Encanto');           // anfitrião troca o título
  b.change(b.text.indexOf('Bem vindo'), 9, 'Bem-vindo!'); // convidado corrige o parágrafo
  b.change(0, 0, '<!-- convidado -->\n');
  assert.strictEqual(a.text, b.text);
  assert.strictEqual(a.text, '<!-- convidado -->\n<h1>Doce Encanto</h1>\n<p>Bem-vindo!</p>\n');
  assert.strictEqual(host.getMap('files').get('index.html').toString(), a.text);
});

test('mudanças simultâneas (antes de sincronizar) também convergem', () => {
  const host = new Y.Doc(), guest = new Y.Doc();
  host.getMap('files').set('a.js', new Y.Text('let x = 1;\n'));
  Y.applyUpdate(guest, Y.encodeStateAsUpdate(host), 'remote');
  const a = fakeEditor(host, 'a.js'), b = fakeEditor(guest, 'a.js');
  a.change(8, 1, '42');
  b.change(0, 0, '// oi\n');
  const ua = Y.encodeStateAsUpdate(host), ub = Y.encodeStateAsUpdate(guest);
  Y.applyUpdate(guest, ua, 'remote'); Y.applyUpdate(host, ub, 'remote');
  assert.strictEqual(a.text, b.text);
  assert.strictEqual(a.text, '// oi\nlet x = 42;\n');
});

test('segredos não são compartilhados e base64 vai e volta', () => {
  for (const f of ['.env', 'api/.env.local', 'certs/server.key', 'id_rsa', 'secrets.json']) assert.ok(L.isSecret(f), f);
  for (const f of ['.env.example', 'src/env.js', 'keys.md']) assert.ok(!L.isSecret(f), f);
  const u8 = new Uint8Array([0, 255, 10, 200]);
  assert.deepStrictEqual([...L.unb64(L.b64(u8))], [0, 255, 10, 200]);
});
