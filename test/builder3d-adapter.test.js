import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  partToParams, selectionToModel, componentRegistry, diffModels, layoutFor,
  colorFromName, clearanceStatus, BUILDER3D_CATEGORIES,
} from '../public/builder3d/adapter.js';

const part = (id, type, model, spec) => ({id, type, brand: 'Marca', model, reference: id, spec});
const starter = {
  cpu: part('cpu1', 'cpu', 'Ryzen 5', {socket: 'AM5'}),
  gpu: part('gpu1', 'gpu', 'RTX Ejemplo', {length: 249, height: 126, thickness: 50.6, connector: '16-pin'}),
  board: part('board1', 'board', 'Placa B650M', {socket: 'AM5', memory: 'DDR5', form: 'mATX', dimmSlots: 4, nvmeSlots: 2}),
  ram: part('ram1', 'ram', 'Kit 32 GB', {memory: 'DDR5', moduleCount: 2, heightMm: 34.9}),
  ssd: part('ssd1', 'ssd', 'SSD 1 TB', {storage: 'NVMe 2280'}),
  psu: part('psu1', 'psu', 'Fuente 750 W', {watts: 750, form: 'ATX', length: 140}),
  case: part('case1', 'case', 'Caja torre', {forms: ['ATX', 'mATX'], maxGpu: 405, maxCooler: 170, maxPsu: 170, radiatorMounts: {top: [240]}}),
  cooler: part('cooler1', 'cooler', 'Torre 158', {sockets: ['AM5'], height: 158}),
};
const byId = new Map(Object.values(starter).map(p => [p.id, p]));
const selection = Object.fromEntries(Object.entries(starter).map(([type, p]) => [type, p.id]));
const getPart = id => byId.get(id);

test('el adaptador usa solo datos documentados y etiqueta lo genérico', () => {
  const gpu = partToParams(starter.gpu);
  assert.equal(gpu.fidelity, 'parametrizada');
  assert.deepEqual(gpu.dims, {lengthMm: 249, heightMm: 126, thicknessMm: 50.6});
  assert.ok(gpu.generic.some(text => /ventiladores/.test(text)), 'ventiladores GPU no documentados');

  const box = partToParams(starter.case);
  assert.equal(box.fidelity, 'parcial');
  assert.equal(box.limits.maxGpuMm, 405);
  assert.ok(box.generic.some(text => /dimensiones externas/.test(text)), 'la carcasa es ilustrativa');

  const cpu = partToParams(starter.cpu);
  assert.equal(cpu.fidelity, 'ilustrativa');
  assert.ok(cpu.verified.some(text => /AM5/.test(text)));

  const board = partToParams(starter.board);
  assert.deepEqual(board.dims, {heightMm: 244, widthMm: 244});
  assert.equal(board.dimmSlots, 4);

  const ssd = partToParams(starter.ssd);
  assert.deepEqual(ssd.dims, {widthMm: 22, lengthMm: 80});
});

test('color solo si el nombre comercial lo declara', () => {
  assert.equal(colorFromName('RTX 5070 White'), 'white');
  assert.equal(colorFromName('Caja Negra'), 'black');
  assert.equal(colorFromName('RTX 5070 OC'), null);
  assert.equal(partToParams(starter.gpu).colorName, null);
});

test('AIO: ventiladores deducidos de la clase nominal, no inventados', () => {
  const aio = partToParams(part('aio1', 'cooler', 'AIO 360', {
    sockets: ['AM5'], radiatorClass: 360, radiatorLength: 397, radiatorWidth: 120,
    radiatorThickness: 27, radiatorFanThickness: 25,
  }));
  assert.equal(aio.kind, 'aio');
  assert.equal(aio.fans, 3);
  assert.equal(aio.fanSizeMm, 120);
  assert.equal(aio.fidelity, 'parametrizada');
  const aio280 = partToParams(part('aio2', 'cooler', 'AIO 280', {sockets: ['AM5'], radiatorClass: 280}));
  assert.equal(aio280.fans, 2);
  assert.equal(aio280.fanSizeMm, 140);
});

test('selección completa, huecos vacíos y diff por categoría', () => {
  const model = selectionToModel(selection, getPart, [
    {type: 'gpu', sizeMm: 249, limitMm: 405, marginMm: 156, status: 'medido'},
  ]);
  assert.deepEqual(model.present, BUILDER3D_CATEGORIES);
  assert.deepEqual(model.missing, []);
  assert.equal(model.clearances[0].state, 'ok');

  const empty = selectionToModel({...selection, gpu: '-', ram: '-'}, getPart);
  assert.deepEqual(empty.missing, ['gpu', 'ram']);
  assert.equal(empty.parts.gpu, null);
  assert.deepEqual(diffModels(model, empty), ['gpu', 'ram']);
  assert.deepEqual(diffModels(model, model), []);
  assert.deepEqual(diffModels(null, model), BUILDER3D_CATEGORIES);
});

test('holguras: medido, justo, supera, desconocido, formato y radiador', () => {
  assert.equal(clearanceStatus({status: 'medido', marginMm: 12}).state, 'ok');
  assert.equal(clearanceStatus({status: 'medido', marginMm: 0}).state, 'tight');
  assert.equal(clearanceStatus({status: 'medido', marginMm: -5}).state, 'conflict');
  assert.equal(clearanceStatus({status: 'no-documentado', marginMm: null}).state, 'unknown');
  assert.equal(clearanceStatus({status: 'formato', marginMm: null}).state, 'conflict');
  assert.equal(clearanceStatus({status: 'radiador', marginMm: null}).state, 'info');
});

test('layout: la envolvente ilustrativa contiene placa y límites', () => {
  const model = selectionToModel(selection, getPart);
  const layout = layoutFor(model);
  assert.equal(layout.shell.illustrative, true);
  assert.ok(layout.shell.depthMm >= 405 + 70, 'fondo para el límite de gráfica');
  assert.ok(layout.shell.widthMm >= 170 + 55, 'ancho para el límite de disipador');
  assert.ok(layout.shell.heightMm >= 244 + 160);
});

test('registro de componentes: fidelidad y genéricos por pieza', () => {
  const registry = componentRegistry(selectionToModel({...selection, gpu: '-'}, getPart));
  assert.equal(registry.length, BUILDER3D_CATEGORIES.length);
  const gpu = registry.find(row => row.type === 'gpu');
  assert.equal(gpu.present, false);
  assert.deepEqual(gpu.generic, ['sin elegir']);
  const board = registry.find(row => row.type === 'board');
  assert.equal(board.present, true);
  assert.ok(board.verified.length > 0);
});

test('fidelidad visual: rasgos documentados y del nombre comercial', async () => {
  const {gpuFansFromName, gpuPowerConnectors, traitsFromName} = await import('../public/builder3d/adapter.js');
  assert.equal(gpuFansFromName('Dual GeForce RTX 5060'), 2);
  assert.equal(gpuFansFromName('RTX 5070 Triple Fan'), 3);
  assert.equal(gpuFansFromName('RTX 5060 OC'), null);
  assert.deepEqual(gpuPowerConnectors('16-pin').map(c => c.kind), ['16-pin']);
  assert.match(gpuPowerConnectors('16-pin')[0].label, /no documentado/);
  assert.equal(gpuFansFromName('RTX Mini'), null);
  assert.equal(gpuFansFromName('RTX Single Slot'), null);
  assert.equal(gpuFansFromName('RTX Single Fan'), 1);
  assert.deepEqual(gpuPowerConnectors('8+6-pin').map(c => c.kind), ['8-pin', '6-pin']);
  assert.deepEqual(gpuPowerConnectors('none'), []);
  assert.ok(traitsFromName('Caja Mesh RGB negra').includes('mesh'));
  assert.equal(colorFromName('Fuente gris'), 'grey');

  const gpu = partToParams(part('g2', 'gpu', 'Dual RTX Ejemplo', {length: 249, height: 126, thickness: 50, connector: '8-pin'}));
  assert.equal(gpu.fansIllustrative, 2);
  assert.ok(gpu.verified.some(t => /2 ventiladores en el nombre/.test(t)));
  assert.ok(!gpu.generic.some(t => /número de ventiladores/.test(t)));

  const board = partToParams(part('b2', 'board', 'Placa WiFi', {socket: 'AM5', memory: 'DDR5', form: 'ATX', dimmSlots: 4, nvmeSlots: 3, sataPorts: 6, wifi: 'Wi-Fi 7'}));
  assert.equal(board.hasWifi, true);
  assert.ok(board.verified.some(t => /3 ranuras M\.2/.test(t) && /6 puertos SATA/.test(t) || /Wi-Fi 7/.test(t)));

  const psu = partToParams(part('p2', 'psu', 'Fuente 850 W', {watts: 850, form: 'ATX', length: 160, modular: 'modular', efficiency: '80 PLUS Gold', connectors: ['16-pin']}));
  assert.equal(psu.modular, 'modular');
  assert.ok(psu.verified.some(t => /850 W/.test(t)));

  const box = partToParams(part('c2', 'case', 'Caja Mesh RGB', {forms: ['ATX'], maxGpu: 400, maxCooler: 170, maxPsu: 200, driveBays35: 2, driveBays25: 3, radiatorMounts: {front: [360], top: [240]}}));
  assert.ok(box.traits.includes('mesh') && box.traits.includes('rgb'));
  assert.ok(box.verified.some(t => /bahías/.test(t)));

  const low = partToParams(part('co2', 'cooler', 'Perfil bajo', {sockets: ['AM5'], height: 47}));
  assert.equal(low.profile, 'bajo');

  const registry = componentRegistry(selectionToModel(selection, getPart));
  assert.ok(registry.every(row => 'traits' in row && 'dims' in row && 'generic' in row));
});


test('anclajes GPU: separación según ancho de conector y sin tipo de 16 pines supuesto', async () => {
  const {gpuPowerPorts, gpuPowerConnectors} = await import('../public/builder3d/adapter.js');
  const L = {rearZMmm: -200, boardFaceXMm: 90, gpuSlotYMm: 160};
  const p = {dims: {heightMm: 125}, powerConnectors: gpuPowerConnectors('3x8-pin')};
  const ports = gpuPowerPorts(p, L);
  assert.deepEqual(ports.map(x => x.centerMm), [[3,173,-116],[3,173,-84],[3,173,-52]]);
  assert.ok(ports.every(x => x.widthMm === 24));
  assert.equal(gpuPowerPorts({...p,powerConnectors:gpuPowerConnectors('16-pin')},L)[0].widthMm,34);
});
