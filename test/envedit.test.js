const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../src/renderer/envedit.js');
const src = '# Banco\nDATABASE_URL=postgres://u:p@h/db\n\nDEBUG=true # liga o modo debug\nNOME="Loja da Ana"\nexport API_KEY=\'abc123\'\nDEBUG=false\n';
test('.env: lê variáveis com aspas, comentários e export', () => {
  const e = E.parse(src).filter((x) => x.kind === 'var');
  assert.deepEqual(e.map((x) => [x.key, x.value]), [['DATABASE_URL', 'postgres://u:p@h/db'], ['DEBUG', 'true'], ['NOME', 'Loja da Ana'], ['API_KEY', 'abc123'], ['DEBUG', 'false']]);
  assert.equal(E.isSecret('API_KEY'), true); assert.equal(E.isSecret('DATABASE_URL'), true); assert.equal(E.isSecret('NOME'), false);
});
test('.env: salvar sem mexer no que não mudou; aspas quando precisa', () => {
  const entries = E.parse(src);
  assert.equal(E.serialize(entries), src);
  const nome = entries.find((x) => x.key === 'NOME'); nome.value = 'Loja "Nova"'; nome.changed = true;
  const dbg = entries.find((x) => x.key === 'DEBUG'); dbg.value = 'no ar'; dbg.changed = true;
  const out = E.serialize(entries).split('\n');
  assert.equal(out[4], 'NOME="Loja \\"Nova\\""'); assert.equal(out[3], 'DEBUG="no ar"'); assert.equal(out[0], '# Banco');
  assert.equal(E.parse(out.join('\n')).find((x) => x.key === 'NOME').value, 'Loja "Nova"');
});
test('.env: avisos de repetida, nome inválido e o que falta do .env.example', () => {
  const r = E.check(E.parse(src + 'MINHA CHAVE=1\n'), 'DATABASE_URL=\nSTRIPE_KEY=\nNOME=\n');
  assert.deepEqual(r.dup, ['DEBUG']); assert.deepEqual(r.bad, ['MINHA CHAVE']); assert.deepEqual(r.missing, ['STRIPE_KEY']);
});
