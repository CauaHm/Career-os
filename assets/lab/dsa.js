/* Laboratório da fase 01 — exercícios práticos com testes. */
(window.CareerLabData = window.CareerLabData || {})['dsa'] = [
  {
    id: 'dsa-contar', t: 1, lang: 'rust', file: 'eventos.rs', title: 'Contar eventos por dispositivo',
    desc: 'O monitor da bancada registra um evento por linha, no formato `"dispositivo:acao"` (ex.: `"usb-1-3:conectou"`).\n\nImplemente `contar_por_dispositivo`, que devolve quantos eventos cada dispositivo teve. Linhas sem `:` devem ser ignoradas.\n\n- Use um `HashMap<String, usize>`.\n- Dica de API: `split_once(\':\')` e `entry(..).or_insert(0)`.',
    starter: `use std::collections::HashMap;

pub fn contar_por_dispositivo(linhas: &[&str]) -> HashMap<String, usize> {
    todo!()
}`,
    solution: `use std::collections::HashMap;

pub fn contar_por_dispositivo(linhas: &[&str]) -> HashMap<String, usize> {
    let mut contagem = HashMap::new();
    for linha in linhas {
        if let Some((disp, _acao)) = linha.split_once(':') {
            *contagem.entry(disp.to_string()).or_insert(0) += 1;
        }
    }
    contagem
}`,
    hint: 'Percorra as linhas; para cada uma, `if let Some((disp, _)) = linha.split_once(\':\')` e incremente `*mapa.entry(disp.to_string()).or_insert(0) += 1`.',
    tests: [
      { n: 'lista vazia', c: `assert!(contar_por_dispositivo(&[]).is_empty());` },
      { n: 'conta cada dispositivo', c: `let m = contar_por_dispositivo(&["usb-1:conectou", "bat0:alerta", "usb-1:removeu"]);
assert_eq!(m.get("usb-1"), Some(&2));
assert_eq!(m.get("bat0"), Some(&1));` },
      { n: 'ignora linhas sem dois-pontos', c: `let m = contar_por_dispositivo(&["lixo", "usb-2:conectou"]);
assert_eq!(m.len(), 1);
assert_eq!(m["usb-2"], 1);` }
    ]
  },
  {
    id: 'dsa-busca', t: 3, lang: 'rust', file: 'busca.rs', title: 'Primeira leitura acima do limite',
    desc: 'As leituras de temperatura chegam **ordenadas** (crescente). Devolva o índice da primeira leitura **maior** que `limite`, ou `None` se nenhuma passar.\n\nFaça em **O(log n)**: um dos testes usa 1 milhão de leituras.\n\n- Pode implementar a busca binária à mão ou usar `partition_point`.',
    starter: `pub fn primeira_acima(leituras: &[u32], limite: u32) -> Option<usize> {
    todo!()
}`,
    solution: `pub fn primeira_acima(leituras: &[u32], limite: u32) -> Option<usize> {
    let i = leituras.partition_point(|&x| x <= limite);
    if i < leituras.len() { Some(i) } else { None }
}`,
    hint: '`partition_point(|&x| x <= limite)` devolve a posição do primeiro elemento que NÃO satisfaz a condição, ou seja, o primeiro maior que o limite.',
    tests: [
      { n: 'encontra o primeiro acima', c: `assert_eq!(primeira_acima(&[40, 50, 60, 70], 55), Some(2));` },
      { n: 'valor igual ao limite não conta', c: `assert_eq!(primeira_acima(&[40, 55, 55, 70], 55), Some(3));` },
      { n: 'nenhum acima', c: `assert_eq!(primeira_acima(&[10, 20], 90), None);
assert_eq!(primeira_acima(&[], 1), None);` },
      { n: '1 milhão de leituras', c: `let v: Vec<u32> = (0..1_000_000).collect();
assert_eq!(primeira_acima(&v, 765_432), Some(765_433));` }
    ]
  },
  {
    id: 'dsa-ordenar', t: 4, lang: 'rust', file: 'ordenacao.rs', title: 'Ranking de baterias',
    desc: 'Ordene as baterias pela **saúde, da maior para a menor**. Em caso de empate, pelo `id` em ordem alfabética.\n\nA função recebe `&mut Vec<Bateria>` e ordena no lugar.',
    starter: `#[derive(Debug, Clone, PartialEq)]
pub struct Bateria {
    pub id: String,
    pub saude: u8,
}

pub fn ordenar(baterias: &mut Vec<Bateria>) {
    todo!()
}`,
    solution: `#[derive(Debug, Clone, PartialEq)]
pub struct Bateria {
    pub id: String,
    pub saude: u8,
}

pub fn ordenar(baterias: &mut Vec<Bateria>) {
    baterias.sort_by(|a, b| b.saude.cmp(&a.saude).then_with(|| a.id.cmp(&b.id)));
}`,
    hint: '`sort_by(|a, b| b.saude.cmp(&a.saude).then_with(|| a.id.cmp(&b.id)))`: inverter `a` e `b` deixa a ordem decrescente.',
    tests: [
      { n: 'maior saúde primeiro', c: `let mut v = vec![Bateria { id: "a".into(), saude: 50 }, Bateria { id: "b".into(), saude: 90 }];
ordenar(&mut v);
assert_eq!(v[0].id, "b");` },
      { n: 'empate ordena por id', c: `let mut v = vec![
    Bateria { id: "BAT2".into(), saude: 80 },
    Bateria { id: "BAT0".into(), saude: 80 },
    Bateria { id: "BAT1".into(), saude: 95 },
];
ordenar(&mut v);
let ids: Vec<&str> = v.iter().map(|b| b.id.as_str()).collect();
assert_eq!(ids, ["BAT1", "BAT0", "BAT2"]);` }
    ]
  },
  {
    id: 'dsa-janela', t: 7, lang: 'rust', file: 'alerta.rs', title: 'Alerta de superaquecimento',
    desc: 'Dispare alerta quando houver **`k` leituras seguidas** acima de `limite`.\n\nImplemente em uma passada (O(n)), sem olhar para trás a cada posição. Com `k == 0`, retorne `false`.',
    starter: `pub fn superaquecendo(leituras: &[f32], limite: f32, k: usize) -> bool {
    todo!()
}`,
    solution: `pub fn superaquecendo(leituras: &[f32], limite: f32, k: usize) -> bool {
    if k == 0 {
        return false;
    }
    let mut seguidas = 0;
    for &t in leituras {
        if t > limite {
            seguidas += 1;
            if seguidas >= k {
                return true;
            }
        } else {
            seguidas = 0;
        }
    }
    false
}`,
    hint: 'Guarde um contador de leituras seguidas acima do limite: some 1 quando passar, zere quando não passar e retorne `true` ao chegar em `k`.',
    tests: [
      { n: 'três seguidas disparam', c: `assert!(superaquecendo(&[70.0, 91.0, 92.0, 95.0, 60.0], 90.0, 3));` },
      { n: 'interrupção zera a contagem', c: `assert!(!superaquecendo(&[91.0, 92.0, 80.0, 93.0, 94.0], 90.0, 3));` },
      { n: 'k = 0 nunca alerta', c: `assert!(!superaquecendo(&[99.0], 90.0, 0));` },
      { n: 'sequência no final', c: `assert!(superaquecendo(&[10.0, 95.0, 96.0], 90.0, 2));` }
    ]
  },
  {
    id: 'dsa-bfs', t: 8, lang: 'rust', file: 'topologia.rs', title: 'Saltos na árvore USB',
    desc: 'A topologia USB está num grafo de adjacência (`hub → filhos`). Devolva o **menor número de saltos** de `de` até `ate`, ou `None` se não houver caminho.\n\nUse **BFS** com `VecDeque` e um conjunto de visitados (o grafo de teste tem um ciclo).',
    starter: `use std::collections::{HashMap, HashSet, VecDeque};

pub fn saltos(grafo: &HashMap<u32, Vec<u32>>, de: u32, ate: u32) -> Option<usize> {
    todo!()
}`,
    solution: `use std::collections::{HashMap, HashSet, VecDeque};

pub fn saltos(grafo: &HashMap<u32, Vec<u32>>, de: u32, ate: u32) -> Option<usize> {
    let mut fila = VecDeque::from([(de, 0usize)]);
    let mut visitados = HashSet::from([de]);
    while let Some((no, d)) = fila.pop_front() {
        if no == ate {
            return Some(d);
        }
        for &viz in grafo.get(&no).map(|v| v.as_slice()).unwrap_or(&[]) {
            if visitados.insert(viz) {
                fila.push_back((viz, d + 1));
            }
        }
    }
    None
}`,
    hint: 'Fila com `(nó, distância)`. Ao tirar um nó, se for o destino retorne a distância; senão, coloque na fila os vizinhos ainda não visitados com `distância + 1`.',
    tests: [
      { n: 'mesmo nó = 0 saltos', c: `let g = HashMap::new();
assert_eq!(saltos(&g, 1, 1), Some(0));` },
      { n: 'menor caminho', c: `let g = HashMap::from([(1, vec![2, 3]), (2, vec![4]), (3, vec![4, 5]), (4, vec![6]), (5, vec![6])]);
assert_eq!(saltos(&g, 1, 6), Some(3));` },
      { n: 'sem caminho', c: `let g = HashMap::from([(1, vec![2]), (3, vec![4])]);
assert_eq!(saltos(&g, 1, 4), None);` },
      { n: 'grafo com ciclo não trava', c: `let g = HashMap::from([(1, vec![2]), (2, vec![1, 3]), (3, vec![2])]);
assert_eq!(saltos(&g, 1, 3), Some(2));
assert_eq!(saltos(&g, 1, 9), None);` }
    ]
  }
];
