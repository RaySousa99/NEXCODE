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
/* ---------- criar em duas etapas: plano primeiro, depois os arquivos em lotes ---------- */
// cada pilha diz para a IA a estrutura esperada e como rodar no Windows
const STACKS = {
  auto: { l: 'auto', langs: [], hint: 'Choose the most suitable, simplest stack for the description. Prefer plain HTML/CSS/JS for websites and Python or Node for back-ends unless something else is clearly better.' },
  web: { l: 'HTML, CSS e JS', langs: ['html', 'css', 'js'], hint: 'Plain HTML5 + modern CSS (custom properties, grid, flexbox) + vanilla JavaScript (ES modules). No build step. index.html at the root, css/ and js/ folders. run: "" (opened in the browser).' },
  react: { l: 'React + Vite', langs: ['js', 'react'], hint: 'React 18 with Vite (JavaScript, .jsx). package.json with "dev", "build" and "preview" scripts, vite.config.js, index.html, src/main.jsx, src/App.jsx, src/components/*, src/styles/*. run: "npm install && npm run dev".' },
  next: { l: 'Next.js', langs: ['js', 'react'], hint: 'Next.js 14 App Router (JavaScript). package.json with dev/build/start scripts, app/layout.js, app/page.js, app/globals.css, components/*. run: "npm install && npm run dev".' },
  node: { l: 'Node + Express', langs: ['js'], hint: 'Node 20 + Express (CommonJS or ESM, be consistent). package.json with "start" and "dev" (node --watch) scripts, src/server.js, src/routes/*, public/ for static files if there is a front-end, .env.example for configuration. run: "npm install && npm start".' },
  python: { l: 'Python', langs: ['py'], hint: 'Python 3.11+ script or CLI with a main.py entry point, modules in a package folder, type hints, argparse when it takes options, requirements.txt (may be empty). run: "python main.py".' },
  flask: { l: 'Python + Flask', langs: ['py'], hint: 'Flask 3 app: app.py (or app/ package with create_app), templates/ (Jinja2, base.html with blocks), static/css and static/js, requirements.txt. run: "pip install -r requirements.txt && python app.py".' },
  fastapi: { l: 'Python + FastAPI', langs: ['py'], hint: 'FastAPI with Pydantic models: app/main.py, app/routers/*, app/models.py, requirements.txt (fastapi, uvicorn[standard]). run: "pip install -r requirements.txt && uvicorn app.main:app --reload".' },
  django: { l: 'Django', langs: ['py', 'django'], hint: 'Django 5 project: manage.py, a project package (settings, urls, wsgi, asgi) and one app with models, views, urls, admin, templates/<app>/ and static/<app>/. requirements.txt. run: "pip install -r requirements.txt && python manage.py migrate && python manage.py runserver".' },
  php: { l: 'PHP', langs: ['php'], hint: 'Plain PHP 8 (no framework) with index.php, includes/ for header/footer, a small router if there are several pages, PDO with SQLite when data is stored. run: "php -S localhost:8000".' },
  java: { l: 'Java', langs: ['java'], hint: 'Java 17 with Maven: pom.xml, src/main/java/<package>/Main.java and classes per responsibility, src/test/java with JUnit 5 if tests are requested. run: "mvn -q compile exec:java" (add exec-maven-plugin with mainClass).' },
  csharp: { l: 'C# (.NET)', langs: ['cs'], hint: '.NET 8: a .csproj, Program.cs (top-level statements are fine) and classes in folders by responsibility. Console app unless a web API is described (then ASP.NET Core minimal API). run: "dotnet run".' },
  go: { l: 'Go', langs: ['go'], hint: 'Go 1.22 module: go.mod, main.go (or cmd/<name>/main.go) and internal/ packages, standard library first (net/http for servers). run: "go run .".' },
  rust: { l: 'Rust', langs: ['rust'], hint: 'Rust 2021 with Cargo: Cargo.toml, src/main.rs and modules. run: "cargo run".' },
  kotlin: { l: 'Kotlin', langs: ['kotlin'], hint: 'Kotlin JVM with Gradle Kotlin DSL: settings.gradle.kts, build.gradle.kts (application plugin, mainClass), src/main/kotlin/Main.kt. run: "gradle run".' },
  flutter: { l: 'Flutter (Dart)', langs: ['dart'], hint: 'Flutter 3 app: pubspec.yaml, lib/main.dart, lib/screens/*, lib/widgets/*, lib/models/*, Material 3 theme. Do not include android/ or ios/ folders (the user runs "flutter create ." first). run: "flutter create . && flutter run".' },
  godot: { l: 'Godot (GDScript)', langs: ['gdscript'], hint: 'Godot 4 project: project.godot, scenes as .tscn text files, scripts/*.gd in GDScript 2.0 (static typing), no binary assets (use ColorRect, Polygon2D or code-drawn shapes). run: "" (opened in Godot).' },
  electron: { l: 'App de PC (Electron)', langs: ['js', 'html', 'css'], hint: 'Electron desktop app: package.json (main, "start": "electron ."), main.js with contextIsolation true and a preload.js using contextBridge, renderer/index.html, renderer/style.css, renderer/app.js. run: "npm install && npm start".' }
};
// extras que a pessoa marca
const EXTRAS = {
  design: 'A polished, distinctive visual design: a coherent color palette and type scale, generous spacing, clear hierarchy, hover/focus/empty/loading/error states, fully responsive from 360px to wide screens. Avoid generic template looks.',
  auth: 'User accounts: sign up, log in and log out, passwords hashed (bcrypt/argon2 or the framework default), protected pages or routes.',
  db: 'Persistent data with a real database (SQLite by default) including the schema/migrations and a little sample data, with create/read/update/delete where it makes sense.',
  tests: 'Automated tests for the main logic with the standard tool of the stack (Vitest/Jest, pytest, JUnit, xunit, go test…) and a script or command to run them, documented in the README.',
  dark: 'Light and dark mode that follows the system preference, with a toggle that is remembered.',
  comments: 'Clear comments explaining what each part does, written for a beginner who is learning.',
  i18n: 'User-facing text kept in one place so it is easy to translate.'
};
const LANG_NAME = (lang) => ({ pt: 'Brazilian Portuguese', en: 'English', es: 'Spanish' }[lang] || 'English');
const QUALITY = [
  'Quality bar: production-quality code a senior developer would be proud of. Complete features end to end, input validation, error handling with helpful messages, no dead code, no TODOs, no placeholder functions, consistent naming and formatting.',
  'Realistic content: real-sounding sample data and copy for the described business or idea, never "Lorem ipsum" or "Item 1, Item 2".',
  'Everything must run on Windows with the given run command right after installing dependencies. Keep dependencies few, current and well known.'
];
function planSystemPrompt(lang, opts = {}) {
  const st = STACKS[opts.stack] || STACKS.auto;
  return [
    'You are a senior software architect planning a complete project that another step will implement file by file.',
    'Reply with ONLY one JSON object, no markdown fences and no text before or after it, in this exact shape:',
    '{"name":"folder-name","summary":"one or two sentences","stack":"short stack description","languages":["py"],"run":"command to start it or empty","features":["feature the user will see"],"files":[{"path":"relative/path.ext","purpose":"what this file contains and does, its main functions/components and how it connects to other files"}]}',
    `Stack: ${st.hint}`,
    ...((opts.extras || []).map((x) => EXTRAS[x]).filter(Boolean).map((x) => 'Required: ' + x)),
    'Plan between 4 and 40 files, enough to deliver every feature properly but nothing superfluous. Always include README.md (what it is, how to install and run on Windows, structure) and .gitignore when it makes sense, plus the dependency manifest of the stack (package.json, requirements.txt, pom.xml, go.mod…).',
    'Paths are relative with forward slashes, never absolute or with "..", and never node_modules, .git, lock files, binaries or build output.',
    '"purpose" must be specific (2 to 4 sentences): it is the contract the implementation step will follow, so name the functions, routes, components or sections and the data they use.',
    ...QUALITY,
    `Write "summary", "features" and "purpose" in ${LANG_NAME(lang)}. "name" is lowercase with hyphens. "languages" uses short ids like html, css, js, ts, py, java, cs, go, php, dart, rust, kotlin, gdscript.`
  ].join('\n');
}
function planUserPrompt(desc, opts = {}) {
  return `Project description:\n${String(desc).trim()}${opts.notes ? `\n\nAdjustments requested after the previous plan:\n${String(opts.notes).trim()}` : ''}${opts.previous ? `\n\nPrevious plan (revise it, keep what is still good):\n${JSON.stringify(opts.previous)}` : ''}`;
}
/* plano da IA -> { name, summary, stack, run, languages, features, files: [{path, purpose}] } ou { error } */
function parsePlan(text) {
  const j = extractJson(text);
  if (!j || typeof j !== 'object') return { error: 'NEX_AI_BAD_JSON' };
  const raw = Array.isArray(j.files) ? j.files : [];
  const files = [], seen = new Set();
  for (const f of raw) {
    const p = cleanPath(typeof f === 'string' ? f : f?.path);
    if (!p || seen.has(p.toLowerCase())) continue;
    seen.add(p.toLowerCase());
    files.push({ path: p, purpose: String((typeof f === 'object' && f?.purpose) || '').slice(0, 1200) });
    if (files.length >= 60) break;
  }
  if (!files.length) return { error: 'NEX_AI_NO_FILES' };
  const strs = (a, n, len) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim().slice(0, len)).slice(0, n) : []);
  return {
    name: slug(j.name) || 'projeto-ia', summary: String(j.summary || '').slice(0, 400), stack: String(j.stack || '').slice(0, 120),
    run: typeof j.run === 'string' ? j.run.trim().slice(0, 200) : '', languages: strs(j.languages, 8, 20).map((x) => x.toLowerCase()), features: strs(j.features, 20, 200), files
  };
}
/* divide os arquivos em lotes: arquivos grandes sozinhos ou em dupla, os pequenos juntos; README por último (vê tudo pronto) */
const HEAVY = /\.(jsx?|tsx?|py|java|cs|go|rs|kt|dart|gd|php|vue|svelte)$|(^|\/)(index|main|app|server|page)\.\w+$/i;
function batches(files, size = 5) {
  const isLast = (f) => /(^|\/)readme\.md$/i.test(f.path);
  const list = files.filter((f) => !isLast(f));
  const out = []; let cur = [], weight = 0;
  for (const f of list) {
    const w = HEAVY.test(f.path) ? 2 : /\.(html|css|scss|sql|tscn)$/i.test(f.path) ? 1.5 : 0.6;
    if (cur.length && weight + w > size) { out.push(cur); cur = []; weight = 0; }
    cur.push(f); weight += w;
  }
  if (cur.length) out.push(cur);
  const last = files.filter(isLast);
  if (last.length) out.push(last);
  return out;
}
function filesSystemPrompt(lang, opts = {}) {
  const st = STACKS[opts.stack] || STACKS.auto;
  return [
    'You are a senior developer implementing a planned project, a few files at a time.',
    'Reply with ONLY one JSON object, no markdown fences and no text before or after it: {"files":[{"path":"exact path from the request","content":"full file content"}]}',
    'Write exactly the requested files, each one complete and final: never "...", "rest of the code", stubs or TODOs. Follow each file\'s purpose and keep names, imports, routes, CSS classes, element ids and data shapes consistent with the plan and with the files already written (shown to you).',
    `Stack: ${st.hint}`,
    ...((opts.extras || []).map((x) => EXTRAS[x]).filter(Boolean).map((x) => 'Required: ' + x)),
    ...QUALITY,
    'Text files only; for visuals use CSS, inline SVG or https image URLs.',
    `Write user-facing text, comments and documentation in ${LANG_NAME(lang)}.`
  ].join('\n');
}
/* pedido de um lote: descrição, plano inteiro, arquivos já prontos (resumidos para caber) e os arquivos deste lote */
function filesUserPrompt(desc, plan, batch, done = {}, budget = 60000) {
  const planTxt = plan.files.map((f) => `- ${f.path}: ${f.purpose}`).join('\n');
  let ctx = '', used = 0;
  // dá preferência ao conteúdo de arquivos que este lote provavelmente usa (mesma pasta, imports, estilos e manifestos)
  const want = new Set(batch.map((f) => f.path.split('/').slice(0, -1).join('/')));
  const entries = Object.entries(done).sort(([a], [b]) => {
    const score = (p) => (want.has(p.split('/').slice(0, -1).join('/')) ? 0 : 1) + (/package\.json|requirements\.txt|\.css$|models?\.|types?\./i.test(p) ? -0.5 : 0);
    return score(a) - score(b);
  });
  for (const [p, c] of entries) {
    const piece = `--- ${p} ---\n${c}\n`;
    if (used + piece.length > budget) { ctx += `--- ${p} --- (already written, ${c.length} characters; follow the plan for its API)\n`; continue; }
    ctx += piece; used += piece.length;
  }
  return `Project description:\n${String(desc).trim()}\n\nProject: ${plan.name} — ${plan.summary}\nStack: ${plan.stack}\nRun: ${plan.run || '(none)'}\nFeatures:\n${plan.features.map((x) => '- ' + x).join('\n')}\n\nFull plan:\n${planTxt}\n\n${ctx ? `Files already written:\n${ctx}\n` : ''}Now write ONLY these files:\n${batch.map((f) => `- ${f.path}: ${f.purpose}`).join('\n')}`;
}
const api = { systemPrompt, userPrompt, extractJson, cleanPath, parseManifest, docContext, slug, LIMITS, STACKS, EXTRAS, planSystemPrompt, planUserPrompt, parsePlan, batches, filesSystemPrompt, filesUserPrompt };
if (typeof window !== 'undefined') window.NexAiProject = api;
if (typeof module !== 'undefined') module.exports = api;
})();
