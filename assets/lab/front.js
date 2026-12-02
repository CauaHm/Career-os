/* Laboratório da fase 12 — exercícios práticos em JavaScript (rodam no navegador). */
(window.CareerLabData = window.CareerLabData || {})['front'] = [
  {
    id: 'fe-estado', t: 0, lang: 'js', file: 'estado.js', title: 'Tela a partir de uma união discriminada',
    desc: 'O estado da tela de detalhes é uma união discriminada pelo campo `tipo`:\n\n- `{ tipo: "carregando" }` → `"Carregando…"`\n- `{ tipo: "erro", msg }` → `"Erro: <msg>"`\n- `{ tipo: "pronto", dispositivo: { id, saude } }` → `"<id>: <saude>%"`\n\nQualquer outro `tipo` deve **lançar um erro** (é o equivalente ao `never` do TypeScript: não deixe passar estado desconhecido em silêncio).',
    starter: `function textoDaTela(estado) {
  // use switch (estado.tipo)
}`,
    solution: `function textoDaTela(estado) {
  switch (estado.tipo) {
    case 'carregando': return 'Carregando…';
    case 'erro': return 'Erro: ' + estado.msg;
    case 'pronto': return estado.dispositivo.id + ': ' + estado.dispositivo.saude + '%';
    default: throw new Error('estado desconhecido: ' + estado.tipo);
  }
}`,
    hint: 'Um `switch (estado.tipo)` com um `case` por variante e `default: throw new Error(...)`.',
    tests: [
      { n: 'carregando', c: `assertEq(textoDaTela({ tipo: 'carregando' }), 'Carregando…');` },
      { n: 'erro', c: `assertEq(textoDaTela({ tipo: 'erro', msg: 'HTTP 500' }), 'Erro: HTTP 500');` },
      { n: 'pronto', c: `assertEq(textoDaTela({ tipo: 'pronto', dispositivo: { id: 'BAT0', saude: 79 } }), 'BAT0: 79%');` },
      { n: 'estado desconhecido lança erro', c: `await assertThrows(() => textoDaTela({ tipo: 'outro' }));` }
    ]
  },
  {
    id: 'fe-reducer', t: 2, lang: 'js', file: 'reducer.js', title: 'Reducer imutável da bancada',
    desc: 'Implemente o reducer que recebe eventos do devdiag. O estado é um objeto `{ [id]: status }`.\n\n- `conectado` → status `"testando"`\n- `resultado` → `"aprovado"` ou `"reprovado"` conforme `ok`\n- `removido` → remove o id\n- ação desconhecida → devolve o **mesmo** estado\n\n**Nunca altere o objeto recebido**: devolva um novo (o React compara referências).',
    starter: `function reducer(estado, acao) {
  if (acao.tipo === 'conectado') {
    estado[acao.id] = 'testando';
  }
  return estado;
}`,
    solution: `function reducer(estado, acao) {
  switch (acao.tipo) {
    case 'conectado': return { ...estado, [acao.id]: 'testando' };
    case 'resultado': return { ...estado, [acao.id]: acao.ok ? 'aprovado' : 'reprovado' };
    case 'removido': {
      const { [acao.id]: _removido, ...resto } = estado;
      return resto;
    }
    default: return estado;
  }
}`,
    hint: 'Use spread: `{ ...estado, [acao.id]: \'testando\' }`. Para remover: `const { [acao.id]: _, ...resto } = estado; return resto;`.',
    tests: [
      { n: 'conectado e resultado', c: `let s = reducer({}, { tipo: 'conectado', id: '1-3' });
s = reducer(s, { tipo: 'resultado', id: '1-3', ok: false });
assertEq(s, { '1-3': 'reprovado' });` },
      { n: 'removido', c: `assertEq(reducer({ a: 'aprovado', b: 'testando' }, { tipo: 'removido', id: 'a' }), { b: 'testando' });` },
      { n: 'não altera o estado anterior', c: `const antes = Object.freeze({ a: 'testando' });
const depois = reducer(antes, { tipo: 'resultado', id: 'a', ok: true });
assert(antes !== depois, 'precisa devolver um objeto novo');
assertEq(antes, { a: 'testando' });` },
      { n: 'ação desconhecida devolve o mesmo objeto', c: `const s = { a: 'aprovado' };
assert(reducer(s, { tipo: 'outro' }) === s, 'deveria devolver a mesma referência');` }
    ]
  },
  {
    id: 'fe-fetch', t: 4, lang: 'js', file: 'buscar.js', title: 'Buscar dados com erro e validação',
    desc: 'Implemente `buscarDispositivo(fetchFn, id)`, que recebe a função de fetch por parâmetro (assim dá para testar sem rede) e devolve um **estado**:\n\n- resposta com `ok === false` → `{ tipo: "erro", msg: "HTTP <status>" }`\n- JSON sem `id` (string) ou sem `saude` (número) → `{ tipo: "erro", msg: "resposta inválida" }`\n- exceção de rede → `{ tipo: "erro", msg: "sem conexão" }`\n- sucesso → `{ tipo: "pronto", dispositivo }`\n\nA URL é `/api/dispositivos/<id>`.',
    starter: `async function buscarDispositivo(fetchFn, id) {
  const r = await fetchFn('/api/dispositivos/' + id);
  return { tipo: 'pronto', dispositivo: await r.json() };
}`,
    solution: `async function buscarDispositivo(fetchFn, id) {
  let r;
  try {
    r = await fetchFn('/api/dispositivos/' + id);
  } catch (e) {
    return { tipo: 'erro', msg: 'sem conexão' };
  }
  if (!r.ok) return { tipo: 'erro', msg: 'HTTP ' + r.status };
  const d = await r.json();
  if (!d || typeof d.id !== 'string' || typeof d.saude !== 'number') return { tipo: 'erro', msg: 'resposta inválida' };
  return { tipo: 'pronto', dispositivo: d };
}`,
    hint: 'Envolva só o `fetchFn` em try/catch; depois cheque `r.ok`; por fim valide os tipos com `typeof` antes de devolver `pronto`.',
    tests: [
      { n: 'sucesso', c: `const f = async (url) => ({ ok: true, status: 200, json: async () => ({ id: 'BAT0', saude: 79, url }) });
const r = await buscarDispositivo(f, 'BAT0');
assertEq(r.tipo, 'pronto');
assertEq(r.dispositivo.url, '/api/dispositivos/BAT0');` },
      { n: 'HTTP 500 não é sucesso', c: `const f = async () => ({ ok: false, status: 500, json: async () => ({}) });
assertEq(await buscarDispositivo(f, 'X'), { tipo: 'erro', msg: 'HTTP 500' });` },
      { n: 'valida o formato', c: `const f = async () => ({ ok: true, status: 200, json: async () => ({ id: 'BAT0', saude: '79' }) });
assertEq(await buscarDispositivo(f, 'BAT0'), { tipo: 'erro', msg: 'resposta inválida' });` },
      { n: 'falha de rede', c: `const f = async () => { throw new TypeError('Failed to fetch'); };
assertEq(await buscarDispositivo(f, 'BAT0'), { tipo: 'erro', msg: 'sem conexão' });` }
    ]
  },
  {
    id: 'fe-form', t: 6, lang: 'js', file: 'validacao.js', title: 'Validar o formulário de limites',
    desc: 'Valide os campos do formulário (eles chegam como **texto**, como nos inputs):\n\n- `saudeMin`: inteiro de 0 a 100 → senão `"Use um número inteiro de 0 a 100"`\n- `tempMax`: número de 30 a 120 → senão `"Use um valor entre 30 e 120 °C"`\n\nDevolva `{ ok: true, valores: { saudeMin, tempMax } }` (já como números) ou `{ ok: false, erros: { campo: mensagem } }` com **todos** os erros de uma vez.',
    starter: `function validarLimites(form) {
  return { ok: true, valores: form };
}`,
    solution: `function validarLimites(form) {
  const erros = {};
  const s = Number(form.saudeMin);
  const t = Number(form.tempMax);
  if (String(form.saudeMin).trim() === '' || !Number.isInteger(s) || s < 0 || s > 100) erros.saudeMin = 'Use um número inteiro de 0 a 100';
  if (String(form.tempMax).trim() === '' || !Number.isFinite(t) || t < 30 || t > 120) erros.tempMax = 'Use um valor entre 30 e 120 °C';
  if (Object.keys(erros).length) return { ok: false, erros };
  return { ok: true, valores: { saudeMin: s, tempMax: t } };
}`,
    hint: 'Converta com `Number(...)`; cuidado: `Number("")` é `0`. Junte os erros num objeto e só devolva `ok: true` se ele estiver vazio.',
    tests: [
      { n: 'valores válidos viram números', c: `assertEq(validarLimites({ saudeMin: '80', tempMax: '85.5' }), { ok: true, valores: { saudeMin: 80, tempMax: 85.5 } });` },
      { n: 'saúde fora da faixa ou decimal', c: `assertEq(validarLimites({ saudeMin: '150', tempMax: '80' }).erros, { saudeMin: 'Use um número inteiro de 0 a 100' });
assertEq(validarLimites({ saudeMin: '79.5', tempMax: '80' }).ok, false);` },
      { n: 'campo vazio não vira zero', c: `assertEq(validarLimites({ saudeMin: '', tempMax: '80' }).ok, false);` },
      { n: 'todos os erros de uma vez', c: `const r = validarLimites({ saudeMin: 'abc', tempMax: '10' });
assertEq(Object.keys(r.erros).sort(), ['saudeMin', 'tempMax']);` }
    ]
  }
];
