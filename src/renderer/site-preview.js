/* Visualização do site: dispositivos e "inspecionar" (elemento clicado no site → linha do código).
   Funções puras, usadas pelo app (window.NexSitePreview) e pelos testes (require). */
(function (root) {
  const DEVICES = [
    { id: 'desktop', w: 1366, h: 768 },
    { id: 'tablet', w: 820, h: 1180 },
    { id: 'phone', w: 390, h: 844 }
  ];
  const TEMPLATE_EXT = /\.(html?|djhtml|jinja2?|j2|njk|hbs|vue|svelte|php|erb|ejs|jsx|tsx|astro)$/i;
  const STYLE_EXT = /\.(css|scss|sass|less)$/i;
  const escapeRe = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  /* tamanho e escala de cada aparelho para caber no espaço disponível, lado a lado */
  function layout(devices, width, height, gap = 24, labelH = 26) {
    if (!devices.length || width <= 0 || height <= 0) return [];
    const totalW = devices.reduce((sum, d) => sum + d.w, 0);
    const scale = Math.min(1, (height - labelH) / Math.max(...devices.map((d) => d.h)), (width - gap * (devices.length + 1)) / totalW);
    return devices.map((d) => ({ ...d, scale: Math.max(0.05, scale), boxW: Math.round(d.w * scale), boxH: Math.round(d.h * scale) }));
  }

  /* acha a linha do elemento nos templates (HTML, templates do Django, JSX...) */
  function findMarkup(pick, files) {
    const tag = pick.tag;
    const text = (pick.text || '').trim();
    const textRe = text.length >= 3 ? new RegExp(escapeRe(text.slice(0, 40)).replace(/\s+/g, '\\s+')) : null;
    let best = null;
    for (const file of files) {
      if (!TEMPLATE_EXT.test(file.p) || typeof file.text !== 'string') continue;
      const lines = file.text.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line.includes('<')) continue;
        let score = 0;
        const opensTag = new RegExp(`<${escapeRe(tag)}(?=[\\s>/])`, 'i').test(line);
        if (pick.id && new RegExp(`\\bid\\s*=\\s*["']${escapeRe(pick.id)}["']`).test(line)) score += 100;
        if (opensTag) score += 10;
        const classAttr = (line.match(/\bclass(?:Name)?\s*=\s*["']([^"']*)["']/) || [])[1];
        if (classAttr && pick.classes?.length) {
          const have = classAttr.split(/\s+/);
          const hits = pick.classes.filter((c) => have.includes(c)).length;
          score += hits * 12;
          if (hits === pick.classes.length && have.length === pick.classes.length) score += 6;
        }
        const near = lines.slice(i, i + 3).join(' ');
        if (textRe && textRe.test(near)) score += opensTag ? 25 : 8;
        for (const key of ['href', 'src', 'name', 'placeholder', 'type']) {
          const value = pick.attrs?.[key];
          if (value && value.length > 1 && line.includes(`${key}="${value}"`)) score += key === 'type' ? 4 : 14;
        }
        if (!opensTag && score < 100) score = Math.min(score, 9);
        if (score > 0 && (!best || score > best.score)) best = { p: file.p, line: i + 1, score };
      }
    }
    return best && best.score >= 10 ? best : null;
  }

  /* regras de CSS que usam o id ou as classes do elemento (ou dos pais próximos, se o elemento não tiver) */
  function findStyles(pick, files, limit = 6) {
    const selectors = [];
    if (pick.id) selectors.push('#' + pick.id);
    for (const c of pick.classes || []) selectors.push('.' + c);
    if (!selectors.length) for (const parent of pick.parents || []) { if (parent.id) selectors.push('#' + parent.id); for (const c of parent.classes || []) selectors.push('.' + c); if (selectors.length) break; }
    const out = [];
    for (const sel of selectors) {
      const re = new RegExp(`${escapeRe(sel)}(?![\\w-])`);
      for (const file of files) {
        if (!STYLE_EXT.test(file.p) || typeof file.text !== 'string') continue;
        const lines = file.text.split(/\r?\n/);
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (!re.test(line)) continue;
          // é um seletor (linha que abre um bloco, ou continua uma lista de seletores)
          if (!/\{\s*(\/\*.*)?$|,\s*$|\{[^}]*\}?\s*$/.test(line) && !/^\s*[^:;{}]+\s*$/.test(line)) continue;
          if (/^\s*[\w-]+\s*:/.test(line) && !/\{/.test(line)) continue;
          out.push({ p: file.p, line: i + 1, selector: sel, text: line.trim().replace(/\s*\{.*$/, '').slice(0, 80) });
          if (out.length >= limit) return out;
        }
      }
    }
    return out;
  }

  /* descrição curta do elemento: div#topo.card.destaque */
  const describe = (pick) => `${pick.tag}${pick.id ? '#' + pick.id : ''}${(pick.classes || []).slice(0, 3).map((c) => '.' + c).join('')}`;

  const api = { DEVICES, TEMPLATE_EXT, STYLE_EXT, layout, findMarkup, findStyles, describe };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NexSitePreview = api;
})(typeof window !== 'undefined' ? window : globalThis);
