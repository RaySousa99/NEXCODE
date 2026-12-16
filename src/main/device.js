/* Janela do celular/tablet da "Visualizar site": sem moldura do Windows (só o aparelho, com fundo transparente),
   móvel, por cima do NEXCODE ou ao lado dele quando cabe na tela. Só existe uma por vez. */
const { BrowserWindow, screen } = require('electron');
const path = require('path');

const SIZES = { phone: { w: 390, h: 844, bezel: 14, radius: 46 }, tablet: { w: 820, h: 1180, bezel: 18, radius: 28 } };
const BAR = 46; // espaço da barra de controles acima do aparelho
const RESULT = 0; // o resultado do "inspecionar" aparece dentro da área da barra

let dev = null; // { win, kind, landscape, url, path, inspect }

/* tamanho da janela e escala do site para caber em ~88% da altura útil da tela */
function geometry(kind, landscape, work) {
  const s = SIZES[kind];
  const cw = landscape ? s.h : s.w, ch = landscape ? s.w : s.h;
  const maxH = Math.floor(work.height * 0.88) - BAR - s.bezel * 2;
  const maxW = Math.floor(work.width * 0.9) - s.bezel * 2;
  const scale = Math.min(1, maxH / ch, maxW / cw);
  const screenW = Math.round(cw * scale), screenH = Math.round(ch * scale);
  return { scale, cssW: cw, cssH: ch, screenW, screenH, bezel: s.bezel, radius: Math.round(s.radius * Math.max(scale, 0.6)), winW: screenW + s.bezel * 2 + 16, winH: screenH + s.bezel * 2 + BAR + RESULT + 16 };
}

/* ao lado do NEXCODE (direita, depois esquerda) se couber; senão, por cima, no canto direito */
function placement(parent, size) {
  const pb = parent.getBounds();
  const work = screen.getDisplayMatching(pb).workArea;
  const top = Math.max(work.y, Math.min(pb.y + 40, work.y + work.height - size.winH));
  if (pb.x + pb.width + size.winW + 8 <= work.x + work.width) return { x: pb.x + pb.width + 8, y: top };
  if (pb.x - size.winW - 8 >= work.x) return { x: pb.x - size.winW - 8, y: top };
  return { x: Math.min(pb.x + pb.width, work.x + work.width) - size.winW - 24, y: Math.max(work.y, pb.y + 60) };
}

function open(parent, opts, onEvent) {
  const kind = opts.kind === 'tablet' ? 'tablet' : 'phone';
  const work = screen.getDisplayMatching(parent.getBounds()).workArea;
  const landscape = !!opts.landscape;
  const g = geometry(kind, landscape, work);
  const init = { kind, landscape, url: opts.url, path: opts.path || '/', inspect: !!opts.inspect, labels: opts.labels || {}, ...g };
  if (dev && !dev.win.isDestroyed()) {
    // reaproveita a janela: troca de aparelho/endereço mantendo onde a pessoa deixou
    const b = dev.win.getBounds();
    dev.win.setBounds({ x: b.x + Math.round((b.width - g.winW) / 2), y: b.y, width: g.winW, height: g.winH });
    Object.assign(dev, { kind, landscape, url: opts.url, path: init.path, inspect: init.inspect });
    dev.win.webContents.send('device:init', init);
    dev.win.showInactive();
    return true;
  }
  const pos = placement(parent, g);
  const win = new BrowserWindow({
    parent, x: pos.x, y: pos.y, width: g.winW, height: g.winH,
    frame: false, transparent: true, resizable: false, maximizable: false, minimizable: false, fullscreenable: false,
    hasShadow: false, skipTaskbar: true, backgroundColor: '#00000000', show: false, title: 'NEXCODE',
    webPreferences: { preload: path.join(__dirname, 'device-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false }
  });
  dev = { win, kind, landscape, url: opts.url, path: init.path, inspect: init.inspect };
  win.loadURL('nex://app/src/renderer/device.html');
  win.webContents.once('did-finish-load', () => { win.webContents.send('device:init', init); win.showInactive(); });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.on('closed', () => { if (dev?.win === win) dev = null; onEvent({ type: 'closed' }); });
  return true;
}

function close() { stopDrag(); if (dev && !dev.win.isDestroyed()) dev.win.close(); dev = null; return true; }
function command(cmd) { if (dev && !dev.win.isDestroyed()) dev.win.webContents.send('device:command', cmd); return !!dev; }
function isOpen() { return !!(dev && !dev.win.isDestroyed()); }
function current() { return isOpen() ? { kind: dev.kind, landscape: dev.landscape, url: dev.url, path: dev.path } : null; }
function fromDevice(event) {
  if (!isOpen()) return;
  if (event.type === 'path') dev.path = event.path;
  if (event.type === 'rotate') { const parent = dev.win.getParentWindow(); if (parent) open(parent, { kind: dev.kind, landscape: !dev.landscape, url: dev.url, path: dev.path, inspect: dev.inspect, labels: event.labels }, () => {}); }
  if (event.type === 'inspect') dev.inspect = !!event.on;
  if (event.type === 'dragStart') startDrag();
  if (event.type === 'dragEnd') stopDrag();
}

/* Arrastar pela borda do aparelho. Não usamos "-webkit-app-region: drag" porque no Windows
   ele toma o mouse da página dentro do aparelho (o site não rolava nem aceitava cliques). */
let drag = null;
function startDrag() {
  stopDrag();
  const win = dev.win, start = screen.getCursorScreenPoint(), [wx, wy] = win.getPosition();
  const off = { x: start.x - wx, y: start.y - wy };
  const timer = setInterval(() => {
    if (!isOpen()) return stopDrag();
    const p = screen.getCursorScreenPoint();
    win.setPosition(Math.round(p.x - off.x), Math.round(p.y - off.y));
  }, 12);
  const safety = setTimeout(stopDrag, 60000);
  drag = { timer, safety };
}
function stopDrag() { if (!drag) return; clearInterval(drag.timer); clearTimeout(drag.safety); drag = null; }

module.exports = { open, close, command, isOpen, current, fromDevice, geometry, placement, SIZES };
