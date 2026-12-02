/* Fase 05 — Rust para diagnóstico de hardware (devdiag) */
(window.CareerLessons = window.CareerLessons || { data: {} }).data['rust-hw'] = [
  /* 0 — Ler sysfs */
  {
    d: `Ler o sysfs em Rust é ler arquivos de texto, com alguns cuidados:

- **\`fs::read_to_string\`** para atributos (são pequenos). Sempre **\`trim()\`** — vêm com \`\\n\`.
- **\`fs::read_dir\`** para listar dispositivos; trate cada entrada com \`flatten()\` (entradas podem falhar individualmente).
- **\`fs::read_link\`** para seguir symlinks (\`driver\`, \`device\`, \`subsystem\`).
- Atributos podem **não existir** (depende do hardware/driver) ou **falhar na leitura** (EIO, EACCES, ENODATA). Modele isso com \`Option\`/\`Result\`, nunca com \`unwrap\`.
- Cada leitura pode acordar o hardware; não releia em loop apertado sem necessidade.

Encapsule tudo num pequeno módulo \`sysfs\` com funções como \`ler_str\`, \`ler_num::<T>\` e \`listar\` — o resto do código não precisa saber de caminhos.`,
    why: `Este é o coração do devdiag. Um helper genérico bem feito para "ler e converter atributo" elimina 80% do código repetido e concentra o tratamento de erro num lugar só — exatamente onde o review vai olhar.`,
    viz: { type: 'codestep', title: 'Lendo um atributo com segurança', stateTitle: 'Resultado de cada passo', code: `fn ler_num<T: FromStr>(dir: &Path, attr: &str) -> Result<Option<T>, Erro> {
    let caminho = dir.join(attr);
    let texto = match fs::read_to_string(&caminho) {
        Ok(t) => t,
        Err(e) if e.kind() == NotFound => return Ok(None),
        Err(e) => return Err(Erro::io(caminho, e)),
    };
    texto.trim().parse().map(Some).map_err(|_| Erro::invalido(caminho, texto))
}`, steps: [
      { line: 1, vars: { caminho: '/sys/class/power_supply/BAT0/cycle_count' }, note: 'Monta o caminho completo (útil para mensagens de erro).' },
      { line: 3, vars: { texto: '"312\\n"' }, note: 'Leu com sucesso.' },
      { line: 4, vars: { cenário: 'arquivo não existe', retorno: 'Ok(None)' }, note: 'Atributo opcional ausente não é erro: é "não suportado por este hardware".' },
      { line: 5, vars: { cenário: 'EACCES / EIO', retorno: { v: 'Err(Erro::Io{caminho,..})', s: 'err' } }, note: 'Erro real, com o caminho junto.' },
      { line: 7, vars: { 'trim()': '"312"', retorno: 'Ok(Some(312))' }, note: 'trim + parse genérico: funciona para u32, i64, f32...' }
    ] },
    ex: [
      { t: 'Módulo sysfs do devdiag', code: `// src/sysfs.rs
use std::{fs, io, path::{Path, PathBuf}, str::FromStr};

#[derive(Debug, thiserror::Error)]
pub enum Erro {
    #[error("erro lendo {0}: {1}")]
    Io(PathBuf, #[source] io::Error),
    #[error("valor inválido em {0}: {1:?}")]
    Invalido(PathBuf, String),
}

pub fn ler_str(dir: &Path, attr: &str) -> Result<Option<String>, Erro> {
    let p = dir.join(attr);
    match fs::read_to_string(&p) {
        Ok(s) => Ok(Some(s.trim().to_string())),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(Erro::Io(p, e)),
    }
}

pub fn ler_num<T: FromStr>(dir: &Path, attr: &str) -> Result<Option<T>, Erro> {
    match ler_str(dir, attr)? {
        None => Ok(None),
        Some(s) => s.parse().map(Some).map_err(|_| Erro::Invalido(dir.join(attr), s)),
    }
}

pub fn listar(classe: &str) -> io::Result<Vec<PathBuf>> {
    let mut v: Vec<PathBuf> = fs::read_dir(Path::new("/sys/class").join(classe))?
        .flatten().map(|e| e.path()).collect();
    v.sort();                       // ordem estável nos relatórios
    Ok(v)
}` }
    ],
    key: ['`read_to_string` + `trim()` + `parse()`.', 'Ausente → `Ok(None)`; falha real → `Err` com caminho.', 'Centralize leitura num módulo `sysfs`.', 'Ordene listagens para relatórios estáveis.'],
    q: { q: 'Como tratar um atributo opcional que não existe em certa bateria?', o: ['unwrap(), não deveria acontecer', 'Retornar Ok(None): ausência é "não suportado", não erro', 'Encerrar o programa'], a: 1, e: 'Hardware varia; ausência de atributo opcional é esperada e deve virar None.' },
    links: [['std::fs', 'https://doc.rust-lang.org/std/fs/index.html'], ['Kernel — sysfs rules', 'https://docs.kernel.org/admin-guide/sysfs-rules.html']]
  },
  /* 1 — Modelagem */
  {
    d: `Modelar bem é deixar **estados inválidos impossíveis de representar**:

- **structs** para dados que andam juntos: \`Bateria { nome, capacidade, saude, ciclos }\`.
- **enums** para alternativas: \`StatusCarga::{Carregando, Descarregando, Cheia, Desconhecido(String)}\` — em vez de comparar strings pelo código.
- **enums com dados** para resultados: \`Resultado::Falha { motivo: String }\`.
- **newtypes** para unidades: \`struct Celsius(f32)\`, \`struct Percentual(u8)\` — o compilador impede somar miligraus com Celsius.
- \`Option<T>\` para campos que podem não existir.

Converta strings do sysfs para esses tipos **na borda** (ao ler), e o resto do programa trabalha só com tipos fortes.`,
    why: `"Discharging" vs "Not charging" vs "Unknown" espalhados como strings viram bugs sutis. Com enum, o \`match\` obriga você a tratar todos os casos — e se um driver novo inventar um status, cai em \`Desconhecido\` sem quebrar.`,
    viz: { type: 'tabs', title: 'String solta × tipo forte', tabs: [
      { label: 'Frágil', code: `struct Bateria { status: String, capacidade: String, temp: f32 }
if b.status == "Discharing" { ... }   // erro de digitação: nunca entra
let total = b.temp + leitura_mili;     // °C + m°C, compila e está errado`, note: 'Strings e números soltos: o compilador não ajuda.' },
      { label: 'Forte', code: `enum StatusCarga { Carregando, Descarregando, Cheia, NaoCarregando, Desconhecido(String) }
struct Percentual(u8);
struct Celsius(f32);
struct Bateria { status: StatusCarga, capacidade: Option<Percentual>, temp: Option<Celsius> }`, note: 'Erros de digitação e unidades viram erros de compilação.' },
      { label: 'Convertendo na borda', code: `impl From<&str> for StatusCarga {
    fn from(s: &str) -> Self {
        match s {
            "Charging" => Self::Carregando,
            "Discharging" => Self::Descarregando,
            "Full" => Self::Cheia,
            "Not charging" => Self::NaoCarregando,
            outro => Self::Desconhecido(outro.to_string()),
        }
    }
}` }
    ] },
    ex: [
      { t: 'Resultado de diagnóstico expressivo', code: `#[derive(Debug, Clone, PartialEq)]
pub enum Severidade { Ok, Alerta, Falha }

#[derive(Debug, Clone)]
pub struct Achado { pub dispositivo: String, pub severidade: Severidade, pub mensagem: String }

pub fn avaliar(b: &Bateria) -> Vec<Achado> {
    let mut v = Vec::new();
    if let Some(s) = b.saude_pct {
        let sev = if s < 60.0 { Severidade::Falha } else if s < 80.0 { Severidade::Alerta } else { Severidade::Ok };
        v.push(Achado { dispositivo: b.nome.clone(), severidade: sev, mensagem: format!("saúde {s:.0}%") });
    }
    if matches!(b.status, StatusCarga::NaoCarregando) && b.capacidade.is_some_and(|c| c.0 < 95) {
        v.push(Achado { dispositivo: b.nome.clone(), severidade: Severidade::Alerta,
            mensagem: "conectado ao carregador mas não está carregando".into() });
    }
    v
}` }
    ],
    key: ['Estados inválidos não devem compilar.', 'Enum para alternativas; `Desconhecido(String)` para o inesperado.', 'Newtypes para unidades.', 'Converta strings em tipos na borda.'],
    q: { q: 'Por que usar `struct Celsius(f32)` em vez de `f32`?', o: ['É mais rápido', 'O compilador impede misturar unidades (ex.: somar com miligraus)', 'f32 não guarda negativos'], a: 1, e: 'Newtypes dão significado ao número e custo zero em runtime.' },
    links: [['Rust Book — Enums', 'https://doc.rust-lang.org/book/ch06-01-defining-an-enum.html'], ['Rust Design Patterns — Newtype', 'https://rust-unofficial.github.io/patterns/patterns/behavioural/newtype.html']]
  },
  /* 2 — clap */
  {
    d: `**clap** é a crate padrão para CLIs em Rust. Com o recurso \`derive\`, você descreve a CLI como structs/enums e ganha parse, validação, \`--help\` e mensagens de erro:

- \`#[derive(Parser)]\` na struct principal.
- \`#[command(subcommand)]\` + enum com \`#[derive(Subcommand)]\` para subcomandos (\`devdiag bateria\`, \`devdiag usb\`).
- \`#[arg(long, short)]\` para flags; \`default_value\`, \`value_enum\` para opções fechadas.
- Comentários \`///\` viram o texto do \`--help\`.

Boas práticas: verbos/substantivos curtos, \`--json\` para saída de máquina, \`-v\` para verbosidade, \`--sysfs-root\` para testes.`,
    why: `O devdiag vai ser usado por você, por colegas e talvez por técnicos de bancada. Uma CLI com \`--help\` claro e erros amigáveis é a diferença entre "ferramenta interna útil" e "script que só o autor entende".`,
    viz: { type: 'terminal', title: 'A CLI do devdiag', host: 'voce@lab', cmds: [
      { cmd: 'devdiag --help', out: 'Diagnóstico de hardware via sysfs\n\nUsage: devdiag [OPTIONS] <COMMAND>\n\nCommands:\n  bateria  Diagnostica baterias\n  usb      Lista e verifica dispositivos USB\n  tudo     Roda todos os diagnósticos\n  help     Print this message or the help of the given subcommand(s)\n\nOptions:\n      --json                   Saída em JSON\n      --sysfs-root <DIR>       Raiz do sysfs [default: /sys]\n  -v, --verbose...             Mais detalhes (repita: -vv)\n  -h, --help                   Print help' },
      { cmd: 'devdiag bateria', out: 'BAT0  Descarregando  87%  saúde 79%  312 ciclos   ⚠ alerta: saúde abaixo de 80%' },
      { cmd: 'devdiag bateria --limite-saude abc', out: "error: invalid value 'abc' for '--limite-saude <PCT>': invalid digit found in string\n\nFor more information, try '--help'.", note: 'validação de graça' },
      { cmd: 'devdiag usb --json', out: '[{"porta":"1-2","id":"046d:c52b","produto":"USB Receiver","velocidade_mbps":12,"driver":"usbhid"}]' }
    ] },
    ex: [
      { t: 'Definição com derive', code: `use clap::{Parser, Subcommand};
use std::path::PathBuf;

/// Diagnóstico de hardware via sysfs
#[derive(Parser)]
#[command(version)]
struct Cli {
    /// Saída em JSON
    #[arg(long, global = true)]
    json: bool,
    /// Raiz do sysfs (use uma pasta de exemplo para testar sem hardware)
    #[arg(long, default_value = "/sys", global = true)]
    sysfs_root: PathBuf,
    /// Mais detalhes (repita: -vv)
    #[arg(short, long, action = clap::ArgAction::Count, global = true)]
    verbose: u8,
    #[command(subcommand)]
    comando: Comando,
}

#[derive(Subcommand)]
enum Comando {
    /// Diagnostica baterias
    Bateria {
        /// Saúde mínima aceitável (%)
        #[arg(long, default_value_t = 80)]
        limite_saude: u8,
    },
    /// Lista e verifica dispositivos USB
    Usb,
    /// Roda todos os diagnósticos
    Tudo,
}

fn main() -> anyhow::Result<()> {
    let cli = Cli::parse();
    match cli.comando {
        Comando::Bateria { limite_saude } => bateria::rodar(&cli.sysfs_root, limite_saude, cli.json),
        Comando::Usb => usb::rodar(&cli.sysfs_root, cli.json),
        Comando::Tudo => tudo::rodar(&cli.sysfs_root, cli.json),
    }
}` },
      { t: 'Cargo.toml', lang: 'toml', code: `[dependencies]
clap = { version = "4", features = ["derive"] }` }
    ],
    key: ['`#[derive(Parser)]` + `#[derive(Subcommand)]`.', 'Comentários `///` viram o `--help`.', '`global = true` para flags que valem em todos os subcomandos.', 'Validação e mensagens de erro vêm de graça.'],
    q: { q: 'De onde vem o texto "Diagnostica baterias" no --help?', o: ['De um arquivo help.txt', 'Do comentário /// acima da variante do enum', 'É gerado por IA'], a: 1, e: 'O clap usa os doc comments como descrição.' },
    links: [['clap — tutorial derive', 'https://docs.rs/clap/latest/clap/_derive/_tutorial/index.html'], ['Command Line Apps in Rust', 'https://rust-cli.github.io/book/']]
  },
  /* 3 — serde */
  {
    d: `**serde** é o framework de serialização do Rust: \`#[derive(Serialize, Deserialize)]\` e pronto, a struct vira JSON, TOML, YAML... (com crates como \`serde_json\`, \`toml\`).

Atributos úteis:
- \`#[serde(rename_all = "snake_case")]\` — padroniza nomes.
- \`#[serde(skip_serializing_if = "Option::is_none")]\` — omite campos vazios.
- \`#[serde(rename = "id")]\`, \`#[serde(default)]\`, \`#[serde(tag = "tipo")]\` para enums.

Para **saída humana**, implemente \`Display\` ou use uma crate de tabela (\`comfy-table\`, \`tabled\`). Padrão: o mesmo dado, duas apresentações escolhidas por \`--json\`.`,
    why: `Saída JSON transforma o devdiag em peça de automação: outro sistema da equipe, um script de linha de produção ou o painel da fase 12 consomem o relatório sem parse de texto. E a saída em tabela continua amigável para humanos.`,
    viz: { type: 'tabs', title: 'Um relatório, duas saídas', tabs: [
      { label: 'Struct', code: `#[derive(Serialize)]
#[serde(rename_all = "snake_case")]
struct LinhaUsb {
    porta: String,
    id: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    produto: Option<String>,
    velocidade_mbps: u32,
    driver: Option<String>,
}` },
      { label: 'Tabela', lang: 'text', code: `PORTA  ID         PRODUTO        VELOC.   DRIVER
1-2    046d:c52b  USB Receiver   12 Mb/s  usbhid
1-3    0403:6001  FT232R UART    12 Mb/s  ftdi_sio
2-1    0bda:8153  USB 10/100/1000 5 Gb/s  r8152`, note: 'Para humanos.' },
      { label: 'JSON', lang: 'text', code: `[
  {"porta":"1-2","id":"046d:c52b","produto":"USB Receiver","velocidade_mbps":12,"driver":"usbhid"},
  {"porta":"1-3","id":"0403:6001","produto":"FT232R UART","velocidade_mbps":12,"driver":"ftdi_sio"}
]`, note: 'Para máquinas: estável, tipado, fácil de consumir.' }
    ] },
    ex: [
      { t: 'Escolhendo a saída', code: `use serde::Serialize;

fn imprimir<T: Serialize + std::fmt::Display>(itens: &[T], json: bool) -> anyhow::Result<()> {
    if json {
        println!("{}", serde_json::to_string_pretty(itens)?);
    } else {
        for i in itens { println!("{i}"); }
    }
    Ok(())
}` },
      { t: 'Cargo.toml', lang: 'toml', code: `[dependencies]
serde = { version = "1", features = ["derive"] }
serde_json = "1"` }
    ],
    key: ['`#[derive(Serialize, Deserialize)]` + crate do formato.', 'Atributos `rename_all`, `skip_serializing_if`, `default`.', 'Mesma struct → tabela (Display) ou JSON (`--json`).', 'JSON torna a ferramenta automatizável.'],
    q: { q: 'Qual atributo omite um campo Option vazio no JSON?', o: ['#[serde(skip_serializing_if = "Option::is_none")]', '#[serde(hidden)]', '#[derive(Skip)]'], a: 0, e: 'Sem ele, o campo sairia como `null`.' },
    links: [['serde.rs', 'https://serde.rs/'], ['serde — atributos de campo', 'https://serde.rs/field-attrs.html']]
  },
  /* 4 — Erros com contexto */
  {
    d: `Num diagnóstico, **erros são dados**: um dispositivo inacessível é um achado do relatório, não motivo para o programa morrer.

Estratégia em camadas:
1. **Leitura** (módulo sysfs): \`Result\` com caminho e causa.
2. **Diagnóstico**: transforma erros esperados em \`Achado\` (\`Severidade::Falha\`, "permissão negada em ..."), e continua com os outros dispositivos.
3. **Aplicação**: só erros que impedem tudo (ex.: \`/sys\` inexistente) sobem até o \`main\` com \`anyhow\` e contexto.

Distinguir **ausente** (dispositivo não existe), **inacessível** (permissão), **inválido** (valor estranho do driver) e **falhou** (EIO) gera mensagens acionáveis.`,
    why: `Se uma bateria der EIO, o técnico ainda precisa do resultado do USB e do disco. Um \`?\` no lugar errado faz a ferramenta inteira abortar no primeiro problema — justamente quando ela é mais necessária.`,
    viz: { type: 'sequence', title: 'Um erro que vira achado', actors: ['tudo::rodar', 'bateria', 'usb', 'relatório'], steps: [
      { from: 0, to: 1, label: 'avaliar baterias' },
      { from: 1, to: 1, label: 'ler BAT0/capacity → EIO', kind: 'err', note: 'O driver falhou ao ler o fuel gauge.' },
      { from: 1, to: 0, label: 'Achado::Falha("EIO em capacity")', kind: 'res', note: 'Erro convertido em resultado; nada aborta.' },
      { from: 0, to: 2, label: 'avaliar USB', note: 'O diagnóstico continua.' },
      { from: 2, to: 0, label: '3 achados Ok', kind: 'res' },
      { from: 0, to: 3, label: 'imprime tudo + código de saída 2', note: 'Relatório completo; o código de saída sinaliza falha.' }
    ] },
    ex: [
      { t: 'Coletando erros como achados', code: `fn diagnosticar_baterias(raiz: &Path) -> Vec<Achado> {
    let dirs = match sysfs::listar_em(raiz, "power_supply") {
        Ok(d) => d,
        Err(e) => return vec![Achado::falha("power_supply", format!("não foi possível listar: {e}"))],
    };
    dirs.iter()
        .filter(|d| sysfs::ler_str(d, "type").ok().flatten().as_deref() == Some("Battery"))
        .flat_map(|d| match ler_bateria(d) {
            Ok(b) => avaliar(&b),
            Err(e) => vec![Achado::falha(&nome(d), e.to_string())],   // erro vira achado
        })
        .collect()
}` }
    ],
    key: ['Erros esperados viram achados; o diagnóstico continua.', 'Só erros fatais sobem até o main.', 'Distinga ausente / inacessível / inválido / falhou.', 'Mensagem boa = o quê + onde + o que fazer.'],
    q: { q: 'Uma bateria retorna EIO. O que o devdiag deve fazer?', o: ['Abortar com panic', 'Registrar uma falha para aquela bateria e seguir com os outros diagnósticos', 'Ignorar silenciosamente'], a: 1, e: 'O relatório precisa ser completo; a falha é informação útil.' },
    links: [['Rust Book — Erros', 'https://doc.rust-lang.org/book/ch09-00-error-handling.html'], ['anyhow — Context', 'https://docs.rs/anyhow/latest/anyhow/trait.Context.html']]
  },
  /* 5 — tracing */
  {
    d: `**tracing** é a crate de logs estruturados do ecossistema (usada por tokio, tonic e cia.):

- Macros \`trace!\`, \`debug!\`, \`info!\`, \`warn!\`, \`error!\` com **campos**: \`info!(dispositivo = %nome, capacidade, "bateria lida")\`.
- **Spans** marcam um trecho com contexto: tudo logado dentro de \`span!("bateria", nome = %n)\` herda o nome. \`#[instrument]\` cria um span por função automaticamente.
- **Subscriber** decide para onde vai: \`tracing_subscriber::fmt()\` no terminal, filtrado pela variável **RUST_LOG** (\`RUST_LOG=devdiag=debug\`).

Logs vão para **stderr**; o relatório vai para **stdout** — assim \`devdiag --json > saida.json\` não mistura os dois.`,
    why: `Quando o devdiag der resultado estranho na máquina de alguém, \`RUST_LOG=debug devdiag tudo\` deve mostrar o que foi lido e de onde. Logs estruturados também permitem, mais tarde, medir quanto tempo cada leitura leva (fase 11).`,
    viz: { type: 'terminal', title: 'Níveis de log com RUST_LOG', host: 'voce@lab', cmds: [
      { cmd: 'devdiag bateria', out: 'BAT0  Descarregando  87%  saúde 79%', note: 'sem RUST_LOG: só o relatório' },
      { cmd: 'RUST_LOG=devdiag=debug devdiag bateria', out: '2026-12-02T10:14:02Z DEBUG bateria{nome=BAT0}: devdiag::sysfs: lendo caminho=/sys/class/power_supply/BAT0/uevent\n2026-12-02T10:14:02Z DEBUG bateria{nome=BAT0}: devdiag::bateria: saude_pct=79.2 ciclos=312\nBAT0  Descarregando  87%  saúde 79%' },
      { cmd: 'RUST_LOG=warn devdiag tudo 2> erros.log', out: 'BAT0  Descarregando  87%  saúde 79%\n1-2   046d:c52b  USB Receiver  ok', note: 'stderr separado do relatório' },
      { cmd: 'cat erros.log', out: '2026-12-02T10:15:10Z  WARN usb{porta=1-4}: devdiag::usb: atributo ausente attr="product"' }
    ] },
    ex: [
      { t: 'Configurando e usando', code: `use tracing::{debug, info, instrument, warn};

fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(tracing_subscriber::EnvFilter::from_default_env())
        .with_writer(std::io::stderr)          // logs no stderr
        .init();
    info!("devdiag iniciado");
}

#[instrument(skip(dir), fields(nome = %nome))]
fn ler_bateria(dir: &std::path::Path, nome: &str) -> Option<u8> {
    let cap = sysfs::ler_num::<u8>(dir, "capacity").ok().flatten();
    match cap {
        Some(c) => debug!(capacidade = c, "lida"),
        None => warn!("capacity ausente"),
    }
    cap
}` },
      { t: 'Cargo.toml', lang: 'toml', code: `[dependencies]
tracing = "0.1"
tracing-subscriber = { version = "0.3", features = ["env-filter"] }` }
    ],
    key: ['Logs com campos: `info!(campo = valor, "msg")`.', 'Spans/`#[instrument]` dão contexto automático.', 'Filtre com RUST_LOG.', 'Logs em stderr, relatório em stdout.'],
    q: { q: 'Por que mandar logs para stderr?', o: ['É mais rápido', 'Para não misturar com a saída (ex.: JSON) que vai para stdout', 'stdout não aceita texto'], a: 1, e: 'Assim `devdiag --json > arquivo` gera JSON válido, e os logs continuam visíveis.' },
    links: [['tracing (docs.rs)', 'https://docs.rs/tracing'], ['tracing-subscriber EnvFilter', 'https://docs.rs/tracing-subscriber/latest/tracing_subscriber/filter/struct.EnvFilter.html']]
  },
  /* 6 — udev e sysinfo crates */
  {
    d: `Não é preciso reinventar tudo:

- **udev** (crate) — bindings da libudev: enumerar dispositivos com filtros (\`match_subsystem("usb")\`), ler propriedades e atributos, e **monitorar eventos** ao vivo (o mesmo que \`udevadm monitor\`, dentro do seu programa).
- **sysinfo** — informações gerais multiplataforma: CPU, memória, discos, processos, temperaturas (onde o sistema expõe).

Trade-off: a crate udev depende da libudev do sistema (biblioteca C) — ótima no Linux, mas complica cross-compilation. Ler o sysfs direto não tem dependências. Uma boa arquitetura esconde essa escolha atrás de uma trait (fase 10).`,
    why: `Para o recurso "rodar o diagnóstico assim que um dispositivo for conectado", o monitor do udev é a forma correta — sem ficar varrendo o /sys em loop. E o sysinfo resolve em poucas linhas o "resumo da máquina" do topo do relatório.`,
    viz: { type: 'sequence', title: 'Monitor de eventos dentro do devdiag', actors: ['devdiag', 'libudev', 'Kernel'], steps: [
      { from: 0, to: 1, label: 'MonitorBuilder::new().match_subsystem("usb")', note: 'Abre um socket netlink filtrado.' },
      { from: 2, to: 1, label: 'uevent add 1-3', kind: 'stream', note: 'Técnico conectou um dispositivo.' },
      { from: 1, to: 0, label: 'Event { action: Add, devpath }', kind: 'stream' },
      { from: 0, to: 0, label: 'roda diagnóstico de 1-3', note: 'Reação imediata, sem polling.' },
      { from: 2, to: 1, label: 'uevent remove 1-3', kind: 'stream' },
      { from: 1, to: 0, label: 'Event { action: Remove }', kind: 'stream' }
    ] },
    ex: [
      { t: 'Enumerando e monitorando com a crate udev', code: `// Enumerar dispositivos USB
let mut en = udev::Enumerator::new()?;
en.match_subsystem("usb")?;
en.match_property("DEVTYPE", "usb_device")?;
for d in en.scan_devices()? {
    let id = format!("{}:{}",
        d.attribute_value("idVendor").and_then(|v| v.to_str()).unwrap_or("?"),
        d.attribute_value("idProduct").and_then(|v| v.to_str()).unwrap_or("?"));
    println!("{} {id}", d.sysname().to_string_lossy());
}

// Monitorar eventos (bloqueante; na fase 06 isso vira async)
let socket = udev::MonitorBuilder::new()?.match_subsystem("usb")?.listen()?;
for evento in socket.iter() {
    println!("{:?} {}", evento.event_type(), evento.syspath().display());
}` , n: 'Em algumas versões o iterador do socket não bloqueia; use poll/mio ou a integração async. Confira a documentação da versão que usar.' },
      { t: 'Resumo da máquina com sysinfo', code: `use sysinfo::System;
let mut s = System::new_all();
s.refresh_all();
println!("{} CPUs, {} MB de RAM", s.cpus().len(), s.total_memory() / 1_048_576);` }
    ],
    key: ['crate udev: enumerar, ler propriedades e monitorar eventos.', 'sysinfo: CPU, memória, discos, processos.', 'libudev é dependência C: pense em cross-compilation.', 'Esconda a escolha atrás de uma trait.'],
    q: { q: 'Qual a vantagem do monitor do udev sobre varrer o /sys a cada segundo?', o: ['Nenhuma', 'Reage na hora ao evento e não gasta CPU fazendo polling', 'Funciona sem Linux'], a: 1, e: 'Eventos são empurrados pelo kernel; polling gasta recursos e tem atraso.' },
    links: [['udev (docs.rs)', 'https://docs.rs/udev'], ['sysinfo (docs.rs)', 'https://docs.rs/sysinfo']]
  },
  /* 7 — ioctl e nix */
  {
    d: `Nem tudo é um arquivo de texto. Muitos drivers expõem operações via **ioctl**: uma syscall genérica \`ioctl(fd, comando, argumento)\` onde cada driver define seus próprios comandos. Exemplos: ler o número de série de um disco, configurar uma porta serial, mandar comando a um dispositivo HID, transações I²C.

Em Rust:
- A crate **nix** oferece wrappers seguros para muitas syscalls Unix e macros (\`ioctl_read!\`, \`ioctl_write_ptr!\`...) para declarar ioctls.
- Chamar ioctl é **unsafe**: você promete ao compilador que a struct tem o layout que o driver espera (\`#[repr(C)]\`).
- Muitas vezes já existe uma crate específica (\`serialport\`, \`hidapi\`, \`i2cdev\`, \`nvme\`...) que encapsula o ioctl — prefira.

Nesta fase o objetivo é **entender o conceito** e saber reconhecer quando ele aparece.`,
    why: `Diagnósticos mais profundos — ler o SMART de um SSD, falar com o controlador de bateria via SMBus, pegar dados de um dispositivo HID — passam por ioctl. Quando você vir \`unsafe\` e \`#[repr(C)]\` no código da equipe, provavelmente é isso.`,
    viz: { type: 'layers', title: 'Texto no sysfs × ioctl', intro: 'Duas formas de falar com um driver.', layers: [
      { name: 'sysfs: cat capacity', tag: 'texto, simples', c: '#6dffb0', desc: 'Um valor por arquivo, legível por humanos. Ideal para estado e configuração simples.' },
      { name: 'read()/write() no /dev', tag: 'fluxo de bytes', c: '#5ef0ff', desc: 'Para dados contínuos: porta serial, eventos de entrada, blocos de disco.' },
      { name: 'ioctl(fd, CMD, &mut struct)', tag: 'binário, específico', c: '#ffc46b', desc: 'Comandos específicos do driver com structs binárias. Poderoso, mas o layout precisa bater exatamente: <code>#[repr(C)]</code> e <code>unsafe</code>.' },
      { name: 'netlink / sockets especiais', tag: 'mensagens', c: '#9d7bff', desc: 'Para eventos e redes: é o que o udev usa para receber uevents.' }
    ] },
    ex: [
      { t: 'Declarando um ioctl com nix (conceito)', code: `use nix::{ioctl_read, libc};
use std::os::fd::AsRawFd;

// Do header do kernel: #define HIDIOCGRDESCSIZE _IOR('H', 0x01, int)
ioctl_read!(hid_tamanho_descritor, b'H', 0x01, libc::c_int);

fn tamanho_descritor(caminho: &str) -> nix::Result<i32> {
    let f = std::fs::File::open(caminho).map_err(|_| nix::errno::Errno::ENOENT)?;
    let mut tamanho: libc::c_int = 0;
    // SAFETY: o comando HIDIOCGRDESCSIZE escreve um int no ponteiro fornecido.
    unsafe { hid_tamanho_descritor(f.as_raw_fd(), &mut tamanho)? };
    Ok(tamanho)
}` , n: 'Todo bloco `unsafe` deve ter um comentário `// SAFETY:` explicando por que é seguro.' }
    ],
    key: ['ioctl = comandos binários específicos de cada driver.', 'Em Rust: crate nix, `#[repr(C)]` e `unsafe`.', 'Prefira crates que já encapsulam (serialport, hidapi, i2cdev).', 'Todo `unsafe` com comentário `// SAFETY:`.'],
    q: { q: 'Por que chamar ioctl é unsafe em Rust?', o: ['Porque é lento', 'Porque o compilador não consegue verificar se a struct bate com o que o driver espera', 'Porque só funciona como root'], a: 1, e: 'O kernel lê/escreve memória crua conforme o comando; layout errado corrompe memória.' },
    links: [['man ioctl(2)', 'https://man7.org/linux/man-pages/man2/ioctl.2.html'], ['nix (docs.rs)', 'https://docs.rs/nix'], ['Rust Book — Unsafe', 'https://doc.rust-lang.org/book/ch20-01-unsafe-rust.html']]
  },
  /* 8 — Códigos de saída */
  {
    d: `Programas de linha de comando conversam com scripts e CI por **código de saída**: 0 = sucesso, diferente de 0 = algo deu errado. Convenções úteis:

- **0** — tudo ok.
- **1** — erro genérico (o \`anyhow\` no main retorna isso).
- **2** — uso incorreto (o clap já usa 2 para argumentos inválidos).
- Para diagnóstico, defina códigos com significado, documente no \`--help\`, por exemplo: **10** = alertas, **20** = falhas.

Em Rust: \`std::process::ExitCode\` retornado do \`main\`, ou \`std::process::exit(n)\` (cuidado: \`exit\` não roda destrutores).

Outras convenções: relatório em stdout, logs/erros em stderr, \`--quiet\` para scripts, sem cores quando a saída não é um terminal (\`std::io::IsTerminal\`).`,
    why: `Linha de produção e CI decidem "passa/não passa" pelo código de saída, não lendo texto. \`devdiag tudo || alerta_tecnico\` só funciona se o código de saída refletir o resultado do diagnóstico.`,
    viz: { type: 'terminal', title: 'Códigos de saída na prática', host: 'ci@bancada', cmds: [
      { cmd: 'devdiag tudo; echo "código: $?"', out: 'BAT0  ok\n1-2   ok\ncódigo: 0' },
      { cmd: 'devdiag tudo --sysfs-root fixtures/bateria-gasta; echo "código: $?"', out: 'BAT0  ⚠ saúde 52%\ncódigo: 20', note: '20 = há falhas' },
      { cmd: 'devdiag tudo --limite xyz; echo "código: $?"', out: "error: unexpected argument '--limite' found\ncódigo: 2", note: '2 = uso incorreto (clap)' },
      { cmd: 'devdiag tudo --json > r.json || echo "reprovado"', out: 'reprovado', note: 'scripts reagem sem ler o texto' }
    ] },
    ex: [
      { t: 'main com ExitCode', code: `use std::process::ExitCode;

fn main() -> ExitCode {
    let cli = Cli::parse();
    let achados = match executar(&cli) {
        Ok(a) => a,
        Err(e) => { eprintln!("erro: {e:#}"); return ExitCode::from(1); }
    };
    imprimir(&achados, cli.json);
    if achados.iter().any(|a| a.severidade == Severidade::Falha) { ExitCode::from(20) }
    else if achados.iter().any(|a| a.severidade == Severidade::Alerta) { ExitCode::from(10) }
    else { ExitCode::SUCCESS }
}` }
    ],
    key: ['0 = sucesso; ≠0 = problema.', 'Defina e documente códigos com significado (ex.: 10 alerta, 20 falha).', '`ExitCode` do main; evite `process::exit` (pula destrutores).', 'stdout = resultado; stderr = logs/erros.'],
    q: { q: 'Como um script sabe se o diagnóstico passou?', o: ['Lendo a cor do texto', 'Pelo código de saída ($?)', 'Pelo tamanho da saída'], a: 1, e: 'Código de saída é o contrato entre programas.' },
    links: [['std::process::ExitCode', 'https://doc.rust-lang.org/std/process/struct.ExitCode.html'], ['Command Line Apps in Rust — Exit codes', 'https://rust-cli.github.io/book/in-depth/exit-code.html']]
  },
  /* 9 — sysfs falso */
  {
    d: `Para rodar e testar o devdiag **sem o hardware**, faça a raiz do sysfs ser **configurável**: em vez de \`"/sys/class/power_supply"\` fixo no código, use \`raiz.join("class/power_supply")\`, com \`raiz = /sys\` por padrão.

Assim você pode:
1. **Fotografar** o sysfs de máquinas reais (copiar os arquivos relevantes) para pastas \`fixtures/<modelo>/\`.
2. Rodar \`devdiag --sysfs-root fixtures/dell-xps\` no seu notebook.
3. Criar casos raros à mão: bateria sem \`capacity\`, valor inválido, atributo ilegível.
4. Usar esses diretórios em testes automatizados com \`tempfile\`.

Isso é **injeção de dependência** na forma mais simples: o código não "sabe" de onde vêm os dados.`,
    why: `Você não tem todas as máquinas e baterias da linha de produção na sua mesa — mas pode ter as pastas delas. Reproduzir o bug de um cliente com a "foto" do sysfs dele, no seu notebook, é um superpoder de diagnóstico.`,
    viz: { type: 'hexagon' },
    ex: [
      { t: 'Fotografando um sysfs real', lang: 'bash', code: `# copia só o que importa, seguindo symlinks para pegar os arquivos reais
mkdir -p fixtures/meu-notebook/class
for c in power_supply hwmon; do
  for d in /sys/class/$c/*; do
    mkdir -p fixtures/meu-notebook/class/$c/$(basename $d)
    find -L $d -maxdepth 1 -type f -readable -exec cp {} fixtures/meu-notebook/class/$c/$(basename $d)/ \\; 2>/dev/null
  done
done
devdiag bateria --sysfs-root fixtures/meu-notebook` },
      { t: 'Teste usando uma pasta temporária', code: `#[cfg(test)]
mod testes {
    use super::*;
    use std::fs;

    #[test]
    fn bateria_sem_capacity_usa_energy() {
        let raiz = tempfile::tempdir().unwrap();
        let bat = raiz.path().join("class/power_supply/BAT0");
        fs::create_dir_all(&bat).unwrap();
        fs::write(bat.join("type"), "Battery\\n").unwrap();
        fs::write(bat.join("energy_now"), "30000000\\n").unwrap();
        fs::write(bat.join("energy_full"), "40000000\\n").unwrap();

        let b = ler_bateria(&bat).unwrap();
        assert_eq!(b.capacidade_calculada(), Some(75));
    }
}` }
    ],
    key: ['Nunca fixe "/sys" no meio do código: receba a raiz.', 'Fotografe sysfs reais em fixtures/.', 'Crie casos raros à mão.', 'É injeção de dependência — base da arquitetura da fase 10.'],
    q: { q: 'Qual a principal vantagem de `--sysfs-root`?', o: ['Deixa o programa mais rápido', 'Permite rodar e testar sem o hardware, com dados reais fotografados', 'Dispensa permissões de root no /sys real'], a: 1, e: 'Você reproduz qualquer máquina a partir da pasta com os arquivos dela.' },
    links: [['tempfile (docs.rs)', 'https://docs.rs/tempfile'], ['Rust Book — Testes', 'https://doc.rust-lang.org/book/ch11-01-writing-tests.html']]
  }
];
