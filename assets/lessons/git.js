/* Fase 03 — Git e fluxo profissional */
(window.CareerLessons = window.CareerLessons || { data: {} }).data['git'] = [
  /* 0 — Modelo mental */
  {
    d: `O Git fica muito mais simples com o modelo certo na cabeça:

- **Commit** — uma foto completa do projeto, identificada por um hash (\`a1b2c3d\`), que aponta para o(s) commit(s) **pai**. O histórico é um grafo de commits.
- **Branch** — só uma **etiqueta móvel** que aponta para um commit. Criar branch é barato: é escrever 41 bytes num arquivo.
- **HEAD** — "onde você está agora": normalmente aponta para uma branch.

Três áreas: **working directory** (seus arquivos), **staging/index** (o que vai no próximo commit, via \`git add\`) e **repositório** (commits gravados). \`git status\` mostra a diferença entre elas.`,
    why: `Quase todo "estraguei o Git" vem de não saber onde o HEAD está ou o que está no staging. Com esse modelo, comandos como reset, rebase e cherry-pick deixam de ser mágica: são só formas de mover etiquetas e copiar fotos.`,
    viz: { type: 'layers', title: 'As três áreas do Git', intro: 'Clique em cada área para ver o comando que move as mudanças.', layers: [
      { name: 'Working directory', tag: 'seus arquivos', c: '#ffc46b', desc: 'Onde você edita. Mudanças aqui ainda não fazem parte de nada. <code>git diff</code> mostra o que mudou desde o staging.' },
      { name: 'Staging (index)', tag: 'git add', c: '#5ef0ff', desc: 'A "prévia" do próximo commit. <code>git add -p</code> deixa escolher pedaço por pedaço. <code>git diff --staged</code> mostra o que vai entrar.' },
      { name: 'Repositório local', tag: 'git commit', c: '#9d7bff', desc: 'Commits gravados no seu <code>.git</code>. Cada commit é uma foto completa com ponteiro para o pai.' },
      { name: 'Remoto (origin)', tag: 'git push / fetch', c: '#6dffb0', desc: 'O repositório no servidor. <code>fetch</code> traz commits novos sem mexer nos seus arquivos; <code>pull</code> = fetch + merge (ou rebase).' }
    ] },
    ex: [
      { t: 'Explorando', lang: 'bash', code: `git status                       # o que mudou e o que está no staging
git log --oneline --graph --all  # o grafo de commits
git branch -v                    # branches e para onde apontam
cat .git/HEAD                    # ref: refs/heads/main
git add -p                       # adiciona por pedaços (revise o que entra!)` }
    ],
    key: ['Commit = foto completa + ponteiro para o pai.', 'Branch = etiqueta móvel; HEAD = onde você está.', 'working → staging (add) → repositório (commit) → remoto (push).', '`git log --oneline --graph --all` é seu mapa.'],
    q: { q: 'O que é uma branch no Git?', o: ['Uma cópia de todos os arquivos', 'Um ponteiro móvel para um commit', 'Um diretório separado'], a: 1, e: 'Por isso criar branch é instantâneo: é só uma referência.' },
    links: [['Pro Git (livro gratuito)', 'https://git-scm.com/book/en/v2'], ['Pro Git — Branches em poucas palavras', 'https://git-scm.com/book/en/v2/Git-Branching-Branches-in-a-Nutshell']]
  },
  /* 1 — merge vs rebase */
  {
    d: `Sua branch de feature saiu da main, e a main avançou. Duas formas de integrar:

**\`git merge main\`** cria um **commit de merge** com dois pais. Nada é reescrito; o histórico mostra que as linhas se juntaram. Seguro para branches compartilhadas.

**\`git rebase main\`** pega seus commits e **reaplica um a um** em cima da ponta da main. O resultado é linear e limpo, mas os commits são **novos** (hashes diferentes). Se alguém já tinha os antigos, vocês divergem.

Regra de ouro: **não faça rebase de commits que já estão em uma branch compartilhada**. Na sua branch local, antes do PR, rebase é ótimo. Depois de dar push num PR que outra pessoa usa, combine com o time (e use \`--force-with-lease\`, nunca \`--force\`).`,
    why: `No teste você marcou "não sei" aqui — e é a dúvida número 1 de quem chega num time. Muitos times pedem "rebase na main antes do merge" para manter o histórico linear. Saber o que acontece por baixo evita o clássico force-push que apaga trabalho de alguém.`,
    viz: { type: 'gitgraph' },
    ex: [
      { t: 'Os dois fluxos', lang: 'bash', code: `# Atualizar a feature com a main via MERGE
git switch feature/bateria
git fetch origin
git merge origin/main          # cria commit de merge se houver divergência

# ...ou via REBASE (histórico linear)
git fetch origin
git rebase origin/main         # reaplica seus commits em cima da main
# resolveu conflitos? git add <arquivos> && git rebase --continue
git push --force-with-lease    # só porque os hashes mudaram (branch sua)` }
    ],
    key: ['merge: junta com commit de merge, não reescreve.', 'rebase: recria seus commits em cima da base → histórico linear, hashes novos.', 'Nunca rebase commits já compartilhados (sem combinar).', 'Depois de rebase: `--force-with-lease`, não `--force`.'],
    q: { q: 'Depois de `git rebase main` numa branch que você já tinha enviado, o `git push` normal falha. Por quê?', o: ['Os commits foram recriados com novos hashes e o remoto tem os antigos', 'Rebase apaga a branch remota', 'Rebase não permite push'], a: 0, e: 'O histórico local divergiu do remoto. Se a branch é só sua, `git push --force-with-lease`.' },
    links: [['Pro Git — Rebasing', 'https://git-scm.com/book/en/v2/Git-Branching-Rebasing'], ['git-rebase (docs)', 'https://git-scm.com/docs/git-rebase']]
  },
  /* 2 — Rebase interativo */
  {
    d: `\`git rebase -i HEAD~5\` abre a lista dos últimos 5 commits e deixa você **editar o histórico** antes de compartilhá-lo:

- **pick** — mantém o commit.
- **reword** — mantém, mas edita a mensagem.
- **squash** — junta com o commit anterior e combina as mensagens.
- **fixup** — junta com o anterior e descarta a mensagem.
- **drop** — remove o commit.
- Reordenar linhas reordena commits.

Atalho poderoso: \`git commit --fixup <hash>\` cria um commit marcado como correção de outro; depois \`git rebase -i --autosquash main\` já os posiciona e junta sozinho.`,
    why: `Durante o desenvolvimento é normal acumular "wip", "arruma teste", "typo". Antes do PR, um rebase interativo transforma isso em 2–3 commits com significado — o que facilita a revisão e, depois, o \`git bisect\`.`,
    viz: { type: 'tabs', title: 'Antes e depois do rebase -i', tabs: [
      { label: 'Antes', code: `pick a1f3c2e feat: lê capacidade da bateria
pick 9b8e771 wip
pick 4c2d901 arruma typo
pick e7f1b08 feat: relatório em JSON
pick 3a9c5d2 fix teste do json`, lang: 'text', note: 'Histórico real de trabalho: honesto, mas ruim de revisar.' },
      { label: 'Editando', code: `pick a1f3c2e feat: lê capacidade da bateria
fixup 9b8e771 wip
fixup 4c2d901 arruma typo
pick e7f1b08 feat: relatório em JSON
fixup 3a9c5d2 fix teste do json`, lang: 'text', note: 'Você só troca as palavras no editor e salva.' },
      { label: 'Depois', code: `5d0e2a1 feat: lê capacidade da bateria
b71c9f4 feat: relatório em JSON`, lang: 'text', note: 'Dois commits limpos, cada um compilando e com propósito claro.' }
    ] },
    ex: [
      { t: 'Fluxo com fixup automático', lang: 'bash', code: `git log --oneline -5
git commit --fixup a1f3c2e          # correção do commit da bateria
git rebase -i --autosquash origin/main
# o editor já abre com o fixup no lugar certo; só salve` }
    ],
    key: ['`rebase -i` reescreve histórico local: pick, reword, squash, fixup, drop.', 'Use antes de compartilhar; depois de push, só na sua branch.', '`--fixup` + `--autosquash` automatiza a limpeza.', 'Objetivo: cada commit com um propósito e compilando.'],
    q: { q: 'Qual a diferença entre squash e fixup?', o: ['squash combina as mensagens; fixup descarta a mensagem do commit juntado', 'São idênticos', 'fixup apaga o código'], a: 0, e: 'Os dois juntam o commit ao anterior; só muda o que acontece com a mensagem.' },
    links: [['Pro Git — Reescrevendo histórico', 'https://git-scm.com/book/en/v2/Git-Tools-Rewriting-History']]
  },
  /* 3 — Conflitos */
  {
    d: `Um **conflito** acontece quando duas linhas de trabalho mudam o mesmo trecho e o Git não sabe qual manter. Ele para e marca o arquivo:

\`\`\`text
<<<<<<< HEAD
let limite = 80.0;
=======
let limite = cfg.temp_max;
>>>>>>> feature/config
\`\`\`

Como resolver com calma:
1. \`git status\` — veja quais arquivos estão em conflito.
2. Entenda a **intenção** de cada lado (às vezes a resposta é combinar os dois).
3. Edite, remova os marcadores, **compile e rode os testes**.
4. \`git add arquivo\` e \`git merge --continue\` (ou \`git rebase --continue\`).
5. Em pânico? \`git merge --abort\` / \`git rebase --abort\` voltam ao estado anterior.

Dica: \`git config --global merge.conflictstyle zdiff3\` mostra também como o trecho era **antes** dos dois lados mudarem — ajuda muito a entender a intenção.`,
    why: `Em times com vários devs mexendo no mesmo módulo (por exemplo, a lista de dispositivos suportados), conflitos são rotina. Resolver bem é entender as duas mudanças — e sempre compilar antes de concluir, porque um conflito "resolvido" pode quebrar o build.`,
    viz: { type: 'terminal', title: 'Resolvendo um conflito', host: 'voce@devdiag', cmds: [
      { cmd: 'git merge origin/main', out: 'Auto-merging src/bateria.rs\nCONFLICT (content): Merge conflict in src/bateria.rs\nAutomatic merge failed; fix conflicts and then commit the result.' },
      { cmd: 'git status', out: 'You have unmerged paths.\n  (fix conflicts and run "git commit")\n\nUnmerged paths:\n\tboth modified:   src/bateria.rs' },
      { cmd: 'git diff', out: '++<<<<<<< HEAD\n + let limite = 80.0;\n++||||||| base\n++ let limite = 75.0;\n++=======\n+ let limite = cfg.temp_max;\n++>>>>>>> origin/main', note: 'com zdiff3: base mostra o valor original' },
      { cmd: 'cargo test', out: 'test result: ok. 14 passed; 0 failed', note: 'depois de editar: compile e teste antes de concluir' },
      { cmd: 'git add src/bateria.rs && git commit', out: '[feature/bateria 7c1e2d0] Merge remote-tracking branch \'origin/main\'' }
    ] },
    ex: [
      { t: 'Comandos de socorro', lang: 'bash', code: `git merge --abort          # desiste do merge
git rebase --abort         # desiste do rebase
git checkout --ours  arq   # fica com a sua versão do arquivo
git checkout --theirs arq  # fica com a versão deles
git config --global merge.conflictstyle zdiff3` , n: 'Atenção: durante um **rebase**, "ours" e "theirs" ficam invertidos (ours = a base onde você está reaplicando).' }
    ],
    key: ['Conflito = mesmo trecho mudado dos dois lados.', 'Entenda a intenção; às vezes a solução combina ambos.', 'Sempre compile/teste antes do `--continue`.', '`--abort` desfaz com segurança; `zdiff3` mostra a base.'],
    q: { q: 'Qual comando desiste de um rebase com conflito e volta ao estado anterior?', o: ['git rebase --skip', 'git rebase --abort', 'git reset --hard HEAD~1'], a: 1, e: '`--abort` restaura a branch como estava antes de começar o rebase.' },
    links: [['Pro Git — Conflitos básicos', 'https://git-scm.com/book/en/v2/Git-Branching-Basic-Branching-and-Merging'], ['git-merge (docs)', 'https://git-scm.com/docs/git-merge']]
  },
  /* 4 — Commits e Conventional Commits */
  {
    d: `Bons commits são **pequenos** e **atômicos**: uma mudança lógica por commit, compilando. Isso facilita revisão, revert e bisect.

Uma boa mensagem:
- **Assunto** no imperativo, até ~50 caracteres: "Adiciona leitura de capacidade da bateria".
- Linha em branco, depois o **corpo** explicando **por quê** (o *o quê* o diff já mostra).

**Conventional Commits** é um padrão popular para o assunto: \`tipo(escopo): descrição\`.
- \`feat\` nova funcionalidade · \`fix\` correção · \`refactor\` sem mudar comportamento · \`docs\`, \`test\`, \`chore\`, \`perf\`, \`ci\`.
- \`feat!:\` ou \`BREAKING CHANGE:\` no corpo indicam quebra de compatibilidade.

Ferramentas geram changelog e versão automaticamente a partir disso.`,
    why: `Seu histórico é lido por revisores hoje e por quem investigar um bug daqui a um ano (talvez você). "fix" não diz nada; "fix(bateria): trata capacity ausente em baterias Dell" economiza horas de investigação.`,
    viz: { type: 'tabs', title: 'Ruim × bom', tabs: [
      { label: 'Ruim', lang: 'text', code: `ajustes
wip
fix
mudanças na bateria e no usb e no relatório`, note: 'Não diz o porquê, mistura assuntos, impossível de reverter só uma parte.' },
      { label: 'Bom', lang: 'text', code: `feat(bateria): lê capacidade e ciclos via sysfs

Algumas baterias não expõem "capacity"; nesses casos
calculamos energy_now / energy_full. Ver issue #42.

fix(usb): ignora hubs internos na contagem de portas
refactor(core): extrai trait LeitorSysfs`, note: 'Um assunto por commit, imperativo, corpo com motivo.' }
    ] },
    ex: [
      { t: 'Montando um commit atômico', lang: 'bash', code: `git add -p src/bateria.rs        # escolhe só os trechos da bateria
git diff --staged                 # confere o que vai entrar
git commit                        # abre o editor: assunto + linha em branco + corpo
git commit --amend                # ajusta o último commit (antes do push)` }
    ],
    key: ['Um commit = uma mudança lógica que compila.', 'Assunto imperativo e curto; corpo explica o porquê.', 'Conventional Commits: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`.', '`git add -p` ajuda a separar assuntos.'],
    q: { q: 'Qual mensagem segue Conventional Commits?', o: ['Arrumei o bug', 'fix(usb): corrige contagem de portas em hubs', 'FIX!!! usb'], a: 1, e: 'Formato `tipo(escopo): descrição`.' },
    links: [['Conventional Commits', 'https://www.conventionalcommits.org/pt-br/v1.0.0/'], ['Pro Git — Contribuindo (mensagens)', 'https://git-scm.com/book/en/v2/Distributed-Git-Contributing-to-a-Project']]
  },
  /* 5 — Pull requests */
  {
    d: `Um **pull request** (PR) é um pedido para integrar sua branch. Um bom PR é fácil de revisar:

- **Pequeno**: idealmente < 400 linhas. PRs grandes recebem revisões rasas.
- **Uma intenção**: não misture refactor com feature nova.
- **Descrição**: o problema, a solução, **como testar** e o que ficou de fora. Prints/logs quando ajudarem.
- **Pronto para revisão**: CI verde, \`cargo fmt\` e \`clippy\` limpos, sem código comentado.
- Use **draft PR** para pedir opinião cedo.

Ao pedir review, diga onde quer atenção: "não tenho certeza do tratamento de erro em \`ler_capacidade\`".`,
    why: `Seus PRs são a forma mais visível do seu trabalho para o time. PRs pequenos e bem descritos são aprovados mais rápido, geram revisões melhores e mostram maturidade — importante enquanto você ganha autonomia.`,
    viz: { type: 'sequence', title: 'Ciclo de vida de um PR', actors: ['Você', 'GitHub/CI', 'Revisor'], steps: [
      { from: 0, to: 1, label: 'push + abrir PR', note: 'Descrição com problema, solução e como testar.' },
      { from: 1, to: 0, label: 'CI: fmt, clippy, testes', kind: 'res', note: 'Corrija o CI antes de chamar alguém.' },
      { from: 0, to: 2, label: 'pede review', note: 'Indique onde quer atenção.' },
      { from: 2, to: 0, label: 'comentários', kind: 'res', note: 'Sugestões, dúvidas, pedidos de mudança.' },
      { from: 0, to: 1, label: 'commits de ajuste', note: 'Responda cada comentário (com o commit ou explicando).' },
      { from: 2, to: 1, label: 'aprova', kind: 'res' },
      { from: 0, to: 1, label: 'merge (squash/rebase/merge)', note: 'Conforme a convenção do time.' }
    ] },
    ex: [
      { t: 'Modelo de descrição', lang: 'text', code: `## Problema
Baterias sem o atributo "capacity" geravam panic no relatório.

## Solução
Calcula a capacidade por energy_now / energy_full quando "capacity" não existe.

## Como testar
cargo test bateria
devdiag bateria --sysfs-root fixtures/dell-sem-capacity

## Fora do escopo
Baterias que não expõem energy_* (abrir issue separada).` }
    ],
    key: ['PR pequeno e com uma intenção.', 'Descrição: problema, solução, como testar.', 'CI verde antes de pedir review.', 'Diga ao revisor onde quer atenção.'],
    q: { q: 'O que mais acelera a revisão de um PR?', o: ['PR grande com tudo junto', 'PR pequeno, focado e com "como testar"', 'Sem descrição, o código fala por si'], a: 1, e: 'Revisores conseguem entender e validar rápido um PR focado e bem descrito.' },
    links: [['GitHub Docs — Pull requests', 'https://docs.github.com/pt/pull-requests'], ['Google — Small CLs', 'https://google.github.io/eng-practices/review/developer/small-cls.html']]
  },
  /* 6 — Code review */
  {
    d: `Revisar código é tão importante quanto escrever. O que observar, em ordem:

1. **Design** — a mudança faz sentido aqui? Resolve o problema certo?
2. **Corretude** — casos de borda, erros tratados, concorrência.
3. **Legibilidade** — nomes, tamanho das funções, comentários onde há "porquê".
4. **Testes** — cobrem o comportamento novo?
5. Estilo — deixe para \`fmt\`/\`clippy\`.

Como comentar bem: seja específico, explique o motivo, sugira em vez de ordenar ("o que acha de…?"), e marque o peso: *nit* (detalhe), *sugestão*, *bloqueante*. Elogie o que está bom.

Recebendo review: não é sobre você, é sobre o código. Responda todos os comentários, pergunte quando não entender.`,
    why: `Mesmo no início, você pode revisar PRs da equipe: ler código alheio é uma das formas mais rápidas de aprender a base de código e Rust idiomático. Perguntas honestas ("por que Arc aqui e não Rc?") são revisões valiosas.`,
    viz: { type: 'tabs', title: 'Comentários de review', tabs: [
      { label: 'Ruim', lang: 'text', code: `Isso está errado.
Muda isso.
??`, note: 'Sem motivo, sem alternativa, sem peso.' },
      { label: 'Bom', lang: 'text', code: `[bloqueante] Se /sys/class/power_supply estiver vazio,
read_dir().next().unwrap() vai dar panic. Que tal retornar
DiagErro::NaoEncontrado?

[nit] "pct" poderia ser "capacidade_pct" para ficar claro.

Gostei de ter extraído a trait LeitorSysfs — facilita testar.`, note: 'Específico, explica o porquê, propõe solução, indica o peso.' }
    ] },
    ex: [
      { t: 'Checklist rápido de review (Rust)', lang: 'text', code: `[ ] unwrap()/expect() em código que pode falhar com dados reais?
[ ] erros com contexto suficiente para depurar?
[ ] clone() desnecessário? lifetimes poderiam evitar?
[ ] loops O(n²) sobre dados que podem crescer?
[ ] unsafe justificado e comentado?
[ ] testes cobrem o caso novo e o caso de erro?` }
    ],
    key: ['Ordem: design → corretude → legibilidade → testes → estilo.', 'Comente com motivo, alternativa e peso (nit/sugestão/bloqueante).', 'Revisar código alheio é estudo.', 'Ao receber: responda tudo, pergunte sem medo.'],
    q: { q: 'Qual comentário de review é mais útil?', o: ['"Isso está ruim."', '"[bloqueante] unwrap() aqui dá panic se o arquivo não existir; sugiro retornar DiagErro::NaoEncontrado."', '"Muda o nome."'], a: 1, e: 'Específico, explica o risco e sugere solução.' },
    links: [['Google — Como fazer code review', 'https://google.github.io/eng-practices/review/reviewer/'], ['Conventional Comments', 'https://conventionalcomments.org/']]
  },
  /* 7 — stash, cherry-pick, reflog */
  {
    d: `Três comandos de "resgate":

- **\`git stash\`** — guarda suas mudanças não commitadas numa pilha e limpa o working directory. \`git stash pop\` traz de volta. Útil para trocar de branch rapidinho. \`git stash -u\` inclui arquivos novos.
- **\`git cherry-pick <hash>\`** — copia **um commit** de outra branch para a atual (cria um commit novo com a mesma mudança). Clássico: levar um fix da main para uma branch de release.
- **\`git reflog\`** — o diário de onde o HEAD esteve, inclusive commits "perdidos" após reset ou rebase. Com ele você recupera quase tudo: ache o hash e \`git switch -c resgate <hash>\` ou \`git reset --hard <hash>\`.

O Git raramente apaga commits na hora: eles ficam no reflog por ~90 dias.`,
    why: `Vai acontecer: alguém pede um fix urgente enquanto você está no meio de outra coisa (stash), um fix precisa ir para a versão que está nos testes de fábrica (cherry-pick), ou um rebase dá errado (reflog). Saber que quase nada se perde tira o medo de usar o Git.`,
    viz: { type: 'terminal', title: 'Recuperando commits "perdidos"', host: 'voce@devdiag', cmds: [
      { cmd: 'git reset --hard HEAD~3', out: 'HEAD is now at 1a2b3c4 feat: lista dispositivos USB', note: 'ops — 3 commits sumiram do log' },
      { cmd: 'git reflog', out: '1a2b3c4 HEAD@{0}: reset: moving to HEAD~3\n9f8e7d6 HEAD@{1}: commit: feat: relatório JSON\n5c4b3a2 HEAD@{2}: commit: fix: trata capacity ausente\n0e1d2c3 HEAD@{3}: commit: feat: lê ciclos da bateria', note: 'o diário mostra onde o HEAD esteve' },
      { cmd: 'git reset --hard 9f8e7d6', out: 'HEAD is now at 9f8e7d6 feat: relatório JSON', note: 'de volta!' },
      { cmd: 'git stash -u', out: 'Saved working directory and index state WIP on feature/usb: 9f8e7d6 feat: relatório JSON' },
      { cmd: 'git cherry-pick 5c4b3a2', out: '[release/1.2 c0ffee1] fix: trata capacity ausente\n 1 file changed, 6 insertions(+), 1 deletion(-)', note: 'leva só o fix para outra branch' }
    ] },
    ex: [
      { t: 'Atalhos úteis', lang: 'bash', code: `git stash list                 # pilha de stashes
git stash pop                  # aplica e remove o último
git switch -c resgate HEAD@{2} # cria branch num ponto antigo do reflog
git cherry-pick -x <hash>      # -x anota de onde veio o commit` }
    ],
    key: ['stash: guarda mudanças temporariamente.', 'cherry-pick: copia um commit para a branch atual.', 'reflog: diário do HEAD — recupera commits após reset/rebase.', 'Commits ficam recuperáveis por semanas.'],
    q: { q: 'Você fez reset --hard e perdeu commits locais. O que fazer?', o: ['Nada, foram apagados', 'git reflog, achar o hash e voltar para ele', 'git revert HEAD'], a: 1, e: 'O reflog guarda por onde o HEAD passou; os commits continuam no repositório.' },
    links: [['git-reflog (docs)', 'https://git-scm.com/docs/git-reflog'], ['Pro Git — Stash', 'https://git-scm.com/book/en/v2/Git-Tools-Stashing-and-Cleaning']]
  },
  /* 8 — log, blame, bisect */
  {
    d: `Ferramentas de **investigação**:

- **\`git log\`** — filtros poderosos: \`-p\` (com diff), \`--author\`, \`--since\`, \`-S "texto"\` (commits que adicionaram/removeram esse texto), \`-- caminho\` (só um arquivo), \`-L :funcao:arquivo\` (histórico de uma função).
- **\`git blame arquivo\`** — quem mudou cada linha por último e em qual commit. Não é para culpar: é para achar o **contexto** (o commit e a discussão do PR). \`-w\` ignora mudanças de espaço.
- **\`git bisect\`** — busca binária no histórico! Você marca um commit **bom** e um **ruim**; o Git faz checkout no meio e você diz se está bom ou ruim. Em ~log₂(n) passos ele acha o commit que introduziu o bug. Com \`git bisect run <script>\` é automático.`,
    why: `"O teste de bateria funcionava na versão de março e agora falha" — com 300 commits no meio, bisect acha o culpado em ~9 passos. É a busca binária da fase 01 aplicada ao seu dia a dia de investigação de bugs.`,
    viz: { type: 'terminal', title: 'git bisect em ação', host: 'voce@devdiag', cmds: [
      { cmd: 'git bisect start', out: 'status: waiting for both good and bad commits' },
      { cmd: 'git bisect bad HEAD', out: 'status: waiting for good commit(s), bad commit known' },
      { cmd: 'git bisect good v1.0', out: 'Bisecting: 150 revisions left to test after this (roughly 7 steps)\n[3f2e1d0] refactor: extrai LeitorSysfs' },
      { cmd: 'git bisect run cargo test bateria', out: 'running cargo test bateria\n...\n8a7b6c5 is the first bad commit\ncommit 8a7b6c5\n    perf: cacheia leituras do sysfs\n\nbisect found first bad commit', note: 'o Git testou cada ponto sozinho' },
      { cmd: 'git bisect reset', out: 'Previous HEAD position was 8a7b6c5\nSwitched to branch \'main\'' },
      { cmd: 'git log -S "power_supply" --oneline', out: 'c1d2e3f feat: suporte a múltiplas baterias\n0a9b8c7 feat: lê /sys/class/power_supply', note: 'commits que mexeram nesse texto' }
    ] },
    ex: [
      { t: 'Consultas que valem ouro', lang: 'bash', code: `git log --oneline --since="2 weeks" -- src/bateria.rs
git log -L :ler_capacidade:src/bateria.rs   # história de uma função
git blame -w -L 40,60 src/bateria.rs         # quem mexeu nessas linhas
git show 8a7b6c5                             # o commit completo` }
    ],
    key: ['`git log -S` acha quando um texto apareceu/sumiu.', '`git blame` dá contexto (commit/PR), não culpa.', '`git bisect` = busca binária por commit ruim, ~log₂(n) passos.', '`bisect run` automatiza com um comando de teste.'],
    q: { q: 'Com 512 commits entre o bom e o ruim, quantos passos o bisect leva, aproximadamente?', o: ['9', '256', '512'], a: 0, e: 'log₂ 512 = 9.' },
    links: [['git-bisect (docs)', 'https://git-scm.com/docs/git-bisect'], ['git-log (docs)', 'https://git-scm.com/docs/git-log']]
  },
  /* 9 — Ler o fluxo de uma funcionalidade */
  {
    d: `Entrar numa base de código grande é uma habilidade treinável. Um método:

1. **Escolha uma funcionalidade concreta** (ex.: "o teste de bateria").
2. **Ache a porta de entrada**: o comando da CLI, o RPC, o handler. Busque a string que aparece para o usuário (\`rg "Battery test"\`).
3. **Siga as chamadas** com "ir para definição" do rust-analyzer. Anote o caminho: CLI → serviço → driver/leitor → sysfs.
4. **Rode e observe**: logs com \`RUST_LOG=debug\`, breakpoints, testes existentes daquele módulo.
5. **Leia os testes**: eles mostram como o código é *usado*.
6. **Desenhe** o fluxo (caixas e setas) e mostre a alguém do time para validar.
7. Use **git log/blame** para entender o porquê de decisões estranhas.`,
    why: `É o desafio do mês e a habilidade que mais acelera sua autonomia na equipe: conseguir explicar de onde vem e para onde vai um teste de diagnóstico. Depois de fazer isso com 2–3 funcionalidades, o resto da base fica familiar.`,
    viz: { type: 'sequence', title: 'Exemplo: rastreando "teste de bateria"', actors: ['CLI', 'serviço', 'diagnóstico', 'sysfs'], steps: [
      { from: 0, to: 0, label: 'rg "battery" → main.rs', note: 'Ache a entrada pela string que o usuário vê.' },
      { from: 0, to: 1, label: 'Comando::Bateria → executar()', note: 'Siga com "Go to definition".' },
      { from: 1, to: 2, label: 'DiagBateria::rodar()' },
      { from: 2, to: 3, label: 'ler capacity, status, cycle_count' },
      { from: 3, to: 2, label: 'valores (strings)', kind: 'res' },
      { from: 2, to: 1, label: 'Resultado::Alerta', kind: 'res', note: 'Onde estão as regras (limites)? Anote.' },
      { from: 1, to: 0, label: 'relatório', kind: 'res', note: 'Desenhe esse caminho e valide com o time.' }
    ] },
    ex: [
      { t: 'Ferramentas de exploração', lang: 'bash', code: `rg -n "Battery test" --type rust        # ripgrep: busca rápida
rg -n "fn rodar" src/diagnostico/
RUST_LOG=debug cargo run -- bateria       # logs detalhados (se usar tracing/env_logger)
cargo test bateria -- --nocapture         # rode os testes do módulo e veja a saída
git log --oneline -- src/diagnostico/bateria.rs` }
    ],
    key: ['Comece por uma funcionalidade concreta e sua porta de entrada.', 'Siga chamadas com o rust-analyzer; anote o caminho.', 'Testes mostram o uso real do código.', 'Desenhe o fluxo e valide com alguém.'],
    q: { q: 'Qual é um bom primeiro passo para entender uma funcionalidade numa base grande?', o: ['Ler todos os arquivos em ordem alfabética', 'Achar a porta de entrada (ex.: buscar a string que o usuário vê)', 'Reescrever o módulo'], a: 1, e: 'Partir de um ponto concreto e seguir as chamadas é muito mais eficiente.' },
    links: [['ripgrep', 'https://github.com/BurntSushi/ripgrep'], ['rust-analyzer — manual', 'https://rust-analyzer.github.io/']]
  }
];
