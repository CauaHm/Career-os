/* Perguntas extras da fase 01 — [pergunta, opções, índice da correta, explicação] */
(window.CareerQuizData = window.CareerQuizData || {})['dsa'] = [
  [ // Big-O
    ['Qual é a complexidade de acessar `v[i]` num `Vec`?', ['O(n)', 'O(1)', 'O(log n)', 'Depende do tamanho do item'], 1, 'O Vec é contíguo na memória: o endereço do item i é calculado direto (base + i × tamanho).'],
    ['Dois loops `for` aninhados, cada um percorrendo os mesmos n itens, custam…', ['O(n)', 'O(2n)', 'O(n²)', 'O(n log n)'], 2, 'Para cada um dos n itens, o loop interno roda n vezes: n × n.'],
    ['Big-O descreve principalmente…', ['O tempo exato em milissegundos', 'Como o custo cresce quando a entrada cresce', 'Quanta memória o programa usa agora', 'A velocidade do processador'], 1, 'É uma medida de crescimento; constantes e hardware ficam de fora.'],
    ['Um algoritmo que divide o problema pela metade a cada passo tende a ser…', ['O(n²)', 'O(n)', 'O(log n)', 'O(1)'], 2, 'Dividir por 2 a cada passo leva log₂(n) passos até sobrar 1 item.']
  ],
  [ // coleções
    ['Você precisa de um conjunto de IDs sem repetição e com busca rápida, sem se importar com ordem. Qual coleção?', ['Vec', 'HashSet', 'VecDeque', 'BTreeMap'], 1, 'HashSet guarda valores únicos com busca O(1) média.'],
    ['Quando usar `BTreeMap` em vez de `HashMap`?', ['Sempre, é mais rápido', 'Quando precisa iterar em ordem de chave ou buscar por faixa', 'Quando as chaves não implementam Ord', 'Para guardar menos memória'], 1, 'BTreeMap mantém as chaves ordenadas: ótimo para `range()` e iteração ordenada, com O(log n).'],
    ['Inserir no início de um `Vec` com `insert(0, x)` custa…', ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'], 2, 'Todos os itens precisam ser deslocados uma posição. Para inserir nas pontas, use VecDeque.'],
    ['Qual coleção é a escolha padrão para uma lista simples de itens em Rust?', ['LinkedList', 'Vec', 'BTreeSet', 'HashMap'], 1, 'Vec é contíguo, cache-friendly e cobre a maioria dos casos.']
  ],
  [ // HashMap por dentro
    ['O que a função de hash faz num HashMap?', ['Ordena as chaves', 'Transforma a chave num número que indica o bucket', 'Criptografa os valores', 'Comprime a memória'], 1, 'O hash decide em que posição (bucket) a chave deve ficar.'],
    ['O que é uma colisão?', ['Duas chaves iguais', 'Duas chaves diferentes caindo no mesmo bucket', 'Um erro de memória', 'Um valor nulo'], 1, 'Colisões são normais e tratadas pela estrutura; muitas delas degradam o desempenho.'],
    ['Por que o HashMap às vezes precisa crescer (rehash)?', ['Para ordenar as chaves', 'Quando fica cheio demais, para manter as buscas rápidas', 'Para liberar memória', 'Porque o hash expira'], 1, 'Com muitos itens por bucket as buscas ficam lentas; ele aloca mais espaço e redistribui.'],
    ['Qual trait uma chave de HashMap precisa implementar?', ['Display e Clone', 'Hash e Eq', 'Ord e Copy', 'Default'], 1, 'Precisa calcular hash (Hash) e comparar igualdade (Eq).']
  ],
  [ // busca binária
    ['Qual é a condição para usar busca binária?', ['A lista ter tamanho par', 'A lista estar ordenada', 'Os itens serem números', 'A lista ser pequena'], 1, 'Ela descarta metade da lista com base na ordem; sem ordenação o resultado é errado.'],
    ['O que `v.binary_search(&x)` retorna quando não encontra x?', ['None', 'Err(posição onde x deveria ser inserido)', '-1', 'Ok(0)'], 1, 'Retorna `Err(i)` com a posição de inserção que mantém a ordem.'],
    ['Para buscar 1 item uma única vez numa lista desordenada, o melhor é…', ['Ordenar e usar busca binária', 'Busca linear', 'Criar uma BTreeMap', 'Busca binária direto'], 1, 'Ordenar custa O(n log n), mais que uma busca linear O(n). Só compensa com muitas buscas.'],
    ['Quantas comparações, no máximo, uma busca binária faz em 1 milhão de itens?', ['Cerca de 20', 'Cerca de 1.000', 'Cerca de 500.000', 'Cerca de 100'], 0, 'log₂(1.000.000) ≈ 20.']
  ],
  [ // ordenação
    ['O que significa uma ordenação ser estável?', ['Nunca trava', 'Itens iguais mantêm a ordem relativa original', 'Sempre O(n)', 'Usa pouca memória'], 1, 'Com `sort` (estável), dois itens de mesma chave continuam na ordem em que estavam.'],
    ['Como ordenar dispositivos pela saúde da bateria, do maior para o menor?', ['`v.sort()`', '`v.sort_by_key(|d| std::cmp::Reverse(d.saude))`', '`v.reverse()`', '`v.sort_unstable()`'], 1, '`Reverse` inverte a ordem da chave; também dá para usar `sort_by(|a, b| b.saude.cmp(&a.saude))`.'],
    ['Quando `sort_unstable` é uma boa escolha?', ['Quando a estabilidade não importa e você quer mais velocidade', 'Nunca', 'Só com strings', 'Quando a lista já está ordenada'], 0, 'Costuma ser mais rápido e não aloca memória extra.'],
    ['Como ordenar um `Vec<f32>`?', ['`v.sort()`', '`v.sort_by(|a, b| a.total_cmp(b))`', '`v.sort_unstable()`', 'Não é possível'], 1, 'f32 não implementa Ord (por causa do NaN); `total_cmp` define uma ordem total.']
  ],
  [ // pilha e fila
    ['Uma pilha segue qual regra?', ['FIFO: primeiro a entrar, primeiro a sair', 'LIFO: último a entrar, primeiro a sair', 'Aleatória', 'Por prioridade'], 1, 'Pilha = LIFO, como pratos empilhados (push/pop no fim do Vec).'],
    ['Qual par de métodos usa um `VecDeque` como fila?', ['push / pop', 'push_back / pop_front', 'insert / remove', 'push_front / pop_front'], 1, 'Entra no fim (push_back) e sai do início (pop_front), ambos O(1).'],
    ['Desfazer/refazer num editor é um caso clássico de…', ['Fila', 'Pilha', 'HashMap', 'Árvore binária'], 1, 'A última ação feita é a primeira a ser desfeita.'],
    ['Por que não usar `Vec::remove(0)` como fila?', ['Não compila', 'É O(n): desloca todos os itens a cada remoção', 'Perde dados', 'É O(log n)'], 1, 'Cada remoção do início move o resto do vetor; VecDeque evita isso.']
  ],
  [ // recursão
    ['O que é o caso base numa recursão?', ['A primeira chamada', 'A condição em que a função para de chamar a si mesma', 'O maior valor de entrada', 'Um tipo de loop'], 1, 'Sem caso base a recursão não termina.'],
    ['Por que recursão muito profunda pode derrubar o programa?', ['Usa muita CPU', 'Cada chamada ocupa espaço na pilha, que é limitada', 'O compilador proíbe', 'Gera vazamento de memória'], 1, 'Estoura a pilha (stack overflow). Em Rust, a thread principal tem alguns MB de pilha.'],
    ['Quando recursão costuma ser mais natural que iteração?', ['Percorrer um Vec', 'Percorrer estruturas em árvore, como diretórios do sysfs', 'Somar números', 'Ler um arquivo linha a linha'], 1, 'Árvores têm estrutura recursiva: cada filho é uma subárvore.'],
    ['Como transformar uma DFS recursiva em iterativa?', ['Usando uma pilha explícita (Vec)', 'Usando um HashSet', 'Não é possível', 'Usando threads'], 0, 'A pilha explícita substitui a pilha de chamadas.']
  ],
  [ // dois ponteiros / janela
    ['Em que tipo de lista a técnica de dois ponteiros nas pontas funciona bem para achar um par com soma X?', ['Lista ordenada', 'Lista com duplicatas', 'Lista vazia', 'Qualquer lista'], 0, 'Com ordenação, mover o ponteiro da esquerda aumenta a soma e o da direita diminui.'],
    ['A janela deslizante evita…', ['Usar memória', 'Recalcular do zero a cada posição', 'Ordenar a lista', 'Usar loops'], 1, 'Você atualiza o resultado somando o item que entra e subtraindo o que sai.'],
    ['Detectar 3 leituras seguidas de temperatura acima do limite é um bom uso de…', ['Busca binária', 'Janela deslizante', 'HashMap', 'Recursão'], 1, 'A janela de tamanho 3 percorre as leituras uma vez.'],
    ['Qual método da std dá janelas sobrepostas de tamanho k num slice?', ['`chunks(k)`', '`windows(k)`', '`split(k)`', '`iter().step_by(k)`'], 1, '`windows(3)` gera [a,b,c], [b,c,d]…; `chunks` não sobrepõe.']
  ],
  [ // BFS / DFS
    ['Qual estrutura a BFS usa para guardar os próximos nós?', ['Pilha', 'Fila', 'HashMap', 'Árvore'], 1, 'BFS visita por camadas: os nós entram e saem em ordem (FIFO).'],
    ['Por que manter um conjunto de visitados num grafo?', ['Para ordenar', 'Para não entrar em ciclos infinitos e não repetir trabalho', 'Para economizar CPU de hash', 'Não é necessário'], 1, 'Grafos podem ter ciclos; sem "visitados" a busca pode não terminar.'],
    ['A árvore USB (hub → portas → dispositivos) é um exemplo de…', ['Lista', 'Árvore', 'Fila', 'Matriz'], 1, 'Cada hub tem filhos; dispositivos são folhas. Dá para percorrer com DFS ou BFS.'],
    ['DFS explora…', ['Camada por camada', 'Um caminho até o fim antes de voltar', 'Só os vizinhos diretos', 'Os nós em ordem alfabética'], 1, 'Vai fundo em um ramo e depois retrocede (backtracking).']
  ],
  [ // Exercism
    ['Qual hábito mais acelera o aprendizado em exercícios de programação?', ['Copiar a solução', 'Resolver, depois comparar com soluções da comunidade', 'Só ler a teoria', 'Pular os fáceis'], 1, 'Ver outras abordagens mostra padrões idiomáticos que você ainda não conhece.'],
    ['Ao travar num exercício, o melhor primeiro passo é…', ['Desistir', 'Escrever um caso pequeno e simular à mão', 'Procurar a resposta pronta', 'Reescrever em outra linguagem'], 1, 'Simular com entrada pequena revela o erro de lógica.'],
    ['Por que anotar a complexidade de cada solução?', ['É obrigatório no Exercism', 'Treina a intuição de Big-O para usar no trabalho', 'Deixa o código mais rápido', 'Para ganhar pontos'], 1, 'Com prática, você passa a enxergar o custo antes de escrever o código.'],
    ['O que `cargo test` faz num exercício do Exercism?', ['Publica a solução', 'Roda os testes que definem o comportamento esperado', 'Formata o código', 'Baixa o próximo exercício'], 1, 'Os testes são a especificação; faça todos passarem.']
  ]
];
