const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/main/textcodec.js');
const html = '<!DOCTYPE html>\n<html lang="pt-br">\n<body>\n  <h1>Olá, São Paulo — ação</h1>\n</body>\n</html>\n';

test('UTF-16 do Windows (com e sem BOM) vira texto normal e salva igual', () => {
  const le = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(html, 'utf16le')]);
  const r = C.decode(le); assert.equal(r.enc, 'utf16le'); assert.equal(r.text, html);
  assert.deepEqual(C.encode(r.text, r.enc).buf, le);
  const nobom = C.decode(Buffer.from(html, 'utf16le')); assert.equal(nobom.enc, 'utf16le'); assert.equal(nobom.text, html);
  const be = Buffer.from(html, 'utf16le'); for (let i = 0; i < be.length; i += 2) { const a = be[i]; be[i] = be[i + 1]; be[i + 1] = a; }
  assert.equal(C.decode(Buffer.concat([Buffer.from([0xfe, 0xff]), be])).text, html);
});
test('ANSI / Windows-1252 com acentos lê certo e grava os mesmos bytes', () => {
  const bytes = Buffer.from([0x4f, 0x6c, 0xe1, 0x20, 0x53, 0xe3, 0x6f, 0x20, 0x96, 0x20, 0x80, 0x0a]); // "Olá São – €\n"
  const r = C.decode(bytes); assert.equal(r.enc, 'cp1252'); assert.equal(r.text, 'Olá São – €\n');
  assert.deepEqual(C.encode(r.text, 'cp1252').buf, bytes);
  // emoji não existe no Windows-1252: grava em UTF-8 para não perder nada
  const e = C.encode('oi 😀', 'cp1252'); assert.equal(e.enc, 'utf8'); assert.equal(e.buf.toString('utf8'), 'oi 😀');
});
test('UTF-8 (com e sem BOM) continua igual; binário é recusado', () => {
  assert.deepEqual(C.decode(Buffer.from(html)), { text: html, enc: 'utf8' });
  const bom = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(html)]);
  const r = C.decode(bom); assert.equal(r.enc, 'utf8bom'); assert.deepEqual(C.encode(r.text, r.enc).buf, bom);
  assert.equal(C.decode(Buffer.from('PK\x03\x04\x14\x00\x06\x00\x08\x00\x00\x00!\x00binário', 'latin1')).binary, true);
  assert.equal(C.decode(Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x0a, 0x00, 0x01, 0x02, 0x03, 0xff])).binary, true);
});
