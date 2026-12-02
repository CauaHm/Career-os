/* Fase 09 — Docker e CI */
(window.CareerLessons = window.CareerLessons || { data: {} }).data['docker'] = [
  /* 0 — Containers vs VMs */
  {
    d: `Duas formas de isolar software:

**Máquina virtual (VM)** — um *hypervisor* simula um computador inteiro; cada VM roda **seu próprio kernel** e sistema operacional completo. Isolamento forte, mas pesada: GBs de disco, boot em segundos/minutos.

**Container** — processos comuns do Linux, isolados pelo **próprio kernel do host** com:
- **namespaces** — cada container vê sua própria árvore de processos, rede, pontos de montagem, hostname, usuários;
- **cgroups** — limites de CPU, memória e I/O;
- um **sistema de arquivos em camadas** (a imagem).

Container **compartilha o kernel**: sobe em milissegundos, ocupa MBs. Em troca, o isolamento é menor que o de uma VM, e um container Linux precisa de um kernel Linux (no Mac/Windows, o Docker roda uma VM leve por baixo).`,
    why: `Para o devdiag isso tem uma consequência direta: o container **enxerga o kernel do host** — o mesmo /sys, os mesmos dispositivos (se você permitir). Por isso dá para diagnosticar hardware de dentro de um container, algo impossível de forma transparente numa VM.`,
    viz: { type: 'tabs', title: 'VM × container', tabs: [
      { label: 'VM', html: '<div class="dg"><div class="col"><div class="box">app</div><div class="box">bibliotecas</div><div class="box v">SO convidado + kernel próprio</div><div class="box a">hypervisor</div><div class="box">hardware</div></div></div>', note: 'Cada VM carrega um sistema operacional inteiro.' },
      { label: 'Container', html: '<div class="dg"><div class="col"><div class="box">app</div><div class="box">bibliotecas (imagem)</div><div class="box g">namespaces + cgroups</div><div class="box v">kernel do HOST (compartilhado)</div><div class="box">hardware</div></div></div>', note: 'Só um processo isolado; o kernel é o mesmo do host.' },
      { label: 'Provando', lang: 'bash', code: `uname -r                               # 6.8.0-49-generic (host)
docker run --rm alpine uname -r        # 6.8.0-49-generic  ← mesmo kernel!
docker run --rm alpine ps aux          # só vê os próprios processos (namespace PID)`, note: 'O container vê o mesmo kernel, mas não vê os processos do host.' }
    ] },
    ex: [
      { t: 'Namespaces na prática', lang: 'bash', code: `docker run -d --name teste alpine sleep 600
docker inspect -f '{{.State.Pid}}' teste        # PID do container visto pelo host: 48211
sudo ls -l /proc/48211/ns                       # pid, net, mnt, uts, ipc, user, cgroup...
docker run --rm --memory=64m --cpus=0.5 alpine cat /sys/fs/cgroup/memory.max   # 67108864 (cgroup)` }
    ],
    key: ['VM: kernel próprio, isolamento forte, pesada.', 'Container: processo isolado com namespaces + cgroups, kernel compartilhado.', 'Containers sobem em ms e ocupam MBs.', 'Compartilhar o kernel permite acessar hardware do host (com permissão).'],
    q: { q: 'Qual a principal diferença técnica entre container e VM?', o: ['Container usa outra linguagem', 'Container compartilha o kernel do host; VM tem kernel próprio', 'VM não tem rede'], a: 1, e: 'Por isso containers são leves e rápidos de subir.' },
    links: [['Docker — Visão geral', 'https://docs.docker.com/get-started/docker-overview/'], ['man namespaces(7)', 'https://man7.org/linux/man-pages/man7/namespaces.7.html'], ['man cgroups(7)', 'https://man7.org/linux/man-pages/man7/cgroups.7.html']]
  },
  /* 1 — Imagem vs container */
  {
    d: `**Imagem** é o **molde imutável**: um conjunto de **camadas** de sistema de arquivos (cada instrução do Dockerfile gera uma) + metadados (comando padrão, variáveis, portas). Fica identificada por nome:tag (\`devdiag:1.2\`) e por um digest (\`sha256:...\`).

**Container** é uma **instância em execução** de uma imagem: as camadas da imagem (somente leitura) + uma **camada gravável** própria por cima. Várias instâncias compartilham as mesmas camadas da imagem; o que cada uma escreve fica só na sua camada e **some ao remover o container** (por isso dados importantes vão em volumes).

**Cache de build**: se uma instrução e seus arquivos não mudaram, o Docker reaproveita a camada. Ordem importa: coloque o que muda pouco (dependências) **antes** do que muda muito (seu código).`,
    why: `No teste você marcou "não sei" aqui. É a base de tudo nesta fase — e na prática: o técnico recebe **uma imagem** do devdiag; cada bancada roda **um container** dela. Atualizar é trocar a imagem, sem "instalar" nada.`,
    viz: { type: 'docker' },
    ex: [
      { t: 'Imagens e containers no terminal', lang: 'bash', code: `docker build -t devdiag:1.2 .       # cria a IMAGEM (camadas)
docker images devdiag               # REPOSITORY  TAG  IMAGE ID  SIZE
docker history devdiag:1.2          # cada camada e seu tamanho

docker run -d --name bancada1 devdiag:1.2   # CONTAINER 1
docker run -d --name bancada2 devdiag:1.2   # CONTAINER 2 (mesmas camadas da imagem)
docker ps                           # containers rodando
docker rm -f bancada1               # some a camada gravável de bancada1; a imagem fica` }
    ],
    key: ['Imagem = molde imutável em camadas; container = instância rodando.', 'Cada container tem sua camada gravável, perdida ao remover.', 'Camadas são compartilhadas entre containers e imagens.', 'Cache de build: o que muda pouco primeiro no Dockerfile.'],
    q: { q: 'Dois containers da mesma imagem: o que acontece se um deles criar um arquivo?', o: ['Aparece no outro também', 'Fica só na camada gravável dele', 'Altera a imagem'], a: 1, e: 'A imagem é somente leitura; cada container escreve na sua própria camada.' },
    links: [['Docker — Imagens e camadas', 'https://docs.docker.com/get-started/docker-concepts/building-images/understanding-image-layers/'], ['Docker — Build cache', 'https://docs.docker.com/build/cache/']]
  },
  /* 2 — Multi-stage para Rust */
  {
    d: `Uma imagem com o toolchain do Rust tem ~1,5 GB. Para **rodar** o devdiag você só precisa do **binário**. O **build multi-stage** resolve:

1. **Estágio de build** (\`FROM rust:... AS build\`): copia o código e roda \`cargo build --release\`.
2. **Estágio final** (\`FROM debian:bookworm-slim\` ou \`gcr.io/distroless/cc\`): copia **só** o binário do estágio anterior com \`COPY --from=build\`.

Truque de cache para Rust: copie primeiro \`Cargo.toml\`/\`Cargo.lock\` e compile as dependências (com um \`main.rs\` vazio, ou a ferramenta \`cargo-chef\`) — assim mudar seu código não recompila todas as crates.

Bônus: compilando para \`x86_64-unknown-linux-musl\` (estático), o estágio final pode ser \`FROM scratch\` — a imagem tem literalmente só o binário.`,
    why: `É o desafio do mês: imagem do serviço gRPC do devdiag com menos de 50 MB. Imagem pequena = download rápido nas bancadas, menos superfície de ataque (sem shell, sem compilador) e deploy em segundos.`,
    viz: { type: 'docker' },
    ex: [
      { t: 'Dockerfile multi-stage', lang: 'docker', code: `# ---- build ----
FROM rust:1-bookworm AS build
WORKDIR /app
# 1) só manifestos: cacheia dependências
COPY Cargo.toml Cargo.lock ./
RUN mkdir src && echo "fn main(){}" > src/main.rs && cargo build --release && rm -rf src
# 2) código de verdade
COPY . .
RUN touch src/main.rs && cargo build --release

# ---- runtime ----
FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends libudev1 ca-certificates \\
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /app/target/release/devdiag /usr/local/bin/devdiag
USER 1000
EXPOSE 50051
ENTRYPOINT ["devdiag"]
CMD ["servir", "--endereco", "0.0.0.0:50051"]` , n: 'O estágio final instala só a libudev (runtime), não o pacote -dev. `USER 1000`: não roda como root.' }
    ],
    key: ['Multi-stage: compila numa imagem grande, copia só o binário para uma pequena.', 'Cacheie dependências copiando Cargo.toml/lock antes do código.', 'Base final: debian-slim, distroless ou scratch (musl).', 'Rode como usuário não-root (`USER`).'],
    q: { q: 'O que o `COPY --from=build` faz?', o: ['Baixa uma imagem chamada build', 'Copia arquivos de um estágio anterior do mesmo Dockerfile', 'Copia do host'], a: 1, e: 'É o mecanismo que leva só o binário para o estágio final.' },
    links: [['Docker — Multi-stage builds', 'https://docs.docker.com/build/building/multi-stage/'], ['cargo-chef', 'https://github.com/LukeMathWalker/cargo-chef']]
  },
  /* 3 — Portas, volumes, env */
  {
    d: `Três formas de ligar o container ao mundo:

- **Portas** — \`-p 50051:50051\` publica a porta do container no host (\`host:container\`). \`-p 127.0.0.1:50051:50051\` publica só para a própria máquina. \`EXPOSE\` no Dockerfile é apenas documentação.
- **Volumes** — dados que sobrevivem ao container: \`-v devdiag-dados:/var/lib/devdiag\` (volume gerenciado) ou **bind mount** \`-v ./config:/etc/devdiag:ro\` (pasta do host; \`:ro\` = somente leitura).
- **Variáveis de ambiente** — \`-e RUST_LOG=info\`, \`--env-file .env\`. É o jeito padrão de configurar containers (*twelve-factor app*): mesma imagem, configuração diferente por ambiente.

Segredos (tokens, chaves) **não** vão na imagem nem no Dockerfile — passe em runtime (variável, arquivo montado ou o gerenciador de segredos da plataforma).`,
    why: `A mesma imagem do devdiag roda na sua máquina (logs em debug, porta local) e na bancada (logs em info, token da fábrica, relatórios salvos num volume). Tudo isso é configuração de runtime — a imagem nunca muda.`,
    viz: { type: 'terminal', title: 'Rodando com configuração', host: 'voce@lab', cmds: [
      { cmd: 'docker run -d --name diag -p 127.0.0.1:50051:50051 -e RUST_LOG=debug devdiag:1.2', out: '3f9a1c0e7b2d…', note: 'porta só local, log detalhado' },
      { cmd: 'docker run -d --name diag-fab -p 50051:50051 -e RUST_LOG=info --env-file /etc/devdiag/fabrica.env -v devdiag-relatorios:/var/lib/devdiag devdiag:1.2', out: 'c81e7d44a920…', note: 'mesma imagem, config da fábrica' },
      { cmd: 'docker exec diag-fab env | grep -E "RUST_LOG|DEVDIAG"', out: 'RUST_LOG=info\nDEVDIAG_TOKEN=********\nDEVDIAG_SERVIDOR=servidor-diag.fabrica:50051' },
      { cmd: 'docker volume inspect devdiag-relatorios -f "{{.Mountpoint}}"', out: '/var/lib/docker/volumes/devdiag-relatorios/_data', note: 'sobrevive a docker rm' },
      { cmd: 'docker logs -f --tail 3 diag-fab', out: 'INFO devdiag: servindo em 0.0.0.0:50051\nINFO devdiag: conectado ao servidor-diag.fabrica\nINFO executar{request_id=ab12}: BAT0 ok' }
    ] },
    ex: [
      { t: 'Lendo configuração do ambiente em Rust', code: `struct Config { endereco: String, servidor: Option<String>, token: Option<String> }

impl Config {
    fn do_ambiente() -> Self {
        Config {
            endereco: std::env::var("DEVDIAG_ENDERECO").unwrap_or_else(|_| "0.0.0.0:50051".into()),
            servidor: std::env::var("DEVDIAG_SERVIDOR").ok(),
            token: std::env::var("DEVDIAG_TOKEN").ok(),     // segredo: nunca logar
        }
    }
}` , n: 'O clap também lê do ambiente: `#[arg(long, env = "DEVDIAG_ENDERECO")]`.' }
    ],
    key: ['`-p host:container` publica portas; `EXPOSE` é só documentação.', 'Volumes guardam dados além da vida do container; `:ro` para configs.', 'Configuração por variáveis de ambiente; mesma imagem em todo lugar.', 'Segredos em runtime, nunca na imagem.'],
    q: { q: 'Onde colocar o token de acesso ao servidor da fábrica?', o: ['No Dockerfile com ENV', 'Passado em runtime (variável/arquivo montado/gerenciador de segredos)', 'No código-fonte'], a: 1, e: 'Qualquer coisa na imagem pode ser extraída por quem tem a imagem.' },
    links: [['Docker — Publicando portas', 'https://docs.docker.com/engine/network/#published-ports'], ['Docker — Volumes', 'https://docs.docker.com/engine/storage/volumes/'], ['The Twelve-Factor App — Config', 'https://12factor.net/pt_br/config']]
  },
  /* 4 — compose */
  {
    d: `**docker compose** descreve vários containers que trabalham juntos num arquivo \`compose.yaml\`: serviços, imagens, portas, volumes, variáveis, redes e dependências. Um comando sobe tudo:

- \`docker compose up -d\` — cria e inicia.
- \`docker compose logs -f devdiag\` — logs de um serviço.
- \`docker compose down\` — para e remove (\`-v\` remove volumes também).

Os serviços se enxergam **pelo nome** numa rede interna (o painel acessa \`http://devdiag:50051\`). \`depends_on\` com \`condition: service_healthy\` espera um serviço ficar saudável (via \`healthcheck\`).

É ótimo para **desenvolvimento** e ambientes pequenos; em produção grande entram orquestradores (Kubernetes, Nomad).`,
    why: `O ambiente completo para desenvolver o painel da fase 12: o serviço devdiag (gRPC) + um proxy gRPC-web/REST + o frontend. Com compose, qualquer pessoa do time sobe tudo com um comando, igual em todas as máquinas.`,
    viz: { type: 'layers', title: 'O ambiente de desenvolvimento', intro: 'Serviços do compose.yaml (clique).', layers: [
      { name: 'painel (React, Vite dev server)', tag: ':5173', c: '#ff6fb5', desc: 'Frontend da fase 12. Chama o gateway em <code>http://gateway:8080</code>.' },
      { name: 'gateway (gRPC-web / REST)', tag: ':8080', c: '#ffc46b', desc: 'Traduz HTTP do navegador para gRPC. Acessa <code>devdiag:50051</code> pelo nome do serviço.' },
      { name: 'devdiag (serviço gRPC)', tag: ':50051', c: '#5ef0ff', desc: 'Sua imagem. Monta <code>fixtures/</code> como sysfs falso para desenvolver sem hardware.' },
      { name: 'rede interna do compose', tag: 'DNS por nome', c: '#9d7bff', desc: 'Cada serviço é encontrado pelo nome. Só as portas publicadas ficam acessíveis do host.' }
    ] },
    ex: [
      { t: 'compose.yaml', lang: 'yaml', code: `services:
  devdiag:
    build: .
    command: ["servir", "--endereco", "0.0.0.0:50051", "--sysfs-root", "/fixtures"]
    volumes:
      - ./fixtures/meu-notebook:/fixtures:ro
    environment:
      RUST_LOG: debug
    healthcheck:
      test: ["CMD", "devdiag", "saude"]
      interval: 10s

  gateway:
    image: envoyproxy/envoy:v1.31-latest
    volumes: ["./envoy.yaml:/etc/envoy/envoy.yaml:ro"]
    ports: ["8080:8080"]
    depends_on:
      devdiag: { condition: service_healthy }

  painel:
    build: ./painel
    ports: ["5173:5173"]
    environment:
      VITE_API: http://localhost:8080` }
    ],
    key: ['compose.yaml descreve vários serviços; `up -d` / `down`.', 'Serviços se acham pelo nome na rede interna.', '`depends_on` + `healthcheck` controla a ordem.', 'Ideal para desenvolvimento e ambientes pequenos.'],
    q: { q: 'Como o serviço gateway acessa o devdiag no compose?', o: ['Pelo IP do host', 'Pelo nome do serviço: devdiag:50051', 'Só via porta publicada'], a: 1, e: 'O compose cria uma rede com DNS interno pelos nomes dos serviços.' },
    links: [['Docker Compose — Visão geral', 'https://docs.docker.com/compose/'], ['Compose file reference', 'https://docs.docker.com/reference/compose-file/']]
  },
  /* 5 — /dev e /sys em containers */
  {
    d: `Por padrão o container **não** acessa os dispositivos do host, e vê um /sys restrito. Formas de liberar, da mais restrita para a mais ampla:

1. **\`--device /dev/ttyUSB0\`** — expõe **um** dispositivo específico (e cria a regra de cgroup para permitir acesso).
2. **\`-v /sys:/host-sys:ro\`** — monta o sysfs do host em **somente leitura** (o devdiag usa \`--sysfs-root /host-sys\`).
3. **\`--group-add\`** — adiciona o grupo do dispositivo (ex.: dialout) ao processo.
4. **\`--cap-add\`** — capability específica (ex.: \`SYS_RAWIO\`) quando inevitável.
5. **\`--privileged\`** — acesso a **todos** os dispositivos e capabilities. Praticamente remove o isolamento: evite.

Dispositivos conectados **depois** do container subir não aparecem com \`--device\`; para hotplug use \`--device-cgroup-rule\` + montar \`/dev\`, ou rode o monitor de udev no host.`,
    why: `O devdiag containerizado na bancada precisa ler a bateria e o USB do host. Fazer isso com \`-v /sys:ro\` e \`--device\` pontual, em vez de \`--privileged\`, é a diferença entre um container de diagnóstico e uma porta aberta para o sistema inteiro — é o extra do mês.`,
    viz: { type: 'layers', title: 'Do mais seguro ao mais perigoso', intro: 'Escolha sempre o primeiro que resolve.', layers: [
      { name: '-v /sys:/host-sys:ro', tag: 'leitura de atributos', c: '#6dffb0', desc: 'Somente leitura: o devdiag lê bateria, hwmon, USB. Não consegue escrever em nada do sysfs.' },
      { name: '--device /dev/ttyUSB0', tag: 'um dispositivo', c: '#5ef0ff', desc: 'Acesso a exatamente um nó em /dev. Combine com <code>--group-add dialout</code> e usuário não-root.' },
      { name: '--cap-add SYS_RAWIO', tag: 'capability pontual', c: '#ffc46b', desc: 'Só se uma operação específica exigir. Documente o motivo.' },
      { name: '--privileged', tag: 'evite', c: '#ff6fb5', desc: 'Todos os dispositivos, todas as capabilities, sem AppArmor/seccomp. Um bug no container vira acesso total ao host.' }
    ] },
    ex: [
      { t: 'Diagnóstico de hardware em container', lang: 'bash', code: `docker run --rm \\
  -v /sys:/host-sys:ro \\
  --device /dev/ttyUSB0 --group-add dialout \\
  --read-only --cap-drop ALL --user 1000 \\
  devdiag:1.2 tudo --sysfs-root /host-sys --json` , n: '`--read-only` e `--cap-drop ALL` reduzem ainda mais o que o container pode fazer.' }
    ],
    key: ['Por padrão, sem acesso a dispositivos do host.', '`-v /sys:/host-sys:ro` para ler atributos com segurança.', '`--device` pontual + grupo, em vez de `--privileged`.', 'Hotplug exige cuidado extra.'],
    q: { q: 'Qual opção dá acesso de leitura ao sysfs do host com menor risco?', o: ['--privileged', '-v /sys:/host-sys:ro', '--cap-add ALL'], a: 1, e: 'Somente leitura e nada além do necessário.' },
    links: [['docker run — devices', 'https://docs.docker.com/reference/cli/docker/container/run/#device'], ['Docker — Segurança', 'https://docs.docker.com/engine/security/']]
  },
  /* 6 — GitHub Actions */
  {
    d: `**CI (integração contínua)**: a cada push/PR, um servidor compila e verifica o código automaticamente. No **GitHub Actions**, workflows ficam em \`.github/workflows/*.yml\`:

- **on** — gatilhos: \`push\`, \`pull_request\`, agendamento.
- **jobs** — executam em *runners* (\`ubuntu-latest\`), em paralelo por padrão.
- **steps** — \`uses:\` (actions prontas, ex.: checkout) ou \`run:\` (comandos).

Para Rust, o mínimo: \`cargo fmt --check\`, \`cargo clippy -- -D warnings\` e \`cargo build\`. Configure a branch protection para exigir o CI verde antes do merge.`,
    why: `É a segunda metade do desafio do mês e o que você vê em todo PR da equipe: as bolinhas verdes/vermelhas. Ter o próprio pipeline do devdiag ensina a ler e consertar falhas de CI — habilidade que economiza muitas idas e vindas em review.`,
    viz: { type: 'sequence', title: 'Um push dispara o CI', actors: ['Você', 'GitHub', 'Runner'], steps: [
      { from: 0, to: 1, label: 'git push (PR)' },
      { from: 1, to: 2, label: 'workflow ci.yml', note: 'Uma máquina limpa é criada para o job.' },
      { from: 2, to: 2, label: 'checkout + toolchain' },
      { from: 2, to: 2, label: 'cargo fmt --check ✓' },
      { from: 2, to: 2, label: 'cargo clippy -D warnings ✗', kind: 'err', note: 'Um aviso do clippy falhou o job.' },
      { from: 2, to: 1, label: 'status: failed', kind: 'err' },
      { from: 1, to: 0, label: '❌ no PR + logs', kind: 'err', note: 'Corrija, faça push: o CI roda de novo.' }
    ] },
    ex: [
      { t: '.github/workflows/ci.yml', lang: 'yaml', code: `name: CI
on:
  push: { branches: [main] }
  pull_request:

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: dtolnay/rust-toolchain@stable
        with: { components: "rustfmt, clippy" }
      - run: sudo apt-get update && sudo apt-get install -y libudev-dev protobuf-compiler
      - run: cargo fmt --all --check
      - run: cargo clippy --all-targets -- -D warnings
      - run: cargo build --release` }
    ],
    key: ['Workflows em `.github/workflows/`: on → jobs → steps.', 'Mínimo Rust: fmt --check, clippy -D warnings, build.', 'Dependências de sistema (libudev, protoc) instaladas no job.', 'Branch protection: CI verde para mergear.'],
    q: { q: 'Onde ficam os workflows do GitHub Actions?', o: ['Em .github/workflows/', 'No README', 'Em Cargo.toml'], a: 0, e: 'Cada arquivo YAML lá é um workflow.' },
    links: [['GitHub Actions — Documentação', 'https://docs.github.com/pt/actions'], ['Sintaxe de workflow', 'https://docs.github.com/pt/actions/writing-workflows/workflow-syntax-for-github-actions']]
  },
  /* 7 — Cache no CI */
  {
    d: `Compilar Rust do zero no CI leva minutos — a cada push. Cache resolve:

- **Swatinem/rust-cache** — action que cacheia \`~/.cargo/registry\`, \`~/.cargo/git\` e \`target/\` com uma chave baseada no \`Cargo.lock\`, na toolchain e no job. Uma linha no workflow.
- Cache é **restaurado** no início e **salvo** no fim; muda o \`Cargo.lock\` → nova chave (com fallback para caches parecidos).
- Para Docker: \`docker/build-push-action\` com \`cache-from/cache-to: type=gha\` reaproveita camadas entre execuções.

Meça: veja o tempo do job antes e depois. Cache grande demais também custa (download); limpe artefatos inúteis.`,
    why: `Um CI de 8 minutos vira 1–2 minutos com cache: você recebe o resultado enquanto ainda lembra do que mudou. Em times com muitos PRs por dia, é a diferença entre CI útil e CI que todo mundo ignora.`,
    viz: { type: 'timeline', jobs: [{ name: 'deps', w: 6 }, { name: 'clippy', w: 3 }, { name: 'build', w: 4 }] },
    ex: [
      { t: 'Workflow com cache', lang: 'yaml', code: `steps:
  - uses: actions/checkout@v4
  - uses: dtolnay/rust-toolchain@stable
    with: { components: "rustfmt, clippy" }
  - uses: Swatinem/rust-cache@v2          # ← cache de cargo e target/
  - run: cargo clippy --all-targets -- -D warnings
  - run: cargo build --release

# Imagem Docker com cache de camadas no GitHub Actions
  - uses: docker/setup-buildx-action@v3
  - uses: docker/build-push-action@v6
    with:
      context: .
      tags: devdiag:ci
      cache-from: type=gha
      cache-to: type=gha,mode=max` }
    ],
    key: ['`Swatinem/rust-cache` cacheia registry e target/.', 'Chave baseada no Cargo.lock e toolchain.', 'Docker: `cache-from/cache-to: type=gha`.', 'Meça o tempo antes e depois.'],
    q: { q: 'Quando o cache do rust-cache tende a ser invalidado?', o: ['A cada commit', 'Quando o Cargo.lock ou a toolchain mudam', 'Nunca'], a: 1, e: 'A chave considera dependências e toolchain; seu código muda sem invalidar as dependências.' },
    links: [['Swatinem/rust-cache', 'https://github.com/Swatinem/rust-cache'], ['Docker — Cache no GitHub Actions', 'https://docs.docker.com/build/ci/github-actions/cache/']]
  },
  /* 8 — Cross-compilation */
  {
    d: `**Cross-compilation** é compilar num computador para rodar em outro tipo de computador. Um **target** descreve arquitetura + sistema + ABI: \`x86_64-unknown-linux-gnu\`, \`aarch64-unknown-linux-gnu\` (ARM 64), \`x86_64-unknown-linux-musl\` (estático).

- \`rustup target add aarch64-unknown-linux-gnu\` adiciona a biblioteca padrão do target.
- Falta o **linker** e, se houver dependências C (libudev!), as bibliotecas do target. Ferramentas que resolvem isso: **cross** (usa containers com tudo pronto) e **cargo-zigbuild** (usa o zig como linker).
- **musl** gera binário **estático**: roda em qualquer Linux x86_64, sem depender da glibc da máquina — ótimo para bancadas com distros variadas.

Dependências C complicam cross; por isso a crate \`udev\` (libudev) pode ser opcional via *feature*, com fallback de leitura direta do sysfs.`,
    why: `Bancadas, tablets industriais e placas de teste frequentemente são ARM; e máquinas de fábrica podem ter distros antigas. Um binário musl estático do devdiag "simplesmente roda" em qualquer uma — sem instalar dependências.`,
    viz: { type: 'terminal', title: 'Compilando para outros alvos', host: 'voce@lab', cmds: [
      { cmd: 'rustup target add x86_64-unknown-linux-musl aarch64-unknown-linux-gnu', out: 'info: downloading component \'rust-std\' for \'x86_64-unknown-linux-musl\'\ninfo: downloading component \'rust-std\' for \'aarch64-unknown-linux-gnu\'' },
      { cmd: 'cargo build --release --target x86_64-unknown-linux-musl --no-default-features', out: '   Compiling devdiag v0.5.0\n    Finished `release` profile [optimized] target(s) in 41.2s', note: 'sem a feature "udev" (dependência C)' },
      { cmd: 'file target/x86_64-unknown-linux-musl/release/devdiag', out: 'devdiag: ELF 64-bit LSB pie executable, x86-64, static-pie linked, stripped', note: 'estático: roda em qualquer Linux x86_64' },
      { cmd: 'cross build --release --target aarch64-unknown-linux-gnu', out: '   Compiling devdiag v0.5.0\n    Finished `release` profile [optimized] target(s) in 1m 12s', note: 'cross usa um container com linker e libs ARM' },
      { cmd: 'file target/aarch64-unknown-linux-gnu/release/devdiag', out: 'devdiag: ELF 64-bit LSB pie executable, ARM aarch64, dynamically linked' }
    ] },
    ex: [
      { t: 'Dependência C opcional via feature', lang: 'toml', code: `[features]
default = ["udev"]
udev = ["dep:udev"]

[dependencies]
udev = { version = "0.9", optional = true }` },
      { t: 'Código com e sem a feature', code: `#[cfg(feature = "udev")]
fn listar_usb() -> Vec<Usb> { via_libudev() }

#[cfg(not(feature = "udev"))]
fn listar_usb() -> Vec<Usb> { lendo_sysfs_direto() }` }
    ],
    key: ['Target = arquitetura + SO + ABI.', '`rustup target add` + linker/libs do alvo; `cross` ou `cargo-zigbuild` ajudam.', 'musl = binário estático e portátil.', 'Dependências C opcionais via features.'],
    q: { q: 'Por que um binário musl é útil na fábrica?', o: ['É mais rápido', 'É estático: roda em qualquer Linux da mesma arquitetura sem depender da glibc', 'Funciona em Windows'], a: 1, e: 'Sem dependências dinâmicas, a distro da máquina não importa.' },
    links: [['rustc — Platform support', 'https://doc.rust-lang.org/rustc/platform-support.html'], ['cross', 'https://github.com/cross-rs/cross'], ['Cargo — Features', 'https://doc.rust-lang.org/cargo/reference/features.html']]
  },
  /* 9 — README de setup */
  {
    d: `Um projeto é **reproduzível** quando alguém novo consegue, só com o README, ter o ambiente rodando. Estrutura que funciona:

1. **O que é** (uma frase) e **para quem**.
2. **Pré-requisitos** com versões: Rust 1.8x (via rustup), \`protobuf-compiler\`, \`libudev-dev\`, Docker (opcional).
3. **Rodar em 3 comandos** — o caminho feliz.
4. **Rodar sem hardware** — \`--sysfs-root fixtures/...\`.
5. **Docker** — build e run com as flags de dispositivo.
6. **Desenvolvimento** — testes, fmt, clippy, como o CI valida.
7. **Configuração** — tabela de variáveis de ambiente.
8. **Problemas comuns** — "permission denied em /dev/ttyUSB0 → grupo dialout".

Teste o README de verdade: siga-o num container limpo (\`docker run -it ubuntu\`) ou peça para um colega.`,
    why: `É o entregável deste mês e o que transforma o devdiag em projeto de portfólio: alguém da equipe deve conseguir rodá-lo sem te perguntar nada. Escrever o README também revela passos que você fazia "de cabeça" e que deveriam estar automatizados.`,
    viz: { type: 'terminal', title: 'Testando o README numa máquina limpa', host: 'root@ubuntu-limpo', cmds: [
      { cmd: 'apt-get install -y curl build-essential pkg-config libudev-dev protobuf-compiler', out: '…\nSetting up protobuf-compiler (3.21.12-8) ...', note: 'passo 2 do README' },
      { cmd: "curl -sSf https://sh.rustup.rs | sh -s -- -y && . ~/.cargo/env", out: 'Rust is installed now. Great!' },
      { cmd: 'git clone https://github.com/voce/devdiag && cd devdiag', out: "Cloning into 'devdiag'..." },
      { cmd: 'cargo run -- bateria --sysfs-root fixtures/notebook-exemplo', out: '    Finished `dev` profile in 58.1s\n     Running `target/debug/devdiag bateria --sysfs-root fixtures/notebook-exemplo`\nBAT0  Descarregando  87%  saúde 79%', note: 'funcionou só com o README ✓' }
    ] },
    ex: [
      { t: 'Esqueleto de README', lang: 'text', code: `# devdiag
Diagnóstico de hardware (bateria, USB, sensores) via sysfs, como CLI e serviço gRPC.

## Requisitos
- Rust 1.8x (rustup) · protobuf-compiler · libudev-dev (Debian/Ubuntu)

## Início rápido
    cargo run -- tudo
    cargo run -- bateria --sysfs-root fixtures/notebook-exemplo   # sem hardware

## Docker
    docker build -t devdiag .
    docker run --rm -v /sys:/host-sys:ro devdiag tudo --sysfs-root /host-sys

## Configuração
| Variável         | Padrão         | Descrição          |
| DEVDIAG_ENDERECO | 0.0.0.0:50051  | endereço do gRPC   |
| RUST_LOG         | info           | nível de log       |

## Problemas comuns
- "permissão negada em /dev/ttyUSB0" → sudo usermod -aG dialout $USER (e faça login de novo)` }
    ],
    key: ['README: o que é, requisitos com versão, 3 comandos, sem hardware, Docker, config, problemas comuns.', 'Teste numa máquina limpa ou com um colega.', 'Passos "de cabeça" viram documentação ou automação.', 'README bom = projeto de portfólio.'],
    q: { q: 'Qual a melhor forma de validar um README de setup?', o: ['Ler com atenção', 'Seguir os passos numa máquina/container limpo ou pedir a um colega', 'Pedir ao CI para ler'], a: 1, e: 'Só um ambiente limpo revela os passos esquecidos.' },
    links: [['Make a README', 'https://www.makeareadme.com/'], ['GitHub — Sobre READMEs', 'https://docs.github.com/pt/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes']]
  }
];
