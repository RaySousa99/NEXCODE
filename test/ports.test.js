const test = require('node:test');
const assert = require('node:assert/strict');
const { parseWindowsNetstat, parseWindowsTasklist, parseUnixNetstat, parseLsof, parseSs } = require('../src/main/ports.js');

test('parses Windows listening TCP sockets and de-duplicates rows', () => {
  const ports = parseWindowsNetstat([
    '  TCP    127.0.0.1:3000    0.0.0.0:0    LISTENING    42',
    '  TCP    [::1]:3000        [::]:0       LISTENING    42',
    '  TCP    127.0.0.1:3001    0.0.0.0:0    ESTABLISHED  42'
  ].join('\r\n'));

  assert.deepEqual(ports.map(({ host, port, pid }) => [host, port, pid]), [['127.0.0.1', 3000, 42], ['::1', 3000, 42]]);
  const processes = parseWindowsTasklist('"node.exe","42","Console","1","12,000 K"\r\n"other.exe","7","Console","1","8,000 K"');
  assert.equal(processes.get(42), 'node.exe');
});

test('parses Unix netstat, lsof, and ss listener formats', () => {
  assert.deepEqual(parseUnixNetstat('tcp 0 0 127.0.0.1:8080 0.0.0.0:* LISTEN 1234/node').map((item) => [item.host, item.port, item.pid]), [['127.0.0.1', 8080, 1234]]);
  assert.deepEqual(parseLsof('COMMAND PID USER FD TYPE DEVICE SIZE/OFF NODE NAME\nnode 123 ray 19u IPv4 0x0 0t0 TCP 127.0.0.1:9000 (LISTEN)').map((item) => [item.host, item.port, item.pid, item.process]), [['127.0.0.1', 9000, 123, 'node']]);
  assert.deepEqual(parseSs('State Recv-Q Send-Q Local Address:Port Peer Address:Port Process\nLISTEN 0 511 127.0.0.1:5173 0.0.0.0:* users:(("node",pid=99,fd=20))').map((item) => [item.host, item.port, item.pid, item.process]), [['127.0.0.1', 5173, 99, 'node']]);
});

test('parses listening sockets from Windows in other languages', () => {
  const ports = parseWindowsNetstat([
    '  Proto  Endereço local          Endereço externo       Estado         PID',
    '  TCP    0.0.0.0:5173           0.0.0.0:0              ESCUTANDO      812',
    '  TCP    [::]:8000              [::]:0                 ABHÖREN        99',
    '  TCP    127.0.0.1:5173         127.0.0.1:52000        ESTABELECIDA   812'
  ].join('\r\n'));
  assert.deepEqual(ports.map((p) => [p.host, p.port, p.pid]), [['0.0.0.0', 5173, 812], ['::', 8000, 99]]);
});
