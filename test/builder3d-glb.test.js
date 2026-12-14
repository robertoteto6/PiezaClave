import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGlb, validateGlbContract} from '../public/builder3d/glb-parse.js';
import {glbEntryFor, GLB_REGISTRY} from '../public/builder3d/models.js';

// Construye un GLB mínimo (un triángulo) para probar el parser sin assets.
function makeGlb(extras, configure) {
  const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const indices = new Uint16Array([0, 1, 2]);
  const bin = new Uint8Array(positions.byteLength + indices.byteLength + 2);
  bin.set(new Uint8Array(positions.buffer), 0);
  bin.set(new Uint8Array(indices.buffer), positions.byteLength);
  const json = {
    asset: {version: '2.0'},
    scene: 0,
    scenes: [{nodes: [0]}],
    nodes: [{mesh: 0, name: 'triangulo'}],
    meshes: [{primitives: [{attributes: {POSITION: 0}, indices: 1, material: 0}]}],
    materials: [{pbrMetallicRoughness: {baseColorFactor: [1, 0.5, 0, 1], metallicFactor: 0.2, roughnessFactor: 0.6}}],
    accessors: [
      {bufferView: 0, componentType: 5126, count: 3, type: 'VEC3'},
      {bufferView: 1, componentType: 5123, count: 3, type: 'SCALAR'},
    ],
    bufferViews: [
      {buffer: 0, byteOffset: 0, byteLength: positions.byteLength},
      {buffer: 0, byteOffset: positions.byteLength, byteLength: indices.byteLength},
    ],
    buffers: [{byteLength: bin.byteLength}],
    ...(extras ? {extras} : {}),
  };
  configure?.(json, bin);
  const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  const jsonPadded = Math.ceil(jsonBytes.byteLength / 4) * 4;
  const binPadded = Math.ceil(bin.byteLength / 4) * 4;
  const total = 12 + 8 + jsonPadded + 8 + binPadded;
  const buffer = new ArrayBuffer(total);
  const view = new DataView(buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, total, true);
  view.setUint32(12, jsonPadded, true);
  view.setUint32(16, 0x4e4f534a, true);
  new Uint8Array(buffer, 20, jsonBytes.byteLength).set(jsonBytes);
  new Uint8Array(buffer, 20 + jsonBytes.byteLength, jsonPadded - jsonBytes.byteLength).fill(0x20);
  const binStart = 20 + jsonPadded;
  view.setUint32(binStart, binPadded, true);
  view.setUint32(binStart + 4, 0x004e4942, true);
  new Uint8Array(buffer, binStart + 8, bin.byteLength).set(bin);
  return buffer;
}

test('parser GLB: malla, índices y material PBR', () => {
  const parsed = parseGlb(makeGlb());
  assert.equal(parsed.meshes.length, 1);
  assert.equal(parsed.meshes[0].positions.count, 3);
  assert.deepEqual([...parsed.meshes[0].indices.array], [0, 1, 2]);
  assert.deepEqual(parsed.meshes[0].material.baseColor, [1, 0.5, 0, 1]);
});

test('parser GLB: rechaza contenido que no es GLB', () => {
  assert.throws(() => parseGlb(new ArrayBuffer(24)), /No es un GLB/);
});

test('contrato GLB: exige licencia comercial, categoría y dimensiones', () => {
  const sinMeta = validateGlbContract(parseGlb(makeGlb()), 'gpu');
  assert.equal(sinMeta.ok, false);

  const valido = validateGlbContract(parseGlb(makeGlb({
    piezaclave: {
      category: 'gpu', units: 'mm',
      dimensionsMm: {width: 50, height: 126, depth: 249},
      license: {name: 'propio', commercialUse: true},
    },
  })), 'gpu');
  assert.equal(valido.ok, true);

  const otraCategoria = validateGlbContract(parseGlb(makeGlb({
    piezaclave: {
      category: 'case', units: 'mm',
      dimensionsMm: {width: 200, height: 450, depth: 460},
      license: {name: 'propio', commercialUse: true},
    },
  })), 'gpu');
  assert.equal(otraCategoria.ok, false);
});

test('registro GLB vacío por defecto: todo procedural', () => {
  assert.deepEqual({...GLB_REGISTRY}, {});
  assert.equal(glbEntryFor('cualquier-pieza'), null);
  assert.equal(glbEntryFor('x', {x: {url: './models/x.glb'}}).url, './models/x.glb');
});

test('un fichero incompleto, externo, cíclico o con transformaciones no horneadas cae al procedural', () => {
  for (const change of [
    j => { j.nodes[0].children = [0]; },
    j => { j.nodes[0].scale = [-1, 1, 1]; },
    j => { j.nodes[0].rotation = [0,0,0,0]; },
    j => { j.nodes[0].matrix = []; },
    j => { j.nodes[0].skin = 0; },
    j => { j.buffers[0].uri = 'externo.bin'; },
    j => { j.images = [{ uri: 'externa.png' }]; },
    j => { j.accessors[0].count = 1e9; },
    j => { j.bufferViews[0].byteStride = 16; },
    j => { j.materials[0].pbrMetallicRoughness.roughnessFactor = 2; },
    (_, bin) => { bin[36] = 9; },
    (_, bin) => { new Float32Array(bin.buffer, 0, 3)[1] = NaN; },
  ]) assert.throws(() => parseGlb(makeGlb({}, change)));
  assert.throws(() => parseGlb(makeGlb().slice(0, -4)));
});

// Dos triángulos de control para aislar las transformaciones y el pivote.
// Solo viven en memoria y no se registran como producto.
async function fixture(change = () => {}) {
  const { tryLoadGlb } = await import('../public/builder3d/models.js');
  const { createHash } = await import('node:crypto');
  const meta = {
    schema: 1, id: 'control', version: '1.0', category: 'gpu', fidelity: 'generic-illustrative',
    dimensions_mm: { length: 200, height: 100, thickness: 40 },
    fans: { count: 1, rotor_nodes: ['fan_rotor_01'] },
    connectors: [{ type: 'pcie-16x', position_m: [0,-.05,0] }],
    source: { repo: 'GABIDUCHE/piezaclave-media-studio', commit: 'a'.repeat(40) }, license: 'prueba',
  };
  const bytes = makeGlb({}, (json, bin) => {
    json.asset.extras = { piezaclave: meta };
    new Float32Array(bin.buffer, 0, 9).set([-.1,-.05,0,.1,-.05,0,0,.05,0]);
    json.nodes = [{ children: [1,2] }, { mesh: 0, translation: [0,0,-.02] },
      { name: 'fan_rotor_01', translation: [0,0,.02], children: [3] }, { mesh: 0 }];
    change(meta, json);
  });
  const params = { type: 'gpu', id: 'test', connector: 'none', fansFromName: 1, powerConnectors: [],
    dims: { lengthMm: 200, heightMm: 100, thicknessMm: 40 } };
  const layout = { boardFaceXMm: 80, rearZMmm: -215, gpuSlotYMm: 250 };
  const entry = { id: 'control', version: '1.0', license: 'prueba', sourceCommit: 'a'.repeat(40),
    url: './models/control.glb', commercialUse: true, redistribution: true,
    sha256: createHash('sha256').update(new Uint8Array(bytes)).digest('hex') };
  let downloads = 0;
  return { entry, params, count: () => downloads, load: () => tryLoadGlb(params, {
    layout, registry: { test: entry }, fetchImpl: async () => { downloads++; return new Response(bytes); },
  }) };
}

test('la instancia GLB conserva jerarquía, escala y ejes sin compartir transformaciones', async () => {
  const f = await fixture();
  const group = await f.load(), again = await f.load();
  assert.ok(group && again);
  assert.notEqual(group, again);
  assert.equal(f.count(), 1);
  assert.equal(group.userData.fidelity, 'ilustrativa');
  assert.equal(group.getObjectByName('rotor').children.length, 1);
  const local = group.children[0];
  const mm = (x,y,z) => local.localToWorld(local.position.clone().set(x,y,z)).toArray().map(n => Math.round(n * 1000));
  assert.deepEqual(mm(0,0,0), [30,230,-97]);
  assert.deepEqual(mm(-.1,-.05,.02), [80,210,-197]);
  assert.ok(local.matrixWorld.determinant() > .999);
});

test('la caché no autoriza otra licencia, medida, producto, conector o URL', async () => {
  const f = await fixture();
  f.entry.redistribution = false;
  assert.equal(await f.load(), null);
  f.entry.redistribution = true;
  f.entry.url = 'https://example.com/control.glb';
  assert.equal(await f.load(), null);
  assert.equal(f.count(), 0);
  for (const change of [
    m => { m.fidelity = 'product-accurate'; },
    m => { m.connectors[0].position_m[1] = 0; },
    m => { m.dimensions_mm.height = 120; },
    m => { m.fans.rotor_nodes[0] = 'otro'; },
    (_, j) => { j.nodes[3].translation = [.008,0,0]; },
    m => { m.license = 'otra'; },
  ]) assert.equal(await (await fixture(change)).load(), null);
  const altered = await fixture();
  altered.entry.sha256 = 'f'.repeat(64);
  assert.equal(await altered.load(), null);
});
