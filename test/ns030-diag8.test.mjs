// NS030 maratón diag8: los 16 defectos reales de ruta de diag7
// (front-audio:ram-1, aio-control-usb:board-vrm-top,
// front-usb3/front-audio:radiator) quedan resueltos sin relajar
// colisiones; la auditoría 198 baja 304 -> 288 omitidos, todos
// incompatibilidades dimensionales declaradas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { experimentalCatalog, DEFAULT_SELECTION } from '../public/builder3d/studio/catalog.js';
import { selectionToModel, layoutFor, planCables } from '../public/builder3d/adapter.js';
const getPart = id => experimentalCatalog.getPart(id);
const realOmitted = (sel, mode = 'premium') => {
  const model = selectionToModel(sel, getPart);
  return planCables(model, layoutFor(model), { mode }).omitted
    .filter(o => !o.reason.startsWith('dimension'));
};
test('compacta premium: front-audio y aio-control-usb presentes', () => {
  const sel = { cpu:'ejemplo-cpu-am5-glb', gpu:'ejemplo-gpu-249-glb',
    board:'ejemplo-placa-itx-glb', ram:'ejemplo-ram-2-glb',
    ssd:'ejemplo-ssd-2280-glb', psu:'ejemplo-fuente-sfx-glb',
    case:'ejemplo-caja-compacta', cooler:'ejemplo-aio240', fans:'ventiladores-auto' };
  assert.deepEqual(realOmitted(sel), []);
});
test('genérica + AIO280 premium: frontal sin omisión por radiador', () => {
  const sel = { ...DEFAULT_SELECTION, case:'ejemplo-caja', cooler:'ejemplo-aio280' };
  assert.deepEqual(realOmitted(sel), []);
});
