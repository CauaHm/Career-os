/* Fase 07 — APIs e gRPC com Rust */
(window.CareerLessons = window.CareerLessons || { data: {} }).data['grpc'] = [
  /* 0 — HTTP/REST/JSON */
  {
    d: `Uma **API** é um contrato para um programa pedir coisas a outro. Na web, o mais comum é **HTTP**:

- Uma **requisição** tem método, caminho, cabeçalhos e (às vezes) corpo. A **resposta** tem status, cabeçalhos e corpo.
- **Métodos**: \`GET\` (ler), \`POST\` (criar/agir), \`PUT\`/\`PATCH\` (atualizar), \`DELETE\`.
- **Status**: 2xx sucesso (200, 201, 204), 4xx erro do cliente (400, 401, 403, 404, 409), 5xx erro do servidor (500, 503).
- **REST** organiza a API em **recursos** com URLs: \`GET /dispositivos\`, \`GET /dispositivos/BAT0\`, \`POST /diagnosticos\`.
- **JSON** é o formato de dados mais comum.

GET deve ser seguro (não muda nada) e idempotente; PUT e DELETE idempotentes (repetir dá o mesmo resultado); POST não.`,
    why: `Mesmo que o time use gRPC, o mundo ao redor fala HTTP/JSON: painéis web, ferramentas de terceiros, webhooks. Entender HTTP também é a base do gRPC, que roda **sobre HTTP/2**.`,
    viz: { type: 'sequence', title: 'Uma chamada REST', actors: ['Painel', 'API', 'devdiag core'], steps: [
      { from: 0, to: 1, label: 'GET /dispositivos?tipo=bateria', note: 'Ler: método GET, filtro na query string.' },
      { from: 1, to: 2, label: 'listar_baterias()' },
      { from: 2, to: 1, label: '[Bateria BAT0]', kind: 'res' },
      { from: 1, to: 0, label: '200 OK + JSON', kind: 'res', note: 'Corpo: [{"nome":"BAT0","capacidade":87}]' },
      { from: 0, to: 1, label: 'POST /diagnosticos {"alvo":"BAT9"}', note: 'Ação: inicia um diagnóstico.' },
      { from: 1, to: 0, label: '404 Not Found', kind: 'err', note: 'Status 4xx: o problema está na requisição (dispositivo não existe).' }
    ] },
    ex: [
      { t: 'curl e um cliente Rust (reqwest)', lang: 'bash', code: `curl -s http://localhost:8080/dispositivos | jq '.[0]'
curl -i -X POST http://localhost:8080/diagnosticos \\
     -H 'Content-Type: application/json' -d '{"alvo":"BAT0"}'` },
      { t: 'Cliente em Rust', code: `#[derive(serde::Deserialize, Debug)]
struct Dispositivo { nome: String, capacidade: Option<u8> }

let lista: Vec<Dispositivo> = reqwest::get("http://localhost:8080/dispositivos")
    .await?
    .error_for_status()?          // 4xx/5xx viram erro
    .json()
    .await?;` }
    ],
    key: ['Requisição: método + caminho + cabeçalhos + corpo. Resposta: status + corpo.', '2xx ok, 4xx erro do cliente, 5xx erro do servidor.', 'REST = recursos com URLs; JSON como formato.', 'GET seguro; PUT/DELETE idempotentes; POST não.'],
    q: { q: 'Qual status indica que o cliente pediu um recurso que não existe?', o: ['500', '404', '201'], a: 1, e: '4xx são erros do cliente; 404 = Not Found.' },
    links: [['MDN — Visão geral do HTTP', 'https://developer.mozilla.org/pt-BR/docs/Web/HTTP/Overview'], ['MDN — Códigos de status', 'https://developer.mozilla.org/pt-BR/docs/Web/HTTP/Status']]
  },
  /* 1 — Protobuf */
  {
    d: `**Protocol Buffers** (protobuf) é o formato de dados do gRPC: você descreve mensagens num arquivo \`.proto\` e um gerador cria código tipado em várias linguagens.

\`\`\`proto
message Bateria {
  string nome = 1;
  uint32 capacidade_pct = 2;
  optional float saude_pct = 3;
  repeated string alertas = 4;
}
\`\`\`

- Tipos escalares: \`string\`, \`bool\`, \`int32/int64\`, \`uint32\`, \`float/double\`, \`bytes\`.
- **Os números (tags) identificam os campos no binário** — não os nomes. São o que importa para compatibilidade.
- \`repeated\` = lista; \`optional\` = presença explícita; \`enum\`; mensagens aninhadas; \`oneof\` = um de vários campos.
- Em proto3, campos não enviados assumem o valor padrão (0, "", false).

O binário é compacto e rápido de processar — bem menor que JSON.`,
    why: `Você já sabia que o \`.proto\` é o contrato. Agora o detalhe que mais causa bugs entre times: **as tags**. Mudar a tag de um campo, ou reutilizar a tag de um campo removido, quebra clientes antigos silenciosamente.`,
    viz: { type: 'tabs', title: 'Do .proto ao binário', tabs: [
      { label: '.proto', lang: 'proto', code: `syntax = "proto3";
package devdiag.v1;

enum Severidade { SEVERIDADE_DESCONHECIDA = 0; OK = 1; ALERTA = 2; FALHA = 3; }

message Achado {
  string dispositivo = 1;
  Severidade severidade = 2;
  string mensagem = 3;
}` },
      { label: 'JSON equivalente', lang: 'text', code: `{"dispositivo":"BAT0","severidade":"ALERTA","mensagem":"saúde 79%"}   (~68 bytes)`, note: 'Nomes de campo repetidos em toda mensagem.' },
      { label: 'Binário protobuf', lang: 'text', code: `0a 04 42 41 54 30        campo 1 (string, 4 bytes) "BAT0"
10 02                    campo 2 (varint) = 2 (ALERTA)
1a 0a 73 61 c3 ba ...    campo 3 (string, 10 bytes) "saúde 79%"
                         (~20 bytes)`, note: 'Só a tag e o valor. Nomes não viajam: por isso a tag é sagrada.' }
    ] },
    ex: [
      { t: 'Mensagens do devdiag', lang: 'proto', code: `syntax = "proto3";
package devdiag.v1;

message Dispositivo {
  string id = 1;              // "BAT0", "usb:1-2"
  string tipo = 2;            // "bateria", "usb"
  map<string, string> atributos = 3;
}

message ResultadoDiagnostico {
  string dispositivo_id = 1;
  repeated Achado achados = 2;
  int64 duracao_ms = 3;
  oneof origem { string cli = 4; string agendado = 5; }
}` }
    ],
    key: ['`.proto` descreve mensagens; o gerador cria código tipado.', 'Tags numéricas identificam campos no binário.', '`repeated`, `optional`, `enum`, `map`, `oneof`.', 'Enums proto3 começam com um valor 0 "desconhecido".'],
    q: { q: 'No binário protobuf, como o campo é identificado?', o: ['Pelo nome', 'Pelo número (tag)', 'Pela ordem no arquivo'], a: 1, e: 'Só a tag viaja; por isso mudar tags quebra compatibilidade.' },
    links: [['Protobuf — Guia proto3', 'https://protobuf.dev/programming-guides/proto3/'], ['Protobuf — Encoding', 'https://protobuf.dev/programming-guides/encoding/']]
  },
  /* 2 — Evoluir o .proto */
  {
    d: `APIs evoluem, e clientes antigos continuam rodando. Regras para não quebrar ninguém:

**Seguro:**
- **Adicionar** campos novos com **tags novas** (clientes antigos ignoram).
- Adicionar novos RPCs e novos valores de enum (clientes antigos tratam como desconhecido).
- Renomear um campo (o nome não viaja), mas cuidado com JSON/gRPC-gateway, que usa nomes.

**Quebra:**
- Mudar a **tag** de um campo existente.
- Mudar o **tipo** de forma incompatível (ex.: \`string\` → \`int32\`).
- **Reutilizar** a tag de um campo removido.

Ao remover um campo, **reserve** a tag e o nome: \`reserved 4; reserved "voltagem";\`. Mudanças grandes viram um novo pacote versionado: \`devdiag.v2\`.`,
    why: `Se o devdiag da bancada e o servidor da equipe forem atualizados em momentos diferentes (sempre são), um campo com tag reaproveitada faz o servidor ler "ciclos" onde o cliente mandou "voltagem". Sem erro, só dados errados — o pior tipo de bug de diagnóstico.`,
    viz: { type: 'tabs', title: 'v1 → v2 sem quebrar', tabs: [
      { label: 'v1', lang: 'proto', code: `message Bateria {
  string nome = 1;
  uint32 capacidade_pct = 2;
  uint32 voltagem_mv = 3;
}` },
      { label: 'v2 correto', lang: 'proto', code: `message Bateria {
  string nome = 1;
  uint32 capacidade_pct = 2;
  reserved 3;                    // voltagem_mv removida
  reserved "voltagem_mv";
  uint32 ciclos = 4;             // campo novo, tag nova
  optional float saude_pct = 5;
}`, note: 'Campos novos com tags novas; tag removida fica reservada para sempre.' },
      { label: 'v2 ERRADO', lang: 'proto', code: `message Bateria {
  string nome = 1;
  uint32 capacidade_pct = 2;
  uint32 ciclos = 3;             // ⚠ reaproveitou a tag da voltagem!
}`, note: 'Um cliente v1 envia 11874 (mV) e o servidor v2 lê "11874 ciclos".' }
    ] },
    ex: [
      { t: 'Checando compatibilidade automaticamente', lang: 'bash', code: `# buf (ferramenta de protobuf) compara com a versão da main e acusa quebras
buf breaking --against '.git#branch=main'
# proto/devdiag/v1/bateria.proto:5:3: Field "3" on message "Bateria" changed name from "voltagem_mv" to "ciclos".` }
    ],
    key: ['Adicionar campo com tag nova: seguro.', 'Mudar tag/tipo ou reutilizar tag: quebra.', 'Removeu? `reserved` tag e nome.', 'Mudança grande → pacote `v2`; automatize com `buf breaking`.'],
    q: { q: 'Você removeu o campo `voltagem_mv = 3`. O que fazer com a tag 3?', o: ['Usar para o próximo campo', 'Marcar como reserved', 'Nada'], a: 1, e: 'Reservar impede que alguém reutilize a tag e quebre clientes antigos.' },
    links: [['Protobuf — Atualizando mensagens', 'https://protobuf.dev/programming-guides/proto3/#updating'], ['Buf — breaking change detection', 'https://buf.build/docs/breaking/']]
  },
  /* 3 — tonic-build */
  {
    d: `No Rust, o gRPC padrão é o **tonic** (sobre tokio e hyper), com **prost** para as mensagens. O código é gerado em tempo de compilação por um **build script**:

1. \`proto/devdiag.proto\` com mensagens e serviço.
2. \`build.rs\` chama \`tonic_build::compile_protos("proto/devdiag.proto")\` — gera structs e traits Rust no \`OUT_DIR\`.
3. No código: \`tonic::include_proto!("devdiag.v1")\` inclui o que foi gerado.

O que é gerado: uma struct por message (com \`prost::Message\`), um enum por enum, um **trait** de servidor (você implementa) e um **client** pronto para chamar.

Requer o compilador **protoc** instalado (ou a crate \`protoc-bin-vendored\`).`,
    why: `É o mesmo fluxo que a equipe provavelmente usa: mudou o \`.proto\`, \`cargo build\` regenera tudo e o compilador aponta cada lugar que precisa ser atualizado. Saber onde o código gerado mora ajuda a ler erros que citam tipos que "não existem" no seu código.`,
    viz: { type: 'layers', title: 'Pipeline de geração', intro: 'Do contrato ao código.', layers: [
      { name: 'proto/devdiag.proto', tag: 'contrato', c: '#ffc46b', desc: 'Mensagens e serviços. Fonte da verdade, compartilhada com outros times/linguagens.' },
      { name: 'build.rs → tonic_build', tag: 'cargo build', c: '#5ef0ff', desc: 'Roda antes de compilar seu crate; chama o protoc e gera Rust em <code>target/.../out/devdiag.v1.rs</code>.' },
      { name: 'include_proto!("devdiag.v1")', tag: 'seu código', c: '#9d7bff', desc: 'Traz structs, enums, o trait <code>Diagnostico</code> (servidor) e <code>DiagnosticoClient</code>.' },
      { name: 'impl Diagnostico for Servico', tag: 'você escreve', c: '#6dffb0', desc: 'Você implementa a lógica; o tonic cuida de HTTP/2, serialização e roteamento.' }
    ] },
    ex: [
      { t: 'Estrutura mínima', lang: 'toml', code: `# Cargo.toml
[dependencies]
tonic = "0.12"
prost = "0.13"
tokio = { version = "1", features = ["full"] }

[build-dependencies]
tonic-build = "0.12"` , n: 'Confira as versões compatíveis entre tonic, prost e tonic-build na documentação ao montar o projeto.' },
      { t: 'build.rs e include', code: `// build.rs
fn main() -> Result<(), Box<dyn std::error::Error>> {
    tonic_build::compile_protos("proto/devdiag.proto")?;
    Ok(())
}

// src/lib.rs
pub mod pb {
    tonic::include_proto!("devdiag.v1");   // nome do package do .proto
}` }
    ],
    key: ['tonic = gRPC; prost = mensagens.', '`build.rs` + `tonic_build` geram código a cada build.', '`include_proto!("pacote")` traz o código gerado.', 'Precisa de protoc (ou versão vendorizada).'],
    q: { q: 'Onde fica o código Rust gerado a partir do .proto?', o: ['Em src/, commitado', 'No diretório OUT_DIR de target/, gerado no build', 'Em um servidor remoto'], a: 1, e: 'O build script gera a cada compilação; `include_proto!` inclui de lá.' },
    links: [['tonic (docs.rs)', 'https://docs.rs/tonic'], ['tonic — exemplos (GitHub)', 'https://github.com/hyperium/tonic/tree/master/examples'], ['Cargo — build scripts', 'https://doc.rust-lang.org/cargo/reference/build-scripts.html']]
  },
  /* 4 — Unário */
  {
    d: `Um **RPC unário** é o caso mais simples: uma requisição, uma resposta — como uma chamada de função remota.

\`\`\`proto
service Diagnostico {
  rpc Executar(ExecutarRequest) returns (ResultadoDiagnostico);
}
\`\`\`

No **servidor** você implementa o trait gerado: cada RPC vira um \`async fn\` que recebe \`Request<T>\` e devolve \`Result<Response<U>, Status>\`. Depois sobe com \`Server::builder().add_service(...).serve(addr)\`.

No **cliente**, \`DiagnosticoClient::connect("http://...")\` e chame \`cliente.executar(req).await\`. Tudo tipado: se o \`.proto\` mudar, o compilador avisa os dois lados.`,
    why: `É o primeiro passo do desafio do mês: o devdiag deixa de ser só CLI e passa a responder pedidos pela rede — outra ferramenta da equipe pode pedir "diagnostique a BAT0 desta máquina" e receber a resposta estruturada.`,
    viz: { type: 'sequence', title: 'RPC unário', actors: ['Cliente', 'tonic (HTTP/2)', 'Servico'], steps: [
      { from: 0, to: 1, label: 'executar(ExecutarRequest{alvo:"BAT0"})', note: 'Chamada tipada; vira um POST HTTP/2 com o protobuf no corpo.' },
      { from: 1, to: 2, label: 'Request<ExecutarRequest>', note: 'O tonic decodifica e chama seu método.' },
      { from: 2, to: 2, label: 'diagnosticar BAT0', note: 'Sua lógica (o core do devdiag).' },
      { from: 2, to: 1, label: 'Ok(Response<Resultado>)', kind: 'res' },
      { from: 1, to: 0, label: 'Resultado + status OK', kind: 'res', note: 'O cliente recebe a struct pronta.' }
    ] },
    ex: [
      { t: 'Servidor', code: `use tonic::{transport::Server, Request, Response, Status};
use pb::diagnostico_server::{Diagnostico, DiagnosticoServer};
use pb::{ExecutarRequest, ResultadoDiagnostico};

#[derive(Default)]
struct Servico;

#[tonic::async_trait]
impl Diagnostico for Servico {
    async fn executar(&self, req: Request<ExecutarRequest>) -> Result<Response<ResultadoDiagnostico>, Status> {
        let alvo = req.into_inner().alvo;
        let achados = tokio::task::spawn_blocking(move || core::diagnosticar(&alvo))
            .await
            .map_err(|e| Status::internal(e.to_string()))?
            .map_err(|e| Status::not_found(e.to_string()))?;
        Ok(Response::new(achados.into()))
    }
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    Server::builder()
        .add_service(DiagnosticoServer::new(Servico))
        .serve("0.0.0.0:50051".parse()?)
        .await?;
    Ok(())
}` },
      { t: 'Cliente', code: `let mut c = pb::diagnostico_client::DiagnosticoClient::connect("http://127.0.0.1:50051").await?;
let r = c.executar(pb::ExecutarRequest { alvo: "BAT0".into() }).await?.into_inner();
println!("{} achados", r.achados.len());` }
    ],
    key: ['Unário = 1 request, 1 response.', 'Servidor: implemente o trait gerado (`async fn` → `Result<Response, Status>`).', 'Cliente: `XClient::connect` + chamada tipada.', 'Leituras bloqueantes → `spawn_blocking`.'],
    q: { q: 'O que um método do servidor tonic retorna em caso de erro?', o: ['panic!', 'Err(Status) com um código gRPC', 'Ok com string de erro'], a: 1, e: '`Status` carrega o código (NOT_FOUND, INTERNAL...) e a mensagem para o cliente.' },
    links: [['gRPC — Conceitos', 'https://grpc.io/docs/what-is-grpc/core-concepts/'], ['tonic — helloworld', 'https://github.com/hyperium/tonic/blob/master/examples/helloworld-tutorial.md']]
  },
  /* 5 — Streaming */
  {
    d: `O gRPC suporta **streams** porque roda sobre HTTP/2:

- **Server streaming** — \`rpc Eventos(Filtro) returns (stream Evento);\` — o cliente pede uma vez, o servidor envia várias mensagens ao longo do tempo.
- **Client streaming** — o cliente envia várias mensagens (ex.: upload de leituras) e recebe uma resposta.
- **Bidirecional** — os dois lados enviam e recebem livremente, como um chat.

No tonic, o servidor devolve um \`Stream\` (normalmente de um canal: \`tokio_stream::wrappers::ReceiverStream\`). O cliente recebe \`Streaming<T>\` e faz \`while let Some(msg) = stream.message().await?\`. Quando o cliente cancela, o servidor percebe porque o \`send\` no canal falha.`,
    why: `"Me avise quando um dispositivo for conectado ou removido" é server streaming puro — juntando o monitor do udev da fase 05 com o gRPC. É o segundo RPC do desafio do mês e o que o painel em tempo real da fase 12 vai consumir.`,
    viz: { type: 'sequence', title: 'Server streaming de eventos', actors: ['Painel', 'Servico', 'monitor udev'], steps: [
      { from: 0, to: 1, label: 'Eventos(Filtro{subsistema:"usb"})', note: 'Uma única chamada abre o stream.' },
      { from: 2, to: 1, label: 'add 1-3', kind: 'stream' },
      { from: 1, to: 0, label: 'Evento{CONECTADO, 1-3}', kind: 'stream', note: 'Mensagem empurrada pelo servidor.' },
      { from: 2, to: 1, label: 'remove 1-3', kind: 'stream' },
      { from: 1, to: 0, label: 'Evento{REMOVIDO, 1-3}', kind: 'stream' },
      { from: 0, to: 1, label: 'cancela (fecha a aba)', kind: 'err', note: 'O servidor percebe no próximo envio e libera recursos.' }
    ] },
    ex: [
      { t: 'Servidor com stream de eventos', code: `use tokio_stream::wrappers::ReceiverStream;

type StreamEventos = ReceiverStream<Result<pb::Evento, Status>>;

#[tonic::async_trait]
impl pb::diagnostico_server::Diagnostico for Servico {
    type EventosStream = StreamEventos;

    async fn eventos(&self, req: Request<pb::Filtro>) -> Result<Response<Self::EventosStream>, Status> {
        let subsistema = req.into_inner().subsistema;
        let (tx, rx) = tokio::sync::mpsc::channel(32);
        // thread dedicada lendo o monitor do udev (API bloqueante)
        std::thread::spawn(move || {
            for ev in monitor_udev(&subsistema) {
                if tx.blocking_send(Ok(ev.into())).is_err() { break; } // cliente foi embora
            }
        });
        Ok(Response::new(ReceiverStream::new(rx)))
    }
    // ...executar() como antes
}` },
      { t: 'Cliente consumindo', code: `let mut stream = c.eventos(pb::Filtro { subsistema: "usb".into() }).await?.into_inner();
while let Some(ev) = stream.message().await? {
    println!("{:?} {}", ev.tipo(), ev.dispositivo_id);
}` }
    ],
    key: ['Server, client e bidirectional streaming sobre HTTP/2.', 'Servidor: canal mpsc → ReceiverStream.', 'Cliente: `stream.message().await` em loop.', '`send` falhando = cliente cancelou; pare o produtor.'],
    q: { q: 'Notificar o painel sempre que um USB é conectado é qual tipo de RPC?', o: ['Unário', 'Server streaming', 'Client streaming'], a: 1, e: 'Uma requisição, várias respostas ao longo do tempo.' },
    links: [['gRPC — Tipos de RPC', 'https://grpc.io/docs/what-is-grpc/core-concepts/#rpc-life-cycle'], ['tonic — routeguide (streaming)', 'https://github.com/hyperium/tonic/blob/master/examples/routeguide-tutorial.md']]
  },
  /* 6 — Status codes */
  {
    d: `gRPC tem seus próprios **códigos de status** (independentes do HTTP). Os mais usados:

- **OK** — sucesso.
- **INVALID_ARGUMENT** — requisição mal formada (não adianta repetir).
- **NOT_FOUND** — o recurso não existe.
- **ALREADY_EXISTS**, **FAILED_PRECONDITION** — estado não permite a operação.
- **PERMISSION_DENIED** / **UNAUTHENTICATED** — sem permissão / sem credencial.
- **DEADLINE_EXCEEDED** — passou do prazo.
- **UNAVAILABLE** — serviço indisponível no momento; **pode repetir** com backoff.
- **INTERNAL** — bug ou falha inesperada do servidor.
- **RESOURCE_EXHAUSTED** — limite atingido (rate limit, memória).

Mapeie seus erros de domínio para o código certo — é ele que diz ao cliente **se vale tentar de novo**.`,
    why: `Seu enum \`DiagErro\` vira status gRPC: dispositivo inexistente → NOT_FOUND, permissão no sysfs → FAILED_PRECONDITION ou PERMISSION_DENIED, EIO do driver → UNAVAILABLE (talvez transitório). O cliente decide retry olhando só o código.`,
    viz: { type: 'tabs', title: 'Mapeando erros do domínio', tabs: [
      { label: 'Tabela', html: '<div class="dg"><div class="col"><div class="box">NaoEncontrado</div><div class="box">Invalido</div><div class="box">Permissao</div><div class="box">Io (EIO)</div><div class="box">Timeout</div></div><span class="arr">→</span><div class="col"><div class="box v">NOT_FOUND</div><div class="box v">INTERNAL<small>valor estranho do driver</small></div><div class="box v">FAILED_PRECONDITION</div><div class="box a">UNAVAILABLE<small>pode repetir</small></div><div class="box a">DEADLINE_EXCEEDED</div></div></div>' },
      { label: 'Código', code: `impl From<DiagErro> for tonic::Status {
    fn from(e: DiagErro) -> Self {
        match &e {
            DiagErro::NaoEncontrado(_) => Status::not_found(e.to_string()),
            DiagErro::Permissao { .. } => Status::failed_precondition(e.to_string()),
            DiagErro::Invalido(_) => Status::internal(e.to_string()),
            DiagErro::Io(_) => Status::unavailable(e.to_string()),
        }
    }
}
// no handler: core::diagnosticar(&alvo)?  → converte sozinho`, note: 'Com From, o `?` faz a conversão no handler.' }
    ] },
    ex: [
      { t: 'Cliente reagindo ao código', code: `match c.executar(req).await {
    Ok(r) => mostrar(r.into_inner()),
    Err(s) if s.code() == tonic::Code::NotFound => eprintln!("dispositivo não existe: {}", s.message()),
    Err(s) if s.code() == tonic::Code::Unavailable => tentar_de_novo_com_backoff().await,
    Err(s) => return Err(s.into()),
}` }
    ],
    key: ['gRPC tem códigos próprios: NOT_FOUND, INVALID_ARGUMENT, UNAVAILABLE, INTERNAL...', 'O código diz ao cliente se vale repetir (UNAVAILABLE sim, INVALID_ARGUMENT não).', 'Implemente `From<DiagErro> for Status`.', 'Mensagem do Status: útil, sem vazar detalhes sensíveis.'],
    q: { q: 'Qual código indica falha transitória em que repetir pode resolver?', o: ['INVALID_ARGUMENT', 'UNAVAILABLE', 'NOT_FOUND'], a: 1, e: 'UNAVAILABLE é o sinal clássico de "tente de novo com backoff".' },
    links: [['gRPC — Status codes', 'https://grpc.io/docs/guides/status-codes/'], ['tonic::Code', 'https://docs.rs/tonic/latest/tonic/enum.Code.html']]
  },
  /* 7 — Deadlines, retries, metadata */
  {
    d: `**Deadline** é o prazo total que o cliente aceita esperar. No gRPC ele **viaja com a chamada**: o servidor sabe quanto tempo resta e pode desistir cedo. No tonic: \`request.set_timeout(Duration::from_secs(3))\` no cliente; no servidor, respeite-o propagando para operações internas.

**Retries** no cliente: só para códigos transitórios (UNAVAILABLE, às vezes DEADLINE_EXCEEDED) e operações idempotentes, com backoff (fase 06).

**Metadata** são os "cabeçalhos" do gRPC: pares chave-valor enviados junto, como \`authorization\`, \`x-request-id\`, versão do cliente. Acesse com \`request.metadata()\` / \`metadata_mut()\`. Chaves terminando em \`-bin\` carregam binário.`,
    why: `Um painel que chama o devdiag de 50 máquinas não pode esperar para sempre por uma que travou: deadline. E um \`x-request-id\` em metadata permite seguir a mesma chamada nos logs do cliente e do servidor quando algo der errado.`,
    viz: { type: 'sequence', title: 'Deadline propagado', actors: ['Cliente', 'Servico', 'Leitura lenta'], steps: [
      { from: 0, to: 1, label: 'executar (deadline 3s, x-request-id=ab12)', note: 'O prazo e a metadata viajam no cabeçalho.' },
      { from: 1, to: 2, label: 'ler EC (timeout = tempo restante)', note: 'O servidor usa o prazo restante, não um valor fixo.' },
      { from: 2, to: 1, label: '… 3s se passam …', kind: 'err' },
      { from: 1, to: 0, label: 'DEADLINE_EXCEEDED', kind: 'err', note: 'Ninguém fica esperando além do combinado.' },
      { from: 0, to: 0, label: 'log: ab12 falhou por prazo', note: 'O mesmo request-id aparece nos logs dos dois lados.' }
    ] },
    ex: [
      { t: 'Deadline e metadata no tonic', code: `use std::time::Duration;
use tonic::{metadata::MetadataValue, Request};

// cliente
let mut req = Request::new(pb::ExecutarRequest { alvo: "BAT0".into() });
req.set_timeout(Duration::from_secs(3));
req.metadata_mut().insert("x-request-id", MetadataValue::from_static("ab12"));
let r = c.executar(req).await;

// servidor
async fn executar(&self, req: Request<pb::ExecutarRequest>) -> Result<Response<pb::ResultadoDiagnostico>, Status> {
    let id = req.metadata().get("x-request-id").and_then(|v| v.to_str().ok()).unwrap_or("-").to_string();
    tracing::info!(request_id = %id, "executar");
    // ...
}` }
    ],
    key: ['Deadline viaja com a chamada; respeite-o no servidor.', 'Retry só para códigos transitórios e operações idempotentes.', 'Metadata = cabeçalhos (auth, request-id, versão).', 'Request-id liga logs de cliente e servidor.'],
    q: { q: 'Para que serve propagar o deadline para operações internas do servidor?', o: ['Para economizar memória', 'Para não continuar trabalhando depois que o cliente já desistiu', 'Para criptografar a chamada'], a: 1, e: 'Trabalho após o prazo é desperdício: ninguém vai receber o resultado.' },
    links: [['gRPC — Deadlines', 'https://grpc.io/docs/guides/deadlines/'], ['gRPC — Metadata', 'https://grpc.io/docs/guides/metadata/']]
  },
  /* 8 — Interceptors */
  {
    d: `Um **interceptor** é código que roda **antes de cada chamada** — o lugar certo para preocupações transversais, sem repetir em todo método:

- **Autenticação**: validar um token na metadata e rejeitar com UNAUTHENTICATED.
- **Logging/trace**: registrar método, request-id e duração.
- Injetar metadata no cliente (ex.: sempre enviar o token).

No tonic, um interceptor simples é uma função \`fn(Request<()>) -> Result<Request<()>, Status>\`, aplicada com \`DiagnosticoServer::with_interceptor(Servico, verificar_token)\` (ou no cliente com \`DiagnosticoClient::with_interceptor\`). Para coisas mais complexas (medir tempo da chamada inteira), o tonic integra com camadas **tower** (\`tower::Layer\`).`,
    why: `O devdiag expondo um serviço na rede da fábrica precisa, no mínimo, de um token — senão qualquer um pede diagnósticos (ou, no futuro, ações). Fazer isso num interceptor mantém os métodos limpos e garante que nenhum RPC fique sem proteção por esquecimento.`,
    viz: { type: 'sequence', title: 'Interceptor de autenticação', actors: ['Cliente', 'Interceptor', 'Servico'], steps: [
      { from: 0, to: 1, label: 'executar (authorization: Bearer xyz)' },
      { from: 1, to: 1, label: 'token válido?', note: 'Roda antes de qualquer método.' },
      { from: 1, to: 2, label: 'segue para executar()', note: 'Método não precisa saber de autenticação.' },
      { from: 2, to: 0, label: 'resultado', kind: 'res' },
      { from: 0, to: 1, label: 'executar (sem token)' },
      { from: 1, to: 0, label: 'UNAUTHENTICATED', kind: 'err', note: 'Rejeitado antes de tocar na lógica.' }
    ] },
    ex: [
      { t: 'Interceptor de token', code: `use tonic::{Request, Status};

fn verificar_token(req: Request<()>) -> Result<Request<()>, Status> {
    let esperado = std::env::var("DEVDIAG_TOKEN").unwrap_or_default();
    match req.metadata().get("authorization").and_then(|v| v.to_str().ok()) {
        Some(t) if !esperado.is_empty() && t == format!("Bearer {esperado}") => Ok(req),
        _ => Err(Status::unauthenticated("token ausente ou inválido")),
    }
}

Server::builder()
    .add_service(pb::diagnostico_server::DiagnosticoServer::with_interceptor(Servico, verificar_token))
    .serve(addr)
    .await?;` , n: 'Segredo vem de variável de ambiente, nunca fixo no código. Para comparação de tokens em produção, prefira comparação em tempo constante.' }
    ],
    key: ['Interceptor = código antes de cada chamada.', 'Ideal para auth, logging, metadata padrão.', '`with_interceptor` no servidor ou no cliente.', 'Segredos via ambiente; nunca no código.'],
    q: { q: 'Por que validar o token num interceptor em vez de em cada método?', o: ['É obrigatório pelo gRPC', 'Evita repetir código e garante que nenhum método novo fique desprotegido', 'É mais rápido de compilar'], a: 1, e: 'Preocupações transversais num único ponto.' },
    links: [['tonic — interceptor example', 'https://github.com/hyperium/tonic/tree/master/examples/src/interceptor'], ['tower (docs.rs)', 'https://docs.rs/tower']]
  },
  /* 9 — grpcurl */
  {
    d: `**grpcurl** é o "curl do gRPC": chama serviços pela linha de comando, convertendo JSON ↔ protobuf.

Para ele saber o formato das mensagens, ou você passa o \`.proto\` (\`-proto devdiag.proto\`), ou o servidor habilita **reflection** — um serviço gRPC padrão que descreve os serviços disponíveis. No tonic: crate \`tonic-reflection\`.

Comandos úteis:
- \`grpcurl -plaintext localhost:50051 list\` — lista serviços.
- \`... describe devdiag.v1.Diagnostico\` — mostra RPCs e mensagens.
- \`... -d '{"alvo":"BAT0"}' localhost:50051 devdiag.v1.Diagnostico/Executar\` — chama.

Alternativas com interface gráfica: Postman, Insomnia, grpcui.`,
    why: `Testar o serviço sem escrever um cliente é essencial no dia a dia e em demos: "olha, o devdiag responde". E quando algo falha em produção, grpcurl é a forma mais rápida de isolar se o problema é o servidor ou o cliente.`,
    viz: { type: 'terminal', title: 'Explorando o serviço com grpcurl', host: 'voce@lab', cmds: [
      { cmd: 'grpcurl -plaintext localhost:50051 list', out: 'devdiag.v1.Diagnostico\ngrpc.reflection.v1.ServerReflection' },
      { cmd: 'grpcurl -plaintext localhost:50051 describe devdiag.v1.Diagnostico', out: 'devdiag.v1.Diagnostico is a service:\nservice Diagnostico {\n  rpc Eventos ( .devdiag.v1.Filtro ) returns ( stream .devdiag.v1.Evento );\n  rpc Executar ( .devdiag.v1.ExecutarRequest ) returns ( .devdiag.v1.ResultadoDiagnostico );\n}' },
      { cmd: 'grpcurl -plaintext -d \'{"alvo":"BAT0"}\' localhost:50051 devdiag.v1.Diagnostico/Executar', out: '{\n  "dispositivoId": "BAT0",\n  "achados": [\n    { "dispositivo": "BAT0", "severidade": "ALERTA", "mensagem": "saúde 79%" }\n  ],\n  "duracaoMs": "42"\n}' },
      { cmd: 'grpcurl -plaintext -d \'{"alvo":"BAT9"}\' localhost:50051 devdiag.v1.Diagnostico/Executar', out: 'ERROR:\n  Code: NotFound\n  Message: dispositivo BAT9 não encontrado' },
      { cmd: 'grpcurl -plaintext -H "authorization: Bearer xyz" localhost:50051 list', out: 'devdiag.v1.Diagnostico\ngrpc.reflection.v1.ServerReflection', note: '-H envia metadata' }
    ] },
    ex: [
      { t: 'Habilitando reflection no tonic', code: `// build.rs: gere também o descriptor set
let out = std::path::PathBuf::from(std::env::var("OUT_DIR")?);
tonic_build::configure()
    .file_descriptor_set_path(out.join("devdiag_descriptor.bin"))
    .compile_protos(&["proto/devdiag.proto"], &["proto"])?;

// main.rs
let reflection = tonic_reflection::server::Builder::configure()
    .register_encoded_file_descriptor_set(tonic::include_file_descriptor_set!("devdiag_descriptor"))
    .build_v1()?;
Server::builder().add_service(reflection).add_service(servico).serve(addr).await?;` , n: 'Os nomes exatos das funções variam entre versões do tonic-build/tonic-reflection; confira a doc da versão usada.' }
    ],
    key: ['grpcurl = curl para gRPC (JSON ↔ protobuf).', 'Precisa do .proto ou de reflection no servidor.', '`list`, `describe`, `-d` para chamar, `-H` para metadata.', 'Ótimo para isolar problemas cliente × servidor.'],
    q: { q: 'O que a reflection do gRPC permite?', o: ['Criptografar mensagens', 'Que ferramentas descubram serviços e mensagens sem ter o .proto', 'Duplicar requisições'], a: 1, e: 'O servidor descreve a si mesmo; grpcurl e grpcui usam isso.' },
    links: [['grpcurl', 'https://github.com/fullstorydev/grpcurl'], ['tonic-reflection (docs.rs)', 'https://docs.rs/tonic-reflection']]
  }
];
