/* Perguntas extras da fase 10 — [pergunta, opções, índice da correta, explicação] */
(window.CareerQuizData = window.CareerQuizData || {})['arch'] = [
  [ // coesão e acoplamento
    ['Um módulo com alta coesão…', ['Faz muitas coisas sem relação', 'Agrupa coisas que mudam juntas e servem a um mesmo propósito', 'Depende de todos os outros', 'Tem muitas linhas'], 1, 'Mudanças ficam concentradas num lugar só.'],
    ['Qual sinal indica acoplamento alto?', ['Testes rápidos', 'Mudar um módulo obriga a mudar vários outros', 'Poucos arquivos', 'Uso de traits'], 1, 'Mudanças se espalham em cascata.'],
    ['Como reduzir acoplamento entre o diagnóstico e a saída (tabela/JSON)?', ['Imprimir dentro do diagnóstico', 'O diagnóstico retorna dados; outro módulo decide como exibir', 'Usar variável global', 'Duplicar o código'], 1, 'Separar cálculo de apresentação.'],
    ['Um arquivo `utils.rs` enorme costuma indicar…', ['Ótima organização', 'Baixa coesão: coisas sem relação num lugar só', 'Alta performance', 'Bons testes'], 1, 'Prefira módulos com nomes de domínio (bateria, usb, relatorio).']
  ],
  [ // módulos e visibilidade
    ['Por padrão, itens de um módulo em Rust são…', ['Públicos', 'Privados', 'Visíveis no crate', 'Visíveis nos testes apenas'], 1, 'Você abre com `pub` só o necessário.'],
    ['`pub(super)` torna um item visível…', ['Em todo lugar', 'Só no módulo pai', 'Só no crate', 'Só nos testes'], 1, 'Útil para compartilhar com o módulo vizinho sem expor ao crate todo.'],
    ['Por que deixar campos de struct privados e expor métodos?', ['Por estilo', 'Para garantir invariantes (ex.: percentual sempre entre 0 e 100)', 'Fica mais rápido', 'É obrigatório'], 1, 'Quem usa não consegue criar um estado inválido.'],
    ['O que `pub use` faz num módulo?', ['Importa privado', 'Reexporta um item, criando um caminho público mais curto', 'Apaga o item', 'Duplica o código'], 1, 'Permite organizar internamente sem mudar a API pública.']
  ],
  [ // hexagonal
    ['Na arquitetura hexagonal, o que fica no centro?', ['O banco de dados', 'O domínio (regras de negócio)', 'A interface web', 'O framework'], 1, 'Tudo o mais se adapta ao domínio.'],
    ['O que é uma "porta"?', ['Uma porta TCP', 'Uma interface (trait) que o domínio define para falar com o mundo externo', 'Um arquivo de config', 'Um endpoint REST'], 1, 'Ex.: `trait FonteDeEnergia { fn ler(&self, id: &str) -> … }`.'],
    ['O que é um "adaptador"?', ['A implementação concreta de uma porta (sysfs, gRPC, arquivo)', 'Um cabo', 'Um teste', 'Um log'], 0, 'Dá para trocar o adaptador sem mexer no domínio.'],
    ['Qual vantagem aparece primeiro na prática?', ['Menos código', 'Testar o domínio com adaptadores falsos, sem hardware nem rede', 'Mais performance', 'Menos dependências'], 1, 'O domínio fica testável de forma isolada.']
  ],
  [ // inversão de dependência
    ['O princípio da inversão de dependência diz que…', ['Módulos de baixo nível mandam', 'O código de alto nível depende de abstrações, não de detalhes', 'Tudo deve ser global', 'Use herança'], 1, 'Em Rust, as abstrações são traits.'],
    ['Como injetar a dependência num serviço?', ['Criar o leitor dentro do método', 'Receber `impl Leitor` (ou `Box<dyn Leitor>`) no construtor', 'Usar static mut', 'Ler de variável de ambiente sempre'], 1, 'Quem cria o serviço decide qual implementação usar.'],
    ['Num teste, o que você passa para o serviço?', ['O sysfs real', 'Um leitor falso que devolve valores controlados', 'Nada', 'Um banco de dados'], 1, 'Assim o teste é rápido e determinístico.'],
    ['Quando generics são melhores que `dyn` para injetar dependências?', ['Nunca', 'Quando a implementação é conhecida em compilação e você quer zero custo', 'Sempre', 'Só em async'], 1, 'dyn é útil quando a escolha é em runtime.']
  ],
  [ // builder, newtype, enum de estados
    ['Quando o padrão builder ajuda?', ['Structs com 1 campo', 'Construir objetos com muitos campos opcionais de forma legível', 'Sempre', 'Só em testes'], 1, '`Config::builder().timeout(5).limite_saude(80).build()`.'],
    ['Um newtype `struct Percentual(u8)` serve para…', ['Economizar memória', 'Dar significado e validação a um valor primitivo', 'Ser mais rápido', 'Evitar traits'], 1, 'O construtor pode recusar valores acima de 100.'],
    ['Por que newtypes evitam bugs como trocar milivolts por milivolts-hora?', ['Porque são maiores', 'Porque são tipos diferentes e o compilador não deixa misturar', 'Por causa do Debug', 'Não evitam'], 1, 'Erros de unidade viram erros de compilação.'],
    ['Num enum de estados, cada variante pode carregar…', ['Nada', 'Os dados que só fazem sentido naquele estado', 'Sempre os mesmos campos', 'Só strings'], 1, 'Ex.: `Falhou { motivo: String }`.']
  ],
  [ // typestate
    ['A ideia do typestate é…', ['Guardar o estado num campo', 'Representar cada estado como um tipo, e só os métodos válidos existem nele', 'Usar mais enums', 'Evitar structs'], 1, 'Chamar um método no estado errado não compila.'],
    ['Num typestate, uma transição como `conectar(self) -> Conectada` consome o estado anterior porque…', ['É mais rápido', 'Recebe `self` por valor: o estado antigo deixa de existir', 'Por estilo', 'Para clonar'], 1, 'Não sobra nenhuma referência ao estado antigo.'],
    ['O que é `PhantomData` usado com typestate?', ['Um dado escondido', 'Um marcador de tipo sem dados, para carregar o estado no tipo genérico', 'Um ponteiro', 'Um erro'], 1, 'Ex.: `Teste<S> { …, _s: PhantomData<S> }`.'],
    ['Quando NÃO vale a pena usar typestate?', ['Quando o estado só é conhecido em runtime e muda conforme dados externos', 'Em APIs públicas', 'Em protocolos', 'Nunca'], 0, 'Aí um enum de estados verificado em runtime é mais simples.']
  ],
  [ // workspaces
    ['O que define um workspace do cargo?', ['Um diretório src/', 'Uma seção `[workspace]` com `members` num Cargo.toml na raiz', 'Um arquivo .workspace', 'Um script'], 1, 'Os crates compartilham Cargo.lock e target/.'],
    ['Por que separar devdiag-core, devdiag-cli e devdiag-server?', ['Para ter mais arquivos', 'O núcleo fica reutilizável e sem dependências de CLI ou rede', 'É obrigatório', 'Para compilar mais devagar'], 1, 'Cada binário depende do core, não o contrário.'],
    ['Como rodar os testes só de um crate do workspace?', ['`cargo test -p devdiag-core`', '`cargo test core`', '`cargo core test`', 'Não é possível'], 0, '`-p` escolhe o pacote.'],
    ['Como compartilhar versões de dependências entre os crates?', ['Copiar em todos', '`[workspace.dependencies]` e `dep = { workspace = true }` nos membros', 'Usar git submodules', 'Não é possível'], 1, 'Uma versão definida num lugar só.']
  ],
  [ // API pública
    ['Quebrar a API pública de uma crate 1.x exige…', ['Nada', 'Uma nova versão major (2.0) pelo SemVer', 'Uma versão patch', 'Mudar o nome'], 1, 'Quem depende de ^1 não deve quebrar ao atualizar.'],
    ['Por que retornar tipos próprios em vez de tipos de dependências internas?', ['Por estilo', 'Trocar a dependência interna não quebra quem usa sua crate', 'Fica mais rápido', 'É obrigatório'], 1, 'Detalhes internos não vazam na API.'],
    ['O que torna uma função difícil de usar errado?', ['Muitos parâmetros bool', 'Tipos específicos e nomes claros (enums no lugar de bools)', 'Retornar String sempre', 'Usar unwrap'], 1, '`exportar(Formato::Json)` é mais claro que `exportar(true)`.'],
    ['Doc comments com exemplos (`///` + bloco de código) servem também como…', ['Comentários comuns', 'Testes (doctests) rodados no `cargo test`', 'Logs', 'Nada'], 1, 'A documentação não fica desatualizada sem ninguém perceber.']
  ],
  [ // refatorar
    ['Refatorar é…', ['Adicionar funcionalidades', 'Mudar a estrutura do código sem mudar o comportamento', 'Reescrever do zero', 'Corrigir bugs'], 1, 'O que o usuário vê continua igual.'],
    ['Qual a melhor forma de refatorar com segurança?', ['Um PR gigante', 'Passos pequenos, rodando os testes a cada passo', 'Sem testes', 'Num fim de semana'], 1, 'Se algo quebrar, você sabe qual passo foi.'],
    ['O que são "testes de caracterização"?', ['Testes de performance', 'Testes que registram o comportamento atual antes de mudar o código', 'Testes de UI', 'Testes manuais'], 1, 'Protegem o comportamento existente, mesmo sem especificação.'],
    ['Misturar refatoração e mudança de comportamento no mesmo commit…', ['É recomendado', 'Dificulta a revisão e a investigação de bugs', 'Acelera o PR', 'Não importa'], 1, 'Separe: primeiro refatora, depois muda.']
  ],
  [ // ADRs
    ['O que um ADR registra?', ['A lista de tarefas', 'Uma decisão de arquitetura: contexto, opções, decisão e consequências', 'O changelog', 'Os bugs'], 1, 'Explica o porquê para quem chegar depois.'],
    ['Quando escrever um ADR?', ['Para cada linha de código', 'Para decisões difíceis de reverter ou que geram dúvida (ex.: gRPC vs REST)', 'Nunca', 'Só no fim do projeto'], 1, 'Decisões pequenas não precisam.'],
    ['Por que registrar também as opções descartadas?', ['Para alongar o texto', 'Para ninguém reabrir a mesma discussão sem saber por que foi descartada', 'Por formalidade', 'Não precisa'], 1, 'Contexto evita retrabalho.'],
    ['Onde é comum guardar os ADRs?', ['No e-mail', 'No repositório, em docs/adr/, versionados com o código', 'Num chat', 'Na cabeça do líder'], 1, 'Ficam junto do código que explicam.']
  ]
];
