// NS011 — Registro central de derechos (independiente del motor gráfico).
// Ausencia de información nunca equivale a autorización: todo activo sin
// revisión completa queda 'pendiente' y la puerta de publicación lo bloquea
// para uso comercial. La afiliación comercial no es licencia de PI y el
// contenido Open Icecat no puede alimentar generación algorítmica/IA
// (Open Content License 1.4, apartado 10).

export const RIGHTS_STATES = Object.freeze(['pendiente', 'autorizado', 'restringido', 'revocado']);
export const FIDELITY_LEVELS = Object.freeze(['generic', 'dimensional', 'official']);
export const PERMISSION_KEYS = Object.freeze([
  'experimentalUse', 'commercialDisplay', 'modification', 'glbConversion',
  'webDistribution', 'aiUse',
]);

const SHA256_RE = /^[0-9a-f]{64}$/i;

// Entrada canónica del registro. Campos desconocidos = null, nunca true.
export function rightsEntry(partial = {}) {
  const permissions = {};
  for (const key of PERMISSION_KEYS)
    permissions[key] = partial.permissions?.[key] === true ? true
      : partial.permissions?.[key] === false ? false : null;
  return Object.freeze({
    assetId: partial.assetId ?? null,
    version: partial.version ?? null,
    sha256: partial.sha256 ?? null,
    manufacturer: partial.manufacturer ?? null,
    mpn: partial.mpn ?? null,
    gtin: partial.gtin ?? null,
    variant: partial.variant ?? null,
    author: partial.author ?? null,
    rightsHolder: partial.rightsHolder ?? null,
    source: partial.source ?? null,
    license: partial.license ?? null,
    licenseEvidence: partial.licenseEvidence ?? null,
    permissions: Object.freeze(permissions),
    attribution: partial.attribution ?? null,
    grantedAt: partial.grantedAt ?? null,
    expiresAt: partial.expiresAt ?? null,
    territory: partial.territory ?? null,
    reviewState: RIGHTS_STATES.includes(partial.reviewState) ? partial.reviewState : 'pendiente',
    fidelity: FIDELITY_LEVELS.includes(partial.fidelity) ? partial.fidelity : 'generic',
    identityVerified: partial.identityVerified === true,
    geometryVerified: partial.geometryVerified === true,
  });
}

export function validateRightsEntry(entry) {
  const problems = [];
  if (!entry?.assetId) problems.push('assetId');
  if (!entry?.version) problems.push('version');
  if (!SHA256_RE.test(entry?.sha256 ?? '')) problems.push('sha256');
  if (!RIGHTS_STATES.includes(entry?.reviewState)) problems.push('reviewState');
  // Procedencia completa para cualquier uso autorizado (experimental
  // incluido): sin titular/fuente/licencia/evidencia no se admite.
  if (entry?.reviewState === 'autorizado' || entry?.reviewState === 'restringido') {
    if (!entry.license) problems.push('license');
    if (!entry.licenseEvidence) problems.push('licenseEvidence');
    if (!entry.rightsHolder) problems.push('rightsHolder');
    if (!entry.source) problems.push('source');
  }
  if (entry?.grantedAt && Number.isNaN(Date.parse(entry.grantedAt))) problems.push('grantedAt');
  if (entry?.expiresAt && Number.isNaN(Date.parse(entry.expiresAt))) problems.push('expiresAt');
  return problems;
}

// Puerta de publicación: qué puede hacerse hoy con un activo.
// - experimental: preview interna (estado actual de los 190 GLB propios).
// - commercial: publicación comercial en el configurador.
// - aiGeneration: usar el activo/fuente como entrada de generación IA.
function territoryOk(entry, territory) {
  if (!territory) return true;
  const t = entry.territory;
  if (!t) return false; // territorio desconocido nunca autoriza
  const list = Array.isArray(t) ? t : [t];
  return list.includes('worldwide') || list.includes(territory);
}

// Coincidencia exacta registro <-> activo/identidad comercial. GTIN solo
// cuando la identidad lo aporta; si lo aporta y el registro no lo tiene
// o difiere, no hay coincidencia.
export function identityMismatches(entry, { identity = null, asset = null } = {}) {
  const out = [];
  const eq = (field, a, b) => { if (a != null && String(a) !== String(b ?? '')) out.push(field); };
  if (asset) {
    eq('assetId', asset.id ?? asset.assetId, entry?.assetId);
    eq('version', asset.version, entry?.version);
    if (asset.sha256 && String(asset.sha256).toLowerCase() !== String(entry?.sha256 ?? '').toLowerCase())
      out.push('sha256');
  }
  if (identity) {
    eq('manufacturer', identity.manufacturer, entry?.manufacturer);
    eq('mpn', identity.mpn, entry?.mpn);
    eq('variant', identity.variant, entry?.variant);
    eq('gtin', identity.gtin, entry?.gtin);
  }
  return out;
}

export function publicationGate(entry, { now = Date.now(), territory = null,
    identity = null, asset = null } = {}) {
  const empty = { experimental: false, commercial: false, aiGeneration: false,
    canModify: false, canConvert: false, identityMatch: false, reasons: [] };
  if (!entry) return { ...empty, reasons: ['sin entrada en el registro de derechos'] };
  const reasons = [];
  const problems = validateRightsEntry(entry);
  if (problems.length) reasons.push('entrada incompleta: ' + problems.join(', '));
  const expired = entry.expiresAt && Date.parse(entry.expiresAt) <= now;
  if (expired) reasons.push('autorización caducada');
  if (entry.reviewState === 'revocado') reasons.push('autorización revocada');
  if (!territoryOk(entry, territory))
    reasons.push('territorio no autorizado: ' + territory);
  const mismatches = identityMismatches(entry, { identity, asset });
  if (mismatches.length) reasons.push('identidad no coincide: ' + mismatches.join(', '));
  const p = entry.permissions ?? {};
  const base = reasons.length === 0;
  // Experimental exige autorización explícita para ese uso: pendiente,
  // incompleto, caducado o procedencia desconocida quedan fuera. Un
  // activo 'restringido' solo entra si su restricción lo permite
  // expresamente (caso GLB propios: experimental sí, comercial no).
  const experimental = base && p.experimentalUse === true
    && (entry.reviewState === 'autorizado' || entry.reviewState === 'restringido');
  if (!experimental && base)
    reasons.push('sin autorización explícita de uso experimental (estado: '
      + entry.reviewState + ')');
  const commercial = base && entry.reviewState === 'autorizado'
    && p.commercialDisplay === true && p.webDistribution === true;
  if (!commercial && base && entry.reviewState === 'autorizado')
    reasons.push('faltan permisos de visualización comercial/distribución web');
  else if (!commercial && base)
    reasons.push('estado de revisión no comercial: ' + entry.reviewState);
  return {
    experimental, commercial,
    // Permisos separados: cada uso exige el suyo, ninguno se deduce.
    canModify: base && entry.reviewState !== 'pendiente' && p.modification === true,
    canConvert: base && entry.reviewState !== 'pendiente' && p.glbConversion === true,
    // IA solo con permiso explícito; Icecat §10 lo prohíbe por defecto.
    aiGeneration: base && entry.reviewState === 'autorizado' && p.aiUse === true,
    identityMatch: mismatches.length === 0,
    reasons,
  };
}

// Puerta del cargador/publicación: lanza si el activo no puede usarse en
// el modo pedido. El cargador la invoca ANTES de descargar/cachear.
export function assertAssetUsable(entry, { mode = 'experimental', ...ctx } = {}) {
  const gate = publicationGate(entry, ctx);
  const allowed = mode === 'commercial' ? gate.commercial
    : mode === 'ai' ? gate.aiGeneration : gate.experimental;
  if (!allowed) {
    const error = new Error('Derechos: activo bloqueado en modo ' + mode
      + ' (' + (entry?.assetId ?? 'sin registrar') + '): ' + gate.reasons.join('; '));
    error.code = 'rights-blocked'; error.gate = gate;
    throw error;
  }
  return gate;
}

// Proceso de publicación comercial: ningún activo restringido/pendiente/
// caducado/desconocido puede colarse en un despliegue comercial.
export function deploymentGate(entries, { mode = 'commercial', ...ctx } = {}) {
  const blocked = [];
  for (const item of entries ?? []) {
    const entry = item?.rights ?? null;
    const asset = item;
    const gate = publicationGate(entry, { ...ctx, asset });
    // NS030/ABS-023: misma puerta fail-closed que assertEntryUsable
    // ante flags explícitos de la entrada (ver models.js glb:150).
    const flagBlocked = asset?.redistribution === false
      || (mode === 'commercial' && asset?.commercialUse === false);
    const allowed = !flagBlocked
      && (mode === 'commercial' ? gate.commercial : gate.experimental);
    if (!allowed) blocked.push({ assetId: entry?.assetId ?? asset?.id ?? null,
      reasons: flagBlocked
        ? [...gate.reasons, 'la entrada declara redistribution/commercialUse=false']
        : gate.reasons });
  }
  return { ok: blocked.length === 0, mode, checked: (entries ?? []).length, blocked };
}

// Product-accurate exige identidad y geometría verificadas además de
// derechos; un parecido de nombre nunca basta.
export function canClaimProductAccurate(entry) {
  return entry?.fidelity === 'official'
    && entry.identityVerified === true
    && entry.geometryVerified === true
    && publicationGate(entry).commercial === true;
}

// Los 190 GLB propios (PCM-013..017): geometría original de PiezaClave,
// licencia actual limitada a integración experimental. Hasta que exista
// autorización comercial documentada quedan 'restringido' para publicar.
export const OWN_GLB_LICENSE = 'PiezaClave original geometry. Commercial use and web redistribution authorized for experimental PiezaClave integration only.';
export function ownGlbRights(asset) {
  return rightsEntry({
    assetId: asset?.id ?? null,
    version: asset?.version ?? null,
    sha256: asset?.sha256 ?? null,
    author: 'PiezaClave Media Studio (Codex)',
    rightsHolder: 'PiezaClave',
    source: 'GABIDUCHE/piezaclave-media-studio',
    license: OWN_GLB_LICENSE,
    licenseEvidence: 'models.js GLB_LICENSE + manifiestos PCM-013..017',
    permissions: { experimentalUse: true, commercialDisplay: false,
      modification: true, glbConversion: true, webDistribution: false,
      aiUse: null },
    territory: ['ES'],
    reviewState: 'restringido',
    fidelity: 'generic',
  });
}

// Resolución comercial: identidad, specs, geometría, materiales, precios y
// licencias separados. Un activo común para referencias equivalentes solo
// con evidencia física (dimensiones/anclajes), nunca por nombre parecido.
export function resolveCommercialMapping(identity, candidate) {
  if (!identity?.mpn || !candidate?.assetId)
    return { ok: false, reason: 'identidad o activo sin identificar' };
  if (candidate.matchBasis === 'name-similarity')
    return { ok: false, reason: 'asociación por parecido de nombre prohibida' };
  if (candidate.sharedAsset && !candidate.physicalEvidence)
    return { ok: false, reason: 'activo compartido sin evidencia física' };
  const gate = publicationGate(candidate.rights,
    { identity, asset: { id: candidate.assetId,
      version: candidate.version, sha256: candidate.sha256 } });
  if (!gate.identityMatch)
    return { ok: false, reason: 'identidad comercial/activo no coincide: '
      + gate.reasons.join('; '), gateReasons: gate.reasons };
  return {
    ok: true,
    mpn: identity.mpn,
    gtin: identity.gtin ?? null,
    assetId: candidate.assetId,
    fidelity: candidate.rights?.fidelity ?? 'generic',
    productAccurate: canClaimProductAccurate(candidate.rights),
    publishableCommercially: gate.commercial,
    gateReasons: gate.reasons,
  };
}

// NS020 adenda 17/12/2026: Noctua (ticket 362719, Sales B2B) autorizó
// expresamente SOLO estos tres productos: usar sus archivos 3D
// oficiales, convertirlos a GLB y alojarlos en el configurador para
// visualización y compatibilidad dimensional. Dimensiones exteriores
// exactas, modelos simplificados. NO es licencia general del catálogo
// y NO habilita producción: la confirmación sobre plataforma
// monetizada con afiliación sigue pendiente, así que
// commercialDisplay=false hasta respuesta escrita. Evidencia y ficha:
// docs/builder3d/NOCTUA-AUTORIZACION.md (sin datos personales ni
// correspondencia completa en el repo).
export const NOCTUA_AUTHORIZED_PRODUCTS = Object.freeze([
  'NH-U12A', 'NH-L12S', 'NF-A12x25 G2',
]);
export function noctuaRights(product, asset = {}) {
  if (!NOCTUA_AUTHORIZED_PRODUCTS.includes(product)) return null;
  return rightsEntry({
    assetId: asset?.id ?? null,
    version: asset?.version ?? null,
    sha256: asset?.sha256 ?? null,
    manufacturer: 'Noctua',
    mpn: product,
    author: 'Noctua (archivo 3D oficial simplificado)',
    rightsHolder: 'Noctua',
    source: 'https://www.noctua.at/en/3d-cad-models',
    license: 'Autorización expresa Noctua 17/12/2026 (ticket 362719): ' +
      'conversión a GLB, alojamiento y visualización en configurador ' +
      'para compatibilidad dimensional, solo ' + product,
    licenseEvidence: 'docs/builder3d/NOCTUA-AUTORIZACION.md',
    permissions: {
      experimentalUse: true,      // visualización en configurador
      commercialDisplay: false,   // monetizada/afiliación: pendiente
      modification: true,         // solo la necesaria para convertir
      glbConversion: true,
      webDistribution: true,      // alojamiento en el configurador
      aiUse: false,
    },
    grantedAt: '2026-12-17',
    territory: null, // no consta: desconocido nunca autoriza territorio
    reviewState: 'restringido',
    fidelity: 'dimensional',
    identityVerified: asset?.identityVerified === true,
    geometryVerified: asset?.geometryVerified === true,
  });
}
