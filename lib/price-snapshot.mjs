// Herramienta local de revisión. No descarga ni publica datos.
import {realProducts} from '../public/real-catalog.js';
import {comparePilot} from './price-pilot.mjs';
import {packPrices,unpackPrices} from './price-pack.mjs';

const catalog=new Map(realProducts.map(p=>[p.id,p]));
const label=value=>typeof value==='string'&&value.trim()===value&&value.length>0&&value.length<=100&&!/[\u0000-\u001f\u007f]/.test(value);
function checkoutLink(url,source){
  const u=new URL(url);
  if(u.hash||!u.hostname.includes('.')||/\.(example|invalid|localhost|test|local)$/i.test(u.hostname)||
     /^(example\.(com|org|net)|(?:\d+\.){3}\d+)$/i.test(u.hostname))return null;
  if(u.search&&!Array.isArray(source.publicQueryKeys))return null;
  for(const key of u.searchParams.keys()){
    if(!source.publicQueryKeys.includes(key)||/(?:secret|token|key|password|auth|signatur|session|credential|code)/i.test(key))return null;
  }
  return u.href;
}
function publicListing(entry,source){
  const merchant=source.publicMerchant, sellers=source.publicSellers;
  const seller=sellers&&Object.hasOwn(sellers,entry.sellerId)?sellers[entry.sellerId]:null;
  const url=checkoutLink(entry.url,source);
  return label(merchant)&&label(seller)&&url?{merchant,seller,url}:null;
}
export function preparePriceSnapshot(rows,{sourcePolicy,asOf}={}){
  if(!(sourcePolicy instanceof Map))throw new TypeError('Se requiere una política por fuente.');
  // Una autorización para revisar un feed no habilita su publicación.
  const allowed=new Map([...sourcePolicy].filter(([,p])=>p?.allowed===true&&p.publishAllowed===true));
  const result=comparePilot(rows,{sourcePolicy:allowed,asOf,includeUnranked:true,isOfferEligible:(entry,source)=>!!publicListing(entry,source)});
  const snapshot=[];
  for(const [id,{ranked,unranked}] of Object.entries(result.products)){
    const {brand,reference}=catalog.get(id);
    for(const entry of [...ranked,...unranked]){
      const source=allowed.get(entry.sourceId);
      snapshot.push({productId:id,brand,reference,zone:entry.zone,merchantId:entry.merchantId,...publicListing(entry,source),
        currency:entry.currency,priceCents:entry.priceCents,shippingCents:entry.shippingCents,vatIncluded:entry.vatIncluded,
        stock:entry.stock,condition:entry.condition,observedAt:entry.observedAt,
        expiresAt:new Date(entry.observedMs+source.maxAgeMinutes*60000).toISOString(),
        affiliate:source.affiliate===true});
    }
  }
  return snapshot;
}
const cents=(value,min)=>Number.isSafeInteger(value)&&value>=min&&value<=100000000;
const utc=value=>typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value.replace(/(\d\d:\d\d:\d\d)Z$/,'$1.000Z')?Date.parse(value):NaN;
function publicUrl(value){
  if(typeof value!=='string'||value.length>2048)return null;
  try{
    const u=new URL(value);
    if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||!u.hostname.includes('.')||
      /\.(example|invalid|localhost|test|local)$/i.test(u.hostname)||
      /^(example\.(com|org|net)|(?:\d+\.){3}\d+)$/i.test(u.hostname))return null;
    return u.href;
  }catch{return null;}
}
const feedImageUrl=v=>typeof v==='string'&&/^https:\/\/(?:pcbox\.vteximg\.com\.br|beepes\.vteximg\.com\.br|assets\.mmsrg\.com|www\.neobyte\.es|www\.aussar\.es)\/[^\s"'<>]+$/.test(v)?v:null;
function feedImages(row){
  const urls=[...new Set([row.imageUrl,...(Array.isArray(row.imageUrls)?row.imageUrls:[])].map(feedImageUrl).filter(Boolean))].slice(0,4);
  return urls.length?{imageUrl:urls[0],...(urls.length>1?{imageUrls:urls}:{})}:{};
}
export function mergePriceSnapshots(lists,{asOf}={}){
  if(!Array.isArray(lists))throw new TypeError('Se requiere una lista de lotes de precios.');
  const now=asOf===undefined?null:utc(asOf);
  if(asOf!==undefined&&!Number.isFinite(now))throw new TypeError('Se requiere una fecha UTC válida.');
  const latest=new Map(), rejected={};
  const inc=reason=>{rejected[reason]=(rejected[reason]??0)+1;};
  for(const list of lists){
    if(!Array.isArray(list))throw new TypeError('Cada fuente de precios debe ser una lista.');
    for(const row of list){
      const part=row&&catalog.get(row.productId);
      const observedMs=utc(row?.observedAt), expiresMs=utc(row?.expiresAt);
      const url=publicUrl(row?.url);
      if(!part||part.browseOnly||row.brand!==part.brand||row.reference!==part.reference||
        row.zone!=='ES-PENINSULA'||row.currency!=='EUR'||row.vatIncluded!==true||row.stock!=='in-stock'||
        row.condition!=='new'||!label(row.merchantId)||!label(row.merchant)||!label(row.seller)||!url||
        !cents(row.priceCents,1)||!(row.shippingCents===null||cents(row.shippingCents,0))||
        !Number.isFinite(observedMs)||!Number.isFinite(expiresMs)||expiresMs<=observedMs||expiresMs-observedMs>7*86400000){
        inc('invalid-row');continue;
      }
      if(now!==null&&(observedMs>now||now>=expiresMs)){inc('expired-or-future');continue;}
      const normalized={
        productId:part.id,brand:part.brand,reference:part.reference,zone:'ES-PENINSULA',
        merchantId:row.merchantId,merchant:row.merchant,seller:row.seller,
        ...(label(row.merchantGroup)?{merchantGroup:row.merchantGroup}:{}),
        currency:'EUR',priceCents:row.priceCents,shippingCents:row.shippingCents,
        vatIncluded:true,stock:'in-stock',condition:'new',
        observedAt:new Date(observedMs).toISOString(),expiresAt:new Date(expiresMs).toISOString(),
        affiliate:row.affiliate===true,
        ...(row.priceSource==='feed'||row.priceSource==='checkout'?{priceSource:row.priceSource}:{}),
        ...feedImages(row),
        url
      };
      const k=JSON.stringify([normalized.productId,normalized.merchantId]);
      const prev=latest.get(k);
      if(!prev||observedMs>prev.observedMs){
        latest.set(k,{observedMs,row:normalized,ambiguous:false});
      }else if(observedMs===prev.observedMs&&JSON.stringify(prev.row)!==JSON.stringify(normalized)){
        prev.ambiguous=true;
      }
    }
  }
  const rows=[];
  for(const entry of latest.values()){
    if(entry.ambiguous){inc('ambiguous-duplicate');continue;}
    rows.push(entry.row);
  }
  const total=r=>r.shippingCents===null?Infinity:r.priceCents+r.shippingCents;
  rows.sort((a,b)=>
    (a.productId<b.productId?-1:a.productId>b.productId?1:0)||
    total(a)-total(b)||
    (a.merchantId<b.merchantId?-1:a.merchantId>b.merchantId?1:0)
  );
  return {rows,rejected};
}
// compact escribe el formato ligero de la web; sin él, la lista legible para revisar.
export function snapshotModule(snapshot,{header='// Lote para revisión: no publicar sin verificar permisos, enlaces y vigencia.',compact=true}={}){
  const safeHeader=String(header).replace(/[\r\n]+/g,' ').trim();
  const comment=safeHeader.startsWith('//')?safeHeader:'// '+safeHeader;
  const escape=json=>json.replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
  if(!compact)return comment+'\nexport const publishedPrices=Object.freeze('+escape(JSON.stringify(snapshot,null,2))+');\n';
  const {profiles,products}=packPrices(snapshot);
  const data='{"profiles":'+JSON.stringify(profiles)+',\n"products":[\n'+
    products.map(product=>JSON.stringify(product)).join(',\n')+'\n]}';
  return comment+'\nexport const publishedPrices=Object.freeze(unpackPrices(\n'+escape(data)+'\n));\n'+unpackPrices.toString()+'\n';
}
