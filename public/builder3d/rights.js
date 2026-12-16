// NS011 — Registro central de derechos (independiente del motor gráfico).
// Ausencia de información nunca equivale a autorización: todo activo sin
// revisión completa queda 'pendiente' y la puerta de publicación lo bloquea
// para uso comercial. La afiliación comercial no es licencia de PI y el
// contenido Open Icecat no puede alimentar generación algorítmica/IA
// (Open Content License 1.4, apartado 10).

export const RIGHTS_STATES = Object.freeze(['pendiente', 'autorizado', 'restringido', 'revocado']);
export const FIDELITY_LEVELS = Object.freeze(['generic', 'dimensional', 'official']);
export const PERMISSION_KEYS = Object.freeze([
  'commercialDisplay', 'modification', 'glbConversion', 'webDistribution', 'aiUse',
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
  if (entry?.reviewState === 'autorizado') {
    if (!entry.license) problems.push('license');
    if (!entry.licenseEvidence) problems.push('licenseEvidence');
    if (!entry.rightsHolder) problems.push('rightsHolder');
    if (!entry.source) problems.push('source');
  }
  if (entry?.expiresAt && Number.isNaN(Date.parse(entry.expiresAt))) problems.push('expiresAt');
  return problems;
}

// Puerta de publicación: qué puede hacerse hoy con un activo.
// - experimental: preview interna (estado actual de los 190 GLB propios).
// - commercial: publicación comercial en el configurador.
// - aiGeneration: usar el activo/fuente como entrada de generación IA.
export function publicationGate(entry, { now = Date.now() } = {}) {
  const reasons = [];
  if (!entry) return { experimental: false, commercial: false, aiGeneration: false,
    reasons: ['sin entrada en el registro de derechos'] };
  const problems = validateRightsEntry(entry);
  if (problems.length) reasons.push('entrada incompleta: ' + problems.join(', '));
  if (entry.reviewState !== 'autorizado')
    reasons.push('estado de revisión: ' + entry.reviewState);
  if (entry.expiresAt && Date.parse(entry.expiresAt) <= now)
    reasons.push('autorización caducada');
  const p = entry.permissions ?? {};
  const commercial = reasons.length === 0
    && p.commercialDisplay === true && p.webDistribution === true;
  if (!commercial && reasons.length === 0)
    reasons.push('faltan permisos de visualización comercial/distribución web');
  return {
    experimental: entry.reviewState !== 'revocado',
    commercial,
    // IA solo con permiso explícito; Icecat §10 lo prohíbe por defecto.
    aiGeneration: commercial && p.aiUse === true,
    reasons,
  };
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
    permissions: { commercialDisplay: false, modification: true,
      glbConversion: true, webDistribution: false, aiUse: null },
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
  const gate = publicationGate(candidate.rights);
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
