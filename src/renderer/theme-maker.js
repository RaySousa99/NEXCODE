// NEXCODE — criar temas: cores derivadas, contraste e validação de temas importados
(() => {
const HEX = /^#[0-9a-f]{6}$/i;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
function lum(h) { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; const [r, g, b] = rgb(h).map(f); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }
function contrast(a, b) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
const readableOn = (bg) => (contrast('#ffffff', bg) >= contrast('#111111', bg) ? '#ffffff' : '#111111');

/* as cores que a pessoa escolhe (poucas) -> tema completo do NEXCODE */
function build(d) {
  const dark = d.type !== 'light';
  const edge = dark ? '#ffffff' : '#000000';
  const ui = {
    bg: d.bg, p1: mix(d.bg, edge, dark ? 0.04 : 0.035), p2: mix(d.bg, edge, dark ? 0.075 : 0.065), p3: mix(d.bg, edge, dark ? 0.11 : 0.1), ln: mix(d.bg, edge, dark ? 0.16 : 0.14),
    ink: d.ink, mute: d.mute, acc: d.acc, acc2: d.acc2, sel: mix(d.code.bg, d.acc, dark ? 0.3 : 0.22), status: d.status, statusInk: readableOn(d.status)
  };
  ui.title = ui.p1;
  const c = d.code;
  const syn = { bg: c.bg, fg: c.fg, kw: c.kw, ctl: c.ctl, str: c.str, num: c.num, com: c.com, fn: c.fn, type: c.type, vr: c.fg, tag: c.tag, attr: c.attr, ln: mix(c.bg, c.com, 0.75), sel: ui.sel };
  return { id: d.id, n: d.n, type: dark ? 'dark' : 'light', custom: true, ui, syn };
}
/* tema completo -> as cores editáveis */
function draftOf(th, id, name) {
  return { id, n: name, type: th.type, bg: th.ui.bg, ink: th.ui.ink, mute: th.ui.mute, acc: th.ui.acc, acc2: th.ui.acc2, status: th.ui.status,
    code: { bg: th.syn.bg, fg: th.syn.fg, kw: th.syn.kw, ctl: th.syn.ctl, str: th.syn.str, num: th.syn.num, com: th.syn.com, fn: th.syn.fn, type: th.syn.type, tag: th.syn.tag, attr: th.syn.attr } };
}
/* contrastes que importam para ler: texto sobre o fundo (4,5:1) e comentários (3:1) */
function checks(th) {
  const out = [];
  const add = (key, fg, bg, min) => { const r = contrast(fg, bg); if (r < min) out.push({ key, ratio: Math.round(r * 10) / 10, min }); };
  add('ink', th.ui.ink, th.ui.bg, 4.5); add('mute', th.ui.mute, th.ui.p1, 3); add('status', th.ui.statusInk, th.ui.status, 4.5);
  for (const k of ['fg', 'kw', 'ctl', 'str', 'num', 'fn', 'type', 'tag', 'attr']) add('code.' + k, th.syn[k], th.syn.bg, 4.5);
  add('code.com', th.syn.com, th.syn.bg, 3);
  return out;
}
/* tema importado de um arquivo: só aceita o formato do NEXCODE com cores válidas */
function validate(obj) {
  const th = obj && obj.nexcode === 'theme' ? obj.theme : obj;
  if (!th || typeof th !== 'object' || !th.ui || !th.syn) return null;
  const uiKeys = ['bg', 'p1', 'p2', 'p3', 'ln', 'ink', 'mute', 'acc', 'acc2', 'sel', 'status', 'statusInk'];
  const synKeys = ['bg', 'fg', 'kw', 'ctl', 'str', 'num', 'com', 'fn', 'type', 'vr', 'tag', 'attr', 'ln', 'sel'];
  if (!uiKeys.every((k) => HEX.test(th.ui[k])) || !synKeys.every((k) => HEX.test(th.syn[k]))) return null;
  const n = String(th.n || 'Tema importado').slice(0, 40).trim() || 'Tema importado';
  const ui = Object.fromEntries(uiKeys.map((k) => [k, th.ui[k].toLowerCase()])); ui.title = HEX.test(th.ui.title || '') ? th.ui.title : ui.p1;
  return { id: 'meu-' + slug(n), n, type: th.type === 'light' ? 'light' : 'dark', custom: true, ui, syn: Object.fromEntries(synKeys.map((k) => [k, th.syn[k].toLowerCase()])) };
}
function slug(n) { return String(n).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'tema'; }
const api = { build, draftOf, checks, validate, contrast, mix, slug, HEX };
if (typeof window !== 'undefined') window.NexThemeMaker = api;
if (typeof module !== 'undefined') module.exports = api;
})();
