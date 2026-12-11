import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');
const [template,css,js]=await Promise.all([
  read('public/index.html'),read('public/style.css'),
  build({entryPoints:[fileURLToPath(new URL('public/app.js',root))],bundle:true,write:false,format:'iife',minify:true,target:'es2022',
    plugins:[{name:'precios-solo-en-la-web',setup(builder){
      builder.onLoad({filter:/[/\\]public[/\\]price-data\.js$/},()=>({contents:'export const publishedPrices=Object.freeze([]);',loader:'js'}));
    }}]})
]);
const cssTag=/<link rel="stylesheet" href="\/style\.css(?:\?v=[0-9.]+)?">/;
const appTag=/  <script type="module" src="\/app\.js(?:\?v=[0-9.]+)?"><\/script>/;
const adsenseTag=/  <!-- Google AdSense -->\n  <script async src="https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?client=[^"]+"\n     crossorigin="anonymous"><\/script>\n/;
if(!cssTag.test(template)||!appTag.test(template))throw Error('La plantilla no contiene los puntos de inserción esperados.');
const html=template
  .replace(cssTag,()=>'<style>'+css+'</style>')
  .replace(appTag,'')
  .replace(adsenseTag,'')
  .replace('</body>',()=>'<script>'+js.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>\n</body>');
await mkdir(new URL('dist/',root),{recursive:true});
await writeFile(new URL('dist/PiezaClave.html',root),html);
console.log('Vista sin servidor: dist/PiezaClave.html');
