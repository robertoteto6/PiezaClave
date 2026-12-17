// NS029 · Adaptador de manifiestos ORIGINALES de Codex
// (ABS-015 / ABS-020) al formato interno `piezaclave-asset-registry`,
// sin exigir regenerar las entregas, + sustitución automática
// paramétrico/genérico -> específico con puerta de derechos.
//
// Esquema real adaptado (archivos verificados por SHA-256 el
// 18/12/2026 en ~/workspace/user/files):
// - ASSET-TRANSFER-ABS-015.json {schema:1, base, entries:[{sku,
//   geometryId:"id@1.1", family, manufacturer, fidelity, title,
//   dimensionsMm{x,y,z}, officialDimensionsMm[3]|null,
//   slotsOccupied, source, anchors[{id,kind:slot|mount|socket,
//   posMm, insertionAxisMm|spinAxisMm, connector, fanDiameterMm,
//   status:"illustrative"}], connectorSignature,
//   axisTransform{sourceToGLTF, mountNS026, determinant},
//   fansAnimatable, rights{labOnly,commercialDisplay,
//   webDistribution}, lod:{lod0/lod1{file,sha256,bytes,triangles}},
//   id, eligibility:"private-review", mechanicalAcceptance}]}.
// - ABS-020-ASSET-TRANSFER.json {schema:1, mode:"private-only",
//   base, assets:{clave:{id, sku, manufacturer, geometryId:"id@2.0",
//   dimensionsMm, slotsCommercial, slotsOccupied, anchors[+
//   constraint:false, normal, rollReference],
//   axisTransform{mountColumns, export_yup, determinant},
//   rights{labOnly,...}, minMm, maxMm,
//   keepouts{physicalFitCertified:false}, io, master{file,sha256},
//   lod:{lod0/lod1{file,sha256,id,version,bytes,triangles,measured,
//   errorsMm,khronos,rights{mpn:null,gtin:null,permissions{
//   experimentalUse,commercialDisplay:false,webDistribution:false},
//   reviewState:"restringido",identityVerified:false,
//   geometryVerified:false}}}}}}.
// - ABS-020-REGISTRO-MECANICO.json {units:"mm", mesh:"m",
//   origin:"pcie.finger", constraint:"... Anchor poses are
//   illustrative.", assets:[...sin lod...], assemblies,
//   fixtureIntersections, terminalBVH}: suplemento mecánico, NO un
//   manifiesto importable por sí solo (sin GLB/LOD se rechaza).
// - ABS-020-LICENCIAS.csv (archivo,sha256,referencia,procedencia,
//   uso,comercial=false,redistribucion=false): suplemento de
//   licencias; si se aporta, cada LOD debe casar archivo+SHA-256.
//
// Además se aceptan variantes plausibles ya previstas en el
// contrato (array raíz, {assets|modelos|entries|items:[...]},
// sku/ean/mpn/gtin, dimensions{length,width,height,thickness} /
// envelopeMm / dimsMm, anchors/anclajes, materials/materiales,
// lods[]/lod{}, sha256/hash, license/licencia/permisos/derechos,
// orientation/orientacion/upAxis/forwardAxis/ejeFrontal).
//
// Reglas duras:
// - Nunca a medias: cualquier error => manifiesto rechazado entero
//   con motivos; no se degrada ni se inventa (EAN ausente = null).
// - Las entregas reales son labOnly/private-review con anclajes
//   ilustrativos y aceptación mecánica pendiente: entran como
//   `especifico-experimental` (o `generico-ilustrativo` las GEN-*
//   sin fuente ni cotas oficiales), JAMÁS como validadas ni
//   comerciales. Reclamar validado/comercial contradicho por la
//   evidencia (anclajes ilustrativos, physicalFitCertified:false,
//   identityVerified:false, labOnly) se rechaza.
// - Origen PCIe: anclaje `pcie.finger` en [0,0,0]; transformadas de
//   ejes rígidas ortonormales con determinante calculado = +1
//   (espejo det=-1, escala o ejes no ortogonales = rechazo).
// - Sustitución automática solo donde la licencia permite el
//   entorno: experimental/labOnly solo privado/lab; preview
//   pública exige validado/autorizado con licencia web documentada;
//   comercial exige autorizado-comercial con licencia comercial.
import { validateAssetManifest, validateCommercialLicense,
  ASSET_STATES } from './asset-registry.js';
import { ABS020_SPEC, RIGHTS_STATES } from './asset-engine.js';
import { isValidGtin } from './catalog-sync.js';
import { representationFor, REPRESENTATION_LABELS }
  from './catalog-representation.js';

export const MANIFEST_ADAPTER_SCHEMA = Object.freeze({
  id: 'piezaclave-manifest-adapter', version: '1.0.0',
  internalSchema: 'piezaclave-asset-registry',
  sourceSchemas: Object.freeze([
    'ASSET-TRANSFER-ABS-015.json (schema:1, entries[])',
    'ABS-020-ASSET-TRANSFER.json (schema:1, mode:private-only, assets{})',
    'ABS-020-REGISTRO-MECANICO.json (suplemento, sin LOD)',
    'ABS-020-LICENCIAS.csv (suplemento de licencias)',
  ]),
});

const isObj = v => v != null && typeof v === 'object' && !Array.isArray(v);
const isVec3 = v => Array.isArray(v) && v.length === 3 &&
  v.every(Number.isFinite);
const nonEmpty = v => typeof v === 'string' && v.trim().length > 0;
const SHA256_RE = /^[0-9a-f]{64}$/;
const EPS = 1e-6;
const SPECIFIC_STATES = Object.freeze(['especifico-experimental',
  'especifico-validado', 'autorizado-comercial']);

// Primer campo presente (no undefined) de una lista de alias.
const pick = (obj, names) => {
  if (!isObj(obj)) return undefined;
  for (const n of names) if (obj[n] !== undefined) return obj[n];
  return undefined;
};
const asIdString = v => (typeof v === 'number' && Number.isFinite(v))
  ? String(v) : (nonEmpty(v) ? v.trim() : null);
const normKey = v => nonEmpty(v)
  ? v.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '') : null;

/* ---------- vectores / matrices rígidas ---------- */
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = a => Math.sqrt(dot(a, a));
export function validateUnitAxis(v, label = 'eje') {
  if (!isVec3(v)) return [`${label}: debe ser vector [x,y,z] finito`];
  const n = norm(v);
  if (Math.abs(n - 1) > 1e-3)
    return [`${label}: no es unitario (|v|=${n.toFixed(4)})`];
  return [];
}
const det3 = m =>
  m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
  m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
  m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);

// Matriz 3x3 rígida: filas y columnas unitarias y ortogonales
// (sin escala ni cizalla) y determinante +1 (rotación propia;
// det=-1 sería espejo y falsearía la geometría).
export function validateRigidMatrix(m, label = 'matriz') {
  const errors = [];
  if (!Array.isArray(m) || m.length !== 3 || !m.every(isVec3))
    return { ok: false, determinant: null,
      errors: [`${label}: debe ser matriz 3x3 finita`] };
  const cols = [0, 1, 2].map(j => [m[0][j], m[1][j], m[2][j]]);
  for (const [name, vecs] of [['fila', m], ['columna', cols]])
    vecs.forEach((v, i) => {
      if (Math.abs(norm(v) - 1) > 1e-3)
        errors.push(`${label}: ${name} ${i} no unitaria (escala prohibida)`);
      for (let j = i + 1; j < 3; j++)
        if (Math.abs(dot(v, vecs[j])) > 1e-3)
          errors.push(`${label}: ${name}s ${i}/${j} no ortogonales`);
    });
  const determinant = det3(m);
  if (Math.abs(determinant - 1) > 1e-3)
    errors.push(`${label}: determinante ${determinant.toFixed(4)} ≠ +1 ` +
      '(solo transformada rígida propia; espejo/escala rechazados)');
  return { ok: errors.length === 0, determinant, errors };
}

const AXIS_STRINGS = Object.freeze({
  x: [1, 0, 0], '+x': [1, 0, 0], '-x': [-1, 0, 0],
  y: [0, 1, 0], '+y': [0, 1, 0], '-y': [0, -1, 0],
  z: [0, 0, 1], '+z': [0, 0, 1], '-z': [0, 0, -1],
});
const parseAxis = v => {
  if (isVec3(v)) return [...v];
  if (nonEmpty(v)) return AXIS_STRINGS[v.trim().toLowerCase()] ?? null;
  if (isObj(v) && ['x', 'y', 'z'].every(k => Number.isFinite(v[k])))
    return [v.x, v.y, v.z];
  return null;
};

/* ---------- identidad fabricante / SKU / MPN / EAN ---------- */

// Relación verificable entrada<->producto del catálogo central.
// SKU y MPN son la misma vía exacta (el `sku` de Codex es el MPN
// del fabricante, p. ej. DUAL-RTX5070-O12G); EAN/GTIN puede faltar
// en el manifiesto (gtin:null) y entonces NO se inventa: casa por
// SKU/MPN y queda `eanVerified:false`. Fabricante distinto entre
// manifiesto y catálogo = contradicción, no coincidencia.
export function matchEntryToProduct(entry, product) {
  const errors = [], warnings = [];
  const id = isObj(entry?.identity) ? entry.identity : (entry ?? {});
  const p = isObj(product) ? product : {};
  const manifestIds = new Set([id.sku, id.mpn].filter(nonEmpty)
    .map(s => s.trim()));
  const productIds = new Set([p.sku, p.mpn, p.reference, p.partNumber]
    .filter(nonEmpty).map(s => s.trim()));
  const skuMatch = [...manifestIds].some(s => productIds.has(s));
  const manifestEan = asIdString(id.ean ?? id.gtin);
  const productEan = asIdString(p.ean ?? p.gtin);
  if (manifestEan && !isValidGtin(manifestEan))
    errors.push(`EAN/GTIN del manifiesto con checksum inválido: ${manifestEan}`);
  if (productEan && !isValidGtin(productEan))
    errors.push(`EAN/GTIN del producto con checksum inválido: ${productEan}`);
  const eanMatch = Boolean(manifestEan && productEan &&
    manifestEan === productEan);
  if (manifestEan && productEan && manifestEan !== productEan)
    errors.push(`EAN del manifiesto (${manifestEan}) ≠ EAN del producto (${productEan})`);
  if (manifestIds.size && productIds.size && !skuMatch)
    errors.push(`SKU/MPN del manifiesto (${[...manifestIds].join('/')}) ` +
      `≠ SKU/MPN del producto (${[...productIds].join('/')})`);
  const mBrand = normKey(id.brand ?? entry?.manufacturer);
  const pBrand = normKey(p.brand ?? p.manufacturer ?? p.fabricante);
  let manufacturerMatch = null;
  if (mBrand && pBrand) {
    manufacturerMatch = mBrand === pBrand;
    if (!manufacturerMatch)
      errors.push(`fabricante del manifiesto (${id.brand ?? entry?.manufacturer}) ` +
        `≠ fabricante del producto (${p.brand ?? p.manufacturer ?? p.fabricante})`);
  } else if (mBrand && !pBrand)
    warnings.push('producto sin fabricante en catálogo: fabricante no verificado');
  const match = errors.length ? null
    : skuMatch ? 'sku-mpn' : eanMatch ? 'ean' : null;
  return { match, skuMatch, eanMatch, eanVerified: eanMatch,
    manufacturerMatch, errors, warnings };
}

/* ---------- suplementos: licencias CSV + registro mecánico ---------- */

const parseBool = v => {
  if (typeof v === 'boolean') return v;
  if (nonEmpty(v)) {
    const s = v.trim().toLowerCase();
    if (['true', 'sí', 'si', 'yes', '1'].includes(s)) return true;
    if (['false', 'no', '0'].includes(s)) return false;
  }
  return null;
};

// ABS-020-LICENCIAS.csv: archivo,sha256,referencia,procedencia,
// uso,comercial,redistribucion. Parser CSV mínimo con comillas.
export function parseLicensesCsv(text) {
  const errors = [], rows = [];
  if (!nonEmpty(text)) return { ok: false, rows,
    errors: ['CSV de licencias vacío o ausente'] };
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/)
    .filter(l => l.trim().length);
  const split = line => {
    const out = []; let cur = '', quoted = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (quoted) {
        if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (c === '"') quoted = false;
        else cur += c;
      } else if (c === '"') quoted = true;
      else if (c === ',') { out.push(cur); cur = ''; }
      else cur += c;
    }
    out.push(cur);
    return out.map(s => s.trim());
  };
  const header = split(lines[0] ?? '').map(h => h.toLowerCase());
  const expected = ['archivo', 'sha256', 'referencia', 'procedencia',
    'uso', 'comercial', 'redistribucion'];
  if (JSON.stringify(header) !== JSON.stringify(expected))
    errors.push(`cabecera CSV inesperada: ${header.join(',')} ` +
      `(esperada: ${expected.join(',')})`);
  for (const line of lines.slice(1)) {
    const cells = split(line);
    if (cells.length !== expected.length) {
      errors.push(`fila CSV con ${cells.length} columnas: ${line.slice(0, 80)}`);
      continue;
    }
    const [archivo, sha256, referencia, procedencia, uso,
      comercial, redistribucion] = cells;
    const row = { archivo, sha256: sha256.toLowerCase(), referencia,
      procedencia, uso, comercial: parseBool(comercial),
      redistribucion: parseBool(redistribucion) };
    if (!nonEmpty(archivo)) errors.push('fila CSV sin archivo');
    if (!SHA256_RE.test(row.sha256))
      errors.push(`CSV ${archivo}: sha256 con formato inválido`);
    if (row.comercial == null || row.redistribucion == null)
      errors.push(`CSV ${archivo}: comercial/redistribucion deben ser true/false`);
    rows.push(row);
  }
  return { ok: errors.length === 0, rows, errors };
}

// ABS-020-REGISTRO-MECANICO.json como suplemento: valida la
// cabecera (mm, malla en m, origen pcie.finger, anclajes
// ilustrativos) e indexa sus assets por id/geometryId/sku.
export function parseMechanicalRegistry(raw) {
  const errors = [], warnings = [];
  if (!isObj(raw) || !Array.isArray(raw.assets))
    return { ok: false, byId: new Map(), errors:
      ['registro mecánico sin assets[]'], warnings };
  if (raw.units !== 'mm')
    errors.push(`registro mecánico: units debe ser mm (actual: ${raw.units})`);
  if (raw.mesh != null && raw.mesh !== 'm')
    warnings.push(`registro mecánico: mesh=${raw.mesh} (esperado m)`);
  if (raw.origin !== 'pcie.finger')
    errors.push(`registro mecánico: origin debe ser pcie.finger ` +
      `(actual: ${raw.origin ?? 'ausente'})`);
  const byId = new Map();
  for (const a of raw.assets) {
    for (const key of [a?.id, a?.geometryId, a?.sku])
      if (nonEmpty(key) && !byId.has(key)) byId.set(key, a);
  }
  return { ok: errors.length === 0, byId, origin: raw.origin ?? null,
    constraint: raw.constraint ?? null, errors, warnings };
}

/* ---------- normalización de un activo original ---------- */

const CATEGORY_ALIASES = Object.freeze({
  gpu: 'gpu', grafica: 'gpu', 'tarjeta-grafica': 'gpu',
  'graphics-card': 'gpu', board: 'board', motherboard: 'board',
  placa: 'board', 'placa-base': 'board', ram: 'ram', memoria: 'ram',
  psu: 'psu', fuente: 'psu', case: 'case', caja: 'case',
  chasis: 'case', cooler: 'cooler', disipador: 'cooler',
  refrigeracion: 'cooler', fans: 'fans', fan: 'fans',
  ventilador: 'fans', ventiladores: 'fans', ssd: 'ssd',
  almacenamiento: 'ssd', storage: 'ssd', cpu: 'cpu',
  procesador: 'cpu',
});
const STATE_ALIASES = Object.freeze({
  experimental: 'especifico-experimental',
  'private-review': 'especifico-experimental',
  'private-only': 'especifico-experimental',
  validado: 'especifico-validado', validated: 'especifico-validado',
  comercial: 'autorizado-comercial',
  'authorized-commercial': 'autorizado-comercial',
  generico: 'generico-ilustrativo', generic: 'generico-ilustrativo',
  parametrico: 'parametrico-dimensional',
});
const ANCHOR_KIND_ALIASES = Object.freeze({
  'pcie-edge': 'pcie-edge', pcie: 'pcie-edge', slot: 'pcie-edge',
  bracket: 'bracket', 'power-connector': 'power-connector',
  power: 'power-connector', socket: 'power-connector',
  'fan-pivot': 'fan-pivot', fan: 'fan-pivot',
  'mounting-hole': 'mounting-hole', mount: 'mounting-hole',
  'io-port': 'io-port', io: 'io-port', 'tube-port': 'tube-port',
  'cable-anchor': 'cable-anchor', cable: 'cable-anchor',
  origin: 'origin',
});

const normalizeVersion = v => {
  if (v == null) return null;
  const s = String(v).trim().replace(/^v/i, '');
  const m = s.match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?(-[0-9A-Za-z.-]+)?$/);
  if (!m) return null;
  return `${m[1]}.${m[2] ?? 0}.${m[3] ?? 0}${m[4] ?? ''}`;
};

const normalizeSha = (v, label, errors, warnings) => {
  if (!nonEmpty(v)) { errors.push(`${label}: falta sha256`); return null; }
  const s = v.trim();
  if (/^[0-9A-F]{64}$/.test(s) && s !== s.toLowerCase())
    warnings.push(`${label}: sha256 en mayúsculas, normalizado a minúsculas`);
  const lower = s.toLowerCase().replace(/^sha256:/, '');
  if (!SHA256_RE.test(lower)) {
    errors.push(`${label}: sha256 debe ser hexadecimal de 64 caracteres`);
    return null;
  }
  return lower;
};

// Dimensiones -> envelopeMm{x,y,z}. Convención del visor (ver
// compareEnvelope): x=length, y=height, z=thickness/width.
function normalizeDimensions(raw, errors, warnings) {
  const candidates = [];
  const pushEnv = (label, x, y, z) => {
    if ([x, y, z].every(v => Number.isFinite(v) && v > 0))
      candidates.push({ label, env: { x, y, z } });
    else if ([x, y, z].some(v => v != null))
      errors.push(`${label}: dimensiones incompletas o no positivas`);
  };
  for (const name of ['dimensionsMm', 'envelopeMm', 'envolventeMm',
      'dimsMm', 'dimensionesMm', 'envelope', 'envolvente',
      'boundingBoxMm', 'bboxMm']) {
    const d = raw[name];
    if (isObj(d) && ['x', 'y', 'z'].some(k => d[k] !== undefined))
      pushEnv(name, d.x, d.y, d.z);
    else if (Array.isArray(d) && d.length === 3)
      pushEnv(name, d[0], d[1], d[2]);
  }
  for (const name of ['dimensions', 'dimensiones', 'medidasMm',
      'sizeMm']) {
    const d = raw[name];
    if (!isObj(d)) continue;
    const length = pick(d, ['length', 'lengthMm', 'largo', 'largoMm', 'x']);
    const height = pick(d, ['height', 'heightMm', 'alto', 'altoMm', 'y']);
    const thick = pick(d, ['thickness', 'thicknessMm', 'grosor',
      'grosorMm', 'width', 'widthMm', 'ancho', 'anchoMm', 'depth',
      'depthMm', 'profundidad', 'z']);
    if ([length, height, thick].some(v => v !== undefined))
      pushEnv(name, length, height, thick);
  }
  if (!candidates.length) {
    if (!errors.length)
      errors.push('sin dimensiones: falta dimensionsMm/envelopeMm/dimsMm');
    return null;
  }
  const [first, ...rest] = candidates;
  for (const c of rest)
    for (const k of ['x', 'y', 'z'])
      if (Math.abs(c.env[k] - first.env[k]) > 0.1)
        errors.push(`dimensiones contradictorias: ${first.label}.${k}=` +
          `${first.env[k]} ≠ ${c.label}.${k}=${c.env[k]}`);
  // Cotas oficiales declaradas (ABS-015): deben coincidir; las
  // genéricas traen [null,null,null] y eso se declara, no se rellena.
  const official = raw.officialDimensionsMm;
  if (Array.isArray(official) && official.some(v => v != null)) {
    if (official.length !== 3 ||
        !official.every(v => Number.isFinite(v) && v > 0))
      errors.push('officialDimensionsMm incompleto o no positivo');
    else ['x', 'y', 'z'].forEach((k, i) => {
      if (Math.abs(official[i] - first.env[k]) > 0.1)
        errors.push(`dimensionsMm.${k}=${first.env[k]} ≠ ` +
          `officialDimensionsMm[${i}]=${official[i]}`);
    });
  }
  // minMm/maxMm (ABS-020): el span debe ser la envolvente.
  if (isVec3(raw.minMm) && isVec3(raw.maxMm))
    ['x', 'y', 'z'].forEach((k, i) => {
      const span = raw.maxMm[i] - raw.minMm[i];
      if (Math.abs(span - first.env[k]) > 0.1)
        errors.push(`span minMm/maxMm ${k}=${span.toFixed(2)} ≠ ` +
          `dimensionsMm.${k}=${first.env[k]}`);
    });
  else if (raw.minMm !== undefined || raw.maxMm !== undefined)
    warnings.push('minMm/maxMm incompletos: span no verificado');
  return first.env;
}

function normalizeAnchors(raw, category, errors, warnings) {
  const list = pick(raw, ['anchors', 'anclajes', 'mounts', 'fijaciones']);
  if (list === undefined) {
    warnings.push('sin anclajes declarados en el manifiesto original');
    return [];
  }
  if (!Array.isArray(list)) { errors.push('anchors/anclajes debe ser lista'); return []; }
  const anchors = [], seen = new Set();
  for (const a of list) {
    if (!isObj(a)) { errors.push('anclaje no es un objeto'); continue; }
    const id = asIdString(pick(a, ['id', 'nombre', 'name']));
    if (!id || seen.has(id)) {
      errors.push(`anclaje sin id o duplicado: ${id ?? 'ausente'}`); continue;
    }
    seen.add(id);
    const rawKind = asIdString(pick(a, ['kind', 'tipo', 'type']));
    // Kind real de Codex es genérico (slot/mount/socket): el id
    // semántico manda (pcie.finger, pcie.bracket, power.*, fan.*).
    let kind = null;
    if (/^pcie\.finger/.test(id)) kind = 'pcie-edge';
    else if (/^pcie\.bracket/.test(id)) kind = 'bracket';
    else if (/^power\./.test(id)) kind = 'power-connector';
    else if (/^fan\./.test(id)) kind = 'fan-pivot';
    else kind = ANCHOR_KIND_ALIASES[rawKind?.toLowerCase()] ?? null;
    if (!kind || !ABS020_SPEC.anchorKinds.includes(kind)) {
      errors.push(`anclaje ${id}: tipo no admitido ${rawKind ?? 'ausente'}`);
      continue;
    }
    const positionMm = pick(a, ['posMm', 'positionMm', 'posicionMm',
      'position', 'pos']);
    if (!isVec3(positionMm)) {
      errors.push(`anclaje ${id}: posMm/positionMm inválido`); continue;
    }
    const axisRaw = pick(a, ['insertionAxisMm', 'spinAxisMm', 'axis',
      'eje', 'axisMm']);
    const axisKind = a.insertionAxisMm !== undefined ? 'insertion'
      : a.spinAxisMm !== undefined ? 'spin' : axisRaw !== undefined
        ? 'axis' : null;
    const axis = axisRaw !== undefined ? parseAxis(axisRaw) : null;
    if (axisRaw !== undefined) {
      if (!axis) errors.push(`anclaje ${id}: eje inválido`);
      else errors.push(...validateUnitAxis(axis, `anclaje ${id} eje`));
    }
    const normalRaw = pick(a, ['normal', 'normalMm']);
    const normal = normalRaw !== undefined ? parseAxis(normalRaw) : null;
    if (normalRaw !== undefined) {
      if (!normal) errors.push(`anclaje ${id}: normal inválida`);
      else errors.push(...validateUnitAxis(normal, `anclaje ${id} normal`));
    }
    const roll = a.rollReference !== undefined
      ? parseAxis(a.rollReference) : null;
    if (a.rollReference !== undefined) {
      if (!roll) errors.push(`anclaje ${id}: rollReference inválida`);
      else {
        errors.push(...validateUnitAxis(roll, `anclaje ${id} rollReference`));
        if (axis && Math.abs(dot(axis, roll)) > 1e-3)
          errors.push(`anclaje ${id}: rollReference no ortogonal al eje`);
      }
    }
    // Ilustrativo = NO certificado, aunque la pose parezca exacta.
    const status = asIdString(a.status ?? a.estado) ?? null;
    const certified = (status === 'certified' || status === 'verified' ||
      status === 'certificado') && a.constraint === true;
    anchors.push({
      id, kind, sourceKind: rawKind, positionMm: [...positionMm],
      normal: normal ?? axis ?? null, axis, axisKind,
      rollReference: roll, status, constraint: a.constraint === true,
      certified,
      connector: asIdString(a.connector ?? a.conector),
      fanDiameterMm: Number.isFinite(a.fanDiameterMm) ? a.fanDiameterMm : null,
      fanDepthMm: Number.isFinite(a.fanDepthMm) ? a.fanDepthMm : null,
      spinDirection: Number.isFinite(a.spinDirection) ? a.spinDirection : null,
      keepoutMm: a.keepoutMm ?? null,
    });
  }
  const illustrative = anchors.filter(a => !a.certified);
  if (illustrative.length)
    warnings.push(`anclajes ilustrativos no certificados: ` +
      illustrative.map(a => a.id).join(', '));
  if (category === 'gpu') {
    const finger = anchors.find(a => a.id === 'pcie.finger');
    if (!finger)
      errors.push('GPU sin anclaje pcie.finger (origen PCIe obligatorio)');
    else if (finger.positionMm.some(v => Math.abs(v) > EPS))
      errors.push(`origen PCIe: pcie.finger debe estar en [0,0,0] ` +
        `(actual: [${finger.positionMm.join(',')}])`);
  }
  return anchors;
}

function normalizeOrientation(raw, errors, warnings) {
  const src = isObj(pick(raw, ['orientation', 'orientacion']))
    ? pick(raw, ['orientation', 'orientacion']) : raw;
  const upRaw = pick(src, ['upAxis', 'up', 'ejeArriba', 'ejeSuperior']);
  const fwdRaw = pick(src, ['forwardAxis', 'forward', 'ejeFrontal',
    'frontAxis']);
  const upAxis = upRaw !== undefined ? parseAxis(upRaw) : null;
  const forwardAxis = fwdRaw !== undefined ? parseAxis(fwdRaw) : null;
  if (upRaw !== undefined && !upAxis) errors.push('upAxis inválido');
  if (fwdRaw !== undefined && !forwardAxis)
    errors.push('forwardAxis/ejeFrontal inválido');
  if (upAxis) errors.push(...validateUnitAxis(upAxis, 'upAxis'));
  if (forwardAxis)
    errors.push(...validateUnitAxis(forwardAxis, 'forwardAxis'));
  if (upAxis && forwardAxis && Math.abs(dot(upAxis, forwardAxis)) > 1e-3)
    errors.push('upAxis y forwardAxis no son ortogonales');
  const origin = asIdString(pick(src, ['origin', 'origen'])) ??
    (raw.anchors?.some?.(a => a?.id === 'pcie.finger')
      ? 'pcie.finger' : null);
  // Transformadas reales ABS-015/020: matrices rígidas det=+1.
  const at = isObj(raw.axisTransform) ? raw.axisTransform : null;
  const matrices = {};
  let determinant = null;
  if (at) {
    for (const name of ['sourceToGLTF', 'mountNS026', 'mountColumns',
        'mount', 'matrix']) {
      if (at[name] === undefined) continue;
      const v = validateRigidMatrix(at[name], `axisTransform.${name}`);
      errors.push(...v.errors);
      matrices[name] = at[name].map(r => [...r]);
      determinant = v.determinant;
    }
    if (!Object.keys(matrices).length)
      errors.push('axisTransform sin matriz (sourceToGLTF/mountNS026/mountColumns)');
    if (at.determinant !== undefined) {
      if (!Number.isFinite(at.determinant) ||
          Math.abs(at.determinant - 1) > EPS)
        errors.push(`axisTransform.determinant debe ser 1 ` +
          `(actual: ${at.determinant})`);
      else if (determinant != null &&
          Math.abs(at.determinant - determinant) > 1e-3)
        errors.push('axisTransform.determinant declarado ≠ calculado');
    }
  }
  if (!at && !upAxis && !forwardAxis)
    warnings.push('sin orientación declarada (axisTransform/upAxis/forwardAxis)');
  return { upAxis, forwardAxis, origin, axisTransform: at ? {
    matrices, determinant,
    exportYup: at.export_yup ?? at.exportYup ?? null,
    basis: asIdString(at.basis),
  } : null };
}

function normalizeMaterials(raw, errors, warnings) {
  const list = pick(raw, ['materials', 'materiales']);
  if (list === undefined) {
    warnings.push('sin materiales declarados en el manifiesto original');
    return [];
  }
  if (!Array.isArray(list)) { errors.push('materials/materiales debe ser lista'); return []; }
  const out = [];
  for (const m of list) {
    const name = nonEmpty(m) ? m.trim()
      : isObj(m) ? asIdString(pick(m, ['name', 'nombre', 'id'])) : null;
    if (!name) { errors.push('material sin nombre válido'); continue; }
    if (!out.includes(name)) out.push(name);
  }
  return out;
}

// Derechos: forma real rights/permissions + variantes
// license/licencia/permisos/derechos. Ausencia de permiso nunca
// equivale a autorización: por defecto restringido/lab.
function normalizeLicense(raw, lodRights, errors, warnings) {
  const rights = isObj(raw.rights) ? raw.rights : {};
  const licRaw = pick(raw, ['license', 'licencia', 'permisos',
    'derechos']);
  const lic = isObj(licRaw) ? licRaw : {};
  const perms = isObj(lodRights?.permissions) ? lodRights.permissions
    : isObj(lic.permissions) ? lic.permissions
    : isObj(lic.permisos) ? lic.permisos : {};
  const flag = (...vals) => {
    const found = vals.filter(v => v !== undefined && v !== null);
    if (found.some(v => v !== found[0]))
      errors.push('derechos contradictorios entre rights/license/permissions');
    return found.length ? parseBool(found[0]) : null;
  };
  const labOnly = flag(rights.labOnly, lic.labOnly, lic.soloLaboratorio);
  const commercialDisplay = flag(rights.commercialDisplay,
    perms.commercialDisplay, lic.commercialDisplay, lic.comercial);
  const webDistribution = flag(rights.webDistribution,
    perms.webDistribution, lic.webDistribution, lic.redistribucion,
    lic.web);
  const experimentalUse = flag(perms.experimentalUse,
    lic.experimentalUse, lic.experimental);
  if (labOnly === true && (commercialDisplay === true ||
      webDistribution === true))
    errors.push('labOnly:true contradice commercialDisplay/webDistribution:true');
  const declaredState = asIdString(pick(lic, ['state', 'estado'])) ??
    asIdString(lodRights?.reviewState);
  let state = RIGHTS_STATES.includes(declaredState)
    ? declaredState : null;
  const scopeRaw = pick(lic, ['scope', 'alcance']);
  const scope = Array.isArray(scopeRaw) ? [...scopeRaw] : [];
  if (labOnly === true || experimentalUse === true) {
    if (!scope.includes('lab')) scope.push('lab');
    if (state === 'autorizado')
      errors.push('licencia autorizada contradicha por labOnly/experimental');
    state = state ?? 'restringido';
  }
  if (webDistribution === true && !scope.includes('public'))
    scope.push('public');
  if (commercialDisplay === true && !scope.includes('commercial'))
    scope.push('commercial');
  if (!state) {
    state = (webDistribution === true || commercialDisplay === true)
      ? 'pendiente' : 'desconocido';
    warnings.push('licencia sin estado declarado: no autoriza publicación');
  }
  return {
    state, scope,
    labOnly: labOnly === true,
    commercialDisplay: commercialDisplay ?? false,
    webDistribution: webDistribution ?? false,
    experimentalUse: experimentalUse ?? (labOnly === true),
    evidenceRef: asIdString(pick(lic, ['evidenceRef', 'evidence',
      'evidencia'])) ?? asIdString(lodRights?.licenseEvidence),
    licensor: asIdString(pick(lic, ['licensor', 'licenciante'])) ??
      asIdString(lodRights?.rightsHolder),
    licenseText: nonEmpty(licRaw) ? licRaw
      : asIdString(lodRights?.license) ?? asIdString(lic.text),
    coversSkus: Array.isArray(lic.coversSkus) ? [...lic.coversSkus] : undefined,
    grantedAt: lic.grantedAt ?? lodRights?.grantedAt ?? null,
    expiresAt: lic.expiresAt ?? lodRights?.expiresAt ?? null,
  };
}

function normalizeLods(raw, envelopeMm, errors, warnings) {
  const entries = [];
  const lodObj = isObj(raw.lod) ? raw.lod : null;
  const lodList = Array.isArray(raw.lods) ? raw.lods
    : Array.isArray(raw.lod) ? raw.lod : null;
  if (lodObj)
    for (const [key, v] of Object.entries(lodObj)) {
      const m = key.match(/^lod(\d+)$/i);
      if (!m) { errors.push(`clave LOD no admitida: ${key}`); continue; }
      entries.push({ level: Number(m[1]), raw: v });
    }
  if (lodList)
    for (const v of lodList) {
      const level = v?.level ?? v?.nivel ??
        (nonEmpty(v?.id) ? Number(v.id.match(/(\d+)$/)?.[1]) : NaN);
      entries.push({ level, raw: v });
    }
  if (!entries.length) {
    // GLB suelto (variante): glb{uri,sha256,bytes} o archivo+hash.
    const glb = isObj(raw.glb) ? raw.glb : null;
    const file = glb?.uri ?? pick(raw, ['archivo', 'file', 'uri', 'url']);
    if (file !== undefined)
      entries.push({ level: 0, raw: { file,
        sha256: glb?.sha256 ?? pick(raw, ['sha256', 'hash']),
        bytes: glb?.bytes ?? raw.bytes,
        triangles: glb?.triangles ?? pick(raw, ['triangles',
          'triangulos']) } });
  }
  if (!entries.length) {
    errors.push('sin LOD/GLB: falta lod{lod0,lod1} o lods[] ' +
      '(un registro mecánico sin GLB no es importable solo)');
    return { lods: [], lodRights: null };
  }
  const lods = [], seen = new Set();
  let lodRights = null;
  for (const { level, raw: l } of entries.sort((a, b) => a.level - b.level)) {
    if (!Number.isInteger(level) || level < 0) {
      errors.push(`nivel LOD inválido: ${level}`); continue;
    }
    if (seen.has(level)) { errors.push(`LOD duplicado: ${level}`); continue; }
    seen.add(level);
    if (!isObj(l)) { errors.push(`LOD ${level}: no es un objeto`); continue; }
    const uri = asIdString(pick(l, ['file', 'archivo', 'uri', 'url',
      'path', 'ruta']));
    if (!uri || !/\.glb(?:\?.*)?$/i.test(uri) ||
        /^\s*(?:javascript|data):/i.test(uri))
      errors.push(`LOD ${level}: file/uri debe apuntar a un .glb`);
    const sha256 = normalizeSha(pick(l, ['sha256', 'hash']),
      `LOD ${level}`, errors, warnings);
    const bytes = pick(l, ['bytes', 'tamanoBytes', 'sizeBytes']);
    if (!(Number.isInteger(bytes) && bytes > 0))
      errors.push(`LOD ${level}: bytes debe ser entero positivo`);
    const triangles = pick(l, ['triangles', 'triangulos', 'tris']);
    if (triangles !== undefined &&
        !(Number.isFinite(triangles) && triangles >= 0))
      errors.push(`LOD ${level}: triangles inválido`);
    if (isObj(l.rights)) {
      if (l.rights.sha256 !== undefined &&
          String(l.rights.sha256).toLowerCase() !== sha256)
        errors.push(`LOD ${level}: rights.sha256 ≠ sha256 del archivo`);
      if (!lodRights) lodRights = l.rights;
      else if (JSON.stringify(l.rights.permissions ?? null) !==
          JSON.stringify(lodRights.permissions ?? null))
        errors.push('permisos contradictorios entre LOD');
    }
    if (Array.isArray(l.measured) && envelopeMm) {
      if (!isVec3(l.measured))
        errors.push(`LOD ${level}: measured debe ser [x,y,z] mm`);
      else ['x', 'y', 'z'].forEach((k, i) => {
        const declaredErr = Array.isArray(l.errorsMm)
          ? Math.abs(l.errorsMm[i] ?? 0) : 0;
        if (Math.abs(l.measured[i] - envelopeMm[k]) >
            Math.max(0.1, declaredErr + 0.01))
          errors.push(`LOD ${level}: measured[${i}]=${l.measured[i]} ≠ ` +
            `dimensionsMm.${k}=${envelopeMm[k]}`);
      });
    }
    if (isObj(l.khronos) && Number.isFinite(l.khronos.errors) &&
        l.khronos.errors > 0)
      errors.push(`LOD ${level}: validador Khronos con ${l.khronos.errors} errores`);
    lods.push({ level, uri, sha256, bytes: bytes ?? null,
      triangles: triangles ?? null,
      sourceId: asIdString(l.id), version: normalizeVersion(l.version),
      measuredMm: isVec3(l.measured) ? [...l.measured] : null,
      errorsMm: Array.isArray(l.errorsMm) ? [...l.errorsMm] : null });
  }
  if (!seen.has(0)) errors.push('falta el LOD 0 (detalle completo)');
  const sorted = [...lods].sort((a, b) => a.level - b.level);
  for (let i = 1; i < sorted.length; i++)
    if (Number.isFinite(sorted[i].triangles) &&
        Number.isFinite(sorted[i - 1].triangles) &&
        sorted[i].triangles >= sorted[i - 1].triangles)
      warnings.push(`LOD ${sorted[i].level} no reduce triángulos ` +
        `frente a LOD ${sorted[i - 1].level}`);
  return { lods: sorted, lodRights };
}

// Normaliza UN activo original. opts: {product, products,
// licenses: filas parseLicensesCsv, mechanical: asset del registro
// mecánico, sourceSchema, now}. Devuelve {ok, manifest, errors,
// warnings}; con errores, manifest=null (nunca a medias).
export function normalizeOriginalManifest(rawInput, opts = {}) {
  const errors = [], warnings = [];
  if (!isObj(rawInput))
    return { ok: false, manifest: null, errors: ['activo no es un objeto'], warnings };
  // Suplemento mecánico: rellena solo lo ausente; conflicto = error.
  let raw = rawInput;
  if (isObj(opts.mechanical)) {
    raw = { ...opts.mechanical, ...rawInput };
    for (const k of ['dimensionsMm', 'sku', 'id', 'geometryId'])
      if (opts.mechanical[k] !== undefined &&
          rawInput[k] !== undefined &&
          JSON.stringify(opts.mechanical[k]) !== JSON.stringify(rawInput[k]))
        errors.push(`registro mecánico contradice al manifiesto en ${k}`);
  }
  const identityRaw = isObj(pick(raw, ['identity', 'identidad',
    'producto', 'product'])) ? pick(raw, ['identity', 'identidad',
    'producto', 'product']) : raw;
  const geometryId = asIdString(raw.geometryId);
  const geoMatch = geometryId?.match(/^(.+)@(.+)$/);
  const assetId = asIdString(pick(raw, ['assetId', 'id', 'asset_id',
    'modelId', 'slug'])) ?? (geoMatch ? geoMatch[1] : null);
  if (!assetId) errors.push('falta id/assetId/geometryId');
  if (geoMatch && assetId && geoMatch[1] !== assetId)
    errors.push(`geometryId (${geometryId}) no casa con id (${assetId})`);
  const version = normalizeVersion(pick(raw, ['version',
    'versionActivo', 'assetVersion'])) ??
    normalizeVersion(geoMatch?.[2]);
  if (!version) errors.push('falta version/geometryId@version válida');

  const manufacturer = asIdString(pick(raw, ['manufacturer',
    'fabricante', 'brand', 'marca'])) ??
    asIdString(pick(identityRaw, ['brand', 'marca', 'manufacturer']));
  const skuRaw = asIdString(pick(identityRaw, ['sku', 'reference',
    'referencia']));
  const mpnRaw = asIdString(pick(identityRaw, ['mpn', 'partNumber',
    'pn']));
  if (skuRaw && mpnRaw && skuRaw !== mpnRaw)
    errors.push(`sku (${skuRaw}) ≠ mpn (${mpnRaw}): identidad ambigua`);
  const eanRaw = asIdString(pick(identityRaw, ['ean', 'gtin', 'upc',
    'ean13', 'gtin13']));
  if (eanRaw && !isValidGtin(eanRaw))
    errors.push(`EAN/GTIN con checksum inválido: ${eanRaw}`);
  const title = asIdString(pick(raw, ['title', 'exactModel',
    'modeloExacto', 'model', 'modelo', 'name', 'nombre'])) ??
    asIdString(pick(identityRaw, ['exactModel', 'model', 'modelo']));
  // Genéricos reales GEN-*: sin fuente, sin cotas oficiales,
  // fabricante interno. No reclaman identidad de producto.
  const official = raw.officialDimensionsMm;
  const genericReal = /^GEN-/i.test(skuRaw ?? '') ||
    (Array.isArray(official) && official.every(v => v == null) &&
     !nonEmpty(raw.source) &&
     ['ABS-015', 'PiezaClave'].includes(manufacturer));
  const explicitState = asIdString(pick(raw, ['state', 'estado',
    'status', 'modelState']));
  // `eligibility:private-review` es puerta de entorno, no reclamo
  // de especificidad: las GEN-* siguen siendo genéricas.
  const declaredState = explicitState ??
    asIdString(raw.eligibility);
  let state = ASSET_STATES.includes(declaredState) ? declaredState
    : STATE_ALIASES[declaredState?.toLowerCase()] ?? null;
  if (genericReal && !explicitState) state = 'generico-ilustrativo';
  if (declaredState && !state)
    errors.push(`estado no válido: ${declaredState}`);
  if (!state) {
    state = genericReal ? 'generico-ilustrativo'
      : 'especifico-experimental';
    warnings.push(`sin estado declarado: se asume ${state} ` +
      '(nunca validado/comercial por defecto)');
  }
  if (genericReal && state !== 'generico-ilustrativo')
    errors.push('activo genérico GEN-*/sin fuente no puede ser específico');
  if (state === 'generico-ilustrativo' && !genericReal &&
      (skuRaw || eanRaw) && declaredState == null)
    warnings.push('genérico con SKU/EAN: la identidad no se reclama');

  const anchorsRawList = pick(raw, ['anchors', 'anclajes']);
  let category = CATEGORY_ALIASES[
    asIdString(pick(raw, ['category', 'categoria', 'tipo', 'type']))
      ?.toLowerCase()] ?? null;
  if (!category) {
    const hasPcie = Array.isArray(anchorsRawList) &&
      anchorsRawList.some(a => a?.id === 'pcie.finger');
    if (hasPcie || raw.slotsOccupied !== undefined ||
        raw.connectorSignature !== undefined) {
      category = 'gpu';
      warnings.push('categoría inferida gpu (anclaje pcie.finger/ABS-015)');
    } else errors.push('falta category/categoria reconocible');
  }

  const envelopeMm = normalizeDimensions(raw, errors, warnings);
  const anchors = normalizeAnchors(raw, category, errors, warnings);
  const orientation = normalizeOrientation(raw, errors, warnings);
  const materials = normalizeMaterials(raw, errors, warnings);
  const { lods, lodRights } = normalizeLods(raw, envelopeMm,
    errors, warnings);
  for (const lod of lods)
    if (lod.version && version && lod.version !== version)
      errors.push(`LOD ${lod.level}: version ${lod.version} ≠ ` +
        `geometryId version ${version}`);
  if (isObj(raw.master)) {
    normalizeSha(raw.master.sha256, 'master', errors, warnings);
    if (!nonEmpty(raw.master.file))
      errors.push('master sin file');
  }
  const license = normalizeLicense(raw, lodRights, errors, warnings);
  // Suplemento CSV: cada LOD debe casar archivo+SHA; comercial/
  // redistribucion=false refuerza el bloqueo público/comercial.
  if (Array.isArray(opts.licenses)) {
    for (const lod of lods) {
      const file = lod.uri?.split('/').pop();
      const row = opts.licenses.find(r => r.archivo === file ||
        r.archivo === lod.uri);
      if (!row) {
        errors.push(`LOD ${lod.level} (${file}) sin fila en ABS-020-LICENCIAS.csv`);
        continue;
      }
      if (row.sha256 !== lod.sha256)
        errors.push(`LOD ${lod.level} (${file}): sha256 ≠ CSV de licencias`);
      if (row.comercial === false && license.commercialDisplay)
        errors.push(`CSV ${file}: comercial=false contradice el manifiesto`);
      if (row.redistribucion === false && license.webDistribution)
        errors.push(`CSV ${file}: redistribucion=false contradice el manifiesto`);
      if (row.referencia && skuRaw && row.referencia !== skuRaw)
        warnings.push(`CSV ${file}: referencia ${row.referencia} ≠ sku ${skuRaw}`);
    }
  }
  // Evidencia que impide reclamar validado/comercial.
  const notCertified = anchors.some(a => !a.certified) ||
    raw.keepouts?.physicalFitCertified === false ||
    lodRights?.identityVerified === false ||
    lodRights?.geometryVerified === false ||
    (nonEmpty(raw.mechanicalAcceptance) &&
     raw.mechanicalAcceptance !== 'accepted');
  if (state === 'especifico-validado' && notCertified)
    errors.push('especifico-validado contradicho por la evidencia ' +
      '(anclajes ilustrativos/aceptación pendiente/no certificado)');
  if (state === 'autorizado-comercial' &&
      (license.labOnly || !license.commercialDisplay ||
       !license.webDistribution))
    errors.push('autorizado-comercial contradicho por derechos ' +
      'labOnly/commercialDisplay:false/webDistribution:false');

  const identity = state === 'generico-ilustrativo'
    ? { sku: null, mpn: null, ean: null, exactModel: null,
        brand: manufacturer, genericCode: skuRaw }
    : { sku: skuRaw ?? mpnRaw, mpn: mpnRaw ?? skuRaw,
        ean: eanRaw, exactModel: title ?? skuRaw ?? mpnRaw,
        brand: manufacturer };
  if (SPECIFIC_STATES.includes(state)) {
    if (!identity.sku && !identity.ean)
      errors.push('específico sin SKU/MPN ni EAN exacto');
    if (!identity.exactModel)
      errors.push('específico sin exactModel/title declarado');
    if (!identity.ean)
      warnings.push('sin EAN/GTIN en el manifiesto (gtin:null): ' +
        'identidad apoyada solo en SKU/MPN del fabricante');
  }
  const manifest = {
    schema: 'piezaclave-asset-registry', schemaVersion: '1.0.0',
    assetId, category, state, identity, version,
    synthetic: raw.synthetic === true,
    glb: lods[0] ? { uri: lods[0].uri, sha256: lods[0].sha256,
      bytes: lods[0].bytes } : { uri: null, sha256: null, bytes: null },
    lods, envelopeMm, anchors, materials, license, orientation,
    provenance: {
      source: asIdString(raw.source) ?? asIdString(lodRights?.source) ??
        opts.sourceSchema ?? null,
      author: asIdString(lodRights?.author) ??
        asIdString(pick(raw, ['author', 'autor'])) ?? 'Codex',
      createdAt: asIdString(pick(raw, ['createdAt', 'fecha'])) ?? null,
      sourceSchema: opts.sourceSchema ?? null,
      base: opts.base ?? null, geometryId,
      family: asIdString(raw.family), fidelity: asIdString(raw.fidelity),
      eligibility: asIdString(raw.eligibility) ?? opts.mode ?? null,
      mechanicalAcceptance: asIdString(raw.mechanicalAcceptance),
      connectorSignature: asIdString(raw.connectorSignature),
      fansAnimatable: raw.fansAnimatable === true,
      slotsOccupied: Number.isFinite(raw.slotsOccupied)
        ? raw.slotsOccupied : null,
      slotsCommercial: Number.isFinite(raw.slotsCommercial)
        ? raw.slotsCommercial : null,
      identityVerified: lodRights?.identityVerified ?? null,
      geometryVerified: lodRights?.geometryVerified ?? null,
      physicalFitCertified: raw.keepouts?.physicalFitCertified ?? null,
      minMm: isVec3(raw.minMm) ? [...raw.minMm] : null,
      maxMm: isVec3(raw.maxMm) ? [...raw.maxMm] : null,
      master: isObj(raw.master) ? { file: raw.master.file ?? null,
        sha256: raw.master.sha256 ?? null } : null,
    },
    sharedGeometry: raw.sharedGeometry ?? undefined,
    validation: {
      envelopeChecked: Boolean(envelopeMm) && lods.length > 0 &&
        lods.every(l => l.measuredMm != null),
      anchorsChecked: anchors.length > 0 &&
        anchors.every(a => a.certified),
      anchorsCertified: anchors.length > 0 &&
        anchors.every(a => a.certified),
      evidenceRef: license.evidenceRef,
      checkedAt: null,
    },
  };
  // Relación con catálogo si se aporta: exacta o rechazo.
  const products = opts.products ?? (opts.product ? [opts.product] : []);
  if (products.length && SPECIFIC_STATES.includes(state)) {
    const matches = products.map(p => matchEntryToProduct(manifest, p));
    if (!matches.some(m => m.match))
      errors.push('sin producto del catálogo central con ' +
        'fabricante+SKU/MPN/EAN exacto: ' +
        [...new Set(matches.flatMap(m => m.errors))].join('; '));
  }
  const check = validateAssetManifest(manifest,
    { now: opts.now ?? Date.now() });
  errors.push(...check.errors);
  warnings.push(...check.warnings);
  const uniqueErrors = [...new Set(errors)];
  return { ok: uniqueErrors.length === 0,
    manifest: uniqueErrors.length === 0 ? manifest : null,
    assetId, errors: uniqueErrors,
    warnings: [...new Set(warnings)] };
}

/* ---------- lote completo (raíz real o variantes) ---------- */

function extractRawAssets(input) {
  if (typeof input === 'string') {
    try { return extractRawAssets(JSON.parse(input)); }
    catch { return { error: 'entrada string no es JSON válido' }; }
  }
  if (Array.isArray(input))
    return { list: input, sourceSchema: 'array-raiz' };
  if (!isObj(input)) return { error: 'manifiesto raíz no es objeto ni array' };
  if (Array.isArray(input.entries))
    return { list: input.entries, base: input.base ?? null,
      sourceSchema: 'ASSET-TRANSFER-ABS-015 (entries[])' };
  if (isObj(input.assets) && !Array.isArray(input.assets))
    return { list: Object.entries(input.assets)
        .map(([key, v]) => ({ __key: key, ...v })),
      base: input.base ?? null, mode: input.mode ?? null,
      sourceSchema: 'ABS-020-ASSET-TRANSFER (assets{})' };
  if (Array.isArray(input.assets))
    return { list: input.assets, base: null,
      mechanicalHeader: input,
      sourceSchema: 'ABS-020-REGISTRO-MECANICO (assets[] sin LOD)' };
  for (const name of ['modelos', 'items', 'manifests', 'manifiestos',
      'assets', 'activos'])
    if (Array.isArray(input[name]))
      return { list: input[name], sourceSchema: `{${name}:[...]}` };
  if (input.id || input.assetId || input.sku || input.geometryId)
    return { list: [input], sourceSchema: 'activo-unico' };
  return { error: 'raíz sin entries/assets/modelos/items reconocibles' };
}

// Adapta un lote original completo. opts: {products, licensesCsv
// (texto) o licenses (filas), mechanicalRegistry (objeto registro
// mecánico), now}. Devuelve manifiestos internos + rechazados con
// motivos; un activo inválido no contamina a los demás, pero
// tampoco entra a medias.
export function adaptOriginalManifests(input, opts = {}) {
  const extracted = extractRawAssets(input);
  if (extracted.error)
    return { ok: false, manifests: [], rejected: [{ assetId: null,
      errors: [extracted.error] }], warnings: [],
      sourceSchema: null, summary: { total: 0, accepted: 0, rejected: 1 } };
  let licenses = opts.licenses ?? null;
  const batchErrors = [], batchWarnings = [];
  if (nonEmpty(opts.licensesCsv)) {
    const parsed = parseLicensesCsv(opts.licensesCsv);
    licenses = parsed.rows;
    batchErrors.push(...parsed.errors);
  }
  let mechanical = null;
  if (opts.mechanicalRegistry) {
    mechanical = parseMechanicalRegistry(opts.mechanicalRegistry);
    batchErrors.push(...mechanical.errors);
    batchWarnings.push(...mechanical.warnings);
  }
  if (extracted.mechanicalHeader) {
    const parsed = parseMechanicalRegistry(extracted.mechanicalHeader);
    batchWarnings.push(...parsed.warnings,
      'registro mecánico sin LOD: úsalo como suplemento ' +
      '(mechanicalRegistry) junto al transfer, no como manifiesto');
  }
  if (batchErrors.length)
    return { ok: false, manifests: [],
      rejected: [{ assetId: null, errors: batchErrors }],
      warnings: batchWarnings, sourceSchema: extracted.sourceSchema,
      summary: { total: extracted.list.length, accepted: 0,
        rejected: extracted.list.length } };
  const manifests = [], rejected = [], warnings = [...batchWarnings];
  const seen = new Map();
  for (const raw of extracted.list) {
    const mech = mechanical?.byId.get(raw?.id) ??
      mechanical?.byId.get(raw?.geometryId) ??
      mechanical?.byId.get(raw?.sku) ?? null;
    const r = normalizeOriginalManifest(raw, { ...opts, licenses,
      mechanical: mech, base: extracted.base ?? opts.base ?? null,
      mode: extracted.mode ?? opts.mode ?? null,
      sourceSchema: extracted.sourceSchema });
    warnings.push(...r.warnings.map(w =>
      ({ assetId: r.assetId, warning: w })));
    if (!r.ok) {
      rejected.push({ assetId: r.assetId, errors: r.errors });
      continue;
    }
    const prev = seen.get(r.manifest.assetId);
    if (prev) {
      if (JSON.stringify(prev) === JSON.stringify(r.manifest))
        warnings.push({ assetId: r.manifest.assetId,
          warning: 'duplicado idéntico en el lote: se importa una vez' });
      else rejected.push({ assetId: r.manifest.assetId, errors:
        ['assetId duplicado en el lote con contenido distinto: ' +
         'elige una versión explícitamente'] });
      continue;
    }
    seen.set(r.manifest.assetId, r.manifest);
    manifests.push(r.manifest);
  }
  return { ok: rejected.length === 0, manifests, rejected, warnings,
    sourceSchema: extracted.sourceSchema,
    summary: { total: extracted.list.length,
      accepted: manifests.length, rejected: rejected.length } };
}

/* ---------- LOD automático + sustitución con puerta ---------- */

// LOD automático: calidad baja/media o presupuesto de triángulos
// -> el LOD más ligero que quepa; si no, el más detallado (LOD0).
export function selectImportedLod(entry, { maxTriangles = null,
    preferredLevel = null, quality = null } = {}) {
  const lods = (Array.isArray(entry?.lods) ? entry.lods : [])
    .filter(l => Number.isInteger(l?.level) && nonEmpty(l.uri))
    .sort((a, b) => a.level - b.level);
  if (!lods.length) return null;
  if (maxTriangles != null) {
    const fitting = lods.filter(l => Number.isFinite(l.triangles) &&
      l.triangles <= maxTriangles);
    return fitting[0] ?? lods[lods.length - 1];
  }
  const wanted = preferredLevel ??
    (['baja', 'media', 'low', 'medium'].includes(
      String(quality).toLowerCase()) ? 1 : 0);
  return lods.find(l => l.level === wanted) ?? lods[0];
}

const ENV_ALIASES = Object.freeze({
  lab: 'lab', laboratorio: 'lab', privado: 'lab', private: 'lab',
  'private-review': 'lab', 'private-only': 'lab',
  public: 'public', publica: 'public', web: 'public',
  preview: 'public', 'public-preview': 'public',
  'preview-publica': 'public',
  commercial: 'commercial', comercial: 'commercial',
});
export const normalizeEnvironment = env =>
  ENV_ALIASES[String(env ?? 'public').trim().toLowerCase()] ?? null;

// ¿La licencia de la entrada permite este entorno? Experimental/
// labOnly solo lab; público exige webDistribution + licencia
// autorizada con evidencia y alcance; comercial exige además
// commercialDisplay y licencia comercial documentada del SKU.
export function licensePermitsEnvironment(entry, environment,
    { product = null, now = Date.now() } = {}) {
  const env = normalizeEnvironment(environment);
  const reasons = [];
  if (!env) return { allowed: false, environment: null,
    reasons: [`entorno no reconocido: ${environment}`] };
  const lic = isObj(entry?.license) ? entry.license : {};
  if (lic.state === 'revocado')
    reasons.push('licencia revocada');
  if (env === 'lab') {
    if (lic.experimentalUse === false && lic.labOnly !== true &&
        lic.state !== 'autorizado')
      reasons.push('sin permiso de uso experimental/laboratorio');
    return { allowed: reasons.length === 0, environment: env, reasons };
  }
  if (lic.labOnly === true)
    reasons.push('activo labOnly: bloqueado fuera de privado/lab');
  if (lic.webDistribution === false)
    reasons.push('webDistribution:false bloquea preview pública/web');
  if (lic.state !== 'autorizado')
    reasons.push(`publicación exige licencia autorizada ` +
      `(actual: ${lic.state ?? 'ausente'})`);
  if (!nonEmpty(lic.evidenceRef))
    reasons.push('sin evidenceRef de licencia documentada');
  const scope = Array.isArray(lic.scope) ? lic.scope : [];
  if (env === 'public' && !scope.includes('public') &&
      !scope.includes('all'))
    reasons.push('el alcance de la licencia no cubre publicación web');
  if (env === 'commercial') {
    if (lic.commercialDisplay === false)
      reasons.push('commercialDisplay:false bloquea uso comercial');
    reasons.push(...validateCommercialLicense(lic,
      { sku: product?.sku ?? entry?.identity?.sku ?? null, now }).errors);
  }
  return { allowed: reasons.length === 0, environment: env, reasons };
}

const STATE_RANK = Object.freeze({ 'generico-ilustrativo': 0,
  'parametrico-dimensional': 1, 'especifico-experimental': 2,
  'especifico-validado': 3, 'autorizado-comercial': 4 });
const versionKey = v => String(v ?? '0.0.0').split('-')[0]
  .split('.').map(n => Number(n) || 0);

// Sustitución automática (pura): dado producto + representación
// actual + entradas importadas, devuelve representación específica
// SOLO si la entrada casa exacta (fabricante+SKU/MPN/EAN), su
// estado lo permite en el entorno y la licencia lo permite.
// Experimental/labOnly (todas las entregas reales ABS-015/020)
// solo sustituye en privado/lab; en preview pública/comercial
// devuelve el fallback actual con motivos. Nunca degrada una
// representación específica validada a experimental.
export function resolveSpecificSubstitution({ product,
    currentRepresentation = null, entries = [],
    environment = 'public-preview', now = Date.now(),
    maxTriangles = null, preferredLodLevel = null,
    quality = null } = {}) {
  const env = normalizeEnvironment(environment);
  const fallback = currentRepresentation ??
    (product ? representationFor(product)
      : { kind: 'sin-representacion', selectable: false,
          label: REPRESENTATION_LABELS['sin-representacion'],
          reasons: ['sin producto'] });
  const fail = (reasons, candidate = null) => ({
    substituted: false, alreadySpecific: false, environment: env,
    representation: fallback, fallback, candidate, reasons });
  if (!product) return fail(['sin producto: no hay sustitución']);
  if (!env) return fail([`entorno no reconocido: ${environment}`]);
  const candidates = [], rejectedReasons = [];
  for (const entry of entries) {
    if (!SPECIFIC_STATES.includes(entry?.state)) continue;
    const byProductId = entry.productId && product.id &&
      entry.productId === product.id;
    const match = matchEntryToProduct(entry, product);
    if (!byProductId && !match.match) {
      if (match.errors.length && (entry.identity?.sku || entry.identity?.ean))
        rejectedReasons.push(`${entry.assetId}: ${match.errors.join('; ')}`);
      continue;
    }
    if (match.errors.length) {
      rejectedReasons.push(`${entry.assetId}: ${match.errors.join('; ')}`);
      continue;
    }
    candidates.push({ entry, match });
  }
  if (!candidates.length)
    return fail(['sin entrada específica con fabricante+SKU/MPN/EAN ' +
      'exacto para este producto', ...rejectedReasons]);
  candidates.sort((a, b) =>
    (STATE_RANK[b.entry.state] - STATE_RANK[a.entry.state]) ||
    versionKey(b.entry.version).join('.')
      .localeCompare(versionKey(a.entry.version).join('.'),
        undefined, { numeric: true }));
  const { entry, match } = candidates[0];
  const candidate = { assetId: entry.assetId, state: entry.state,
    version: entry.version, match: match.match,
    eanVerified: match.eanVerified,
    manufacturerMatch: match.manufacturerMatch };
  if (fallback.kind === 'especifico' &&
      fallback.assetId === entry.assetId)
    return { substituted: false, alreadySpecific: true,
      environment: env, representation: fallback, fallback,
      candidate, reasons: [`ya representado por ${entry.assetId}`] };
  const currentRank = fallback.state ? STATE_RANK[fallback.state] ?? 0
    : fallback.kind === 'especifico' ? 3 : 0;
  if (fallback.kind === 'especifico' &&
      (STATE_RANK[entry.state] ?? 0) < currentRank)
    return fail([`no se degrada la representación específica actual ` +
      `a ${entry.state}`], candidate);
  // Puerta de estado por entorno.
  if (env === 'public' && entry.state === 'especifico-experimental')
    return fail(['activo especifico-experimental: solo privado/lab, ' +
      'nunca preview pública sin permiso'], candidate);
  if (env === 'commercial' && entry.state !== 'autorizado-comercial')
    return fail([`uso comercial exige autorizado-comercial ` +
      `(actual: ${entry.state})`], candidate);
  const gate = licensePermitsEnvironment(entry, env, { product, now });
  if (!gate.allowed) return fail(gate.reasons, candidate);
  const lod = selectImportedLod(entry,
    { maxTriangles, preferredLevel: preferredLodLevel, quality });
  if (!lod) return fail(['entrada sin LOD cargable'], candidate);
  const anchorsCertified = Array.isArray(entry.anchors) &&
    entry.anchors.length > 0 &&
    entry.anchors.every(a => a.certified === true);
  const validated = entry.state !== 'especifico-experimental';
  const reasons = [
    `sustitución a específico ${entry.assetId}@${entry.version} ` +
      `por ${match.match} exacto en entorno ${env}`,
    ...(match.eanVerified ? [] :
      ['EAN no verificado: el manifiesto no declara GTIN']),
    ...(anchorsCertified ? [] :
      ['anclajes ilustrativos no certificados: no usar como ' +
       'restricción mecánica']),
  ];
  return {
    substituted: true, alreadySpecific: false, environment: env,
    representation: {
      kind: 'especifico', selectable: true, assetId: entry.assetId,
      version: entry.version, state: entry.state, validated,
      experimental: !validated,
      label: validated ? REPRESENTATION_LABELS.especifico
        : 'Modelo específico experimental · solo privado/lab, ' +
          'anclajes ilustrativos no certificados',
      lod: { level: lod.level, uri: lod.uri, sha256: lod.sha256,
        bytes: lod.bytes ?? null, triangles: lod.triangles ?? null },
      anchorsCertified, reasons,
    },
    fallback, candidate, reasons,
  };
}
