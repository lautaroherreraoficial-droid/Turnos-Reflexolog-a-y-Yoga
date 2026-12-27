// Empaqueta todo en un unico HTML que anda sin internet: dist/PampaVFR.html
import { build } from 'esbuild'; import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs'; import { createServer } from 'node:http';
const min = !process.argv.includes('--debug');
const r = await build({ entryPoints: ['src/main.js'], bundle: true, write: false, format: 'iife', target: 'es2022', minify: min, loader: { '.png': 'dataurl', '.css': 'text', '.html': 'text' }, legalComments: 'none', logLevel: 'warning' });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script'), html = readFileSync('src/index.html', 'utf8').replace('/*ESTILO*/', () => readFileSync('src/ui/estilo.css', 'utf8')).replace('/*CODIGO*/', () => js);
mkdirSync('dist', { recursive: true }); writeFileSync('dist/PampaVFR.html', html); console.log('dist/PampaVFR.html', (statSync('dist/PampaVFR.html').size / 1048576).toFixed(2), 'MB');
if (process.argv.includes('--servir')) createServer((q, s) => { s.setHeader('content-type', 'text/html; charset=utf-8'); s.end(readFileSync('dist/PampaVFR.html')); }).listen(8099, () => console.log('http://localhost:8099'));
