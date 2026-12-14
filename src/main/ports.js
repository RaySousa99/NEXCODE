const { execFile } = require('child_process');
const { promisify } = require('util');
const runFile = promisify(execFile);

function endpoint(value) {
  const match = String(value).match(/^(.*):(\d+)$/);
  if (!match) return null;
  return { host: match[1].replace(/^\[|\]$/g, '') || '0.0.0.0', port: Number(match[2]) };
}

function parseWindowsNetstat(text) {
  const ports = new Map();
  for (const line of String(text).split(/\r?\n/)) {
    // O nome do estado muda com o idioma do Windows (LISTENING, ESCUTANDO, ABHÖREN, À L'ÉCOUTE...).
    // Um socket TCP "ouvindo" é o único com endereço remoto 0.0.0.0:0 ou [::]:0, então isso vale para qualquer idioma.
    const match = line.match(/^\s*TCP\s+(\S+)\s+(\S+)\s+(.+?)\s+(\d+)\s*$/i);
    if (!match) continue;
    const listening = /LISTEN|ESCUTA|ESCUCHA|ABH.REN|COUTE/i.test(match[3])
      || (/^(0\.0\.0\.0|\[::\]|\*):0$/.test(match[2]) && !/ESTAB|WAIT|ESPERA|CLOS|FECH|CERR|SYN|FIN|LAST/i.test(match[3]));
    if (!listening) continue;
    match[2] = match[4];
    const local = endpoint(match[1]);
    if (!local || local.port < 1 || local.port > 65535) continue;
    ports.set(`${local.host}:${local.port}:${match[2]}`, { ...local, protocol: 'TCP', pid: Number(match[2]), process: '' });
  }
  return [...ports.values()];
}

function parseWindowsTasklist(text) {
  const processes = new Map();
  for (const line of String(text).split(/\r?\n/)) {
    const match = line.match(/^"((?:[^"]|"")*)","(\d+)"/);
    if (match) processes.set(Number(match[2]), match[1].replace(/""/g, '"'));
  }
  return processes;
}

function parseUnixNetstat(text) {
  const ports = new Map();
  for (const line of String(text).split(/\r?\n/)) {
    const match = line.match(/^\s*tcp6?\s+\S+\s+\S+\s+(\S+)\s+\S+\s+LISTEN(?:\s+(\d+)\S*)?/i);
    if (!match) continue;
    const local = endpoint(match[1]);
    if (!local || local.port < 1 || local.port > 65535) continue;
    const pid = Number(match[2]) || 0;
    ports.set(`${local.host}:${local.port}:${pid}`, { ...local, protocol: 'TCP', pid, process: '' });
  }
  return [...ports.values()];
}

function parseLsof(text) {
  const ports = new Map();
  for (const line of String(text).split(/\r?\n/).slice(1)) {
    const match = line.match(/^(\S+)\s+(\d+)\s+\S+\s+\S+\s+\S+\s+\S+\s+\S+\s+TCP\s+(.+?)\s+\(LISTEN\)\s*$/i);
    if (!match) continue;
    const local = endpoint(match[3]);
    if (!local || local.port < 1 || local.port > 65535) continue;
    ports.set(`${local.host}:${local.port}:${match[2]}`, { ...local, protocol: 'TCP', pid: Number(match[2]), process: match[1] });
  }
  return [...ports.values()];
}

function parseSs(text) {
  const ports = new Map();
  for (const line of String(text).split(/\r?\n/)) {
    const match = line.match(/^\s*LISTEN\s+\S+\s+\S+\s+(\S+)\s+\S+(?:\s+users:\(\("([^"]+)",pid=(\d+),)?/i);
    if (!match) continue;
    const local = endpoint(match[1]);
    if (!local || local.port < 1 || local.port > 65535) continue;
    const pid = Number(match[3]) || 0;
    ports.set(`${local.host}:${local.port}:${pid}`, { ...local, protocol: 'TCP', pid, process: match[2] || '' });
  }
  return [...ports.values()];
}

async function list(platform = process.platform) {
  if (platform === 'win32') {
    const { stdout } = await runFile('netstat', ['-ano'], { windowsHide: true, timeout: 8000, maxBuffer: 2 * 1024 * 1024 });
    const ports = parseWindowsNetstat(stdout);
    if (!ports.length) return ports;
    const { stdout: tasklist } = await runFile('tasklist', ['/FO', 'CSV', '/NH'], { windowsHide: true, timeout: 8000, maxBuffer: 2 * 1024 * 1024 });
    const processes = parseWindowsTasklist(tasklist);
    for (const item of ports) item.process = processes.get(item.pid) || '';
    return ports;
  }

  try {
    const { stdout } = await runFile('lsof', ['-nP', '-iTCP', '-sTCP:LISTEN'], { timeout: 8000, maxBuffer: 2 * 1024 * 1024 });
    return parseLsof(stdout);
  } catch (lsofError) {
    try {
      const { stdout } = await runFile('ss', ['-lntp'], { timeout: 8000, maxBuffer: 2 * 1024 * 1024 });
      return parseSs(stdout);
    } catch (ssError) {
      throw new Error(`Não foi possível consultar portas em escuta (lsof: ${lsofError.message}; ss: ${ssError.message}).`);
    }
  }
}

module.exports = { list, parseWindowsNetstat, parseWindowsTasklist, parseUnixNetstat, parseLsof, parseSs };
