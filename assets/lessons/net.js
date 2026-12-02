/* Fase 08 — Redes e segurança */
(window.CareerLessons = window.CareerLessons || { data: {} }).data['net'] = [
  /* 0 — IP, sub-redes, portas */
  {
    d: `Todo dispositivo numa rede tem um **endereço IP**:

- **IPv4** — 4 números de 0 a 255: \`192.168.1.42\`. **IPv6** — 128 bits em hexadecimal: \`fe80::1a2b:3c4d\`.
- **Sub-rede (CIDR)** — \`192.168.1.0/24\` = os primeiros 24 bits são a rede; os 8 restantes (256 endereços) são hosts. \`/16\` = 65.536 endereços.
- **Faixas privadas**: \`10.0.0.0/8\`, \`172.16.0.0/12\`, \`192.168.0.0/16\` — não roteiam na internet; saem via **NAT** do roteador.
- **127.0.0.1** (localhost) é a própria máquina; **0.0.0.0** num servidor significa "escute em todas as interfaces".

O IP leva o pacote até a máquina; a **porta** (0–65535) leva até o **programa**: 22 SSH, 80 HTTP, 443 HTTPS, 50051 (convenção comum para gRPC). Um socket é identificado por IP + porta + protocolo.`,
    why: `"O painel não conecta no devdiag" quase sempre é: servidor escutando em 127.0.0.1 (só local) em vez de 0.0.0.0, porta errada, ou máquinas em sub-redes diferentes sem rota. Saber ler um IP/CIDR resolve metade dos problemas de rede de uma bancada.`,
    viz: { type: 'terminal', title: 'Investigando a rede da máquina', host: 'voce@bancada', cmds: [
      { cmd: 'ip -brief addr', out: 'lo               UNKNOWN        127.0.0.1/8 ::1/128\nwlp0s20f3        UP             192.168.1.42/24 fe80::a6c3:f0ff:fe12:3456/64\nenx00e04c680001  UP             10.20.0.15/16', note: 'wi-fi numa /24, rede da fábrica numa /16' },
      { cmd: 'ip route', out: 'default via 192.168.1.1 dev wlp0s20f3\n10.20.0.0/16 dev enx00e04c680001 proto kernel scope link src 10.20.0.15\n192.168.1.0/24 dev wlp0s20f3 proto kernel scope link src 192.168.1.42' },
      { cmd: 'ss -ltnp', out: 'State   Recv-Q  Send-Q  Local Address:Port   Peer Address:Port  Process\nLISTEN  0       128     127.0.0.1:50051      0.0.0.0:*          users:(("devdiag",pid=4120))\nLISTEN  0       128     0.0.0.0:22           0.0.0.0:*          users:(("sshd",pid=812))', note: 'devdiag só escuta em 127.0.0.1 → ninguém de fora conecta!' },
      { cmd: 'devdiag servir --endereco 0.0.0.0:50051 &', out: '[1] 4188\nINFO devdiag: servindo em 0.0.0.0:50051' }
    ] },
    ex: [
      { t: 'Escutando corretamente em Rust', code: `use std::net::SocketAddr;

// 127.0.0.1 → só a própria máquina. 0.0.0.0 → todas as interfaces.
let local: SocketAddr = "127.0.0.1:50051".parse()?;
let todas: SocketAddr = "0.0.0.0:50051".parse()?;
let ipv6_todas: SocketAddr = "[::]:50051".parse()?;   // IPv6 (e IPv4 em muitos sistemas)

// Exponha só o necessário: na bancada, talvez só a interface da rede da fábrica
let fabrica: SocketAddr = "10.20.0.15:50051".parse()?;` }
    ],
    key: ['IP identifica a máquina; porta identifica o programa.', 'CIDR: /24 = 256 endereços; faixas privadas 10/8, 172.16/12, 192.168/16.', '127.0.0.1 = só local; 0.0.0.0 = todas as interfaces.', '`ip addr`, `ip route`, `ss -ltnp` para investigar.'],
    q: { q: 'Seu servidor escuta em 127.0.0.1:50051. Quem consegue conectar?', o: ['Qualquer máquina da rede', 'Só programas na própria máquina', 'Só máquinas da mesma sub-rede'], a: 1, e: '127.0.0.1 é a interface de loopback.' },
    links: [['MDN — O que é um IP', 'https://developer.mozilla.org/pt-BR/docs/Glossary/IP_Address'], ['man ss(8)', 'https://man7.org/linux/man-pages/man8/ss.8.html'], ['man ip(8)', 'https://man7.org/linux/man-pages/man8/ip.8.html']]
  },
  /* 1 — DNS */
  {
    d: `**DNS** traduz nomes (\`api.exemplo.com\`) em endereços IP. A resolução, simplificada:

1. Seu programa pergunta ao **resolvedor local** (configurado em \`/etc/resolv.conf\`, muitas vezes o systemd-resolved).
2. Se não tem em cache, o resolvedor pergunta aos **servidores raiz** → servidor do **TLD** (\`.com\`) → servidor **autoritativo** do domínio.
3. A resposta volta com um **TTL** (quanto tempo pode ficar em cache).

Tipos de registro: **A** (IPv4), **AAAA** (IPv6), **CNAME** (apelido para outro nome), **MX** (e-mail), **TXT** (texto livre), **SRV** (serviço + porta).

\`/etc/hosts\` tem prioridade sobre o DNS na maioria das configurações — útil para testes. Ferramentas: \`dig\`, \`nslookup\`, \`resolvectl query\`.`,
    why: `Configurar o devdiag para falar com \`servidor-diag.fabrica.local\` em vez de um IP fixo depende de DNS funcionando. E "funciona por IP mas não pelo nome" é um sintoma clássico que você vai diagnosticar com \`dig\`.`,
    viz: { type: 'sequence', title: 'Resolvendo servidor-diag.empresa.com', actors: ['devdiag', 'Resolvedor', 'Raiz', '.com', 'Autoritativo'], steps: [
      { from: 0, to: 1, label: 'A? servidor-diag.empresa.com', note: 'getaddrinfo pergunta ao resolvedor local.' },
      { from: 1, to: 2, label: 'quem cuida de .com?' },
      { from: 2, to: 1, label: 'pergunte a a.gtld-servers.net', kind: 'res' },
      { from: 1, to: 3, label: 'quem cuida de empresa.com?' },
      { from: 3, to: 1, label: 'pergunte a ns1.empresa.com', kind: 'res' },
      { from: 1, to: 4, label: 'A? servidor-diag.empresa.com' },
      { from: 4, to: 1, label: '10.20.5.7 (TTL 300)', kind: 'res' },
      { from: 1, to: 0, label: '10.20.5.7', kind: 'res', note: 'Fica em cache por 300 s; próximas consultas são instantâneas.' }
    ] },
    ex: [
      { t: 'Ferramentas', lang: 'bash', code: `dig +short servidor-diag.empresa.com          # 10.20.5.7
dig servidor-diag.empresa.com AAAA            # IPv6
dig +trace exemplo.com                        # mostra a cadeia raiz → TLD → autoritativo
resolvectl query servidor-diag.empresa.com    # pelo systemd-resolved
getent hosts servidor-diag.empresa.com        # como os programas resolvem (inclui /etc/hosts)` },
      { t: 'Resolvendo em Rust', code: `use std::net::ToSocketAddrs;

let enderecos: Vec<_> = "servidor-diag.empresa.com:50051".to_socket_addrs()?.collect();
println!("{enderecos:?}");      // pode vir IPv4 e IPv6
// Em async: tokio::net::lookup_host("servidor-diag.empresa.com:50051").await?` }
    ],
    key: ['DNS: nome → IP, com cache e TTL.', 'Cadeia: resolvedor → raiz → TLD → autoritativo.', 'A, AAAA, CNAME, MX, TXT, SRV.', '`dig`, `getent hosts`, `/etc/hosts` para testar.'],
    q: { q: 'Funciona com o IP mas não com o nome. Qual a primeira ferramenta para investigar?', o: ['ping no IP', 'dig / getent hosts no nome', 'traceroute'], a: 1, e: 'Confirme se o nome resolve, e para qual IP.' },
    links: [['MDN — DNS', 'https://developer.mozilla.org/pt-BR/docs/Glossary/DNS'], ['man resolv.conf(5)', 'https://man7.org/linux/man-pages/man5/resolv.conf.5.html']]
  },
  /* 2 — TCP vs UDP */
  {
    d: `Os dois protocolos de transporte mais usados:

**TCP** — orientado a conexão e **confiável**:
- Estabelece conexão (handshake), numera os bytes, confirma recebimento (ACK) e **retransmite** o que se perdeu.
- Entrega **em ordem**, sem duplicatas, com controle de fluxo e de congestionamento.
- Custo: latência extra e *head-of-line blocking* (um pacote perdido segura os seguintes).
- Usado por HTTP/1, HTTP/2, gRPC, SSH, bancos de dados.

**UDP** — sem conexão, "dispara e esquece":
- Cada datagrama é independente; pode chegar fora de ordem, duplicado ou não chegar.
- Sem atraso de retransmissão: ideal quando **dado atrasado não serve** (voz, vídeo ao vivo, jogos), ou quando a aplicação faz sua própria confiabilidade.
- Usado por DNS (consultas curtas), DHCP, streaming, **QUIC/HTTP/3**.`,
    why: `No teste você marcou "não sei" aqui. Na prática: o gRPC do devdiag roda sobre TCP (confiável); uma telemetria de sensores em tempo real, onde só a leitura mais nova importa, poderia usar UDP. Entender o head-of-line blocking explica por que a internet está migrando para QUIC.`,
    viz: { type: 'packets' },
    ex: [
      { t: 'TCP e UDP em Rust (std)', code: `use std::net::{TcpStream, UdpSocket};
use std::io::Write;

// TCP: conexão, fluxo de bytes confiável
let mut tcp = TcpStream::connect("10.20.5.7:9000")?;
tcp.write_all(b"BAT0 87%\\n")?;               // chega inteiro e em ordem (ou dá erro)

// UDP: datagramas soltos
let udp = UdpSocket::bind("0.0.0.0:0")?;
udp.send_to(b"temp=52.0", "10.20.5.7:9001")?; // pode se perder; sem aviso` }
    ],
    key: ['TCP: conexão, confiável, ordenado, com retransmissão.', 'UDP: sem conexão, sem garantias, sem atraso de retransmissão.', 'Head-of-line blocking: um pacote perdido segura o resto no TCP.', 'gRPC → TCP (HTTP/2); voz/jogos/QUIC → UDP.'],
    q: { q: 'Por que jogos online preferem UDP?', o: ['UDP é criptografado', 'Dado atrasado não serve; melhor perder um pacote do que esperar a retransmissão', 'TCP não funciona na internet'], a: 1, e: 'A posição de 200 ms atrás é inútil; a próxima atualização já corrige.' },
    links: [['MDN — TCP', 'https://developer.mozilla.org/pt-BR/docs/Glossary/TCP'], ['MDN — UDP', 'https://developer.mozilla.org/en-US/docs/Glossary/UDP']]
  },
  /* 3 — Handshake TCP */
  {
    d: `Antes de enviar dados, o TCP faz o **three-way handshake**:

1. Cliente → **SYN** (quero conectar, meu número de sequência inicial é X).
2. Servidor → **SYN-ACK** (ok, recebi X; o meu é Y).
3. Cliente → **ACK** (recebi Y). Conexão **ESTABLISHED**.

Isso custa **1 RTT** (ida e volta) antes do primeiro byte útil — com TLS, mais 1 RTT (TLS 1.3). Por isso reutilizar conexões (keep-alive, HTTP/2, um canal gRPC por cliente) é tão importante.

Encerramento: FIN/ACK de cada lado. Estados que você vai ver no \`ss\`: \`LISTEN\`, \`SYN-SENT\`, \`ESTABLISHED\`, \`TIME-WAIT\`, \`CLOSE-WAIT\`.

Erros típicos: **connection refused** (RST: chegou na máquina, mas nada escuta na porta) × **timeout** (nada respondeu: firewall descartando, rota errada, máquina fora).`,
    why: `"Connection refused" e "timed out" apontam para causas totalmente diferentes, e saber disso economiza horas: o primeiro é "o devdiag não está rodando/escutando nessa porta"; o segundo é "firewall ou rede". E criar um canal gRPC por requisição, em vez de reutilizar, desperdiça um handshake inteiro a cada chamada.`,
    viz: { type: 'sequence', title: 'Three-way handshake + dados', actors: ['Cliente', 'Servidor :50051'], steps: [
      { from: 0, to: 1, label: 'SYN seq=1000', note: 'Estado do cliente: SYN-SENT.' },
      { from: 1, to: 0, label: 'SYN-ACK seq=5000 ack=1001', kind: 'res', note: 'Servidor estava em LISTEN; agora SYN-RECEIVED.' },
      { from: 0, to: 1, label: 'ACK ack=5001', note: 'ESTABLISHED dos dois lados: 1 RTT gasto.' },
      { from: 0, to: 1, label: 'dados (requisição gRPC)', note: 'Só agora o primeiro byte útil.' },
      { from: 1, to: 0, label: 'ACK + resposta', kind: 'res' },
      { from: 0, to: 1, label: 'FIN', note: 'Encerramento (ou mantém aberta para reutilizar).' },
      { from: 1, to: 0, label: 'ACK + FIN', kind: 'res' }
    ] },
    ex: [
      { t: 'Refused × timeout', lang: 'bash', code: `nc -vz 10.20.5.7 50051
# nc: connect to 10.20.5.7 port 50051 (tcp) failed: Connection refused
#   → a máquina respondeu com RST: nada escutando nessa porta

nc -vz -w 3 10.20.5.99 50051
# nc: connect to 10.20.5.99 port 50051 (tcp) timed out
#   → ninguém respondeu: host fora, firewall descartando ou sem rota

ss -tan state established '( dport = :50051 )'   # conexões abertas para o serviço` }
    ],
    key: ['SYN → SYN-ACK → ACK: 1 RTT antes dos dados.', 'Reutilize conexões (keep-alive, canal gRPC compartilhado).', 'Refused = nada escutando; timeout = rede/firewall/host.', 'Estados no `ss`: LISTEN, ESTABLISHED, TIME-WAIT.'],
    q: { q: '"Connection refused" indica geralmente…', o: ['Firewall descartando pacotes', 'A máquina respondeu, mas nenhum programa escuta naquela porta', 'DNS errado'], a: 1, e: 'Refused = RST do host; timeout = silêncio.' },
    links: [['man ss(8)', 'https://man7.org/linux/man-pages/man8/ss.8.html'], ['RFC 9293 — TCP', 'https://www.rfc-editor.org/rfc/rfc9293']]
  },
  /* 4 — HTTP/2 */
  {
    d: `O **HTTP/2** mantém a semântica do HTTP (métodos, status, cabeçalhos), mas muda o transporte:

- **Binário** em vez de texto, dividido em **frames** (HEADERS, DATA, SETTINGS, PING, RST_STREAM, GOAWAY...).
- **Multiplexação**: várias requisições simultâneas (**streams**) numa **única conexão TCP**, intercaladas. Acabou a fila de uma requisição por vez.
- **Compressão de cabeçalhos** (HPACK).
- **Controle de fluxo por stream**.

O gRPC usa isso diretamente: cada chamada é um **stream** HTTP/2; o método vira o caminho (\`/devdiag.v1.Diagnostico/Executar\`); as mensagens protobuf vão em frames DATA com um prefixo de 5 bytes; o status gRPC vai nos **trailers** (cabeçalhos ao final). Streaming nada mais é que um stream HTTP/2 que fica aberto enviando DATA.`,
    why: `Entender que várias chamadas gRPC compartilham **uma** conexão TCP explica por que você deve reutilizar o canal do cliente, e por que um proxy/balanceador precisa "falar" HTTP/2 para o gRPC funcionar atrás dele.`,
    viz: { type: 'tabs', title: 'HTTP/1.1 × HTTP/2', tabs: [
      { label: 'HTTP/1.1', html: '<div class="dg"><div class="col"><div class="box">conexão 1: req A → resp A → req B → resp B</div><div class="box">conexão 2: req C → resp C</div></div></div>', note: 'Uma requisição por vez por conexão; navegadores abrem várias conexões para contornar.' },
      { label: 'HTTP/2', html: '<div class="dg"><div class="box v">conexão única</div><span class="arr">⇄</span><div class="col"><div class="box">stream 1: HEADERS · DATA · DATA</div><div class="box a">stream 3: HEADERS · DATA</div><div class="box g">stream 5: HEADERS (streaming…)</div></div></div>', note: 'Frames de vários streams intercalados numa conexão só.' },
      { label: 'Uma chamada gRPC', lang: 'text', code: `HEADERS  :method POST
         :path /devdiag.v1.Diagnostico/Executar
         content-type application/grpc
         grpc-timeout 3S
DATA     [0][00 00 00 06] 0a 04 42 41 54 30      ← 5 bytes de prefixo + protobuf
HEADERS  (trailers) grpc-status 0                ← status vem no final`, note: 'Por isso proxies que só entendem HTTP/1.1 quebram o gRPC.' }
    ] },
    ex: [
      { t: 'Reutilizando o canal no cliente tonic', code: `// Crie o canal UMA vez e clone o cliente (clonar é barato: compartilha a conexão HTTP/2)
let canal = tonic::transport::Channel::from_static("http://10.20.5.7:50051").connect().await?;
let cliente = pb::diagnostico_client::DiagnosticoClient::new(canal);

let mut tarefas = tokio::task::JoinSet::new();
for alvo in ["BAT0", "1-2", "nvme0"] {
    let mut c = cliente.clone();
    tarefas.spawn(async move { c.executar(pb::ExecutarRequest { alvo: alvo.into() }).await });
}` }
    ],
    key: ['HTTP/2: binário, frames, multiplexação numa só conexão.', 'gRPC: cada chamada = um stream HTTP/2; status nos trailers.', 'Reutilize o canal; clonar o client do tonic é barato.', 'Proxies precisam suportar HTTP/2 para gRPC.'],
    q: { q: 'Qual recurso do HTTP/2 permite várias chamadas gRPC simultâneas numa só conexão?', o: ['Compressão HPACK', 'Multiplexação de streams', 'Cookies'], a: 1, e: 'Cada chamada é um stream; frames são intercalados.' },
    links: [['MDN — Evolução do HTTP', 'https://developer.mozilla.org/pt-BR/docs/Web/HTTP/Basics_of_HTTP/Evolution_of_HTTP'], ['gRPC over HTTP/2 (spec)', 'https://github.com/grpc/grpc/blob/master/doc/PROTOCOL-HTTP2.md']]
  },
  /* 5 — TLS */
  {
    d: `**TLS** cria um canal **cifrado e autenticado** sobre o TCP. HTTPS = HTTP sobre TLS.

Como funciona (TLS 1.3, simplificado):
1. Cliente e servidor combinam algoritmos e trocam chaves (Diffie-Hellman) — 1 RTT.
2. O servidor apresenta um **certificado**: sua chave pública + nome (\`servidor-diag.empresa.com\`) + assinatura de uma **Autoridade Certificadora (CA)**.
3. O cliente verifica a **cadeia de confiança**: o certificado foi assinado por uma CA em que ele confia, está no prazo e o **nome bate** com o que ele quis acessar.
4. A partir daí, tudo é cifrado com chaves de sessão simétricas.

Garantias: **confidencialidade** (ninguém lê), **integridade** (ninguém altera) e **autenticidade** (você fala com quem pensa). Em redes internas, a empresa costuma ter **CA própria**.`,
    why: `Relatórios de diagnóstico podem trafegar números de série e dados de clientes; sem TLS, qualquer um na rede lê. E os erros de TLS (certificado expirado, nome não bate, CA desconhecida) vão aparecer quando o devdiag conectar ao servidor da empresa — melhor saber ler cada um.`,
    viz: { type: 'sequence', title: 'Handshake TLS 1.3 (simplificado)', actors: ['devdiag', 'servidor-diag'], steps: [
      { from: 0, to: 1, label: 'ClientHello + chave DH + SNI', note: 'SNI: o nome do servidor que o cliente quer.' },
      { from: 1, to: 0, label: 'ServerHello + chave DH', kind: 'res', note: 'Já dá para derivar chaves de sessão.' },
      { from: 1, to: 0, label: 'Certificado + assinatura (cifrado)', kind: 'res' },
      { from: 0, to: 0, label: 'verifica cadeia, validade e nome', note: 'Assinado por CA confiável? Dentro do prazo? CN/SAN = servidor-diag.empresa.com?' },
      { from: 0, to: 1, label: 'Finished' },
      { from: 0, to: 1, label: 'dados cifrados (gRPC)', note: 'Confidencialidade + integridade + autenticidade.' }
    ] },
    ex: [
      { t: 'Inspecionando um certificado', lang: 'bash', code: `openssl s_client -connect servidor-diag.empresa.com:443 -servername servidor-diag.empresa.com </dev/null 2>/dev/null \\
  | openssl x509 -noout -subject -issuer -dates -ext subjectAltName
# subject=CN=servidor-diag.empresa.com
# issuer=CN=Empresa Internal CA
# notBefore=Jun  1 00:00:00 2026 GMT
# notAfter=Jun  1 00:00:00 2027 GMT
# X509v3 Subject Alternative Name: DNS:servidor-diag.empresa.com` },
      { t: 'Cliente tonic com CA interna', code: `use tonic::transport::{Certificate, Channel, ClientTlsConfig};

let ca = Certificate::from_pem(std::fs::read("/etc/devdiag/ca-empresa.pem")?);
let tls = ClientTlsConfig::new().ca_certificate(ca).domain_name("servidor-diag.empresa.com");
let canal = Channel::from_static("https://servidor-diag.empresa.com:50051")
    .tls_config(tls)?
    .connect()
    .await?;` , n: 'Requer a feature de TLS do tonic habilitada (ex.: "tls" ou "tls-ring", conforme a versão).' }
    ],
    key: ['TLS = confidencialidade + integridade + autenticidade.', 'Certificado: chave pública + nome + assinatura da CA.', 'Cliente verifica cadeia, validade e nome (SAN).', 'Erros comuns: expirado, nome não bate, CA desconhecida.'],
    q: { q: 'O que o cliente verifica no certificado do servidor?', o: ['Só se ele existe', 'Cadeia até uma CA confiável, validade e se o nome bate com o host acessado', 'O IP do cliente'], a: 1, e: 'Sem verificar o nome, um atacante com qualquer certificado válido poderia se passar pelo servidor.' },
    links: [['MDN — TLS', 'https://developer.mozilla.org/pt-BR/docs/Web/Security/Transport_Layer_Security'], ['The Illustrated TLS 1.3 Connection', 'https://tls13.xargs.org/']]
  },
  /* 6 — tcpdump e Wireshark */
  {
    d: `Quando logs não bastam, olhe os **pacotes**:

- **tcpdump** — captura na linha de comando. Filtros BPF: \`host 10.20.5.7\`, \`port 50051\`, \`tcp[tcpflags] & tcp-syn != 0\`. \`-i any\` todas as interfaces, \`-nn\` sem resolver nomes, \`-w arquivo.pcap\` salva para análise.
- **Wireshark** — interface gráfica: abre o \`.pcap\`, decodifica protocolos (TCP, TLS, HTTP/2, gRPC), segue streams e mostra a conversa inteira. Filtros de exibição: \`tcp.port == 50051\`, \`http2\`, \`tcp.analysis.retransmission\`.

Para ver o conteúdo de tráfego **TLS** no Wireshark, é preciso as chaves de sessão (variável \`SSLKEYLOGFILE\`, suportada por alguns clientes) — por isso, no desenvolvimento, capture o serviço em texto puro (\`-plaintext\`) quando precisar inspecionar mensagens.`,
    why: `É o desafio do mês: capturar uma chamada gRPC do devdiag e identificar o handshake TCP, a negociação TLS e os frames HTTP/2. Depois de ver isso uma vez, as fases 07 e 08 deixam de ser abstratas.`,
    viz: { type: 'terminal', title: 'Capturando o devdiag', host: 'voce@lab', cmds: [
      { cmd: 'sudo tcpdump -i lo -nn port 50051 -c 6', out: "10:41:02.101 IP 127.0.0.1.51234 > 127.0.0.1.50051: Flags [S], seq 1000\n10:41:02.101 IP 127.0.0.1.50051 > 127.0.0.1.51234: Flags [S.], seq 5000, ack 1001\n10:41:02.101 IP 127.0.0.1.51234 > 127.0.0.1.50051: Flags [.], ack 5001\n10:41:02.102 IP 127.0.0.1.51234 > 127.0.0.1.50051: Flags [P.], length 24  (PRI * HTTP/2.0 preface)\n10:41:02.103 IP 127.0.0.1.51234 > 127.0.0.1.50051: Flags [P.], length 98  (HEADERS + DATA)\n10:41:02.145 IP 127.0.0.1.50051 > 127.0.0.1.51234: Flags [P.], length 142 (HEADERS + DATA + trailers)", note: '[S] SYN, [S.] SYN-ACK, [.] ACK — o handshake' },
      { cmd: 'sudo tcpdump -i any -nn -w devdiag.pcap port 50051', out: 'tcpdump: listening on any, link-type LINUX_SLL2\n^C42 packets captured', note: 'salve e abra no Wireshark' },
      { cmd: 'tshark -r devdiag.pcap -Y http2 -T fields -e http2.type -e http2.header.value | head -4', out: '1\t:method POST\n1\t:path /devdiag.v1.Diagnostico/Executar\n0\n1\tgrpc-status 0', note: 'frames HTTP/2 decodificados (1=HEADERS, 0=DATA)' }
    ] },
    ex: [
      { t: 'Filtros úteis', lang: 'bash', code: `# tcpdump (captura)
sudo tcpdump -i any -nn 'host 10.20.5.7 and port 50051'
sudo tcpdump -i any -nn 'tcp[tcpflags] & (tcp-syn|tcp-rst) != 0'   # só SYN e RST

# Wireshark/tshark (exibição)
tcp.port == 50051
tcp.analysis.retransmission        # retransmissões = perda de pacotes
tls.handshake.type == 1            # ClientHello
grpc` }
    ],
    key: ['tcpdump captura (filtros BPF); Wireshark analisa (.pcap).', '`-nn`, `-i any`, `-w` são os flags do dia a dia.', 'Flags: [S] SYN, [S.] SYN-ACK, [.] ACK, [P.] dados, [R] RST.', 'TLS precisa das chaves para ver o conteúdo.'],
    q: { q: 'O que significa [S.] numa linha do tcpdump?', o: ['FIN', 'SYN-ACK', 'Dados'], a: 1, e: 'S = SYN, "." = ACK: a resposta do servidor no handshake.' },
    links: [['man tcpdump(1)', 'https://www.tcpdump.org/manpages/tcpdump.1.html'], ['Wireshark — User Guide', 'https://www.wireshark.org/docs/wsug_html_chunked/']]
  },
  /* 7 — Authn vs authz */
  {
    d: `Duas perguntas diferentes:

- **Autenticação (authn)** — **quem é você?** Provar identidade: senha, token, certificado (mTLS), chave de API. Falhou → \`401 Unauthorized\` / gRPC \`UNAUTHENTICATED\`.
- **Autorização (authz)** — **o que você pode fazer?** Com a identidade confirmada, verificar permissões: "técnico pode ler diagnósticos; só engenharia pode gravar firmware". Falhou → \`403 Forbidden\` / gRPC \`PERMISSION_DENIED\`.

Modelos comuns de autorização: **RBAC** (papéis: técnico, engenheiro, admin), **ABAC** (atributos: linha de produção, horário). Tokens como **JWT** carregam identidade e *claims* assinados; o servidor valida a assinatura e a expiração.

Regra: autentique **uma vez** na borda (interceptor), autorize **em cada operação** sensível.`,
    why: `Hoje o devdiag só lê. Quando ganhar ações (reiniciar dispositivo, atualizar firmware, calibrar), separar "quem é" de "o que pode" impede que um técnico, ou um script com token vazado, faça algo destrutivo na linha de produção.`,
    viz: { type: 'sequence', title: 'Autenticar uma vez, autorizar por operação', actors: ['Técnico', 'Interceptor', 'Serviço'], steps: [
      { from: 0, to: 1, label: 'Executar (token do técnico)' },
      { from: 1, to: 1, label: 'authn: token válido → papel=tecnico', note: 'Quem é você? Resolvido na borda.' },
      { from: 1, to: 2, label: 'Executar + identidade' },
      { from: 2, to: 0, label: 'resultado', kind: 'res', note: 'authz: técnico PODE executar diagnóstico.' },
      { from: 0, to: 1, label: 'AtualizarFirmware (mesmo token)' },
      { from: 1, to: 2, label: 'AtualizarFirmware + identidade' },
      { from: 2, to: 0, label: 'PERMISSION_DENIED', kind: 'err', note: 'authz: só "engenharia" pode gravar firmware.' }
    ] },
    ex: [
      { t: 'Autorização por papel', code: `#[derive(Clone, Copy, PartialEq)]
enum Papel { Tecnico, Engenharia, Admin }

fn exigir(papel: Papel, permitido: &[Papel]) -> Result<(), tonic::Status> {
    if permitido.contains(&papel) { Ok(()) }
    else { Err(tonic::Status::permission_denied("operação não permitida para seu papel")) }
}

async fn atualizar_firmware(&self, req: Request<pb::FirmwareRequest>) -> Result<Response<pb::Ok>, Status> {
    let papel = *req.extensions().get::<Papel>().ok_or_else(|| Status::unauthenticated("sem identidade"))?;
    exigir(papel, &[Papel::Engenharia, Papel::Admin])?;
    // ...
    Ok(Response::new(pb::Ok {}))
}` , n: 'O interceptor de autenticação pode colocar a identidade em `req.extensions_mut()` para os métodos usarem.' }
    ],
    key: ['Authn = quem é você (401 / UNAUTHENTICATED).', 'Authz = o que pode fazer (403 / PERMISSION_DENIED).', 'Autentique na borda; autorize em cada operação sensível.', 'RBAC por papéis é o modelo mais comum.'],
    q: { q: 'Token válido, mas o usuário tenta uma ação que seu papel não permite. Qual erro?', o: ['401 / UNAUTHENTICATED', '403 / PERMISSION_DENIED', '404 / NOT_FOUND'], a: 1, e: 'Ele está autenticado; falhou a autorização.' },
    links: [['MDN — Autenticação HTTP', 'https://developer.mozilla.org/pt-BR/docs/Web/HTTP/Authentication'], ['OWASP — Authorization Cheat Sheet', 'https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html']]
  },
  /* 8 — Hashing vs criptografia */
  {
    d: `Parecem iguais, mas resolvem problemas diferentes:

**Hashing** — função de **mão única**: dado → resumo de tamanho fixo. Não dá para voltar. Mesma entrada, mesmo hash; mudar 1 bit muda tudo.
- **Integridade**: SHA-256 de um firmware confirma que o arquivo não foi corrompido ou alterado.
- **Senhas**: guarde só o hash, com **sal** e algoritmo **lento** de propósito (Argon2, bcrypt, scrypt) — nunca SHA-256 puro.

**Criptografia** — **reversível com a chave**:
- **Simétrica** (AES, ChaCha20): mesma chave cifra e decifra. Rápida; usada para dados.
- **Assimétrica** (RSA, ECDSA, Ed25519): par de chaves pública/privada. Usada para troca de chaves e **assinaturas digitais** (provar autoria e integridade).

Nunca invente sua própria criptografia: use bibliotecas auditadas (no Rust: \`ring\`, \`rustls\`, \`sha2\`, \`argon2\`).`,
    why: `Diagnóstico de hardware esbarra nisso o tempo todo: verificar o hash de uma imagem de firmware antes de gravar, validar a **assinatura** de um pacote de atualização, e — se o devdiag tiver login — guardar senhas corretamente.`,
    viz: { type: 'tabs', title: 'Para que serve cada um', tabs: [
      { label: 'Hash', html: '<div class="dg"><div class="box">firmware.bin (8 MB)</div><span class="arr">→ SHA-256 →</span><div class="box v">9f2c…a71e<small>32 bytes, sempre</small></div><span class="arr">✕ volta</span></div>', note: 'Integridade e senhas. Não existe "decifrar" um hash.' },
      { label: 'Simétrica', html: '<div class="dg"><div class="box">relatório</div><span class="arr">→ AES(chave) →</span><div class="box a">bytes cifrados</div><span class="arr">→ AES(mesma chave) →</span><div class="box">relatório</div></div>', note: 'Rápida; o desafio é compartilhar a chave com segurança.' },
      { label: 'Assinatura', html: '<div class="dg"><div class="box">firmware + chave PRIVADA</div><span class="arr">→</span><div class="box g">assinatura</div><span class="arr">→ verifica com chave PÚBLICA →</span><div class="box g">✓ autêntico e íntegro</div></div>', note: 'Prova quem gerou e que nada mudou. O TLS usa isso nos certificados.' }
    ] },
    ex: [
      { t: 'Verificando o hash de um firmware', code: `use sha2::{Digest, Sha256};

fn verificar_firmware(caminho: &str, esperado_hex: &str) -> std::io::Result<bool> {
    let mut f = std::fs::File::open(caminho)?;
    let mut h = Sha256::new();
    std::io::copy(&mut f, &mut h)?;                  // streaming: não carrega tudo na memória
    let calculado = format!("{:x}", h.finalize());
    Ok(calculado.eq_ignore_ascii_case(esperado_hex))
}` },
      { t: 'No terminal', lang: 'bash', code: `sha256sum firmware-ec-1.4.2.bin
# 9f2c7d...a71e  firmware-ec-1.4.2.bin
sha256sum -c firmware-ec-1.4.2.bin.sha256   # confere contra o arquivo publicado` }
    ],
    key: ['Hash: mão única, integridade, senhas (com sal e algoritmo lento).', 'Criptografia: reversível com chave (simétrica para dados).', 'Assinatura (assimétrica): autoria + integridade.', 'Nunca crie sua própria cripto.'],
    q: { q: 'Como guardar senhas de usuários com segurança?', o: ['Criptografadas com AES', 'Hash com sal usando Argon2/bcrypt', 'SHA-256 puro'], a: 1, e: 'Hash lento e com sal dificulta ataques de força bruta; cifrar permite recuperar a senha, o que não deveria ser possível.' },
    links: [['OWASP — Password Storage', 'https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html'], ['RustCrypto — hashes', 'https://github.com/RustCrypto/hashes']]
  },
  /* 9 — Validação e menor privilégio */
  {
    d: `**Validação de entrada**: tudo que vem de fora (argumentos, rede, arquivos, até o sysfs de um dispositivo defeituoso) é **não confiável**:
- Valide **tipo, tamanho, formato e faixa** na borda; rejeite o resto (allowlist > blocklist).
- Cuidado com **caminhos**: um parâmetro \`dispositivo\` com \`../../etc/passwd\` vira *path traversal*. Canonicalize e confira que ficou dentro da raiz esperada.
- Nunca monte comandos de shell concatenando strings — use \`Command::new(prog).arg(x)\` (sem shell). SQL: sempre parâmetros, nunca concatenação (SQL injection).
- Limite tamanhos (mensagens gRPC, uploads) para evitar esgotar memória.

**Princípio do menor privilégio**: cada componente com o mínimo de acesso necessário — sem root se não precisa, só os grupos necessários, token com escopo restrito, serviço escutando só na interface necessária.`,
    why: `O serviço gRPC recebe \`alvo: "BAT0"\` de fora. Se esse texto virar caminho no sysfs sem validação, alguém pede \`alvo: "../../../etc/shadow"\`. E um devdiag rodando como root amplifica qualquer bug desses. É a revisão de segurança do desafio extra deste mês.`,
    viz: { type: 'codestep', title: 'Bloqueando path traversal', stateTitle: 'Validação', code: `fn caminho_dispositivo(raiz: &Path, alvo: &str) -> Result<PathBuf, Erro> {
    if !alvo.chars().all(|c| c.is_ascii_alphanumeric() || "-_:.".contains(c)) {
        return Err(Erro::Invalido(alvo.into()));
    }
    let base = raiz.join("class/power_supply").canonicalize()?;
    let alvo_abs = base.join(alvo).canonicalize()?;
    if !alvo_abs.starts_with(&base) { return Err(Erro::Invalido(alvo.into())); }
    Ok(alvo_abs)
}`, steps: [
      { line: 1, vars: { alvo: '"BAT0"', allowlist: 'ok' }, note: 'Só letras, números e - _ : . são aceitos.' },
      { line: 2, vars: { alvo: '"../../etc/shadow"', allowlist: { v: 'barrado (contém /)', s: 'err' } }, note: 'A allowlist já barra o "/". Mas regras mudam com o tempo; por isso há uma segunda defesa logo abaixo.' },
      { line: 5, vars: { alvo_abs: '/sys/devices/…/BAT0' }, note: 'canonicalize resolve symlinks e ".." para o caminho real.' },
      { line: 6, vars: { 'starts_with(base)': { v: 'false para ataques', s: 'err' } }, note: 'Defesa em profundidade: o caminho final precisa estar dentro da base esperada.' }
    ] },
    ex: [
      { t: 'Comandos sem shell', code: `use std::process::Command;

// ✗ PERIGOSO: o shell interpreta ; | $() etc.
// Command::new("sh").arg("-c").arg(format!("udevadm info {alvo}"));

// ✓ argumentos passados direto ao programa, sem shell
let saida = Command::new("udevadm").args(["info", "--query=property", "--name"]).arg(&alvo).output()?;` }
    ],
    key: ['Toda entrada externa é não confiável: valide na borda (allowlist).', 'Caminhos: canonicalize + `starts_with(base)`.', 'Comandos sem shell; SQL com parâmetros.', 'Menor privilégio: sem root, grupos mínimos, tokens com escopo.'],
    q: { q: 'Qual é a forma segura de executar um comando com um argumento vindo do usuário?', o: ['sh -c com format!', 'Command::new(prog).arg(valor) sem shell', 'Escapar aspas manualmente'], a: 1, e: 'Sem shell, metacaracteres como ; e | não são interpretados.' },
    links: [['OWASP — Input Validation', 'https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html'], ['OWASP — Path Traversal', 'https://owasp.org/www-community/attacks/Path_Traversal'], ['OWASP — SQL Injection', 'https://owasp.org/www-community/attacks/SQL_Injection']]
  },
  /* 10 — mTLS */
  {
    d: `No TLS normal só o **servidor** apresenta certificado. No **mTLS** (*mutual TLS*), o **cliente também** apresenta o seu, e o servidor verifica:

- O servidor confia numa **CA interna** e só aceita clientes com certificado assinado por ela.
- A **identidade** do cliente vem do certificado (CN ou SAN, ex.: \`bancada-07.fabrica\`), sem senha nem token.
- Revogar um cliente = revogar o certificado (ou não renová-lo; certificados curtos facilitam).

Comum em comunicação **serviço-a-serviço** e em dispositivos/estações de uma rede industrial. No tonic: \`ServerTlsConfig::new().identity(...).client_ca_root(ca)\` no servidor e \`ClientTlsConfig::new().identity(...)\` no cliente.

Gestão de certificados é a parte difícil: emissão, rotação, expiração. Ferramentas como step-ca, Vault ou o próprio service mesh automatizam.`,
    why: `Cada bancada da linha de produção rodando o devdiag pode ter seu certificado: o servidor sabe exatamente qual bancada enviou cada relatório, e uma máquina qualquer plugada na rede não consegue falar com ele. É autenticação forte sem senha para gerenciar.`,
    viz: { type: 'sequence', title: 'mTLS: os dois lados se provam', actors: ['bancada-07', 'servidor-diag'], steps: [
      { from: 0, to: 1, label: 'ClientHello' },
      { from: 1, to: 0, label: 'certificado do servidor + CertificateRequest', kind: 'res', note: 'O servidor pede o certificado do cliente.' },
      { from: 0, to: 0, label: 'verifica servidor (CA interna, nome)' },
      { from: 0, to: 1, label: 'certificado da bancada + prova (assinatura)', note: 'Prova que tem a chave privada do certificado.' },
      { from: 1, to: 1, label: 'verifica cliente: CA interna ok, CN=bancada-07', note: 'Identidade do cliente vem do certificado.' },
      { from: 0, to: 1, label: 'Executar (canal autenticado dos dois lados)' }
    ] },
    ex: [
      { t: 'mTLS no tonic', code: `use tonic::transport::{Certificate, Identity, ServerTlsConfig, ClientTlsConfig};
let ler = |p: &str| std::fs::read(p);

// Servidor: sua identidade + CA que assina os clientes
let tls = ServerTlsConfig::new()
    .identity(Identity::from_pem(ler("servidor.pem")?, ler("servidor.key")?))
    .client_ca_root(Certificate::from_pem(ler("ca-interna.pem")?));
Server::builder().tls_config(tls)?.add_service(servico).serve(addr).await?;

// Cliente (bancada): sua identidade + CA que assina o servidor
let tls = ClientTlsConfig::new()
    .ca_certificate(Certificate::from_pem(ler("ca-interna.pem")?))
    .identity(Identity::from_pem(ler("bancada-07.pem")?, ler("bancada-07.key")?))
    .domain_name("servidor-diag.fabrica");` , n: 'Chaves privadas com permissão 0600 e fora do repositório. Requer a feature de TLS do tonic.' }
    ],
    key: ['mTLS: cliente e servidor apresentam certificados.', 'Identidade do cliente vem do certificado (CN/SAN).', 'CA interna assina servidores e clientes.', 'Difícil é gerenciar: emissão, rotação, revogação.'],
    q: { q: 'O que o mTLS adiciona em relação ao TLS comum?', o: ['Criptografia mais forte', 'O cliente também se autentica com certificado', 'Compressão'], a: 1, e: 'No TLS comum só o servidor prova identidade.' },
    links: [['gRPC — Authentication', 'https://grpc.io/docs/guides/auth/'], ['tonic — tls example', 'https://github.com/hyperium/tonic/tree/master/examples/src/tls_client_auth']]
  }
];
