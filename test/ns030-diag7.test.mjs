// NS030 diag7 (sprint fases 3-5): regresiones de cableado.
// - Compacta procedural + AIO240 frontal: ambos tubos planificados
//   (antes hose omitido por ram-1 en 6/198 combinaciones).
// - Entrada superior no trasera: sin bend <30 en el racor del
//   radiador (antes 13-15 mm en caja genérica + AIO240).
// - aio-fans superior sin horquilla: bend >= minBend en genérica.
// Sin relajar validadores: se usa planCables/validateCableRoutes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { experimentalCatalog, DEFAULT_SELECTION }
  from '../public/builder3d/studio/catalog.js';
import { selectionToModel, layoutFor, planCables, validateCableRoutes }
  from '../public/builder3d/adapter.js';

const getPart = id => experimentalCatalog.getPart(id);
const planFor = sel => {
  const model = selectionToModel(sel, getPart);
  const layout = layoutFor(model);
  return { model, layout, plan: planCables(model, layout, { mode: 'premium' }) };
};

test('diag7 compacta + AIO240 frontal monta ambos tubos', () => {
  const { plan } = planFor({
    cpu: 'ejemplo-cpu-am5-glb', gpu: 'ejemplo-gpu-249-glb',
    board: 'ejemplo-placa-itx-glb', ram: 'ejemplo-ram-2-glb',
    ssd: 'ejemplo-ssd-2280-glb', psu: 'ejemplo-fuente-sfx-glb',
    case: 'ejemplo-caja-compacta', cooler: 'ejemplo-aio240',
    fans: 'ventiladores-auto' });
  assert.ok(!plan.omitted.some(o => o.id === 'hose'),
    `hose omitido: ${JSON.stringify(plan.omitted)}`);
  assert.deepEqual(plan.routes.filter(r => r.id.startsWith('hose-'))
    .map(r => r.id), ['hose-0', 'hose-1']);
});

test('diag7 genérica + AIO240 superior sin bend en racor ni aio-fans', () => {
  const { model, layout, plan } = planFor({
    ...DEFAULT_SELECTION, case: 'ejemplo-caja', cooler: 'ejemplo-aio240' });
  assert.deepEqual(plan.omitted, []);
  const bend = validateCableRoutes(model, layout, plan.routes)
    .filter(i => i.kind === 'bend');
  assert.deepEqual(bend, []);
});
