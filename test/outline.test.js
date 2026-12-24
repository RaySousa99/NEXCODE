const test = require('node:test');
const assert = require('node:assert/strict');
const O = require('../src/renderer/outline.js');
const names = (l) => l.map((x) => `${x.depth}:${x.kind}:${x.name}`);
test('Python: classes, métodos e funções com o nível certo', () => {
  const r = O.parse('python', 'import os\nMAX_ITENS = 10\nclass Loja:\n    def __init__(self, nome):\n        self.nome = nome\n    async def vender(self):\n        pass\n\ndef main():\n    pass\n');
  assert.deepEqual(names(r), ['0:const:MAX_ITENS', '0:class:Loja', '1:method:__init__', '1:method:vender', '0:function:main']);
  assert.equal(r[2].line, 4);
});
test('HTML: títulos e seções; CSS: seletores e @media; Markdown', () => {
  const h = O.parse('html', '<header id="topo">\n<h1>Loja <b>da Ana</b></h1>\n<section class="produtos grade">\n<h2>Produtos</h2>\n');
  assert.deepEqual(names(h), ['0:element:<header> #topo', '0:heading:Loja da Ana', '0:element:<section> .produtos', '1:heading:Produtos']);
  const c = O.parse('css', 'body { margin: 0; }\n.card,\n.btn { color: red; }\n@media (max-width: 600px) {\n  .card { padding: 4px; }\n}\n');
  assert.deepEqual(names(c), ['0:selector:body', '0:selector:.btn', '0:at:@media (max-width: 600px)', '1:selector:.card']);
  assert.deepEqual(names(O.parse('markdown', '# Título\ntexto\n```\n# não é título\n```\n## Parte 2\n')), ['0:heading:Título', '1:heading:Parte 2']);
});
test('Go, Rust, JSON e linguagem sem leitor', () => {
  assert.deepEqual(names(O.parse('go', 'package main\ntype Loja struct {\n}\nfunc (l *Loja) Vender() {\n}\nfunc main() {\n}\n')), ['0:class:Loja', '0:method:Vender', '0:function:main']);
  assert.deepEqual(names(O.parse('rust', 'pub struct Loja {}\nimpl Loja {\n    pub fn new() -> Self { Loja {} }\n}\nfn main() {}\n')), ['0:class:Loja', '0:class:impl Loja', '1:function:new', '0:function:main']);
  const j = O.parse('json', '{\n  "name": "app",\n  "scripts": {\n    "dev": "vite"\n  }\n}\n');
  assert.deepEqual(names(j), ['0:key:name', '0:object:scripts', '1:key:dev']); assert.equal(j[2].line, 4);
  assert.equal(O.parse('plaintext', 'oi'), null);
});
