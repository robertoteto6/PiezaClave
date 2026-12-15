// Adaptador privado. No lee credenciales ni escribe en public/.
import {verifyTdCheckoutLink} from './tradedoubler-catalog.mjs';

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
  if(enabled!==true)return {status:'publication-disabled',rows:[]};
  const eligible=batches.filter(b=>b&&Object.hasOwn(stores,b.store));
  if(new Set(eligible.map(b=>b.store)).size!==eligible.length)return {status:'ambiguous-batch-selection',rows:[]};
  const confirmations=new Map(), latest=new Map(), catalogue=new Map(parts.map(p=>[p.id,p]));
  for(const a of approvals){
    if(!a||!Object.hasOwn(stores,a.merchantId)||typeof a.providerOfferId!=='string')continue;
    const k=key(a.merchantId,a.providerOfferId);
    confirmations.set(k,confirmations.has(k)?null:a);
  }
  for(const batch of batches){
    if(!batch||batch.complete!==true||batch.total!==batch.scanned||!Object.hasOwn(stores,batch.store)||!Array.isArray(batch.observations))continue;
    for(const o of batch.observations){
      if(!o||o.merchantId!==batch.store||o.sellerId!==batch.store||o.sourceId!=='td-'+batch.store)continue;
      const t=instant(o.observedAt), k=key(o.merchantId,o.providerOfferId), prev=latest.get(k);
      if(!Number.isFinite(t)||t>at||typeof o.providerOfferId!=='string')continue;
      if(!prev||prev.t<t)latest.set(k,{o,t,conflict:false});
      else if(prev.t===t&&JSON.stringify(o)!==JSON.stringify(prev.o))prev.conflict=true;
    }
  }
  const rows=[], quoteRejections={};
  for(const [k,{o,t,conflict}] of latest){
    const p=catalogue.get(o.productId), proof=confirmations.get(k), reviewed=instant(proof?.checkedAt);
    const link=verifyTdCheckoutLink({store:o.merchantId,publisherId,providerOfferId:o.providerOfferId,affiliateUrl:o.affiliateUrl,landingUrl:o.url});
    if(conflict||!p||p.browseOnly||p.reference!==o.reference||p.brand!==o.brand||!link||
      !proof||proof.landingUrl!==link.landingUrl||proof.productId!==p.id||
      proof.brand!==p.brand||proof.reference!==p.reference||proof.vatIncluded!==true||
      proof.standardSingleItemDelivery!==true||proof.noMandatorySurcharge!==true||
      !Number.isFinite(reviewed)||reviewed<t||reviewed>at||
      proof.zone!==zone||o.zone!==zone||proof.currency!=='EUR'||o.currency!=='EUR'||
      proof.stock!=='in-stock'||o.stock!=='in-stock'||proof.condition!=='new'||o.condition!=='new')continue;
    const discrepancy=checkoutQuoteProblem(proof,o);
    if(discrepancy){quoteRejections[discrepancy]=(quoteRejections[discrepancy]??0)+1;continue;}

    const expires=Math.min(t+36*h,reviewed+6*h);
    if(expires<=at)continue;
    rows.push({productId:p.id,brand:p.brand,reference:p.reference,zone,merchantId:o.merchantId,
      merchant:stores[o.merchantId],seller:stores[o.merchantId],merchantGroup:'ticnova',
      currency:'EUR',priceCents:o.priceCents,shippingCents:proof.shippingCents,
      vatIncluded:true,stock:'in-stock',condition:'new',observedAt:new Date(reviewed).toISOString(),
      expiresAt:new Date(expires).toISOString(),affiliate:true,url:link.affiliateUrl});
  }
  return {status:rows.length?'ready-for-private-review':'no-publishable-offers',rows,quoteRejections};
}
