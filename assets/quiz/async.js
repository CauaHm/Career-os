/* Perguntas extras da fase 06 — [pergunta, opções, índice da correta, explicação] */
(window.CareerQuizData = window.CareerQuizData || {})['async'] = [
  [ // threads
    ['O que `handle.join()` faz?', ['Cria uma thread', 'Espera a thread terminar e devolve o resultado dela', 'Mata a thread', 'Junta duas threads em uma'], 1, 'Retorna `Result`: Err se a thread entrou em panic.'],
    ['Por que a closure de `thread::spawn` normalmente precisa de `move`?', ['Para ser mais rápida', 'A thread pode viver mais que o escopo atual, então precisa ser dona dos dados', 'Para usar async', 'Por estilo'], 1, 'Referências ao escopo atual poderiam ficar inválidas.'],
    ['O que `thread::scope` permite?', ['Threads infinitas', 'Threads que podem emprestar dados locais, porque terminam antes do escopo acabar', 'Threads assíncronas', 'Prioridade de threads'], 1, 'O escopo garante o join antes de sair.'],
    ['Rodar 4 diagnósticos que bloqueiam em I/O em 4 threads tende a…', ['Ficar 4× mais lento', 'Reduzir o tempo total, já que eles esperam em paralelo', 'Travar o sistema', 'Não mudar nada'], 1, 'O tempo total vira o do diagnóstico mais lento, não a soma.']
  ],
  [ // Send / Sync
    ['O que significa um tipo ser `Send`?', ['Pode ser impresso', 'Pode ser transferido para outra thread com segurança', 'Pode ser clonado', 'É assíncrono'], 1, 'Quase todos os tipos são Send; Rc não é.'],
    ['Por que `Rc<T>` não é Send?', ['É lento', 'Seu contador não é atômico; duas threads alterando quebrariam a contagem', 'Não guarda dados', 'É unsafe'], 1, 'Use Arc, com contador atômico, entre threads.'],
    ['`T: Sync` significa que…', ['T é sincronizado com o disco', '`&T` pode ser compartilhado entre threads', 'T é imutável', 'T é Copy'], 1, 'Mutex<T> é Sync, permitindo compartilhar referências.'],
    ['Quem implementa Send e Sync para os seus structs?', ['Você, sempre', 'O compilador, automaticamente, se todos os campos forem Send/Sync', 'O cargo', 'Ninguém'], 1, 'São auto traits; implementar à mão exige unsafe.']
  ],
  [ // Arc, Mutex, RwLock
    ['Quando `RwLock` é melhor que `Mutex`?', ['Sempre', 'Muitas leituras e poucas escritas', 'Muitas escritas', 'Em código async'], 1, 'Vários leitores podem segurar o lock ao mesmo tempo.'],
    ['Quando o lock de um Mutex é liberado?', ['Ao chamar unlock()', 'Quando o MutexGuard sai de escopo (drop)', 'Nunca', 'No fim da thread'], 1, 'Para liberar antes, use um bloco `{ }` ou `drop(guard)`.'],
    ['O que é "lock poisoning"?', ['Um ataque', 'O Mutex fica marcado quando uma thread entra em panic segurando o lock', 'Um deadlock', 'Uma otimização'], 1, '`lock()` passa a retornar Err; dá para recuperar o valor com `into_inner()`.'],
    ['Qual padrão evita deadlock entre dois mutexes A e B?', ['Travar em ordem aleatória', 'Sempre travar na mesma ordem (A depois B) em todo o código', 'Usar mais mutexes', 'Nunca liberar'], 1, 'Ordem consistente elimina a espera circular.']
  ],
  [ // canais
    ['No `mpsc`, o que significa "multiple producer, single consumer"?', ['Vários receptores', 'Vários Senders podem enviar para um único Receiver', 'Uma thread só', 'Sem buffer'], 1, 'Clone o Sender para cada produtor.'],
    ['Quando o loop `for msg in rx` termina?', ['Nunca', 'Quando todos os Senders são descartados', 'Depois de 10 mensagens', 'No timeout'], 1, 'Sem remetentes vivos, o canal fecha e o iterador acaba.'],
    ['Qual a vantagem de um canal com limite (sync_channel(n))?', ['É mais rápido', 'Aplica back-pressure: o produtor espera se o consumidor atrasar', 'Não usa memória', 'Permite vários receptores'], 1, 'Evita acumular mensagens sem fim na memória.'],
    ['Passar mensagens em vez de compartilhar estado ajuda porque…', ['Usa menos CPU', 'Cada dado tem um dono por vez, reduzindo locks e corridas', 'É obrigatório', 'Funciona só em async'], 1, '"Não compartilhe memória para comunicar; comunique para compartilhar."']
  ],
  [ // futures preguiçosas
    ['O que acontece ao chamar uma `async fn` sem `.await`?', ['Ela roda em segundo plano', 'Nada: só cria a future, que não executa', 'Dá panic', 'Roda de forma síncrona'], 1, 'Futures são preguiçosas; o compilador até avisa ("unused future").'],
    ['Quem faz as futures progredirem?', ['O sistema operacional', 'Um runtime (como o tokio) chamando poll', 'O compilador', 'O próprio `async`'], 1, 'O executor chama poll até a future ficar pronta.'],
    ['O que o `.await` faz enquanto o dado não chega?', ['Bloqueia a thread', 'Devolve o controle ao runtime, que roda outras tarefas', 'Termina o programa', 'Gira em loop'], 1, 'É isso que permite milhares de tarefas em poucas threads.'],
    ['Uma `async fn` retorna, na verdade…', ['O valor direto', 'Um tipo que implementa `Future<Output = T>`', 'Uma thread', 'Um Result sempre'], 1, 'O valor só aparece depois do await.']
  ],
  [ // tokio
    ['O que `#[tokio::main]` faz?', ['Cria uma thread por função', 'Cria o runtime e roda o main async dentro dele', 'Compila mais rápido', 'Desliga o async'], 1, 'É açúcar para construir o runtime e chamar block_on.'],
    ['Para que serve `tokio::spawn`?', ['Criar processo', 'Rodar uma tarefa concorrente no runtime, devolvendo um JoinHandle', 'Abrir arquivo', 'Dormir'], 1, 'A tarefa roda mesmo sem await imediato; o handle traz o resultado.'],
    ['O que a tarefa de `tokio::spawn` precisa ser?', ['Copy', '`Send + \'static`', 'Sync apenas', 'Nada'], 1, 'Ela pode mudar de thread e viver mais que quem a criou.'],
    ['Qual a diferença entre `std::thread::sleep` e `tokio::time::sleep` dentro de async?', ['Nenhuma', 'A da std bloqueia a thread do runtime; a do tokio libera para outras tarefas', 'A do tokio é imprecisa', 'A da std é assíncrona'], 1, 'Nunca bloqueie o runtime em código async.']
  ],
  [ // join!, select!, cancelamento
    ['O que `tokio::join!(a, b)` faz?', ['Roda a e depois b', 'Roda a e b concorrentemente e espera os dois', 'Retorna o mais rápido', 'Cancela os dois'], 1, 'Tempo total ≈ o da mais lenta.'],
    ['O que `tokio::select!` faz com os ramos que não terminaram primeiro?', ['Continua rodando', 'Descarta (cancela) as futures desses ramos', 'Dá panic', 'Espera todos'], 1, 'Cancelar = dropar a future; o código depois do último await dela não roda.'],
    ['Um uso clássico do `select!` é…', ['Somar números', 'Esperar um resultado ou um sinal de Ctrl+C, o que vier antes', 'Ordenar', 'Ler arquivo'], 1, 'Também serve para timeouts e para escutar vários canais.'],
    ['O que significa uma operação ser "cancel safe"?', ['Nunca pode ser cancelada', 'Se for cancelada no meio, não perde dados nem deixa estado inconsistente', 'É mais rápida', 'Usa unsafe'], 1, 'A documentação do tokio diz quais métodos são cancel safe.']
  ],
  [ // timeouts e retries
    ['O que `tokio::time::timeout(d, fut)` retorna se o tempo acabar?', ['Ok(valor)', 'Err(Elapsed), e a future é cancelada', 'Panic', 'None'], 1, 'O valor vem como `Ok(resultado)` se terminar a tempo.'],
    ['O que é backoff exponencial?', ['Tentar sem parar', 'Esperar cada vez mais entre tentativas (1s, 2s, 4s…)', 'Desistir na primeira falha', 'Diminuir o timeout'], 1, 'Evita sobrecarregar um serviço que está com problema.'],
    ['Por que adicionar "jitter" (aleatoriedade) ao backoff?', ['Para ficar mais lento', 'Para muitos clientes não tentarem de novo exatamente ao mesmo tempo', 'Por estilo', 'É obrigatório'], 1, 'Sem jitter, todos acordam juntos e derrubam o serviço de novo.'],
    ['Qual erro normalmente NÃO vale a pena repetir?', ['Timeout', 'Serviço indisponível', 'Permissão negada ou dado inválido', 'Conexão recusada temporária'], 2, 'Erros permanentes não mudam tentando de novo.']
  ],
  [ // spawn_blocking
    ['Quando usar `tokio::task::spawn_blocking`?', ['Para qualquer tarefa', 'Para código bloqueante ou CPU pesado dentro de um app async', 'Para timers', 'Para canais'], 1, 'Roda numa thread separada para não travar o runtime.'],
    ['Ler um arquivo pequeno do sysfs com `std::fs` dentro de async é…', ['Proibido', 'Tecnicamente bloqueante; tolerável se for rápido, mas `tokio::fs` ou spawn_blocking são mais corretos', 'Sempre ótimo', 'Impossível'], 1, 'O tokio::fs usa spawn_blocking por baixo.'],
    ['Qual o sintoma de bloquear o runtime?', ['Uso de memória alto', 'Outras tarefas atrasam e timeouts disparam sem motivo aparente', 'Erro de compilação', 'Nenhum'], 1, 'Uma thread presa deixa as outras tarefas dela esperando.'],
    ['Um cálculo pesado de 2 segundos numa tarefa async deve…', ['Ficar como está', 'Ir para spawn_blocking (ou rayon)', 'Usar sleep', 'Virar uma macro'], 1, 'Async é para esperar I/O, não para CPU pesado.']
  ],
  [ // threads ou async
    ['Para 10.000 conexões de rede esperando dados, o melhor é…', ['10.000 threads', 'async: muitas tarefas em poucas threads', 'Um loop sequencial', 'Processos separados'], 1, 'Tarefas async custam poucos KB; threads custam MB de pilha.'],
    ['Para 4 cálculos pesados de CPU, o melhor é…', ['async', 'Threads (ou rayon)', 'Um loop só', 'Canais'], 1, 'CPU pesado se beneficia de paralelismo real em núcleos diferentes.'],
    ['Uma CLI que lê 5 arquivos pequenos e termina precisa de async?', ['Sim, sempre', 'Não: código síncrono simples resolve', 'Só com tokio', 'Só no Windows'], 1, 'Async traz complexidade; use quando houver muita espera concorrente.'],
    ['Por que um servidor gRPC em Rust geralmente é async?', ['Por moda', 'Atende muitas requisições que passam a maior parte do tempo esperando I/O', 'Porque é mais simples', 'Porque o protobuf exige'], 1, 'É o caso de uso ideal para async.']
  ]
];
