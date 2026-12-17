const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const debuggerManager = require('../src/main/debugger.js');

function waitFor(events, predicate, timeout = 10000) {
  const found = events.find(predicate);
  if (found) return Promise.resolve(found);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out waiting for debugger event.')), timeout);
    const check = (event) => {
      if (!predicate(event)) return;
      clearTimeout(timer); resolve(event);
    };
    events.onEvent = check;
  });
}

test('starts a real Node Inspector session and resumes the target', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'nexcode-debug-'));
  const file = path.join(root, 'sample.js');
  await fs.writeFile(file, "const value = 21;\nconsole.log('debug-session-ok', value);\n", 'utf8');
  const events = [];
  let sessionId;
  const emit = (_channel, id, event) => {
    events.push(event);
    events.onEvent?.(event);
  };
  try {
    const session = await debuggerManager.start({ root, file, breakpoints: [{ file, lines: [2] }] }, emit);
    sessionId = session.id;
    // a pausa automática do início ("Break on start") é pulada: para direto no ponto de parada
    await waitFor(events, (event) => event.type === 'paused' && event.file === 'sample.js' && event.line === 2);
    assert.ok(!events.some((event) => event.type === 'paused' && event.line === 1));
    assert.equal(await debuggerManager.evaluate(sessionId, 'value'), '21');
    await debuggerManager.control(sessionId, 'continue');
    await waitFor(events, (event) => event.type === 'output' && event.text.includes('debug-session-ok'));
    await waitFor(events, (event) => event.type === 'exit');
  } finally {
    if (sessionId) debuggerManager.stop(sessionId);
    await new Promise((resolve) => setTimeout(resolve, 300));
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('hides the inspector banner but keeps program errors', () => {
  const { cleanInspectorOutput } = require('../src/main/debugger.js');
  const text = 'Debugger listening on ws://127.0.0.1:9229/abc\nFor help, see: https://nodejs.org/en/docs/inspector\nDebugger attached.\nErro real\nWaiting for the debugger to disconnect...\n';
  assert.equal(cleanInspectorOutput(text), 'Erro real\n');
});
