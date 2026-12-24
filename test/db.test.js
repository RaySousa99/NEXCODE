const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

let sqlite = null;
try { sqlite = require('node:sqlite'); } catch {}
const db = require('../src/main/db.js');

test('lê endereços de banco do .env', () => {
  assert.deepStrictEqual(db.parseUrl('postgres://ana:se%40nha@db.exemplo.com:6543/loja?sslmode=require'), { kind: 'postgres', host: 'db.exemplo.com', port: 6543, user: 'ana', password: 'se@nha', database: 'loja', ssl: true });
  assert.strictEqual(db.parseUrl('mysql://root:x@localhost/app').kind, 'mysql');
  assert.throws(() => db.parseUrl('redis://localhost'), /NEX_DB_URL/);
  assert.strictEqual(db._qi('mysql', 'a`b'), '`a``b`');
  assert.strictEqual(db._qi('postgres', 'a"b'), '"a""b"');
});

test('SQLite: tabelas, colunas, páginas, SQL e edição por chave ou rowid', { skip: !sqlite }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexdb-'));
  const file = path.join(dir, 'loja.db');
  const d = new sqlite.DatabaseSync(file);
  d.exec("create table produto (id integer primary key, nome text not null, preco real); create table log (msg text); create view caros as select * from produto where preco > 10;");
  d.exec("insert into produto (nome, preco) values ('Bolo', 12.5), ('Brigadeiro', 2.5), ('Torta', 45); insert into log values ('a'), ('b');");
  d.close();
  db.init(dir, null);
  const { id } = await db.connect({ kind: 'sqlite', file });
  assert.deepStrictEqual((await db.tables(id)).map((t) => t.name + (t.view ? ' (view)' : '')), ['caros (view)', 'log', 'produto']);
  const cols = await db.columns(id, { name: 'produto' });
  assert.deepStrictEqual(cols.map((c) => [c.name, c.pk]), [['id', true], ['nome', false], ['preco', false]]);
  const r = await db.rows(id, { name: 'produto' }, { order: 'preco', dir: 'desc', limit: 2 });
  assert.strictEqual(r.total, 3); assert.deepStrictEqual(r.rows.map((x) => x[1]), ['Torta', 'Bolo']);
  await db.update(id, { name: 'produto' }, { id: 2 }, { preco: 3 });
  assert.deepStrictEqual((await db.query(id, 'select preco from produto where id = 2')).rows, [[3]]);
  await db.insert(id, { name: 'produto' }, { nome: 'Coxinha', preco: 6 });
  await db.del(id, { name: 'produto' }, { id: 1 });
  assert.strictEqual((await db.query(id, 'select count(*) from produto')).rows[0][0], 3);
  // tabela sem chave primária: edita pelo rowid
  const l = await db.rows(id, { name: 'log' });
  assert.strictEqual(l.rowid, true); assert.strictEqual(l.columns[0], '__rowid');
  await db.update(id, { name: 'log' }, { __rowid: l.rows[0][0] }, { msg: 'editado' });
  assert.strictEqual((await db.query(id, "select msg from log where msg = 'editado'")).rowCount, 1);
  // vários comandos de uma vez e filtro
  const m = await db.query(id, "update log set msg = 'x;y' where msg = 'b'; select msg from log order by rowid");
  assert.deepStrictEqual(m.rows, [['editado'], ['x;y']]);
  assert.strictEqual((await db.rows(id, { name: 'produto' }, { where: "nome like 'T%'" })).total, 1);
  await assert.rejects(db.rows(id, { name: 'produto' }, { where: '1=1; drop table produto' }), /NEX_DB_WHERE/);
  await db.close(id);
});
