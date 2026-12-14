// Servidor local para sites, com recarregamento automático ao salvar
const http = require('http');
const fs = require('fs');
const path = require('path');

const MIME = { '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.txt': 'text/plain; charset=utf-8' };
const RELOAD = '<script>(()=>{try{new EventSource("/__nexcode_reload").onmessage=()=>location.reload()}catch(e){}})()</script>';

let srv = null, root = null, port = 0;
const clients = new Set();

function handler(req, res) {
  let url;
  try { url = decodeURIComponent((req.url || '/').split('?')[0]); }
  catch (err) {
    if (!(err instanceof URIError)) throw err;
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('URL inválida');
  }
  if (url === '/__nexcode_reload') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write('\n'); clients.add(res); req.on('close', () => clients.delete(res));
    return;
  }
  let file = path.resolve(root, url.replace(/^[/\\]+/, ''));
  const relative = path.relative(path.resolve(root), file);
  if (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) { res.writeHead(403); return res.end('Proibido'); }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Arquivo não encontrado: ' + url); }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    if (ext === '.html' || ext === '.htm') {
      const html = data.toString('utf8');
      return res.end(html.includes('</body>') ? html.replace('</body>', RELOAD + '</body>') : html + RELOAD);
    }
    res.end(data);
  });
}

function start(dir, wanted) {
  root = dir;
  watch(dir);
  if (srv) return Promise.resolve(port);
  return new Promise((resolve, reject) => {
    srv = http.createServer(handler);
    let p = wanted;
    const tryListen = () => srv.listen(p, '127.0.0.1');
    srv.on('error', (e) => { if (e.code === 'EADDRINUSE' && p < wanted + 20) { p++; tryListen(); } else reject(e); });
    srv.on('listening', () => { port = p; resolve(port); });
    tryListen();
  });
}
/* ---------- Atualização em tempo real ----------
   reload() avisa todas as páginas abertas (site estático e Django pelo proxy).
   Vários avisos seguidos viram um só; mudança em .py espera o servidor Django reiniciar. */
let reloadTimer = null, reloadDelay = 0;
function reload(delay = 150) {
  reloadDelay = Math.max(reloadDelay, delay);
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => {
    reloadDelay = 0;
    for (const c of clients) c.write('data: reload\n\n');
  }, reloadDelay);
}

/* Observa a pasta do projeto: qualquer arquivo salvo (pelo NEXCODE ou outro programa) atualiza o site */
const IGNORED = /(^|[\\/])(\.git|\.venv|venv|env|node_modules|__pycache__|\.nexcode|\.idea|\.vscode|dist|build)([\\/]|$)|\.(pyc|pyo|sqlite3|db|log|tmp|swp)$|~$/i;
let watcher = null, watchedRoot = null;
function watch(dir) {
  if (!dir || watchedRoot === dir) return;
  unwatch();
  try {
    watcher = fs.watch(dir, { recursive: true }, (_event, name) => {
      const rel = String(name || '');
      if (!rel || IGNORED.test(rel)) return;
      reload(/\.py$/i.test(rel) ? 1800 : 150);
    });
    watcher.on('error', () => unwatch());
    watchedRoot = dir;
  } catch { watcher = null; watchedRoot = null; }
}
function unwatch() { try { watcher?.close(); } catch {} watcher = null; watchedRoot = null; }

/* ---------- Proxy com recarregamento para servidores do projeto (Django) ---------- */
let proxy = null, proxyPort = 0, proxyTarget = 8000;
const WAITING = '<!doctype html><meta charset="utf-8"><title>Aguardando o servidor…</title><body style="font-family:system-ui;background:#0B1120;color:#E2E8F0;display:grid;place-items:center;height:100vh;margin:0"><p>Aguardando o servidor do projeto iniciar…</p><script>setTimeout(()=>location.reload(),1000)</script></body>';

function forward(req, res, body, attempt = 0) {
  const headers = { ...req.headers, 'accept-encoding': 'identity' };
  const upstream = http.request({ host: '127.0.0.1', port: proxyTarget, method: req.method, path: req.url, headers }, (up) => {
    const type = String(up.headers['content-type'] || '');
    if (!/text\/html/i.test(type)) { res.writeHead(up.statusCode || 200, up.headers); up.pipe(res); return; }
    const chunks = [];
    up.on('data', (c) => chunks.push(c));
    up.on('end', () => {
      let html = Buffer.concat(chunks).toString('utf8');
      html = /<\/body>/i.test(html) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, RELOAD + '</body>') : html + RELOAD;
      const out = { ...up.headers, 'cache-control': 'no-store' };
      delete out['content-length']; delete out['content-encoding']; delete out['transfer-encoding'];
      out['content-length'] = Buffer.byteLength(html);
      res.writeHead(up.statusCode || 200, out); res.end(html);
    });
  });
  upstream.on('error', () => {
    // o Django ainda está iniciando ou reiniciando após salvar um .py: tenta de novo por alguns segundos
    if (attempt < 40) { setTimeout(() => forward(req, res, body, attempt + 1), 250); return; }
    if (res.headersSent) return res.end();
    res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(WAITING);
  });
  upstream.end(body);
}
function proxyHandler(req, res) {
  if ((req.url || '').split('?')[0] === '/__nexcode_reload') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write('\n'); clients.add(res); req.on('close', () => clients.delete(res));
    return;
  }
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => forward(req, res, Buffer.concat(chunks)));
}
function startProxy(dir, target, wanted) {
  proxyTarget = Number(target) || 8000;
  watch(dir);
  if (proxy) return Promise.resolve(proxyPort);
  return new Promise((resolve, reject) => {
    proxy = http.createServer(proxyHandler);
    let p = wanted;
    const tryListen = () => proxy.listen(p, '127.0.0.1');
    proxy.on('error', (e) => { if (e.code === 'EADDRINUSE' && p < wanted + 20) { p++; tryListen(); } else { proxy = null; reject(e); } });
    proxy.on('listening', () => { proxyPort = proxy.address().port; resolve(proxyPort); });
    tryListen();
  });
}

function closeClients() { for (const c of clients) { try { c.end(); } catch {} } clients.clear(); }
function stopProxy() { if (proxy) { proxy.close(); proxy.closeAllConnections?.(); proxy = null; } if (!srv) { unwatch(); closeClients(); } }
function stopStatic() { if (srv) { srv.close(); srv.closeAllConnections?.(); srv = null; } if (!proxy) { unwatch(); closeClients(); } }
function stop() { stopProxy(); stopStatic(); }

module.exports = { start, startProxy, reload, watch, stop, stopProxy, stopStatic };
