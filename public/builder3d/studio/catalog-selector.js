// NS029 addendum A · Selector sobre el catálogo central (5469
// fichas) sin cargarlas todas ni duplicar estado.
//
// Piezas puras e inyectables:
// - Índice de búsqueda (fabricante/modelo/SKU/EAN/características)
//   con índice invertido por tokens: buscar no recorre a ciegas.
// - Filtros por marca/característica/precio/estado de modelo.
// - Carga diferida por categoría: el loader lo inyecta el llamador
//   (fetch de chunks real-*-data.js en producción, fixture en
//   tests); aquí solo caché + deduplicación de peticiones en vuelo.
// - Virtualización: función pura de ventana visible para pintar
//   solo las filas en pantalla de una lista larga.
// - Una sola fuente de estado: la selección vive en el store de
//   Studio existente; el selector lee/escribe a través de él y no
//   guarda copia propia de la selección.
// - Precio solo si hay oferta real, válida y no expirada
//   (commerce.js + expiresAt futuro). Sin oferta vigente: null,
//   nunca un precio recordado ni inventado.
import { normalizeCatalogProduct } from './catalog-sync.js';
import { validateOffer } from './commerce.js';

export const CATALOG_SELECTOR_SCHEMA = Object.freeze({
  id: 'piezaclave-catalog-selector', version: '1.0.0',
  // Tamaño de referencia del catálogo central al diseñar el índice;
  // no es una afirmación sobre el contenido cargado en cada sesión.
  referenceCatalogSize: 5469,
});

const isObj = v => v != null && typeof v === 'object' && !Array.isArray(v);

export const normText = s => String(s ?? '').toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const tokenize = s => normText(s).split(/[^a-z0-9]+/).filter(Boolean);

// Forma común de entrada: acepta producto normalizado de
// catalog-sync (category/specs/offers/model), ficha cruda central
// (type/reference/spec, se normaliza) y pieza de ejemplo de
// catalog.js (type/spec/summary/tags, marcada experimental).
export function normalizeSelectorProduct(raw, offers = []) {
  if (!isObj(raw) || !raw.id) return null;
  const isCentralRaw = raw.category == null && raw.type != null &&
    (raw.reference != null || raw.ean != null || raw.source != null) &&
    raw.experimental !== true;
  if (isCentralRaw) {
    const { ok, product } = normalizeCatalogProduct(raw, offers);
    if (!ok) return null;
    return { ...product, name: product.name ?? raw.model ?? null,
      model: product.name ?? raw.model ?? null,
      summary: raw.summary ?? null,
      modelState: product.model?.state ?? 'pendiente',
      assetId: product.model?.assetId ?? null, sourceKind: 'central' };
  }
  // `model` es el nombre comercial (string); el estado 3D va en
  // `modelState`. Entradas normalizadas de catalog-sync traen el
  // estado en model:{state} y el nombre en name.
  const name = typeof raw.model === 'string' ? raw.model : (raw.name ?? null);
  return {
    id: raw.id,
    category: raw.category ?? raw.type ?? null,
    brand: raw.brand ?? null,
    name, model: name,
    sku: raw.sku ?? raw.reference ?? null,
    ean: raw.ean ?? null,
    format: raw.format ?? null,
    dimensions: isObj(raw.dimensions) ? raw.dimensions : null,
    weightG: raw.weightG ?? null,
    connectors: Array.isArray(raw.connectors) ? raw.connectors : [],
    specs: isObj(raw.specs) ? raw.specs : (isObj(raw.spec) ? raw.spec : {}),
    summary: raw.summary ?? null,
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    offers: Array.isArray(raw.offers) ? raw.offers
      : offers.filter(o => o?.productId === raw.id),
    modelState: raw.modelState ?? (isObj(raw.model) ? raw.model.state : null)
      ?? 'pendiente',
    assetId: raw.assetId ?? (isObj(raw.model) ? raw.model.assetId : null) ?? null,
    browseOnly: raw.browseOnly === true,
    experimental: raw.experimental === true,
    sourceKind: raw.sourceKind ?? (raw.experimental ? 'ejemplo' : 'central'),
    source: raw.source ?? null,
    updatedAt: raw.updatedAt ?? null,
  };
}

const specTokens = specs => Object.entries(isObj(specs) ? specs : {})
  .flatMap(([key, value]) => {
    if (Array.isArray(value)) return value.flatMap(v => tokenize(v));
    if (['string', 'number', 'boolean'].includes(typeof value))
      return [...tokenize(key), ...tokenize(value)];
    return [];
  });

// Índice invertido token → ids, más mapas exactos SKU/EAN y por
// categoría. Construirlo es O(total de tokens); buscar es
// intersección de conjuntos, no escaneo de las 5469 fichas.
export function createCatalogIndex(products = []) {
  const byId = new Map(), bySku = new Map(), byEan = new Map();
  const byCategory = new Map(), postings = new Map();
  const duplicates = [];
  for (const raw of products) {
    const p = raw?.sourceKind ? raw : normalizeSelectorProduct(raw);
    if (!p?.id || !p.category) continue;
    if (byId.has(p.id)) { duplicates.push(p.id); continue; }
    byId.set(p.id, p);
    if (p.sku) bySku.set(normText(p.sku), p.id);
    if (p.ean) byEan.set(String(p.ean), p.id);
    if (!byCategory.has(p.category)) byCategory.set(p.category, []);
    byCategory.get(p.category).push(p.id);
    const tokens = new Set([
      ...tokenize(p.brand), ...tokenize(p.model), ...tokenize(p.summary),
      ...tokenize(p.sku), ...tokenize(p.ean), ...tokenize(p.format),
      ...(p.tags ?? []).flatMap(tokenize), ...specTokens(p.specs),
    ]);
    for (const token of tokens) {
      if (!postings.has(token)) postings.set(token, new Set());
      postings.get(token).add(p.id);
    }
  }
  return Object.freeze({
    size: byId.size, duplicates: Object.freeze(duplicates),
    byId, bySku, byEan, byCategory, postings,
    get: id => byId.get(id) ?? null,
    categories: () => [...byCategory.keys()].sort(),
    listCategory: category => (byCategory.get(category) ?? [])
      .map(id => byId.get(id)),
  });
}

// Precio mostrable: solo oferta real (no fixture), válida según
// commerce.js, comprable y con expiresAt en el futuro. Una oferta
// sin fecha de expiración no puede acreditar que sigue vigente,
// así que no se muestra precio: se dice el motivo.
export function priceVisibility(product, { now = Date.now() } = {}) {
  const offers = Array.isArray(product?.offers) ? product.offers : [];
  if (!offers.length) return { price: null, reason: 'sin-oferta' };
  let best = null, sawExpired = false, sawInvalid = false;
  for (const offer of offers) {
    if (offer?.isFixture === true) { sawInvalid = true; continue; }
    if (!validateOffer(offer, { now }).ok) { sawInvalid = true; continue; }
    const expires = Date.parse(offer.expiresAt ?? '');
    if (!Number.isFinite(expires) || expires <= now) { sawExpired = true; continue; }
    if (!['en-stock', 'poco-stock', 'preventa'].includes(offer.availability))
      continue;
    const totalCents = offer.priceCents + (offer.shippingCents ?? 0);
    if (!best || totalCents < best.totalCents)
      best = { offer, totalCents };
  }
  if (!best) return {
    price: null,
    reason: sawExpired ? 'oferta-expirada-o-sin-expiracion'
      : sawInvalid ? 'oferta-no-valida' : 'sin-stock',
  };
  const { offer } = best;
  return {
    price: {
      priceCents: offer.priceCents, shippingCents: offer.shippingCents ?? null,
      totalCents: best.totalCents, currency: offer.currency ?? 'EUR',
      store: offer.store, availability: offer.availability,
      affiliate: offer.affiliate === true,
      affiliateDisclosure: offer.affiliateDisclosure ?? null,
      sourceUrl: offer.sourceUrl, capturedAt: offer.capturedAt,
      expiresAt: offer.expiresAt,
    },
    reason: 'oferta-vigente',
  };
}
export const displayPrice = (product, opts) => priceVisibility(product, opts).price;

const matchesFilter = (product, filters, now) => {
  if (filters.brand?.length &&
      !filters.brand.some(b => normText(b) === normText(product.brand)))
    return false;
  if (filters.modelState?.length &&
      !filters.modelState.includes(product.modelState ?? 'pendiente'))
    return false;
  if (filters.browseOnly != null && product.browseOnly !== filters.browseOnly)
    return false;
  if (filters.hasPrice != null &&
      (displayPrice(product, { now }) != null) !== filters.hasPrice)
    return false;
  if (filters.maxTotalCents != null) {
    const price = displayPrice(product, { now });
    if (!price || price.totalCents > filters.maxTotalCents) return false;
  }
  for (const [key, rule] of Object.entries(filters.specs ?? {})) {
    const actual = product.specs?.[key];
    if (isObj(rule)) {
      if (rule.eq != null && String(actual) !== String(rule.eq)) return false;
      if (Array.isArray(rule.in) &&
          !rule.in.some(v => String(actual) === String(v))) return false;
      if (rule.min != null && !(Number(actual) >= rule.min)) return false;
      if (rule.max != null && !(Number(actual) <= rule.max)) return false;
    } else if (String(actual) !== String(rule)) return false;
  }
  return true;
};

// Búsqueda: SKU/EAN exactos primero; resto, todos los tokens de la
// consulta deben casar (exacto o como prefijo de un token indexado,
// para buscar mientras se escribe). Orden: relevancia, precio
// vigente ascendente (sin precio al final) o nombre.
export function searchCatalog(index, {
  query = '', category = null, filters = {}, sort = 'relevancia',
  limit = 60, offset = 0, now = Date.now(),
} = {}) {
  const q = normText(query).trim();
  let candidateIds = null, exactId = null;
  if (q) {
    exactId = index.bySku.get(q) ?? index.byEan.get(q.replace(/\s+/g, '')) ?? null;
    const tokens = tokenize(q);
    for (const token of tokens) {
      const hits = new Set(index.postings.get(token) ?? []);
      if (token.length >= 2)
        for (const [indexed, ids] of index.postings)
          if (indexed.startsWith(token)) for (const id of ids) hits.add(id);
      candidateIds = candidateIds == null ? hits
        : new Set([...candidateIds].filter(id => hits.has(id)));
      if (!candidateIds.size) break;
    }
    candidateIds ??= new Set();
    if (exactId) candidateIds.add(exactId);
  } else {
    candidateIds = new Set(category
      ? (index.byCategory.get(category) ?? []) : index.byId.keys());
  }
  let results = [...candidateIds].map(id => index.byId.get(id)).filter(Boolean);
  if (category) results = results.filter(p => p.category === category);
  results = results.filter(p => matchesFilter(p, filters, now));
  const byName = (a, b) =>
    `${a.brand ?? ''} ${a.model ?? ''}`.localeCompare(
      `${b.brand ?? ''} ${b.model ?? ''}`, 'es');
  if (sort === 'nombre') results.sort(byName);
  else if (sort === 'precio-asc' || sort === 'precio-desc') {
    const total = p => displayPrice(p, { now })?.totalCents ?? null;
    results.sort((a, b) => {
      const ta = total(a), tb = total(b);
      if (ta == null && tb == null) return byName(a, b);
      if (ta == null) return 1;           // sin precio vigente, al final
      if (tb == null) return -1;
      return sort === 'precio-asc' ? ta - tb : tb - ta;
    });
  } else {
    results.sort((a, b) =>
      (b.id === exactId) - (a.id === exactId) || byName(a, b));
  }
  const total = results.length;
  const page = results.slice(offset, offset + Math.max(0, limit));
  return { total, offset, limit, results: page, exactId };
}

// Facetas con conteo sobre el índice (o una categoría): marca y
// claves de característica pedidas. Valores ausentes no se inventan.
export function catalogFacets(index, { category = null, specKeys = [] } = {}) {
  const products = category ? index.listCategory(category)
    : [...index.byId.values()];
  const count = values => {
    const map = new Map();
    for (const v of values) if (v != null && v !== '')
      map.set(String(v), (map.get(String(v)) ?? 0) + 1);
    return [...map.entries()].map(([value, n]) => ({ value, count: n }))
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, 'es'));
  };
  return {
    brand: count(products.map(p => p.brand)),
    modelState: count(products.map(p => p.modelState ?? 'pendiente')),
    specs: Object.fromEntries(specKeys.map(key =>
      [key, count(products.map(p => p.specs?.[key]))])),
  };
}

// Ventana visible para virtualizar una lista larga: función pura,
// sin DOM. Devuelve rango [start, end) con overscan, desplazamiento
// del primer elemento y altura total para el contenedor.
export function visibleRange({
  scrollTop = 0, rowHeight, viewportHeight, total, overscan = 4,
} = {}) {
  const rows = Math.max(0, Math.floor(total) || 0);
  if (!(rowHeight > 0) || !(viewportHeight >= 0) || rows === 0)
    return { start: 0, end: 0, offsetTop: 0, totalHeight: rows * (rowHeight || 0) };
  const top = Math.max(0, scrollTop);
  const first = Math.min(rows - 1, Math.floor(top / rowHeight));
  const last = Math.min(rows, Math.ceil((top + viewportHeight) / rowHeight));
  const start = Math.max(0, first - Math.max(0, overscan));
  const end = Math.min(rows, last + Math.max(0, overscan));
  return { start, end, offsetTop: start * rowHeight,
    totalHeight: rows * rowHeight };
}
export const windowItems = (items, range) =>
  items.slice(range.start, range.end);

/* ---------- Carga diferida por categoría ---------- */

// Loader inyectado: async (category) => array de fichas crudas
// centrales | { products, offers } | productos normalizados.
// Caché por categoría con TTL opcional y deduplicación en vuelo;
// un fallo no se cachea (reintentar es posible) y se devuelve
// como resultado honesto, no como lista vacía disfrazada.
export function createCategoryLoader({ loadCategory, cacheTtlMs = null,
  now = () => Date.now() } = {}) {
  const cache = new Map(), inflight = new Map();
  let loads = 0;
  async function load(category) {
    const hit = cache.get(category);
    if (hit && (cacheTtlMs == null || now() - hit.loadedAt < cacheTtlMs))
      return { ...hit, fromCache: true };
    if (inflight.has(category)) return inflight.get(category);
    if (typeof loadCategory !== 'function')
      return { ok: false, category, products: [], index: null,
        source: 'sin-loader', error: 'sin loader de catálogo central inyectado',
        loadedAt: null, fromCache: false };
    const promise = (async () => {
      loads++;
      try {
        const raw = await loadCategory(category);
        const list = Array.isArray(raw) ? raw : (raw?.products ?? []);
        const offers = Array.isArray(raw) ? [] : (raw?.offers ?? []);
        const products = list
          .map(p => normalizeSelectorProduct(p, offers))
          .filter(p => p && p.category === category);
        const result = { ok: true, category, products,
          index: createCatalogIndex(products), source: 'central',
          error: null, loadedAt: now(), fromCache: false };
        cache.set(category, result);
        return result;
      } catch (error) {
        return { ok: false, category, products: [], index: null,
          source: 'error', error: String(error?.message ?? error),
          loadedAt: null, fromCache: false };
      } finally {
        inflight.delete(category);
      }
    })();
    inflight.set(category, promise);
    return promise;
  }
  return Object.freeze({
    load,
    cached: category => cache.get(category) ?? null,
    invalidate: category => category == null
      ? cache.clear() : cache.delete(category),
    stats: () => ({ loads, cachedCategories: [...cache.keys()] }),
  });
}

/* ---------- Selector ligado al store existente ---------- */

// store: el de Studio (get().selection / setPart(type, id)). El
// selector NO guarda selección propia: lee y escribe en el store.
// fallbackCatalog: proveedor de ejemplo (listCategory) para cuando
// el central no está disponible; el resultado lo dice (`source`).
export function createCatalogSelector({ loadCategory = null, store = null,
  fallbackCatalog = null, cacheTtlMs = null, now = () => Date.now() } = {}) {
  const loader = createCategoryLoader({ loadCategory, cacheTtlMs, now });
  const opened = new Map(); // categoría -> resultado (caché de vista)

  async function openCategory(category) {
    const central = await loader.load(category);
    if (central.ok && central.products.length) {
      const result = { ...central, notice: null };
      opened.set(category, result);
      return result;
    }
    const example = fallbackCatalog?.listCategory?.(category) ?? [];
    const products = example.map(p => normalizeSelectorProduct(p)).filter(Boolean);
    const reason = !central.ok ? central.error
      : 'la categoría central llegó vacía';
    const result = {
      ok: products.length > 0, category, products,
      index: createCatalogIndex(products), source: 'ejemplo',
      error: central.error ?? null, loadedAt: null, fromCache: false,
      notice: `Catálogo central no disponible (${reason}): ` +
        'se muestran piezas de ejemplo, sin precios ni equivalencias reales.',
    };
    opened.set(category, result);
    return result;
  }

  return Object.freeze({
    loader,
    openCategory,
    openedCategory: category => opened.get(category) ?? null,
    // Busca solo en lo ya cargado de esa categoría: buscar nunca
    // dispara la carga de otras categorías (diferida de verdad).
    searchCategory(category, opts = {}) {
      const view = opened.get(category) ?? loader.cached(category);
      if (!view?.index)
        return { total: 0, offset: 0, limit: opts.limit ?? 60,
          results: [], exactId: null, source: 'sin-cargar' };
      return { ...searchCatalog(view.index, { ...opts, category }),
        source: view.source };
    },
    // NS030: valores de faceta desde la categoría ya cargada (central
    // o ejemplo), para que el picker no limite los filtros a los
    // valores del catálogo de ejemplo.
    facetsCategory(category, specKeys = []) {
      const view = opened.get(category) ?? loader.cached(category);
      if (!view?.index) return null;
      return { ...catalogFacets(view.index, { category, specKeys }),
        source: view.source };
    },
    priceFor: product => displayPrice(product, { now: now() }),
    // Única fuente de estado: la selección es la del store.
    selection: () => store?.get?.().selection ?? null,
    isSelected: (category, id) =>
      store?.get?.().selection?.[category] === id,
    choose(category, id) {
      if (!store?.setPart)
        return { ok: false, error: 'sin store de Studio inyectado' };
      store.setPart(category, id);
      // El store valida contra su catálogo: si no aceptó el id
      // (p. ej. pieza central aún sin modelo asignado), se dice.
      const accepted = store.get().selection?.[category] === id;
      return { ok: accepted,
        error: accepted ? null
          : 'el store no aceptó la pieza (sin modelo asignado en el catálogo de Studio)' };
    },
  });
}
