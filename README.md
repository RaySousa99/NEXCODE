# NEXCODE

Editor de código multi-linguagem para Windows, feito com Electron e o mesmo editor do VS Code (Monaco).
Cria projetos prontos, instala o que cada linguagem precisa, roda o código num terminal de verdade e ajuda a digitar com sugestões e correções automáticas.

**Versão atual:** 0.6.1 · gratuito

![NEXCODE rodando um projeto Django com editor dividido, terminal e sugestão de linha inteira](docs/capa.webp)

![Recursos do NEXCODE: Tab completa a linha inteira, Ctrl+clique abre o servidor, editor dividido e site em tempo real](docs/recursos.webp)

![Tela de boas-vindas com as novidades da versão e o painel de controle do código-fonte](docs/boas-vindas.webp)

## Como rodar

Precisa do [Node.js](https://nodejs.org) (versão 20 ou mais nova).

```powershell
cd E:\Projetos\NEXCODE
npm install
npm start
```

`npm run dev` abre junto as ferramentas de desenvolvedor.

## Instalador (.exe) e atualização automática

`npm run dist` gera `dist\NEXCODE-Setup-<versão>.exe` (instalador em português, inglês ou espanhol, com escolha da pasta, atalhos e "Abrir com NEXCODE" no Explorador) e o `latest.yml`.
Para publicar uma versão: suba a versão no `package.json`, gere o instalador e crie um Release no GitHub com a tag `v<versão>` contendo `NEXCODE-Setup-<versão>.exe`, `NEXCODE-Setup-<versão>.exe.blockmap` e `latest.yml`.
O NEXCODE instalado confere os Releases ao abrir e a cada 4 horas, baixa a versão nova sozinho e instala ao reiniciar.

## O que já faz

- **Novo projeto:** nome, local (botão Procurar abre o seletor do Windows), nome da pasta, plataforma, linguagens que combinam entre si, extensões e tema com exemplo ao vivo.
- **Verifica as linguagens instaladas** e oferece instalar a que faltar (winget ou página oficial). Cria a `.venv` do Python sozinho.
- **Explorador** com pastas que abrem e fecham, novo arquivo e nova pasta. Um clique pré-visualiza, dois cliques mantém a aba.
- **Terminal** (PowerShell, Prompt de Comando ou Git Bash), vários ao mesmo tempo, com lista lateral e `.venv` ativada sozinha. Com suporte PTY, é um terminal real; sem ele, o modo simples oferece edição de linha e histórico, mas não substitui um terminal interativo completo.
- **Copiar e colar no terminal:** Ctrl+C copia quando há seleção; sem seleção, envia Ctrl+C ao processo. Ctrl+V cola o conteúdo da área de transferência.
- **Menus e abas responsivos:** as ações do editor só aparecem com um arquivo aberto; as abas continuam acessíveis quando a barra lateral é recolhida. Os menus se adaptam à largura da janela.
- **Idioma da interface:** escolha nas Configurações entre Português (Brasil), English e Español. Português (Brasil) é o padrão.
- **Extensões do NEXCODE:** pesquise o catálogo, abra detalhes e registre/remova extensões por projeto. A sincronização de versão atualiza o registro do projeto; o código e suas atualizações são distribuídos com o aplicativo.
- **Controle do código-fonte (Ctrl+Shift+G):** veja alterações, prepare arquivos e crie commits locais (só precisa do Git). Com um remoto configurado, os botões Enviar (push) e Receber (pull) sincronizam; funciona também com o projeto numa subpasta do repositório.
- **Executar (F5):** roda o arquivo no terminal ou abre o site no navegador. O site atualiza em tempo real a cada alteração salva no projeto, inclusive em projetos Django (o navegador abre por um proxy do NEXCODE que recarrega a página).
- **Links no terminal:** endereços como o do servidor Django abrem no navegador com Ctrl+clique.
- **Pesquisa no topo (Ctrl+P):** arquivos, `>` comandos, `:` linha, `@` símbolos, `%` texto em todo o projeto.
- **Sugestões e correções:** sugestão do resto da linha (Tab aceita), lista de sugestões (Enter completa com o item selecionado), `<` e `>` esquecidos no HTML, `;` no fim da linha, parênteses e aspas que ficaram abertos, `:` no Python e palavras digitadas errado (`boddy` → `body`). Ctrl+Z desfaz.
- **Erros do terminal explicados:** erros de Python, Django e Node aparecem no painel Problemas com explicação, link para a linha do erro e correção com um clique quando dá (instalar pacote, rodar migrações).
- **Visualizar site (Ctrl+Shift+V):** computador, tablet e celular lado a lado, em tempo real; "Inspecionar" leva do elemento clicado à linha do código.
- **Painel do Django:** servidor, migrações, apps, superusuário, banco de dados, pacotes do pip e ferramentas, sem digitar comandos.
- **Git visual:** histórico em gráfico, comparação lado a lado e resolução de conflitos com botões.
- **Configurações** em seções, com pesquisa, e exportar/importar para outro computador. **Boas-vindas** com as novidades de cada versão (abre sozinha depois de atualizar).

## Novidades da 0.6.1

- Correção: o terminal aparecia sem a linha de comando ao reabrir o projeto e depois de fechar outro terminal (só voltava criando um novo no +).

## Novidades da 0.6.0

- IA enquanto digita: quando não há sugestão do NEXCODE, a IA conectada sugere o resto do código em cinza (Tab aceita). Liga em Configurações > Sugestões e correção.
- Formatar documento (Shift+Alt+F) em qualquer linguagem e Organizar imports (Shift+Alt+O) em JavaScript, TypeScript e Python.
- Recuperar alterações não salvas depois de o NEXCODE ou o PC desligar de repente, e opção de salvar ao trocar de aba ou janela.
- Git: mensagem de commit escrita pela IA, branch na barra de status (trocar e criar) e Pull Request no GitHub sem sair do editor.
- Tarefas no Explorador: seus comandos favoritos do projeto com um clique, com sugestões do package.json, Django, Python e outros.
- Abas fixadas, Ctrl+Shift+T reabre a aba fechada e o mapa do código mostra erros, avisos e alterações do Git.
- Editor de temas com prévia ao vivo e aviso de contraste; exportar e importar temas.
- Configurações mostram o que você mudou (volta ao padrão com um clique), atalhos avisam repetidos e importam do VS Code, e um tour para quem está começando.
- Configurações na nuvem pela sua conta do GitHub (Gist secreto): tema, atalhos e extensões em todos os seus computadores.
- Projetos com até 150 mil arquivos (antes parava em 5 mil sem avisar) e arquivos de até 50 MB abrem sem travar.

## Novidades da 0.5.2

- Tela inicial nova com "Continuar de onde parou" (último projeto e arquivos abertos), recentes com linguagens e atalhos para criar, abrir e clonar.
- Estrutura do arquivo no Explorador: funções, classes, seções e seletores do arquivo aberto, com filtro e clique para ir até o item.
- Clonar do GitHub e Publicar no GitHub com um clique (cria o repositório e envia tudo).
- Pacotes do projeto: npm e pip numa aba, com versão instalada, atualizações e instalar/remover.
- Editor do .env com senhas escondidas, completar pelo .env.example e aviso do .gitignore.
- Comparar dois arquivos lado a lado, buscar no terminal (Ctrl+F) e Modo foco (Ctrl+K Z).
- 6 temas novos: Floresta, Ameixa, Café, Meia-noite, Papel e Manhã.
- Relatar problema (menu Ajuda): gera um relatório sem chaves nem senhas para enviar.
- Terminais voltam ao reabrir o projeto, o programa abre mais rápido e as atualizações ficaram mais leves.

## Novidades da 0.5.1

- **▶ Executar inteligente:** o NEXCODE analisa o projeto e roda o que precisa (npm run dev, Django, Flask, FastAPI, main.py, Go, Rust, .NET, Flutter, PHP ou o site), mostra antes na barra de status e deixa escolher pelo ▾.
- **Arquivos em UTF-16 e ANSI** abrem sem caracteres estranhos e são salvos na mesma codificação; **arquivos binários** abrem uma aba para abrir no programa padrão.

## Novidades da 0.5.0

- **Executar e Depurar** (Ctrl+F5) para JavaScript, TypeScript, Python e Django, com pontos de parada (F9), variáveis, pilha de chamadas e passo a passo.
- **NEX IA com várias IAs**: Claude, ChatGPT, Gemini, DeepSeek, Groq, OpenRouter, Ollama (grátis, no seu computador) ou qualquer serviço compatível com a OpenAI.
- **Extensões que funcionam de verdade**: Prettier, ESLint, Ruff, Git na margem, Tarefas TODO, Cliente REST, Supabase, CSS ao vivo, Go, Rust, C/C++, PHP e mais; e extensões do VS Code pela Open VSX (temas, ícones, snippets e linguagens).
- **Abrir arquivo sem pasta** (Ctrl+O), **editor de fotos** com remover fundo, **sugestões no terminal** com Tab e **atualização automática** com progresso.

## Novidades da 0.4.4

- **Entender o código** em JavaScript/TypeScript e Python: ir para definição (F12), ver onde é usado (Shift+F12) e renomear em todo o projeto (F2).
- **Pesquisar e substituir** em todos os arquivos com prévia de cada troca.
- **Vários cursores** com Ctrl+D, **linha do tempo** de cada arquivo (mesmo sem Git) e **otimizar imagens** para WebP com um clique.
- **Novo projeto em etapas** e correções no Visualizar site (celular/tablet) e na abertura depois de instalar.

## Novidades da 0.4.3

- **NEX IA**: conversa com a IA que lê o projeto e propõe alterações, aplicadas só com a sua aprovação.
- **Modelos para clientes** no Novo projeto: landing page, institucional, cardápio, agendamento, portfólio e catálogo, já com nome, WhatsApp e cores do cliente.
- **Visualizar site**: computador em tela cheia no editor; celular e tablet como aparelho solto e arrastável.
- **Instalador novo** com escolha de pasta e atalhos, e correção do projeto excluído fora do NEXCODE.

Na 0.4.2: Enter volta a completar com a sugestão selecionada, links do terminal com Ctrl+clique, arrastar arquivo para o editor não escreve mais o caminho no código e site em tempo real (também no Django). A 0.4.1 trouxe de volta o Tab da linha inteira e corrigiu portas, depurador, editor dividido e Git. Veja o [CHANGELOG](CHANGELOG.md).

## Estrutura

```
src/main/      processo principal: arquivos, terminais, servidor local, Django, Git
src/renderer/  interface: editor, explorador, abas, terminal, configurações
assets/        ícone
build/         imagens e script do instalador
docs/          imagens do README
test/          testes (npm test)
```

Feito por [Ray Sousa](https://raysousa.com.br).
