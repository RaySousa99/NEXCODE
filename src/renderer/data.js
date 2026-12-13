// NEXCODE — dados: linguagens, combinações, extensões, temas e novidades
(() => {
const SC = '<' + '/script>';
const VERSION = '0.2.0';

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
const PAIRS = ['html-js', 'html-ts', 'html-php', 'html-py', 'html-cs', 'html-go', 'js-ts', 'js-py', 'js-php', 'js-go', 'java-kotlin', 'dart-kotlin'];
const MOBILE_OK = ['dart', 'kotlin', 'java', 'js', 'ts', 'html'];
const STACKS = [
  { n: 'Site', plat: 'both', l: ['html', 'js'] },
  { n: 'Site com PHP', plat: 'both', l: ['html', 'js', 'php'] },
  { n: 'Web com Python', plat: 'both', l: ['html', 'js', 'py'] },
  { n: 'App desktop (Electron)', plat: 'desktop', l: ['html', 'js', 'ts'] },
  { n: 'App Android', plat: 'mobile', l: ['kotlin', 'java'] },
  { n: 'App Flutter', plat: 'both', l: ['dart', 'kotlin'] },
  { n: 'Script Python', plat: 'desktop', l: ['py'] }
];

const EXTS = [
  { id: 'ai', n: 'NEX IA', d: 'Sugere o resto da linha e corrige erros de digitação', f: '*', c: '#A78BFA', ia: 1 },
  { id: 'git', n: 'Git integrado', d: 'Commit, branch e push pro GitHub sem sair do editor', f: '*', c: '#f05133' },
  { id: 'icons', n: 'Ícones de arquivos', d: 'Um ícone por tipo de arquivo no explorador', f: '*', c: '#06B6D4' },
  { id: 'prettier', n: 'Formatador Prettier', d: 'Formata JS, TS, HTML e CSS ao salvar', f: ['js', 'ts', 'html'], c: '#c596c7' },
  { id: 'eslint', n: 'ESLint', d: 'Aponta erros e más práticas em JS/TS', f: ['js', 'ts'], c: '#8080f2' },
  { id: 'live', n: 'Recarregar ao vivo', d: 'Atualiza o navegador sozinho quando você salva', f: ['html'], c: '#e96d3f' },
  { id: 'ruff', n: 'Ruff', d: 'Linter e formatador de Python muito rápido', f: ['py'], c: '#d7ff64' },
  { id: 'venv', n: 'Ambientes Python', d: 'Cria e ativa a .venv do projeto sozinho', f: ['py'], c: '#4b8bbe' },
  { id: 'flutter', n: 'Flutter Tools', d: 'Hot reload, emulador e build de APK', f: ['dart'], c: '#40c4ff' },
  { id: 'android', n: 'Android Toolkit', d: 'Gradle, emulador e build de APK', f: ['kotlin', 'java'], p: 'mobile', c: '#3ddc84' },
  { id: 'electron', n: 'Electron Starter', d: 'Empacota o projeto como app de desktop (.exe)', f: ['js', 'ts', 'html'], p: 'desktop', c: '#9feaf9' },
  { id: 'dotnet', n: '.NET Tools', d: 'Build, debug e pacotes NuGet para C#', f: ['cs'], c: '#9b6bd6' },
  { id: 'rust', n: 'Rust Analyzer', d: 'Autocompletar e checagem para Rust', f: ['rs'], c: '#dea584' },
  { id: 'gotools', n: 'Go Tools', d: 'gopls, testes e formatação', f: ['go'], c: '#00add8' },
  { id: 'cppb', n: 'C/C++ Build', d: 'Compila com g++ e depura', f: ['cpp'], c: '#659ad2' },
  { id: 'phps', n: 'PHP Server', d: 'Servidor local e Composer', f: ['php'], c: '#8892bf' },
  { id: 'rest', n: 'Cliente REST', d: 'Testa APIs dentro do editor', f: [], c: '#F59E0B' },
  { id: 'supa', n: 'Supabase', d: 'Navega nas tabelas e roda SQL do projeto', f: [], c: '#3ecf8e' },
  { id: 'todo', n: 'Tarefas TODO', d: 'Junta todos os TODO do projeto num painel', f: [], c: '#E2E8F0' }
];

const THEMES = [
  { id: 'nexcode', n: 'NEXCODE', base: 'vs-dark', bg: '#0B1120', fg: '#E2E8F0', kw: '#5B8DEF', str: '#4ADE80', num: '#F59E0B', com: '#5B6B84', fn: '#22D3EE', ln: '#3A4A63', sel: '#1E3A5F' },
  { id: 'mare', n: 'Maré', base: 'vs-dark', bg: '#0f1d20', fg: '#d6ebe8', kw: '#4cc2b8', str: '#f2a86a', num: '#ef8fae', com: '#5f7f7b', fn: '#9fd3ff', ln: '#3f5956', sel: '#1d3438' },
  { id: 'brasa', n: 'Brasa', base: 'vs-dark', bg: '#1a1614', fg: '#ecdfd5', kw: '#ff7a59', str: '#a5d67e', num: '#f4c152', com: '#85776d', fn: '#70c6ff', ln: '#5e5047', sel: '#3a2a23' },
  { id: 'grafite', n: 'Grafite', base: 'vs-dark', bg: '#17181c', fg: '#e4e5e9', kw: '#ff6f91', str: '#b6e388', num: '#ffd166', com: '#6c707b', fn: '#77c1ff', ln: '#4a4d57', sel: '#2a2c33' },
  { id: 'papel', n: 'Papel', base: 'vs', bg: '#fbfaf6', fg: '#1f2328', kw: '#1d4ed8', str: '#15803d', num: '#c2410c', com: '#8b9099', fn: '#0e7490', ln: '#b4b7bd', sel: '#dbe4f5' }
];

/* Comando para executar cada tipo de arquivo (sep = separador de comandos do terminal) */
const RUN = {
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

window.NEX_DATA = { VERSION, LANGS, PAIRS, MOBILE_OK, STACKS, EXTS, THEMES, RUN, CHANGELOG };
})();
