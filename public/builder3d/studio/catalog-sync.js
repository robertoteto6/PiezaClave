// NS029 · Capa compartida de sincronización con el catálogo central
// de PiezaClave (mantenido por Roberto en main: public/real-*-data.js
// + public/real-catalog-core.js + public/price-data.js).
//
// Reglas:
// - El catálogo central es la única fuente de producto; aquí NO se
//   mantienen copias manuales de especificaciones. Esta capa solo
//   normaliza (unidades mm/g, convenciones por categoría), valida
//   identidad (id/SKU/EAN) y clasifica qué se sabe y qué no.
// - Lo ausente queda `null` + incidencia; nunca se rellena con
//   valores de estándar ni estimaciones presentadas como dato.
// - Precio/disponibilidad NO regeneran modelos 3D; un cambio de
//   dimensiones marca el activo para revisión geométrica/mecánica.
// - Un GLB específico jamás se deforma con escalado no uniforme
//   para casar con el catálogo: la discrepancia genera incidencia
//   para Codex. Solo el procedural se genera paramétricamente y
//   solo desde dimensiones fiables (verificadas o de fabricante).
import { isValidEan13 } from './asset-engine.js';

export const CATALOG_SYNC_SCHEMA = Object.freeze({
  id: 'piezaclave-catalogo-3d', version: '1.0.0',
  units: Object.freeze({ length: 'mm', weight: 'g', money: 'centimos-enteros' }),
  source: 'robertoteto6/PiezaClave main public/real-*-data.js + public/price-data.js',
});

export const MODEL_STATES = Object.freeze([
  'especifico-sku',          // GLB del SKU exacto
  'compartido-variantes',    // GLB compartido entre variantes verificadas
  'generico-ilustrativo',    // GLB genérico, no es el producto
  'procedural',              // generado paramétricamente
  'pendiente',               // sin modelo todavía
]);

// Convención dimensional por categoría: qué campos del spec central
// alimentan cada eje canónico. Ejes: lengthMm = eje principal de
// montaje, widthMm, heightMm, thicknessMm (grosor de ocupación).
export const DIMENSION_CONVENTIONS = Object.freeze({
  gpu:    { lengthMm: 'length', heightMm: 'height', thicknessMm: 'thickness' },
  board:  {},                                   // solo formato: sin cotas en catálogo
  ram:    { heightMm: 'heightMm' },
  ssd:    {},                                   // solo formato M.2/2,5": sin cotas
  psu:    { lengthMm: 'length' },               // ancho/alto = formato, no cota
  case:   {},                                   // límites internos, sin exterior
  cooler: { heightMm: 'height', lengthMm: 'radiatorLength',
            widthMm: 'radiatorWidth', thicknessMm: 'radiatorThickness' },
  cpu:    {},
});
// GTIN: EAN-13 o UPC-A (12 dígitos, frecuente en marcas de EE. UU.:
// 108 fichas del catálogo). UPC-A válido no es un EAN erróneo.
export function isValidGtin(code) {
  if (typeof code !== 'string') return false;
  if (/^\d{13}$/.test(code)) return isValidEan13(code);
  if (!/^\d{12}$/.test(code)) return false;
  const d = [...code].map(Number);
  const sum = d.slice(0, 11).reduce((a, x, i) => a + x * (i % 2 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10 === d[11];
}
const AXES = ['lengthMm', 'widthMm', 'heightMm', 'thicknessMm'];
const isObj = v => v != null && typeof v === 'object' && !Array.isArray(v);
const pos = v => (Number.isFinite(v) && v > 0 ? v : null);

// Procedencia de un dato dimensional. Solo 'fabricante' y
// 'verificado' pueden parametrizar procedural o restringir encaje.
export const DIMENSION_PROVENANCE = Object.freeze([
  'verificado', 'fabricante', 'catalogo-sin-fuente-cota',
  'derivado-formato', 'estimacion', 'desconocido',
]);
export const reliableDimension = d =>
  isObj(d) && pos(d.valueMm) != null &&
  ['verificado', 'fabricante'].includes(d.provenance);

// Normaliza un producto del catálogo central (+ sus ofertas de
// price-data.js) al esquema compartido. No inventa: campo ausente
// = null + issue. `reference` del catálogo es el SKU/MPN.
export function normalizeCatalogProduct(raw, offers = []) {
  const issues = [];
  if (!isObj(raw) || !raw.id || !raw.type)
    return { ok: false, product: null, issues: ['producto sin id/type'] };
  const spec = isObj(raw.spec) ? raw.spec : {};
  if (raw.ean != null && !isValidGtin(raw.ean))
    issues.push(`GTIN (EAN-13/UPC-A) con checksum inválido: ${raw.ean}`);
  if (!raw.reference) issues.push('sin SKU/reference');
  if (!raw.source) issues.push('sin fuente documental');
  const conv = DIMENSION_CONVENTIONS[raw.type] ?? {};
  const dimensions = {};
  for (const axis of AXES) {
    const field = conv[axis];
    const value = field ? pos(spec[field]) : null;
    dimensions[axis] = value == null
      ? { valueMm: null, provenance: 'desconocido', catalogField: field ?? null }
      : { valueMm: value, provenance: 'catalogo-sin-fuente-cota',
          catalogField: field };
    if (value == null) issues.push(`dimensión desconocida: ${axis}`);
  }
  // Peso: el catálogo central no lo publica en ninguna categoría.
  const weightG = pos(raw.weightG ?? spec.weightG);
  if (weightG == null) issues.push('peso desconocido');
  const connectors = []
    .concat(spec.connector ?? [], spec.connectors ?? [])
    .filter(Boolean).map(String);
  const product = {
    id: raw.id, category: raw.type,
    // `name` = nombre comercial; `model` (abajo) = estado del
    // modelo 3D. Antes ambos compartían la clave `model` y el
    // nombre se perdía al normalizar.
    brand: raw.brand ?? null, name: raw.model ?? null,
    sku: raw.reference ?? null,
    ean: raw.ean != null && isValidGtin(raw.ean) ? raw.ean : null,
    format: spec.form ?? spec.storage ?? spec.memory ?? null,
    dimensions, weightG,
    connectors,
    specs: { ...spec },
    browseOnly: raw.browseOnly === true,
    source: raw.source ?? null,
    // El catálogo no fecha cada ficha: desconocido, no "hoy".
    updatedAt: raw.updatedAt ?? null,
    offers: offers.filter(o => o?.productId === raw.id).map(normalizeOffer),
    model: { state: 'pendiente', assetId: null, variantsVerified: [] },
  };
  if (!product.updatedAt) issues.push('sin fecha de actualización por ficha');
  return { ok: true, product, issues };
}

// Oferta price-data.js (TradeDoubler PCBox/Beep) -> forma commerce.js.
export function normalizeOffer(o) {
  return {
    partId: o.productId, store: o.merchant ?? o.merchantId ?? null,
    priceCents: o.priceCents, shippingCents: o.shippingCents ?? null,
    currency: o.currency ?? 'EUR',
    availability: { 'in-stock': 'en-stock', 'low-stock': 'poco-stock',
      'preorder': 'preventa', 'out-of-stock': 'sin-stock' }[o.stock] ?? 'desconocida',
    affiliate: o.affiliate === true,
    affiliateDisclosure: o.affiliate === true ? 'Enlace de afiliación' : null,
    sourceUrl: o.url ?? null, capturedAt: o.observedAt ?? null,
    expiresAt: o.expiresAt ?? null, priceSource: o.priceSource ?? null,
  };
}

// Completitud dimensional: completa solo si los ejes que la
// categoría documenta están presentes; parcial si falta alguno.
export function dimensionCompleteness(product) {
  const conv = DIMENSION_CONVENTIONS[product?.category] ?? {};
  const expected = Object.keys(conv);
  if (!expected.length)
    return { status: 'sin-dimensiones-en-catalogo', present: [], missing: AXES };
  const present = expected.filter(a => pos(product.dimensions?.[a]?.valueMm) != null);
  const missing = expected.filter(a => !present.includes(a));
  return {
    status: missing.length === 0 ? 'completa' : present.length ? 'parcial' : 'ausente',
    present, missing,
  };
}

// Asigna estado de modelo. Compartido exige variantes verificadas
// explícitas; específico exige coincidencia exacta de SKU/EAN.
export function assignModelState(product, assignment = {}) {
  const { state = 'pendiente', assetId = null, assetSku = null,
    assetEan = null, variantsVerified = [] } = assignment;
  const errors = [];
  if (!MODEL_STATES.includes(state)) errors.push(`estado no válido: ${state}`);
  if (state === 'especifico-sku') {
    if (!assetId) errors.push('específico sin assetId');
    if (assetSku !== product.sku && !(assetEan && assetEan === product.ean))
      errors.push('específico sin coincidencia exacta SKU/EAN');
  }
  if (state === 'compartido-variantes' && !variantsVerified.includes(product.id))
    errors.push('compartido sin variante verificada para este producto');
  if (errors.length) return { ok: false, errors };
  return { ok: true, product: { ...product,
    model: { state, assetId, variantsVerified: [...variantsVerified] } } };
}

// Compara envolvente GLB (mm) con dimensiones de catálogo.
// Discrepancia > tolerancia = incidencia para Codex; jamás se
// resuelve deformando el GLB. Eje desconocido = no comparable.
export function compareEnvelope(product, envelopeMm, { toleranceMm = 1 } = {}) {
  const map = { lengthMm: 'x', widthMm: 'z', heightMm: 'y', thicknessMm: 'z' };
  const rows = [], incidents = [];
  for (const axis of AXES) {
    const catalog = pos(product?.dimensions?.[axis]?.valueMm);
    const glb = pos(envelopeMm?.[map[axis]]);
    if (catalog == null || glb == null) {
      rows.push({ axis, catalogMm: catalog, glbMm: glb, status: 'no-comparable' });
      continue;
    }
    const deltaMm = Math.round((glb - catalog) * 100) / 100;
    const status = Math.abs(deltaMm) <= toleranceMm ? 'coincide' : 'discrepancia';
    rows.push({ axis, catalogMm: catalog, glbMm: glb, deltaMm, status });
    if (status === 'discrepancia') incidents.push({
      productId: product.id, sku: product.sku, ean: product.ean, axis,
      catalogMm: catalog, glbMm: glb, deltaMm, toleranceMm,
      action: 'revision-geometrica-codex',
      note: 'No deformar el GLB: verificar cota de catálogo y geometría',
    });
  }
  return { rows, incidents,
    status: incidents.length ? 'con-discrepancias'
      : rows.some(r => r.status === 'coincide') ? 'coincide' : 'no-comparable' };
}

// Diff de sincronización entre dos instantáneas normalizadas.
// Precio/disponibilidad: actualiza comercio, NO regenera 3D.
// Dimensiones/identidad: marca revisión geométrica/mecánica.
export function diffCatalogSync(previous = [], next = []) {
  const prev = new Map(previous.map(p => [p.id, p]));
  const added = [], removed = [], commerceOnly = [], geometryReview = [],
    identityReview = [];
  for (const p of next) {
    const old = prev.get(p.id);
    if (!old) { added.push(p.id); continue; }
    if (old.sku !== p.sku || old.ean !== p.ean || old.category !== p.category)
      identityReview.push(p.id);
    const dimChanged = AXES.some(a =>
      (old.dimensions?.[a]?.valueMm ?? null) !== (p.dimensions?.[a]?.valueMm ?? null));
    if (dimChanged) geometryReview.push(p.id);
    const offerKey = list => JSON.stringify((list ?? []).map(o =>
      [o.store, o.priceCents, o.shippingCents, o.availability]));
    if (!dimChanged && offerKey(old.offers) !== offerKey(p.offers))
      commerceOnly.push(p.id);
  }
  for (const id of prev.keys()) if (!next.some(p => p.id === id)) removed.push(id);
  return { added, removed, commerceOnly, geometryReview, identityReview,
    regenerate3d: [], // nunca por sync de catálogo; revisión != regeneración
    summary: { added: added.length, removed: removed.length,
      commerceOnly: commerceOnly.length, geometryReview: geometryReview.length,
      identityReview: identityReview.length } };
}

// Caché versionada por hash de contenido (el llamador aporta el
// hash; p. ej. SHA-256 del chunk). Versión de esquema distinta =
// caché inválida, no se mezcla.
export function catalogCacheKey({ schemaVersion = CATALOG_SYNC_SCHEMA.version,
  chunk, contentHash } = {}) {
  if (!chunk || !/^[0-9a-f]{64}$/.test(contentHash ?? ''))
    return null;
  return `${CATALOG_SYNC_SCHEMA.id}@${schemaVersion}:${chunk}:${contentHash}`;
}

// Exportador dimensional para Blender Python / Codex: JSON plano
// por id/SKU/EAN, unidades normalizadas, procedencia por cota,
// desconocidos explícitos y discrepancias adjuntas. Sin precios:
// el modelado no depende del comercio.
export function exportDimensionalSpecs(products = [], { generatedAt = null,
  catalogRef = null, incidents = [] } = {}) {
  const byId = {}, bySku = {}, byEan = {};
  for (const p of products) {
    const entry = {
      id: p.id, category: p.category, brand: p.brand,
      model: p.name ?? (typeof p.model === 'string' ? p.model : null),
      sku: p.sku, ean: p.ean, format: p.format,
      dimensionsMm: Object.fromEntries(AXES.map(a => [a, {
        value: p.dimensions?.[a]?.valueMm ?? null,
        provenance: p.dimensions?.[a]?.provenance ?? 'desconocido',
        reliable: reliableDimension(p.dimensions?.[a]),
      }])),
      weightG: p.weightG ?? null,
      connectors: p.connectors ?? [],
      completeness: dimensionCompleteness(p).status,
      modelState: p.model?.state ?? 'pendiente',
      assetId: p.model?.assetId ?? null,
      source: p.source, updatedAt: p.updatedAt,
      discrepancies: incidents.filter(i => i.productId === p.id),
    };
    byId[p.id] = entry;
    if (p.sku) bySku[p.sku] = p.id;
    if (p.ean) byEan[p.ean] = p.id;
  }
  return {
    schema: CATALOG_SYNC_SCHEMA.id, schemaVersion: CATALOG_SYNC_SCHEMA.version,
    units: { length: 'mm', weight: 'g' }, generatedAt, catalogRef,
    blender: { unitScale: '1 unidad Blender = 1 m; mm / 1000',
      note: 'Cota null = desconocida: no modelar como medida real' },
    count: products.length, byId, bySku, byEan,
  };
}

// Cobertura dimensional por categoría sobre productos normalizados.
export function dimensionalCoverage(products = []) {
  const out = {};
  for (const p of products) {
    const c = out[p.category] ??= { total: 0, completa: 0, parcial: 0,
      ausente: 0, sinDimensiones: 0, conEan: 0, conOferta: 0, browseOnly: 0 };
    c.total++;
    const s = dimensionCompleteness(p).status;
    if (s === 'completa') c.completa++;
    else if (s === 'parcial') c.parcial++;
    else if (s === 'ausente') c.ausente++;
    else c.sinDimensiones++;
    if (p.ean) c.conEan++;
    if (p.offers?.length) c.conOferta++;
    if (p.browseOnly) c.browseOnly++;
  }
  return out;
}
