import test from 'node:test';
import assert from 'node:assert/strict';
import { experimentalCatalog, DEFAULT_SELECTION } from '../public/builder3d/studio/catalog.js';
import { selectionToModel, layoutFor, planCables, validateCableRoutes } from '../public/builder3d/adapter.js';

test('audio frontal premium pasa bajo GPU sin colisiones en la matriz Core', () => {
  const getPart = id => experimentalCatalog.getPart(id);
  for (const cooler of experimentalCatalog.listCategory('cooler')) {
    const model = selectionToModel({...DEFAULT_SELECTION, case:'ejemplo-caja-core-glb',
      board:'ejemplo-placa-matx-glb', cooler:cooler.id}, getPart);
    const layout = layoutFor(model), plan = planCables(model, layout, {mode:'premium'});
    assert.ok(plan.routes.some(r => r.id === 'front-audio'), `${cooler.id}: ${JSON.stringify(plan.omitted)}`);
    assert.deepEqual(validateCableRoutes(model, layout, plan.routes).filter(i => i.route === 'front-audio'), []);
  }
});
