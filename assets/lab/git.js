/* Laboratório da fase 03 — exercícios práticos com verificações automáticas. */
(window.CareerLabData = window.CareerLabData || {})['git'] = [
  {
    id: 'git-rebase', t: 1, lang: 'text', file: 'comandos.sh', title: 'Atualizar a branch com rebase',
    desc: 'Você está na branch `feat/udev-monitor`, que já foi enviada para o remoto. A `main` andou. Escreva, **um por linha**, os comandos para:\n\n1. buscar as novidades do remoto;\n2. reaplicar seus commits em cima da `origin/main`;\n3. enviar a branch reescrita **com segurança** (sem atropelar commits de outra pessoa).',
    starter: `# um comando por linha
`,
    solution: `git fetch origin
git rebase origin/main
git push --force-with-lease`,
    hint: 'O envio seguro depois de reescrever o histórico é `git push --force-with-lease`, não `--force`.',
    tests: [
      { n: 'busca o remoto (git fetch)', re: '^\\s*git\\s+fetch\\b' },
      { n: 'faz rebase sobre origin/main', re: '^\\s*git\\s+rebase\\s+(origin\\/main|main)\\b' },
      { n: 'envia com --force-with-lease', re: '^\\s*git\\s+push\\b.*--force-with-lease' },
      { n: 'não usa --force puro', re: '^\\s*git\\s+push\\b.*(--force(?!-with-lease)|\\s-f\\b)', not: true },
      { n: 'não faz merge da main', re: '^\\s*git\\s+merge\\b', not: true }
    ]
  },
  {
    id: 'git-interativo', t: 2, lang: 'text', file: 'git-rebase-todo', title: 'Arrumar commits no rebase interativo',
    desc: 'Este é o arquivo que o `git rebase -i HEAD~4` abriu. Edite as ações para:\n\n- juntar `fix typo` ao commit `feat: ler capacidade da bateria`, **descartando** a mensagem dele;\n- trocar a mensagem do commit `wip` (sem mudar o conteúdo);\n- manter os outros como estão.\n\nNão mude a ordem das linhas.',
    starter: `pick a1b2c3d feat: ler capacidade da bateria
pick e4f5a6b fix typo
pick 0c1d2e3 wip
pick 9f8e7d6 test: casos de bateria ausente`,
    solution: `pick a1b2c3d feat: ler capacidade da bateria
fixup e4f5a6b fix typo
reword 0c1d2e3 wip
pick 9f8e7d6 test: casos de bateria ausente`,
    hint: '`fixup` (ou `f`) junta ao anterior descartando a mensagem; `squash` juntaria mantendo. Para só trocar a mensagem, `reword` (ou `r`).',
    tests: [
      { n: 'primeiro commit continua como pick', re: '^\\s*(pick|p)\\s+a1b2c3d\\b' },
      { n: '"fix typo" vira fixup', re: '^\\s*(fixup|f)\\s+e4f5a6b\\b' },
      { n: '"wip" vira reword', re: '^\\s*(reword|r)\\s+0c1d2e3\\b' },
      { n: 'commit de testes continua como pick', re: '^\\s*(pick|p)\\s+9f8e7d6\\b' },
      { n: 'ordem preservada', re: 'a1b2c3d[\\s\\S]*e4f5a6b[\\s\\S]*0c1d2e3[\\s\\S]*9f8e7d6' }
    ]
  },
  {
    id: 'git-mensagem', t: 4, lang: 'text', file: 'COMMIT_EDITMSG', title: 'Mensagem de commit no padrão',
    desc: 'Você corrigiu um bug: a leitura de `energy_full` falhava quando o arquivo vinha com quebra de linha. Escreva a mensagem de commit seguindo **Conventional Commits**:\n\n- título com tipo `fix`, escopo `bateria` e até 72 caracteres;\n- uma linha em branco;\n- um corpo explicando **o porquê** (pelo menos uma frase).',
    starter: ``,
    solution: `fix(bateria): ignorar quebra de linha ao ler energy_full

O sysfs devolve os valores com \\n no fim e o parse falhava,
marcando baterias boas como "sem leitura".`,
    hint: 'Formato: `fix(bateria): descrição curta`, linha vazia, e depois o motivo em frases normais.',
    tests: [
      { n: 'título começa com fix(bateria):', re: '^fix\\(bateria\\): \\S', f: '' },
      { n: 'título com até 72 caracteres', re: '^[^\\n]{1,72}(\\n|$)', f: '' },
      { n: 'linha em branco depois do título', re: '^[^\\n]+\\n\\n\\S', f: '' },
      { n: 'corpo com pelo menos uma frase', re: '^[^\\n]+\\n\\n[^\\n]{20,}', f: '' }
    ]
  },
  {
    id: 'git-reflog', t: 7, lang: 'text', file: 'comandos.sh', title: 'Recuperar commits perdidos',
    desc: 'Você rodou `git reset --hard HEAD~3` por engano e perdeu 3 commits locais. Escreva os comandos para:\n\n1. ver o histórico de para onde o HEAD apontou;\n2. criar uma branch chamada `recuperado` apontando para o estado de **antes** do reset (`HEAD@{1}`).',
    starter: `# um comando por linha
`,
    solution: `git reflog
git branch recuperado HEAD@{1}`,
    hint: '`git reflog` lista os movimentos do HEAD. `git branch <nome> <referência>` cria uma branch sem mudar de branch.',
    tests: [
      { n: 'consulta o reflog', re: '^\\s*git\\s+reflog\\b' },
      { n: 'cria a branch recuperado em HEAD@{1}', re: '^\\s*git\\s+(branch|switch\\s+-c|checkout\\s+-b)\\s+recuperado\\s+HEAD@\\{1\\}' },
      { n: 'não roda outro reset --hard', re: '^\\s*git\\s+reset\\s+--hard', not: true }
    ]
  },
  {
    id: 'git-bisect', t: 8, lang: 'text', file: 'comandos.sh', title: 'Achar o commit que quebrou com bisect',
    desc: 'A versão `v1.4` funcionava; a atual (`HEAD`) não. Os testes (`cargo test`) detectam o problema. Escreva os comandos para:\n\n1. iniciar o bisect;\n2. marcar o commit atual como ruim;\n3. marcar `v1.4` como bom;\n4. deixar o Git testar cada passo sozinho com `cargo test`;\n5. encerrar e voltar ao estado normal.',
    starter: `# um comando por linha
`,
    solution: `git bisect start
git bisect bad
git bisect good v1.4
git bisect run cargo test
git bisect reset`,
    hint: '`git bisect run <comando>` usa o código de saída do comando: 0 = bom, outro = ruim.',
    tests: [
      { n: 'inicia o bisect', re: '^\\s*git\\s+bisect\\s+start\\b' },
      { n: 'marca o atual como ruim', re: '^\\s*git\\s+bisect\\s+bad\\b' },
      { n: 'marca v1.4 como bom', re: '^\\s*git\\s+bisect\\s+good\\s+v1\\.4\\b' },
      { n: 'automatiza com cargo test', re: '^\\s*git\\s+bisect\\s+run\\s+cargo\\s+test\\b' },
      { n: 'encerra com reset', re: '^\\s*git\\s+bisect\\s+reset\\b' }
    ]
  }
];
