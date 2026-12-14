// Soporte híbrido GLB + procedural (Fase 3/6).
//
// Registro de modelos exactos: vacío por defecto. Solo se añade una entrada
// cuando existe un GLB propio o con licencia comercial verificada y cumple
// el contrato de docs/builder3d/contrato-media-studio.md (extras.piezaclave
// con categoría, dimensiones en mm y licencia). Si la descarga o la
// validación falla, el visor conserva el modelo procedural parametrizado.
import * as THREE from './vendor-three.module.min.js';
import { parseGlb, validateGlbContract } from './glb-parse.js';

// id de pieza del catálogo -> {url, license, source}
// Ejemplo (no activo): 'asus-5070-dual-oc': {url:'./models/asus-5070-dual-oc.glb', license:'propio', source:'Media Studio'}
export const GLB_REGISTRY = Object.freeze({});

export function glbEntryFor(partId, registry = GLB_REGISTRY) {
  const entry = registry?.[partId];
  return entry && typeof entry.url === 'string' && entry.url ? entry : null;
}

// Construye un THREE.Group desde un GLB parseado. Las posiciones del GLB se
// interpretan en metros según glTF; el contrato exige además dimensionsMm
// para poder escalar/centrar de forma determinista en el ancla de la pieza.
export function groupFromGlb(parsed, params) {
  const group = new THREE.Group();
  for (const mesh of parsed.meshes) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(mesh.positions.array, 3));
    if (mesh.normals) geometry.setAttribute('normal', new THREE.BufferAttribute(mesh.normals.array, 3));
    else geometry.computeVertexNormals();
    if (mesh.indices) geometry.setIndex(new THREE.BufferAttribute(mesh.indices.array, 1));
    const color = mesh.material?.baseColor ?? [1, 1, 1, 1];
    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color[0], color[1], color[2]),
      metalness: mesh.material?.metallic ?? .4,
      roughness: mesh.material?.roughness ?? .5,
      transparent: color[3] < 1, opacity: color[3],
      emissive: new THREE.Color(...(mesh.material?.emissive ?? [0, 0, 0])),
    });
    const object = new THREE.Mesh(geometry, material);
    object.castShadow = true; object.receiveShadow = true;
    object.position.fromArray(mesh.transform.translation);
    object.quaternion.fromArray(mesh.transform.rotation);
    object.scale.fromArray(mesh.transform.scale);
    object.name = mesh.name;
    group.add(object);
  }
  group.userData = {
    id: params.type, label: params.label, fidelity: 'exacta-glb',
    anchor: [0, .3, 0], params, glb: true,
  };
  group.traverse(object => { object.userData.componentId = params.type; });
  return group;
}

// Intenta cargar el GLB registrado para la pieza. Devuelve el grupo o null
// (sin registro, error de red, GLB inválido o contrato incumplido).
export async function tryLoadGlb(params, { registry = GLB_REGISTRY, fetchImpl = fetch, signal } = {}) {
  const entry = glbEntryFor(params?.id, registry);
  if (!entry) return null;
  try {
    const response = await fetchImpl(entry.url, { signal });
    if (!response.ok) return null;
    const parsed = parseGlb(await response.arrayBuffer());
    const contract = validateGlbContract(parsed, params.type);
    if (!contract.ok) return null;
    return groupFromGlb(parsed, params);
  } catch {
    return null; // fallback procedural silencioso; el configurador no se rompe
  }
}
