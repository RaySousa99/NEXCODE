const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const server = require('../src/main/server.js');

const get = (port, p = '/') => new Promise((resolve, reject) => {
  http.get({ host: '127.0.0.1', port, path: p }, (res) => { let b = ''; res.on('data', (c) => (b += c)); res.on('end', () => resolve({ status: res.statusCode, body: b })); }).on('error', reject);
});

test('proxy injects live reload into Django pages and reloads when a project file changes', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nex-live-'));
  fs.mkdirSync(path.join(dir, 'templates'));
  const upstream = http.createServer((req, res) => {
    if (req.url === '/api') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end('{"ok":true}'); }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end('<html><body><h1>Olá</h1></body></html>');
  });
  await new Promise((r) => upstream.listen(0, '127.0.0.1', r));
  t.after(() => { upstream.close(); server.stop(); });
  const port = await server.startProxy(dir, upstream.address().port, 0);
  const page = await get(port);
  assert.match(page.body, /<h1>Olá<\/h1><script>[\s\S]*__nexcode_reload[\s\S]*nexPick[\s\S]*<\/script><\/body>/);
  assert.equal((await get(port, '/api')).body, '{"ok":true}');

  const reloaded = new Promise((resolve) => {
    http.get({ host: '127.0.0.1', port, path: '/__nexcode_reload' }, (res) => res.on('data', (c) => { if (String(c).includes('reload')) { res.destroy(); resolve(true); } }));
  });
  await new Promise((r) => setTimeout(r, 200));
  fs.writeFileSync(path.join(dir, 'templates', 'index.html'), '<p>novo</p>');
  assert.equal(await Promise.race([reloaded, new Promise((r) => setTimeout(() => r(false), 3000))]), true);
});

test('proxy waits for the server to come back instead of failing', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nex-live-'));
  const probe = http.createServer(); await new Promise((r) => probe.listen(0, '127.0.0.1', r));
  const target = probe.address().port; probe.close();
  t.after(() => server.stop());
  const port = await server.startProxy(dir, target, 0);
  const pending = get(port);
  await new Promise((r) => setTimeout(r, 600));
  const upstream = http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end('<body>voltou</body>'); });
  await new Promise((r) => upstream.listen(target, '127.0.0.1', r));
  t.after(() => upstream.close());
  assert.match((await pending).body, /voltou/);
});
