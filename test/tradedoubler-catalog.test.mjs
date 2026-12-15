import test from 'node:test';
import assert from 'node:assert/strict';
import {previewTradeDoubler,normalizeGtin,tdStores} from '../lib/tradedoubler-catalog.mjs';
import {realChecks,realPresets,realProducts} from '../public/real-catalog.js';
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

test('both sale price fields must independently match the latest history',()=>{
  const p=make(), fields=p.products[0].fields;
  fields.push(f('sale_price','47.99 EUR'));
  assert.equal(run(p).rejected['conflicting-declared-price'],1);
  fields.at(-1).value='48.00 EUR';
  assert.equal(run(p).observations.length,1);
  fields.at(-1).value='48.00 USD';
  assert.equal(run(p).rejected['invalid-declared-price'],1);
  fields.at(-1).value='47.99 EUR';fields.find(x=>x.name==='SalePrice').value='47.99';
  assert.equal(run(p).rejected['declared-price-history-mismatch'],1);
});
test('same-date price history conflicts fail irrespective of array order or age',()=>{
  const p=make(), h=p.products[0].offers[0].priceHistory;
  h.push({date:modified,price:{value:'48.00',currency:'EUR'}});
  assert.equal(run(p).observations.length,1);
  h.at(-1).price.currency='USD';
  assert.equal(run(p).rejected['conflicting-price-history'],1);
  h.reverse();
  assert.equal(run(p).rejected['conflicting-price-history'],1);
  h.shift();
  h.push({date:modified-1,price:{value:'48.00',currency:'EUR'}},{date:modified-1,price:{value:'49.00',currency:'EUR'}});
  assert.equal(run(p).rejected['conflicting-price-history'],1);
  h.pop();h.push({date:modified+1,price:{value:'48.00',currency:'EUR'}});
  assert.equal(run(p).rejected['unconfirmed-price'],1);
});
test('an explicitly malformed barcode never falls back to MPN',()=>{
  for(const value of [4034303025886,'003','a'.repeat(800),'4034303025887',' 4034303025886 ','',null,{},'0'.repeat(13)]){
    const p=make();p.products[0].fields[0].value=value;
    assert.equal(run(p).rejected['invalid-gtin'],1,JSON.stringify(value).slice(0,30));
  }
});
test('generic internal drive is never treated as SSD; HDD match retains local type and interface',()=>{
  const p=make(), row=p.products[0];
  row.categories[0].name='Componentes de ordenador > Discos duros > Discos duros internos';
  assert.equal(run(p).rejected['not-selectable-or-category-mismatch'],1);
  row.fields.shift();row.identifiers.mpn='Unverified HDD';
  assert.equal(run(p).catalogueReview.length,0);
  row.brand='Seagate';row.identifiers.mpn='ST6000DM003';
  const o=run(p).observations[0];
  assert.equal(o.reference,'ST6000DM003');
  assert.equal(realProducts.find(x=>x.id===o.productId).spec.storage,'SATA 3.5');
});
test('candidate conflicts across GTIN, identities and variants are quarantined before deduplication',async()=>{
  const {summarizeTradeDoubler}=await import('../lib/tradedoubler-coverage.mjs');
  const p=run(), b=run(make('beep'),'beep');
  p.catalogueReview.push({merchantId:'pcbox',brand:'AMD',type:'cpu',reference:'BOX1',gtin:'0730143314275'});
  b.catalogueReview.push({merchantId:'beep',brand:'Intel',type:'cpu',reference:'TRAY1',gtin:'0730143314275'});
  let result=summarizeTradeDoubler([p,b],realProducts);
  assert.deepEqual([result.distinctPartCandidates,result.candidateIdentitiesQuarantined,result.conflictingCandidateGtins],[0,2,1]);
  b.catalogueReview[0]={merchantId:'beep',brand:'amd',type:'cpu',reference:'BOX1',gtin:'4034303025886'};
  result=summarizeTradeDoubler([p,b],realProducts);
  assert.equal(result.candidateIdentitiesQuarantined,1);
  b.catalogueReview[0].gtin='00730143314275';
  assert.equal(summarizeTradeDoubler([p,b],realProducts).partCandidatesSeenInBoth,1);
});
test('catalogued B760-P II was only added once and flags AM5, DDR4 and a small case',()=>{
  const board='msi-pro-b760-p-ii';
  assert.equal(realProducts.filter(p=>p.id===board).length,1);
  const bad=realChecks({...realPresets.am4,board});
  assert.ok(bad.issues.some(x=>x.includes('zócalos distintos')));
  assert.ok(bad.issues.some(x=>x.includes('memoria')));
  const good=realChecks({...realPresets.am5,cpu:'intel-core-i5-12600',board});
  assert.ok(!good.issues.some(x=>/zócalo|memoria|interfaz de este SSD/.test(x)));
  assert.ok(realChecks({...realPresets.am5,cpu:'intel-core-i5-12600',board,ssd:'intenso-top-m2-sata-256gb'}).issues.some(x=>x.includes('no admite una unidad SATA M.2')));
});
test('publication stays opt-in and requires a fresh exact checkout confirmation',async()=>{
  const {prepareTradeDoublerSnapshot}=await import('../lib/tradedoubler-publication.mjs');
  const {pricesFor}=await import('../public/price-view.js');
  const batch=run(), o=batch.observations[0];
  const proof={merchantId:'pcbox',providerOfferId:o.providerOfferId,checkedAt:asOf,
    landingUrl:o.url,productId:part.id,brand:part.brand,reference:part.reference,vatIncluded:true,
    standardSingleItemDelivery:true,noMandatorySurcharge:true,zone:'ES-PENINSULA',currency:'EUR',
    stock:'in-stock',condition:'new',priceCents:4800,shippingCents:390,checkoutTotalCents:5190,
    evidenceKind:'final-checkout-quote',deliveryMethod:'standard-home',postcode:'28001',peninsulaTermsConfirmed:true};
  const opts={parts:realProducts,publisherId,asOf,approvals:[proof]};
  assert.equal(prepareTradeDoublerSnapshot([batch],opts).status,'publication-disabled');
  const ready={...opts,enabled:true};
  const rows=prepareTradeDoublerSnapshot([batch],ready).rows;
  assert.equal(rows[0].merchantGroup,'ticnova');
  assert.equal(pricesFor(part,rows,Date.parse(asOf)).ranked[0].total,5190);
  for(const key of ['vatIncluded','noMandatorySurcharge','standardSingleItemDelivery']){
    assert.equal(prepareTradeDoublerSnapshot([batch],{...ready,approvals:[{...proof,[key]:false}]}).rows.length,0);
  }
  for(const change of [{shippingCents:0},{priceCents:4799},{condition:'refurbished'},{stock:'out-of-stock'},{zone:'ES-CANARIAS'}]){
    assert.equal(prepareTradeDoublerSnapshot([batch],{...ready,approvals:[{...proof,...change}]}).rows.length,0);
  }
  assert.equal(prepareTradeDoublerSnapshot([batch],{...ready,asOf:'2026-12-15T23:00:00.000Z'}).rows.length,0);
  assert.equal(prepareTradeDoublerSnapshot([{...batch,complete:false}],ready).rows.length,0);
  assert.equal(prepareTradeDoublerSnapshot([batch],{...ready,approvals:[proof,proof]}).rows.length,0);
  o.affiliateUrl+='&token=not-real';
  assert.equal(prepareTradeDoublerSnapshot([batch],ready).rows.length,0);
});
test('a malformed secondary shipping field does not silently disappear',()=>{
  const p=make();
  p.products[0].fields.push(f('shipping',23));
  assert.equal(run(p).observations[0].listedShippingCents,null);
});
test('a guest-cart placeholder is not delivery evidence; contradictory shipping is rejected',async()=>{
  const {checkoutQuoteProblem}=await import('../lib/tradedoubler-publication.mjs');
  const offer={priceCents:4600,listedShippingCents:390};
  const quote={evidenceKind:'final-checkout-quote',deliveryMethod:'standard-home',peninsulaTermsConfirmed:true,
    postcode:'30001',priceCents:4600,shippingCents:390,checkoutTotalCents:4990};
  assert.equal(checkoutQuoteProblem(quote,offer),null);
  for(const postcode of ['07001','35001','38001','51001','52001','111','3000A']){
    assert.equal(checkoutQuoteProblem({...quote,postcode},offer),'checkout-shipping-unverified');
  }
  assert.equal(checkoutQuoteProblem({...quote,evidenceKind:'guest-cart'},offer),'checkout-shipping-unverified');
  assert.equal(checkoutQuoteProblem({...quote,shippingCents:0,checkoutTotalCents:4600},offer),'shipping-differs-from-feed');
  assert.equal(checkoutQuoteProblem({...quote,checkoutTotalCents:5090},offer),'checkout-total-unreconciled');
});
test('a generic MSI model title does not validate ambiguous retailer SKUs',()=>{
  const p=make(), row=p.products[0];
  row.brand='MSI';row.identifiers.mpn='PRO B760-P II';row.fields.shift();
  row.categories[0].name='Componentes de ordenador > Placas Base';
  const r=run(p);
  assert.equal(r.rejected['retailer-sku-unresolved'],1);
  assert.equal(r.identityReview[0].reference,'PRO B760-P II');
  assert.equal(r.observations.length,0);
});
test('new graphics, motherboard and desktop RAM preserve exact compatibility distinctions',()=>{
  const find=id=>realProducts.find(p=>p.id===id);
  const z=find('zotac-3050-eco-8gb'), a=find('asus-prime-a520m-r'), k=find('kingston-valueram-ddr4-3200-8gb-kvr32n22s8');
  assert.deepEqual([z.reference,z.ean,z.spec.connector],['ZT-A30500K-10M','4895173626524','6-pin']);
  assert.deepEqual([a.reference,a.ean,a.spec.dimmSlots],['90MB1H60-M0EAY0','4711387466414',2]);
  assert.deepEqual([k.reference,k.spec.memory,k.spec.moduleCount,k.ean],['KVR32N22S8/8','DDR4',1,undefined]);
  const check=realChecks({...realPresets.am4,board:a.id,ram:k.id,ssd:'intenso-top-m2-sata-256gb'});
  assert.ok(!check.issues.some(x=>/memoria no coincide|no admite una unidad SATA M.2/.test(x)));
  assert.ok(realChecks({...realPresets.am5,board:a.id}).issues.some(x=>/zócalo/.test(x)));
});
