/* NEXCODE — modelos de site para clientes (pequenos negócios).
   Cada modelo gera index.html, style.css, script.js e as fotos de exemplo (img/*.svg) com o nome, as cores,
   o WhatsApp, a cidade, o Instagram, o endereço, o horário e o e-mail do cliente já preenchidos.
   As fotos de exemplo são desenhos nas cores do cliente: é só trocar pelos arquivos de verdade com o mesmo nome. */
(function (root) {
  'use strict';

  const TEMPLATES = [
    { id: 'landing', font: 'Bricolage+Grotesque:opsz,wght@12..96,400;12..96,600;12..96,800' },
    { id: 'institucional', font: 'Instrument+Sans:wght@400;500;600&family=Instrument+Serif:ital@0;1' },
    { id: 'cardapio', font: 'Young+Serif&family=Figtree:wght@400;500;600;700' },
    { id: 'agendamento', font: 'Schibsted+Grotesk:wght@400;500;600;800' },
    { id: 'portfolio', font: 'Syne:wght@500;600;700;800&family=Figtree:wght@400;500;600' },
    { id: 'catalogo', font: 'Onest:wght@400;500;600;800' },
    { id: 'painel', font: 'Geist:wght@400;500;600;700' },
    { id: 'blog', font: 'Newsreader:opsz,wght@6..72,400;6..72,500&family=Figtree:wght@400;600' },
    { id: 'evento', font: 'Archivo:wdth,wght@62..125,400..800' },
    { id: 'linkbio', font: 'Sora:wght@400;600;700' }
  ];

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const jsStr = (s) => JSON.stringify(String(s ?? '')).replace(/</g, '\\u003c');

  /* WhatsApp: só dígitos; número brasileiro sem DDI ganha o 55 */
  function whatsNumber(raw) {
    let d = String(raw || '').replace(/\D/g, '');
    if (d.length === 10 || d.length === 11) d = '55' + d;
    return d;
  }
  function whatsLink(raw, text) {
    const n = whatsNumber(raw);
    return 'https://wa.me/' + n + (text ? '?text=' + encodeURIComponent(text) : '');
  }
  function igHandle(raw) { return String(raw || '').trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/\/.*$/, ''); }
  /* telefone para mostrar: (19) 99999-0000 */
  function phoneLabel(n) {
    const d = String(n || '').replace(/^55/, '');
    if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
    if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return d;
  }

  function hex(c, fallback) { return /^#[0-9a-f]{6}$/i.test(String(c || '')) ? c.toLowerCase() : fallback; }
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const toHex = (a) => '#' + a.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
  /* mistura duas cores (t = quanto de b) */
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
  function luminance(c) {
    const v = rgb(c).map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  }
  /* cor do texto que fica legível em cima da cor do cliente */
  const onColor = (c) => (luminance(c) > 0.42 ? '#141414' : '#ffffff');
  /* versão da cor que dá para usar como texto sobre fundo claro (cores muito claras escurecem) */
  const inkOf = (c) => { let x = c; for (let i = 0; i < 8 && luminance(x) > 0.18; i++) x = mix(x, '#000000', 0.18); return x; };

  function normalize(d) {
    const name = String(d.name || 'Meu negócio').trim() || 'Meu negócio';
    const color = hex(d.color, '#1f6f5c'), accent = hex(d.accent, '#f2b134');
    const city = String(d.city || '').trim();
    return {
      name, city, whatsapp: whatsNumber(d.whatsapp), ig: igHandle(d.instagram),
      tagline: String(d.tagline || '').trim(), address: String(d.address || '').trim(), hours: String(d.hours || '').trim(), email: String(d.email || '').trim(),
      color, accent, onColor: onColor(color), onAccent: onColor(accent), colorInk: inkOf(color), accentInk: inkOf(accent),
      year: d.year || new Date().getFullYear(), initial: (name.match(/[\p{L}\p{N}]/u) || ['N'])[0].toUpperCase()
    };
  }
  const placeLabel = (v) => v.address || v.city;
  const mapsQuery = (v) => [v.address, v.city].filter(Boolean).join(', ');

  /* ---------------- ícones (traço, 24×24) ---------------- */
  const P = {
    wa: '<path fill="currentColor" stroke="none" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.5-.3Z"/>',
    ig: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2Z"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    star: '<path fill="currentColor" stroke="none" d="m12 2.8 2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9L12 2.8Z"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    bag: '<path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    truck: '<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.6-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5L20 16M20 20v-4h-4"/>',
    card: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>',
    shield: '<path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/>',
    spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>',
    bolt: '<path d="M13 3 5 13h6l-1 8 8-10h-6l1-8Z"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    user: '<circle cx="12" cy="8.5" r="3.6"/><path d="M4.5 20c1.2-3.6 4-5.4 7.5-5.4s6.3 1.8 7.5 5.4"/>',
    arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'
  };
  const icon = (n, size = 20, cls = '') => `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;

  /* ---------------- fotos de exemplo (SVG nas cores do cliente) ---------------- */
  // pequenos desenhos que dão o clima de cada ramo enquanto o cliente não manda as fotos
  const MOTIF = {
    servico: (c) => `<g fill="none" stroke="${c}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" opacity=".55"><path d="M330 360l70-70 40 40-70 70zM400 290l60-60a40 40 0 0 1 56 56l-60 60"/><circle cx="300" cy="420" r="26"/></g>`,
    predio: (c) => `<g fill="${c}" opacity=".5"><rect x="250" y="210" width="130" height="300" rx="6"/><rect x="400" y="140" width="150" height="370" rx="6"/><rect x="570" y="260" width="90" height="250" rx="6"/></g><g fill="#fff" opacity=".55">${Array.from({ length: 12 }, (_, i) => `<rect x="${425 + (i % 3) * 38}" y="${170 + Math.floor(i / 3) * 70}" width="22" height="34" rx="3"/>`).join('')}</g>`,
    prato: (c) => `<g opacity=".6"><circle cx="400" cy="330" r="150" fill="#fff" opacity=".7"/><circle cx="400" cy="330" r="110" fill="${c}" opacity=".35"/><circle cx="360" cy="300" r="34" fill="${c}" opacity=".55"/><circle cx="440" cy="350" r="28" fill="${c}" opacity=".45"/><path d="M190 200v120M210 200v120M200 320v150M610 200c-30 30-30 100 0 120v150" stroke="#fff" stroke-width="10" stroke-linecap="round" fill="none"/></g>`,
    tesoura: (c) => `<g fill="none" stroke="${c}" stroke-width="12" stroke-linecap="round" opacity=".55"><circle cx="330" cy="420" r="50"/><circle cx="470" cy="420" r="50"/><path d="M360 380 520 170M440 380 280 170"/></g>`,
    moldura: (c) => `<g opacity=".55"><path d="M170 470 330 300l110 110 70-70 120 130z" fill="${c}"/><circle cx="560" cy="210" r="44" fill="#fff" opacity=".8"/></g>`,
    roupa: (c) => `<g opacity=".55"><path d="M330 160h140l90 60-40 70-40-20v230H320V270l-40 20-40-70z" fill="${c}"/><path d="M370 160a30 30 0 0 0 60 0" fill="none" stroke="#fff" stroke-width="8"/></g>`,
    bolsa: (c) => `<g opacity=".55"><path d="M250 270h300l-30 250H280z" fill="${c}"/><path d="M330 270v-40a70 70 0 0 1 140 0v40" fill="none" stroke="${c}" stroke-width="14"/></g>`,
    sapato: (c) => `<g opacity=".55" fill="${c}"><path d="M200 420c10-60 40-120 90-150l60 60c40 30 120 40 200 50 40 5 60 30 60 60v20H200z"/><rect x="200" y="460" width="410" height="24" rx="10" fill="#fff" opacity=".7"/></g>`,
    pessoa: (c) => `<g opacity=".55" fill="${c}"><circle cx="400" cy="250" r="86"/><path d="M220 560c20-120 90-180 180-180s160 60 180 180z"/></g>`
  };
  function photoSvg(v, motif, seed = 0, label = '') {
    const a = mix(v.color, '#ffffff', 0.55 - (seed % 3) * 0.12), b = mix(v.accent, '#ffffff', 0.35 + (seed % 2) * 0.2);
    const ink = mix(v.color, '#000000', 0.15);
    const ang = [135, 160, 110, 200][seed % 4];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="g" gradientTransform="rotate(${ang - 90} .5 .5)"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
    <radialGradient id="l" cx="${0.25 + (seed % 3) * 0.25}" cy=".2" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="800" height="600" fill="url(#g)"/>
  <rect width="800" height="600" fill="url(#l)"/>
  ${(MOTIF[motif] || MOTIF.servico)(ink)}
  <text x="28" y="44" font-family="system-ui,sans-serif" font-size="19" fill="${ink}" opacity=".5">${esc(label || 'Troque por uma foto do cliente')}</text>
</svg>
`;
  }
  /* registra as fotos usadas e devolve o caminho para o HTML */
  function photos(v) {
    const files = {};
    const add = (name, motif, seed, label) => { files['img/' + name + '.svg'] = photoSvg(v, motif, seed, label); return 'img/' + name + '.svg'; };
    return { files, add };
  }

  function favicon(v) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="${v.color}"/><text x="32" y="44" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="34" fill="${v.onColor}">${esc(v.initial)}</text></svg>`;
    return 'data:image/svg+xml,' + encodeURIComponent(svg);
  }
  /* dados para o Google entender o negócio (aparece melhor nas buscas e no Maps) */
  function schema(v, type, extra = {}) {
    const data = { '@context': 'https://schema.org', '@type': type, name: v.name, ...extra };
    if (v.whatsapp) data.telephone = '+' + v.whatsapp;
    if (v.email) data.email = v.email;
    if (v.address || v.city) data.address = { '@type': 'PostalAddress', streetAddress: v.address || undefined, addressLocality: v.city || undefined, addressCountry: 'BR' };
    if (v.ig) data.sameAs = ['https://instagram.com/' + v.ig];
    if (v.hours) data.openingHours = v.hours;
    return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
  }

  function head(t, v, title, desc, type) {
    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  <meta name="theme-color" content="${v.color}">
  <!-- Como o link aparece quando é compartilhado no WhatsApp e nas redes -->
  <meta property="og:type" content="website">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:locale" content="pt_BR">
  <link rel="icon" href="${favicon(v)}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${t.font}&display=swap">
  <link rel="stylesheet" href="style.css">
  ${schema(v, type)}
</head>`;
  }

  /* variáveis do cliente: trocar aqui muda o site inteiro */
  const rootVars = (v, extra = '') => `/* Cores do cliente — troque aqui e o site inteiro acompanha */
:root {
  --cor: ${v.color};
  --sobre-cor: ${v.onColor};
  --destaque: ${v.accent};
  --sobre-destaque: ${v.onAccent};
  --cor-texto: ${v.colorInk};          /* a cor do cliente, escura o bastante para texto */
  --destaque-texto: ${v.accentInk};
  --cor-suave: ${mix(v.color, '#ffffff', 0.9)};
  --cor-media: ${mix(v.color, '#ffffff', 0.75)};
  --destaque-suave: ${mix(v.accent, '#ffffff', 0.82)};
  --cor-funda: ${mix(v.color, '#000000', 0.45)};
${extra}}
`;

  const baseCss = `*,*::before,*::after{box-sizing:border-box}
[hidden]{display:none!important}
.status:empty{display:none}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%;scroll-padding-top:84px}
body{margin:0;font-size:17px;line-height:1.6;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
img,svg{display:block;max-width:100%}
main,section,.wrap>*{min-width:0}
img{height:auto}
a{color:inherit}
button,input,select,textarea{font:inherit;color:inherit}
h1,h2,h3,h4{line-height:1.12;margin:0;text-wrap:balance}
p{margin:0;text-wrap:pretty}
:focus-visible{outline:3px solid var(--destaque);outline-offset:3px;border-radius:6px}
.wrap{width:min(1160px,100% - 40px);margin-inline:auto}
.pular{position:absolute;left:12px;top:-60px;z-index:100;padding:10px 16px;border-radius:8px;background:#fff;color:#111;font-weight:600;text-decoration:none}
.pular:focus{top:12px}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:48px;padding:12px 22px;border-radius:999px;border:0;font-weight:600;text-decoration:none;cursor:pointer;transition:transform .15s,background-color .15s,box-shadow .15s;white-space:nowrap}
.btn:active{transform:translateY(1px)}
.btn-wa{background:#1fa855;color:#fff}
.btn-wa:hover{background:#178b45}
.btn-cor{background:var(--cor);color:var(--sobre-cor)}
.btn-cor:hover{background:var(--cor-funda);color:#fff}
.btn-linha{background:transparent;box-shadow:inset 0 0 0 1.5px currentColor}
.btn-linha:hover{background:rgba(127,127,127,.12)}
.wa-float{position:fixed;right:18px;bottom:18px;z-index:60;width:60px;height:60px;border-radius:50%;display:grid;place-items:center;background:#1fa855;color:#fff;box-shadow:0 10px 28px rgba(0,0,0,.28);transition:transform .2s}
.wa-float:hover{transform:scale(1.06)}
.wa-float .ic{width:30px;height:30px}
.estrelas{display:flex;gap:2px;color:#f5a524}
.estrelas .ic{width:17px;height:17px}
/* topo com menu que vira gaveta no celular */
.topo{position:sticky;top:0;z-index:50}
.topo-in{display:flex;align-items:center;gap:20px;min-height:72px}
.marca{display:flex;align-items:center;gap:10px;font-weight:700;text-decoration:none;font-size:18px;margin-right:auto}
.marca-ic{width:36px;height:36px;border-radius:10px;display:grid;place-items:center;background:var(--cor);color:var(--sobre-cor);font-weight:800;font-size:17px;flex:none}
.menu{display:flex;align-items:center;gap:26px}
.menu a{text-decoration:none;font-size:15.5px;font-weight:500;opacity:.82}
.menu a:hover{opacity:1}
.menu-btn{display:none;width:44px;height:44px;border:0;background:transparent;border-radius:10px;cursor:pointer;place-items:center}
@media (max-width:860px){
  .menu-btn{display:grid}
  .menu{position:fixed;inset:72px 0 auto 0;flex-direction:column;align-items:stretch;gap:0;padding:8px 20px 22px;background:inherit;box-shadow:0 18px 30px rgba(0,0,0,.12);transform:translateY(-12px);opacity:0;visibility:hidden;transition:.2s}
  .menu a{padding:14px 0;border-bottom:1px solid rgba(127,127,127,.18);font-size:17px}
  .menu .btn{margin-top:16px}
  .menu.aberto{transform:none;opacity:1;visibility:visible}
}
/* perguntas frequentes */
.faq details{border-bottom:1px solid rgba(127,127,127,.25)}
.faq summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:20px;padding:20px 0;font-weight:600;font-size:18px}
.faq summary::-webkit-details-marker{display:none}
.faq summary .ic{transition:transform .2s;flex:none}
.faq details[open] summary .ic{transform:rotate(45deg)}
.faq details p{padding:0 0 22px;opacity:.8;max-width:68ch}
/* mapa */
.mapa{width:100%;border:0;border-radius:16px;min-height:300px;background:var(--cor-suave)}
/* entrada da página: uma vez só, no topo */
@keyframes subir{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
.entra{animation:subir .7s cubic-bezier(.2,.7,.2,1) both}
.entra-2{animation-delay:.12s}.entra-3{animation-delay:.24s}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
`;

  const waFloat = (v, text) => (v.whatsapp ? `  <a class="wa-float" href="${whatsLink(v.whatsapp, text)}" target="_blank" rel="noopener" aria-label="Conversar no WhatsApp">${icon('wa', 30)}</a>\n` : '');
  const menuBtn = () => `<button class="menu-btn" type="button" aria-label="Abrir menu" aria-expanded="false" aria-controls="menu">${icon('menu', 24)}</button>`;
  const mapFrame = (v) => mapsQuery(v) ? `<iframe class="mapa" title="Mapa de como chegar" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=${encodeURIComponent(mapsQuery(v))}&amp;output=embed"></iframe>` : '';
  const stars = () => `<span class="estrelas" aria-label="5 de 5 estrelas">${icon('star').repeat(5)}</span>`;

  /* contatos usados no rodapé e na seção de contato */
  function contactList(v, cls = 'contatos') {
    const items = [];
    if (v.whatsapp) items.push(`<li>${icon('wa', 18)}<a href="${whatsLink(v.whatsapp)}" target="_blank" rel="noopener">${esc(phoneLabel(v.whatsapp))}</a></li>`);
    if (v.email) items.push(`<li>${icon('mail', 18)}<a href="mailto:${esc(v.email)}">${esc(v.email)}</a></li>`);
    if (v.ig) items.push(`<li>${icon('ig', 18)}<a href="https://instagram.com/${esc(v.ig)}" target="_blank" rel="noopener">@${esc(v.ig)}</a></li>`);
    if (placeLabel(v)) items.push(`<li>${icon('pin', 18)}<span>${esc([v.address, v.address && v.city ? v.city : (!v.address ? v.city : '')].filter(Boolean).join(' — '))}</span></li>`);
    if (v.hours) items.push(`<li>${icon('clock', 18)}<span>${esc(v.hours)}</span></li>`);
    return items.length ? `<ul class="${cls}">${items.join('')}</ul>` : '';
  }
  function footer(v, links, note = '') {
    return `  <footer class="rodape">
    <div class="wrap rodape-in">
      <div class="rodape-marca">
        <a class="marca" href="#inicio"><span class="marca-ic">${esc(v.initial)}</span>${esc(v.name)}</a>
        <p>${esc(note || (v.city ? `Atendendo ${v.city} e região.` : 'Atendimento rápido e de confiança.'))}</p>
      </div>
      <nav class="rodape-links" aria-label="Rodapé">${links.map(([href, l]) => `<a href="${href}">${esc(l)}</a>`).join('')}</nav>
      ${contactList(v, 'contatos rodape-contatos')}
    </div>
    <div class="wrap rodape-fim"><p>© <span data-ano>${v.year}</span> ${esc(v.name)}. Todos os direitos reservados.</p><a href="#inicio" class="topo-volta">${icon('arrowUp', 16)}Voltar ao topo</a></div>
  </footer>
`;
  }
  const footerCss = `.rodape{padding:64px 0 28px;font-size:15.5px}
.rodape-in{display:grid;grid-template-columns:1.3fr 1fr 1.3fr;gap:40px;padding-bottom:40px}
.rodape-marca p{margin-top:14px;opacity:.75;max-width:34ch}
.rodape-links{display:flex;flex-direction:column;gap:10px}
.rodape-links a{text-decoration:none;opacity:.8}.rodape-links a:hover{opacity:1;text-decoration:underline}
.contatos{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:12px}
.contatos li{display:flex;gap:10px;align-items:flex-start}
.contatos .ic{flex:none;margin-top:3px;opacity:.75}
.contatos a{text-decoration:none}.contatos a:hover{text-decoration:underline}
.rodape-fim{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;padding-top:22px;border-top:1px solid rgba(127,127,127,.25);font-size:14px;opacity:.75}
.topo-volta{display:inline-flex;align-items:center;gap:6px;text-decoration:none}
@media (max-width:860px){.rodape-in{grid-template-columns:1fr;gap:28px}}
`;

  /* script compartilhado: WhatsApp num lugar só, menu do celular e ano do rodapé */
  const sharedJs = (v) => `// Dados do cliente — troque aqui
const WHATSAPP = '${v.whatsapp}';
const NEGOCIO = ${jsStr(v.name)};

function abrirWhatsApp(texto) {
  const url = 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(texto);
  window.open(url, '_blank', 'noopener');
}
const real = (n) => Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// Menu do celular
const menuBtn = document.querySelector('.menu-btn'), menu = document.getElementById('menu');
if (menuBtn && menu) {
  const fechar = () => { menu.classList.remove('aberto'); menuBtn.setAttribute('aria-expanded', 'false'); };
  menuBtn.addEventListener('click', () => { const a = menu.classList.toggle('aberto'); menuBtn.setAttribute('aria-expanded', String(a)); });
  menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', fechar));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fechar(); });
}
document.querySelectorAll('[data-ano]').forEach((el) => { el.textContent = new Date().getFullYear(); });
`;
  /* aberto agora? (horários editáveis no script.js) */
  const hoursJs = `
// Horário de funcionamento: [abre, fecha] em horas, por dia da semana (0 = domingo). null = fechado.
const HORARIOS = { 0: null, 1: [9, 18], 2: [9, 18], 3: [9, 18], 4: [9, 18], 5: [9, 18], 6: [9, 13] };
function abertoAgora(d = new Date()) {
  const h = HORARIOS[d.getDay()]; if (!h) return false;
  const agora = d.getHours() + d.getMinutes() / 60;
  return agora >= h[0] && agora < h[1];
}
document.querySelectorAll('[data-status]').forEach((el) => {
  const aberto = abertoAgora();
  el.classList.add(aberto ? 'aberto' : 'fechado');
  el.textContent = aberto ? 'Aberto agora' : 'Fechado agora';
});
`;

  /* ======================= Landing page ======================= */
  function landing(t, v) {
    const ph = photos(v);
    const msg = `Olá! Vi o site da ${v.name} e quero saber mais.`;
    const h1 = v.tagline || `Atendimento que resolve, do primeiro contato ao resultado.`;
    const desc = `${v.name}${v.city ? ` em ${v.city}` : ''}: ${h1}`;
    const plans = [
      ['Essencial', 'R$ 149', 'Para quem quer começar com o básico bem feito.', ['Atendimento pelo WhatsApp', 'Visita e orçamento sem custo', 'Garantia de 30 dias']],
      ['Completo', 'R$ 289', 'O mais escolhido: tudo do Essencial e mais cuidado nos detalhes.', ['Tudo do Essencial', 'Prioridade na agenda', 'Acompanhamento depois do serviço', 'Garantia de 90 dias']],
      ['Sob medida', 'Consulte', 'Para empresas e projetos maiores, com proposta fechada.', ['Visita técnica', 'Cronograma por escrito', 'Nota fiscal']]
    ];
    const html = `${head(t, v, v.name + (v.city ? ' — ' + v.city : ''), desc, 'LocalBusiness')}
<body id="inicio">
  <a class="pular" href="#conteudo">Pular para o conteúdo</a>
  <header class="topo">
    <div class="wrap topo-in">
      <a class="marca" href="#inicio"><span class="marca-ic">${esc(v.initial)}</span>${esc(v.name)}</a>
      ${menuBtn()}
      <nav class="menu" id="menu" aria-label="Principal">
        <a href="#beneficios">Por que nós</a><a href="#como">Como funciona</a><a href="#precos">Preços</a><a href="#duvidas">Dúvidas</a>
        <a class="btn btn-wa" href="${whatsLink(v.whatsapp, msg)}" target="_blank" rel="noopener">${icon('wa')}Orçamento</a>
      </nav>
    </div>
  </header>
  <main id="conteudo">
    <section class="hero">
      <div class="wrap hero-in">
        <div class="hero-txt">
          ${v.city ? `<p class="hero-local entra">${icon('pin', 17)}${esc(v.city)} e região</p>` : ''}
          <h1 class="entra entra-2">${esc(h1)}</h1>
          <p class="hero-sub entra entra-3">A ${esc(v.name)} cuida de tudo para você: orçamento rápido, preço combinado antes e garantia por escrito. Chame no WhatsApp e receba a resposta no mesmo dia.</p>
          <div class="hero-acoes entra entra-3">
            <a class="btn btn-wa" href="${whatsLink(v.whatsapp, msg)}" target="_blank" rel="noopener">${icon('wa')}Chamar no WhatsApp</a>
            <a class="btn btn-linha" href="#precos">Ver preços</a>
          </div>
          <div class="hero-prova">${stars()}<span><b>4,9</b> de nota em mais de 120 avaliações</span></div>
        </div>
        <!-- conversa de exemplo: troque as mensagens pelo jeito que o cliente atende -->
        <div class="chat entra entra-2" aria-label="Exemplo de conversa no WhatsApp">
          <div class="chat-topo"><span class="chat-av">${esc(v.initial)}</span><div><b>${esc(v.name)}</b><small>online</small></div></div>
          <div class="chat-corpo">
            <p class="bolha ele">Oi! Vocês atendem${v.city ? ' em ' + esc(v.city) : ' na minha região'}? Queria um orçamento 🙂</p>
            <p class="bolha eu">Olá! Atendemos sim. Me conta rapidinho o que você precisa que já te passo o valor.</p>
            <p class="bolha ele">Perfeito, posso mandar uma foto?</p>
            <p class="bolha eu">Pode sim! Respondemos em minutos e o orçamento sai na hora ✅</p>
          </div>
          <a class="chat-campo" href="${whatsLink(v.whatsapp, msg)}" target="_blank" rel="noopener"><span>Escreva sua mensagem…</span>${icon('wa', 22)}</a>
        </div>
      </div>
    </section>

    <section class="numeros" aria-label="Números">
      <div class="wrap numeros-in">
        <p><b>+1.200</b><span>clientes atendidos</span></p>
        <p><b>8 anos</b><span>de experiência</span></p>
        <p><b>30 min</b><span>tempo médio de resposta</span></p>
        <p><b>100%</b><span>com garantia por escrito</span></p>
      </div>
    </section>

    <section class="secao" id="beneficios">
      <div class="wrap">
        <h2 class="titulo">Por que escolher a ${esc(v.name)}</h2>
        <div class="beneficios">
          <article>${icon('bolt', 26)}<h3>Resposta rápida</h3><p>Você fala direto com quem faz, sem robô e sem espera. Orçamento no mesmo dia.</p></article>
          <article>${icon('shield', 26)}<h3>Preço combinado antes</h3><p>Tudo por escrito antes de começar. Sem taxa escondida e sem surpresa no final.</p></article>
          <article>${icon('heart', 26)}<h3>Capricho nos detalhes</h3><p>Material de qualidade, local limpo ao terminar e acompanhamento depois do serviço.</p></article>
        </div>
      </div>
    </section>

    <section class="secao secao-cor" id="como">
      <div class="wrap como">
        <div><h2 class="titulo">Como funciona</h2><p class="como-sub">Do primeiro “oi” ao serviço pronto em três passos.</p><img src="${ph.add('landing-equipe', 'servico', 1, 'Foto da equipe trabalhando')}" alt="Equipe da ${esc(v.name)} trabalhando" width="800" height="600" loading="lazy"></div>
        <ol class="passos">
          <li><h3>Você chama no WhatsApp</h3><p>Conte o que precisa. Pode mandar foto, vídeo ou áudio, do jeito que for mais fácil.</p></li>
          <li><h3>Recebe o orçamento</h3><p>Valor fechado, prazo e o que está incluso. Você aprova só se fizer sentido.</p></li>
          <li><h3>A gente resolve</h3><p>No dia e horário combinados, com garantia e acompanhamento depois.</p></li>
        </ol>
      </div>
    </section>

    <section class="secao" id="precos">
      <div class="wrap">
        <h2 class="titulo">Preços claros</h2>
        <p class="titulo-sub">Valores de referência. O orçamento final sai depois de entender o que você precisa.</p>
        <div class="planos">
${plans.map(([n, p, d, it], i) => `          <article class="plano${i === 1 ? ' plano-destaque' : ''}">
            ${i === 1 ? '<span class="plano-selo">Mais escolhido</span>' : ''}<h3>${n}</h3><p class="plano-preco">${p === 'Consulte' ? p : `<small>a partir de</small>${p}`}</p><p class="plano-desc">${d}</p>
            <ul>${it.map((x) => `<li>${icon('check', 18)}${x}</li>`).join('')}</ul>
            <a class="btn ${i === 1 ? 'btn-cor' : 'btn-linha'}" href="${whatsLink(v.whatsapp, `Olá! Tenho interesse no plano ${n} da ${v.name}.`)}" target="_blank" rel="noopener">Quero o ${n}</a>
          </article>`).join('\n')}
        </div>
      </div>
    </section>

    <section class="secao secao-suave" id="depoimentos">
      <div class="wrap">
        <h2 class="titulo">Quem contratou recomenda</h2>
        <div class="depoimentos">
          <figure><blockquote>“Responderam em minutos, o preço foi exatamente o combinado e ficou tudo perfeito. Já indiquei para a família inteira.”</blockquote><figcaption>${stars()}<b>Mariana S.</b><span>${esc(v.city || 'Cliente')}</span></figcaption></figure>
          <figure><blockquote>“Atendimento educado do começo ao fim. Chegaram no horário e deixaram tudo limpo.”</blockquote><figcaption>${stars()}<b>Carlos R.</b><span>${esc(v.city || 'Cliente')}</span></figcaption></figure>
          <figure><blockquote>“Já é a terceira vez que contrato. Confiança total e garantia de verdade.”</blockquote><figcaption>${stars()}<b>Juliana P.</b><span>${esc(v.city || 'Cliente')}</span></figcaption></figure>
        </div>
      </div>
    </section>

    <section class="secao" id="duvidas">
      <div class="wrap duvidas">
        <div><h2 class="titulo">Dúvidas frequentes</h2><p class="titulo-sub">Não achou o que procura? Chame no WhatsApp.</p></div>
        <div class="faq">
          <details><summary>Quanto tempo leva para receber o orçamento?${icon('plus')}</summary><p>Na maioria das vezes, no mesmo dia. Com fotos ou vídeo do que você precisa, o valor sai em minutos.</p></details>
          <details><summary>Quais formas de pagamento vocês aceitam?${icon('plus')}</summary><p>Pix, cartão de débito e crédito (em até 3x sem juros) e dinheiro.</p></details>
          <details><summary>Vocês dão garantia?${icon('plus')}</summary><p>Sim. Todo serviço tem garantia por escrito, de 30 a 90 dias conforme o plano.</p></details>
          <details><summary>Atendem em quais regiões?${icon('plus')}</summary><p>${v.city ? `${esc(v.city)} e cidades próximas.` : 'Na cidade e região.'} Consulte pelo WhatsApp se não tiver certeza.</p></details>
        </div>
      </div>
    </section>

    <section class="cta">
      <div class="wrap cta-in">
        <h2>Pronto para resolver isso hoje?</h2>
        <a class="btn btn-wa" href="${whatsLink(v.whatsapp, msg)}" target="_blank" rel="noopener">${icon('wa')}Pedir orçamento grátis</a>
      </div>
    </section>
  </main>
${footer(v, [['#beneficios', 'Por que nós'], ['#como', 'Como funciona'], ['#precos', 'Preços'], ['#duvidas', 'Dúvidas']])}${waFloat(v, msg)}  <script src="script.js"></script>
</body>
</html>
`;
    const css = rootVars(v) + baseCss + footerCss + `
body{font-family:'Bricolage Grotesque',system-ui,sans-serif;color:#17181c;background:#fff}
.topo{background:rgba(255,255,255,.92);backdrop-filter:saturate(1.4) blur(10px);border-bottom:1px solid #eef0f2}
.menu{background:#fff}
@media (min-width:861px){.menu{background:transparent}}
.hero{background:linear-gradient(180deg,var(--cor-suave),#fff 85%);overflow:hidden}
.hero-in{display:grid;grid-template-columns:1.15fr .85fr;gap:56px;align-items:center;padding:72px 0 88px}
.hero-local{display:inline-flex;align-items:center;gap:6px;font-weight:600;color:var(--cor-texto);margin-bottom:18px}
.hero h1{font-size:clamp(40px,5.6vw,70px);font-weight:800;letter-spacing:-.035em;line-height:1.02}
.hero-sub{font-size:19px;color:#4b4f58;margin-top:22px;max-width:52ch}
.hero-acoes{display:flex;flex-wrap:wrap;gap:12px;margin-top:32px}
.hero-prova{display:flex;align-items:center;gap:10px;margin-top:26px;font-size:15px;color:#4b4f58}
.chat{background:#efeae2;border-radius:28px;box-shadow:0 40px 80px -30px color-mix(in srgb,var(--cor) 60%,transparent),0 0 0 10px #fff;overflow:hidden;max-width:400px;justify-self:end;width:100%;transform:rotate(1.5deg)}
.chat-topo{display:flex;align-items:center;gap:12px;padding:14px 18px;background:#075e54;color:#fff}
.chat-topo small{display:block;opacity:.8;font-size:13px}
.chat-av{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:var(--cor);color:var(--sobre-cor);font-weight:800}
.chat-corpo{display:flex;flex-direction:column;gap:10px;padding:20px 16px}
.bolha{max-width:84%;padding:9px 13px;border-radius:12px;font-size:15.5px;line-height:1.45;box-shadow:0 1px 1px rgba(0,0,0,.08)}
.bolha.ele{background:#fff;align-self:flex-start;border-top-left-radius:3px}
.bolha.eu{background:#d9fdd3;align-self:flex-end;border-top-right-radius:3px}
.chat-campo{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 12px 14px;padding:12px 16px;border-radius:999px;background:#fff;color:#8a8f98;text-decoration:none;font-size:15px}
.chat-campo .ic{color:#1fa855}
.numeros{background:var(--cor);color:var(--sobre-cor)}
.numeros-in{display:grid;grid-template-columns:repeat(4,1fr);gap:20px;padding:34px 0}
.numeros b{display:block;font-size:34px;font-weight:800;letter-spacing:-.02em}
.numeros span{opacity:.85;font-size:15px}
.secao{padding:100px 0}
.secao-cor{background:var(--cor-suave)}
.secao-suave{background:#f6f7f8}
.titulo{font-size:clamp(32px,4vw,48px);font-weight:800;letter-spacing:-.03em}
.titulo-sub{margin-top:12px;color:#5b606a;font-size:18px;max-width:60ch}
.beneficios{display:grid;grid-template-columns:repeat(3,1fr);gap:48px;margin-top:52px}
.beneficios .ic{color:var(--cor-texto)}
.beneficios h3{font-size:22px;margin:18px 0 8px}
.beneficios p{color:#5b606a}
.como{display:grid;grid-template-columns:1fr 1fr;gap:64px;align-items:start}
.como-sub{color:#5b606a;font-size:18px;margin:12px 0 30px}
.como img{border-radius:22px;aspect-ratio:4/3;object-fit:cover;width:100%}
.passos{list-style:none;counter-reset:p;margin:0;padding:0;display:flex;flex-direction:column;gap:14px}
.passos li{counter-increment:p;background:#fff;border-radius:20px;padding:26px 26px 26px 92px;position:relative}
.passos li::before{content:counter(p);position:absolute;left:26px;top:24px;width:44px;height:44px;border-radius:14px;display:grid;place-items:center;background:var(--destaque);color:var(--sobre-destaque);font-weight:800;font-size:20px}
.passos h3{font-size:21px;margin-bottom:6px}
.passos p{color:#5b606a}
.planos{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin-top:48px;align-items:stretch}
.plano{border:1.5px solid #e6e8eb;border-radius:24px;padding:32px 28px;display:flex;flex-direction:column;position:relative}
.plano h3{font-size:22px}
.plano-preco{font-size:42px;font-weight:800;letter-spacing:-.03em;margin:14px 0 6px}
.plano-preco small{display:block;font-size:14px;font-weight:500;letter-spacing:0;color:#6b707a}
.plano-desc{color:#5b606a;min-height:3.2em}
.plano ul{list-style:none;padding:0;margin:22px 0 28px;display:flex;flex-direction:column;gap:10px;flex:1}
.plano li{display:flex;gap:10px;align-items:flex-start}
.plano li .ic{color:#1fa855;flex:none;margin-top:3px}
.plano-destaque{border-color:var(--cor);box-shadow:0 30px 60px -30px color-mix(in srgb,var(--cor) 55%,transparent)}
.plano-selo{position:absolute;top:-13px;left:28px;background:var(--destaque);color:var(--sobre-destaque);font-size:13px;font-weight:700;padding:4px 12px;border-radius:999px}
.depoimentos{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin-top:48px}
.depoimentos figure{margin:0;background:#fff;border-radius:22px;padding:30px;display:flex;flex-direction:column;justify-content:space-between;gap:24px}
.depoimentos blockquote{margin:0;font-size:18px;line-height:1.5}
.depoimentos figcaption{display:flex;flex-direction:column;gap:4px}
.depoimentos figcaption span:not(.estrelas){color:#6b707a;font-size:14.5px}
.duvidas{display:grid;grid-template-columns:.8fr 1.2fr;gap:64px}
.cta{background:var(--cor-funda);color:#fff}
.cta-in{display:flex;align-items:center;justify-content:space-between;gap:24px;flex-wrap:wrap;padding:64px 0}
.cta h2{font-size:clamp(28px,3.6vw,44px);font-weight:800;letter-spacing:-.03em}
.rodape{background:#101114;color:#e9eaee}
@media (max-width:960px){
  .hero-in,.como,.duvidas{grid-template-columns:1fr;gap:44px}
  .chat{justify-self:center;transform:none}
  .beneficios,.planos,.depoimentos{grid-template-columns:1fr}
  .numeros-in{grid-template-columns:repeat(2,1fr)}
  .secao{padding:72px 0}
}
`;
    const js = sharedJs(v);
    return { html, css, js, files: ph.files };
  }

  /* ======================= Institucional ======================= */
  function institucional(t, v) {
    const ph = photos(v);
    const msg = `Olá! Vim pelo site da ${v.name} e gostaria de mais informações.`;
    const h1 = v.tagline || `Soluções sob medida, com quem entende do assunto.`;
    const desc = `${v.name}${v.city ? ` — ${v.city}` : ''}. ${h1}`;
    const services = [
      ['Consultoria', 'Diagnóstico completo e um plano claro do que fazer, em que ordem e quanto vai custar.'],
      ['Projetos', 'Do planejamento à entrega, com cronograma por escrito e um responsável acompanhando cada etapa.'],
      ['Execução', 'Equipe própria e treinada, materiais de primeira linha e obra limpa e organizada.'],
      ['Manutenção', 'Contratos mensais ou visitas avulsas para manter tudo funcionando sem dor de cabeça.']
    ];
    const html = `${head(t, v, v.name + (v.city ? ' — ' + v.city : ''), desc, 'Organization')}
<body id="inicio">
  <a class="pular" href="#conteudo">Pular para o conteúdo</a>
  <header class="topo">
    <div class="wrap topo-in">
      <a class="marca" href="#inicio"><span class="marca-ic">${esc(v.initial)}</span>${esc(v.name)}</a>
      ${menuBtn()}
      <nav class="menu" id="menu" aria-label="Principal">
        <a href="#sobre">Sobre</a><a href="#servicos">Serviços</a><a href="#trabalhos">Trabalhos</a><a href="#contato">Contato</a>
        <a class="btn btn-cor" href="#contato">Fale conosco</a>
      </nav>
    </div>
  </header>
  <main id="conteudo">
    <section class="hero">
      <img class="hero-foto" src="${ph.add('institucional-capa', 'predio', 0, 'Foto principal: fachada, equipe ou trabalho')}" alt="${esc(v.name)}" width="800" height="600">
      <div class="wrap">
        <div class="hero-painel entra">
          <h1>${esc(h1)}</h1>
          <p>Há mais de 10 anos a ${esc(v.name)} atende empresas e famílias${v.city ? ` em ${esc(v.city)} e região` : ''} com seriedade, prazo cumprido e resultado que dura.</p>
          <div class="hero-acoes"><a class="btn btn-cor" href="#contato">Solicitar proposta</a><a class="btn btn-linha" href="#servicos">Nossos serviços</a></div>
        </div>
      </div>
    </section>

    <section class="secao" id="sobre">
      <div class="wrap sobre">
        <div>
          <h2 class="titulo">Uma empresa feita de <em>gente</em> que se importa</h2>
        </div>
        <div class="sobre-txt">
          <p>A ${esc(v.name)} nasceu da vontade de fazer diferente: ouvir com atenção, explicar com clareza e entregar exatamente o que foi combinado. Hoje somos uma equipe de especialistas que trata cada cliente como o único.</p>
          <p>Trabalhamos com processos simples e transparentes, para que você acompanhe cada etapa e tenha segurança do começo ao fim.</p>
          <dl class="numeros">
            <div><dt>Anos de mercado</dt><dd>10+</dd></div>
            <div><dt>Projetos entregues</dt><dd>850</dd></div>
            <div><dt>Clientes que voltam</dt><dd>92%</dd></div>
          </dl>
        </div>
      </div>
    </section>

    <section class="secao secao-escura" id="servicos">
      <div class="wrap">
        <div class="titulo-linha"><h2 class="titulo">Serviços</h2><p>Tudo o que você precisa em um só lugar, com um único responsável pelo seu projeto.</p></div>
        <div class="servicos">
${services.map(([n, d], i) => `          <article class="servico"><span class="servico-ic">${icon(['spark', 'calendar', 'shield', 'refresh'][i], 24)}</span><h3>${n}</h3><p>${d}</p><a href="${whatsLink(v.whatsapp, `Olá! Quero saber mais sobre ${n.toLowerCase()} da ${v.name}.`)}" target="_blank" rel="noopener">Saber mais ${icon('chevron', 16)}</a></article>`).join('\n')}
        </div>
      </div>
    </section>

    <section class="secao" id="diferenciais">
      <div class="wrap diferenciais">
        <img src="${ph.add('institucional-equipe', 'pessoa', 2, 'Foto da equipe')}" alt="Equipe da ${esc(v.name)}" width="800" height="600" loading="lazy">
        <div>
          <h2 class="titulo">Por que nos escolher</h2>
          <ul class="lista-check">
            <li>${icon('check', 20)}<div><b>Proposta clara e por escrito</b><span>Escopo, prazo e valor definidos antes de começar.</span></div></li>
            <li>${icon('check', 20)}<div><b>Um responsável pelo seu projeto</b><span>Você fala sempre com a mesma pessoa, do início ao fim.</span></div></li>
            <li>${icon('check', 20)}<div><b>Prazo cumprido</b><span>Cronograma acompanhado semana a semana.</span></div></li>
            <li>${icon('check', 20)}<div><b>Garantia e pós-venda</b><span>Continuamos por perto depois da entrega.</span></div></li>
          </ul>
        </div>
      </div>
    </section>

    <section class="secao secao-suave" id="trabalhos">
      <div class="wrap">
        <div class="titulo-linha"><h2 class="titulo">Trabalhos recentes</h2><p>Alguns projetos que entregamos nos últimos meses.</p></div>
        <div class="galeria">
          <figure class="g-a"><img src="${ph.add('trabalho-1', 'predio', 1, 'Foto de um trabalho')}" alt="Projeto comercial" width="800" height="600" loading="lazy"><figcaption>Projeto comercial</figcaption></figure>
          <figure><img src="${ph.add('trabalho-2', 'servico', 2, 'Foto de um trabalho')}" alt="Reforma residencial" width="800" height="600" loading="lazy"><figcaption>Reforma residencial</figcaption></figure>
          <figure><img src="${ph.add('trabalho-3', 'moldura', 3, 'Foto de um trabalho')}" alt="Acabamento" width="800" height="600" loading="lazy"><figcaption>Acabamento</figcaption></figure>
          <figure class="g-b"><img src="${ph.add('trabalho-4', 'predio', 2, 'Foto de um trabalho')}" alt="Manutenção predial" width="800" height="600" loading="lazy"><figcaption>Manutenção predial</figcaption></figure>
        </div>
      </div>
    </section>

    <section class="secao" id="depoimentos">
      <div class="wrap depo">
        <figure class="depo-grande"><blockquote>“Profissionalismo do primeiro telefonema até a entrega. Prazo cumprido, equipe educada e um resultado acima do que esperávamos.”</blockquote><figcaption><b>Renata Albuquerque</b><span>Gerente administrativa</span></figcaption></figure>
        <div class="depo-lado">
          <figure><blockquote>“Transparência total no orçamento. Recomendo de olhos fechados.”</blockquote><figcaption><b>Paulo M.</b></figcaption></figure>
          <figure><blockquote>“Já é nosso terceiro projeto juntos. Confiança que se constrói.”</blockquote><figcaption><b>Ana Clara F.</b></figcaption></figure>
        </div>
      </div>
    </section>

    <section class="secao secao-cor" id="contato">
      <div class="wrap contato">
        <div>
          <h2 class="titulo">Vamos conversar</h2>
          <p class="contato-sub">Conte o que você precisa. Respondemos em até 1 dia útil, normalmente bem antes.</p>
          ${contactList(v)}
        </div>
        <form class="form" id="form-contato">
          <label>Seu nome<input name="nome" required autocomplete="name"></label>
          <label>Telefone ou WhatsApp<input name="tel" inputmode="tel" autocomplete="tel"></label>
          <label>Assunto<select name="assunto">${services.map(([n]) => `<option>${n}</option>`).join('')}<option>Outro assunto</option></select></label>
          <label>Mensagem<textarea name="msg" rows="4" required placeholder="Ex.: preciso de um orçamento para…"></textarea></label>
          <button class="btn btn-wa" type="submit">${icon('wa')}Enviar pelo WhatsApp</button>
          <p class="form-nota">A mensagem abre no WhatsApp já escrita, é só tocar em enviar.</p>
        </form>
      </div>
      ${mapsQuery(v) ? `<div class="wrap mapa-caixa">${mapFrame(v)}</div>` : ''}
    </section>
  </main>
${footer(v, [['#sobre', 'Sobre'], ['#servicos', 'Serviços'], ['#trabalhos', 'Trabalhos'], ['#contato', 'Contato']])}${waFloat(v, msg)}  <script src="script.js"></script>
</body>
</html>
`;
    const css = rootVars(v) + baseCss + footerCss + `
body{font-family:'Instrument Sans',system-ui,sans-serif;color:#1b1e24;background:#f4f5f7}
.topo{background:#fff;border-bottom:1px solid #e7e9ee}
.menu{background:#fff}@media (min-width:861px){.menu{background:transparent}}
.titulo,.hero h1,.depo-grande blockquote{font-family:'Instrument Serif',Georgia,serif;font-weight:400;letter-spacing:-.01em}
.titulo{font-size:clamp(36px,4.4vw,56px)}
.titulo em{color:var(--cor-texto)}
.hero{position:relative;padding:0 0 64px}
.hero-foto{width:100%;height:min(62vh,560px);object-fit:cover}
.hero-painel{position:relative;margin-top:-170px;background:#fff;border-radius:4px;padding:48px 52px;max-width:760px;box-shadow:0 30px 70px -40px rgba(20,30,50,.45);border-top:5px solid var(--cor)}
.hero h1{font-size:clamp(40px,5.4vw,68px);line-height:1.04}
.hero-painel>p{font-size:19px;color:#525967;margin-top:18px;max-width:56ch}
.hero-acoes{display:flex;flex-wrap:wrap;gap:12px;margin-top:30px}
.hero .btn-linha{color:var(--cor-texto)}
.secao{padding:96px 0}
.secao-suave{background:#eceef2}
.secao-cor{background:var(--cor-suave)}
.secao-escura{background:var(--cor-funda);color:#fff}
.sobre{display:grid;grid-template-columns:1fr 1.1fr;gap:72px;align-items:start}
.sobre-txt p{font-size:18.5px;color:#454c59;margin-bottom:18px}
.numeros{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin:36px 0 0;padding-top:28px;border-top:1px solid #d9dce3}
.numeros dt{font-size:14px;color:#6a7180;order:2}
.numeros div{display:flex;flex-direction:column-reverse}
.numeros dd{margin:0;font-family:'Instrument Serif',serif;font-size:52px;line-height:1;color:var(--cor-texto)}
.titulo-linha{display:flex;justify-content:space-between;align-items:end;gap:30px;flex-wrap:wrap;margin-bottom:48px}
.titulo-linha p{max-width:46ch;opacity:.8;font-size:17.5px}
.servicos{display:grid;grid-template-columns:repeat(4,1fr);gap:1px;background:rgba(255,255,255,.14);border-radius:6px;overflow:hidden}
.servico{background:var(--cor-funda);padding:34px 28px;display:flex;flex-direction:column;gap:12px}
.servico-ic{width:48px;height:48px;border-radius:50%;display:grid;place-items:center;background:var(--destaque);color:var(--sobre-destaque);margin-bottom:8px}
.servico h3{font-size:22px;font-weight:600}
.servico p{opacity:.78;flex:1}
.servico a{display:inline-flex;align-items:center;gap:4px;text-decoration:none;font-weight:600;color:var(--destaque)}
.diferenciais{display:grid;grid-template-columns:1fr 1fr;gap:72px;align-items:center}
.diferenciais img{border-radius:4px;aspect-ratio:4/5;object-fit:cover;width:100%}
.lista-check{list-style:none;padding:0;margin:34px 0 0;display:flex;flex-direction:column;gap:22px}
.lista-check li{display:flex;gap:14px}
.lista-check .ic{flex:none;color:#fff;background:var(--cor);border-radius:50%;padding:3px;width:26px;height:26px}
.lista-check b{display:block;font-size:18px}.lista-check span{color:#5a6170}
.galeria{display:grid;grid-template-columns:repeat(3,1fr);grid-auto-rows:240px;gap:14px}
.galeria figure{margin:0;position:relative;border-radius:4px;overflow:hidden}
.galeria img{width:100%;height:100%;object-fit:cover;transition:transform .5s}
.galeria figure:hover img{transform:scale(1.04)}
.galeria figcaption{position:absolute;left:0;right:0;bottom:0;padding:40px 18px 14px;color:#fff;font-weight:600;background:linear-gradient(transparent,rgba(0,0,0,.6))}
.g-a{grid-row:span 2}.g-b{grid-column:span 2}
.depo{display:grid;grid-template-columns:1.4fr 1fr;gap:56px;align-items:center}
.depo figure{margin:0}
.depo blockquote{margin:0}
.depo-grande blockquote{font-size:clamp(28px,3.2vw,40px);line-height:1.22}
.depo figcaption{margin-top:20px;display:flex;flex-direction:column}
.depo figcaption span{color:#6a7180}
.depo-lado{display:flex;flex-direction:column;gap:20px}
.depo-lado figure{background:#fff;padding:26px;border-radius:4px;border-left:4px solid var(--destaque)}
.depo-lado blockquote{font-size:17.5px}
.contato{display:grid;grid-template-columns:1fr 1fr;gap:64px;align-items:start}
.contato-sub{font-size:18.5px;color:#4d5462;margin:16px 0 30px}
.form{background:#fff;padding:34px;border-radius:4px;display:flex;flex-direction:column;gap:16px;box-shadow:0 30px 60px -40px rgba(20,30,50,.4)}
.form label{display:flex;flex-direction:column;gap:6px;font-weight:600;font-size:15px}
.form input,.form select,.form textarea{font-weight:400;padding:12px 14px;border:1.5px solid #d6dae2;border-radius:6px;background:#fff;font-size:16px}
.form input:focus,.form select:focus,.form textarea:focus{outline:none;border-color:var(--cor)}
.form-nota{font-size:13.5px;color:#6a7180;text-align:center}
.mapa-caixa{margin-top:48px}
.rodape{background:#16191f;color:#e6e8ec}
@media (max-width:960px){
  .sobre,.diferenciais,.depo,.contato{grid-template-columns:1fr;gap:40px}
  .servicos{grid-template-columns:1fr 1fr}
  .galeria{grid-template-columns:1fr 1fr;grid-auto-rows:180px}.g-b{grid-column:span 2}
  .hero-painel{margin-top:-80px;padding:32px 26px}
  .secao{padding:72px 0}
}
@media (max-width:560px){.servicos{grid-template-columns:1fr}.numeros dd{font-size:40px}}
`;
    const js = sharedJs(v) + `
// Formulário de contato: monta a mensagem e abre no WhatsApp
const form = document.getElementById('form-contato');
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const d = new FormData(form);
  const texto = 'Olá, ' + NEGOCIO + '! Meu nome é ' + d.get('nome') + '.\\n' +
    'Assunto: ' + d.get('assunto') + '\\n' + (d.get('tel') ? 'Telefone: ' + d.get('tel') + '\\n' : '') + '\\n' + d.get('msg');
  abrirWhatsApp(texto);
});
`;
    return { html, css, js, files: ph.files };
  }

  /* ======================= Cardápio (delivery pelo WhatsApp) ======================= */
  function cardapio(t, v) {
    const ph = photos(v);
    const msg = `Olá! Vi o cardápio da ${v.name}.`;
    const menu = [
      ['Lanches', [['X-Burguer da casa', 'Pão brioche, blend 150 g, queijo prato, alface e molho da casa', 28.9, true], ['X-Bacon', 'Blend 150 g, bacon crocante, cheddar e cebola caramelizada', 32.9], ['Veggie', 'Hambúrguer de grão-de-bico, rúcula, tomate seco e maionese verde', 29.9], ['X-Tudo', 'Dois blends, ovo, bacon, presunto, queijo e salada completa', 39.9]]],
      ['Porções', [['Batata frita', '400 g, sequinha, com alho e ervas', 22], ['Frango a passarinho', '500 g com molho da casa', 36], ['Onion rings', 'Anéis de cebola empanados, 300 g', 24]]],
      ['Bebidas', [['Refrigerante lata', '350 ml', 6.5], ['Suco natural', 'Laranja, limão ou maracujá, 500 ml', 9], ['Água com ou sem gás', '500 ml', 4.5]]],
      ['Sobremesas', [['Brownie com sorvete', 'Brownie de chocolate meio amargo e sorvete de creme', 18], ['Pudim de leite', 'Fatia generosa, receita da casa', 12]]]
    ];
    const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    let n = 0;
    const html = `${head(t, v, `${v.name} — Cardápio${v.city ? ' em ' + v.city : ''}`, `Cardápio da ${v.name}${v.city ? ' em ' + v.city : ''}. Peça pelo WhatsApp com entrega ou retirada.`, 'Restaurant')}
<body id="inicio">
  <a class="pular" href="#cardapio">Pular para o cardápio</a>
  <header class="capa">
    <img class="capa-foto" src="${ph.add('cardapio-capa', 'prato', 0, 'Foto do prato mais famoso')}" alt="" width="800" height="600">
    <div class="wrap capa-in">
      <div class="capa-txt entra">
        <span class="status" data-status></span>
        <h1>${esc(v.name)}</h1>
        <p>${esc(v.tagline || 'Comida feita na hora, com ingrediente de verdade.')}</p>
        <ul class="capa-info">
          <li>${icon('truck', 18)}Entrega em 30–50 min</li>
          ${placeLabel(v) ? `<li>${icon('pin', 18)}${esc(placeLabel(v))}</li>` : ''}
          ${v.hours ? `<li>${icon('clock', 18)}${esc(v.hours)}</li>` : ''}
        </ul>
      </div>
    </div>
  </header>
  <nav class="cats" aria-label="Categorias">
    <div class="wrap cats-in">${menu.map(([c]) => `<a href="#${slug(c)}">${c}</a>`).join('')}</div>
  </nav>
  <main id="cardapio" class="wrap cardapio">
${menu.map(([cat, items]) => `    <section id="${slug(cat)}">
      <h2>${cat}</h2>
      <div class="itens">
${items.map(([nome, d, preco, mais]) => { const img = ph.add('prato-' + (++n), 'prato', n, nome); return `        <article class="item" data-nome="${esc(nome)}" data-preco="${preco}">
          <img src="${img}" alt="${esc(nome)}" width="800" height="600" loading="lazy">
          <div class="item-txt"><h3>${esc(nome)}${mais ? '<span class="selo">Mais pedido</span>' : ''}</h3><p>${esc(d)}</p><b class="preco">${preco.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</b></div>
          <div class="qtd" aria-label="Quantidade de ${esc(nome)}"><button type="button" data-menos aria-label="Tirar um">${icon('minus', 18)}</button><output>0</output><button type="button" data-mais aria-label="Adicionar um">${icon('plus', 18)}</button></div>
        </article>`; }).join('\n')}
      </div>
    </section>`).join('\n')}
    <section class="info" aria-label="Informações">
      <div><h2>Entrega</h2><p>Taxa a partir de R$ 5,00${v.city ? ` em ${esc(v.city)}` : ''}. Pedido mínimo de R$ 25,00.</p></div>
      <div><h2>Pagamento</h2><p>Pix, cartão na entrega (débito e crédito) e dinheiro.</p></div>
      <div><h2>Retirada</h2><p>${placeLabel(v) ? `Retire no balcão: ${esc(placeLabel(v))}.` : 'Retire no balcão sem taxa.'}</p></div>
    </section>
  </main>

  <!-- sacola: aparece quando tem item -->
  <div class="sacola-barra" id="sacola-barra" hidden><button class="btn" type="button" id="abrir-sacola">${icon('bag')}<span id="sacola-qtd">0 itens</span><b id="sacola-total">R$ 0,00</b></button></div>
  <dialog class="sacola" id="sacola" aria-labelledby="sacola-t">
    <form method="dialog" class="sacola-in" id="form-pedido">
      <header><h2 id="sacola-t">Seu pedido</h2><button class="fechar" value="cancel" formnovalidate aria-label="Fechar">${icon('close', 22)}</button></header>
      <ul class="sacola-itens" id="sacola-itens"></ul>
      <fieldset class="seg"><legend>Como prefere receber?</legend><label><input type="radio" name="tipo" value="Entrega" checked> Entrega</label><label><input type="radio" name="tipo" value="Retirada"> Retirada</label></fieldset>
      <label>Seu nome<input name="nome" required autocomplete="name"></label>
      <label class="so-entrega">Endereço com número e bairro<input name="endereco" autocomplete="street-address"></label>
      <label>Pagamento<select name="pagamento"><option>Pix</option><option>Cartão de crédito</option><option>Cartão de débito</option><option>Dinheiro</option></select></label>
      <label class="so-dinheiro" hidden>Troco para quanto?<input name="troco" inputmode="decimal" placeholder="Ex.: 100"></label>
      <label>Observações<textarea name="obs" rows="2" placeholder="Ex.: sem cebola, ponto da carne…"></textarea></label>
      <div class="sacola-total"><span>Total dos itens</span><b id="sacola-total-2">R$ 0,00</b></div>
      <button class="btn btn-wa" type="submit" value="ok">${icon('wa')}Enviar pedido no WhatsApp</button>
      <p class="nota">A taxa de entrega é confirmada pelo WhatsApp.</p>
    </form>
  </dialog>
${footer(v, [['#cardapio', 'Cardápio'], ...menu.map(([c]) => ['#' + slug(c), c])], v.tagline || 'Peça pelo WhatsApp, com entrega ou retirada.')}  <script src="script.js"></script>
</body>
</html>
`;
    const css = rootVars(v) + baseCss + footerCss + `
body{font-family:'Figtree',system-ui,sans-serif;color:#221c18;background:#fff}
h1,h2,.item h3{font-family:'Young Serif',Georgia,serif;font-weight:400}
.capa{position:relative;color:#fff;background:var(--cor-funda);overflow:hidden}
.capa-foto{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.45}
.capa::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,color-mix(in srgb,var(--cor-funda) 92%,transparent) 30%,transparent)}
.capa-in{position:relative;z-index:1;padding:88px 0 76px}
.capa h1{font-size:clamp(46px,7vw,88px);line-height:1;margin:16px 0 14px}
.capa-txt>p{font-size:20px;opacity:.9;max-width:40ch}
.capa-info{list-style:none;padding:0;margin:26px 0 0;display:flex;flex-wrap:wrap;gap:10px 22px;font-size:15.5px}
.capa-info li{display:flex;align-items:center;gap:7px;opacity:.92}
.status{display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;background:rgba(255,255,255,.16);font-weight:600;font-size:14px}
.status::before{content:'';width:9px;height:9px;border-radius:50%;background:#9aa}
.status.aberto::before{background:#3ddc84;box-shadow:0 0 0 4px rgba(61,220,132,.25)}
.status.fechado::before{background:#ff6b6b}
.cats{position:sticky;top:0;z-index:40;background:#fff;border-bottom:1px solid #eee7e1}
.cats-in{display:flex;gap:8px;overflow-x:auto;padding:12px 0;scrollbar-width:none}
.cats a{flex:none;padding:9px 18px;border-radius:999px;text-decoration:none;font-weight:600;background:#f6f1ec}
.cats a:hover,.cats a.ativo{background:var(--cor);color:var(--sobre-cor)}
.cardapio{padding:28px 0 140px}
.cardapio section{padding-top:36px}
.cardapio h2{font-size:34px;margin-bottom:18px;color:var(--cor-texto)}
.itens{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.item{display:grid;grid-template-columns:116px 1fr auto;gap:16px;align-items:center;padding:14px;border:1px solid #efe8e2;border-radius:18px;background:#fff;transition:border-color .2s,box-shadow .2s}
.item.tem{border-color:var(--cor);box-shadow:0 0 0 1px var(--cor)}
.item img{width:116px;height:96px;border-radius:12px;object-fit:cover}
.item h3{font-size:20px;display:flex;align-items:center;flex-wrap:wrap;gap:8px}
.item p{font-size:14.5px;color:#6f655d;margin:4px 0 6px;line-height:1.45}
.preco{font-size:17px}
.selo{font-family:'Figtree',sans-serif;font-size:12px;font-weight:700;padding:2px 9px;border-radius:999px;background:var(--destaque);color:var(--sobre-destaque)}
.qtd{display:flex;flex-direction:column;align-items:center;gap:4px;background:#f6f1ec;border-radius:999px;padding:4px}
.qtd button{width:36px;height:36px;border-radius:50%;border:0;background:#fff;cursor:pointer;display:grid;place-items:center;box-shadow:0 1px 2px rgba(0,0,0,.08)}
.qtd [data-mais]{background:var(--cor);color:var(--sobre-cor)}
.qtd output{font-weight:700;font-size:15px;min-width:20px;text-align:center}
.info{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin-top:56px;padding:30px;border-radius:20px;background:var(--cor-suave)}
.info h2{font-size:22px;margin-bottom:6px}
.info p{color:#5d544c}
.sacola-barra{position:fixed;left:0;right:0;bottom:16px;z-index:60;display:flex;justify-content:center;padding:0 16px}
.sacola-barra .btn{width:min(560px,100%);justify-content:space-between;background:var(--cor);color:var(--sobre-cor);box-shadow:0 18px 40px -10px rgba(0,0,0,.4);min-height:58px;font-size:17px}
.sacola-barra .btn span{margin-right:auto}
.sacola{border:0;padding:0;border-radius:24px 24px 0 0;width:min(560px,100%);max-height:92vh;margin:auto auto 0;box-shadow:0 -20px 60px rgba(0,0,0,.3)}
.sacola::backdrop{background:rgba(20,14,10,.5)}
.sacola-in{display:flex;flex-direction:column;gap:14px;padding:22px 22px 26px}
.sacola header{display:flex;justify-content:space-between;align-items:center}
.sacola h2{font-size:28px}
.fechar{border:0;background:#f6f1ec;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;cursor:pointer}
.sacola-itens{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.sacola-itens li{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px dashed #e7ddd5}
.sacola label{display:flex;flex-direction:column;gap:5px;font-weight:600;font-size:15px}
.sacola input,.sacola select,.sacola textarea{font-weight:400;padding:12px 14px;border:1.5px solid #e2d8cf;border-radius:12px;font-size:16px;background:#fff}
.seg{border:0;padding:0;margin:0;display:grid;grid-template-columns:1fr 1fr;gap:8px}
.seg legend{font-weight:600;font-size:15px;margin-bottom:6px}
.seg label{flex-direction:row;align-items:center;justify-content:center;gap:8px;padding:12px;border:1.5px solid #e2d8cf;border-radius:12px;cursor:pointer}
.seg label:has(input:checked){border-color:var(--cor);background:var(--cor-suave)}
.sacola-total{display:flex;justify-content:space-between;font-size:18px;padding-top:4px}
.nota{font-size:13.5px;color:#7a7067;text-align:center}
.rodape{background:#1d1714;color:#efe7e0}
@media (max-width:860px){.itens{grid-template-columns:1fr}.info{grid-template-columns:1fr}.item{grid-template-columns:88px 1fr auto}.item img{width:88px;height:80px}}
`;
    const js = sharedJs(v) + hoursJs + `
// Sacola: guarda a quantidade de cada item
const sacola = new Map();
const barra = document.getElementById('sacola-barra'), dialogo = document.getElementById('sacola');
function atualizar() {
  let qtd = 0, total = 0;
  document.querySelectorAll('.item').forEach((item) => {
    const q = sacola.get(item.dataset.nome) || 0;
    item.querySelector('output').textContent = q;
    item.classList.toggle('tem', q > 0);
    qtd += q; total += q * Number(item.dataset.preco);
  });
  barra.hidden = qtd === 0;
  document.getElementById('sacola-qtd').textContent = qtd + (qtd === 1 ? ' item' : ' itens');
  document.getElementById('sacola-total').textContent = real(total);
  document.getElementById('sacola-total-2').textContent = real(total);
  document.getElementById('sacola-itens').innerHTML = [...sacola].filter(([, q]) => q > 0).map(([nome, q]) => {
    const preco = Number(document.querySelector('.item[data-nome="' + CSS.escape(nome) + '"]').dataset.preco);
    return '<li><span>' + q + '× ' + nome + '</span><b>' + real(q * preco) + '</b></li>';
  }).join('');
  if (qtd === 0 && dialogo.open) dialogo.close();
}
document.querySelectorAll('.item').forEach((item) => {
  const nome = item.dataset.nome;
  item.querySelector('[data-mais]').addEventListener('click', () => { sacola.set(nome, (sacola.get(nome) || 0) + 1); atualizar(); });
  item.querySelector('[data-menos]').addEventListener('click', () => { sacola.set(nome, Math.max(0, (sacola.get(nome) || 0) - 1)); atualizar(); });
});
document.getElementById('abrir-sacola').addEventListener('click', () => dialogo.showModal());

// Entrega ou retirada, e troco para dinheiro
const form = document.getElementById('form-pedido');
function campos() {
  const entrega = form.tipo.value === 'Entrega';
  form.querySelector('.so-entrega').hidden = !entrega; form.endereco.required = entrega;
  form.querySelector('.so-dinheiro').hidden = form.pagamento.value !== 'Dinheiro';
}
form.addEventListener('change', campos); campos();

// Envia o pedido formatado para o WhatsApp
form.addEventListener('submit', (e) => {
  if (e.submitter && e.submitter.value === 'cancel') return;
  e.preventDefault();
  if (!form.reportValidity()) return;
  let total = 0;
  const linhas = [...sacola].filter(([, q]) => q > 0).map(([nome, q]) => {
    const preco = Number(document.querySelector('.item[data-nome="' + CSS.escape(nome) + '"]').dataset.preco);
    total += q * preco;
    return '• ' + q + 'x ' + nome + ' — ' + real(q * preco);
  });
  const texto = '*Pedido — ' + NEGOCIO + '*\\n\\n' + linhas.join('\\n') + '\\n\\n*Total dos itens:* ' + real(total) +
    '\\n*Nome:* ' + form.nome.value + '\\n*' + form.tipo.value + '*' + (form.tipo.value === 'Entrega' ? ': ' + form.endereco.value : '') +
    '\\n*Pagamento:* ' + form.pagamento.value + (form.pagamento.value === 'Dinheiro' && form.troco.value ? ' (troco para R$ ' + form.troco.value + ')' : '') +
    (form.obs.value ? '\\n*Obs.:* ' + form.obs.value : '');
  abrirWhatsApp(texto);
  dialogo.close();
});

// Categoria ativa enquanto rola a página
const links = document.querySelectorAll('.cats a');
const obs = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) links.forEach((a) => a.classList.toggle('ativo', a.getAttribute('href') === '#' + en.target.id)); }), { rootMargin: '-40% 0px -55% 0px' });
document.querySelectorAll('.cardapio section[id]').forEach((s) => obs.observe(s));
`;
    return { html, css, js, files: ph.files };
  }

  /* ======================= Agendamento ======================= */
  function agendamento(t, v) {
    const ph = photos(v);
    const msg = `Olá! Quero agendar um horário na ${v.name}.`;
    const services = [['Corte', 40, 45], ['Barba', 30, 35], ['Corte + barba', 70, 75], ['Sobrancelha', 15, 20], ['Hidratação', 30, 50], ['Pigmentação', 40, 60]];
    const team = [['Rafael', 'Cortes clássicos e degradê'], ['Bruno', 'Barba e navalha'], ['Lívia', 'Coloração e tratamentos']];
    const html = `${head(t, v, `${v.name} — Agende seu horário`, `Agende online na ${v.name}${v.city ? ' em ' + v.city : ''}. Escolha o serviço, o dia e o horário e confirme pelo WhatsApp.`, 'BeautySalon')}
<body id="inicio">
  <a class="pular" href="#agendar">Pular para o agendamento</a>
  <header class="topo">
    <div class="wrap topo-in">
      <a class="marca" href="#inicio"><span class="marca-ic">${esc(v.initial)}</span>${esc(v.name)}</a>
      ${menuBtn()}
      <nav class="menu" id="menu" aria-label="Principal"><a href="#servicos">Serviços</a><a href="#equipe">Equipe</a><a href="#local">Como chegar</a><a class="btn btn-cor" href="#agendar">Agendar</a></nav>
    </div>
  </header>
  <main id="conteudo">
    <section class="hero">
      <div class="wrap hero-in">
        <div class="hero-txt">
          <span class="status" data-status></span>
          <h1 class="entra">${esc(v.tagline || 'Seu horário marcado em menos de um minuto.')}</h1>
          <p class="entra entra-2">Escolha o serviço, o profissional, o dia e a hora. A confirmação chega pelo WhatsApp, sem ligação e sem espera.</p>
          <ul class="hero-info entra entra-3">
            ${placeLabel(v) ? `<li>${icon('pin', 18)}${esc(placeLabel(v))}</li>` : ''}
            <li>${icon('clock', 18)}${esc(v.hours || 'Seg a sex 9h–19h, sáb 9h–14h')}</li>
            <li>${stars()}<span>4,9 no Google</span></li>
          </ul>
        </div>
        <form class="agenda entra entra-2" id="agendar" aria-label="Agendar horário">
          <fieldset><legend><span>1</span>Serviço</legend>
            <div class="opcoes" id="servicos-op">
${services.map(([n, p, m], i) => `              <label class="op"><input type="radio" name="servico" value="${n}" data-preco="${p}" data-min="${m}"${i === 0 ? ' checked' : ''}><span><b>${n}</b><small>${m} min · R$ ${p}</small></span></label>`).join('\n')}
            </div>
          </fieldset>
          <fieldset><legend><span>2</span>Profissional</legend>
            <div class="opcoes opcoes-3"><label class="op"><input type="radio" name="prof" value="Sem preferência" checked><span><b>Qualquer um</b></span></label>${team.map(([n]) => `<label class="op"><input type="radio" name="prof" value="${n}"><span><b>${n}</b></span></label>`).join('')}</div>
          </fieldset>
          <fieldset><legend><span>3</span>Dia</legend><div class="dias" id="dias"></div></fieldset>
          <fieldset><legend><span>4</span>Horário</legend><div class="horas" id="horas"><p class="vazio">Escolha um dia.</p></div></fieldset>
          <label class="nome">Seu nome<input name="nome" required autocomplete="name" placeholder="Como podemos te chamar?"></label>
          <div class="agenda-fim"><p id="resumo">Escolha um dia e um horário.</p><button class="btn btn-wa" type="submit">${icon('wa')}Confirmar no WhatsApp</button></div>
        </form>
      </div>
    </section>

    <section class="secao" id="servicos">
      <div class="wrap">
        <h2 class="titulo">Serviços e preços</h2>
        <div class="tabela">
${services.map(([n, p, m]) => `          <div class="linha"><div><b>${n}</b><span>${m} minutos</span></div><b>R$ ${p}</b><button type="button" class="btn btn-linha" data-escolher="${n}">Agendar</button></div>`).join('\n')}
        </div>
      </div>
    </section>

    <section class="secao secao-suave" id="equipe">
      <div class="wrap">
        <h2 class="titulo">Quem vai te atender</h2>
        <div class="equipe">
${team.map(([n, d], i) => `          <article><img src="${ph.add('profissional-' + (i + 1), 'pessoa', i, 'Foto de ' + n)}" alt="${n}" width="800" height="600" loading="lazy"><h3>${n}</h3><p>${d}</p><button class="btn btn-cor" type="button" data-prof="${n}">Agendar com ${n}</button></article>`).join('\n')}
        </div>
      </div>
    </section>

    <section class="secao" id="avaliacoes">
      <div class="wrap">
        <h2 class="titulo">O que dizem os clientes</h2>
        <div class="avaliacoes">
          <figure>${stars()}<blockquote>“Agendei em 30 segundos e fui atendido na hora marcada. Corte impecável.”</blockquote><figcaption>Lucas T.</figcaption></figure>
          <figure>${stars()}<blockquote>“Ambiente top, atendimento atencioso e preço justo. Virei cliente fixo.”</blockquote><figcaption>Gabriel A.</figcaption></figure>
          <figure>${stars()}<blockquote>“Melhor experiência que já tive. O lembrete no WhatsApp ajuda demais.”</blockquote><figcaption>Fernanda L.</figcaption></figure>
        </div>
      </div>
    </section>

    <section class="secao secao-cor" id="local">
      <div class="wrap local">
        <div>
          <h2 class="titulo">Como chegar</h2>
          ${contactList(v)}
          <div class="faq">
            <details><summary>Preciso chegar antes?${icon('plus')}</summary><p>Chegue 5 minutos antes do horário para não atrasar o próximo cliente.</p></details>
            <details><summary>Como faço para remarcar?${icon('plus')}</summary><p>É só responder a mensagem de confirmação no WhatsApp com até 2 horas de antecedência.</p></details>
            <details><summary>Quais formas de pagamento?${icon('plus')}</summary><p>Pix, cartão de débito e crédito e dinheiro.</p></details>
          </div>
        </div>
        ${mapFrame(v) || `<img class="local-foto" src="${ph.add('agendamento-local', 'tesoura', 1, 'Foto do espaço')}" alt="Nosso espaço" width="800" height="600" loading="lazy">`}
      </div>
    </section>
  </main>
${footer(v, [['#agendar', 'Agendar'], ['#servicos', 'Serviços'], ['#equipe', 'Equipe'], ['#local', 'Como chegar']])}${waFloat(v, msg)}  <script src="script.js"></script>
</body>
</html>
`;
    const css = rootVars(v) + baseCss + footerCss + `
body{font-family:'Schibsted Grotesk',system-ui,sans-serif;color:#15171c;background:#fff}
.topo{background:color-mix(in srgb,var(--cor-suave) 90%,transparent);backdrop-filter:blur(10px)}
.menu{background:var(--cor-suave)}@media (min-width:861px){.menu{background:transparent}}
.hero{background:var(--cor-suave);padding:40px 0 90px}
.hero-in{display:grid;grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr);gap:56px;align-items:start}
.agenda,.agenda fieldset{min-width:0}
.hero-txt{position:sticky;top:110px;padding-top:30px}
.status{display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;background:#fff;font-weight:600;font-size:14px}
.status::before{content:'';width:9px;height:9px;border-radius:50%;background:#9aa}
.status.aberto::before{background:#22c55e;box-shadow:0 0 0 4px rgba(34,197,94,.2)}
.status.fechado::before{background:#ef4444}
.hero h1{font-size:clamp(36px,3.9vw,52px);font-weight:800;letter-spacing:-.035em;margin:20px 0 18px;line-height:1.04}
.hero-txt>p{font-size:19px;color:#4a4f5a;max-width:44ch}
.hero-info{list-style:none;padding:0;margin:28px 0 0;display:flex;flex-direction:column;gap:12px}
.hero-info li{display:flex;align-items:center;gap:10px;color:#3d424c}
.agenda{background:#fff;border-radius:28px;padding:30px;box-shadow:0 40px 80px -40px color-mix(in srgb,var(--cor) 50%,#000);display:flex;flex-direction:column;gap:22px}
.agenda fieldset{border:0;padding:0;margin:0}
.agenda legend{display:flex;align-items:center;gap:10px;font-weight:700;font-size:17px;margin-bottom:12px}
.agenda legend span{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:var(--cor);color:var(--sobre-cor);font-size:14px}
.opcoes{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.opcoes-3{grid-template-columns:repeat(4,1fr)}
.op{cursor:pointer}
.op input{position:absolute;opacity:0;pointer-events:none}
.op span{display:flex;flex-direction:column;gap:2px;height:100%;padding:12px 14px;border:1.5px solid #e5e7eb;border-radius:14px;transition:.15s}
.op small{color:#6b7280;font-size:13.5px}
.op:hover span{border-color:var(--cor-media)}
.op input:checked+span{border-color:var(--cor);background:var(--cor-suave);box-shadow:0 0 0 1px var(--cor)}
.op input:focus-visible+span{outline:3px solid var(--destaque);outline-offset:2px}
.dias{display:flex;gap:8px;overflow-x:auto;padding-bottom:6px;scrollbar-width:thin}
.dia{flex:none;width:66px;padding:10px 0;border:1.5px solid #e5e7eb;border-radius:14px;background:#fff;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:2px}
.dia small{font-size:12.5px;color:#6b7280;text-transform:capitalize}
.dia b{font-size:20px}
.dia[aria-pressed="true"]{border-color:var(--cor);background:var(--cor);color:var(--sobre-cor)}
.dia[aria-pressed="true"] small{color:inherit;opacity:.85}
.dia:disabled{opacity:.35;cursor:not-allowed}
.horas{display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr));gap:8px}
.hora{padding:10px 0;border:1.5px solid #e5e7eb;border-radius:12px;background:#fff;cursor:pointer;font-weight:600}
.hora[aria-pressed="true"]{border-color:var(--cor);background:var(--cor);color:var(--sobre-cor)}
.hora:disabled{opacity:.3;cursor:not-allowed;text-decoration:line-through}
.vazio{color:#6b7280;grid-column:1/-1}
.nome{display:flex;flex-direction:column;gap:6px;font-weight:700}
.nome input{font-weight:400;padding:13px 15px;border:1.5px solid #e5e7eb;border-radius:14px;font-size:16px}
.nome input:focus{outline:none;border-color:var(--cor)}
.agenda-fim{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;padding-top:18px;border-top:1px solid #eef0f3}
#resumo{color:#4a4f5a;font-size:15px;flex:1;min-width:200px}
.secao{padding:96px 0}
.secao-suave{background:#f6f7f9}
.secao-cor{background:var(--cor-suave)}
.titulo{font-size:clamp(32px,4vw,48px);font-weight:800;letter-spacing:-.03em;margin-bottom:40px}
.tabela{border-top:1.5px solid #15171c}
.linha{display:grid;grid-template-columns:1fr auto auto;gap:24px;align-items:center;padding:20px 0;border-bottom:1px solid #e5e7eb}
.linha div{display:flex;flex-direction:column}
.linha div b{font-size:20px}.linha span{color:#6b7280;font-size:15px}
.linha>b{font-size:20px}
.linha .btn{min-height:40px;padding:8px 18px}
.equipe{display:grid;grid-template-columns:repeat(3,1fr);gap:24px}
.equipe article{background:#fff;border-radius:24px;overflow:hidden;padding-bottom:22px;display:flex;flex-direction:column}
.equipe img{aspect-ratio:1;object-fit:cover;width:100%}
.equipe h3{font-size:22px;margin:18px 22px 4px}
.equipe p{color:#6b7280;margin:0 22px 18px;flex:1}
.equipe .btn{margin:0 22px}
.avaliacoes{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}
.avaliacoes figure{margin:0;padding:28px;border:1.5px solid #eceef1;border-radius:22px;display:flex;flex-direction:column;gap:14px}
.avaliacoes blockquote{margin:0;font-size:18px;line-height:1.5;flex:1}
.avaliacoes figcaption{font-weight:700}
.local{display:grid;grid-template-columns:1fr 1fr;gap:56px;align-items:start}
.local .contatos{margin-bottom:30px}
.local-foto{border-radius:20px;width:100%;aspect-ratio:4/3;object-fit:cover}
.rodape{background:#0f1115;color:#e7e9ee}
@media (max-width:980px){
  .hero-in,.local{grid-template-columns:minmax(0,1fr)}
  .hero-txt{position:static}
  .equipe,.avaliacoes{grid-template-columns:1fr}
  .opcoes{grid-template-columns:1fr 1fr}.opcoes-3{grid-template-columns:1fr 1fr}
  .secao{padding:72px 0}
}
@media (max-width:560px){.linha{grid-template-columns:1fr auto}.linha .btn{grid-column:1/-1}.agenda{padding:20px}}
`;
    const js = sharedJs(v) + hoursJs + `
// Agenda: horários de atendimento (edite à vontade)
const ABRE = 9, FECHA = 19, INTERVALO = 30;       // horas e minutos entre um horário e outro
const FECHADO = [0];                              // dias sem atendimento (0 = domingo)
const DIAS = 14;                                  // quantos dias aparecem para escolher
const OCUPADOS = ['10:00', '14:30'];              // horários já reservados (exemplo)

const semana = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const form = document.getElementById('agendar');
const diasEl = document.getElementById('dias'), horasEl = document.getElementById('horas');
let diaEscolhido = null, horaEscolhida = null;
const hoje = new Date(); hoje.setHours(0, 0, 0, 0);

for (let i = 0; i < DIAS; i++) {
  const d = new Date(hoje); d.setDate(hoje.getDate() + i);
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'dia'; b.disabled = FECHADO.includes(d.getDay());
  b.innerHTML = '<small>' + (i === 0 ? 'hoje' : semana[d.getDay()]) + '</small><b>' + d.getDate() + '</b>';
  b.setAttribute('aria-pressed', 'false');
  b.setAttribute('aria-label', d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }));
  b.addEventListener('click', () => { diaEscolhido = d; horaEscolhida = null; diasEl.querySelectorAll('.dia').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); montarHoras(); resumo(); });
  diasEl.appendChild(b);
}
function montarHoras() {
  horasEl.innerHTML = '';
  const agora = new Date();
  for (let m = ABRE * 60; m < FECHA * 60; m += INTERVALO) {
    const hh = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    const quando = new Date(diaEscolhido); quando.setHours(Math.floor(m / 60), m % 60);
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'hora'; b.textContent = hh;
    b.disabled = quando < agora || OCUPADOS.includes(hh);
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => { horaEscolhida = hh; horasEl.querySelectorAll('.hora').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); resumo(); });
    horasEl.appendChild(b);
  }
  if (!horasEl.querySelector('.hora:not(:disabled)')) horasEl.innerHTML = '<p class="vazio">Sem horários livres neste dia. Escolha outro.</p>';
}
function servico() { return form.querySelector('input[name="servico"]:checked'); }
function resumo() {
  const s = servico();
  document.getElementById('resumo').textContent = diaEscolhido && horaEscolhida
    ? s.value + ' com ' + (form.prof.value === 'Sem preferência' ? 'qualquer profissional' : form.prof.value) + ', ' + diaEscolhido.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }) + ' às ' + horaEscolhida + ' · ' + real(s.dataset.preco)
    : 'Escolha um dia e um horário.';
}
form.addEventListener('change', resumo);
form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!diaEscolhido || !horaEscolhida) { document.getElementById('resumo').textContent = 'Falta escolher o dia e o horário.'; return; }
  const s = servico();
  abrirWhatsApp('Olá, ' + NEGOCIO + '! Quero agendar:\\n\\n*Serviço:* ' + s.value + ' (' + s.dataset.min + ' min, ' + real(s.dataset.preco) + ')\\n*Profissional:* ' + form.prof.value +
    '\\n*Dia:* ' + diaEscolhido.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }) + '\\n*Horário:* ' + horaEscolhida + '\\n*Nome:* ' + form.nome.value);
});
// Botões "Agendar" da tabela e da equipe já preenchem o formulário
document.querySelectorAll('[data-escolher]').forEach((b) => b.addEventListener('click', () => { form.querySelector('input[value="' + b.dataset.escolher + '"]').checked = true; resumo(); form.scrollIntoView({ behavior: 'smooth' }); }));
document.querySelectorAll('[data-prof]').forEach((b) => b.addEventListener('click', () => { form.querySelector('input[name="prof"][value="' + b.dataset.prof + '"]').checked = true; resumo(); form.scrollIntoView({ behavior: 'smooth' }); }));
`;
    return { html, css, js, files: ph.files };
  }

  /* ======================= Portfólio ======================= */
  function portfolio(t, v) {
    const ph = photos(v);
    const msg = `Olá! Vi seu portfólio e gostaria de conversar sobre um projeto.`;
    const projects = [['Casa Alameda', 'residencial', 'Projeto residencial completo', 'g-alto'], ['Café Ponto', 'comercial', 'Interiores de cafeteria', ''], ['Marca Raiz', 'identidade', 'Identidade visual', ''], ['Loft 302', 'residencial', 'Reforma de apartamento', 'g-largo'], ['Studio Vila', 'comercial', 'Escritório criativo', ''], ['Feira Viva', 'identidade', 'Embalagens e sinalização', 'g-alto'], ['Casa do Lago', 'residencial', 'Área externa e paisagismo', '']];
    const cats = [['', 'Todos'], ['residencial', 'Residencial'], ['comercial', 'Comercial'], ['identidade', 'Identidade']];
    const html = `${head(t, v, `${v.name} — Portfólio`, `Portfólio de ${v.name}${v.city ? ', ' + v.city : ''}. ${v.tagline || 'Projetos de interiores, arquitetura e identidade visual.'}`, 'ProfessionalService')}
<body id="inicio">
  <a class="pular" href="#trabalhos">Pular para os trabalhos</a>
  <header class="topo">
    <div class="wrap topo-in">
      <a class="marca" href="#inicio">${esc(v.name)}</a>
      ${menuBtn()}
      <nav class="menu" id="menu" aria-label="Principal"><a href="#trabalhos">Trabalhos</a><a href="#sobre">Sobre</a><a href="#processo">Processo</a><a class="btn btn-cor" href="#contato">Vamos conversar</a></nav>
    </div>
  </header>
  <main id="conteudo">
    <section class="hero wrap">
      <h1 class="entra">${esc(v.name)}</h1>
      <div class="hero-pe entra entra-2">
        <p>${esc(v.tagline || 'Projetos que contam histórias. Interiores, arquitetura e identidade visual com atenção a cada detalhe.')}</p>
        <p class="hero-local">${v.city ? `${icon('pin', 17)}${esc(v.city)}<br>` : ''}Disponível para novos projetos</p>
      </div>
    </section>

    <section id="trabalhos" class="wrap trabalhos">
      <div class="filtros" role="group" aria-label="Filtrar trabalhos">${cats.map(([c, l], i) => `<button type="button" data-cat="${c}" aria-pressed="${i === 0}">${l}</button>`).join('')}</div>
      <div class="grade">
${projects.map(([n, c, d, cls], i) => `        <button type="button" class="proj ${cls}" data-cat="${c}" data-titulo="${esc(n)}" data-desc="${esc(d)}"><img src="${ph.add('projeto-' + (i + 1), i % 3 === 2 ? 'moldura' : 'predio', i, 'Foto do projeto ' + n)}" alt="${esc(n)} — ${esc(d)}" width="800" height="600" loading="lazy"><span class="proj-info"><b>${esc(n)}</b><small>${esc(d)}</small></span><span class="proj-zoom">${icon('expand', 18)}</span></button>`).join('\n')}
      </div>
    </section>

    <section class="secao" id="sobre">
      <div class="wrap sobre">
        <img src="${ph.add('retrato', 'pessoa', 1, 'Seu retrato')}" alt="Retrato" width="800" height="600" loading="lazy">
        <div>
          <h2 class="titulo">Oi, eu sou ${esc(v.name.split(' ')[0])}.</h2>
          <p>Há 9 anos transformo ideias em espaços e marcas que funcionam no dia a dia. Acredito em projetos simples de entender, bonitos de viver e honestos no orçamento.</p>
          <p>Trabalho de perto com cada cliente, do primeiro rabisco à entrega, e gosto de resolver problemas com criatividade.</p>
          <div class="habilidades"><span>Interiores</span><span>Arquitetura</span><span>Identidade visual</span><span>Paisagismo</span><span>Consultoria</span></div>
        </div>
      </div>
    </section>

    <section class="secao secao-cor" id="processo">
      <div class="wrap">
        <h2 class="titulo">Como trabalho</h2>
        <ol class="processo">
          <li><h3>Conversa</h3><p>Entendo o que você precisa, o estilo e o orçamento. Sem compromisso.</p></li>
          <li><h3>Proposta</h3><p>Escopo, prazo e valor por escrito, em linguagem simples.</p></li>
          <li><h3>Projeto</h3><p>Desenvolvimento com revisões até ficar do seu jeito.</p></li>
          <li><h3>Entrega</h3><p>Acompanhamento da execução e todos os arquivos finais.</p></li>
        </ol>
      </div>
    </section>

    <section class="secao" id="depoimentos">
      <div class="wrap depoimentos">
        <figure><blockquote>“Entendeu exatamente o que a gente queria, mesmo quando nem nós sabíamos explicar. O resultado ficou lindo.”</blockquote><figcaption>Camila e Diego — Casa Alameda</figcaption></figure>
        <figure><blockquote>“Organizado, criativo e sempre dentro do prazo. Já estamos planejando o próximo projeto.”</blockquote><figcaption>Roberto — Café Ponto</figcaption></figure>
      </div>
    </section>

    <section class="contato" id="contato">
      <div class="wrap contato-in">
        <h2>Tem um projeto em mente?</h2>
        <div class="contato-acoes">
          <a class="btn btn-wa" href="${whatsLink(v.whatsapp, msg)}" target="_blank" rel="noopener">${icon('wa')}Conversar no WhatsApp</a>
          ${v.email ? `<a class="btn btn-linha" href="mailto:${esc(v.email)}">${icon('mail')}${esc(v.email)}</a>` : ''}
          ${v.ig ? `<a class="btn btn-linha" href="https://instagram.com/${esc(v.ig)}" target="_blank" rel="noopener">${icon('ig')}@${esc(v.ig)}</a>` : ''}
        </div>
      </div>
    </section>
  </main>
  <dialog class="caixa" id="caixa" aria-label="Projeto ampliado"><form method="dialog"><button class="fechar" aria-label="Fechar">${icon('close', 22)}</button></form><img alt=""><div class="caixa-txt"><b></b><span></span></div></dialog>
${footer(v, [['#trabalhos', 'Trabalhos'], ['#sobre', 'Sobre'], ['#processo', 'Processo'], ['#contato', 'Contato']], 'Projetos com cuidado, do primeiro rabisco à entrega.')}  <script src="script.js"></script>
</body>
</html>
`;
    const css = rootVars(v, `  --tinta: ${mix(v.color, '#000000', 0.82)};\n`) + baseCss + footerCss + `
body{font-family:'Figtree',system-ui,sans-serif;color:var(--tinta);background:#fbfbfa}
.topo{background:rgba(251,251,250,.9);backdrop-filter:blur(10px)}
.menu{background:#fbfbfa}@media (min-width:861px){.menu{background:transparent}}
.marca{font-family:'Syne',sans-serif;font-weight:700}
h1,h2,h3,.titulo{font-family:'Syne',sans-serif}
.hero{padding:60px 0 70px}
.hero h1{font-size:clamp(56px,12.5vw,190px);font-weight:800;letter-spacing:-.05em;line-height:.88;color:var(--cor-texto);overflow-wrap:anywhere}
.hero-pe{display:flex;justify-content:space-between;gap:40px;align-items:end;margin-top:40px;flex-wrap:wrap}
.hero-pe>p:first-child{font-size:clamp(20px,2.2vw,26px);max-width:34ch;line-height:1.4}
.hero-local{display:flex;flex-direction:column;align-items:flex-end;text-align:right;color:#6b6b70;gap:2px}
.hero-local .ic{color:var(--cor-texto)}
.filtros{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:24px}
.filtros button{padding:9px 18px;border-radius:999px;border:1.5px solid #dcdcdf;background:transparent;cursor:pointer;font-weight:600}
.filtros button[aria-pressed="true"]{background:var(--tinta);color:#fff;border-color:var(--tinta)}
.grade{display:grid;grid-template-columns:repeat(3,1fr);grid-auto-rows:280px;gap:16px;grid-auto-flow:dense}
.proj{position:relative;padding:0;border:0;border-radius:6px;overflow:hidden;cursor:zoom-in;background:#eee;text-align:left}
.proj[hidden]{display:none}
.proj img{width:100%;height:100%;object-fit:cover;transition:transform .6s cubic-bezier(.2,.7,.2,1)}
.proj:hover img{transform:scale(1.05)}
.proj-info{position:absolute;left:0;right:0;bottom:0;padding:50px 20px 18px;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.65));display:flex;flex-direction:column}
.proj-info b{font-family:'Syne',sans-serif;font-size:22px}
.proj-info small{opacity:.85;font-size:14.5px}
.proj-zoom{position:absolute;top:14px;right:14px;width:38px;height:38px;border-radius:50%;background:#fff;color:#111;display:grid;place-items:center;opacity:0;transition:opacity .2s}
.proj:hover .proj-zoom,.proj:focus-visible .proj-zoom{opacity:1}
.g-alto{grid-row:span 2}.g-largo{grid-column:span 2}
.secao{padding:110px 0}
.secao-cor{background:var(--cor);color:var(--sobre-cor)}
.titulo{font-size:clamp(36px,5vw,64px);font-weight:700;letter-spacing:-.035em;margin-bottom:28px}
.sobre{display:grid;grid-template-columns:.8fr 1.2fr;gap:72px;align-items:center}
.sobre img{border-radius:6px;aspect-ratio:4/5;object-fit:cover;width:100%}
.sobre p{font-size:19px;color:#4b4b52;margin-bottom:16px;max-width:58ch}
.habilidades{display:flex;flex-wrap:wrap;gap:8px;margin-top:26px}
.habilidades span{padding:8px 16px;border-radius:999px;background:var(--cor-suave);color:var(--cor-texto);font-weight:600;font-size:15px}
.processo{list-style:none;counter-reset:p;padding:0;margin:0;display:grid;grid-template-columns:repeat(4,1fr);gap:28px}
.processo li{counter-increment:p;padding-top:26px;border-top:2px solid currentColor}
.processo li::before{content:'0' counter(p);font-family:'Syne',sans-serif;font-weight:800;font-size:16px;opacity:.7}
.processo h3{font-size:26px;margin:10px 0 8px}
.processo p{opacity:.85}
.depoimentos{display:grid;grid-template-columns:1fr 1fr;gap:56px}
.depoimentos figure{margin:0}
.depoimentos blockquote{margin:0;font-family:'Syne',sans-serif;font-size:clamp(22px,2.4vw,30px);font-weight:600;line-height:1.3;letter-spacing:-.015em}
.depoimentos figcaption{margin-top:18px;color:#6b6b70}
.contato{background:var(--tinta);color:#fff;padding:110px 0}
.contato h2{font-size:clamp(44px,8vw,110px);font-weight:800;letter-spacing:-.05em;line-height:.95;max-width:12ch}
.contato-acoes{display:flex;flex-wrap:wrap;gap:12px;margin-top:40px}
.caixa{border:0;padding:0;background:transparent;max-width:min(1100px,94vw);max-height:92vh;overflow:visible}
.caixa::backdrop{background:rgba(10,10,12,.88)}
.caixa img{max-height:80vh;width:auto;margin:auto;border-radius:6px}
.caixa-txt{color:#fff;display:flex;gap:12px;align-items:baseline;margin-top:14px}
.caixa-txt b{font-family:'Syne',sans-serif;font-size:22px}
.caixa .fechar{position:absolute;top:-52px;right:0;width:42px;height:42px;border-radius:50%;border:0;background:#fff;cursor:pointer;display:grid;place-items:center}
.rodape{background:#fbfbfa;border-top:1px solid #e9e9ec}
@media (max-width:900px){
  .grade{grid-template-columns:1fr 1fr;grid-auto-rows:200px}
  .sobre,.depoimentos{grid-template-columns:1fr;gap:40px}
  .processo{grid-template-columns:1fr 1fr}
  .hero-local{align-items:flex-start;text-align:left}
  .secao{padding:80px 0}
}
@media (max-width:560px){.grade{grid-template-columns:1fr}.g-largo{grid-column:auto}.processo{grid-template-columns:1fr}}
`;
    const js = sharedJs(v) + `
// Filtro dos trabalhos
const botoes = document.querySelectorAll('.filtros button');
botoes.forEach((b) => b.addEventListener('click', () => {
  botoes.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  document.querySelectorAll('.proj').forEach((p) => { p.hidden = !!b.dataset.cat && p.dataset.cat !== b.dataset.cat; });
}));
// Abrir o projeto em tela cheia
const caixa = document.getElementById('caixa');
document.querySelectorAll('.proj').forEach((p) => p.addEventListener('click', () => {
  caixa.querySelector('img').src = p.querySelector('img').src;
  caixa.querySelector('img').alt = p.querySelector('img').alt;
  caixa.querySelector('.caixa-txt b').textContent = p.dataset.titulo;
  caixa.querySelector('.caixa-txt span').textContent = p.dataset.desc;
  caixa.showModal();
}));
caixa.addEventListener('click', (e) => { if (e.target === caixa) caixa.close(); });
`;
    return { html, css, js, files: ph.files };
  }

  /* ======================= Catálogo com pedido pelo WhatsApp ======================= */
  function catalogo(t, v) {
    const ph = photos(v);
    const msg = `Olá! Vi o catálogo da ${v.name}.`;
    const products = [
      ['Vestido midi', 'roupas', 149.9, 'P,M,G,GG', true], ['Camisa de linho', 'roupas', 119.9, 'P,M,G,GG'], ['Calça pantalona', 'roupas', 139.9, '36,38,40,42,44'], ['Blusa tricô', 'roupas', 89.9, 'P,M,G'],
      ['Bolsa de palha', 'acessorios', 89.9, 'Único', true], ['Brinco dourado', 'acessorios', 39.9, 'Único'], ['Cinto de couro', 'acessorios', 59.9, 'P,M,G'],
      ['Sandália couro', 'calcados', 159.9, '34,35,36,37,38,39'], ['Tênis branco', 'calcados', 199.9, '34,35,36,37,38,39,40'], ['Mule bege', 'calcados', 129.9, '34,35,36,37,38']
    ];
    const cats = [['', 'Tudo'], ['roupas', 'Roupas'], ['acessorios', 'Acessórios'], ['calcados', 'Calçados']];
    const html = `${head(t, v, `${v.name} — Catálogo`, `Catálogo da ${v.name}${v.city ? ' em ' + v.city : ''}. Escolha e peça pelo WhatsApp.`, 'Store')}
<body id="inicio">
  <a class="pular" href="#produtos">Pular para os produtos</a>
  <p class="aviso">${icon('truck', 16)}Entregamos${v.city ? ' em ' + esc(v.city) + ' e região' : ''} · Pix com 5% de desconto</p>
  <header class="topo">
    <div class="wrap topo-in">
      <a class="marca" href="#inicio"><span class="marca-ic">${esc(v.initial)}</span>${esc(v.name)}</a>
      ${menuBtn()}
      <nav class="menu" id="menu" aria-label="Principal"><a href="#produtos">Produtos</a><a href="#como-comprar">Como comprar</a><a href="#duvidas">Dúvidas</a></nav>
      <button class="sacola-btn" type="button" id="abrir-sacola" aria-label="Abrir sacola">${icon('bag', 22)}<span id="sacola-qtd">0</span></button>
    </div>
  </header>
  <main id="conteudo">
    <section class="hero">
      <div class="wrap hero-in">
        <div class="entra">
          <h1>${esc(v.tagline || 'Peças escolhidas a dedo, para usar todo dia.')}</h1>
          <p>Escolha no catálogo, coloque na sacola e finalize pelo WhatsApp. Simples assim.</p>
          <a class="btn btn-cor" href="#produtos">Ver o catálogo</a>
        </div>
        <img class="entra entra-2" src="${ph.add('catalogo-capa', 'roupa', 0, 'Foto da coleção')}" alt="Nova coleção" width="800" height="600">
      </div>
    </section>

    <section id="produtos" class="wrap produtos">
      <div class="barra">
        <label class="busca">${icon('search', 18)}<span class="sr-only">Buscar</span><input type="search" id="busca" placeholder="Buscar produto"></label>
        <div class="filtros" role="group" aria-label="Categorias">${cats.map(([c, l], i) => `<button type="button" data-cat="${c}" aria-pressed="${i === 0}">${l}</button>`).join('')}</div>
        <label class="ordem"><span class="sr-only">Ordenar</span><select id="ordem"><option value="">Destaques</option><option value="menor">Menor preço</option><option value="maior">Maior preço</option></select></label>
      </div>
      <div class="grade" id="grade">
${products.map(([n, c, p, tam, novo], i) => `        <article class="produto" data-cat="${c}" data-nome="${esc(n)}" data-preco="${p}" data-tamanhos="${tam}" data-ordem="${i}">
          <button class="produto-foto" type="button" aria-label="Ver ${esc(n)}"><img src="${ph.add('produto-' + (i + 1), c === 'acessorios' ? 'bolsa' : c === 'calcados' ? 'sapato' : 'roupa', i, n)}" alt="${esc(n)}" width="800" height="600" loading="lazy">${novo ? '<span class="selo">Novo</span>' : ''}</button>
          <h2>${esc(n)}</h2>
          <p class="preco">${p.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}<small>ou 3x de ${(p / 3).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</small></p>
        </article>`).join('\n')}
      </div>
      <p class="vazio" id="vazio" hidden>Nenhum produto encontrado.</p>
    </section>

    <section class="secao" id="como-comprar">
      <div class="wrap vantagens">
        <div>${icon('bag', 26)}<h3>Escolha e peça</h3><p>Monte a sacola e envie o pedido pelo WhatsApp com os tamanhos.</p></div>
        <div>${icon('card', 26)}<h3>Pague como preferir</h3><p>Pix com 5% de desconto, cartão em até 3x sem juros ou dinheiro na retirada.</p></div>
        <div>${icon('truck', 26)}<h3>Receba em casa</h3><p>Entrega${v.city ? ' em ' + esc(v.city) : ''} em até 2 dias úteis ou retirada na loja.</p></div>
        <div>${icon('refresh', 26)}<h3>Troca fácil</h3><p>Até 7 dias para trocar, sem complicação.</p></div>
      </div>
    </section>

    <section class="secao secao-suave" id="duvidas">
      <div class="wrap duvidas">
        <h2 class="titulo">Dúvidas</h2>
        <div class="faq">
          <details><summary>Como sei meu tamanho?${icon('plus')}</summary><p>Chame no WhatsApp que enviamos as medidas de cada peça. Ajudamos a escolher.</p></details>
          <details><summary>Qual o prazo de entrega?${icon('plus')}</summary><p>Até 2 dias úteis${v.city ? ' em ' + esc(v.city) : ''}. Para outras cidades, enviamos pelos Correios.</p></details>
          <details><summary>Posso trocar?${icon('plus')}</summary><p>Sim, em até 7 dias após o recebimento, com a etiqueta.</p></details>
        </div>
      </div>
    </section>
  </main>

  <dialog class="modal" id="produto" aria-labelledby="pd-nome">
    <form method="dialog" class="modal-in" id="form-produto">
      <button class="fechar" value="cancel" formnovalidate aria-label="Fechar">${icon('close', 22)}</button>
      <img id="pd-foto" alt="">
      <div class="modal-txt">
        <h2 id="pd-nome"></h2><p class="preco" id="pd-preco"></p>
        <fieldset class="tamanhos" id="pd-tamanhos"><legend>Tamanho</legend></fieldset>
        <div class="qtd"><span>Quantidade</span><button type="button" data-q="-1" aria-label="Menos">${icon('minus', 18)}</button><output id="pd-qtd">1</output><button type="button" data-q="1" aria-label="Mais">${icon('plus', 18)}</button></div>
        <button class="btn btn-cor" type="submit" value="ok">${icon('bag')}Colocar na sacola</button>
      </div>
    </form>
  </dialog>
  <dialog class="gaveta" id="sacola" aria-labelledby="sacola-t">
    <form method="dialog" class="gaveta-in" id="form-sacola">
      <header><h2 id="sacola-t">Sua sacola</h2><button class="fechar" value="cancel" formnovalidate aria-label="Fechar">${icon('close', 22)}</button></header>
      <ul class="sacola-itens" id="sacola-itens"></ul>
      <p class="vazio" id="sacola-vazia">Sua sacola está vazia.</p>
      <div class="gaveta-fim">
        <div class="total"><span>Total</span><b id="sacola-total">R$ 0,00</b></div>
        <label>Seu nome<input name="nome" required autocomplete="name"></label>
        <button class="btn btn-wa" type="submit" value="ok">${icon('wa')}Finalizar no WhatsApp</button>
      </div>
    </form>
  </dialog>
${footer(v, [['#produtos', 'Produtos'], ['#como-comprar', 'Como comprar'], ['#duvidas', 'Dúvidas']])}${waFloat(v, msg)}  <script src="script.js"></script>
</body>
</html>
`;
    const css = rootVars(v) + baseCss + footerCss + `
body{font-family:'Onest',system-ui,sans-serif;color:#18181b;background:#fff}
.aviso{display:flex;align-items:center;justify-content:center;gap:8px;padding:9px 16px;background:var(--cor);color:var(--sobre-cor);font-size:14px;font-weight:500;text-align:center}
.topo{background:rgba(255,255,255,.94);backdrop-filter:blur(10px);border-bottom:1px solid #f0f0f2}
.menu{background:#fff}@media (min-width:861px){.menu{background:transparent}}
.sacola-btn{position:relative;width:46px;height:46px;border-radius:50%;border:0;background:#f4f4f5;cursor:pointer;display:grid;place-items:center}
.sacola-btn span{position:absolute;top:-2px;right:-2px;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:var(--destaque);color:var(--sobre-destaque);font-size:12px;font-weight:800;display:grid;place-items:center}
.hero{background:var(--destaque-suave)}
.hero-in{display:grid;grid-template-columns:1fr 1fr;gap:48px;align-items:center;padding:56px 0}
.hero h1{font-size:clamp(38px,5vw,64px);font-weight:800;letter-spacing:-.04em;line-height:1.02}
.hero p{font-size:19px;color:#52525b;margin:18px 0 28px;max-width:40ch}
.hero img{border-radius:24px;aspect-ratio:4/3;object-fit:cover;width:100%}
.produtos{padding:56px 0 40px}
.barra{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:28px}
.busca{display:flex;align-items:center;gap:8px;flex:1;min-width:220px;padding:0 14px;border:1.5px solid #e4e4e7;border-radius:999px}
.busca input{border:0;outline:0;padding:12px 0;width:100%;background:transparent;font-size:16px}
.busca:focus-within{border-color:var(--cor)}
.filtros{display:flex;gap:6px;flex-wrap:wrap}
.filtros button{padding:10px 16px;border-radius:999px;border:0;background:#f4f4f5;cursor:pointer;font-weight:600}
.filtros button[aria-pressed="true"]{background:var(--cor);color:var(--sobre-cor)}
.ordem select{padding:11px 14px;border-radius:999px;border:1.5px solid #e4e4e7;background:#fff}
.grade{display:grid;grid-template-columns:repeat(4,1fr);gap:28px 18px}
.produto[hidden]{display:none}
.produto-foto{position:relative;display:block;width:100%;padding:0;border:0;border-radius:16px;overflow:hidden;cursor:pointer;background:#f4f4f5;margin-bottom:12px}
.produto-foto img{aspect-ratio:4/5;object-fit:cover;width:100%;transition:transform .5s}
.produto-foto:hover img{transform:scale(1.04)}
.selo{position:absolute;top:12px;left:12px;padding:4px 10px;border-radius:999px;background:#fff;font-size:12.5px;font-weight:700}
.produto h2{font-size:16.5px;font-weight:500}
.preco{font-weight:800;font-size:19px;margin-top:2px;display:flex;flex-direction:column}
.preco small{font-weight:400;font-size:13.5px;color:#71717a}
.vazio{color:#71717a;text-align:center;padding:30px 0}
.secao{padding:88px 0}
.secao-suave{background:#fafafa}
.vantagens{display:grid;grid-template-columns:repeat(4,1fr);gap:36px}
.vantagens .ic{color:var(--cor-texto)}
.vantagens h3{font-size:19px;margin:14px 0 6px}
.vantagens p{color:#52525b;font-size:15.5px}
.titulo{font-size:clamp(30px,3.6vw,44px);font-weight:800;letter-spacing:-.03em}
.duvidas{display:grid;grid-template-columns:.7fr 1.3fr;gap:56px}
.fechar{border:0;background:#f4f4f5;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;cursor:pointer}
.modal{border:0;padding:0;border-radius:24px;width:min(860px,94vw);max-height:92vh}
.modal::backdrop,.gaveta::backdrop{background:rgba(9,9,11,.5)}
.modal-in{display:grid;grid-template-columns:1fr 1fr;position:relative}
.modal-in>.fechar{position:absolute;top:14px;right:14px;z-index:1;background:#fff}
.modal img{width:100%;height:100%;aspect-ratio:4/5;object-fit:cover}
.modal-txt{padding:34px 30px;display:flex;flex-direction:column;gap:18px}
.modal h2{font-size:28px;font-weight:800;letter-spacing:-.02em}
.tamanhos{border:0;padding:0;margin:0;display:flex;flex-wrap:wrap;gap:8px}
.tamanhos legend{font-weight:600;margin-bottom:8px}
.tamanhos label{cursor:pointer}
.tamanhos input{position:absolute;opacity:0}
.tamanhos span{display:grid;place-items:center;min-width:48px;height:44px;padding:0 12px;border:1.5px solid #e4e4e7;border-radius:12px;font-weight:600}
.tamanhos input:checked+span{border-color:var(--cor);background:var(--cor);color:var(--sobre-cor)}
.tamanhos input:focus-visible+span{outline:3px solid var(--destaque);outline-offset:2px}
.qtd{display:flex;align-items:center;gap:10px}
.qtd span{font-weight:600;margin-right:auto}
.qtd button{width:40px;height:40px;border-radius:50%;border:1.5px solid #e4e4e7;background:#fff;cursor:pointer;display:grid;place-items:center}
.qtd output{min-width:24px;text-align:center;font-weight:700}
.gaveta{border:0;padding:0;margin:0 0 0 auto;height:100vh;max-height:none;width:min(440px,100vw)}
.gaveta-in{height:100%;display:flex;flex-direction:column;padding:22px}
.gaveta header{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}
.gaveta h2{font-size:24px;font-weight:800}
.sacola-itens{list-style:none;margin:0;padding:0;flex:1;overflow:auto;display:flex;flex-direction:column}
.sacola-itens li{display:grid;grid-template-columns:64px 1fr auto;gap:12px;align-items:center;padding:12px 0;border-bottom:1px solid #f0f0f2}
.sacola-itens img{width:64px;height:80px;object-fit:cover;border-radius:10px}
.sacola-itens small{display:block;color:#71717a}
.sacola-itens button{border:0;background:none;color:#71717a;cursor:pointer;text-decoration:underline;font-size:14px}
.gaveta-fim{display:flex;flex-direction:column;gap:12px;padding-top:16px;border-top:1px solid #f0f0f2}
.gaveta-fim label{display:flex;flex-direction:column;gap:6px;font-weight:600}
.gaveta-fim input{font-weight:400;padding:12px 14px;border:1.5px solid #e4e4e7;border-radius:12px;font-size:16px}
.total{display:flex;justify-content:space-between;font-size:19px}
.rodape{background:#18181b;color:#f4f4f5}
@media (max-width:960px){.grade{grid-template-columns:repeat(2,1fr)}.vantagens{grid-template-columns:1fr 1fr}.hero-in,.duvidas{grid-template-columns:1fr}.modal-in{grid-template-columns:1fr}.modal img{aspect-ratio:4/3}}
@media (max-width:860px){.sacola-btn{order:2}.menu-btn{order:3}}
`;
    const js = sharedJs(v) + `
// Busca, categorias e ordem
const grade = document.getElementById('grade');
const produtos = [...document.querySelectorAll('.produto')];
let categoria = '';
function filtrar() {
  const q = document.getElementById('busca').value.trim().toLowerCase();
  let vis = 0;
  produtos.forEach((p) => { const ok = (!categoria || p.dataset.cat === categoria) && (!q || p.dataset.nome.toLowerCase().includes(q)); p.hidden = !ok; if (ok) vis++; });
  document.getElementById('vazio').hidden = vis > 0;
}
document.querySelectorAll('.filtros button').forEach((b) => b.addEventListener('click', () => {
  categoria = b.dataset.cat;
  document.querySelectorAll('.filtros button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  filtrar();
}));
document.getElementById('busca').addEventListener('input', filtrar);
document.getElementById('ordem').addEventListener('change', (e) => {
  const o = e.target.value;
  produtos.sort((a, b) => o === 'menor' ? a.dataset.preco - b.dataset.preco : o === 'maior' ? b.dataset.preco - a.dataset.preco : a.dataset.ordem - b.dataset.ordem).forEach((p) => grade.appendChild(p));
});

// Janela do produto: tamanho e quantidade
const modal = document.getElementById('produto'), formProduto = document.getElementById('form-produto');
let atual = null, qtd = 1;
produtos.forEach((p) => p.querySelector('.produto-foto').addEventListener('click', () => {
  atual = p; qtd = 1;
  document.getElementById('pd-foto').src = p.querySelector('img').src;
  document.getElementById('pd-nome').textContent = p.dataset.nome;
  document.getElementById('pd-preco').textContent = real(p.dataset.preco);
  document.getElementById('pd-qtd').textContent = qtd;
  document.getElementById('pd-tamanhos').innerHTML = '<legend>Tamanho</legend>' + p.dataset.tamanhos.split(',').map((t, i) => '<label><input type="radio" name="tam" value="' + t + '"' + (i === 0 ? ' checked' : '') + '><span>' + t + '</span></label>').join('');
  modal.showModal();
}));
modal.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => { qtd = Math.max(1, qtd + Number(b.dataset.q)); document.getElementById('pd-qtd').textContent = qtd; }));

// Sacola
const sacola = [];
const gaveta = document.getElementById('sacola');
formProduto.addEventListener('submit', (e) => {
  if (e.submitter && e.submitter.value === 'cancel') return;
  const tam = formProduto.tam.value;
  const ja = sacola.find((x) => x.nome === atual.dataset.nome && x.tam === tam);
  if (ja) ja.qtd += qtd; else sacola.push({ nome: atual.dataset.nome, preco: Number(atual.dataset.preco), tam, qtd, foto: atual.querySelector('img').src });
  desenhar();
});
function desenhar() {
  const n = sacola.reduce((s, x) => s + x.qtd, 0), total = sacola.reduce((s, x) => s + x.qtd * x.preco, 0);
  document.getElementById('sacola-qtd').textContent = n;
  document.getElementById('sacola-total').textContent = real(total);
  document.getElementById('sacola-vazia').hidden = sacola.length > 0;
  document.getElementById('sacola-itens').innerHTML = sacola.map((x, i) => '<li><img src="' + x.foto + '" alt=""><div><b>' + x.nome + '</b><small>Tam. ' + x.tam + ' · ' + x.qtd + 'x</small><button type="button" data-tirar="' + i + '">Remover</button></div><b>' + real(x.qtd * x.preco) + '</b></li>').join('');
}
document.getElementById('sacola-itens').addEventListener('click', (e) => { const b = e.target.closest('[data-tirar]'); if (b) { sacola.splice(Number(b.dataset.tirar), 1); desenhar(); } });
document.getElementById('abrir-sacola').addEventListener('click', () => gaveta.showModal());
document.getElementById('form-sacola').addEventListener('submit', (e) => {
  if (e.submitter && e.submitter.value === 'cancel') return;
  e.preventDefault();
  if (!sacola.length) return;
  const f = e.target; if (!f.reportValidity()) return;
  const total = sacola.reduce((s, x) => s + x.qtd * x.preco, 0);
  abrirWhatsApp('*Pedido — ' + NEGOCIO + '*\\n\\n' + sacola.map((x) => '• ' + x.qtd + 'x ' + x.nome + ' (tam. ' + x.tam + ') — ' + real(x.qtd * x.preco)).join('\\n') + '\\n\\n*Total:* ' + real(total) + '\\n*Nome:* ' + f.nome.value);
  gaveta.close();
});
desenhar();
`;
    return { html, css, js, files: ph.files };
  }

  /* ======================= Painel de controle ======================= */
  function painel(t, v) {
    const nav = [['visao', 'Visão geral', 'M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z'], ['pedidos', 'Pedidos', 'M5 8h14l-1 12H6L5 8ZM9 8V6a3 3 0 0 1 6 0v2'], ['clientes', 'Clientes', 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21c.8-3.6 3.6-6 7-6s6.2 2.4 7 6M17 11a3 3 0 1 0 0-6M22 20c-.5-2.4-2-4.2-4-5'], ['config', 'Configurações', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z']];
    const nIc = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
    const html = `${head(t, v, `${v.name} — Painel`, `Painel de controle da ${v.name}: vendas, pedidos e clientes.`, 'Organization').replace('<html lang="pt-BR">', '<html lang="pt-BR" data-tema="claro">')}
<body>
  <a class="pular" href="#conteudo">Pular para o conteúdo</a>
  <div class="app">
    <aside class="lateral" id="lateral">
      <a class="marca" href="#visao"><span class="marca-ic">${esc(v.initial)}</span>${esc(v.name)}</a>
      <nav class="nav" aria-label="Seções">${nav.map(([id, l, d]) => `<a href="#${id}" data-pagina="${id}">${nIc(d)}<span>${l}</span>${id === 'pedidos' ? '<b class="nav-num" id="nav-pendentes">0</b>' : ''}</a>`).join('')}</nav>
      <div class="lateral-pe"><p>Precisa de ajuda?</p><a class="btn btn-cor" href="${whatsLink(v.whatsapp, 'Olá! Preciso de ajuda com o painel.')}" target="_blank" rel="noopener">${icon('wa', 18)}Suporte</a></div>
    </aside>
    <div class="principal">
      <header class="barra">
        <button class="menu-lado" type="button" aria-label="Abrir menu" aria-controls="lateral" aria-expanded="false">${icon('menu', 22)}</button>
        <label class="busca">${icon('search', 18)}<span class="sr-only">Buscar pedidos</span><input type="search" id="busca-geral" placeholder="Buscar pedido ou cliente…"></label>
        <button class="redondo" type="button" id="tema" aria-label="Alternar modo escuro"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z"/></svg></button>
        <button class="redondo" type="button" aria-label="Notificações"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"/></svg><i class="ponto"></i></button>
        <span class="usuario"><span class="avatar">${esc(v.initial)}</span><span class="usuario-txt"><b>Administrador</b><small>${esc(v.email || v.name)}</small></span></span>
      </header>
      <main id="conteudo">
        <section class="pagina" id="pg-visao" data-pg="visao">
          <div class="titulo-linha"><div><h1>Olá! Aqui está o resumo da ${esc(v.name)}</h1><p class="sub" id="hoje"></p></div>
            <div class="periodo" role="group" aria-label="Período"><button type="button" data-dias="7">7 dias</button><button type="button" data-dias="30" aria-pressed="true">30 dias</button><button type="button" data-dias="90">90 dias</button></div></div>
          <div class="kpis" id="kpis">${[['Faturamento', 'R$ 18.140,00', '▲ 12,4%'], ['Pedidos', '73', '▲ 8,1%'], ['Ticket médio', 'R$ 248,49', '▲ 3,9%'], ['Clientes', '14', '▲ 2,0%']].map(([n, val, d]) => `<div class="kpi"><span>${n}</span><b>${val}</b><small class="sobe">${d} vs. período anterior</small></div>`).join('')}</div>
          <div class="duas">
            <article class="cartao grafico-cartao"><header><h2>Faturamento</h2><span class="sub" id="graf-total"></span></header><div class="grafico" id="grafico"><svg viewBox="0 0 600 260" preserveAspectRatio="none" aria-hidden="true"><path d="M0 200 L60 170 L120 185 L180 140 L240 150 L300 110 L360 125 L420 80 L480 95 L540 60 L600 70 L600 260 L0 260Z" fill="var(--cor-suave)"/><path d="M0 200 L60 170 L120 185 L180 140 L240 150 L300 110 L360 125 L420 80 L480 95 L540 60 L600 70" fill="none" stroke="var(--cor)" stroke-width="3"/></svg><div class="dica" id="dica" hidden></div></div></article>
            <article class="cartao"><header><h2>Mais vendidos</h2></header><ul class="ranking" id="ranking">${[['Combo Família', 100], ['Kit Presente', 82], ['Caixa Degustação', 64], ['Vale-presente', 41]].map(([n, w]) => `<li><span>${n}</span><b></b><span class="trilho"><i style="width:${w}%"></i></span></li>`).join('')}</ul></article>
          </div>
          <article class="cartao"><header><h2>Pedidos recentes</h2><a class="link" href="#pedidos">Ver todos</a></header><div class="tabela-rolar"><table class="tabela" id="recentes"></table></div></article>
        </section>
        <section class="pagina" id="pg-pedidos" data-pg="pedidos" hidden>
          <div class="titulo-linha"><div><h1>Pedidos</h1><p class="sub" id="ped-resumo"></p></div><button class="btn btn-cor" type="button" id="novo-pedido">${icon('plus', 18)}Novo pedido</button></div>
          <article class="cartao">
            <div class="filtros"><label class="busca">${icon('search', 18)}<span class="sr-only">Buscar</span><input type="search" id="ped-busca" placeholder="Buscar por cliente ou número"></label>
              <select id="ped-status" aria-label="Status"><option value="">Todos os status</option><option>Pendente</option><option>Pago</option><option>Enviado</option><option>Entregue</option><option>Cancelado</option></select></div>
            <div class="tabela-rolar"><table class="tabela" id="tabela-pedidos"></table></div>
            <div class="paginacao"><span id="pag-info"></span><div><button class="btn btn-linha" type="button" id="pag-ant">Anterior</button><button class="btn btn-linha" type="button" id="pag-prox">Próxima</button></div></div>
          </article>
        </section>
        <section class="pagina" id="pg-clientes" data-pg="clientes" hidden>
          <div class="titulo-linha"><div><h1>Clientes</h1><p class="sub">Quem mais comprou no período.</p></div></div>
          <div class="clientes" id="clientes"></div>
        </section>
        <section class="pagina" id="pg-config" data-pg="config" hidden>
          <div class="titulo-linha"><div><h1>Configurações</h1><p class="sub">Dados do negócio usados no painel.</p></div></div>
          <form class="cartao form" id="form-config">
            <label>Nome do negócio<input name="nome" value="${esc(v.name)}"></label>
            <label>Meta de faturamento do mês (R$)<input name="meta" type="number" min="0" step="100" value="30000"></label>
            <label class="linha-chk"><input type="checkbox" name="escuro"> Usar modo escuro</label>
            <button class="btn btn-cor" type="submit">Salvar</button><p class="nota" id="config-ok" hidden>Salvo neste navegador.</p>
          </form>
        </section>
      </main>
    </div>
  </div>
  <dialog class="modal" id="modal-pedido" aria-labelledby="modal-t">
    <form method="dialog" id="form-pedido">
      <header><h2 id="modal-t">Novo pedido</h2><button class="redondo" value="cancel" formnovalidate aria-label="Fechar">${icon('close', 20)}</button></header>
      <label>Cliente<input name="cliente" required autocomplete="off"></label>
      <label>Produto<select name="produto" id="sel-produto"></select></label>
      <div class="duas-col"><label>Quantidade<input name="qtd" type="number" min="1" value="1" required></label><label>Status<select name="status"><option>Pendente</option><option>Pago</option><option>Enviado</option></select></label></div>
      <button class="btn btn-cor" type="submit" value="ok">Salvar pedido</button>
    </form>
  </dialog>
  <script src="script.js"></script>
</body>
</html>
`;
    const css = rootVars(v) + baseCss + `
:root{--fundo:#f5f6f8;--superficie:#fff;--linha:#e7e9ee;--tinta:#151821;--apagado:#667085;--ok:#12a150;--ruim:#d92d20}
[data-tema="escuro"]{--fundo:#0e1015;--superficie:#161920;--linha:#262a33;--tinta:#e8eaf0;--apagado:#98a2b3;--cor-suave:color-mix(in srgb,var(--cor) 22%,#161920)}
body{font-family:'Geist',system-ui,sans-serif;background:var(--fundo);color:var(--tinta);font-size:15px;font-variant-numeric:tabular-nums}
.app{display:grid;grid-template-columns:248px minmax(0,1fr);min-height:100vh}
.principal{min-width:0}
.lateral{position:sticky;top:0;height:100vh;display:flex;flex-direction:column;gap:22px;padding:20px 14px;background:var(--superficie);border-right:1px solid var(--linha)}
.lateral .marca{padding:0 8px;font-size:17px}
.nav{display:flex;flex-direction:column;gap:2px}
.nav a{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;text-decoration:none;color:var(--apagado);font-weight:500}
.nav a:hover{background:var(--fundo);color:var(--tinta)}
.nav a.ativo{background:var(--cor-suave);color:var(--cor-texto)}
[data-tema="escuro"] .nav a.ativo{color:var(--tinta)}
.nav-num{margin-left:auto;font-size:12px;padding:1px 8px;border-radius:10px;background:var(--destaque);color:var(--sobre-destaque)}
.lateral-pe{margin-top:auto;padding:16px;border-radius:14px;background:var(--fundo);display:flex;flex-direction:column;gap:10px;font-size:14px}
.lateral-pe .btn{min-height:40px}
.barra{position:sticky;top:0;z-index:20;display:flex;align-items:center;gap:12px;padding:14px 28px;background:color-mix(in srgb,var(--fundo) 88%,transparent);backdrop-filter:blur(8px)}
.busca{display:flex;align-items:center;gap:8px;flex:1;max-width:420px;padding:0 14px;height:42px;border:1px solid var(--linha);border-radius:12px;background:var(--superficie);color:var(--apagado)}
.busca input{border:0;outline:0;background:transparent;width:100%;color:var(--tinta)}
.busca:focus-within{border-color:var(--cor)}
.redondo{position:relative;width:42px;height:42px;border-radius:12px;border:1px solid var(--linha);background:var(--superficie);display:grid;place-items:center;cursor:pointer;color:var(--tinta);flex:none}
.redondo:first-of-type{margin-left:auto}
.ponto{position:absolute;top:9px;right:10px;width:8px;height:8px;border-radius:50%;background:var(--ruim);box-shadow:0 0 0 2px var(--superficie)}
.usuario{display:flex;align-items:center;gap:10px}
.avatar{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:var(--cor);color:var(--sobre-cor);font-weight:700}
.usuario-txt{display:flex;flex-direction:column;line-height:1.25}.usuario-txt small{color:var(--apagado);font-size:12.5px}
.menu-lado{display:none;width:42px;height:42px;border:0;background:transparent;cursor:pointer;color:var(--tinta)}
main{padding:8px 28px 40px;display:block}
.pagina{display:flex;flex-direction:column;gap:20px}
.titulo-linha{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap}
h1{font-size:26px;font-weight:700;letter-spacing:-.02em}
.sub{color:var(--apagado);font-size:14px;margin-top:4px}
.periodo{display:flex;padding:4px;border-radius:12px;background:var(--superficie);border:1px solid var(--linha)}
.periodo button{border:0;background:transparent;padding:8px 14px;border-radius:9px;cursor:pointer;font-weight:500;color:var(--apagado)}
.periodo button[aria-pressed="true"]{background:var(--cor);color:var(--sobre-cor)}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}
.kpi{background:var(--superficie);border:1px solid var(--linha);border-radius:16px;padding:18px 20px;display:flex;flex-direction:column;gap:6px}
.kpi span{color:var(--apagado);font-size:13.5px;font-weight:500}
.kpi b{font-size:28px;letter-spacing:-.02em}
.kpi small{font-size:13px;font-weight:600}.sobe{color:var(--ok)}.desce{color:var(--ruim)}
.kpi .barra-meta{height:6px;border-radius:3px;background:var(--fundo);overflow:hidden;margin-top:4px}.kpi .barra-meta i{display:block;height:100%;background:var(--destaque)}
.duas{display:grid;grid-template-columns:1.7fr 1fr;gap:16px}
.cartao{background:var(--superficie);border:1px solid var(--linha);border-radius:16px;padding:20px}
.cartao>header{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:14px}
.cartao h2{font-size:16.5px;font-weight:600}
.link{color:var(--cor-texto);font-weight:600;text-decoration:none;font-size:14px}
[data-tema="escuro"] .link{color:var(--destaque)}
.grafico{position:relative;height:260px}
.grafico svg{width:100%;height:100%;overflow:visible}
.grafico .eixo{stroke:var(--linha)}
.grafico text{fill:var(--apagado);font-size:11px;font-family:inherit}
.dica{position:absolute;pointer-events:none;background:var(--tinta);color:var(--fundo);padding:6px 10px;border-radius:8px;font-size:12.5px;white-space:nowrap;transform:translate(-50%,-120%)}
.ranking{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:14px}
.ranking li{display:grid;grid-template-columns:1fr auto;gap:6px 12px;font-size:14px}
.ranking .trilho{grid-column:1/-1;height:8px;border-radius:4px;background:var(--fundo);overflow:hidden}
.ranking .trilho i{display:block;height:100%;border-radius:4px;background:var(--cor)}
.tabela-rolar{overflow-x:auto}
.tabela{width:100%;border-collapse:collapse;font-size:14px;min-width:640px}
.tabela th{text-align:left;font-weight:500;color:var(--apagado);font-size:13px;padding:10px 12px;border-bottom:1px solid var(--linha);white-space:nowrap}
.tabela th button{all:unset;cursor:pointer}.tabela th button:hover{color:var(--tinta)}
.tabela td{padding:12px;border-bottom:1px solid var(--linha);white-space:nowrap}
.tabela tr:last-child td{border-bottom:0}
.tabela td.num{text-align:right}.tabela th.num{text-align:right}
.selo{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:999px;font-size:12.5px;font-weight:600}
.selo::before{content:'';width:6px;height:6px;border-radius:50%;background:currentColor}
.s-Pendente{background:#fff4e5;color:#b54708}.s-Pago{background:#e8f1ff;color:#175cd3}.s-Enviado{background:#f4ebff;color:#6941c6}.s-Entregue{background:#e7f8ee;color:#067647}.s-Cancelado{background:#fdecec;color:#b42318}
[data-tema="escuro"] .selo{background:rgba(255,255,255,.07)}
.vazio{color:var(--apagado);text-align:center;padding:24px}
.filtros{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px}
.filtros select,.form input,.form select,.modal input,.modal select{height:42px;padding:0 12px;border:1px solid var(--linha);border-radius:10px;background:var(--superficie);color:var(--tinta)}
.paginacao{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:14px;color:var(--apagado);font-size:14px}
.paginacao .btn{min-height:38px;padding:6px 14px;margin-left:6px}
.btn-linha{color:var(--tinta)}
.clientes{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px}
.cliente{background:var(--superficie);border:1px solid var(--linha);border-radius:16px;padding:18px;display:flex;gap:14px;align-items:center}
.cliente .avatar{background:var(--destaque);color:var(--sobre-destaque)}
.cliente div{display:flex;flex-direction:column}.cliente small{color:var(--apagado)}
.form{display:flex;flex-direction:column;gap:16px;max-width:520px}
.form label,.modal label{display:flex;flex-direction:column;gap:6px;font-weight:500;font-size:14px}
.linha-chk{flex-direction:row!important;align-items:center}
.nota{color:var(--ok);font-size:14px}
.modal{border:0;border-radius:18px;padding:0;width:min(460px,94vw);background:var(--superficie);color:var(--tinta)}
.modal::backdrop{background:rgba(10,12,16,.55)}
.modal form{display:flex;flex-direction:column;gap:14px;padding:22px}
.modal header{display:flex;justify-content:space-between;align-items:center}
.modal h2{font-size:19px}
.duas-col{display:grid;grid-template-columns:1fr 1fr;gap:12px}
@media (max-width:1100px){.kpis{grid-template-columns:repeat(2,1fr)}.duas{grid-template-columns:1fr}}
@media (max-width:860px){
  .app{grid-template-columns:minmax(0,1fr)}
  .lateral{position:fixed;z-index:40;left:0;top:0;width:260px;transform:translateX(-100%);transition:transform .2s}
  .lateral.aberta{transform:none;box-shadow:0 0 40px rgba(0,0,0,.25)}
  .menu-lado{display:grid;place-items:center}
  .usuario-txt{display:none}
  .barra,main{padding-left:16px;padding-right:16px}
}
@media (max-width:520px){.kpis{grid-template-columns:1fr}.busca{display:none}.redondo:first-of-type{margin-left:auto}}
`;
    const js = `// Dados do cliente — troque aqui
const WHATSAPP = '${v.whatsapp}'; // número do suporte

// Painel de controle — dados de exemplo gerados no navegador.
// Para usar de verdade, troque a função gerarPedidos() por uma chamada à sua API ou planilha.
const PRODUTOS = [['Kit Presente', 189.9], ['Caixa Degustação', 129.9], ['Assinatura Mensal', 89.9], ['Vale-presente', 100], ['Combo Família', 249.9], ['Produto Avulso', 49.9]];
const NOMES = ['Ana Souza', 'Bruno Lima', 'Carla Mendes', 'Diego Rocha', 'Elisa Prado', 'Fábio Nunes', 'Gabriela Reis', 'Heitor Alves', 'Isabela Costa', 'João Pedro', 'Karina Melo', 'Lucas Ferreira', 'Marina Dias', 'Nicolas Pires', 'Olívia Barros'];
const STATUS = ['Entregue', 'Entregue', 'Entregue', 'Entregue', 'Enviado', 'Pago', 'Cancelado'];
const CHAVE = 'painel-pedidos-v1';
const real = (n) => Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dataBR = (d) => new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });

// gerador previsível: os números de exemplo são sempre os mesmos
let semente = 7;
const aleatorio = () => { semente = (semente * 16807) % 2147483647; return (semente - 1) / 2147483646; };
function gerarPedidos() {
  const lista = [], agora = Date.now();
  for (let i = 0; i < 260; i++) {
    const dia = Math.floor(aleatorio() ** 1.08 * 120);
    const [produto, preco] = PRODUTOS[Math.floor(aleatorio() * PRODUTOS.length)];
    const qtd = 1 + Math.floor(aleatorio() * 3);
    lista.push({ id: 1000 + 260 - i, cliente: NOMES[Math.floor(aleatorio() * NOMES.length)], produto, qtd, total: +(preco * qtd).toFixed(2), status: dia < 2 && aleatorio() < 0.6 ? 'Pendente' : dia < 6 && aleatorio() < 0.5 ? 'Pago' : STATUS[Math.floor(aleatorio() * STATUS.length)], data: agora - dia * 86400000 - Math.floor(aleatorio() * 86400000) });
  }
  return lista.sort((a, b) => b.data - a.data);
}
let pedidos;
try { pedidos = JSON.parse(localStorage.getItem(CHAVE)) || gerarPedidos(); } catch { pedidos = gerarPedidos(); }
const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(pedidos)); } catch {} };
let config = { meta: 30000, escuro: false };
try { Object.assign(config, JSON.parse(localStorage.getItem('painel-config') || '{}')); } catch {}

// tema
const raiz = document.documentElement;
function aplicarTema() { raiz.dataset.tema = config.escuro ? 'escuro' : 'claro'; }
aplicarTema();
document.getElementById('tema').addEventListener('click', () => { config.escuro = !config.escuro; aplicarTema(); try { localStorage.setItem('painel-config', JSON.stringify(config)); } catch {} desenharGrafico(); });

// navegação entre páginas pelo endereço (#pedidos, #clientes…)
const lateral = document.getElementById('lateral'), botaoLado = document.querySelector('.menu-lado');
function mostrar() {
  const pg = (location.hash || '#visao').slice(1);
  document.querySelectorAll('.pagina').forEach((s) => { s.hidden = s.dataset.pg !== pg; });
  if (!document.querySelector('.pagina:not([hidden])')) document.getElementById('pg-visao').hidden = false;
  document.querySelectorAll('.nav a').forEach((a) => a.classList.toggle('ativo', a.dataset.pagina === pg));
  lateral.classList.remove('aberta'); botaoLado.setAttribute('aria-expanded', 'false');
  if (pg === 'visao') desenharGrafico();
}
addEventListener('hashchange', mostrar);
botaoLado.addEventListener('click', () => { const a = lateral.classList.toggle('aberta'); botaoLado.setAttribute('aria-expanded', String(a)); });

// visão geral
let dias = 30;
const noPeriodo = (p, ini, fim) => p.data >= ini && p.data < fim && p.status !== 'Cancelado';
function resumo() {
  const fim = Date.now(), ini = fim - dias * 86400000, iniAnt = ini - dias * 86400000;
  const atual = pedidos.filter((p) => noPeriodo(p, ini, fim)), ant = pedidos.filter((p) => noPeriodo(p, iniAnt, ini));
  const soma = (l) => l.reduce((s, p) => s + p.total, 0);
  const clientes = (l) => new Set(l.map((p) => p.cliente)).size;
  const variacao = (a, b) => (b ? ((a - b) / b) * 100 : 0);
  const fat = soma(atual), fatAnt = soma(ant);
  const itens = [
    ['Faturamento', real(fat), variacao(fat, fatAnt)],
    ['Pedidos', atual.length, variacao(atual.length, ant.length)],
    ['Ticket médio', real(atual.length ? fat / atual.length : 0), variacao(atual.length ? fat / atual.length : 0, ant.length ? fatAnt / ant.length : 0)],
    ['Clientes', clientes(atual), variacao(clientes(atual), clientes(ant))]
  ];
  const doMes = soma(pedidos.filter((p) => p.status !== 'Cancelado' && new Date(p.data).getMonth() === new Date().getMonth() && new Date(p.data).getFullYear() === new Date().getFullYear()));
  document.getElementById('kpis').innerHTML = itens.map(([n, val, d]) => '<div class="kpi"><span>' + n + '</span><b>' + val + '</b><small class="' + (d >= 0 ? 'sobe' : 'desce') + '">' + (d >= 0 ? '▲ ' : '▼ ') + Math.abs(d).toFixed(1).replace('.', ',') + '% vs. período anterior</small></div>').join('') +
    '';
  document.getElementById('kpis').firstElementChild.insertAdjacentHTML('beforeend', '<div class="barra-meta" title="Meta do mês"><i style="width:' + Math.min(100, (doMes / config.meta) * 100).toFixed(0) + '%"></i></div><small style="color:var(--apagado);font-weight:500">' + Math.round((doMes / config.meta) * 100) + '% da meta do mês</small>');
  const porProduto = {};
  atual.forEach((p) => { porProduto[p.produto] = (porProduto[p.produto] || 0) + p.total; });
  const rank = Object.entries(porProduto).sort((a, b) => b[1] - a[1]).slice(0, 5), max = rank[0] ? rank[0][1] : 1;
  document.getElementById('ranking').innerHTML = rank.map(([n, val]) => '<li><span>' + n + '</span><b>' + real(val) + '</b><span class="trilho"><i style="width:' + ((val / max) * 100).toFixed(0) + '%"></i></span></li>').join('') || '<li class="vazio">Sem vendas no período.</li>';
  document.getElementById('graf-total').textContent = real(fat) + ' em ' + dias + ' dias';
  document.getElementById('recentes').innerHTML = cabecalho(false) + pedidos.slice(0, 6).map(linha).join('');
  document.getElementById('nav-pendentes').textContent = pedidos.filter((p) => p.status === 'Pendente').length;
  desenharGrafico();
}
document.querySelectorAll('.periodo button').forEach((b) => b.addEventListener('click', () => { dias = Number(b.dataset.dias); document.querySelectorAll('.periodo button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); resumo(); }));

// gráfico de área em SVG (sem biblioteca)
function desenharGrafico() {
  const caixa = document.getElementById('grafico'); if (!caixa.offsetWidth) return;
  const W = caixa.offsetWidth, H = caixa.offsetHeight, m = { e: 54, d: 10, t: 10, b: 26 };
  const passo = dias > 30 ? 7 : 1, n = Math.ceil(dias / passo), inicio = Date.now() - dias * 86400000;
  const pontos = Array.from({ length: n }, (_, i) => {
    const a = inicio + i * passo * 86400000, b = a + passo * 86400000;
    return { data: a, valor: pedidos.filter((p) => noPeriodo(p, a, b)).reduce((s, p) => s + p.total, 0) };
  });
  const max = Math.max(...pontos.map((p) => p.valor), 1) * 1.15;
  const x = (i) => m.e + (i / Math.max(1, n - 1)) * (W - m.e - m.d), y = (val) => m.t + (1 - val / max) * (H - m.t - m.b);
  const linha = pontos.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.valor).toFixed(1)).join(' ');
  const area = linha + ' L' + x(n - 1) + ' ' + y(0) + ' L' + x(0) + ' ' + y(0) + ' Z';
  const cor = getComputedStyle(raiz).getPropertyValue('--cor').trim();
  let grade = '';
  for (let k = 0; k <= 4; k++) { const val = (max / 4) * k; grade += '<line class="eixo" x1="' + m.e + '" x2="' + (W - m.d) + '" y1="' + y(val) + '" y2="' + y(val) + '"/><text x="' + (m.e - 8) + '" y="' + (y(val) + 4) + '" text-anchor="end">' + (val >= 1000 ? (val / 1000).toFixed(1).replace('.', ',') + ' mil' : Math.round(val)) + '</text>'; }
  const rotulos = pontos.map((p, i) => (i % Math.ceil(n / Math.max(2, Math.min(6, Math.floor(W / 95)))) === 0 ? '<text x="' + x(i) + '" y="' + (H - 6) + '" text-anchor="middle">' + dataBR(p.data) + '</text>' : '')).join('');
  caixa.querySelector('svg')?.remove();
  caixa.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Gráfico de faturamento"><defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + cor + '" stop-opacity=".28"/><stop offset="1" stop-color="' + cor + '" stop-opacity="0"/></linearGradient></defs>' + grade + rotulos + '<path d="' + area + '" fill="url(#ga)"/><path d="' + linha + '" fill="none" stroke="' + cor + '" stroke-width="2.5" stroke-linejoin="round"/><circle id="marca-ponto" r="5" fill="' + cor + '" stroke="#fff" stroke-width="2" style="display:none"/></svg>');
  const svg = caixa.querySelector('svg'), dica = document.getElementById('dica'), bola = svg.querySelector('#marca-ponto');
  svg.onmousemove = (e) => {
    const r = svg.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left - m.e) / (W - m.e - m.d)) * (n - 1))));
    bola.style.display = ''; bola.setAttribute('cx', x(i)); bola.setAttribute('cy', y(pontos[i].valor));
    dica.hidden = false; dica.style.left = x(i) + 'px'; dica.style.top = y(pontos[i].valor) + 'px';
    dica.textContent = dataBR(pontos[i].data) + (passo > 1 ? ' (semana)' : '') + ': ' + real(pontos[i].valor);
  };
  svg.onmouseleave = () => { dica.hidden = true; bola.style.display = 'none'; };
}
addEventListener('resize', () => { clearTimeout(window.__r); window.__r = setTimeout(desenharGrafico, 120); });

// tabela de pedidos com busca, filtro, ordem e páginas
let ordem = { campo: 'data', dir: -1 }, pagina = 0;
const POR_PAGINA = 10;
function cabecalho(ordenavel) {
  const th = (campo, rot, num) => '<th' + (num ? ' class="num"' : '') + '>' + (ordenavel ? '<button type="button" data-ordem="' + campo + '">' + rot + (ordem.campo === campo ? (ordem.dir > 0 ? ' ↑' : ' ↓') : '') + '</button>' : rot) + '</th>';
  return '<thead><tr>' + th('id', 'Pedido') + th('cliente', 'Cliente') + th('produto', 'Produto') + th('data', 'Data') + th('status', 'Status') + th('total', 'Total', true) + '</tr></thead>';
}
const linha = (p) => '<tr><td>#' + p.id + '</td><td>' + p.cliente + '</td><td>' + p.produto + (p.qtd > 1 ? ' × ' + p.qtd : '') + '</td><td>' + dataBR(p.data) + '</td><td><span class="selo s-' + p.status + '">' + p.status + '</span></td><td class="num">' + real(p.total) + '</td></tr>';
function tabelaPedidos() {
  const q = (document.getElementById('ped-busca').value || document.getElementById('busca-geral').value).trim().toLowerCase();
  const st = document.getElementById('ped-status').value;
  const lista = pedidos.filter((p) => (!st || p.status === st) && (!q || (p.cliente + ' #' + p.id).toLowerCase().includes(q)))
    .sort((a, b) => (a[ordem.campo] > b[ordem.campo] ? 1 : a[ordem.campo] < b[ordem.campo] ? -1 : 0) * ordem.dir);
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA)); pagina = Math.min(pagina, paginas - 1);
  const parte = lista.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA);
  document.getElementById('tabela-pedidos').innerHTML = cabecalho(true) + '<tbody>' + (parte.map(linha).join('') || '<tr><td colspan="6" class="vazio">Nenhum pedido encontrado.</td></tr>') + '</tbody>';
  document.getElementById('pag-info').textContent = lista.length ? (pagina * POR_PAGINA + 1) + '–' + Math.min(lista.length, (pagina + 1) * POR_PAGINA) + ' de ' + lista.length : '';
  document.getElementById('pag-ant').disabled = pagina === 0; document.getElementById('pag-prox').disabled = pagina >= paginas - 1;
  document.getElementById('ped-resumo').textContent = pedidos.length + ' pedidos, ' + pedidos.filter((p) => p.status === 'Pendente').length + ' pendentes';
}
document.getElementById('tabela-pedidos').addEventListener('click', (e) => { const b = e.target.closest('[data-ordem]'); if (!b) return; ordem = { campo: b.dataset.ordem, dir: ordem.campo === b.dataset.ordem ? -ordem.dir : 1 }; tabelaPedidos(); });
['ped-busca', 'ped-status'].forEach((id) => document.getElementById(id).addEventListener('input', () => { pagina = 0; tabelaPedidos(); }));
document.getElementById('busca-geral').addEventListener('input', () => { if (location.hash !== '#pedidos') location.hash = '#pedidos'; pagina = 0; tabelaPedidos(); });
document.getElementById('pag-ant').addEventListener('click', () => { pagina--; tabelaPedidos(); });
document.getElementById('pag-prox').addEventListener('click', () => { pagina++; tabelaPedidos(); });

// novo pedido
const modal = document.getElementById('modal-pedido'), formPedido = document.getElementById('form-pedido');
document.getElementById('sel-produto').innerHTML = PRODUTOS.map(([n, p]) => '<option value="' + n + '">' + n + ' — ' + real(p) + '</option>').join('');
document.getElementById('novo-pedido').addEventListener('click', () => { formPedido.reset(); modal.showModal(); });
formPedido.addEventListener('submit', (e) => {
  if (e.submitter && e.submitter.value === 'cancel') return;
  const d = new FormData(formPedido), preco = PRODUTOS.find((p) => p[0] === d.get('produto'))[1];
  pedidos.unshift({ id: Math.max(...pedidos.map((p) => p.id)) + 1, cliente: d.get('cliente').trim(), produto: d.get('produto'), qtd: Number(d.get('qtd')), total: +(preco * Number(d.get('qtd'))).toFixed(2), status: d.get('status'), data: Date.now() });
  salvar(); atualizarTudo();
});

// clientes
function listaClientes() {
  const por = {};
  pedidos.filter((p) => p.status !== 'Cancelado').forEach((p) => { const c = por[p.cliente] || (por[p.cliente] = { total: 0, n: 0, ultimo: 0 }); c.total += p.total; c.n++; c.ultimo = Math.max(c.ultimo, p.data); });
  document.getElementById('clientes').innerHTML = Object.entries(por).sort((a, b) => b[1].total - a[1].total).map(([n, c]) => '<div class="cliente"><span class="avatar">' + n[0] + '</span><div><b>' + n + '</b><small>' + c.n + ' pedidos · ' + real(c.total) + '</small><small>Último: ' + dataBR(c.ultimo) + '</small></div></div>').join('');
}

// configurações
const formConfig = document.getElementById('form-config');
formConfig.meta.value = config.meta; formConfig.escuro.checked = config.escuro;
formConfig.addEventListener('submit', (e) => {
  e.preventDefault();
  config.meta = Number(formConfig.meta.value) || 0; config.escuro = formConfig.escuro.checked;
  try { localStorage.setItem('painel-config', JSON.stringify(config)); } catch {}
  aplicarTema(); document.getElementById('config-ok').hidden = false; resumo();
});

function atualizarTudo() { resumo(); tabelaPedidos(); listaClientes(); }
document.getElementById('hoje').textContent = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
atualizarTudo(); mostrar();
`;
    return { html: html.replace(`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${t.font}&display=swap">`, `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${t.font}&display=swap">`), css, js, files: {} };
  }

  /* ======================= Blog ======================= */
  function blog(t, v) {
    const ph = photos(v);
    const posts = [
      ['como-comecar', 'Dicas', 'Como começar sem complicar', 'Um passo a passo simples para quem está dando os primeiros passos e não sabe por onde começar.', 6, ['Todo começo parece maior do que realmente é. O segredo é dividir o caminho em partes pequenas e dar um passo de cada vez.', 'Comece pelo básico: defina o que você quer alcançar nas próximas quatro semanas. Escreva em uma frase. Se não couber numa frase, ainda está grande demais.', 'Depois, escolha uma única ação para fazer hoje. Não precisa ser perfeita, precisa ser feita. A constância vence a intensidade.', 'Por fim, reserve cinco minutos no fim da semana para olhar o que deu certo e o que pode melhorar. É assim que pequenos ajustes viram grandes resultados.']],
      ['bastidores', 'Bastidores', 'Um dia na nossa rotina', 'Mostramos como funciona o nosso dia, do primeiro café ao último atendimento.', 4, ['Muita gente pergunta como é o dia a dia por aqui. Então resolvemos abrir as portas e contar.', 'A manhã começa cedo, com a organização da agenda e a separação dos materiais. Cada detalhe é conferido antes do primeiro cliente chegar.', 'À tarde, o ritmo acelera. É quando acontece a maior parte dos atendimentos e também quando surgem as melhores conversas.', 'No fim do dia, fazemos uma pequena reunião para combinar o dia seguinte. Simples, mas faz toda a diferença.']],
      ['erros-comuns', 'Dicas', '5 erros comuns (e como evitar)', 'Os deslizes que mais vemos acontecer e o jeito certo de fazer desde o início.', 7, ['Errar faz parte, mas alguns erros podem ser evitados com um pouco de informação.', '1. Deixar para a última hora. Planejar com antecedência economiza dinheiro e dor de cabeça.', '2. Escolher só pelo preço. O barato pode sair caro quando a qualidade não acompanha.', '3. Não pedir referências. Converse com quem já contratou e veja trabalhos anteriores.', '4. Não registrar o combinado. Tudo por escrito evita mal-entendidos.', '5. Esquecer da manutenção. Cuidar depois é o que faz o resultado durar.']],
      ['novidades-do-mes', 'Novidades', 'O que chegou de novo este mês', 'Lançamentos, melhorias e uma surpresa para quem acompanha o blog.', 3, ['Este mês foi movimentado por aqui! Preparamos várias novidades pensando em você.', 'A principal delas é um novo serviço que muita gente vinha pedindo. Agora está disponível com condições especiais de lançamento.', 'Também melhoramos o atendimento pelo WhatsApp, com respostas mais rápidas e horários estendidos.', 'E para quem leu até aqui: mencione este post no atendimento e ganhe um desconto especial.']],
      ['historia', 'Bastidores', 'Como tudo começou', 'A história por trás do nosso negócio, contada por quem estava lá desde o primeiro dia.', 5, ['Tudo começou com uma ideia simples e muita vontade de fazer diferente.', 'Nos primeiros meses, éramos só nós e uma lista de contatos de amigos. Cada cliente era uma conquista comemorada.', 'Com o tempo, o boca a boca fez o trabalho dele. Clientes indicaram clientes, e o negócio cresceu de forma natural.', 'Hoje olhamos para trás com orgulho e para frente com ainda mais vontade. Obrigado por fazer parte dessa história.']],
      ['perguntas', 'Dicas', 'Respondemos as perguntas mais frequentes', 'Juntamos as dúvidas que mais recebemos e respondemos tudo num lugar só.', 6, ['Recebemos muitas perguntas parecidas, então reunimos as principais neste post.', 'Quanto tempo leva? Depende do que você precisa, mas a maioria dos casos é resolvida em poucos dias.', 'Como funciona o pagamento? Aceitamos Pix, cartão e dinheiro, com parcelamento em alguns casos.', 'Atendem em outras cidades? Sim, consulte a disponibilidade pelo WhatsApp.']]
    ];
    const cats = [...new Set(posts.map((p) => p[1]))];
    const hoje = new Date();
    const dataPost = (i) => { const d = new Date(hoje); d.setDate(d.getDate() - i * 9 - 2); return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }); };
    const imgs = posts.map((p, i) => ph.add('post-' + (i + 1), ['servico', 'pessoa', 'moldura', 'predio', 'pessoa', 'servico'][i], i, 'Imagem do post'));
    const card = (p, i) => `<article class="post" data-cat="${esc(p[1])}" data-busca="${esc((p[2] + ' ' + p[3]).toLowerCase())}"><a href="#post/${p[0]}"><img src="${imgs[i]}" alt="" width="800" height="600" loading="lazy"><span class="cat">${esc(p[1])}</span><h3>${esc(p[2])}</h3><p>${esc(p[3])}</p><small>${dataPost(i)} · ${p[4]} min de leitura</small></a></article>`;
    const html = `${head(t, v, `Blog — ${v.name}`, v.tagline || `Dicas, novidades e bastidores da ${v.name}.`, 'Blog')}
<body id="inicio">
  <a class="pular" href="#conteudo">Pular para o conteúdo</a>
  <header class="topo">
    <div class="wrap topo-in">
      <a class="marca" href="#inicio"><span class="marca-ic">${esc(v.initial)}</span>${esc(v.name)}</a>
      ${menuBtn()}
      <nav class="menu" id="menu" aria-label="Principal"><a href="#artigos">Artigos</a><a href="#sobre">Sobre</a><a href="#newsletter">Newsletter</a></nav>
    </div>
  </header>
  <main id="conteudo">
    <div id="lista">
      <section class="wrap destaque">
        <a class="destaque-link" href="#post/${posts[0][0]}">
          <img src="${imgs[0]}" alt="" width="800" height="600">
          <div><span class="cat">${esc(posts[0][1])} · Destaque</span><h1>${esc(posts[0][2])}</h1><p>${esc(posts[0][3])}</p><small>${dataPost(0)} · ${posts[0][4]} min de leitura</small></div>
        </a>
      </section>
      <section class="wrap" id="artigos">
        <div class="barra-filtro"><div class="filtros" role="group" aria-label="Categorias"><button type="button" data-cat="" aria-pressed="true">Todos</button>${cats.map((c) => `<button type="button" data-cat="${esc(c)}" aria-pressed="false">${esc(c)}</button>`).join('')}</div>
          <label class="busca">${icon('search', 18)}<span class="sr-only">Buscar</span><input type="search" id="busca" placeholder="Buscar no blog"></label></div>
        <div class="grade">${posts.slice(1).map((p, i) => card(p, i + 1)).join('')}</div>
        <p class="vazio" id="vazio" hidden>Nenhum artigo encontrado.</p>
      </section>
    </div>
    <article class="wrap leitura" id="leitura" hidden></article>
    <section class="sobre wrap" id="sobre">
      <span class="sobre-av">${esc(v.initial)}</span>
      <div><h2>Sobre a ${esc(v.name)}</h2><p>${esc(v.tagline || 'Aqui compartilhamos o que aprendemos no dia a dia: dicas práticas, novidades e os bastidores do nosso trabalho.')}${v.city ? ' Direto de ' + esc(v.city) + '.' : ''}</p>${contactList(v, 'contatos sobre-contatos')}</div>
    </section>
    <section class="news" id="newsletter">
      <div class="wrap news-in">
        <div><h2>Receba os próximos posts</h2><p>Um aviso no WhatsApp quando sair artigo novo. Sem spam, só conteúdo bom.</p></div>
        <form class="news-form" id="form-news"><label class="sr-only" for="news-nome">Seu nome</label><input id="news-nome" name="nome" placeholder="Seu nome" required autocomplete="name"><button class="btn btn-cor" type="submit">Quero receber</button></form>
      </div>
    </section>
  </main>
${footer(v, [['#artigos', 'Artigos'], ['#sobre', 'Sobre'], ['#newsletter', 'Newsletter']], v.tagline || 'Dicas, novidades e bastidores.')}  <script>window.POSTS = ${JSON.stringify(posts.map((p, i) => ({ slug: p[0], cat: p[1], titulo: p[2], resumo: p[3], min: p[4], texto: p[5], data: dataPost(i), img: imgs[i] }))).replace(/</g, '\\u003c')};</script>
  <script src="script.js"></script>
</body>
</html>
`;
    const css = rootVars(v) + baseCss + footerCss + `
body{font-family:'Figtree',system-ui,sans-serif;color:#1d1b19;background:#fff}
h1,h2,h3,.leitura p{font-family:'Newsreader',Georgia,serif}
.topo{background:rgba(255,255,255,.94);backdrop-filter:blur(8px);border-bottom:1px solid #efefef}
.menu{background:#fff}@media (min-width:861px){.menu{background:transparent}}
.cat{font-size:13px;font-weight:600;color:var(--cor-texto)}
.destaque{padding:48px 0 32px}
.destaque-link{display:grid;grid-template-columns:1.2fr 1fr;gap:44px;align-items:center;text-decoration:none}
.destaque img{border-radius:14px;aspect-ratio:4/3;object-fit:cover;width:100%}
.destaque h1{font-size:clamp(36px,4.6vw,58px);font-weight:500;letter-spacing:-.02em;margin:10px 0 14px;line-height:1.05}
.destaque p{font-size:19px;color:#55504a;margin-bottom:14px}
.destaque small,.post small{color:#8a837b;font-size:14px}
.destaque-link:hover h1{text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:6px}
.barra-filtro{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:20px 0;border-top:1px solid #ececec;margin-top:20px}
.filtros{display:flex;gap:6px;flex-wrap:wrap}
.filtros button{padding:8px 16px;border-radius:999px;border:1px solid #e3e1de;background:#fff;cursor:pointer;font-weight:600}
.filtros button[aria-pressed="true"]{background:#1d1b19;color:#fff;border-color:#1d1b19}
.busca{display:flex;align-items:center;gap:8px;padding:0 14px;height:42px;border:1px solid #e3e1de;border-radius:999px;min-width:240px}
.busca input{border:0;outline:0;width:100%;background:transparent}
.grade{display:grid;grid-template-columns:repeat(3,1fr);gap:40px 28px;padding:16px 0 70px}
.post[hidden]{display:none}
.post a{display:flex;flex-direction:column;gap:8px;text-decoration:none}
.post img{border-radius:12px;aspect-ratio:3/2;object-fit:cover;width:100%;margin-bottom:6px;transition:opacity .2s}
.post a:hover img{opacity:.9}
.post h3{font-size:25px;font-weight:500;line-height:1.15}
.post p{color:#55504a}
.vazio{color:#8a837b;text-align:center;padding:30px 0}
.leitura{max-width:720px;padding:48px 0 70px}
.leitura .voltar{display:inline-flex;align-items:center;gap:6px;text-decoration:none;font-weight:600;color:var(--cor-texto);margin-bottom:26px}
.leitura h1{font-size:clamp(36px,5vw,54px);font-weight:500;letter-spacing:-.02em;margin:12px 0 14px;line-height:1.08}
.leitura .meta{color:#8a837b;margin-bottom:28px}
.leitura img{border-radius:14px;width:100%;aspect-ratio:16/9;object-fit:cover;margin-bottom:34px}
.leitura p{font-size:21px;line-height:1.7;margin-bottom:22px;color:#2b2825}
.compartilhar{display:flex;gap:10px;flex-wrap:wrap;padding-top:26px;margin-top:10px;border-top:1px solid #ececec}
.sobre{display:flex;gap:26px;align-items:flex-start;padding:56px 0;border-top:1px solid #ececec}
.sobre-av{width:72px;height:72px;border-radius:50%;flex:none;display:grid;place-items:center;background:var(--cor);color:var(--sobre-cor);font-size:28px;font-weight:700}
.sobre h2{font-size:30px;font-weight:500;margin-bottom:8px}
.sobre p{color:#55504a;max-width:62ch;font-size:17.5px}
.sobre-contatos{margin-top:18px;flex-direction:row;flex-wrap:wrap;gap:10px 22px}
.news{background:var(--cor-suave)}
.news-in{display:flex;justify-content:space-between;align-items:center;gap:30px;flex-wrap:wrap;padding:56px 0}
.news h2{font-size:34px;font-weight:500}
.news p{color:#55504a;margin-top:6px}
.news-form{display:flex;gap:10px;flex-wrap:wrap}
.news-form input{height:48px;padding:0 18px;border-radius:999px;border:1px solid #d9d4cf;min-width:240px}
.rodape{background:#1d1b19;color:#ece8e3}
@media (max-width:900px){.destaque-link{grid-template-columns:1fr;gap:22px}.grade{grid-template-columns:1fr 1fr}}
@media (max-width:600px){.grade{grid-template-columns:1fr}.busca{min-width:0;width:100%}.leitura p{font-size:19px}}
`;
    const js = sharedJs(v) + `
// Lista de posts (os textos ficam no index.html, em window.POSTS)
const posts = document.querySelectorAll('.post');
let categoria = '';
function filtrar() {
  const q = document.getElementById('busca').value.trim().toLowerCase();
  let vis = 0;
  posts.forEach((p) => { const ok = (!categoria || p.dataset.cat === categoria) && (!q || p.dataset.busca.includes(q)); p.hidden = !ok; if (ok) vis++; });
  document.getElementById('vazio').hidden = vis > 0;
}
document.querySelectorAll('.filtros button').forEach((b) => b.addEventListener('click', () => { categoria = b.dataset.cat; document.querySelectorAll('.filtros button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); filtrar(); }));
document.getElementById('busca').addEventListener('input', filtrar);

// Leitura do post na mesma página (#post/nome-do-post)
const lista = document.getElementById('lista'), leitura = document.getElementById('leitura');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function rota() {
  const m = /^#post\\/(.+)$/.exec(location.hash);
  const post = m && window.POSTS.find((p) => p.slug === m[1]);
  lista.hidden = !!post; leitura.hidden = !post;
  if (!post) return;
  leitura.innerHTML = '<a class="voltar" href="#artigos">← Todos os artigos</a><span class="cat">' + esc(post.cat) + '</span><h1>' + esc(post.titulo) + '</h1><p class="meta">' + esc(post.data) + ' · ' + post.min + ' min de leitura</p><img src="' + post.img + '" alt="">' + post.texto.map((p) => '<p>' + esc(p) + '</p>').join('') +
    '<div class="compartilhar"><button class="btn btn-wa" type="button" id="compartilhar">Compartilhar no WhatsApp</button><a class="btn btn-linha" href="#artigos">Ler outros artigos</a></div>';
  document.getElementById('compartilhar').addEventListener('click', () => window.open('https://wa.me/?text=' + encodeURIComponent(post.titulo + ' — ' + location.href), '_blank', 'noopener'));
  document.title = post.titulo + ' — ' + NEGOCIO;
  scrollTo(0, 0);
}
addEventListener('hashchange', rota); rota();

// Newsletter: avisa pelo WhatsApp
document.getElementById('form-news').addEventListener('submit', (e) => {
  e.preventDefault();
  abrirWhatsApp('Olá, ' + NEGOCIO + '! Sou ' + e.target.nome.value + ' e quero receber os próximos posts do blog.');
});
`;
    return { html, css, js, files: ph.files };
  }

  /* ======================= Evento ======================= */
  function evento(t, v) {
    const ph = photos(v);
    const quando = new Date(); quando.setDate(quando.getDate() + 30); quando.setHours(19, 0, 0, 0);
    const iso = quando.toISOString();
    const dataLong = quando.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    const dataTxt = dataLong.charAt(0).toUpperCase() + dataLong.slice(1);
    const dia = quando.getDate(), mes = quando.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
    const local = placeLabel(v) || 'Local a confirmar';
    const prog = [['19:00', 'Recepção e boas-vindas', 'Credenciamento, música ambiente e um brinde de abertura.'], ['19:40', 'Abertura oficial', `A equipe da ${v.name} apresenta a noite e as novidades.`], ['20:15', 'Atração principal', 'O momento mais esperado do evento, com participação do público.'], ['21:30', 'Confraternização', 'Comidinhas, conversa e fotos para levar de lembrança.']];
    const tiers = [['Individual', 'R$ 40', ['Acesso ao evento', 'Brinde de boas-vindas']], ['Dupla', 'R$ 70', ['Acesso para 2 pessoas', 'Brinde de boas-vindas', 'Mesa reservada'], true], ['Grupo (5)', 'R$ 160', ['Acesso para 5 pessoas', 'Brinde de boas-vindas', 'Área exclusiva']]];
    const html = `${head(t, v, `${v.name} — ${dataTxt}`, `${v.tagline || 'Um evento para não esquecer'}. ${dataTxt}, ${local}.`, 'Event')}
<body id="inicio">
  <a class="pular" href="#conteudo">Pular para o conteúdo</a>
  <header class="topo">
    <div class="wrap topo-in">
      <a class="marca" href="#inicio">${esc(v.name)}</a>
      ${menuBtn()}
      <nav class="menu" id="menu" aria-label="Principal"><a href="#programacao">Programação</a><a href="#ingressos">Ingressos</a><a href="#local">Local</a><a class="btn btn-cor" href="#confirmar">Confirmar presença</a></nav>
    </div>
  </header>
  <main id="conteudo">
    <section class="hero">
      <div class="wrap hero-in">
        <div class="hero-data entra" aria-hidden="true"><b>${dia}</b><span>${esc(mes)}</span></div>
        <div class="hero-txt">
          <p class="hero-pre entra">${esc(dataTxt)} · 19h${v.city ? ' · ' + esc(v.city) : ''}</p>
          <h1 class="entra entra-2">${esc(v.tagline || 'Uma noite para celebrar junto com você')}</h1>
          <div class="contagem entra entra-3" id="contagem" aria-live="polite"><div><b data-c="d">--</b><span>dias</span></div><div><b data-c="h">--</b><span>horas</span></div><div><b data-c="m">--</b><span>min</span></div><div><b data-c="s">--</b><span>seg</span></div></div>
          <div class="hero-acoes entra entra-3"><a class="btn btn-destaque" href="#confirmar">Confirmar presença</a><button class="btn btn-linha" type="button" id="agenda">${icon('calendar', 18)}Adicionar à agenda</button></div>
        </div>
      </div>
    </section>

    <section class="secao" id="programacao">
      <div class="wrap prog">
        <div><h2 class="titulo">Programação</h2><p class="sub">Chegue cedo para aproveitar tudo.</p></div>
        <ol class="linha-tempo">${prog.map(([h, n, d]) => `<li><time>${h}</time><div><h3>${esc(n)}</h3><p>${esc(d)}</p></div></li>`).join('')}</ol>
      </div>
    </section>

    <section class="secao secao-escura" id="atracoes">
      <div class="wrap">
        <h2 class="titulo">Atrações</h2>
        <div class="atracoes">${['Convidado especial', 'Banda da casa', 'Apresentação surpresa'].map((n, i) => `<figure><img src="${ph.add('atracao-' + (i + 1), 'pessoa', i, 'Foto da atração')}" alt="${n}" width="800" height="600" loading="lazy"><figcaption><b>${n}</b><span>${['Abertura', '20h15', 'Encerramento'][i]}</span></figcaption></figure>`).join('')}</div>
      </div>
    </section>

    <section class="secao" id="ingressos">
      <div class="wrap">
        <h2 class="titulo">Ingressos</h2>
        <div class="tiers">${tiers.map(([n, p, it, dest]) => `<article class="tier${dest ? ' tier-dest' : ''}">${dest ? '<span class="selo">Mais escolhido</span>' : ''}<h3>${n}</h3><p class="preco">${p}</p><ul>${it.map((x) => `<li>${icon('check', 18)}${x}</li>`).join('')}</ul><a class="btn ${dest ? 'btn-cor' : 'btn-linha'}" href="#confirmar" data-tipo="${n}">Quero este</a></article>`).join('')}</div>
      </div>
    </section>

    <section class="secao secao-cor" id="confirmar">
      <div class="wrap confirmar">
        <div><h2 class="titulo">Confirme sua presença</h2><p class="sub">Leva menos de um minuto. A confirmação chega pelo WhatsApp com os detalhes do pagamento.</p></div>
        <form class="form" id="form-rsvp">
          <label>Nome completo<input name="nome" required autocomplete="name"></label>
          <div class="duas-col"><label>Ingresso<select name="tipo">${tiers.map(([n, p]) => `<option value="${n}">${n} — ${p}</option>`).join('')}</select></label><label>Quantidade<input name="qtd" type="number" min="1" max="20" value="1"></label></div>
          <label>Alguma observação?<textarea name="obs" rows="2" placeholder="Ex.: restrição alimentar, acessibilidade…"></textarea></label>
          <button class="btn btn-wa" type="submit">${icon('wa')}Confirmar pelo WhatsApp</button>
        </form>
      </div>
    </section>

    <section class="secao" id="local">
      <div class="wrap local">
        <div><h2 class="titulo">Local</h2><p class="local-nome">${icon('pin', 20)}${esc(local)}</p>
          <div class="faq">
            <details><summary>Tem estacionamento?${icon('plus')}</summary><p>Sim, há estacionamento próximo. Recomendamos chegar com antecedência.</p></details>
            <details><summary>Posso levar crianças?${icon('plus')}</summary><p>Sim! Crianças até 10 anos não pagam, acompanhadas de um responsável.</p></details>
            <details><summary>E se eu não puder ir?${icon('plus')}</summary><p>Avise pelo WhatsApp com até 48 horas de antecedência para transferir o ingresso.</p></details>
          </div>
        </div>
        ${mapFrame(v) || `<img class="local-foto" src="${ph.add('evento-local', 'predio', 2, 'Foto do local')}" alt="Local do evento" width="800" height="600" loading="lazy">`}
      </div>
    </section>
  </main>
${footer(v, [['#programacao', 'Programação'], ['#ingressos', 'Ingressos'], ['#confirmar', 'Confirmar presença'], ['#local', 'Local']], dataTxt + ' · ' + local)}${waFloat(v, 'Olá! Tenho uma dúvida sobre o evento.')}  <script src="script.js"></script>
</body>
</html>
`;
    const css = rootVars(v) + baseCss + footerCss + `
body{font-family:'Archivo',system-ui,sans-serif;color:#141414;background:#fff}
h1,.titulo,.hero-data b{font-stretch:75%;font-weight:800;letter-spacing:-.01em;text-transform:none}
.topo{background:var(--cor-funda);color:#fff}
.menu{background:var(--cor-funda)}
.marca{font-weight:800;font-stretch:80%;font-size:20px}
.btn-destaque{background:var(--destaque);color:var(--sobre-destaque)}
.btn-destaque:hover{filter:brightness(1.05)}
.hero{background:var(--cor-funda);color:#fff;overflow:hidden;position:relative}
.hero::after{content:'';position:absolute;right:-10%;top:-30%;width:60%;aspect-ratio:1;border-radius:50%;background:radial-gradient(closest-side,color-mix(in srgb,var(--destaque) 35%,transparent),transparent);pointer-events:none}
.hero-in{position:relative;z-index:1;display:grid;grid-template-columns:auto 1fr;gap:56px;align-items:center;padding:80px 0 96px}
.hero-data{display:flex;flex-direction:column;align-items:center;justify-content:center;width:220px;aspect-ratio:1;border-radius:28px;background:var(--destaque);color:var(--sobre-destaque);transform:rotate(-4deg)}
.hero-data b{font-size:120px;line-height:.85}
.hero-data span{font-size:30px;font-weight:700;text-transform:uppercase;letter-spacing:.06em}
.hero-pre{font-weight:600;opacity:.85;margin-bottom:14px}
.hero h1{font-size:clamp(44px,6.4vw,88px);line-height:.95}
.contagem{display:flex;gap:10px;margin:32px 0}
.contagem div{min-width:84px;padding:12px 10px;border-radius:14px;background:rgba(255,255,255,.1);text-align:center}
.contagem b{display:block;font-size:34px;font-weight:800;font-stretch:80%}
.contagem span{font-size:13px;opacity:.75}
.hero-acoes{display:flex;flex-wrap:wrap;gap:12px}
.secao{padding:96px 0}
.secao-escura{background:#141414;color:#fff}
.secao-cor{background:var(--cor-suave)}
.titulo{font-size:clamp(40px,5vw,64px);line-height:1;margin-bottom:12px}
.sub{color:#5b5b5b;font-size:18px}
.prog{display:grid;grid-template-columns:.8fr 1.2fr;gap:56px}
.linha-tempo{list-style:none;margin:0;padding:0;border-left:3px solid var(--cor)}
.linha-tempo li{display:grid;grid-template-columns:90px 1fr;gap:20px;padding:0 0 30px 26px;position:relative}
.linha-tempo li::before{content:'';position:absolute;left:-10px;top:4px;width:17px;height:17px;border-radius:50%;background:var(--destaque);border:3px solid #fff}
.linha-tempo time{font-weight:800;font-size:22px;font-stretch:80%;color:var(--cor-texto)}
.linha-tempo h3{font-size:22px;margin-bottom:4px}
.linha-tempo p{color:#5b5b5b}
.atracoes{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin-top:36px}
.atracoes figure{margin:0;position:relative;border-radius:18px;overflow:hidden}
.atracoes img{aspect-ratio:4/5;object-fit:cover;width:100%}
.atracoes figcaption{position:absolute;inset:auto 0 0 0;padding:60px 20px 18px;background:linear-gradient(transparent,rgba(0,0,0,.75));display:flex;flex-direction:column}
.atracoes b{font-size:24px;font-stretch:80%}
.atracoes span{opacity:.8}
.tiers{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin-top:36px}
.tier{border:2px solid #ececec;border-radius:22px;padding:30px;display:flex;flex-direction:column;position:relative}
.tier-dest{border-color:var(--cor)}
.tier .selo{position:absolute;top:-14px;left:26px;background:var(--destaque);color:var(--sobre-destaque);font-weight:700;font-size:13px;padding:4px 12px;border-radius:999px}
.tier h3{font-size:24px}
.preco{font-size:46px;font-weight:800;font-stretch:80%;margin:6px 0 16px}
.tier ul{list-style:none;padding:0;margin:0 0 24px;display:flex;flex-direction:column;gap:10px;flex:1}
.tier li{display:flex;gap:10px}.tier li .ic{color:#1fa855;flex:none;margin-top:3px}
.confirmar{display:grid;grid-template-columns:1fr 1fr;gap:56px;align-items:start}
.form{background:#fff;padding:30px;border-radius:22px;display:flex;flex-direction:column;gap:16px;box-shadow:0 30px 60px -40px rgba(0,0,0,.4)}
.form label{display:flex;flex-direction:column;gap:6px;font-weight:600}
.form input,.form select,.form textarea{font-weight:400;padding:12px 14px;border:1.5px solid #e2e2e2;border-radius:12px;font-size:16px;background:#fff}
.duas-col{display:grid;grid-template-columns:1.6fr 1fr;gap:12px}
.local{display:grid;grid-template-columns:1fr 1fr;gap:56px;align-items:start}
.local-nome{display:flex;gap:8px;align-items:center;font-size:19px;font-weight:600;margin:10px 0 24px}
.local-foto{border-radius:20px;width:100%;aspect-ratio:4/3;object-fit:cover}
.rodape{background:#141414;color:#eee}
@media (max-width:900px){.hero-in{grid-template-columns:1fr;gap:30px;padding:48px 0 64px}.hero-data{width:150px}.hero-data b{font-size:80px}.prog,.confirmar,.local{grid-template-columns:1fr;gap:32px}.atracoes,.tiers{grid-template-columns:1fr}.contagem div{min-width:0;flex:1}}
`;
    const js = sharedJs(v) + `
// Data e hora do evento — troque aqui
const EVENTO = new Date('${iso}');
const TITULO = ${jsStr(v.tagline || v.name)};
const LOCAL = ${jsStr(local)};

// contagem regressiva
const caixas = { d: document.querySelector('[data-c="d"]'), h: document.querySelector('[data-c="h"]'), m: document.querySelector('[data-c="m"]'), s: document.querySelector('[data-c="s"]') };
function contar() {
  let falta = Math.max(0, EVENTO - Date.now()) / 1000;
  const d = Math.floor(falta / 86400); falta -= d * 86400;
  const h = Math.floor(falta / 3600); falta -= h * 3600;
  const m = Math.floor(falta / 60), s = Math.floor(falta - m * 60);
  caixas.d.textContent = d; caixas.h.textContent = String(h).padStart(2, '0'); caixas.m.textContent = String(m).padStart(2, '0'); caixas.s.textContent = String(s).padStart(2, '0');
  if (EVENTO - Date.now() <= 0) document.getElementById('contagem').innerHTML = '<p>É hoje! Te esperamos lá.</p>';
}
contar(); setInterval(contar, 1000);

// adicionar à agenda: Google Agenda ou arquivo .ics (Outlook, celular)
document.getElementById('agenda').addEventListener('click', () => {
  const fim = new Date(EVENTO.getTime() + 3 * 3600000);
  const f = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\\.\\d{3}/, '');
  if (confirm('Adicionar ao Google Agenda? (Cancelar baixa um arquivo para outras agendas)')) {
    window.open('https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(TITULO) + '&dates=' + f(EVENTO) + '/' + f(fim) + '&location=' + encodeURIComponent(LOCAL), '_blank', 'noopener');
    return;
  }
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//' + NEGOCIO + '//PT', 'BEGIN:VEVENT', 'UID:' + Date.now() + '@evento', 'DTSTAMP:' + f(new Date()), 'DTSTART:' + f(EVENTO), 'DTEND:' + f(fim), 'SUMMARY:' + TITULO, 'LOCATION:' + LOCAL, 'END:VEVENT', 'END:VCALENDAR'].join('\\r\\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'evento.ics'; a.click();
});

// botões dos ingressos já escolhem o tipo
document.querySelectorAll('[data-tipo]').forEach((b) => b.addEventListener('click', () => { document.querySelector('#form-rsvp [name=tipo]').value = b.dataset.tipo; }));

// confirmação pelo WhatsApp
document.getElementById('form-rsvp').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target;
  abrirWhatsApp('Olá! Quero confirmar presença no evento de ' + EVENTO.toLocaleDateString('pt-BR') + '.\\n\\n*Nome:* ' + f.nome.value + '\\n*Ingresso:* ' + f.tipo.value + '\\n*Quantidade:* ' + f.qtd.value + (f.obs.value ? '\\n*Obs.:* ' + f.obs.value : ''));
});
`;
    return { html, css, js, files: ph.files };
  }

  /* ======================= Link na bio ======================= */
  function linkbio(t, v) {
    const ph = photos(v);
    const links = [
      v.whatsapp && ['wa', 'Falar no WhatsApp', whatsLink(v.whatsapp, `Olá! Vim pelo link do Instagram da ${v.name}.`), true],
      ['bag', 'Ver catálogo e preços', '#', false],
      ['calendar', 'Agendar um horário', v.whatsapp ? whatsLink(v.whatsapp, 'Olá! Quero agendar um horário.') : '#', false],
      v.ig && ['ig', 'Instagram', 'https://instagram.com/' + v.ig, false],
      mapsQuery(v) && ['pin', 'Como chegar', 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(mapsQuery(v)), false],
      v.email && ['mail', 'E-mail', 'mailto:' + v.email, false]
    ].filter(Boolean);
    const html = `${head(t, v, `${v.name} — links`, v.tagline || `Todos os links da ${v.name} num lugar só.`, 'LocalBusiness')}
<body>
  <main class="cartao entra">
    <header class="perfil">
      <span class="foto">${esc(v.initial)}</span>
      <h1>${esc(v.name)}</h1>
      <p>${esc(v.tagline || 'Bem-vindo! Escolha um link abaixo.')}</p>
      ${v.city ? `<p class="local">${icon('pin', 15)}${esc(v.city)}</p>` : ''}
      <span class="status" data-status></span>
    </header>
    <a class="promo" href="${v.whatsapp ? whatsLink(v.whatsapp, 'Olá! Quero aproveitar a promoção.') : '#'}" target="_blank" rel="noopener">
      <img src="${ph.add('promo', 'servico', 0, 'Imagem da promoção')}" alt="" width="800" height="600">
      <span><small>Promoção da semana</small><b>10% de desconto na primeira compra</b></span>
    </a>
    <nav class="links" aria-label="Links">${links.map(([ic, l, href, main]) => `<a class="link${main ? ' link-wa' : ''}" href="${esc(href)}"${/^https?:/.test(href) ? ' target="_blank" rel="noopener"' : ''}>${icon(ic, 20)}<span>${esc(l)}</span>${icon('chevron', 18, 'seta')}</a>`).join('')}</nav>
    <section class="galeria" aria-label="Fotos">${[0, 1, 2].map((i) => `<img src="${ph.add('foto-' + (i + 1), ['servico', 'moldura', 'pessoa'][i], i + 1, 'Foto')}" alt="" width="800" height="600" loading="lazy">`).join('')}</section>
    <button class="compartilhar" type="button" id="compartilhar">Compartilhar esta página</button>
    <footer>© <span data-ano>${v.year}</span> ${esc(v.name)}</footer>
  </main>
  <script src="script.js"></script>
</body>
</html>
`;
    const css = rootVars(v) + baseCss + `
body{font-family:'Sora',system-ui,sans-serif;min-height:100vh;color:#16161a;background:radial-gradient(1200px 600px at 10% -10%,color-mix(in srgb,var(--destaque) 45%,transparent),transparent 60%),radial-gradient(900px 500px at 110% 10%,color-mix(in srgb,var(--cor) 55%,transparent),transparent 60%),var(--cor-suave);padding:40px 16px 60px}
.cartao{width:min(480px,100%);margin:0 auto;display:flex;flex-direction:column;gap:18px}
.perfil{text-align:center;display:flex;flex-direction:column;align-items:center;gap:6px}
.foto{width:104px;height:104px;border-radius:50%;display:grid;place-items:center;background:var(--cor);color:var(--sobre-cor);font-size:44px;font-weight:700;box-shadow:0 0 0 5px #fff,0 18px 40px -16px rgba(0,0,0,.45);margin-bottom:10px}
.perfil h1{font-size:26px;font-weight:700;letter-spacing:-.02em}
.perfil p{color:#4a4a52;max-width:36ch}
.local{display:inline-flex;align-items:center;gap:4px;font-size:14px}
.status{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:600;padding:4px 12px;border-radius:999px;background:#fff;margin-top:4px}
.status::before{content:'';width:8px;height:8px;border-radius:50%;background:#aaa}
.status.aberto::before{background:#22c55e}.status.fechado::before{background:#ef4444}
.promo{position:relative;display:block;border-radius:22px;overflow:hidden;text-decoration:none;color:#fff;box-shadow:0 20px 40px -24px rgba(0,0,0,.5)}
.promo img{width:100%;aspect-ratio:2.2/1;object-fit:cover}
.promo span{position:absolute;inset:auto 0 0 0;padding:40px 18px 16px;background:linear-gradient(transparent,rgba(0,0,0,.7));display:flex;flex-direction:column}
.promo small{opacity:.85}.promo b{font-size:18px}
.links{display:flex;flex-direction:column;gap:10px}
.link{display:flex;align-items:center;gap:14px;padding:16px 18px;border-radius:18px;background:#fff;text-decoration:none;font-weight:600;box-shadow:0 2px 0 rgba(0,0,0,.05);transition:transform .15s,box-shadow .15s}
.link:hover{transform:translateY(-2px);box-shadow:0 10px 24px -14px rgba(0,0,0,.35)}
.link span{flex:1}
.link .ic:first-child{color:var(--cor-texto)}
.link .seta{opacity:.4}
.link-wa{background:#1fa855;color:#fff}.link-wa .ic:first-child{color:#fff}
.galeria{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.galeria img{border-radius:14px;aspect-ratio:1;object-fit:cover;width:100%}
.compartilhar{border:0;background:transparent;font:inherit;font-weight:600;color:#4a4a52;cursor:pointer;text-decoration:underline;padding:6px}
footer{text-align:center;font-size:13px;color:#6a6a72}
`;
    const js = sharedJs(v) + hoursJs + `
// Compartilhar: usa o menu do celular quando existe, senão copia o link
document.getElementById('compartilhar').addEventListener('click', async () => {
  const dados = { title: NEGOCIO, url: location.href };
  if (navigator.share) { try { await navigator.share(dados); } catch {} return; }
  try { await navigator.clipboard.writeText(location.href); document.getElementById('compartilhar').textContent = 'Link copiado!'; } catch {}
});
`;
    return { html, css, js, files: ph.files };
  }

  const BUILDERS = { landing, institucional, cardapio, agendamento, portfolio, catalogo, painel, blog, evento, linkbio };

  /* gera os arquivos do modelo; data: { name, whatsapp, city, instagram, color, accent, tagline, address, hours, email } */
  function build(id, data) {
    const t = TEMPLATES.find((x) => x.id === id);
    if (!t) throw new Error('Modelo desconhecido: ' + id);
    const v = normalize(data || {});
    const out = BUILDERS[id](t, v);
    return { 'index.html': out.html, 'style.css': out.css, 'script.js': out.js, ...out.files };
  }

  /* página única (CSS, JS e fotos embutidos) para a prévia no diálogo de novo projeto */
  function preview(id, data) {
    const f = build(id, data);
    let html = f['index.html']
      .replace('<link rel="stylesheet" href="style.css">', () => '<style>' + f['style.css'] + '</style>')
      .replace('<script src="script.js"></script>', () => '<script>' + f['script.js'].replace(/<\/script/gi, '<\\/script') + '</script>');
    html = html.replace(/(src|href)="(img\/[\w.-]+\.svg)"/g, (m, attr, p) => (f[p] ? `${attr}="data:image/svg+xml,${encodeURIComponent(f[p])}"` : m));
    return html;
  }

  const api = { TEMPLATES, build, preview, whatsNumber, whatsLink, igHandle, onColor, normalize, phoneLabel, mix };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NexTemplates = api;
})(typeof window !== 'undefined' ? window : globalThis);
