// Adaptador privado. No lee credenciales ni escribe en public/.
import {normalizeGtin,tdStores,verifyTdCheckoutLink} from './tradedoubler-catalog.mjs';

const zone='ES-PENINSULA';
const h=3600000;
const stores=Object.freeze({pcbox:'PCBox',beep:'Beep'});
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

function batchProblem(batch,at){
  const imported=instant(batch.asOf);
  if(!Number.isFinite(imported)||imported>at)return 'invalid-batch-time';
  if(at-imported>=36*h)return 'stale-batch';
  if(batch.complete!==true||!Number.isSafeInteger(batch.total)||batch.total<=0||
    batch.total!==batch.scanned||!Array.isArray(batch.observations)||
    batch.observations.length>batch.scanned)return 'incomplete-batch';
  if(batch.feedId!==tdStores[batch.store].feed||typeof batch.inputSha256!=='string'||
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

export function prepareTradeDoublerSnapshot(batches,{parts,publisherId,asOf,approvals=[],enabled=false}={}){
  const at=instant(asOf);
  if(!Array.isArray(batches)||!Array.isArray(parts)||!Array.isArray(approvals)||!Number.isFinite(at)){
    throw Error('Se requiere catálogo, lotes, verificaciones y fecha UTC.');
  }
  if(enabled!==true)return empty('publication-disabled');
  if(batches.some(b=>!b||!Object.hasOwn(stores,b.store)))return empty('invalid-batch-selection');
  const batchStores=new Set(batches.map(b=>b.store));
  if(batchStores.size!==batches.length)return empty('ambiguous-batch-selection');
  if(batchStores.size!==Object.keys(stores).length)return empty('missing-merchant-batch');
  for(const batch of batches){
    const reason=batchProblem(batch,at);
    if(reason)return empty(reason);
  }

  const confirmations=new Map(), latest=new Map(), catalogue=new Map();
  for(const p of parts)if(p&&typeof p.id==='string')catalogue.set(p.id,catalogue.has(p.id)?null:p);
  for(const a of approvals){
    if(!a||!Object.hasOwn(stores,a.merchantId)||typeof a.providerOfferId!=='string')continue;
    const k=key(a.merchantId,a.providerOfferId);
    confirmations.set(k,confirmations.has(k)?null:a);
  }
  const rejections={}, quoteRejections={}, eligible=[];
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
    const link=verifyTdCheckoutLink({store:o.merchantId,publisherId,providerOfferId:o.providerOfferId,affiliateUrl:o.affiliateUrl,landingUrl:o.url});
    if(!p||p.browseOnly||p.reference!==o.reference||p.brand!==o.brand||
      typeof o.retailerMpn!=='string'||!o.retailerMpn||
      (o.gtin!==null&&normalizeGtin(o.gtin)!==o.gtin)){
      increment(rejections,'invalid-catalogue-match');continue;
    }
    if(!link){increment(rejections,'invalid-affiliate-link');continue;}
    if(o.zone!==zone||o.currency!=='EUR'||o.stock!=='in-stock'||o.condition!=='new'||
      !amount(o.priceCents,1)||!amount(o.listedShippingCents,0)){
      increment(rejections,'feed-offer-not-comparable');continue;
    }
    if(t+36*h<=at){increment(rejections,'stale-feed-offer');continue;}
    const group=key(o.merchantId,p.id);
    merchantProducts.set(group,(merchantProducts.get(group)??0)+1);
    eligible.push({k,p,link,group,...entry});
  }
  const rows=[];
  for(const {k,p,link,group,o,t,imported,batch} of eligible){
    if(merchantProducts.get(group)>1){increment(rejections,'multiple-merchant-skus');continue;}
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
      merchant:stores[o.merchantId],seller:stores[o.merchantId],merchantGroup:'ticnova',
      currency:'EUR',priceCents:o.priceCents,shippingCents:proof.shippingCents,
      vatIncluded:true,stock:'in-stock',condition:'new',observedAt:new Date(reviewed).toISOString(),
      expiresAt:new Date(expires).toISOString(),affiliate:true,url:link.affiliateUrl});
  }
  return {status:rows.length?'ready-for-private-review':'no-publishable-offers',rows,rejections,quoteRejections};
}
