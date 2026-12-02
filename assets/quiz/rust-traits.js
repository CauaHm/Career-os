/* Perguntas extras da fase 02 — [pergunta, opções, índice da correta, explicação] */
(window.CareerQuizData = window.CareerQuizData || {})['rust-traits'] = [
  [ // traits
    ['Para que serve um método padrão numa trait?', ['Obrigar toda implementação a reescrevê-lo', 'Dar uma implementação que os tipos podem usar ou sobrescrever', 'Tornar a trait genérica', 'Impedir herança'], 1, 'Quem implementa a trait ganha o método de graça e pode sobrescrever se quiser.'],
    ['A "regra do órfão" diz que você pode implementar uma trait para um tipo se…', ['Sempre', 'A trait ou o tipo for definido no seu crate', 'O tipo for Copy', 'Os dois vierem da std'], 1, 'Pelo menos um dos dois precisa ser local; isso evita implementações conflitantes entre crates.'],
    ['Como contornar a regra do órfão para implementar Display em Vec<u8>?', ['Usar unsafe', 'Criar um newtype `struct Bytes(Vec<u8>)`', 'Usar #[derive(Display)]', 'Não tem como'], 1, 'O newtype é local, então você pode implementar qualquer trait para ele.'],
    ['Uma trait `Diagnostico` com `fn executar(&self) -> Resultado;` define…', ['Um struct', 'Um contrato que vários tipos podem cumprir', 'Uma função global', 'Um módulo'], 1, 'Traits descrevem comportamento compartilhado, parecido com interfaces.']
  ],
  [ // generics
    ['O que `fn f<T: Display>(x: T)` significa?', ['T precisa ser String', 'f aceita qualquer tipo que implemente Display', 'T é opcional', 'f só aceita referências'], 1, 'O bound restringe T aos tipos que implementam Display.'],
    ['Quando preferir `where` em vez de bounds inline?', ['Nunca', 'Quando há vários bounds ou parâmetros e a assinatura fica ilegível', 'Só com lifetimes', 'Só em structs'], 1, '`where` deixa a assinatura mais legível; o significado é o mesmo.'],
    ['Generics em Rust são resolvidos como?', ['Em runtime, com reflexão', 'Por monomorfização: o compilador gera uma versão por tipo concreto', 'Por herança', 'Com Box automático'], 1, 'Cada tipo usado gera código próprio: zero custo em runtime, binário um pouco maior.'],
    ['Qual bound permite comparar com `>`?', ['Eq', 'PartialOrd', 'Hash', 'Clone'], 1, 'Operadores de comparação vêm de PartialOrd (e Ord para ordem total).']
  ],
  [ // impl vs dyn
    ['Qual a principal diferença de desempenho entre `impl Trait` e `dyn Trait`?', ['Nenhuma', 'dyn usa uma vtable (chamada indireta); impl é resolvido em compilação', 'impl é sempre mais lento', 'dyn não funciona com structs'], 1, 'dyn faz despacho dinâmico; impl/generics permitem inlining.'],
    ['`fn criar() -> impl Diagnostico` pode retornar tipos diferentes em ramos diferentes?', ['Sim', 'Não: impl Trait no retorno é um único tipo concreto', 'Só com unsafe', 'Só se forem Copy'], 1, 'Para tipos diferentes, use `Box<dyn Diagnostico>`.'],
    ['Por que `dyn Trait` normalmente aparece atrás de `Box`, `&` ou `Arc`?', ['Por estilo', 'Porque o tamanho do tipo concreto não é conhecido em compilação', 'Para ser thread-safe', 'Para ser Copy'], 1, 'dyn Trait é unsized; precisa de um ponteiro.'],
    ['Um plugin de diagnóstico escolhido por configuração em runtime pede…', ['impl Trait', 'dyn Trait', 'const generics', 'macro'], 1, 'Quando o tipo só é conhecido em runtime, despacho dinâmico é o caminho.']
  ],
  [ // traits da std
    ['Qual a diferença entre Debug e Display?', ['Nenhuma', 'Debug é para desenvolvedores ({:?}); Display é para o usuário ({})', 'Display é derivável', 'Debug só funciona em testes'], 1, 'Debug pode ser derivado; Display você implementa com a mensagem certa para o usuário.'],
    ['Implementar `From<A> for B` dá de graça…', ['`Into<B> for A`', '`Clone`', '`Display`', 'Nada'], 0, 'A std tem uma implementação geral: quem tem From ganha Into.'],
    ['O que `#[derive(Default)]` faz numa struct?', ['Torna os campos opcionais', 'Cria `Default::default()` com o padrão de cada campo', 'Implementa Display', 'Torna Copy'], 1, 'Números viram 0, String vazia, Option None… se todos os campos implementarem Default.'],
    ['Por que o `?` converte erros automaticamente?', ['Mágica do compilador', 'Ele chama `From::from` no erro', 'Usa Display', 'Porque Result é Copy'], 1, 'Se existe `From<ErroA> for ErroB`, o `?` converte sozinho.']
  ],
  [ // iterator
    ['Qual método uma struct precisa implementar para ser um Iterator?', ['iter', 'next', 'collect', 'map'], 1, 'Só `next(&mut self) -> Option<Self::Item>`; o resto vem de métodos padrão.'],
    ['O que `collect::<Vec<_>>()` faz?', ['Ordena', 'Consome o iterador e monta um Vec', 'Clona o Vec', 'Filtra None'], 1, 'collect constrói qualquer coleção que implemente FromIterator.'],
    ['Somar a saúde de todas as baterias com um iterador:', ['`baterias.iter().map(|b| b.saude).sum::<u32>()`', '`baterias.sum()`', '`baterias.fold()`', '`baterias.len()`'], 0, 'map extrai o campo e sum acumula.'],
    ['Qual a diferença entre `iter()` e `into_iter()` num Vec?', ['Nenhuma', 'iter empresta (&T); into_iter consome o Vec e dá T', 'into_iter é mais lento', 'iter é paralelo'], 1, 'Depois de `v.into_iter()` (por valor) o Vec não pode mais ser usado.']
  ],
  [ // closures
    ['Uma closure que só lê variáveis capturadas implementa…', ['FnOnce apenas', 'Fn', 'FnMut apenas', 'Nenhuma'], 1, 'Fn: pode ser chamada várias vezes e só lê o ambiente.'],
    ['Uma closure que modifica um contador capturado precisa ser…', ['Fn', 'FnMut', 'Copy', 'static'], 1, 'Ela altera estado, então exige acesso mutável.'],
    ['O que `move` faz numa closure?', ['Copia a closure', 'Faz a closure tomar posse das variáveis capturadas', 'Torna a closure async', 'Impede o uso de referências'], 1, 'Necessário quando a closure vive mais que o escopo atual, como em threads.'],
    ['Uma closure que entrega (move para fora) uma String capturada só pode ser chamada…', ['Infinitas vezes', 'Uma vez (FnOnce)', 'Duas vezes', 'Só em threads'], 1, 'Depois de entregar o valor, ele não existe mais para uma segunda chamada.']
  ],
  [ // lifetimes
    ['Um lifetime `\'a` aumenta o tempo de vida de um valor?', ['Sim', 'Não: só descreve relações que o compilador verifica', 'Só em structs', 'Só com static'], 1, 'Lifetimes são anotações; quem decide quanto um valor vive é o escopo/dono.'],
    ['O que é um dangling reference, que o borrow checker impede?', ['Uma referência mutável', 'Uma referência para algo que já foi liberado', 'Um ponteiro nulo', 'Um clone'], 1, 'Rust recusa o código em compilação, em vez de deixar travar em runtime.'],
    ['O que `&\'static str` significa?', ['Uma string mutável', 'Uma referência válida durante todo o programa (ex.: literal)', 'Uma String na heap', 'Uma referência global mutável'], 1, 'Literais ficam no binário, então vivem o programa inteiro.'],
    ['Quando retornar `String` em vez de `&str` resolve problemas de lifetime?', ['Nunca', 'Quando o valor é criado dentro da função', 'Sempre piora', 'Só com unsafe'], 1, 'Um valor criado na função não pode ser emprestado para fora; retorne o dono.']
  ],
  [ // elisão e structs com referência
    ['Por que `struct Leitura<\'a> { linha: &\'a str }` precisa do `\'a`?', ['Para ser Copy', 'Para dizer que a struct não pode viver mais que o texto emprestado', 'Por estilo', 'Para ser Send'], 1, 'Assim o compilador garante que a struct não sobrevive ao dado original.'],
    ['Pela elisão, `fn primeira(s: &str) -> &str` é entendida como…', ['Sem relação entre entrada e saída', 'A saída vive tanto quanto a entrada', '`\'static`', 'Erro'], 1, 'Com uma referência de entrada, a saída herda o lifetime dela.'],
    ['Em métodos com `&self`, a saída de referência herda o lifetime de…', ['self', 'do primeiro parâmetro depois de self', 'static', 'nenhum'], 0, 'Essa é a terceira regra de elisão.'],
    ['Uma alternativa simples para struct com referência que causa dor de cabeça é…', ['Usar unsafe', 'Guardar o valor próprio (String, Vec) na struct', 'Usar global', 'Usar macro'], 1, 'Dono em vez de empréstimo elimina o lifetime, ao custo de uma cópia.']
  ],
  [ // smart pointers
    ['Para que serve `Box<T>`?', ['Compartilhar entre threads', 'Colocar um valor na heap com um único dono', 'Contagem de referências', 'Mutabilidade interior'], 1, 'Útil para tipos recursivos e `Box<dyn Trait>`.'],
    ['Quando usar `Rc<T>`?', ['Entre threads', 'Vários donos no mesmo thread', 'Para performance', 'Para mutabilidade'], 1, 'Rc conta referências; para threads use Arc.'],
    ['`RefCell<T>` verifica as regras de empréstimo…', ['Em compilação', 'Em runtime (panic se violar)', 'Nunca', 'Só em debug'], 1, 'É mutabilidade interior com checagem dinâmica.'],
    ['Qual combinação dá vários donos com mutação no mesmo thread?', ['Box<Rc<T>>', 'Rc<RefCell<T>>', 'Arc<T>', 'Cell<Box<T>>'], 1, 'Rc para compartilhar e RefCell para alterar.']
  ],
  [ // erros
    ['Qual a diferença de uso entre thiserror e anyhow?', ['São iguais', 'thiserror para bibliotecas (erros tipados); anyhow para aplicações', 'anyhow é para bibliotecas', 'thiserror só funciona com async'], 1, 'Quem chama uma biblioteca quer erros tratáveis; o binário quer contexto fácil.'],
    ['O que `.context("lendo energy_full")` (anyhow) faz?', ['Ignora o erro', 'Adiciona uma mensagem ao erro, mantendo a causa', 'Converte em panic', 'Loga o erro'], 1, 'A mensagem final mostra a cadeia: contexto e causa original.'],
    ['Quando `unwrap()` é aceitável?', ['Sempre', 'Em testes, protótipos ou quando a falha é impossível por construção', 'Em código de produção que lê arquivos', 'Nunca'], 1, 'Em produção, prefira propagar com ? ou tratar.'],
    ['Por que um enum de erro é melhor que `String` como erro?', ['Ocupa menos memória', 'Quem chama pode fazer `match` em cada caso', 'Compila mais rápido', 'Não precisa de Display'], 1, 'Erros tipados permitem reagir diferente a "não encontrado" e "permissão negada".']
  ],
  [ // ferramentas
    ['O que `cargo fmt --check` faz no CI?', ['Formata e faz commit', 'Falha se o código não estiver formatado', 'Compila em release', 'Roda testes'], 1, 'Garante formatação consistente sem alterar arquivos no CI.'],
    ['Para que serve o rust-analyzer?', ['Compilar mais rápido', 'Dar autocompletar, tipos inferidos e erros no editor', 'Publicar crates', 'Rodar benchmarks'], 1, 'É o language server do Rust.'],
    ['Um lint do clippy sugere trocar `for i in 0..v.len()` por `for x in &v`. Por quê?', ['É mais idiomático e evita checagem de índice', 'É obrigatório', 'Compila mais rápido', 'Usa menos memória sempre'], 0, 'Iteradores são mais claros e evitam erros de índice.'],
    ['Como silenciar um lint do clippy num ponto específico com justificativa?', ['Apagar o lint', '`#[allow(clippy::nome_do_lint)]` com comentário explicando', 'Usar unsafe', 'Desligar o clippy no CI'], 1, 'Silencie localmente e documente o motivo.']
  ]
];
