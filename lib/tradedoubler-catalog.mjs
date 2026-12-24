import {createHash} from 'node:crypto';

export const tdStores=Object.freeze({
  pcbox:Object.freeze({feed:50247,program:341632,host:'www.pcbox.com',label:'PCBox',required:true,group:'ticnova'}),
  beep:Object.freeze({feed:51903,program:347347,host:'www.beep.es',label:'Beep',required:true,group:'ticnova'}),
  // MediaMarkt: programa 270504 aceptado y feed verificado en el panel de
  // Tradedoubler («MediaMarkt ES - product feed», 24915). La tienda es
  // opcional: un fallo suyo nunca bloquea PCBox/Beep. El feed puede
  // sobrescribirse con TRADEDOUBLER_MEDIAMARKT_FEED_ID si el panel cambia.
  mediamarkt:Object.freeze({feed:24915,program:270504,host:'www.mediamarkt.es',label:'MediaMarkt',required:false,group:null})
});
export function tdStoreConfig(store,feedId){
  if(!Object.hasOwn(tdStores,store))return null;
  const cfg=tdStores[store];
  const feed=feedId===undefined?cfg.feed:feedId;
  return Number.isSafeInteger(feed)&&feed>0?Object.freeze({...cfg,feed}):null;
}
const zone='ES-PENINSULA';
const imageHosts=new Set(['pcbox.vteximg.com.br','beepes.vteximg.com.br','assets.mmsrg.com']);
const clean=(s,n=180)=>typeof s==='string'&&s.length<=n&&!/[\x00-\x1f\x7f<>]/.test(s)?s.trim():'';
// ASUS is the registered company ASUSTeK Computer Inc.; do not apply punctuation folding to MPNs.
const brandAliases=new Map([['asustek computer inc.','asus']]);
export const canonicalTdBrand=name=>{const key=clean(name,100).toLowerCase();return brandAliases.get(key)??key;};
const brandRef=(brand,mpn)=>JSON.stringify([canonicalTdBrand(brand),mpn.toUpperCase()]);
const types=[
  [/^procesadores(?: pc)?$|^cpu$/i,'cpu'],[/^tarjetas gráficas$/i,'gpu'],[/^placas base$/i,'board'],
  [/^memorias?(?: ram)?$/i,'ram'],[/^discos(?: duros)? ssd$|^discos duros hdd$|^ssd$/i,'ssd'],
  [/^fuentes de alimentación$/i,'psu'],[/^cajas(?: de pc| gaming| ordenador)?$|^torres gaming$/i,'case'],
  [/^refrigeraciones(?: líquidas| cpu)?$|^disipadores(?: cpu)?$|^refrigeración líquida$/i,'cooler']
];

export function normalizeGtin(value){
  if(typeof value!=='string'||!/^(?:\d{8}|\d{12,14})$/.test(value)||/^0+$/.test(value))return null;
  const digits=Array.from(value,Number);
  const check=digits.pop();
  return (10-digits.reverse().reduce((s,d,i)=>s+d*(i%2===0?3:1),0)%10)%10===check?value.padStart(14,'0'):null;
}

function cents(value){
  if(typeof value==='number'&&Number.isFinite(value)&&value>=0)value=value.toFixed(2);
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
    if(!imageHosts.has(u.hostname)||u.username||u.password||u.port||u.hash)return null;
    if(u.hostname==='assets.mmsrg.com'){
      if(!/^\/[A-Za-z0-9._~/-]+(?:\.(?:png|jpe?g|webp)|_(?:png|jpe?g|webp))$/i.test(u.pathname)||u.pathname.includes('..'))return null;
    }else if(!/^\/arquivos\/ids\/\d+\/[^/]+\.(?:png|jpe?g|webp)$/i.test(u.pathname)||
      [...u.searchParams.entries()].some(([k,v])=>k!=='v'||!/^\d{1,30}$/.test(v)))return null;
    return u.href;
  }catch{return null;}
}
function categoryType(category,part){
  const leaf=category.split('>').at(-1)?.trim()??'';
  if(/^discos duros internos$/i.test(leaf)){
    // El tipo interno ssd agrupa almacenamiento. Solo un HDD SATA 3,5 documentado permite este caso;
    // un SSD SATA 2,5 no es un disco duro interno.
    return part?.type==='ssd'&&part.spec?.storage==='SATA 3.5'?'ssd':null;
  }
  return types.find(([rx])=>rx.test(leaf))?.[1]??null;
}
// Exclusiones conservadoras para la cola manual, nunca para asociar precios.
function accessoryLead(type,name){
  const title=name.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  if(type==='board'&&/\b(?:arduino|raspberry pi)\b/.test(title))return 'development-board-or-accessory';
  if(type==='gpu'&&(/^(?:soporte|adaptador|cable)\b.*\b(?:gpu|tarjeta grafica|pcie|riser)\b/.test(title)||
    /^(?:soporte|adaptador|cable)\s+vertical\b/.test(title)))return 'gpu-accessory';
  if(type==='case'&&(/\b(?:estante|bandeja|cajon|drawer|shelf)\b.*\b(?:rack|cabinet)\b/.test(title)||
    /\bkit de [2-9] ventiladores\b/.test(title)&&!/\b(?:caja|chasis|torre|case)\b/.test(title)))return 'case-accessory';
  return null;
}
// MediaMarkt no siempre trae marca/MPN utilizables: la identidad se apoya en
// GTIN exacto único y se contrasta con el título (marca + token distintivo
// del modelo). Sin esa coincidencia no se publica, aunque el GTIN case.
const normText=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function titleIdentity(part,name){
  if(!name)return false;
  const title=' '+normText(name)+' ', compact=title.replace(/ /g,'');
  const brand=normText(part.brand??'');
  if(!brand||!(title.includes(' '+brand+' ')||compact.includes(brand.replace(/ /g,''))))return false;
  const generic=new Set(['geforce','radeon','gaming','series','edition','plus','pro','max','ultra','oc','gb','tb','mm','w']);
  const tokens=normText(part.model??'').split(' ').filter(t=>t.length>=3&&!generic.has(t)&&(/\d/.test(t)||t.length>=5));
  if(!tokens.length)return compact.includes(normText(part.reference??'').replace(/ /g,''));
  return tokens.some(t=>title.includes(' '+t+' ')||compact.includes(t));
}
const accessoryTitle=/^(?:soporte|adaptador|cable|funda|protector|repuesto|recambio|accesorio|kit de montaje)\b/;
const exactAliases=[
  // AMD documenta Product ID Boxed. No equivale al tray ni a otros códigos del mismo chip.
  ['AMD','5700X','100-100000926WOF','ryzen-5700x','0730143314275'],
  // AMD Product ID Tray; Intel ordering data confirms the boxed variant.
  ['AMD','5500F','100-000001905','amd-ryzen-5-5500f',null],
  // Las páginas de ambos procesadores declaran estos Product ID Boxed, no los Tray.
  ['AMD','7700X3D','100-100002235WOF','amd-ryzen-7-7700x3d',null],
  ['AMD','9950X3D2 Dual Edition','100-100001978WOF','ryzen-9950x3d2-dual-edition',null],
  ['Intel','i5-12600','BX8071512600','intel-core-i5-12600',null],
  // Códigos boxed oficiales (véase TRADEDOUBLER-PILOTO.md). No aceptar equivalentes tray ni GTIN ausente.
  ['AMD','7800X3D','100-100000910WOF','ryzen-7800x3d','0730143314930',true],
  ['AMD','9900X3D','100-100001368WOF','ryzen-9900x3d','0730143315579',true],
  ['AMD','7600X','100-100000593WOF','ryzen-7600x','0730143314442',true],
  ['AMD','7700X','100-100000591WOF','ryzen-7700x','0730143314428',true],
  ['Intel','i5-14500','BX8071514500','intel-core-i5-14500','5032037279178',true],
  ['Intel','i7-14700','BX8071514700','intel-core-i7-14700','5032037279239',true],
  ['Intel','i7-12700K','BX8071512700K','intel-core-i7-12700k','5032037233989',true],
  ['Intel','i3-14100F','BX8071514100F','intel-core-i3-14100f','5032037279093',true],
  // La tienda oficial ASUS publica este MPN y GTIN para el modelo WIFI, no el II ni WIFI7 W.
  ['ASUS','TUF GAMING B850M-PLUS WIFI','90MB1IY0-M0EAY0','asus-tuf-b850m-plus-wifi','4711387764916',true],
  // https://www.gigabyte.com/es/Graphics-Card/GV-N506TWF2MAX-OC-16GD/sp
  ['Gigabyte','GV-N506TWF2MAX-OC-16GD','GV-N506TWF2MAX OC-16GD','gigabyte-5060ti-windforce-max-oc-16g','4719331356675'],
  // SKU publicado por Sparkle y referencia de distribución: solo con GTIN oficial en el feed.
  ['Sparkle','SA380E-6G','1A1-S00394100G','sparkle-arc-a380-elf','4711342290139',true]
];
function lookup(parts){
  const eans=new Map(), refs=new Map(), revisions=new Set(), aliasGtins=new Map();
  for(const p of parts){
    const brand=clean(p.brand), reference=clean(p.reference);
    if(!brand||!reference)continue;
    const ref=brandRef(brand,reference);
    const base=reference.replace(/\s+rev\.?\s*\d+(?:\.\d+)*$/i,'');
    if(base!==reference)revisions.add(brandRef(brand,base));
    if(refs.has(ref))refs.set(ref,null);else refs.set(ref,p);
    const gtin=normalizeGtin(p.ean);
    if(gtin)eans.set(gtin,eans.has(gtin)?null:p);
  }
  for(const [brand,canonical,upstream,id,gtin,requiresFeedGtin] of exactAliases){
    const old=refs.get(brandRef(brand,canonical)), key=brandRef(brand,upstream);
    if(old?.id===id&&(!gtin||normalizeGtin(old.ean)===normalizeGtin(gtin))&&!refs.has(key)){
      refs.set(key,old);
      if(requiresFeedGtin)aliasGtins.set(key,normalizeGtin(gtin));
    }
  }
  return {eans,refs,revisions,aliasGtins};
}
// Resolución marca+MPN exacto único sin GTIN: la misma identidad que
// select() acepta como match 'brand+mpn'. Duplicados y revisiones no
// resuelven, y los alias que exigen GTIN del feed tampoco.
export function resolveBrandMpn(parts,brand,mpn){
  if(!Array.isArray(parts)||!clean(brand,100)||!clean(mpn,150))return null;
  const index=lookup(parts), key=brandRef(brand,mpn);
  if(index.revisions.has(key)||index.aliasGtins.has(key))return null;
  return index.refs.get(key)??null;
}
function select(index,b,mpn,gtin,store){
  const key=brandRef(b,mpn), byRef=index.refs.get(key), byGtin=gtin&&index.eans.get(gtin);
  // Both merchants list at least two commercial SKUs under this model title.
  if(byRef?.id==='msi-pro-b760-p-ii'&&key===brandRef('MSI','PRO B760-P II'))return {reject:'retailer-sku-unresolved'};
  if(index.revisions.has(key)||byRef===null||(gtin&&byGtin===null))return {reject:'ambiguous-variant'};
  if(byGtin&&byRef&&byGtin.id!==byRef.id)return {reject:'identity-conflict'};
  if(byRef&&gtin&&normalizeGtin(byRef.ean)&&normalizeGtin(byRef.ean)!==gtin)return {reject:'identity-conflict'};
  if(index.aliasGtins.has(key)&&index.aliasGtins.get(key)!==gtin)return {reject:'alias-requires-exact-gtin'};
  if(byGtin&&byRef!==byGtin){
    // MediaMarkt: su MPN suele ser SKU propio o faltar; el GTIN exacto manda
    // y el título se verifica después. Un MPN que casa con otra ficha ya
    // salió como identity-conflict arriba.
    if(store==='mediamarkt'&&!byRef)return {part:byGtin,match:'gtin+title'};
    return {reject:'gtin-reference-needs-review'};
  }
  return {part:byRef??byGtin??null,match:byGtin?'gtin+mpn':byRef?'brand+mpn':null};
}
// Envío a domicilio que publica la propia tienda, para feeds que no lo traen.
// MediaMarkt (península y Baleares, paquetería, venta directa): gratis en
// pedidos superiores a 49 €; por debajo solo dice «desde 2,99 €», que no es
// un importe exacto y se queda «por confirmar». Leído el 2026-12-23 en
// https://www.mediamarkt.es/es/service/recogidas-y-env%C3%ADos
// Si la tienda lo cambia, actualizar aquí y en docs/PERMISOS.md.
export const storeShippingTerms=Object.freeze({
  mediamarkt:Object.freeze({freeAboveCents:4900,checkedOn:'2026-12-23'})
});
const shippingFields=['shipping','raw_shipping','shipping_cost','delivery_cost'];
// Lo que el feed dice del envío, tal cual y sin vacíos.
function declaredShipping(fields,offer){
  return [...shippingFields.map(k=>[k,fields[k]]),['shippingCost',offer.shippingCost],['offer.shipping_cost',offer.shipping_cost]]
    .filter(([,v])=>v!=null&&String(v).trim()!=='')
    .map(([k,v])=>k+'='+(typeof v==='object'?JSON.stringify(v):String(v)).slice(0,80));
}
// Solo si el feed no da un envío legible (parseShipping manda). Un texto que
// menciona cualquier número distinto de cero puede ser un porte: por confirmar.
function termsShipping(store,priceCents,declared){
  const terms=Object.hasOwn(storeShippingTerms,store)?storeShippingTerms[store]:null;
  const mayCost=declared.some(text=>/[1-9]/.test(text.slice(text.indexOf('=')+1)));
  return terms&&!mayCost&&priceCents>terms.freeAboveCents?0:null;
}
function parseShipping(fields,offer){
  const values=shippingFields.filter(k=>Object.hasOwn(fields,k)).map(k=>{
    const s=fields[k];
    const m=/^(?:ES::[^:]{1,60}:)?(\d{1,7}(?:[.,]\d{1,2})?) ?EUR$/i.exec(s)??/^(\d{1,7}(?:[.,]\d{1,2})?)$/.exec(s);
    return m?cents(m[1].replace(',','.')):null;
  });
  const declared=offer.shippingCost??offer.shipping_cost;
  if(declared!=null){
    const c=cents(typeof declared==='string'?declared.replace(/ ?EUR$/i,'').replace(',','.'):declared);
    if(c===null)return null;
    values.push(c);
  }
  if(!values.length||values.includes(null)||new Set(values).size!==1)return null;
  return values[0];
}
function marketplaceUrl(raw,cfg,publisherId,offerId){
  // Tracking query is the provider's fixed format, not a generic URL query.
  if(typeof raw!=='string'||raw.length>2048||/[\\\u0000-\u0020\u007f#]/.test(raw))return null;
  const m=/^https:\/\/pdt\.tradedoubler\.com\/click\?a\((\d+)\)p\((\d+)\)product\((\d+)-([A-Za-z0-9._-]+)\)ttid\((?:3|19)\)url\(([^()&]+)\)$/.exec(raw);
  if(!m||m[1]!==publisherId||Number(m[2])!==cfg.program||Number(m[3])!==cfg.feed||m[4]!==offerId)return null;
  let dest;
  try{
    const rawDest=decodeURIComponent(m[5]);
    dest=cfg.host==='www.mediamarkt.es'
      ?(()=>{try{const u=new URL(rawDest);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash?u:null;}catch{return null;}})()
      :fixedUrl(rawDest);
  }catch{return null;}
  if(!dest||!(dest.hostname===cfg.host||(cfg.host==='www.mediamarkt.es'&&dest.hostname==='mediamarkt.es')))return null;
  try{
    const path=decodeURIComponent(dest.pathname);
    const ok=cfg.host==='www.mediamarkt.es'
      ?/^\/(?:es|eu)\/product\/[^/\\?#]+\.html$/.test(path)
      :/^\/product\/[^/\\?#]+\/?$/.test(path);
    if(!ok)return null;
  }catch{return null;}
  return {affiliateUrl:raw,landingUrl:dest.href};
}

export function verifyTdCheckoutLink({store,publisherId,providerOfferId,affiliateUrl,landingUrl,feedId}={}){
  const cfg=tdStoreConfig(store,feedId)??(feedId===undefined&&store==='mediamarkt'?tdStoreConfig(store,Number(/product\((\d+)-/.exec(affiliateUrl??'')?.[1])):null);
  if(!cfg||typeof publisherId!=='string'||!/^\d{1,12}$/.test(publisherId)||
    typeof providerOfferId!=='string'||!/^[A-Za-z0-9._-]{1,64}$/.test(providerOfferId))return null;
  const urls=marketplaceUrl(affiliateUrl,cfg,publisherId,providerOfferId);
  return urls?.landingUrl===landingUrl?urls:null;
}
function observedPrice(history,fields,updated,offer={}){
  // MediaMarkt puede traer el precio en offers[].price o fields.price sin
  // historial: vale como precio observado en la fecha de modificación.
  if((!Array.isArray(history)||!history.length)&&offer.price&&typeof offer.price==='object'){
    history=[{date:updated,price:offer.price}];
  }else if((!Array.isArray(history)||!history.length)&&fields.price!==undefined){
    const raw=typeof fields.price==='string'?fields.price.replace(/ ?EUR$/i,'').replace(',','.'):fields.price;
    history=[{date:updated,price:{value:raw,currency:'EUR'}}];
  }
  if(!Array.isArray(history)||!history.length||history.length>200)return {reject:'unconfirmed-price'};
  const byTime=new Map();
  let latest=-Infinity;
  for(const entry of history){
    const date=entry?.date, currency=entry?.price?.currency, amount=cents(entry?.price?.value);
    if(!Number.isSafeInteger(date)||date<=0||typeof currency!=='string'||!/^[A-Z]{3}$/.test(currency)||!amount){
      return {reject:'invalid-price-history'};
    }
    const seen=byTime.get(date);
    if(seen&&(seen.currency!==currency||seen.amount!==amount))return {reject:'conflicting-price-history'};
    byTime.set(date,{currency,amount});
    latest=Math.max(latest,date);
  }
  const last=byTime.get(latest);
  if(latest!==updated||last.currency!=='EUR')return {reject:'unconfirmed-price'};
  const aliases=['SalePrice','sale_price'].filter(n=>Object.hasOwn(fields,n)).map(n=>{
    const value=fields[n];
    return typeof value==='string'?cents(value.replace(/ EUR$/,'')):null;
  });
  if(aliases.includes(null)||aliases.includes(0))return {reject:'invalid-declared-price'};
  if(new Set(aliases).size>1)return {reject:'conflicting-declared-price'};
  if(aliases.some(amount=>amount!==last.amount))return {reject:'declared-price-history-mismatch'};
  return {priceCents:last.amount};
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

// Forma real del feed MediaMarkt (vista previa 24915): el EAN viene en
// identifiers.ean (13 dígitos, sin campo gtin), a veces solo en groupingId
// («<ean>+<número>» o «<ean>-<número>»), mpn puede faltar y los
// reacondicionados traen EAN interno 240000…. identifiers puede llegar como
// objeto o como array {name,value}; se normaliza a objeto en minúsculas.
function identifierMap(raw){
  const out=Object.create(null);
  if(Array.isArray(raw)){
    for(const entry of raw){
      const name=clean(entry?.name??entry?.type??entry?.key,40).toLowerCase();
      if(name&&entry?.value!==undefined)out[name]=entry.value;
    }
  }else if(raw&&typeof raw==='object'){
    for(const [name,value] of Object.entries(raw))out[name.toLowerCase()]=value;
  }
  return out;
}
const eanText=value=>{
  if(typeof value==='number'&&Number.isSafeInteger(value))return String(value);
  return typeof value==='string'?value.replace(/[\s-]/g,''):'';
};
function feedEan(row,identifiers,fields){
  // fields.gtin declarado debe ser texto GS1 válido; si no, no hay rescate.
  const gtinFieldBad=Object.hasOwn(fields,'gtin')&&
    (typeof fields.gtin!=='string'||!normalizeGtin(fields.gtin));
  const candidates=[identifiers.ean,fields.ean,fields.gtin].map(eanText).filter(Boolean);
  const grouping=typeof row.groupingId==='string'?row.groupingId:'';
  const grouped=/^(\d{12,14})(?:\D|$)/.exec(grouping.trim())?.[1];
  if(grouped)candidates.push(grouped);
  const internal=candidates.some(c=>/^240000\d*$/.test(c));
  const valid=[...new Set(candidates.map(c=>normalizeGtin(c)).filter(Boolean))];
  // Un código declarado malformado nunca se rescata con otra fuente.
  const malformed=gtinFieldBad||candidates.some(c=>!normalizeGtin(c)&&!/^240000\d*$/.test(c));
  return {internal,gtin:valid.length===1?valid[0]:null,conflict:valid.length>1,
    declared:candidates.length>0,malformed};
}
// EAN declarado de la fila, solo para el diagnóstico: no decide identidad.
function declaredEan(row){
  const fields=Object.create(null);
  for(const field of Array.isArray(row?.fields)?row.fields:[]){
    if(field?.name==='ean'||field?.name==='gtin')fields[field.name]=field.value;
  }
  return feedEan(row??{},identifierMap(row?.identifiers),fields).gtin;
}
const refurbishedText=/\b(?:reacondicionad[oa]s?|refurbished|segunda mano|used|usad[oa]s?)\b/i;

export function previewTradeDoubler(pages,{store,publisherId,parts,asOf,vatConfirmed=false,peninsulaShippingConfirmed=false,maxAgeHours=36,feedId}={}){
  const cfg=tdStoreConfig(store,feedId);
  if(!cfg||typeof publisherId!=='string'||!/^\d{1,12}$/.test(publisherId)||!Array.isArray(parts)||
    !Array.isArray(pages)||!pages.length||pages.length>500||
    !Number.isInteger(maxAgeHours)||maxAgeHours<1||maxAgeHours>72)throw new TypeError('Configuración del piloto no válida.');
  const now=typeof asOf==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(asOf)?Date.parse(asOf):NaN;
  if(!Number.isFinite(now)||new Date(now).toISOString()!==asOf.replace(/(\d\d:\d\d:\d\d)Z$/,'$1.000Z'))throw new TypeError('Se requiere una fecha UTC válida.');
  const index=lookup(parts), rejected={}, seen=new Set(), observations=[], catalogueReview=[], photoReview=[], identityReview=[], scopeReview=[];
  // Filas cuyo EAN es el de una ficha del catálogo y aun así se descartan:
  // el log del build dice qué ficha se pierde y por qué.
  const catalogueRejected=[];
  let scanned=0,total=null,rowPart=null;
  const skip=reason=>{
    rejected[reason]=(rejected[reason]??0)+1;
    if(rowPart)catalogueRejected.push({productId:rowPart.id,reason});
  };
  for(const page of pages){
    const hits=page?.productHeader?.totalHits;
    if(!Number.isInteger(hits)||hits<1||hits>50000||(total!==null&&total!==hits)||!Array.isArray(page.products)||
      !page.products.length||page.products.length>1000)throw new TypeError('Página del feed ausente, errónea o incoherente.');
    total=hits;
    for(const row of page.products){
      if(++scanned>total)throw new RangeError('Las páginas superan el total anunciado.');
      rowPart=index.eans.get(declaredEan(row))??null;
      if(!Array.isArray(row?.offers)||row.offers.length!==1||(row.fields!==undefined&&(!Array.isArray(row.fields)||row.fields.length>200))){skip('invalid-row');continue;}
      const offer=row.offers[0], offerId=clean(typeof offer?.sourceProductId==='number'&&Number.isSafeInteger(offer.sourceProductId)?String(offer.sourceProductId):offer?.sourceProductId,64);
      if(Number(offer?.feedId)!==cfg.feed||!/^[A-Za-z0-9._-]{1,64}$/.test(offerId)){skip('wrong-feed-or-id');continue;}
      if(seen.has(offerId))throw new Error('Oferta repetida: revisa la paginación antes de usar este lote.');
      seen.add(offerId);
      const urls=marketplaceUrl(offer.productUrl??offer.url??offer.link??row.productUrl,cfg,publisherId,offerId);
      if(!urls){skip('invalid-affiliate-link');continue;}
      const updated=offer.modified;
      if(!Number.isSafeInteger(updated)||updated<=0||updated>now||now-updated>=maxAgeHours*3600000){skip('stale-or-invalid-date');continue;}
      const fields=Object.create(null);
      let duplicates=false;
      for(const field of row.fields??[]){
        const name=clean(field?.name,80);
        if(!name)continue;
        if(Object.hasOwn(fields,name))duplicates=true;
        // EAN/precio pueden venir numéricos: clean() los dejaría vacíos.
        fields[name]=['gtin','ean','price','sale_price','SalePrice'].includes(name)?field.value:clean(field.value,500);
      }
      if(duplicates){skip('duplicate-field');continue;}
      const identifiers=identifierMap(row.identifiers);
      const b=clean(row.brand,100)||clean(row.manufacturer,100)||clean(fields.brand,100)||
        clean(fields.manufacturer,100)||clean(identifiers.brand,100);
      const mpn=clean(identifiers.mpn,150)||clean(fields.mpn,150)||
        clean(fields.manufacturer_part_number,150)||clean(fields.manufacturerPartNumber,150);
      const ean=feedEan(row,identifiers,fields);
      // Reacondicionados MediaMarkt: EAN interno 240000… o condición/título
      // declarado. Nunca se publican como producto nuevo.
      const declaredCondition=clean(offer.condition,40)||clean(fields.condition,40);
      if(store==='mediamarkt'&&(ean.internal||refurbishedText.test(declaredCondition)||
        refurbishedText.test(clean(row.name,250)))){skip('refurbished-or-internal-ean');continue;}
      const gtin=ean.gtin;
      if(ean.conflict){skip('conflicting-ean');continue;}
      if(ean.malformed||(ean.declared&&!gtin)){skip('invalid-gtin');continue;}
      if((!b||!mpn)&&!(store==='mediamarkt'&&gtin)){skip('missing-brand-or-mpn');continue;}
      // MediaMarkt tiene marketplace: si el feed declara vendedor y no es
      // MediaMarkt, la oferta no se publica como tienda propia.
      if(store==='mediamarkt'){
        const seller=clean(fields.seller,120)||clean(fields.merchant,120)||clean(fields.vendor,120)||clean(offer.seller,120);
        if(seller&&!/^mediamarkt(?:\.es)?$/i.test(seller)){skip('marketplace-seller');continue;}
        // Sin vendedor declarado, el artículo lo delata: la venta directa
        // usa números de 7 cifras y los de 8 o más son de terceros
        // (observado en mediamarkt.es el 22-12-2026). Solo venta directa.
        if(/\d{8,}\.html$/.test(new URL(urls.landingUrl).pathname)){skip('marketplace-article');continue;}
      }
      const {part,match,reject}=select(index,b,mpn,gtin,store);
      if(reject){
        skip(reject);
        identityReview.push({merchantId:store,reason:reject,brand:b,reference:mpn,gtin,
          suggestedPartId:gtin?index.eans.get(gtin)?.id??null:null,landingUrl:urls.landingUrl});
        continue;
      }
      const label=row.categories?.[0];
      const rawCategory=label?.name??label?.tdCategoryName??clean(fields.category,300);
      if(label?.name&&label?.tdCategoryName&&label.name!==label.tdCategoryName){skip('category-conflict');continue;}
      const category=typeof rawCategory==='string'&&rawCategory.length<=300?rawCategory.split('>').map(x=>clean(x)).filter(Boolean).join(' > '):'';
      const type=categoryType(category,part);
      const name=clean(row.name,250)||clean(fields.name,250)||clean(fields.title,250);
      const imageUrl=picture(row.productImage?.url??row.productImage??row.imageUrl??
        fields.image_url??fields.imageUrl??fields.image);
      const observedAt=new Date(updated).toISOString();
      if(!part){
        const accessory=type&&name&&accessoryLead(type,name);
        if(accessory){
          scopeReview.push({merchantId:store,reason:accessory,category,type,name,brand:b,reference:mpn,gtin});
          skip(accessory);
          continue;
        }
        if(type&&name)catalogueReview.push({merchantId:store,offerId,category,type,name,brand:b,reference:mpn,gtin,landingUrl:urls.landingUrl,observedAt});
        skip(type?'candidate-needs-manufacturer-verification':'outside-catalogue');
        continue;
      }
      // MediaMarkt usa categorías propias («Componentes y accesorios
      // gaming», «SSD internos»): con EAN exacto basta el título, traiga o
      // no el MPN del fabricante. Una categoría reconocida de otro tipo
      // sigue descartando la fila.
      const titleDecides=match==='gtin+title'||(store==='mediamarkt'&&match==='gtin+mpn'&&!type);
      if(titleDecides&&(!titleIdentity(part,name)||accessoryTitle.test(normText(name)))){
        skip('gtin-title-mismatch');continue;
      }
      if(part.browseOnly||(type&&part.type!==type)||(!type&&!titleDecides)){
        skip('not-selectable-or-category-mismatch');continue;
      }
      // Foto candidata, también si la ficha ya tiene foto Icecat: alimenta
      // la galería (Icecat primero, tiendas después). Puerta de identidad:
      // GTIN del feed = EAN de la ficha, o —aprobado por Roberto el
      // 2026-12-17— marca+MPN exacto único cuando el feed no declara GTIN
      // válido (match 'brand+mpn' ya garantiza unicidad: duplicados y
      // revisiones se rechazan en select). Si el feed declara un GTIN que
      // no casa con la ficha no hay foto por esta vía, y MediaMarkt queda
      // fuera: su identidad sin GTIN no es la auditada.
      const feedPhoto=imageUrl&&(gtin?gtin===normalizeGtin(part.ean):
        store!=='mediamarkt'&&match==='brand+mpn')?imageUrl:null;
      if(feedPhoto){
        photoReview.push({merchantId:store,productId:part.id,gtin,match,brand:b,reference:mpn,imageUrl:feedPhoto,landingUrl:urls.landingUrl,affiliateUrl:urls.affiliateUrl,publicationAllowed:true});
      }
      const priced=observedPrice(offer.priceHistory,fields,updated,offer);
      if(priced.reject){skip(priced.reject);continue;}
      const {priceCents}=priced;
      const stockQty=/^\d{1,8}(?:[,.]0+)?$/.test(fields.stock??'')?Number(fields.stock.replace(',','.')):null;
      const availability=typeof offer.availability==='string'?offer.availability.trim().toLowerCase().replace(/[_-]/g,' '):'';
      const inStockFlag=offer.inStock===true||fields.in_stock==='true'||fields.in_stock==='1';
      const stock=availability==='out of stock'&&(inStockFlag||stockQty>0)?'unknown':
        (availability==='in stock'||availability==='available'||inStockFlag)&&(stockQty===null||stockQty>0)?'in-stock':
        availability==='out of stock'&&(stockQty===null||stockQty===0)?'out-of-stock':'unknown';
      const rawCondition=declaredCondition.trim().toLowerCase();
      const condition=['new','nuevo'].includes(rawCondition)?'new':['used','usado'].includes(rawCondition)?'used':['refurbished','reacondicionado'].includes(rawCondition)?'refurbished':'unknown';
      const listedShippingCents=parseShipping(fields,offer);
      const declared=listedShippingCents===null?declaredShipping(fields,offer):[];
      const termsShippingCents=termsShipping(store,priceCents,declared);
      observations.push({sourceId:'td-'+store,offerId:'td-'+createHash('sha256').update(offerId).digest('hex').slice(0,40),
        merchantId:store,sellerId:store,zone,observedAt,currency:'EUR',priceCents,
        shippingCents:peninsulaShippingConfirmed===true?listedShippingCents:null,vatIncluded:vatConfirmed===true?true:null,
        stock,condition,brand:part.brand,reference:part.reference,url:urls.landingUrl,
        productId:part.id,match,retailerMpn:mpn||null,gtin,providerOfferId:offerId,listedShippingCents,termsShippingCents,
        ...(declared.length?{unreadShipping:declared}:{}),affiliateUrl:urls.affiliateUrl,
        imageUrl:feedPhoto});
    }
  }
  return {asOf,store,feedId:cfg.feed,total,scanned,complete:scanned===total,
    observations,catalogueReview,photoReview,identityReview,scopeReview,catalogueRejected,rejected};
}
