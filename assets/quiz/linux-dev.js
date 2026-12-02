/* Perguntas extras da fase 04 — [pergunta, opções, índice da correta, explicação] */
(window.CareerQuizData = window.CareerQuizData || {})['linux-dev'] = [
  [ // kernel vs user space
    ['O que é uma syscall?', ['Uma função da biblioteca padrão do Rust', 'Um pedido do programa ao kernel (abrir arquivo, ler, alocar…)', 'Um tipo de interrupção de hardware', 'Um comando do shell'], 1, 'É a fronteira entre user space e kernel space.'],
    ['Por que programas comuns não acessam o hardware diretamente?', ['Por lentidão', 'O kernel isola e protege o hardware; programas pedem via syscalls', 'Porque o hardware é somente leitura', 'Por licença'], 1, 'Isolamento evita que um programa derrube o sistema ou leia memória de outro.'],
    ['`std::fs::read_to_string` no fim das contas chama quais syscalls?', ['fork e exec', 'openat, read e close', 'mmap e munmap apenas', 'ioctl'], 1, 'A std embrulha as syscalls de arquivo do sistema.'],
    ['Onde roda um driver de dispositivo no Linux?', ['Em user space', 'No kernel (kernel space)', 'No firmware da placa-mãe', 'No systemd'], 1, 'Drivers são parte do kernel (embutidos ou como módulos).']
  ],
  [ // /proc vs /sys
    ['O que o /proc expõe principalmente?', ['Atributos de dispositivos', 'Informações de processos e do kernel (cpuinfo, meminfo, PIDs)', 'Arquivos de configuração', 'Logs'], 1, 'Cada processo tem /proc/<pid>; há também arquivos globais como /proc/meminfo.'],
    ['Os arquivos do /sys ocupam espaço em disco?', ['Sim, muito', 'Não: são gerados pelo kernel na hora em que você lê', 'Só os de bateria', 'Depende do sistema de arquivos'], 1, 'sysfs é um sistema de arquivos virtual, em memória.'],
    ['Onde está a velocidade atual de cada núcleo da CPU (cpufreq)?', ['/proc/cpufreq', '/sys/devices/system/cpu/cpu0/cpufreq/scaling_cur_freq', '/dev/cpu', '/etc/cpu'], 1, 'Atributos de dispositivos e drivers ficam no sysfs.'],
    ['Qual a convenção do sysfs para atributos?', ['Um arquivo com vários valores em JSON', 'Um valor por arquivo', 'Tudo em um arquivo por dispositivo', 'Binário'], 1, 'Facilita ler com `cat` e com `fs::read_to_string`.']
  ],
  [ // hierarquia do sysfs
    ['O que há em /sys/class?', ['O código dos drivers', 'Dispositivos agrupados por tipo (power_supply, net, block…)', 'Os módulos do kernel', 'Usuários'], 1, 'É a visão "por função", mais fácil de navegar.'],
    ['As entradas de /sys/class costumam ser…', ['Arquivos de texto', 'Links simbólicos para /sys/devices', 'Diretórios vazios', 'Sockets'], 1, 'O dispositivo real vive em /sys/devices; class e bus apontam para ele.'],
    ['Como descobrir o driver ligado a um dispositivo pelo sysfs?', ['Ler o arquivo "driver_name"', 'Seguir o link "driver" dentro do diretório do dispositivo', 'Usar /proc/drivers', 'Não é possível'], 1, '`readlink /sys/class/net/eth0/device/driver` mostra o driver.'],
    ['O que /sys/bus organiza?', ['Por tipo de função', 'Por barramento (usb, pci, i2c…), com seus dispositivos e drivers', 'Por usuário', 'Por data'], 1, 'Cada barramento lista devices e drivers.']
  ],
  [ // power_supply e uevent
    ['Qual arquivo diz se o carregador está conectado?', ['/sys/class/power_supply/AC/online', '/sys/class/power_supply/BAT0/capacity', '/proc/acpi/ac', '/dev/ac'], 0, 'Em geral 1 = conectado, 0 = desconectado (o nome pode ser AC, ADP1…).'],
    ['O arquivo `uevent` de um dispositivo contém…', ['O log do kernel', 'Vários atributos no formato CHAVE=valor', 'Um binário', 'O PID do driver'], 1, 'É prático para ler vários atributos de uma vez.'],
    ['Algumas baterias expõem `charge_full` em vez de `energy_full`. Qual a diferença?', ['Nenhuma', 'charge é em µAh; energy é em µWh', 'charge é em percentual', 'energy é a temperatura'], 1, 'O devdiag deve aceitar os dois formatos.'],
    ['Como calcular a saúde da bateria?', ['capacity / 100', 'energy_full / energy_full_design × 100', 'voltage_now / current_now', 'cycle_count × 10'], 1, 'Compara a capacidade atual com a de fábrica.']
  ],
  [ // udev
    ['O que é o udev?', ['Um driver', 'O gerenciador de dispositivos em user space que reage a eventos do kernel', 'Um editor', 'Um sistema de arquivos'], 1, 'Ele cria nós em /dev, aplica permissões e roda regras.'],
    ['Onde ficam as regras udev locais?', ['/etc/udev/rules.d/', '/usr/bin/udev', '/proc/udev', '/sys/udev'], 0, 'Regras do sistema ficam em /usr/lib/udev/rules.d; as suas, em /etc.'],
    ['Depois de editar uma regra, como aplicar sem reiniciar?', ['`udevadm control --reload` e `udevadm trigger`', '`systemctl restart kernel`', '`modprobe udev`', 'Não é possível'], 0, 'Recarrega as regras e reprocessa os dispositivos.'],
    ['Na regra, `==` e `=` significam…', ['A mesma coisa', '`==` compara (condição); `=` atribui (ação)', '`=` compara', 'Nada'], 1, 'Erro clássico: usar = numa condição faz a regra casar com tudo.']
  ],
  [ // /dev
    ['Qual a diferença entre dispositivo de caractere e de bloco?', ['Nenhuma', 'Caractere: fluxo de bytes (ex.: serial); bloco: acesso por blocos (ex.: disco)', 'Bloco é mais lento', 'Caractere só lê'], 1, '`ls -l /dev` mostra "c" ou "b" no início.'],
    ['O que são os números major e minor de um dispositivo?', ['Versão do driver', 'major identifica o driver; minor, a instância', 'Tamanho e posição', 'Permissões'], 1, 'Ex.: discos sda/sdb compartilham o major e têm minors diferentes.'],
    ['Quem cria os arquivos em /dev hoje?', ['O administrador, à mão', 'O kernel (devtmpfs) e o udev', 'O systemd-journald', 'O bash'], 1, 'Os nós aparecem e somem conforme os dispositivos são conectados.'],
    ['O que é /dev/null?', ['Um disco vazio', 'Um dispositivo que descarta tudo o que é escrito', 'A memória RAM', 'Um erro'], 1, 'Útil para jogar saída fora: `comando > /dev/null`.']
  ],
  [ // módulos do kernel
    ['O que `lsmod` mostra?', ['Os processos', 'Os módulos do kernel carregados', 'Os dispositivos USB', 'Os pacotes instalados'], 1, 'Também mostra quem depende de cada módulo.'],
    ['Qual a vantagem de `modprobe` sobre `insmod`?', ['Nenhuma', 'Resolve e carrega as dependências do módulo', 'É mais rápido', 'Não precisa de root'], 1, 'insmod carrega só o arquivo indicado.'],
    ['O que `modinfo r8169` informa?', ['O uso de CPU', 'Descrição, parâmetros, firmware e aliases do módulo', 'O log do driver', 'A versão do kernel'], 1, 'Útil para saber que parâmetros o driver aceita.'],
    ['Como impedir que um módulo carregue automaticamente?', ['Apagar o arquivo', 'Adicionar `blacklist nome` num arquivo em /etc/modprobe.d/', 'Desligar o udev', 'Renomear o dispositivo'], 1, 'É a forma suportada de bloquear um driver.']
  ],
  [ // lspci, lsusb, lsblk, lscpu
    ['O que `lspci -k` acrescenta?', ['Cores', 'O driver em uso e os módulos possíveis de cada dispositivo', 'A temperatura', 'O preço'], 1, 'Ótimo para diagnosticar dispositivo sem driver.'],
    ['`lsusb -t` mostra…', ['Uma lista plana', 'A árvore de hubs e portas com a velocidade de cada dispositivo', 'Só os teclados', 'Os logs USB'], 1, 'Ajuda a ver se algo está numa porta USB 2 em vez de 3.'],
    ['Para listar discos e partições com pontos de montagem, use…', ['`lsblk`', '`lscpu`', '`lspci`', '`dmesg`'], 0, '`lsblk -f` mostra também o sistema de arquivos.'],
    ['O par "idVendor:idProduct" (ex.: 0951:1666) identifica…', ['A porta USB', 'O fabricante e o modelo do dispositivo', 'O driver', 'O usuário'], 1, 'É o que regras udev e drivers usam para reconhecer o dispositivo.']
  ],
  [ // dmesg / journalctl -k
    ['O que `journalctl -k` mostra?', ['Logs de todos os serviços', 'Mensagens do kernel', 'O histórico do shell', 'Os pacotes instalados'], 1, '-k filtra o kernel; `-f` acompanha em tempo real.'],
    ['Como ver só as mensagens do kernel do boot anterior?', ['`journalctl -k -b -1`', '`dmesg --old`', '`journalctl --last`', 'Não é possível'], 0, '-b -1 seleciona o boot anterior (se o journal for persistente).'],
    ['Ao conectar um pendrive, onde aparece "new high-speed USB device"?', ['No /etc/fstab', 'No log do kernel (dmesg)', 'No /proc/cpuinfo', 'No histórico do bash'], 1, 'O kernel registra cada dispositivo detectado.'],
    ['Como filtrar o log do kernel só por erros?', ['`dmesg --level=err,warn`', '`dmesg -x`', '`dmesg | sort`', '`dmesg -c`'], 0, 'Também dá para usar `journalctl -k -p err`.']
  ],
  [ // hwmon
    ['Onde ficam os sensores de hardware no sysfs?', ['/sys/class/hwmon/', '/proc/sensors', '/dev/sensors', '/etc/hwmon'], 0, 'Cada hwmonN é um chip de sensores com seus arquivos.'],
    ['`temp1_input` vale 52000. Qual a temperatura?', ['520 °C', '52 °C', '5,2 °C', '52000 K'], 1, 'Temperaturas no hwmon vêm em milésimos de grau Celsius.'],
    ['Como saber de qual chip é um hwmon?', ['Ler o arquivo `name`', 'Pelo número', 'Pelo tamanho', 'Não é possível'], 0, 'Ex.: coretemp, k10temp, nvme, acpitz.'],
    ['Qual arquivo mostra a rotação de uma ventoinha?', ['fan1_input', 'temp1_crit', 'pwm1_mode', 'in0_input'], 0, 'fan*_input em RPM; in*_input são tensões (mV).']
  ],
  [ // permissões
    ['Por que um usuário comum às vezes não consegue abrir /dev/ttyUSB0?', ['O arquivo está corrompido', 'Falta permissão: o dispositivo pertence a um grupo como dialout', 'Precisa reiniciar', 'O cabo é ruim'], 1, 'Adicionar o usuário ao grupo resolve (e exige novo login).'],
    ['Como dar acesso a um dispositivo específico via udev?', ['chmod a cada boot', 'Regra com `MODE="0660", GROUP="plugdev"` casando o vendor/product', 'Rodar tudo como root', 'Editar /etc/passwd'], 1, 'A regra aplica as permissões toda vez que o dispositivo aparece.'],
    ['Por que não rodar o devdiag sempre como root?', ['É mais lento', 'Princípio do menor privilégio: um bug como root faz muito mais estrago', 'Não funciona', 'O sysfs proíbe'], 1, 'Dê só o acesso necessário, de preferência a grupos específicos.'],
    ['`TAG+="uaccess"` numa regra udev faz o quê?', ['Bloqueia o dispositivo', 'Dá acesso ao usuário logado na sessão local', 'Apaga o dispositivo', 'Registra no log'], 1, 'O systemd-logind aplica ACL para o usuário da sessão ativa.']
  ]
];
