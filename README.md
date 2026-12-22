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

As lições ficam em `assets/lessons/<id-da-fase>.js` e são carregadas sob demanda. Ao marcar um tópico como estudado,
ele entra na **revisão espaçada** (1 → 7 → 30 dias), que aparece na missão do dia. A missão do dia e a visão geral
mostram o **próximo tópico** do roadmap, e o tempo de Pomodoro é somado por fase.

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

## Conta
O site tem **uma conta só**, com usuário e senha. O primeiro cadastro vira o dono e o cadastro fecha em seguida.
A senha é guardada como hash scrypt e a sessão é um cookie `HttpOnly` assinado, válido por 90 dias. Trocar a senha
encerra as outras sessões. Não há recuperação por e-mail: quem perder a senha precisa apagar `account/owner.json`
no painel do Blob e se cadastrar de novo com o mesmo código (ver "Ativar a nuvem").

Quem já usava um **código de sincronização** cria a conta naquele aparelho e continua com o mesmo progresso e os mesmos baralhos.

- **Voltar no tempo:** um retrato do progresso por dia, guardado por 30 dias (avatar → Conta e dados).
- Dois aparelhos ao mesmo tempo: a gravação confere a versão da nuvem e, se houver diferença, une as duas.

## Notas e desenhos
Aba **Notas** (`Alt + N` cria uma):

- Páginas dentro de páginas, arrastar para reorganizar, favoritas, etiquetas (`#rust`), busca no texto, lixeira e modelos.
- Digite `/` para inserir títulos, listas, tarefas, código com cores, tabela, destaque, recolhível, fórmula, imagem ou desenho.
  `$a^2$` vira fórmula. Imagens podem ser coladas ou arrastadas.
- `[[` liga a outra nota ou a um tópico do roadmap. Cada nota mostra onde é mencionada, e o **grafo** mostra o mapa.
- **Desenho** com o Excalidraw, dentro da nota ou em página própria.
- Uma linha `pergunta :: resposta` vira flashcard no baralho **Minhas notas**.
- **Hoje** abre o diário do dia. Cada lição do roadmap tem um botão **Minhas anotações**.
- **Histórico de versões** por nota: uma cópia a cada 20 minutos de edição, e também quando dois aparelhos mudam a mesma nota.
- Importa `.md` do Obsidian e do Notion e exporta tudo em `.zip` (Markdown, desenhos em SVG e imagens).

As notas ficam no IndexedDB e funcionam offline. Na nuvem, o texto de todas vai num pacote só (`api/notes.js`), então cada
envio custa uma gravação no Blob. Desenhos e imagens são arquivos à parte.

## Meta diária, sequência e ilha
- **Meta** de 30, 60 ou 120 pontos: 1 ponto por minuto de foco e por flashcard, mais lições, tarefas, notas e desenhos
  (os dois últimos com limite diário).
- **Sequência:** faltar um dia gasta um **congelamento** (no máximo 2 guardados). Sem congelamento, ela cai e a vitalidade da ilha
  diminui. Dá para recuperar em até 2 dias, com 80 cristais ou batendo a meta em dobro. Há um dia de folga semanal opcional
  e uma aposta de 7 dias.
- **Ilha 3D:** árvores por Pomodoro, flores por flashcards, foguete pelo roadmap, fogueira pela sequência e construções
  que aparecem por marcos de estudo. O mascote reage ao dia. Cristais não compram decoração.
- **Lembrete** às 19h (Brasília) quando a meta ainda não foi batida, por Web Push. No iPhone, só com o app na Tela de Início.

As regras estão em `assets/js/quest.js` e tudo fica em `state.study`.

## Desempenho no celular
Em celulares e telas de toque o app entra em **modo leve** automaticamente: o campo de estrelas é desenhado
uma vez (estático), as barras não usam desfoque de vidro, a aurora e os ícones flutuantes ficam parados e as
cenas 3D usam menos resolução e sem antialias. O progresso é enviado para a nuvem agrupado (45 s sem
mudanças, ao sair do app ou ao terminar uma sessão de flashcards), para ficar dentro do plano gratuito do Blob.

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
- **Conta e dados** (clique no avatar ou busque "backup" na paleta): entrar, sincronizar, voltar no tempo
  e exportar/importar backup do progresso em `.json`.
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
assets/js/notes.js      aba Notas: páginas, busca, grafo, histórico, importação e exportação
assets/js/notes-editor.js  editor de texto (TipTap), carregado sob demanda
assets/js/quest.js      meta diária, sequência, cristais e mascote
assets/js/world.js      ilha 3D
assets/css/study.css    estilos de notas, ilha e conta
api/_lib.js             conta, sessão e acesso ao Vercel Blob
api/account.js          cadastro, entrada, saída e troca de senha
api/sync.js             progresso e retratos diários
api/notes.js            notas, versões, desenhos e imagens
api/push.js             lembrete diário (cron no vercel.json)
tools/                  servidor local, testes da API e geração dos pacotes (não vão para o deploy)
```
O app não tem etapa de build. Só o editor e o quadro de desenho são pacotes gerados; para atualizá-los:
`cd tools/bundle && npm install && npm run build`. O Three.js vem do CDN (`three@0.180.0`) e fica em cache pelo service worker após a primeira visita.

### Rodar e testar localmente
```bash
npm install
node tools/dev-server.js 3000    # app + API com a nuvem em memória (some ao fechar)
node --test tools/test-api.js
```

## Deploy na Vercel
1. Crie um repositório GitHub e envie os arquivos deste projeto.
2. Na Vercel, escolha **Add New → Project** e importe o repositório.
3. Não precisa de build command (o `package.json` existe só para as dependências das funções em `api/`).
4. Deixe o Output Directory vazio (ou `.` se o painel pedir).
5. Clique em Deploy.

### Ativar a nuvem
A conta e a sincronização usam o **Vercel Blob**. Sem ele, o resto do app funciona normalmente e tudo fica salvo só no navegador.

1. No painel da Vercel, abra o projeto → **Storage → Create → Blob** (store privado) e conecte ao projeto.
   Isso cria a variável `BLOB_STORE_ID`, e a função autentica via OIDC da Vercel. Stores antigos que usam
   `BLOB_READ_WRITE_TOKEN` também funcionam.
2. Se o store for público, defina também `SYNC_BLOB_ACCESS=public`.
3. Faça um novo deploy.

4. Abra o site e **crie a conta logo depois do deploy**: quem se cadastrar primeiro fica com ela.

Os dados ficam sob um código aleatório guardado em `account/owner.json`. Para trocar uma senha perdida, copie o `code` desse arquivo,
apague-o e cadastre-se num navegador com `localStorage["careerOS.sync"]` igual a `{"code":"<código>"}`.

Alternativa: use Vercel CLI dentro da pasta:
```bash
npm i -g vercel
vercel
```
Siga as instruções de login e deploy.
