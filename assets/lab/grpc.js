/* Laboratório da fase 07 — exercícios práticos com testes. */
(window.CareerLabData = window.CareerLabData || {})['grpc'] = [
  {
    id: 'gr-proto', t: 1, lang: 'text', file: 'devdiag.proto', title: 'Escrever o contrato do serviço',
    desc: 'Escreva o `.proto` do serviço do devdiag:\n\n- `syntax = "proto3"` e pacote `devdiag.v1`;\n- mensagem `Dispositivo` com `id` (string, campo 1), `saude` (uint32, campo 2) e `alertas` (lista de string, campo 3);\n- mensagem `ListarRequest` vazia e `ListarResponse` com `repeated Dispositivo dispositivos = 1`;\n- serviço `Diagnostico` com o RPC unário `Listar` e o RPC **server streaming** `Eventos` (recebe `ListarRequest`, devolve stream de `Dispositivo`).',
    starter: `syntax = "proto3";

`,
    solution: `syntax = "proto3";

package devdiag.v1;

message Dispositivo {
  string id = 1;
  uint32 saude = 2;
  repeated string alertas = 3;
}

message ListarRequest {}

message ListarResponse {
  repeated Dispositivo dispositivos = 1;
}

service Diagnostico {
  rpc Listar(ListarRequest) returns (ListarResponse);
  rpc Eventos(ListarRequest) returns (stream Dispositivo);
}`,
    hint: 'Listas usam `repeated`. Streaming do servidor: `rpc Eventos(ListarRequest) returns (stream Dispositivo);`.',
    tests: [
      { n: 'proto3 e pacote devdiag.v1', re: '(?=[\\s\\S]*syntax\\s*=\\s*"proto3"\\s*;)(?=[\\s\\S]*package\\s+devdiag\\.v1\\s*;)' },
      { n: 'Dispositivo com id = 1 e saude = 2', re: 'message\\s+Dispositivo\\s*\\{[^}]*string\\s+id\\s*=\\s*1\\s*;[^}]*uint32\\s+saude\\s*=\\s*2\\s*;' },
      { n: 'alertas como lista (repeated) no campo 3', re: 'message\\s+Dispositivo\\s*\\{[^}]*repeated\\s+string\\s+alertas\\s*=\\s*3\\s*;' },
      { n: 'ListarResponse com repeated Dispositivo', re: 'message\\s+ListarResponse\\s*\\{[^}]*repeated\\s+Dispositivo\\s+\\w+\\s*=\\s*1\\s*;' },
      { n: 'RPC unário Listar', re: 'rpc\\s+Listar\\s*\\(\\s*ListarRequest\\s*\\)\\s*returns\\s*\\(\\s*ListarResponse\\s*\\)' },
      { n: 'RPC Eventos com stream na resposta', re: 'rpc\\s+Eventos\\s*\\(\\s*ListarRequest\\s*\\)\\s*returns\\s*\\(\\s*stream\\s+Dispositivo\\s*\\)' }
    ]
  },
  {
    id: 'gr-evoluir', t: 2, lang: 'text', file: 'devdiag.proto', title: 'Evoluir o .proto sem quebrar clientes',
    desc: 'O campo `temperatura` (número 3) vai sair, e entra um campo novo `fabricante` (string). Edite a mensagem para:\n\n- remover `temperatura`;\n- **reservar** o número `3` e o nome `"temperatura"`;\n- adicionar `fabricante` com um número **novo** (maior que 4), sem renumerar os outros campos.',
    starter: `syntax = "proto3";
package devdiag.v1;

message Dispositivo {
  string id = 1;
  uint32 saude = 2;
  float temperatura = 3;
  string modelo = 4;
}`,
    solution: `syntax = "proto3";
package devdiag.v1;

message Dispositivo {
  reserved 3;
  reserved "temperatura";
  string id = 1;
  uint32 saude = 2;
  string modelo = 4;
  string fabricante = 5;
}`,
    hint: '`reserved 3;` e `reserved "temperatura";` dentro da mensagem. O campo novo usa `= 5` (ou mais).',
    tests: [
      { n: 'temperatura removida', re: '^\\s*\\w+\\s+temperatura\\s*=', not: true },
      { n: 'número 3 reservado', re: 'reserved\\s+[^;]*\\b3\\b[^;]*;' },
      { n: 'nome "temperatura" reservado', re: 'reserved\\s+[^;]*"temperatura"[^;]*;' },
      { n: 'fabricante com número novo (5+)', re: 'string\\s+fabricante\\s*=\\s*([5-9]|[1-9]\\d+)\\s*;' },
      { n: 'campos antigos mantêm os números', re: '(?=[\\s\\S]*string\\s+id\\s*=\\s*1\\s*;)(?=[\\s\\S]*uint32\\s+saude\\s*=\\s*2\\s*;)(?=[\\s\\S]*string\\s+modelo\\s*=\\s*4\\s*;)' }
    ]
  },
  {
    id: 'gr-status', t: 6, lang: 'rust', file: 'status.rs', title: 'Mapear erros para status gRPC',
    desc: 'Converta os erros de domínio do devdiag para o código gRPC adequado (o enum `Code` imita o do `tonic`):\n\n- `NaoEncontrado` → `NotFound`\n- `EntradaInvalida` → `InvalidArgument`\n- `SemPermissao` → `PermissionDenied`\n- `Timeout` → `DeadlineExceeded`\n- `Io` → `Unavailable`\n\nE `mensagem_publica`, que **não vaza** detalhes internos do `Io` (devolve `"falha temporária"`), mas mantém as outras mensagens.',
    starter: `#[derive(Debug, PartialEq)]
pub enum Code { NotFound, InvalidArgument, PermissionDenied, DeadlineExceeded, Unavailable, Internal }

pub enum ErroDominio {
    NaoEncontrado(String),
    EntradaInvalida(String),
    SemPermissao,
    Timeout,
    Io(String),
}

pub fn codigo(e: &ErroDominio) -> Code {
    todo!()
}

pub fn mensagem_publica(e: &ErroDominio) -> String {
    todo!()
}`,
    solution: `#[derive(Debug, PartialEq)]
pub enum Code { NotFound, InvalidArgument, PermissionDenied, DeadlineExceeded, Unavailable, Internal }

pub enum ErroDominio {
    NaoEncontrado(String),
    EntradaInvalida(String),
    SemPermissao,
    Timeout,
    Io(String),
}

pub fn codigo(e: &ErroDominio) -> Code {
    match e {
        ErroDominio::NaoEncontrado(_) => Code::NotFound,
        ErroDominio::EntradaInvalida(_) => Code::InvalidArgument,
        ErroDominio::SemPermissao => Code::PermissionDenied,
        ErroDominio::Timeout => Code::DeadlineExceeded,
        ErroDominio::Io(_) => Code::Unavailable,
    }
}

pub fn mensagem_publica(e: &ErroDominio) -> String {
    match e {
        ErroDominio::NaoEncontrado(id) => format!("dispositivo {id} não encontrado"),
        ErroDominio::EntradaInvalida(m) => m.clone(),
        ErroDominio::SemPermissao => "sem permissão".to_string(),
        ErroDominio::Timeout => "tempo esgotado".to_string(),
        ErroDominio::Io(_) => "falha temporária".to_string(),
    }
}`,
    hint: 'Dois `match e { ... }`. Na mensagem do `Io`, ignore o detalhe com `ErroDominio::Io(_)`.',
    tests: [
      { n: 'códigos corretos', c: `assert_eq!(codigo(&ErroDominio::NaoEncontrado("BAT9".into())), Code::NotFound);
assert_eq!(codigo(&ErroDominio::EntradaInvalida("id".into())), Code::InvalidArgument);
assert_eq!(codigo(&ErroDominio::SemPermissao), Code::PermissionDenied);
assert_eq!(codigo(&ErroDominio::Timeout), Code::DeadlineExceeded);
assert_eq!(codigo(&ErroDominio::Io("EIO".into())), Code::Unavailable);` },
      { n: 'mensagem de não encontrado', c: `assert_eq!(mensagem_publica(&ErroDominio::NaoEncontrado("BAT9".into())), "dispositivo BAT9 não encontrado");` },
      { n: 'não vaza detalhes de I/O', c: `let m = mensagem_publica(&ErroDominio::Io("/sys/class/power_supply/BAT0: EIO".into()));
assert_eq!(m, "falha temporária");
assert!(!m.contains("/sys"));` }
    ]
  },
  {
    id: 'gr-backoff', t: 7, lang: 'rust', file: 'retry.rs', title: 'Backoff exponencial para retries',
    desc: 'Calcule os atrasos entre tentativas: começa em `base_ms` e **dobra** a cada tentativa, sem passar de `max_ms`.\n\nEx.: `atrasos(5, 100, 1000)` → `[100, 200, 400, 800, 1000]`.\n\nDepois implemente `deve_repetir`: só repete códigos temporários (`Unavailable` e `DeadlineExceeded`).',
    starter: `#[derive(Debug, PartialEq)]
pub enum Code { Ok, Unavailable, DeadlineExceeded, InvalidArgument, NotFound }

pub fn atrasos(tentativas: u32, base_ms: u64, max_ms: u64) -> Vec<u64> {
    todo!()
}

pub fn deve_repetir(c: &Code) -> bool {
    todo!()
}`,
    solution: `#[derive(Debug, PartialEq)]
pub enum Code { Ok, Unavailable, DeadlineExceeded, InvalidArgument, NotFound }

pub fn atrasos(tentativas: u32, base_ms: u64, max_ms: u64) -> Vec<u64> {
    (0..tentativas)
        .map(|i| base_ms.saturating_mul(1u64 << i.min(62)).min(max_ms))
        .collect()
}

pub fn deve_repetir(c: &Code) -> bool {
    matches!(c, Code::Unavailable | Code::DeadlineExceeded)
}`,
    hint: 'O atraso da tentativa `i` é `base_ms * 2^i`, limitado a `max_ms`. Use `saturating_mul` para não estourar com muitas tentativas.',
    tests: [
      { n: 'dobra até o limite', c: `assert_eq!(atrasos(5, 100, 1000), vec![100, 200, 400, 800, 1000]);` },
      { n: 'zero tentativas', c: `assert!(atrasos(0, 100, 1000).is_empty());` },
      { n: 'muitas tentativas não estoura', c: `let v = atrasos(80, 100, 30_000);
assert_eq!(v.len(), 80);
assert!(v.iter().all(|&x| x <= 30_000));` },
      { n: 'só repete erros temporários', c: `assert!(deve_repetir(&Code::Unavailable));
assert!(deve_repetir(&Code::DeadlineExceeded));
assert!(!deve_repetir(&Code::InvalidArgument));
assert!(!deve_repetir(&Code::NotFound));` }
    ]
  }
];
