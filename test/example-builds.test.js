import {test} from 'node:test';
import assert from 'node:assert/strict';
import {realById,realChecks,loadFullCatalog} from '../public/real-catalog-core.js?v=3.49';
import {exampleBuilds,exampleFor,coverExample} from '../public/example-builds.js?v=3.49';

await loadFullCatalog();

test('los ejemplos encajan sin avisos y se distinguen por nombre y uso',()=>{
  for(const {key,name,use,spec,build} of exampleBuilds){
    assert.deepEqual(realChecks(build),{issues:[],warnings:[],count:8},key);
    for(const [type,id] of Object.entries(build)){
      const part=realById.get(id);
      assert.equal(part?.type,type,key+': '+id);
      assert.ok(!part.browseOnly,id);
    }
    assert.ok(name&&use&&spec,key);
  }
  assert.equal(new Set(exampleBuilds.map(({name})=>name)).size,exampleBuilds.length);
});
test('la gráfica y la memoria anunciadas en la tarjeta son las del montaje',()=>{
  for(const {key,spec,build} of exampleBuilds){
    const chip=spec.match(/^(?:RX|RTX) \d+(?: (?:XT|Ti))?/)?.[0];
    if(chip)assert.ok(realById.get(build.gpu).model.includes(chip),key+': '+chip);
    assert.ok(spec.includes(realById.get(build.ram).spec.capacityGb+' GB de RAM'),key);
    if(spec.includes('2 TB'))assert.equal(realById.get(build.ssd).spec.capacity,'2 TB',key);
    if(spec.includes('núcleos'))assert.ok(spec.startsWith(realById.get(build.cpu).spec.cores+' núcleos'),key);
  }
});
test('el build avisa cuando un ejemplo se queda sin una oferta',async ()=>{
  const {examplePriceAlerts}=await import('../scripts/generate-static.mjs');
  const now=Date.parse('2026-12-29T10:00:00Z'), missing=coverExample.cpu;
  const offers=[...new Set(exampleBuilds.flatMap(({build})=>Object.values(build)))].map(id=>{
    const part=realById.get(id);
    return {productId:id,brand:part.brand,reference:part.reference,zone:'ES-PENINSULA',merchantId:'neobyte',merchant:'Neobyte',seller:'Neobyte',
      currency:'EUR',priceCents:10000,shippingCents:590,vatIncluded:true,stock:'in-stock',condition:'new',affiliate:true,priceSource:'feed',
      url:'https://www.neobyte.es/'+id+'.html',observedAt:new Date(now-3600000).toISOString(),expiresAt:new Date(now+3600000).toISOString()};
  });
  assert.deepEqual(examplePriceAlerts({prices:offers,now}),[]);
  const alerts=examplePriceAlerts({prices:offers.filter(({productId})=>productId!==missing),now});
  assert.deepEqual(alerts,['[ALERTA ejemplos] «Jugar en 1440p»: sin total completo (faltan '+missing+')']);
});
test('reconoce el ejemplo en uso y deja de hacerlo al cambiar una pieza',()=>{
  assert.equal(exampleFor(coverExample).key,'am5');
  assert.equal(exampleFor({...coverExample,cpu:'ryzen-7600'}),undefined);
  assert.equal(exampleFor({...coverExample,ssd2:'kingston-nv3-1tb'}),undefined);
});

test('las piezas de portada copiadas al catálogo inicial son idénticas a las de su bloque', async () => {
  const {default: coverParts} = await import('../public/cover-parts.js?v=3.49');
  for (const copy of coverParts) {
    const {default: chunk} = await import('../public/real-' + copy.type + '-data.js?v=3.49');
    const original = chunk.find(part => part.id === copy.id);
    assert.ok(original, copy.id);
    // La foto se añade al cargar el catálogo completo; no forma parte de la ficha.
    const data = ({image: _photo, ...rest}) => rest;
    assert.deepEqual(data(copy), data(original), copy.id);
  }
});

test('la portada está entera en el catálogo inicial y sin avisos antes de descargar nada más', async () => {
  const core = await import('../public/real-catalog-core.js?portada-inicial');
  assert.deepEqual(core.normalizeRealSelection(coverExample), {...coverExample});
  assert.deepEqual(core.realChecks(coverExample), {issues: [], warnings: [], count: 8});
});
