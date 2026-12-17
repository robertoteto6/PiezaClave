// NS029 · Tests de los motores puros. Ejecutar: node --test tests/engines.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  ABS015_SPEC, SYNTHETIC_ASSET_FIXTURES, auditAbs015Batch, applyRigidTransform,
  createAssetRegistry, estimateDimension, gpuSlotOccupancy, isValidEan13,
  resolveAsset, rightsGate, validateAssetRecord, validateRigidTransform,
} from '../public/builder3d/studio/asset-engine.js';
import {
  NOT_SIMULATED, SYNTHETIC_LOOP_FIXTURE, SYNTHETIC_OPEN_LOOP_FIXTURE,
  createLoopGraph, diagnoseLoop, loopCheckpoints,
} from '../public/builder3d/studio/custom-loop.js';
import {
  SYNTHETIC_CABLE_FIXTURES, diagnoseCable, diagnoseCables,
  segmentIntersectsBox, segmentSegmentDistance,
} from '../public/builder3d/studio/cable-diagnostics.js';
import {
  LAB_COMMERCE_FIXTURES, LAB_QUICK_START_FIXTURES, alternativesFor,
  rankQuickStarts, summarizeBuildCommerce, validateOffer, validateQuickStart,
} from '../public/builder3d/studio/commerce.js';
import {
  SYNTHETIC_MECHANICAL_FIXTURE, checkMechanical, checkStandoffs, compareLimit,
} from '../public/builder3d/studio/mechanical-checks.js';

// ---------- asset-engine ----------
test('ABS015 v1.1: contrato 28 GPU / 56 GLB', () => {
  assert.equal(ABS015_SPEC.version, '1.1');
  assert.equal(ABS015_SPEC.gpuCount, 28);
  assert.equal(ABS015_SPEC.glbCount, 56);
  const audit = auditAbs015Batch(SYNTHETIC_ASSET_FIXTURES);
  assert.equal(audit.gpuCount, 1);
  assert.equal(audit.glbCount, 2);
  assert.equal(audit.complete, false);
});

test('EAN-13 con dígito de control', () => {
  assert.equal(isValidEan13('2000000000015'), true);
  assert.equal(isValidEan13('2000000000016'), false);
  assert.equal(isValidEan13('123'), false);
  assert.equal(isValidEan13(null), false);
});

test('fixtures sintéticos válidos y marcados', () => {
  for (const f of SYNTHETIC_ASSET_FIXTURES) {
    assert.equal(f.synthetic, true);
    assert.deepEqual(validateAssetRecord(f).errors, [], f.id);
  }
});

test('registro rechaza identidad incompleta, SHA malo y sintético autorizado', () => {
  const bad = { ...SYNTHETIC_ASSET_FIXTURES[0], sku: '', sha256: 'xyz',
    license: { state: 'autorizado', scope: ['commercial'], evidenceRef: 'x' } };
  const v = validateAssetRecord(bad);
  assert.equal(v.ok, false);
  assert.ok(v.errors.some(e => e.includes('sku')));
  assert.ok(v.errors.some(e => e.includes('sha256')));
  assert.ok(v.errors.some(e => e.includes('sintético')));
});

test('transformada rígida: sin escalado no uniforme, mm', () => {
  assert.equal(validateRigidTransform({ positionMm: [0, 0, 0], scale: [1, 2, 1] }).ok, false);
  assert.equal(validateRigidTransform({ positionMm: [0, 0, 0], scale: [2, 2, 2] }).ok, true);
  assert.equal(validateRigidTransform({ positionMm: [0, 0, 0], units: 'cm' }).ok, false);
  assert.deepEqual(
    applyRigidTransform([10, 0, 0], { positionMm: [1, 2, 3], rotationDeg: [0, 0, 90] })
      .map(n => Math.round(n)), [1, 12, 3]);
  assert.throws(() => applyRigidTransform([0, 0, 0],
    { positionMm: [0, 0, 0], scale: [1, 1, 2] }), /no uniforme/);
});

test('grosor vs slots comerciales vs ocupación', () => {
  const o = gpuSlotOccupancy({ thicknessMm: 55, commercialSlots: 2.5 });
  assert.equal(o.occupiedSlots, 3); // ceil(55/20.32)
  assert.equal(o.commercialSlots, 2.5);
  const unknown = gpuSlotOccupancy({ commercialSlots: 2 });
  assert.equal(unknown.occupiedSlots, null);
  assert.equal(unknown.status, 'desconocido');
});

test('puerta de derechos: pendiente no publica, autorizado con alcance sí', () => {
  const synth = SYNTHETIC_ASSET_FIXTURES[0];
  assert.equal(rightsGate(synth, 'lab').allowed, true);
  assert.equal(rightsGate(synth, 'commercial').allowed, false);
  const ok = { license: { state: 'autorizado', scope: ['commercial'], evidenceRef: 'doc-1' } };
  assert.equal(rightsGate(ok, 'commercial').allowed, true);
  assert.equal(rightsGate(ok, 'public').allowed, false);
  assert.equal(rightsGate({ license: { state: 'revocado', scope: ['all'], evidenceRef: 'x' } }, 'lab').allowed, false);
});

test('resolveAsset: fallback diagnóstico sin LOD o sin derechos', () => {
  const fan = SYNTHETIC_ASSET_FIXTURES[1];
  const r = resolveAsset(fan, { mode: 'lab', lod: 0 });
  assert.equal(r.kind, 'diagnostic-fallback');
  assert.deepEqual(r.envelopeMm, { x: 120, y: 120, z: 25 });
  const gpu = SYNTHETIC_ASSET_FIXTURES[0];
  assert.equal(resolveAsset(gpu, { mode: 'lab', lod: 1 }).kind, 'glb');
  assert.equal(resolveAsset(gpu, { mode: 'commercial', lod: 0 }).kind, 'diagnostic-fallback');
});

test('registro detecta duplicados de SKU/EAN', () => {
  const reg = createAssetRegistry([SYNTHETIC_ASSET_FIXTURES[0], SYNTHETIC_ASSET_FIXTURES[0]]);
  assert.ok(reg.problems.length >= 2);
  assert.equal(reg.bySku('SYNTH-GPU-001').id, 'synth-gpu-001');
  assert.equal(reg.byEan('2000000000022'), null);
});

test('estimaciones no constriñen', () => {
  const e = estimateDimension(300, 'foto de referencia');
  assert.equal(e.isEstimate, true);
  assert.equal(e.constrainsCompatibility, false);
  assert.equal(estimateDimension(-1), null);
});

// ---------- custom-loop ----------
test('loop sintético cerrado, sin simulación física', () => {
  const d = diagnoseLoop(SYNTHETIC_LOOP_FIXTURE);
  assert.equal(d.closed, true, JSON.stringify(d.issues));
  assert.equal(d.status, 'cerrado');
  assert.deepEqual(d.simulation.notSimulated, [...NOT_SIMULATED]);
  assert.equal(d.simulation.thermal, null);
  assert.equal(d.simulation.flow, null);
});

test('loop abierto: puertos sin conectar y piezas ausentes', () => {
  const d = diagnoseLoop(SYNTHETIC_OPEN_LOOP_FIXTURE);
  assert.equal(d.closed, false);
  assert.ok(d.unconnectedPorts.length >= 2);
  assert.ok(d.issues.some(i => i.code === 'sin-bomba'));
  assert.ok(d.issues.some(i => i.code === 'sin-radiador'));
  assert.equal(d.status, 'incompleto');
});

test('puerto doble, nodo inexistente y tipo desconocido', () => {
  const g = createLoopGraph({
    nodes: [{ id: 'a', kind: 'bomba-d5' }, { id: 'b', kind: 'inventado' }],
    edges: [
      { id: 'e1', from: { node: 'a', port: 'out' }, to: { node: 'fantasma', port: 'in' }, tube: 'rigido' },
      { id: 'e2', from: { node: 'a', port: 'out' }, to: { node: 'a', port: 'in' }, tube: 'flexible' },
    ],
  });
  const codes = diagnoseLoop(g).issues.map(i => i.code);
  assert.ok(codes.includes('puerto-doble'));
  assert.ok(codes.includes('nodo-inexistente'));
  assert.ok(codes.includes('tipo-desconocido'));
});

test('puerto tapado no cuenta como abierto; checkpoints según tubo', () => {
  const g = createLoopGraph({
    nodes: [
      { id: 'dep', kind: 'deposito-bomba' }, { id: 'rad', kind: 'radiador' },
      { id: 'cpu', kind: 'bloque-cpu' },
      { id: 'distro', kind: 'distro', ports: [
        { id: 'pump-in', role: 'in' }, { id: 'pump-out', role: 'out' },
        { id: 'gpu-in', role: 'inout', required: false, capped: true }] },
    ],
    edges: [
      { id: 'e1', from: { node: 'dep', port: 'out' }, to: { node: 'rad', port: 'in' }, tube: 'rigido' },
      { id: 'e2', from: { node: 'rad', port: 'out' }, to: { node: 'cpu', port: 'in' }, tube: 'rigido' },
      { id: 'e3', from: { node: 'cpu', port: 'out' }, to: { node: 'dep', port: 'in' }, tube: 'rigido' },
    ],
  });
  const d = diagnoseLoop(g);
  assert.ok(!d.unconnectedPorts.some(p => p.port === 'gpu-in'));
  const ids = loopCheckpoints(SYNTHETIC_LOOP_FIXTURE).map(c => c.id);
  assert.ok(ids.includes('prueba-fugas') && ids.includes('drenaje')
    && ids.includes('racores-rigido') && ids.includes('racores-flexible'));
});

// ---------- cable-diagnostics ----------
test('cable correcto con holgura medida = compatible', () => {
  const d = diagnoseCable(SYNTHETIC_CABLE_FIXTURES[0]);
  assert.equal(d.status, 'compatible', JSON.stringify(d.issues));
});

test('ARGB en cabecera RGB 12V = conector incorrecto; holgura desconocida no aprueba', () => {
  const d = diagnoseCable(SYNTHETIC_CABLE_FIXTURES[1]);
  assert.equal(d.status, 'incompatible');
  assert.ok(d.issues.some(i => i.code === 'conector-incorrecto'));
  assert.ok(d.issues.some(i => i.code === 'holgura-desconocida'));
  assert.ok(d.issues.some(i => i.code === 'sin-anclaje'));
});

test('desconectado, ruta incompleta y desconocido nunca compatible', () => {
  const d = diagnoseCable({ id: 'x', kind: 'eps-8',
    from: { connector: 'psu', connected: false },
    to: { connector: 'board-eps-8', connected: true }, routeMm: [[0, 0, 0]] });
  assert.equal(d.status, 'incompatible');
  assert.ok(d.issues.some(i => i.code === 'desconectado'));
  assert.ok(d.issues.some(i => i.code === 'ruta-incompleta'));
  const onlyUnknown = diagnoseCable({ id: 'y', kind: 'pwm-fan',
    from: { connector: 'board-fan-header', connected: true },
    to: { connector: 'fan-pwm', connected: true },
    routeMm: [[0, 0, 0], [10, 0, 0]], anchors: ['a'], clearanceMm: null });
  assert.equal(onlyUnknown.status, 'desconocido');
  assert.equal(diagnoseCables([]).status, 'desconocido');
});

test('12V-2x6 exige su conector; PCIe 8 no vale en su lugar', () => {
  const d = diagnoseCable({ id: 'g', kind: '12v-2x6',
    from: { connector: 'psu', connected: true },
    to: { connector: 'gpu-12v-2x6', connected: true },
    routeMm: [[0, 0, 0], [50, 0, 0]], anchors: ['a'], clearanceMm: 20 });
  assert.equal(d.status, 'incompatible');
});

test('intersecciones: obstáculo y cruce entre cables', () => {
  assert.equal(segmentIntersectsBox([0, 0, 0], [100, 0, 0],
    { min: [40, -10, -10], max: [60, 10, 10] }), true);
  assert.equal(segmentIntersectsBox([0, 50, 0], [100, 50, 0],
    { min: [40, -10, -10], max: [60, 10, 10] }), false);
  assert.ok(segmentSegmentDistance([0, 0, 0], [10, 0, 0], [5, -5, 0], [5, 5, 0]) < 1e-9);
  const cable = { ...SYNTHETIC_CABLE_FIXTURES[0] };
  const d = diagnoseCable(cable, { obstacles: [{ id: 'gpu', min: [30, -5, 10], max: [60, 5, 60] }] });
  assert.ok(d.issues.some(i => i.code === 'interseccion' && i.severity === 'error'));
  const cross = diagnoseCables([
    { id: 'a', kind: 'sata-data', from: { connector: 'board-sata', connected: true },
      to: { connector: 'drive-sata-data', connected: true },
      routeMm: [[0, 0, 0], [100, 0, 0]], anchors: ['x'], clearanceMm: 10 },
    { id: 'b', kind: 'sata-power', from: { connector: 'psu', connected: true },
      to: { connector: 'drive-sata-power', connected: true },
      routeMm: [[50, -50, 0], [50, 50, 0]], anchors: ['x'], clearanceMm: 10 },
  ]);
  assert.ok(cross.results.every(r => r.issues.some(i => i.code === 'interseccion')));
});

// ---------- commerce ----------
test('oferta sin fuente/afiliación declarada no valida', () => {
  const base = { ...LAB_COMMERCE_FIXTURES[0] };
  assert.equal(validateOffer(base).ok, true);
  assert.equal(validateOffer({ ...base, sourceUrl: 'http://x.example' }).ok, false);
  assert.equal(validateOffer({ ...base, affiliate: undefined }).ok, false);
  assert.equal(validateOffer({ ...base, affiliate: true, affiliateDisclosure: null }).ok, false);
  assert.equal(validateOffer({ ...base, priceCents: 19.99 }).ok, false);
  assert.equal(validateOffer({ ...base, capturedAt: '2999-01-01T00:00:00Z' }).ok, false);
  assert.equal(validateOffer({ ...base, store: 'Tienda Real' }).ok, false); // fixture sin identificar
});

test('total completo con delta de presupuesto y envío desconocido marcado', () => {
  const s = summarizeBuildCommerce(
    [{ partId: 'synth-cpu-001' }, { partId: 'synth-gpu-001' }],
    LAB_COMMERCE_FIXTURES, { budgetCents: 75000, previousTotalCents: 70000 });
  assert.equal(s.complete, true);
  assert.equal(s.totalCents, 18900 + 499 + 49900); // CPU tienda B gana por total
  assert.equal(s.shippingKnown, false); // envío GPU desconocido
  assert.equal(s.totalIsMinimum, true);
  assert.equal(s.deltaVsBudgetCents, s.totalCents - 75000);
  assert.equal(s.deltaVsPreviousCents, s.totalCents - 70000);
  assert.equal(s.hasFixtures, true);
});

test('sin precio de una pieza no hay total, solo subtotal parcial', () => {
  const s = summarizeBuildCommerce(
    [{ partId: 'synth-cpu-001' }, { partId: 'synth-ram-001' }],
    LAB_COMMERCE_FIXTURES, { budgetCents: 100000 });
  assert.equal(s.complete, false); // RAM sin stock: no comprable
  assert.equal(s.totalCents, null);
  assert.deepEqual(s.missing, ['synth-ram-001']);
  assert.ok(s.partialSubtotalCents > 0);
  assert.equal(s.withinBudget, null);
});

test('alternativas ordenadas con delta; Quick Starts honestos', () => {
  const alts = alternativesFor('synth-cpu-001', LAB_COMMERCE_FIXTURES);
  assert.equal(alts.length, 2);
  assert.equal(alts[0].totalCents, 18900 + 499);
  assert.equal(alts[0].isBest, true);
  assert.equal(alts[1].deltaVsBestCents, 19900 - 19399);
  assert.equal(validateQuickStart(LAB_QUICK_START_FIXTURES[0]).ok, true);
  const ranked = rankQuickStarts(LAB_QUICK_START_FIXTURES, LAB_COMMERCE_FIXTURES);
  assert.equal(ranked[0].id, 'qs-lab-1');
  assert.equal(ranked[0].complete, true);
  assert.equal(ranked[1].status, 'sin-precios-completos');
  assert.equal(ranked[1].totalCents, null);
});

// ---------- mechanical-checks ----------
test('fixture mecánico completo = compatible', () => {
  const r = checkMechanical(SYNTHETIC_MECHANICAL_FIXTURE);
  assert.equal(r.status, 'compatible', JSON.stringify(r.checks.filter(c => c.status !== 'compatible')));
  assert.ok(r.checks.every(c => c.structure === 'ABS018'));
});

test('sin datos = desconocido, nunca compatible', () => {
  const r = checkMechanical({});
  assert.equal(r.status, 'desconocido');
  assert.equal(r.counts.compatible, 0);
});

test('incompatibilidades: formato, GPU larga, radiador sin banco, bahías', () => {
  const build = structuredClone(SYNTHETIC_MECHANICAL_FIXTURE);
  build.board.form = 'eatx';
  build.gpu.lengthMm = 400;
  build.radiator = { classMm: 280, face: 'superior', thicknessMm: 30, fanThicknessMm: 25 };
  build.drives.count35 = 5;
  const r = checkMechanical(build);
  assert.equal(r.status, 'incompatible');
  const byId = Object.fromEntries(r.checks.map(c => [c.id, c.status]));
  assert.equal(byId['formato-placa'], 'incompatible');
  assert.equal(byId['gpu-largo'], 'incompatible');
  assert.equal(byId['radiador'], 'incompatible');
  assert.equal(byId['bahias-35'], 'incompatible');
});

test('separadores: extra = riesgo de corto; sin posiciones = desconocido', () => {
  assert.equal(checkStandoffs([[0, 0]], [[0, 0], [50, 50]]).status, 'incompatible');
  assert.equal(checkStandoffs([[0, 0]], [[0.5, 0]]).status, 'compatible');
  assert.equal(checkStandoffs(null, [[0, 0]]).status, 'desconocido');
});

test('estimación no constriñe en compareLimit; cero unidades válido', () => {
  assert.equal(compareLimit(estimateDimension(400), 330).status, 'desconocido');
  assert.equal(compareLimit(0, 2, { allowZero: true }).status, 'compatible');
  assert.equal(compareLimit(3, 2).status, 'incompatible');
});
