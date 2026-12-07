// Auditoría privada sin precios, URLs ni identificadores de comercios.
import {categories} from '../public/builder-common.js';
import {realProducts} from '../public/real-catalog.js';
import {pricesFor} from '../public/price-view.js';
import {preparePriceSnapshot} from './price-snapshot.mjs';

export const pilotIds=Object.freeze(['asus-5060-dual-oc','asus-5070-dual-oc','kingston-fury-16-3200','kingston-fury-32-6000','samsung-990-pro-1tb','samsung-990-pro-2tb']);
const counter=()=>({selectable:0,comparison:0,singleStore:0,shippingPendingOnly:0,noOffer:0});
function add(counter,status){counter.selectable++;counter[status]++;}

export function publicReadiness(rows,{sourcePolicy,asOf,zone='ES-PENINSULA'}={}){
  if(zone!=='ES-PENINSULA')return {status:'zone-not-published',zone};
  const snapshot=preparePriceSnapshot(rows,{sourcePolicy,asOf});
  const byProduct=new Map();
  for(const entry of snapshot){
    if(!byProduct.has(entry.productId))byProduct.set(entry.productId,[]);
    byProduct.get(entry.productId).push(entry);
  }
  const total=counter(), byCategory=Object.fromEntries(Object.keys(categories).map(type=>[type,counter()]));
  const byPilotId=new Map(), now=Date.parse(asOf);
  for(const part of realProducts){
    if(part.browseOnly)continue;
    const {ranked,unranked}=pricesFor(part,byProduct.get(part.id)??[],now);
    const status=ranked.length>=2?'comparison':ranked.length===1?'singleStore':unranked.length?'shippingPendingOnly':'noOffer';
    add(total,status);
    add(byCategory[part.type],status);
    if(pilotIds.includes(part.id)){
      byPilotId.set(part.id,{productId:part.id,status,completeStores:ranked.length,shippingPendingStores:unranked.length});
    }
  }
  const pilot=pilotIds.map(productId=>byPilotId.get(productId)??{productId,status:'not-selectable',completeStores:0,shippingPendingStores:0});
  const ready=pilot.filter(entry=>entry.status==='comparison').length;
  return {status:snapshot.length===0?'no-publishable-offers':ready===pilot.length?'pilot-has-comparisons':ready>0?'pilot-partial':'pilot-no-comparisons',
    zone,total,byCategory,pilot,pilotComparable:ready};
}
