/* Laboratório da fase 11 — exercícios práticos com testes. */
(window.CareerLabData = window.CareerLabData || {})['perf'] = [
  {
    id: 'pf-media', t: 1, lang: 'rust', file: 'media.rs', title: 'Média móvel em O(n)',
    desc: 'A versão atual recalcula a soma da janela inteira a cada posição: **O(n·k)**. Com 200 mil leituras e janela de 5 mil, ela não termina a tempo.\n\nReescreva `media_movel` em **O(n)** com janela deslizante: some quem entra, subtraia quem sai. O resultado tem `n - k + 1` médias (vazio se `k == 0` ou `k > n`).',
    starter: `pub fn media_movel(xs: &[f64], k: usize) -> Vec<f64> {
    if k == 0 || k > xs.len() {
        return vec![];
    }
    (0..=xs.len() - k)
        .map(|i| xs[i..i + k].iter().sum::<f64>() / k as f64)
        .collect()
}`,
    solution: `pub fn media_movel(xs: &[f64], k: usize) -> Vec<f64> {
    if k == 0 || k > xs.len() {
        return vec![];
    }
    let mut soma: f64 = xs[..k].iter().sum();
    let mut out = Vec::with_capacity(xs.len() - k + 1);
    out.push(soma / k as f64);
    for i in k..xs.len() {
        soma += xs[i] - xs[i - k];
        out.push(soma / k as f64);
    }
    out
}`,
    hint: 'Calcule a soma da primeira janela uma vez. Depois, para cada novo índice `i`, faça `soma += xs[i] - xs[i - k]` e empurre `soma / k`.',
    tests: [
      { n: 'resultado correto', c: `assert_eq!(media_movel(&[1.0, 2.0, 3.0, 4.0, 5.0], 2), vec![1.5, 2.5, 3.5, 4.5]);` },
      { n: 'casos de borda', c: `assert!(media_movel(&[1.0], 0).is_empty());
assert!(media_movel(&[1.0, 2.0], 3).is_empty());
assert_eq!(media_movel(&[4.0, 6.0], 2), vec![5.0]);` },
      { n: 'grande o bastante para exigir O(n)', c: `let xs: Vec<f64> = (0..200_000).map(|i| (i % 100) as f64).collect();
let t = std::time::Instant::now();
let r = media_movel(&xs, 5_000);
assert_eq!(r.len(), 195_001);
assert!(t.elapsed() < std::time::Duration::from_millis(400), "lento demais: {:?}", t.elapsed());` }
    ]
  },
  {
    id: 'pf-capacidade', t: 3, lang: 'rust', file: 'alocacoes.rs', title: 'Menos alocações',
    desc: 'Dois ajustes clássicos:\n\n1. `ids_formatados` monta um `Vec<String>` com `n` itens: reserve a **capacidade exata** antes (o teste confere `capacity() == len()`).\n2. `juntar` monta `"a,b,c"` a partir de `&[&str]` em uma única `String` com capacidade suficiente, sem criar `String`s intermediárias.',
    starter: `pub fn ids_formatados(n: usize) -> Vec<String> {
    let mut v = Vec::new();
    for i in 0..n {
        v.push(format!("BAT{i}"));
    }
    v
}

pub fn juntar(partes: &[&str]) -> String {
    let mut s = String::new();
    for (i, p) in partes.iter().enumerate() {
        if i > 0 {
            s = s + &",".to_string();
        }
        s = s + &p.to_string();
    }
    s
}`,
    solution: `pub fn ids_formatados(n: usize) -> Vec<String> {
    let mut v = Vec::with_capacity(n);
    for i in 0..n {
        v.push(format!("BAT{i}"));
    }
    v
}

pub fn juntar(partes: &[&str]) -> String {
    let total: usize = partes.iter().map(|p| p.len()).sum::<usize>() + partes.len().saturating_sub(1);
    let mut s = String::with_capacity(total);
    for (i, p) in partes.iter().enumerate() {
        if i > 0 {
            s.push(',');
        }
        s.push_str(p);
    }
    s
}`,
    hint: '`Vec::with_capacity(n)`. Para a string, calcule o tamanho total, use `String::with_capacity(total)` e `push`/`push_str` (sem `to_string`).',
    tests: [
      { n: 'capacidade exata no Vec', c: `let v = ids_formatados(1000);
assert_eq!(v.len(), 1000);
assert_eq!(v.capacity(), v.len(), "o Vec cresceu em etapas (realocações)");` },
      { n: 'junta corretamente', c: `assert_eq!(juntar(&["a", "bb", "c"]), "a,bb,c");
assert_eq!(juntar(&[]), "");` },
      { n: 'string sem realocar', c: `let s = juntar(&["BAT0", "BAT1", "usb-1-3"]);
assert_eq!(s.capacity(), s.len(), "a String foi realocada ou sobrou espaço");` }
    ]
  },
  {
    id: 'pf-cow', t: 3, lang: 'rust', file: 'normalizar.rs', title: 'Só copiar quando precisa (Cow)',
    desc: 'Nomes vindos do sysfs às vezes têm espaços nas pontas. Na maioria das vezes **não** têm. Implemente `normalizar` devolvendo `Cow<str>`:\n\n- sem espaços nas pontas e já em minúsculas → `Cow::Borrowed` (nenhuma alocação);\n- caso contrário → `Cow::Owned` com o texto aparado e em minúsculas.',
    starter: `use std::borrow::Cow;

pub fn normalizar(s: &str) -> Cow<'_, str> {
    Cow::Owned(s.trim().to_lowercase())
}`,
    solution: `use std::borrow::Cow;

pub fn normalizar(s: &str) -> Cow<'_, str> {
    let t = s.trim();
    if t.len() == s.len() && !s.chars().any(|c| c.is_uppercase()) {
        Cow::Borrowed(s)
    } else {
        Cow::Owned(t.to_lowercase())
    }
}`,
    hint: 'Compare `s.trim().len()` com `s.len()` e cheque se há maiúsculas. Só aí crie a `String`.',
    tests: [
      { n: 'já normalizado não aloca', c: `assert!(matches!(normalizar("bat0"), Cow::Borrowed("bat0")));` },
      { n: 'apara espaços', c: `let r = normalizar("  usb-1-3 ");
assert!(matches!(r, Cow::Owned(_)));
assert_eq!(r, "usb-1-3");` },
      { n: 'converte maiúsculas', c: `assert_eq!(normalizar("BAT1"), "bat1");` }
    ]
  },
  {
    id: 'pf-weak', t: 7, lang: 'rust', file: 'arvore.rs', title: 'Árvore sem vazamento (Rc + Weak)',
    desc: 'Na árvore de dispositivos, o pai guarda os filhos (`Rc`) e cada filho aponta para o pai. Se o filho também usar `Rc`, forma-se um **ciclo** e a memória nunca é liberada.\n\nUse `Weak` para o ponteiro filho → pai. Implemente `adicionar_filho` e `nome_do_pai`.',
    starter: `use std::cell::RefCell;
use std::rc::{Rc, Weak};

pub struct No {
    pub nome: String,
    pub pai: RefCell<Weak<No>>,
    pub filhos: RefCell<Vec<Rc<No>>>,
}

pub fn novo(nome: &str) -> Rc<No> {
    Rc::new(No { nome: nome.to_string(), pai: RefCell::new(Weak::new()), filhos: RefCell::new(vec![]) })
}

pub fn adicionar_filho(pai: &Rc<No>, filho: &Rc<No>) {
    todo!()
}

pub fn nome_do_pai(no: &No) -> Option<String> {
    todo!()
}`,
    solution: `use std::cell::RefCell;
use std::rc::{Rc, Weak};

pub struct No {
    pub nome: String,
    pub pai: RefCell<Weak<No>>,
    pub filhos: RefCell<Vec<Rc<No>>>,
}

pub fn novo(nome: &str) -> Rc<No> {
    Rc::new(No { nome: nome.to_string(), pai: RefCell::new(Weak::new()), filhos: RefCell::new(vec![]) })
}

pub fn adicionar_filho(pai: &Rc<No>, filho: &Rc<No>) {
    *filho.pai.borrow_mut() = Rc::downgrade(pai);
    pai.filhos.borrow_mut().push(Rc::clone(filho));
}

pub fn nome_do_pai(no: &No) -> Option<String> {
    no.pai.borrow().upgrade().map(|p| p.nome.clone())
}`,
    hint: '`*filho.pai.borrow_mut() = Rc::downgrade(pai);` e `pai.filhos.borrow_mut().push(Rc::clone(filho));`. Para ler o pai: `no.pai.borrow().upgrade()`.',
    tests: [
      { n: 'liga pai e filho', c: `let hub = novo("hub-1");
let porta = novo("1-3");
adicionar_filho(&hub, &porta);
assert_eq!(nome_do_pai(&porta), Some("hub-1".to_string()));
assert_eq!(hub.filhos.borrow().len(), 1);` },
      { n: 'sem ciclo de referências fortes', c: `let hub = novo("hub-1");
let porta = novo("1-3");
adicionar_filho(&hub, &porta);
assert_eq!(Rc::strong_count(&hub), 1, "o filho não pode segurar o pai com Rc");
assert_eq!(Rc::weak_count(&hub), 1);` },
      { n: 'pai liberado vira None', c: `let porta = novo("1-3");
{
    let hub = novo("hub-1");
    adicionar_filho(&hub, &porta);
}
assert_eq!(nome_do_pai(&porta), None);` }
    ]
  }
];
