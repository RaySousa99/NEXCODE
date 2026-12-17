/* NEXCODE — editor de fotos (dentro da aba da imagem).
   Ajustes de luz e cor, girar/espelhar/recortar e remover fundo:
   - automático: detecta se o fundo é de uma cor só (rápido) ou usa IA (U²-Net, roda no computador);
   - manual: borracha, restaurar e varinha mágica.
   A conta pesada fica em image-core.js. */
(function (root) {
  'use strict';
  const C = () => root.NexImageCore;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SLIDERS = [['exposure', -100, 100], ['brightness', -100, 100], ['contrast', -100, 100], ['highlights', -100, 100], ['shadows', -100, 100], ['saturation', -100, 100], ['temperature', -100, 100], ['sharpness', 0, 100]];
  const PREVIEW_MAX = 1600;
  let ortSession = null, ortLoading = null;

  /* carrega o executor ONNX (só na primeira vez que a IA é usada) */
  function loadOrt() {
    if (root.ort) return Promise.resolve(root.ort);
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = new URL('../../node_modules/onnxruntime-web/dist/ort.wasm.min.js', location.href).href;
      s.onload = () => {
        const ort = root.ort; if (!ort) return reject(new Error('Executor de IA indisponível.'));
        ort.env.wasm.wasmPaths = new URL('../../node_modules/onnxruntime-web/dist/', location.href).href;
        ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false;
        resolve(ort);
      };
      s.onerror = () => reject(new Error('Não deu para carregar o executor de IA.'));
      document.head.appendChild(s);
    });
  }
  async function session(api) {
    if (ortSession) return ortSession;
    if (!ortLoading) ortLoading = (async () => {
      const ort = await loadOrt();
      const bytes = await api.loadModel();
      ortSession = await ort.InferenceSession.create(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), { executionProviders: ['wasm'] });
      return ortSession;
    })().finally(() => { ortLoading = null; });
    return ortLoading;
  }

  function open(container, opts) {
    const { t, toast } = opts;
    const st = { W: 0, H: 0, px: null, mask: null, params: { ...C().DEFAULTS }, tool: null, brush: 40, soft: 50, tol: 25, bg: 'check', zoom: 1, ox: 0, oy: 0, undo: [], redo: [], dirty: false, busy: false, crop: null };
    let pw = 0, ph = 0, ppx = null, pmask = null, padj = null, padjKey = '';
    container.innerHTML = `<div class="ie" tabindex="-1">
      <div class="ie-top">
        <button class="btn sm" data-ie="close" title="${esc(t('ie.back'))}">← ${esc(t('ie.back'))}</button>
        <span class="ie-name">${esc(opts.name)}</span>
        <span class="ie-sep"></span>
        <button class="ib" data-ie="undo" title="${esc(t('ie.undo'))} (Ctrl+Z)">↶</button><button class="ib" data-ie="redo" title="${esc(t('ie.redo'))} (Ctrl+Y)">↷</button>
        <span class="ie-sep"></span>
        <button class="ib" data-ie="rotL" title="${esc(t('ie.rotL'))}">⟲</button><button class="ib" data-ie="rotR" title="${esc(t('ie.rotR'))}">⟳</button><button class="ib" data-ie="flip" title="${esc(t('ie.flip'))}">⇋</button><button class="ib" data-ie="crop" title="${esc(t('ie.crop'))}">✂</button>
        <span class="ie-sep"></span>
        <button class="ib" data-ie="zoomOut">−</button><span class="ie-zoom" data-ie-zoom>100%</span><button class="ib" data-ie="zoomIn">+</button><button class="btn sm" data-ie="fit">${esc(t('ie.fit'))}</button>
        <span class="ie-flex"></span>
        <button class="btn sm" data-ie="saveReplace">${esc(t('ie.saveReplace'))}</button><button class="btn sm pri" data-ie="saveCopy">${esc(t('ie.saveCopy'))}</button>
      </div>
      <div class="ie-main">
        <div class="ie-stage" data-ie-stage><canvas class="ie-cv"></canvas><div class="ie-cursor" hidden></div><div class="ie-cropbox" hidden><div class="ie-cropbar"><button class="btn sm pri" data-ie="cropApply">${esc(t('ie.cropApply'))}</button><button class="btn sm" data-ie="cropCancel">${esc(t('cancel'))}</button></div></div><div class="ie-busy" hidden><span></span></div></div>
        <aside class="ie-side">
          <div class="ie-tabs"><button data-ietab="adjust" aria-pressed="true">${esc(t('ie.tabAdjust'))}</button><button data-ietab="bg" aria-pressed="false">${esc(t('ie.tabBg'))}</button></div>
          <div class="ie-pane" data-iepane="adjust">
            ${SLIDERS.map(([k, min, max]) => `<label class="ie-sl"><span>${esc(t('ie.' + k))}<b data-iev="${k}">0</b></span><input type="range" min="${min}" max="${max}" value="0" data-iep="${k}"></label>`).join('')}
            <button class="btn sm" data-ie="resetAdjust">${esc(t('ie.reset'))}</button>
          </div>
          <div class="ie-pane" data-iepane="bg" hidden>
            <div class="ie-h">${esc(t('ie.autoTitle'))}</div>
            <select class="ie-sel" data-ie-mode><option value="auto">${esc(t('ie.modeAuto'))}</option><option value="ai">${esc(t('ie.modeAi'))}</option><option value="color">${esc(t('ie.modeColor'))}</option></select>
            <button class="btn pri ie-wide" data-ie="autoBg">${esc(t('ie.removeBg'))}</button>
            <p class="ie-note" data-ie-note>${esc(t('ie.autoNote'))}</p>
            <div class="ie-h">${esc(t('ie.manualTitle'))}</div>
            <div class="ie-tools"><button data-tool="erase" aria-pressed="false" title="B">${esc(t('ie.erase'))}</button><button data-tool="restore" aria-pressed="false" title="R">${esc(t('ie.restore'))}</button><button data-tool="wand" aria-pressed="false" title="W">${esc(t('ie.wand'))}</button></div>
            <label class="ie-sl"><span>${esc(t('ie.brush'))}<b data-iev="brush">40</b></span><input type="range" min="4" max="200" value="40" data-ies="brush"></label>
            <label class="ie-sl"><span>${esc(t('ie.soft'))}<b data-iev="soft">50</b></span><input type="range" min="0" max="100" value="50" data-ies="soft"></label>
            <label class="ie-sl"><span>${esc(t('ie.tol'))}<b data-iev="tol">25</b></span><input type="range" min="1" max="100" value="25" data-ies="tol"></label>
            <p class="ie-note">${esc(t('ie.manualNote'))}</p>
            <div class="ie-h">${esc(t('ie.preview'))}</div>
            <div class="ie-tools"><button data-bgv="check" aria-pressed="true">${esc(t('ie.bgCheck'))}</button><button data-bgv="white" aria-pressed="false">${esc(t('ie.bgWhite'))}</button><button data-bgv="black" aria-pressed="false">${esc(t('ie.bgBlack'))}</button></div>
            <button class="btn sm ie-wide" data-ie="clearMask">${esc(t('ie.clearMask'))}</button>
          </div>
        </aside>
      </div>
    </div>`;
    const $ = (sel) => container.querySelector(sel), $$ = (sel) => [...container.querySelectorAll(sel)];
    const stage = $('[data-ie-stage]'), cv = $('.ie-cv'), ctx = cv.getContext('2d'), cursor = $('.ie-cursor'), cropBox = $('.ie-cropbox');
    const pcv = document.createElement('canvas'), pctx = pcv.getContext('2d', { willReadFrequently: true });

    /* ---------- prévia em tamanho reduzido (rápida) ---------- */
    function buildPreview() {
      const s = Math.min(1, PREVIEW_MAX / Math.max(st.W, st.H));
      pw = Math.max(1, Math.round(st.W * s)); ph = Math.max(1, Math.round(st.H * s));
      const full = document.createElement('canvas'); full.width = st.W; full.height = st.H;
      full.getContext('2d').putImageData(new ImageData(st.px, st.W, st.H), 0, 0);
      pcv.width = pw; pcv.height = ph;
      pctx.imageSmoothingQuality = 'high'; pctx.clearRect(0, 0, pw, ph); pctx.drawImage(full, 0, 0, pw, ph);
      ppx = pctx.getImageData(0, 0, pw, ph).data;
      pmask = new Uint8Array(pw * ph); syncPreviewMask(0, 0, st.W, st.H);
      padjKey = '';
    }
    function syncPreviewMask(x0, y0, x1, y1) {
      const sx = st.W / pw, sy = st.H / ph;
      const px0 = Math.max(0, Math.floor(x0 / sx)), py0 = Math.max(0, Math.floor(y0 / sy)), px1 = Math.min(pw, Math.ceil(x1 / sx)), py1 = Math.min(ph, Math.ceil(y1 / sy));
      for (let y = py0; y < py1; y++) for (let x = px0; x < px1; x++) pmask[y * pw + x] = st.mask[Math.min(st.H - 1, Math.floor((y + 0.5) * sy)) * st.W + Math.min(st.W - 1, Math.floor((x + 0.5) * sx))];
    }
    let raf = 0;
    const render = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); };
    function draw() {
      if (!ppx) return; // a imagem ainda está carregando
      const key = JSON.stringify(st.params);
      if (key !== padjKey) { padj = C().adjust(ppx, pw, ph, st.params); padjKey = key; }
      const out = new Uint8ClampedArray(padj); C().compose(out, pmask);
      pctx.putImageData(new ImageData(out, pw, ph), 0, 0);
      const r = stage.getBoundingClientRect();
      cv.width = Math.max(1, Math.round(r.width * devicePixelRatio)); cv.height = Math.max(1, Math.round(r.height * devicePixelRatio));
      cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px';
      ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
      ctx.clearRect(0, 0, r.width, r.height);
      const dw = st.W * st.zoom, dh = st.H * st.zoom;
      // fundo de transparência
      if (st.bg === 'check') {
        ctx.save(); ctx.beginPath(); ctx.rect(st.ox, st.oy, dw, dh); ctx.clip();
        const s = 10; for (let y = 0; y < dh; y += s) for (let x = 0; x < dw; x += s) { ctx.fillStyle = ((x / s + y / s) & 1) ? '#cfd3da' : '#f4f5f7'; ctx.fillRect(st.ox + x, st.oy + y, s, s); }
        ctx.restore();
      } else { ctx.fillStyle = st.bg === 'white' ? '#fff' : '#000'; ctx.fillRect(st.ox, st.oy, dw, dh); }
      ctx.imageSmoothingEnabled = st.zoom < 2; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(pcv, st.ox, st.oy, dw, dh);
      $('[data-ie-zoom]').textContent = Math.round(st.zoom * 100) + '%';
      $('[data-ie="undo"]').disabled = !st.undo.length; $('[data-ie="redo"]').disabled = !st.redo.length;
    }
    function fit() {
      const r = stage.getBoundingClientRect();
      st.zoom = Math.min((r.width - 40) / st.W, (r.height - 40) / st.H, 1);
      st.ox = (r.width - st.W * st.zoom) / 2; st.oy = (r.height - st.H * st.zoom) / 2; render();
    }
    function zoomAt(f, cx, cy) {
      const r = stage.getBoundingClientRect(); cx = cx ?? r.width / 2; cy = cy ?? r.height / 2;
      const nz = Math.min(16, Math.max(0.03, st.zoom * f));
      st.ox = cx - ((cx - st.ox) * nz) / st.zoom; st.oy = cy - ((cy - st.oy) * nz) / st.zoom; st.zoom = nz; render();
    }

    /* ---------- desfazer/refazer ---------- */
    const undoMax = () => (st.W * st.H > 6e6 ? 6 : 16);
    function snapshot(geom) { return { geom, px: geom ? st.px : null, mask: new Uint8Array(st.mask), W: st.W, H: st.H, params: { ...st.params } }; }
    function pushUndo(geom = false) { st.undo.push(snapshot(geom)); if (st.undo.length > undoMax()) st.undo.shift(); st.redo = []; st.dirty = true; }
    function restore(s) {
      const geom = s.geom || s.W !== st.W || s.H !== st.H;
      if (s.px) st.px = s.px;
      st.mask = s.mask; st.W = s.W; st.H = s.H; st.params = { ...s.params }; syncSliders();
      if (geom) { buildPreview(); fit(); } else { syncPreviewMask(0, 0, st.W, st.H); padjKey = ''; render(); }
    }
    function undo() { const s = st.undo.pop(); if (!s) return; st.redo.push(snapshot(s.geom)); restore(s); }
    function redo() { const s = st.redo.pop(); if (!s) return; st.undo.push(snapshot(s.geom)); restore(s); }

    /* ---------- girar, espelhar, recortar ---------- */
    function geom(fn) { pushUndo(true); const r = fn(); st.px = r.px; st.mask = r.mask; st.W = r.w; st.H = r.h; buildPreview(); fit(); }

    /* ---------- pincel e varinha ---------- */
    const toImage = (e) => { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left - st.ox) / st.zoom, y: (e.clientY - r.top - st.oy) / st.zoom }; };
    function paint(x, y) {
      const rad = st.brush / 2 / st.zoom, hard = 1 - st.soft / 100, erase = st.tool === 'erase';
      const x0 = Math.max(0, Math.floor(x - rad)), x1 = Math.min(st.W, Math.ceil(x + rad)), y0 = Math.max(0, Math.floor(y - rad)), y1 = Math.min(st.H, Math.ceil(y + rad));
      for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
        const d = Math.hypot(xx + 0.5 - x, yy + 0.5 - y) / rad; if (d > 1) continue;
        const a = d <= hard ? 1 : 1 - (d - hard) / (1 - hard || 1);
        const i = yy * st.W + xx;
        st.mask[i] = erase ? Math.min(st.mask[i], Math.round(255 * (1 - a))) : Math.max(st.mask[i], Math.round(255 * a));
      }
      syncPreviewMask(x0, y0, x1, y1); render();
    }
    function wand(x, y, add) {
      const sel = C().floodSelect(st.px, st.W, st.H, [[Math.floor(x), Math.floor(y)]], st.tol);
      pushUndo();
      for (let i = 0; i < sel.length; i++) if (sel[i]) st.mask[i] = add ? 255 : 0;
      st.mask = C().feather(st.mask, st.W, st.H, 1);
      syncPreviewMask(0, 0, st.W, st.H); render();
    }
    let drag = null;
    stage.addEventListener('pointerdown', (e) => {
      if (st.busy || e.button === 2) return;
      stage.setPointerCapture(e.pointerId);
      const p = toImage(e);
      if (e.button === 1 || e.altKey && !st.tool || spaceDown || !st.tool) { drag = { pan: true, x: e.clientX, y: e.clientY, ox: st.ox, oy: st.oy }; stage.classList.add('panning'); return; }
      if (st.tool === 'crop') { drag = { crop: true, x0: p.x, y0: p.y }; st.crop = { x: p.x, y: p.y, w: 0, h: 0 }; showCrop(); return; }
      if (st.tool === 'wand') { wand(p.x, p.y, e.altKey); return; }
      pushUndo(); drag = { brush: true, last: p }; paint(p.x, p.y);
    });
    stage.addEventListener('pointermove', (e) => {
      const r = stage.getBoundingClientRect();
      if (st.tool === 'erase' || st.tool === 'restore') { cursor.hidden = false; cursor.style.width = cursor.style.height = st.brush + 'px'; cursor.style.left = e.clientX - r.left + 'px'; cursor.style.top = e.clientY - r.top + 'px'; } else cursor.hidden = true;
      if (!drag) return;
      if (drag.pan) { st.ox = drag.ox + e.clientX - drag.x; st.oy = drag.oy + e.clientY - drag.y; render(); if (st.crop) showCrop(); return; }
      const p = toImage(e);
      if (drag.crop) { st.crop = { x: Math.min(drag.x0, p.x), y: Math.min(drag.y0, p.y), w: Math.abs(p.x - drag.x0), h: Math.abs(p.y - drag.y0) }; showCrop(); return; }
      if (drag.brush) {
        const steps = Math.max(1, Math.ceil(Math.hypot(p.x - drag.last.x, p.y - drag.last.y) / Math.max(1, st.brush / 4 / st.zoom)));
        for (let s = 1; s <= steps; s++) paint(drag.last.x + ((p.x - drag.last.x) * s) / steps, drag.last.y + ((p.y - drag.last.y) * s) / steps);
        drag.last = p;
      }
    });
    const endDrag = () => { if (drag?.pan) stage.classList.remove('panning'); drag = null; };
    stage.addEventListener('pointerup', endDrag); stage.addEventListener('pointercancel', endDrag);
    stage.addEventListener('pointerleave', () => { cursor.hidden = true; });
    stage.addEventListener('wheel', (e) => { e.preventDefault(); const r = stage.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); if (st.crop) showCrop(); }, { passive: false });
    let spaceDown = false;
    function showCrop() {
      const c = st.crop; if (!c) { cropBox.hidden = true; return; }
      cropBox.hidden = false;
      Object.assign(cropBox.style, { left: st.ox + c.x * st.zoom + 'px', top: st.oy + c.y * st.zoom + 'px', width: c.w * st.zoom + 'px', height: c.h * st.zoom + 'px' });
    }
    function setTool(tool) {
      st.tool = st.tool === tool ? null : tool;
      $$('[data-tool]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tool === st.tool));
      $('[data-ie="crop"]').setAttribute('aria-pressed', st.tool === 'crop');
      stage.dataset.tool = st.tool || '';
      if (st.tool !== 'crop') { st.crop = null; showCrop(); }
    }

    /* ---------- remover fundo automático ---------- */
    async function busy(text, fn) {
      st.busy = true; const b = $('.ie-busy'); b.hidden = false; b.firstElementChild.textContent = text;
      try { return await fn((msg) => { b.firstElementChild.textContent = msg; }); } finally { st.busy = false; b.hidden = true; }
    }
    async function aiMask(status) {
      const sess = await session({ loadModel: () => { status(t('ie.modelDownloading', { p: 0 })); return opts.loadModel((p) => status(t('ie.modelDownloading', { p }))); } });
      status(t('ie.aiWorking'));
      const c = document.createElement('canvas'); c.width = 320; c.height = 320;
      const cc = c.getContext('2d', { willReadFrequently: true }); const full = document.createElement('canvas'); full.width = st.W; full.height = st.H;
      full.getContext('2d').putImageData(new ImageData(st.px, st.W, st.H), 0, 0);
      cc.drawImage(full, 0, 0, 320, 320);
      const input = C().modelInput(cc.getImageData(0, 0, 320, 320).data);
      const ort = root.ort, feeds = { [sess.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, 320, 320]) };
      await new Promise((r) => setTimeout(r, 30));
      const res = await sess.run(feeds);
      return C().modelMask(res[sess.outputNames[0]].data, st.W, st.H);
    }
    async function autoBg() {
      const mode = $('[data-ie-mode]').value, note = $('[data-ie-note]');
      await busy(t('ie.analyzing'), async (status) => {
        const bg = C().borderBackground(st.px, st.W, st.H);
        let mask, used;
        if (mode === 'color' || (mode === 'auto' && bg?.uniform)) { mask = C().colorBackgroundMask(st.px, st.W, st.H, bg.color, Math.max(12, st.tol)); used = 'color'; }
        else {
          try { mask = await aiMask(status); used = 'ai'; }
          catch (err) {
            if (mode === 'ai' || !bg) throw err;
            mask = C().colorBackgroundMask(st.px, st.W, st.H, bg.color, Math.max(12, st.tol)); used = 'colorFallback';
            toast(t('ie.aiFallback', { e: String(err.message || err) }), 'info');
          }
        }
        pushUndo(); st.mask = mask; syncPreviewMask(0, 0, st.W, st.H); render();
        note.textContent = t('ie.used.' + used);
        if (!st.bgTouched) { st.bg = 'check'; $$('[data-bgv]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.bgv === 'check')); }
      }).catch((err) => toast(t('ie.bgFail', { e: String(err.message || err) }), 'err'));
    }

    /* ---------- salvar ---------- */
    async function exportImage(mode) {
      return busy(t('ie.saving'), async () => {
        const transparent = C().hasTransparency(st.mask);
        const ext = (opts.name.match(/\.([^.]+)$/)?.[1] || 'png').toLowerCase();
        let type = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
        if (transparent && type === 'image/jpeg') type = 'image/png'; // JPG não guarda fundo transparente
        const outExt = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : ext === 'jpeg' ? 'jpeg' : 'jpg';
        const adj = C().compose(C().adjust(st.px, st.W, st.H, st.params), st.mask);
        const c = document.createElement('canvas'); c.width = st.W; c.height = st.H;
        c.getContext('2d').putImageData(new ImageData(adj, st.W, st.H), 0, 0);
        const blob = await new Promise((r) => c.toBlob(r, type, 0.92));
        const b64 = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(',')[1]); fr.readAsDataURL(blob); });
        const stem = opts.name.replace(/\.[^.]+$/, '');
        const replaceOk = mode === 'replace' && outExt.replace('jpeg', 'jpg') === ext.replace('jpeg', 'jpg');
        if (mode === 'replace' && !replaceOk) toast(t('ie.replaceAsCopy'), 'info');
        const name = replaceOk ? opts.name : `${stem}-${transparent ? t('ie.suffixNoBg') : t('ie.suffixEdited')}.${outExt}`;
        const saved = await opts.save(b64, name, replaceOk);
        st.dirty = false;
        toast(t('ie.saved', { f: saved || name, s: Math.round(blob.size / 1024) + ' KB' }), 'ok');
        return saved;
      }).catch((err) => toast(t('ie.saveFail', { e: String(err.message || err) }), 'err'));
    }

    /* ---------- eventos ---------- */
    function syncSliders() {
      for (const [k] of SLIDERS) { const v = st.params[k] || 0; const inp = $(`[data-iep="${k}"]`); inp.value = v; $(`[data-iev="${k}"]`).textContent = v > 0 ? '+' + v : v; }
    }
    let paramUndoArmed = true;
    container.addEventListener('input', (e) => {
      const k = e.target.dataset.iep, s = e.target.dataset.ies;
      if (k) { if (paramUndoArmed) { pushUndo(); paramUndoArmed = false; } st.params[k] = +e.target.value; $(`[data-iev="${k}"]`).textContent = st.params[k] > 0 ? '+' + st.params[k] : st.params[k]; render(); }
      if (s) { st[s] = +e.target.value; $(`[data-iev="${s}"]`).textContent = e.target.value; }
    });
    container.addEventListener('change', (e) => { if (e.target.dataset.iep) paramUndoArmed = true; });
    container.addEventListener('dblclick', (e) => { const k = e.target.dataset.iep; if (k) { pushUndo(); st.params[k] = 0; syncSliders(); render(); } });
    container.addEventListener('click', async (e) => {
      const tab = e.target.closest('[data-ietab]');
      if (tab) { $$('[data-ietab]').forEach((b) => b.setAttribute('aria-pressed', b === tab)); $$('[data-iepane]').forEach((p) => { p.hidden = p.dataset.iepane !== tab.dataset.ietab; }); return; }
      const tool = e.target.closest('[data-tool]'); if (tool) { setTool(tool.dataset.tool); return; }
      const bgv = e.target.closest('[data-bgv]'); if (bgv) { st.bg = bgv.dataset.bgv; st.bgTouched = true; $$('[data-bgv]').forEach((b) => b.setAttribute('aria-pressed', b === bgv)); render(); return; }
      const a = e.target.closest('[data-ie]')?.dataset.ie; if (!a || st.busy) return;
      if (a === 'close') { if (st.dirty && !(await opts.confirmDiscard())) return; opts.onClose(); }
      else if (a === 'undo') undo(); else if (a === 'redo') redo();
      else if (a === 'rotL') geom(() => C().rotate(st.px, st.mask, st.W, st.H, false));
      else if (a === 'rotR') geom(() => C().rotate(st.px, st.mask, st.W, st.H, true));
      else if (a === 'flip') geom(() => C().flip(st.px, st.mask, st.W, st.H, true));
      else if (a === 'crop') setTool('crop');
      else if (a === 'cropCancel') setTool(null);
      else if (a === 'cropApply') { const c = st.crop; if (c && c.w >= 2 && c.h >= 2) { setTool(null); geom(() => C().crop(st.px, st.mask, st.W, st.H, c)); } }
      else if (a === 'zoomIn') zoomAt(1.25); else if (a === 'zoomOut') zoomAt(0.8); else if (a === 'fit') fit();
      else if (a === 'resetAdjust') { pushUndo(); st.params = { ...C().DEFAULTS }; syncSliders(); render(); }
      else if (a === 'clearMask') { pushUndo(); st.mask.fill(255); syncPreviewMask(0, 0, st.W, st.H); render(); }
      else if (a === 'autoBg') autoBg();
      else if (a === 'saveCopy') exportImage('copy');
      else if (a === 'saveReplace') { if (await opts.confirmReplace()) exportImage('replace'); }
    });
    const ie = $('.ie');
    ie.addEventListener('keydown', (e) => {
      if (e.target.matches('input, select')) return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === 'z' && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); undo(); }
      else if ((e.ctrlKey || e.metaKey) && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); e.stopPropagation(); redo(); }
      else if ((e.ctrlKey || e.metaKey) && k === 's') { e.preventDefault(); e.stopPropagation(); exportImage('copy'); }
      else if (e.ctrlKey || e.metaKey || e.altKey) return;
      else if (k === 'b') setTool('erase'); else if (k === 'r') setTool('restore'); else if (k === 'w') setTool('wand'); else if (k === 'c') setTool('crop');
      else if (k === '[' || k === ']') { st.brush = Math.min(200, Math.max(4, st.brush + (k === ']' ? 8 : -8))); $('[data-ies="brush"]').value = st.brush; $('[data-iev="brush"]').textContent = st.brush; }
      else if (k === 'enter' && st.tool === 'crop') $('[data-ie="cropApply"]').click();
      else if (k === 'escape') setTool(null);
      else if (k === ' ') { spaceDown = true; e.preventDefault(); }
      else return;
    });
    ie.addEventListener('keyup', (e) => { if (e.key === ' ') spaceDown = false; });
    const ro = new ResizeObserver(() => render()); ro.observe(stage);

    /* ---------- carrega a imagem ---------- */
    const img = new Image();
    img.onload = () => {
      st.W = img.naturalWidth; st.H = img.naturalHeight;
      const c = document.createElement('canvas'); c.width = st.W; c.height = st.H;
      const cc = c.getContext('2d', { willReadFrequently: true }); cc.drawImage(img, 0, 0);
      st.px = cc.getImageData(0, 0, st.W, st.H).data;
      st.mask = new Uint8Array(st.W * st.H);
      // imagem que já tem transparência (PNG): a máscara começa igual
      for (let i = 0; i < st.mask.length; i++) st.mask[i] = 255;
      buildPreview(); fit(); ie.focus();
    };
    img.onerror = () => toast(t('ie.loadFail'), 'err');
    img.src = opts.url;
    return { destroy() { ro.disconnect(); cancelAnimationFrame(raf); }, state: st, isDirty: () => st.dirty };
  }

  root.NexImageEditor = { open };
})(typeof window !== 'undefined' ? window : globalThis);
