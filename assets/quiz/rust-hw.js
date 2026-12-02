/* Perguntas extras da fase 05 — [pergunta, opções, índice da correta, explicação] */
(window.CareerQuizData = window.CareerQuizData || {})['rust-hw'] = [
  [ // sysfs com std::fs
    ['Os valores lidos do sysfs costumam terminar com…', ['Um espaço', 'Uma quebra de linha (\\n)', 'Um zero', 'Nada'], 1, 'Por isso é comum `.trim()` antes de `parse()`.'],
    ['Qual combinação lê `energy_full` como número?', ['`fs::read(p)?`', '`fs::read_to_string(p)?.trim().parse::<u64>()?`', '`fs::metadata(p)?.len()`', '`p.to_str()`'], 1, 'Lê o texto, limpa e converte; os `?` propagam cada erro.'],
    ['Como listar as fontes de energia (BAT0, AC…)?', ['`fs::read_dir("/sys/class/power_supply")?`', '`fs::read_to_string("/sys/class")`', '`std::env::args()`', '`fs::copy`'], 0, 'read_dir itera as entradas do diretório.'],
    ['Por que montar caminhos com `Path::join` em vez de concatenar strings?', ['É mais rápido', 'Cuida dos separadores e evita erros de barra', 'É obrigatório', 'Funciona só no Windows'], 1, '`raiz.join("BAT0").join("capacity")` é claro e seguro.']
  ],
  [ // structs e enums
    ['Um enum `Saude { Boa, Atencao(u8), Falha(String) }` é útil porque…', ['Ocupa menos memória', 'Cada estado carrega só os dados que fazem sentido para ele', 'É mais rápido de imprimir', 'Dispensa match'], 1, 'Estados inválidos ficam impossíveis de representar.'],
    ['O que o `match` exige ao tratar um enum?', ['Tratar só o caso comum', 'Tratar todos os casos (ou usar `_`)', 'Usar if let sempre', 'Nada'], 1, 'A exaustividade faz o compilador avisar quando surge um caso novo.'],
    ['Quando usar `Option<T>` num campo de struct?', ['Para campos que sempre existem', 'Para dados que podem estar ausentes, como `cycle_count`', 'Para economizar memória', 'Nunca'], 1, 'Nem toda bateria expõe todos os atributos.'],
    ['Por que derivar `Debug` nas structs do devdiag?', ['Para serializar em JSON', 'Para imprimir com {:?} ao depurar e em logs', 'Para comparar', 'Para clonar'], 1, 'Debug é o mínimo para depuração; JSON vem do serde.']
  ],
  [ // clap
    ['Com clap derive, o que `#[arg(short, long)]` num campo cria?', ['Um subcomando', 'Uma flag com forma curta (-v) e longa (--verbose)', 'Uma variável de ambiente', 'Um arquivo de config'], 1, 'O nome da flag vem do nome do campo.'],
    ['Como declarar subcomandos (`devdiag bateria`, `devdiag usb`)?', ['Com um enum que deriva `Subcommand`', 'Com vários main()', 'Com if/else em args()', 'Com macros próprias'], 0, 'Cada variante vira um subcomando com seus argumentos.'],
    ['Onde o clap mostra os valores padrão e a ajuda?', ['Só no código', 'No `--help`, gerado automaticamente', 'No README', 'Em lugar nenhum'], 1, 'Doc comments viram ajuda; `default_value` aparece junto.'],
    ['Como fazer uma flag aceitar só "tabela" ou "json"?', ['Validar com if depois', 'Usar um enum com `ValueEnum`', 'Aceitar qualquer String', 'Usar regex'], 1, 'O clap valida e lista as opções no erro e no help.']
  ],
  [ // serde
    ['Qual derive permite transformar uma struct em JSON?', ['`#[derive(Debug)]`', '`#[derive(Serialize)]`', '`#[derive(Clone)]`', '`#[derive(Default)]`'], 1, 'Com serde_json: `serde_json::to_string_pretty(&relatorio)?`.'],
    ['Como renomear campos para camelCase no JSON?', ['Renomear os campos em Rust', '`#[serde(rename_all = "camelCase")]` na struct', 'Usar Display', 'Não é possível'], 1, 'O código continua em snake_case.'],
    ['Por que oferecer saída JSON além da tabela?', ['Fica mais bonito', 'Outros programas e scripts conseguem consumir os resultados', 'É mais rápido', 'É obrigatório'], 1, 'Tabela é para humanos; JSON, para máquinas.'],
    ['O que `#[derive(Deserialize)]` permite?', ['Imprimir', 'Ler JSON (ou outro formato) de volta para a struct', 'Comparar', 'Hash'], 1, 'Útil para ler arquivos de configuração e de teste.']
  ],
  [ // erros com contexto
    ['Qual `io::ErrorKind` indica que o arquivo não existe?', ['PermissionDenied', 'NotFound', 'InvalidData', 'TimedOut'], 1, 'Dá para dar um match no kind para tratar cada caso.'],
    ['Para o usuário, qual mensagem é melhor?', ['"Error: Os { code: 13 }"', '"Sem permissão para ler /sys/.../energy_full. Rode com sudo ou entre no grupo X."', '"Falhou"', '"panic"'], 1, 'Diga o que falhou, onde e o que fazer.'],
    ['Um dispositivo removido no meio da leitura deve…', ['Derrubar o programa', 'Ser reportado como ausente e o diagnóstico seguir com os outros', 'Ser ignorado em silêncio', 'Travar a CLI'], 1, 'Falha de um dispositivo não deve impedir o resto do relatório.'],
    ['Por que diferenciar "não suportado" de "erro de leitura"?', ['Não há diferença', 'Atributo ausente é normal em alguns modelos; erro de I/O pode indicar defeito', 'Para economizar código', 'Por estilo'], 1, 'Os dois pedem reações diferentes no relatório.']
  ],
  [ // tracing
    ['Qual nível de log é mais detalhado?', ['error', 'info', 'debug', 'trace'], 3, 'De mais grave a mais verboso: error, warn, info, debug, trace.'],
    ['Como ativar logs de debug sem recompilar?', ['Editar o código', 'Usar uma variável como `RUST_LOG=debug` com o EnvFilter', 'Usar --release', 'Não é possível'], 1, 'O filtro lê a variável de ambiente em tempo de execução.'],
    ['O que é log estruturado?', ['Log em várias linhas', 'Log com campos (dispositivo=BAT0 saude=79) além da mensagem', 'Log colorido', 'Log em arquivo'], 1, 'Campos facilitam filtrar e analisar.'],
    ['Qual nível usar quando um atributo opcional não existe?', ['error', 'debug', 'panic', 'Nenhum'], 1, 'É informação útil para investigar, não um problema.']
  ],
  [ // udev e sysinfo
    ['O que a crate `udev` permite fazer?', ['Compilar o kernel', 'Enumerar dispositivos e escutar eventos de conexão e remoção', 'Desenhar gráficos', 'Gerenciar pacotes'], 1, 'É a interface com a libudev.'],
    ['A crate `sysinfo` é útil para…', ['Regras udev', 'Informações do sistema: CPU, memória, discos e processos', 'Ler firmware', 'Criar interfaces gráficas'], 1, 'Multiplataforma, boa para métricas gerais.'],
    ['Ao enumerar com udev, como filtrar só baterias?', ['`match_subsystem("power_supply")`', 'Ler todos e procurar a palavra BAT', 'Usar /proc', 'Não dá'], 0, 'O enumerador aceita filtros de subsistema e propriedades.'],
    ['Por que depender da libudev pode complicar o build?', ['Ela não existe no Linux', 'Precisa da biblioteca e dos headers do sistema (ex.: libudev-dev)', 'É paga', 'Só funciona em ARM'], 1, 'No CI ou no Docker é preciso instalar o pacote de desenvolvimento.']
  ],
  [ // ioctl e nix
    ['O que é um ioctl?', ['Um tipo de arquivo', 'Uma syscall para comandos específicos de um dispositivo', 'Um driver', 'Uma regra udev'], 1, 'Usado quando ler e escrever no arquivo não bastam.'],
    ['Para que serve a crate `nix`?', ['Gerenciar pacotes Nix', 'Expor syscalls Unix com tipos mais seguros', 'Compilar para Windows', 'Criar CLIs'], 1, 'Ela também tem macros para declarar ioctls.'],
    ['Qual a boa prática ao usar unsafe para um ioctl?', ['Espalhar unsafe pelo código', 'Isolar numa função pequena com interface segura e documentar as invariantes', 'Evitar testes', 'Usar sempre'], 1, 'Quem chama a função não precisa lidar com unsafe.'],
    ['Antes de usar ioctl para ler algo, vale checar se…', ['Existe o mesmo dado no sysfs', 'O processador é Intel', 'O usuário é root', 'Há internet'], 0, 'Se o sysfs expõe o dado, é mais simples e seguro.']
  ],
  [ // códigos de saída
    ['Por convenção, o código de saída 0 significa…', ['Erro', 'Sucesso', 'Aviso', 'Sem permissão'], 1, 'Qualquer valor diferente de 0 indica falha.'],
    ['Como retornar um código de saída específico em Rust?', ['`std::process::exit(2)` ou `ExitCode::from(2)` no main', 'return 2 no main', 'panic!(2)', 'Não é possível'], 0, 'ExitCode deixa o main encerrar normalmente, rodando os destrutores.'],
    ['Para o devdiag, faz sentido diferenciar…', ['Nenhum código', 'Tudo OK, falha detectada no hardware e erro de uso/execução', 'Um código por dispositivo', 'Só 0 e 1'], 1, 'Scripts e o CI podem reagir de formas diferentes.'],
    ['Onde devem ir as mensagens de erro de uma CLI?', ['stdout', 'stderr', 'Um arquivo fixo', 'Lugar nenhum'], 1, 'stdout fica limpo para a saída de dados (como o JSON).']
  ],
  [ // sysfs-root configurável
    ['Como testar o código do sysfs no CI, sem bateria?', ['Pular os testes', 'Apontar a raiz para um diretório de exemplo (fixture) com os mesmos arquivos', 'Usar uma VM com bateria', 'Mockar o kernel'], 1, 'Com a raiz configurável, os testes usam arquivos falsos.'],
    ['Que fixtures valem a pena criar?', ['Só uma bateria perfeita', 'Bateria boa, bateria gasta, atributo ausente e valor inválido', 'Nenhuma', 'Só arquivos vazios'], 1, 'Casos de borda são onde moram os bugs.'],
    ['Como estruturar o código para aceitar a raiz?', ['Variável global mutável', 'Passar um `&Path` (ou um tipo Leitor) para as funções que leem', 'Hardcode em cada função', 'Ler de stdin'], 1, 'Injetar a dependência deixa o código testável.'],
    ['Qual crate ajuda a criar diretórios temporários em testes?', ['tempfile', 'tokio', 'serde', 'clap'], 0, '`tempfile::tempdir()` some quando o teste termina.']
  ]
];
