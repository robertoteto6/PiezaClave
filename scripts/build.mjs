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
      // La vista 3D (Three.js) no va en el HTML portable sin conexión:
      // el botón queda visible y al abrirla se muestra el aviso de no
      // disponible; el configurador funciona igual.
      builder.onResolve({filter:/(^|\/)viewer\.js(\?|$)/},()=>({path:'builder3d-viewer-stub',namespace:'portable-stub'}));
      builder.onLoad({filter:/.*/,namespace:'portable-stub'},()=>({
        contents:'export function createViewer(){throw new Error("Vista 3D no incluida en el HTML portable");}',
        loader:'js'}));
    }}]})
]);
// La versión portátil incluye también los recursos visuales y la licencia de la fuente.
let portableCss=css;
for(const [file,mime] of [['logo-fondo.svg','image/svg+xml'],['piezas.webp','image/webp'],['manrope.woff2','font/woff2']]){
  const bytes=await readFile(new URL('public/'+file,root));
  portableCss=portableCss.replaceAll('url("/'+file+'")','url("data:'+mime+';base64,'+bytes.toString('base64')+'")');
}
portableCss+='\n/* '+await read('public/manrope-OFL.txt')+' */';
// El logo de la cabecera y el favicon tampoco pueden depender de un archivo
// externo en la versión portátil: se incrustan como data URI.
const brandData={};
for(const file of ['favicon.svg','logo.svg','logo-wordmark.svg']){
  const bytes=await readFile(new URL('public/'+file,root));
  brandData[file]='data:image/svg+xml;base64,'+bytes.toString('base64');
}
const cssTag=/<link rel="stylesheet" href="\/style\.css(?:\?v=[0-9.]+)?">/;
const appTag=/  <script type="module" src="\/app\.js(?:\?v=[0-9.]+)?"><\/script>/;
if(!cssTag.test(template)||!appTag.test(template))throw Error('La plantilla no contiene los puntos de inserción esperados.');
const html=template
  .replaceAll('"/favicon.svg?v=real1"','"'+brandData['favicon.svg']+'"')
  .replaceAll('"/favicon.svg"','"'+brandData['favicon.svg']+'"')
  .replaceAll('"/logo.svg?v=real1"','"'+brandData['logo.svg']+'"')
  .replaceAll('"/logo-wordmark.svg?v=real1"','"'+brandData['logo-wordmark.svg']+'"')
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
