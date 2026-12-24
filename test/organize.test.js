const test = require('node:test');
const assert = require('node:assert');
global.window = global.window || {};
const O = require('../src/renderer/organize.js');

test('organiza imports do JavaScript: ordena, junta e tira os não usados', () => {
  const src = [
    "// app",
    "import { useState, useEffect } from 'react';",
    "import './estilo.css';",
    "import { soma } from './util';",
    "import axios from 'axios';",
    "import { b, a } from './util';",
    "import lodash from 'lodash';",
    "",
    "export default function App() { const [x] = useState(soma(a, 1)); return axios.get(x); }",
    ""
  ].join('\n');
  assert.strictEqual(O.organizeJs(src), [
    "// app",
    "import './estilo.css';",
    "import axios from 'axios';",
    "import { useState } from 'react';",
    "",
    "import { a, soma } from './util';",
    "",
    "export default function App() { const [x] = useState(soma(a, 1)); return axios.get(x); }",
    ""
  ].join('\n'));
});

test('JavaScript: aliases, namespace, sem ponto e vírgula e arquivo sem imports', () => {
  const src = 'import * as fs from "fs"\nimport { join as j, extname } from "path"\n\nconsole.log(fs, j)\n';
  assert.strictEqual(O.organizeJs(src), 'import * as fs from "fs"\nimport { join as j } from "path"\n\nconsole.log(fs, j)\n');
  assert.strictEqual(O.organizeJs('const a = 1;\n'), null);
});

test('organiza imports do Python em grupos (padrão, terceiros, locais)', () => {
  const src = [
    '"""Módulo."""',
    'import sys',
    'from flask import Flask, request',
    'import os',
    'from .models import Produto',
    'import json',
    'from typing import List, Dict',
    '',
    'app = Flask(__name__)',
    'def lista() -> List[Produto]:',
    '    return os.listdir(sys.argv[1])',
    ''
  ].join('\n');
  assert.strictEqual(O.organizePy(src), [
    '"""Módulo."""',
    'import os',
    'import sys',
    'from typing import List',
    '',
    'from flask import Flask',
    '',
    'from .models import Produto',
    '',
    'app = Flask(__name__)',
    'def lista() -> List[Produto]:',
    '    return os.listdir(sys.argv[1])',
    ''
  ].join('\n'));
  assert.ok(O.organizePy('import os\nimport sys\n', { file: 'pkg/__init__.py' }).includes('import sys'), '__init__.py não perde imports');
});

test('limpeza básica: espaços no fim, linhas em branco e tabs', () => {
  assert.strictEqual(O.tidy('a:   \n\n\n\n\tb: 1\t\n\n', { lang: 'yaml', tabSize: 2 }), 'a:\n\n\n  b: 1\n');
  assert.strictEqual(O.tidy('linha com quebra  \nfim', { lang: 'markdown' }), 'linha com quebra  \nfim\n');
  assert.strictEqual(O.tidy('all:\n\tgcc a.c   \n', { lang: 'makefile' }), 'all:\n\tgcc a.c\n');
  assert.strictEqual(O.tidy('x\r\ny  \r\n', {}), 'x\r\ny\r\n');
});
