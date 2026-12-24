/* NEX IA — conversa com o Claude (Anthropic) ou outras IAs (ChatGPT, Gemini, DeepSeek, Groq, OpenRouter, Ollama)
   pelo processo principal. As chaves ficam criptografadas pelo sistema (safeStorage) e nunca vão para a janela. */
const { safeStorage } = require('electron');
const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');

const API = 'https://api.anthropic.com/v1';
const API_VERSION = '2026-10-21';
const MODELS = ['claude-sonnet-5-5', 'claude-opus-5-5', 'claude-haiku-5-5', 'claude-fable-5-2'];

/* Provedores de IA. O Claude usa a API própria; os outros usam o formato da OpenAI
   (chat/completions), que também é aceito por Gemini, DeepSeek, Groq, OpenRouter e Ollama. */
const PROVIDERS = {
  anthropic: { name: 'Claude (Anthropic)', keyUrl: 'https://platform.claude.com/settings/keys', placeholder: 'sk-ant-…' },
  openai: { name: 'ChatGPT (OpenAI)', base: 'https://api.openai.com/v1', keyUrl: 'https://platform.openai.com/api-keys', placeholder: 'sk-…', usage: true },
  gemini: { name: 'Gemini (Google)', base: 'https://generativelanguage.googleapis.com/v1beta/openai', keyUrl: 'https://aistudio.google.com/apikey', placeholder: 'AIza…', free: true },
  deepseek: { name: 'DeepSeek', base: 'https://api.deepseek.com/v1', keyUrl: 'https://platform.deepseek.com/api_keys', placeholder: 'sk-…', usage: true },
  groq: { name: 'Groq', base: 'https://api.groq.com/openai/v1', keyUrl: 'https://console.groq.com/keys', placeholder: 'gsk_…', free: true },
  openrouter: { name: 'OpenRouter (várias IAs)', base: 'https://openrouter.ai/api/v1', keyUrl: 'https://openrouter.ai/keys', placeholder: 'sk-or-…', usage: true },
  ollama: { name: 'Ollama (no seu computador)', base: 'http://localhost:11434/v1', keyUrl: 'https://ollama.com/download', noKey: true, editUrl: true, local: true },
  custom: { name: 'Outra (compatível com OpenAI)', base: '', keyUrl: '', placeholder: 'chave (se precisar)', editUrl: true, keyOptional: true }
};
const ORDER = Object.keys(PROVIDERS);

let dir = null, cfgFile = null, cfg = { urls: {}, models: {} };
const streams = new Map();

function init(userDataDir) {
  dir = userDataDir; cfgFile = path.join(dir, 'nex-ia-providers.json');
  try { cfg = { urls: {}, models: {}, ...JSON.parse(fs.readFileSync(cfgFile, 'utf8')) }; } catch {}
}
const keyFileOf = (p) => path.join(dir || '.', p === 'anthropic' ? 'nex-ia.key' : `nex-ia-${p}.key`);
function saveCfg() { try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(cfgFile, JSON.stringify(cfg, null, 2)); } catch {} }
function readKey(p = 'anthropic') {
  try {
    const f = keyFileOf(p);
    if (!dir || !fs.existsSync(f)) return '';
    const raw = fs.readFileSync(f);
    return safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(raw) : raw.toString('utf8');
  } catch { return ''; }
}
function writeKey(p, key) {
  const data = safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(key) : Buffer.from(key, 'utf8');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(keyFileOf(p), data, { mode: 0o600 });
}
const baseOf = (p) => String(cfg.urls[p] || PROVIDERS[p]?.base || '').replace(/\/+$/, '');
function configured(p) {
  const P = PROVIDERS[p]; if (!P) return false;
  if (p === 'anthropic') return !!readKey(p);
  if (P.noKey || P.keyOptional) return !!(cfg.models[p]?.length && baseOf(p));
  return !!readKey(p);
}
function status() {
  const providers = ORDER.map((id) => {
    const P = PROVIDERS[id], key = readKey(id), ok = configured(id);
    return { id, name: P.name, configured: ok, hint: key ? '…' + key.slice(-4) : '', models: id === 'anthropic' ? MODELS : (cfg.models[id] || []), base: baseOf(id), keyUrl: P.keyUrl, placeholder: P.placeholder || '', free: !!P.free, noKey: !!P.noKey, editUrl: !!P.editUrl, keyOptional: !!P.keyOptional, local: !!P.local };
  });
  const anthropic = providers[0];
  return { providers, hasKey: providers.some((p) => p.configured), hint: anthropic.hint, encrypted: safeStorage.isEncryptionAvailable(), models: MODELS };
}

/* lista de modelos de um provedor compatível com OpenAI: só os que conversam e usam ferramentas */
const SKIP = /embed|whisper|tts|audio|realtime|transcri|image|dall-e|moderation|search|guard|imagen|veo|aqa|babbage|davinci|instruct|computer-use|codex|sora|vision-preview|embedding|rerank/i;
function pickModels(p, list) {
  let ids = list.map((m) => ({ id: String(m.id || m.name || '').replace(/^models\//, ''), tools: m.supported_parameters ? m.supported_parameters.includes('tools') : true, created: m.created || 0 })).filter((m) => m.id && !SKIP.test(m.id) && m.tools);
  if (p === 'openai') ids = ids.filter((m) => /^(gpt-|o\d|chatgpt-)/.test(m.id));
  if (p === 'gemini') ids = ids.filter((m) => /gemini/.test(m.id));
  const seen = new Set();
  ids = ids.filter((m) => !seen.has(m.id) && seen.add(m.id));
  ids.sort((a, b) => (b.created - a.created) || b.id.localeCompare(a.id, 'en', { numeric: true }));
  return ids.slice(0, p === 'openrouter' ? 120 : 60).map((m) => m.id);
}
async function fetchModels(p, key) {
  const headers = key ? { authorization: `Bearer ${key}` } : {};
  if (p === 'openrouter' && key) {
    const r = await fetch(`${baseOf(p)}/key`, { headers });
    if (r.status === 401 || r.status === 403) throw new Error('NEXIA_KEY_REJECTED');
  }
  let res;
  try { res = await fetch(`${baseOf(p)}/models`, { headers, signal: AbortSignal.timeout(20000) }); }
  catch (err) { throw new Error(PROVIDERS[p].local ? 'NEXIA_OFFLINE_LOCAL' : `NEXIA_NET:${err.message}`); }
  if (res.status === 401 || res.status === 403) throw new Error('NEXIA_KEY_REJECTED');
  if (!res.ok) throw new Error(`NEXIA_HTTP_${res.status}`);
  const data = await res.json();
  const list = pickModels(p, Array.isArray(data) ? data : data.data || data.models || []);
  if (!list.length) throw new Error(PROVIDERS[p].local ? 'NEXIA_NO_MODELS_LOCAL' : 'NEXIA_NO_MODELS');
  return list;
}
async function setKey(a, b, c) {
  // compatível com a chamada antiga setKey(chave) = Claude
  const [p, key, url] = b === undefined && c === undefined ? ['anthropic', a, ''] : [a, b, c];
  const P = PROVIDERS[p]; if (!P) throw new Error('NEXIA_PROVIDER');
  const k = String(key || '').trim();
  if (p === 'anthropic') {
    if (!/^sk-ant-[A-Za-z0-9_\-]{20,}$/.test(k)) throw new Error('NEXIA_BAD_KEY');
    // confere a chave antes de guardar (lista de modelos: não gasta tokens)
    const res = await fetch(`${API}/models?limit=1`, { headers: { 'x-api-key': k, 'anthropic-version': API_VERSION } });
    if (res.status === 401 || res.status === 403) throw new Error('NEXIA_KEY_REJECTED');
    if (!res.ok && res.status !== 404) throw new Error(`NEXIA_HTTP_${res.status}`);
    writeKey(p, k);
    return status();
  }
  if (P.editUrl) {
    const u = String(url || '').trim().replace(/\/+$/, '');
    if (u) { if (!/^https?:\/\/[^\s]+$/i.test(u)) throw new Error('NEXIA_BAD_URL'); cfg.urls[p] = u; }
    if (!baseOf(p)) throw new Error('NEXIA_BAD_URL');
  }
  if (!P.noKey && !P.keyOptional && k.length < 10) throw new Error('NEXIA_BAD_KEY');
  const models = await fetchModels(p, k || (P.noKey ? '' : readKey(p)));
  cfg.models[p] = models; saveCfg();
  if (k) writeKey(p, k);
  return status();
}
async function refreshModels(p) {
  if (!PROVIDERS[p] || p === 'anthropic') return status();
  cfg.models[p] = await fetchModels(p, readKey(p)); saveCfg();
  return status();
}
function clearKey(p = 'anthropic') {
  try { const f = keyFileOf(p); if (fs.existsSync(f)) fs.unlinkSync(f); } catch {}
  if (p !== 'anthropic') { delete cfg.models[p]; saveCfg(); }
  return status();
}

function httpError(status, message) {
  const kind = status === 401 || status === 403 ? 'NEXIA_KEY_REJECTED' : status === 429 && /quota|billing|credit|insufficient/i.test(message) ? 'NEXIA_CREDIT' : status === 429 ? 'NEXIA_RATE' : status === 402 ? 'NEXIA_CREDIT' : status === 529 || status === 503 ? 'NEXIA_OVERLOADED' : status === 400 && /credit|billing|balance/i.test(message) ? 'NEXIA_CREDIT' : status === 404 && /model/i.test(message) ? 'NEXIA_MODEL' : null;
  return new Error(kind ? `${kind}:${message}` : message);
}

/* Uma chamada com streaming. Os eventos chegam à janela sempre no formato do Claude (onEvent). */
async function stream(id, body, onEvent, provider = 'anthropic') {
  if (!PROVIDERS[provider]) provider = 'anthropic';
  const controller = new AbortController();
  streams.set(id, controller);
  try {
    if (provider === 'anthropic') {
      const key = readKey('anthropic');
      if (!key) throw new Error('NEXIA_NO_KEY');
      if (!MODELS.includes(body.model)) body.model = MODELS[0];
      const res = await fetch(`${API}/messages`, {
        method: 'POST', signal: controller.signal,
        headers: { 'x-api-key': key, 'anthropic-version': API_VERSION, 'content-type': 'application/json' },
        body: JSON.stringify({ ...body, stream: true })
      });
      if (!res.ok) { let m = `HTTP ${res.status}`; try { const e = await res.json(); m = e?.error?.message || m; } catch {} throw httpError(res.status, m); }
      await consumeSSE(res.body, onEvent);
      return true;
    }
    const P = PROVIDERS[provider], key = readKey(provider);
    if (!configured(provider)) throw new Error('NEXIA_NO_KEY');
    const models = cfg.models[provider] || [];
    const model = models.includes(body.model) ? body.model : models[0];
    const req = toOpenAI({ ...body, model });
    if (P.usage) req.stream_options = { include_usage: true };
    if (provider === 'openrouter') req.usage = { include: true };
    const headers = { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}), ...(provider === 'openrouter' ? { 'HTTP-Referer': 'https://github.com/RaySousa99/NEXCODE', 'X-Title': 'NEXCODE' } : {}) };
    let res;
    try { res = await fetch(`${baseOf(provider)}/chat/completions`, { method: 'POST', signal: controller.signal, headers, body: JSON.stringify(req) }); }
    catch (err) { if (err.name === 'AbortError') throw err; throw new Error(P.local ? 'NEXIA_OFFLINE_LOCAL' : err.message); }
    if (!res.ok) {
      let m = `HTTP ${res.status}`;
      try { const t = await res.text(); try { const e = JSON.parse(t); m = (Array.isArray(e) ? e[0] : e)?.error?.message || e?.message || t.slice(0, 300) || m; } catch { m = t.slice(0, 300) || m; } } catch {}
      if (res.status === 400 && /tool|function/i.test(m) && /support/i.test(m)) throw new Error('NEXIA_NO_TOOLS:' + m);
      throw httpError(res.status, m);
    }
    const tr = openAIStreamTranslator(onEvent);
    await consumeSSE(res.body, tr.chunk);
    tr.end();
    return true;
  } catch (err) {
    if (err.name === 'AbortError') return false;
    throw err;
  } finally { streams.delete(id); }
}

/* IA enquanto digita: um pedido curto, sem streaming, que devolve só o código que vai no cursor */
const INLINE_SYSTEM = 'You are a code completion engine inside a code editor. You receive a file with the marker <CURSOR>. Reply with ONLY the text to insert at <CURSOR>: no explanations, no markdown fences, no repetition of code before or after the cursor. Complete the current line and, when it clearly helps, the next few lines (at most 8). If nothing sensible fits, reply with an empty message.';
function cleanCompletion(text, { prefix = '', suffix = '' } = {}) {
  let out = String(text || '').replace(/\r/g, '');
  const fence = out.match(/^\s*```[\w+-]*\n([\s\S]*?)\n?```\s*$/);
  if (fence) out = fence[1];
  out = out.replace(/<\/?CURSOR>/g, '');
  // a IA às vezes repete o começo da linha atual
  const lineStart = prefix.slice(prefix.lastIndexOf('\n') + 1);
  if (lineStart.trim() && out.startsWith(lineStart)) out = out.slice(lineStart.length);
  else if (lineStart.trim() && out.startsWith(lineStart.trimStart())) out = out.slice(lineStart.trimStart().length);
  // corta quando começa a repetir o que já vem depois do cursor
  const nextLines = suffix.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 3);
  if (nextLines.length) {
    const lines = out.split('\n');
    const cut = lines.findIndex((l, i) => i > 0 && l.trim() && l.trim() === nextLines[0]);
    if (cut > 0) out = lines.slice(0, cut).join('\n');
  }
  const firstAfter = suffix.split('\n')[0];
  if (firstAfter && out.endsWith(firstAfter)) out = out.slice(0, -firstAfter.length);
  out = out.split('\n').slice(0, 8).join('\n').replace(/\s+$/, '');
  if (!out.trim()) return '';
  return out;
}
/* um pedido curto, sem streaming (mensagem de commit, descrição de PR…). Com o Claude usa o Haiku quando fast=true */
async function once({ system = '', user = '', max = 400, fast = true, provider = 'anthropic', model: modelWanted = '', timeout = 30000 } = {}) {
  if (!PROVIDERS[provider]) provider = 'anthropic';
  const controller = new AbortController();
  const id = 'once:' + Date.now() + Math.random();
  streams.set(id, controller);
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    if (provider === 'anthropic') {
      const key = readKey('anthropic');
      if (!key) throw new Error('NEXIA_NO_KEY');
      const model = fast ? 'claude-haiku-5-5' : (MODELS.includes(modelWanted) ? modelWanted : MODELS[0]);
      const res = await fetch(`${API}/messages`, { method: 'POST', signal: controller.signal, headers: { 'x-api-key': key, 'anthropic-version': API_VERSION, 'content-type': 'application/json' }, body: JSON.stringify({ model, max_tokens: max, temperature: 0.3, system, messages: [{ role: 'user', content: user }] }) });
      if (!res.ok) { let m = `HTTP ${res.status}`; try { const e = await res.json(); m = e?.error?.message || m; } catch {} throw httpError(res.status, m); }
      const j = await res.json();
      return (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
    }
    if (!configured(provider)) throw new Error('NEXIA_NO_KEY');
    const key = readKey(provider), models = cfg.models[provider] || [];
    const model = models.includes(modelWanted) ? modelWanted : models[0];
    const headers = { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}), ...(provider === 'openrouter' ? { 'HTTP-Referer': 'https://github.com/RaySousa99/NEXCODE', 'X-Title': 'NEXCODE' } : {}) };
    let res;
    try { res = await fetch(`${baseOf(provider)}/chat/completions`, { method: 'POST', signal: controller.signal, headers, body: JSON.stringify({ model, max_tokens: max, temperature: 0.3, stream: false, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }) }); }
    catch (err) { if (err.name === 'AbortError') throw err; throw new Error(PROVIDERS[provider].local ? 'NEXIA_OFFLINE_LOCAL' : err.message); }
    if (!res.ok) { let m = `HTTP ${res.status}`; try { const t = await res.text(); m = t.slice(0, 300) || m; } catch {} throw httpError(res.status, m); }
    const j = await res.json();
    return j.choices?.[0]?.message?.content || '';
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('NEXIA_TIMEOUT');
    throw err;
  } finally { clearTimeout(timer); streams.delete(id); }
}
async function complete(req = {}, provider = 'anthropic', modelWanted = '') {
  if (!PROVIDERS[provider]) provider = 'anthropic';
  const prefix = String(req.prefix || '').slice(-6000), suffix = String(req.suffix || '').slice(0, 1500);
  const user = `File: ${req.file || 'untitled'} (${req.lang || 'text'})\n\n${prefix}<CURSOR>${suffix}`;
  const id = 'inline:' + (req.id || Date.now());
  streams.get('inline:current')?.abort();
  const controller = new AbortController();
  streams.set('inline:current', controller); streams.set(id, controller);
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    let text = '';
    if (provider === 'anthropic') {
      const key = readKey('anthropic');
      if (!key) throw new Error('NEXIA_NO_KEY');
      const res = await fetch(`${API}/messages`, { method: 'POST', signal: controller.signal, headers: { 'x-api-key': key, 'anthropic-version': API_VERSION, 'content-type': 'application/json' }, body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 200, temperature: 0.2, system: INLINE_SYSTEM, messages: [{ role: 'user', content: user }] }) });
      if (!res.ok) { let m = `HTTP ${res.status}`; try { const e = await res.json(); m = e?.error?.message || m; } catch {} throw httpError(res.status, m); }
      const j = await res.json();
      text = (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
    } else {
      if (!configured(provider)) throw new Error('NEXIA_NO_KEY');
      const key = readKey(provider), models = cfg.models[provider] || [];
      const model = models.includes(modelWanted) ? modelWanted : models[0];
      const headers = { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}), ...(provider === 'openrouter' ? { 'HTTP-Referer': 'https://github.com/RaySousa99/NEXCODE', 'X-Title': 'NEXCODE' } : {}) };
      const res = await fetch(`${baseOf(provider)}/chat/completions`, { method: 'POST', signal: controller.signal, headers, body: JSON.stringify({ model, max_tokens: 200, temperature: 0.2, stream: false, messages: [{ role: 'system', content: INLINE_SYSTEM }, { role: 'user', content: user }] }) });
      if (!res.ok) { let m = `HTTP ${res.status}`; try { const t = await res.text(); m = t.slice(0, 300) || m; } catch {} throw httpError(res.status, m); }
      const j = await res.json();
      text = j.choices?.[0]?.message?.content || '';
    }
    return cleanCompletion(text, { prefix, suffix });
  } catch (err) {
    if (err.name === 'AbortError') return '';
    throw err;
  } finally { clearTimeout(timer); streams.delete(id); if (streams.get('inline:current') === controller) streams.delete('inline:current'); }
}

/* Pedido no formato do Claude -> formato da OpenAI (chat/completions) */
function toOpenAI(body) {
  const sys = Array.isArray(body.system) ? body.system.map((b) => b.text || '').join('\n\n') : String(body.system || '');
  const messages = sys ? [{ role: 'system', content: sys }] : [];
  for (const m of body.messages || []) {
    const blocks = typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : m.content || [];
    if (m.role === 'assistant') {
      const text = blocks.filter((b) => b.type === 'text').map((b) => b.text).join('');
      const calls = blocks.filter((b) => b.type === 'tool_use').map((b) => ({ id: b.id, type: 'function', function: { name: b.name, arguments: JSON.stringify(b.input || {}) } }));
      const msg = { role: 'assistant', content: text || (calls.length ? null : '') };
      if (calls.length) msg.tool_calls = calls;
      messages.push(msg);
    } else {
      for (const b of blocks.filter((x) => x.type === 'tool_result')) {
        const content = typeof b.content === 'string' ? b.content : (b.content || []).map((c) => c.text || '').join('\n');
        messages.push({ role: 'tool', tool_call_id: b.tool_use_id, content: (b.is_error ? 'ERRO: ' : '') + content });
      }
      const text = blocks.filter((b) => b.type === 'text').map((b) => b.text).join('\n\n');
      if (text) messages.push({ role: 'user', content: text });
    }
  }
  const req = { model: body.model, messages, stream: true };
  if (body.tools?.length) req.tools = body.tools.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.input_schema } }));
  return req;
}
/* Streaming da OpenAI -> eventos no formato do Claude (o painel da NEX IA entende um só formato) */
function openAIStreamTranslator(onEvent) {
  let started = false, textIdx = -1, thinkIdx = -1, next = 0, finish = null, usage = null;
  const tools = new Map(); // índice da OpenAI -> { idx, id }
  const open = [];
  const start = () => { if (!started) { started = true; onEvent({ type: 'message_start', message: { usage: { input_tokens: 0 } } }); } };
  function chunk(ev) {
    start();
    if (ev.usage) usage = ev.usage;
    const ch = ev.choices?.[0];
    if (!ch) return;
    const d = ch.delta || ch.message || {};
    const reasoning = d.reasoning_content || d.reasoning;
    if (typeof reasoning === 'string' && reasoning) {
      if (thinkIdx < 0) { thinkIdx = next++; open.push(thinkIdx); onEvent({ type: 'content_block_start', index: thinkIdx, content_block: { type: 'thinking', thinking: '' } }); }
      onEvent({ type: 'content_block_delta', index: thinkIdx, delta: { type: 'thinking_delta', thinking: reasoning } });
    }
    if (typeof d.content === 'string' && d.content) {
      if (textIdx < 0) { textIdx = next++; open.push(textIdx); onEvent({ type: 'content_block_start', index: textIdx, content_block: { type: 'text', text: '' } }); }
      onEvent({ type: 'content_block_delta', index: textIdx, delta: { type: 'text_delta', text: d.content } });
    }
    (d.tool_calls || []).forEach((tc, pos) => {
      const key = tc.index ?? pos;
      let t = tools.get(key);
      if (!t) {
        t = { idx: next++, id: tc.id || `call_${Date.now().toString(36)}_${key}` }; tools.set(key, t); open.push(t.idx);
        onEvent({ type: 'content_block_start', index: t.idx, content_block: { type: 'tool_use', id: t.id, name: tc.function?.name || '', input: {} } });
      }
      const args = tc.function?.arguments;
      if (args) onEvent({ type: 'content_block_delta', index: t.idx, delta: { type: 'input_json_delta', partial_json: typeof args === 'string' ? args : JSON.stringify(args) } });
    });
    if (ch.finish_reason) finish = ch.finish_reason;
  }
  function end() {
    start();
    for (const i of open) onEvent({ type: 'content_block_stop', index: i });
    const stop = tools.size ? 'tool_use' : finish === 'length' ? 'max_tokens' : finish === 'content_filter' ? 'refusal' : 'end_turn';
    onEvent({ type: 'message_delta', delta: { stop_reason: stop }, usage: { output_tokens: usage?.completion_tokens || 0, input_tokens: usage?.prompt_tokens || 0 } });
    onEvent({ type: 'message_stop' });
  }
  return { chunk, end };
}

/* lê o fluxo de eventos (server-sent events) da API e chama onEvent para cada evento */
async function consumeSSE(body, onEvent) {
  const decoder = new TextDecoder();
  let buffer = '';
  const handle = (raw) => {
    const dataLine = raw.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n');
    if (!dataLine || dataLine === '[DONE]') return;
    let event; try { event = JSON.parse(dataLine); } catch { return; }
    if (event.type === 'ping') return;
    if (event.type === 'error') throw new Error(event.error?.type === 'overloaded_error' ? 'NEXIA_OVERLOADED:' + (event.error?.message || '') : (event.error?.message || 'Erro da API'));
    if (event.error && !event.choices) throw new Error(event.error.message || 'Erro da API');
    onEvent(event);
  };
  for await (const chunk of body) {
    buffer += typeof chunk === 'string' ? chunk : decoder.decode(chunk, { stream: true });
    buffer = buffer.replace(/\r\n/g, '\n');
    let cut;
    while ((cut = buffer.indexOf('\n\n')) >= 0) { const raw = buffer.slice(0, cut); buffer = buffer.slice(cut + 2); handle(raw); }
  }
  if (buffer.trim()) handle(buffer);
}
function abort(id) { streams.get(id)?.abort(); return true; }

/* comando pedido pela IA (só roda depois que a pessoa aprova na tela) */
function runCommand(root, command) {
  return new Promise((resolve) => {
    const win = process.platform === 'win32';
    const env = { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' };
    for (const venv of ['.venv', 'venv']) {
      const bin = path.join(root, venv, win ? 'Scripts' : 'bin');
      if (fs.existsSync(bin)) { env.VIRTUAL_ENV = path.join(root, venv); env.PATH = bin + path.delimiter + (env.PATH || env.Path || ''); if (win) env.Path = env.PATH; break; }
    }
    exec(command, { cwd: root, env, timeout: 120000, windowsHide: true, maxBuffer: 8 * 1024 * 1024, shell: win ? 'powershell.exe' : '/bin/bash', encoding: 'utf8' }, (err, stdout, stderr) => {
      const cut = (s) => (s.length > 20000 ? s.slice(0, 8000) + '\n…\n' + s.slice(-10000) : s);
      resolve({ code: err ? (err.code ?? 1) : 0, timedOut: !!err?.killed, stdout: cut(String(stdout || '')), stderr: cut(String(stderr || '')) });
    });
  });
}

module.exports = { init, status, setKey, clearKey, refreshModels, stream, once, complete, cleanCompletion, abort, runCommand, consumeSSE, toOpenAI, openAIStreamTranslator, pickModels, PROVIDERS, MODELS, API_VERSION };
