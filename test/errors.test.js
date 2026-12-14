const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const E = require('../src/renderer/errors.js');

const sample = fs.readFileSync(path.join(__dirname, 'fixtures', 'terminal-errors.txt'), 'utf8');

test('reconhece erros reais de Python e Node com arquivo e linha', () => {
  const errs = E.parse(sample);
  const byKey = Object.fromEntries(errs.map((e) => [e.key + ':' + path.basename(e.file || ''), e]));
  assert.equal(byKey['ModuleNotFoundError:a.py'].fix.pkg, 'requestsx');
  assert.equal(byKey['NameError:b.py'].line, 2);
  assert.equal(byKey['NameError:b.py'].x, 'y');
  assert.equal(byKey['SyntaxError:c.py'].line, 2);
  assert.equal(byKey['ReferenceError:d.js'].line, 2);
  assert.equal(byKey['ReferenceError:d.js'].col, 13);
  assert.ok(errs.some((e) => e.key === 'NodeModule' && e.fix.type === 'npm' && e.fix.pkg === 'expressx'));
  assert.equal(byKey['SyntaxError:f.js'].line, 2);
});

test('Django: migrações, tabela inexistente, porta ocupada e template', () => {
  const text = [
    "You have 18 unapplied migration(s). Your project may not work properly until you apply the migrations for app(s): admin, auth.",
    'Traceback (most recent call last):',
    '  File "C:\\\\proj\\\\.venv\\\\Lib\\\\site-packages\\\\django\\\\db\\\\backends\\\\utils.py", line 105, in _execute',
    '  File "C:\\\\proj\\\\loja\\\\views.py", line 12, in index',
    'django.db.utils.OperationalError: no such table: loja_produto',
    'Error: That port is already in use.',
    'django.template.exceptions.TemplateDoesNotExist: index.html'
  ].join('\r\n');
  const errs = E.parse(text);
  assert.deepEqual(errs.map((e) => e.key), ['Migrations', 'NoSuchTable', 'PortInUse', 'TemplateDoesNotExist']);
  assert.equal(errs[1].file, 'C:\\\\proj\\\\loja\\\\views.py'.replace(/\\\\\\\\/g, '\\\\'));
  assert.equal(errs[1].fix.type, 'migrate');
  assert.equal(errs[2].fix.type, 'ports');
});

test('módulos com nome de pacote diferente e comando inexistente', () => {
  const errs = E.parse("ModuleNotFoundError: No module named 'cv2'\n'pyhton' não é reconhecido como um comando interno\nbash: npx2: command not found\n");
  assert.equal(errs[0].fix.pkg, 'opencv-python');
  assert.deepEqual(errs.slice(1).map((e) => [e.key, e.x]), [['CommandMissing', 'pyhton'], ['CommandMissing', 'npx2']]);
});

test('explica nos três idiomas e ignora códigos de cor', () => {
  const [err] = E.parse("\x1b[31mNameError: name 'total' is not defined\x1b[0m");
  assert.match(E.explain(err, 'pt').text, /"total"/);
  assert.match(E.explain(err, 'en').title, /Name not defined/);
  assert.match(E.explain(err, 'es').title, /Nombre no definido/);
});

test('encontra referências de arquivo para virar link, sem pegar URLs', () => {
  const refs = E.fileRefs('  File "C:\\\\proj\\\\app.py", line 7, in <module> | src/index.js:12:5 | http://127.0.0.1:8000/ | Django 6.1.4');
  assert.deepEqual(refs.map((r) => [r.file.replace(/\\\\\\\\/g, '\\\\'), r.line, r.col]), [['C:\\\\proj\\\\app.py'.replace(/\\\\\\\\/g, '\\\\'), 7, 1], ['src/index.js', 12, 5]]);
});
