// Banco de dados: SQLite (node:sqlite, sem instalar nada), MySQL (mysql2) e PostgreSQL (pg)
const fs = require('fs');
const path = require('path');

let safeStorage = null, cfgFile = null;
const open = new Map();
let seq = 0;
const MAX_ROWS = 2000;

function init(userData, safe) { cfgFile = path.join(userData, 'db-conexoes.json'); safeStorage = safe; }

/* ---------- conexões salvas (senha criptografada no computador) ---------- */
function readCfg() { try { return JSON.parse(fs.readFileSync(cfgFile, 'utf8')); } catch { return { list: [] }; } }
function writeCfg(c) { fs.mkdirSync(path.dirname(cfgFile), { recursive: true }); fs.writeFileSync(cfgFile, JSON.stringify(c, null, 2)); }
const enc = (s) => (s && safeStorage?.isEncryptionAvailable() ? 'enc:' + safeStorage.encryptString(s).toString('base64') : s ? 'b64:' + Buffer.from(s).toString('base64') : '');
const dec = (s) => { if (!s) return ''; if (s.startsWith('enc:')) return safeStorage.decryptString(Buffer.from(s.slice(4), 'base64')); if (s.startsWith('b64:')) return Buffer.from(s.slice(4), 'base64').toString(); return ''; };
function list() { return readCfg().list.map(({ password, ...c }) => ({ ...c, hasPassword: !!password })); }
function save(c) {
  const cfg = readCfg();
  const id = c.id || 'c' + Date.now().toString(36);
  const old = cfg.list.find((x) => x.id === id);
  const item = { id, kind: c.kind, name: String(c.name || '').slice(0, 60), host: c.host || '', port: c.port ? +c.port : undefined, user: c.user || '', database: c.database || '', ssl: !!c.ssl, file: c.file || '', password: c.password !== undefined ? enc(c.password) : old?.password || '' };
  cfg.list = [...cfg.list.filter((x) => x.id !== id), item];
  writeCfg(cfg);
  return id;
}
function remove(id) { const cfg = readCfg(); cfg.list = cfg.list.filter((x) => x.id !== id); writeCfg(cfg); return true; }
function savedWithPassword(id) { const c = readCfg().list.find((x) => x.id === id); return c ? { ...c, password: dec(c.password) } : null; }

/* endereço tipo postgres://user:senha@host:5432/banco ou mysql://... (como no .env) */
function parseUrl(url) {
  const u = new URL(url);
  const kind = /^postgres(ql)?:$/.test(u.protocol) ? 'postgres' : /^mysql2?:$/.test(u.protocol) ? 'mysql' : null;
  if (!kind) throw new Error('NEX_DB_URL');
  return { kind, host: u.hostname, port: u.port ? +u.port : undefined, user: decodeURIComponent(u.username), password: decodeURIComponent(u.password), database: u.pathname.replace(/^\//, ''), ssl: /sslmode=(require|verify)/.test(u.search) || u.searchParams.get('ssl') === 'true' };
}

/* ---------- abrir e fechar ---------- */
async function connect(c) {
  if (c.savedId) c = { ...savedWithPassword(c.savedId), ...c, password: c.password ?? savedWithPassword(c.savedId)?.password };
  if (c.url) c = { ...parseUrl(c.url), name: c.name };
  let h;
  if (c.kind === 'sqlite') {
    const { DatabaseSync } = require('node:sqlite');
    if (!c.file || !fs.existsSync(c.file)) throw new Error('NEX_DB_NOFILE');
    h = { kind: 'sqlite', db: new DatabaseSync(c.file) };
  } else if (c.kind === 'mysql') {
    const mysql = require('mysql2/promise');
    const conn = await mysql.createConnection({ host: c.host || 'localhost', port: c.port || 3306, user: c.user, password: c.password, database: c.database || undefined, connectTimeout: 8000, dateStrings: true, supportBigNumbers: true, bigNumberStrings: true, ssl: c.ssl ? {} : undefined });
    h = { kind: 'mysql', conn };
  } else if (c.kind === 'postgres') {
    const { Client } = require('pg');
    const client = new Client({ host: c.host || 'localhost', port: c.port || 5432, user: c.user, password: c.password, database: c.database || undefined, connectionTimeoutMillis: 8000, query_timeout: 60000, ssl: c.ssl ? { rejectUnauthorized: false } : undefined });
    await client.connect();
    client.on('error', () => {});
    h = { kind: 'postgres', client };
  } else throw new Error('NEX_DB_KIND');
  const id = ++seq;
  open.set(id, h);
  return { id, kind: h.kind };
}
async function close(id) {
  const h = open.get(id); if (!h) return true;
  open.delete(id);
  try { if (h.kind === 'sqlite') h.db.close(); else if (h.kind === 'mysql') await h.conn.end(); else await h.client.end(); } catch {}
  return true;
}
async function closeAll() { for (const id of [...open.keys()]) await close(id); }
const H = (id) => { const h = open.get(id); if (!h) throw new Error('NEX_DB_CLOSED'); return h; };

/* ---------- utilidades de SQL ---------- */
const qi = (kind, name) => (kind === 'mysql' ? '`' + String(name).replace(/`/g, '``') + '`' : '"' + String(name).replace(/"/g, '""') + '"');
const qt = (kind, t) => (t.schema && kind === 'postgres' ? qi(kind, t.schema) + '.' : '') + qi(kind, t.name);
const ph = (kind, i) => (kind === 'postgres' ? '$' + i : '?');
function cell(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'bigint') return v.toString();
  if (v instanceof Date) return isNaN(v) ? String(v) : v.toISOString().replace('T', ' ').replace(/\.000Z$|Z$/, '');
  if (Buffer.isBuffer(v) || v instanceof Uint8Array) return { bin: v.length };
  if (typeof v === 'object') return JSON.stringify(v);
  return v;
}
async function raw(h, sql, params = []) {
  if (h.kind === 'sqlite') {
    const st = h.db.prepare(sql);
    if (st.columns ? st.columns().length : /^\s*(select|pragma|with|explain|values)\b/i.test(sql)) {
      const rows = st.all(...params);
      const columns = st.columns ? st.columns().map((c) => c.name) : Object.keys(rows[0] || {});
      return { columns, rows: rows.map((r) => columns.map((c) => cell(r[c]))), rowCount: rows.length };
    }
    const r = st.run(...params);
    return { columns: [], rows: [], rowCount: Number(r.changes), lastId: r.lastInsertRowid != null ? String(r.lastInsertRowid) : null };
  }
  if (h.kind === 'mysql') {
    const [res, fields] = await h.conn.query({ sql, values: params, rowsAsArray: true });
    if (Array.isArray(res)) return { columns: (fields || []).map((f) => f.name), rows: res.map((r) => r.map(cell)), rowCount: res.length };
    return { columns: [], rows: [], rowCount: res.affectedRows, lastId: res.insertId ? String(res.insertId) : null };
  }
  const r = await h.client.query({ text: sql, values: params, rowMode: 'array' });
  const res = Array.isArray(r) ? r[r.length - 1] : r;
  return { columns: (res.fields || []).map((f) => f.name), rows: (res.rows || []).map((row) => row.map(cell)), rowCount: res.rowCount ?? (res.rows || []).length, command: res.command };
}

/* ---------- leitura ---------- */
async function tables(id) {
  const h = H(id);
  if (h.kind === 'sqlite') return (await raw(h, "select name, type from sqlite_master where type in ('table','view') and name not like 'sqlite_%' order by name")).rows.map(([name, type]) => ({ name, view: type === 'view' }));
  if (h.kind === 'mysql') return (await raw(h, 'show full tables')).rows.map(([name, type]) => ({ name, view: /view/i.test(type) }));
  return (await raw(h, "select table_schema, table_name, table_type from information_schema.tables where table_schema not in ('pg_catalog','information_schema') order by table_schema = 'public' desc, table_schema, table_name")).rows.map(([schema, name, type]) => ({ schema, name, view: /view/i.test(type) }));
}
async function columns(id, t) {
  const h = H(id);
  if (h.kind === 'sqlite') return (await raw(h, `pragma table_info(${qi('sqlite', t.name)})`)).rows.map(([, name, type, notnull, , pk]) => ({ name, type: type || '', pk: !!pk, notnull: !!notnull }));
  if (h.kind === 'mysql') return (await raw(h, `show columns from ${qt('mysql', t)}`)).rows.map(([name, type, nul, key]) => ({ name, type, pk: key === 'PRI', notnull: nul === 'NO' }));
  const cols = (await raw(h, 'select column_name, data_type, is_nullable from information_schema.columns where table_schema = $1 and table_name = $2 order by ordinal_position', [t.schema || 'public', t.name])).rows;
  const pks = new Set((await raw(h, "select kcu.column_name from information_schema.table_constraints tc join information_schema.key_column_usage kcu on tc.constraint_name = kcu.constraint_name and tc.table_schema = kcu.table_schema where tc.constraint_type = 'PRIMARY KEY' and tc.table_schema = $1 and tc.table_name = $2", [t.schema || 'public', t.name])).rows.map((r) => r[0]));
  return cols.map(([name, type, nul]) => ({ name, type, pk: pks.has(name), notnull: nul === 'NO' }));
}
/* linhas de uma tabela, com ordem e página; no SQLite sem chave primária usa o rowid para poder editar */
async function rows(id, t, o = {}) {
  const h = H(id);
  const cols = await columns(id, t);
  const limit = Math.max(1, Math.min(+o.limit || 100, 1000)), offset = Math.max(0, +o.offset || 0);
  const useRowid = h.kind === 'sqlite' && !cols.some((c) => c.pk) && !t.view;
  const order = o.order && cols.some((c) => c.name === o.order) ? ` order by ${qi(h.kind, o.order)} ${o.dir === 'desc' ? 'desc' : 'asc'}` : '';
  const where = typeof o.where === 'string' && o.where.trim() ? ` where ${o.where}` : '';
  if (where && /;|--|\/\*/.test(o.where)) throw new Error('NEX_DB_WHERE');
  const sel = `select ${useRowid ? 'rowid as "__rowid", ' : ''}* from ${qt(h.kind, t)}${where}${order} limit ${limit} offset ${offset}`;
  const [data, count] = await Promise.all([raw(h, sel), raw(h, `select count(*) from ${qt(h.kind, t)}${where}`)]);
  return { columns: data.columns, rows: data.rows, total: Number(count.rows[0]?.[0] || 0), cols, rowid: useRowid, limit, offset };
}
async function query(id, sql) {
  const h = H(id);
  const text = String(sql || '').trim();
  if (!text) throw new Error('NEX_DB_EMPTY');
  const t0 = Date.now();
  let r;
  if (h.kind === 'sqlite' && /;\s*\S/.test(text.replace(/'(?:[^']|'')*'|"(?:[^"]|"")*"/g, ''))) {
    // vários comandos no SQLite: roda todos e mostra o resultado do último
    const parts = text.split(/;\s*(?=(?:[^']*'[^']*')*[^']*$)/).map((s) => s.trim()).filter(Boolean);
    for (const p of parts) r = await raw(h, p);
  } else r = await raw(h, text);
  const truncated = r.rows.length > MAX_ROWS;
  return { ...r, rows: r.rows.slice(0, MAX_ROWS), truncated, ms: Date.now() - t0 };
}

/* ---------- edição (só com chave primária ou rowid) ---------- */
function keyWhere(kind, key, start) {
  const ks = Object.entries(key || {});
  if (!ks.length) throw new Error('NEX_DB_NOPK');
  return { sql: ks.map(([k], i) => `${k === '__rowid' ? 'rowid' : qi(kind, k)} = ${ph(kind, start + i)}`).join(' and '), params: ks.map(([, v]) => v) };
}
async function update(id, t, key, changes) {
  const h = H(id), cs = Object.entries(changes || {});
  if (!cs.length) return { rowCount: 0 };
  const set = cs.map(([k], i) => `${qi(h.kind, k)} = ${ph(h.kind, i + 1)}`).join(', ');
  const w = keyWhere(h.kind, key, cs.length + 1);
  return raw(h, `update ${qt(h.kind, t)} set ${set} where ${w.sql}`, [...cs.map(([, v]) => v), ...w.params]);
}
async function insert(id, t, values) {
  const h = H(id), cs = Object.entries(values || {}).filter(([, v]) => v !== undefined && v !== '');
  if (!cs.length) return raw(h, h.kind === 'mysql' ? `insert into ${qt(h.kind, t)} () values ()` : `insert into ${qt(h.kind, t)} default values`);
  return raw(h, `insert into ${qt(h.kind, t)} (${cs.map(([k]) => qi(h.kind, k)).join(', ')}) values (${cs.map((_, i) => ph(h.kind, i + 1)).join(', ')})`, cs.map(([, v]) => v));
}
async function del(id, t, key) {
  const h = H(id), w = keyWhere(h.kind, key, 1);
  return raw(h, `delete from ${qt(h.kind, t)} where ${w.sql}`, w.params);
}

module.exports = { init, list, save, remove, parseUrl, connect, close, closeAll, tables, columns, rows, query, update, insert, del, _qi: qi };
