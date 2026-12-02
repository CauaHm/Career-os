/* Perguntas extras da fase 08 — [pergunta, opções, índice da correta, explicação] */
(window.CareerQuizData = window.CareerQuizData || {})['net'] = [
  [ // IP, sub-redes, portas
    ['O que o "/24" em 192.168.1.0/24 indica?', ['24 computadores', 'Os primeiros 24 bits são a rede; sobram 8 bits para hosts (até 254)', 'A porta 24', 'A versão do IP'], 1, 'É a notação CIDR da máscara 255.255.255.0.'],
    ['Para que servem as portas?', ['Identificar o computador', 'Identificar qual programa/serviço recebe o tráfego no mesmo IP', 'Criptografar', 'Medir velocidade'], 1, 'IP leva ao computador; a porta, ao processo.'],
    ['O endereço 127.0.0.1 é…', ['O roteador', 'O próprio computador (loopback)', 'Um IP público', 'O DNS'], 1, 'Tráfego para localhost nunca sai da máquina.'],
    ['Qual comando mostra as portas em que os processos estão escutando?', ['`ss -tlnp`', '`ls /ports`', '`ping`', '`top`'], 0, '-t TCP, -l escutando, -n números, -p processo.']
  ],
  [ // DNS
    ['O que um registro A do DNS guarda?', ['Um e-mail', 'O endereço IPv4 de um nome', 'Um certificado', 'Uma porta'], 1, 'AAAA guarda IPv6; CNAME aponta para outro nome.'],
    ['Por que mudanças de DNS demoram a "propagar"?', ['A internet é lenta', 'As respostas ficam em cache pelo tempo do TTL', 'O DNS só atualiza à noite', 'Por segurança'], 1, 'Até o TTL vencer, servidores e clientes usam o valor antigo.'],
    ['Qual comando consulta o DNS diretamente?', ['`dig exemplo.com`', '`ls exemplo.com`', '`cat /etc/dns`', '`ps`'], 0, '`dig +short` mostra só a resposta.'],
    ['Num docker compose, como o serviço "painel" acha o "devdiag"?', ['Pelo IP fixo', 'Pelo nome do serviço, resolvido pelo DNS interno do Docker', 'Por variável de ambiente obrigatória', 'Não acha'], 1, 'O compose cria uma rede com DNS por nome de serviço.']
  ],
  [ // TCP vs UDP
    ['Qual protocolo garante ordem e reenvio de pacotes perdidos?', ['UDP', 'TCP', 'ICMP', 'ARP'], 1, 'O TCP numera os segmentos e confirma o recebimento.'],
    ['Por que jogos e chamadas de voz costumam usar UDP?', ['É mais seguro', 'Um dado atrasado não serve mais; melhor perder do que esperar reenvio', 'Tem criptografia', 'É obrigatório'], 1, 'Latência baixa vale mais que entrega garantida.'],
    ['O DNS tradicional usa principalmente…', ['TCP sempre', 'UDP (com TCP para respostas grandes)', 'HTTP', 'ICMP'], 1, 'Consultas pequenas cabem num datagrama UDP.'],
    ['O gRPC usa qual transporte?', ['UDP', 'TCP (HTTP/2)', 'ICMP', 'Serial'], 1, 'O HTTP/2 roda sobre TCP, geralmente com TLS.']
  ],
  [ // handshake TCP
    ['Qual é a sequência do handshake de 3 vias?', ['ACK, SYN, FIN', 'SYN → SYN-ACK → ACK', 'GET → 200', 'HELLO → OK'], 1, 'Só depois disso os dados começam a ir.'],
    ['"Connection refused" normalmente significa…', ['Firewall descartando pacotes', 'Nada escutando na porta (o host respondeu com RST)', 'DNS errado', 'Certificado inválido'], 1, 'Timeout, ao contrário, sugere firewall ou host fora do ar.'],
    ['O estado TIME_WAIT aparece…', ['Antes de conectar', 'Depois que a conexão fecha, por um tempo, para pacotes atrasados não confundirem uma nova conexão', 'Durante o handshake', 'Nunca'], 1, 'Muitas conexões curtas geram muitos TIME_WAIT.'],
    ['Por que reutilizar conexões (keep-alive, pool) melhora a performance?', ['Usa menos CPU de compressão', 'Evita pagar handshake TCP + TLS a cada requisição', 'Aumenta a banda', 'Não melhora'], 1, 'O HTTP/2 vai além e multiplexa várias chamadas numa conexão.']
  ],
  [ // HTTP/2
    ['O que é multiplexação no HTTP/2?', ['Compressão de imagens', 'Várias requisições e respostas ao mesmo tempo na mesma conexão', 'Usar várias portas', 'Cache'], 1, 'Cada requisição é um stream independente.'],
    ['Que problema do HTTP/1.1 a multiplexação resolve?', ['Falta de cookies', 'Uma resposta lenta bloquear as outras na mesma conexão (head-of-line)', 'Falta de TLS', 'URLs longas'], 1, 'No nível do TCP o bloqueio ainda pode existir; o HTTP/3 (QUIC) ataca isso.'],
    ['O HTTP/2 transmite em formato…', ['Texto puro', 'Binário, em frames', 'JSON', 'XML'], 1, 'Por isso ferramentas como o curl mostram uma versão "traduzida".'],
    ['HPACK no HTTP/2 serve para…', ['Criptografar', 'Comprimir os headers', 'Dividir arquivos', 'Autenticar'], 1, 'Headers repetidos em cada requisição ficam bem menores.']
  ],
  [ // TLS
    ['O que um certificado TLS prova?', ['Que o site é rápido', 'Que a chave pública pertence àquele nome, assinado por uma autoridade confiável', 'Que não há vírus', 'A localização do servidor'], 1, 'O cliente confere a assinatura até uma raiz confiável.'],
    ['O que é a cadeia de confiança?', ['Uma lista de senhas', 'Certificado do site → intermediário(s) → autoridade raiz confiável', 'Um log', 'Um firewall'], 1, 'Se algum elo falhar, a conexão é recusada.'],
    ['Por que nunca desligar a verificação do certificado em produção?', ['Fica lento', 'Abre a porta para ataques man-in-the-middle', 'Quebra o HTTP/2', 'É ilegal'], 1, 'Sem verificação, qualquer um pode se passar pelo servidor.'],
    ['O que o TLS protege?', ['Só a senha', 'Confidencialidade e integridade dos dados, e a identidade do servidor', 'Só o IP', 'Nada'], 1, 'Também pode autenticar o cliente (mTLS).']
  ],
  [ // tcpdump / wireshark
    ['Qual filtro do tcpdump captura só o tráfego da porta 50051?', ['`tcpdump port 50051`', '`tcpdump 50051`', '`tcpdump -p50051`', '`tcpdump --only 50051`'], 0, 'Combine com `-i any` para todas as interfaces.'],
    ['Como salvar a captura para abrir no Wireshark?', ['`tcpdump -w captura.pcap`', '`tcpdump > captura.txt`', '`tcpdump --save`', 'Não é possível'], 0, '-w grava o formato pcap.'],
    ['Com TLS, o que dá para ver numa captura sem as chaves?', ['O conteúdo completo', 'IPs, portas, tamanhos, tempos e o handshake, mas não o conteúdo', 'Nada', 'Só as senhas'], 1, 'Ainda assim ajuda a ver retransmissões e atrasos.'],
    ['Muitas retransmissões TCP numa captura indicam…', ['Tudo normal', 'Perda de pacotes: cabo, Wi-Fi ou rede congestionada', 'Erro de DNS', 'Certificado expirado'], 1, 'Retransmissões aumentam a latência.']
  ],
  [ // autenticação vs autorização
    ['Autenticação responde a pergunta…', ['O que você pode fazer?', 'Quem é você?', 'Quando você entrou?', 'De onde você é?'], 1, 'Autorização responde "o que você pode fazer".'],
    ['Um usuário logado tenta apagar o relatório de outro e recebe 403. Isso é falha de…', ['Autenticação', 'Autorização', 'Rede', 'DNS'], 1, '403 = autenticado, mas sem permissão; 401 = não autenticado.'],
    ['Onde a checagem de autorização precisa acontecer?', ['Só no frontend', 'No servidor, em toda operação sensível', 'No DNS', 'No navegador'], 1, 'O frontend pode ser contornado; o servidor decide.'],
    ['O que é um token de acesso (ex.: JWT)?', ['Uma senha em texto puro', 'Uma credencial que o cliente envia para provar quem é, com validade', 'Um certificado de CA', 'Um cookie de propaganda'], 1, 'Deve expirar e ir sempre por conexão segura.']
  ],
  [ // hashing vs criptografia
    ['Qual a diferença essencial entre hash e criptografia?', ['Nenhuma', 'Hash é de mão única; criptografia pode ser revertida com a chave', 'Hash é mais lento', 'Criptografia não usa chave'], 1, 'Senhas guardam hash; dados que você precisa ler de volta usam criptografia.'],
    ['Qual função usar para guardar senhas?', ['MD5', 'SHA-256 puro', 'Argon2 ou bcrypt, com salt', 'Base64'], 2, 'São lentas de propósito, para dificultar força bruta.'],
    ['Base64 é criptografia?', ['Sim', 'Não, é só uma codificação; qualquer um decodifica', 'Às vezes', 'Só com senha'], 1, 'Serve para transportar bytes como texto, não para proteger.'],
    ['Para que serve o salt?', ['Acelerar o hash', 'Fazer senhas iguais gerarem hashes diferentes e impedir tabelas prontas', 'Criptografar o banco', 'Comprimir'], 1, 'Cada senha ganha um valor aleatório próprio.']
  ],
  [ // validação de entrada / menor privilégio
    ['Um campo "id do dispositivo" vira parte de um caminho de arquivo. Qual o risco?', ['Nenhum', 'Path traversal: "../../etc/shadow" lê arquivos fora do esperado', 'Ficar lento', 'Erro de compilação'], 1, 'Valide contra uma lista permitida (ex.: ^BAT[0-9]+$).'],
    ['Validar só no cliente é suficiente?', ['Sim', 'Não: requisições podem vir de qualquer lugar; o servidor valida sempre', 'Só em HTTPS', 'Só em gRPC'], 1, 'Validação no cliente é conveniência de UX.'],
    ['O princípio do menor privilégio diz para…', ['Rodar tudo como root', 'Dar a cada componente só as permissões necessárias', 'Desligar logs', 'Usar uma senha só'], 1, 'Reduz o estrago se algo for comprometido.'],
    ['Num container, como aplicar menor privilégio?', ['Rodar como root com --privileged', 'Usuário não-root, sistema de arquivos só leitura e só os devices necessários', 'Desligar o firewall', 'Montar o / inteiro'], 1, 'Cada permissão extra é superfície de ataque.']
  ],
  [ // mTLS
    ['O que o mTLS acrescenta ao TLS comum?', ['Compressão', 'O cliente também apresenta certificado, e o servidor o verifica', 'Velocidade', 'Um segundo canal'], 1, 'Os dois lados provam a identidade.'],
    ['Onde o mTLS faz mais sentido?', ['Sites públicos para qualquer pessoa', 'Comunicação entre serviços internos e dispositivos conhecidos', 'Páginas estáticas', 'E-mail'], 1, 'Você controla quem recebe os certificados.'],
    ['Num ambiente com mTLS, o que acontece se um certificado de cliente vazar?', ['Nada', 'Revoga-se o certificado e emite-se outro; por isso validade curta ajuda', 'É preciso trocar todo o sistema', 'Não tem como revogar'], 1, 'Certificados com validade curta reduzem a janela de risco.'],
    ['Para configurar mTLS no servidor tonic, você fornece…', ['Só a chave do servidor', 'Identidade do servidor (cert + chave) e o CA que assina os certificados dos clientes', 'Uma senha', 'Um token JWT'], 1, 'O servidor confia nos clientes assinados por esse CA.']
  ]
];
