import {test} from 'node:test';
import assert from 'node:assert/strict';
import {presets,products,stores} from '../lib/legacy-demo-catalog.js';
import {buildOf,compatibility,compatibilityIssues,compatibilityFixes,partOffers,baskets,suggestBuild,prebuiltMatches} from '../lib/legacy-demo-engine.js';
import {server} from '../server.mjs';
test('las dos configuraciones de ejemplo cumplen las reglas',()=>{
  for(const preset of Object.values(presets)) assert.deepEqual(compatibility(buildOf(preset)),[]);
});
test('detecta incompatibilidades de plataforma, caja, fuente y refrigeración',()=>{
  const build=buildOf({...presets.base,cpu:presets.alto.cpu,gpu:presets.alto.gpu});
  assert.match(compatibility(build).join(' '),/sockets .* gráfica .* umbral térmico .* potencia .* conectores/i);
  assert.throws(()=>buildOf({...presets.base,cpu:presets.base.gpu}),/Pieza no válida/);
});
test('sugiere sustituciones que resuelven sin abrir conflictos nuevos',()=>{
  const build=buildOf({...presets.base,cpu:'cpu5'});
  const issues=compatibilityIssues(build);
  const socket=issues.find(x=>x.id==='cpu-socket');
  assert.deepEqual(socket.types,['cpu','board']);
  const fixes=compatibilityFixes(build,issues,socket);
  assert.deepEqual(fixes.map(x=>[x.part.id,x.resolved]),[['cpu4',2]]);
});
test('excluye artículos agotados y ordena la compra de una sola pieza con portes',()=>{
  const all=partOffers(products.find(x=>x.id==='ssd2'));
  assert.deepEqual(all.map(x=>x.store),['c','a']);
  assert.equal(all[0].delivered,9895);
});
test('la cesta suma un envío por tienda y no presenta totales incompletos',()=>{
  const {best,single}=baskets(buildOf(presets.alto));
  assert.ok(best.total<=Math.min(...single.flatMap(x=>x.total===null?[]:[x.total])));
  assert.equal(best.total,best.subtotal+best.sellers.reduce((n,id)=>n+stores.find(s=>s.id===id).shipping,0));
  assert.equal(single.find(x=>x.store.id==='b').total,null);
  assert.equal(baskets(buildOf(presets.alto),[stores[1]]).best,null);
});
test('optimiza la cesta aunque acumular las ofertas individuales tenga más portes',()=>{
  const channels=[{id:'a',shipping:1000},{id:'b',shipping:1000}];
  const a=(a,b)=>({offers:[{store:'a',cents:a,available:true},{store:'b',cents:b,available:true}]});
  const {best}=baskets({p:a(1000,1050),q:a(1200,1150)},channels);
  assert.equal(best.total,3200);
  assert.equal(best.sellers.length,1);
});
test('encuentra el perfil equivalente y penaliza un SSD desconocido',()=>{
  const matches=prebuiltMatches(buildOf(presets.base));
  assert.equal(matches[0].id,'p1');
  assert.equal(matches[0].score,100);
  assert.ok(matches.find(x=>x.id==='p4').score<100);
  assert.deepEqual(matches.find(x=>x.id==='p4').unknown,['ssd']);
});
test('el servidor entrega el catálogo técnico pero no los datos de prueba',async t=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const base='http://127.0.0.1:'+server.address().port;
  const home=await fetch(base);
  assert.equal(home.status,200);
  const markup=await home.text();
  assert.match(markup,/Monta tu PC/);
  assert.match(markup,/Total no disponible/);
  assert.doesNotMatch(markup,/Modo demo|Tienda demo|PC Delta|id="premontados"/);
  for(const name of ['catalog','engine','build-state','lib/legacy-demo-catalog','lib/legacy-demo-engine','lib/legacy-demo-build-state']){
    const retired=await fetch(base+'/'+name+'.js');
    assert.equal(retired.status,404,name);
  }
  const common=await fetch(base+'/builder-common.js');
  assert.match(common.headers.get('content-type'),/javascript/);
  assert.match(await common.text(),/export const savedBuildLimit/);
  const catalog=await fetch(base+'/real-catalog.js');
  assert.match(catalog.headers.get('content-type'),/javascript/);
  assert.match(await catalog.text(),/export const realProducts/);
  assert.equal((await fetch(base+'/lib/price-pilot.mjs')).status,404);
  assert.equal((await fetch(base+'/scripts/price-fixtures.mjs')).status,404);
  assert.equal((await fetch(base+'/missing')).status,404);
});

test('la sugerencia prioriza la gráfica dentro del total con portes y es compatible',()=>{
  const tight=suggestBuild(30000);
  assert.equal(tight.best,null);
  assert.equal(tight.cheapest.total,69790);
  const option=suggestBuild(130000).best;
  assert.equal(option.selection.gpu,'gpu2');
  assert.equal(option.total, baskets(buildOf(option.selection)).best.total);
  assert.ok(option.total<=130000);
  assert.deepEqual(compatibility(buildOf(option.selection)),[]);
  assert.equal(suggestBuild(130000,[...products,...products,...products,...products]).limited,true);
});
