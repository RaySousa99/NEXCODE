const test = require('node:test');
const assert = require('node:assert/strict');
const { consumeSSE } = require('../src/main/ai.js');
const N = require('../src/renderer/ai.js');

test('lê o streaming da API mesmo com eventos partidos entre pedaços', async () => {
  const stream = [
    'event: message_start\ndata: {"type":"message_start","message":{"usage":{"input_tokens":25}}}\n\n',
    'event: ping\ndata: {"type": "ping"}\n\nevent: content_block_start\ndata: {"type":"content_block_start","index":0,"content_block":{"type":"tool_use","id":"t1","name":"read_file","input":{}}}\n\nevent: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"input_json_delta","partial_json":"{\\"path\\":"}}\n\nevent: content_bl',
    'ock_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"input_json_delta","partial_json":" \\"app.js\\"}"}}\r\n\r\n',
    'event: message_delta\ndata: {"type":"message_delta","delta":{"stop_reason":"tool_use"},"usage":{"output_tokens":9}}\n\n'
  ];
  async function* gen() { for (const s of stream) yield Buffer.from(s); }
  const events = [];
  await consumeSSE(gen(), (e) => events.push(e));
  assert.deepEqual(events.map((e) => e.type), ['message_start', 'content_block_start', 'content_block_delta', 'content_block_delta', 'message_delta']);
  assert.equal(events.filter((e) => e.delta?.partial_json).map((e) => e.delta.partial_json).join(''), '{"path": "app.js"}');
  async function* err() { yield 'event: error\ndata: {"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}\n\n'; }
  await assert.rejects(consumeSSE(err(), () => {}), /NEXIA_OVERLOADED/);
});

test('markdown seguro: escapa HTML e formata código, listas e negrito', () => {
  const html = N.markdown('Olá **mundo** <script>x</script>\n\n- um\n- `dois`\n\n```js\nconst a = "<b>";\n```');
  assert.match(html, /<strong>mundo<\/strong> &lt;script&gt;/);
  assert.match(html, /<ul><li>um<\/li><li><code>dois<\/code><\/li><\/ul>/);
  assert.match(html, /<div class="ai-code">[\s\S]*<span>js<\/span>[\s\S]*const a = &quot;&lt;b&gt;&quot;;/);
  assert.doesNotMatch(html, /<script>/);
});

test('troca de trecho exato e diferença por linhas', () => {
  assert.equal(N.replaceOnce('a\r\nb\r\nc', 'b', 'B').text, 'a\nB\nc');
  assert.equal(N.replaceOnce('x x', 'x', 'y').error, 'ambiguous');
  assert.equal(N.replaceOnce('abc', 'z', 'y').error, 'not_found');
  const d = N.lineDiff('1\n2\n3\n4\n5\n6', '1\n2\n3\nquatro\n5\n6');
  assert.equal(d.added, 1); assert.equal(d.removed, 1);
  assert.deepEqual(d.ops.filter((o) => o.t !== ' ').map((o) => o.t + o.s), ['-4', '+quatro']);
  assert.deepEqual(N.TOOLS.map((t) => t.name), ['list_files', 'read_file', 'search', 'get_problems', 'edit_file', 'write_file', 'run_command']);
});
