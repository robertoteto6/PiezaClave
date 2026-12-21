import test from 'node:test'; import assert from 'node:assert';
import { readFileSync } from 'node:fs';
test('NS032 build id y contraste', () => {
  const v = readFileSync(new URL('../public/builder3d/viewer.js', import.meta.url), 'utf8');
  assert.match(v, /ns032-assembly-realism/);
  assert.match(v, /environmentIntensity = \.62/);
});
test('NS032 AERO seleccionable en ejemplos, ilustrativa', () => {
  const c = readFileSync(new URL('../public/builder3d/studio/catalog.js', import.meta.url), 'utf8');
  assert.match(c, /ejemplo-gpu-aero-5070/);
  assert.match(c, /GV-N5070AERO OC-12GD/);
  assert.match(c, /representación ilustrativa/);
});

import { experimentalCatalog } from '../public/builder3d/studio/catalog.js';
import { selectionToModel, layoutFor, planCables, validateCableRoutes } from '../public/builder3d/adapter.js';
const SEL={cpu:'ejemplo-cpu',gpu:'ejemplo-gpu-aero-5070',board:'ejemplo-placa-atx-glb',ram:'ejemplo-ram-4-glb',ssd:'ejemplo-ssd-2280-glb',psu:'ejemplo-fuente-150-glb',case:'ejemplo-caja-glb',cooler:'ejemplo-aio240-glb',fans:'ventiladores-auto'};
test('NS032 ck2: 23 recorridos clasificados por carril, sin omisiones', () => {
  const m=selectionToModel(SEL,id=>experimentalCatalog.getPart(id));
  const L=layoutFor(m); const plan=planCables(m,L,{mode:'premium'});
  assert.equal(plan.routes.length,23); assert.deepEqual(plan.omitted,[]);
  assert.deepEqual(validateCableRoutes(m,L,plan.routes),[]);
  const lanes={}; for(const r of plan.routes) lanes[r.lane]=(lanes[r.lane]??0)+1;
  assert.deepEqual(lanes,{'alimentacion-visible':8,'senal-bandeja':10,'local':3,'circuito-aio':2});
});
test('NS032 ck2: sección render por hebra, spec/validadores intactos', () => {
  const m=selectionToModel(SEL,id=>experimentalCatalog.getPart(id));
  const plan=planCables(m,layoutFor(m),{mode:'premium'});
  const fp=plan.routes.find(r=>r.id==='front-panel-0');
  assert.deepEqual(fp.sectionMm,[10,3]); assert.deepEqual(fp.renderSectionMm,[2.5,3]);
  assert.equal(fp.minBendMm,10);
  const pwm=plan.routes.find(r=>r.id==='fan-front-0');
  assert.deepEqual(pwm.renderSectionMm,[6,2.2]);
});
test('NS032 ck2: AERO conflicto dimensional explícito con fuente oficial', () => {
  const m=selectionToModel(SEL,id=>experimentalCatalog.getPart(id));
  assert.equal(m.parts.gpu.visualIdentity.documentedSource,
    'https://www.gigabyte.com/Graphics-Card/GV-N5070AERO-OC-12GD/sp');
  assert.equal(m.parts.gpu.dimensionConflicts.length,3);
  assert.match(m.parts.gpu.visualIdentity.dimensionCorrection,/Roberto/);
});
test('NS032 ck2: tubos AIO independientes con racores en ambos extremos', () => {
  const m=selectionToModel(SEL,id=>experimentalCatalog.getPart(id));
  const plan=planCables(m,layoutFor(m),{mode:'premium'});
  const hoses=plan.routes.filter(r=>r.id.startsWith('hose-'));
  assert.equal(hoses.length,2);
  for(const h of hoses){ assert.equal(h.fittings.length,2);
    assert.ok(Math.hypot(...h.pointsMm[0].map((v,k)=>v-h.fittings[0][k]))<1);
    assert.ok(Math.hypot(...h.pointsMm.at(-1).map((v,k)=>v-h.fittings[1][k]))<1); }
});
test('NS032 ck4: placeholder GLB seleccionado no genera helper ±Inf/NaN', () => {
  // Causa raíz ck4: en WebGL software la pieza con GLB registrado es un
  // placeholder vacío hasta que llega el GLB; si viene seleccionada
  // (?build= view.selected), partBounds devolvía la caja vacía
  // (+Inf/-Inf) y las esquinas de selección nacían con posiciones
  // ±Inf -> computeBoundingSphere NaN en el primer render. La caja
  // vacía no se dibuja; al llegar GLB (o fallback procedural) select()
  // se repite y las esquinas aparecen sobre la geometría real.
  const v = readFileSync(new URL('../public/builder3d/viewer.js', import.meta.url), 'utf8');
  const list = v.slice(v.indexOf('function partBoundsList'),
    v.indexOf('function focusPart'));
  assert.match(list, /filter\(b => !b\.isEmpty\(\)\)/);
  // Fallback procedural tras fallo GLB: misma re-selección que la rama GLB,
  // si no selectedObj/helper quedan apuntando al placeholder vacío.
  assert.match(v, /pc\.remove\(next\); refreshDynamics\(\); layoutParts\(performance\.now\(\)\);\s+if \(selectedType === type\) select\(type, \{ notify: false \}\);/);
});
