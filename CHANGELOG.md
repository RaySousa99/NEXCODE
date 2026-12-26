# Histórico de versões

## 0.9.1 — dezembro de 2026
- Post-its em janela fecham junto com o NEXCODE: antes eles ficavam na tela e seguravam o programa aberto. Ao abrir o NEXCODE de novo, os que estavam abertos voltam no mesmo lugar e tamanho; o que você fechou pelo X dele não volta.
- Correção automática do português: enquanto você digita, ao terminar a palavra, nao vira não, voce vira você, configuracao vira configuração. Também acerta os acentos que o corretor ortográfico sugere. Funciona só em texto: comentários do código, Markdown, .txt, texto das páginas HTML, notas, mensagem de commit e NEX IA. Nomes do código, textos entre aspas, caminhos e e-mails ficam como estão.
- Correção que respeita você: se desfizer com Ctrl+Z ou escrever de novo a mesma palavra do seu jeito, ela fica e não é mais corrigida. Dá para desligar em Configurações, "Corrigir o português ao digitar".
- Bem-vindo de volta na abertura: o NEXCODE abre de novo no Bem-vindo. Depois de uma atualização, abre o Bem-vindo e a aba de Novidades junto, ao lado.
- Notas mais bonitas e confortáveis: caixa de marcar nova, o texto da tarefa usa a largura toda (os botões aparecem por cima ao passar o mouse), barra de rolagem fina e nota que se ajusta quando fica estreita, na coluna ou na janela pequena.
- Painel de notas com topo fixo: a busca e os filtros ficam parados e só a lista rola. A lista, a coluna ao lado do editor e o quadro não voltam mais para o topo quando você marca uma tarefa.
- Esconder uma nota só: na coluna ao lado do editor, cada nota tem o próprio botão de esconder (com Desfazer). O × do topo continua escondendo a coluna inteira.
- Comando /prompts na NEX IA: escolha a IA (ChatGPT, Claude, Gemini, Copilot, DeepSeek, Grok, Perplexity, Midjourney, DALL·E, Leonardo, Stable Diffusion, Runway, Sora ou Suno) e o tema, e a NEX IA escreve 10 prompts prontos para ela, com [colchetes] no que você deve trocar e um botão de copiar em cada um.
- Baixar os prompts em PDF ou TXT: embaixo da resposta do /prompts aparecem os botões para salvar no computador, em PDF para ler ou imprimir, ou em TXT para copiar e colar.

## 0.9.0 — dezembro de 2026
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

## 0.8.0 — dezembro de 2026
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

## 0.7.0 — dezembro de 2026
- Prévia do Markdown (botão do olho no topo do arquivo ou Ctrl+Shift+M): o .md aparece formatado ao lado do código e muda enquanto você digita, com as imagens do projeto, blocos de código coloridos com o tema, tabelas, listas de tarefas, links que abrem outros .md do projeto e rolagem junto com o código. Scripts e códigos perigosos dentro do Markdown são removidos.
- Banco de dados (ícone do cilindro na barra lateral): SQLite, MySQL e PostgreSQL. Os arquivos .db/.sqlite do projeto e os endereços postgres:// e mysql:// do .env aparecem sozinhos; outras conexões são salvas com a senha criptografada só neste computador (botão Testar antes de salvar). Cada tabela abre numa aba com páginas de 100 linhas, ordenar pela coluna, filtro (WHERE), editar a célula com clique duplo, adicionar e excluir linhas (em tabelas com chave primária; no SQLite também pelo rowid). Aba SQL com editor, autocompletar das tabelas e Ctrl+Enter para rodar (ou só o trecho selecionado); comandos que apagam muito (DROP, TRUNCATE, DELETE/UPDATE sem WHERE) pedem confirmação. O SQLite já vem embutido, sem instalar nada.
- Criar projeto com a IA (tela inicial, Arquivo ou paleta): descreva o site ou app (para quem é, páginas, cores, linguagem) ou escolha uma ideia pronta, e a IA conectada no painel NEX IA monta as pastas e os arquivos completos. Antes de criar você revisa tudo: lista de arquivos com o conteúdo colorido, desmarca o que não quer, muda o nome da pasta e o local. Só depois o NEXCODE cria a pasta e abre o projeto. Caminhos perigosos (fora da pasta), arquivos gigantes e pastas como node_modules são recusados.
- Documentação com a NEX IA: "NEX IA: escrever o README do projeto" lê os arquivos principais e cria (ou atualiza) o README.md com o que é, funcionalidades, tecnologias, como instalar e rodar no Windows e a estrutura das pastas. "NEX IA: documentar o arquivo inteiro" (botão direito no editor) acrescenta JSDoc, docstrings ou comentários em cada função e classe sem mudar o código. As mudanças aparecem lado a lado para você aprovar.
- Painel de testes (ícone do frasco na barra lateral): encontra os testes do projeto (Jest, Vitest, node --test e pytest), mostra por arquivo e por grupo (describe/classe), roda todos, um arquivo ou um teste só, e mostra ✓ passou, ✗ falhou e ○ pulado com o tempo de cada um e a mensagem do erro. No código aparece "▶ Rodar teste · passou/falhou" em cima de cada teste e ✓/✗ na margem. Botão Parar, saída completa no painel e no canal "Testes" da Saída. Salvar um arquivo de teste atualiza a lista.
- Trabalhar junto ao vivo (ícone das pessoas na barra lateral): "Compartilhar este projeto" gera um link; quem estiver na mesma rede (Wi-Fi) entra direto e, com "Criar link pela internet", o NEXCODE abre um túnel grátis do Cloudflare para alguém de qualquer lugar (na primeira vez baixa o cloudflared). Cada um edita o mesmo arquivo ao mesmo tempo sem perder nada, vê o cursor e a seleção dos outros com nome e cor, e o convidado salva com Ctrl+S no computador do anfitrião. O anfitrião vê quem está na sessão, pode remover alguém, deixar só para ver e encerrar quando quiser. Os arquivos nunca saem do computador do anfitrião além do que é aberto, e .env, chaves e certificados não são compartilhados. O link tem uma chave secreta: só entra quem recebeu.
- CSV, TSV e JSON como tabela (mesmo botão): detecta o separador (vírgula, ponto e vírgula do Excel ou Tab), entende números como 1.234,56 e R$ 12,50, ordena clicando na coluna (números em ordem de número), filtra as linhas e mostra até mil linhas por vez. JSON que é uma lista de itens (ou um objeto com uma lista dentro) vira tabela.

## 0.6.1 — dezembro de 2026
- Correção: o terminal aparecia sem a linha de comando (só um pedacinho no topo do painel) ao reabrir o projeto e depois de fechar outro terminal; só voltava criando um terminal novo no +. O problema veio da barra de busca do terminal da 0.5.2.

## 0.6.0 — dezembro de 2026
- Recuperar depois de travar: enquanto um arquivo tem alterações não salvas, o NEXCODE guarda uma cópia de segurança. Se o programa ou o computador desligar de repente, na próxima abertura do projeto aparece "Recuperar alterações não salvas" com a lista dos arquivos para escolher quais restaurar (ou descartar as cópias). Os restaurados abrem como alterados, e Ctrl+Z ou a Linha do tempo voltam à versão do disco. Vale também para arquivos avulsos.
- IA enquanto digita (Configurações > Inteligência, ou na paleta "NEX IA: ligar/desligar IA enquanto digita"): quando o NEXCODE não tem sugestão própria para a linha, a IA conectada no painel NEX IA sugere o resto do código em cinza, até 8 linhas. Tab aceita, como as outras sugestões, e o Enter continua igual. Com o Claude usa o modelo mais rápido (Haiku); com as outras IAs, o modelo escolhido no painel. Continuar digitando o que foi sugerido não faz outro pedido. Vem desligada, porque cada sugestão é um pedido à IA.
- Formatar documento (Shift+Alt+F) funciona em qualquer linguagem: usa o formatador da linguagem quando existe e sempre faz a limpeza básica (espaços no fim da linha, linhas em branco demais, tabs no recuo e uma linha no fim do arquivo). No Markdown, os dois espaços de quebra de linha ficam. Em Python, YAML e Markdown sem extensão, avisa qual extensão formata de verdade.
- Organizar imports (Shift+Alt+O ou botão direito no editor) em JavaScript, TypeScript e Python: ordena, junta imports do mesmo módulo, separa pacotes de arquivos do projeto (no Python: padrão, terceiros e locais) e tira o que não é usado. Imports de CSS e só de efeito ficam no lugar; o __init__.py do Python não perde nada. Ctrl+Z desfaz.
- Mapa do código (minimapa): erros e avisos aparecem como faixas vermelhas e amarelas, alterações do Git na lateral do mapa, comentários // MARK: e //#region viram títulos e a área visível fica sempre marcada. Novo tamanho em Configurações: normal, grande ou altura da tela.
- Abas fixadas: botão direito na aba > Fixar aba. Ficam no começo, com um alfinete no lugar do ×, não fecham com "Fechar as outras" e "Fechar as da direita" (novo) e voltam fixadas ao reabrir o projeto.
- Reabrir aba fechada (Ctrl+Shift+T): volta as últimas abas fechadas, na mesma linha e no mesmo lado da tela dividida.
- Mensagem de commit com IA: botão "✦ Escrever com a IA" no painel Controle de código. A IA lê o que está preparado para o commit e escreve a mensagem seguindo o idioma e o estilo dos últimos commits (feat:, fix:…). Usa a IA conectada no painel NEX IA.
- Branch na barra de status: mostra a branch atual; o clique lista as branches (com ↑↓ de commits para enviar e receber), troca de branch salvando os arquivos antes, cria branch nova levando as alterações e baixa branches do GitHub. Avisa em português quando a troca sobrescreveria arquivos alterados.
- Abrir Pull Request no GitHub sem sair do editor (menu da branch ou paleta): título já preenchido com o último commit, descrição, branch de destino e opção de rascunho. Envia a branch e cria o PR com o GitHub CLI; se já existe PR da branch, abre no navegador.
- Tarefas (no Explorador): comandos favoritos do projeto (build, deploy, migrações) para rodar com um clique, cada um no seu terminal ("⚙ nome"), que reinicia ao rodar de novo. Sugere os scripts do package.json, Django, Python, Go, Rust e .NET encontrados no projeto (☆ guarda). Ficam salvas em .nexcode/projeto.json, então vão junto com o projeto. Também na paleta: "Tarefas: executar…".
- Editor de temas (Configurações > Aparência > Criar tema…, ou na paleta): escolha o fundo, o texto, os destaques, a barra de status e as cores do código, começando de qualquer tema, e veja o NEXCODE inteiro mudar na hora. Painéis, bordas e seleção são calculados sozinhos. Avisa quando alguma cor fica difícil de ler (contraste). Salvar, editar, excluir, exportar e importar temas (arquivo .json); os temas salvos vão junto ao exportar as configurações.
- Configurações mais fáceis: todas as opções agora têm explicação, as que você mudou ficam marcadas com "alterado · ↺" (volta ao padrão com um clique) e o botão "Só o que mudei" mostra só elas.
- Atalhos de teclado: filtros "Com atalho", "Que eu mudei" e "Repetidos" (avisa quando dois comandos usam a mesma tecla) e "Importar do VS Code…", que lê o keybindings.json do VS Code (a pasta já vem aberta) e aplica os atalhos dos comandos que existem no NEXCODE. Correção: a lista de atalhos aparecia com letra de código e borda tracejada.
- Tour para iniciantes: na primeira vez que o NEXCODE abre, um passo a passo de 7 telas mostra onde ficam os arquivos, a busca, o ▶ Executar, o Git, a NEX IA, as extensões e as configurações (setas do teclado navegam, Esc pula). Volta em Ajuda > Fazer o tour do NEXCODE.
- Configurações na nuvem (Configurações > Sincronizar): com a sua conta do GitHub (pelo GitHub CLI), tema e temas criados, atalhos, configurações, comandos personalizados e a lista de extensões do VS Code ficam num Gist secreto. Em outro computador, ligar a sincronização traz tudo (e oferece instalar as extensões que faltam). Com "Sincronizar sozinho", baixa ao abrir o NEXCODE e envia logo depois de você mudar algo; se os dois computadores mudaram, pergunta qual vale. Chaves de IA e projetos não vão.
- Projetos grandes: o Explorador e a busca agora enxergam até 150 mil arquivos (antes paravam em 5 mil sem avisar, e arquivos sumiam do Ctrl+P e da busca). A lista é lida em paralelo (60 mil arquivos em cerca de meio segundo), a busca no projeto lê vários arquivos ao mesmo tempo e pula imagens, fontes e outros binários, e o Explorador não refaz a árvore a cada clique. Pastas com milhares de itens mostram 2 mil e um botão "mostrar mais".
- Arquivos grandes de até 50 MB (logs, dumps, CSVs) abrem como texto simples, sem cores do código, estrutura e extensões, para continuar rápido (antes o limite era 5 MB). A análise de código em segundo plano olha no máximo 150 arquivos JS/TS em projetos enormes, para não pesar.
- Salvar automaticamente ganhou a opção "Quando salvar sozinho" (Configurações > Arquivos): logo depois de parar de digitar (como antes) ou só ao trocar de aba ou de janela.

## 0.5.2 — dezembro de 2026
- Estrutura do arquivo (no Explorador, abaixo da lista de arquivos): mostra funções, classes, métodos, seções do Markdown, tags do HTML, seletores do CSS e chaves de JSON/YAML do arquivo aberto, com filtro. Clique para ir até o item; o item onde está o cursor fica marcado. Funciona em JavaScript/TypeScript, Python, HTML, CSS, Markdown, JSON, YAML, Go, Rust, PHP, Java, Kotlin, C#, Dart, C/C++ e Swift.
- Buscar no terminal (Ctrl+F com o terminal em foco): destaca todas as ocorrências, mostra "1 de 4", ↑/↓ para navegar e opção de maiúsculas/minúsculas.
- Comparar dois arquivos: botão direito no Explorador ou na aba > "Selecionar para comparar" e depois "Comparar com o selecionado", ou "Comparar com…" para escolher qualquer arquivo do computador. Abre lado a lado com as diferenças destacadas e um botão para inverter os lados.
- Modo foco (Ctrl+K Z ou Ver > Modo foco (Zen)): esconde barras, painéis e abas para ficar só o código. Esc duas vezes sai.
- Clonar do GitHub (Arquivo > Git: clonar repositório do GitHub…): cole o link (ou só dono/repositório) e escolha onde salvar; mostra o progresso e abre o projeto no final. Avisa quando o Git não está instalado ou quando o repositório é privado.
- Publicar no GitHub (painel Controle de código ou paleta): cria o repositório (privado ou público, com descrição), faz o primeiro commit se precisar e envia tudo com um clique, usando o GitHub CLI. Se você ainda não entrou na conta, o login abre no terminal.
- Pacotes (Ver > Projeto: pacotes npm e pip…): lista os pacotes do npm (package.json) e do pip (com o .venv do projeto), mostra a versão instalada e se há versão nova, e deixa instalar, atualizar e remover com um clique, com o log na própria aba.
- Editor do .env: o botão "Editar as variáveis numa tabela" no topo de arquivos .env abre um formulário com as variáveis. Senhas e chaves ficam escondidas (olho para ver), copiar, apagar, adicionar e completar o que falta em relação ao .env.example. Avisa se o .env não está no .gitignore (e adiciona com um clique) e se há variáveis repetidas.
- Tela inicial nova: saudação, "Continuar de onde parou" com o último projeto e os arquivos que estavam abertos, projetos recentes com as linguagens e quando foram abertos, arquivos avulsos recentes e atalhos para criar, abrir e clonar.
- 6 temas novos feitos para o NEXCODE: Floresta, Ameixa, Café e Meia-noite (escuros), Papel e Manhã (claros), todos com contraste conferido para leitura confortável.
- Relatar problema (Ajuda > Relatar problema…): gera um arquivo de texto na Área de trabalho com a versão, o sistema, as extensões e os últimos erros, sem chaves, senhas ou o nome da sua pasta de usuário, para enviar ao desenvolvedor. Erros do programa passam a ficar registrados.
- Correção: os terminais abertos voltam ao reabrir o projeto, com o mesmo tipo de terminal (PowerShell, Prompt etc.); o terminal ▶ Executar não reabre vazio.
- O NEXCODE abre mais rápido: as extensões do VS Code carregam em segundo plano (quando não são o tema em uso) e aparece uma tela de abertura enquanto carrega.
- Atualizações mais leves: o instalador ficou menor (compressão máxima e só os idiomas usados), e o download continua baixando só o que mudou.

## 0.5.1 — dezembro de 2026
- ▶ Executar inteligente: o NEXCODE analisa o projeto para saber o que rodar, em vez de rodar sempre o arquivo aberto. Reconhece Django, scripts do package.json (Vite, React, Next, Express, Electron; usa npm, pnpm, yarn ou bun e instala as dependências se faltar a node_modules), Flask, FastAPI, Streamlit, o arquivo principal do Python (editar um módulo roda o main.py), Go, Rust, .NET, Flutter, PHP, Makefile e sites simples. Um script Python com if __name__ == "__main__" e arquivos de outra linguagem continuam rodando sozinhos.
- O ▶ mostra antes o que vai rodar (na dica do botão e na barra de status, ex.: "▶ npm run dev"). O ▾ ao lado do ▶ lista tudo que dá para executar (inclusive build, test e outros scripts), deixa escolher e salvar a escolha no projeto, ou usar um comando personalizado.
- Comandos de projeto rodam num terminal próprio "▶ Executar", que reinicia a cada ▶. Quando o servidor mostra o endereço (Vite, Next, Flask, uvicorn, Streamlit…), o navegador abre sozinho.
- Arquivos em outras codificações abrem certo: UTF-16 (PowerShell, Bloco de Notas) e ANSI/Windows-1252 (acentos de programas antigos) apareciam com números e símbolos estranhos, principalmente ao arrastar arquivos de fora do projeto. Agora são detectados, salvos na mesma codificação, e a codificação aparece na barra de status.
- Procurar atualizações explica melhor quando não há nada novo: mostra a última versão publicada no GitHub, a data dela e a hora da busca.
- Arquivos binários (Word, PDF, planilhas, programas, zip) não abrem mais como texto embaralhado: aparece uma aba explicando, com "Abrir no programa padrão" e "Mostrar na pasta".

## 0.5.0 — dezembro de 2026
- Abrir qualquer arquivo sem abrir pasta: Arquivo > Abrir arquivo (Ctrl+O; Abrir pasta virou Ctrl+Alt+O), arrastar um arquivo de fora ou "Abrir com NEXCODE". O arquivo fica numa aba própria (caminho completo no topo), salva normal com Ctrl+S, roda com F5 (Python, Node etc.), continua aberto quando você abre um projeto e volta ao reabrir o NEXCODE. Botão direito na aba: copiar caminho ou abrir a pasta dele como projeto.
- Editor de fotos (botão "Editar imagem" ao abrir PNG, JPG ou WebP, ou botão direito no Explorador): exposição, brilho, contraste, realces, sombras, saturação, temperatura e nitidez; girar, espelhar e cortar; desfazer/refazer. Remover fundo automático (o NEXCODE decide: fundo liso é removido pela cor; foto com fundo complexo usa uma IA que roda no próprio computador, baixada uma vez, 44 MB) ou manual (borracha, restaurar e varinha mágica com tolerância). Salva uma cópia (foto-sem-fundo.png / foto-editada.jpg) ou substitui o original.
- Sugestões no terminal enquanto você digita: o resto do comando aparece em cinza (Tab ou → completa) e uma lista com ↑/↓ para escolher, com base no seu histórico, nos scripts do package.json, comandos do git/npm/pip/python/Django e arquivos do projeto. Esc fecha. Pode desligar em Configurações.
- Pontos de parada como no VS Code: bolinha vermelha ao clicar na margem esquerda (ou F9), que acompanha a linha quando você edita, lista com liga/desliga, e ficam salvos no projeto.
- Executar e Depurar (Ctrl+Shift+D): depura JavaScript/TypeScript (Node.js) e Python (o debugpy é instalado sozinho na primeira vez), além do servidor Django. Para na linha, mostra variáveis locais e globais (expansíveis), expressões observadas, pilha de chamadas; barra com Continuar (F5), Pausar (F6), Passar por cima (F10), Entrar (F11), Sair (Shift+F11), Reiniciar e Parar. Inicia com Ctrl+F5; o F5 continua sendo Executar fora da depuração.
- Atualizações funcionando de verdade: Ajuda > Procurar atualizações mostra a versão atual, o progresso do download (porcentagem e velocidade), as novidades e o botão "Reiniciar e atualizar"; o download continua em segundo plano e um aviso aparece na barra de status quando está pronto. Se der erro, mostra o motivo com "Tentar de novo" e "Baixar pelo site".
- Extensões do VS Code: na aba Extensões, "VS Code" busca na Open VSX (a loja aberta usada pelo VSCodium e outros editores) e instala com um clique. Funcionam no NEXCODE temas de cores (Dracula, One Dark Pro…), temas de ícones de arquivos (Material Icon Theme…), snippets e linguagens novas com o mesmo realce do VS Code (Prisma, Django templates…). Cada extensão mostra o que dela funciona; código que só roda dentro do VS Code (comandos, painéis, servidores de linguagem) não é carregado. Temas e ícones também ficam na paleta (Ctrl+Shift+P).
- Executar e Depurar com visual novo: cartão no topo mostra o arquivo que vai ser depurado e, durante a depuração, o estado (em execução ou pausado em arquivo:linha) com os botões de controle; pontos de parada mostram o código da linha; seções com contadores.
- NEX IA com outras IAs além do Claude: ChatGPT (OpenAI), Gemini (Google, tem uso grátis), DeepSeek, Groq, OpenRouter (centenas de modelos com uma chave), Ollama (roda no seu computador, grátis e sem chave) e qualquer serviço compatível com a API da OpenAI (LM Studio etc.). Conecte várias e troque na lista do painel; a lista de modelos vem direto de cada provedor. As chaves ficam criptografadas no computador.
- Extensões do NEXCODE funcionando de verdade quando instaladas no projeto, com ícones e descrições novos e a lista do que cada uma faz:
  - Prettier formata ao salvar (JS, TS, HTML, CSS, JSON, Markdown, YAML; respeita o .prettierrc); ESLint aponta problemas no JavaScript enquanto você digita e corrige pelo Ctrl+.; Ruff verifica, corrige e formata Python (instalado sozinho).
  - Git no editor marca na margem as linhas novas, alteradas e apagadas; Tarefas TODO junta TODO/FIXME/HACK do projeto numa lista e destaca no código; Cliente REST testa APIs com arquivos .http ("Enviar pedido") e mostra a resposta formatada; Supabase mostra tabelas e dados do banco.
  - Recarregar ao vivo troca o CSS sem recarregar a página; Ícones de arquivos acrescenta mais de 60 ícones e pastas com símbolo; NEX IA corrige erros pela lâmpada (Ctrl+.).
  - Go (gofmt e go vet), Rust (cargo check e rustfmt), C/C++ (erros do g++ ao salvar, compilar e rodar), PHP (php -l e servidor), Django (snippets de template e comandos do manage.py), Ambientes Python (.venv e requirements), Flutter, Android, Electron e .NET ganham comandos na paleta (Ctrl+Shift+P). Os detalhes de cada extensão dizem se o programa da linguagem foi encontrado no computador.
- Extensões do VS Code: as que só rodam código (como Prettier, ESLint, GitLens, REST Client, Todo Tree, Live Server, Go, Rust) são reconhecidas e o NEXCODE oferece ativar o equivalente embutido, que funciona aqui; pacotes de extensões (extension packs) instalam todas as extensões do pacote.
- A versão de desenvolvimento (npm start) usa configurações separadas da versão instalada.

## 0.4.4 — dezembro de 2026
- Entender o código de verdade: ir para definição (F12), espiar definição (Alt+F12), ver onde é usado (Shift+F12) e renomear em todo o projeto (F2) em JavaScript/TypeScript (todos os arquivos do projeto entram na análise) e em Python (com o Jedi, instalado sozinho na primeira vez, usando o .venv do projeto). Autocompletar do Python entende o código (métodos de classes, funções de outros arquivos, bibliotecas instaladas).
- Pesquisar e substituir em todos os arquivos: maiúsculas/minúsculas, palavra inteira, expressão regular e filtro de arquivos; prévia de cada troca (antes riscado, depois em verde), escolher quais ocorrências trocar, ver o arquivo lado a lado antes de aplicar e substituir por arquivo.
- Vários cursores: Ctrl+D seleciona a próxima ocorrência para editar todas juntas (corrigido: antes só a primeira mudava), Ctrl+K Ctrl+D pula uma, Ctrl+Shift+L seleciona todas, Ctrl+U desfaz o último cursor, Ctrl+Alt+↑/↓ e Alt+clique adicionam cursores.
- Linha do tempo do arquivo (no Explorador ou botão direito no editor): versões salvas automaticamente ao abrir, ao salvar, antes de substituir, antes da NEX IA alterar e antes de restaurar, mesmo sem Git. Clique para comparar com o atual e ↺ para restaurar.
- Otimizar imagens: botão direito numa imagem ou pasta > "Otimizar imagens…" converte para WebP e/ou reduz a largura e a qualidade, mostra quanto diminuiu e troca o nome da imagem no código (foto.jpg → foto.webp).
- Novo projeto em 3 etapas (o que criar, detalhes, ajustes finais), com miniaturas reais dos modelos e um resumo antes de criar.
- Correção: celular e tablet do Visualizar site agora rolam e aceitam cliques em links e botões (antes ficavam como uma imagem); arrastar continua pela borda do aparelho.
- Correção: depois de instalar ou atualizar, o NEXCODE não reabre o último projeto (como um projeto que estava aberto em outro editor); a versão de desenvolvimento usa configurações separadas da instalada.
- Instalador: ao escolher o local da instalação, a pasta NEXCODE é criada sozinha dentro do local escolhido (o campo já mostra o caminho final), sem precisar criar pasta antes.

## 0.4.3 — dezembro de 2026
- NEX IA de verdade (Claude, da Anthropic): painel de conversa que lê o projeto, procura no código, vê os erros do painel Problemas, propõe alterações com comparação lado a lado e só aplica depois do seu "Aplicar". Também roda comandos no terminal, sempre pedindo antes. No editor, botão direito > Explicar / Corrigir / Criar testes; nos erros do terminal, "Explicar com a NEX IA". A chave de API fica criptografada no computador.
- Modelos de site para clientes no Novo projeto: landing page, institucional, cardápio (pedido montado e enviado pelo WhatsApp), agendamento (serviço, dia e horário pelo WhatsApp), portfólio e catálogo com filtros. Nome, WhatsApp, cidade, Instagram e cores do cliente já entram no site, com prévia ao vivo antes de criar.
- Correção: excluir a pasta do projeto pelo Explorador do Windows agora fecha o projeto no NEXCODE (perguntando antes se houver alterações não salvas) e a pasta não é mais recriada. Arquivos alterados, criados ou apagados fora do NEXCODE aparecem na hora.
- Correção: depois de instalar, o NEXCODE abre limpo, sem reabrir projetos de teste; "Fechar pasta" faz a próxima abertura começar sem projeto.
- Instalador novo: em português (ou inglês/espanhol, conforme o Windows), com visual do NEXCODE, escolha da pasta de instalação, opção "para mim" ou "para todos os usuários", atalho na área de trabalho e no menu Iniciar e "Abrir com NEXCODE" no botão direito de pastas e arquivos. As escolhas são mantidas nas atualizações automáticas.
- Abrir pasta ou arquivo pelo atalho/Explorador: se o NEXCODE já estiver aberto, a mesma janela recebe o projeto.
- Erros do terminal: Python, Django e Node viram itens no painel Problemas com explicação em português, inglês ou espanhol, botão para abrir o arquivo na linha do erro e correção com um clique (instalar pacote do pip/npm, rodar migrações, ver portas). Caminhos como arquivo.py:12 ficam clicáveis no terminal (Ctrl+clique).
- Visualizar site: no modo computador o site ocupa o visualizador inteiro; tablet e celular abrem como um aparelho solto, sem janela em volta, ao lado do NEXCODE (ou por cima, se a tela for pequena), que pode ser arrastado para qualquer lugar e girado. Abrir um modo fecha o outro. Com "Inspecionar", clicar num elemento do site abre a linha do HTML/template e mostra as regras de CSS dele. Funciona com sites HTML e projetos Django.
- Painel do Django: iniciar/parar servidor, criar e aplicar migrações, criar app (já entra no INSTALLED_APPS), criar superusuário, ver as tabelas do banco, instalar/remover pacotes do pip, requirements.txt, check, collectstatic e shell, tudo com botões.
- Git visual: histórico em gráfico com todas as branches e tags, arquivos de cada commit, comparação lado a lado (ou em uma coluna) e ajuda com conflitos: cores e botões "Manter a minha versão", "Usar a que chegou", "Manter as duas" em cada bloco.
- Mais leve: o código do editor fica em cache entre as aberturas, as abas reabertas são lidas ao mesmo tempo e os terminais voltam depois que o projeto já está na tela.
- Exportar e importar configurações (tema, fonte, idioma, atalhos e comandos personalizados) num arquivo, para levar a outro computador.
- Instalador para Windows (NEXCODE-Setup.exe): instala com um clique, cria atalhos na área de trabalho e no menu Iniciar e abre o NEXCODE.
- Atualização automática: a versão instalada procura versões novas no GitHub, baixa sozinha e pergunta se quer reiniciar (ou atualiza ao fechar). Também em Ajuda > Procurar atualizações.
- Quando o NEXCODE é atualizado, a aba de boas-vindas abre sozinha mostrando as novidades.
- Fechar o terminal desliga o que estava rodando nele (ex.: servidor Django) e o site em tempo real ligado por ele, como no VS Code.

## 0.4.2 — dezembro de 2026
- Enter volta a completar com a sugestão selecionada na lista (qualquer tipo de item); o Tab continua completando a linha inteira.
- Links do terminal, como o endereço do servidor Django, abrem no navegador com Ctrl+clique.
- Soltar um arquivo do Explorador dentro do editor abre o arquivo em vez de escrever o caminho no código (o texto "…style.css$0" que aparecia no site).
- Site em tempo real: com o play, qualquer alteração salva no projeto (inclusive fora do NEXCODE) atualiza o navegador sozinha, também em projetos Django.

## 0.4.1 — dezembro de 2026
- O Tab volta a completar a linha inteira (texto cinza) mesmo quando a lista de sugestões abre junto; o Enter continua igual.
- Portas: o painel reconhece servidores no Windows em português e em outros idiomas.
- Depuração: console.log não aparece mais duplicado e as mensagens internas do inspetor do Node.js ficam ocultas.
- Editor dividido: ao reabrir o projeto, cada grupo mostra o arquivo certo; arrastar a última aba para fora fecha o grupo vazio.
- Atalhos como Ctrl+J, Ctrl+P, F5 e Ctrl+Shift+' funcionam com o cursor no terminal.
- Controle do código-fonte: commits locais sem exigir conta do GitHub, botões Enviar (push) e Receber (pull) e suporte a projeto dentro de subpasta do repositório.
- Extensões de projetos antigos mostram Remover em vez de pedir atualização.
- Campo de avaliar da depuração sempre visível; terminal simples não apaga o prompt ao editar a linha.
- Mensagens dos painéis Saída e Depuração traduzidas para inglês e espanhol.

## 0.4.0 — dezembro de 2026
- Ações do editor aparecem somente com um arquivo aberto; as abas permanecem visíveis ao recolher o Explorador.
- Menus superiores se adaptam à largura da janela e exibem todos os menus quando há espaço.
- Controles da janela mais compactos e integrados ao tema.
- Corrigidos Ctrl+C/Ctrl+V no terminal e a decodificação de caracteres Unicode no modo simples.
- Seletor de idioma nas Configurações: Português (Brasil), English e Español; Português (Brasil) é o padrão.
- Controle do código-fonte em português e gerenciamento do catálogo interno de extensões.

## 0.3.0 — dezembro de 2026
- Menus no topo como no VS Code: Arquivo, Editar, Seleção, Ver, Ir, Executar, Terminal e Ajuda.
- Temas completos de interface (8), incluindo Escuro e Claro Clássicos no estilo do VS Code.
- Explorador: seleção (Ctrl e Shift), menu do botão direito, arrastar e soltar (Ctrl copia), renomear (F2), copiar/recortar/colar, Lixeira, revelar no Explorador de Arquivos, abrir no terminal e pesquisar na pasta.
- Novo arquivo/pasta é criado dentro da pasta selecionada.
- Ícones do explorador aparecem ao passar o mouse; o nome do projeto encurta com "…".
- Imagens abrem numa aba de visualização.
- Caminho embaixo das abas até a função, classe ou tag do cursor.
- Ícones por linguagem nas abas e no explorador; correção da aba de pré-visualização que ficava sem nome.
- Nova linguagem: Django (ambiente, instalação, projeto e servidor).
- Terminal só abre quando chamado ou se estava aberto no projeto; abas abertas voltam ao reabrir.
- Idiomas: Português, English e Español.
- Atalhos de teclado editáveis e comandos personalizados.
- Alinhamento automático ao colar e enquanto digita; "Formatar documento" para Java, C#, C++, Go, Rust, PHP, Dart e Kotlin.

## 0.2.0 — dezembro de 2026
- O NEXCODE virou app de desktop (Electron): cria pastas e arquivos de verdade.
- Botão Procurar abre o seletor de pastas do Windows.
- Linguagens só combinam quando funcionam juntas; atalhos de projeto prontos.
- Verifica linguagens instaladas e oferece instalar a que faltar; cria a .venv do Python.
- Terminais reais e múltiplos, com lista lateral; .venv ativada sozinha.
- Executar com o play: terminal ou navegador com recarregamento ao salvar.
- Abas como no VS Code (um clique pré-visualiza, dois cliques mantém).
- Pesquisa no topo: arquivos, comandos, linha, símbolos e texto.
- Explorador e terminal com bordas arrastáveis.
- Sugestão do resto da linha e correção automática em todas as linguagens.
- Configurações maiores, por seções e com pesquisa.
- Aba de boas-vindas com novidades.

## 0.1.0 — dezembro de 2026
- Protótipo da interface no navegador, paleta oficial e ícone.
