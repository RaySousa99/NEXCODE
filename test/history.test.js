const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const H = require('../src/main/history.js');

test('linha do tempo: guarda, junta salvamentos seguidos, ignora iguais e limita', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexhist-'));
  H.init(dir);
  const root = 'E:\\Projetos\\Loja', t0 = 1_800_000_000_000;
  await H.add(root, 'index.html', 'v1', 'save', t0);
  await H.add(root, 'index.html', 'v1', 'save', t0 + 1000);           // igual: ignora
  await H.add(root, 'index.html', 'v2', 'save', t0 + 2000);           // < 1 min depois: junta com a anterior
  let l = await H.list(root, 'index.html');
  assert.strictEqual(l.length, 1);
  assert.strictEqual(await H.read(root, 'index.html', l[0].id), 'v2');
  await H.add(root, 'index.html', 'v3', 'replace', t0 + 3000);        // outro motivo: nova versão
  await H.add(root, 'index.html', 'v4', 'save', t0 + 120000);         // mais de 1 min: nova versão
  l = await H.list(root, 'index.html');
  assert.deepStrictEqual(l.map((e) => e.reason), ['save', 'replace', 'save']);
  for (let i = 0; i < H.MAX_ENTRIES + 5; i++) await H.add(root, 'a.css', 'x' + i, 'replace', t0 + i);
  assert.strictEqual((await H.list(root, 'a.css')).length, H.MAX_ENTRIES);
  assert.strictEqual(fs.readdirSync(path.dirname(path.join(dir, 'history', fs.readdirSync(path.join(dir, 'history'))[0], 'x'))).length, 2);
  assert.deepStrictEqual(await H.list('E:\\Projetos\\Outro', 'index.html'), []);
  await assert.rejects(H.read(root, 'index.html', '../x'));
});
