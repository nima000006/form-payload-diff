import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const results = await build({ entryPoints: ['src/demo.ts'], bundle: true, minify: true,
  format: 'iife', target: 'es2022', write: false, legalComments: 'none' });
const template = await readFile('src/preview.html', 'utf8');
if (!template.includes('/* bundled demo */')) throw Error('Missing build marker.');
await mkdir('dist', { recursive: true });
await writeFile('dist/form-payload-diff.html', template.replace('/* bundled demo */', () =>
  results.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')));
await build({ entryPoints: ['src/diff.ts'], platform: 'neutral', format: 'esm',
  outfile: 'dist/diff.js', target: 'es2022' });
console.log('Built standalone HTML and reusable ESM helper.');
