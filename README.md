# NEXCODE

Editor de código multi-linguagem para Windows, feito com Electron e o mesmo editor do VS Code (Monaco).
Cria projetos prontos, instala o que cada linguagem precisa, roda o código num terminal de verdade e ajuda a digitar com sugestões e correções automáticas.

**Versão atual:** 0.3.0 · gratuito

## Como rodar

Precisa do [Node.js](https://nodejs.org) (versão 20 ou mais nova).

```powershell
cd E:\Projetos\NEXCODE
npm install
npm start
```

`npm run dev` abre junto as ferramentas de desenvolvedor.

## O que já faz

- **Novo projeto:** nome, local (botão Procurar abre o seletor do Windows), nome da pasta, plataforma, linguagens que combinam entre si, extensões e tema com exemplo ao vivo.
- **Verifica as linguagens instaladas** e oferece instalar a que faltar (winget ou página oficial). Cria a `.venv` do Python sozinho.
- **Explorador** com pastas que abrem e fecham, novo arquivo e nova pasta. Um clique pré-visualiza, dois cliques mantém a aba.
- **Terminal** (PowerShell, Prompt de Comando ou Git Bash), vários ao mesmo tempo, com lista lateral e `.venv` ativada sozinha. Com suporte PTY, é um terminal real; sem ele, o modo simples oferece edição de linha e histórico, mas não substitui um terminal interativo completo.
- **Executar (F5):** roda o arquivo no terminal ou abre o site no navegador, que recarrega ao salvar.
- **Pesquisa no topo (Ctrl+P):** arquivos, `>` comandos, `:` linha, `@` símbolos, `%` texto em todo o projeto.
- **Sugestões e correções:** sugestão do resto da linha (Tab aceita), `<` e `>` esquecidos no HTML, `;` no fim da linha, parênteses e aspas que ficaram abertos, `:` no Python e palavras digitadas errado (`boddy` → `body`). Ctrl+Z desfaz.
- **Configurações** em seções, com pesquisa. **Boas-vindas** com as novidades de cada versão.

## Novidades da 0.3.0

Menus no estilo do VS Code, temas completos, explorador com botão direito e arrastar e soltar, Django, idiomas (PT/EN/ES), atalhos editáveis, comandos personalizados e alinhamento automático ao colar. Veja o [CHANGELOG](CHANGELOG.md).

## Estrutura

```
src/main/      processo principal: arquivos, terminais, servidor local
src/renderer/  interface: editor, explorador, abas, terminal, configurações
assets/        ícone
```

Feito por [Ray Sousa](https://raysousa.com.br).
