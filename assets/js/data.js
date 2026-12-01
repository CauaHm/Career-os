/* Career OS — conteúdo do plano (roadmap, rotinas, skills, inglês, conquistas) e ícones. */
(function () {
  'use strict';

  const months = [
    { month: "Dezembro 2026", phase: "01", title: "Lógica de programação", focus: "Pensar como programador", desc: "Construir a base de raciocínio e resolver problemas pequenos.", tasks: ["O que é programação e algoritmo", "Variáveis e tipos de dados", "Operadores matemáticos e comparação", "Condicionais if / else", "Entrada e saída", "Laços for e while", "Funções: parâmetros e retorno", "Exercícios: par/ímpar, média e maior número", "Calculadora de terminal com menu"], challenge: "Criar uma calculadora de terminal com menu, operações, validação de entrada e opção para continuar.", extra: "Desenhar um fluxograma de um programa simples antes de codificá-lo. Explicar a lógica em voz alta.", skill: "Programação" },
    { month: "Janeiro 2027", phase: "02", title: "Rust — fundamentos", focus: "Escrever pequenos programas", desc: "Conhecer a estrutura de Rust e aplicar lógica na linguagem da equipe.", tasks: ["Instalar Rust e usar cargo", "fn main e println!", "let, mut e shadowing", "Tipos numéricos, bool e char", "String e &str — introdução", "Condicionais e match", "Loops: loop, while, for", "Funções e retorno", "Arrays, tuplas e Vec", "Introdução a structs", "Git: status, add, commit, log, push e pull"], challenge: "Criar um gerenciador de estoque no terminal: adicionar, listar, consultar e atualizar produtos em memória.", extra: "Versionar o projeto no Git, criar uma branch, fazer commits pequenos e escrever um README.", skill: "Rust" },
    { month: "Fevereiro 2027", phase: "03", title: "Rust — autonomia e debugging", focus: "Entender erros e organizar código", desc: "Aprender conceitos essenciais de Rust e investigar problemas sem copiar soluções.", tasks: ["Ownership: regras fundamentais", "Borrowing e referências", "String vs &str na prática", "Option e Result", "match e tratamento de erros", "Structs, enums e métodos", "Collections: Vec e HashMap", "Módulos e organização de arquivos", "Debugging: ler erros e reproduzir falhas", "Testes unitários básicos", "Git: branches e resolução simples de conflitos"], challenge: "Evoluir o estoque: separar módulos, validar entradas, tratar erros e escrever testes para operações principais.", extra: "Encontrar um erro intencional no código, descrever hipótese, evidência, causa e correção antes de alterar.", skill: "Rust" },
    { month: "Março 2027", phase: "04", title: "Onboarding profissional", focus: "Entender o sistema e o fluxo da equipe", desc: "Priorizar o trabalho, aprender arquitetura e desenvolver autonomia gradualmente.", tasks: ["Entender a arquitetura geral da aplicação", "Mapear estrutura do repositório", "Executar e compilar o projeto", "Entender o fluxo de testes", "Conhecer convenções de branch e commits", "Ler código de uma funcionalidade existente", "Acompanhar revisão de código", "Entender como tarefas e bugs são descritos", "Documentar setup local e dúvidas"], challenge: "Conseguir explicar o caminho de uma funcionalidade: de onde começa, quais componentes utiliza e como é validada.", extra: "Manter um caderno de trabalho: 3 conceitos aprendidos, 1 dúvida e 1 observação por semana.", skill: "Engenharia" },
    { month: "Abril 2027", phase: "05", title: "SQL e SQLite", focus: "Persistência de dados", desc: "Entender bancos, consultas e como aplicações armazenam dados.", tasks: ["Banco, tabela, registro e coluna", "Tipos de dados e primary key", "SELECT e WHERE", "INSERT, UPDATE e DELETE", "ORDER BY, LIMIT e COUNT", "GROUP BY", "JOIN e relacionamentos", "Foreign keys e integridade", "Índices — conceito", "Transações — conceito", "Conectar Rust a SQLite"], challenge: "Persistir o sistema de estoque em SQLite, garantindo que os dados permaneçam após fechar e reabrir o programa.", extra: "Criar 10 consultas SQL úteis para analisar o estoque e explicar o resultado de cada uma.", skill: "Banco de dados" },
    { month: "Maio 2027", phase: "06", title: "APIs e gRPC", focus: "Comunicação entre componentes", desc: "Construir a base de comunicação cliente-servidor e entender gRPC.", tasks: ["Cliente e servidor", "API: conceito e finalidade", "HTTP e métodos", "Request e response", "JSON e serialização", "Status codes", "RPC e gRPC: conceito", "Protocol Buffers e .proto", "Serviços e métodos", "Tratamento de falhas na comunicação"], challenge: "Desenhar e explicar uma comunicação entre dois componentes, incluindo request, resposta, erros e dados envolvidos.", extra: "Criar um pequeno glossário ilustrado: API, endpoint, RPC, protobuf, client, server e status code.", skill: "APIs" },
    { month: "Junho 2027", phase: "07", title: "JavaScript, TypeScript e React", focus: "Interfaces e frontend", desc: "Consolidar JavaScript e aprender componentes de interface.", tasks: ["JavaScript: variáveis, funções e tipos", "Arrays e objetos", "Métodos e manipulação de dados", "Promises e async/await", "TypeScript: tipos e interfaces", "Props e componentes React", "State e useState", "Eventos e formulários", "useEffect — conceito e prática", "Listas e renderização condicional", "Consumo de API — introdução"], challenge: "Criar uma interface de estoque: listar, buscar, cadastrar, editar e remover produtos usando dados de exemplo.", extra: "Refatorar a interface em componentes reutilizáveis e explicar a responsabilidade de cada componente.", skill: "Frontend" },
    { month: "Julho 2027", phase: "08", title: "Testes e qualidade", focus: "Validar comportamento e investigar bugs", desc: "Desenvolver mentalidade de qualidade e confiabilidade.", tasks: ["Por que testar?", "Testes unitários", "Testes de integração", "Testes funcionais e regressão", "Assertions", "Casos positivos e negativos", "Mocks: conceito", "Reproduzir e isolar bugs", "Escrever casos de teste", "Testes Rust", "Relatório de bug claro"], challenge: "Criar uma suíte de testes para o projeto: cenários normais, entradas inválidas, dados duplicados e falhas de persistência.", extra: "Escrever um bug report completo com passos, esperado, obtido, evidências e hipótese.", skill: "Qualidade" },
    { month: "Agosto 2027", phase: "09", title: "Linux e sistemas", focus: "Entender o sistema operacional", desc: "Aprofundar terminal, processos, logs e relação entre software e hardware.", tasks: ["Kernel e user space — conceito", "Processos e threads — conceito", "Memória e sistema de arquivos", "Permissões e usuários", "Logs: dmesg e journalctl", "Processos: ps e top", "lspci e lsusb", "lsblk e lscpu", "BIOS/UEFI e boot — conceitos", "Drivers e dispositivos — conceito", "Introdução a sysfs e udev"], challenge: "Criar um pequeno utilitário que coleta informações do sistema Linux e apresenta um relatório legível.", extra: "Escolher um dispositivo e investigar como o Linux o identifica. Registrar comandos, evidências e conclusão.", skill: "Linux" },
    { month: "Setembro 2027", phase: "10", title: "Arquitetura e organização", focus: "Código sustentável", desc: "Compreender responsabilidades, modularização e escolhas de design.", tasks: ["Responsabilidades e separação de preocupações", "Módulos e camadas", "Coesão e acoplamento", "Clean Code — princípios úteis", "SOLID — visão geral", "Traits e generics em Rust", "Lifetimes — introdução contextual", "Design patterns: problema e solução", "Organizar projeto por domínio/responsabilidade", "Refatorar sem mudar comportamento"], challenge: "Refatorar seu projeto para melhorar organização, legibilidade e testabilidade, mantendo todos os testes funcionando.", extra: "Comparar antes e depois: justificar 3 decisões de refatoração e o problema que cada uma resolve.", skill: "Arquitetura" },
    { month: "Outubro 2027", phase: "11", title: "Ambientes e Docker", focus: "Executar software de forma reproduzível", desc: "Entender ambientes, dependências e fundamentos de containers.", tasks: ["Desenvolvimento vs produção", "Dependências e configuração", "Variáveis de ambiente", "Portas e processos", "Containers: conceito", "Imagens e containers", "Volumes", "Dockerfile — básico", "Executar projeto em ambiente isolado", "README de setup reproduzível"], challenge: "Documentar e preparar uma forma reproduzível de executar seu projeto em um ambiente limpo.", extra: "Explicar em suas palavras a diferença entre máquina virtual e container.", skill: "Infraestrutura" },
    { month: "Novembro 2027", phase: "12", title: "Redes e segurança", focus: "Fundamentos essenciais", desc: "Conhecer como sistemas se comunicam e proteger aplicações.", tasks: ["IP e endereçamento — conceito", "DNS", "Portas e localhost", "TCP vs UDP", "HTTP vs HTTPS", "Cliente-servidor", "Autenticação e autorização", "Hashing vs criptografia", "Validação de entradas", "SQL Injection — conceito", "Princípio do menor privilégio"], challenge: "Mapear o caminho de uma requisição de um cliente até um serviço, identificando possíveis pontos de falha e riscos.", extra: "Revisar seu projeto: identificar 3 riscos e propor melhorias sem implementar mudanças inseguras.", skill: "Redes e segurança" },
    { month: "Dezembro 2027", phase: "13", title: "Consolidação e direção", focus: "Revisar, refletir e escolher próximo foco", desc: "Consolidar fundamentos e escolher uma área de aprofundamento baseada na experiência.", tasks: ["Revisar lógica e Rust", "Revisar Linux e sistemas", "Revisar SQL e APIs", "Revisar React e TypeScript", "Revisar Git e testes", "Revisar arquitetura", "Revisar fundamentos de redes", "Avaliar projetos e entregas do ano", "Identificar assuntos mais interessantes", "Escolher 1 foco para 2028", "Definir próximo projeto de portfólio"], challenge: "Criar uma apresentação ou README do projeto final: problema, arquitetura, tecnologias, testes, decisões e aprendizados.", extra: "Escrever uma retrospectiva: 5 conquistas, 3 dificuldades, 3 skills que quer aprofundar e uma meta para 2028.", skill: "Carreira" }
  ];

  /* Índice = dia da semana (0 = domingo). */
  const dayPlans = [
    { topic: "Lógica: quebrar problemas", instruction: "Estude um conceito e pratique sem copiar. A sessão de hoje deve ser pequena e concluída.", tasks: ["Estudar 1 conceito por 10 minutos", "Fazer 1 exercício prático", "Explicar a solução com suas palavras"], challenge: "Resolver um problema simples e escrever o passo a passo antes de codificar.", extra: "Pesquisar uma palavra técnica em inglês e criar uma frase com ela." },
    { topic: "Prática de programação", instruction: "Use o conteúdo atual do roadmap. Tente primeiro; consulte apenas quando realmente travar.", tasks: ["Revisar o exercício anterior", "Implementar uma pequena variação", "Testar pelo menos 2 casos"], challenge: "Modificar seu exercício para lidar com uma entrada inválida.", extra: "Fazer um commit com mensagem clara, se já estiver usando Git." },
    { topic: "English practice", instruction: "Treino curto de inglês geral e técnico. Leia, escute e fale em voz alta.", tasks: ["Aprender 5 palavras ou expressões", "Ler 5 frases em voz alta", "Criar 3 frases sobre sua rotina ou estudo"], challenge: "Gravar ou falar por 1 minuto sobre o que está estudando, sem buscar perfeição.", extra: "Rever uma frase de ontem e melhorá-la." },
    { topic: "Explorar e investigar", instruction: "Treine curiosidade técnica: observe, formule hipótese e procure evidências.", tasks: ["Ler documentação ou material curto", "Anotar 1 dúvida", "Testar ou demonstrar 1 conceito"], challenge: "Explicar um conceito técnico sem usar termos que você não consegue definir.", extra: "Criar um mini mapa mental com 4 conceitos conectados." },
    { topic: "Revisão", instruction: "Consolidar o que estudou. Revisar é parte do aprendizado, não tempo perdido.", tasks: ["Revisar notas da semana", "Refazer 1 exercício sem olhar", "Identificar 1 ponto confuso"], challenge: "Ensinar o conceito revisado como se estivesse explicando a um iniciante.", extra: "Planejar a próxima sessão em uma frase." },
    { topic: "Projeto", instruction: "Aplique os conhecimentos no projeto do mês. Pequenas entregas são suficientes.", tasks: ["Escolher uma pequena funcionalidade", "Implementar em passos", "Testar e registrar o resultado"], challenge: "Entregar uma melhoria que funcione e consiga explicar.", extra: "Atualizar README ou anotações do projeto." },
    { topic: "Curiosidade / descanso ativo", instruction: "Sessão leve. Escolha algo interessante sem cobrança de terminar um capítulo.", tasks: ["Explorar um tópico de TI", "Assistir ou ler algo curto", "Registrar 1 insight"], challenge: "Encontrar uma conexão entre algo aprendido e o sistema de diagnóstico do trabalho.", extra: "Se estiver cansado, faça apenas 5 minutos de revisão e considere a missão cumprida." }
  ];

  /* `skills` lista os valores de `month.skill` que alimentam cada grupo. */
  const skillGroups = [
    { label: "Programação & Rust", skills: ["Programação", "Rust"], icon: "code", color: "#5ef0ff" },
    { label: "Linux & Sistemas", skills: ["Linux"], icon: "terminal", color: "#6dffb0" },
    { label: "Engenharia de Software", skills: ["Engenharia"], icon: "gear", color: "#9d7bff" },
    { label: "Banco de Dados", skills: ["Banco de dados"], icon: "database", color: "#ffc46b" },
    { label: "APIs & Comunicação", skills: ["APIs"], icon: "swap", color: "#5b8cff" },
    { label: "Frontend", skills: ["Frontend"], icon: "layout", color: "#ff6fb5" },
    { label: "Qualidade & Testes", skills: ["Qualidade"], icon: "shield", color: "#7cf0d0" },
    { label: "Arquitetura", skills: ["Arquitetura"], icon: "blocks", color: "#c49bff" },
    { label: "Infraestrutura", skills: ["Infraestrutura"], icon: "box", color: "#62b6ff" },
    { label: "Redes & Segurança", skills: ["Redes e segurança"], icon: "network", color: "#ff8f6b" },
    { label: "Carreira", skills: ["Carreira"], icon: "compass", color: "#f5e46b" }
  ];

  const englishPhrases = [
    ["I am learning programming.", "Estou aprendendo programação."],
    ["I work with hardware diagnostics.", "Trabalho com diagnóstico de hardware."],
    ["I found a bug in the battery test.", "Encontrei um bug no teste de bateria."],
    ["The device is not detected.", "O dispositivo não está sendo detectado."],
    ["I need to investigate this issue.", "Preciso investigar esse problema."],
    ["The system failed to detect the battery.", "O sistema não conseguiu detectar a bateria."],
    ["The device is connected, but it is not responding.", "O dispositivo está conectado, mas não está respondendo."],
    ["I checked the logs to investigate the issue.", "Verifiquei os logs para investigar o problema."],
    ["The service is not responding.", "O serviço não está respondendo."],
    ["The request failed.", "A requisição falhou."],
    ["The connection was lost.", "A conexão foi perdida."],
    ["Could you explain how this works?", "Você poderia explicar como isso funciona?"]
  ];

  const englishRoutine = ["Estudar 5 palavras novas", "Ouvir 5–10 minutos de inglês", "Ler um pequeno texto", "Falar em voz alta por 5 minutos", "Escrever 3 frases"];

  /* `test` recebe o modelo calculado em app.js. */
  const badges = [
    { icon: "seed", title: "Primeiro passo", desc: "Concluir sua primeira missão", test: s => s.done >= 1 },
    { icon: "puzzle", title: "Problem solver", desc: "Concluir 10 tarefas", test: s => s.done >= 10 },
    { icon: "zap", title: "Ritmo constante", desc: "Registrar atividade em 5 dias", test: s => s.streak >= 5 },
    { icon: "keyboard", title: "Code explorer", desc: "Concluir 25 tarefas", test: s => s.done >= 25 },
    { icon: "bookOpen", title: "Knowledge builder", desc: "Concluir 50 tarefas", test: s => s.done >= 50 },
    { icon: "wrench", title: "Maker", desc: "Concluir um desafio mensal", test: s => s.monthCh >= 1 },
    { icon: "globe", title: "Language learner", desc: "Registrar 5 práticas de inglês", test: s => s.english >= 5 },
    { icon: "flag", title: "Roadmap explorer", desc: "Concluir uma fase", test: s => s.phasesDone >= 1 },
    { icon: "rocket", title: "Level up", desc: "Concluir 100 tarefas", test: s => s.done >= 100 }
  ];

  /* Ícones de traço 24×24 desenhados para o app. */
  const icons = {
    home: '<path d="M3.5 10.5 12 3.5l8.5 7"/><path d="M5.5 9v11h13V9"/><path d="M10 20v-5.5h4V20"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
    map: '<path d="M9 4.5 3.5 6.5v13l5.5-2 6 2 5.5-2v-13l-5.5 2z"/><path d="M9 4.5v13M15 6.5v13"/>',
    hex: '<path d="M12 2.8 20 7.4v9.2l-8 4.6-8-4.6V7.4z"/><path d="M12 7.6 16 10v4.2l-4 2.3-4-2.3V10z"/>',
    languages: '<path d="M4 6h9M8.5 4v2M6.5 6c.6 3.6 2.8 6.4 6 7.6M11 6c-.6 4-3 7-6.5 8.4"/><path d="m13 20 3.5-8.5L20 20M14.3 17h4.4"/>',
    trophy: '<path d="M8 4h8v5.5a4 4 0 0 1-8 0z"/><path d="M8 6H5.5a2.5 2.5 0 0 0 2.6 4M16 6h2.5a2.5 2.5 0 0 1-2.6 4"/><path d="M12 13.5V17M9.5 17h5l.5 3.5H9z"/>',
    play: '<path d="M7.5 5.2v13.6a.8.8 0 0 0 1.2.7l10.6-6.8a.8.8 0 0 0 0-1.4L8.7 4.5a.8.8 0 0 0-1.2.7z" fill="currentColor" stroke="none"/>',
    pause: '<rect x="6.5" y="5" width="3.5" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="5" width="3.5" height="14" rx="1" fill="currentColor" stroke="none"/>',
    reset: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 4v4.5h4.5"/>',
    arrowUR: '<path d="M7 17 17 7M8.5 7H17v8.5"/>',
    arrowR: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    check: '<path d="M5 12.5 9.5 17 19 7.5"/>',
    flame: '<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-2.8 1.8-4.6 3.2-6 .3 1.9 1.2 2.9 2.3 3.3.6-3.5 1.8-6.5 4.2-8.6.4 3.1 4.3 5.4 4.3 10.9 0 3.9-2.7 6.6-6.5 6.6z"/>',
    zap: '<path d="M13 2.5 4.5 13.5H11l-1 8 8.5-11H12z"/>',
    sparkle: '<path d="M12 3.5 13.9 9l5.6 1.9-5.6 1.9L12 18.5l-1.9-5.7-5.6-1.9L10.1 9z"/><path d="M19 3v3M17.5 4.5h3"/>',
    flag: '<path d="M5.5 21V4M5.5 4.5h11l-2.2 4 2.2 4h-11"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
    volume: '<path d="M4.5 9.5v5h3.5l5 4v-13l-5 4z"/><path d="M16 9a4.5 4.5 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
    book: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3"/>',
    bookOpen: '<path d="M3 5.5c3-1 6-1 9 1 3-2 6-2 9-1v13c-3-1-6-1-9 1-3-2-6-2-9-1z"/><path d="M12 6.5v13"/>',
    timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 10v3.5l2.5 2M9.5 2.5h5"/>',
    coffee: '<path d="M4.5 8.5h12V13a5.5 5.5 0 0 1-5.5 5.5h-1A5.5 5.5 0 0 1 4.5 13z"/><path d="M16.5 9.5h1.5a2.5 2.5 0 0 1 0 5h-1.6M8 2.5v3M12 2.5v3"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    move: '<path d="M12 3v18M3 12h18"/><path d="m9 6 3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>',
    rotate: '<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4.5v4h-4"/>',
    cloud: '<path d="M7 18.5a4.5 4.5 0 1 1 .8-8.9A6 6 0 0 1 19.3 11a3.8 3.8 0 0 1-1.3 7.5z"/><path d="m9.5 14.5 2 2 3.5-3.5"/>',
    pen: '<path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17z"/><path d="m14 7 3 3"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    seed: '<path d="M12 21v-8.5"/><path d="M12 12.5C12 8 9.3 5 4.5 5c0 4.6 2.8 7.5 7.5 7.5z"/><path d="M12 14.5c0-3.8 2.6-6.5 7.5-6.5 0 3.9-2.7 6.5-7.5 6.5z"/>',
    puzzle: '<path d="M9 4.5a2 2 0 1 1 4 0V6h4.5v4.5H19a2 2 0 1 1 0 4h-1.5V19H13v-1.5a2 2 0 1 0-4 0V19H4.5v-4.5H6a2 2 0 1 0 0-4H4.5V6H9z"/>',
    code: '<path d="m8 8-4.5 4L8 16M16 8l4.5 4-4.5 4M13.5 4.5l-3 15"/>',
    terminal: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="m7 9.5 3 2.5-3 2.5M12.5 15H17"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
    database: '<ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v13c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-13M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8"/>',
    swap: '<path d="M4 8h15.5M15.5 4l4 4-4 4M20 16H4.5M8.5 12l-4 4 4 4"/>',
    layout: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9h18M9 9v11"/>',
    shield: '<path d="M12 3 19.5 6v5.5c0 4.7-3.2 8-7.5 9.5-4.3-1.5-7.5-4.8-7.5-9.5V6z"/><path d="m8.8 12 2.2 2.2 4.2-4.4"/>',
    blocks: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.8"/>',
    box: '<path d="M12 2.8 20.5 7.2v9.6L12 21.2l-8.5-4.4V7.2z"/><path d="M3.5 7.2 12 11.6l8.5-4.4M12 11.6v9.6"/>',
    network: '<circle cx="12" cy="5" r="2.3"/><circle cx="5" cy="19" r="2.3"/><circle cx="19" cy="19" r="2.3"/><path d="M12 7.3v4.2M12 11.5 6.6 17.2M12 11.5l5.4 5.7"/>',
    compass: '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2.1 4.9-4.9 2.1 2.1-4.9z"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.5 3.5 5.3 3.5 8.5s-1.1 6-3.5 8.5c-2.4-2.5-3.5-5.3-3.5-8.5s1.1-6 3.5-8.5z"/>',
    wrench: '<path d="M15 4.5a4.5 4.5 0 0 0-4.3 5.8L4.5 16.5a2.1 2.1 0 0 0 3 3l6.2-6.2A4.5 4.5 0 0 0 19.5 9l-2.7 1-2.3-2.3 1-2.7z"/>',
    rocket: '<path d="M5 15.5c-1.4 1.4-1.8 4.5-1.8 4.5s3.1-.4 4.5-1.8"/><path d="M9 15 6.5 12.5c1.3-3.8 4.4-7.8 12-9-1.2 7.6-5.2 10.7-9 12z"/><circle cx="14.5" cy="9.5" r="1.6"/>',
    keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M7.5 14h9"/>'
  };

  window.CareerData = { months, dayPlans, skillGroups, englishPhrases, englishRoutine, badges, icons };
})();
