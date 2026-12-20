import test from 'node:test';
import assert from 'node:assert/strict';
import { experimentalCatalog, DEFAULT_SELECTION } from '../public/builder3d/studio/catalog.js';
import { selectionToModel, layoutFor, planCables, validateCableRoutes } from '../public/builder3d/adapter.js';

test('Vista GPU330 conserva alimentación sin atravesar el cuerpo de la gráfica', () => {
  const selection={...DEFAULT_SELECTION,case:'ejemplo-caja-vista-glb',gpu:'ejemplo-gpu-330-glb',
    cooler:'ejemplo-aio360-glb',board:'ejemplo-placa-atx-glb',ram:'ejemplo-ram-4-glb',
    psu:'ejemplo-fuente-150-glb'};
  const model=selectionToModel(selection,id=>experimentalCatalog.getPart(id));
  const layout=layoutFor(model);
  for(const mode of ['standard','premium']) {
    const plan=planCables(model,layout,{mode});
    const power=plan.routes.filter(r=>r.id.startsWith('gpu-power-'));
    assert.ok(power.length >= 2, JSON.stringify(plan.omitted));
    assert.ok(!plan.omitted.some(r=>r.id.startsWith('gpu-power')), JSON.stringify(plan.omitted));
    assert.deepEqual(validateCableRoutes(model,layout,plan.routes).filter(i=>i.route.startsWith('gpu-power')),[]);
  }
});
