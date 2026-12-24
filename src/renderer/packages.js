/* NEXCODE — pacotes do projeto (npm e pip): ver, instalar, atualizar e remover sem digitar comandos. */
(function (root) {
  'use strict';
  let A = null;
  const S = { tab: '', npm: null, pip: null, busy: '', log: '', error: '', q: '', dev: false, loading: false };
  const tr = (pt, en, es) => ({ pt, en, es }[A.lang()] ?? pt);
  const jsonIn = (out) => { const t = String(out); const a = t.search(/[[{]/); const b = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']')); if (a < 0 || b < a) return null; try { return JSON.parse(t.slice(a, b + 1)); } catch { return null; } };

  function detect() {
    const files = new Set(A.project().files.filter((f) => !f.dir).map((f) => f.p));
    const pm = files.has('pnpm-lock.yaml') ? 'pnpm' : files.has('yarn.lock') ? 'yarn' : 'npm';
    return { npm: files.has('package.json') ? pm : null, pip: files.has('requirements.txt') || files.has('pyproject.toml') || !!A.project().venv || [...files].some((f) => /\.py$/.test(f)) };
  }
  const py = () => A.venvPy();
  async function loadNpm(pm) {
    let pkg = {}; try { pkg = JSON.parse(await A.nex.read(A.project().root, 'package.json')); } catch {}
    const list = [...Object.entries(pkg.dependencies || {}).map(([n, v]) => ({ name: n, want: v, dev: false })), ...Object.entries(pkg.devDependencies || {}).map(([n, v]) => ({ name: n, want: v, dev: true }))];
    await Promise.all(list.map(async (p) => { try { p.installed = JSON.parse(await A.nex.read(A.project().root, `node_modules/${p.name}/package.json`)).version; } catch { p.installed = ''; } }));
    // versões novas: "npm outdated" devolve só o que tem versão mais nova
    const r = await A.nex.exec(pm === 'yarn' ? 'yarn outdated --json' : `${pm} outdated --json`, A.project().root, 60000).catch(() => null);
    const out = r ? jsonIn(r.out) : null;
    if (out && !Array.isArray(out)) for (const p of list) if (out[p.name]) { p.latest = out[p.name].latest; p.wanted = out[p.name].wanted; }
    return { pm, list: list.sort((a, b) => a.name.localeCompare(b.name)), checked: !!out || (r && r.ok) };
  }
  async function loadPip() {
    const r = await A.nex.exec(`${py()} -m pip list --format=json --disable-pip-version-check`, A.project().root, 60000).catch(() => null);
    const list = r ? jsonIn(r.out) : null;
    if (!Array.isArray(list)) return { error: r?.out?.includes('No module named pip') ? tr('O pip não está instalado neste Python.', 'pip is not installed in this Python.', 'pip no está instalado.') : tr('Não encontrei o Python. Instale em python.org ou crie a .venv do projeto.', 'Python not found. Install it from python.org or create the project .venv.', 'No encontré Python.'), list: [] };
    let req = new Set();
    try { req = new Set((await A.nex.read(A.project().root, 'requirements.txt')).split(/\r?\n/).map((l) => l.trim().split(/[=<>~!\[; ]/)[0].toLowerCase()).filter(Boolean)); } catch {}
    const o = await A.nex.exec(`${py()} -m pip list --outdated --format=json --disable-pip-version-check`, A.project().root, 90000).catch(() => null);
    const old = new Map((jsonIn(o?.out) || []).map((x) => [x.name.toLowerCase(), x.latest_version]));
    const base = new Set(['pip', 'setuptools', 'wheel', 'packaging']);
    return {
      venv: !!A.project().venv,
      list: list.filter((x) => !base.has(x.name.toLowerCase())).map((x) => ({ name: x.name, installed: x.version, latest: old.get(x.name.toLowerCase()) || '', inReq: req.has(x.name.toLowerCase()) })).sort((a, b) => (b.inReq - a.inReq) || a.name.localeCompare(b.name)),
      reqFile: req.size > 0
    };
  }
  async function refresh() {
    const d = detect();
    S.tab ||= d.npm ? 'npm' : 'pip';
    S.loading = true; S.error = ''; paint();
    try {
      if (S.tab === 'npm' && d.npm) S.npm = await loadNpm(d.npm);
      if (S.tab === 'pip') S.pip = await loadPip();
    } catch (err) { S.error = A.errMsg(err); }
    S.loading = false; paint();
  }
  /* roda o comando, mostra a saída e atualiza a lista */
  async function act(cmd, label) {
    if (S.busy) return;
    S.busy = label; S.log = '$ ' + cmd + '\n'; paint();
    A.log('runtime', A.t('out.running', { c: cmd }) + '\n');
    const r = await A.nex.exec(cmd, A.project().root, 600000).catch((err) => ({ ok: false, out: A.errMsg(err) }));
    S.log += String(r.out || '').slice(-6000);
    A.log('runtime', String(r.out || '') + '\n');
    S.busy = '';
    A.toast(r.ok ? tr(`${label}: pronto.`, `${label}: done.`, `${label}: listo.`) : tr(`${label}: deu erro (veja abaixo).`, `${label}: failed (see below).`, `${label}: error.`), r.ok ? 'ok' : 'err');
    await A.refreshFiles();
    await refresh();
  }
  const safe = (name) => /^[@\w./-]+(@[\w.^~<>=*-]+)?$|^[\w.-]+([=<>~!]=?[\w.*-]+)?$/.test(name);
  function npmCmd(kind, name, dev) {
    const pm = S.npm?.pm || 'npm';
    if (kind === 'add') return pm === 'npm' ? `npm install ${dev ? '-D ' : ''}${name}` : `${pm} add ${dev ? '-D ' : ''}${name}`;
    if (kind === 'remove') return pm === 'npm' ? `npm uninstall ${name}` : `${pm} remove ${name}`;
    if (kind === 'update') return pm === 'npm' ? `npm install ${dev ? '-D ' : ''}${name}@latest` : `${pm} add ${dev ? '-D ' : ''}${name}@latest`;
    return pm === 'yarn' ? 'yarn install' : `${pm} install`;
  }
  const pipCmd = (kind, name) => `${py()} -m pip ${kind === 'remove' ? 'uninstall -y' : kind === 'update' ? 'install -U' : 'install'} ${name}${kind === 'remove' ? '' : ' --disable-pip-version-check'}`;

  function paint() {
    const view = S.view; if (!view || !view.isConnected) return;
    const d = detect();
    const esc = A.esc;
    const tabs = `<div class="nx-seg pk-tabs">${d.npm ? `<button data-pk="tab" data-v="npm" aria-pressed="${S.tab === 'npm'}">npm${d.npm !== 'npm' ? ' · ' + d.npm : ''}</button>` : ''}<button data-pk="tab" data-v="pip" aria-pressed="${S.tab === 'pip'}">pip (Python)</button></div>`;
    const data = S.tab === 'npm' ? S.npm : S.pip, list = (data?.list || []).filter((p) => !S.q || p.name.toLowerCase().includes(S.q.toLowerCase()));
    const outdated = (data?.list || []).filter((p) => p.latest && p.latest !== p.installed).length;
    const row = (p) => {
      const upd = p.latest && p.latest !== p.installed;
      const missing = S.tab === 'npm' && !p.installed;
      return `<tr><td><b>${esc(p.name)}</b>${p.dev ? ` <span class="pk-tag">dev</span>` : ''}${p.inReq ? ` <span class="pk-tag ok">requirements</span>` : ''}</td>
        ${S.tab === 'npm' ? `<td class="nx-mono">${esc(p.want || '')}</td>` : ''}
        <td class="nx-mono">${missing ? `<span class="pk-miss">${esc(tr('não instalado', 'not installed', 'no instalado'))}</span>` : esc(p.installed || '')}</td>
        <td class="nx-mono">${upd ? `<span class="pk-new">${esc(p.latest)}</span>` : '<span class="mute">—</span>'}</td>
        <td class="pk-act">${upd ? `<button class="btn sm" data-pk="update" data-n="${esc(p.name)}"${p.dev ? ' data-dev="1"' : ''}>${esc(tr('Atualizar', 'Update', 'Actualizar'))}</button>` : ''}<button class="btn sm" data-pk="remove" data-n="${esc(p.name)}">${esc(tr('Remover', 'Remove', 'Quitar'))}</button></td></tr>`;
    };
    view.innerHTML = `<div class="nx-page pk"><header class="nx-head"><div><h1>${esc(tr('Pacotes do projeto', 'Project packages', 'Paquetes del proyecto'))}</h1><p>${esc(tr('Veja o que está instalado, o que tem versão nova, e instale ou remova sem digitar comandos. O comando usado aparece embaixo e na aba Saída.', 'See what is installed and what has a new version, and install or remove without typing commands. The command shows below and in Output.', 'Mira lo instalado y lo que tiene versión nueva.'))}</p></div><button class="btn sm" data-pk="refresh"${S.loading || S.busy ? ' disabled' : ''}>${esc(S.loading ? tr('Carregando…', 'Loading…', 'Cargando…') : tr('Atualizar lista', 'Refresh list', 'Actualizar lista'))}</button></header>
      ${tabs}
      ${S.tab === 'pip' && S.pip && !S.pip.venv && !S.pip.error ? `<p class="notice">${esc(tr('Este projeto não tem .venv: os pacotes abaixo são do Python do computador. Para separar por projeto, crie a .venv (paleta: "Python: criar ambiente .venv").', 'This project has no .venv: these packages belong to the computer Python. To keep them per project, create a .venv.', 'Este proyecto no tiene .venv.'))}</p>` : ''}
      <div class="pk-add"><input class="t" id="pkName" placeholder="${esc(S.tab === 'npm' ? tr('Pacote para instalar (ex.: axios ou react@18)', 'Package to install (e.g. axios or react@18)', 'Paquete (ej.: axios)') : tr('Pacote para instalar (ex.: requests ou django==5.1)', 'Package to install (e.g. requests or django==5.1)', 'Paquete (ej.: requests)'))}" spellcheck="false">${S.tab === 'npm' ? `<label class="ai-check"><input type="checkbox" id="pkDev"${S.dev ? ' checked' : ''}> ${esc(tr('só para desenvolvimento (-D)', 'dev only (-D)', 'solo desarrollo (-D)'))}</label>` : ''}<button class="btn sm pri" data-pk="add"${S.busy ? ' disabled' : ''}>${esc(tr('Instalar', 'Install', 'Instalar'))}</button></div>
      <div class="pk-bar"><input class="t" id="pkQ" value="${esc(S.q)}" placeholder="${esc(tr('Filtrar…', 'Filter…', 'Filtrar…'))}"><span>${esc(tr(`${data?.list?.length || 0} pacotes`, `${data?.list?.length || 0} packages`, `${data?.list?.length || 0} paquetes`))}${outdated ? ` · <b class="pk-new">${esc(tr(`${outdated} com versão nova`, `${outdated} outdated`, `${outdated} con versión nueva`))}</b>` : ''}</span>
        ${S.tab === 'npm' ? `<button class="btn sm" data-pk="install"${S.busy ? ' disabled' : ''}>${esc(tr('Instalar todos (npm install)', 'Install all (npm install)', 'Instalar todos'))}</button>` : `${S.pip?.reqFile ? `<button class="btn sm" data-pk="req"${S.busy ? ' disabled' : ''}>${esc(tr('Instalar o requirements.txt', 'Install requirements.txt', 'Instalar requirements.txt'))}</button>` : ''}<button class="btn sm" data-pk="freeze"${S.busy ? ' disabled' : ''}>${esc(tr('Salvar em requirements.txt', 'Save to requirements.txt', 'Guardar en requirements.txt'))}</button>`}</div>
      ${S.error || data?.error ? `<div class="dj-error">${esc(S.error || data.error)}</div>` : ''}
      ${S.loading && !data ? `<div class="nx-empty">${esc(tr('Lendo os pacotes…', 'Reading packages…', 'Leyendo paquetes…'))}</div>` : list.length ? `<div class="nx-scroll pk-scroll"><table class="nx-table data pk-table"><thead><tr><th>${esc(tr('Pacote', 'Package', 'Paquete'))}</th>${S.tab === 'npm' ? `<th>${esc(tr('Pedido', 'Requested', 'Pedido'))}</th>` : ''}<th>${esc(tr('Instalado', 'Installed', 'Instalado'))}</th><th>${esc(tr('Mais novo', 'Latest', 'Más nuevo'))}</th><th></th></tr></thead><tbody>${list.map(row).join('')}</tbody></table></div>` : data && !data.error ? `<div class="nx-empty">${esc(tr('Nenhum pacote ainda.', 'No packages yet.', 'Ningún paquete todavía.'))}</div>` : ''}
      ${S.busy || S.log ? `<h3 class="ext-h2">${esc(S.busy ? tr(`${S.busy}…`, `${S.busy}…`, `${S.busy}…`) : tr('Última operação', 'Last operation', 'Última operación'))}</h3><pre class="nx-body pk-log">${esc(S.log)}</pre>` : ''}</div>`;
    const q = view.querySelector('#pkQ'); if (q && S.qFocus) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  }
  async function onClick(e) {
    const b = e.target.closest('[data-pk]'); if (!b || S.busy) return;
    const k = b.dataset.pk, n = b.dataset.n;
    if (n && !safe(n)) return;
    if (k === 'tab') { S.tab = b.dataset.v; S.q = ''; if (!(S.tab === 'npm' ? S.npm : S.pip)) refresh(); else paint(); return; }
    if (k === 'refresh') return refresh();
    if (k === 'add') {
      const name = S.view.querySelector('#pkName').value.trim(); S.dev = !!S.view.querySelector('#pkDev')?.checked;
      if (!name) return;
      const names = name.split(/[\s,]+/).filter(Boolean);
      if (!names.every(safe)) { A.toast(tr('Nome de pacote inválido.', 'Invalid package name.', 'Nombre inválido.'), 'err'); return; }
      return act(S.tab === 'npm' ? npmCmd('add', names.join(' '), S.dev) : pipCmd('add', names.join(' ')), tr('Instalando', 'Installing', 'Instalando') + ' ' + names.join(', '));
    }
    if (k === 'update') return act(S.tab === 'npm' ? npmCmd('update', n, !!b.dataset.dev) : pipCmd('update', n), tr('Atualizando', 'Updating', 'Actualizando') + ' ' + n);
    if (k === 'remove') { if (!(await A.ask(tr(`Remover ${n}?`, `Remove ${n}?`, `¿Quitar ${n}?`), '', tr('Remover', 'Remove', 'Quitar')))) return; return act(S.tab === 'npm' ? npmCmd('remove', n) : pipCmd('remove', n), tr('Removendo', 'Removing', 'Quitando') + ' ' + n); }
    if (k === 'install') return act(npmCmd('all'), tr('Instalando tudo', 'Installing all', 'Instalando todo'));
    if (k === 'req') return act(`${py()} -m pip install -r requirements.txt --disable-pip-version-check`, tr('Instalando o requirements.txt', 'Installing requirements.txt', 'Instalando requirements.txt'));
    if (k === 'freeze') return act(`${py()} -m pip freeze > requirements.txt`, tr('Salvando requirements.txt', 'Saving requirements.txt', 'Guardando requirements.txt'));
  }
  function render(view) {
    S.view = view;
    view.onclick = onClick;
    view.oninput = (e) => { if (e.target.id === 'pkQ') { S.q = e.target.value; S.qFocus = true; paint(); S.qFocus = false; } };
    view.onkeydown = (e) => { if (e.key === 'Enter' && e.target.id === 'pkName') view.querySelector('[data-pk="add"]').click(); };
    if (!S.npm && !S.pip && !S.loading) refresh(); else paint();
  }
  function reset() { Object.assign(S, { tab: '', npm: null, pip: null, busy: '', log: '', error: '', q: '' }); }
  const api = { init(o) { A = o; }, render, reset, safe };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NexPkgs = api;
})(typeof window !== 'undefined' ? window : globalThis);
