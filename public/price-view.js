// Publica únicamente observaciones validadas y autorizadas. No incluye fixtures.
import {publishedPrices} from './price-data.js?v=3.06';
export {publishedPrices};
const cents=(x,min)=>Number.isSafeInteger(x)&&x>=min&&x<=100000000;
const utc=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x?Date.parse(x):NaN;
const text=(x,max)=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=max&&!/[\u0000-\u001f]/.test(x);
function validLink(value){
  if(typeof value!=='string'||value.length>2048)return false;
  try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port;}catch{return false;}
}
const order=(a,b)=>a.total-b.total||b.at-a.at||a.merchantId.localeCompare(b.merchantId);
export function pricesFor(part,rows=publishedPrices,now=Date.now()){
  const complete=new Map(), partial=new Map();
  for(const row of rows){
    if(!row||row.productId!==part?.id||row.reference!==part.reference||row.brand!==part.brand||
      row.zone!=='ES-PENINSULA'||row.currency!=='EUR'||row.vatIncluded!==true||row.stock!=='in-stock'||row.condition!=='new'||
      !text(row.merchantId,64)||!text(row.merchant,100)||!text(row.seller,100)||!validLink(row.url)||
      !cents(row.priceCents,1)||!(row.shippingCents===null||cents(row.shippingCents,0)))continue;
    const at=utc(row.observedAt), expires=utc(row.expiresAt);
    if(!(Number.isFinite(now)&&at<=now&&now<expires&&expires-at<=7*86400000))continue;
    const total=row.shippingCents===null?null:row.priceCents+row.shippingCents;
    const offer={...row,at,total};
    const group=total===null?partial:complete;
    const current=group.get(row.merchantId);
    if(!current||(total===null?offer.at>current.at:order(offer,current)<0))group.set(row.merchantId,offer);
  }
  const ranked=[...complete.values()].sort(order);
  const unranked=[...partial.values()].filter(o=>!complete.has(o.merchantId)).sort((a,b)=>a.merchant.localeCompare(b.merchant,'es'));
  return {ranked,unranked,status:ranked.length===0?'empty':ranked.length===1?'one':ranked[0].total===ranked[1].total?'tie':'compared'};
}

// An estimate from individual deliveries, never an optimized checkout basket.
export function summarizeBuildPrices(parts,rows=publishedPrices,now=Date.now()){
  let covered=0,shippingPending=0,subtotal=0;
  for(const part of parts){
    const {ranked,unranked}=pricesFor(part,rows,now);
    if(ranked.length){covered++;subtotal+=ranked[0].total;}
    else if(unranked.length)shippingPending++;
  }
  return {count:parts.length,covered,shippingPending,missing:parts.length-covered-shippingPending,subtotal:covered?subtotal:null};
}

export function nextPriceChange(rows=publishedPrices,now=Date.now()){
  let next=Infinity;
  for(const row of rows){
    const at=utc(row?.observedAt), expires=utc(row?.expiresAt);
    if(at<expires&&expires-at<=7*86400000&&now<expires)next=Math.min(next,now<at?at:expires);
  }
  return Number.isFinite(next)?next:null;
}
