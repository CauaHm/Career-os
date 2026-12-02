/* Laboratório da fase 06 — exercícios práticos com testes. */
(window.CareerLabData = window.CareerLabData || {})['async'] = [
  {
    id: 'as-threads', t: 0, lang: 'rust', file: 'paralelo.rs', title: 'Diagnósticos em threads',
    desc: 'Cada diagnóstico demora (simulado com `sleep`). Rode **todos em paralelo**, uma thread por item, e devolva os resultados **na mesma ordem** da entrada.\n\nUm dos testes mede o tempo: 4 diagnósticos de 150 ms precisam terminar em menos de 450 ms.',
    starter: `use std::thread;
use std::time::Duration;

pub fn diagnosticar(id: u32) -> String {
    thread::sleep(Duration::from_millis(150));
    format!("disp-{id}: ok")
}

pub fn todos_em_paralelo(ids: Vec<u32>) -> Vec<String> {
    // hoje roda um depois do outro: deixe em paralelo
    ids.into_iter().map(diagnosticar).collect()
}`,
    solution: `use std::thread;
use std::time::Duration;

pub fn diagnosticar(id: u32) -> String {
    thread::sleep(Duration::from_millis(150));
    format!("disp-{id}: ok")
}

pub fn todos_em_paralelo(ids: Vec<u32>) -> Vec<String> {
    let handles: Vec<_> = ids.into_iter().map(|id| thread::spawn(move || diagnosticar(id))).collect();
    handles.into_iter().map(|h| h.join().unwrap()).collect()
}`,
    hint: 'Primeiro crie todas as threads (`thread::spawn(move || diagnosticar(id))`) guardando os handles; só depois faça `join()` em cada um, na ordem.',
    tests: [
      { n: 'resultados na ordem', c: `assert_eq!(todos_em_paralelo(vec![3, 1, 2]), vec!["disp-3: ok", "disp-1: ok", "disp-2: ok"]);` },
      { n: 'roda em paralelo (< 450 ms)', c: `let t = std::time::Instant::now();
let r = todos_em_paralelo(vec![1, 2, 3, 4]);
assert_eq!(r.len(), 4);
assert!(t.elapsed() < std::time::Duration::from_millis(450), "demorou {:?}", t.elapsed());` }
    ]
  },
  {
    id: 'as-canais', t: 3, lang: 'rust', file: 'canal.rs', title: 'Produtores e consumidor com mpsc',
    desc: 'Cada porta USB tem uma thread produtora que envia `n` eventos `"porta-P:evento-E"` por um canal. O consumidor (a thread principal) recebe **todos** e devolve a lista **ordenada**.\n\nO loop do consumidor deve terminar sozinho quando todos os produtores acabarem (sem contar mensagens).',
    starter: `use std::sync::mpsc;
use std::thread;

pub fn coletar(portas: u32, n: u32) -> Vec<String> {
    todo!()
}`,
    solution: `use std::sync::mpsc;
use std::thread;

pub fn coletar(portas: u32, n: u32) -> Vec<String> {
    let (tx, rx) = mpsc::channel();
    for p in 1..=portas {
        let tx = tx.clone();
        thread::spawn(move || {
            for e in 1..=n {
                tx.send(format!("porta-{p}:evento-{e}")).unwrap();
            }
        });
    }
    drop(tx);
    let mut todos: Vec<String> = rx.into_iter().collect();
    todos.sort();
    todos
}`,
    hint: 'Clone o `tx` para cada thread e **descarte o original** com `drop(tx)` antes de ler: o `rx.into_iter()` só termina quando não sobra nenhum Sender vivo.',
    tests: [
      { n: 'recebe todos os eventos', c: `let v = coletar(3, 4);
assert_eq!(v.len(), 12);` },
      { n: 'ordenados', c: `let v = coletar(2, 2);
assert_eq!(v, vec!["porta-1:evento-1", "porta-1:evento-2", "porta-2:evento-1", "porta-2:evento-2"]);` },
      { n: 'zero portas', c: `assert!(coletar(0, 5).is_empty());` }
    ]
  },
  {
    id: 'as-mutex', t: 2, lang: 'rust', file: 'contador.rs', title: 'Contador compartilhado com Arc<Mutex>',
    desc: 'Várias threads registram eventos num **mesmo contador**. Complete `contar_eventos` usando `Arc<Mutex<usize>>` para que o total final seja exato (`threads × por_thread`), sem condição de corrida.',
    starter: `use std::sync::{Arc, Mutex};
use std::thread;

pub fn contar_eventos(threads: usize, por_thread: usize) -> usize {
    todo!()
}`,
    solution: `use std::sync::{Arc, Mutex};
use std::thread;

pub fn contar_eventos(threads: usize, por_thread: usize) -> usize {
    let total = Arc::new(Mutex::new(0usize));
    let handles: Vec<_> = (0..threads)
        .map(|_| {
            let total = Arc::clone(&total);
            thread::spawn(move || {
                for _ in 0..por_thread {
                    *total.lock().unwrap() += 1;
                }
            })
        })
        .collect();
    for h in handles {
        h.join().unwrap();
    }
    let v = *total.lock().unwrap();
    v
}`,
    hint: '`let total = Arc::new(Mutex::new(0))`; em cada thread, `Arc::clone(&total)` e `*total.lock().unwrap() += 1`. Faça `join` de todas antes de ler o valor final.',
    tests: [
      { n: 'total exato', c: `assert_eq!(contar_eventos(8, 1000), 8000);` },
      { n: 'uma thread', c: `assert_eq!(contar_eventos(1, 5), 5);` },
      { n: 'sem threads', c: `assert_eq!(contar_eventos(0, 100), 0);` }
    ]
  },
  {
    id: 'as-timeout', t: 7, lang: 'rust', file: 'timeout.rs', title: 'Timeout com tokio',
    desc: 'Um dispositivo pode travar. Implemente `ler_com_timeout`, que espera a leitura (`ler_lento`) por no máximo `limite_ms`. Se estourar, devolva `Err("timeout")`.\n\nUse `tokio::time::timeout`. Os testes criam o runtime do tokio para você.',
    starter: `use std::time::Duration;

pub async fn ler_lento(atraso_ms: u64) -> u32 {
    tokio::time::sleep(Duration::from_millis(atraso_ms)).await;
    42
}

pub async fn ler_com_timeout(atraso_ms: u64, limite_ms: u64) -> Result<u32, &'static str> {
    todo!()
}`,
    solution: `use std::time::Duration;

pub async fn ler_lento(atraso_ms: u64) -> u32 {
    tokio::time::sleep(Duration::from_millis(atraso_ms)).await;
    42
}

pub async fn ler_com_timeout(atraso_ms: u64, limite_ms: u64) -> Result<u32, &'static str> {
    tokio::time::timeout(Duration::from_millis(limite_ms), ler_lento(atraso_ms))
        .await
        .map_err(|_| "timeout")
}`,
    hint: '`tokio::time::timeout(Duration::from_millis(limite_ms), ler_lento(atraso_ms)).await` devolve `Result<u32, Elapsed>`; troque o erro com `map_err(|_| "timeout")`.',
    tests: [
      { n: 'responde a tempo', c: `let rt = tokio::runtime::Runtime::new().unwrap();
assert_eq!(rt.block_on(ler_com_timeout(20, 500)), Ok(42));` },
      { n: 'estoura o limite', c: `let rt = tokio::runtime::Runtime::new().unwrap();
let t = std::time::Instant::now();
assert_eq!(rt.block_on(ler_com_timeout(2000, 100)), Err("timeout"));
assert!(t.elapsed() < std::time::Duration::from_millis(1000), "não respeitou o limite");` }
    ]
  },
  {
    id: 'as-join', t: 6, lang: 'rust', file: 'concorrente.rs', title: 'Vários diagnósticos async ao mesmo tempo',
    desc: 'Rode os diagnósticos assíncronos **concorrentemente** e devolva os resultados na ordem dos ids.\n\nUm teste mede o tempo: 5 diagnósticos de 120 ms precisam terminar em menos de 400 ms. Dica: `futures::future::join_all` (a crate `futures` está disponível) ou `tokio::task::JoinSet`.',
    starter: `use std::time::Duration;

pub async fn diagnosticar(id: u32) -> String {
    tokio::time::sleep(Duration::from_millis(120)).await;
    format!("{id}:ok")
}

pub async fn todos(ids: Vec<u32>) -> Vec<String> {
    let mut out = Vec::new();
    for id in ids {
        out.push(diagnosticar(id).await); // um de cada vez
    }
    out
}`,
    solution: `use std::time::Duration;

pub async fn diagnosticar(id: u32) -> String {
    tokio::time::sleep(Duration::from_millis(120)).await;
    format!("{id}:ok")
}

pub async fn todos(ids: Vec<u32>) -> Vec<String> {
    futures::future::join_all(ids.into_iter().map(diagnosticar)).await
}`,
    hint: 'Crie todas as futures sem dar `await` uma por uma e espere todas juntas: `futures::future::join_all(ids.into_iter().map(diagnosticar)).await` (mantém a ordem).',
    tests: [
      { n: 'ordem preservada', c: `let rt = tokio::runtime::Runtime::new().unwrap();
assert_eq!(rt.block_on(todos(vec![7, 3, 9])), vec!["7:ok", "3:ok", "9:ok"]);` },
      { n: 'concorrente (< 400 ms)', c: `let rt = tokio::runtime::Runtime::new().unwrap();
let t = std::time::Instant::now();
let r = rt.block_on(todos(vec![1, 2, 3, 4, 5]));
assert_eq!(r.len(), 5);
assert!(t.elapsed() < std::time::Duration::from_millis(400), "demorou {:?}", t.elapsed());` }
    ]
  }
];
