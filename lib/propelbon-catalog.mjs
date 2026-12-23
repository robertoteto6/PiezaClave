// Integración Propelbon: nada se descarga ni se publica hasta poner
// PROPELBON_NEOBYTE=1 y/o PROPELBON_AUSSAR=1 en Cloudflare Pages (ver
// docs/PROPELBON.md). Neobyte: comparador, precios e imágenes confirmados
// por Propelbon el 2026-12-18 y activado solo Neobyte. Aussar sigue
// apagado: feed con problemas y sin envío ni stock, según Propelbon.
import {normalizeGtin,canonicalTdBrand} from './tradedoubler-catalog.mjs';
import {isExtremePrice} from './extreme-price.mjs';

export const propelbonStores=Object.freeze({
  neobyte:Object.freeze({advertiser:95060,feed:4657,host:'www.neobyte.es',label:'Neobyte',envFlag:'PROPELBON_NEOBYTE',envUrl:'PROPELBON_NEOBYTE_FEED_URL'}),
  aussar:Object.freeze({advertiser:95740,feed:4345,host:'www.aussar.es',label:'Aussar',envFlag:'PROPELBON_AUSSAR',envUrl:'PROPELBON_AUSSAR_FEED_URL'})
});

// Una tienda solo se activa con su variable a '1' exacto y la URL de
// exportación API (secreto en Cloudflare, nunca en el repo) presente.
export function propelbonEnabledStores(env=process.env){
  return Object.entries(propelbonStores)
    .filter(([,cfg])=>env[cfg.envFlag]==='1'&&(env[cfg.envUrl]??'').trim().startsWith('https://'))
    .map(([store])=>store);
}

const clean=(s,n=250)=>typeof s==='string'&&s.length<=n&&!/[\x00-\x1f\x7f<>]/.test(s)?s.trim():'';

// Parser CSV mínimo (comillas, comas y saltos dentro de campo) para los
// feeds de Propelbon; sin dependencias nuevas.
export function parseCsv(text){
  if(typeof text!=='string'||!text.trim())throw Error('Feed Propelbon vacío.');
  const rows=[];let row=[''],quoted=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){
      if(c==='"'){if(text[i+1]==='"'){row[row.length-1]+='"';i++;}else quoted=false;}
      else row[row.length-1]+=c;
    }else if(c==='"'&&row[row.length-1]==='')quoted=true;
    else if(c===',')row.push('');
    else if(c==='\n'){rows.push(row);row=[''];}
    else if(c!=='\r')row[row.length-1]+=c;
  }
  if(row.length>1||row[0]!=='')rows.push(row);
  const [head,...body]=rows;
  return body.filter(r=>r.length>1).map(r=>Object.fromEntries(head.map((h,i)=>[h.trim(),r[i]??''])));
}

function cents(value){
  const m=/^(\d{1,7})(?:[.,](\d{1,2}))?(?: ?EUR)?$/i.exec(clean(value,30));
  if(!m)return null;
  const c=Number(m[1])*100+Number((m[2]??'').padEnd(2,'0'));
  return c<=100000000?c:null;
}

// URL de tracking Propelbon: https://<tienda>.boost.propelbon.com/ts/<adv>/
// tsc?tst=!!TIME_STAMP!!&amc=...&pid=<id>&trg=<destino codificado>.
// Se valida anunciante, pid y destino en el host de la tienda; la URL se
// publica tal cual (con el marcador de timestamp, como la entrega el feed).
function trackingUrl(raw,cfg,kind,offerId){
  if(typeof raw!=='string'||raw.length>2048||/[\\\u0000-\u0020\u007f#]/.test(raw))return null;
  let u;try{u=new URL(raw);}catch{return null;}
  if(u.protocol!=='https:'||u.username||u.password||u.port||
    u.hostname!==cfg.host.replace(/^www\.|\.es$/g,'')+'.boost.propelbon.com')return null;
  if(u.pathname!=='/ts/'+cfg.advertiser+'/'+kind)return null;
  if(u.searchParams.get('pid')!==offerId)return null;
  const trg=u.searchParams.get('trg');
  if(!trg)return null;
  let dest;try{dest=new URL(trg);}catch{return null;}
  if(dest.protocol!=='https:'||dest.username||dest.password||dest.port||dest.hostname!==cfg.host)return null;
  return {affiliateUrl:raw,landingUrl:dest.href};
}

// Foto directa en el host de la tienda (additional_image_link de Neobyte o
// destino decodificado del tracking de imagen). Propelbon confirmó el uso
// de imágenes del feed el 2026-12-18; las fotos Propelbon exigen además
// PROPELBON_FEED_PHOTOS=1.
function directImage(raw,cfg){
  if(typeof raw!=='string'||raw.length>1536)return null;
  let u;try{u=new URL(raw);}catch{return null;}
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||u.hostname!==cfg.host)return null;
  return /\.(?:png|jpe?g|webp)$/i.test(u.pathname)?u.href:null;
}

// Alias de marca observados en los feeds reales (2026-12-16).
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
  if(!category||/borrado masivo|componentes$/i.test(category))return null;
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

// Neobyte pone primero la foto con la caja en gráficas y placas, y la pieza
// sola en la segunda: se invierten para que la pieza se vea grande. Revisadas
// a ojo las 117 fichas afectadas el 2026-12-23; estas cuatro (número de su
// primera foto) no mejoran al cambiar y se dejan como están.
const boxFirstTypes=new Set(['gpu','board']);
const keepFirstPhoto=new Set(['107953','279266','145575','283368']);

// Convierte filas del feed en ofertas publicables. Identidad: GTIN exacto
// con GS1 válido + marca canónica coincidente + categoría del tipo de la
// ficha + referencia del feed sin conflicto con otra ficha (el MPN de
// tienda difiere a menudo del de catálogo; exigir igualdad recortaría la
// mitad de casadas, medido el 2026-12-16).
export function propelbonOffers(rows,{store,parts,asOf,maxAgeHours=36,feedPhotos=false,photoExclusions=new Set(),feedObservedAt=null}={}){
  const cfg=propelbonStores[store];
  const at=typeof asOf==='string'?Date.parse(asOf):NaN;
  if(!cfg||!Array.isArray(rows)||!Array.isArray(parts)||!Number.isFinite(at)||
    !Number.isInteger(maxAgeHours)||maxAgeHours<1||maxAgeHours>36){
    throw new TypeError('Configuración Propelbon no válida.');
  }
  // Vigencia desde la fecha del feed si la exportación la declara
  // (Last-Modified): un feed congelado no se republica como fresco en
  // cada sync; sus ofertas caducan maxAgeHours tras esa fecha. Sin
  // fecha declarada se usa la hora del sync y queda el hash en
  // feedStats para detectar repetición entre builds.
  const feedAt=typeof feedObservedAt==='string'?Date.parse(feedObservedAt):NaN;
  const observedMs=Number.isFinite(feedAt)&&feedAt<=at?feedAt:at;
  const index=indexParts(parts);
  const rejected={},offers=[],seenIds=new Set(),perProduct=new Map();
  const skip=reason=>{rejected[reason]=(rejected[reason]??0)+1;};
  for(const row of rows){
    const neo=store==='neobyte';
    const offerId=clean(neo?row.id:row.PRODUCT_ID,64);
    if(!/^[A-Za-z0-9._-]{1,64}$/.test(offerId)){skip('invalid-id');continue;}
    if(seenIds.has(offerId)){skip('duplicate-feed-offer');continue;}
    seenIds.add(offerId);
    const gtin=normalizeGtin(clean(neo?row.gtin:row.EAN,20));
    if(!gtin){skip('invalid-gtin');continue;}
    if(index.eans.has(gtin)&&index.eans.get(gtin)===null){skip('duplicate-catalogue-ean');continue;}
    const part=index.eans.get(gtin);
    if(!part){skip('outside-catalogue');continue;}
    if(part.browseOnly){skip('not-selectable');continue;}
    const brand=clean(neo?row.brand:row.MANUFACTURER,100);
    if(!brand||canonicalBrand(brand)!==canonicalBrand(part.brand)){skip('brand-mismatch');continue;}
    const mpn=clean(neo?row.mpn:row.MANUFACTURER_ID,150);
    if(mpn){
      const refKey=JSON.stringify([canonicalBrand(brand),mpn.toUpperCase()]);
      const byRef=index.refs.get(refKey);
      if(index.refs.has(refKey)&&byRef===null){skip('ambiguous-reference');continue;}
      if(byRef&&byRef.id!==part.id){skip('identity-conflict');continue;}
    }
    const type=categoryType(neo?row.product_type:row.PRODUCT_GROUP);
    // SSD SATA 3,5 en «Discos Duros HDD» de Neobyte: mismo criterio que TD.
    const hddOk=neo&&part.type==='ssd'&&part.spec?.storage==='SATA 3.5'&&/discos duros hdd/i.test(row.product_type??'');
    if(!hddOk&&type!==part.type){skip('category-mismatch');continue;}
    if(neo){
      if(clean(row.availability,40).toLowerCase()!=='in_stock'){skip('out-of-stock');continue;}
      if(clean(row.condition,40).toLowerCase()!=='new'){skip('not-new');continue;}
      if(clean(row.shipping_country,10).toUpperCase()!=='ES'){skip('shipping-zone');continue;}
    }else{
      // Aussar no trae stock: DELIVERY_TIME es el proxy. Preventa y
      // «Not available» no se publican como comprables.
      const delivery=clean(row.DELIVERY_TIME,80).toLowerCase();
      if(!/^\d+\s*-\s*\d+\s+work days$/.test(delivery)){skip('preorder-or-unavailable');continue;}
    }
    const listCents=neo?cents(row.price):null;
    const priceCents=cents(neo?(clean(row.sale_price,30)||row.price):row.PRICE);
    if(!priceCents||priceCents<100){skip('invalid-or-zero-price');continue;}
    if(neo&&listCents!==null&&priceCents>listCents){skip('sale-above-list-price');continue;}
    const shippingCents=neo?cents(row.shipping_price):null;
    if(neo&&(shippingCents===null||shippingCents>10000)){skip('invalid-shipping');continue;}
    const link=trackingUrl(neo?row.link:row.PRODUCT_URL,cfg,'tsc',offerId);
    if(!link){skip('invalid-affiliate-link');continue;}
    const images=[];
    if(feedPhotos===true&&!photoExclusions.has(part.id)){
      const tracked=trackingUrl(neo?row.image_link:row.IMAGE_URL,cfg,'tsv',offerId);
      const first=tracked?directImage(tracked.landingUrl,cfg):null;
      if(first)images.push(first);
      const extra=neo?directImage(clean(row.additional_image_link,1536),cfg):null;
      if(extra&&!images.includes(extra))images.push(extra);
      if(neo&&images.length>1&&boxFirstTypes.has(part.type)&&!keepFirstPhoto.has(/\/(\d+)-/.exec(images[0])?.[1]))images.reverse();
    }
    perProduct.set(part.id,(perProduct.get(part.id)??0)+1);
    offers.push({
      productId:part.id,brand:part.brand,reference:part.reference,zone:'ES-PENINSULA',
      merchantId:store,merchant:cfg.label,seller:cfg.label,currency:'EUR',
      priceCents,shippingCents,vatIncluded:true,stock:'in-stock',condition:'new',
      observedAt:new Date(observedMs).toISOString(),
      expiresAt:new Date(observedMs+maxAgeHours*3600000).toISOString(),
      affiliate:true,priceSource:'feed',url:link.affiliateUrl,
      ...(images.length?{imageUrl:images[0]}:{}),
      ...(images.length>1?{imageUrls:images}:{})
    });
  }
  // Varias filas de la misma tienda para una ficha: no se elige a ciegas.
  const unique=offers.filter(o=>{
    if(perProduct.get(o.productId)>1){skip('multiple-merchant-skus');return false;}
    return true;
  });
  return {store,total:rows.length,scanned:rows.length,offers:unique,rejected};
}

// Precio extremo frente a las demás tiendas de la misma ficha (mismo
// criterio que MediaMarkt): probable error de identidad o de feed, fuera
// hasta revisión. Sin otra tienda con la que comparar, se publica.
export function dropExtremePropelbonOffers(offers,otherRows){
  const byProduct=new Map();
  for(const r of otherRows??[]){
    if(!byProduct.has(r.productId))byProduct.set(r.productId,[]);
    byProduct.get(r.productId).push(r);
  }
  const droppedIds=[];
  const kept=offers.filter(o=>{
    // La propia tienda no es referencia de sí misma.
    // PCBox y Beep son el mismo grupo: una sola referencia (la menor),
    // no dos votos en la mediana. Ratio sobre total con envío.
    const byGroup=new Map();
    for(const r of byProduct.get(o.productId)??[]){
      if(o.merchantId&&r.merchantId===o.merchantId)continue;
      const group=r.merchantGroup??r.merchantId??r.merchant;
      const total=r.priceCents+(r.shippingCents??0);
      if(!byGroup.has(group)||total<byGroup.get(group))byGroup.set(group,total);
    }
    if(isExtremePrice(o.priceCents+(o.shippingCents??0),[...byGroup.values()])){droppedIds.push(o.productId);return false;}
    return true;
  });
  return {offers:kept,dropped:droppedIds.length,droppedIds};
}
