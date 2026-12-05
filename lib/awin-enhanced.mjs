// Solo prepara observaciones privadas a partir del extracto plano documentado.
import {createHash} from 'node:crypto';
import {realProducts} from '../public/real-catalog.js';

const format='awin-enhanced-flat-v1';
const zone='ES-PENINSULA';
export const feedBytes=32*1024*1024;
const MAX_INPUT_ROWS=50000;
const MAX_OUTPUT_ROWS=10000;
const MAX_FIELDS_BYTES=128*1024;
const id=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9_-]{0,63}$/.test(x);
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const has=(x,k)=>Object.hasOwn(x,k);
const plain=(x,max)=>typeof x==='string'&&x.length>0&&x.length<=max&&x.trim()===x&&!/[\u0000-\u001f\u007f]/.test(x);
const exactKey=(brand,ref)=>JSON.stringify([brand.toLowerCase(),ref.toUpperCase()]);
function utc(x){
  if(typeof x!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(x))return NaN;
  const ms=Date.parse(x);
  return Number.isFinite(ms)&&new Date(ms).toISOString()===x.replace(/(\d\d:\d\d:\d\d)Z$/,'$1.000Z')?ms:NaN;
}
const catalogIdentity=new Map(), familiesWithRevision=new Set(), catalogById=new Map();
for(const part of realProducts){
  const k=exactKey(part.brand,part.reference);
  const base=part.reference.replace(/\s+rev\.\s+\d+(?:\.\d+)*$/i,'');
  if(base!==part.reference)familiesWithRevision.add(exactKey(part.brand,base));
  catalogIdentity.set(k,catalogIdentity.has(k)||part.browseOnly?null:part.id);
  catalogById.set(part.id,k);
}
function landing(value,hosts){
  if(!plain(value,2048)||!value.startsWith('https://')||/[\\?#]/.test(value))return null;
  try{
    const url=new URL(value);
    return url.protocol==='https:'&&!url.port&&!url.username&&!url.password&&hosts.includes(url.hostname)&&url.pathname!=='/'?url.href:null;
  }catch{return null;}
}
function eurValue(value,minimum){
  const match=typeof value==='string'&&/^(\d{1,7})(?:\.(\d{1,2}))? EUR$/.exec(value);
  if(!match)return null;
  const amount=Number(match[1])*100+Number((match[2]??'').padEnd(2,'0'));
  return amount>=minimum&&amount<=100000000?amount:null;
}
function shippingCents(row,service){
  if(!service||has(row,'free_shipping_threshold')||has(row,'shipping_label'))return null;
  const options=Array.isArray(row.shipping)?row.shipping:record(row.shipping)?[row.shipping]:[];
  if(options.some(option=>!record(option)||typeof option.country!=='string'||!/^[A-Z]{2}$/.test(option.country)))return null;
  const es=options.filter(option=>option.country==='ES');
  if(es.length!==1)return null;
  const entry=es[0];
  const permitted=new Set(['country','service','price','min_handling_time','max_handling_time','min_transit_time','max_transit_time']);
  if(entry.service!==service||Object.keys(entry).some(k=>!permitted.has(k)))return null;
  return eurValue(entry.price,0);
}
function hasSpecialPrice(row){
  return ['sale_price','sale_price_effective_date','expiration_date','loyalty_program','installment','subscription_cost',
    'minimum_order_value','member_price','unit_pricing_measure','unit_pricing_base_measure'].some(k=>has(row,k)&&row[k]!==null&&row[k]!=='');
}
function rowState(row,cfg,wanted){
  const {id:upstreamId,brand,mpn}=row;
  if(!plain(brand,100)||!plain(mpn,150))return {reject:'missing-identity'};
  const key=exactKey(brand,mpn);
  if(familiesWithRevision.has(key))return {reject:'revision-unconfirmed'};
  if(!wanted.has(catalogIdentity.get(key)))return {reject:'outside-pilot'};
  if(!plain(upstreamId,50))return {reject:'missing-offer-id'};
  if((has(row,'is_bundle')&&![false,'no'].includes(row.is_bundle))||
    (has(row,'multipack')&&![1,'1'].includes(row.multipack)))return {reject:'bundle-or-multipack'};
  if(hasSpecialPrice(row))return {reject:'conditional-price-or-expiry'};
  if(row.condition!=='new')return {reject:'condition-unconfirmed'};
  if(row.availability!=='in_stock')return {reject:'stock-unconfirmed'};
  const url=landing(row.link,cfg.hosts);
  if(!url)return {reject:'invalid-direct-link'};
  const priceCents=eurValue(row.price,1);
  if(priceCents===null)return {reject:'invalid-eur-price'};
  const offerId='awin-'+createHash('sha256').update(upstreamId).digest('hex').slice(0,59);
  return {observation:{offerId,brand,reference:mpn,url,priceCents,shippingCents:shippingCents(row,cfg.peninsulaShippingService),
    zone,stock:'in-stock',condition:'new',currency:'EUR',vatIncluded:true}};
}
export function normalizeAwinExtract(input,{manifest,sourcePolicy,asOf}={}){
  if(typeof input!=='string'||Buffer.byteLength(input,'utf8')>feedBytes)throw new RangeError('Se requiere un extracto JSONL de hasta 32 MiB.');
  if(!(sourcePolicy instanceof Map)||!record(manifest)||!id(manifest.sourceId))throw new TypeError('Se requiere manifiesto y política privados.');
  const {sourceId}=manifest;
  const source=sourcePolicy.get(sourceId);
  if(!record(source)||source.format!==format||source.allowed!==true||source.healthy!==true||source.zone!==zone||
    source.firstPartyOnly!==true||source.vatConfirmed!==true||source.affiliate===true||!id(source.merchantId)||!id(source.sellerId)||
    !Array.isArray(source.hosts)||source.hosts.length===0||source.hosts.some(host=>!plain(host,253)||!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host))||
    !Number.isSafeInteger(source.maxAgeMinutes)||source.maxAgeMinutes<1||source.maxAgeMinutes>10080||
    (has(source,'peninsulaShippingService')&&!plain(source.peninsulaShippingService,100))){
    throw new TypeError('Perfil del comercio no autorizado para este piloto de venta directa en la Península.');
  }
  const now=utc(asOf), observed=utc(manifest.feedUpdatedAt);
  if(!Number.isFinite(now)||!Number.isFinite(observed)||observed>now||now-observed>=source.maxAgeMinutes*60000){
    throw new RangeError('Fecha de actualización de origen inválida, futura o caducada.');
  }
  if(!Array.isArray(manifest.productIds)||manifest.productIds.length===0||manifest.productIds.length>100||
    new Set(manifest.productIds).size!==manifest.productIds.length||
    [...manifest.productIds].some(i=>!id(i)||catalogIdentity.get(catalogById.get(i))!==i||familiesWithRevision.has(catalogById.get(i)))){
    throw new RangeError('Selecciona de 1 a 100 IDs exactos y seleccionables del catálogo.');
  }
  const wanted=new Set(manifest.productIds);
  const rows=[], rejected={};
  let scanned=0,shippingPending=0;
  for(const line of input.replace(/^\uFEFF/,'').split(/\r?\n/)){
    if(line.trim()==='')continue;
    scanned++;
    if(scanned>MAX_INPUT_ROWS||Buffer.byteLength(line,'utf8')>MAX_FIELDS_BYTES)throw new RangeError('El extracto supera los límites del piloto.');
    let value;
    try{value=JSON.parse(line);}catch{throw Error('Extracto JSONL inválido en la fila '+scanned+'. No se importó nada.');}
    if(!record(value)||has(value,'error')||(has(value,'message')&&!has(value,'id'))){
      throw Error('El extracto contiene un error o está incompleto. No se importó nada.');
    }
    if(has(value,'product_basic')||has(value,'product_details')||has(value,'meta')||!has(value,'id')){
      throw Error('Formato distinto del extracto plano documentado; revisa una muestra autorizada. No se importó nada.');
    }
    const {reject,observation}=rowState(value,source,wanted);
    if(reject){rejected[reject]=(rejected[reject]??0)+1;continue;}
    if(rows.length>=MAX_OUTPUT_ROWS)throw new RangeError('Hay más de 10 000 observaciones para las referencias seleccionadas.');
    if(observation.shippingCents===null)shippingPending++;
    rows.push({sourceId,sellerId:source.sellerId,merchantId:source.merchantId,observedAt:new Date(observed).toISOString(),...observation});
  }
  return {rows,scanned,rejected,shippingPending};
}
