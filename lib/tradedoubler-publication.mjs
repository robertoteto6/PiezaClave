// Adaptador privado. No lee credenciales ni escribe en public/.
import {normalizeGtin,tdStores,verifyTdCheckoutLink} from './tradedoubler-catalog.mjs';
import {isExtremePrice} from './extreme-price.mjs';

const zone='ES-PENINSULA';
const h=3600000;
const stores=Object.freeze({pcbox:'PCBox',beep:'Beep',mediamarkt:'MediaMarkt'});
const requiredStores=Object.freeze(['pcbox','beep']);
const amount=(v,min)=>Number.isSafeInteger(v)&&v>=min&&v<=100000000;
function instant(v){
  if(typeof v!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(v))return NaN;
  const n=Date.parse(v);
  return Number.isFinite(n)&&new Date(n).toISOString()===v.replace(/(\d\d:\d\d:\d\d)Z$/,'$1.000Z')?n:NaN;
}
const key=(merchant,id)=>JSON.stringify([merchant,id]);
const empty=status=>({status,rows:[],rejections:{},quoteRejections:{}});
const increment=(counts,reason)=>{counts[reason]=(counts[reason]??0)+1;};

export function tradeDoublerBatchId(store,asOf,inputSha256){
  return store+'-'+asOf.replace(/[:.]/g,'-')+'-'+inputSha256.slice(0,12);
}

function batchProblem(batch,at,maxAgeHours=36){
  const imported=instant(batch.asOf);
  if(!Number.isFinite(imported)||imported>at)return 'invalid-batch-time';
  if(at-imported>=maxAgeHours*h)return 'stale-batch';
  if(batch.complete!==true||!Number.isSafeInteger(batch.total)||batch.total<=0||
    batch.total!==batch.scanned||!Array.isArray(batch.observations)||
    batch.observations.length>batch.scanned)return 'incomplete-batch';
  if(!Number.isSafeInteger(batch.feedId)||batch.feedId<1||
    (batch.store!=='mediamarkt'&&tdStores[batch.store].feed!==null&&batch.feedId!==tdStores[batch.store].feed)||typeof batch.inputSha256!=='string'||
    !/^[a-f0-9]{64}$/.test(batch.inputSha256)||
    batch.batchId!==tradeDoublerBatchId(batch.store,batch.asOf,batch.inputSha256))return 'invalid-batch-provenance';
  return null;
}

export function checkoutQuoteProblem(proof,offer){
  if(!proof||proof.evidenceKind!=='final-checkout-quote'||proof.deliveryMethod!=='standard-home'||
    typeof proof.postcode!=='string'||!/^(?:0[1-689]|[1-2]\d|3[0-4679]|4\d|50)\d{3}$/.test(proof.postcode)||
    proof.peninsulaTermsConfirmed!==true)return 'checkout-shipping-unverified';
  if(!amount(proof.priceCents,1)||!amount(proof.shippingCents,0)||!Number.isSafeInteger(proof.checkoutTotalCents)||
    proof.priceCents+proof.shippingCents!==proof.checkoutTotalCents)return 'checkout-total-unreconciled';
  if(proof.priceCents!==offer?.priceCents)return 'price-differs-from-feed';
  if(proof.shippingCents!==offer?.listedShippingCents)return 'shipping-differs-from-feed';
  return null;
}

function collectTradeDoublerOffers(batches,parts,publisherId,at,{maxAgeHours=36,requireAllStores=true}={}){
  const failed=status=>({status,eligible:[],rejections:{}});
  if(!batches.length||batches.some(b=>!b||!Object.hasOwn(stores,b.store)))return failed('invalid-batch-selection');
  const batchStores=new Set(batches.map(b=>b.store));
  if(batchStores.size!==batches.length)return failed('ambiguous-batch-selection');
  if(requireAllStores&&requiredStores.some(store=>!batchStores.has(store)))return failed('missing-merchant-batch');
  for(const batch of batches){
    const reason=batchProblem(batch,at,maxAgeHours);
    if(reason)return failed(reason);
  }

  const latest=new Map(), catalogue=new Map();
  for(const p of parts)if(p&&typeof p.id==='string')catalogue.set(p.id,catalogue.has(p.id)?null:p);
  const rejections={}, eligible=[];
  for(const batch of batches){
    const imported=instant(batch.asOf);
    for(const o of batch.observations){
      const t=instant(o?.observedAt);
      if(!o||o.merchantId!==batch.store||o.sellerId!==batch.store||o.sourceId!=='td-'+batch.store||
        !Number.isFinite(t)||t>imported||typeof o.providerOfferId!=='string'){
        increment(rejections,'invalid-feed-observation');continue;
      }
      const k=key(o.merchantId,o.providerOfferId);
      // A repeated merchant offer indicates a conflicting or duplicated input, regardless of timestamp.
      latest.set(k,latest.has(k)?null:{o,t,imported,batch});
    }
  }
  const merchantProducts=new Map();
  for(const [k,entry] of latest){
    if(!entry){increment(rejections,'duplicate-feed-offer');continue;}
    const {o,t}=entry;
    const p=catalogue.get(o.productId);
    const link=verifyTdCheckoutLink({store:o.merchantId,publisherId,providerOfferId:o.providerOfferId,affiliateUrl:o.affiliateUrl,landingUrl:o.url,feedId:entry.batch.feedId});
    if(!p||p.browseOnly||p.reference!==o.reference||p.brand!==o.brand||
      ((typeof o.retailerMpn!=='string'||!o.retailerMpn)&&
        !(o.merchantId==='mediamarkt'&&o.match==='gtin+title'&&o.retailerMpn===null&&o.gtin))||
      (o.gtin!==null&&normalizeGtin(o.gtin)!==o.gtin)){
      increment(rejections,'invalid-catalogue-match');continue;
    }
    if(!link){increment(rejections,'invalid-affiliate-link');continue;}
    if(o.zone!==zone||o.currency!=='EUR'||o.stock!=='in-stock'||o.condition!=='new'||
      !amount(o.priceCents,1)||!(amount(o.listedShippingCents,0)||(o.merchantId==='mediamarkt'&&o.listedShippingCents===null))){
      increment(rejections,'feed-offer-not-comparable');continue;
    }
    if(t+maxAgeHours*h<=at){increment(rejections,'stale-feed-offer');continue;}
    const group=key(o.merchantId,p.id);
    merchantProducts.set(group,(merchantProducts.get(group)??0)+1);
    eligible.push({k,p,link,group,...entry});
  }
  const unique=[];
  for(const entry of eligible){
    if(merchantProducts.get(entry.group)>1){increment(rejections,'multiple-merchant-skus');continue;}
    unique.push(entry);
  }
  // Precio extremo de MediaMarkt frente a las demás tiendas de la misma
  // ficha: probable error de identidad o de feed; fuera hasta revisión.
  const byProduct=new Map();
  for(const entry of unique){
    if(!byProduct.has(entry.p.id))byProduct.set(entry.p.id,[]);
    byProduct.get(entry.p.id).push(entry);
  }
  const sane=unique.filter(entry=>{
    if(entry.o.merchantId!=='mediamarkt')return true;
    const others=byProduct.get(entry.p.id).filter(e=>e!==entry).map(e=>e.o.priceCents);
    if(isExtremePrice(entry.o.priceCents,others)){increment(rejections,'extreme-price-vs-other-stores');return false;}
    return true;
  });
  return {status:null,eligible:sane,rejections};
}

export function prepareTradeDoublerSnapshot(batches,{parts,publisherId,asOf,approvals=[],enabled=false}={}){
  const at=instant(asOf);
  if(!Array.isArray(batches)||!Array.isArray(parts)||!Array.isArray(approvals)||!Number.isFinite(at)){
    throw Error('Se requiere catálogo, lotes, verificaciones y fecha UTC.');
  }
  if(enabled!==true)return empty('publication-disabled');
  const {status,eligible,rejections}=collectTradeDoublerOffers(batches,parts,publisherId,at);
  if(status)return empty(status);

  const confirmations=new Map(), rows=[], quoteRejections={};
  for(const a of approvals){
    if(!a||!Object.hasOwn(stores,a.merchantId)||typeof a.providerOfferId!=='string')continue;
    const k=key(a.merchantId,a.providerOfferId);
    confirmations.set(k,confirmations.has(k)?null:a);
  }
  for(const {k,p,link,o,t,imported,batch} of eligible){
    if(!confirmations.has(k)){increment(rejections,'missing-checkout-proof');continue;}
    const proof=confirmations.get(k);
    if(!proof){increment(rejections,'duplicate-checkout-proof');continue;}
    if(proof.batchId!==batch.batchId||proof.inputSha256!==batch.inputSha256){
      increment(rejections,'proof-batch-mismatch');continue;
    }
    const reviewed=instant(proof.checkedAt);
    if(!Number.isFinite(reviewed)||reviewed<imported||reviewed>at||reviewed+6*h<=at){
      increment(rejections,'invalid-or-stale-proof-time');continue;
    }
    if(proof.landingUrl!==link.landingUrl||proof.productId!==p.id||proof.brand!==p.brand||
      proof.reference!==p.reference||typeof proof.retailerMpn!=='string'||
      proof.retailerMpn.trim().toUpperCase()!==o.retailerMpn.toUpperCase()||
      (o.gtin===null?proof.gtin!==null:normalizeGtin(proof.gtin)!==o.gtin)){
      increment(rejections,'checkout-variant-mismatch');continue;
    }
    if(proof.vatIncluded!==true||proof.standardSingleItemDelivery!==true||
      proof.noMandatorySurcharge!==true||proof.zone!==zone||proof.currency!=='EUR'||
      proof.stock!=='in-stock'||proof.condition!=='new'){
      increment(rejections,'checkout-offer-not-comparable');continue;
    }
    const discrepancy=checkoutQuoteProblem(proof,o);
    if(discrepancy){increment(quoteRejections,discrepancy);continue;}

    const expires=Math.min(t+36*h,reviewed+6*h);
    rows.push({productId:p.id,brand:p.brand,reference:p.reference,zone,merchantId:o.merchantId,
      merchant:stores[o.merchantId],seller:stores[o.merchantId],...(tdStores[o.merchantId].group?{merchantGroup:tdStores[o.merchantId].group}:{}),
      currency:'EUR',priceCents:o.priceCents,shippingCents:proof.shippingCents,
      vatIncluded:true,stock:'in-stock',condition:'new',observedAt:new Date(reviewed).toISOString(),
      expiresAt:new Date(expires).toISOString(),affiliate:true,url:link.affiliateUrl});
  }
  return {status:rows.length?'ready-for-private-review':'no-publishable-offers',rows,rejections,quoteRejections};
}

// Publicación directa desde feeds completos y validados de PCBox, Beep y
// MediaMarkt (opcional: su ausencia no bloquea a las tiendas requeridas)
// (precio con IVA, stock y portes declarados por el comercio; vigencia 24-36 h).
export function prepareTradeDoublerFeedSnapshot(batches,{parts,publisherId,asOf,maxAgeHours=36,requireAllStores=true,enabled=false,feedPhotos=false,photoExclusions=new Set()}={}){
  const at=instant(asOf);
  if(!Array.isArray(batches)||!Array.isArray(parts)||!Number.isFinite(at)||
    !Number.isInteger(maxAgeHours)||maxAgeHours<1||maxAgeHours>36){
    throw Error('Se requiere catálogo, lotes, fecha UTC y una vigencia de 1 a 36 horas.');
  }
  if(enabled!==true)return {status:'publication-disabled',rows:[],rejections:{}};
  const {status,eligible,rejections}=collectTradeDoublerOffers(batches,parts,publisherId,at,{maxAgeHours,requireAllStores});
  if(status)return {status,rows:[],rejections:{}};
  // Sin envío en el feed, el de las condiciones que publica la tienda, con
  // su procedencia aparte; sin ninguno de los dos, por confirmar.
  const shippingOf=o=>o.listedShippingCents===null&&o.termsShippingCents===0
    ?{shippingCents:0,shippingSource:'store-terms'}:{shippingCents:o.listedShippingCents};
  const rows=eligible.map(({p,link,o,t})=>({
    productId:p.id,brand:p.brand,reference:p.reference,zone,merchantId:o.merchantId,
    merchant:stores[o.merchantId],seller:stores[o.merchantId],
    ...(tdStores[o.merchantId].group?{merchantGroup:tdStores[o.merchantId].group}:{}),
    currency:'EUR',priceCents:o.priceCents,...shippingOf(o),
    vatIncluded:true,stock:'in-stock',condition:'new',observedAt:new Date(t).toISOString(),
    expiresAt:new Date(t+maxAgeHours*h).toISOString(),affiliate:true,priceSource:'feed',
    url:link.affiliateUrl,
    // Foto del feed solo con GTIN exacto, tras auditoría visual
    // (feedPhotos) y fuera de la lista de exclusiones; también en fichas
    // con foto Icecat, como foto adicional de la galería. Vive en la
    // oferta: si el producto sale del feed, la foto cae en el refresco.
    ...(feedPhotos===true&&o.imageUrl&&!photoExclusions.has(p.id)?{imageUrl:o.imageUrl}:{})
  })).sort((a,b)=>
    (a.productId<b.productId?-1:a.productId>b.productId?1:0)||
    ((a.shippingCents===null?Infinity:a.priceCents+a.shippingCents)-(b.shippingCents===null?Infinity:b.priceCents+b.shippingCents))||
    (a.merchantId<b.merchantId?-1:a.merchantId>b.merchantId?1:0)
  );
  return {status:rows.length?'ready-for-publication':'no-publishable-offers',rows,rejections};
}


const checkoutPriority=['cpu','gpu','board','ram','ssd','psu','case','cooler'];

export function planTradeDoublerCheckout(batches,{parts,publisherId,asOf,limit=8,productId}={}){
  const at=instant(asOf);
  if(!Array.isArray(batches)||!Array.isArray(parts)||!Number.isFinite(at)||!Number.isSafeInteger(limit)||limit<1||limit>25||
    (productId!==undefined&&(typeof productId!=='string'||!/^[a-z0-9][a-z0-9-]{0,119}$/.test(productId)))){
    throw Error('Se requieren lotes, catálogo y fecha UTC; el límite debe ser de 1 a 25 fichas.');
  }
  const {status,eligible,rejections}=collectTradeDoublerOffers(batches,parts,publisherId,at);
  if(status)return {status,items:[],rejections};
  const byProduct=new Map();
  for(const offer of eligible){
    if(productId!==undefined&&productId!==offer.p.id)continue;
    if(!byProduct.has(offer.p.id))byProduct.set(offer.p.id,[]);
    byProduct.get(offer.p.id).push(offer);
  }

  const priority=entries=>{
    const rank=checkoutPriority.indexOf(entries[0].p.type);
    return rank===-1?checkoutPriority.length:rank;
  };
  const exact=entries=>entries.filter(({o})=>o.match==='gtin+mpn').length;
  const items=[...byProduct.values()].sort((a,b)=>
    b.length-a.length||priority(a)-priority(b)||exact(b)-exact(a)||
    (a[0].p.id<b[0].p.id?-1:a[0].p.id>b[0].p.id?1:0)
  ).slice(0,limit).map(entries=>{
    const {p}=entries[0];
    return {productId:p.id,model:p.model,type:p.type,
      offers:entries.sort((a,b)=>a.o.merchantId<b.o.merchantId?-1:1).map(({o,batch,link,t})=>({
        merchantId:o.merchantId,landingUrl:link.landingUrl,
        expectedFeed:{retailerMpn:o.retailerMpn,gtin:o.gtin,currency:'EUR',
          priceCents:o.priceCents,shippingCents:o.listedShippingCents,
          observedAt:new Date(t).toISOString()},
        // Identidad de la oferta, NO una confirmación: nada del checkout se autocompleta.
        proofDraft:{merchantId:o.merchantId,providerOfferId:o.providerOfferId,productId:p.id,brand:p.brand,
          reference:p.reference,landingUrl:link.landingUrl,batchId:batch.batchId,inputSha256:batch.inputSha256,
          retailerMpn:null,gtin:null,checkedAt:null,zone:null,currency:null,evidenceKind:null,deliveryMethod:null,
          postcode:null,peninsulaTermsConfirmed:false,stock:null,condition:null,vatIncluded:false,
          standardSingleItemDelivery:false,noMandatorySurcharge:false,priceCents:null,shippingCents:null,checkoutTotalCents:null}
      }))};
  });
  return {status:items.length?'private-review-plan':'no-candidate-for-review',items,rejections};
}
