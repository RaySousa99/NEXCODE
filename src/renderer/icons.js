// NEXCODE — ícones de arquivos e pastas (desenhados aqui, sem depender de internet)
(() => {
const g = (txt, color, size = 7.5, weight = 800) => `<svg class="fi" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><text x="8" y="11.3" text-anchor="middle" font-family="Segoe UI, system-ui, sans-serif" font-size="${size}" font-weight="${weight}" fill="${color}">${txt}</text></svg>`;
const svg = (body) => `<svg class="fi" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">${body}</svg>`;
const ICONS = {
  js: g('JS', '#e8c93a'), mjs: g('JS', '#e8c93a'), cjs: g('JS', '#e8c93a'), jsx: g('JSX', '#61dafb', 6),
  ts: g('TS', '#3d8fd6'), tsx: g('TSX', '#3d8fd6', 6),
  py: svg('<path d="M7.9 1.5c-3 0-2.8 1.3-2.8 1.3v1.4h2.9v.5H3.9S2 4.5 2 7.6s1.7 3 1.7 3h1v-1.5s-.1-1.7 1.6-1.7h2.9s1.6 0 1.6-1.6V3.1S11 1.5 7.9 1.5z" fill="#3e7bb3"/><path d="M8.1 14.5c3 0 2.8-1.3 2.8-1.3v-1.4H8v-.5h4.1S14 11.5 14 8.4s-1.7-3-1.7-3h-1v1.5s.1 1.7-1.6 1.7H6.8s-1.6 0-1.6 1.6v2.7S5 14.5 8.1 14.5z" fill="#f2c94c"/>'),
  html: svg('<path d="M2.5 1.5h11l-1 11.3L8 14.5l-4.5-1.7z" fill="#e96d3f"/><path d="M5.3 4.3h5.4l-.15 1.5H6.9l.1 1.3h3.4l-.35 3.6L8 11.3l-2-.6-.13-1.5h1.4l.07.6.66.2.7-.2.07-1H5.7z" fill="#fff"/>'), htm: null,
  css: svg('<path d="M2.5 1.5h11l-1 11.3L8 14.5l-4.5-1.7z" fill="#2d9fd8"/><path d="M10.7 4.3H5.3l.13 1.5h5.1l-.15 1.3H5.6l.13 1.5h4.5l-.25 2.1L8 11.3l-2-.6-.12-1.3h1.4l.05.5.67.2.67-.2.08-.9H5.8" fill="#fff"/>'),
  scss: g('S', '#cd6799', 10), json: g('{ }', '#e8b23a', 8, 700), md: svg('<rect x="1.5" y="3.5" width="13" height="9" rx="1.5" fill="none" stroke="#5aa0e6" stroke-width="1.2"/><path d="M3.8 10.3V5.8l1.6 2 1.6-2v4.5M10.3 5.8v4.2M8.8 8.6l1.5 1.6 1.5-1.6" fill="none" stroke="#5aa0e6" stroke-width="1.1"/>'),
  java: g('J', '#e2574c', 11), kt: g('K', '#a97bff', 11), kts: g('K', '#a97bff', 11), dart: g('D', '#40c4ff', 11), cs: g('C#', '#9b6bd6', 7.5), csproj: g('C#', '#9b6bd6', 7.5),
  cpp: g('C++', '#659ad2', 6.5), hpp: g('H++', '#659ad2', 6), c: g('C', '#659ad2', 11), h: g('H', '#a074c4', 11), rs: g('R', '#dea584', 11), go: g('GO', '#00add8', 7.5),
  php: g('php', '#8892bf', 6.2), rb: g('RB', '#cc342d', 7.5), sql: g('SQL', '#e38c00', 6), sh: g('$_', '#89e051', 7.5), ps1: g('PS', '#3a96dd', 7.5), bat: g('BAT', '#c1f12e', 5.5),
  yaml: g('Y', '#cb171e', 11), yml: g('Y', '#cb171e', 11), toml: g('T', '#9c4221', 11), xml: g('&lt;/&gt;', '#e37933', 6.5), svg: g('SVG', '#ffb13b', 5.8),
  txt: svg('<path d="M4 2h5.5L12 4.5V14H4z" fill="none" stroke="#8b98ad" stroke-width="1.1"/><path d="M5.8 7h4.4M5.8 9h4.4M5.8 11h3" stroke="#8b98ad" stroke-width="1"/>'),
  env: g('ENV', '#e5c07b', 5.5), lock: svg('<rect x="4" y="7" width="8" height="6.5" rx="1" fill="#8b98ad"/><path d="M5.8 7V5.3a2.2 2.2 0 014.4 0V7" fill="none" stroke="#8b98ad" stroke-width="1.3"/>'),
  gitignore: svg('<path d="M14.6 7.4L8.6 1.4a1 1 0 00-1.4 0L5.9 2.7l1.6 1.6a1.2 1.2 0 011.5 1.5l1.5 1.5a1.2 1.2 0 11-.7.7L8.4 6.6v3.8a1.2 1.2 0 11-1-.1V6.5a1.2 1.2 0 01-.6-1.6L5.2 3.4 1.4 7.2a1 1 0 000 1.4l6 6a1 1 0 001.4 0l5.8-5.8a1 1 0 000-1.4z" fill="#f05133"/>'),
  img: svg('<rect x="1.5" y="2.5" width="13" height="11" rx="1.5" fill="none" stroke="#a78bfa" stroke-width="1.2"/><circle cx="5.5" cy="6" r="1.3" fill="#a78bfa"/><path d="M2 12l4-4 3 3 2-2 3.5 3.5" fill="none" stroke="#a78bfa" stroke-width="1.2"/>'),
  pdf: g('PDF', '#e2574c', 5.8), zip: g('ZIP', '#d4a72c', 5.8), exe: g('EXE', '#8b98ad', 5.8),
  django: g('dj', '#44b78b', 8.5), nexcode: svg('<path d="M8 1l6 3.5v7L8 15l-6-3.5v-7z" fill="none" stroke="#06B6D4" stroke-width="1.3"/><path d="M5.8 10.5v-5l4.4 5v-5" fill="none" stroke="#2563EB" stroke-width="1.5" stroke-linecap="round"/>'),
  file: svg('<path d="M4 1.5h5.5L12.5 4.5v10h-8.5z" fill="none" stroke="#8b98ad" stroke-width="1.1"/>')
};
ICONS.htm = ICONS.html;
/* Conjunto extra (extensão "Ícones de arquivos"): arquivos de ferramentas e pastas com símbolo */
const RICH_EXT = {
  vue: g('V', '#41b883', 11), svelte: g('S', '#ff3e00', 11), astro: g('A', '#ff5d01', 11), prisma: g('◮', '#5a67d8', 10), graphql: g('GQ', '#e535ab', 7), gql: g('GQ', '#e535ab', 7),
  lua: g('LUA', '#5c7cfa', 5.8), swift: g('SW', '#f05138', 7), r: g('R', '#2a6ebb', 11), ipynb: g('NB', '#f37626', 7), csv: g('CSV', '#22a35b', 5.8), tsv: g('TSV', '#22a35b', 5.8),
  xlsx: g('XL', '#1f9d55', 7), docx: g('W', '#2b579a', 11), pptx: g('P', '#d24726', 11), mp4: g('▶', '#e11d48', 9), mov: g('▶', '#e11d48', 9), webm: g('▶', '#e11d48', 9), mp3: g('♪', '#a855f7', 10), wav: g('♪', '#a855f7', 10),
  ttf: g('Aa', '#94a3b8', 7.5), woff: g('Aa', '#94a3b8', 7.5), woff2: g('Aa', '#94a3b8', 7.5), otf: g('Aa', '#94a3b8', 7.5), http: g('API', '#f59e0b', 5.8), rest: g('API', '#f59e0b', 5.8),
  log: g('LOG', '#8b98ad', 5.6), ini: g('INI', '#8b98ad', 5.8), cfg: g('CFG', '#8b98ad', 5.6), conf: g('CFG', '#8b98ad', 5.6), sqlite3: g('DB', '#0f80cc', 7.5), db: g('DB', '#0f80cc', 7.5),
  apk: g('APK', '#3ddc84', 5.6), jar: g('JAR', '#e2574c', 5.6), gradle: g('G', '#5fb3b3', 11, 900), dockerfile: g('DK', '#2496ed', 7), sln: g('SLN', '#9b6bd6', 5.6)
};
const RICH_NAMES = {
  'Dockerfile': g('DK', '#2496ed', 7), 'docker-compose.yml': g('DC', '#2496ed', 7), 'docker-compose.yaml': g('DC', '#2496ed', 7), '.dockerignore': g('DK', '#5c6b7a', 7),
  'package.json': g('npm', '#cb3837', 6), 'tsconfig.json': g('TS', '#3d8fd6', 7.5), 'jsconfig.json': g('JS', '#e8c93a', 7.5),
  'vite.config.js': g('⚡', '#a855f7', 10), 'vite.config.ts': g('⚡', '#a855f7', 10), 'tailwind.config.js': g('~', '#38bdf8', 12, 900), 'tailwind.config.ts': g('~', '#38bdf8', 12, 900),
  'next.config.js': g('N', '#e2e8f0', 11), 'next.config.mjs': g('N', '#e2e8f0', 11), 'nuxt.config.ts': g('N', '#00dc82', 11), 'webpack.config.js': g('W', '#8dd6f9', 11),
  '.eslintrc': g('ES', '#8080f2', 7), '.eslintrc.json': g('ES', '#8080f2', 7), 'eslint.config.js': g('ES', '#8080f2', 7), 'eslint.config.mjs': g('ES', '#8080f2', 7),
  '.prettierrc': g('P', '#c596c7', 11), '.prettierrc.json': g('P', '#c596c7', 11), '.editorconfig': g('EC', '#8b98ad', 7), '.env.example': g('ENV', '#a3a3a3', 5.5), '.env.local': g('ENV', '#e5c07b', 5.5),
  'README.md': g('i', '#38bdf8', 11, 900), 'LICENSE': g('©', '#e8b23a', 11), 'LICENSE.md': g('©', '#e8b23a', 11), 'CHANGELOG.md': g('↻', '#22c55e', 10), 'Makefile': g('MK', '#6d8086', 7),
  'pyproject.toml': g('py', '#3e7bb3', 8), 'setup.py': g('py', '#3e7bb3', 8), 'Pipfile': g('py', '#3e7bb3', 8), 'ruff.toml': g('R', '#d7a82c', 11), 'settings.py': g('dj', '#44b78b', 8.5), 'urls.py': g('dj', '#44b78b', 8.5), 'wsgi.py': g('dj', '#44b78b', 8.5), 'asgi.py': g('dj', '#44b78b', 8.5),
  'Cargo.lock': g('R', '#8b98ad', 11), 'go.sum': g('GO', '#8b98ad', 7.5), 'composer.json': g('C', '#885630', 11), 'build.gradle': g('G', '#3ddc84', 11, 900), 'build.gradle.kts': g('G', '#3ddc84', 11, 900), 'AndroidManifest.xml': g('A', '#3ddc84', 11),
  'netlify.toml': g('N', '#00c7b7', 11), 'vercel.json': g('▲', '#e2e8f0', 10), 'firebase.json': g('F', '#ffca28', 11), 'supabase': g('S', '#3ecf8e', 11), '.gitattributes': g('G', '#f05133', 11), '.npmrc': g('npm', '#cb3837', 6)
};
const FOLDER_GLYPHS = { src: '</>', lib: '</>', app: '</>', components: '◧', component: '◧', pages: '▤', views: '▤', routes: '⇢', api: '⇄', services: '⚙', utils: '⚙', helpers: '⚙', config: '⚙', hooks: '↪', styles: '#', css: '#', scss: '#', assets: '▨', images: '▨', img: '▨', icons: '◈', fonts: 'A', static: '▨', public: '◎', templates: '{}', test: '✓', tests: '✓', __tests__: '✓', spec: '✓', docs: '¶', doc: '¶', '.github': '⌥', '.vscode': '⌥', scripts: '$', bin: '$', models: '◇', migrations: '⇡', db: '◒', database: '◒', locales: '文', i18n: '文', dist: '⇣', build: '⇣', node_modules: '⬢', '.venv': 'py', venv: 'py', android: 'A', web: '◎', server: '▦', backend: '▦', frontend: '◧', middleware: '⧉', store: '◫', types: 'T', layouts: '▭', vendor: '⬢', '.git': '⌥', '.nexcode': 'N' };

const IMG = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'ico', 'avif']);
const NAMES = { 'manage.py': 'django', '.gitignore': 'gitignore', '.env': 'env', 'package-lock.json': 'lock', 'yarn.lock': 'lock', 'requirements.txt': 'txt', 'projeto.json': 'nexcode', 'Cargo.toml': 'toml', 'go.mod': 'go', 'pubspec.yaml': 'dart' };
function fileIcon(p) {
  const name = p.split(/[\\/]/).pop();
  // tema de ícones de uma extensão do VS Code (ex.: Material Icon Theme)
  if (window.NEX_ICON_HOOK) { const h = window.NEX_ICON_HOOK(name, false, false); if (h) return h; }
  if (window.NEX_ICONS_RICH && RICH_NAMES[name]) return RICH_NAMES[name];
  if (NAMES[name]) return ICONS[NAMES[name]];
  if (/(^|\/)templates\/.*\.html$/.test(p) && false) return ICONS.django;
  const ext = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
  if (IMG.has(ext)) return ICONS.img;
  if (window.NEX_ICONS_RICH && (RICH_EXT[ext] || /^dockerfile/i.test(name))) return RICH_EXT[ext] || RICH_EXT.dockerfile;
  return ICONS[ext] || ICONS.file;
}
const FOLDER_COLORS = { src: '#2563EB', lib: '#2563EB', static: '#06B6D4', assets: '#06B6D4', public: '#06B6D4', templates: '#44b78b', '.venv': '#8b98ad', venv: '#8b98ad', node_modules: '#8b98ad', '.nexcode': '#06B6D4', '.git': '#f05133', test: '#22C55E', tests: '#22C55E', components: '#A78BFA', config: '#8b98ad', dist: '#F59E0B', build: '#F59E0B' };
function folderIcon(name, open) {
  if (window.NEX_ICON_HOOK) { const h = window.NEX_ICON_HOOK(name, true, open); if (h) return h; }
  const c = FOLDER_COLORS[name] || '#c09553';
  const glyph = window.NEX_ICONS_RICH ? FOLDER_GLYPHS[name.toLowerCase()] : '';
  const mark = glyph ? `<circle cx="11.6" cy="11.2" r="3.9" fill="#0b1120" opacity=".55"/><text x="11.6" y="13.1" text-anchor="middle" font-family="Segoe UI, system-ui, sans-serif" font-size="${glyph.length > 2 ? 3.6 : glyph.length > 1 ? 4.4 : 5.4}" font-weight="800" fill="#fff">${glyph.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</text>` : '';
  return open
    ? svg(`<path d="M1.5 4a1 1 0 011-1h3.6l1.3 1.4h5.1a1 1 0 011 1V6H4.2a1 1 0 00-.95.68L1.5 12z" fill="${c}" opacity=".75"/><path d="M3.2 6.6a1 1 0 01.95-.6h10.1a.6.6 0 01.57.8l-1.7 5.6a1 1 0 01-.96.7H1.9z" fill="${c}"/>${mark}`)
    : svg(`<path d="M1.5 4a1 1 0 011-1h3.6l1.3 1.4h6.1a1 1 0 011 1V12a1 1 0 01-1 1h-11a1 1 0 01-1-1z" fill="${c}"/>${mark}`);
}
window.NEX_ICONS = { fileIcon, folderIcon, IMG };
})();
