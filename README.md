# NEXCODE

Editor de código multi-linguagem para Windows, feito com Electron e o mesmo editor do VS Code (Monaco).
Cria projetos prontos, instala o que cada linguagem precisa, roda o código num terminal de verdade e ajuda a digitar com sugestões e correções automáticas.

**Versão atual:** 0.9.1 · gratuito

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

## Novidades da 0.9.1

- Post-its em janela fecham junto com o NEXCODE: antes eles ficavam na tela e seguravam o programa aberto. Ao abrir o NEXCODE de novo, os que estavam abertos voltam no mesmo lugar e tamanho; o que você fechou pelo X dele não volta.
- Correção automática do português: enquanto você digita, ao terminar a palavra, nao vira não, voce vira você, configuracao vira configuração. Também acerta os acentos que o corretor ortográfico sugere. Funciona só em texto: comentários do código, Markdown, .txt, texto das páginas HTML, notas, mensagem de commit e NEX IA. Nomes do código, textos entre aspas, caminhos e e-mails ficam como estão.
- Correção que respeita você: se desfizer com Ctrl+Z ou escrever de novo a mesma palavra do seu jeito, ela fica e não é mais corrigida. Dá para desligar em Configurações, "Corrigir o português ao digitar".
- Bem-vindo de volta na abertura: o NEXCODE abre de novo no Bem-vindo. Depois de uma atualização, abre o Bem-vindo e a aba de Novidades junto, ao lado.
- Notas mais bonitas e confortáveis: caixa de marcar nova, o texto da tarefa usa a largura toda (os botões aparecem por cima ao passar o mouse), barra de rolagem fina e nota que se ajusta quando fica estreita, na coluna ou na janela pequena.
- Painel de notas com topo fixo: a busca e os filtros ficam parados e só a lista rola. A lista, a coluna ao lado do editor e o quadro não voltam mais para o topo quando você marca uma tarefa.
- Esconder uma nota só: na coluna ao lado do editor, cada nota tem o próprio botão de esconder (com Desfazer). O × do topo continua escondendo a coluna inteira.
- Comando /prompts na NEX IA: escolha a IA (ChatGPT, Claude, Gemini, Copilot, DeepSeek, Grok, Perplexity, Midjourney, DALL·E, Leonardo, Stable Diffusion, Runway, Sora ou Suno) e o tema, e a NEX IA escreve 10 prompts prontos para ela, com [colchetes] no que você deve trocar e um botão de copiar em cada um.
- Baixar os prompts em PDF ou TXT: embaixo da resposta do /prompts aparecem os botões para salvar no computador, em PDF para ler ou imprimir, ou em TXT para copiar e colar.

## Novidades da 0.9.0

- Notas (post-its): ícone novo na barra lateral. Cada nota tem título e lista de tarefas: digite e Enter para adicionar ("!" no começo marca como prioridade), marque como concluída, edite com clique duplo, exclua (com Desfazer), dê estrela de prioridade e arraste para mudar a ordem, tanto as tarefas (inclusive para outra nota) quanto as notas. Barra de progresso, concluídas recolhidas e busca.
- Cores com importância: cada cor tem nome e estrelas (Urgente, Importante, Normal, Ideia, Estudo, Pessoal), que você muda em "Cores e importância". Filtre por cor e ordene por importância, prazo ou mais recentes.
- Notas gerais e do projeto: as gerais aparecem em qualquer projeto; as do projeto ficam em .nexcode/notas.json, junto com o código.
- Notas fixadas ao lado do editor: no menu da nota, "Fixar ao lado do editor" coloca a nota numa coluna à direita, que fica aberta enquanto você programa.
- Post-it fora do editor: "Abrir em janela por cima de tudo" solta a nota na área de trabalho, por cima dos outros programas, lembrando posição e tamanho. O que você muda nela aparece na hora no NEXCODE, e o contrário também.
- Quadro de notas em aba: colunas A fazer, Fazendo e Feito, arrastando as notas entre elas.
- Prazo com lembrete: cada tarefa pode ter prazo (em 1 hora, hoje 18h, amanhã 9h ou data e hora). Na hora, aparece uma notificação do Windows; tarefas atrasadas ficam vermelhas e o ícone mostra quantas são.
- Tarefas a partir do código: botão direito no editor, "Adicionar às notas", cria a tarefa com link para o arquivo e a linha. "Notas: importar os TODO e FIXME do código" junta todos numa nota.
- Atalho rápido Ctrl+Alt+K: anota uma tarefa sem sair do que está fazendo (vai para a Caixa de entrada). As notas gerais entram no backup e sincronização da conta.
- Correção: o botão "Criar token no GitHub" não abria nada. O mesmo acontecia com "Ver perfil no GitHub", o botão GitHub da lista de repositórios, "Ver esta versão no GitHub" nas novidades, a página do Pull Request e do repositório publicado e os links da internet na prévia do Markdown e no terminal. Agora todos abrem no navegador padrão.
- Correção: ao editar uma célula do banco de dados, o aviso mostrava "Salvas neste computador" em vez de "Salvo no banco.".

## Novidades da 0.8.0

- Menu de contas (ícone da pessoa, acima da engrenagem): como no VS Code, mostra a sua conta do GitHub com foto e nome e reúne "Backup e sincronização das configurações", "Ativar alterações na nuvem", "Ativar acesso por túnel remoto" e "Conectar a um computador remoto".
- Alterações na nuvem: o que você mudou e ainda não fez commit fica guardado num Gist secreto da sua conta (a cada poucos minutos e ao fechar o projeto). Ao abrir o mesmo projeto em outro computador, o NEXCODE oferece continuar de onde parou. Arquivos do .gitignore, como o .env, não vão.
- Acesso por túnel remoto: o computador fica acessível pela internet (túnel grátis do Cloudflare) para o projeto aberto, e o link aparece sozinho nos seus outros computadores em "Conectar a um computador remoto". Você edita os arquivos de lá como se estivesse aqui.
- Tela de novidades nova: abre depois de atualizar, com um cartão por novidade separado por assunto (GitHub, IA, Terminal, Sites, Temas…), o histórico de todas as versões ao lado, busca e link para a versão no GitHub. A tela inicial mostra só um resumo.
- Modelos novos de site: painel de controle (indicadores, gráfico de faturamento, pedidos com busca, filtro, ordem e páginas, novo pedido, clientes, modo escuro), blog (destaque, categorias, busca e leitura do post na página), evento (contagem regressiva, programação, ingressos, confirmação pelo WhatsApp e adicionar à agenda) e link na bio.
- Commit corrigido: com alterações que ainda não foram preparadas, o botão vira "Commit de tudo" e faz o commit de todas (antes ficava desativado sem explicar). Os arquivos abertos são salvos sozinhos antes do commit, Ctrl+Enter na mensagem também faz o commit e, na primeira vez em um computador sem nome e e-mail no Git, aparece uma janela para preencher (já com os dados da conta do GitHub), em vez do erro em inglês do Git.
- Conta do GitHub dentro do NEXCODE: foto e nome na barra lateral e no Controle do código-fonte, com menu para ver o perfil, os repositórios e sair. Conectar é colar um token criado no GitHub (a página já abre com as permissões certas) ou entrar pelo GitHub CLI, se estiver instalado. O token fica criptografado só neste computador.
- Enviar, receber, clonar, publicar no GitHub, Pull Request e sincronizar as configurações usam essa conta direto, sem depender do GitHub CLI nem do gerenciador de senhas do Windows, que eram a causa dos comandos que às vezes não funcionavam. Os erros agora dizem o que fazer (receber antes de enviar, conflito, sem internet, sem permissão no repositório, remoto SSH…).
- Repositórios do GitHub: aba com todos os seus repositórios (seus, de colaboração e de organizações), com busca e filtros (meus, privados, no computador). "Baixar e abrir" clona na sua pasta de projetos e abre no editor; os que já estão no computador abrem direto. Depois é só alterar, fazer commit e enviar.
- Terminal ativa o ambiente virtual do Python sozinho quando existir: .venv, venv ou env, também abrindo o terminal numa subpasta e em venv criada depois de abrir o projeto. Funciona no PowerShell, no Prompt de Comando e no Git Bash, sem digitar comando no terminal.
- Sites prontos refeitos: landing page com conversa de WhatsApp no topo, preços, depoimentos e dúvidas; institucional com números, serviços, galeria, formulário que envia pelo WhatsApp e mapa; cardápio com "aberto agora", sacola, entrega ou retirada, pagamento e troco; agendamento com escolha de profissional, dia e horário; portfólio com filtros e foto ampliada; catálogo com busca, tamanhos, sacola e pedido pelo WhatsApp. Todos com menu de celular, fotos de exemplo nas cores do cliente (é só trocar os arquivos da pasta img), dados para o Google e ícone com a inicial. Novos campos opcionais: frase principal, endereço, horário e e-mail.
- Criar projeto com a IA com mais qualidade: escolha a linguagem (HTML/CSS/JS, React, Next.js, Node, Python, Flask, FastAPI, Django, PHP, Java, C#, Go, Rust, Kotlin, Flutter, Godot, Electron ou deixe a IA escolher) e o que incluir (visual caprichado, login, banco de dados, testes, modo escuro, comentários para aprender). A IA faz primeiro um plano com as funcionalidades e o papel de cada arquivo, que você revisa e ajusta; depois escreve os arquivos em partes, cada uma vendo o que já foi escrito, e pede de novo o que faltar.
- 10 temas novos: Noite de São João, Amazônia, Ipanema, Neon Paulista, Cerrado, Aurora (suave para os olhos), Carvão (foco total), Areia, Céu e Algodão. Nos temas que já existiam, o texto dos botões, os comentários e os números de linha ficaram mais fáceis de ler.

## Novidades da 0.7.0

- Prévia do Markdown (botão do olho no topo do arquivo ou Ctrl+Shift+M): o .md aparece formatado ao lado do código e muda enquanto você digita, com as imagens do projeto, blocos de código coloridos com o tema, tabelas, listas de tarefas, links que abrem outros .md do projeto e rolagem junto com o código. Scripts e códigos perigosos dentro do Markdown são removidos.
- Banco de dados (ícone do cilindro na barra lateral): SQLite, MySQL e PostgreSQL. Os arquivos .db/.sqlite do projeto e os endereços postgres:// e mysql:// do .env aparecem sozinhos; outras conexões são salvas com a senha criptografada só neste computador (botão Testar antes de salvar). Cada tabela abre numa aba com páginas de 100 linhas, ordenar pela coluna, filtro (WHERE), editar a célula com clique duplo, adicionar e excluir linhas (em tabelas com chave primária; no SQLite também pelo rowid). Aba SQL com editor, autocompletar das tabelas e Ctrl+Enter para rodar (ou só o trecho selecionado); comandos que apagam muito (DROP, TRUNCATE, DELETE/UPDATE sem WHERE) pedem confirmação. O SQLite já vem embutido, sem instalar nada.
- Criar projeto com a IA (tela inicial, Arquivo ou paleta): descreva o site ou app (para quem é, páginas, cores, linguagem) ou escolha uma ideia pronta, e a IA conectada no painel NEX IA monta as pastas e os arquivos completos. Antes de criar você revisa tudo: lista de arquivos com o conteúdo colorido, desmarca o que não quer, muda o nome da pasta e o local. Só depois o NEXCODE cria a pasta e abre o projeto. Caminhos perigosos (fora da pasta), arquivos gigantes e pastas como node_modules são recusados.
- Documentação com a NEX IA: "NEX IA: escrever o README do projeto" lê os arquivos principais e cria (ou atualiza) o README.md com o que é, funcionalidades, tecnologias, como instalar e rodar no Windows e a estrutura das pastas. "NEX IA: documentar o arquivo inteiro" (botão direito no editor) acrescenta JSDoc, docstrings ou comentários em cada função e classe sem mudar o código. As mudanças aparecem lado a lado para você aprovar.
- Painel de testes (ícone do frasco na barra lateral): encontra os testes do projeto (Jest, Vitest, node --test e pytest), mostra por arquivo e por grupo (describe/classe), roda todos, um arquivo ou um teste só, e mostra ✓ passou, ✗ falhou e ○ pulado com o tempo de cada um e a mensagem do erro. No código aparece "▶ Rodar teste · passou/falhou" em cima de cada teste e ✓/✗ na margem. Botão Parar, saída completa no painel e no canal "Testes" da Saída. Salvar um arquivo de teste atualiza a lista.
- Trabalhar junto ao vivo (ícone das pessoas na barra lateral): "Compartilhar este projeto" gera um link; quem estiver na mesma rede (Wi-Fi) entra direto e, com "Criar link pela internet", o NEXCODE abre um túnel grátis do Cloudflare para alguém de qualquer lugar (na primeira vez baixa o cloudflared). Cada um edita o mesmo arquivo ao mesmo tempo sem perder nada, vê o cursor e a seleção dos outros com nome e cor, e o convidado salva com Ctrl+S no computador do anfitrião. O anfitrião vê quem está na sessão, pode remover alguém, deixar só para ver e encerrar quando quiser. Os arquivos nunca saem do computador do anfitrião além do que é aberto, e .env, chaves e certificados não são compartilhados. O link tem uma chave secreta: só entra quem recebeu.
- CSV, TSV e JSON como tabela (mesmo botão): detecta o separador (vírgula, ponto e vírgula do Excel ou Tab), entende números como 1.234,56 e R$ 12,50, ordena clicando na coluna (números em ordem de número), filtra as linhas e mostra até mil linhas por vez. JSON que é uma lista de itens (ou um objeto com uma lista dentro) vira tabela.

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
