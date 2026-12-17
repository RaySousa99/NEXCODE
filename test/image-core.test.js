const test = require('node:test');
const assert = require('node:assert');
const C = require('../src/renderer/image-core.js');

function img(w, h, fn) { const px = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [r, g, b, a = 255] = fn(x, y); px.set([r, g, b, a], (y * w + x) * 4); } return px; }

test('ajustes neutros não mudam nada; brilho e contraste mudam no sentido certo', () => {
  const px = img(4, 4, (x) => [x * 60, 100, 200]);
  assert.deepStrictEqual([...C.adjust(px, 4, 4, { ...C.DEFAULTS })], [...px]);
  const bright = C.adjust(px, 4, 4, { ...C.DEFAULTS, brightness: 50 });
  assert.ok(bright[4] > px[4] && bright[5] > px[5]);
  const cont = C.adjust(px, 4, 4, { ...C.DEFAULTS, contrast: 60 });
  assert.ok(cont[0] < px[0] + 1 && cont[2] > px[2] - 1);
  const gray = C.adjust(px, 4, 4, { ...C.DEFAULTS, saturation: -100 });
  assert.ok(Math.abs(gray[4] - gray[5]) <= 1 && Math.abs(gray[5] - gray[6]) <= 1);
  const warm = C.adjust(px, 4, 4, { ...C.DEFAULTS, temperature: 50 });
  assert.ok(warm[5 * 4] >= px[5 * 4] && warm[5 * 4 + 2] < px[5 * 4 + 2]);
});

test('fundo branco é detectado e removido; o objeto fica', () => {
  const w = 40, h = 30;
  const px = img(w, h, (x, y) => (x > 12 && x < 28 && y > 8 && y < 22 ? [200, 30, 40] : [250, 250, 248]));
  const bg = C.borderBackground(px, w, h);
  assert.ok(bg.uniform);
  const mask = C.colorBackgroundMask(px, w, h, bg.color, 20);
  assert.strictEqual(mask[0], 0);                      // canto: fundo
  assert.strictEqual(mask[15 * w + 20], 255);          // centro: objeto
});

test('foto com fundo variado não é tratada como cor única', () => {
  const px = img(30, 30, (x, y) => [(x * 37) % 255, (y * 91) % 255, ((x + y) * 53) % 255]);
  assert.strictEqual(C.borderBackground(px, 30, 30).uniform, false);
});

test('varinha mágica pega só a área contínua', () => {
  const w = 10, h = 4;
  const px = img(w, h, (x) => (x === 5 ? [0, 0, 0] : [255, 255, 255]));
  const sel = C.floodSelect(px, w, h, [[0, 0]], 10);
  assert.strictEqual(sel[0], 1); assert.strictEqual(sel[4], 1); assert.strictEqual(sel[5], 0); assert.strictEqual(sel[6], 0);
});

test('girar, espelhar e recortar mantêm imagem e máscara juntas', () => {
  const w = 3, h = 2, px = img(w, h, (x, y) => [x * 10 + y, 0, 0]), mask = new Uint8Array([1, 2, 3, 4, 5, 6]);
  const r = C.rotate(px, mask, w, h, true);
  assert.strictEqual(r.w, 2); assert.strictEqual(r.h, 3);
  assert.deepStrictEqual([...r.mask], [4, 1, 5, 2, 6, 3]);
  const back = C.rotate(r.px, r.mask, r.w, r.h, false);
  assert.deepStrictEqual([...back.mask], [...mask]); assert.deepStrictEqual([...back.px], [...px]);
  assert.deepStrictEqual([...C.flip(px, mask, w, h).mask], [3, 2, 1, 6, 5, 4]);
  const c = C.crop(px, mask, w, h, { x: 1, y: 1, w: 2, h: 1 });
  assert.deepStrictEqual([c.w, c.h, ...c.mask], [2, 1, 5, 6]);
});

test('saída da IA vira máscara no tamanho da foto', () => {
  const out = new Float32Array(320 * 320);
  for (let y = 0; y < 320; y++) for (let x = 0; x < 320; x++) out[y * 320 + x] = x > 80 && x < 240 && y > 80 && y < 240 ? 0.95 : 0.02;
  const m = C.modelMask(out, 64, 48);
  assert.strictEqual(m[0], 0); assert.strictEqual(m[24 * 64 + 32], 255);
  assert.strictEqual(C.modelInput(new Uint8ClampedArray(320 * 320 * 4).fill(255)).length, 3 * 320 * 320);
});
