// Joins js/*.js (in name order) into one script inside shell.html and writes ../../frog/index.html.
// The pieces share one scope: they are fragments of a single script, not modules.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const files = readdirSync(join(here, 'js')).filter(f => f.endsWith('.js')).sort();
const js = files.map(f => `// ===== ${f} =====\n` + readFileSync(join(here, 'js', f), 'utf8').replace(/\r\n/g, '\n').trimEnd()).join('\n\n');
const shell = readFileSync(join(here, 'shell.html'), 'utf8').replace(/\r\n/g, '\n');
if (!shell.includes('/*__JS__*/')) throw new Error('shell.html has no /*__JS__*/ marker');
const out = shell.replace('/*__JS__*/', () => js);
const target = join(here, '..', '..', 'frog', 'index.html');
writeFileSync(target, out);
writeFileSync(join(here, 'bundle.js'), `(() => {\n'use strict';\n${js}\n})();\n`);
console.log(`built ${target} (${(out.length / 1024).toFixed(1)} KB from ${files.length} files)`);
