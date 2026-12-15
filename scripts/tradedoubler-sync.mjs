// Descarga automática de los feeds autorizados TradeDoubler (PCBox y Beep)
// y regeneración atómica de public/price-data.js.
//
// Credenciales (nunca por argumento CLI ni en el repositorio):
//   TRADEDOUBLER_TOKEN         token de Products API (o --token-file RUTA)
//   TRADEDOUBLER_PUBLISHER_ID  ID web numérico (o --publisher-id-file RUTA)
//
// Uso:
//   node scripts/tradedoubler-sync.mjs [--max-age-hours 36] [--extra local-data/otras.json]
//                                      [--write-public] [--force]
import {createHash,randomUUID} from 'node:crypto';
import {mkdir,readFile,rename,rm,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {previewTradeDoubler,splitUnlimitedFeed,tdStores} from '../lib/tradedoubler-catalog.mjs';
import {prepareTradeDoublerFeedSnapshot,tradeDoublerBatchId} from '../lib/tradedoubler-publication.mjs';
import {mergePriceSnapshots,snapshotModule} from '../lib/price-snapshot.mjs';
import {realProducts} from '../public/real-catalog.js';

const API_BASE='https://api.tradedoubler.com/1.0/productsUnlimited.json';
const MAX_FEED_BYTES=120*1024*1024;
const FETCH_TIMEOUT_MS=120000;
const publicPriceUrl=new URL('../public/price-data.js',import.meta.url);
const localDataDir=fileURLToPath(new URL('../local-data',import.meta.url));

export function buildFeedUrl(feedId,token){
  if(!Number.isSafeInteger(feedId)||feedId<1)throw new TypeError('Feed ID no válido.');
  if(typeof token!=='string'||!/^[A-Za-z0-9_-]{16,128}$/.test(token)){
    throw new TypeError('Token de TradeDoubler ausente o con formato no válido.');
  }
  return API_BASE+';fid='+feedId+'?token='+encodeURIComponent(token);
}

export function parseUnlimitedPayload(rawText,store){
  if(typeof rawText!=='string'||!rawText.trim())throw Error('Respuesta vacía de TradeDoubler para '+store+'.');
  if(Buffer.byteLength(rawText,'utf8')>MAX_FEED_BYTES)throw Error('El feed de '+store+' supera el límite permitido.');
  let parsed;
  try{parsed=JSON.parse(rawText);}catch{throw Error('El feed de '+store+' no contiene JSON válido.');}
  if(!parsed||!Array.isArray(parsed.products)||!parsed.products.length){
    throw Error('El feed de '+store+' no devolvió productos.');
  }
  const reported=parsed.productHeader?.totalHits;
  if(reported!==undefined&&reported!==parsed.products.length){
    throw Error('El feed de '+store+' llegó incompleto ('+parsed.products.length+' de '+reported+').');
  }
  const expected=parsed.products.length;
  return {pages:splitUnlimitedFeed(parsed,expected),total:expected};
}

export function checkSyncDrift(nextRows,previousRows,{minRatio=0.7}={}){
  const countByStore=rows=>{
    const counts=Object.create(null);
    for(const row of rows){
      if(row&&typeof row.merchantId==='string')counts[row.merchantId]=(counts[row.merchantId]??0)+1;
    }
    return counts;
  };
  const nextCounts=countByStore(nextRows);
  const prevCounts=countByStore(previousRows);
  const reasons=[];
  if(!nextRows.length)reasons.push('no-publishable-offers');
  for(const store of Object.keys(tdStores)){
    const prev=prevCounts[store]??0;
    const curr=nextCounts[store]??0;
    if(prev>=10&&curr<Math.floor(prev*minRatio)){
      reasons.push(store+'-offer-drop:'+prev+'->'+curr);
    }
  }
  return {ok:reasons.length===0,reasons,nextCounts,prevCounts};
}

async function fetchStoreFeed(store,feedId,token,fetchImpl=fetch){
  const url=buildFeedUrl(feedId,token);
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),FETCH_TIMEOUT_MS);
  try{
    const res=await fetchImpl(url,{
      headers:{'Accept':'application/json','User-Agent':'PiezaClave/1.0 (+https://piezaclavepc.es)'},
      signal:controller.signal
    });
    if(!res.ok)throw Error('TradeDoubler devolvió HTTP '+res.status+' para '+store+'.');
    return await res.text();
  }catch(err){
    if(err?.name==='AbortError')throw Error('Tiempo de espera agotado descargando '+store+'.');
    // Nunca exponer la URL con el token en los logs de error.
    throw Error(err?.message?.includes('token=')?'Error de red descargando '+store+'.':(err?.message??'Error descargando '+store+'.'));
  }finally{
    clearTimeout(timer);
  }
}

export async function syncTradeDoublerFeeds({
  token,
  publisherId,
  parts=realProducts,
  asOf=new Date().toISOString(),
  maxAgeHours=36,
  extraLists=[],
  previousRows=[],
  allowSingleStore=false,
  force=false,
  fetchImpl=fetch
}={}){
  if(typeof publisherId!=='string'||!/^\d{1,12}$/.test(publisherId)){
    throw new TypeError('TRADEDOUBLER_PUBLISHER_ID debe ser numérico.');
  }
  if(!Number.isInteger(maxAgeHours)||maxAgeHours<1||maxAgeHours>36){
    throw new TypeError('--max-age-hours debe ser un entero entre 1 y 36.');
  }
  const batches=[];
  const feedStats=Object.create(null);
  for(const [store,cfg] of Object.entries(tdStores)){
    const raw=await fetchStoreFeed(store,cfg.feed,token,fetchImpl);
    const {pages,total}=parseUnlimitedPayload(raw,store);
    const hash=createHash('sha256').update(String(Buffer.byteLength(raw,'utf8'))+':').update(raw).digest('hex');
    const batch=previewTradeDoubler(pages,{store,publisherId,parts,asOf,maxAgeHours});
    batch.inputSha256=hash;
    batch.batchId=tradeDoublerBatchId(store,batch.asOf,hash);
    batches.push(batch);
    feedStats[store]={
      total,
      scanned:batch.scanned,
      complete:batch.complete,
      observations:batch.observations.length,
      photoCandidates:batch.photoReview.length
    };
  }
  const td=prepareTradeDoublerFeedSnapshot(batches,{
    parts,publisherId,asOf,maxAgeHours,requireAllStores:!allowSingleStore,enabled:true
  });
  const merged=mergePriceSnapshots([td.rows,...extraLists],{asOf});
  const drift=checkSyncDrift(merged.rows,previousRows);
  const byMerchant=Object.create(null), byProduct=new Map();
  for(const row of merged.rows){
    byMerchant[row.merchantId]=(byMerchant[row.merchantId]??0)+1;
    byProduct.set(row.productId,(byProduct.get(row.productId)??0)+1);
  }
  const multiStoreProducts=[...byProduct.values()].filter(n=>n>=2).length;
  const earliestExpiresAt=merged.rows.length
    ?merged.rows.reduce((min,r)=>r.expiresAt<min?r.expiresAt:min,merged.rows[0].expiresAt)
    :null;
  const canPublish=merged.rows.length>0&&(drift.ok||force);
  return {
    asOf,
    status:canPublish?'ready-for-publication':(drift.ok?td.status:'retain-previous-for-review'),
    canPublish,
    rows:merged.rows,
    feedStats,
    ofertas:merged.rows.length,
    fichasConPrecio:byProduct.size,
    fichasComparablesVariasTiendas:multiStoreProducts,
    porTienda:{...byMerchant},
    descartesFeed:td.rejections,
    descartesFusion:merged.rejected,
    drift,
    primeraCaducidad:earliestExpiresAt
  };
}

async function writeAtomic(targetPath,content){
  const temp=join(dirname(targetPath),'.price-data-'+randomUUID()+'.tmp');
  try{
    await writeFile(temp,content,{flag:'wx'});
    await rename(temp,targetPath);
  }finally{
    await rm(temp,{force:true});
  }
}

async function readSecretInput(envValue,filePath,label){
  if(filePath){
    const raw=(await readFile(filePath,'utf8')).trim();
    if(!raw)throw Error(label+' vacío en archivo.');
    return raw;
  }
  const raw=(envValue??'').trim();
  if(!raw)throw Error('Falta '+label+' (variable de entorno o archivo).');
  return raw;
}

async function main(){
  const argv=process.argv.slice(2);
  let maxAgeHours=36, writePublic=false, writePreview=false, force=false, allowSingleStore=false;
  let tokenFile=null, publisherIdFile=null;
  const extraFiles=[];
  for(let i=0;i<argv.length;i++){
    const arg=argv[i];
    if(arg==='--max-age-hours'){
      const v=argv[++i];
      maxAgeHours=/^\d{1,2}$/.test(v??'')?Number(v):NaN;
    }else if(arg==='--extra'){
      const file=argv[++i];
      if(!file)throw Error('--extra requiere una ruta JSON.');
      extraFiles.push(file);
    }else if(arg==='--token-file'){
      tokenFile=argv[++i]??null;
    }else if(arg==='--publisher-id-file'){
      publisherIdFile=argv[++i]??null;
    }else if(arg==='--write-public'){
      writePublic=true;
    }else if(arg==='--write-preview'){
      writePreview=true;
    }else if(arg==='--force'){
      force=true;
    }else if(arg==='--allow-single-store'){
      allowSingleStore=true;
    }else{
      throw Error('Opción no reconocida: '+arg);
    }
  }
  const token=await readSecretInput(process.env.TRADEDOUBLER_TOKEN,tokenFile,'TRADEDOUBLER_TOKEN');
  const publisherId=await readSecretInput(process.env.TRADEDOUBLER_PUBLISHER_ID,publisherIdFile,'TRADEDOUBLER_PUBLISHER_ID');
  const extraLists=[];
  for(const file of extraFiles){
    const parsed=JSON.parse(await readFile(file,'utf8'));
    if(!Array.isArray(parsed))throw Error('Cada archivo --extra debe contener un array JSON.');
    extraLists.push(parsed);
  }
  let previousRows=[];
  try{
    const current=await import(publicPriceUrl.href+'?sync='+Date.now());
    if(Array.isArray(current.publishedPrices))previousRows=current.publishedPrices;
  }catch{/* sin lote previo */}

  const result=await syncTradeDoublerFeeds({
    token,publisherId,maxAgeHours,extraLists,previousRows,allowSingleStore,force
  });
  let output=null;
  if(result.canPublish&&(writePublic||writePreview)){
    const header=writePublic
      ?'// Ofertas vigentes generadas desde feeds validados el '+result.asOf+'. Confirmar precio y envío en tienda.'
      :'// Lote para revisión generado el '+result.asOf+': no publicar sin verificar permisos, enlaces y vigencia.';
    const mod=snapshotModule(result.rows,{header});
    if(writePublic){
      await writeAtomic(fileURLToPath(publicPriceUrl),mod);
      output='public/price-data.js';
    }else{
      await mkdir(localDataDir,{mode:0o700,recursive:true});
      const fileName='tradedoubler-precios-'+result.asOf.replace(/[:.]/g,'-')+'.js';
      await writeAtomic(join(localDataDir,fileName),mod);
      output='local-data/'+fileName;
    }
  }
  const {rows:_,...summary}=result;
  console.log(JSON.stringify({...summary,output},null,2));
  if(!result.canPublish)process.exitCode=2;
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
  main().catch(err=>{
    console.error(err?.message??'Error al sincronizar feeds de TradeDoubler.');
    process.exitCode=1;
  });
}
