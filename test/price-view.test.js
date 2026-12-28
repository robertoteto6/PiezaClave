import {test} from 'node:test';
import assert from 'node:assert/strict';
import {priceOrderKeys,pricesFor,priceSummary,loadPublishedPrices,nextPriceChange,summarizeBuildPrices} from '../public/price-view.js';
const part={id:'p',brand:'Example',reference:'ABC rev. 2.0'};
const now=Date.parse('2026-12-05T08:30:00.000Z');
const offer=(shop,patch={})=>({productId:'p',reference:part.reference,brand:part.brand,zone:'ES-PENINSULA',currency:'EUR',vatIncluded:true,stock:'in-stock',condition:'new',
  merchantId:shop,merchant:shop,seller:shop,url:'https://'+shop+'.example/item',priceCents:10000,shippingCents:0,
  observedAt:'2026-12-05T08:00:00.000Z',expiresAt:'2026-12-05T09:00:00.000Z',...patch});
test('la web no trae ofertas sintéticas ni declara que cero sea un precio',async()=>{
  const loaded=await loadPublishedPrices();
  assert.ok(Array.isArray(loaded));
  assert.deepEqual(pricesFor(part),{ranked:[],unranked:[],status:'empty'});
  for(const row of loaded){
    assert.doesNotMatch(row.merchant,/Tienda demo|PC Delta|PC Órbita/i);
    assert.doesNotMatch(row.url,/\.example\b|localhost/i);
    assert.equal(row.currency,'EUR');
    assert.equal(row.zone,'ES-PENINSULA');
    assert.ok(Number.isSafeInteger(row.priceCents)&&row.priceCents>0);
  }
});
test('ordena por coste entregado, deduplica comercios y no presenta portes desconocidos como gratis',()=>{
  const {ranked,unranked,status}=pricesFor(part,[offer('a',{shippingCents:699}),offer('b',{priceCents:10200}),
    offer('b',{priceCents:10300,seller:'otro'}),offer('c',{priceCents:9000,shippingCents:null})],now);
  assert.equal(status,'compared');
  assert.deepEqual(ranked.map(x=>[x.merchantId,x.total]),[['b',10200],['a',10699]]);
  assert.deepEqual(unranked.map(x=>[x.merchantId,x.total]),[['c',null]]);
  assert.equal(pricesFor(part,[offer('a'),offer('b')],now).status,'tie');
  assert.equal(pricesFor(part,[offer('a'),offer('a',{seller:'otro'})],now).status,'one');
});
test('rechaza caducidad, precio cero, IVA desconocido, falta de stock, variante y destino distintos',()=>{
  const rows=[{expiresAt:'2026-12-05T08:30:00.000Z'},{expiresAt:'2026-12-31T08:30:00.000Z'},{observedAt:'2026-12-05T08:31:00.000Z'},
    {priceCents:0},{shippingCents:-1},{vatIncluded:null},{stock:'unknown'},{condition:'used'},{reference:'ABC rev. 1.0'},
    {productId:'other'},{brand:'Other'},{zone:'ES-CANARIAS'},{currency:'USD'},{url:'http://a.example'},{url:'https://u@a.example'}];
  assert.deepEqual(pricesFor(part,rows.map(patch=>offer('a',patch)),now),{ranked:[],unranked:[],status:'empty'});
});

// Las tiendas elegidas se comprueban aparte, en cheapestBasket.
const costs=(...args)=>{const {picks,...rest}=summarizeBuildPrices(...args);assert.equal(picks.filter(Boolean).length,rest.covered);return rest;};
test('suma solo costes entregados vigentes y separa una oferta sin portes de la ausencia de oferta',()=>{
  const second={...part,id:'b',reference:'ABC 2 TB'};
  const third={...part,id:'c',reference:'ABC 4 TB'};
  const partial=offer('a',{productId:second.id,reference:second.reference,shippingCents:null,priceCents:7000});
  const entries=[offer('a',{shippingCents:699}),offer('b',{priceCents:10000,shippingCents:10}),partial];
  assert.deepEqual(costs([part,second,third],entries,now),
    {count:3,covered:1,shippingPending:1,missing:1,subtotal:10010,shippingCents:10});
  assert.deepEqual(costs([part,second],entries,Date.parse(partial.expiresAt)),
    {count:2,covered:0,shippingPending:0,missing:2,subtotal:null,shippingCents:0});
  assert.deepEqual(costs([part,second],entries.concat({...partial,shippingCents:0}),now),
    {count:2,covered:2,shippingPending:0,missing:0,subtotal:17010,shippingCents:10});
});
test('programa el siguiente cambio observable y no vuelve a anunciar un precio vencido',()=>{
  const later=offer('b',{observedAt:'2026-12-05T08:40:00.000Z',expiresAt:'2026-12-05T09:10:00.000Z'});
  const invalid=offer('c',{expiresAt:'2026-12-15T08:35:00.000Z'});
  assert.equal(nextPriceChange([offer('a'),later,invalid,null],now),Date.parse(later.observedAt));
  assert.equal(nextPriceChange([offer('a'),later],Date.parse(later.observedAt)),Date.parse(offer('a').expiresAt));
  assert.equal(nextPriceChange([offer('a'),later],Date.parse(later.expiresAt)),null);
});
test('resume mejor precio, tienda, empates y futuras tiendas sin simular portes',()=>{
  const fmt=c=>(c/100).toFixed(2).replace('.',',')+' €';
  const empty=priceSummary(part,[],now,fmt);
  assert.deepEqual([empty.state,empty.label],
    ['empty','Sin precio verificado']);

  const pcboxOnly=priceSummary(part,[offer('pcbox',{merchant:'PCBox',priceCents:4600,shippingCents:390})],now,fmt);
  assert.equal(pcboxOnly.state,'one');
  assert.equal(pcboxOnly.label,'46,00 € + 3,90 € envío en PCBox');

  const pcboxWins=priceSummary(part,[
    offer('pcbox',{merchant:'PCBox',merchantGroup:'ticnova',priceCents:4500,shippingCents:390}),
    offer('beep',{merchant:'Beep',merchantGroup:'ticnova',priceCents:4700,shippingCents:390})
  ],now,fmt);
  assert.equal(pcboxWins.state,'compared');
  assert.equal(pcboxWins.label,'45,00 € + 3,90 € envío en PCBox · Comparar 2 tiendas');

  const tied=priceSummary(part,[
    offer('pcbox',{merchant:'PCBox',merchantGroup:'ticnova',priceCents:4600,shippingCents:390}),
    offer('beep',{merchant:'Beep',merchantGroup:'ticnova',priceCents:4600,shippingCents:390})
  ],now,fmt);
  assert.equal(tied.state,'tie');
  assert.equal(tied.label,'46,00 € + 3,90 € envío en Beep y PCBox · Comparar 2 tiendas');

  const threeStores=priceSummary(part,[
    offer('pcbox',{merchant:'PCBox',merchantGroup:'ticnova',priceCents:4600,shippingCents:390}),
    offer('beep',{merchant:'Beep',merchantGroup:'ticnova',priceCents:4700,shippingCents:390}),
    offer('coolmod',{merchant:'Coolmod',priceCents:4400,shippingCents:395})
  ],now,fmt);
  assert.equal(threeStores.state,'compared');
  assert.equal(threeStores.label,'44,00 € + 3,95 € envío en Coolmod · Comparar 3 tiendas');

  const pending=priceSummary(part,[offer('pcbox',{merchant:'PCBox',priceCents:4600,shippingCents:null})],now,fmt);
  assert.equal(pending.state,'unranked');
  assert.equal(pending.label,'46,00 € + envío en PCBox · Envío por confirmar');
});
test('galería de tienda: deduplica la misma imagen entre tiendas y caduca con la oferta',async()=>{
  const {feedPhotosFor,feedPhotoFor}=await import('../public/price-view.js');
  const img='https://pcbox.vteximg.com.br/arquivos/ids/123/foto.jpg?v=1';
  const rows=[
    offer('pcbox',{merchant:'PCBox',priceCents:9000,imageUrl:img}),
    offer('beep',{merchant:'Beep',priceCents:9100,imageUrl:'https://beepes.vteximg.com.br/arquivos/ids/123/foto.jpg?v=2'}),
    offer('mediamarkt',{merchant:'MediaMarkt',priceCents:9200,imageUrl:'https://assets.mmsrg.com/isr/1/c1/-/ASSET_MMS_1/fee_786_587_png'}),
    offer('otra',{merchant:'Otra',priceCents:8000,imageUrl:'https://example.com/foto.jpg'})
  ];
  const photos=feedPhotosFor(part,rows,now);
  assert.deepEqual(photos.map(p=>p.merchantId),['pcbox','mediamarkt']);
  // Miniatura VTEX redimensionada por URL; la principal queda original y
  // otros CDN no se tocan.
  assert.equal(photos[0].src,img);
  assert.equal(photos[0].thumb,'https://pcbox.vteximg.com.br/arquivos/ids/123-160-160/foto.jpg?v=1');
  assert.equal(photos[1].thumb,photos[1].src);
  assert.equal(photos[0].medium,'https://pcbox.vteximg.com.br/arquivos/ids/123-500-500/foto.jpg?v=1');
  assert.equal(feedPhotoFor(part,rows,now).merchantId,'pcbox');
  // Al caducar las ofertas, sus fotos desaparecen de la galería.
  assert.deepEqual(feedPhotosFor(part,rows,Date.parse('2026-12-05T09:00:00.000Z')),[]);
  // Con foto Icecat en la ficha, las de tienda siguen disponibles.
  assert.equal(feedPhotosFor({...part,image:{src:'https://images.icecat.biz/x.jpg'}},rows,now).length,2);
});
test('galería de tienda: la foto que solo enseña la caja va detrás de las de la pieza',async()=>{
  const {feedPhotosFor}=await import('../public/price-view.js');
  const boxed='https://pcbox.vteximg.com.br/arquivos/ids/3073440/caja.jpg?v=1', piece='https://pcbox.vteximg.com.br/arquivos/ids/124/pieza.jpg?v=1';
  const order=imageUrls=>feedPhotosFor(part,[offer('pcbox',{merchant:'PCBox',imageUrl:imageUrls[0],imageUrls})],now).map(p=>p.src);
  assert.deepEqual(order([boxed,piece]),[piece,boxed]);
  assert.deepEqual(order([piece,boxed]),[piece,boxed]);
  // Si no hay otra, se enseña igual: solo cambia el orden.
  assert.deepEqual(order([boxed]),[boxed]);
});
test('el orden por precio usa el total con envío, separa el envío por confirmar y omite piezas sin oferta',()=>{
  const other={...part,id:'q'}, none={...part,id:'r'}, stale={...part,id:'s'};
  const rows=[
    offer('caro',{priceCents:5000,shippingCents:900}),offer('barato',{priceCents:5500,shippingCents:0}),
    offer('sin-envio',{productId:'q',priceCents:100,shippingCents:null}),
    offer('caducada',{productId:'s',expiresAt:'2026-12-05T08:10:00.000Z'})
  ];
  assert.deepEqual([...priceOrderKeys([part,other,none,stale],rows,now)],[['p',[0,5500]],['q',[1,100]]]);
});
