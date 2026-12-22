/* Gera assets/vendor/{editor,draw}. Só é preciso rodar para atualizar as bibliotecas:
   cd tools/bundle && npm install && npm run build */
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync, readdirSync } from 'node:fs';
const out = '../../assets/vendor';
const define = { 'process.env.NODE_ENV': '"production"', 'process.env.IS_PREACT': '"false"', 'import.meta.env': '{}' };
rmSync(`${out}/editor`, { recursive: true, force: true });
rmSync(`${out}/draw`, { recursive: true, force: true });
/* Importar diagramas Mermaid traria ~2 MB e não é usado aqui. */
const noMermaid = { name: 'no-mermaid', setup(b) {
  b.onResolve({ filter: /mermaid-to-excalidraw/ }, () => ({ path: 'mermaid', namespace: 'stub' }));
  b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const parseMermaidToExcalidraw = async () => { throw new Error("Mermaid indisponível"); };' }));
} };
/* Só português e inglês (o inglês já vem embutido). */
const onlyPt = { name: 'only-pt', setup(b) {
  b.onLoad({ filter: /dist\/prod\/locales\/.*\.js$/ }, a => (/locales\/(pt-BR|en)/.test(a.path) ? null : { contents: 'export default {};' }));
} };
const base = { bundle: true, minify: true, define, target: 'es2022', legalComments: 'none', logLevel: 'warning', conditions: ['production'] };
await build({ ...base, entryPoints: ['editor.entry.js'], outfile: `${out}/editor/editor.js`, format: 'iife' });
await build({ ...base, entryPoints: ['katex/dist/katex.min.css'], outfile: `${out}/editor/katex.css`, loader: { '.woff2': 'file', '.woff': 'empty', '.ttf': 'empty' }, assetNames: 'fonts/[name]' });
await build({ ...base, entryPoints: { draw: 'draw.entry.jsx' }, outdir: `${out}/draw`, format: 'esm', splitting: true, chunkNames: 'c/[hash]', plugins: [noMermaid, onlyPt], loader: { '.woff2': 'file' }, assetNames: 'fonts/[name]' });
/* Fontes do Excalidraw (sem a Xiaolai, chinesa, de ~12 MB). */
const src = 'node_modules/@excalidraw/excalidraw/dist/prod/fonts';
mkdirSync(`${out}/draw/fonts`, { recursive: true });
for (const f of readdirSync(src)) if (f !== 'Xiaolai') cpSync(`${src}/${f}`, `${out}/draw/fonts/${f}`, { recursive: true });
