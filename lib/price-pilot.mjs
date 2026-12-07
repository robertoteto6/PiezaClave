// Núcleo de servidor: sin red, sin credenciales y fuera de public/.
import {realProducts} from '../public/real-catalog.js';

const MAX_ROWS=10000;
const idPattern=/^[a-z0-9][a-z0-9_-]{0,63}$/;
const zonePattern=/^[A-Z]{2}-[A-Z0-9-]{2,20}$/;
const states=new Set(['in-stock','out-of-stock','unknown']);
const conditions=new Set(['new','used','refurbished','unknown']);
const key=(...parts)=>JSON.stringify(parts);
const clean=value=>typeof value==='string'?value.trim():'';
function identity(brand,reference){return key(clean(brand).toLowerCase(),clean(reference).toUpperCase());}
const productsByReference=new Map(), familiesWithRevision=new Set();
for(const p of realProducts){
  const k=identity(p.brand,p.reference), base=p.reference.replace(/\s+rev\.\s+\d+(?:\.\d+)*$/i,'');
  if(base!==p.reference)familiesWithRevision.add(identity(p.brand,base));
  productsByReference.set(k,productsByReference.has(k)||p.browseOnly?null:p.id);
}
function instant(value){
  if(typeof value!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value))return NaN;
  const ms=Date.parse(value);
  return Number.isFinite(ms)&&new Date(ms).toISOString()===value.replace(/(\d\d:\d\d:\d\d)Z$/,'$1.000Z')?ms:NaN;
}
const money=(value,minimum)=>value===null||(Number.isSafeInteger(value)&&value>=minimum&&value<=100000000);
function approvedUrl(value,hosts){
  if(typeof value!=='string'||value.length>2048)return null;
  try{
    const url=new URL(value);
    if(url.protocol!=='https:'||url.port||url.username||url.password||!Array.isArray(hosts)||!hosts.includes(url.hostname))return null;
    return url.href;
  }catch{return null;}
}
function normalize(row,policy,now){
  if(!row||typeof row!=='object')return {reject:'invalid-row'};
  const {sourceId,offerId,merchantId,sellerId,zone,observedAt,currency,priceCents,shippingCents,vatIncluded,stock,condition}=row;
  const source=policy.get(sourceId);
  if(source?.allowed!==true)return {reject:'source-not-approved'};
  if(![sourceId,offerId,merchantId,sellerId].every(value=>typeof value==='string'&&idPattern.test(value))||source.merchantId!==merchantId||
    typeof zone!=='string'||!zonePattern.test(zone))return {reject:'invalid-listing'};
  const observedMs=instant(observedAt);
  if(!Number.isFinite(observedMs)||observedMs>now)return {reject:'invalid-time'};
  // Una observación fechada, de una ficha reconocible, invalida el precio viejo
  // incluso si la variante, el enlace o el importe nuevos ya no son utilizables.
  const offer={sourceId,merchantId,sellerId,offerId,zone,observedMs,observedAt:new Date(observedMs).toISOString()};
  const match=identity(row.brand,row.reference);
  if(familiesWithRevision.has(match))return {offer,reject:'revision-unconfirmed'};
  const productId=productsByReference.get(match);
  if(!productId)return {offer,reject:'unmatched-reference'};
  const url=approvedUrl(row.url,source.hosts??[]);
  if(!url)return {offer,reject:'invalid-url'};
  if(currency!=='EUR'||!money(priceCents,1)||!money(shippingCents,0)||![true,false,null].includes(vatIncluded)||
    !states.has(stock)||!conditions.has(condition))return {offer,reject:'invalid-fields'};
  return {offer:{...offer,productId,url,currency,priceCents,shippingCents,vatIncluded,stock,condition}};
}
function exclude(offer,source,now){
  if(source.healthy!==true||!Number.isSafeInteger(source.maxAgeMinutes)||source.maxAgeMinutes<1||source.maxAgeMinutes>10080)return 'source-unavailable';
  if(now-offer.observedMs>=source.maxAgeMinutes*60000)return 'stale';
  if(offer.condition!=='new')return 'condition';
  if(offer.stock!=='in-stock')return offer.stock==='out-of-stock'?'out-of-stock':'stock-unknown';
  if(offer.priceCents===null||offer.vatIncluded!==true)return 'price-unconfirmed';
  if(offer.shippingCents===null)return 'shipping-unknown';
  return null;
}
function order(a,b){
  return a.deliveredCents-b.deliveredCents||b.observedMs-a.observedMs||
    (a.url<b.url?-1:a.url>b.url?1:0);
}
export function comparePilot(rows,{sourcePolicy,asOf,zone='ES-PENINSULA',includeUnranked=false,isOfferEligible=()=>true}={}){
  const now=instant(asOf);
  if(!Number.isFinite(now)||!zonePattern.test(zone)||!(sourcePolicy instanceof Map))throw new TypeError('Fecha UTC, zona y política de fuentes requeridas.');
  if(typeof isOfferEligible!=='function')throw new TypeError('Filtro de ofertas no válido.');
  if(!Array.isArray(rows)||rows.length>MAX_ROWS)throw new RangeError('Se requiere un lote de hasta '+MAX_ROWS+' observaciones.');
  const rejected={}, notRanked={}, latest=new Map(), grouped=new Map();
  const inc=(record,reason)=>{record[reason]=(record[reason]??0)+1;};
  for(const row of rows){
    const {reject,offer}=normalize(row,sourcePolicy,now);
    if(reject)inc(rejected,reject);
    if(!offer)continue;
    if(offer.zone!==zone){inc(notRanked,'different-zone');continue;}
    // Tienda y oferta estables; cambio de SKU en la misma ficha no resucita un precio anterior.
    const listing=key(offer.merchantId,offer.sellerId,offer.offerId,offer.zone);
    const prev=latest.get(listing);
    if(!prev||offer.observedMs>prev.offer.observedMs)latest.set(listing,{offer,reject,ambiguous:false});
    else if(offer.observedMs===prev.offer.observedMs&&(reject!==prev.reject||JSON.stringify(offer)!==JSON.stringify(prev.offer)))prev.ambiguous=true;
  }
  for(const {offer,reject,ambiguous} of latest.values()){
    if(reject)continue;
    const source=sourcePolicy.get(offer.sourceId);
    let reason=ambiguous?'ambiguous-duplicate':exclude(offer,source,now);
    // No resucita una revisión anterior. Filtra opciones publicables antes de elegir una por comercio.
    if((!reason||reason==='shipping-unknown')&&!isOfferEligible(offer,source))reason='not-publishable';
    if(reason)inc(notRanked,reason);
    const group=grouped.get(offer.productId)??{merchants:new Map(),excluded:[],unranked:[]};
    if(reason)group.excluded.push({merchantId:offer.merchantId,sellerId:offer.sellerId,offerId:offer.offerId,reason});
    else{
      const enriched={...offer,deliveredCents:offer.priceCents+offer.shippingCents};
      const current=group.merchants.get(offer.merchantId);
      if(!current||order(enriched,current)<0)group.merchants.set(offer.merchantId,enriched);
    }
    if(includeUnranked&&reason==='shipping-unknown')group.unranked.push(offer);
    grouped.set(offer.productId,group);
  }
  const products=Object.fromEntries(realProducts.map(({id})=>{
    const group=grouped.get(id), ranked=[...(group?.merchants.values()??[])].sort(order);
    const status=ranked.length===0?'no-verified-offers':ranked.length===1?'one-merchant':
      ranked[0].deliveredCents===ranked[1].deliveredCents?'lowest-tied':'compared';
    return [id,{status,ranked,excluded:group?.excluded??[],
      bestMerchantId:status==='compared'?ranked[0].merchantId:null,
      ...(includeUnranked?{unranked:group?.unranked??[]}:{})}];
  }));
  return {asOf,zone,rejected,notRanked,products};
}
