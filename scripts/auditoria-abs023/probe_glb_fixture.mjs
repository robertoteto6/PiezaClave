// Sonda de diagnóstico ABS-023: reproduce el fixture de builder3d-glb.test.js
// y muestra el motivo exacto de rechazo de tryLoadGlb (no modifica el repo).
import { createHash } from 'node:crypto';
const root = process.argv[2] || new URL('../../', import.meta.url).pathname.replace(/\/$/, '');
const { tryLoadGlb } = await import('file://' + (root.startsWith('/') ? '' : '/') + root + '/public/builder3d/models.js');

function makeGlb(extras, configure) {
  const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const indices = new Uint16Array([0, 1, 2]);
  const bin = new Uint8Array(positions.byteLength + indices.byteLength + 2);
  bin.set(new Uint8Array(positions.buffer), 0);
  bin.set(new Uint8Array(indices.buffer), positions.byteLength);
  const json = {
    asset: {version: '2.0'}, scene: 0, scenes: [{nodes: [0]}],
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
  view.setUint32(0, 0x46546c67, true); view.setUint32(4, 2, true); view.setUint32(8, total, true);
  view.setUint32(12, jsonPadded, true); view.setUint32(16, 0x4e4f534a, true);
  new Uint8Array(buffer, 20, jsonBytes.byteLength).set(jsonBytes);
  new Uint8Array(buffer, 20 + jsonBytes.byteLength, jsonPadded - jsonBytes.byteLength).fill(0x20);
  const binStart = 20 + jsonPadded;
  view.setUint32(binStart, binPadded, true); view.setUint32(binStart + 4, 0x004e4942, true);
  new Uint8Array(buffer, binStart + 8, bin.byteLength).set(bin);
  return buffer;
}

const meta = {
  schema: 1, id: 'control', version: '1.0', category: 'gpu', fidelity: 'generic-illustrative',
  dimensions_mm: { length: 200, height: 100, thickness: 40 },
  fans: { count: 1, rotor_nodes: ['fan_rotor_01'] },
  connectors: [{ type: 'pcie-16x', position_m: [0, -.05, 0] }],
  source: { repo: 'GABIDUCHE/piezaclave-media-studio', commit: 'a'.repeat(40) }, license: 'prueba',
};
const bytes = makeGlb({}, (json, bin) => {
  json.asset.extras = { piezaclave: meta };
  new Float32Array(bin.buffer, 0, 9).set([-.1, -.05, 0, .1, -.05, 0, 0, .05, 0]);
  json.nodes = [{ children: [1, 2] }, { mesh: 0, translation: [0, 0, -.02] },
    { name: 'fan_rotor_01', translation: [0, 0, .02], children: [3] }, { mesh: 0 }];
});
const params = { type: 'gpu', id: 'test', connector: 'none', fansFromName: 1, powerConnectors: [],
  dims: { lengthMm: 200, heightMm: 100, thicknessMm: 40 } };
const layout = { boardFaceXMm: 80, rearZMm: -215, gpuSlotYMm: 250 };
const entry = { id: 'control', version: '1.0', license: 'prueba', sourceCommit: 'a'.repeat(40),
  url: './models/control.glb', commercialUse: true, redistribution: true,
  sha256: createHash('sha256').update(new Uint8Array(bytes)).digest('hex') };
let reason = null;
const group = await tryLoadGlb(params, { layout, registry: { test: entry },
  fetchImpl: async () => new Response(bytes), onReject: m => { reason = m; } });
console.log(JSON.stringify({ ok: !!group, reason }, null, 2));
