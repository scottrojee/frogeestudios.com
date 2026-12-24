// Joins shell.html + js/*.js into santa/index.html.   node _src/santa/build.mjs
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), out = join(here, '..', '..', process.argv[2] || 'santa');   // a folder name after the command builds a trial copy there
const js = readdirSync(join(here, 'js')).filter(f => f.endsWith('.js')).sort().map(f => `// ---- ${f}\n` + readFileSync(join(here, 'js', f), 'utf8')).join('\n');
if (/<\/script/i.test(js)) throw new Error('a script file contains a closing script tag');
new Function(js); // stop on a syntax error
const html = readFileSync(join(here, 'shell.html'), 'utf8').replace('/*GAME*/', () => `(()=>{'use strict';\n${js}\n})();`);
mkdirSync(out, { recursive: true }); writeFileSync(join(out, 'index.html'), html); console.log('santa/index.html', html.length);
