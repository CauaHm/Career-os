/* Fase 04 — Linux: dispositivos e kernel */
(function () {
  const BAT = { name: 'BAT0', open: true, children: [
    { name: 'type', content: 'Battery' }, { name: 'status', content: 'Discharging' }, { name: 'capacity', content: '87' },
    { name: 'capacity_level', content: 'Normal' }, { name: 'cycle_count', content: '312' },
    { name: 'energy_full', content: '45120000' }, { name: 'energy_full_design', content: '57000000' }, { name: 'energy_now', content: '39250000' },
    { name: 'voltage_now', content: '11874000' }, { name: 'manufacturer', content: 'SMP' }, { name: 'model_name', content: '5B10W13930' }, { name: 'technology', content: 'Li-poly' },
    { name: 'uevent', content: 'POWER_SUPPLY_NAME=BAT0\nPOWER_SUPPLY_TYPE=Battery\nPOWER_SUPPLY_STATUS=Discharging\nPOWER_SUPPLY_PRESENT=1\nPOWER_SUPPLY_TECHNOLOGY=Li-poly\nPOWER_SUPPLY_CYCLE_COUNT=312\nPOWER_SUPPLY_VOLTAGE_NOW=11874000\nPOWER_SUPPLY_ENERGY_FULL_DESIGN=57000000\nPOWER_SUPPLY_ENERGY_FULL=45120000\nPOWER_SUPPLY_ENERGY_NOW=39250000\nPOWER_SUPPLY_CAPACITY=87\nPOWER_SUPPLY_MODEL_NAME=5B10W13930' }
  ] };
  const SYS = { name: '/sys', open: true, children: [
    { name: 'class', open: true, children: [
      { name: 'power_supply', open: true, children: [BAT, { name: 'AC', children: [{ name: 'type', content: 'Mains' }, { name: 'online', content: '0' }] }] },
      { name: 'hwmon', children: [{ name: 'hwmon2', children: [{ name: 'name', content: 'coretemp' }, { name: 'temp1_input', content: '52000' }, { name: 'temp1_label', content: 'Package id 0' }, { name: 'temp1_crit', content: '100000' }] }] },
      { name: 'net', children: [{ name: 'wlp0s20f3', children: [{ name: 'operstate', content: 'up' }, { name: 'address', content: 'a4:c3:f0:12:34:56' }] }] }
    ] },
    { name: 'bus', children: [
      { name: 'usb', children: [{ name: 'devices', children: [{ name: '1-2', link: '../../../devices/pci0000:00/0000:00:14.0/usb1/1-2', content: '(symlink para /sys/devices/…/usb1/1-2)' }] }, { name: 'drivers', children: [{ name: 'usbhid', content: '(diretório do driver)' }] }] },
      { name: 'pci', children: [{ name: 'devices', children: [{ name: '0000:00:14.0', content: '(symlink: controlador USB xHCI)' }] }] }
    ] },
    { name: 'devices', children: [{ name: 'pci0000:00', children: [{ name: '0000:00:14.0', children: [{ name: 'vendor', content: '0x8086' }, { name: 'device', content: '0xa0ed' }, { name: 'class', content: '0x0c0330' }, { name: 'usb1', children: [{ name: '1-2', children: [{ name: 'idVendor', content: '046d' }, { name: 'idProduct', content: 'c52b' }, { name: 'product', content: 'USB Receiver' }, { name: 'speed', content: '12' }, { name: 'uevent', content: 'MAJOR=189\nMINOR=1\nDEVNAME=bus/usb/001/002\nDEVTYPE=usb_device\nDRIVER=usb\nPRODUCT=46d/c52b/1211\nTYPE=0/0/0\nBUSNUM=001\nDEVNUM=002' }] }] }] }] }] }
  ] };

  (window.CareerLessons = window.CareerLessons || { data: {} }).data['linux-dev'] = [
  /* 0 — kernel vs user space */
  {
    d: `O processador roda em (pelo menos) dois modos:

- **Kernel space** — o kernel Linux, com acesso total ao hardware: memória física, portas de I/O, interrupções. Drivers rodam aqui.
- **User space** — seus programas (o devdiag, o shell, o navegador). Não podem tocar no hardware diretamente.

A ponte entre os dois são as **system calls** (*syscalls*): \`open\`, \`read\`, \`write\`, \`ioctl\`, \`mmap\`... Quando seu Rust faz \`fs::read_to_string("/sys/class/power_supply/BAT0/capacity")\`, por baixo acontecem syscalls \`openat\` e \`read\`; o kernel pergunta ao driver da bateria e devolve o texto.

Um bug em user space derruba seu programa; um bug no kernel pode derrubar a máquina inteira. Por isso ferramentas de diagnóstico ficam, sempre que possível, em user space, usando as interfaces que o kernel expõe.`,
    why: `Toda leitura que o devdiag faz — bateria, USB, temperatura — atravessa essa fronteira. Entender que "ler um arquivo do /sys" na verdade é "pedir ao driver" explica por que alguns arquivos demoram, por que alguns exigem root e por que valores podem mudar entre duas leituras.`,
    viz: { type: 'layers', title: 'Da sua chamada até o hardware', intro: 'Clique nas camadas, de cima para baixo.', layers: [
      { name: 'devdiag (seu programa)', tag: 'user space', c: '#6dffb0', desc: '<code>fs::read_to_string("/sys/class/power_supply/BAT0/capacity")</code>' },
      { name: 'std / libc', tag: 'user space', c: '#6dffb0', desc: 'A biblioteca padrão transforma isso em chamadas <code>openat()</code> e <code>read()</code>.' },
      { name: 'System call', tag: 'fronteira', c: '#ffc46b', desc: 'Instrução especial que troca o processador para o modo kernel. É aqui que o <code>strace</code> enxerga (fase 11).' },
      { name: 'VFS + sysfs', tag: 'kernel space', c: '#9d7bff', desc: 'O sistema de arquivos virtual encaminha a leitura para o sysfs, que chama a função <code>show()</code> do atributo.' },
      { name: 'Driver da bateria', tag: 'kernel space', c: '#9d7bff', desc: 'O driver (ex.: ACPI battery) consulta o firmware/controlador e formata "87\\n".' },
      { name: 'Hardware / firmware', tag: 'físico', c: '#ff6fb5', desc: 'Embedded Controller, fuel gauge da bateria, barramento SMBus/I²C.' }
    ] },
    ex: [
      { t: 'Vendo as syscalls de uma leitura', lang: 'bash', code: `strace -e trace=openat,read cat /sys/class/power_supply/BAT0/capacity
# openat(AT_FDCWD, "/sys/class/power_supply/BAT0/capacity", O_RDONLY) = 3
# read(3, "87\\n", 131072)                 = 3
# 87` }
    ],
    key: ['Kernel space acessa hardware; user space pede via syscalls.', 'Ler um arquivo do /sys = pedir ao driver um valor.', 'Ferramentas de diagnóstico ficam em user space.', '`strace` mostra a fronteira na prática.'],
    q: { q: 'Como um programa em user space lê a capacidade da bateria?', o: ['Acessa o hardware diretamente', 'Faz syscalls (open/read) num arquivo do sysfs, e o kernel consulta o driver', 'Só com um módulo de kernel próprio'], a: 1, e: 'User space nunca toca no hardware; ele pede ao kernel via syscalls.' },
    links: [['man syscalls(2)', 'https://man7.org/linux/man-pages/man2/syscalls.2.html'], ['The Linux Kernel documentation', 'https://docs.kernel.org/']]
  },
  /* 1 — /proc vs /sys */
  {
    d: `Dois sistemas de arquivos **virtuais** — não existem no disco; o kernel gera o conteúdo na hora da leitura:

**/proc** (procfs) nasceu para **processos**: \`/proc/<pid>/status\`, \`/proc/<pid>/fd\`, \`/proc/self\`. Com o tempo virou um "catch-all": \`/proc/cpuinfo\`, \`/proc/meminfo\`, \`/proc/interrupts\`, \`/proc/mounts\`.

**/sys** (sysfs) é organizado pelo **modelo de dispositivos** do kernel: cada dispositivo, driver, barramento e classe vira um diretório, e cada atributo um arquivo com **um valor só** (regra do sysfs). É a interface preferida para hardware.

Regra prática: informação de **processo ou sistema geral** → /proc. Informação de **dispositivo** → /sys.`,
    why: `O devdiag vai ler os dois: \`/proc/cpuinfo\` e \`/proc/meminfo\` para dados gerais da máquina, e \`/sys\` para cada dispositivo. A regra "um valor por arquivo" do sysfs é o que torna o parse trivial — diferente do /proc, que tem formatos variados.`,
    viz: { type: 'terminal', title: '/proc e /sys lado a lado', host: 'voce@lab', cmds: [
      { cmd: 'head -5 /proc/cpuinfo', out: 'processor\t: 0\nvendor_id\t: GenuineIntel\ncpu family\t: 6\nmodel\t\t: 154\nmodel name\t: 12th Gen Intel(R) Core(TM) i7-1260P', note: '/proc: formato livre, muitas linhas' },
      { cmd: 'grep MemTotal /proc/meminfo', out: 'MemTotal:       16112340 kB' },
      { cmd: 'cat /proc/self/status | head -3', out: 'Name:\tcat\nUmask:\t0022\nState:\tR (running)', note: '/proc/self = o próprio processo' },
      { cmd: 'cat /sys/class/power_supply/BAT0/capacity', out: '87', note: '/sys: um valor por arquivo' },
      { cmd: 'cat /sys/class/hwmon/hwmon2/temp1_input', out: '52000', note: 'miligraus Celsius → 52.0°C' },
      { cmd: 'mount | grep -E "proc|sysfs"', out: 'proc on /proc type proc (rw,nosuid,nodev,noexec,relatime)\nsysfs on /sys type sysfs (rw,nosuid,nodev,noexec,relatime)' }
    ] },
    ex: [
      { t: 'Lendo os dois em Rust', code: `use std::fs;

fn mem_total_kb() -> Option<u64> {
    fs::read_to_string("/proc/meminfo").ok()?
        .lines()
        .find(|l| l.starts_with("MemTotal:"))?
        .split_whitespace()
        .nth(1)?
        .parse().ok()
}

fn temp_c(hwmon: &str) -> Option<f32> {
    let mili: i32 = fs::read_to_string(format!("/sys/class/hwmon/{hwmon}/temp1_input"))
        .ok()?.trim().parse().ok()?;
    Some(mili as f32 / 1000.0)
}` , n: 'Valores do sysfs vêm com `\\n` no fim: sempre `.trim()` antes de `parse()`.' }
    ],
    key: ['/proc e /sys são virtuais: gerados pelo kernel na leitura.', '/proc: processos e sistema geral; formatos variados.', '/sys: modelo de dispositivos; um valor por arquivo.', 'Sempre `trim()` antes de converter.'],
    q: { q: 'Onde ficam os atributos de uma bateria?', o: ['/proc/battery', '/sys/class/power_supply/BAT0/', '/etc/power'], a: 1, e: 'Dispositivos ficam no sysfs, agrupados por classe.' },
    links: [['man proc(5)', 'https://man7.org/linux/man-pages/man5/proc.5.html'], ['Kernel — sysfs', 'https://docs.kernel.org/filesystems/sysfs.html']]
  },
  /* 2 — Hierarquia do sysfs */
  {
    d: `O sysfs mostra o mesmo dispositivo por três "ângulos":

- **/sys/devices/** — a árvore **real**, pela topologia física: \`pci0000:00/0000:00:14.0/usb1/1-2\`. Todo dispositivo existe aqui de verdade.
- **/sys/bus/<barramento>/** — por **barramento** (pci, usb, i2c, platform). \`devices/\` tem symlinks para /sys/devices; \`drivers/\` lista os drivers daquele barramento.
- **/sys/class/<classe>/** — por **função**, independente de como está conectado: \`power_supply\`, \`hwmon\`, \`net\`, \`block\`, \`input\`. Também são symlinks.

Para um diagnóstico, comece por **class** (o que é), siga o symlink até **devices** (onde está) e use **bus** para saber qual driver está ligado. \`readlink -f\` resolve o caminho real.`,
    why: `"Qual porta USB está essa bateria externa?" ou "qual controlador PCI cuida deste NVMe?" são respondidas navegando entre essas três visões. O explorador abaixo usa a estrutura e os valores típicos de um notebook real.`,
    viz: { type: 'tree', title: 'Explore um /sys (simulado)', root: SYS, intro: 'Navegue pelas pastas e clique nos arquivos.\nComece por class/power_supply/BAT0.' },
    ex: [
      { t: 'Do "o que é" ao "onde está"', lang: 'bash', code: `ls /sys/class/power_supply/            # AC  BAT0
readlink -f /sys/class/power_supply/BAT0
# /sys/devices/LNXSYSTM:00/LNXSYBUS:00/PNP0C0A:00/power_supply/BAT0

readlink -f /sys/class/net/wlp0s20f3/device/driver
# /sys/bus/pci/drivers/iwlwifi        → driver ligado à placa Wi-Fi` }
    ],
    key: ['/sys/devices: árvore física real.', '/sys/bus: por barramento, com drivers.', '/sys/class: por função (power_supply, hwmon, net...).', 'class e bus são symlinks para devices; `readlink -f` resolve.'],
    q: { q: 'Qual visão do sysfs agrupa dispositivos pela função, independentemente do barramento?', o: ['/sys/devices', '/sys/bus', '/sys/class'], a: 2, e: 'class agrupa por função: power_supply, hwmon, net etc.' },
    links: [['Kernel — sysfs rules', 'https://docs.kernel.org/admin-guide/sysfs-rules.html'], ['Kernel — modelo de dispositivos', 'https://docs.kernel.org/driver-api/driver-model/overview.html']]
  },
  /* 3 — power_supply e uevent */
  {
    d: `A classe **power_supply** expõe baterias, carregadores (AC) e USB-PD. Atributos importantes de uma bateria:

- \`status\` — Charging, Discharging, Full, Not charging.
- \`capacity\` — carga atual em %.
- \`energy_now\` / \`energy_full\` / \`energy_full_design\` — em µWh. Algumas baterias usam \`charge_*\` em µAh.
- \`cycle_count\` — ciclos de carga.
- \`voltage_now\` — em µV.

**Saúde da bateria** = \`energy_full / energy_full_design\` (quanto ela ainda guarda versus quando nova).

O arquivo **uevent** junta todos os atributos no formato \`CHAVE=valor\` — é o mesmo conteúdo que o kernel envia ao udev em eventos. Ler o uevent é uma forma prática de pegar tudo de uma vez.`,
    why: `É literalmente o teste de bateria: capacidade, saúde, ciclos e se está carregando. E nem toda bateria expõe os mesmos arquivos (energy vs charge, capacity ausente) — por isso o código precisa tratar atributos opcionais.`,
    viz: { type: 'tree', title: 'Bateria no sysfs', root: { name: '/sys/class/power_supply', open: true, children: [BAT] }, intro: 'Abra o uevent: todos os atributos num só arquivo.\nSaúde = energy_full / energy_full_design = 45.12 / 57.0 ≈ 79%.' },
    ex: [
      { t: 'Parse do uevent em Rust', code: `use std::collections::HashMap;
use std::fs;

#[derive(Debug)]
struct Bateria { status: String, capacidade: Option<u8>, saude_pct: Option<f32>, ciclos: Option<u32> }

fn ler_bateria(nome: &str) -> std::io::Result<Bateria> {
    let txt = fs::read_to_string(format!("/sys/class/power_supply/{nome}/uevent"))?;
    let kv: HashMap<&str, &str> = txt.lines().filter_map(|l| l.split_once('=')).collect();
    let num = |k: &str| kv.get(k).and_then(|v| v.parse::<f64>().ok());

    let saude = match (num("POWER_SUPPLY_ENERGY_FULL"), num("POWER_SUPPLY_ENERGY_FULL_DESIGN")) {
        (Some(f), Some(d)) if d > 0.0 => Some((f / d * 100.0) as f32),
        _ => match (num("POWER_SUPPLY_CHARGE_FULL"), num("POWER_SUPPLY_CHARGE_FULL_DESIGN")) {
            (Some(f), Some(d)) if d > 0.0 => Some((f / d * 100.0) as f32),
            _ => None,
        },
    };
    Ok(Bateria {
        status: kv.get("POWER_SUPPLY_STATUS").unwrap_or(&"Unknown").to_string(),
        capacidade: num("POWER_SUPPLY_CAPACITY").map(|v| v as u8),
        saude_pct: saude,
        ciclos: num("POWER_SUPPLY_CYCLE_COUNT").map(|v| v as u32),
    })
}` , n: 'Atributos ausentes viram `None`, não panic: energy_* e charge_* são tratados.' }
    ],
    key: ['status, capacity, energy_* / charge_*, cycle_count, voltage_now.', 'Saúde = full / full_design.', 'Unidades: µWh, µAh, µV.', 'uevent traz tudo em CHAVE=valor.'],
    q: { q: 'energy_full = 40 Wh e energy_full_design = 50 Wh. Qual a saúde da bateria?', o: ['80%', '40%', '125%'], a: 0, e: '40 / 50 = 0,8 → 80% da capacidade original.' },
    links: [['Kernel — power_supply class', 'https://docs.kernel.org/power/power_supply_class.html'], ['ABI — sysfs-class-power', 'https://www.kernel.org/doc/Documentation/ABI/testing/sysfs-class-power']]
  },
  /* 4 — udev */
  {
    d: `Quando um dispositivo aparece ou some, o kernel envia um **uevent**. O **udev** (parte do systemd, \`systemd-udevd\`) roda em user space, recebe esses eventos e:

1. Lê as **regras** em \`/usr/lib/udev/rules.d/\` e \`/etc/udev/rules.d/\` (as suas vão aqui, ex.: \`99-devdiag.rules\`).
2. Cria/remove os nós em **/dev** com nomes, donos e permissões.
3. Cria symlinks estáveis (\`/dev/disk/by-id/...\`).
4. Pode rodar programas (\`RUN+=\`) ou definir variáveis.

Ferramentas: \`udevadm monitor\` (eventos ao vivo), \`udevadm info -a -p <caminho>\` (atributos para usar nas regras), \`udevadm control --reload\` + \`udevadm trigger\` (aplicar regras novas).

Sintaxe de regra: condições com \`==\` e ações com \`=\`/\`+=\`:
\`SUBSYSTEM=="usb", ATTR{idVendor}=="046d", MODE="0666"\``,
    why: `No teste você marcou "não sei" em udev, e ele é central para diagnóstico: detectar quando um dispositivo é conectado, dar permissão ao devdiag sem root e disparar testes automaticamente. É o desafio deste mês.`,
    viz: { type: 'sequence', title: 'Do plugue ao /dev', actors: ['Hardware', 'Kernel', 'udevd', 'Regras', '/dev'], steps: [
      { from: 0, to: 1, label: 'USB conectado', note: 'O controlador avisa o kernel por interrupção.' },
      { from: 1, to: 1, label: 'enumera, liga driver', note: 'O kernel identifica vendor/product e associa um driver.' },
      { from: 1, to: 2, label: 'uevent ACTION=add', note: 'Mensagem via netlink com os atributos do dispositivo.' },
      { from: 2, to: 3, label: 'confere regras', note: 'Ex.: ATTR{idVendor}=="046d" casa com 99-devdiag.rules.' },
      { from: 3, to: 2, label: 'MODE="0660", GROUP="plugdev"', kind: 'res' },
      { from: 2, to: 4, label: 'cria /dev/bus/usb/001/005', note: 'Nó criado com as permissões da regra.' },
      { from: 2, to: 2, label: 'RUN+="/usr/local/bin/devdiag-hook"', note: 'Programa disparado (deve ser rápido!).' }
    ] },
    ex: [
      { t: 'Regra e teste', lang: 'bash', code: `# /etc/udev/rules.d/99-devdiag.rules
SUBSYSTEM=="usb", ATTR{idVendor}=="046d", ATTR{idProduct}=="c52b", \\
  MODE="0660", GROUP="plugdev", TAG+="uaccess", \\
  RUN+="/usr/local/bin/devdiag-hook %k"

sudo udevadm control --reload
sudo udevadm trigger
udevadm monitor --udev --property      # conecte o dispositivo e observe
udevadm info -a -p /sys/bus/usb/devices/1-2 | head -20` , n: 'RUN deve ser rápido (o udev mata processos longos). Para trabalho pesado, dispare um serviço systemd.' }
    ],
    key: ['Kernel emite uevent → udevd aplica regras → /dev.', 'Regras: condições `==`, ações `=`/`+=`; suas em /etc/udev/rules.d.', '`udevadm monitor` e `udevadm info -a` são seus olhos.', 'RUN+= deve ser curto.'],
    q: { q: 'Qual comando mostra os eventos de dispositivos em tempo real?', o: ['udevadm monitor', 'lsmod', 'journalctl --vacuum'], a: 0, e: '`udevadm monitor` imprime os uevents do kernel e os eventos processados pelo udev.' },
    links: [['man udev(7)', 'https://man7.org/linux/man-pages/man7/udev.7.html'], ['man udevadm(8)', 'https://man7.org/linux/man-pages/man8/udevadm.8.html']]
  },
  /* 5 — /dev */
  {
    d: `Em **/dev** ficam os **arquivos de dispositivo** — portas de entrada para drivers. Cada um tem um par de números **major:minor**: o major identifica o driver, o minor a instância.

- **Dispositivos de caractere (c)** — fluxo de bytes, sem posição fixa: \`/dev/ttyUSB0\` (serial), \`/dev/input/event3\`, \`/dev/hidraw0\`, \`/dev/i2c-1\`.
- **Dispositivos de bloco (b)** — acesso aleatório em blocos, com cache: \`/dev/nvme0n1\`, \`/dev/sda\`.

\`ls -l /dev\` mostra o tipo na primeira letra e major, minor no lugar do tamanho. Ler/escrever nesses arquivos (ou usar \`ioctl\`) é falar com o driver. Permissões vêm das regras do udev.`,
    why: `Testes de baixo nível — mandar comando para um dispositivo serial, ler eventos de um teclado, falar com um sensor via I²C — passam por um arquivo em /dev. Saber o tipo e as permissões explica por que "funciona como root e não como usuário".`,
    viz: { type: 'terminal', title: 'Investigando /dev', host: 'voce@lab', cmds: [
      { cmd: 'ls -l /dev/nvme0n1 /dev/ttyUSB0 /dev/i2c-1', out: 'brw-rw---- 1 root disk    259, 0 dez  2 09:14 /dev/nvme0n1\ncrw-rw---- 1 root dialout 188, 0 dez  2 10:02 /dev/ttyUSB0\ncrw-rw---- 1 root i2c      89, 1 dez  2 09:14 /dev/i2c-1', note: 'b = bloco, c = caractere; 259,0 = major,minor' },
      { cmd: 'cat /proc/devices | head -8', out: 'Character devices:\n  1 mem\n  4 tty\n 89 i2c\n188 ttyUSB\n\nBlock devices:\n259 blkext', note: 'qual driver usa cada major' },
      { cmd: 'groups', out: 'voce adm sudo plugdev', note: 'falta dialout para acessar /dev/ttyUSB0' },
      { cmd: 'sudo usermod -aG dialout $USER', out: '', note: 'saia e entre de novo na sessão para valer' },
      { cmd: 'udevadm info /dev/ttyUSB0 | grep -E "ID_VENDOR|ID_MODEL|DEVPATH"', out: 'E: DEVPATH=/devices/pci0000:00/0000:00:14.0/usb1/1-3/1-3:1.0/ttyUSB0/tty/ttyUSB0\nE: ID_VENDOR=FTDI\nE: ID_MODEL=FT232R_USB_UART' }
    ] },
    ex: [
      { t: 'Lendo um dispositivo de caractere', code: `use std::fs::File;
use std::io::Read;

// Eventos crus de um dispositivo de entrada (cada evento tem 24 bytes em x86_64)
let mut f = File::open("/dev/input/event3")?;   // precisa de permissão (grupo input)
let mut buf = [0u8; 24];
f.read_exact(&mut buf)?;
let tipo = u16::from_ne_bytes([buf[16], buf[17]]);
let codigo = u16::from_ne_bytes([buf[18], buf[19]]);
println!("evento tipo={tipo} código={codigo}");` }
    ],
    key: ['/dev = arquivos de dispositivo; major identifica o driver.', 'c = caractere (fluxo), b = bloco (acesso aleatório).', 'Permissões vêm do udev; grupos comuns: dialout, input, disk, plugdev.', 'Ler/escrever/ioctl = falar com o driver.'],
    q: { q: 'O que significa o "c" em `crw-rw---- ... /dev/ttyUSB0`?', o: ['Arquivo comprimido', 'Dispositivo de caractere', 'Arquivo de configuração'], a: 1, e: 'A primeira letra do ls -l indica o tipo: c caractere, b bloco, d diretório.' },
    links: [['Kernel — devices.txt (majors)', 'https://docs.kernel.org/admin-guide/devices.html'], ['man mknod(2)', 'https://man7.org/linux/man-pages/man2/mknod.2.html']]
  },
  /* 6 — módulos */
  {
    d: `Boa parte dos drivers são **módulos** — código de kernel carregado sob demanda, sem reiniciar:

- \`lsmod\` — módulos carregados e quem depende de quem.
- \`modinfo <módulo>\` — descrição, parâmetros, licença, \`alias\` (quais dispositivos ele suporta).
- \`modprobe <módulo>\` — carrega, resolvendo dependências. \`modprobe -r\` remove.
- Parâmetros: \`modprobe snd_hda_intel power_save=1\` ou em \`/etc/modprobe.d/*.conf\`. Ver os atuais em \`/sys/module/<nome>/parameters/\`.

Como o kernel sabe qual módulo carregar? Cada dispositivo tem um **modalias** (ex.: \`usb:v046DpC52B...\`); o udev chama \`modprobe\` com ele e o \`modules.alias\` diz qual módulo atende.`,
    why: `"O dispositivo aparece no lsusb, mas não funciona" quase sempre é: driver não carregou, carregou o errado, ou está com um parâmetro ruim. Um diagnóstico bom informa qual driver está ligado a cada dispositivo — e isso é só ler o symlink \`driver\` no sysfs.`,
    viz: { type: 'terminal', title: 'Investigando drivers', host: 'voce@lab', cmds: [
      { cmd: 'lsmod | head -5', out: 'Module                  Size  Used by\nusbhid                 77824  0\nhid_logitech_dj        36864  0\nnvme                   61440  2\nbattery                28672  0' },
      { cmd: 'modinfo battery | head -6', out: 'filename:       /lib/modules/6.8.0/kernel/drivers/acpi/battery.ko.zst\ndescription:    ACPI Battery Driver\nlicense:        GPL\nalias:          acpi*:PNP0C0A:*\nparm:           cache_time:cache time in milliseconds (uint)' },
      { cmd: 'cat /sys/bus/usb/devices/1-2/modalias', out: 'usb:v046DpC52Bd1211dc00dsc00dp00ic03isc01ip01in00' },
      { cmd: 'readlink /sys/bus/usb/devices/1-2:1.0/driver', out: '../../../../../../bus/usb/drivers/usbhid', note: 'qual driver está ligado a esta interface' },
      { cmd: 'cat /sys/module/battery/parameters/cache_time', out: '1000' }
    ] },
    ex: [
      { t: 'Qual driver atende cada interface USB', code: `use std::fs;

for e in fs::read_dir("/sys/bus/usb/devices")?.flatten() {
    let nome = e.file_name().to_string_lossy().to_string();
    if !nome.contains(':') { continue; }               // interfaces têm ":" (ex.: 1-2:1.0)
    let driver = fs::read_link(e.path().join("driver"))
        .ok()
        .and_then(|p| p.file_name().map(|n| n.to_string_lossy().to_string()))
        .unwrap_or_else(|| "(sem driver)".into());
    println!("{nome:12} → {driver}");
}` }
    ],
    key: ['lsmod, modinfo, modprobe (-r).', 'Parâmetros: /etc/modprobe.d e /sys/module/*/parameters.', 'modalias + modules.alias = qual módulo carregar.', 'Symlink `driver` no sysfs diz quem está atendendo.'],
    q: { q: 'Como descobrir qual driver está atendendo um dispositivo?', o: ['Ler o symlink driver no diretório do dispositivo no sysfs', 'Olhar /etc/fstab', 'Usar ping'], a: 0, e: 'Cada dispositivo com driver tem um symlink `driver` apontando para /sys/bus/*/drivers/<nome>.' },
    links: [['man modprobe(8)', 'https://man7.org/linux/man-pages/man8/modprobe.8.html'], ['man modinfo(8)', 'https://man7.org/linux/man-pages/man8/modinfo.8.html']]
  },
  /* 7 — lspci, lsusb, lsblk, lscpu */
  {
    d: `As ferramentas \`ls*\` lêem o sysfs/procfs e formatam para humanos:

- **lspci** — dispositivos PCI/PCIe. \`-nn\` mostra IDs [vendor:device], \`-k\` mostra o driver em uso, \`-v\` detalhes, \`-t\` árvore.
- **lsusb** — USB. \`-t\` árvore com velocidade e driver, \`-v -d 046d:c52b\` descritores completos.
- **lsblk** — dispositivos de bloco e partições. \`-f\` mostra sistema de arquivos; \`-o NAME,SIZE,MODEL,SERIAL,TRAN\` escolhe colunas.
- **lscpu** — arquitetura, núcleos, threads, caches, flags.

Muitas têm saída em JSON (\`lsblk -J\`, \`lscpu -J\`) — ótimo para scripts. Mas para o devdiag, ler o sysfs direto evita depender de ferramentas instaladas.`,
    why: `Na bancada, essas são as primeiras ferramentas para confirmar o que o devdiag reporta. Quando os dois discordam, um deles está lendo errado — e entender de onde cada ferramenta tira os dados ajuda a descobrir qual.`,
    viz: { type: 'terminal', title: 'Inventário rápido da máquina', host: 'voce@lab', cmds: [
      { cmd: 'lspci -nnk -s 00:14.0', out: '00:14.0 USB controller [0c03]: Intel Corporation Alder Lake PCH USB 3.2 xHCI Host Controller [8086:51ed]\n\tSubsystem: Lenovo Device [17aa:22e4]\n\tKernel driver in use: xhci_hcd\n\tKernel modules: xhci_pci' },
      { cmd: 'lsusb -t', out: '/:  Bus 001.Port 001: Dev 001, Class=root_hub, Driver=xhci_hcd/12p, 480M\n    |__ Port 002: Dev 002, If 0, Class=Human Interface Device, Driver=usbhid, 12M\n    |__ Port 003: Dev 003, If 0, Class=Vendor Specific Class, Driver=ftdi_sio, 12M' },
      { cmd: 'lsblk -o NAME,SIZE,MODEL,TRAN', out: 'NAME          SIZE MODEL                   TRAN\nnvme0n1     476.9G SAMSUNG MZVL2512HCJQ    nvme\n├─nvme0n1p1   260M\n└─nvme0n1p2 476.7G' },
      { cmd: 'lscpu | grep -E "Model name|^CPU\\(s\\)|Thread"', out: 'CPU(s):                  16\nModel name:              12th Gen Intel(R) Core(TM) i7-1260P\nThread(s) per core:      2' },
      { cmd: 'lsblk -J -o NAME,SIZE | head -6', out: '{\n   "blockdevices": [\n      {\n         "name": "nvme0n1",\n         "size": "476.9G",', note: 'JSON para scripts' }
    ] },
    ex: [
      { t: 'O equivalente do lsusb lendo o sysfs', code: `use std::fs;

let ler = |p: &std::path::Path, a: &str| fs::read_to_string(p.join(a)).map(|s| s.trim().to_string()).ok();

for e in fs::read_dir("/sys/bus/usb/devices")?.flatten() {
    let p = e.path();
    if let (Some(v), Some(pid)) = (ler(&p, "idVendor"), ler(&p, "idProduct")) {
        let prod = ler(&p, "product").unwrap_or_default();
        let vel = ler(&p, "speed").unwrap_or_default();
        println!("{} {v}:{pid} {prod} ({vel} Mb/s)", e.file_name().to_string_lossy());
    }
}` }
    ],
    key: ['lspci -nnk: IDs e driver; lsusb -t: árvore e velocidade.', 'lsblk -o escolhe colunas; -J dá JSON.', 'Essas ferramentas lêem o sysfs — o devdiag pode ler direto.', 'Use-as para validar o que sua ferramenta reporta.'],
    q: { q: 'Qual opção do lspci mostra o driver do kernel em uso?', o: ['-k', '-t', '-q'], a: 0, e: '`lspci -k` mostra "Kernel driver in use" e "Kernel modules".' },
    links: [['man lspci(8)', 'https://man7.org/linux/man-pages/man8/lspci.8.html'], ['man lsusb(8)', 'https://man7.org/linux/man-pages/man8/lsusb.8.html'], ['man lsblk(8)', 'https://man7.org/linux/man-pages/man8/lsblk.8.html']]
  },
  /* 8 — dmesg e journalctl */
  {
    d: `O kernel escreve mensagens num **ring buffer**: drivers carregando, dispositivos detectados, erros de I/O, resets de USB.

- **dmesg** lê esse buffer. Úteis: \`-T\` (horário legível), \`-w\` (segue ao vivo), \`-l err,warn\` (só níveis), \`--facility kern\`. Pode exigir root (\`kernel.dmesg_restrict\`).
- **journalctl -k** mostra as mesmas mensagens via journal do systemd, **com histórico de boots anteriores**: \`journalctl -k -b -1\` = kernel do boot anterior. Combine com \`--since "10 min ago"\`, \`-p err\` (prioridade), \`-g usb\` (grep), \`-o json\` (estruturado).

Padrões que valem atenção: \`usb X-Y: reset\`, \`I/O error\`, \`ACPI Error\`, \`thermal\`, \`firmware\`.`,
    why: `Quando um teste falha, o kernel quase sempre deixou uma pista no log. Um bom diagnóstico captura as mensagens do kernel **do período do teste** e anexa ao relatório — é o que transforma "falhou" em "falhou porque o dispositivo resetou 3 vezes".`,
    viz: { type: 'terminal', title: 'Caçando pistas no log do kernel', host: 'voce@lab', cmds: [
      { cmd: 'sudo dmesg -T -l err,warn | tail -4', out: '[Tue Dec  2 10:02:11 2026] usb 1-3: device descriptor read/64, error -71\n[Tue Dec  2 10:02:12 2026] usb 1-3: reset full-speed USB device number 3 using xhci_hcd\n[Tue Dec  2 10:05:40 2026] ACPI BIOS Error (bug): Could not resolve symbol [\\_SB.PC00.LPCB.EC0], AE_NOT_FOUND\n[Tue Dec  2 10:07:02 2026] thermal thermal_zone7: failed to read out thermal zone (-61)' },
      { cmd: 'journalctl -k -b -1 -p err --no-pager | tail -2', out: 'dez 01 18:22:03 lab kernel: nvme nvme0: I/O 512 QID 3 timeout, aborting\ndez 01 18:22:33 lab kernel: nvme nvme0: Abort status: 0x0', note: 'erros do kernel no boot ANTERIOR' },
      { cmd: 'journalctl -k --since "10 min ago" -g "usb 1-3"', out: 'dez 02 10:02:11 lab kernel: usb 1-3: device descriptor read/64, error -71\ndez 02 10:02:12 lab kernel: usb 1-3: reset full-speed USB device number 3' },
      { cmd: 'journalctl -k -o json -n 1 | head -c 200', out: '{"_SOURCE_MONOTONIC_TIMESTAMP":"3210548","PRIORITY":"6","MESSAGE":"usb 1-2: new full-speed USB device number 2 using xhci_hcd","_HOSTNAME":"lab",...' }
    ] },
    ex: [
      { t: 'Anexando o log do kernel ao relatório', code: `use std::process::Command;

fn log_kernel_desde(segundos: u32) -> std::io::Result<Vec<String>> {
    let saida = Command::new("journalctl")
        .args(["-k", "--no-pager", "-o", "short-iso", "--since", &format!("-{segundos}s")])
        .output()?;
    let texto = String::from_utf8_lossy(&saida.stdout);
    Ok(texto.lines()
        .filter(|l| ["error", "reset", "fail", "timeout"].iter().any(|p| l.to_lowercase().contains(p)))
        .map(String::from)
        .collect())
}` }
    ],
    key: ['dmesg: ring buffer atual; `-T`, `-w`, `-l err,warn`.', 'journalctl -k: kernel com histórico; `-b -1`, `-p err`, `-g`, `--since`.', 'Procure: reset, error -71, I/O error, timeout, ACPI Error.', 'Capture o log do período do teste no relatório.'],
    q: { q: 'Como ver mensagens do kernel do boot anterior?', o: ['dmesg -1', 'journalctl -k -b -1', 'cat /var/log/boot'], a: 1, e: 'O journal guarda boots anteriores (se persistente); `-b -1` seleciona o anterior.' },
    links: [['man dmesg(1)', 'https://man7.org/linux/man-pages/man1/dmesg.1.html'], ['man journalctl(1)', 'https://man7.org/linux/man-pages/man1/journalctl.1.html']]
  },
  /* 9 — hwmon */
  {
    d: `**hwmon** é a interface padrão do kernel para **sensores**: temperatura, tensão, corrente, potência, ventoinhas. Cada chip vira \`/sys/class/hwmon/hwmonN/\` com:

- \`name\` — o driver (coretemp, k10temp, nvme, acpitz, thinkpad...).
- \`tempX_input\` — temperatura em **miligraus Celsius** (52000 = 52 °C). \`tempX_label\`, \`tempX_max\`, \`tempX_crit\`.
- \`inX_input\` — tensão em **milivolts**.
- \`fanX_input\` — rotação em **RPM**.
- \`powerX_input\` — potência em **microwatts**.

Atenção: o número \`hwmonN\` **muda entre boots**. Identifique pelo arquivo \`name\` (ou pelo device), nunca pelo número fixo. O pacote \`lm-sensors\` (\`sensors\`) mostra tudo formatado.`,
    why: `Teste térmico e de ventoinha é diagnóstico clássico: estressar a CPU e verificar se a temperatura estabiliza abaixo de \`crit\` e se o fan acelera. Tudo isso é leitura de hwmon em loop — e a armadilha do número que muda entre boots pega todo mundo uma vez.`,
    viz: { type: 'tree', title: 'Sensores via hwmon', root: { name: '/sys/class/hwmon', open: true, children: [
      { name: 'hwmon2', open: true, children: [{ name: 'name', content: 'coretemp' }, { name: 'temp1_label', content: 'Package id 0' }, { name: 'temp1_input', content: '52000   ← 52.0 °C' }, { name: 'temp1_max', content: '100000' }, { name: 'temp1_crit', content: '100000' }, { name: 'temp2_label', content: 'Core 0' }, { name: 'temp2_input', content: '49000' }] },
      { name: 'hwmon4', children: [{ name: 'name', content: 'thinkpad' }, { name: 'fan1_input', content: '2870   ← RPM' }] },
      { name: 'hwmon1', children: [{ name: 'name', content: 'nvme' }, { name: 'temp1_input', content: '38850' }, { name: 'temp1_label', content: 'Composite' }] }
    ] } },
    ex: [
      { t: 'Achar sensor pelo nome, não pelo número', code: `use std::fs;
use std::path::PathBuf;

fn hwmon_por_nome(nome: &str) -> Option<PathBuf> {
    fs::read_dir("/sys/class/hwmon").ok()?.flatten().map(|e| e.path()).find(|p| {
        fs::read_to_string(p.join("name")).map(|n| n.trim() == nome).unwrap_or(false)
    })
}

let cpu = hwmon_por_nome("coretemp").ok_or("sem coretemp")?;
let mili: i32 = fs::read_to_string(cpu.join("temp1_input"))?.trim().parse()?;
println!("CPU: {:.1} °C", mili as f32 / 1000.0);` }
    ],
    key: ['hwmonN/ com temp*_input, in*_input, fan*_input, power*_input.', 'Unidades: m°C, mV, RPM, µW.', 'hwmonN muda entre boots: identifique pelo `name`.', '`sensors` (lm-sensors) para conferir.'],
    q: { q: 'temp1_input contém 67500. Qual a temperatura?', o: ['67500 °C', '67,5 °C', '6,75 °C'], a: 1, e: 'Valores em miligraus Celsius: 67500 / 1000 = 67,5 °C.' },
    links: [['Kernel — hwmon sysfs interface', 'https://docs.kernel.org/hwmon/sysfs-interface.html'], ['lm-sensors', 'https://github.com/lm-sensors/lm-sensors']]
  },
  /* 10 — Permissões */
  {
    d: `Por padrão, muitos arquivos de dispositivo são de **root** e de um **grupo** específico. Formas de dar acesso ao devdiag **sem rodar tudo como root**:

1. **Grupos** — adicionar o usuário a \`dialout\` (serial), \`input\`, \`plugdev\`, \`video\`, \`i2c\`... (\`usermod -aG\`, vale após novo login).
2. **Regras udev** — \`MODE\`, \`GROUP\` ou \`TAG+="uaccess"\` (dá acesso ao usuário logado na sessão local).
3. **Capabilities** — permissões finas no binário, ex.: \`setcap cap_net_raw+ep\` para pacotes crus, em vez de setuid root.
4. **Separar privilégios** — um pequeno serviço com privilégio faz só a parte que precisa, e o resto roda como usuário.

Atributos do sysfs: a maioria é legível por todos (\`-r--r--r--\`); alguns são \`0400\` (só root) — por exemplo, números de série em certos dispositivos.`,
    why: `"Funciona com sudo" não é solução para uma ferramenta usada na linha de produção ou por técnicos. Saber dar o acesso mínimo necessário é segurança (fase 08) e também usabilidade: o devdiag deve dizer **qual permissão falta**, não só "permission denied".`,
    viz: { type: 'terminal', title: 'Diagnosticando "Permission denied"', host: 'tecnico@bancada', cmds: [
      { cmd: 'devdiag serial --porta /dev/ttyUSB0', out: 'Erro: permissão negada em /dev/ttyUSB0\nDica: o arquivo pertence ao grupo "dialout"; adicione seu usuário: sudo usermod -aG dialout tecnico', note: 'erro com contexto e solução' },
      { cmd: 'ls -l /dev/ttyUSB0', out: 'crw-rw---- 1 root dialout 188, 0 dez  2 10:02 /dev/ttyUSB0' },
      { cmd: 'id', out: 'uid=1001(tecnico) gid=1001(tecnico) groups=1001(tecnico),46(plugdev)' },
      { cmd: 'ls -l /sys/class/dmi/id/product_serial', out: '-r-------- 1 root root 4096 dez  2 09:14 /sys/class/dmi/id/product_serial', note: 'alguns atributos são só do root' },
      { cmd: 'getcap /usr/local/bin/devdiag', out: '/usr/local/bin/devdiag cap_net_raw=ep', note: 'capability específica em vez de setuid' }
    ] },
    ex: [
      { t: 'Transformando EACCES em mensagem útil', code: `use std::io::ErrorKind;
use std::os::unix::fs::MetadataExt;

fn abrir_dispositivo(caminho: &str) -> Result<std::fs::File, String> {
    std::fs::File::open(caminho).map_err(|e| match e.kind() {
        ErrorKind::PermissionDenied => {
            let gid = std::fs::metadata(caminho).map(|m| m.gid()).unwrap_or(0);
            format!("permissão negada em {caminho} (grupo gid={gid}). \\
                     Adicione seu usuário ao grupo do dispositivo ou crie uma regra udev.")
        }
        ErrorKind::NotFound => format!("{caminho} não existe: o dispositivo está conectado?"),
        _ => format!("erro ao abrir {caminho}: {e}"),
    })
}` }
    ],
    key: ['Prefira grupos e regras udev a rodar como root.', '`TAG+="uaccess"` dá acesso ao usuário da sessão local.', 'Capabilities > setuid root.', 'Mensagens de erro devem dizer qual permissão falta.'],
    q: { q: 'Qual a forma mais segura de dar acesso a /dev/ttyUSB0 para um técnico?', o: ['Rodar o devdiag sempre com sudo', 'Adicionar o usuário ao grupo dialout (ou regra udev)', 'chmod 777 em /dev'], a: 1, e: 'Princípio do menor privilégio: só o acesso necessário, ao dispositivo necessário.' },
    links: [['man capabilities(7)', 'https://man7.org/linux/man-pages/man7/capabilities.7.html'], ['man udev(7)', 'https://man7.org/linux/man-pages/man7/udev.7.html']]
  }
  ];
})();
