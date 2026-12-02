/* Perguntas extras da fase 07 — [pergunta, opções, índice da correta, explicação] */
(window.CareerQuizData = window.CareerQuizData || {})['grpc'] = [
  [ // HTTP, REST, JSON
    ['Qual método HTTP é idempotente e usado para substituir um recurso inteiro?', ['POST', 'PUT', 'PATCH', 'CONNECT'], 1, 'Repetir o mesmo PUT deixa o mesmo resultado.'],
    ['O status 404 significa…', ['Erro do servidor', 'Recurso não encontrado', 'Sem permissão', 'Sucesso'], 1, '4xx são erros do cliente; 5xx, do servidor.'],
    ['Qual status indica "criado com sucesso"?', ['200', '201', '204', '301'], 1, '204 é sucesso sem corpo; 301 é redirecionamento.'],
    ['Por que REST com JSON continua popular mesmo existindo gRPC?', ['É mais rápido', 'Funciona direto no navegador, é legível e fácil de depurar com curl', 'Tem tipos fortes', 'Usa HTTP/2'], 1, 'gRPC brilha entre serviços; REST é universal.']
  ],
  [ // protobuf
    ['O que o número do campo (`= 3`) define no protobuf?', ['A ordem de exibição', 'A identidade do campo no formato binário', 'O valor padrão', 'O tamanho máximo'], 1, 'O nome pode mudar; o número não.'],
    ['Como representar uma lista de dispositivos numa mensagem?', ['`list Dispositivo itens = 1;`', '`repeated Dispositivo itens = 1;`', '`Dispositivo[] itens = 1;`', '`vec<Dispositivo> itens = 1;`'], 1, '`repeated` vira `Vec<T>` no código Rust gerado.'],
    ['No proto3, um campo `int32` não enviado chega como…', ['null', '0 (valor padrão)', 'Erro', '-1'], 1, 'Para diferenciar "não enviado" de 0, use `optional`.'],
    ['Por que o protobuf é menor que JSON na rede?', ['Usa compressão zip', 'É binário e usa números em vez de nomes de campos', 'Remove os dados opcionais', 'Não é menor'], 1, 'Os nomes ficam no .proto, não em cada mensagem.']
  ],
  [ // evoluir .proto
    ['Qual mudança quebra clientes antigos?', ['Adicionar um campo novo com número novo', 'Reutilizar o número de um campo removido para outro significado', 'Adicionar um RPC novo', 'Renomear um comentário'], 1, 'Clientes antigos interpretariam os bytes como o campo antigo.'],
    ['Ao remover um campo, o que fazer?', ['Nada', 'Marcar o número e o nome como `reserved`', 'Trocar o número por outro', 'Apagar o arquivo'], 1, '`reserved 4; reserved "temperatura";` impede reuso acidental.'],
    ['Um cliente antigo recebe um campo que não conhece. O que acontece?', ['Erro de parse', 'Ele ignora o campo (e pode preservá-lo)', 'Panic', 'Desconecta'], 1, 'Essa tolerância é o que permite evoluir sem quebrar.'],
    ['Para mudanças incompatíveis grandes, o que se faz?', ['Editar a v1 mesmo assim', 'Criar um pacote/versão nova (ex.: devdiag.v2) e manter a v1 por um tempo', 'Pedir para todos atualizarem no mesmo dia', 'Usar JSON'], 1, 'Versionar o pacote permite migração gradual.']
  ],
  [ // tonic-build
    ['Onde normalmente se chama o `tonic_build`?', ['No main.rs', 'No build.rs, que roda antes de compilar', 'Num teste', 'No Cargo.toml'], 1, 'Ele gera o código Rust a partir do .proto em cada build.'],
    ['Como incluir o código gerado no crate?', ['Copiar à mão', '`tonic::include_proto!("devdiag.v1");`', '`mod proto;` com arquivo vazio', 'Não é necessário'], 1, 'A macro inclui o arquivo gerado no OUT_DIR.'],
    ['Que ferramenta externa o tonic-build costuma precisar (ou embutir)?', ['gcc', 'protoc, o compilador de protobuf', 'node', 'python'], 1, 'No CI e no Docker é preciso instalar o protoc ou usar uma crate que o traga embutido.'],
    ['O que o tonic gera para o servidor?', ['Um main pronto', 'Uma trait com um método async por RPC, que você implementa', 'Um arquivo JSON', 'Testes'], 1, 'Você implementa a trait e registra no Server::builder().']
  ],
  [ // servidor e cliente unários
    ['Num RPC unário, quantas mensagens vão e voltam?', ['Várias e várias', 'Uma requisição e uma resposta', 'Nenhuma', 'Só uma resposta'], 1, 'É o modelo mais parecido com uma chamada de função.'],
    ['No tonic, como o handler retorna sucesso?', ['`Ok(Response::new(resposta))`', '`return resposta`', '`Some(resposta)`', '`panic!`'], 0, 'Erros são `Err(Status::...)`.'],
    ['Como o cliente tonic se conecta?', ['`Client::connect("http://[::1]:50051").await?`', 'Abrindo um socket à mão', 'Com curl', 'Via arquivo'], 0, 'O cliente gerado tem um `connect` assíncrono.'],
    ['Qual porta é a convenção comum nos exemplos de gRPC?', ['80', '50051', '22', '5432'], 1, 'Não é obrigatória, só um costume.']
  ],
  [ // streaming
    ['Qual tipo de RPC serve para "me avise sempre que um dispositivo conectar"?', ['Unário', 'Server streaming', 'Client streaming', 'Nenhum'], 1, 'O cliente pede uma vez e o servidor envia eventos enquanto durar.'],
    ['Como se declara server streaming no .proto?', ['`rpc Eventos(Filtro) returns (stream Evento);`', '`rpc Eventos(stream Filtro) returns (Evento);`', '`stream rpc Eventos`', '`rpc Eventos() async`'], 0, '`stream` no retorno = o servidor envia vários.'],
    ['Client streaming é útil para…', ['Receber notificações', 'Enviar muitas leituras de sensor e receber um resumo no fim', 'Login', 'Health check'], 1, 'O cliente manda vários, o servidor responde uma vez.'],
    ['No tonic, como o servidor gera um stream de respostas?', ['Retornando um Vec', 'Retornando um tipo Stream, como um `ReceiverStream` alimentado por um canal mpsc', 'Com loop infinito no handler', 'Não é possível'], 1, 'Uma tarefa envia no canal e o stream entrega ao cliente.']
  ],
  [ // status codes
    ['Qual status gRPC usar quando o dispositivo pedido não existe?', ['INTERNAL', 'NOT_FOUND', 'UNAVAILABLE', 'OK'], 1, 'Espelha o 404 do HTTP.'],
    ['Qual status indica que o serviço está fora e vale tentar de novo?', ['INVALID_ARGUMENT', 'UNAVAILABLE', 'PERMISSION_DENIED', 'ALREADY_EXISTS'], 1, 'UNAVAILABLE é o sinal clássico para retry com backoff.'],
    ['Por que não mandar a mensagem de erro interna (com caminhos e detalhes) ao cliente?', ['É lento', 'Pode vazar informação interna; logue no servidor e mande uma mensagem segura', 'Não cabe', 'É proibido no gRPC'], 1, 'O cliente recebe o necessário; o detalhe fica no log.'],
    ['Como mapear seus erros de domínio para Status no tonic?', ['Um `match` no erro que retorna o Status adequado (ou `impl From<Erro> for Status`)', 'Sempre INTERNAL', 'panic', 'Ignorar'], 0, 'Centralizar o mapeamento mantém tudo consistente.']
  ],
  [ // deadlines, retries, metadata
    ['O que é um deadline no gRPC?', ['A data de lançamento', 'O tempo máximo que o cliente aceita esperar pela resposta', 'O tempo de vida do servidor', 'Um tipo de stream'], 1, 'Se passar, a chamada termina com DEADLINE_EXCEEDED.'],
    ['Por que toda chamada deveria ter deadline?', ['Para ficar mais rápida', 'Para não deixar requisições penduradas para sempre quando algo trava', 'É obrigatório no protobuf', 'Para logar'], 1, 'Sem deadline, um serviço travado prende recursos dos clientes.'],
    ['Metadata no gRPC é parecido com…', ['O corpo JSON', 'Os headers HTTP (chave/valor)', 'O arquivo .proto', 'O TLS'], 1, 'Usado para token, request-id, etc.'],
    ['Qual operação é perigosa de repetir automaticamente?', ['Listar dispositivos', 'Iniciar um teste que grava na bateria, se não for idempotente', 'Health check', 'Consultar status'], 1, 'Retry só em operações idempotentes, ou com uma chave de idempotência.']
  ],
  [ // interceptors
    ['Para que servem interceptors?', ['Gerar código', 'Executar lógica comum em todas as chamadas: autenticação, logs, métricas', 'Compactar o binário', 'Criar streams'], 1, 'Evita repetir a mesma checagem em cada handler.'],
    ['Num interceptor de autenticação, o que retornar se o token for inválido?', ['OK', 'Status UNAUTHENTICATED', 'NOT_FOUND', 'Nada'], 1, 'UNAUTHENTICATED = sem credencial válida; PERMISSION_DENIED = autenticado, mas sem permissão.'],
    ['De onde o interceptor lê o token?', ['Do corpo da mensagem', 'Da metadata da requisição (ex.: "authorization")', 'Do .proto', 'Do arquivo de log'], 1, 'Assim nenhuma mensagem precisa de um campo de token.'],
    ['Para logs e métricas por chamada, a camada mais completa no tonic costuma ser…', ['Um println em cada handler', 'Middleware do tower (ex.: TraceLayer)', 'O build.rs', 'O cliente'], 1, 'O tower dá acesso à requisição e à resposta, com tempo de duração.']
  ],
  [ // grpcurl e reflection
    ['O que o grpcurl faz?', ['Compila .proto', 'Chama serviços gRPC pela linha de comando, como o curl para REST', 'Monitora a rede', 'Gera testes'], 1, 'Ótimo para testar sem escrever um cliente.'],
    ['Para que serve server reflection?', ['Melhorar a performance', 'Deixar ferramentas descobrirem os serviços e as mensagens sem o .proto', 'Criptografar', 'Fazer log'], 1, 'Com ela, `grpcurl localhost:50051 list` funciona.'],
    ['Qual cuidado ter com reflection em produção?', ['Nenhum', 'Expõe a API inteira; avalie desligar ou proteger', 'Deixa lento', 'Quebra o TLS'], 1, 'Em desenvolvimento é ótima; em produção, exponha só se fizer sentido.'],
    ['Como passar a requisição em JSON no grpcurl?', ['`-d \'{"id":"BAT0"}\'`', '`--json BAT0`', '`-X POST`', 'Não é possível'], 0, 'O grpcurl converte o JSON para protobuf usando o schema.']
  ]
];
