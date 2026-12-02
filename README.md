# Career OS — Dashboard de evolução profissional

Dashboard interativo de estudos, checklist e roadmap (dezembro de 2026 a dezembro de 2027),
com interface 3D, animações e gamificação.

## Roadmap 2027
13 fases, de dezembro de 2026 a dezembro de 2027. O plano parte de Rust básico (ownership, `Result`/`?`)
e foca nas lacunas: estruturas de dados e algoritmos, Rust intermediário (traits, lifetimes, async), Git,
Linux para dispositivos (sysfs, udev), gRPC, redes, Docker/CI, arquitetura, performance e frontend.

O fio condutor é o **devdiag**, uma ferramenta de diagnóstico de hardware em Rust que nasce como CLI na fase 05
e evolui a cada fase: diagnósticos em paralelo com tokio, serviço gRPC, imagem Docker com CI,
workspace bem arquitetado, otimização com profiling e, por fim, um painel web em React.

## Material de estudo
Cada um dos 133 tópicos do roadmap tem uma página de estudo própria (`#/learn/<fase>/<tópico>`), aberta pelo
botão de livro no roadmap, pela missão do dia ou pela paleta de comandos. Cada página tem:

- **O que é** — explicação direta, sem tom de iniciante.
- **No seu dia a dia** — por que importa para diagnóstico de hardware, para o time de Rust e para o devdiag.
- **Veja funcionando** — um visual interativo: Big-O comparado, tabela hash, busca binária e ordenação passo a passo,
  grafo com BFS/DFS, código Rust executado linha a linha (ownership, borrow, drop), linha do tempo de lifetimes,
  grafo do Git (merge × rebase), árvore do sysfs, terminal com saídas reais (`udevadm`, `lsusb`, `tcpdump`…),
  diagramas de sequência (gRPC, TCP, TLS), camadas de imagem Docker, threads × async, race condition,
  flamegraph, ciclo de render do React e arquitetura hexagonal.
- **Exemplos** de código ligados ao seu contexto, com botão de copiar.
- **Pontos-chave**, **teste rápido** com explicação e **links** para documentação oficial.

As lições ficam em `assets/lessons/<id-da-fase>.js` e são carregadas sob demanda. A missão do dia e a visão geral
mostram o **próximo tópico** do roadmap, e o tempo de Pomodoro é somado por fase.

## Testes, provas e revisão espaçada
- **Teste do tópico:** 5 perguntas com explicação no fim de cada lição (a da lição + 4 de `assets/quiz/<fase>.js`,
  532 perguntas no total). Acertando 4 ou mais, o tópico fica **★ dominado**; a nota aparece ao lado do tópico no roadmap.
- **Checklist do módulo:** cada fase mostra tópicos estudados, dominados, a nota da **prova do módulo**
  (15 perguntas sorteadas entre todos os tópicos, com a lista do que revisar) e quantas perguntas vencem hoje.
- **Revisão espaçada de perguntas:** toda pergunta respondida (ou de tópico marcado como estudado) entra num
  agendamento estilo Anki: errou, volta na mesma sessão e no dia seguinte; acertou, você escolhe Difícil/Bom/Fácil e o
  intervalo cresce. Botões **Revisar módulo** (`#/review/<fase>`) e **Revisão geral** (`#/review`, também na tela Hoje).
  Até 12 perguntas novas por dia; as opções são embaralhadas a cada vez. Atalhos: `1`–`4` respondem, `Enter` avança.

## Flashcards (repetição espaçada)
Aba **Flashcards** (ou "Cards" no celular), com agendamento no estilo do Anki: passos de aprendizado (1 e 10 min),
intervalos SM-2, botões **Errei / Difícil / Bom / Fácil** com o próximo intervalo, cartas irmãs adiadas para o
dia seguinte e limite de cartas novas por dia por baralho. Atalhos: `Espaço` mostra a resposta, `1`–`4` avaliam e `R` repete o áudio.

- **Importar do Anki:** `.apkg` e `.colpkg` (formato atual `anki21b`, comprimido com zstd, e os antigos
  `anki21`/`anki2`), além de exportações em texto (`.txt`/`.csv`). Vêm junto: áudio gravado, imagens, o modelo
  e o CSS de cada tipo de nota (frente/verso, inversas, cloze, campo de digitar a resposta) e o progresso que já
  existia no Anki, se o pacote foi exportado com agendamento.
- Cartas e mídia ficam no **IndexedDB** do dispositivo. O progresso fica em `state.flash` e vai junto na sincronização.
- **Baralhos na nuvem:** com a sincronização ligada, um baralho importado é enviado para o Vercel Blob
  (`api/decks.js`: cartas em partes gzip e mídia agrupada em pacotes de até ~3,5 MB, por causa do limite de
  4,5 MB das Functions). Nos outros dispositivos ele aparece em "Na nuvem" e é baixado com um toque, sem o arquivo.
  Um baralho de ~200 MB vira umas 60 gravações, uma vez só.
- O HTML das cartas importadas é higienizado com DOMPurify e exibido num Shadow DOM, então scripts de baralhos
  de terceiros não rodam e o CSS deles não afeta o app.
- **Baralhos próprios:** `assets/flash/core.js` (cerca de 2.000 palavras mais usadas, com tradução e exemplo)
  e `assets/flash/phrases.js` (cerca de 300 frases de conversa, reuniões, Slack, code review, inglês técnico,
  entrevista e viagem). A pronúncia usa a voz do navegador; para áudio de pessoas reais, importe um baralho do Anki.
- Bibliotecas de terceiros em `assets/vendor/` (JSZip, sql.js, fzstd, DOMPurify), carregadas só quando necessárias.

## Desempenho no celular
Em celulares e telas de toque o app entra em **modo leve** automaticamente: o campo de estrelas é desenhado
uma vez (estático), as barras não usam desfoque de vidro, a aurora e os ícones flutuantes ficam parados e as
cenas 3D usam menos resolução e sem antialias. O progresso é enviado para a nuvem agrupado (45 s sem
mudanças, ao sair do app ou ao terminar uma sessão de flashcards), para ficar dentro do plano gratuito do Blob.

## Laboratório (exercícios práticos com testes)
**56 exercícios** espalhados pelas 13 fases, numa IDE no navegador (`#/lab`, também na lição de cada tópico e
no painel de cada fase): editor com destaque de sintaxe, números de linha, Tab/indentação automática, abas
com o seu código e os testes (só leitura), console com ✓/✗ por teste, dica e solução de referência.
`Ctrl/⌘ + Enter` roda os testes. O rascunho e o resultado sincronizam com o resto do progresso.

- **Rust** (algoritmos, traits, sysfs, concorrência/tokio, gRPC, arquitetura, performance): o código do aluno,
  os testes e um pequeno executor de testes viram um programa que roda no **Rust Playground** oficial,
  via `api/run.js` (evita CORS; só o código do exercício é enviado). `tokio`, `serde` e `futures` estão disponíveis.
- **Configuração** (regras udev, comandos git/Linux/tcpdump, `.proto`, Dockerfile, compose, GitHub Actions,
  README e ADR): verificações automáticas do conteúdo, funcionam offline.
- **JavaScript** (frontend): roda num Web Worker isolado no próprio navegador.

Arquivos: `assets/js/lab-core.js` (monta e interpreta os testes, também usado na verificação),
`assets/js/lab.js` (IDE e telas), `assets/css/lab.css` e `assets/lab/<fase>.js` (exercícios).
Cada exercício foi verificado: a solução de referência passa em todos os testes e o código inicial falha.

## Check-up técnico
Na página **Skills**, um teste de 10 perguntas de múltipla escolha (2 de Rust + 1 de cada outra área,
sorteadas de um banco de 20) mede o nível por área. Cada resposta vem com explicação, e o resultado
aponta as fases do roadmap para revisar. O histórico fica salvo: refaça ao fim de cada fase para ver a evolução.

## Destaques
- **Career Core 3D** — núcleo de plasma (shader com ruído simplex) orbitado pelas 13 fases do roadmap.
  Fases concluídas brilham em verde, a atual pulsa em ciano. Arraste para girar, clique numa fase para abri-la.
- **Skill Crown 3D** — colunas hexagonais que crescem conforme o domínio de cada área.
- **Hall of Fame 3D** — troféu metálico que ganha brilho a cada conquista, com medalhas em órbita.
- Campo de estrelas em WebGL, aurora animada, bordas com spotlight que segue o cursor, botões magnéticos,
  títulos com revelação palavra a palavra, contadores animados, confete e XP flutuante ao concluir tarefas.
- Roadmap em linha do tempo com fases expansíveis, heatmap de consistência (26 semanas),
  Pomodoro com anel de progresso, flip cards de inglês com pronúncia (Web Speech API),
  paleta de comandos (`Ctrl/⌘ + K` ou `/`) e navegação por hash (`#/roadmap`, botão voltar funciona).
- Ícones 3D por fase (roadmap, hero, missão do dia, modal do desafio, tooltip do Career Core e paleta),
  com flutuação, brilho conforme o estado da fase e inclinação no hover.
- Ícones 3D das conquistas: em cinza com cadeado enquanto bloqueadas, com animação de revelação ao
  desbloquear, no aviso de conquista e nas faces das medalhas do troféu 3D.
- Responsivo, com dock inferior no celular, e respeita `prefers-reduced-motion`.
  Sem WebGL, as cenas 3D caem para um fallback em CSS.

## Como usar
- Abra `index.html` no navegador (ou sirva a pasta com qualquer servidor estático).
- O progresso fica salvo localmente no navegador (`localStorage`, chave `careerOS`).
  O checklist usa chaves estáveis (`id-da-fase:índice`). Um progresso salvo no roadmap antigo
  é guardado em `legacyV1`, em vez de ser atribuído a tópicos que mudaram.
- Missão diária, Pomodoro, notas, English Lab, conquistas e diário estão incluídos.
- **Seus dados** (clique no avatar ou busque "backup" na paleta): exportar/importar backup em `.json`
  e sincronizar entre dispositivos com um código.
- **Instalável (PWA)**: no celular ou no Chrome/Edge, "Instalar app" / "Adicionar à tela inicial".
  Depois da primeira visita, roadmap e lições funcionam offline.

## Estrutura
```
index.html              marcação das páginas
assets/css/styles.css   design system (tokens, componentes, responsivo)
assets/js/data.js       conteúdo: roadmap, rotinas, skills, frases, conquistas, check-up, ícones
assets/js/fx.js         micro-interações: confete, contadores, spotlight, tilt, som
assets/js/scene.js      cenas 3D (Three.js carregado via import map do jsDelivr)
assets/js/app.js        estado, renderização, navegação, timer, paleta, lições, backup/sync
assets/js/widgets.js    visuais interativos das lições
assets/css/learn.css    estilos das lições, widgets e modal de dados
assets/lessons/         material de estudo, um arquivo por fase
assets/js/quiz.js       testes por tópico, prova do módulo e revisão espaçada de perguntas
assets/js/lab.js        laboratório: IDE, execução e telas dos exercícios práticos
assets/lab/             exercícios práticos por fase (Rust, JavaScript e configuração)
api/run.js              executa os exercícios de Rust no Rust Playground
assets/quiz/            perguntas extras por fase (4 por tópico)
assets/js/flash.js      aba Flashcards: agendamento, sessão de estudo, exibição das cartas
assets/js/anki.js       importador do Anki (carregado sob demanda)
assets/css/flash.css    estilos da aba Flashcards
assets/flash/           baralhos próprios (palavras e frases)
assets/vendor/          bibliotecas de terceiros (ver README.md da pasta)
assets/img/phases/      ícones 3D das fases (<id>.webp 320px e <id>-sm.webp 160px)
assets/img/badges/      ícones 3D das conquistas (mesmo esquema de tamanhos)
assets/img/app/         ícones do PWA e imagem de pré-visualização (og.jpg)
manifest.webmanifest    manifesto do PWA
sw.js                   service worker (cache offline; /api nunca é cacheado)
api/sync.js             função da Vercel para sincronização (Vercel Blob)
```
Não há etapa de build. O Three.js vem do CDN (`three@0.180.0`) e fica em cache pelo service worker após a primeira visita.

## Deploy na Vercel
1. Crie um repositório GitHub e envie os arquivos deste projeto.
2. Na Vercel, escolha **Add New → Project** e importe o repositório.
3. Não precisa de build command (o `package.json` existe só para a dependência da função `api/sync.js`).
4. Deixe o Output Directory vazio (ou `.` se o painel pedir).
5. Clique em Deploy.

### Ativar a sincronização entre dispositivos
A sincronização usa o **Vercel Blob**. Sem ele, o resto do app funciona normalmente e o modal avisa que a
sincronização não está configurada.

1. No painel da Vercel, abra o projeto → **Storage → Create → Blob** (store privado) e conecte ao projeto.
   Isso cria a variável `BLOB_STORE_ID`, e a função autentica via OIDC da Vercel. Stores antigos que usam
   `BLOB_READ_WRITE_TOKEN` também funcionam.
2. Se o store for público, defina também `SYNC_BLOB_ACCESS=public`.
3. Faça um novo deploy.

Como funciona: um dispositivo gera um código (`XXXX-XXXX-XXXX-XXXX`, ~80 bits aleatórios) e os outros o digitam.
O código vai no header `x-sync-code`, nunca na URL, e o servidor guarda o progresso em `sync/<sha256(código)>.json`.
Quem tiver o código acessa o progresso, então não o compartilhe. O código fica em `localStorage["careerOS.sync"]`,
fora dos backups exportados.

Alternativa: use Vercel CLI dentro da pasta:
```bash
npm i -g vercel
vercel
```
Siga as instruções de login e deploy.
