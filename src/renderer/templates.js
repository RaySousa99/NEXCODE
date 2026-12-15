/* NEXCODE — modelos de site para clientes (pequenos negócios).
   Cada modelo gera index.html, style.css e script.js com o nome, as cores,
   o WhatsApp, a cidade e o Instagram do cliente já preenchidos. */
(function (root) {
  'use strict';

  const TEMPLATES = [
    { id: 'landing', font: 'Bricolage+Grotesque:opsz,wght@12..96,400;12..96,700;12..96,800' },
    { id: 'institucional', font: 'Instrument+Sans:wght@400;600&family=Instrument+Serif' },
    { id: 'cardapio', font: 'Young+Serif&family=Figtree:wght@400;600' },
    { id: 'agendamento', font: 'Schibsted+Grotesk:wght@400;600;800' },
    { id: 'portfolio', font: 'Syne:wght@500;700;800&family=Figtree:wght@400;600' },
    { id: 'catalogo', font: 'Onest:wght@400;600;800' }
  ];

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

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

  function hex(c, fallback) { return /^#[0-9a-f]{6}$/i.test(String(c || '')) ? c.toLowerCase() : fallback; }
  function luminance(c) {
    const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  }
  /* cor do texto que fica legível em cima da cor do cliente */
  const onColor = (c) => (luminance(c) > 0.42 ? '#141414' : '#ffffff');

  function normalize(d) {
    const name = String(d.name || 'Meu negócio').trim() || 'Meu negócio';
    const color = hex(d.color, '#1f6f5c'), accent = hex(d.accent, '#f2b134');
    return {
      name, city: String(d.city || '').trim(), whatsapp: whatsNumber(d.whatsapp), ig: igHandle(d.instagram),
      color, accent, onColor: onColor(color), onAccent: onColor(accent), year: d.year || new Date().getFullYear()
    };
  }

  const ICON_WA = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.5-.3Z"/></svg>';

  function head(t, v, title) {
    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(v.name)}${v.city ? ' em ' + esc(v.city) : ''}">
  <meta name="theme-color" content="${v.color}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${t.font}&display=swap">
  <link rel="stylesheet" href="style.css">
</head>`;
  }

  /* variáveis do cliente: trocar aqui muda o site inteiro */
  const rootVars = (v) => `/* Cores do cliente — troque aqui e o site inteiro acompanha */
:root {
  --cor: ${v.color};
  --sobre-cor: ${v.onColor};
  --destaque: ${v.accent};
  --sobre-destaque: ${v.onAccent};
}
`;

  const baseCss = `*,*::before,*::after{box-sizing:border-box}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{margin:0;font-size:17px;line-height:1.55;-webkit-font-smoothing:antialiased}
img{max-width:100%;display:block}
a{color:inherit}
:focus-visible{outline:3px solid var(--destaque);outline-offset:3px;border-radius:4px}
.wrap{width:min(1120px,100% - 40px);margin-inline:auto}
.btn-wa{display:inline-flex;align-items:center;gap:10px;padding:14px 22px;border-radius:999px;background:#1fa855;color:#fff;font-weight:600;text-decoration:none;border:0;cursor:pointer;font:inherit;font-weight:600}
.btn-wa:hover{background:#178b45}
.wa-float{position:fixed;right:18px;bottom:18px;z-index:50;width:58px;height:58px;border-radius:50%;display:grid;place-items:center;background:#1fa855;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.25)}
.wa-float svg{width:28px;height:28px}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
`;

  const footer = (v, extra = '') => `  <footer class="rodape">
    <div class="wrap rodape-in">
      <p><strong>${esc(v.name)}</strong>${v.city ? `<br>${esc(v.city)}` : ''}</p>
      <p>${v.whatsapp ? `<a href="${whatsLink(v.whatsapp)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}${v.ig ? `${v.whatsapp ? ' · ' : ''}<a href="https://instagram.com/${esc(v.ig)}" target="_blank" rel="noopener">@${esc(v.ig)}</a>` : ''}</p>${extra}
      <p class="rodape-ano">© ${v.year} ${esc(v.name)}</p>
    </div>
  </footer>
`;
  const waFloat = (v, text) => (v.whatsapp ? `  <a class="wa-float" href="${whatsLink(v.whatsapp, text)}" target="_blank" rel="noopener" aria-label="Conversar no WhatsApp">${ICON_WA}</a>\n` : '');

  /* script compartilhado: número do WhatsApp num lugar só */
  const sharedJs = (v) => `// Dados do cliente — troque aqui
const WHATSAPP = '${v.whatsapp}';
const NEGOCIO = ${JSON.stringify(v.name)};

function abrirWhatsApp(texto) {
  const url = 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(texto);
  window.open(url, '_blank', 'noopener');
}
const real = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
`;

  /* ---------------- Landing page ---------------- */
  function landing(t, v) {
    const msg = `Olá! Vi o site da ${v.name} e quero saber mais.`;
    const html = `${head(t, v, v.name)}
<body>
  <header class="topo wrap">
    <span class="marca">${esc(v.name)}</span>
    <a class="topo-link" href="#como">Como funciona</a>
  </header>
  <main>
    <section class="hero wrap">
      <h1>Escreva aqui, em uma frase, o que ${esc(v.name)} resolve para o cliente.</h1>
      <p class="hero-sub">Uma ou duas linhas explicando para quem é, onde atende${v.city ? ` (${esc(v.city)} e região)` : ''} e por que vale a pena chamar agora.</p>
      <div class="hero-acoes">
        <a class="btn-wa" href="${whatsLink(v.whatsapp, msg)}" target="_blank" rel="noopener">${ICON_WA}Chamar no WhatsApp</a>
        <span class="hero-nota">Resposta no mesmo dia</span>
      </div>
    </section>

    <section class="provas">
      <div class="wrap provas-in">
        <p><b>+300</b> clientes atendidos</p>
        <p><b>4,9</b> de nota no Google</p>
        <p><b>8 anos</b> no mercado</p>
      </div>
    </section>

    <section class="como wrap" id="como">
      <h2>Como funciona</h2>
      <ol class="passos">
        <li><h3>Você chama no WhatsApp</h3><p>Conta o que precisa. Pode mandar foto ou áudio.</p></li>
        <li><h3>Recebe o orçamento</h3><p>Valor fechado, sem surpresa, com o prazo combinado.</p></li>
        <li><h3>A gente resolve</h3><p>No dia marcado, com garantia do serviço.</p></li>
      </ol>
    </section>

    <section class="depo wrap">
      <blockquote>
        <p>“Coloque aqui o depoimento de um cliente real. Curto, com o resultado que ele teve.”</p>
        <footer>Nome do cliente${v.city ? `, ${esc(v.city)}` : ''}</footer>
      </blockquote>
    </section>

    <section class="cta">
      <div class="wrap cta-in">
        <h2>Pronto para começar?</h2>
        <a class="btn-wa" href="${whatsLink(v.whatsapp, msg)}" target="_blank" rel="noopener">${ICON_WA}Pedir orçamento</a>
      </div>
    </section>
  </main>
${footer(v)}${waFloat(v, msg)}  <script src="script.js"></script>
</body>
</html>
`;
    const css = rootVars(v) + baseCss + `
body{font-family:'Bricolage Grotesque',system-ui,sans-serif;color:#17181a;background:#fbfbf9}
.topo{display:flex;justify-content:space-between;align-items:center;padding:22px 0}
.marca{font-weight:800;font-size:20px;letter-spacing:-.02em}
.topo-link{text-decoration:none;font-weight:600;color:var(--cor)}
.hero{padding:clamp(40px,9vw,120px) 0 clamp(48px,8vw,96px)}
.hero h1{font-size:clamp(40px,7.4vw,92px);line-height:.98;letter-spacing:-.035em;font-weight:800;max-width:15ch;margin:0 0 28px;color:var(--cor)}
.hero-sub{font-size:clamp(18px,2vw,21px);max-width:46ch;margin:0 0 34px;color:#45474b}
.hero-acoes{display:flex;flex-wrap:wrap;align-items:center;gap:18px}
.hero-nota{color:#6a6c70;font-size:15px}
.provas{background:var(--cor);color:var(--sobre-cor)}
.provas-in{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;padding:30px 0}
.provas p{margin:0;font-size:15px}.provas b{display:block;font-size:30px;letter-spacing:-.02em}
.como{padding:clamp(56px,8vw,104px) 0}
.como h2,.cta h2{font-size:clamp(30px,4vw,46px);letter-spacing:-.03em;margin:0 0 36px}
.passos{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(3,1fr);gap:28px;counter-reset:p}
.passos li{counter-increment:p;border-top:3px solid var(--cor);padding-top:18px}
.passos li::before{content:counter(p);font-size:54px;font-weight:800;line-height:1;color:var(--destaque);display:block;margin-bottom:10px}
.passos h3{margin:0 0 6px;font-size:21px}.passos p{margin:0;color:#55575b}
.depo{padding-bottom:clamp(56px,8vw,104px)}
.depo blockquote{margin:0;max-width:760px}
.depo blockquote p{font-size:clamp(22px,3vw,32px);line-height:1.3;margin:0 0 14px;letter-spacing:-.01em}
.depo footer{color:#6a6c70}
.cta{background:var(--destaque);color:var(--sobre-destaque)}
.cta-in{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:20px;padding:56px 0}
.cta h2{margin:0}
.rodape{padding:36px 0 90px;font-size:15px;color:#55575b}
.rodape-in{display:flex;flex-wrap:wrap;justify-content:space-between;gap:16px}.rodape p{margin:0}
@media (max-width:720px){.provas-in,.passos{grid-template-columns:1fr}.provas-in{gap:12px}}
`;
    return { html, css, js: sharedJs(v) };
  }

  /* ---------------- Institucional ---------------- */
  function institucional(t, v) {
    const msg = `Olá! Gostaria de falar com a ${v.name}.`;
    const servicos = [['Serviço principal', 'Descreva em uma frase o que está incluso e para quem é.'], ['Segundo serviço', 'O que o cliente recebe e em quanto tempo.'], ['Terceiro serviço', 'Um diferencial concreto: garantia, material, atendimento.'], ['Manutenção', 'Atendimento depois da entrega, com agenda marcada.']];
    const html = `${head(t, v, v.name)}
<body>
  <header class="topo">
    <div class="wrap topo-in">
      <a class="marca" href="#">${esc(v.name)}</a>
      <nav aria-label="Principal"><a href="#sobre">Sobre</a><a href="#servicos">Serviços</a><a href="#contato">Contato</a></nav>
    </div>
  </header>
  <main>
    <section class="hero">
      <div class="wrap hero-in">
        <h1>${esc(v.name)}</h1>
        <p>Uma frase que apresenta a empresa: o que faz, há quanto tempo e onde${v.city ? ` — ${esc(v.city)} e região` : ''}.</p>
        <a class="btn-wa" href="${whatsLink(v.whatsapp, msg)}" target="_blank" rel="noopener">${ICON_WA}Falar com a equipe</a>
      </div>
    </section>

    <section class="sobre wrap" id="sobre">
      <h2>Sobre nós</h2>
      <div class="sobre-txt">
        <p>Conte a história do negócio em poucas linhas: como começou, quem está à frente e o que guia o trabalho.</p>
        <p>Feche com algo que o cliente pode verificar: anos de mercado, obras entregues, certificações.</p>
      </div>
    </section>

    <section class="servicos" id="servicos">
      <div class="wrap">
        <h2>Serviços</h2>
        <ul class="lista">
${servicos.map(([n, d]) => `          <li><h3>${n}</h3><p>${d}</p></li>`).join('\n')}
        </ul>
      </div>
    </section>

    <section class="contato wrap" id="contato">
      <h2>Contato</h2>
      <dl>
        ${v.whatsapp ? `<div><dt>WhatsApp</dt><dd><a href="${whatsLink(v.whatsapp, msg)}" target="_blank" rel="noopener">Abrir conversa</a></dd></div>` : ''}
        ${v.ig ? `<div><dt>Instagram</dt><dd><a href="https://instagram.com/${esc(v.ig)}" target="_blank" rel="noopener">@${esc(v.ig)}</a></dd></div>` : ''}
        ${v.city ? `<div><dt>Atendemos</dt><dd>${esc(v.city)} e região</dd></div>` : ''}
        <div><dt>Horário</dt><dd>Seg a sex, 8h às 18h · Sáb, 8h às 12h</dd></div>
      </dl>
    </section>
  </main>
${footer(v)}${waFloat(v, msg)}  <script src="script.js"></script>
</body>
</html>
`;
    const css = rootVars(v) + baseCss + `
body{font-family:'Instrument Sans',system-ui,sans-serif;color:#1c1d1f;background:#fff}
h1,h2{font-family:'Instrument Serif',Georgia,serif;font-weight:400;letter-spacing:-.01em;line-height:1.05}
.topo{position:sticky;top:0;z-index:40;background:rgba(255,255,255,.92);backdrop-filter:blur(8px);border-bottom:1px solid #ececec}
.topo-in{display:flex;justify-content:space-between;align-items:center;min-height:64px;gap:16px}
.marca{font-weight:600;text-decoration:none}
.topo nav{display:flex;gap:22px}.topo nav a{text-decoration:none;color:#4a4c50}.topo nav a:hover{color:var(--cor)}
.hero{background:var(--cor);color:var(--sobre-cor)}
.hero-in{padding:clamp(64px,10vw,132px) 0}
.hero h1{font-size:clamp(48px,8vw,104px);margin:0 0 22px;max-width:14ch}
.hero p{font-size:clamp(18px,2vw,22px);max-width:44ch;margin:0 0 32px;opacity:.9}
.sobre{display:grid;grid-template-columns:1fr 2fr;gap:40px;padding:clamp(56px,8vw,104px) 0}
.sobre h2,.servicos h2,.contato h2{font-size:clamp(34px,4.4vw,54px);margin:0}
.sobre-txt p{margin:0 0 16px;font-size:19px;max-width:60ch}
.servicos{background:#f6f6f4;padding:clamp(56px,8vw,104px) 0}
.servicos h2{margin-bottom:28px}
.lista{list-style:none;margin:0;padding:0;border-top:1px solid #d9d9d5}
.lista li{display:grid;grid-template-columns:minmax(200px,1fr) 2fr;gap:24px;padding:24px 0;border-bottom:1px solid #d9d9d5}
.lista h3{margin:0;font-size:20px;font-weight:600}.lista p{margin:0;color:#55575b}
.lista li:hover h3{color:var(--cor)}
.contato{padding:clamp(56px,8vw,104px) 0}
.contato dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:24px;margin:28px 0 0}
.contato dt{font-size:14px;color:#6b6d71;margin-bottom:4px}.contato dd{margin:0;font-size:18px}
.contato a{color:var(--cor);font-weight:600}
.rodape{border-top:1px solid #ececec;padding:32px 0 90px;font-size:15px;color:#55575b}
.rodape-in{display:flex;flex-wrap:wrap;justify-content:space-between;gap:16px}.rodape p{margin:0}
@media (max-width:720px){.topo nav{display:none}.sobre,.lista li{grid-template-columns:1fr;gap:8px}}
`;
    return { html, css, js: sharedJs(v) };
  }

  /* ---------------- Cardápio ---------------- */
  function cardapio(t, v) {
    const cats = [
      ['Lanches', [['X-Burguer da casa', 'Pão brioche, blend 160 g, queijo prato, salada', 28.9], ['X-Bacon', 'Blend 160 g, bacon crocante, cheddar', 32.9], ['Veggie', 'Hambúrguer de grão-de-bico, rúcula, tomate seco', 29.9]]],
      ['Porções', [['Batata frita', '400 g, com alho e ervas', 22], ['Frango a passarinho', '500 g, com molho da casa', 36]]],
      ['Bebidas', [['Refrigerante lata', '350 ml', 6.5], ['Suco natural', 'Laranja, limão ou maracujá — 500 ml', 9]]]
    ];
    let id = 0;
    const html = `${head(t, v, v.name + ' — Cardápio')}
<body>
  <header class="capa">
    <div class="wrap">
      <h1>${esc(v.name)}</h1>
      <p>${v.city ? esc(v.city) + ' · ' : ''}Pedidos pelo WhatsApp</p>
    </div>
  </header>
  <nav class="cats" aria-label="Categorias"><div class="wrap cats-in">${cats.map(([c]) => `<a href="#${c.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')}">${c}</a>`).join('')}</div></nav>
  <main class="wrap menu">
${cats.map(([c, items]) => `    <section id="${c.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')}">
      <h2>${c}</h2>
      <ul>
${items.map(([n, d, p]) => `        <li class="item" data-id="${++id}" data-nome="${esc(n)}" data-preco="${p}">
          <div class="item-txt"><h3><span>${esc(n)}</span><i aria-hidden="true"></i><b>${p.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</b></h3><p>${esc(d)}</p></div>
          <button class="add" type="button" aria-label="Adicionar ${esc(n)}">+</button>
        </li>`).join('\n')}
      </ul>
    </section>`).join('\n')}
  </main>
  <div class="sacola" id="sacola" hidden>
    <div class="wrap sacola-in">
      <div><span id="qtd">0 itens</span><strong id="total">R$ 0,00</strong></div>
      <button class="btn-wa" type="button" id="enviar">${ICON_WA}Enviar pedido</button>
    </div>
  </div>
${footer(v)}  <script src="script.js"></script>
</body>
</html>
`;
    const css = rootVars(v) + baseCss + `
body{font-family:'Figtree',system-ui,sans-serif;color:#221f1c;background:#fffdf8}
.capa{background:var(--cor);color:var(--sobre-cor);padding:clamp(48px,9vw,96px) 0 clamp(36px,6vw,64px)}
.capa h1{font-family:'Young Serif',Georgia,serif;font-weight:400;font-size:clamp(44px,8vw,88px);line-height:1;margin:0 0 12px}
.capa p{margin:0;opacity:.85}
.cats{position:sticky;top:0;z-index:30;background:#fffdf8;border-bottom:1px solid #eee6d8}
.cats-in{display:flex;gap:6px;overflow-x:auto;padding:10px 0}
.cats a{flex:none;text-decoration:none;padding:8px 16px;border-radius:999px;font-weight:600}
.cats a:hover{background:color-mix(in srgb,var(--destaque) 25%,transparent)}
.menu{max-width:760px;padding:24px 0 140px}
.menu section{scroll-margin-top:70px;padding-top:28px}
.menu h2{font-family:'Young Serif',Georgia,serif;font-weight:400;font-size:32px;margin:0 0 10px;color:var(--cor)}
.menu ul{list-style:none;margin:0;padding:0}
.item{display:flex;gap:16px;align-items:center;padding:16px 0;border-bottom:1px solid #f0e9dd}
.item-txt{flex:1;min-width:0}
.item h3{display:flex;align-items:baseline;gap:8px;margin:0 0 4px;font-size:18px;font-weight:600}
.item h3 i{flex:1;border-bottom:2px dotted #cbbfa9;transform:translateY(-4px)}
.item h3 b{font-weight:600;white-space:nowrap}
.item p{margin:0;color:#6d665c;font-size:15px}
.add{flex:none;width:40px;height:40px;border-radius:50%;border:2px solid var(--cor);background:transparent;color:var(--cor);font-size:22px;line-height:1;cursor:pointer}
.add:hover,.item.tem .add{background:var(--cor);color:var(--sobre-cor)}
.item .n{display:inline-grid;place-items:center;min-width:22px;height:22px;margin-right:6px;border-radius:11px;background:var(--destaque);color:var(--sobre-destaque);font-size:13px;font-style:normal}
.sacola{position:fixed;left:0;right:0;bottom:0;z-index:40;background:#221f1c;color:#fff;animation:sobe .25s ease-out}
.sacola-in{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:14px 0}
.sacola span{display:block;font-size:14px;opacity:.75}.sacola strong{font-size:20px}
@keyframes sobe{from{transform:translateY(100%)}}
.rodape{padding:24px 0 110px;font-size:15px;color:#6d665c}
.rodape-in{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px}.rodape p{margin:0}
`;
    const js = sharedJs(v) + `
// Sacola: clique no + adiciona; o pedido sai pronto no WhatsApp
const sacola = new Map();
document.querySelectorAll('.item').forEach((item) => {
  item.querySelector('.add').addEventListener('click', () => {
    const atual = sacola.get(item.dataset.id) || { nome: item.dataset.nome, preco: Number(item.dataset.preco), qtd: 0 };
    atual.qtd += 1; sacola.set(item.dataset.id, atual);
    item.classList.add('tem');
    let n = item.querySelector('.n');
    if (!n) { n = document.createElement('i'); n.className = 'n'; item.querySelector('h3').prepend(n); }
    n.textContent = atual.qtd;
    atualizar();
  });
});
function atualizar() {
  const itens = [...sacola.values()];
  const qtd = itens.reduce((s, i) => s + i.qtd, 0), total = itens.reduce((s, i) => s + i.qtd * i.preco, 0);
  document.getElementById('sacola').hidden = qtd === 0;
  document.getElementById('qtd').textContent = qtd + (qtd === 1 ? ' item' : ' itens');
  document.getElementById('total').textContent = real(total);
}
document.getElementById('enviar').addEventListener('click', () => {
  const itens = [...sacola.values()];
  const linhas = itens.map((i) => i.qtd + 'x ' + i.nome + ' — ' + real(i.qtd * i.preco));
  const total = itens.reduce((s, i) => s + i.qtd * i.preco, 0);
  abrirWhatsApp('Olá, ' + NEGOCIO + '! Quero fazer um pedido:\\n\\n' + linhas.join('\\n') + '\\n\\nTotal: ' + real(total) + '\\n\\nNome:\\nEndereço:');
});
`;
    return { html, css, js };
  }

  /* ---------------- Agendamento ---------------- */
  function agendamento(t, v) {
    const servicos = [['Corte', 45, 40], ['Barba', 30, 30], ['Corte + barba', 75, 60], ['Sobrancelha', 15, 15]];
    const html = `${head(t, v, v.name + ' — Agende seu horário')}
<body>
  <header class="topo">
    <div class="wrap topo-in">
      <span class="marca">${esc(v.name)}</span>
      ${v.ig ? `<a href="https://instagram.com/${esc(v.ig)}" target="_blank" rel="noopener">@${esc(v.ig)}</a>` : ''}
    </div>
  </header>
  <main class="wrap agenda">
    <h1>Agende seu horário</h1>
    <p class="intro">Escolha o serviço, o dia e o horário. A confirmação chega pelo WhatsApp${v.city ? ` · ${esc(v.city)}` : ''}.</p>

    <form id="form-agenda">
      <fieldset>
        <legend>1. Serviço</legend>
        <div class="opcoes servicos">
${servicos.map(([n, p, m], i) => `          <label><input type="radio" name="servico" value="${esc(n)}" data-preco="${p}"${i === 0 ? ' checked' : ''}><span><b>${esc(n)}</b><small>${m} min · ${p.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</small></span></label>`).join('\n')}
        </div>
      </fieldset>
      <fieldset>
        <legend>2. Dia</legend>
        <div class="opcoes dias" id="dias"></div>
      </fieldset>
      <fieldset>
        <legend>3. Horário</legend>
        <div class="opcoes horas" id="horas"></div>
      </fieldset>
      <fieldset>
        <legend>4. Seu nome</legend>
        <input class="campo" name="nome" autocomplete="name" required placeholder="Como podemos te chamar?">
      </fieldset>
      <div class="resumo">
        <p id="resumo">Escolha um dia e um horário.</p>
        <button class="btn-wa" type="submit">${ICON_WA}Confirmar no WhatsApp</button>
      </div>
    </form>
  </main>
${footer(v)}  <script src="script.js"></script>
</body>
</html>
`;
    const css = rootVars(v) + baseCss + `
body{font-family:'Schibsted Grotesk',system-ui,sans-serif;color:#18191b;background:#f4f4f2}
.topo{background:var(--cor);color:var(--sobre-cor)}
.topo-in{display:flex;justify-content:space-between;align-items:center;min-height:62px}
.marca{font-weight:800;font-size:19px}.topo a{text-decoration:none;opacity:.85}
.agenda{max-width:720px;padding:clamp(36px,6vw,72px) 0 64px}
.agenda h1{font-size:clamp(36px,6vw,60px);line-height:1;letter-spacing:-.03em;margin:0 0 12px}
.intro{color:#55575b;margin:0 0 32px}
fieldset{border:0;margin:0 0 28px;padding:0}
legend{font-weight:800;font-size:18px;margin-bottom:12px;padding:0}
.opcoes{display:flex;flex-wrap:wrap;gap:8px}
.opcoes label{position:relative;cursor:pointer}
.opcoes input{position:absolute;opacity:0;inset:0}
.opcoes span{display:block;padding:12px 16px;border-radius:12px;background:#fff;border:2px solid #e1e1dd;min-width:72px;text-align:center}
.servicos span{text-align:left;min-width:150px}
.servicos small{display:block;color:#6b6d71}
.opcoes input:checked+span{border-color:var(--cor);background:var(--cor);color:var(--sobre-cor)}
.opcoes input:checked+span small{color:inherit;opacity:.85}
.opcoes input:focus-visible+span{outline:3px solid var(--destaque);outline-offset:2px}
.opcoes input:disabled+span{opacity:.35;text-decoration:line-through;cursor:not-allowed}
.dias span b{display:block;font-size:22px;line-height:1.1}
.dias span small{font-size:13px}
.campo{width:100%;font:inherit;padding:14px 16px;border-radius:12px;border:2px solid #e1e1dd;background:#fff}
.campo:focus{border-color:var(--cor);outline:0}
.resumo{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:16px;padding:20px;border-radius:16px;background:#fff;border-left:6px solid var(--destaque)}
.resumo p{margin:0;font-weight:600}
.rodape{padding:28px 0 40px;font-size:15px;color:#55575b}
.rodape-in{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px}.rodape p{margin:0}
`;
    const js = sharedJs(v) + `
// Horários de atendimento — ajuste para o cliente
const ABRE = 9, FECHA = 19, INTERVALO = 30;       // horas e minutos
const FECHADO = [0];                              // 0 = domingo
const DIAS = 14;                                  // quantos dias aparecem

const semana = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const form = document.getElementById('form-agenda');
const diasEl = document.getElementById('dias'), horasEl = document.getElementById('horas');

const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
for (let i = 0, mostrados = 0; mostrados < DIAS && i < 60; i++) {
  const d = new Date(hoje); d.setDate(hoje.getDate() + i);
  if (FECHADO.includes(d.getDay())) continue;
  mostrados++;
  diasEl.insertAdjacentHTML('beforeend', '<label><input type="radio" name="dia" value="' + d.toISOString().slice(0, 10) + '"><span><small>' + semana[d.getDay()] + '</small><b>' + d.getDate() + '</b><small>' + d.toLocaleDateString('pt-BR', { month: 'short' }) + '</small></span></label>');
}
function montarHoras() {
  const dia = form.dia.value; horasEl.innerHTML = '';
  if (!dia) { horasEl.innerHTML = '<p class="intro">Escolha um dia primeiro.</p>'; return; }
  const agora = new Date();
  for (let m = ABRE * 60; m < FECHA * 60; m += INTERVALO) {
    const h = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    const quando = new Date(dia + 'T' + h);
    const passou = quando <= agora;
    horasEl.insertAdjacentHTML('beforeend', '<label><input type="radio" name="hora" value="' + h + '"' + (passou ? ' disabled' : '') + '><span>' + h + '</span></label>');
  }
}
function resumo() {
  const s = form.servico.value, dia = form.dia.value, hora = form.hora?.value;
  const txt = document.getElementById('resumo');
  if (!dia || !hora) { txt.textContent = 'Escolha um dia e um horário.'; return null; }
  const data = new Date(dia + 'T' + hora).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  txt.textContent = s + ' · ' + data + ' às ' + hora;
  return { s, data, hora };
}
form.addEventListener('change', (e) => { if (e.target.name === 'dia') montarHoras(); resumo(); });
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const r = resumo();
  if (!r) { document.getElementById('resumo').scrollIntoView({ block: 'center' }); return; }
  abrirWhatsApp('Olá, ' + NEGOCIO + '! Quero agendar:\\n\\n' + r.s + '\\n' + r.data + ' às ' + r.hora + '\\n\\nNome: ' + form.nome.value.trim());
});
montarHoras();
`;
    return { html, css, js };
  }

  /* ---------------- Portfólio ---------------- */
  function portfolio(t, v) {
    const msg = `Olá! Vi seu portfólio e quero fazer um orçamento.`;
    const trabalhos = [['Projeto residencial', 'Reforma completa', 'g'], ['Loja no centro', 'Fachada e interior', ''], ['Casamento', 'Fotos do evento', ''], ['Identidade visual', 'Marca e cardápio', 'l'], ['Cozinha planejada', 'Antes e depois', ''], ['Ensaio externo', 'Fim de tarde', '']];
    const html = `${head(t, v, v.name + ' — Portfólio')}
<body>
  <header class="wrap topo">
    <a class="marca" href="#">${esc(v.name)}</a>
    <a class="btn-wa" href="${whatsLink(v.whatsapp, msg)}" target="_blank" rel="noopener">${ICON_WA}Orçamento</a>
  </header>
  <main>
    <section class="wrap apres">
      <h1>${esc(v.name)}</h1>
      <p>Diga em uma linha o que você faz e para quem${v.city ? `. Atendo ${esc(v.city)} e região` : ''}.</p>
    </section>
    <section class="wrap grade" aria-label="Trabalhos">
${trabalhos.map(([n, d, c], i) => `      <figure class="obra ${c}">
        <div class="foto f${i % 3}" role="img" aria-label="Troque pela foto: ${esc(n)}"></div>
        <figcaption><b>${esc(n)}</b><span>${esc(d)}</span></figcaption>
      </figure>`).join('\n')}
    </section>
    <section class="wrap bio">
      <h2>Quem faz</h2>
      <p>Apresente-se em poucas linhas: formação, tempo de experiência, como é trabalhar com você e o que o cliente recebe no final.</p>
    </section>
  </main>
${footer(v)}${waFloat(v, msg)}  <script src="script.js"></script>
</body>
</html>
`;
    const css = rootVars(v) + baseCss + `
body{font-family:'Figtree',system-ui,sans-serif;color:#151515;background:#fff}
.topo{display:flex;justify-content:space-between;align-items:center;padding:20px 0}
.marca{font-family:'Syne',sans-serif;font-weight:800;text-decoration:none;font-size:20px}
.topo .btn-wa{padding:10px 18px}
.apres{padding:clamp(40px,8vw,110px) 0 clamp(32px,5vw,64px)}
.apres h1{font-family:'Syne',sans-serif;font-weight:800;font-size:clamp(48px,11vw,150px);line-height:.88;letter-spacing:-.04em;margin:0 0 24px;color:var(--cor);overflow-wrap:anywhere}
.apres p{font-size:clamp(18px,2vw,22px);max-width:40ch;margin:0;color:#4b4b4b}
.grade{display:grid;grid-auto-flow:dense;grid-template-columns:repeat(3,1fr);grid-auto-rows:260px;gap:14px;padding-bottom:clamp(56px,8vw,104px)}
.obra{margin:0;position:relative;overflow:hidden;border-radius:6px}
.obra.g{grid-column:span 2;grid-row:span 2}.obra.l{grid-row:span 2}
.foto{position:absolute;inset:0;transition:transform .5s ease}
.f0{background:linear-gradient(135deg,var(--cor),color-mix(in srgb,var(--cor) 55%,#000))}
.f1{background:linear-gradient(160deg,var(--destaque),color-mix(in srgb,var(--destaque) 50%,var(--cor)))}
.f2{background:linear-gradient(120deg,color-mix(in srgb,var(--cor) 35%,#fff),color-mix(in srgb,var(--destaque) 40%,#fff))}
.obra:hover .foto{transform:scale(1.04)}
.obra figcaption{position:absolute;left:0;right:0;bottom:0;padding:16px;background:linear-gradient(transparent,rgba(0,0,0,.65));color:#fff}
.obra b{display:block;font-family:'Syne',sans-serif;font-size:19px}.obra span{font-size:14px;opacity:.85}
.bio{display:grid;grid-template-columns:1fr 2fr;gap:32px;padding-bottom:clamp(56px,8vw,104px)}
.bio h2{font-family:'Syne',sans-serif;font-size:32px;margin:0}.bio p{margin:0;font-size:19px;max-width:58ch}
.rodape{border-top:1px solid #eee;padding:28px 0 90px;font-size:15px;color:#555}
.rodape-in{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px}.rodape p{margin:0}
@media (max-width:760px){.grade{grid-template-columns:1fr 1fr;grid-auto-rows:180px}.obra.g{grid-column:span 2}.bio{grid-template-columns:1fr}}
`;
    return { html, css, js: sharedJs(v) + `\n// Fotos: coloque as imagens na pasta img/ e troque cada <div class="foto"> por <img class="foto" src="img/nome.jpg" alt="...">\n` };
  }

  /* ---------------- Catálogo ---------------- */
  function catalogo(t, v) {
    const produtos = [['Vestido midi', 'Roupas', 149.9], ['Camisa linho', 'Roupas', 119.9], ['Bolsa de palha', 'Acessórios', 89.9], ['Brinco dourado', 'Acessórios', 39.9], ['Sandália couro', 'Calçados', 159.9], ['Tênis branco', 'Calçados', 199.9]];
    const cats = [...new Set(produtos.map((p) => p[1]))];
    const html = `${head(t, v, v.name + ' — Catálogo')}
<body>
  <header class="topo">
    <div class="wrap topo-in">
      <span class="marca">${esc(v.name)}</span>
      <span class="topo-info">${v.city ? esc(v.city) + ' · ' : ''}Entregamos e enviamos</span>
    </div>
  </header>
  <main class="wrap">
    <h1>Catálogo</h1>
    <div class="filtros" role="group" aria-label="Filtrar por categoria">
      <button type="button" aria-pressed="true" data-cat="">Tudo</button>
${cats.map((c) => `      <button type="button" aria-pressed="false" data-cat="${esc(c)}">${esc(c)}</button>`).join('\n')}
    </div>
    <ul class="produtos">
${produtos.map(([n, c, p], i) => `      <li class="produto" data-cat="${esc(c)}">
        <div class="foto p${i % 3}" role="img" aria-label="Troque pela foto: ${esc(n)}"></div>
        <h2>${esc(n)}</h2>
        <p class="preco">${p.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
        <button class="pedir" type="button" data-nome="${esc(n)}" data-preco="${p}">${ICON_WA}Pedir</button>
      </li>`).join('\n')}
    </ul>
  </main>
${footer(v)}  <script src="script.js"></script>
</body>
</html>
`;
    const css = rootVars(v) + baseCss + `
body{font-family:'Onest',system-ui,sans-serif;color:#17171a;background:#fafafa}
.topo{border-bottom:1px solid #e9e9ec;background:#fff}
.topo-in{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;min-height:64px}
.marca{font-weight:800;font-size:21px;color:var(--cor)}.topo-info{font-size:14px;color:#6b6b72}
main h1{font-size:clamp(34px,5vw,52px);letter-spacing:-.03em;margin:40px 0 18px}
.filtros{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:28px}
.filtros button{font:inherit;font-weight:600;padding:9px 18px;border-radius:999px;border:1.5px solid #d6d6dc;background:#fff;cursor:pointer}
.filtros button[aria-pressed="true"]{background:var(--cor);border-color:var(--cor);color:var(--sobre-cor)}
.produtos{list-style:none;margin:0;padding:0 0 64px;display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:28px 20px}
@media (max-width:560px){.produtos{grid-template-columns:1fr 1fr;gap:22px 12px}.pedir{padding:8px 12px}}
.produto[hidden]{display:none}
.produto .foto{aspect-ratio:4/5;border-radius:4px;margin-bottom:12px}
.p0{background:color-mix(in srgb,var(--cor) 22%,#fff)}.p1{background:color-mix(in srgb,var(--destaque) 30%,#fff)}.p2{background:#ececef}
.produto h2{font-size:17px;font-weight:600;margin:0 0 2px}
.preco{margin:0 0 12px;font-weight:800;font-size:19px}
.pedir{display:inline-flex;align-items:center;gap:8px;font:inherit;font-weight:600;padding:9px 16px;border-radius:999px;border:0;background:#1fa855;color:#fff;cursor:pointer}
.pedir svg{width:18px;height:18px}.pedir:hover{background:#178b45}
.rodape{border-top:1px solid #e9e9ec;padding:28px 0 40px;font-size:15px;color:#6b6b72}
.rodape-in{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px}.rodape p{margin:0}
`;
    const js = sharedJs(v) + `
// Filtros por categoria
const botoes = document.querySelectorAll('.filtros button');
botoes.forEach((b) => b.addEventListener('click', () => {
  botoes.forEach((x) => x.setAttribute('aria-pressed', x === b));
  document.querySelectorAll('.produto').forEach((p) => { p.hidden = !!b.dataset.cat && p.dataset.cat !== b.dataset.cat; });
}));
// Pedir pelo WhatsApp
document.querySelectorAll('.pedir').forEach((b) => b.addEventListener('click', () => {
  abrirWhatsApp('Olá, ' + NEGOCIO + '! Tenho interesse em: ' + b.dataset.nome + ' (' + real(Number(b.dataset.preco)) + '). Ainda tem disponível?');
}));
`;
    return { html, css, js };
  }

  const BUILDERS = { landing, institucional, cardapio, agendamento, portfolio, catalogo };

  /* gera os arquivos do modelo; data: { name, whatsapp, city, instagram, color, accent } */
  function build(id, data) {
    const t = TEMPLATES.find((x) => x.id === id);
    if (!t) throw new Error('Modelo desconhecido: ' + id);
    const v = normalize(data || {});
    const out = BUILDERS[id](t, v);
    return {
      'index.html': out.html,
      'style.css': out.css,
      'script.js': out.js,
      'img/.gitkeep': ''
    };
  }

  /* página única (CSS e JS embutidos) para a prévia no diálogo de novo projeto */
  function preview(id, data) {
    const f = build(id, data);
    return f['index.html']
      .replace('<link rel="stylesheet" href="style.css">', '<style>' + f['style.css'] + '</style>')
      .replace('<script src="script.js"></script>', '<script>' + f['script.js'] + '</script>');
  }

  const api = { TEMPLATES, build, preview, whatsNumber, whatsLink, igHandle, onColor, normalize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NexTemplates = api;
})(typeof window !== 'undefined' ? window : globalThis);
