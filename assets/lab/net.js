/* Laboratório da fase 08 — exercícios práticos com testes. */
(window.CareerLabData = window.CareerLabData || {})['net'] = [
  {
    id: 'net-subrede', t: 0, lang: 'rust', file: 'rede.rs', title: 'Mesma sub-rede?',
    desc: 'A bancada só aceita conexões de máquinas da mesma sub-rede. Implemente `mesma_rede(a, b, prefixo)` para endereços IPv4 com prefixo CIDR (`/0` a `/32`).\n\nEx.: `192.168.1.10` e `192.168.1.200` estão na mesma `/24`, mas não na mesma `/25`.',
    starter: `use std::net::Ipv4Addr;

pub fn mesma_rede(a: Ipv4Addr, b: Ipv4Addr, prefixo: u8) -> bool {
    todo!()
}`,
    solution: `use std::net::Ipv4Addr;

pub fn mesma_rede(a: Ipv4Addr, b: Ipv4Addr, prefixo: u8) -> bool {
    let mascara: u32 = if prefixo == 0 { 0 } else { u32::MAX << (32 - prefixo.min(32) as u32) };
    (u32::from(a) & mascara) == (u32::from(b) & mascara)
}`,
    hint: 'Converta para `u32` com `u32::from(ip)`. A máscara de `/n` é `u32::MAX << (32 - n)` (cuidado: `/0` precisa ser tratado à parte, porque deslocar 32 bits estoura).',
    tests: [
      { n: '/24', c: `assert!(mesma_rede("192.168.1.10".parse().unwrap(), "192.168.1.200".parse().unwrap(), 24));` },
      { n: '/25 separa', c: `assert!(!mesma_rede("192.168.1.10".parse().unwrap(), "192.168.1.200".parse().unwrap(), 25));` },
      { n: 'redes diferentes', c: `assert!(!mesma_rede("10.0.0.1".parse().unwrap(), "10.0.1.1".parse().unwrap(), 24));` },
      { n: 'extremos /0 e /32', c: `assert!(mesma_rede("1.2.3.4".parse().unwrap(), "200.1.1.1".parse().unwrap(), 0));
assert!(mesma_rede("1.2.3.4".parse().unwrap(), "1.2.3.4".parse().unwrap(), 32));
assert!(!mesma_rede("1.2.3.4".parse().unwrap(), "1.2.3.5".parse().unwrap(), 32));` }
    ]
  },
  {
    id: 'net-entrada', t: 9, lang: 'rust', file: 'validacao.rs', title: 'Validar o id do dispositivo (path traversal)',
    desc: 'O id vem da requisição e vira parte de um caminho no sysfs. Valide com uma **lista permitida**, sem usar a crate regex:\n\n- baterias: `BAT` seguido de 1 ou 2 dígitos (`BAT0`, `BAT12`);\n- USB: números separados por `-` e `.` no formato `1-3`, `2-1.4` (começa com dígito, um `-`, depois dígitos e pontos, sem terminar em ponto).\n\nQualquer coisa com `/`, `..` ou vazia é inválida.',
    starter: `pub fn id_valido(id: &str) -> bool {
    todo!()
}

pub fn caminho_seguro(id: &str) -> Option<String> {
    // devolve "/sys/class/power_supply/<id>" ou "/sys/bus/usb/devices/<id>" se o id for válido
    todo!()
}`,
    solution: `fn digitos(s: &str) -> bool {
    !s.is_empty() && s.bytes().all(|b| b.is_ascii_digit())
}

fn bateria(id: &str) -> bool {
    id.strip_prefix("BAT").map_or(false, |r| digitos(r) && r.len() <= 2)
}

fn usb(id: &str) -> bool {
    match id.split_once('-') {
        Some((bus, resto)) => digitos(bus) && !resto.is_empty() && resto.split('.').all(digitos),
        None => false,
    }
}

pub fn id_valido(id: &str) -> bool {
    bateria(id) || usb(id)
}

pub fn caminho_seguro(id: &str) -> Option<String> {
    if bateria(id) {
        Some(format!("/sys/class/power_supply/{id}"))
    } else if usb(id) {
        Some(format!("/sys/bus/usb/devices/{id}"))
    } else {
        None
    }
}`,
    hint: 'Separe em funções pequenas: `bateria(id)` com `strip_prefix("BAT")` e `usb(id)` com `split_once(\'-\')` e `split(\'.\')`, conferindo que cada pedaço só tem dígitos.',
    tests: [
      { n: 'baterias válidas', c: `assert!(id_valido("BAT0"));
assert!(id_valido("BAT12"));
assert!(!id_valido("BAT"));
assert!(!id_valido("BAT123"));` },
      { n: 'USB válidos', c: `assert!(id_valido("1-3"));
assert!(id_valido("2-1.4"));
assert!(!id_valido("2-1."));
assert!(!id_valido("-1"));` },
      { n: 'bloqueia path traversal', c: `assert!(!id_valido("../../etc/shadow"));
assert!(!id_valido("BAT0/../../etc"));
assert!(!id_valido(""));
assert_eq!(caminho_seguro("../x"), None);` },
      { n: 'monta o caminho certo', c: `assert_eq!(caminho_seguro("BAT1").as_deref(), Some("/sys/class/power_supply/BAT1"));
assert_eq!(caminho_seguro("1-3").as_deref(), Some("/sys/bus/usb/devices/1-3"));` }
    ]
  },
  {
    id: 'net-token', t: 7, lang: 'rust', file: 'auth.rs', title: 'Autenticar por token',
    desc: 'O servidor recebe o header `authorization: Bearer <token>`. Implemente:\n\n1. `extrair_token`, que devolve o token (sem o `Bearer `) ou `None` se o formato estiver errado;\n2. `tokens_iguais`, uma comparação **em tempo constante**: percorre todos os bytes mesmo depois de achar diferença (use XOR e OR acumulado), para não vazar informação pelo tempo de resposta.',
    starter: `pub fn extrair_token(header: &str) -> Option<&str> {
    todo!()
}

pub fn tokens_iguais(a: &[u8], b: &[u8]) -> bool {
    todo!()
}`,
    solution: `pub fn extrair_token(header: &str) -> Option<&str> {
    let t = header.strip_prefix("Bearer ")?.trim();
    if t.is_empty() { None } else { Some(t) }
}

pub fn tokens_iguais(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut dif = 0u8;
    for (x, y) in a.iter().zip(b) {
        dif |= x ^ y;
    }
    dif == 0
}`,
    hint: 'Para comparar: se os tamanhos diferem, `false`; senão acumule `dif |= x ^ y` em todos os pares e retorne `dif == 0`.',
    tests: [
      { n: 'extrai o token', c: `assert_eq!(extrair_token("Bearer abc123"), Some("abc123"));` },
      { n: 'formato inválido', c: `assert_eq!(extrair_token("Basic abc"), None);
assert_eq!(extrair_token("Bearer "), None);
assert_eq!(extrair_token("abc"), None);` },
      { n: 'compara corretamente', c: `assert!(tokens_iguais(b"segredo", b"segredo"));
assert!(!tokens_iguais(b"segredo", b"segredO"));
assert!(!tokens_iguais(b"seg", b"segredo"));` }
    ]
  },
  {
    id: 'net-tcpdump', t: 6, lang: 'text', file: 'captura.sh', title: 'Capturar o tráfego do gRPC',
    desc: 'O painel não recebe eventos do devdiag. Escreva os comandos para:\n\n1. capturar em **todas as interfaces** só o tráfego da **porta 50051**, salvando em `grpc.pcap`;\n2. ler o arquivo depois mostrando só pacotes com a flag **SYN** (início de conexão).',
    starter: `# um comando por linha
`,
    solution: `sudo tcpdump -i any port 50051 -w grpc.pcap
tcpdump -r grpc.pcap 'tcp[tcpflags] & tcp-syn != 0'`,
    hint: 'Captura: `tcpdump -i any port 50051 -w grpc.pcap`. Leitura com filtro de flag: `tcpdump -r grpc.pcap \'tcp[tcpflags] & tcp-syn != 0\'`.',
    tests: [
      { n: 'captura em todas as interfaces', re: '^\\s*(sudo\\s+)?tcpdump\\b[^\\n]*-i\\s*any' },
      { n: 'filtra a porta 50051', re: '^\\s*(sudo\\s+)?tcpdump\\b[^\\n]*port\\s+50051' },
      { n: 'salva em grpc.pcap', re: '^\\s*(sudo\\s+)?tcpdump\\b[^\\n]*-w\\s+grpc\\.pcap' },
      { n: 'lê o arquivo filtrando SYN', re: '^\\s*(sudo\\s+)?tcpdump\\b[^\\n]*-r\\s+grpc\\.pcap[^\\n]*(tcp-syn|tcp\\[13\\]\\s*&\\s*2)' }
    ]
  }
];
