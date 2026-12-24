const test = require('node:test');
const assert = require('node:assert');
global.window = global.window || {};
require('../src/renderer/data.js');
const M = require('../src/renderer/theme-maker.js');

test('monta um tema completo a partir das cores escolhidas e volta para o rascunho', () => {
  const base = window.NEX_DATA.THEMES.find((x) => x.id === 'floresta');
  const d = M.draftOf(base, 'meu-teste', 'Meu teste');
  const th = M.build(d);
  assert.strictEqual(th.type, 'dark');
  for (const k of ['p1', 'p2', 'p3', 'ln', 'sel', 'statusInk', 'title']) assert.match(th.ui[k], M.HEX, k);
  assert.strictEqual(th.syn.kw, base.syn.kw);
  assert.deepStrictEqual(M.checks(th), [], 'tema Floresta passa nos contrastes');
  assert.strictEqual(th.ui.statusInk, '#ffffff');
});

test('avisa quando o texto fica difícil de ler', () => {
  const base = window.NEX_DATA.THEMES.find((x) => x.id === 'papel');
  const d = M.draftOf(base, 'x', 'X'); d.code.kw = '#f0e8d8'; d.ink = '#e0d8c8';
  const keys = M.checks(M.build(d)).map((c) => c.key);
  assert.ok(keys.includes('ink') && keys.includes('code.kw'));
});

test('valida tema importado e recusa arquivos estranhos', () => {
  const base = window.NEX_DATA.THEMES.find((x) => x.id === 'cafe');
  const ok = M.validate({ nexcode: 'theme', theme: { ...base, n: 'Café da Ana' } });
  assert.strictEqual(ok.id, 'meu-cafe-da-ana'); assert.strictEqual(ok.custom, true);
  assert.strictEqual(M.validate({ ui: { bg: 'red' }, syn: {} }), null);
  assert.strictEqual(M.validate(null), null);
});
