import {test} from 'node:test';
import assert from 'node:assert/strict';
import {realProducts,filterRealParts,suggestSearch} from '../public/real-catalog.js';

test('la búsqueda por tipo combina acentos, marcas y unidades con los filtros',()=>{
  for(const [query,type,id] of [
    ['placa base AM5','board','msi-pro-b650m-a-wifi'],
    ['tarjeta gráfica NVIDIA 5060','gpu','asus-5060-dual-oc'],
    ['fuente de 750W','psu','corsair-rm750e-2025'],
    ['SSD NVMe 1TB','ssd','samsung-990-pro-1tb']
  ]){
    const hits=filterRealParts(query);
    assert.ok(hits.some(p=>p.id===id),query);
    assert.ok(hits.every(p=>p.type===type));
    assert.deepEqual(filterRealParts(query,'cpu'),[]);
  }
  assert.deepEqual(filterRealParts('gráfica 5060','gpu',{brand:'ASUS'}),filterRealParts('grafica 5060','gpu',{brand:'ASUS'}));
});
test('la capacidad de la RAM es la del kit completo y no la de un módulo',()=>{
  const hits=filterRealParts('ram 32GB DDR5');
  assert.ok(hits.some(p=>p.id==='kingston-fury-32-6000'));
  assert.ok(hits.every(p=>p.type==='ram'&&(!p.spec.capacityGb||p.spec.capacityGb===32)));
  assert.deepEqual(filterRealParts('ram 32 GB DDR5'),hits);
});
test('las correcciones son opcionales, respetan cifras y la búsqueda admite EAN',()=>{
  const part=realProducts.find(p=>p.ean);
  assert.equal(filterRealParts(part.ean)[0].ean,part.ean);
  assert.equal(suggestSearch('ryzne 7600'),'ryzen 7600');
  assert.equal(suggestSearch('grafcia 5060'),'grafica 5060');
  assert.equal(suggestSearch('ryzne7600'),'');
  assert.equal(suggestSearch('Ryzen 7609'),'');
});
