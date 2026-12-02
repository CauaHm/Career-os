/* Laboratório da fase 13 — exercícios práticos com testes. */
(window.CareerLabData = window.CareerLabData || {})['wrap'] = [
  {
    id: 'wr-heap', t: 0, lang: 'rust', file: 'mais_quentes.rs', title: 'Os N dispositivos mais quentes',
    desc: 'Revisão de estruturas de dados: devolva os `n` dispositivos com **maior temperatura**, do mais quente para o menos quente, usando um `BinaryHeap` (ou outra estratégia melhor que ordenar tudo quando `n` é pequeno).\n\nTemperaturas são em décimos de grau (`i32`), para evitar `f32` no heap. Em empate, o id menor vem primeiro.',
    starter: `use std::collections::BinaryHeap;
use std::cmp::Reverse;

pub fn mais_quentes(leituras: &[(&str, i32)], n: usize) -> Vec<String> {
    todo!()
}`,
    solution: `use std::collections::BinaryHeap;
use std::cmp::Reverse;

pub fn mais_quentes(leituras: &[(&str, i32)], n: usize) -> Vec<String> {
    if n == 0 {
        return vec![];
    }
    // min-heap de tamanho n: o topo é o "menos quente" entre os escolhidos
    let mut heap: BinaryHeap<Reverse<(i32, Reverse<&str>)>> = BinaryHeap::new();
    for &(id, t) in leituras {
        heap.push(Reverse((t, Reverse(id))));
        if heap.len() > n {
            heap.pop();
        }
    }
    let mut v: Vec<(i32, Reverse<&str>)> = heap.into_iter().map(|Reverse(x)| x).collect();
    v.sort_by(|a, b| b.cmp(a));
    v.into_iter().map(|(_, Reverse(id))| id.to_string()).collect()
}`,
    hint: 'Mantenha um min-heap de tamanho `n` com `Reverse((temp, Reverse(id)))`: quando passar de `n`, remova o topo. No fim, ordene o que sobrou do maior para o menor.',
    tests: [
      { n: 'top 2', c: `let l = [("cpu", 612), ("nvme", 705), ("acpi", 401), ("gpu", 688)];
assert_eq!(mais_quentes(&l, 2), vec!["nvme", "gpu"]);` },
      { n: 'n maior que a lista', c: `assert_eq!(mais_quentes(&[("a", 1), ("b", 3)], 5), vec!["b", "a"]);` },
      { n: 'empate pelo id', c: `assert_eq!(mais_quentes(&[("z", 500), ("a", 500), ("m", 100)], 2), vec!["a", "z"]);` },
      { n: 'n = 0', c: `assert!(mais_quentes(&[("a", 1)], 0).is_empty());` }
    ]
  },
  {
    id: 'wr-lifetime', t: 1, lang: 'rust', file: 'leitura.rs', title: 'Struct que empresta (lifetimes)',
    desc: 'Revisão de lifetimes. `Linha` guarda **referências** para pedaços de uma linha de log no formato `"dispositivo|nivel|mensagem"`, sem copiar texto.\n\n1. Complete a struct com o lifetime correto.\n2. Implemente `parse(linha: &str) -> Option<Linha>`.\n3. Implemente `mais_grave`, que devolve a referência da linha de nível mais grave (`erro` > `aviso` > `info`); em empate, a primeira.',
    starter: `#[derive(Debug, PartialEq)]
pub struct Linha<'a> {
    pub dispositivo: &'a str,
    pub nivel: &'a str,
    pub mensagem: &'a str,
}

pub fn parse(linha: &str) -> Option<Linha<'_>> {
    todo!()
}

pub fn mais_grave<'a>(linhas: &'a [Linha<'a>]) -> Option<&'a Linha<'a>> {
    todo!()
}`,
    solution: `#[derive(Debug, PartialEq)]
pub struct Linha<'a> {
    pub dispositivo: &'a str,
    pub nivel: &'a str,
    pub mensagem: &'a str,
}

pub fn parse(linha: &str) -> Option<Linha<'_>> {
    let mut it = linha.splitn(3, '|');
    Some(Linha { dispositivo: it.next()?, nivel: it.next()?, mensagem: it.next()? })
}

fn peso(nivel: &str) -> u8 {
    match nivel {
        "erro" => 3,
        "aviso" => 2,
        "info" => 1,
        _ => 0,
    }
}

pub fn mais_grave<'a>(linhas: &'a [Linha<'a>]) -> Option<&'a Linha<'a>> {
    let mut melhor: Option<&Linha> = None;
    for l in linhas {
        if melhor.map_or(true, |m| peso(l.nivel) > peso(m.nivel)) {
            melhor = Some(l);
        }
    }
    melhor
}`,
    hint: '`splitn(3, \'|\')` e `it.next()?` para cada campo. Para o mais grave, percorra guardando a melhor referência e só troque se o peso for **maior** (assim a primeira vence o empate).',
    tests: [
      { n: 'parse sem copiar', c: `let s = String::from("BAT0|aviso|saude 72%");
let l = parse(&s).unwrap();
assert_eq!(l, Linha { dispositivo: "BAT0", nivel: "aviso", mensagem: "saude 72%" });` },
      { n: 'mensagem pode conter |', c: `assert_eq!(parse("usb|info|a|b").unwrap().mensagem, "a|b");
assert_eq!(parse("incompleta"), None);` },
      { n: 'mais grave e empate', c: `let ls = vec![parse("a|info|x").unwrap(), parse("b|erro|y").unwrap(), parse("c|erro|z").unwrap()];
assert_eq!(mais_grave(&ls).unwrap().dispositivo, "b");
assert!(mais_grave(&[]).is_none());` }
    ]
  },
  {
    id: 'wr-readme', t: 6, lang: 'text', file: 'README.md', title: 'README final do devdiag',
    desc: 'Escreva o README do devdiag com esta estrutura (os testes conferem as seções):\n\n- título `# devdiag` e uma frase dizendo o que ele faz;\n- uma imagem ou GIF (`![...](...)`);\n- `## Como rodar` com um bloco de código contendo `docker compose up`;\n- `## Arquitetura` com um diagrama num bloco de código do tipo `mermaid` (três crases seguidas de `mermaid`);\n- `## Decisões` com links para pelo menos 2 ADRs (`docs/adr/...`);\n- `## Limitações` com pelo menos 2 itens.',
    starter: `# devdiag
`,
    solution: `# devdiag

Diagnóstico de hardware em bancada: detecta dispositivos via udev, lê o sysfs, roda testes em paralelo e transmite os resultados por gRPC para um painel web.

![Painel do devdiag](docs/painel.gif)

## Como rodar

\`\`\`bash
docker compose up
\`\`\`

## Arquitetura

\`\`\`mermaid
flowchart LR
  udev --> core[Domínio]
  sysfs --> core
  core --> grpc[Servidor gRPC] --> painel[Painel React]
\`\`\`

## Decisões

- [ADR-001: Rust no núcleo](docs/adr/001-rust.md)
- [ADR-002: gRPC com streaming](docs/adr/002-grpc.md)

## Limitações

- Funciona só no Linux.
- Ainda não guarda histórico de diagnósticos.
`,
    hint: 'Siga a lista na ordem. O diagrama vai num bloco que começa com três crases e `mermaid` na mesma linha, e termina com três crases.',
    tests: [
      { n: 'título e descrição', re: '^#\\s+devdiag\\s*\\n+\\s*[A-ZÀ-Ú][^\\n#]{20,}', f: '' },
      { n: 'imagem ou GIF', re: '!\\[[^\\]]*\\]\\([^)]+\\)' },
      { n: 'Como rodar com docker compose up', re: '^##\\s+Como rodar[\\s\\S]*?```[\\s\\S]*?docker compose up[\\s\\S]*?```' },
      { n: 'Arquitetura com Mermaid', re: '^##\\s+Arquitetura[\\s\\S]*?```mermaid[\\s\\S]*?```' },
      { n: 'Decisões com 2+ links de ADR', re: '^##\\s+Decis[õo]es[\\s\\S]*?\\]\\(docs\\/adr\\/[^)]+\\)[\\s\\S]*?\\]\\(docs\\/adr\\/[^)]+\\)' },
      { n: 'Limitações com 2+ itens', re: '^##\\s+Limita[çc][õo]es\\s*\\n+\\s*[-*]\\s+\\S[^\\n]*\\n\\s*[-*]\\s+\\S' }
    ]
  },
  {
    id: 'wr-adr', t: 4, lang: 'text', file: 'docs/adr/003-hexagonal.md', title: 'Escrever um ADR',
    desc: 'Registre a decisão de usar **arquitetura hexagonal** no devdiag. O ADR precisa ter:\n\n- título com número: `# ADR-003: ...`;\n- `Status:` (ex.: Aceito);\n- `## Contexto` (o problema);\n- `## Opções consideradas` com pelo menos 2 opções em lista;\n- `## Decisão`;\n- `## Consequências` com pelo menos um ponto positivo e um negativo (use as palavras "positivo"/"negativo" ou os sinais `+`/`-`/"✓"/"✗").',
    starter: `# ADR-003:
`,
    solution: `# ADR-003: Arquitetura hexagonal no devdiag

Status: Aceito

## Contexto
O domínio lia o sysfs e o udev diretamente, então os testes precisavam de hardware real e o código de diagnóstico misturava regra com acesso ao sistema.

## Opções consideradas
- Manter tudo num módulo só, testando apenas manualmente na bancada.
- Arquitetura hexagonal: o domínio define traits (portas) e o sysfs, o udev e o gRPC viram adaptadores.

## Decisão
Adotar a arquitetura hexagonal, com as portas FonteEnergia e MonitorDispositivos no crate devdiag-core.

## Consequências
- Positivo: o domínio é testado com adaptadores falsos, sem hardware, no CI.
- Negativo: mais tipos e uma camada a mais para quem chega no projeto.
`,
    hint: 'Use os títulos exatamente como no enunciado. Nas consequências, escreva uma linha começando com "Positivo:" e outra com "Negativo:".',
    tests: [
      { n: 'título com número', re: '^#\\s+ADR-0*3\\s*:\\s*\\S' },
      { n: 'status', re: '^\\**Status\\**\\s*:\\s*\\S' },
      { n: 'seção Contexto com texto', re: '^##\\s+Contexto\\s*\\n+\\s*\\S[^\\n]{20,}' },
      { n: '2+ opções consideradas', re: '^##\\s+Op[çc][õo]es consideradas\\s*\\n+\\s*[-*\\d.]+\\s+\\S[^\\n]*\\n\\s*[-*\\d.]+\\s+\\S' },
      { n: 'seção Decisão', re: '^##\\s+Decis[ãa]o\\s*\\n+\\s*\\S' },
      { n: 'consequências positivas e negativas', re: '^##\\s+Consequ[êe]ncias[\\s\\S]*(positiv|\\+|✓)[\\s\\S]*(negativ|^\\s*-\\s*-|✗)|^##\\s+Consequ[êe]ncias[\\s\\S]*(negativ|✗)[\\s\\S]*(positiv|✓)', f: 'mi' }
    ]
  }
];
