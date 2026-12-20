import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSelectorProduct } from '../public/builder3d/studio/catalog-selector.js';
import { centralProductToPart, createOverlayCatalog } from '../public/builder3d/studio/catalog-representation.js';
import { experimentalCatalog, DEFAULT_SELECTION } from '../public/builder3d/studio/catalog.js';
import { selectionToModel, layoutFor, planCables, validateCableRoutes } from '../public/builder3d/adapter.js';

// ABS-032: las fichas centrales se transforman como en el selector.
test('EPS del montaje ABS-032 atraviesa la ranura sin colisiones ni curvaturas inválidas', async () => {
  const ids = {cpu:'ryzen-9800x3d', gpu:'gigabyte-5070-aero-oc',
    board:'gigabyte-b850-aorus-elite-wifi7-r1x', ram:'corsair-vengeance-rgb-32-6000-cl30',
    ssd:'samsung-990-pro-2tb-heatsink', psu:'corsair-rm850e-2025',
    case:'corsair-4000d-airflow-black', cooler:'arctic-liquid-freezer-iii-360-black'};
  const catalog = createOverlayCatalog(experimentalCatalog);
  for (const [type,id] of Object.entries(ids)) {
    const raw = (await import(`../public/real-${type}-data.js`)).default.find(p => p.id === id);
    assert.ok(raw, id);
    const part = centralProductToPart(normalizeSelectorProduct(raw));
    assert.ok(part, id);
    catalog.register(part);
  }
  const model = selectionToModel({...DEFAULT_SELECTION,...ids}, id => catalog.getPart(id));
  const layout = layoutFor(model);
  for (const mode of ['standard','premium']) {
    const plan = planCables(model, layout, {mode});
    assert.ok(!plan.omitted.some(r => r.id === 'eps'), JSON.stringify(plan.omitted));
    const eps = plan.routes.find(r => r.id === 'eps');
    assert.ok(eps, mode);
    assert.ok(eps.pointsMm.some(p => p[1] < layout.shroudTopMm));
    assert.ok(eps.pointsMm.some(p => p[1] > layout.shroudTopMm));
    assert.deepEqual(validateCableRoutes(model, layout, plan.routes).filter(i => i.route === 'eps'), []);
  }
});

test('EPS cruza la ranura en compacta con tres AIO240 y dos modos', () => {
  const getPart = id => experimentalCatalog.getPart(id);
  for (const cooler of ['ejemplo-aio240', 'ejemplo-aio240-glb', 'ejemplo-aio240-pro-glb']) {
    const selection = {...DEFAULT_SELECTION, case:'ejemplo-caja-compacta',
      board:'ejemplo-placa-matx-glb', gpu:'ejemplo-gpu-249-glb', cooler};
    const model = selectionToModel(selection, getPart);
    const layout = layoutFor(model);
    for (const mode of ['standard','premium']) {
      const plan = planCables(model, layout, {mode});
      assert.ok(plan.routes.some(r => r.id === 'eps'), `${cooler}/${mode}: ${JSON.stringify(plan.omitted)}`);
      assert.deepEqual(validateCableRoutes(model, layout, plan.routes).filter(i => i.route === 'eps'), []);
    }
  }
});
