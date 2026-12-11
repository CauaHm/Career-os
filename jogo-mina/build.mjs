// Gera index.html único (funciona offline, abrindo direto o arquivo)
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = readFileSync('src/template.html', 'utf8').replace('<!--BUNDLE-->', () => `<script>${js}</script>`);
writeFileSync('index.html', html);
console.log('ok', (html.length / 1024).toFixed(0) + ' KB');
