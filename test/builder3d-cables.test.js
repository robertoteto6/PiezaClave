// No-intersección del cableado: cableRoutes (adapter.js) es la misma
// geometría que dibuja components.js; aquí se muestrea cada ruta y se
// comprueba que no atraviesa gráfica, RAM, placa, cristal, paneles ni
// ventiladores, que nace/muere en conectores y que va apoyada/guiada.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  selectionToModel, layoutFor, fanPlacements, fanObstacleBoxes,
  cableRoutes, shroudSlots, planCables, cableConflict, cableObstacles, cablePlan, validateCableRoutes,
  cableCandidates, cablePathsTouch,
} from '../public/builder3d/adapter.js';

const part = (id, type, model, spec) => ({ id, type, model, spec });
function modelFor({ form = 'ATX', gpu, cooler, ramModules = 2, ramH = 44, ssd = 'NVMe 2280', modular = 'modular', exact = false }) {
  const parts = {
    cpu: part('c', 'cpu', 'CPU AM5', { socket: 'AM5' }),
    gpu: gpu ? part('g', 'gpu', gpu.model ?? 'GPU', gpu.spec) : null,
    board: part('b', 'board', 'Placa', { form, socket: 'AM5', memory: 'DDR5', dimmSlots: 4, sataPorts: 4 }),
    ram: part('r', 'ram', 'RAM RGB', { memory: 'DDR5', moduleCount: ramModules, heightMm: ramH, capacityGb: 32 }),
    ssd: part('s', 'ssd', 'SSD', { storage: ssd, capacity: '1 TB' }),
    psu: part('p', 'psu', 'Fuente', { watts: 750, form: 'ATX', length: 140, modular }),
    case: part('k', 'case', 'Caja Mesh', { forms: ['ATX', 'mATX', 'Mini-ITX'], maxGpu: 405, maxCooler: 170, radiatorMounts: { front: [240, 360], top: [240, 360] },
      ...(exact ? { enclosureDims: { widthMm: 230, heightMm: 470, depthMm: 465 } } : {}) }),
    cooler: part('h', 'cooler', 'Cooler', cooler),
  };
  const selection = Object.fromEntries(Object.keys(parts).map(k => [k, parts[k] ? k : '-']));
  return selectionToModel(selection, id => parts[id]);
}
const GPUS = [
  { spec: { length: 249, height: 126, thickness: 50.6, connector: '16-pin' } },
  { spec: { length: 330, height: 140, thickness: 62, connector: '2x8-pin' } },
  { spec: { length: 200, height: 110, thickness: 40, connector: '8-pin' } },
  { spec: { length: 405, height: 150, thickness: 70, connector: '3x8-pin' } },
  null,
];
const COOLERS = [
  { height: 158 },
  { radiatorClass: 240, radiatorLength: 277, radiatorWidth: 120, radiatorThickness: 27, radiatorFanThickness: 25 },
  { radiatorClass: 360, radiatorLength: 397, radiatorWidth: 120, radiatorThickness: 27, radiatorFanThickness: 25 },
];
const distToBox = (p, b) => Math.hypot(
  Math.max(b.minMm[0] - p[0], 0, p[0] - b.maxMm[0]),
  Math.max(b.minMm[1] - p[1], 0, p[1] - b.maxMm[1]),
  Math.max(b.minMm[2] - p[2], 0, p[2] - b.maxMm[2]));

function checkModel(model, label) {
  const L = layoutFor(model);
  const routes = cableRoutes(model, L);
  assert.ok(routes.length >= 8, label + ': rutas presentes');
  const obstacles = fanObstacleBoxes(model, L).filter(b => b.id !== 'psu-shroud');
  const fans = fanPlacements(model, L).map(f => ({
    id: 'fan:' + f.id, owner: f.owner, minMm: f.minMm, maxMm: f.maxMm,
  }));
  const slots = shroudSlots(model, L);
  for (const route of routes) {
    const pts = route.pointsMm;
    assert.ok(pts.length > 4, `${label} ${route.id}: ruta densificada`);
    // Longitud de arco para eximir la zona de inserción en conectores.
    const arc = [0];
    for (let i = 1; i < pts.length; i++)
      arc.push(arc[i - 1] + Math.hypot(...pts[i].map((v, j) => v - pts[i - 1][j])));
    const total = arc[arc.length - 1];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      // Dentro de la envolvente ilustrativa (sin salir por el cristal).
      assert.ok(p[0] - route.radiusMm > -L.shell.widthMm / 2 + 6,
        `${label} ${route.id}: toca el cristal en ${p.map(v => Math.round(v))}`);
      assert.ok(p[1] + route.radiusMm < L.shell.heightMm - 4, `${label} ${route.id}: toca la tapa`);
      if (arc[i] < 34 || total - arc[i] < 34) continue; // inserción en conector
      for (const b of [...obstacles, ...fans]) {
        // El cable de un ventilador nace en su marco; la bomba/torre
        // comparten zona con su ventilador. El resto debe librar todo.
        if (b.id.startsWith('fan:') && (
          (route.id === 'fan-rear' && b.id === 'fan:case-rear') ||
          (route.id.startsWith('fan-front') && b.id.startsWith('fan:case-front')) ||
          (route.id === 'aio-fans' && b.id.startsWith('fan:aio-')) ||
          (route.id === 'cooler-fan' && b.id.startsWith('fan:cooler-')) ||
          (route.id === 'aio-pump' && b.id.startsWith('fan:cooler-')))) continue;
        const d = distToBox(p, b);
        assert.ok(d >= route.radiusMm - 0.6,
          `${label} ${route.id} atraviesa ${b.id} en ${p.map(v => Math.round(v))} (dist ${d.toFixed(1)} < r ${route.radiusMm})`);
      }
      // Cruce del plano del cubrefuente solo por sus ranuras.
      if (i > 0) {
        const q = pts[i - 1];
        if ((q[1] - L.shroudTopMm) * (p[1] - L.shroudTopMm) < 0) {
          const t = (L.shroudTopMm - q[1]) / (p[1] - q[1]);
          const x = q[0] + (p[0] - q[0]) * t, z = q[2] + (p[2] - q[2]) * t;
          assert.ok(slots.some(s => Math.abs(x - s.centerXMm) <= s.sizeXMm / 2 &&
            Math.abs(z - s.centerZMmm) <= s.sizeZMmm / 2),
            `${label} ${route.id} cruza el cubrefuente fuera de ranura en x=${Math.round(x)} z=${Math.round(z)}`);
        }
      }
    }
  }
  return routes;
}

test('cableado sin intersecciones en la matriz de formatos', () => {
  let combos = 0;
  for (const form of ['ATX', 'mATX', 'Mini-ITX'])
    for (const gpu of GPUS)
      for (const cooler of COOLERS) {
        checkModel(modelFor({ form, gpu, cooler }), `${form}/${gpu?.spec.connector ?? 'sin-gpu'}/${cooler.radiatorClass ?? 'aire'}`);
        combos++;
      }
  assert.equal(combos, 45);
});

test('cableado SATA, fuente no modular y RAM de 4 módulos', () => {
  checkModel(modelFor({ gpu: GPUS[0], cooler: COOLERS[0], ssd: 'SATA 2.5' }), 'sata25');
  checkModel(modelFor({ gpu: GPUS[1], cooler: COOLERS[2], ssd: 'SATA 3.5', ramModules: 4, ramH: 52 }), 'sata35-ram4');
  checkModel(modelFor({ gpu: GPUS[2], cooler: COOLERS[1], modular: 'no modular' }), 'no-modular');
});

test('cada cable principal tiene conectores en ambos extremos y apoyos', () => {
  const model = modelFor({ gpu: GPUS[1], cooler: COOLERS[2], ssd: 'SATA 2.5' });
  const routes = cableRoutes(model, layoutFor(model));
  const byId = id => routes.find(r => r.id === id);
  for (const id of ['atx24-0', 'eps', 'gpu-power-0-0', 'gpu-power-1-0', 'sata-power', 'sata-data',
    'front-panel-0', 'fan-rear', 'fan-front-0', 'aio-pump', 'aio-fans']) {
    const r = byId(id);
    assert.ok(r, id + ' existe');
    assert.ok(r.connectors.length >= 2, id + ' conector en ambos extremos');
    assert.ok(r.supports.length >= 1, id + ' con clip/brida/peine');
  }
  // Subida PCIe apoyada: emerge de la ranura bajo el conector y sube en
  // vertical (sin vano diagonal colgando), con brida y dos peines.
  const L = layoutFor(model);
  for (const id of ['gpu-power-0-0', 'gpu-power-1-0']) {
    const route = byId(id);
    assert.ok(route.supports.length >= 3, id + ' brida + peines en la subida');
    const rise = route.pointsMm.filter(pt => pt[1] > L.shroudTopMm + 8 && pt[1] < L.gpuSlotYMm + 10);
    assert.ok(rise.length >= 3, id + ' tramo vertical sobre el cubrefuente');
    const zs = rise.map(pt => pt[2]), xs = rise.map(pt => pt[0]);
    assert.ok(Math.max(...zs) - Math.min(...zs) <= 14,
      id + ' subida vertical: deriva z ' + Math.round(Math.max(...zs) - Math.min(...zs)) + ' mm');
    assert.ok(Math.max(...xs) - Math.min(...xs) <= 14, id + ' subida pegada a la cara lateral');
  }
});

test('un cruce entre muestras, una tangencia y un extremo ocupado se rechazan', () => {
  const box = { id: 'tabique', minMm: [4, -1, -1], maxMm: [4.1, 1, 1] };
  const collision = (a, b) => cableConflict({ id: 'test', pointsMm: [a, b], radiusMm: 2 }, [box]);
  assert.equal(collision([0, 0, 0], [10, 0, 0]), 'tabique');
  assert.equal(collision([0, 3, 0], [10, 3, 0]), 'tabique');
  assert.equal(collision([4, 0, 0], [20, 0, 0]), 'tabique');
  assert.equal(collision([0, 3.01, 0], [10, 3.01, 0]), null);
  assert.equal(collision([NaN, 4, 0], [9, 5, 0]), 'invalid');
});

test('mazos completos y mangueras respetan la envolvente incluso en los extremos', () => {
  for (const form of ['ATX', 'mATX', 'Mini-ITX']) for (const gpu of GPUS)
    for (const cooler of COOLERS) for (const lengthMm of [125, 160, 200]) {
      const m = modelFor({ form, gpu, cooler, ramModules: 4, ramH: 58,
        modular: lengthMm === 125 ? 'no modular' : 'modular' });
      m.parts.psu.dims.lengthMm = lengthMm;
      const L = layoutFor(m), solids = cableObstacles(m, L);
      const { routes, omitted } = planCables(m, L);
      assert.ok(routes.length >= 5);
      assert.equal(routes.filter(r => r.fittings).length, cooler.radiatorClass ? 2 : 0);
      assert.ok(!routes.some(r => r.id.startsWith('gpu-')) || gpu);
      assert.ok(omitted.every(o => o.reason && o.id));
      for (const route of routes) {
        assert.equal(cableConflict(route, solids), null, route.id);
        for (const p of route.pointsMm) assert.ok(p.every(Number.isFinite));
      }
    }
});

test('la malla final conserva todos los centros tras la interpolación', async () => {
  const { guidedTube } = await import('../public/builder3d/components.js');
  const model = modelFor({ gpu: GPUS[1], cooler: COOLERS[2] }), l = layoutFor(model);
  const routes = cableRoutes(model, l);
  for (const level of ['alta', 'baja']) {
    routes.forEach((route, i) => {
      const geometry = guidedTube(route.pointsMm, route.radiusMm, level);
      const { radialSegments: n } = geometry.parameters, pos = geometry.attributes.position;
      assert.equal(pos.count, routes[i].pointsMm.length * (n + 1));
      routes[i].pointsMm.forEach((p, k) => {
        for (let j = 0; j < n; j++) {
          const index = k * (n + 1) + j;
          const d = Math.hypot(...p.map((v, axis) => pos.getComponent(index, axis) * 1000 - v));
          assert.ok(Math.abs(d - routes[i].radiusMm) < .001);
        }
      });
      geometry.dispose();
    });
  }
});

test('sin caja ni fuente no se añaden terminales de chasis o de alimentación', () => {
  const model = modelFor({ gpu: GPUS[1], cooler: COOLERS[0] });
  model.parts.case = model.parts.psu = null;
  assert.ok(cableRoutes(model, layoutFor(model)).every(r => r.id === 'cooler-fan'));
});

test('validateCableRoutes: sin cristal/tapa/ranuras ni extremos flotantes en la matriz', () => {
  for (const form of ['ATX', 'mATX', 'Mini-ITX']) for (const gpu of GPUS.slice(0, 3))
    for (const cooler of COOLERS) {
      const m = modelFor({ form, gpu, cooler, ramModules: 4, ramH: 58 });
      const L = layoutFor(m);
      const issues = validateCableRoutes(m, L)
        .filter(i => ['glass', 'top-panel', 'shroud', 'connector-start', 'connector-end'].includes(i.kind));
      assert.deepEqual(issues, [], form + ' ' + gpu + ' ' + JSON.stringify(cooler));
    }
});

test('cablePlan omite con motivo lo no documentado', () => {
  const m = modelFor({ gpu: GPUS[1], cooler: COOLERS[0] });
  m.parts.board.sataPorts = 0;
  m.parts.ssd = { kind: 'sata25', dims: { lengthMm: 100, widthMm: 70, thicknessMm: 7 } };
  const plan = cablePlan(m, layoutFor(m));
  assert.ok(!plan.routes.some(r => r.id === 'sata-data'));
  assert.ok(plan.omitted.some(o => o.id === 'sata-data'));
  const m2 = modelFor({ gpu: GPUS[1], cooler: COOLERS[0] });
  m2.parts.psu = null;
  assert.ok(cablePlan(m2, layoutFor(m2)).omitted.some(o => o.id === 'psu-cables'));
});

test('front-panel, fan-front y cooler-fan se rutean en todos los formatos', () => {
  // Regresión Night Shift 002: en mATX/Mini-ITX estas rutas se omitían por
  // gpu-body/tower; ahora llegan bajo/sobre la gráfica y rodeando la torre.
  for (const form of ['ATX', 'mATX', 'Mini-ITX'])
    for (const gpu of GPUS.slice(0, 4))
      for (const cooler of COOLERS) {
        const m = modelFor({ form, gpu, cooler, ramModules: 4, ramH: 58 });
        const L = layoutFor(m), { routes, omitted } = planCables(m, L);
        assert.deepEqual(omitted, [], form + ' sin omisiones: ' + JSON.stringify(omitted));
        for (const prefix of ['front-panel-0', 'fan-front-0'])
          assert.ok(routes.some(r => r.id === prefix), form + ' ' + prefix);
        const issues = validateCableRoutes(m, L)
          .filter(i => !i.kind.startsWith('bend'));
        assert.deepEqual(issues, [], form + ' ' + JSON.stringify(issues.slice(0, 3)));
      }
});

test('AIO360 con poco margen lateral entra bajo el banco superior sin cruces', () => {
  const model = modelFor({ gpu: GPUS[0], cooler: COOLERS[2], ramModules: 4, ramH: 40, exact: true });
  const layout = layoutFor(model);
  for (const mode of ['standard', 'premium']) {
    const plan = planCables(model, layout, { mode });
    const hoses = plan.routes.filter(route => route.id.startsWith('hose-'));
    assert.equal(hoses.length, 2, mode);
    assert.deepEqual(validateCableRoutes(model, layout, hoses), [], mode);
    for (const [i, hose] of hoses.entries()) {
      assert.deepEqual(hose.pointsMm[0], hose.fittings[0], mode);
      assert.deepEqual(hose.pointsMm.at(-1), hose.fittings[1], mode);
      for (const other of plan.routes.filter(route => route !== hose))
        assert.ok(!cablePathsTouch(hose, other), `${mode}: hose-${i} cruza ${other.id}`);
    }
  }
});

test('el último giro EPS conserva sus terminales y no añade cruces', () => {
  const gpu = { spec: { length: 316, height: 110, thickness: 55, connector: '16-pin' } };
  const model = modelFor({ gpu, cooler: COOLERS[2], ramModules: 4, ramH: 40, exact: true });
  const layout = layoutFor(model);
  for (const mode of ['standard', 'premium']) {
    const original = new Map(cableCandidates(model, layout, mode).map(r => [r.id, r]));
    const plan = planCables(model, layout, { mode });
    const eps = plan.routes.find(r => r.id === 'eps');
    assert.ok(eps, mode);
    assert.deepEqual(eps.connectors, original.get('eps').connectors, mode);
    assert.deepEqual(validateCableRoutes(model, layout, [eps]), [], mode);
    for (const other of plan.routes.filter(r => r !== eps)) {
      if (cablePathsTouch(eps, other))
        assert.ok(cablePathsTouch(original.get('eps'), original.get(other.id)),
          `${mode}: EPS cruza ${other.id}`);
    }
  }
});

test('codo gpu-power triple 316 en caja exacta: sin bend ni omisiones', () => {
  // Regresión Night Shift 003: AIO 240 + triple 316 (16 pines) en la
  // caja GLB exacta dejaba un codo de ~7 mm en el ápice sobre la GPU
  // frente a los 9,2 mm del validador (5,4 × 1,7). El arco
  // semielíptico de subida/entrada lo resuelve sin desactivar el
  // validador ni forzar la ruta: cero issues completos, no solo bend.
  const gpu316 = { spec: { length: 316, height: 110, thickness: 55, connector: '16-pin' } };
  for (const gpu of [GPUS[0], gpu316, GPUS[1]])
    for (const cooler of COOLERS) {
      const m = modelFor({ gpu, cooler, ramModules: 4, ramH: 40, exact: true });
      const L = layoutFor(m), label = gpu.spec.length + '/' + (cooler.radiatorClass ?? 'torre');
      assert.deepEqual(planCables(m, L).omitted, [], label + ' sin omisiones');
      assert.deepEqual(validateCableRoutes(m, L), [], label + ' sin issues (bend incluido)');
    }
  // RAM alta en la misma caja: la ruta GPU sigue presente y sin codo
  // (las mangueras AIO ya se omitían por ram-0 antes de este cambio).
  const tall = modelFor({ gpu: gpu316, cooler: COOLERS[1], ramModules: 4, ramH: 58, exact: true });
  const tallL = layoutFor(tall);
  assert.ok(planCables(tall, tallL).routes.some(r => r.id === 'gpu-power-0-0'));
  assert.deepEqual(validateCableRoutes(tall, tallL).filter(i => i.route.startsWith('gpu-power')), []);
  // Triple 316 en caja genérica, los tres formatos y RAM alta: el
  // mismo arco deja el codo por encima del umbral sin omisiones.
  for (const form of ['ATX', 'mATX', 'Mini-ITX'])
    for (const cooler of COOLERS) {
      const m = modelFor({ form, gpu: gpu316, cooler, ramModules: 4, ramH: 58 });
      const L = layoutFor(m), label = form + '/' + (cooler.radiatorClass ?? 'torre');
      assert.deepEqual(planCables(m, L).omitted, [], label + ' sin omisiones');
      assert.deepEqual(validateCableRoutes(m, L)
        .filter(i => i.kind === 'bend' && i.route.startsWith('gpu-power')), [], label + ' sin codo GPU');
    }
});
