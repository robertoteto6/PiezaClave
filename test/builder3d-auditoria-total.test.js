import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CABLE_SPECS, layoutFor, cablePlan, validateCableRoutes,
  shroudPanels, shroudSlots, aioMountFor, partToParams,
} from '../public/builder3d/adapter.js';
import { CHASSIS_PROFILES, checkChassisFit, referenceBuildFor } from '../public/builder3d/models.js';

const read = rel => readFileSync(new URL('../' + rel, import.meta.url), 'utf8');
const components = read('public/builder3d/components.js');
const viewer = read('public/builder3d/viewer.js');
const models = read('public/builder3d/models.js');
const adapter = read('public/builder3d/adapter.js');
const index = read('public/builder3d/index.html');
const css = read('public/builder3d/builder3d.css');

// Montaje de referencia compatible de cada chasis (NS007): placa de su
// formato, fuente de su tipo y disipador bajo su límite. El fixture
// incompatible anterior ocultaba que Nano/Core no admiten ATX 150/158.
function referenceModel(profile) {
  const reference = referenceBuildFor(profile.id);
  const parts = Object.fromEntries(Object.entries(reference.parts)
    .map(([type, raw]) => [type, partToParams(raw)]));
  return { parts };
}

test('auditoría total: RGB apagado nace apagado y se reaplica tras rebuild/GLB', () => {
  assert.match(components, /MeshBasicMaterial\(\{ color: 0x232a31 \}\)/);
  assert.doesNotMatch(components, /0x7fdcff|0xffb37a/);
  assert.match(viewer, /Reaplicar estado tras construir\/sustituir piezas/);
  assert.match(viewer, /if \(!prefs\.rgb\) for \(const material of rgbMaterials\)/);
  assert.match(models, /userData\.rgb = true/);
  assert.match(models, /rgbMaterial\) base\.setHex\(0x232a31\)/);
});

test('auditoría total: sin etiquetas inventadas; solo potencia PSU y wordmark contenido', () => {
  const calls = [...components.matchAll(/labelPlane\(g, ([^\n]+)/g)].map(m => m[1]);
  assert.equal(calls.length, 2, JSON.stringify(calls));
  assert.ok(calls.every(c => c.includes('watts')), JSON.stringify(calls));
  for (const banned of ["'GPU'", "'AIR'", "'AIO'", "'ATX 24'", "'M.2'", "'MODULAR'", "'HDD'", "'PSU'"])
    assert.ok(!components.includes('labelPlane(g, ' + banned), banned);
  assert.match(components, /wordmark\(g, Math\.min\(118, D \* \.3\)/);
  assert.match(models, /wordmark\(group, Math\.min\(118, D \* \.3\)/);
  assert.doesNotMatch(index, /profile\.shroud \|\| 24/);
});

test('auditoría total: materiales mate, PCB negro, mesh legible y blancos sin quemar', () => {
  assert.match(components, /pcb: \(\) => mat\(0xd8dde1, \.78, \.04/);
  assert.match(components, /silver: \(\) => mat\(0x8d99a4, \.47, \.66/);
  assert.match(components, /whitePlastic: \(\) => mat\(0xc7ced5, \.68, \.02/);
  assert.match(components, /alphaTest: \.32/);
  assert.match(components, /wMm \/ 34/);
  assert.match(viewer, /toneMappingExposure = \.98/);
  assert.match(models, /matName\.includes\('pcb'\)/);
  assert.match(models, /envMapIntensity: \.42/);
});

test('auditoría total: CABLE_SPECS por tipo, sin bend genérico y tolerancias estrictas', () => {
  for (const key of ['atx24', 'eps', 'pcie8', 'pcie6', 'gpu16', 'sata-power',
    'sata-data', 'usb3', 'usb2', 'audio', 'front-panel', 'pwm', 'rgb', 'argb',
    'aio-pump', 'hose']) {
    assert.ok(CABLE_SPECS[key], key);
    assert.equal(CABLE_SPECS[key].sectionMm.length, 2, key);
    assert.ok(['redondo', 'plano', 'mallado'].includes(CABLE_SPECS[key].shape), key);
    assert.ok(CABLE_SPECS[key].minBendMm >= 10, key);
    assert.ok(CABLE_SPECS[key].connectorClearanceMm >= 8, key);
  }
  assert.ok(CABLE_SPECS.gpu16.minBendMm >= 35);
  assert.ok(CABLE_SPECS.gpu16.connectorClearanceMm >= 35);
  assert.equal(CABLE_SPECS['sata-data'].shape, 'plano');
  assert.doesNotMatch(adapter, /radiusMm \* 1\.7/);
  assert.match(adapter, /connectorToleranceMm|toleranceMm|<= 12/);
});

test('auditoría total: seis chasis sin omisiones evitables en montaje de referencia', () => {
  const expected = { air: [], vista: [], nano: [], line: [], max: [], core: [] };
  for (const profile of Object.values(CHASSIS_PROFILES)) {
    const model = referenceModel(profile);
    const L = layoutFor(model);
    const plan = cablePlan(model, L);
    assert.deepEqual(plan.omitted.map(o => o.id), expected[profile.id], profile.id);
    const issues = validateCableRoutes(model, L, plan.routes);
    // NS007 resolvió el bend Nano de 24 mm (ruta por la columna derecha de
    // la jaula SFX, ≥35 mm): los seis perfiles quedan sin issues con el
    // validador intacto.
    assert.deepEqual(issues, [], profile.id + ' ' + JSON.stringify(issues));
    for (const route of plan.routes) {
      assert.ok(route.spec && route.sectionMm && route.shape, profile.id + ' ' + route.id);
      assert.equal(route.minBendMm, CABLE_SPECS[route.spec].minBendMm);
    }
    if (profile.shroud === 0) {
      assert.equal(L.hasShroud, false, profile.id);
      assert.equal(L.shroudTopMm, 0, profile.id);
      assert.deepEqual(shroudPanels(model, L), [], profile.id);
      assert.deepEqual(shroudSlots(model, L), [], profile.id);
    }
  }
});

test('auditoría total: compatibilidad/AIO y foco/etiquetas dentro de viewport', () => {
  assert.equal(checkChassisFit(CHASSIS_PROFILES.nano,
    { boardForm: 'ATX', psuType: 'ATX', radiatorMm: 360 }).ok, false);
  assert.match(index, /fit-warning/);
  assert.match(index, /checkChassisFit/);
  assert.match(viewer, /b3d-fit-warning/);
  assert.match(viewer, /function partBounds\(obj\)/);
  assert.match(viewer, /helper\.material\.depthTest = true/);
  assert.match(viewer, /Math\.max\(8, w - cw - 8\)/);
  assert.match(viewer, /Math\.max\(8, h - ch - 8\)/);
  assert.match(css, /max-width:calc\(100% - 16px\)/);
  assert.match(viewer, /shellChanged/);
  assert.match(viewer, /\.52, 1\.6\)/);
  const noMount = { parts: {
    cooler: { kind: 'aio', radiatorClass: 360 },
    case: { radiatorMounts: { front: [240] } },
  } };
  assert.equal(aioMountFor(noMount), null);
});
