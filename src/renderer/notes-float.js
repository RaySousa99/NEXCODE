// Janela de post-it flutuante: mostra uma nota e salva direto (o NEXCODE recebe a mudança na hora)
(async () => {
  const q = new URLSearchParams(location.search);
  const scope = q.get('scope'), id = q.get('id');
  const lang = q.get('lang') || (navigator.language || 'pt').slice(0, 2);
  const me = 'float:' + id;
  let data = await window.nexNotes.get(scope);
  let colors = (await window.nexNotes.get('global')).colors;
  const box = document.getElementById('nota');
  const L = NexNotesUI.TXT[lang] || NexNotesUI.TXT.pt;
  let pending = null;
  function render(opts = {}) {
    const n = data.notes.find((x) => x.id === id);
    if (!n) { box.innerHTML = '<div class="fl-gone">' + (lang === 'en' ? 'This note was deleted.' : lang === 'es' ? 'Esta nota fue eliminada.' : 'Esta nota foi excluída.') + '</div>'; return; }
    const active = document.activeElement;
    const keepAdd = active && active.closest && active.closest('.nt-add') ? true : false;
    const keepTitle = active && active.classList && active.classList.contains('nt-title');
    if (keepTitle && !opts.force) return; // não atrapalha enquanto a pessoa digita o título
    box.innerHTML = NexNotesUI.noteHtml(n, { lang, colors, isFloat: true });
    const c = NexNotesUI.colorOf(colors, n.color);
    document.documentElement.style.setProperty('--nc', c.hex);
    document.getElementById('flT').textContent = n.title || L.untitled;
    document.title = n.title || L.untitled;
    if (keepAdd || opts.focusAdd) box.querySelector('.nt-add input')?.focus();
  }
  const ctx = () => ({
    lang, colors, data, isFloat: true,
    commit: async (fn, opts = {}) => { const next = JSON.parse(JSON.stringify(data)); fn(next); data = next; render(opts); data = await window.nexNotes.save(scope, next, me); },
    host: {
      openLink: (rel, line) => window.nexNotes.focusMain(scope, id, { rel, line }),
      closeFloat: () => window.nexNotes.close(),
      undo: (label, restore) => {
        document.querySelector('.fl-undo')?.remove();
        const bar = document.createElement('div'); bar.className = 'fl-undo';
        bar.innerHTML = '<span></span><button>' + (lang === 'en' ? 'Undo' : lang === 'es' ? 'Deshacer' : 'Desfazer') + '</button>';
        bar.querySelector('span').textContent = (lang === 'en' ? 'Deleted: ' : lang === 'es' ? 'Eliminado: ' : 'Excluído: ') + label;
        bar.querySelector('button').onclick = () => { bar.remove(); restore(); };
        document.body.appendChild(bar); clearTimeout(pending); pending = setTimeout(() => bar.remove(), 6000);
      }
    }
  });
  NexNotesUI.bind(box, ctx);
  // correção automática do texto (liga e desliga junto com a opção do NEXCODE)
  if (window.NexAutocorrect && q.get('ac') !== '0') {
    const ac = NexAutocorrect.create({ lang: () => lang, check: (w) => window.nexNotes.spell?.check(w), suggest: (w) => window.nexNotes.spell?.suggest(w) });
    NexAutocorrect.installInputs(document, '.nt-title, .nt-add input, .nt-edit', () => ac, () => true);
  }
  window.nexNotes.onChange((p) => {
    if (p.scope === 'global' && p.data.colors) { colors = p.data.colors; if (scope !== 'global') { render(); return; } }
    if (p.scope !== scope || p.from === me) return;
    data = p.data; render();
  });
  let top = true;
  document.getElementById('flTop').onclick = (e) => { top = !top; e.currentTarget.setAttribute('aria-pressed', String(top)); window.nexNotes.setTop(top); };
  document.getElementById('flMain').onclick = () => window.nexNotes.focusMain(scope, id);
  document.getElementById('flX').onclick = () => window.nexNotes.close();
  const n0 = data.notes.find((x) => x.id === id);
  if (n0?.float && n0.float.top === false) { top = false; document.getElementById('flTop').setAttribute('aria-pressed', 'false'); }
  render({ force: true });
})();
