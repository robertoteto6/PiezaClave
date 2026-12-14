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
      // Las fotos de producto se enlazan desde el CDN de Icecat en la web;
      // la exportación sin conexión no carga recursos remotos.
      builder.onLoad({filter:/[/\\]public[/\\]real-image-data\.js$/},()=>({contents:'export const realImages=Object.freeze({});',loader:'js'}));
    }}]})
]);
// La versión portátil incluye también los recursos visuales y la licencia de la fuente.
let portableCss=css;
for(const [file,mime] of [['logo-fondo.svg','image/svg+xml'],['piezas.webp','image/webp'],['manrope.woff2','font/woff2']]){
  const bytes=await readFile(new URL('public/'+file,root));
  portableCss=portableCss.replaceAll('url("/'+file+'")','url("data:'+mime+';base64,'+bytes.toString('base64')+'")');
}
portableCss+='\n/* '+await read('public/manrope-OFL.txt')+' */';
const cssTag=/<link rel="stylesheet" href="\/style\.css(?:\?v=[0-9.]+)?">/;
const appTag=/  <script type="module" src="\/app\.js(?:\?v=[0-9.]+)?"><\/script>/;
if(!cssTag.test(template)||!appTag.test(template))throw Error('La plantilla no contiene los puntos de inserción esperados.');
const html=template
  .replace(/  <!-- Módulos de datos de segundo nivel:[\s\S]*?-->\n/,'')
  .replace(/  <link rel="(?:preload|modulepreload|preconnect)" [^>]+>\n?/g,'')
  .replace(/<a class="part-index-link"[^>]+>[^<]+<\/a>/,'')
  .replace(/  <!-- Google AdSense -->\n  <script async src="https:\/\/pagead2\.googlesyndication\.com[^>]+><\/script>\n/,'')
  .replace(cssTag,()=>'<style>'+portableCss+'</style>')
  .replace(appTag,'')
  .replace('</body>',()=>'<script>'+js.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>\n</body>');
await mkdir(new URL('dist/',root),{recursive:true});
await writeFile(new URL('dist/PiezaClave.html',root),html);
console.log('Vista sin servidor: dist/PiezaClave.html');
