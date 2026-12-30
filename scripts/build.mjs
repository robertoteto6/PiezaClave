import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {faviconIcoBase64,faviconPng180Base64,faviconPng192Base64} from './favicon.mjs';
const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');
const [rawTemplate,css,js]=await Promise.all([
  read('public/index.html'),read('public/style.css'),
  build({entryPoints:[fileURLToPath(new URL('public/app.js',root))],bundle:true,write:false,format:'iife',minify:true,target:'es2022',
    plugins:[{name:'precios-solo-en-la-web',setup(builder){
      builder.onLoad({filter:/[/\\]public[/\\]price-data\.js$/},()=>({contents:'export const publishedPrices=Object.freeze([]);',loader:'js'}));
      // Sin descargas no hay nada que reintentar.
      builder.onLoad({filter:/[/\\]public[/\\]price-view\.js$/},async({path})=>({contents:(await readFile(path,'utf8')).replace('import(retryUrl)','null'),loader:'js'}));
      // Las fotos de producto se enlazan desde el CDN de Icecat en la web;
      // la exportación sin conexión no carga recursos remotos.
      builder.onLoad({filter:/[/\\]public[/\\]real-image(?:-[a-z]+)?-data\.js$/},()=>({contents:'export const realImages=Object.freeze({});',loader:'js'}));
      builder.onLoad({filter:/[/\\]public[/\\]photo-covers\.js$/},()=>({contents:'export const withCovers=images=>images;export const hydratePhotos=()=>{};',loader:'js'}));
    }}]})
]);
const template=rawTemplate.replace(/\r\n/g,'\n');
// La versión portátil incluye también los recursos visuales y la licencia de la fuente.
let portableCss=css;
for(const [file,mime] of [['torre-tematica.svg','image/svg+xml'],['piezas.webp','image/webp'],['torre-movil.webp','image/webp'],['piezas-movil.webp','image/webp'],['manrope.woff2','font/woff2']]){
  const bytes=await readFile(new URL('public/'+file,root));
  portableCss=portableCss.replaceAll('url("/'+file+'")','url("data:'+mime+';base64,'+bytes.toString('base64')+'")');
}
portableCss+='\n/* '+await read('public/manrope-OFL.txt')+' */';
// El logo de la cabecera y el favicon tampoco pueden depender de un archivo
// externo en la versión portátil: se incrustan como data URI.
const brandData={};
for(const file of ['logo.svg','logo-wordmark.svg']){
  const bytes=await readFile(new URL('public/'+file,root));
  brandData[file]='data:image/svg+xml;base64,'+bytes.toString('base64');
}
const cssTag=/<link rel="stylesheet" href="\/style\.css(?:\?v=[0-9.]+)?">/;
const appTag=/ {2}<script type="module" src="\/app\.js(?:\?v=[0-9.]+)?"><\/script>/;
if(!cssTag.test(template)||!appTag.test(template))throw Error('La plantilla no contiene los puntos de inserción esperados.');
const html=template
  .replace(/ {2}<!-- PWA -->[\s\S]*?<!-- \/PWA -->\n/,'')
  .replaceAll('"/favicon.ico"','"data:image/x-icon;base64,'+faviconIcoBase64.replace(/\s/g,'')+'"')
  .replaceAll('"/favicon.png"','"data:image/png;base64,'+faviconPng192Base64.replace(/\s/g,'')+'"')
  .replaceAll('"/apple-touch-icon.png"','"data:image/png;base64,'+faviconPng180Base64.replace(/\s/g,'')+'"')
  .replaceAll('"/logo.svg?v=real3"','"'+brandData['logo.svg']+'"')
  .replaceAll('"/logo-wordmark.svg?v=real3"','"'+brandData['logo-wordmark.svg']+'"')
  .replace(/ {2}<!-- En el móvil la torre[^\n]*-->\n/,'')
  .replace(/ {2}<!-- Módulos de datos de segundo nivel:[\s\S]*?-->\n/,'')
  .replace(/ {2}<link rel="(?:preload|modulepreload|preconnect)" [^>]+>\n?/g,'')
  .replace(/<a class="part-index-link"[^>]+>[^<]+<\/a>/,'')
  // La versión sin servidor tampoco carga medición ni publicidad: fuera el
  // Consent Mode, el snippet de GTM (y su noscript), el aviso y la reapertura.
  .replace(/ {2}<!-- Consent Mode v2[\s\S]*?<!-- \/Consent Mode v2 -->\n/,'')
  .replace(/ {2}<!-- Google Tag Manager -->\n {2}<script>[\s\S]*?<\/script>\n {2}<!-- End Google Tag Manager -->\n/,'')
  .replace(/ {2}<!-- Google Tag Manager \(noscript\) -->[\s\S]*?<!-- End Google Tag Manager \(noscript\) -->\n/,'')
  .replace(/ {2}<section class="consent-banner"[\s\S]*?<\/section>\n/,'')
  .replace(/ {2}<!-- Google AdSense[^>]*-->\n {2}<script async src="https:\/\/pagead2\.googlesyndication\.com[^>]+><\/script>\n/,'')
  .replace(/<button type="button" class="consent-reopen"[^>]*>Privacidad y cookies<\/button>/,'')
  // Las páginas de confianza viven en la web: en file:/// una ruta absoluta
  // apuntaría a la raíz del disco, así que se enlaza su URL canónica.
  .replace(/href="\/(sobre-nosotros|contacto|aviso-legal|afiliacion|cookies|privacidad|cuello-de-botella)\/"/g,'href="https://piezaclavepc.es/$1/"')
  .replace(cssTag,()=>'<style>'+portableCss+'</style>')
  .replace(appTag,'')
  .replace('</body>',()=>'<script>'+js.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>\n</body>');
await mkdir(new URL('dist/',root),{recursive:true});
// Se escribe aparte y se renombra: varias pruebas construyen a la vez y ninguna
// debe leer un archivo a medias.
const partial=new URL('dist/PiezaClave.'+process.pid+'.tmp',root);
await writeFile(partial,html);
await rename(partial,new URL('dist/PiezaClave.html',root));
console.log('Vista sin servidor: dist/PiezaClave.html');
