// NS029 addendum A · Registro de ciclo de vida de activos 3D.
//
// Complementa asset-engine.js (identidad/integridad/derechos de un
// registro ABS020) y catalog-sync.js (producto central normalizado):
// aquí vive el ESTADO de cada activo frente a un producto y qué
// exige cada salto de estado. Puro, sin DOM/red/Three.js.
//
// Reglas duras (no negociables por UI ni por prisa):
// - `autorizado-comercial` exige haber pasado por
//   `especifico-validado` Y licencia documentada que cubra el uso
//   comercial del SKU/EAN exacto. Una afiliación no es licencia.
// - `especifico-*` exige coincidencia exacta de SKU o EAN/GTIN
//   entre activo y producto; parecido de nombre no basta.
// - Compartir geometría entre variantes exige justificación y
//   evidencia documentadas, con cada variante verificada.
// - `generico-ilustrativo` nunca se presenta como réplica del
//   producto: sin claim de réplica ni identidad exacta prestada.
// - `parametrico-dimensional` solo se parametriza desde cotas con
//   procedencia fiable (fabricante/verificado), nunca estimaciones.
import { ABS020_SPEC, RIGHTS_STATES } from './asset-engine.js';
import { isValidGtin, reliableDimension } from './catalog-sync.js';

export const ASSET_REGISTRY_SCHEMA = Object.freeze({
  id: 'piezaclave-asset-registry', version: '1.0.0', units: 'mm',
});

export const ASSET_STATES = Object.freeze([
  'pendiente-investigacion', // ni siquiera se sabe qué modelar
  'pendiente-modelado',      // investigado, sin geometría aún
  'generico-ilustrativo',    // genérico de categoría, NO es el producto
  'parametrico-dimensional', // generado desde cotas fiables de familia
  'especifico-experimental', // geometría del SKU exacto, sin validar
  'especifico-validado',     // específico comprobado (envolvente/anclajes)
  'autorizado-comercial',    // validado + licencia comercial documentada
]);

// Transiciones permitidas. Sin atajos: a comercial solo desde
// validado, a validado solo desde experimental específico. Las
// regresiones a pendiente-* existen (revocación, error descubierto)
// y también pasan por validación del estado destino.
export const ASSET_TRANSITIONS = Object.freeze({
  'pendiente-investigacion': Object.freeze([
    'pendiente-modelado', 'generico-ilustrativo', 'parametrico-dimensional']),
  'pendiente-modelado': Object.freeze([
    'pendiente-investigacion', 'generico-ilustrativo',
    'parametrico-dimensional', 'especifico-experimental']),
  'generico-ilustrativo': Object.freeze([
    'pendiente-modelado', 'parametrico-dimensional', 'especifico-experimental']),
  'parametrico-dimensional': Object.freeze([
    'pendiente-modelado', 'generico-ilustrativo', 'especifico-experimental']),
  'especifico-experimental': Object.freeze([
    'pendiente-modelado', 'generico-ilustrativo', 'especifico-validado']),
  'especifico-validado': Object.freeze([
    'especifico-experimental', 'autorizado-comercial']),
  'autorizado-comercial': Object.freeze(['especifico-validado']),
});

export const canTransition = (from, to) =>
  ASSET_STATES.includes(from) && ASSET_STATES.includes(to) &&
  from !== to && ASSET_TRANSITIONS[from].includes(to);

const isObj = v => v != null && typeof v === 'object' && !Array.isArray(v);
const isVec3 = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
const SHA256_RE = /^[0-9a-f]{64}$/;
const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const nonEmpty = v => typeof v === 'string' && v.trim().length > 0;
const validDate = v => nonEmpty(v) && Number.isFinite(Date.parse(v));

// Licencia documentada para uso comercial: estado autorizado,
// evidencia referenciable, alcance comercial explícito y, si la
// licencia enumera SKU, el SKU exacto debe estar dentro. Fechas
// coherentes y no caducada en `now`. Sin evidencia no hay comercial,
// aunque alguien afirme tener permiso de palabra.
export function validateCommercialLicense(license, { sku = null, now = Date.now() } = {}) {
  const errors = [];
  if (!isObj(license)) return { ok: false, errors: ['licencia ausente'] };
  if (license.state !== 'autorizado')
    errors.push(`licencia comercial exige estado autorizado (actual: ${license.state ?? 'ausente'})`);
  if (!nonEmpty(license.evidenceRef))
    errors.push('licencia sin evidenceRef documentada');
  if (!nonEmpty(license.licensor))
    errors.push('licencia sin licensor identificado');
  const scope = Array.isArray(license.scope) ? license.scope : [];
  if (!scope.includes('commercial') && !scope.includes('all'))
    errors.push('el alcance de la licencia no cubre uso comercial');
  if (Array.isArray(license.coversSkus) && license.coversSkus.length &&
      sku && !license.coversSkus.includes(sku))
    errors.push(`la licencia no cubre el SKU exacto ${sku}`);
  if (license.grantedAt != null && !validDate(license.grantedAt))
    errors.push('grantedAt debe ser fecha ISO válida');
  if (license.expiresAt != null) {
    if (!validDate(license.expiresAt)) errors.push('expiresAt debe ser fecha ISO válida');
    else if (Date.parse(license.expiresAt) <= now)
      errors.push('licencia caducada: no autoriza uso comercial');
  }
  return { ok: errors.length === 0, errors };
}

// Coincidencia exacta de identidad activo↔producto. Devuelve por
// qué vía casa ('sku'|'ean'|null) y errores si una identidad
// presente contradice a la otra (SKU distinto con EAN igual es
// incidencia, no coincidencia).
export function exactIdentityMatch(assetIdentity, product) {
  const errors = [];
  const a = isObj(assetIdentity) ? assetIdentity : {};
  const p = isObj(product) ? product : {};
  const skuMatch = nonEmpty(a.sku) && nonEmpty(p.sku) && a.sku === p.sku;
  const eanMatch = nonEmpty(a.ean) && nonEmpty(p.ean) && a.ean === p.ean;
  if (nonEmpty(a.sku) && nonEmpty(p.sku) && a.sku !== p.sku)
    errors.push(`SKU del activo (${a.sku}) ≠ SKU del producto (${p.sku})`);
  if (nonEmpty(a.ean) && nonEmpty(p.ean) && a.ean !== p.ean)
    errors.push(`EAN del activo (${a.ean}) ≠ EAN del producto (${p.ean})`);
  if (nonEmpty(a.ean) && !isValidGtin(a.ean))
    errors.push(`EAN/GTIN del activo con checksum inválido: ${a.ean}`);
  if (nonEmpty(p.ean) && !isValidGtin(p.ean))
    errors.push(`EAN/GTIN del producto con checksum inválido: ${p.ean}`);
  return { match: skuMatch ? 'sku' : eanMatch ? 'ean' : null, errors };
}

// Geometría compartida entre variantes: solo con justificación
// escrita, evidencia y cada variante declarada verificada. Un
// `sharedWith` sin eso es exactamente el atajo prohibido.
export function validateSharedGeometry(shared) {
  const errors = [];
  if (shared == null) return { ok: true, shared: false, errors };
  if (!isObj(shared)) return { ok: false, shared: false, errors: ['sharedGeometry no es un objeto'] };
  const withIds = Array.isArray(shared.sharedWith) ? shared.sharedWith : [];
  if (!withIds.length) return { ok: true, shared: false, errors };
  if (!nonEmpty(shared.justification) || shared.justification.trim().length < 20)
    errors.push('geometría compartida sin justificación documentada (mín. 20 caracteres)');
  if (!nonEmpty(shared.evidenceRef))
    errors.push('geometría compartida sin evidenceRef');
  const verified = Array.isArray(shared.verifiedProductIds)
    ? shared.verifiedProductIds : [];
  for (const id of withIds)
    if (!verified.includes(id))
      errors.push(`variante compartida sin verificar: ${id}`);
  return { ok: errors.length === 0, shared: true, errors };
}

// Validación de una entrada del registro en su estado declarado.
// entry: { id, category, state, product:{id,sku,ean,brand,model},
//   assetIdentity:{sku,ean,exactModel}, presentation, isReplica,
//   familyId, parameters, sharedGeometry, validation, license,
//   synthetic }
export function validateRegistryEntry(entry, { now = Date.now() } = {}) {
  const errors = [], warnings = [];
  if (!isObj(entry)) return { ok: false, errors: ['entrada no es un objeto'], warnings };
  if (!nonEmpty(entry.id)) errors.push('falta id de entrada');
  if (!nonEmpty(entry.category)) errors.push('falta category');
  if (!ASSET_STATES.includes(entry.state))
    errors.push(`estado no válido: ${entry.state ?? 'ausente'}`);
  const state = entry.state;
  const product = isObj(entry.product) ? entry.product : {};
  const identity = exactIdentityMatch(entry.assetIdentity, product);
  errors.push(...identity.errors);
  errors.push(...validateSharedGeometry(entry.sharedGeometry).errors);

  if (state === 'generico-ilustrativo') {
    // Nunca réplica: ni claim explícito ni identidad exacta que
    // haga pasar el genérico por el producto concreto.
    if (entry.isReplica === true || entry.presentation === 'replica' ||
        nonEmpty(entry.replicaOf))
      errors.push('un genérico ilustrativo nunca se presenta como réplica');
    if (entry.presentation != null && entry.presentation !== 'ilustrativo')
      errors.push(`presentación genérica debe ser ilustrativo (actual: ${entry.presentation})`);
    if (identity.match)
      errors.push('genérico con identidad exacta SKU/EAN del producto: eso sería específico, no genérico');
  }

  if (state === 'parametrico-dimensional') {
    if (!nonEmpty(entry.familyId))
      errors.push('paramétrico sin familyId de familia definida');
    else if (!PARAMETRIC_FAMILIES[entry.familyId] && !entry.familyDefinition)
      errors.push(`familia paramétrica no definida: ${entry.familyId}`);
    const fam = PARAMETRIC_FAMILIES[entry.familyId] ?? entry.familyDefinition;
    if (fam) {
      const v = validateParametricInstance(fam, entry.parameters ?? {});
      errors.push(...v.errors); warnings.push(...v.warnings);
    }
  }

  if (['especifico-experimental', 'especifico-validado', 'autorizado-comercial']
      .includes(state)) {
    if (!identity.match)
      errors.push('específico exige coincidencia exacta de SKU o EAN con el producto');
    if (!nonEmpty(entry.assetIdentity?.exactModel))
      errors.push('específico sin exactModel declarado');
  }

  if (['especifico-validado', 'autorizado-comercial'].includes(state)) {
    const v = isObj(entry.validation) ? entry.validation : {};
    if (v.envelopeChecked !== true)
      errors.push('validado exige envolvente comprobada contra el producto');
    if (v.anchorsChecked !== true)
      errors.push('validado exige anclajes comprobados');
    if (!nonEmpty(v.evidenceRef))
      errors.push('validado sin evidenceRef de la comprobación');
    if (!validDate(v.checkedAt))
      errors.push('validado sin checkedAt (fecha ISO) de la comprobación');
    else if (Date.parse(v.checkedAt) > now)
      errors.push('checkedAt está en el futuro');
  }

  if (state === 'autorizado-comercial') {
    if (entry.synthetic === true)
      errors.push('un activo sintético/de laboratorio nunca es autorizado-comercial');
    errors.push(...validateCommercialLicense(entry.license,
      { sku: product.sku ?? entry.assetIdentity?.sku ?? null, now }).errors);
  } else if (isObj(entry.license) && entry.license.state != null &&
             !RIGHTS_STATES.includes(entry.license.state)) {
    errors.push(`license.state no válido: ${entry.license.state}`);
  }
  return { ok: errors.length === 0, errors, warnings };
}

// Transición validada e inmutable: fusiona `patch` (license,
// validation, assetIdentity, sharedGeometry, parameters… se
// sustituyen enteros, no se mezclan a medias), comprueba que el
// salto existe y que la entrada resultante cumple su nuevo estado.
// La historia queda registrada con fecha aportada por el llamador.
export function transitionAssetState(entry, to, patch = {}, { now = Date.now(), at = null } = {}) {
  const errors = [];
  if (!isObj(entry)) return { ok: false, entry: null, errors: ['entrada ausente'] };
  if (!ASSET_STATES.includes(to)) errors.push(`estado destino no válido: ${to}`);
  else if (!canTransition(entry.state, to))
    errors.push(`transición no permitida: ${entry.state} → ${to}` +
      (to === 'autorizado-comercial'
        ? ' (comercial solo desde especifico-validado, con licencia documentada)' : ''));
  if (errors.length) return { ok: false, entry: null, errors };
  const next = {
    ...entry, ...patch, id: entry.id, state: to,
    history: [...(Array.isArray(entry.history) ? entry.history : []),
      { from: entry.state, to, at: at ?? new Date(now).toISOString() }],
  };
  const v = validateRegistryEntry(next, { now });
  if (!v.ok) return { ok: false, entry: null, errors: v.errors, warnings: v.warnings };
  return { ok: true, entry: next, errors: [], warnings: v.warnings };
}

// Registro en memoria por id/SKU/EAN con problemas a la vista.
// `transition` solo sustituye la entrada si el salto valida.
export function createLifecycleRegistry(entries = [], { now = Date.now() } = {}) {
  const byId = new Map(), problems = [];
  for (const e of entries) {
    const v = validateRegistryEntry(e, { now });
    if (!v.ok) problems.push({ id: e?.id ?? null, errors: v.errors });
    if (e?.id && byId.has(e.id))
      problems.push({ id: e.id, errors: [`id duplicado: ${e.id}`] });
    else if (e?.id) byId.set(e.id, e);
  }
  const findBy = (key, value) => value == null ? null
    : [...byId.values()].find(e =>
        e.product?.[key] === value || e.assetIdentity?.[key] === value) ?? null;
  return Object.freeze({
    size: byId.size,
    problems: Object.freeze(problems),
    get: id => byId.get(id) ?? null,
    bySku: sku => findBy('sku', sku),
    byEan: ean => findBy('ean', ean),
    list: () => [...byId.values()],
    byState: state => [...byId.values()].filter(e => e.state === state),
    countsByState: () => Object.fromEntries(ASSET_STATES.map(s =>
      [s, [...byId.values()].filter(e => e.state === s).length])),
    transition(id, to, patch, opts) {
      const current = byId.get(id);
      if (!current) return { ok: false, entry: null, errors: [`sin entrada: ${id}`] };
      const r = transitionAssetState(current, to, patch, opts);
      if (r.ok) byId.set(id, r.entry);
      return r;
    },
  });
}

/* ---------- Contrato de importación GLB / manifiesto ---------- */

// Anclajes recomendados por categoría (aviso, no bloqueo, salvo
// que el estado exija validación): el contrato pide declararlos,
// no inventarlos si no se conocen.
export const RECOMMENDED_ANCHORS = Object.freeze({
  gpu: Object.freeze(['pcie-edge', 'bracket', 'power-connector']),
  board: Object.freeze(['mounting-hole', 'io-port']),
  cooler: Object.freeze(['mounting-hole', 'fan-pivot']),
  psu: Object.freeze(['cable-anchor']),
  case: Object.freeze(['mounting-hole']),
  fans: Object.freeze(['fan-pivot', 'cable-anchor']),
  fan: Object.freeze(['fan-pivot', 'cable-anchor']),
});

const isGlbUri = uri => nonEmpty(uri) &&
  /\.glb(?:\?.*)?$/i.test(uri.trim()) &&
  !/^\s*(?:javascript|data):/i.test(uri);

// Manifiesto de importación de un GLB (un activo, varios LOD).
// manifest: { schema, schemaVersion, assetId, category, state,
//   identity:{sku,ean,exactModel,brand}, version, synthetic,
//   glb:{uri,sha256,bytes}, lods:[{level,uri,sha256,bytes,triangles}],
//   envelopeMm:{x,y,z}, anchors:[{id,kind,positionMm,normal}],
//   license, provenance:{source,author,createdAt}, sharedGeometry }
// `product` opcional: si se aporta y el estado es específico, la
// identidad del manifiesto debe casar exacta con él.
export function validateAssetManifest(manifest, { product = null, now = Date.now() } = {}) {
  const errors = [], warnings = [];
  if (!isObj(manifest)) return { ok: false, errors: ['manifiesto no es un objeto'], warnings };
  if (manifest.schema !== ASSET_REGISTRY_SCHEMA.id)
    errors.push(`schema debe ser ${ASSET_REGISTRY_SCHEMA.id}`);
  if (!SEMVER_RE.test(manifest.schemaVersion ?? ''))
    errors.push('schemaVersion debe ser semver');
  if (!nonEmpty(manifest.assetId)) errors.push('falta assetId');
  if (!nonEmpty(manifest.category)) errors.push('falta category');
  if (!SEMVER_RE.test(manifest.version ?? ''))
    errors.push('version del activo debe ser semver');
  if (manifest.state != null && !ASSET_STATES.includes(manifest.state))
    errors.push(`state no válido: ${manifest.state}`);

  const identity = isObj(manifest.identity) ? manifest.identity : {};
  if (nonEmpty(identity.ean) && !isValidGtin(identity.ean))
    errors.push(`EAN/GTIN del manifiesto con checksum inválido: ${identity.ean}`);
  if (product) {
    const m = exactIdentityMatch(identity, product);
    errors.push(...m.errors);
    if (['especifico-experimental', 'especifico-validado', 'autorizado-comercial']
        .includes(manifest.state) && !m.match)
      errors.push('manifiesto específico sin coincidencia exacta SKU/EAN con el producto');
  }
  if (manifest.state === 'generico-ilustrativo' &&
      (manifest.isReplica === true || nonEmpty(manifest.replicaOf)))
    errors.push('un genérico ilustrativo nunca se presenta como réplica');

  const glb = isObj(manifest.glb) ? manifest.glb : {};
  if (!isGlbUri(glb.uri)) errors.push('glb.uri debe apuntar a un .glb');
  if (!SHA256_RE.test(glb.sha256 ?? ''))
    errors.push('glb.sha256 debe ser hexadecimal de 64 caracteres en minúsculas');
  if (!(Number.isInteger(glb.bytes) && glb.bytes > 0))
    errors.push('glb.bytes debe ser entero positivo');

  const lods = manifest.lods;
  if (!Array.isArray(lods) || !lods.length) {
    errors.push('manifiesto sin LOD: al menos el LOD 0 es obligatorio');
  } else {
    const levels = new Set();
    for (const lod of lods) {
      if (!Number.isInteger(lod?.level) || lod.level < 0) {
        errors.push(`nivel LOD inválido: ${lod?.level}`); continue;
      }
      if (levels.has(lod.level)) errors.push(`LOD duplicado: ${lod.level}`);
      levels.add(lod.level);
      if (!isGlbUri(lod.uri)) errors.push(`LOD ${lod.level}: uri debe apuntar a un .glb`);
      if (!SHA256_RE.test(lod.sha256 ?? ''))
        errors.push(`LOD ${lod.level}: sha256 inválido`);
      if (lod.bytes != null && !(Number.isInteger(lod.bytes) && lod.bytes > 0))
        errors.push(`LOD ${lod.level}: bytes debe ser entero positivo`);
      if (lod.triangles != null && !(Number.isFinite(lod.triangles) && lod.triangles >= 0))
        errors.push(`LOD ${lod.level}: triangles inválido`);
    }
    if (!levels.has(0)) errors.push('falta el LOD 0 (detalle completo)');
    const sorted = [...lods].filter(l => Number.isInteger(l?.level))
      .sort((a, b) => a.level - b.level);
    for (let i = 1; i < sorted.length; i++)
      if (Number.isFinite(sorted[i].triangles) && Number.isFinite(sorted[i - 1].triangles) &&
          sorted[i].triangles >= sorted[i - 1].triangles)
        warnings.push(`LOD ${sorted[i].level} no reduce triángulos frente a LOD ${sorted[i - 1].level}`);
  }

  const env = manifest.envelopeMm;
  if (!isObj(env) || !['x', 'y', 'z'].every(k => Number.isFinite(env[k]) && env[k] > 0))
    errors.push('envelopeMm debe tener x/y/z positivos en mm');

  const anchors = manifest.anchors ?? [];
  if (!Array.isArray(anchors)) errors.push('anchors debe ser una lista');
  else {
    const seen = new Set(), kinds = new Set();
    for (const a of anchors) {
      if (!nonEmpty(a?.id) || seen.has(a.id))
        errors.push(`anclaje sin id o duplicado: ${a?.id}`);
      seen.add(a?.id);
      if (!ABS020_SPEC.anchorKinds.includes(a?.kind))
        errors.push(`tipo de anclaje no admitido: ${a?.kind}`);
      else kinds.add(a.kind);
      if (!isVec3(a?.positionMm)) errors.push(`anclaje ${a?.id}: positionMm inválido`);
      if (a?.normal != null && !isVec3(a.normal))
        errors.push(`anclaje ${a.id}: normal inválida`);
    }
    for (const kind of RECOMMENDED_ANCHORS[manifest.category] ?? [])
      if (!kinds.has(kind)) warnings.push(`sin anclaje recomendado ${kind} para ${manifest.category}`);
  }

  errors.push(...validateSharedGeometry(manifest.sharedGeometry).errors);

  const lic = manifest.license;
  if (!isObj(lic) || !RIGHTS_STATES.includes(lic.state))
    errors.push(`license.state debe ser uno de: ${RIGHTS_STATES.join(', ')}`);
  else if (manifest.state === 'autorizado-comercial') {
    if (manifest.synthetic === true)
      errors.push('un manifiesto sintético nunca es autorizado-comercial');
    errors.push(...validateCommercialLicense(lic,
      { sku: identity.sku ?? product?.sku ?? null, now }).errors);
  }
  if (!nonEmpty(manifest.provenance?.source))
    warnings.push('sin provenance.source: origen del GLB sin documentar');
  return { ok: errors.length === 0, errors, warnings };
}

// LOD a cargar según presupuesto de triángulos: el más detallado
// que quepa; si ninguno cabe, el más ligero (nunca inventa un LOD).
export function selectLod(manifest, { maxTriangles = null, preferredLevel = 0 } = {}) {
  const lods = (Array.isArray(manifest?.lods) ? manifest.lods : [])
    .filter(l => Number.isInteger(l?.level) && isGlbUri(l.uri))
    .sort((a, b) => a.level - b.level);
  if (!lods.length) return null;
  if (maxTriangles != null) {
    const fitting = lods.filter(l => Number.isFinite(l.triangles) &&
      l.triangles <= maxTriangles);
    if (fitting.length) return fitting[0];
    return lods[lods.length - 1];
  }
  return lods.find(l => l.level === preferredLevel) ?? lods[0];
}

/* ---------- Familias paramétricas ---------- */

// Definición de familia: qué parámetros la generan, con unidad y
// rango de cordura (límites de validación, NO datos de producto),
// y qué anclajes produce. Los valores concretos de cada instancia
// deben venir con procedencia fiable; la familia no aporta cotas.
const mm = (required, min, max) => Object.freeze(
  { unit: 'mm', required, min, max, provenanceRequired: true });
const count = (required, min, max) => Object.freeze(
  { unit: 'count', required, min, max, provenanceRequired: false });
const choice = (required, values) => Object.freeze(
  { unit: 'enum', required, values: Object.freeze(values), provenanceRequired: false });

export const PARAMETRIC_FAMILIES = Object.freeze({
  'gpu-doble-ventilador': Object.freeze({
    id: 'gpu-doble-ventilador', category: 'gpu',
    parameters: Object.freeze({
      lengthMm: mm(true, 120, 400), heightMm: mm(true, 80, 200),
      thicknessMm: mm(true, 30, 90), fanCount: count(false, 2, 2),
      connector: choice(false, ['8-pin', '2x8-pin', '16-pin', 'ninguno']),
    }),
    anchors: Object.freeze(['pcie-edge', 'bracket', 'power-connector', 'fan-pivot']),
  }),
  'gpu-triple-ventilador': Object.freeze({
    id: 'gpu-triple-ventilador', category: 'gpu',
    parameters: Object.freeze({
      lengthMm: mm(true, 240, 450), heightMm: mm(true, 90, 220),
      thicknessMm: mm(true, 35, 100), fanCount: count(false, 3, 3),
      connector: choice(false, ['8-pin', '2x8-pin', '3x8-pin', '16-pin']),
    }),
    anchors: Object.freeze(['pcie-edge', 'bracket', 'power-connector', 'fan-pivot']),
  }),
  'placa-base': Object.freeze({
    id: 'placa-base', category: 'board',
    parameters: Object.freeze({
      form: choice(true, ['ATX', 'mATX', 'Mini-ITX', 'E-ATX']),
      socket: choice(true, ['AM4', 'AM5', 'LGA1700', 'LGA1851']),
      dimmSlots: count(false, 2, 8),
    }),
    anchors: Object.freeze(['mounting-hole', 'io-port']),
  }),
  'ram-modulo': Object.freeze({
    id: 'ram-modulo', category: 'ram',
    parameters: Object.freeze({
      heightMm: mm(true, 25, 60), moduleCount: count(true, 1, 8),
      memory: choice(true, ['DDR4', 'DDR5']),
    }),
    anchors: Object.freeze(['mounting-hole']),
  }),
  'ssd-m2': Object.freeze({
    id: 'ssd-m2', category: 'ssd',
    parameters: Object.freeze({
      format: choice(true, ['2230', '2242', '2260', '2280', '22110']),
      thicknessMm: mm(false, 2, 25),
    }),
    anchors: Object.freeze(['mounting-hole']),
  }),
  'fuente-atx': Object.freeze({
    id: 'fuente-atx', category: 'psu',
    parameters: Object.freeze({
      lengthMm: mm(true, 120, 230), watts: count(false, 300, 2000),
      modular: choice(false, ['modular', 'semi-modular', 'no-modular']),
    }),
    anchors: Object.freeze(['cable-anchor', 'mounting-hole']),
  }),
  'fuente-sfx': Object.freeze({
    id: 'fuente-sfx', category: 'psu',
    parameters: Object.freeze({
      lengthMm: mm(true, 90, 140), watts: count(false, 300, 1200),
      modular: choice(false, ['modular', 'semi-modular', 'no-modular']),
    }),
    anchors: Object.freeze(['cable-anchor', 'mounting-hole']),
  }),
  'disipador-torre': Object.freeze({
    id: 'disipador-torre', category: 'cooler',
    parameters: Object.freeze({
      heightMm: mm(true, 60, 190), widthMm: mm(false, 90, 160),
      fanCount: count(false, 1, 2),
    }),
    anchors: Object.freeze(['mounting-hole', 'fan-pivot']),
  }),
  'aio-radiador': Object.freeze({
    id: 'aio-radiador', category: 'cooler',
    parameters: Object.freeze({
      radiatorClass: choice(true, [120, 140, 240, 280, 360, 420]),
      radiatorLengthMm: mm(true, 150, 480),
      radiatorThicknessMm: mm(true, 20, 60),
      fanThicknessMm: mm(false, 15, 35),
    }),
    anchors: Object.freeze(['mounting-hole', 'fan-pivot', 'tube-port']),
  }),
  'caja-torre': Object.freeze({
    id: 'caja-torre', category: 'case',
    parameters: Object.freeze({
      widthMm: mm(true, 180, 320), heightMm: mm(true, 350, 700),
      depthMm: mm(true, 350, 650),
      form: choice(false, ['ATX', 'mATX', 'Mini-ITX']),
    }),
    anchors: Object.freeze(['mounting-hole', 'fan-pivot']),
  }),
  'ventilador': Object.freeze({
    id: 'ventilador', category: 'fans',
    parameters: Object.freeze({
      sizeMm: choice(true, [80, 92, 120, 140, 200]),
      thicknessMm: mm(false, 15, 40),
    }),
    anchors: Object.freeze(['fan-pivot', 'mounting-hole', 'cable-anchor']),
  }),
});

// Valida una definición de familia nueva (para ampliar el catálogo
// de familias sin tocar código): parámetros con unidad conocida,
// rangos coherentes y anclajes del vocabulario ABS020.
export function validateFamilyDefinition(def) {
  const errors = [];
  if (!isObj(def)) return { ok: false, errors: ['definición no es un objeto'] };
  if (!nonEmpty(def.id)) errors.push('falta id de familia');
  if (!nonEmpty(def.category)) errors.push('falta category de familia');
  if (!isObj(def.parameters) || !Object.keys(def.parameters).length)
    errors.push('familia sin parámetros');
  else for (const [name, p] of Object.entries(def.parameters)) {
    if (!['mm', 'count', 'enum'].includes(p?.unit))
      errors.push(`parámetro ${name}: unidad no admitida ${p?.unit}`);
    if ((p?.unit === 'mm' || p?.unit === 'count') &&
        !(Number.isFinite(p.min) && Number.isFinite(p.max) && p.min <= p.max))
      errors.push(`parámetro ${name}: rango min/max incoherente`);
    if (p?.unit === 'enum' && !(Array.isArray(p.values) && p.values.length))
      errors.push(`parámetro ${name}: enum sin valores`);
  }
  for (const kind of def.anchors ?? [])
    if (!ABS020_SPEC.anchorKinds.includes(kind))
      errors.push(`anclaje de familia no admitido: ${kind}`);
  return { ok: errors.length === 0, errors };
}

// Instancia paramétrica: cada parámetro como { value, provenance }
// (para mm) o valor directo (count/enum). Una cota mm sin
// procedencia fiable NO parametriza: es estimación disfrazada.
export function validateParametricInstance(family, parameters = {}) {
  const errors = [], warnings = [];
  const fam = typeof family === 'string' ? PARAMETRIC_FAMILIES[family] : family;
  if (!isObj(fam) || !isObj(fam.parameters))
    return { ok: false, errors: [`familia desconocida: ${family}`], warnings };
  const params = isObj(parameters) ? parameters : {};
  for (const [name, def] of Object.entries(fam.parameters)) {
    const raw = params[name];
    if (raw == null) {
      if (def.required) errors.push(`falta parámetro requerido: ${name}`);
      continue;
    }
    const value = isObj(raw) ? raw.value : raw;
    if (def.unit === 'mm') {
      if (!reliableDimension({ valueMm: value, provenance: raw?.provenance }))
        errors.push(`parámetro ${name}: cota sin procedencia fiable ` +
          '(fabricante/verificado); una estimación no parametriza');
      else if (value < def.min || value > def.max)
        errors.push(`parámetro ${name} fuera de rango de cordura: ${value} mm ` +
          `(familia ${def.min}–${def.max})`);
    } else if (def.unit === 'count') {
      if (!Number.isInteger(value) || value < def.min || value > def.max)
        errors.push(`parámetro ${name} debe ser entero ${def.min}–${def.max}`);
    } else if (def.unit === 'enum') {
      if (!def.values.includes(value))
        errors.push(`parámetro ${name} no admitido: ${value} ` +
          `(válidos: ${def.values.join(', ')})`);
    }
  }
  for (const name of Object.keys(params))
    if (!(name in fam.parameters))
      warnings.push(`parámetro no definido en la familia, se ignora: ${name}`);
  return { ok: errors.length === 0, errors, warnings };
}
