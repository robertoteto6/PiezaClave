import {test} from 'node:test';
import assert from 'node:assert/strict';
import {comparePilot} from '../lib/price-pilot.mjs';
import {asOf,offer,pilotIds,policy,scenario} from '../scripts/price-fixtures.mjs';

const [id,id2]=pilotIds;
const run=(rows,sourcePolicy=policy(),zone)=>comparePilot(rows,{sourcePolicy,asOf,zone});
const selected=(rows,sourcePolicy)=>run(rows,sourcePolicy).products[id];
test('el piloto cubre seis referencias exactas y desglosa por qué una oferta no se compara',()=>{
  const {products,rejected,notRanked}=run(scenario());
  assert.deepEqual(pilotIds.map(id=>products[id].status),['compared','one-merchant','lowest-tied','no-verified-offers','no-verified-offers','no-verified-offers']);
  assert.equal(products[id].bestMerchantId,'b');
  assert.equal(products[id].ranked[0].deliveredCents,20300);
  assert.equal(products[pilotIds[2]].bestMerchantId,null);
  assert.equal(notRanked['shipping-unknown'],1);
  assert.equal(notRanked['different-zone'],1);
  assert.equal(rejected['unmatched-reference'],1);
});
test('dos vendedores del mismo marketplace no hacen dos tiendas; el mejor conserva su vendedor',()=>{
  const result=selected([offer('a',id,{sellerId:'partner-2',shippingCents:0}),offer('a')]);
  assert.equal(result.status,'one-merchant');
  assert.equal(result.bestMerchantId,null);
  assert.equal(result.ranked[0].sellerId,'partner-2');
});
test('nuevas observaciones sustituyen a las anteriores, incluidos stock y portes desconocidos',()=>{
  for(const patch of [{stock:'unknown'},{shippingCents:null},{priceCents:null},{vatIncluded:null}]){
    const fresh=offer('a',id,{observedAt:asOf,...patch});
    for(const rows of [[offer('a'),fresh],[fresh,offer('a')]])assert.equal(selected(rows).status,'no-verified-offers');
  }
});
test('un cambio de referencia o un enlace inválido no resucita un precio antiguo',()=>{
  for(const patch of [{reference:'DUAL-RTX5060-OTRA'},{url:'http://a.example/p'}]){
    assert.equal(selected([offer('a'),offer('a',id,{observedAt:asOf,...patch})]).status,'no-verified-offers');
  }
  const changed=offer('a',id2,{offerId:id,observedAt:asOf});
  const result=run([offer('a'),changed]);
  assert.equal(result.products[id].status,'no-verified-offers');
  assert.equal(result.products[id2].status,'one-merchant');
});
test('duplicados idénticos no duplican ofertas y datos contradictorios no pueden ganar',()=>{
  assert.equal(selected([offer('a'),offer('a',id,{observedAt:'2026-12-03T13:49:00.000Z'})]).ranked.length,1);
  const a=offer('a'), b=offer('a',id,{priceCents:15000});
  for(const rows of [[a,b],[b,a]])assert.equal(selected(rows).excluded[0].reason,'ambiguous-duplicate');
});
test('no mezcla regiones ni importa precios de una fuente no autorizada',()=>{
  const seen=run([offer('a',id,{zone:'ES-CANARIAS'}),offer('c')]);
  assert.equal(seen.rejected['source-not-approved'],1);
  assert.equal(seen.products[id].status,'no-verified-offers');
  assert.equal(run([offer('a',id,{zone:'ES-CANARIAS'})],policy(),'ES-CANARIAS').products[id].status,'one-merchant');
});
test('una fuente caída no permite usar el último precio y la vigencia tiene límite exacto',()=>{
  const scoped=policy();scoped.get('a').healthy=false;
  assert.equal(selected([offer('a'),offer('b')],scoped).status,'one-merchant');
  assert.equal(selected([offer('a',id,{observedAt:'2026-12-03T13:00:00Z'})]).excluded[0].reason,'stale');
});
test('rechaza hora inválida o futura, datos monetarios inválidos y enlaces no autorizados',()=>{
  const rows=[
    offer('a',id,{observedAt:'2026-12-03T15:00:00Z'}),
    offer('a',id,{observedAt:'2026-02-31T14:00:00Z'}),
    offer('a',id,{priceCents:0}),
    offer('a',id,{shippingCents:-1}),
    offer('a',id,{url:'https://a.example.evil.example/p'}),
    offer('a',id,{url:'https://user@a.example/p'}),
    offer('a',id,{merchantId:'b'})
  ];
  assert.deepEqual(run(rows).rejected,{'invalid-time':2,'invalid-fields':2,'invalid-url':2,'invalid-listing':1});
  assert.equal(selected(rows).ranked.length,0);
});
test('sin fuentes configuradas el sistema queda inactivo por defecto',()=>{
  assert.equal(selected([offer('a')],new Map()).ranked.length,0);
  const invalid=policy();invalid.get('a').allowed='false';
  assert.equal(selected([offer('a')],invalid).ranked.length,0);
  assert.throws(()=>comparePilot([],{}),TypeError);
  assert.throws(()=>run(new Array(10001)),RangeError);
});

test('un código que se comparte con otra revisión no se asigna a la ficha original',()=>{
  const rows=[offer('a',id,{brand:'Gigabyte',reference:'GV-R56XTGAMING OC-6GD'})];
  const result=run(rows);
  assert.equal(result.rejected['revision-unconfirmed'],1);
  assert.equal(result.products['gigabyte-rx5600xt-gaming-oc'].ranked.length,0);
  const exact=run([offer('a',id,{brand:'Gigabyte',reference:'GV-R56XTGAMING OC-6GD rev. 2.0'})]);
  assert.equal(exact.products['gigabyte-rx5600xt-gaming-oc-r2'].status,'one-merchant');
});
