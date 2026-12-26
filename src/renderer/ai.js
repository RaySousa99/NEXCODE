/* NEX IA — assistente de programação do NEXCODE (Claude, pela API da Anthropic).
   Conversa no painel lateral, conhece o projeto (arquivos, arquivo aberto, seleção, problemas), lê e busca
   arquivos sozinha e só altera arquivos ou roda comandos depois que a pessoa aprova.
   window.NexAI.init(api) é chamado pelo app.js; as partes puras (markdown, diff) também servem aos testes. */
(function (root) {
  /* ---------- partes puras ---------- */
  const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* markdown simples e seguro (tudo é escapado; só formatação básica) */
  function markdown(text) {
    const out = [];
    const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
    let i = 0, list = null, para = [];
    const inline = (s) => escHtml(s)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[\s(])\*([^*\s][^*]*)\*(?=[\s).,!?:;]|$)/g, '$1<em>$2</em>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a data-href="$2" title="$2">$1</a>');
    const flushPara = () => { if (para.length) { out.push(`<p>${para.map(inline).join('<br>')}</p>`); para = []; } };
    const flushList = () => { if (list) { out.push(`<${list.tag}>${list.items.map((x) => `<li>${inline(x)}</li>`).join('')}</${list.tag}>`); list = null; } };
    while (i < lines.length) {
      const line = lines[i];
      const fence = line.match(/^\s*```\s*([\w#+.\-]*)\s*$/);
      if (fence) {
        flushPara(); flushList();
        const code = []; i++;
        while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) code.push(lines[i++]);
        i++;
        out.push(`<div class="ai-code"><div class="ai-code-bar"><span>${escHtml(fence[1] || 'código')}</span><button data-ai-copy>⧉</button><button data-ai-insert>↵</button></div><pre><code>${escHtml(code.join('\n'))}</code></pre></div>`);
        continue;
      }
      const head = line.match(/^(#{1,4})\s+(.*)$/);
      const bullet = line.match(/^\s*[-*•]\s+(.*)$/), num = line.match(/^\s*\d+[.)]\s+(.*)$/);
      if (head) { flushPara(); flushList(); out.push(`<h4>${inline(head[2])}</h4>`); }
      else if (bullet || num) {
        flushPara();
        const tag = bullet ? 'ul' : 'ol';
        if (!list || list.tag !== tag) { flushList(); list = { tag, items: [] }; }
        list.items.push((bullet || num)[1]);
      } else if (!line.trim()) { flushPara(); flushList(); }
      else { flushList(); para.push(line); }
      i++;
    }
    flushPara(); flushList();
    return out.join('');
  }

  /* diferença por linhas (para o cartão de aprovação): [{ t: ' '|'-'|'+', s }] */
  function lineDiff(a, b) {
    const A = String(a).split('\n'), B = String(b).split('\n');
    let start = 0; while (start < A.length && start < B.length && A[start] === B[start]) start++;
    let endA = A.length, endB = B.length; while (endA > start && endB > start && A[endA - 1] === B[endB - 1]) { endA--; endB--; }
    const midA = A.slice(start, endA), midB = B.slice(start, endB);
    const ops = [];
    if (midA.length * midB.length <= 250000) {
      const n = midA.length, m = midB.length, dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
      for (let x = n - 1; x >= 0; x--) for (let y = m - 1; y >= 0; y--) dp[x][y] = midA[x] === midB[y] ? dp[x + 1][y + 1] + 1 : Math.max(dp[x + 1][y], dp[x][y + 1]);
      let x = 0, y = 0;
      while (x < n && y < m) { if (midA[x] === midB[y]) { ops.push({ t: ' ', s: midA[x] }); x++; y++; } else if (dp[x + 1][y] >= dp[x][y + 1]) ops.push({ t: '-', s: midA[x++] }); else ops.push({ t: '+', s: midB[y++] }); }
      while (x < n) ops.push({ t: '-', s: midA[x++] }); while (y < m) ops.push({ t: '+', s: midB[y++] });
    } else { midA.forEach((s) => ops.push({ t: '-', s })); midB.forEach((s) => ops.push({ t: '+', s })); }
    const before = A.slice(Math.max(0, start - 2), start).map((s) => ({ t: ' ', s }));
    const after = A.slice(endA, endA + 2).map((s) => ({ t: ' ', s }));
    return { ops: [...before, ...ops, ...after], firstLine: Math.max(1, start - 1), added: ops.filter((o) => o.t === '+').length, removed: ops.filter((o) => o.t === '-').length };
  }

  /* troca um trecho exato (precisa aparecer uma vez só) */
  function replaceOnce(text, oldText, newText) {
    if (!oldText) return { error: 'old_text vazio' };
    const norm = (s) => s.replace(/\r\n/g, '\n');
    const src = norm(text), find = norm(oldText);
    const first = src.indexOf(find);
    if (first < 0) return { error: 'not_found' };
    if (src.indexOf(find, first + find.length) >= 0) return { error: 'ambiguous' };
    return { text: src.slice(0, first) + norm(newText) + src.slice(first + find.length) };
  }

  const TOOLS = [
    { name: 'list_files', description: 'Lista arquivos e pastas do projeto aberto (caminhos relativos à raiz). Use path para listar só uma pasta.', input_schema: { type: 'object', properties: { path: { type: 'string', description: 'Pasta relativa (opcional).' } } } },
    { name: 'read_file', description: 'Lê um arquivo de texto do projeto. Para arquivos grandes, use start_line e end_line.', input_schema: { type: 'object', properties: { path: { type: 'string' }, start_line: { type: 'integer' }, end_line: { type: 'integer' } }, required: ['path'] } },
    { name: 'search', description: 'Procura um texto em todos os arquivos do projeto (sem diferenciar maiúsculas). Devolve arquivo, linha e o trecho.', input_schema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } },
    { name: 'get_problems', description: 'Erros atuais do projeto: erros do terminal (Python, Django, Node) e avisos do editor.', input_schema: { type: 'object', properties: {} } },
    { name: 'edit_file', description: 'Altera um arquivo trocando um trecho exato por outro. old_text precisa aparecer exatamente uma vez no arquivo (copie do read_file, com espaços e recuo). A pessoa vê a diferença e aprova antes de aplicar.', input_schema: { type: 'object', properties: { path: { type: 'string' }, old_text: { type: 'string' }, new_text: { type: 'string' } }, required: ['path', 'old_text', 'new_text'] } },
    { name: 'write_file', description: 'Cria um arquivo novo ou reescreve um arquivo inteiro. Prefira edit_file para mudanças pequenas. A pessoa aprova antes.', input_schema: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] } },
    { name: 'run_command', description: 'Roda um comando de terminal na pasta do projeto (PowerShell no Windows, bash no Linux/Mac), com o ambiente virtual Python ativado se existir. Limite de 2 minutos. A pessoa aprova antes. Não use para servidores que ficam rodando (runserver, npm start).', input_schema: { type: 'object', properties: { command: { type: 'string' } }, required: ['command'] } }
  ];

  /* ---------- interface ---------- */
  /* ---------- /prompts: os melhores prompts para usar em outra IA ---------- */
  const PROMPT_AIS = [
    { id: 'chatgpt', n: 'ChatGPT', k: 'chat' }, { id: 'claude', n: 'Claude', k: 'chat' }, { id: 'gemini', n: 'Gemini', k: 'chat' },
    { id: 'copilot', n: 'Microsoft Copilot', k: 'chat' }, { id: 'deepseek', n: 'DeepSeek', k: 'chat' }, { id: 'grok', n: 'Grok', k: 'chat' },
    { id: 'perplexity', n: 'Perplexity', k: 'chat' }, { id: 'midjourney', n: 'Midjourney', k: 'img' }, { id: 'dalle', n: 'DALL·E', k: 'img' },
    { id: 'leonardo', n: 'Leonardo.Ai', k: 'img' }, { id: 'sd', n: 'Stable Diffusion', k: 'img' }, { id: 'runway', n: 'Runway', k: 'video' },
    { id: 'sora', n: 'Sora', k: 'video' }, { id: 'suno', n: 'Suno', k: 'music' }
  ];
  const PROMPT_THEMES = ['prog', 'sites', 'marketing', 'social', 'texto', 'estudos', 'negocios', 'produtividade', 'atendimento', 'imagens', 'videos', 'musica', 'jogos', 'carreira'];
  const REQ = {
    pt: {
      kind: { chat: 'assistente de conversa', img: 'gerador de imagens', video: 'gerador de vídeo', music: 'gerador de música' },
      hint: { chat: '', img: ' (descreva o assunto, estilo, luz, enquadramento e cores; no Midjourney, coloque os parâmetros como --ar e --v no fim)', video: ' (descreva a cena, o movimento da câmera, a duração e o estilo)', music: ' (diga o gênero, o clima, os instrumentos, o andamento e o tema da letra)' },
      text: (ai, kind, hint, theme, detail) => `Crie 10 prompts prontos e de alta qualidade para eu usar no ${ai} (${kind}) sobre o tema "${theme}"${detail ? `, com foco em: ${detail}` : ''}.

Regras:
- Adapte cada prompt ao jeito que o ${ai} funciona melhor${hint}.
- Cada prompt deve ser completo e específico: papel e contexto, a tarefa, os detalhes importantes e o formato da resposta. Use [colchetes] no que a pessoa deve trocar, como [nome do produto].
- Vá do mais simples ao mais avançado, sem repetir a mesma ideia.

Responda exatamente neste formato, sem introdução:
### 1. Título curto do prompt
Para que serve: uma frase.
\`\`\`text
o prompt completo
\`\`\`
(repita até o 10)

## Dicas para o ${ai}
- três dicas curtas para tirar o melhor dele.

Escreva tudo em português do Brasil.`
    },
    en: {
      kind: { chat: 'chat assistant', img: 'image generator', video: 'video generator', music: 'music generator' },
      hint: { chat: '', img: ' (describe subject, style, lighting, framing and colors; for Midjourney, put parameters like --ar and --v at the end)', video: ' (describe the scene, camera movement, length and style)', music: ' (state genre, mood, instruments, tempo and lyric theme)' },
      text: (ai, kind, hint, theme, detail) => `Write 10 ready-to-use, high-quality prompts for me to use in ${ai} (${kind}) about "${theme}"${detail ? `, focused on: ${detail}` : ''}.

Rules:
- Tailor each prompt to how ${ai} works best${hint}.
- Each prompt must be complete and specific: role and context, the task, the important details and the answer format. Use [brackets] for what the person should replace, like [product name].
- Go from simple to advanced, without repeating ideas.

Answer exactly in this format, with no introduction:
### 1. Short prompt title
What it is for: one sentence.
\`\`\`text
the full prompt
\`\`\`
(repeat up to 10)

## Tips for ${ai}
- three short tips to get the best out of it.

Write everything in English.`
    },
    es: {
      kind: { chat: 'asistente de conversación', img: 'generador de imágenes', video: 'generador de video', music: 'generador de música' },
      hint: { chat: '', img: ' (describe el tema, estilo, luz, encuadre y colores; en Midjourney, pon parámetros como --ar y --v al final)', video: ' (describe la escena, el movimiento de cámara, la duración y el estilo)', music: ' (indica género, ambiente, instrumentos, tempo y tema de la letra)' },
      text: (ai, kind, hint, theme, detail) => `Crea 10 prompts listos y de alta calidad para usar en ${ai} (${kind}) sobre el tema "${theme}"${detail ? `, con foco en: ${detail}` : ''}.

Reglas:
- Adapta cada prompt a cómo ${ai} funciona mejor${hint}.
- Cada prompt debe ser completo y específico: rol y contexto, la tarea, los detalles importantes y el formato de la respuesta. Usa [corchetes] en lo que la persona debe cambiar, como [nombre del producto].
- Ve de lo más simple a lo más avanzado, sin repetir ideas.

Responde exactamente en este formato, sin introducción:
### 1. Título corto del prompt
Para qué sirve: una frase.
\`\`\`text
el prompt completo
\`\`\`
(repite hasta el 10)

## Consejos para ${ai}
- tres consejos cortos para sacarle el máximo provecho.

Escribe todo en español.`
    }
  };
  function promptsRequest(aiId, themeName, detail, lang) {
    const ai = PROMPT_AIS.find((x) => x.id === aiId) || PROMPT_AIS[0];
    const R = REQ[String(lang || 'pt').slice(0, 2)] || REQ.pt;
    return R.text(ai.n, R.kind[ai.k], R.hint[ai.k], themeName, String(detail || '').trim().slice(0, 300));
  }
  /* texto simples (.txt): sem marcações de Markdown, prompts separados por linha em branco */
  function promptsTxt(text, meta) {
    const out = [];
    let code = false;
    for (const raw of String(text || '').replace(/\r\n/g, '\n').split('\n')) {
      if (/^\s*```/.test(raw)) { code = !code; out.push(''); continue; }
      if (code) { out.push(raw); continue; }
      const h = raw.match(/^(#{1,4})\s+(.*)$/);
      const line = (h ? h[2] : raw).replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1');
      if (h) { out.push('', line, '-'.repeat(Math.min(60, line.length))); } else out.push(line);
    }
    const head = [meta.title, meta.sub, '='.repeat(Math.min(60, Math.max(meta.title.length, 10))), ''];
    return (head.join('\n') + '\n' + out.join('\n')).replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }
  /* página para o PDF (mesmo Markdown da conversa, sem os botões) */
  function promptsHtml(text, meta) {
    const body = markdown(text).replace(/<div class="ai-code-bar">[\s\S]*?<\/div>/g, '');
    return `<!DOCTYPE html><html lang="${escHtml(meta.lang || 'pt-BR')}"><head><meta charset="utf-8"><title>${escHtml(meta.title)}</title><style>
      body{margin:0;font:11pt/1.55 "Segoe UI",system-ui,-apple-system,sans-serif;color:#1c2230;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      header{padding:4px 0 14px;border-bottom:2px solid #2563eb;margin-bottom:8px}
      .k{margin:0;font-size:8.5pt;letter-spacing:.04em;color:#5b6577}
      h1{margin:4px 0 2px;font-size:20pt;line-height:1.2;color:#0f172a}
      .m{margin:0;color:#5b6577;font-size:9.5pt}
      h4{font-size:12pt;margin:18px 0 2px;color:#0f172a;break-after:avoid}
      p{margin:4px 0}
      .ai-code{break-inside:avoid;margin:6px 0 4px}
      pre{margin:0;padding:10px 12px;background:#f3f5f9;border-left:3px solid #2563eb;border-radius:4px;white-space:pre-wrap;overflow-wrap:anywhere;font:10pt/1.5 Consolas,"Cascadia Mono",monospace;color:#1c2230}
      code{font-family:Consolas,"Cascadia Mono",monospace}
      ul,ol{margin:4px 0;padding-left:20px}
      a{color:#2563eb}
      footer{margin-top:22px;padding-top:8px;border-top:1px solid #d8dde6;color:#8a93a3;font-size:8.5pt}
    </style></head><body><header><p class="k">NEXCODE · NEX IA</p><h1>${escHtml(meta.title)}</h1><p class="m">${escHtml(meta.sub)}</p></header><main>${body}</main><footer>${escHtml(meta.foot || '')}</footer></body></html>`;
  }

  let A = null; // API do app (passada no init)
  const state = { display: [], messages: [], busy: false, streamId: null, status: null, usage: { input: 0, output: 0 }, pendingApprovals: new Map() };
  const listeners = new Map();
  let streamSeq = 0;

  function init(api) {
    A = api;
    A.nex.ai.onEvent((payload) => listeners.get(payload.id)?.(payload));
    refreshStatus();
  }
  async function refreshStatus() { try { state.status = await A.nex.ai.status(); } catch { state.status = { hasKey: false }; } render(); }
  const t = (k, p) => A.t(k, p);

  /* provedores: Claude e outras IAs (a lista e o estado vêm do processo principal) */
  const CLAUDE_NAMES = { 'claude-sonnet-5-5': 'Sonnet 5.5', 'claude-opus-5-5': 'Opus 5.5', 'claude-haiku-5-5': 'Haiku 5.5', 'claude-fable-5-2': 'Fable 5.2' };
  function providers() {
    const st = state.status || {};
    return st.providers || [{ id: 'anthropic', name: 'Claude (Anthropic)', configured: !!st.hasKey, hint: st.hint || '', models: st.models || Object.keys(CLAUDE_NAMES), keyUrl: 'https://platform.claude.com/settings/keys', placeholder: 'sk-ant-…' }];
  }
  function active() {
    const S = A.settings(), list = providers().filter((p) => p.configured);
    const prov = list.find((p) => p.id === (S.aiProvider || 'anthropic')) || list[0] || null;
    if (!prov) return { prov: null, model: '' };
    const want = prov.id === 'anthropic' ? (S.aiModel || 'claude-sonnet-5-5') : (S.aiModels || {})[prov.id];
    return { prov, model: prov.models.includes(want) ? want : prov.models[0] || '' };
  }
  const modelName = (pid, m) => (pid === 'anthropic' ? CLAUDE_NAMES[m] || m : m);
  function choose(pid, model) {
    const S = A.settings();
    A.setSetting('aiProvider', pid);
    if (pid === 'anthropic') A.setSetting('aiModel', model);
    else A.setSetting('aiModels', { ...(S.aiModels || {}), [pid]: model });
  }

  function systemPrompt() {
    const P = A.project();
    const lang = A.settings().lang || 'pt';
    const langName = { pt: 'português do Brasil', en: 'English', es: 'español' }[lang] || 'português do Brasil';
    const ctx = A.editorContext();
    const files = P ? P.files.filter((f) => !f.dir).map((f) => f.p) : [];
    const listed = files.slice(0, 300).join('\n');
    return [
      `Você é a NEX IA, a assistente de programação integrada ao NEXCODE, um editor de código (estilo VS Code) para Windows. Responda em ${langName}, a não ser que a pessoa escreva em outro idioma.`,
      'Seja direta e prática: explique em linguagem simples, mostre o código necessário e evite textos longos. Quem usa o NEXCODE muitas vezes está aprendendo.',
      'Use as ferramentas para conhecer o projeto antes de responder sobre ele: leia os arquivos (read_file) antes de alterar e nunca invente caminhos. Para alterar código use edit_file com o trecho exato; para arquivos novos use write_file. Toda alteração e todo comando passam pela aprovação da pessoa; se ela recusar, pergunte o que prefere.',
      'Não rode comandos destrutivos (apagar pastas, git reset --hard, formatar disco) e não peça senhas ou chaves.',
      P ? `Projeto aberto: "${P.name}" em ${P.root}. Linguagens: ${(P.config?.linguagens || []).join(', ') || 'não informado'}${P.isDjango ? ' (projeto Django: use manage.py; o painel do Django do NEXCODE roda migrações e cria apps)' : ''}. Sistema: ${A.platform()}.` : 'Nenhum projeto está aberto no momento.',
      P ? `Arquivos do projeto (${files.length}${files.length > 300 ? ', mostrando 300' : ''}):\n${listed}` : '',
      ctx?.file ? `Arquivo aberto no editor: ${ctx.file} (linha do cursor: ${ctx.line}).` : ''
    ].filter(Boolean).join('\n\n');
  }

  async function runTool(block, part) {
    const P = A.project();
    const input = block.input || {};
    const need = (cond, msg) => { if (!cond) throw new Error(msg); };
    try {
      need(P || block.name === 'get_problems', 'Nenhum projeto aberto.');
      if (block.name === 'list_files') {
        const base = String(input.path || '').replace(/^\.?\/*/, '').replace(/\/$/, '');
        const items = P.files.filter((f) => !base || f.p === base || f.p.startsWith(base + '/')).slice(0, 500).map((f) => f.p + (f.dir ? '/' : ''));
        part.summary = t('ai.tool.list', { p: base || '/' });
        return items.length ? items.join('\n') : 'Nenhum arquivo encontrado.';
      }
      if (block.name === 'read_file') {
        const rel = A.cleanPath(input.path); need(rel, 'Caminho inválido.');
        const text = await A.readText(rel);
        const lines = text.split(/\r?\n/);
        const from = Math.max(1, input.start_line || 1), to = Math.min(lines.length, input.end_line || Math.min(lines.length, from + 1499));
        part.summary = t('ai.tool.read', { p: rel }) + (input.start_line || input.end_line || lines.length > 1500 ? ` (${from}–${to})` : '');
        const body = lines.slice(from - 1, to).join('\n');
        return `${rel} — linhas ${from} a ${to} de ${lines.length}\n${body}`;
      }
      if (block.name === 'search') {
        need(String(input.query || '').length >= 2, 'Busca muito curta.');
        const res = await A.search(String(input.query));
        part.summary = t('ai.tool.search', { q: input.query, n: res.length });
        return res.length ? res.slice(0, 80).map((r) => `${r.p}:${r.line}: ${r.text}`).join('\n') : 'Nada encontrado.';
      }
      if (block.name === 'get_problems') {
        const list = A.problems();
        part.summary = t('ai.tool.problems', { n: list.length });
        return list.length ? list.join('\n') : 'Nenhum problema no momento.';
      }
      if (block.name === 'edit_file' || block.name === 'write_file') {
        const rel = A.cleanPath(input.path); need(rel, 'Caminho inválido.');
        const exists = A.fileExists(rel);
        const before = exists ? await A.readText(rel) : '';
        let after;
        if (block.name === 'edit_file') {
          need(exists, `O arquivo ${rel} não existe. Use write_file para criar.`);
          const r = replaceOnce(before, String(input.old_text ?? ''), String(input.new_text ?? ''));
          if (r.error === 'not_found') throw new Error('old_text não foi encontrado no arquivo. Leia o arquivo de novo (read_file) e copie o trecho exato.');
          if (r.error === 'ambiguous') throw new Error('old_text aparece mais de uma vez. Inclua mais linhas ao redor para ficar único.');
          if (r.error) throw new Error(r.error);
          after = r.text;
        } else after = String(input.content ?? '');
        part.summary = t(exists ? 'ai.tool.edit' : 'ai.tool.create', { p: rel });
        part.diff = lineDiff(before.replace(/\r\n/g, '\n'), after.replace(/\r\n/g, '\n'));
        part.path = rel; part.before = before; part.after = after;
        const ok = A.settings().aiAutoApply ? true : await askApproval(part);
        if (!ok) { part.status = 'rejected'; return 'A pessoa recusou esta alteração. Pergunte o que ela prefere antes de tentar de novo.'; }
        await A.writeText(rel, after, exists);
        part.status = 'applied';
        return exists ? `Alteração aplicada em ${rel}.` : `Arquivo ${rel} criado.`;
      }
      if (block.name === 'run_command') {
        const cmd = String(input.command || '').trim(); need(cmd, 'Comando vazio.');
        part.summary = t('ai.tool.run', { c: cmd });
        part.command = cmd;
        const ok = await askApproval(part);
        if (!ok) { part.status = 'rejected'; return 'A pessoa não autorizou rodar este comando.'; }
        part.status = 'running'; render();
        const r = await A.nex.ai.run(P.root, cmd);
        part.status = r.code === 0 ? 'applied' : 'failed';
        part.output = (r.stdout + (r.stderr ? '\n' + r.stderr : '')).trim();
        A.log(`> ${cmd}\n${part.output}\n`);
        return `Código de saída: ${r.code}${r.timedOut ? ' (tempo esgotado)' : ''}\n--- saída ---\n${r.stdout || '(vazia)'}\n--- erros ---\n${r.stderr || '(nenhum)'}`;
      }
      throw new Error('Ferramenta desconhecida: ' + block.name);
    } catch (err) {
      part.status = 'failed'; part.error = A.errMsg(err);
      return { error: true, text: 'Erro: ' + A.errMsg(err) };
    }
  }

  function askApproval(part) {
    return new Promise((resolve) => { part.status = 'pending'; part.resolve = resolve; render(); });
  }

  function streamTurn(onUpdate) {
    const id = `ai${Date.now()}_${++streamSeq}`;
    state.streamId = id;
    const blocks = [];
    let stop = null;
    return new Promise((resolve, reject) => {
      const finish = (payload) => {
        listeners.delete(id); state.streamId = null;
        if (payload.error) { reject(new Error(payload.error)); return; }
        state.usage.output += state.usage.lastOut || 0; state.usage.lastOut = 0;
        resolve({ blocks: blocks.filter(Boolean).map((b) => { const c = { ...b }; delete c._json; return c; }), stop, aborted: payload.finished === false });
      };
      listeners.set(id, (payload) => {
        if (payload.done) { finish(payload); return; }
        const ev = payload.event;
        if (ev.type === 'message_start') { const u = ev.message?.usage; if (u) state.usage.input += (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0); }
        else if (ev.type === 'content_block_start') { const b = { ...ev.content_block }; if (b.type === 'tool_use') { b._json = ''; b.input = {}; } blocks[ev.index] = b; }
        else if (ev.type === 'content_block_delta') {
          const b = blocks[ev.index]; if (!b) return;
          const d = ev.delta;
          if (d.type === 'text_delta') b.text = (b.text || '') + d.text;
          else if (d.type === 'input_json_delta') b._json += d.partial_json;
          else if (d.type === 'thinking_delta') b.thinking = (b.thinking || '') + d.thinking;
          else if (d.type === 'signature_delta') b.signature = d.signature;
        } else if (ev.type === 'content_block_stop') {
          const b = blocks[ev.index];
          if (b?.type === 'tool_use') { try { b.input = b._json ? JSON.parse(b._json) : {}; } catch { b.input = {}; } delete b._json; }
        } else if (ev.type === 'message_delta') { if (ev.delta?.stop_reason) stop = ev.delta.stop_reason; if (ev.usage?.output_tokens) state.usage.lastOut = ev.usage.output_tokens; if (ev.usage?.input_tokens) state.usage.input += ev.usage.input_tokens; }
        onUpdate(blocks);
      });
      const { prov, model } = active();
      const pid = prov?.id || 'anthropic';
      // blocos de raciocínio de outra IA não têm assinatura: o Claude recusaria, então ficam de fora
      const messages = pid === 'anthropic' ? state.messages.map((m) => (m.role === 'assistant' && Array.isArray(m.content) ? { ...m, content: m.content.filter((b) => b.type !== 'thinking' || b.signature) } : m)) : state.messages;
      A.nex.ai.stream(id, {
        model,
        max_tokens: 16000,
        system: [{ type: 'text', text: systemPrompt(), cache_control: { type: 'ephemeral' } }],
        tools: TOOLS,
        messages
      }, pid).catch((err) => { if (listeners.has(id)) finish({ error: A.errMsg(err) }); });
    });
  }

  async function send(text, { context = true, display = '', prompts = null } = {}) {
    text = String(text || '').trim();
    if (!text || state.busy) return;
    if (!active().prov) { render(); return; }
    // /prompts: antes de pedir, a pessoa escolhe a IA e o tema
    const slash = text.match(/^\/prompts\b\s*([\s\S]*)$/i);
    if (slash && !prompts) { openPromptPick(slash[1]); return; }
    const ctx = context && A.settings().aiContext !== false ? A.editorContext() : null;
    let full = text;
    if (ctx?.selection) full += `\n\n[Seleção em ${ctx.file}, linhas ${ctx.selStart}–${ctx.selEnd}]\n\`\`\`\n${ctx.selection}\n\`\`\``;
    else if (ctx?.file && ctx.text != null && ctx.text.length < 60000) full += `\n\n[Arquivo aberto: ${ctx.file} — cursor na linha ${ctx.line}]\n\`\`\`\n${ctx.text}\n\`\`\``;
    const startLen = state.messages.length;
    state.display.push({ role: 'user', text: display || text, ctxLabel: ctx?.selection ? t('ai.ctxSel', { f: ctx.file }) : ctx?.file ? ctx.file : '' });
    state.messages.push({ role: 'user', content: [{ type: 'text', text: full }] });
    const reply = { role: 'assistant', parts: [], live: true, prompts };
    state.display.push(reply);
    state.busy = true; state.stopRequested = false; render(true);
    try {
      for (let turn = 0; turn < 30; turn++) {
        const base = reply.parts.length;
        const res = await streamTurn((blocks) => {
          reply.parts.length = base;
          for (const b of blocks) if (b) reply.parts.push(b.type === 'text' ? { type: 'text', text: b.text || '' } : b.type === 'thinking' ? { type: 'thinking' } : b.type === 'tool_use' ? { type: 'tool', name: b.name, status: 'preparing', summary: t('ai.tool.preparing', { n: b.name }) } : { type: 'other' });
          render(true);
        });
        if (res.aborted) { reply.parts.push({ type: 'note', text: t('ai.stopped') }); state.messages.length = startLen; break; }
        state.messages.push({ role: 'assistant', content: res.blocks });
        reply.parts.length = base;
        const toolParts = new Map();
        for (const b of res.blocks) {
          if (b.type === 'text' && b.text) reply.parts.push({ type: 'text', text: b.text });
          else if (b.type === 'tool_use') { const p = { type: 'tool', name: b.name, status: 'running', summary: t('ai.tool.preparing', { n: b.name }) }; reply.parts.push(p); toolParts.set(b.id, p); }
        }
        render(true);
        if (res.stop !== 'tool_use') {
          if (res.stop === 'max_tokens') reply.parts.push({ type: 'note', text: t('ai.maxTokens') });
          if (res.stop === 'refusal') reply.parts.push({ type: 'note', text: t('ai.refusal') });
          break;
        }
        const results = [];
        for (const b of res.blocks.filter((x) => x.type === 'tool_use')) {
          const part = toolParts.get(b.id);
          part.status = 'running'; render(true);
          const out = await runTool(b, part);
          if (part.status === 'running') part.status = 'done';
          const isErr = typeof out === 'object' && out?.error;
          results.push({ type: 'tool_result', tool_use_id: b.id, content: isErr ? out.text : String(out), ...(isErr ? { is_error: true } : {}) });
          render(true);
        }
        state.messages.push({ role: 'user', content: results });
        if (state.stopRequested) { reply.parts.push({ type: 'note', text: t('ai.stopped') }); state.messages.length = startLen; break; }
      }
    } catch (err) {
      reply.parts.push({ type: 'error', text: friendlyError(err) });
      // a troca que deu erro sai do histórico enviado à API (continua visível na tela) para a conversa poder seguir
      state.messages.length = startLen;
    }
    reply.live = false; state.busy = false; render(true);
  }
  function friendlyError(err) {
    const m = A.errMsg(err);
    const code = m.split(':')[0];
    const map = { NEXIA_NO_KEY: 'ai.err.noKey', NEXIA_KEY_REJECTED: 'ai.err.key', NEXIA_RATE: 'ai.err.rate', NEXIA_OVERLOADED: 'ai.err.overloaded', NEXIA_CREDIT: 'ai.err.credit', NEXIA_BAD_KEY: 'ai.err.badKey', NEXIA_OFFLINE_LOCAL: 'ai.err.ollama', NEXIA_NO_MODELS_LOCAL: 'ai.err.ollamaModels', NEXIA_NO_MODELS: 'ai.err.noModels', NEXIA_BAD_URL: 'ai.err.badUrl', NEXIA_MODEL: 'ai.err.model', NEXIA_NO_TOOLS: 'ai.err.noTools' };
    if (map[code]) return t(map[code]);
    if (/fetch failed|ENOTFOUND|ECONNRESET|network/i.test(m)) return t('ai.err.network');
    return m;
  }
  function stop() {
    state.stopRequested = true;
    if (state.streamId) A.nex.ai.abort(state.streamId);
    for (const item of state.display) for (const p of item.parts || []) if (p.status === 'pending') { p.resolve?.(false); }
  }
  function newChat() { if (state.busy) stop(); state.display = []; state.messages = []; state.usage = { input: 0, output: 0 }; state.pick = null; render(); }
  const aiName = (id) => PROMPT_AIS.find((x) => x.id === id)?.n || id;
  function openPromptPick(detail = '') {
    state.pick = { ai: state.lastPick?.ai || '', theme: state.lastPick?.theme || '', detail: String(detail || '').trim() };
    render(true);
    setTimeout(() => A.container()?.querySelector('.aiq [data-aiq-ai]')?.focus(), 30);
  }
  function goPrompts() {
    const pk = state.pick; if (!pk) return;
    pk.detail = A.container()?.querySelector('#aiqDetail')?.value.trim() ?? pk.detail;
    if (!pk.ai || !pk.theme) { pk.warn = true; render(true); return; }
    const theme = t('aiq.th.' + pk.theme), lang = A.settings().lang || 'pt';
    state.lastPick = { ai: pk.ai, theme: pk.theme };
    state.pick = null;
    send(promptsRequest(pk.ai, theme, pk.detail, lang), { context: false, display: `/prompts · ${aiName(pk.ai)} · ${theme}${pk.detail ? ' · ' + pk.detail : ''}`, prompts: { ai: pk.ai, theme: pk.theme, detail: pk.detail } });
  }
  function promptsMeta(item) {
    const pr = item.prompts, lang = A.settings().lang || 'pt';
    const loc = lang === 'en' ? 'en' : lang === 'es' ? 'es' : 'pt-BR';
    const title = t('aiq.docTitle', { a: aiName(pr.ai), t: t('aiq.th.' + pr.theme) });
    const sub = [pr.detail, new Date().toLocaleDateString(loc, { day: '2-digit', month: 'long', year: 'numeric' })].filter(Boolean).join(' · ');
    const slug = (x) => String(x).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return { title, sub, lang: loc, foot: t('aiq.foot'), name: `prompts-${slug(aiName(pr.ai))}-${slug(t('aiq.th.' + pr.theme))}` };
  }
  async function downloadPrompts(idx, kind) {
    const item = state.display[idx]; if (!item?.prompts) return;
    const text = item.parts.filter((p) => p.type === 'text').map((p) => p.text).join('\n\n');
    const meta = promptsMeta(item);
    try {
      const file = kind === 'pdf' ? await A.nex.exportFile.pdf(promptsHtml(text, meta), meta.name) : await A.nex.exportFile.txt(promptsTxt(text, meta), meta.name);
      if (file) A.toast(t('aiq.saved', { f: file.split(/[\\/]/).pop() }), 'ok');
    } catch (err) { A.toast(A.errMsg(err), 'err'); }
  }
  function drawPick() {
    const pk = state.pick; if (!pk) return '';
    const chips = (list, attr, cur) => list.map(([id, label]) => `<button type="button" class="aiq-chip" ${attr}="${escHtml(id)}" aria-pressed="${cur === id}">${escHtml(label)}</button>`).join('');
    const groups = [['chat', 'aiq.k.chat'], ['img', 'aiq.k.img'], ['video', 'aiq.k.video'], ['music', 'aiq.k.music']];
    return `<div class="aiq" role="group" aria-label="/prompts">
      <div class="aiq-head"><b>/prompts</b><span>${escHtml(t('aiq.intro'))}</span></div>
      <div class="aiq-lab">${escHtml(t('aiq.which'))}</div>
      ${groups.map(([k, lk]) => `<div class="aiq-sub">${escHtml(t(lk))}</div><div class="aiq-chips">${chips(PROMPT_AIS.filter((x) => x.k === k).map((x) => [x.id, x.n]), 'data-aiq-ai', pk.ai)}</div>`).join('')}
      <div class="aiq-lab">${escHtml(t('aiq.theme'))}</div>
      <div class="aiq-chips">${chips(PROMPT_THEMES.map((id) => [id, t('aiq.th.' + id)]), 'data-aiq-theme', pk.theme)}</div>
      <input class="t" id="aiqDetail" maxlength="300" value="${escHtml(pk.detail)}" placeholder="${escHtml(t('aiq.detail'))}">
      ${pk.warn && (!pk.ai || !pk.theme) ? `<div class="aiq-warn">${escHtml(t(!pk.ai ? 'aiq.needAi' : 'aiq.needTheme'))}</div>` : ''}
      <div class="dj-row"><button class="btn sm pri" data-ai="aiqGo">${escHtml(t('aiq.go'))}</button><button class="btn sm" data-ai="aiqCancel">${escHtml(t('aiq.cancel'))}</button></div>
    </div>`;
  }

  /* ---------- desenho ---------- */
  let renderQueued = false;
  function render(keepScroll) {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(() => { renderQueued = false; draw(keepScroll); });
  }
  function draw() {
    const box = A.container(); if (!box) return;
    const st = state.status;
    const atBottom = (() => { const l = box.querySelector('.ai-log'); return !l || l.scrollHeight - l.scrollTop - l.clientHeight < 60; })();
    const prevInput = box.querySelector('#aiInput')?.value ?? '';
    const prevDetail = box.querySelector('#aiqDetail')?.value; if (state.pick && prevDetail != null) state.pick.detail = prevDetail;
    const focused = document.activeElement?.id === 'aiInput';
    if (!st) { box.innerHTML = `<div class="ai"><div class="dj-muted">${escHtml(t('scm.loading'))}</div></div>`; return; }
    const S = A.settings();
    const cur = active();
    const configuredList = providers().filter((p) => p.configured);
    const header = `<header class="ai-head"><h2><span class="ai-star">✦</span> NEX IA</h2>
      ${cur.prov ? `<select id="aiModel" title="${escHtml(t('ai.model'))}">${configuredList.map((p) => `<optgroup label="${escHtml(p.name)}">${p.models.map((m) => `<option value="${escHtml(p.id + '|' + m)}"${cur.prov.id === p.id && cur.model === m ? ' selected' : ''}>${escHtml(modelName(p.id, m))}</option>`).join('')}</optgroup>`).join('')}</select>
      <button class="ib" data-ai="new" title="${escHtml(t('ai.newChat'))}">＋</button><button class="ib" data-ai="settings" title="${escHtml(t('ai.settings'))}">⚙</button>` : ''}</header>`;
    if (!cur.prov || state.showSettings) {
      const openId = state.openProv ?? (cur.prov ? null : 'anthropic');
      const cards = providers().map((p) => {
        const open = openId === p.id;
        const badges = `${p.free ? `<em class="aip-badge free">${escHtml(t('ai.p.free'))}</em>` : ''}${p.local ? `<em class="aip-badge local">${escHtml(t('ai.p.local'))}</em>` : ''}`;
        const stateTxt = p.configured ? `<span class="aip-ok">● ${escHtml(p.hint ? t('ai.p.connectedKey', { h: p.hint }) : t('ai.p.connected'))} · ${escHtml(t('ai.p.models', { n: p.models.length }))}</span>` : `<span class="aip-off">${escHtml(t('ai.p.notConnected'))}</span>`;
        let body = '';
        if (open) {
          body = `<div class="aip-body"><p>${escHtml(t('ai.p.help.' + p.id))}</p>
            ${p.keyUrl ? `<p><a data-href="${escHtml(p.keyUrl)}">${escHtml(p.noKey ? t('ai.p.download') : t('ai.p.getKey'))} ↗</a></p>` : ''}
            ${p.editUrl ? `<label class="aip-lab">${escHtml(t('ai.p.url'))}<input id="aiUrl" value="${escHtml(p.base || '')}" placeholder="http://localhost:1234/v1" spellcheck="false"></label>` : ''}
            ${p.noKey ? '' : `<label class="aip-lab">${escHtml(t(p.keyOptional ? 'ai.p.keyOptional' : 'ai.p.key'))}<input id="aiKey" type="password" placeholder="${escHtml(p.configured && p.hint ? '•••• ' + p.hint : p.placeholder || '')}" autocomplete="off" spellcheck="false"></label>`}
            <div class="dj-row"><button class="btn sm pri" data-ai="saveKey" data-prov="${p.id}">${escHtml(t(p.noKey ? 'ai.p.connect' : p.configured ? 'ai.replaceKey' : 'ai.saveKey'))}</button>
            ${p.configured && p.id !== 'anthropic' ? `<button class="btn sm" data-ai="refreshModels" data-prov="${p.id}">${escHtml(t('ai.p.refresh'))}</button>` : ''}
            ${p.configured ? `<button class="btn sm" data-ai="clearKey" data-prov="${p.id}">${escHtml(t(p.noKey ? 'ai.p.disconnect' : 'ai.removeKey'))}</button>` : ''}</div>
            ${state.keyError && state.keyErrorProv === p.id ? `<div class="dj-error">${escHtml(state.keyError)}</div>` : ''}</div>`;
        }
        return `<div class="aip${open ? ' open' : ''}${p.configured ? ' on' : ''}"><button class="aip-head" data-ai-prov="${p.id}"><span class="aip-name">${escHtml(p.name)}${badges}</span>${stateTxt}</button>${body}</div>`;
      }).join('');
      box.innerHTML = `<div class="ai">${header}<div class="ai-setup">
        <p>${escHtml(t(cur.prov ? 'ai.p.intro2' : 'ai.p.intro'))}</p>
        <div class="aip-list">${cards}</div>
        <div class="ai-note">${escHtml(t(st.encrypted ? 'ai.keySafe' : 'ai.keyPlain'))} ${escHtml(t('ai.p.cost'))}</div>
        ${cur.prov ? `<label class="ai-check"><input type="checkbox" id="aiAuto"${S.aiAutoApply ? ' checked' : ''}> ${escHtml(t('ai.autoApply'))}</label>
        <label class="ai-check"><input type="checkbox" id="aiCtx"${S.aiContext !== false ? ' checked' : ''}> ${escHtml(t('ai.sendContext'))}</label>
        <div class="dj-row"><button class="btn sm" data-ai="back">${escHtml(t('ai.back'))}</button></div>` : ''}
      </div></div>`;
      return;
    }
    const items = state.display.map((item, idx) => item.role === 'user'
      ? `<div class="ai-msg user"><div class="ai-bubble">${escHtml(item.text).replace(/\n/g, '<br>')}</div>${item.ctxLabel ? `<div class="ai-ctx">📎 ${escHtml(item.ctxLabel)}</div>` : ''}</div>`
      : `<div class="ai-msg bot${item.prompts ? ' aiq-res' : ''}">${item.parts.map((p, pi) => drawPart(p, idx, pi)).join('') || (item.live ? `<div class="ai-thinking">${escHtml(t('ai.thinking'))}</div>` : '')}${item.live && item.parts.length && !item.parts.some((p) => p.status === 'pending') ? '<span class="ai-cursor"></span>' : ''}${item.prompts && !item.live && item.parts.some((p) => p.type === 'text' && p.text.trim()) ? `<div class="aiq-dl"><span>${escHtml(t('aiq.download'))}</span><button class="btn sm" data-aiq-dl="pdf" data-i="${idx}">PDF</button><button class="btn sm" data-aiq-dl="txt" data-i="${idx}">TXT</button></div>` : ''}</div>`).join('') + drawPick();
    const ctx = A.editorContext();
    box.innerHTML = `<div class="ai">${header}
      <div class="ai-log">${items || `<div class="ai-empty"><div class="ai-star big">✦</div><p>${escHtml(t('ai.hello'))}</p><div class="ai-suggest">${['ai.s1', 'ai.s2', 'ai.s3', 'ai.s4'].map((k) => `<button data-ai-suggest="${escHtml(t(k))}">${escHtml(t(k))}</button>`).join('')}</div></div>`}</div>
      <div class="ai-compose">${ctx?.file && S.aiContext !== false ? `<div class="ai-ctxline">📎 ${escHtml(ctx.selection ? t('ai.ctxSel', { f: ctx.file }) : ctx.file)}</div>` : ''}
        <div class="ai-slash" hidden><button type="button" data-ai="slashPrompts"><b>/prompts</b><span>${escHtml(t('aiq.hint'))}</span></button></div>
        <textarea id="aiInput" rows="3" placeholder="${escHtml(t('ai.placeholder'))}">${escHtml(prevInput)}</textarea>
        <div class="ai-actions"><span class="ai-usage">${state.usage.input ? escHtml(t('ai.usage', { i: fmt(state.usage.input), o: fmt(state.usage.output) })) : ''}</span>${state.busy ? `<button class="btn sm" data-ai="stop">■ ${escHtml(t('ai.stop'))}</button>` : `<button class="btn sm pri" data-ai="send">${escHtml(t('ai.send'))}</button>`}</div></div>
    </div>`;
    const log = box.querySelector('.ai-log');
    if (atBottom) log.scrollTop = log.scrollHeight;
    if (focused) { const input = box.querySelector('#aiInput'); input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
  }
  const fmt = (n) => (n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1) + 'k' : String(n));
  function drawPart(p, idx, pi) {
    if (p.type === 'text') return `<div class="ai-text">${markdown(p.text)}</div>`;
    if (p.type === 'thinking') return `<div class="ai-thinking">${escHtml(t('ai.thinking'))}</div>`;
    if (p.type === 'note') return `<div class="ai-note">${escHtml(p.text)}</div>`;
    if (p.type === 'error') return `<div class="dj-error">${escHtml(p.text)}</div>`;
    if (p.type !== 'tool') return '';
    const icon = { list_files: '📁', read_file: '📄', search: '🔎', get_problems: '⚠', edit_file: '✎', write_file: '✚', run_command: '▶' }[p.name] || '•';
    const stateLabel = p.status === 'rejected' ? ` · ${t('ai.rejected')}` : p.status === 'failed' ? ` · ${t('ai.failed')}` : p.status === 'applied' && p.path ? ` · ${t('ai.applied')}` : '';
    let html = `<div class="ai-tool ${p.status}"><span>${icon}</span><span class="ai-tool-sum">${escHtml(p.summary)}${escHtml(stateLabel)}</span>${p.path && p.status !== 'pending' ? `<button class="ai-link" data-ai-open="${escHtml(p.path)}" data-line="${p.diff?.firstLine || 1}">${escHtml(t('ai.open'))}</button>` : ''}</div>`;
    if (p.error) html += `<div class="ai-tool-err">${escHtml(p.error)}</div>`;
    if (p.diff && (p.status === 'pending' || p.status === 'applied')) {
      const shown = p.diff.ops.slice(0, 60);
      html += `<div class="ai-diff"><div class="ai-diff-head">${escHtml(p.path)} <span class="add">+${p.diff.added}</span> <span class="del">−${p.diff.removed}</span></div><pre>${shown.map((o) => `<span class="d${o.t === '+' ? 'a' : o.t === '-' ? 'r' : 'c'}">${o.t} ${escHtml(o.s) || ' '}</span>`).join('')}${p.diff.ops.length > 60 ? `<span class="dc">… ${escHtml(t('ai.moreLines', { n: p.diff.ops.length - 60 }))}</span>` : ''}</pre></div>`;
    }
    if (p.command && p.status !== 'pending' && p.output) html += `<pre class="ai-out">${escHtml(p.output.slice(-3000))}</pre>`;
    if (p.status === 'pending') {
      html += `<div class="ai-approve">${p.command ? `<code>${escHtml(p.command)}</code>` : ''}<div class="dj-row"><button class="btn sm pri" data-ai-yes="${idx}:${pi}">${escHtml(t(p.command ? 'ai.runIt' : 'ai.apply'))}</button><button class="btn sm" data-ai-no="${idx}:${pi}">${escHtml(t('ai.reject'))}</button>${p.diff ? `<button class="btn sm" data-ai-side="${idx}:${pi}">${escHtml(t('ai.sideBySide'))}</button>` : ''}</div></div>`;
    }
    return html;
  }
  function partAt(ref) { const [i, j] = ref.split(':').map(Number); return state.display[i]?.parts?.[j]; }

  async function onClick(event) {
    const el = event.target;
    const href = el.closest('[data-href]');
    if (href) { A.openUrl(href.dataset.href); return; }
    const yes = el.closest('[data-ai-yes]'), no = el.closest('[data-ai-no]'), side = el.closest('[data-ai-side]');
    if (yes || no) { const p = partAt((yes || no).dataset[yes ? 'aiYes' : 'aiNo']); if (p?.resolve) { const r = p.resolve; p.resolve = null; p.status = yes ? 'running' : 'rejected'; r(!!yes); render(); } return; }
    if (side) { const p = partAt(side.dataset.aiSide); if (p) A.showDiff(p.path, p.before, p.after); return; }
    const open = el.closest('[data-ai-open]'); if (open) { A.openFile(open.dataset.aiOpen, +open.dataset.line || 1); return; }
    const sug = el.closest('[data-ai-suggest]'); if (sug) { send(sug.dataset.aiSuggest); return; }
    const code = el.closest('.ai-code');
    if (code && el.closest('[data-ai-copy]')) { A.copy(code.querySelector('code').textContent); A.toast(t('ai.copied'), 'ok'); return; }
    if (code && el.closest('[data-ai-insert]')) { A.insert(code.querySelector('code').textContent); return; }
    const provBtn = el.closest('[data-ai-prov]'); if (provBtn) { state.openProv = state.openProv === provBtn.dataset.aiProv ? '' : provBtn.dataset.aiProv; state.keyError = ''; render(); return; }
    const qa = el.closest('[data-aiq-ai]'), qt = el.closest('[data-aiq-theme]'), dl = el.closest('[data-aiq-dl]');
    if ((qa || qt) && state.pick) {
      state.pick.detail = A.container().querySelector('#aiqDetail')?.value ?? state.pick.detail;
      if (qa) state.pick.ai = qa.dataset.aiqAi; else state.pick.theme = qt.dataset.aiqTheme;
      render(true);
      const sel = qa ? `[data-aiq-ai="${qa.dataset.aiqAi}"]` : `[data-aiq-theme="${qt.dataset.aiqTheme}"]`;
      requestAnimationFrame(() => requestAnimationFrame(() => A.container()?.querySelector('.aiq ' + sel)?.focus()));
      return;
    }
    if (dl) { downloadPrompts(+dl.dataset.i, dl.dataset.aiqDl); return; }
    const a = el.closest('[data-ai]')?.dataset.ai; if (!a) return;
    const box = A.container();
    if (a === 'aiqGo') { goPrompts(); return; }
    if (a === 'aiqCancel') { state.pick = null; render(true); box.querySelector('#aiInput')?.focus(); return; }
    if (a === 'slashPrompts') { const i = box.querySelector('#aiInput'); i.value = ''; box.querySelector('.ai-slash').hidden = true; openPromptPick(); return; }
    if (a === 'send') { const input = box.querySelector('#aiInput'); const v = input.value; input.value = ''; send(v); }
    else if (a === 'stop') stop();
    else if (a === 'new') newChat();
    else if (a === 'settings') { state.showSettings = true; state.keyError = ''; render(); }
    else if (a === 'back') { state.showSettings = false; render(); }
    else if (a === 'saveKey' || a === 'refreshModels') {
      const pid = el.closest('[data-prov]').dataset.prov;
      const key = box.querySelector('#aiKey')?.value || '', url = box.querySelector('#aiUrl')?.value || '';
      state.keyError = ''; el.disabled = true; el.textContent = t('ai.p.checking');
      try {
        state.status = a === 'saveKey' ? await A.nex.ai.setKey(pid, key, url) : await A.nex.ai.models(pid);
        const p = providers().find((x) => x.id === pid);
        if (a === 'saveKey') { choose(pid, active().prov?.id === pid ? active().model : (pid === 'anthropic' ? 'claude-sonnet-5-5' : p.models[0])); state.showSettings = false; state.openProv = null; }
        A.toast(t('ai.p.ready', { n: p.name, m: p.models.length }), 'ok');
      } catch (err) { state.keyError = friendlyError(err); state.keyErrorProv = pid; }
      render();
    } else if (a === 'clearKey') { const pid = el.closest('[data-prov]')?.dataset.prov || 'anthropic'; state.status = await A.nex.ai.clearKey(pid); render(); }
  }
  function onChange(event) {
    if (event.target.id === 'aiModel') { const [pid, ...m] = event.target.value.split('|'); choose(pid, m.join('|')); }
    if (event.target.id === 'aiAuto') A.setSetting('aiAutoApply', event.target.checked);
    if (event.target.id === 'aiCtx') A.setSetting('aiContext', event.target.checked);
  }
  const slashPartial = (v) => /^\/[a-z]*$/i.test(v) && '/prompts'.startsWith(v.toLowerCase()) && v.length > 1;
  function onInput(event) {
    if (event.target.id === 'aiqDetail' && state.pick) { state.pick.detail = event.target.value; return; }
    if (event.target.id !== 'aiInput') return;
    const hint = A.container()?.querySelector('.ai-slash');
    if (hint) hint.hidden = !(event.target.value === '/' || slashPartial(event.target.value));
  }
  function onKey(event) {
    if (event.target.id === 'aiqDetail' && event.key === 'Enter') { event.preventDefault(); goPrompts(); return; }
    if (event.key === 'Escape' && state.pick && event.target.closest?.('.aiq')) { state.pick = null; render(true); return; }
    if (event.target.id === 'aiInput' && event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      const v = event.target.value; event.target.value = '';
      const hint = A.container()?.querySelector('.ai-slash'); if (hint) hint.hidden = true;
      // "/pro" + Enter também abre o /prompts
      if (slashPartial(v.trim()) || v.trim() === '/') { if (!active().prov) { render(); return; } openPromptPick(); return; }
      send(v);
    }
    if (event.target.id === 'aiKey' && event.key === 'Enter') A.container().querySelector('[data-ai="saveKey"]').click();
  }

  const api = { init, send, stop, newChat, render, refreshStatus, onClick, onChange, onKey, onInput, promptsRequest, promptsTxt, promptsHtml, PROMPT_AIS, PROMPT_THEMES, isBusy: () => state.busy, hasKey: () => !!active().prov, activeProvider: () => active(), markdown, lineDiff, replaceOnce, TOOLS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NexAI = api;
})(typeof window !== 'undefined' ? window : globalThis);
