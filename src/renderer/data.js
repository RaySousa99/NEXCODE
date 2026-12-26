// NEXCODE — dados: linguagens, combinações, extensões, temas e novidades
(() => {
const SC = '<' + '/script>';
const VERSION = '0.9.1';

/* rt: o que precisa estar instalado · check: comando para verificar · install: como instalar */
const LANGS = [
  { id: 'html', name: 'HTML/CSS', c: '#e96d3f', rt: 'Servidor local do NEXCODE', check: null,
    files: (n) => ({
      'index.html': `<!DOCTYPE html>\n<html lang="pt-BR">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>${n}</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <main>\n    <h1>${n}</h1>\n    <p>Seu site está no ar pelo NEXCODE.</p>\n    <button id="botao">Clique aqui</button>\n    <p id="mensagem"></p>\n  </main>\n  <script src="script.js">${SC}\n</body>\n</html>\n`,
      'style.css': `body {\n  margin: 0;\n  min-height: 100vh;\n  display: grid;\n  place-items: center;\n  font-family: system-ui, sans-serif;\n  background: #0B1120;\n  color: #E2E8F0;\n}\n\nh1 {\n  color: #06B6D4;\n}\n\nbutton {\n  background: #2563EB;\n  color: #fff;\n  border: 0;\n  padding: 12px 20px;\n  border-radius: 8px;\n  font-size: 16px;\n  cursor: pointer;\n}\n`,
      'script.js': `let cliques = 0;\n\ndocument.getElementById("botao").addEventListener("click", () => {\n  cliques++;\n  document.getElementById("mensagem").textContent = "Cliques: " + cliques;\n});\n`
    }) },
  { id: 'js', name: 'JavaScript', c: '#f0db4f', rt: 'Node.js', check: ['node --version', 'v\\d'], install: { winget: 'OpenJS.NodeJS.LTS' },
    files: (n, s) => ({
      'src/index.js': `// ${n}\nfunction saudacao(nome) {\n  return \`Olá, \${nome}! Seu projeto está pronto.\`;\n}\n\nconsole.log(saudacao("mundo"));\nconsole.log("Soma:", [1, 2, 3, 4].reduce((a, b) => a + b, 0));\n`,
      'package.json': JSON.stringify({ name: s, version: '1.0.0', private: true, type: 'commonjs', scripts: { start: 'node src/index.js' } }, null, 2) + '\n'
    }) },
  { id: 'ts', name: 'TypeScript', c: '#3d8fd6', rt: 'Node.js + TypeScript', check: ['node --version', 'v\\d'], install: { winget: 'OpenJS.NodeJS.LTS' },
    files: (n, s) => ({
      'src/app.ts': `// ${n}\ntype Usuario = { nome: string; nivel: number };\n\nconst usuario: Usuario = { nome: "Visitante", nivel: 1 };\n\nfunction subirNivel(u: Usuario): Usuario {\n  return { ...u, nivel: u.nivel + 1 };\n}\n\nconsole.log(subirNivel(usuario));\n`,
      'package.json': JSON.stringify({ name: s, version: '1.0.0', private: true, scripts: { start: 'tsx src/app.ts', build: 'tsc' } }, null, 2) + '\n',
      'tsconfig.json': JSON.stringify({ compilerOptions: { target: 'ES2022', module: 'commonjs', strict: true, outDir: 'dist', rootDir: 'src' } }, null, 2) + '\n'
    }) },
  { id: 'py', name: 'Python', c: '#4b8bbe', rt: 'Python 3', check: ['python --version', 'Python 3'], install: { winget: 'Python.Python.3.12' },
    files: (n) => ({
      'src/main.py': `# ${n}\ndef saudacao(nome):\n    return f"Olá, {nome}! Seu projeto está pronto."\n\n\nprint(saudacao("mundo"))\nprint("Soma:", sum([1, 2, 3, 4]))\n`,
      'requirements.txt': ''
    }) },
  { id: 'django', name: 'Django', c: '#44b78b', rt: 'Python 3 + Django', check: ['python --version', 'Python 3'], install: { winget: 'Python.Python.3.12' }, web: true,
    files: (n) => ({
      'requirements.txt': 'django>=5.0\n',
      'templates/index.html': `{% load static %}\n<!DOCTYPE html>\n<html lang="pt-BR">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>${n}</title>\n  <link rel="stylesheet" href="{% static 'style.css' %}">\n</head>\n<body>\n  <main>\n    <h1>${n}</h1>\n    <p>Seu site Django está no ar pelo NEXCODE.</p>\n  </main>\n</body>\n</html>\n`,
      'static/style.css': `body {\n  margin: 0;\n  min-height: 100vh;\n  display: grid;\n  place-items: center;\n  font-family: system-ui, sans-serif;\n  background: #0B1120;\n  color: #E2E8F0;\n}\n\nh1 {\n  color: #44b78b;\n}\n`
    }) },
  { id: 'php', name: 'PHP', c: '#8892bf', rt: 'PHP 8', check: ['php --version', 'PHP \\d'], install: { winget: 'PHP.PHP.8.3' },
    files: (n) => ({ 'index.php': `<?php\n// ${n}\n$nome = "mundo";\necho "Olá, $nome! Seu projeto está pronto.";\n` }) },
  { id: 'go', name: 'Go', c: '#00add8', rt: 'Go', check: ['go version', 'go\\d'], install: { winget: 'GoLang.Go' },
    files: (n, s) => ({ 'main.go': `// ${n}\npackage main\n\nimport "fmt"\n\nfunc main() {\n\tfmt.Println("Olá, mundo! Seu projeto está pronto.")\n}\n`, 'go.mod': `module ${s}\n\ngo 1.23\n` }) },
  { id: 'cs', name: 'C#', c: '#9b6bd6', rt: '.NET SDK', check: ['dotnet --version', '^\\d'], install: { winget: 'Microsoft.DotNet.SDK.8' },
    files: (n, s) => ({ 'Program.cs': `// ${n}\nusing System;\n\nConsole.WriteLine("Olá, mundo! Seu projeto está pronto.");\n`, [`${s}.csproj`]: `<Project Sdk="Microsoft.NET.Sdk">\n  <PropertyGroup>\n    <OutputType>Exe</OutputType>\n    <TargetFramework>net8.0</TargetFramework>\n    <ImplicitUsings>enable</ImplicitUsings>\n    <Nullable>enable</Nullable>\n  </PropertyGroup>\n</Project>\n` }) },
  { id: 'java', name: 'Java', c: '#e2574c', rt: 'JDK 21', check: ['java -version', 'version'], install: { winget: 'EclipseAdoptium.Temurin.21.JDK' },
    files: (n) => ({ 'src/Main.java': `// ${n}\npublic class Main {\n    public static void main(String[] args) {\n        System.out.println("Olá, mundo! Seu projeto está pronto.");\n    }\n}\n` }) },
  { id: 'kotlin', name: 'Kotlin', c: '#a97bff', rt: 'Kotlin', check: ['kotlinc -version', 'kotlin'], install: { url: 'https://kotlinlang.org/docs/command-line.html' },
    files: (n) => ({ 'src/Main.kt': `// ${n}\nfun main() {\n    val nome = "mundo"\n    println("Olá, $nome! Seu projeto está pronto.")\n}\n` }) },
  { id: 'dart', name: 'Dart/Flutter', c: '#40c4ff', rt: 'Flutter SDK', check: ['flutter --version', 'Flutter'], install: { url: 'https://docs.flutter.dev/get-started/install/windows' },
    files: (n, s) => ({ 'lib/main.dart': `// ${n}\nimport 'package:flutter/material.dart';\n\nvoid main() => runApp(const MeuApp());\n\nclass MeuApp extends StatelessWidget {\n  const MeuApp({super.key});\n\n  @override\n  Widget build(BuildContext context) {\n    return const MaterialApp(\n      home: Scaffold(body: Center(child: Text('Olá, mundo!'))),\n    );\n  }\n}\n`, 'pubspec.yaml': `name: ${s.replace(/-/g, '_').toLowerCase()}\ndescription: ${n}\nversion: 1.0.0\n\nenvironment:\n  sdk: ">=3.0.0 <4.0.0"\n\ndependencies:\n  flutter:\n    sdk: flutter\n\nflutter:\n  uses-material-design: true\n` }) },
  { id: 'cpp', name: 'C++', c: '#659ad2', rt: 'g++ (MSYS2)', check: ['g++ --version', 'g\\+\\+|gcc'], install: { url: 'https://www.msys2.org/' },
    files: (n) => ({ 'src/main.cpp': `// ${n}\n#include <iostream>\n\nint main() {\n    std::cout << "Olá, mundo! Seu projeto está pronto." << std::endl;\n    return 0;\n}\n` }) },
  { id: 'rs', name: 'Rust', c: '#dea584', rt: 'Rust (cargo)', check: ['cargo --version', 'cargo'], install: { winget: 'Rustlang.Rustup' },
    files: (n, s) => ({ 'src/main.rs': `// ${n}\nfn main() {\n    let nome = "mundo";\n    println!("Olá, {}! Seu projeto está pronto.", nome);\n}\n`, 'Cargo.toml': `[package]\nname = "${s.replace(/[^a-z0-9_-]/gi, '-').toLowerCase()}"\nversion = "0.1.0"\nedition = "2021"\n` }) }
];

/* Pares de linguagens que funcionam no mesmo projeto */
const PAIRS = ['django-py', 'django-html', 'django-js', 'html-js', 'html-ts', 'html-php', 'html-py', 'html-cs', 'html-go', 'js-ts', 'js-py', 'js-php', 'js-go', 'java-kotlin', 'dart-kotlin'];
const MOBILE_OK = ['dart', 'kotlin', 'java', 'js', 'ts', 'html'];
const STACKS = [
  { n: 'Site', plat: 'both', l: ['html', 'js'] },
  { n: 'Site com PHP', plat: 'both', l: ['html', 'js', 'php'] },
  { n: 'Web com Python', plat: 'both', l: ['html', 'js', 'py'] },
  { n: 'Site com Django', plat: 'both', l: ['django', 'py', 'html', 'js'] },
  { n: 'App desktop (Electron)', plat: 'desktop', l: ['html', 'js', 'ts'] },
  { n: 'App Android', plat: 'mobile', l: ['kotlin', 'java'] },
  { n: 'App Flutter', plat: 'both', l: ['dart', 'kotlin'] },
  { n: 'Script Python', plat: 'desktop', l: ['py'] }
];

const EXTS = [
  { id: 'ai', n: 'NEX IA', d: 'Corrige erros com a IA pela lâmpada (Ctrl+.) e explica o código', f: '*', c: '#A78BFA', ia: 1, ic: '<path d="M11 3l1.9 5.4L18.3 10l-5.4 1.9L11 17.3l-1.9-5.4L3.7 10l5.4-1.6z" fill="currentColor" stroke="none"/><path d="M18 14.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" fill="currentColor" stroke="none"/>' },
  { id: 'git', n: 'Git no editor', d: 'Marca na margem as linhas novas, alteradas e apagadas desde o último commit', f: '*', c: '#f05133', ic: '<circle cx="7" cy="6" r="2.2"/><circle cx="7" cy="18" r="2.2"/><circle cx="17" cy="8.5" r="2.2"/><path d="M7 8.2v7.6M17 10.7c0 3.6-3.6 4.2-8.6 5.8"/>' },
  { id: 'icons', n: 'Ícones de arquivos', d: 'Ícones para Docker, Vite, Tailwind, tsconfig e mais, e pastas com símbolo', f: '*', c: '#06B6D4', ic: '<rect x="4" y="4" width="7" height="7" rx="1.6"/><rect x="13" y="4" width="7" height="7" rx="3.5"/><rect x="4" y="13" width="7" height="7" rx="1.6"/><path d="M16.5 13l3.5 6.5h-7z"/>' },
  { id: 'prettier', n: 'Prettier', d: 'Formata JS, TS, HTML, CSS, JSON, Markdown e YAML ao salvar', f: ['js', 'ts', 'html'], c: '#c596c7', ic: '<path d="M5 6h9M5 10h14M5 14h7M5 18h11"/><circle cx="18" cy="6" r="1" fill="currentColor"/><circle cx="16" cy="14" r="1" fill="currentColor"/>' },
  { id: 'eslint', n: 'ESLint', d: 'Aponta erros e más práticas no JavaScript enquanto você digita', f: ['js'], c: '#8080f2', ic: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5M7.8 10.6l1.9 1.9 3.6-3.8"/>' },
  { id: 'live', n: 'Recarregar ao vivo', d: 'Ao salvar o CSS, o site atualiza o estilo sem recarregar a página', f: ['html'], c: '#e96d3f', ic: '<path d="M19 12a7 7 0 1 1-2.1-5"/><path d="M19.6 3.8v4.6H15"/><path d="M12.6 8.3l-2.4 4.1h3.2l-2.5 4.3"/>' },
  { id: 'ruff', n: 'Ruff', d: 'Verifica e formata Python (instalado sozinho na primeira vez)', f: ['py', 'django'], c: '#d7a82c', ic: '<path d="M13.5 2L5 13.5h6.2L10 22l9-12.2h-6.3z" fill="currentColor" stroke="none"/>' },
  { id: 'djangox', n: 'Django Tools', d: 'Snippets de template ({% %}) e comandos do manage.py na paleta', f: ['django'], c: '#44b78b', ic: '<text x="12" y="15.6" text-anchor="middle" font-family="Segoe UI,system-ui,sans-serif" font-size="9.5" font-weight="800" fill="currentColor" stroke="none">{%}</text>' },
  { id: 'venv', n: 'Ambientes Python', d: 'Cria a .venv, instala o requirements.txt e ativa nos terminais', f: ['py', 'django'], c: '#4b8bbe', ic: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>' },
  { id: 'flutter', n: 'Flutter Tools', d: 'Comandos para rodar, gerar APK e snippets de widgets', f: ['dart'], c: '#40c4ff', ic: '<rect x="7" y="2.5" width="10" height="19" rx="2.2"/><path d="M13 6.8l-2.8 4.8h3.6l-2.6 4.9"/>' },
  { id: 'android', n: 'Android Toolkit', d: 'Comandos do Gradle: gerar APK, instalar no celular, emuladores', f: ['kotlin', 'java'], p: 'mobile', c: '#3ddc84', ic: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.2"/><path d="M12 7v7M9 11l3 3 3-3M10 18h4"/>' },
  { id: 'electron', n: 'Electron Starter', d: 'Transforma o site em app de desktop e gera o instalador .exe', f: ['js', 'ts', 'html'], p: 'desktop', c: '#47848f', ic: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4M7 8h4"/>' },
  { id: 'dotnet', n: '.NET Tools', d: 'Comandos dotnet run, build, test, watch e pacotes NuGet', f: ['cs'], c: '#9b6bd6', ic: '<text x="12" y="15" text-anchor="middle" font-family="Segoe UI,system-ui,sans-serif" font-size="6.8" font-weight="800" fill="currentColor" stroke="none">.NET</text>' },
  { id: 'rust', n: 'Rust Tools', d: 'Erros do cargo check ao salvar, rustfmt e comandos do cargo', f: ['rs'], c: '#dea584', ic: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M5.5 18.5l2.1-2.1M16.4 7.6l2.1-2.1"/>' },
  { id: 'gotools', n: 'Go Tools', d: 'gofmt ao salvar, go vet aponta erros e comandos do Go', f: ['go'], c: '#00add8', ic: '<text x="12" y="15.6" text-anchor="middle" font-family="Segoe UI,system-ui,sans-serif" font-size="9" font-weight="800" fill="currentColor" stroke="none">GO</text>' },
  { id: 'cppb', n: 'C/C++ Build', d: 'Mostra erros de compilação ao salvar e compila e roda o arquivo', f: ['cpp'], c: '#659ad2', ic: '<text x="12" y="15" text-anchor="middle" font-family="Segoe UI,system-ui,sans-serif" font-size="7.6" font-weight="800" fill="currentColor" stroke="none">C++</text>' },
  { id: 'phps', n: 'PHP Tools', d: 'Checa a sintaxe ao salvar e inicia o servidor do PHP', f: ['php'], c: '#8892bf', ic: '<rect x="4" y="4" width="16" height="7" rx="1.6"/><rect x="4" y="13" width="16" height="7" rx="1.6"/><path d="M8 7.5h.01M8 16.5h.01M12 7.5h4M12 16.5h4"/>' },
  { id: 'rest', n: 'Cliente REST', d: 'Testa APIs com arquivos .http: clique em "Enviar pedido" e veja a resposta', f: [], c: '#F59E0B', ic: '<path d="M4 8h14M14.5 4.5L18 8l-3.5 3.5M20 16H6M9.5 12.5L6 16l3.5 3.5"/>' },
  { id: 'supa', n: 'Supabase', d: 'Vê as tabelas e os dados do seu banco Supabase no editor', f: [], c: '#3ecf8e', ic: '<ellipse cx="12" cy="6" rx="7" ry="2.8"/><path d="M5 6v12c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8V6M5 12c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8"/>' },
  { id: 'todo', n: 'Tarefas TODO', d: 'Junta todos os TODO e FIXME do projeto numa lista e destaca no código', f: [], c: '#e2b93d', ic: '<path d="M4 6.5l1.6 1.6L8.6 5M4 12.5l1.6 1.6 3-3.1M5 18.5h3M11 7h9M11 13h9M11 19h9"/>' }
];

/* Temas completos: interface (ui), código (syn) e terminal */
const DARK_ANSI = { black: '#1e293b', red: '#EF4444', green: '#22C55E', yellow: '#F59E0B', blue: '#3b82f6', magenta: '#A78BFA', cyan: '#06B6D4', white: '#E2E8F0', brightBlack: '#64748b', brightRed: '#f87171', brightGreen: '#4ade80', brightYellow: '#fbbf24', brightBlue: '#60a5fa', brightMagenta: '#c4b5fd', brightCyan: '#22d3ee', brightWhite: '#f8fafc' };
const LIGHT_ANSI = { black: '#000000', red: '#cd3131', green: '#107c10', yellow: '#949800', blue: '#0451a5', magenta: '#bc05bc', cyan: '#0598bc', white: '#555555', brightBlack: '#666666', brightRed: '#cd3131', brightGreen: '#14ce14', brightYellow: '#b5ba00', brightBlue: '#0451a5', brightMagenta: '#bc05bc', brightCyan: '#0598bc', brightWhite: '#a5a5a5' };
const THEMES = [
  { id: 'nexcode', n: 'NEXCODE Escuro', type: 'dark',
    ui: { bg: '#0B1120', p1: '#111827', p2: '#162033', p3: '#1d2a42', ln: '#263449', ink: '#E2E8F0', mute: '#8b98ad', acc: '#2563EB', acc2: '#06B6D4', sel: '#1E3A5F', status: '#2563EB', statusInk: '#ffffff' },
    syn: { bg: '#0B1120', fg: '#E2E8F0', kw: '#5B8DEF', ctl: '#A78BFA', str: '#4ADE80', num: '#F59E0B', com: '#5B6B84', fn: '#22D3EE', type: '#38BDF8', vr: '#E2E8F0', tag: '#5B8DEF', attr: '#22D3EE', ln: '#415069', sel: '#1E3A5F' } },
  { id: 'nexcode-claro', n: 'NEXCODE Claro', type: 'light',
    ui: { bg: '#F8FAFC', p1: '#FFFFFF', p2: '#F1F5F9', p3: '#E2E8F0', ln: '#D9E1EC', ink: '#0F172A', mute: '#64748B', acc: '#2563EB', acc2: '#0891B2', sel: '#DBEAFE', status: '#2563EB', statusInk: '#ffffff' },
    syn: { bg: '#FFFFFF', fg: '#0F172A', kw: '#1D4ED8', ctl: '#7C3AED', str: '#15803D', num: '#C2410C', com: '#8492A7', fn: '#0E7490', type: '#0369A1', vr: '#0F172A', tag: '#1D4ED8', attr: '#0E7490', ln: '#A2ACBA', sel: '#DBEAFE' } },
  { id: 'escuro-classico', n: 'Escuro Clássico (estilo VS Code)', type: 'dark',
    ui: { bg: '#1E1E1E', p1: '#252526', p2: '#2A2D2E', p3: '#37373D', ln: '#3C3C3C', ink: '#CCCCCC', mute: '#9D9D9D', acc: '#0E639C', acc2: '#0078D4', sel: '#04395E', status: '#007ACC', statusInk: '#ffffff', title: '#3C3C3C' },
    syn: { bg: '#1E1E1E', fg: '#D4D4D4', kw: '#569CD6', ctl: '#C586C0', str: '#CE9178', num: '#B5CEA8', com: '#6A9955', fn: '#DCDCAA', type: '#4EC9B0', vr: '#9CDCFE', tag: '#569CD6', attr: '#9CDCFE', ln: '#858585', sel: '#264F78' } },
  { id: 'claro-classico', n: 'Claro Clássico (estilo VS Code)', type: 'light',
    ui: { bg: '#FFFFFF', p1: '#F3F3F3', p2: '#E8E8E8', p3: '#E4E6F1', ln: '#E5E5E5', ink: '#3B3B3B', mute: '#6F6F6F', acc: '#005FB8', acc2: '#005FB8', sel: '#E4E6F1', status: '#007ACC', statusInk: '#ffffff', title: '#DDDDDD' },
    syn: { bg: '#FFFFFF', fg: '#000000', kw: '#0000FF', ctl: '#AF00DB', str: '#A31515', num: '#098658', com: '#008000', fn: '#795E26', type: '#267F99', vr: '#001080', tag: '#800000', attr: '#E50000', ln: '#237893', sel: '#ADD6FF' } },
  { id: 'mare', n: 'Maré', type: 'dark',
    ui: { bg: '#0f1d20', p1: '#13262a', p2: '#183035', p3: '#1f3c42', ln: '#28474d', ink: '#d6ebe8', mute: '#86a5a1', acc: '#1C8179', acc2: '#4cc2b8', sel: '#1d3e44', status: '#1C8179', statusInk: '#ffffff' },
    syn: { bg: '#0f1d20', fg: '#d6ebe8', kw: '#4cc2b8', ctl: '#e4a3d0', str: '#f2a86a', num: '#ef8fae', com: '#5f7f7b', fn: '#9fd3ff', type: '#7fe0c8', vr: '#d6ebe8', tag: '#4cc2b8', attr: '#9fd3ff', ln: '#3f5956', sel: '#1d3438' } },
  { id: 'brasa', n: 'Brasa', type: 'dark',
    ui: { bg: '#1a1614', p1: '#211c19', p2: '#2a231f', p3: '#352b26', ln: '#3d322c', ink: '#ecdfd5', mute: '#a8978b', acc: '#c2410c', acc2: '#ff7a59', sel: '#4a2e22', status: '#c2410c', statusInk: '#ffffff' },
    syn: { bg: '#1a1614', fg: '#ecdfd5', kw: '#ff7a59', ctl: '#f0a6ca', str: '#a5d67e', num: '#f4c152', com: '#85776d', fn: '#70c6ff', type: '#ffb38a', vr: '#ecdfd5', tag: '#ff7a59', attr: '#70c6ff', ln: '#5e5047', sel: '#3a2a23' } },
  { id: 'grafite', n: 'Grafite', type: 'dark',
    ui: { bg: '#17181c', p1: '#1d1e23', p2: '#24262c', p3: '#2e3038', ln: '#34363f', ink: '#e4e5e9', mute: '#9a9ca6', acc: '#CE3F64', acc2: '#ff6f91', sel: '#3a2a33', status: '#CE3F64', statusInk: '#ffffff' },
    syn: { bg: '#17181c', fg: '#e4e5e9', kw: '#ff6f91', ctl: '#c9a0ff', str: '#b6e388', num: '#ffd166', com: '#6c707b', fn: '#77c1ff', type: '#7fdbca', vr: '#e4e5e9', tag: '#ff6f91', attr: '#77c1ff', ln: '#50535D', sel: '#2a2c33' } },
  { id: 'alto-contraste', n: 'Alto Contraste', type: 'dark',
    ui: { bg: '#000000', p1: '#000000', p2: '#0c0c0c', p3: '#1a1a1a', ln: '#6FC3DF', ink: '#FFFFFF', mute: '#d0d0d0', acc: '#F38518', accInk: '#000000', acc2: '#F38518', sel: '#0f4a85', status: '#000000', statusInk: '#ffffff' },
    syn: { bg: '#000000', fg: '#FFFFFF', kw: '#569CD6', ctl: '#C586C0', str: '#CE9178', num: '#B5CEA8', com: '#7CA668', fn: '#DCDCAA', type: '#4EC9B0', vr: '#9CDCFE', tag: '#569CD6', attr: '#9CDCFE', ln: '#FFFFFF', sel: '#0f4a85' } },
  { id: 'floresta', n: 'Floresta', type: 'dark',
    ui: { bg: '#0E1A14', p1: '#13221A', p2: '#182B21', p3: '#20372A', ln: '#284434', ink: '#DDEBE1', mute: '#8AA394', acc: '#27854C', acc2: '#7BD389', sel: '#1E4A32', status: '#237A47', statusInk: '#ffffff' },
    syn: { bg: '#0E1A14', fg: '#DDEBE1', kw: '#7BD389', ctl: '#C3E88D', str: '#E6C07B', num: '#F2A65A', com: '#5F7A69', fn: '#8FD3C1', type: '#A6E3A1', vr: '#DDEBE1', tag: '#7BD389', attr: '#E6C07B', ln: '#3E5849', sel: '#1E4A32' } },
  { id: 'ameixa', n: 'Ameixa', type: 'dark',
    ui: { bg: '#17111F', p1: '#1D1627', p2: '#251C31', p3: '#2F243D', ln: '#3A2D4B', ink: '#ECE3F5', mute: '#A091B3', acc: '#8F56D3', acc2: '#F15BB5', sel: '#3D2A57', status: '#7B3FC4', statusInk: '#ffffff' },
    syn: { bg: '#17111F', fg: '#ECE3F5', kw: '#C792EA', ctl: '#F15BB5', str: '#A6E3A1', num: '#FFB86C', com: '#75668A', fn: '#82AAFF', type: '#FFCB6B', vr: '#ECE3F5', tag: '#F15BB5', attr: '#C792EA', ln: '#5A4C6A', sel: '#3D2A57' } },
  { id: 'cafe', n: 'Café', type: 'dark',
    ui: { bg: '#1B1613', p1: '#221B17', p2: '#2A221D', p3: '#352A23', ln: '#43352C', ink: '#EEE2D6', mute: '#A8968A', acc: '#9C663D', acc2: '#E8B76B', sel: '#4A3526', status: '#9C5F33', statusInk: '#ffffff' },
    syn: { bg: '#1B1613', fg: '#EEE2D6', kw: '#E8B76B', ctl: '#D98E73', str: '#A9C77E', num: '#E39B6B', com: '#7A6A5E', fn: '#8FB8C9', type: '#E8B76B', vr: '#EEE2D6', tag: '#D98E73', attr: '#E8B76B', ln: '#605044', sel: '#4A3526' } },
  { id: 'meia-noite', n: 'Meia-noite', type: 'dark',
    ui: { bg: '#06070B', p1: '#0B0D14', p2: '#11141E', p3: '#181C2A', ln: '#1F2433', ink: '#E4E7F2', mute: '#878EA6', acc: '#5865F2', acc2: '#8B95FF', sel: '#232B52', status: '#3B44C9', statusInk: '#ffffff' },
    syn: { bg: '#06070B', fg: '#E4E7F2', kw: '#8B95FF', ctl: '#C792EA', str: '#7EE2B8', num: '#FFB86C', com: '#5E6680', fn: '#6CC4FF', type: '#FFD580', vr: '#E4E7F2', tag: '#8B95FF', attr: '#6CC4FF', ln: '#44495C', sel: '#232B52' } },
  { id: 'papel', n: 'Papel', type: 'light',
    ui: { bg: '#FBF7EF', p1: '#F3EDE2', p2: '#EBE3D5', p3: '#E1D7C5', ln: '#D6CAB5', ink: '#2F2A24', mute: '#6E6457', acc: '#B4562D', acc2: '#8A5A2B', sel: '#EAD9BF', status: '#9A4A26', statusInk: '#ffffff' },
    syn: { bg: '#FBF7EF', fg: '#2F2A24', kw: '#A0422A', ctl: '#8B3F8E', str: '#4A7225', num: '#9C4F00', com: '#857866', fn: '#2B6A8E', type: '#7A5A00', vr: '#2F2A24', tag: '#A0422A', attr: '#4A7225', ln: '#B2A590', sel: '#EAD9BF' } },
  { id: 'manha', n: 'Manhã', type: 'light',
    ui: { bg: '#F6F8FB', p1: '#EDF1F6', p2: '#E3E9F1', p3: '#D7DFEA', ln: '#CBD5E2', ink: '#1C2533', mute: '#5A677A', acc: '#0B72D9', acc2: '#0E9F8E', sel: '#CFE2F7', status: '#0B5FB5', statusInk: '#ffffff' },
    syn: { bg: '#F6F8FB', fg: '#1C2533', kw: '#0B5FB5', ctl: '#8B3FC4', str: '#137A3E', num: '#A84705', com: '#768296', fn: '#0A7064', type: '#8A5C00', vr: '#1C2533', tag: '#0B5FB5', attr: '#0A7064', ln: '#9CA8B9', sel: '#CFE2F7' } },
  { id: 'sao-joao', n: 'Noite de São João', type: 'dark',
    ui: { bg: '#15111F', p1: '#1C1729', p2: '#241D35', p3: '#2F2644', ln: '#3A3052', ink: '#EDE6F7', mute: '#A196B8', acc: '#C2410C', acc2: '#FFB347', sel: '#3D2E59', status: '#B33D0C', statusInk: '#ffffff' },
    syn: { bg: '#15111F', fg: '#EDE6F7', kw: '#FF8A4C', ctl: '#F06BA8', str: '#F5D06B', num: '#FF9E7A', com: '#7D7296', fn: '#7FD4FF', type: '#C4A7FF', vr: '#EDE6F7', tag: '#FF8A4C', attr: '#F5D06B', ln: '#5A4F72', sel: '#3D2E59' } },
  { id: 'amazonia', n: 'Amazônia', type: 'dark',
    ui: { bg: '#0C1512', p1: '#111D19', p2: '#172721', p3: '#1F332B', ln: '#2A4237', ink: '#E2EFE8', mute: '#8FA89B', acc: '#0F7A55', acc2: '#3DDC97', sel: '#1D4535', status: '#0D6B4A', statusInk: '#ffffff' },
    syn: { bg: '#0C1512', fg: '#E2EFE8', kw: '#3DDC97', ctl: '#E59BE6', str: '#E8C468', num: '#FF9F6E', com: '#61806F', fn: '#6CC6FF', type: '#A8E06A', vr: '#E2EFE8', tag: '#3DDC97', attr: '#E8C468', ln: '#3D5A4C', sel: '#1D4535' } },
  { id: 'ipanema', n: 'Ipanema', type: 'dark',
    ui: { bg: '#0B1A26', p1: '#0F2231', p2: '#142B3D', p3: '#1B374D', ln: '#25465F', ink: '#E4EEF5', mute: '#8EA6B8', acc: '#C2410C', acc2: '#FF8A65', sel: '#1E4560', status: '#0E5A86', statusInk: '#ffffff' },
    syn: { bg: '#0B1A26', fg: '#E4EEF5', kw: '#FF8A65', ctl: '#F7A8C8', str: '#F2D49B', num: '#7FDBCA', com: '#5F7C91', fn: '#5CC8FF', type: '#9FD6A8', vr: '#E4EEF5', tag: '#FF8A65', attr: '#F2D49B', ln: '#3B5870', sel: '#1E4560' } },
  { id: 'neon-paulista', n: 'Neon Paulista', type: 'dark',
    ui: { bg: '#0D0B14', p1: '#13101D', p2: '#1A1628', p3: '#241E36', ln: '#2F2846', ink: '#F1EEFA', mute: '#9C95B5', acc: '#C026D3', acc2: '#22D3EE', sel: '#3B2459', status: '#A21CAF', statusInk: '#ffffff' },
    syn: { bg: '#0D0B14', fg: '#F1EEFA', kw: '#FF4FD8', ctl: '#B38CFF', str: '#5EF2C8', num: '#FFD34F', com: '#6B6488', fn: '#4FD8FF', type: '#FF8F6B', vr: '#F1EEFA', tag: '#FF4FD8', attr: '#5EF2C8', ln: '#544C74', sel: '#3B2459' } },
  { id: 'cerrado', n: 'Cerrado', type: 'dark',
    ui: { bg: '#17140F', p1: '#1E1A14', p2: '#26211A', p3: '#312A21', ln: '#3F362A', ink: '#F0E8DA', mute: '#ABA08C', acc: '#A16207', acc2: '#E3A73B', sel: '#47391F', status: '#8A5306', statusInk: '#ffffff' },
    syn: { bg: '#17140F', fg: '#F0E8DA', kw: '#E3A73B', ctl: '#E58F7A', str: '#B5CC6A', num: '#F0B37E', com: '#7D725F', fn: '#8CC4D9', type: '#D9B3E0', vr: '#F0E8DA', tag: '#E3A73B', attr: '#B5CC6A', ln: '#5A503F', sel: '#47391F' } },
  { id: 'aurora', n: 'Aurora (suave para os olhos)', type: 'dark',
    ui: { bg: '#1B1F2A', p1: '#212634', p2: '#272D3D', p3: '#303749', ln: '#3A4256', ink: '#DCE1EB', mute: '#9AA3B6', acc: '#5B6CD9', acc2: '#8FBCBB', sel: '#353D55', status: '#4A58B8', statusInk: '#ffffff' },
    syn: { bg: '#1B1F2A', fg: '#DCE1EB', kw: '#93A8E8', ctl: '#C8A2D9', str: '#A8D4A0', num: '#E6B68C', com: '#6E7891', fn: '#8FCFD9', type: '#E8CF8F', vr: '#DCE1EB', tag: '#93A8E8', attr: '#A8D4A0', ln: '#4F5870', sel: '#353D55' } },
  { id: 'carvao', n: 'Carvão (foco total)', type: 'dark',
    ui: { bg: '#121212', p1: '#181818', p2: '#1F1F1F', p3: '#282828', ln: '#333333', ink: '#E6E6E6', mute: '#9E9E9E', acc: '#2F6FEB', acc2: '#7AA7FF', sel: '#2B3A55', status: '#1F1F1F', statusInk: '#E6E6E6', title: '#181818' },
    syn: { bg: '#121212', fg: '#D9D9D9', kw: '#FFFFFF', ctl: '#FFFFFF', str: '#9CC7FF', num: '#C9C9C9', com: '#757575', fn: '#E6E6E6', type: '#BDBDBD', vr: '#D9D9D9', tag: '#FFFFFF', attr: '#9CC7FF', ln: '#555555', sel: '#2B3A55' } },
  { id: 'areia', n: 'Areia', type: 'light',
    ui: { bg: '#FAF7F1', p1: '#F2EDE3', p2: '#EAE3D6', p3: '#DFD6C5', ln: '#D4C9B5', ink: '#2B2620', mute: '#6E6556', acc: '#B4530F', acc2: '#0F766E', sel: '#F1DFC4', status: '#9A4A0D', statusInk: '#ffffff' },
    syn: { bg: '#FAF7F1', fg: '#2B2620', kw: '#A3480C', ctl: '#8E3B8E', str: '#3F7A1F', num: '#B4530F', com: '#8F8673', fn: '#0F6B64', type: '#6B4E9C', vr: '#2B2620', tag: '#A3480C', attr: '#0F6B64', ln: '#A89D88', sel: '#F1DFC4' } },
  { id: 'ceu', n: 'Céu', type: 'light',
    ui: { bg: '#F4F8FD', p1: '#FFFFFF', p2: '#EAF1FA', p3: '#DCE7F5', ln: '#CFDDEE', ink: '#14233A', mute: '#56677F', acc: '#1D63D8', acc2: '#0891B2', sel: '#D4E4FB', status: '#1D63D8', statusInk: '#ffffff' },
    syn: { bg: '#FFFFFF', fg: '#14233A', kw: '#1D4FB8', ctl: '#9333EA', str: '#047857', num: '#C2410C', com: '#7C8BA1', fn: '#0E7490', type: '#B45309', vr: '#14233A', tag: '#1D4FB8', attr: '#0E7490', ln: '#97A6BC', sel: '#D4E4FB' } },
  { id: 'algodao', n: 'Algodão', type: 'light',
    ui: { bg: '#F7F5FB', p1: '#FFFFFF', p2: '#EFEBF7', p3: '#E4DEF1', ln: '#D8D0EA', ink: '#231D33', mute: '#625A78', acc: '#7C3AED', acc2: '#DB2777', sel: '#E5DAFB', status: '#6D28D9', statusInk: '#ffffff' },
    syn: { bg: '#FFFFFF', fg: '#231D33', kw: '#6D28D9', ctl: '#BE185D', str: '#15803D', num: '#B45309', com: '#8A84A0', fn: '#0F6E8C', type: '#9A3412', vr: '#231D33', tag: '#6D28D9', attr: '#0F6E8C', ln: '#A79FBF', sel: '#E5DAFB' } }
];


/* Comando para executar cada tipo de arquivo (sep = separador de comandos do terminal) */
const RUN = {
  django: () => 'python manage.py runserver',
  py: (f) => `python "${f}"`,
  js: (f) => `node "${f}"`,
  ts: (f) => `npx tsx "${f}"`,
  java: (f) => `java "${f}"`,
  kt: (f, sep) => `kotlinc "${f}" -include-runtime -d app.jar ${sep} java -jar app.jar`,
  dart: () => 'flutter run',
  cs: () => 'dotnet run',
  cpp: (f, sep, sh) => `g++ "${f}" -o app ${sep} ${sh === 'powershell' ? '.\\app.exe' : sh === 'cmd' ? 'app.exe' : './app'}`,
  rs: () => 'cargo run',
  go: (f) => `go run "${f}"`,
  php: (f) => `php "${f}"`
};

const CHANGELOG = [
  { v: '0.9.1', date: 'dezembro de 2026', title: 'Correção do português, /prompts na NEX IA e notas melhores', items: [
    "Post-its em janela fecham junto com o NEXCODE: antes eles ficavam na tela e seguravam o programa aberto. Ao abrir o NEXCODE de novo, os que estavam abertos voltam no mesmo lugar e tamanho; o que você fechou pelo X dele não volta.",
    "Correção automática do português: enquanto você digita, ao terminar a palavra, nao vira não, voce vira você, configuracao vira configuração. Também acerta os acentos que o corretor ortográfico sugere. Funciona só em texto: comentários do código, Markdown, .txt, texto das páginas HTML, notas, mensagem de commit e NEX IA. Nomes do código, textos entre aspas, caminhos e e-mails ficam como estão.",
    "Correção que respeita você: se desfizer com Ctrl+Z ou escrever de novo a mesma palavra do seu jeito, ela fica e não é mais corrigida. Dá para desligar em Configurações, \"Corrigir o português ao digitar\".",
    "Bem-vindo de volta na abertura: o NEXCODE abre de novo no Bem-vindo. Depois de uma atualização, abre o Bem-vindo e a aba de Novidades junto, ao lado.",
    "Notas mais bonitas e confortáveis: caixa de marcar nova, o texto da tarefa usa a largura toda (os botões aparecem por cima ao passar o mouse), barra de rolagem fina e nota que se ajusta quando fica estreita, na coluna ou na janela pequena.",
    "Painel de notas com topo fixo: a busca e os filtros ficam parados e só a lista rola. A lista, a coluna ao lado do editor e o quadro não voltam mais para o topo quando você marca uma tarefa.",
    "Esconder uma nota só: na coluna ao lado do editor, cada nota tem o próprio botão de esconder (com Desfazer). O × do topo continua escondendo a coluna inteira.",
    "Comando /prompts na NEX IA: escolha a IA (ChatGPT, Claude, Gemini, Copilot, DeepSeek, Grok, Perplexity, Midjourney, DALL·E, Leonardo, Stable Diffusion, Runway, Sora ou Suno) e o tema, e a NEX IA escreve 10 prompts prontos para ela, com [colchetes] no que você deve trocar e um botão de copiar em cada um.",
    "Baixar os prompts em PDF ou TXT: embaixo da resposta do /prompts aparecem os botões para salvar no computador, em PDF para ler ou imprimir, ou em TXT para copiar e colar.",
  ] },
  { v: '0.9.0', date: 'dezembro de 2026', title: 'Notas (post-its) e correções', items: [
    "Notas (post-its): ícone novo na barra lateral. Cada nota tem título e lista de tarefas: digite e Enter para adicionar (\"!\" no começo marca como prioridade), marque como concluída, edite com clique duplo, exclua (com Desfazer), dê estrela de prioridade e arraste para mudar a ordem, tanto as tarefas (inclusive para outra nota) quanto as notas. Barra de progresso, concluídas recolhidas e busca.",
    "Cores com importância: cada cor tem nome e estrelas (Urgente, Importante, Normal, Ideia, Estudo, Pessoal), que você muda em \"Cores e importância\". Filtre por cor e ordene por importância, prazo ou mais recentes.",
    "Notas gerais e do projeto: as gerais aparecem em qualquer projeto; as do projeto ficam em .nexcode/notas.json, junto com o código.",
    "Notas fixadas ao lado do editor: no menu da nota, \"Fixar ao lado do editor\" coloca a nota numa coluna à direita, que fica aberta enquanto você programa.",
    "Post-it fora do editor: \"Abrir em janela por cima de tudo\" solta a nota na área de trabalho, por cima dos outros programas, lembrando posição e tamanho. O que você muda nela aparece na hora no NEXCODE, e o contrário também.",
    "Quadro de notas em aba: colunas A fazer, Fazendo e Feito, arrastando as notas entre elas.",
    "Prazo com lembrete: cada tarefa pode ter prazo (em 1 hora, hoje 18h, amanhã 9h ou data e hora). Na hora, aparece uma notificação do Windows; tarefas atrasadas ficam vermelhas e o ícone mostra quantas são.",
    "Tarefas a partir do código: botão direito no editor, \"Adicionar às notas\", cria a tarefa com link para o arquivo e a linha. \"Notas: importar os TODO e FIXME do código\" junta todos numa nota.",
    "Atalho rápido Ctrl+Alt+K: anota uma tarefa sem sair do que está fazendo (vai para a Caixa de entrada). As notas gerais entram no backup e sincronização da conta.",
    "Correção: o botão \"Criar token no GitHub\" não abria nada. O mesmo acontecia com \"Ver perfil no GitHub\", o botão GitHub da lista de repositórios, \"Ver esta versão no GitHub\" nas novidades, a página do Pull Request e do repositório publicado e os links da internet na prévia do Markdown e no terminal. Agora todos abrem no navegador padrão.",
    "Correção: ao editar uma célula do banco de dados, o aviso mostrava \"Salvas neste computador\" em vez de \"Salvo no banco.\".",
  ] },
  { v: '0.8.0', date: 'dezembro de 2026', title: 'Conta do GitHub, nuvem, túnel remoto, sites e temas novos', items: [
    "Menu de contas (ícone da pessoa, acima da engrenagem): como no VS Code, mostra a sua conta do GitHub com foto e nome e reúne \"Backup e sincronização das configurações\", \"Ativar alterações na nuvem\", \"Ativar acesso por túnel remoto\" e \"Conectar a um computador remoto\".",
    "Alterações na nuvem: o que você mudou e ainda não fez commit fica guardado num Gist secreto da sua conta (a cada poucos minutos e ao fechar o projeto). Ao abrir o mesmo projeto em outro computador, o NEXCODE oferece continuar de onde parou. Arquivos do .gitignore, como o .env, não vão.",
    "Acesso por túnel remoto: o computador fica acessível pela internet (túnel grátis do Cloudflare) para o projeto aberto, e o link aparece sozinho nos seus outros computadores em \"Conectar a um computador remoto\". Você edita os arquivos de lá como se estivesse aqui.",
    "Tela de novidades nova: abre depois de atualizar, com um cartão por novidade separado por assunto (GitHub, IA, Terminal, Sites, Temas…), o histórico de todas as versões ao lado, busca e link para a versão no GitHub. A tela inicial mostra só um resumo.",
    "Modelos novos de site: painel de controle (indicadores, gráfico de faturamento, pedidos com busca, filtro, ordem e páginas, novo pedido, clientes, modo escuro), blog (destaque, categorias, busca e leitura do post na página), evento (contagem regressiva, programação, ingressos, confirmação pelo WhatsApp e adicionar à agenda) e link na bio.",
    "Commit corrigido: com alterações que ainda não foram preparadas, o botão vira \"Commit de tudo\" e faz o commit de todas (antes ficava desativado sem explicar). Os arquivos abertos são salvos sozinhos antes do commit, Ctrl+Enter na mensagem também faz o commit e, na primeira vez em um computador sem nome e e-mail no Git, aparece uma janela para preencher (já com os dados da conta do GitHub), em vez do erro em inglês do Git.",
    "Conta do GitHub dentro do NEXCODE: foto e nome na barra lateral e no Controle do código-fonte, com menu para ver o perfil, os repositórios e sair. Conectar é colar um token criado no GitHub (a página já abre com as permissões certas) ou entrar pelo GitHub CLI, se estiver instalado. O token fica criptografado só neste computador.",
    "Enviar, receber, clonar, publicar no GitHub, Pull Request e sincronizar as configurações usam essa conta direto, sem depender do GitHub CLI nem do gerenciador de senhas do Windows, que eram a causa dos comandos que às vezes não funcionavam. Os erros agora dizem o que fazer (receber antes de enviar, conflito, sem internet, sem permissão no repositório, remoto SSH…).",
    "Repositórios do GitHub: aba com todos os seus repositórios (seus, de colaboração e de organizações), com busca e filtros (meus, privados, no computador). \"Baixar e abrir\" clona na sua pasta de projetos e abre no editor; os que já estão no computador abrem direto. Depois é só alterar, fazer commit e enviar.",
    "Terminal ativa o ambiente virtual do Python sozinho quando existir: .venv, venv ou env, também abrindo o terminal numa subpasta e em venv criada depois de abrir o projeto. Funciona no PowerShell, no Prompt de Comando e no Git Bash, sem digitar comando no terminal.",
    "Sites prontos refeitos: landing page com conversa de WhatsApp no topo, preços, depoimentos e dúvidas; institucional com números, serviços, galeria, formulário que envia pelo WhatsApp e mapa; cardápio com \"aberto agora\", sacola, entrega ou retirada, pagamento e troco; agendamento com escolha de profissional, dia e horário; portfólio com filtros e foto ampliada; catálogo com busca, tamanhos, sacola e pedido pelo WhatsApp. Todos com menu de celular, fotos de exemplo nas cores do cliente (é só trocar os arquivos da pasta img), dados para o Google e ícone com a inicial. Novos campos opcionais: frase principal, endereço, horário e e-mail.",
    "Criar projeto com a IA com mais qualidade: escolha a linguagem (HTML/CSS/JS, React, Next.js, Node, Python, Flask, FastAPI, Django, PHP, Java, C#, Go, Rust, Kotlin, Flutter, Godot, Electron ou deixe a IA escolher) e o que incluir (visual caprichado, login, banco de dados, testes, modo escuro, comentários para aprender). A IA faz primeiro um plano com as funcionalidades e o papel de cada arquivo, que você revisa e ajusta; depois escreve os arquivos em partes, cada uma vendo o que já foi escrito, e pede de novo o que faltar.",
    "10 temas novos: Noite de São João, Amazônia, Ipanema, Neon Paulista, Cerrado, Aurora (suave para os olhos), Carvão (foco total), Areia, Céu e Algodão. Nos temas que já existiam, o texto dos botões, os comentários e os números de linha ficaram mais fáceis de ler."
  ] },
  { v: '0.7.0', date: 'dezembro de 2026', title: 'Trabalhar junto ao vivo, banco de dados, testes, prévias e projetos criados pela IA', items: [
    "Prévia do Markdown (botão do olho no topo do arquivo ou Ctrl+Shift+M): o .md aparece formatado ao lado do código e muda enquanto você digita, com as imagens do projeto, blocos de código coloridos com o tema, tabelas, listas de tarefas, links que abrem outros .md do projeto e rolagem junto com o código. Scripts e códigos perigosos dentro do Markdown são removidos.",
    "Banco de dados (ícone do cilindro na barra lateral): SQLite, MySQL e PostgreSQL. Os arquivos .db/.sqlite do projeto e os endereços postgres:// e mysql:// do .env aparecem sozinhos; outras conexões são salvas com a senha criptografada só neste computador (botão Testar antes de salvar). Cada tabela abre numa aba com páginas de 100 linhas, ordenar pela coluna, filtro (WHERE), editar a célula com clique duplo, adicionar e excluir linhas (em tabelas com chave primária; no SQLite também pelo rowid). Aba SQL com editor, autocompletar das tabelas e Ctrl+Enter para rodar (ou só o trecho selecionado); comandos que apagam muito (DROP, TRUNCATE, DELETE/UPDATE sem WHERE) pedem confirmação. O SQLite já vem embutido, sem instalar nada.",
    "Criar projeto com a IA (tela inicial, Arquivo ou paleta): descreva o site ou app (para quem é, páginas, cores, linguagem) ou escolha uma ideia pronta, e a IA conectada no painel NEX IA monta as pastas e os arquivos completos. Antes de criar você revisa tudo: lista de arquivos com o conteúdo colorido, desmarca o que não quer, muda o nome da pasta e o local. Só depois o NEXCODE cria a pasta e abre o projeto. Caminhos perigosos (fora da pasta), arquivos gigantes e pastas como node_modules são recusados.",
    "Documentação com a NEX IA: \"NEX IA: escrever o README do projeto\" lê os arquivos principais e cria (ou atualiza) o README.md com o que é, funcionalidades, tecnologias, como instalar e rodar no Windows e a estrutura das pastas. \"NEX IA: documentar o arquivo inteiro\" (botão direito no editor) acrescenta JSDoc, docstrings ou comentários em cada função e classe sem mudar o código. As mudanças aparecem lado a lado para você aprovar.",
    "Painel de testes (ícone do frasco na barra lateral): encontra os testes do projeto (Jest, Vitest, node --test e pytest), mostra por arquivo e por grupo (describe/classe), roda todos, um arquivo ou um teste só, e mostra ✓ passou, ✗ falhou e ○ pulado com o tempo de cada um e a mensagem do erro. No código aparece \"▶ Rodar teste · passou/falhou\" em cima de cada teste e ✓/✗ na margem. Botão Parar, saída completa no painel e no canal \"Testes\" da Saída. Salvar um arquivo de teste atualiza a lista.",
    "Trabalhar junto ao vivo (ícone das pessoas na barra lateral): \"Compartilhar este projeto\" gera um link; quem estiver na mesma rede (Wi-Fi) entra direto e, com \"Criar link pela internet\", o NEXCODE abre um túnel grátis do Cloudflare para alguém de qualquer lugar (na primeira vez baixa o cloudflared). Cada um edita o mesmo arquivo ao mesmo tempo sem perder nada, vê o cursor e a seleção dos outros com nome e cor, e o convidado salva com Ctrl+S no computador do anfitrião. O anfitrião vê quem está na sessão, pode remover alguém, deixar só para ver e encerrar quando quiser. Os arquivos nunca saem do computador do anfitrião além do que é aberto, e .env, chaves e certificados não são compartilhados. O link tem uma chave secreta: só entra quem recebeu.",
    "CSV, TSV e JSON como tabela (mesmo botão): detecta o separador (vírgula, ponto e vírgula do Excel ou Tab), entende números como 1.234,56 e R$ 12,50, ordena clicando na coluna (números em ordem de número), filtra as linhas e mostra até mil linhas por vez. JSON que é uma lista de itens (ou um objeto com uma lista dentro) vira tabela."
  ] },
  { v: '0.6.1', date: 'dezembro de 2026', title: 'Correção do terminal', items: [
    "Correção: o terminal aparecia sem a linha de comando ao reabrir o projeto e depois de fechar outro terminal (só voltava criando um novo no +)."
  ] },
  { v: '0.6.0', date: 'dezembro de 2026', title: 'IA enquanto digita, Git completo, temas próprios e configurações na nuvem', items: [
    "IA enquanto digita: quando não há sugestão do NEXCODE, a IA conectada sugere o resto do código em cinza (Tab aceita). Liga em Configurações > Sugestões e correção.",
    "Formatar documento (Shift+Alt+F) em qualquer linguagem e Organizar imports (Shift+Alt+O) em JavaScript, TypeScript e Python.",
    "Recuperar alterações não salvas depois de o NEXCODE ou o PC desligar de repente, e opção de salvar ao trocar de aba ou janela.",
    "Git: mensagem de commit escrita pela IA, branch na barra de status (trocar e criar) e Pull Request no GitHub sem sair do editor.",
    "Tarefas no Explorador: seus comandos favoritos do projeto com um clique, com sugestões do package.json, Django, Python e outros.",
    "Abas fixadas, Ctrl+Shift+T reabre a aba fechada e o mapa do código mostra erros, avisos e alterações do Git.",
    "Editor de temas com prévia ao vivo e aviso de contraste; exportar e importar temas.",
    "Configurações mostram o que você mudou (volta ao padrão com um clique), atalhos avisam repetidos e importam do VS Code, e um tour para quem está começando.",
    "Configurações na nuvem pela sua conta do GitHub (Gist secreto): tema, atalhos e extensões em todos os seus computadores.",
    "Projetos com até 150 mil arquivos (antes parava em 5 mil sem avisar) e arquivos de até 50 MB abrem sem travar."
  ] },
  { v: '0.5.2', date: 'dezembro de 2026', title: 'Tela inicial nova, Git com um clique e ferramentas do projeto', items: [
    "Tela inicial nova com \"Continuar de onde parou\" (último projeto e arquivos abertos), recentes com linguagens e atalhos para criar, abrir e clonar.",
    "Estrutura do arquivo no Explorador: funções, classes, seções e seletores do arquivo aberto, com filtro e clique para ir até o item.",
    "Clonar do GitHub e Publicar no GitHub com um clique (cria o repositório e envia tudo).",
    "Pacotes do projeto: npm e pip numa aba, com versão instalada, atualizações e instalar/remover.",
    "Editor do .env com senhas escondidas, completar pelo .env.example e aviso do .gitignore.",
    "Comparar dois arquivos lado a lado, buscar no terminal (Ctrl+F) e Modo foco (Ctrl+K Z).",
    "6 temas novos: Floresta, Ameixa, Café, Meia-noite, Papel e Manhã.",
    "Relatar problema (menu Ajuda): gera um relatório sem chaves nem senhas para enviar.",
    "Terminais voltam ao reabrir o projeto, o programa abre mais rápido e as atualizações ficaram mais leves."
  ] },
  { v: '0.5.1', date: 'dezembro de 2026', title: '▶ Executar inteligente e arquivos em qualquer codificação', items: [
    "▶ Executar inteligente: analisa o projeto para saber o que rodar (Django, npm run dev do Vite/React/Next, Flask, FastAPI, Streamlit, o main.py do Python, Go, Rust, .NET, Flutter, PHP e sites). Editar um módulo roda o programa principal; scripts soltos rodam sozinhos.",
    "O ▶ mostra antes o que vai rodar (na barra de status, ex.: ▶ npm run dev), e o ▾ ao lado dele lista tudo o que dá para executar, deixa escolher e salvar no projeto ou usar um comando personalizado.",
    "Comandos do projeto rodam no terminal ▶ Executar, que reinicia a cada ▶, e o navegador abre sozinho quando o servidor mostra o endereço.",
    "Arquivos em UTF-16 e ANSI (Windows-1252) abrem certo, sem números e símbolos estranhos, inclusive ao arrastar de fora do projeto, e são salvos na mesma codificação.",
    "Arquivos binários (Word, PDF, planilhas, zip, programas) mostram uma aba com Abrir no programa padrão em vez de texto embaralhado.",
    "Procurar atualizações mostra a última versão publicada e a hora da busca."
  ] },
  { v: '0.5.0', date: 'dezembro de 2026', title: 'Depurar, editar fotos, outras IAs e extensões de verdade', items: [
    "Abrir qualquer arquivo sem abrir pasta (Ctrl+O; Abrir pasta agora é Ctrl+Alt+O): o arquivo abre numa aba própria, salva, roda com F5 e volta ao reabrir o NEXCODE.",
    "Editor de fotos: brilho, contraste, luz, sombras, saturação, temperatura e nitidez; girar, espelhar e cortar; remover fundo automático (cor ou IA que roda no computador) ou manual com borracha, restaurar e varinha.",
    "Sugestões no terminal enquanto digita: o resto do comando aparece em cinza e o Tab completa, com base no histórico, scripts do package.json, git, npm, pip, Django e arquivos do projeto.",
    "Pontos de parada (bolinha vermelha, F9) e Executar e Depurar com visual novo para JavaScript, TypeScript, Python e Django: variáveis, observação, pilha de chamadas e passo a passo (Ctrl+F5 inicia).",
    "Atualizações de verdade: Procurar atualizações mostra o progresso do download e as novidades, e o botão Reiniciar e atualizar instala.",
    "NEX IA com outras IAs: Claude, ChatGPT, Gemini, DeepSeek, Groq, OpenRouter, Ollama (no seu computador, grátis) ou outro serviço compatível com a OpenAI.",
    "Extensões do NEXCODE funcionando de verdade: Prettier, ESLint, Ruff, Git na margem, Tarefas TODO, Cliente REST (.http), Supabase, CSS ao vivo, ícones extras, Go, Rust, C/C++, PHP, Django, .venv, Flutter, Android, Electron e .NET, com ícones e descrições novos.",
    "Extensões do VS Code pela Open VSX: temas, ícones, snippets e linguagens funcionam; as que só rodam código ativam o equivalente embutido do NEXCODE."
  ] },
  { v: '0.4.4', date: 'dezembro de 2026', title: 'Entender o código, substituir no projeto e linha do tempo', items: [
    "Entender o código de verdade: ir para definição (F12), espiar definição (Alt+F12), ver onde é usado (Shift+F12) e renomear em todo o projeto (F2) em JavaScript/TypeScript (todos os arquivos do projeto entram na análise) e em Python (com o Jedi, instalado sozinho na primeira vez, usando o .venv do projeto). Autocompletar do Python entende o código (métodos de classes, funções de outros arquivos, bibliotecas instaladas).",
    "Pesquisar e substituir em todos os arquivos: maiúsculas/minúsculas, palavra inteira, expressão regular e filtro de arquivos; prévia de cada troca (antes riscado, depois em verde), escolher quais ocorrências trocar, ver o arquivo lado a lado antes de aplicar e substituir por arquivo.",
    "Vários cursores: Ctrl+D seleciona a próxima ocorrência para editar todas juntas (corrigido: antes só a primeira mudava), Ctrl+K Ctrl+D pula uma, Ctrl+Shift+L seleciona todas, Ctrl+U desfaz o último cursor, Ctrl+Alt+↑/↓ e Alt+clique adicionam cursores.",
    "Linha do tempo do arquivo (no Explorador ou botão direito no editor): versões salvas automaticamente ao abrir, ao salvar, antes de substituir, antes da NEX IA alterar e antes de restaurar, mesmo sem Git. Clique para comparar com o atual e ↺ para restaurar.",
    "Otimizar imagens: botão direito numa imagem ou pasta > \"Otimizar imagens…\" converte para WebP e/ou reduz a largura e a qualidade, mostra quanto diminuiu e troca o nome da imagem no código (foto.jpg → foto.webp).",
    "Novo projeto em 3 etapas (o que criar, detalhes, ajustes finais), com miniaturas reais dos modelos e um resumo antes de criar.",
    "Correção: celular e tablet do Visualizar site agora rolam e aceitam cliques em links e botões (antes ficavam como uma imagem); arrastar continua pela borda do aparelho.",
    "Correção: depois de instalar ou atualizar, o NEXCODE não reabre o último projeto (como um projeto que estava aberto em outro editor); a versão de desenvolvimento usa configurações separadas da instalada.",
    "Instalador: ao escolher o local da instalação, a pasta NEXCODE é criada sozinha dentro do local escolhido (o campo já mostra o caminho final), sem precisar criar pasta antes."
  ] },
  { v: '0.4.3', date: 'dezembro de 2026', title: 'NEX IA, modelos para clientes e novo instalador', items: [
    "NEX IA de verdade (Claude, da Anthropic): painel de conversa que lê o projeto, procura no código, vê os erros do painel Problemas, propõe alterações com comparação lado a lado e só aplica depois do seu \"Aplicar\". Também roda comandos no terminal, sempre pedindo antes. No editor, botão direito > Explicar / Corrigir / Criar testes; nos erros do terminal, \"Explicar com a NEX IA\". A chave de API fica criptografada no computador.",
    "Modelos de site para clientes no Novo projeto: landing page, institucional, cardápio (pedido montado e enviado pelo WhatsApp), agendamento (serviço, dia e horário pelo WhatsApp), portfólio e catálogo com filtros. Nome, WhatsApp, cidade, Instagram e cores do cliente já entram no site, com prévia ao vivo antes de criar.",
    "Correção: excluir a pasta do projeto pelo Explorador do Windows agora fecha o projeto no NEXCODE (perguntando antes se houver alterações não salvas) e a pasta não é mais recriada. Arquivos alterados, criados ou apagados fora do NEXCODE aparecem na hora.",
    "Correção: depois de instalar, o NEXCODE abre limpo, sem reabrir projetos de teste; \"Fechar pasta\" faz a próxima abertura começar sem projeto.",
    "Instalador novo: em português (ou inglês/espanhol, conforme o Windows), com visual do NEXCODE, escolha da pasta de instalação, opção \"para mim\" ou \"para todos os usuários\", atalho na área de trabalho e no menu Iniciar e \"Abrir com NEXCODE\" no botão direito de pastas e arquivos. As escolhas são mantidas nas atualizações automáticas.",
    "Abrir pasta ou arquivo pelo atalho/Explorador: se o NEXCODE já estiver aberto, a mesma janela recebe o projeto.",
    "Erros do terminal: Python, Django e Node viram itens no painel Problemas com explicação em português, inglês ou espanhol, botão para abrir o arquivo na linha do erro e correção com um clique (instalar pacote do pip/npm, rodar migrações, ver portas). Caminhos como arquivo.py:12 ficam clicáveis no terminal (Ctrl+clique).",
    "Visualizar site: no modo computador o site ocupa o visualizador inteiro; tablet e celular abrem como um aparelho solto, sem janela em volta, ao lado do NEXCODE (ou por cima, se a tela for pequena), que pode ser arrastado para qualquer lugar e girado. Abrir um modo fecha o outro. Com \"Inspecionar\", clicar num elemento do site abre a linha do HTML/template e mostra as regras de CSS dele. Funciona com sites HTML e projetos Django.",
    "Painel do Django: iniciar/parar servidor, criar e aplicar migrações, criar app (já entra no INSTALLED_APPS), criar superusuário, ver as tabelas do banco, instalar/remover pacotes do pip, requirements.txt, check, collectstatic e shell, tudo com botões.",
    "Git visual: histórico em gráfico com todas as branches e tags, arquivos de cada commit, comparação lado a lado (ou em uma coluna) e ajuda com conflitos: cores e botões \"Manter a minha versão\", \"Usar a que chegou\", \"Manter as duas\" em cada bloco.",
    "Mais leve: o código do editor fica em cache entre as aberturas, as abas reabertas são lidas ao mesmo tempo e os terminais voltam depois que o projeto já está na tela.",
    "Exportar e importar configurações (tema, fonte, idioma, atalhos e comandos personalizados) num arquivo, para levar a outro computador.",
    "Instalador para Windows (NEXCODE-Setup.exe): instala com um clique, cria atalhos na área de trabalho e no menu Iniciar e abre o NEXCODE.",
    "Atualização automática: a versão instalada procura versões novas no GitHub, baixa sozinha e pergunta se quer reiniciar (ou atualiza ao fechar). Também em Ajuda > Procurar atualizações.",
    "Quando o NEXCODE é atualizado, a aba de boas-vindas abre sozinha mostrando as novidades.",
    "Fechar o terminal desliga o que estava rodando nele (ex.: servidor Django) e o site em tempo real ligado por ele, como no VS Code."
  ] },
  { v: '0.4.2', date: 'dezembro de 2026', title: 'Enter, links no terminal e site em tempo real', items: [
    'Enter volta a completar com a sugestão selecionada na lista (qualquer tipo de item); o Tab continua completando a linha inteira.',
    'Links do terminal, como o endereço do servidor Django, abrem no navegador com Ctrl+clique.',
    'Soltar um arquivo do Explorador dentro do editor abre o arquivo em vez de escrever o caminho no código (o texto "…style.css$0" que aparecia no site).',
    'Site em tempo real: com o play, qualquer alteração salva no projeto (inclusive fora do NEXCODE) atualiza o navegador sozinha, também em projetos Django.'
  ] },
  { v: '0.4.1', date: 'dezembro de 2026', title: 'Correções e Tab de volta', items: [
    'O Tab volta a completar a linha inteira (texto cinza) mesmo quando a lista de sugestões abre junto; o Enter continua igual.',
    'Portas: o painel reconhece servidores no Windows em português e em outros idiomas.',
    'Depuração: console.log não aparece mais duplicado e as mensagens internas do inspetor do Node.js ficam ocultas.',
    'Editor dividido: ao reabrir o projeto, cada grupo mostra o arquivo certo; arrastar a última aba para fora fecha o grupo vazio.',
    'Atalhos como Ctrl+J, Ctrl+P, F5 e Ctrl+Shift+\' funcionam com o cursor no terminal.',
    'Controle do código-fonte: commits locais sem exigir conta do GitHub, botões Enviar (push) e Receber (pull) e suporte a projeto dentro de subpasta do repositório.',
    'Extensões de projetos antigos mostram Remover em vez de pedir atualização.',
    'Campo de avaliar da depuração sempre visível; terminal simples não apaga o prompt ao editar a linha.',
    'Mensagens dos painéis Saída e Depuração traduzidas para inglês e espanhol.'
  ] },
  { v: '0.4.0', date: 'dezembro de 2026', title: 'Abas e terminal mais confiáveis', items: [
    'Ações do editor aparecem somente quando um arquivo está aberto; as abas continuam acessíveis ao recolher o Explorador.',
    'Menus superiores se ajustam ao espaço disponível e mostram todas as opções quando há largura suficiente.',
    'Controles da janela mais compactos e integrados ao tema do aplicativo.',
    'Ctrl+C copia uma seleção do terminal sem substituir a interrupção do processo; Ctrl+V cola o conteúdo da área de transferência.',
    'O terminal simples preserva caracteres acentuados e Unicode mesmo quando a saída chega em partes.',
    'Idioma da interface disponível diretamente nas Configurações: Português (Brasil), English e Español; Português (Brasil) é o padrão.',
    'Controle do código-fonte em português, com commits condicionados à autenticação GitHub e extensões do catálogo interno.'
  ] },
  { v: '0.3.0', date: 'dezembro de 2026', title: 'Mais perto do VS Code', items: [
    'Menus no topo: Arquivo, Editar, Seleção, Ver, Ir, Executar, Terminal e Ajuda.',
    'Temas completos de interface, incluindo Escuro e Claro Clássicos no estilo do VS Code.',
    'Explorador com seleção de arquivos e pastas, menu do botão direito, arrastar e soltar, renomear (F2), copiar, recortar, colar e mandar para a Lixeira.',
    'Novo arquivo e nova pasta são criados dentro da pasta selecionada.',
    'Ícones do explorador só aparecem ao passar o mouse; o nome encurta com "…" para caber.',
    'Imagens abrem numa aba de visualização.',
    'Caminho do arquivo embaixo das abas, até a função ou tag onde o cursor está.',
    'Ícones de linguagem nas abas e no explorador; aba de pré-visualização igual às outras, só que em itálico.',
    'Nova linguagem: Django, com ambiente, instalação e servidor prontos.',
    'O terminal só abre quando é chamado, ou se estava aberto da última vez no projeto. As abas abertas também voltam.',
    'Idioma do NEXCODE: Português, English e Español.',
    'Atalhos de teclado editáveis e comandos personalizados que rodam no terminal.',
    'Código se alinha sozinho ao colar e enquanto você digita.'
  ] },
  { v: '0.2.0', date: 'dezembro de 2026', title: 'O NEXCODE virou app de verdade', items: [
    'App de desktop para Windows: cria pastas e arquivos de verdade no seu computador.',
    'Botão Procurar abre o seletor de pastas do Windows.',
    'Linguagens só combinam quando funcionam juntas, com atalhos de projeto prontos.',
    'Verifica se cada linguagem está instalada e oferece instalar a que faltar.',
    'Ambiente Python (.venv) criado e ativado sozinho no terminal.',
    'Terminais reais, vários ao mesmo tempo, com lista lateral para trocar.',
    'Executar com o play: roda o arquivo no terminal ou abre o site no navegador, que recarrega ao salvar.',
    'Abas como no VS Code: um clique pré-visualiza, dois cliques mantém aberta.',
    'Barra de pesquisa no topo: arquivos, comandos (>), ir para linha (:), símbolos (@) e texto (%).',
    'Explorador e terminal com bordas que você arrasta para mudar o tamanho.',
    'Sugestão do resto da linha (Tab aceita) e correção automática em todas as linguagens.',
    'Configurações maiores, separadas por seções e com pesquisa.',
    'Esta aba de boas-vindas com as novidades de cada versão.'
  ] },
  { v: '0.1.0', date: 'dezembro de 2026', title: 'Protótipo no navegador', items: [
    'Primeira versão da interface: explorador, abas, editor, terminal e janela de novo projeto.',
    'Paleta oficial NEXCODE e ícone hexagonal.'
  ] }
];

window.NEX_DATA = { DARK_ANSI, LIGHT_ANSI, VERSION, LANGS, PAIRS, MOBILE_OK, STACKS, EXTS, THEMES, RUN, CHANGELOG };
})();
