/* Fase 12 — Frontend: TypeScript e React */
(window.CareerLessons = window.CareerLessons || { data: {} }).data['front'] = [
  /* 0 — Union types, narrowing, generics */
  {
    d: `O sistema de tipos do TypeScript tem muito em comum com o do Rust:

- **Union types** — \`type Status = "ok" | "alerta" | "falha"\`: o valor é um desses. Parecido com um enum simples.
- **Unions discriminadas** — objetos com um campo "tag": \`{ tipo: "ok"; valor: number } | { tipo: "erro"; msg: string }\`. É o equivalente ao **enum com dados** do Rust.
- **Narrowing** — checar o campo tag (\`if (r.tipo === "erro")\`), \`typeof\`, \`in\` ou \`instanceof\` faz o TS **estreitar** o tipo dentro do bloco. Com \`switch\` + \`never\`, o compilador obriga a tratar todos os casos (como o \`match\` exaustivo).
- **Generics** — \`function primeiro<T>(xs: T[]): T | undefined\`, com restrições \`<T extends { id: string }>\`.

Diferença importante: os tipos do TS **somem em runtime**. Dados vindos de fora (API) precisam ser **validados** (ex.: com zod), não só tipados.`,
    why: `Você já pensa em enums com dados e match por causa do Rust — o TS moderno usa exatamente o mesmo modelo. Modelar o estado do painel ("carregando" | "erro" | "pronto") assim elimina a maior fonte de bugs de frontend: estados impossíveis.`,
    viz: { type: 'tabs', title: 'Rust ↔ TypeScript', tabs: [
      { label: 'Rust', code: `enum Estado {
    Carregando,
    Erro { msg: String },
    Pronto { achados: Vec<Achado> },
}
match estado {
    Estado::Carregando => spinner(),
    Estado::Erro { msg } => erro(&msg),
    Estado::Pronto { achados } => tabela(&achados),
}` },
      { label: 'TypeScript', lang: 'ts', code: `type Estado =
  | { tipo: "carregando" }
  | { tipo: "erro"; msg: string }
  | { tipo: "pronto"; achados: Achado[] };

function render(e: Estado) {
  switch (e.tipo) {
    case "carregando": return spinner();
    case "erro": return erro(e.msg);          // e.msg só existe aqui
    case "pronto": return tabela(e.achados);
    default: { const nunca: never = e; return nunca; } // exaustividade
  }
}`, note: 'Mesma ideia: união discriminada + narrowing + exaustividade.' }
    ] },
    ex: [
      { t: 'Generic com restrição', lang: 'ts', code: `interface ComId { id: string }

function indexar<T extends ComId>(itens: T[]): Map<string, T> {
  return new Map(itens.map((i) => [i.id, i]));
}

type Dispositivo = { id: string; tipo: "bateria" | "usb"; saude?: number };
const porId = indexar<Dispositivo>([{ id: "BAT0", tipo: "bateria", saude: 79 }]);
porId.get("BAT0")?.saude;   // number | undefined` }
    ],
    key: ['Union types e unions discriminadas ≈ enums do Rust.', 'Narrowing por tag/typeof/in; `never` garante exaustividade.', 'Generics com `extends` para restringir.', 'Tipos somem em runtime: valide dados externos.'],
    q: { q: 'Com `type R = {tipo:"ok", valor:number} | {tipo:"erro", msg:string}`, como acessar `msg` com segurança?', o: ['r.msg direto', 'Checar if (r.tipo === "erro") antes', 'Cast com as any'], a: 1, e: 'O narrowing pelo campo discriminante libera `msg` dentro do if.' },
    links: [['TS Handbook — Narrowing', 'https://www.typescriptlang.org/docs/handbook/2/narrowing.html'], ['TS Handbook — Generics', 'https://www.typescriptlang.org/docs/handbook/2/generics.html']]
  },
  /* 1 — Tipar props, estado, API */
  {
    d: `Onde os tipos mais ajudam num app React:

- **Props** — \`type Props = { achado: Achado; onAbrir?: (id: string) => void }\` e \`function CardAchado({ achado, onAbrir }: Props)\`. Props opcionais com \`?\`.
- **Estado** — \`useState<Achado[]>([])\`; quando pode não existir, \`useState<Achado | null>(null)\`.
- **Respostas de API** — defina tipos que espelham o contrato do backend. Ideal: **gerar** os tipos a partir do \`.proto\` (ts-proto, protobuf-es) ou do OpenAPI, para nunca divergir.
- **Validar na borda** — \`zod\`: \`const Achado = z.object({...})\`; \`Achado.parse(json)\` valida em runtime e \`z.infer<typeof Achado>\` gera o tipo TS. Uma fonte de verdade para tipo e validação.

Evite \`any\`: ele desliga a checagem e se espalha. Prefira \`unknown\` + validação.`,
    why: `O painel consome o JSON/gRPC do devdiag. Se o backend renomear \`saude_pct\`, você quer descobrir isso no build (tipos gerados) ou na borda (zod), não com um "undefined%" na tela da bancada.`,
    viz: { type: 'layers', title: 'Da API até o componente', intro: 'Onde cada tipo entra.', layers: [
      { name: 'devdiag.proto', tag: 'contrato', c: '#ffc46b', desc: 'Fonte da verdade compartilhada com o backend Rust.' },
      { name: 'Tipos gerados (ts-proto / protobuf-es)', tag: 'build', c: '#5ef0ff', desc: 'Mudou o .proto? O TypeScript aponta cada lugar afetado.' },
      { name: 'Validação zod na borda', tag: 'runtime', c: '#9d7bff', desc: 'Para JSON vindo de REST: <code>Achado.parse(json)</code> garante o formato real.' },
      { name: 'useState<Achado[]> / Props', tag: 'componentes', c: '#6dffb0', desc: 'Componentes recebem dados já tipados e validados.' }
    ] },
    ex: [
      { t: 'zod: tipo + validação numa definição só', lang: 'ts', code: `import { z } from "zod";

export const Achado = z.object({
  dispositivo: z.string(),
  severidade: z.enum(["OK", "ALERTA", "FALHA"]),
  mensagem: z.string(),
});
export type Achado = z.infer<typeof Achado>;

export async function buscarAchados(): Promise<Achado[]> {
  const r = await fetch("/api/achados");
  if (!r.ok) throw new Error(\`HTTP \${r.status}\`);
  return z.array(Achado).parse(await r.json());   // falha cedo se o formato mudar
}` },
      { t: 'Props e estado', lang: 'ts', code: `type Props = { achado: Achado; onAbrir?: (id: string) => void };

export function CardAchado({ achado, onAbrir }: Props) {
  const [expandido, setExpandido] = useState(false);
  return (
    <div className={\`card \${achado.severidade.toLowerCase()}\`} onClick={() => setExpandido((v) => !v)}>
      <b>{achado.dispositivo}</b> {achado.mensagem}
      {expandido && onAbrir && <button onClick={() => onAbrir(achado.dispositivo)}>detalhes</button>}
    </div>
  );
}` }
    ],
    key: ['Tipe props, estado e respostas de API.', 'Gere tipos do .proto/OpenAPI quando possível.', 'zod: validação em runtime + tipo inferido.', '`unknown` + validação em vez de `any`.'],
    q: { q: 'Por que validar a resposta da API mesmo com TypeScript?', o: ['Não é necessário', 'Porque os tipos do TS não existem em runtime; o JSON real pode não bater', 'Para deixar mais lento'], a: 1, e: 'Tipos são uma promessa em tempo de compilação; a rede não cumpre promessas.' },
    links: [['React — Usando TypeScript', 'https://react.dev/learn/typescript'], ['zod', 'https://zod.dev/'], ['protobuf-es', 'https://github.com/bufbuild/protobuf-es']]
  },
  /* 2 — useState, useReducer, elevar estado */
  {
    d: `**Estado** é o dado que muda e faz a tela re-renderizar.

- **useState** — para valores simples e independentes: \`const [filtro, setFiltro] = useState("")\`. Use a forma funcional quando depende do anterior: \`setN(n => n + 1)\`.
- **useReducer** — quando várias transições mexem no mesmo estado, ou o próximo estado depende de regras: \`dispatch({ tipo: "achadoRecebido", achado })\`. O reducer é uma função pura \`(estado, ação) => novoEstado\` — a máquina de estados da fase 10, no frontend.
- **Elevar estado** — se dois componentes irmãos precisam do mesmo dado, mova o estado para o **pai comum** e passe por props.
- **Estado derivado** — não guarde o que pode ser calculado (ex.: \`falhas = achados.filter(...)\`); calcule no render.

Estado é **imutável**: crie objetos/arrays novos (\`[...lista, novo]\`), nunca \`lista.push\`.`,
    why: `O painel em tempo real recebe eventos (conectou, desconectou, resultado chegou) que atualizam a mesma lista de dispositivos — caso clássico de useReducer. Você vai reconhecer o padrão: é o mesmo enum de eventos + match da máquina de estados.`,
    viz: { type: 'codestep', lang: 'ts', title: 'Um reducer recebendo eventos', stateTitle: 'Estado', code: `type Acao =
  | { tipo: "conectado"; id: string }
  | { tipo: "resultado"; id: string; ok: boolean }
  | { tipo: "removido"; id: string };

function reducer(s: Record<string, string>, a: Acao) {
  switch (a.tipo) {
    case "conectado": return { ...s, [a.id]: "testando" };
    case "resultado": return { ...s, [a.id]: a.ok ? "aprovado" : "reprovado" };
    case "removido": { const { [a.id]: _, ...resto } = s; return resto; }
  }
}`, steps: [
      { line: 5, vars: { estado: '{}' }, note: 'Estado inicial vazio.' },
      { line: 7, vars: { ação: 'conectado 1-3', estado: '{ "1-3": "testando" }' }, note: 'Novo objeto (spread), nunca mutação.' },
      { line: 7, vars: { ação: 'conectado 1-4', estado: '{ "1-3": "testando", "1-4": "testando" }' } },
      { line: 8, vars: { ação: 'resultado 1-3 ok', estado: '{ "1-3": "aprovado", "1-4": "testando" }' }, note: 'Regras centralizadas no reducer, fáceis de testar.' },
      { line: 9, vars: { ação: 'removido 1-4', estado: '{ "1-3": "aprovado" }' }, note: 'Cada transição é uma função pura.' }
    ] },
    ex: [
      { t: 'Usando o reducer', lang: 'ts', code: `function Bancada() {
  const [estado, dispatch] = useReducer(reducer, {});
  const reprovados = Object.values(estado).filter((s) => s === "reprovado").length; // derivado

  useEffect(() => {
    const fonte = new EventSource("/api/eventos");
    fonte.onmessage = (ev) => dispatch(JSON.parse(ev.data) as Acao);
    return () => fonte.close();
  }, []);

  return <Resumo total={Object.keys(estado).length} reprovados={reprovados} />;
}` }
    ],
    key: ['useState para valores simples; forma funcional quando depende do anterior.', 'useReducer para muitas transições: (estado, ação) => novo estado.', 'Eleve estado ao pai comum; calcule o derivado.', 'Imutabilidade: sempre objetos/arrays novos.'],
    q: { q: 'Dois componentes irmãos precisam do mesmo filtro. O que fazer?', o: ['Duplicar o estado nos dois', 'Elevar o estado para o pai e passar por props', 'Usar variável global'], a: 1, e: 'Uma única fonte de verdade no ancestral comum.' },
    links: [['React — Escolhendo a estrutura do estado', 'https://react.dev/learn/choosing-the-state-structure'], ['React — useReducer', 'https://react.dev/reference/react/useReducer'], ['React — Compartilhando estado', 'https://react.dev/learn/sharing-state-between-components']]
  },
  /* 3 — Custom hooks */
  {
    d: `Um **custom hook** é uma função que começa com \`use\` e usa outros hooks — a forma de **reutilizar lógica com estado** entre componentes (não JSX).

Exemplos: \`useAchados()\` (busca e mantém a lista), \`useEventos(url)\` (assina um stream e devolve o último evento), \`useIntervalo(fn, ms)\`, \`useLocalStorage(chave, inicial)\`.

Regras dos hooks: só chame hooks no **topo** do componente/hook (nunca dentro de if, loop ou callback) e só em componentes ou outros hooks. O plugin do ESLint (\`react-hooks\`) verifica isso.

Um bom hook tem **uma responsabilidade**, uma interface pequena (o que retorna) e esconde detalhes (fetch, timers, cleanup).`,
    why: `É o extra do mês: extrair 3 hooks do painel. Lógica como "conectar no stream de eventos do devdiag e reconectar se cair" não deveria morar dentro de um componente de tabela — num hook ela é testável e reutilizável.`,
    viz: { type: 'tabs', title: 'Lógica misturada × hook', tabs: [
      { label: 'Misturado', lang: 'ts', code: `function Tabela() {
  const [dados, setDados] = useState<Achado[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  useEffect(() => { /* 25 linhas de fetch, retry, cancelamento... */ }, []);
  return <table>{/* ... */}</table>;
}`, note: 'O componente sabe demais.' },
      { label: 'Com hook', lang: 'ts', code: `function Tabela() {
  const { dados, erro, carregando, recarregar } = useAchados();
  if (carregando) return <Spinner />;
  if (erro) return <Erro msg={erro} onTentar={recarregar} />;
  return <table>{/* ... */}</table>;
}`, note: 'O componente só decide o que mostrar.' }
    ] },
    ex: [
      { t: 'useAchados', lang: 'ts', code: `export function useAchados() {
  const [dados, setDados] = useState<Achado[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    setCarregando(true);
    buscarAchados(ctrl.signal)
      .then((d) => { setDados(d); setErro(null); })
      .catch((e) => { if (!ctrl.signal.aborted) setErro(String(e)); })
      .finally(() => { if (!ctrl.signal.aborted) setCarregando(false); });
    return () => ctrl.abort();             // cancela se desmontar ou recarregar
  }, [versao]);

  return { dados, erro, carregando, recarregar: () => setVersao((v) => v + 1) };
}` }
    ],
    key: ['Custom hook = função `use*` que reutiliza lógica com estado.', 'Hooks só no topo; nunca em if/loop.', 'Uma responsabilidade, interface pequena.', 'Componentes ficam só com a apresentação.'],
    q: { q: 'Onde é proibido chamar um hook?', o: ['No topo do componente', 'Dentro de um if ou loop', 'Dentro de outro custom hook'], a: 1, e: 'O React depende da ordem das chamadas de hooks ser a mesma em todo render.' },
    links: [['React — Reutilizando lógica com custom hooks', 'https://react.dev/learn/reusing-logic-with-custom-hooks'], ['React — Regras dos hooks', 'https://react.dev/reference/rules/rules-of-hooks']]
  },
  /* 4 — Buscar dados */
  {
    d: `Buscar dados tem três estados obrigatórios — **carregando**, **erro** e **sucesso** — e alguns cuidados:

- **Cancelamento** — se o componente desmontar ou os parâmetros mudarem, cancele a requisição antiga (\`AbortController\`), senão uma resposta velha pode sobrescrever a nova (*race condition*).
- **useEffect com dependências** certas: busque de novo quando o filtro mudar.
- **Erros de verdade**: \`fetch\` só rejeita em falha de rede; status 404/500 precisam de \`if (!r.ok)\`.
- **Estados vazios** — "nenhum dispositivo encontrado" é diferente de "carregando".

Em apps maiores, bibliotecas como **TanStack Query** cuidam de cache, deduplicação, retry e revalidação — vale conhecer, mas entenda primeiro o mecanismo manual.`,
    why: `O painel conversa com o devdiag pela rede da bancada, que às vezes cai. Mostrar "tentando reconectar…" em vez de uma tela em branco, e nunca exibir o resultado do dispositivo anterior por engano, é o que torna a ferramenta confiável para o técnico.`,
    viz: { type: 'sequence', title: 'Race condition evitada com AbortController', actors: ['Painel', 'API'], steps: [
      { from: 0, to: 1, label: 'GET /dispositivos/BAT0', note: 'Usuário seleciona BAT0.' },
      { from: 0, to: 0, label: 'usuário troca para 1-2 → abort(BAT0)', note: 'Cleanup do useEffect cancela a requisição antiga.' },
      { from: 0, to: 1, label: 'GET /dispositivos/1-2' },
      { from: 1, to: 0, label: 'resposta 1-2', kind: 'res' },
      { from: 1, to: 0, label: 'resposta BAT0 (atrasada)', kind: 'err', note: 'Ignorada: foi abortada. Sem cancelamento, mostraria BAT0 na tela de 1-2!' }
    ] },
    ex: [
      { t: 'Detalhe de dispositivo com cancelamento', lang: 'ts', code: `function DetalheDispositivo({ id }: { id: string }) {
  const [estado, setEstado] = useState<Estado>({ tipo: "carregando" });

  useEffect(() => {
    const ctrl = new AbortController();
    setEstado({ tipo: "carregando" });
    fetch(\`/api/dispositivos/\${id}\`, { signal: ctrl.signal })
      .then((r) => { if (!r.ok) throw new Error(\`HTTP \${r.status}\`); return r.json(); })
      .then((d) => setEstado({ tipo: "pronto", dispositivo: Dispositivo.parse(d) }))
      .catch((e) => { if (e.name !== "AbortError") setEstado({ tipo: "erro", msg: String(e) }); });
    return () => ctrl.abort();
  }, [id]);                                   // busca de novo quando o id muda

  switch (estado.tipo) {
    case "carregando": return <Spinner />;
    case "erro": return <Erro msg={estado.msg} />;
    case "pronto": return <Ficha d={estado.dispositivo} />;
  }
}` }
    ],
    key: ['Sempre três estados: carregando, erro, pronto (e vazio).', 'AbortController no cleanup evita race conditions.', '`fetch` não rejeita em 4xx/5xx: cheque `r.ok`.', 'TanStack Query para cache/retry em apps maiores.'],
    q: { q: 'Por que cancelar o fetch no cleanup do useEffect?', o: ['Para economizar CSS', 'Para uma resposta antiga não sobrescrever a nova quando os parâmetros mudam', 'Porque é obrigatório'], a: 1, e: 'Respostas podem chegar fora de ordem.' },
    links: [['React — Buscando dados com efeitos', 'https://react.dev/learn/synchronizing-with-effects#fetching-data'], ['MDN — AbortController', 'https://developer.mozilla.org/pt-BR/docs/Web/API/AbortController'], ['TanStack Query', 'https://tanstack.com/query/latest']]
  },
  /* 5 — Tempo real */
  {
    d: `Três formas de manter a tela atualizada:

- **Polling** — busca a cada N segundos (\`setInterval\` + fetch). Simples e robusto, mas com atraso e requisições desperdiçadas.
- **Server-Sent Events (SSE)** — o servidor mantém uma resposta HTTP aberta e empurra eventos (\`EventSource\` no navegador). **Unidirecional** (servidor → cliente), reconecta sozinho, passa por proxies HTTP. Ótimo para notificações.
- **WebSocket** — canal **bidirecional** persistente. Mais flexível, mas você cuida de reconexão, heartbeats e protocolo.

E o gRPC? Navegadores não falam gRPC puro (HTTP/2 com trailers); usa-se **gRPC-Web** (via proxy como Envoy) ou um gateway que converte o server-streaming em SSE/WebSocket.`,
    why: `O stream de eventos do devdiag (fase 07) chega ao painel por um desses caminhos. Para "dispositivo conectou/desconectou", SSE é o mais simples e encaixa perfeitamente com o server-streaming do gRPC no backend.`,
    viz: { type: 'tabs', title: 'Polling × SSE × WebSocket', tabs: [
      { label: 'Polling', html: '<div class="dg"><div class="box">GET a cada 5s</div><span class="arr">→</span><div class="box a">às vezes nada mudou</div></div>', lang: 'ts', code: `useEffect(() => {
  const t = setInterval(recarregar, 5000);
  return () => clearInterval(t);
}, []);`, note: 'Atraso de até 5 s; simples e compatível com tudo.' },
      { label: 'SSE', html: '<div class="dg"><div class="box">servidor</div><span class="arr">→ evento → evento → evento →</span><div class="box g">EventSource</div></div>', lang: 'ts', code: `useEffect(() => {
  const es = new EventSource("/api/eventos");
  es.onmessage = (e) => dispatch(JSON.parse(e.data));
  es.onerror = () => setConexao("reconectando");   // reconecta sozinho
  return () => es.close();
}, []);`, note: 'Unidirecional, sobre HTTP comum, reconexão automática.' },
      { label: 'WebSocket', html: '<div class="dg"><div class="box">cliente</div><span class="arr">⇄</span><div class="box v">servidor</div></div>', lang: 'ts', code: `const ws = new WebSocket("wss://bancada/ws");
ws.onmessage = (e) => dispatch(JSON.parse(e.data));
ws.send(JSON.stringify({ tipo: "iniciar_teste", id: "1-3" }));`, note: 'Bidirecional; reconexão e heartbeat por sua conta.' }
    ] },
    ex: [
      { t: 'Hook de eventos com status de conexão', lang: 'ts', code: `export function useEventos<T>(url: string, onEvento: (ev: T) => void) {
  const [status, setStatus] = useState<"conectando" | "online" | "reconectando">("conectando");
  const cb = useRef(onEvento);
  cb.current = onEvento;                       // sempre o callback mais recente

  useEffect(() => {
    const es = new EventSource(url);
    es.onopen = () => setStatus("online");
    es.onerror = () => setStatus("reconectando");
    es.onmessage = (e) => cb.current(JSON.parse(e.data) as T);
    return () => es.close();
  }, [url]);

  return status;
}` }
    ],
    key: ['Polling: simples, com atraso.', 'SSE: servidor → cliente, reconecta sozinho, ideal para notificações.', 'WebSocket: bidirecional, mais trabalho.', 'gRPC no navegador: gRPC-Web ou gateway para SSE/WS.'],
    q: { q: 'Para mostrar eventos "dispositivo conectado" vindos do servidor, a opção mais simples é…', o: ['WebSocket', 'Server-Sent Events', 'Polling a cada 100 ms'], a: 1, e: 'É unidirecional e já reconecta sozinho.' },
    links: [['MDN — Server-sent events', 'https://developer.mozilla.org/pt-BR/docs/Web/API/Server-sent_events'], ['MDN — WebSocket API', 'https://developer.mozilla.org/pt-BR/docs/Web/API/WebSockets_API'], ['gRPC-Web', 'https://github.com/grpc/grpc-web']]
  },
  /* 6 — Formulários */
  {
    d: `Em React, um **input controlado** tem seu valor no estado: \`value={nome}\` + \`onChange={e => setNome(e.target.value)}\`. O estado é a fonte da verdade; a tela só reflete.

Validação:
- **Na digitação** para feedback imediato (ex.: "limite deve ser entre 0 e 100"), sem ser agressivo antes do usuário terminar (valide no \`onBlur\` ou após a primeira tentativa de envio).
- **No envio** (\`onSubmit\` com \`e.preventDefault()\`), sempre — e o **backend valida de novo** (fase 08: entrada não confiável).
- Reaproveite o **schema zod** para validar o formulário e a API.

Acessibilidade: \`<label htmlFor>\` ligado ao input, mensagens de erro associadas (\`aria-describedby\`), botão de envio desabilitado com motivo visível.

Para formulários grandes, **react-hook-form** reduz re-renders e boilerplate.`,
    why: `O painel terá a configuração de limites do diagnóstico (saúde mínima, temperatura máxima). Um valor inválido ali reprovaria baterias boas em massa — validação clara no formulário, e de novo no backend, evita esse desastre.`,
    viz: { type: 'react' },
    ex: [
      { t: 'Formulário de limites validado com zod', lang: 'ts', code: `const Limites = z.object({
  saudeMin: z.coerce.number().int().min(0).max(100),
  tempMax: z.coerce.number().min(30).max(120),
});

function FormLimites({ onSalvar }: { onSalvar: (l: z.infer<typeof Limites>) => void }) {
  const [valores, setValores] = useState({ saudeMin: "80", tempMax: "85" });
  const [erros, setErros] = useState<Record<string, string>>({});

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const r = Limites.safeParse(valores);
    if (!r.success) { setErros(Object.fromEntries(r.error.issues.map((i) => [i.path[0], i.message]))); return; }
    setErros({});
    onSalvar(r.data);
  }

  return (
    <form onSubmit={enviar}>
      <label htmlFor="saude">Saúde mínima (%)</label>
      <input id="saude" value={valores.saudeMin} aria-describedby="saude-erro"
             onChange={(e) => setValores({ ...valores, saudeMin: e.target.value })} />
      {erros.saudeMin && <p id="saude-erro" role="alert">{erros.saudeMin}</p>}
      <button type="submit">Salvar</button>
    </form>
  );
}` }
    ],
    key: ['Input controlado: `value` + `onChange`; estado é a verdade.', 'Valide no envio (e com cuidado na digitação); o backend valida de novo.', 'Reaproveite o schema zod.', 'label + aria-describedby + role="alert" para acessibilidade.'],
    q: { q: 'Se o frontend já valida o formulário, o backend precisa validar?', o: ['Não', 'Sim: requisições podem vir de qualquer lugar, não só do formulário', 'Só em produção'], a: 1, e: 'Validação no cliente é UX; no servidor é segurança.' },
    links: [['React — Inputs controlados', 'https://react.dev/reference/react-dom/components/input#controlling-an-input-with-a-state-variable'], ['react-hook-form', 'https://react-hook-form.com/']]
  },
  /* 7 — Roteamento e pastas */
  {
    d: `**Roteamento** mapeia URLs para telas: \`/\` (visão geral), \`/dispositivos/:id\` (detalhe), \`/config\`. Com **React Router** (ou TanStack Router), a URL vira estado compartilhável: dá para mandar o link de um dispositivo específico, e o botão voltar funciona.

- Parâmetros: \`/dispositivos/:id\` → \`useParams()\`.
- Query string para filtros: \`?severidade=falha\` → \`useSearchParams()\`.
- Rotas aninhadas com layout comum (barra lateral + conteúdo).
- *Lazy loading* de rotas pesadas (\`React.lazy\`).

**Organização de pastas** — prefira agrupar **por funcionalidade** (\`features/dispositivos/\`, \`features/config/\`) em vez de por tipo (\`components/\`, \`hooks/\`, \`services/\` gigantes). Cada feature tem seus componentes, hooks, tipos e chamadas de API juntos: alta coesão, como na fase 10.`,
    why: `"Me manda o link da bateria que reprovou" só funciona se a URL identificar a tela. E organizar o painel por funcionalidade espelha a arquitetura do devdiag: cada tipo de diagnóstico tem seu canto.`,
    viz: { type: 'tree', title: 'Estrutura do painel por funcionalidade', root: { name: 'painel/src', open: true, children: [
      { name: 'main.tsx', content: 'createRoot(document.getElementById("root")!).render(<RouterProvider router={router} />);' },
      { name: 'router.tsx', content: 'export const router = createBrowserRouter([\n  { path: "/", element: <Layout />, children: [\n    { index: true, element: <VisaoGeral /> },\n    { path: "dispositivos/:id", element: <DetalheDispositivo /> },\n    { path: "config", element: <Config /> },\n  ]},\n]);' },
      { name: 'features', open: true, children: [
        { name: 'dispositivos', open: true, children: [{ name: 'DetalheDispositivo.tsx', content: 'const { id } = useParams();\nconst estado = useDispositivo(id!);' }, { name: 'useDispositivo.ts', content: 'export function useDispositivo(id: string) { … }' }, { name: 'api.ts', content: 'export const buscarDispositivo = (id: string) => fetch(`/api/dispositivos/${id}`)…' }, { name: 'tipos.ts', content: 'export const Dispositivo = z.object({ … });' }] },
        { name: 'eventos', children: [{ name: 'useEventos.ts', content: 'export function useEventos<T>(url: string, cb: (e: T) => void) { … }' }] },
        { name: 'config', children: [{ name: 'FormLimites.tsx', content: '// formulário da lição anterior' }] }
      ] },
      { name: 'ui', children: [{ name: 'Card.tsx', content: '// componentes visuais genéricos, sem regra de negócio' }, { name: 'Spinner.tsx', content: '' }] }
    ] } },
    ex: [
      { t: 'Filtro na URL', lang: 'ts', code: `function ListaDispositivos() {
  const [params, setParams] = useSearchParams();
  const severidade = params.get("severidade") ?? "todas";
  const { dados } = useAchados();
  const visiveis = severidade === "todas" ? dados : dados.filter((a) => a.severidade.toLowerCase() === severidade);

  return (
    <>
      <select value={severidade} onChange={(e) => setParams({ severidade: e.target.value })}>
        <option value="todas">Todas</option><option value="falha">Falhas</option>
      </select>
      {visiveis.map((a) => <Link key={a.dispositivo} to={\`/dispositivos/\${a.dispositivo}\`}>{a.dispositivo}</Link>)}
    </>
  );
}` }
    ],
    key: ['URL = estado compartilhável (links, voltar).', '`useParams` para `:id`, `useSearchParams` para filtros.', 'Layouts aninhados e lazy loading.', 'Pastas por funcionalidade = alta coesão.'],
    q: { q: 'Onde guardar o filtro "só falhas" para que o link compartilhado mantenha o filtro?', o: ['Num useState local', 'Na query string da URL', 'No localStorage'], a: 1, e: 'Estado na URL viaja com o link.' },
    links: [['React Router', 'https://reactrouter.com/'], ['React — Code splitting com lazy', 'https://react.dev/reference/react/lazy']]
  },
  /* 8 — Acessibilidade */
  {
    d: `Acessibilidade (a11y) é fazer a interface funcionar para todos — teclado, leitor de tela, baixa visão, daltonismo — e, de quebra, melhora para todo mundo.

Básico que resolve a maioria:
- **HTML semântico**: \`<button>\` para ações (não \`<div onClick>\`), \`<a>\` para navegação, \`<label>\` em inputs, títulos em ordem (\`h1\` → \`h2\`).
- **Teclado**: tudo alcançável com Tab, foco visível, Esc fecha modais, foco vai para o modal ao abrir e volta ao sair.
- **Texto alternativo**: \`alt\` em imagens com significado; \`alt=""\` nas decorativas; \`aria-label\` em botões só com ícone.
- **Não dependa só de cor**: "falha" em vermelho **e** com ícone/texto. Contraste mínimo de 4.5:1 para texto.
- **Mudanças dinâmicas**: \`aria-live="polite"\` para anunciar "3 dispositivos reprovados".

Teste: navegue só pelo teclado; rode o Lighthouse/axe; experimente um leitor de tela (Orca no Linux, NVDA no Windows).`,
    why: `Telas de bancada são usadas por pessoas diferentes, às vezes com luvas, à distância ou sob luz forte. Aprovado/reprovado só em verde/vermelho falha para ~8% dos homens (daltonismo) — ícone + texto resolve. Este próprio app usa \`aria-live\` nos avisos.`,
    viz: { type: 'tabs', title: 'Inacessível × acessível', tabs: [
      { label: 'Ruim', lang: 'ts', code: `<div className="btn" onClick={reprovar}>✕</div>
<span style={{ color: "red" }}>●</span>
<img src="bateria.png" />`, note: 'Div não recebe foco nem Enter; ícone sem nome; só cor; imagem sem alt.' },
      { label: 'Bom', lang: 'ts', code: `<button type="button" onClick={reprovar} aria-label="Reprovar dispositivo 1-3">✕</button>
<span className="status falha"><IconeX aria-hidden /> Reprovado</span>
<img src="bateria.png" alt="Bateria BAT0 com 79% de saúde" />
<p aria-live="polite">{reprovados} dispositivos reprovados</p>`, note: 'Botão real com nome acessível; status com ícone e texto; alt descritivo; anúncio dinâmico.' }
    ] },
    ex: [
      { t: 'Checklist rápido', lang: 'text', code: `[ ] Consigo usar tudo só com Tab/Shift+Tab/Enter/Espaço/Esc?
[ ] O foco é sempre visível?
[ ] Toda imagem tem alt (ou alt="" se decorativa)?
[ ] Botões só com ícone têm aria-label?
[ ] Informação nunca depende só de cor?
[ ] Contraste de texto ≥ 4.5:1?
[ ] Mudanças importantes são anunciadas (aria-live)?` }
    ],
    key: ['HTML semântico primeiro: button, a, label, títulos.', 'Teclado e foco visível em tudo.', 'alt, aria-label; nunca só cor; contraste ≥ 4.5:1.', '`aria-live` para atualizações dinâmicas.'],
    q: { q: 'Por que `<div onClick>` é pior que `<button>`?', o: ['É mais lento', 'Não recebe foco pelo teclado nem é anunciado como botão por leitores de tela', 'Não aceita CSS'], a: 1, e: 'O button já vem com foco, Enter/Espaço e papel semântico.' },
    links: [['MDN — Acessibilidade', 'https://developer.mozilla.org/pt-BR/docs/Web/Accessibility'], ['React — Acessibilidade', 'https://legacy.reactjs.org/docs/accessibility.html'], ['WCAG 2.2 (resumo)', 'https://www.w3.org/WAI/WCAG22/quickref/']]
  },
  /* 9 — Vite */
  {
    d: `**Vite** é a ferramenta de build padrão para React moderno:

- **Dev server** instantâneo com **HMR** (hot module replacement): salvou, a tela atualiza sem perder o estado.
- **Build de produção** otimizado (Rollup/Rolldown): minificação, divisão de código, hashes nos arquivos para cache.
- Criar projeto: \`npm create vite@latest painel -- --template react-ts\`.

**Variáveis de ambiente**: arquivos \`.env\`, \`.env.development\`, \`.env.production\`. Só variáveis com prefixo **\`VITE_\`** chegam ao código do navegador (\`import.meta.env.VITE_API\`). Atenção: **tudo que vai para o navegador é público** — nunca coloque segredos em \`VITE_*\`.

**Proxy de desenvolvimento**: \`server.proxy\` no \`vite.config.ts\` redireciona \`/api\` para o backend local, evitando problemas de CORS.`,
    why: `É o ambiente do painel do desafio do mês. O proxy do Vite permite desenvolver o painel apontando para o devdiag rodando no compose (fase 09), e o build final é só uma pasta de arquivos estáticos — que pode até ser servida pelo próprio devdiag.`,
    viz: { type: 'terminal', title: 'Do zero ao painel rodando', host: 'voce@lab', cmds: [
      { cmd: 'npm create vite@latest painel -- --template react-ts', out: 'Scaffolding project in /home/voce/painel...\nDone. Now run:\n  cd painel\n  npm install\n  npm run dev' },
      { cmd: 'cd painel && npm install && npm run dev', out: '  VITE v6.x  ready in 312 ms\n\n  ➜  Local:   http://localhost:5173/\n  ➜  press h + enter to show help' },
      { cmd: 'cat .env.development', out: 'VITE_API=/api\nVITE_TITULO=Bancada 07 (dev)' },
      { cmd: 'npm run build', out: 'vite v6.x building for production...\n✓ 142 modules transformed.\ndist/index.html                   0.46 kB\ndist/assets/index-B2fK9xQa.css    4.12 kB │ gzip:  1.40 kB\ndist/assets/index-Cq3nM8vT.js   148.73 kB │ gzip: 48.02 kB\n✓ built in 1.84s', note: 'dist/ = arquivos estáticos prontos' }
    ] },
    ex: [
      { t: 'vite.config.ts com proxy para o devdiag', lang: 'ts', code: `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": { target: "http://localhost:8080", changeOrigin: true },   // gateway do compose
    },
  },
});

// no código
const API = import.meta.env.VITE_API;   // "/api" em dev` }
    ],
    key: ['Vite: dev server com HMR + build otimizado.', 'Só `VITE_*` chega ao navegador — e é público.', '`server.proxy` evita CORS no desenvolvimento.', '`npm run build` gera arquivos estáticos em dist/.'],
    q: { q: 'Uma variável VITE_TOKEN no .env do frontend é segura para guardar segredo?', o: ['Sim', 'Não: ela é embutida no JavaScript enviado ao navegador', 'Só em produção'], a: 1, e: 'Tudo que o navegador recebe pode ser lido pelo usuário.' },
    links: [['Vite — Guia', 'https://vite.dev/guide/'], ['Vite — Variáveis de ambiente', 'https://vite.dev/guide/env-and-mode'], ['Vite — server.proxy', 'https://vite.dev/config/server-options#server-proxy']]
  }
];
