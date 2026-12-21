import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSelectorProduct } from '../public/builder3d/studio/catalog-selector.js';
import { centralProductToPart, createOverlayCatalog } from '../public/builder3d/studio/catalog-representation.js';
import { experimentalCatalog, DEFAULT_SELECTION } from '../public/builder3d/studio/catalog.js';
import { selectionToModel, layoutFor, planCables, cableCandidates, cableConflict, cableObstacles,
  cablePathsTouch, validateCableRoutes } from '../public/builder3d/adapter.js';

test('detección entre cables cubre cruces entre muestras y separación real', () => {
  const a={id:'a',radiusMm:1,pointsMm:[[-10,0,0],[10,0,0]]};
  const b={id:'b',radiusMm:1,pointsMm:[[0,-10,0],[0,10,0]]};
  assert.equal(cablePathsTouch(a,b),true);
  assert.equal(cablePathsTouch(a,{...b,pointsMm:[[0,-10,3],[0,10,3]]}),false);
});

function assertUnsafeFallbackWarned(model, layout, mode) {
  const candidates = cableCandidates(model, layout, mode, {epsCentered:true});
  const eps = candidates.find(r=>r.id==='eps'), atx = candidates.find(r=>r.id==='atx24-0');
  assert.ok(eps && atx);
  assert.equal(cableConflict(eps,cableObstacles(model,layout),eps.connectors),null);
  const plan=planCables(model,layout,{mode});
  assert.ok(!plan.routes.some(r=>r.id==='eps'));
  assert.ok(plan.omitted.some(r=>r.id==='eps' && r.reason.startsWith('cable:')),JSON.stringify(plan.omitted));
  assert.match(plan.omitted.find(r=>r.id==='eps').detail,/cruza otro cable/i);
}

// ABS-032: las fichas centrales se transforman como en el selector.
test('EPS ABS-032 pasa por la ranura sin cruzar el ATX ni otros cables', async () => {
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
    const centered = cableCandidates(model, layout, mode, { epsCentered: true }).find(r => r.id === 'eps');
    const plan = planCables(model, layout, { mode });
    const eps = plan.routes.find(r => r.id === 'eps');
    const atx = plan.routes.find(r => r.id === 'atx24-0');
    assert.ok(cablePathsTouch(centered, atx), mode);
    assert.ok(eps && !plan.omitted.some(r => r.id === 'eps'), mode);
    assert.deepEqual(eps.connectors, centered.connectors, mode);
    assert.equal(cableConflict(eps, cableObstacles(model, layout), eps.connectors), null, mode);
    assert.deepEqual(validateCableRoutes(model, layout, [eps]), [], mode);
    for (const other of plan.routes.filter(r => r !== eps))
      assert.ok(!cablePathsTouch(eps, other), `${mode}: EPS cruza ${other.id}`);
  }
});

test('EPS en compacta con AIO240 avisa si la alternativa centrada cruza cables', () => {
  const getPart = id => experimentalCatalog.getPart(id);
  for (const cooler of ['ejemplo-aio240', 'ejemplo-aio240-glb', 'ejemplo-aio240-pro-glb']) {
    const selection = {...DEFAULT_SELECTION, case:'ejemplo-caja-compacta',
      board:'ejemplo-placa-matx-glb', gpu:'ejemplo-gpu-249-glb', cooler};
    const model = selectionToModel(selection, getPart);
    const layout = layoutFor(model);
    for (const mode of ['standard','premium']) {
      assertUnsafeFallbackWarned(model,layout,mode);
    }
  }
});
