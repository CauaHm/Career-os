/* Laboratório da fase 09 — exercícios práticos com verificações automáticas. */
(window.CareerLabData = window.CareerLabData || {})['docker'] = [
  {
    id: 'dk-dockerfile', t: 2, lang: 'text', file: 'Dockerfile', title: 'Dockerfile multi-stage do devdiag',
    desc: 'Escreva um Dockerfile em **dois estágios**:\n\n1. `builder` a partir de uma imagem `rust`, que copia **primeiro** `Cargo.toml` e `Cargo.lock` (para cachear dependências), depois o código, e compila em `--release`;\n2. imagem final enxuta (`debian:*-slim`, `distroless` ou `scratch`), que copia só o binário do builder, roda como **usuário não-root** e define o `ENTRYPOINT`.',
    starter: `FROM rust:1 AS builder
WORKDIR /app
COPY . .
RUN cargo build --release
CMD ["./target/release/devdiag"]
`,
    solution: `FROM rust:1-bookworm AS builder
WORKDIR /app
COPY Cargo.toml Cargo.lock ./
RUN mkdir src && echo "fn main() {}" > src/main.rs && cargo build --release && rm -rf src
COPY src ./src
RUN touch src/main.rs && cargo build --release

FROM debian:bookworm-slim
RUN useradd --system --no-create-home devdiag
COPY --from=builder /app/target/release/devdiag /usr/local/bin/devdiag
USER devdiag
ENTRYPOINT ["devdiag"]
`,
    hint: 'O truque do cache: `COPY Cargo.toml Cargo.lock ./` + compilar um `main.rs` vazio, depois `COPY src ./src` e compilar de novo. Na final: `COPY --from=builder ...`, `useradd` + `USER` e `ENTRYPOINT`.',
    tests: [
      { n: 'estágio builder a partir de rust', re: '^FROM\\s+rust[^\\s]*\\s+(AS|as)\\s+builder' },
      { n: 'copia Cargo.toml e Cargo.lock antes do código', re: '^COPY\\s+Cargo\\.toml\\s+Cargo\\.lock[^\\n]*\\n[\\s\\S]*^COPY\\s+(src|\\.)' },
      { n: 'compila em release', re: 'cargo\\s+build\\s+[^\\n]*--release' },
      { n: 'segunda imagem enxuta', re: '^FROM\\s+(debian:[\\w.-]*slim|gcr\\.io\\/distroless\\/[\\w/.-]+|scratch|alpine[\\w:.-]*)\\b' },
      { n: 'copia só o binário do builder', re: '^COPY\\s+--from=builder\\s+\\S*target\\/[^\\s]*release\\/devdiag' },
      { n: 'roda como usuário não-root', re: '^USER\\s+(?!root\\b|0\\b)\\S+' },
      { n: 'define ENTRYPOINT ou CMD', re: '^(ENTRYPOINT|CMD)\\s+' }
    ]
  },
  {
    id: 'dk-compose', t: 4, lang: 'text', file: 'compose.yaml', title: 'Subir devdiag e painel juntos',
    desc: 'Complete o `compose.yaml` para:\n\n- o serviço `devdiag` ter um **healthcheck** (use o comando `devdiag health`);\n- o `painel` só subir quando o `devdiag` estiver **saudável** (`condition: service_healthy`);\n- o painel expor a porta `5173` do container na `8080` do host;\n- o painel receber `API_URL=http://devdiag:50051` (repare que é o **nome do serviço**, não localhost).',
    starter: `services:
  devdiag:
    build: .

  painel:
    build: ./painel
`,
    solution: `services:
  devdiag:
    build: .
    healthcheck:
      test: ["CMD", "devdiag", "health"]
      interval: 10s
      timeout: 3s
      retries: 3

  painel:
    build: ./painel
    ports:
      - "8080:5173"
    environment:
      API_URL: http://devdiag:50051
    depends_on:
      devdiag:
        condition: service_healthy
`,
    hint: '`healthcheck: test: ["CMD", "devdiag", "health"]`; no painel, `depends_on: devdiag: condition: service_healthy`, `ports: - "8080:5173"` e `environment: API_URL: http://devdiag:50051`.',
    tests: [
      { n: 'healthcheck no devdiag', re: 'devdiag:\\s*\\n(?:\\s{4,}.*\\n)*?\\s{4,}healthcheck:\\s*\\n\\s{6,}test:.*devdiag.*health' },
      { n: 'painel espera o devdiag saudável', re: 'depends_on:\\s*\\n\\s+devdiag:\\s*\\n\\s+condition:\\s*service_healthy' },
      { n: 'porta 8080 → 5173', re: '-\\s*"?8080:5173"?' },
      { n: 'API_URL usa o nome do serviço', re: 'API_URL[:=]\\s*"?http:\\/\\/devdiag:50051' },
      { n: 'não usa localhost entre containers', re: 'API_URL[:=]\\s*"?http:\\/\\/(localhost|127\\.0\\.0\\.1)', not: true }
    ]
  },
  {
    id: 'dk-ci', t: 6, lang: 'text', file: '.github/workflows/ci.yml', title: 'Workflow de CI no GitHub Actions',
    desc: 'Escreva o workflow `ci.yml` que roda em **push** e **pull_request** e, num job em `ubuntu-latest`:\n\n1. faz checkout;\n2. instala o Rust stable com `rustfmt` e `clippy`;\n3. checa formatação (`cargo fmt --check`);\n4. roda o clippy tratando warnings como erro;\n5. roda os testes.',
    starter: `name: CI
`,
    solution: `name: CI

on:
  push:
  pull_request:

jobs:
  rust:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: dtolnay/rust-toolchain@stable
        with:
          components: rustfmt, clippy
      - uses: Swatinem/rust-cache@v2
      - run: cargo fmt --check
      - run: cargo clippy --all-targets -- -D warnings
      - run: cargo test
`,
    hint: '`on:` com `push:` e `pull_request:`. Passos: `actions/checkout@v4`, `dtolnay/rust-toolchain@stable` com `components: rustfmt, clippy`, e três `run:` com fmt, clippy `-- -D warnings` e test.',
    tests: [
      { n: 'roda em push e pull_request', re: '^on:[\\s\\S]*\\bpush\\b[\\s\\S]*\\bpull_request\\b|^on:\\s*\\[\\s*push\\s*,\\s*pull_request\\s*\\]' },
      { n: 'job em ubuntu-latest', re: 'runs-on:\\s*ubuntu-latest' },
      { n: 'faz checkout', re: 'uses:\\s*actions\\/checkout@v\\d' },
      { n: 'instala rustfmt e clippy', re: '(components:[^\\n]*(rustfmt[^\\n]*clippy|clippy[^\\n]*rustfmt))|rustup component add[^\\n]*(rustfmt|clippy)' },
      { n: 'checa formatação', re: 'cargo\\s+fmt\\s+(--all\\s+)?(--\\s+)?--check' },
      { n: 'clippy com -D warnings', re: 'cargo\\s+clippy[^\\n]*--\\s+-D\\s+warnings' },
      { n: 'roda os testes', re: 'run:\\s*cargo\\s+test\\b' }
    ]
  },
  {
    id: 'dk-device', t: 5, lang: 'text', file: 'rodar.sh', title: 'Rodar com acesso só ao necessário',
    desc: 'Escreva o `docker run` (uma linha, pode quebrar com `\\`) para rodar a imagem `devdiag:latest`:\n\n- com acesso **apenas** ao dispositivo `/dev/ttyUSB0`;\n- montando o `/sys` do host em `/host/sys` **somente leitura**;\n- passando `--sysfs-root /host/sys` para o devdiag;\n- removendo o container ao sair.\n\n**Sem** `--privileged`.',
    starter: `docker run --privileged -v /sys:/sys devdiag:latest
`,
    solution: `docker run --rm \\
  --device /dev/ttyUSB0 \\
  -v /sys:/host/sys:ro \\
  devdiag:latest --sysfs-root /host/sys
`,
    hint: '`docker run --rm --device /dev/ttyUSB0 -v /sys:/host/sys:ro devdiag:latest --sysfs-root /host/sys`.',
    tests: [
      { n: 'sem --privileged', re: '--privileged', not: true },
      { n: 'dá acesso só ao /dev/ttyUSB0', re: '--device[= ]\\/dev\\/ttyUSB0\\b' },
      { n: 'monta o /sys somente leitura em /host/sys', re: '(-v|--volume)[= ]\\/sys:\\/host\\/sys:ro\\b' },
      { n: 'passa --sysfs-root /host/sys', re: 'devdiag:latest[\\s\\\\]+[^\\n]*--sysfs-root[= ]\\/host\\/sys' },
      { n: 'remove o container ao sair (--rm)', re: 'docker\\s+run\\b[\\s\\S]*--rm\\b' }
    ]
  }
];
