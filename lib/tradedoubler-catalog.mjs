import {createHash} from 'node:crypto';

export const tdStores=Object.freeze({
  pcbox:Object.freeze({feed:50247,program:341632,host:'www.pcbox.com'}),
  beep:Object.freeze({feed:51903,program:347347,host:'www.beep.es'})
});
const zone='ES-PENINSULA';
const imageHosts=new Set(['pcbox.vteximg.com.br','beepes.vteximg.com.br']);
const clean=(s,n=180)=>typeof s==='string'&&s.length<=n&&!/[\x00-\x1f\x7f<>]/.test(s)?s.trim():'';
const brandRef=(brand,mpn)=>JSON.stringify([brand.toLowerCase(),mpn.toUpperCase()]);
const types=[
  [/^procesadores$/i,'cpu'],[/^tarjetas gráficas$/i,'gpu'],[/^placas base$/i,'board'],
  [/^memorias? ram$/i,'ram'],[/^discos(?: duros)? ssd$|^discos duros internos$/i,'ssd'],
  [/^fuentes de alimentación$/i,'psu'],[/^cajas de pc$|^torres gaming$/i,'case'],
  [/^refrigeraciones(?: líquidas)?$|^disipadores$/i,'cooler']
];

export function normalizeGtin(value){
  if(typeof value!=='string'||!/^(?:\d{8}|\d{12,14})$/.test(value)||/^0+$/.test(value))return null;
  const digits=Array.from(value,Number);
  const check=digits.pop();
  return (10-digits.reverse().reduce((s,d,i)=>s+d*(i%2===0?3:1),0)%10)%10===check?value.padStart(14,'0'):null;
}

function cents(value){
  const m=typeof value==='string'&&/^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(value);
  if(!m)return null;
  const c=Number(m[1])*100+Number((m[2]??'').padEnd(2,'0'));
  return c<=100000000?c:null;
}
function fixedUrl(raw){
  if(typeof raw!=='string'||raw.length>2048||!raw.startsWith('https://')||/[\\\u0000-\u0020\u007f]/.test(raw))return null;
  try{const u=new URL(raw);return !u.username&&!u.password&&!u.port&&!u.search&&!u.hash?u:null;}catch{return null;}
}
function picture(raw){
  try{
    if(typeof raw!=='string'||raw.length>1536||!raw.startsWith('https://'))return null;
    const u=new URL(raw);
    if(!imageHosts.has(u.hostname)||u.username||u.password||u.port||u.hash||
      !/^\/arquivos\/ids\/\d+\/[^/]+\.(?:png|jpe?g|webp)$/i.test(u.pathname)||
      [...u.searchParams.entries()].some(([k,v])=>k!=='v'||!/^\d{1,30}$/.test(v)))return null;
    return u.href;
  }catch{return null;}
}
function lookup(parts){
  const eans=new Map(), refs=new Map(), revisions=new Set();
  for(const p of parts){
    const brand=clean(p.brand), reference=clean(p.reference);
    if(!brand||!reference)continue;
    const ref=brandRef(brand,reference);
    const base=reference.replace(/\s+rev\.\s+\d+(?:\.\d+)*$/i,'');
    if(base!==reference)revisions.add(brandRef(brand,base));
    if(refs.has(ref))refs.set(ref,null);else refs.set(ref,p);
    const gtin=normalizeGtin(p.ean);
    if(gtin)eans.set(gtin,eans.has(gtin)?null:p);
  }
  // AMD documenta este código de caja; el catálogo conserva «5700X» como referencia histórica.
  // https://www.amd.com/es/support/downloads/drivers.html/processors/ryzen/ryzen-5000-series/amd-ryzen-7-5700x.html
  const amd5700x=refs.get(brandRef('AMD','5700X'));
  const amdBox=brandRef('AMD','100-100000926WOF');
  if(amd5700x?.id==='ryzen-5700x'&&normalizeGtin(amd5700x.ean)==='00730143314275'&&!refs.has(amdBox)){
    refs.set(amdBox,amd5700x);
  }
  return {eans,refs,revisions};
}
function select(index,b,mpn,gtin){
  const key=brandRef(b,mpn), byRef=index.refs.get(key), byGtin=gtin&&index.eans.get(gtin);
  if(index.revisions.has(key)||byRef===null||(gtin&&byGtin===null))return {reject:'ambiguous-variant'};
  if(byGtin&&byRef&&byGtin.id!==byRef.id)return {reject:'identity-conflict'};
  if(byRef&&gtin&&normalizeGtin(byRef.ean)&&normalizeGtin(byRef.ean)!==gtin)return {reject:'identity-conflict'};
  if(byGtin&&byRef!==byGtin)return {reject:'gtin-reference-needs-review'};
  return {part:byRef??byGtin??null,match:byGtin?'gtin+mpn':byRef?'brand+mpn':null};
}
function parseShipping(fields,offer){
  const values=[fields.shipping,fields.raw_shipping].filter(Boolean).map(s=>{
    const m=/^ES::Correos Express:(\d{1,7}(?:\.\d{1,2})?) EUR$/.exec(s);
    return m?cents(m[1]):null;
  });
  if(!values.length||values.includes(null)||new Set(values).size!==1)return null;
  if(offer.shippingCost!=null&&cents(offer.shippingCost)!==values[0])return null;
  return values[0];
}
function marketplaceUrl(raw,cfg,publisherId,offerId){
  // Tracking query is the provider's fixed format, not a generic URL query.
  if(typeof raw!=='string'||raw.length>2048||/[\\\u0000-\u0020\u007f#]/.test(raw))return null;
  const m=/^https:\/\/pdt\.tradedoubler\.com\/click\?a\((\d+)\)p\((\d+)\)product\((\d+)-([A-Za-z0-9._-]+)\)ttid\((?:3|19)\)url\(([^()&]+)\)$/.exec(raw);
  if(!m||m[1]!==publisherId||Number(m[2])!==cfg.program||Number(m[3])!==cfg.feed||m[4]!==offerId)return null;
  let dest;
  try{dest=fixedUrl(decodeURIComponent(m[5]));}catch{return null;}
  if(!dest||dest.hostname!==cfg.host||!/^\/product\/[^/]+\/?$/.test(dest.pathname))return null;
  return {affiliateUrl:raw,landingUrl:dest.href};
}

export function splitUnlimitedFeed(feed,expectedCount){
  if(!Number.isSafeInteger(expectedCount)||expectedCount<1||expectedCount>50000||
    !feed||!Array.isArray(feed.products)||feed.products.length!==expectedCount||
    (feed.productHeader&&feed.productHeader.totalHits!==expectedCount)){
    throw Error('El catálogo completo no coincide con el total indicado por TradeDoubler.');
  }
  return Array.from({length:Math.ceil(expectedCount/500)},(_,i)=>({
    productHeader:{totalHits:expectedCount},products:feed.products.slice(i*500,(i+1)*500)
  }));
}

export function previewTradeDoubler(pages,{store,publisherId,parts,asOf,vatConfirmed=false,peninsulaShippingConfirmed=false,maxAgeHours=36}={}){
  const cfg=Object.hasOwn(tdStores,store)?tdStores[store]:null;
  if(!cfg||typeof publisherId!=='string'||!/^\d{1,12}$/.test(publisherId)||!Array.isArray(parts)||
    !Array.isArray(pages)||!pages.length||pages.length>500||
    !Number.isInteger(maxAgeHours)||maxAgeHours<1||maxAgeHours>72)throw new TypeError('Configuración del piloto no válida.');
  const now=typeof asOf==='string'&&asOf.endsWith('Z')?Date.parse(asOf):NaN;
  if(!Number.isFinite(now))throw new TypeError('Se requiere una fecha UTC.');
  const index=lookup(parts), rejected={}, seen=new Set(), observations=[], catalogueReview=[], photoReview=[];
  let scanned=0,total=null;
  const skip=reason=>{rejected[reason]=(rejected[reason]??0)+1;};
  for(const page of pages){
    const hits=page?.productHeader?.totalHits;
    if(!Number.isInteger(hits)||hits<1||hits>50000||(total!==null&&total!==hits)||!Array.isArray(page.products)||
      !page.products.length||page.products.length>1000)throw new TypeError('Página del feed ausente, errónea o incoherente.');
    total=hits;
    for(const row of page.products){
      if(++scanned>total)throw new RangeError('Las páginas superan el total anunciado.');
      if(!Array.isArray(row?.offers)||row.offers.length!==1||!Array.isArray(row.fields)||row.fields.length>200){skip('invalid-row');continue;}
      const offer=row.offers[0], offerId=clean(offer?.sourceProductId,64);
      if(offer?.feedId!==cfg.feed||!/^[A-Za-z0-9._-]{1,64}$/.test(offerId)){skip('wrong-feed-or-id');continue;}
      if(seen.has(offerId))throw new Error('Oferta repetida: revisa la paginación antes de usar este lote.');
      seen.add(offerId);
      const urls=marketplaceUrl(offer.productUrl,cfg,publisherId,offerId);
      if(!urls){skip('invalid-affiliate-link');continue;}
      const updated=offer.modified;
      if(!Number.isSafeInteger(updated)||updated>now||now-updated>=maxAgeHours*3600000){skip('stale-or-invalid-date');continue;}
      const fields=Object.create(null);
      let duplicates=false;
      for(const field of row.fields){
        const name=clean(field?.name,80);
        if(!name)continue;
        if(Object.hasOwn(fields,name))duplicates=true;
        fields[name]=clean(field.value,500);
      }
      if(duplicates){skip('duplicate-field');continue;}
      const b=clean(row.brand,100), mpn=clean(row.identifiers?.mpn,150), gtin=normalizeGtin(fields.gtin);
      if(!b||!mpn){skip('missing-brand-or-mpn');continue;}
      if(fields.gtin&&!gtin){skip('invalid-gtin');continue;}
      const {part,match,reject}=select(index,b,mpn,gtin);
      if(reject){skip(reject);continue;}
      const label=row.categories?.[0];
      const rawCategory=label?.name??label?.tdCategoryName;
      if(label?.name&&label?.tdCategoryName&&label.name!==label.tdCategoryName){skip('category-conflict');continue;}
      const category=typeof rawCategory==='string'&&rawCategory.length<=300?rawCategory.split('>').map(x=>clean(x)).filter(Boolean).join(' > '):'';
      const type=types.find(([rx])=>rx.test(category.split('>').at(-1)?.trim()??''))?.[1];
      const name=clean(row.name,250);
      const imageUrl=picture(row.productImage?.url);
      const observedAt=new Date(updated).toISOString();
      if(!part){
        if(type&&name)catalogueReview.push({merchantId:store,offerId,category,type,name,brand:b,reference:mpn,gtin,landingUrl:urls.landingUrl,observedAt});
        skip(type?'candidate-needs-manufacturer-verification':'outside-catalogue');
        continue;
      }
      if(imageUrl&&!part.image&&!part.photo&&gtin&&gtin===normalizeGtin(part.ean)){
        photoReview.push({merchantId:store,productId:part.id,gtin,imageUrl,landingUrl:urls.landingUrl,publicationAllowed:false});
      }
      if(part.browseOnly||!type||part.type!==type){skip('not-selectable-or-category-mismatch');continue;}
      const snapshot=Array.isArray(offer.priceHistory)&&offer.priceHistory.length?
        offer.priceHistory.reduce((latest,p)=>Number.isSafeInteger(p?.date)&&(!latest||p.date>latest.date)?p:latest,null):null;
      const priceCents=snapshot?.price?.currency==='EUR'&&snapshot.date===updated?cents(snapshot.price.value):null;
      const declaredPrice=fields.SalePrice??fields.sale_price?.replace(/ EUR$/,'');
      if(!priceCents||(declaredPrice!=null&&cents(declaredPrice)!==priceCents)){skip('unconfirmed-price');continue;}
      const stockQty=/^\d+(?:[,.]0+)?$/.test(fields.stock??'')?Number(fields.stock.replace(',','.')):null;
      const stock=offer.availability==='in stock'&&stockQty>0?'in-stock':
        offer.availability==='out of stock'&&stockQty===0?'out-of-stock':'unknown';
      const condition=offer.condition==='new'?'new':offer.condition==='used'?'used':offer.condition==='refurbished'?'refurbished':'unknown';
      const listedShippingCents=parseShipping(fields,offer);
      observations.push({sourceId:'td-'+store,offerId:'td-'+createHash('sha256').update(offerId).digest('hex').slice(0,40),
        merchantId:store,sellerId:store,zone,observedAt,currency:'EUR',priceCents,
        shippingCents:peninsulaShippingConfirmed===true?listedShippingCents:null,vatIncluded:vatConfirmed===true?true:null,
        stock,condition,brand:part.brand,reference:part.reference,url:urls.landingUrl,
        productId:part.id,match,listedShippingCents,affiliateUrl:urls.affiliateUrl});
    }
  }
  return {asOf,store,feedId:cfg.feed,total,scanned,complete:scanned===total,
    observations,catalogueReview,photoReview,rejected};
}
