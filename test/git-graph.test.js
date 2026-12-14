const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../src/renderer/git-graph.js');

test('histórico com ramo e fusão: colunas e linhas', () => {
  // M (merge de B em A2) <- A2 <- A1, M <- B1 <- A1
  const commits = [
    { hash: 'M', parents: ['A2', 'B1'] },
    { hash: 'A2', parents: ['A1'] },
    { hash: 'B1', parents: ['A1'] },
    { hash: 'A1', parents: [] }
  ];
  const rows = G.layout(commits);
  assert.deepEqual(rows.map((r) => r.col), [0, 0, 1, 0]);
  assert.ok(rows[0].segments.some((s) => s.x1 === 0 && s.x2 === 1 && s.y1 === 1)); // merge abre a coluna 1
  assert.ok(rows[1].segments.some((s) => s.x1 === 1 && s.x2 === 1 && s.y2 === 2)); // linha do ramo passa ao lado
  assert.ok(rows[3].segments.some((s) => s.x1 === 1 && s.x2 === 0 && s.y2 === 1)); // ramo volta para A1
  assert.equal(Math.max(...rows.map((r) => r.width)), 2);
});

test('histórico linear fica numa coluna só', () => {
  const rows = G.layout([{ hash: 'c', parents: ['b'] }, { hash: 'b', parents: ['a'] }, { hash: 'a', parents: [] }]);
  assert.deepEqual(rows.map((r) => [r.col, r.width]), [[0, 1], [0, 1], [0, 1]]);
});

test('lê branches, tags e remotos', () => {
  assert.deepEqual(G.parseRefs('HEAD -> main, origin/main, tag: v0.4.2, dev'), [
    { name: 'main', kind: 'head' }, { name: 'origin/main', kind: 'remote' }, { name: 'v0.4.2', kind: 'tag' }, { name: 'dev', kind: 'branch' }
  ]);
});

test('acha e resolve conflitos', () => {
  const text = 'a\n<<<<<<< HEAD\nmeu\n=======\ndeles\n>>>>>>> feature\nb\n<<<<<<< HEAD\nx\n=======\ny\n>>>>>>> feature';
  const blocks = G.conflicts(text);
  assert.equal(blocks.length, 2);
  assert.deepEqual([blocks[0].start, blocks[0].mid, blocks[0].end, blocks[0].incomingLabel], [2, 4, 6, 'feature']);
  assert.equal(G.resolve(text, blocks[0], 'current').split('\n').slice(0, 3).join('|'), 'a|meu|b');
  assert.equal(G.resolve(text, blocks[0], 'incoming').split('\n')[1], 'deles');
  assert.equal(G.resolve(text, blocks[0], 'both').split('\n').slice(1, 3).join('|'), 'meu|deles');
});
