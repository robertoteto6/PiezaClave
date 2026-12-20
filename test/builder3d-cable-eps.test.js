// Cable EPS «chueco» (captura de Gabi 16/12): el tramo superior hacía
// un bucle ondulado sobre placa/RAM por la caída aplicada a cada tramo
// entre waypoints guía y la subida previa al conector. Regresión: el
// EPS superior va recto y apoyado en clips en los 6 chasis, y ninguna
// ruta de referencia ondula (reversión vertical con ambos dy grandes).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  cablePlan, layoutFor, partToParams, validateCableRoutes,
} from '../public/builder3d/adapter.js';
import { CHASSIS_PROFILES, referenceBuildFor } from '../public/builder3d/models.js';

function modelFor(chassisId) {
  const reference = referenceBuildFor(chassisId);
  const parts = {};
  for (const [type, part] of Object.entries(reference.parts))
    parts[type] = partToParams(structuredClone(part));
  return { parts };
}

test('EPS superior recto, pegado a bandeja y con clips sobre la ruta', () => {
  for (const id of Object.keys(CHASSIS_PROFILES)) {
    const model = modelFor(id);
    const L = layoutFor(model);
    const plan = cablePlan(model, L);
    assert.deepEqual(plan.omitted, [], id + ' omitted');
    assert.deepEqual(validateCableRoutes(model, L, plan.routes), [], id + ' issues');
    const eps = plan.routes.find(r => r.id === 'eps');
    assert.ok(eps, id + ' eps presente');
    const boardTop = L.boardBottomMm + model.parts.board.dims.heightMm;
    const topRunY = Math.min(boardTop + 18, L.shell.heightMm - 30);
    // Tramo superior: puntos a la altura del recorrido sobre la placa.
    const top = eps.pointsMm.filter(p => p[1] >= topRunY - 1);
    assert.ok(top.length >= 4, id + ' tramo superior ' + top.length);
    const ys = top.map(p => p[1]), xs = top.map(p => p[0]);
    assert.ok(Math.max(...ys) - Math.min(...ys) <= 1.5,
      id + ' EPS ondula en y: ' + (Math.max(...ys) - Math.min(...ys)).toFixed(1) + ' mm');
    assert.ok(Math.max(...xs) - Math.min(...xs) <= 12,
      id + ' EPS deriva en x: ' + (Math.max(...xs) - Math.min(...xs)).toFixed(1) + ' mm');
    // Sin subida por encima del recorrido antes de bajar al conector.
    assert.ok(Math.max(...eps.pointsMm.map(p => p[1])) <= topRunY + 1.5,
      id + ' EPS sube sobre el recorrido');
    // Clips del tramo superior sobre la ruta real, no flotantes.
    const topClips = eps.supports.filter(s => s.kind === 'clip' && s.posMm[1] >= topRunY - 1);
    assert.ok(topClips.length >= 2, id + ' clips superiores ' + topClips.length);
    for (const clip of topClips) {
      const d = Math.min(...eps.pointsMm.map(p =>
        Math.hypot(p[0] - clip.posMm[0], p[1] - clip.posMm[1], p[2] - clip.posMm[2])));
      assert.ok(d <= 2, id + ' clip a ' + d.toFixed(1) + ' mm de la ruta');
      assert.ok(L.trayXMm - clip.posMm[0] > 4 && L.trayXMm - clip.posMm[0] < 72,
        id + ' clip sin pata posible a la bandeja');
    }
  }
});

test('ninguna ruta de referencia ondula por caída entre waypoints', () => {
  for (const id of Object.keys(CHASSIS_PROFILES)) {
    const model = modelFor(id);
    const L = layoutFor(model);
    for (const mode of ['standard', 'premium']) {
      const plan = cablePlan(model, L, { mode });
      for (const route of plan.routes)
        for (let i = 1; i < route.pointsMm.length - 1; i++) {
          const dy1 = route.pointsMm[i][1] - route.pointsMm[i - 1][1];
          const dy2 = route.pointsMm[i + 1][1] - route.pointsMm[i][1];
          assert.ok(!(dy1 * dy2 < 0 && Math.abs(dy1) > 2.5 && Math.abs(dy2) > 2.5),
            id + ' ' + mode + ' ' + route.id + ' ondula en el punto ' + i +
            ' dy ' + dy1.toFixed(1) + '->' + dy2.toFixed(1));
        }
    }
  }
});

test('manga de clip abraza el tubo único y sin lengüeta suelta', () => {
  const components = readFileSync(
    new URL('../public/builder3d/components.js', import.meta.url), 'utf8');
  assert.match(components, /const isBundle = \/\^\(atx24\|front-panel\|gpu-power\)\//);
  assert.match(components, /: route\.radiusMm \+ 1\.6;/);
  assert.match(components, /if \(support\.kind === 'velcro'\) \{\s*\n\s*\/\/ Costura solo en la brida/);
});
