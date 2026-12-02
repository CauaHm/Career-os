/* Fase 13 — Consolidação e direção */
(window.CareerLessons = window.CareerLessons || { data: {} }).data['wrap'] = [
  /* 0 — Revisar algoritmos e estruturas */
  {
    d: `Revisão não é reler — é **recuperar da memória** e **aplicar**. A técnica mais eficiente que existe é a *prática de recuperação*: tente responder antes de olhar.

Roteiro para algoritmos e estruturas de dados (fase 01):

1. Sem consultar, escreva em uma folha: a complexidade de busca/inserção em \`Vec\`, \`HashMap\`, \`BTreeMap\`, \`VecDeque\` e \`BinaryHeap\`.
2. Para cada uma, diga **um caso do devdiag** em que ela é a escolha certa.
3. Resolva 3 problemas que você **já resolveu** há meses, do zero, cronometrando. Compare com a solução antiga.
4. Explique em voz alta (ou em inglês, treinando a fase de idiomas) por que busca binária é O(log n).
5. Só então volte às lições para conferir o que errou.

O que você errou vira item da revisão espaçada (1 → 7 → 30 dias) que este app agenda quando você marca um tópico.`,
    why: `No check-up inicial, Big-O foi um dos pontos fracos. Este é o momento de medir se virou intuição: olhar um loop dentro de outro e pensar "isso é O(n²), dá para usar um HashMap" sem esforço.`,
    viz: { type: 'bigo' },
    ex: [
      { t: 'Folha de autoavaliação (preencha antes de olhar)', lang: 'text', code: `Estrutura      busca     inserção   uso no devdiag
Vec            O(?)      O(?)       ...
HashMap        O(?)      O(?)       ...
BTreeMap       O(?)      O(?)       ...
VecDeque       —         O(?) pontas ...
BinaryHeap     topo O(?) O(?)       ...

Gabarito: Vec O(n)/O(1) amortizado no fim · HashMap O(1)/O(1) médio
BTreeMap O(log n)/O(log n), ordenado · VecDeque O(1) nas pontas
BinaryHeap topo O(1), push/pop O(log n)` }
    ],
    key: ['Recupere antes de reler (prática de recuperação).', 'Ligue cada estrutura a um uso real.', 'Refaça problemas antigos do zero e compare.', 'Erros viram revisão espaçada.'],
    q: { q: 'Qual estratégia de revisão fixa mais o conteúdo?', o: ['Reler as anotações três vezes', 'Tentar responder de memória e depois conferir', 'Assistir ao mesmo vídeo de novo'], a: 1, e: 'O esforço de recuperar é o que fortalece a memória.' },
    links: [['Revisar: Big-O', '#/learn/dsa/0'], ['Revisar: coleções', '#/learn/dsa/1'], ['Learning How to Learn (Coursera)', 'https://www.coursera.org/learn/learning-how-to-learn']]
  },
  /* 1 — Revisar traits, lifetimes e async */
  {
    d: `O trio mais conceitual do roadmap. Para cada um, a pergunta de revisão é "**consigo explicar o porquê**, não só a sintaxe?"

- **Traits e generics** — quando \`impl Trait\` (estático, monomorfizado, zero custo) e quando \`dyn Trait\` (dinâmico, vtable, coleções heterogêneas)? Escreva um exemplo de cada no devdiag.
- **Lifetimes** — o que \`fn maior<'a>(a: &'a str, b: &'a str) -> &'a str\` promete? Por que uma struct que guarda \`&str\` precisa de \`<'a>\`? Quando é melhor só usar \`String\`?
- **Async** — por que uma \`Future\` não faz nada até o \`.await\`? Qual a diferença entre \`join!\` e \`spawn\`? Por que não segurar um \`MutexGuard\` através de um \`.await\`?

Exercício-síntese: escreva **sem consultar** um pequeno trait \`Diagnostico\` com \`async fn executar(&self) -> Resultado\`, duas implementações e um runner que executa todas em paralelo com timeout.`,
    why: `impl vs dyn, lifetimes e a preguiça das futures foram exatamente os erros do primeiro check-up. Se você consegue escrever o exercício-síntese de cabeça, esses três buracos fecharam.`,
    viz: { type: 'lifetime' },
    ex: [
      { t: 'Exercício-síntese (uma solução possível)', code: `trait Diagnostico: Send + Sync {
    fn nome(&self) -> &str;
    async fn executar(&self) -> Resultado;
}

async fn rodar_todos(diags: &[Box<dyn DiagnosticoDyn>]) -> Vec<(String, Resultado)> {
    let tarefas = diags.iter().map(|d| async move {
        let r = tokio::time::timeout(Duration::from_secs(5), d.executar())
            .await
            .unwrap_or(Resultado::Timeout);
        (d.nome().to_string(), r)
    });
    futures::future::join_all(tarefas).await   // concorrentes, nenhuma roda antes do await
}
// Nota: async fn em trait não é dyn-compatível direto;
// para Box<dyn ...> use #[async_trait] ou retorne Pin<Box<dyn Future>>.` }
    ],
    key: ['impl Trait = estático; dyn Trait = dinâmico (vtable).', 'Lifetimes descrevem relações, não prolongam vida.', 'Futures são preguiçosas; join! concorre, spawn paraleliza em tasks.', 'Nunca segure MutexGuard através de .await.'],
    q: { q: 'Uma `Vec` com diagnósticos de tipos diferentes exige…', o: ['impl Trait', 'Box<dyn Trait>', 'Lifetimes explícitos'], a: 1, e: 'Coleções heterogêneas precisam de despacho dinâmico.' },
    links: [['Revisar: impl vs dyn', '#/learn/rust-traits/2'], ['Revisar: lifetimes', '#/learn/rust-traits/6'], ['Revisar: futures', '#/learn/async/4'], ['Async Book', 'https://rust-lang.github.io/async-book/']]
  },
  /* 2 — Revisar Linux, udev e sysfs */
  {
    d: `Revisão **prática**: em vez de reler, faça um "tour" pela máquina e explique cada saída.

1. \`ls /sys/class/power_supply/\` — o que é cada entrada? Calcule a saúde da bateria a partir de \`energy_full\` e \`energy_full_design\`.
2. \`udevadm monitor --udev --property\` e conecte um pendrive — identifique ACTION, SUBSYSTEM, ID_VENDOR_ID.
3. Escreva de memória uma regra udev que crie o link \`/dev/devdiag-%k\` para um vendor específico.
4. \`lsusb -t\` e \`lspci -k\` — qual driver está ligado a cada dispositivo?
5. \`journalctl -k -f\` enquanto conecta algo — o que o kernel diz?
6. Explique a diferença entre \`/dev\`, \`/sys\` e \`/proc\` em uma frase cada.

Se travar em algum, esse é o tópico para revisar.`,
    why: `É a área em que você já tem mais vantagem (do trabalho com diagnóstico de hardware) — e udev foi um dos pontos fracos do check-up. Fechar isso deixa você com um diferencial raro: dev que entende o que acontece abaixo da aplicação.`,
    viz: { type: 'terminal', title: 'Tour de revisão', host: 'voce@lab', intro: 'Tente prever a saída antes de expandir.', cmds: [
      { cmd: 'cat /sys/class/power_supply/BAT0/{energy_full,energy_full_design}', out: '41870000\n52990000', note: 'Saúde = 41870000 / 52990000 ≈ 79%' },
      { cmd: 'udevadm info -q property /dev/sdb | grep -E "ID_(VENDOR|MODEL|BUS)"', out: 'ID_BUS=usb\nID_VENDOR=Kingston\nID_MODEL=DataTraveler_3.0' },
      { cmd: 'cat /etc/udev/rules.d/99-devdiag.rules', out: 'SUBSYSTEM=="block", ENV{ID_VENDOR_ID}=="0951", SYMLINK+="devdiag-%k", TAG+="systemd"', note: 'Regra escrita de memória?' },
      { cmd: 'lspci -k | grep -A2 -i ethernet', out: '02:00.0 Ethernet controller: Realtek RTL8111/8168\n\tKernel driver in use: r8169\n\tKernel modules: r8169' },
      { cmd: 'journalctl -k -n 3', out: 'usb 1-3: new high-speed USB device number 7 using xhci_hcd\nusb 1-3: New USB device found, idVendor=0951, idProduct=1666\nsd 6:0:0:0: [sdb] 30253056 512-byte logical blocks' }
    ] },
    ex: [
      { t: 'Três frases que você deve saber dizer', lang: 'text', code: `/dev  → arquivos de dispositivo: a porta de entrada para ler/escrever no hardware.
/sys  → visão estruturada do kernel sobre dispositivos e drivers (atributos, uevents).
/proc → informações de processos e do kernel em tempo real (cpuinfo, meminfo, PIDs).` }
    ],
    key: ['Revise executando e explicando saídas reais.', 'sysfs para atributos; udev para eventos e regras.', 'lspci -k / lsusb -t / journalctl -k para investigar.', '/dev, /sys e /proc têm papéis distintos.'],
    q: { q: 'Onde você lê a capacidade de projeto da bateria?', o: ['/proc/battery', '/sys/class/power_supply/BAT0/energy_full_design', '/dev/bat0'], a: 1, e: 'Atributos de dispositivo ficam em sysfs.' },
    links: [['Revisar: sysfs', '#/learn/linux-dev/2'], ['Revisar: udev', '#/learn/linux-dev/4'], ['ArchWiki — udev', 'https://wiki.archlinux.org/title/Udev']]
  },
  /* 3 — Revisar gRPC, redes e segurança */
  {
    d: `Teste de revisão: **descreva a viagem completa** de uma chamada \`ListarDispositivos\` do painel até o devdiag e de volta, citando cada camada.

Pontos que a explicação precisa cobrir:
- **DNS** resolvendo o nome do serviço; **TCP** (handshake de 3 vias) e por que não UDP aqui.
- **TLS**: certificado, cadeia de confiança, por que o mTLS faz sentido entre serviços.
- **HTTP/2**: multiplexação de streams; o gRPC roda em cima disso.
- **Protobuf**: serialização binária a partir do \`.proto\`; compatibilidade ao adicionar campos.
- **Tipos de RPC**: unária vs server-streaming (eventos de dispositivo).
- **Deadlines, status codes** (\`UNAVAILABLE\`, \`DEADLINE_EXCEEDED\`) e retry com backoff.
- **Segurança**: validação de entrada, autenticação por token/mTLS, menor privilégio.

Desenhe isso num papel. Onde a explicação ficar vaga, revise a lição correspondente.`,
    why: `TCP/UDP e redes eram pontos fracos no início. Conseguir narrar a viagem completa de uma requisição é exatamente o que entrevistas de backend pedem — e é o que você usa para depurar "o painel não atualiza".`,
    viz: { type: 'packets' },
    ex: [
      { t: 'Ferramentas para ver cada camada', lang: 'bash', code: `dig devdiag.lab +short                       # DNS
ss -tnp | grep 50051                          # conexão TCP aberta
openssl s_client -connect devdiag.lab:50051 -alpn h2 </dev/null | head  # TLS + ALPN h2
grpcurl -d '{}' devdiag.lab:50051 devdiag.v1.Diagnostico/ListarDispositivos  # gRPC` }
    ],
    key: ['Saiba narrar DNS → TCP → TLS → HTTP/2 → gRPC → Protobuf.', 'TCP: confiável e ordenado; UDP: rápido, sem garantia.', 'Deadlines, status codes e retry com backoff.', 'mTLS + validação + menor privilégio.'],
    q: { q: 'Em qual protocolo de transporte o gRPC normalmente roda?', o: ['UDP', 'TCP (via HTTP/2)', 'ICMP'], a: 1, e: 'gRPC usa HTTP/2, que roda sobre TCP (com TLS).' },
    links: [['Revisar: TCP vs UDP', '#/learn/net/2'], ['Revisar: streaming gRPC', '#/learn/grpc/5'], ['High Performance Browser Networking', 'https://hpbn.co/']]
  },
  /* 4 — Revisar Docker, CI e arquitetura */
  {
    d: `Esta revisão é um **exercício de reconstrução**: apague mentalmente a infraestrutura do devdiag e recrie.

1. Escreva de memória o **Dockerfile multi-stage** (builder Rust → imagem final mínima, usuário não-root).
2. Explique a diferença entre **imagem** e **container** com uma analogia sua.
3. Escreva o **docker-compose** com devdiag + painel + rede + healthcheck.
4. Escreva o **workflow de CI**: fmt → clippy → test → build da imagem, com cache.
5. Desenhe a **arquitetura hexagonal** do devdiag: domínio no centro, portas (traits) e adaptadores (sysfs, udev, gRPC, banco).
6. Abra um ADR antigo — a decisão ainda faz sentido? Se não, escreva um novo ADR que o substitui.

Compare com o que está no repositório. As diferenças mostram o que você realmente internalizou.`,
    why: `Docker imagem/container e acoplamento foram pontos fracos no check-up. Reconstruir de memória é a prova de que você não depende mais de copiar o Dockerfile de um tutorial.`,
    viz: { type: 'docker' },
    ex: [
      { t: 'Esqueleto para preencher de memória', lang: 'docker', code: `FROM rust:1-bookworm AS builder
WORKDIR /app
# 1. copie só manifests e compile deps (cache)
# 2. copie o código e compile em release

FROM debian:bookworm-slim
# 3. instale só o necessário em runtime
# 4. crie usuário sem privilégio
# 5. copie o binário do builder
# 6. HEALTHCHECK e ENTRYPOINT` }
    ],
    key: ['Imagem = molde imutável; container = instância em execução.', 'Multi-stage: build pesado, runtime mínimo.', 'CI: fmt → clippy → test → build, com cache.', 'Hexagonal: domínio isolado por portas (traits).'],
    q: { q: 'No hexagonal do devdiag, a leitura do sysfs é…', o: ['Parte do domínio', 'Um adaptador que implementa uma porta (trait)', 'Responsabilidade do painel'], a: 1, e: 'O domínio só conhece a trait; sysfs é um detalhe trocável.' },
    links: [['Revisar: imagem × container', '#/learn/docker/1'], ['Revisar: hexagonal', '#/learn/arch/2'], ['Docker — Multi-stage builds', 'https://docs.docker.com/build/building/multi-stage/']]
  },
  /* 5 — Refazer check-up */
  {
    d: `Hora de medir a evolução com o mesmo instrumento do começo.

1. Vá em **Habilidades → Check-up técnico** e refaça as perguntas **sem consultar nada**.
2. O app mostra o resultado novo ao lado do anterior. Compare **por área**, não só a nota total.
3. Para cada área que **não** subiu, escreva uma hipótese: faltou prática? o tópico ficou superficial? não houve uso no projeto?
4. Atualize as barras de habilidade com honestidade — elas guiam o próximo ano.

Um ponto importante: o check-up mede **reconhecimento**. A prova real é o devdiag funcionando e você conseguindo explicar cada decisão dele.`,
    why: `No primeiro check-up foram 7/15, com lacunas em Big-O, impl vs dyn, lifetimes, async, git, udev, Docker, TCP/UDP e acoplamento. Ver esse mapa mudar é a melhor recompensa de um ano de estudo — e mostra onde ainda vale investir.`,
    viz: { type: 'layers', title: 'Lacunas do primeiro check-up → onde foram trabalhadas', intro: 'Clique em cada lacuna.', layers: [
      { name: 'Big-O', tag: 'fase 01', c: '#5ef0ff', desc: 'Análise de complexidade e escolha de estruturas.' },
      { name: 'impl vs dyn · lifetimes', tag: 'fase 02', c: '#9d7bff', desc: 'Traits, generics, despacho estático/dinâmico, lifetimes.' },
      { name: 'merge × rebase', tag: 'fase 03', c: '#ffc46b', desc: 'Fluxo de Git profissional.' },
      { name: 'udev', tag: 'fase 04', c: '#6dffb0', desc: 'Regras, eventos e integração com o devdiag.' },
      { name: 'Futures preguiçosas', tag: 'fase 06', c: '#ff7bd5', desc: 'Async/await, Tokio, concorrência.' },
      { name: 'TCP × UDP', tag: 'fase 08', c: '#5ef0ff', desc: 'Redes, TLS e segurança.' },
      { name: 'Imagem × container', tag: 'fase 09', c: '#9d7bff', desc: 'Docker, compose e CI.' },
      { name: 'Acoplamento', tag: 'fase 10', c: '#ffc46b', desc: 'Coesão, inversão de dependência, hexagonal.' }
    ] },
    ex: [
      { t: 'Modelo de comparação', lang: 'text', code: `Área                 antes   depois   hipótese / próximo passo
Rust (traits/async)  2/4     ?/4      ...
Linux / hardware     2/3     ?/3      ...
Backend / infra      2/5     ?/5      ...
Frontend             1/3     ?/3      ...
Total                7/15    ?/15` }
    ],
    key: ['Mesmo instrumento, sem consulta, para comparar de verdade.', 'Compare por área, não só o total.', 'Área que não subiu = hipótese + ação.', 'A prova real é o projeto e sua explicação.'],
    q: { q: 'Uma área não melhorou no check-up. Qual o melhor próximo passo?', o: ['Ignorar', 'Formular uma hipótese do motivo e planejar prática aplicada no projeto', 'Refazer o check-up até acertar'], a: 1, e: 'Refazer até acertar mede memória da prova, não domínio.' },
    links: [['Check-up técnico (Habilidades)', '#/skills']]
  },
  /* 6 — README final */
  {
    d: `O README é a **porta de entrada** do devdiag — para recrutadores, colegas e para você daqui a um ano. Estrutura recomendada:

1. **O que é** em uma frase + um GIF/screenshot do painel funcionando.
2. **Por que existe** — o problema real (diagnóstico em bancada) e o que ele resolve.
3. **Como rodar** — \`docker compose up\` e pronto; requisitos claros.
4. **Arquitetura** — diagrama (pode ser Mermaid, que o GitHub renderiza) com domínio, adaptadores, gRPC, painel.
5. **Decisões** — links para os ADRs: por que Rust, por que gRPC, por que hexagonal, o que ficou de fora.
6. **Desempenho** — números do benchmark e do perfilamento (fase 11).
7. **Limitações e próximos passos** — honestidade aumenta a credibilidade.

Escreva para alguém que tem 2 minutos. Tudo acima da primeira rolagem deve responder "o que é e por que importa".`,
    why: `Um projeto sem README é invisível. O devdiag junta tudo que você aprendeu num problema real do seu dia a dia — o README é onde isso vira **história contável** numa entrevista.`,
    viz: { type: 'tree', title: 'README.md do devdiag', root: { name: 'README.md', open: true, children: [
      { name: '# devdiag', content: 'Diagnóstico de hardware em bancada: detecta dispositivos via udev, lê sysfs,\nexecuta testes concorrentes e transmite resultados por gRPC para um painel web.\n\n![painel](docs/painel.gif)' },
      { name: '## Como rodar', content: 'git clone … && cd devdiag\ndocker compose up\n# painel em http://localhost:5173' },
      { name: '## Arquitetura', content: '```mermaid\nflowchart LR\n  udev --> adaptador_udev --> dominio\n  sysfs --> adaptador_sysfs --> dominio\n  dominio --> grpc[servidor gRPC] --> painel\n```' },
      { name: '## Decisões (ADRs)', content: '- ADR-001 Rust para o núcleo\n- ADR-002 gRPC com server-streaming para eventos\n- ADR-003 Arquitetura hexagonal\n- ADR-004 SSE no painel via gateway' },
      { name: '## Desempenho', content: 'Varredura de 40 dispositivos: 1.8 s → 310 ms após paralelizar e remover alocações (flamegraph em docs/).' },
      { name: '## Limitações', content: '- Só Linux\n- Sem persistência histórica ainda\n- Testes de hardware real dependem de bancada' }
    ] } },
    ex: [
      { t: 'Diagrama Mermaid (o GitHub renderiza)', lang: 'text', code: `\`\`\`mermaid
flowchart LR
  subgraph Núcleo
    D[Domínio]
  end
  U[udev] --> AU[Adaptador udev] --> D
  S[sysfs] --> AS[Adaptador sysfs] --> D
  D --> G[gRPC server] --> GW[Gateway SSE] --> P[Painel React]
\`\`\`` }
    ],
    key: ['Uma frase + imagem no topo.', 'Como rodar em um comando.', 'Arquitetura com diagrama e links para ADRs.', 'Números reais e limitações honestas.'],
    q: { q: 'O que deve estar visível antes da primeira rolagem do README?', o: ['A licença', 'O que o projeto é e por que importa (com imagem)', 'O changelog completo'], a: 1, e: 'Quem lê tem pouco tempo: responda primeiro "o que é".' },
    links: [['GitHub — Diagramas Mermaid', 'https://docs.github.com/pt/get-started/writing-on-github/working-with-advanced-formatting/creating-diagrams'], ['Make a README', 'https://www.makeareadme.com/']]
  },
  /* 7 — Assuntos de que mais gostou */
  {
    d: `Antes de escolher um foco, colete **dados sobre você mesmo**. Este app já registrou boa parte:

- **Horas de foco por fase** (Pomodoro) — onde você investiu tempo *voluntariamente*?
- **Extras e desafios concluídos** — o que você fez além do mínimo?
- **Evolução no check-up** — onde aprendeu mais rápido?

Depois, uma reflexão escrita curta para cada fase, com três notas de 1 a 5:
1. **Energia** — estudar isso me animava ou cansava?
2. **Facilidade** — aprendi rápido?
3. **Mercado/impacto** — isso abre portas que eu quero?

O que tem energia alta é o que você vai sustentar por anos. Facilidade e mercado ajudam a desempatar.`,
    why: `Sua base (hardware, diagnóstico, Rust) já aponta para sistemas. Mas um ano estudando de tudo — backend, frontend, infra — pode ter revelado algo novo. Os números de foco do app são um espelho honesto do que realmente te puxou.`,
    viz: { type: 'tabs', title: 'Três lentes', tabs: [
      { label: 'Energia', html: '<div class="dg"><div class="box g">Perdi a noção do tempo</div><span class="arr">vs</span><div class="box a">Contei os minutos</div></div>', note: 'O sinal mais importante: interesse sustenta a consistência.' },
      { label: 'Facilidade', html: '<div class="dg"><div class="box v">Exercícios fluíam</div><span class="arr">vs</span><div class="box">Travava sempre</div></div>', note: 'Facilidade costuma vir de base prévia — no seu caso, hardware e Linux.' },
      { label: 'Mercado', html: '<div class="dg"><div class="box">Vagas e demanda</div><span class="arr">+</span><div class="box v">Diferencial raro</div></div>', note: 'Rust + sistemas + hardware é uma combinação com pouca concorrência.' }
    ] },
    ex: [
      { t: 'Ficha de reflexão', lang: 'text', code: `Fase                     energia facilidade mercado  horas de foco
01 Algoritmos              _/5      _/5        _/5      __h
02 Traits e generics       _/5      _/5        _/5      __h
04 Linux e dispositivos    _/5      _/5        _/5      __h
07 gRPC                    _/5      _/5        _/5      __h
09 Docker e CI             _/5      _/5        _/5      __h
12 Frontend                _/5      _/5        _/5      __h
...
Top 3 por energia: __________________` }
    ],
    key: ['Use dados reais: horas de foco, extras, check-up.', 'Avalie energia, facilidade e mercado.', 'Energia sustenta consistência a longo prazo.', 'Escreva — a reflexão só na cabeça engana.'],
    q: { q: 'Qual critério mais prevê se você manterá um foco por anos?', o: ['Salário médio da área', 'Energia/interesse que o assunto gera em você', 'O que está em alta no momento'], a: 1, e: 'Sem interesse, a consistência quebra antes do retorno chegar.' },
    links: [['Seu painel de foco (Dashboard)', '#/dashboard'], ['Roadmap', '#/roadmap']]
  },
  /* 8 — Escolher 1 foco para 2028 */
  {
    d: `Generalista em 2027 → **T-shaped** em 2028: base larga (tudo que você estudou) e **uma haste profunda**.

Caminhos coerentes com o que você construiu:

- **Sistemas / embarcado Linux** — drivers, Rust no kernel, firmware, ferramentas de baixo nível. Aproveita direto sua experiência com hardware.
- **Backend de alto desempenho em Rust** — serviços, gRPC, bancos, observabilidade, performance.
- **Infra / plataforma** — containers, CI/CD, Kubernetes, ferramentas internas.
- **Full stack com núcleo Rust** — produtos completos, painel + serviço.

Como decidir: pegue os top 3 da reflexão anterior e, para cada um, escreva **um projeto de 3 meses** e **três vagas reais** que você gostaria de ter. Aquele cujo projeto você mais quer começar amanhã é o foco.

Escolher um foco **não** é abandonar o resto — é decidir onde vão 70% das horas.`,
    why: `Um ano de amplitude preparou o terreno. Para crescer na equipe de Rust e no mercado, profundidade em uma área vale mais do que mais um ano de "um pouco de tudo".`,
    viz: { type: 'layers', title: 'Forma em T', intro: 'Clique nas camadas.', layers: [
      { name: 'Base larga (2027)', tag: 'amplitude', c: '#5ef0ff', desc: 'Algoritmos, Rust, Git, Linux, async, gRPC, redes, Docker, arquitetura, performance, frontend.' },
      { name: 'Haste: o foco de 2028', tag: 'profundidade', c: '#9d7bff', desc: '70% das horas de estudo num único domínio, com um projeto grande.' },
      { name: 'Manutenção', tag: '20%', c: '#6dffb0', desc: 'Manter o resto vivo: revisões espaçadas, pequenos usos no trabalho.' },
      { name: 'Exploração', tag: '10%', c: '#ffc46b', desc: 'Curiosidades e assuntos novos — de onde vêm os próximos focos.' }
    ] },
    ex: [
      { t: 'Matriz de decisão', lang: 'text', code: `Foco                 projeto de 3 meses               quero começar amanhã? (1–5)
Sistemas/embarcado   driver USB em Rust p/ bancada    _
Backend Rust         devdiag multi-bancada + métricas _
Infra/plataforma     pipeline de deploy da bancada    _
Full stack           produto de diagnóstico completo  _

Escolha: ______________   Regra: 70% foco · 20% manutenção · 10% exploração` }
    ],
    key: ['T-shaped: base larga + uma haste profunda.', 'Compare focos por projeto concreto e vagas reais.', '70/20/10 das horas.', 'Foco não é abandonar o resto.'],
    q: { q: 'O que significa ser "T-shaped"?', o: ['Saber só uma coisa', 'Ter base ampla e profundidade em uma área', 'Trocar de área todo ano'], a: 1, e: 'O traço horizontal é a amplitude; o vertical, a especialização.' },
    links: [['Rust for Linux', 'https://rust-for-linux.com/'], ['roadmap.sh', 'https://roadmap.sh/']]
  },
  /* 9 — Próximo projeto */
  {
    d: `O próximo projeto deve **servir ao foco** escolhido e ser maior em uma dimensão que o devdiag não cobriu.

Critérios de um bom projeto de portfólio:
- **Resolve um problema real** (seu, do trabalho ou de uma comunidade).
- **Tem um núcleo difícil** que demonstra o foco (ex.: driver, protocolo, sistema distribuído).
- **É demonstrável em 2 minutos** (GIF, vídeo, \`docker compose up\`).
- **Tem escopo de MVP em 6–8 semanas**, com extensões opcionais.
- **Gera conteúdo**: um post técnico, uma palestra interna, uma contribuição open source.

Ideias alinhadas aos caminhos:
- *Sistemas*: driver/ferramenta USB em Rust que expõe telemetria do dispositivo via sysfs.
- *Backend*: devdiag multi-bancada — várias máquinas, agregação central, histórico e métricas (Prometheus/Grafana).
- *Infra*: imagem Linux mínima para a bancada com deploy automatizado.
- *Open source*: contribuir para crates que você usou (udev, tokio, tonic).

Escreva o plano no formato deste app: fases de 4 semanas, tópicos, desafio do mês.`,
    why: `É o fechamento do ciclo: o próximo Career OS começa aqui. Um projeto bem escolhido transforma o foco de 2028 em algo que você mostra — e a equipe de Rust vê.`,
    viz: { type: 'timeline', jobs: [{ name: 'Semanas 1–2: MVP do núcleo difícil', w: 3 }, { name: 'Semanas 3–4: integração e testes', w: 2 }, { name: 'Semanas 5–6: demo + README + ADRs', w: 2 }, { name: 'Semanas 7–8: post técnico / apresentação', w: 1 }] },
    ex: [
      { t: 'Ficha do projeto', lang: 'text', code: `Nome: ____________
Problema real: ____________________________________
Núcleo difícil (demonstra o foco): _________________
MVP em 6–8 semanas: ________________________________
Demo em 2 minutos: GIF / vídeo / docker compose up
Fora do escopo (por enquanto): _____________________
Conteúdo gerado: post / palestra / PR open source
Primeiro passo de amanhã (30 min): __________________` }
    ],
    key: ['Projeto serve ao foco e cobre algo novo.', 'Problema real + núcleo difícil + demo de 2 minutos.', 'MVP de 6–8 semanas; extensões opcionais.', 'Termine com conteúdo: post, palestra ou PR.'],
    q: { q: 'Qual é o maior risco de um projeto de portfólio?', o: ['Ser pequeno demais', 'Escopo grande demais e nunca terminar', 'Usar Rust'], a: 1, e: 'Projeto terminado e demonstrável vale mais que um ambicioso pela metade.' },
    links: [['This Week in Rust — call for participation', 'https://this-week-in-rust.org/'], ['Good first issues', 'https://goodfirstissue.dev/']]
  }
];
