/* Fase 10 — Arquitetura e design */
(window.CareerLessons = window.CareerLessons || { data: {} }).data['arch'] = [
  /* 0 — Coesão e acoplamento */
  {
    d: `Dois conceitos que guiam quase toda decisão de design:

**Coesão** — o quanto as coisas **dentro** de um módulo pertencem juntas. Alta coesão: o módulo \`bateria\` só cuida de bateria. Baixa coesão: um \`utils.rs\` com parse de bateria, formatação de relatório e retry de rede.

**Acoplamento** — o quanto um módulo **depende dos detalhes** de outro. Alto acoplamento: \`bateria\` lê structs internas de \`usb\` e chama funções privadas dele. Baixo acoplamento: módulos conversam por uma interface pequena e estável (uma função pública, uma trait).

Objetivo: **alta coesão, baixo acoplamento**. Sintomas de acoplamento alto: mudar um arquivo quebra outros sem relação aparente; difícil testar um módulo isolado; PRs que tocam em tudo.`,
    why: `No teste você marcou "não sei" aqui, e é o conceito que mais aparece em code review de arquitetura ("isso está acoplado demais"). O devdiag cresceu em fases; esta é a hora de olhar para ele e separar o que mudou junto.`,
    viz: { type: 'tabs', title: 'Acoplado × desacoplado', tabs: [
      { label: 'Acoplado', html: '<div class="dg"><div class="box a">bateria</div><span class="arr">→ usb::ESTADO_INTERNO<br>→ relatorio::formatar_linha_privada<br>→ grpc::canal_global</span></div>', code: `// bateria.rs
let porta = crate::usb::CACHE.lock().unwrap().portas[2].clone(); // detalhe interno do usb
crate::relatorio::BUFFER.push(format!("{porta}…"));            // estado global de outro módulo`, note: 'Qualquer mudança no usb ou no relatório quebra a bateria.' },
      { label: 'Desacoplado', html: '<div class="dg"><div class="box g">bateria</div><span class="arr">→ retorna Vec&lt;Achado&gt;</span><div class="box v">relatório<small>só conhece Achado</small></div></div>', code: `// bateria.rs: não sabe que relatório ou gRPC existem
pub fn diagnosticar(leitor: &impl LeitorSysfs) -> Vec<Achado> { … }

// tudo.rs: compõe
let achados = [bateria::diagnosticar(&l), usb::diagnosticar(&l)].concat();
relatorio::imprimir(&achados);`, note: 'Cada módulo expõe uma função; a composição acontece num lugar só.' }
    ] },
    ex: [
      { t: 'Perguntas para avaliar um módulo', lang: 'text', code: `Coesão
  - Consigo descrever o módulo numa frase sem usar "e"?
  - As funções mudam pelos mesmos motivos?
Acoplamento
  - Quantos outros módulos precisam mudar se eu mudar este?
  - Este módulo usa tipos/estado internos de outros?
  - Consigo testá-lo sem montar o resto do sistema?` }
    ],
    key: ['Coesão: o que está junto pertence junto.', 'Acoplamento: dependência de detalhes de outros módulos.', 'Meta: alta coesão, baixo acoplamento.', 'Sintoma: mudança pequena que quebra coisas distantes.'],
    q: { q: 'O módulo bateria lê structs privados do módulo usb. Isso é…', o: ['Alta coesão', 'Alto acoplamento', 'Inversão de dependência'], a: 1, e: 'Depender de detalhes internos de outro módulo é acoplamento alto.' },
    links: [['Wikipedia — Acoplamento', 'https://pt.wikipedia.org/wiki/Acoplamento_(programa%C3%A7%C3%A3o_de_computadores)'], ['Wikipedia — Coesão', 'https://pt.wikipedia.org/wiki/Coes%C3%A3o_(ci%C3%AAncia_da_computa%C3%A7%C3%A3o)']]
  },
  /* 1 — Módulos e visibilidade */
  {
    d: `O sistema de módulos do Rust é a primeira ferramenta de arquitetura:

- \`mod bateria;\` declara um módulo (arquivo \`bateria.rs\` ou \`bateria/mod.rs\`).
- Tudo é **privado por padrão**. Você escolhe o que expor:
  - \`pub\` — visível para quem enxerga o módulo (inclusive outros crates, se exportado).
  - \`pub(crate)\` — visível em todo o crate, mas **não** para quem usa o crate como biblioteca.
  - \`pub(super)\` — só para o módulo pai.
- Campos de struct também têm visibilidade: \`pub struct Bateria { pub nome: String, saude: f32 }\` — \`saude\` só muda por métodos.
- \`pub use\` reexporta, criando uma API pública limpa independentemente da organização interna.

Regra: comece privado; exponha o mínimo. Cada \`pub\` é uma promessa de compatibilidade.`,
    why: `Visibilidade é o que **impede** o acoplamento da lição anterior: se \`usb::CACHE\` é privado, a bateria simplesmente não consegue usá-lo. O compilador vira o guardião da arquitetura.`,
    viz: { type: 'tree', title: 'Organização do devdiag', root: { name: 'devdiag/src', open: true, children: [
      { name: 'lib.rs', content: 'pub mod modelo;          // tipos públicos\npub mod diagnostico;     // API pública\nmod sysfs;               // interno ao crate\n\npub use modelo::{Achado, Severidade};   // reexporta na raiz' },
      { name: 'modelo.rs', content: 'pub struct Achado { pub dispositivo: String, pub severidade: Severidade, pub mensagem: String }\npub enum Severidade { Ok, Alerta, Falha }' },
      { name: 'diagnostico', open: true, children: [
        { name: 'mod.rs', content: 'mod bateria;\nmod usb;\n\npub fn tudo(l: &impl crate::sysfs::Leitor) -> Vec<crate::Achado> {\n    [bateria::diagnosticar(l), usb::diagnosticar(l)].concat()\n}' },
        { name: 'bateria.rs', content: 'pub(super) fn diagnosticar(l: &impl Leitor) -> Vec<Achado> { … }\nfn calcular_saude(full: f64, design: f64) -> f32 { … }   // privado' },
        { name: 'usb.rs', content: 'pub(super) fn diagnosticar(l: &impl Leitor) -> Vec<Achado> { … }\nstatic CACHE: … // privado: ninguém de fora acessa' }
      ] },
      { name: 'sysfs.rs', content: 'pub(crate) trait Leitor { fn ler(&self, caminho: &str) -> io::Result<Option<String>>; }\npub(crate) struct SysfsReal { raiz: PathBuf }' }
    ] } },
    ex: [
      { t: 'Encapsulando invariantes', code: `pub struct Percentual(u8);        // campo privado

impl Percentual {
    pub fn novo(v: u8) -> Option<Self> {        // única forma de criar
        (v <= 100).then_some(Percentual(v))
    }
    pub fn valor(&self) -> u8 { self.0 }
}
// Fora do módulo é impossível criar Percentual(150): a invariante é garantida.` }
    ],
    key: ['Privado por padrão; exponha o mínimo.', '`pub(crate)` para interno do crate; `pub(super)` para o pai.', 'Campos privados + construtor = invariantes garantidas.', '`pub use` cria uma API limpa.'],
    q: { q: 'Você quer que uma função seja usada em todo o crate, mas não por quem usa o crate como biblioteca. Qual visibilidade?', o: ['pub', 'pub(crate)', 'privada'], a: 1, e: '`pub(crate)` é exatamente "público dentro do crate".' },
    links: [['Rust Book — Módulos', 'https://doc.rust-lang.org/book/ch07-02-defining-modules-to-control-scope-and-privacy.html'], ['Referência — Visibilidade', 'https://doc.rust-lang.org/reference/visibility-and-privacy.html']]
  },
  /* 2 — Camadas e hexagonal */
  {
    d: `**Arquitetura hexagonal** (*ports & adapters*) organiza o sistema em torno do **núcleo de domínio**:

- **Core (domínio)** — as regras: "saúde abaixo de 60% é falha", "conectado e não carregando é alerta". **Sem I/O**: não lê arquivo, não abre socket, não imprime.
- **Ports** — interfaces (em Rust, **traits**) que o core define: \`trait LeitorDispositivos\`, \`trait Notificador\`.
- **Adapters** — implementações concretas das ports, na borda:
  - *entrada* (quem chama o core): CLI (clap), serviço gRPC (tonic).
  - *saída* (o que o core usa): leitor do sysfs real, leitor de fixtures, cliente HTTP.

As dependências apontam **para dentro**: adapters conhecem o core; o core não conhece nenhum adapter. Trocar CLI por gRPC, ou sysfs real por falso, não toca nas regras.`,
    why: `É o desafio do mês (workspace com core sem I/O) e o fechamento natural do devdiag: as regras de diagnóstico ficam num lugar estável e testável, e as "pontas" (CLI, gRPC, painel, sysfs) evoluem livremente.`,
    viz: { type: 'hexagon' },
    ex: [
      { t: 'Port no core, adapters na borda', code: `// core/src/lib.rs — sem std::fs, sem tonic, sem clap
pub trait LeitorDispositivos {
    fn baterias(&self) -> Result<Vec<Bateria>, ErroLeitura>;
    fn usb(&self) -> Result<Vec<Usb>, ErroLeitura>;
}

pub fn diagnosticar(l: &dyn LeitorDispositivos, limites: &Limites) -> Vec<Achado> {
    let mut v = Vec::new();
    match l.baterias() {
        Ok(bs) => v.extend(bs.iter().flat_map(|b| regras::bateria(b, limites))),
        Err(e) => v.push(Achado::falha("baterias", e.to_string())),
    }
    v
}

// adapters/sysfs/src/lib.rs — conhece o core, implementa a port
pub struct Sysfs { raiz: std::path::PathBuf }
impl core::LeitorDispositivos for Sysfs { /* fs::read_to_string... */ }` }
    ],
    key: ['Core = regras, sem I/O.', 'Ports = traits definidas pelo core.', 'Adapters = implementações na borda (CLI, gRPC, sysfs, fixtures).', 'Dependências apontam para dentro.'],
    q: { q: 'Na arquitetura hexagonal, quem depende de quem?', o: ['O core depende dos adapters', 'Os adapters dependem do core', 'Ninguém depende de ninguém'], a: 1, e: 'O core define as ports; adapters as implementam.' },
    links: [['Alistair Cockburn — Hexagonal Architecture', 'https://alistair.cockburn.us/hexagonal-architecture/'], ['Martin Fowler — Presentation Domain Data Layering', 'https://martinfowler.com/bliki/PresentationDomainDataLayering.html']]
  },
  /* 3 — Inversão de dependência */
  {
    d: `**Princípio da inversão de dependência**: módulos de alto nível (regras) não devem depender de módulos de baixo nível (I/O); **ambos dependem de abstrações**.

Em Rust, a abstração é uma **trait**, e há duas formas de injetá-la:
- **Generics**: \`fn diagnosticar<L: Leitor>(l: &L)\` — resolvido em compilação, zero custo.
- **Trait objects**: \`fn diagnosticar(l: &dyn Leitor)\` ou \`Box<dyn Leitor>\` guardado numa struct — escolhido em runtime.

O efeito prático é a **testabilidade**: o teste passa um leitor falso com dados controlados; produção passa o leitor real. Nenhuma linha da regra muda. É a versão formal do \`--sysfs-root\` da fase 05.`,
    why: `Você também não soube essa no teste ("trocar o leitor real por um falso sem mudar a lógica"). Ela é o que permite ao devdiag ter testes rápidos de todas as regras de diagnóstico, sem hardware e sem arquivos.`,
    viz: { type: 'tabs', title: 'Antes e depois da inversão', tabs: [
      { label: 'Dependência direta', html: '<div class="dg"><div class="box">regras de bateria</div><span class="arr">→</span><div class="box a">std::fs + /sys</div></div>', code: `fn avaliar_bateria() -> Achado {
    let s = std::fs::read_to_string("/sys/class/power_supply/BAT0/capacity").unwrap();
    // ... regra misturada com I/O: impossível testar sem uma BAT0 real
}` },
      { label: 'Invertida', html: '<div class="dg"><div class="box">regras de bateria</div><span class="arr">→</span><div class="box v">trait Leitor</div><span class="arr">←</span><div class="col"><div class="box g">SysfsReal</div><div class="box g">LeitorFalso (teste)</div></div></div>', code: `trait Leitor { fn capacidade(&self, bat: &str) -> Option<u8>; }

fn avaliar_bateria(l: &impl Leitor, bat: &str) -> Achado {
    match l.capacidade(bat) {
        Some(c) if c < 20 => Achado::alerta(bat, "carga baixa"),
        Some(_) => Achado::ok(bat),
        None => Achado::falha(bat, "sem leitura"),
    }
}` }
    ] },
    ex: [
      { t: 'Leitor falso para testar a regra', code: `struct LeitorFalso(Option<u8>);
impl Leitor for LeitorFalso {
    fn capacidade(&self, _: &str) -> Option<u8> { self.0 }
}

#[cfg(test)]
mod testes {
    use super::*;
    #[test]
    fn carga_baixa_vira_alerta() {
        assert!(avaliar_bateria(&LeitorFalso(Some(12)), "BAT0").eh_alerta());
    }
    #[test]
    fn sem_leitura_vira_falha() {
        assert!(avaliar_bateria(&LeitorFalso(None), "BAT0").eh_falha());
    }
}` }
    ],
    key: ['Regras dependem de abstrações (traits), não de I/O.', 'Injete via generics (`impl Trait`) ou `dyn Trait`.', 'Testes passam implementações falsas.', 'Nenhuma regra muda para trocar a fonte de dados.'],
    q: { q: 'Qual técnica permite trocar o leitor do sysfs real por um falso sem mudar a lógica?', o: ['Variáveis globais', 'A lógica depende de uma trait e recebe a implementação de fora', 'Copiar a função'], a: 1, e: 'Inversão de dependência via trait.' },
    links: [['Wikipedia — Princípio da inversão de dependência', 'https://pt.wikipedia.org/wiki/Princ%C3%ADpio_da_invers%C3%A3o_de_depend%C3%AAncia'], ['Rust Book — Traits como parâmetros', 'https://doc.rust-lang.org/book/ch10-02-traits.html']]
  },
  /* 4 — Padrões em Rust */
  {
    d: `Padrões de design que aparecem muito em Rust:

- **Builder** — construir structs com muitos campos opcionais de forma legível: \`Config::builder().limite_saude(80).timeout(2s).build()\`. Evita construtores com 9 parâmetros.
- **Newtype** — \`struct Celsius(f32)\`: tipo novo sobre um existente, para dar significado, impor invariantes ou contornar a orphan rule.
- **Máquina de estados com enum** — cada estado é uma variante, com os dados que fazem sentido **naquele** estado; transições são \`match\`. O compilador obriga a tratar todos os estados.
- **RAII** — recursos liberados no \`Drop\` (locks, arquivos, sessões).
- **Strategy** via trait/closure — algoritmos intercambiáveis (regras de avaliação por modelo de bateria).`,
    why: `O fluxo de um teste de bancada é uma máquina de estados: Aguardando dispositivo → Conectado → Testando → Aprovado/Reprovado. Modelado com enum, é impossível "reprovar" sem ter testado — e o review fica trivial.`,
    viz: { type: 'codestep', title: 'Máquina de estados do teste de bancada', stateTitle: 'Estado atual', code: `enum Teste {
    Aguardando,
    Conectado { porta: String },
    Testando { porta: String, inicio: Instant },
    Concluido { porta: String, aprovado: bool },
}
fn evento(t: Teste, ev: Ev) -> Teste {
    match (t, ev) {
        (Teste::Aguardando, Ev::Plug(p)) => Teste::Conectado { porta: p },
        (Teste::Conectado { porta }, Ev::Iniciar) => Teste::Testando { porta, inicio: Instant::now() },
        (Teste::Testando { porta, .. }, Ev::Resultado(ok)) => Teste::Concluido { porta, aprovado: ok },
        (t, _) => t,   // evento inválido nesse estado: ignora
    }
}`, steps: [
      { line: 1, vars: { estado: 'Aguardando' }, note: 'Sem porta: nesse estado ela não existe.' },
      { line: 9, vars: { evento: 'Plug("1-3")', estado: 'Conectado { porta: "1-3" }' }, note: 'A porta só passa a existir quando faz sentido.' },
      { line: 10, vars: { evento: 'Iniciar', estado: 'Testando { porta, inicio }' }, note: 'Só dá para iniciar a partir de Conectado.' },
      { line: 12, vars: { evento: 'Resultado(true) em Aguardando', estado: { v: 'Aguardando (ignorado)', s: 'dropped' } }, note: 'Um resultado sem teste em andamento não muda nada.' },
      { line: 11, vars: { evento: 'Resultado(true)', estado: 'Concluido { aprovado: true }' }, note: 'Estados inválidos não são representáveis.' }
    ] },
    ex: [
      { t: 'Builder simples', code: `#[derive(Debug)]
pub struct Config { limite_saude: u8, timeout: Duration, json: bool }

#[derive(Default)]
pub struct ConfigBuilder { limite_saude: Option<u8>, timeout: Option<Duration>, json: bool }

impl ConfigBuilder {
    pub fn limite_saude(mut self, v: u8) -> Self { self.limite_saude = Some(v); self }
    pub fn timeout(mut self, d: Duration) -> Self { self.timeout = Some(d); self }
    pub fn json(mut self, j: bool) -> Self { self.json = j; self }
    pub fn build(self) -> Config {
        Config { limite_saude: self.limite_saude.unwrap_or(80), timeout: self.timeout.unwrap_or(Duration::from_secs(2)), json: self.json }
    }
}

let cfg = ConfigBuilder::default().limite_saude(70).json(true).build();` }
    ],
    key: ['Builder para muitos campos opcionais.', 'Newtype para significado e invariantes.', 'Enum como máquina de estados: dados por estado, transições por match.', 'RAII e Strategy via traits.'],
    q: { q: 'Por que modelar estados com enum em vez de struct com campos Option?', o: ['Usa menos memória sempre', 'Cada estado carrega só os dados válidos nele e o match obriga tratar todos', 'Enums são mais rápidos de compilar'], a: 1, e: 'Estados inválidos ficam impossíveis de representar.' },
    links: [['Rust Design Patterns', 'https://rust-unofficial.github.io/patterns/'], ['Rust Book — Padrões de projeto OO', 'https://doc.rust-lang.org/book/ch18-03-oo-design-patterns.html']]
  },
  /* 5 — Typestate */
  {
    d: `**Typestate** leva a máquina de estados para o **sistema de tipos**: cada estado é um **tipo diferente**, e as operações só existem no tipo certo. Errar a ordem vira **erro de compilação**, não bug em runtime.

\`\`\`rust
struct Sessao<S> { porta: String, _estado: PhantomData<S> }
struct Desconectada; struct Conectada; struct Autenticada;

impl Sessao<Desconectada> { fn conectar(self) -> Sessao<Conectada> { … } }
impl Sessao<Conectada>    { fn autenticar(self, t: &str) -> Sessao<Autenticada> { … } }
impl Sessao<Autenticada>  { fn gravar_firmware(&self, img: &[u8]) { … } }
\`\`\`

\`gravar_firmware\` simplesmente **não existe** para uma sessão que não foi autenticada. Como os métodos consomem \`self\`, não dá nem para reusar o estado antigo. \`PhantomData\` marca o tipo sem ocupar memória.

Use quando a ordem das operações é crítica; para fluxos dinâmicos (dirigidos por eventos externos), o enum da lição anterior é mais prático.`,
    why: `Operações perigosas em hardware — gravar firmware, calibrar sensor, apagar EEPROM — têm pré-requisitos (conectado, autenticado, modo de manutenção). Com typestate, esquecer um passo nem compila: segurança de linha de produção garantida pelo compilador.`,
    viz: { type: 'sequence', title: 'Só o caminho válido compila', actors: ['Desconectada', 'Conectada', 'Autenticada'], steps: [
      { from: 0, to: 1, label: '.conectar()', note: 'Consome a sessão desconectada e devolve uma Conectada.' },
      { from: 1, to: 2, label: '.autenticar(token)' },
      { from: 2, to: 2, label: '.gravar_firmware(img) ✓', kind: 'res', note: 'Método disponível só em Sessao<Autenticada>.' },
      { from: 1, to: 1, label: '.gravar_firmware(img) ✗', kind: 'err', note: 'error[E0599]: no method named `gravar_firmware` found for `Sessao<Conectada>`' }
    ] },
    ex: [
      { t: 'Implementação completa', code: `use std::marker::PhantomData;

pub struct Desconectada;
pub struct Conectada;
pub struct Autenticada;

pub struct Sessao<S> { porta: String, _s: PhantomData<S> }

impl Sessao<Desconectada> {
    pub fn nova(porta: &str) -> Self { Sessao { porta: porta.into(), _s: PhantomData } }
    pub fn conectar(self) -> std::io::Result<Sessao<Conectada>> {
        abrir_porta(&self.porta)?;
        Ok(Sessao { porta: self.porta, _s: PhantomData })
    }
}
impl Sessao<Conectada> {
    pub fn autenticar(self, token: &str) -> Result<Sessao<Autenticada>, String> {
        if token_valido(token) { Ok(Sessao { porta: self.porta, _s: PhantomData }) } else { Err("token inválido".into()) }
    }
}
impl Sessao<Autenticada> {
    pub fn gravar_firmware(&self, img: &[u8]) -> std::io::Result<()> { enviar(&self.porta, img) }
}

let s = Sessao::nova("/dev/ttyUSB0").conectar()?.autenticar(&token)?;
s.gravar_firmware(&imagem)?;` }
    ],
    key: ['Cada estado é um tipo; operações só existem no tipo certo.', 'Métodos consomem `self` para impedir reuso do estado antigo.', '`PhantomData` marca o tipo sem custo.', 'Ideal para sequências críticas; enum para fluxos dinâmicos.'],
    q: { q: 'Qual a vantagem do typestate sobre checar o estado com if em runtime?', o: ['Nenhuma', 'Chamar uma operação no estado errado vira erro de compilação', 'Usa menos linhas'], a: 1, e: 'O bug nem chega a existir no binário.' },
    links: [['Rust Embedded Book — Typestate', 'https://docs.rust-embedded.org/book/static-guarantees/typestate-programming.html'], ['std::marker::PhantomData', 'https://doc.rust-lang.org/std/marker/struct.PhantomData.html']]
  },
  /* 6 — Workspaces */
  {
    d: `Um **cargo workspace** agrupa vários crates num repositório, com um \`Cargo.lock\` e um \`target/\` compartilhados:

\`\`\`toml
# Cargo.toml (raiz)
[workspace]
members = ["core", "cli", "grpc", "adapters/sysfs"]
resolver = "2"
\`\`\`

Vantagens:
- **Fronteiras reais**: o crate \`core\` literalmente não consegue importar \`tonic\` se não estiver nas dependências dele — a arquitetura é verificada pelo compilador.
- Compilação incremental mais eficiente e paralelismo entre crates.
- \`[workspace.dependencies]\` centraliza versões; cada crate usa \`tokio.workspace = true\`.

Comandos: \`cargo build -p cli\`, \`cargo test --workspace\`.`,
    why: `É o desafio do mês: core, cli e grpc separados. A separação em crates transforma a regra "o core não faz I/O" de combinado em **garantia**: se alguém adicionar \`std::fs\` em regras… bem, std ainda está lá, mas \`tonic\`, \`clap\` e \`udev\` não estarão.`,
    viz: { type: 'tree', title: 'Workspace do devdiag', root: { name: 'devdiag', open: true, children: [
      { name: 'Cargo.toml', content: '[workspace]\nmembers = ["core", "cli", "grpc", "adapters/sysfs"]\nresolver = "2"\n\n[workspace.dependencies]\ntokio = { version = "1", features = ["full"] }\nserde = { version = "1", features = ["derive"] }\nthiserror = "2"' },
      { name: 'core', open: true, children: [{ name: 'Cargo.toml', content: '[package]\nname = "devdiag-core"\n\n[dependencies]\nserde.workspace = true\nthiserror.workspace = true\n# sem tokio, tonic, clap, udev' }, { name: 'src/lib.rs', content: 'pub trait LeitorDispositivos { … }\npub fn diagnosticar(…) -> Vec<Achado> { … }' }] },
      { name: 'adapters', children: [{ name: 'sysfs', children: [{ name: 'Cargo.toml', content: '[dependencies]\ndevdiag-core = { path = "../../core" }\nudev = { version = "0.9", optional = true }' }] }] },
      { name: 'cli', children: [{ name: 'Cargo.toml', content: '[dependencies]\ndevdiag-core = { path = "../core" }\ndevdiag-sysfs = { path = "../adapters/sysfs" }\nclap = { version = "4", features = ["derive"] }\nanyhow = "1"' }] },
      { name: 'grpc', children: [{ name: 'Cargo.toml', content: '[dependencies]\ndevdiag-core = { path = "../core" }\ndevdiag-sysfs = { path = "../adapters/sysfs" }\ntonic = "0.12"\ntokio.workspace = true' }, { name: 'proto/devdiag.proto', content: 'syntax = "proto3";\npackage devdiag.v1;\n…' }] }
    ] } },
    ex: [
      { t: 'Comandos do dia a dia', lang: 'bash', code: `cargo build --workspace          # tudo
cargo run -p devdiag-cli -- tudo # um binário específico
cargo test -p devdiag-core       # testes só do core (rápidos, sem hardware)
cargo tree -p devdiag-core       # prova: nenhuma dependência de tonic/clap no core` }
    ],
    key: ['Workspace = vários crates, um Cargo.lock e um target/.', 'Fronteiras de crate = arquitetura verificada pelo compilador.', '`[workspace.dependencies]` centraliza versões.', '`-p nome` seleciona o crate.'],
    q: { q: 'Qual a vantagem principal de separar o core num crate próprio?', o: ['Compila mais devagar', 'O compilador impede que o core dependa de crates que não estão nas dependências dele', 'Permite usar outra linguagem'], a: 1, e: 'Fronteiras de crate tornam regras de arquitetura verificáveis.' },
    links: [['Rust Book — Cargo workspaces', 'https://doc.rust-lang.org/book/ch14-03-cargo-workspaces.html'], ['Cargo — Workspaces', 'https://doc.rust-lang.org/cargo/reference/workspaces.html']]
  },
  /* 7 — API pública de crate */
  {
    d: `Quando outro código (outro crate do workspace, outro time) usa o seu, a **API pública** vira um contrato. Boas práticas (Rust API Guidelines):

- **Nomes** seguem convenções: \`new\`, \`with_*\`, \`try_*\` (pode falhar), \`into_*\`/\`as_*\`/\`to_*\` (conversões com custos diferentes), \`is_*\`/\`has_*\`.
- Tipos implementam as traits esperadas: \`Debug\`, \`Clone\`, \`PartialEq\`, \`Default\`, \`Display\` para erros, \`Send + Sync\` quando possível.
- **Erros** com tipo próprio (enum) e \`std::error::Error\`.
- Aceite **entradas flexíveis** (\`impl AsRef<Path>\`, \`impl Into<String>\`), devolva **tipos concretos**.
- \`#[non_exhaustive]\` em enums/structs públicos que podem crescer — permite adicionar variantes sem quebrar quem usa.
- **Documente** com \`///\` e exemplos (que viram doctests).
- **SemVer**: mudança incompatível → versão major.`,
    why: `O \`devdiag-core\` vai ser usado pela CLI, pelo serviço gRPC e talvez por ferramentas de outros colegas. Uma API bem desenhada agora evita refatorações em cascata depois — e é exatamente o que se avalia num code review de biblioteca.`,
    viz: { type: 'tabs', title: 'API difícil × API boa', tabs: [
      { label: 'Difícil', code: `pub fn diag(p: String, t: u64, j: bool, l: u8, v: bool) -> Result<Vec<(String, u8, String)>, String>`, note: 'Parâmetros posicionais sem nome, tupla anônima no retorno, erro como String.' },
      { label: 'Boa', code: `/// Diagnostica todos os dispositivos encontrados em \`raiz\`.
///
/// # Exemplo
/// \`\`\`
/// let achados = devdiag_core::diagnosticar("/sys", &Limites::default())?;
/// \`\`\`
pub fn diagnosticar(raiz: impl AsRef<Path>, limites: &Limites) -> Result<Vec<Achado>, DiagErro>

#[derive(Debug, Clone, PartialEq)]
#[non_exhaustive]
pub enum Severidade { Ok, Alerta, Falha }`, note: 'Tipos nomeados, entrada flexível, erro tipado, documentação com exemplo, espaço para crescer.' }
    ] },
    ex: [
      { t: 'Doc com exemplo testável', code: `/// Calcula a saúde da bateria (energia atual máxima / de fábrica), em %.
///
/// Retorna \`None\` se o valor de fábrica for zero.
///
/// \`\`\`
/// use devdiag_core::saude_pct;
/// assert_eq!(saude_pct(45.0, 50.0), Some(90.0));
/// assert_eq!(saude_pct(10.0, 0.0), None);
/// \`\`\`
pub fn saude_pct(full: f64, design: f64) -> Option<f64> {
    (design > 0.0).then(|| full / design * 100.0)
}` , n: '`cargo test` executa os exemplos da documentação: a doc nunca fica desatualizada.' }
    ],
    key: ['API pública é contrato: siga as convenções de nome.', 'Implemente traits comuns; erros com tipo próprio.', 'Entradas flexíveis (`impl AsRef`), saídas concretas.', '`#[non_exhaustive]`, docs com exemplos (doctests), SemVer.'],
    q: { q: 'Para que serve `#[non_exhaustive]` num enum público?', o: ['Deixa o enum mais rápido', 'Permite adicionar variantes no futuro sem quebrar quem usa (força um braço _ no match)', 'Esconde o enum'], a: 1, e: 'Quem usa precisa tratar o caso genérico, então novas variantes não quebram a compilação dele.' },
    links: [['Rust API Guidelines', 'https://rust-lang.github.io/api-guidelines/'], ['rustdoc — Documentation tests', 'https://doc.rust-lang.org/rustdoc/write-documentation/documentation-tests.html']]
  },
  /* 8 — Refatorar */
  {
    d: `**Refatorar** é mudar a estrutura do código **sem mudar o comportamento**. Para fazer com segurança:

1. **Rede de proteção** antes de mexer: testes do comportamento atual (ou snapshots da saída: \`devdiag tudo --json\` com fixtures, comparado antes/depois).
2. **Passos pequenos**, compilando e testando entre cada um. Em Rust, o compilador é seu maior aliado: mude um tipo e siga os erros.
3. **Um tipo de mudança por commit**: renomear, extrair função, mover módulo — separados de mudanças de comportamento.
4. Use as ferramentas: *rename* e *extract function* do rust-analyzer fazem a parte mecânica sem erro.

Refatorações comuns: extrair função/módulo, introduzir trait, substituir \`bool\` por enum, trocar \`String\` por newtype, quebrar função gigante, remover duplicação.`,
    why: `O desafio do mês é uma grande refatoração (para workspace). Sem rede de proteção, é fácil mudar o resultado de um diagnóstico sem perceber. Com snapshot dos relatórios nas fixtures, qualquer diferença aparece na hora.`,
    viz: { type: 'terminal', title: 'Refatorando com rede de proteção', host: 'voce@lab', cmds: [
      { cmd: 'for f in fixtures/*/; do devdiag tudo --json --sysfs-root $f > snapshots/$(basename $f).json; done', out: '', note: 'antes: fotografa a saída de todas as fixtures' },
      { cmd: 'git switch -c refactor/workspace', out: "Switched to a new branch 'refactor/workspace'" },
      { cmd: 'cargo build --workspace 2>&1 | grep -c "^error"', out: '17', note: 'moveu os tipos para o core: siga os erros do compilador' },
      { cmd: 'cargo build --workspace 2>&1 | grep -c "^error"', out: '0', note: '…depois de corrigir um a um' },
      { cmd: 'for f in fixtures/*/; do diff <(devdiag tudo --json --sysfs-root $f) snapshots/$(basename $f).json && echo "$f igual"; done', out: 'fixtures/dell-xps/ igual\nfixtures/thinkpad-t14/ igual\nfixtures/bateria-gasta/ igual', note: 'comportamento preservado ✓' }
    ] },
    ex: [
      { t: 'Snapshot test com insta', code: `// Cargo.toml (dev-dependencies): insta = { version = "1", features = ["json"] }
#[test]
fn relatorio_thinkpad_nao_muda() {
    let leitor = Sysfs::new("fixtures/thinkpad-t14");
    let achados = devdiag_core::diagnosticar(&leitor, &Limites::default());
    insta::assert_json_snapshot!(achados);   // compara com o snapshot salvo
}` , n: 'Na primeira execução o insta grava o snapshot; nas próximas, acusa qualquer diferença.' }
    ],
    key: ['Refatorar = mudar estrutura, não comportamento.', 'Primeiro a rede de proteção (testes/snapshots).', 'Passos pequenos; siga os erros do compilador.', 'Commits de refactor separados de mudanças de comportamento.'],
    q: { q: 'Qual o primeiro passo antes de uma refatoração grande?', o: ['Apagar o código antigo', 'Criar uma rede de proteção (testes/snapshots) do comportamento atual', 'Atualizar todas as dependências'], a: 1, e: 'Sem ela, você não sabe se o comportamento mudou.' },
    links: [['Refactoring.com', 'https://refactoring.com/'], ['insta — snapshot testing', 'https://insta.rs/']]
  },
  /* 9 — ADRs */
  {
    d: `Um **ADR** (*Architecture Decision Record*) é um documento curto registrando **uma decisão** de arquitetura: o contexto, a decisão e as consequências. Fica no repositório (\`docs/adr/0003-core-sem-io.md\`), numerado e imutável — se a decisão mudar, cria-se outro ADR que substitui o anterior.

Estrutura clássica (Michael Nygard):
- **Título** — "Usar tokio como runtime async".
- **Status** — proposto, aceito, substituído por 0007...
- **Contexto** — o problema e as forças em jogo (requisitos, restrições).
- **Decisão** — o que foi decidido, em voz ativa.
- **Consequências** — o que fica melhor, o que fica pior, o que passa a ser necessário.

O valor está no **porquê**: daqui a um ano ninguém lembra por que o core não usa tokio; o ADR lembra.`,
    why: `É o extra do mês: 2 ADRs justificando a reorganização. Escrever ADRs treina a parte mais sênior do trabalho — explicar trade-offs por escrito — e é uma ótima peça de portfólio para mostrar maturidade técnica.`,
    viz: { type: 'layers', title: 'Anatomia de um ADR', intro: 'Clique em cada seção.', layers: [
      { name: '0003 — Core sem I/O', tag: 'título', c: '#5ef0ff', desc: 'Curto, nomeando a decisão. Numerado em sequência.' },
      { name: 'Status: Aceito', tag: 'status', c: '#6dffb0', desc: 'Proposto → Aceito. Se mudar no futuro: "Substituído por 0009".' },
      { name: 'Contexto', tag: 'por que decidir', c: '#ffc46b', desc: 'Regras de diagnóstico misturadas com leitura de sysfs; impossível testar sem hardware; CLI e gRPC duplicavam lógica.' },
      { name: 'Decisão', tag: 'o que', c: '#9d7bff', desc: 'O crate devdiag-core contém só regras e tipos; leitura via trait LeitorDispositivos; adapters em crates separados.' },
      { name: 'Consequências', tag: 'trade-offs', c: '#ff6fb5', desc: '+ testes rápidos sem hardware; + CLI e gRPC compartilham regras. − mais crates para manter; − uma indireção (trait) a mais.' }
    ] },
    ex: [
      { t: 'docs/adr/0003-core-sem-io.md', lang: 'text', code: `# 0003 — Core de diagnóstico sem I/O

Status: Aceito (2027-09-14)

## Contexto
As regras de avaliação (saúde de bateria, USB sem driver) estavam misturadas
com leituras de /sys. Isso impedia testes sem hardware e duplicava lógica
entre a CLI e o serviço gRPC.

## Decisão
Criar o crate devdiag-core contendo apenas tipos e regras. Toda leitura passa
pela trait LeitorDispositivos, implementada nos adapters devdiag-sysfs
(real) e em fixtures (testes). CLI e gRPC dependem do core, nunca o contrário.

## Consequências
+ Regras testáveis em milissegundos, sem hardware.
+ CLI e gRPC compartilham exatamente a mesma avaliação.
- Mais crates e uma trait a manter.
- Novos tipos de dispositivo exigem mudar a trait (método novo).` }
    ],
    key: ['ADR = uma decisão: contexto, decisão, consequências.', 'Numerado, no repositório, imutável (substitui-se com outro).', 'O valor é o porquê e os trade-offs.', 'Ótima peça de portfólio.'],
    q: { q: 'Uma decisão registrada num ADR mudou. O que fazer?', o: ['Editar o ADR antigo apagando o conteúdo', 'Criar um novo ADR que substitui o anterior e atualizar o status do antigo', 'Apagar o ADR'], a: 1, e: 'O histórico das decisões (e do porquê) é preservado.' },
    links: [['Michael Nygard — Documenting Architecture Decisions', 'https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions'], ['adr.github.io', 'https://adr.github.io/']]
  }
];
