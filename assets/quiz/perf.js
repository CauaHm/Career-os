/* Perguntas extras da fase 11 — [pergunta, opções, índice da correta, explicação] */
(window.CareerQuizData = window.CareerQuizData || {})['perf'] = [
  [ // release e perfis
    ['Por que medir performance só com `--release`?', ['É obrigatório', 'O build de debug não otimiza e pode ser dezenas de vezes mais lento', 'O debug não roda', 'Por estilo'], 1, 'Medidas em debug enganam.'],
    ['O que `lto = true` no perfil release faz?', ['Liga logs', 'Otimiza entre crates no momento de linkar, gerando código melhor', 'Desliga testes', 'Compila mais rápido'], 1, 'Costuma deixar o binário menor e mais rápido, com build mais lento.'],
    ['`codegen-units = 1` serve para…', ['Compilar mais rápido', 'Dar ao compilador mais chances de otimizar, ao custo de build mais lento', 'Reduzir warnings', 'Ativar SIMD'], 1, 'Menos unidades = menos paralelismo na compilação, mais otimização.'],
    ['Para ter nomes de função no profiler com release, ative…', ['`debug = true` (ou `debug = "line-tables-only"`) no perfil release', '`opt-level = 0`', '`panic = "abort"`', 'Nada'], 0, 'Símbolos de debug não deixam o código mais lento.']
  ],
  [ // criterion
    ['Por que não medir com um único `Instant::now()` antes e depois?', ['É impreciso: ruído do sistema e aquecimento distorcem uma só medida', 'Não compila', 'É lento', 'É proibido'], 0, 'O criterion repete, descarta o aquecimento e faz estatística.'],
    ['Onde ficam os benchmarks do criterion?', ['src/bench.rs', 'Na pasta benches/, com `[[bench]]` e `harness = false`', 'Em tests/', 'No main'], 1, 'Rodam com `cargo bench`.'],
    ['O criterion informa que a mudança foi "within noise". Isso quer dizer…', ['Ficou 2× mais rápido', 'Não houve diferença estatisticamente relevante', 'Erro no teste', 'Ficou mais lento'], 1, 'Não comemore nem se preocupe: não mudou.'],
    ['Qual entrada usar num benchmark?', ['Sempre vazia', 'Dados realistas, como 40 dispositivos com atributos reais', 'Aleatória a cada execução', 'Só um item'], 1, 'Medir o caso real evita otimizar o caso errado.']
  ],
  [ // perf e flamegraph
    ['O que o `perf record` faz?', ['Grava o áudio', 'Amostra onde o programa está gastando CPU', 'Mede a memória', 'Testa a rede'], 1, 'Depois `perf report` ou um flamegraph mostram o resultado.'],
    ['Num flamegraph, o eixo vertical representa…', ['O tempo', 'A pilha de chamadas (quem chamou quem)', 'A memória', 'A ordem alfabética'], 1, 'A largura é o tempo; a altura, a profundidade da pilha.'],
    ['Como gerar um flamegraph de um projeto Rust facilmente?', ['`cargo flamegraph`', '`cargo fire`', '`rustc --flame`', 'Não é possível'], 0, 'A crate cargo-flamegraph usa perf por baixo.'],
    ['Uma barra larga no topo da pilha (sem filhos) indica…', ['Uma função que chama muitas outras', 'Uma função que gasta CPU ela mesma', 'Um erro', 'Código morto'], 1, 'É o melhor lugar para começar a otimizar.']
  ],
  [ // alocações e clones
    ['Qual operação tende a alocar memória?', ['Somar dois u32', 'Criar uma String com format!', 'Ler uma variável', 'Comparar números'], 1, 'Alocações em loops quentes são suspeitos comuns.'],
    ['Como evitar clonar uma String só para ler?', ['Usar `&str` na assinatura', 'Clonar sempre', 'Usar Box', 'Usar static'], 0, 'Empreste quando não precisar ser dono.'],
    ['Reaproveitar um buffer entre iterações significa…', ['Criar um novo a cada volta', 'Chamar `clear()` e reutilizar a mesma String/Vec', 'Usar mais threads', 'Desligar o cache'], 1, 'clear mantém a capacidade alocada.'],
    ['`Cow<str>` é útil quando…', ['Sempre precisa alocar', 'Na maioria das vezes dá para emprestar e só às vezes precisa de uma cópia modificada', 'Para threads', 'Para enums'], 1, 'Clone-on-write: só aloca quando precisa mudar.']
  ],
  [ // gdb/lldb
    ['Para que serve um breakpoint?', ['Acelerar o código', 'Pausar a execução numa linha para inspecionar o estado', 'Marcar erros', 'Comentar código'], 1, 'Em gdb: `break arquivo.rs:42`.'],
    ['Por que usar `rust-gdb` em vez de `gdb` puro?', ['É mais rápido', 'Ele formata tipos do Rust (Vec, String, Option) de forma legível', 'É obrigatório', 'Funciona no Windows'], 1, 'Vem com scripts de pretty-printing.'],
    ['Depois de um panic, qual comando do gdb mostra a pilha de chamadas?', ['`bt` (backtrace)', '`ls`', '`run`', '`quit`'], 0, '`frame N` seleciona um nível para inspecionar variáveis.'],
    ['Como obter o backtrace de um panic sem debugger?', ['`RUST_BACKTRACE=1`', '`RUST_LOG=trace`', '`--release`', 'Não é possível'], 0, 'Mostra a pilha no momento do panic.']
  ],
  [ // strace
    ['O que o strace mostra?', ['O uso de CPU', 'As syscalls feitas pelo processo, com argumentos e retornos', 'O código-fonte', 'Os pacotes de rede'], 1, 'Ótimo para ver arquivos abertos e erros do sistema.'],
    ['Como ver só as chamadas de abrir arquivo?', ['`strace -e trace=openat ./devdiag`', '`strace --files`', '`strace -o`', '`strace -c`'], 0, 'Mostra cada caminho tentado e se deu certo.'],
    ['Um `openat(... ) = -1 EACCES` no strace indica…', ['Arquivo inexistente', 'Permissão negada', 'Disco cheio', 'Sucesso'], 1, 'ENOENT seria "não existe".'],
    ['O que `strace -c` produz?', ['Cores', 'Um resumo com a contagem e o tempo por syscall', 'Um arquivo pcap', 'Um flamegraph'], 1, 'Mostra rapidamente quais syscalls dominam.']
  ],
  [ // tracing com spans
    ['O que é um span no tracing?', ['Uma linha de log', 'Um intervalo de tempo com nome e campos, que pode conter outros spans', 'Um erro', 'Um teste'], 1, 'Mostra quanto tempo cada etapa levou e o que estava dentro dela.'],
    ['Como instrumentar uma função inteira com um span?', ['`#[tracing::instrument]`', '`#[test]`', '`#[derive(Span)]`', '`span!()` no main'], 0, 'Os argumentos viram campos do span automaticamente.'],
    ['Num span, "busy" alto e "idle" baixo indicam…', ['Esperando I/O', 'Trabalho de CPU', 'Deadlock', 'Rede lenta'], 1, 'Idle alto é espera; busy alto é processamento.'],
    ['Por que spans são melhores que logs soltos para medir etapas?', ['Usam menos memória', 'Mostram duração e hierarquia (quem está dentro de quem)', 'São mais coloridos', 'Não são melhores'], 1, 'Dá para ver a árvore de tempo de uma requisição.']
  ],
  [ // memória
    ['O que o heaptrack mostra?', ['O uso de CPU', 'Onde e quanto o programa aloca memória ao longo do tempo', 'A rede', 'O disco'], 1, 'Identifica picos e vazamentos de alocação.'],
    ['Em Rust seguro, um vazamento de memória ainda pode acontecer com…', ['Vec', 'Ciclos de Rc (ou `mem::forget`, `Box::leak`)', 'String', 'Option'], 1, 'O contador de um ciclo de Rc nunca chega a zero.'],
    ['Uma memória que só cresce num serviço de longa duração sugere…', ['Tudo normal', 'Algo acumulando sem limite: cache sem limite, canal sem consumidor, Vec global', 'Um bug no kernel', 'Disco cheio'], 1, 'Procure coleções que nunca são esvaziadas.'],
    ['O valgrind é especialmente útil para…', ['Achar erros de memória em código unsafe ou FFI', 'Formatar código', 'Medir rede', 'Compilar mais rápido'], 0, 'Em Rust seguro esses erros não acontecem; no FFI, sim.']
  ],
  [ // deadlock
    ['Quais são os sintomas de deadlock?', ['Uso de CPU alto e erro', 'Programa parado, sem uso de CPU, sem progresso', 'Mensagens de panic', 'Memória crescendo rápido'], 1, 'As threads estão esperando umas pelas outras.'],
    ['Qual condição clássica causa deadlock com dois locks?', ['Duas threads travando os locks em ordens diferentes', 'Usar RwLock', 'Usar Arc', 'Ler variável'], 0, 'Thread 1 tem A e quer B; thread 2 tem B e quer A.'],
    ['Em async, um erro comum que trava tudo é…', ['Usar join!', 'Segurar um `std::sync::MutexGuard` através de um `.await`', 'Usar spawn', 'Usar timeout'], 1, 'Libere o guard antes do await ou use o Mutex do tokio.'],
    ['Como ver onde as threads de um processo estão paradas?', ['`gdb -p PID` e `thread apply all bt`', '`ls /proc`', '`ping`', '`top -H` sozinho'], 0, 'Mostra a pilha de cada thread esperando.']
  ],
  [ // documentar diagnóstico
    ['O que um relatório de performance deve ter?', ['Só a conclusão', 'Hipótese, como mediu, números antes/depois, mudança feita e trade-offs', 'Só os gráficos', 'Só o código'], 1, 'Assim outra pessoa consegue reproduzir e confiar.'],
    ['Por que registrar o hardware e a versão usados?', ['Por formalidade', 'Resultados mudam entre máquinas; sem contexto, os números não se comparam', 'É obrigatório', 'Para o marketing'], 1, 'Contexto torna a medição reprodutível.'],
    ['Uma otimização deixou 5% mais rápido e o código muito mais complexo. O que fazer?', ['Sempre aceitar', 'Avaliar se o ganho importa para o usuário antes de aceitar a complexidade', 'Sempre recusar', 'Apagar os testes'], 1, 'Performance é trade-off com manutenção.'],
    ['Onde guardar um diagnóstico de performance importante?', ['No chat', 'Num documento no repositório (ou ADR), ligado ao PR', 'Na memória', 'Num post-it'], 1, 'Quem investigar de novo encontra o histórico.']
  ]
];
