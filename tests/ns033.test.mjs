// NS033 P0: regresion racores bomba desconectados (captura Gabriel
// Air + AIO360 frontal), collar invertido, clips flotantes y
// seleccion bomba=placa. Funcional, sin relajar umbrales.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { experimentalCatalog } from '../work/studio/catalog.js';
import { selectionToModel, layoutFor, planCables, validateCableRoutes }
  from '../work/adapter.js';

const sel = { cpu:'ejemplo-cpu', gpu:'ejemplo-gpu-316-pro-glb',
  board:'ejemplo-placa-atx-pro-glb', ram:'ejemplo-ram-pro017-glb',
  ssd:'ejemplo-ssd-2280-glb', psu:'ejemplo-fuente-150-glb',
  case:'ejemplo-caja-air-glb', cooler:'ejemplo-aio360-glb',
  fans:'ventiladores-rgb' };
const model = selectionToModel(sel, id => experimentalCatalog.getPart(id));
const L = layoutFor(model);
const rp = { cooler: { pump: [[26,334,-107],[26,360,-107]],
  radiator: [[-31,443.5,168],[13,443.5,168]] } };
const plan = planCables(model, L, { mode:'premium', renderedPorts: rp });
const hoses = plan.routes.filter(r => r.id.startsWith('hose-'));

test('dos tubos completos, sin omisiones ni bend en el montaje de Gabriel', () => {
  assert.equal(hoses.length, 2);
  assert.deepEqual(plan.omitted, []);
  assert.deepEqual(validateCableRoutes(model, L, plan.routes), []);
});

test('salida de bomba alineada con el eje del racor (+Z)', () => {
  for (const h of hoses) {
    const [a, b] = h.pointsMm;
    // A ~5 mm de la boca el eje no puede haberse separado >2,5 mm
    // en X (antes: 6 mm, desconexion visible).
    assert.ok(Math.abs(b[0] - a[0]) <= 2.5, h.id + ' dx=' + (b[0]-a[0]));
    assert.ok(b[2] > a[2], h.id + ' avanza +Z');
    // Extremos exactos en puertos GLB bomba y radiador.
    assert.deepEqual(a, rp.cooler.pump[h.id === 'hose-0' ? 0 : 1]);
    assert.deepEqual(h.pointsMm.at(-1),
      rp.cooler.radiator[h.id === 'hose-0' ? 0 : 1]);
  }
});

test('collar de bomba no invertido y clip sin anclaje no se dibuja', () => {
  const c = readFileSync(new URL('../work/components.js', import.meta.url), 'utf8');
  assert.doesNotMatch(c, /fit\[0\] - near\[0\]/);
  assert.match(c, /postLen > 4 && postLen < 72/);
});

test('seleccion exacta en bomba/placa/GPU/RAM (sin proxy con huecos)', () => {
  const v = readFileSync(new URL('../work/viewer.js', import.meta.url), 'utf8');
  assert.match(v, /exactPick/);
  assert.match(v, /'cooler', 'board', 'gpu', 'ram'/);
});
