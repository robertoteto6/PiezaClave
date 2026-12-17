// NS029 · Importación automática e incremental de manifiestos
// ABS-015 / ABS-020 de Codex al registro de activos.
//
// Contrato de entrada (un manifiesto por activo, ver
// validateAssetManifest en asset-registry.js): schema
// `piezaclave-asset-registry`, assetId, category, state,
// identity{sku,ean,exactModel,brand}, version semver,
// glb{uri,sha256,bytes}, lods[{level,uri,sha256,bytes,triangles}],
// envelopeMm{x,y,z}, anchors[{id,kind,positionMm,normal}],
// materials (opcional, lista de nombres PBR), license{state,...},
// provenance{source,author,createdAt}, sharedGeometry (opcional).
//
// Reglas:
// - Incremental: importar un lote nuevo no reconstruye el
//   registro; se fusiona por assetId y se devuelve el diff
//   (nuevos / actualizados / sin cambios / rechazados).
// - Un manifiesto inválido se rechaza con motivos; nunca entra
//   a medias ni degrada una entrada válida existente.
// - Específico exige SKU/EAN exacto contra el catálogo central;
//   sin producto casado queda rechazado para revisión, no se
//   asigna por parecido de nombre.
// - La envolvente se compara con el catálogo (compareEnvelope):
//   discrepancia = incidencia para Codex, jamás deformación.
// - Nada se publica: importar no autoriza uso comercial; el
//   estado `autorizado-comercial` exige licencia documentada
//   (validateAssetManifest) y la puerta de derechos del cargador
//   sigue mandando en tiempo de carga.
import { validateAssetManifest } from './asset-registry.js';
import { compareEnvelope } from './catalog-sync.js';
import { adaptOriginalManifests, normalizeOriginalManifest,
  resolveSpecificSubstitution, licensePermitsEnvironment,
  selectImportedLod, matchEntryToProduct, parseLicensesCsv,
  parseMechanicalRegistry, MANIFEST_ADAPTER_SCHEMA }
  from './manifest-adapter.js';

// Adaptador de manifiestos originales ABS-015/020 + sustitución
// automática con puerta de derechos (ver manifest-adapter.js).
export { adaptOriginalManifests, normalizeOriginalManifest,
  resolveSpecificSubstitution, licensePermitsEnvironment,
  selectImportedLod, matchEntryToProduct, parseLicensesCsv,
  parseMechanicalRegistry, MANIFEST_ADAPTER_SCHEMA };

export const ASSET_IMPORT_SCHEMA = Object.freeze({
  id: 'piezaclave-asset-import', version: '1.0.0',
  // Archivos que Codex debe entregar por lote (rutas de repo
  // acordadas en CONTRATO-INTEGRACION-ABS020.md).
  expectedFiles: Object.freeze([
    'docs/builder3d/abs015/manifiesto-abs015.json',
    'docs/builder3d/abs020/manifiesto-abs020.json',
    'public/builder3d/models/<assetId>.glb (y LOD: <assetId>.lod1.glb)',
  ]),
});

// Índice de productos por SKU/MPN/EAN para casar manifiestos.
// El `sku` de Codex es el MPN del fabricante: casa contra
// sku/mpn/reference del catálogo, siempre exacto.
export function productIdentityIndex(products = []) {
  const bySku = new Map(), byEan = new Map();
  for (const p of products) {
    for (const key of [p.sku, p.mpn, p.reference, p.partNumber])
      if (key && !bySku.has(key)) bySku.set(key, p);
    for (const key of [p.ean, p.gtin])
      if (key && !byEan.has(key)) byEan.set(key, p);
  }
  return { bySku, byEan,
    match: identity =>
      (identity?.sku && bySku.get(identity.sku)) ||
      (identity?.mpn && bySku.get(identity.mpn)) ||
      (identity?.ean && byEan.get(identity.ean)) || null };
}

const entryFromManifest = (manifest, product) => ({
  assetId: manifest.assetId,
  category: manifest.category,
  state: manifest.state ?? 'especifico-experimental',
  version: manifest.version,
  productId: product?.id ?? null,
  identity: { sku: manifest.identity?.sku ?? null,
    mpn: manifest.identity?.mpn ?? manifest.identity?.sku ?? null,
    ean: manifest.identity?.ean ?? null,
    exactModel: manifest.identity?.exactModel ?? null,
    brand: manifest.identity?.brand ?? null,
    genericCode: manifest.identity?.genericCode ?? null },
  glb: { uri: manifest.glb.uri, sha256: manifest.glb.sha256,
    bytes: manifest.glb.bytes },
  lods: manifest.lods.map(l => ({ level: l.level, uri: l.uri,
    sha256: l.sha256, bytes: l.bytes ?? null,
    triangles: l.triangles ?? null,
    sourceId: l.sourceId ?? null, version: l.version ?? null,
    measuredMm: l.measuredMm ? [...l.measuredMm] : null })),
  envelopeMm: { ...manifest.envelopeMm },
  // Se preserva el carácter ilustrativo/no certificado y el eje
  // semántico (inserción power / giro fan) del manifiesto original.
  anchors: (manifest.anchors ?? []).map(a => ({ id: a.id, kind: a.kind,
    sourceKind: a.sourceKind ?? null,
    positionMm: [...a.positionMm],
    normal: a.normal ? [...a.normal] : null,
    axis: a.axis ? [...a.axis] : null, axisKind: a.axisKind ?? null,
    rollReference: a.rollReference ? [...a.rollReference] : null,
    status: a.status ?? null, constraint: a.constraint === true,
    certified: a.certified === true,
    connector: a.connector ?? null,
    fanDiameterMm: a.fanDiameterMm ?? null })),
  materials: Array.isArray(manifest.materials)
    ? manifest.materials.filter(m => typeof m === 'string') : [],
  license: { ...manifest.license },
  orientation: manifest.orientation ?? null,
  validation: manifest.validation ?? null,
  provenance: { ...(manifest.provenance ?? {}) },
  synthetic: manifest.synthetic === true,
});

// Huella de contenido para detectar actualización real frente a
// reimportación idéntica (sin reconstruir el registro).
const fingerprint = entry => JSON.stringify([
  entry.version, entry.state, entry.productId, entry.identity,
  entry.glb, entry.lods, entry.envelopeMm, entry.anchors,
  entry.materials, entry.license, entry.orientation,
  entry.validation,
]);

// Importa un lote de manifiestos sobre el registro existente.
// previousEntries: entradas previas (entryFromManifest o del
// registro persistido). Devuelve registro fusionado + diff +
// incidencias dimensionales + rechazados con motivos.
export function importAssetManifests(manifests = [], {
  products = [], previousEntries = [], now = Date.now(),
  toleranceMm = 1,
} = {}) {
  const index = productIdentityIndex(products);
  const registry = new Map(previousEntries.map(e => [e.assetId, e]));
  const added = [], updated = [], unchanged = [], rejected = [],
    incidents = [], warnings = [];
  for (const manifest of manifests) {
    const product = index.match(manifest?.identity);
    const specific = ['especifico-experimental', 'especifico-validado',
      'autorizado-comercial'].includes(manifest?.state);
    const check = validateAssetManifest(manifest, { product, now });
    const errors = [...check.errors];
    if (product && specific)
      errors.push(...matchEntryToProduct(manifest, product).errors);
    if (specific && products.length && !product)
      errors.push('sin producto del catálogo central con ' +
        'fabricante+SKU/MPN/EAN exacto');
    if (errors.length) {
      rejected.push({ assetId: manifest?.assetId ?? null, errors });
      continue;
    }
    warnings.push(...check.warnings.map(w =>
      ({ assetId: manifest.assetId, warning: w })));
    const entry = entryFromManifest(manifest, product);
    if (product) {
      const cmp = compareEnvelope(product, manifest.envelopeMm,
        { toleranceMm });
      incidents.push(...cmp.incidents.map(i =>
        ({ ...i, assetId: manifest.assetId })));
    }
    const previous = registry.get(entry.assetId);
    if (!previous) { registry.set(entry.assetId, entry); added.push(entry.assetId); }
    else if (fingerprint(previous) !== fingerprint(entry)) {
      registry.set(entry.assetId, entry); updated.push(entry.assetId);
    } else unchanged.push(entry.assetId);
  }
  return {
    schema: ASSET_IMPORT_SCHEMA.id,
    entries: [...registry.values()],
    diff: { added, updated, unchanged, rejected },
    incidents, warnings,
    summary: { total: registry.size, added: added.length,
      updated: updated.length, unchanged: unchanged.length,
      rejected: rejected.length, incidents: incidents.length },
  };
}

// Asignaciones producto -> activo para el selector/registro:
// solo estados específicos con producto casado; el resto no
// reclama identidad de producto.
export function assignmentsFromEntries(entries = []) {
  const out = {};
  for (const e of entries) {
    if (!e.productId) continue;
    if (!['especifico-experimental', 'especifico-validado',
        'autorizado-comercial'].includes(e.state)) continue;
    out[e.productId] = { state: e.state, assetId: e.assetId,
      version: e.version, licenseState: e.license?.state ?? null,
      labOnly: e.license?.labOnly === true,
      webDistribution: e.license?.webDistribution ?? null,
      commercialDisplay: e.license?.commercialDisplay ?? null };
  }
  return out;
}

// Importación directa de un manifiesto ORIGINAL de Codex
// (ABS-015 entries[] / ABS-020 assets{} / variantes): adapta sin
// regenerar y fusiona incrementalmente. opts extra del adaptador:
// licensesCsv (texto ABS-020-LICENCIAS.csv), mechanicalRegistry
// (objeto ABS-020-REGISTRO-MECANICO.json). Reimportar el mismo
// lote es no-op (diff.unchanged). Nada se publica: las entradas
// labOnly quedan bloqueadas fuera de privado/lab por
// resolveSpecificSubstitution/licensePermitsEnvironment.
export function importOriginalManifests(input, {
  products = [], previousEntries = [], now = Date.now(),
  toleranceMm = 1, licensesCsv = null, licenses = null,
  mechanicalRegistry = null,
} = {}) {
  const adapted = adaptOriginalManifests(input,
    { products, now, licensesCsv, licenses, mechanicalRegistry });
  const imported = importAssetManifests(adapted.manifests,
    { products, previousEntries, now, toleranceMm });
  const rejected = [...adapted.rejected, ...imported.diff.rejected];
  return {
    ...imported,
    sourceSchema: adapted.sourceSchema,
    diff: { ...imported.diff, rejected },
    warnings: [...adapted.warnings, ...imported.warnings],
    summary: { ...imported.summary, rejected: rejected.length,
      adapted: adapted.summary.accepted,
      sourceTotal: adapted.summary.total },
  };
}
