// Parser GLB mínimo y puro (sin Three.js), testeable en Node.
// Soporta el subconjunto del contrato Media Studio (docs/builder3d/
// contrato-media-studio.md): mallas con POSITION/NORMAL, índices, color base
// PBR y nodos con traslación/rotación/escala. Todo lo demás (animaciones,
// skins, texturas externas, compresión Draco/Meshopt) se rechaza con error
// y el visor cae al modelo procedural: nunca rompe el configurador.

const COMPONENT_TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const TYPE_SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

export function parseGlb(buffer) {
  const view = new DataView(buffer);
  if (buffer.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67) throw new Error('No es un GLB (magic)');
  const version = view.getUint32(4, true);
  if (version !== 2) throw new Error('GLB versión no soportada: ' + version);
  let offset = 12, json = null, bin = null;
  while (offset + 8 <= buffer.byteLength) {
    const length = view.getUint32(offset, true);
    const type = view.getUint32(offset + 4, true);
    const chunk = buffer.slice(offset + 8, offset + 8 + length);
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(chunk));
    else if (type === 0x004e4942) bin = chunk;
    offset += 8 + length;
  }
  if (!json) throw new Error('GLB sin chunk JSON');
  if (json.extensionsRequired?.length) throw new Error('GLB con extensiones requeridas no soportadas: ' + json.extensionsRequired.join(', '));
  if (!bin && (json.buffers?.[0]?.byteLength ?? 0) > 0) throw new Error('GLB sin buffer binario');

  function accessor(index) {
    const acc = json.accessors?.[index];
    if (!acc) throw new Error('Accessor inexistente: ' + index);
    const bufferView = json.bufferViews?.[acc.bufferView];
    if (!bufferView || (bufferView.buffer ?? 0) !== 0) throw new Error('BufferView no soportada');
    const ArrayType = COMPONENT_TYPES[acc.componentType];
    const size = TYPE_SIZES[acc.type];
    if (!ArrayType || !size) throw new Error('Accessor no soportado');
    const start = (bufferView.byteOffset ?? 0) + (acc.byteOffset ?? 0);
    const stride = bufferView.byteStride;
    const count = acc.count;
    if (!stride || stride === ArrayType.BYTES_PER_ELEMENT * size) {
      return { array: new ArrayType(bin, start, count * size), itemSize: size, count };
    }
    const out = new ArrayType(count * size);
    const source = new Uint8Array(bin);
    const bytes = new Uint8Array(out.buffer);
    const itemBytes = ArrayType.BYTES_PER_ELEMENT * size;
    for (let i = 0; i < count; i++) {
      bytes.set(source.subarray(start + i * stride, start + i * stride + itemBytes), i * itemBytes);
    }
    return { array: out, itemSize: size, count };
  }

  const materials = (json.materials ?? []).map(material => {
    const pbr = material.pbrMetallicRoughness ?? {};
    return {
      name: material.name ?? '',
      baseColor: pbr.baseColorFactor ?? [1, 1, 1, 1],
      metallic: pbr.metallicFactor ?? 1,
      roughness: pbr.roughnessFactor ?? 1,
      emissive: material.emissiveFactor ?? [0, 0, 0],
      hasTexture: Boolean(pbr.baseColorTexture),
    };
  });

  const meshes = [];
  function visitNode(nodeIndex, parent) {
    const node = json.nodes?.[nodeIndex];
    if (!node) return;
    const transform = {
      translation: add(parent.translation, node.translation ?? [0, 0, 0]),
      rotation: node.rotation ?? parent.rotation,
      scale: multiply(parent.scale, node.scale ?? [1, 1, 1]),
    };
    if (node.mesh !== undefined) {
      const mesh = json.meshes?.[node.mesh];
      for (const primitive of mesh?.primitives ?? []) {
        if ((primitive.mode ?? 4) !== 4) continue;
        if (primitive.attributes?.POSITION === undefined) continue;
        meshes.push({
          name: node.name ?? mesh.name ?? '',
          positions: accessor(primitive.attributes.POSITION),
          normals: primitive.attributes.NORMAL !== undefined ? accessor(primitive.attributes.NORMAL) : null,
          indices: primitive.indices !== undefined ? accessor(primitive.indices) : null,
          material: primitive.material !== undefined ? materials[primitive.material] : null,
          transform,
        });
      }
    }
    for (const child of node.children ?? []) visitNode(child, transform);
  }
  const identity = { translation: [0, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] };
  const scene = json.scenes?.[json.scene ?? 0];
  for (const nodeIndex of scene?.nodes ?? []) visitNode(nodeIndex, identity);
  if (!meshes.length) throw new Error('GLB sin mallas utilizables');
  return { json, meshes, materials, extras: json.extras ?? {} };
}
const add = (a, b) => a.map((value, i) => value + b[i]);
const multiply = (a, b) => a.map((value, i) => value * b[i]);

// Valida los metadatos del contrato (extras.piezaclave) antes de aceptar un
// GLB como representación exacta: licencia comercial verificada, categoría,
// dimensiones en mm y ancla. Sin esto, el visor usa el procedural.
export function validateGlbContract(parsed, expectedType) {
  const meta = parsed?.extras?.piezaclave;
  const errors = [];
  if (!meta) errors.push('sin extras.piezaclave');
  else {
    if (meta.category !== expectedType) errors.push('categoría distinta: ' + meta.category);
    if (meta.license?.commercialUse !== true || !meta.license?.name) errors.push('licencia comercial no verificada');
    const dims = meta.dimensionsMm ?? {};
    if (![dims.width, dims.height, dims.depth].every(value => Number.isFinite(value) && value > 0)) {
      errors.push('dimensionsMm incompletas');
    }
    if (meta.units !== 'mm') errors.push('units debe ser "mm"');
  }
  return { ok: errors.length === 0, errors, meta: meta ?? null };
}
