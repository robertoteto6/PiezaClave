// Subconjunto autocontenido glTF 2.0. No resuelve referencias ni ejecuta
// decodificadores externos. Los límites se aplican antes de asignar memoria.
export const MAX_BYTES = 3_000_000;
const TYPES = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const integer = n => Number.isSafeInteger(n) && n >= 0;
const vector = (v, n) => Array.isArray(v) && v.length === n && v.every(Number.isFinite);
function requireGlb(ok, reason) {
  if (!ok) throw new Error(reason);
}

export function parseGlb(buffer) {
  const view = new DataView(buffer);
  const u32 = offset => view.getUint32(offset, true);
  requireGlb(buffer.byteLength >= 28 && u32(0) === 0x46546c67, 'No es un GLB');
  requireGlb(u32(4) === 2 && u32(8) === buffer.byteLength && buffer.byteLength <= MAX_BYTES, 'Cabecera GLB inválida');
  const end = 20 + u32(12);
  requireGlb(end % 4 === 0 && end <= 512_020 && end + 8 <= buffer.byteLength &&
    u32(16) === 0x4e4f534a && u32(end + 4) === 0x004e4942 &&
    u32(end) % 4 === 0 && end + 8 + u32(end) === buffer.byteLength, 'Chunks GLB inválidos');
  const json = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(buffer, 20, end - 20)));
  const binStart = end + 8, binLength = json.buffers?.[0]?.byteLength;
  requireGlb(json.asset?.version === '2.0' && json.buffers?.length === 1 && !('uri' in json.buffers[0]) &&
    integer(binLength) && binLength <= u32(end) && u32(end) - binLength < 4, 'Buffer externo o inválido');
  for (const key of ['animations','skins','textures','images','extensionsUsed','extensionsRequired','cameras']) {
    requireGlb(!json[key]?.length, 'GLB no soportado: ' + key);
  }
  requireGlb(!json.extensions && json.nodes?.length <= 512 && (json.materials?.length ?? 0) <= 64, 'Presupuesto de nodos o materiales');
  let decoded = 0, triangles = 0;
  function accessor(index, scalar = false) {
    const acc = json.accessors?.[index];
    requireGlb(integer(index) && acc && !acc.sparse && !acc.normalized && !acc.extensions &&
      (scalar ? acc.type === 'SCALAR' && [5121,5123,5125].includes(acc.componentType)
        : acc.type === 'VEC3' && acc.componentType === 5126), 'Accessor no soportado');
    const data = json.bufferViews?.[acc.bufferView];
    requireGlb(data?.buffer === 0 && !data.extensions, 'BufferView no soportada');
    const ArrayType = TYPES[acc.componentType], size = scalar ? 1 : 3;
    const bytes = ArrayType.BYTES_PER_ELEMENT, elem = size * bytes;
    const start = data.byteOffset ?? 0, offset = acc.byteOffset ?? 0, count = acc.count, stride = data.byteStride ?? elem;
    requireGlb([start, offset, count, stride, data.byteLength].every(integer) && count > 0 && count <= 360000 &&
      start + data.byteLength <= binLength && stride >= elem && stride <= 252 && stride % bytes === 0 &&
      (start + offset) % bytes === 0 && offset + (count - 1) * stride + elem <= data.byteLength, 'Accessor fuera de rango');
    decoded += count * elem;
    requireGlb(decoded <= 12_000_000, 'Presupuesto de atributos');
    const first = binStart + start + offset;
    const array = stride === elem ? new ArrayType(buffer, first, count * size) : new ArrayType(count * size);
    if (stride !== elem) {
      for (let i = 0; i < count; i++) array.set(new ArrayType(buffer, first + i * stride, size), i * size);
    }
    requireGlb(scalar || array.every(Number.isFinite), 'Atributo no finito');
    return { array, itemSize: size, count };
  }

  const materials = (json.materials ?? []).map(m => {
    const p = m.pbrMetallicRoughness ?? {};
    const baseColor = p.baseColorFactor ?? [1,1,1,1], emissive = m.emissiveFactor ?? [0,0,0];
    const metallic = p.metallicFactor ?? 1, roughness = p.roughnessFactor ?? 1;
    requireGlb(!m.extensions && !p.extensions && ![...Object.keys(m), ...Object.keys(p)].some(k => k.endsWith('Texture')) &&
      ['OPAQUE','BLEND'].includes(m.alphaMode ?? 'OPAQUE') && vector(baseColor, 4) && vector(emissive, 3) &&
      [...baseColor, ...emissive, metallic, roughness].every(v => Number.isFinite(v) && v >= 0 && v <= 1), 'Material PBR inválido');
    return { name: m.name ?? '', baseColor, metallic, roughness, emissive, blend: m.alphaMode === 'BLEND', doubleSided: m.doubleSided === true };
  });
  const nodes = [], meshes = [], seen = new Set();
  function visit(index, parent, depth) {
    const node = json.nodes[index];
    requireGlb(integer(index) && node && !seen.has(index) && depth <= 32 && !node.extensions && node.skin === undefined &&
      !node.matrix && node.camera === undefined && !node.weights, 'Jerarquía no soportada');
    seen.add(index);
    const translation = node.translation ?? [0,0,0], rotation = node.rotation ?? [0,0,0,1], scale = node.scale ?? [1,1,1];
    requireGlb(vector(translation, 3) && vector(rotation, 4) && vector(scale, 3) && scale.every(n => n === 1) &&
      Math.abs(Math.hypot(...rotation) - 1) < .0001, 'Transformación GLB inválida');
    const transform = { translation, rotation, scale };
    nodes.push({ index, parent, transform, name: node.name ?? '' });
    if (node.mesh !== undefined) {
      const mesh = json.meshes?.[node.mesh];
      requireGlb(integer(node.mesh) && mesh?.primitives?.length && !mesh.extensions, 'Malla no válida');
      for (const primitive of mesh.primitives) {
        requireGlb((primitive.mode ?? 4) === 4 && !primitive.targets && !primitive.extensions &&
          meshes.length < 40, 'Primitiva no admitida o exceso de llamadas');
        const positions = accessor(primitive.attributes.POSITION);
        const normals = primitive.attributes.NORMAL !== undefined ? accessor(primitive.attributes.NORMAL) : null;
        const indices = primitive.indices !== undefined ? accessor(primitive.indices, true) : null;
        const count = indices?.count ?? positions.count;
        triangles += count / 3;
        requireGlb(count % 3 === 0 && triangles <= 120000 && (!normals || normals.count === positions.count) &&
          (!indices || indices.array.every(i => i < positions.count)) &&
          (primitive.material === undefined || integer(primitive.material) && materials[primitive.material]), 'Triángulos, índices o material inválidos');
        meshes.push({ node: index, name: node.name ?? mesh.name ?? '', positions, normals, indices,
          material: materials[primitive.material] ?? null, transform });
      }
    }
    for (const child of node.children ?? []) visit(child, index, depth + 1);
  }
  for (const root of json.scenes?.[json.scene ?? 0]?.nodes ?? []) visit(root, null, 0);
  requireGlb(meshes.length > 0, 'GLB sin mallas utilizables');
  return { json, nodes, meshes, triangles, materials, extras: json.asset.extras ?? json.extras ?? {} };
}

// Lectura del esquema anterior para diagnóstico. La admisión en producción
// exige además el contrato vigente, hash y registro local de derechos.
export function validateGlbContract(parsed, expectedType) {
  const meta = parsed?.extras?.piezaclave;
  const errors = [];
  if (!meta) errors.push('sin extras.piezaclave');
  else {
    if (meta.category !== expectedType) errors.push('categoría distinta');
    const modern = meta.schema === 1;
    const license = meta.license;
    if (!(license?.commercialUse === true && license.name) &&
        !(modern && typeof license === 'string' && license.trim())) errors.push('licencia incompleta');
    const d = modern ? meta.dimensions_mm : meta.dimensionsMm;
    const dims = modern && meta.category === 'gpu' ? [d?.length, d?.height, d?.thickness] : [d?.width, d?.height, d?.depth];
    if (!dims.every(v => Number.isFinite(v) && v > 0)) errors.push('dimensiones incompletas');
    if (!modern && meta.units !== 'mm') errors.push('units debe ser mm');
  }
  return { ok: !errors.length, errors, meta: meta ?? null };
}
