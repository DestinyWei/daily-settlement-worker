import fs from 'node:fs';
import {build} from 'esbuild';
const read=s=>fs.readFileSync(s,'utf8');
await build({stdin:{contents:'const UI='+JSON.stringify(read('src/ui.html'))+';\n'+read('src/worker.js').split('export {handle,tick,day,units,show};')[0],resolveDir:process.cwd(),sourcefile:'worker-entry.js'},platform:'browser',target:'es2022',bundle:true,format:'esm',outfile:'worker.js',legalComments:'inline',minify:true});
fs.writeFileSync('worker.js',read('worker.js').replace(/[ \t]+$/gm,''));
