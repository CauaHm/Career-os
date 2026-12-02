/* Perguntas extras da fase 03 — [pergunta, opções, índice da correta, explicação] */
(window.CareerQuizData = window.CareerQuizData || {})['git'] = [
  [ // modelo mental
    ['O que é HEAD?', ['O primeiro commit', 'Um ponteiro para o commit (ou branch) em que você está', 'O servidor remoto', 'A branch main'], 1, 'HEAD indica onde você está agora; normalmente aponta para uma branch.'],
    ['Um commit guarda…', ['Só as diferenças do último', 'Um retrato completo do projeto, mais o autor, a mensagem e o pai', 'Apenas a mensagem', 'Só os arquivos alterados'], 1, 'Cada commit é um snapshot apontando para o(s) commit(s) pai.'],
    ['O que é "detached HEAD"?', ['Um erro grave', 'HEAD apontando direto para um commit, fora de qualquer branch', 'Uma branch apagada', 'Um conflito'], 1, 'Commits feitos ali ficam soltos se você não criar uma branch.'],
    ['Qual a área entre o diretório de trabalho e o commit?', ['Stash', 'Staging area (índice)', 'Remote', 'Reflog'], 1, '`git add` move mudanças para o índice; `git commit` grava o que está nele.']
  ],
  [ // merge vs rebase
    ['O que o merge faz com o histórico?', ['Reescreve commits', 'Preserva os commits e cria um commit de merge juntando os ramos', 'Apaga a branch', 'Faz squash automático'], 1, 'O histórico fica fiel, com bifurcações.'],
    ['Qual é a regra de ouro do rebase?', ['Sempre rebasear a main', 'Não reescrever commits que outras pessoas já usam', 'Rebasear só às sextas', 'Nunca usar rebase'], 1, 'Rebase cria commits novos; quem já tinha os antigos fica com histórico divergente.'],
    ['Depois de rebasear sua própria branch já enviada, qual push é o mais seguro?', ['`git push --force`', '`git push --force-with-lease`', '`git push --all`', '`git push origin main`'], 1, 'force-with-lease recusa se alguém enviou algo novo que você não tem.'],
    ['Para trazer as novidades da main para sua branch local ainda não compartilhada, o rebase deixa…', ['Um histórico linear, como se você tivesse começado agora', 'Um commit de merge', 'Conflitos garantidos', 'A main alterada'], 0, 'Seus commits são reaplicados em cima da main atual.']
  ],
  [ // rebase interativo
    ['Qual comando abre o rebase interativo dos últimos 4 commits?', ['`git rebase -i HEAD~4`', '`git log -4`', '`git reset HEAD~4`', '`git squash 4`'], 0, 'Abre um editor com os 4 commits e as ações possíveis.'],
    ['Qual ação muda só a mensagem de um commit?', ['squash', 'reword', 'drop', 'edit'], 1, 'reword mantém o conteúdo e pede uma nova mensagem.'],
    ['`git commit --fixup <sha>` seguido de `git rebase -i --autosquash` serve para…', ['Apagar o commit', 'Juntar automaticamente a correção ao commit original', 'Criar uma tag', 'Reverter o commit'], 1, 'O commit "fixup!" é posicionado e marcado como fixup sozinho.'],
    ['Por que arrumar commits antes de abrir o PR?', ['É obrigatório no Git', 'Facilita a revisão e o histórico conta uma história clara', 'Deixa o código mais rápido', 'Evita conflitos sempre'], 1, 'Commits como "wip", "fix typo" atrapalham quem revisa e quem investiga depois.']
  ],
  [ // conflitos
    ['O que os marcadores `<<<<<<<`, `=======` e `>>>>>>>` indicam?', ['Erros de sintaxe', 'As duas versões em conflito de um trecho', 'Comentários do Git', 'Linhas apagadas'], 1, 'Você escolhe ou combina as versões e remove os marcadores.'],
    ['Depois de resolver um conflito durante um rebase, o próximo passo é…', ['`git commit -m`', '`git add` nos arquivos e `git rebase --continue`', '`git push`', '`git merge --abort`'], 1, 'O rebase continua aplicando os commits seguintes.'],
    ['Como reduzir conflitos no dia a dia?', ['Branches que vivem semanas', 'Branches curtas e atualizadas com a main com frequência', 'Nunca puxar a main', 'Editar arquivos gerados à mão'], 1, 'Quanto menos a branch diverge, menos conflitos.'],
    ['Num conflito, o que é mais seguro depois de resolver?', ['Fazer push direto', 'Compilar e rodar os testes antes de continuar', 'Apagar a branch', 'Usar --force'], 1, 'Uma resolução pode compilar e mesmo assim quebrar o comportamento.']
  ],
  [ // commits pequenos
    ['Qual é uma boa característica de um commit?', ['Mistura refatoração e funcionalidade', 'Faz uma coisa só e deixa o projeto compilando', 'Tem muitos arquivos', 'Tem mensagem curta como "update"'], 1, 'Commits atômicos são fáceis de revisar, reverter e investigar.'],
    ['Em Conventional Commits, `fix:` indica…', ['Nova funcionalidade', 'Correção de bug', 'Documentação', 'Refatoração'], 1, '`feat:` é funcionalidade, `docs:` documentação, `refactor:` refatoração.'],
    ['O corpo da mensagem de commit deve explicar principalmente…', ['Quais arquivos mudaram', 'O porquê da mudança', 'O nome do autor', 'A data'], 1, 'O diff já mostra o quê; o porquê só você sabe.'],
    ['Como adicionar só parte das mudanças de um arquivo ao commit?', ['`git add -p`', '`git add .`', '`git commit -a`', '`git stash`'], 0, '`-p` mostra cada trecho e pergunta se entra.']
  ],
  [ // pull requests
    ['O que uma boa descrição de PR deve ter?', ['Só o título', 'O que mudou, por quê e como testar', 'A lista de commits', 'O nome do revisor'], 1, 'Quem revisa entende rápido o objetivo e o risco.'],
    ['Um PR com 2.000 linhas tende a…', ['Ser revisado com mais cuidado', 'Receber revisão superficial e demorar', 'Ser aprovado mais rápido', 'Não ter conflitos'], 1, 'PRs pequenos recebem revisão melhor e entram antes.'],
    ['Para que serve um PR em rascunho (draft)?', ['Esconder o código', 'Pedir feedback cedo, sinalizando que ainda não está pronto', 'Fazer merge sem revisão', 'Rodar só o CI'], 1, 'Bom para validar a direção antes de investir muito.'],
    ['Ao responder um comentário de review, o melhor é…', ['Ignorar se discordar', 'Corrigir ou explicar o motivo, e marcar como resolvido quando combinado', 'Fechar o PR', 'Fazer force push sem avisar'], 1, 'Review é conversa: explicação vale tanto quanto a correção.']
  ],
  [ // code review
    ['No que um revisor deve focar primeiro?', ['Espaços e vírgulas', 'Correção, design e casos de borda', 'Nome do autor', 'Quantidade de commits'], 1, 'Estilo fica para o rustfmt e o clippy; o humano olha a lógica.'],
    ['Qual é um comentário construtivo?', ['"Isso está errado."', '"Se o arquivo não existir, aqui dá panic; que tal retornar Option?"', '"Refaz tudo."', '"Não gostei."'], 1, 'Aponta o problema, o impacto e uma sugestão.'],
    ['O prefixo "nit:" num comentário indica…', ['Bloqueio do merge', 'Detalhe pequeno, opcional', 'Bug crítico', 'Pergunta pessoal'], 1, 'Ajuda o autor a priorizar.'],
    ['Como revisar um PR grande de forma eficiente?', ['Ler arquivo por arquivo em ordem alfabética', 'Começar pela descrição e pelos testes, depois o núcleo da mudança', 'Aprovar sem ler', 'Ler só o último commit'], 1, 'Entender a intenção primeiro guia a leitura do resto.']
  ],
  [ // stash, cherry-pick, reflog
    ['Para que serve `git stash`?', ['Apagar mudanças', 'Guardar mudanças não commitadas temporariamente', 'Enviar para o remoto', 'Criar tag'], 1, 'Depois `git stash pop` traz de volta.'],
    ['`git cherry-pick <sha>` faz o quê?', ['Apaga um commit', 'Aplica um commit específico na branch atual', 'Muda de branch', 'Mostra o diff'], 1, 'Útil para levar uma correção para uma branch de release.'],
    ['O que o reflog registra?', ['Commits do remoto', 'Para onde HEAD e as branches apontaram, localmente', 'Mensagens de erro', 'Arquivos ignorados'], 1, 'É a rede de segurança para recuperar commits "perdidos".'],
    ['Qual comando desfaz um commit já enviado sem reescrever o histórico?', ['`git reset --hard`', '`git revert <sha>`', '`git rebase -i`', '`git commit --amend`'], 1, 'revert cria um commit novo que desfaz o anterior.']
  ],
  [ // log, blame, bisect
    ['O que `git blame arquivo.rs` mostra?', ['Quem quebrou o build', 'Para cada linha, o commit e o autor da última alteração', 'Os erros do arquivo', 'O diff atual'], 1, 'Serve para achar o contexto (commit e PR) de uma linha.'],
    ['Como ver o histórico só de um arquivo?', ['`git log -- caminho/arquivo`', '`git show arquivo`', '`git diff arquivo`', '`git status arquivo`'], 0, 'Adicione `-p` para ver as mudanças de cada commit.'],
    ['O que o `git bisect` faz?', ['Divide a branch', 'Busca binária no histórico para achar o commit que introduziu um bug', 'Junta commits', 'Compara branches'], 1, 'Você marca bom/ruim e ele testa o meio a cada passo.'],
    ['Como automatizar o bisect?', ['`git bisect run ./teste.sh`', '`git bisect auto`', '`git bisect --all`', 'Não é possível'], 0, 'O script retorna 0 para bom e outro valor para ruim.']
  ],
  [ // ler fluxo
    ['Para entender uma funcionalidade nova numa base grande, um bom começo é…', ['Ler todos os arquivos', 'Achar o ponto de entrada (comando, rota, teste) e seguir as chamadas', 'Perguntar tudo no chat', 'Reescrever o módulo'], 1, 'Seguir um caminho real dá contexto mais rápido que ler tudo.'],
    ['Por que olhar os testes ajuda a entender o código?', ['São mais curtos', 'Mostram exemplos de uso e o comportamento esperado', 'Rodam mais rápido', 'Não ajudam'], 1, 'Testes são documentação executável.'],
    ['Qual ferramenta do Git ajuda a achar o PR que introduziu uma linha?', ['`git blame` + o hash no histórico do repositório', '`git stash`', '`git clean`', '`git fetch`'], 0, 'O commit leva ao PR, que tem a discussão e o motivo.'],
    ['Depois de entender o fluxo, o que vale a pena fazer?', ['Nada', 'Anotar um diagrama ou resumo para você e para o time', 'Apagar o código antigo', 'Abrir um PR enorme'], 1, 'Escrever consolida o entendimento e ajuda quem vier depois.']
  ]
];
