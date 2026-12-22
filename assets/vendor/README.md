# Bibliotecas de terceiros

Copiadas sem alteração dos pacotes npm, para funcionar offline e sem depender de CDN.
Usadas pela aba Flashcards (importador do Anki e exibição segura das cartas).

| Arquivo | Pacote | Versão | Licença |
|---|---|---|---|
| jszip.min.js | jszip | 3.10.1 | MIT ou GPL-3.0 (ver LICENSE-jszip.md) |
| sql-wasm.js, sql-wasm.wasm | sql.js | 1.10.3 | MIT |
| fzstd.min.js | fzstd (umd/index.js) | 0.1.1 | MIT |
| purify.min.js | dompurify | 3.1.6 | MPL-2.0 ou Apache-2.0 |

## Pacotes gerados

Montados com esbuild a partir de `tools/bundle` (versões exatas em `tools/bundle/package-lock.json`) e carregados só na aba Notas.

| Pasta | Conteúdo | Versão | Licença |
|---|---|---|---|
| editor/ | TipTap (com ProseMirror) | 3.35.3 | MIT |
| editor/ | KaTeX (código, CSS e fontes) | 0.19 | MIT (fontes: OFL-1.1) |
| editor/ | lowlight e highlight.js | 3.3 e 11 | MIT e BSD-3-Clause |
| draw/ | Excalidraw | 0.18.1 | MIT (fontes: OFL-1.1) |
| draw/ | React e React DOM | 18.3.1 | MIT |
