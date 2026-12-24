/* NEXCODE — lê e grava arquivos de texto na codificação certa.
   Windows ainda tem muito arquivo em UTF-16 (PowerShell, Bloco de Notas antigo) e em ANSI/Windows-1252
   (acentos de programas antigos). Ler tudo como UTF-8 mostrava números e símbolos estranhos. */
const NAMES = { utf8: 'UTF-8', utf8bom: 'UTF-8 com BOM', utf16le: 'UTF-16 LE', utf16be: 'UTF-16 BE', cp1252: 'Windows-1252 (ANSI)' };

function swap16(buf) { const out = Buffer.from(buf); for (let i = 0; i + 1 < out.length; i += 2) { const a = out[i]; out[i] = out[i + 1]; out[i + 1] = a; } return out; }

/* devolve { text, enc } ou { binary: true } */
function decode(buf) {
  if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) return { text: buf.subarray(3).toString('utf8'), enc: 'utf8bom' };
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) return { text: buf.subarray(2).toString('utf16le'), enc: 'utf16le' };
  if (buf.length >= 2 && buf[0] === 0xfe && buf[1] === 0xff) return { text: swap16(buf.subarray(2)).toString('utf16le'), enc: 'utf16be' };
  const sample = buf.subarray(0, 8000);
  let zEven = 0, zOdd = 0, ctrl = 0;
  for (let i = 0; i < sample.length; i++) {
    const b = sample[i];
    if (b === 0) { if (i % 2) zOdd++; else zEven++; }
    else if (b < 9 || (b > 13 && b < 32 && b !== 27)) ctrl++;
  }
  const half = Math.max(1, sample.length / 2);
  // UTF-16 sem BOM: texto comum tem um byte zero em toda posição par ou ímpar
  if (zOdd / half > 0.3 && zEven / half < 0.05) return { text: buf.toString('utf16le'), enc: 'utf16le' };
  if (zEven / half > 0.3 && zOdd / half < 0.05) return { text: swap16(buf).toString('utf16le'), enc: 'utf16be' };
  if (zEven + zOdd > 0 || ctrl / Math.max(1, sample.length) > 0.1) return { binary: true };
  try { return { text: new TextDecoder('utf-8', { fatal: true }).decode(buf), enc: 'utf8' }; }
  catch { return { text: new TextDecoder('windows-1252').decode(buf), enc: 'cp1252' }; }
}

let cp1252Map = null;
function encodeCp1252(text) {
  if (!cp1252Map) {
    cp1252Map = new Map();
    const dec = new TextDecoder('windows-1252');
    for (let b = 0x80; b <= 0x9f; b++) { const ch = dec.decode(Uint8Array.of(b)); if (ch !== '\ufffd') cp1252Map.set(ch, b); }
  }
  const out = Buffer.alloc(text.length);
  for (let i = 0; i < text.length; i++) {
    const ch = text[i], c = ch.charCodeAt(0);
    if (c < 0x80 || (c >= 0xa0 && c <= 0xff)) out[i] = c;
    else if (cp1252Map.has(ch)) out[i] = cp1252Map.get(ch);
    else return null; // caractere que não existe no Windows-1252 (ex.: emoji): grava em UTF-8
  }
  return out;
}
/* texto -> bytes na codificação do arquivo; devolve também a codificação usada */
function encode(text, enc = 'utf8') {
  text = String(text);
  if (enc === 'utf8bom') return { buf: Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(text, 'utf8')]), enc };
  if (enc === 'utf16le') return { buf: Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, 'utf16le')]), enc };
  if (enc === 'utf16be') return { buf: Buffer.concat([Buffer.from([0xfe, 0xff]), swap16(Buffer.from(text, 'utf16le'))]), enc };
  if (enc === 'cp1252') { const b = encodeCp1252(text); if (b) return { buf: b, enc }; }
  return { buf: Buffer.from(text, 'utf8'), enc: 'utf8' };
}

module.exports = { decode, encode, NAMES };
