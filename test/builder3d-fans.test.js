import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  selectionToModel, layoutFor, fanPlacements, fanObstacleBoxes,
} from '../public/builder3d/adapter.js';

// Regresión de clipping (captura de Gabi, PR #341): en mATX el socket
// quedaba a 18 mm del slot PCIe y el ventilador de la torre atravesaba
// la gráfica. Las posiciones que dibuja components.js salen de
// fanPlacements, así que comprobar sus cajas envolventes contra GPU,
// RAM, placa, cristal y paneles comprueba lo que se ve.
const part = (id, type, model, spec) => ({ id, type, brand: 'Marca', model, reference: id, spec });

function modelFor({ form = 'mATX', cooler, gpu = {}, ram = {}, mounts } = {}) {
  const parts = {
    cpu: part('cpu', 'cpu', 'CPU', { socket: 'AM5' }),
    gpu: part('gpu', 'gpu', 'GPU Triple', {
      length: gpu.length ?? 249, height: gpu.height ?? 126,
      thickness: gpu.thickness ?? 50.6, connector: gpu.connector ?? '16-pin',
    }),
    board: part('board', 'board', 'Placa', {
      socket: 'AM5', memory: 'DDR5', form, dimmSlots: 4, nvmeSlots: 2, sataPorts: 4,
    }),
    ram: part('ram', 'ram', 'Kit RAM', {
      memory: 'DDR5', moduleCount: ram.count ?? 2, heightMm: ram.heightMm ?? 34.9,
    }),
    ssd: part('ssd', 'ssd', 'SSD', { storage: 'NVMe 2280' }),
    psu: part('psu', 'psu', 'Fuente 750 W', { watts: 750, form: 'ATX', length: 140, modular: 'modular' }),
    case: part('case', 'case', 'Caja', {
      forms: ['ATX', 'mATX', 'Mini-ITX'], maxGpu: 405, maxCooler: 170, maxPsu: 170,
      radiatorMounts: mounts ?? { top: [240, 280, 360], front: [240, 360] },
    }),
    cooler,
  };
  const byId = new Map(Object.values(parts).map(p => [p.id, p]));
  return selectionToModel(
    Object.fromEntries(Object.entries(parts).map(([type, p]) => [type, p.id])),
    id => byId.get(id));
}

const COOLERS = {
  torre158: part('c1', 'cooler', 'Torre 158', { sockets: ['AM5'], height: 158 }),
  torre120: part('c2', 'cooler', 'Torre 120', { sockets: ['AM5'], height: 120 }),
  bajo47: part('c3', 'cooler', 'Perfil bajo 47', { sockets: ['AM5'], height: 47 }),
  aio240: part('c4', 'cooler', 'AIO 240', {
    sockets: ['AM5'], radiatorClass: 240, radiatorLength: 277, radiatorWidth: 120,
    radiatorThickness: 27, radiatorFanThickness: 25,
  }),
  aio280: part('c5', 'cooler', 'AIO 280', {
    sockets: ['AM5'], radiatorClass: 280, radiatorLength: 317, radiatorWidth: 140,
    radiatorThickness: 27, radiatorFanThickness: 25,
  }),
  aio360: part('c6', 'cooler', 'AIO 360', {
    sockets: ['AM5'], radiatorClass: 360, radiatorLength: 397, radiatorWidth: 120,
    radiatorThickness: 27, radiatorFanThickness: 25,
  }),
};

const intersects = (a, b) => [0, 1, 2].every(i =>
  a.minMm[i] < b.maxMm[i] - .01 && a.maxMm[i] > b.minMm[i] + .01);

function assertNoClipping(model, label) {
  const layout = layoutFor(model);
  const fans = fanPlacements(model, layout);
  const obstacles = fanObstacleBoxes(model, layout);
  assert.ok(fans.length >= 5, label + ': hay ventiladores colocados');
  for (const fan of fans) {
    for (const obstacle of obstacles) {
      if (fan.owner === obstacle.owner) continue;
      // El ventilador de la fuente vive bajo el cubrefuente por diseño.
      if (fan.id === 'psu' && obstacle.id === 'psu-shroud') continue;
      assert.ok(!intersects(fan, obstacle),
        `${label}: ${fan.id} intersecta ${obstacle.id} ` +
        `(fan ${fan.minMm.map(Math.round)}..${fan.maxMm.map(Math.round)}, ` +
        `obstáculo ${obstacle.minMm.map(Math.round)}..${obstacle.maxMm.map(Math.round)})`);
    }
    for (const other of fans) {
      if (other.id <= fan.id) continue;
      assert.ok(!intersects(fan, other), `${label}: ${fan.id} intersecta ${other.id}`);
    }
    // Dentro de la envolvente ilustrativa, sin salir por el cristal.
    assert.ok(fan.minMm[0] > -layout.shell.widthMm / 2, label + ': ' + fan.id + ' sale por el cristal');
    assert.ok(fan.maxMm[1] < layout.shell.heightMm, label + ': ' + fan.id + ' toca la tapa');
    assert.ok(fan.minMm[1] > 0, label + ': ' + fan.id + ' bajo el suelo');
  }
  return { layout, fans };
}

test('regresión captura: torre en mATX libra la gráfica con margen', () => {
  const { layout, fans } = assertNoClipping(modelFor({ cooler: COOLERS.torre158 }), 'mATX torre158');
  const tower = fans.find(f => f.id === 'cooler-tower');
  assert.ok(tower.minMm[1] > layout.gpuSlotYMm + 14,
    `marco a ${Math.round(tower.minMm[1])} mm, backplate a ${layout.gpuSlotYMm + 6} mm`);
});

test('sin intersecciones: formatos de placa × refrigeraciones', () => {
  for (const form of ['ATX', 'E-ATX', 'mATX', 'Mini-ITX'])
    for (const [name, cooler] of Object.entries(COOLERS))
      assertNoClipping(modelFor({ form, cooler }), `${form} ${name}`);
});

test('sin intersecciones: AIO frontal (sin montaje superior) y gráfica larga', () => {
  for (const form of ['ATX', 'mATX', 'Mini-ITX'])
    for (const name of ['aio240', 'aio360'])
      assertNoClipping(modelFor({
        form, cooler: COOLERS[name], mounts: { front: [240, 360] },
        gpu: { length: 340, height: 150, thickness: 65, connector: '3x8-pin' },
      }), `${form} ${name} frontal GPU340`);
});

test('sin intersecciones: gráficas extremas y RAM alta/densa', () => {
  for (const gpu of [
    { length: 180, height: 110, thickness: 40, connector: 'none' },
    { length: 340, height: 165, thickness: 70, connector: '3x8-pin' },
  ]) for (const ram of [{ count: 1, heightMm: 31 }, { count: 4, heightMm: 55 }])
    for (const name of ['torre158', 'bajo47', 'aio280', 'aio360'])
      assertNoClipping(modelFor({ form: 'Mini-ITX', cooler: COOLERS[name], gpu, ram }),
        `Mini-ITX ${name} GPU${gpu.length} RAM${ram.count}x${ram.heightMm}`);
});

test('el AIO frontal sustituye a los ventiladores frontales de la caja', () => {
  const model = modelFor({ cooler: COOLERS.aio360, mounts: { front: [360] } });
  const fans = fanPlacements(model, layoutFor(model));
  assert.ok(!fans.some(f => f.id.startsWith('case-front')));
  assert.equal(fans.filter(f => f.id.startsWith('aio-front')).length, 3);
});
