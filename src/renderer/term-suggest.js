/* NEXCODE — sugestões de comandos no terminal (enquanto digita; Tab completa).
   Fontes: histórico de comandos, scripts do package.json, comandos do Django, git, npm, pip, python, node
   e arquivos/pastas do projeto. Lógica pura aqui; a parte visual fica no app.js. */
(function (root) {
  'use strict';

  /* pega o que a pessoa está digitando na linha do terminal (tira o prompt). null = não é um prompt de shell */
  function extractInput(lineText) {
    const text = String(lineText || '').replace(/\s+$/, (m) => (m.includes(' ') ? ' ' : ''));
    if (/^(>>>|\.\.\.) /.test(text)) return null;                       // dentro do Python interativo
    let m = /^(?:\([^)]*\) )?PS [^>\n]*> ?/.exec(text);                    // PowerShell (com ou sem (.venv))
    if (!m) m = /^(?:\([^)]*\) )?[A-Za-z]:\\[^>\n]*> ?/.exec(text);        // cmd
    if (!m) m = /^(?:\([^)]*\) )?[^\s$#%❯>]*?(?:[\w.@:~/-]*)?[$#%❯>] /.exec(text); // bash/zsh: "user@host:~/x$ "
    if (!m) return null;
    return text.slice(m[0].length);
  }

  const BASE = {
    git: ['status', 'add .', 'add -A', 'commit -m ""', 'push', 'pull', 'checkout -b ', 'checkout ', 'switch ', 'branch', 'log --oneline', 'diff', 'stash', 'stash pop', 'clone ', 'init', 'remote -v', 'fetch', 'merge ', 'restore '],
    npm: ['install', 'install -D ', 'run dev', 'run build', 'start', 'test', 'init -y', 'uninstall ', 'update', 'outdated', 'run '],
    npx: ['create-vite@latest', 'create-next-app@latest', 'prettier --write .', 'eslint .', 'tsc --noEmit', 'serve .'],
    pip: ['install ', 'install -r requirements.txt', 'freeze > requirements.txt', 'list', 'uninstall ', 'install --upgrade pip', 'show '],
    python: ['-m venv .venv', '-m pip install ', '-m http.server', 'manage.py runserver', 'manage.py migrate', 'manage.py makemigrations', '--version'],
    py: ['-m venv .venv', '-m pip install ', 'manage.py runserver', '--version'],
    node: ['--version', '-e ""'],
    cd: ['..'],
    docker: ['ps', 'compose up -d', 'compose down', 'build -t ', 'images'],
    code: ['.']
  };
  const DJANGO = ['runserver', 'migrate', 'makemigrations', 'createsuperuser', 'shell', 'startapp ', 'collectstatic', 'test', 'check', 'showmigrations', 'dbshell', 'changepassword '];
  const TOP = ['git', 'npm', 'npx', 'pip', 'python', 'node', 'cd', 'ls', 'mkdir', 'clear', 'cls', 'code', 'docker', 'py'];
  const PS_EXTRA = ['Get-ChildItem', 'Set-Location', 'New-Item', 'Remove-Item', 'Copy-Item', 'Move-Item', '.\\.venv\\Scripts\\Activate.ps1'];

  /* lista de sugestões (linhas completas) para o que já foi digitado */
  function suggest(input, ctx = {}) {
    if (input == null) return [];
    const typed = String(input);
    if (!typed.trim() || typed.length > 300) return [];
    const low = typed.toLowerCase();
    const out = [], seen = new Set();
    const add = (full, kind) => {
      if (!full || full.length <= typed.length || seen.has(full)) return;
      if (!full.toLowerCase().startsWith(low)) return;
      seen.add(full); out.push({ text: full, kind });
    };
    // 1) histórico (mais recente primeiro)
    for (const h of ctx.history || []) add(h, 'history');
    const words = typed.split(' ');
    const cmd = words[0].toLowerCase();
    // 2) comando no começo
    if (words.length === 1) {
      for (const c of TOP) add(c, 'cmd');
      if (ctx.shell === 'powershell') for (const c of PS_EXTRA) add(c, 'cmd');
    } else {
      const head = words[0] + ' ';
      // 3) scripts do package.json
      if (cmd === 'npm' && /^npm run /i.test(typed)) for (const s of ctx.scripts || []) add('npm run ' + s, 'script');
      if (cmd === 'npm') for (const s of ['dev', 'start', 'build', 'test']) if ((ctx.scripts || []).includes(s)) add(s === 'start' || s === 'test' ? `npm ${s}` : `npm run ${s}`, 'script');
      // 4) Django
      const dj = /^(python3?|py)( -3)? manage\.py /i.exec(typed);
      if (dj) for (const c of DJANGO) add(dj[0] + c, 'django');
      if (ctx.django && /^(python3?|py)\s+m/i.test(typed)) add(typed.replace(/\s+m.*$/i, ' ') + 'manage.py ', 'django');
      // 5) subcomandos conhecidos
      for (const sub of BASE[cmd] || []) add(head + sub, 'cmd');
      // 6) arquivos e pastas do projeto como argumento
      const last = words.at(-1), prefix = typed.slice(0, typed.length - last.length);
      const wantDirs = cmd === 'cd' || cmd === 'set-location', files = ctx.files || [];
      const extOk = /^(python3?|py)$/.test(cmd) ? /\.py$/i : cmd === 'node' ? /\.(m?js|cjs|ts)$/i : null;
      for (const f of files) {
        if (wantDirs ? !f.dir : f.dir || (extOk && !extOk.test(f.p))) continue;
        const p = ctx.shell === 'powershell' || ctx.shell === 'cmd' ? f.p.replace(/\//g, '\\') : f.p;
        if (!p.toLowerCase().startsWith(last.toLowerCase())) continue;
        add(prefix + (/\s/.test(p) ? `"${p}"` : p), wantDirs ? 'dir' : 'file');
        if (out.length > 40) break;
      }
    }
    return out.slice(0, 8);
  }

  /* guarda o comando no histórico (sem repetir, mais recente primeiro) */
  function remember(history, line, max = 400) {
    const l = String(line || '').trim();
    if (!l || l.length > 300) return history;
    return [l, ...history.filter((h) => h !== l)].slice(0, max);
  }

  const api = { extractInput, suggest, remember };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NexTermSuggest = api;
})(typeof window !== 'undefined' ? window : globalThis);
