// NS026 fases 2-5 · C6/Huawei (docs+estadística, sin declarar
// físico), contrato comercial sin precios inventados, contrato GPU
// ABS-015 (visor sin escala no uniforme de GLB) e inspección/A-B.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  validateOffer, normalizeOffers, attachOffers, buildTotal,
  replacementDelta, quickStartsByBudget,
} from '../public/builder3d/studio/commerce-ns026.js';
import {
  cableGuide, airflowGuide, mechanicalProvisionalSummary,
  AIRFLOW_DISCLAIMER,
} from '../public/builder3d/studio/inspection.js';
import {
  frameIntervalStats, summarizeRun, validateBenchmarkRun,
  BENCHMARK_SCHEMA,
} from '../public/builder3d/studio/benchmark-stats.js';
import {
  compareSelections, createABCompare, saveLocal, loadLocal,
} from '../public/builder3d/studio/state.js';
import {
  experimentalCatalog, createCatalogProvider, DEFAULT_SELECTION,
} from '../public/builder3d/studio/catalog.js';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const NOW = new Date('2026-12-17T22:00:00Z');
// Ofertas sintéticas de test (fuera de public/, nunca precios reales).
const offer = (id, priceEUR, extra = {}) => ({
  id, priceEUR, offerUrl: 'https://example.invalid/oferta',
  store: 'TiendaTest', availability: 'in-stock',
  updatedAt: '2026-12-17T10:00:00Z', shippingEUR: 0,
  source: 'test-sintetico', ...extra,
});

test('fase3 catálogo ejemplo sigue sin precios ni ofertas', () => {
  for (const cat of experimentalCatalog.listCategories())
    for (const part of experimentalCatalog.listCategory(cat.id)) {
      assert.equal(part.price, null, part.id);
      assert.equal(part.offer, null, part.id);
    }
});

test('fase3 validación rechaza sin fuente, sin fecha, futura o sin https', () => {
  assert.equal(validateOffer(offer('x', 10), { now: NOW }).ok, true);
  for (const bad of [
    offer('x', 10, { source: '' }), offer('x', 10, { source: null }),
    offer('x', 10, { updatedAt: null }),
    offer('x', 10, { updatedAt: 'ayer' }),
    offer('x', 10, { updatedAt: '2027-01-01T00:00:00Z' }),
    offer('x', null), offer('x', 0), offer('x', -5),
    offer('x', 10, { offerUrl: 'http://example.invalid/x' }),
    offer('x', 10, { offerUrl: '/relativa' }),
    offer('x', 10, { store: ' ' }),
    offer('x', 10, { availability: 'mucho' }),
    offer('x', 10, { shippingEUR: -1 }),
    null, {},
  ]) assert.equal(validateOffer(bad, { now: NOW }).ok, false, JSON.stringify(bad));
  // Envío desconocido valida como dato (total incompleto, no 0).
  assert.equal(validateOffer(offer('x', 10, { shippingEUR: null }),
    { now: NOW }).ok, true);
});

test('fase3 normalize: mejor oferta comprable, rechazadas con motivo', () => {
  const { byId, rejected } = normalizeOffers([
    offer('a', 100, { shippingEUR: 10 }),
    offer('a', 105, { shippingEUR: 0 }),
    offer('b', 50, { availability: 'out-of-stock' }),
    offer('c', 50, { source: '' }),
  ], { now: NOW });
  assert.equal(byId.a.priceEUR, 105); // 105+0 < 100+10
  assert.equal(byId.b, undefined);
  assert.equal(rejected.length, 2);
  const parts = attachOffers([{ id: 'a' }, { id: 'b' }],
    [offer('a', 105)], { now: NOW });
  assert.equal(parts[0].price, 105);
  assert.equal(parts[1].price, null);
  assert.equal(parts[1].offer, null);
});

test('fase3 total completo solo con todo precio+portes; delta al sustituir', () => {
  const catalog = createCatalogProvider([
    { id: 'gpu-1', type: 'gpu', model: 'GPU1' },
    { id: 'gpu-2', type: 'gpu', model: 'GPU2' },
    { id: 'cpu-1', type: 'cpu', model: 'CPU1' },
  ]);
  const offers = [offer('gpu-1', 300, { shippingEUR: 5 }),
    offer('gpu-2', 400), offer('cpu-1', 150)];
  const total = buildTotal({ gpu: 'gpu-1', cpu: 'cpu-1' }, catalog,
    offers, { now: NOW });
  assert.equal(total.complete, true);
  assert.equal(total.totalEUR, 455);
  const delta = replacementDelta({ gpu: 'gpu-1', cpu: 'cpu-1' },
    'gpu', 'gpu-2', catalog, offers, { now: NOW });
  assert.equal(delta.deltaEUR, 95);
  // Sin oferta de CPU: parcial honesto, sin total ni delta.
  const partial = buildTotal({ gpu: 'gpu-1', cpu: 'cpu-1' }, catalog,
    offers.slice(0, 2), { now: NOW });
  assert.equal(partial.totalEUR, null);
  assert.deepEqual(partial.missing, ['cpu']);
  assert.equal(replacementDelta({ gpu: 'gpu-1', cpu: 'cpu-1' }, 'gpu',
    'gpu-2', catalog, offers.slice(0, 2), { now: NOW }).deltaEUR, null);
  // Portes desconocidos: tampoco hay total.
  const noShip = buildTotal({ gpu: 'gpu-1' }, catalog,
    [offer('gpu-1', 300, { shippingEUR: null })], { now: NOW });
  assert.equal(noShip.totalEUR, null);
  assert.deepEqual(noShip.unknownShipping, ['gpu']);
});

test('fase3 Quick Starts: sin datos vacío honesto; con precios, por presupuesto', () => {
  const types = ['cpu', 'gpu', 'board', 'ram', 'ssd', 'psu', 'case', 'cooler'];
  assert.deepEqual(quickStartsByBudget({ catalog: experimentalCatalog,
    offers: [], budgets: [800, 1200], requiredTypes: types, now: NOW }), []);
  const catalog = createCatalogProvider([
    { id: 'cpu-a', type: 'cpu', model: 'A' }, { id: 'cpu-b', type: 'cpu', model: 'B' },
    { id: 'gpu-a', type: 'gpu', model: 'A' }, { id: 'gpu-b', type: 'gpu', model: 'B' },
  ]);
  const offers = [offer('cpu-a', 100), offer('cpu-b', 200),
    offer('gpu-a', 300), offer('gpu-b', 500, { shippingEUR: null })];
  const starts = quickStartsByBudget({ catalog, offers,
    budgets: [350, 450, 700], requiredTypes: ['cpu', 'gpu'], now: NOW });
  // gpu-b excluida (portes desconocidos): 700 no inventa combinación.
  assert.deepEqual(starts.map(s => [s.budgetEUR, s.totalEUR]),
    [[450, 400], [700, 500]]);
  assert.equal(starts[0].selection.cpu, 'cpu-a');
  assert.equal(starts[1].selection.cpu, 'cpu-b');
  // Categoría requerida sin precio real -> [].
  assert.deepEqual(quickStartsByBudget({ catalog, offers,
    budgets: [9999], requiredTypes: ['cpu', 'ram'], now: NOW }), []);
});

test('fase4 visor no escala GLB de forma no uniforme', () => {
  for (const file of ['public/builder3d/viewer.js',
                      'public/builder3d/models.js']) {
    const src = read(file);
    const scaleUses = src.match(/[^\n]*\.scale[^\n]*/g) ?? [];
    for (const line of scaleUses) {
      // Permitidos y documentados: primitivas procedurales (contacto
      // de apoyo, cilindro unidad), nunca un nodo GLB cargado.
      assert.match(line,
        /contactMesh\.scale|contact\.scale|object\.scale\.y = len/,
        file + ': scale no permitido: ' + line.trim());
    }
    assert.doesNotMatch(src, /scale\.set\([^)]*\/\s*1000[^)]*\)\s*;\s*\/\/\s*glb/i);
  }
  const doc = read('docs/builder3d/NS026-contrato-gpu-abs015.md');
  for (const word of ['pcie.finger', 'slotsOccupied', '20,32',
    'fansAnimatable', 'connectorSignature', 'labOnly', 'LOD1'])
    assert.match(doc, new RegExp(word.replace('.', '\\.')));
});

test('fase2 benchmark: presentados != renders != RAF, validación física', () => {
  const stats = frameIntervalStats([16.7, 16.7, 33.4, 16.7]);
  assert.ok(stats.medianFps > 59 && stats.medianFps < 61);
  assert.ok(stats.p1Fps < 31);
  const run = { schema: BENCHMARK_SCHEMA, device: 'Huawei-test',
    browser: 'Chrome-test', build: 'test', resolution: '1920x1080@1',
    durationS: 1800, foreground: true, loadMs: 1234,
    renderIntervalsMs: [16.7, 16.7], rafIntervalsMs: [16.7],
    memorySamplesMiB: [200, 210, 205], contextLost: 1,
    contextRestored: 1, errors: [] };
  assert.equal(validateBenchmarkRun(run, { minDurationS: 1800 }).ok, true);
  const summary = summarizeRun(run);
  assert.equal(summary.presented, null); // sin fuente, no se inventa
  assert.equal(summary.memoryMiB.growth, 5);
  assert.equal(validateBenchmarkRun({ ...run, durationS: 60 },
    { minDurationS: 1800 }).ok, false);
  assert.equal(validateBenchmarkRun(
    { ...run, presentedIntervalsMs: [16.7] }).ok, false);
  assert.equal(validateBenchmarkRun(
    { ...run, contextRestored: 0 }).ok, false);
  const doc = read('docs/builder3d/NS026-C6-HUAWEI.md');
  assert.match(doc, /NO ejecutada/);
  assert.match(doc, /pendiente de hardware/);
  assert.match(doc, /VoiceOver/);
  assert.match(doc, /TalkBack/);
  assert.match(doc, /30 min/);
});

test('fase5 cableGuide desde rutas existentes, omitidas con causa', () => {
  const guide = cableGuide({
    routeStyles: [
      { id: 'atx24', from: 'Fuente', to: 'Placa', sectionMm: [12, 6],
        minBendMm: 30, supports: 2 },
      { id: 'gpu-power-0', from: 'Fuente', to: 'Gráfica' },
      { id: 'gpu-power-1', from: 'Fuente', to: 'Gráfica' },
      { id: 'eps' },
    ],
    omitted: [{ id: 'hose', detail: 'choca con un ventilador' }],
    connectionMarkers: 7,
  });
  assert.equal(guide.rows.length, 3); // grupo gpu-power deduplicado
  assert.equal(guide.rows[0].routeText, 'Fuente → Placa');
  assert.match(guide.rows[2].routeText, /sin documentar/);
  assert.equal(guide.omitted[0].label, 'Mangueras del circuito líquido');
  assert.equal(guide.connectionMarkers, 7);
  assert.deepEqual(cableGuide(null).rows, []);
});

test('fase5 airflow ilustrativo etiquetado, sin fingir térmica', () => {
  const flow = airflowGuide([
    { placementId: 'case-front-0' }, { placementId: 'case-rear-0' },
    { placementId: 'gpu-0' }, { placementId: 'misterio' },
  ]);
  assert.equal(flow.illustrative, true);
  assert.equal(flow.disclaimer, AIRFLOW_DISCLAIMER);
  assert.match(flow.disclaimer, /no es una simulación térmica/);
  assert.deepEqual(flow.counts,
    { entrada: 1, salida: 1, interno: 1, desconocido: 1 });
  assert.match(flow.balanceText, /no caudal/);
  assert.doesNotMatch(JSON.stringify(flow), /°C|CFM|temperatura de/);
});

test('fase5 A/B puro + guardar/restaurar existente verificado', () => {
  const ab = createABCompare(experimentalCatalog);
  assert.equal(ab.compare(DEFAULT_SELECTION), null);
  ab.saveA(DEFAULT_SELECTION);
  assert.equal(ab.compare(DEFAULT_SELECTION).identical, true);
  const changed = { ...DEFAULT_SELECTION, gpu: 'ejemplo-gpu-330-glb' };
  const cmp = ab.compare(changed);
  assert.equal(cmp.diffs, 1);
  assert.equal(cmp.rows[0].type, 'gpu');
  assert.equal(compareSelections(DEFAULT_SELECTION, DEFAULT_SELECTION,
    experimentalCatalog).identical, true);
  const storage = { data: {}, getItem(k) { return this.data[k] ?? null; },
    setItem(k, v) { this.data[k] = v; } };
  assert.equal(saveLocal(storage,
    { selection: changed, prefs: {}, template: 'personalizado' }), true);
  assert.equal(loadLocal(storage, experimentalCatalog).selection.gpu,
    'ejemplo-gpu-330-glb');
  // Wiring móvil mínimo: A/B e inspección sin segundo motor/RAF.
  const shell = read('public/builder3d/studio/mobile-shell.js');
  assert.match(shell, /createABCompare/);
  assert.match(shell, /cableGuide\(viewer\?\.getWiring/);
  assert.match(shell, /airflowGuide\(viewer\?\.getFans/);
  assert.equal((shell.match(/createViewer\(/g) ?? []).length, 1);
  assert.doesNotMatch(shell, /requestAnimationFrame/);
});

test('fase5 registro mecánico provisional resumido con honestidad', () => {
  const summary = mechanicalProvisionalSummary();
  assert.equal(summary.provisional, true);
  assert.equal(summary.byClass.A + summary.byClass.B + summary.byClass.C,
    summary.total);
  assert.ok(summary.pendingValues > 0);
  assert.match(summary.note, /verificación primaria/);
});

test('fase3 doc contrato comercial y fachada api', () => {
  const doc = read('docs/builder3d/NS026-contrato-comercial.md');
  for (const word of ['priceEUR', 'offerUrl', 'shippingEUR', 'source',
    'updatedAt', 'vacío honesto'])
    assert.match(doc, new RegExp(word));
  const api = read('public/builder3d/api.js');
  for (const name of ['quickStartsByBudget', 'cableGuide', 'airflowGuide',
    'createABCompare', 'validateBenchmarkRun'])
    assert.match(api, new RegExp(name));
});


test('contrato NS026 suma y compara importes con céntimos exactos', () => {
  const catalog = createCatalogProvider([{id:'cpu-cent', type:'cpu', model:'CPU'},
    {id:'gpu-cent', type:'gpu', model:'GPU'}]);
  const offers = [offer('cpu-cent', 0.1, {shippingEUR: 0.2}),
    offer('gpu-cent', 0.2, {shippingEUR: 0.1})];
  const total = buildTotal({cpu:'cpu-cent', gpu:'gpu-cent'}, catalog, offers, {now:NOW});
  assert.equal(total.totalEUR, 0.6);
  assert.equal(quickStartsByBudget({catalog, offers, budgets:[0.59, 0.6],
    requiredTypes:['cpu','gpu'], now:NOW})[0].budgetEUR, 0.6);
});
