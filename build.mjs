import fs from 'node:fs';
import {build} from 'esbuild';
const read=s=>fs.readFileSync(s,'utf8');
await build({
 stdin:{contents:`import {connect} from 'cloudflare:sockets';
 import {makeWorker} from './src/worker.js';
 export default makeWorker(connect);`,resolveDir:process.cwd(),sourcefile:'worker-entry.js'},
 define:{UI:JSON.stringify(read('src/ui.html'))},
 external:['cloudflare:sockets'],platform:'browser',target:'es2022',
 bundle:true,format:'esm',outfile:'worker.js',legalComments:'inline',minify:true
});
fs.writeFileSync('worker.js',read('worker.js').replace(/[ \t]+$/gm,''));
