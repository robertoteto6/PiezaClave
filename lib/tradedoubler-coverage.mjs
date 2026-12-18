import {canonicalTdBrand,normalizeGtin,resolveBrandMpn,tdStores} from './tradedoubler-catalog.mjs';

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
  return {count:clean.length,both:clean.filter(([,entry])=>entry.merchants.size>=2).length,
    excludedIdentities:conflicts.size,conflictingGtins:[...codes.values()].filter(models=>models.size>1).length};
}

export function summarizeTradeDoubler(batches,parts){
  if(!Array.isArray(batches)||!batches.length||batches.length>3||!Array.isArray(parts))throw Error('Se requieren hasta tres lotes del piloto.');
  const metadata=Object.create(null), byId=new Map(parts.map(p=>[p.id,p]));
  const comparable=new Map(), candidates=[], photos=new Set(), withListings=new Set(), byCategory=new Map();
  for(const batch of batches){
    if(!batch||!Object.hasOwn(tdStores,batch.store)||Object.hasOwn(metadata,batch.store)||
      !Number.isSafeInteger(batch.feedId)||(batch.store!=='mediamarkt'&&tdStores[batch.store].feed!==null&&batch.feedId!==tdStores[batch.store].feed)||!numeric(batch.total)||batch.total<1||!numeric(batch.scanned)||batch.scanned>batch.total||
      typeof batch.complete!=='boolean'||batch.complete!==(batch.scanned===batch.total)||
      listKeys.some(k=>!Array.isArray(batch[k]))||batch.observations.length>batch.scanned)throw Error('Lote no válido o repetido.');
    const mapped=new Set(), withRawDelivery=new Set(), drafts=new Set(), photoDrafts=new Set();
    const byProduct=new Map(), ambiguousOffers=new Set();
    for(const o of batch.observations){
      const p=o&&byId.get(o.productId);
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
      const part=byId.get(p?.productId);
      // Identidad de foto: GTIN exacto, o marca+MPN exacto único sin GTIN
      // declarado (PCBox/Beep; aprobado el 2026-12-17). La vía MPN se
      // re-resuelve contra el catálogo, no se cree el match declarado.
      const gtinOk=typeof p?.gtin==='string'&&normalizeGtin(p.gtin)===normalizeGtin(part?.ean);
      const mpnOk=p?.gtin===null&&p.match==='brand+mpn'&&batch.store!=='mediamarkt'&&
        resolveBrandMpn(parts,p.brand,p.reference)?.id===part?.id;
      if(!part||p.merchantId!==batch.store||p.publicationAllowed!==true||!(gtinOk||mpnOk))throw Error('Candidato de imagen no válido.');
      photoDrafts.add(p.productId);photos.add(p.productId);
    }
    for(const p of batch.catalogueReview){
      if(!p||p.merchantId!==batch.store||typeof p.brand!=='string'||!p.brand.trim()||
        typeof p.reference!=='string'||!p.reference.trim()||typeof p.type!=='string'||!p.type.trim())throw Error('Candidato de ficha no válido.');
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
  return {stores:metadata,allFeedsComplete:['pcbox','beep'].every(store=>metadata[store]?.complete),
    mappedProducts:withListings.size,matchesByCategory:sortedCount(byCategory),
    comparableBeforePublicationChecks:twoStores.length,identicalListedTotals:twoStores.filter(x=>x.get('pcbox')===x.get('beep')).length,
    distinctPartCandidates:candidateStats.count,partCandidatesSeenInBoth:candidateStats.both,
    candidateIdentitiesQuarantined:candidateStats.excludedIdentities,conflictingCandidateGtins:candidateStats.conflictingGtins,
    distinctPhotoCandidates:photos.size,pricesPublished:0,photosPublished:0};
}

const batchTime=value=>{
  if(typeof value!=='string')return NaN;
  const t=Date.parse(value);
  return Number.isFinite(t)&&new Date(t).toISOString()===value?t:NaN;
};
const validBatchHash=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const fallsBelow=(current,prior,percent)=>prior>0&&current*100<prior*percent;

// Diagnóstico para decidir si conservar el último lote revisado. Nunca promueve
// ni escribe lotes; una cobertura normal tampoco demuestra checkout ni frescura.
export function compareTradeDoublerBatches(current,previous,parts){
  const report=summarizeTradeDoubler(current,parts);
  const baseline=summarizeTradeDoubler(previous,parts);
  const syncByStore=new Map(current.map(batch=>[batch.store,batch]));
  const baselineByStore=new Map(previous.map(batch=>[batch.store,batch]));
  report.drift=Object.fromEntries([...new Set([...Object.keys(tdStores).filter(store=>tdStores[store].required),...current.map(b=>b.store),...previous.map(b=>b.store)])].map(store=>{
    const value=report.stores[store], prior=baseline.stores[store];
    const c=syncByStore.get(store), p=baselineByStore.get(store);
    const reasons=[];
    if(!value?.complete)reasons.push('current-incomplete-or-missing');
    if(!prior?.complete)reasons.push('baseline-incomplete-or-missing');
    if(c&&p){
      const imported=batchTime(c.asOf), older=batchTime(p.asOf);
      if(!Number.isFinite(imported)||!Number.isFinite(older)||!validBatchHash(c.inputSha256)||!validBatchHash(p.inputSha256)){
        reasons.push('missing-or-invalid-batch-metadata');
      }else{
        if(imported<=older)reasons.push('current-not-newer');
        if(c.inputSha256===p.inputSha256)reasons.push('identical-input-sha256');
      }
    }
    if(value&&prior){
      if(fallsBelow(value.rowsRead,prior.rowsRead,90))reasons.push('row-count-drop');
      if(fallsBelow(value.mappedProducts,prior.mappedProducts,80))reasons.push('mapped-products-drop');
      if(fallsBelow(value.inStockWithKnownListedDelivery,prior.inStockWithKnownListedDelivery,80)){
        reasons.push('comparable-coverage-drop');
      }
    }
    return [store,{priorComplete:prior?.complete===true,complete:value?.complete===true,
      rowsDelta:value&&prior?value.rowsRead-prior.rowsRead:null,
      matchesDelta:value&&prior?value.mappedProducts-prior.mappedProducts:null,
      comparableDelta:value&&prior?value.inStockWithKnownListedDelivery-prior.inStockWithKnownListedDelivery:null,
      reviewRequired:reasons.length>0,reasons}];
  }));
  report.batchDecision=Object.values(report.drift).some(x=>x.reviewRequired)?
    'retain-previous-for-review':'no-anomaly-detected';
  return report;
}
