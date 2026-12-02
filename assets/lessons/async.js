/* Fase 06 — Concorrência e async em Rust */
(window.CareerLessons = window.CareerLessons || { data: {} }).data['async'] = [
  /* 0 — Threads */
  {
    d: `\`std::thread::spawn\` cria uma **thread do sistema operacional** que roda em paralelo. Ela recebe uma closure e devolve um **JoinHandle**; \`handle.join()\` espera a thread terminar e entrega o valor retornado (ou o panic dela, como \`Err\`).

Como a thread pode viver mais que a função que a criou, a closure precisa ser **\`'static\`**: não pode emprestar variáveis locais. Por isso quase sempre se usa **\`move\`**, transferindo a posse dos dados para a thread.

Alternativa moderna: **\`std::thread::scope\`** — threads com escopo garantido, que **podem emprestar** dados locais, porque o escopo só termina quando todas elas terminam.`,
    why: `Diagnósticos independentes (bateria, USB, disco) podem rodar em paralelo: o tempo total vira o do mais lento, não a soma. Para poucos trabalhos pesados de CPU ou I/O bloqueante, threads são a ferramenta mais simples.`,
    viz: { type: 'timeline' },
    ex: [
      { t: 'spawn com move e join', code: `use std::thread;

let dispositivos = vec!["BAT0".to_string(), "usb 1-2".into(), "nvme0".into()];
let handles: Vec<_> = dispositivos.into_iter().map(|d| {
    thread::spawn(move || {                 // a thread vira dona de "d"
        let ok = diagnosticar(&d);
        (d, ok)
    })
}).collect();

for h in handles {
    let (d, ok) = h.join().expect("thread entrou em panic");
    println!("{d}: {}", if ok { "ok" } else { "falha" });
}` },
      { t: 'thread::scope: emprestando sem move', code: `let leituras = vec![41.0_f32, 43.5, 88.0, 47.1];
let limite = 80.0;
let (max, acima) = std::thread::scope(|s| {
    let h1 = s.spawn(|| leituras.iter().copied().fold(f32::MIN, f32::max)); // empresta
    let h2 = s.spawn(|| leituras.iter().filter(|&&t| t > limite).count());
    (h1.join().unwrap(), h2.join().unwrap())
});` }
    ],
    key: ['`thread::spawn` + `move`; `join()` espera e devolve o resultado.', 'Closure de spawn precisa ser `\'static`.', '`thread::scope` permite emprestar dados locais.', 'Panic numa thread vira `Err` no `join`.'],
    q: { q: 'Por que `thread::spawn` costuma exigir `move`?', o: ['Para ser mais rápido', 'Porque a thread pode viver mais que a função; não pode emprestar locais', 'Porque threads não aceitam referências de jeito nenhum'], a: 1, e: 'O spawn exige `\'static`. Com `thread::scope`, emprestar é permitido.' },
    links: [['Rust Book — Threads', 'https://doc.rust-lang.org/book/ch16-01-threads.html'], ['std::thread::scope', 'https://doc.rust-lang.org/std/thread/fn.scope.html']]
  },
  /* 1 — Send e Sync */
  {
    d: `Duas traits marcadoras, implementadas automaticamente pelo compilador, garantem a segurança entre threads:

- **Send** — o valor pode ser **movido** para outra thread. Quase tudo é Send. Exceção clássica: \`Rc<T>\` (contador não atômico).
- **Sync** — o valor pode ser **compartilhado por referência** (\`&T\`) entre threads. \`T: Sync\` ⇔ \`&T: Send\`. Exceções: \`Cell\`, \`RefCell\` (mutação interior sem trava).

\`thread::spawn\` exige que a closure seja \`Send\`. Por isso \`Rc\` dentro de uma thread **não compila** — e \`Arc\` sim. É assim que o Rust transforma *data races* em **erros de compilação**: "fearless concurrency".`,
    why: `Você já acertou que Arc<Mutex<T>> é o padrão. Send/Sync explicam **por quê**: Arc é Send+Sync, Mutex torna T Sync. Quando o compilador reclamar "\`Rc<…>\` cannot be sent between threads safely", você vai saber exatamente o que trocar.`,
    viz: { type: 'tabs', title: 'Quem pode ir para outra thread?', tabs: [
      { label: 'Tabela', html: '<div class="dg"><div class="box g">String, Vec, Box<small>Send + Sync</small></div><div class="box g">Arc&lt;T&gt;<small>Send + Sync (se T: Send+Sync)</small></div><div class="box g">Mutex&lt;T&gt;<small>Send + Sync (se T: Send)</small></div><div class="box a">RefCell&lt;T&gt;<small>Send, não Sync</small></div><div class="box a">Rc&lt;T&gt;<small>nem Send nem Sync</small></div></div>' },
      { label: 'Erro clássico', code: `let cache = Rc::new(vec![1, 2, 3]);
std::thread::spawn(move || println!("{:?}", cache));
// error[E0277]: \`Rc<Vec<i32>>\` cannot be sent between threads safely`, note: 'O compilador detecta o problema antes de existir um bug.' },
      { label: 'Correção', code: `let cache = Arc::new(vec![1, 2, 3]);
let c = Arc::clone(&cache);
std::thread::spawn(move || println!("{:?}", c)).join().unwrap();`, note: 'Arc usa contador atômico: seguro entre threads.' }
    ] },
    ex: [
      { t: 'Exigindo Send + Sync em APIs', code: `use std::sync::Arc;

trait Diagnostico: Send + Sync {          // implementações podem ir para outras threads
    fn executar(&self) -> bool;
}

fn rodar_em_paralelo(itens: Vec<Arc<dyn Diagnostico>>) -> Vec<bool> {
    let hs: Vec<_> = itens.into_iter()
        .map(|d| std::thread::spawn(move || d.executar()))
        .collect();
    hs.into_iter().map(|h| h.join().unwrap()).collect()
}` }
    ],
    key: ['Send: pode ser movido entre threads.', 'Sync: pode ser compartilhado por `&` entre threads.', 'Rc não é Send; Arc é. RefCell não é Sync; Mutex é.', 'Data races viram erro de compilação.'],
    q: { q: 'Qual tipo NÃO pode ser enviado para outra thread?', o: ['Arc<String>', 'Rc<String>', 'Vec<u8>'], a: 1, e: 'Rc usa contagem não atômica; por isso não implementa Send.' },
    links: [['Rust Book — Send e Sync', 'https://doc.rust-lang.org/book/ch16-04-extensible-concurrency-sync-and-send.html'], ['Rustonomicon — Send and Sync', 'https://doc.rust-lang.org/nomicon/send-and-sync.html']]
  },
  /* 2 — Arc, Mutex, RwLock */
  {
    d: `Para várias threads **mutarem** o mesmo dado:

- **Arc<T>** dá posse compartilhada entre threads (contador atômico).
- **Mutex<T>** garante acesso exclusivo: \`lock()\` devolve um *guard*; enquanto ele existir, ninguém mais entra. O lock é liberado quando o guard sai de escopo (**RAII**).
- **RwLock<T>** permite **vários leitores ao mesmo tempo** ou **um escritor**. Bom quando leituras dominam.

Armadilhas:
- **Deadlock** — thread A segura lock 1 e espera o 2; B segura o 2 e espera o 1. Evite pegando locks sempre na mesma ordem e segurando pelo menor tempo possível.
- **Poisoning** — se uma thread dá panic segurando o Mutex, ele fica "envenenado" e \`lock()\` passa a retornar \`Err\`.
- Para contadores simples, **atomics** (\`AtomicU64\`) são mais baratos que Mutex.`,
    why: `Diagnósticos em paralelo precisam escrever no mesmo relatório e atualizar o mesmo contador de falhas. É o \`Arc<Mutex<Vec<Achado>>>\` que você já conhecia — agora com os cuidados que evitam travar a ferramenta.`,
    viz: { type: 'race' },
    ex: [
      { t: 'Relatório compartilhado', code: `use std::sync::{Arc, Mutex, atomic::{AtomicUsize, Ordering}};
use std::thread;

let achados = Arc::new(Mutex::new(Vec::<String>::new()));
let falhas = Arc::new(AtomicUsize::new(0));

let hs: Vec<_> = ["BAT0", "1-2", "nvme0"].into_iter().map(|d| {
    let (achados, falhas) = (Arc::clone(&achados), Arc::clone(&falhas));
    thread::spawn(move || {
        let ok = diagnosticar(d);                 // trabalho FORA do lock
        if !ok { falhas.fetch_add(1, Ordering::Relaxed); }
        achados.lock().unwrap().push(format!("{d}: {}", if ok { "ok" } else { "falha" }));
        // guard liberado aqui, no fim da expressão
    })
}).collect();
for h in hs { h.join().unwrap(); }
println!("{} falhas", falhas.load(Ordering::Relaxed));` , n: 'Faça o trabalho caro fora do lock e segure o guard só para a escrita.' }
    ],
    key: ['Arc = posse compartilhada; Mutex = exclusão mútua.', 'Guard libera o lock ao sair de escopo (RAII).', 'RwLock: muitos leitores ou um escritor.', 'Deadlock: ordem consistente de locks e locks curtos. Contadores: atomics.'],
    q: { q: 'Qual é uma forma comum de evitar deadlock?', o: ['Pegar os locks sempre na mesma ordem e segurá-los o mínimo possível', 'Usar mais Mutexes', 'Nunca usar join'], a: 0, e: 'Ordem consistente elimina a espera circular.' },
    links: [['Rust Book — Estado compartilhado', 'https://doc.rust-lang.org/book/ch16-03-shared-state.html'], ['std::sync::RwLock', 'https://doc.rust-lang.org/std/sync/struct.RwLock.html']]
  },
  /* 3 — Canais */
  {
    d: `"Não comunique compartilhando memória; compartilhe memória comunicando." Em vez de todo mundo mexer no mesmo dado com locks, as threads **trocam mensagens**:

\`std::sync::mpsc::channel()\` cria um par \`(Sender, Receiver)\` — *multiple producer, single consumer*. Vários produtores fazem \`tx.send(valor)\`; um consumidor faz \`rx.recv()\` (bloqueia) ou itera \`for msg in rx\`. O valor é **movido** pelo canal — sem compartilhamento.

O laço \`for msg in rx\` termina quando **todos** os Senders forem destruídos. Esquecer um \`tx\` vivo faz o consumidor esperar para sempre.

\`sync_channel(n)\` cria um canal **limitado**: \`send\` bloqueia quando está cheio (*backpressure*). Para async, use os canais do tokio (\`tokio::sync::mpsc\`).`,
    why: `O padrão produtor/consumidor encaixa perfeitamente no devdiag: threads de coleta produzem achados, uma thread de relatório consome e imprime na ordem de chegada. Sem Mutex, sem deadlock.`,
    viz: { type: 'sequence', title: 'Produtores e um consumidor', actors: ['thread bateria', 'thread usb', 'canal', 'relatório'], steps: [
      { from: 0, to: 2, label: 'tx.send(Achado BAT0)', note: 'O valor é movido para dentro do canal.' },
      { from: 1, to: 2, label: 'tx2.send(Achado 1-2)' },
      { from: 2, to: 3, label: 'rx.recv() → BAT0', kind: 'res', note: 'O consumidor recebe na ordem de chegada.' },
      { from: 2, to: 3, label: 'rx.recv() → 1-2', kind: 'res' },
      { from: 0, to: 2, label: 'drop(tx)', note: 'Produtor terminou e descarta seu Sender.' },
      { from: 1, to: 2, label: 'drop(tx2)' },
      { from: 2, to: 3, label: 'canal fechado → for termina', kind: 'res', note: 'Sem Senders vivos, o loop do consumidor acaba.' }
    ] },
    ex: [
      { t: 'Produtor/consumidor', code: `use std::sync::mpsc;
use std::thread;

let (tx, rx) = mpsc::channel::<String>();
for d in ["BAT0", "1-2", "nvme0"] {
    let tx = tx.clone();                       // um Sender por produtor
    thread::spawn(move || {
        let r = diagnosticar(d);
        tx.send(format!("{d}: {r:?}")).unwrap();
    });
}
drop(tx);                                      // IMPORTANTE: solta o Sender original

for achado in rx {                             // termina quando todos os tx morrerem
    println!("{achado}");
}` }
    ],
    key: ['Canais movem valores entre threads: sem compartilhamento.', 'mpsc: vários produtores, um consumidor.', 'O consumidor termina quando todos os Senders são destruídos.', '`sync_channel(n)` dá backpressure.'],
    q: { q: 'O `for msg in rx` nunca termina. Causa mais provável?', o: ['Algum Sender ainda está vivo (ex.: o tx original não foi dropado)', 'O canal está cheio', 'Faltou unwrap'], a: 0, e: 'O canal só fecha quando não existe mais nenhum Sender.' },
    links: [['Rust Book — Passagem de mensagens', 'https://doc.rust-lang.org/book/ch16-02-message-passing.html'], ['std::sync::mpsc', 'https://doc.rust-lang.org/std/sync/mpsc/index.html']]
  },
  /* 4 — Futures preguiçosas */
  {
    d: `Uma \`async fn\` **não executa** quando é chamada: ela devolve uma **Future**, um valor que *representa* o trabalho a ser feito. A Future só avança quando alguém a **sonda** (*poll*) — e é isso que \`.await\` faz (ou \`tokio::spawn\`, que entrega a Future ao runtime).

Quando a Future precisa esperar (rede, timer, arquivo), ela devolve \`Pending\` e registra um **waker**; o runtime aproveita para rodar outras Futures. Quando o evento acontece, o waker avisa e o runtime volta a sondá-la.

O compilador transforma cada \`async fn\` numa **máquina de estados**: cada \`.await\` é um ponto em que a função pode pausar e continuar depois — sem threads extras.`,
    why: `No teste você marcou "não sei" aqui, e é o erro mais comum ao começar com async: chamar uma função async e esquecer o \`.await\` — o compilador avisa "futures do nothing unless you \`.await\` or poll them", e nada acontece. Entender a preguiça resolve isso de vez.`,
    viz: { type: 'codestep', title: 'O que realmente acontece', stateTitle: 'Estado da Future', code: `async fn ler_bateria() -> u8 { /* espera I/O */ 87 }

let fut = ler_bateria();        // nada executou ainda!
println!("antes do await");
let pct = fut.await;            // agora roda
println!("{pct}%");`, steps: [
      { line: 2, vars: { fut: { v: 'Future (não iniciada)', s: 'borrowed' } }, note: 'Chamar a async fn só constrói a máquina de estados. Nenhuma linha dela rodou.' },
      { line: 3, vars: { fut: 'Future (não iniciada)', saída: '"antes do await"' }, note: 'Prova: isso imprime antes de qualquer coisa da função.' },
      { line: 4, vars: { fut: { v: 'poll → Pending (esperando I/O)', s: 'mut' } }, note: 'O .await sonda a Future. Ela pede I/O e devolve Pending; o runtime pode rodar outras tasks.' },
      { line: 4, vars: { fut: { v: 'poll → Ready(87)', s: '' }, pct: 87 }, note: 'O I/O terminou, o waker avisou, nova sondagem → pronta.' },
      { line: 5, vars: { pct: 87, saída: '"87%"' }, note: 'Sem o .await (ou spawn), a função nunca teria executado.' }
    ] },
    ex: [
      { t: 'O erro clássico e a correção', code: `async fn enviar_relatorio(r: &str) { /* POST para o servidor */ }

async fn finalizar(r: &str) {
    enviar_relatorio(r);          // ⚠ warning: unused implementer of Future
                                  //   nada é enviado!
    enviar_relatorio(r).await;    // ✓ executa
}

// Rodar em background sem esperar: entregue ao runtime
tokio::spawn(async move { enviar_relatorio("...").await });` }
    ],
    key: ['Chamar async fn = criar uma Future; nada roda.', '`.await` (ou `spawn`) faz a Future progredir.', 'Pending + waker: o runtime roda outras tarefas enquanto espera.', 'async fn vira máquina de estados; cada `.await` é um ponto de pausa.'],
    q: { q: 'O que acontece com `buscar_dados();` (async fn) sem .await nem spawn?', o: ['Roda em outra thread', 'Nada: só cria uma Future que é descartada', 'Bloqueia até terminar'], a: 1, e: 'Futures são preguiçosas.' },
    links: [['Rust Book — Async e await', 'https://doc.rust-lang.org/book/ch17-00-async-await.html'], ['Async Book', 'https://rust-lang.github.io/async-book/']]
  },
  /* 5 — tokio */
  {
    d: `O Rust não tem runtime async embutido; o mais usado é o **tokio**. Ele fornece:

- O **executor** que sonda Futures, com um *pool* de threads (\`multi_thread\`) ou uma thread só (\`current_thread\`).
- **I/O assíncrono** (TCP, UDP, arquivos, processos), **timers** e **canais**.
- \`#[tokio::main]\` transforma seu \`main\` num async fn com runtime.

**Tasks** (\`tokio::spawn\`) são as "threads leves" do async: custam poucos KB, e você pode ter milhares. \`spawn\` devolve um \`JoinHandle\` que pode ser aguardado. Como threads, tasks spawnadas precisam ser \`'static + Send\` — mesmas regras de \`move\` e Arc.

Regra de ouro: **nunca bloqueie dentro de async** (\`std::thread::sleep\`, I/O síncrono pesado, loops longos de CPU): você trava a thread do runtime e todas as tasks dela.`,
    why: `O serviço gRPC da próxima fase roda sobre tokio (o tonic é construído em cima dele). E o devdiag com tasks consegue diagnosticar dezenas de dispositivos com timeouts individuais, coisa difícil de fazer bem com threads puras.`,
    viz: { type: 'timeline', jobs: [{ name: 'bateria', w: 2 }, { name: 'usb', w: 6 }, { name: 'disco', w: 3 }] },
    ex: [
      { t: 'Tasks concorrentes', code: `#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let nomes = ["BAT0", "1-2", "nvme0"];
    let handles: Vec<_> = nomes.into_iter()
        .map(|n| tokio::spawn(async move { diagnosticar(n).await }))
        .collect();

    for h in handles {
        let achado = h.await?;          // JoinError se a task deu panic
        println!("{achado:?}");
    }
    Ok(())
}` },
      { t: 'Cargo.toml', lang: 'toml', code: `[dependencies]
tokio = { version = "1", features = ["full"] }` }
    ],
    key: ['tokio = executor + I/O async + timers + canais.', '`#[tokio::main]` cria o runtime.', '`tokio::spawn` cria tasks leves; exigem `\'static + Send`.', 'Nunca bloqueie dentro de async.'],
    q: { q: 'Por que `std::thread::sleep` dentro de uma task é ruim?', o: ['Não compila', 'Bloqueia a thread do runtime e trava as outras tasks dela', 'Dorme o dobro do tempo'], a: 1, e: 'Use `tokio::time::sleep(...).await`, que libera a thread enquanto espera.' },
    links: [['Tokio — tutorial', 'https://tokio.rs/tokio/tutorial'], ['tokio (docs.rs)', 'https://docs.rs/tokio']]
  },
  /* 6 — join!, select!, cancelamento */
  {
    d: `Combinando Futures:

- **\`tokio::join!(a, b, c)\`** — roda todas **concorrentemente** na mesma task e espera **todas**. Para quantidade variável: \`futures::future::join_all\` ou um \`JoinSet\`.
- **\`tokio::select!\`** — espera **a primeira** de várias Futures terminar; as outras são **descartadas** (canceladas).
- **\`JoinSet\`** — conjunto de tasks spawnadas; \`join_next().await\` pega a próxima que terminar. Ao ser dropado, aborta as restantes.

**Cancelamento em Rust async = dropar a Future.** Ela simplesmente para no último \`.await\`. Por isso, cuidado com código que deixa estado pela metade entre dois \`.await\` (*cancel safety*).`,
    why: `"Rode todos os diagnósticos, mas pare tudo se o técnico apertar Ctrl+C" é um \`select!\` entre o \`JoinSet\` e o sinal. "Mostre cada resultado assim que ficar pronto" é \`join_next\`. São exatamente os requisitos do desafio do mês.`,
    viz: { type: 'sequence', title: 'select!: quem chegar primeiro', actors: ['main', 'diagnósticos', 'Ctrl+C'], steps: [
      { from: 0, to: 1, label: 'select! { diagnosticos }', note: 'main espera o que acontecer primeiro.' },
      { from: 0, to: 2, label: 'select! { ctrl_c() }' },
      { from: 1, to: 0, label: 'bateria pronta', kind: 'res' },
      { from: 2, to: 0, label: 'sinal SIGINT!', kind: 'err', note: 'O técnico apertou Ctrl+C.' },
      { from: 0, to: 1, label: 'drop → cancela o resto', kind: 'err', note: 'Os diagnósticos pendentes são dropados no próximo ponto de await.' },
      { from: 0, to: 0, label: 'imprime parcial e sai', note: 'Relatório com o que já ficou pronto.' }
    ] },
    ex: [
      { t: 'Resultados conforme chegam + Ctrl+C', code: `use tokio::task::JoinSet;

async fn rodar_tudo(nomes: Vec<String>) -> Vec<Achado> {
    let mut set = JoinSet::new();
    for n in nomes { set.spawn(async move { diagnosticar(&n).await }); }

    let mut prontos = Vec::new();
    loop {
        tokio::select! {
            r = set.join_next() => match r {
                Some(Ok(a)) => { println!("✓ {a:?}"); prontos.push(a); }
                Some(Err(e)) => eprintln!("task falhou: {e}"),
                None => break,                         // todas terminaram
            },
            _ = tokio::signal::ctrl_c() => {
                eprintln!("interrompido: relatório parcial");
                break;                                 // set é dropado → aborta o resto
            }
        }
    }
    prontos
}` }
    ],
    key: ['`join!`: todas, concorrentemente. `select!`: a primeira, cancela as outras.', '`JoinSet`: tasks dinâmicas; `join_next` na ordem de término.', 'Cancelar = dropar a Future.', 'Pense em cancel safety entre `.await`s.'],
    q: { q: 'Em `tokio::select!`, o que acontece com as Futures que não terminaram primeiro?', o: ['Continuam rodando em background', 'São dropadas (canceladas)', 'Viram panic'], a: 1, e: 'O select fica com o primeiro ramo pronto e descarta os demais.' },
    links: [['Tokio — select', 'https://tokio.rs/tokio/tutorial/select'], ['tokio::task::JoinSet', 'https://docs.rs/tokio/latest/tokio/task/struct.JoinSet.html']]
  },
  /* 7 — Timeouts e retries */
  {
    d: `Hardware às vezes **trava**: um dispositivo que não responde não pode congelar o diagnóstico inteiro.

- **\`tokio::time::timeout(dur, fut)\`** — devolve \`Err(Elapsed)\` se a Future não terminar a tempo (e a dropa).
- **\`tokio::time::sleep(dur).await\`** — espera sem bloquear.
- **\`tokio::time::interval\`** — ticks periódicos (leituras de sensor a cada segundo).

**Retry com backoff exponencial**: tente de novo esperando 100 ms, 200 ms, 400 ms… até um limite. Some um pouco de aleatoriedade (*jitter*) quando muitos clientes tentam ao mesmo tempo. **Só repita o que é seguro repetir** (leituras sim; "formatar disco", não) e só para erros transitórios.`,
    why: `Um teste de USB que às vezes dá \`error -71\` merece 2–3 tentativas antes de ser reprovado; um sensor que não responde em 2 s deve virar "sem resposta" no relatório, não travar a bancada. Timeout + retry é o que deixa a ferramenta confiável na linha de produção.`,
    viz: { type: 'sequence', title: 'Retry com backoff e timeout', actors: ['devdiag', 'dispositivo'], steps: [
      { from: 0, to: 1, label: 'tentativa 1 (timeout 2s)' },
      { from: 1, to: 0, label: 'error -71 (transitório)', kind: 'err' },
      { from: 0, to: 0, label: 'espera 100 ms', note: 'Backoff: espera cresce a cada falha.' },
      { from: 0, to: 1, label: 'tentativa 2' },
      { from: 1, to: 0, label: 'sem resposta… timeout!', kind: 'err', note: 'tokio::time::timeout cancela após 2 s.' },
      { from: 0, to: 0, label: 'espera 200 ms' },
      { from: 0, to: 1, label: 'tentativa 3' },
      { from: 1, to: 0, label: 'Ok(dados)', kind: 'res', note: 'Sucesso registrado com "2 retries" no relatório.' }
    ] },
    ex: [
      { t: 'Helper genérico de retry', code: `use std::time::Duration;
use tokio::time::{sleep, timeout};

async fn com_retry<T, E, F, Fut>(mut tentar: F, max: u32, limite: Duration) -> Result<T, String>
where
    F: FnMut() -> Fut,
    Fut: std::future::Future<Output = Result<T, E>>,
    E: std::fmt::Display,
{
    let mut espera = Duration::from_millis(100);
    for n in 1..=max {
        match timeout(limite, tentar()).await {
            Ok(Ok(v)) => return Ok(v),
            Ok(Err(e)) if n < max => tracing::warn!(tentativa = n, "falhou: {e}"),
            Err(_) if n < max => tracing::warn!(tentativa = n, "timeout"),
            Ok(Err(e)) => return Err(format!("falhou após {max} tentativas: {e}")),
            Err(_) => return Err(format!("sem resposta após {max} tentativas")),
        }
        sleep(espera).await;
        espera *= 2;                                   // backoff exponencial
    }
    unreachable!()
}

let r = com_retry(|| ler_sensor("hwmon3"), 3, Duration::from_secs(2)).await;` }
    ],
    key: ['`timeout` impede que um dispositivo travado congele tudo.', '`sleep`/`interval` do tokio não bloqueiam.', 'Backoff exponencial (+ jitter) entre tentativas.', 'Só repita operações seguras e erros transitórios.'],
    q: { q: 'Qual operação NÃO deve ser repetida automaticamente após timeout?', o: ['Ler a temperatura', 'Gravar firmware num dispositivo', 'Listar dispositivos USB'], a: 1, e: 'Operações com efeito colateral podem ter sido parcialmente aplicadas; repetir pode piorar.' },
    links: [['tokio::time', 'https://docs.rs/tokio/latest/tokio/time/index.html'], ['AWS — Backoff e jitter', 'https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/']]
  },
  /* 8 — I/O bloqueante */
  {
    d: `Nem toda operação tem versão async. Ler o sysfs com \`std::fs\`, chamar uma lib C (libudev), fazer ioctl, ou calcular algo pesado **bloqueiam** a thread. Dentro de async isso trava o runtime.

Soluções do tokio:
- **\`tokio::task::spawn_blocking(|| ...)\`** — roda a closure num **pool de threads separado**, próprio para bloqueio, e devolve uma Future com o resultado.
- **\`tokio::fs\`** — versões async de leitura de arquivo (internamente usam spawn_blocking).
- Para CPU pesada em paralelo, **rayon** costuma ser melhor que async.

Regra prática: se uma operação pode levar mais que ~100 µs sem um \`.await\` no meio, ela não deveria rodar direto numa task.`,
    why: `Ler o sysfs é rápido na maioria das vezes, mas alguns atributos acordam o hardware e levam centenas de milissegundos (ex.: ler a bateria via EC). No devdiag async, essas leituras vão para \`spawn_blocking\` para não segurar as outras tasks.`,
    viz: { type: 'layers', title: 'Onde cada coisa deve rodar', intro: 'Clique para ver a recomendação.', layers: [
      { name: 'Esperar rede / timers / canais', tag: 'task async', c: '#6dffb0', desc: 'Use as versões async (tokio::net, tokio::time, tokio::sync). A task libera a thread enquanto espera.' },
      { name: 'Ler arquivo / sysfs / ioctl / libudev', tag: 'spawn_blocking', c: '#ffc46b', desc: 'Operações síncronas que podem demorar: <code>spawn_blocking</code> para não travar o runtime.' },
      { name: 'Cálculo pesado em lote', tag: 'rayon / threads', c: '#9d7bff', desc: 'Paralelismo de CPU: rayon (<code>par_iter</code>) ou threads dedicadas.' },
      { name: 'Loop infinito de leitura de hardware', tag: 'thread dedicada', c: '#ff6fb5', desc: 'Algo que nunca termina (monitor de um dispositivo) merece sua própria thread, comunicando via canal com o mundo async.' }
    ] },
    ex: [
      { t: 'sysfs dentro de async', code: `use std::path::PathBuf;

async fn capacidade(bat: PathBuf) -> anyhow::Result<Option<u8>> {
    let r = tokio::task::spawn_blocking(move || sysfs::ler_num::<u8>(&bat, "capacity")).await??;
    Ok(r)
}
// o primeiro ? trata o JoinError (task falhou), o segundo o erro de leitura` }
    ],
    key: ['Código síncrono demorado trava o runtime.', '`spawn_blocking` → pool de threads para bloqueio.', 'CPU pesada → rayon/threads.', 'Laços infinitos de hardware → thread dedicada + canal.'],
    q: { q: 'Onde colocar uma leitura de sysfs que pode demorar 300 ms dentro de código async?', o: ['Direto na task', 'Em spawn_blocking', 'Num select!'], a: 1, e: 'spawn_blocking roda num pool próprio, sem bloquear as threads do runtime.' },
    links: [['tokio::task::spawn_blocking', 'https://docs.rs/tokio/latest/tokio/task/fn.spawn_blocking.html'], ['Tokio — Bridging with sync code', 'https://tokio.rs/tokio/topics/bridging']]
  },
  /* 9 — Threads ou async */
  {
    d: `Não existe resposta universal. Um guia:

**Use threads quando:**
- São poucos trabalhos (dezenas), cada um longo.
- O código é majoritariamente síncrono/bloqueante (libs C, ioctl, sysfs).
- Você quer simplicidade e não precisa de I/O de rede massivo.

**Use async quando:**
- Há **muita espera** de I/O: rede, muitas conexões, muitos timers.
- Você precisa de **milhares** de operações concorrentes.
- Precisa de timeouts, cancelamento e composição (\`select!\`) finos.
- O ecossistema exige (tonic, axum, reqwest são async).

**Misturar é normal**: um serviço async (gRPC) que usa \`spawn_blocking\` ou uma thread dedicada para falar com o hardware.`,
    why: `O devdiag nasceu síncrono (CLI simples), ganha paralelismo nesta fase e vira serviço gRPC na próxima — que é async. Saber justificar a escolha em cada camada é exatamente o tipo de decisão que aparece em ADRs (fase 10).`,
    viz: { type: 'tabs', title: 'Comparando', tabs: [
      { label: 'Threads', html: '<div class="dg"><div class="box">thread = stack de MBs</div><div class="box">escalonada pelo SO</div><div class="box">bloquear é ok</div><div class="box g">simples de raciocinar</div></div>', note: 'Ótimo até dezenas/centenas de trabalhos.' },
      { label: 'Async', html: '<div class="dg"><div class="box">task = poucos KB</div><div class="box">escalonada pelo runtime</div><div class="box a">bloquear é proibido</div><div class="box g">milhares de I/Os concorrentes</div></div>', note: 'Ótimo para servidores e muita espera de I/O.' },
      { label: 'Misturando', code: `#[tokio::main]
async fn main() {
    let (tx, mut rx) = tokio::sync::mpsc::channel(64);
    // thread dedicada para o monitor do udev (API bloqueante)
    std::thread::spawn(move || {
        for ev in monitor_udev() { let _ = tx.blocking_send(ev); }
    });
    // o mundo async consome os eventos
    while let Some(ev) = rx.recv().await { tratar(ev).await; }
}`, note: 'Ponte entre mundos: thread bloqueante → canal → task async.' }
    ] },
    ex: [
      { t: 'Decisão registrada (rascunho de ADR)', lang: 'text', code: `Contexto: o devdiag precisa rodar diagnósticos com timeout por dispositivo
e, na fase 07, expor um serviço gRPC.
Decisão: core síncrono (leituras de sysfs); camada de execução async (tokio)
usando spawn_blocking para leituras; monitor udev em thread dedicada.
Consequências: core simples de testar; runtime não é bloqueado; dependência do tokio
só nas camadas de execução e serviço.` }
    ],
    key: ['Poucos trabalhos bloqueantes → threads.', 'Muita espera de I/O / milhares de operações → async.', 'Ecossistema de rede em Rust é async.', 'Misturar via spawn_blocking e canais é o normal.'],
    q: { q: 'Um serviço que mantém 5.000 conexões abertas esperando dados combina mais com…', o: ['Uma thread por conexão', 'Async com tasks', 'Um único loop síncrono'], a: 1, e: 'Tasks são baratas e ficam paradas sem custo enquanto esperam I/O.' },
    links: [['Async Book — Por que async', 'https://rust-lang.github.io/async-book/'], ['Tokio — quando não usar tokio', 'https://tokio.rs/tokio/tutorial']]
  }
];
