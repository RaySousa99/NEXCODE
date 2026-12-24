const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../src/renderer/run-plan.js');
const RUN = new Set(['py', 'js', 'ts', 'go', 'rs', 'cs', 'dart', 'php', 'cpp', 'java']);
async function plan(files, active, extra = {}) {
  const map = Object.fromEntries(files.map((f) => (Array.isArray(f) ? f : [f, ''])));
  return R.analyze({ files: Object.keys(map).map((p) => ({ p })), read: async (p) => map[p] ?? null, venv: false, win: false, activeRel: active, activeText: active ? map[active] : '', runnable: (e) => RUN.has(e) || e === 'html', fileCmd: (r) => `run ${r}`, ...extra });
}
const chosen = (pl) => pl.targets.find((t) => t.id === pl.pick.id) || pl.pick;

test('Vite/React: qualquer arquivo do site roda npm run dev e espera o endereço', async () => {
  const pl = await plan([['package.json', JSON.stringify({ scripts: { dev: 'vite', build: 'vite build' }, devDependencies: { vite: '6' } })], 'index.html', 'src/main.jsx', 'src/App.css'], 'src/App.css');
  const t = chosen(pl);
  assert.equal(t.cmd, 'npm run dev'); assert.equal(t.open, 'detect');
  assert.ok(!pl.targets.some((x) => x.id === 'site'), 'não abre o index.html cru num projeto Vite');
});
test('Node sem node_modules instala antes; pnpm e yarn são respeitados', async () => {
  const pl = await plan([['package.json', JSON.stringify({ scripts: { start: 'node server.js' }, dependencies: { express: '5' } })], 'pnpm-lock.yaml', 'server.js'], 'server.js', { hasNodeModules: false });
  assert.equal(chosen(pl).cmd, 'pnpm install && pnpm start');
});
test('Python: editar um módulo roda o principal; script com __main__ roda sozinho', async () => {
  const files = [['main.py', 'from utils import f\nf()\n'], ['utils.py', 'def f():\n  pass\n'], ['tools/limpar.py', 'if __name__ == "__main__":\n  print(1)\n']];
  assert.equal(chosen(await plan(files, 'utils.py')).detail, 'python main.py');
  assert.equal((await plan(files, 'tools/limpar.py')).pick.id, 'file');
});
test('Flask, FastAPI e Streamlit viram os comandos certos (com a .venv)', async () => {
  const fa = await plan([['main.py', 'from fastapi import FastAPI\napi = FastAPI()\n']], 'main.py', { venv: true });
  assert.equal(chosen(fa).cmd, '.venv/bin/python -m uvicorn main:api --reload');
  const fl = await plan([['app.py', 'from flask import Flask\napp = Flask(__name__)\n']], 'app.py');
  assert.equal(chosen(fl).cmd, 'python -m flask --app app run --debug');
  const st = await plan([['app.py', 'import streamlit as st\nst.write(1)\n']], 'app.py');
  assert.equal(chosen(st).detail, 'streamlit run app.py');
});
test('Django, site estático, Go, Rust, Flutter e arquivo solto', async () => {
  assert.equal(chosen(await plan(['manage.py', 'loja/views.py', 'templates/a.html'], 'templates/a.html')).kind, 'django');
  const site = await plan(['index.html', 'sobre.html', 'style.css', 'app.js'], 'style.css');
  assert.equal(chosen(site).kind, 'site'); assert.equal(chosen(site).page, 'index.html');
  assert.equal(chosen(await plan(['index.html', 'sobre.html'], 'sobre.html')).page, 'sobre.html');
  assert.equal(chosen(await plan(['go.mod', 'main.go', 'util.go'], 'util.go')).cmd, 'go run .');
  assert.equal(chosen(await plan(['Cargo.toml', 'src/main.rs', 'src/lib.rs'], 'src/lib.rs')).cmd, 'cargo run');
  assert.equal(chosen(await plan(['pubspec.yaml', 'lib/main.dart'], 'lib/main.dart')).cmd, 'flutter run');
  assert.equal((await plan(['notas.txt', 'calc.py'], 'calc.py')).pick.id, 'file');
  // arquivo de outra linguagem dentro de um projeto Node: roda o próprio arquivo
  assert.equal((await plan([['package.json', '{"scripts":{"dev":"vite"}}'], 'scripts/backup.py'], 'scripts/backup.py')).pick.id, 'file');
  // README aberto: roda o projeto
  assert.equal(chosen(await plan(['go.mod', 'main.go', 'README.md'], 'README.md')).cmd, 'go run .');
});
test('Escolha salva no projeto vale; endereço do servidor é achado no terminal', async () => {
  const files = [['package.json', '{"scripts":{"dev":"vite","api":"node api.js"}}'], 'src/a.js'];
  assert.equal((await plan(files, 'src/a.js', { saved: { id: 'npm:api' } })).pick.id, 'npm:api');
  assert.equal((await plan(files, 'src/a.js', { saved: { cmd: 'make' } })).pick.id, 'custom');
  assert.equal(R.findUrl('\x1b[32m  ➜  Local:   \x1b[1mhttp://localhost:\x1b[22m5173/\x1b[39m'), 'http://localhost:5173/');
  assert.equal(R.findUrl('Local: http://localhost:5173/'), 'http://localhost:5173/');
  assert.equal(R.findUrl('INFO: Uvicorn running on http://127.0.0.1:8000 (Press CTRL+C)'), 'http://127.0.0.1:8000');
  assert.equal(R.findUrl(' * Running on http://0.0.0.0:5000'), 'http://localhost:5000');
});
