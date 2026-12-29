// Publica únicamente observaciones validadas y autorizadas. No incluye fixtures.
// Los precios se cargan de forma diferida para no engordar el grafo inicial.
export let publishedPrices=Object.freeze([]);
let loadedAt=null, loading=null, tries=0;
// Con la última descarga fallida no se sabe si hay ofertas.
export let pricesFailed=false;
export let pricesPending=true;

// Si falla la descarga se rechaza y la siguiente llamada lo vuelve a intentar.
export async function loadPublishedPrices(){
  // Con la página abierta mucho tiempo se piden los del último refresco.
  if(loadedAt!==null&&Date.now()-loadedAt<6*3600000)return publishedPrices;
  if(!loading){
    // Algunos navegadores recuerdan el fallo: cada reintento usa otra dirección.
    const retryUrl='./price-data.js?v=3.49&r='+tries;
    loading=(tries++?import(retryUrl):import('./price-data.js?v=3.49'))
      .then(mod=>{
        if(Array.isArray(mod?.publishedPrices))publishedPrices=Object.freeze(mod.publishedPrices);
        loadedAt=Date.now();pricesFailed=pricesPending=false;
        loading=null;
        return publishedPrices;
      })
      .catch(error=>{loading=null;pricesFailed=true;pricesPending=false;throw error;});
  }
  return loading;
}
const cents=(x,min)=>Number.isSafeInteger(x)&&x>=min&&x<=100000000;
const utc=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x?Date.parse(x):NaN;
const text=(x,max)=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=max&&!/[\u0000-\u001f]/.test(x);
function validLink(value){
  if(typeof value!=='string'||value.length>2048)return false;
  try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port;}catch{return false;}
}
const order=(a,b)=>a.total-b.total||b.at-a.at||a.merchantId.localeCompare(b.merchantId);
function checkedRow(row){
  if(!row||row.zone!=='ES-PENINSULA'||row.currency!=='EUR'||row.vatIncluded!==true||row.stock!=='in-stock'||row.condition!=='new'||
    !text(row.merchantId,64)||!text(row.merchant,100)||!text(row.seller,100)||!validLink(row.url)||
    !cents(row.priceCents,1)||!(row.shippingCents===null||cents(row.shippingCents,0)))return null;
  const at=utc(row.observedAt), expires=utc(row.expiresAt);
  return at<expires&&expires-at<=7*86400000?{row,at,expires}:null;
}
// Ofertas agrupadas por pieza; se guardan si la lista ya no cambia.
const indexes=new WeakMap();
function offersById(rows){
  let index=indexes.get(rows);
  if(!index){
    index=new Map();
    for(const row of rows){
      const group=index.get(row?.productId);
      if(group)group.rows.push(row);
      else index.set(row?.productId,{rows:[row],checked:null});
    }
    if(Object.isFrozen(rows))indexes.set(rows,index);
  }
  return index;
}
export function pricesFor(part,rows=publishedPrices,now=Date.now()){
  const group=offersById(rows).get(part?.id);
  const checked=group?group.checked??=group.rows.map(checkedRow).filter(Boolean):[];
  const complete=new Map(), partial=new Map();
  for(const {row,at,expires} of checked){
    if(row.reference!==part.reference||row.brand!==part.brand||!(Number.isFinite(now)&&at<=now&&now<expires))continue;
    const total=row.shippingCents===null?null:row.priceCents+row.shippingCents;
    const offer={...row,at,total};
    const list=total===null?partial:complete;
    const current=list.get(row.merchantId);
    if(!current||(total===null?offer.at>current.at:order(offer,current)<0))list.set(row.merchantId,offer);
  }
  const ranked=[...complete.values()].sort(order);
  const unranked=[...partial.values()].filter(o=>!complete.has(o.merchantId)).sort((a,b)=>a.merchant.localeCompare(b.merchant,'es'));
  return {ranked,unranked,status:ranked.length===0?'empty':ranked.length===1?'one':ranked[0].total===ranked[1].total?'tie':'compared'};
}

// Orden por precio: total con envío (0) o envío por confirmar (1); sin oferta, fuera.
export function priceOrderKeys(parts,rows=publishedPrices,now=Date.now()){
  const index=offersById(rows), keys=new Map();
  for(const part of parts){
    if(!index.has(part.id))continue;
    const {ranked,unranked}=pricesFor(part,rows,now);
    if(ranked.length)keys.set(part.id,[0,ranked[0].total]);
    else if(unranked.length)keys.set(part.id,[1,Math.min(...unranked.map(o=>o.priceCents))]);
  }
  return keys;
}

// La cesta más barata con un envío por tienda: el mayor de sus piezas. Prueba
// cada tope de envío y, dentro de él, compra cada pieza donde cueste menos.
export function cheapestBasket(parts,rows=publishedPrices,now=Date.now()){
  const offers=parts.map(part=>pricesFor(part,rows,now).ranked), fees=new Map();
  for(const o of offers.flat())fees.set(o.merchantId,(fees.get(o.merchantId)??new Set()).add(o.shippingCents));
  let plans=[new Map()], best=null;
  for(const [id,costs] of fees)plans=plans.flatMap(plan=>[plan,...[...costs].map(fee=>new Map(plan).set(id,fee))]);
  for(const plan of plans){
    const shipping=new Map(), picks=offers.map(list=>list.filter(o=>o.shippingCents<=plan.get(o.merchantId)).sort((a,b)=>a.priceCents-b.priceCents)[0]);
    if(picks.some((o,i)=>!o&&offers[i].length))continue;
    let total=0;
    for(const o of picks.filter(Boolean)){total+=o.priceCents;shipping.set(o.merchantId,Math.max(shipping.get(o.merchantId)??0,o.shippingCents));}
    for(const fee of shipping.values())total+=fee;
    if(!best||total<best.total||(total===best.total&&shipping.size<best.shipping.size))best={picks,shipping,total};
  }
  return best;
}
// Una estimación: el carrito de cada tienda confirma el importe.
export function summarizeBuildPrices(parts,rows=publishedPrices,now=Date.now()){
  const {picks,shipping,total}=cheapestBasket(parts,rows,now), covered=picks.filter(Boolean).length;
  const shippingPending=parts.filter((part,i)=>!picks[i]&&pricesFor(part,rows,now).unranked.length).length;
  return {count:parts.length,covered,shippingPending,missing:parts.length-covered-shippingPending,subtotal:covered?total:null,
    picks,shippingCents:[...shipping.values()].reduce((sum,fee)=>sum+fee,0)};
}

// Fotos de tienda: deduplicadas por ruta; viven en su oferta y caducan con ella.
const feedImageHost=/^https:\/\/(?:pcbox\.vteximg\.com\.br|beepes\.vteximg\.com\.br|assets\.mmsrg\.com|www\.neobyte\.es|www\.aussar\.es|(?:www\.)?zonaepica\.com)\//;
// Miniatura VTEX (PCBox/Beep): la misma imagen con -160-160 tras el id (~10 KB
// frente a ~933 KB). Tradedoubler autorizó usar las imágenes del feed. Quien
// pinta la miniatura cae a la original si la reducida falla.
const vtex=/^https:\/\/(?:pcbox|beepes)\.vteximg\.com\.br\//,presta=/^https:\/\/www\.(?:neobyte|aussar)\.es\//;
export function feedThumb(src,size=160){
  if(vtex.test(src??''))return src.replace(/\/arquivos\/ids\/(\d+)(?:-\d+-\d+)?\//,'/arquivos/ids/$1-'+size+'-'+size+'/');
  // PrestaShop: variante de la misma imagen; original de fallback.
  return presta.test(src??'')?src.replace(/-(?:thickbox|large|medium|home)_default\//,'-home_default/'):src;
}
export function feedMedium(src){
  if(vtex.test(src??''))return feedThumb(src,500);
  return presta.test(src??'')?src.replace(/-(?:thickbox|large|medium|home)_default\//,'-large_default/'):src;
}
// Fotos de tienda con el embalaje, un premio pegado o el folleto, revisadas a mano
// el 2026-12-28 (n: Neobyte, v: PCBox y Beep). Van detrás de las que enseñan la pieza
// sola; si la pieza no tiene otra, se quedan.
const boxedPhotos=new Set(('v4094861 n119314 n173041 n233643 n233452 n233694 n233345 n233458 n273470 n273518 n242507 n242517 n242436 n242455 n182441 n236437 '
  +'n177419 n145240 n285336 n177397 n236430 n177408 n120078 n182866 n182873 n164049 n164048 n164044 n120091 n252944 n252932 n121127 v3073440').split(' '));
const showsBox=({src})=>{
  const [,id]=/\/(\d+)[-/]/.exec(src)??[];
  return boxedPhotos.has((vtex.test(src)?'v':'n')+id);
};
export function feedPhotosFor(part,rows=publishedPrices,now=Date.now()){
  if(!part)return [];
  const {ranked,unranked}=pricesFor(part,rows,now);
  const seen=new Set(), photos=[];
  for(const offer of [...ranked,...unranked]){
    for(const src of offer.imageUrls?.length?offer.imageUrls:[offer.imageUrl]){
      if(!feedImageHost.test(src??''))continue;
      let key;
      try{const u=new URL(src);key=(/\.vteximg\.com\.br$/.test(u.hostname)?'':u.hostname)+u.pathname.toLowerCase();}catch{continue;}
      if(seen.has(key))continue;
      seen.add(key);
      photos.push({src,thumb:feedThumb(src),medium:feedMedium(src),merchant:offer.merchant,merchantId:offer.merchantId,url:offer.url});
    }
  }
  return [...photos.filter(photo=>!showsBox(photo)),...photos.filter(showsBox)];
}

export function feedPhotoFor(part,rows=publishedPrices,now=Date.now()){
  return feedPhotosFor(part,rows,now)[0]??null;
}

export function nextPriceChange(rows=publishedPrices,now=Date.now()){
  let next=Infinity;
  for(const row of rows){
    const at=utc(row?.observedAt), expires=utc(row?.expiresAt);
    if(at<expires&&expires-at<=7*86400000&&now<expires)next=Math.min(next,now<at?at:expires);
  }
  return Number.isFinite(next)?next:null;
}

const defaultEur=new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'});
const eurText=centsValue=>defaultEur.format(centsValue/100);

export function priceSummary(part,rows=publishedPrices,now=Date.now(),formatMoney=eurText){
  const active=pricesFor(part,rows,now);
  const {ranked,unranked,status}=active;
  const storeCount=ranked.length+unranked.length;
  if(!storeCount){
    return {state:'empty',label:'Sin precio verificado',
      storeCount:0,best:null,active};
  }
  if(!ranked.length){
    const lowest=[...unranked].sort((a,b)=>a.priceCents-b.priceCents||a.merchant.localeCompare(b.merchant,'es'))[0];
    const base=formatMoney(lowest.priceCents);
    const label=unranked.length===1
      ?base+' + envío en '+lowest.merchant+' · Envío por confirmar'
      :'Desde '+base+' + envío · '+unranked.length+' tiendas · Envío por confirmar';
    return {state:'unranked',label,
      storeCount,best:null,active};
  }
  const best=ranked[0];
  // El importe de una pieza va sin envío y el envío al lado, como en «Mi PC».
  const amount=formatMoney(best.priceCents);
  const shipping=best.shippingCents?' + '+formatMoney(best.shippingCents)+' envío':'';
  const free=best.shippingCents?'':' (envío gratis)';
  const tied=ranked.filter(o=>o.total===best.total);
  if(ranked.length===1){
    const extra=unranked.length?' · +'+unranked.length+' por confirmar':'';
    return {
      state:'one',
      label:amount+shipping+' en '+best.merchant+free+extra,
      storeCount,best,active
    };
  }
  if(tied.length>1){
    const shops=tied.length===2?tied[0].merchant+' y '+tied[1].merchant:tied.length+' tiendas';
    // Mismo total repartido de otra forma: solo el total es común a todas.
    const same=tied.every(o=>o.priceCents===best.priceCents);
    return {
      state:status,
      label:(same?amount+shipping+' en '+shops+free:formatMoney(best.total)+' con envío en '+shops)+' · Comparar '+storeCount+' tiendas',
      storeCount,best,active
    };
  }
  return {
    state:status,
    label:amount+shipping+' en '+best.merchant+free+' · Comparar '+storeCount+' tiendas',
    storeCount,best,active
  };
}
