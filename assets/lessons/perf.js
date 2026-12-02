/* Fase 11 — Performance e debugging */
(window.CareerLessons = window.CareerLessons || { data: {} }).data['perf'] = [
  /* 0 — Release e perfis */
  {
    d: `\`cargo build\` compila em modo **dev**: rápido de compilar, **lento** para rodar (sem otimizações, com checagens de overflow). \`cargo build --release\` liga as otimizações — o mesmo código pode ficar **10–100× mais rápido**. Nunca meça performance em debug.

Perfis no \`Cargo.toml\` permitem ajustar:
- \`opt-level\` — 0 a 3 (\`"s"\`/\`"z"\` otimizam tamanho).
- \`lto = "fat"\` ou \`"thin"\` — otimização entre crates (binário menor e mais rápido, compila mais devagar).
- \`codegen-units = 1\` — mais otimização, menos paralelismo na compilação.
- \`panic = "abort"\` — binário menor (sem unwinding).
- \`strip = true\` — remove símbolos de debug (binário bem menor).
- \`debug = true\` em release — mantém símbolos para profiling.

Perfis customizados: \`[profile.profiling] inherits = "release"; debug = true\`.`,
    why: `O binário do devdiag que vai para as bancadas deve ser release, com strip e LTO: menor download, inicia mais rápido. Já para medir com perf/flamegraph você quer otimização **com** símbolos — um perfil próprio para isso.`,
    viz: { type: 'terminal', title: 'Debug × release', host: 'voce@lab', cmds: [
      { cmd: 'cargo build && time ./target/debug/devdiag tudo --sysfs-root fixtures/grande > /dev/null', out: 'real\t0m2.914s\nuser\t0m2.801s\nsys\t0m0.102s', note: 'debug: sem otimizações' },
      { cmd: 'cargo build --release && time ./target/release/devdiag tudo --sysfs-root fixtures/grande > /dev/null', out: 'real\t0m0.087s\nuser\t0m0.061s\nsys\t0m0.024s', note: '~33× mais rápido, mesmo código' },
      { cmd: 'ls -lh target/release/devdiag', out: '-rwxr-xr-x 2 voce voce 9.8M dez  2 11:02 target/release/devdiag' },
      { cmd: 'cargo build --profile dist && ls -lh target/dist/devdiag', out: '-rwxr-xr-x 2 voce voce 3.1M dez  2 11:04 target/dist/devdiag', note: 'perfil dist: lto + strip + codegen-units=1' }
    ] },
    ex: [
      { t: 'Perfis no Cargo.toml', lang: 'toml', code: `[profile.release]
opt-level = 3

# binário para distribuir nas bancadas
[profile.dist]
inherits = "release"
lto = "fat"
codegen-units = 1
strip = true
panic = "abort"

# para perf/flamegraph: otimizado, mas com símbolos
[profile.profiling]
inherits = "release"
debug = true` }
    ],
    key: ['Meça sempre em `--release`.', '`lto`, `codegen-units = 1`, `strip`, `panic = "abort"` para distribuição.', 'Perfil com `debug = true` para profiling.', 'Debug pode ser 10–100× mais lento.'],
    q: { q: 'Você mediu o devdiag e está lento. Primeira pergunta?', o: ['Qual CPU?', 'Foi compilado em --release?', 'Quantas linhas tem o código?'], a: 1, e: 'Medir em modo debug é o erro mais comum.' },
    links: [['Cargo — Profiles', 'https://doc.rust-lang.org/cargo/reference/profiles.html'], ['The Rust Performance Book', 'https://nnethercote.github.io/perf-book/']]
  },
  /* 1 — criterion */
  {
    d: `Para comparar duas versões de uma função, use **benchmarks** em vez de \`Instant::now()\` no olho. A crate **criterion**:

- Roda a função muitas vezes, aquece a CPU, descarta ruído e faz **estatística** (média, intervalo de confiança).
- Compara com a execução anterior e diz se ficou **mais rápido, mais lento ou igual** (com significância).
- Gera relatórios HTML com gráficos em \`target/criterion/\`.

Benchmarks ficam em \`benches/\`; \`cargo bench\` executa. Use \`std::hint::black_box\` para impedir que o compilador otimize o código medido "para fora".

Regra: **meça antes de otimizar**, otimize uma coisa por vez, meça de novo.`,
    why: `"O parse do uevent com HashMap é mais rápido que com split manual?" — criterion responde com números e confiança estatística, não com opinião. É a métrica do desafio do mês: um benchmark antes e depois da otimização.`,
    viz: { type: 'terminal', title: 'cargo bench', host: 'voce@lab', cmds: [
      { cmd: 'cargo bench -- parse_uevent', out: 'parse_uevent/hashmap   time:   [1.8312 µs 1.8407 µs 1.8519 µs]\nparse_uevent/split     time:   [612.40 ns 615.11 ns 618.27 ns]', note: 'três números: intervalo de confiança' },
      { cmd: 'cargo bench -- parse_uevent  # depois de otimizar', out: 'parse_uevent/hashmap   time:   [1.1204 µs 1.1251 µs 1.1309 µs]\n                       change: [-39.4% -38.9% -38.3%] (p = 0.00 < 0.05)\n                       Performance has improved.', note: 'compara com a execução anterior' },
      { cmd: 'xdg-open target/criterion/report/index.html', out: '', note: 'gráficos de distribuição e comparação' }
    ] },
    ex: [
      { t: 'benches/parse.rs', code: `use criterion::{criterion_group, criterion_main, Criterion};
use std::hint::black_box;

const UEVENT: &str = include_str!("../fixtures/thinkpad-t14/class/power_supply/BAT0/uevent");

fn bench(c: &mut Criterion) {
    let mut g = c.benchmark_group("parse_uevent");
    g.bench_function("hashmap", |b| b.iter(|| devdiag_core::parse_hashmap(black_box(UEVENT))));
    g.bench_function("split", |b| b.iter(|| devdiag_core::parse_split(black_box(UEVENT))));
    g.finish();
}

criterion_group!(benches, bench);
criterion_main!(benches);` },
      { t: 'Cargo.toml', lang: 'toml', code: `[dev-dependencies]
criterion = "0.5"

[[bench]]
name = "parse"
harness = false` }
    ],
    key: ['Benchmark com estatística > `Instant::now()` no olho.', 'criterion compara com a última execução e indica significância.', '`black_box` evita que o compilador elimine o código medido.', 'Meça → otimize uma coisa → meça.'],
    q: { q: 'Para que serve `black_box` num benchmark?', o: ['Esconder o código', 'Impedir que o compilador otimize a ponto de não executar o que está sendo medido', 'Acelerar o benchmark'], a: 1, e: 'Sem ele, o otimizador pode perceber que o resultado não é usado e remover o cálculo.' },
    links: [['criterion.rs — User Guide', 'https://bheisler.github.io/criterion.rs/book/'], ['std::hint::black_box', 'https://doc.rust-lang.org/std/hint/fn.black_box.html']]
  },
  /* 2 — perf e flamegraph */
  {
    d: `Benchmark diz **quanto** demora; **profiling** diz **onde** o tempo vai.

- **perf** (Linux) amostra a pilha de chamadas milhares de vezes por segundo: \`perf record -g ./devdiag\` e \`perf report\`.
- **Flamegraph** transforma essas amostras numa imagem: o eixo X é a **proporção de tempo** (não a ordem!), o Y é a **profundidade da pilha**. Barras largas = onde o tempo vai. Procure "platôs" largos no topo.
- \`cargo flamegraph\` (crate \`flamegraph\`) faz tudo: compila, roda com perf e gera o SVG.

Compile com símbolos (\`debug = true\` no perfil) para ver nomes de funções. Pode ser preciso ajustar \`kernel.perf_event_paranoid\` para rodar sem root.`,
    why: `É o desafio do mês: flamegraph antes e depois. Muitas vezes a surpresa é que o tempo não está onde você imaginava (ex.: 40% em \`String::clone\` dentro do parse, e não na leitura do sysfs).`,
    viz: { type: 'flame' },
    ex: [
      { t: 'Gerando um flamegraph', lang: 'bash', code: `cargo install flamegraph
# perfil com símbolos (ver lição anterior)
cargo flamegraph --profile profiling -- tudo --sysfs-root fixtures/grande
# gera flamegraph.svg — abra no navegador (é interativo: clique para zoom)

# alternativa manual
perf record -g --call-graph dwarf ./target/profiling/devdiag tudo
perf report --stdio | head -30` }
    ],
    key: ['Benchmark mede quanto; profiling mostra onde.', 'Flamegraph: X = proporção do tempo, Y = profundidade da pilha.', 'Procure barras largas no topo.', 'Compile otimizado com símbolos.'],
    q: { q: 'Num flamegraph, o que a largura de uma barra representa?', o: ['A ordem em que a função rodou', 'A proporção do tempo de CPU naquela função (e nas que ela chama)', 'O tamanho do código'], a: 1, e: 'O eixo X não é tempo cronológico; é proporção de amostras.' },
    links: [['Brendan Gregg — Flame Graphs', 'https://www.brendangregg.com/flamegraphs.html'], ['flamegraph-rs', 'https://github.com/flamegraph-rs/flamegraph'], ['man perf(1)', 'https://man7.org/linux/man-pages/man1/perf.1.html']]
  },
  /* 3 — Alocações e clones */
  {
    d: `Em Rust, os custos ocultos mais comuns são **alocações** no heap:

- \`.clone()\` de \`String\`/\`Vec\` copia tudo para uma nova alocação.
- \`format!\`, \`to_string()\`, \`collect::<Vec<_>>()\` intermediários.
- \`Vec\` crescendo sem capacidade inicial (realoca e copia várias vezes).

Técnicas:
- Empreste (\`&str\`, \`&[T]\`) em vez de clonar quando possível — lifetimes da fase 02.
- \`Vec::with_capacity(n)\`, \`String::with_capacity(n)\` quando sabe o tamanho.
- Reutilize buffers em loops (\`buf.clear()\` em vez de criar um novo).
- Evite \`collect\` intermediário: encadeie iteradores até o fim.
- \`Cow<str>\` quando às vezes precisa modificar e às vezes não.
- \`Arc<str>\` para strings imutáveis compartilhadas muito clonadas.

Mas: clone barato e raro não é problema. **Otimize o que o profiler mostrou.**`,
    why: `O flamegraph de exemplo desta fase mostra \`String::clone\` dentro de \`ler_sysfs\` — típico de quem aprendeu a "resolver o borrow checker com clone". Agora você tem as ferramentas para fazer do jeito certo onde importa.`,
    viz: { type: 'tabs', title: 'Antes e depois', tabs: [
      { label: 'Alocando demais', code: `fn portas(linhas: &[String]) -> Vec<String> {
    let mut v = Vec::new();                       // realoca várias vezes
    for l in linhas.iter().cloned() {             // clona TODAS as linhas
        let partes: Vec<String> = l.split(':').map(|s| s.to_string()).collect(); // mais alocações
        if partes[0].starts_with("usb") { v.push(partes[1].clone()); }
    }
    v
}`, note: 'Cada linha: 1 clone + N to_string + 1 Vec intermediário.' },
      { label: 'Enxuto', code: `fn portas(linhas: &[String]) -> Vec<&str> {
    linhas.iter()
        .filter_map(|l| l.split_once(':'))         // sem Vec intermediário
        .filter(|(origem, _)| origem.starts_with("usb"))
        .map(|(_, porta)| porta.trim())            // fatias do original: zero cópia
        .collect()
}`, note: 'Uma alocação (o Vec final) e fatias emprestadas.' }
    ] },
    ex: [
      { t: 'Reutilizando buffer num loop de leitura', code: `use std::io::Read;

let mut buf = String::with_capacity(64);
for dir in dispositivos {
    buf.clear();                                    // reaproveita a alocação
    std::fs::File::open(dir.join("capacity"))?.read_to_string(&mut buf)?;
    let pct: u8 = buf.trim().parse()?;
    // ...
}` }
    ],
    key: ['clone, format!, to_string e collect intermediários alocam.', 'Empreste fatias; `with_capacity`; reutilize buffers.', '`Cow` e `Arc<str>` para casos específicos.', 'Otimize só o que o profiler apontou.'],
    q: { q: 'Qual mudança evita realocações ao montar um Vec com 10.000 itens conhecidos?', o: ['Vec::new()', 'Vec::with_capacity(10_000)', 'vec![]'], a: 1, e: 'Reserva o espaço uma vez só.' },
    links: [['Rust Performance Book — Heap allocations', 'https://nnethercote.github.io/perf-book/heap-allocations.html'], ['std::borrow::Cow', 'https://doc.rust-lang.org/std/borrow/enum.Cow.html']]
  },
  /* 4 — Debugger */
  {
    d: `\`println!\` resolve muito, mas um **debugger** mostra o estado do programa sem recompilar:

- \`rust-gdb\` / \`rust-lldb\` — wrappers que ensinam o gdb/lldb a mostrar tipos Rust (Vec, String, Option) de forma legível.
- Comandos essenciais (gdb): \`break arquivo.rs:42\` (ou \`b funcao\`), \`run\`, \`next\` (n), \`step\` (s, entra na função), \`continue\` (c), \`print var\` (p), \`bt\` (backtrace), \`info locals\`, \`frame N\`.
- Na IDE: VS Code com **CodeLLDB** dá breakpoints clicando na margem, inspeção de variáveis e watch.

Também útil: \`RUST_BACKTRACE=1\` mostra a pilha num panic; \`dbg!(expr)\` imprime arquivo, linha, expressão e valor, e devolve o valor (pode ficar no meio de uma expressão).`,
    why: `Quando o devdiag reporta um valor estranho só numa fixture específica, parar no meio do parse e olhar o buffer cru é mais rápido que espalhar prints. E saber ler um backtrace de panic é básico para triar bugs reportados por técnicos.`,
    viz: { type: 'terminal', title: 'Uma sessão com rust-gdb', host: 'voce@lab', cmds: [
      { cmd: 'rust-gdb --args target/debug/devdiag bateria --sysfs-root fixtures/dell-xps', out: 'GNU gdb (Ubuntu 15.0) …\nReading symbols from target/debug/devdiag...' },
      { cmd: 'break bateria.rs:58', out: 'Breakpoint 1 at 0x5555556a1f3c: file src/bateria.rs, line 58.' },
      { cmd: 'run', out: 'Breakpoint 1, devdiag::bateria::ler_bateria (dir=...) at src/bateria.rs:58\n58\t    let saude = full / design * 100.0;' },
      { cmd: 'info locals', out: 'full = 45120000\ndesign = 0\nkv = HashMap(size=11) {…}', note: 'design = 0 → divisão por zero → saúde = inf!' },
      { cmd: 'bt', out: '#0  devdiag::bateria::ler_bateria (dir=...) at src/bateria.rs:58\n#1  devdiag::bateria::diagnosticar (...) at src/bateria.rs:21\n#2  devdiag::main () at src/main.rs:34' }
    ] },
    ex: [
      { t: 'dbg! e backtraces', code: `let saude = dbg!(full) / dbg!(design) * 100.0;
// [src/bateria.rs:58:17] full = 45120000.0
// [src/bateria.rs:58:31] design = 0.0

// No terminal, para panics:
// RUST_BACKTRACE=1 devdiag bateria
// thread 'main' panicked at src/bateria.rs:61:42: called \`Option::unwrap()\` on a \`None\` value
// stack backtrace: ...` },
      { t: '.vscode/launch.json (CodeLLDB)', lang: 'text', code: `{
  "version": "0.2.0",
  "configurations": [{
    "type": "lldb", "request": "launch", "name": "devdiag bateria",
    "cargo": { "args": ["build", "--bin=devdiag"] },
    "args": ["bateria", "--sysfs-root", "fixtures/dell-xps"]
  }]
}` }
    ],
    key: ['rust-gdb/rust-lldb mostram tipos Rust legíveis.', 'break, run, next, step, print, bt, info locals.', '`dbg!` imprime e devolve o valor.', '`RUST_BACKTRACE=1` para panics.'],
    q: { q: 'Qual a diferença entre `next` e `step` no gdb?', o: ['Nenhuma', 'next executa a linha sem entrar em funções; step entra na função chamada', 'step volta uma linha'], a: 1, e: 'Use step para descer numa chamada, next para passar por cima.' },
    links: [['The Rust Book — Debug com dbg!', 'https://doc.rust-lang.org/std/macro.dbg.html'], ['CodeLLDB', 'https://github.com/vadimcn/codelldb'], ['GDB — Documentation', 'https://sourceware.org/gdb/documentation/']]
  },
  /* 5 — strace */
  {
    d: `**strace** intercepta e mostra todas as **syscalls** de um processo — a fronteira user/kernel da fase 04 em ação:

- \`strace ./devdiag\` — tudo (muito).
- \`-e trace=openat,read\` ou \`-e trace=%file\` — filtra.
- \`-f\` — segue threads/processos filhos.
- \`-T\` — tempo gasto em cada syscall; \`-tt\` — horário com microssegundos.
- \`-c\` — resumo estatístico (contagem e tempo por syscall).
- \`-p PID\` — anexa a um processo já rodando.

Perguntas que o strace responde: "quais arquivos ele tenta abrir?" (inclusive os que dão ENOENT), "onde está travado?" (a última syscall sem retorno), "por que demora?" (syscall lenta com -T).`,
    why: `É o extra do mês: descobrir quais arquivos do /sys o devdiag abre e quanto tempo cada leitura leva. Com \`-T\`, aquela leitura de bateria que acorda o EC e leva 300 ms aparece na hora.`,
    viz: { type: 'terminal', title: 'strace no devdiag', host: 'voce@lab', cmds: [
      { cmd: 'strace -e trace=openat -T ./devdiag bateria 2>&1 | grep power_supply', out: 'openat(AT_FDCWD, "/sys/class/power_supply", O_RDONLY|O_DIRECTORY|O_CLOEXEC) = 3 <0.000021>\nopenat(AT_FDCWD, "/sys/class/power_supply/BAT0/uevent", O_RDONLY|O_CLOEXEC) = 4 <0.000018>\nopenat(AT_FDCWD, "/sys/class/power_supply/BAT0/charge_full", O_RDONLY|O_CLOEXEC) = -1 ENOENT (No such file or directory) <0.000009>' , note: 'ENOENT: atributo que não existe nesta bateria' },
      { cmd: 'strace -e trace=read -T ./devdiag bateria 2>&1 | sort -t"<" -k2 -r | head -2', out: 'read(4, "POWER_SUPPLY_NAME=BAT0\\nPOWER_SUP"..., 4096) = 412 <0.287113>\nread(5, "52000\\n", 4096) = 6 <0.000031>', note: '287 ms numa leitura: o driver consultou o hardware' },
      { cmd: 'strace -c ./devdiag tudo > /dev/null', out: '% time     seconds  usecs/call     calls    errors syscall\n------ ----------- ----------- --------- --------- ----------------\n 91.20    0.291402        1214       240           read\n  4.11    0.013125          33       391        27 openat\n  1.92    0.006131          15       388           close', note: 'resumo: onde o tempo de sistema vai' }
    ] },
    ex: [
      { t: 'Investigando um travamento', lang: 'bash', code: `pidof devdiag                    # 51233
sudo strace -f -tt -p 51233
# 11:42:07.118204 read(7,          ← parado aqui, sem retorno
ls -l /proc/51233/fd/7           # fd 7 → /dev/ttyUSB0 : o dispositivo serial não responde` }
    ],
    key: ['strace mostra as syscalls (fronteira user/kernel).', '`-e trace=`, `-f`, `-T`, `-c`, `-p PID`.', 'ENOENT revela atributos/arquivos ausentes.', 'Travou? A última syscall sem retorno diz onde.'],
    q: { q: 'Qual flag do strace mostra quanto tempo cada syscall levou?', o: ['-c', '-T', '-f'], a: 1, e: '-T acrescenta <tempo> ao final de cada linha; -c dá um resumo agregado.' },
    links: [['man strace(1)', 'https://man7.org/linux/man-pages/man1/strace.1.html'], ['strace.io', 'https://strace.io/']]
  },
  /* 6 — tracing com spans */
  {
    d: `Os **spans** do \`tracing\` (fase 05) também medem **tempo**: cada span tem início e fim. Com o subscriber certo, você vê a duração de cada etapa:

- \`tracing_subscriber::fmt().with_span_events(FmtSpan::CLOSE)\` imprime a duração quando o span fecha (\`time.busy\`, \`time.idle\`).
- \`#[instrument]\` cria um span por chamada de função, com argumentos como campos.
- Para visualizar como linha do tempo: exportar para **Chrome trace** (\`tracing-chrome\`, abre em \`chrome://tracing\` ou Perfetto) ou para **OpenTelemetry** (Jaeger, Tempo) em serviços.

Diferente do profiler, isso mostra **tempo de parede por etapa lógica** (inclusive espera de I/O e de async), com o contexto do domínio: qual dispositivo, qual request.`,
    why: `No serviço gRPC, "por que essa chamada levou 2 s?" é respondido por spans: 1,8 s esperando a leitura da bateria, 0,2 s no resto. E como os spans carregam o request-id, dá para achar exatamente a chamada lenta.`,
    viz: { type: 'timeline', jobs: [{ name: 'BAT0', w: 5 }, { name: 'hwmon', w: 1 }, { name: '1-2', w: 2 }] },
    ex: [
      { t: 'Medindo etapas com spans', code: `use tracing::instrument;
use tracing_subscriber::fmt::format::FmtSpan;

tracing_subscriber::fmt()
    .with_span_events(FmtSpan::CLOSE)
    .with_env_filter("devdiag=info")
    .init();

#[instrument(skip(leitor))]
async fn diagnosticar(leitor: &Sysfs, id: &str) -> Vec<Achado> { /* ... */ }

// Saída:
// INFO diagnosticar{id="BAT0"}: close time.busy=1.2ms time.idle=287ms
// INFO diagnosticar{id="1-2"}: close time.busy=0.4ms time.idle=1.1ms` , n: '`time.idle` alto com `time.busy` baixo = esperando I/O, não CPU.' }
    ],
    key: ['Spans medem duração de etapas lógicas.', '`FmtSpan::CLOSE` imprime busy/idle.', 'Chrome trace / OpenTelemetry para linha do tempo.', 'busy = CPU; idle = espera (I/O, await).'],
    q: { q: 'Um span mostra time.busy=1ms e time.idle=900ms. O gargalo é…', o: ['CPU', 'Espera (I/O ou await)', 'Memória'], a: 1, e: 'Quase todo o tempo foi esperando, não computando.' },
    links: [['tracing-subscriber — FmtSpan', 'https://docs.rs/tracing-subscriber/latest/tracing_subscriber/fmt/format/struct.FmtSpan.html'], ['tracing-chrome', 'https://docs.rs/tracing-chrome'], ['OpenTelemetry Rust', 'https://opentelemetry.io/docs/languages/rust/']]
  },
  /* 7 — Memória */
  {
    d: `O Rust evita vazamentos e uso-após-liberação na maioria dos casos, mas uso **excessivo** de memória continua possível (caches que só crescem, \`Rc\` em ciclo, buffers enormes).

Ferramentas:
- **/usr/bin/time -v** — "Maximum resident set size": pico de memória do processo.
- **heaptrack** — registra cada alocação; mostra quem mais aloca, picos e vazamentos, com interface gráfica (\`heaptrack_gui\`).
- **valgrind --tool=massif** — perfil de heap ao longo do tempo; **valgrind memcheck** para código unsafe/FFI.
- **dhat** (crate \`dhat\`) — profiler de heap dentro do próprio programa Rust, útil também em testes.

Ciclos de \`Rc\` não são liberados: use \`Weak\` para referências "para trás" (ex.: filho → pai numa árvore).`,
    why: `O monitor do devdiag pode rodar dias numa bancada. Um cache de leituras que nunca é limpo vira um vazamento lento que só aparece na sexta-feira — heaptrack mostra exatamente qual linha alocou.`,
    viz: { type: 'terminal', title: 'Investigando memória', host: 'voce@lab', cmds: [
      { cmd: '/usr/bin/time -v ./devdiag monitor --duracao 60s 2>&1 | grep Maximum', out: '\tMaximum resident set size (kbytes): 412880', note: '400 MB para um monitor de 60 s? suspeito' },
      { cmd: 'heaptrack ./devdiag monitor --duracao 60s', out: 'heaptrack output will be written to "heaptrack.devdiag.51990.zst"\n...\nheaptrack stats:\n\tallocations:          2841032\n\tleaked allocations:   0\n\tpeak heap memory consumption: 398.12M' },
      { cmd: 'heaptrack_print heaptrack.devdiag.51990.zst | grep -A3 "PEAK MEMORY"', out: 'MOST MEMORY ALLOCATED:\n392.08M allocated over 600000 calls from\n  devdiag::monitor::Cache::registrar\n    at src/monitor.rs:44', note: 'o cache guarda todas as leituras para sempre' }
    ] },
    ex: [
      { t: 'Cache com limite', code: `use std::collections::VecDeque;

struct Cache { leituras: VecDeque<Leitura>, max: usize }

impl Cache {
    fn registrar(&mut self, l: Leitura) {
        if self.leituras.len() == self.max { self.leituras.pop_front(); } // descarta a mais antiga
        self.leituras.push_back(l);
    }
}` },
      { t: 'Weak para evitar ciclo', code: `use std::rc::{Rc, Weak};
use std::cell::RefCell;

struct No { nome: String, pai: RefCell<Weak<No>>, filhos: RefCell<Vec<Rc<No>>> }
// filhos são Rc (posse); o pai é Weak (não mantém vivo) → sem ciclo` }
    ],
    key: ['Rust evita vazamentos comuns, mas não crescimento sem limite.', '`/usr/bin/time -v`, heaptrack, massif, dhat.', 'Caches precisam de limite (LRU, janela).', 'Ciclos de Rc: use Weak.'],
    q: { q: 'Como evitar um ciclo de referências entre pai e filho com Rc?', o: ['Clonar mais', 'Usar Weak para a referência ao pai', 'Usar Box'], a: 1, e: 'Weak não incrementa o contador forte, então o ciclo não impede a liberação.' },
    links: [['heaptrack', 'https://github.com/KDE/heaptrack'], ['Rust Book — Ciclos de referência', 'https://doc.rust-lang.org/book/ch15-06-reference-cycles.html'], ['dhat (docs.rs)', 'https://docs.rs/dhat']]
  },
  /* 8 — Deadlock */
  {
    d: `Um programa que "trava" sem consumir CPU costuma estar **esperando** algo: um lock, um canal, uma syscall, uma Future que nunca acorda. Roteiro:

1. **Confirme**: \`top\`/\`htop\` mostra 0% de CPU? Está esperando.
2. **Veja onde cada thread está**: \`gdb -p PID\` + \`thread apply all bt\` — as pilhas mostram quem espera por \`Mutex::lock\`, \`recv\`, \`read\`...
3. **strace -f -p PID** — a syscall em que cada thread parou (\`futex\` = esperando lock/condição).
4. Para async: **tokio-console** mostra tasks, há quanto tempo cada uma está ociosa e onde.

Causas clássicas: dois locks em ordem invertida; segurar um lock (\`MutexGuard\`) através de um \`.await\` ou de uma chamada que tenta pegar o mesmo lock; canal cujo receptor nunca lê (com \`sync_channel\` cheio); \`join\` numa thread que espera a thread atual.`,
    why: `Ferramentas de bancada travadas são o pior cenário: o técnico só vê "parou". Saber tirar o retrato de todas as threads (gdb) transforma "travou às vezes" num bug com linha e arquivo.`,
    viz: { type: 'sequence', title: 'Deadlock clássico (ordem invertida)', actors: ['Thread A', 'lock relatório', 'lock cache', 'Thread B'], steps: [
      { from: 0, to: 1, label: 'lock(relatório) ✓' },
      { from: 3, to: 2, label: 'lock(cache) ✓' },
      { from: 0, to: 2, label: 'lock(cache) … espera', kind: 'err', note: 'A segura relatório e quer cache.' },
      { from: 3, to: 1, label: 'lock(relatório) … espera', kind: 'err', note: 'B segura cache e quer relatório: espera circular.' },
      { from: 0, to: 0, label: 'gdb: thread apply all bt', note: 'As pilhas mostram as duas threads em Mutex::lock, em linhas específicas.' },
      { from: 0, to: 0, label: 'correção: mesma ordem sempre', kind: 'res', note: 'Sempre cache → relatório (ou unir os dois dados num lock só).' }
    ] },
    ex: [
      { t: 'Retrato de todas as threads', lang: 'bash', code: `sudo gdb -p $(pidof devdiag) -batch -ex "thread apply all bt" 2>/dev/null | grep -E "^Thread|devdiag::"
# Thread 3 (LWP 52011):
# #4  devdiag::relatorio::registrar (…) at src/relatorio.rs:31      ← dentro de Mutex::lock
# Thread 2 (LWP 52010):
# #4  devdiag::cache::atualizar (…) at src/cache.rs:58              ← dentro de Mutex::lock` },
      { t: 'Armadilha async: guard atravessando .await', code: `// ✗ o MutexGuard (std) vive através do await: pode travar o runtime / não é Send
let mut g = estado.lock().unwrap();
g.ultima = ler_sensor().await;

// ✓ faça o await fora do lock
let valor = ler_sensor().await;
estado.lock().unwrap().ultima = valor;` }
    ],
    key: ['Travado sem CPU = esperando algo.', '`gdb -p` + `thread apply all bt` mostra onde cada thread está.', '`futex` no strace = esperando lock.', 'Causas: ordem de locks, guard através de await, canal sem leitor.'],
    q: { q: 'Qual comando mostra a pilha de todas as threads de um processo travado?', o: ['top', 'gdb -p PID com "thread apply all bt"', 'ls /proc'], a: 1, e: 'O backtrace de cada thread revela onde ela está esperando.' },
    links: [['tokio-console', 'https://github.com/tokio-rs/console'], ['Rust Book — Deadlocks e Mutex', 'https://doc.rust-lang.org/book/ch16-03-shared-state.html']]
  },
  /* 9 — Documentar diagnóstico de performance */
  {
    d: `Uma investigação de performance só vale se outros conseguirem **entender e reproduzir**. Estrutura de um bom relatório:

1. **Sintoma** — o que foi observado, com números ("\`devdiag tudo\` leva 2,9 s na fixture grande").
2. **Ambiente** — máquina, versão, perfil de build, dados usados.
3. **Medição inicial** — benchmark/tempo com intervalo de confiança; flamegraph anexado.
4. **Hipótese** — o que o profiler sugere ("44% do tempo em clone de String no parse").
5. **Mudança** — o que foi feito, um item por vez.
6. **Resultado** — nova medição, com a melhoria em % e o novo flamegraph.
7. **Trade-offs** — o que ficou mais complexo; o que não foi feito e por quê.

Guarde os artefatos (SVGs, saída do criterion) junto do PR.`,
    why: `É o fechamento do desafio do mês e um padrão que vale para qualquer investigação: "falhou porque X, evidência Y, mudança Z, resultado W". É exatamente o raciocínio de diagnóstico — aplicado ao seu próprio código.`,
    viz: { type: 'layers', title: 'Relatório de performance', intro: 'Do sintoma ao resultado.', layers: [
      { name: 'Sintoma', tag: 'número', c: '#ff6fb5', desc: '"tudo" leva 2,9 s na fixture grande (1.200 dispositivos).' },
      { name: 'Medição', tag: 'evidência', c: '#ffc46b', desc: 'criterion: 2,88 s [2,86–2,91]. Flamegraph: 44% em String::clone dentro de parse_uevent.' },
      { name: 'Hipótese', tag: 'causa provável', c: '#9d7bff', desc: 'O parse clona cada linha e monta um HashMap<String,String> por dispositivo.' },
      { name: 'Mudança', tag: 'uma por vez', c: '#5ef0ff', desc: 'Parse devolve fatias (&str) do conteúdo lido; HashMap<&str,&str>.' },
      { name: 'Resultado', tag: 'número de novo', c: '#6dffb0', desc: '0,41 s [0,40–0,42]: −86%. Novo flamegraph: leitura do sysfs domina, como esperado.' }
    ] },
    ex: [
      { t: 'Modelo (para o PR)', lang: 'text', code: `## Performance: parse do uevent sem cópias

Sintoma: \`devdiag tudo --sysfs-root fixtures/grande\` leva 2,9 s.
Ambiente: Ryzen 7 5800U, perfil "profiling" (release + debug symbols).

Antes:  criterion parse_uevent   1.84 µs [1.83 1.85]
        flamegraph-antes.svg → 44% em alloc::string::String::clone

Mudança: parse_uevent devolve HashMap<&str, &str> com fatias do texto lido.

Depois: criterion parse_uevent   0.61 µs [0.61 0.62]   (−67%)
        tudo (fixture grande)    0.41 s                (−86%)
        flamegraph-depois.svg → leitura de sysfs passa a dominar

Trade-off: o resultado do parse agora tem lifetime ligado ao buffer lido.` }
    ],
    key: ['Sintoma com número → medição → hipótese → mudança → resultado.', 'Uma mudança por vez; sempre com nova medição.', 'Anexe flamegraphs e saída do criterion.', 'Registre os trade-offs.'],
    q: { q: 'O que torna um relatório de otimização confiável?', o: ['Dizer que "ficou bem mais rápido"', 'Números antes/depois nas mesmas condições, com a mudança isolada e evidências anexadas', 'Mostrar o código novo'], a: 1, e: 'Reprodutibilidade e evidência são o que separam opinião de diagnóstico.' },
    links: [['The Rust Performance Book', 'https://nnethercote.github.io/perf-book/'], ['Brendan Gregg — USE Method', 'https://www.brendangregg.com/usemethod.html']]
  }
];
