/* NEXCODE — registro de erros e "Ajuda > Relatar problema".
   O relatório junta versão, sistema, erros recentes e o registro de atualizações num arquivo de texto.
   Não entra: chaves de API, conteúdo de arquivos do usuário, nem histórico de conversa da IA. */
const { app } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');

const MAX = 400 * 1024;
const logFile = () => path.join(app.getPath('userData'), 'errors.log');

function logError(where, err) {
  try {
    const msg = err?.stack || err?.message || String(err);
    const line = `${new Date().toISOString()} [${where}] ${String(msg).replace(/\r/g, '').slice(0, 4000)}\n`;
    const f = logFile();
    try { if (fs.statSync(f).size > MAX) fs.writeFileSync(f, fs.readFileSync(f, 'utf8').slice(-MAX / 2)); } catch {}
    fs.appendFileSync(f, line);
  } catch {}
}
const tail = (file, lines) => { try { return fs.readFileSync(file, 'utf8').split('\n').slice(-lines).join('\n').trim(); } catch { return '(vazio)'; } };
/* tira do texto qualquer coisa que pareça chave, token ou senha */
function scrub(text) {
  return String(text)
    .replace(/\b(sk-[A-Za-z0-9_-]{12,}|sk-ant-[A-Za-z0-9_-]{12,}|AIza[0-9A-Za-z_-]{20,}|gsk_[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)\b/g, '[chave removida]')
    .replace(/((?:api[_-]?key|token|secret|password|senha)\s*[=:]\s*)\S+/gi, '$1[removido]')
    .replace(new RegExp(os.homedir().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '~');
}
function settingsSummary(store) {
  const s = store?.settings || {};
  const keep = ['lang', 'theme', 'fontFamily', 'fontSize', 'tabSize', 'shell', 'browser', 'autoSave', 'formatOnSave', 'inlineSuggest', 'termSuggest', 'aiProvider', 'iconTheme'];
  return keep.filter((k) => s[k] !== undefined).map((k) => `${k}: ${JSON.stringify(s[k])}`).join('\n') || '(padrão)';
}
async function build({ store, extra = {} }) {
  const ud = app.getPath('userData');
  const mem = (n) => `${Math.round(n / 1024 / 1024 / 1024 * 10) / 10} GB`;
  const lines = [
    `Relatório do NEXCODE — ${new Date().toLocaleString('pt-BR')}`,
    '',
    '== Versão e sistema ==',
    `NEXCODE ${app.getVersion()} (${app.isPackaged ? 'instalado' : 'desenvolvimento'})`,
    `Electron ${process.versions.electron} · Chromium ${process.versions.chrome} · Node ${process.versions.node}`,
    `${os.type()} ${os.release()} · ${process.arch} · ${os.cpus()?.[0]?.model || ''} · ${os.cpus()?.length || 0} núcleos`,
    `Memória: ${mem(os.freemem())} livres de ${mem(os.totalmem())} · idioma do sistema: ${app.getLocale()}`,
    '',
    '== Projeto aberto ==',
    extra.project ? `Linguagens: ${(extra.project.linguagens || []).join(', ') || '—'} · Extensões: ${(extra.project.extensoes || []).join(', ') || '—'} · ${extra.project.files || 0} arquivos` : '(nenhum)',
    '',
    '== Configurações ==',
    settingsSummary(store),
    '',
    '== Extensões do VS Code instaladas ==',
    (() => { try { return fs.readdirSync(path.join(ud, 'extensions')).join(', ') || '(nenhuma)'; } catch { return '(nenhuma)'; } })(),
    '',
    '== O que aconteceu (escrito por você) ==',
    extra.note || '(não informado)',
    '',
    '== Erros recentes ==',
    tail(logFile(), 120),
    '',
    '== Erros da janela nesta sessão ==',
    (extra.rendererErrors || []).join('\n') || '(nenhum)',
    '',
    '== Atualizações ==',
    tail(path.join(ud, 'updates.log'), 40)
  ];
  const text = scrub(lines.join('\n'));
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-');
  let dir = app.getPath('desktop');
  try { fs.accessSync(dir, fs.constants.W_OK); } catch { dir = app.getPath('downloads'); }
  const file = path.join(dir, `NEXCODE-relatorio-${stamp}.txt`);
  fs.writeFileSync(file, text, 'utf8');
  return { file, text };
}
module.exports = { logError, build, scrub };
