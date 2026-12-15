// Registro revisado por referencia. Solo recursos locales e inmutables.
// Véase docs/builder3d/HANDOFF-CODEX.md para el esquema de admisión.
import * as THREE from './vendor-three.module.min.js';
import { parseGlb, validateGlbContract, MAX_BYTES } from './glb-parse.js';
import { gpuPowerPorts } from './adapter.js';
import { disposeObject } from './components.js';

// PCM-013 dual 1.1 (Blender, ilustrativa): solo la referencia experimental
// del comparador A/B; ninguna pieza real del catálogo queda adjudicada.
export const GLB_REGISTRY = Object.freeze({
  'ejemplo-gpu-249-glb': Object.freeze({
    id: 'gpu_2fan-249__grafito', version: '1.1',
    url: './models/gpu_2fan-249__grafito__v1.1.glb',
    license: 'PiezaClave original geometry. Commercial use and web redistribution authorized for experimental PiezaClave integration only.',
    sourceCommit: '1636143ea29a8896e5a7d6309baca5d940c491a2',
    commercialUse: true, redistribution: true,
    sha256: '067afb2b50d0ebb678b2bbd94703f755a04586cabc6a1411962ba5ea61849e13',
  }),
});
const parsedCache = new Map();
export function glbEntryFor(partId, registry = GLB_REGISTRY) {
  const entry = registry?.[partId];
  return entry && typeof entry.url === 'string' && entry.url ? entry : null;
}

function check(condition, message) {
  if (!condition) throw new Error(message);
}

async function boundedBody(response) {
  check(response.ok && !response.redirected && Number(response.headers.get('content-length') ?? 0) <= MAX_BYTES,
    'Respuesta GLB inválida');
  const reader = response.body.getReader(), chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) { await reader.cancel(); throw new Error('Presupuesto GLB excedido'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes.buffer;
}

async function readEntry(entry, fetchImpl, signal) {
  check(/^\.\/models\/[a-z0-9][a-z0-9_.-]*\.glb$/.test(entry.url) && /^[a-f0-9]{64}$/.test(entry.sha256) &&
    entry.commercialUse === true && entry.redistribution === true && entry.license && entry.sourceCommit &&
    /^[a-f0-9]{40}$/.test(entry.sourceCommit), 'Registro local sin autorización completa');
  if (parsedCache.has(entry.sha256)) return parsedCache.get(entry.sha256);
  const bytes = await boundedBody(await fetchImpl(new URL(entry.url, import.meta.url), {
    signal, redirect: 'error', credentials: 'omit', mode: 'same-origin',
  }));
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  check(Array.from(digest, b => b.toString(16).padStart(2, '0')).join('') === entry.sha256, 'SHA-256 incorrecto');
  const parsed = parseGlb(bytes);
  if (parsedCache.size >= 3) parsedCache.delete(parsedCache.keys().next().value);
  parsedCache.set(entry.sha256, parsed);
  return parsed;
}

const near = (a, b) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1.00001;
const validPoint = p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
function alignGpu(local, params, layout, meta, nodes) {
  const dims = meta.dimensions_mm;
  const mm = [dims.length, dims.height, dims.thickness];
  const actual = [params.dims.lengthMm, params.dims.heightMm, params.dims.thicknessMm];
  const bounds = new THREE.Box3().setFromObject(local, true);
  const extent = bounds.getSize(new THREE.Vector3()).multiplyScalar(1000).toArray();
  const center = bounds.getCenter(new THREE.Vector3()).multiplyScalar(1000).toArray();
  check(mm.every((v, k) => near(v, actual[k]) && near(v, extent[k]) && near(center[k], 0)), 'Escala, ejes u origen incompatibles');
  const fans = meta.fans;
  check(fans?.count === (params.fansDocumented ?? params.fansFromName) &&
    Number.isInteger(fans.count) && fans.count > 0 && fans.rotor_nodes?.length === fans.count &&
    new Set(fans.rotor_nodes).size === fans.count, 'Ventiladores sin verificar');
  for (const name of fans.rotor_nodes) {
    const matches = [...nodes.values()].filter(o => o.name === name);
    check(/^fan_rotor_\d+$/.test(name) && matches.length === 1, 'Rotor ausente o duplicado');
    const rotor = matches[0], pivot = rotor.getWorldPosition(new THREE.Vector3());
    const axis = rotor.getWorldDirection(new THREE.Vector3());
    const envelope = new THREE.Box3().setFromObject(rotor, true);
    const hub = envelope.getCenter(new THREE.Vector3());
    check(!envelope.isEmpty() && axis.z > .999 && pivot.z > 0 &&
      Math.hypot(pivot.x - hub.x, pivot.y - hub.y) <= .001, 'Pivote descentrado o eje de giro incorrecto');
    rotor.name = 'rotor';
  }
  // Base dextrógira X → +Z, Y → −X, Z → −Y. El envoltorio exterior
  // recibe los desplazamientos de entrada y explosión sin perder esta base.
  local.rotation.setFromRotationMatrix(new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0,0,1), new THREE.Vector3(-1,0,0), new THREE.Vector3(0,-1,0)));
  local.position.set(layout.boardFaceXMm - mm[1] / 2, layout.gpuSlotYMm - mm[2] / 2,
    layout.rearZMmm + 18 + mm[0] / 2).multiplyScalar(.001);
  local.updateMatrixWorld(true);
  const anchors = meta.connectors;
  check(Array.isArray(anchors) && anchors.every(c => validPoint(c.position_m) &&
    c.position_m.every((v, k) => Math.abs(v * 1000) <= mm[k] / 2 + 1)), 'Anclaje fuera de la malla');
  const edge = anchors.filter(c => c.type === 'pcie-16x');
  check(edge.length === 1 && near(edge[0].position_m[1] * 1000, -mm[1] / 2), 'Inserción PCIe incorrecta');
  const sockets = anchors.filter(c => c.type !== 'pcie-16x');
  const ports = gpuPowerPorts(params, layout);
  check(params.connector && sockets.length === ports.length, 'Número de conectores incorrecto');
  for (const port of ports) {
    const i = sockets.findIndex(c => {
      const p = local.localToWorld(new THREE.Vector3(...c.position_m)).multiplyScalar(1000);
      return c.type === port.kind && near(p.x, port.centerMm[0]) &&
        near(p.y, layout.gpuSlotYMm) && near(p.z, port.centerMm[2]);
    });
    check(i >= 0, 'Toma de alimentación desalineada');
    sockets.splice(i, 1);
  }
  return [local.position.x, layout.gpuSlotYMm / 1000, local.position.z];
}

function groupFromGlb(parsed, params, layout, entry) {
  const { ok, meta } = validateGlbContract(parsed, params.type);
  check(ok && meta.schema === 1 && meta.id === entry.id && meta.version === entry.version &&
    meta.source?.repo === 'GABIDUCHE/piezaclave-media-studio' && meta.source.commit === entry.sourceCommit &&
    meta.license === entry.license && ['generic-illustrative','dimensional','product-accurate'].includes(meta.fidelity),
    'Identidad, licencia o procedencia incompatible');
  check(meta.fidelity !== 'product-accurate' || entry.productReviewed === true, 'Falta revisión del producto');
  const outer = new THREE.Group(), local = new THREE.Group(), nodes = new Map();
  outer.add(local);
  try {
    for (const { index, parent, transform, name } of parsed.nodes) {
      const node = new THREE.Group();
      node.name = name;
      node.position.fromArray(transform.translation);
      node.quaternion.fromArray(transform.rotation).normalize();
      if (parent === null) check(node.position.length() < 1e-6 && Math.abs(node.quaternion.w) > .999999, 'Raíz sin hornear');
      nodes.set(index, node);
      (parent === null ? local : nodes.get(parent)).add(node);
    }
    for (const mesh of parsed.meshes) {
      const geometry = new THREE.BufferGeometry(), m = mesh.material;
      geometry.setAttribute('position', new THREE.BufferAttribute(mesh.positions.array, 3));
      if (mesh.indices) geometry.setIndex(new THREE.BufferAttribute(mesh.indices.array, 1));
      if (mesh.normals) geometry.setAttribute('normal', new THREE.BufferAttribute(mesh.normals.array, 3));
      else geometry.computeVertexNormals();
      const color = m?.baseColor ?? [1,1,1,1];
      const object = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
        color: new THREE.Color(...color.slice(0, 3)), metalness: m?.metallic ?? 1, roughness: m?.roughness ?? 1,
        transparent: !!m?.blend, opacity: m?.blend ? color[3] : 1, side: m?.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
        emissive: new THREE.Color(...(m?.emissive ?? [0,0,0])),
      }));
      object.castShadow = true; object.receiveShadow = true;
      nodes.get(mesh.node).add(object);
    }
    const anchor = alignGpu(local, params, layout, meta, nodes);
    const fidelity = meta.fidelity === 'product-accurate' ? 'exacta-glb' :
      meta.fidelity === 'dimensional' ? 'parametrizada' : 'ilustrativa';
    outer.userData = { id: params.type, label: params.label, fidelity, anchor, params, glb: true,
      disclaimer: fidelity === 'exacta-glb' ? '' : 'Recreación ilustrativa. Consulta la ficha del fabricante para comprobar medidas.' };
    outer.traverse(o => { o.userData.componentId = params.type; });
    return outer;
  } catch (error) {
    disposeObject(outer);
    throw error;
  }
}

export async function tryLoadGlb(params, { layout, registry = GLB_REGISTRY, fetchImpl = fetch, signal, onReject } = {}) {
  const entry = glbEntryFor(params?.id, registry);
  if (!entry || !layout || params.type !== 'gpu') return null;
  try {
    const parsed = await readEntry(entry, fetchImpl, signal);
    if (signal?.aborted) return null;
    return groupFromGlb(parsed, params, layout, entry);
  } catch (error) {
    if (!signal?.aborted) onReject?.(error.message);
    return null;
  }
}
