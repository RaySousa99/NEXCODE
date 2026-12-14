const test = require('node:test');
const assert = require('node:assert/strict');
const layout = require('../src/renderer/editor-layout.js');

test('splits a group on either axis and preserves existing groups', () => {
  const first = layout.group('g1');
  const horizontal = layout.splitGroup(first, 'g1', 'g2', 'horizontal', false, 's1');
  const nested = layout.splitGroup(horizontal, 'g2', 'g3', 'vertical', true, 's2');

  assert.deepEqual(layout.groupIds(nested), ['g1', 'g3', 'g2']);
  assert.equal(layout.findSplit(nested, 's1').axis, 'horizontal');
  assert.equal(layout.findSplit(nested, 's2').axis, 'vertical');
});

test('removing a group collapses its parent split without losing siblings', () => {
  const tree = layout.splitGroup(
    layout.splitGroup(layout.group('g1'), 'g1', 'g2', 'horizontal', false, 's1'),
    'g2', 'g3', 'vertical', false, 's2'
  );

  assert.deepEqual(layout.groupIds(layout.removeGroup(tree, 'g2')), ['g1', 'g3']);
  assert.deepEqual(layout.groupIds(layout.removeGroup(tree, 'missing')), ['g1', 'g2', 'g3']);
  assert.deepEqual(layout.groupIds(layout.removeGroup(layout.group('g1'), 'g1')), []);
});

test('rejects invalid splits', () => {
  assert.throws(() => layout.splitGroup(layout.group('g1'), 'g1', 'g2', 'diagonal'));
  assert.throws(() => layout.splitGroup(layout.group('g1'), 'missing', 'g2'));
  assert.throws(() => layout.splitGroup(layout.group('g1'), 'g1', 'g1'));
});
