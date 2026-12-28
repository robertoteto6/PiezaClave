import test from 'node:test';
import assert from 'node:assert/strict';
import {previewTradeDoubler,normalizeGtin,tdStores} from '../lib/tradedoubler-catalog.mjs';
import {realChecks,realProducts} from '../public/real-catalog.js';
import {fixedBuilds} from './fixtures/fixed-builds.js';
import {comparePilot} from '../lib/price-pilot.mjs';
import {planTradeDoublerCheckout,prepareTradeDoublerFeedSnapshot,prepareTradeDoublerSnapshot,tradeDoublerBatchId} from '../lib/tradedoubler-publication.mjs';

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
test('both real feed shapes yield money, tracking and exact photo candidates',()=>{
  for(const store of ['pcbox','beep']){
    const r=run(make(store),store), o=r.observations[0];
    assert.equal(r.complete,true);
    assert.deepEqual([o.productId,o.priceCents,o.listedShippingCents,o.shippingCents,o.vatIncluded,o.stock,o.match],
      [part.id,4800,390,null,null,'in-stock','gtin+mpn']);
    assert.match(o.affiliateUrl,/^https:\/\/pdt\.tradedoubler\.com/);
    assert.equal(r.photoReview[0].publicationAllowed,true);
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
test('missing barcode uses exact manufacturer reference and nominates a photo',()=>{
  // Aprobado el 2026-12-17: sin GTIN válido declarado, marca+MPN exacto
  // único también habilita la foto de tienda.
  const p=make();p.products[0].fields.shift();
  const r=run(p);
  assert.equal(r.observations[0].match,'brand+mpn');
  assert.match(r.observations[0].imageUrl,/vteximg/);
  assert.equal(r.photoReview.length,1);
  assert.deepEqual([r.photoReview[0].gtin,r.photoReview[0].match,r.photoReview[0].reference],
    [null,'brand+mpn','3832440']);
});
test('brand+mpn photo gate stays closed outside its exact scope',async()=>{
  const {summarizeTradeDoubler}=await import('../lib/tradedoubler-coverage.mjs');
  // GTIN declarado que no casa con el EAN de la ficha: sin foto por MPN.
  const noEan=realProducts.map(x=>x.id===part.id?{...x,ean:null}:x);
  const declared=run(make(),'pcbox',{parts:noEan});
  assert.equal(declared.observations[0].match,'brand+mpn');
  assert.equal(declared.observations[0].imageUrl,null);
  assert.equal(declared.photoReview.length,0);
  // Marca+MPN duplicado en el catálogo: identidad ambigua, ni oferta ni foto.
  const duplicated=[...realProducts,{...part,id:'intenso-top-duplicado'}];
  const p=make();p.products[0].fields.shift();
  const ambiguous=run(p,'pcbox',{parts:duplicated});
  assert.equal(ambiguous.rejected['ambiguous-variant'],1);
  assert.equal(ambiguous.photoReview.length,0);
  // MediaMarkt sin GTIN: la relajación no le aplica.
  const feedId=777001;
  const dest='https://www.mediamarkt.es/es/product/_disco-ssd-intenso-top-256gb-1234567.html';
  const productUrl='https://pdt.tradedoubler.com/click?a('+publisherId+')p(270504)product('+feedId+'-mm1)ttid(3)url('+encodeURIComponent(dest)+')';
  const mm={productHeader:{totalHits:1},products:[{brand:'INTENSO',name:'Intenso Top M.2 SATA 256 GB',
    identifiers:{mpn:'3832440'},fields:[f('stock','4')],
    productImage:{url:'https://assets.mmsrg.com/isr/166325/c1/-/ASSET_MMS_12345678/fee_786_587_png'},
    categories:[{tdCategoryName:'Informática > Componentes > Discos SSD'}],
    offers:[{feedId,productUrl,modified,sourceProductId:'mm1',availability:'in stock',condition:'new',
      priceHistory:[{date:modified,price:{value:'47.99',currency:'EUR'}}]}]}]};
  const mmRun=run(mm,'mediamarkt',{feedId});
  assert.equal(mmRun.observations[0].match,'brand+mpn');
  assert.equal(mmRun.observations[0].imageUrl,null);
  assert.equal(mmRun.photoReview.length,0);
  // Cobertura: la candidata MPN válida pasa; una referencia forjada, no.
  const batch=run(p);
  assert.equal(summarizeTradeDoubler([batch],realProducts).distinctPhotoCandidates,1);
  const forged=structuredClone(batch);
  forged.photoReview[0].reference='otra-referencia';
  assert.throws(()=>summarizeTradeDoubler([forged],realProducts),/Candidato de imagen no válido/);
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
test('generic internal drive also rejects 2.5-inch SATA SSDs',()=>{
  const p=make(), row=p.products[0];
  row.categories[0].name='Componentes de ordenador > Discos duros > Discos duros internos';
  row.brand='Samsung';row.identifiers.mpn='MZ-76Q1T0BW';row.fields[0]=f('gtin','8801643443757');
  const r=run(p);
  assert.equal(r.rejected['not-selectable-or-category-mismatch'],1);
  assert.equal(r.observations.length,0);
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
test('coverage rejects malformed catalogue and photo candidates',async()=>{
  const {summarizeTradeDoubler}=await import('../lib/tradedoubler-coverage.mjs');
  const malformedPhoto=run(), photoBeep=run(make('beep'),'beep');
  malformedPhoto.photoReview[0].gtin='0730143314275';
  assert.throws(()=>summarizeTradeDoubler([malformedPhoto,photoBeep],realProducts),/Candidato de imagen no válido/);
  const nullPhoto=run(), nullBeep=run(make('beep'),'beep');
  nullPhoto.photoReview[0]=null;
  assert.throws(()=>summarizeTradeDoubler([nullPhoto,nullBeep],realProducts),/Candidato de imagen no válido/);
  for(const entry of [null,{merchantId:'pcbox',brand:'AMD',type:'cpu',reference:'   ',gtin:null}]){
    const bad=run(), beep=run(make('beep'),'beep');
    bad.catalogueReview.push(entry);
    assert.throws(()=>summarizeTradeDoubler([bad,beep],realProducts),/Candidato de ficha no válido/);
  }
  const empty=run(), emptyBeep=run(make('beep'),'beep');
  Object.assign(empty,{total:0,scanned:0,complete:true,observations:[],photoReview:[],catalogueReview:[]});
  assert.throws(()=>summarizeTradeDoubler([empty,emptyBeep],realProducts),/Lote no válido/);
  const nullOffer=run(), offerBeep=run(make('beep'),'beep');
  Object.assign(nullOffer,{total:2,scanned:2,complete:true,observations:[...nullOffer.observations,null]});
  assert.throws(()=>summarizeTradeDoubler([nullOffer,offerBeep],realProducts),/no corresponde/);
});

test('catalogued B760-P II was only added once and flags AM5, DDR4 and a small case',()=>{
  const board='msi-pro-b760-p-ii';
  assert.equal(realProducts.filter(p=>p.id===board).length,1);
  const bad=realChecks({...fixedBuilds.am4,board});
  assert.ok(bad.issues.some(x=>x.includes('sockets distintos')));
  assert.ok(bad.issues.some(x=>x.includes('memoria')));
  const good=realChecks({...fixedBuilds.am5,cpu:'intel-core-i5-12600',board});
  assert.ok(!good.issues.some(x=>/socket|memoria|interfaz de este SSD/.test(x)));
  assert.ok(realChecks({...fixedBuilds.am5,cpu:'intel-core-i5-12600',board,ssd:'intenso-top-m2-sata-256gb'}).issues.some(x=>x.includes('no admite una unidad SATA M.2')));
});
function sealedBatch(store,asOf='2026-12-15T16:30:00.000Z'){
  const inputSha256=(store==='pcbox'?'1':'2').repeat(64);
  return {...run(make(store),store,{asOf}),inputSha256,
    batchId:tradeDoublerBatchId(store,asOf,inputSha256)};
}
function exampleProof(batch){
  const o=batch.observations[0];
  return {merchantId:'pcbox',providerOfferId:o.providerOfferId,checkedAt:asOf,
    batchId:batch.batchId,inputSha256:batch.inputSha256,
    retailerMpn:o.retailerMpn,gtin:'4034303025886',
    landingUrl:o.url,productId:part.id,brand:part.brand,reference:part.reference,vatIncluded:true,
    standardSingleItemDelivery:true,noMandatorySurcharge:true,zone:'ES-PENINSULA',currency:'EUR',
    stock:'in-stock',condition:'new',priceCents:4800,shippingCents:390,checkoutTotalCents:5190,
    evidenceKind:'final-checkout-quote',deliveryMethod:'standard-home',postcode:'28001',peninsulaTermsConfirmed:true};
}
test('publication stays opt-in and requires a fresh exact checkout confirmation',async()=>{
  const {pricesFor}=await import('../public/price-view.js');
  const batch=sealedBatch('pcbox'), beep=sealedBatch('beep');
  const proof=exampleProof(batch);
  const review=(approvals,extra={})=>prepareTradeDoublerSnapshot([batch,beep],
    {parts:realProducts,publisherId,asOf,approvals,enabled:true,...extra});
  assert.equal(review([proof],{enabled:false}).status,'publication-disabled');
  const {rows,rejections}=review([proof]);
  assert.equal(rows[0].merchantGroup,'ticnova');
  assert.equal(pricesFor(part,rows,Date.parse(asOf)).ranked[0].total,5190);
  assert.deepEqual(rejections,{'missing-checkout-proof':1});
  assert.equal(Object.hasOwn(rows[0],'postcode'),false);
  assert.equal(Object.hasOwn(rows[0],'inputSha256'),false);
  for(const field of ['vatIncluded','noMandatorySurcharge','standardSingleItemDelivery']){
    assert.equal(review([{...proof,[field]:false}]).rejections['checkout-offer-not-comparable'],1);
  }
  for(const change of [{shippingCents:0},{priceCents:4799},{condition:'refurbished'},{stock:'out-of-stock'},{zone:'ES-CANARIAS'}]){
    assert.equal(review([{...proof,...change}]).rows.length,0);
  }
  assert.equal(review([proof],{asOf:'2026-12-15T23:00:00.000Z'}).rejections['invalid-or-stale-proof-time'],1);
  assert.equal(review([proof,proof]).rejections['duplicate-checkout-proof'],1);
  batch.observations[0].affiliateUrl+='&token=not-real';
  assert.equal(review([proof]).rejections['invalid-affiliate-link'],1);
});
test('both complete batches must have correct feed, clock and source fingerprint metadata',()=>{
  const batch=sealedBatch('pcbox'), beep=sealedBatch('beep');
  const opts={parts:realProducts,publisherId,asOf,approvals:[exampleProof(batch)],enabled:true};
  const failures=[
    [[batch],'missing-merchant-batch'],
    [[batch,batch],'ambiguous-batch-selection'],
    [[batch,{...beep,store:'unknown'}],'invalid-batch-selection'],
    [[batch,{...beep,complete:false}],'incomplete-batch'],
    [[batch,{...beep,feedId:batch.feedId}],'invalid-batch-provenance'],
    [[{...batch,inputSha256:'nope'},beep],'invalid-batch-provenance'],
    [[{...batch,asOf:'2026-12-15T17:00:01.000Z'},beep],'invalid-batch-time']
  ];
  for(const [batches,status] of failures){
    const checked=prepareTradeDoublerSnapshot(batches,opts);
    assert.deepEqual([checked.status,checked.rows.length],[status,0]);
  }
  assert.equal(prepareTradeDoublerSnapshot([batch,beep],{...opts,asOf:'2026-12-17T05:30:00.000Z'}).status,'stale-batch');
});
test('checkout cannot be reused from another batch or claimed for a different exact MPN or GTIN',()=>{
  const batch=sealedBatch('pcbox'), beep=sealedBatch('beep'), proof=exampleProof(batch);
  const checked=(b,p)=>prepareTradeDoublerSnapshot([b,beep],{parts:realProducts,publisherId,asOf,approvals:[p],enabled:true});
  for(const change of [{batchId:beep.batchId},{inputSha256:beep.inputSha256}]){
    assert.equal(checked(batch,{...proof,...change}).rejections['proof-batch-mismatch'],1);
  }
  assert.equal(checked(sealedBatch('pcbox','2026-12-15T16:40:00.000Z'),proof).rejections['proof-batch-mismatch'],1);
  assert.equal(checked(batch,{...proof,checkedAt:'2026-12-15T16:29:59.999Z'}).rejections['invalid-or-stale-proof-time'],1);
  for(const change of [{retailerMpn:'3832440-B'},{gtin:'4034303025887'},{gtin:null}]){
    assert.equal(checked(batch,{...proof,...change}).rejections['checkout-variant-mismatch'],1);
  }
  assert.equal(checked(batch,{...proof,gtin:'04034303025886'}).rows.length,1);
});
test('duplicate offers and competing new SKUs at a single merchant are quarantined',()=>{
  const batch=sealedBatch('pcbox'), beep=sealedBatch('beep'), proof=exampleProof(batch);
  const opts={parts:realProducts,publisherId,asOf,approvals:[proof],enabled:true};
  const o=batch.observations[0], verify=other=>prepareTradeDoublerSnapshot([
    {...batch,total:2,scanned:2,observations:[o,other]},beep
  ],opts);
  assert.equal(verify({...o}).rejections['duplicate-feed-offer'],1);
  const competing={...o,providerOfferId:o.providerOfferId.replace('sample1','sample2'),
    affiliateUrl:o.affiliateUrl.replace('-sample1)','-sample2)')};
  assert.equal(verify(competing).rejections['multiple-merchant-skus'],2);
  assert.equal(verify({...competing,stock:'out-of-stock'}).rows.length,1);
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
  assert.deepEqual([k.reference,k.spec.memory,k.spec.moduleCount,k.ean],['KVR32N22S8/8','DDR4',1,'0740617296068']);
  const check=realChecks({...fixedBuilds.am4,board:a.id,ram:k.id,ssd:'intenso-top-m2-sata-256gb'});
  assert.ok(!check.issues.some(x=>/memoria no coincide|no admite una unidad SATA M.2/.test(x)));
  assert.ok(realChecks({...fixedBuilds.am5,board:a.id}).issues.some(x=>/socket/.test(x)));
});
test('distribution reference for Arc A380 ELF resolves only with manufacturer EAN',()=>{
  const p=make(), row=p.products[0];
  row.categories[0].name='Componentes de ordenador > Tarjetas gráficas';
  row.brand='SPARKLE';
  row.identifiers.mpn='1A1-S00394100G';
  row.fields[0]=f('gtin','4711342290139');
  assert.equal(run(p).observations[0].productId,'sparkle-arc-a380-elf');
  assert.equal(run(p).observations[0].retailerMpn,'1A1-S00394100G');
  row.fields[0]=f('gtin','4034303025886');
  assert.equal(run(p).rejected['identity-conflict'],1);
  row.fields.shift();
  assert.equal(run(p).rejected['alias-requires-exact-gtin'],1);
  row.identifiers.mpn='SA380E-6G';
  assert.equal(run(p).observations[0].match,'brand+mpn');
});
test('exact new ASUS board and Sparkle graphics retain distinct compatibility',()=>{
  const board='asus-tuf-b850m-plus-ii', gpu='sparkle-arc-a380-elf';
  assert.equal(realProducts.filter(p=>p.id===board).length,1);
  assert.equal(realProducts.filter(p=>p.id===gpu).length,1);
  assert.equal(realProducts.find(p=>p.id===gpu).spec.connector,'none');
  const ok=realChecks({...fixedBuilds.am5,board,gpu});
  assert.equal(ok.issues.length,0);
  assert.ok(realChecks({...fixedBuilds.am4,board,gpu,ssd:'intenso-top-m2-sata-256gb'}).issues
    .some(x=>x.includes('no admite una unidad SATA M.2')));
  assert.ok(realChecks({...fixedBuilds.am4,board,gpu}).issues.some(x=>x.includes('sockets distintos')));
});

test('private checkout plan emits only eligible exact offers with blank checkout evidence',()=>{
  const batch=sealedBatch('pcbox'), beep=sealedBatch('beep');
  const opts={parts:realProducts,publisherId,asOf};
  const plan=planTradeDoublerCheckout([batch,beep],opts);
  assert.equal(plan.status,'private-review-plan');
  assert.equal(plan.items.length,1);
  assert.equal(plan.items[0].productId,part.id);
  assert.deepEqual(plan.items[0].offers.map(x=>x.merchantId),['beep','pcbox']);
  for(const entry of plan.items[0].offers){
    assert.ok(entry.landingUrl.startsWith('https://www.'));
    assert.equal(entry.expectedFeed.shippingCents,390);
    assert.equal(entry.proofDraft.shippingCents,null);
    assert.equal(entry.proofDraft.gtin,null);
    assert.equal(entry.proofDraft.vatIncluded,false);
    assert.equal(Object.hasOwn(entry,'affiliateUrl'),false);
    assert.equal(Object.hasOwn(entry.proofDraft,'affiliateUrl'),false);
  }
  const approvals=plan.items.flatMap(x=>x.offers.map(x=>x.proofDraft));
  assert.equal(prepareTradeDoublerSnapshot([batch,beep],{...opts,approvals,enabled:true}).rows.length,0);
  assert.deepEqual(planTradeDoublerCheckout([batch],opts).items,[]);
  assert.equal(planTradeDoublerCheckout([batch,beep],{...opts,productId:'samsung-990-pro-1tb'}).status,
    'no-candidate-for-review');
  assert.throws(()=>planTradeDoublerCheckout([batch,beep],{...opts,limit:26}),/límite/);
  assert.throws(()=>planTradeDoublerCheckout([batch,beep],{...opts,productId:'../wrong'}),/límite/);
});
test('obvious mislabeled accessories go to a separate manual scope queue, not product candidates',()=>{
  const examples=[
    ['Placas Base','PLACA ARDUINO NANO CH340 NETWAY','development-board-or-accessory'],
    ['Tarjetas Gráficas','Soporte de Tarjeta Gráfica GPU – Ajustable en Altura','gpu-accessory'],
    ['Tarjetas Gráficas','Cable Extensión Abysm Riser PCIe 4.0','gpu-accessory'],
    ['Cajas de PC','Estante Cantilever de 1U para Rack','case-accessory'],
    ['Torres Gaming','Talius IRIS - KIT DE 6 VENTILADORES DE 120 MM','case-accessory']
  ];
  for(const [label,name,reason] of examples){
    const p=make(), row=p.products[0];
    row.brand='Synthetic';row.name=name;row.identifiers.mpn='review-listed-part';
    row.categories[0].name='Componentes de ordenador > '+label;
    row.fields.shift();
    const res=run(p);
    assert.deepEqual([res.catalogueReview.length,res.observations.length,res.scopeReview[0].reason],
      [0,0,reason]);
  }
  const candidate=make(), row=candidate.products[0];
  row.brand='Synthetic';row.identifiers.mpn='candidate-with-fans';row.fields.shift();
  row.name='Caja ATX con kit de 3 ventiladores';
  row.categories[0].name='Gaming > Torres Gaming';
  assert.equal(run(candidate).catalogueReview.length,1);
});
test('coverage report does not select the cheaper of multiple comparable merchant SKUs',async()=>{
  const {summarizeTradeDoubler}=await import('../lib/tradedoubler-coverage.mjs');
  const both=[sealedBatch('pcbox'),sealedBatch('beep')];
  const a=both[0], row=a.observations[0];
  const ambiguous={...a,total:2,scanned:2,observations:[row,{...row,priceCents:1000,providerOfferId:'second'}]};
  const r=summarizeTradeDoubler([ambiguous,both[1]],realProducts);
  assert.equal(r.mappedProducts,1);
  assert.equal(r.stores.pcbox.ambiguousComparableProducts,1);
  assert.equal(r.stores.pcbox.inStockWithKnownListedDelivery,0);
  assert.equal(r.comparableBeforePublicationChecks,0);
  assert.equal(r.identicalListedTotals,0);
});
test('official boxed references reconnect X3D CPUs without accepting tray or similarly named models',()=>{
  const models=[
    ['100-100002235WOF','100-000002235','amd-ryzen-7-7700x3d','0730143318488'],
    ['100-100001978WOF','100-000001978','ryzen-9950x3d2-dual-edition','0730143318327']
  ];
  for(const [boxed,tray,id,gtin] of models){
    const p=make(), row=p.products[0];
    row.categories[0].name='Componentes de ordenador > Procesadores';
    row.brand='AMD'; row.identifiers.mpn=boxed; row.fields[0]=f('gtin',gtin);
    assert.equal(run(p).observations[0].productId,id);
    row.identifiers.mpn=tray;
    assert.equal(run(p).observations.length,0);
  }
});
test('documented boxed CPUs and ASUS WIFI require the exact MPN plus catalogued GTIN',()=>{
  const models=[
    ['AMD','100-100000910WOF','ryzen-7800x3d','0730143314930'],
    ['AMD','100-100001368WOF','ryzen-9900x3d','0730143315579'],
    ['AMD','100-100000593WOF','ryzen-7600x','0730143314442'],
    ['AMD','100-100000591WOF','ryzen-7700x','0730143314428'],
    ['Intel','BX8071514500','intel-core-i5-14500','5032037279178'],
    ['Intel','BX8071514700','intel-core-i7-14700','5032037279239'],
    ['Intel','BX8071512700K','intel-core-i7-12700k','5032037233989'],
    ['Intel','BX8071514100F','intel-core-i3-14100f','5032037279093'],
    ['Asus','90MB1IY0-M0EAY0','asus-tuf-b850m-plus-wifi','4711387764916']
  ];
  for(const [brand,mpn,id,gtin] of models)for(const store of ['pcbox','beep']){
    const p=make(store), row=p.products[0];
    row.categories[0].name='Componentes de ordenador > '+(brand==='Asus'?'Placas Base':'Procesadores');
    row.brand=brand;row.identifiers.mpn=mpn;row.fields[0]=f('gtin',gtin);
    assert.deepEqual(run(p,store).observations.map(o=>[o.productId,o.match]),[[id,'gtin+mpn']]);
    // A code of the other supported variant must not resolve even with a valid check digit.
    row.fields[0]=f('gtin',brand==='Asus'?'4711636181853':'4034303025886');
    assert.equal(run(p,store).rejected['identity-conflict'],1);
    row.fields.shift();
    assert.equal(run(p,store).rejected['alias-requires-exact-gtin'],1);
  }
  const p=make(), row=p.products[0];
  row.categories[0].name='Procesadores';row.brand='AMD';
  row.identifiers.mpn='100-000000910';row.fields[0]=f('gtin','0730143314930');
  assert.equal(run(p).rejected['gtin-reference-needs-review'],1);
});

test('batch drift diagnoses replay, inverted timestamps and partial/missing merchants',async()=>{
  const {compareTradeDoublerBatches}=await import('../lib/tradedoubler-coverage.mjs');
  const old=[sealedBatch('pcbox'),sealedBatch('beep')];
  const newer=old.map((batch,i)=>({...batch,asOf:'2026-12-15T16:45:00.000Z',
    inputSha256:(i?'4':'3').repeat(64)}));
  assert.equal(compareTradeDoublerBatches(newer,old,realProducts).batchDecision,'no-anomaly-detected');
  let diagnosis=compareTradeDoublerBatches([{...newer[0],inputSha256:old[0].inputSha256},newer[1]],old,realProducts);
  assert.equal(diagnosis.batchDecision,'retain-previous-for-review');
  assert.deepEqual(diagnosis.drift.pcbox.reasons,['identical-input-sha256']);
  assert.deepEqual(compareTradeDoublerBatches(old,newer,realProducts).drift.beep.reasons,['current-not-newer']);
  diagnosis=compareTradeDoublerBatches([{...newer[0],total:2,complete:false}],old,realProducts);
  assert.deepEqual(diagnosis.drift.pcbox.reasons,['current-incomplete-or-missing']);
  assert.deepEqual(diagnosis.drift.beep.reasons,['current-incomplete-or-missing']);
  assert.deepEqual(compareTradeDoublerBatches(newer,[old[0]],realProducts).drift.beep.reasons,['baseline-incomplete-or-missing']);
  diagnosis=compareTradeDoublerBatches([{...newer[0],inputSha256:'not-a-sha'},newer[1]],old,realProducts);
  assert.deepEqual(diagnosis.drift.pcbox.reasons,['missing-or-invalid-batch-metadata']);
});
test('batch drift distinguishes lost rows, mapping and comparability at fixed cutoffs',async()=>{
  const {compareTradeDoublerBatches}=await import('../lib/tradedoubler-coverage.mjs');
  const old=[sealedBatch('pcbox'),sealedBatch('beep')].map(b=>({...b,total:10,scanned:10}));
  const current=old.map((b,i)=>({...b,asOf:'2026-12-15T16:45:00.000Z',inputSha256:(i?'4':'3').repeat(64),total:9,scanned:9}));
  assert.equal(compareTradeDoublerBatches(current,old,realProducts).batchDecision,'no-anomaly-detected');
  current[0]={...current[0],total:8,scanned:8,observations:[]};
  current[1]={...current[1],observations:current[1].observations.map(o=>({...o,listedShippingCents:null}))};
  const d=compareTradeDoublerBatches(current,old,realProducts);
  assert.deepEqual(d.drift.pcbox.reasons,['row-count-drop','mapped-products-drop','comparable-coverage-drop']);
  assert.deepEqual(d.drift.beep.reasons,['comparable-coverage-drop']);
  assert.deepEqual([d.drift.pcbox.rowsDelta,d.drift.pcbox.matchesDelta,d.drift.beep.comparableDelta],[-2,-1,-1]);
  assert.equal(d.pricesPublished,0);
});

test('feed publication exports validated PCBox and Beep offers ready to compare with future stores',async()=>{
  const {pricesFor,priceSummary}=await import('../public/price-view.js');
  const {mergePriceSnapshots}=await import('../lib/price-snapshot.mjs');
  const pcbox=sealedBatch('pcbox'), beep=sealedBatch('beep');
  beep.observations[0].priceCents=4950;
  assert.equal(prepareTradeDoublerFeedSnapshot([pcbox,beep],{parts:realProducts,publisherId,asOf,enabled:false}).status,'publication-disabled');
  const published=prepareTradeDoublerFeedSnapshot([pcbox,beep],{parts:realProducts,publisherId,asOf,maxAgeHours:24,enabled:true});
  assert.equal(published.status,'ready-for-publication');
  assert.deepEqual(published.rows.map(r=>[r.merchantId,r.priceCents,r.shippingCents,r.merchantGroup,r.priceSource,r.affiliate]),[
    ['pcbox',4800,390,'ticnova','feed',true],
    ['beep',4950,390,'ticnova','feed',true]
  ]);
  assert.equal(published.rows[0].expiresAt,'2026-12-16T10:00:00.000Z');
  assert.equal(pricesFor(part,published.rows,Date.parse(asOf)).status,'compared');
  assert.equal(priceSummary(part,published.rows,Date.parse(asOf)).best.merchant,'PCBox');

  // Fusión con una futura tercera tienda en el mismo formato público.
  const futureStore=[{
    productId:part.id,brand:part.brand,reference:part.reference,zone:'ES-PENINSULA',
    merchantId:'otra-tienda',merchant:'Otra Tienda',seller:'Otra Tienda',
    currency:'EUR',priceCents:4700,shippingCents:295,vatIncluded:true,stock:'in-stock',condition:'new',
    observedAt:asOf,expiresAt:'2026-12-16T17:00:00.000Z',affiliate:false,priceSource:'feed',
    url:'https://tienda-ejemplo.es/producto/3832440'
  }];
  const merged=mergePriceSnapshots([published.rows,futureStore],{asOf});
  assert.deepEqual(pricesFor(part,merged.rows,Date.parse(asOf)).ranked.map(r=>r.merchantId),['otra-tienda','pcbox','beep']);

  // Caducidad más allá de maxAgeHours y modo de una sola tienda explícito.
  const expired=prepareTradeDoublerFeedSnapshot([pcbox,beep],{parts:realProducts,publisherId,asOf:'2026-12-16T10:00:00.000Z',maxAgeHours:24,enabled:true});
  assert.equal(expired.rows.length,0);
  assert.equal(expired.rejections['stale-feed-offer'],2);
  assert.equal(prepareTradeDoublerFeedSnapshot([pcbox],{parts:realProducts,publisherId,asOf,enabled:true}).status,'missing-merchant-batch');
  assert.equal(prepareTradeDoublerFeedSnapshot([pcbox],{parts:realProducts,publisherId,asOf,requireAllStores:false,enabled:true}).rows.length,1);
});

test('automated feed sync downloads, validates drift and never leaks token in errors',async()=>{
  const {buildFeedUrl,parseUnlimitedPayload,syncTradeDoublerFeeds}=await import('../scripts/tradedoubler-sync.mjs');
  const fakeToken='a'.repeat(40);
  assert.equal(buildFeedUrl(50247,fakeToken),'https://api.tradedoubler.com/1.0/productsUnlimited.json;fid=50247?token='+fakeToken);
  assert.throws(()=>buildFeedUrl(50247,'short'),/Token/);
  const pcboxFeed={productHeader:{totalHits:1},products:make('pcbox').products};
  const beepFeed={productHeader:{totalHits:1},products:make('beep').products};
  beepFeed.products[0].offers[0].priceHistory[0].price.value='49.0';
  beepFeed.products[0].fields.find(x=>x.name==='sale_price').value='49.00 EUR';
  assert.equal(parseUnlimitedPayload(JSON.stringify(pcboxFeed),'pcbox').total,1);
  assert.throws(()=>parseUnlimitedPayload(JSON.stringify({productHeader:{totalHits:2},products:pcboxFeed.products}),'pcbox'),/incompleto/);

  const mockFetch=async url=>({
    ok:true,status:200,
    text:async()=>url.includes('fid=50247')?JSON.stringify(pcboxFeed):JSON.stringify(beepFeed)
  });
  const res=await syncTradeDoublerFeeds({token:fakeToken,publisherId,asOf,maxAgeHours:36,fetchImpl:mockFetch});
  assert.equal(res.canPublish,true);
  assert.equal(res.fichasConPrecio,1);
  assert.equal(res.fichasComparablesVariasTiendas,1);
  assert.deepEqual(res.porTienda,{pcbox:1,beep:1});

  // Caída anómala > 30 %: se publica lo que llega y se completa con lo anterior vigente.
  const shop=res.rows.find(r=>r.merchantId==='pcbox');
  const others=realProducts.filter(p=>!p.browseOnly&&p.id!==shop.productId).slice(0,19);
  const previousRows=[shop.productId,...others.map(p=>p.id)].map((productId,i)=>{
    const part=realProducts.find(p=>p.id===productId);
    return {...shop,productId,brand:part.brand,reference:part.reference,priceCents:i?shop.priceCents:shop.priceCents+100};
  });
  const sync=rows=>syncTradeDoublerFeeds({token:fakeToken,publisherId,asOf,maxAgeHours:36,previousRows:rows,fetchImpl:mockFetch});
  const partial=await sync(previousRows);
  assert.equal(partial.canPublish,true);
  assert.deepEqual(partial.drift.warnings,['pcbox-offer-drop:20->1']);
  assert.deepEqual({...partial.ofertasCompletadas},{pcbox:19});
  assert.deepEqual(partial.porTienda,{pcbox:20,beep:1});
  assert.equal(partial.rows.find(r=>r.merchantId==='pcbox'&&r.productId===shop.productId).priceCents,shop.priceCents,'manda el precio de hoy');
  assert.ok(partial.rows.every(r=>r.merchantId!=='pcbox'||r.expiresAt===shop.expiresAt),'la caducidad no se alarga');
  // Con lo anterior ya caducado la tienda se queda en lo que tiene, sin parar la web.
  const old=ms=>new Date(Date.parse(ms)-48*3600000).toISOString();
  const later=await sync(previousRows.map(r=>({...r,observedAt:old(r.observedAt),expiresAt:old(r.expiresAt)})));
  assert.equal(later.canPublish,true);
  assert.deepEqual(later.porTienda,{pcbox:1,beep:1});

  // Error de red en todas las tiendas y sin lote anterior vigente:
  // no publica nada y el motivo nunca filtra el token.
  const dead=await syncTradeDoublerFeeds({token:fakeToken,publisherId,asOf,
    fetchImpl:async()=>{throw Error('boom');}});
  assert.equal(dead.canPublish,false);
  assert.equal(dead.rows.length,0);
  assert.ok(!JSON.stringify(dead.feedStats).includes(fakeToken));
});

test('mediamarkt feed shape: ean identifier, mmsrg image, shipping pending, marketplace rejected',()=>{
  const feedId=777001;
  const dest='https://www.mediamarkt.es/es/product/_disco-ssd-intenso-top-256gb-1234567.html';
  const productUrl='https://pdt.tradedoubler.com/click?a('+publisherId+')p(270504)product('+feedId+'-mm1)ttid(3)url('+encodeURIComponent(dest)+')';
  const page={productHeader:{totalHits:1},products:[{brand:'INTENSO',name:'Intenso Top M.2 SATA 256 GB',
    identifiers:{mpn:'3832440',ean:4034303025886},fields:[f('stock','4')],
    productImage:{url:'https://assets.mmsrg.com/isr/166325/c1/-/ASSET_MMS_12345678/fee_786_587_png'},
    categories:[{tdCategoryName:'Informática > Componentes > Discos SSD'}],
    offers:[{feedId,productUrl,modified,sourceProductId:987654,availability:'in stock',condition:'new',
      priceHistory:[{date:modified,price:{value:'47.99',currency:'EUR'}}]}]}]};
  // sourceProductId numérico no coincide con el id del enlace: debe fallar cerrado.
  assert.equal(run(page,'mediamarkt',{feedId}).rejected['invalid-affiliate-link'],1);
  page.products[0].offers[0].sourceProductId='mm1';
  const r=run(page,'mediamarkt',{feedId});
  assert.equal(r.observations.length,1);
  assert.equal(r.observations[0].listedShippingCents,null);
  assert.match(r.observations[0].imageUrl,/assets\.mmsrg\.com/);
  assert.equal(r.photoReview.length,1);
  // Vendedor marketplace declarado: fuera.
  page.products[0].fields.push(f('seller','Vendedor Tercero SL'));
  assert.equal(run(page,'mediamarkt',{feedId}).rejected['marketplace-seller'],1);
});

test('mediamarkt: publica el envío que declara el feed y no lo deduce del precio',async()=>{
  const {createHash}=await import('node:crypto');
  const {mergePriceSnapshots}=await import('../lib/price-snapshot.mjs');
  const feedId=777005;
  const dest='https://www.mediamarkt.es/es/product/_disco-ssd-intenso-top-256gb-1234567.html';
  const productUrl='https://pdt.tradedoubler.com/click?a('+publisherId+')p(270504)product('+feedId+'-mm1)ttid(3)url('+encodeURIComponent(dest)+')';
  const publish=(value,fields=[],offer={})=>{
    const page={productHeader:{totalHits:1},products:[{brand:'INTENSO',name:'Intenso Top M.2 SATA 256 GB',
      identifiers:{mpn:'3832440',ean:4034303025886},fields:[f('stock','4'),...fields],
      categories:[{tdCategoryName:'Informática > Componentes > Discos SSD'}],
      offers:[{feedId,productUrl,modified,sourceProductId:'mm1',availability:'in stock',condition:'new',
        priceHistory:[{date:modified,price:{value,currency:'EUR'}}],...offer}]}]};
    const r=run(page,'mediamarkt',{feedId});
    r.inputSha256=createHash('sha256').update(JSON.stringify(page)).digest('hex');
    r.batchId=tradeDoublerBatchId('mediamarkt',r.asOf,r.inputSha256);
    const {rows}=prepareTradeDoublerFeedSnapshot([r],{parts:realProducts,publisherId,asOf,enabled:true,requireAllStores:false});
    const [row]=mergePriceSnapshots([rows],{asOf}).rows;
    return [row.shippingCents,r.observations[0].unreadShipping];
  };
  // Formatos reales del feed 24915, vistos en el panel el 24-12-2026.
  assert.deepEqual(publish('207.0',[],{shippingCost:'ES:::0.00 EUR'}),[0,undefined]);
  assert.deepEqual(publish('30.0',[],{shippingCost:'ES:::2.99EUR'}),[299,undefined]);
  assert.deepEqual(publish('207.0',[],{shippingCost:'ES:::29.00EUR'}),[2900,undefined],'más de 49 € no implica envío gratis');
  assert.deepEqual(publish('80.0'),[null,undefined],'sin dato: por confirmar');
  for(const raw of ['consultar','FR:::0.00 EUR','ES:::0.00 USD']){
    assert.deepEqual(publish('80.0',[],{shippingCost:raw}),[null,['shippingCost='+raw]],'ilegible: por confirmar y al log');
  }
  assert.deepEqual(publish('80.0',[f('shipping','3.99 EUR')],{shippingCost:'ES:::0.00 EUR'})[0],null,'contradictorio: por confirmar');
});

test('feed photos publish only after audit gate and exclusions, tied to the offer',async()=>{
  const {createHash}=await import('node:crypto');
  const batch=(store)=>{
    const page=make(store);
    const r=run(page,store);
    const raw=JSON.stringify(page);
    r.inputSha256=createHash('sha256').update(raw).digest('hex');
    r.batchId=tradeDoublerBatchId(store,r.asOf,r.inputSha256);
    return r;
  };
  const batches=[batch('pcbox'),batch('beep')];
  const off=prepareTradeDoublerFeedSnapshot(batches,{parts:realProducts,publisherId,asOf,enabled:true});
  assert.equal(off.rows.some(r=>r.imageUrl),false,'sin auditoría no hay foto');
  const on=prepareTradeDoublerFeedSnapshot(batches,{parts:realProducts,publisherId,asOf,enabled:true,feedPhotos:true});
  assert.equal(on.rows.filter(r=>r.imageUrl).length,2);
  assert.equal(on.rows[0].merchantGroup,'ticnova');
  const excluded=prepareTradeDoublerFeedSnapshot(batches,{parts:realProducts,publisherId,asOf,enabled:true,feedPhotos:true,photoExclusions:new Set([part.id])});
  assert.equal(excluded.rows.some(r=>r.imageUrl),false);
  // Con foto Icecat, la de tienda también se publica: es la segunda foto
  // de la galería (Icecat primero en la UI).
  const withIcecat=realProducts.map(p=>p.id===part.id?{...p,image:{src:'https://images.icecat.biz/img/gallery/x.jpg'}}:p);
  const gallery=prepareTradeDoublerFeedSnapshot(batches,{parts:withIcecat,publisherId,asOf,enabled:true,feedPhotos:true});
  assert.equal(gallery.rows.filter(r=>r.imageUrl).length,2,'foto de tienda también con Icecat');
});

test('mediamarkt discovery and optional failure do not block required stores',async()=>{
  const {discoverMediaMarktFeedId,syncTradeDoublerFeeds}=await import('../scripts/tradedoubler-sync.mjs');
  const fakeToken='b'.repeat(40);
  const feeds=[{feedId:777001,active:true,visible:true,currencyISOCode:'EUR',numberOfProducts:1000,programs:[{programId:270504}]}];
  const seenUrls=[];
  assert.equal(await discoverMediaMarktFeedId(fakeToken,async url=>{
    seenUrls.push(url);
    return {ok:true,status:200,json:async()=>feeds};
  }),777001);
  assert.match(seenUrls[0],/productFeeds;programId=270504;\?token=/);
  // Filtro por programa vacío: reintento sin filtro, programs como ids sueltos.
  let calls=0;
  assert.equal(await discoverMediaMarktFeedId(fakeToken,async()=>{
    calls++;
    return {ok:true,status:200,json:async()=>calls===1?{feeds:[]}:{feeds:[
      {feedId:50247,name:'PCBox ES',programs:[341632]},
      {feedId:24915,name:'MediaMarkt ES - product feed',programs:[270504]}
    ]}};
  }),24915);
  await assert.rejects(
    ()=>discoverMediaMarktFeedId(fakeToken,async()=>({ok:true,status:200,json:async()=>({feeds:[{feedId:50247,name:'PCBox ES',programs:[341632]}]})})),
    /0 feeds candidatos para el token \(visibles: 50247:PCBox ES\)/);
  const pcboxFeed={productHeader:{totalHits:1},products:make('pcbox').products};
  const beepFeed={productHeader:{totalHits:1},products:make('beep').products};
  const mockFetch=async url=>{
    if(url.includes('productFeeds'))return {ok:false,status:500,text:async()=>'',json:async()=>({})};
    if(url.includes('fid=24915'))return {ok:false,status:400,
      text:async()=>JSON.stringify({code:'PF_392',message:'Query against a feed not belonging to a program of caller'}),
      json:async()=>({})};
    return {ok:true,status:200,text:async()=>url.includes('fid=50247')?JSON.stringify(pcboxFeed):JSON.stringify(beepFeed)};
  };
  const res=await syncTradeDoublerFeeds({token:fakeToken,publisherId,asOf,fetchImpl:mockFetch});
  assert.equal(res.canPublish,true);
  assert.deepEqual(res.porTienda,{pcbox:1,beep:1});
  assert.equal(res.feedStats.mediamarkt.status,'unavailable');
  assert.match(res.feedStats.mediamarkt.reason,/HTTP 500 en productFeeds MediaMarkt/);
  assert.equal(res.fotoCandidatas.length,2);
  // Con fid fijado por entorno, el 400 conserva el código PF_392 en el motivo.
  const pinned=await syncTradeDoublerFeeds({token:fakeToken,publisherId,asOf,fetchImpl:mockFetch,mediamarktFeedId:24915});
  assert.match(pinned.feedStats.mediamarkt.reason,/HTTP 400 para mediamarkt \(PF_392/);
  assert.equal(pinned.canPublish,true);
});

test('mediamarkt sin marca ni MPN casa por GTIN exacto verificado en el título',()=>{
  const feedId=777001;
  const dest='https://www.mediamarkt.es/es/product/_disco-ssd-intenso-top-256gb-1234567.html';
  const mk=(over={})=>({productHeader:{totalHits:1},products:[{name:'Disco SSD Intenso Top M.2 SATA 256 GB',
    identifiers:{ean:4034303025886},fields:[f('stock','4')],
    productImage:{url:'https://assets.mmsrg.com/isr/166325/c1/-/ASSET_MMS_12345678/fee_786_587_png'},
    categories:[{tdCategoryName:'Informática > Almacenamiento'}],
    offers:[{feedId,productUrl:'https://pdt.tradedoubler.com/click?a('+publisherId+')p(270504)product('+feedId+'-mm2)ttid(3)url('+encodeURIComponent(dest)+')',
      modified,sourceProductId:'mm2',availability:'in stock',condition:'new',
      priceHistory:[{date:modified,price:{value:'47.99',currency:'EUR'}}]}],...over}]});
  const r=run(mk(),'mediamarkt',{feedId});
  assert.equal(r.observations.length,1);
  assert.deepEqual([r.observations[0].productId,r.observations[0].match,r.observations[0].retailerMpn],[part.id,'gtin+title',null]);
  // Título de otra marca/modelo con el mismo GTIN: fuera.
  assert.equal(run(mk({name:'Disco SSD Samsung 990 Pro 2 TB'}),'mediamarkt',{feedId}).rejected['gtin-title-mismatch'],1);
  // Accesorio con GTIN del producto: fuera.
  assert.equal(run(mk({name:'Soporte Intenso Top M.2 SATA 256 GB'}),'mediamarkt',{feedId}).rejected['gtin-title-mismatch'],1);
  // MPN propio de la tienda que no casa con ninguna ficha: GTIN manda.
  const sku=mk();sku.products[0].brand='INTENSO';sku.products[0].identifiers.mpn='MM-SKU-98765';
  assert.equal(run(sku,'mediamarkt',{feedId}).observations[0].match,'gtin+title');
  // Categoría reconocida de otro tipo: fuera aunque el GTIN case.
  const wrong=mk();wrong.products[0].categories=[{tdCategoryName:'Informática > Tarjetas gráficas'}];
  assert.equal(run(wrong,'mediamarkt',{feedId}).rejected['not-selectable-or-category-mismatch'],1);
  // Sin GTIN y sin MPN no hay identidad: fuera.
  const none=mk();delete none.products[0].identifiers.ean;
  assert.equal(run(none,'mediamarkt',{feedId}).rejected['missing-brand-or-mpn'],1);
});

test('mediamarkt con EAN y MPN del fabricante en una categoría propia se acepta por título',()=>{
  const feedId=24915;
  const samsung=realProducts.find(p=>p.id==='samsung-990-pro-1tb');
  const dest='https://www.mediamarkt.es/es/product/_disco-duro-samsung-990-pro-1547342.html';
  const mk=(over={})=>({productHeader:{totalHits:1},products:[{brand:'SAMSUNG',
    name:'Disco duro SSD Interno 1 TB - Samsung 990 PRO MZ-V9P1T0BW, Interno, PCI Express 4.0',
    identifiers:{ean:samsung.ean,mpn:samsung.reference},fields:[],
    categories:[{name:'Gaming > Accesorios gaming > Componentes y accesorios gaming'}],
    offers:[{feedId,productUrl:'https://pdt.tradedoubler.com/click?a('+publisherId+')p(270504)product('+feedId+'-1547342)ttid(3)url('+encodeURIComponent(dest)+')',
      modified,sourceProductId:'1547342',availability:'in stock',condition:'new',
      priceHistory:[{date:modified,price:{value:'332.00',currency:'EUR'}}]}],...over}]});
  const ok=run(mk(),'mediamarkt',{feedId});
  assert.deepEqual([ok.observations[0]?.productId,ok.observations[0]?.match],[samsung.id,'gtin+mpn']);
  assert.deepEqual(ok.catalogueRejected,[]);
  // El título sigue mandando: otro modelo o un accesorio quedan fuera, y el
  // diagnóstico dice qué ficha se pierde.
  const other=run(mk({name:'Soporte para Samsung 990 PRO'}),'mediamarkt',{feedId});
  assert.equal(other.observations.length,0);
  assert.deepEqual(run(mk({name:'Disco duro Seagate Barracuda 4 TB'}),'mediamarkt',{feedId}).catalogueRejected,
    [{productId:samsung.id,reason:'gtin-title-mismatch'}]);
  // Artículo de un tercero (8 cifras o más) sin vendedor declarado: fuera.
  const third=mk();
  third.products[0].offers[0].productUrl=third.products[0].offers[0].productUrl.replace('1547342.html','100234464.html');
  assert.deepEqual(run(third,'mediamarkt',{feedId}).rejected,{'marketplace-article':1});
  // Categoría reconocida de otro tipo: fuera.
  assert.equal(run(mk({categories:[{name:'Tarjetas gráficas'}]}),'mediamarkt',{feedId})
    .rejected['not-selectable-or-category-mismatch'],1);
});

test('mediamarkt estructura real: identifiers.ean/groupingId, sin gtin, reacondicionados fuera',()=>{
  const feedId=24915;
  const dest='https://www.mediamarkt.es/es/product/_disco-ssd-intenso-top-256gb-1234567.html';
  const mk=(over={},offerOver={})=>({productHeader:{totalHits:1},products:[{name:'Disco SSD Intenso Top M.2 SATA 256 GB',
    groupingId:'4034303025886+987654',identifiers:{ean:'4034303025886'},
    fields:[f('brand','INTENSO'),f('stock','4'),f('price','47.99')],
    productImage:{url:'https://assets.mmsrg.com/isr/166325/c1/-/ASSET_MMS_12345678/fee_786_587_png'},
    categories:[{tdCategoryName:'Informática > Almacenamiento'}],
    offers:[{feedId,productUrl:'https://pdt.tradedoubler.com/click?a('+publisherId+')p(270504)product('+feedId+'-mm3)ttid(3)url('+encodeURIComponent(dest)+')',
      modified,sourceProductId:'mm3',availability:'in stock',condition:'new',...offerOver}],...over}]});
  // Sin mpn ni gtin: identifiers.ean manda y el título verifica (#388).
  const r=run(mk(),'mediamarkt',{feedId});
  assert.equal(r.observations.length,1);
  assert.deepEqual([r.observations[0].productId,r.observations[0].match,r.observations[0].priceCents],
    [part.id,'gtin+title',4799]);
  // identifiers como array {name,value} y EAN solo en groupingId.
  const arr=mk({identifiers:[{name:'ean',value:4034303025886}]});
  assert.equal(run(arr,'mediamarkt',{feedId}).observations.length,1);
  const grouped=mk({identifiers:{}});
  assert.equal(run(grouped,'mediamarkt',{feedId}).observations.length,1);
  // Reacondicionado con EAN interno 240000…: fuera aunque el título case.
  const refurb=mk({groupingId:'2400001234567+1',identifiers:{ean:'2400001234567'}});
  assert.equal(run(refurb,'mediamarkt',{feedId}).rejected['refurbished-or-internal-ean'],1);
  const refurbTitle=mk({name:'Disco SSD Intenso Top M.2 SATA 256 GB reacondicionado'});
  assert.equal(run(refurbTitle,'mediamarkt',{feedId}).rejected['refurbished-or-internal-ean'],1);
  // EAN en identifiers y groupingId distintos y válidos: conflicto, fuera.
  const conflict=mk({groupingId:'8801643443757+1'});
  assert.equal(run(conflict,'mediamarkt',{feedId}).rejected['conflicting-ean'],1);
});

test('neobyte: el filtro extremo usa extraLists validadas y fotoCandidatas trae la galería',async()=>{
  const {syncTradeDoublerFeeds}=await import('../scripts/tradedoubler-sync.mjs');
  const kingston=realProducts.find(p=>p.id==='kingston-a400-240gb');
  const csv=price=>[
    'id,title,product_type,price,sale_price,availability,condition,brand,gtin,mpn,shipping_country,shipping_price,link,image_link,additional_image_link',
    ['SS01KG30','Kingston A400 240GB','SSD',price+' EUR','', 'in_stock','new','Kingston','0740617261219','SA400S37/240G','ES','5.90 EUR',
      'https://neobyte.boost.propelbon.com/ts/95060/tsc?tst=!!TIME_STAMP!!&amc=con.propelbon.1.569156.2&pid=SS01KG30&rmd=3&trg=https%3A%2F%2Fwww.neobyte.es%2Fkingston-a400-1708.html',
      'https://neobyte.boost.propelbon.com/ts/95060/tsv?tst=!!TIME_STAMP!!&amc=con.propelbon.1.569156.2&pid=SS01KG30&rmd=3&trg=https%3A%2F%2Fwww.neobyte.es%2F8932-thickbox_default%2Fkingston.jpg',
      'https://www.neobyte.es/8933-thickbox_default/kingston.jpg'].join(',')
  ].join('\n');
  const extra=[[{productId:kingston.id,brand:kingston.brand,reference:kingston.reference,zone:'ES-PENINSULA',
    merchantId:'otra-tienda',merchant:'Otra Tienda',seller:'Otra Tienda',currency:'EUR',priceCents:10000,
    shippingCents:295,vatIncluded:true,stock:'in-stock',condition:'new',observedAt:asOf,
    expiresAt:'2026-12-16T17:00:00.000Z',affiliate:false,priceSource:'feed',
    url:'https://tienda-ejemplo.es/producto/a400'}]];
  const env={PROPELBON_NEOBYTE:'1',PROPELBON_NEOBYTE_FEED_URL:'https://api.example/feed',PROPELBON_FEED_PHOTOS:'1'};
  // La exportación real sirve gzip y da HTTP 406 si Accept pide text/csv:
  // el mock exige Accept */* y devuelve el CSV comprimido sin
  // Content-Encoding, como el fichero .csv.gz del panel.
  const {gzipSync}=await import('node:zlib');
  const fetchFor=price=>async (url,opts)=>{
    if(url.includes('api.example')){
      assert.equal(opts.headers.Accept,'*/*');
      const gz=gzipSync(csv(price));
      return {ok:true,status:200,headers:new Headers({'content-type':'application/gzip'}),
        arrayBuffer:async()=>gz.buffer.slice(gz.byteOffset,gz.byteOffset+gz.byteLength)};
    }
    return {ok:true,status:200,text:async()=>JSON.stringify(url.includes('fid=50247')
      ?{productHeader:{totalHits:1},products:make('pcbox').products}
      :{productHeader:{totalHits:1},products:make('beep').products})};
  };
  // 300 € frente a la única referencia extra de 100 €: >2,5×, fuera y con ID en el log.
  const extreme=await syncTradeDoublerFeeds({token:'c'.repeat(40),publisherId,asOf,extraLists:extra,
    mediamarktEnabled:false,env,fetchImpl:fetchFor('300.00')});
  assert.equal(extreme.porTienda.neobyte,undefined);
  assert.equal(extreme.feedStats.neobyte.rejected['extreme-price-vs-other-stores'],1);
  assert.deepEqual(extreme.feedStats.neobyte.extremePriceDroppedIds,[kingston.id]);
  // Precio sano: se publica y fotoCandidatas incluye principal y secundaria.
  const sane=await syncTradeDoublerFeeds({token:'c'.repeat(40),publisherId,asOf,extraLists:extra,
    mediamarktEnabled:false,env,fetchImpl:fetchFor('90.00')});
  assert.equal(sane.porTienda.neobyte,1);
  const neoPhotos=sane.fotoCandidatas.filter(x=>x.merchantId==='neobyte');
  assert.equal(neoPhotos.length,2);
  assert.deepEqual(neoPhotos.map(x=>x.principal),[true,false]);
  assert.match(neoPhotos[1].imageUrl,/8933-thickbox_default/);
});

test('propelbon: Accept */* y cuerpo gzip o en claro según magic bytes',async()=>{
  const {fetchPropelbonOffers}=await import('../scripts/tradedoubler-sync.mjs');
  const {gzipSync}=await import('node:zlib');
  const kingston=realProducts.find(p=>p.id==='kingston-a400-240gb');
  const csv=[
    'id,title,product_type,price,sale_price,availability,condition,brand,gtin,mpn,shipping_country,shipping_price,link,image_link,additional_image_link',
    ['SS01KG30','Kingston A400 240GB','SSD','90.00 EUR','','in_stock','new','Kingston','0740617261219','SA400S37/240G','ES','5.90 EUR',
      'https://neobyte.boost.propelbon.com/ts/95060/tsc?tst=!!TIME_STAMP!!&amc=con.propelbon.1.569156.2&pid=SS01KG30&rmd=3&trg=https%3A%2F%2Fwww.neobyte.es%2Fkingston-a400-1708.html',
      'https://neobyte.boost.propelbon.com/ts/95060/tsv?tst=!!TIME_STAMP!!&amc=con.propelbon.1.569156.2&pid=SS01KG30&rmd=3&trg=https%3A%2F%2Fwww.neobyte.es%2F8932-thickbox_default%2Fkingston.jpg',''].join(',')
  ].join('\n');
  const env={PROPELBON_NEOBYTE_FEED_URL:'https://api.example/feed'};
  const bodyOf=buf=>async()=>buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength);
  const variants=[
    // gzip crudo sin Content-Encoding (fichero .csv.gz de la exportación).
    {headers:{'content-type':'application/gzip'},buf:gzipSync(csv)},
    // gzip crudo declarado en Content-Encoding.
    {headers:{'content-type':'text/csv','content-encoding':'gzip'},buf:gzipSync(csv)},
    // fetch ya descomprimió por Content-Encoding: cuerpo en claro.
    {headers:{'content-type':'text/csv','content-encoding':'gzip'},buf:Buffer.from(csv)},
    // CSV en claro sin comprimir.
    {headers:{'content-type':'text/csv'},buf:Buffer.from(csv)}
  ];
  for(const {headers,buf} of variants){
    const fetchImpl=async(url,opts)=>{
      assert.equal(opts.headers.Accept,'*/*');
      return {ok:true,status:200,headers:new Headers(headers),arrayBuffer:bodyOf(buf)};
    };
    const {offers}=await fetchPropelbonOffers('neobyte',{env,asOf,fetchImpl});
    assert.equal(offers.length,1);
    assert.equal(offers[0].productId,kingston.id);
    assert.equal(offers[0].priceCents,9000);
  }
  // 406 del servidor: error con el estado, sin filtrar la URL secreta.
  await assert.rejects(
    fetchPropelbonOffers('neobyte',{env,asOf,fetchImpl:async()=>({ok:false,status:406})}),
    /Propelbon devolvió HTTP 406 para Neobyte\./);
});

test('drift: tienda a cero, bajo mínimo o sin fotos avisa; no disponible o sin ofertas detiene',async()=>{
  const {checkSyncDrift}=await import('../scripts/tradedoubler-sync.mjs');
  const rows=n=>Array.from({length:n},()=>({merchantId:'pcbox',imageUrl:'https://pcbox.vteximg.com.br/x.jpg'}));
  // Una tienda no bloquea la web, pero caer a 0 no pasa en silencio.
  const zero=checkSyncDrift(rows(60),rows(60),{enabledStores:['pcbox','neobyte'],minOffersPerStore:50,expectPhotos:true});
  assert.equal(zero.ok,true);
  assert.ok(zero.warnings.includes('neobyte-zero-offers'));
  const low=checkSyncDrift([...rows(60),{merchantId:'neobyte'}],rows(60),
    {enabledStores:['pcbox','neobyte'],minOffersPerStore:50});
  assert.ok(low.warnings.some(r=>r.startsWith('neobyte-below-minimum')));
  const down=checkSyncDrift(rows(60),rows(60),
    {enabledStores:['pcbox','neobyte'],unavailableStores:['neobyte']});
  assert.ok(down.reasons.includes('neobyte-unavailable'));
  const noPhotos=checkSyncDrift(rows(60).map(({merchantId})=>({merchantId})),rows(60),
    {enabledStores:['pcbox'],expectPhotos:true});
  assert.ok(noPhotos.warnings.includes('feed-photos-zero'));
  const ok=checkSyncDrift([...rows(60),...Array.from({length:60},()=>({merchantId:'neobyte',imageUrl:'https://www.neobyte.es/x.jpg'}))],
    rows(60),{enabledStores:['pcbox','neobyte'],minOffersPerStore:50,expectPhotos:true});
  assert.equal(ok.ok,true);
  assert.deepEqual(ok.warnings,[]);
  assert.deepEqual(checkSyncDrift([],rows(60)).reasons,['no-publishable-offers']);
});

test('drift: la caída de una tienda avisa pero no para el refresco de las demás',async()=>{
  const {checkSyncDrift}=await import('../scripts/tradedoubler-sync.mjs');
  const rows=(merchantId,n)=>Array.from({length:n},()=>({merchantId}));
  const prev=[...rows('pcbox',60),...rows('mediamarkt',10)];
  const drop=checkSyncDrift([...rows('pcbox',60),...rows('mediamarkt',3)],prev,{enabledStores:['pcbox'],minOffersPerStore:50});
  assert.equal(drop.ok,true);
  assert.deepEqual(drop.warnings,['mediamarkt-offer-drop:10->3']);
  const pcbox=checkSyncDrift([...rows('pcbox',20),...rows('mediamarkt',10)],prev);
  assert.equal(pcbox.ok,true);
  assert.deepEqual(pcbox.warnings,['pcbox-offer-drop:60->20']);
  // Degradada con ofertas conservadas: sin aviso de caída ni de mínimo.
  const retained=checkSyncDrift([...rows('pcbox',60),...rows('neobyte',10)],
    [...rows('pcbox',60),...rows('neobyte',60)],
    {enabledStores:['pcbox','neobyte'],minOffersPerStore:50,degradedStores:['neobyte']});
  assert.deepEqual(retained.warnings,[]);
  // Degradada que llega a 0 (Neobyte 28-12-2026): avisa la desaparición.
  const gone=checkSyncDrift(rows('pcbox',60),
    [...rows('pcbox',60),...rows('neobyte',60)],
    {enabledStores:['pcbox','neobyte'],minOffersPerStore:50,degradedStores:['neobyte']});
  assert.equal(gone.ok,true);
  assert.deepEqual(gone.warnings,['neobyte-zero-offers']);
});

test('propelbon: Last-Modified manda en la vigencia y el hash queda en feedStats',async()=>{
  const {fetchPropelbonOffers}=await import('../scripts/tradedoubler-sync.mjs');
  const csv=[
    'id,title,product_type,price,sale_price,availability,condition,brand,gtin,mpn,shipping_country,shipping_price,link,image_link,additional_image_link',
    ['SS01KG30','Kingston A400 240GB','SSD','90.00 EUR','','in_stock','new','Kingston','0740617261219','SA400S37/240G','ES','5.90 EUR',
      'https://neobyte.boost.propelbon.com/ts/95060/tsc?tst=!!TIME_STAMP!!&pid=SS01KG30&trg=https%3A%2F%2Fwww.neobyte.es%2Fkingston-a400-1708.html','',''].join(',')
  ].join('\n');
  const env={PROPELBON_NEOBYTE_FEED_URL:'https://api.example/feed'};
  const fetchImpl=async()=>({ok:true,status:200,
    headers:new Headers({'last-modified':'Wed, 10 Dec 2026 05:00:00 GMT'}),
    arrayBuffer:async()=>new TextEncoder().encode(csv).buffer});
  const r=await fetchPropelbonOffers('neobyte',{env,asOf,fetchImpl});
  assert.equal(r.offers[0].observedAt,'2026-12-10T05:00:00.000Z');
  assert.equal(r.offers[0].expiresAt,'2026-12-11T17:00:00.000Z');
  assert.equal(r.feedLastModified,'2026-12-10T05:00:00.000Z');
  assert.match(r.feedSha256,/^[0-9a-f]{64}$/);
});

test('429 en una tienda: conserva sus ofertas vigentes con fecha y publica el resto',async()=>{
  const {isQuotaError,parsePublishedPricesModule,syncTradeDoublerFeeds}=await import('../scripts/tradedoubler-sync.mjs');
  assert.equal(isQuotaError(Error('TradeDoubler devolvió HTTP 429 para beep (Quota exceeded).')),true);
  assert.equal(isQuotaError(Error('HTTP 500')),false);
  const fakeToken='d'.repeat(40);
  const pcboxFeed={productHeader:{totalHits:1},products:make('pcbox').products};
  // Oferta Beep del despliegue anterior, vigente hasta 36 h después de
  // observada: se conserva con observedAt/expiresAt intactos.
  const prevBeep={productId:part.id,brand:part.brand,reference:part.reference,zone:'ES-PENINSULA',
    merchantId:'beep',merchant:'Beep',seller:'Beep',merchantGroup:'ticnova',currency:'EUR',
    priceCents:4900,shippingCents:390,vatIncluded:true,stock:'in-stock',condition:'new',
    observedAt:'2026-12-15T10:00:00.000Z',expiresAt:'2026-12-17T10:00:00.000Z',affiliate:true,
    priceSource:'feed',url:'https://pdt.tradedoubler.com/click?a(1000000)p(347347)product(51903-sample1)ttid(19)url(https%3A%2F%2Fwww.beep.es%2Fproduct%2Ftest)'};
  const calls=[];
  const mockFetch=async url=>{
    calls.push(url);
    if(url.includes('fid=51903')||url.includes('fid=24915')){
      return {ok:false,status:429,text:async()=>'429 Request Quota exceeded. Feed has not been updated recently.'};
    }
    return {ok:true,status:200,text:async()=>JSON.stringify(pcboxFeed)};
  };
  const res=await syncTradeDoublerFeeds({token:fakeToken,publisherId,asOf,maxAgeHours:36,
    previousRows:[prevBeep],fetchImpl:mockFetch});
  assert.equal(res.canPublish,true);
  assert.equal(res.status,'degraded-retained-previous');
  assert.equal(res.quotaExceeded,true);
  assert.deepEqual(res.porTienda,{pcbox:1,beep:1});
  const beep=res.rows.find(r=>r.merchantId==='beep');
  assert.equal(beep.priceCents,4900);
  assert.equal(beep.observedAt,prevBeep.observedAt,'la fecha visible no se rejuvenece');
  assert.equal(beep.expiresAt,prevBeep.expiresAt);
  assert.equal(res.feedStats.beep.status,'unavailable-retained-previous');
  // Sin reintentos ni descubrimiento tras el 429: una llamada por feed.
  assert.equal(calls.filter(u=>u.includes('fid=51903')).length,1);
  assert.equal(calls.some(u=>u.includes('productFeeds')),false);

  // Si la oferta conservada ya caducó, la tienda sale y el resto publica.
  const expiredPrev={...prevBeep,observedAt:'2026-12-13T10:00:00.000Z',expiresAt:'2026-12-15T10:00:00.000Z'};
  const res2=await syncTradeDoublerFeeds({token:fakeToken,publisherId,asOf,maxAgeHours:36,
    previousRows:[expiredPrev],fetchImpl:mockFetch});
  assert.equal(res2.canPublish,true);
  assert.deepEqual(res2.porTienda,{pcbox:1});
  assert.equal(res2.ofertasConservadas.beep,0);

  // Caducado total: 429 en todo y nada vigente que conservar -> no publica.
  const res3=await syncTradeDoublerFeeds({token:fakeToken,publisherId,asOf,maxAgeHours:36,
    previousRows:[expiredPrev],
    fetchImpl:async()=>({ok:false,status:429,text:async()=>'Quota exceeded'})});
  assert.equal(res3.canPublish,false);
  assert.equal(res3.rows.length,0);
  assert.equal(res3.quotaExceeded,true);

  // El lote anterior se lee del módulo publicado en producción.
  const mod='// Ofertas vigentes generadas el X.\nexport const publishedPrices=Object.freeze([\n'+
    JSON.stringify(prevBeep)+'\n]);\n';
  assert.deepEqual(parsePublishedPricesModule(mod),[prevBeep]);
  assert.equal(parsePublishedPricesModule('<html>error</html>'),null);
});
