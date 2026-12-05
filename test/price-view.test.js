import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pricesFor,publishedPrices} from '../public/price-view.js';
const part={id:'p',brand:'Example',reference:'ABC rev. 2.0'};
const now=Date.parse('2026-12-05T08:30:00.000Z');
const offer=(shop,patch={})=>({productId:'p',reference:part.reference,brand:part.brand,zone:'ES-PENINSULA',currency:'EUR',vatIncluded:true,stock:'in-stock',condition:'new',
  merchantId:shop,merchant:shop,seller:shop,url:'https://'+shop+'.example/item',priceCents:10000,shippingCents:0,
  observedAt:'2026-12-05T08:00:00.000Z',expiresAt:'2026-12-05T09:00:00.000Z',...patch});
test('la web no trae ninguna oferta de ejemplo ni declara que cero sea un precio',()=>{
  assert.equal(publishedPrices.length,0);
  assert.deepEqual(pricesFor(part),{ranked:[],unranked:[],status:'empty'});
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
