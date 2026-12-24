// NEXCODE — "IA cria o projeto": pedido para a IA e validação da resposta (lista de arquivos) antes de criar qualquer coisa
(() => {
const LIMITS = { files: 80, fileBytes: 200 * 1024, totalBytes: 2 * 1024 * 1024 };
function systemPrompt(lang) {
  const L = { pt: 'Brazilian Portuguese', en: 'English', es: 'Spanish' }[lang] || 'English';
  return [
    'You create complete, working starter projects for a code editor.',
    'Reply with ONLY one JSON object, no markdown fences and no text before or after it, in this exact shape:',
    '{"name":"folder-name","summary":"one sentence","languages":["html","css","js"],"run":"command to start it or empty","files":[{"path":"relative/path.ext","content":"full file content"}]}',
    'Rules: every file must be complete (no placeholders like "..." or "rest of code here"); text files only, no images or binaries (use SVG or CSS for visuals, or https image URLs);',
    'paths are relative with forward slashes, never absolute and never with ".."; do not include node_modules, .git, lock files or build output;',
    'include a README.md (how to run) and a .gitignore when it makes sense; prefer few, well organized files (at most 40);',
    'for websites: responsive, accessible, semantic HTML, no frameworks unless asked; for Node projects include package.json with scripts; for Python include requirements.txt;',
    `write user-facing text, comments and README in ${L}; "name" is lowercase with hyphens.`
  ].join('\n');
}
function userPrompt(desc, opts = {}) {
  return `Project description:\n${String(desc).trim()}${opts.name ? `\n\nFolder name: ${opts.name}` : ''}${opts.extra ? `\n\n${opts.extra}` : ''}`;
}
function extractJson(text) {
  let s = String(text || '').trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence && fence[1].includes('{')) s = fence[1];
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch { return null; }
}
function cleanPath(p) {
  let s = String(p || '').trim().replace(/\\/g, '/').replace(/^\.\/+/, '').replace(/\/{2,}/g, '/');
  if (!s || s.startsWith('/') || /^[a-zA-Z]:/.test(s) || s.endsWith('/')) return null;
  const parts = s.split('/');
  if (parts.some((x) => !x || x === '.' || x === '..' || /[<>:"|?*\u0000-\u001f]/.test(x))) return null;
  if (/^(node_modules|\.git|\.venv|venv|dist|build|__pycache__)$/.test(parts[0])) return null;
  if (/(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml)$/.test(s)) return null;
  return s;
}
const slug = (n) => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50);
/* resposta da IA -> projeto validado { name, summary, run, languages, files: [{path, content, bytes}], dropped: [{path, why}] } ou { error } */
function parseManifest(text) {
  const j = extractJson(text);
  if (!j || typeof j !== 'object') return { error: 'NEX_AI_BAD_JSON' };
  const raw = Array.isArray(j.files) ? j.files : [];
  if (!raw.length) return { error: 'NEX_AI_NO_FILES' };
  const files = [], dropped = [], seen = new Set();
  let total = 0;
  for (const f of raw) {
    const p = cleanPath(f?.path);
    if (!p) { dropped.push({ path: String(f?.path || '?'), why: 'path' }); continue; }
    if (seen.has(p.toLowerCase())) { dropped.push({ path: p, why: 'dup' }); continue; }
    if (typeof f.content !== 'string') { dropped.push({ path: p, why: 'content' }); continue; }
    const bytes = new TextEncoder().encode(f.content).length;
    if (bytes > LIMITS.fileBytes) { dropped.push({ path: p, why: 'size' }); continue; }
    if (files.length >= LIMITS.files || total + bytes > LIMITS.totalBytes) { dropped.push({ path: p, why: 'limit' }); continue; }
    seen.add(p.toLowerCase()); total += bytes;
    files.push({ path: p, content: f.content.replace(/\r\n/g, '\n'), bytes });
  }
  if (!files.length) return { error: 'NEX_AI_NO_FILES', dropped };
  const langs = Array.isArray(j.languages) ? j.languages.filter((x) => typeof x === 'string').map((x) => x.toLowerCase().slice(0, 20)).slice(0, 8) : [];
  return { name: slug(j.name) || 'projeto-ia', summary: String(j.summary || '').slice(0, 300), run: typeof j.run === 'string' ? j.run.trim().slice(0, 200) : '', languages: langs, files: files.sort((a, b) => a.path.localeCompare(b.path)), dropped, total };
}
/* contexto curto do projeto para a IA escrever a documentação */
function docContext(files, picks = {}) {
  const tree = files.filter((f) => !f.skip).map((f) => (f.dir ? f.p + '/' : f.p)).slice(0, 300).join('\n');
  return `Project files (first 300):\n${tree}\n\n` + Object.entries(picks).map(([p, txt]) => `--- ${p} ---\n${String(txt).slice(0, 4000)}`).join('\n\n');
}
const api = { systemPrompt, userPrompt, extractJson, cleanPath, parseManifest, docContext, slug, LIMITS };
if (typeof window !== 'undefined') window.NexAiProject = api;
if (typeof module !== 'undefined') module.exports = api;
})();
