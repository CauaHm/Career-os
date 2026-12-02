/* Perguntas extras da fase 12 — [pergunta, opções, índice da correta, explicação] */
(window.CareerQuizData = window.CareerQuizData || {})['front'] = [
  [ // TS: unions, narrowing, generics
    ['O tipo `"ok" | "alerta" | "falha"` é…', ['Um enum do Rust', 'Uma union de literais de string', 'Um objeto', 'Um array'], 1, 'A variável só aceita um desses três valores.'],
    ['O que faz o TypeScript "estreitar" (narrowing) um tipo?', ['Um cast com as', 'Checagens como `typeof`, `in` ou comparar o campo discriminante', 'Comentários', 'Imports'], 1, 'Dentro do if, o TS sabe qual variante é.'],
    ['Para que serve o tipo `never` num switch exaustivo?', ['Para acelerar', 'Para o compilador acusar erro se um caso novo não for tratado', 'Para ignorar erros', 'Para criar null'], 1, 'É o equivalente ao match exaustivo do Rust.'],
    ['`function primeiro<T>(xs: T[]): T | undefined` usa…', ['Herança', 'Generics: funciona para arrays de qualquer tipo, mantendo o tipo', 'any', 'Sobrecarga'], 1, 'Para `number[]`, o retorno é `number | undefined`.']
  ],
  [ // tipar props, estado, API
    ['Qual a diferença entre `any` e `unknown`?', ['Nenhuma', 'any desliga a checagem; unknown obriga a validar antes de usar', 'unknown é mais rápido', 'any é mais seguro'], 1, 'Prefira unknown + validação para dados externos.'],
    ['Como declarar uma prop opcional?', ['`nome: string | required`', '`nome?: string`', '`optional nome: string`', '`nome: string = null`'], 1, 'Dentro do componente ela pode ser undefined.'],
    ['Por que gerar os tipos do frontend a partir do .proto?', ['Por moda', 'O frontend e o backend ficam sempre com o mesmo contrato', 'Fica mais rápido', 'É obrigatório'], 1, 'Se o backend mudar um campo, o build do frontend acusa.'],
    ['O que o zod oferece além de tipos?', ['Estilos', 'Validação em runtime, com o tipo TypeScript derivado do mesmo schema', 'Roteamento', 'Testes'], 1, '`z.infer<typeof Schema>` dá o tipo.']
  ],
  [ // estado
    ['Por que não usar `lista.push(x)` direto no estado do React?', ['Não compila', 'O estado deve ser imutável; o React compara referências para decidir re-renderizar', 'É lento', 'Não há problema'], 1, 'Crie um novo array: `setLista([...lista, x])`.'],
    ['Quando usar a forma funcional `setN(n => n + 1)`?', ['Nunca', 'Quando o novo valor depende do anterior', 'Só com objetos', 'Só em efeitos'], 1, 'Evita usar um valor desatualizado.'],
    ['O que é "estado derivado" e por que não guardá-lo?', ['Estado de outro componente', 'Um valor que pode ser calculado de outros (ex.: total de falhas); guardar duplica a verdade', 'Estado global', 'Estado do servidor'], 1, 'Calcule no render; se for caro, use useMemo.'],
    ['O que um reducer deve ser?', ['Uma função com efeitos colaterais', 'Uma função pura: (estado, ação) → novo estado', 'Um componente', 'Um hook de efeito'], 1, 'Sem fetch, sem mutação, sem aleatoriedade.']
  ],
  [ // custom hooks
    ['Um custom hook precisa…', ['Retornar JSX', 'Começar com "use" e pode chamar outros hooks', 'Ser uma classe', 'Ser async'], 1, 'O prefixo permite ao lint verificar as regras dos hooks.'],
    ['Dois componentes usando o mesmo custom hook compartilham o estado?', ['Sim', 'Não: cada chamada tem seu próprio estado', 'Só se forem irmãos', 'Só com Context'], 1, 'O hook compartilha lógica, não estado.'],
    ['Por que extrair `useEventos(url)` do componente?', ['Para ter mais arquivos', 'Reusar a lógica de conexão e reconexão e deixar o componente só com a tela', 'Para ficar mais rápido', 'É obrigatório'], 1, 'Separação de responsabilidades, como no backend.'],
    ['Qual regra dos hooks o ESLint (react-hooks) verifica?', ['Nomes de variáveis', 'Hooks só no topo e dependências do useEffect completas', 'Uso de any', 'Tamanho do arquivo'], 1, 'Dependências faltando causam valores desatualizados.']
  ],
  [ // buscar dados
    ['`fetch` rejeita a Promise quando o servidor responde 500?', ['Sim', 'Não: só em falha de rede; é preciso checar `response.ok`', 'Só em 404', 'Depende do navegador'], 1, 'Um 500 é uma resposta HTTP válida para o fetch.'],
    ['Por que retornar uma função de limpeza no useEffect que faz fetch?', ['Por estilo', 'Para cancelar (abort) a requisição se o componente sair ou o parâmetro mudar', 'Para recarregar', 'Para logar'], 1, 'Evita atualizar estado com resposta velha.'],
    ['Quais estados uma tela que carrega dados deve tratar?', ['Só sucesso', 'Carregando, erro, vazio e sucesso', 'Só erro', 'Só carregando'], 1, 'Cada um precisa de uma tela clara para o usuário.'],
    ['O que bibliotecas como TanStack Query acrescentam?', ['CSS', 'Cache, deduplicação, retry e revalidação automática', 'Tipos', 'Rotas'], 1, 'Menos código manual de fetch em apps maiores.']
  ],
  [ // tempo real
    ['Qual técnica mantém uma conexão HTTP aberta para o servidor enviar eventos?', ['Polling', 'Server-Sent Events (SSE)', 'CORS', 'Cookies'], 1, 'No navegador, usa-se `EventSource`.'],
    ['Quando um WebSocket é preferível ao SSE?', ['Para notificações simples', 'Quando o cliente também precisa enviar mensagens com frequência', 'Para arquivos estáticos', 'Nunca'], 1, 'WebSocket é bidirecional.'],
    ['O que o `EventSource` faz quando a conexão cai?', ['Nada', 'Tenta reconectar automaticamente', 'Recarrega a página', 'Lança exceção fatal'], 1, 'Por isso o SSE é simples de manter.'],
    ['Polling a cada 5 segundos tem qual desvantagem?', ['Não funciona com HTTP', 'Atraso de até 5 s e requisições desperdiçadas quando nada mudou', 'Exige WebSocket', 'Não funciona no celular'], 1, 'Mas é simples e robusto.']
  ],
  [ // formulários
    ['O que é um input controlado?', ['Um input desabilitado', 'Um input cujo valor vem do estado (value + onChange)', 'Um input sem label', 'Um input com máscara'], 1, 'O estado é a fonte da verdade.'],
    ['Por que chamar `e.preventDefault()` no onSubmit?', ['Para validar', 'Para impedir o navegador de recarregar a página ao enviar o form', 'Para limpar o form', 'Por estilo'], 1, 'Em apps React, o envio é tratado pelo JavaScript.'],
    ['Qual a vantagem de validar com o mesmo schema zod do backend (ou compartilhado)?', ['Nenhuma', 'As regras ficam iguais nos dois lados, sem divergência', 'Fica mais bonito', 'Dispensa a validação no servidor'], 1, 'Mas o servidor ainda precisa validar.'],
    ['Como ligar uma mensagem de erro ao input para leitores de tela?', ['Pela cor', '`aria-describedby` apontando para o id da mensagem', 'Pelo placeholder', 'Por um alert()'], 1, 'O leitor de tela lê a mensagem junto com o campo.']
  ],
  [ // roteamento e pastas
    ['Como ler o `:id` de `/dispositivos/:id` no React Router?', ['`useParams()`', '`useState()`', '`window.id`', '`useRoute()`'], 0, 'Retorna os parâmetros da rota atual.'],
    ['Por que colocar filtros na query string (`?severidade=falha`)?', ['Fica mais bonito', 'O link compartilhado e o botão voltar mantêm o filtro', 'É mais rápido', 'É obrigatório'], 1, 'A URL vira estado compartilhável.'],
    ['Organizar pastas por funcionalidade significa…', ['Uma pasta components/ gigante', 'Agrupar componentes, hooks e API de cada funcionalidade juntos (features/dispositivos/)', 'Um arquivo por app', 'Ordem alfabética'], 1, 'Alta coesão: o que muda junto fica junto.'],
    ['Para que serve `React.lazy` em rotas?', ['Deixar a rota mais lenta', 'Carregar o código de uma página só quando ela for aberta', 'Fazer cache', 'Validar rotas'], 1, 'Reduz o JavaScript da primeira carga.']
  ],
  [ // acessibilidade
    ['Qual elemento usar para uma ação que não navega?', ['`<div onClick>`', '`<button>`', '`<a href="#">`', '`<span>`'], 1, 'O button já tem foco, Enter/Espaço e papel semântico.'],
    ['Qual o contraste mínimo recomendado para texto normal (WCAG AA)?', ['2:1', '3:1', '4.5:1', '10:1'], 2, 'Texto grande pode usar 3:1.'],
    ['Uma imagem só decorativa deve ter…', ['alt com descrição longa', '`alt=""`', 'Nenhum atributo', 'title'], 1, 'alt vazio faz o leitor de tela pular a imagem.'],
    ['O que `aria-live="polite"` faz?', ['Muda a cor', 'Anuncia mudanças de conteúdo ao leitor de tela, sem interromper', 'Bloqueia cliques', 'Esconde o elemento'], 1, 'Bom para "3 dispositivos reprovados".']
  ],
  [ // Vite
    ['O que é HMR no Vite?', ['Uma biblioteca de UI', 'Atualizar o módulo alterado no navegador sem recarregar a página toda', 'Um tipo de teste', 'Compressão'], 1, 'O estado da tela costuma ser preservado.'],
    ['Quais variáveis de ambiente o Vite expõe ao código do navegador?', ['Todas', 'Só as com prefixo `VITE_`', 'Nenhuma', 'Só NODE_ENV'], 1, 'O prefixo evita vazar segredos por engano.'],
    ['Para que serve `server.proxy` no vite.config?', ['Acelerar o build', 'Redirecionar /api para o backend no desenvolvimento, evitando CORS', 'Fazer deploy', 'Minificar'], 1, 'Em produção, o servidor real cuida disso.'],
    ['O que `npm run build` gera num projeto Vite?', ['Um servidor Node', 'Arquivos estáticos otimizados em dist/', 'Um executável', 'Um container'], 1, 'Podem ser servidos por qualquer servidor estático, até pelo devdiag.']
  ]
];
