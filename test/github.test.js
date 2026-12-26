const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const github = require('../src/main/github');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexgh-'));
const fakeSafe = { isEncryptionAvailable: () => true, encryptString: (s) => Buffer.from('X' + s), decryptString: (b) => b.toString().slice(1) };
github.init(dir, fakeSafe);

test('aceita só tokens com formato do GitHub', () => {
  assert.strictEqual(github.cleanToken('  ghp_' + 'a'.repeat(36) + ' '), 'ghp_' + 'a'.repeat(36));
  assert.strictEqual(github.cleanToken('Bearer github_pat_' + 'B1_'.repeat(10)), 'github_pat_' + 'B1_'.repeat(10));
  assert.throws(() => github.cleanToken('minha senha'), /NEX_GH_TOKEN_FORMAT/);
  assert.throws(() => github.cleanToken(''), /NEX_GH_TOKEN_FORMAT/);
});

test('token salvo criptografado e enviado ao git só para github.com', async () => {
  const tok = 'ghp_' + 'c'.repeat(36);
  fs.writeFileSync(path.join(dir, 'github-conta.json'), JSON.stringify({ token: 'enc:' + fakeSafe.encryptString(tok).toString('base64') }));
  assert.ok(!fs.readFileSync(path.join(dir, 'github-conta.json'), 'utf8').includes(tok), 'não fica em texto puro');
  assert.deepStrictEqual(await github.token(), { token: tok, source: 'token' });
  assert.deepStrictEqual(await github.gitEnv('https://gitlab.com/a/b.git'), {});
  assert.deepStrictEqual(await github.gitEnv('git@github.com:a/b.git'), {});
  const env = await github.gitEnv('https://github.com/a/b.git');
  // o próprio git lê a configuração e manda o cabeçalho só para github.com
  const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_CONFIG_(COUNT|KEY_|VALUE_)/.test(k)));
  const base = { ...clean, ...Object.fromEntries(Object.entries(env).map(([k, v]) => [k.replace(/_(\d+)$/, (_, n) => '_' + (n - (Number(process.env.GIT_CONFIG_COUNT) || 0))), v])), GIT_CONFIG_COUNT: '2' };
  const header = execFileSync('git', ['config', '--get-urlmatch', 'http.extraheader', 'https://github.com/a/b.git'], { env: base, encoding: 'utf8' }).trim();
  assert.strictEqual(header, 'AUTHORIZATION: basic ' + Buffer.from('x-access-token:' + tok).toString('base64'));
  let other = '';
  try { other = execFileSync('git', ['config', '--get-urlmatch', 'http.extraheader', 'https://example.com/a.git'], { env: base, encoding: 'utf8' }).trim(); } catch {}
  assert.strictEqual(other, '');
});

test('sair apaga o token e não volta a usar o gh sozinho', async () => {
  github.logout();
  const st = JSON.parse(fs.readFileSync(path.join(dir, 'github-conta.json'), 'utf8'));
  assert.strictEqual(st.token, undefined);
  assert.strictEqual(st.ignoreGh, true);
  assert.deepStrictEqual(await github.token(), { token: '', source: '' });
});
