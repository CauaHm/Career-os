/* Fase 01 — Estruturas de dados e algoritmos */
(window.CareerLessons = window.CareerLessons || { data: {} }).data['dsa'] = [
  /* 0 — Big-O */
  {
    d: `**Big-O** é uma forma de descrever como o custo de um algoritmo cresce quando a entrada cresce. Não mede segundos — mede a *forma da curva*. Se você dobra a quantidade de dados, o tempo dobra? Quadruplica? Fica igual?

- **O(1)** — constante: acessar \`v[3]\`, buscar uma chave num HashMap.
- **O(log n)** — logarítmico: busca binária; a cada passo descarta metade.
- **O(n)** — linear: percorrer um Vec inteiro uma vez.
- **O(n log n)** — ordenar com um bom algoritmo (o \`sort()\` do Rust).
- **O(n²)** — dois loops aninhados sobre os mesmos dados.

Constantes e termos menores são ignorados: O(2n + 10) é só O(n). O que importa é o termo que domina quando n fica grande.`,
    why: `Uma ferramenta de diagnóstico lê centenas de dispositivos, milhares de linhas de log e às vezes milhões de amostras de sensores. Um loop O(n²) que parece instantâneo com 100 linhas de \`dmesg\` vira segundos com 100 mil linhas. Saber estimar o custo **antes** de escrever é o que separa "funciona na minha máquina" de "funciona no log de 2 GB do cliente".`,
    viz: { type: 'bigo' },
    ex: [
      { t: 'O(n²) escondido vs O(n)', lang: 'rust', code: `// Encontrar dispositivos duplicados: O(n²)
fn duplicados_lento(ids: &[String]) -> Vec<String> {
    let mut dup = Vec::new();
    for i in 0..ids.len() {
        for j in (i + 1)..ids.len() {          // loop dentro de loop
            if ids[i] == ids[j] { dup.push(ids[i].clone()); }
        }
    }
    dup
}

// Mesma coisa em O(n) com um HashSet
use std::collections::HashSet;
fn duplicados(ids: &[String]) -> Vec<String> {
    let mut vistos = HashSet::new();
    ids.iter().filter(|id| !vistos.insert(*id)).cloned().collect()
}`, n: `\`insert\` devolve \`false\` quando o item já existia — então o filtro pega exatamente os repetidos, numa passada só.` }
    ],
    key: [
      'Big-O descreve **crescimento**, não tempo absoluto.',
      'Loop dentro de loop sobre os mesmos dados costuma ser O(n²).',
      'Ignore constantes: O(3n) = O(n). Foque no termo dominante.',
      'Pergunte sempre: "e se a entrada for 1000× maior?"'
    ],
    q: { q: 'Uma função percorre um Vec de n itens e, para cada um, faz uma busca binária em outro Vec ordenado de n itens. Qual a complexidade?', o: ['O(n)', 'O(n log n)', 'O(n²)'], a: 1, e: 'n iterações × O(log n) cada busca = O(n log n).' },
    links: [['Coleções da std: quando usar cada uma', 'https://doc.rust-lang.org/std/collections/index.html'], ['Exercism — trilha de Rust', 'https://exercism.org/tracks/rust']]
  },
  /* 1 — Coleções */
  {
    d: `A biblioteca padrão do Rust tem poucas coleções, e cada uma resolve um problema específico:

- **Vec<T>** — lista contígua na memória. Acesso por índice O(1), \`push\` no fim O(1) amortizado. É a escolha padrão.
- **VecDeque<T>** — fila de duas pontas (buffer circular). \`push_front\`/\`pop_front\` em O(1). Use para filas.
- **HashMap<K, V>** — chave → valor, busca O(1) em média, **sem ordem**.
- **HashSet<T>** — conjunto sem repetição, "isso já existe?" em O(1).
- **BTreeMap<K, V>** — chave → valor **ordenado** pela chave, operações O(log n). Bom quando você precisa iterar em ordem ou buscar por faixa (\`range\`).

Regra prática da própria documentação do Rust: comece com Vec ou HashMap, e só troque quando houver um motivo concreto.`,
    why: `No devdiag: um **Vec** guarda a lista de dispositivos encontrados; um **HashMap** indexa dispositivos pelo caminho no sysfs (\`/sys/class/power_supply/BAT0\` → dados); um **VecDeque** vira a fila de eventos do udev; um **BTreeMap** guarda leituras de sensor por timestamp, para pegar "tudo entre 10:00 e 10:05" com \`range\`.`,
    viz: { type: 'tabs', title: 'Qual coleção usar?', tabs: [
      { label: 'Vec', html: '<div class="dg"><div class="box">[0] BAT0</div><div class="box">[1] usb1</div><div class="box">[2] nvme0</div><div class="box">[3] …</div></div>', note: 'Memória contígua: ótimo para percorrer e acessar por índice. Inserir no meio é O(n) (desloca tudo).' },
      { label: 'VecDeque', html: '<div class="dg"><span class="arr">entra →</span><div class="box v">evento 4</div><div class="box v">evento 3</div><div class="box v">evento 2</div><span class="arr">→ sai</span></div>', note: 'Buffer circular: insere e remove nas duas pontas em O(1). Perfeito para filas de eventos.' },
      { label: 'HashMap', html: '<div class="dg"><div class="col"><div class="box a">"BAT0"</div><div class="box a">"usb1"</div></div><span class="arr">→ hash →</span><div class="col"><div class="box">Bateria { 87% }</div><div class="box">Usb { 2.0 }</div></div></div>', note: 'Busca por chave em O(1) médio. A ordem de iteração não é garantida.' },
      { label: 'BTreeMap', html: '<div class="dg"><div class="box g">10:00 → 41°C</div><div class="box g">10:01 → 43°C</div><div class="box g">10:02 → 47°C</div></div>', note: 'Mantém as chaves ordenadas: iterar em ordem e buscar faixas com <code>range(a..b)</code>.' }
    ] },
    ex: [
      { t: 'Cada coleção no seu papel', code: `use std::collections::{BTreeMap, HashMap, VecDeque};

let mut dispositivos: Vec<String> = vec!["BAT0".into(), "usb1".into()];
dispositivos.push("nvme0".into());

let mut por_nome: HashMap<String, u8> = HashMap::new();
por_nome.insert("BAT0".into(), 87);              // carga em %
if let Some(carga) = por_nome.get("BAT0") {
    println!("bateria em {carga}%");
}

let mut eventos: VecDeque<&str> = VecDeque::new();
eventos.push_back("add usb1");
eventos.push_back("remove usb1");
while let Some(ev) = eventos.pop_front() { println!("processando {ev}"); }

let mut temperatura: BTreeMap<u32, f32> = BTreeMap::new(); // segundo → °C
temperatura.insert(600, 41.0);
temperatura.insert(660, 43.5);
for (t, c) in temperatura.range(600..=630) { println!("{t}s: {c}°C"); }` }
    ],
    key: ['Na dúvida, **Vec**. Precisa buscar por chave? **HashMap**.', 'Fila → **VecDeque**, não Vec com `remove(0)` (que é O(n)).', 'Precisa de ordem ou faixas → **BTreeMap/BTreeSet**.', 'HashMap não tem ordem de iteração garantida.'],
    q: { q: 'Você precisa processar eventos de USB na ordem em que chegam, removendo do início. Qual coleção?', o: ['Vec com remove(0)', 'VecDeque com pop_front', 'HashMap'], a: 1, e: '`remove(0)` num Vec desloca todos os itens (O(n)). VecDeque faz pop_front em O(1).' },
    links: [['std::collections (guia oficial)', 'https://doc.rust-lang.org/std/collections/index.html'], ['Rust Book — HashMap', 'https://doc.rust-lang.org/book/ch08-03-hash-maps.html']]
  },
  /* 2 — HashMap por dentro */
  {
    d: `Um HashMap é um array de **buckets**. Para guardar uma chave:

1. Calcula-se o **hash** da chave — um número derivado do conteúdo.
2. \`hash % número_de_buckets\` decide em qual bucket ela vai.
3. O par (chave, valor) é guardado ali.

Para buscar, faz o mesmo cálculo e olha só aquele bucket. Por isso é O(1) **em média**. Quando duas chaves caem no mesmo bucket temos uma **colisão**; o mapa compara as chaves daquele bucket uma a uma. Quando o mapa enche, ele cresce e redistribui tudo (*rehash*) — por isso \`HashMap::with_capacity(n)\` ajuda quando você já sabe o tamanho.

O Rust usa por padrão o hash **SipHash**, resistente a ataques que forçam colisões. Para chaves serem usadas num HashMap, o tipo precisa implementar \`Hash\` e \`Eq\` — normalmente com \`#[derive(Hash, PartialEq, Eq)]\`.`,
    why: `Você vai indexar dispositivos por identificadores como \`"1-1.4:1.0"\` (caminho USB) ou pares (vendor, product). Entender o hash explica por que uma struct sua precisa de \`#[derive(Hash, Eq)]\` para virar chave, e por que iterar um HashMap dá uma ordem "aleatória" nos relatórios — se a ordem importa no relatório, ordene antes ou use BTreeMap.`,
    viz: { type: 'hashmap', keys: ['BAT0', 'usb1', 'nvme0', 'hwmon2', 'AC'] },
    ex: [
      { t: 'Struct como chave', code: `use std::collections::HashMap;

#[derive(Debug, Hash, PartialEq, Eq, Clone, Copy)]
struct UsbId { vendor: u16, product: u16 }

let mut nomes: HashMap<UsbId, &str> = HashMap::with_capacity(64);
nomes.insert(UsbId { vendor: 0x046d, product: 0xc52b }, "Logitech Receiver");

let id = UsbId { vendor: 0x046d, product: 0xc52b };
match nomes.get(&id) {
    Some(n) => println!("{n}"),
    None => println!("dispositivo desconhecido {:04x}:{:04x}", id.vendor, id.product),
}

// entry: inserir ou atualizar sem buscar duas vezes
let mut contagem: HashMap<&str, u32> = HashMap::new();
for driver in ["usbhid", "xhci_hcd", "usbhid"] {
    *contagem.entry(driver).or_insert(0) += 1;
}` , n: 'A API `entry` evita o padrão "get, se não existir insert" e faz uma única busca.' }
    ],
    key: ['hash(chave) % buckets → posição. Buscar = recalcular e olhar 1 bucket.', 'Colisões deixam o bucket mais lento; um bom hash as mantém raras.', 'Chave precisa de `Hash + Eq` (use derive).', 'Use `entry()` para contar/agrupar e `with_capacity` quando souber o tamanho.'],
    q: { q: 'Por que a ordem de iteração de um HashMap parece aleatória?', o: ['Porque os itens são guardados pela posição do hash, não pela ordem de inserção', 'Porque o Rust embaralha de propósito a cada leitura', 'É um bug conhecido'], a: 0, e: 'A posição vem do hash da chave. Para ordem previsível use BTreeMap ou ordene as chaves.' },
    links: [['std::collections::HashMap', 'https://doc.rust-lang.org/std/collections/struct.HashMap.html'], ['Rust Book — HashMap', 'https://doc.rust-lang.org/book/ch08-03-hash-maps.html']]
  },
  /* 3 — Busca */
  {
    d: `**Busca linear** olha item por item: O(n), funciona em qualquer lista.

**Busca binária** só funciona em dados **ordenados**: compara com o meio e descarta metade a cada passo. Com 1 milhão de itens são no máximo ~20 comparações (log₂ 1.000.000 ≈ 20).

Em Rust, slices e Vecs têm \`binary_search\`, que devolve \`Ok(índice)\` se achou ou \`Err(posição)\` com o lugar onde o item deveria entrar para manter a ordem — útil para inserir ordenado.

Atenção: ordenar custa O(n log n). Só vale a pena ordenar para fazer **muitas** buscas. Para uma busca só, a linear é mais barata.`,
    why: `Tabelas de referência — limites de temperatura por modelo, IDs de vendor PCI, faixas de tensão aceitáveis para uma bateria — são lidas uma vez e consultadas milhares de vezes. Guardá-las ordenadas e usar \`binary_search\` (ou \`partition_point\` para faixas) deixa o diagnóstico rápido mesmo com tabelas grandes.`,
    viz: { type: 'bsearch' },
    ex: [
      { t: 'binary_search e partition_point', code: `// IDs de vendor PCI conhecidos, mantidos ORDENADOS
let vendors: Vec<u16> = vec![0x1002, 0x10de, 0x10ec, 0x14e4, 0x8086];

match vendors.binary_search(&0x10ec) {
    Ok(i) => println!("conhecido, índice {i}"),
    Err(pos) => println!("desconhecido; entraria na posição {pos}"),
}

// Primeira leitura de temperatura acima de 80°C (vetor ordenado)
let leituras = [35.0, 41.5, 60.2, 78.9, 81.3, 92.0_f32];
let idx = leituras.partition_point(|&t| t <= 80.0);
println!("{} leituras acima de 80°C", leituras.len() - idx);` }
    ],
    key: ['Linear: O(n), qualquer ordem. Binária: O(log n), exige ordenação.', '`binary_search` → `Ok(i)` ou `Err(posição de inserção)`.', '`partition_point` acha a fronteira de uma condição em dados ordenados.', 'Ordenar para uma única busca não compensa.'],
    q: { q: 'Quantas comparações, no máximo, uma busca binária faz em 1.024 itens?', o: ['10–11', '512', '1.024'], a: 0, e: 'log₂ 1024 = 10: cada passo corta metade (mais um passo para confirmar).' },
    links: [['slice::binary_search', 'https://doc.rust-lang.org/std/primitive.slice.html#method.binary_search'], ['slice::partition_point', 'https://doc.rust-lang.org/std/primitive.slice.html#method.partition_point']]
  },
  /* 4 — Ordenação */
  {
    d: `Ordenar é uma das operações mais comuns em relatórios. O Rust oferece:

- **\`sort()\`** — estável, O(n log n). Itens iguais mantêm a ordem original.
- **\`sort_unstable()\`** — não garante estabilidade, mas costuma ser mais rápido e não aloca memória extra.
- **\`sort_by_key(|x| chave)\`** — ordena por um campo.
- **\`sort_by(|a, b| ...)\`** — comparação customizada, devolvendo \`Ordering\`.

**Estabilidade** importa quando você ordena em etapas: ordene por nome e depois (de forma estável) por status — dentro de cada status, os nomes continuam em ordem.

Floats (\`f32\`, \`f64\`) não implementam \`Ord\` por causa do NaN; use \`sort_by(|a, b| a.total_cmp(b))\`.`,
    why: `Relatórios do devdiag: dispositivos com falha primeiro, depois por nome; baterias ordenadas por desgaste (capacidade atual / capacidade de fábrica). E as leituras de sensor são \`f32\` — você vai esbarrar na questão do NaN logo no primeiro dia.`,
    viz: { type: 'sort' },
    ex: [
      { t: 'Ordenando um relatório', code: `#[derive(Debug)]
struct Item { nome: String, falhou: bool, desgaste: f32 }

let mut itens = vec![
    Item { nome: "BAT0".into(), falhou: false, desgaste: 0.18 },
    Item { nome: "nvme0".into(), falhou: true, desgaste: 0.02 },
    Item { nome: "BAT1".into(), falhou: true, desgaste: 0.41 },
];

// falhas primeiro (true antes de false), depois por nome
itens.sort_by_key(|i| (!i.falhou, i.nome.clone()));

// maior desgaste primeiro — f32 precisa de total_cmp
itens.sort_by(|a, b| b.desgaste.total_cmp(&a.desgaste));` , n: 'Tuplas comparam elemento a elemento, o que facilita ordenar por vários critérios de uma vez.' }
    ],
    key: ['`sort` é estável; `sort_unstable` é mais rápido e não aloca.', 'Vários critérios: chave em tupla `(a, b)`.', 'Floats: `total_cmp`, porque `f32` não é `Ord`.', 'Para ordem decrescente: inverta a comparação ou use `std::cmp::Reverse`.'],
    q: { q: 'Por que `vec_de_f32.sort()` não compila?', o: ['f32 não implementa Ord por causa do NaN', 'Vec de f32 não pode ser mutável', 'sort só funciona com String'], a: 0, e: 'NaN não é comparável com nada, então floats só têm PartialOrd. Use `sort_by(|a, b| a.total_cmp(b))`.' },
    links: [['slice::sort', 'https://doc.rust-lang.org/std/primitive.slice.html#method.sort'], ['std::cmp::Reverse', 'https://doc.rust-lang.org/std/cmp/struct.Reverse.html']]
  },
  /* 5 — Pilha e fila */
  {
    d: `**Pilha (stack)** — LIFO, *last in, first out*: o último a entrar é o primeiro a sair. Em Rust, um \`Vec\` com \`push\` e \`pop\` já é uma pilha perfeita.

**Fila (queue)** — FIFO, *first in, first out*: atende na ordem de chegada. Use \`VecDeque\` com \`push_back\` e \`pop_front\`.

Ambas devolvem \`Option\`: \`pop()\` retorna \`None\` quando está vazia, então o padrão \`while let Some(x) = pilha.pop()\` é idiomático.

Onde aparecem: pilha em "desfazer", em DFS e na própria pilha de chamadas de funções; fila em BFS, processamento de eventos e filas de trabalho.`,
    why: `Eventos do udev (dispositivo conectado, removido, mudou) chegam em sequência e precisam ser processados **na ordem** — fila. Já para percorrer a árvore de diretórios do \`/sys/devices\` sem recursão, você usa uma pilha de caminhos a visitar.`,
    viz: { type: 'stackqueue' },
    ex: [
      { t: 'Percorrer /sys/devices sem recursão (pilha)', code: `use std::fs;
use std::path::PathBuf;

let mut pilha = vec![PathBuf::from("/sys/devices")];
let mut com_uevent = 0;

while let Some(dir) = pilha.pop() {
    let Ok(entradas) = fs::read_dir(&dir) else { continue };
    for e in entradas.flatten() {
        let p = e.path();
        if p.file_name().is_some_and(|n| n == "uevent") { com_uevent += 1; }
        // read_dir não segue o tipo do symlink; evitamos loops checando is_symlink
        if p.is_dir() && !p.is_symlink() { pilha.push(p); }
    }
}
println!("{com_uevent} dispositivos com uevent");` , n: 'O sysfs tem muitos symlinks que formam ciclos; pular symlinks evita loop infinito.' }
    ],
    key: ['Pilha = `Vec` (`push`/`pop`), LIFO.', 'Fila = `VecDeque` (`push_back`/`pop_front`), FIFO.', '`while let Some(x) = c.pop()` é o laço idiomático.', 'Recursão profunda pode virar loop com pilha explícita.'],
    q: { q: 'Qual estrutura garante que eventos de dispositivo sejam tratados na ordem de chegada?', o: ['Pilha (Vec)', 'Fila (VecDeque)', 'HashSet'], a: 1, e: 'FIFO: o primeiro a chegar é o primeiro processado.' },
    links: [['std::collections::VecDeque', 'https://doc.rust-lang.org/std/collections/struct.VecDeque.html'], ['std::vec::Vec', 'https://doc.rust-lang.org/std/vec/struct.Vec.html']]
  },
  /* 6 — Recursão vs iteração */
  {
    d: `Uma função **recursiva** chama a si mesma com um problema menor até chegar num **caso base**. É natural para estruturas que se repetem: árvores, diretórios, expressões.

O custo: cada chamada ocupa um pedaço da **pilha de chamadas** (stack). Recursão muito profunda pode estourar a pilha (*stack overflow*) — a thread principal do Rust costuma ter 8 MB. O Rust **não garante** otimização de chamada de cauda.

A versão **iterativa** usa um loop e, quando precisa "lembrar caminhos", uma pilha explícita no heap (um Vec). Regra prática: recursão para clareza quando a profundidade é pequena e conhecida (ex.: árvore de dispositivos); iteração quando a profundidade depende de dados externos.`,
    why: `A árvore de dispositivos (PCI → hub USB → dispositivo → interface) raramente passa de ~10 níveis, então recursão deixa o código limpo. Já processar um log enorme ou um grafo vindo de fora deve ser iterativo, para nunca derrubar a ferramenta com um stack overflow num cliente.`,
    viz: { type: 'codestep', title: 'A pilha de chamadas de uma recursão', stateTitle: 'Pilha de chamadas', code: `fn profundidade(no: &No) -> usize {
    if no.filhos.is_empty() {
        return 1;                       // caso base
    }
    let mut maior = 0;
    for f in &no.filhos {
        maior = maior.max(profundidade(f));
    }
    maior + 1
}`, steps: [
      { line: 0, vars: { '#1': 'profundidade(pci0)' }, note: 'Chamada inicial na raiz da árvore.' },
      { line: 6, vars: { '#1': 'profundidade(pci0)', '#2': 'profundidade(usb_hub)' }, note: 'Para cada filho, uma nova chamada é empilhada.' },
      { line: 6, vars: { '#1': 'profundidade(pci0)', '#2': 'profundidade(usb_hub)', '#3': 'profundidade(teclado)' }, note: 'Mais um nível: a pilha cresce.' },
      { line: 2, vars: { '#1': 'profundidade(pci0)', '#2': 'profundidade(usb_hub)', '#3': { v: 'retorna 1', s: 'dropped' } }, note: 'teclado não tem filhos: caso base, retorna 1 e o quadro sai da pilha.' },
      { line: 8, vars: { '#1': 'profundidade(pci0)', '#2': { v: 'retorna 2', s: 'dropped' } }, note: 'usb_hub soma 1 ao maior filho e retorna.' },
      { line: 8, vars: { '#1': { v: 'retorna 3', s: 'dropped' } }, note: 'A raiz termina: profundidade 3. Cada nível ocupou memória da pilha enquanto esperava.' }
    ] },
    ex: [
      { t: 'Mesma tarefa, recursiva e iterativa', code: `struct No { nome: String, filhos: Vec<No> }

// Recursiva: clara, profundidade limitada pela árvore
fn contar(no: &No) -> usize {
    1 + no.filhos.iter().map(contar).sum::<usize>()
}

// Iterativa: pilha explícita no heap, nunca estoura a stack
fn contar_iter(raiz: &No) -> usize {
    let mut pilha = vec![raiz];
    let mut total = 0;
    while let Some(no) = pilha.pop() {
        total += 1;
        pilha.extend(no.filhos.iter());
    }
    total
}` }
    ],
    key: ['Recursão = caso base + chamada com problema menor.', 'Cada chamada ocupa a pilha; profundidade grande → stack overflow.', 'Rust não garante tail-call optimization.', 'Profundidade imprevisível → iteração com pilha explícita.'],
    q: { q: 'O que acontece numa recursão sem caso base?', o: ['Retorna 0', 'Chama a si mesma até estourar a pilha (stack overflow)', 'O compilador sempre impede'], a: 1, e: 'Sem caso base não há parada; a pilha de chamadas cresce até o limite.' },
    links: [['Rust Book — Box e tipos recursivos', 'https://doc.rust-lang.org/book/ch15-01-box.html']]
  },
  /* 7 — Dois ponteiros e janela deslizante */
  {
    d: `Dois padrões que transformam muitos problemas O(n²) em O(n):

**Dois ponteiros** — dois índices percorrendo a mesma sequência, normalmente um no início e outro no fim (ou ambos na mesma direção, em velocidades diferentes). Exemplo: verificar se um vetor ordenado tem dois valores que somam X.

**Janela deslizante** — mantém uma "janela" contígua de tamanho k (ou variável) e, ao avançar um passo, só **soma o que entra e subtrai o que sai**, em vez de recalcular tudo. Exemplo: média móvel de leituras.

O segredo dos dois é o mesmo: reaproveitar o trabalho do passo anterior.`,
    why: `Detectar quedas de tensão ou picos de temperatura é exatamente uma janela deslizante: "a média dos últimos 10 segundos passou do limite?". Com milhares de amostras por segundo, recalcular a média do zero a cada amostra é desperdício; a janela faz em O(1) por amostra.`,
    viz: { type: 'codestep', title: 'Média móvel com janela deslizante (k = 3)', stateTitle: 'Janela', code: `let leituras = [40, 42, 47, 55, 51, 44];
let k = 3;
let mut soma: i32 = leituras[..k].iter().sum();
for i in k..leituras.len() {
    soma += leituras[i] - leituras[i - k];
    let media = soma as f32 / k as f32;
}`, steps: [
      { line: 2, vars: { janela: '[40, 42, 47]', soma: 129, media: '43.0' }, note: 'Primeira janela calculada uma vez.' },
      { line: 4, vars: { janela: '[42, 47, 55]', soma: '129 + 55 − 40 = 144', media: '48.0' }, note: 'Entra 55, sai 40. Uma soma e uma subtração — não três somas.' },
      { line: 4, vars: { janela: '[47, 55, 51]', soma: '144 + 51 − 42 = 153', media: '51.0' }, note: 'A janela desliza mais um passo.' },
      { line: 4, vars: { janela: '[55, 51, 44]', soma: '153 + 44 − 47 = 152', media: '50.7' }, note: 'O(n) no total, não importa o tamanho de k.' }
    ] },
    ex: [
      { t: 'Alerta de temperatura por média móvel', code: `fn janela_acima(leituras: &[f32], k: usize, limite: f32) -> Option<usize> {
    if leituras.len() < k { return None; }
    let mut soma: f32 = leituras[..k].iter().sum();
    if soma / k as f32 > limite { return Some(0); }
    for i in k..leituras.len() {
        soma += leituras[i] - leituras[i - k];
        if soma / k as f32 > limite { return Some(i + 1 - k); }
    }
    None
}

// Dois ponteiros: existe par de capacidades (ordenadas) que soma alvo?
fn tem_par(v: &[u32], alvo: u32) -> bool {
    let (mut i, mut j) = (0, v.len().saturating_sub(1));
    while i < j {
        match (v[i] + v[j]).cmp(&alvo) {
            std::cmp::Ordering::Equal => return true,
            std::cmp::Ordering::Less => i += 1,
            std::cmp::Ordering::Greater => j -= 1,
        }
    }
    false
}` , n: 'O Rust também tem `slice::windows(k)`, ótimo para janelas fixas quando o custo por janela é pequeno.' }
    ],
    key: ['Janela deslizante: soma o que entra, subtrai o que sai.', 'Dois ponteiros: geralmente exige dados ordenados.', 'Ambos reaproveitam o passo anterior → O(n).', '`windows(k)` e `chunks(k)` ajudam em janelas fixas.'],
    q: { q: 'Qual o custo de calcular a média móvel de n leituras com janela k usando janela deslizante?', o: ['O(n·k)', 'O(n)', 'O(k)'], a: 1, e: 'Cada passo faz uma soma e uma subtração, independentemente de k.' },
    links: [['slice::windows', 'https://doc.rust-lang.org/std/primitive.slice.html#method.windows']]
  },
  /* 8 — BFS e DFS */
  {
    d: `Um **grafo** é um conjunto de nós ligados por arestas; uma **árvore** é um grafo sem ciclos com uma raiz. Para visitar todos os nós há duas estratégias:

- **BFS (busca em largura)** — usa uma **fila**: visita todos os vizinhos antes de descer. Encontra o caminho mais curto (em número de arestas).
- **DFS (busca em profundidade)** — usa uma **pilha** (ou recursão): desce o máximo possível antes de voltar. Bom para explorar caminhos e detectar ciclos.

Em grafos com ciclos, guarde um conjunto de **visitados** (HashSet) para não entrar em loop. A representação mais comum é a **lista de adjacência**: \`HashMap<No, Vec<No>>\`.`,
    why: `O hardware do PC **é** uma árvore: controlador PCI → hub USB → dispositivo → interfaces. O sysfs a expõe em \`/sys/devices\`. Responder "o que está pendurado neste hub?" é DFS; "qual o dispositivo mais próximo da raiz com erro?" é BFS. E como o sysfs tem symlinks que formam ciclos, o conjunto de visitados é obrigatório.`,
    viz: { type: 'graph' },
    ex: [
      { t: 'BFS numa lista de adjacência', code: `use std::collections::{HashMap, HashSet, VecDeque};

fn bfs<'a>(grafo: &HashMap<&'a str, Vec<&'a str>>, inicio: &'a str) -> Vec<&'a str> {
    let mut fila = VecDeque::from([inicio]);
    let mut vistos = HashSet::from([inicio]);
    let mut ordem = Vec::new();
    while let Some(no) = fila.pop_front() {
        ordem.push(no);
        for &viz in grafo.get(no).into_iter().flatten() {
            if vistos.insert(viz) { fila.push_back(viz); }
        }
    }
    ordem
}

let grafo = HashMap::from([
    ("pci0", vec!["usb_hub", "nvme0"]),
    ("usb_hub", vec!["teclado", "bateria"]),
]);
println!("{:?}", bfs(&grafo, "pci0")); // pci0, usb_hub, nvme0, teclado, bateria` , n: 'Trocar `VecDeque`/`pop_front` por `Vec`/`pop` transforma esse BFS num DFS.' }
    ],
    key: ['BFS = fila, nível por nível, menor caminho em arestas.', 'DFS = pilha/recursão, vai fundo primeiro.', 'Grafos com ciclos precisam de conjunto de visitados.', 'Lista de adjacência: `HashMap<No, Vec<No>>`.'],
    q: { q: 'Qual busca encontra o menor número de saltos entre dois nós?', o: ['DFS', 'BFS', 'Busca binária'], a: 1, e: 'BFS explora por níveis, então o primeiro caminho que encontra até um nó é o mais curto.' },
    links: [['std::collections::VecDeque', 'https://doc.rust-lang.org/std/collections/struct.VecDeque.html'], ['Rust Book — HashMap', 'https://doc.rust-lang.org/book/ch08-03-hash-maps.html']]
  },
  /* 9 — Exercism */
  {
    d: `O **Exercism** é uma plataforma gratuita de exercícios com uma trilha de Rust bem curada. Cada exercício já vem com testes: você baixa, implementa até \`cargo test\` passar e envia. No modo com mentoria, uma pessoa revisa seu código e sugere formas mais idiomáticas.

Como aproveitar:
1. Antes de codar, escreva num comentário a complexidade esperada.
2. Faça a versão que funciona; depois a versão idiomática (iteradores, \`match\`, \`?\`).
3. Depois de enviar, leia **3 soluções da comunidade**. É onde mais se aprende Rust idiomático.

Comece pelos exercícios de *learning mode* e depois parta para os de coleções e strings, que exercitam exatamente esta fase.`,
    why: `Exercícios curtos com testes prontos treinam o reflexo de "qual estrutura uso aqui?" sem o peso de um projeto. É o mesmo ciclo do trabalho — ler requisito, implementar, rodar testes, revisar — em escala pequena e com feedback imediato.`,
    viz: { type: 'terminal', title: 'Fluxo do Exercism no terminal', host: 'voce@notebook', intro: 'Simulação do fluxo com a CLI do Exercism.', cmds: [
      { cmd: 'exercism download --track=rust --exercise=anagram', out: 'Downloaded to\n/home/voce/exercism/rust/anagram', note: 'baixa o exercício com testes prontos' },
      { cmd: 'cd ~/exercism/rust/anagram && cargo test', out: 'running 1 test\ntest detects_simple_anagram ... FAILED\n\ntest result: FAILED. 0 passed; 1 failed; 18 ignored', note: 'os testes falham até você implementar' },
      { cmd: 'cargo test -- --include-ignored', out: 'running 19 tests\n...................\ntest result: ok. 19 passed; 0 failed', note: 'depois de implementar: roda também os testes ignorados' },
      { cmd: 'exercism submit src/lib.rs', out: 'Your solution has been submitted successfully.\nView it at: https://exercism.org/tracks/rust/exercises/anagram', note: 'envia e libera as soluções da comunidade' }
    ] },
    ex: [
      { t: 'Esqueleto típico de solução', code: `// src/lib.rs — exercício "anagram"
// Complexidade: O(n · m log m), n = candidatos, m = tamanho da palavra
use std::collections::HashSet;

pub fn anagrams_for<'a>(word: &str, possible: &[&'a str]) -> HashSet<&'a str> {
    let alvo = normaliza(word);
    possible
        .iter()
        .copied()
        .filter(|c| c.to_lowercase() != word.to_lowercase() && normaliza(c) == alvo)
        .collect()
}

fn normaliza(s: &str) -> Vec<char> {
    let mut v: Vec<char> = s.to_lowercase().chars().collect();
    v.sort_unstable();
    v
}` }
    ],
    key: ['Escreva a complexidade antes de codar.', 'Primeiro funcionar, depois idiomatizar.', 'Ler soluções da comunidade é metade do aprendizado.', 'Meta da fase: 10 exercícios, focando coleções e strings.'],
    q: { q: 'Depois de enviar um exercício, qual o passo que mais ensina Rust idiomático?', o: ['Ler soluções da comunidade', 'Apagar e refazer do zero', 'Rodar os testes de novo'], a: 0, e: 'Ver como outras pessoas resolveram o mesmo problema expõe APIs e padrões que você não conhecia.' },
    links: [['Exercism — trilha de Rust', 'https://exercism.org/tracks/rust'], ['Rust by Example', 'https://doc.rust-lang.org/rust-by-example/']]
  }
];
