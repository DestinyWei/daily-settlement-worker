import fs from 'node:fs';
const read=s=>fs.readFileSync(s,'utf8');
const js='// Generated with node build.mjs. Single ES module, no runtime packages.\nconst UI='+JSON.stringify(read('src/ui.html'))+';\n'+read('src/worker.js');
fs.writeFileSync('worker.js',js);
