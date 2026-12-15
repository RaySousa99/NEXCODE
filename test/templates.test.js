const test = require('node:test');
const assert = require('node:assert');
const T = require('../src/renderer/templates.js');

test('WhatsApp e Instagram são normalizados', () => {
  assert.strictEqual(T.whatsNumber('(19) 99999-1234'), '5519999991234');
  assert.strictEqual(T.whatsNumber('+55 19 3333-4444'), '551933334444');
  assert.strictEqual(T.igHandle('https://www.instagram.com/loja.x/'), 'loja.x');
  assert.strictEqual(T.igHandle('@loja'), 'loja');
});

test('texto sobre a cor do cliente fica legível', () => {
  assert.strictEqual(T.onColor('#ffe066'), '#141414');
  assert.strictEqual(T.onColor('#1f3a5f'), '#ffffff');
});

test('todos os modelos geram arquivos com os dados do cliente e escapam HTML', () => {
  for (const { id } of T.TEMPLATES) {
    const f = T.build(id, { name: 'Loja <b>&</b> Cia', whatsapp: '19999991234', city: 'Analândia', instagram: '@loja', color: '#123456', accent: 'xyz' });
    assert.deepStrictEqual(Object.keys(f).sort(), ['img/.gitkeep', 'index.html', 'script.js', 'style.css']);
    assert.ok(f['index.html'].includes('Loja &lt;b&gt;&amp;&lt;/b&gt; Cia'), id);
    assert.ok(!f['index.html'].includes('<b>&</b>'), id);
    assert.ok(f['style.css'].includes('--cor: #123456'), id);
    assert.ok(f['style.css'].includes('--destaque: #f2b134'), id + ' cor inválida usa a padrão');
    assert.ok(f['script.js'].includes("'5519999991234'"), id);
    new Function(f['script.js'].replace(/document|window/g, 'globalThis'));
  }
});

test('modelo desconhecido dá erro', () => assert.throws(() => T.build('nada', {})));
