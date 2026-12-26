/* NEXCODE — post-it (nota com tarefas) usado no painel, na coluna ao lado do editor, no quadro e na janela flutuante.
   Não depende do resto do editor: quem usa passa os dados, a função que salva (commit) e as ações da janela. */
(function (root) {
  'use strict';
  const TXT = {
    pt: { title: 'Título da nota', add: 'Nova tarefa… (Enter)', done: 'Concluídas', menu: 'Opções da nota', del: 'Excluir', edit: 'Editar (clique duplo)', star: 'Marcar como prioridade', due: 'Prazo e lembrete', link: 'Abrir no código', drag: 'Arrastar para mudar de lugar', color: 'Cor e importância', move: 'Mover para', todo: 'A fazer', doing: 'Fazendo', fin: 'Feito', pin: 'Fixar ao lado do editor', unpin: 'Tirar do lado do editor', float: 'Abrir em janela por cima de tudo', unfloat: 'Fechar a janela flutuante', dup: 'Duplicar nota', clear: 'Limpar concluídas', delNote: 'Excluir nota', empty: 'Sem tarefas ainda. Escreva abaixo e aperte Enter.', today: 'Hoje 18h', tomorrow: 'Amanhã 9h', hour: 'Em 1 hora', none: 'Sem prazo', set: 'Definir', late: 'atrasada', copy: 'cópia', untitled: 'Sem título', confirmDel: 'Excluir esta nota e todas as tarefas?', hide: 'Recolher', show: 'Mostrar', undock: 'Esconder só esta nota da coluna', undocked: 'Nota escondida da coluna: {n}' },
    en: { title: 'Note title', add: 'New task… (Enter)', done: 'Done', menu: 'Note options', del: 'Delete', edit: 'Edit (double-click)', star: 'Mark as priority', due: 'Due date and reminder', link: 'Open in code', drag: 'Drag to move', color: 'Color and importance', move: 'Move to', todo: 'To do', doing: 'Doing', fin: 'Done', pin: 'Pin beside the editor', unpin: 'Unpin from beside the editor', float: 'Open in an always-on-top window', unfloat: 'Close the floating window', dup: 'Duplicate note', clear: 'Clear completed', delNote: 'Delete note', empty: 'No tasks yet. Type below and press Enter.', today: 'Today 6pm', tomorrow: 'Tomorrow 9am', hour: 'In 1 hour', none: 'No due date', set: 'Set', late: 'overdue', copy: 'copy', untitled: 'Untitled', confirmDel: 'Delete this note and all its tasks?', hide: 'Collapse', show: 'Show', undock: 'Hide only this note from the column', undocked: 'Note hidden from the column: {n}' },
    es: { title: 'Título de la nota', add: 'Nueva tarea… (Enter)', done: 'Completadas', menu: 'Opciones de la nota', del: 'Eliminar', edit: 'Editar (doble clic)', star: 'Marcar como prioridad', due: 'Plazo y recordatorio', link: 'Abrir en el código', drag: 'Arrastrar para mover', color: 'Color e importancia', move: 'Mover a', todo: 'Por hacer', doing: 'Haciendo', fin: 'Hecho', pin: 'Fijar junto al editor', unpin: 'Quitar de junto al editor', float: 'Abrir en ventana encima de todo', unfloat: 'Cerrar la ventana flotante', dup: 'Duplicar nota', clear: 'Limpiar completadas', delNote: 'Eliminar nota', empty: 'Sin tareas. Escribe abajo y pulsa Enter.', today: 'Hoy 18h', tomorrow: 'Mañana 9h', hour: 'En 1 hora', none: 'Sin plazo', set: 'Definir', late: 'atrasada', copy: 'copia', untitled: 'Sin título', confirmDel: '¿Eliminar esta nota y todas sus tareas?', hide: 'Contraer', show: 'Mostrar', undock: 'Ocultar solo esta nota de la columna', undocked: 'Nota oculta de la columna: {n}' }
  };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const IC = {
    grip: '<circle cx="9" cy="6" r="1.4"/><circle cx="15" cy="6" r="1.4"/><circle cx="9" cy="12" r="1.4"/><circle cx="15" cy="12" r="1.4"/><circle cx="9" cy="18" r="1.4"/><circle cx="15" cy="18" r="1.4"/>',
    more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    x: '<path d="M7 7l10 10M17 7 7 17"/>',
    code: '<path d="m8.5 8-4 4 4 4M15.5 8l4 4-4 4"/>',
    chev: '<path d="m8 10 4 4 4-4"/>',
    eyeoff: '<path d="M3 3l18 18M10.6 6.1A9.7 9.7 0 0 1 12 6c5 0 8.5 4.2 9.5 6-.5.9-1.5 2.3-3 3.6M6.4 7.5C4.6 8.8 3.3 10.6 2.5 12c1 1.8 4.5 6 9.5 6 1.5 0 2.9-.4 4.1-1M9.9 9.9a3 3 0 0 0 4.2 4.2"/>'
  };
  const svg = (k, fill) => `<svg viewBox="0 0 24 24" width="15" height="15" fill="${fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;

  const colorOf = (colors, id) => colors.find((c) => c.id === id) || colors[2] || { id: 'amarelo', name: 'Normal', hex: '#fff176', level: 3 };
  const progress = (n) => { const total = n.tasks.length, done = n.tasks.filter((t) => t.done).length; return { total, done, pct: total ? Math.round((done / total) * 100) : 0 }; };
  function fmtDue(ms, lang) {
    if (!ms) return '';
    const d = new Date(ms), now = new Date();
    const loc = lang === 'en' ? 'en' : lang === 'es' ? 'es' : 'pt-BR';
    const sameDay = d.toDateString() === now.toDateString();
    const tom = new Date(now); tom.setDate(now.getDate() + 1);
    const hm = d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' });
    if (sameDay) return hm;
    if (d.toDateString() === tom.toDateString()) return (lang === 'en' ? 'tomorrow ' : lang === 'es' ? 'mañana ' : 'amanhã ') + hm;
    return d.toLocaleDateString(loc, { day: '2-digit', month: 'short' }) + ' ' + hm;
  }
  /* ordem para "por importância": nível da cor, depois tarefas com estrela, depois prazo mais perto */
  function importance(n, colors) {
    const lvl = colorOf(colors, n.color).level || 0;
    const open = n.tasks.filter((t) => !t.done);
    const star = open.some((t) => t.star) ? 1 : 0;
    const due = Math.min(...open.map((t) => t.due || Infinity));
    return [lvl, star, -due];
  }
  function sortNotes(list, mode, colors) {
    const arr = list.slice();
    if (mode === 'importance') arr.sort((a, b) => { const x = importance(a, colors), y = importance(b, colors); return y[0] - x[0] || y[1] - x[1] || y[2] - x[2]; });
    else if (mode === 'due') arr.sort((a, b) => Math.min(...a.tasks.filter((t) => !t.done).map((t) => t.due || Infinity)) - Math.min(...b.tasks.filter((t) => !t.done).map((t) => t.due || Infinity)));
    else if (mode === 'recent') arr.sort((a, b) => b.updated - a.updated);
    return arr;
  }

  function taskHtml(task, ctx) {
    const L = TXT[ctx.lang] || TXT.pt;
    const late = task.due && !task.done && task.due < Date.now();
    return `<li class="nt-t${task.done ? ' feita' : ''}${task.star ? ' estrela' : ''}" data-task="${esc(task.id)}" draggable="true">
      <input type="checkbox" class="nt-chk" ${task.done ? 'checked' : ''} aria-label="${esc(task.text)}">
      <span class="nt-text" title="${esc(L.edit)}">${esc(task.text)}</span>
      <span class="nt-meta">${task.link ? `<button type="button" class="nt-chip nt-link" data-a="link" title="${esc(L.link)}">${svg('code')}${esc(task.link.rel.split('/').pop())}:${task.link.line}</button>` : ''}${task.due ? `<button type="button" class="nt-chip nt-due${late ? ' atrasada' : ''}" data-a="due" title="${esc(L.due)}">${svg('clock')}${esc(fmtDue(task.due, ctx.lang))}${late ? ' · ' + esc(L.late) : ''}</button>` : ''}</span>
      <span class="nt-acts"><button type="button" class="nt-ib nt-star" data-a="star" title="${esc(L.star)}" aria-pressed="${task.star}">${svg('star', task.star)}</button>${task.due ? '' : `<button type="button" class="nt-ib" data-a="due" title="${esc(L.due)}">${svg('clock')}</button>`}<button type="button" class="nt-ib" data-a="delTask" title="${esc(L.del)}">${svg('x')}</button></span>
    </li>`;
  }
  function noteHtml(n, ctx) {
    const L = TXT[ctx.lang] || TXT.pt;
    const c = colorOf(ctx.colors, n.color), p = progress(n);
    const open = n.tasks.filter((t) => !t.done), done = n.tasks.filter((t) => t.done);
    return `<article class="nt${n.collapsed ? ' recolhida' : ''}" data-note="${esc(n.id)}" style="--nc:${c.hex}" aria-label="${esc(n.title || L.untitled)}">
      <header class="nt-h">
        <span class="nt-grip" draggable="true" title="${esc(L.drag)}" aria-hidden="true">${svg('grip', true)}</span>
        <input class="nt-title" value="${esc(n.title)}" placeholder="${esc(L.title)}" maxlength="200" aria-label="${esc(L.title)}">
        ${ctx.isFloat ? '' : `<button type="button" class="nt-ib" data-a="collapse" aria-expanded="${!n.collapsed}" title="${esc(n.collapsed ? L.show : L.hide)}">${svg('chev')}</button>`}
        ${ctx.inDock ? `<button type="button" class="nt-ib" data-a="undock" title="${esc(L.undock)}" aria-label="${esc(L.undock)}">${svg('eyeoff')}</button>` : ''}
        <button type="button" class="nt-ib" data-a="menu" title="${esc(L.menu)}" aria-haspopup="menu">${svg('more', true)}</button>
      </header>
      <div class="nt-sub"><button type="button" class="nt-tag" data-a="colors" title="${esc(L.color)}"><i></i>${esc(c.name)}${c.level ? `<small>${'★'.repeat(c.level)}</small>` : ''}</button>${p.total ? `<span class="nt-prog" title="${p.done}/${p.total}"><i style="width:${p.pct}%"></i></span><span class="nt-cnt">${p.done}/${p.total}</span>` : ''}</div>
      <div class="nt-body">
        <ul class="nt-tasks" data-list="open">${open.map((t) => taskHtml(t, ctx)).join('') || `<li class="nt-vazio">${esc(L.empty)}</li>`}</ul>
        <form class="nt-add"><input name="t" placeholder="${esc(L.add)}" maxlength="2000" autocomplete="off" aria-label="${esc(L.add)}"></form>
        ${done.length ? `<button type="button" class="nt-feitas" data-a="hideDone" aria-expanded="${!n.hideDone}">${svg('chev')}${esc(L.done)} (${done.length})</button>${n.hideDone ? '' : `<ul class="nt-tasks nt-tasks-feitas" data-list="done">${done.map((t) => taskHtml(t, ctx)).join('')}</ul>`}` : ''}
      </div>
    </article>`;
  }

  /* menu pequeno dentro do componente (funciona também na janela flutuante, que não tem o menu do editor) */
  function popover(anchor, html, onClick) {
    document.querySelectorAll('.nt-pop').forEach((x) => x.remove());
    const pop = document.createElement('div');
    pop.className = 'nt-pop'; pop.setAttribute('role', 'menu'); pop.innerHTML = html;
    document.body.appendChild(pop);
    const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    pop.style.left = Math.max(6, Math.min(r.right - w, innerWidth - w - 6)) + 'px';
    pop.style.top = (r.bottom + h + 6 > innerHeight ? Math.max(6, r.top - h - 4) : r.bottom + 4) + 'px';
    const close = () => { pop.remove(); document.removeEventListener('mousedown', out, true); document.removeEventListener('keydown', key, true); };
    const out = (e) => { if (!pop.contains(e.target)) close(); };
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); anchor.focus(); } };
    setTimeout(() => { document.addEventListener('mousedown', out, true); document.addEventListener('keydown', key, true); }, 0);
    pop.addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b && !b.disabled) { const keep = onClick(b.dataset.p, b, pop); if (!keep) close(); } });
    pop.addEventListener('change', (e) => onClick('change', e.target, pop));
    pop.querySelector('button,input')?.focus();
    return pop;
  }
  function dueValue(ms) { const d = new Date(ms || Date.now() + 3600e3); d.setSeconds(0, 0); const z = (x) => String(x).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`; }

  /* liga os eventos num container que contém notas; ctx = { lang, colors, isFloat, commit(fn, opts), host: {...} } */
  function bind(container, getCtxFor) {
    // quem chama recebe o elemento do evento: assim um mesmo container pode ter notas de lugares diferentes
    let lastEl = null;
    ['submit', 'change', 'keydown', 'focusout', 'dblclick', 'click', 'dragstart', 'dragover', 'drop'].forEach((ty) => container.addEventListener(ty, (e) => { lastEl = e.target; }, true));
    const getCtx = () => getCtxFor(lastEl);
    const find = (data, noteId) => data.notes.find((n) => n.id === noteId);
    const noteIdOf = (el) => el.closest('[data-note]')?.dataset.note;
    const taskIdOf = (el) => el.closest('[data-task]')?.dataset.task;
    container.addEventListener('submit', (e) => {
      const f = e.target.closest('.nt-add'); if (!f) return;
      e.preventDefault();
      const text = f.t.value.trim(); if (!text) return;
      const id = noteIdOf(f);
      getCtx().commit((d) => { const n = find(d, id); if (n) { n.tasks.push({ id: uid(), text, done: false, star: /^!/.test(text) }); if (/^!/.test(text)) n.tasks.at(-1).text = text.replace(/^!+\s*/, ''); n.updated = Date.now(); } }, { focusAdd: id });
    });
    container.addEventListener('change', (e) => {
      const chk = e.target.closest('.nt-chk'); if (!chk) return;
      const nid = noteIdOf(chk), tid = taskIdOf(chk);
      getCtx().commit((d) => { const t = find(d, nid)?.tasks.find((x) => x.id === tid); if (t) { t.done = chk.checked; t.doneAt = chk.checked ? Date.now() : 0; find(d, nid).updated = Date.now(); } });
    });
    // título: salva ao sair do campo ou com Enter
    container.addEventListener('keydown', (e) => {
      if (e.target.classList.contains('nt-title') && e.key === 'Enter') { e.preventDefault(); e.target.__toAdd = true; const add = e.target.closest('.nt').querySelector('.nt-add input'); e.target.blur(); if (add?.isConnected) add.focus(); }
    });
    container.addEventListener('focusout', (e) => {
      const ti = e.target.closest('.nt-title'); if (!ti) return;
      const nid = noteIdOf(ti), v = ti.value.trim();
      const ctx = getCtx(); const cur = ctx.data?.notes.find((n) => n.id === nid);
      const toAdd = ti.__toAdd; ti.__toAdd = false;
      if (cur && cur.title !== v) ctx.commit((d) => { const n = find(d, nid); if (n) { n.title = v; n.updated = Date.now(); } }, toAdd ? { focusAdd: nid } : {});
    });
    // editar a tarefa com clique duplo
    container.addEventListener('dblclick', (e) => {
      const span = e.target.closest('.nt-text'); if (!span || span.querySelector('input')) return;
      const nid = noteIdOf(span), tid = taskIdOf(span);
      const old = span.textContent;
      const inp = document.createElement('input'); inp.className = 'nt-edit'; inp.value = old; inp.maxLength = 2000;
      span.textContent = ''; span.appendChild(inp); inp.focus(); inp.select();
      const li = span.closest('li'); li.draggable = false;
      let done = false;
      const finish = (ok) => {
        if (done) return; done = true; li.draggable = true;
        const v = inp.value.trim();
        if (document.activeElement === inp) inp.blur();
        if (ok && v && v !== old) getCtx().commit((d) => { const t = find(d, nid)?.tasks.find((x) => x.id === tid); if (t) { t.text = v; find(d, nid).updated = Date.now(); } });
        else span.textContent = old;
      };
      inp.addEventListener('keydown', (k) => { if (k.key === 'Enter') { k.preventDefault(); finish(true); } if (k.key === 'Escape') { k.preventDefault(); finish(false); } });
      inp.addEventListener('blur', () => finish(true));
    });
    container.addEventListener('click', (e) => {
      const b = e.target.closest('[data-a]'); if (!b || !container.contains(b)) return;
      const ctx = getCtx(), L = TXT[ctx.lang] || TXT.pt;
      const nid = noteIdOf(b), tid = taskIdOf(b), a = b.dataset.a;
      const note = ctx.data.notes.find((n) => n.id === nid);
      if (!note) return;
      if (a === 'star') ctx.commit((d) => { const t = find(d, nid)?.tasks.find((x) => x.id === tid); if (t) t.star = !t.star; });
      else if (a === 'delTask') {
        const snap = JSON.parse(JSON.stringify(note));
        const t = note.tasks.find((x) => x.id === tid);
        ctx.commit((d) => { const n = find(d, nid); if (n) n.tasks = n.tasks.filter((x) => x.id !== tid); });
        ctx.host.undo?.(t ? t.text : '', () => ctx.commit((d) => { const i = d.notes.findIndex((x) => x.id === nid); if (i >= 0) d.notes[i] = snap; }));
      } else if (a === 'link') { const t = note.tasks.find((x) => x.id === tid); if (t?.link) ctx.host.openLink?.(t.link.rel, t.link.line); }
      else if (a === 'collapse') ctx.commit((d) => { const n = find(d, nid); if (n) n.collapsed = !n.collapsed; });
      else if (a === 'hideDone') ctx.commit((d) => { const n = find(d, nid); if (n) n.hideDone = !n.hideDone; });
      else if (a === 'undock') {
        // esconde só esta nota da coluna ao lado do editor (ela continua no painel e no quadro)
        ctx.commit((d) => { const n = find(d, nid); if (n) n.pinned = false; });
        const title = note.title || L.untitled;
        ctx.host.undo?.(title, () => ctx.commit((d) => { const n = find(d, nid); if (n) n.pinned = true; }), L.undocked.replace('{n}', title));
      }
      else if (a === 'due') {
        const t = note.tasks.find((x) => x.id === tid); if (!t) return;
        const at = (h, m, plusDay) => { const d = new Date(); if (plusDay) d.setDate(d.getDate() + 1); d.setHours(h, m, 0, 0); return d.getTime(); };
        popover(b, `<div class="nt-pop-h">${esc(L.due)}</div><button data-p="q" data-v="${Date.now() + 3600e3}">${esc(L.hour)}</button><button data-p="q" data-v="${at(18, 0)}">${esc(L.today)}</button><button data-p="q" data-v="${at(9, 0, true)}">${esc(L.tomorrow)}</button><div class="nt-pop-row"><input type="datetime-local" value="${dueValue(t.due)}"><button data-p="set">${esc(L.set)}</button></div>${t.due ? `<button data-p="none">${esc(L.none)}</button>` : ''}`, (p, el, pop) => {
          if (p === 'change') return true;
          const v = p === 'q' ? Number(el.dataset.v) : p === 'set' ? new Date(pop.querySelector('input').value).getTime() : 0;
          if (p === 'set' && !v) return true;
          ctx.commit((d) => { const x = find(d, nid)?.tasks.find((y) => y.id === tid); if (x) { x.due = v || 0; x.notified = false; } });
          return false;
        });
      } else if (a === 'colors') {
        popover(b, `<div class="nt-pop-h">${esc(L.color)}</div>${ctx.colors.map((c) => `<button data-p="color" data-v="${esc(c.id)}" class="nt-pop-cor${c.id === note.color ? ' on' : ''}"><i style="background:${c.hex}"></i>${esc(c.name)}<small>${'★'.repeat(c.level || 0)}</small></button>`).join('')}${ctx.host.editColors ? `<hr><button data-p="editColors">${esc(ctx.lang === 'en' ? 'Edit colors…' : ctx.lang === 'es' ? 'Editar colores…' : 'Editar cores e importância…')}</button>` : ''}`, (p, el) => {
          if (p === 'color') ctx.commit((d) => { const n = find(d, nid); if (n) { n.color = el.dataset.v; n.updated = Date.now(); } });
          if (p === 'editColors') ctx.host.editColors();
        });
      } else if (a === 'menu') {
        const items = [
          `<div class="nt-pop-h">${esc(L.move)}</div>`,
          ...['todo', 'doing', 'done'].map((c) => `<button data-p="col" data-v="${c}"${note.col === c ? ' class="on"' : ''}>${esc(L[c === 'done' ? 'fin' : c])}</button>`),
          '<hr>',
          ctx.isFloat ? '' : `<button data-p="pin">${esc(note.pinned ? L.unpin : L.pin)}</button>`,
          ctx.host.float ? `<button data-p="float">${esc(note.float?.open ? L.unfloat : L.float)}</button>` : '',
          `<button data-p="dup">${esc(L.dup)}</button>`,
          note.tasks.some((x) => x.done) ? `<button data-p="clear">${esc(L.clear)}</button>` : '',
          '<hr>',
          `<button data-p="del" class="perigo">${esc(L.delNote)}</button>`
        ];
        popover(b, items.join(''), (p, el) => {
          if (p === 'col') ctx.commit((d) => { const n = find(d, nid); if (n) { n.col = el.dataset.v; n.updated = Date.now(); } });
          else if (p === 'pin') ctx.commit((d) => { const n = find(d, nid); if (n) n.pinned = !n.pinned; }, { pinned: nid });
          else if (p === 'float') { if (note.float?.open) ctx.host.closeFloat?.(nid); else ctx.host.float?.(nid); }
          else if (p === 'dup') ctx.commit((d) => { const i = d.notes.findIndex((x) => x.id === nid); const c = JSON.parse(JSON.stringify(d.notes[i])); c.id = uid(); c.title = (c.title || L.untitled) + ' (' + L.copy + ')'; c.float = null; c.pinned = false; c.tasks.forEach((t) => { t.id = uid(); }); c.created = c.updated = Date.now(); d.notes.splice(i + 1, 0, c); });
          else if (p === 'clear') ctx.commit((d) => { const n = find(d, nid); if (n) n.tasks = n.tasks.filter((x) => !x.done); });
          else if (p === 'del') {
            const snap = JSON.parse(JSON.stringify(note)), idx = ctx.data.notes.findIndex((x) => x.id === nid);
            if (note.float?.open) ctx.host.closeFloat?.(nid);
            ctx.commit((d) => { d.notes = d.notes.filter((x) => x.id !== nid); });
            ctx.host.undo?.(note.title || L.untitled, () => ctx.commit((d) => { d.notes.splice(Math.min(idx, d.notes.length), 0, snap); }));
          }
        });
      }
    });
    /* arrastar: tarefas (dentro da nota e entre notas) e notas (mudar a ordem ou a coluna do quadro) */
    let drag = null;
    container.addEventListener('dragstart', (e) => {
      const grip = e.target.closest('.nt-grip');
      if (grip) { drag = { kind: 'note', note: noteIdOf(grip) }; e.dataTransfer.setData('text/plain', 'nota'); e.dataTransfer.effectAllowed = 'move'; grip.closest('.nt').classList.add('arrastando'); const card = grip.closest('.nt'); try { e.dataTransfer.setDragImage(card, 20, 20); } catch {} return; }
      const li = e.target.closest('.nt-t');
      if (li) { drag = { kind: 'task', note: noteIdOf(li), task: li.dataset.task }; e.dataTransfer.setData('text/plain', li.querySelector('.nt-text').textContent); e.dataTransfer.effectAllowed = 'move'; li.classList.add('arrastando'); }
    });
    container.addEventListener('dragend', () => { drag = null; container.querySelectorAll('.arrastando,.alvo-antes,.alvo-depois,.alvo').forEach((x) => x.classList.remove('arrastando', 'alvo-antes', 'alvo-depois', 'alvo')); });
    const mark = (el, cls) => { container.querySelectorAll('.alvo-antes,.alvo-depois,.alvo').forEach((x) => { if (x !== el || !x.classList.contains(cls)) x.classList.remove('alvo-antes', 'alvo-depois', 'alvo'); }); if (el) el.classList.add(cls); };
    container.addEventListener('dragover', (e) => {
      if (!drag) return;
      if (drag.kind === 'task') {
        const li = e.target.closest('.nt-t'), list = e.target.closest('.nt');
        if (!list) return;
        e.preventDefault();
        if (li && li.dataset.task !== drag.task) { const r = li.getBoundingClientRect(); mark(li, e.clientY < r.top + r.height / 2 ? 'alvo-antes' : 'alvo-depois'); }
        else if (!li) mark(list, 'alvo');
      } else {
        const card = e.target.closest('.nt'), col = e.target.closest('[data-col]');
        if (!card && !col) return;
        e.preventDefault();
        if (card && card.dataset.note !== drag.note) { const r = card.getBoundingClientRect(); const horiz = getCtx().layout === 'grid'; mark(card, (horiz ? e.clientX < r.left + r.width / 2 : e.clientY < r.top + r.height / 2) ? 'alvo-antes' : 'alvo-depois'); }
        else if (!card && col) mark(col, 'alvo');
      }
    });
    container.addEventListener('drop', (e) => {
      if (!drag) return;
      e.preventDefault();
      const d0 = drag; drag = null;
      const ctx = getCtx();
      if (d0.kind === 'task') {
        const li = e.target.closest('.nt-t'), card = e.target.closest('.nt'); if (!card) return;
        const toNote = card.dataset.note, before = li && li.classList.contains('alvo-antes'), refTask = li?.dataset.task;
        ctx.commit((d) => {
          const from = find(d, d0.note), to = find(d, toNote); if (!from || !to) return;
          const i = from.tasks.findIndex((x) => x.id === d0.task); if (i < 0) return;
          const [t] = from.tasks.splice(i, 1);
          let j = refTask ? to.tasks.findIndex((x) => x.id === refTask) : -1;
          if (j < 0) to.tasks.push(t); else to.tasks.splice(before ? j : j + 1, 0, t);
          if (li && li.closest('[data-list="done"]')) { t.done = true; t.doneAt = t.doneAt || Date.now(); }
          else if (li) t.done = false;
          from.updated = to.updated = Date.now();
        });
      } else {
        const card = e.target.closest('.nt'), col = e.target.closest('[data-col]');
        const before = card && card.classList.contains('alvo-antes'), ref = card?.dataset.note;
        ctx.commit((d) => {
          const i = d.notes.findIndex((x) => x.id === d0.note); if (i < 0) return;
          const [n] = d.notes.splice(i, 1);
          if (col) n.col = col.dataset.col;
          let j = ref && ref !== n.id ? d.notes.findIndex((x) => x.id === ref) : -1;
          if (j < 0) d.notes.push(n); else d.notes.splice(before ? j : j + 1, 0, n);
          n.updated = Date.now();
        }, { manualOrder: true });
      }
    });
  }
  function newNote(colorId, col) { return { id: uid(), title: '', color: colorId || 'amarelo', col: col || 'todo', pinned: false, collapsed: false, hideDone: false, tasks: [], created: Date.now(), updated: Date.now(), float: null }; }

  const api = { TXT, noteHtml, taskHtml, bind, popover, sortNotes, progress, colorOf, fmtDue, newNote, uid, esc };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NexNotesUI = api;
})(typeof window !== 'undefined' ? window : globalThis);
