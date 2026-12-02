/* Laboratório da fase 05 — exercícios práticos com testes. */
(window.CareerLabData = window.CareerLabData || {})['rust-hw'] = [
  {
    id: 'hw-saude', t: 0, lang: 'rust', file: 'bateria.rs', title: 'Calcular a saúde da bateria',
    desc: 'Algumas baterias expõem `energy_full`/`energy_full_design` (µWh) e outras `charge_full`/`charge_full_design` (µAh). Implemente `saude`, que recebe os atributos lidos do sysfs (nome → texto) e devolve a saúde em **percentual inteiro arredondado**.\n\n- Use o par `energy_*`; se não existir, o par `charge_*`.\n- Erros: `"atributos ausentes"`, `"valor inválido"`, `"capacidade de projeto zero"`.',
    starter: `use std::collections::HashMap;

pub fn saude(attrs: &HashMap<&str, &str>) -> Result<u8, String> {
    todo!()
}`,
    solution: `use std::collections::HashMap;

fn num(attrs: &HashMap<&str, &str>, k: &str) -> Option<Result<u64, String>> {
    attrs.get(k).map(|v| v.trim().parse::<u64>().map_err(|_| "valor inválido".to_string()))
}

pub fn saude(attrs: &HashMap<&str, &str>) -> Result<u8, String> {
    let par = match (num(attrs, "energy_full"), num(attrs, "energy_full_design")) {
        (Some(a), Some(b)) => (a, b),
        _ => match (num(attrs, "charge_full"), num(attrs, "charge_full_design")) {
            (Some(a), Some(b)) => (a, b),
            _ => return Err("atributos ausentes".to_string()),
        },
    };
    let (atual, projeto) = (par.0?, par.1?);
    if projeto == 0 {
        return Err("capacidade de projeto zero".to_string());
    }
    Ok(((atual as f64 / projeto as f64) * 100.0).round() as u8)
}`,
    hint: 'Faça uma função auxiliar que lê e converte um atributo (`Option<Result<u64, String>>`). Tente o par energy; se faltar, o par charge.',
    tests: [
      { n: 'par energy_*', c: `let a = HashMap::from([("energy_full", "41870000\\n"), ("energy_full_design", "52990000\\n")]);
assert_eq!(saude(&a), Ok(79));` },
      { n: 'par charge_* como alternativa', c: `let a = HashMap::from([("charge_full", "4500000"), ("charge_full_design", "5000000")]);
assert_eq!(saude(&a), Ok(90));` },
      { n: 'atributos ausentes', c: `let a = HashMap::from([("capacity", "80")]);
assert_eq!(saude(&a), Err("atributos ausentes".to_string()));` },
      { n: 'valor inválido e projeto zero', c: `let a = HashMap::from([("energy_full", "abc"), ("energy_full_design", "100")]);
assert_eq!(saude(&a), Err("valor inválido".to_string()));
let b = HashMap::from([("energy_full", "10"), ("energy_full_design", "0")]);
assert_eq!(saude(&b), Err("capacidade de projeto zero".to_string()));` }
    ]
  },
  {
    id: 'hw-estado', t: 1, lang: 'rust', file: 'estado.rs', title: 'Classificar o estado do dispositivo',
    desc: 'Transforme as leituras em um `enum` de estado:\n\n- `status` = `"Unknown"` ou capacidade ausente → `Estado::SemLeitura`\n- saúde `< 50` → `Estado::Reprovada { saude }`\n- saúde `< 80` → `Estado::Atencao { saude }`\n- senão → `Estado::Aprovada`\n\nE implemente `aprovada()`, verdadeiro só para `Aprovada`.',
    starter: `#[derive(Debug, PartialEq)]
pub enum Estado {
    Aprovada,
    Atencao { saude: u8 },
    Reprovada { saude: u8 },
    SemLeitura,
}

pub fn classificar(saude: Option<u8>, status: &str) -> Estado {
    todo!()
}

impl Estado {
    pub fn aprovada(&self) -> bool {
        todo!()
    }
}`,
    solution: `#[derive(Debug, PartialEq)]
pub enum Estado {
    Aprovada,
    Atencao { saude: u8 },
    Reprovada { saude: u8 },
    SemLeitura,
}

pub fn classificar(saude: Option<u8>, status: &str) -> Estado {
    match saude {
        _ if status == "Unknown" => Estado::SemLeitura,
        None => Estado::SemLeitura,
        Some(s) if s < 50 => Estado::Reprovada { saude: s },
        Some(s) if s < 80 => Estado::Atencao { saude: s },
        Some(_) => Estado::Aprovada,
    }
}

impl Estado {
    pub fn aprovada(&self) -> bool {
        matches!(self, Estado::Aprovada)
    }
}`,
    hint: 'Um `match saude` com guards (`Some(s) if s < 50 => ...`). Para `aprovada`, a macro `matches!(self, Estado::Aprovada)`.',
    tests: [
      { n: 'aprovada', c: `assert_eq!(classificar(Some(91), "Discharging"), Estado::Aprovada);
assert!(classificar(Some(80), "Full").aprovada());` },
      { n: 'atenção e reprovada', c: `assert_eq!(classificar(Some(72), "Charging"), Estado::Atencao { saude: 72 });
assert_eq!(classificar(Some(30), "Charging"), Estado::Reprovada { saude: 30 });` },
      { n: 'sem leitura', c: `assert_eq!(classificar(None, "Full"), Estado::SemLeitura);
assert_eq!(classificar(Some(99), "Unknown"), Estado::SemLeitura);
assert!(!Estado::SemLeitura.aprovada());` }
    ]
  },
  {
    id: 'hw-json', t: 3, lang: 'rust', file: 'relatorio.rs', title: 'Relatório em JSON com serde',
    desc: 'Ajuste a struct para o JSON sair no formato que o painel espera:\n\n- campos em **camelCase** (`cicloCarga`, não `ciclo_carga`);\n- `cicloCarga` **omitido** quando for `None`.\n\nUse os atributos do serde, sem escrever o JSON à mão.',
    starter: `use serde::Serialize;

#[derive(Serialize)]
pub struct Relatorio {
    pub dispositivo: String,
    pub saude_pct: u8,
    pub ciclo_carga: Option<u32>,
}

pub fn para_json(r: &Relatorio) -> String {
    serde_json::to_string(r).unwrap()
}`,
    solution: `use serde::Serialize;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Relatorio {
    pub dispositivo: String,
    pub saude_pct: u8,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ciclo_carga: Option<u32>,
}

pub fn para_json(r: &Relatorio) -> String {
    serde_json::to_string(r).unwrap()
}`,
    hint: '`#[serde(rename_all = "camelCase")]` na struct e `#[serde(skip_serializing_if = "Option::is_none")]` no campo opcional.',
    tests: [
      { n: 'campos em camelCase', c: `let r = Relatorio { dispositivo: "BAT0".into(), saude_pct: 79, ciclo_carga: Some(312) };
assert_eq!(para_json(&r), r#"{"dispositivo":"BAT0","saudePct":79,"cicloCarga":312}"#);` },
      { n: 'omite cicloCarga vazio', c: `let r = Relatorio { dispositivo: "BAT1".into(), saude_pct: 90, ciclo_carga: None };
assert_eq!(para_json(&r), r#"{"dispositivo":"BAT1","saudePct":90}"#);` }
    ]
  },
  {
    id: 'hw-saida', t: 8, lang: 'rust', file: 'saida.rs', title: 'Código de saída da CLI',
    desc: 'Scripts e o CI usam o **código de saída** do devdiag. Implemente `codigo_saida`:\n\n- `0` → todos aprovados (ou lista vazia)\n- `1` → algum reprovado\n- `2` → houve erro de execução em algum (tem prioridade sobre reprovado)\n\nE `resumo`, no formato `"3 ok, 1 reprovado, 0 erro"` (sempre no singular, como os testes mostram).',
    starter: `pub enum Resultado {
    Ok,
    Reprovado,
    Erro(String),
}

pub fn codigo_saida(rs: &[Resultado]) -> i32 {
    todo!()
}

pub fn resumo(rs: &[Resultado]) -> String {
    todo!()
}`,
    solution: `pub enum Resultado {
    Ok,
    Reprovado,
    Erro(String),
}

pub fn codigo_saida(rs: &[Resultado]) -> i32 {
    if rs.iter().any(|r| matches!(r, Resultado::Erro(_))) {
        2
    } else if rs.iter().any(|r| matches!(r, Resultado::Reprovado)) {
        1
    } else {
        0
    }
}

pub fn resumo(rs: &[Resultado]) -> String {
    let ok = rs.iter().filter(|r| matches!(r, Resultado::Ok)).count();
    let rep = rs.iter().filter(|r| matches!(r, Resultado::Reprovado)).count();
    let err = rs.iter().filter(|r| matches!(r, Resultado::Erro(_))).count();
    format!("{ok} ok, {rep} reprovado, {err} erro")
}`,
    hint: '`rs.iter().any(|r| matches!(r, Resultado::Erro(_)))` para checar erro primeiro. Para contar, `filter(...).count()`.',
    tests: [
      { n: 'tudo ok = 0', c: `assert_eq!(codigo_saida(&[Resultado::Ok, Resultado::Ok]), 0);
assert_eq!(codigo_saida(&[]), 0);` },
      { n: 'reprovado = 1', c: `assert_eq!(codigo_saida(&[Resultado::Ok, Resultado::Reprovado]), 1);` },
      { n: 'erro tem prioridade = 2', c: `assert_eq!(codigo_saida(&[Resultado::Reprovado, Resultado::Erro("EIO".into())]), 2);` },
      { n: 'resumo', c: `let rs = [Resultado::Ok, Resultado::Ok, Resultado::Reprovado, Resultado::Ok];
assert_eq!(resumo(&rs), "3 ok, 1 reprovado, 0 erro");` }
    ]
  }
];
