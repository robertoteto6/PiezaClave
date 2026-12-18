// NS030 consolidación: regresiones de omisiones detectadas en la
// auditoría integral 9 cajas x 11 refrigeraciones x 2 modos.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { experimentalCatalog, DEFAULT_SELECTION, STUDIO_TEMPLATES }
  from '../public/builder3d/studio/catalog.js';
import { selectionToModel, layoutFor, planCables, validateCableRoutes }
  from '../public/builder3d/adapter.js';

const getPart = id => experimentalCatalog.getPart(id);
const plan = (sel, mode) => {
  const model = selectionToModel(sel, getPart);
  const layout = layoutFor(model);
  return { model, layout, plan: planCables(model, layout, { mode }) };
};

test('NS030: plantilla premium sin cables omitidos (gpu-power y fan-rear)', () => {
  for (const mode of ['standard', 'premium']) {
    const { plan: p } = plan(STUDIO_TEMPLATES.premium.selection, mode);
    assert.deepEqual(p.omitted, [], mode);
    assert.equal(p.routes.filter(r => r.id.startsWith('hose-')).length, 2, mode);
    assert.equal(p.routes.filter(r => r.id.startsWith('gpu-power')).length, 4, mode);
    assert.ok(p.routes.some(r => r.id === 'fan-rear'), mode);
  }
});

test('NS030: caja genérica con bahía 3,5" no omite el mazo GPU', () => {
  for (const cooler of ['ejemplo-torre', 'ejemplo-aio240', 'ejemplo-aio360']) {
    const sel = { ...DEFAULT_SELECTION, case: 'ejemplo-caja', cooler };
    for (const mode of ['standard', 'premium']) {
      const { plan: p } = plan(sel, mode);
      assert.ok(!p.omitted.some(o => o.id.startsWith('gpu-power')),
        `${cooler} ${mode}: ${JSON.stringify(p.omitted)}`);
      if (cooler.includes('aio'))
        assert.equal(p.routes.filter(r => r.id.startsWith('hose-')).length, 2,
          `${cooler} ${mode} tubos`);
    }
  }
});

test('NS030: ninguna plantilla omite cables en ningún modo', () => {
  for (const [name, t] of Object.entries(STUDIO_TEMPLATES)) {
    if (!t.selection) continue;
    for (const mode of ['standard', 'premium']) {
      const { plan: p } = plan(t.selection, mode);
      assert.deepEqual(p.omitted, [], `${name} ${mode}`);
    }
  }
});

test('NS030: AIO con banco documentado siempre monta dos tubos', () => {
  // Bancos reales del catálogo de ejemplo: si validateBuildDimensions
  // no declara radiator-mount, los dos tubos deben existir.
  const cases = ['ejemplo-caja', 'ejemplo-caja-glb', 'ejemplo-caja-air-glb',
    'ejemplo-caja-vista-glb', 'ejemplo-caja-max-glb', 'ejemplo-caja-line-glb'];
  for (const caseId of cases)
    for (const cooler of ['ejemplo-aio240-glb', 'ejemplo-aio360-glb', 'ejemplo-aio280']) {
      const sel = { ...DEFAULT_SELECTION, case: caseId, cooler };
      const { plan: p } = plan(sel, 'premium');
      const noBench = p.omitted.some(o => o.reason === 'dimension:radiator-mount');
      if (!noBench)
        assert.equal(p.routes.filter(r => r.id.startsWith('hose-')).length, 2,
          `${caseId}/${cooler}: ${JSON.stringify(p.omitted)}`);
    }
});
