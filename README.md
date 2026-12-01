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

## Estrutura
```
index.html              marcação das páginas
assets/css/styles.css   design system (tokens, componentes, responsivo)
assets/js/data.js       conteúdo: roadmap, rotinas, skills, frases, conquistas, check-up, ícones
assets/js/fx.js         micro-interações: confete, contadores, spotlight, tilt, som
assets/js/scene.js      cenas 3D (Three.js carregado via import map do jsDelivr)
assets/js/app.js        estado, renderização, navegação, timer, paleta de comandos
assets/img/phases/      ícones 3D das fases (<id>.webp 320px e <id>-sm.webp 160px)
assets/img/badges/      ícones 3D das conquistas (mesmo esquema de tamanhos)
```
Não há etapa de build. O Three.js é carregado do CDN (`three@0.180.0`), então as cenas 3D precisam de internet;
o resto do app funciona offline.

## Deploy na Vercel
1. Crie um repositório GitHub e envie os arquivos deste projeto.
2. Na Vercel, escolha **Add New → Project** e importe o repositório.
3. Como é um site estático, não precisa de build command.
4. Deixe o Output Directory vazio (ou `.` se o painel pedir).
5. Clique em Deploy.

Alternativa: use Vercel CLI dentro da pasta:
```bash
npm i -g vercel
vercel
```
Siga as instruções de login e deploy.
