import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {brotliCompressSync,gzipSync,constants} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {icons} from './scripts/favicon.mjs';
const resources = new Map([
  ['/manifest.webmanifest',['manifest.webmanifest','application/manifest+json']],
  ['/icon-512.png',['icon-512.png','image/png']],
  ['/pwa.js',['pwa.js','text/javascript']], ['/sw.js',['sw.js','text/javascript']],
  ['/logo-fondo.svg',['logo-fondo.svg','image/svg+xml']], ['/torre.webp',['torre.webp','image/webp']], ['/torre-tematica.svg',['torre-tematica.svg','image/svg+xml']], ['/piezas.webp',['piezas.webp','image/webp']], ['/piezas-movil.webp',['piezas-movil.webp','image/webp']], ['/torre-movil.webp',['torre-movil.webp','image/webp']],
  ['/manrope.woff2',['manrope.woff2','font/woff2']], ['/manrope-OFL.txt',['manrope-OFL.txt','text/plain']],
  ['/', ['index.html','text/html']], ['/style.css',['style.css','text/css']],
  ['/static.css',['static.css','text/css']],
  ['/bottleneck.css',['bottleneck.css','text/css']],
  ['/robots.txt',['robots.txt','text/plain']], ['/ads.txt',['ads.txt','text/plain']], ['/sitemap.xml',['sitemap.xml','application/xml']], ['/buscador.json',['buscador.json','application/json']],
  ['/favicon.svg',['favicon.svg','image/svg+xml']], ['/logo.svg',['logo.svg','image/svg+xml']],
  ['/logo-wordmark.svg',['logo-wordmark.svg','image/svg+xml']], ['/og-piezaclave.svg',['og-piezaclave.svg','image/svg+xml']], ['/og-piezaclave.png',['og-piezaclave.png','image/png']], ['/favicon.ico',['favicon.ico','image/x-icon']],
  ['/og-image.png',['og-image.png','image/png']], ['/apple-touch-icon.png',['apple-touch-icon.png','image/png']], ['/favicon.png',['favicon.png','image/png']],
  ['/404.html',['404.html','text/html']],
  ...['app','analytics','gaming','gaming-view','gaming-data','gaming-campaigns','cpu-gaming','cpu-gaming-data','change-trial','personal-budget','budget-view','builder-common','price-view','price-data','dom-utils','upgrade-view','real-photo-view','photo-framing','photo-viewer','photo-covers','real-price-view','quick-search-view','shopping-list-view','conflict-fix','guided-build','bought-parts','priced-alternatives','total-bar','modal-back','fit-for','output-actions','build-text','gpu-models','gpu-summary-data','part-facts','play-view','saved-builds-view','comparison-view','catalog-cards-view','build-summary-view','presets-view','example-builds','budget-proposal','gaming-proposal','price-delta','upgrade-easy','performance-compare','bottleneck','bottleneck-page','compare-summary','static-page','assembly-guide','share-view','shared-build-view','fit-summary','games-view','search-intent','search-help','build-file-view','build-difference','tab-sync','build-name','budget-start-view','replacement-view','catalog-filters-view','card-focus','real-catalog','real-catalog-core','cover-parts','real-spec-overlay-2026-12-29','real-spec-overlay-2026-12-29-tarde','real-cpu-data','real-gpu-data','real-board-data','real-ram-data','real-ssd-data','real-psu-data','real-case-data','real-cooler-data','real-image-data','real-image-cpu-data','real-image-gpu-data','real-image-board-data','real-image-ram-data','real-image-ssd-data','real-image-psu-data','real-image-case-data','real-image-cooler-data'].map(name=>['/'+name+'.js',[name+'.js','text/javascript']])
]);
// Páginas estáticas generadas por scripts/generate-static.mjs: se sirven
// desde public/ cuando existen (en producción las genera el build).
const staticPage=/^\/(procesadores|tarjetas-graficas|placas-base|memoria-ram|almacenamiento|fuentes-de-alimentacion|cajas|disipadores|cuello-de-botella|guias|comparativas|privacidad|sobre-nosotros|contacto|aviso-legal|afiliacion|cookies)(?:\/[a-z0-9-]+)?\/$/;

const cacheControlFor=type=>!/^(?:image|font)\//.test(type)
  ?'public, max-age=0, must-revalidate'
  :'public, max-age=31536000, immutable';
const compressible=type=>/^(?:text\/|application\/(?:xml|json)|image\/svg\+xml)/.test(type);
const fileCache=new Map();

async function loadPublic(file){
  const url=new URL('./public/'+file,import.meta.url);
  // npm start también sirve los iconos en un checkout sin build de Pages.
  const icon=icons.get(file);
  const info=icon?{mtimeMs:0,size:icon.length}:await stat(url);
  const cached=fileCache.get(file);
  if(cached&&cached.mtimeMs===info.mtimeMs&&cached.size===info.size)return cached;
  const body=icon??await readFile(url);
  const entry={
    body,mtimeMs:info.mtimeMs,size:info.size,
    etag:'"'+createHash('sha1').update(body).digest('base64url')+'"',
    encoded:new Map()
  };
  fileCache.set(file,entry);
  return entry;
}
function encodeBody(entry,encoding){
  if(!entry.encoded.has(encoding)){
    const body=encoding==='br'
      ?brotliCompressSync(entry.body,{params:{[constants.BROTLI_PARAM_QUALITY]:5}})
      :gzipSync(entry.body,{level:6});
    entry.encoded.set(encoding,body);
  }
  return entry.encoded.get(encoding);
}
function acceptedEncoding(req){
  const preferences=new Map();
  for(const part of String(req.headers['accept-encoding']??'').split(',')){
    const [rawName,...params]=part.trim().toLowerCase().split(';');
    const name=rawName?.trim();
    if(!name)continue;
    let q=1;
    for(const param of params){
      const [key,value]=param.trim().split('=');
      if(key==='q'&&Number.isFinite(Number(value)))q=Number(value);
    }
    preferences.set(name,q);
  }
  const star=preferences.get('*')??0;
  const br=preferences.has('br')?preferences.get('br'):star;
  const gzip=preferences.has('gzip')?preferences.get('gzip'):star;
  if(br>0&&br>=gzip)return 'br';
  if(gzip>0)return 'gzip';
  return '';
}
function matchesEtag(req,etag){
  const value=req.headers['if-none-match'];
  if(!value)return false;
  const target=etag.replace(/^W\//,'');
  return String(value).split(',').some(candidate=>{
    const normalized=candidate.trim();
    return normalized==='*'||normalized.replace(/^W\//,'')===target;
  });
}
async function sendFile(req,res,{file,type,status=200}){
  let entry;
  try{entry=await loadPublic(file);}catch{return false;}
  const headers={
    'Content-Type':type+'; charset=utf-8',
    'X-Content-Type-Options':'nosniff',
    'Referrer-Policy':'strict-origin-when-cross-origin',
    'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
    'X-Frame-Options':'DENY',
    'Cache-Control':cacheControlFor(type),
    'ETag':entry.etag
  };
  const canCompress=compressible(type)&&entry.body.length>=1024;
  if(canCompress)headers['Vary']='Accept-Encoding';
  if(status===200&&matchesEtag(req,entry.etag)){
    res.writeHead(304,headers).end();
    return true;
  }
  let body=entry.body;
  if(canCompress){
    const encoding=acceptedEncoding(req);
    if(encoding){
      body=encodeBody(entry,encoding);
      headers['Content-Encoding']=encoding;
    }
  }
  res.writeHead(status,headers);
  res.end(req.method==='GET'?body:undefined);
  return true;
}
export const server = createServer(async (req, res)=>{
  const path=req.url?.split('?')[0];
  if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405,{Allow:'GET, HEAD'}).end();
  const resource=resources.get(path)??(staticPage.test(path)?[path.slice(1)+'index.html','text/html']:undefined);
  if (!resource) {
    try {
      if(await sendFile(req,res,{file:'404.html',type:'text/html',status:404}))return;
    } catch {/* cae al 404 mínimo */}
    return res.writeHead(404).end('No encontrado');
  }
  const [file,type]=resource;
  try {
    if(await sendFile(req,res,{file,type}))return;
    if (!staticPage.test(path)) return res.writeHead(500).end('No se pudo cargar el archivo');
    if(await sendFile(req,res,{file:'404.html',type:'text/html',status:404}))return;
  } catch {/* cae al 404 mínimo */}
  res.writeHead(404).end('No encontrado');
});
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const port=Number(process.env.PORT??8080);
  server.listen(port,'127.0.0.1',()=>console.log('Abre http://localhost:'+server.address().port));
}
