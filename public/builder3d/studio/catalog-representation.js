// NS029 · Representación 3D de productos del catálogo central.
//
// Un producto sin modelo específico puede elegirse igualmente si
// se identifica con claridad cómo se representa:
// - `especifico`: GLB del SKU exacto (registro de activos).
// - `parametrico`: geometría procedural dimensionada con las
//   cotas del catálogo central (procedencia declarada; hoy
//   `catalogo-sin-fuente-cota`, nunca se vende como verificada).
// - `generico`: forma ilustrativa de la categoría (formato o
//   límites conocidos, exterior/diseño no documentados).
// Ninguna representación paramétrica o genérica es una réplica
// exacta y la interfaz lo dice con estas etiquetas.
//
// También: overlay mutable sobre el proveedor de ejemplo para que
// el store acepte piezas centrales elegidas (única fuente de
// estado intacta), diagnóstico interno del registro y cola de
// modelado de todas las categorías (global y por categoría).
import { dimensionCompleteness } from './catalog-sync.js';

export const REPRESENTATION_LABELS = Object.freeze({
  especifico: 'Modelo específico de este producto',
  parametrico: 'Representación paramétrica · medidas del catálogo, no es una réplica exacta',
  generico: 'Representación genérica ilustrativa · no es una réplica exacta',
  'sin-representacion': 'Sin representación 3D todavía',
});

// Ejes que hacen paramétrica a cada categoría (cotas del
// catálogo). Sin ellos, genérico si el formato/límites bastan
// para una forma ilustrativa honesta.
const PARAMETRIC_AXES = Object.freeze({
  gpu: ['lengthMm', 'heightMm', 'thicknessMm'],
  ram: ['heightMm'],
  psu: ['lengthMm'],
  cooler: [], // altura o radiador, ver abajo
});
const dim = (product, axis) =>
  product?.dimensions?.[axis]?.valueMm ?? null;

export function representationFor(product) {
  if (!product?.category) return { kind: 'sin-representacion', selectable: false,
    label: REPRESENTATION_LABELS['sin-representacion'], reasons: ['sin categoría'] };
  const state = product.modelState ?? product.model?.state ?? 'pendiente';
  const assetId = product.assetId ?? product.model?.assetId ?? null;
  if (assetId && ['especifico-experimental', 'especifico-validado',
      'autorizado-comercial', 'especifico-sku'].includes(state))
    return { kind: 'especifico', selectable: true, assetId,
      label: REPRESENTATION_LABELS.especifico, reasons: [`activo ${assetId}`] };
  const spec = product.specs ?? product.spec ?? {};
  const reasons = [];
  let parametric = false;
  if (product.category === 'cooler') {
    parametric = dim(product, 'heightMm') != null ||
      dim(product, 'lengthMm') != null;
    reasons.push(parametric ? 'altura/radiador del catálogo'
      : 'sin altura ni radiador documentados');
  } else if (PARAMETRIC_AXES[product.category]) {
    const axes = PARAMETRIC_AXES[product.category];
    parametric = axes.every(a => dim(product, a) != null);
    reasons.push(parametric
      ? `cotas del catálogo: ${axes.join(', ')}`
      : `faltan cotas: ${axes.filter(a => dim(product, a) == null).join(', ')}`);
  }
  if (parametric)
    return { kind: 'parametrico', selectable: true,
      label: REPRESENTATION_LABELS.parametrico, reasons };
  // Genérico ilustrativo: el adaptador sabe dibujar la categoría
  // desde formato/límites/socket sin inventar el exterior.
  const genericBasis = {
    cpu: spec.socket, board: spec.form, ssd: spec.storage,
    case: Array.isArray(spec.forms) && spec.forms.length,
    gpu: dim(product, 'lengthMm'), ram: spec.moduleCount,
    psu: spec.form, cooler: spec.sockets?.length,
  }[product.category];
  if (genericBasis)
    return { kind: 'generico', selectable: true,
      label: REPRESENTATION_LABELS.generico,
      reasons: [...reasons, 'forma de categoría desde formato/límites'] };
  return { kind: 'sin-representacion', selectable: false,
    label: REPRESENTATION_LABELS['sin-representacion'],
    reasons: [...reasons, 'sin cotas ni formato suficientes'] };
}

// Pieza de Studio desde un producto central: spec tal cual (el
// adaptador ya consume esos campos), identidad y representación
// declaradas. Sin precio en la pieza: el precio vive en ofertas.
export function centralProductToPart(product) {
  const representation = representationFor(product);
  if (!representation.selectable) return null;
  const spec = product.specs ?? product.spec ?? {};
  return Object.freeze({
    id: product.id, type: product.category,
    brand: product.brand ?? null,
    model: [product.brand, product.name ?? product.model]
      .filter(Boolean).join(' ') || product.id,
    reference: product.sku ?? null,
    sku: product.sku ?? null, ean: product.ean ?? null,
    spec: { ...spec },
    summary: product.summary ??
      [product.format, representation.label].filter(Boolean).join(' · '),
    tags: [],
    experimental: false, central: true,
    representation: representation.kind,
    representationLabel: representation.label,
    assetId: representation.assetId ?? null,
    source: product.source ?? null,
    price: null, offer: null,
  });
}

// Overlay sobre el proveedor base (ejemplo): las piezas centrales
// elegidas se registran aquí y el store las acepta sin duplicar
// estado. El base sigue intacto para plantillas y fallback.
export function createOverlayCatalog(base) {
  const overlay = new Map();
  return Object.freeze({
    kind: 'central+ejemplo',
    register(part) {
      if (!part?.id || !part?.type) return false;
      overlay.set(part.id, part);
      return true;
    },
    registered: () => [...overlay.values()],
    listCategories: () => base.listCategories(),
    getPart: id => overlay.get(id) ?? base.getPart(id),
    listCategory: type => [
      ...[...overlay.values()].filter(p => p.type === type),
      ...base.listCategory(type).filter(p => !overlay.has(p.id)),
    ],
    search: (type, query, tag) => base.search(type, query, tag),
    tagsFor: type => base.tagsFor(type),
  });
}

/* ---------- Diagnóstico interno del registro ---------- */

// products: productos normalizados (catalog-sync o selector con
// dimensions). incidents: discrepancias compareEnvelope.
// registryEntries: entradas asset-registry opcionales.
export function registryDiagnostics(products = [], {
  incidents = [], registryEntries = [],
} = {}) {
  const byCategory = {}, byBrand = {};
  const totals = { products: products.length, completa: 0, parcial: 0,
    ausente: 0, sinDimensiones: 0, especifico: 0, parametrico: 0,
    generico: 0, sinRepresentacion: 0, conOferta: 0, conEan: 0,
    conSku: 0, discrepancias: incidents.length };
  for (const p of products) {
    const c = byCategory[p.category] ??= { total: 0, completa: 0,
      parcial: 0, ausente: 0, sinDimensiones: 0, especifico: 0,
      parametrico: 0, generico: 0, sinRepresentacion: 0 };
    c.total++;
    const completeness = dimensionCompleteness(p).status;
    const key = completeness === 'sin-dimensiones-en-catalogo'
      ? 'sinDimensiones' : completeness;
    c[key]++; totals[key]++;
    const rep = representationFor(p).kind;
    const repKey = rep === 'sin-representacion'
      ? 'sinRepresentacion' : rep;
    c[repKey]++; totals[repKey]++;
    if (p.offers?.length) totals.conOferta++;
    if (p.ean) totals.conEan++;
    if (p.sku) totals.conSku++;
    const brand = p.brand ?? '(sin marca)';
    const b = byBrand[brand] ??= { total: 0, completa: 0, especifico: 0 };
    b.total++;
    if (completeness === 'completa') b.completa++;
    if (rep === 'especifico') b.especifico++;
  }
  const states = {};
  for (const e of registryEntries)
    states[e.state] = (states[e.state] ?? 0) + 1;
  return {
    totals, byCategory,
    byBrand: Object.fromEntries(Object.entries(byBrand)
      .sort((a, b) => b[1].total - a[1].total)),
    registryStates: states,
    experimentales: (states['especifico-experimental'] ?? 0),
    autorizadosComerciales: (states['autorizado-comercial'] ?? 0),
    discrepancias: incidents,
  };
}

/* ---------- Cola de modelado: todas las categorías ---------- */

// Puntuación explícita /100, sin datos inventados: completitud
// dimensional 40, identidad SKU+EAN 20, oferta comercial 15,
// fuente documental 15, reutilización de familia 10 (categorías
// con familia paramétrica definida en asset-registry).
const FAMILY_CATEGORIES = new Set(
  ['gpu', 'board', 'ram', 'psu', 'case', 'cooler', 'fans']);
export function modelingScore(product) {
  const completeness = dimensionCompleteness(product).status;
  const parts = {
    dimensiones: { completa: 40, parcial: 22, ausente: 4,
      'sin-dimensiones-en-catalogo': 8 }[completeness] ?? 0,
    identidad: (product.sku ? 10 : 0) + (product.ean ? 10 : 0),
    oferta: product.offers?.length ? 15 : 0,
    fuente: product.source ? 15 : 0,
    familia: FAMILY_CATEGORIES.has(product.category) ? 10 : 0,
  };
  return { score: Object.values(parts).reduce((a, b) => a + b, 0), parts };
}

export function modelingQueue(products = [], {
  globalLimit = 100, perCategoryLimit = 25,
} = {}) {
  const scored = products
    .filter(p => representationFor(p).kind !== 'especifico')
    .map(p => {
      const { score, parts } = modelingScore(p);
      return { id: p.id, category: p.category, brand: p.brand ?? null,
        model: p.name ?? p.model ?? null, sku: p.sku ?? null,
        ean: p.ean ?? null, score, parts,
        completeness: dimensionCompleteness(p).status,
        representation: representationFor(p).kind };
    })
    .sort((a, b) => b.score - a.score ||
      String(a.id).localeCompare(String(b.id)));
  const byCategory = {};
  for (const row of scored) {
    const list = byCategory[row.category] ??= [];
    if (list.length < perCategoryLimit) list.push(row);
  }
  return { global: scored.slice(0, globalLimit), byCategory,
    totalCandidates: scored.length };
}
