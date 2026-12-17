// NS029 · Motor puro de registro de activos 3D (ABS015 v1.1 + ABS020).
// Sin DOM, sin red, sin Three.js: solo datos y validación.
// Principios: identidad exacta (SKU/EAN/modelo), integridad (SHA-256),
// puerta de derechos antes de publicar, transformada rígida (sin
// escalado no uniforme), coordenadas en mm, y lo desconocido nunca
// se presenta como compatible ni como medida real.

export const ASSET_ENGINE_VERSION = '1.0.0';

// ABS015 v1.1: lote GPU de recepción. 28 GPU × 2 LOD = 56 GLB.
// Es el contrato de conteo esperado, no una afirmación de que los
// archivos existan: `auditAbs015Batch` lo comprueba contra un registro.
export const ABS015_SPEC = Object.freeze({
  id: 'ABS015', version: '1.1', category: 'gpu',
  gpuCount: 28, glbCount: 56, lodsPerGpu: Object.freeze([0, 1]),
  units: 'mm',
});

// ABS020: registro general de activos con anclajes y envolvente.
export const ABS020_SPEC = Object.freeze({
  id: 'ABS020', version: '1.0', units: 'mm',
  anchorKinds: Object.freeze([
    'pcie-edge', 'bracket', 'power-connector', 'fan-pivot',
    'mounting-hole', 'io-port', 'tube-port', 'cable-anchor', 'origin',
  ]),
});

export const RIGHTS_STATES = Object.freeze([
  'autorizado', 'pendiente', 'restringido', 'revocado', 'desconocido',
]);
export const PUBLICATION_MODES = Object.freeze(['lab', 'public', 'commercial']);

// Paso entre ranuras PCIe en mm (pitch estándar de bracket).
export const PCIE_SLOT_PITCH_MM = 20.32;

const isObj = v => v != null && typeof v === 'object' && !Array.isArray(v);
const isVec3 = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
const SHA256_RE = /^[0-9a-f]{64}$/;
const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

// EAN-13 con dígito de control. Un EAN con checksum inválido es un
// error de identidad, no un detalle cosmético.
export function isValidEan13(ean) {
  if (typeof ean !== 'string' || !/^\d{13}$/.test(ean)) return false;
  const d = [...ean].map(Number);
  const sum = d.slice(0, 12).reduce((a, x, i) => a + x * (i % 2 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === d[12];
}

// Estimación dimensional: se marca como estimación y NUNCA actúa
// como restricción de compatibilidad (no bloquea ni aprueba encaje).
export function estimateDimension(valueMm, basis = 'sin-base-documentada') {
  if (!Number.isFinite(valueMm) || valueMm <= 0) return null;
  return Object.freeze({
    valueMm, isEstimate: true, basis: String(basis),
    constrainsCompatibility: false,
  });
}
export const isEstimate = v => isObj(v) && v.isEstimate === true;

// Grosor físico vs ranuras comerciales vs ocupación real.
// - thicknessMm: grosor medido/declarado del disipador.
// - commercialSlots: lo que anuncia el fabricante ("2,5 ranuras").
// - occupiedSlots: ranuras que invade de verdad = ceil(grosor/pitch).
// Sin grosor, la ocupación es desconocida (null), jamás se deduce
// del reclamo comercial.
export function gpuSlotOccupancy({ thicknessMm = null, commercialSlots = null } = {}) {
  const thick = Number.isFinite(thicknessMm) && thicknessMm > 0 ? thicknessMm : null;
  const commercial = Number.isFinite(commercialSlots) && commercialSlots > 0
    ? commercialSlots : null;
  return {
    thicknessMm: thick,
    commercialSlots: commercial,
    occupiedSlots: thick == null ? null : Math.ceil(thick / PCIE_SLOT_PITCH_MM),
    pitchMm: PCIE_SLOT_PITCH_MM,
    status: thick == null ? 'desconocido' : 'conocido',
  };
}

// Transformada rígida: traslación (mm) + rotación Euler XYZ (grados)
// + escala uniforme opcional. Escala no uniforme = error: deformaría
// el modelo y falsearía cualquier medida derivada.
export function validateRigidTransform(t) {
  const errors = [];
  if (!isObj(t)) return { ok: false, errors: ['transform ausente'] };
  if (t.units !== undefined && t.units !== 'mm')
    errors.push(`unidades no admitidas: ${t.units} (solo mm)`);
  if (!isVec3(t.positionMm)) errors.push('positionMm debe ser [x,y,z] finito en mm');
  if (t.rotationDeg !== undefined && !isVec3(t.rotationDeg))
    errors.push('rotationDeg debe ser [x,y,z] finito en grados');
  const s = t.scale ?? 1;
  if (Array.isArray(s)) {
    if (s.length !== 3 || !s.every(v => Number.isFinite(v) && v > 0))
      errors.push('scale debe ser positiva y finita');
    else if (!(s[0] === s[1] && s[1] === s[2]))
      errors.push('escalado no uniforme prohibido en transformada rígida');
  } else if (!Number.isFinite(s) || s <= 0) {
    errors.push('scale debe ser un número positivo finito');
  }
  return { ok: errors.length === 0, errors };
}

const rad = d => (d * Math.PI) / 180;
// Aplica la transformada a un punto en mm. Rotación Euler XYZ
// (primero X, luego Y, luego Z sobre ejes fijos: Rz·Ry·Rx).
export function applyRigidTransform(pointMm, t) {
  if (!isVec3(pointMm)) throw new TypeError('pointMm debe ser [x,y,z] finito');
  const v = validateRigidTransform(t);
  if (!v.ok) throw new TypeError(v.errors.join('; '));
  const scale = Array.isArray(t.scale) ? t.scale[0] : (t.scale ?? 1);
  let [x, y, z] = pointMm.map(n => n * scale);
  const [rx, ry, rz] = (t.rotationDeg ?? [0, 0, 0]).map(rad);
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  const [px, py, pz] = t.positionMm;
  return [x + px, y + py, z + pz];
}

// Puerta de derechos. `lab` admite trabajo interno con diagnóstico;
// `public`/`commercial` exigen estado autorizado con evidencia y
// alcance que cubra el modo. Pendiente/desconocido nunca publica.
export function rightsGate(record, mode = 'lab') {
  const reasons = [];
  if (!PUBLICATION_MODES.includes(mode))
    return { allowed: false, mode, state: 'desconocido', reasons: [`modo no válido: ${mode}`] };
  const lic = isObj(record?.license) ? record.license : {};
  const state = RIGHTS_STATES.includes(lic.state) ? lic.state : 'desconocido';
  if (state === 'revocado' || state === 'restringido')
    reasons.push(`derechos en estado ${state}`);
  if (mode !== 'lab') {
    if (state !== 'autorizado')
      reasons.push(`publicación ${mode} exige licencia autorizada (actual: ${state})`);
    if (!lic.evidenceRef) reasons.push('falta referencia de evidencia de la licencia');
    const scope = Array.isArray(lic.scope) ? lic.scope : [];
    if (!scope.includes(mode) && !scope.includes('all'))
      reasons.push(`el alcance de la licencia no cubre ${mode}`);
  }
  return { allowed: reasons.length === 0, mode, state, reasons };
}

// Validación completa de un registro de activo ABS020.
export function validateAssetRecord(record) {
  const errors = [], warnings = [];
  if (!isObj(record)) return { ok: false, errors: ['registro no es un objeto'], warnings };
  for (const f of ['id', 'sku', 'exactModel'])
    if (typeof record[f] !== 'string' || !record[f].trim())
      errors.push(`falta ${f} (identidad exacta obligatoria)`);
  if (record.ean != null && !isValidEan13(record.ean))
    errors.push(`EAN-13 inválido: ${record.ean}`);
  if (record.ean == null) warnings.push('sin EAN: identidad apoyada solo en SKU/modelo');
  if (!SEMVER_RE.test(record.version ?? ''))
    errors.push(`version debe ser semver (recibido: ${record.version ?? 'ausente'})`);
  if (!SHA256_RE.test(record.sha256 ?? ''))
    errors.push('sha256 debe ser hexadecimal de 64 caracteres en minúsculas');
  if (!isObj(record.license) || !RIGHTS_STATES.includes(record.license.state))
    errors.push(`license.state debe ser uno de: ${RIGHTS_STATES.join(', ')}`);
  errors.push(...validateRigidTransform(record.transform).errors);
  const env = record.envelopeMm;
  if (!isObj(env) || !['x', 'y', 'z'].every(k => Number.isFinite(env[k]) && env[k] > 0))
    errors.push('envelopeMm debe tener x/y/z positivos en mm');
  const anchors = record.anchors ?? [];
  if (!Array.isArray(anchors)) errors.push('anchors debe ser una lista');
  else {
    const seen = new Set();
    for (const a of anchors) {
      if (!a?.id || seen.has(a.id)) errors.push(`anclaje sin id o duplicado: ${a?.id}`);
      seen.add(a?.id);
      if (!ABS020_SPEC.anchorKinds.includes(a?.kind))
        errors.push(`tipo de anclaje no admitido: ${a?.kind}`);
      if (!isVec3(a?.positionMm)) errors.push(`anclaje ${a?.id}: positionMm inválido`);
      if (a?.normal != null && !isVec3(a.normal))
        errors.push(`anclaje ${a.id}: normal inválida`);
    }
  }
  const lods = record.lods ?? [];
  if (!Array.isArray(lods) || lods.length === 0)
    warnings.push('sin LOD declarados: se usará fallback diagnóstico');
  else for (const l of lods) {
    if (!Number.isInteger(l?.level) || l.level < 0)
      errors.push(`nivel LOD inválido: ${l?.level}`);
    if (l?.sha256 != null && !SHA256_RE.test(l.sha256))
      errors.push(`LOD ${l.level}: sha256 inválido`);
    if (l?.triangles != null && !(Number.isFinite(l.triangles) && l.triangles >= 0))
      errors.push(`LOD ${l.level}: triangles inválido`);
  }
  if (record.category === 'gpu') {
    const kinds = new Set((Array.isArray(anchors) ? anchors : []).map(a => a.kind));
    if (!kinds.has('pcie-edge')) warnings.push('GPU sin anclaje pcie-edge');
    if (!kinds.has('bracket')) warnings.push('GPU sin anclaje bracket');
  }
  if (record.synthetic === true && record.license?.state === 'autorizado')
    errors.push('un fixture sintético no puede declararse autorizado');
  return { ok: errors.length === 0, errors, warnings };
}

// Resolución de qué se renderiza: GLB del LOD pedido si existe y la
// puerta de derechos lo permite; si no, caja diagnóstica con la
// envolvente (nunca un modelo de otro producto disfrazado).
export function resolveAsset(record, { mode = 'lab', lod = 0 } = {}) {
  const gate = rightsGate(record, mode);
  const entry = (record?.lods ?? []).find(l => l.level === lod) ?? null;
  if (!gate.allowed || !entry?.uri) {
    return {
      kind: 'diagnostic-fallback', lod: null, gate,
      envelopeMm: isObj(record?.envelopeMm) ? { ...record.envelopeMm } : null,
      reasons: [...gate.reasons, ...(entry?.uri ? [] : [`LOD ${lod} sin URI`])],
    };
  }
  return { kind: 'glb', lod, uri: entry.uri, sha256: entry.sha256 ?? record.sha256, gate, reasons: [] };
}

// Registro en memoria con detección de duplicados de identidad.
export function createAssetRegistry(records = []) {
  const byId = new Map(), bySku = new Map(), byEan = new Map();
  const problems = [];
  for (const r of records) {
    const v = validateAssetRecord(r);
    if (!v.ok) problems.push({ id: r?.id ?? null, errors: v.errors });
    for (const [map, key, label] of [[byId, r?.id, 'id'], [bySku, r?.sku, 'sku'], [byEan, r?.ean, 'ean']]) {
      if (key == null) continue;
      if (map.has(key)) problems.push({ id: r?.id ?? null, errors: [`${label} duplicado: ${key}`] });
      else map.set(key, r);
    }
  }
  return Object.freeze({
    size: byId.size,
    problems: Object.freeze(problems),
    get: id => byId.get(id) ?? null,
    bySku: sku => bySku.get(sku) ?? null,
    byEan: ean => byEan.get(ean) ?? null,
    list: () => [...byId.values()],
    gateFor: (id, mode) => rightsGate(byId.get(id), mode),
  });
}

// Auditoría del lote ABS015 v1.1 contra un registro: cuenta GPU y
// GLB (LOD con URI) y lista lo que falta. No inventa activos.
export function auditAbs015Batch(records = []) {
  const gpus = records.filter(r => r?.category === 'gpu');
  const glbCount = gpus.reduce((n, r) =>
    n + (r.lods ?? []).filter(l => ABS015_SPEC.lodsPerGpu.includes(l.level) && l.uri).length, 0);
  const incomplete = gpus
    .filter(r => ABS015_SPEC.lodsPerGpu.some(lv => !(r.lods ?? []).some(l => l.level === lv && l.uri)))
    .map(r => r.id);
  return {
    spec: `${ABS015_SPEC.id} v${ABS015_SPEC.version}`,
    gpuCount: gpus.length, expectedGpus: ABS015_SPEC.gpuCount,
    glbCount, expectedGlbs: ABS015_SPEC.glbCount,
    incomplete, complete: gpus.length === ABS015_SPEC.gpuCount
      && glbCount === ABS015_SPEC.glbCount && incomplete.length === 0,
  };
}

// Fixtures SINTÉTICOS de laboratorio: identidad ficticia, licencia
// pendiente, SHA de relleno con formato válido. No son productos.
export const SYNTHETIC_ASSET_FIXTURES = Object.freeze([
  Object.freeze({
    id: 'synth-gpu-001', category: 'gpu', synthetic: true,
    sku: 'SYNTH-GPU-001', ean: '2000000000015',
    exactModel: 'GPU sintética de laboratorio 001 (no es un producto real)',
    version: '0.1.0', sha256: 'a'.repeat(64),
    license: { state: 'pendiente', scope: [], evidenceRef: null },
    transform: { units: 'mm', positionMm: [0, 0, 0], rotationDeg: [0, 0, 0], scale: 1 },
    envelopeMm: { x: 300, y: 130, z: 55 },
    thicknessMm: 55, commercialSlots: 2.5,
    anchors: [
      { id: 'pcie', kind: 'pcie-edge', positionMm: [40, 0, 0], normal: [0, -1, 0] },
      { id: 'bracket', kind: 'bracket', positionMm: [0, 60, 0], normal: [-1, 0, 0] },
      { id: 'power', kind: 'power-connector', positionMm: [260, 128, 20], normal: [0, 1, 0] },
      { id: 'fan-1', kind: 'fan-pivot', positionMm: [90, 65, 52], normal: [0, 0, 1] },
      { id: 'fan-2', kind: 'fan-pivot', positionMm: [210, 65, 52], normal: [0, 0, 1] },
    ],
    lods: [
      { level: 0, uri: 'lab://synth-gpu-001/lod0.glb', sha256: 'b'.repeat(64), triangles: 120000 },
      { level: 1, uri: 'lab://synth-gpu-001/lod1.glb', sha256: 'c'.repeat(64), triangles: 30000 },
    ],
  }),
  Object.freeze({
    id: 'synth-fan-001', category: 'fan', synthetic: true,
    sku: 'SYNTH-FAN-001', ean: '2000000000022',
    exactModel: 'Ventilador sintético de laboratorio 120 mm (no es un producto real)',
    version: '0.1.0', sha256: 'd'.repeat(64),
    license: { state: 'desconocido', scope: [], evidenceRef: null },
    transform: { units: 'mm', positionMm: [0, 0, 0], rotationDeg: [0, 0, 0], scale: 1 },
    envelopeMm: { x: 120, y: 120, z: 25 },
    anchors: [
      { id: 'pivot', kind: 'fan-pivot', positionMm: [60, 60, 12.5], normal: [0, 0, 1] },
      { id: 'pwm', kind: 'cable-anchor', positionMm: [118, 10, 5] },
    ],
    lods: [],
  }),
]);
