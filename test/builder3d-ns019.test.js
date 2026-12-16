// NS019 · Regresiones de la auditoría visual NS018: omisiones premium
// Air/Vista/Max, radiador sin banco Core/Line, RAM RGB off, malla Nano,
// trasera, oclusión y UI sin duplicar. Sin relajar validadores.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cablePlan, layoutFor, partToParams, validateCableRoutes,
  aioRadiatorPlacement, fanPlacements, hosePortsFor } from '../public/builder3d/adapter.js';
import { experimentalCatalog } from '../public/builder3d/studio/catalog.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const AUDIT = {
  air: { board: 'ejemplo-placa-atx-glb', gpu: 'ejemplo-gpu-330-glb', ram: 'ejemplo-ram-4-glb', psu: 'ejemplo-fuente-150-glb', cooler: 'ejemplo-aio360-glb' },
  vista: { board: 'ejemplo-placa-atx-glb', gpu: 'ejemplo-gpu-330-glb', ram: 'ejemplo-ram-4-glb', psu: 'ejemplo-fuente-150-glb', cooler: 'ejemplo-aio360-glb' },
  max: { board: 'ejemplo-placa-atx-glb', gpu: 'ejemplo-gpu-330-glb', ram: 'ejemplo-ram-4-glb', psu: 'ejemplo-fuente-150-glb', cooler: 'ejemplo-aio360-glb' },
  line: { board: 'ejemplo-placa-atx-glb', gpu: 'ejemplo-gpu-249-glb', ram: 'ejemplo-ram-2-glb', psu: 'ejemplo-fuente-150-glb', cooler: 'ejemplo-aio240-glb' },
  core: { board: 'ejemplo-placa-matx-glb', gpu: 'ejemplo-gpu-249-glb', ram: 'ejemplo-ram-2-glb', psu: 'ejemplo-fuente-150-glb', cooler: 'ejemplo-aio240-glb' },
  nano: { board: 'ejemplo-placa-itx-glb', gpu: 'ejemplo-gpu-228-glb', ram: 'ejemplo-ram-2-glb', psu: 'ejemplo-fuente-sfx-glb', cooler: 'ejemplo-bajo-glb' },
};
function auditModel(ch) {
  const selection = { cpu: 'ejemplo-cpu', ssd: 'ejemplo-ssd-2280-glb',
    fans: 'ventiladores-rgb', case: 'ejemplo-caja-' + ch + '-glb', ...AUDIT[ch] };
  const parts = {};
  for (const [type, id] of Object.entries(selection)) {
    const part = experimentalCatalog.getPart(id);
    assert.ok(part, id);
    if (type !== 'fans') parts[type] = partToParams(structuredClone(part));
  }
  return { parts };
}

test('NS019 premium Air/Vista/Max/Nano: cero omisiones, cero issues', () => {
  for (const ch of ['air', 'vista', 'max', 'nano']) {
    const model = auditModel(ch), L = layoutFor(model);
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.deepEqual(plan.omitted, [], ch + ' omisiones');
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch + ' issues');
  }
});

test('NS019 puertos GLB bomba (+6 mm x): mangueras sin omisión ni bend', () => {
  for (const ch of ['air', 'vista', 'max']) {
    const model = auditModel(ch), L = layoutFor(model), proc = hosePortsFor(model, L);
    const renderedPorts = { cooler: {
      pump: proc.pump.map(p => [p[0] + 6, p[1], p[2]]), radiator: proc.radiator } };
    const plan = cablePlan(model, L, { mode: 'premium', renderedPorts });
    assert.deepEqual(plan.omitted, [], ch);
    assert.deepEqual(validateCableRoutes(model, L, plan.routes, { renderedPorts }), [], ch);
  }
});

test('NS019 Core/Line AIO240 sin banco: sin radiador inventado', () => {
  for (const ch of ['core', 'line']) {
    const model = auditModel(ch), L = layoutFor(model);
    assert.equal(aioRadiatorPlacement(model, L), null, ch);
    assert.deepEqual(fanPlacements(model, L).filter(p => p.id.startsWith('aio-')), [], ch);
    const plan = cablePlan(model, L, { mode: 'premium' });
    assert.ok(plan.omitted.every(o => o.reason === 'dimension:radiator-mount'),
      ch + ' ' + JSON.stringify(plan.omitted));
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], ch + ' issues');
  }
});

test('NS019 código: difusor emisivo, RGB off desaturado, malla Nano', () => {
  const models = read('public/builder3d/models.js');
  assert.match(models, /diffuser\|lightbar/);
  assert.match(models, /emissiveMax > \.04/);
  assert.match(models, /Sin banco de radiador compatible/);
  const viewer = read('public/builder3d/viewer.js');
  assert.match(viewer, /desaturado/);
  assert.match(viewer, /primer impacto opaco/);
  const components = read('public/builder3d/components.js');
  assert.match(components, /meshPanel\(g, params, D \* \.92/);
  assert.match(components, /Bandeja de la placa/);
  assert.match(components, /Escudo de conexiones trasero/);
  assert.match(components, /depthTest: true, transparent: true, opacity: \.95/);
  assert.match(components, /sin radiador inventado/);
});

test('NS019 UI: vistas solo en cubo, sin truncado por CSS', () => {
  const studio = read('public/builder3d/studio/studio.js');
  assert.doesNotMatch(studio, /\['perspective', 'Perspectiva'\]/);
  assert.match(studio, /dataset\.view = view/);
  const css = read('public/builder3d/studio/studio.css');
  assert.match(css, /NS019 · sin truncados/);
});
