import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGlb, validateGlbContract} from '../public/builder3d/glb-parse.js';
import {glbEntryFor, GLB_REGISTRY} from '../public/builder3d/models.js';

// Construye un GLB mínimo (un triángulo) para probar el parser sin assets.
function makeGlb(extras) {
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
