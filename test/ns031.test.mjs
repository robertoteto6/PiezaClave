import test from 'node:test'; import assert from 'node:assert';
import { visualIdentityFor } from '../public/builder3d/visual-identity.js';
import { readFileSync } from 'node:fs';
test('AERO identidad',()=>{const i=visualIdentityFor({brand:'Gigabyte',model:'RTX 5070 AERO OC 12G',reference:'GV-N5070AERO OC-12GD'});
 assert.equal(i.id,'gigabyte-aero-white');assert.equal(i.fans,3);
 assert.deepEqual(i.documentedDims,{lengthMm:324,heightMm:130,thicknessMm:56});
 assert.match(i.note,/ilustrativa/);});
test('genericas extensibles',()=>{assert.equal(visualIdentityFor({colorName:'white'}).id,'gpu-white-generic');
 assert.equal(visualIdentityFor({}).id,'gpu-black-generic');});
test('sin recuadro naranja, esquinas y toggle',()=>{const v=readFileSync(new URL('../public/builder3d/viewer.js',import.meta.url),'utf8');
 assert.ok(!v.includes('0xff7a1a'));assert.match(v,/LineSegments/);assert.match(v,/setHighlight/);});
test('CSS etiquetas no partidas',()=>{const c=readFileSync(new URL('../public/builder3d/studio/studio.css',import.meta.url),'utf8');
 assert.match(c,/minmax\(96px,auto\) minmax\(0,1fr\)/);assert.match(c,/dt\{[^}]*white-space:nowrap/);});
// Integración ficha comercial real (fixture sanitizada del ZIP, estructura
// exacta) -> adapter -> visualIdentity -> parámetros de geometría.
// Declaración: sin chunks centrales, este fixture NO sustituye una prueba
// real en preview con el catálogo central cargado.
import { partToParams } from '../public/builder3d/adapter.js';
const AERO_FIXTURE = { category:'gpu', id:'gigabyte-5070-aero-oc', type:'gpu',
  brand:'Gigabyte', model:'GeForce RTX 5070 AERO OC 12G',
  reference:'GV-N5070AERO OC-12GD',
  source:'https://www.gigabyte.com/Graphics-Card/GV-N5070AERO-OC-12GD/sp',
  spec:{ length:295, psuMin:750, connector:'16-pin', height:120,
    thickness:50, tdpW:250, boostMhz:2625 },
  summary:'12 GB GDDR7 · 295 mm · 1 × 16 pines · Gigabyte recomienda 750 W',
  year:2025, ean:'4719331355852' };
test('integración AERO ficha real -> adapter -> identidad -> geometría',()=>{
  const p = partToParams(AERO_FIXTURE);
  assert.equal(p.visualIdentity.id,'gigabyte-aero-white');
  assert.equal(p.colorName,'white');
  assert.equal(p.fansDocumented,3); assert.equal(p.fansIllustrative,3);
  assert.ok(p.traits.includes('rgb'));
  assert.equal(p.connector,'16-pin');
  assert.deepEqual(p.powerConnectors.map(c=>c.kind),['16-pin']);
  // Geometría con cotas de catálogo (295×120×50), sin sobrescribir.
  assert.deepEqual(p.dims,{lengthMm:295,heightMm:120,thicknessMm:50});
  // Conflicto con oficial 324×130×56 registrado explícitamente, no silencioso.
  assert.equal(p.dimensionConflicts.length,3);
  assert.deepEqual(p.dimensionConflicts.map(c=>[c.field,c.catalogMm,c.officialMm]),
    [['lengthMm',295,324],['heightMm',120,130],['thicknessMm',50,56]]);
  assert.ok(p.generic.some(g=>/conflicto dimensional/.test(g)));
  assert.ok(p.visualIdentity.palette.shroud);
});
test('placa base Socket/Memoria/Formato en params',()=>{
  const b = partToParams({type:'board',id:'b1',brand:'X',model:'B650',
    spec:{form:'ATX',socket:'AM5',memory:'DDR5',dimmSlots:4}});
  assert.equal(b.socket,'AM5'); assert.equal(b.memory,'DDR5'); assert.equal(b.form,'ATX');
});
