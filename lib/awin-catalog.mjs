// Integración Awin (formato Legacy CSV): nada se descarga ni se publica
// hasta poner AWIN_ZONAEPICA=1 y la URL secreta del feed en Cloudflare
// Pages. Zona Épica (aid 132138) aprobó a PiezaClave el 2026-12-29:
// 3 % default / 5 % Ofertas TOP, cookie 30 días, comparadores permitidos.
// Su surtido es sobre todo portátiles, móviles, tablets y consolas, así
// que el cruce con el catálogo de componentes puede dar cero ofertas:
// activar solo tras ver el feedStats de la primera descarga real.
import {normalizeGtin,canonicalTdBrand} from './tradedoubler-catalog.mjs';

export const awinPublisherId='3177885';
export const awinStores=Object.freeze({
  zonaepica:Object.freeze({advertiser:132138,host:'zonaepica.com',label:'Zona Épica',
    envFlag:'AWIN_ZONAEPICA',envUrl:'AWIN_ZONAEPICA_FEED_URL'})
});

// Una tienda solo se activa con su variable a '1' exacto y la URL de
// descarga del feed (secreto en Cloudflare, nunca en el repo) presente.
// La URL lleva la data feed key dentro: tratarla como credencial.
export function awinEnabledStores(env=process.env){
  return Object.entries(awinStores)
    .filter(([,cfg])=>env[cfg.envFlag]==='1'&&(env[cfg.envUrl]??'').trim().startsWith('https://'))
    .map(([store])=>store);
}

const clean=(s,n=250)=>typeof s==='string'&&s.length<=n&&!/[\x00-\x1f\x7f<>]/.test(s)?s.trim():'';

function cents(value){
  const m=/^(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(clean(value,30));
  if(!m)return null;
  const c=Number(m[1])*100+Number((m[2]??'').padEnd(2,'0'));
  return c<=100000000?c:null;
}

// aw_deep_link de Awin: https://www.awin1.com/pclick.php?p=<aw_product_id>
// &a=<publisher>&m=<advertiser>. Se valida anunciante, publisher y que p
// sea el aw_product_id de la fila; el enlace se publica tal cual.
function affiliateUrl(raw,cfg,awProductId){
  if(typeof raw!=='string'||raw.length>2048||/[\\\u0000-\u0020\u007f#]/.test(raw))return null;
  let u;try{u=new URL(raw);}catch{return null;}
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hostname!=='www.awin1.com')return null;
  if(u.pathname!=='/pclick.php')return null;
  if(u.searchParams.get('m')!==String(cfg.advertiser))return null;
  if(u.searchParams.get('a')!==awinPublisherId)return null;
  if(u.searchParams.get('p')!==awProductId)return null;
  return raw;
}

// Foto del feed en el host de la tienda. Solo con AWIN_FEED_PHOTOS=1 y
// ligada a la oferta, como el resto de fotos de feed.
function directImage(raw,cfg){
  if(typeof raw!=='string'||raw.length>1536)return null;
  let u;try{u=new URL(raw);}catch{return null;}
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash)return null;
  if(u.hostname!==cfg.host&&u.hostname!=='www.'+cfg.host)return null;
  return /\.(?:png|jpe?g|webp)$/i.test(u.pathname)?u.href:null;
}

const brandAliases=new Map([['bequiet','be quiet!'],['fractal','fractal design'],
  ['g skill','g.skill'],['inno 3d','inno3d'],['xpg','adata']]);
const canonicalBrand=name=>{const key=canonicalTdBrand(name);return brandAliases.get(key)??key;};

const categoryRules=[
  [/procesadores|^cpu$/i,'cpu'],[/tarjetas gr[áa]ficas|geforce|radeon/i,'gpu'],
  [/placas base/i,'board'],[/memorias|^\s*memoria\s*$/i,'ram'],
  [/discos.*ssd|^ssd$|almacenamiento > discos ssd/i,'ssd'],
  [/fuentes de alimentaci[óo]n|alimentaci[óo]n > fuentes/i,'psu'],
  [/torres de pc|cajas/i,'case'],[/refrigeraci[óo]n|ventiladores cpu|disipadores/i,'cooler']
];
function categoryType(raw){
  const category=typeof raw==='string'&&raw.length<=300&&!/[\x00-\x1f\x7f<]/.test(raw)?raw.trim():'';
  if(!category)return null;
  return categoryRules.find(([rx])=>rx.test(category))?.[1]??null;
}

function indexParts(parts){
  const eans=new Map(),refs=new Map();
  for(const p of parts){
    if(!p||typeof p.id!=='string')continue;
    const gtin=normalizeGtin(p.ean);
    if(gtin)eans.set(gtin,eans.has(gtin)?null:p);
    const ref=JSON.stringify([canonicalBrand(p.brand??''),(p.reference??'').toUpperCase()]);
    if(p.brand&&p.reference)refs.set(ref,refs.has(ref)?null:p);
  }
  return {eans,refs};
}

// Convierte filas del feed Legacy en ofertas publicables. Identidad:
// GTIN exacto con GS1 válido + marca canónica coincidente + categoría
// del tipo de la ficha + MPN sin conflicto con otra ficha. Sin GTIN
// válido en el feed, marca+MPN exacto único (mismo criterio que las
// fotos de feed); si el feed declara un GTIN que no casa, no se publica.
export function awinOffers(rows,{store,parts,asOf,maxAgeHours=36,feedPhotos=false,photoExclusions=new Set(),feedObservedAt=null}={}){
  const cfg=awinStores[store];
  const at=typeof asOf==='string'?Date.parse(asOf):NaN;
  if(!cfg||!Array.isArray(rows)||!Array.isArray(parts)||!Number.isFinite(at)||
    !Number.isInteger(maxAgeHours)||maxAgeHours<1||maxAgeHours>36){
    throw new TypeError('Configuración Awin no válida.');
  }
  const feedAt=typeof feedObservedAt==='string'?Date.parse(feedObservedAt):NaN;
  const observedMs=Number.isFinite(feedAt)&&feedAt<=at?feedAt:at;
  const index=indexParts(parts);
  const rejected={},offers=[],seenIds=new Set(),perProduct=new Map();
  const skip=reason=>{rejected[reason]=(rejected[reason]??0)+1;};
  for(const row of rows){
    const awProductId=clean(row.aw_product_id,64);
    if(!/^[A-Za-z0-9._-]{1,64}$/.test(awProductId)){skip('invalid-id');continue;}
    if(seenIds.has(awProductId)){skip('duplicate-feed-offer');continue;}
    seenIds.add(awProductId);
    if(clean(row.merchant_id,20)!==String(cfg.advertiser)){skip('merchant-mismatch');continue;}
    const brand=clean(row.brand_name,100);
    const mpn=clean(row.mpn,150)||clean(row.model_number,150);
    const gtinRaw=clean(row.product_GTIN,20)||clean(row.ean,20);
    const gtin=normalizeGtin(gtinRaw);
    let part;
    if(gtinRaw&&!gtin){skip('invalid-gtin');continue;}
    if(gtin){
      if(index.eans.has(gtin)&&index.eans.get(gtin)===null){skip('duplicate-catalogue-ean');continue;}
      part=index.eans.get(gtin)??null;
      if(!part){skip('outside-catalogue');continue;}
    }else{
      if(!brand||!mpn){skip('missing-identity');continue;}
      const refKey=JSON.stringify([canonicalBrand(brand),mpn.toUpperCase()]);
      if(index.refs.has(refKey)&&index.refs.get(refKey)===null){skip('ambiguous-reference');continue;}
      part=index.refs.get(refKey)??null;
      if(!part){skip('outside-catalogue');continue;}
    }
    if(part.browseOnly){skip('not-selectable');continue;}
    if(!brand||canonicalBrand(brand)!==canonicalBrand(part.brand)){skip('brand-mismatch');continue;}
    if(mpn){
      const refKey=JSON.stringify([canonicalBrand(brand),mpn.toUpperCase()]);
      const byRef=index.refs.get(refKey);
      if(index.refs.has(refKey)&&byRef===null){skip('ambiguous-reference');continue;}
      if(byRef&&byRef.id!==part.id){skip('identity-conflict');continue;}
    }
    const type=categoryType(row.merchant_category)||categoryType(row.merchant_product_category_path)||
      categoryType(row.category_name);
    if(type!==part.type){skip('category-mismatch');continue;}
    // in_stock: '1' hay; '0' o vacío, sin stock según Awin.
    if(clean(row.in_stock,10)!=='1'){skip('out-of-stock');continue;}
    const condition=clean(row.condition,40).toLowerCase();
    if(condition&&condition!=='new'&&condition!=='nuevo'){skip('not-new');continue;}
    const currency=clean(row.currency,10).toUpperCase();
    if(currency&&currency!=='EUR'){skip('currency-mismatch');continue;}
    const validTo=clean(row.valid_to,40);
    if(validTo&&Number.isFinite(Date.parse(validTo))&&Date.parse(validTo)<at){skip('offer-expired');continue;}
    const priceCents=cents(row.search_price);
    if(!priceCents||priceCents<100){skip('invalid-or-zero-price');continue;}
    // delivery_cost vacío no es gratis: envío por confirmar, sin ranking
    // por total, como las tiendas sin envío declarado.
    const shippingRaw=clean(row.delivery_cost,30);
    const shippingCents=shippingRaw?cents(shippingRaw):null;
    if(shippingRaw&&(shippingCents===null||shippingCents>10000)){skip('invalid-shipping');continue;}
    const url=affiliateUrl(row.aw_deep_link,cfg,awProductId);
    if(!url){skip('invalid-affiliate-link');continue;}
    const images=[];
    if(feedPhotos===true&&!photoExclusions.has(part.id)){
      const first=directImage(clean(row.merchant_image_url,1536),cfg);
      if(first)images.push(first);
    }
    perProduct.set(part.id,(perProduct.get(part.id)??0)+1);
    offers.push({
      productId:part.id,brand:part.brand,reference:part.reference,zone:'ES-PENINSULA',
      merchantId:store,merchant:cfg.label,seller:cfg.label,currency:'EUR',
      priceCents,shippingCents,vatIncluded:true,stock:'in-stock',condition:'new',
      observedAt:new Date(observedMs).toISOString(),
      expiresAt:new Date(observedMs+maxAgeHours*3600000).toISOString(),
      affiliate:true,priceSource:'feed',url,
      ...(images.length?{imageUrl:images[0]}:{})
    });
  }
  const unique=offers.filter(o=>{
    if(perProduct.get(o.productId)>1){skip('multiple-merchant-skus');return false;}
    return true;
  });
  return {store,total:rows.length,scanned:rows.length,offers:unique,rejected};
}
