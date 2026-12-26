/* NEXCODE — correção automática de palavras enquanto digita (texto, não código).
   Corrige a palavra quando ela termina (espaço, pontuação ou Enter): erros comuns de português sem acento
   (nao → não, voce → você…) e, em qualquer idioma, o que o corretor do sistema sugere só trocando acentos.
   Se a pessoa desfaz a correção (Ctrl+Z) ou digita de novo a mesma palavra no mesmo lugar, ela fica como está
   e não é mais corrigida.
   Onde corrige: comentários de código, Markdown, .txt, texto das páginas HTML, notas, mensagem de commit e NEX IA.
   Nunca mexe em nomes do código, textos entre aspas, endereços ou nomes de arquivo. */
(function (root) {
  // só palavras que NÃO existem sem acento em português (ex.: "pagina", "numero" e "publico" são verbos, ficam de fora)
  const PT = {
    nao: 'não', voce: 'você', voces: 'vocês', tambem: 'também', entao: 'então', ja: 'já', sao: 'são', estao: 'estão', tao: 'tão',
    alem: 'além', ninguem: 'ninguém', alguem: 'alguém', apos: 'após', atras: 'atrás', ola: 'olá', amanha: 'amanhã', mae: 'mãe', irmao: 'irmão',
    mes: 'mês', tres: 'três', sabado: 'sábado', possivel: 'possível', impossivel: 'impossível', facil: 'fácil', dificil: 'difícil',
    rapido: 'rápido', rapida: 'rápida', otimo: 'ótimo', otima: 'ótima', pessimo: 'péssimo', unico: 'único', unica: 'única', proximo: 'próximo', proxima: 'próxima',
    basico: 'básico', basica: 'básica', minimo: 'mínimo', maximo: 'máximo', nivel: 'nível', automatico: 'automático', automatica: 'automática',
    eletronico: 'eletrônico', tecnico: 'técnico', logica: 'lógica', metodo: 'método', metodos: 'métodos', codigo: 'código', codigos: 'códigos',
    funcao: 'função', funcoes: 'funções', botao: 'botão', botoes: 'botões', usuario: 'usuário', usuarios: 'usuários', funcionario: 'funcionário',
    funcionarios: 'funcionários', salario: 'salário', horario: 'horário', horarios: 'horários', calendario: 'calendário', comentario: 'comentário',
    comentarios: 'comentários', formulario: 'formulário', relatorio: 'relatório', relatorios: 'relatórios', diretorio: 'diretório', repositorio: 'repositório',
    historico: 'histórico', grafico: 'gráfico', graficos: 'gráficos', conteudo: 'conteúdo', necessario: 'necessário', necessaria: 'necessária',
    obrigatorio: 'obrigatório', obrigatoria: 'obrigatória', disponivel: 'disponível', responsavel: 'responsável', variavel: 'variável', variaveis: 'variáveis',
    informacao: 'informação', informacoes: 'informações', configuracao: 'configuração', configuracoes: 'configurações', versao: 'versão', versoes: 'versões',
    opcao: 'opção', opcoes: 'opções', aplicacao: 'aplicação', atencao: 'atenção', solucao: 'solução', descricao: 'descrição', conexao: 'conexão',
    sessao: 'sessão', padrao: 'padrão', acao: 'ação', acoes: 'ações', cancao: 'canção', coracao: 'coração', endereco: 'endereço', preco: 'preço',
    precos: 'preços', servico: 'serviço', servicos: 'serviços', comeco: 'começo', agua: 'água', saude: 'saúde', familia: 'família', proposito: 'propósito',
    agradeco: 'agradeço', faco: 'faço', acucar: 'açúcar', ingles: 'inglês', portugues: 'português', frances: 'francês', japones: 'japonês', chines: 'chinês',
    qeu: 'que', uqe: 'que', 'naõ': 'não', 'nõa': 'não'
  };
  const strip = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const matchCase = (src, to) => {
    if (src.length > 1 && src === src.toUpperCase()) return to.toUpperCase();
    if (src[0] === src[0].toUpperCase()) return to[0].toUpperCase() + to.slice(1);
    return to;
  };
  // fim de palavra: espaço, pontuação ou Enter (com o recuo que o editor coloca)
  const SEP = /^(?:[ \t.,;:!?)\]}"…]|\r?\n[ \t]*)$/;
  // palavra antes do cursor; não pega pedaço de nome_de_código, caminho, e-mail, #tag nem número
  const WORD = /(?:^|[^\p{L}\p{N}_\-./\\@#$`'’&=])(\p{L}{2,})$/u;

  /* decide a correção; lembra a última para saber quando a pessoa insistiu na palavra */
  function create(opts) {
    const o = { lang: () => 'pt', check: null, suggest: null, ignored: [], onIgnore: null, ...opts };
    const ign = new Set((o.ignored || []).map((w) => String(w).toLowerCase()));
    let last = null;
    function suggestion(word) {
      const lw = word.toLowerCase();
      if (ign.has(lw)) return null;
      // nomeDeCódigo (maiúscula no meio) fica como está
      if (word !== lw && word !== word.toUpperCase() && word.slice(1) !== word.slice(1).toLowerCase()) return null;
      const lang = String(o.lang() || 'pt').slice(0, 2);
      if (lang === 'pt' && PT[lw]) return matchCase(word, PT[lw]);
      try {
        if (o.check && o.check(word)) {
          // só aceita a sugestão que é a mesma palavra com acento (troca segura); o resto o sublinhado mostra
          const s = (o.suggest?.(word) || []).find((x) => x && x !== word && strip(x) === strip(word) && x.toLowerCase() !== lw);
          if (s) return s[0] !== s[0].toLowerCase() && word === lw ? s : matchCase(word, s.toLowerCase());
        }
      } catch {}
      return null;
    }
    return {
      suggestion,
      /* key = lugar da palavra (arquivo + linha + coluna, ou campo + posição) */
      decide(word, key) {
        if (!word || word.length < 2) return null;
        if (last && last.key === key && last.from === word) {
          // a pessoa voltou a escrever a palavra corrigida do jeito dela: fica assim e não corrige mais
          ign.add(word.toLowerCase()); last = null;
          o.onIgnore?.(word.toLowerCase());
          return null;
        }
        const to = suggestion(word);
        if (!to || to === word) return null;
        last = { key, from: word, to };
        return to;
      },
      /* Ctrl+Z logo depois da correção também conta como insistir */
      undone(word) { if (last && last.from === word) { ign.add(word.toLowerCase()); o.onIgnore?.(word.toLowerCase()); last = null; } },
      ignore(word) { ign.add(String(word).toLowerCase()); },
      ignored: () => [...ign],
      last: () => last
    };
  }

  /* trecho é texto (comentário, Markdown, .txt, texto da página HTML)? */
  function proseAt(model, ln, col) {
    const lang = model.getLanguageId();
    if (lang === 'plaintext') return true;
    let rows;
    try {
      const from = Math.max(1, ln - 80);
      rows = root.monaco.editor.tokenize(model.getValueInRange({ startLineNumber: from, startColumn: 1, endLineNumber: ln, endColumn: model.getLineMaxColumn(ln) }), lang);
    } catch { return false; }
    const toks = rows[rows.length - 1] || [];
    let type = '';
    for (const t of toks) { if (t.offset <= col - 1) type = t.type; else break; }
    if (/comment/.test(type)) return true;
    if (lang === 'markdown') return !/variable|string\.link|string\.target|tag|attribute/.test(type);
    if (lang === 'html') return type === '';
    return false;
  }

  /* editor de código (Monaco) */
  function installEditor(editor, getAc, enabled) {
    let busy = false;
    editor.onDidChangeModelContent((e) => {
      if (busy || e.isFlush || e.changes.length !== 1 || !enabled()) return;
      const ch = e.changes[0];
      const model = editor.getModel(); if (!model) return;
      if (e.isUndoing) {
        // desfez a correção: a palavra original voltou
        const ac = getAc(), l = ac.last();
        if (l && ch.text === l.from) ac.undone(l.from);
        return;
      }
      if (e.isRedoing || ch.rangeLength !== 0 || !SEP.test(ch.text)) return;
      const ln = ch.range.startLineNumber, endCol = ch.range.startColumn;
      setTimeout(() => {
        if (editor.getModel() !== model || model.isDisposed() || ln > model.getLineCount()) return;
        const upto = model.getLineContent(ln).slice(0, endCol - 1);
        const m = upto.match(WORD); if (!m) return;
        const word = m[1], col = endCol - word.length;
        if (!proseAt(model, ln, col)) return;
        const to = getAc().decide(word, model.uri.toString() + ':' + ln + ':' + col);
        if (!to) return;
        busy = true;
        try {
          editor.pushUndoStop();
          editor.executeEdits('nex-autocorrect', [{ range: new root.monaco.Range(ln, col, ln, endCol), text: to }]);
          editor.pushUndoStop();
        } finally { busy = false; }
      }, 0);
    });
  }

  /* campos de texto (notas, mensagem de commit, NEX IA): selector diz quais campos */
  function installInputs(doc, selector, getAc, enabled) {
    const keyOf = (el, start) => (el.closest('[data-note]')?.dataset.note || '') + '|' + (el.id || el.className || el.name) + '|' + start;
    function fixBefore(el, caret) {
      const upto = el.value.slice(0, caret);
      const m = upto.match(WORD); if (!m) return false;
      const word = m[1], start = caret - word.length;
      const to = getAc().decide(word, keyOf(el, start));
      if (!to) return false;
      const after = el.selectionEnd;
      el.setSelectionRange(start, caret);
      // execCommand mantém o Ctrl+Z do campo funcionando
      if (!doc.execCommand('insertText', false, to)) el.setRangeText(to, start, caret, 'end');
      const np = after + to.length - word.length;
      el.setSelectionRange(np, np);
      el.__acLast = { word, to, start };
      return true;
    }
    doc.addEventListener('input', (e) => {
      const el = e.target;
      if (!enabled() || !el.matches?.(selector)) return;
      if (e.inputType === 'historyUndo' && el.__acLast) { const l = el.__acLast; if (el.value.slice(l.start, l.start + l.word.length) === l.word) getAc().undone(l.word); el.__acLast = null; return; }
      if (e.inputType !== 'insertText' || !SEP.test(e.data || '')) return;
      const caret = el.selectionStart;
      if (caret == null || caret !== el.selectionEnd) return;
      fixBefore(el, caret - (e.data || '').length);
    });
    // Enter envia/adiciona: corrige a última palavra antes disso
    doc.addEventListener('keydown', (e) => {
      const el = e.target;
      if (e.key !== 'Enter' || e.isComposing || !enabled() || !el.matches?.(selector)) return;
      if (el.tagName === 'TEXTAREA' && e.shiftKey) return;
      const caret = el.selectionStart;
      if (caret != null && caret === el.selectionEnd && caret === el.value.length) fixBefore(el, caret);
    }, true);
  }

  const api = { create, installEditor, installInputs, proseAt, PT, SEP, WORD, strip };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NexAutocorrect = api;
})(typeof window !== 'undefined' ? window : globalThis);
