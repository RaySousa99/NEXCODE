// NEXCODE — processo principal (Electron)
const { app, BrowserWindow, ipcMain, dialog, shell, Menu, protocol, net, safeStorage, Notification } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const os = require('os');
const { exec, execFile } = require('child_process');
const { pathToFileURL } = require('url');
const terminals = require('./terminals');
const server = require('./server');
const django = require('./django');
const ai = require('./ai');
const exttools = require('./exttools');
const textcodec = require('./textcodec');
const report = require('./report');
const recovery = require('./recovery');
const sync = require('./sync');
const github = require('./github');
const cloudChanges = require('./cloudchanges');
const tunnels = require('./tunnels');
const notes = require('./notes');
const db = require('./db');
const live = require('./live');
// erros guardados para o "Relatar problema" (o monitor não muda o comportamento normal do Electron)
process.on('uncaughtExceptionMonitor', (err) => report.logError('principal', err));
process.on('unhandledRejection', (err) => report.logError('principal (promessa)', err));
/* codificação de cada arquivo aberto (UTF-8, UTF-16, Windows-1252…): salva do mesmo jeito que estava */
const fileEnc = new Map();
function readText(full, buf) {
  const r = textcodec.decode(buf);
  if (r.binary) throw new Error('NEX_BINARY');
  fileEnc.set(path.resolve(full), r.enc);
  return r.text;
}
function textBytes(full, content) {
  const key = path.resolve(full), r = textcodec.encode(content, fileEnc.get(key) || 'utf8');
  fileEnc.set(key, r.enc);
  return r.buf;
}
const device = require('./device');
const pyintel = require('./pyintel');
const history = require('./history');
const models = require('./models');
const vsx = require('./vsx');
const ports = require('./ports');
const debuggerManager = require('./debugger');

const APP_ROOT = path.resolve(__dirname, '..', '..');
const IGNORE = new Set(['node_modules', '.git', '.venv', 'venv', '__pycache__', 'dist', 'build', 'out', '.dart_tool', 'target', 'bin', 'obj', '.gradle', '.idea']);
let win = null;
// a versão de desenvolvimento (rodando da pasta do código) guarda configurações separadas da versão instalada,
// assim uma não reabre os projetos da outra
if (!app.isPackaged) app.setPath('userData', path.join(app.getPath('appData'), 'NEXCODE-dev'));
// aberto pelo instalador no fim da instalação/atualização
const launchedByInstaller = process.argv.includes('--updated');

/* Uma janela só: abrir pelo atalho "Abrir com NEXCODE" com o app já aberto manda a pasta/arquivo para a janela existente */
function pathFromArgs(argv) {
  for (const arg of argv.slice(1).reverse()) {
    if (!arg || arg.startsWith('-')) continue;
    const full = path.resolve(arg);
    if (full === APP_ROOT || full === path.dirname(process.execPath) || full === process.execPath) continue;
    try { if (fs.existsSync(full)) return full; } catch {}
  }
  return null;
}
const initialOpenPath = pathFromArgs(process.argv);
if (!app.requestSingleInstanceLock()) { app.quit(); }
app.on('second-instance', (_e, argv) => {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  win.show(); win.focus();
  const target = pathFromArgs(argv);
  if (target) { allowLoose(target); send('app:openPath', target); }
});

protocol.registerSchemesAsPrivileged([
  { scheme: 'nex', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, codeCache: true } }
]);

/* ---------- Configurações e projetos recentes (pasta de dados do app) ---------- */
const storeFile = () => path.join(app.getPath('userData'), 'nexcode.json');
function readStore() {
  try { return JSON.parse(fs.readFileSync(storeFile(), 'utf8')); } catch { return {}; }
}
function writeStore(data) {
  try { fs.mkdirSync(path.dirname(storeFile()), { recursive: true }); fs.writeFileSync(storeFile(), JSON.stringify(data, null, 2)); } catch (e) { console.error(e); }
}

/* Garante que um caminho relativo fica dentro da pasta do projeto */
function inside(root, rel) {
  if (typeof rel !== 'string') throw new Error('Caminho inválido');
  const full = path.resolve(root, rel || '.');
  const relative = path.relative(path.resolve(root), full);
  if (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) throw new Error('Caminho fora do projeto');
  return full;
}

/* Caminho dentro do projeto aberto. Se a pasta do projeto sumiu (excluída ou movida pelo Explorador),
   nada é gravado: antes, salvar um arquivo recriava a pasta inteira do projeto. */
function projectPath(root, rel) {
  if (typeof root !== 'string' || !root || !fs.existsSync(root)) throw new Error('NEXCODE_PROJECT_GONE');
  return inside(root, rel);
}

/* lista os arquivos do projeto lendo várias pastas ao mesmo tempo (projetos com dezenas de milhares de arquivos) */
const LIST_MAX = 150000;
const listInfo = new Map();
async function listFiles(root) {
  const out = [], queue = [['', root, 0]];
  let truncated = false, active = 0;
  await new Promise((resolve) => {
    const pump = () => {
      if (!queue.length && !active) { resolve(); return; }
      while (queue.length && active < 16) {
        const [rel, dir, depth] = queue.shift(); active++;
        fsp.readdir(dir, { withFileTypes: true }).then((entries) => {
          for (const e of entries) {
            if (out.length >= LIST_MAX) { truncated = true; queue.length = 0; break; }
            if (IGNORE.has(e.name) || (e.isDirectory() && (e.name === 'env' || e.name === '.env' || e.name === 'virtualenv') && fs.existsSync(path.join(dir, e.name, 'pyvenv.cfg')))) { if (e.isDirectory()) out.push({ p: rel + e.name, dir: true, skip: true }); continue; }
            const r = rel + e.name;
            if (e.isDirectory()) { out.push({ p: r, dir: true }); if (depth < 12) queue.push([r + '/', path.join(dir, e.name), depth + 1]); }
            else out.push({ p: r, dir: false });
          }
        }).catch(() => {}).finally(() => { active--; pump(); });
      }
    };
    pump();
  });
  listInfo.set(path.resolve(root), { count: out.length, truncated });
  return out;
}
/* busca em vários arquivos ao mesmo tempo, na ordem da lista; pula o que claramente não é texto */
const BIN_EXT = /\.(png|jpe?g|gif|webp|avif|ico|bmp|tiff?|psd|mp[34]|m4a|wav|ogg|webm|mov|avi|mkv|zip|rar|7z|gz|tgz|bz2|xz|pdf|docx?|xlsx?|pptx?|exe|dll|so|dylib|bin|class|jar|pyc|woff2?|ttf|otf|eot|sqlite3?|db|lock)$/i;
async function eachText(root, files, fn, { maxSize = 1024 * 1024, stop = () => false } = {}) {
  const list = files.filter((f) => !f.dir && !BIN_EXT.test(f.p));
  for (let i = 0; i < list.length && !stop(); i += 96) {
    const chunk = await Promise.all(list.slice(i, i + 96).map(async (f) => {
      let fh = null;
      try {
        fh = await fsp.open(inside(root, f.p), 'r');
        const { size } = await fh.stat(); if (size > maxSize) return null;
        const buf = Buffer.allocUnsafe(size); let off = 0;
        while (off < size) { const { bytesRead } = await fh.read(buf, off, size - off, off); if (!bytesRead) break; off += bytesRead; }
        if (buf.subarray(0, off).includes(0)) return null;
        return { f, text: buf.toString('utf8', 0, off) };
      } catch { return null; } finally { await fh?.close().catch(() => {}); }
    }));
    for (const r of chunk) { if (stop()) break; if (r) fn(r.f, r.text); }
  }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 900, minHeight: 600,
    backgroundColor: '#0B1120', title: 'NEXCODE', show: false,
    icon: path.join(APP_ROOT, 'assets', 'icon.png'),
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#111827', symbolColor: '#E2E8F0', height: 40 },
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false }
  });
  Menu.setApplicationMenu(null);
  win.loadURL('nex://app/src/renderer/index.html');
  win.once('ready-to-show', () => win.show());
  if (process.argv.includes('--dev')) win.webContents.openDevTools({ mode: 'detach' });
  win.webContents.on('render-process-gone', (_e, d) => report.logError('janela', `a janela fechou sozinha: ${d.reason} (código ${d.exitCode})`));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  // fechou o NEXCODE: os post-its em janela fecham junto e continuam marcados como abertos, para voltarem na próxima vez
  win.on('close', () => { quitting = true; for (const fw of floats.values()) if (!fw.isDestroyed()) fw.close(); });
}

app.whenReady().then(() => {
  protocol.handle('nex', (req) => {
    const u = new URL(req.url);
    let file;
    try { file = inside(APP_ROOT, decodeURIComponent(u.pathname).replace(/^[/\\]+/, '')); }
    catch (err) {
      if (err instanceof URIError) return new Response('URL inválida', { status: 400 });
      return new Response('Proibido', { status: 403 });
    }
    return net.fetch(pathToFileURL(file).toString());
  });
  ai.init(app.getPath('userData'));
  recovery.init(app.getPath('userData'));
  db.init(app.getPath('userData'), safeStorage);
  github.init(app.getPath('userData'), safeStorage);
  notes.init(app.getPath('userData'), notesBroadcast, (r) => {
    // lembrete: notificação do Windows; clicar abre o NEXCODE na nota
    if (!Notification.isSupported()) { send('notes:reminder', r); return; }
    const n = new Notification({ title: '⏰ ' + (r.note || 'Lembrete'), body: r.text, silent: false });
    n.on('click', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); send('notes:open', { scope: r.scope, id: r.noteId }); } });
    n.show();
    send('notes:reminder', r);
  });
  notes.start();
  live.init(send, app.getPath('userData'));
  exttools.init(app.getPath('userData'));
  pyintel.init(app.getPath('userData'), (st) => send('py:status', st));
  history.init(app.getPath('userData'));
  models.init(app.getPath('userData'));
  vsx.init(app.getPath('userData'));
  createWindow();
  setTimeout(() => reopenFloats(notes.GLOBAL), 1500);
  setupUpdates();
});

/* ---------- Atualização automática (versão instalada pelo .exe) ----------
   Procura versões novas nos Releases do GitHub, baixa sozinho e instala ao reiniciar ou ao fechar o app.
   Rodando pelo código (npm start) não faz nada. */
let autoUpdater = null;
let updState = { state: 'idle', current: app.getVersion() };
function updLog(level, msg) { try { fs.appendFileSync(path.join(app.getPath('userData'), 'updates.log'), `${new Date().toISOString()} ${level} ${String(msg).replace(/\s+/g, ' ').slice(0, 600)}\n`); } catch {} }
function setUpd(patch) { updState = { ...updState, ...patch, current: app.getVersion() }; send('update:status', updState); }
const plainNotes = (n) => (Array.isArray(n) ? n.map((x) => x.note || '').join('\n') : String(n || '')).replace(/<\/(p|li|h\d)>/gi, '\n').replace(/<li>/gi, '• ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\n{3,}/g, '\n\n').trim().slice(0, 4000);
function setupUpdates() {
  if (!app.isPackaged) return;
  try { ({ autoUpdater } = require('electron-updater')); } catch { autoUpdater = null; return; }
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.disableWebInstaller = true;
  autoUpdater.logger = { info: (m) => updLog('info', m), warn: (m) => updLog('warn', m), error: (m) => updLog('error', m), debug: () => {} };
  autoUpdater.on('checking-for-update', () => { if (!/^(downloading|ready)$/.test(updState.state)) setUpd({ state: 'checking' }); });
  // mostra qual é a última versão publicada no GitHub e quando foi a busca (antes dizia só "já está na mais nova")
  autoUpdater.on('update-not-available', (info) => setUpd({ state: 'none', latest: info?.version || '', latestDate: info?.releaseDate || '', checkedAt: Date.now() }));
  autoUpdater.on('update-available', (info) => setUpd({ state: 'downloading', version: info.version, notes: plainNotes(info.releaseNotes), percent: 0 }));
  autoUpdater.on('download-progress', (p) => setUpd({ state: 'downloading', percent: Math.round(p.percent || 0), speed: Math.round((p.bytesPerSecond || 0) / 1024), total: p.total }));
  autoUpdater.on('update-downloaded', (info) => setUpd({ state: 'ready', version: info.version, notes: plainNotes(info.releaseNotes) || updState.notes, percent: 100 }));
  autoUpdater.on('error', (err) => setUpd({ state: 'error', message: String(err?.message || err).split('\n')[0].slice(0, 300) }));
  const check = () => { if (!/^(downloading|ready|checking)$/.test(updState.state)) autoUpdater.checkForUpdates().catch(() => {}); };
  setTimeout(check, 8000);
  setInterval(check, 4 * 60 * 60 * 1000);
}
ipcMain.handle('update:state', () => (autoUpdater ? updState : { state: 'dev', current: app.getVersion() }));
ipcMain.handle('update:check', async () => {
  if (!autoUpdater) return { state: 'dev', current: app.getVersion() };
  // já baixando ou pronto: só mostra o estado (não começa de novo)
  if (/^(downloading|ready)$/.test(updState.state)) return updState;
  setUpd({ state: 'checking', message: '' });
  const fail = (m) => setUpd({ state: 'error', message: String(m).split('\n')[0].slice(0, 300) });
  // sem resposta (atualizador inativo ou rede travada): avisa em vez de ficar "procurando" para sempre
  const timer = setTimeout(() => { if (updState.state === 'checking') fail('O servidor de atualizações não respondeu. Verifique a internet e tente de novo.'); }, 45000);
  autoUpdater.checkForUpdates().then((r) => { if (!r && updState.state === 'checking') fail('O atualizador não está ativo nesta instalação.'); }).catch((err) => fail(err?.message || err)).finally(() => clearTimeout(timer));
  return updState;
});
ipcMain.handle('update:releases', () => shell.openExternal('https://github.com/RaySousa99/NEXCODE/releases/latest'));
ipcMain.handle('update:install', () => {
  if (!autoUpdater) return false;
  terminals.killAll(); debuggerManager.stopAll(); server.stop();
  setImmediate(() => autoUpdater.quitAndInstall(true, true));
  return true;
});
app.on('window-all-closed', () => { terminals.killAll(); debuggerManager.stopAll(); require('./pydebug').stopAll(); server.stop(); app.quit(); });

const send = (...args) => { if (win && !win.isDestroyed()) win.webContents.send(...args); };

/* ---------- App ---------- */
ipcMain.handle('app:info', () => ({
  version: app.getVersion(), platform: process.platform, home: os.homedir(),
  ptyMode: terminals.mode(), packaged: app.isPackaged, launchedByInstaller, openPath: initialOpenPath, openPathIsDir: initialOpenPath ? fs.statSync(initialOpenPath).isDirectory() : false, defaultBase: fs.existsSync('E:\\Projetos') ? 'E:\\Projetos' : path.join(os.homedir(), 'Projetos')
}));
ipcMain.handle('store:get', () => readStore());
ipcMain.handle('fs:isDir', (_e, p) => { try { return fs.statSync(p).isDirectory(); } catch { return null; } });
ipcMain.handle('store:set', (_e, data) => { writeStore({ ...readStore(), ...data }); return true; });
ipcMain.handle('system:ports', () => ports.list());
/* Executar e Depurar: Node.js (inspetor do próprio Node) ou Python (debugpy) — mesma interface */
const pydebug = require('./pydebug');
const dbgOf = (id) => (pydebug.has(id) ? pydebug : debuggerManager);
ipcMain.handle('debug:start', async (_e, options = {}) => {
  const root = projectPath(options.root, '');
  const file = inside(root, String(options.file || ''));
  if (!fs.statSync(file).isFile()) throw new Error('O arquivo de depuração não foi encontrado.');
  const breakpoints = (Array.isArray(options.breakpoints) ? options.breakpoints : []).map((bp) => ({ file: inside(root, String(bp.file || '')), lines: Array.isArray(bp.lines) ? bp.lines.filter((l) => Number.isInteger(l) && l > 0) : [] }));
  if (/\.py$/i.test(file)) {
    const args = (Array.isArray(options.args) ? options.args : []).map(String).slice(0, 20);
    return pydebug.start({ root, file, breakpoints: breakpoints.map((b) => ({ file: path.relative(root, b.file), lines: b.lines })), args }, send);
  }
  return debuggerManager.start({ root, file, breakpoints }, send);
});
ipcMain.handle('debug:control', (_e, id, action) => dbgOf(id).control(id, action));
ipcMain.handle('debug:evaluate', (_e, id, expression, frameId) => dbgOf(id).evaluate(id, expression, frameId));
ipcMain.handle('debug:breakpoints', (_e, id, root, rel, lines) => dbgOf(id).setBreakpoints(id, inside(path.resolve(root), rel), Array.isArray(lines) ? lines : []));
ipcMain.handle('debug:stack', (_e, id) => dbgOf(id).stack(id));
ipcMain.handle('debug:scopes', (_e, id, frameId) => dbgOf(id).scopes(id, frameId));
ipcMain.handle('debug:variables', (_e, id, ref) => dbgOf(id).variables(id, ref));
ipcMain.handle('debug:stop', (_e, id) => { dbgOf(id).stop(id); return true; });

/* ---------- Pastas e arquivos ---------- */
/* ---------- Exportar / importar configurações (levar para outro computador) ---------- */
ipcMain.handle('settings:export', async (_e, json, name) => {
  const file = typeof name === 'string' && /^[\w .()-]{1,80}\.json$/.test(name) ? name : 'nexcode-configuracoes.json';
  const r = await dialog.showSaveDialog(win, { title: 'NEXCODE', defaultPath: path.join(app.getPath('documents'), file), filters: [{ name: 'JSON', extensions: ['json'] }] });
  if (r.canceled || !r.filePath) return null;
  fs.writeFileSync(r.filePath, String(json), 'utf8');
  return r.filePath;
});
ipcMain.handle('settings:import', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'NEXCODE', properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }] });
  if (r.canceled || !r.filePaths[0]) return null;
  const st = fs.statSync(r.filePaths[0]);
  if (st.size > 2 * 1024 * 1024) throw new Error('NEXCODE_SETTINGS_INVALID');
  return fs.readFileSync(r.filePaths[0], 'utf8');
});
/* ---------- Arquivos avulsos (abertos sem abrir a pasta como projeto) ----------
   Só são lidos/gravados os arquivos que a pessoa escolheu: janela "Abrir arquivo", "Abrir com NEXCODE",
   arrastar para o editor ou linha de comando. A lista fica guardada para reabrir as abas depois. */
const looseKey = (p) => { const r = path.resolve(String(p || '')); return process.platform === 'win32' ? r.toLowerCase() : r; };
const looseAllowed = new Set((readStore().looseFiles || []).map(looseKey));
function allowLoose(p) { try { if (p && fs.statSync(p).isFile()) looseAllowed.add(looseKey(p)); } catch {} }
if (initialOpenPath) allowLoose(initialOpenPath);
function loosePath(p) {
  const full = path.resolve(String(p || ''));
  if (!looseAllowed.has(looseKey(full))) throw new Error('Arquivo não autorizado. Abra o arquivo pelo menu Arquivo > Abrir arquivo.');
  return full;
}
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.bmp': 'image/bmp', '.avif': 'image/avif' };
ipcMain.handle('loose:pick', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Abrir arquivo', properties: ['openFile', 'multiSelections'] });
  if (r.canceled) return [];
  r.filePaths.forEach(allowLoose);
  return r.filePaths;
});
// arquivo arrastado do Windows para o editor (o caminho vem do próprio arrastar)
ipcMain.handle('loose:allow', (_e, p) => { allowLoose(p); return looseAllowed.has(looseKey(p)); });
ipcMain.handle('loose:read', async (_e, p) => {
  const full = loosePath(p);
  if ((await fsp.stat(full)).size > 50 * 1024 * 1024) throw new Error('Arquivo grande demais para abrir no editor (mais de 50 MB).');
  return readText(full, await fsp.readFile(full));
});
ipcMain.handle('loose:write', async (_e, p, text) => { const full = loosePath(p); await fsp.writeFile(full, textBytes(full, text)); return true; });
ipcMain.handle('loose:reveal', (_e, p) => { shell.showItemInFolder(loosePath(p)); return true; });
ipcMain.handle('fs:encoding', (_e, root, rel) => { try { const full = rel == null ? path.resolve(String(root)) : projectPath(root, rel); const enc = fileEnc.get(path.resolve(full)); return enc ? textcodec.NAMES[enc] : ''; } catch { return ''; } });
ipcMain.handle('fs:openDefault', async (_e, root, rel) => { const full = rel == null ? loosePath(root) : projectPath(root, rel); const err = await shell.openPath(full); if (err) throw new Error(err); return true; });
ipcMain.handle('loose:dataUrl', async (_e, p) => {
  const full = loosePath(p);
  if ((await fsp.stat(full)).size > 25 * 1024 * 1024) throw new Error('Imagem grande demais para mostrar (mais de 25 MB).');
  return `data:${MIME[path.extname(full).toLowerCase()] || 'application/octet-stream'};base64,${(await fsp.readFile(full)).toString('base64')}`;
});
ipcMain.handle('loose:writeBytes', async (_e, p, b64) => {
  const full = path.resolve(String(p || ''));
  // grava a imagem editada: no próprio arquivo autorizado ou numa cópia ao lado dele (ex.: foto-sem-fundo.png)
  const dirOk = [...looseAllowed].some((a) => looseKey(path.dirname(a)) === looseKey(path.dirname(full)));
  if (!looseAllowed.has(looseKey(full)) && !dirOk) throw new Error('Arquivo não autorizado.');
  if (!/\.(png|jpe?g|webp)$/i.test(full)) throw new Error('Tipo de arquivo não permitido.');
  const buf = Buffer.from(String(b64 || ''), 'base64');
  if (!buf.length || buf.length > 50 * 1024 * 1024) throw new Error('Imagem inválida.');
  await fsp.writeFile(full, buf); allowLoose(full);
  return buf.length;
});
ipcMain.handle('loose:remember', (_e, list) => { writeStore({ ...readStore(), looseFiles: (Array.isArray(list) ? list : []).filter((p) => looseAllowed.has(looseKey(p))).slice(0, 50) }); return true; });

ipcMain.handle('dialog:pickFolder', async (_e, { title, defaultPath } = {}) => {
  const r = await dialog.showOpenDialog(win, { title: title || 'Escolher pasta', defaultPath: defaultPath && fs.existsSync(defaultPath) ? defaultPath : undefined, properties: ['openDirectory', 'createDirectory'] });
  return r.canceled ? null : r.filePaths[0];
});

ipcMain.handle('project:create', async (_e, { base, folder, files }) => {
  if (!base || !folder) throw new Error('Informe o local e o nome da pasta.');
  if (path.isAbsolute(folder)) throw new Error('O nome da pasta precisa ser relativo ao local escolhido.');
  const root = inside(base, folder);
  if (root === path.resolve(base)) throw new Error('Informe um nome de pasta válido.');
  if (fs.existsSync(root) && (await fsp.readdir(root)).length) throw new Error('Essa pasta já existe e não está vazia.');
  await fsp.mkdir(root, { recursive: true });
  for (const [rel, content] of Object.entries(files)) {
    const full = inside(root, rel);
    await fsp.mkdir(path.dirname(full), { recursive: true });
    await fsp.writeFile(full, content, 'utf8');
  }
  return root;
});

ipcMain.handle('project:read', async (_e, root) => {
  if (!fs.existsSync(root)) throw new Error('Pasta não encontrada: ' + root);
  let config = null;
  try { config = JSON.parse(await fsp.readFile(path.join(root, '.nexcode', 'projeto.json'), 'utf8')); } catch {}
  const files = await listFiles(root);
  return { root, name: path.basename(root), files, truncated: !!listInfo.get(path.resolve(root))?.truncated, config, venv: (() => { const v = terminals.findVenv(root, root); return v ? path.basename(v) : false; })() };
});

/* ---------- Vigia do projeto aberto ----------
   Avisa a janela quando arquivos mudam fora do NEXCODE (Explorador, git, outro programa) e quando
   a própria pasta do projeto é excluída ou movida. */
const WATCH_IGNORE = /(^|[\\/])(\.git|node_modules|\.venv|venv|__pycache__|\.mypy_cache|\.pytest_cache|dist|build|\.next)([\\/]|$)/;
let projectWatch = null;
function stopProjectWatch() {
  if (!projectWatch) return;
  try { projectWatch.watcher?.close(); } catch {}
  clearInterval(projectWatch.poll); clearTimeout(projectWatch.timer);
  projectWatch = null;
}
function startProjectWatch(root) {
  stopProjectWatch();
  if (!root || !fs.existsSync(root)) return false;
  const state = { root, changed: new Set(), timer: null, poll: null, watcher: null };
  const flush = () => {
    state.timer = null;
    if (projectWatch !== state) return;
    if (!fs.existsSync(root)) { stopProjectWatch(); send('project:gone', root); return; }
    const paths = [...state.changed]; state.changed.clear();
    if (paths.length) send('project:changed', { root, paths });
  };
  try {
    state.watcher = fs.watch(root, { recursive: true }, (_event, name) => {
      const rel = String(name || '').split(path.sep).join('/');
      if (rel && WATCH_IGNORE.test(rel)) return;
      if (rel) state.changed.add(rel);
      clearTimeout(state.timer); state.timer = setTimeout(flush, 300);
    });
    state.watcher.on('error', () => { clearTimeout(state.timer); state.timer = setTimeout(flush, 50); });
  } catch {}
  // o Windows nem sempre avisa quando a própria pasta vigiada vai para a lixeira: confere a cada 2 s
  state.poll = setInterval(() => { if (!fs.existsSync(root)) flush(); }, 2000);
  projectWatch = state;
  return true;
}
ipcMain.handle('project:watch', (_e, root) => startProjectWatch(typeof root === 'string' ? root : null));
ipcMain.handle('project:unwatch', () => { stopProjectWatch(); return true; });
ipcMain.handle('fs:read', async (_e, root, rel) => {
  const full = projectPath(root, rel);
  const st = await fsp.stat(full);
  if (st.size > 50 * 1024 * 1024) throw new Error('Arquivo grande demais para abrir no editor (mais de 50 MB).');
  return readText(full, await fsp.readFile(full));
});
ipcMain.handle('fs:write', async (_e, root, rel, content) => {
  const full = projectPath(root, rel);
  await fsp.mkdir(path.dirname(full), { recursive: true });
  await fsp.writeFile(full, textBytes(full, content));
  if (/\.(html?|css|js)$/i.test(rel)) server.reload(150, rel);
  return true;
});
ipcMain.handle('fs:mkdir', async (_e, root, rel) => { await fsp.mkdir(projectPath(root, rel), { recursive: true }); return true; });
ipcMain.handle('fs:exists', (_e, p) => fs.existsSync(p));
ipcMain.handle('fs:reveal', (_e, p) => shell.openPath(p));

/* ---------- Explorador: copiar, mover, renomear, lixeira, imagens ---------- */
async function uniqueDest(full) {
  if (!fs.existsSync(full)) return full;
  const dir = path.dirname(full), ext = path.extname(full), base = path.basename(full, ext);
  for (let i = 1; i < 999; i++) {
    const cand = path.join(dir, `${base} (cópia${i > 1 ? ' ' + i : ''})${ext}`);
    if (!fs.existsSync(cand)) return cand;
  }
  throw new Error('Não consegui achar um nome livre.');
}
async function moveAny(src, dest) {
  try { await fsp.rename(src, dest); }
  catch (e) { if (e.code !== 'EXDEV') throw e; await fsp.cp(src, dest, { recursive: true }); await fsp.rm(src, { recursive: true, force: true }); }
}
const relOf = (root, full) => path.relative(root, full).split(path.sep).join('/');
ipcMain.handle('fs:copy', async (_e, root, srcRel, destDirRel) => {
  const src = projectPath(root, srcRel), dir = projectPath(root, destDirRel || '.');
  if (dir === src || dir.startsWith(src + path.sep)) throw new Error('Não dá pra copiar uma pasta para dentro dela mesma.');
  const dest = await uniqueDest(path.join(dir, path.basename(src)));
  await fsp.cp(src, dest, { recursive: true, errorOnExist: true });
  return relOf(root, dest);
});
ipcMain.handle('fs:move', async (_e, root, srcRel, destDirRel) => {
  const src = projectPath(root, srcRel), dir = projectPath(root, destDirRel || '.');
  if (dir === src || dir.startsWith(src + path.sep)) throw new Error('Não dá pra mover uma pasta para dentro dela mesma.');
  if (path.dirname(src) === dir) return srcRel;
  const dest = path.join(dir, path.basename(src));
  if (fs.existsSync(dest)) throw new Error(`Já existe "${path.basename(src)}" nesse lugar.`);
  await moveAny(src, dest);
  return relOf(root, dest);
});
ipcMain.handle('fs:rename', async (_e, root, rel, newName) => {
  if (!newName || /[\\/:*?"<>|]/.test(newName)) throw new Error('Nome inválido.');
  const src = projectPath(root, rel), dest = path.join(path.dirname(src), newName);
  if (dest.toLowerCase() !== src.toLowerCase() && fs.existsSync(dest)) throw new Error(`Já existe "${newName}" nessa pasta.`);
  await moveAny(src, dest);
  return relOf(root, dest);
});
ipcMain.handle('fs:trash', async (_e, root, rel) => { await shell.trashItem(projectPath(root, rel)); return true; });
ipcMain.handle('fs:import', async (_e, root, absPaths, destDirRel) => {
  const dir = projectPath(root, destDirRel || '.'); const out = [];
  for (const p of absPaths) { if (!fs.existsSync(p)) continue; const dest = await uniqueDest(path.join(dir, path.basename(p))); await fsp.cp(p, dest, { recursive: true }); out.push(relOf(root, dest)); }
  return out;
});
ipcMain.handle('fs:dataUrl', async (_e, root, rel) => {
  const full = projectPath(root, rel);
  if ((await fsp.stat(full)).size > 25 * 1024 * 1024) throw new Error('Imagem grande demais para mostrar (mais de 25 MB).');
  const mime = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.bmp': 'image/bmp', '.avif': 'image/avif' }[path.extname(full).toLowerCase()] || 'application/octet-stream';
  return `data:${mime};base64,${(await fsp.readFile(full)).toString('base64')}`;
});
// grava imagem otimizada (base64) dentro do projeto
ipcMain.handle('fs:writeBytes', async (_e, root, rel, b64) => {
  const full = projectPath(root, rel);
  if (!/\.(png|jpe?g|webp)$/i.test(full)) throw new Error('Tipo de arquivo não permitido.');
  const buf = Buffer.from(String(b64 || ''), 'base64');
  if (!buf.length || buf.length > 50 * 1024 * 1024) throw new Error('Imagem inválida.');
  await fsp.mkdir(path.dirname(full), { recursive: true });
  await fsp.writeFile(full, buf);
  return buf.length;
});
ipcMain.handle('fs:size', async (_e, root, rel) => (await fsp.stat(projectPath(root, rel))).size);
ipcMain.handle('fs:listDir', async (_e, root, rel) => {
  const dir = projectPath(root, rel); const pre = rel ? rel.replace(/\/$/, '') + '/' : '';
  return (await fsp.readdir(dir, { withFileTypes: true })).slice(0, 3000).map((e) => ({ p: pre + e.name, dir: e.isDirectory(), skip: e.isDirectory() }));
});
ipcMain.handle('fs:showInFolder', (_e, root, rel) => { shell.showItemInFolder(projectPath(root, rel || '.')); return true; });

/* ---------- Janela: zoom, tela cheia, editar, sair ---------- */
ipcMain.handle('win:zoom', (_e, d) => { const wc = win.webContents; wc.setZoomLevel(d === 0 ? 0 : wc.getZoomLevel() + d); return wc.getZoomLevel(); });
ipcMain.handle('win:fullscreen', () => { win.setFullScreen(!win.isFullScreen()); return win.isFullScreen(); });
ipcMain.handle('win:theme', (_e, { color, symbolColor } = {}) => {
  if (!/^#[\da-f]{6}$/i.test(color || '') || !/^#[\da-f]{6}$/i.test(symbolColor || '')) throw new Error('Cores da barra de título inválidas.');
  if (process.platform === 'win32') win.setTitleBarOverlay({ color, symbolColor, height: 40 });
  return true;
});
ipcMain.handle('win:devtools', () => win.webContents.toggleDevTools());
ipcMain.handle('win:quit', () => app.quit());
ipcMain.handle('edit:role', (_e, role) => { const wc = win.webContents; if (['undo', 'redo', 'cut', 'copy', 'paste', 'selectAll', 'delete'].includes(role)) wc[role](); return true; });

/* Busca de texto nos arquivos do projeto */
ipcMain.handle('search:text', async (_e, root, query) => {
  const q = String(query || '').toLowerCase();
  if (q.length < 2) return [];
  const res = [];
  await eachText(root, await listFiles(root), (f, text) => {
    if (!text.toLowerCase().includes(q)) return;
    text.split(/\r?\n/).forEach((ln, i) => { if (res.length < 200 && ln.toLowerCase().includes(q)) res.push({ p: f.p, line: i + 1, text: ln.trim().slice(0, 160) }); });
  }, { stop: () => res.length >= 200 });
  return res;
});

/* buscar (e preparar substituir) em todos os arquivos: opções de maiúsculas, palavra inteira, regex e filtro */
const NexFind = require('../renderer/find-replace.js');
ipcMain.handle('search:find', async (_e, root, opts) => {
  const { re, error } = NexFind.buildRegex(opts || {});
  if (error) return { error };
  const include = NexFind.includeFilter(opts.include);
  const files = [];
  let total = 0, truncated = false;
  const all = (await listFiles(projectPath(root, ''))).filter((f) => !f.dir && include(f.p));
  await eachText(root, all, (f, text) => {
    if (total >= 3000) { truncated = true; return; }
    const matches = NexFind.findInText(text, re, 3000 - total);
    if (matches.length) { files.push({ p: f.p, matches }); total += matches.length; }
  }, { stop: () => total >= 3000 && (truncated = true) });
  return { files, total, truncated };
});

/* ---------- Ambiente: verificar linguagens instaladas e rodar comandos ---------- */
function run(cmd, opts = {}) {
  return new Promise((resolve) => {
    exec(cmd, { timeout: opts.timeout || 8000, cwd: opts.cwd, windowsHide: true, env: process.env }, (err, stdout, stderr) => {
      resolve({ ok: !err, out: String(stdout || '') + String(stderr || ''), code: err ? err.code : 0 });
    });
  });
}
ipcMain.handle('runtime:check', async (_e, cmd, pattern) => {
  const r = await run(cmd, { timeout: 15000 });
  const text = r.out.trim();
  const ok = pattern ? new RegExp(pattern, 'i').test(text) : r.ok;
  return { ok, version: ok ? (text.split(/\r?\n/).find(l => l.trim()) || '').trim().slice(0, 80) : '' };
});
ipcMain.handle('runtime:exec', async (_e, cmd, cwd, timeout) => run(cmd, { cwd, timeout: timeout || 180000 }));

/* ---------- Git e autenticação GitHub para Controle do Código-Fonte ---------- */
function execFileResult(file, args, opts = {}) {
  return new Promise((resolve) => {
    // GIT_TERMINAL_PROMPT=0: sem credencial salva o git falha com mensagem em vez de travar esperando senha no console invisível
    execFile(file, args, { cwd: opts.cwd, timeout: opts.timeout || 15000, windowsHide: true, maxBuffer: 4 * 1024 * 1024, encoding: 'utf8', env: { ...process.env, GIT_TERMINAL_PROMPT: '0', ...(opts.env || {}) } }, (err, stdout, stderr) => {
      resolve({ ok: !err, code: err?.code ?? 0, missing: err?.code === 'ENOENT', stdout: String(stdout || ''), stderr: String(stderr || '') });
    });
  });
}
function scmRoot(root) {
  if (typeof root !== 'string' || !path.isAbsolute(root) || !fs.existsSync(root) || !fs.statSync(root).isDirectory()) throw new Error('Pasta de projeto inválida.');
  return path.resolve(root);
}
function isGitHubRemote(value) {
  const remote = String(value || '').trim();
  if (/^git@github\.com:/i.test(remote)) return true;
  try { const url = new URL(remote); return ['https:', 'http:', 'ssh:', 'git:'].includes(url.protocol) && url.hostname.toLowerCase() === 'github.com'; } catch { return false; }
}
async function scmStatus(root) {
  const cwd = scmRoot(root);
  const [repo, tok] = await Promise.all([
    execFileResult('git', ['-C', cwd, 'rev-parse', '--show-toplevel']),
    github.token().catch(() => ({ token: '' }))
  ]);
  const auth = { ok: !!tok.token };
  const base = { gitAvailable: !repo.missing, ghInstalled: true, authenticated: auth.ok, remoteGithub: false, connected: false, repo: false, branch: '', files: [] };
  if (!repo.ok) return base;
  // O projeto pode ser uma subpasta do repositório: o git status devolve caminhos a partir da raiz do repositório,
  // então limitamos o status à pasta do projeto ("-- .") e tiramos o prefixo para os caminhos ficarem relativos ao projeto.
  const [remotes, branch, status, prefixResult, tracking] = await Promise.all([
    execFileResult('git', ['-C', cwd, 'remote', '-v']),
    execFileResult('git', ['-C', cwd, 'branch', '--show-current']),
    execFileResult('git', ['-C', cwd, 'status', '--porcelain=v1', '-z', '--untracked-files=all', '--', '.']),
    execFileResult('git', ['-C', cwd, 'rev-parse', '--show-prefix']),
    execFileResult('git', ['-C', cwd, 'rev-list', '--left-right', '--count', '@{upstream}...HEAD'])
  ]);
  const prefix = prefixResult.ok ? prefixResult.stdout.trim() : '';
  const local = (file) => (prefix && file.startsWith(prefix) ? file.slice(prefix.length) : file);
  if (!remotes.ok || !branch.ok || !status.ok) throw new Error((remotes.stderr || branch.stderr || status.stderr || 'Falha ao consultar o repositório Git.').trim());
  const remoteUrls = remotes.stdout.split(/\r?\n/).map((line) => line.match(/^\S+\s+(.+?)\s+\((?:fetch|push)\)$/)?.[1]).filter(Boolean);
  const files = [];
  const items = status.stdout.split('\0');
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item) continue;
    const code = item.slice(0, 2), file = item.slice(3);
    if (/[RC]/.test(code)) i++;
    files.push({ path: local(file), code, staged: code[0] !== ' ' && code[0] !== '?', unstaged: code[1] !== ' ' || code === '??' });
  }
  const remoteGithub = remoteUrls.some(isGitHubRemote);
  const [behind, ahead] = tracking.ok ? tracking.stdout.trim().split(/\s+/).map(Number) : [0, 0];
  return {
    ...base, repo: true, branch: branch.stdout.trim() || 'HEAD', files, remoteGithub, connected: auth.ok && remoteGithub,
    hasRemote: remoteUrls.length > 0, remoteUrl: remoteUrls[0] || '', upstream: tracking.ok, ahead: ahead || 0, behind: behind || 0
  };
}
function scmFile(root, rel) {
  if (typeof rel !== 'string' || !rel || rel.includes('\0')) throw new Error('Caminho de arquivo inválido.');
  inside(root, rel);
  return rel;
}
function assertGitResult(result, fallback) {
  if (!result.ok) throw new Error((result.stderr || result.stdout || fallback).trim());
}
ipcMain.handle('scm:status', (_e, root) => scmStatus(root));
ipcMain.handle('scm:stage', async (_e, root, rel, staged) => {
  const cwd = scmRoot(root), file = scmFile(cwd, rel);
  let args;
  if (staged) args = ['-C', cwd, 'add', '--', file];
  else {
    const repo = await execFileResult('git', ['-C', cwd, 'rev-parse', '--show-toplevel']);
    assertGitResult(repo, 'A pasta aberta não é um repositório Git.');
    const head = await execFileResult('git', ['-C', cwd, 'rev-parse', '--verify', 'HEAD']);
    args = head.ok ? ['-C', cwd, 'restore', '--staged', '--', file] : ['-C', cwd, 'rm', '--cached', '-f', '--', file];
  }
  const result = await execFileResult('git', args);
  assertGitResult(result, 'Não foi possível alterar o estado do arquivo.');
  return true;
});
ipcMain.handle('scm:stageAll', async (_e, root) => {
  const cwd = scmRoot(root), result = await execFileResult('git', ['-C', cwd, 'add', '-A', '--', '.']);
  assertGitResult(result, 'Não foi possível preparar as alterações.');
  return true;
});
/* ---------- Git visual: histórico, arquivos de um commit e conteúdo de versões ---------- */
const HASH = /^[0-9a-f]{7,40}$/i;
ipcMain.handle('scm:log', async (_e, root, limit) => {
  const cwd = scmRoot(root), n = Math.max(1, Math.min(Number(limit) || 300, 2000));
  const r = await execFileResult('git', ['-C', cwd, 'log', '--all', '--date-order', `-n${n}`, '--pretty=format:%H%x1f%P%x1f%an%x1f%ae%x1f%at%x1f%D%x1f%s%x1e'], { timeout: 30000 });
  if (!r.ok) { if (/does not have any commits/.test(r.stderr)) return []; assertGitResult(r, 'Não foi possível ler o histórico.'); }
  return r.stdout.split('\x1e').map((x) => x.replace(/^\n/, '')).filter(Boolean).map((line) => {
    const [hash, parents, author, email, at, refs, subject] = line.split('\x1f');
    return { hash, parents: parents ? parents.split(' ') : [], author, email, date: Number(at) * 1000, refs, subject };
  });
});
ipcMain.handle('scm:commitFiles', async (_e, root, hash) => {
  const cwd = scmRoot(root);
  if (!HASH.test(String(hash))) throw new Error('Commit inválido.');
  const [prefixR, r, body] = await Promise.all([
    execFileResult('git', ['-C', cwd, 'rev-parse', '--show-prefix']),
    execFileResult('git', ['-C', cwd, 'diff-tree', '--no-commit-id', '-r', '--root', '-M', '--name-status', '-z', hash]),
    execFileResult('git', ['-C', cwd, 'show', '-s', '--format=%B', hash])
  ]);
  assertGitResult(r, 'Não foi possível ler o commit.');
  const prefix = prefixR.ok ? prefixR.stdout.trim() : '';
  const parts = r.stdout.split('\0').filter((x) => x !== '');
  const files = [];
  for (let i = 0; i < parts.length; i++) {
    const code = parts[i];
    if (/^[RC]/.test(code)) { files.push({ code: code[0], from: parts[i + 1], path: parts[i + 2] }); i += 2; }
    else { files.push({ code: code[0], path: parts[i + 1] }); i += 1; }
  }
  // caminhos relativos ao projeto (o projeto pode ser uma subpasta do repositório)
  const inProject = files.filter((f) => !prefix || f.path.startsWith(prefix)).map((f) => ({ ...f, path: f.path.slice(prefix.length), from: f.from && f.from.startsWith(prefix) ? f.from.slice(prefix.length) : f.from }));
  return { files: inProject, outside: files.length - inProject.length, message: body.ok ? body.stdout.trim() : '' };
});
ipcMain.handle('scm:fileAt', async (_e, root, ref, rel) => {
  const cwd = scmRoot(root);
  if (typeof rel !== 'string' || !rel || rel.includes('\0') || rel.startsWith('-')) throw new Error('Caminho inválido.');
  inside(cwd, rel);
  const spec = ref === 'INDEX' ? `:./${rel}` : (HASH.test(String(ref)) || ref === 'HEAD' || /^HEAD~?\^?\d*$/.test(ref) || /^[0-9a-f]{7,40}\^$/i.test(ref)) ? `${ref}:./${rel}` : null;
  if (!spec) throw new Error('Versão inválida.');
  const r = await execFileResult('git', ['-C', cwd, 'show', spec], { timeout: 20000 });
  return r.ok ? { exists: true, text: r.stdout } : { exists: false, text: '' };
});
ipcMain.handle('scm:sync', async (_e, root, action) => {
  const cwd = scmRoot(root);
  if (!['push', 'pull'].includes(action)) throw new Error('Ação de sincronização inválida.');
  const state = await scmStatus(cwd);
  if (!state.repo) throw new Error('A pasta aberta não é um repositório Git.');
  if (!state.hasRemote) throw new Error('NEXCODE_SCM_NO_REMOTE');
  let args;
  if (action === 'pull') args = ['-C', cwd, 'pull', '--ff-only'];
  else if (state.upstream) args = ['-C', cwd, 'push'];
  else {
    // primeiro envio da branch: cria o vínculo com o remoto (origin, ou o único remoto que existir)
    const remotes = await execFileResult('git', ['-C', cwd, 'remote']);
    const names = remotes.stdout.split(/\r?\n/).filter(Boolean);
    args = ['-C', cwd, 'push', '-u', names.includes('origin') ? 'origin' : names[0], state.branch];
  }
  const remoteName = args.includes('-u') ? args[args.indexOf('-u') + 1] : (await execFileResult('git', ['-C', cwd, 'config', '--get', `branch.${state.branch}.remote`])).stdout.trim() || 'origin';
  const remoteUrl = (await execFileResult('git', ['-C', cwd, 'remote', 'get-url', remoteName])).stdout.trim();
  const result = await execFileResult('git', args, { timeout: 180000, env: await github.gitEnv(remoteUrl) });
  if (!result.ok) gitSyncError(result, action, remoteUrl);
  return true;
});
// erros de push/pull traduzidos para o que a pessoa pode fazer
function gitSyncError(result, action, remoteUrl) {
  const msg = (result.stderr || result.stdout || '').trim();
  if (/could not read Username|Authentication failed|terminal prompts disabled|invalid username or password|403|denied to|Permission to .* denied/i.test(msg)) throw new Error(/github\.com/i.test(remoteUrl) ? 'NEX_GH_AUTH' : 'NEX_GIT_AUTH');
  if (/Could not resolve host|unable to access.*(timed out|Failed to connect)/i.test(msg)) throw new Error('NEX_GIT_OFFLINE');
  if (/Repository not found|does not appear to be a git repository/i.test(msg)) throw new Error('NEX_GIT_NOREPO');
  if (/\[rejected\]|non-fast-forward|fetch first|Updates were rejected/i.test(msg)) throw new Error('NEX_GIT_BEHIND');
  if (/Not possible to fast-forward|diverging|have diverged/i.test(msg)) throw new Error('NEX_GIT_DIVERGED');
  if (/would be overwritten|Please commit your changes or stash/i.test(msg)) throw new Error('NEX_DIRTY');
  if (/no tracking information|There is no tracking/i.test(msg)) throw new Error('NEX_GIT_NO_UPSTREAM');
  if (/Permission denied \(publickey\)/i.test(msg)) throw new Error('NEX_GIT_SSH');
  throw new Error(msg.split('\n').filter(Boolean).pop() || (action === 'push' ? 'O Git não conseguiu enviar os commits.' : 'O Git não conseguiu receber as alterações.'));
}
/* ---------- Clonar do GitHub e publicar projeto no GitHub ---------- */
function repoNameFromUrl(url) { return (String(url).trim().replace(/\/+$/, '').replace(/\.git$/i, '').split(/[/:]/).pop() || 'repositorio').replace(/[^\w.-]/g, '-'); }
function normalizeCloneUrl(raw) {
  let u = String(raw || '').trim();
  if (/^[\w.-]+\/[\w.-]+$/.test(u)) u = `https://github.com/${u}`; // "dono/repo"
  if (/^github\.com\//i.test(u)) u = 'https://' + u;
  if (!/^(https?:\/\/[^\s]+|git@[\w.-]+:[\w./-]+)$/i.test(u)) throw new Error('NEX_BAD_REPO_URL');
  // link de uma página do repositório (…/tree/main, …/blob/…): fica só dono/repo
  const m = /^https?:\/\/github\.com\/([^/\s]+)\/([^/\s?#]+)/i.exec(u);
  return m ? `https://github.com/${m[1]}/${m[2].replace(/\.git$/i, '')}.git` : u;
}
ipcMain.handle('git:clone', async (_e, raw, parent, opts = {}) => {
  const url = normalizeCloneUrl(raw);
  const base = scmRoot(parent);
  let name = repoNameFromUrl(url), dest = path.join(base, name), n = 2;
  fs.mkdirSync(base, { recursive: true });
  while (fs.existsSync(dest)) dest = path.join(base, `${name}-${n++}`);
  const authEnv = await github.gitEnv(url);
  return new Promise((resolve, reject) => {
    const child = require('child_process').spawn('git', ['clone', '--progress', url, dest], { windowsHide: true, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', ...authEnv } });
    let err = '';
    child.stderr.on('data', (d) => {
      const text = String(d); err = (err + text).slice(-4000);
      const pcts = [...text.matchAll(/(Receiving objects|Resolving deltas|Recebendo objetos|Resolvendo deltas):\s+(\d+)%/g)];
      const last = pcts.at(-1);
      if (last) send('git:progress', { stage: /Resolv/.test(last[1]) ? 'resolve' : 'receive', pct: +last[2] });
    });
    child.on('error', (e) => reject(new Error(e.code === 'ENOENT' ? 'NEX_NO_GIT' : e.message)));
    child.on('close', (code) => {
      if (code === 0) return resolve(dest);
      if (/not found|Repository not found|could not read Username|Authentication failed/i.test(err)) return reject(new Error('NEX_REPO_PRIVATE'));
      reject(new Error(err.trim().split('\n').filter(Boolean).pop() || 'O Git não conseguiu clonar.'));
    });
  });
});
ipcMain.handle('git:publish', async (_e, root, opts = {}) => {
  const cwd = scmRoot(root);
  const name = String(opts.name || '').trim().replace(/\s+/g, '-').replace(/[^\w.-]/g, '');
  if (!name) throw new Error('Escolha um nome para o repositório.');
  if (!(await github.token()).token) throw new Error('NEX_GH_LOGIN');
  const repo = await execFileResult('git', ['-C', cwd, 'rev-parse', '--show-toplevel']);
  if (repo.missing) throw new Error('NEX_NO_GIT');
  if (!repo.ok) assertGitResult(await execFileResult('git', ['-C', cwd, 'init', '-b', 'main']), 'O Git não conseguiu criar o repositório.');
  // precisa de pelo menos um commit para enviar
  const head = await execFileResult('git', ['-C', cwd, 'rev-parse', '--verify', 'HEAD']);
  if (!head.ok) {
    assertGitResult(await execFileResult('git', ['-C', cwd, 'add', '-A']), 'O Git não conseguiu preparar os arquivos.');
    const c = await execFileResult('git', ['-C', cwd, 'commit', '-m', opts.message || 'Primeiro commit'], { timeout: 120000 });
    if (!c.ok && isIdentityError(c)) throw new Error('NEX_GIT_IDENTITY');
    assertGitResult(c, 'O Git não conseguiu criar o primeiro commit.');
  }
  const remotes = await execFileResult('git', ['-C', cwd, 'remote']);
  if (remotes.stdout.split(/\r?\n/).includes('origin')) throw new Error('NEX_HAS_ORIGIN');
  const created = await github.createRepo({ name, description: opts.description, priv: opts.private !== false });
  assertGitResult(await execFileResult('git', ['-C', cwd, 'remote', 'add', 'origin', created.clone]), 'O Git não conseguiu ligar o repositório.');
  const branch = (await execFileResult('git', ['-C', cwd, 'branch', '--show-current'])).stdout.trim() || 'main';
  const push = await execFileResult('git', ['-C', cwd, 'push', '-u', 'origin', branch], { timeout: 300000, env: await github.gitEnv(created.clone) });
  if (!push.ok) gitSyncError(push, 'push', created.clone);
  return created.url;
});
/* contexto para a IA escrever a mensagem do commit: o que está preparado (staged) e o estilo dos últimos commits */
ipcMain.handle('scm:commitContext', async (_e, root) => {
  const cwd = scmRoot(root);
  const [stat, diff, log, branch] = await Promise.all([
    execFileResult('git', ['-C', cwd, 'diff', '--cached', '--stat', '--no-color']),
    execFileResult('git', ['-C', cwd, 'diff', '--cached', '--no-color', '-U2', '--no-ext-diff']),
    execFileResult('git', ['-C', cwd, 'log', '-8', '--pretty=%s']),
    execFileResult('git', ['-C', cwd, 'branch', '--show-current'])
  ]);
  const d = diff.stdout;
  return { stat: stat.stdout.trim(), diff: d.length > 14000 ? d.slice(0, 14000) + '\n[… diff cortado …]' : d, recent: log.ok ? log.stdout.split(/\r?\n/).filter(Boolean) : [], branch: branch.stdout.trim() };
});
/* branches: lista, troca e cria */
ipcMain.handle('scm:branches', async (_e, root) => {
  const cwd = scmRoot(root);
  const [local, remote, cur, def] = await Promise.all([
    execFileResult('git', ['-C', cwd, 'for-each-ref', '--sort=-committerdate', '--format=%(refname:short)%09%(upstream:short)%09%(upstream:track)%09%(committerdate:unix)', 'refs/heads']),
    execFileResult('git', ['-C', cwd, 'for-each-ref', '--sort=-committerdate', '--format=%(refname:short)', 'refs/remotes']),
    execFileResult('git', ['-C', cwd, 'branch', '--show-current']),
    execFileResult('git', ['-C', cwd, 'symbolic-ref', '--short', 'refs/remotes/origin/HEAD'])
  ]);
  if (!local.ok) throw new Error((local.stderr || 'Não é um repositório Git.').trim());
  const locals = local.stdout.split(/\r?\n/).filter(Boolean).map((l) => { const [name, upstream, track, at] = l.split('\t'); return { name, upstream: upstream || '', track: track || '', at: +at * 1000 || 0 }; });
  const names = new Set(locals.map((b) => b.name));
  const remotes = remote.stdout.split(/\r?\n/).filter((r) => r && !/\/HEAD$/.test(r) && r.includes('/') && !names.has(r.replace(/^[^/]+\//, '')));
  return { current: cur.stdout.trim(), local: locals, remote: remotes, defaultBranch: def.ok ? def.stdout.trim().replace(/^origin\//, '') : (names.has('main') ? 'main' : names.has('master') ? 'master' : '') };
});
ipcMain.handle('scm:checkout', async (_e, root, name, opts = {}) => {
  const cwd = scmRoot(root), raw = String(name || '').trim();
  const branch = opts.remote ? raw.replace(/^[^/]+\//, '') : raw;
  const valid = await execFileResult('git', ['-C', cwd, 'check-ref-format', '--branch', branch]);
  if (!branch || !valid.ok) throw new Error('NEX_BAD_BRANCH');
  const args = opts.create ? ['switch', '-c', branch] : opts.remote ? ['switch', '--track', raw] : ['switch', branch];
  const r = await execFileResult('git', ['-C', cwd, ...args], { timeout: 60000 });
  if (!r.ok) {
    const msg = (r.stderr || r.stdout).trim();
    if (/would be overwritten|commit your changes or stash/i.test(msg)) throw new Error('NEX_DIRTY');
    if (/already exists/i.test(msg)) throw new Error('NEX_BRANCH_EXISTS');
    throw new Error(msg.split('\n').pop() || 'O Git não conseguiu trocar de branch.');
  }
  return branch;
});
/* Pull Request no GitHub: envia a branch (se precisar) e abre o PR com o GitHub CLI */
ipcMain.handle('git:pr', async (_e, root, opts = {}) => {
  const cwd = scmRoot(root);
  if (!(await github.token()).token) throw new Error('NEX_GH_LOGIN');
  const branch = (await execFileResult('git', ['-C', cwd, 'branch', '--show-current'])).stdout.trim();
  const base = String(opts.base || '').trim();
  if (!branch) throw new Error('NEX_BAD_BRANCH');
  if (base && branch === base) throw new Error('NEX_PR_SAME');
  const remoteUrl = (await execFileResult('git', ['-C', cwd, 'remote', 'get-url', 'origin'])).stdout.trim();
  const m = /github\.com[/:]([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/i.exec(remoteUrl);
  if (!m) throw new Error('NEX_PR_NOT_GITHUB');
  const full = `${m[1]}/${m[2]}`;
  const up = await execFileResult('git', ['-C', cwd, 'rev-parse', '--abbrev-ref', '@{upstream}']);
  const push = await execFileResult('git', ['-C', cwd, 'push', ...(up.ok ? [] : ['-u', 'origin', 'HEAD'])], { timeout: 300000, env: await github.gitEnv(remoteUrl) });
  if (!push.ok) gitSyncError(push, 'push', remoteUrl);
  const open = await github.api(`/repos/${full}/pulls?state=open&head=${encodeURIComponent(m[1] + ':' + branch)}`).catch(() => []);
  if (open[0]?.html_url) return { url: open[0].html_url, existed: true };
  const baseBranch = base || (await github.api(`/repos/${full}`)).default_branch;
  try {
    const pr = await github.api(`/repos/${full}/pulls`, { method: 'POST', body: { title: String(opts.title || branch).slice(0, 250), body: String(opts.body || '').slice(0, 60000), head: branch, base: baseBranch, draft: !!opts.draft } });
    return { url: pr.html_url, existed: false };
  } catch (err) {
    const why = JSON.stringify(err.data?.errors || err.data || '');
    if (/No commits between/i.test(why)) throw new Error('NEX_PR_EMPTY');
    throw new Error(err.data?.errors?.[0]?.message || err.message);
  }
});
const isIdentityError = (r) => /Please tell me who you are|unable to auto-detect email|empty ident name|user\.email|user\.name/i.test(r.stderr + r.stdout);
ipcMain.handle('scm:commit', async (_e, root, message, opts = {}) => {
  const cwd = scmRoot(root), text = typeof message === 'string' ? message.trim() : '';
  if (!text) throw new Error('A mensagem do commit não pode ficar vazia.');
  const state = await scmStatus(cwd);
  if (!state.repo) throw new Error('A pasta aberta não é um repositório Git.');
  // Commit é local: não depende de GitHub. A conta do GitHub só é necessária para enviar (push) ou receber (pull).
  if (/U/.test(state.files.map((f) => f.code).join('')) || state.files.some((f) => f.code === 'AA' || f.code === 'DD')) throw new Error('NEX_GIT_CONFLICT');
  if (!state.files.some((file) => file.staged)) {
    // nada preparado: como no VS Code, faz o commit de todas as alterações do projeto
    if (!opts.all || !state.files.length) throw new Error('NEX_NOTHING_STAGED');
    assertGitResult(await execFileResult('git', ['-C', cwd, 'add', '-A', '--', '.'], { timeout: 60000 }), 'O Git não conseguiu preparar os arquivos.');
  }
  const result = await execFileResult('git', ['-C', cwd, 'commit', '-m', text], { timeout: 120000 });
  if (!result.ok && isIdentityError(result)) throw new Error('NEX_GIT_IDENTITY');
  if (!result.ok && /hook/i.test(result.stderr)) throw new Error('NEX_GIT_HOOK:' + (result.stderr || result.stdout).trim().split('\n').slice(-3).join(' '));
  assertGitResult(result, 'O Git não conseguiu criar o commit.');
  return true;
});
/* nome e e-mail que o Git grava nos commits (configuração global do Git neste computador) */
ipcMain.handle('git:identity', async (_e, root) => {
  const args = root && fs.existsSync(root) ? ['-C', root] : [];
  const [n, e] = await Promise.all([execFileResult('git', [...args, 'config', 'user.name']), execFileResult('git', [...args, 'config', 'user.email'])]);
  return { name: n.stdout.trim(), email: e.stdout.trim() };
});
ipcMain.handle('git:setIdentity', async (_e, name, email) => {
  const n = String(name || '').trim().slice(0, 100), em = String(email || '').trim().slice(0, 200);
  if (!n || !/^[^\s@]+@[^\s@]+$/.test(em)) throw new Error('NEX_GIT_IDENTITY_BAD');
  assertGitResult(await execFileResult('git', ['config', '--global', 'user.name', n]), 'Não consegui salvar o nome no Git.');
  assertGitResult(await execFileResult('git', ['config', '--global', 'user.email', em]), 'Não consegui salvar o e-mail no Git.');
  return true;
});
/* ---------- Notas (post-its) ---------- */
const floats = new Map(); // "escopo|id" -> janela do post-it flutuante
const floatKey = (scope, id) => scope + '|' + id;
function notesBroadcast(payload) {
  send('notes:changed', payload);
  for (const w of floats.values()) if (!w.isDestroyed()) w.webContents.send('notes:changed', payload);
}
function setFloatState(scope, id, patch) {
  try {
    const data = notes.get(scope); const n = data.notes.find((x) => x.id === id); if (!n) return;
    n.float = { ...(n.float || { w: 300, h: 360 }), ...patch };
    notes.save(scope, data, 'float-state');
  } catch {}
}
let floatLang = 'pt', floatAc = true;
function openFloat(scope, id, lang) {
  if (lang) floatLang = String(lang).slice(0, 2);
  const key = floatKey(scope, id);
  const old = floats.get(key);
  if (old && !old.isDestroyed()) { old.show(); old.focus(); return true; }
  const data = notes.get(scope); const n = data.notes.find((x) => x.id === id);
  if (!n) throw new Error('NEX_NOTE_GONE');
  const { screen } = require('electron');
  const area = screen.getPrimaryDisplay().workArea;
  const f = n.float || {};
  const w = Math.max(220, Math.min(f.w || 300, 900)), h = Math.max(160, Math.min(f.h || 360, 1200));
  const visible = f.x && screen.getAllDisplays().some((d) => f.x >= d.workArea.x - 50 && f.x < d.workArea.x + d.workArea.width - 50 && f.y >= d.workArea.y - 20 && f.y < d.workArea.y + d.workArea.height - 50);
  const fw = new BrowserWindow({
    width: w, height: h, x: visible ? f.x : area.x + area.width - w - 40 - floats.size * 24, y: visible ? f.y : area.y + 80 + floats.size * 24,
    minWidth: 220, minHeight: 160, frame: false, alwaysOnTop: f.top !== false, skipTaskbar: false, resizable: true, fullscreenable: false, maximizable: false, show: false,
    title: n.title || 'Nota', backgroundColor: '#fff8c4', icon: path.join(APP_ROOT, 'assets', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'notes-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  floats.set(key, fw);
  fw.loadURL('nex://app/src/renderer/notes-float.html?scope=' + encodeURIComponent(scope) + '&id=' + encodeURIComponent(id) + '&lang=' + encodeURIComponent(floatLang) + '&ac=' + (floatAc ? 1 : 0));
  fw.once('ready-to-show', () => fw.showInactive ? fw.show() : fw.show());
  fw.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  fw.webContents.on('will-navigate', (e) => e.preventDefault());
  let t = 0;
  const remember = () => { clearTimeout(t); t = setTimeout(() => { if (!fw.isDestroyed()) { const b = fw.getBounds(); setFloatState(scope, id, { open: true, x: b.x, y: b.y, w: b.width, h: b.height }); } }, 500); };
  fw.on('move', remember); fw.on('resize', remember);
  fw.on('closed', () => { floats.delete(key); if (!quitting) setFloatState(scope, id, { open: false }); });
  setFloatState(scope, id, { open: true });
  return true;
}
function reopenFloats(scope) {
  try { for (const n of notes.get(scope).notes) if (n.float?.open) openFloat(scope, n.id); } catch {}
}
let quitting = false;
app.on('before-quit', () => { quitting = true; });
ipcMain.handle('notes:get', (_e, scope) => notes.get(scope));
ipcMain.handle('notes:save', (_e, scope, data, from) => notes.save(scope, data, from));
ipcMain.handle('notes:reload', (_e, scope) => notes.reload(scope));
ipcMain.handle('notes:watch', (_e, root) => { notes.watch(root); reopenFloats(root); return notes.get(root); });
ipcMain.handle('notes:unwatch', (_e, root) => {
  notes.unwatch(root);
  for (const [k, w] of floats) if (k.startsWith(root + '|') && !w.isDestroyed()) { quitting = true; w.close(); quitting = false; }
  return true;
});
ipcMain.handle('notes:todos', (_e, root) => notes.todos(scmRoot(root)));
ipcMain.handle('notes:float', (_e, scope, id, lang) => openFloat(scope, id, lang));
ipcMain.handle('notes:lang', (_e, lang, ac) => { floatLang = String(lang || 'pt').slice(0, 2); if (ac !== undefined) floatAc = !!ac; return true; });
/* corretor ortográfico do Chromium no idioma da interface (sublinhado e correção automática do texto) */
const SPELL_LANGS = { pt: ['pt-BR', 'pt'], en: ['en-US', 'en'], es: ['es-ES', 'es', 'es-419'] };
ipcMain.handle('spell:lang', (_e, lang) => {
  try {
    const { session } = require('electron');
    const ses = session.defaultSession, have = ses.availableSpellCheckerLanguages || [];
    const want = (SPELL_LANGS[String(lang || 'pt').slice(0, 2)] || SPELL_LANGS.pt).filter((l) => !have.length || have.includes(l)).slice(0, 1);
    if (want.length) ses.setSpellCheckerLanguages(want);
    return want[0] || '';
  } catch { return ''; }
});
/* salvar texto como .txt ou .pdf (ex.: os prompts gerados pela NEX IA) */
const exportName = (name, ext) => (String(name || 'nexcode').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 80) || 'nexcode') + '.' + ext;
ipcMain.handle('export:txt', async (_e, text, name) => {
  const r = await dialog.showSaveDialog(win, { title: 'NEXCODE', defaultPath: path.join(app.getPath('documents'), exportName(name, 'txt')), filters: [{ name: 'Texto', extensions: ['txt'] }] });
  if (r.canceled || !r.filePath) return null;
  fs.writeFileSync(r.filePath, String(text).replace(/\r?\n/g, process.platform === 'win32' ? '\r\n' : '\n'), 'utf8');
  return r.filePath;
});
ipcMain.handle('export:pdf', async (_e, html, name) => {
  const r = await dialog.showSaveDialog(win, { title: 'NEXCODE', defaultPath: path.join(app.getPath('documents'), exportName(name, 'pdf')), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (r.canceled || !r.filePath) return null;
  // página escondida, sem scripts, só para imprimir o HTML em PDF
  const pw = new BrowserWindow({ show: false, width: 900, height: 1200, webPreferences: { javascript: false, sandbox: true, contextIsolation: true, nodeIntegration: false } });
  try {
    await pw.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(String(html)));
    const pdf = await pw.webContents.printToPDF({ pageSize: 'A4', printBackground: true, margins: { top: 0.6, bottom: 0.6, left: 0.6, right: 0.6 } });
    fs.writeFileSync(r.filePath, pdf);
    return r.filePath;
  } finally { if (!pw.isDestroyed()) pw.destroy(); }
});
ipcMain.handle('export:show', (_e, file) => { if (typeof file === 'string' && fs.existsSync(file)) shell.showItemInFolder(file); return true; });
ipcMain.handle('notes:floatClose', (_e, scope, id) => { const w = floats.get(floatKey(scope, id)); if (w && !w.isDestroyed()) w.close(); return true; });
ipcMain.handle('notes:floatSelfClose', (e) => { const w = BrowserWindow.fromWebContents(e.sender); if (w && w !== win) w.close(); return true; });
ipcMain.handle('notes:floatTop', (e, on) => {
  const w = BrowserWindow.fromWebContents(e.sender); if (!w || w === win) return false;
  w.setAlwaysOnTop(!!on);
  for (const [k, fw] of floats) if (fw === w) { const [scope, id] = [k.slice(0, k.lastIndexOf('|')), k.slice(k.lastIndexOf('|') + 1)]; setFloatState(scope, id, { top: !!on }); }
  return true;
});
ipcMain.handle('notes:focusMain', (_e, scope, id, task) => {
  if (!win) return false;
  if (win.isMinimized()) win.restore();
  win.show(); win.focus();
  send('notes:open', { scope, id, task });
  return true;
});

/* ---------- Conta do GitHub ---------- */
const ghErr = (fn) => async (...a) => { try { return await fn(...a); } catch (err) { throw new Error(err?.message || String(err)); } };
ipcMain.handle('gh:account', ghErr((_e, force) => github.account(!!force)));
ipcMain.handle('gh:login', ghErr((_e, token) => github.login(token)));
ipcMain.handle('gh:logout', () => github.logout());
ipcMain.handle('gh:useGh', ghErr(() => github.useGh()));
ipcMain.handle('gh:repos', ghErr(() => github.repos()));
/* alterações na nuvem */
ipcMain.handle('cc:save', ghErr((_e, root) => cloudChanges.save(scmRoot(root))));
ipcMain.handle('cc:peek', ghErr((_e, root) => cloudChanges.peek(scmRoot(root))));
ipcMain.handle('cc:restore', ghErr((_e, root, opts) => cloudChanges.restore(scmRoot(root), opts || {})));
ipcMain.handle('cc:list', ghErr(() => cloudChanges.list()));
ipcMain.handle('tun:publish', ghErr((_e, o) => tunnels.publish(o || {})));
ipcMain.handle('tun:unpublish', ghErr(() => tunnels.unpublish()));
ipcMain.handle('tun:list', ghErr(() => tunnels.list()));
ipcMain.handle('tun:machine', () => tunnels.machine());
ipcMain.handle('cc:clear', ghErr((_e, root) => cloudChanges.clear(scmRoot(root))));
/* pastas já clonadas: procura repositórios Git até 2 níveis abaixo das pastas indicadas e devolve o endereço do origin */
ipcMain.handle('gh:localClones', async (_e, bases) => {
  const out = {};
  const seen = new Set();
  const check = async (dir) => {
    if (seen.has(dir) || !fs.existsSync(path.join(dir, '.git'))) return;
    seen.add(dir);
    const r = await execFileResult('git', ['-C', dir, 'remote', 'get-url', 'origin']);
    const m = /github\.com[/:]([^/\s]+\/[^/\s]+?)(?:\.git)?\/?$/i.exec(r.stdout.trim());
    if (m && !out[m[1].toLowerCase()]) out[m[1].toLowerCase()] = dir;
  };
  for (const base of (Array.isArray(bases) ? bases : []).slice(0, 6)) {
    if (typeof base !== 'string' || !path.isAbsolute(base) || !fs.existsSync(base)) continue;
    let level1 = [];
    try { level1 = fs.readdirSync(base, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('.')).slice(0, 400); } catch {}
    for (const d of level1) {
      const p1 = path.join(base, d.name); await check(p1);
      if (!seen.has(p1)) { try { for (const d2 of fs.readdirSync(p1, { withFileTypes: true }).filter((x) => x.isDirectory() && !x.name.startsWith('.') && x.name !== 'node_modules').slice(0, 60)) await check(path.join(p1, d2.name)); } catch {} }
    }
  }
  return out;
});

/* ---------- Terminais ---------- */
ipcMain.handle('term:create', (_e, opts) => terminals.create(opts, send));
ipcMain.on('term:write', (_e, id, data) => terminals.write(id, data));
ipcMain.on('term:resize', (_e, id, cols, rows) => terminals.resize(id, cols, rows));
ipcMain.on('term:kill', (_e, id) => terminals.kill(id));

ipcMain.handle('shell:openWeb', (_e, url) => { if (!/^https:\/\//.test(url)) throw new Error('Endereço não permitido'); return shell.openExternal(url); });

/* ---------- Servidor local (sites) e navegador ---------- */
ipcMain.handle('server:start', (_e, root, port) => server.start(root, port || 5500));
/* ---------- Linha do tempo (versões locais dos arquivos) ---------- */
ipcMain.handle('history:add', (_e, root, rel, text, reason) => { inside(projectPath(root, ''), rel); return history.add(root, rel, text, reason); });
ipcMain.handle('history:list', (_e, root, rel) => history.list(root, rel));
ipcMain.handle('history:read', (_e, root, rel, id) => history.read(root, rel, id));

/* ---------- Modelos de IA locais (remover fundo de fotos) ---------- */
ipcMain.handle('models:has', (_e, name) => models.has(String(name)));
ipcMain.handle('models:read', (_e, name) => models.read(String(name), (pct) => send('models:progress', { name, pct })));

/* ---------- Extensões do VS Code (Open VSX) ---------- */
ipcMain.handle('vsx:search', (_e, q, offset) => vsx.search(q, offset));
ipcMain.handle('vsx:details', (_e, ns, name) => vsx.details(String(ns), String(name)));
ipcMain.handle('vsx:install', (_e, ns, name) => vsx.install(String(ns), String(name), (p) => send('vsx:progress', { id: `${ns}.${name}`, ...p })));
ipcMain.handle('vsx:list', () => vsx.list());
ipcMain.handle('vsx:uninstall', (_e, id) => vsx.uninstall(String(id)));
ipcMain.handle('vsx:read', (_e, id, rel) => vsx.readText(String(id), String(rel)));
ipcMain.handle('vsx:images', (_e, id, rels) => vsx.images(String(id), rels));

/* ---------- Entender o código: Python (Jedi) ---------- */
ipcMain.handle('py:intel', (_e, root, req) => pyintel.request(projectPath(root, ''), req));
// arquivos de bibliotecas (site-packages, typeshed) para "ir para definição" — só leitura, só Python
ipcMain.handle('fs:readExternal', async (_e, file) => {
  const full = path.resolve(String(file || ''));
  if (!/\.pyi?$/i.test(full)) throw new Error('Tipo de arquivo não permitido.');
  const st = await fsp.stat(full);
  if (st.size > 2 * 1024 * 1024) throw new Error('Arquivo grande demais.');
  return fsp.readFile(full, 'utf8');
});
app.on('will-quit', () => pyintel.stop());

/* ---------- Visualizar site: janela do celular/tablet ---------- */
ipcMain.handle('device:open', (_e, opts) => {
  if (!win || win.isDestroyed()) return false;
  if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+\/?/.test(String(opts?.url || ''))) throw new Error('Endereço inválido.');
  return device.open(win, opts, (ev) => send('device:event', ev));
});
ipcMain.handle('device:close', () => device.close());
ipcMain.handle('device:command', (_e, cmd) => device.command(cmd));
ipcMain.on('device:event', (e, ev) => {
  if (!device.isOpen() || !ev || typeof ev !== 'object') return;
  device.fromDevice(ev);
  if (ev.type === 'close') device.close();
  send('device:event', ev);
});

/* ---------- Extensões do NEXCODE: ferramentas, HTTP e chaves ---------- */
/* cópias de segurança do que não foi salvo (para quando o NEXCODE ou o PC desliga de repente) */
const diskTextOf = (full) => { try { const r = textcodec.decode(fs.readFileSync(full)); return r.binary ? null : r.text; } catch { return null; } };
/* importar atalhos do VS Code: abre o keybindings.json (já aponta para a pasta do VS Code) e devolve o texto */
ipcMain.handle('keys:readVscode', async () => {
  const dirs = ['Code', 'Code - Insiders', 'VSCodium'].map((n) => path.join(app.getPath('appData'), n, 'User'));
  const found = dirs.find((d) => fs.existsSync(path.join(d, 'keybindings.json')));
  const r = await dialog.showOpenDialog(win, { title: 'keybindings.json', defaultPath: found ? path.join(found, 'keybindings.json') : dirs[0], properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json', 'jsonc'] }] });
  if (r.canceled || !r.filePaths[0]) return null;
  const st = await fsp.stat(r.filePaths[0]);
  if (st.size > 2 * 1024 * 1024) throw new Error('Arquivo grande demais.');
  return { file: r.filePaths[0], text: await fsp.readFile(r.filePaths[0], 'utf8') };
});
/* configurações na nuvem (Gist secreto do GitHub) */
ipcMain.handle('sync:enable', (_e, content) => sync.enable(String(content || '')));
ipcMain.handle('sync:push', async (_e, id, content) => { await sync.ready(); return sync.push(id, String(content || '')); });
ipcMain.handle('sync:pull', async (_e, id) => { await sync.ready(); return sync.pull(id); });
/* painel de testes: roda o comando da ferramenta do projeto e devolve o relatório */
let testsChild = null;
const TEST_CMD = /^(node --test\b|npx --no-install (jest|vitest)\b|("[^"]+"|[^\s"]+) -m pytest\b)/;
ipcMain.handle('tests:run', async (_e, root, cmd) => {
  const cwd = projectPath(root, '');
  if (typeof cmd !== 'string' || !TEST_CMD.test(cmd) || /[;&|`$<>]/.test(cmd.replace(/"[^"]*"/g, ''))) throw new Error('Comando de teste inválido.');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nextest-'));
  const report = path.join(dir, 'relatorio.' + (/jest\b/.test(cmd) ? 'json' : 'xml'));
  const full = cmd.replace('{REPORT}', '"' + report + '"');
  const t0 = Date.now();
  try {
    const r = await new Promise((resolve) => {
      testsChild = exec(full, { cwd, timeout: 10 * 60 * 1000, windowsHide: true, maxBuffer: 16 * 1024 * 1024, env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1', CI: '1' } }, (err, stdout, stderr) => {
        resolve({ code: err ? (err.killed ? 'stopped' : err.code ?? 1) : 0, out: (String(stdout || '') + String(stderr || '')).slice(-20000) });
      });
    });
    let text = '';
    try { text = fs.readFileSync(report, 'utf8'); } catch {}
    return { ...r, report: text, ms: Date.now() - t0, cmd: full };
  } finally { testsChild = null; fs.rmSync(dir, { recursive: true, force: true }); }
});
ipcMain.handle('tests:stop', () => { if (testsChild) { try { process.platform === 'win32' ? exec(`taskkill /pid ${testsChild.pid} /T /F`) : testsChild.kill('SIGTERM'); } catch {} } return true; });
/* banco de dados (SQLite, MySQL, PostgreSQL) */
const dbErr = (fn) => async (...args) => { try { return await fn(...args); } catch (err) { throw new Error(err?.code === 'ECONNREFUSED' ? 'NEX_DB_REFUSED' : err?.code === 'ENOTFOUND' ? 'NEX_DB_HOST' : err?.code === 'ER_ACCESS_DENIED_ERROR' || err?.code === '28P01' ? 'NEX_DB_AUTH' : err?.code === 'ETIMEDOUT' || /timeout expired/i.test(err?.message) ? 'NEX_DB_TIMEOUT' : String(err?.message || err)); } };
ipcMain.handle('db:list', () => db.list());
ipcMain.handle('db:save', (_e, c) => db.save(c || {}));
ipcMain.handle('db:remove', (_e, id) => db.remove(String(id)));
ipcMain.handle('db:connect', dbErr((_e, c) => { if (c?.kind === 'sqlite' && c.root && c.rel) c = { ...c, file: projectPath(c.root, c.rel) }; return db.connect(c || {}); }));
ipcMain.handle('db:close', (_e, id) => db.close(+id));
ipcMain.handle('db:tables', dbErr((_e, id) => db.tables(+id)));
ipcMain.handle('db:rows', dbErr((_e, id, t, o) => db.rows(+id, t, o)));
ipcMain.handle('db:query', dbErr((_e, id, sql) => db.query(+id, sql)));
ipcMain.handle('db:update', dbErr((_e, id, t, key, changes) => db.update(+id, t, key, changes)));
ipcMain.handle('db:insert', dbErr((_e, id, t, values) => db.insert(+id, t, values)));
ipcMain.handle('db:delete', dbErr((_e, id, t, key) => db.del(+id, t, key)));
app.on('before-quit', () => { db.closeAll().catch(() => {}); });
/* trabalhar junto ao vivo */
const liveErr = (fn) => async (...a) => { try { return await fn(...a); } catch (err) { throw new Error(String(err?.message || err)); } };
ipcMain.handle('live:start', liveErr((_e, o) => live.start(o || {})));
ipcMain.handle('live:stop', () => live.stop());
ipcMain.handle('live:info', () => live.info());
ipcMain.handle('live:tunnel', liveErr(() => live.tunnel((p) => send('live:event', { kind: 'download', p }))));
ipcMain.handle('live:kick', (_e, id) => live.kick(String(id)));
ipcMain.handle('live:hostSend', (_e, to, msg) => live.hostSend(String(to), msg));
ipcMain.handle('live:join', liveErr((_e, link, name) => live.join(link, name)));
ipcMain.handle('live:guestSend', (_e, msg) => live.guestSend(msg));
ipcMain.handle('live:leave', () => live.leave());
app.on('before-quit', () => { live.stop().catch(() => {}); live.leave(); });
ipcMain.handle('recovery:put', (_e, entry) => { try { return recovery.put(entry); } catch (err) { report.logError('cópia de segurança', err); return false; } });
ipcMain.handle('recovery:drop', (_e, key) => recovery.drop(key));
ipcMain.handle('recovery:pending', (_e, where) => {
  const loose = !!where?.loose, root = typeof where?.root === 'string' ? where.root : null;
  if (!loose && !root) return [];
  const list = recovery.pending({ root, loose }, (e) => {
    if (e.loose) return diskTextOf(path.resolve(e.key));
    try { return diskTextOf(projectPath(root, e.rel)); } catch { return null; }
  });
  if (loose) for (const e of list) allowLoose(e.key);
  return list;
});
ipcMain.handle('recovery:projects', () => recovery.projects());
ipcMain.handle('report:error', (_e, msg) => { report.logError('janela', String(msg).slice(0, 4000)); return true; });
ipcMain.handle('report:build', async (_e, extra) => { const r = await report.build({ store: readStore(), extra: extra || {} }); shell.showItemInFolder(r.file); return r.file; });
ipcMain.handle('ext:run', (_e, tool, args, opts) => exttools.run(String(tool), args, opts || {}));
ipcMain.handle('ext:http', (_e, req) => exttools.http(req));
ipcMain.handle('ext:eslint', (_e, text, rel) => require('./eslintrun').verify(text, rel));
ipcMain.handle('ext:eslintFix', (_e, text, rel) => require('./eslintrun').fix(text, rel));
ipcMain.handle('ext:liveCss', (_e, on) => { server.setHotCss(on); return true; });
ipcMain.handle('ext:secretGet', (_e, name) => (/^supa:/.test(String(name)) ? exttools.secretGet(name) : ''));
ipcMain.handle('ext:secretSet', (_e, name, value) => (/^supa:/.test(String(name)) ? exttools.secretSet(name, value) : false));

/* ---------- NEX IA ---------- */
ipcMain.handle('ai:status', () => ai.status());
ipcMain.handle('ai:setKey', (_e, provider, key, url) => (key === undefined && url === undefined ? ai.setKey(provider) : ai.setKey(provider, key ?? '', url ?? '')));
ipcMain.handle('ai:models', (_e, provider) => ai.refreshModels(String(provider)));
ipcMain.handle('ai:clearKey', (_e, provider) => ai.clearKey(provider || 'anthropic'));
ipcMain.handle('ai:stream', async (_e, id, body, provider) => {
  // o fim vai pelo mesmo canal dos eventos: assim a janela sempre recebe todos os eventos antes do "terminou"
  const key = String(id);
  try { const finished = await ai.stream(key, body, (event) => send('ai:event', { id: key, event }), provider || 'anthropic'); send('ai:event', { id: key, done: true, finished }); }
  catch (err) { send('ai:event', { id: key, done: true, error: String(err?.message || err) }); }
  return true;
});
ipcMain.handle('ai:once', async (_e, opts) => { try { return { text: await ai.once(opts || {}) }; } catch (err) { return { error: String(err?.message || err) }; } });
ipcMain.handle('ai:complete', async (_e, req, provider, model) => { try { return { text: await ai.complete(req || {}, provider || 'anthropic', model || '') }; } catch (err) { return { error: String(err?.message || err) }; } });
ipcMain.handle('ai:abort', (_e, id) => ai.abort(String(id)));
ipcMain.handle('ai:run', (_e, root, command) => {
  if (typeof root !== 'string' || !fs.existsSync(root)) throw new Error('NEXCODE_PROJECT_GONE');
  if (typeof command !== 'string' || !command.trim() || command.length > 2000) throw new Error('Comando inválido.');
  return ai.runCommand(path.resolve(root), command);
});

/* ---------- Painel do Django ---------- */
const djangoRoot = (root) => { if (typeof root !== 'string' || !fs.existsSync(path.join(root, 'manage.py'))) throw new Error('NEXCODE_DJANGO_NOT_PROJECT'); return path.resolve(root); };
ipcMain.handle('django:status', (_e, root) => django.status(djangoRoot(root)));
ipcMain.handle('django:tables', (_e, root) => django.tables(djangoRoot(root)));
ipcMain.handle('django:rows', (_e, root, table, offset, limit) => django.rows(djangoRoot(root), table, offset, limit));
ipcMain.handle('django:manage', async (_e, root, action, options) => {
  const dir = djangoRoot(root);
  const result = await django.manage(dir, action, options || {});
  if (action === 'startapp' && result.ok) {
    const file = django.settingsFile(dir);
    if (file) { const next = django.addInstalledApp(fs.readFileSync(file, 'utf8'), options.name); if (next) fs.writeFileSync(file, next); result.settings = file ? path.relative(dir, file).split(path.sep).join('/') : null; }
  }
  return result;
});
ipcMain.handle('django:pip', (_e, root, action, pkg) => django.pip(djangoRoot(root), action, pkg));
ipcMain.handle('server:stop', (_e, kind) => { if (kind === 'proxy') server.stopProxy(); else if (kind === 'static') server.stopStatic(); else server.stop(); return true; });
ipcMain.handle('server:proxy', (_e, root, target, port) => server.startProxy(root, target || 8000, (port || 5500) + 1));
ipcMain.handle('shell:openUrl', async (_e, url, browser) => {
  // links da internet (GitHub, documentação, e-mail) abrem no navegador padrão do sistema
  if (typeof url === 'string' && !/^http:\/\/(127\.0\.0\.1|localhost):\d+\//.test(url) && /^(https?:\/\/[^\s"<>]+|mailto:[^\s"<>]+)$/i.test(url)) { await shell.openExternal(url); return true; }
  if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+\//.test(url)) throw new Error('Endereço não permitido');
  const exe = { chrome: 'chrome', edge: 'msedge', firefox: 'firefox' }[browser];
  if (exe && process.platform === 'win32') {
    const r = await run(`start "" ${exe} "${url}"`);
    if (r.ok) return true;
  }
  await shell.openExternal(url);
  return true;
});
