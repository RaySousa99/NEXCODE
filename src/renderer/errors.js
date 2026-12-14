/* Erros do terminal: reconhece erros de Python, Django e Node.js na saída do terminal,
   explica em português, inglês ou espanhol e sugere uma correção quando ela é um comando simples.
   Usado no navegador (window.NexErrors) e nos testes (require). */
(function (root) {
  const ANSI = /\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[@-Z\\-_]/g;
  const strip = (text) => String(text || '').replace(ANSI, '').replace(/\r(?!\n)/g, '\n').replace(/\r\n/g, '\n');

  // nome do módulo importado → pacote do pip (os casos em que são diferentes)
  const PIP_NAMES = {
    cv2: 'opencv-python', PIL: 'pillow', yaml: 'pyyaml', sklearn: 'scikit-learn', bs4: 'beautifulsoup4', dotenv: 'python-dotenv',
    rest_framework: 'djangorestframework', corsheaders: 'django-cors-headers', crispy_forms: 'django-crispy-forms', jwt: 'pyjwt',
    dateutil: 'python-dateutil', psycopg2: 'psycopg2-binary', MySQLdb: 'mysqlclient', serial: 'pyserial', speech_recognition: 'SpeechRecognition',
    googleapiclient: 'google-api-python-client', telegram: 'python-telegram-bot', docx: 'python-docx', pptx: 'python-pptx', fitz: 'pymupdf',
    Crypto: 'pycryptodome', win32api: 'pywin32', win32com: 'pywin32', magic: 'python-magic', decouple: 'python-decouple', environ: 'django-environ'
  };

  /* Explicações: [título, explicação] em pt / en / es. {x} = parte da mensagem do erro. */
  const KB = {
    ModuleNotFoundError: {
      pt: ['Pacote não instalado', 'O Python não encontrou o módulo "{x}". Ele precisa ser instalado no ambiente do projeto (.venv) com o pip.'],
      en: ['Package not installed', 'Python could not find the module "{x}". Install it in the project environment (.venv) with pip.'],
      es: ['Paquete no instalado', 'Python no encontró el módulo "{x}". Hay que instalarlo en el entorno del proyecto (.venv) con pip.']
    },
    ImportError: {
      pt: ['Importação falhou', 'O módulo existe, mas o nome importado não foi encontrado nele. Confira a grafia e a versão do pacote.'],
      en: ['Import failed', 'The module exists, but the imported name was not found in it. Check the spelling and the package version.'],
      es: ['La importación falló', 'El módulo existe, pero el nombre importado no está en él. Revisa la ortografía y la versión del paquete.']
    },
    NameError: {
      pt: ['Nome não definido', 'Você usou "{x}" antes de criar ou importar. Confira se está escrito igual e se foi definido acima.'],
      en: ['Name not defined', 'You used "{x}" before creating or importing it. Check the spelling and that it is defined above.'],
      es: ['Nombre no definido', 'Usaste "{x}" antes de crearlo o importarlo. Revisa la ortografía y que esté definido arriba.']
    },
    SyntaxError: {
      pt: ['Erro de sintaxe', 'O código tem algo escrito de um jeito que a linguagem não entende: parêntese, aspas ou dois-pontos faltando, ou uma vírgula a mais.'],
      en: ['Syntax error', 'Something is written in a way the language does not understand: a missing parenthesis, quote or colon, or an extra comma.'],
      es: ['Error de sintaxis', 'Hay algo escrito de una forma que el lenguaje no entiende: falta un paréntesis, comillas o dos puntos, o sobra una coma.']
    },
    IndentationError: {
      pt: ['Recuo errado', 'No Python o recuo (espaços no início da linha) faz parte do código. Alinhe a linha com o bloco em que ela está.'],
      en: ['Wrong indentation', 'In Python, indentation is part of the code. Align the line with the block it belongs to.'],
      es: ['Sangría incorrecta', 'En Python la sangría forma parte del código. Alinea la línea con su bloque.']
    },
    TypeError: {
      pt: ['Tipo errado', 'Uma operação recebeu um valor do tipo errado (por exemplo, somar texto com número ou chamar algo que não é função): {x}'],
      en: ['Wrong type', 'An operation received a value of the wrong type (for example, adding text to a number or calling something that is not a function): {x}'],
      es: ['Tipo incorrecto', 'Una operación recibió un valor del tipo equivocado (por ejemplo, sumar texto con número o llamar algo que no es función): {x}']
    },
    ValueError: {
      pt: ['Valor inválido', 'O tipo está certo, mas o valor não serve (por exemplo, int("abc")): {x}'],
      en: ['Invalid value', 'The type is right but the value is not (for example, int("abc")): {x}'],
      es: ['Valor inválido', 'El tipo es correcto pero el valor no sirve (por ejemplo, int("abc")): {x}']
    },
    KeyError: {
      pt: ['Chave não existe', 'O dicionário não tem a chave {x}. Use .get() ou confira se ela foi criada.'],
      en: ['Missing key', 'The dictionary has no key {x}. Use .get() or check that it was created.'],
      es: ['Clave inexistente', 'El diccionario no tiene la clave {x}. Usa .get() o revisa que se haya creado.']
    },
    IndexError: {
      pt: ['Posição fora da lista', 'Você pediu uma posição que a lista não tem. Lembre que a contagem começa em 0.'],
      en: ['Index out of range', 'You asked for a position the list does not have. Counting starts at 0.'],
      es: ['Índice fuera de rango', 'Pediste una posición que la lista no tiene. El conteo empieza en 0.']
    },
    AttributeError: {
      pt: ['Atributo não existe', 'O objeto não tem esse atributo ou método: {x}. Pode ser um nome escrito errado ou uma variável que está vazia (None).'],
      en: ['Missing attribute', 'The object has no such attribute or method: {x}. It may be misspelled or the variable may be None.'],
      es: ['Atributo inexistente', 'El objeto no tiene ese atributo o método: {x}. Puede estar mal escrito o la variable ser None.']
    },
    ZeroDivisionError: {
      pt: ['Divisão por zero', 'O código tentou dividir por zero. Confira o valor antes de dividir.'],
      en: ['Division by zero', 'The code tried to divide by zero. Check the value before dividing.'],
      es: ['División por cero', 'El código intentó dividir por cero. Revisa el valor antes de dividir.']
    },
    FileNotFoundError: {
      pt: ['Arquivo não encontrado', 'O arquivo ou a pasta não existe nesse caminho: {x}. O caminho é relativo à pasta onde o comando rodou.'],
      en: ['File not found', 'The file or folder does not exist at this path: {x}. Relative paths start from where the command ran.'],
      es: ['Archivo no encontrado', 'El archivo o la carpeta no existe en esa ruta: {x}. Las rutas relativas parten de donde se ejecutó el comando.']
    },
    TemplateDoesNotExist: {
      pt: ['Template não encontrado', 'O Django não achou o template "{x}". Confira se o arquivo está em templates/ e se a pasta está em TEMPLATES > DIRS no settings.py.'],
      en: ['Template not found', 'Django could not find the template "{x}". Check that it is in templates/ and that the folder is in TEMPLATES > DIRS in settings.py.'],
      es: ['Plantilla no encontrada', 'Django no encontró la plantilla "{x}". Revisa que esté en templates/ y que la carpeta esté en TEMPLATES > DIRS en settings.py.']
    },
    NoSuchTable: {
      pt: ['Tabela não existe no banco', 'O banco ainda não tem essa tabela. Rode as migrações para criar.'],
      en: ['Table missing in the database', 'The database does not have this table yet. Run the migrations to create it.'],
      es: ['La tabla no existe en la base', 'La base de datos aún no tiene esa tabla. Ejecuta las migraciones para crearla.']
    },
    Migrations: {
      pt: ['Migrações pendentes', 'Existem migrações que ainda não foram aplicadas no banco. Rode migrate para atualizar as tabelas.'],
      en: ['Pending migrations', 'There are migrations not applied to the database yet. Run migrate to update the tables.'],
      es: ['Migraciones pendientes', 'Hay migraciones que aún no se aplicaron. Ejecuta migrate para actualizar las tablas.']
    },
    DisallowedHost: {
      pt: ['Endereço não permitido', 'O Django bloqueou esse endereço. Adicione o domínio em ALLOWED_HOSTS no settings.py.'],
      en: ['Host not allowed', 'Django blocked this address. Add the domain to ALLOWED_HOSTS in settings.py.'],
      es: ['Dirección no permitida', 'Django bloqueó esa dirección. Añade el dominio a ALLOWED_HOSTS en settings.py.']
    },
    PortInUse: {
      pt: ['Porta ocupada', 'Outro programa já está usando essa porta. Feche o outro servidor (painel Portas) ou use outra porta.'],
      en: ['Port in use', 'Another program is already using this port. Close the other server (Ports panel) or use another port.'],
      es: ['Puerto ocupado', 'Otro programa ya usa ese puerto. Cierra el otro servidor (panel Puertos) o usa otro puerto.']
    },
    NodeModule: {
      pt: ['Pacote do Node não instalado', 'O Node não encontrou o pacote "{x}". Instale com o npm na pasta do projeto.'],
      en: ['Node package not installed', 'Node could not find the package "{x}". Install it with npm in the project folder.'],
      es: ['Paquete de Node no instalado', 'Node no encontró el paquete "{x}". Instálalo con npm en la carpeta del proyecto.']
    },
    NodeLocalModule: {
      pt: ['Arquivo importado não encontrado', 'O caminho do require/import não aponta para um arquivo que existe: {x}'],
      en: ['Imported file not found', 'The require/import path does not point to an existing file: {x}'],
      es: ['Archivo importado no encontrado', 'La ruta del require/import no apunta a un archivo existente: {x}']
    },
    ReferenceError: {
      pt: ['Variável não existe', 'O JavaScript não conhece "{x}". Confira a grafia, se foi declarada (let/const) e se está no escopo certo.'],
      en: ['Variable does not exist', 'JavaScript does not know "{x}". Check the spelling, that it was declared (let/const) and the scope.'],
      es: ['La variable no existe', 'JavaScript no conoce "{x}". Revisa la ortografía, que esté declarada (let/const) y el ámbito.']
    },
    CommandMissing: {
      pt: ['Comando não encontrado', 'O terminal não conhece o comando "{x}". O programa não está instalado ou não está no PATH.'],
      en: ['Command not found', 'The terminal does not know the command "{x}". The program is not installed or not in PATH.'],
      es: ['Comando no encontrado', 'La terminal no conoce el comando "{x}". El programa no está instalado o no está en el PATH.']
    },
    Generic: {
      pt: ['Erro', 'O programa parou com este erro: {x}'],
      en: ['Error', 'The program stopped with this error: {x}'],
      es: ['Error', 'El programa se detuvo con este error: {x}']
    }
  };

  const EXC_LINE = /^([A-Za-z_][\w.]*(?:Error|Exception|DoesNotExist|Warning|Interrupt)|Error)(?: \[[\w-]+\])?: ?(.*)$/;
  const PY_FRAME = /^\s*File "([^"]+)", line (\d+)/;
  const NODE_FRAME = /\(?((?:[A-Za-z]:)?[^\s():"']+\.[cm]?[jt]sx?):(\d+):(\d+)\)?\s*$/;
  const NODE_HEAD = /^((?:[A-Za-z]:)?[^\s():"']+\.[cm]?[jt]sx?):(\d+)\s*$/;
  const ignoredFile = (file) => /[\\/](site-packages|node_modules|\.venv|venv|lib[\\/]python\d|node:internal)[\\/]|^node:|^<frozen|^internal[\\/]/i.test(file);

  function classify(type, message) {
    const base = type.split('.').pop();
    if (base === 'ModuleNotFoundError' || (base === 'ImportError' && /No module named/.test(message))) {
      const name = (message.match(/No module named ['"]?([\w.]+)['"]?/) || [])[1] || '';
      const top = name.split('.')[0];
      return { key: 'ModuleNotFoundError', x: name, fix: top ? { type: 'pip', pkg: PIP_NAMES[top] || top } : null };
    }
    if (/OperationalError/.test(type) && /no such table|does not exist/i.test(message)) return { key: 'NoSuchTable', x: message, fix: { type: 'migrate' } };
    if (/TemplateDoesNotExist/.test(type)) return { key: 'TemplateDoesNotExist', x: message.trim() };
    if (/DisallowedHost/.test(type)) return { key: 'DisallowedHost', x: message };
    if (base === 'Error' && /Cannot find module ['"]([^'"]+)['"]/.test(message)) {
      const mod = message.match(/Cannot find module ['"]([^'"]+)['"]/)[1];
      if (/^[.\/\\]|^[A-Za-z]:/.test(mod)) return { key: 'NodeLocalModule', x: mod };
      const pkg = mod.startsWith('@') ? mod.split('/').slice(0, 2).join('/') : mod.split('/')[0];
      return { key: 'NodeModule', x: pkg, fix: { type: 'npm', pkg } };
    }
    if (/EADDRINUSE|address already in use|port is already in use/i.test(message)) return { key: 'PortInUse', x: message, fix: { type: 'ports' } };
    if (base === 'ReferenceError') return { key: 'ReferenceError', x: (message.match(/^(\S+) is not defined/) || [])[1] || message };
    if (base === 'NameError') return { key: 'NameError', x: (message.match(/name '([^']+)'/) || [])[1] || message };
    if (KB[base]) return { key: base, x: message };
    if (/Error$/.test(base) && KB[base.replace(/^.*?(\w+Error)$/, '$1')]) return { key: base.replace(/^.*?(\w+Error)$/, '$1'), x: message };
    return { key: 'Generic', x: `${type}: ${message}`.trim() };
  }

  /* Procura erros num trecho de saída do terminal. Devolve a lista na ordem em que aparecem. */
  function parse(text) {
    const lines = strip(text).split('\n');
    const found = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      // erros sem traceback
      let m;
      if ((m = line.match(/You have (\d+) unapplied migration/))) { found.push({ ...pack('Migrations', `${m[1]}`, null, { type: 'migrate' }), type: 'Migrations', message: line.trim(), severity: 'warning' }); continue; }
      if (/That port is already in use|EADDRINUSE|address already in use/i.test(line) && !EXC_LINE.test(line.trim())) { found.push({ ...pack('PortInUse', line.trim(), null, { type: 'ports' }), type: 'PortInUse', message: line.trim(), severity: 'error' }); continue; }
      if ((m = line.match(/^'?([\w.\-]+)'? (?:is not recognized as an internal or external command|não é reconhecido como um comando interno)/i)) ||
          (m = line.match(/^(?:bash: |zsh: |sh: \d+: )?([\w.\-]+): command not found/)) ||
          (m = line.match(/(?:The term|O termo) '([^']+)' (?:is not recognized|não é reconhecido)/i))) {
        found.push({ ...pack('CommandMissing', m[1]), type: 'CommandMissing', message: line.trim(), severity: 'error' }); continue;
      }
      const exc = line.match(EXC_LINE);
      if (!exc || /^\s/.test(line)) continue;
      const [, type, rawMessage] = exc;
      const message = rawMessage.trim();
      // descobre o arquivo: frames do Python acima, "at (arquivo:linha:coluna)" do Node abaixo, ou "arquivo:linha" acima (SyntaxError do Node)
      let file = null, lineNo = null, col = null;
      // frames do Python: só dentro do bloco do traceback (linhas recuadas logo acima do erro)
      for (let j = i - 1; j >= Math.max(0, i - 80); j--) {
        const prev = lines[j];
        const f = prev.match(PY_FRAME);
        if (f) { if (!ignoredFile(f[1])) { file = f[1]; lineNo = +f[2]; break; } continue; }
        if (/^Traceback \(most recent call last\)/.test(prev)) break;
        if (prev.trim() && !/^\s/.test(prev) && !/^(During handling|The above exception)/.test(prev)) break;
      }
      if (!file) {
        for (let j = i + 1; j < Math.min(lines.length, i + 25) && /^\s+at |^\s*$/.test(lines[j]); j++) {
          const f = lines[j].match(NODE_FRAME);
          if (f && !ignoredFile(f[1])) { file = f[1]; lineNo = +f[2]; col = +f[3]; break; }
        }
      }
      if (!file) {
        for (let j = i - 1; j >= Math.max(0, i - 6); j--) {
          const f = lines[j].match(NODE_HEAD);
          if (f && !ignoredFile(f[1])) { file = f[1]; lineNo = +f[2]; break; }
        }
      }
      const c = classify(type, message);
      found.push({ ...pack(c.key, c.x, c.fix), type, message, file, line: lineNo, col, severity: /Warning$/.test(type) ? 'warning' : 'error' });
    }
    // um erro de Python costuma aparecer duas vezes (com "During handling...", ou repetido pelo Django): fica só a última de cada
    const seen = new Map();
    for (const item of found) seen.set(`${item.key}|${item.message}|${item.file}|${item.line}`, item);
    return [...seen.values()];
  }
  function pack(key, x, fix = null) { return { key, x: String(x || ''), fix }; }

  function explain(err, lang = 'pt') {
    const entry = KB[err.key] || KB.Generic;
    const [title, text] = entry[lang] || entry.pt;
    return { title, text: text.replace('{x}', err.x || err.message || '') };
  }

  /* Referências a arquivos numa linha do terminal (para virar link): devolve { index, length, file, line, col } */
  const REFS = [
    /File "([^"]+)", line (\d+)/g,
    /((?:[A-Za-z]:[\\/])?(?:[\w.\-]+[\\/])*[\w.\-]+\.[A-Za-z][A-Za-z0-9]{0,7}):(\d+)(?::(\d+))?/g,
    /((?:[A-Za-z]:[\\/])?(?:[\w.\-]+[\\/])*[\w.\-]+\.[A-Za-z][A-Za-z0-9]{0,7})\((\d+),(\d+)\)/g
  ];
  function fileRefs(lineText) {
    const out = [];
    for (const re of REFS) {
      re.lastIndex = 0;
      for (const m of lineText.matchAll(re)) {
        if (/:\/\/$/.test(lineText.slice(Math.max(0, m.index - 3), m.index)) || /^\d+\.\d+/.test(m[1])) continue; // URLs e números de versão
        if (out.some((o) => m.index < o.index + o.length && o.index < m.index + m[0].length)) continue;
        out.push({ index: m.index, length: m[0].length, file: m[1], line: +m[2], col: m[3] ? +m[3] : 1 });
      }
    }
    return out.sort((a, b) => a.index - b.index);
  }

  const api = { parse, explain, fileRefs, strip, PIP_NAMES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NexErrors = api;
})(typeof window !== 'undefined' ? window : globalThis);
