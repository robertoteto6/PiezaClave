// Formato ligero de public/price-data.js: lo que comparten las ofertas de una
// tienda o de una pieza se escribe una sola vez. La web descarga menos y sigue
// recibiendo en publishedPrices las mismas ofertas, campo a campo.

// Milisegundos solo si se puede reconstruir el mismo texto.
const millis=value=>{const ms=Date.parse(value);return Number.isFinite(ms)&&new Date(ms).toISOString()===value?ms:null;};

export function packPrices(rows){
  const profiles=[], known=new Map(), products=[];
  let product=null;
  for(const row of rows){
    const {productId,brand,reference,priceCents,shippingCents,observedAt,expiresAt,url,...rest}=row;
    // La foto principal es la primera de la lista: se escribe una vez.
    const {imageUrl,imageUrls,...shared}=rest;
    let images=null;
    if(imageUrls===undefined)images=typeof imageUrl==='string'?[imageUrl]:null;
    else if(Array.isArray(imageUrls)&&imageUrls.length>1&&imageUrls[0]===imageUrl)images=imageUrls;
    const profile=images?shared:rest, key=JSON.stringify(profile);
    if(!known.has(key))known.set(key,profiles.push(profile)-1);
    if(!product||product[0]!==productId||product[1]!==brand||product[2]!==reference){
      products.push(product=[productId,brand,reference]);
    }
    const seen=millis(observedAt), until=millis(expiresAt);
    product.push([known.get(key),priceCents,shippingCents,seen??observedAt,
      seen===null||until===null?expiresAt:until-seen,url,...(images??[])]);
  }
  return {profiles,products};
}

// Va copiada dentro de price-data.js: no puede usar nada de fuera de su cuerpo.
export function unpackPrices({profiles,products}){
  const date=ms=>new Date(ms).toISOString(), rows=[];
  for(const [productId,brand,reference,...offers] of products){
    for(const [profile,priceCents,shippingCents,seen,life,url,...images] of offers){
      rows.push({productId,brand,reference,...profiles[profile],priceCents,shippingCents,
        observedAt:typeof seen==='number'?date(seen):seen,
        expiresAt:typeof life==='number'?date(seen+life):life,
        ...(images.length?{imageUrl:images[0]}:{}),...(images.length>1?{imageUrls:images}:{}),url});
    }
  }
  return rows;
}
