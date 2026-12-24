const test = require('node:test');
const assert = require('node:assert');
const K = require('../src/renderer/vscode-keys.js');

test('converte teclas do VS Code para o formato do NEXCODE', () => {
  assert.strictEqual(K.convertKey('ctrl+shift+k'), 'Ctrl+Shift+K');
  assert.strictEqual(K.convertKey('shift+alt+down'), 'Shift+Alt+Down');
  assert.strictEqual(K.convertKey('alt+shift+f'), 'Shift+Alt+F', 'ordem dos modificadores igual à do NEXCODE');
  assert.strictEqual(K.convertKey('f12'), 'F12');
  assert.strictEqual(K.convertKey('ctrl+='), 'Ctrl+=');
  assert.strictEqual(K.convertKey('ctrl+k ctrl+c'), null, 'acordes ficam de fora');
  assert.strictEqual(K.convertKey('cmd+p'), null);
});

test('importa keybindings.json com comentários, remoções e comandos desconhecidos', () => {
  const json = `// Coloque seus atalhos aqui
  [
    { "key": "ctrl+shift+d", "command": "editor.action.copyLinesDownAction" }, // duplicar linha
    { "key": "shift+alt+down", "command": "-editor.action.copyLinesDownAction" },
    { "key": "ctrl+e", "command": "workbench.action.quickOpen" },
    { "key": "ctrl+alt+l", "command": "gitlens.showQuickRepoStatus" },
    { "key": "ctrl+k ctrl+t", "command": "workbench.action.selectTheme" },
  ]`;
  const r = K.importKeybindings(json, { defaults: { 'sel.copyLineDown': 'Shift+Alt+Down', 'go.file': 'Ctrl+P' } });
  assert.deepStrictEqual(r.keys, { 'sel.copyLineDown': 'Ctrl+Shift+D', 'go.file': 'Ctrl+E' });
  assert.deepStrictEqual(r.skipped.map((s) => s.why), ['cmd', 'key']);
});

test('acha atalhos repetidos', () => {
  const c = K.conflicts([{ id: 'a', key: 'Ctrl+E' }, { id: 'b', key: 'ctrl+e' }, { id: 'c', key: 'Ctrl+P' }, { id: 'd', key: '' }]);
  assert.deepStrictEqual([...c.keys()].sort(), ['a', 'b']);
  assert.deepStrictEqual(c.get('a'), ['b']);
});
