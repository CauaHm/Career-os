/* Fase 02 — Rust: traits, generics e lifetimes */
(window.CareerLessons = window.CareerLessons || { data: {} }).data['rust-traits'] = [
  /* 0 — Traits */
  {
    d: `Uma **trait** descreve um comportamento que vários tipos podem ter — parecido com uma *interface* de outras linguagens. Você declara as assinaturas dos métodos e cada tipo fornece sua implementação com \`impl Trait for Tipo\`.

Traits podem ter **métodos padrão**: uma implementação que vale para todos, a menos que o tipo sobrescreva. Isso permite escrever uma lógica comum uma vez só.

Regra do órfão (*orphan rule*): você só pode implementar uma trait para um tipo se a trait **ou** o tipo forem do seu crate. Não dá para implementar \`Display\` (std) para \`Vec\` (std) no seu código.`,
    why: `É exatamente o formato de uma ferramenta de diagnóstico: bateria, USB, disco e sensor são coisas diferentes, mas todos sabem **executar um teste** e **reportar um resultado**. Uma trait \`Diagnostico\` permite rodar todos com o mesmo código, e adicionar um novo tipo de dispositivo sem mexer no resto.`,
    viz: { type: 'tabs', title: 'Uma trait, várias implementações', tabs: [
      { label: 'A trait', code: `trait Diagnostico {
    fn nome(&self) -> String;
    fn executar(&self) -> Resultado;

    // método padrão: todos ganham de graça
    fn resumo(&self) -> String {
        format!("{}: {:?}", self.nome(), self.executar())
    }
}`, note: 'A trait define o contrato. <code>resumo</code> tem implementação padrão.' },
      { label: 'Bateria', code: `impl Diagnostico for Bateria {
    fn nome(&self) -> String { "bateria".into() }
    fn executar(&self) -> Resultado {
        if self.capacidade_pct < 60 { Resultado::Alerta } else { Resultado::Ok }
    }
}`, note: 'Bateria implementa só o obrigatório e herda <code>resumo</code>.' },
      { label: 'Usb', code: `impl Diagnostico for Usb {
    fn nome(&self) -> String { format!("usb {}", self.porta) }
    fn executar(&self) -> Resultado {
        if self.conectado { Resultado::Ok } else { Resultado::Falha }
    }
    fn resumo(&self) -> String { format!("[USB] {}", self.porta) } // sobrescreve
}`, note: 'Usb sobrescreve o método padrão.' },
      { label: 'Usando', html: '<div class="dg"><div class="box">Bateria</div><div class="box">Usb</div><div class="box">Disco</div><span class="arr">→</span><div class="box v">&amp;dyn Diagnostico<small>mesmo código para todos</small></div></div>', code: `fn rodar_todos(itens: &[Box<dyn Diagnostico>]) {
    for d in itens { println!("{}", d.resumo()); }
}` }
    ] },
    ex: [
      { t: 'Definindo e implementando', code: `#[derive(Debug)]
enum Resultado { Ok, Alerta, Falha }

trait Diagnostico {
    fn nome(&self) -> String;
    fn executar(&self) -> Resultado;
    fn resumo(&self) -> String { format!("{} → {:?}", self.nome(), self.executar()) }
}

struct Bateria { capacidade_pct: u8 }

impl Diagnostico for Bateria {
    fn nome(&self) -> String { "BAT0".into() }
    fn executar(&self) -> Resultado {
        match self.capacidade_pct {
            0..=49 => Resultado::Falha,
            50..=79 => Resultado::Alerta,
            _ => Resultado::Ok,
        }
    }
}

fn main() {
    println!("{}", Bateria { capacidade_pct: 72 }.resumo()); // BAT0 → Alerta
}` }
    ],
    key: ['Trait = contrato de comportamento; `impl Trait for Tipo` cumpre o contrato.', 'Métodos padrão evitam repetir lógica comum.', 'Orphan rule: a trait ou o tipo precisa ser seu.', 'Traits são a base de generics e de `dyn`.'],
    q: { q: 'Você pode implementar a trait `Display` da std para `Vec<u8>` no seu crate?', o: ['Sim, sempre', 'Não: nem a trait nem o tipo são seus (orphan rule)', 'Só com unsafe'], a: 1, e: 'A orphan rule exige que a trait ou o tipo sejam locais. Solução comum: um newtype `struct Bytes(Vec<u8>)`.' },
    links: [['Rust Book — Traits', 'https://doc.rust-lang.org/book/ch10-02-traits.html'], ['Rust by Example — Traits', 'https://doc.rust-lang.org/rust-by-example/trait.html']]
  },
  /* 1 — Generics */
  {
    d: `**Generics** permitem escrever uma função ou struct que funciona com vários tipos: \`fn maior<T>(lista: &[T]) -> &T\`. Sozinho, porém, \`T\` não sabe fazer nada — o compilador não deixa comparar dois \`T\` sem saber se \`T\` é comparável.

Por isso existem os **trait bounds**: \`T: PartialOrd\` diz "T pode ser qualquer tipo, **desde que** implemente PartialOrd". Formas equivalentes:

- \`fn f<T: Display + Clone>(x: T)\`
- \`fn f<T>(x: T) where T: Display + Clone\` — melhor quando há muitos bounds.
- \`fn f(x: impl Display)\` — açúcar sintático para o caso simples.

Generics custam **zero em runtime**: o compilador gera uma versão especializada para cada tipo usado (*monomorfização*).`,
    why: `Funções utilitárias do devdiag — "pegue o pior resultado de uma lista", "formate qualquer coisa que tenha nome" — ficam genéricas e servem para baterias, discos e sensores sem duplicar código e sem custo de performance.`,
    viz: { type: 'codestep', title: 'O que o compilador faz com um generic', stateTitle: 'Versões geradas', code: `fn pior<T: PartialOrd + Copy>(v: &[T]) -> T {
    let mut p = v[0];
    for &x in v { if x > p { p = x; } }
    p
}

let t = pior(&[41.5_f32, 78.2, 60.0]);   // f32
let e = pior(&[0_u8, 3, 1]);             // u8`, steps: [
      { line: 0, vars: { 'pior<T>': 'modelo genérico' }, note: 'O código genérico é só um molde; ainda não existe máquina para ele.' },
      { line: 6, vars: { 'pior<T>': 'modelo genérico', 'pior::<f32>': 'gerada' }, note: 'Chamado com f32 → o compilador gera uma versão concreta para f32.' },
      { line: 7, vars: { 'pior<T>': 'modelo genérico', 'pior::<f32>': 'gerada', 'pior::<u8>': 'gerada' }, note: 'Chamado com u8 → outra versão. Monomorfização: rápido como código escrito à mão, ao custo de binário um pouco maior.' }
    ] },
    ex: [
      { t: 'Bounds com where', code: `use std::fmt::Display;

fn relatorio<T, I>(titulo: &str, itens: I) -> String
where
    T: Display,
    I: IntoIterator<Item = T>,
{
    let linhas: Vec<String> = itens.into_iter().map(|i| format!("  - {i}")).collect();
    format!("{titulo}\\n{}", linhas.join("\\n"))
}

// Funciona com Vec<&str>, Vec<u32>, um array, um iterador...
println!("{}", relatorio("Portas USB", ["1-1", "1-2", "2-1"]));
println!("{}", relatorio("Temperaturas", vec![41, 43, 47]));` },
      { t: 'Struct genérica', code: `struct Leitura<T> { sensor: String, valor: T }

impl<T: PartialOrd> Leitura<T> {
    fn acima(&self, limite: T) -> bool { self.valor > limite }
}

let temp = Leitura { sensor: "cpu".into(), valor: 82.5_f32 };
let rpm = Leitura { sensor: "fan1".into(), valor: 3200_u32 };
assert!(temp.acima(80.0) && rpm.acima(3000));` }
    ],
    key: ['`<T>` sozinho não sabe fazer nada; bounds dizem o que T suporta.', '`where` deixa assinaturas com muitos bounds legíveis.', '`impl Trait` no argumento = generic anônimo.', 'Monomorfização: custo zero em runtime.'],
    q: { q: 'Por que `fn maior<T>(a: T, b: T) -> T { if a > b { a } else { b } }` não compila?', o: ['Falta o bound T: PartialOrd', 'Generics não podem retornar T', 'Falta lifetime'], a: 0, e: 'Sem `T: PartialOrd` o compilador não sabe se `>` existe para T.' },
    links: [['Rust Book — Generics', 'https://doc.rust-lang.org/book/ch10-01-syntax.html'], ['Rust Book — Traits como parâmetros', 'https://doc.rust-lang.org/book/ch10-02-traits.html']]
  },
  /* 2 — impl vs dyn */
  {
    d: `Há duas formas de dizer "qualquer tipo que implemente Diagnostico":

**\`impl Diagnostico\` / generics — despacho estático.** O compilador sabe o tipo exato em cada chamada e gera uma versão para cada um. Rápido (permite *inline*), mas todos os itens de uma coleção precisam ser do **mesmo** tipo.

**\`dyn Diagnostico\` — despacho dinâmico.** O valor fica atrás de um ponteiro (\`&dyn\`, \`Box<dyn>\`, \`Arc<dyn>\`) junto com uma **vtable**: uma tabela com os endereços dos métodos daquele tipo. A escolha do método acontece em runtime, com um pequeno custo de indireção. Em troca, você pode misturar tipos diferentes no mesmo \`Vec\`.

Nem toda trait pode virar \`dyn\`: ela precisa ser *dyn compatible* (antes chamado *object safe*) — por exemplo, métodos não podem ser genéricos nem retornar \`Self\`.`,
    why: `O devdiag precisa de uma lista com baterias, USBs e discos misturados, decidida em runtime pelo que existe na máquina: isso é \`Vec<Box<dyn Diagnostico>>\`. Já funções internas chamadas milhões de vezes (parse de leituras) ficam melhores com generics. Saber escolher é uma das dúvidas mais comuns em code review de Rust.`,
    viz: { type: 'tabs', title: 'Estático × dinâmico', tabs: [
      { label: 'impl / generics', html: '<div class="dg"><div class="box">executar::&lt;Bateria&gt;</div><div class="box">executar::&lt;Usb&gt;</div><div class="box">executar::&lt;Disco&gt;</div></div>', code: `fn rodar(d: &impl Diagnostico) { d.executar(); }
// o compilador gera uma cópia de rodar para cada tipo usado`, note: 'Monomorfização: cada tipo ganha sua própria versão. Sem indireção, mas o tipo precisa ser conhecido em compilação.' },
      { label: 'dyn + vtable', html: '<div class="dg"><div class="col"><div class="box v">Box&lt;dyn Diagnostico&gt;<small>ponteiro p/ dados</small></div><div class="box v">ponteiro p/ vtable</div></div><span class="arr">→</span><div class="col"><div class="box a">vtable de Usb<small>nome → Usb::nome<br>executar → Usb::executar</small></div></div></div>', code: `let itens: Vec<Box<dyn Diagnostico>> = vec![
    Box::new(Bateria::nova()),
    Box::new(Usb::nova("1-2")),
];
for d in &itens { d.executar(); } // resolvido em runtime pela vtable`, note: 'Um "fat pointer": dados + vtable. Permite coleções heterogêneas.' },
      { label: 'Quando usar', html: '<div class="dg"><div class="box g">impl/generics<small>tipo conhecido · máximo desempenho · uma coleção de um tipo só</small></div><div class="box a">dyn<small>tipos misturados · decididos em runtime · plugins · menos código gerado</small></div></div>' }
    ] },
    ex: [
      { t: 'Os dois lado a lado', code: `trait Diagnostico { fn executar(&self) -> bool; }
struct Bateria; struct Usb;
impl Diagnostico for Bateria { fn executar(&self) -> bool { true } }
impl Diagnostico for Usb { fn executar(&self) -> bool { false } }

// estático: uma versão por tipo
fn rodar_estatico(d: &impl Diagnostico) -> bool { d.executar() }

// dinâmico: um único código, vtable decide
fn rodar_todos(lista: &[Box<dyn Diagnostico>]) -> usize {
    lista.iter().filter(|d| !d.executar()).count()
}

let falhas = rodar_todos(&[Box::new(Bateria), Box::new(Usb)]);
println!("{falhas} falha(s)");` }
    ],
    key: ['`impl`/generics: despacho estático, monomorfização.', '`dyn`: despacho dinâmico via vtable, atrás de ponteiro.', 'Coleção com tipos diferentes → `Vec<Box<dyn Trait>>`.', 'Trait com método genérico não pode virar `dyn`.'],
    q: { q: 'Você quer um Vec com Bateria e Usb misturados. Qual tipo usar?', o: ['Vec<impl Diagnostico>', 'Vec<Box<dyn Diagnostico>>', 'Vec<T> com T: Diagnostico'], a: 1, e: 'Generics/impl exigem um único tipo concreto. Misturar tipos exige trait objects (`dyn`).' },
    links: [['Rust Book — Trait objects', 'https://doc.rust-lang.org/book/ch18-02-trait-objects.html'], ['Referência — dyn compatibility', 'https://doc.rust-lang.org/reference/items/traits.html']]
  },
  /* 3 — Traits da std */
  {
    d: `Algumas traits da biblioteca padrão aparecem em todo código Rust:

- **Debug** — formatação para desenvolvedores, \`{:?}\`. Quase sempre via \`#[derive(Debug)]\`.
- **Display** — formatação para usuários, \`{}\`. Implementada à mão.
- **Clone** — cópia explícita com \`.clone()\` (pode ser cara: aloca).
- **Copy** — cópia implícita e barata, só para tipos simples (números, \`bool\`, tuplas de Copy). Exige Clone.
- **Default** — valor padrão: \`Config::default()\`.
- **From / Into** — conversões. Implementando \`From<A> for B\`, você ganha \`a.into()\` de graça. É o que o \`?\` usa para converter erros.
- **PartialEq / Eq / PartialOrd / Ord / Hash** — comparação, ordenação e uso como chave.`,
    why: `Seu relatório de diagnóstico usa **Display** para a saída bonita e **Debug** para logs; **Default** para configurações (limites de temperatura); **From** para converter \`std::io::Error\` no seu tipo de erro; e **Hash + Eq** para usar IDs de dispositivo como chave de HashMap.`,
    viz: { type: 'tabs', title: 'Derive × implementar', tabs: [
      { label: 'derive', code: `#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Default)]
struct UsbId { vendor: u16, product: u16 }`, note: 'derive gera implementações padrão campo a campo. Funciona quando todos os campos também implementam a trait.' },
      { label: 'Display à mão', code: `impl std::fmt::Display for UsbId {
    fn fmt(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
        write!(f, "{:04x}:{:04x}", self.vendor, self.product)
    }
}
// println!("{id}") → 046d:c52b`, note: 'Display não tem derive: a apresentação para o usuário é decisão sua.' },
      { label: 'From / Into', code: `struct Celsius(f32);
impl From<i32> for Celsius {           // ex.: hwmon dá miligraus
    fn from(mili: i32) -> Self { Celsius(mili as f32 / 1000.0) }
}
let t: Celsius = 45250.into();          // Into vem de graça`, note: 'Implemente From; Into é automático.' }
    ] },
    ex: [
      { t: 'Config com Default e Display', code: `use std::fmt;

#[derive(Debug, Clone)]
struct Limites { temp_max_c: f32, bateria_min_pct: u8 }

impl Default for Limites {
    fn default() -> Self { Limites { temp_max_c: 85.0, bateria_min_pct: 60 } }
}

impl fmt::Display for Limites {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "temp ≤ {}°C, bateria ≥ {}%", self.temp_max_c, self.bateria_min_pct)
    }
}

let l = Limites { temp_max_c: 90.0, ..Default::default() };
println!("{l}");     // Display
println!("{l:?}");   // Debug` }
    ],
    key: ['`Debug` para dev (`{:?}`), `Display` para usuário (`{}`).', '`Clone` é explícito e pode alocar; `Copy` é implícito e só para tipos simples.', 'Implemente `From`, ganhe `Into` e conversões no `?`.', '`..Default::default()` preenche o resto de uma struct.'],
    q: { q: '`String` pode implementar `Copy`?', o: ['Sim, com derive', 'Não: ela possui memória no heap; só pode ser Clone', 'Só em release'], a: 1, e: 'Copy é uma cópia bit a bit implícita. Para tipos que possuem heap isso causaria double free; por isso String é só Clone.' },
    links: [['std::fmt', 'https://doc.rust-lang.org/std/fmt/index.html'], ['std::convert::From', 'https://doc.rust-lang.org/std/convert/trait.From.html'], ['Rust Book — Traits deriváveis', 'https://doc.rust-lang.org/book/appendix-03-derivable-traits.html']]
  },
  /* 4 — Iterator */
  {
    d: `A trait **Iterator** tem um único método obrigatório: \`fn next(&mut self) -> Option<Self::Item>\`. Implementou isso, ganhou dezenas de adaptadores: \`map\`, \`filter\`, \`enumerate\`, \`zip\`, \`take\`, \`skip\`, \`chain\`, \`fold\`, \`sum\`, \`collect\`...

Iteradores são **preguiçosos**: \`map\` e \`filter\` não fazem nada até alguém consumir (com \`collect\`, \`sum\`, \`for\`, \`count\`...). E são *zero-cost*: o compilador transforma a cadeia num loop tão eficiente quanto o escrito à mão.

Três formas de iterar uma coleção: \`iter()\` (empresta, \`&T\`), \`iter_mut()\` (\`&mut T\`) e \`into_iter()\` (consome, \`T\`).`,
    why: `Processar leituras e logs é 90% iteradores: "das linhas do dmesg, filtre as que têm 'usb', extraia o número da porta e conte por porta". Também dá para criar um iterador seu — por exemplo, um que percorre as baterias em \`/sys/class/power_supply\` e entrega uma struct por vez.`,
    viz: { type: 'codestep', title: 'Cadeia preguiçosa de iteradores', stateTitle: 'O que passa pela cadeia', code: `let linhas = ["usb 1-2: new device", "nvme0: ok", "usb 1-3: reset"];
let portas: Vec<&str> = linhas
    .iter()
    .filter(|l| l.starts_with("usb"))
    .map(|l| &l[4..7])
    .collect();`, steps: [
      { line: 1, vars: { estado: 'nada executou ainda' }, note: 'Montar a cadeia não executa nada: iteradores são preguiçosos.' },
      { line: 5, vars: { 'item 1': '"usb 1-2: new device"', filter: 'passa', map: '"1-2"' }, note: 'collect puxa o primeiro item: ele atravessa filter e map.' },
      { line: 5, vars: { 'item 2': '"nvme0: ok"', filter: { v: 'barrado', s: 'dropped' } }, note: 'Não começa com "usb": nunca chega no map.' },
      { line: 5, vars: { 'item 3': '"usb 1-3: reset"', filter: 'passa', map: '"1-3"' }, note: 'Um item por vez, sem vetores intermediários.' },
      { line: 1, vars: { portas: '["1-2", "1-3"]' }, note: 'collect junta tudo num Vec. Uma única passada.' }
    ] },
    ex: [
      { t: 'Seu próprio iterador', code: `use std::fs;
use std::path::PathBuf;

/// Itera as baterias em /sys/class/power_supply
struct Baterias { entradas: fs::ReadDir }

impl Iterator for Baterias {
    type Item = PathBuf;
    fn next(&mut self) -> Option<PathBuf> {
        for e in self.entradas.by_ref().flatten() {
            let tipo = fs::read_to_string(e.path().join("type")).unwrap_or_default();
            if tipo.trim() == "Battery" { return Some(e.path()); }
        }
        None
    }
}

let baterias = Baterias { entradas: fs::read_dir("/sys/class/power_supply")? };
for b in baterias.take(4) { println!("{}", b.display()); }` , n: 'Como `Baterias` implementa `Iterator`, ganha `take`, `map`, `filter`… de graça.' },
      { t: 'Agregando leituras', code: `let temps = [41.0_f32, 43.5, 47.2, 52.8];
let max = temps.iter().copied().fold(f32::MIN, f32::max);
let media = temps.iter().sum::<f32>() / temps.len() as f32;
let acima: Vec<(usize, f32)> = temps.iter().copied().enumerate().filter(|&(_, t)| t > 45.0).collect();` }
    ],
    key: ['Iterator só exige `next() -> Option<Item>`.', 'Adaptadores são preguiçosos; consumidores (`collect`, `sum`, `for`) executam.', '`iter` / `iter_mut` / `into_iter`: empresta, empresta mutável, consome.', 'Zero-cost: tão rápido quanto loop manual.'],
    q: { q: 'O que acontece em `v.iter().map(|x| println!("{x}"));` sem nada depois?', o: ['Imprime todos', 'Nada: o iterador nunca foi consumido', 'Erro de compilação'], a: 1, e: 'Iteradores são preguiçosos; o compilador até avisa "unused `Map` that must be used".' },
    links: [['Rust Book — Iteradores', 'https://doc.rust-lang.org/book/ch13-02-iterators.html'], ['std::iter::Iterator', 'https://doc.rust-lang.org/std/iter/trait.Iterator.html']]
  },
  /* 5 — Closures */
  {
    d: `Uma **closure** é uma função anônima que pode **capturar** variáveis do ambiente: \`|x| x > limite\` usa \`limite\` de fora. Dependendo de como captura, ela implementa uma (ou mais) de três traits:

- **Fn** — só lê o que capturou (empréstimo imutável). Pode ser chamada várias vezes, em paralelo.
- **FnMut** — modifica o que capturou (empréstimo mutável). Várias vezes, mas não ao mesmo tempo.
- **FnOnce** — consome o que capturou (move). Só pode ser chamada uma vez.

A palavra **move** força a closure a tomar posse das variáveis capturadas — essencial quando a closure vai viver mais que a função atual, como em \`thread::spawn(move || ...)\`.`,
    why: `Filtros configuráveis ("só dispositivos acima de X°C"), callbacks de eventos do udev e o código que você vai mandar para threads e tasks (\`spawn(move || ...)\`) são closures. Entender Fn/FnMut/FnOnce explica a maior parte dos erros de compilação ao passar closures para APIs.`,
    viz: { type: 'tabs', title: 'Como a closure captura', tabs: [
      { label: 'Fn', code: `let limite = 80.0;
let quente = |t: f32| t > limite;      // só lê limite
quente(82.0); quente(70.0);             // várias vezes`, note: 'Empréstimo imutável. É a mais flexível para quem recebe.' },
      { label: 'FnMut', code: `let mut alertas = 0;
let mut registra = |t: f32| if t > 80.0 { alertas += 1 };
registra(85.0); registra(90.0);
println!("{alertas}");                  // 2`, note: 'Modifica estado capturado; a closure precisa ser <code>mut</code>.' },
      { label: 'FnOnce', code: `let relatorio = String::from("BAT0 ok");
let enviar = move || relatorio;         // devolve (move) a String
let r = enviar();
// enviar();  // erro: já foi consumida`, note: 'Consome o que capturou; só roda uma vez.' },
      { label: 'move + thread', code: `let dispositivo = String::from("usb 1-2");
let h = std::thread::spawn(move || {
    println!("testando {dispositivo}");   // a thread agora é dona
});
h.join().unwrap();`, note: 'Sem <code>move</code>, a thread tentaria emprestar algo que pode morrer antes dela — o compilador recusa.' }
    ] },
    ex: [
      { t: 'Recebendo closures em funções', code: `fn filtrar<F>(leituras: &[f32], criterio: F) -> Vec<f32>
where
    F: Fn(f32) -> bool,
{
    leituras.iter().copied().filter(|&x| criterio(x)).collect()
}

let limite = 75.0;
let quentes = filtrar(&[60.0, 80.5, 91.0], |t| t > limite);

// Guardando closures de tipos diferentes: Box<dyn Fn>
let regras: Vec<Box<dyn Fn(f32) -> bool>> = vec![
    Box::new(|t| t > 85.0),
    Box::new(move |t| t > limite),
];` }
    ],
    key: ['Closures capturam o ambiente; a forma de captura define Fn/FnMut/FnOnce.', 'Fn ⊂ FnMut ⊂ FnOnce: quem aceita FnOnce aceita qualquer closure.', '`move` transfere posse — obrigatório em threads e tasks.', 'Cada closure tem um tipo único; para guardar várias use `Box<dyn Fn>`.'],
    q: { q: 'Por que `thread::spawn(|| println!("{nome}"))` costuma não compilar?', o: ['Threads não aceitam closures', 'A closure empresta `nome`, que pode morrer antes da thread; precisa de `move`', 'println! não funciona em threads'], a: 1, e: 'spawn exige `\'static`: a closure não pode depender de empréstimos locais. `move` transfere a posse.' },
    links: [['Rust Book — Closures', 'https://doc.rust-lang.org/book/ch13-01-closures.html']]
  },
  /* 6 — Lifetimes */
  {
    d: `Um **lifetime** (\`'a\`) é o nome que o compilador dá ao trecho de código em que uma referência é válida. Ele **não muda nada em runtime**: não aloca, não copia, não estende a vida de ninguém. É só uma regra que o *borrow checker* verifica.

Em \`fn maior<'a>(x: &'a str, y: &'a str) -> &'a str\` você está dizendo: "o retorno aponta para algo que vive pelo menos enquanto **ambas** as entradas vivem". Na prática, o resultado só pode ser usado enquanto a **menor** das duas ainda existir.

A anotação existe porque, olhando só a assinatura, o compilador não sabe se o retorno vem de \`x\` ou de \`y\`. Você descreve a relação; ele garante que nenhuma referência sobreviva ao dado (*dangling reference*).`,
    why: `No teste de nivelamento essa foi a confusão ("copia para o heap") — e é a mais comum de todas. Na prática ela aparece quando você faz um parser que devolve fatias (\`&str\`) do texto lido do sysfs sem copiar: o resultado não pode viver mais que a String original. Entender isso evita \`clone()\` desnecessário espalhado pelo código.`,
    viz: { type: 'lifetime' },
    ex: [
      { t: 'O clássico, comentado', code: `fn maior<'a>(x: &'a str, y: &'a str) -> &'a str {
    if x.len() >= y.len() { x } else { y }
}

let modelo = String::from("BAT0-LGC-45Wh");
let r;
{
    let curto = String::from("BAT1");
    r = maior(&modelo, &curto);
    println!("{r}");          // ok: curto ainda vive
}
// println!("{r}");         // erro E0597: curto morreu no fim do bloco` },
      { t: 'Devolvendo fatias sem copiar', code: `/// "POWER_SUPPLY_CAPACITY=87" → Some(("POWER_SUPPLY_CAPACITY", "87"))
fn chave_valor<'a>(linha: &'a str) -> Option<(&'a str, &'a str)> {
    linha.split_once('=')
}

let uevent = std::fs::read_to_string("/sys/class/power_supply/BAT0/uevent")?;
for linha in uevent.lines() {
    if let Some((k, v)) = chave_valor(linha) { println!("{k} → {v}"); }
}
// as fatias k e v apontam para dentro de "uevent": nenhuma cópia` , n: 'Aqui a elisão já resolveria (uma entrada só), mas escrever `\'a` deixa explícito que o retorno vem de `linha`.' }
    ],
    key: ['Lifetime é uma **restrição**, não uma alocação nem uma cópia.', '`\'a` relaciona entradas e saída: o retorno não vive mais que as entradas.', 'O compilador usa isso para impedir referências penduradas.', 'Se ficar difícil, considere devolver um valor com posse (`String`).'],
    q: { q: 'O que `\'a` faz em `fn f<\'a>(x: &\'a str) -> &\'a str`?', o: ['Copia x para viver mais', 'Diz que o retorno vive no máximo enquanto x viver', 'Torna x mutável'], a: 1, e: 'É só uma relação verificada pelo compilador; nada é copiado nem estendido.' },
    links: [['Rust Book — Lifetimes', 'https://doc.rust-lang.org/book/ch10-03-lifetime-syntax.html'], ['Rust by Example — Lifetimes', 'https://doc.rust-lang.org/rust-by-example/scope/lifetime.html']]
  },
  /* 7 — Elisão e structs com referências */
  {
    d: `Na maioria das funções você **não** escreve lifetimes porque o compilador aplica as **regras de elisão**:

1. Cada parâmetro de referência ganha seu próprio lifetime.
2. Se há **exatamente uma** referência de entrada, a saída recebe o lifetime dela.
3. Se um dos parâmetros é \`&self\` ou \`&mut self\`, a saída recebe o lifetime de \`self\`.

Se as regras não resolvem (ex.: duas entradas e uma saída, sem self), você precisa anotar.

**Structs que guardam referências** sempre precisam de lifetime: \`struct Linha<'a> { texto: &'a str }\`. Isso diz: "uma Linha não pode viver mais que o texto para o qual aponta". É útil para parsers *zero-copy*; quando o dado precisa durar, prefira guardar \`String\`.

\`'static\` é especial: vale pelo programa inteiro (literais de string, por exemplo).`,
    why: `Um parser de \`dmesg\` que guarda \`&str\` para cada campo é muito mais rápido que um que copia tudo em Strings — mas a struct passa a carregar um \`<'a>\`. Saber quando vale a pena (processar um log gigante) e quando não (guardar o relatório final) é uma decisão de design frequente.`,
    viz: { type: 'codestep', title: 'Uma struct que empresta', stateTitle: 'Quem aponta para quem', code: `struct Evento<'a> { origem: &'a str, msg: &'a str }

let log = String::from("[ 3.21] usb 1-2: new high-speed device");
let ev = Evento { origem: &log[8..11], msg: &log[17..] };
println!("{} → {}", ev.origem, ev.msg);
drop(log);
// println!("{}", ev.msg);   // erro: ev aponta para log`, steps: [
      { line: 2, vars: { log: 'String (heap, 40 bytes)' }, note: 'A String é dona dos bytes.' },
      { line: 3, vars: { log: 'String (heap)', 'ev.origem': { v: '→ "usb"', s: 'borrowed' }, 'ev.msg': { v: '→ "new high-speed device"', s: 'borrowed' } }, note: 'Evento guarda fatias que apontam para dentro de log: nenhuma cópia.' },
      { line: 4, vars: { log: 'String (heap)', ev: 'usado ✓' }, note: 'Uso válido: log ainda existe.' },
      { line: 5, vars: { log: { v: 'liberada', s: 'dropped' }, ev: { v: 'apontaria para memória liberada', s: 'err' } }, note: 'Por causa do <code>\'a</code>, o compilador proíbe usar ev depois do drop de log.' }
    ] },
    ex: [
      { t: 'Quando a elisão resolve e quando não', code: `// Regra 2: uma entrada → saída herda o lifetime. Sem anotação.
fn primeira_palavra(s: &str) -> &str { s.split(' ').next().unwrap_or("") }

// Regra 3: &self → saída herda de self. Sem anotação.
struct Dispositivo { nome: String }
impl Dispositivo { fn nome(&self) -> &str { &self.nome } }

// Duas entradas, saída referência: precisa anotar
fn escolher<'a>(padrao: &'a str, custom: Option<&'a str>) -> &'a str {
    custom.unwrap_or(padrao)
}` }
    ],
    key: ['3 regras de elisão cobrem a maioria das funções.', 'Duas+ entradas de referência e saída referência sem self → anote.', 'Struct com `&` precisa de `<\'a>`.', 'Guardar dados por muito tempo → prefira tipos com posse (String, Vec).'],
    q: { q: 'Qual assinatura precisa de lifetime explícito?', o: ['fn f(s: &str) -> &str', 'fn f(&self) -> &str', 'fn f(a: &str, b: &str) -> &str'], a: 2, e: 'Com duas entradas de referência e sem self, as regras de elisão não decidem de qual vem a saída.' },
    links: [['Rust Book — Elisão de lifetimes', 'https://doc.rust-lang.org/book/ch10-03-lifetime-syntax.html#lifetime-elision'], ['Referência — Lifetime elision', 'https://doc.rust-lang.org/reference/lifetime-elision.html']]
  },
  /* 8 — Smart pointers */
  {
    d: `**Smart pointers** são structs que se comportam como ponteiros mas têm regras extras:

- **Box<T>** — coloca T no heap com um único dono. Usos: tipos recursivos (árvores), trait objects (\`Box<dyn Trait>\`), mover dados grandes sem copiar.
- **Rc<T>** — *reference counting*: vários donos do mesmo valor, **numa thread só**. \`Rc::clone(&x)\` só incrementa um contador; o valor é liberado quando o contador chega a zero.
- **RefCell<T>** — *mutabilidade interior*: permite mutar através de uma referência imutável, checando as regras de empréstimo **em runtime** (\`borrow()\` / \`borrow_mut()\`). Violou? \`panic\`.
- Padrão comum: **Rc<RefCell<T>>** = vários donos que podem mutar (single-thread).
- Versões para threads: **Arc<T>** e **Arc<Mutex<T>>** (fase 06).`,
    why: `A árvore de dispositivos (\`No { filhos: Vec<Box<No>> }\`), a lista de diagnósticos (\`Vec<Box<dyn Diagnostico>>\`) e um cache de leituras compartilhado entre componentes (\`Rc<RefCell<Cache>>\`) são usos reais. E você já sabe Arc<Mutex> — Rc<RefCell> é a mesma ideia sem threads, mais barata.`,
    viz: { type: 'tabs', title: 'Qual ponteiro?', tabs: [
      { label: 'Box', html: '<div class="dg"><div class="box">stack: Box<small>ponteiro</small></div><span class="arr">→</span><div class="box v">heap: No { filhos }</div></div>', code: `enum Arvore { Folha(u32), No(Box<Arvore>, Box<Arvore>) }`, note: 'Um dono. Sem Box, um tipo recursivo teria tamanho infinito.' },
      { label: 'Rc', html: '<div class="dg"><div class="col"><div class="box">relatorio_a</div><div class="box">relatorio_b</div></div><span class="arr">→</span><div class="box v">Config (heap)<small>strong_count = 2</small></div></div>', code: `let cfg = Rc::new(Config::default());
let a = Rc::clone(&cfg);   // contador 2, não copia Config
let b = Rc::clone(&cfg);   // contador 3`, note: 'Vários donos, só leitura, uma thread.' },
      { label: 'RefCell', code: `let cache = RefCell::new(Vec::new());
cache.borrow_mut().push(41.5);      // mutação via &RefCell
println!("{}", cache.borrow().len());
// let a = cache.borrow_mut(); let b = cache.borrow_mut(); // panic: já emprestado`, note: 'Regras de empréstimo verificadas em runtime.' },
      { label: 'Rc<RefCell>', code: `let log = Rc::new(RefCell::new(Vec::<String>::new()));
let coletor = Rc::clone(&log);
coletor.borrow_mut().push("usb 1-2 conectado".into());
println!("{:?}", log.borrow());`, note: 'Vários donos + mutação, single-thread. Em threads: Arc<Mutex<T>>.' }
    ] },
    ex: [
      { t: 'Árvore de dispositivos com Box', code: `#[derive(Debug)]
struct No { nome: String, filhos: Vec<No> }   // Vec já está no heap

#[derive(Debug)]
enum Expr {                                   // tipo recursivo direto: precisa de Box
    Valor(f32),
    Maior(Box<Expr>, Box<Expr>),
}

let regra = Expr::Maior(Box::new(Expr::Valor(82.0)), Box::new(Expr::Valor(80.0)));` }
    ],
    key: ['Box: um dono, heap, tipos recursivos e `dyn`.', 'Rc: vários donos (single-thread); `Rc::clone` é barato.', 'RefCell: mutabilidade interior, checagem em runtime (pode dar panic).', 'Em threads: Arc e Mutex/RwLock.'],
    q: { q: 'O que acontece com dois `borrow_mut()` simultâneos no mesmo RefCell?', o: ['Erro de compilação', 'Panic em runtime', 'Funciona normalmente'], a: 1, e: 'RefCell move a checagem do borrow checker para runtime: violar a regra causa panic (`BorrowMutError`).' },
    links: [['Rust Book — Box', 'https://doc.rust-lang.org/book/ch15-01-box.html'], ['Rust Book — Rc', 'https://doc.rust-lang.org/book/ch15-04-rc.html'], ['Rust Book — RefCell', 'https://doc.rust-lang.org/book/ch15-05-interior-mutability.html']]
  },
  /* 9 — Erros idiomáticos */
  {
    d: `Em Rust, erros recuperáveis são valores: \`Result<T, E>\`. Você já domina o \`?\`. O próximo passo é **modelar bons erros**:

- **Em bibliotecas** (o "core" do devdiag): defina um **enum de erro** próprio, com uma variante por tipo de falha. A crate **thiserror** gera \`Display\` e \`From\` com atributos, sem boilerplate.
- **Em aplicações** (a CLI, o main): use **anyhow** — \`anyhow::Result<T>\` aceita qualquer erro e permite adicionar **contexto** com \`.context("lendo BAT0")\`, formando uma cadeia legível.

Regra: o chamador de uma biblioteca precisa **reagir** a tipos de erro diferentes (enum); o usuário final precisa **entender** o que aconteceu (contexto).`,
    why: `"Dispositivo não encontrado", "permissão negada" e "valor inválido no sysfs" exigem reações diferentes: o primeiro é um alerta, o segundo pede \`sudo\` ou regra udev, o terceiro é bug de driver. Um enum de erro bem feito deixa isso explícito; o contexto do anyhow faz a mensagem final dizer **qual** arquivo falhou.`,
    viz: { type: 'sequence', title: 'Um erro subindo pela pilha com contexto', actors: ['main (anyhow)', 'coletar()', 'ler_bateria()', 'fs'], steps: [
      { from: 0, to: 1, label: 'coletar()?', note: 'main chama a coleta.' },
      { from: 1, to: 2, label: 'ler_bateria("BAT0")?' },
      { from: 2, to: 3, label: 'read_to_string(capacity)' },
      { from: 3, to: 2, label: 'Err(PermissionDenied)', kind: 'err', note: 'O sistema de arquivos devolve io::Error.' },
      { from: 2, to: 1, label: 'Err(DiagErro::Permissao)', kind: 'err', note: '`?` converte io::Error no seu enum via From (gerado pelo thiserror).' },
      { from: 1, to: 0, label: 'Err(+ contexto "coletando baterias")', kind: 'err', note: '`.context()` do anyhow empilha uma explicação.' },
      { from: 0, to: 0, label: 'exibe a cadeia', note: 'Erro: coletando baterias → permissão negada em /sys/class/power_supply/BAT0/capacity' }
    ] },
    ex: [
      { t: 'thiserror no core, anyhow na CLI', lang: 'rust', code: `// core/src/erro.rs
#[derive(Debug, thiserror::Error)]
pub enum DiagErro {
    #[error("dispositivo {0} não encontrado")]
    NaoEncontrado(String),
    #[error("permissão negada em {caminho}")]
    Permissao { caminho: String },
    #[error("valor inválido: {0}")]
    Invalido(String),
    #[error(transparent)]
    Io(#[from] std::io::Error),
}

// cli/src/main.rs
use anyhow::Context;

fn main() -> anyhow::Result<()> {
    let b = core::ler_bateria("BAT0").context("lendo a bateria principal")?;
    println!("{b}");
    Ok(())
}` },
      { t: 'Cargo.toml', lang: 'toml', code: `[dependencies]
thiserror = "2"
anyhow = "1"` }
    ],
    key: ['Biblioteca: enum de erro (thiserror). Aplicação: anyhow + contexto.', '`#[from]` gera From, então `?` converte automaticamente.', '`.context(...)` explica **o que você estava fazendo**.', 'Evite `unwrap()` fora de testes e protótipos.'],
    q: { q: 'Onde faz mais sentido usar um enum de erro com thiserror?', o: ['No core/biblioteca, para quem chama reagir a cada caso', 'Só no main', 'Em lugar nenhum; use String'], a: 0, e: 'Quem chama uma biblioteca precisa distinguir os erros; na aplicação final, anyhow + contexto basta.' },
    links: [['Rust Book — Result', 'https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html'], ['thiserror (docs.rs)', 'https://docs.rs/thiserror'], ['anyhow (docs.rs)', 'https://docs.rs/anyhow']]
  },
  /* 10 — Ferramentas */
  {
    d: `Três ferramentas que todo time de Rust usa:

- **rustfmt** (\`cargo fmt\`) — formata o código num estilo único. Acaba com discussão de formatação em review.
- **clippy** (\`cargo clippy\`) — centenas de *lints* que apontam código não idiomático, bugs prováveis e alternativas mais simples. Ler os avisos do clippy é uma aula de Rust.
- **rust-analyzer** — o servidor de linguagem da IDE: autocompletar, ir para definição, tipos inferidos inline, renomear com segurança e *quick fixes*.

Configure o editor para rodar \`cargo fmt\` ao salvar e use \`cargo clippy -- -D warnings\` no CI para que avisos virem erro.`,
    why: `Times maduros de Rust costumam exigir \`cargo fmt --check\` e \`cargo clippy\` limpos antes do merge. Chegar com o código já formatado e sem avisos do clippy faz seus PRs serem revisados pelo que importa — a lógica — e não por estilo.`,
    viz: { type: 'terminal', title: 'Rotina antes de abrir um PR', host: 'voce@devdiag', cmds: [
      { cmd: 'cargo fmt --check', out: 'Diff in src/bateria.rs at line 12:\n-    let pct=ler(&caminho)?;\n+    let pct = ler(&caminho)?;', note: 'mostra o que seria reformatado' },
      { cmd: 'cargo fmt', out: '', note: 'formata tudo' },
      { cmd: 'cargo clippy', out: 'warning: using `clone` on type `u8` which implements the `Copy` trait\n  --> src/bateria.rs:18:20\n   |\n18 |     let limite = cfg.min.clone();\n   |                  ^^^^^^^^^^^^^^^ help: try removing the `clone` call: `cfg.min`', note: 'o clippy ensina Rust idiomático' },
      { cmd: 'cargo clippy -- -D warnings', out: '    Finished `dev` profile [unoptimized + debuginfo] target(s) in 1.42s', note: 'no CI: qualquer aviso vira erro' },
      { cmd: 'cargo build --release', out: '   Compiling devdiag v0.1.0\n    Finished `release` profile [optimized] target(s) in 18.3s' }
    ] },
    ex: [
      { t: 'Configurações úteis', lang: 'toml', code: `# rustfmt.toml
max_width = 100
edition = "2024"

# Cargo.toml — lints do projeto
[lints.clippy]
unwrap_used = "warn"        # incentiva tratar erros
needless_pass_by_value = "warn"` }
    ],
    key: ['`cargo fmt` ao salvar; `cargo fmt --check` no CI.', '`cargo clippy` é professor: leia o "help" de cada aviso.', 'rust-analyzer mostra tipos inferidos — use para entender código alheio.', 'Chegue ao PR com fmt + clippy limpos.'],
    q: { q: 'O que `cargo clippy -- -D warnings` faz?', o: ['Desliga os avisos', 'Transforma avisos do clippy em erros', 'Formata o código'], a: 1, e: '`-D warnings` (deny) faz qualquer warning falhar o comando — ideal no CI.' },
    links: [['Clippy — lista de lints', 'https://rust-lang.github.io/rust-clippy/master/index.html'], ['rust-analyzer — manual', 'https://rust-analyzer.github.io/'], ['rustfmt', 'https://github.com/rust-lang/rustfmt']]
  }
];
