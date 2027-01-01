// NS007 P0: montajes de referencia compatibles por chasis, validación
// dimensional antes del cableado, bend Nano 12V-2x6, volumen terminal
// limitado y secciones reales. Ejecutar: node --test test-ns007.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CABLE_SPECS, CHASSIS_LAYOUT, TERMINAL_EXEMPT_MM, cableCandidates,
  cableCollisionRadiusMm, cableConflict, cablePlan, layoutFor, partToParams,
  validateBuildDimensions, validateCableRoutes,
} from '../public/builder3d/adapter.js';
import { CHASSIS_PROFILES, checkChassisFit, referenceBuildFor } from '../public/builder3d/models.js';

const CHASSIS = Object.keys(CHASSIS_PROFILES);

function modelFor(chassisId, specOverrides = {}) {
  const reference = referenceBuildFor(chassisId);
  const parts = {};
  for (const [type, part] of Object.entries(reference.parts)) {
    const raw = structuredClone(part);
    Object.assign(raw.spec, specOverrides[type] ?? {});
    parts[type] = partToParams(raw);
  }
  return { reference, model: { parts } };
}

test('CHASSIS_LAYOUT y CHASSIS_PROFILES no divergen', () => {
  assert.deepEqual(Object.keys(CHASSIS_LAYOUT).sort(), [...CHASSIS].sort());
  for (const id of CHASSIS) {
    const profile = CHASSIS_PROFILES[id], layout = CHASSIS_LAYOUT[id];
    assert.equal(layout.slotYMm, profile.slot, id + ' slot');
    assert.equal(layout.shroudTopMm, profile.shroud, id + ' shroud');
    assert.equal(layout.boardForm, profile.form, id + ' boardForm');
    assert.equal(layout.psuForm, profile.psuType, id + ' psuForm');
    assert.equal(layout.maxGpuMm, profile.limits.gpu, id + ' maxGpu');
    assert.equal(layout.maxCoolerMm, profile.limits.cooler, id + ' maxCooler');
    assert.deepEqual(layout.psuBoxMm.centerMm, profile.psu.slice(0, 3), id + ' psu center');
    assert.deepEqual(layout.psuBoxMm.sizeMm, profile.psu.slice(3), id + ' psu size');
  }
  assert.equal(CHASSIS_LAYOUT.nano.maxCoolerMm, 128);
  assert.equal(CHASSIS_LAYOUT.nano.maxPsuLengthMm, 100);
});

test('montajes de referencia compatibles y cableados sin issues en los 6 chasis', () => {
  for (const id of CHASSIS) {
    const { reference, model } = modelFor(id);
    const fit = checkChassisFit(reference.profile, {
      gpuMm: reference.summary.gpuMm, coolerMm: reference.summary.coolerMm,
      boardForm: reference.summary.boardForm, psuType: reference.summary.psuType,
      psuLengthMm: reference.summary.psuLengthMm,
    });
    assert.deepEqual(fit, { ok: true, issues: [] }, id + ' checkChassisFit');
    const L = layoutFor(model);
    assert.deepEqual(validateBuildDimensions(model, L), { ok: true, issues: [] },
      id + ' validateBuildDimensions');
    const plan = cablePlan(model, L);
    assert.deepEqual(plan.incompatibilities, [], id + ' incompatibilities');
    assert.deepEqual(plan.omitted, [], id + ' omitted');
    assert.ok(plan.routes.length >= 14, id + ' routes ' + plan.routes.length);
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], id + ' cable issues');
    // Premium no debe romperse sin pasacables (Nano) ni perder el bend GPU.
    const premium = cablePlan(model, L, { mode: 'premium' });
    const premiumIssues = validateCableRoutes(model, L, premium.routes);
    assert.deepEqual(premiumIssues.filter(i => i.route.startsWith('gpu-power')), [],
      id + ' premium gpu-power');
    // Ninguna ruta retrocede sobre sí misma (filetes solapados).
    for (const route of plan.routes)
      for (let i = 2; i < route.pointsMm.length; i++) {
        const a = route.pointsMm[i - 1].map((v, k) => v - route.pointsMm[i - 2][k]);
        const b = route.pointsMm[i].map((v, k) => v - route.pointsMm[i - 1][k]);
        const dot = a.reduce((sum, v, k) => sum + v * b[k], 0) /
          (Math.hypot(...a) * Math.hypot(...b) || 1);
        assert.ok(dot > -0.5, id + ' ' + route.id + ' retrocede en el punto ' + i);
      }
  }
});

test('Nano referencia: cooler bajo 128, PSU SFX 100 y bend 12V-2x6 válido', () => {
  const { reference, model } = modelFor('nano');
  assert.ok(reference.summary.coolerMm <= 128);
  assert.equal(reference.summary.psuType, 'SFX');
  assert.equal(reference.summary.psuLengthMm, 100);
  const L = layoutFor(model);
  assert.deepEqual(L.psuBoxMm.sizeMm, [125, 100, 63.5]);
  const plan = cablePlan(model, L);
  const gpu = plan.routes.find(route => route.id === 'gpu-power-0-0');
  assert.ok(gpu, 'gpu-power presente, no omitida');
  assert.equal(gpu.minBendMm, 35);
  // Sale por la columna derecha de la jaula SFX (x=16): diámetro de
  // giro suficiente; desde la izquierda el bend medía 24 mm.
  assert.equal(gpu.connectors[0].posMm[0], 16);
  assert.deepEqual(validateCableRoutes(model, L, plan.routes)
    .filter(issue => issue.kind === 'bend'), []);
});

test('validación previa: Nano legacy no se cablea ni se deforma', () => {
  const { model } = modelFor('nano', {
    board: { form: 'ATX' }, cooler: { height: 155 },
    psu: { form: 'ATX', length: 150 },
  });
  const L = layoutFor(model);
  // La ATX se dibuja ATX orientada en la jaula, no encogida a SFX.
  assert.deepEqual(L.psuBoxMm.sizeMm, [150, 150, 86]);
  const kinds = validateBuildDimensions(model, L).issues.map(issue => issue.kind);
  for (const kind of ['board-form', 'cooler-height', 'psu-form', 'psu-length'])
    assert.ok(kinds.includes(kind), 'falta ' + kind + ' en ' + kinds);
  const plan = cablePlan(model, L);
  assert.deepEqual(plan.routes, []);
  assert.ok(plan.omitted.length > 0 &&
    plan.omitted.every(entry => entry.reason.startsWith('dimension:')));
  assert.ok(plan.incompatibilities.length >= 4);
});

test('incompatibilidad parcial omite solo las rutas dependientes', () => {
  const coolerOnly = modelFor('nano', { cooler: { height: 155 } }).model;
  let plan = cablePlan(coolerOnly, layoutFor(coolerOnly));
  assert.ok(plan.omitted.some(e => e.id === 'cooler-fan' &&
    e.reason === 'dimension:cooler-height' && /128/.test(e.detail)));
  assert.ok(plan.routes.some(route => route.id === 'gpu-power-0-0'));

  const psuOnly = modelFor('nano', { psu: { form: 'ATX', length: 150 } }).model;
  plan = cablePlan(psuOnly, layoutFor(psuOnly));
  for (const id of ['atx24', 'eps', 'gpu-power-0'])
    assert.ok(plan.omitted.some(e => e.id === id && e.reason.startsWith('dimension:psu-')),
      id + ' omitida por fuente');
  // front-panel además colisiona con la ATX que invade la jaula;
  // las rutas ajenas a la fuente siguen presentes.
  assert.ok(plan.routes.some(route => route.id === 'fan-rear'));

  const gpuOnly = modelFor('nano', { gpu: { length: 300 } }).model;
  plan = cablePlan(gpuOnly, layoutFor(gpuOnly));
  assert.ok(plan.omitted.some(e => e.id === 'gpu-power-0' &&
    e.reason === 'dimension:gpu-length'));

  // SFX-L comparte cara SFX: manda la longitud de la jaula (100).
  const sfxL = modelFor('nano', { psu: { form: 'SFX-L', length: 125 } }).model;
  assert.deepEqual(validateBuildDimensions(sfxL, layoutFor(sfxL)).issues
    .map(issue => issue.kind), ['psu-length']);
  const fit = checkChassisFit(CHASSIS_PROFILES.nano,
    { psuType: 'SFX-L', psuLengthMm: 125, coolerMm: 155 });
  assert.equal(fit.ok, false);
  assert.ok(fit.issues.some(issue => /jaula SFX/.test(issue)));
  assert.ok(fit.issues.some(issue => /128/.test(issue)));
});

test('volumen terminal: el anfitrión a mitad de ruta ya no queda exento', () => {
  assert.deepEqual(TERMINAL_EXEMPT_MM, { start: 18, end: 12 });
  const psu = { id: 'psu', minMm: [-50, -50, -50], maxMm: [50, 50, 50] };
  // Cruza la fuente a mitad de recorrido: con la exención antigua
  // (clearance 35+18/+12 sobre todo el sólido) esto pasaba.
  const crossing = {
    id: 'gpu-power-0-0', spec: 'gpu16', radiusMm: 5.4, connectorClearanceMm: 35,
    pointsMm: [[-100, 0, 0], [0, 0, 0], [100, 0, 0]],
    connectors: [
      { posMm: [-100, 0, 0], sizeMm: [20, 20, 20] },
      { posMm: [100, 0, 0], sizeMm: [20, 20, 20] },
    ],
  };
  assert.equal(cableConflict(crossing, [psu]), 'psu');
  // Inserción terminal dentro de la caja del conector: exenta.
  const terminal = {
    ...crossing, pointsMm: [[45, 0, 0], [80, 0, 0]],
    connectors: [{ posMm: [40, 0, 0], sizeMm: [30, 20, 20] },
      { posMm: [80, 0, 0], sizeMm: [20, 20, 20] }],
  };
  assert.equal(cableConflict(terminal, [psu]), null);
  // Mismo extremo, pero el contacto sale de la caja del conector.
  const outsideBox = {
    ...terminal, connectors: [{ posMm: [40, 40, 0], sizeMm: [20, 20, 20] },
      { posMm: [80, 0, 0], sizeMm: [20, 20, 20] }],
  };
  assert.equal(cableConflict(outsideBox, [psu]), 'psu');

  // En el validador, pasar a mitad de ruta por un conector ajeno
  // dentro de la fuente tampoco tapa el obstáculo.
  const { model } = modelFor('air');
  const L = layoutFor(model);
  const [pcx, pcy, pcz] = L.psuBoxMm.centerMm;
  const route = {
    id: 'eps', spec: 'eps', sectionMm: [16, 9], shape: 'mallado',
    radiusMm: 3.6, collisionRadiusMm: 4.5, minBendMm: 18, connectorClearanceMm: 12,
    pointsMm: [[pcx - 110, pcy, pcz], [pcx, pcy, pcz], [pcx + 110, pcy, pcz]],
    supports: [],
    connectors: [
      { posMm: [pcx - 110, pcy, pcz], sizeMm: [20, 20, 20] },
      { posMm: [pcx, pcy, pcz], sizeMm: [40, 40, 40] },
      { posMm: [pcx + 110, pcy, pcz], sizeMm: [20, 20, 20] },
    ],
  };
  const issues = validateCableRoutes(model, L, [route]);
  assert.ok(issues.some(issue => issue.kind === 'obstacle:psu'),
    JSON.stringify(issues));
});

test('secciones reales: radio de colisión desde la sección del mazo', () => {
  for (const [name, spec] of Object.entries(CABLE_SPECS)) {
    assert.ok(spec.sectionMm.every(v => v > 0), name + ' sección');
    assert.ok(spec.sectionMm[0] >= spec.sectionMm[1], name + ' ancho >= grosor');
    if (spec.shape === 'plano') assert.ok(spec.sectionMm[1] < spec.sectionMm[0], name);
    if (spec.shape === 'redondo') assert.equal(spec.sectionMm[0], spec.sectionMm[1], name);
  }
  // Un hilo: manda el semigrosor real si supera al tubo dibujado.
  assert.equal(cableCollisionRadiusMm({ spec: 'eps', radiusMm: 3.6 }), 4.5);
  assert.equal(cableCollisionRadiusMm({ spec: 'hose', radiusMm: 5.4 }), 5.5);
  assert.equal(cableCollisionRadiusMm({ spec: 'gpu16', radiusMm: 5.4 }), 5.4);
  assert.equal(cableCollisionRadiusMm({ spec: 'usb3', radiusMm: 4.2 }), 4.2);
  // Por hilos: la sección es del conjunto, cada hilo lleva su radio.
  assert.equal(cableCollisionRadiusMm({ spec: 'atx24', radiusMm: 2.7 }), 2.7);
  assert.equal(cableCollisionRadiusMm({ spec: 'pcie8', radiusMm: 3.1 }), 3.1);
  const { model } = modelFor('air');
  const plan = cablePlan(model, layoutFor(model));
  assert.equal(plan.routes.find(r => r.id === 'eps').collisionRadiusMm, 4.5);
  assert.ok(plan.routes.every(r => r.collisionRadiusMm >= r.radiusMm));
});

test('sockets dentro de la cara real aunque la fuente sea menor', () => {
  const { model } = modelFor('air', { psu: { form: 'SFX', length: 100 } });
  const L = layoutFor(model);
  assert.deepEqual(L.psuBoxMm.sizeMm, [125, 63.5, 100]);
  const [pcx] = L.psuBoxMm.centerMm, [psx] = L.psuBoxMm.sizeMm;
  for (const route of cableCandidates(model, L))
    for (const connector of route.connectors ?? [])
      if (route.id.startsWith('atx24') || route.id === 'eps')
        assert.ok(Math.abs(connector.posMm[0] - pcx) <= psx / 2,
          route.id + ' socket fuera de la fuente');
  // Y la forma incompatible se documenta antes de cablear.
  assert.ok(validateBuildDimensions(model, L).issues
    .some(issue => issue.kind === 'psu-form'));
});
