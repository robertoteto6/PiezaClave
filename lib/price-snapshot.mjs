// Herramienta local de revisión. No descarga ni publica datos.
import {realProducts} from '../public/real-catalog.js';
import {comparePilot} from './price-pilot.mjs';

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
export function snapshotModule(snapshot){
  return '// Lote para revisión: no publicar sin verificar permisos, enlaces y vigencia.\nexport const publishedPrices=Object.freeze('+
    JSON.stringify(snapshot,null,2).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029')+');\n';
}
