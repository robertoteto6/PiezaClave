// NS018 · Professional Studio & Cable Engine.
// P1 PCM-022: mangueras Vista/Max/Air con extremos en puertos reales,
// terminales con perfil, orientación auditada. P3/P4/P5: español
// natural, accesorios, refrigeración documentada. Sin relajar
// validadores ni servir GLB webDistribution=false.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cablePlan, layoutFor, partToParams, validateCableRoutes, hosePortsFor }
  from '../public/builder3d/adapter.js';
import { CHASSIS_PROFILES, referenceBuildFor, auditConnectorOrientation }
  from '../public/builder3d/models.js';
import { experimentalCatalog, specLabel, specValue, isProPart }
  from '../public/builder3d/studio/catalog.js';
import { normalizePrefs } from '../public/builder3d/studio/state.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
function modelFor(chassisId, mutate) {
  const reference = referenceBuildFor(chassisId);
  const parts = {};
  for (const [type, part] of Object.entries(reference.parts))
    parts[type] = partToParams(structuredClone(part));
  const model = { parts }; mutate?.(model); return model;
}
const aio = cls => m => {
  m.parts.cooler = partToParams({ id: 'aio-test', type: 'cooler', model: 'AIO',
    spec: { sockets: ['AM5'], radiatorClass: cls, radiatorLength: cls + 37,
      radiatorWidth: 120, radiatorThickness: 27, radiatorFanThickness: 25,
      coolingType: 'aio' } });
};

test('mangueras AIO360 Vista/Max/Air: 2 rutas en puertos reales, sin omisión hose', () => {
  for (const id of ['vista', 'max', 'air']) {
    const model = modelFor(id, aio(360));
    const L = layoutFor(model);
    const plan = cablePlan(model, L);
    const hoses = plan.routes.filter(r => r.id.startsWith('hose'));
    assert.equal(hoses.length, 2, id);
    assert.ok(!plan.omitted.some(o => o.id === 'hose'), id + ' hose omitida');
    const ports = hosePortsFor(model, L);
    for (const [i, hose] of hoses.entries()) {
      const near = (p, list) => Math.min(...list.map(q =>
        Math.hypot(...p.map((v, k) => v - q[k]))));
      assert.ok(near(hose.pointsMm[0], ports.pump) <= 1, `${id} bomba ${i}`);
      assert.ok(near(hose.pointsMm.at(-1), ports.radiator) <= 1, `${id} radiador ${i}`);
    }
    const issues = validateCableRoutes(model, L, plan.routes)
      .filter(i => i.route.startsWith('hose'));
    assert.deepEqual(issues, [], id + ' issues hose');
  }
});

test('matriz 6 chasis AIO: omisiones solo honestas con causa, sin issues hose', () => {
  for (const id of Object.keys(CHASSIS_PROFILES))
    for (const cls of [240, 360]) {
      const model = modelFor(id, aio(cls));
      const L = layoutFor(model);
      const plan = cablePlan(model, L);
      for (const o of plan.omitted) assert.ok(o.reason, `${id} ${cls} sin causa`);
      assert.deepEqual(validateCableRoutes(model, L, plan.routes)
        .filter(i => i.route.startsWith('hose')), [], `${id} ${cls}`);
    }
});

test('rutas con origen/destino en español y perfil terminal honesto', () => {
  for (const id of Object.keys(CHASSIS_PROFILES)) {
    const model = modelFor(id);
    const plan = cablePlan(model, layoutFor(model));
    for (const route of plan.routes) {
      assert.ok(route.from && route.to, `${id} ${route.id} sin from/to`);
      assert.ok(!/radiatorThickness|driveBays|psuForm|lengthMm/.test(route.from + route.to));
      assert.ok('terminalProfile' in route, route.id);
    }
  }
});

test('orientación de conectores auditada sin inventar ejes', () => {
  const audit = auditConnectorOrientation();
  assert.ok(audit.total > 0);
  assert.equal(audit.withAxis + audit.missing.length, audit.total);
  for (const entry of audit.missing) assert.ok(entry.assetId && entry.reason);
});

test('prefs accesorios e inspección normalizadas', () => {
  const prefs = normalizePrefs({ powerOn: 'no', rearPanel: false,
    filters: 0, screws: true, cableMode: 'inspection' });
  assert.equal(prefs.powerOn, true); // cadena no fiable -> defecto
  assert.equal(prefs.rearPanel, false);
  assert.equal(prefs.filters, true);
  assert.equal(prefs.screws, true);
  assert.equal(prefs.cableMode, 'inspection');
  assert.equal(normalizePrefs({ cableMode: 'turbo' }).cableMode, 'standard');
});

test('español natural: sin variables internas en etiquetas', () => {
  for (const key of ['radiatorThickness', 'driveBays35', 'psuForm', 'lengthMm'])
    assert.ok(specLabel(key) === null || !specLabel(key).includes(key), key);
  const cooler = experimentalCatalog.listCategory('cooler');
  assert.ok(cooler.some(p => isProPart(p)), 'modelos Pro expuestos');
  assert.ok(!/undefined|NaN/.test(String(specValue('radiatorClass', 360))));
});

test('sin GLB restringidos PCM-022 en el visor web', () => {
  const models = read('public/builder3d/models.js');
  assert.doesNotMatch(models, /cable_atx24__|liquid_rad|pcm022/i);
  const studio = read('public/builder3d/studio/studio.js');
  assert.match(studio, /setAccessories/);
  assert.match(studio, /Ver conflicto/);
});
