import {test} from 'node:test';
import assert from 'node:assert/strict';
import {presets} from '../public/catalog.js';
import {normalizeBudget,readState,shareUrl,remainingBudget,sortMatches} from '../public/build-state.js';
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
