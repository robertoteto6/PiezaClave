import {tdStores} from './tradedoubler-catalog.mjs';

const listKeys=['observations','catalogueReview','photoReview'];
const numeric=x=>Number.isSafeInteger(x)&&x>=0;
const sortedCount=map=>Object.fromEntries([...map].sort(([a],[b])=>a.localeCompare(b)));
const increment=(m,k)=>m.set(k,(m.get(k)??0)+1);
const keyForCandidate=x=>x.gtin?'g:'+x.gtin:JSON.stringify([x.type,x.brand.toLowerCase(),x.reference.toUpperCase()]);

export function summarizeTradeDoubler(batches,parts){
  if(!Array.isArray(batches)||!batches.length||batches.length>2||!Array.isArray(parts))throw Error('Se requieren hasta dos lotes del piloto.');
  const metadata=Object.create(null), byId=new Map(parts.map(p=>[p.id,p]));
  const comparable=new Map(), candidates=new Map(), photos=new Set(), withListings=new Set(), byCategory=new Map();
  for(const batch of batches){
    if(!batch||!Object.hasOwn(tdStores,batch.store)||Object.hasOwn(metadata,batch.store)||
      batch.feedId!==tdStores[batch.store].feed||!numeric(batch.total)||!numeric(batch.scanned)||batch.scanned>batch.total||
      typeof batch.complete!=='boolean'||batch.complete!==(batch.scanned===batch.total)||
      listKeys.some(k=>!Array.isArray(batch[k])))throw Error('Lote no válido o repetido.');
    const mapped=new Set(), withRawDelivery=new Set(), drafts=new Set(), photoDrafts=new Set();
    for(const o of batch.observations){
      const p=byId.get(o.productId);
      if(!p||p.browseOnly||o.merchantId!==batch.store)throw Error('El lote no corresponde a este catálogo.');
      mapped.add(p.id);
      if(o.stock==='in-stock'&&o.condition==='new'&&numeric(o.priceCents)&&o.priceCents>0&&numeric(o.listedShippingCents)){
        withRawDelivery.add(p.id);
        const perStore=comparable.get(p.id)??new Map();
        const total=o.priceCents+o.listedShippingCents;
        perStore.set(batch.store,Math.min(total,perStore.get(batch.store)??total));
        comparable.set(p.id,perStore);
      }
    }
    for(const p of batch.photoReview){
      if(!byId.has(p.productId)||p.merchantId!==batch.store||p.publicationAllowed!==false)throw Error('Candidato de imagen no válido.');
      photoDrafts.add(p.productId);photos.add(p.productId);
    }
    for(const p of batch.catalogueReview){
      if(p.merchantId!==batch.store||typeof p.brand!=='string'||typeof p.reference!=='string')throw Error('Candidato de ficha no válido.');
      const key=keyForCandidate(p);
      const domains=candidates.get(key)??new Set();
      domains.add(batch.store);candidates.set(key,domains);drafts.add(key);
    }
    for(const id of mapped)withListings.add(id);
    metadata[batch.store]={rowsRead:batch.scanned,rowsReported:batch.total,complete:batch.complete,
      mappedProducts:mapped.size,inStockWithKnownListedDelivery:withRawDelivery.size,
      partCandidates:drafts.size,photoCandidates:photoDrafts.size,rejected:batch.rejected??{}};
  }
  for(const id of withListings)increment(byCategory,byId.get(id).type);
  const twoStores=[...comparable.values()].filter(stores=>stores.size===2);
  return {stores:metadata,allFeedsComplete:Object.keys(metadata).length===2&&Object.values(metadata).every(s=>s.complete),
    mappedProducts:withListings.size,matchesByCategory:sortedCount(byCategory),
    comparableBeforePublicationChecks:twoStores.length,identicalListedTotals:twoStores.filter(x=>x.get('pcbox')===x.get('beep')).length,
    distinctPartCandidates:candidates.size,partCandidatesSeenInBoth:[...candidates.values()].filter(x=>x.size===2).length,
    distinctPhotoCandidates:photos.size,pricesPublished:0,photosPublished:0};
}
