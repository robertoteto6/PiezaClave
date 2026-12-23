import {test} from 'node:test';
import assert from 'node:assert/strict';
import {realById,realChecks,loadFullCatalog} from '../public/real-catalog-core.js?v=3.49';
import {conflictFixes} from '../public/conflict-fix.js?v=3.49';
import {fixedBuilds} from './fixtures/fixed-builds.js';

await loadFullCatalog({withImages:false});
const now=Date.parse('2026-12-22T12:00:00Z');
const offer=(id,priceCents)=>{
  const {brand,reference}=realById.get(id);
  return {productId:id,brand,reference,zone:'ES-PENINSULA',currency:'EUR',vatIncluded:true,stock:'in-stock',condition:'new',
    merchantId:'test',merchant:'Tienda de prueba',seller:'Tienda de prueba',url:'https://test.example/'+id,priceCents,shippingCents:0,
    observedAt:'2026-12-22T11:00:00.000Z',expiresAt:'2026-12-23T11:00:00.000Z'};
};
const am4=fixedBuilds.am4;
// Un procesador AM5 en el ejemplo AM4: hacen falta placa y memoria, o volver atrás.
const broken={...am4,cpu:'ryzen-7800x3d'};
const rows=[offer('msi-pro-b850m-p-wifi',17000),offer('kingston-fury-32-6000-cl30',30000),
  ...Object.values(broken).filter(id=>realById.has(id)).map(id=>offer(id,10000))];
const slotsOf=fixes=>fixes.map(({slots})=>slots.join('+'));

test('cambia todas las piezas que hagan falta y deja el PC sin conflictos',()=>{
  assert.ok(realChecks(broken).issues.length);
  const fixes=conflictFixes(broken,{rows,now,keep:'cpu'});
  assert.deepEqual(slotsOf(fixes),['board+ram']);
  assert.deepEqual(realChecks(fixes[0].next).issues,[]);
  assert.equal(fixes[0].next.cpu,'ryzen-7800x3d');
  assert.equal(fixes[0].delta,27000);
});

test('ofrece volver a la pieza de antes y conserva primero la recién elegida',()=>{
  const fixes=conflictFixes(broken,{rows,now,keep:'cpu',before:am4});
  assert.deepEqual(slotsOf(fixes),['board+ram','cpu']);
  assert.equal(fixes[1].next,am4);
});

test('no toca lo ya comprado ni propone nada si no hay ofertas',()=>{
  assert.deepEqual(conflictFixes(broken,{rows,now,keep:'cpu',fixed:['board']}),[]);
  assert.deepEqual(conflictFixes(broken,{rows:[],now,keep:'cpu'}),[]);
  assert.deepEqual(conflictFixes(am4,{rows,now}),[]);
});
