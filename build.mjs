import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const here = new URL('.', import.meta.url), output = process.argv[2] ? pathToFileURL(process.argv[2]) : new URL('../Le voyage d\'une goutte d\'eau.html', here);
const bundle = await build({ entryPoints: [new URL('src/main.js', here).pathname].map(decodeURIComponent), bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, legalComments: 'inline', loader: { '.lumiere': 'binary', '.webp': 'binary' } });
const [template, style] = await Promise.all(['src/template.html', 'src/style.css'].map((f) => readFile(new URL(f, here), 'utf8')));
const script = bundle.outputFiles[0].text.replaceAll('</script', '<\\/script');
const html = template.replace('/*STYLE*/', () => style).replace('/*SCRIPT*/', () => script);
await mkdir(new URL('.', output), { recursive: true });
await writeFile(output, html);
console.log(`Écrit : ${decodeURIComponent(output.pathname)} (${Math.round(html.length / 1024)} Ko)`);
