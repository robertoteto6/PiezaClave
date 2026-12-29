// Descarga automática de los feeds autorizados TradeDoubler (PCBox y Beep
// requeridos; MediaMarkt opcional, descubierto por programa en el build)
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
import {gunzipSync} from 'node:zlib';
import {previewTradeDoubler,splitUnlimitedFeed,tdStores} from '../lib/tradedoubler-catalog.mjs';
import {feedPhotoExclusions} from '../lib/feed-photo-exclusions.mjs';
import {prepareTradeDoublerFeedSnapshot,tradeDoublerBatchId} from '../lib/tradedoubler-publication.mjs';
import {mergePriceSnapshots,snapshotModule} from '../lib/price-snapshot.mjs';
import {realProducts} from '../public/real-catalog.js';
import {dropExtremePropelbonOffers,parseCsv,propelbonEnabledStores,propelbonOffers,propelbonStores} from '../lib/propelbon-catalog.mjs';
import {awinEnabledStores,awinOffers,awinStores} from '../lib/awin-catalog.mjs';

const API_BASE='https://api.tradedoubler.com/1.0/productsUnlimited.json';
const FEEDS_API='https://api.tradedoubler.com/1.0/productFeeds';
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

// Deriva: caída relativa contra el lote anterior y mínimos absolutos por tienda
// habilitada. Una tienda no bloquea la web: antes, si una perdía más del 30 % de
// sus ofertas, no se publicaba nada, el lote de referencia no cambiaba nunca y a
// las 36 h la web se quedaba sin precios. Ahora se avisa en el log y se publica;
// keepDroppedStores() cubre el hueco mientras las ofertas anteriores no caducan.
// Solo se detiene si no queda ninguna oferta publicable.
export function checkSyncDrift(nextRows,previousRows,{minRatio=0.7,enabledStores=[],minOffersPerStore=0,expectPhotos=false,unavailableStores=[],degradedStores=[]}={}){
  // Las degradadas (feed no descargado) ya llevan su propio aviso.
  const degraded=new Set(degradedStores);
  const countByStore=rows=>{
    const counts=Object.create(null);
    for(const row of rows){
      if(row&&typeof row.merchantId==='string')counts[row.merchantId]=(counts[row.merchantId]??0)+1;
    }
    return counts;
  };
  const nextCounts=countByStore(nextRows);
  const prevCounts=countByStore(previousRows);
  const reasons=[], warnings=[];
  if(!nextRows.length)reasons.push('no-publishable-offers');
  for(const store of new Set([...Object.keys(tdStores),...Object.keys(propelbonStores),...Object.keys(awinStores),...Object.keys(prevCounts)])){
    if(degraded.has(store))continue;
    const prev=prevCounts[store]??0;
    const curr=nextCounts[store]??0;
    if(prev>=10&&curr<Math.floor(prev*minRatio)){
      warnings.push(store+'-offer-drop:'+prev+'->'+curr);
    }
  }
  for(const store of enabledStores){
    if(degraded.has(store))continue;
    const curr=nextCounts[store]??0;
    if(curr===0)warnings.push(store+'-zero-offers');
    else if(curr<minOffersPerStore)warnings.push(store+'-below-minimum:'+curr+'<'+minOffersPerStore);
  }
  for(const store of unavailableStores)reasons.push(store+'-unavailable');
  const countPhotos=rows=>rows.filter(r=>r&&r.imageUrl).length;
  const nextPhotos=countPhotos(nextRows),prevPhotos=countPhotos(previousRows);
  if(expectPhotos&&nextPhotos===0&&degraded.size===0)warnings.push('feed-photos-zero');
  else if(degraded.size===0&&prevPhotos>=10&&nextPhotos<Math.floor(prevPhotos*minRatio)){
    warnings.push('feed-photos-drop:'+prevPhotos+'->'+nextPhotos);
  }
  return {ok:reasons.length===0,reasons,warnings,nextCounts,prevCounts,nextPhotos,prevPhotos};
}

// Tiendas descargadas bien que pierden de golpe más del 30 % de sus ofertas. No
// se sabe si es un feed a medias o una retirada real, así que lo nuevo manda y las
// ofertas anteriores que faltan se conservan con su fecha y su caducidad: si la
// caída es real, desaparecen solas en 36 h como mucho.
export function keepDroppedStores(nextRows,previousRows,{asOf,minRatio=0.7,degradedStores=[]}={}){
  const valid=mergePriceSnapshots([previousRows],{asOf}).rows;
  const count=(rows,store)=>rows.filter(r=>r.merchantId===store).length;
  const present=new Set(nextRows.map(r=>r.merchantId+' '+r.productId)), kept=Object.create(null), extra=[];
  for(const store of new Set(valid.map(r=>r.merchantId))){
    const prev=count(valid,store);
    if(degradedStores.includes(store)||prev<10||count(nextRows,store)>=Math.floor(prev*minRatio))continue;
    const missing=valid.filter(r=>r.merchantId===store&&!present.has(store+' '+r.productId));
    kept[store]=missing.length;
    extra.push(...missing);
  }
  return {rows:extra.length?mergePriceSnapshots([nextRows,extra],{asOf}).rows:nextRows,kept};
}

// El cuerpo de error de la Products API trae código (p. ej. PF_392: feed que
// no pertenece a un programa del token) y mensaje. Se extrae saneado y sin
// token para que el log del build diagnostique el fallo sin adivinar.
async function apiErrorDetail(res){
  try{
    const text=String(await res.text()).slice(0,1000);
    let code='',message='';
    try{
      const parsed=JSON.parse(text);
      const err=parsed?.error??parsed?.errors?.[0]??parsed;
      code=String(err?.code??parsed?.code??'');
      message=String(err?.message??parsed?.message??'');
    }catch{
      code=/PF_\d+/.exec(text)?.[0]??'';
      message=text.replace(/<[^>]*>/g,' ');
    }
    const detail=[code,message].filter(Boolean).join(' ')
      .replace(/token=[^\s&"']+/gi,'token=<redacted>')
      .replace(/[^\p{L}\p{N} _.,:;()/-]/gu,' ')
      .replace(/\s+/g,' ').trim().slice(0,180);
    return detail?' ('+detail+')':'';
  }catch{return '';}
}

// 429 de cuota: reintentar no lo arregla y gasta la cuota de las demás
// descargas del día. Se detecta para no reintentar ni descubrir feeds.
export function isQuotaError(err){
  return /HTTP 429|Quota exceeded/i.test(String(err?.message??err??''));
}

// Ofertas publicadas en el despliegue anterior. En un build nuevo el
// price-data.js versionado puede estar caducado (el refresco no se
// commitea), así que el lote anterior vigente se lee de la propia web
// pública: son los precios ya publicados, con su fecha y caducidad.
export function parsePublishedPricesModule(text){
  if(typeof text!=='string'||text.length>20*1024*1024)return null;
  const start=text.indexOf('export const publishedPrices');
  const open=text.indexOf('[',start),close=text.lastIndexOf(']');
  if(start<0||open<0||close<=open)return null;
  try{
    const rows=JSON.parse(text.slice(open,close+1));
    return Array.isArray(rows)?rows:null;
  }catch{return null;}
}
export async function fetchPreviousPublishedRows(url,fetchImpl=fetch){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),30000);
  try{
    const res=await fetchImpl(url,{headers:{'Accept':'text/javascript','User-Agent':'PiezaClave/1.0 (+https://piezaclavepc.es)'},signal:controller.signal});
    if(!res.ok)throw Error('HTTP '+res.status);
    const rows=parsePublishedPricesModule(await res.text());
    if(!rows)throw Error('formato no reconocido');
    return rows;
  }finally{clearTimeout(timer);}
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
    if(!res.ok)throw Error('TradeDoubler devolvió HTTP '+res.status+' para '+store+await apiErrorDetail(res)+'.');
    return await res.text();
  }catch(err){
    if(err?.name==='AbortError')throw Error('Tiempo de espera agotado descargando '+store+'.');
    // Nunca exponer la URL con el token en los logs de error.
    throw Error(err?.message?.includes('token=')?'Error de red descargando '+store+'.':(err?.message??'Error descargando '+store+'.'));
  }finally{
    clearTimeout(timer);
  }
}

async function fetchJson(url,label,fetchImpl){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),FETCH_TIMEOUT_MS);
  try{
    const res=await fetchImpl(url,{headers:{'Accept':'application/json','User-Agent':'PiezaClave/1.0 (+https://piezaclavepc.es)'},signal:controller.signal});
    if(!res.ok)throw Error('TradeDoubler devolvió HTTP '+res.status+' en '+label+await apiErrorDetail(res)+'.');
    return await res.json();
  }catch(err){
    if(err?.name==='AbortError')throw Error('Tiempo de espera agotado en '+label+'.');
    throw Error(err?.message?.includes('token=')?'Error de red en '+label+'.':(err?.message??'Error en '+label+'.'));
  }finally{clearTimeout(timer);}
}

// Descubrimiento del feed de MediaMarkt conectado al token. Sintaxis
// documentada: productFeeds;programId={id};?token=... (sin extensión antes
// de los parámetros matrix). Si el filtro por programa no devuelve el feed,
// se reintenta sin filtro y se empareja por programa o nombre, porque la
// forma de `programs` varía (objetos o ids sueltos). El error final lista
// los feeds que el token sí ve: si MediaMarkt no está, el feed aún no está
// conectado al token/sitio en el panel y ningún fid lo arregla (PF_392).
function feedCandidates(data){
  const feeds=Array.isArray(data)?data:(data?.feeds??data?.productFeeds??data?.items??[]);
  const programOf=pr=>Number(typeof pr==='object'&&pr!==null?(pr.programId??pr.id):pr);
  return feeds.filter(feed=>{
    const programs=Array.isArray(feed?.programs)?feed.programs:[];
    const inProgram=programs.some(pr=>programOf(pr)===tdStores.mediamarkt.program)||
      /mediamarkt/i.test(String(feed?.name??''));
    const active=feed?.active!==false&&feed?.visible!==false;
    const currency=feed?.currencyISOCode??feed?.currency;
    const feedId=Number(feed?.feedId??feed?.id);
    return inProgram&&active&&(!currency||currency==='EUR')&&Number.isSafeInteger(feedId)&&feedId>0;
  });
}
export async function discoverMediaMarktFeedId(token,fetchImpl=fetch){
  const filtered=await fetchJson(
    FEEDS_API+';programId='+tdStores.mediamarkt.program+';?token='+encodeURIComponent(token),
    'productFeeds MediaMarkt',fetchImpl);
  let candidates=feedCandidates(filtered);
  let seen=Array.isArray(filtered)?filtered:(filtered?.feeds??[]);
  if(candidates.length!==1){
    const all=await fetchJson(FEEDS_API+'?token='+encodeURIComponent(token),
      'productFeeds MediaMarkt',fetchImpl);
    const retry=feedCandidates(all);
    if(retry.length)candidates=retry;
    seen=Array.isArray(all)?all:(all?.feeds??seen);
  }
  if(candidates.length!==1){
    const visible=seen.slice(0,12)
      .map(f=>Number(f?.feedId??f?.id)+':'+String(f?.name??'').replace(/[^\p{L}\p{N} _.-]/gu,' ').slice(0,40))
      .join(', ');
    throw Error('MediaMarkt: '+candidates.length+' feeds candidatos para el token'+
      (visible?' (visibles: '+visible+')':'')+
      '; revisa en el panel que el feed esté conectado al sitio o fija TRADEDOUBLER_MEDIAMARKT_FEED_ID.');
  }
  return Number(candidates[0].feedId??candidates[0].id);
}

// Propelbon (Neobyte/Aussar) apagado por defecto: solo se descarga si su
// variable PROPELBON_<TIENDA>=1 y la URL de exportación API secreta están
// en el entorno. Un fallo suyo no bloquea PCBox/Beep, como MediaMarkt.
//
// La exportación API sirve el CSV comprimido en gzip y responde HTTP 406
// si Accept pide solo text/csv: se acepta cualquier tipo y el cuerpo se
// descomprime cuando trae la cabecera mágica gzip (1f 8b), venga o no con
// Content-Encoding: gzip. Si fetch ya descomprimió por Content-Encoding,
// el cuerpo llega en claro sin la cabecera mágica y se usa tal cual.
async function readPropelbonFeedText(res,label){
  if(typeof res.arrayBuffer!=='function')return res.text();
  const buf=Buffer.from(await res.arrayBuffer());
  if(buf.length>MAX_FEED_BYTES)throw Error('El feed de '+label+' supera el límite permitido.');
  const isGzip=buf.length>=2&&buf[0]===0x1f&&buf[1]===0x8b;
  if(!isGzip)return buf.toString('utf8');
  let plain;
  try{
    plain=gunzipSync(buf,{maxOutputLength:MAX_FEED_BYTES+1});
  }catch(err){
    if(err?.code==='ERR_BUFFER_TOO_LARGE')throw Error('El feed de '+label+' supera el límite permitido.');
    throw Error('El feed de '+label+' no es un gzip válido.');
  }
  return plain.toString('utf8');
}
export async function fetchPropelbonOffers(store,{env=process.env,parts=realProducts,asOf,maxAgeHours=36,feedPhotos=false,fetchImpl=fetch}={}){
  const cfg=propelbonStores[store];
  const url=(env[cfg.envUrl]??'').trim();
  if(!url.startsWith('https://'))throw Error('Falta la URL de exportación de '+cfg.label+'.');
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),FETCH_TIMEOUT_MS);
  let text,lastModified=null;
  try{
    const res=await fetchImpl(url,{headers:{'Accept':'*/*','User-Agent':'PiezaClave/1.0 (+https://piezaclavepc.es)'},signal:controller.signal});
    if(!res.ok)throw Error('Propelbon devolvió HTTP '+res.status+' para '+cfg.label+'.');
    const lm=res.headers?.get?.('last-modified');
    const lmMs=lm?Date.parse(lm):NaN;
    if(Number.isFinite(lmMs))lastModified=new Date(lmMs).toISOString();
    text=await readPropelbonFeedText(res,cfg.label);
  }catch(err){
    if(err?.name==='AbortError')throw Error('Tiempo de espera agotado descargando '+cfg.label+'.');
    // Nunca exponer la URL secreta de exportación en los logs.
    const known=err?.message?.startsWith('Propelbon devolvió')||err?.message?.startsWith('El feed de ');
    throw Error(known?err.message:'Error de red descargando '+cfg.label+'.');
  }finally{clearTimeout(timer);}
  if(Buffer.byteLength(text,'utf8')>MAX_FEED_BYTES)throw Error('El feed de '+cfg.label+' supera el límite permitido.');
  const rows=parseCsv(text);
  if(!rows.length)throw Error('El feed de '+cfg.label+' no devolvió productos.');
  const result=propelbonOffers(rows,{store,parts,asOf,maxAgeHours,feedPhotos,
    photoExclusions:feedPhotoExclusions,feedObservedAt:lastModified});
  // Hash del feed para detectar un CSV congelado entre builds en el log.
  result.feedSha256=createHash('sha256').update(text).digest('hex');
  result.feedLastModified=lastModified;
  return result;
}

// Awin Legacy (Zona Épica) apagado por defecto: solo se descarga si su
// variable AWIN_<TIENDA>=1 y la URL secreta del feed están en el entorno.
// La URL lleva la data feed key: nunca se expone en logs. Un fallo suyo
// no bloquea el resto, como MediaMarkt/Propelbon.
export async function fetchAwinOffers(store,{env=process.env,parts=realProducts,asOf,maxAgeHours=36,feedPhotos=false,fetchImpl=fetch}={}){
  const cfg=awinStores[store];
  const url=(env[cfg.envUrl]??'').trim();
  if(!url.startsWith('https://'))throw Error('Falta la URL del feed de '+cfg.label+'.');
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),FETCH_TIMEOUT_MS);
  let text,lastModified=null;
  try{
    const res=await fetchImpl(url,{headers:{'Accept':'*/*','User-Agent':'PiezaClave/1.0 (+https://piezaclavepc.es)'},signal:controller.signal});
    if(!res.ok)throw Error('Awin devolvió HTTP '+res.status+' para '+cfg.label+'.');
    const lm=res.headers?.get?.('last-modified');
    const lmMs=lm?Date.parse(lm):NaN;
    if(Number.isFinite(lmMs))lastModified=new Date(lmMs).toISOString();
    text=await readPropelbonFeedText(res,cfg.label);
  }catch(err){
    if(err?.name==='AbortError')throw Error('Tiempo de espera agotado descargando '+cfg.label+'.');
    const known=err?.message?.startsWith('Awin devolvió')||err?.message?.startsWith('El feed de ');
    throw Error(known?err.message:'Error de red descargando '+cfg.label+'.');
  }finally{clearTimeout(timer);}
  if(Buffer.byteLength(text,'utf8')>MAX_FEED_BYTES)throw Error('El feed de '+cfg.label+' supera el límite permitido.');
  const rows=parseCsv(text.replace(/^\uFEFF/,''));
  if(!rows.length)throw Error('El feed de '+cfg.label+' no devolvió productos.');
  const result=awinOffers(rows,{store,parts,asOf,maxAgeHours,feedPhotos,
    photoExclusions:feedPhotoExclusions,feedObservedAt:lastModified});
  result.feedSha256=createHash('sha256').update(text).digest('hex');
  result.feedLastModified=lastModified;
  return result;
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
  mediamarktEnabled=true,
  mediamarktFeedId=null,
  feedPhotos=false,
  minOffersPerStore=0,
  env=process.env,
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
  const retainedLists=[],degradedStores=[],retainedByStore=Object.create(null);
  let quotaExceeded=false;
  // Decisión 22-12-2026: si un feed falla (429 de cuota u otro error), se
  // conservan las ofertas anteriores de esa tienda mientras no caduquen
  // (observedAt/expiresAt intactos: la fecha visible no se rejuvenece) y
  // el resto se despliega. Solo se falla si no queda ninguna oferta
  // vigente de ninguna tienda.
  const retainPrevious=(store,err)=>{
    if(isQuotaError(err))quotaExceeded=true;
    degradedStores.push(store);
    const rows=mergePriceSnapshots(
      [previousRows.filter(r=>r&&r.merchantId===store)],{asOf}).rows;
    if(rows.length)retainedLists.push(rows);
    retainedByStore[store]=rows.length;
    feedStats[store]={status:rows.length?'unavailable-retained-previous':'unavailable',
      retainedOffers:rows.length,
      reason:String(err?.message??'error').slice(0,200)};
  };
  const loadStore=async(store,feedId)=>{
    const raw=await fetchStoreFeed(store,feedId,token,fetchImpl);
    const {pages,total}=parseUnlimitedPayload(raw,store);
    const hash=createHash('sha256').update(String(Buffer.byteLength(raw,'utf8'))+':').update(raw).digest('hex');
    const batch=previewTradeDoubler(pages,{store,publisherId,parts,asOf,maxAgeHours,feedId});
    batch.inputSha256=hash;
    batch.batchId=tradeDoublerBatchId(store,batch.asOf,hash);
    batches.push(batch);
    feedStats[store]={
      feedId,total,scanned:batch.scanned,complete:batch.complete,
      observations:batch.observations.length,
      photoCandidates:batch.photoReview.length,
      rejected:batch.rejected,
      // MediaMarkt es opcional y sus 0 ofertas no bloquean: sin este
      // detalle, perder fichas que sí vende pasaría en silencio.
      ...(store==='mediamarkt'?{
        fichasDescartadas:batch.catalogueRejected.slice(0,50),
        fichasNoComparables:batch.observations
          .filter(o=>o.stock!=='in-stock'||o.condition!=='new')
          .map(o=>({productId:o.productId,stock:o.stock,condition:o.condition})).slice(0,50),
        // Envíos que el feed declara y no se entienden, tal como llegan.
        enviosSinLeer:batch.observations.filter(o=>o.unreadShipping)
          .map(o=>({productId:o.productId,envio:o.unreadShipping})).slice(0,20)
      }:{})
    };
    return batch;
  };
  for(const [store,cfg] of Object.entries(tdStores)){
    if(!cfg.required)continue;
    try{await loadStore(store,cfg.feed);}catch(err){retainPrevious(store,err);}
  }
  // MediaMarkt es opcional: descubrir/descargar/parsear puede fallar sin
  // bloquear el refresco de PCBox/Beep. El motivo queda en feedStats.
  if(mediamarktEnabled&&!allowSingleStore){
    try{
      const feedId=mediamarktFeedId??tdStores.mediamarkt.feed;
      try{
        await loadStore('mediamarkt',feedId);
      }catch(err){
        // Con 429 no se descubre ni se reintenta: gastaría más cuota.
        if(mediamarktFeedId||isQuotaError(err))throw err;
        // Si el fid conocido es rechazado (p. ej. PF_392), el feed conectado
        // al token puede tener otro id: descubrirlo y reintentar una vez.
        const discovered=await discoverMediaMarktFeedId(token,fetchImpl);
        if(discovered===feedId)throw err;
        await loadStore('mediamarkt',discovered);
      }
    }catch(err){
      retainPrevious('mediamarkt',err);
    }
  }
  const td=batches.length?prepareTradeDoublerFeedSnapshot(batches,{
    parts,publisherId,asOf,maxAgeHours,
    requireAllStores:!allowSingleStore&&degradedStores.length===0,enabled:true,
    feedPhotos,photoExclusions:feedPhotoExclusions
  }):{status:'no-feed-batches',rows:[],rejections:{}};
  const propelbonLists=[],propelbonPhotoCandidates=[];
  // Referencia del filtro de precio extremo: TradeDoubler, las listas
  // extra ya validadas por la misma fusión que publica (identidad,
  // vigencia y duplicados) y las tiendas Propelbon ya saneadas. Sin
  // esto, un precio extremo pasaría si su única referencia viniera de
  // una fuente adicional.
  const extraReference=mergePriceSnapshots(extraLists,{asOf}).rows;
  for(const store of propelbonEnabledStores(env)){
    try{
      const result=await fetchPropelbonOffers(store,{env,parts,asOf,maxAgeHours,
        feedPhotos:env.PROPELBON_FEED_PHOTOS==='1',fetchImpl});
      const sane=dropExtremePropelbonOffers(result.offers,
        [...td.rows,...extraReference,...propelbonLists.flat()]);
      propelbonLists.push(sane.offers);
      feedStats[store]={feedId:propelbonStores[store].feed,total:result.total,
        scanned:result.scanned,observations:sane.offers.length,
        feedSha256:result.feedSha256,feedLastModified:result.feedLastModified,
        rejected:{...result.rejected,...(sane.dropped?{'extreme-price-vs-other-stores':sane.dropped}:{})},
        // IDs descartados por precio extremo, para revisión en el log.
        ...(sane.droppedIds.length?{extremePriceDroppedIds:sane.droppedIds}:{})};
      // Toda la galería a auditar, no solo la principal.
      propelbonPhotoCandidates.push(...sane.offers.flatMap(o=>
        (o.imageUrls?.length?o.imageUrls:(o.imageUrl?[o.imageUrl]:[]))
          .map((imageUrl,i)=>({productId:o.productId,merchantId:store,imageUrl,principal:i===0}))));
    }catch(err){
      retainPrevious(store,err);
    }
  }
  const awinLists=[];
  for(const store of awinEnabledStores(env)){
    try{
      const result=await fetchAwinOffers(store,{env,parts,asOf,maxAgeHours,
        feedPhotos:env.AWIN_FEED_PHOTOS==='1',fetchImpl});
      const sane=dropExtremePropelbonOffers(result.offers,
        [...td.rows,...extraReference,...propelbonLists.flat(),...awinLists.flat()]);
      awinLists.push(sane.offers);
      feedStats[store]={advertiser:awinStores[store].advertiser,total:result.total,
        scanned:result.scanned,observations:sane.offers.length,
        feedSha256:result.feedSha256,feedLastModified:result.feedLastModified,
        rejected:{...result.rejected,...(sane.dropped?{'extreme-price-vs-other-stores':sane.dropped}:{})},
        ...(sane.droppedIds.length?{extremePriceDroppedIds:sane.droppedIds}:{})};
    }catch(err){
      retainPrevious(store,err);
    }
  }
  const merged=mergePriceSnapshots([td.rows,...retainedLists,...propelbonLists,...awinLists,...extraLists],{asOf});
  const enabledStores=[
    ...Object.entries(tdStores).filter(([,cfg])=>cfg.required).map(([s])=>s),
    ...propelbonEnabledStores(env),
    ...awinEnabledStores(env)
  ];
  // El aviso compara lo que ha llegado hoy, antes de completar con lo anterior.
  const drift=checkSyncDrift(merged.rows,previousRows,{
    enabledStores,minOffersPerStore,degradedStores,
    expectPhotos:feedPhotos||(propelbonEnabledStores(env).length>0&&env.PROPELBON_FEED_PHOTOS==='1')
  });
  const {rows,kept:ofertasCompletadas}=keepDroppedStores(merged.rows,previousRows,{asOf,degradedStores});
  const byMerchant=Object.create(null), byProduct=new Map();
  for(const row of rows){
    byMerchant[row.merchantId]=(byMerchant[row.merchantId]??0)+1;
    byProduct.set(row.productId,(byProduct.get(row.productId)??0)+1);
  }
  const multiStoreProducts=[...byProduct.values()].filter(n=>n>=2).length;
  const earliestExpiresAt=rows.length
    ?rows.reduce((min,r)=>r.expiresAt<min?r.expiresAt:min,rows[0].expiresAt)
    :null;
  const canPublish=rows.length>0&&(drift.ok||force);
  return {
    asOf,
    status:canPublish?(degradedStores.length?'degraded-retained-previous':'ready-for-publication')
      :(drift.ok?td.status:'degraded-retain-previous'),
    canPublish,
    quotaExceeded,
    tiendasDegradadas:[...degradedStores],
    ofertasConservadas:{...retainedByStore},
    ofertasCompletadas:{...ofertasCompletadas},
    rows,
    feedStats,
    ofertas:rows.length,
    fichasConPrecio:byProduct.size,
    fichasComparablesVariasTiendas:multiStoreProducts,
    porTienda:{...byMerchant},
    descartesFeed:td.rejections,
    fotosPublicadas:rows.filter(r=>r.imageUrl).length,
    fichasConFotoFeed:new Set(rows.filter(r=>r.imageUrl).map(r=>r.productId)).size,
    // Auditoría visual previa: candidatas exactas (sin token) para revisar
    // escritorio/móvil y descartar en lib/feed-photo-exclusions.mjs.
    fotoCandidatas:[...batches.flatMap(b=>b.photoReview.map(x=>({productId:x.productId,merchantId:x.merchantId,imageUrl:x.imageUrl}))),...propelbonPhotoCandidates],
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
  let minOffersPerStore=null;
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
    }else if(arg==='--min-offers-per-store'){
      const v=argv[++i];
      minOffersPerStore=/^\d{1,5}$/.test(v??'')?Number(v):NaN;
      if(!Number.isInteger(minOffersPerStore))throw Error('--min-offers-per-store debe ser un entero >= 0.');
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
  // El lote vigente de verdad es el del despliegue anterior, no el
  // versionado: se lee de la web pública para poder conservar las
  // ofertas de una tienda cuyo feed falle hoy (429). Solo en
  // --write-public; PRICE_DATA_PREVIOUS_URL=0 lo desactiva.
  const previousUrl=(process.env.PRICE_DATA_PREVIOUS_URL??'https://piezaclavepc.es/price-data.js').trim();
  if(writePublic&&previousUrl&&previousUrl!=='0'){
    try{
      const live=await fetchPreviousPublishedRows(previousUrl);
      if(live.length){
        previousRows=live;
        console.log('[sync-precios] Lote anterior leído de producción: '+live.length+' ofertas.');
      }
    }catch(err){
      console.warn('[sync-precios] No se pudo leer el lote anterior de producción ('+
        String(err?.message??'error').slice(0,120)+'); se usa el versionado.');
    }
  }

  const mmFeedRaw=(process.env.TRADEDOUBLER_MEDIAMARKT_FEED_ID??'').trim();
  const result=await syncTradeDoublerFeeds({
    token,publisherId,maxAgeHours,extraLists,previousRows,allowSingleStore,force,
    mediamarktEnabled:process.env.TRADEDOUBLER_MEDIAMARKT!=='0',
    mediamarktFeedId:/^\d{1,12}$/.test(mmFeedRaw)?Number(mmFeedRaw):null,
    feedPhotos:process.env.TRADEDOUBLER_FEED_PHOTOS==='1',
    // En producción cada tienda habilitada debe traer un mínimo real
    // (PCBox/Beep ~278, Neobyte ~950): por debajo, aviso en el log.
    minOffersPerStore:minOffersPerStore??(writePublic?50:0)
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
  if(result.drift.warnings.length){
    console.warn('[AVISO sync-precios] Caída de ofertas o fotos, no bloquea: '+result.drift.warnings.join(', ')+
      '. Ofertas anteriores vigentes conservadas: '+(Object.entries(result.ofertasCompletadas).map(([s,n])=>s+' '+n).join(', ')||'ninguna')+'.');
  }
  if(!result.canPublish){
    console.error('[ALERTA sync-precios] No se publica: '+result.drift.reasons.join(', '));
    // Código 3 = cuota 429 y sin ofertas vigentes que conservar:
    // pages-build no reintenta, porque reintentar gasta más cuota.
    process.exitCode=result.quotaExceeded?3:2;
  }else if(result.tiendasDegradadas.length){
    console.warn('[AVISO sync-precios] Tiendas degradadas conservando ofertas anteriores vigentes: '+
      result.tiendasDegradadas.map(s=>s+' ('+(result.ofertasConservadas[s]??0)+')').join(', ')+'.');
  }
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
  main().catch(err=>{
    console.error(err?.message??'Error al sincronizar feeds de TradeDoubler.');
    process.exitCode=1;
  });
}
