/* Perguntas extras da fase 13 — [pergunta, opções, índice da correta, explicação] */
(window.CareerQuizData = window.CareerQuizData || {})['wrap'] = [
  [ // revisar algoritmos
    ['Buscar um item muitas vezes numa lista grande: qual troca costuma ter o maior impacto?', ['Trocar Vec por HashMap/HashSet indexado pela chave', 'Usar mais threads', 'Compilar em debug', 'Trocar u32 por u64'], 0, 'Sai de O(n) por busca para O(1) médio.'],
    ['Qual estrutura mantém o maior elemento sempre acessível em O(1)?', ['VecDeque', 'BinaryHeap', 'HashSet', 'Vec ordenado com insert'], 1, 'Útil para "os 5 dispositivos mais quentes".'],
    ['Por que espaçar as revisões (1, 3, 7… dias) funciona melhor que revisar tudo num dia?', ['Por motivação', 'Recuperar a memória quando ela está quase sumindo fortalece a lembrança', 'Porque é mais rápido', 'Não funciona melhor'], 1, 'É o princípio da repetição espaçada.'],
    ['Ao refazer um problema antigo do zero, o que comparar com a solução anterior?', ['O número de linhas', 'Complexidade, clareza e casos de borda tratados', 'A data', 'Os nomes das variáveis'], 1, 'Mostra o que de fato evoluiu.']
  ],
  [ // revisar traits, lifetimes, async
    ['Qual dupla explica "por que essa future nunca rodou"?', ['Ela não foi .await nem spawn', 'Faltou Clone', 'Faltou lifetime', 'O tokio estava em release'], 0, 'Futures são preguiçosas.'],
    ['`fn maior<\'a>(a: &\'a str, b: &\'a str) -> &\'a str` promete que…', ['O retorno vive para sempre', 'O retorno vive no máximo tanto quanto a menor das duas entradas', 'Copia as strings', 'Nada'], 1, 'O compilador usa a interseção dos lifetimes.'],
    ['Arc<Mutex<T>> resolve qual problema?', ['Performance', 'Vários donos entre threads, com acesso mutável exclusivo', 'Serialização', 'Lifetimes'], 1, 'Arc compartilha; Mutex garante um por vez.'],
    ['Qual trait da std transforma `?` num conversor de erros?', ['Display', 'From', 'Default', 'Iterator'], 1, '`?` chama From::from no erro.']
  ],
  [ // revisar Linux
    ['Um dispositivo USB não funciona. Ordem de investigação sensata:', ['Reinstalar o sistema', '`dmesg`/`journalctl -k` → `lsusb` → driver ligado (`lsusb -t`/sysfs) → permissões em /dev', 'Trocar o computador', 'Editar o kernel'], 1, 'Do sintoma ao detalhe, sem pular etapas.'],
    ['Qual comando mostra as propriedades que uma regra udev pode usar?', ['`udevadm info -a -p $(udevadm info -q path -n /dev/sdb)`', '`lsmod`', '`cat /proc/udev`', '`modinfo udev`'], 0, 'Lista atributos do dispositivo e de todos os pais.'],
    ['Onde ficam as temperaturas de hardware?', ['/sys/class/hwmon', '/proc/temp', '/dev/temp', '/etc/sensors'], 0, 'Valores em miligraus Celsius.'],
    ['Por que o devdiag aceita uma raiz de sysfs configurável?', ['Para ficar mais rápido', 'Para testar sem hardware, usando diretórios de exemplo', 'Para rodar no Windows', 'Por exigência do kernel'], 1, 'Testes reproduzíveis no CI.']
  ],
  [ // revisar gRPC, redes, segurança
    ['Qual sequência acontece antes do primeiro byte de uma chamada gRPC com TLS?', ['Só DNS', 'DNS → handshake TCP → handshake TLS (com ALPN h2)', 'Só TLS', 'Nada'], 1, 'Por isso reutilizar conexões é tão importante.'],
    ['Um cliente recebe DEADLINE_EXCEEDED. O que isso significa?', ['O servidor recusou a autenticação', 'A resposta não chegou dentro do tempo-limite que o cliente definiu', 'O .proto está errado', 'O certificado expirou'], 1, 'Pode ser servidor lento, rede ou deadline curto demais.'],
    ['Guardar senhas de usuários exige…', ['Criptografia reversível', 'Hash lento com salt (Argon2/bcrypt)', 'Base64', 'Texto puro em banco seguro'], 1, 'Ninguém precisa ler a senha de volta.'],
    ['Qual mudança no .proto é segura para clientes antigos?', ['Reusar o número de um campo removido', 'Adicionar um campo novo com número novo', 'Mudar o tipo de um campo', 'Renumerar todos os campos'], 1, 'Clientes antigos ignoram campos desconhecidos.']
  ],
  [ // revisar Docker, CI, arquitetura
    ['Uma imagem Rust de 1,5 GB indica, provavelmente…', ['Tudo certo', 'Que falta um build multi-stage', 'Bug no Docker', 'Binário em debug apenas'], 1, 'O toolchain inteiro foi junto para a imagem final.'],
    ['No CI, por que rodar `cargo fmt --check` e `clippy` antes dos testes?', ['São obrigatórios', 'São rápidos e baratos: falham cedo e economizam tempo', 'Para gerar cache', 'Para publicar'], 1, 'Falhas rápidas primeiro.'],
    ['Qual dependência é correta na arquitetura hexagonal?', ['Domínio → sysfs', 'Adaptador sysfs → trait do domínio', 'Domínio → gRPC', 'Domínio → banco'], 1, 'As setas apontam para dentro, para o domínio.'],
    ['O que um ADR antigo que não faz mais sentido deve receber?', ['Ser apagado', 'Um novo ADR que o substitui, marcando o antigo como "substituído"', 'Ser editado em silêncio', 'Nada'], 1, 'O histórico das decisões continua legível.']
  ],
  [ // refazer check-up
    ['Por que refazer o check-up sem consultar nada?', ['Para ir mais rápido', 'Para medir o que você realmente lembra, comparável ao primeiro', 'Por regra do app', 'Não importa'], 1, 'Consultar mediria a habilidade de procurar, não o domínio.'],
    ['Uma área subiu de 1/3 para 3/3. O que vale registrar?', ['Nada', 'O que causou a melhora (projeto, prática, revisão) para repetir em outras áreas', 'Só a nota', 'A data'], 1, 'Entender o que funcionou é tão útil quanto a nota.'],
    ['Além do check-up, qual evidência mais forte de evolução?', ['Horas de estudo', 'Conseguir construir e explicar o devdiag e suas decisões', 'Número de cursos', 'Cartas revisadas'], 1, 'Aplicar e explicar é o teste real.'],
    ['Com que frequência faz sentido refazer o check-up?', ['Todo dia', 'Ao fim de cada fase ou a cada poucos meses', 'Nunca', 'Só no fim do ano'], 1, 'Intervalos maiores mostram tendências, não ruído.']
  ],
  [ // README final
    ['O que um recrutador deve conseguir entender em 30 segundos pelo README?', ['A licença', 'O que o projeto faz, para quem e como ele parece funcionando', 'Os testes', 'O histórico de commits'], 1, 'Uma frase + imagem + como rodar.'],
    ['Por que incluir limitações conhecidas no README?', ['Para parecer modesto', 'Honestidade gera confiança e mostra maturidade técnica', 'É obrigatório', 'Não incluir'], 1, 'Também orienta quem quer contribuir.'],
    ['Qual diagrama o GitHub renderiza direto no Markdown?', ['UML em PDF', 'Mermaid', 'Visio', 'Photoshop'], 1, 'Basta um bloco ```mermaid.'],
    ['Números de desempenho no README devem vir com…', ['Arredondamento generoso', 'Como foram medidos (máquina, entrada, ferramenta)', 'Nada', 'Comparação com concorrentes'], 1, 'Sem contexto, números não significam muito.']
  ],
  [ // assuntos de que mais gostou
    ['Qual dado do Career OS ajuda a ver do que você realmente gosta?', ['O nível de XP', 'As horas de foco por fase e os extras feitos por vontade própria', 'A cor do tema', 'O número de cliques'], 1, 'O que você fez sem ser obrigado diz muito.'],
    ['Por que escrever a reflexão em vez de só pensar?', ['Para mostrar a alguém', 'Escrever revela contradições e deixa o raciocínio comparável no futuro', 'Por obrigação', 'Não ajuda'], 1, 'Memória reconstrói o passado; o texto não.'],
    ['Facilidade num assunto costuma vir de…', ['Sorte', 'Base prévia (ex.: experiência com hardware) que acelera o aprendizado', 'Genética apenas', 'Do curso'], 1, 'É uma vantagem a aproveitar.'],
    ['Quais três lentes o material sugere para avaliar cada área?', ['Preço, fama e moda', 'Energia, facilidade e mercado/impacto', 'Tempo, custo e risco', 'Linguagem, framework e IDE'], 1, 'Energia pesa mais para a consistência.']
  ],
  [ // escolher foco
    ['Qual divisão de tempo o material sugere depois de escolher o foco?', ['100% foco', '70% foco, 20% manutenção, 10% exploração', '50/50', 'Mudar todo mês'], 1, 'Profundidade sem perder a base.'],
    ['Como testar se um foco é o certo antes de decidir?', ['Ler opiniões na internet', 'Imaginar um projeto de 3 meses e olhar vagas reais da área', 'Escolher o mais bem pago', 'Sortear'], 1, 'Concreto vence abstrato.'],
    ['O que ser "T-shaped" NÃO significa?', ['Ter base ampla', 'Abandonar tudo fora do foco', 'Ter profundidade numa área', 'Continuar aprendendo'], 1, 'A barra horizontal continua existindo.'],
    ['Qual foco aproveita melhor sua experiência com diagnóstico de hardware?', ['Design gráfico', 'Sistemas/embarcado Linux ou backend Rust ligado a hardware', 'Marketing', 'Banco de dados de vendas'], 1, 'Combinação rara e valiosa.']
  ],
  [ // próximo projeto
    ['O que torna um projeto de portfólio forte?', ['Muitas tecnologias da moda', 'Um problema real, um núcleo técnico difícil e uma demo de 2 minutos', 'Muitas linhas de código', 'Nenhum teste'], 1, 'Mostra capacidade de entregar algo útil.'],
    ['Qual escopo inicial faz sentido?', ['Tudo de uma vez', 'Um MVP de 6–8 semanas, com extensões opcionais depois', 'Um ano sem entregas', 'Só a documentação'], 1, 'Terminar é a habilidade mais rara.'],
    ['Por que transformar o projeto em conteúdo (post, palestra, PR open source)?', ['Por vaidade', 'Consolida o aprendizado e torna seu trabalho visível', 'É obrigatório', 'Não vale a pena'], 1, 'Explicar para outros revela lacunas.'],
    ['Qual é um bom "primeiro passo de amanhã" para o projeto?', ['Planejar por 3 meses', 'Uma tarefa de 30 minutos que gere algo concreto (repo + README com a ideia)', 'Comprar equipamento', 'Esperar o momento certo'], 1, 'Começar pequeno vence a inércia.']
  ]
];
