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
function reload() { for (const c of clients) c.write('data: reload\n\n'); }
function stop() { if (srv) { srv.close(); srv = null; } }

module.exports = { start, reload, stop };
