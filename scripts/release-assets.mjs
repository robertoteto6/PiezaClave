import {execFileSync} from 'node:child_process';
import {readFile, readdir, writeFile} from 'node:fs/promises';

const root=new URL('../',import.meta.url);
const read=name=>readFile(new URL(name,root),'utf8');
const parts=JSON.parse(await read('package.json')).version.match(/^(\d+)\.(\d{1,2})\.0$/);
if(!parts)throw Error('La versión del paquete debe ser X.Y.0.');
const release=parts[1]+'.'+parts[2].padStart(2,'0');
const publicFiles=await readdir(new URL('public/',root));
const files=['index.html',...publicFiles.filter(name=>name.endsWith('.js'))];
for(const file of files){
  const path='public/'+file;
  const before=await read(path);
  const after=file==='index.html'
    ? before.replace(/((?:href|src)="\/(?:style\.css|app\.js|pwa\.js))(?:\?v=[0-9.]+)?"/g,'$1?v='+release+'"')
        .replace(/(<link rel="modulepreload" href="\/[a-z][a-z0-9-]*\.js)(?:\?v=[0-9.]+)?(")/g,'$1?v='+release+'$2')
        .replace(/(<footer>[^\n]*<span>)v[0-9.]+ ·/,'$1v'+release+' ·')
    : before.replace(/((?:\bfrom\s+|\bimport\s*\(\s*)['"]\.\/[a-z][a-z0-9-]*\.js)(?:\?v=[0-9.]+)?(['"])/g,'$1?v='+release+'$2');
  if(after!==before)await writeFile(new URL(path,root),after);
}
execFileSync(process.execPath,['scripts/component-pages.mjs','--write'],{cwd:root});
console.log('Recursos web sincronizados: v'+release);
