// NEXCODE — ao vivo: traduz edições do editor <-> Y.Text (Yjs) e prepara as mensagens entre anfitrião e convidados
(() => {
/* mudanças do Monaco (offset no texto antes da mudança) -> operações no Y.Text, do fim para o começo */
function changesToOps(changes) {
  return [...changes].sort((a, b) => b.rangeOffset - a.rangeOffset).map((c) => ({ at: c.rangeOffset, del: c.rangeLength, ins: c.text }));
}
function applyOps(ytext, ops) { for (const o of ops) { if (o.del) ytext.delete(o.at, o.del); if (o.ins) ytext.insert(o.at, o.ins); } }
/* delta do Yjs (retain/insert/delete em sequência) -> edições no texto ANTIGO, todas de uma vez (como o Monaco aplica) */
function deltaToEdits(delta) {
  const out = []; let idx = 0;
  for (const d of delta) {
    if (d.retain) idx += d.retain;
    else if (d.insert != null) out.push({ start: idx, end: idx, text: typeof d.insert === 'string' ? d.insert : '' });
    else if (d.delete) { out.push({ start: idx, end: idx + d.delete, text: '' }); idx += d.delete; }
  }
  // inserção logo depois de um trecho apagado no mesmo lugar: junta numa troca só
  const merged = [];
  for (const e of out) { const last = merged[merged.length - 1]; if (last && last.end === e.start && !last.text && e.start === e.end) { last.text = e.text; continue; } merged.push({ ...e }); }
  return merged;
}
/* aplica edições (coordenadas do texto antigo) numa string; usado nos testes e como conferência */
function applyEdits(text, edits) {
  let out = text;
  for (const e of [...edits].sort((a, b) => b.start - a.start)) out = out.slice(0, e.start) + e.text + out.slice(e.end);
  return out;
}
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s) => { const bin = atob(s); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return u8; };
/* arquivos que o anfitrião nunca compartilha (segredos) */
const SECRET = /(^|\/)(\.env(\.[\w.-]+)?|[^/]*\.(pem|key|p12|pfx|keystore|jks)|id_(rsa|ed25519|ecdsa)(\.pub)?|\.npmrc|\.pypirc|credentials(\.json)?|secrets?\.(json|ya?ml|toml))$/i;
const isSecret = (rel) => SECRET.test(String(rel)) && !/\.(example|sample|template)$/i.test(String(rel));
const COLORS = ['#e5534b', '#57ab5a', '#539bf5', '#c69026', '#b083f0', '#39c5cf', '#e275ad', '#ec775c'];
const colorFor = (n) => COLORS[Math.abs(n) % COLORS.length];
const api = { changesToOps, applyOps, deltaToEdits, applyEdits, b64, unb64, isSecret, colorFor };
if (typeof window !== 'undefined') window.NexLive = api;
if (typeof module !== 'undefined') module.exports = api;
})();
