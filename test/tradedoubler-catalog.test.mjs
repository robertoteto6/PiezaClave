import test from 'node:test';
import assert from 'node:assert/strict';
import {previewTradeDoubler,normalizeGtin,tdStores} from '../lib/tradedoubler-catalog.mjs';
import {realProducts} from '../public/real-catalog.js';
import {comparePilot} from '../lib/price-pilot.mjs';

const asOf='2026-12-15T17:00:00.000Z', modified=Date.parse('2026-12-15T10:00:00.000Z');
const publisherId='1000000'; // Synthetic affiliate identifier.
const part=realProducts.find(p=>p.id==='intenso-top-m2-sata-256gb');
const f=(name,value)=>({name,value});
function make(store='pcbox'){
  const {feed,program,host}=tdStores[store];
  const productUrl='https://pdt.tradedoubler.com/click?a('+publisherId+')p('+program+')product('+feed+'-sample1)ttid(19)url('+encodeURIComponent('https://'+host+'/product/test-intenso-3832440')+')';
  return {productHeader:{totalHits:1},products:[{brand:'INTENSO',name:'Intenso Top M.2 SATA 256 GB',
    identifiers:{mpn:'3832440'},fields:[f('gtin','4034303025886'),f('stock','9,00'),
      ...(store==='pcbox'?[f('raw_shipping','ES::Correos Express:3.90 EUR'),f('SalePrice','48.00')]:[f('shipping','ES::Correos Express:3.90 EUR'),f('sale_price','48.00 EUR')])],
    productImage:{url:'https://pcbox.vteximg.com.br/arquivos/ids/123456/sample.jpg?v=50'},
    categories:[{name:'Componentes de ordenador > Discos duros > Discos SSD'}],
    offers:[{feedId:feed,productUrl,modified,sourceProductId:'sample1',availability:'in stock',condition:'new',
      ...(store==='pcbox'?{shippingCost:'3.90'}:{}),priceHistory:[{date:modified,price:{value:'48.0',currency:'EUR'}}]}]}]};
}
function run(page=make(),store='pcbox',settings={}){return previewTradeDoubler([page],{store,publisherId,parts:realProducts,asOf,...settings});}
test('both real feed shapes yield money, tracking and photo review without publication',()=>{
  for(const store of Object.keys(tdStores)){
    const r=run(make(store),store), o=r.observations[0];
    assert.equal(r.complete,true);
    assert.deepEqual([o.productId,o.priceCents,o.listedShippingCents,o.shippingCents,o.vatIncluded,o.stock,o.match],
      [part.id,4800,390,null,null,'in-stock','gtin+mpn']);
    assert.match(o.affiliateUrl,/^https:\/\/pdt\.tradedoubler\.com/);
    assert.equal(r.photoReview[0].publicationAllowed,false);
  }
  assert.equal(normalizeGtin('4034303025886'),'04034303025886');
  assert.equal(normalizeGtin('4034303025887'),null);
});
test('existing comparator never ranks an unverified VAT and shipping quote',()=>{
  const opts={asOf,sourcePolicy:new Map([['td-pcbox',{allowed:true,healthy:true,merchantId:'pcbox',hosts:['www.pcbox.com'],maxAgeMinutes:1440}]])};
  assert.equal(comparePilot(run().observations,opts).products[part.id].ranked.length,0);
  const review=run(make(),'pcbox',{vatConfirmed:true,peninsulaShippingConfirmed:true});
  assert.equal(comparePilot(review.observations,opts).products[part.id].ranked[0].deliveredCents,5190);
});
test('missing barcode uses exact manufacturer reference but cannot nominate a photo',()=>{
  const p=make();p.products[0].fields.shift();
  const r=run(p);
  assert.equal(r.observations[0].match,'brand+mpn');
  assert.equal(r.photoReview.length,0);
});
test('unknown parts go to documentation backlog and GTIN mismatch never joins',()=>{
  const p=make();p.products[0].identifiers.mpn='another-real-reference';
  assert.equal(run(p).rejected['gtin-reference-needs-review'],1);
  p.products[0].fields.shift();
  const r=run(p);
  assert.equal(r.catalogueReview[0].reference,'another-real-reference');
  assert.equal(r.observations.length,0);
});
test('wrong host, tampered tracking, stale rows and payment uncertainty fail closed',()=>{
  let p=make();p.products[0].offers[0].productUrl+='&token=not-real';
  assert.equal(run(p).rejected['invalid-affiliate-link'],1);
  p=make();p.products[0].offers[0].productUrl=p.products[0].offers[0].productUrl.replace('www.pcbox.com','www.pcbox.com.evil.example');
  assert.equal(run(p).rejected['invalid-affiliate-link'],1);
  p=make();p.products[0].offers[0].modified-=48*3600000;
  assert.equal(run(p).rejected['stale-or-invalid-date'],1);
  p=make();p.products[0].offers[0].shippingCost='0.00';p.products[0].offers[0].availability='in stock';
  p.products[0].fields[1].value='0,00';
  const o=run(p,'pcbox',{peninsulaShippingConfirmed:true}).observations[0];
  assert.deepEqual([o.stock,o.shippingCents],['unknown',null]);
});
test('overlapping pages cannot be mistaken for real coverage',()=>{
  const p=make();p.productHeader.totalHits=3;
  assert.equal(run(p).complete,false);
  assert.throws(()=>previewTradeDoubler([p,p],{store:'pcbox',publisherId,parts:realProducts,asOf}),/Oferta repetida/);
});
test('the official Ryzen 5700X box code resolves to the existing model, without duplicating it',()=>{
  const p=make(), row=p.products[0];
  row.brand='AMD';
  row.identifiers.mpn='100-100000926WOF';
  row.fields[0].value='0730143314275';
  row.categories[0].name='Componentes de ordenador > Procesadores';
  const o=run(p).observations[0];
  assert.deepEqual([o.productId,o.reference,o.match],['ryzen-5700x','5700X','gtin+mpn']);
  row.fields[0].value='4034303025886';
  assert.equal(run(p).rejected['identity-conflict'],1);
});

test('dual-store coverage deduplicates photos and separates complete from sampled batches',async()=>{
  const {summarizeTradeDoubler}=await import('../lib/tradedoubler-coverage.mjs');
  const p=make(), b=make('beep');
  b.productHeader.totalHits=3;
  const report=summarizeTradeDoubler([run(p),run(b,'beep')],realProducts);
  assert.equal(report.allFeedsComplete,false);
  assert.deepEqual([report.mappedProducts,report.comparableBeforePublicationChecks,report.identicalListedTotals,report.distinctPhotoCandidates],[1,1,1,1]);
  assert.equal(report.pricesPublished,0);
  assert.throws(()=>summarizeTradeDoubler([run(p),run(p)],realProducts),/repetido/);
});

test('Unlimited accepts the observed category key and tracking type only with its exact panel count',async()=>{
  const {splitUnlimitedFeed}=await import('../lib/tradedoubler-catalog.mjs');
  const p=make(), row=p.products[0];
  row.categories[0]={tdCategoryName:row.categories[0].name};
  row.offers[0].productUrl=row.offers[0].productUrl.replace('ttid(19)','ttid(3)');
  assert.throws(()=>splitUnlimitedFeed({products:p.products},2),/no coincide/);
  const pages=splitUnlimitedFeed({products:p.products},1);
  const r=previewTradeDoubler(pages,{store:'pcbox',publisherId,parts:realProducts,asOf});
  assert.equal(r.observations[0].productId,part.id);
  assert.equal(r.complete,true);
  row.categories[0].name='Otra categoria';
  assert.equal(run(p).rejected['category-conflict'],1);
  row.categories[0].name=row.categories[0].tdCategoryName;
  row.offers[0].productUrl=row.offers[0].productUrl.replace('ttid(3)','ttid(1)');
  assert.equal(run(p).rejected['invalid-affiliate-link'],1);
});
