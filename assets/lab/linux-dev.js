/* Laboratório da fase 04 — exercícios práticos com testes. */
(window.CareerLabData = window.CareerLabData || {})['linux-dev'] = [
  {
    id: 'lx-udev', t: 4, lang: 'text', file: '99-devdiag.rules', title: 'Regra udev para o pendrive de testes',
    desc: 'A bancada usa um pendrive de testes com **vendor `0951`** e **product `1666`**. Escreva uma regra udev que, quando um dispositivo de **bloco** desse modelo aparecer:\n\n- crie o link `/dev/devdiag-<nome do kernel>` (use `%k`);\n- dê permissão `0660` ao grupo `plugdev`.\n\nLembre: `==` compara, `=`/`+=` atribui. Atributos de dispositivos pais usam `ATTRS{...}`.',
    starter: `# /etc/udev/rules.d/99-devdiag.rules
`,
    solution: `SUBSYSTEM=="block", ATTRS{idVendor}=="0951", ATTRS{idProduct}=="1666", SYMLINK+="devdiag-%k", MODE="0660", GROUP="plugdev"`,
    hint: 'Uma linha só: `SUBSYSTEM=="block", ATTRS{idVendor}=="0951", ATTRS{idProduct}=="1666", SYMLINK+="devdiag-%k", MODE="0660", GROUP="plugdev"`.',
    tests: [
      { n: 'casa o subsistema block', re: 'SUBSYSTEM\\s*==\\s*"block"' },
      { n: 'casa o vendor 0951', re: 'ATTRS\\{idVendor\\}\\s*==\\s*"0951"' },
      { n: 'casa o product 1666', re: 'ATTRS\\{idProduct\\}\\s*==\\s*"1666"' },
      { n: 'cria o link devdiag-%k', re: 'SYMLINK\\s*\\+=\\s*"devdiag-%k"' },
      { n: 'permissão 0660 para plugdev', re: '(?=[\\s\\S]*MODE\\s*=\\s*"0660")(?=[\\s\\S]*GROUP\\s*=\\s*"plugdev")' },
      { n: 'não usa = no lugar de == nas condições', re: '(SUBSYSTEM|ATTRS\\{id(Vendor|Product)\\})\\s*=(?!=)', not: true }
    ]
  },
  {
    id: 'lx-comandos', t: 7, lang: 'text', file: 'investigar.sh', title: 'Investigar um dispositivo sem driver',
    desc: 'Um adaptador de rede PCI não funciona. Escreva os comandos (um por linha) para:\n\n1. listar os dispositivos PCI **mostrando o driver em uso** de cada um;\n2. ver as mensagens do kernel **só com erros e avisos**;\n3. ver a árvore USB com a velocidade das portas (para comparar com um adaptador USB).',
    starter: `# um comando por linha
`,
    solution: `lspci -k
journalctl -k -p warning
lsusb -t`,
    hint: '`lspci -k`, `journalctl -k -p warning` (ou `dmesg --level=err,warn`) e `lsusb -t`.',
    tests: [
      { n: 'lspci com o driver (-k)', re: '^\\s*(sudo\\s+)?lspci\\b[^\\n]*\\s-[a-zA-Z]*k' },
      { n: 'log do kernel filtrado por erros/avisos', re: '^\\s*(sudo\\s+)?(journalctl\\b[^\\n]*-k[^\\n]*-p\\s*(warning|warn|err|4|3)|journalctl\\b[^\\n]*-p\\s*(warning|warn|err|4|3)[^\\n]*-k|dmesg\\b[^\\n]*--level[= ](err|warn))' },
      { n: 'árvore USB (lsusb -t)', re: '^\\s*(sudo\\s+)?lsusb\\s+-t\\b' }
    ]
  },
  {
    id: 'lx-uevent', t: 3, lang: 'rust', file: 'uevent.rs', title: 'Ler o arquivo uevent',
    desc: 'O arquivo `uevent` de um `power_supply` traz várias linhas `CHAVE=valor`. Implemente `ler_uevent`, que devolve um `HashMap` com as chaves **sem o prefixo `POWER_SUPPLY_`**.\n\nIgnore linhas vazias ou sem `=`. Valores podem conter `=` (só a primeira separa).',
    starter: `use std::collections::HashMap;

pub fn ler_uevent(conteudo: &str) -> HashMap<String, String> {
    todo!()
}`,
    solution: `use std::collections::HashMap;

pub fn ler_uevent(conteudo: &str) -> HashMap<String, String> {
    conteudo
        .lines()
        .filter_map(|l| l.split_once('='))
        .map(|(k, v)| (k.trim().trim_start_matches("POWER_SUPPLY_").to_string(), v.trim().to_string()))
        .collect()
}`,
    hint: '`lines()` → `filter_map(|l| l.split_once(\'=\'))` → `map` com `trim_start_matches("POWER_SUPPLY_")` → `collect()`.',
    tests: [
      { n: 'lê e remove o prefixo', c: `let m = ler_uevent("POWER_SUPPLY_NAME=BAT0\\nPOWER_SUPPLY_CAPACITY=79\\n");
assert_eq!(m.get("NAME").map(String::as_str), Some("BAT0"));
assert_eq!(m.get("CAPACITY").map(String::as_str), Some("79"));` },
      { n: 'ignora linhas inválidas', c: `let m = ler_uevent("\\nlixo\\nPOWER_SUPPLY_STATUS=Charging\\n");
assert_eq!(m.len(), 1);` },
      { n: 'valor com = dentro', c: `let m = ler_uevent("POWER_SUPPLY_MODEL_NAME=X=1");
assert_eq!(m["MODEL_NAME"], "X=1");` }
    ]
  },
  {
    id: 'lx-hwmon', t: 9, lang: 'rust', file: 'hwmon.rs', title: 'Temperaturas do hwmon',
    desc: 'Os arquivos `temp*_input` do hwmon trazem **miligraus Celsius** como texto (ex.: `"52000\\n"`).\n\n1. `para_celsius` converte o texto para `f32` em °C (`None` se inválido).\n2. `mais_quente` recebe pares `(sensor, texto)` e devolve o nome e a temperatura do mais quente, ignorando leituras inválidas.',
    starter: `pub fn para_celsius(texto: &str) -> Option<f32> {
    todo!()
}

pub fn mais_quente<'a>(leituras: &[(&'a str, &str)]) -> Option<(&'a str, f32)> {
    todo!()
}`,
    solution: `pub fn para_celsius(texto: &str) -> Option<f32> {
    texto.trim().parse::<i64>().ok().map(|m| m as f32 / 1000.0)
}

pub fn mais_quente<'a>(leituras: &[(&'a str, &str)]) -> Option<(&'a str, f32)> {
    leituras
        .iter()
        .filter_map(|&(nome, txt)| para_celsius(txt).map(|c| (nome, c)))
        .max_by(|a, b| a.1.total_cmp(&b.1))
}`,
    hint: 'Parse como inteiro (pode ser negativo) e divida por 1000. Para o máximo de `f32`, use `max_by(|a, b| a.1.total_cmp(&b.1))`.',
    tests: [
      { n: 'converte miligraus', c: `assert_eq!(para_celsius("52000\\n"), Some(52.0));
assert_eq!(para_celsius("-5500"), Some(-5.5));` },
      { n: 'texto inválido', c: `assert_eq!(para_celsius("N/A"), None);` },
      { n: 'acha o mais quente', c: `let r = mais_quente(&[("cpu", "61000"), ("nvme", "70500"), ("acpitz", "erro")]);
assert_eq!(r, Some(("nvme", 70.5)));` },
      { n: 'sem leituras válidas', c: `assert_eq!(mais_quente(&[("x", "?")]), None);` }
    ]
  }
];
