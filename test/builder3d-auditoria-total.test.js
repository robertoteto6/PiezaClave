import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CABLE_SPECS, selectionToModel, layoutFor, cablePlan, validateCableRoutes,
  shroudPanels, shroudSlots, aioMountFor,
} from '../public/builder3d/adapter.js';
import { CHASSIS_PROFILES, checkChassisFit } from '../public/builder3d/models.js';

const read = rel => readFileSync(new URL('../' + rel, import.meta.url), 'utf8');
const components = read('public/builder3d/components.js');
const viewer = read('public/builder3d/viewer.js');
const models = read('public/builder3d/models.js');
const adapter = read('public/builder3d/adapter.js');
const index = read('public/builder3d/index.html');
const css = read('public/builder3d/builder3d.css');

function referenceModel(profile) {
  const [w, h, d] = profile.size;
  const front = profile.banks.find(bank => bank.face === 'front');
  const part = (id, type, spec) => ({ id, type, model: id, spec });
  const parts = {
    cpu: part('cpu', 'cpu', { socket: 'AM5' }),
    gpu: part('gpu', 'gpu', { length: 249, height: 126, thickness: 50.6, connector: '16-pin' }),
    board: part('board', 'board', { socket: 'AM5', memory: 'DDR5', form: profile.form, dimmSlots: 4 }),
    ram: part('ram', 'ram', { memory: 'DDR5', moduleCount: 2, heightMm: 40 }),
    ssd: part('ssd', 'ssd', { storage: 'NVMe 2280' }),
    psu: part('psu', 'psu', { watts: 750, form: profile.psuType, length: 150, modular: 'modular' }),
    cooler: part('cooler', 'cooler', { sockets: ['AM5'], height: 158 }),
    case: part('ejemplo-caja-' + profile.id + '-glb', 'case', {
      forms: [profile.form], psuForm: profile.psuType,
      maxGpu: profile.limits.gpu, maxCooler: profile.limits.cooler, maxPsu: 170,
      radiatorMounts: Object.fromEntries(profile.banks.filter(b => b.radiator)
        .map(b => [b.face, [b.radiator]])),
      enclosureDims: { widthMm: w, heightMm: h, depthMm: d, layout: {
        chassisId: profile.id, trayXMm: profile.tray - 6,
        // Deliberadamente el antiguo valor falso: el perfil manda y
        // Vista/Nano deben seguir con shroud 0.
        shroudTopMm: profile.shroud || 24, boardBottomMm: profile.board[0],
        boardRearZMmm: profile.board[1],
        frontFans: front ? Array.from({ length: front.n }, (_, i) => ({
          xMm: front.crossCenter, radiusMm: front.d / 2 - 6,
          yMm: front.runCenter + (i - (front.n - 1) / 2) * front.d,
          zMm: d / 2 - front.depth - 13.5 })) : [],
      } },
    }),
  };
  const byId = new Map(Object.values(parts).map(p => [p.id, p]));
  return selectionToModel(
    Object.fromEntries(Object.entries(parts).map(([t, p]) => [t, p.id])),
    id => byId.get(id));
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
    if (profile.id === 'nano') {
      // Desviación honesta conocida: 12V-2x6 en jaula SFX frontal,
      // bend medido 24 mm frente a spec 35; no se relaja el validador.
      assert.deepEqual(issues.map(i => [i.route, i.kind, i.detail]),
        [['gpu-power-0-0', 'bend', 24]]);
    } else {
      assert.deepEqual(issues, [], profile.id + ' ' + JSON.stringify(issues));
    }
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
