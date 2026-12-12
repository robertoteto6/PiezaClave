import {test} from 'node:test';
import assert from 'node:assert/strict';
import {groupRealFamilies,realProducts} from '../public/real-catalog.js';

test('agrupar conserva cada referencia y su categoría',()=>{
  const families=groupRealFamilies(realProducts);
  const variants=families.flatMap(f=>f.variants);
  assert.equal(variants.length,realProducts.length);
  assert.deepEqual(new Set(variants),new Set(realProducts));
  for(const f of families)assert.ok(f.variants.every(p=>p.type===f.type));
});

test('la familia reúne ensambladores sin mezclar Ti, SUPER o XT',()=>{
  const parts=['RTX 5070 Ti','RTX 5070','RX 7900 XT','RTX 5070','RX 7900 XTX','RTX 4070 Ti SUPER','RTX 4070 Ti']
    .map((model,index)=>({model,brand:String(index),type:'gpu'}));
  const groups=groupRealFamilies(parts);
  assert.equal(groups.length,6);
  assert.deepEqual(groups[1].variants,[parts[1],parts[3]]);
  assert.equal(groupRealFamilies(parts.slice(0,2))[1].variants.length,1);
});
