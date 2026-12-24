/* NEXCODE — descobre o que o ▶ deve executar, olhando o projeto (não só o arquivo aberto).
   Cada alvo diz o comando, se abre o navegador e de quais linguagens ele "cuida". */
(function (root) {
  'use strict';
  const base = (p) => p.split('/').pop();
  const ext = (p) => (base(p).includes('.') ? base(p).split('.').pop().toLowerCase() : '');
  const q = (p) => (/[\s&()]/.test(p) ? `"${p}"` : p);

  /* ctx: { files: [{p, dir}], read(rel) -> Promise<string|null>, venv, win, activeRel, saved } */
  async function analyze(ctx) {
    const files = ctx.files.filter((f) => !f.dir).map((f) => f.p).filter((p) => !/(^|\/)(node_modules|\.venv|venv|\.git|dist|build|target|bin|obj|\.dart_tool)\//.test(p));
    const has = (p) => files.includes(p);
    const read = async (p) => { try { return (await ctx.read(p)) ?? ''; } catch { return ''; } };
    const py = ctx.venv ? (ctx.win ? '.venv\\Scripts\\python.exe' : '.venv/bin/python') : 'python';
    const pyCmd = (args) => `${py} ${args}`;
    const targets = [];
    const add = (t) => targets.push({ open: null, langs: [], ...t });
    const WEB = ['html', 'htm', 'css', 'scss', 'sass', 'less', 'js', 'mjs', 'jsx', 'ts', 'tsx', 'vue', 'svelte', 'astro', 'json'];

    /* Django */
    if (has('manage.py')) add({ id: 'django', kind: 'django', label: 'Django', detail: pyCmd('manage.py runserver'), open: 'url', langs: ['py', 'html', 'css', 'js', 'txt'] });

    /* Node: scripts do package.json (Vite, Next, React, Express, Electron…) */
    if (has('package.json')) {
      let pkg = {}; try { pkg = JSON.parse(await read('package.json')); } catch {}
      const scripts = pkg.scripts || {}, deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      const pm = has('pnpm-lock.yaml') ? 'pnpm' : has('yarn.lock') ? 'yarn' : has('bun.lockb') || has('bun.lock') ? 'bun' : 'npm';
      const runS = (s) => (pm === 'npm' ? (s === 'start' ? 'npm start' : `npm run ${s}`) : `${pm} ${s === 'start' ? 'start' : `run ${s}`}`);
      const install = ctx.hasNodeModules === false && Object.keys(deps).length ? `${pm} install${ctx.win ? ' ; ' : ' && '}` : '';
      const order = ['dev', 'start', 'serve', 'develop', 'preview', 'watch'];
      const web = /\b(vite|next|nuxt|react-scripts|astro|svelte-kit|webpack(-dev)?-server|parcel|ng serve|gatsby|remix|serve|live-server|http-server|nodemon|express)\b/;
      const isElectron = !!deps.electron;
      const names = [...order.filter((s) => scripts[s]), ...Object.keys(scripts).filter((s) => !order.includes(s) && /^(app|electron|desktop|run|server|api)$/.test(s))];
      names.forEach((s, i) => {
        const body = String(scripts[s]);
        const opensWeb = web.test(body) || /\bnode\b.*\b(server|app|index)\b/.test(body);
        add({ id: 'npm:' + s, kind: 'cmd', label: `${pm} · ${s}`, detail: runS(s), cmd: install + runS(s), open: /electron/.test(body) ? null : opensWeb ? 'detect' : 'detect', langs: i === 0 ? WEB : [], electron: /electron/.test(body) });
      });
      // os outros scripts (build, test, lint…) entram no menu do ▶, sem serem escolhidos sozinhos
      for (const s of Object.keys(scripts).filter((x) => !names.includes(x)).slice(0, 12)) add({ id: 'npm:' + s, kind: 'cmd', label: `${pm} · ${s}`, detail: runS(s), cmd: install + runS(s), open: null, langs: [] });
      if (!names.length && isElectron) add({ id: 'npm:electron', kind: 'cmd', label: 'Electron', detail: 'npx electron .', cmd: install + 'npx electron .', langs: WEB });
      else if (!names.length && pkg.main && has(pkg.main.replace(/^\.\//, ''))) add({ id: 'npm:main', kind: 'cmd', label: 'Node.js', detail: `node ${pkg.main}`, cmd: install + `node ${q(pkg.main)}`, open: 'detect', langs: ['js', 'mjs', 'cjs', 'ts', 'json'] });
    }

    /* Python (sem Django): Streamlit, FastAPI, Flask, bots e scripts principais */
    if (!has('manage.py')) {
      const entries = ['app.py', 'main.py', 'run.py', 'server.py', 'bot.py', 'api.py', 'wsgi.py', 'src/main.py', 'src/app.py', 'app/main.py'].filter(has);
      for (const e of entries.slice(0, 2)) {
        const src = await read(e);
        const mod = e.replace(/\.py$/, '').replace(/\//g, '.');
        if (/\bimport\s+streamlit\b|from\s+streamlit\b/.test(src)) add({ id: 'py:' + e, kind: 'cmd', label: 'Streamlit', detail: `streamlit run ${e}`, cmd: pyCmd(`-m streamlit run ${q(e)}`), open: 'detect', langs: ['py'] });
        else if (/FastAPI\s*\(/.test(src)) { const v = (/(\w+)\s*=\s*FastAPI\s*\(/.exec(src) || [])[1] || 'app'; add({ id: 'py:' + e, kind: 'cmd', label: 'FastAPI', detail: `uvicorn ${mod}:${v} --reload`, cmd: pyCmd(`-m uvicorn ${mod}:${v} --reload`), open: 'detect', langs: ['py'] }); }
        else if (/Flask\s*\(/.test(src)) add({ id: 'py:' + e, kind: 'cmd', label: 'Flask', detail: /\.run\s*\(/.test(src) ? `python ${e}` : `flask --app ${mod} run --debug`, cmd: /\.run\s*\(/.test(src) ? pyCmd(q(e)) : pyCmd(`-m flask --app ${mod} run --debug`), open: 'detect', langs: ['py', 'html', 'css', 'js'] });
        else add({ id: 'py:' + e, kind: 'cmd', label: 'Python', detail: `python ${e}`, cmd: pyCmd(q(e)), langs: ['py'] });
      }
    }

    /* outras linguagens com projeto */
    if (has('go.mod')) add({ id: 'go', kind: 'cmd', label: 'Go', detail: 'go run .', cmd: 'go run .', langs: ['go'] });
    if (has('Cargo.toml')) add({ id: 'rust', kind: 'cmd', label: 'Rust', detail: 'cargo run', cmd: 'cargo run', langs: ['rs', 'toml'] });
    const proj = files.find((p) => /\.csproj$/i.test(p));
    if (proj) add({ id: 'dotnet', kind: 'cmd', label: '.NET', detail: proj.includes('/') ? `dotnet run --project ${proj}` : 'dotnet run', cmd: proj.includes('/') ? `dotnet run --project ${q(proj)}` : 'dotnet run', langs: ['cs', 'razor', 'cshtml'] });
    if (has('pubspec.yaml')) add({ id: 'flutter', kind: 'cmd', label: 'Flutter', detail: 'flutter run', cmd: 'flutter run', langs: ['dart', 'yaml'] });
    if (has('index.php')) add({ id: 'php', kind: 'php', label: 'PHP', detail: 'php -S 127.0.0.1:8000', cmd: 'php -S 127.0.0.1:8000', open: 'url', url: 'http://127.0.0.1:8000/', langs: ['php', 'html', 'css', 'js'] });
    if (has('Makefile')) { const mk = await read('Makefile'); if (/^run\s*:/m.test(mk)) add({ id: 'make', kind: 'cmd', label: 'Makefile', detail: 'make run', cmd: 'make run', langs: ['c', 'cpp', 'h', 'hpp'] }); }

    /* site sem servidor próprio: index.html */
    const index = ['index.html', 'public/index.html', 'src/index.html', 'docs/index.html'].find(has);
    const activeHtml = ctx.activeRel && /\.html?$/i.test(ctx.activeRel) ? ctx.activeRel : null;
    const siteOwner = targets.some((t) => t.kind === 'django' || t.kind === 'php' || (t.open === 'detect' && WEB.some((l) => t.langs.includes(l))));
    // site comum: abre a página aberta, ou o index.html quando o arquivo aberto é CSS/JS
    if ((index || activeHtml) && !siteOwner) { const page = activeHtml || index; add({ id: 'site', kind: 'site', label: 'Site', detail: page, page, open: 'site', langs: ['html', 'htm', 'css', 'js'] }); }

    /* o arquivo aberto, se ele roda sozinho */
    const a = ctx.activeRel, ae = a ? ext(a) : '';
    if (a && ctx.runnable(ae)) {
      if (['html', 'htm'].includes(ae)) { if (!targets.some((t) => t.kind === 'site' || t.kind === 'django' || t.kind === 'php')) add({ id: 'file', kind: 'site', label: base(a), detail: a, page: a, open: 'site', file: true, langs: [] }); }
      else add({ id: 'file', kind: 'file', label: base(a), detail: ctx.fileCmd(a), file: true, langs: [] });
    }

    return { targets, pick: pick(targets, ctx, ae, a) };
  }

  /* qual alvo o ▶ usa agora */
  function pick(targets, ctx, ae, a) {
    const saved = ctx.saved;
    if (saved?.cmd) return { id: 'custom', reason: 'saved' };
    if (saved?.id) { const t = targets.find((x) => x.id === saved.id); if (t) return { id: t.id, reason: 'saved' }; }
    const project = targets.filter((t) => !t.file);
    const file = targets.find((t) => t.file);
    // arquivo HTML aberto num site comum: abre essa página
    if (file && file.kind === 'site') return { id: 'file', reason: 'page' };
    if (!a || !ae) return project[0] ? { id: project[0].id, reason: 'project' } : { id: null, reason: 'none' };
    // um script Python com "if __name__ == '__main__'" que não é o principal roda sozinho
    if (ae === 'py' && ctx.activeText && /if\s+__name__\s*==\s*['"]__main__['"]/.test(ctx.activeText) && !project.some((t) => t.id === 'py:' + a || t.kind === 'django')) return { id: 'file', reason: 'script' };
    const owner = project.find((t) => t.langs.includes(ae));
    if (owner) return { id: owner.id, reason: 'project' };
    if (file) return { id: 'file', reason: 'file' };
    // arquivo de configuração ou texto (json, md, env…): roda o projeto
    if (project[0]) return { id: project[0].id, reason: 'project' };
    return { id: null, reason: 'none' };
  }

  /* endereço que um servidor escreve no terminal (Vite, Next, Flask, uvicorn, Streamlit…) */
  const URL_RE = /\bhttps?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1?\])(?::\d{2,5})?(?:\/[^\s'"\x1b]*)?/i;
  function findUrl(text) {
    const clean = String(text).replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '');
    const m = URL_RE.exec(clean); if (!m) return null;
    return m[0].replace('0.0.0.0', 'localhost').replace(/\[::1?\]/, 'localhost').replace(/[.,)]+$/, '');
  }

  const api = { analyze, pick, findUrl };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NexRunPlan = api;
})(typeof window !== 'undefined' ? window : globalThis);
