// Trabalhar junto ao vivo: o NEXCODE de quem compartilha vira o anfitrião (servidor WebSocket com chave);
// quem entra se conecta pelo link (na mesma rede ou pela internet com um túnel do Cloudflare).
const os = require('os');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

let send = () => {}, binDir = null;
let host = null; // { wss, token, port, guests: Map, tunnel, tunnelUrl }
let guest = null; // { ws, url }

function init(sendFn, userData) { send = sendFn; binDir = path.join(userData, 'bin'); }

const lanAddresses = () => Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
const linkFor = (base, token) => `${base}/?k=${token}`;

/* ---------- anfitrião ---------- */
async function start({ name = '' } = {}) {
  if (host) return info();
  const { WebSocketServer } = require('ws');
  const token = crypto.randomBytes(18).toString('base64url');
  const wss = new WebSocketServer({ host: '0.0.0.0', port: 0, maxPayload: 32 * 1024 * 1024 });
  await new Promise((res, rej) => { wss.once('listening', res); wss.once('error', rej); });
  host = { wss, token, port: wss.address().port, guests: new Map(), seq: 0, name };
  wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '/', 'http://x');
    if (url.searchParams.get('k') !== host.token) { ws.close(4001, 'chave'); return; }
    const id = 'g' + (++host.seq);
    let joined = false;
    const timer = setTimeout(() => { if (!joined) ws.close(4002, 'tempo'); }, 15000);
    ws.on('message', (data) => {
      let msg; try { msg = JSON.parse(String(data)); } catch { return; }
      if (!joined) {
        if (msg.t !== 'join') return;
        joined = true; clearTimeout(timer);
        const g = { id, ws, name: String(msg.name || 'Convidado').slice(0, 40), ip: req.socket.remoteAddress };
        host.guests.set(id, g);
        send('live:event', { kind: 'guest-join', id, name: g.name, ip: g.ip });
        return;
      }
      send('live:msg', { from: id, msg });
    });
    ws.on('close', () => { clearTimeout(timer); if (host?.guests.delete(id)) send('live:event', { kind: 'guest-leave', id }); });
    ws.on('error', () => {});
  });
  return info();
}
function info() {
  if (!host) return { running: false };
  return { running: true, port: host.port, lan: lanAddresses().map((ip) => linkFor(`ws://${ip}:${host.port}`, host.token)), local: linkFor(`ws://127.0.0.1:${host.port}`, host.token), internet: host.tunnelUrl ? linkFor(host.tunnelUrl.replace(/^https:/, 'wss:'), host.token) : null, guests: [...host.guests.values()].map((g) => ({ id: g.id, name: g.name, ip: g.ip })) };
}
function hostSend(to, msg) {
  if (!host) return false;
  const data = JSON.stringify(msg);
  for (const g of host.guests.values()) if ((to === '*' || to === g.id) && g.id !== msg.__except && g.ws.readyState === 1) g.ws.send(data);
  return true;
}
function kick(id) { const g = host?.guests.get(id); if (g) { try { g.ws.send(JSON.stringify({ t: 'bye', why: 'kick' })); } catch {} g.ws.close(4003, 'removido'); } return true; }
async function stop() {
  if (!host) return true;
  const h = host; host = null;
  for (const g of h.guests.values()) { try { g.ws.send(JSON.stringify({ t: 'bye', why: 'stop' })); g.ws.close(1000); } catch {} }
  try { h.tunnel?.kill(); } catch {}
  await new Promise((res) => h.wss.close(() => res()));
  return true;
}

/* ---------- túnel do Cloudflare (pela internet, grátis, sem conta) ---------- */
function cloudflaredPath() { return path.join(binDir, process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared'); }
function cloudflaredUrl() {
  const arch = process.arch === 'arm64' ? 'arm64' : 'amd64';
  if (process.platform === 'win32') return `https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-${arch}.exe`;
  if (process.platform === 'darwin') return null;
  return `https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-${arch}`;
}
async function ensureCloudflared(onProgress) {
  const file = cloudflaredPath();
  if (fs.existsSync(file) && fs.statSync(file).size > 1024 * 1024) return file;
  const url = cloudflaredUrl();
  if (!url) throw new Error('NEX_LIVE_NO_TUNNEL');
  const { net } = require('electron');
  const res = await net.fetch(url, { redirect: 'follow' });
  if (!res.ok || !res.body) throw new Error('NEX_LIVE_DOWNLOAD:' + res.status);
  const total = +res.headers.get('content-length') || 0;
  fs.mkdirSync(binDir, { recursive: true });
  const tmp = file + '.baixando';
  const out = fs.createWriteStream(tmp);
  let got = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    got += value.length; out.write(Buffer.from(value));
    if (total) onProgress?.(Math.round((got / total) * 100));
  }
  await new Promise((r) => out.end(r));
  fs.renameSync(tmp, file);
  if (process.platform !== 'win32') fs.chmodSync(file, 0o755);
  return file;
}
async function tunnel(onProgress) {
  if (!host) throw new Error('NEX_LIVE_OFF');
  if (host.tunnelUrl) return info();
  const bin = await ensureCloudflared(onProgress);
  const child = spawn(bin, ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${host.port}`], { windowsHide: true });
  host.tunnel = child;
  const url = await new Promise((resolve, reject) => {
    let buf = '';
    const timer = setTimeout(() => reject(new Error('NEX_LIVE_TUNNEL_TIMEOUT')), 45000);
    const onData = (d) => { buf += String(d); const m = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(buf); if (m) { clearTimeout(timer); resolve(m[0]); } };
    child.stdout.on('data', onData); child.stderr.on('data', onData);
    child.on('exit', (code) => { clearTimeout(timer); reject(new Error('NEX_LIVE_TUNNEL_EXIT:' + code + ' ' + buf.slice(-300))); });
  });
  if (!host) { child.kill(); throw new Error('NEX_LIVE_OFF'); }
  host.tunnelUrl = url;
  child.on('exit', () => { if (host?.tunnel === child) { host.tunnel = null; host.tunnelUrl = null; send('live:event', { kind: 'tunnel-down' }); } });
  return info();
}

/* ---------- convidado ---------- */
function parseLink(link) {
  const s = String(link || '').trim();
  const u = new URL(/^wss?:\/\//.test(s) ? s : 'ws://' + s);
  if (!u.searchParams.get('k')) throw new Error('NEX_LIVE_LINK');
  return u.toString();
}
function join(link, name) {
  if (guest) leave();
  const url = parseLink(link);
  const WebSocket = require('ws');
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url, { handshakeTimeout: 10000, maxPayload: 32 * 1024 * 1024 });
    let opened = false;
    ws.on('open', () => { opened = true; guest = { ws, url }; ws.send(JSON.stringify({ t: 'join', name: String(name || 'Convidado').slice(0, 40) })); resolve(true); });
    ws.on('message', (data) => { let msg; try { msg = JSON.parse(String(data)); } catch { return; } send('live:msg', { from: 'host', msg }); });
    ws.on('close', (code) => { if (guest?.ws === ws) guest = null; if (opened) send('live:event', { kind: 'host-gone', code }); else reject(new Error(code === 4001 ? 'NEX_LIVE_KEY' : 'NEX_LIVE_CONNECT')); });
    ws.on('error', (err) => { if (!opened) reject(new Error(/ECONNREFUSED|ENOTFOUND|ETIMEDOUT|EHOSTUNREACH|timed out/i.test(err.message) ? 'NEX_LIVE_CONNECT' : err.message)); });
  });
}
function guestSend(msg) { if (guest?.ws.readyState === 1) { guest.ws.send(JSON.stringify(msg)); return true; } return false; }
function leave() { if (guest) { const g = guest; guest = null; try { g.ws.close(1000); } catch {} } return true; }

module.exports = { init, start, stop, info, hostSend, kick, tunnel, join, guestSend, leave, parseLink, lanAddresses };
