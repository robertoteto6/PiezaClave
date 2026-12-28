import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mergePriceSnapshots,preparePriceSnapshot,snapshotModule} from '../lib/price-snapshot.mjs';
import {offer,asOf,pilotIds} from '../scripts/price-fixtures.mjs';
import {pricesFor} from '../public/price-view.js';
import {parsePublishedPricesModule} from '../scripts/tradedoubler-sync.mjs';
import {realProducts} from '../public/real-catalog.js';

const [id]=pilotIds;
const link='https://tienda.ejemplo.es/modelo';
const row=(patch={})=>offer('a',id,{url:link,...patch});
const opts=(patch={})=>({asOf,sourcePolicy:new Map([['a',{allowed:true,publishAllowed:true,healthy:true,merchantId:'a',
  publicMerchant:'Comercio de prueba',publicSellers:{'seller-a':'Vendedor de prueba'},hosts:['tienda.ejemplo.es','a.example'],maxAgeMinutes:60,...patch}]])});
test('solo transforma datos con permiso de publicación y nombres comerciales explícitos',()=>{
  const rows=[row({sourceSecret:'NO-ES-PUBLICO',internalNotes:'NO-ES-PUBLICO'})];
  for(const p of [{allowed:false},{publishAllowed:false},{publishAllowed:'true'},{publicSellers:{}},{healthy:false}]){
    assert.deepEqual(preparePriceSnapshot(rows,opts(p)),[]);
  }
  const out=preparePriceSnapshot(rows,opts());
  assert.equal(out.length,1);
  assert.equal(out[0].observedAt,'2026-12-03T13:49:00.000Z');
  assert.equal(out[0].expiresAt,'2026-12-03T14:49:00.000Z');
  assert.equal(out[0].reference,realProducts.find(p=>p.id===id).reference);
  assert.doesNotMatch(JSON.stringify(out),/NO-ES-PUBLICO|sourceId|sellerId|offerId|observedMs/);
  const part=realProducts.find(p=>p.id===id);
  assert.equal(pricesFor(part,out,Date.parse(asOf)).status,'one');
  assert.equal(pricesFor(part,out,Date.parse(out[0].expiresAt)).status,'empty');
});
test('una observación posterior invalida la anterior y porta desconocidos no se traducen en cero',()=>{
  const fresh=row({shippingCents:null,observedAt:asOf});
  const out=preparePriceSnapshot([row(),fresh],opts());
  assert.equal(out.length,1);
  assert.equal(out[0].shippingCents,null);
  assert.equal(pricesFor(realProducts.find(p=>p.id===id),out,Date.parse(asOf)).unranked.length,1);
  assert.deepEqual(preparePriceSnapshot([row(),{...fresh,stock:'out-of-stock'}],opts()),[]);
  assert.deepEqual(preparePriceSnapshot([row(),{...fresh,url:'https://tienda.ejemplo.es/modelo?private=1'}],opts()),[]);
});
test('no transfiere enlaces sintéticos, parámetros secretos, fragmentos o rutas sin permiso',()=>{
  for(const url of ['https://a.example/p','https://tienda.ejemplo.es/item#private','https://tienda.ejemplo.es/item?token=hidden',
    'https://tienda.ejemplo.es/item?fallback=1','https://other.example.es/sku']){
    assert.deepEqual(preparePriceSnapshot([row({url})],opts({publicQueryKeys:['token','campaign']})),[]);
  }
  const ok='https://tienda.ejemplo.es/item?campaign=approved';
  assert.equal(preparePriceSnapshot([row({url:ok})],opts({publicQueryKeys:['campaign'],affiliate:true}))[0].affiliate,true);
});
test('la serialización mantiene datos como texto y no crea marcas HTML',async()=>{
  const out=preparePriceSnapshot([row()],opts({publicMerchant:'<script>prueba</script>'}));
  const contents=snapshotModule(out);
  assert.doesNotMatch(contents,/<script|<\/script>/);
  const result=await import('data:text/javascript,'+encodeURIComponent(contents));
  assert.deepEqual(result.publishedPrices,out);
});

test('una ficha barata no publicable no oculta otra oferta independiente de la misma tienda',()=>{
  const unauthorized=row({offerId:'independent-1',priceCents:10000,url:link+'?dato-no-publico=1'});
  const valid=row({offerId:'independent-2',priceCents:11000,url:link+'/otra-ficha'});
  const out=preparePriceSnapshot([unauthorized,valid],opts());
  assert.equal(out.length,1);
  assert.equal(out[0].url,valid.url);
  assert.equal(out[0].priceCents,11000);
  assert.deepEqual(preparePriceSnapshot([valid,{...unauthorized,offerId:valid.offerId,observedAt:asOf}],opts()),[]);
});

test('mergePriceSnapshots combina múltiples tiendas, deduplica y filtra caducadas o inválidas',async()=>{
  const part=realProducts.find(p=>p.id===id);
  const makeRow=(merchantId,merchant,patch={})=>({
    productId:part.id,brand:part.brand,reference:part.reference,zone:'ES-PENINSULA',
    merchantId,merchant,seller:merchant,currency:'EUR',priceCents:10000,shippingCents:390,
    vatIncluded:true,stock:'in-stock',condition:'new',
    observedAt:'2026-12-03T13:00:00.000Z',expiresAt:'2026-12-04T13:00:00.000Z',
    affiliate:true,priceSource:'feed',url:'https://tienda.ejemplo.es/'+merchantId,...patch
  });
  const pcboxOld=makeRow('pcbox','PCBox',{merchantGroup:'ticnova',priceCents:10500,observedAt:'2026-12-03T12:00:00.000Z'});
  const pcboxNew=makeRow('pcbox','PCBox',{merchantGroup:'ticnova',priceCents:10100,observedAt:'2026-12-03T13:30:00.000Z'});
  const beep=makeRow('beep','Beep',{merchantGroup:'ticnova',priceCents:10300});
  const futureShop=makeRow('coolmod','Coolmod',{priceCents:9800,shippingCents:495,affiliate:false});
  const expired=makeRow('vieja','Vieja',{expiresAt:'2026-12-03T13:59:59.000Z'});
  const invalidHost=makeRow('mala','Mala',{url:'https://shop.example/item'});
  const merged=mergePriceSnapshots([[pcboxOld,pcboxNew,beep],[futureShop,expired,invalidHost]],{asOf});
  assert.deepEqual(merged.rows.map(r=>[r.merchantId,r.priceCents+r.shippingCents]),[
    ['coolmod',10295],['pcbox',10490],['beep',10690]
  ]);
  assert.equal(merged.rejected['expired-or-future'],1);
  assert.equal(merged.rejected['invalid-row'],1);
  const mod=snapshotModule(merged.rows,{header:'Ofertas vigentes de prueba'});
  const imported=await import('data:text/javascript,'+encodeURIComponent(mod));
  assert.deepEqual(imported.publishedPrices,merged.rows);
});

test('el formato ligero devuelve cada oferta igual y el siguiente refresco la lee',async()=>{
  const base={productId:'pieza-a',brand:'Marca',reference:'REF-A',zone:'ES-PENINSULA',merchantId:'a',merchant:'Tienda </script>',
    seller:'Tienda',currency:'EUR',priceCents:10000,shippingCents:590,vatIncluded:true,stock:'in-stock',condition:'new',
    observedAt:'2026-12-28T00:22:59.057Z',expiresAt:'2026-12-29T12:22:59.057Z',affiliate:true,url:'https://a.example/1'};
  const photo='https://www.neobyte.es/1-large_default/a.jpg',other='https://www.neobyte.es/2-large_default/a.jpg';
  const rows=[
    base,
    {...base,merchantId:'b',shippingCents:null,merchantGroup:'grupo',priceSource:'feed',imageUrl:photo},
    {...base,productId:'pieza-b',reference:'REF-B',imageUrl:photo,imageUrls:[photo,other]},
    // Formas que no se pueden abreviar: fechas sin milisegundos y fotos sueltas.
    {...base,productId:'pieza-c',observedAt:'2026-12-28T00:00:00Z',expiresAt:'2026-12-29T00:00:00Z',imageUrls:[other]},
    {...base,productId:'pieza-d',expiresAt:'2026-12-29T00:00:00Z',imageUrl:photo,imageUrls:[other,photo]}
  ];
  const mod=snapshotModule(rows);
  assert.doesNotMatch(mod,/<script|<\/script>/);
  const imported=await import('data:text/javascript,'+encodeURIComponent(mod));
  assert.deepEqual(imported.publishedPrices,rows);
  assert.ok(Object.isFrozen(imported.publishedPrices));
  assert.deepEqual(parsePublishedPricesModule(mod),rows);
  assert.deepEqual(parsePublishedPricesModule(snapshotModule(rows,{compact:false})),rows);
  assert.deepEqual(parsePublishedPricesModule(snapshotModule([])),[]);
  assert.equal(parsePublishedPricesModule(mod.slice(0,mod.indexOf('\n));'))),null);
});
