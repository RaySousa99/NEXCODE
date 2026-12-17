const test = require('node:test');
const assert = require('node:assert');
const S = require('../src/renderer/term-suggest.js');

test('tira o prompt do PowerShell, cmd e bash', () => {
  assert.strictEqual(S.extractInput('PS E:\\Projetos\\loja> git st'), 'git st');
  assert.strictEqual(S.extractInput('(.venv) PS E:\\x> pip'), 'pip');
  assert.strictEqual(S.extractInput('E:\\Projetos> npm i'), 'npm i');
  assert.strictEqual(S.extractInput('ray@pc:~/loja$ python man'), 'python man');
  assert.strictEqual(S.extractInput('>>> print'), null);
  assert.strictEqual(S.extractInput('saída de um programa'), null);
});

test('histórico vem primeiro e só sugere o que começa igual', () => {
  const r = S.suggest('git c', { history: ['git commit -m "ajustes"', 'npm run dev'] });
  assert.strictEqual(r[0].text, 'git commit -m "ajustes"');
  assert.ok(r.every((x) => x.text.toLowerCase().startsWith('git c')));
});

test('scripts do package.json, Django e arquivos', () => {
  assert.ok(S.suggest('npm run b', { scripts: ['build', 'dev'] }).some((x) => x.text === 'npm run build'));
  assert.ok(S.suggest('python manage.py mi', {}).some((x) => x.text === 'python manage.py migrate'));
  const files = [{ p: 'src', dir: true }, { p: 'src/app.py' }, { p: 'main.py' }, { p: 'index.js' }];
  assert.deepStrictEqual(S.suggest('python ma', { files }).map((x) => x.text), ['python manage.py runserver', 'python manage.py migrate', 'python manage.py makemigrations', 'python main.py'].filter((t) => t.startsWith('python ma')));
  assert.ok(S.suggest('cd s', { files, shell: 'powershell' }).some((x) => x.text === 'cd src'));
  assert.ok(!S.suggest('node i', { files }).some((x) => x.text.endsWith('.py')));
});

test('nada para entrada vazia e histórico sem repetir', () => {
  assert.deepStrictEqual(S.suggest('', {}), []);
  assert.deepStrictEqual(S.remember(['a', 'b'], 'b'), ['b', 'a']);
});
