#!/usr/bin/env node
// ABS-023 · Auditoría reproducible de GLB del catálogo PiezaClave.
// Reutiliza los validadores existentes del proyecto:
//   - public/builder3d/glb-parse.js  (parseGlb, validateGlbContract)
//   - public/builder3d/models.js     (GLB_ASSETS, GLB_REGISTRY, entryAssets, lodVariant)
// No genera geometría ni modifica archivos del repositorio auditado.
//
// Uso:
//   node scripts/auditar_glb.mjs --root <worktree PiezaClave> [--out <dir evidencia>]
//
// Salidas: <out>/glb-auditoria.json y <out>/glb-auditoria.csv
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const arg = (flag, fallback) => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const ROOT = resolve(arg('--root', new URL('../../', import.meta.url).pathname));
const OUT = resolve(arg('--out', new URL('./evidencia/', import.meta.url).pathname));
const TOL_MM = Number(arg('--tol-mm', '0.2'));

const base = pathToFileURL(join(ROOT, 'public/builder3d/')).href;
const { parseGlb, validateGlbContract } = await import(base + 'glb-parse.js');
const { GLB_ASSETS, GLB_REGISTRY, GLB_LOD1, entryAssets, DEFAULT_RIGHTS_CONTEXT } = await import(base + 'models.js');
const { assertAssetUsable, publicationGate } = await import(base + 'rights.js');

const sha256 = buf => createHash('sha256').update(buf).digest('hex');
const rotate = (q, v) => {
  const [x, y, z, w] = q;
  const [vx, vy, vz] = v;
  const ix = w * vx + y * vz - z * vy;
  const iy = w * vy + z * vx - x * vz;
  const iz = w * vz + x * vy - y * vx;
  const iw = -x * vx - y * vy - z * vz;
  return [ix * w + iw * -x + iy * -z - iz * -y,
    iy * w + iw * -y + iz * -x - ix * -z,
    iz * w + iw * -z + ix * -y - iy * -x];
};

function worldTransforms(parsed) {
  const byIndex = new Map(parsed.nodes.map(n => [n.index, n]));
  const cache = new Map();
  const get = index => {
    if (cache.has(index)) return cache.get(index);
    const n = byIndex.get(index);
    let parent = { q: [0, 0, 0, 1], t: [0, 0, 0] };
    if (n.parent !== null && n.parent !== undefined) parent = get(n.parent);
    const nq = n.transform.rotation, nt = n.transform.translation;
    const q = [
      parent.q[3] * nq[0] + parent.q[0] * nq[3] + parent.q[1] * nq[2] - parent.q[2] * nq[1],
      parent.q[3] * nq[1] - parent.q[0] * nq[2] + parent.q[1] * nq[3] + parent.q[2] * nq[0],
      parent.q[3] * nq[2] + parent.q[0] * nq[1] - parent.q[1] * nq[0] + parent.q[2] * nq[3],
      parent.q[3] * nq[3] - parent.q[0] * nq[0] - parent.q[1] * nq[1] - parent.q[2] * nq[2],
    ];
    const qt = rotate(parent.q, nt);
    const world = { q, t: [qt[0] + parent.t[0], qt[1] + parent.t[1], qt[2] + parent.t[2]] };
    cache.set(index, world);
    return world;
  };
  return { get };
}

function bboxMm(parsed) {
  const wt = worldTransforms(parsed);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  let vertices = 0, primitives = 0;
  for (const mesh of parsed.meshes) {
    const { q, t } = wt.get(mesh.node);
    const arr = mesh.positions.array;
    vertices += mesh.positions.count;
    primitives++;
    for (let i = 0; i < arr.length; i += 3) {
      const p = rotate(q, [arr[i], arr[i + 1], arr[i + 2]]);
      for (let k = 0; k < 3; k++) {
        const v = (p[k] + t[k]) * 1000;
        if (v < min[k]) min[k] = v;
        if (v > max[k]) max[k] = v;
      }
    }
  }
  return { min, max, extent: min.map((v, k) => max[k] - v), vertices, primitives };
}

const targetDims = (meta) => {
  const d = meta?.schema === 1 ? meta.dimensions_mm : meta?.dimensionsMm;
  if (!d) return null;
  return meta.category === 'gpu'
    ? { length: d.length, height: d.height, thickness: d.thickness }
    : { width: d.width, height: d.height, depth: d.depth };
};

// Mapa assetId -> entrada del registro (para derechos/LOD).
const registryByAsset = new Map();
for (const entry of Object.values(GLB_REGISTRY)) {
  for (const lod of [0, 1]) {
    for (const a of entryAssets(entry, lod)) registryByAsset.set(a.id, { entry, lod });
  }
}

const lodBaseIds = new Set(Object.keys(GLB_LOD1).map(k => k.replace(/@[^@]+$/, '')));
const registeredLod1Ids = new Set(Object.values(GLB_REGISTRY).map(e => e.lod1?.id).filter(Boolean));
for (const entry of Object.values(GLB_REGISTRY))
  for (const a of entryAssets(entry, 1)) registeredLod1Ids.add(a.id);

const rows = [];
for (const asset of Object.values(GLB_ASSETS)) {
  const file = join(ROOT, 'public/builder3d', asset.url.replace(/^\.\//, ''));
  const errors = [], warnings = [];
  const row = {
    id: asset.id, category: asset.category ?? null,
    lod: asset.id.endsWith('__lod1') ? 1 : 0, file: asset.url,
    bytes_ok: false, sha256_ok: false, parse_ok: false, contract_ok: false,
    license_ok: false, rights_ok: false, dims_ok: false, anchors_ok: false,
    rotor_ok: false, lod_ok: false,
    bbox_mm: null, target_mm: null, dims_delta_max_mm: null, delta_by_axis_mm: null,
    materials: 0, primitives: 0, vertices: 0, triangles: null,
  };
  try {
    if (!existsSync(file)) throw new Error('archivo ausente');
    const buf = readFileSync(file);
    row.bytes = buf.byteLength;
    row.bytes_ok = buf.byteLength === asset.bytes;
    if (!row.bytes_ok) errors.push(`bytes ${buf.byteLength} != registro ${asset.bytes}`);
    const digest = sha256(buf);
    row.sha256_ok = digest === asset.sha256;
    if (!row.sha256_ok) errors.push('SHA-256 no coincide con el registro');

    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    const parsed = parseGlb(ab);
    row.parse_ok = true;
    const meta = parsed.extras?.piezaclave ?? null;
    const contract = validateGlbContract(parsed, meta?.category);
    row.contract_ok = contract.ok;
    if (!contract.ok) errors.push('contrato: ' + contract.errors.join('; '));
    row.triangles = parsed.triangles;
    row.materials = parsed.materials.length;

    // Licencia declarada en el GLB y en el registro.
    const lic = meta?.license;
    const metaLicOk = (typeof lic === 'string' && lic.trim().length > 0) ||
      (lic && typeof lic === 'object' && lic.commercialUse === true && typeof lic.name === 'string' && lic.name.trim());
    const entryLicOk = asset.commercialUse === true && asset.redistribution === true &&
      typeof asset.license === 'string' && asset.license.trim().length > 0;
    row.license_ok = Boolean(metaLicOk && entryLicOk);
    if (!row.license_ok) errors.push('licencia/uso comercial incompleto');

    // Derechos: cada activo GLB_ASSETS lleva su propia entrada (ownGlbRights).
    // Se exige identidad y uso experimental autorizado en territorio ES.
    const reg = registryByAsset.get(asset.id) ?? null;
    row.registry_entry = reg?.entry?.id ?? null;
    const rights = asset.rights;
    let gate = null;
    try {
      gate = rights && rights.assetId === asset.id && rights.sha256 === asset.sha256 &&
        rights.version === asset.version
        ? assertAssetUsable(rights, { ...DEFAULT_RIGHTS_CONTEXT, territory: 'ES' })
        : null;
    } catch { gate = null; }
    row.rights_ok = Boolean(gate);
    row.commercial_gate = rights ? publicationGate(rights, { asset }).commercial === true : false;
    if (!row.rights_ok) errors.push('sin derechos experimentales verificables');

    // LOD: un LOD1 debe derivar de un activo base registrado en GLB_LOD1.
    if (row.lod === 1) {
      const baseId = asset.id.replace(/__lod1$/, '');
      row.lod_ok = (lodBaseIds.has(baseId) || registeredLod1Ids.has(asset.id)) &&
        Object.values(GLB_ASSETS).some(a => a.id === baseId);
    } else {
      row.lod_ok = true;
    }
    if (!row.lod_ok) errors.push('LOD1 sin activo base registrado en GLB_LOD1');

    // Envolvente / escala: extensión del GLB en mm frente a dimensions_mm.
    const bb = bboxMm(parsed);
    row.bbox_mm = bb.extent.map(v => Math.round(v * 1000) / 1000);
    row.primitives = bb.primitives;
    row.vertices = bb.vertices;
    const target = targetDims(meta);
    if (!target) {
      errors.push('meta sin dimensiones');
    } else {
      const t = Object.values(target);
      row.target_mm = t;
      const deltas = t.map((v, k) => Number.isFinite(v) ? bb.extent[k] - v : NaN);
      row.delta_by_axis_mm = deltas.map(v => Number.isFinite(v) ? Math.round(v * 1000) / 1000 : null);
      const maxAbs = Math.max(...deltas.map(v => Number.isFinite(v) ? Math.abs(v) : Infinity));
      row.dims_delta_max_mm = Number.isFinite(maxAbs) ? Math.round(maxAbs * 1000) / 1000 : null;
      row.dims_ok = Number.isFinite(maxAbs) && maxAbs <= TOL_MM;
      if (!row.dims_ok) errors.push(`envolvente fuera de tolerancia (${row.dims_delta_max_mm} mm > ${TOL_MM})`);
    }

    // Anclajes declarados en metadatos: conectores finitos y dentro de la envolvente.
    const conns = Array.isArray(meta?.connectors) ? meta.connectors : [];
    const anchorsOk = conns.every(c => Array.isArray(c.position_m) && c.position_m.length === 3 &&
      c.position_m.every(Number.isFinite) &&
      c.position_m.every((v, k) => v * 1000 >= bb.min[k] - 2 && v * 1000 <= bb.max[k] + 2));
    const fans = meta?.fans;
    const rotorNodes = fans?.rotor_nodes ?? [];
    const names = new Set(parsed.nodes.map(n => n.name));
    const rotorOk = (!fans || (Number.isInteger(fans.count) && fans.count === rotorNodes.length &&
      rotorNodes.every(n => /^fan_rotor_\d+$/.test(n) && names.has(n))));
    row.anchors = conns.length;
    row.rotors = rotorNodes.length;
    row.anchors_ok = anchorsOk;
    row.rotor_ok = rotorOk;
    if (!anchorsOk) errors.push('anclaje de conector fuera de envolvente o no finito');
    if (!rotorOk) errors.push('rotores declarados no verificados en la jerarquía');
    if (meta?.schema !== 1) warnings.push('metadatos en esquema antiguo');
    if (meta?.source?.repo !== 'GABIDUCHE/piezaclave-media-studio') warnings.push('origen no estándar');
  } catch (error) {
    errors.push(String(error.message ?? error));
  }
  row.ok = errors.length === 0;
  row.errors = errors;
  row.warnings = warnings;
  rows.push(row);
}

// --- Resumen ------------------------------------------------------------
const count = pred => rows.filter(pred).length;
const summary = {
  root: ROOT, generatedAt: new Date().toISOString(), toleranceMm: TOL_MM,
  assets: rows.length,
  lod0: count(r => r.lod === 0), lod1: count(r => r.lod === 1),
  totalBytes: rows.reduce((s, r) => s + (r.bytes ?? 0), 0),
  ok: count(r => r.ok), failed: count(r => !r.ok),
  bytes_ok: count(r => r.bytes_ok), sha256_ok: count(r => r.sha256_ok),
  parse_ok: count(r => r.parse_ok), contract_ok: count(r => r.contract_ok),
  license_ok: count(r => r.license_ok), rights_ok: count(r => r.rights_ok),
  dims_ok: count(r => r.dims_ok), anchors_ok: count(r => r.anchors_ok),
  rotor_ok: count(r => r.rotor_ok), lod_ok: count(r => r.lod_ok),
  commercialGateAllowed: count(r => r.commercial_gate === true),
  maxDimsDeltaMm: Math.max(...rows.map(r => r.dims_delta_max_mm ?? Infinity)),
  registryEntries: Object.keys(GLB_REGISTRY).length,
};
const report = { summary, rows };

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'glb-auditoria.json'), JSON.stringify(report, null, 2), 'utf8');

const csvEsc = v => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
const cols = ['id', 'category', 'lod', 'ok', 'bytes_ok', 'sha256_ok', 'parse_ok', 'contract_ok',
  'license_ok', 'rights_ok', 'dims_ok', 'anchors_ok', 'rotor_ok', 'lod_ok', 'bytes',
  'dims_delta_max_mm', 'target_mm', 'bbox_mm', 'triangles', 'materials', 'anchors', 'rotors', 'errors'];
const csv = [cols.join(','), ...rows.map(r => cols.map(c => csvEsc(
  Array.isArray(r[c]) ? r[c].join(' | ') : r[c])).join(','))].join('\n') + '\n';
writeFileSync(join(OUT, 'glb-auditoria.csv'), csv, 'utf8');

console.log(JSON.stringify(summary, null, 2));
if (summary.failed) {
  console.log('\nFallos:');
  for (const r of rows.filter(r => !r.ok)) console.log(' - ' + r.id + ': ' + r.errors.join('; '));
}
process.exit(summary.failed ? 1 : 0);
