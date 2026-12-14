const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../src/renderer/site-preview.js');

const html = `{% load static %}
<header class="topo">
  <h1>Café Aurora</h1>
  <nav>
    <a href="#cardapio">Cardápio</a>
  </nav>
</header>
<main id="cardapio">
  <section class="card">
    <h2>Espresso da casa</h2>
  </section>
  <section class="card destaque">
    <h2>Cappuccino</h2>
  </section>
</main>`;
const css = `.topo {
  display: flex;
}
.card,
.cardapio-item {
  padding: 24px;
}
.card h2 { margin: 0; }
h1 { color: red; }`;
const files = [{ p: 'templates/index.html', text: html }, { p: 'static/style.css', text: css }, { p: 'static/app.js', text: 'const card = 1;' }];

test('acha a linha pelo id, pelas classes e pelo texto', () => {
  assert.equal(S.findMarkup({ tag: 'main', id: 'cardapio', classes: [], text: '' }, files).line, 8);
  assert.equal(S.findMarkup({ tag: 'section', id: '', classes: ['card', 'destaque'], text: '' }, files).line, 12);
  assert.equal(S.findMarkup({ tag: 'h2', id: '', classes: [], text: 'Cappuccino' }, files).line, 13);
  assert.equal(S.findMarkup({ tag: 'a', id: '', classes: [], text: 'Cardápio', attrs: { href: '#cardapio' } }, files).line, 5);
  assert.equal(S.findMarkup({ tag: 'video', id: '', classes: [], text: '' }, files), null);
});

test('acha as regras de CSS da classe sem confundir com nomes parecidos', () => {
  const rules = S.findStyles({ tag: 'section', id: '', classes: ['card'] }, files);
  assert.deepEqual(rules.map((r) => [r.p, r.line]), [['static/style.css', 4], ['static/style.css', 8]]);
  const viaParent = S.findStyles({ tag: 'h1', id: '', classes: [], parents: [{ tag: 'header', id: '', classes: ['topo'] }] }, files);
  assert.equal(viaParent[0].line, 1);
});

test('aparelhos cabem lado a lado na mesma escala', () => {
  const out = S.layout(S.DEVICES, 1200, 700);
  assert.equal(out.length, 3);
  assert.ok(out.every((d) => d.scale === out[0].scale));
  assert.ok(out.reduce((sum, d) => sum + d.boxW, 0) <= 1200);
  assert.ok(Math.max(...out.map((d) => d.boxH)) <= 700);
  assert.equal(S.describe({ tag: 'section', id: 'x', classes: ['card', 'destaque'] }), 'section#x.card.destaque');
});
