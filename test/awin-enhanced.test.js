import {test} from 'node:test';
import assert from 'node:assert/strict';
import {comparePilot} from '../lib/price-pilot.mjs';
import {preparePriceSnapshot} from '../lib/price-snapshot.mjs';
import {normalizeAwinExtract} from '../lib/awin-enhanced.mjs';

const asOf='2026-12-05T09:00:00Z';
const manifest={sourceId:'store-a-feed',feedUpdatedAt:'2026-12-05T08:30:00Z',productIds:['samsung-990-pro-2tb']};
const profile={format:'awin-enhanced-flat-v1',zone:'ES-PENINSULA',allowed:true,healthy:true,firstPartyOnly:true,vatConfirmed:true,
  merchantId:'store-a',sellerId:'store-a',hosts:['store-a.example'],maxAgeMinutes:90,peninsulaShippingService:'Estándar'};
const src=patch=>new Map([[manifest.sourceId,{...profile,...patch}]]);
const ship={country:'ES',service:'Estándar',price:'4.90 EUR'};
const product={id:'UK-100-a',brand:'Samsung',mpn:'MZ-V9P2T0BW',link:'https://store-a.example/ssd',title:'Nombre no utilizado',
  price:'109.05 EUR',condition:'new',availability:'in_stock',shipping:[ship]};
const run=(rows,p,manifestPatch)=>normalizeAwinExtract(rows.map(r=>JSON.stringify(r)).join('\r\n'),{
  manifest:{...manifest,...manifestPatch},sourcePolicy:src(p),asOf});

test('mapea extractos planos a observaciones privadas de la variante seleccionada',()=>{
  const result=run([product,{...product,id:'other',mpn:'MZ-V9P1T0BW'}]);
  assert.equal(result.scanned,2);
  assert.equal(result.shippingPending,0);
  assert.deepEqual(result.rejected,{'outside-pilot':1});
  assert.equal(result.rows.length,1);
  const [picked]=result.rows;
  assert.equal(picked.observedAt,'2026-12-05T08:30:00.000Z');
  assert.equal(picked.priceCents,10905);
  assert.equal(picked.shippingCents,490);
  assert.match(picked.offerId,/^awin-[a-f0-9]{59}$/);
  assert.equal(Object.hasOwn(picked,'title'),false);
  assert.equal(comparePilot(result.rows,{sourcePolicy:src(),asOf}).products['samsung-990-pro-2tb'].ranked[0].deliveredCents,11395);
  assert.deepEqual(preparePriceSnapshot(result.rows,{sourcePolicy:src(),asOf}),[]);
  assert.notEqual(picked.offerId,run([{...product,id:'uk-100-a'}]).rows[0].offerId);
});

test('los portes requieren alcance confirmado y no se infieren de ofertas regionales',()=>{
  const variants=[
    {shipping:[]},{shipping:[{...ship,postal_code:'280*'}]},{shipping:[{...ship,region:'Madrid'}]},
    {shipping:[{...ship,service:'Recogida'}]},{shipping:[ship,{...ship,price:'0.00 EUR'}]},
    {shipping:[{...ship,price:'0.00 USD'}]},{shipping:[ship],free_shipping_threshold:{country:'ES',price_threshold:'100.00 EUR'}},
    {shipping_label:'almacen-local'}
  ];
  const batch=run(variants.map((patch,i)=>({...product,...patch,id:'p'+i})));
  assert.equal(batch.shippingPending,variants.length);
  assert.ok(batch.rows.every(o=>o.shippingCents===null));
  assert.equal(run([product],{peninsulaShippingService:'Ordinario'}).rows[0].shippingCents,null);
  assert.equal(run([{...product,shipping:{...ship,price:'0 EUR'}}]).rows[0].shippingCents,0);
});

test('falla de forma segura ante variantes ambiguas, IVA sin verificar y ofertas condicionadas',()=>{
  const cases=[
    [{brand:'SAMSUNG OEM'},'outside-pilot'],[{mpn:null},'missing-identity'],[{mpn:'MZ-V9P2T0BW + disipador'},'outside-pilot'],
    [{link:'https://store-a.example.attacker.invalid/a'},'invalid-direct-link'],[{link:'https://store-a.example/a?token=secreto'},'invalid-direct-link'],
    [{availability:'preorder'},'stock-unconfirmed'],[{condition:undefined},'condition-unconfirmed'],
    [{multipack:2},'bundle-or-multipack'],[{is_bundle:true},'bundle-or-multipack'],[{price:'109.055 EUR'},'invalid-eur-price'],
    [{sale_price:'99 EUR'},'conditional-price-or-expiry'],[{expiration_date:'2026-12-10'},'conditional-price-or-expiry'],
    [{installment:{amount:'10 EUR'}},'conditional-price-or-expiry']
  ];
  for(const [patch,label] of cases){
    const result=run([{...product,...patch}]);
    assert.deepEqual(result.rejected,{[label]:1});
    assert.deepEqual(result.rows,[]);
  }
  assert.throws(()=>run([product],{vatConfirmed:false}),/no autorizado/);
  assert.throws(()=>run([product],{firstPartyOnly:false}),/no autorizado/);
  assert.throws(()=>run([product],{allowed:false}),/no autorizado/);
  assert.throws(()=>run([product],{affiliate:true}),/no autorizado/);
  assert.throws(()=>run([product],{zone:'ES-CANARIAS'}),/no autorizado/);
});

test('un extracto vencido, incompleto o de otro formato no produce un lote parcial',()=>{
  assert.throws(()=>run([product],null,{feedUpdatedAt:'2026-12-04T08:30:00Z'}),/caducada/);
  assert.throws(()=>run([product],null,{feedUpdatedAt:'2026-12-06T08:30:00Z'}),/futura/);
  assert.throws(()=>run([product],null,{productIds:['sin-id']}),/IDs exactos/);
  assert.throws(()=>run([product,{error:500,message:'datos de prueba'}]),/incompleto/);
  assert.throws(()=>run([{meta:{advertiser_id:1001},product_basic:product}]),/distinto/);
  assert.throws(()=>normalizeAwinExtract(JSON.stringify(product)+'\n{',{manifest,sourcePolicy:src(),asOf}),/fila 2/);
});
