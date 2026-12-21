import test from 'node:test';
import assert from 'node:assert/strict';
import { experimentalCatalog, DEFAULT_SELECTION } from '../public/builder3d/studio/catalog.js';
import { selectionToModel, layoutFor, planCables, cableCandidates, cablePathsTouch,
  cableConflict, cableObstacles, validateCableRoutes } from '../public/builder3d/adapter.js';

// La variante aceptada antes atravesaba el mazo ATX; evidencia y
// rectificación documentadas en ABS033-VISTA-GPU.md.
test('Vista GPU330 separa ambos mazos de alimentación del ATX y del EPS', () => {
  const selection={...DEFAULT_SELECTION,case:'ejemplo-caja-vista-glb',gpu:'ejemplo-gpu-330-glb',
    cooler:'ejemplo-aio360-glb',board:'ejemplo-placa-atx-glb',ram:'ejemplo-ram-4-glb',
    psu:'ejemplo-fuente-150-glb'};
  const model=selectionToModel(selection,id=>experimentalCatalog.getPart(id));
  const layout=layoutFor(model);
  for(const mode of ['standard','premium']) {
    const plan=planCables(model,layout,{mode}), routes=cableCandidates(model,layout,mode);
    const gpu=routes.find(r=>r.id==='gpu-power-0-0'),atx=routes.find(r=>r.id==='atx24-0');
    assert.ok(gpu && atx);
    let distance=Infinity;
    for(const a of gpu.pointsMm) for(const b of atx.pointsMm)
      distance=Math.min(distance,Math.hypot(...a.map((v,k)=>v-b[k])));
    assert.ok(distance < gpu.radiusMm + atx.radiusMm,`intersección observada: ${distance}`);
    assert.ok(!plan.omitted.some(r=>r.id.startsWith('gpu-power')),JSON.stringify(plan.omitted));
    const routed = plan.routes.filter(r => r.id.startsWith('gpu-power-'));
    assert.equal(routed.length, 4, mode);
    const solids = cableObstacles(model, layout);
    assert.deepEqual(validateCableRoutes(model, layout, routed), [], mode);
    const psuTerminals = [plan.routes.find(r => r.id === 'eps').connectors[0]];
    for (const route of routed) {
      const bundle = route.id.slice(0, -1);
      const connectors = routed.filter(r => r.id.startsWith(bundle)).flatMap(r => r.connectors);
      assert.equal(cableConflict(route, solids, connectors), null, route.id);
      const direct = routes.find(r => r.id === route.id);
      assert.deepEqual(route.pointsMm.at(-1), direct.pointsMm.at(-1), route.id);
      for (const other of plan.routes.filter(r => !r.id.startsWith(bundle)))
        assert.ok(!cablePathsTouch(route, other), `${mode}: ${route.id} cruza ${other.id}`);
      if (route.connectors.length) psuTerminals.push(route.connectors[0]);
    }
    for (const [i, terminal] of psuTerminals.entries())
      for (const other of psuTerminals.slice(i + 1))
        assert.ok(Math.abs(terminal.posMm[0] - other.posMm[0]) >
          (terminal.sizeMm[0] + other.sizeMm[0]) / 2, mode);
  }
});
