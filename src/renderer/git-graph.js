/* Gráfico do histórico do Git: para cada commit, em que coluna fica a bolinha e quais linhas ligam
   aos commits de cima e de baixo. Funções puras (window.NexGitGraph no app, require nos testes). */
(function (root) {
  /* commits: [{ hash, parents: [] }] na ordem do git log (mais novo primeiro)
     devolve: [{ col, segments: [{ x1, y1, x2, y2, lane }], width }] — y: 0 = topo da linha, 1 = meio, 2 = base */
  function layout(commits) {
    let lanes = [];
    const rows = [];
    for (const commit of commits) {
      const lanesIn = lanes.slice();
      let col = lanesIn.indexOf(commit.hash);
      if (col < 0) {
        col = lanesIn.indexOf(null);
        if (col < 0) { col = lanesIn.length; lanesIn.push(null); }
      }
      // ramos que também esperavam este commit (fusão de linhas) terminam aqui
      const merging = [];
      lanesIn.forEach((hash, i) => { if (hash === commit.hash && i !== col) merging.push(i); });
      const lanesOut = lanesIn.slice();
      for (const i of merging) lanesOut[i] = null;
      const parents = commit.parents || [];
      lanesOut[col] = parents[0] ?? null;
      for (const parent of parents.slice(1)) {
        if (lanesOut.includes(parent)) continue;
        const free = lanesOut.indexOf(null);
        if (free >= 0 && free !== col) lanesOut[free] = parent; else lanesOut.push(parent);
      }
      while (lanesOut.length && lanesOut[lanesOut.length - 1] === null) lanesOut.pop();

      const segments = [];
      lanesIn.forEach((hash, i) => {
        if (!hash) return;
        if (hash === commit.hash) { segments.push({ x1: i, y1: 0, x2: col, y2: 1, lane: i }); return; }
        const j = lanesOut.indexOf(hash);
        if (j >= 0) segments.push({ x1: i, y1: 0, x2: j, y2: 2, lane: j });
      });
      parents.forEach((parent, k) => {
        const j = lanesOut.indexOf(parent);
        if (j >= 0) segments.push({ x1: col, y1: 1, x2: j, y2: 2, lane: k === 0 ? col : j });
      });
      rows.push({ col, segments, width: Math.max(lanesIn.length, lanesOut.length, col + 1) });
      lanes = lanesOut;
    }
    return rows;
  }

  /* refs do %D do git: "HEAD -> main, origin/main, tag: v1" */
  function parseRefs(text) {
    return String(text || '').split(',').map((s) => s.trim()).filter(Boolean).map((ref) => {
      if (ref.startsWith('HEAD -> ')) return { name: ref.slice(8), kind: 'head' };
      if (ref === 'HEAD') return { name: 'HEAD', kind: 'head' };
      if (ref.startsWith('tag: ')) return { name: ref.slice(5), kind: 'tag' };
      if (ref.includes('/')) return { name: ref, kind: 'remote' };
      return { name: ref, kind: 'branch' };
    });
  }

  /* blocos de conflito num arquivo: <<<<<<< / ======= / >>>>>>> (linhas começando em 1) */
  function conflicts(text) {
    const lines = String(text).split(/\r?\n/);
    const out = [];
    for (let i = 0; i < lines.length; i++) {
      if (!/^<{7}(\s|$)/.test(lines[i])) continue;
      const start = i;
      let base = -1, mid = -1, end = -1;
      for (let j = i + 1; j < lines.length; j++) {
        if (/^\|{7}(\s|$)/.test(lines[j]) && base < 0 && mid < 0) base = j;
        else if (/^={7}$/.test(lines[j]) && mid < 0) mid = j;
        else if (/^>{7}(\s|$)/.test(lines[j]) && mid >= 0) { end = j; break; }
      }
      if (mid < 0 || end < 0) continue;
      out.push({
        start: start + 1, base: base >= 0 ? base + 1 : null, mid: mid + 1, end: end + 1,
        currentLabel: lines[start].slice(7).trim(), incomingLabel: lines[end].slice(7).trim()
      });
      i = end;
    }
    return out;
  }

  /* resolve um bloco de conflito: 'current' (o seu), 'incoming' (o que chegou) ou 'both' */
  function resolve(text, block, choice) {
    const eol = /\r\n/.test(text) ? '\r\n' : '\n';
    const lines = String(text).split(/\r?\n/);
    const currentEnd = (block.base || block.mid) - 1;
    const current = lines.slice(block.start, currentEnd);
    const incoming = lines.slice(block.mid, block.end - 1);
    const pick = choice === 'current' ? current : choice === 'incoming' ? incoming : current.concat(incoming);
    lines.splice(block.start - 1, block.end - block.start + 1, ...pick);
    return lines.join(eol);
  }

  const api = { layout, parseRefs, conflicts, resolve };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NexGitGraph = api;
})(typeof window !== 'undefined' ? window : globalThis);
