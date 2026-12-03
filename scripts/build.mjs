import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');
const [template,css,js]=await Promise.all([
  read('public/index.html'),read('public/style.css'),
  build({entryPoints:[fileURLToPath(new URL('public/app.js',root))],bundle:true,write:false,format:'iife',minify:true,target:'es2022'})
]);
const html=template
  .replace('<link rel="stylesheet" href="/style.css">',()=>'<style>'+css+'</style>')
  .replace('  <script type="module" src="/app.js"></script>','')
  .replace('</body>',()=>'<script>'+js.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>\n</body>');
if(html===template||html.includes('src="/app.js"'))throw Error('La plantilla no contiene los puntos de inserción esperados.');
await mkdir(new URL('dist/',root),{recursive:true});
await writeFile(new URL('dist/PC-Gaming-ES-Demo.html',root),html);
console.log('Vista sin servidor: dist/PC-Gaming-ES-Demo.html');
