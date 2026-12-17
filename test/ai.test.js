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

test('outras IAs: converte o pedido do formato do Claude para o da OpenAI', () => {
  const { toOpenAI } = require('../src/main/ai.js');
  const req = toOpenAI({
    model: 'gpt-x', system: [{ type: 'text', text: 'Você é a NEX IA', cache_control: { type: 'ephemeral' } }],
    tools: [{ name: 'read_file', description: 'lê', input_schema: { type: 'object', properties: { path: { type: 'string' } } } }],
    messages: [
      { role: 'user', content: [{ type: 'text', text: 'oi' }] },
      { role: 'assistant', content: [{ type: 'thinking', thinking: 'x', signature: 's' }, { type: 'text', text: 'Vou ler.' }, { type: 'tool_use', id: 'c1', name: 'read_file', input: { path: 'a.js' } }] },
      { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'c1', content: 'conteúdo' }, { type: 'tool_result', tool_use_id: 'c2', content: 'falhou', is_error: true }] }
    ]
  });
  assert.equal(req.messages[0].role, 'system'); assert.equal(req.messages[0].content, 'Você é a NEX IA');
  assert.deepEqual(req.messages[2], { role: 'assistant', content: 'Vou ler.', tool_calls: [{ id: 'c1', type: 'function', function: { name: 'read_file', arguments: '{"path":"a.js"}' } }] });
  assert.deepEqual(req.messages[3], { role: 'tool', tool_call_id: 'c1', content: 'conteúdo' });
  assert.equal(req.messages[4].content, 'ERRO: falhou');
  assert.equal(req.tools[0].function.parameters.properties.path.type, 'string');
  assert.equal(req.stream, true);
});

test('outras IAs: streaming da OpenAI vira eventos no formato do Claude', async () => {
  const { consumeSSE, openAIStreamTranslator } = require('../src/main/ai.js');
  const lines = [
    { choices: [{ index: 0, delta: { role: 'assistant', content: '' } }] },
    { choices: [{ index: 0, delta: { content: 'Vou ' } }] },
    { choices: [{ index: 0, delta: { content: 'ler.' } }] },
    { choices: [{ index: 0, delta: { tool_calls: [{ index: 0, id: 'call_1', type: 'function', function: { name: 'read_file', arguments: '{"pa' } }] } }] },
    { choices: [{ index: 0, delta: { tool_calls: [{ index: 0, function: { arguments: 'th":"a.js"}' } }] } }] },
    { choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }] },
    { choices: [], usage: { prompt_tokens: 50, completion_tokens: 12 } }
  ];
  async function* gen() { for (const l of lines) yield `data: ${JSON.stringify(l)}\n\n`; yield 'data: [DONE]\n\n'; }
  const ev = [];
  const tr = openAIStreamTranslator((e) => ev.push(e));
  await consumeSSE(gen(), tr.chunk); tr.end();
  assert.equal(ev[0].type, 'message_start');
  const text = ev.filter((e) => e.delta?.type === 'text_delta').map((e) => e.delta.text).join('');
  assert.equal(text, 'Vou ler.');
  const tool = ev.find((e) => e.content_block?.type === 'tool_use');
  assert.equal(tool.content_block.name, 'read_file'); assert.equal(tool.content_block.id, 'call_1');
  assert.equal(ev.filter((e) => e.index === tool.index && e.delta?.partial_json).map((e) => e.delta.partial_json).join(''), '{"path":"a.js"}');
  const end = ev.find((e) => e.type === 'message_delta');
  assert.equal(end.delta.stop_reason, 'tool_use'); assert.equal(end.usage.output_tokens, 12); assert.equal(end.usage.input_tokens, 50);
  assert.equal(ev.filter((e) => e.type === 'content_block_stop').length, 2);
});

test('outras IAs: lista só modelos de conversa', () => {
  const { pickModels } = require('../src/main/ai.js');
  const got = pickModels('openai', [{ id: 'gpt-6' }, { id: 'text-embedding-3-small' }, { id: 'whisper-1' }, { id: 'gpt-6-mini' }, { id: 'dall-e-3' }, { id: 'tts-1' }]);
  assert.deepEqual(got.sort(), ['gpt-6', 'gpt-6-mini']);
  assert.deepEqual(pickModels('gemini', [{ id: 'models/gemini-3-pro' }, { id: 'models/text-embedding-004' }]), ['gemini-3-pro']);
  assert.deepEqual(pickModels('openrouter', [{ id: 'a/x', supported_parameters: ['tools'] }, { id: 'b/y', supported_parameters: ['temperature'] }]), ['a/x']);
});
