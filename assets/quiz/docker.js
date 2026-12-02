/* Perguntas extras da fase 09 — [pergunta, opções, índice da correta, explicação] */
(window.CareerQuizData = window.CareerQuizData || {})['docker'] = [
  [ // containers vs VMs
    ['O que um container compartilha com o host?', ['Nada', 'O kernel do sistema operacional', 'O disco inteiro', 'A BIOS'], 1, 'VMs têm kernel próprio; containers isolam processos sobre o mesmo kernel.'],
    ['Quais recursos do Linux tornam containers possíveis?', ['systemd e cron', 'namespaces (isolamento) e cgroups (limites de recursos)', 'udev e sysfs', 'iptables apenas'], 1, 'Namespaces escondem o resto do sistema; cgroups limitam CPU e memória.'],
    ['Por que um container sobe mais rápido que uma VM?', ['Usa menos rede', 'Não precisa dar boot num sistema operacional inteiro', 'É menor sempre', 'Usa SSD'], 1, 'É só um processo isolado.'],
    ['Quando uma VM é mais adequada que um container?', ['Para microsserviços', 'Quando precisa de outro kernel ou de isolamento mais forte', 'Para builds de CI', 'Nunca'], 1, 'Ex.: testar um driver em outro kernel ou rodar Windows.']
  ],
  [ // imagem vs container
    ['Uma imagem Docker é…', ['Um processo rodando', 'Um molde imutável, feito de camadas, a partir do qual containers são criados', 'Um volume', 'Uma rede'], 1, 'Container = instância em execução de uma imagem.'],
    ['Por que a ordem das instruções no Dockerfile importa para o cache?', ['Não importa', 'Mudou uma camada, todas as seguintes são refeitas', 'Por estilo', 'Só a última conta'], 1, 'Coloque o que muda pouco (dependências) antes do que muda muito (código).'],
    ['O que acontece com arquivos criados dentro de um container quando ele é removido?', ['Vão para a imagem', 'Somem, a menos que estejam num volume', 'Vão para o host', 'Ficam no registry'], 1, 'A camada gravável do container é descartada com ele.'],
    ['Para que serve o `.dockerignore`?', ['Ignorar erros', 'Evitar enviar arquivos desnecessários (target/, .git) no contexto de build', 'Ignorar camadas', 'Esconder senhas'], 1, 'Builds ficam mais rápidos e a imagem não leva lixo.']
  ],
  [ // multi-stage Rust
    ['Qual a vantagem do build multi-stage?', ['Compila mais rápido sempre', 'A imagem final leva só o binário e o necessário, sem o toolchain', 'Permite vários binários', 'Dispensa testes'], 1, 'Imagens de centenas de MB viram dezenas.'],
    ['Como copiar o binário do estágio de build?', ['`COPY target/release/devdiag /`', '`COPY --from=builder /app/target/release/devdiag /usr/local/bin/`', '`ADD builder`', '`RUN cp`'], 1, '`--from` lê arquivos de outro estágio.'],
    ['Truque para cachear dependências do cargo no Docker:', ['Copiar tudo de uma vez', 'Copiar Cargo.toml/Cargo.lock e compilar as dependências antes de copiar o src/', 'Desligar o cache', 'Usar --no-cache'], 1, 'Mudanças no código não recompilam as dependências.'],
    ['Por que criar um usuário não-root na imagem final?', ['É obrigatório', 'Se o processo for comprometido, ele tem menos permissões', 'Fica menor', 'Roda mais rápido'], 1, '`USER devdiag` depois de copiar o binário.']
  ],
  [ // portas, volumes, env
    ['O que `-p 8080:50051` faz?', ['Abre as duas portas no container', 'Liga a porta 8080 do host à 50051 do container', 'Bloqueia portas', 'Define a variável PORT'], 1, 'Formato host:container.'],
    ['Qual a diferença entre bind mount e volume nomeado?', ['Nenhuma', 'Bind mount usa um caminho do host; volume é gerenciado pelo Docker', 'Volume é só leitura', 'Bind mount é mais seguro'], 1, 'Bind mounts são práticos em desenvolvimento.'],
    ['Como passar configuração sem reconstruir a imagem?', ['Editando o Dockerfile', 'Variáveis de ambiente (`-e` ou `environment:` no compose)', 'Copiando arquivos depois', 'Não é possível'], 1, 'A mesma imagem roda em dev e produção com config diferente.'],
    ['Por que não colocar senhas no Dockerfile com ENV?', ['Não funciona', 'Ficam gravadas nas camadas da imagem e no histórico', 'Ficam lentas', 'O Docker apaga'], 1, 'Use secrets do orquestrador ou variáveis injetadas na execução.']
  ],
  [ // compose
    ['O que `depends_on` garante sozinho?', ['Que o outro serviço está pronto para receber requisições', 'Só a ordem de início dos containers', 'A rede', 'O volume'], 1, 'Para esperar "pronto", combine com healthcheck e `condition: service_healthy`.'],
    ['Qual comando sobe todos os serviços em segundo plano?', ['`docker compose up -d`', '`docker run all`', '`docker start -a`', '`compose go`'], 0, '`docker compose logs -f` acompanha os logs depois.'],
    ['Como reconstruir as imagens ao subir?', ['`docker compose up --build`', '`docker compose rebuild`', '`docker build all`', 'Apagar tudo'], 0, 'Útil depois de mudar o código.'],
    ['Para que serve um healthcheck?', ['Limitar memória', 'Dizer ao Docker se o serviço está realmente saudável', 'Abrir portas', 'Fazer backup'], 1, 'Um processo vivo pode estar travado; o healthcheck testa de verdade.']
  ],
  [ // /dev e /sys em containers
    ['Qual flag dá a um container acesso a um dispositivo específico?', ['`--privileged`', '`--device /dev/ttyUSB0`', '`--net host`', '`-v /:/host`'], 1, 'Dá acesso só àquele dispositivo.'],
    ['Por que evitar `--privileged`?', ['É lento', 'Dá acesso a praticamente tudo do host, anulando o isolamento', 'Não funciona', 'Quebra a rede'], 1, 'Prefira --device e capabilities específicas.'],
    ['Como dar ao container leitura do sysfs de forma mais segura?', ['`-v /sys:/sys`', '`-v /sys:/host/sys:ro` e apontar a raiz configurável para lá', 'Copiar o /sys para a imagem', 'Rodar como root'], 1, 'Somente leitura e num caminho separado.'],
    ['Dispositivos conectados depois do container subir aparecem nele?', ['Sempre', 'Não automaticamente; pode ser preciso regras de cgroup ou reiniciar', 'Só no Windows', 'Só USB 3'], 1, 'Hotplug em containers exige configuração extra.']
  ],
  [ // CI com GitHub Actions
    ['Onde ficam os workflows do GitHub Actions?', ['Na raiz', 'Em `.github/workflows/*.yml`', 'No Cargo.toml', 'No README'], 1, 'Cada arquivo YAML é um workflow.'],
    ['Qual ordem de passos faz sentido no CI de Rust?', ['test, fmt, build', 'fmt --check, clippy, test, build', 'build, deploy, test', 'Só build'], 1, 'Falhas rápidas e baratas primeiro.'],
    ['O que é uma matrix no Actions?', ['Um tipo de cache', 'Rodar o mesmo job em várias combinações (versões, sistemas)', 'Um segredo', 'Um artefato'], 1, 'Ex.: testar em stable e beta.'],
    ['Como usar um token secreto no workflow?', ['Escrever no YAML', 'Guardar em Secrets do repositório e referenciar com `${{ secrets.NOME }}`', 'Colocar no código', 'Mandar por e-mail'], 1, 'Secrets não aparecem nos logs.']
  ],
  [ // cache do cargo no CI
    ['O que vale a pena cachear no CI de Rust?', ['Nada', 'O registry do cargo e a pasta target/', 'Só o Cargo.toml', 'O código-fonte'], 1, 'Evita baixar e recompilar dependências a cada execução.'],
    ['Qual deve ser a chave do cache?', ['A data', 'Algo derivado do Cargo.lock (hash), com o sistema e a toolchain', 'O nome do autor', 'Sempre a mesma'], 1, 'Muda quando as dependências mudam.'],
    ['Uma action pronta muito usada para isso é…', ['actions/cache sozinha, ou Swatinem/rust-cache', 'docker/login', 'actions/checkout', 'peter-evans/create-pr'], 0, 'O rust-cache já sabe o que guardar.'],
    ['Por que o cache pode ficar enorme com o tempo?', ['Porque o target/ acumula artefatos antigos', 'Por causa dos logs', 'Por causa do Git', 'Não fica'], 0, 'Limpar ou recriar periodicamente evita lentidão.']
  ],
  [ // cross-compilation
    ['O que é um target como `aarch64-unknown-linux-gnu`?', ['Uma crate', 'A arquitetura e o sistema para os quais o binário é gerado', 'Uma flag de otimização', 'Um runtime'], 1, 'Aqui: ARM 64 bits, Linux, glibc.'],
    ['Qual a vantagem de compilar para `x86_64-unknown-linux-musl`?', ['Fica mais rápido', 'Binário estático, que roda em quase qualquer Linux sem depender da glibc', 'Funciona no Windows', 'Usa menos RAM'], 1, 'Ótimo para imagens mínimas (scratch, alpine).'],
    ['Como adicionar um target ao toolchain?', ['`rustup target add aarch64-unknown-linux-gnu`', '`cargo add target`', '`apt install rust-arm`', 'Não é possível'], 0, 'Para linkar, pode ser preciso um linker cruzado (ou usar `cross`).'],
    ['Para que serve a ferramenta `cross`?', ['Testar em vários navegadores', 'Compilar para outros targets usando containers prontos com o toolchain', 'Gerar documentação', 'Formatar código'], 1, 'Evita configurar linkers cruzados à mão.']
  ],
  [ // README de setup
    ['O que um README de setup deve ter primeiro?', ['A licença', 'Como rodar o projeto em poucos comandos', 'O histórico de versões', 'Os agradecimentos'], 1, 'Quem chega quer ver funcionando.'],
    ['Por que listar versões mínimas (Rust, Docker)?', ['Para enfeitar', 'Evita erros difíceis de entender em versões antigas', 'É obrigatório', 'Para o SEO'], 1, 'Um `rust-toolchain.toml` também fixa a versão do Rust.'],
    ['Como garantir que o README não fica desatualizado?', ['Nunca mudar o projeto', 'Testar os comandos do README no CI ou pedir para alguém novo seguir', 'Escrever pouco', 'Não tem como'], 1, 'Documentação que ninguém executa apodrece.'],
    ['Um `docker compose up` que sobe tudo resolve qual problema?', ['Performance', '"Funciona na minha máquina": todos rodam o mesmo ambiente', 'Segurança', 'Custos'], 1, 'Setup reproduzível em um comando.']
  ]
];
