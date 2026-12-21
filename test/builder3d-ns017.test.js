// NS017 · Layout recovery + Cable Management.
// P0: grid-template-areas con posiciones explícitas (el visor caía en
// la columna de ancho 0 al plegar el panel izquierdo). Catálogo: toda
// pieza registrada en el motor está expuesta en Studio, incluidos
// pro_pump/pro_rad240/pro_rad360 como AIO. Cables: auditoría 6 chasis
// × configs sin relajar validadores; omisiones solo honestas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cableCandidates, cablePathsTouch, cablePlan, layoutFor, partToParams, validateCableRoutes }
  from '../public/builder3d/adapter.js';
import { CHASSIS_PROFILES, referenceBuildFor, GLB_REGISTRY }
  from '../public/builder3d/models.js';
import { experimentalCatalog, STUDIO_CATEGORIES, COOLING_SUBCATEGORIES,
  CUSTOM_LOOP_SLOTS, coolingTypeOf } from '../public/builder3d/studio/catalog.js';
import { normalizePrefs } from '../public/builder3d/studio/state.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('layout: areas explícitas y visor nunca en columna nula', () => {
  const css = read('public/builder3d/studio/studio.css');
  assert.match(css, /grid-template-areas:'left center right'/);
  assert.match(css, /\.studio-left\{grid-area:left\}/);
  assert.match(css, /\.studio-center\{grid-area:center\}/);
  assert.match(css, /\.studio-right\{grid-area:right\}/);
  assert.match(css, /studio-left-collapsed\.studio-right-collapsed \.studio-main\{grid-template-columns:0 minmax\(0,1fr\) 0\}/);
  assert.match(css, /grid-template-areas:'center'/);
  // Rediseño limpio: sin degradados ni píldoras.
  assert.doesNotMatch(css, /linear-gradient|radial-gradient/);
  assert.doesNotMatch(css, /border-radius:999px/);
});

test('catálogo: 0 piezas registradas sin exponer; AIO pro seleccionables', () => {
  const ids = new Set();
  for (const cat of STUDIO_CATEGORIES)
    for (const part of experimentalCatalog.listCategory(cat.id)) ids.add(part.id);
  assert.deepEqual(Object.keys(GLB_REGISTRY).filter(id => !ids.has(id)), []);
  const cooler = experimentalCatalog.listCategory('cooler');
  for (const id of ['ejemplo-aio240-pro-glb', 'ejemplo-aio360-pro-glb']) {
    const part = cooler.find(p => p.id === id);
    assert.ok(part, id);
    assert.equal(coolingTypeOf(part), 'aio');
  }
  assert.deepEqual(COOLING_SUBCATEGORIES.map(s => s.id),
    ['aire', 'aio', 'personalizada']);
  assert.ok(CUSTOM_LOOP_SLOTS.length >= 6);
  for (const part of cooler)
    assert.ok(['aire', 'aio'].includes(coolingTypeOf(part)), part.id);
});

test('prefs Cable Studio normalizadas', () => {
  const prefs = normalizePrefs({ cableColor: 'rosa', cableTies: 'cinta',
    cableCombs: 'sí' });
  assert.equal(prefs.cableColor, 'negro');
  assert.equal(prefs.cableTies, 'velcro');
  assert.equal(prefs.cableCombs, true);
  assert.equal(normalizePrefs({ cableColor: 'rojo' }).cableColor, 'rojo');
});

function modelFor(chassisId, mutate) {
  const reference = referenceBuildFor(chassisId);
  const parts = {};
  for (const [type, part] of Object.entries(reference.parts))
    parts[type] = partToParams(structuredClone(part));
  const model = { parts };
  mutate?.(model);
  return model;
}
const gpu = (length, extra = {}) => m => {
  m.parts.gpu = partToParams({ id: 'gpu-test', type: 'gpu', model: 'GPU',
    spec: { length, height: 110, thickness: 55, connector: '16-pin', ...extra } });
};
const aio = cls => m => {
  m.parts.cooler = partToParams({ id: 'aio-test', type: 'cooler', model: 'AIO',
    spec: { sockets: ['AM5'], radiatorClass: cls, radiatorLength: cls + 37,
      radiatorWidth: 120, radiatorThickness: 27, radiatorFanThickness: 25,
      coolingType: 'aio' } });
};

test('cables referencia: 6 chasis sin omisiones ni issues', () => {
  for (const id of Object.keys(CHASSIS_PROFILES)) {
    const model = modelFor(id);
    const L = layoutFor(model);
    const plan = cablePlan(model, L);
    assert.deepEqual(plan.omitted, [], id + ' omitted');
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], id);
  }
});

test('cables GPU corta 228: arco ATX con radio válido en 6 chasis', () => {
  for (const id of Object.keys(CHASSIS_PROFILES)) {
    const model = modelFor(id, gpu(228));
    const L = layoutFor(model);
    const plan = cablePlan(model, L);
    const issues = validateCableRoutes(model, L, plan.routes);
    assert.deepEqual(issues.filter(i => i.route.startsWith('atx24')), [], id);
  }
});

test('Core con GPU316: los ventiladores frontales recuperan el radio sin añadir cruces', () => {
  const model = modelFor('core', gpu(316));
  const layout = layoutFor(model);
  for (const mode of ['standard', 'premium']) {
    const { routes, omitted } = cablePlan(model, layout, { mode });
    const fans = routes.filter(r => r.id.startsWith('fan-front-'));
    assert.equal(fans.length, 2, mode);
    assert.ok(!omitted.some(r => r.id === 'fan-front'), mode);
    assert.deepEqual(validateCableRoutes(model, layout, routes)
      .filter(issue => issue.route.startsWith('fan-front-')), [], mode);
    const before = new Map(cableCandidates(model, layout, mode).map(r => [r.id, r]));
    for (const fan of fans) {
      assert.deepEqual(fan.connectors, before.get(fan.id).connectors, mode);
      for (const other of routes.filter(r => r !== fan))
        if (cablePathsTouch(fan, other))
          assert.ok(cablePathsTouch(before.get(fan.id), before.get(other.id)),
            `${mode}: cruce nuevo entre ${fan.id} y ${other.id}`);
    }
  }
});

test('cables configs: defectos conocidos acotados y omisiones con causa', () => {
  // Solo quedan dos codos PWM documentados (aio-fans Air 360 y
  // fan-front Core GPU316) y omisiones honestas con causa; ninguna
  // ruta nueva rompe curvatura/colisión sin registrar.
  const known = new Set(['air:aio360:aio-fans', 'core:gpu316:fan-front-0']);
  for (const id of Object.keys(CHASSIS_PROFILES)) {
    for (const [name, mutate] of [['gpu316', gpu(316)], ['aio360', aio(360)],
        ['aio240', aio(240)]]) {
      const model = modelFor(id, mutate);
      const L = layoutFor(model);
      const plan = cablePlan(model, L);
      for (const omitted of plan.omitted)
        assert.ok(omitted.reason, `${id} ${name} omisión sin causa`);
      for (const issue of validateCableRoutes(model, L, plan.routes))
        assert.ok(known.has(`${id}:${name}:${issue.route}`),
          `${id} ${name} issue nuevo ${JSON.stringify(issue)}`);
    }
  }
});
