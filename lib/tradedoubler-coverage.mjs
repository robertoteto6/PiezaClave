import {canonicalTdBrand,normalizeGtin,tdStores} from './tradedoubler-catalog.mjs';

const listKeys=['observations','catalogueReview','photoReview'];
const numeric=x=>Number.isSafeInteger(x)&&x>=0;
const sortedCount=map=>Object.fromEntries([...map].sort(([a],[b])=>a.localeCompare(b)));
const increment=(m,k)=>m.set(k,(m.get(k)??0)+1);
const candidateKey=x=>JSON.stringify([x.type,canonicalTdBrand(x.brand),x.reference.trim().toUpperCase()]);
function candidatesByIdentity(entries){
  const models=new Map(), codes=new Map();
  for(const entry of entries){
    const model=candidateKey(entry);
    const gtin=entry.gtin===null?null:normalizeGtin(entry.gtin);
    if(entry.gtin!==null&&!gtin)throw Error('GTIN de candidato no válido.');
    const stores=models.get(model)??{merchants:new Set(),gtins:new Set()};
    stores.merchants.add(entry.merchantId);
    if(gtin){
      stores.gtins.add(gtin);
      if(!codes.has(gtin))codes.set(gtin,new Set());
      codes.get(gtin).add(model);
    }
    models.set(model,stores);
  }
  const conflicts=new Set([...codes.values()].filter(models=>models.size>1).flatMap(models=>[...models]));
  for(const [model,{gtins}] of models)if(gtins.size>1)conflicts.add(model);
  const clean=[...models].filter(([key])=>!conflicts.has(key));
  return {count:clean.length,both:clean.filter(([,entry])=>entry.merchants.size===2).length,
    excludedIdentities:conflicts.size,conflictingGtins:[...codes.values()].filter(models=>models.size>1).length};
}

export function summarizeTradeDoubler(batches,parts){
  if(!Array.isArray(batches)||!batches.length||batches.length>2||!Array.isArray(parts))throw Error('Se requieren hasta dos lotes del piloto.');
  const metadata=Object.create(null), byId=new Map(parts.map(p=>[p.id,p]));
  const comparable=new Map(), candidates=[], photos=new Set(), withListings=new Set(), byCategory=new Map();
  for(const batch of batches){
    if(!batch||!Object.hasOwn(tdStores,batch.store)||Object.hasOwn(metadata,batch.store)||
      batch.feedId!==tdStores[batch.store].feed||!numeric(batch.total)||!numeric(batch.scanned)||batch.scanned>batch.total||
      typeof batch.complete!=='boolean'||batch.complete!==(batch.scanned===batch.total)||
      listKeys.some(k=>!Array.isArray(batch[k])))throw Error('Lote no válido o repetido.');
    const mapped=new Set(), withRawDelivery=new Set(), drafts=new Set(), photoDrafts=new Set();
    const byProduct=new Map(), ambiguousOffers=new Set();
    for(const o of batch.observations){
      const p=byId.get(o.productId);
      if(!p||p.browseOnly||o.merchantId!==batch.store)throw Error('El lote no corresponde a este catálogo.');
      mapped.add(p.id);
      if(o.stock==='in-stock'&&o.condition==='new'&&numeric(o.priceCents)&&o.priceCents>0&&numeric(o.listedShippingCents)){
        if(byProduct.has(p.id)){ambiguousOffers.add(p.id);continue;}
        byProduct.set(p.id,o.priceCents+o.listedShippingCents);
      }
    }
    for(const [id,total] of byProduct){
      if(ambiguousOffers.has(id))continue;
      withRawDelivery.add(id);
      const perStore=comparable.get(id)??new Map();
      perStore.set(batch.store,total);
      comparable.set(id,perStore);
    }
    for(const p of batch.photoReview){
      if(!byId.has(p.productId)||p.merchantId!==batch.store||p.publicationAllowed!==false)throw Error('Candidato de imagen no válido.');
      photoDrafts.add(p.productId);photos.add(p.productId);
    }
    for(const p of batch.catalogueReview){
      if(p.merchantId!==batch.store||typeof p.brand!=='string'||typeof p.reference!=='string')throw Error('Candidato de ficha no válido.');
      const key=candidateKey(p);
      candidates.push(p);drafts.add(key);
    }
    for(const id of mapped)withListings.add(id);
    metadata[batch.store]={rowsRead:batch.scanned,rowsReported:batch.total,complete:batch.complete,
      mappedProducts:mapped.size,inStockWithKnownListedDelivery:withRawDelivery.size,
      partCandidates:drafts.size,photoCandidates:photoDrafts.size,identityReview:batch.identityReview?.length??0,
      scopeReview:batch.scopeReview?.length??0,ambiguousComparableProducts:ambiguousOffers.size,rejected:batch.rejected??{}};
  }
  for(const id of withListings)increment(byCategory,byId.get(id).type);
  const twoStores=[...comparable.values()].filter(stores=>stores.size===2);
  const candidateStats=candidatesByIdentity(candidates);
  return {stores:metadata,allFeedsComplete:Object.keys(metadata).length===2&&Object.values(metadata).every(s=>s.complete),
    mappedProducts:withListings.size,matchesByCategory:sortedCount(byCategory),
    comparableBeforePublicationChecks:twoStores.length,identicalListedTotals:twoStores.filter(x=>x.get('pcbox')===x.get('beep')).length,
    distinctPartCandidates:candidateStats.count,partCandidatesSeenInBoth:candidateStats.both,
    candidateIdentitiesQuarantined:candidateStats.excludedIdentities,conflictingCandidateGtins:candidateStats.conflictingGtins,
    distinctPhotoCandidates:photos.size,pricesPublished:0,photosPublished:0};
}
