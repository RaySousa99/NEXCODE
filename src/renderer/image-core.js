/* NEXCODE — editor de fotos: a parte de cálculo (sem tela). Usada pelo editor e pelos testes.
   Imagens em RGBA (Uint8ClampedArray) e máscara de recorte em Uint8Array (255 = mantém, 0 = some). */
(function (root) {
  'use strict';

  const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const DEFAULTS = { exposure: 0, brightness: 0, contrast: 0, highlights: 0, shadows: 0, saturation: 0, temperature: 0, sharpness: 0 };
  const isNeutral = (p) => Object.keys(DEFAULTS).every((k) => !p[k]);

  /* ajustes de luz e cor (todos de -100 a 100; nitidez de 0 a 100) */
  function adjust(src, w, h, p) {
    const out = new Uint8ClampedArray(src.length);
    if (isNeutral(p)) { out.set(src); return out; }
    // exposição, brilho e contraste viram uma tabela (rápido)
    const ex = Math.pow(2, (p.exposure || 0) / 50), br = (p.brightness || 0) * 1.28;
    const c = (p.contrast || 0) * 2.55, cf = (259 * (c + 255)) / (255 * (259 - c));
    const lut = new Float32Array(256);
    for (let i = 0; i < 256; i++) lut[i] = cf * (i * ex + br - 128) + 128;
    const hi = (p.highlights || 0) * 0.55, sh = (p.shadows || 0) * 0.55, sat = 1 + (p.saturation || 0) / 100, tp = (p.temperature || 0) * 0.32;
    const tone = hi || sh || sat !== 1 || tp;
    for (let i = 0; i < src.length; i += 4) {
      let r = lut[src[i]], g = lut[src[i + 1]], b = lut[src[i + 2]];
      if (tone) {
        const L = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        const d = hi * smooth(0.45, 1, L) + sh * (1 - smooth(0, 0.55, L));
        r += d; g += d; b += d;
        if (sat !== 1) { const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b; r = gray + (r - gray) * sat; g = gray + (g - gray) * sat; b = gray + (b - gray) * sat; }
        r += tp; b -= tp;
      }
      out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = src[i + 3];
    }
    if (p.sharpness > 0) sharpen(out, w, h, p.sharpness / 100);
    return out;
  }
  /* nitidez: máscara de nitidez com vizinhança 3x3 */
  function sharpen(px, w, h, amount) {
    const copy = new Uint8ClampedArray(px), k = amount * 1.6;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = (y * w + x) * 4;
        for (let ch = 0; ch < 3; ch++) {
          const c = copy[i + ch];
          const blur = (copy[i - 4 + ch] + copy[i + 4 + ch] + copy[i - w * 4 + ch] + copy[i + w * 4 + ch]) / 4;
          px[i + ch] = clamp(c + k * (c - blur));
        }
      }
    }
  }

  /* o fundo é de uma cor só? olha a borda da foto */
  function borderBackground(px, w, h) {
    const samples = [];
    const step = Math.max(1, Math.floor((w + h) / 400));
    const take = (x, y) => { const i = (y * w + x) * 4; if (px[i + 3] > 10) samples.push([px[i], px[i + 1], px[i + 2]]); };
    for (let x = 0; x < w; x += step) { take(x, 0); take(x, h - 1); }
    for (let y = 0; y < h; y += step) { take(0, y); take(w - 1, y); }
    if (!samples.length) return null;
    const med = [0, 1, 2].map((ch) => samples.map((s) => s[ch]).sort((a, b) => a - b)[samples.length >> 1]);
    const near = samples.filter((s) => dist(s, med) < 40).length / samples.length;
    return { color: med, uniform: near >= 0.7, share: near };
  }
  const dist = (a, b) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);

  /* varinha mágica: a partir de pontos, marca a área contínua de cor parecida. Devolve Uint8Array (1 = pega) */
  function floodSelect(px, w, h, seeds, tolerance, refColor) {
    const sel = new Uint8Array(w * h), tol2 = (tolerance * 4.42) ** 2; // 0..100 -> distância RGB
    const stack = [];
    for (const [x, y] of seeds) if (x >= 0 && y >= 0 && x < w && y < h) stack.push(y * w + x);
    const ref = refColor || (stack.length ? [px[stack[0] * 4], px[stack[0] * 4 + 1], px[stack[0] * 4 + 2]] : [0, 0, 0]);
    while (stack.length) {
      const p = stack.pop();
      if (sel[p]) continue;
      const i = p * 4, dr = px[i] - ref[0], dg = px[i + 1] - ref[1], db = px[i + 2] - ref[2];
      if (dr * dr + dg * dg + db * db > tol2) continue;
      sel[p] = 1;
      const x = p % w;
      if (x > 0) stack.push(p - 1);
      if (x < w - 1) stack.push(p + 1);
      if (p >= w) stack.push(p - w);
      if (p < w * (h - 1)) stack.push(p + w);
    }
    return sel;
  }
  /* fundo de cor única: tudo que encosta na borda com a cor do fundo some */
  function colorBackgroundMask(px, w, h, color, tolerance = 22) {
    const seeds = [];
    for (let x = 0; x < w; x++) { seeds.push([x, 0], [x, h - 1]); }
    for (let y = 0; y < h; y++) { seeds.push([0, y], [w - 1, y]); }
    const sel = floodSelect(px, w, h, seeds, tolerance, color);
    const mask = new Uint8Array(w * h);
    for (let i = 0; i < mask.length; i++) mask[i] = sel[i] ? 0 : 255;
    return feather(mask, w, h, 1);
  }
  /* suaviza a borda da máscara (desfoque em caixa) */
  function feather(mask, w, h, r) {
    if (r < 1) return mask;
    const tmp = new Uint8Array(mask.length), out = new Uint8Array(mask.length);
    for (let y = 0; y < h; y++) {
      let acc = 0; const row = y * w;
      for (let x = -r; x <= r; x++) acc += mask[row + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) {
        tmp[row + x] = acc / (2 * r + 1);
        acc += mask[row + Math.min(w - 1, x + r + 1)] - mask[row + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let y = -r; y <= r; y++) acc += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) {
        out[y * w + x] = acc / (2 * r + 1);
        acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
      }
    }
    return out;
  }

  /* IA (U²-Net): prepara a entrada 1x3x320x320 normalizada */
  const MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
  function modelInput(px320) {
    const n = 320 * 320, data = new Float32Array(3 * n);
    let max = 1;
    for (let i = 0; i < n; i++) max = Math.max(max, px320[i * 4], px320[i * 4 + 1], px320[i * 4 + 2]);
    for (let i = 0; i < n; i++) for (let ch = 0; ch < 3; ch++) data[ch * n + i] = (px320[i * 4 + ch] / max - MEAN[ch]) / STD[ch];
    return data;
  }
  /* saída do modelo (320x320, 0..1) -> máscara no tamanho da foto, com borda suave */
  function modelMask(out320, w, h) {
    let lo = Infinity, hi = -Infinity;
    for (const v of out320) { if (v < lo) lo = v; if (v > hi) hi = v; }
    const span = hi - lo || 1, mask = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const fy = Math.min(319, (y + 0.5) * 320 / h - 0.5), y0 = Math.max(0, Math.floor(fy)), y1 = Math.min(319, y0 + 1), ty = fy - y0;
      for (let x = 0; x < w; x++) {
        const fx = Math.min(319, (x + 0.5) * 320 / w - 0.5), x0 = Math.max(0, Math.floor(fx)), x1 = Math.min(319, x0 + 1), tx = fx - x0;
        const v = (out320[y0 * 320 + x0] * (1 - tx) + out320[y0 * 320 + x1] * tx) * (1 - ty) + (out320[y1 * 320 + x0] * (1 - tx) + out320[y1 * 320 + x1] * tx) * ty;
        mask[y * w + x] = Math.round(255 * smooth(0.25, 0.75, (v - lo) / span));
      }
    }
    return mask;
  }

  /* girar 90° (sentido horário ou anti) e espelhar: RGBA e máscara juntos */
  function rotate(px, mask, w, h, cw) {
    const np = new Uint8ClampedArray(px.length), nm = new Uint8Array(mask.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const nx = cw ? h - 1 - y : y, ny = cw ? x : w - 1 - x, s = y * w + x, d = ny * h + nx;
      np[d * 4] = px[s * 4]; np[d * 4 + 1] = px[s * 4 + 1]; np[d * 4 + 2] = px[s * 4 + 2]; np[d * 4 + 3] = px[s * 4 + 3]; nm[d] = mask[s];
    }
    return { px: np, mask: nm, w: h, h: w };
  }
  function flip(px, mask, w, h, horizontal = true) {
    const np = new Uint8ClampedArray(px.length), nm = new Uint8Array(mask.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const s = y * w + x, d = horizontal ? y * w + (w - 1 - x) : (h - 1 - y) * w + x;
      np.set(px.subarray(s * 4, s * 4 + 4), d * 4); nm[d] = mask[s];
    }
    return { px: np, mask: nm, w, h };
  }
  function crop(px, mask, w, h, r) {
    const x0 = Math.max(0, Math.round(r.x)), y0 = Math.max(0, Math.round(r.y));
    const cw = Math.max(1, Math.min(w - x0, Math.round(r.w))), ch = Math.max(1, Math.min(h - y0, Math.round(r.h)));
    const np = new Uint8ClampedArray(cw * ch * 4), nm = new Uint8Array(cw * ch);
    for (let y = 0; y < ch; y++) {
      np.set(px.subarray(((y + y0) * w + x0) * 4, ((y + y0) * w + x0 + cw) * 4), y * cw * 4);
      nm.set(mask.subarray((y + y0) * w + x0, (y + y0) * w + x0 + cw), y * cw);
    }
    return { px: np, mask: nm, w: cw, h: ch };
  }
  /* aplica a máscara como transparência */
  function compose(adjusted, mask) {
    for (let i = 0, p = 0; p < mask.length; i += 4, p++) adjusted[i + 3] = (adjusted[i + 3] * mask[p]) / 255;
    return adjusted;
  }
  const hasTransparency = (mask) => { for (let i = 0; i < mask.length; i++) if (mask[i] < 255) return true; return false; };

  const api = { DEFAULTS, isNeutral, adjust, borderBackground, floodSelect, colorBackgroundMask, feather, modelInput, modelMask, rotate, flip, crop, compose, hasTransparency };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NexImageCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
