import {test} from 'node:test';
import assert from 'node:assert/strict';
import {presets} from '../lib/legacy-demo-catalog.js';
import {normalizeBudget,readState,shareUrl,remainingBudget,sortMatches} from '../lib/legacy-demo-build-state.js';
test('restaura la configuración guardada y valida que cada pieza pertenece a su categoría',()=>{
  const state=readState('',{selection:{cpu:'gpu1',gpu:'gpu2',case:'desconocida'},budget:900});
  assert.deepEqual(state.selection,{...presets.base,gpu:'gpu2'});
  assert.equal(state.budget,900);
});
test('un enlace válido tiene prioridad y transporta montaje explícito y presupuesto',()=>{
  const url=new URL(shareUrl('https://ejemplo.test/?ruido=x#hash',presets.alto,1300));
  assert.equal(url.hash,'');
  assert.equal(url.searchParams.has('ruido'),false);
  assert.deepEqual(readState(url.search,{selection:presets.base,budget:300}),{selection:presets.alto,budget:1300});
});
test('un enlace incompleto no altera campos no previstos ni conserva presupuestos inválidos',()=>{
  assert.deepEqual(readState('?config=1&cpu=gpu1&budget=-50&__proto__=x'),{selection:presets.base,budget:1000});
  assert.equal(normalizeBudget(''),1000);
  assert.equal(normalizeBudget(10001),1000);
  assert.equal(remainingBudget(75100,750),-100);
  assert.equal(remainingBudget(null,750),null);
});
test('ordenar por precio no cambia el orden del listado de similitud original',()=>{
  const matches=[{id:'a',score:100,total:40},{id:'b',score:85,total:30}];
  assert.deepEqual(sortMatches(matches,'price').map(x=>x.id),['b','a']);
  assert.deepEqual(sortMatches(matches,'similarity').map(x=>x.id),['a','b']);
});

test('los montajes guardados tienen nombres únicos y un tamaño limitado',async ()=>{
  const {normalizeSavedBuilds,savedBuildLimit}=await import('../lib/legacy-demo-build-state.js');
  const selection={cpu:'cpu5',board:'gpu1'};
  const raw=[null,{name:' '},{name:'  PC   1440p ',selection,budget:1300},{name:'pc 1440p',selection,budget:600},
    ...Array.from({length:10},(_,i)=>({name:'Montaje '+i,selection,budget:0}))];
  const saved=normalizeSavedBuilds(raw);
  assert.equal(saved.length,savedBuildLimit);
  assert.equal(saved[0].name,'PC 1440p');
  assert.equal(saved[0].selection.cpu,'cpu5');
  assert.equal(saved[0].selection.board,'mb4');
  assert.equal(saved[0].budget,1300);
  assert.equal(saved[1].budget,1000);
  assert.deepEqual(normalizeSavedBuilds({name:'no es una lista'}),[]);
});

test('la importación exige formato, versión, presupuesto y componentes válidos',async ()=>{
  const {serializeBuild,parseBuildFile}=await import('../lib/legacy-demo-build-state.js');
  const encoded=serializeBuild(presets.alto,1375);
  assert.deepEqual(parseBuildFile(encoded),{selection:presets.alto,budget:1375});
  const valid=JSON.parse(encoded);
  assert.equal(parseBuildFile(JSON.stringify({...valid,version:2})),null);
  assert.equal(parseBuildFile(JSON.stringify({...valid,budget:'1375'})),null);
  assert.equal(parseBuildFile(JSON.stringify({...valid,selection:{...valid.selection,cpu:'gpu1'}})),null);
  assert.equal(parseBuildFile('no json'),null);
});
