/* Laboratório da fase 10 — exercícios práticos com testes. */
(window.CareerLabData = window.CareerLabData || {})['arch'] = [
  {
    id: 'ar-porta', t: 3, lang: 'rust', file: 'servico.rs', title: 'Inversão de dependência com trait',
    desc: 'O serviço de relatório lia o sysfs direto, então não dava para testar. Agora ele depende da **porta** `FonteEnergia`.\n\n1. Implemente `FonteEnergia` para `FonteFalsa` (lê do `HashMap`).\n2. Implemente `relatorio`, genérico em qualquer `FonteEnergia`: uma linha por id, `"BAT0: 79%"` ou `"BAT9: indisponível"`.',
    starter: `use std::collections::HashMap;

pub trait FonteEnergia {
    fn saude(&self, id: &str) -> Option<u8>;
}

pub struct FonteFalsa {
    pub valores: HashMap<String, u8>,
}

impl FonteEnergia for FonteFalsa {
    fn saude(&self, id: &str) -> Option<u8> {
        todo!()
    }
}

pub fn relatorio<F: FonteEnergia>(fonte: &F, ids: &[&str]) -> Vec<String> {
    todo!()
}`,
    solution: `use std::collections::HashMap;

pub trait FonteEnergia {
    fn saude(&self, id: &str) -> Option<u8>;
}

pub struct FonteFalsa {
    pub valores: HashMap<String, u8>,
}

impl FonteEnergia for FonteFalsa {
    fn saude(&self, id: &str) -> Option<u8> {
        self.valores.get(id).copied()
    }
}

pub fn relatorio<F: FonteEnergia>(fonte: &F, ids: &[&str]) -> Vec<String> {
    ids.iter()
        .map(|id| match fonte.saude(id) {
            Some(s) => format!("{id}: {s}%"),
            None => format!("{id}: indisponível"),
        })
        .collect()
}`,
    hint: '`self.valores.get(id).copied()`. Em `relatorio`, `ids.iter().map(|id| match fonte.saude(id) { ... }).collect()`.',
    tests: [
      { n: 'usa a fonte injetada', c: `let f = FonteFalsa { valores: HashMap::from([("BAT0".to_string(), 79)]) };
assert_eq!(relatorio(&f, &["BAT0"]), vec!["BAT0: 79%"]);` },
      { n: 'id ausente', c: `let f = FonteFalsa { valores: HashMap::new() };
assert_eq!(relatorio(&f, &["BAT9"]), vec!["BAT9: indisponível"]);` },
      { n: 'qualquer implementação serve', c: `struct Fixa;
impl FonteEnergia for Fixa { fn saude(&self, _: &str) -> Option<u8> { Some(100) } }
assert_eq!(relatorio(&Fixa, &["A", "B"]), vec!["A: 100%", "B: 100%"]);` }
    ]
  },
  {
    id: 'ar-builder', t: 4, lang: 'rust', file: 'config.rs', title: 'Builder com validação',
    desc: 'Crie a configuração do diagnóstico com um **builder**:\n\n- padrões: `limite_saude = 80`, `timeout_ms = 2000`, `paralelo = false`;\n- métodos encadeáveis `limite_saude(u8)`, `timeout_ms(u64)`, `paralelo(bool)`;\n- `build()` devolve `Err` se `limite_saude > 100` (`"limite_saude deve ser 0..=100"`) ou `timeout_ms == 0` (`"timeout_ms deve ser > 0"`).',
    starter: `#[derive(Debug, PartialEq)]
pub struct Config {
    pub limite_saude: u8,
    pub timeout_ms: u64,
    pub paralelo: bool,
}

pub struct ConfigBuilder {
    limite_saude: u8,
    timeout_ms: u64,
    paralelo: bool,
}

impl Config {
    pub fn builder() -> ConfigBuilder {
        todo!()
    }
}

impl ConfigBuilder {
    pub fn limite_saude(mut self, v: u8) -> Self { todo!() }
    pub fn timeout_ms(mut self, v: u64) -> Self { todo!() }
    pub fn paralelo(mut self, v: bool) -> Self { todo!() }
    pub fn build(self) -> Result<Config, String> { todo!() }
}`,
    solution: `#[derive(Debug, PartialEq)]
pub struct Config {
    pub limite_saude: u8,
    pub timeout_ms: u64,
    pub paralelo: bool,
}

pub struct ConfigBuilder {
    limite_saude: u8,
    timeout_ms: u64,
    paralelo: bool,
}

impl Config {
    pub fn builder() -> ConfigBuilder {
        ConfigBuilder { limite_saude: 80, timeout_ms: 2000, paralelo: false }
    }
}

impl ConfigBuilder {
    pub fn limite_saude(mut self, v: u8) -> Self { self.limite_saude = v; self }
    pub fn timeout_ms(mut self, v: u64) -> Self { self.timeout_ms = v; self }
    pub fn paralelo(mut self, v: bool) -> Self { self.paralelo = v; self }
    pub fn build(self) -> Result<Config, String> {
        if self.limite_saude > 100 {
            return Err("limite_saude deve ser 0..=100".into());
        }
        if self.timeout_ms == 0 {
            return Err("timeout_ms deve ser > 0".into());
        }
        Ok(Config { limite_saude: self.limite_saude, timeout_ms: self.timeout_ms, paralelo: self.paralelo })
    }
}`,
    hint: 'Cada método recebe `mut self`, altera o campo e devolve `self`. O `build` valida antes de montar a `Config`.',
    tests: [
      { n: 'valores padrão', c: `assert_eq!(Config::builder().build(), Ok(Config { limite_saude: 80, timeout_ms: 2000, paralelo: false }));` },
      { n: 'encadeamento', c: `let c = Config::builder().limite_saude(90).paralelo(true).timeout_ms(500).build().unwrap();
assert_eq!((c.limite_saude, c.timeout_ms, c.paralelo), (90, 500, true));` },
      { n: 'validação', c: `assert_eq!(Config::builder().limite_saude(150).build(), Err("limite_saude deve ser 0..=100".to_string()));
assert_eq!(Config::builder().timeout_ms(0).build(), Err("timeout_ms deve ser > 0".to_string()));` }
    ]
  },
  {
    id: 'ar-typestate', t: 5, lang: 'rust', file: 'teste_bancada.rs', title: 'Typestate: só transições válidas compilam',
    desc: 'Um teste de bancada passa por `Pendente → Rodando → Concluido`. Com **typestate**, chamar `concluir` num teste pendente nem compila.\n\nImplemente:\n\n- `Teste::<Pendente>::novo(dispositivo)`;\n- `iniciar(self) -> Teste<Rodando>` (só em `Pendente`);\n- `concluir(self, aprovado: bool) -> Teste<Concluido>` (só em `Rodando`);\n- `resultado(&self) -> String` (só em `Concluido`): `"BAT0: aprovado"` ou `"BAT0: reprovado"`.',
    starter: `use std::marker::PhantomData;

pub struct Pendente;
pub struct Rodando;
pub struct Concluido;

pub struct Teste<S> {
    pub dispositivo: String,
    aprovado: bool,
    _estado: PhantomData<S>,
}

impl Teste<Pendente> {
    pub fn novo(dispositivo: &str) -> Self {
        todo!()
    }
    pub fn iniciar(self) -> Teste<Rodando> {
        todo!()
    }
}

impl Teste<Rodando> {
    pub fn concluir(self, aprovado: bool) -> Teste<Concluido> {
        todo!()
    }
}

impl Teste<Concluido> {
    pub fn resultado(&self) -> String {
        todo!()
    }
}`,
    solution: `use std::marker::PhantomData;

pub struct Pendente;
pub struct Rodando;
pub struct Concluido;

pub struct Teste<S> {
    pub dispositivo: String,
    aprovado: bool,
    _estado: PhantomData<S>,
}

impl Teste<Pendente> {
    pub fn novo(dispositivo: &str) -> Self {
        Teste { dispositivo: dispositivo.to_string(), aprovado: false, _estado: PhantomData }
    }
    pub fn iniciar(self) -> Teste<Rodando> {
        Teste { dispositivo: self.dispositivo, aprovado: false, _estado: PhantomData }
    }
}

impl Teste<Rodando> {
    pub fn concluir(self, aprovado: bool) -> Teste<Concluido> {
        Teste { dispositivo: self.dispositivo, aprovado, _estado: PhantomData }
    }
}

impl Teste<Concluido> {
    pub fn resultado(&self) -> String {
        format!("{}: {}", self.dispositivo, if self.aprovado { "aprovado" } else { "reprovado" })
    }
}`,
    hint: 'Cada transição consome `self` e monta um `Teste { dispositivo: self.dispositivo, aprovado, _estado: PhantomData }` com o novo tipo de estado.',
    tests: [
      { n: 'fluxo completo aprovado', c: `let t = Teste::novo("BAT0").iniciar().concluir(true);
assert_eq!(t.resultado(), "BAT0: aprovado");` },
      { n: 'fluxo reprovado', c: `assert_eq!(Teste::novo("usb-1-3").iniciar().concluir(false).resultado(), "usb-1-3: reprovado");` },
      { n: 'dispositivo preservado', c: `let r = Teste::novo("BAT1").iniciar();
assert_eq!(r.dispositivo, "BAT1");` }
    ]
  },
  {
    id: 'ar-newtype', t: 4, lang: 'rust', file: 'percentual.rs', title: 'Newtype que valida na criação',
    desc: 'Crie o tipo `Percentual` que **nunca** guarda um valor inválido:\n\n- `Percentual::novo(v: u8) -> Option<Percentual>` (aceita `0..=100`);\n- `Percentual::de_fracao(atual, projeto)` calcula e arredonda (ex.: `41870/52990` → `79`), `None` se `projeto == 0`;\n- `Display` mostrando `"79%"`;\n- `valor()` devolve o `u8`.\n\nO campo interno é privado: ninguém de fora cria um `Percentual(150)`.',
    starter: `use std::fmt;

#[derive(Debug, Clone, Copy, PartialEq, PartialOrd)]
pub struct Percentual(u8);

impl Percentual {
    pub fn novo(v: u8) -> Option<Percentual> {
        todo!()
    }
    pub fn de_fracao(atual: u64, projeto: u64) -> Option<Percentual> {
        todo!()
    }
    pub fn valor(&self) -> u8 {
        todo!()
    }
}

impl fmt::Display for Percentual {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        todo!()
    }
}`,
    solution: `use std::fmt;

#[derive(Debug, Clone, Copy, PartialEq, PartialOrd)]
pub struct Percentual(u8);

impl Percentual {
    pub fn novo(v: u8) -> Option<Percentual> {
        (v <= 100).then_some(Percentual(v))
    }
    pub fn de_fracao(atual: u64, projeto: u64) -> Option<Percentual> {
        if projeto == 0 {
            return None;
        }
        let p = (atual as f64 / projeto as f64 * 100.0).round();
        Percentual::novo(p.min(255.0) as u8)
    }
    pub fn valor(&self) -> u8 {
        self.0
    }
}

impl fmt::Display for Percentual {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}%", self.0)
    }
}`,
    hint: '`(v <= 100).then_some(Percentual(v))`. Em `de_fracao`, calcule em `f64`, arredonde e reaproveite `novo` (que já valida).',
    tests: [
      { n: 'cria só valores válidos', c: `assert_eq!(Percentual::novo(79).map(|p| p.valor()), Some(79));
assert_eq!(Percentual::novo(101), None);` },
      { n: 'calcula de uma fração', c: `assert_eq!(Percentual::de_fracao(41870, 52990).map(|p| p.valor()), Some(79));
assert_eq!(Percentual::de_fracao(1, 0), None);` },
      { n: 'acima de 100% vira None', c: `assert_eq!(Percentual::de_fracao(120, 100), None);` },
      { n: 'exibe com %', c: `assert_eq!(Percentual::novo(80).unwrap().to_string(), "80%");` }
    ]
  }
];
