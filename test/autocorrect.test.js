const test = require('node:test');
const assert = require('node:assert');
const A = require('../src/renderer/autocorrect');
const AI = require('../src/renderer/ai');

test('corrige os erros comuns de português mantendo maiúsculas', () => {
  const ac = A.create({ lang: () => 'pt' });
  assert.strictEqual(ac.decide('nao', 'a'), 'não');
  assert.strictEqual(ac.decide('Voce', 'b'), 'Você');
  assert.strictEqual(ac.decide('CONFIGURACAO', 'c'), 'CONFIGURAÇÃO');
  assert.strictEqual(ac.decide('tambem', 'd'), 'também');
});

test('não mexe em palavras certas, verbos sem acento nem nomes de código', () => {
  const ac = A.create({ lang: () => 'pt' });
  for (const w of ['casa', 'pagina', 'numero', 'publico', 'esta', 'nomeDeVariavel', 'a']) assert.strictEqual(ac.decide(w, 'x' + w), null, w);
});

test('se a pessoa escreve de novo do jeito dela no mesmo lugar, a palavra fica e não é mais corrigida', () => {
  const saved = [];
  const ac = A.create({ lang: () => 'pt', onIgnore: (w) => saved.push(w) });
  assert.strictEqual(ac.decide('entao', 'f:1:1'), 'então');
  assert.strictEqual(ac.decide('entao', 'f:1:1'), null);
  assert.strictEqual(ac.decide('entao', 'f:9:3'), null);
  assert.deepStrictEqual(saved, ['entao']);
  // lista salva volta na próxima vez
  assert.strictEqual(A.create({ lang: () => 'pt', ignored: saved }).decide('entao', 'k'), null);
});

test('Ctrl+Z logo depois da correção também conta como insistir', () => {
  const ac = A.create({ lang: () => 'pt' });
  assert.strictEqual(ac.decide('voce', 'p'), 'você');
  ac.undone('voce');
  assert.strictEqual(ac.decide('voce', 'q'), null);
});

test('em outros idiomas usa só a sugestão do corretor que troca acentos', () => {
  const ac = A.create({ lang: () => 'es', check: (w) => w === 'cancion' || w === 'xyz', suggest: (w) => (w === 'cancion' ? ['canción'] : ['xy']) });
  assert.strictEqual(ac.decide('cancion', 'a'), 'canción');
  assert.strictEqual(ac.decide('xyz', 'b'), null);
  assert.strictEqual(ac.decide('nao', 'c'), null);
});

test('palavra antes do cursor: ignora pedaços de caminho, nome_de_código e e-mail', () => {
  assert.strictEqual('eu nao'.match(A.WORD)[1], 'nao');
  for (const s of ['src/nao', 'meu_nao', 'x.nao', 'ray@nao', '#nao']) assert.strictEqual(s.match(A.WORD), null, s);
  assert.ok(A.SEP.test(' ') && A.SEP.test('.') && A.SEP.test('\n    ') && !A.SEP.test('a'));
});

test('/prompts: pedido tem a IA, o tema, o detalhe e o formato com blocos', () => {
  const pt = AI.promptsRequest('midjourney', 'Imagens e arte', 'logo de padaria', 'pt');
  assert.match(pt, /Midjourney \(gerador de imagens\)/);
  assert.match(pt, /"Imagens e arte", com foco em: logo de padaria/);
  assert.match(pt, /--ar/);
  assert.match(pt, /```text/);
  assert.match(AI.promptsRequest('chatgpt', 'Studying', '', 'en'), /Write everything in English/);
  assert.strictEqual(AI.PROMPT_AIS.length, 14);
  assert.strictEqual(AI.PROMPT_THEMES.length, 14);
});

test('/prompts: TXT sem Markdown e PDF sem botões', () => {
  const md = '### 1. Post\nPara que serve: **vender**.\n```text\nEscreva sobre [produto].\n```\n## Dicas\n- uma';
  const meta = { title: 'Prompts para ChatGPT — Redes sociais', sub: 'hoje', foot: 'rodapé' };
  const txt = AI.promptsTxt(md, meta);
  assert.match(txt, /^Prompts para ChatGPT — Redes sociais\nhoje\n=+/);
  assert.match(txt, /1\. Post\n-+\nPara que serve: vender\.\n\nEscreva sobre \[produto\]\./);
  assert.ok(!/```|###|\*\*/.test(txt));
  const html = AI.promptsHtml(md, meta);
  assert.match(html, /<h1>Prompts para ChatGPT — Redes sociais<\/h1>/);
  assert.match(html, /<pre><code>Escreva sobre \[produto\]\.<\/code><\/pre>/);
  assert.ok(!/data-ai-copy|data-ai-insert|<script/i.test(html));
});
