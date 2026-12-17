// Defecto GPU blanca: terminales flotando sobre los puertos.
// El terminal debe asentarse en el puerto renderizado (GLB o
// procedural): inserción dentro del socket, huella contenida,
// cable continuo hasta la carcasa y peines en contacto.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cablePlan, gpuPowerPorts, gpuTerminalSeat, layoutFor, partToParams, validateCableRoutes } from '../public/builder3d/adapter.js';
import { referenceBuildFor } from '../public/builder3d/models.js';

function premiumModel() {
  const reference = referenceBuildFor('max');
  const parts = {};
  for (const [type, part] of Object.entries(reference.parts)) {
    const raw = structuredClone(part);
    if (type === 'gpu') Object.assign(raw.spec,
      { length: 330, height: 140, thickness: 62, connector: '2x8-pin' });
    parts[type] = partToParams(raw);
  }
  return { parts };
}
// Puerto real medido en gpu_3fan-330__blanco LOD0/LOD1: anclas
// locales x=111/143 mm, socket z=-31..-11,5 -> asiento superior
// slot+19,5, huella 15 x 25,5 mm por toma.
function whiteGlbPorts(model, L) {
  const generic = gpuPowerPorts(model.parts.gpu, L);
  return generic.map((p, i) => ({ kind: p.kind,
    centerMm: [p.centerMm[0], L.gpuSlotYMm, p.centerMm[2] - 3.25],
    socketTopMm: L.gpuSlotYMm + 19.5, footprintMm: [15, 25.5],
    source: 'glb:gpu_3fan-330__blanco' }));
}

test('terminal GPU asentado en puerto GLB sin flotar ni sobresalir', () => {
  const model = premiumModel(), L = layoutFor(model);
  const ports = whiteGlbPorts(model, L);
  const plan = cablePlan(model, L, { renderedPorts: { gpu: ports } });
  const gpuRoutes = plan.routes.filter(r => r.id.startsWith('gpu-power'));
  assert.ok(gpuRoutes.length >= 2, 'rutas GPU presentes');
  assert.deepEqual(validateCableRoutes(model, L, plan.routes)
    .filter(i => i.route.startsWith('gpu-power')), []);
  for (const [i, port] of ports.entries()) {
    const route = gpuRoutes.find(r => r.id === `gpu-power-${i}-0`);
    const terminal = route.connectors.at(-1);
    assert.equal(terminal.portSource, 'glb:gpu_3fan-330__blanco');
    // Inserción: la base entra 8 mm en el socket, sin hueco.
    assert.equal(terminal.posMm[1] - terminal.sizeMm[1] / 2,
      port.socketTopMm - 8);
    // Huella contenida en la del puerto renderizado.
    assert.ok(terminal.sizeMm[0] <= port.footprintMm[0]);
    assert.ok(terminal.sizeMm[2] <= port.footprintMm[1]);
    assert.equal(terminal.posMm[0], port.centerMm[0]);
    assert.equal(terminal.posMm[2], port.centerMm[2]);
    // Continuidad: el cable termina dentro de la carcasa.
    const end = route.pointsMm.at(-1);
    assert.ok(Math.abs(end[1] - (terminal.posMm[1] + terminal.sizeMm[1] / 2)) <= 2.5,
      'extremo del cable en la carcasa');
    // Peines proporcionados y sobre el mazo (contacto, no estrella).
    // NS019 ciclo12: el peine va centrado en el eje entre hebras
    // (bundleCenter), así que su centro dista media separación
    // (3,6 mm) de cada hebra: contacto = dentro del radio de hebra
    // +1, no pegado al centro de la hebra 0 como antes.
    for (const sup of route.supports.filter(s => s.kind === 'comb')) {
      assert.ok(sup.widthMm <= 24, 'peine proporcionado');
      const d = Math.min(...route.pointsMm.map(p =>
        Math.hypot(p[0] - sup.posMm[0], p[1] - sup.posMm[1], p[2] - sup.posMm[2])));
      assert.ok(d < route.radiusMm + 1, 'peine en contacto con el mazo');
    }
  }
});

test('procedural y GLB dan asientos distintos: se recalcula al sustituir', () => {
  const model = premiumModel(), L = layoutFor(model);
  const proc = gpuPowerPorts(model.parts.gpu, L).map(gpuTerminalSeat);
  const glb = gpuPowerPorts(model.parts.gpu, L, whiteGlbPorts(model, L))
    .map(gpuTerminalSeat);
  assert.notDeepEqual(proc.map(s => s.posMm), glb.map(s => s.posMm));
  for (const seat of [...proc, ...glb])
    assert.equal(seat.insertionMm, 8);
  // Puerto renderizado incompatible (tipo distinto) no se acepta.
  const bad = gpuPowerPorts(model.parts.gpu, L,
    whiteGlbPorts(model, L).map(p => ({ ...p, kind: '16-pin' })));
  assert.ok(bad.every(p => p.source === 'procedural'));
});

test('HUD de holguras desde límites del motor, sin valores manuales', async () => {
  const { clearanceHud } = await import('../public/builder3d/adapter.js');
  const model = premiumModel();
  model.parts.case.limits = { maxGpuMm: 320, maxGpuHeightMm: 150, maxPsuMm: 200 };
  const rows = clearanceHud(model);
  const gpu = rows.find(r => r.label.includes('largo'));
  assert.equal(gpu.state, 'conflict'); // 330 > 320
  assert.equal(gpu.marginMm, -10);
  assert.ok(rows.every(r => !/GLB|procedural|LOD|mesh/i.test(r.text)));
});
