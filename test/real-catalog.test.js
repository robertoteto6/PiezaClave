import {test} from 'node:test';
import assert from 'node:assert/strict';
import {realProducts,realPresets,realStarter,realChecks,normalizeRealSelection,filterRealParts,realShoppingList} from '../public/real-catalog.js';

test('catálogo: identidades únicas, ocho categorías y fichas HTTPS sin ofertas simuladas',()=>{
  assert.equal(new Set(realProducts.map(p=>p.id)).size,realProducts.length);
  assert.equal(new Set(realProducts.map(p=>p.type)).size,8);
  for(const p of realProducts){
    assert.ok(p.reference&&p.summary);
    assert.equal(new URL(p.source).protocol,'https:');
    assert.ok(!('offers' in p)&&!('stock' in p)&&!('price' in p));
  }
});

test('ambos montajes de referencia pasan los controles; mezclar plataformas o una fuente insuficiente avisa',()=>{
  for(const preset of Object.values(realPresets))assert.deepEqual(realChecks(preset),{issues:[],count:8});
  assert.match(realChecks({...realStarter,cpu:'ryzen-5600'}).issues.join(' '),/zócalos distintos/);
  assert.match(realChecks({...realStarter,ram:'kingston-fury-16-3200'}).issues.join(' '),/generación DDR/);
  assert.match(realChecks({...realStarter,psu:'corsair-rm650e-2025'}).issues.join(' '),/recomendación de ASUS/);
  assert.deepEqual(realChecks({cpu:'asus-5070-dual-oc'}),{issues:[],count:0});
});

test('la selección recuperada no admite IDs desconocidos ni piezas de otra categoría',()=>{
  assert.deepEqual(normalizeRealSelection(null),realStarter);
  assert.deepEqual(normalizeRealSelection({cpu:'asus-5060-dual-oc',gpu:'gpu1',ssd:'samsung-990-pro-2tb',bad:'x'}),
    {...realStarter,ssd:'samsung-990-pro-2tb'});
});
test('la lista de compra conserva referencias, fuentes y advertencias, no inventa precios',()=>{
  const text=realShoppingList({...realStarter,psu:'corsair-rm650e-2025'});
  assert.match(text,/DUAL-RTX5070-O12G/);
  assert.match(text,/https:\/\/www\.asus\.com\//);
  assert.match(text,/recomendación de ASUS/);
  assert.doesNotMatch(text,/€/);
});
test('la búsqueda no distingue mayúsculas y encuentra referencias exactas y palabras en distinto orden',()=>{
  assert.deepEqual(filterRealParts('5070 ASUS','gpu').map(p=>p.id),['asus-5070-dual-oc']);
  assert.deepEqual(filterRealParts('MZ-V9P2T0BW','ssd').map(p=>p.id),['samsung-990-pro-2tb']);
  assert.deepEqual(filterRealParts('RTX','cpu'),[]);
});
