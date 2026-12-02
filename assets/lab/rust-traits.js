/* Laboratório da fase 02 — exercícios práticos com testes. */
(window.CareerLabData = window.CareerLabData || {})['rust-traits'] = [
  {
    id: 'rt-display', t: 3, lang: 'rust', file: 'saude.rs', title: 'Display para o estado da bateria',
    desc: 'Implemente `Display` para `Saude`, para o relatório mostrar textos amigáveis:\n\n- `Boa` → `boa`\n- `Atencao(72)` → `atenção (72%)`\n- `Falha("sem resposta")` → `falha: sem resposta`',
    starter: `use std::fmt;

pub enum Saude {
    Boa,
    Atencao(u8),
    Falha(String),
}

impl fmt::Display for Saude {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        todo!()
    }
}`,
    solution: `use std::fmt;

pub enum Saude {
    Boa,
    Atencao(u8),
    Falha(String),
}

impl fmt::Display for Saude {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Saude::Boa => write!(f, "boa"),
            Saude::Atencao(p) => write!(f, "atenção ({p}%)"),
            Saude::Falha(motivo) => write!(f, "falha: {motivo}"),
        }
    }
}`,
    hint: 'Use `match self` e `write!(f, "...")` em cada braço. Dentro do `write!` dá para usar `{p}` com a variável do padrão.',
    tests: [
      { n: 'boa', c: `assert_eq!(Saude::Boa.to_string(), "boa");` },
      { n: 'atenção com percentual', c: `assert_eq!(Saude::Atencao(72).to_string(), "atenção (72%)");` },
      { n: 'falha com motivo', c: `assert_eq!(Saude::Falha("sem resposta".into()).to_string(), "falha: sem resposta");` }
    ]
  },
  {
    id: 'rt-generic', t: 1, lang: 'rust', file: 'maior.rs', title: 'Função genérica: maior valor',
    desc: 'Escreva `maior`, que devolve o **maior elemento** de um slice de qualquer tipo comparável, ou `None` se estiver vazio.\n\nA função precisa funcionar com `u32`, `f32` e `&str` (veja os testes). Ajuste os trait bounds da assinatura.',
    starter: `pub fn maior<T>(itens: &[T]) -> Option<T> {
    todo!()
}`,
    solution: `pub fn maior<T: PartialOrd + Copy>(itens: &[T]) -> Option<T> {
    let mut it = itens.iter();
    let mut melhor = *it.next()?;
    for &x in it {
        if x > melhor {
            melhor = x;
        }
    }
    Some(melhor)
}`,
    hint: 'Você precisa comparar (`PartialOrd`, porque `f32` não é `Ord`) e devolver uma cópia (`Copy`). Assinatura: `pub fn maior<T: PartialOrd + Copy>(itens: &[T]) -> Option<T>`.',
    tests: [
      { n: 'números inteiros', c: `assert_eq!(maior(&[3u32, 9, 4]), Some(9));` },
      { n: 'ponto flutuante', c: `assert_eq!(maior(&[36.5f32, 41.0, 39.9]), Some(41.0));` },
      { n: 'strings', c: `assert_eq!(maior(&["bat0", "usb-3", "eth0"]), Some("usb-3"));` },
      { n: 'vazio', c: `let v: [u8; 0] = [];
assert_eq!(maior(&v), None);` }
    ]
  },
  {
    id: 'rt-dyn', t: 2, lang: 'rust', file: 'diagnosticos.rs', title: 'Executar diagnósticos diferentes',
    desc: 'O devdiag tem diagnósticos de tipos diferentes numa mesma lista. Implemente:\n\n1. `Diagnostico` para `Bateria` (passa se `saude >= 80`) e para `Usb` (passa se `conectado`).\n2. `executar_todos`, que devolve uma linha por diagnóstico no formato `"nome: ok"` ou `"nome: falhou"`.',
    starter: `pub trait Diagnostico {
    fn nome(&self) -> String;
    fn passou(&self) -> bool;
}

pub struct Bateria { pub saude: u8 }
pub struct Usb { pub porta: String, pub conectado: bool }

impl Diagnostico for Bateria {
    fn nome(&self) -> String { todo!() }      // "bateria"
    fn passou(&self) -> bool { todo!() }      // saude >= 80
}

impl Diagnostico for Usb {
    fn nome(&self) -> String { todo!() }      // "usb <porta>"
    fn passou(&self) -> bool { todo!() }      // conectado
}

pub fn executar_todos(diags: &[Box<dyn Diagnostico>]) -> Vec<String> {
    todo!()
}`,
    solution: `pub trait Diagnostico {
    fn nome(&self) -> String;
    fn passou(&self) -> bool;
}

pub struct Bateria { pub saude: u8 }
pub struct Usb { pub porta: String, pub conectado: bool }

impl Diagnostico for Bateria {
    fn nome(&self) -> String { "bateria".to_string() }
    fn passou(&self) -> bool { self.saude >= 80 }
}

impl Diagnostico for Usb {
    fn nome(&self) -> String { format!("usb {}", self.porta) }
    fn passou(&self) -> bool { self.conectado }
}

pub fn executar_todos(diags: &[Box<dyn Diagnostico>]) -> Vec<String> {
    diags
        .iter()
        .map(|d| format!("{}: {}", d.nome(), if d.passou() { "ok" } else { "falhou" }))
        .collect()
}`,
    hint: '`impl Diagnostico for Usb { fn nome(&self) -> String { format!("usb {}", self.porta) } ... }`. Em `executar_todos`, `iter().map(...).collect()`.',
    tests: [
      { n: 'lista vazia', c: `assert!(executar_todos(&[]).is_empty());` },
      { n: 'tipos misturados', c: `let diags: Vec<Box<dyn Diagnostico>> = vec![
    Box::new(Bateria { saude: 91 }),
    Box::new(Usb { porta: "1-3".into(), conectado: false }),
];
assert_eq!(executar_todos(&diags), vec!["bateria: ok", "usb 1-3: falhou"]);` },
      { n: 'limite de 80 passa', c: `let diags: Vec<Box<dyn Diagnostico>> = vec![Box::new(Bateria { saude: 80 }), Box::new(Bateria { saude: 79 })];
assert_eq!(executar_todos(&diags), vec!["bateria: ok", "bateria: falhou"]);` }
    ]
  },
  {
    id: 'rt-iter', t: 4, lang: 'rust', file: 'varredura.rs', title: 'Seu próprio Iterator',
    desc: 'A bancada tem portas numeradas de `1` a `total`, mas algumas estão marcadas como **com defeito**. Implemente `Iterator` para `Varredura`, gerando os nomes `"porta-N"` só das portas boas, em ordem.\n\nDepois, os testes usam métodos de iterador (`count`, `take`, `collect`) que você ganha de graça.',
    starter: `pub struct Varredura {
    pub atual: u32,
    pub total: u32,
    pub defeito: Vec<u32>,
}

impl Varredura {
    pub fn nova(total: u32, defeito: Vec<u32>) -> Self {
        Varredura { atual: 0, total, defeito }
    }
}

impl Iterator for Varredura {
    type Item = String;

    fn next(&mut self) -> Option<String> {
        todo!()
    }
}`,
    solution: `pub struct Varredura {
    pub atual: u32,
    pub total: u32,
    pub defeito: Vec<u32>,
}

impl Varredura {
    pub fn nova(total: u32, defeito: Vec<u32>) -> Self {
        Varredura { atual: 0, total, defeito }
    }
}

impl Iterator for Varredura {
    type Item = String;

    fn next(&mut self) -> Option<String> {
        while self.atual < self.total {
            self.atual += 1;
            if !self.defeito.contains(&self.atual) {
                return Some(format!("porta-{}", self.atual));
            }
        }
        None
    }
}`,
    hint: 'Em `next`, avance `atual` num `while self.atual < self.total`, pule as portas em `defeito` e retorne `Some(format!("porta-{}", n))` na primeira boa. Quando acabar, `None`.',
    tests: [
      { n: 'todas boas', c: `let v: Vec<String> = Varredura::nova(3, vec![]).collect();
assert_eq!(v, vec!["porta-1", "porta-2", "porta-3"]);` },
      { n: 'pula as com defeito', c: `let v: Vec<String> = Varredura::nova(5, vec![2, 4]).collect();
assert_eq!(v, vec!["porta-1", "porta-3", "porta-5"]);` },
      { n: 'funciona com adaptadores', c: `assert_eq!(Varredura::nova(10, vec![1]).count(), 9);
assert_eq!(Varredura::nova(10, vec![]).take(2).last(), Some("porta-2".to_string()));` }
    ]
  },
  {
    id: 'rt-erros', t: 9, lang: 'rust', file: 'leitura.rs', title: 'Erros tipados na leitura',
    desc: 'Converta o texto lido do sysfs em percentual (`0..=100`), devolvendo erros **tipados**:\n\n- texto vazio (depois do `trim`) → `ErroLeitura::Vazio`\n- não numérico → `ErroLeitura::NaoNumerico(texto)`\n- acima de 100 → `ErroLeitura::ForaDaFaixa(valor)`\n\nTrate o erro do `parse` com `map_err`, convertendo para o seu tipo de erro.',
    starter: `#[derive(Debug, PartialEq)]
pub enum ErroLeitura {
    Vazio,
    NaoNumerico(String),
    ForaDaFaixa(u32),
}

pub fn ler_percentual(texto: &str) -> Result<u8, ErroLeitura> {
    todo!()
}`,
    solution: `#[derive(Debug, PartialEq)]
pub enum ErroLeitura {
    Vazio,
    NaoNumerico(String),
    ForaDaFaixa(u32),
}

pub fn ler_percentual(texto: &str) -> Result<u8, ErroLeitura> {
    let t = texto.trim();
    if t.is_empty() {
        return Err(ErroLeitura::Vazio);
    }
    let v: u32 = t.parse().map_err(|_| ErroLeitura::NaoNumerico(t.to_string()))?;
    if v > 100 {
        return Err(ErroLeitura::ForaDaFaixa(v));
    }
    Ok(v as u8)
}`,
    hint: '`let t = texto.trim();` → teste vazio → `t.parse::<u32>().map_err(|_| ErroLeitura::NaoNumerico(t.to_string()))?` → cheque a faixa.',
    tests: [
      { n: 'valor válido com quebra de linha', c: `assert_eq!(ler_percentual("79\\n"), Ok(79));` },
      { n: 'vazio', c: `assert_eq!(ler_percentual("  \\n"), Err(ErroLeitura::Vazio));` },
      { n: 'não numérico', c: `assert_eq!(ler_percentual("abc"), Err(ErroLeitura::NaoNumerico("abc".into())));` },
      { n: 'fora da faixa', c: `assert_eq!(ler_percentual("140"), Err(ErroLeitura::ForaDaFaixa(140)));` }
    ]
  }
];
